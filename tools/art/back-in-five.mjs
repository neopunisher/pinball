// Art for Back in Five Minutes: a shop floor of violet and ink-blue chequers by lamplight, brass lines, bone-white dials that
// do not agree, long shadows, and the prints of a cat that went both ways.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#0d0b1f', night: '#15113a', plum: '#261b52', plum2: '#2e2260', blue: '#1b2a66', violet: '#7b5cff', lilac: '#b9a8ff', brass: '#d8a94e', gold: '#ffd98a',
  brassDk: '#7a5a22', bone: '#efe6cf', rose: '#ff9ad0', mint: '#8fe9d2', amber: '#ffb347', ghost: '#9fe8ff', red: '#a5142c', sun: '#ffd76a', wood: '#4a2c30', fur: '#1c1733',
};
const FONT = '"Didot", "Bodoni MT", "Playfair Display", Georgia, serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** A point r from x, y at `deg` on a clock: 0 is twelve, clockwise. up: +1 where y points up the page (the playfield), -1 in a picture. */
const hour = (x, y, r, deg, up) => [x + r * Math.sin(rad(deg)), y + up * r * Math.cos(rad(deg))];
/** Places (a, b) of a figure that lies at x, y, turned `deg` against the clock as seen on the page. */
const turn = (x, y, deg, up) => (a, b) => [x + a * Math.cos(rad(deg)) - b * Math.sin(rad(deg)), y + up * (a * Math.sin(rad(deg)) + b * Math.cos(rad(deg)))];

/** A clock face. time: where its long and its short hand point, in degrees from twelve. */
const dial = (k, up, x, y, r, { face = C.bone, rim = C.brass, time = [60, 300], marks = 12, opacity = 1, names } = {}) => k.g({ opacity },
  k.circle(x, y, r, { fill: rim, stroke: C.ink, strokeWidth: r * 0.05 }), k.circle(x, y, r * 0.85, { fill: face }),
  range(marks, (i) => k.line([hour(x, y, r * (names ? 0.72 : 0.62), (i * 360) / marks, up), hour(x, y, r * 0.8, (i * 360) / marks, up)], { stroke: C.ink, strokeWidth: r * 0.05 })),
  names && names.map((n, i) => k.text(...hour(x, y, r * 0.54, (i * 360) / names.length, up), n, { size: r * 0.3, fill: C.ink, font: FONT })),
  k.line([[x, y], hour(x, y, r * 0.68, time[0], up)], { stroke: C.ink, strokeWidth: r * 0.07, strokeLinecap: 'round' }),
  k.line([[x, y], hour(x, y, r * 0.42, time[1], up)], { stroke: C.red, strokeWidth: r * 0.1, strokeLinecap: 'round' }),
  k.circle(x, y, r * 0.09, { fill: rim }));

/** A key: its bow at x, y, its bit `deg` round from there. About 4.5 s long. */
const key = (k, up, x, y, s, deg, color = C.brass, edge = C.ink) => {
  const at = turn(x, y, deg, up);
  const pt = (a, b) => at(a * s, b * s);
  return [
    k.line([pt(0.8, 0), pt(4.4, 0)], { stroke: edge, strokeWidth: 0.62 * s, strokeLinecap: 'round' }),
    k.poly([pt(3.2, 0), pt(3.2, -1), pt(3.6, -1), pt(3.6, -0.55), pt(3.9, -0.55), pt(3.9, -1.15), pt(4.35, -1.15), pt(4.35, 0)], { fill: color, stroke: edge, strokeWidth: 0.14 * s, strokeLinejoin: 'round' }),
    k.line([pt(0.8, 0), pt(4.4, 0)], { stroke: color, strokeWidth: 0.36 * s, strokeLinecap: 'round' }),
    k.circle(...pt(0, 0), 1.05 * s, { fill: color, stroke: edge, strokeWidth: 0.14 * s }), k.circle(...pt(0, 0), 0.5 * s, { fill: edge }),
  ];
};

