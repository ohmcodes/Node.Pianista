import { sustain } from './sustain.js';
/** Built-in instruments (WebAudio, no samples). SoundFont engines plug in via setEngine(). Works on a live or Offline context. */
export const INSTRUMENTS = { piano: 'Acoustic piano', epiano: 'Electric piano', organ: 'Organ', strings: 'Strings', bass: 'Bass', lead: 'Synth lead', pluck: 'Pluck / harp' };

export class Synth {
  /** @param ctx optional existing context (OfflineAudioContext for exporting) */
  constructor(ctx = null) { this.ctx = ctx; this.offline = !!ctx; this.engine = null; this.volume = 0.8; this.out = null; if (ctx) this.init(); }

  init() {
    if (this.master) return;
    this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    // sources -> master (unity) -> compressor -> tremolo -> volume -> speakers. The volume sits AFTER the compressor:
    // before, the compressor (threshold -24 dB, ratio 12) squashed the level back up and the volume slider barely changed anything.
    this.master = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    this.trem = this.ctx.createGain(); this.vol = this.ctx.createGain();
    this.master.connect(comp).connect(this.trem).connect(this.vol).connect(this.ctx.destination);
    if (!this.offline) { this.lfo = this.ctx.createOscillator(); this.lfoGain = this.ctx.createGain(); this.lfo.connect(this.lfoGain).connect(this.trem.gain); this.lfo.start(); }
    this.applyGain(); this.applyTremolo();
  }

  async resume() { this.init(); if (!this.offline && this.ctx.state !== 'running') await this.ctx.resume(); }
  setVolume(v) { this.volume = v; this.applyGain(); }
  /** Hard mute for 'hear only my own piano': silences every sound the app makes. */
  setMuted(m) { this.muted = !!m; this.applyGain(); }
  applyGain() { if (this.vol) this.vol.gain.value = this.muted ? 0 : this.volume; }
  /** Tremolo (the pulsing volume effect): depth 0..1, rate in Hz. Works for the built-in and SoundFont sounds. */
  setTremolo(depth, rate = this.tremRate ?? 5.5) { this.tremDepth = Math.min(1, Math.max(0, depth)); this.tremRate = rate; this.applyTremolo(); }
  applyTremolo() { if (!this.lfo) return; const d = this.tremDepth || 0; this.trem.gain.value = 1 - d / 2; this.lfoGain.gain.value = d / 2; this.lfo.frequency.value = this.tremRate || 5.5; }
  setEngine(engine) { this.engine = engine; } // engine: {noteOn(midi, vel, dur, when, instrument)}

  /** Play one note. when = seconds from now (or from 0 on an offline context). */
  noteOn(midi, vel = 0.8, dur = 1.2, when = 0, instrument = 'piano') {
    this.init();
    if (!this.offline && this.ctx.state !== 'running') this.ctx.resume();
    if (this.engine) return this.engine.noteOn(midi, vel, dur, when, instrument);
    const ctx = this.ctx; const t0 = (this.offline ? 0 : ctx.currentTime) + when;
    const f = 440 * 2 ** ((midi - 69) / 12);
    const dest = this.out || this.master;
    const env = ctx.createGain(); env.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    env.connect(lp).connect(dest);
    const osc = (type, freq, gain, stopAt, detune = 0) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
      const g = ctx.createGain(); g.gain.value = gain; o.connect(g).connect(env); o.start(t0); o.stop(stopAt); return g;
    };
    const rel = Math.max(dur, 0.08);

