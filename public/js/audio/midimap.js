// MIDI hotkeys ("MIDI learn"): bind any key, pad, button, knob or slider of your MIDI device to an app action.
// Screens (and the always-on global handlers in pckeys.js) register the actions they support with register();
// the MIDI hub asks handle() first and plays a note only if it was not consumed.
// Action kinds: btn (fires once per press), hold (press = 1, release = 0: pedal-like), cont (knob / fader, value 0..1),
// step (endless encoder or up/down knob: fires -1 / +1 per detent; absolute knobs are turned into steps).
import { store } from '../ui/store.js';

export const GROUPS = ['Transport', 'Loop', 'Tracks & sounds', 'Knobs & sliders', 'Octave & transpose', 'Sound shaping & effects', 'Looks & modes'];
export const ACTIONS = {
  record: ['Transport', 'Record / stop recording', 'btn'], playpause: ['Transport', 'Play / pause', 'btn'], stop: ['Transport', 'Stop', 'btn'],
  restart: ['Transport', 'Restart', 'btn'], listen: ['Transport', 'Listen (play the sheet)', 'btn'], playback: ['Transport', 'Play back my recording', 'btn'],
  loopA: ['Loop', 'Loop: set start (L)', 'btn'], loopB: ['Loop', 'Loop: set end (R)', 'btn'], loopClear: ['Loop', 'Loop: clear / on-off', 'btn'],
  trackPrev: ['Tracks & sounds', 'Previous track / hand', 'btn'], trackNext: ['Tracks & sounds', 'Next track / hand', 'btn'],
  soundPrev: ['Tracks & sounds', 'Previous sound (patch)', 'btn'], soundNext: ['Tracks & sounds', 'Next sound (patch)', 'btn'],
  volume: ['Knobs & sliders', 'Volume (knob / fader)', 'cont'], speed: ['Knobs & sliders', 'Speed (Play screen)', 'cont'],
  zoom: ['Knobs & sliders', 'Zoom sideways (Create / Compose)', 'cont'], vzoom: ['Knobs & sliders', 'Zoom vertically (Create / Compose)', 'cont'],
  octave: ['Octave & transpose', 'Octave (up / down knob)', 'step'], transpose: ['Octave & transpose', 'Live transpose (up / down knob)', 'step'],
  octaveUp: ['Octave & transpose', 'Octave up (button)', 'btn'], octaveDown: ['Octave & transpose', 'Octave down (button)', 'btn'],
  transposeUp: ['Octave & transpose', 'Transpose up (button)', 'btn'], transposeDown: ['Octave & transpose', 'Transpose down (button)', 'btn'],
  shiftReset: ['Octave & transpose', 'Reset octave and transpose', 'btn'],
  pedal: ['Octave & transpose', 'Sustain pedal (button, hold)', 'hold'], autoSustain: ['Octave & transpose', 'Auto sustain on / off', 'btn'],
  tremolo: ['Sound shaping & effects', 'Tremolo depth (knob)', 'cont'], tremoloRate: ['Sound shaping & effects', 'Tremolo speed (knob)', 'cont'],
  attack: ['Sound shaping & effects', 'Attack', 'cont'], decay: ['Sound shaping & effects', 'Decay', 'cont'], release: ['Sound shaping & effects', 'Release', 'cont'],
  cutoff: ['Sound shaping & effects', 'Filter cutoff (brightness)', 'cont'], resonance: ['Sound shaping & effects', 'Filter resonance', 'cont'],
  modeToggle: ['Looks & modes', 'Wait / Play-along mode', 'btn'], handsNext: ['Looks & modes', 'Next hands (both / right / left)', 'btn'],
  fxNext: ['Looks & modes', 'Next hit effect', 'btn'], bgNext: ['Looks & modes', 'Next background', 'btn'],
  sizeNext: ['Looks & modes', 'Next keyboard size (Free play)', 'btn'], micToggle: ['Looks & modes', 'Microphone on / off', 'btn'],
};
const DEFAULTS = { volume: { t: 'c', n: 7 } }; // the standard MIDI volume controller
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// how many knob ticks make one step for absolute (pot-style) knobs; endless encoders (detected from their values) step on every tick
const TICKS = { octave: 22, transpose: 10 };

