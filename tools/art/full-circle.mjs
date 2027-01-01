// Art for Full Circle: ink on paper. Cream paper with its fibres, mountains in three thin washes, one big brushed circle, reeds
// and ripples by the pond, a little gold leaf and indigo; vermilion only where something can be had. Most of it stays empty.
// The marks are pictures: there is no writing in them but the English on the labels.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = { paper: '#efe6d2', shade: '#dccfb2', fibre: '#c9b994', ink: '#15130f', grey: '#6d675b', red: '#d8402b', indigo: '#27335c', gold: '#c9a24a', cream: '#f6efdf', night: '#141b33' };
const FONT = 'Optima, Candara, "Gill Sans", "Trebuchet MS", sans-serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const on = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** A smooth line through points. */
const smooth = (pts, per = 8) => pts.slice(0, -1).flatMap((b, i) => {
  const [a, c, d] = [pts[Math.max(0, i - 1)], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
  return range(per, (j) => { const t = j / per; return [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)); });
}).concat([pts.at(-1)]);
const ring = (x, y, r, from, to, n = 60) => range(n + 1, (i) => on(x, y, r * (1 + 0.035 * Math.sin(i * 0.11)), from + ((to - from) * i) / n));

/**
 * One stroke of a brush along the points: a bundle of hairs, each with its own pressure, some of which lift off before the end.
 * w(t): how wide it is, t from 0 to 1. dry: from where on the brush begins to run dry.
 */
