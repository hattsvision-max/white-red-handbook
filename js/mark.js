// The reader's own name, faint, across every slide and enlarged picture, so a passed-on screenshot shows whose copy it came from.
// Light and dark strokes side by side: one of the two shows on any picture. unit = letter size; box = the part of the picture on view;
// close = an enlarged picture: fewer and fainter, so the teeth stay easy to study.
export function stamp(c, name, box, unit, close = false) {
  if (!name || box.w < 20 || box.h < 20) return; c.save(); c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
  c.font = `400 ${unit}px Jost, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = unit * .06 + 'px';
  const tw = c.measureText(name).width, nx = Math.max(1, Math.round(box.w / Math.max(unit * (close ? 34 : 25), tw * 1.35))), ny = Math.max(2, Math.round(box.h / (unit * (close ? 13.5 : 9.5)))), cw = box.w / nx, ch = box.h / ny, o = Math.max(.5, unit * .045), sh = nx > 1 ? cw * .2 : 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    c.save(); c.translate(box.x + cw * (i + .5) + (j % 2 ? sh : -sh), box.y + ch * (j + .5)); c.rotate(-.3);
    c.fillStyle = `rgba(0,0,0,${close ? .095 : .115})`; c.fillText(name, o, o); c.fillStyle = `rgba(255,255,255,${close ? .12 : .15})`; c.fillText(name, -o, -o); c.restore();
  }
  c.restore();
}
