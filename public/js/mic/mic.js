import { detectNotes } from './detect.js';

/** Microphone listener: device picker (USB-C / external / PC mic), per-note onsets, rhythm onsets. */
export class Mic {
  constructor() {
    this.ctx = null; this.stream = null; this.analyser = null; this.raf = 0;
    this.range = [36, 96];
    this.sens = 0.5; // 0 (strict) .. 1 (sensitive)
    this.onNote = () => {}; this.onOff = () => {}; this.onBeat = () => {}; this.onLevel = () => {};
    this.prev = new Map(); this.rmsAvg = 0.005; this.lastBeat = 0;
    this.active = new Map();
  }

  static async devices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
  }

  async start(deviceId) {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('The browser blocks the microphone on plain http://IP addresses. Open the https:// address instead (port ' + (Number(location.port) + 1) + ', accept the certificate warning once) or use localhost.');
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    await this.ctx.resume();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 16384;
    this.analyser.smoothingTimeConstant = 0.2;
    this.ctx.createMediaStreamSource(this.stream).connect(this.analyser);
    this.db = new Float32Array(this.analyser.frequencyBinCount);
    this.td = new Float32Array(this.analyser.fftSize);
    this.loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.ctx = this.stream = this.analyser = null;
    this.prev.clear();
  }

  get running() { return !!this.analyser; }

  setRange(lo, hi) { this.range = [lo, hi]; }

  loop = () => {
    if (!this.analyser) return;
    const now = performance.now();
    this.analyser.getFloatFrequencyData(this.db);
    this.analyser.getFloatTimeDomainData(this.td);
    // Level + rhythm onset from the most recent 1024 samples
    let s = 0;
    for (let i = this.td.length - 1024; i < this.td.length; i++) s += this.td[i] * this.td[i];
    const rms = Math.sqrt(s / 1024);
    this.onLevel(rms);
    const gate = 0.004 + (1 - this.sens) * 0.03;
    if (rms > gate && rms > this.rmsAvg * 2.4 && now - this.lastBeat > 120) { this.lastBeat = now; this.onBeat(); }
    this.rmsAvg = this.rmsAvg * 0.92 + rms * 0.08;
    // Pitch onsets
    const midis = [];
    for (let m = this.range[0]; m <= this.range[1]; m++) midis.push(m);
    const act = detectNotes(this.db, this.ctx.sampleRate, this.analyser.fftSize, midis, {
      minDb: -55 - this.sens * 35, prominence: 22 - this.sens * 12, // higher sens = lower thresholds
    });
    for (const [m, p] of act) {
      const before = this.prev.get(m);
      if (before === undefined || p - before >= 6) this.onNote(m, now);
    }
    for (const m of this.prev.keys()) if (!act.has(m)) this.onOff(m, now);
    this.prev = act; this.active = act;
    this.raf = requestAnimationFrame(this.loop);
  };
}
