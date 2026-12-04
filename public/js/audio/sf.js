// SoundFont (.sf2/.sf3) playback via the vendored SpessaSynth AudioWorklet synth (Apache-2.0, see public/vendor/spessasynth).
// Real VST plugins cannot run in a browser, so SoundFonts are the supported way to change the sound.
import { synth } from './shared.js';
import { store } from '../ui/store.js';
import { API_BASE } from '../config.js';

// instrument key (see synth.js) -> MIDI channel + General MIDI program
const CHANNELS = { piano: [0, 0], epiano: [1, 4], organ: [2, 19], strings: [3, 48], bass: [4, 33], lead: [5, 81], pluck: [6, 46] };
let lib = null, engine = null, loaded = null, loading = null;

const idb = () => new Promise((res, rej) => { const r = indexedDB.open('pianista-soundfonts', 1); r.onupgradeneeded = () => r.result.createObjectStore('banks'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('banks', mode); const q = fn(t.objectStore('banks')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
export const userBanks = async () => { try { return (await tx('readonly', (s) => s.getAllKeys())) || []; } catch { return []; } };
export const saveUserBank = (name, buf) => tx('readwrite', (s) => s.put(buf, name));
export const deleteUserBank = (name) => tx('readwrite', (s) => s.delete(name));
const readUserBank = (name) => tx('readonly', (s) => s.get(name));

export async function manifest() {
  try { const r = await fetch(`${API_BASE}/soundfonts/manifest.json`, { cache: 'no-cache' }); return r.ok ? (await r.json()).banks : []; } catch { return []; }
}

// Downloaded banks are kept on this device (Cache Storage) so switching sounds never downloads them twice.
const memBanks = new Map();
async function fetchBank(b, onStatus) {
  const url = `${API_BASE}/soundfonts/${b.file}`, key = `${url}#${b.size || 0}`;
  if (memBanks.has(key)) return memBanks.get(key);
  let cache = null; try { cache = await caches.open('pianista-soundfonts'); } catch { /* no Cache Storage (private mode / http) */ }
  const hit = cache && await cache.match(key);
  if (hit) { onStatus(`Loading ${b.name} from this device…`); const buf = await hit.arrayBuffer(); memBanks.set(key, buf); return buf; }
  onStatus(`Downloading ${b.name} (${(b.size / 1e6).toFixed(0)} MB, only the first time)…`);
  const res = await fetch(url); if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const buf = await res.arrayBuffer();
  if (cache && (!b.size || buf.byteLength === b.size)) { try { await cache.put(key, new Response(buf)); } catch { /* quota */ } } // never cache a truncated / LFS-stub file
  memBanks.set(key, buf); return buf;
}

class Engine {
  constructor(ws, ctx) { this.ws = ws; this.ctx = ctx; this.ready = false; }
  channel(instrument) { return (CHANNELS[instrument] || CHANNELS.piano)[0]; }
  setPrograms(pianoProgram = 0) { for (const [k, [ch, prog]] of Object.entries(CHANNELS)) this.ws.programChange(ch, k === 'piano' ? pianoProgram : prog); }
  noteOn(midi, vel = 0.8, dur = 1, when = 0, instrument = 'piano') {
    const ch = this.channel(instrument), time = this.ctx.currentTime + Math.max(0, when), v = Math.max(1, Math.min(127, Math.round(vel * 127)));
    this.ws.noteOn(ch, midi, v, { time }); this.ws.noteOff(ch, midi, { time: time + Math.max(0.05, dur) });
  }
  hold(midi, vel = 0.85, instrument = 'piano') {
    const ch = this.channel(instrument); this.ws.noteOn(ch, midi, Math.round(vel * 127));
    return { release: () => this.ws.noteOff(ch, midi) };
  }
  stopAll() { this.ws.stopAll?.(); }
}

async function ensureEngine() {
  if (engine) return engine;
  synth.init();
  lib ||= await import('../../vendor/spessasynth/spessasynth.bundle.js');
  await synth.ctx.audioWorklet.addModule('vendor/spessasynth/spessasynth_processor.min.js');
  const ws = new lib.WorkletSynthesizer(synth.ctx); ws.connect(synth.master); await ws.isReady;
  return (engine = new Engine(ws, synth.ctx));
}

/** Choose the sound: 'builtin', a manifest bank id, or 'user:<file name>'. onStatus(text) reports progress. */
export async function setSound(id, onStatus = () => {}) {
  if (!id || id === 'builtin') { synth.setEngine(null); store.setSetting('soundBank', 'builtin'); onStatus('Built-in piano'); return null; }
  if (loading) await loading.catch(() => {});
  loading = (async () => {
    const eng = await ensureEngine();
    if (loaded !== id) {
      let buf, program = 0;
      if (id.startsWith('user:')) { onStatus('Loading your SoundFont…'); buf = await readUserBank(id.slice(5)); if (!buf) throw new Error('Saved SoundFont not found'); }
      else {
        const b = (await manifest()).find((x) => x.id === id); if (!b) throw new Error('Unknown SoundFont (run: npm run soundfonts)');
        program = b.program || 0; buf = await fetchBank(b, onStatus);
      }
      onStatus('Preparing instruments…');
      await eng.ws.soundBankManager.addSoundBank(buf, 'main'); // same id replaces the previous bank
      eng.setPrograms(program); loaded = id;
    }
    synth.setEngine(eng); store.setSetting('soundBank', id); onStatus('Ready');
    return eng;
  })();
  try { return await loading; } finally { loading = null; }
}

/** Send a MIDI controller (0..1 mapped to 0..127) to every instrument channel of the SoundFont engine. false = no SoundFont engine active. */
export function controlChange(cc, v01) { if (!engine || !synth.engine) return false; const val = Math.round(Math.min(1, Math.max(0, v01)) * 127); for (const [ch] of Object.values(CHANNELS)) engine.ws.controllerChange(ch, cc, val); return true; }

/** Resolves when any SoundFont that is loading right now is ready (so recording never starts on the built-in piano by accident). */
export const ready = () => (loading ? loading.catch(() => {}) : Promise.resolve());
export async function soundLabel() { const id = currentSound(); if (!synth.engine || id === 'builtin') return 'Built-in piano'; if (id.startsWith('user:')) return id.slice(5); return (await manifest()).find((b) => b.id === id)?.name || id; }
export const currentSound = () => store.get().settings.soundBank || 'builtin';
