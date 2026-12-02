// Compact-notation parser + sheet-index builder (shared by scripts, server and harvester).
import fs from 'node:fs';
import path from 'node:path';

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 12 * (parseInt(m[3], 10) + 1) + SEMI[m[1]] + acc;
}

/** "C4:1 E4+G4:2 R:1 | ..." -> [{t,d,midi}] (beats). */
export function parseTrack(src) {
  const notes = [];
  let t = 0;
  for (const tok of src.replace(/\|/g, ' ').trim().split(/\s+/)) {
    if (!tok) continue;
    const [what, durStr] = tok.split(':');
    const d = durStr.includes('/') ? durStr.split('/').reduce((a, b) => a / b) : parseFloat(durStr);
    if (!(d > 0)) throw new Error(`Bad duration in "${tok}"`);
    if (what !== 'R') for (const n of what.split('+')) notes.push({ t: round(t), d: round(d * 0.98), midi: noteToMidi(n) });
    t += d;
  }
  return notes;
}
const round = (x) => Math.round(x * 1000) / 1000;

export function compileSheet(src) {
  const tracks = [];
  if (src.R) tracks.push({ hand: 'R', role: 'melody', notes: parseTrack(src.R) });
  if (src.L) tracks.push({ hand: 'L', role: 'chords', notes: parseTrack(src.L) });
  const all = tracks.flatMap((t) => t.notes);
  return {
    id: src.id, title: src.title, composer: src.composer, genre: src.genre, level: src.level,
    bpm: src.bpm, key: src.key, hands: tracks.map((t) => t.hand), tracks,
    license: src.license, source: src.source || 'Pianista starter pack', creator: src.creator || 'Pianista',
    minMidi: Math.min(...all.map((n) => n.midi)), maxMidi: Math.max(...all.map((n) => n.midi)),
    duration: round(Math.max(...all.map((n) => n.t + n.d))), noteCount: all.length,
  };
}

let liveCache = { sig: '', body: '' };
/** Cheap change signature: every sheet folder's mtime + file count. */
export function sheetsSignature(sheetsDir) {
  const parts = [];
  for (const d of fs.existsSync(sheetsDir) ? fs.readdirSync(sheetsDir, { withFileTypes: true }) : []) {
    if (!d.isDirectory()) continue; const p = path.join(sheetsDir, d.name);
    parts.push(`${d.name}:${fs.statSync(p).mtimeMs}:${fs.readdirSync(p).length}`);
  }
  return parts.join('|');
}
/** index.json body, rebuilt only when a sheet folder changed (served by the web container even if another container wrote the files). */
export function liveIndex(sheetsDir) {
  const sig = sheetsSignature(sheetsDir);
  if (sig !== liveCache.sig || !liveCache.body) { rebuildIndex(sheetsDir); liveCache = { sig, body: fs.readFileSync(path.join(sheetsDir, 'index.json'), 'utf8') }; }
  return liveCache.body;
}

/** Walk sheetsDir/{starter,harvested,...}/*.json and write sheetsDir/index.json (metadata only). */
export function rebuildIndex(sheetsDir) {
  const items = [];
  for (const sub of fs.existsSync(sheetsDir) ? fs.readdirSync(sheetsDir, { withFileTypes: true }) : []) {
    if (!sub.isDirectory() || sub.name.startsWith('_')) continue; // _hidden = moderated sheets
    for (const f of fs.readdirSync(path.join(sheetsDir, sub.name))) {
      if (!f.endsWith('.json')) continue;
      try {
        const s = JSON.parse(fs.readFileSync(path.join(sheetsDir, sub.name, f), 'utf8'));
        if (!s.license || !s.tracks) continue; // license is mandatory
        const { tracks, ...meta } = s;
        items.push({ ...meta, path: `${sub.name}/${f}` });
      } catch { /* skip bad file */ }
    }
  }
  items.sort((a, b) => a.title.localeCompare(b.title));
  fs.writeFileSync(path.join(sheetsDir, 'index.json'), JSON.stringify({ updated: new Date().toISOString(), count: items.length, items }));
  return items.length;
}
