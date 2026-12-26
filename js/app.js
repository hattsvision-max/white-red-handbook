import { Book } from './book.js';
import { Zoom } from './zoom.js';
import { Vault, Shelf, norm } from './vault.js';
import { stamp } from './mark.js';
const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const store = { get(k) { try { return localStorage.getItem('wrh.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('wrh.' + k, v); } catch { } } };
const V = new Vault(), INK = '#151311', RED = '#e1222c';
let man = null, book, zoom, stage = null, code = null, mode = store.get('mode') || 'auto', ready = false;

/* ------------------------------------------------ pictures */
const pages = new Shelf(n => V.img('a/' + n), 10), sharp = new Shelf(n => V.img('b/' + n), 2), crops = new Shelf(k => V.img('c/' + k), 3), packs = new Shelf(k => V.get('t/' + k), 14);
for (const s of [pages, sharp, crops]) s.drop = i => { if (i.close && !zoom.layers.some(l => l.img === i)) i.close(); };   // free the memory of pictures no longer in use
const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }), art = { cover: pic('img/front.webp'), back: pic('img/back.webp') };
const G = { m: .034, top: .094 };                                    // slide on the A4 page, in page widths
const slideBox = w => { const x = w * G.m, sw = w - 2 * x; return { x, y: w * G.top, w: sw, h: sw * 9 / 16 }; };
const secOf = n => man && man.sec.find(s => n >= s.a && n <= s.b);
function track(c, s, x, y, em, align) { const f = parseFloat(c.font.match(/([\d.]+)px/)[1]) * em, w = [...s].reduce((a, k) => a + c.measureText(k).width + f, -f); let X = align === 'r' ? x - w : align === 'c' ? x - w / 2 : x; c.textAlign = 'left'; for (const k of s) { c.fillText(k, X, y); X += c.measureText(k).width + f; } return w; }
function drawFace(f, w, h, side, update) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { alpha: false }); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high';
  if (f === 'cover' || f === 'back') { art[f].then(i => { c.drawImage(i, 0, 0, w, h); update(); }); return cv; }
  if (f === 'endb') return cv;
  if (f === 'endf') {
    c.fillStyle = INK; const y = h * .5; c.font = `300 ${w * .0125}px Jost`; c.fillStyle = '#8b867f';
    ['This handbook is the work of Dr. Hattapol Kumchai', 'and is for WHITE / RED participants only.', 'Please do not copy, print or share it.'].forEach((s, i) => { c.textAlign = 'center'; c.fillText(s, w / 2, y + i * w * .021); });
    c.strokeStyle = RED; c.lineWidth = Math.max(1, w * .0012); c.beginPath(); c.moveTo(w / 2 - w * .012, y - w * .036); c.lineTo(w / 2 + w * .012, y - w * .036); c.stroke(); return cv;
  }
  const b = slideBox(w), left = side === 'L', lite = man.light.includes(f), sec = secOf(f);
  c.fillStyle = lite ? '#fbfaf9' : '#efedea'; c.fillRect(b.x, b.y, b.w, b.h);
  // page number at the open edge with the red slash, as in the printed book
  const fs = Math.max(w * .0168, 10.5 * (w / Math.max(1, book.W))), ny = b.y - w * .026; c.font = `400 ${fs}px Jost`; const nw = c.measureText(String(f)).width, x0 = left ? b.x : b.x + b.w - nw - fs * .95; c.fillStyle = RED; c.textAlign = 'left'; c.fillText('/', x0, ny); c.fillStyle = INK; c.fillText(String(f), x0 + fs * .95, ny);
  c.font = `300 ${Math.max(w * .0092, 6.5 * (w / Math.max(1, book.W)))}px Jost`; c.fillStyle = '#8d8983'; const fy = b.y + b.h + w * .044;
  if (left) track(c, 'WHITE / RED', b.x, fy, .28, 'l'); else track(c, (sec ? sec.t : '').toUpperCase(), b.x + b.w, fy, .24, 'r');
  const paint = i => { c.drawImage(i, b.x, b.y, b.w, b.h); stamp(c, V.name, b, b.w * .02); if (lite) { c.strokeStyle = '#cfcbc5'; c.lineWidth = Math.max(1, w * .0007); c.strokeRect(b.x, b.y, b.w, b.h); } update(); };
  let best = 0; pages.get(f).then(i => { if (best < 1) { best = 1; paint(i); } }).catch(() => { });
  if (b.w > 1780) setTimeout(() => { if (book.slidesAt(book.target).includes(f)) sharp.get(f).then(i => { best = 2; paint(i); }).catch(() => { }); }, 350);
  return cv;
}