const handlers = new Map(); let learning = null; const down = new Set(); const eaten = new Set(); const last = new Map(); const acc = new Map(); const rel = new Set(); const streak = new Map(); const watchers = new Set();
const table = () => ({ ...DEFAULTS, ...(store.get().settings.midiMap || {}) });
export const label = (b) => (!b ? 'not set' : b.t === 'n' ? `Key ${NAMES[b.n % 12]}${Math.floor(b.n / 12) - 1} (note ${b.n})` : `Knob / button CC ${b.n}`);

/** Direction of one knob message. Handles endless encoders (1 / 127, 65 / 63) and absolute knobs (compares with the last value). */
function dirOf(n, v) {
  const p = last.get(n); last.set(n, v);
  const near = v <= 3 || v >= 125 || (v >= 62 && v <= 66 && v !== 64), st = near ? (streak.get(n) || 0) + 1 : 0; streak.set(n, st); // endless encoders keep sending values next to 0 / 64 / 127
  if (st >= 2) rel.add(n); else if (st === 0) rel.delete(n);
  if (p == null || v === p) return v < 64 ? 1 : -1;
  const d = v - p; return Math.abs(d) <= 32 ? (d > 0 ? 1 : -1) : (v < 64 ? 1 : -1);
}
const describe = (data) => { const [s, d1, d2] = data, k = s & 0xf0, ch = (s & 15) + 1; return k === 0x90 && d2 > 0 ? `Note ${NAMES[d1 % 12]}${Math.floor(d1 / 12) - 1} (${d1}) velocity ${d2} · ch ${ch}` : k === 0x80 || k === 0x90 ? `Note off ${d1}` : k === 0xb0 ? `CC ${d1} = ${d2} · ch ${ch}` : k === 0xc0 ? `Program change ${d1}` : k === 0xe0 ? 'Pitch bend' : `MIDI 0x${s.toString(16)} ${d1} ${d2}`; };

export const midimap = {
  bindings: table,
  /** Screens call this with {action: fn(value)}; returns unregister(). */
  register(obj) { for (const [k, fn] of Object.entries(obj)) handlers.set(k, fn); return () => { for (const [k, fn] of Object.entries(obj)) if (handlers.get(k) === fn) handlers.delete(k); }; },
  has: (a) => handlers.has(a),
  /** Called with a text description of every incoming MIDI message (the dialog shows it so you can see what a control sends). */
  watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
  set(action, b) { const m = { ...(store.get().settings.midiMap || {}) }; m[action] = b; store.setSetting('midiMap', m); },
  learn(action, done) { learning = { action, done }; },
  cancelLearn() { learning = null; },
  get learning() { return learning?.action || null; },
  /** @returns true when the message belonged to a hotkey (or learning) and must not play as a piano key. */
  handle(data) {
    const [s, d1, d2] = data, k = s & 0xf0, noteOn = k === 0x90 && d2 > 0, noteOff = k === 0x80 || (k === 0x90 && d2 === 0), cc = k === 0xb0;
    if (watchers.size && k !== 0xf0 && k !== 0xd0) { const t = describe(data); for (const w of [...watchers]) w(t); }
    if (learning) {
      if (noteOn || cc) { const b = noteOn ? { t: 'n', n: d1 } : { t: 'c', n: d1 }; const { action, done } = learning; learning = null; this.set(action, b); if (noteOn) eaten.add(d1); done?.(b); return true; }
      return noteOn || noteOff; // while learning, keys must not play
    }
    if (noteOff && eaten.delete(d1)) return true;
    let used = false;
    for (const [action, b] of Object.entries(table())) {
      const fn = handlers.get(action); if (!b || !fn) continue; const kind = ACTIONS[action]?.[2] || 'btn';
      if (b.t === 'n' && b.n === d1 && (noteOn || noteOff)) {
        used = true;
        if (kind === 'hold') fn(noteOn ? 1 : 0); else if (noteOn) { eaten.add(d1); fn(1); }
      } else if (b.t === 'c' && cc && b.n === d1) {
        used = true; const key = action;
        if (kind === 'cont') fn(d2 / 127);
        else if (kind === 'step') { const d = dirOf(d1, d2), need = rel.has(d1) ? 1 : (TICKS[action] || 8); const a = (acc.get(key) || 0) + d; if (Math.abs(a) >= need) { fn(Math.sign(a)); acc.set(key, 0); } else acc.set(key, a); }
        else if (kind === 'hold') { if (d2 >= 64 && !down.has(key)) { down.add(key); fn(1); } else if (d2 < 64 && down.has(key)) { down.delete(key); fn(0); } }
        else if (d2 >= 64 && !down.has(key)) { down.add(key); fn(1); } else if (d2 < 64) down.delete(key);
      }
    }
    return used;
  },
};

