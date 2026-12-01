/** Built-in acoustic-piano synth (additive + hammer noise). SoundFont engines plug in via setEngine(). */
export class Synth {
  constructor() { this.ctx = null; this.engine = null; this.volume = 0.8; }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain(); this.master.gain.value = this.volume;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
  }

  async resume() { this.init(); if (this.ctx.state !== 'running') await this.ctx.resume(); }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setEngine(engine) { this.engine = engine; } // engine: {noteOn(midi, vel, dur, when)}

  noteOn(midi, vel = 0.8, dur = 1.2, when = 0) {
    this.init();
    if (this.ctx.state !== 'running') this.ctx.resume();
    if (this.engine) return this.engine.noteOn(midi, vel, dur, when);
    const ctx = this.ctx; const t0 = ctx.currentTime + when;
    const f = 440 * 2 ** ((midi - 69) / 12);
    const decay = Math.max(0.6, 3.2 - (midi - 36) * 0.04) * (0.6 + dur * 0.4);
    const out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, 1500 + vel * 4000 + f);
    out.connect(lp).connect(this.out || this.master);
    const peak = 0.32 * vel;
    out.gain.setValueAtTime(0, t0);
    out.gain.linearRampToValueAtTime(peak, t0 + 0.004);
    out.gain.exponentialRampToValueAtTime(peak * 0.35, t0 + 0.25);
    out.gain.exponentialRampToValueAtTime(0.0008, t0 + decay);
    const partials = [[1, 1], [2, 0.5], [3, 0.28], [4, 0.18], [5, 0.1], [6, 0.06]];
    for (const [k, g] of partials) {
      if (f * k > 12000) break;
      const o = ctx.createOscillator(); o.type = k === 1 ? 'triangle' : 'sine';
      o.frequency.value = f * k * (1 + k * k * 0.00008); // slight inharmonicity
      const pg = ctx.createGain(); pg.gain.setValueAtTime(g, t0);
      pg.gain.exponentialRampToValueAtTime(0.001, t0 + decay / (0.8 + k * 0.5));
      o.connect(pg).connect(out); o.start(t0); o.stop(t0 + decay + 0.1);
    }
    // hammer thump
    const nb = ctx.createBuffer(1, 1024, ctx.sampleRate); const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const ns = ctx.createBufferSource(); ns.buffer = nb;
    const ng = ctx.createGain(); ng.gain.value = 0.05 * vel;
    ns.connect(ng).connect(out); ns.start(t0);
  }
}

/** Scheduled playback of a lesson (editor preview). Returns {stop(), startedAt, ctx} - stop() silences everything. */
export function playLesson(synth, lesson, fromBeat = 0) {
  synth.init(); synth.resume();
  const ctx = synth.ctx; const bus = ctx.createGain(); bus.connect(synth.master);
  const bps = lesson.bpm / 60; const t0 = ctx.currentTime + 0.1;
  const prev = synth.out; synth.out = bus;
  for (const tr of lesson.tracks) for (const n of tr.notes) {
    if (n.t + n.d <= fromBeat) continue;
    synth.noteOn(n.midi, 0.75, n.d / bps, Math.max(0, (n.t - fromBeat) / bps) + 0.1);
  }
  synth.out = prev;
  return { ctx, t0, fromBeat, bps, stop() { bus.gain.cancelScheduledValues(0); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(() => bus.disconnect(), 300); }, beat() { return fromBeat + (ctx.currentTime - t0) * bps; } };
}
