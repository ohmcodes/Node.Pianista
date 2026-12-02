// Grand-staff SVG engraver for printing / PDF. Pure: sheet -> array of SVG strings (one per system).
// Handles: key signature (from sheet.key or estimated), time signature, noteheads, chords, stems, flags, BEAMS (eighths and shorter,
// grouped per beat), dots, accidentals (only when the key signature does not already say it; naturals; reset every bar),
// RESTS (gaps are filled with rests), TIES (notes that cross a barline or are longer than a bar value are split and tied),
// ledger lines, bar lines, lyrics and optional letter names.
// Timing is quantized to a 16th note (0.25 beat) for engraving; the lesson data itself is never changed.
const LETTER_SHARP = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]]; // pc -> [letter C=0.., alter]
const LETTER_FLAT = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
const NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const MAJOR_PCS = [0, 2, 4, 5, 7, 9, 11];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6], FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // F C G D A E B / B E A D G C F
const KEY_NAMES = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7 };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VALUES = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25]; // engravable durations in beats

const S = 9; // staff line gap
const TOP_PAD = 34, STAFF_GAP = 62, BOTTOM_PAD = 44, BASE = 58;
const stepOf = (letter, oct) => oct * 7 + letter;
const TREBLE_BOTTOM = stepOf(2, 4), BASS_BOTTOM = stepOf(4, 2); // E4, G2
const KS_TREBLE = { '#': [[3, 5], [0, 5], [4, 5], [1, 5], [5, 4], [2, 5], [6, 4]], b: [[6, 4], [2, 5], [5, 4], [1, 5], [4, 4], [0, 5], [3, 4]] };
const KS_BASS = { '#': [[3, 3], [0, 3], [4, 3], [1, 3], [5, 2], [2, 3], [6, 2]], b: [[6, 2], [2, 3], [5, 2], [1, 3], [4, 2], [0, 3], [3, 2]] };

/** Key signature as a number of sharps (+) or flats (-). Uses sheet.key when it is a known major key, else the best-fitting major scale. */
export function keySignature(sheet) {
  const k = String(sheet.key || '').trim(); if (k && !/m$|min/i.test(k) && KEY_NAMES[k[0].toUpperCase() + k.slice(1)] !== undefined) return KEY_NAMES[k[0].toUpperCase() + k.slice(1)];
  const hist = new Array(12).fill(0); for (const t of sheet.tracks) for (const n of t.notes) hist[n.midi % 12] += Math.max(0.25, n.d || 0.25);
  let best = 0, bestScore = -1;
  for (let f = -6; f <= 6; f++) {
    const tonic = ((f * 7) % 12 + 12) % 12; const inKey = new Set(MAJOR_PCS.map((p) => (p + tonic) % 12));
    let sc = 0; for (let pc = 0; pc < 12; pc++) if (inKey.has(pc)) sc += hist[pc]; else sc -= hist[pc] * 2;
    sc -= Math.abs(f) * 0.01; if (sc > bestScore) { bestScore = sc; best = f; }
  }
  return best;
}

const quant = (x) => Math.round(x * 4) / 4;
function pieces(dur) { const out = []; let r = dur; while (r > 1e-6) { const v = VALUES.find((x) => x <= r + 1e-6) || 0.25; out.push(v); r -= v; } return out; }

