/** Canvas renderer: falling notes, keyboard, hit VFX. Pure view of Player state. */
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLFEGE = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Ti'];
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const GRADE_COLORS = { perfect: '#22d3ee', good: '#4ade80', bad: '#fbbf24', missed: '#f87171' };

export class Stage {
  constructor(canvas, player) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.p = player;
    this.opts = { labels: 'letters', colorR: '#38bdf8', colorL: '#f59e0b', vfx: true, bg: true };
    this.pressed = new Map(); this.held = new Map(); this.parts = []; this.pops = [];
    this.lo = 48; this.hi = 83;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.onPress = () => {}; this.onRelease = () => {};
    // Multi-touch: every finger/pointer is tracked by id, so chords and held notes work. Sliding a finger glides across keys.
    this.fingers = new Map();
    canvas.style.touchAction = 'none'; canvas.style.userSelect = 'none'; canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.addEventListener('pointerdown', (e) => {
      const m = this.keyAt(e); if (m == null) return;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic/inactive pointer */ } this.fingers.set(e.pointerId, m); this.down(m);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.fingers.has(e.pointerId)) return;
      const m = this.keyAt(e, true), old = this.fingers.get(e.pointerId);
      if (m != null && m !== old) { this.up(old, e.pointerId); this.fingers.set(e.pointerId, m); this.down(m); }
    });
    const end = (e) => { if (!this.fingers.has(e.pointerId)) return; this.up(this.fingers.get(e.pointerId), e.pointerId); this.fingers.delete(e.pointerId); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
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

  /** Moving background: drifting aurora glows + parallax stars. Speed follows tempo, brightness pulses on hits. */
  drawBackground(g, dt, css) {
    const bgS = this.bgState || (this.bgState = {
      t: 0, pulse: 0,
      stars: Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, tw: Math.random() * 6 })),
    });
    const light = document.documentElement.dataset.theme === 'light';
    const accent = css.getPropertyValue('--accent').trim() || '#22d3ee';
    const speed = (this.p.running && !this.p.waiting ? this.p.bps : 0.25) * 0.012 + 0.004;
    bgS.t += dt; bgS.pulse = Math.max(0, bgS.pulse - dt * 1.6);
    if (this.hitPulse) { bgS.pulse = 1; this.hitPulse = 0; }
    const H = this.hitY, W = this.W, a = (light ? 0.16 : 0.2) + bgS.pulse * 0.18;
    const blobs = [[accent, 0.25, 0.3, 0.9], [this.opts.colorR, 0.7, 0.5, 1.3], [this.opts.colorL, 0.5, 0.8, 1.7]];
    blobs.forEach(([col, bx, by, sp], i) => {
      const cx = W * (bx + 0.22 * Math.sin(bgS.t * 0.17 * sp + i * 2)), cy = H * (by + 0.2 * Math.cos(bgS.t * 0.13 * sp + i));
      const r = Math.max(W, H) * (0.45 + 0.06 * Math.sin(bgS.t * 0.5 + i));
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00');
      g.globalAlpha = a * 2.2; g.fillStyle = rg; g.fillRect(0, 0, W, H);
    });
    g.fillStyle = light ? '#1e3a8a' : '#ffffff';
    for (const s of bgS.stars) {
      s.y += speed * s.z * dt * 60; if (s.y > 1) { s.y = 0; s.x = Math.random(); }
      g.globalAlpha = (0.15 + 0.5 * Math.abs(Math.sin(bgS.t * 1.5 + s.tw))) * s.z * (0.6 + bgS.pulse);
      const sz = 0.8 + s.z * 1.8; g.fillRect(s.x * W, s.y * H, sz, sz * (1 + speed * 60));
    }
    g.globalAlpha = 1;
  }

  label(m) { return this.opts.labels === 'solfege' ? SOLFEGE[m % 12] : NAMES[m % 12]; }
  color(hand) { return hand === 'L' ? this.opts.colorL : this.opts.colorR; }

  down(m) { this.held.set(m, (this.held.get(m) || 0) + 1); this.onPress(m); }
  up(m) { const n = (this.held.get(m) || 1) - 1; if (n <= 0) { this.held.delete(m); this.onRelease(m); } else this.held.set(m, n); }
  /** Key under the pointer (keyboard area only; while dragging, anywhere below the hit line). */
  keyAt(ev, dragging = false) {
    const r = this.c.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (y < this.hitY && !dragging) return null; if (y < this.hitY) return null;
    let hit = null;
    for (let m = this.lo; m <= this.hi; m++) if (isBlack(m) && x >= this.x.get(m) && x <= this.x.get(m) + this.w.get(m) && y < this.hitY + this.kh * 0.62) hit = m;
    if (hit == null) for (let m = this.lo; m <= this.hi; m++) if (!isBlack(m) && x >= this.x.get(m) && x < this.x.get(m) + this.w.get(m)) hit = m;
    return hit;
  }

  press(midi, hand) { this.pressed.set(midi, { until: performance.now() + 260, hand }); }

  burst(midi, color) {
    this.hitPulse = 1;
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
    if (this.opts.bg) this.drawBackground(g, dt, css);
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
      if (e.lyric && top > 14) { g.fillStyle = css.getPropertyValue('--text').trim() || '#fff'; g.font = '600 13px system-ui'; g.textAlign = 'center'; g.fillText(e.lyric, x + w / 2, top - 5); }
      g.globalAlpha = 1;
    }
    // hit line glow
    g.fillStyle = p.waiting ? 'rgba(250,204,21,.9)' : (css.getPropertyValue('--accent').trim() || '#22d3ee');
    g.fillRect(0, this.hitY - 2, this.W, 2);
    // keyboard
    const now = performance.now();
    const keyDraw = (m, black) => {
      const x = this.x.get(m), w = this.w.get(m), h = black ? this.kh * 0.62 : this.kh;
      const pr = this.pressed.get(m); const down = this.held.has(m) || (pr && pr.until > now);
      const want = p.waiting && p.events.some((e) => e.req && e.state === 'pending' && e.midi === m && Math.abs(e.t - p.pos) < 0.02);
      g.fillStyle = down ? this.color(pr?.hand || 'R') : want ? 'rgba(250,204,21,.85)' : black ? '#111827' : '#f1f5f9';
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