function brush(k, pts, w, { seed = 1, hairs = 15, color = C.ink, opacity = 0.9, dry = 0.55 } = {}) {
  const rnd = rng(seed);
  const wide = typeof w === 'function' ? w : () => w;
  const n = pts.length;
  const nn = pts.map((_, i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const out = [];
  for (let h = 0; h < hairs; h++) {
    const off = (2 * h) / (hairs - 1) - 1;
    const thick = 1.5 + rnd() * 0.9;
    let gap = rnd() < 0.25 ? 1 : 0;
    const end = Math.round(n * (1 - rnd() * 0.13 * (0.5 + Math.abs(off))));
    const from = Math.round(rnd() * n * 0.02);
    let run = [];
    const put = () => {
      if (run.length > 1) {
        const mid = run[run.length >> 1][2];
        out.push(k.line(run.map(([x, y]) => [x, y]), { stroke: color, strokeWidth: Math.round(((wide(mid) * thick) / hairs) * 100) / 100, strokeLinecap: 'round', strokeLinejoin: 'round' }));
      }
      run = [];
    };
    for (let i = from; i < end; i++) {
      const t = i / (n - 1);
      if (i % 5 === 0) gap = rnd() < Math.max(0.03, (t - dry) * 1.25) ? 1 : 0;
      if (gap) { put(); continue; }
      const o = (off * wide(t)) / 2;
      run.push([pts[i][0] + nn[i][0] * o, pts[i][1] + nn[i][1] * o, t]);
      if (i % 12 === 11) { const last = run.at(-1); put(); run = [last]; }
    }
    put();
  }
  return k.g({ opacity }, out);
}
/** A reed: a thin stroke that thins out to its tip. */
const reed = (k, x, y, h, lean, w, seed, color = C.ink, opacity = 0.75) => brush(k, smooth([[x, y], [x + lean * 0.2, y + h * 0.5], [x + lean, y + h]]), (t) => w * (1 - 0.85 * t), { seed, hairs: 5, color, opacity, dry: 0.9 });
/** A bamboo cane with its joints and a few leaves. up: +1 where y points up. */
const bamboo = (k, x, y, h, w, up, seed, opacity) => {
  const rnd = rng(seed);
  const n = Math.round(h / (w * 7));
  const leaf = (px, py, a, l) => { const [ex, ey] = [px + l * Math.cos(a), py + up * l * Math.sin(a)]; const [mx, my] = [(px + ex) / 2 - 0.11 * l * Math.sin(a), (py + ey) / 2 + up * 0.11 * l * Math.cos(a)]; const [qx, qy] = [(px + ex) / 2 + 0.07 * l * Math.sin(a), (py + ey) / 2 - up * 0.07 * l * Math.cos(a)]; return k.blob([[px, py], [mx, my], [ex, ey], [qx, qy]], { fill: C.ink }); };
  return k.g({ opacity }, range(n, (i) => {
    const [a, b] = [y + up * (i * h) / n, y + up * ((i + 0.93) * h) / n];
    return [
      brush(k, smooth([[x + i * w * 0.12, a], [x + (i + 0.5) * w * 0.12, (a + b) / 2], [x + (i + 1) * w * 0.12, b]], 10), (t) => w * (1 + 0.25 * Math.abs(2 * t - 1) ** 6), { seed: seed + i, hairs: 7, dry: 0.5 }),
      i > 1 && range(3, () => leaf(x + i * w * 0.12 + (rnd() - 0.5) * w, b, -0.5 - rnd() * 0.6 - (rnd() < 0.5 ? 1.3 : 0), w * (4 + rnd() * 3.5))),
    ];
  }));
};
/** A carp seen from above, its head towards angle a. */
const carp = (k, x, y, s, a, up, { body = C.cream, spot = C.red, line = C.ink } = {}) => {
  const at = (u, v) => [x + s * (u * Math.cos(rad(a)) - v * Math.sin(rad(a))), y + up * s * (u * Math.sin(rad(a)) + v * Math.cos(rad(a)))];
  const o = { stroke: line, strokeWidth: s * 0.1, strokeLinejoin: 'round' };
  return [
    k.blob([at(-1.5, 0), at(-2.6, 0.75), at(-2.2, 0.05), at(-2.6, -0.6)], { fill: spot, ...o }),
    k.blob([at(0.6, 0.6), at(0.1, 1.5), at(-0.1, 0.6)], { fill: body, ...o }), k.blob([at(0.6, -0.6), at(0.1, -1.5), at(-0.1, -0.6)], { fill: body, ...o }),
    k.blob([at(1.9, 0), at(1.1, 0.72), at(0, 0.66), at(-1.6, 0.14), at(-1.6, -0.14), at(0, -0.66), at(1.1, -0.72)], { fill: body, ...o }),
    k.blob([at(1.4, 0.3), at(0.8, 0.6), at(0.5, 0.1), at(0.9, -0.3)], { fill: spot }), k.blob([at(0, 0.5), at(-0.7, 0.3), at(-0.5, -0.3), at(0.1, -0.2)], { fill: spot }),
    k.circle(...at(1.45, 0.42), s * 0.1, { fill: line }), k.circle(...at(1.45, -0.42), s * 0.1, { fill: line }),
  ];
};
/** Ripples: thin arcs around a point. */
const ripples = (k, x, y, r, n, seed, color = C.indigo) => { const rnd = rng(seed); return range(n, (i) => { const a = rnd() * 360; return k.line(ring(x, y, r * (0.4 + (0.6 * (i + 1)) / n), a, a + 110 + rnd() * 110, 24), { stroke: color, strokeWidth: 0.16, strokeLinecap: 'round', opacity: 0.5 - 0.06 * i }); }); };
/** Mountains in a wash: darkest along their ridge, gone in the mist at their foot. */
const ridge = (k, x0, x1, y, hs, fill, opacity = 1) => k.range(x0, x1, y, smooth(hs.map((h, i) => [i, h]), 6).map(([, h]) => h), { fill, opacity });

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(5);
  const moon = T.inks.find((o) => o.id === 'moon');
  const wallOf = (id) => T.walls.find((w) => w.id === id).pts;
  const arcPts = (id) => wallOf(id).flatMap((p) => (Array.isArray(p) ? [p] : range(33, (i) => on(p.arc[0], p.arc[1], p.arc[2], p.arc[3] + ((p.arc[4] - p.arc[3]) * i) / 32))));
  const pond = arcPts('pondIn');
  const ch = T.lamps.filter((l) => l.group === 'story');
  const mid = { x: (ch[0].x + ch[4].x) / 2, y: T.lamps.find((l) => l.id === 'finale').y + 4.9 };
  const wash = (x, y, r, fill, o, s = 1) => k.ellipse(x, y, r, r * s, { fill, opacity: o });
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#paper)' }),
    // fibres in the paper
    range(170, () => { const [x, y, a, l] = [rnd() * 56, rnd() * 108, rnd() * 6.3, 0.5 + rnd() * 1.6]; return k.line([[x, y], [x + l * Math.cos(a), y + l * Math.sin(a)]], { stroke: rnd() < 0.5 ? C.fibre : '#fffaf0', strokeWidth: 0.07, opacity: 0.55 }); }),
    // three ridges behind the lanterns, and mist at their feet
    ridge(k, 0, 56, 80, [8, 13, 19, 14, 21, 26, 18, 22, 15, 19, 12], 'url(#far)'),
    ridge(k, 0, 56, 76, [13, 9, 15, 20, 12, 9, 16, 11, 17, 21, 15], 'url(#near)'),
    // gold leaf: a few torn flakes of it
    range(16, () => { const [x, y, r] = [3 + rnd() * 48, 88 + rnd() * 18, 0.15 + rnd() * 0.4]; return k.poly(range(5, (i) => on(x, y, r * (0.6 + rnd() * 0.7), i * 72)), { fill: C.gold, opacity: 0.8 }); }),
    // the pond: water inside the horseshoe and all the way round it
    k.poly([...pond], { fill: 'url(#water)' }),
    k.circle(11.8, 68, 11.5, { fill: C.indigo, opacity: 0.1 }),
    ripples(k, 11.8, 66.5, 5.6, 4, 3), ripples(k, 8, 60, 2.4, 2, 9), ripples(k, 15.6, 61, 2, 2, 4),
    carp(k, 9.4, 68, 0.72, 60, 1), carp(k, 14.6, 67.9, 0.66, 130, 1, { body: '#2c2a26', spot: C.gold }), carp(k, 11.9, 62, 0.6, 15, 1),
    // moonlight on the paper around the moon
    wash(moon.x, moon.y, 15, 'url(#moonlight)', 1),
    // the big circle that the story hangs on: one stroke, begun at the lower left
    brush(k, ring(mid.x, mid.y, 6.9, 235, -95, 90), (t) => 1.9 * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.25 * t), { seed: 21, hairs: 24, opacity: 0.85, dry: 0.45 }),
    // reeds on the bank, bamboo at the lower left
    [[3, 48.5, 4.5, 1.4], [3.8, 48, 6, 0.6], [4.6, 48.2, 3.6, 1.9]].map(([x, y, h, l], i) => reed(k, x + 3.4, y - 11, h, l, 0.5, i + 2)),
    bamboo(k, 47.4, 33.2, 8.4, 0.62, 1, 8, 0),
    // a branch with a few plum blossoms across the lower paper, far under the flippers' shots
    brush(k, smooth([[12.6, 32.5], [14.6, 31], [16, 27.4], [15.4, 23.4]]), (t) => 0.75 * (1 - 0.7 * t), { seed: 31, hairs: 7, opacity: 0.7 }),
    [[14, 30.3], [16.3, 28.8], [16.5, 25.3], [15.1, 22.8], [12.9, 33.3]].map(([x, y]) => [range(5, (i) => k.circle(...on(x, y, 0.42, 90 + i * 72), 0.34, { fill: C.red, opacity: 0.85 })), k.circle(x, y, 0.2, { fill: C.gold })]),
    // footprints of a crane, walking away to the right
    range(3, (i) => { const [x, y] = [34.2 + i * 1.5, 20.4 + i * 2.3 + (i % 2) * 0.5]; return [-38, 0, 38].map((a) => k.line([[x, y], on(x, y, 0.95, 62 + a)], { stroke: C.ink, strokeWidth: 0.2, strokeLinecap: 'round', opacity: 0.55 })); }),
    // the mountain's own little hill
    ridge(k, 38.4, 48, 41.2, [0, 1.6, 4.4, 7.4, 5, 2.6, 0], 'url(#near)', 0.9),
    wash(T.inks[0].x, T.inks[0].y, 5.2, C.ink, 0.07, 1.15),
  ];
  const hide = Object.fromEntries(['shotCarp', 'shotMoon', 'shotBridge', 'shotPond', 'shotPeak', 'spin', 'shotLamps', 'shotBlocksL', 'shotBlocksR', 'jackpot'].map((id) => [id, { hide: true }]));
  const say = (x, y, str, size = 0.95, rot = 0, fill = C.ink) => k.text(x, y, str, { size, rot, fill, font: FONT, spacing: size * 0.12, weight: 700 });
  return playfield({
    table: T, rules, back,
    front: [
      // lantern light on the paper, over the rings that every other table has round its bumpers
      T.bumpers.map((b) => k.circle(b.x, b.y, b.r + 4.4, { fill: 'url(#lit)' })),
      say(T.inks[0].x, T.inks[0].y - 4.2, 'INK', 1.05), say(36.2, 85.2, 'INK', 0.9),
      say(26, 30.6, 'GALLERY', 0.75), say(38.6, 29.5, 'RINGS', 0.8),
      say(18.3, 52.4, 'THE POND', 0.95, 94), say(45.6, 39.3, 'THE MOUNTAIN', 0.72), say(39.9, 51.5, 'MOON', 0.95, 70), say(48.5, 52.2, 'BRIDGE', 0.8, 82), say(12.6, 50.2, 'THE CARP', 0.95),
    ],
    defs: [
      k.lin('paper', [[0, '#e6dabf'], [0.3, '#f0e8d5'], [0.75, '#f3ecdc'], [1, '#e9dec6']]),
      k.lin('far', [[0, '#8f96ab', 0.75], [0.7, '#b9bac0', 0.3], [1, '#efe6d2', 0]]), k.lin('near', [[0, '#3c4152', 0.8], [0.6, '#8b8c90', 0.35], [1, '#efe6d2', 0]]),
      k.lin('water', [[0, '#3f5688', 0.55], [1, '#27335c', 0.3]]),
      k.rad('lit', [[0, '#ffdca0'], [0.45, '#fbe3b6'], [0.84, '#efe3cb'], [1, '#efe6d2', 0]]),
      k.rad('moonlight', [[0, '#ffffff', 0.9], [0.55, '#f2f3f4', 0.5], [1, '#efe6d2', 0]]),
    ],
    style: { ink: C.ink, accent: C.red, accent2: C.indigo, text: C.cream, plate: C.ink, font: FONT },
    marks: { ...hide, story: { hide: true }, free: [[mid.x, mid.y, 8.5]] }, // the brushed circle is the ring
  });
}

