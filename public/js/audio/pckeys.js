// Computer-keyboard piano + Web MIDI keyboard input, shared by the player, editor and composer.
// Layouts (by physical key, so any keyboard language works):
//   "rows"  : three octaves  low  Z X C V B N M | mid  A S D F G H J | high  Q W E R T Y U   (white keys; hold Shift = sharp)
//   "piano" : two rows with black keys  Z S X D C V G B H N J M , L . ; /  and  Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P
// [ and ] shift every row one octave down / up; the current octave is announced on screen.
import { store } from '../ui/store.js';
import { sustain } from './sustain.js';
import { synth } from './shared.js';
import { midimap, openMapDialog } from './midimap.js';

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const ROWS = [['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'], ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ'], ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU']];
const LOWER = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'];
const UPPER = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
const ROWS_MAP = new Map(ROWS.flatMap((row, r) => row.map((c, i) => [c, r * 12 + WHITE[i]])));
const PIANO_MAP = new Map([...LOWER.map((c, i) => [c, i]), ...UPPER.map((c, i) => [c, i + 12])]);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nm = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);

export const getLayout = () => store.get().settings.kbLayout || 'rows';
export const describe = (base, layout = getLayout()) => layout === 'rows' ? `Low Z–M = ${nm(base)} · Mid A–J = ${nm(base + 12)} · High Q–U = ${nm(base + 24)}  (Shift = sharp)` : `Z-row = ${nm(base)} · Q-row = ${nm(base + 12)}`;

let toastEl, toastT;
export function toast(text) {
  toastEl ||= Object.assign(document.createElement('div'), { className: 'kbtoast', role: 'status' }); if (!toastEl.isConnected) document.body.append(toastEl);
  toastEl.textContent = text; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1900);
}

/** @returns unbind(). cb: {onDown(midi), onUp(midi), onOctave?(base)}. layout: 'rows' | 'piano' | () => layout */
export function bindComputerKeyboard(cb, { base = 48, layout = getLayout, pedal = false } = {}) {
  let oct = base; const down = new Map(); // physical key -> midi it started (survives octave / shift changes)
  const lay = () => (typeof layout === 'function' ? layout() : layout);
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  const kd = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
    if (pedal && e.code === 'Space') { e.preventDefault(); sustain.set(true, 'kbd'); return; } // Space = sustain pedal (free play)
    if (e.code === 'Backslash' && !e.repeat) { // hotkey: auto sustain on / off (no pedal needed)
      toggleAutoSustain(); e.preventDefault(); return;
    }
    if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
      oct = Math.max(12, Math.min(84, oct + (e.code === 'BracketRight' ? 12 : -12))); cb.onOctave?.(oct); toast(`Octave ${e.code === 'BracketRight' ? '▲' : '▼'}  ${describe(oct, lay())}`); e.preventDefault(); return;
    }
    const map = lay() === 'rows' ? ROWS_MAP : PIANO_MAP; const off = map.get(e.code);
    if (off === undefined || e.repeat || down.has(e.code)) return;
    const m = oct + off + (lay() === 'rows' && e.shiftKey ? 1 : 0); if (m < 21 || m > 108) return;
    down.set(e.code, m); e.preventDefault(); cb.onDown(m);
  };
  const ku = (e) => { if (pedal && e.code === 'Space') { e.preventDefault(); sustain.set(false, 'kbd'); return; } const m = down.get(e.code); if (m === undefined) return; down.delete(e.code); cb.onUp(m); };
  const blur = () => { for (const m of down.values()) cb.onUp(m); down.clear(); sustain.set(false, 'kbd'); };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  return Object.assign(() => { blur(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); }, { octave: () => oct });
}

/** Panel widget: layout select + live octave readout. Place keyboardPanelHtml() in a view, then bindKeyboardPanel(root, callbacks). */
export const keyboardPanelHtml = () => `<div class="kbpanel"><label>PC keys <select class="kb-layout"><option value="rows">3 rows: low / mid / high</option><option value="piano">2 rows with black keys</option></select></label>
  <label title="Auto: notes ring a moment after you let go, no pedal needed (hotkey: Backslash key). Hold: pedal works while pressed. Toggle: press once = on, again = off. Off: notes stay short even if you hold the key."><span>Sustain</span> <select class="kb-sus"><option value="hold">Pedal: hold</option><option value="auto">Auto sustain (no pedal)</option><option value="toggle">Pedal: toggle</option><option value="off">Off (short notes)</option></select></label>
  <small class="muted kb-oct"></small><small class="muted">[ ] = octave down / up · Backslash = auto sustain on/off</small><small class="muted kb-midi"></small><button type="button" class="kb-map" title="Bind keys, pads or knobs of your MIDI device to Record, Play, Stop, Volume…">MIDI hotkeys…</button></div>`;