/* ------------------------------------------------ layout */
function layout() {
  const w = innerWidth, h = innerHeight, small = w < 700 || h < 520, auto = w > h && w >= 900 ? 'spread' : 'single', m = mode === 'auto' ? auto : mode; document.body.classList.toggle('small', small); document.body.classList.toggle('mid', !small && w < 1300); const sd = w < 1300 ? 46 : 66;
  document.body.dataset.mode = m; book.resize(w, h, Math.min(2.5, devicePixelRatio || 1), small ? { t: 50, b: 74, l: 12, r: 12 } : { t: 62, b: 86, l: sd, r: sd }, m); zoom.resize(); stage && stage.resize(); $('#s3').classList.contains('on') && mark3d(); marks(); tell();
  const r = book.rect('R'), room = h - r.y - r.h; document.documentElement.style.setProperty('--below', (room > 150 ? r.y + r.h + Math.min(46, room * .2) : r.y + r.h + 16) + 'px'); document.body.classList.toggle('tight', room <= 150);
}
/* 3D marks on the page */
function marks() {
  const box = $('#marks'); box.innerHTML = ''; if (!ready || book.flip || zoom.open_) return;
  for (const side of ['L', 'R']) { const f = side === 'L' ? book.left(book.pos) : book.right(book.pos), l = typeof f === 'number' && man.m3[f]; if (!l) continue; const r = book.rect(side), b = slideBox(r.w), k = b.w / 1920; for (const m of l) { const a = el('button', 'mark', `${CUBE}<span>3D</span>`), dark = !man.light.includes(f) && f !== 266 && f !== 259; a.classList.toggle('dark', dark); a.style.left = r.x + b.x + (m[6] ? m[6][0] * k : (m[1] + m[3]) * k - 6) + 'px'; a.style.top = r.y + b.y + (m[6] ? m[6][1] * k : m[2] * k + (m[2] * k > 34 ? -32 : 6)) + 'px'; a.title = m[5]; a.onclick = () => open3d(f, m, side); box.append(a); } }
}
const CUBE = '<svg viewBox="0 0 24 24"><path d="M12 3.2 19.6 7.5v9L12 20.8 4.4 16.500v-9zM4.400 7.500 12 11.800l7.600-4.300M12 11.800v9"/></svg>';

/* ------------------------------------------------ page state */
function tell() {
  if (!man) return; const t = book.target, s = book.slidesAt(t), n = s.length ? s : [], lab = !n.length ? (t === 0 ? 'Cover' : t >= book.last ? 'Back cover' : '') : n.length > 1 ? n[0] + ' – ' + n[1] : n[0]; $('#no').innerHTML = n.length ? `<i>/</i>${lab}` : lab; const sc = n.length && secOf(n[n.length - 1]); $('#ch').textContent = sc ? sc.t : '';
  const p = n.length ? (n[n.length - 1] - 1) / (man.n - 1) : t === 0 ? 0 : 1; $('#knob').style.left = $('#fill').style.width = p * 100 + '%'; $('#prev').disabled = t <= 0; $('#next').disabled = t >= book.last; document.body.classList.toggle('closed', t === 0); if (ready) store.set('pos', n[0] || 0);
}
const goSlide = n => book.go(book.posOf(Math.max(1, Math.min(man.n, n))));
const turned = () => { tell(); $('#marks').innerHTML = ''; if (!store.get('hint') && book.target > 0 && !turned.t) { $('#hint').classList.add('on'); turned.t = setTimeout(() => $('#hint').classList.remove('on'), 9000); } };