    switch (instrument) {
      case 'organ': {
        lp.frequency.value = 6000; const end = t0 + rel + 0.12;
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.2 * vel, t0 + 0.01); env.gain.setValueAtTime(0.2 * vel, t0 + rel); env.gain.linearRampToValueAtTime(0, end);
        [[1, 1], [2, 0.7], [3, 0.4], [4, 0.3], [6, 0.18], [8, 0.12]].forEach(([k, g]) => f * k < 9000 && osc('sine', f * k, g * 0.5, end + 0.05));
        return;
      }
      case 'strings': {
        lp.frequency.value = Math.min(5000, 900 + f * 2); const end = t0 + rel + 0.5;
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.16 * vel, t0 + 0.18); env.gain.setValueAtTime(0.16 * vel, t0 + rel); env.gain.linearRampToValueAtTime(0, end);
        osc('sawtooth', f, 0.5, end + 0.05, -8); osc('sawtooth', f, 0.5, end + 0.05, 8); return;
      }
      case 'bass': {
        lp.frequency.value = 700 + vel * 600; const end = t0 + Math.max(rel, 0.25) + 0.1;
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.5 * vel, t0 + 0.01); env.gain.exponentialRampToValueAtTime(0.15 * vel, t0 + 0.3); env.gain.setValueAtTime(0.15 * vel, t0 + rel); env.gain.linearRampToValueAtTime(0, end);
        osc('triangle', f, 1, end + 0.05); osc('sine', f / 2, 0.7, end + 0.05); return;
      }
      case 'lead': {
        lp.frequency.value = 3200; const end = t0 + rel + 0.15;
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.2 * vel, t0 + 0.02); env.gain.setValueAtTime(0.2 * vel, t0 + rel); env.gain.linearRampToValueAtTime(0, end);
        osc('square', f, 0.35, end + 0.05, -6); osc('sawtooth', f, 0.35, end + 0.05, 6); return;
      }
      case 'pluck': {
        lp.frequency.value = 5000; const dec = 1.4;
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(0.4 * vel, t0 + 0.003); env.gain.exponentialRampToValueAtTime(0.0008, t0 + dec);
        osc('triangle', f, 1, t0 + dec + 0.1); osc('sine', f * 2, 0.4, t0 + dec + 0.1); return;
      }
      case 'epiano': {
        lp.frequency.value = 4500; const kd = Math.max(rel, 0.1), pk = 0.32 * vel, bl = Math.min(0.4, kd);
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(pk, t0 + 0.004); env.gain.exponentialRampToValueAtTime(pk * 0.4, t0 + Math.max(bl, 0.01));
        if (kd > bl) env.gain.exponentialRampToValueAtTime(Math.max(0.0008, pk * 0.4 * Math.exp(-(kd - bl) / 3.5)), t0 + kd);
        env.gain.setTargetAtTime(0, t0 + kd, 0.1);
        osc('sine', f, 1, t0 + kd + 1.2); const tine = osc('sine', f * 7, 0.3, t0 + 0.5); tine.gain.setValueAtTime(0.3 * vel, t0); tine.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4); return;
      }
      default: { // acoustic piano: additive partials + hammer thump
        lp.frequency.value = Math.min(9000, 1500 + vel * 4000 + f);
        const tau = Math.max(1.4, 5 - (midi - 36) * 0.05); // sustain time constant: bass rings longer than treble
        const keyDown = Math.max(dur, 0.1), peak = 0.32 * vel, bloom = Math.min(0.25, keyDown);
        env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(peak, t0 + 0.004);
        env.gain.exponentialRampToValueAtTime(peak * 0.5, t0 + Math.max(bloom, 0.01));              // initial bloom
        if (keyDown > bloom) env.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.5 * Math.exp(-(keyDown - bloom) / tau)), t0 + keyDown); // held: slow decay
        env.gain.setTargetAtTime(0, t0 + keyDown, midi < 48 ? 0.16 : 0.09);                         // key released: damper
        const stopAt = t0 + keyDown + 1.2;
        for (const [k, g] of [[1, 1], [2, 0.5], [3, 0.28], [4, 0.18], [5, 0.1], [6, 0.06]]) {
          if (f * k > 12000) break;
          const o = ctx.createOscillator(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k * (1 + k * k * 0.00008);
          const pg = ctx.createGain(); pg.gain.setValueAtTime(g, t0); pg.gain.exponentialRampToValueAtTime(g * (k === 1 ? 0.6 : 0.08), t0 + (tau * 1.5) / (0.5 + k * 0.4)); // upper partials fade first, the fundamental barely moves
          o.connect(pg).connect(env); o.start(t0); o.stop(stopAt);
        }
        const nb = ctx.createBuffer(1, 1024, ctx.sampleRate); const d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const ns = ctx.createBufferSource(); ns.buffer = nb; const ng = ctx.createGain(); ng.gain.value = 0.05 * vel;
        ns.connect(ng).connect(env); ns.start(t0);
      }
    }
  }
}

