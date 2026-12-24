// Art for Night Train: a night landscape cut out of paper, every layer with its shadow on the one below.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#04100c', night: '#08201a', deep: '#0c3027', hill: '#124437', leaf: '#1b5a48', mist: '#3b8069', pale: '#8fbfa6', cream: '#f5ead0', paper: '#e6d3a8',
  brass: '#e0b04c', brassDk: '#8f6420', red: '#e0342b', redDk: '#8f1c1a', warm: '#ffcf6e',
};
const FONT = 'Georgia, serif';
const P = kit();
const n2 = (v) => Math.round(v * 100) / 100;
const put = (x, y, s, rot, ...body) => `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${s})">${body.flat(9).join('')}</g>`;
const path = (d, a) => P.el('path', { d, ...a });

/** A layer of paper: its shadow, the sheet, and the light on its upper edge. `draw(attributes)` makes the shape; `by` is how high it lies. */
const sheet = (draw, fill, by = 6, edge = C.cream) => [
  P.g({ transform: `translate(${n2(by * 0.45)} ${n2(by)})` }, draw({ fill: '#000', opacity: 0.2 })),
  P.g({ transform: `translate(${n2(by * 0.2)} ${n2(by * 0.45)})` }, draw({ fill: '#000', opacity: 0.32 })),
  draw({ fill, stroke: edge, strokeWidth: n2(by * 0.14), strokeOpacity: 0.32 }),
];