/* ------------------------------------------------ zoom */
let seen = null;
function toSlide(hit) { const b = slideBox(1); return { x: (hit.u - b.x) / b.w * 1920, y: (hit.v / (297 / 210) - b.y) / b.h * 1080 }; }
function zoomAt(hit, { whole, k } = {}) {
  if (!ready || typeof hit.face !== 'number') return false; const f = hit.face, p = toSlide(hit), inside = p.x >= 0 && p.x <= 1920 && p.y >= 0 && p.y <= 1080, over = ([x, y, w, h]) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  const m = !whole && (man.m3[f] || []).find(q => over(q.slice(1, 5))); if (m) { open3d(f, m, hit.side); return true; }
  const best = whole || !inside ? null : (man.hot[f] || []).filter(over).sort((a, b) => a[2] * a[3] - b[2] * b[3])[0]; const big = !best || best[2] * best[3] > .72 * 1920 * 1080;
  showPic(f, hit.side, big ? [0, 0, 1920, 1080, 0] : best, big && inside ? { at: p, k: k || (best || !inside ? 1 : 1.8) } : {}); return true;
}
function showPic(f, side, a, o = {}) {
  const r = book.rect(side), b = slideBox(r.w), k = b.w / 1920, [x, y, w, h, crop] = a, area = { x: 0, y: 0, w: 1920, h: 1080 }; seen = { f, side }; $('#marks').innerHTML = ''; $('#hint').classList.remove('on'); store.set('hint', 1);
  zoom.open({ r: { x, y, w, h }, from: { x: r.x + b.x + x * k, y: r.y + b.y + y * k, w: w * k, h: h * k }, ...o }); const tok = zoom.tok = {}; const add = (img, ar, lv) => zoom.tok === tok && zoom.layer(img, ar, lv);
  pages.get(f).then(i => add(i, area, 0)); sharp.get(f).then(i => add(i, area, 1)).catch(() => { }); if (crop) crops.get(f + '_' + crop).then(i => add(i, { x, y, w, h }, 2)).catch(() => { });
  const m = (man.m3[f] || [])[0]; $('#zno').innerHTML = `<i>/</i>${f}`; $('#to3d').hidden = !m; $('#to3d').onclick = () => { zoom.close(); open3d(f, m, side); }; document.body.classList.add('zooming');
}
async function open3d(f, m, side) {
  if (!ready) return; $('#hint').classList.remove('on'); store.set('hint', 1); document.body.classList.add('in3d'); $('#s3').classList.add('on'); $('#s3name').textContent = m[5]; $('#s3note').textContent = m[0].startsWith('ingots') ? '3D illustration made from the picture. Shape only, not to scale. Colours are not real shades.' : '3D illustration made from the picture. Shape only, not to scale.'; $('#s3no').innerHTML = `<i>/</i>${f}`; $('#s3').classList.add('wait');
  try { const { Stage } = await import('./models.js'); stage ||= new Stage($('#s3 .gl')); const assets = m[0] === 'butterfly' ? { wing: await V.img('e/wing').then(flipY) } : null; if (!$('#s3').classList.contains('on')) return; stage.show(m[0], assets); mark3d(); $('#s3').classList.remove('wait'); } catch (e) { console.error(e); close3d(); showPic(f, side, [m[1], m[2], m[3], m[4], 0]); return; }
  $('#toPic').onclick = () => { close3d(); showPic(f, side, [m[1], m[2], m[3], m[4], 0]); };
}
const flipY = b => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d'); x.drawImage(b, 0, 0); return c; };
function mark3d() { const k = $('#s3 .who'), d = Math.min(3, devicePixelRatio || 1); k.width = innerWidth * d; k.height = innerHeight * d; const c = k.getContext('2d'); c.scale(d, d); stamp(c, V.name, { x: 0, y: 0, w: innerWidth, h: innerHeight }, innerWidth < 700 ? 13 : 17, true); }
function close3d() { stage && stage.hide(); $('#s3').classList.remove('on', 'wait'); document.body.classList.remove('in3d'); marks(); }

