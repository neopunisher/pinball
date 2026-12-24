// Art for Penguin Pond: a frozen pond early in the morning. Soft shapes, blue shadows on the snow, and penguins who have
// planned nothing at all for today.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  sky: '#7fcdf5', skyLo: '#fff1cf', sun: '#ffd23f', sunHi: '#fff0a8', peach: '#ffc79a',
  far: '#a9c8ee', near: '#c9def5', snow: '#f7fbff', shade: '#d3e6f7', deep: '#a9cdec', blue: '#4aa9e6',
  ice: '#a5e2f7', iceHi: '#d9f5fd', iceLo: '#5fbfe8', water: '#2f8fd6', waterLo: '#1a63b0',
  navy: '#2b3a63', ink: '#1b2a50', coral: '#ff7a66', beak: '#ff9a2e', blush: '#ffb3a8', chick: '#9fb1c9', chickLo: '#8699b5',
  fir: '#2f9d8b', firLo: '#1f7f76', wood: '#a8703f', woodLo: '#7d4e28', violet: '#b48bff',
};
const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif';

/** A pen that draws in units of s round (x, y), y pointing up, whichever way the kit counts. */
const pen = (k, x, y, s, up) => ({
  e: (dx, dy, rx, ry, fill, rot = 0, a = {}) => k.ellipse(x + dx * s, y + up * dy * s, rx * s, ry * s, { fill, ...a }, rot),
  p: (pts, fill, a = {}) => k.poly(pts.map(([dx, dy]) => [x + dx * s, y + up * dy * s]), { fill, ...a }),
  b: (pts, fill, a = {}) => k.blob(pts.map(([dx, dy]) => [x + dx * s, y + up * dy * s]), { fill, ...a }),
  c: (pts, stroke, w, a = {}) => k.curve(pts.map(([dx, dy]) => [x + dx * s, y + up * dy * s]), { stroke, strokeWidth: w * s, ...a }),
});

/** A penguin with its feet on (x, y), 5 * s tall. wave: one flipper up. sit: no feet to be seen. */
function penguin(k, x, y, s, up = -1, { chick = false, scarf = C.coral, hat = null, wave = false, look = 0, happy = false, sit = false } = {}) {
  const d = pen(k, x, y, s, up);
  const coat = chick ? C.chick : C.navy;
  const edge = chick ? C.chickLo : C.ink;
  return [
    sit ? '' : [d.e(-0.62, 0.14, 0.62, 0.24, C.beak), d.e(0.62, 0.14, 0.62, 0.24, C.beak)],
    d.e(-1.5, 2.1, 0.36, 1.05, edge, -22), wave ? d.e(1.62, 3.1, 0.36, 1.1, edge, -48) : d.e(1.5, 2.1, 0.36, 1.05, edge, 22),
    d.e(0, 1.95, 1.5, 1.85, coat), d.e(0, 1.72, 1.13, 1.52, '#fff'), d.e(0, 0.72, 0.8, 0.42, C.shade),
    d.e(look * 0.1, 3.75, 1.2, 1.1, coat),
    d.e(-0.42 + look * 0.2, 3.62, chick ? 0.6 : 0.52, 0.68, '#fff'), d.e(0.42 + look * 0.2, 3.62, chick ? 0.6 : 0.52, 0.68, '#fff'),
    happy
      ? [-0.42, 0.42].map((e) => d.c([[e - 0.2 + look * 0.25, 3.74], [e + look * 0.25, 3.98], [e + 0.2 + look * 0.25, 3.74]], C.ink, 0.13))
      : [-0.42, 0.42].map((e) => [d.e(e + look * 0.25, 3.82, 0.18, 0.24, C.ink), d.e(e + look * 0.25 - 0.06, 3.91, 0.065, 0.085, '#fff')]),
    d.e(-0.74 + look * 0.2, 3.32, 0.22, 0.14, C.blush), d.e(0.74 + look * 0.2, 3.32, 0.22, 0.14, C.blush),
    d.p([[-0.3 + look * 0.3, 3.5], [0.3 + look * 0.3, 3.5], [look * 0.45, 3.08]], C.beak, { stroke: C.beak, strokeWidth: 0.12 * s, strokeLinejoin: 'round' }),
    scarf ? [d.b([[0.3, 2.75], [0.85, 2.72], [1.02, 1.6], [0.5, 1.55]], scarf), d.b([[-1.1, 2.95], [0, 2.68], [1.1, 2.95], [1.05, 2.5], [0, 2.25], [-1.05, 2.5]], scarf), d.c([[0.52, 1.72], [0.98, 1.76]], '#fff', 0.1)] : '',
    hat ? [d.b([[-1.08, 4.35], [-0.85, 5.1], [0, 5.5], [0.85, 5.1], [1.08, 4.35]], hat), d.c([[-1.02, 4.4], [0, 4.62], [1.02, 4.4]], '#fff', 0.36), d.e(0, 5.6, 0.34, 0.34, '#fff')] : '',
  ];
}

