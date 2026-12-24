// Art for What's Under the Quilt?: a patchwork, sewn and stuffed, with pictures sewn on, and a bedroom at night behind it.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = { ink: '#1a1638', night: '#141a3c', navy: '#2b3873', plum: '#6b4590', rose: '#c2566f', coral: '#cf7a55', sun: '#dca847', mint: '#4f9c86', sky: '#4f86bd', cream: '#dcc69c', lilac: '#8f83bd', fur: '#a78be0', furDk: '#7a5fb8', pale: '#f3dfc0' };
const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
const K = kit(108);
const P = kit();
const n2 = (v) => Math.round(v * 100) / 100;
const put = (x, y, s, rot, ...body) => `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${s})">${body.flat(9).join('')}</g>`;
const CLOTH = [C.navy, C.rose, C.sky, C.sun, C.plum, C.mint, C.coral, C.lilac];

/** What is printed on a patch of cloth, in a square of size s from (0, 0); y down. */
const PRINTS = [
  (s, c) => Array.from({ length: 16 }, (_, i) => P.circle(((i % 4) + 0.5 + (i >> 2) % 2 * 0.25) * s / 4.2, ((i >> 2) + 0.5) * s / 4, s * 0.045, { fill: c })),
  (s, c) => Array.from({ length: 5 }, (_, i) => P.rect(((i + 0.3) * s) / 5, 0, s * 0.075, s, { fill: c })),
  (s, c) => [0, 1, 2, 3].map((i) => [P.rect(0, ((i + 0.25) * s) / 4, s, s / 8, { fill: c, opacity: 0.5 }), P.rect(((i + 0.25) * s) / 4, 0, s / 8, s, { fill: c, opacity: 0.5 })]),
  (s, c) => [[0.5, 0.5, 0.2], [0.16, 0.18, 0.09], [0.84, 0.2, 0.09], [0.18, 0.84, 0.09], [0.84, 0.82, 0.09]].map(([x, y, r]) => P.star(x * s, y * s, r * s, { fill: c })),
  (s, c) => [[0.27, 0.27], [0.75, 0.3], [0.3, 0.75], [0.74, 0.76]].map(([x, y]) => [Array.from({ length: 5 }, (_, i) => P.circle(x * s + 0.09 * s * Math.cos(i * 1.257), y * s + 0.09 * s * Math.sin(i * 1.257), s * 0.058, { fill: c })), P.circle(x * s, y * s, s * 0.05, { fill: C.sun })]),
  (s, c) => Array.from({ length: 4 }, (_, i) => P.line(Array.from({ length: 9 }, (_, j) => [(j * s) / 8, ((i + 0.5) * s) / 4 + (j % 2 ? 1 : -1) * s * 0.05]), { stroke: c, strokeWidth: s * 0.05 })),
];
/** One patch: cloth, its print, the light on the stuffing, the shade in the seam, and the stitches. */
function patch(x, y, s, i, j) {
  const k = (i * 3 + j * 5 + ((i * j) % 3)) % CLOTH.length;
  const print = PRINTS[(i * 2 + j * 3 + ((i + j) >> 1)) % PRINTS.length];
  return put(x, y, 1, 0, [
    P.rect(0, 0, s, s, { fill: CLOTH[k] }), P.g({ opacity: 0.5 }, print(s, [C.cream, C.pale, C.ink][(i + 2 * j) % 3])),
    P.rect(0, 0, s, s, { fill: 'url(#uqPuff)' }), P.rect(0, 0, s, s, { fill: 'none', stroke: C.ink, strokeWidth: 0.42, opacity: 0.7 }),
    P.rect(0.55, 0.55, s - 1.1, s - 1.1, { rx: 0.5, fill: 'none', stroke: C.pale, strokeWidth: 0.13, strokeDasharray: '0.5 0.34', opacity: 0.85 }),
  ]);
}
/** Something cut out of felt and sewn on, in units around (0, 0): the shadow, the felt and the stitches. */
const felt = (d, fill) => [
  P.el('path', { d, fill: C.ink, opacity: 0.45, transform: 'translate(0.16 0.3)' }), P.el('path', { d, fill }),
  P.el('path', { d, fill: 'none', stroke: C.pale, strokeWidth: 0.1, strokeDasharray: '0.36 0.24', transform: 'scale(0.88)' }),
];
const MOON = 'M0.9,-3 A3,3 0 1 0 0.9,3 A3.6,3.6 0 0 1 0.9,-3Z';
const SOCK = 'M-1,-2.4 H1 V0.4 Q2.9,0.8 2.8,2 Q2.6,2.8 0.6,2.6 Q-1,2.3 -1,0.8Z';
const HEART = 'M0,2 C-3.4,-0.4 -1.8,-2.9 0,-1.1 C1.8,-2.9 3.4,-0.4 0,2Z';