/* ------------------------------------------------ hands on the book */
function hands() {
  const c = $('#book'), pt = new Map(); let st = null, last = 0, at = null, pinch = null, passing = false, lock = 0, acc = 0;
  const pass = e => zoom.cv.dispatchEvent(new PointerEvent(e.type, { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType, isPrimary: e.isPrimary, bubbles: false, cancelable: true }));
  c.addEventListener('pointerdown', e => {
    if (!ready || e.button > 0) return; e.preventDefault(); document.activeElement && document.activeElement.blur(); try { c.setPointerCapture(e.pointerId); } catch { } pt.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pt.size === 2) { if (st && st.drag) book.dragEnd(0); st = null; const [a, b] = [...pt.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), hit: book.hit((a.x + b.x) / 2, (a.y + b.y) / 2) }; return; }
    st = { x: e.clientX, y: e.clientY, t: performance.now(), hit: book.hit(e.clientX, e.clientY), px: e.clientX, pt: performance.now(), v: 0 };
  });
  c.addEventListener('pointermove', e => {
    if (passing) { pass(e); return; } if (!pt.has(e.pointerId)) { hover(e); return; } pt.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > pinch.d * 1.08 && pinch.hit && zoomAt(pinch.hit, { whole: true, k: 1 })) { passing = true; for (const [id, p] of pt) pass(new PointerEvent('pointerdown', { pointerId: id, clientX: p.x, clientY: p.y, pointerType: 'touch' })); } return; }
    if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y, W = book.W, spine = book.rect('R').x;
    if (!st.drag && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.1 && !book.flip) { const r = book.rect('R'), v = Math.min(1, Math.max(0, (st.y - r.y) / r.h)); st.dir = dx < 0 ? 1 : -1; st.u = Math.max(-1, Math.min(1, (st.x - spine) / W)); st.drag = book.dragStart(st.dir, v); if (!st.drag) { st = null; return; } $('#marks').innerHTML = ''; }
    if (st.drag) { const single = book.mode === 'single', now = performance.now(), dt = Math.max(1, now - st.pt); st.v = .6 * st.v + .4 * (e.clientX - st.px) / dt / W * 1000; st.px = e.clientX; st.pt = now; const span = st.dir > 0 ? Math.max(.55, single ? st.u : 1 + st.u) : Math.max(.55, single ? 1 - st.u : 1 - st.u); book.dragMove(st.dir > 0 ? 1 + dx / W * 2 / span : -1 + dx / W * 2 / span); }
  });
  const up = e => {
    if (passing) { pass(e); pt.delete(e.pointerId); if (!pt.size) { passing = false; pinch = null; } return; } if (!pt.has(e.pointerId)) return; pt.delete(e.pointerId); if (pinch) { if (!pt.size) pinch = null; return; }
    if (!st) return; const s = st; st = null; if (s.drag) { book.dragEnd(performance.now() - s.pt > 90 ? 0 : s.v); return; } const now = performance.now(); if (now - s.t > 420 || Math.hypot(e.clientX - s.x, e.clientY - s.y) > 9) return;
    if (book.target === 0) { book.next(); return; } if (!s.hit) { const mid = innerWidth / 2; if (e.clientY > 60 && e.clientY < innerHeight - 80) e.clientX > mid ? book.next() : book.prev(); return; }
    if (at && now - last < 400 && Math.hypot(at.x - e.clientX, at.y - e.clientY) < 36) { at = null; if (!book.flip) zoomAt(s.hit); } else { at = { x: e.clientX, y: e.clientY }; last = now; }
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => { if (passing) pass(e); pt.delete(e.pointerId); if (st && st.drag) book.dragEnd(0); st = null; if (!pt.size) { pinch = null; passing = false; } });
  const hover = e => { if (e.pointerType !== 'mouse') return; const h = book.hit(e.clientX, e.clientY); let k = 'default'; if (book.target === 0) k = h ? 'pointer' : 'default'; else if (h && typeof h.face === 'number') { const p = toSlide(h); k = (man.hot[h.face] || []).some(([x, y, w, q]) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + q) ? 'zoom-in' : 'default'; } c.style.cursor = k; };
  c.addEventListener('wheel', e => { if (!ready) return; e.preventDefault(); if (e.ctrlKey) { const h = book.hit(e.clientX, e.clientY); if (e.deltaY < 0 && h) zoomAt(h, { whole: true, k: 1.25 }); return; } const now = performance.now(); if (now < lock) { lock = Math.max(lock, now + 140); return; } acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; clearTimeout(hands.t); hands.t = setTimeout(() => acc = 0, 180); if (Math.abs(acc) > 40) { acc > 0 ? book.next() : book.prev(); acc = 0; lock = now + 520; } }, { passive: false });
}