export function engrave(sheet, { measuresPerSystem = 4, width = 760, letters = false, beatsPerBar } = {}) {
  const bpb = beatsPerBar || (sheet.timeSig ? (sheet.timeSig[0] * 4) / sheet.timeSig[1] : 4);
  const raw = sheet.tracks.flatMap((t) => t.notes);
  if (!raw.length) return [];
  const fifths = keySignature(sheet), flats = fifths < 0, table = flats ? LETTER_FLAT : LETTER_SHARP;
  const keyAlter = new Array(7).fill(0); (flats ? FLAT_ORDER : SHARP_ORDER).slice(0, Math.abs(fifths)).forEach((l) => { keyAlter[l] = flats ? -1 : 1; });
  const spell = (m) => { const [letter, alter] = table[m % 12]; return { letter, alter, oct: Math.floor(m / 12) - 1 }; };

  // 1. quantize and split notes at barlines (tied segments)
  const segs = [];
  for (const n of raw) {
    let t = quant(n.t); const end = Math.max(t + 0.25, quant(n.t + n.d)); let first = true;
    while (t < end - 1e-6) {
      const bar = Math.floor(t / bpb + 1e-6), barEnd = (bar + 1) * bpb; const e = Math.min(end, barEnd);
      segs.push({ t, d: e - t, midi: n.midi, lyric: first ? n.lyric : undefined, bar, tiePrev: !first, tieNext: e < end - 1e-6 }); t = e; first = false;
    }
  }
  const bars = Math.max(1, Math.max(...segs.map((s) => s.bar)) + 1);

  const systems = [];
  for (let b0 = 0; b0 < bars; b0 += measuresPerSystem) {
    const nb = Math.min(measuresPerSystem, bars - b0), first = b0 === 0;
    const ksW = Math.abs(fifths) ? Math.abs(fifths) * 9 + 6 : 0, tsW = first ? 22 : 0;
    const left = BASE + ksW + tsW, mw = (width - left - 10) / measuresPerSystem;
    const yTB = TOP_PAD + 4 * S, yBB = yTB + STAFF_GAP + 4 * S, H = yBB + BOTTOM_PAD;
    const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" font-family="Georgia,serif">`];
    for (const yb of [yTB, yBB]) for (let i = 0; i < 5; i++) out.push(`<line x1="${BASE - 10}" x2="${left + nb * mw}" y1="${yb - i * S}" y2="${yb - i * S}" stroke="#000" stroke-width="1"/>`);
    out.push(`<text x="${BASE - 46}" y="${yTB - S}" font-size="46">𝄞</text><text x="${BASE - 44}" y="${yBB - S * 1.3}" font-size="34">𝄢</text>`);
    out.push(`<line x1="${BASE - 10}" x2="${BASE - 10}" y1="${yTB - 4 * S}" y2="${yBB}" stroke="#000"/>`);
    out.push(`<text x="${BASE - 56}" y="${TOP_PAD - 12}" font-size="11" fill="#555">m. ${b0 + 1}</text>`);
    for (let k = 1; k <= nb; k++) out.push(`<line x1="${left + k * mw}" x2="${left + k * mw}" y1="${yTB - 4 * S}" y2="${yBB}" stroke="#000"/>`);
    if (fifths) for (const [yb, bot, KS] of [[yTB, TREBLE_BOTTOM, KS_TREBLE], [yBB, BASS_BOTTOM, KS_BASS]]) {
      KS[flats ? 'b' : '#'].slice(0, Math.abs(fifths)).forEach(([l, o], i) => out.push(`<text x="${BASE + 6 + i * 9}" y="${yb - ((stepOf(l, o) - bot) * S) / 2 + 5}" font-size="16">${flats ? '♭' : '♯'}</text>`));
    }
    if (first) { const [a, b] = sheet.timeSig || [4, 4]; for (const [yb, d] of [[yTB, 0], [yBB, 0]]) out.push(`<text x="${BASE + ksW + 4}" y="${yb - 2 * S - 2 + d}" font-size="19" font-weight="bold" text-anchor="middle">${a}</text><text x="${BASE + ksW + 4}" y="${yb + d}" font-size="19" font-weight="bold" text-anchor="middle">${b}</text>`); }

    const lyricsRow = [];
    for (const treble of [true, false]) {
      const yb = treble ? yTB : yBB, bot = treble ? TREBLE_BOTTOM : BASS_BOTTOM, mid = yb - 2 * S;
      const yOf = (sp) => yb - ((stepOf(sp.letter, sp.oct) - bot) * S) / 2;
      const events = []; // note groups and rests of this staff in this system, in time order
      for (let bar = b0; bar < b0 + nb; bar++) {
        const inBar = segs.filter((s) => s.bar === bar && (s.midi >= 60) === treble);
        const byT = new Map(); for (const s of inBar) { if (!byT.has(s.t)) byT.set(s.t, []); byT.get(s.t).push(s); }
        const times = [...byT.keys()].sort((a, b) => a - b); let cursor = bar * bpb; const barEnd = (bar + 1) * bpb;
        const addRest = (from, to) => { let t = from; for (const v of pieces(to - from)) { events.push({ rest: true, t, v, bar }); t += v; } };
        times.forEach((t, i) => {
          if (t > cursor + 1e-6) addRest(cursor, t);
          const next = i + 1 < times.length ? times[i + 1] : barEnd; const g = byT.get(t);
          const dur = Math.max(0.25, Math.min(Math.max(...g.map((s) => s.d)), next - t)); let at = t; const ps = pieces(dur);
          ps.forEach((v, pi) => { events.push({ t: at, v, bar, ns: g.map((s) => ({ ...s, tie: pi < ps.length - 1 || s.tieNext, tiePrev: pi > 0 || s.tiePrev })), lyric: pi === 0 ? g.find((s) => s.lyric)?.lyric : undefined }); at += v; });
          cursor = Math.max(cursor, t + dur);
        });
        if (cursor < barEnd - 1e-6) addRest(cursor, barEnd);
      }
      // geometry
      const accState = new Map(); let accBar = -1;
      for (const e of events) {
        e.x = left + (e.bar - b0) * mw + 14 + ((e.t - e.bar * bpb) / bpb) * (mw - 22);
        if (e.rest) continue;
        if (e.bar !== accBar) { accState.clear(); accBar = e.bar; }
        e.heads = e.ns.map((n) => { const sp = spell(n.midi); const k = `${sp.letter}${sp.oct}`; const cur = accState.has(k) ? accState.get(k) : keyAlter[sp.letter]; let acc = ''; if (sp.alter !== cur) { acc = sp.alter > 0 ? '♯' : sp.alter < 0 ? '♭' : '♮'; accState.set(k, sp.alter); } return { ...n, sp, y: yOf(sp), acc }; }).sort((a, b) => a.midi - b.midi);
        const ys = e.heads.map((h) => h.y); e.top = Math.min(...ys); e.bot = Math.max(...ys); e.up = ys.reduce((a, b) => a + b, 0) / ys.length >= mid;
      }
      // beams: consecutive stemmed events of 8th or shorter inside one beat
      const beamed = new Set(); const runs = []; let run = [];
      const flush = () => { if (run.length >= 2) runs.push(run); run = []; };
      for (const e of events) { if (!e.rest && e.v <= 0.5 && (!run.length || Math.floor(run[0].t + 1e-6) === Math.floor(e.t + 1e-6)) && (!run.length || Math.abs(run[run.length - 1].t + run[run.length - 1].v - e.t) < 1e-6)) run.push(e); else { flush(); if (!e.rest && e.v <= 0.5) run.push(e); } }
      flush();
      for (const r of runs) {
        const up = r.reduce((a, e) => a + (e.top + e.bot) / 2, 0) / r.length >= mid; r.forEach((e) => { e.up = up; beamed.add(e); });
        const beamY = up ? Math.min(...r.map((e) => e.top)) - 3.2 * S : Math.max(...r.map((e) => e.bot)) + 3.2 * S; r.beamY = beamY; r.forEach((e) => { e.beamY = beamY; });
        const sx = (e) => (up ? e.x + 5 : e.x - 5);
        out.push(`<line x1="${sx(r[0])}" x2="${sx(r[r.length - 1])}" y1="${beamY}" y2="${beamY}" stroke="#000" stroke-width="3.6"/>`);
        for (let i = 0; i + 1 < r.length; i++) if (r[i].v <= 0.25 && r[i + 1].v <= 0.25) { const yy = beamY + (up ? 5.5 : -5.5); out.push(`<line x1="${sx(r[i])}" x2="${sx(r[i + 1])}" y1="${yy}" y2="${yy}" stroke="#000" stroke-width="3"/>`); }
        for (let i = 0; i < r.length; i++) if (r[i].v <= 0.25 && !(i > 0 && r[i - 1].v <= 0.25) && !(i + 1 < r.length && r[i + 1].v <= 0.25)) { const yy = beamY + (up ? 5.5 : -5.5); out.push(`<line x1="${sx(r[i])}" x2="${sx(r[i]) + (i ? -7 : 7)}" y1="${yy}" y2="${yy}" stroke="#000" stroke-width="3"/>`); }
      }
      // draw events
      for (const e of events) {
        const x = e.x;
        if (e.rest) { drawRest(out, x, yb, e.v); continue; }
        const open = e.v >= 2, stem = e.v < 4; let prevY = null, flip = false;
        for (const h of e.heads) {
          const y = h.y;
          if (y > yb + 0.1) for (let ly = yb + S; ly <= y + 0.1; ly += S) out.push(`<line x1="${x - 9}" x2="${x + 9}" y1="${ly}" y2="${ly}" stroke="#000"/>`);
          if (y < yb - 4 * S - 0.1) for (let ly = yb - 5 * S; ly >= y - 0.1; ly -= S) out.push(`<line x1="${x - 9}" x2="${x + 9}" y1="${ly}" y2="${ly}" stroke="#000"/>`);
          flip = prevY !== null && Math.abs(prevY - y) < S * 0.9 ? !flip : false; prevY = y; h.cx = x + (flip ? 8 : 0);
          out.push(`<ellipse cx="${h.cx}" cy="${y}" rx="5.6" ry="4.2" transform="rotate(-20 ${h.cx} ${y})" fill="${open ? '#fff' : '#000'}" stroke="#000" stroke-width="1.3"/>`);
          if (h.acc) out.push(`<text x="${h.cx - 18}" y="${y + 5}" font-size="15">${h.acc}</text>`);
          if ([3, 1.5, 0.75].includes(e.v)) out.push(`<circle cx="${h.cx + 10}" cy="${y - 2}" r="1.6"/>`);
          if (letters) out.push(`<text x="${h.cx - 4}" y="${y + 3}" font-size="7" font-family="sans-serif" fill="${open ? '#000' : '#fff'}">${NAMES[h.sp.letter]}</text>`);
        }
        if (stem) {
          const up = e.up, sx = up ? x + 5 : x - 5, y1 = up ? e.bot : e.top;
          const y2 = beamed.has(e) ? e.beamY : up ? e.top - 3.2 * S : e.bot + 3.2 * S;
          out.push(`<line x1="${sx}" x2="${sx}" y1="${y1}" y2="${y2}" stroke="#000" stroke-width="1.2"/>`);
          if (!beamed.has(e)) { const flags = e.v <= 0.25 ? 2 : e.v <= 0.75 ? 1 : 0; for (let f = 0; f < flags; f++) { const fy = y2 + (up ? f * 5 : -f * 5); out.push(`<path d="M${sx} ${fy} q ${up ? '9 6 5 16' : '9 -6 5 -16'}" fill="none" stroke="#000" stroke-width="1.6"/>`); } }
        }
        if (e.lyric) lyricsRow.push([x, e.lyric]);
      }
      // ties: arc to the next event that holds the same pitch, else a short stub; stub in from the left when the tie began in the previous system
      events.forEach((e, i) => {
        if (e.rest) return;
        for (const h of e.heads) {
          const below = !e.up, ty = h.y + (below ? 6 : -6), dir = below ? 9 : -9;
          if (h.tie) { const nx = events.slice(i + 1).find((o) => !o.rest && o.heads.some((q) => q.midi === h.midi)); const x2 = nx ? nx.heads.find((q) => q.midi === h.midi).cx - 3 : Math.min(h.cx + 24, left + nb * mw); out.push(`<path d="M${h.cx + 3} ${ty} Q${(h.cx + x2) / 2} ${ty + dir} ${x2} ${ty}" fill="none" stroke="#000" stroke-width="1.4"/>`); }
          else if (h.tiePrev && !events.slice(0, i).some((o) => !o.rest && o.heads.some((q) => q.midi === h.midi && q.tie))) out.push(`<path d="M${h.cx - 22} ${ty} Q${h.cx - 12} ${ty + dir} ${h.cx - 3} ${ty}" fill="none" stroke="#000" stroke-width="1.4"/>`);
        }
      });
    }
    for (const [x, l] of lyricsRow) out.push(`<text x="${x}" y="${yBB + 28}" font-size="12" text-anchor="middle" font-family="sans-serif">${esc(l)}</text>`);
    out.push('</svg>');
    systems.push(out.join(''));
  }
  return systems;
}