const defs = [
  P.blur('uqSoft', 0.5),
  P.rad('uqPuff', [[0, '#ffffff', 0.2], [0.5, '#ffffff', 0.03], [0.78, C.ink, 0.12], [1, C.ink, 0.62]], { cx: 0.42, cy: 0.38, r: 0.76 }),
  P.lin('uqSheet', [[0, '#7a77ae'], [0.5, '#66659e'], [1, '#4b4d86']]), P.lin('uqPillow', [[0, '#8c86bf'], [1, '#5f5c98']]),
  P.rad('uqPool', [[0, '#e9e2bd', 0.95], [0.45, '#d9cf9e', 0.55], [1, '#d9cf9e', 0]]), P.rad('uqWarm', [[0, '#ffcf7a', 0.5], [1, '#ffcf7a', 0]]),
  P.lin('uqNight', [[0, '#0d1233'], [0.6, '#1d2659'], [1, '#33305f']]), P.rad('uqMoonlight', [[0, '#dfe6ff', 0.5], [1, '#dfe6ff', 0]]), P.rad('uqCheek', [[0, '#f08aa8', 0.8], [1, '#f08aa8', 0]]),
  P.rad('uqFur', [[0, '#c3aaf2'], [0.6, C.fur], [1, C.furDk]], { cx: 0.4, cy: 0.3, r: 0.8 }), P.lin('uqWall', [[0, '#232c62'], [1, '#3a3266']]),
];

// ---- the playfield ------------------------------------------------------------------------------

