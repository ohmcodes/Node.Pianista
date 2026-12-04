// SoundFont catalog + on-demand install on the server (so banks need not live in the git repo / LFS).
// Only entries of scripts/soundfonts.config.json can be installed (never a user-supplied URL), one install at a time.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SF_DIR = path.join(root, 'public', 'soundfonts');
const CFG = path.join(root, 'scripts', 'soundfonts.config.json');
const MAX_BYTES = 450e6; // hard cap per download
// bsdtar (libarchive) reads .7z/.xz/.bz2; GNU tar cannot read 7z. Alpine: apk add libarchive-tools
const TARS = process.platform === 'win32' ? ['C:\\Windows\\System32\\tar.exe'] : ['bsdtar', 'tar'];

export const catalog = () => JSON.parse(fs.readFileSync(CFG, 'utf8')).banks;
const readManifest = () => { try { return JSON.parse(fs.readFileSync(path.join(SF_DIR, 'manifest.json'), 'utf8')); } catch { return { banks: [] }; } };
/** A real bank on disk (not a ~130-byte Git LFS stub). */
export const isInstalled = (id) => { try { return fs.statSync(path.join(SF_DIR, `${id}.sf2`)).size > 100_000; } catch { return false; } };

let job = null; // {id, state:'running'|'done'|'error', text, pct, error}
export const jobStatus = () => job;

async function download(url, dest, onPct) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Pianista-soundfont-fetch/0.1 (+https://github.com/ohmcodes/Node.Pianista)' } });
  if (!r.ok) throw new Error(`download failed (${r.status})`);
  const total = +r.headers.get('content-length') || 0; if (total > MAX_BYTES) throw new Error('file too large');
  let got = 0; const src = Readable.fromWeb(r.body);
  src.on('data', (c) => { got += c.length; if (got > MAX_BYTES) src.destroy(new Error('file too large')); onPct?.(total ? got / total : 0); });
  await pipeline(src, fs.createWriteStream(dest));
}
const findSf2 = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? findSf2(path.join(dir, e.name)) : /\.sf[23]$/i.test(e.name) ? [path.join(dir, e.name)] : []));

/** Download + extract one catalog bank into public/soundfonts and register it in manifest.json. Returns a log line. */
export async function installBank(id, onStatus = () => {}) {
  const b = catalog().find((x) => x.id === id); if (!b) throw new Error('Unknown SoundFont');
  const target = path.join(SF_DIR, `${b.id}.sf2`);
  if (isInstalled(id)) return `have ${id}`;
  fs.mkdirSync(SF_DIR, { recursive: true });
  const tmp = path.join(SF_DIR, `_tmp-${b.id}`); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  try {
    onStatus('Downloading…', 0);
    if (b.archive) {
      const file = path.join(tmp, 'archive'); await download(b.url, file, (p) => onStatus('Downloading…', p));
      onStatus('Extracting…', 1);
      let err = 'no archive tool found (install libarchive-tools / bsdtar)';
      for (const t of TARS) { const x = spawnSync(t, ['-xf', file, '-C', tmp], { encoding: 'utf8' }); if (x.status === 0) { err = null; break; } err = x.stderr || String(x.error); }
      if (err) throw new Error(`extract failed: ${err}`);
      const sf = findSf2(tmp)[0]; if (!sf) throw new Error('no .sf2 inside archive'); fs.renameSync(sf, target);
    } else await download(b.url, target, (p) => onStatus('Downloading…', p));
    const head = Buffer.alloc(4); const fd = fs.openSync(target, 'r'); fs.readSync(fd, head, 0, 4, 0); fs.closeSync(fd);
    if (head.toString() !== 'RIFF') { fs.rmSync(target, { force: true }); throw new Error('downloaded file is not a SoundFont'); }
    let note = '';
    if (b.sha256) { const sum = crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex'); note = sum === b.sha256 ? ' (checksum ok)' : ' (checksum differs from the recorded one: upstream changed)'; }
    const m = readManifest(); m.banks = m.banks.filter((x) => x.id !== b.id);
    m.banks.push({ id: b.id, name: b.name, kind: b.kind, program: b.program, file: `${b.id}.sf2`, size: fs.statSync(target).size, license: b.license, attribution: b.attribution, source: b.source });
    fs.writeFileSync(path.join(SF_DIR, 'manifest.json'), JSON.stringify(m, null, 1));
    return `ok ${id}${note}`;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** Start a background install (one at a time). Returns the job. */
export function startInstall(id) {
  if (job?.state === 'running') throw Object.assign(new Error(`Already installing ${job.id}`), { status: 409 });
  if (!catalog().some((x) => x.id === id)) throw Object.assign(new Error('Unknown SoundFont'), { status: 404 });
  job = { id, state: 'running', text: 'Starting…', pct: 0 };
  const j = job;
  installBank(id, (text, pct) => { j.text = text; j.pct = pct; })
    .then(() => { j.state = 'done'; j.text = 'Installed'; j.pct = 1; })
    .catch((e) => { j.state = 'error'; j.error = e.message; });
  return j;
}

/** Delete Git LFS stub files (and their manifest entries) so the picker never offers a broken bank. Returns the removed ids. */
export function healStubs() {
  const bad = [];
  try {
    for (const f of fs.readdirSync(SF_DIR)) {
      if (!/\.sf[23]$/i.test(f)) continue; const fp = path.join(SF_DIR, f);
      if (fs.statSync(fp).size < 100_000) { fs.rmSync(fp, { force: true }); bad.push(f.replace(/\.sf[23]$/i, '')); }
    }
    const m = readManifest(); const keep = m.banks.filter((b) => fs.existsSync(path.join(SF_DIR, b.file)));
    if (keep.length !== m.banks.length) { m.banks = keep; fs.writeFileSync(path.join(SF_DIR, 'manifest.json'), JSON.stringify(m, null, 1)); }
  } catch { /* no soundfonts dir yet */ }
  return bad;
}

/** At startup: drop stubs, then (SOUNDFONT_AUTOINSTALL, default on) download the missing non-big catalog banks one by one in the background. */
export async function healAndFill() {
  const bad = healStubs(); if (bad.length) console.log(`[soundfonts] removed Git LFS stubs: ${bad.join(', ')}`);
  if (process.env.SOUNDFONT_AUTOINSTALL === '0') return;
  for (const b of catalog()) {
    if (b.big || isInstalled(b.id)) continue;
    try { console.log(`[soundfonts] ${await installBank(b.id)}`); } catch (e) { console.warn(`[soundfonts] ${b.id}: ${e.message}`); }
  }
}