const paints = () => [
  P.rad('glow', [[0, '#ffe2a8', 0.95], [0.4, '#ffb85a', 0.45], [1, '#ff9a3a', 0]]), P.blur('titleGlow', 8), P.blur('soft', 3),
  P.lin('sheet', [[0, '#f4ecd9'], [1, '#e2d6ba']]), P.lin('washFar', [[0, '#7c86a6', 0.7], [1, '#7c86a6', 0]]), P.lin('washNear', [[0, '#2c3146', 0.9], [1, '#2c3146', 0]]), P.lin('pool', [[0, '#3f5688'], [1, '#1d2749']]),
];
/** A lantern of paper, r wide. */
const lamp = (x, y, r) => [
  P.circle(x, y, r * 2.3, { fill: 'url(#glow)' }), P.line([[x, y - r * 2.1], [x, y - r * 1.1]], { stroke: C.ink, strokeWidth: r * 0.06 }),
  P.ellipse(x, y, r, r * 1.12, { fill: '#ffdf9e', stroke: '#8a4a1a', strokeWidth: r * 0.04 }),
  range(7, (i) => { const v = -0.84 + i * 0.28; return P.ellipse(x, y + v * r * 1.1, r * Math.sqrt(1 - v * v), r * 0.09, { fill: 'none', stroke: '#c8792c', strokeWidth: r * 0.045, opacity: 0.75 }); }),
  P.rect(x - r * 0.45, y - r * 1.22, r * 0.9, r * 0.2, { rx: r * 0.05, fill: C.ink }), P.rect(x - r * 0.45, y + r * 1.02, r * 0.9, r * 0.2, { rx: r * 0.05, fill: C.ink }),
  P.line([[x, y + r * 1.2], [x, y + r * 1.75]], { stroke: C.red, strokeWidth: r * 0.1, strokeLinecap: 'round' }),
];
/** A crane in flight, s wide. */
const bird = (x, y, s, ink = C.ink) => P.g({ transform: `translate(${x} ${y}) scale(${s})` },
  brush(P, smooth([[-4, 2], [-34, -26], [-78, -30], [-112, -8]]), (t) => 24 * Math.sin(Math.PI * (0.16 + 0.8 * t)), { seed: 3, hairs: 17, color: '#fdfaf2', opacity: 1, dry: 0.95 }),
  brush(P, smooth([[4, 2], [30, -36], [70, -56], [110, -52]]), (t) => 24 * Math.sin(Math.PI * (0.16 + 0.8 * t)), { seed: 4, hairs: 17, color: '#fdfaf2', opacity: 1, dry: 0.95 }),
  brush(P, smooth([[-60, -32], [-88, -24], [-118, -2]]), (t) => 11 * (1 - 0.6 * t), { seed: 5, hairs: 7, color: ink }), brush(P, smooth([[62, -54], [88, -58], [120, -48]]), (t) => 11 * (1 - 0.6 * t), { seed: 6, hairs: 7, color: ink }),
  P.blob([[-30, 14], [0, -8], [34, 2], [4, 22]], { fill: '#fdfaf2', stroke: ink, strokeWidth: 2 }),
  brush(P, smooth([[28, 2], [52, 2], [66, -12], [86, -14]]), (t) => 8 * (1 - 0.45 * t), { seed: 7, hairs: 7, color: ink, dry: 0.95 }), P.circle(88, -17, 5, { fill: C.red }), P.poly([[92, -15], [112, -11], [91, -9]], { fill: ink }),
  P.line([[-28, 16], [-74, 30]], { stroke: ink, strokeWidth: 2.6 }), P.line([[-26, 19], [-72, 36]], { stroke: ink, strokeWidth: 2.6 }));