// ---- sprites, in pixels around (0, 0), y down --------------------------------------------------
/** The locomotive from the front, 210 wide, from -120 to 135. */
function engine() {
  const ring = (r, n, f) => Array.from({ length: n }, (_, i) => f(r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2)));
  const both = (f) => [f(-1), f(1)];
  return [
    sheet((a) => P.poly([[-20, -72], [-15, -112], [-24, -122], [24, -122], [15, -112], [20, -72]], a), '#1a2a25', 6),
    P.rect(-25, -126, 50, 8, { rx: 3, fill: C.brass }),
    both((d) => sheet((a) => P.rect(d * 88 - 24, 6, 48, 50, { rx: 8, ...a }), C.hill, 6)),
    sheet((a) => P.circle(0, -10, 76, a), C.leaf, 8),
    P.circle(0, -10, 73, { fill: 'none', stroke: C.brass, strokeWidth: 5 }),
    P.circle(0, -10, 62, { fill: '#13241e' }),
    ring(66.5, 24, (x, y) => P.circle(x, y - 10, 1.9, { fill: C.cream, opacity: 0.75 })),
    sheet((a) => P.circle(0, -10, 47, a), '#22392f', 5),
    P.circle(0, -10, 40, { fill: 'none', stroke: C.brass, strokeWidth: 2, opacity: 0.7 }),
    [-20, 12].map((y) => P.rect(-50, y - 6, 42, 7, { rx: 3, fill: C.brass })),
    P.line([[-14, -20], [14, 0]], { stroke: C.cream, strokeWidth: 5, strokeLinecap: 'round' }), P.line([[-14, 0], [14, -20]], { stroke: C.cream, strokeWidth: 5, strokeLinecap: 'round' }), P.circle(0, -10, 7, { fill: C.brass }),
    sheet((a) => P.rect(-104, 36, 208, 10, { rx: 3, ...a }), C.paper, 4),
    sheet((a) => P.rect(-98, 54, 196, 34, { rx: 5, ...a }), C.red, 7),
    ring(1, 1, () => ''), [-84, -34, 34, 84].map((x) => [62, 80].map((y) => P.circle(x, y, 2.4, { fill: C.brass }))),
    both((d) => [sheet((a) => P.circle(d * 60, 71, 19, a), '#1a2a25', 6), P.circle(d * 60, 71, 13, { fill: C.brass }), P.circle(d * 57, 68, 5, { fill: C.cream, opacity: 0.8 })]),
    P.rect(-6, 60, 12, 26, { rx: 4, fill: C.ink }), P.circle(0, 88, 9, { fill: 'none', stroke: C.ink, strokeWidth: 6 }),
    sheet((a) => P.poly([[-84, 92], [84, 92], [58, 134], [-58, 134]], a), '#1a2a25', 6),
    Array.from({ length: 9 }, (_, i) => P.line([[(i - 4) * 18, 95], [(i - 4) * 12.6, 131]], { stroke: C.brass, strokeWidth: 3.4 })),
    P.circle(0, -84, 40, { fill: 'url(#ntGlow)' }),
    sheet((a) => P.circle(0, -84, 19, a), C.brass, 5), P.circle(0, -84, 14, { fill: '#fff6d8' }),
    both((d) => [P.circle(d * 86, 44, 9, { fill: C.brass }), P.circle(d * 86, 44, 6, { fill: '#fff6d8' })]),
  ];
}
/** The thief: hat, mask, red scarf and a bag, running to the right; feet at (0, 0), 112 tall. */
function thief(ink = C.ink) {
  const limb = (pts, w = 10) => P.line(pts, { stroke: ink, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' });
  return [
    limb([[2, -44], [22, -28], [14, -4], [25, -2]], 11), limb([[-4, -44], [-14, -22], [-36, -16], [-40, -25]], 11),
    path('M-12,-82 C-30,-60 -30,-46 -34,-34 L16,-38 C20,-56 18,-72 12,-84Z', { fill: ink }),
    path('M-10,-84 C-34,-92 -44,-80 -64,-88 C-52,-74 -34,-74 -8,-74Z', { fill: C.red }),
    limb([[8, -76], [28, -62], [42, -74]], 9),
    limb([[-6, -76], [-24, -66], [-30, -84]], 9),
    P.blob([[-30, -84], [-22, -100], [-36, -122], [-62, -120], [-68, -98], [-50, -84]], { fill: C.brass, stroke: C.brassDk, strokeWidth: 3 }), P.star(-47, -104, 9, { fill: C.brassDk }),
    P.ellipse(8, -94, 11, 13, { fill: ink }), P.poly([[4, -98], [20, -98], [19, -92], [5, -92]], { fill: C.cream }), P.circle(14, -95, 1.8, { fill: ink }),
    P.ellipse(8, -104, 21, 4.5, { fill: ink }, 6), path('M-5,-105 C-5,-121 21,-123 21,-104Z', { fill: ink }), P.line([[-5, -107], [21, -105]], { stroke: C.red, strokeWidth: 4 }),
  ];
}
/** A wagon from the side, w wide and 70 high, wheels on y = 0. */
function wagon(w, { fill = C.leaf, windows = 4, name } = {}) {
  const step = (w - 24) / windows;
  return [
    [0.16, 0.3, 0.7, 0.84].map((f) => [P.circle(w * f, -8, 9, { fill: C.ink, stroke: C.brass, strokeWidth: 2.4 })]),
    P.rect(6, -20, w - 12, 7, { fill: C.ink }),
    sheet((a) => P.rect(0, -68, w, 50, { rx: 5, ...a }), fill, 5), sheet((a) => path(`M-5,-66 Q${w / 2},-88 ${w + 5},-66Z`, a), C.night, 4),
    name ? P.text(w / 2, -44, name, { size: 17, font: FONT, fill: C.brass, spacing: 2 })
      : Array.from({ length: windows }, (_, i) => P.rect(12 + i * step + step * 0.12, -58, step * 0.76, 21, { rx: 3, fill: C.warm })),
    P.line([[3, -28], [w - 3, -28]], { stroke: C.brass, strokeWidth: 2 }),
  ];
}
const pine = (x, y, h, a) => P.poly([[x, y - h], [x + h * 0.17, y - h * 0.62], [x + h * 0.09, y - h * 0.62], [x + h * 0.24, y - h * 0.3], [x + h * 0.12, y - h * 0.3], [x + h * 0.3, y], [x - h * 0.3, y], [x - h * 0.12, y - h * 0.3], [x - h * 0.24, y - h * 0.3], [x - h * 0.09, y - h * 0.62], [x - h * 0.17, y - h * 0.62]], a);
const puff = (x, y, s, a) => P.g(a, [[-1.9, 0.2, 1.1], [-0.7, -0.5, 1.5], [0.9, -0.4, 1.3], [2, 0.2, 1], [0.2, 0.4, 1.4]].map(([dx, dy, r]) => P.circle(x + dx * s, y + dy * s, r * s)));
const steam = (list, by = 6) => list.map(([x, y, s], i) => sheet((a) => puff(x, y, s, a), [C.mist, C.pale, C.paper, C.cream][Math.min(3, i % 4)], by));
const moon = (x, y, r) => [P.circle(x, y, r * 1.5, { fill: 'url(#ntMoon)' }), sheet((a) => P.circle(x, y, r, a), C.cream, r * 0.07), [[-0.3, -0.25, 0.2], [0.35, 0.1, 0.14], [-0.05, 0.42, 0.24], [0.3, -0.45, 0.09]].map(([dx, dy, s]) => P.circle(x + dx * r, y + dy * r, s * r, { fill: C.paper }))];
const defs = [
  P.el('radialGradient', { id: 'ntGlow' }, '<stop offset="0" stop-color="#fff2c4" stop-opacity="0.95"/><stop offset="0.45" stop-color="#ffd27a" stop-opacity="0.4"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>'),
  P.el('radialGradient', { id: 'ntMoon' }, '<stop offset="0.6" stop-color="#d9f0dc" stop-opacity="0.4"/><stop offset="1" stop-color="#d9f0dc" stop-opacity="0"/>'),
  P.el('linearGradient', { id: 'ntSky', x1: 0, y1: 0, x2: 0, y2: 1 }, `<stop offset="0" stop-color="${C.ink}"/><stop offset="0.6" stop-color="${C.deep}"/><stop offset="1" stop-color="${C.leaf}"/>`),
];

// ---- the playfield, in cm -----------------------------------------------------------------------
function field(ctx) {
  const k = kit(108);
  const rand = rng(1931);
  // the sprites above are in pixels with y down: 16 px to a cm keeps the numbers handy
  const at = (x, y, s, ...body) => put(x, k.Y(y), s, 0, ...body);
  const cut = (pts, fill, by = 0.55) => sheet((a) => k.poly(pts, a), fill, by);
  const hills = (y, amp, seed, fill, by) => {
    const r = rng(seed);
    const top = Array.from({ length: 15 }, (_, i) => [i * 4, y + (r() - 0.4) * amp * 2]);
    return sheet((a) => `<path d="${k.curve(top).match(/d="([^"]+)"/)[1]}L56,${k.Y(0)}L0,${k.Y(0)}Z"${Object.entries(a).map(([n, v]) => ` ${n.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${v}"`).join('')}/>`, fill, by);
  };
  const wood = (y, x0, x1, n, h, fill) => Array.from({ length: n }, (_, i) => { const x = x0 + ((i + rand() * 0.7) / n) * (x1 - x0); return sheet((a) => pine(x, k.Y(y - rand() * 1.5), h * (0.75 + rand() * 0.5), a), fill, 0.35); });
  // the line that comes towards the player: two rails and their sleepers, wider and wider
  const X = (y) => 22.7 + ((58 - y) / 54) * 3.3; // from the engine to the middle of the flippers
  const half = (y) => 2.5 + ((58 - y) / 50) * 7.4;
  const sleepers = [];
  for (let y = 57.5, d = 1.5; y > 4; y -= d, d *= 1.075) sleepers.push(cut([[X(y) - half(y) * 1.3, y], [X(y) + half(y) * 1.3, y], [X(y) + half(y - d * 0.5) * 1.3, y - d * 0.5], [X(y) - half(y - d * 0.5) * 1.3, y - d * 0.5]], '#4b3a1f', 0.3));
  const rail = (s) => [k.poly([[X(58) + s * half(58) - 0.16, 58], [X(58) + s * half(58) + 0.16, 58], [X(4) + s * half(4) + 0.55, 4], [X(4) + s * half(4) - 0.55, 4]], { fill: C.ink, transform: 'translate(0.3 0.4)', opacity: 0.5 }), k.poly([[X(58) + s * half(58) - 0.16, 58], [X(58) + s * half(58) + 0.16, 58], [X(4) + s * half(4) + 0.55, 4], [X(4) + s * half(4) - 0.55, 4]], { fill: C.paper }), k.line([[X(58) + s * half(58), 58], [X(4) + s * half(4) - 0.15, 4]], { stroke: '#fff', strokeWidth: 0.14, opacity: 0.8 })];
  // a town at the foot of the hills, a few windows still lit
  const town = (x0, x1, y, h) => { const out = []; for (let x = x0; x < x1 - 1;) { const w = 1.5 + rand() * 1.3; const tall = h * (0.6 + rand() * 0.6); out.push(cut([[x, y - 5], [x, y + tall], [x + w / 2, y + tall + 0.9], [x + w, y + tall], [x + w, y - 5]], [C.night, C.deep, '#0a2b23'][Math.floor(rand() * 3)], 0.4)); for (let j = 0; j < 4; j++) if (rand() < 0.6) out.push(k.rect(x + 0.35 + (j % 2) * 0.6, y + tall - 1.2 - (j >> 1) * 1.3, 0.36, 0.62, { fill: C.warm, opacity: 0.95 })); x += w + 0.1; } return out; };
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#ntSky)' }), k.stars(rand, 90, [1, 78, 55, 107], { color: C.cream, min: 0.06, max: 0.2 }),
    at(24.5, 81, 1, moon(0, 0, 13.5)),
    hills(74, 3.2, 5, C.mist, 0.7), hills(69, 3.4, 9, C.leaf, 0.7), wood(66, 1, 55, 17, 6, C.hill), hills(63.5, 2.4, 14, C.hill, 0.7),
    town(7.4, 20, 57, 5), town(27.5, 52, 57.5, 5),
    hills(56.5, 1.6, 21, C.deep, 0.8), wood(52, 0, 14, 5, 5, C.night), wood(52, 39, 54, 6, 5, C.night), hills(44, 2, 33, C.night, 0.8), hills(25, 1.6, 41, '#0a2720', 0.8),
    // steam rolls off the engine to both sides
    at(22.7, 66, 1, steam([[-5.2, 1.5, 1.6], [5.4, 0.6, 1.5], [-3.6, -3.4, 1.7], [4.3, -4.4, 1.5], [0.6, -8.2, 1.7]], 0.5)),
    k.rays(26, 4.6, 44, 30, { fill: C.leaf, opacity: 0.26 }, 3, 0.5),
    at(6.5, 93, 1, sheet((a) => puff(0, 0, 1.9, a), C.leaf, 0.5), sheet((a) => puff(4.5, 4.2, 1.3, a), C.hill, 0.5)), at(46.5, 96.5, 1, sheet((a) => puff(0, 0, 1.6, a), C.leaf, 0.5)),
    sleepers, rail(-1), rail(1),
    // brass lines around the lower playfield, like on the cover of a timetable
    [0, 0.7].map((d) => k.line([[1.1 + d, 36], [1.1 + d, 21.4], [15.4, 11.6 - d]], { stroke: C.brass, strokeWidth: 0.2, opacity: 0.6 })),
    [0, 0.7].map((d) => k.line([[50.9 - d, 36], [50.9 - d, 21.4], [36.6, 11.6 - d]], { stroke: C.brass, strokeWidth: 0.2, opacity: 0.6 })),
    k.text(26, 104.6, 'NIGHT EXPRESS', { size: 1.5, font: FONT, fill: C.brass, spacing: 0.22 }),
    k.rays(26, 4, 6.6, 24, { fill: C.brass, opacity: 0.5 }, 0, 0.4), k.circle(26, 4, 2.9, { fill: C.redDk, stroke: C.brass, strokeWidth: 0.35 }),
    k.rect(52, 0, 4, 85, { fill: C.night, opacity: 0.75 }),
  ];
  const front = [
    // the siding under the mail car
    Array.from({ length: 6 }, (_, i) => k.rect(48, 74 + i * 1.9, 4, 0.7, { fill: '#4b3a1f' })),
    k.text(26, 4.05, 'NT', { size: 2.2, font: FONT, fill: C.brass }),
    k.text(47, 50.9, 'PLATFORM', { size: 0.9, font: FONT, fill: C.cream, stroke: C.ink, strokeWidth: 0.4, paintOrder: 'stroke', spacing: 0.08 }),
    k.text(40.6, 77.1, 'SAFE', { size: 0.9, font: FONT, fill: C.cream, stroke: C.ink, strokeWidth: 0.4, paintOrder: 'stroke', spacing: 0.08 }),
  ];
  return playfield({ ...ctx, defs, back, front, style: { ink: C.ink, accent: C.brass, accent2: C.red, text: C.cream, plate: C.ink, font: FONT }, marks: { shotPlatform: { hide: true }, shotEngine: { hide: true }, shotSafe: { hide: true }, shotDrops: { size: 0.85, dx: -0.3 } } });
}

// ---- the backglass --------------------------------------------------------------------------------
function glass() {
  const p = P;
  const rand = rng(7);
  const ridge = (y, amp, seed, fill, by) => { const r = rng(seed); const pts = Array.from({ length: 19 }, (_, i) => [i * 60 - 30, y + (r() - 0.5) * amp]); return sheet((a) => p.blob([[-160, 760], ...pts, [1180, 760]], a), fill, by); };
  const arches = (y, h) => sheet((a) => path(`M-10,${y} H556 V${y + h} H-10Z` + Array.from({ length: 6 }, (_, i) => `M${10 + i * 90},${y + h} V${y + 58} a36,36 0 0 1 72,0 V${y + h}Z`).join(''), { ...a, fillRule: 'evenodd' }), '#0a2b23', 9);
  return backglass([defs, '<filter id="titleGlow"><feGaussianBlur stdDeviation="9"/></filter>'], [
    p.rect(0, 0, 1024, 660, { fill: 'url(#ntSky)' }), p.stars(rand, 130, [0, 0, 1024, 300], { color: C.cream, min: 0.8, max: 2.6 }),
    moon(500, 172, 122),
    ridge(262, 90, 3, C.mist, 9), ridge(300, 70, 8, C.leaf, 10), Array.from({ length: 22 }, (_, i) => sheet((a) => pine(i * 49 + rand() * 20, 356 + rand() * 14, 60 + rand() * 40, a), C.hill, 5)),
    arches(352, 290),
    put(-30, 352, 1.12, 0, wagon(158, { windows: 5 }), put(166, 0, 1, 0, wagon(158, { fill: C.redDk, name: 'MAIL' })), put(332, 0, 1, 0, wagon(158, { windows: 5 }))),
    put(452, 268, 0.86, 0, thief()), put(318, 268, 0.66, -5, thief()),
    steam([[640, 122, 26], [590, 72, 30], [700, 60, 28], [820, 40, 32], [930, 66, 30], [1000, 30, 30]], 8),
    ridge(420, 30, 17, C.night, 10),
    p.poly([[700, 370], [850, 370], [1060, 660], [490, 660]], { fill: '#2a2414', opacity: 0.75 }),
    Array.from({ length: 9 }, (_, i) => p.rect(690 - i * i * 3.2, 372 + i * i * 3.6, 170 + i * i * 6.4, 5 + i * 1.6, { rx: 2, fill: '#5a4524' })),
    put(776, 222, 1.32, 0, engine()), p.circle(776, 111, 130, { fill: 'url(#ntGlow)', opacity: 0.8 }),
    title(p, 'NIGHT', 236, 70, 90, { fill: C.cream, stroke: C.ink, glow: C.leaf, font: FONT, spacing: 8 }), title(p, 'TRAIN', 236, 150, 90, { fill: C.brass, stroke: C.ink, glow: C.redDk, font: FONT, spacing: 8 }),
    p.rect(20, 14, 984, 632, { fill: 'none', stroke: C.brass, strokeWidth: 3, rx: 14, opacity: 0.8 }), p.rect(28, 22, 968, 616, { fill: 'none', stroke: C.brass, strokeWidth: 1, rx: 9, opacity: 0.6 }),
  ]);
}

// ---- the chapters ---------------------------------------------------------------------------------
const scene = (...body) => picture(defs, [P.rect(0, 0, 256, 256, { fill: 'url(#ntSky)' }), P.stars(rng(3), 26, [0, 0, 256, 120], { color: C.cream, min: 0.8, max: 2.4 }), body, P.rect(4, 4, 248, 248, { fill: 'none', stroke: C.brass, strokeWidth: 4, rx: 8 })]);
const ground = (y, fill = C.night) => sheet((a) => P.poly([[0, y], [256, y - 8], [256, 256], [0, 256]], a), fill, 6);
const SCENES = {
  board: () => scene(ground(206), put(74, 214, 2.1, 0, wagon(150, { windows: 3 })), sheet((a) => P.rect(92, 84, 46, 92, { rx: 5, ...a }), C.warm, 5), put(66, 224, 1.25, 0, thief())),
  wagon: () => scene(moon(128, 60, 34), ground(214), put(-92, 212, 2, 0, wagon(100, { windows: 3 })), put(168, 212, 2, 0, wagon(100, { fill: C.redDk, windows: 3 })), P.g({}, P.line([[110, 172], [126, 172]], { stroke: C.brass, strokeWidth: 12, strokeLinecap: 'round' }), P.line([[150, 180], [164, 172]], { stroke: C.brass, strokeWidth: 12, strokeLinecap: 'round' })), P.star(138, 172, 24, { fill: C.warm }, 8, 0.4), P.star(138, 172, 12, { fill: C.red }, 8, 0.4)),
  safe: () => scene(sheet((a) => P.rect(44, 38, 168, 176, { rx: 12, ...a }), C.leaf, 9), sheet((a) => P.rect(60, 54, 136, 144, { rx: 8, ...a }), C.hill, 6), sheet((a) => P.circle(128, 122, 46, a), C.brass, 7), P.rays(128, 122, 42, 24, { fill: C.brassDk }, 0, 0.2), P.circle(128, 122, 31, { fill: C.cream }), P.poly([[128, 84], [136, 100], [120, 100]], { fill: C.red }), P.line([[106, 122], [150, 122]], { stroke: C.ink, strokeWidth: 9, strokeLinecap: 'round' }), P.line([[128, 100], [128, 144]], { stroke: C.ink, strokeWidth: 9, strokeLinecap: 'round' }), [66, 170].map((y) => P.rect(36, y, 18, 26, { rx: 4, fill: C.brass })), P.rect(62, 214, 26, 14, { fill: C.ink }), P.rect(168, 214, 26, 14, { fill: C.ink })),
  roofs: () => scene(moon(166, 92, 62), put(-30, 276, 2, 0, wagon(170, { windows: 5 })), put(132, 128, 0.98, -4, thief()), steam([[34, 40, 12], [74, 26, 11]], 4)),
  tunnel: () => scene(P.rect(0, 0, 256, 256, { fill: C.hill }), sheet((a) => path('M20,256 V130 a108,108 0 0 1 216,0 V256Z', a), C.paper, 8), Array.from({ length: 13 }, (_, i) => P.line([[128 + 92 * Math.cos((i * Math.PI) / 12), 130 - 92 * Math.sin((i * Math.PI) / 12)], [128 + 108 * Math.cos((i * Math.PI) / 12), 130 - 108 * Math.sin((i * Math.PI) / 12)]], { stroke: C.ink, strokeWidth: 3 })), path('M38,256 V130 a90,90 0 0 1 180,0 V256Z', { fill: C.ink }), put(128, 152, 0.78, 0, engine())),
  station: () => scene(steam([[40, 60, 14], [214, 50, 15]], 5), sheet((a) => P.poly([[18, 122], [128, 66], [238, 122], [238, 136], [18, 136]], a), C.red, 7), [40, 206].map((x) => P.rect(x, 136, 12, 84, { fill: C.brass })), sheet((a) => P.circle(128, 118, 45, a), C.brass, 7), P.circle(128, 118, 37, { fill: C.cream }), Array.from({ length: 12 }, (_, i) => P.line([[128 + 30 * Math.cos((i * Math.PI) / 6), 118 + 30 * Math.sin((i * Math.PI) / 6)], [128 + 35 * Math.cos((i * Math.PI) / 6), 118 + 35 * Math.sin((i * Math.PI) / 6)]], { stroke: C.ink, strokeWidth: 3 })), P.line([[128, 118], [128, 90]], { stroke: C.ink, strokeWidth: 5, strokeLinecap: 'round' }), P.line([[128, 118], [122, 99]], { stroke: C.red, strokeWidth: 6, strokeLinecap: 'round' }), ground(218), P.text(128, 236, 'LAST STATION', { size: 22, font: FONT, fill: C.brass, spacing: 1 })),
};

export function paint(ctx) {
  const out = { 'art/playfield.svg': field(ctx), 'art/backglass.svg': glass() };
  for (const [id, draw] of Object.entries(SCENES)) out[`art/chapters/${id}.svg`] = draw();
  return out;
}