/** Select helper for "next" actions: move a <select> forward / back (wrapping) and fire its change event. */
export function cycleSelect(el, dir = 1) { if (!el || !el.options.length) return; el.selectedIndex = (el.selectedIndex + dir + el.options.length) % el.options.length; el.dispatchEvent(new Event('change')); }
/** Slider helper for knob actions: set a range input from 0..1 and fire its input event. */
export function setRange01(el, v) { if (!el) return; const lo = +el.min || 0, hi = +el.max || 100; el.value = String(lo + (hi - lo) * Math.min(1, Math.max(0, v))); el.dispatchEvent(new Event('input')); }

/** Modal: pick an action, press a key / pad / knob on the MIDI device to bind it. Works on every screen (header button). */
export function openMapDialog() {
  if (document.getElementById('midimap-dialog')) return;
  const wrap = document.createElement('div'); wrap.id = 'midimap-dialog'; wrap.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.55);display:grid;place-items:center;padding:16px';
  const box = document.createElement('div'); box.className = 'panel'; box.style.cssText = 'width:min(640px,100%);max-height:90vh;overflow:auto;background:var(--bg)';
  wrap.append(box); document.body.append(wrap);
  let lastMsg = 'nothing yet: move a knob or press a key'; const stopWatch = midimap.watch((t) => { lastMsg = t; const el = box.querySelector('#mm-last'); if (el) el.textContent = t; });
  const close = () => { midimap.cancelLearn(); stopWatch(); wrap.remove(); };
  wrap.onclick = (e) => { if (e.target === wrap) close(); };
  const paint = () => {
    const t = table(), keep = box.scrollTop;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><b>MIDI hotkeys</b><button type="button" id="mm-x">Close</button></div>
      <small class="muted">Click <b>Learn</b>, then press a key, pad or button, or turn a knob / move a slider on your MIDI device. Pads, buttons and knobs are best (a piano key you bind stops playing its note). Needs a MIDI device and Chrome / Edge. Actions marked "not on this screen" are saved and work on the screen that has them.</small>
      <div class="muted" style="font-size:12px">Last message: <b id="mm-last">${lastMsg}</b></div>
      ${GROUPS.map((gr) => `<div style="margin-top:8px"><b style="font-size:13px">${gr}</b>${Object.entries(ACTIONS).filter(([, v]) => v[0] === gr).map(([a, [, name]]) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:8px;padding:3px 0"><span>${name}${midimap.has(a) ? '' : ' <small class="muted">(not on this screen)</small>'}<br><small class="muted">${midimap.learning === a ? '<b>Waiting… press / turn something on your MIDI device</b>' : label(t[a])}</small></span><span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" data-l="${a}">${midimap.learning === a ? 'Cancel' : 'Learn'}</button><button type="button" data-c="${a}">Clear</button></span></div>`).join('')}</div>`).join('')}`;
    box.scrollTop = keep;
    box.querySelector('#mm-x').onclick = close;
    box.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => { if (midimap.learning === b.dataset.l) midimap.cancelLearn(); else midimap.learn(b.dataset.l, paint); paint(); }; });
    box.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { midimap.cancelLearn(); midimap.set(b.dataset.c, null); paint(); }; });
  };
  paint();
}