function paintBackglass() {
  const circle = ring(512, 205, 168, 118, -236, 120);
  return backglass(paints(), [
    P.rect(0, 0, 1024, 660, { fill: 'url(#sheet)' }),
    (() => { const rnd = rng(8); return range(140, () => { const [x, y, a, l] = [rnd() * 1024, rnd() * 660, rnd() * 6.3, 10 + rnd() * 26]; return P.line([[x, y], [x + l * Math.cos(a), y + l * Math.sin(a)]], { stroke: C.fibre, strokeWidth: 1.2, opacity: 0.5 }); }); })(),
    P.range(0, 1024, 470, smooth([120, 190, 250, 180, 150, 230, 170, 260, 210, 140].map((h, i) => [i, h]), 6).map(([, h]) => h), { fill: 'url(#washFar)' }),
    P.range(0, 1024, 560, smooth([240, 200, 150, 120, 90, 110, 140, 180, 240, 270].map((h, i) => [i, h]), 6).map(([, h]) => h), { fill: 'url(#washNear)' }),
    // the moon that the circle is drawn around
    P.circle(512, 205, 112, { fill: '#fffdf4' }), P.circle(512, 205, 112, { fill: 'none', stroke: C.gold, strokeWidth: 3, opacity: 0.8 }),
    brush(P, circle, (t) => 46 * (0.5 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.2)) - 0.3 * t), { seed: 12, hairs: 34, opacity: 0.94, dry: 0.5 }),
    // the brush that drew it is a ball
    P.circle(430, 352, 23, { fill: C.ink }), P.ellipse(422, 343, 7, 4.5, { fill: '#fff', opacity: 0.85 }, 30),
    bird(210, 196, 1.15), lamp(868, 150, 46), lamp(950, 236, 30),
    bamboo(P, 62, 470, 420, 12, -1, 4, 0.85), bamboo(P, 104, 470, 300, 8, -1, 14, 0.6),
    P.rect(772, 268, 58, 58, { rx: 5, fill: C.red }), P.circle(801, 297, 17, { fill: 'none', stroke: C.cream, strokeWidth: 5 }),
    P.rect(232, 36, 560, 0, {}),
    title(P, 'FULL CIRCLE', 512, 206, 104, { fill: C.cream, stroke: C.ink, font: FONT, spacing: 10 }),
    P.text(512, 282, 'THE BALL IS THE BRUSH', { size: 22, fill: C.red, font: FONT, spacing: 5 }),
  ]);
}

