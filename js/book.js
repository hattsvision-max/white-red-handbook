// The book itself: a WebGL hardcover whose pages bend and turn. World units are CSS pixels on the z = 0 plane.
import * as THREE from 'three';

const RATIO = 297 / 210;                 // A4 landscape page
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const VERT_LEAF = `
uniform float uP, uTw, uHard, uW, uH; varying vec2 vUv; varying float vPhi;
const float PI = 3.14159265;
float sm(float a, float b, float x){ x = clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
void main(){
  vUv = uv; float u = uv.x;
  float p = clamp(uP + (uv.y-.5)*uTw*sin(PI*uP), 0., 1.);
  float te = PI*mix(sm(0.,.84,p), p, uHard), ts = PI*mix(sm(.16,1.,p), p, uHard);
  float k = te - ts, phi = ts + k*u; vPhi = phi; float x, z;
  if (abs(k) < 1e-3){ x = u*cos(ts); z = u*sin(ts); } else { x = (sin(phi)-sin(ts))/k; z = (cos(ts)-cos(phi))/k; }
  gl_Position = projectionMatrix*modelViewMatrix*vec4(x*uW, (uv.y-.5)*uH, z*uW + .6, 1.);
}`;
const FRAG_LEAF = `
uniform sampler2D tF, tB; uniform float uGut, uFade; varying vec2 vUv; varying float vPhi;
void main(){
  bool front = gl_FrontFacing; vec2 uv = front ? vUv : vec2(1.-vUv.x, vUv.y);
  vec3 c = front ? texture2D(tF, uv).rgb : texture2D(tB, uv).rgb;
  vec3 n = vec3(-sin(vPhi), 0., cos(vPhi)); if (!front) n = -n;
  float l = clamp(dot(n, vec3(-.34, 0., .94))/.94, 0., 1.05);
  float s = mix(.58, 1., l);
  s *= 1. - uGut*.16*exp(-vUv.x*38.);
  gl_FragColor = vec4(c*s + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5)/160., uFade);
}`;
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
// static page: gutter shade + the soft shadow of the page that is turning above it. s = distance from the spine (0..1)
const FRAG_PAGE = `
uniform sampler2D t; uniform float uSide, uE, uZ, uS, uGut; varying vec2 vUv;
void main(){
  vec3 c = texture2D(t, vUv).rgb; float s = uSide > 0. ? vUv.x : 1.-vUv.x;
  float d = 1. - uGut*.16*exp(-s*38.);
  if (uS > 0.){
    if (uE > 0.) d *= 1. - uS*.34*exp(-max(s-uE,0.)/(.03+.26*uZ));
    else d *= 1. - uS*.18*exp(-s*4.5);
  }
  gl_FragColor = vec4(c*d + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5)/160.*step(d,.997), 1.);
}`;
const FRAG_SHADOW = `
uniform vec2 uSize; uniform float uBlur, uA; varying vec2 vUv;
void main(){
  vec2 p = abs((vUv-.5)*uSize) - (uSize*.5 - vec2(uBlur));
  float d = length(max(p,0.))/uBlur; float a = uA*pow(1.-smoothstep(0.,1.,d), 1.6);
  gl_FragColor = vec4(vec3(.13,.11,.10), a);
}`;
const FRAG_EDGE = `
uniform float uN, uSide; varying vec2 vUv;
void main(){
  float s = uSide > 0. ? vUv.x : 1.-vUv.x; float l = .5+.5*cos(s*uN*6.28318);
  vec3 c = mix(vec3(.79,.775,.755), vec3(.975,.97,.96), l); c *= 1.-.16*s;
  gl_FragColor = vec4(c, 1.);
}`;
const FRAG_BOARD = `
uniform vec2 uSize; varying vec2 vUv;
void main(){
  vec2 e = min(vUv, 1.-vUv)*uSize; float m = min(e.x,e.y);
  vec3 c = mix(vec3(.80,.785,.765), vec3(.955,.948,.935), smoothstep(0.,2.2,m));
  gl_FragColor = vec4(c, 1.);
}`;

