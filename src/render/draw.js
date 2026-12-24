// Drawing on a relief (see detail.js) or a decal: c is a 2D canvas in cm, the origin in the middle, y down.
// Everything fills with the current fill colour.
//
// EMBLEMS are little pictures that parts can wear: moulded into a bumper cap, printed on a target, cut into a flipper.
// Each is a path in a circle of radius 1. A machine picks its own with "emblem" in skin.json: view.emblem.
const TAU = Math.PI * 2;
const star = (c, n, r, from = -Math.PI / 2) => { for (let i = 0; i < n * 2; i++) { const a = from + (i * Math.PI) / n; const q = i % 2 ? r : 1; c[i ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); } c.closePath(); };
const poly = (c, ...pts) => { pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };
const ring = (c, x, y, r, w) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); c.moveTo(x + r - w, y); c.arc(x, y, r - w, TAU, 0, true); };
const dot = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };

export const EMBLEMS = {
  star: (c) => star(c, 5, 0.42),
  compass: (c) => { star(c, 4, 0.22); star(c, 4, 0.16, -Math.PI / 4); },
  sun: (c) => star(c, 12, 0.66),
  bolt: (c) => poly(c, [0.18, -1], [-0.62, 0.14], [-0.06, 0.14], [-0.2, 1], [0.62, -0.2], [0.06, -0.2]),
  anchor: (c) => {
    ring(c, 0, -0.74, 0.25, 0.12);
    poly(c, [-0.1, -0.52], [0.1, -0.52], [0.1, 0.62], [-0.1, 0.62]);
    poly(c, [-0.44, -0.34], [0.44, -0.34], [0.44, -0.16], [-0.44, -0.16]);
    c.moveTo(-0.95, 0.18); c.quadraticCurveTo(-0.78, 0.98, 0, 1); c.quadraticCurveTo(0.78, 0.98, 0.95, 0.18);
    c.lineTo(0.62, 0.34); c.quadraticCurveTo(0.5, 0.72, 0, 0.76); c.quadraticCurveTo(-0.5, 0.72, -0.62, 0.34); c.closePath();
  },
  moon: (c) => { c.moveTo(0.32, -0.94); c.arc(0, 0, 1, -1.24, 1.24, true); c.arc(0.52, 0, 0.96, 1.78, -1.78, false); c.closePath(); },
  skull: (c) => {
    c.moveTo(-0.44, 0.9); c.lineTo(-0.46, 0.5); c.quadraticCurveTo(-0.92, 0.3, -0.86, -0.22); c.quadraticCurveTo(-0.76, -0.96, 0, -0.98);
    c.quadraticCurveTo(0.76, -0.96, 0.86, -0.22); c.quadraticCurveTo(0.92, 0.3, 0.46, 0.5); c.lineTo(0.44, 0.9); c.closePath();
    dot(c, -0.38, -0.08, 0.24); dot(c, 0.38, -0.08, 0.24);
    poly(c, [0, 0.2], [-0.12, 0.42], [0.12, 0.42]);
    poly(c, [-0.2, 0.62], [-0.12, 0.62], [-0.12, 0.92], [-0.2, 0.92]); poly(c, [0.12, 0.62], [0.2, 0.62], [0.2, 0.92], [0.12, 0.92]);
  },
  carrot: (c) => {
    c.moveTo(-0.5, -0.24); c.quadraticCurveTo(0, -0.56, 0.5, -0.24); c.quadraticCurveTo(0.36, 0.5, 0, 1); c.quadraticCurveTo(-0.36, 0.5, -0.5, -0.24); c.closePath();
    for (const [x, t] of [[-0.42, -0.2], [0, 0], [0.42, 0.2]]) { c.moveTo(t * 0.3 - 0.08, -0.4); c.quadraticCurveTo(x - 0.22, -0.8, x, -1); c.quadraticCurveTo(x + 0.22, -0.8, t * 0.3 + 0.08, -0.4); c.closePath(); }
  },
  rocket: (c) => {
    c.moveTo(0, -1); c.quadraticCurveTo(0.42, -0.6, 0.36, 0.42); c.lineTo(-0.36, 0.42); c.quadraticCurveTo(-0.42, -0.6, 0, -1); c.closePath();
    poly(c, [0.36, 0], [0.74, 0.44], [0.7, 0.8], [0.32, 0.5]); poly(c, [-0.36, 0], [-0.74, 0.44], [-0.7, 0.8], [-0.32, 0.5]);
    c.moveTo(-0.2, 0.52); c.quadraticCurveTo(-0.24, 0.8, 0, 1); c.quadraticCurveTo(0.24, 0.8, 0.2, 0.52); c.closePath();
    dot(c, 0, -0.26, 0.15);
  },
  atom: (c) => {
    dot(c, 0, 0, 0.2);
    for (const t of [0, TAU / 6, TAU / 3]) for (const [a, b, back] of [[1, 0.4, false], [0.88, 0.29, true]]) {
      c.moveTo(a * Math.cos(t), a * Math.sin(t)); c.ellipse(0, 0, a, b, t, 0, TAU, back);
    }
  },
  heart: (c) => { c.moveTo(0, 0.92); c.bezierCurveTo(-1.3, 0, -0.9, -0.98, -0.36, -0.82); c.quadraticCurveTo(-0.08, -0.74, 0, -0.44); c.quadraticCurveTo(0.08, -0.74, 0.36, -0.82); c.bezierCurveTo(0.9, -0.98, 1.3, 0, 0, 0.92); c.closePath(); },
  crown: (c) => poly(c, [-0.9, 0.62], [-1, -0.46], [-0.48, -0.02], [0, -0.8], [0.48, -0.02], [1, -0.46], [0.9, 0.62]),
  gear: (c) => {
    for (let i = 0; i < 10; i++) for (const [t, r] of [[-0.3, 0.74], [-0.18, 1], [0.18, 1], [0.3, 0.74]]) { const a = ((i + t) * TAU) / 10; c[i || t !== -0.3 ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
    c.closePath(); c.moveTo(0.34, 0); c.arc(0, 0, 0.34, TAU, 0, true);
  },
  flake: (c) => { for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; const at = (r, w) => [r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a)]; poly(c, at(0, -0.08), at(1, -0.08), at(1, 0.08), at(0, 0.08)); poly(c, at(0.46, 0), at(0.78, 0.32), at(0.88, 0.22), at(0.6, -0.02)); poly(c, at(0.46, 0), at(0.78, -0.32), at(0.88, -0.22), at(0.6, 0.02)); } },
  flame: (c) => { c.moveTo(0, 1); c.bezierCurveTo(-0.9, 0.9, -0.86, 0.1, -0.4, -0.3); c.quadraticCurveTo(-0.3, 0, -0.12, 0.06); c.quadraticCurveTo(-0.3, -0.6, 0.2, -1); c.quadraticCurveTo(0.16, -0.5, 0.5, -0.16); c.bezierCurveTo(0.96, 0.4, 0.7, 0.92, 0, 1); c.closePath(); },
};