function chapters() {
  const sheet = (...body) => picture(paints(), [P.rect(0, 0, 256, 256, { fill: 'url(#sheet)' }), ...body, P.rect(4, 4, 248, 248, { fill: 'none', stroke: C.ink, strokeWidth: 7 })]);
  const loop = (x, y, r, w, seed, color = C.ink) => brush(P, ring(x, y, r, 120, -232, 80), (t) => w * (0.5 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.2)) - 0.3 * t), { seed, hairs: 22, color, dry: 0.5 });
  return {
    moon: sheet(P.rect(0, 0, 256, 256, { fill: C.night }), P.circle(128, 112, 60, { fill: '#fdf8e6' }), loop(128, 112, 88, 20, 3, '#e9dfc6'), range(4, (i) => P.line([[70 + i * 9, 214 + i * 9], [186 - i * 9, 214 + i * 9]], { stroke: '#fdf8e6', strokeWidth: 4, strokeLinecap: 'round', opacity: 0.8 - i * 0.15 }))),
    carp: sheet(P.rect(0, 0, 256, 256, { fill: 'url(#pool)' }), carp(P, 96, 92, 30, 50, -1), carp(P, 168, 166, 30, 215, -1, { spot: C.gold }), P.line(ring(128, 128, 104, 0, 300, 40), { stroke: '#cfdcff', strokeWidth: 4, opacity: 0.6 })),
    lanterns: sheet(P.rect(0, 0, 256, 256, { fill: '#2a1a14' }), lamp(82, 104, 38), lamp(182, 84, 34), lamp(140, 184, 32)),
    peak: sheet(P.circle(188, 70, 24, { fill: C.red }), P.range(0, 256, 240, smooth([40, 80, 150, 205, 140, 90, 110, 60].map((h, i) => [i, h]), 6).map(([, h]) => h), { fill: 'url(#washNear)' }), brush(P, smooth([[16, 190], [60, 130], [108, 36], [150, 108], [196, 140], [240, 186]]), (t) => 17 * (1 - 0.6 * t), { seed: 9, hairs: 15 }), range(3, (i) => P.ellipse(70 + i * 62, 196 + (i % 2) * 18, 66, 9, { fill: '#f4ecd9', opacity: 0.85 }))),
    crane: sheet(P.circle(128, 120, 92, { fill: C.red, opacity: 0.88 }), bird(124, 140, 0.98)),
    circle: sheet(P.circle(128, 128, 46, { fill: C.gold }), loop(128, 128, 88, 30, 17), P.circle(74, 208, 15, { fill: C.ink }), P.circle(212, 78, 15, { fill: C.ink }), P.circle(38, 92, 15, { fill: C.ink }), P.ellipse(69, 202, 4, 3, { fill: '#fff' }), P.ellipse(207, 72, 4, 3, { fill: '#fff' }), P.ellipse(33, 86, 4, 3, { fill: '#fff' })),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
