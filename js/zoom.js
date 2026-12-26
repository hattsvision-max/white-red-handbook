// The picture that lifts off the page: pan, pinch, wheel, double-tap. Drawn on a canvas, so there is no image file to drag or save.
import { stamp } from './mark.js';
const OWN = '© DR. HATTAPOL KUMCHAI', foot = (n, tiny) => (tiny ? [n || 'WHITE / RED', OWN] : ['WHITE / RED', n ? 'COPY OF ' + n : 'PARTICIPANT COPY', OWN]).join(tiny ? '  ·  ' : '   ·   ').toUpperCase();
export class Zoom {
  constructor(root, { onClose }) {
    this.root = root; this.cv = root.querySelector('canvas'); this.x = this.cv.getContext('2d'); this.onClose = onClose; this.layers = []; this.pt = new Map(); this.open_ = false; this._bind();
  }
  resize() { const d = this.dpr = Math.min(3, window.devicePixelRatio || 1); this.vw = innerWidth; this.vh = innerHeight; this.cv.width = Math.round(this.vw * d); this.cv.height = Math.round(this.vh * d); if (this.open_ && this.v) { this._fit(); const c = this._clamp(this.v); this.v = c; this.draw(); } }
  /** r: picture area in slide units (0..1920 x 0..1080); from: its rectangle on the page now (CSS px); at: slide point to zoom into; k: start zoom */
  open({ r, from, at, k = 1 }) {
    this.r = r; this.layers = []; this.v = null; this.drop = 0; this.pt.clear(); this.open_ = true; this.from = from; this.resize(); this._fit(); this.root.classList.add('on');
    const s0 = from.w / r.w; this.v = { s: s0, x: from.x + from.w / 2, y: from.y + from.h / 2, cx: r.x + r.w / 2, cy: r.y + r.h / 2 };
    const s = this.fit * k; let to = { s, x: this.vw / 2, y: this.midY, cx: at ? at.x : r.x + r.w / 2, cy: at ? at.y : r.y + r.h / 2 }; this._anim(this._clamp(to), 460);
  }
  layer(img, area, level) { if (!this.open_) return; this.layers.push({ img, a: area, level }); this.layers.sort((p, q) => p.level - q.level); this.draw(); }
  close() { if (!this.open_) return; this.open_ = false; this.root.classList.remove('on'); const f = this.from, r = this.r; this._anim({ s: f.w / r.w, x: f.x + f.w / 2, y: f.y + f.h / 2, cx: r.x + r.w / 2, cy: r.y + r.h / 2 }, 300, () => { if (this.open_) return; this.layers = []; this.x.clearRect(0, 0, this.cv.width, this.cv.height); this.onClose && this.onClose(); }); }
  _fit() { const pad = this.vw < 700 ? 10 : 28, top = 58, bot = 44; this.midY = top + (this.vh - top - bot) / 2; this.fit = Math.min((this.vw - 2 * pad) / this.r.w, (this.vh - top - bot) / this.r.h); this.max = Math.max(this.fit * 7, 5 / 1); }
  // v: s = CSS px per slide unit; slide point (cx,cy) sits at screen (x,y)
  _clamp(v) {
    const r = this.r, s = v.s, w = r.w * s, h = r.h * s; let L = v.x - (v.cx - r.x) * s, T = v.y - (v.cy - r.y) * s; const mx = this.vw / 2, my = this.midY;
    L = w <= this.vw ? mx - w / 2 : Math.min(24, Math.max(this.vw - 24 - w, L)); T = h <= this.vh - 90 ? my - h / 2 : Math.min(60, Math.max(this.vh - 46 - h, T));
    return { s, x: mx, y: my, cx: r.x + (mx - L) / s, cy: r.y + (my - T) / s };
  }
  _at(px, py, v = this.v) { return { x: v.cx + (px - v.x) / v.s, y: v.cy + (py - v.y) / v.s }; }
  zoomTo(s, px, py, ms = 0) { const p = this._at(px, py); s = Math.max(this.fit * .82, Math.min(this.max, s)); const v = this._clamp({ s, x: px, y: py, cx: p.x, cy: p.y }); if (ms) this._anim(v, ms); else { cancelAnimationFrame(this.raf); this.v = v; this.draw(); } }
  _anim(to, ms, done) {
    cancelAnimationFrame(this.raf); const a = { ...this.v }, t0 = performance.now(), c = p => ({ L: p.x - (p.cx - this.r.x) * p.s, T: p.y - (p.cy - this.r.y) * p.s }), A = c(a), B = c(to);
    const f = () => { const t = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - t, 4), s = a.s + (to.s - a.s) * e, L = A.L + (B.L - A.L) * e, T = A.T + (B.T - A.T) * e; this.v = { s, x: L, y: T, cx: this.r.x, cy: this.r.y }; if (t >= 1) this.v = to; this.draw(); if (t < 1) this.raf = requestAnimationFrame(f); else done && done(); }; this.raf = requestAnimationFrame(f);
  }
  draw() {
    const { x, v, r, dpr } = this; if (!v) return; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, this.vw, this.vh); const s = v.s, X = q => v.x + (q - v.cx) * s, Y = q => v.y + (q - v.cy) * s;
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; const dx = X(r.x), dy = Y(r.y), dw = r.w * s, dh = r.h * s;
    if (this.open_) { x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.fillStyle = '#111'; x.fillRect(dx, dy, dw, dh); x.restore(); }
    x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip();
    for (const { img, a } of this.layers) x.drawImage(img, X(a.x), Y(a.y), a.w * s, a.h * s);
    x.restore();
    if (this.open_) { const l = Math.max(0, dx), t = Math.max(56, dy); stamp(x, this.name, { x: l, y: t, w: Math.min(this.vw, dx + dw) - l, h: Math.min(this.vh - 36, dy + dh) - t }, this.vw < 700 ? 13 : 17, true); }
    if (this.open_) { const tiny = this.vw < 600; x.font = `300 ${tiny ? 8 : 10}px Jost, sans-serif`; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = tiny ? '.6px' : '1.6px'; const y = this.vh - 14; x.fillStyle = '#0e0d0c'; x.fillRect(0, this.vh - 36, this.vw, 36); x.fillStyle = 'rgba(255,255,255,.66)'; x.fillText(foot(this.name, tiny), this.vw / 2, y); if ('letterSpacing' in x) x.letterSpacing = '0px'; }
  }
  inside(px, py) { const p = this._at(px, py), r = this.r; return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  _bind() {
    const c = this.cv, pos = e => ({ x: e.clientX, y: e.clientY }); let start = null, lastTap = 0, tapAt = null, vel = null, tapTimer = 0;
    c.addEventListener('pointerdown', e => { if (!this.open_) return; e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { } cancelAnimationFrame(this.raf); this.pt.set(e.pointerId, pos(e)); this._gest(); start = { ...pos(e), t: performance.now(), moved: this.pt.size > 1 }; vel = { x: 0, y: 0, t: performance.now() }; });
    c.addEventListener('pointermove', e => {
      if (!this.pt.has(e.pointerId) || !this.open_) return; const p = this.pt.get(e.pointerId), n = pos(e); this.pt.set(e.pointerId, n); if (start && Math.hypot(n.x - start.x, n.y - start.y) > 8) start.moved = true;
      if (this.pt.size === 1) { const dx = n.x - p.x, dy = n.y - p.y, t = performance.now(), dt = Math.max(1, t - vel.t); vel = { x: .6 * vel.x + .4 * dx / dt, y: .6 * vel.y + .4 * dy / dt, t }; this.v = this._clamp({ ...this.v, x: this.v.x + dx, y: this.v.y + dy }); if (this.v.s <= this.fit * 1.02 && start) this.drop = n.y - start.y; this.draw(); }
      else if (this.pt.size >= 2) { const g = this._two(); start && (start.moved = true); cancelAnimationFrame(this.raf); const s = Math.max(this.fit * .82, Math.min(this.max, this.g0.s * g.d / this.g0.d)); this.v = this._clamp({ s, x: g.x, y: g.y, cx: this.a0.x, cy: this.a0.y }); this.draw(); }
    });
    const up = e => {
      if (!this.pt.has(e.pointerId)) return; const one = this.pt.size === 1; this.pt.delete(e.pointerId); if (!this.open_) return; if (this.pt.size) { this._gest(); return; }
      if (this.v.s < this.fit) { this._anim(this._clamp({ ...this.v, s: this.fit }), 220); return; }
      const now = performance.now(); if (one && start && !start.moved && now - start.t < 350) {
        const p = pos(e); if (tapAt && now - lastTap < 400 && Math.hypot(p.x - tapAt.x, p.y - tapAt.y) < 34) { clearTimeout(tapTimer); tapAt = null; this.v.s > this.fit * 1.25 ? this.zoomTo(this.fit, p.x, p.y, 320) : this.zoomTo(this.fit * 2.6, p.x, p.y, 320); }
        else { tapAt = p; lastTap = now; if (!this.inside(p.x, p.y)) { clearTimeout(tapTimer); tapTimer = setTimeout(() => this.close(), 60); } }
      } else if (one && start && this.v.s <= this.fit * 1.02 && this.drop > 90) this.close();
      else if (one && now - vel.t < 60 && Math.hypot(vel.x, vel.y) > .25) this._glide(vel);
      this.drop = 0;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => { this.pt.delete(e.pointerId); });
    c.addEventListener('wheel', e => { if (!this.open_) return; e.preventDefault(); const pinch = e.ctrlKey, k = Math.exp(-(e.deltaMode ? e.deltaY * 16 : e.deltaY) * (pinch ? .012 : .0022)); this.zoomTo(Math.max(this.fit, this.v.s * k), e.clientX, e.clientY); }, { passive: false });
  }
  _glide(v) { let { x, y } = v, t = performance.now(); const f = () => { const n = performance.now(), d = n - t; t = n; const k = Math.pow(.995, d); x *= k; y *= k; this.v = this._clamp({ ...this.v, x: this.v.x + x * d, y: this.v.y + y * d }); this.draw(); if (Math.hypot(x, y) > .02 && this.open_) this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  _two() { const [a, b] = [...this.pt.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; }
  _gest() { if (this.pt.size >= 2) { const g = this._two(); this.g0 = { s: this.v.s, d: g.d }; this.a0 = this._at(g.x, g.y); } }
}