/* ------------------------------------------------ contents, search, thumbnails */
const urls = new Map(); async function thumb(n) { if (urls.has(n)) return urls.get(n); const k = Math.floor((n - 1) / man.tp), buf = await packs.get(k), d = new DataView(buf), c = d.getUint32(0, true); let o = 4 + 4 * c; for (let i = 0; i < c; i++) { const l = d.getUint32(4 + 4 * i, true), id = k * man.tp + i + 1; if (!urls.has(id)) urls.set(id, new Uint8Array(buf, o, l)); o += l; } return urls.get(n); }
async function paintThumb(cv, n) { const i = await createImageBitmap(new Blob([await thumb(n)], { type: 'image/webp' })); cv.width = i.width; cv.height = i.height; cv.getContext('2d').drawImage(i, 0, 0); cv.classList.add('in'); }
const io = 'IntersectionObserver' in window ? new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); paintThumb(e.target, +e.target.dataset.n).catch(() => { }); } }), { root: null, rootMargin: '300px' }) : null;
function card(n, note) { const b = el('button', 'th'), c = el('canvas'); c.width = 300; c.height = 169; c.dataset.n = n; b.append(c, el('span', '', `<i>/</i>${n}`)); if (note) b.append(el('em', '', note)); if (man.m3[n]) b.append(el('u', '', '3D')); b.onclick = () => { panel(false); goSlide(n); }; io ? io.observe(c) : paintThumb(c, n); return b; }
function contents() {
  const L = $('#list'); L.innerHTML = ''; let day = null; const cur = book.slidesAt(book.target).at(-1) || 1;
  man.sec.forEach((s, i) => { if (s.d !== day && s.d) { day = s.d; L.append(el('div', 'day', `<b>${man.days[s.d][0]}</b><span>${man.days[s.d][1]}</span>`)); } const w = el('div', 'sec'), h = el('button', 'sh', `<span class="n">${i ? String(i).padStart(2, '0') : ''}</span><span class="t">${s.t}<small>${s.s}</small></span><span class="p"><i>/</i>${s.a}</span>`), more = el('button', 'more', '<svg viewBox="0 0 24 24"><path d="m6 9.500 6 6 6-6"/></svg>'); more.title = 'Show pages'; more.setAttribute('aria-label', 'Show pages of ' + s.t); const g = el('div', 'grid'); if (cur >= s.a && cur <= s.b) w.classList.add('cur'); h.onclick = () => { panel(false); goSlide(s.a); }; more.onclick = () => { const o = w.classList.toggle('open'); if (o && !g.childElementCount) for (let n = s.a; n <= s.b; n++) g.append(card(n)); }; w.append(h, more, g); L.append(w); });
}
function search(q) {
  const L = $('#list'); q = q.trim(); if (!q) { contents(); return; } L.innerHTML = ''; const g = el('div', 'grid find'); if (/^\d+$/.test(q)) { const n = +q; if (n >= 1 && n <= man.n) g.append(card(n)); L.append(g); if (!g.childElementCount) L.append(el('p', 'none', `This book has slides 1 – ${man.n}.`)); return; }
  const k = q.toLowerCase(), esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); let c = 0; for (const [n, t] of Object.entries(man.text)) { const i = t.toLowerCase().indexOf(k); if (i < 0) continue; if (++c > 80) break; const a = Math.max(0, i - 26); g.append(card(+n, (a ? '…' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length, i + q.length + 40)))); } L.append(c ? g : el('p', 'none', 'Nothing found. Try another word, or a slide number.'));
}
function panel(on) { const p = $('#panel'); p.classList.toggle('on', on); p.inert = !on; if (on) { $('#q').value = ''; contents(); const c = $('#list .cur'); c && c.scrollIntoView({ block: 'center' }); } }

