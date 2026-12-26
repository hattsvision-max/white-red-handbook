// 3D objects made from pictures in the slides. Only tools, materials and the butterfly: no teeth, gum, bone, guides or patients.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';

const steel = (o = {}) => new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: .28, ...o });
const lathe = (pts, mat, seg = 96) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, .0001), y)), seg), mat);
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(20270116);
// rounded profile through points (radius, height)
const curve = (pts, n = 90) => new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal').getPoints(n).map(p => [p.x, p.y]);
// diamond grit: thousands of small crystals standing on a turned surface
function grit(profile, count, size) {
  const g = new THREE.OctahedronGeometry(1, 0), m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .75, roughness: .32, flatShading: true }), I = new THREE.InstancedMesh(g, m, count);
  const acc = [0]; for (let i = 1; i < profile.length; i++) acc.push(acc[i - 1] + (profile[i][0] + profile[i - 1][0] + .02) * Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const d = new THREE.Object3D(), c = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const t = rnd() * acc[acc.length - 1]; let i = 1; while (acc[i] < t) i++; const f = (t - acc[i - 1]) / (acc[i] - acc[i - 1]), r = profile[i - 1][0] + (profile[i][0] - profile[i - 1][0]) * f, y = profile[i - 1][1] + (profile[i][1] - profile[i - 1][1]) * f, a = rnd() * 6.2832, s = size * (.55 + rnd() * .75);
    d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); d.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); d.scale.set(s, s * (.7 + rnd() * .5), s); d.updateMatrix(); I.setMatrixAt(k, d.matrix); const v = .30 + rnd() * .55; I.setColorAt(k, c.setRGB(v, v, v * 1.02));
  } return I;
}
function shank(g, y0, len, r, ring = [.55, 1.1]) {
  g.add(lathe([[0, y0], [r * .98, y0], [r, y0 - .04], [r, y0 - ring[0]], [r * .93, y0 - ring[0] - .05]], steel()));
  g.add(lathe([[r * .93, y0 - ring[0] - .05], [r * .955, y0 - ring[0] - .09], [r * .955, y0 - ring[1] + .06], [r * .93, y0 - ring[1] + .02]], new THREE.MeshPhysicalMaterial({ color: 0xb1121b, roughness: .38, clearcoat: .7, clearcoatRoughness: .25 })));
  g.add(lathe([[r * .93, y0 - ring[1] + .02], [r, y0 - ring[1] - .05], [r, y0 - len + .12], [r * .9, y0 - len], [0, y0 - len]], steel()));
}
const M = {
  // slides 283 and 286: football-shaped bur with the red ring, outline read from the photo
  ruby() {
    const g = new THREE.Group(), p = curve([[.02, 4.1], [.13, 4.02], [.42, 3.55], [.74, 2.75], [.92, 1.72], [.93, 1.05], [.80, .38], [.54, -.02]], 80);
    g.add(lathe(p, new THREE.MeshStandardMaterial({ color: 0x6d6e72, metalness: .8, roughness: .55 }))); g.add(grit(p, 15000, .021));
    g.add(lathe(curve([[.53, -.02], [.44, -.12], [.42, -.55], [.46, -1.1], [.56, -1.62], [.62, -1.85]], 40), steel({ roughness: .42 }))); const s = new THREE.Group(); shank(s, -1.85, 5.6, .62, [.52, 1.12]); g.add(s);
    g.rotation.z = Math.PI * .5 - .22; g.position.set(0, 0, 0); return { g, fit: .9, view: [.5, .55, 2.2] };
  },
  // slides 266, 268-270: slim red-ring diamond bur
  slim() {
    const g = new THREE.Group(), p = curve([[.03, 7.05], [.09, 6.98], [.15, 6.2], [.24, 4.9], [.27, 3.6], [.27, 1.2], [.28, .5], [.31, .32], [.29, .02]], 90);
    g.add(lathe(p, new THREE.MeshStandardMaterial({ color: 0x77787a, metalness: .8, roughness: .55 }))); g.add(grit(p, 12000, .020));
    g.add(lathe(curve([[.27, .02], [.215, -.06], [.24, -.4], [.36, -.85], [.49, -1.14], [.5, -1.22]], 30), steel({ roughness: .3 }))); shank(g, -1.22, 5.6, .5, [.6, 1.25]);
    g.rotation.z = -.62; return { g, fit: .92, lift: -.06, view: [.4, .35, 2.4] };
  },
  // slides 283 and 285: mouth mirror. The glass really reflects the room around it
  mirror() {
    const g = new THREE.Group(), k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(32, 4); x.lineTo(60, 32); x.lineTo(32, 60); x.lineTo(4, 32); x.fill();
    const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 44);
    const s = steel({ roughness: .22 }), H = new THREE.Group();
    H.add(lathe([[0, -9], [.30, -9], [.36, -8.9], [.36, -5.2], [.40, -5.1]], s)); H.add(lathe([[.40, -5.1], [.41, -5.0], [.41, .6], [.40, .7]], steel({ roughness: .3, bumpMap: t, bumpScale: 5 }), 64));
    H.add(lathe([[.40, .7], [.36, .8], [.30, 2.0], [.13, 2.2], [.115, 5.6], [.0, 5.62]], s)); g.add(H);
    const D = new THREE.Group(), R = 1.62; D.add(lathe([[0, -.20], [R * .82, -.20], [R * .97, -.13], [R, 0], [R * .985, .10], [R * .94, .12], [R * .93, .07]], s, 128));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(R * .935, 96), new THREE.MeshStandardMaterial({ color: 0xf4f7f8, metalness: 1, roughness: .015, envMapIntensity: 1.25 })); glass.rotation.x = -Math.PI / 2; glass.position.y = .075; D.add(glass);
    const tilt = .52; D.rotation.x = Math.PI / 2 - tilt; D.position.set(0, 5.5 + R * Math.cos(tilt) * .97, R * Math.sin(tilt) * .97); g.add(D); const j = new THREE.Mesh(new THREE.SphereGeometry(.15, 24, 18), s); j.position.y = 5.56; g.add(j); g.rotation.z = -.9; return { g, fit: .86, lift: -.05, view: [.1, .3, 2.4] };
  },
  // slides 650-659: green finishing wheel on its mandrel
  wheel() {
    const g = new THREE.Group(), k = document.createElement('canvas'); k.width = k.height = 512; const x = k.getContext('2d'), I = x.createImageData(512, 512); for (let i = 0; i < I.data.length; i += 4) { const v = 118 + (rnd() - .5) * 150 * (rnd() < .3 ? 1 : .35); I.data[i] = I.data[i + 1] = I.data[i + 2] = v; I.data[i + 3] = 255; } x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1);
    const rub = new THREE.MeshStandardMaterial({ color: 0x24544f, roughness: .96, metalness: 0, bumpMap: t, bumpScale: 2.2 });
    g.add(lathe([[0, 1.0], [2.36, 1.0], [2.50, .94], [2.58, .82], [2.60, .66], [2.60, .12], [2.57, .04], [2.48, 0], [0, 0]], rub, 128)); g.add(lathe([[.0, -.16], [.34, -.12], [.44, 0]], new THREE.MeshStandardMaterial({ color: 0xc7a566, roughness: .7 })));
    const s = new THREE.Group(); s.add(lathe(curve([[.30, -.05], [.28, -.6], [.36, -1.5], [.42, -1.9]], 30), steel())); shank(s, -1.9, 6.2, .42, [.9, 1.45]); g.add(s); g.rotation.z = .38; g.rotation.x = .25; return { g, fit: .94, lift: -.05, view: [.7, .25, 2.2] };
  },
  // slide 259: press ingots, two sizes as in the picture
  ingots() { return ingotSet([['HO', '1', 0xefece2], ['MO', '1', 0xefe4cc], ['LT', 'A2', 0xe9d5b4], ['HT', 'A1', 0xeee3ca]].flatMap(([a, b, c], i) => [{ a, b, c, x: (i - 1.5) * 3.0, z: -1.7, h: 3.3 }, { a, b, c, x: (i - 1.5) * 3.0 + .75, z: 1.5, h: 1.75 }]), .5); },
  // slide 261: high-translucency ingots
  ingots2() { const W4 = 0xe6d8cd, A1 = 0xe6cca2, A3 = 0xd8b57c; return ingotSet([{ a: 'HT', b: 'W4', c: W4, x: -5.0, z: .5, h: 1.7 }, { a: 'HT', b: 'W4', c: 0xe0cbb4, x: -2.7, z: -.7, h: 1.8 }, { a: 'HT', b: 'A3', c: A3, x: .4, z: -2.6, h: 3.4 }, { a: 'HT', b: 'W4', c: W4, x: 2.7, z: -2.7, h: 3.5 }, { a: 'HT', b: 'A1', c: A1, x: .3, z: .5, h: 1.8 }, { a: 'HT', b: 'A3', c: A3, x: 3.0, z: 1.7, h: 1.8 }, { a: 'HT', b: 'W4', c: W4, x: 5.2, z: -.6, h: 2.6 }, { a: 'HT', b: 'W4', c: W4, x: -1.9, z: 2.6, h: 1.8, tip: 1 }], .34, true); },
  // slide 201: the butterfly, both wings cut from the picture
  butterfly({ wing }) {
    const g = new THREE.Group(), t = new THREE.Texture(wing); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; const mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .34, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .5, metalness: .1, envMapIntensity: .55 });
    const geo = new THREE.PlaneGeometry(1.2, 1.6, 40, 40); geo.translate(.56, -.08, 0); const base = geo.attributes.position.array.slice(); const wings = [];
    for (const side of [1, -1]) { const h = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.scale.set(5, 5, 5); h.add(m); h.scale.x = side; g.add(h); wings.push([h, side]); }
    const dark = new THREE.MeshStandardMaterial({ color: 0x16120f, roughness: .85 }); const el = (r, y, sy, z = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), dark); m.scale.y = sy; m.position.set(0, y, z); g.add(m); };
    el(.20, .62, 1, .03); el(.27, .12, 1.7, .02); el(.17, -1.05, 5.0, -.04);
    for (const s of [1, -1]) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(.07 * s, .75, .05), new THREE.Vector3(.35 * s, 1.6, .35), new THREE.Vector3(.95 * s, 2.25, .3)); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, .018, 8), dark)); const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), dark); b.position.copy(c.getPoint(1)); g.add(b); }
    const root = new THREE.Group(); root.add(g); g.rotation.set(-.95, 0, 0);
    return { g: root, fit: .8, view: [.6, .75, 2], spin: .25, tick(T) { const c = T * 2.1, a = .18 + .62 * (.5 + .5 * Math.sin(c)); for (const [h, s] of wings) h.rotation.y = -s * a; const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const X = base[i * 3], Y = base[i * 3 + 1]; P.array[i * 3 + 2] = -.10 * X * X * Math.cos(c - .9) - .03 * Y * X; } P.needsUpdate = true; geo.computeVertexNormals(); root.position.y = .28 * Math.sin(c + 1.2); } };
  }
};
function ingotSet(list, rough, glow) {
  const g = new THREE.Group(); for (const o of list) {
    const r = 1.12, h = o.h, b = .09, body = new THREE.MeshPhysicalMaterial({ color: o.c, roughness: rough, clearcoat: glow ? .15 : .35, clearcoatRoughness: .5, sheen: .3, emissive: o.c, emissiveIntensity: glow ? .16 : .05 }), q = new THREE.Group();
    q.add(lathe([[0, 0], [r - b, 0], [r - b * .3, b * .3], [r, b], [r, h - b], [r - b * .3, h - b * .3], [r - b, h]], body, 96));
    const k = document.createElement('canvas'); k.width = k.height = 512; const x = k.getContext('2d'); x.fillStyle = '#' + new THREE.Color(o.c).getHexString(); x.fillRect(0, 0, 512, 512); x.fillStyle = '#1c1a18'; x.textAlign = 'center'; x.font = '700 118px "Helvetica Neue", Arial, sans-serif'; x.fillText(o.a, 256, 246); x.fillText(o.b, 256, 372);
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const top = new THREE.Mesh(new THREE.CircleGeometry(r - b + .03, 96), new THREE.MeshPhysicalMaterial({ map: t, roughness: rough, clearcoat: .2, clearcoatRoughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow ? .16 : .05 })); top.rotation.x = -Math.PI / 2; top.position.y = h + .012; q.add(top);
    if (o.tip) { q.rotation.x = 1.18; q.position.set(o.x, r * Math.sin(1.18) * .98, o.z - .8); } else q.position.set(o.x, 0, o.z); g.add(q);
  } return { g, fit: .84, lift: -.02, view: [.25, .8, 1.9], floor: 0 };
}

