// Sustain pedal state shared by every screen (player, free play, editor, composer).
// Sources are tracked separately ('midi' pedal CC64, 'kbd' Space bar, 'touch' on-screen pedal) so releasing one
// never cancels another. Synth.hold() defers note releases while the pedal is down; the stage and a global badge show it.
const subs = new Set(); const srcs = new Set();

/** mode: 'hold' (pedal works while pressed), 'toggle' (each press latches on / off), 'off' (no sustain: keys play short notes even when held). */
export const sustain = {
  mode: 'hold',
  setMode(m) { this.mode = ['hold', 'toggle', 'off'].includes(m) ? m : 'hold'; this.reset(); },
  get on() { return srcs.size > 0; },
  set(on, src = 'midi') {
    const was = srcs.size > 0;
    if (this.mode === 'off') return;
    if (this.mode === 'toggle') { if (!on) return; if (srcs.has(src)) srcs.delete(src); else srcs.add(src); } // a press flips it; the release is ignored
    else if (on) srcs.add(src); else srcs.delete(src);
    const now = srcs.size > 0;
    if (now !== was) for (const fn of [...subs]) fn(now);
  },
  /** Called with true/false whenever the pedal state changes. Returns unsubscribe(). */
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  reset() { if (srcs.size) { srcs.clear(); for (const fn of [...subs]) fn(false); } },
};
