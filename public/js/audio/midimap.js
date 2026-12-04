// MIDI hotkeys ("MIDI learn"): bind any key, pad, button or knob on your MIDI device to an app action.
// Screens register the actions they support (register()); bindMidi() asks handle() first and plays the note only if it was not consumed.
import { store } from '../ui/store.js';

export const ACTIONS = {
  record: 'Record / stop recording', playpause: 'Play / pause', stop: 'Stop', restart: 'Restart', listen: 'Listen (play the sheet)',
  playback: 'Play back my recording', volume: 'Volume (knob / fader)', autoSustain: 'Auto sustain on / off',
};
const CONTINUOUS = new Set(['volume']);
const DEFAULTS = { volume: { t: 'c', n: 7 } }; // the standard MIDI volume controller
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const handlers = new Map(); let learning = null; const ccDown = new Set(); const eaten = new Set();
const table = () => ({ ...DEFAULTS, ...(store.get().settings.midiMap || {}) });

export const label = (b) => (!b ? 'not set' : b.t === 'n' ? `Key ${NAMES[b.n % 12]}${Math.floor(b.n / 12) - 1} (note ${b.n})` : `Knob / button CC ${b.n}`);

export const midimap = {
  bindings: table,
  /** Screens call this with {action: fn(value 0..1)}; returns unregister(). */
  register(obj) { for (const [k, fn] of Object.entries(obj)) handlers.set(k, fn); return () => { for (const [k, fn] of Object.entries(obj)) if (handlers.get(k) === fn) handlers.delete(k); }; },
  has: (a) => handlers.has(a),
  set(action, b) { const m = { ...(store.get().settings.midiMap || {}) }; m[action] = b; store.setSetting('midiMap', m); },
  learn(action, done) { learning = { action, done }; },
  cancelLearn() { learning = null; },
  get learning() { return learning?.action || null; },
  /** @returns true when the message belonged to a hotkey (or learning) and must not play as a piano key. */
  handle(data) {
    const [s, d1, d2] = data, k = s & 0xf0, noteOn = k === 0x90 && d2 > 0, noteOff = k === 0x80 || (k === 0x90 && d2 === 0), cc = k === 0xb0;
    if (learning) {
      if (noteOn || cc) { const b = noteOn ? { t: 'n', n: d1 } : { t: 'c', n: d1 }; const { action, done } = learning; learning = null; this.set(action, b); if (noteOn) eaten.add(d1); done?.(b); return true; }
      return noteOn || noteOff; // while learning, keys must not play
    }
    if (noteOff && eaten.delete(d1)) return true;
    for (const [action, b] of Object.entries(table())) {
      const fn = handlers.get(action); if (!b || !fn) continue;
      if (b.t === 'n' && b.n === d1 && (noteOn || noteOff)) { if (noteOn) { eaten.add(d1); fn(1); } return true; }
      if (b.t === 'c' && cc && b.n === d1) {
        if (CONTINUOUS.has(action)) fn(d2 / 127);
        else { const key = action; if (d2 >= 64 && !ccDown.has(key)) { ccDown.add(key); fn(1); } else if (d2 < 64) ccDown.delete(key); }
        return true;
      }
    }
    return false;
  },
};

/** Small modal: pick an action, press a key / pad / knob on the MIDI device to bind it. */
export function openMapDialog() {
  const wrap = document.createElement('div'); wrap.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.55);display:grid;place-items:center;padding:16px';
  const box = document.createElement('div'); box.className = 'panel'; box.style.cssText = 'width:min(520px,100%);max-height:90vh;overflow:auto;background:var(--bg)';
  wrap.append(box); document.body.append(wrap);
  const close = () => { midimap.cancelLearn(); wrap.remove(); };
  wrap.onclick = (e) => { if (e.target === wrap) close(); };
  const paint = () => {
    const t = table();
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><b>MIDI hotkeys</b><button type="button" id="mm-x">Close</button></div>
      <small class="muted">Click <b>Learn</b>, then press a key, pad, button or turn a knob on your MIDI device. Pads and buttons are best (a piano key you bind stops playing its note). Needs a MIDI device and Chrome / Edge.</small>
      ${Object.entries(ACTIONS).map(([a, name]) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:8px"><span>${name}${midimap.has(a) ? '' : ' <small class="muted">(not on this screen)</small>'}<br><small class="muted">${midimap.learning === a ? '<b>Waiting… press something on your MIDI device</b>' : label(t[a])}</small></span><span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" data-l="${a}">${midimap.learning === a ? 'Cancel' : 'Learn'}</button><button type="button" data-c="${a}">Clear</button></span></div>`).join('')}`;
    box.querySelector('#mm-x').onclick = close;
    box.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => { if (midimap.learning === b.dataset.l) midimap.cancelLearn(); else midimap.learn(b.dataset.l, paint); paint(); }; });
    box.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { midimap.cancelLearn(); midimap.set(b.dataset.c, null); paint(); }; });
  };
  paint();
}