const fish = (k, x, y, s, up = -1, color = C.coral, dir = 1) => {
  const d = pen(k, x, y, s, up);
  return [
    d.b([[-0.75 * dir, 0], [-1.5 * dir, 0.6], [-1.3 * dir, 0], [-1.5 * dir, -0.6]], color),
    d.e(0, 0, 1.05, 0.58, color), d.e(0.05 * dir, -0.2, 0.75, 0.26, '#fff', 0, { opacity: 0.45 }),
    d.c([[0.3 * dir, 0.38], [0.14 * dir, 0], [0.3 * dir, -0.38]], '#fff', 0.09, { opacity: 0.8 }),
    d.e(0.62 * dir, 0.12, 0.14, 0.15, '#fff'), d.e(0.66 * dir, 0.12, 0.075, 0.09, C.ink),
  ];
};

function snowman(k, x, y, s, up = -1) {
  const d = pen(k, x, y, s, up);
  return [
    d.c([[-1.1, 2.9], [-2.2, 3.7]], C.woodLo, 0.16), d.c([[1.1, 2.9], [2.2, 3.9]], C.woodLo, 0.16), d.c([[1.9, 3.6], [2.5, 3.5]], C.woodLo, 0.1), d.c([[-1.9, 3.5], [-2.5, 3.4]], C.woodLo, 0.1),
    d.e(0, 1.2, 1.7, 1.4, '#fff'), d.e(0.25, 0.75, 1.3, 0.8, C.shade), d.e(0, 1.35, 1.5, 1.18, '#fff'),
    d.e(0, 2.9, 1.25, 1.1, '#fff'), d.e(0.2, 2.6, 0.95, 0.7, C.shade, 0, { opacity: 0.7 }), d.e(-0.05, 3, 1.1, 0.95, '#fff'),
    d.e(0, 4.35, 0.98, 0.92, '#fff'), d.e(0.2, 4.15, 0.72, 0.6, C.shade, 0, { opacity: 0.6 }), d.e(-0.05, 4.42, 0.84, 0.78, '#fff'),
    [2.5, 3, 3.45].map((h) => d.e(0, h, 0.12, 0.12, C.ink)), [-0.34, 0.34].map((e) => d.e(e, 4.62, 0.13, 0.16, C.ink)),
    d.p([[0, 4.5], [0, 4.2], [1.15, 4.25]], C.beak, { stroke: C.beak, strokeWidth: 0.1 * s, strokeLinejoin: 'round' }),
    d.c([[-0.42, 4.05], [0, 3.86], [0.42, 4.05]], C.ink, 0.1),
    d.b([[-1, 3.86], [0, 3.62], [1, 3.86], [0.95, 3.46], [0, 3.26], [-0.95, 3.46]], C.coral), d.b([[0.3, 3.5], [0.8, 3.5], [0.95, 2.5], [0.45, 2.45]], C.coral),
    d.p([[-1.12, 5.05], [1.12, 5.05], [1.12, 5.22], [-1.12, 5.22]], C.navy, { stroke: C.navy, strokeWidth: 0.1 * s, strokeLinejoin: 'round' }), d.p([[-0.72, 5.2], [0.72, 5.2], [0.78, 6.3], [-0.78, 6.3]], C.navy), d.p([[-0.72, 5.2], [0.72, 5.2], [0.74, 5.5], [-0.74, 5.5]], C.coral),
  ];
}