/* ------------------------------------------------ slider */
function slider() {
  const b = $('#bar'), tip = $('#tip'), tc = tip.querySelector('canvas'); let n = 0, tm; man.sec.slice(1).forEach(s => { const t = el('s'); t.style.left = (s.a - 1) / (man.n - 1) * 100 + '%'; b.append(t); });
  const at = e => { const r = b.getBoundingClientRect(), p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); n = 1 + Math.round(p * (man.n - 1)); tip.style.left = Math.min(innerWidth - 96, Math.max(96, r.left + p * r.width)) + 'px'; tip.querySelector('span').innerHTML = `<i>/</i>${n} &nbsp;${secOf(n).t}`; clearTimeout(tm); tm = setTimeout(() => paintThumb(tc, n).catch(() => { }), 40); return p; }; let drag = false;
  b.addEventListener('pointerdown', e => { if (!ready) return; drag = true; try { b.setPointerCapture(e.pointerId); } catch { } const p = at(e); tip.classList.add('on'); $('#knob').style.left = $('#fill').style.width = p * 100 + '%'; }); b.addEventListener('pointermove', e => { if (!ready) return; if (drag) { const p = at(e); $('#knob').style.left = $('#fill').style.width = p * 100 + '%'; } else if (e.pointerType === 'mouse') { at(e); tip.classList.add('on'); } });
  b.addEventListener('pointerleave', () => { if (!drag) tip.classList.remove('on'); }); const up = () => { if (!drag) return; drag = false; tip.classList.remove('on'); goSlide(n); tell(); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', () => { drag = false; tip.classList.remove('on'); tell(); });
}

/* ------------------------------------------------ copy and print guard */
function guard() {
  const stop = e => { if (!(e.target.closest && e.target.closest('input'))) e.preventDefault(); }; for (const t of ['contextmenu', 'dragstart', 'selectstart', 'copy', 'cut']) document.addEventListener(t, stop); for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault());
  addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && ['p', 's'].includes(e.key.toLowerCase())) { e.preventDefault(); e.stopPropagation(); note('This handbook is for reading on screen only.'); } }, true);
  const hide = on => document.documentElement.classList.toggle('printing', on); addEventListener('beforeprint', () => hide(true)); addEventListener('afterprint', () => hide(false));
}
let nt; function note(t) { const n = $('#note'); n.textContent = t; n.classList.add('on'); clearTimeout(nt); nt = setTimeout(() => n.classList.remove('on'), 2600); }

