// Art for Long Shadows: a court of sandstone and glazed tile, laid out as a sundial. Above the obelisk it is day, below it the
// floor turns to night. The floor is bright, so that the shadows, which the game draws, stand out on it as what they are.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#2a160c', sand: '#d9b98a', sandLt: '#efd6a8', sandDk: '#a9824f', joint: '#8a6238', clay: '#c2562e', clayDk: '#7c3219', tile: '#2fb6b0', tileDk: '#136a70', tileLt: '#8ff0e4',
  gold: '#e8b23a', goldLt: '#ffe39a', dusk: '#1b2a5a', night: '#0d1433', moon: '#dfe8ff', cream: '#fff3dc', leaf: '#4f7a45', leafDk: '#2b4a33',
};
const FONT = '"Avenir Next", Avenir, "Segoe UI", "Trebuchet MS", sans-serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const on = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** A band between two circles, from angle a0 to a1. */
const band = (k, x, y, r0, r1, a0, a1, a) => {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 5));
  return k.poly([...range(n + 1, (i) => on(x, y, r1, a0 + ((a1 - a0) * i) / n)), ...range(n + 1, (i) => on(x, y, r0, a1 - ((a1 - a0) * i) / n))], a);
};
/** A glazed tile with an eight-pointed star. */
const starTile = (k, x, y, s, ground, star, heart) => [
  k.rect(x - s / 2, y - s / 2, s, s, { fill: ground }),
  k.star(x, y, s * 0.47, { fill: star }, 8, 0.72, 0),
  k.star(x, y, s * 0.25, { fill: heart }, 8, 0.72, 22.5),
  k.rect(x - s / 2, y - s / 2, s, s, { fill: 'none', stroke: C.ink, strokeWidth: s * 0.05, opacity: 0.55 }),
];
const cypress = (k, x, y, h, up, a = {}) => [
  k.blob([[x, y + up * h], [x + h * 0.11, y + up * h * 0.55], [x + h * 0.13, y + up * h * 0.25], [x + h * 0.05, y], [x - h * 0.05, y], [x - h * 0.13, y + up * h * 0.25], [x - h * 0.11, y + up * h * 0.55]], { fill: C.leafDk, ...a }),
  k.blob([[x, y + up * h], [x + h * 0.02, y + up * h * 0.5], [x - h * 0.02, y + up * h * 0.1], [x - h * 0.1, y + up * h * 0.3], [x - h * 0.08, y + up * h * 0.6]], { fill: C.leaf, opacity: 0.7, ...a }),
];

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(22);
  const g = T.shadows.find((d) => d.great);
  const stones = T.shadows.filter((d) => d.kind === 'stone');
  const blades = T.shadows.filter((d) => d.style === 'fin');
  const lantern = T.shadows.find((d) => d.kind === 'lantern');
  const tomb = T.toys.find((d) => d.id === 'pyramid');
  const wall = (id) => T.walls.find((w) => w.id === id).pts;
  const angle = (s) => (Math.atan2(s.y - g.y, s.x - g.x) * 180) / Math.PI;

  // the floor: courses of slabs, no two of one colour
  const slabs = [];
  for (let y = 0, row = 0; y < 108; row++) {
    const h = 3.6 + rnd() * 1.6;
    for (let x = -rnd() * 5; x < 56;) {
      const w = 4.5 + rnd() * 4;
      slabs.push(k.rect(x, y, w, h, { fill: ['#e6c590', '#c89a62', '#d9b27c', '#b98550'][Math.floor(rnd() * 4)], opacity: 0.2 + 0.3 * rnd() }));
      slabs.push(k.rect(x, y, w, h, { fill: 'none', stroke: C.joint, strokeWidth: 0.12, opacity: 0.5 }));
      x += w;
    }
    y += h;
  }
  const tiles = (x, y0, n, s) => range(n, (i) => starTile(k, x, y0 + i * s, s, i % 2 ? C.tile : C.cream, i % 2 ? C.cream : C.tile, i % 2 ? C.clay : C.gold));
  const names = ['', 'IX', 'XII', 'III'];
  const court = (id, side) => {
    const way = wall('way' + side);
    const roof = wall('roof' + side);
    const s2 = side === 'L' ? stones[1] : stones[3];
    return [way[0], way[1], roof[1], [s2.x, s2.y]];
  };
  const well = T.holes[0];

  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#floor)' }),
    slabs,
    // the morning falls in on one side and the evening on the other
    k.rect(0, 30, 56, 78, { fill: 'url(#glowR)' }), k.rect(0, 30, 56, 78, { fill: 'url(#glowL)' }),
    // the half below is night: it deepens towards the flippers
    k.rect(0, 0, 56, 46, { fill: 'url(#dusk)' }),
    k.stars(rnd, 60, [3, 2, 49, 26], { color: C.moon, max: 0.24 }),
    // tiles along the side walls
    tiles(1.3, 45.2, 12, 2.6), tiles(50.7, 45.2, 12, 2.6),
    // lines of the hours, out to the stones
    stones.map((s) => {
      const a = angle(s);
      const far = Math.hypot(s.x - g.x, s.y - g.y);
      return [
        k.wedge(g.x, g.y, far - 1, a - 14, a + 14, { fill: C.gold, opacity: 0.1 }),
        k.line([on(g.x, g.y, 14.6, a), on(g.x, g.y, far - 3.9, a)], { stroke: C.clayDk, strokeWidth: 0.34, opacity: 0.85 }),
        k.poly([on(s.x, s.y, 2.9, 45 + a), on(s.x, s.y, 2.9, 135 + a), on(s.x, s.y, 2.9, 225 + a), on(s.x, s.y, 2.9, 315 + a)], { fill: C.tileDk, stroke: C.gold, strokeWidth: 0.26 }),
      ];
    }),
    // the dial: a ring of numerals for the day, a ring of stars for the night
    band(k, g.x, g.y, 11.6, 14.4, 2, 178, { fill: C.tile }), band(k, g.x, g.y, 11.6, 14.4, 182, 358, { fill: C.dusk }),
    range(37, (i) => k.line([on(g.x, g.y, 11.6, 4 + i * 4.777), on(g.x, g.y, i % 3 ? 12.2 : 12.7, 4 + i * 4.777)], { stroke: C.cream, strokeWidth: 0.16, opacity: 0.9 })),
    range(11, (i) => k.star(...on(g.x, g.y, 13, 192 + i * 15.6), i % 2 ? 0.45 : 0.7, { fill: i % 2 ? C.moon : C.goldLt }, i % 2 ? 4 : 8, 0.4, 0)),
    [11.6, 14.4].map((r) => k.circle(g.x, g.y, r, { fill: 'none', stroke: C.gold, strokeWidth: 0.36 })),
    k.circle(g.x, g.y, 11.5, { fill: C.sandLt, opacity: 0.55 }), band(k, g.x, g.y, 7.6, 11.4, 182, 358, { fill: '#33407e', opacity: 0.62 }), k.circle(g.x, g.y, 7.6, { fill: 'none', stroke: C.clayDk, strokeWidth: 0.2 }),
    band(k, g.x, g.y, 2.4, 7.2, 0, 180, { fill: C.goldLt, opacity: 0.5 }),
    range(12, (i) => k.poly([on(g.x, g.y, 2.2, i * 30 - 13), on(g.x, g.y, 6.9, i * 30), on(g.x, g.y, 2.2, i * 30 + 13)], { fill: i <= 6 ? (i % 2 ? C.clay : C.gold) : i % 2 ? '#4a62b8' : '#a9bcf4', stroke: C.ink, strokeWidth: 0.12 })),
    k.circle(g.x, g.y, 2.5, { fill: C.cream, stroke: C.ink, strokeWidth: 0.16 }),
    // where the doors swing: a quarter of a circle for each blade
    blades.map((b) => [
      [[90, 166], [14, 90]].map(([a0, a1]) => [k.wedge(b.x, b.y, 7.6, a0, a1, { fill: C.dusk, opacity: 0.12 }), k.line(range(13, (i) => on(b.x, b.y, 7.6, a0 + ((a1 - a0) * i) / 12)), { stroke: C.dusk, strokeWidth: 0.2, strokeDasharray: '0.7 0.55', opacity: 0.75 })]),
      k.star(b.x, b.y, 2.1, { fill: C.tile, stroke: C.ink, strokeWidth: 0.12 }, 8, 0.72, 0),
    ]),
    // the two courts: water on the left, warm tiles and steps on the right
    k.poly(court('well', 'L'), { fill: C.tileDk }),
    range(4, (i) => k.circle(well.x, well.y, 3.9 + i * 0.95, { fill: 'none', stroke: C.tileLt, strokeWidth: 0.22, opacity: 0.55 - i * 0.11, clipPath: 'url(#wellCourt)' })),
    k.poly(court('stairs', 'R'), { fill: C.clay }),
    k.g({ clipPath: 'url(#stairCourt)' }, range(9, (i) => k.line([[35, 63 + i * 1.5], [46, 63 + i * 1.5]], { stroke: i % 2 ? C.clayDk : C.sandLt, strokeWidth: 0.4, opacity: 0.55 }))),
    // the court of the pyramid: squares within squares
    range(4, (i) => { const r = 10.4 - i * 1.25; return k.poly([[tomb.x - r, tomb.y], [tomb.x, tomb.y - r], [tomb.x + r, tomb.y], [tomb.x, tomb.y + r]], { fill: [C.clayDk, C.sandLt, C.tile, C.sand][i], stroke: C.ink, strokeWidth: 0.14, opacity: 0.92 }); }),
    range(4, (q) => range(5, (i) => { const r = 9.75; const t = (i + 0.5) / 5; const [a, b] = [on(tomb.x, tomb.y, r, q * 90), on(tomb.x, tomb.y, r, q * 90 + 90)]; return k.star(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.42, { fill: C.gold }, 4, 0.45, 0); })),
    // the garden along the lower edge, by moonlight
    [[9.6, 1.5, 9], [12.6, 0.6, 6.4], [42.4, 1.5, 9], [39.4, 0.6, 6.4], [6.6, 1, 6.5], [45.4, 1, 6.5]].map(([x, y, h]) => cypress(k, x, y, h, 1)),
    k.circle(26, 6.6, 2.7, { fill: C.moon }), k.circle(27.1, 7.2, 2.4, { fill: '#131c42' }),
    // pools of light round the lantern
    range(3, (i) => k.circle(lantern.x, lantern.y, 2.3 - i * 0.55, { fill: '#ffcf7a', opacity: 0.28 })),
  ];
  const plate = (x, y, str, size, rot = 0, color = C.cream, ground = C.ink) => { const w = str.length * size * 0.66 + size * 1.3; return [k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` }, k.rect(x - w / 2, y - size * 0.85, w, size * 1.7, { rx: size * 0.4, fill: ground, opacity: 0.82 })), k.text(x, y, str, { size, rot, fill: color, font: FONT, spacing: size * 0.08 })]; };
  const front = [
    stones.map((s, i) => { const a = angle(s); return i % 4 ? k.text(...on(g.x, g.y, 13.35, a), names[i], { size: 1.55, rot: a - 90, fill: C.cream, stroke: C.tileDk, strokeWidth: 0.3, paintOrder: 'stroke', font: FONT }) : ''; }),
    plate(14.9, 39.2, 'HOLD THE SUN', 0.72, 0, C.goldLt),
  ];
  const clip = (id, side) => `<clipPath id="${id}">${k.poly(court('', side), {})}</clipPath>`;
  return playfield({
    table: T, rules, back, front,
    defs: [
      k.lin('floor', [[0, '#e0b87c'], [0.5, '#cf9f66'], [1, '#a8764a']]),
      k.lin('dusk', [[0, '#1b2a5a', 0], [0.3, '#33346a', 0.55], [0.62, '#1b2a5a', 0.94], [1, '#0d1433', 1]]),
      k.lin('glowR', [[0, C.clay, 0], [0.6, C.clay, 0], [1, '#ff7a3a', 0.42]], { x1: 0, y1: 0, x2: 1, y2: 0 }), k.lin('glowL', [[0, '#d8402a', 0.4], [0.4, C.clay, 0], [1, C.clay, 0]], { x1: 0, y1: 0, x2: 1, y2: 0 }),
      clip('wellCourt', 'L'), clip('stairCourt', 'R'),
    ],
    style: { ink: C.ink, accent: C.gold, accent2: C.tile, text: C.cream, plate: '#3a1d10', font: FONT },
    marks: { shotSteps: { hide: true }, shotHours: { hide: true }, shotDrums: { hide: true }, shotTiles: { hide: true }, shotTilesR: { hide: true }, story: { size: 1.15 }, free: [[g.x, g.y, 11.6]] },
  });
}

// ---- pictures: y points down
const obelisk = (k, x, y, h, w, { lit = C.sandLt, dark = C.sandDk, tip = C.gold } = {}) => [
  k.poly([[x - w * 0.9, y], [x + w * 0.9, y], [x + w * 0.9, y - w * 0.3], [x - w * 0.9, y - w * 0.3]], { fill: dark, stroke: C.ink, strokeWidth: w * 0.05 }),
  k.poly([[x - w * 0.68, y - w * 0.3], [x + w * 0.68, y - w * 0.3], [x + w * 0.68, y - w * 0.55], [x - w * 0.68, y - w * 0.55]], { fill: C.tile, stroke: C.ink, strokeWidth: w * 0.05 }),
  k.poly([[x - w * 0.5, y - w * 0.55], [x - w * 0.3, y - h + w * 0.7], [x + w * 0.02, y - h + w * 0.72], [x + w * 0.08, y - w * 0.55]], { fill: lit }),
  k.poly([[x + w * 0.08, y - w * 0.55], [x + w * 0.02, y - h + w * 0.72], [x + w * 0.3, y - h + w * 0.7], [x + w * 0.5, y - w * 0.55]], { fill: dark }),
  k.poly([[x - w * 0.3, y - h + w * 0.7], [x, y - h], [x + w * 0.02, y - h + w * 0.72]], { fill: C.goldLt }),
  k.poly([[x + w * 0.02, y - h + w * 0.72], [x, y - h], [x + w * 0.3, y - h + w * 0.7]], { fill: tip }),
  k.line([[x - w * 0.5, y - w * 0.55], [x - w * 0.3, y - h + w * 0.7], [x, y - h], [x + w * 0.3, y - h + w * 0.7], [x + w * 0.5, y - w * 0.55]], { stroke: C.ink, strokeWidth: w * 0.06, strokeLinejoin: 'round' }),
];
const arch = (k, x, y, w, h, a) => k.poly([[x - w / 2, y], [x - w / 2, y - h + w / 2], ...range(9, (i) => [x - (w / 2) * Math.cos((i * Math.PI) / 8), y - h + w / 2 - (w / 2) * Math.sin((i * Math.PI) / 8)]), [x + w / 2, y]], a);

function paintBackglass() {
  const rnd = rng(5);
  const H = 300; // the foot of the wall
  const sun = [512, 226];
  const foot = [512, 338];
  return backglass([P.lin('sky', [[0, '#141d48'], [0.34, '#7a3a5a'], [0.52, '#e8683a'], [0.66, '#ffc46a']]), P.lin('ground', [[0, '#e0a860'], [0.35, '#b87444'], [1, '#5a2c1c']]), P.rad('halo', [[0, '#fff4c8', 1], [0.28, '#ffd070', 0.75], [1, '#ff8a3a', 0]]), P.lin('letters', [[0, '#fff3c4'], [0.5, '#ffcf66'], [1, '#e8862e']]), P.lin('castt', [[0, '#1a1f4a', 0.95], [1, '#1a1f4a', 0.5]]), P.blur('titleGlow', 8)], [
    P.rect(0, 0, 1024, 660, { fill: 'url(#sky)' }),
    P.stars(rnd, 90, [0, 0, 1024, 130], { color: '#fff3dc', min: 0.6, max: 1.9 }),
    P.rays(sun[0], sun[1], 640, 18, { fill: '#ffe2a0', opacity: 0.1 }, 4),
    P.circle(...sun, 210, { fill: 'url(#halo)' }), P.circle(...sun, 58, { fill: '#fff6d4' }),
    // hills, and the garden wall with its arches
    P.range(0, 1024, H, [60, 84, 70, 96, 58, 40, 30, 34, 60, 92, 74, 88, 62], { fill: '#8a3f4a' }),
    [[0, 372], [652, 1024]].map(([a, b]) => [
      P.rect(a, 196, b - a, 120, { fill: '#b8683c' }), P.rect(a, 188, b - a, 14, { fill: C.sandLt }), P.rect(a, 202, b - a, 9, { fill: C.tile }),
      range(4, (i) => { const x = a + ((i + 0.5) * (b - a)) / 4; return [arch(P, x, 316, 62, 92, { fill: C.sand }), arch(P, x, 316, 50, 84, { fill: 'url(#sky)' }), P.ellipse(x, 300, 24, 14, { fill: '#8a3f4a' })]; }),
    ]),
    [[420, 322, 104], [392, 326, 76], [604, 322, 104], [634, 326, 76]].map(([x, y, h]) => cypress(P, x, y, h, -1)),
    // the court
    P.rect(0, 314, 1024, 346, { fill: 'url(#ground)' }),
    range(22, (i) => P.line([[512 + (i - 10.5) * 30, 314], [512 + (i - 10.5) * 190, 660]], { stroke: C.clayDk, strokeWidth: 2, opacity: 0.4 })),
    [326, 344, 370, 408].map((y) => P.line([[0, y], [1024, y]], { stroke: C.clayDk, strokeWidth: 2, opacity: 0.4 })),
    // everything that stands here throws its shadow at whoever looks
    P.poly([[498, foot[1]], [526, foot[1]], [650, 660], [374, 660]], { fill: 'url(#castt)' }),
    [[120, 340, 300, -1], [904, 340, 300, 1], [250, 330, 180, -1], [774, 330, 180, 1]].map(([x, y, far, s]) => P.poly([[x - 9, y], [x + 9, y], [x + s * far * 0.9 + 40, 660], [x + s * far * 0.9 - 40, 660]], { fill: 'url(#castt)', opacity: 0.85 })),
    obelisk(P, 512, foot[1], 232, 46, { lit: '#c98a5a', dark: '#6a3a34' }),
    obelisk(P, 120, 344, 124, 30), obelisk(P, 904, 344, 124, 30), obelisk(P, 250, 332, 84, 20), obelisk(P, 774, 332, 84, 20),
    title(P, 'LONG SHADOWS', 512, 84, 104, { fill: 'url(#letters)', stroke: '#3a140e', font: FONT, glow: '#ff9a4a', spacing: 6 }),
  ]);
}

function chapters() {
  const frame = (sky, ground, ...body) => picture([P.lin('sky', sky), P.lin('ground', ground), P.rad('halo', [[0, '#fff4c8', 1], [0.3, '#ffd070', 0.7], [1, '#ff8a3a', 0]]), P.rad('lamp', [[0, '#fff0b8', 1], [0.35, '#ffb84a', 0.6], [1, '#ff8a2a', 0]])], [
    P.rect(0, 0, 256, 256, { fill: 'url(#sky)' }), ...body, P.rect(5, 5, 246, 246, { rx: 10, fill: 'none', stroke: C.gold, strokeWidth: 6 }),
  ]);
  const floor = (y) => P.rect(0, y, 256, 256 - y, { fill: 'url(#ground)' });
  const cast = (pts) => P.poly(pts, { fill: '#141a44', opacity: 0.9 });
  const sand = [[0, '#f0c98a'], [1, '#a8643a']];
  return {
    dawn: frame([[0, '#3a2a6a'], [0.6, '#ff7a4a'], [1, '#ffd58a']], sand,
      P.circle(206, 158, 96, { fill: 'url(#halo)' }), P.circle(206, 158, 32, { fill: '#fff6d4' }), floor(160),
      cast([[108, 196], [132, 200], [20, 246], [5, 224]]), obelisk(P, 124, 204, 158, 44),
      P.rect(20, 196, 34, 30, { fill: C.tile, stroke: C.ink, strokeWidth: 4 }), P.star(37, 211, 12, { fill: C.goldLt }, 8, 0.6)),
    noon: frame([[0, '#2f86c8'], [1, '#bfe8f0']], sand,
      P.rays(128, 52, 190, 16, { fill: '#fff0b0', opacity: 0.5 }), P.circle(128, 52, 34, { fill: '#fff6d4', stroke: C.gold, strokeWidth: 6 }), floor(168),
      cast([[110, 214], [146, 214], [140, 232], [116, 232]]), obelisk(P, 128, 218, 122, 40),
      [[46, 1], [210, -1]].map(([x]) => [arch(P, x, 214, 54, 84, { fill: C.clay, stroke: C.ink, strokeWidth: 4 }), arch(P, x, 214, 32, 66, { fill: C.cream })])),
    dusk: frame([[0, '#2a1a52'], [0.55, '#c2382e'], [1, '#ff9a4a']], [[0, '#d8864a'], [1, '#6a2c1c']],
      P.circle(44, 166, 88, { fill: 'url(#halo)' }), P.circle(44, 166, 30, { fill: '#ffe2a0' }), floor(170),
      cast([[140, 196], [196, 196], [251, 236], [251, 251], [190, 251]]),
      range(6, (i) => P.rect(66 + i * 12, 192 - i * 19, 128 - i * 24, 21, { fill: i === 3 ? C.tile : i % 2 ? C.sand : C.sandLt, stroke: C.ink, strokeWidth: 4 })), P.circle(130, 82, 15, { fill: C.gold, stroke: C.ink, strokeWidth: 4 })),
    night: frame([[0, '#060a20'], [1, '#22357a']], [[0, '#3a4a8a'], [1, '#121a40']],
      P.stars(rng(9), 34, [10, 10, 246, 120], { color: C.moon, min: 1, max: 3 }), P.circle(202, 52, 25, { fill: C.moon }), P.circle(213, 45, 22, { fill: '#0c1434' }), floor(164),
      P.circle(128, 142, 90, { fill: 'url(#lamp)' }),
      cast([[62, 198], [78, 204], [14, 251], [5, 251], [5, 232]]), cast([[178, 204], [194, 198], [251, 232], [251, 251], [242, 251]]),
      obelisk(P, 62, 206, 92, 28), obelisk(P, 194, 206, 92, 28),
      P.rect(123, 168, 10, 58, { fill: C.ink }), P.poly([[108, 166], [148, 166], [142, 122], [114, 122]], { fill: '#ffdf8a', stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' }), P.poly([[106, 122], [150, 122], [128, 98]], { fill: C.gold, stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' })),
    eclipse: frame([[0, '#050716'], [1, '#3a1c4a']], [[0, '#5a3a5a'], [1, '#150d22']],
      P.stars(rng(4), 30, [10, 10, 246, 150], { color: C.cream, min: 1, max: 2.6 }),
      P.circle(128, 96, 92, { fill: 'url(#halo)' }), P.rays(128, 96, 104, 20, { fill: '#fff0c0', opacity: 0.75 }, 0, 0.3), P.circle(128, 96, 54, { fill: '#fff6d4' }), P.circle(128, 96, 48, { fill: '#05060c' }), floor(190),
      obelisk(P, 52, 228, 84, 26, { lit: '#8a6a8a', dark: '#33233a' }), obelisk(P, 204, 228, 84, 26, { lit: '#8a6a8a', dark: '#33233a' }),
      [[96, 222], [128, 212], [160, 222]].map(([x, y]) => [P.circle(x, y, 13, { fill: '#c9d2e2', stroke: C.ink, strokeWidth: 3 }), P.circle(x - 4, y - 4, 4, { fill: '#fff' })])),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