/** A dome of snow blocks, 6 * s wide, its door at (x, y). */
function igloo(k, x, y, s, up = -1) {
  const d = pen(k, x, y, s, up);
  const at = (r, a) => [r * 3 * Math.cos(a), r * 3 * Math.sin(a) * 0.92];
  const arc = (r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => at(r, a0 + ((a1 - a0) * i) / n));
  return [
    d.p(arc(1, 0, Math.PI), '#fdfeff', { stroke: C.deep, strokeWidth: 0.1 * s }), d.p([...arc(1, 0, 1.2), ...arc(0.72, 1.2, 0)], C.shade),
    [0.95, 1.75, 2.35].map((h, i) => d.c([[-Math.sqrt(9 - (h / 0.92) ** 2) + 0.05, h], [0, h + 0.14], [Math.sqrt(9 - (h / 0.92) ** 2) - 0.05, h]], C.deep, 0.09)),
    [[-2.3, 0, 0.92], [2.3, 0, 0.92], [-1.9, 1.05, 1.7], [-0.7, 1.1, 1.85], [0.6, 1.1, 1.85], [1.8, 1.05, 1.7], [-1, 1.85, 2.38], [0.1, 1.9, 2.45], [1.1, 1.85, 2.35]].map(([a, h0, h1]) => d.c([[a, h0], [a * 0.95, h1]], C.deep, 0.09)),
    d.p([[-1.25, 0], ...Array.from({ length: 13 }, (_, i) => [-1.25 * Math.cos((i / 12) * Math.PI), 0.25 + 1.3 * Math.sin((i / 12) * Math.PI)]), [1.25, 0]], '#fff', { stroke: C.deep, strokeWidth: 0.1 * s }),
    d.p([[-0.82, 0], ...Array.from({ length: 13 }, (_, i) => [-0.82 * Math.cos((i / 12) * Math.PI), 0.2 + 0.9 * Math.sin((i / 12) * Math.PI)]), [0.82, 0]], C.ink),
    d.e(0, 0.28, 0.5, 0.26, C.sun, 0, { opacity: 0.35 }),
  ];
}

function seal(k, x, y, s, up = -1) {
  const d = pen(k, x, y, s, up);
  const [skin, lo] = ['#8fa3c1', '#7389ab'];
  return [
    d.b([[2.6, 0.5], [3.9, 1.3], [3.6, 0.5], [3.9, 0.05]], lo), d.b([[-0.9, 0.1], [2.4, 0.05], [3, 0.55], [1.4, 1.5], [0.7, 3], [-0.7, 3.2], [-1.3, 1.6]], skin),
    d.b([[-1, 0.3], [0.4, 0.25], [0.35, 2.3], [-0.7, 2.6], [-1.1, 1.4]], '#dbe4f0'), d.e(1, 0.35, 0.95, 0.28, lo, 18),
    d.e(-0.1, 3.7, 1.05, 1, skin), d.e(-0.42, 3.55, 0.42, 0.34, '#dbe4f0'), d.e(0.2, 3.55, 0.42, 0.34, '#dbe4f0'), d.e(-0.12, 3.85, 0.24, 0.17, C.ink),
    d.e(-0.58, 4.05, 0.15, 0.2, C.ink), d.e(0.4, 4.05, 0.15, 0.2, C.ink), d.e(-0.62, 4.12, 0.05, 0.07, '#fff'), d.e(0.36, 4.12, 0.05, 0.07, '#fff'),
    d.e(-0.12, 5.7, 1.05, 1.05, '#fff'), d.b([[-0.12, 6.75], [-1, 6.25], [-1.14, 5.5], [-0.7, 5.6]], C.coral), d.b([[-0.12, 6.75], [0.75, 6.25], [0.92, 5.5], [0.35, 5.6]], C.sun), d.b([[-0.7, 4.85], [0.5, 4.85], [0.1, 5.5], [-0.35, 5.5]], C.blue), d.e(-0.12, 6.6, 0.24, 0.14, C.sun),
  ];
}