/* ------------------------------------------------ start */
async function enter(c, quiet) {
  const g = $('#gate'); g.classList.add('busy'); $('#err').textContent = ''; let ok = false; try { ok = await V.unlock(c); if (ok) man = JSON.parse(new TextDecoder().decode(await V.get('m'))); } catch (e) { console.error(e); g.classList.remove('busy'); $('#err').textContent = 'No connection. Please try again.'; g.classList.add('ask'); return; }
  g.classList.remove('busy'); if (!ok) { g.classList.add('ask'); if (!quiet) { $('#err').textContent = 'That code does not match.'; $('#code').select(); } store.set('code', ''); return; }
  const p = +store.get('pos'); code = norm(c); zoom.name = V.name || ''; store.set('code', code); if (location.hash) history.replaceState(null, '', location.pathname + location.search); ready = true; document.body.classList.add('ready'); g.classList.add('off'); $('#mycode').textContent = code.replace(/(.{5})(?=.)/g, '$1-'); slider(); tell(); book.preload();
  if (p > 2) { const r = $('#resume'); r.hidden = false; r.innerHTML = `Continue at <i>/</i>${p}`; r.onclick = () => { r.hidden = true; goSlide(p); }; }
}
function init() {
  const cv = $('#book'); zoom = new Zoom($('#zoom'), { onClose() { document.body.classList.remove('zooming'); marks(); } });
  try { book = new Book(cv, { count: 698, draw: drawFace, onChange() { turned(); }, onFlipStart() { $('#marks').innerHTML = ''; $('#resume').hidden = true; } }); } catch (e) { console.error(e); $('#gate').classList.remove('busy'); $('#gate').classList.add('nogl'); return; }
  book.onSettle = () => { marks(); tell(); }; layout(); hands(); guard(); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 90); });
  $('#prev').onclick = () => book.prev(); $('#next').onclick = () => book.next(); $('#open').onclick = () => book.next(); $('#toc').onclick = () => panel(!$('#panel').classList.contains('on')); $('#pclose').onclick = () => panel(false); $('#panel').addEventListener('pointerdown', e => { if (e.target.id === 'panel') panel(false); }); let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => search(e.target.value), 120); }); $('#q').addEventListener('keydown', e => { if (e.key === 'Enter' && /^\d+$/.test(e.target.value.trim())) { panel(false); goSlide(+e.target.value); } e.stopPropagation(); if (e.key === 'Escape') panel(false); });
  $('#num').onclick = () => { panel(true); $('#q').focus(); }; $('#mode').onclick = () => { mode = document.body.dataset.mode === 'spread' ? 'single' : 'spread'; store.set('mode', mode); layout(); }; $('#info').onclick = () => $('#help').classList.add('on'); $('#help').addEventListener('click', e => { if (e.target.id === 'help' || e.target.closest('.x')) $('#help').classList.remove('on'); });
  $('#zx').onclick = () => zoom.close(); $('#zin').onclick = () => zoom.zoomTo(zoom.v.s * 1.6, innerWidth / 2, zoom.midY, 220); $('#zout').onclick = () => zoom.zoomTo(Math.max(zoom.fit, zoom.v.s / 1.6), innerWidth / 2, zoom.midY, 220); $('#sx').onclick = close3d;
  const d = document.documentElement, fs = d.requestFullscreen || d.webkitRequestFullscreen; if (!fs) $('#full').hidden = true; else $('#full').onclick = () => (document.fullscreenElement || document.webkitFullscreenElement) ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : fs.call(d);
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || !ready) return; const k = e.key; if ($('#s3').classList.contains('on')) { if (k === 'Escape') close3d(); return; } if (zoom.open_) { if (k === 'Escape') zoom.close(); else if (k === '+' || k === '=') $('#zin').click(); else if (k === '-') $('#zout').click(); return; } if (k === 'Escape') { panel(false); $('#help').classList.remove('on'); return; } if (e.target.closest && e.target.closest('input')) return; const m = { ArrowRight: () => book.next(), PageDown: () => book.next(), ' ': () => book.next(), ArrowLeft: () => book.prev(), PageUp: () => book.prev(), Home: () => book.go(0), End: () => book.go(book.last), f: () => $('#full').click() }[k]; if (m && !(k === ' ' && e.target.closest && e.target.closest('button'))) { e.preventDefault(); m(); } });
  $('#form').addEventListener('submit', e => { e.preventDefault(); const c = $('#code').value; if (norm(c)) enter(c); }); $('#code').addEventListener('input', e => { const v = norm(e.target.value).slice(0, 10); e.target.value = v.length > 5 ? v.slice(0, 5) + '-' + v.slice(5) : v; }); panel(false);
  const h = decodeURIComponent(location.hash.slice(1)), c = norm(h) || store.get('code'); if (c) enter(c, !h); else { $('#gate').classList.remove('busy'); $('#gate').classList.add('ask'); } addEventListener('hashchange', () => { const n = norm(decodeURIComponent(location.hash.slice(1))); if (n && !ready) enter(n); });
}
const fonts = document.fonts ? Promise.race([Promise.all(['300 20px Jost', '400 20px Jost'].map(f => document.fonts.load(f))), new Promise(f => setTimeout(f, 1500))]) : Promise.resolve(); fonts.then(init, init);
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(window, { WR: { get book() { return book; }, get zoom() { return zoom; }, get man() { return man; }, goSlide, zoomAt, open3d } });
