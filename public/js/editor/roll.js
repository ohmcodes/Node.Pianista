// Piano-roll canvas: click to add, drag to move, drag right edge to resize, right-click/Delete to remove.
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const LO = 36, HI = 96, ROW = 16, GUTTER = 44;

export class Roll {
  /** @param lesson live lesson object (mutated). cb: {onChange, onSelect, onAudition(midi)} */
  constructor(host, lesson, cb) {
    this.lesson = lesson; this.cb = cb;
    this.opts = { snap: 0.25, ppb: 64, hand: 'R', letters: true, beats: 32 };
    this.sel = null; this.drag = null; this.playhead = null;
    host.innerHTML = '<div class="rollscroll"><canvas class="rollgutter"></canvas><canvas class="rollmain"></canvas></div>';
    this.scroll = host.firstChild; this.gut = this.scroll.children[0]; this.cv = this.scroll.children[1];
    const c = this.cv; c.oncontextmenu = (e) => e.preventDefault();
    c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.move(e));
    addEventListener('pointerup', this.up = () => { if (this.drag) { this.drag = null; this.cb.onChange(); } });
    this.keyH = (e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { this.remove(this.sel); e.preventDefault(); } };
    addEventListener('keydown', this.keyH);
    this.resize(); this.scroll.scrollTop = (HI - 76) * ROW; // start around C5
  }

  destroy() { removeEventListener('keydown', this.keyH); removeEventListener('pointerup', this.up); }

  track(key) { return this.lesson.tracks.find((t) => (t.id ?? t.hand) === key) || this.lesson.tracks[0]; }
  all() { return this.lesson.tracks.flatMap((t) => (t.hidden ? [] : t.notes.map((n) => ({ n, hand: t.hand, track: t })))); }

  resize() {
    const end = Math.max(this.opts.beats, Math.ceil(Math.max(0, ...this.all().map(({ n }) => n.t + n.d)) / 4) * 4 + 8);
    this.cv.width = end * this.opts.ppb; this.cv.height = (HI - LO + 1) * ROW;
    this.gut.width = GUTTER; this.gut.height = this.cv.height;
    this.draw();
  }

  pos(e) {
    const r = this.cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (this.cv.width / r.width), y = (e.clientY - r.top) * (this.cv.height / r.height);
    return { x, y, beat: x / this.opts.ppb, midi: HI - Math.floor(y / ROW) };
  }
  snap(b) { const s = this.opts.snap; return Math.max(0, Math.round(b / s) * s); }
  hit(p) {
    for (const o of [...this.all()].reverse()) {
      const { n } = o; const x0 = n.t * this.opts.ppb, x1 = (n.t + n.d) * this.opts.ppb;
      if (n.midi === p.midi && p.x >= x0 && p.x <= x1) return { ...o, edge: p.x > x1 - 8 };
    }
    return null;
  }

  down(e) {
    const p = this.pos(e); const h = this.hit(p);
    if (e.button === 2) { if (h) this.remove(h.n); return; }
    if (h) {
      this.select(h.n); this.cb.onAudition(h.n.midi);
      this.drag = { n: h.n, mode: h.edge ? 'resize' : 'move', dx: p.beat - h.n.t, hand: h.hand };
    } else {
      const n = { t: this.snap(p.beat), d: Math.max(this.opts.snap, 0.25), midi: p.midi };
      this.track(this.opts.hand).notes.push(n); this.select(n); this.cb.onAudition(n.midi);
      this.drag = { n, mode: 'resize', dx: 0, hand: this.opts.hand }; this.cb.onChange(); this.resize();
    }
    this.cv.setPointerCapture?.(e.pointerId);
  }

  move(e) {
    const p = this.pos(e);
    if (!this.drag) { this.cv.style.cursor = this.hit(p)?.edge ? 'ew-resize' : 'crosshair'; return; }
    const { n, mode, dx } = this.drag;
    if (mode === 'resize') n.d = Math.max(this.opts.snap, this.snap(p.beat) - n.t || this.opts.snap);
    else { n.t = this.snap(p.beat - dx); if (p.midi !== n.midi && p.midi >= LO && p.midi <= HI) { n.midi = p.midi; this.cb.onAudition(n.midi); } }
    this.draw();
  }

  select(n) { this.sel = n; this.cb.onSelect(n); this.draw(); }
  remove(n) { for (const t of this.lesson.tracks) t.notes = t.notes.filter((x) => x !== n); if (this.sel === n) this.select(null); this.cb.onChange(); this.draw(); }

  draw() {
    const g = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, { ppb } = this.opts;
    const css = getComputedStyle(document.documentElement); const col = (v, d) => css.getPropertyValue(v).trim() || d;
    g.clearRect(0, 0, W, H);
    for (let m = HI; m >= LO; m--) {
      const y = (HI - m) * ROW;
      g.fillStyle = isBlack(m) ? 'rgba(120,140,180,.10)' : 'rgba(120,140,180,.03)'; g.fillRect(0, y, W, ROW);
      if (m % 12 === 0) { g.fillStyle = 'rgba(120,140,180,.35)'; g.fillRect(0, y + ROW - 1, W, 1); }
    }
    const bpb = this.lesson.timeSig ? (this.lesson.timeSig[0] * 4) / this.lesson.timeSig[1] : 4;
    for (let b = 0; b * ppb < W; b += this.opts.snap) {
      const x = b * ppb; const bar = Math.abs(b % bpb) < 1e-6, beat = Math.abs(b % 1) < 1e-6;
      g.fillStyle = bar ? 'rgba(160,180,220,.45)' : beat ? 'rgba(160,180,220,.2)' : 'rgba(160,180,220,.07)'; g.fillRect(x, 0, 1, H);
      if (bar) { g.fillStyle = col('--muted', '#8fa0bd'); g.font = '10px system-ui'; g.fillText(String(Math.round(b / bpb) + 1), x + 3, 10); }
    }
    for (const { n, hand, track } of this.all()) {
      const x = n.t * ppb, y = (HI - n.midi) * ROW, w = Math.max(6, n.d * ppb - 1);
      const c = track.color || (hand === 'R' ? '#38bdf8' : '#f59e0b');
      g.fillStyle = c; g.globalAlpha = n === this.sel ? 1 : 0.85; g.beginPath(); g.roundRect(x, y + 1, w, ROW - 2, 4); g.fill();
      if (n === this.sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#04101c'; g.font = '600 10px system-ui';
      const label = (n.lyric ? n.lyric + ' ' : '') + (this.opts.letters ? NAMES[n.midi % 12] : '');
      if (label && w > 12) g.fillText(label, x + 4, y + ROW - 5);
    }
    if (this.playhead != null) { g.fillStyle = '#fbbf24'; g.fillRect(this.playhead * ppb, 0, 2, H); }
    // gutter (sticky left)
    const gg = this.gut.getContext('2d'); gg.clearRect(0, 0, GUTTER, H);
    gg.fillStyle = col('--bg', '#070b16'); gg.fillRect(0, 0, GUTTER, H);
    for (let m = HI; m >= LO; m--) {
      const y = (HI - m) * ROW;
      gg.fillStyle = isBlack(m) ? '#1e293b' : '#cbd5e1'; gg.fillRect(0, y, GUTTER, ROW - 1);
      gg.fillStyle = isBlack(m) ? '#94a3b8' : '#334155'; gg.font = '10px system-ui';
      if (!isBlack(m)) gg.fillText(NAMES[m % 12] + (Math.floor(m / 12) - 1), 4, y + ROW - 5);
    }
  }
}