const fir = (k, x, y, s, up = -1) => {
  const d = pen(k, x, y, s, up);
  return [
    d.e(0.3, 0, 1.5, 0.28, C.deep, 0, { opacity: 0.6 }), d.p([[-0.2, 0], [0.2, 0], [0.2, 0.7], [-0.2, 0.7]], C.woodLo),
    [[0.5, 1.35, 1.7], [1.5, 1.08, 1.5], [2.45, 0.75, 1.35]].map(([h, w, t], i) => [d.b([[-w, h], [0, h - 0.18], [w, h], [0.35 * w, h + t * 0.6], [0, h + t], [-0.35 * w, h + t * 0.6]], i % 2 ? C.fir : C.firLo), d.b([[-0.52 * w, h + t * 0.44], [-0.1 * w, h + t * 0.36], [0.3 * w, h + t * 0.5], [0.52 * w, h + t * 0.4], [0.2 * w, h + t * 0.78], [0, h + t], [-0.24 * w, h + t * 0.76]], '#fff')]),
  ];
};

/** A sledge with runners that curl up at the front; dir 1 goes to the right. */
const sledge = (k, x, y, s, up = -1, dir = 1) => {
  const d = pen(k, x, y, s, up);
  const m = (pts) => pts.map(([a, b]) => [a * dir, b]);
  return [d.c(m([[-2.3, 0.15], [1.7, 0.12], [2.5, 0.5], [2.35, 1.2], [1.9, 1.1]]), C.coral, 0.26), d.c(m([[-1.4, 0.2], [-1.4, 0.85]]), C.woodLo, 0.2), d.c(m([[1.1, 0.2], [1.1, 0.85]]), C.woodLo, 0.2), d.p(m([[-2.1, 0.8], [1.9, 0.8], [1.9, 1.12], [-2.1, 1.12]]), C.wood, { stroke: C.wood, strokeWidth: 0.12 * s, strokeLinejoin: 'round' })];
};

const flake = (k, x, y, r, a = {}) => k.g({ stroke: '#fff', strokeWidth: r * 0.16, strokeLinecap: 'round', ...a }, [0, 60, 120].map((t) => { const [c, s] = [Math.cos((t * Math.PI) / 180), Math.sin((t * Math.PI) / 180)]; return [k.line([[x - c * r, y - s * r], [x + c * r, y + s * r]]), [-1, 1].map((e) => k.line([[x + e * r * (0.6 * c - 0.26 * s * 1), y + e * r * (0.6 * s + 0.26 * c)], [x + e * 0.42 * r * c, y + e * 0.42 * r * s], [x + e * r * (0.6 * c + 0.26 * s), y + e * r * (0.6 * s - 0.26 * c)]]))]; }));

// ---- the playfield ----------------------------------------------------------

