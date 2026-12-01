// Automatic fingering (1 = thumb ... 5 = little finger). Sheets rarely carry fingerings, so we compute a sensible one:
// per hand, chords get a spread (1-3-5, 1-2-3-5 ...) and melodies are solved with a small dynamic program that minimises
// awkward finger jumps, thumb on black keys and needless crossings. A note's own `f` field (1-5) always wins.
// The left hand is the mirror image of the right, so it is solved on negated pitches (lowest note = little finger).
const BLACK = new Set([1, 3, 6, 8, 10]);
const isBlack = (m) => BLACK.has(m % 12);
const CHORD = { 2: [1, 5], 3: [1, 3, 5], 4: [1, 2, 3, 5], 5: [1, 2, 3, 4, 5] };

function chordFingers(ps) { // ps = ascending positions (mirrored for LH)
  const n = ps.length;
  if (n === 2 && ps[1] - ps[0] <= 4) return [1, 3];
  if (n === 2 && ps[1] - ps[0] <= 2) return [1, 2];
  return CHORD[n] || ps.map((_, i) => Math.min(5, 1 + Math.round((i * 4) / Math.max(1, n - 1))));
}

// Cost of moving from finger a (pitch pa) to finger b (pitch pb), in mirrored right-hand terms.
function moveCost(a, pa, b, pb, blackB) {
  const iv = pb - pa; const ad = Math.abs(iv); let c = 0;
  if (blackB && b === 1) c += 3; // thumb on a black key
  if (blackB && b === 5) c += 1;
  if (ad === 0) return c + (a === b ? 0 : 2); // repeated note: keep the finger
  if (ad > 9) return c + 3; // leap: the hand relocates, any finger is fine
  const step = b - a; const dir = Math.sign(iv);
  const want = Math.min(4, Math.round(ad / 1.8)) * dir; // natural finger travel for this interval
  c += Math.abs(step - want) * 1.5;
  if (dir > 0 && b < a) c += b === 1 && a >= 3 ? 2 : 6; // thumb under
  if (dir < 0 && b > a) c += a === 1 && b >= 3 ? 2 : 6; // finger over the thumb
  if (step === 0) c += 4; // different note, same finger (slide)
  return c;
}

function solve(steps) { // steps: [{ps:[mirrored positions asc], ms:[real midis asc same order], fixed:[fingers|null]}]
  const S = steps.map((st) => {
    if (st.ps.length > 1) { const f = chordFingers(st.ps); return [{ f, a: f[0] }]; }
    return st.fixed[0] ? [{ f: [st.fixed[0]], a: st.fixed[0] }] : [1, 2, 3, 4, 5].map((x) => ({ f: [x], a: x }));
  });
  const best = S.map((opts) => opts.map(() => ({ cost: 0, from: -1 })));
  for (let i = 0; i < S.length; i++) {
    S[i].forEach((o, j) => {
      const blk = isBlack(steps[i].ms[0]);
      if (i === 0) { best[i][j] = { cost: (blk && o.a === 1 ? 3 : 0) + Math.abs(o.a - 3) * 0.2, from: -1 }; return; }
      let bc = Infinity, bf = 0;
      S[i - 1].forEach((q, k) => { const c = best[i - 1][k].cost + moveCost(q.a, steps[i - 1].ps[0], o.a, steps[i].ps[0], blk); if (c < bc) { bc = c; bf = k; } });
      best[i][j] = { cost: bc, from: bf };
    });
  }
  let j = 0; const last = best[S.length - 1]; last.forEach((b, k) => { if (b.cost < last[j].cost) j = k; });
  const out = new Array(S.length);
  for (let i = S.length - 1; i >= 0; i--) { out[i] = S[i][j].f; j = best[i][j].from; }
  return out;
}

/** Sets `finger` (1-5) on every event of {t, midi, hand, f?}. Returns the events. */
export function assignFingers(events) {
  for (const hand of ['R', 'L']) {
    const evs = events.filter((e) => e.hand === hand);
    const groups = []; // simultaneous notes of one hand
    for (const e of evs) {
      const g = groups[groups.length - 1];
      if (g && Math.abs(g.t - e.t) < 0.02) g.evs.push(e); else groups.push({ t: e.t, evs: [e] });
    }
    const sign = hand === 'L' ? -1 : 1;
    const steps = groups.map((g) => {
      const es = g.evs.slice().sort((a, b) => sign * (a.midi - b.midi)); // ascending in the mirrored space
      return { es, ps: es.map((e) => sign * e.midi), ms: es.map((e) => e.midi), fixed: es.map((e) => (e.f >= 1 && e.f <= 5 ? e.f : null)) };
    });
    if (!steps.length) continue;
    const res = solve(steps);
    steps.forEach((st, i) => st.es.forEach((e, k) => { e.finger = e.f >= 1 && e.f <= 5 ? e.f : (res[i][k] ?? res[i][res[i].length - 1]); }));
  }
  return events;
}