export class Book {
  /** draw(face, width, height, side, update) returns a canvas now and calls update() each time a better picture has been painted on it */
  constructor(canvas, { count, draw, onChange, onFlipStart }) {
    this.cv = canvas; this.count = count; this.draw = draw; this.onChange = onChange || (() => { }); this.onFlipStart = onFlipStart || (() => { });
    this.mode = 'spread'; this.pos = 0; this.flip = null; this.cache = new Map(); this.shift = 0; this.shiftTo = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 10, 20000);
    this.g = new THREE.Group(); this.scene.add(this.g);
    const quad = new THREE.PlaneGeometry(1, 1);
    const mk = (frag, uni, z, o = {}) => { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: uni, depthTest: false, depthWrite: false, transparent: true, ...o })); m.renderOrder = z; this.g.add(m); return m; };
    this.shadow = mk(FRAG_SHADOW, { uSize: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 60 }, uA: { value: .34 } }, 0, { transparent: true });
    this.contact = mk(FRAG_SHADOW, { uSize: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 12 }, uA: { value: .30 } }, 1, { transparent: true });
    this.boardL = mk(FRAG_BOARD, { uSize: { value: new THREE.Vector2(1, 1) } }, 2); this.boardR = mk(FRAG_BOARD, { uSize: { value: new THREE.Vector2(1, 1) } }, 2);
    this.edgeL = mk(FRAG_EDGE, { uN: { value: 4 }, uSide: { value: -1 } }, 3); this.edgeR = mk(FRAG_EDGE, { uN: { value: 4 }, uSide: { value: 1 } }, 3);
    const pu = side => ({ t: { value: null }, uSide: { value: side }, uE: { value: 0 }, uZ: { value: 0 }, uS: { value: 0 }, uGut: { value: 1 } });
    this.pageL = mk(FRAG_PAGE, pu(-1), 4); this.pageR = mk(FRAG_PAGE, pu(1), 4);
    this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 64, 12), new THREE.ShaderMaterial({
      vertexShader: VERT_LEAF, fragmentShader: FRAG_LEAF, side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: true,
      uniforms: { uP: { value: 0 }, uTw: { value: 0 }, uHard: { value: 0 }, uW: { value: 1 }, uH: { value: 1 }, tF: { value: null }, tB: { value: null }, uGut: { value: 1 }, uFade: { value: 1 } }
    })); this.leaf.renderOrder = 6; this.leaf.frustumCulled = false; this.g.add(this.leaf);
    this.blank = this._tex(this._solid('#ffffff'));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); });
    canvas.addEventListener('webglcontextrestored', () => { this.cache.clear(); this.blank = this._tex(this._solid('#ffffff')); this.refresh(); });
  }
  _solid(c) { const k = document.createElement('canvas'); k.width = k.height = 4; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 4, 4); return k; }
  _tex(c) {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); return t;
  }

  /* ---- order of the book ---- */
  get last() { return this.mode === 'spread' ? this.count / 2 + 2 : this.count + 1; }   // 698 slides: spread 0..351, single 0..699
  right(s) { if (this.mode === 'single') return s === 0 ? 'cover' : s <= this.count ? s : s === this.count + 1 ? 'back' : null; return s === 0 ? 'cover' : s <= this.count / 2 ? 2 * s - 1 : s === this.count / 2 + 1 ? 'endb' : null; }
  left(s) { if (this.mode === 'single') return null; return s === 0 ? null : s === 1 ? 'endf' : s <= this.count / 2 + 1 ? 2 * (s - 1) : 'back'; }
  posOf(slide) { return this.mode === 'single' ? slide : Math.floor((slide - 1) / 2) + 1 + (slide % 2 ? 0 : 1); }
  slidesAt(s = this.pos) { return [this.left(s), this.right(s)].filter(v => typeof v === 'number'); }
  get target() { return this.flip ? this.flip.to : this.pos; }

  /* ---- layout ---- */
  resize(w, h, dpr, pad, mode) {
    const keep = this.slidesAt(this.target)[0], tail = this.target >= this.last;
    if (mode && mode !== this.mode) { this._finish(); this.mode = mode; this.pos = keep ? this.posOf(keep) : tail ? this.last : 0; }
    this.vw = w; this.vh = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
    const aw = w - pad.l - pad.r, ah = h - pad.t - pad.b, n = this.mode === 'spread' ? 2 : 1, over = .012;
    let W = Math.min(aw / (n * (1 + over) + .012), ah * RATIO / (1 + 2 * over)); W = Math.round(W * dpr) / dpr;
    this.W = W; this.H = Math.round(W / RATIO * dpr) / dpr; this.o = Math.max(3, W * over);
    this.cy = h / 2 - this.H / 2 - Math.round((h / 2 - (pad.b - pad.t) / 2 - this.H / 2) * dpr) / dpr; this.cx = (pad.l - pad.r) / 2;
    const D = Math.max(h * 1.9, W * 2.9); this.cam.aspect = w / h; this.cam.fov = 2 * Math.atan(h / 2 / D) * 180 / Math.PI; this.cam.position.set(0, 0, D); this.cam.near = 10; this.cam.far = D + 200; this.cam.updateProjectionMatrix();
    const px = Math.min(2600, Math.round(W * dpr)); if (px !== this.px) { this.px = px; this._clear(); }
    this.shift = this.shiftTo = this._shiftFor(this.target); this.refresh();
  }
  _shiftFor(s) { return this.mode === 'single' ? -this.W / 2 : s === 0 ? -this.W / 2 : s === this.last ? this.W / 2 : 0; }
  _clear() { for (const v of this.cache.values()) v.tex.dispose(); this.cache.clear(); }
  /** screen rectangle (CSS px) of the left or right page */
  rect(side) { const x = this.vw / 2 + this.cx + this.shift + (side === 'L' ? -this.W : 0), y = this.vh / 2 - this.cy - this.H / 2; return { x, y, w: this.W, h: this.H }; }
  hit(x, y) { for (const side of ['R', 'L']) { const f = side === 'R' ? this.right(this.pos) : this.left(this.pos); if (f == null) continue; const r = this.rect(side); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { side, face: f, u: (x - r.x) / r.w, v: (y - r.y) / r.h, rect: r }; } return null; }

  /* ---- page pictures ---- */
  face(f, side) {
    if (f == null) return this.blank;
    const key = f + (typeof f === 'number' ? side : ''); let e = this.cache.get(key);
    if (e) { this.cache.delete(key); this.cache.set(key, e); return e.tex; }
    const w = this.px, h = Math.round(w / RATIO); e = {}; this.cache.set(key, e);
    e.tex = this._tex(this.draw(f, w, h, side, () => { if (this.cache.get(key) === e && e.tex) { e.tex.needsUpdate = true; this.invalidate(); } }));
    const max = Math.max(8, Math.floor(1.7e8 / (w * h * 5.4)));
    for (const [k, v] of this.cache) { if (this.cache.size <= max) break; if (this._using(k)) continue; v.tex.dispose(); this.cache.delete(k); }
    return e.tex;
  }
  _using(k) { const s = [this.pos, this.target, this.pos + 1, this.pos - 1]; return s.some(p => ['L', 'R'].some(d => { const f = d === 'L' ? this.left(p) : this.right(p); return f != null && f + (typeof f === 'number' ? d : '') === k; })); }
  preload() { const p = this.target; for (const s of [p + 1, p - 1, p + 2]) if (s >= 0 && s <= this.last) { const l = this.left(s), r = this.right(s); if (l != null) this.face(l, 'L'); if (r != null) this.face(r, 'R'); } }

  /* ---- turning ---- */
  _hard(a, b) { const lo = Math.min(a, b), hi = Math.max(a, b); return lo === 0 || hi === this.last; }
  _begin(to) { const from = this.pos; if (to < 0 || to > this.last || to === from) return null; this._finish(); const fwd = to > from; this.flip = { from, to, fwd, p: fwd ? 0 : 1, lo: Math.min(from, to), hi: Math.max(from, to), hard: this._hard(from, to), tw: 0 }; this.shiftTo = this._shiftFor(to); this.onFlipStart(this.flip); return this.flip; }
  _finish() { const f = this.flip; if (!f) return; this.flip = null; this.pos = f.cancel ? f.from : f.to; this.shift = this.shiftTo = this._shiftFor(this.pos); }
  go(to, { quick } = {}) {
    to = Math.max(0, Math.min(this.last, to)); if (this.flip) this._finish(); const f = this._begin(to); if (!f) return;
    f.tw = f.fwd ? -.07 : .07; f.t0 = performance.now(); f.dur = quick ? 380 : f.hard ? 1050 : 820; f.p0 = f.p; f.s0 = this.shift; f.auto = true; this.onChange(to); this.invalidate();
  }
  next(o) { this.go(this.target + 1, o); } prev(o) { this.go(this.target - 1, o); }
  /* drag */
  dragStart(dir, v) { const f = this._begin(this.pos + dir); if (!f) return false; f.tw = (v > .5 ? 1 : -1) * (f.fwd ? .10 : -.10) * Math.min(1, Math.abs(v - .5) * 2.4); f.s0 = this.shift; this.invalidate(); return true; }
  dragMove(x) {              // x: pointer position in page widths from the spine, +1 right edge .. -1 left edge
    const f = this.flip; if (!f || f.auto) return; x = Math.max(-1, Math.min(1, x)); let a = 0, b = 1;
    for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this._edge(m, f.hard).x > x) a = m; else b = m; }
    f.p = (a + b) / 2; const k = f.fwd ? f.p : 1 - f.p; this.shift = f.s0 + (this.shiftTo - f.s0) * smooth(0, 1, k); this.invalidate();
  }
  dragEnd(vel) {
    const f = this.flip; if (!f || f.auto) return; const k = f.fwd ? f.p : 1 - f.p, go = Math.abs(vel) > .35 ? (vel < 0) === f.fwd : k > .42;
    f.cancel = !go; f.t0 = performance.now(); f.p0 = f.p; f.goal = (go === f.fwd) ? 1 : 0; f.dur = 240 + 480 * Math.abs(f.goal - f.p); f.auto = true; f.s1 = this.shift; if (f.cancel) this.shiftTo = this._shiftFor(f.from);
    this.onChange(go ? f.to : f.from); this.invalidate();
  }
  _edge(p, hard) { const te = Math.PI * (hard ? p : smooth(0, .84, p)), ts = Math.PI * (hard ? p : smooth(.16, 1, p)), k = te - ts; return Math.abs(k) < 1e-3 ? { x: Math.cos(ts), z: Math.sin(ts) } : { x: (Math.sin(te) - Math.sin(ts)) / k, z: (Math.cos(ts) - Math.cos(te)) / k }; }

  /* ---- drawing ---- */
  refresh() { this.invalidate(); }
  invalidate() { if (this._raf || !this.W) return; this._raf = requestAnimationFrame(t => { this._raf = 0; this._frame(performance.now()); }); }
  _place(m, x, y, w, h) { m.position.set(x, y, 0); m.scale.set(w, h, 1); if (m.material.uniforms.uSize) m.material.uniforms.uSize.value.set(w, h); }
  _frame(now) {
    const f = this.flip, W = this.W, H = this.H, o = this.o; let again = false;
    if (f && f.auto) {
      const t = Math.min(1, (now - f.t0) / f.dur), goal = f.goal ?? (f.fwd ? 1 : 0), e = f.goal != null ? 1 - Math.pow(1 - t, 2.4) : ease(t); f.p = f.p0 + (goal - f.p0) * e;
      const s0 = f.goal != null ? f.s1 : f.s0; this.shift = s0 + (this.shiftTo - s0) * e; if (t >= 1) { this._finish(); this.preload(); this.onSettle && this.onSettle(); } else again = true;
    }
    const F = this.flip, s = this.pos, N = this.last, single = this.mode === 'single';
    this.g.position.set(Math.round((this.vw / 2 + this.cx + this.shift) * this.dpr) / this.dpr - this.vw / 2, this.cy, 0);   // page edges on whole device pixels
    const Ls = F ? F.lo : s, Rs = F ? F.hi : s;                       // what lies still on each side
    const lf = this.left(Ls), rf = this.right(Rs), frac = Rs / N;
    // page blocks and boards
    const eMax = Math.max(4, W * .011), eL = single ? 0 : (Ls > 0 && Ls < N ? 1 + eMax * (Ls / N) : 0), eR = Rs < N ? 1 + eMax * (1 - Rs / N) : 0;
    const showL = !single && Ls > 0, showR = Rs < N || single && Rs <= N;
    this.boardL.visible = showL; this.boardR.visible = showR && rf != null;
    this._place(this.boardL, -(W + o) / 2, 0, W + o, H + 2 * o); this._place(this.boardR, (W + o) / 2, 0, W + o, H + 2 * o);
    const inner = Math.min(o * .8, eMax);
    this.edgeL.visible = showL && lf !== 'back' && eL > 0; this.edgeR.visible = showR && rf != null && rf !== 'cover' && rf !== 'back' && rf !== 'endb' && eR > 0;
    const wl = inner * (.25 + .75 * Ls / N), wr = inner * (.25 + .75 * (1 - Rs / N));
    this._place(this.edgeL, -W - wl / 2 + .2, 0, wl, H); this._place(this.edgeR, W + wr / 2 - .2, 0, wr, H);
    this.edgeL.material.uniforms.uN.value = Math.max(2, Math.round(wl / 1.6)); this.edgeR.material.uniforms.uN.value = Math.max(2, Math.round(wr / 1.6));
    // still pages
    const E = F ? this._edge(F.p, F.hard) : null, S = F ? Math.sin(Math.PI * F.p) : 0;
    const put = (m, face, side, sign) => {
      m.visible = face != null; if (face == null) return; const cover = typeof face === 'string', w = cover ? W + o : W, h = cover ? H + 2 * o : H;
      this._place(m, sign * w / 2, 0, w, h); const u = m.material.uniforms; u.t.value = this.face(face, side); u.uGut.value = face === 'cover' || face === 'back' ? .35 : 1;
      u.uS.value = S; u.uE.value = E ? E.x * sign : 0; u.uZ.value = E ? E.z : 0;
    };
    put(this.pageL, lf, 'L', -1); put(this.pageR, rf, 'R', 1);
    // the turning page
    this.leaf.visible = !!F; if (F) {
      const u = this.leaf.material.uniforms, a = this.right(F.lo), b = single ? null : this.left(F.hi); const c = F.hard;
      u.uP.value = F.p; u.uTw.value = c ? 0 : F.tw; u.uHard.value = c ? 1 : 0; u.uW.value = c ? W + o : W; u.uH.value = c ? H + 2 * o : H;
      u.tF.value = this.face(a, 'R'); u.tB.value = b == null ? this.blank : this.face(b, 'L'); u.uGut.value = a === 'cover' || b === 'back' ? .35 : 1; u.uFade.value = single ? 1 - smooth(.62, .96, F.p) : 1;
    }
    // shadow under the book: covers whichever sides are open now
    const kL = single ? 0 : F && F.lo === 0 ? smooth(.45, 1, F.p) : Ls > 0 ? 1 : 0, kR = F && F.hi === N && !single ? 1 - smooth(0, .55, F.p) : Rs < N || single ? 1 : 0;
    const x0 = -(W + o) * kL, x1 = (W + o) * kR, bw = Math.max(1, x1 - x0), blur = Math.max(26, H * .10);
    this._place(this.shadow, (x0 + x1) / 2, -H * .035, bw + blur * 1.5, H + 2 * o + blur * 1.3); this.shadow.material.uniforms.uBlur.value = blur * 1.35;
    this._place(this.contact, (x0 + x1) / 2, -2, bw + 14, H + 2 * o + 14); this.contact.material.uniforms.uBlur.value = 13;
    this.r.render(this.scene, this.cam); if (this.onFrame) this.onFrame(); if (again || this.flip && this.flip.auto) this.invalidate();
  }
}