function field(ctx) {
  const S = 7.4;
  const back = [];
  // the patchwork, from the sheet that is turned down over it to the pillows
  for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) back.push(patch(i * S - 0.2, K.Y(37.6 + (j + 1) * S), S, i, j));
  // pillows under the headboard
  back.push(K.rect(0, 87.2, 56, 21, { fill: 'url(#uqPillow)' }), Array.from({ length: 15 }, (_, i) => K.circle(i * 4, 87.2, 2.05, { fill: '#7f79b4', stroke: C.ink, strokeWidth: 0.12 })), K.line([[0, 88.6], [56, 88.6]], { stroke: C.pale, strokeWidth: 0.16, strokeDasharray: '0.6 0.4', opacity: 0.7 }));
  back.push(Array.from({ length: 70 }, (_, i) => [((i * 7.3) % 58) - 1, 90.4 + ((i * 4.7) % 16)]).map(([x, y], i) => (i % 4 ? K.circle(x, y, 0.24, { fill: C.pale, opacity: 0.4 }) : K.star(x, y, 0.75, { fill: C.sun, opacity: 0.6 }))));
  back.push(put(5.6, K.Y(94.4), 0.8, 20, felt(MOON, C.sun)), put(46.2, K.Y(95), 0.8, 14, felt('M-3,1.2 A1.3,1.3 0 0 1 -2.6,-1 A1.9,1.9 0 0 1 0.8,-1.6 A1.5,1.5 0 0 1 3,1.2Z', '#a49bd2')));
  // the sheet, with folds and a hem of scallops
  back.push(K.rect(0, 0, 56, 39, { fill: 'url(#uqSheet)' }), Array.from({ length: 15 }, (_, i) => K.circle(i * 4, 39, 2.05, { fill: '#7a77ae' })), Array.from({ length: 15 }, (_, i) => K.circle(i * 4, 39.4, 0.5, { fill: C.ink, opacity: 0.4 })));
  back.push(K.line([[0, 36.8], [56, 36.8]], { stroke: C.pale, strokeWidth: 0.2, strokeDasharray: '0.7 0.45', opacity: 0.8 }), K.line([[0, 36], [56, 36]], { stroke: C.rose, strokeWidth: 0.5 }));
  // broad pinstripes, soft folds, and what somebody has embroidered: clouds, a sleeping moon, stars on a thread
  back.push(Array.from({ length: 14 }, (_, i) => [K.rect(i * 4 + 0.6, 0, 1.1, 35.6, { fill: '#a79fd6', opacity: 0.2 }), K.rect(i * 4 + 2.6, 0, 0.16, 35.6, { fill: C.rose, opacity: 0.55 })]));
  const fold = (pts, w) => K.g({ filter: 'url(#uqSoft)' }, K.ribbon(pts, w, 0.6, { fill: C.ink, opacity: 0.34 }), K.ribbon(pts.map(([x, y]) => [x - 1.1, y + 0.4]), w * 0.8, 0.4, { fill: '#d9d2f5', opacity: 0.26 }));
  back.push(fold([[15, 36], [18, 26], [16.5, 15], [21, 0]], 3), fold([[38, 36], [34.5, 27], [36, 17], [31, 0]], 2.8), fold([[6, 16], [13, 8], [20, 0]], 2.6), fold([[47, 16], [40, 8], [33, 0]], 2.6));
  const sew = (x, y, s, rot, d, fill) => put(x, K.Y(y), s, rot, felt(d, fill));
  const CLOUD = 'M-3,1.2 A1.3,1.3 0 0 1 -2.6,-1 A1.9,1.9 0 0 1 0.8,-1.6 A1.5,1.5 0 0 1 3,1.2Z';
  back.push(sew(18.6, 28.6, 0.95, -4, CLOUD, '#a49bd2'), sew(33.6, 29.6, 0.85, 5, CLOUD, '#a49bd2'), sew(20.4, 20.6, 0.72, -14, MOON, C.sun), sew(32.4, 20.8, 0.62, 10, HEART, C.rose));
  back.push(K.curve([[10, 2.6], [18, 1.6], [26, 2.4], [34, 1.6], [42, 2.6]], { stroke: C.pale, strokeWidth: 0.12, strokeDasharray: '0.4 0.3', opacity: 0.8 }), [[23.4, 24.6], [29.6, 24.6], [23, 17.4], [29, 17.4], [26, 13.6], [12.4, 35], [39.6, 35]].map(([x, y]) => K.star(x, y, 0.72, { fill: C.sun, opacity: 0.85 })));
  back.push(K.circle(26, 65, 15, { fill: 'url(#uqWarm)' }), K.circle(10.2, 77.2, 7, { fill: 'url(#uqPool)' }));
  // sewn on: a moon above the pool, a sock by the socks, a heart where the Lump sleeps, and its paw prints on the way to the moon
  back.push(sew(5.4, 82.6, 0.85, -18, MOON, C.sun), sew(46.4, 41.6, 0.72, 12, SOCK, C.rose), sew(37.4, 50.6, 0.7, -10, HEART, C.rose), sew(48.2, 79, 0.85, 10, HEART, C.mint));
  for (const [i, [x, y, a]] of [[17.4, 60, 6], [19.6, 63.6, 0], [17.6, 67, -4], [19.4, 70.4, -8], [16.8, 73.6, -50], [14, 74.6, -65]].entries()) {
    back.push(put(x, K.Y(y), 0.62 - i * 0.02, a, P.ellipse(0, 0.3, 1, 0.8, { fill: C.pale, opacity: 0.75 }), [-0.95, -0.32, 0.32, 0.95].map((d) => P.circle(d, -0.75 + Math.abs(d) * 0.35, 0.34, { fill: C.pale, opacity: 0.75 }))));
  }
  const front = [
    K.text(18.6, 55.7, 'ASLEEP  ·  AWAKE', { size: 0.8, fill: C.pale, font: FONT, spacing: 0.1, stroke: C.night, strokeWidth: 0.4, paintOrder: 'stroke' }),
    K.text(12.6, 73.2, 'MOONLIGHT', { size: 0.8, fill: C.pale, font: FONT, stroke: C.night, strokeWidth: 0.35, paintOrder: 'stroke', rot: -28 }),
  ];
  return playfield({ ...ctx, defs, back, front, style: { ink: C.ink, accent: C.sun, accent2: C.lilac, text: '#f0dfb8', plate: C.night, font: FONT },
    marks: { shotMoon: { hide: true }, jackpot: { hide: true }, shotLight: { size: 0.62 } } });
}

