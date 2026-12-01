/** Canvas renderer: falling notes, keyboard, hit VFX. Pure view of Player state. */
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLFEGE = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Ti'];
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const GRADE_COLORS = { perfect: '#22d3ee', good: '#4ade80', bad: '#fbbf24', missed: '#f87171' };

export class Stage {
  constructor(canvas, player) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.p = player;
    this.opts = { labels: 'letters', colorR: '#38bdf8', colorL: '#f59e0b', vfx: true };
    this.pressed = new Map(); this.parts = []; this.pops = [];
    this.lo = 48; this.hi = 83;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    canvas.addEventListener('pointerdown', (e) => this.pointer(e));
    this.onPress = () => {};
  }

  setSheet(sheet) {
    const loOct = Math.floor(sheet.minMidi / 12), hiOct = Math.floor(sheet.maxMidi / 12);
    let lo = loOct * 12, hi = hiOct * 12 + 11;
    if (hi - lo < 23) hi = lo + 23;
    this.lo = Math.max(21, lo); this.hi = Math.min(108, hi);
    this.layout();
  }

  resize() {
    const r = this.c.parentElement.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    this.W = r.width; this.H = r.height;
    this.c.width = this.W * dpr; this.c.height = this.H * dpr;
    this.c.style.width = this.W + 'px'; this.c.style.height = this.H + 'px';
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
  }

  layout() {
    if (!this.W) return;
    const whites = []; for (let m = this.lo; m <= this.hi; m++) if (!isBlack(m)) whites.push(m);
    this.kw = this.W / whites.length;
    this.x = new Map(); this.w = new Map();
    whites.forEach((m, i) => { this.x.set(m, i * this.kw); this.w.set(m, this.kw); });
    for (let m = this.lo; m <= this.hi; m++) if (isBlack(m)) {
      const px = this.x.get(m - 1); if (px === undefined) continue;
      const bw = this.kw * 0.62; this.x.set(m, px + this.kw - bw / 2); this.w.set(m, bw);
    }
    this.kh = Math.min(170, Math.max(90, this.H * 0.24));
    this.hitY = this.H - this.kh;
  }

  label(m) { return this.opts.labels === 'solfege' ? SOLFEGE[m % 12] : NAMES[m % 12]; }
  color(hand) { return hand === 'L' ? this.opts.colorL : this.opts.colorR; }

  pointer(ev) {
    const r = this.c.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (y < this.hitY) return;
    let hit = null;
    for (let m = this.lo; m <= this.hi; m++) if (isBlack(m) && x >= this.x.get(m) && x <= this.x.get(m) + this.w.get(m) && y < this.hitY + this.kh * 0.62) hit = m;
    if (hit == null) for (let m = this.lo; m <= this.hi; m++) if (!isBlack(m) && x >= this.x.get(m) && x < this.x.get(m) + this.w.get(m)) hit = m;
    if (hit != null) this.onPress(hit);
  }

  press(midi, hand) { this.pressed.set(midi, { until: performance.now() + 260, hand }); }

  burst(midi, color) {
    if (!this.opts.vfx || !this.x.has(midi)) return;
    const cx = this.x.get(midi) + this.w.get(midi) / 2;
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 160;
      this.parts.push({ x: cx, y: this.hitY, vx: Math.cos(a) * s, vy: -Math.abs(Math.sin(a)) * s - 40, life: 0.7 + Math.random() * 0.4, age: 0, color });
    }
  }
  pop(text, midi, color) {
    this.pops.push({ text, x: (this.x.get(midi) ?? this.W / 2) + (this.w.get(midi) ?? 0) / 2, y: this.hitY - 20, age: 0, color });
  }

  draw(dt) {
    const g = this.g, p = this.p; if (!this.W || !p.sheet) return;
    g.clearRect(0, 0, this.W, this.H);
    const css = getComputedStyle(document.documentElement);
    const bg = css.getPropertyValue('--stage').trim() || '#0b1020';
    const grad = g.createLinearGradient(0, 0, 0, this.hitY); grad.addColorStop(0, bg); grad.addColorStop(1, css.getPropertyValue('--stage2').trim() || '#121a33');
    g.fillStyle = grad; g.fillRect(0, 0, this.W, this.hitY);
    // lane lines on each C and F
    g.strokeStyle = 'rgba(128,150,200,.12)'; g.lineWidth = 1;
    for (let m = this.lo; m <= this.hi; m++) if (m % 12 === 0 || m % 12 === 5) { const x = this.x.get(m); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, this.hitY); g.stroke(); }
    const ppb = this.hitY / p.settings.lookahead;
    // notes
    for (const e of p.events) {
      if (!this.x.has(e.midi)) continue;
      const bottom = this.hitY - (e.t - p.pos) * ppb; const top = bottom - Math.max(e.d * ppb, 14);
      if (top > this.hitY || bottom < -10) continue;
      if (e.state === 'hit' || e.state === 'auto') { if (bottom < this.hitY + 4 && p.pos > e.t + e.d) continue; }
      const w = this.w.get(e.midi) * (isBlack(e.midi) ? 1 : 0.9); const x = this.x.get(e.midi) + (this.w.get(e.midi) - w) / 2;
      const col = this.color(e.hand); const b = Math.min(bottom, this.hitY); const h = b - top;
      g.globalAlpha = e.state === 'missed' ? 0.25 : e.req ? 1 : 0.45;
      g.fillStyle = col; g.shadowColor = col; g.shadowBlur = e.req ? 12 : 0;
      g.beginPath(); g.roundRect(x, top, w, Math.max(h, 4), 6); g.fill(); g.shadowBlur = 0;
      if (this.opts.labels !== 'off' && w > 16 && h > 16) {
        g.fillStyle = 'rgba(5,10,25,.9)'; g.font = `600 ${Math.min(14, w * 0.5)}px system-ui`; g.textAlign = 'center';
        g.fillText(this.label(e.midi), x + w / 2, b - 5);
      }
      g.globalAlpha = 1;
    }
    // hit line glow
    g.fillStyle = p.waiting ? 'rgba(250,204,21,.9)' : (css.getPropertyValue('--accent').trim() || '#22d3ee');
    g.fillRect(0, this.hitY - 2, this.W, 2);
    // keyboard
    const now = performance.now();
    const keyDraw = (m, black) => {
      const x = this.x.get(m), w = this.w.get(m), h = black ? this.kh * 0.62 : this.kh;
      const pr = this.pressed.get(m); const down = pr && pr.until > now;
      const want = p.waiting && p.events.some((e) => e.req && e.state === 'pending' && e.midi === m && Math.abs(e.t - p.pos) < 0.02);
      g.fillStyle = down ? this.color(pr.hand) : want ? 'rgba(250,204,21,.85)' : black ? '#111827' : '#f1f5f9';
      g.fillRect(x, this.hitY, w, h);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeRect(x, this.hitY, w, h);
      if (this.opts.labels !== 'off' && (!black) && w > 16) {
        g.fillStyle = down || want ? '#0b1020' : '#64748b'; g.font = `${Math.min(12, w * 0.4)}px system-ui`; g.textAlign = 'center';
        g.fillText(this.label(m), x + w / 2, this.hitY + h - 8);
      }
    };
    for (let m = this.lo; m <= this.hi; m++) if (!isBlack(m)) keyDraw(m, false);
    for (let m = this.lo; m <= this.hi; m++) if (isBlack(m)) keyDraw(m, true);
    // particles + popups
    for (const q of this.parts) { q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 360 * dt; }
    this.parts = this.parts.filter((q) => q.age < q.life);
    for (const q of this.parts) { g.globalAlpha = 1 - q.age / q.life; g.fillStyle = q.color; g.fillRect(q.x, q.y, 3, 3); }
    g.globalAlpha = 1;
    for (const q of this.pops) { q.age += dt; q.y -= 40 * dt; }
    this.pops = this.pops.filter((q) => q.age < 0.9);
    g.textAlign = 'center'; g.font = '700 16px system-ui';
    for (const q of this.pops) { g.globalAlpha = 1 - q.age / 0.9; g.fillStyle = q.color; g.fillText(q.text, q.x, q.y); }
    g.globalAlpha = 1;
  }
}