// a small photo studio: dark room, big overhead softbox, two strip lights. Metal needs dark and light to reflect
function studio() {
  const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(.075, .072, .07), side: THREE.BackSide })); s.add(box);
  const lamp = (w, h, x, y, z, k, c = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(9, 5, 1, 5.8, 1, 7.5); lamp(2.2, 9, -9, 1, 3, 6, [1, .985, .96]); lamp(1.2, 9, 9, 1.5, 1.5, 7, [.97, .985, 1]); lamp(5, 2.4, 2, 1.2, 9.4, 1.5); lamp(1.4, 7, -5, 1, -9, 4.5); lamp(9, 3, 0, -5.8, 3, .45, [1, .95, .9]); return s;
}
export class Stage {
  constructor(root) { this.root = root; this.on = false; }
  _init() {
    if (this.r) return; const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.root.appendChild(r.domElement);
    this.scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(studio(), .015).texture;
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 200); const L = this.key = new THREE.DirectionalLight(0xffffff, 1.35); L.position.set(5, 11, 7); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.radius = 7; L.shadow.bias = -.0006; const c = L.shadow.camera; c.left = c.bottom = -10; c.right = c.top = 10; c.far = 40; this.scene.add(L);
    const rim = new THREE.DirectionalLight(0xfff1ec, .7); rim.position.set(-8, 4, -7); this.scene.add(rim);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .42 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    const o = this.ctl = new OrbitControls(this.cam, r.domElement); o.enableDamping = true; o.dampingFactor = .07; o.enablePan = false; o.autoRotate = true; o.addEventListener('start', () => { o.autoRotate = false; clearTimeout(this.idle); }); o.addEventListener('end', () => { clearTimeout(this.idle); this.idle = setTimeout(() => o.autoRotate = true, 6000); });
  }
  show(id, assets) {
    this._init(); this.hide(); const m = this.m = M[id](assets || {}); this.on = true; this.root.classList.add('on'); m.g.traverse(o => { if (o.isMesh) { o.castShadow = m.floor != null; o.receiveShadow = m.floor != null; } }); this.scene.add(m.g); this.floor.visible = m.floor != null;
    const v = new THREE.Vector3(...m.view).normalize(), c = this.ctl, bx = new THREE.Box3(); m.g.updateMatrixWorld(true); bx.setFromObject(m.g); const sp = bx.getBoundingSphere(new THREE.Sphere()); m.r = sp.radius; if (m.lift) sp.center.y += m.lift * sp.radius; c.target.copy(sp.center); c.autoRotateSpeed = 1.6 * (m.spin ? .6 : 1); c.autoRotate = true; c.maxPolarAngle = m.floor != null ? Math.PI * .495 : Math.PI; this.resize(); const f = () => m.r / Math.sin(Math.min(this.cam.fov, 2 * Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect) * 180 / Math.PI) * Math.PI / 360); const d = f() * (m.fit || .98); this.cam.position.copy(c.target).addScaledVector(v, d); c.minDistance = d * .28; c.maxDistance = d * 1.6; c.update();
    const t0 = performance.now(), loop = () => { if (!this.on) return; const T = (performance.now() - t0) / 1000; m.tick && m.tick(T); const s = 1 - Math.pow(1 - Math.min(1, T / .7), 4); m.g.scale.setScalar(.72 + .28 * s); c.update(); this.r.render(this.scene, this.cam); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  resize() { if (!this.r) return; const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  hide() { this.on = false; this.root.classList.remove('on'); clearTimeout(this.idle); if (this.m) { this.scene.remove(this.m.g); this.m.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const k of ['map', 'bumpMap', 'emissiveMap']) o.material[k] && o.material[k].dispose(); o.material.dispose(); } }); this.m = null; } }
}
