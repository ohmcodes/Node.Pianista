// Sustain pedal state shared by every screen (player, free play, editor, composer).
// Sources are tracked separately ('midi' pedal CC64, 'kbd' Space bar, 'touch' on-screen pedal) so releasing one
// never cancels another. Synth.hold() defers note releases while the pedal is down; the stage and a global badge show it.
const subs = new Set(); const srcs = new Set();

export const sustain = {
  get on() { return srcs.size > 0; },
  set(on, src = 'midi') {
    const was = srcs.size > 0;
    if (on) srcs.add(src); else srcs.delete(src);
    const now = srcs.size > 0;
    if (now !== was) for (const fn of [...subs]) fn(now);
  },
  /** Called with true/false whenever the pedal state changes. Returns unsubscribe(). */
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  reset() { if (srcs.size) { srcs.clear(); for (const fn of [...subs]) fn(false); } },
};