function drawRest(out, x, yb, v) {
  const dot = [3, 1.5, 0.75].includes(v);
  if (v === 4 || v === 3) out.push(`<rect x="${x - 6}" y="${yb - 3 * S}" width="12" height="${S / 2}" fill="#000"/>`);
  else if (v === 2) out.push(`<rect x="${x - 6}" y="${yb - 2 * S - S / 2}" width="12" height="${S / 2}" fill="#000"/>`);
  else if (v === 1 || v === 1.5) out.push(`<path d="M${x - 3} ${yb - 3.6 * S} l6 ${S * 0.9} l-6 ${S * 0.9} l6 ${S * 0.9} q-6 2 -2 ${S * 0.9}" fill="none" stroke="#000" stroke-width="2"/>`);
  else { const n = v <= 0.25 ? 2 : 1; for (let i = 0; i < n; i++) out.push(`<circle cx="${x - 2}" cy="${yb - 2.7 * S + i * S * 0.9}" r="2.2"/><path d="M${x + 3} ${yb - 3 * S + i * S * 0.9} L${x - 3} ${yb - 1.2 * S + i * S * 0.9}" stroke="#000" stroke-width="1.6" fill="none"/>`); }
  if (dot) out.push(`<circle cx="${x + 10}" cy="${yb - 2.4 * S}" r="1.6"/>`);
}

/** Full printable HTML fragment (title block + systems + license footer). */
export function printHtml(sheet, opts = {}) {
  const sys = engrave(sheet, opts).map((s) => `<div class="sys">${s}</div>`).join('');
  return `<div class="print-sheet"><h1>${esc(sheet.title)}</h1>
    <p class="by">${esc(sheet.composer || '')}${sheet.creator ? ` · arr. ${esc(sheet.creator)}` : ''} &nbsp; ♩ = ${sheet.bpm} &nbsp; ${esc(sheet.level)}</p>${sys}
    <p class="lic">License: ${esc(sheet.license || '')}${sheet.source ? ` · ${esc(sheet.source)}` : ''} · Made with Pianista</p></div>`;
}