function paintPlayfield({ table, rules }) {
  const k = kit(table.length);
  const rand = rng(11);
  const defs = [
    k.lin('sky', [[0, C.sky], [0.5, '#c4e9fb'], [1, C.skyLo]]), k.rad('sun', [[0, '#fffbe0'], [0.55, C.sunHi], [1, C.sun]]), k.rad('halo', [[0, '#fff3b8', 0.95], [1, '#fff3b8', 0]]),
    k.lin('hillA', [[0, '#ffffff'], [1, C.near]]), k.lin('hillB', [[0, '#ffffff'], [1, C.deep]]), k.lin('field', [[0, '#ffffff'], [0.6, '#eaf4fc'], [1, C.shade]]),
    k.rad('ice', [[0, C.iceHi], [0.6, C.ice], [1, C.iceLo]]), k.lin('water', [[0, C.water], [1, C.waterLo]]), k.lin('trail', [[0, '#bfe0f5'], [1, '#dff0fb']]),
  ];
  const print = (x, y, a, s = 0.34) => k.g({ transform: `rotate(${-a} ${x} ${k.Y(y)})`, fill: '#8fbbe0' }, [k.ellipse(x, y, 0.62 * s, s), ...[-0.5, 0, 0.5].map((t) => k.ellipse(x + t * s * 1.1, y + s * 1.05, 0.2 * s, 0.42 * s, {}, -t * 40))]);
  const walk = (pts, n) => { // a trail of small feet
    const s = k.along(pts, n);
    return s.map(([x, y], i) => { const q = s[Math.min(n - 1, i + 1)]; const o = s[Math.max(0, i - 1)]; const a = Math.atan2(q[1] - o[1], q[0] - o[0]); const side = i % 2 ? 0.42 : -0.42; return print(x - Math.sin(a) * side, y + Math.cos(a) * side, (a * 180) / Math.PI - 90); });
  };
  const run = (x0, x1, y0, y1) => [k.ribbon([[(x0 + x1) / 2 - 0.3, y0], [(x0 + x1) / 2 + 0.4, (y0 + y1) / 2], [(x0 + x1) / 2, y1]], 5.6, 5, { fill: 'url(#trail)' }), [-1.3, 1.3].map((o) => k.curve([[(x0 + x1) / 2 + o - 0.3, y0], [(x0 + x1) / 2 + o + 0.4, (y0 + y1) / 2], [(x0 + x1) / 2 + o, y1]], { stroke: '#86b9e2', strokeWidth: 0.42 }))];
  const pond = [[14.4, 41], [16.6, 34], [21.5, 30.4], [27, 29.6], [33, 31], [37, 36], [37.6, 42], [35.4, 48.4], [30, 51.6], [23.4, 51.8], [17.4, 49]];
  const grow = (f) => pond.map(([x, y]) => [26 + (x - 26) * f, 41 + (y - 41) * f]);
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#sky)' }),
    // the sun comes up behind the hills
    k.circle(27, 88, 22, { fill: 'url(#halo)' }), k.rays(27, 88, 40, 18, { fill: '#fff6c8', opacity: 0.42 }, 5), k.circle(27, 88, 9.4, { fill: 'url(#sun)' }),
    [[7, 95, 1], [46, 91.5, 0.9], [45, 101.4, 0.7]].map(([x, y, s]) => k.g({ fill: '#fff' }, [[-2, 0, 1.3], [-0.6, 0.7, 1.7], [1.1, 0.5, 1.5], [2.3, 0, 1.1]].map(([a, b, r]) => k.circle(x + a * s, y + b * s, r * s)), k.rect(x - 2.6 * s, y - 1.1 * s, 5.4 * s, 1.5 * s, { rx: 0.7 * s }))),
    k.range(-2, 58, 74, [6, 15, 9, 14, 6, 9, 6, 13, 9, 16, 8, 12], { fill: C.far }), k.range(-2, 58, 72, [3, 9, 5, 9, 3, 7, 4, 9, 5, 10, 5, 8], { fill: '#bcd6f3' }),
    k.blob([[-6, 60], [-4, 78], [8, 86], [19, 80], [30, 72], [34, 60]], { fill: 'url(#hillA)' }), k.blob([[22, 56], [30, 74], [44, 80], [58, 78], [62, 56]], { fill: 'url(#hillB)' }),
    k.blob([[-8, 40], [-6, 66], [10, 71], [26, 67.5], [42, 70], [62, 66], [70, 30], [62, -20], [-8, -20], [-16, 30]], { fill: 'url(#field)' }),
    k.curve([[-2, 65.4], [10, 71], [26, 67.5], [42, 70], [58, 66.5]], { stroke: '#fff', strokeWidth: 0.7 }),
    // soft folds in the snow
    [[[6, 34], [14, 27], [20, 25]], [[48, 33], [40, 27], [33, 25]], [[15, 60], [19, 57], [23, 58.4]], [[29, 63], [33, 60.6], [35, 61]], [[2, 47], [6, 44], [12, 45]], [[41, 47], [46, 44.6], [51, 46]]].map((p) => k.ribbon(p, 0.3, 1.5, { fill: '#bcd9f0', opacity: 0.65 })),
    fir(k, 17.2, 73, 1.5, 1), fir(k, 33.4, 72.4, 1.25, 1), fir(k, 41.5, 72.5, 1.5, 1), fir(k, 49.2, 75.2, 1.35, 1), fir(k, 3.4, 76.5, 1.3, 1), fir(k, 16.6, 54.6, 1.35, 1), fir(k, 20.6, 56, 1, 1), fir(k, 32.6, 55.4, 1.15, 1),
    run(0, 6.6, 47, 72), run(45.4, 52, 47, 72),
    // open water at the foot, with floes in it
    k.blob([[-6, -8], [-6, 16.5], [5, 15.2], [12, 17.8], [19, 20], [26, 18.6], [33, 20], [40, 17.8], [48, 15.4], [62, 16.5], [62, -8]], { fill: '#8fc6ea' }), k.blob([[-6, -8], [-6, 15.4], [5, 14.2], [12, 16.8], [19, 18.8], [26, 17.4], [33, 18.8], [40, 16.8], [48, 14.4], [62, 15.4], [62, -8]], { fill: 'url(#water)' }),
    [[9, 9], [20, 13], [31, 5], [43, 10], [26, 15.2], [14, 3], [37, 13.4]].map(([x, y]) => k.curve([[x - 1.8, y], [x - 0.9, y + 0.4], [x, y], [x + 0.9, y + 0.4], [x + 1.8, y]], { stroke: '#8fd0f5', strokeWidth: 0.28, opacity: 0.9 })),
    fish(k, 21.4, 9.6, 1.3, 1, C.coral), fish(k, 30.6, 11.2, 1.1, 1, C.sun, -1), fish(k, 25.4, 4, 1.2, 1, '#7fe0c8'),
    // the pond, with a rim of snow, the marks of skates, and somebody looking up from below
    k.blob(grow(1.1), { fill: C.deep, opacity: 0.8 }), k.blob(grow(1.055), { fill: '#fff' }), k.blob(pond, { fill: 'url(#ice)' }),
    fish(k, 18.6, 38.4, 1.05, 1, '#3f9fd8'), fish(k, 34, 40.2, 0.95, 1, '#3f9fd8', -1), fish(k, 24.6, 47.6, 0.85, 1, '#3f9fd8', -1),
    [[[16, 43], [21, 48.6], [28, 48.6], [33, 45.6], [36, 40]], [[18, 34.6], [23, 32.6], [30, 33], [35, 37.6]], [[17, 46], [22, 44.5], [30, 50]]].map((p) => [k.curve(p, { stroke: '#fff', strokeWidth: 0.3, opacity: 0.85 }), k.curve(p.map(([x, y]) => [x + 0.4, y - 0.55]), { stroke: '#fff', strokeWidth: 0.16, opacity: 0.6 })]),
    k.poly([[19.6, 49], [21.6, 50.4], [16.6, 40.6], [15.6, 41.6]], { fill: '#fff', opacity: 0.35 }), k.poly([[22.4, 50.8], [23.2, 51], [17.2, 37.6], [16.9, 38.8]], { fill: '#fff', opacity: 0.35 }),
    // who has been here this morning
    walk([[8.2, 45.5], [11, 40], [10.4, 34.6], [15, 30], [18.4, 24.4]], 15), walk([[39.6, 47.4], [42.6, 42], [41.4, 36], [36.6, 29], [34, 23.6]], 16), walk([[18.4, 62.6], [22, 62], [30, 62.6], [33.8, 58.6]], 11),
    penguin(k, 19.6, 22.6, 0.86, 1, { chick: true, scarf: C.sun, wave: true, look: 1 }), penguin(k, 32.2, 22.6, 0.86, 1, { chick: true, scarf: C.coral, look: -1, happy: true }),
    Array.from({ length: 46 }, () => k.circle(rand() * 52, 20 + rand() * 82, 0.1 + rand() * 0.16, { fill: '#fff', opacity: 0.9 })),
    flake(k, 11.4, 44.4, 1.1), flake(k, 41.6, 40.4, 1.2, { stroke: '#a9d3f0' }), flake(k, 10.6, 41, 0.8, { stroke: '#a9d3f0' }), flake(k, 23.2, 63.8, 0.8, { stroke: '#a9d3f0' }),
    // the plunger lane is a ski lift
    k.rect(52, 0, 4, 85, { fill: '#5bb4ea' }), k.line([[54, 2], [54, 84]], { stroke: '#fff', strokeWidth: 0.2, strokeDasharray: '1 0.8' }),
  ];
  const front = [
    // outlanes: nothing to be sad about
    ...[['goGo', 'GO', 107], ['goFishing', 'FISHING', 55]].map(([id, str, mid]) => k.arcText(id, 26, 41, 9.55, str, { size: 1.45, mid, fill: '#ffffff', font: FONT, spacing: 0.3, stroke: '#1d5fa6', strokeWidth: 0.55, paintOrder: 'stroke' })),
    k.text(1.55, 33.8, 'OH!', { size: 0.95, fill: C.coral, font: FONT, rot: 90 }), k.text(50.45, 33.8, 'OH!', { size: 0.95, fill: C.coral, font: FONT, rot: 90 }),
  ];
  const plate = '#1d5fa6';
  return playfield({ table, rules, style: { ink: C.ink, accent: C.sun, accent2: C.coral, text: '#ffffff', plate, font: FONT }, defs, back, front, marks: { shotFish: { hide: true }, shotRunL: { size: 0.8 }, shotRunR: { size: 0.8 }, shotChicks: { size: 0.8 }, jackpot: { hide: false } } });
}

