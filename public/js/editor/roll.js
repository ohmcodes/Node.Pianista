// Piano-roll canvas: click to add, drag to move, drag right edge to resize, right-click/Delete to remove.
// View: size scale (60-100%), key range (how many keys), horizontal zoom, pan (hand tool / middle mouse / Space), pinch zoom on touch.
// Step input: a cursor that keyboard / MIDI note presses write into (see ui/editor.js).
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const BASE_GUTTER = 44, BASE_ROW = 16, RULER = 16; // RULER: px strip on top; click/drag it to scrub (set play start)
export const RANGES = { 88: [21, 108], 61: [36, 96], 49: [36, 84], 37: [48, 84] }; // A0-C8, C2-C7, C2-C6, C3-C6

export class Roll {
  /** @param lesson live lesson/project object (mutated). cb: {onChange, onSelect, onAudition(midi)} */
  constructor(host, lesson, cb) {
    this.lesson = lesson; this.cb = cb;
    this.opts = { snap: 0.25, ppb: 64, hand: 'R', letters: true, beats: 32, pan: false };
    this.lo = 36; this.hi = 96; this.scale = 1; this.vz = 1;
    this.sel = null; this.drag = null; this.playhead = null; this.start = 0; this.end = null; this.cursor = null; this.pointers = new Map(); this.space = false; this.keysDown = new Set();
    host.innerHTML = '<div class="rollscroll"><canvas class="rollgutter"></canvas><canvas class="rollmain"></canvas></div>';
    this.scroll = host.firstChild; this.gut = this.scroll.children[0]; this.cv = this.scroll.children[1];
    const c = this.cv; c.oncontextmenu = (e) => e.preventDefault();
    c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.move(e));
    c.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    addEventListener('pointerup', this.up = (e) => this.release(e)); addEventListener('pointercancel', this.up);
    this.keyH = (e) => {
      const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel && !typing && !this.stepMode) { this.remove(this.sel); e.preventDefault(); }
      if (e.code === 'Space' && !typing && !this.stepMode) { this.space = true; this.cv.style.cursor = 'grab'; e.preventDefault(); }
    };
    this.keyU = (e) => { if (e.code === 'Space') { this.space = false; this.cv.style.cursor = 'crosshair'; } };
    addEventListener('keydown', this.keyH); addEventListener('keyup', this.keyU);
    this.fitToNotes(true);
  }

  destroy() { removeEventListener('keydown', this.keyH); removeEventListener('keyup', this.keyU); removeEventListener('pointerup', this.up); removeEventListener('pointercancel', this.up); }

  get row() { return BASE_ROW * this.scale * this.vz; } // vz = vertical-only zoom
  get gutterW() { return Math.round(BASE_GUTTER * Math.max(1, this.scale) * (this.scale > 1 ? 1.15 : 1)); }
  get ppb() { return this.opts.ppb * this.scale; }
  get keyCount() { return this.hi - this.lo + 1; }
  track(key) { return this.lesson.tracks.find((t) => (t.id ?? t.hand) === key) || this.lesson.tracks[0]; }
  all() { return this.lesson.tracks.flatMap((t) => (t.hidden ? [] : t.notes.map((n) => ({ n, hand: t.hand, track: t })))); }

  /** Light up a key (PC keyboard / MIDI / touch) in the keyboard gutter and its row. */
  keyOn(m) { this.keysDown.add(m); this.draw(); }
  keyOff(m) { this.keysDown.delete(m); this.draw(); }
  setScale(s) { const mid = this.scroll.scrollTop + this.scroll.clientHeight / 2, m = this.hi - mid / this.row; this.scale = s; this.resize(); this.scroll.scrollTop = Math.max(0, RULER + (this.hi - m) * this.row - this.scroll.clientHeight / 2); }
  /** Vertical-only zoom (taller / shorter keys and rows). Keeps the pitch at `anchorY` (px inside the view, default centre) in place. */
  setVZ(v, anchorY = this.scroll.clientHeight / 2) {
    const nv = Math.min(4, Math.max(0.4, v)), m = this.hi - (this.scroll.scrollTop + anchorY - RULER) / this.row; this.vz = nv; this.resize();
    this.scroll.scrollTop = Math.max(0, RULER + (this.hi - m) * this.row - anchorY); this.cb.onVZoom?.(nv);
  }
  setRange(lo, hi) { this.lo = Math.max(21, lo); this.hi = Math.min(108, hi); this.resize(); }
  /** Choose a range (key count) and make sure existing notes fit; scroll to them. */
  fitToNotes(initial = false) {
    const mids = this.all().map(({ n }) => n.midi);
    if (mids.length) {
      const lo = Math.min(...mids), hi = Math.max(...mids);
      if (lo < this.lo || hi > this.hi) { this.lo = Math.max(21, Math.min(this.lo, lo - 2)); this.hi = Math.min(108, Math.max(this.hi, hi + 2)); }
    }
    this.resize();
    const centre = mids.length ? (Math.min(...mids) + Math.max(...mids)) / 2 : 66; // empty: around F#4
    this.scroll.scrollTop = Math.max(0, RULER + (this.hi - centre) * this.row - this.scroll.clientHeight / 2);
    if (!initial) this.scroll.scrollLeft = 0;
  }

  resize() {
    const end = Math.max(this.opts.beats, Math.ceil(Math.max(0, ...this.all().map(({ n }) => n.t + n.d)) / 4) * 4 + 8);
    this.cv.width = Math.ceil(end * this.ppb); this.cv.height = Math.ceil(this.keyCount * this.row) + RULER;
    this.gut.width = this.gutterW; this.gut.height = this.cv.height;
    this.draw();
  }

  pos(e) {
    const r = this.cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (this.cv.width / r.width), y = (e.clientY - r.top) * (this.cv.height / r.height) - RULER;
    return { x, y, beat: x / this.ppb, midi: this.hi - Math.floor(y / this.row), ruler: y < 0 };
  }
  snap(b) { const s = this.opts.snap; return Math.max(0, Math.round(b / s) * s); }
  hit(p) {
    for (const o of [...this.all()].reverse()) {
      const { n } = o; const x0 = n.t * this.ppb, x1 = (n.t + n.d) * this.ppb;
      if (n.midi === p.midi && p.x >= x0 && p.x <= x1) return { ...o, edge: p.x > x1 - 8 };
    }
    return null;
  }

  // ---- pan / pinch / wheel ----
  panning(e) { return this.opts.pan || this.space || e.button === 1; }
  wheel(e) {
    if (e.altKey || ((e.ctrlKey || e.metaKey) && e.shiftKey)) { // Alt+wheel (or Ctrl+Shift+wheel) = vertical zoom at the pointer
      e.preventDefault(); const r = this.cv.getBoundingClientRect(); this.setVZ(this.vz * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientY - this.scroll.getBoundingClientRect().top); return;
    }
    if (e.ctrlKey || e.metaKey) { // ctrl+wheel = horizontal zoom, anchored at the pointer
      e.preventDefault(); const before = this.pos(e).beat; const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.opts.ppb = Math.min(260, Math.max(16, this.opts.ppb * f)); this.cb.onZoom?.(this.opts.ppb); this.resize();
      const r = this.cv.getBoundingClientRect(); this.scroll.scrollLeft = before * this.ppb - (e.clientX - r.left) ;
    } else if (e.shiftKey) { e.preventDefault(); this.scroll.scrollLeft += e.deltaY; }
  }

  down(e) {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) { // pinch: horizontal zoom
      const [a, b] = [...this.pointers.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ppb: this.opts.ppb }; this.drag = null; return;
    }
    if (this.panning(e)) { this.drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, l: this.scroll.scrollLeft, t: this.scroll.scrollTop }; this.cv.style.cursor = 'grabbing'; try { this.cv.setPointerCapture(e.pointerId); } catch { /* ignore */ } return; }
    const p = this.pos(e);
    if (p.ruler && e.button !== 2) { // ruler: grab a loop handle, or drag on empty ruler to mark a loop range (a plain click just sets the start)
      const ppb = this.opts.ppb, near = (b) => b != null && Math.abs(p.x - b * ppb) <= 9;
      if (this.end != null && near(this.end)) this.drag = { mode: 'hend' };
      else if (near(this.start)) this.drag = { mode: 'hstart' };
      else { const a = this.snap(Math.max(0, p.beat)); this.start = a; this.end = null; this.drag = { mode: 'range', a, moved: false }; this.draw(); }
      try { this.cv.setPointerCapture(e.pointerId); } catch { /* ignore */ } return; }
    const h = this.hit(p);
    if (e.button === 2) { if (h) this.remove(h.n); return; }
    if (this.stepMode) { this.cursor = this.snap(p.beat); this.cb.onCursor?.(this.cursor); this.draw(); return; }
    if (h) {
      this.select(h.n); this.cb.onAudition(h.n.midi);
      this.drag = { n: h.n, mode: h.edge ? 'resize' : 'move', dx: p.beat - h.n.t, hand: h.hand };
    } else {
      if (p.midi < this.lo || p.midi > this.hi) return;
      const n = { t: this.snap(p.beat), d: Math.max(this.opts.snap, 0.25), midi: p.midi };
      this.track(this.opts.hand).notes.push(n); this.select(n); this.cb.onAudition(n.midi);
      this.drag = { n, mode: 'resize', dx: 0, hand: this.opts.hand }; this.cb.onChange(); this.resize();
    }
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  move(e) {
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.opts.ppb = Math.min(260, Math.max(16, this.pinch.ppb * (d / this.pinch.d))); this.cb.onZoom?.(this.opts.ppb); this.resize(); return;
    }
    if (this.drag?.mode === 'pan') { this.scroll.scrollLeft = this.drag.l - (e.clientX - this.drag.sx); this.scroll.scrollTop = this.drag.t - (e.clientY - this.drag.sy); return; }
    const p = this.pos(e);
    const dm = this.drag?.mode;
    if (dm === 'hend') { this.end = Math.max(this.start + this.opts.snap, this.snap(Math.max(0, p.beat))); this.draw(); return; }
    if (dm === 'hstart') { const s = this.snap(Math.max(0, p.beat)); this.start = this.end != null ? Math.min(s, this.end - this.opts.snap) : s; this.draw(); return; }
    if (dm === 'range') { const b = this.snap(Math.max(0, p.beat)); if (Math.abs(b - this.drag.a) >= this.opts.snap) this.drag.moved = true; if (this.drag.moved) { this.start = Math.min(b, this.drag.a); this.end = Math.max(b, this.drag.a); } else { this.start = this.drag.a; this.end = null; } this.draw(); return; }
    if (!this.drag) { this.cv.style.cursor = p.ruler ? 'col-resize' : this.panning(e) ? 'grab' : this.stepMode ? 'text' : this.hit(p)?.edge ? 'ew-resize' : 'crosshair'; return; }
    const { n, mode, dx } = this.drag;
    if (mode === 'resize') n.d = Math.max(this.opts.snap, this.snap(p.beat) - n.t || this.opts.snap);
    else { n.t = this.snap(p.beat - dx); if (p.midi !== n.midi && p.midi >= this.lo && p.midi <= this.hi) { n.midi = p.midi; this.cb.onAudition(n.midi); } }
    this.draw();
  }

  release(e) {
    this.pointers.delete(e.pointerId); if (this.pointers.size < 2) this.pinch = null;
    if (this.drag) { const was = this.drag.mode; this.drag0 = this.drag; this.drag = null; this.cv.style.cursor = this.opts.pan ? 'grab' : 'crosshair'; if (was === 'range' || was === 'hstart' || was === 'hend') { if (was === 'range' && !this.drag0?.moved && this.end == null) this.cb.onSeek?.(this.start); else this.cb.onLoop?.(this.start, this.end); } else if (was !== 'pan' && was !== 'seek') this.cb.onChange(); }
  }

  /** MIDI hotkeys "set L / set R": loop start / end at the playhead (or at the start marker / 4 beats after it when stopped). */
  loopPoint(which) {
    const here = this.snap(Math.max(0, this.playhead ?? (which === 'a' ? this.start : this.start + 4)));
    if (which === 'a') { this.start = here; if (this.end != null && this.end <= here) this.end = null; } else { if (here <= this.start) return; this.end = here; }
    this.draw(); this.cb.onLoop?.(this.start, this.end);
  }
  loopClear() { this.end = null; this.draw(); }

  /** Scrub: set the play-start marker (snapped to the grid) and tell the screen so it can jump live playback. */
  seek(beat) { this.start = this.snap(Math.max(0, beat)); this.cb.onSeek?.(this.start); this.draw(); }

  select(n) { this.sel = n; this.cb.onSelect(n); this.draw(); }
  remove(n) { for (const t of this.lesson.tracks) t.notes = t.notes.filter((x) => x !== n); if (this.sel === n) this.select(null); this.cb.onChange(); this.draw(); }

  draw() {
    const g = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, ppb = this.ppb, row = this.row;
    const css = getComputedStyle(document.documentElement); const col = (v, d) => css.getPropertyValue(v).trim() || d;
    g.clearRect(0, 0, W, H); g.save(); g.translate(0, RULER);
    for (let m = this.hi; m >= this.lo; m--) {
      const y = (this.hi - m) * row;
      g.fillStyle = isBlack(m) ? 'rgba(120,140,180,.10)' : 'rgba(120,140,180,.03)'; g.fillRect(0, y, W, row);
      if (m % 12 === 0) { g.fillStyle = 'rgba(120,140,180,.35)'; g.fillRect(0, y + row - 1, W, 1); }
    }
    const accent = col('--accent', '#22d3ee');
    for (const m of this.keysDown) if (m >= this.lo && m <= this.hi) { g.globalAlpha = 0.28; g.fillStyle = accent; g.fillRect(0, (this.hi - m) * row, W, row); g.globalAlpha = 1; }
    const bpb = this.lesson.timeSig ? (this.lesson.timeSig[0] * 4) / this.lesson.timeSig[1] : 4;
    for (let b = 0; b * ppb < W; b += this.opts.snap) {
      const x = b * ppb; const bar = Math.abs(b % bpb) < 1e-6, beat = Math.abs(b % 1) < 1e-6;
      g.fillStyle = bar ? 'rgba(160,180,220,.45)' : beat ? 'rgba(160,180,220,.2)' : 'rgba(160,180,220,.07)'; g.fillRect(x, 0, 1, H);
      if (bar) { g.fillStyle = col('--muted', '#8fa0bd'); g.font = '10px system-ui'; g.fillText(String(Math.round(b / bpb) + 1), x + 3, 10); }
    }
    const fs = Math.max(8, Math.min(11, row * 0.62));
    for (const { n, hand, track } of this.all()) {
      if (n.midi < this.lo || n.midi > this.hi) continue;
      const x = n.t * ppb, y = (this.hi - n.midi) * row, w = Math.max(6, n.d * ppb - 1);
      const c = track.color || (hand === 'R' ? '#38bdf8' : '#f59e0b');
      g.fillStyle = c; g.globalAlpha = n === this.sel ? 1 : 0.88; g.beginPath(); g.roundRect(x, y + 1, w, Math.max(4, row - 2), 4); g.fill();
      g.strokeStyle = n === this.sel ? '#fff' : 'rgba(255,255,255,.35)'; g.lineWidth = n === this.sel ? 2 : 1; g.stroke();
      g.globalAlpha = 1; g.fillStyle = '#04101c'; g.font = `600 ${fs}px system-ui`;
      const label = (n.lyric ? n.lyric + ' ' : '') + (this.opts.letters ? NAMES[n.midi % 12] : '');
      if (label && w > 12 && row >= 10) g.fillText(label, x + 4, y + row - Math.max(3, row * 0.3));
    }
    if (this.cursor != null) { g.fillStyle = '#34d399'; g.fillRect(this.cursor * ppb, 0, 2, H); g.fillRect(this.cursor * ppb - 4, 0, 10, 3); }
    if (this.playhead != null) { g.fillStyle = '#fbbf24'; g.fillRect(this.playhead * ppb, 0, 2, H); }
    g.restore();
    // ruler (scrub strip): bar numbers, start marker, playhead
    g.fillStyle = col('--bg', '#070b16'); g.fillRect(0, 0, W, RULER); g.fillStyle = 'rgba(160,180,220,.35)'; g.fillRect(0, RULER - 1, W, 1);
    g.fillStyle = col('--muted', '#8fa0bd'); g.font = '10px system-ui';
    for (let b = 0; b * ppb < W; b += bpb) { g.fillRect(b * ppb, 6, 1, RULER - 7); g.fillText(String(Math.round(b / bpb) + 1), b * ppb + 3, 11); }
    if (this.end != null) { // loop range: shaded band + end handle
      g.fillStyle = 'rgba(251,146,60,.14)'; g.fillRect(this.start * ppb, 0, (this.end - this.start) * ppb, H); g.fillStyle = 'rgba(251,146,60,.5)'; g.fillRect(this.start * ppb, RULER - 4, (this.end - this.start) * ppb, 3);
      g.fillStyle = '#fb923c'; g.fillRect(this.end * ppb - 1, 0, 2, H); g.beginPath(); g.moveTo(this.end * ppb + 5, 0); g.lineTo(this.end * ppb - 7, 0); g.lineTo(this.end * ppb - 1, RULER - 2); g.fill();
    }
    g.fillStyle = '#60a5fa'; g.fillRect(this.start * ppb, 0, 2, H); g.beginPath(); g.moveTo(this.start * ppb - 5, 0); g.lineTo(this.start * ppb + 7, 0); g.lineTo(this.start * ppb + 1, RULER - 2); g.fill();
    if (this.playhead != null) { g.fillStyle = '#fbbf24'; g.fillRect(this.playhead * ppb - 1, 0, 3, RULER); }
    // gutter (sticky left): a real keyboard - white keys with letters, black keys (narrower) with sharp names; grows with Size
    const GW = this.gutterW, gg = this.gut.getContext('2d'); gg.clearRect(0, 0, GW, H);
    gg.fillStyle = col('--bg', '#070b16'); gg.fillRect(0, 0, GW, H); gg.save(); gg.translate(0, RULER);
    const lfs = Math.max(8, Math.min(24, row * 0.68));
    for (let m = this.hi; m >= this.lo; m--) { // white keys first
      if (isBlack(m)) continue; const y = (this.hi - m) * row;
      const on = this.keysDown.has(m); gg.fillStyle = on ? accent : '#e2e8f0'; gg.fillRect(0, y, GW, Math.max(1, row - 1));
      gg.fillStyle = on ? '#04101c' : m % 12 === 0 ? '#0f172a' : '#475569'; gg.font = `${m % 12 === 0 ? '700' : '600'} ${lfs}px system-ui`; gg.textBaseline = 'middle';
      gg.fillText(NAMES[m % 12] + (m % 12 === 0 || row >= 12 ? Math.floor(m / 12) - 1 : ''), 5, y + row / 2 + 0.5);
    }
    for (let m = this.hi; m >= this.lo; m--) { // black keys on top
      if (!isBlack(m)) continue; const y = (this.hi - m) * row, bw = GW * 0.66;
      const onB = this.keysDown.has(m); gg.fillStyle = onB ? accent : '#111827'; gg.fillRect(0, y + 0.5, bw, Math.max(2, row - 1));
      if (row >= 11) { gg.fillStyle = onB ? '#04101c' : '#cbd5e1'; gg.font = `600 ${Math.max(7, lfs * 0.8)}px system-ui`; gg.fillText(NAMES[m % 12], 4, y + row / 2 + 0.5); }
    }
    gg.textBaseline = 'alphabetic'; gg.restore();
    gg.fillStyle = 'rgba(0,0,0,.35)'; gg.fillRect(GW - 1, 0, 1, H);
  }
}