/** The print of a paw, its toes towards `deg`. */
const paw = (k, up, x, y, s, deg, a) => {
  const at = turn(x, y, deg - 90, up);
  return k.g(a, k.ellipse(...at(0, 0), 0.5 * s, 0.42 * s, {}, deg - 90), [[-0.46, 0.56], [-0.16, 0.8], [0.16, 0.8], [0.46, 0.56]].map(([u, v]) => k.circle(...at(u * s, v * s), 0.19 * s)));
};
/** A row of them along a path, left and right in turn. */
const prints = (k, up, pts, n, s, a) => {
  const at = k.along(pts, n * 2);
  return range(n, (i) => {
    const [p, q] = [at[i * 2], at[i * 2 + 1]];
    const deg = (Math.atan2(up * (q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI;
    const side = turn(p[0], p[1], deg, up)(0, (i % 2 ? -1 : 1) * 0.45 * s);
    return paw(k, up, side[0], side[1], s, deg, a);
  });
};

/** Meanwhile, sitting: x, y is the floor under her, s her size (she is about 2.2 s tall). In a picture. */
const cat = (x, y, s, { fur = C.fur, edge = C.ink, eyes = [C.mint, C.amber], chest = C.bone } = {}) => [
  P.curve([[x + 0.5 * s, y - 0.12 * s], [x + 1.02 * s, y - 0.08 * s], [x + 1.16 * s, y - 0.5 * s], [x + 0.94 * s, y - 0.82 * s]], { stroke: edge, strokeWidth: 0.26 * s }),
  P.curve([[x + 0.5 * s, y - 0.12 * s], [x + 1.02 * s, y - 0.08 * s], [x + 1.16 * s, y - 0.5 * s], [x + 0.94 * s, y - 0.82 * s]], { stroke: fur, strokeWidth: 0.17 * s }),
  P.ellipse(x, y - 0.62 * s, 0.62 * s, 0.68 * s, { fill: fur, stroke: edge, strokeWidth: 0.05 * s }),
  [-1, 1].map((m) => P.poly([[x + m * 0.45 * s, y - 1.6 * s], [x + m * 0.38 * s, y - 2.2 * s], [x + m * 0.06 * s, y - 1.86 * s]], { fill: fur, stroke: edge, strokeWidth: 0.05 * s, strokeLinejoin: 'round' })),
  P.circle(x, y - 1.5 * s, 0.47 * s, { fill: fur, stroke: edge, strokeWidth: 0.05 * s }),
  chest && P.ellipse(x, y - 0.72 * s, 0.2 * s, 0.34 * s, { fill: chest, opacity: 0.9 }),
  [-1, 1].map((m, i) => [P.ellipse(x + m * 0.2 * s, y - 1.52 * s, 0.11 * s, 0.14 * s, { fill: eyes[i] }), P.ellipse(x + m * 0.2 * s, y - 1.52 * s, 0.03 * s, 0.12 * s, { fill: C.ink })]),
];

/** A steel ball in a picture. */
const ball = (x, y, r, fill = '#c9d2de', a = {}) => P.g(a, P.circle(x, y, r, { fill, stroke: C.ink, strokeWidth: r * 0.16 }), P.circle(x - r * 0.35, y - r * 0.38, r * 0.28, { fill: '#ffffff' }));

/** The card in the door. */
const card = (x, y, w, lines, tilt = -5, size = w * 0.2) => P.g({ transform: `rotate(${tilt} ${x} ${y})` },
  P.line([[x - w * 0.36, y - w * 0.3], [x, y - w * 0.62], [x + w * 0.36, y - w * 0.3]], { stroke: C.bone, strokeWidth: w * 0.02 }), P.circle(x, y - w * 0.62, w * 0.035, { fill: C.gold }),
  P.rect(x - w / 2, y - w * 0.32, w, w * 0.64, { rx: w * 0.05, fill: C.bone, stroke: C.ink, strokeWidth: w * 0.035 }),
  lines.map((str, i) => P.text(x, y + (i - (lines.length - 1) / 2) * size * 1.15, str, { size, fill: i ? C.red : C.ink, font: FONT })));

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const lamp = (id) => T.lamps.find((l) => l.id === id);
  const spring = T.clocks[0];
  const watch = T.echoes[0];
  const puss = T.toys.find((t) => t.id === 'cat');
  const stairs = T.ramps[0].path;
  const blot = (x, y, rx, ry, color, o, rot = 0) => k.ellipse(x, y, rx, ry, { fill: color, opacity: o, filter: 'url(#soft)' }, rot);
  // the floor: chequers on their corners
  const D = 5.6;
  const floor = [];
  for (let i = -1; i <= 11; i++) for (let j = -1; j <= 20; j++) floor.push(k.poly([[i * D - D / 2, j * D], [i * D, j * D + D / 2], [i * D + D / 2, j * D], [i * D, j * D - D / 2]], { fill: (i * 7 + j * 3) % 4 ? C.plum : C.plum2 }));
  // everything throws a long shadow down and to the left: the lamp hangs low in the back of the shop
  const shade = (x, y, r, len = 16) => k.ribbon([[x, y], [x - len * 0.5, y - len * 0.33], [x - len * 0.86, y - len * 0.56]], r * 2, r * 0.8, { fill: C.ink });
  const shadows = k.g({ opacity: 0.42 }, T.bumpers.map((b) => shade(b.x, b.y, b.r + 0.4)), shade(26.6, 63, 4.6, 19), shade(puss.x, puss.y, 1.9, 13), T.posts.filter((p) => p.y < 90).map((p) => shade(p.x, p.y, 0.7, 6)), shade(48.7, 62, 2.6, 9));
  // the treads of the stairs, under the glass of the ramp
  const treads = [];
  for (let i = 0; i < 5; i++) {
    const [a, b] = [stairs[i], stairs[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [tx, ty] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    for (let s = i ? 0 : 1.2; s < len; s += 1.5) {
      const [x, y] = [a[0] + tx * s, a[1] + ty * s];
      treads.push(k.line([[x - ty * 1.9, y + tx * 1.9], [x + ty * 1.9, y - tx * 1.9]], { stroke: C.bone, strokeWidth: 0.2, opacity: 0.5 }), k.line([[x - ty * 1.9 + tx * 0.5, y + tx * 1.9 + ty * 0.5], [x + ty * 1.9 + tx * 0.5, y - tx * 1.9 + ty * 0.5]], { stroke: C.ink, strokeWidth: 0.6, opacity: 0.5 }));
    }
  }
  const cobbles = [];
  for (let j = 0; j < 13; j++) for (let i = 0; i < 4; i++) cobbles.push(k.rect(45.9 + i * 1.55 + (j % 2) * 0.5, 54.4 + j * 1.45, 1.25, 1.1, { rx: 0.4, fill: '#2b2358', stroke: C.ink, strokeWidth: 0.12 }));
  const chapters = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'].map(lamp);
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.night }), floor,
    // the back room, where the clocks hang
    k.circle(26, 80, 28.4, { fill: 'url(#room)' }), k.circle(26, 80, 28.4, { fill: 'none', stroke: C.brass, strokeWidth: 0.2, opacity: 0.5 }),
    blot(24.7, 81, 15, 10, '#3f52d8', 0.34), blot(26.6, 58, 13, 9, C.amber, 0.17), blot(watch.x, watch.y, 5, 6, C.ghost, 0.22), blot(8.6, 41, 6, 6, C.mint, 0.12), blot(26, 28, 15, 12, C.violet, 0.16),
    // the pavement round the block, and the cobbles of the alley
    k.rect(0.6, 49, 6, 30, { fill: '#221a4c', opacity: 0.9 }), range(9, (i) => k.line([[0.6, 50 + i * 3.5], [6.6, 50 + i * 3.5]], { stroke: C.ink, strokeWidth: 0.2 })), k.line([[6.6, 49], [6.6, 79]], { stroke: C.brass, strokeWidth: 0.14, opacity: 0.6 }),
    k.rect(45.5, 53.6, 6.5, 19.6, { fill: C.ink, opacity: 0.55 }), cobbles,
    treads, shadows,
    // the counter
    k.poly([[21.1, 56.6], [21.7, 66.1], [26.6, 72], [31.5, 66.1], [32.1, 56.6]], { fill: C.wood, stroke: C.brass, strokeWidth: 0.25, strokeLinejoin: 'round' }),
    range(5, (i) => k.line([[22.4 + i * 2.1, 57], [22.6 + i * 2.1, 65 + (2 - Math.abs(i - 2)) * 2.4]], { stroke: C.ink, strokeWidth: 0.14, opacity: 0.45 })),
    // clocks on the wall, each sure of another time
    [[6.4, 87.5, 2.3, 40, 200], [39.4, 85.6, 1.9, 250, 20], [10.2, 98.4, 1.7, 130, 300], [38.4, 70.6, 1.9, 320, 110], [45.2, 98.6, 1.6, 180, 60]].map(([x, y, r, a, b]) => dial(k, 1, x, y, r, { time: [a, b], opacity: 0.9 })),
    // the three that the ball strikes: long hands from under each of them
    T.bumpers.map((b, i) => [k.line([[b.x, b.y], hour(b.x, b.y, 7.2, [305, 75, 190][i], 1)], { stroke: C.gold, strokeWidth: 0.3, opacity: 0.7, strokeLinecap: 'round' }), range(12, (n) => k.line([hour(b.x, b.y, b.r + 1.5, n * 30, 1), hour(b.x, b.y, b.r + 2.5, n * 30, 1)], { stroke: C.bone, strokeWidth: 0.22, opacity: 0.8 }))]),
    // the five minutes round the mainspring
    k.circle(spring.x, spring.y, 12.6, { fill: C.ink, opacity: 0.45 }), k.circle(spring.x, spring.y, 12.6, { fill: 'none', stroke: C.brass, strokeWidth: 0.16, strokeDasharray: '1.4 0.7', opacity: 0.7 }),
    range(100, (i) => { const deg = i * 3.6; return (deg > 215 && deg < 325) || (deg > 174 && deg < 194) ? '' : k.line([[spring.x + (i % 5 ? 9.2 : 8.8) * Math.cos(rad(deg)), spring.y + (i % 5 ? 9.2 : 8.8) * Math.sin(rad(deg))], [spring.x + 9.8 * Math.cos(rad(deg)), spring.y + 9.8 * Math.sin(rad(deg))]], { stroke: C.brass, strokeWidth: i % 5 ? 0.12 : 0.24 }); }),
    // a cat went this way, and came the other way
    prints(k, 1, [[35.4, 57], [33.4, 51], [33.8, 45.6], [37.6, 41.4], [43.6, 36.6]], 7, 1.05, { fill: C.bone, opacity: 0.6 }),
    prints(k, 1, [[31.8, 36.4], [35.6, 38.6], [40.4, 43.4], [41, 49.4], [39.9, 54.4]], 6, 1.05, { fill: C.ghost, opacity: 0.55 }),
    // a key that points at the hooks, and two tags on their strings
    key(k, 1, 20.6, 43.6, 0.9, 118, C.brass),
    k.rect(0, 0, 56, 108, { fill: 'url(#vig)' }),
  ];
  const label = (x, y, str, size, o = {}) => k.text(x, y, str, { size, fill: C.bone, font: FONT, stroke: C.ink, strokeWidth: size * 0.3, paintOrder: 'stroke', spacing: size * 0.08, ...o });
  const front = [
    label(27.4, 53.4, 'THE COUNTER', 1.05, { fill: C.rose }), label(19, 50.3, 'SPARE KEYS', 1, { fill: C.gold }),
    label(42.7, 63.6, 'PRICE TAGS', 0.95, { rot: 90, fill: C.lilac }), label(54, 66, 'THE ALLEY', 0.9, { rot: 90, fill: C.amber }),
    label(43.4, 78, 'LOST PROPERTY', 0.9, { rot: 90, fill: C.mint }), label(44.6, 46.6, 'THE WATCH', 0.85, { fill: C.ghost }),
    label(spring.x, spring.y + 4.55, 'MAINSPRING', 0.72, { fill: C.gold }),
    chapters.map((l, i) => l && label(spring.x + (l.x - spring.x) * 1.72, spring.y + (l.y - spring.y) * 1.72, String(i + 1), 1.7, { fill: C.gold })),
    label(26, 5.6, 'HALFPAST\u2019S', 2.3, { fill: C.gold }), label(26, 3, 'KEYS  \u2022  CLOCKS  \u2022  SUNDRIES', 0.9, { fill: C.bone }),
  ];
  const defs = [k.rad('room', [[0, '#24308a'], [0.7, '#161a52'], [1, C.night]]), k.rad('vig', [[0.55, C.ink, 0], [1, C.ink, 0.6]], { r: 0.75 }), k.blur('soft', 2.4)];
  return playfield({ table: T, rules, defs, back, front, style: { plate: C.ink, text: C.bone, accent: C.brass, accent2: C.lilac, ink: C.ink, font: FONT }, marks: {
    shotCounter: { hide: true }, shotKeys: { hide: true }, shotTags: { hide: true }, spin: { hide: true }, shotWatch: { hide: true },
    shotClocks: { size: 0.9 }, shotStairs: { size: 0.95 }, shotBlock: { size: 0.95 }, shotCat: { size: 0.95 }, free: [[puss.x, puss.y, 2.2]],
  } });
}

// ---- pictures: pixels, y down --------------------------------------------------------------------
const line = { stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' };

function paintBackglass() {
  const rnd = rng(8);
  const defs = [
    P.lin('bgSky', [[0, '#05041a'], [0.55, '#1b1650'], [1, '#3a2a78']]), P.rad('bgGlow', [[0, '#ffe2a6', 0.95], [0.45, C.amber, 0.35], [1, C.amber, 0]]),
    P.lin('pane', [[0, '#ffe2a0'], [1, '#e2893a']]), P.blur('titleGlow', 9), P.blur('haze', 20),
  ];
  const hung = [[304, 22], [326, 17], [348, 20]];
  // the display hides what lies below 300 or so: everything that matters is above it
  return backglass(defs, [
    P.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }), P.stars(rnd, 150, [0, 0, 1024, 300], { color: '#f3ecff', min: 0.7, max: 3 }),
    P.g({ filter: 'url(#haze)', opacity: 0.55 }, P.ellipse(520, 290, 420, 90, { fill: C.violet }), P.ellipse(112, 104, 110, 100, { fill: C.bone })),
    // the moon keeps time too, in its way
    dial(P, -1, 112, 104, 60, { face: '#f6f0dc', rim: '#cfc6ff', time: [330, 150], marks: 5 }),
    // the street, and the house
    P.poly([[0, 372], [1024, 372], [1024, 660], [0, 660]], { fill: '#0d0b1f' }),
    range(14, (i) => P.poly([[i * 160 - 420, 660], [i * 160 - 340, 660], [i * 84 - 20, 372], [i * 84 - 62, 372]], { fill: '#1c1640' })),
    P.rect(236, 124, 566, 252, { fill: '#17123a', ...line }), P.poly([[224, 124], [814, 124], [796, 106], [242, 106]], { fill: '#261b52', ...line }),
    P.rect(258, 131, 522, 42, { rx: 6, fill: '#0d0b1f', stroke: C.brass, strokeWidth: 4 }),
    P.text(519, 148, 'HALFPAST\u2019S', { size: 28, fill: C.gold, font: FONT, spacing: 7 }), P.text(519, 165, 'KEYS  \u2022  CLOCKS  \u2022  SUNDRIES', { size: 9, fill: C.bone, font: FONT, spacing: 3 }),
    // the window, lit, with nobody in
    P.circle(424, 250, 170, { fill: 'url(#bgGlow)', opacity: 0.6 }),
    P.rect(282, 182, 290, 120, { fill: 'url(#pane)', ...line }),
    P.line([[294, 193], [392, 193]], { stroke: C.brassDk, strokeWidth: 5 }), hung.map(([x, s]) => [P.line([[x, 193], [x, 204]], { stroke: C.ink, strokeWidth: 2 }), key(P, -1, x, 204 + s * 0.26, s * 0.26, -90, C.ink, C.ink)]),
    dial(P, -1, 484, 226, 27, { time: [60, 300] }), dial(P, -1, 538, 208, 17, { time: [200, 90] }), dial(P, -1, 532, 264, 23, { time: [330, 170] }),
    cat(410, 300, 38),
    P.line([[366, 182], [366, 302]], { stroke: C.ink, strokeWidth: 5, opacity: 0.3 }),
    // the door, and the card in it
    P.rect(612, 178, 136, 198, { fill: '#221848', ...line }), P.rect(628, 190, 104, 100, { fill: '#0a0818', stroke: C.brass, strokeWidth: 3 }),
    card(680, 248, 88, ['BACK IN', '5 MINUTES'], -5, 14), P.circle(736, 322, 7, { fill: C.gold, stroke: C.ink, strokeWidth: 2 }),
    // a lamp at the corner
    P.circle(940, 160, 120, { fill: 'url(#bgGlow)', opacity: 0.8 }), P.line([[940, 380], [940, 180]], { stroke: C.ink, strokeWidth: 12 }), P.line([[940, 380], [940, 180]], { stroke: '#3a2a78', strokeWidth: 5 }),
    P.poly([[920, 180], [960, 180], [968, 140], [912, 140]], { fill: '#ffe2a6', ...line, strokeWidth: 4 }), P.poly([[906, 140], [974, 140], [940, 116]], { fill: C.ink }),
    // and here she is again, at the same time, on the parcels by the door
    P.rect(812, 294, 84, 82, { fill: '#3a2a52', ...line, strokeWidth: 4 }), P.line([[854, 294], [854, 376]], { stroke: C.bone, strokeWidth: 3, opacity: 0.7 }), P.line([[812, 330], [896, 330]], { stroke: C.bone, strokeWidth: 3, opacity: 0.7 }),
    P.g({ opacity: 0.8 }, cat(850, 292, 36, { fur: '#35508a', edge: C.ghost, chest: null })),
    // the ball meets itself coming the other way
    P.curve([[58, 272], [106, 236], [162, 254], [206, 232]], { stroke: C.ghost, strokeWidth: 5, strokeDasharray: '2 12' }),
    ball(56, 278, 23), ball(206, 236, 21, '#6fd6f5', { opacity: 0.6 }),
    title(P, 'BACK IN', 512, 32, 40, { fill: C.bone, stroke: C.ink, font: FONT, glow: C.violet, spacing: 10 }),
    title(P, 'FIVE MINUTES', 512, 76, 42, { fill: C.gold, stroke: C.ink, font: FONT, glow: C.amber, spacing: 6 }),
  ]);
}