export function bindKeyboardPanel(root, cb, { base = 48, pedal = false } = {}) {
  const sel = root.querySelector('.kb-layout'), oct = root.querySelector('.kb-oct'); sel.value = getLayout();
  let unbind; const paint = () => { oct.textContent = describe(unbind?.octave?.() ?? base, sel.value); };
  unbind = bindComputerKeyboard({ ...cb, onOctave: (o) => { cb.onOctave?.(o); paint(); } }, { base, layout: () => sel.value, pedal });
  root.querySelector('.kb-map').onclick = openMapDialog;
  const sus = root.querySelector('.kb-sus'); sus.value = sustain.mode; sus.onchange = () => { store.setSetting('sustainMode', sus.value); sustain.setMode(sus.value); document.querySelectorAll('.kb-sus').forEach((x) => { x.value = sus.value; }); toast('Sustain: ' + sus.options[sus.selectedIndex].text); };
  sel.onchange = () => { store.setSetting('kbLayout', sel.value); paint(); toast(describe(unbind.octave(), sel.value)); }; paint();
  return unbind;
}

let volToast = 0;
/** MIDI volume (CC7 by default, or whatever knob you bound): sets the app volume everywhere and moves any visible Volume slider. */
function setVolume(v) {
  synth.setVolume(v); store.setSetting('volume', v);
  document.querySelectorAll('input#volume').forEach((el) => { el.value = v; });
  dispatchEvent(new CustomEvent('pianista:volume', { detail: v }));
  const now = performance.now(); if (now - volToast > 400) { volToast = now; toast(`Volume ${Math.round(v * 100)}%`); }
}

export function toggleAutoSustain() {
  const next = sustain.mode === 'auto' ? 'hold' : 'auto'; store.setSetting('sustainMode', next); sustain.setMode(next); document.querySelectorAll('.kb-sus').forEach((s) => { s.value = next; });
  toast(next === 'auto' ? 'Auto sustain ON  (press Backslash again to turn off)' : 'Auto sustain OFF  (pedal mode: hold)');
}

/** MIDI keyboard shift: octave and live transpose apply to every MIDI note you play (until reset or reload). */
export const midiShift = { octave: 0, transpose: 0 };
const shiftText = () => `Octave ${midiShift.octave >= 0 ? '+' : ''}${midiShift.octave} · Transpose ${midiShift.transpose >= 0 ? '+' : ''}${midiShift.transpose}`;
const shiftBy = (key, d, lim) => { midiShift[key] = Math.max(-lim, Math.min(lim, midiShift[key] + d)); toast(shiftText()); };

let tremToast = 0;
/** Tremolo knobs: depth (0..1) and speed (Hz). Moves any visible Tremolo sliders and remembers the values. */
function setTremolo(depth, rate) {
  const d = depth ?? synth.tremDepth ?? 0, r = rate ?? synth.tremRate ?? 5.5; synth.setTremolo(d, r); store.setSetting('tremoloDepth', d); store.setSetting('tremoloRate', r);
  document.querySelectorAll('.tr-depth').forEach((el) => { el.value = Math.round(d * 100); }); document.querySelectorAll('.tr-rate').forEach((el) => { el.value = Math.round(r * 10); });
  const now = performance.now(); if (now - tremToast > 400) { tremToast = now; toast(depth != null ? `Tremolo ${Math.round(d * 100)}%` : `Tremolo speed ${r.toFixed(1)} Hz`); }
}

