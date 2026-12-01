// Live recording into a piano-roll track, shared by Create and Compose.
// Two modes: 'mic' = play a REAL piano near the microphone (notes + lengths come from the detector),
//            'keys' = play the PC keyboard or a MIDI keyboard (callers forward their key events to noteOn/noteOff).
// A 4-beat count-in with clicks starts it; notes are quantized to the roll's snap. Stop writes any held notes.
import { Mic } from '../mic/mic.js';

export class Recorder {
  /** @param o {synth, getBpm(), getSnap(), getTrack() -> {notes:[]}, onFrame(beat, counting), onChange(), onState(active)} */
  constructor(o) { this.o = o; this.state = null; }
  get active() { return !!this.state; }
  get mode() { return this.state?.mode ?? null; }
  get capturing() { return !!this.state && !this.state.counting; }

  async start(mode) {
    if (this.state) return;
    const { synth } = this.o; const bpm = this.o.getBpm(); const beatMs = 60000 / bpm; const open = new Map(); const track = this.o.getTrack();
    const st = { mode, open, track, counting: true, t0: performance.now() + beatMs * 4, raf: 0, mic: null };
    this.state = st;
    if (mode === 'mic') {
      try { st.mic = new Mic(); st.mic.sens = 0.6; st.mic.setRange(36, 96); st.mic.onNote = (m) => this.noteOn(m); st.mic.onOff = (m) => this.noteOff(m); await st.mic.start(); }
      catch (e) { st.mic?.stop(); this.state = null; throw e; }
      st.t0 = performance.now() + beatMs * 4; // restart the clock after the permission prompt
    }
    for (let i = 0; i < 4; i++) setTimeout(() => this.state === st && synth.noteOn(i === 0 ? 84 : 79, 0.6, 0.05, 0, 'pluck'), i * beatMs);
    const loop = () => { if (this.state !== st) return; const b = this.beat(); st.counting = b < 0; this.o.onFrame?.(b, st.counting); st.raf = requestAnimationFrame(loop); };
    this.o.onState?.(true); loop();
  }

  beat() { return this.state ? ((performance.now() - this.state.t0) / 60000) * this.o.getBpm() : 0; }

  noteOn(m) { const s = this.state; if (!s || s.counting || s.open.has(m)) return; s.open.set(m, this.beat()); }
  noteOff(m) { const s = this.state; if (!s || !s.open.has(m)) return; this.#push(s.track, m, s.open.get(m), this.beat()); s.open.delete(m); this.o.onChange?.(); }

  #push(track, m, start, end) {
    const snap = this.o.getSnap(), q = (b) => Math.round(b / snap) * snap; const t = Math.max(0, q(start));
    track.notes.push({ t, d: Math.max(snap, q(end) - t || snap), midi: m });
  }

  stop() {
    const s = this.state; if (!s) return 0;
    const now = this.beat(); for (const [m, start] of s.open) this.#push(s.track, m, start, now);
    cancelAnimationFrame(s.raf); s.mic?.stop(); this.state = null; this.o.onState?.(false); this.o.onChange?.();
    return s.track.notes.length;
  }
}
