// Pure note detection on an FFT magnitude spectrum (dB). Shared by the mic and the tests.
// Design (see docs/GUIDELINES.md): we do not free-transcribe; we check each candidate MIDI note's
// fundamental against the local noise floor. Works for chords, no pitch-tracking state needed.
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

function median(arr) {
  const a = Array.from(arr).sort((x, y) => x - y);
  return a[a.length >> 1];
}

/**
 * @param {Float32Array} db  frequency data in dB (AnalyserNode.getFloatFrequencyData)
 * @param {number} sampleRate
 * @param {number} fftSize
 * @param {number[]} midis candidate notes
 * @param {{minDb?:number, prominence?:number}} opt  sensitivity (lower minDb / prominence = more sensitive)
 * @returns {Map<number, number>} active midi -> peak dB
 */
export function detectNotes(db, sampleRate, fftSize, midis, opt = {}) {
  const minDb = opt.minDb ?? -80;
  const prom = opt.prominence ?? 14;
  const binHz = sampleRate / fftSize;
  const cand = new Map();
  for (const m of midis) {
    const f = midiToFreq(m);
    const lo = Math.max(1, Math.floor((f * 2 ** (-0.45 / 12)) / binHz));
    const hi = Math.min(db.length - 2, Math.ceil((f * 2 ** (0.45 / 12)) / binHz));
    if (hi < lo) continue;
    let peak = -Infinity;
    for (let i = lo; i <= hi; i++) if (db[i] > peak) peak = db[i];
    const wlo = Math.max(1, Math.floor((f * 2 ** (-4 / 12)) / binHz));
    const whi = Math.min(db.length - 2, Math.ceil((f * 2 ** (4 / 12)) / binHz));
    const floor = median(db.subarray(wlo, whi + 1));
    if (peak > minDb && peak - floor > prom) cand.set(m, peak);
  }
  // Suppress octave-above ghosts: the 2nd partial of a low note lands on the note one octave up.
  const out = new Map();
  for (const [m, p] of cand) {
    const below = cand.get(m - 12);
    if (below !== undefined && p < below - 4) continue;
    out.set(m, p);
  }
  return out;
}