/** Emblem `name`, r in radius, its middle at x, y. */
export function emblem(c, name, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.beginPath();
  (EMBLEMS[name] || EMBLEMS.star)(c);
  c.fill('evenodd');
  c.restore();
}
/** A disc of radius r. */
export function disk(c, x, y, r) { c.beginPath(); dot(c, x, y, r); c.fill(); }
/** A ring from radius r0 to r1. */
export function band(c, x, y, r0, r1) { c.beginPath(); ring(c, x, y, r1, r1 - r0); c.fill('evenodd'); }
/** n bars `wide` cm wide that run outwards from radius r0 to r1: ribs, sun rays, the marks of a dial. */
export function rays(c, n, r0, r1, wide, from = 0) {
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate(from + (i * TAU) / n);
    c.beginPath();
    c.roundRect(-wide / 2, r0, wide, r1 - r0, wide / 2);
    c.fill();
    c.restore();
  }
}
/** Text `size` cm high; narrower if it would not fit into `fit` cm. `arc`: written around a circle of that radius, at the top (> 0) or bottom (< 0). */
export function label(c, text, x, y, size, { font = 'Georgia, serif', weight = 900, fit = Infinity, arc = 0 } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100); // canvases round small font sizes
  c.font = `${weight} 100px ${font}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (!arc) {
    const w = (c.measureText(text).width * size) / 100;
    if (w > fit) c.scale(fit / w, 1);
    c.fillText(text, 0, 6);
  } else {
    const r = (Math.abs(arc) * 100) / size;
    const s = Math.sign(arc);
    const w = [...text].map((ch) => c.measureText(ch).width + 6);
    let a = (-s * w.reduce((p, q) => p + q, 0)) / 2 / r;
    [...text].forEach((ch, i) => {
      a += (s * w[i]) / 2 / r;
      c.save();
      c.rotate(a);
      c.fillText(ch, 0, -s * r);
      c.restore();
      a += (s * w[i]) / 2 / r;
    });
  }
  c.restore();
}
