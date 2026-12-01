// Grand-staff SVG engraver for printing / PDF. Pure: sheet -> array of SVG strings (one per system).
// Scope: noteheads, stems, flags, dots, sharps, ledger lines, bar lines, lyrics, optional letter names.
// Not (yet) handled: rests, beams, ties across bars, key signatures (accidentals are always written).
import { nearestValue } from '../shared/lesson.js';

const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // pitch class -> letter index (C=0), sharps spelled upward
const SHARP = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const step = (m) => Math.floor(m / 12 - 1) * 7 + LETTER[m % 12]; // diatonic step number (C-1 = 0)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const S = 9; // staff line gap
const TOP_PAD = 34, STAFF_GAP = 62, BOTTOM_PAD = 44;
const TREBLE_BOTTOM = step(64); // E4
const BASS_BOTTOM = step(43); // G2

export function engrave(sheet, { measuresPerSystem = 4, width = 760, letters = false, beatsPerBar } = {}) {
  const bpb = beatsPerBar || (sheet.timeSig ? (sheet.timeSig[0] * 4) / sheet.timeSig[1] : 4);
  const notes = sheet.tracks.flatMap((t) => t.notes);
  if (!notes.length) return [];
  const bars = Math.max(1, Math.ceil(Math.max(...notes.map((n) => n.t)) / bpb + 1e-6));
  const systems = [];
  const left = 58, usable = width - left - 10;
  for (let b0 = 0; b0 < bars; b0 += measuresPerSystem) {
    const nb = Math.min(measuresPerSystem, bars - b0);
    const mw = usable / measuresPerSystem;
    const yTrebleBottom = TOP_PAD + 4 * S;
    const yBassBottom = yTrebleBottom + STAFF_GAP + 4 * S;
    const H = yBassBottom + BOTTOM_PAD;
    const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" font-family="Georgia,serif">`];
    // staves
    for (const yb of [yTrebleBottom, yBassBottom]) for (let i = 0; i < 5; i++) out.push(`<line x1="${left - 10}" x2="${left + nb * mw}" y1="${yb - i * S}" y2="${yb - i * S}" stroke="#000" stroke-width="1"/>`);
    out.push(`<text x="${left - 46}" y="${yTrebleBottom - S}" font-size="46">𝄞</text><text x="${left - 44}" y="${yBassBottom - S * 1.3}" font-size="34">𝄢</text>`);
    out.push(`<line x1="${left - 10}" x2="${left - 10}" y1="${yTrebleBottom - 4 * S}" y2="${yBassBottom}" stroke="#000"/>`);
    out.push(`<text x="${left - 56}" y="${TOP_PAD - 12}" font-size="11" fill="#555">m. ${b0 + 1}</text>`);
    for (let k = 1; k <= nb; k++) out.push(`<line x1="${left + k * mw}" x2="${left + k * mw}" y1="${yTrebleBottom - 4 * S}" y2="${yBassBottom}" stroke="#000"/>`);

    const lyricsRow = [];
    // group notes by (bar, onset, staff) so chords share a stem
    const groups = new Map();
    for (const n of notes) {
      const bar = Math.floor(n.t / bpb + 1e-6); if (bar < b0 || bar >= b0 + nb) continue;
      const treble = n.midi >= 60;
      const key = `${n.t}|${treble}`;
      if (!groups.has(key)) groups.set(key, { t: n.t, bar, treble, ns: [] });
      groups.get(key).ns.push(n);
    }
    for (const g of groups.values()) {
      const x = left + (g.bar - b0) * mw + 14 + ((g.t - g.bar * bpb) / bpb) * (mw - 22);
      const yb = g.treble ? yTrebleBottom : yBassBottom; const base = g.treble ? TREBLE_BOTTOM : BASS_BOTTOM;
      const yOf = (m) => yb - ((step(m) - base) * S) / 2;
      const val = nearestValue(Math.max(...g.ns.map((n) => n.d)));
      const open = val >= 2; const stem = val < 4;
      const ys = g.ns.map((n) => yOf(n.midi)); const mid = yb - 2 * S;
      const up = (ys.reduce((a, b) => a + b, 0) / ys.length) >= mid; // low notes -> stem up
      const sorted = [...g.ns].sort((a, b) => a.midi - b.midi);
      let prevY = null; let flip = false;
      for (const n of sorted) {
        const y = yOf(n.midi);
        // ledger lines
        if (y > yb + 0.1) for (let ly = yb + S; ly <= y + 0.1; ly += S) out.push(`<line x1="${x - 9}" x2="${x + 9}" y1="${ly}" y2="${ly}" stroke="#000"/>`);
        if (y < yb - 4 * S - 0.1) for (let ly = yb - 5 * S; ly >= y - 0.1; ly -= S) out.push(`<line x1="${x - 9}" x2="${x + 9}" y1="${ly}" y2="${ly}" stroke="#000"/>`);
        flip = prevY !== null && Math.abs(prevY - y) < S * 0.9 ? !flip : false; prevY = y; // seconds: offset head
        const cx = x + (flip ? 8 : 0);
        out.push(`<ellipse cx="${cx}" cy="${y}" rx="5.6" ry="4.2" transform="rotate(-20 ${cx} ${y})" fill="${open ? '#fff' : '#000'}" stroke="#000" stroke-width="1.3"/>`);
        if (SHARP[n.midi % 12]) out.push(`<text x="${cx - 17}" y="${y + 5}" font-size="15">♯</text>`);
        if ([3, 1.5, 0.75].includes(val)) out.push(`<circle cx="${cx + 10}" cy="${y - 2}" r="1.6"/>`);
        if (letters) out.push(`<text x="${cx - 4}" y="${y + 3}" font-size="7" font-family="sans-serif" fill="${open ? '#000' : '#fff'}">${NAMES[n.midi % 12][0]}</text>`);
      }
      if (stem) {
        const ytop = Math.min(...ys), ybot = Math.max(...ys);
        const sx = up ? x + 5 : x - 5;
        const y1 = up ? ybot : ytop, y2 = up ? ytop - 3.2 * S : ybot + 3.2 * S;
        out.push(`<line x1="${sx}" x2="${sx}" y1="${y1}" y2="${y2}" stroke="#000" stroke-width="1.2"/>`);
        const flags = val <= 0.25 ? 2 : val <= 0.75 ? 1 : 0;
        for (let f = 0; f < flags; f++) { const fy = y2 + (up ? f * 5 : -f * 5); out.push(`<path d="M${sx} ${fy} q ${up ? '9 6 5 16' : '9 -6 5 -16'}" fill="none" stroke="#000" stroke-width="1.6"/>`); }
      }
      const lyric = g.ns.find((n) => n.lyric)?.lyric; if (lyric) lyricsRow.push([x, lyric]);
    }
    for (const [x, l] of lyricsRow) out.push(`<text x="${x}" y="${yBassBottom + 28}" font-size="12" text-anchor="middle" font-family="sans-serif">${esc(l)}</text>`);
    out.push('</svg>');
    systems.push(out.join(''));
  }
  return systems;
}

/** Full printable HTML fragment (title block + systems + license footer). */
export function printHtml(sheet, opts = {}) {
  const sys = engrave(sheet, opts).map((s) => `<div class="sys">${s}</div>`).join('');
  return `<div class="print-sheet"><h1>${esc(sheet.title)}</h1>
    <p class="by">${esc(sheet.composer || '')}${sheet.creator ? ` · arr. ${esc(sheet.creator)}` : ''} &nbsp; ♩ = ${sheet.bpm} &nbsp; ${esc(sheet.level)}</p>${sys}
    <p class="lic">License: ${esc(sheet.license || '')}${sheet.source ? ` · ${esc(sheet.source)}` : ''} · Made with Node.Pianista</p></div>`;
}