// ---- sprites, in pixels around (0, 0), y down ---------------------------------------------------

/** The Lump's head, 200 wide; feelings: 'glad', 'sleep' or 'peek'. */
function lump(mood = 'glad') {
  const both = (f) => [f(-1), f(1)];
  const lid = mood === 'sleep';
  return [
    both((d) => [P.circle(d * 74, -58, 30, { fill: C.furDk }), P.circle(d * 74, -56, 18, { fill: '#e39ab2' })]),
    P.blob([[-100, 10], [-88, -48], [-40, -82], [40, -82], [88, -48], [100, 10], [78, 62], [0, 78], [-78, 62]], { fill: 'url(#uqFur)' }),
    P.ellipse(0, 32, 50, 34, { fill: C.pale }), both((d) => P.circle(d * 66, 24, 22, { fill: 'url(#uqCheek)' })),
    lid ? both((d) => P.curve([[d * 34 - 20, -14], [d * 34, -4], [d * 34 + 20, -14]], { stroke: C.ink, strokeWidth: 7 }))
      : both((d) => [P.ellipse(d * 34, -14, 24, 28, { fill: '#fffaf0' }), P.ellipse(d * 32, -10, 13, 16, { fill: C.ink }), P.circle(d * 32 + 5, -17, 5, { fill: '#fff' })]),
    P.ellipse(0, 14, 13, 9, { fill: '#d8617f' }), P.curve([[-22, 34], [-10, 46], [0, 34], [10, 46], [22, 34]], { stroke: C.ink, strokeWidth: 5 }),
    // the nightcap
    P.blob([[-62, -70], [-30, -112], [30, -128], [96, -104], [118, -50], [104, -46], [84, -84], [58, -72]], { fill: '#4f94c8' }), [[-28, -108, -16, -76], [16, -124, 26, -76], [66, -116, 58, -84]].map(([a, b, c, d]) => P.line([[a, b], [c, d]], { stroke: '#d9667e', strokeWidth: 13 })),
    P.rect(-72, -86, 142, 24, { rx: 12, fill: '#efe0bf' }), P.circle(112, -40, 17, { fill: '#efe0bf' }),
  ];
}
const paw = (x, y, s = 1, rot = 0) => put(x, y, s, rot, P.ellipse(0, 0, 32, 24, { fill: 'url(#uqFur)' }), [-18, 0, 18].map((d) => P.circle(d, 14, 9, { fill: C.pale })));
const lamb = (s = 1) => [[-34, 26], [-14, 30], [16, 30], [36, 26]].map(([x, y]) => P.rect(x - 5, y - 6, 10, 32, { rx: 4, fill: '#4a3b66' })).concat([[-30, 0, 24], [-8, -14, 27], [20, -10, 26], [36, 6, 21], [-34, 14, 20], [4, 14, 30]].map(([x, y, r]) => P.circle(x, y, r, { fill: '#efe0c4' })), [P.ellipse(52, -12, 19, 22, { fill: '#4a3b66' }), P.circle(48, -34, 12, { fill: '#efe0c4' }), P.circle(58, -16, 5, { fill: '#fff' }), P.circle(59, -16, 2.6, { fill: C.ink }), P.ellipse(34, -20, 13, 6, { fill: '#4a3b66' }, 20)]);
const crescent = (r, fill = '#f3dc9a') => P.el('path', { d: `M${r * 0.3},${-r} A${r},${r} 0 1 0 ${r * 0.3},${r} A${r * 1.2},${r * 1.2} 0 0 1 ${r * 0.3},${-r}Z`, fill });
/** A quilt that hangs over whatever is below its upper edge, given as points from left to right. */
function quilt(id, edge, bottom, s) {
  const [x0, x1] = [edge[0][0], edge[edge.length - 1][0]];
  const top = Math.min(...edge.map((p) => p[1]));
  const squares = [];
  for (let i = 0; i * s < x1 - x0; i++) for (let j = 0; j * s < bottom - top; j++) squares.push(put(x0 + i * s, top + j * s, s / 7.4, 0, patch(0, 0, 7.4, i, j)));
  return [`<clipPath id="${id}">${P.blob([...edge, [x1 + 60, bottom + 90], [x0 - 60, bottom + 90]], {})}</clipPath>`, P.g({ clipPath: `url(#${id})` }, squares), P.curve(edge, { stroke: C.pale, strokeWidth: s * 0.16 }), P.curve(edge, { stroke: C.rose, strokeWidth: s * 0.07, strokeDasharray: `${n2(s * 0.12)} ${n2(s * 0.12)}` })];
}