/** Sustained note for touch/MIDI input: sounds until release() (piano still decays naturally). */
Synth.prototype.hold = function hold(midi, vel = 0.85, instrument = 'piano') {
  const h = this.holdRaw(midi, vel, instrument); if (this.offline) return h;
  // sustain pedal: a released key keeps ringing until the pedal comes up
  let done = false;
  let timer = 0;
  const release = (fromPedal = false) => {
    if (done) return; if (sustain.on) { pendingReleases.add(release); return; }
    if (sustain.mode === 'auto' && !fromPedal && !timer) { timer = setTimeout(() => release(true), sustain.AUTO_MS); return; } // auto sustain: let it ring a moment
    done = true; pendingReleases.delete(release); h.release();
  };
  if (sustain.mode === 'off') setTimeout(release, 350); // no-sustain mode: a held key still gives a short note
  return { release };
};
const pendingReleases = new Set();
sustain.subscribe((on) => { if (!on) for (const r of [...pendingReleases]) r(false); }); // pedal up: in auto mode the notes still get their short tail
Synth.prototype.holdRaw = function holdRaw(midi, vel = 0.85, instrument = 'piano') {
  this.init(); if (!this.offline && this.ctx.state !== 'running') this.ctx.resume();
  if (this.engine?.hold) return this.engine.hold(midi, vel, instrument);
  const g = this.ctx.createGain(); g.connect(this.out || this.master);
  const prev = this.out; this.out = g; this.noteOn(midi, vel, 20, 0, instrument); this.out = prev;
  return { release: () => { const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, instrument === 'piano' ? 0.35 : 0.08); setTimeout(() => g.disconnect(), 2500); } };
};

const trackInstrument = (t) => t.instrument || 'piano';

/** Scheduled playback of a lesson/project (preview). Honors per-track instrument/volume/mute/solo. */
export function playLesson(synth, lesson, fromBeat = 0, toBeat = Infinity) {
  synth.init(); synth.resume();
  const ctx = synth.ctx; const bus = ctx.createGain(); bus.connect(synth.master);
  const bps = lesson.bpm / 60; const t0 = ctx.currentTime + 0.1;
  const prev = synth.out; synth.out = bus;
  scheduleTracks(synth, lesson, fromBeat, 0.1, toBeat);
  synth.out = prev;
  return { ctx, t0, fromBeat, bps, stop() { bus.gain.cancelScheduledValues(0); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(() => bus.disconnect(), 300); }, beat() { return fromBeat + (ctx.currentTime - t0) * bps; } };
}

export function scheduleTracks(synth, lesson, fromBeat = 0, lead = 0, toBeat = Infinity) {
  const bps = lesson.bpm / 60; const solo = lesson.tracks.some((t) => t.solo);
  for (const tr of lesson.tracks) {
    if (tr.mute || (solo && !tr.solo)) continue;
    const vol = tr.vol ?? 0.8;
    for (const n of tr.notes) {
      if (n.t + n.d <= fromBeat || n.t >= toBeat) continue; // toBeat = loop end
      synth.noteOn(n.midi, 0.75 * vol, Math.min(n.d, toBeat - n.t) / bps, Math.max(0, (n.t - fromBeat) / bps) + lead, trackInstrument(tr));
    }
  }
}
