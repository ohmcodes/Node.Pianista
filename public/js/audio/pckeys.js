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
  const sus = root.querySelector('.kb-sus'); sus.value = sustain.mode; sus.onchange = () => { store.setSetting('sustainMode', sus.value); sustain.setMode(sus.value); toast('Sustain: ' + sus.options[sus.selectedIndex].text); };
  sel.onchange = () => { store.setSetting('kbLayout', sel.value); paint(); toast(describe(unbind.octave(), sel.value)); }; paint();
  return unbind;
}

let volToast = 0;
/** MIDI volume (CC7, a knob or fader on the keyboard): sets the app volume everywhere and moves any visible Volume slider. */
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
midimap.register({ volume: setVolume, autoSustain: toggleAutoSustain }); // available on every screen

/** Web MIDI input (USB / Bluetooth keyboards; Chrome, Edge, Android). Hot-plug aware. @returns unbind(). */
export function bindMidi(cb, onStatus = () => {}) {
  let access = null, dead = false;
  const hook = () => { const names = []; access?.inputs.forEach((i) => { names.push(i.name); i.onmidimessage = (e) => { if (midimap.handle(e.data)) return; const [s, d1, d2] = e.data; const k = s & 0xf0; if (k === 0xb0 && d1 === 7) setVolume(d2 / 127); else if (k === 0xb0 && d1 === 64) sustain.set(d2 >= 64, 'midi'); else if (k === 0x90 && d2 > 0) cb.onDown(d1, d2 / 127); else if (k === 0x80 || (k === 0x90 && d2 === 0)) cb.onUp(d1); }; }); onStatus(names); };
  if (navigator.requestMIDIAccess) navigator.requestMIDIAccess().then((a) => { if (dead) return; access = a; a.onstatechange = hook; hook(); }).catch(() => onStatus([]));
  else onStatus(null);
  return () => { dead = true; sustain.set(false, 'midi'); access?.inputs.forEach((i) => { i.onmidimessage = null; }); if (access) access.onstatechange = null; };
}
