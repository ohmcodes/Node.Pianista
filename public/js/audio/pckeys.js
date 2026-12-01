// Computer-keyboard piano + Web MIDI keyboard input, shared by the player, editor and composer.
// PC layout (by physical key, so it works on any keyboard language): lower row Z..M = C3..B3, upper row Q..U = C4..B4, ] / [ shift the octave.
const LOWER = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'];
const UPPER = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
const MAP = new Map([...LOWER.map((c, i) => [c, i]), ...UPPER.map((c, i) => [c, i + 12])]);
export const KEYBOARD_HINT = 'PC keys: Z S X D C V G B H N J M = C D E F… (low row), Q 2 W 3 E R 5 T 6 Y 7 U (high row). [ ] change octave.';

/** @returns unbind(). cb: {onDown(midi), onUp(midi), onOctave?(base)} */
export function bindComputerKeyboard(cb, { base = 48 } = {}) {
  let oct = base; const down = new Map(); // physical key -> midi it started (survives octave changes)
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  const kd = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
    if (e.code === 'BracketRight' || e.code === 'BracketLeft') { oct = Math.max(12, Math.min(84, oct + (e.code === 'BracketRight' ? 12 : -12))); cb.onOctave?.(oct); return; }
    const off = MAP.get(e.code); if (off === undefined || e.repeat || down.has(e.code)) return;
    const m = oct + off; if (m < 21 || m > 108) return;
    down.set(e.code, m); e.preventDefault(); cb.onDown(m);
  };
  const ku = (e) => { const m = down.get(e.code); if (m === undefined) return; down.delete(e.code); cb.onUp(m); };
  const blur = () => { for (const m of down.values()) cb.onUp(m); down.clear(); };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  return () => { blur(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); };
}

/** Web MIDI input (USB / Bluetooth keyboards; Chrome, Edge, Android). Hot-plug aware. @returns unbind(). */
export function bindMidi(cb, onStatus = () => {}) {
  let access = null, dead = false;
  const hook = () => { const names = []; access?.inputs.forEach((i) => { names.push(i.name); i.onmidimessage = (e) => { const [s, d1, d2] = e.data; const k = s & 0xf0; if (k === 0x90 && d2 > 0) cb.onDown(d1, d2 / 127); else if (k === 0x80 || (k === 0x90 && d2 === 0)) cb.onUp(d1); }; }); onStatus(names); };
  if (navigator.requestMIDIAccess) navigator.requestMIDIAccess().then((a) => { if (dead) return; access = a; a.onstatechange = hook; hook(); }).catch(() => onStatus([]));
  else onStatus(null);
  return () => { dead = true; access?.inputs.forEach((i) => { i.onmidimessage = null; }); if (access) access.onstatechange = null; };
}