// ---- the backglass ------------------------------------------------------------

function paintBackglass() {
  const p = kit();
  const rand = rng(5);
  const tree = (x, y, s) => fir(p, x, y, s);
  return backglass([
    p.lin('sky', [[0, '#3aa6e8'], [0.45, '#a5def8'], [0.8, '#fff0c9'], [1, '#ffd7a8']]), p.rad('halo', [[0, '#fff6cf', 1], [0.35, '#ffeb9c', 0.75], [1, '#ffeb9c', 0]]), p.rad('sun', [[0, '#fffde8'], [0.6, C.sunHi], [1, C.sun]]),
    p.lin('hillA', [[0, '#ffffff'], [1, '#bcd9f2']]), p.lin('hillB', [[0, '#ffffff'], [1, '#d2e6f7']]), p.lin('ice', [[0, '#e6f9ff'], [1, '#6cc6ec']]), p.lin('gold', [[0, '#fff3b0'], [0.5, C.sun], [1, '#ff9f2e']]), p.lin('low', [[0, '#1d6fb8', 0], [0.35, '#1d6fb8', 0.95], [1, '#123f7a']]), p.blur('titleGlow', 9),
  ], [
    p.rect(0, 0, 1024, 660, { fill: 'url(#sky)' }),
    p.rays(512, 205, 760, 22, { fill: '#fffbe0', opacity: 0.32 }, 4), p.circle(512, 205, 250, { fill: 'url(#halo)' }), p.circle(512, 205, 92, { fill: 'url(#sun)' }),
    [[120, 60, 17], [905, 80, 19], [300, 145, 11], [735, 150, 12]].map(([x, y, s]) => p.cloud(x, y, s, { fill: '#fff', opacity: 0.94 })),
    p.range(-20, 1044, 330, [40, 120, 70, 150, 90, 60, 50, 70, 130, 80, 150, 60, 110], { fill: '#8fb9ea' }), p.range(-20, 1044, 330, [10, 70, 30, 95, 40, 30, 20, 40, 80, 40, 100, 30, 70], { fill: '#b4d1f3' }),
    p.blob([[-80, 420], [-60, 250], [90, 208], [260, 262], [430, 322], [480, 430]], { fill: 'url(#hillA)' }), p.blob([[560, 430], [640, 310], [800, 246], [960, 214], [1110, 260], [1100, 430]], { fill: 'url(#hillA)' }), p.blob([[-60, 660], [-60, 352], [200, 322], [512, 336], [820, 322], [1090, 350], [1090, 660]], { fill: 'url(#hillB)' }),
    tree(60, 262, 21), tree(148, 250, 15), tree(955, 262, 21), tree(872, 262, 15), tree(700, 312, 13), tree(338, 310, 12),
    p.curve([[60, 236], [180, 252], [300, 300], [360, 332]], { stroke: '#a9cbea', strokeWidth: 5 }), p.curve([[52, 246], [172, 262], [290, 310], [346, 340]], { stroke: '#a9cbea', strokeWidth: 5 }),
    p.ellipse(512, 372, 330, 44, { fill: '#a9cfec' }), p.ellipse(512, 368, 318, 40, { fill: 'url(#ice)' }), p.curve([[260, 372], [400, 352], [560, 384], [760, 362]], { stroke: '#fff', strokeWidth: 3, opacity: 0.9 }), p.curve([[320, 386], [470, 372], [640, 392]], { stroke: '#fff', strokeWidth: 2.4, opacity: 0.8 }),
    igloo(p, 838, 352, 34), penguin(p, 838, 352, 9.5, -1, { chick: true, scarf: C.sun, happy: true }), snowman(p, 700, 366, 21),
    p.g({ transform: 'rotate(17 215 262)' }, [sledge(p, 215, 280, 21), penguin(p, 235, 262, 18, -1, { chick: true, scarf: C.sun, hat: C.coral, wave: true, happy: true, sit: true }), penguin(p, 192, 262, 15, -1, { chick: true, scarf: C.coral, happy: true, sit: true })]),
    seal(p, 322, 372, 20),
    penguin(p, 460, 384, 38, -1, { scarf: C.coral, hat: C.sun, wave: false, happy: false, look: 0.6 }), penguin(p, 572, 384, 33, -1, { scarf: C.sun, wave: true, look: -0.6 }),
    penguin(p, 516, 394, 17, -1, { chick: true, scarf: C.coral, happy: true }), penguin(p, 640, 392, 15, -1, { chick: true, scarf: null, look: -1 }), penguin(p, 396, 394, 14, -1, { chick: true, scarf: null, look: 1 }),
    Array.from({ length: 70 }, () => p.circle(rand() * 1024, rand() * 380, 1.4 + rand() * 3, { fill: '#fff', opacity: 0.6 + rand() * 0.4 })),
    p.rect(0, 350, 1024, 310, { fill: 'url(#low)' }), [[90, 610, 15, C.coral, 1], [930, 600, 16, C.sun, -1], [520, 640, 12, '#7fe0c8', 1]].map(([x, y, s, c, dir]) => fish(p, x, y, s, -1, c, dir)),
    title(p, 'PENGUIN POND', 512, 74, 104, { fill: 'url(#gold)', stroke: '#17508f', font: FONT, glow: '#ffffff', spacing: 4 }),
    p.text(512, 142, 'A DAY ON THE ICE', { size: 25, fill: '#fff', font: FONT, spacing: 8, stroke: '#17508f', strokeWidth: 7, paintOrder: 'stroke' }),
  ]);
}