function chapters() {
  const frame = (bg, body, edge = C.brass) => picture([P.rad('bgGlow', [[0, '#ffe2a6', 0.95], [1, C.amber, 0]])], [P.rect(0, 0, 256, 256, { fill: bg }), body, P.rect(5, 5, 246, 246, { rx: 14, fill: 'none', stroke: edge, strokeWidth: 9 })]);
  return {
    // nobody home
    gone: frame('#17123a', [P.rect(54, 22, 148, 216, { fill: '#2e2260', ...line }), P.rect(72, 40, 112, 128, { fill: '#0a0818', stroke: C.brass, strokeWidth: 5 }), card(128, 116, 96, ['BACK IN', '5 MIN'], -6, 21), P.circle(180, 202, 10, { fill: C.gold, ...line, strokeWidth: 3 })], C.lilac),
    // the clocks disagree
    clocks: frame('#241a48', [dial(P, -1, 88, 96, 58, { time: [60, 300] }), dial(P, -1, 190, 70, 36, { time: [200, 90] }), dial(P, -1, 172, 184, 48, { time: [330, 170] })], C.amber),
    // the spare keys
    keys: frame('#1a1430', [P.line([[26, 46], [230, 46]], { stroke: C.ink, strokeWidth: 16 }), P.line([[26, 46], [230, 46]], { stroke: C.brassDk, strokeWidth: 9 }),
      [[68, 24, C.gold], [128, 30, C.brass], [190, 21, C.bone]].map(([x, s, color]) => [P.line([[x, 46], [x, 82]], { stroke: C.bone, strokeWidth: 3 }), key(P, -1, x, 82 + s, s, -90, color)])], C.gold),
    // the stopped watch
    stopped: frame('#10243a', [P.curve([[128, 40], [170, 16], [214, 34], [246, 12]], { stroke: C.brass, strokeWidth: 7, strokeDasharray: '3 9' }), P.circle(128, 40, 17, { fill: 'none', stroke: C.ink, strokeWidth: 13 }), P.circle(128, 40, 17, { fill: 'none', stroke: C.brass, strokeWidth: 7 }),
      P.rect(115, 52, 26, 22, { fill: C.brass, ...line, strokeWidth: 4 }), dial(P, -1, 128, 150, 84, { time: [150, 0] }),
      P.poly([[186, 196], [236, 206], [230, 238], [180, 228]], { fill: C.bone, ...line, strokeWidth: 4 }), P.circle(193, 208, 4, { fill: C.ink }), P.line([[193, 208], [160, 180]], { stroke: C.bone, strokeWidth: 3 })], C.ghost),
    // the glass minute
    glass: frame('#2a1838', [P.poly([[70, 52], [186, 52], [138, 128], [186, 204], [70, 204], [118, 128]], { fill: '#bfe9ff', opacity: 0.35, ...line }), P.poly([[92, 204], [164, 204], [134, 160], [122, 160]], { fill: C.sun }), P.line([[128, 128], [128, 162]], { stroke: C.sun, strokeWidth: 4, strokeDasharray: '5 5' }),
      P.rect(56, 34, 144, 20, { rx: 8, fill: C.brass, ...line }), P.rect(56, 202, 144, 20, { rx: 8, fill: C.brass, ...line }),
      P.circle(128, 88, 26, { fill: '#e6f7ff', opacity: 0.85, stroke: '#ffffff', strokeWidth: 4 }), P.circle(118, 78, 8, { fill: '#ffffff' })], C.rose),
    // opening time
    open: frame('#0d0b1f', [P.circle(128, 110, 150, { fill: 'url(#bgGlow)' }), P.poly([[86, 26], [176, 26], [176, 178], [86, 178]], { fill: '#ffe2a6', ...line }), P.poly([[176, 26], [222, 46], [222, 198], [176, 178]], { fill: '#2e2260', ...line }),
      card(131, 84, 72, ['OPEN'], 4, 21),
      ball(48, 218, 20, '#ffd76a', { opacity: 0.75 }), ball(98, 218, 20, '#ff9ad0', { opacity: 0.8 }), ball(148, 218, 20, '#9fe8ff', { opacity: 0.85 }), ball(202, 216, 24)], C.gold),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