// ---- the backglass and the dreams ---------------------------------------------------------------

function glass() {
  const p = P;
  const thread = (x, y) => p.line([[x, 0], [x, y]], { stroke: '#d8d0ee', strokeWidth: 2 });
  return backglass([defs, '<filter id="titleGlow"><feGaussianBlur stdDeviation="10"/></filter>'], [
    p.rect(0, 0, 1024, 660, { fill: 'url(#uqWall)' }), Array.from({ length: 18 }, (_, i) => p.rect(i * 60, 0, 28, 660, { fill: '#fff', opacity: 0.025 })),
    p.stars(rng(5), 60, [0, 0, 1024, 360], { color: '#ffe3a0', min: 1, max: 4, twinkle: 0.7 }),
    // the window
    p.rect(826, 26, 170, 196, { rx: 10, fill: '#c9945c' }), p.rect(838, 38, 146, 172, { rx: 4, fill: 'url(#uqNight)' }), put(928, 106, 1, -20, crescent(42)), p.circle(916, 110, 100, { fill: 'url(#uqMoonlight)' }), p.rect(906, 38, 9, 172, { fill: '#c9945c' }), p.rect(838, 118, 146, 9, { fill: '#c9945c' }),
    // the mobile
    [[508, 66], [578, 34], [792, 58]].map(([x, y]) => thread(x, y)), p.star(508, 88, 24, { fill: '#ffcb5c' }), put(578, 62, 0.62, 0, lamb()), put(792, 84, 1, -20, crescent(26)),
    // the one who lives under the quilt
    put(690, 236, 1.34, 4, lump()),
    quilt('uqBig', [[-20, 372], [130, 356], [330, 368], [470, 330], [560, 306], [690, 318], [820, 300], [920, 334], [1044, 366]], 660, 74),
    paw(566, 312, 1.25, -8), paw(822, 306, 1.25, 8), p.circle(690, 330, 30, { fill: '#c9ced6' }), p.circle(681, 320, 10, { fill: '#fff', opacity: 0.85 }),
    title(p, "WHAT'S UNDER", 276, 92, 54, { fill: '#f0dfb8', stroke: C.ink, glow: '#6b4590', font: FONT, spacing: 2, tilt: 2 }),
    title(p, 'THE QUILT?', 286, 190, 76, { fill: '#ffcb5c', stroke: C.ink, glow: '#c2566f', font: FONT, spacing: 2, tilt: 3 }),
    put(130, 306, 0.86, 0, lamb()), put(280, 316, 0.6, 0, lamb()), put(396, 306, 0.46, 0, lamb()),
  ]);
}