// ---- chapter pictures ----------------------------------------------------------

function chapters() {
  const p = kit();
  const defs = [p.lin('bg', [[0, '#4db4ee'], [1, '#d3f0fc']]), p.lin('dusk', [[0, '#ff9d7e'], [1, '#ffe3a0']]), p.lin('mint', [[0, '#5fd0c0'], [1, '#d9f6ec']]), p.lin('lila', [[0, '#8f7bea'], [1, '#e3d8ff']]), p.lin('sunny', [[0, '#ffbf3f'], [1, '#fff0b0']])];
  const page = (bg, ...body) => picture(defs, [p.rect(0, 0, 256, 256, { fill: `url(#${bg})` }), p.circle(128, 118, 96, { fill: '#fff', opacity: 0.25 }), p.blob([[-30, 280], [-20, 206], [70, 192], [180, 200], [280, 190], [290, 280]], { fill: '#fff' }), body, [[30, 40], [220, 54], [60, 88], [198, 24], [236, 128], [20, 140]].map(([x, y]) => p.circle(x, y, 4, { fill: '#fff' }))]);
  return {
    chicks: page('bg', penguin(p, 78, 222, 24, -1, { chick: true, scarf: C.coral, look: 0.8, happy: true }), penguin(p, 182, 222, 24, -1, { chick: true, scarf: C.sun, look: -0.8 }), fish(p, 130, 66, 34, -1, C.coral)),
    snowman: page('mint', snowman(p, 128, 226, 33)),
    race: page('dusk', p.poly([[0, 130], [256, 214], [256, 256], [0, 256]], { fill: '#fff' }), p.g({ transform: 'rotate(18 128 170)' }, [sledge(p, 128, 180, 34), penguin(p, 150, 150, 21, -1, { scarf: C.sun, hat: C.coral, wave: true, happy: true, sit: true }), penguin(p, 88, 150, 17, -1, { chick: true, scarf: C.coral, happy: true, sit: true })])),
    hide: page('lila', igloo(p, 128, 214, 37), penguin(p, 128, 214, 12, -1, { chick: true, scarf: C.sun }), penguin(p, 224, 222, 13, -1, { chick: true, scarf: C.coral, look: -1 })),
    party: page('sunny', p.rays(128, 118, 180, 16, { fill: '#fff', opacity: 0.35 }), penguin(p, 128, 226, 34, -1, { scarf: C.coral, hat: '#5cbcf2', wave: true, happy: true }), fish(p, 46, 84, 22, -1, C.coral), fish(p, 210, 66, 20, -1, '#4aa9e6', -1), fish(p, 42, 170, 17, -1, '#7a63d8'), fish(p, 216, 186, 17, -1, C.coral, -1)),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
