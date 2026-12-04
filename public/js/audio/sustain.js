// Sustain pedal state shared by every screen (player, free play, editor, composer).
// Sources are tracked separately ('midi' pedal CC64, 'kbd' Space bar, 'touch' on-screen pedal) so releasing one
// never cancels another. Synth.hold() defers note releases while the pedal is down; the stage and a global badge show it.
const subs = new Set(); const srcs = new Set();

/** mode: 'auto' (no pedal needed: released keys keep ringing ~1.5 s; a real pedal still adds to it), 'hold' (pedal works while pressed), 'toggle' (each press latches on / off), 'off' (no sustain: keys play short notes even when held). */
export const sustain = {
  mode: 'hold',
  setMode(m) { this.mode = ['hold', 'toggle', 'auto', 'off'].includes(m) ? m : 'hold'; this.reset(); for (const fn of [...subs]) fn(this.on); },
  get active() { return this.on || this.mode === 'auto'; }, // what indicators show
  AUTO_MS: 1500,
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