const scene = (...body) => picture(defs, [P.rect(0, 0, 256, 256, { fill: 'url(#uqNight)' }), P.stars(rng(8), 24, [0, 0, 256, 130], { color: '#ffe3a0', min: 1, max: 3, twinkle: 0.6 }), body, P.rect(5, 5, 246, 246, { rx: 14, fill: 'none', stroke: C.pale, strokeWidth: 4, strokeDasharray: '12 8' })]);
const bed = (y, id) => quilt(id, [[-20, y], [70, y - 14], [150, y + 4], [276, y - 8]], 256, 46);
const big = (d, fill, x, y, s, rot) => put(x, y, s, rot, felt(d, fill));
const SCENES = {
  sock: () => scene(bed(196, 'q1'), big(SOCK, C.rose, 104, 100, 27, 8), [0, 1].map((i) => P.line([[78, 60 + i * 26], [130, 66 + i * 26]], { stroke: C.pale, strokeWidth: 10 })), P.circle(196, 158, 34, { fill: '#e8893c' }), P.circle(186, 146, 9, { fill: '#ffd9a0' })),
  sheep: () => scene(bed(210, 'q2'), P.line([[20, 172], [236, 172]], { stroke: '#b9824d', strokeWidth: 10 }), P.line([[60, 140], [60, 206]], { stroke: '#b9824d', strokeWidth: 10 }), P.line([[196, 140], [196, 206]], { stroke: '#b9824d', strokeWidth: 10 }), put(128, 104, 1.55, -10, lamb())),
  bubble: () => scene(bed(214, 'q3'), [[118, 116, 74], [206, 60, 24], [40, 54, 18]].map(([x, y, r]) => [P.circle(x, y, r, { fill: '#8fd4ff', opacity: 0.28 }), P.circle(x, y, r, { fill: 'none', stroke: '#f0a8d0', strokeWidth: r * 0.09 }), P.circle(x, y, r * 0.88, { fill: 'none', stroke: '#9ff0e0', strokeWidth: r * 0.06 }), P.ellipse(x - r * 0.4, y - r * 0.45, r * 0.24, r * 0.14, { fill: '#fff', opacity: 0.9 }, 40)])),
  closet: () => scene(P.rect(56, 34, 144, 190, { rx: 10, fill: '#c9743f' }), P.rect(72, 50, 112, 160, { fill: '#0b0f2a' }), P.poly([[72, 50], [30, 68], [30, 226], [72, 210]], { fill: '#e39a55' }), P.poly([[184, 50], [226, 68], [226, 226], [184, 210]], { fill: '#e39a55' }), [58, 44, 30, 16].map((r, i) => P.ellipse(128, 130, r * 0.8, r, { fill: 'none', stroke: ['#ff9a4d', '#ffcb5c', '#79aee6', '#fff'][i], strokeWidth: 5 })), P.circle(54, 150, 5, { fill: C.sun }), P.circle(202, 150, 5, { fill: C.sun })),
  hide: () => scene(put(128, 138, 0.94, 0, lump()), quilt('q5', [[-20, 176], [60, 150], [128, 144], [196, 150], [276, 178]], 256, 46), paw(62, 152, 0.85, -8), paw(194, 152, 0.85, 8)),
  fight: () => scene(P.rays(128, 128, 180, 12, { fill: C.rose, opacity: 0.4 }), put(120, 124, 1, -16, P.blob([[-86, -46], [0, -36], [86, -46], [76, 0], [86, 46], [0, 38], [-86, 46], [-76, 0]], { fill: '#e6dcf2', stroke: C.lilac, strokeWidth: 6 }), P.star(0, 0, 24, { fill: C.sun })), [[40, 52, 20], [214, 70, -30], [206, 204, 50], [54, 210, -20]].map(([x, y, r]) => put(x, y, 1, r, P.el('path', { d: 'M0,-28 Q17,-4 2,28 Q-16,0 0,-28Z', fill: '#fff4e0' }), P.line([[0, -22], [1, 32]], { stroke: C.lilac, strokeWidth: 2 })))),
};

export function paint(ctx) {
  const out = { 'art/playfield.svg': field(ctx), 'art/backglass.svg': glass() };
  for (const [id, draw] of Object.entries(SCENES)) out[`art/chapters/${id}.svg`] = draw();
  return out;
}
