/** Notes strip: a compact grand-staff overlay on top of the falling notes. The playhead sweeps left -> right
 *  across one "page" (two bars); when it reaches the end the next page appears. Pure view of Player state. */
const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // semitone -> diatonic step (sharps share the natural below)
const SHARP = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
/** Diatonic index: C4 (midi 60) = 35. Treble bottom line E4 = 37, bass top line A3 = 33. */
export const diatonic = (m) => Math.floor(m / 12) * 7 + STEP[m % 12];
export const isSharp = (m) => !!SHARP[m % 12];
/** Page geometry for a position in beats: which beats the visible page spans. */
export function stripPage(pos, timeSig, pageBars = 2) {
  const bar = timeSig?.[0] || 4, span = bar * pageBars;
  const start = Math.floor(Math.max(0, pos) / span) * span;
  return { start, end: start + span, span, bar };
}

export function drawStrip(g, stage, css) {
  const p = stage.p, W = stage.W;
  const h = Math.min(120, Math.max(84, stage.hitY * 0.26));
  const top = W < 560 ? 88 : stage.H > 420 ? 80 : 46; /* narrow: clear the button row and the muted badge */
  const left = 12, right = W - 12, x0 = left + 38, w = right - x0;
  if (w < 120 || top + h > stage.hitY - 20) return; // no room (tiny screens)
  const half = h / 16; // 16 half-steps cover ledger-less grand staff plus a little margin
  const mid = top + h / 2; // middle C line sits here
  const yOf = (dn) => mid - (Math.max(21, Math.min(49, dn)) - 35) * half;
  const text = css.getPropertyValue('--text').trim() || '#e5e7eb';
  const { start, end, span, bar } = stripPage(p.pos, p.sheet.timeSig);
  const px = (t) => x0 + ((t - start) / span) * w;

  g.save();
  g.beginPath(); g.roundRect(left, top, right - left, h, 10); g.clip();
  g.fillStyle = 'rgba(8,12,28,.72)'; g.fillRect(left, top, right - left, h);
  // staff lines
  g.strokeStyle = 'rgba(226,232,240,.55)'; g.lineWidth = 1;
  for (const base of [37, 25]) for (let i = 0; i < 5; i++) { const y = yOf(base + i * 2); g.beginPath(); g.moveTo(left + 6, y); g.lineTo(right - 6, y); g.stroke(); }
  g.fillStyle = 'rgba(226,232,240,.8)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${half * 7}px "Segoe UI Symbol", "Noto Music", serif`;
  g.fillText('\u{1D11E}', left + 20, yOf(41)); g.fillText('\u{1D122}', left + 20, yOf(29) - half * 0.4);
  // barlines
  g.strokeStyle = 'rgba(226,232,240,.35)';
  for (let b = start; b <= end + 1e-6; b += bar) { const x = px(b); g.beginPath(); g.moveTo(x, yOf(45)); g.lineTo(x, yOf(25)); g.stroke(); }
  // notes on this page
  const r = Math.max(3.2, half * 0.95);
  g.textBaseline = 'alphabetic';
  for (const e of p.events) {
    if (e.t < start - 1e-6 || e.t >= end - 1e-6) continue;
    const dn = diatonic(e.midi), x = px(e.t), y = yOf(dn), played = p.pos > e.t + 1e-6;
    const col = e.state === 'hit' ? '#4ade80' : e.state === 'missed' ? '#f87171' : stage.color(e.hand, e.midi);
    g.globalAlpha = e.state === 'missed' ? 0.55 : played && e.state !== 'hit' ? 0.5 : 1;
    // ledger lines
    g.strokeStyle = 'rgba(226,232,240,.6)';
    if (dn >= 47) for (let l = 47; l <= dn; l += 2) { const ly = yOf(l); g.beginPath(); g.moveTo(x - r * 1.5, ly); g.lineTo(x + r * 1.5, ly); g.stroke(); }
    if (dn <= 23) for (let l = 23; l >= dn; l -= 2) { const ly = yOf(l); g.beginPath(); g.moveTo(x - r * 1.5, ly); g.lineTo(x + r * 1.5, ly); g.stroke(); }
    if (dn === 35) { g.beginPath(); g.moveTo(x - r * 1.5, y); g.lineTo(x + r * 1.5, y); g.stroke(); }
    // duration tail + head (+ sharp)
    if (e.d > 0.6) { g.fillStyle = col + '55'; g.fillRect(x, y - 1.5, Math.max(0, px(Math.min(e.t + e.d, end)) - x), 3); }
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r * 1.15, r * 0.85, -0.3, 0, Math.PI * 2); g.fill();
    if (isSharp(e.midi)) { g.font = `700 ${r * 2.2}px system-ui`; g.textAlign = 'right'; g.fillText('♯', x - r * 1.3, y + r * 0.8); }
    g.globalAlpha = 1;
  }
  // playhead (moves right)
  const hx = px(Math.min(Math.max(p.pos, start), end));
  const hg = g.createLinearGradient(hx - 26, 0, hx, 0); hg.addColorStop(0, 'rgba(250,204,21,0)'); hg.addColorStop(1, 'rgba(250,204,21,.28)');
  g.fillStyle = hg; g.fillRect(hx - 26, top, 26, h);
  g.fillStyle = p.waiting ? '#facc15' : (css.getPropertyValue('--accent').trim() || '#22d3ee'); g.fillRect(hx - 1, top, 2, h);
  g.restore();
  g.strokeStyle = 'rgba(148,163,184,.35)'; g.lineWidth = 1; g.beginPath(); g.roundRect(left, top, right - left, h, 10); g.stroke();
  g.fillStyle = text; g.globalAlpha = 0.6; g.font = '600 10px system-ui'; g.textAlign = 'right';
  g.fillText(`bar ${Math.floor(start / bar) + 1}`, right - 8, top + h - 5); g.globalAlpha = 1;
}