/** Previous / next sound (SoundFont patch) from anywhere. */
async function cycleSound(dir) {
  const sf = await import('./sf.js'); const banks = await sf.manifest(), mine = await sf.userBanks();
  const ids = ['builtin', ...banks.map((b) => b.id), ...mine.map((n) => `user:${n}`)], names = ['Built-in piano', ...banks.map((b) => b.name), ...mine.map((n) => n)];
  const i = (Math.max(0, ids.indexOf(sf.currentSound())) + dir + ids.length) % ids.length; toast('Sound: ' + names[i]);
  try { await sf.setSound(ids[i], () => {}); document.querySelectorAll('.sf-select').forEach((el) => { el.value = ids[i]; }); } catch (e) { toast('Sound error: ' + e.message); }
}
/** Sound shaping knobs (attack / decay / release / cutoff / resonance) work on SoundFont sounds through the standard MIDI controllers. */
let ccToast = 0;
const shaper = (name, cc) => async (v) => {
  const sf = await import('./sf.js'); const ok = sf.controlChange(cc, v); const now = performance.now();
  if (now - ccToast > 500) { ccToast = now; toast(ok ? `${name} ${Math.round(v * 100)}%` : `${name}: pick a SoundFont sound first (Sound menu)`); }
};

midimap.register({
  volume: setVolume, autoSustain: toggleAutoSustain,
  octave: (d) => shiftBy('octave', d, 4), transpose: (d) => shiftBy('transpose', d, 12),
  octaveUp: () => shiftBy('octave', 1, 4), octaveDown: () => shiftBy('octave', -1, 4), transposeUp: () => shiftBy('transpose', 1, 12), transposeDown: () => shiftBy('transpose', -1, 12),
  shiftReset: () => { midiShift.octave = 0; midiShift.transpose = 0; toast('Octave and transpose reset'); },
  tremolo: (v) => setTremolo(v, null), tremoloRate: (v) => setTremolo(null, 1 + v * 11), pedal: (on) => sustain.set(!!on, 'midi'), soundPrev: () => cycleSound(-1), soundNext: () => cycleSound(1),
  attack: shaper('Attack', 73), decay: shaper('Decay', 75), release: shaper('Release', 72), cutoff: shaper('Cutoff', 74), resonance: shaper('Resonance', 71),
}); // always available, on every screen

// ---- Web MIDI hub: ONE connection for the whole app (hotkeys work on every screen); screens subscribe with bindMidi() ----
const hub = { started: false, access: null, names: undefined, subs: new Set(), active: new Map() }; // active: physical note -> sounded note (so a note-off matches its transposed note-on)
const tellStatus = (names) => { hub.names = names; for (const sub of hub.subs) sub.onStatus?.(names); document.getElementById('midiBtn')?.classList.toggle('on', !!names?.length); };
function onMsg(e) {
  if (midimap.handle(e.data)) return;
  const [s, d1, d2] = e.data, k = s & 0xf0;
  if (k === 0xb0 && d1 === 64) { sustain.set(d2 >= 64, 'midi'); return; }
  if (k === 0x90 && d2 > 0) { const m = Math.max(0, Math.min(127, d1 + midiShift.octave * 12 + midiShift.transpose)); hub.active.set(d1, m); for (const sub of hub.subs) sub.cb.onDown(m, d2 / 127); }
  else if (k === 0x80 || (k === 0x90 && d2 === 0)) { const m = hub.active.get(d1) ?? d1; hub.active.delete(d1); for (const sub of hub.subs) sub.cb.onUp(m); }
}
export function startMidiHub() {
  if (hub.started) return; hub.started = true; store.setSetting('midiSeen', true);
  if (!navigator.requestMIDIAccess) { tellStatus(null); return; }
  const hook = () => { const names = []; hub.access.inputs.forEach((i) => { names.push(i.name); i.onmidimessage = onMsg; }); tellStatus(names); };
  navigator.requestMIDIAccess().then((a) => { hub.access = a; a.onstatechange = hook; hook(); }).catch(() => tellStatus([]));
}

/** Screens call this to receive MIDI notes: cb {onDown(midi, velocity 0..1), onUp(midi)}. @returns unbind(). */
export function bindMidi(cb, onStatus = () => {}) {
  startMidiHub(); const sub = { cb, onStatus }; hub.subs.add(sub); if (hub.names !== undefined) onStatus(hub.names);
  return () => { hub.subs.delete(sub); for (const m of hub.active.values()) cb.onUp(m); sustain.set(false, 'midi'); };
}
