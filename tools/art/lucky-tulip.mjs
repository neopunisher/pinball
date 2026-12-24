// Art for "Lucky Tulip": red lacquer with gold waves behind the nails, cream with teal scrollwork below, and tulips everywhere.
import { kit, playfield, backglass, picture, title, rng } from './lib.mjs';

const C = { cream: '#dccb9e', pale: '#e6d8b2', red: '#8a1a2a', deep: '#651020', rose: '#c4283a', pink: '#e8808e', teal: '#1f7f7b', dark: '#0f4a49', gold: '#cf9a3a', ink: '#3a0f18', night: '#0c2b33' };
const FONT = 'Futura, "Century Gothic", "Trebuchet MS", sans-serif';

/** A tulip in bloom around x, y, s high and wide; `up` is 1 on the playfield and -1 in a picture. */
function bloom(k, up, x, y, s, { petal = C.rose, inner = C.pink, line = C.ink, turn = 0 } = {}) {
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  const at = (pts, m = 1) => pts.map(([a, b]) => [x + s * (m * a * c - b * n), y + up * s * (m * a * n + b * c)]);
  const edge = { stroke: line, strokeWidth: s * 0.06, strokeLinejoin: 'round' };
  const side = [[-0.05, -0.92], [-0.62, -0.74], [-0.9, -0.1], [-0.82, 0.6], [-0.66, 1], [-0.34, 0.6], [-0.05, 0.1]];
  const front = [[0, -0.95], [-0.44, -0.5], [-0.5, 0.2], [0, 0.98], [0.5, 0.2], [0.44, -0.5]];
  return [
    k.blob(at([[-0.4, 0], [-0.3, 0.9], [0, 0.5], [0.3, 0.9], [0.4, 0], [0, -0.6]]), { fill: inner, ...edge }),
    k.blob(at(side), { fill: petal, ...edge }), k.blob(at(side, -1), { fill: petal, ...edge }),
    k.blob(at(front), { fill: petal, ...edge }),
    k.curve(at([[-0.22, 0.3], [-0.24, -0.1], [-0.12, -0.55]]), { stroke: inner, strokeWidth: s * 0.09, opacity: 0.9 }),
    k.curve(at([[-0.68, 0.55], [-0.72, 0.1], [-0.58, -0.35]]), { stroke: inner, strokeWidth: s * 0.07, opacity: 0.7 }),
  ].join('');
}
const leaf = (k, a, b, bend, w, fill) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const mid = (t, o) => [a[0] + dx * t - dy * o, a[1] + dy * t + dx * o];
  return k.blob([a, mid(0.35, bend + w), mid(0.75, bend * 0.8 + w * 0.6), b, mid(0.7, bend * 0.8 - w * 0.4), mid(0.35, bend - w * 0.7)], { fill });
};
/** A curl: a band that winds in on itself. from: where its middle is; r: how wide; way: 1 anticlockwise */
const curl = (k, x, y, r, start, way, fill, w = 0.16) => {
  const pts = Array.from({ length: 15 }, (_, i) => { const a = start + way * i * 0.62; const q = r * (1 - i / 16) ** 1.1; return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
  const [ex, ey] = pts[14];
  return k.ribbon(pts, r * w * 1.7, r * w * 0.5, { fill }) + k.circle(ex, ey, r * w, { fill });
};
/** Overlapping waves, rows of three rings each */
const waves = (k, [x0, y0, x1, y1], r, stroke, width) => {
  const out = [];
  for (let j = 0, y = y0; y < y1; y += r * 0.5, j++) for (let x = x0 + (j % 2) * r; x < x1 + r; x += 2 * r) for (const q of [1, 0.68, 0.36]) {
    const arc = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.17 + (0.66 * i) / 8); return [x + r * q * Math.cos(a), y + r * q * Math.sin(a)]; });
    out.push(k.line(arc, { stroke, strokeWidth: width }));
  }
  return out.join('');
};

function field({ table, rules }) {
  const k = kit(table.length);
  const { cruun, door, reels } = { cruun: table.bowls[0], door: table.trapdoors[0], reels: table.reels[0] };
  const both = (fn) => [fn((x) => x, 1), fn((x) => 52 - x, -1)].join('');
  // the red lacquer ends in clouds, a scalloped line that dips on both sides of the cruun
  const hem = [[-1, 69], [5, 67.5], [11.5, 68.6], [15.5, 65], [19, 61.5], [26, 61], [33, 61.5], [36.5, 65], [40.5, 68.6], [47, 67.5], [57, 69]];
  const lacquer = [[-1, 109], ...k.along(hem, 60), [57, 69], [57, 109]];
  const scallop = k.along(hem, 24).map(([x, y]) => k.circle(x, y, 1.75, { fill: C.red, stroke: C.gold, strokeWidth: 0.32 })).join('');
  const rand = rng(7);
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#paper)' }),
    // cream: a fan of paler rays out of the middle of the reels, and curls in the corners
    k.g({ opacity: 0.55 }, k.rays(reels.x, reels.y, 60, 28, { fill: C.pale }, 0, 0.5)),
    k.g({ clipPath: 'url(#cream)' }, both((X, m) => {
      const a = (deg) => (m > 0 ? deg : 180 - deg) * (Math.PI / 180);
      return [
        curl(k, X(12.4), 36.8, 3.6, a(-100), m, C.teal), curl(k, X(13.6), 57, 2.6, a(-120), m, C.teal),
        k.ribbon([[X(11.7), 33.3], [X(8.9), 38], [X(8.8), 46], [X(12.2), 52], [X(12.3), 54.8]], 1, 0.7, { fill: C.teal }), k.circle(X(11.7), 33.3, 0.5, { fill: C.teal }), k.circle(X(12.3), 54.8, 0.37, { fill: C.teal }),
        leaf(k, [X(10.4), 49.6], [X(15.4), 46.4], -m * 0.16, 0.13, C.dark),
        bloom(k, 1, X(11.9), 37.1, 1.7, {}),
        m > 0 ? curl(k, 4.2, 47.6, 2.8, a(-60), 1, C.teal) + leaf(k, [8.6, 43], [5.6, 52.4], 0.12, 0.13, C.dark) + bloom(k, 1, 4.3, 47.8, 1.25, { petal: C.gold, inner: '#f3dc9a' }) : '',
      ].join('');
    })),
    // petals that the wind has carried down
    Array.from({ length: 26 }, () => { const [x, y, r] = [4 + rand() * 44, 13 + rand() * 45, rand() * 180]; return Math.hypot(x - reels.x, y - reels.y) < 10.5 || (Math.abs(x - 26) < 8.5 && Math.abs(y - 29) < 5) ? '' : k.ellipse(x, y, 0.62, 0.34, { fill: rand() < 0.6 ? C.pink : C.rose, opacity: 0.8 }, r); }),
    // between the flippers and the reels: the red carpet under the trapdoor
    k.poly([[17.4, 34.4], [34.6, 34.4], [32.4, 17], [26, 14.4], [19.6, 17]], { fill: C.red, stroke: C.gold, strokeWidth: 0.4, strokeLinejoin: 'round' }),
    k.poly([[18.6, 33.6], [33.4, 33.6], [31.5, 17.7], [26, 15.4], [20.5, 17.7]], { fill: 'none', stroke: C.gold, strokeWidth: 0.16, strokeLinejoin: 'round' }),
    // the reels stand in a wreath
    k.circle(reels.x, reels.y, 10.6, { fill: C.dark }), k.circle(reels.x, reels.y, 10.2, { fill: 'none', stroke: C.gold, strokeWidth: 0.35 }),
    // red lacquer
    scallop,
    k.poly(lacquer, { fill: 'url(#lacquer)' }),
    k.g({ clipPath: 'url(#red)' }, waves(k, [0, 60, 56, 108], 2.9, C.gold, 0.13), k.circle(cruun.x, cruun.y, 30, { fill: 'url(#halo)' })),
    // stems of the three tulips, and a flower painted behind each
    ...table.tulips.map(({ x, y }) => {
      const m = Math.sign(x - 26);
      const stem = m ? [[x, y - 1], [x + m * 0.4, y - 6], [x + m * 2.6, y - 10]] : [[26, y], [26, 80]];
      return [
        k.circle(x, y + 1.4, 7.2, { fill: C.deep, opacity: 0.75 }), k.circle(x, y + 1.4, 7.2, { fill: 'none', stroke: C.gold, strokeWidth: 0.3 }), k.rays(x, y + 1.4, 6.9, 24, { fill: C.rose, opacity: 0.55 }, 0, 0.4),
        k.curve(stem, { stroke: C.teal, strokeWidth: 0.8 }),
        ...(m ? [leaf(k, [x + m * 0.3, y - 5], [x - m * 3.4, y - 1.2], m * 0.2, 0.15, C.teal)] : [leaf(k, [26, 80], [20.6, 82.6], -0.14, 0.14, C.teal), leaf(k, [26, 80], [31.4, 82.6], 0.14, 0.14, C.teal)]),
      ].join('');
    }),
    // around the cruun a big open flower
    ...Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return k.ellipse(cruun.x + 9.1 * Math.cos(a), cruun.y + 9.1 * Math.sin(a), 2.1, 1.55, { fill: i % 2 ? C.pink : '#e9c1a4', stroke: C.deep, strokeWidth: 0.2 }, (a * 180) / Math.PI); }),
    k.circle(cruun.x, cruun.y, 8.6, { fill: C.gold }),
    // the lane of the express
    k.rect(46, 44, 5.6, 26, { rx: 0.5, fill: C.dark, opacity: 0.85 }), ...[46, 48, 50, 52, 56.6, 58.6, 62, 64, 68].map((y) => k.rect(46.6, y, 4.4, 0.5, { fill: '#c9a468', opacity: 0.8 })), ...[47.4, 50.2].map((x) => k.rect(x - 0.12, 44, 0.24, 26, { fill: '#cfd4d6' })),
    // the plunger lane
    k.rect(52, 0, 4, 85, { fill: C.dark }),
  ];
  const front = [
    k.arcText('aim', 28, 80, 25.4, 'YOUR PULL PICKS THE TULIP', { size: 1.1, mid: 70, font: FONT, spacing: 0.3, fill: '#f3dc9a' }),
  ];
  const defs = [
    k.rad('paper', [[0, C.pale], [0.6, C.cream], [1, '#c4ae78']], { cx: 0.46, cy: 0.62, r: 0.7 }), k.lin('lacquer', [[0, C.deep], [0.45, C.red], [1, '#971f30']]), k.rad('halo', [[0, C.rose, 0.7], [1, C.rose, 0]]),
    `<clipPath id="red">${k.poly(lacquer, {})}</clipPath><clipPath id="cream">${k.rect(0, 0, 52, 68, {})}</clipPath>`,
  ];
  return playfield({ table, rules, defs, back, front, style: { ink: C.dark, accent: C.gold, accent2: C.teal, text: '#fff0cc', plate: C.deep, font: FONT },
    marks: { story: { hide: true }, shotStart: { dx: -0.2 }, shotCruun: { size: 0.8 }, shotLane: { size: 1 }, free: [[26, 57, 4]] } });
}

const ball = (p, x, y, r) => [p.circle(x, y, r, { fill: 'url(#steel)' }), p.ellipse(x - r * 0.3, y - r * 0.4, r * 0.3, r * 0.2, { fill: '#fff', opacity: 0.9 }, 30)];
const steel = (p) => p.rad('steel', [[0, '#ffffff'], [0.35, '#c3cbd0'], [0.75, '#59646c'], [1, '#aab4ba']], { cx: 0.36, cy: 0.3, r: 0.75 });

function glass() {
  const p = kit();
  const rand = rng(12);
  const windows = (x, y, n, w, gap) => Array.from({ length: n }, (_, i) => p.rect(x + i * (w + gap), y, w, 26, { rx: 5, fill: '#ffe6a0' })).join('');
  const house = (x, w, h, c) => p.rect(x, 372 - h, w, h, { fill: c }) + Array.from({ length: Math.floor(w / 26) * Math.floor(h / 34) }, (_, i) => (rand() < 0.45 ? p.rect(x + 9 + (i % Math.floor(w / 26)) * 26, 384 - h + Math.floor(i / Math.floor(w / 26)) * 34, 12, 17, { fill: '#ffcf7a', opacity: 0.85 }) : '')).join('');
  const nail = (x, y) => p.circle(x, y, 4.5, { fill: '#f0c45c', stroke: '#6a3a10', strokeWidth: 1.5 });
  return backglass([
    p.rad('sky', [[0, '#f28a4a'], [0.35, '#c4283a'], [0.8, '#5a1030'], [1, '#1b0b1c']], { cx: 0.5, cy: 0.42, r: 0.75 }), steel(p), p.blur('titleGlow', 9), p.blur('soft', 12), p.lin('low', [[0, '#7a1522'], [1, '#2a0710']]),
  ], [
    p.rect(0, 0, 1024, 660, { fill: 'url(#sky)' }),
    p.rays(512, 268, 760, 26, { fill: '#ffcf7a', opacity: 0.2 }, 3, 0.5),
    // the quarter by the station, with the line over the street
    house(0, 92, 96, '#321026'), house(96, 74, 142, '#43142c'), house(842, 82, 150, '#43142c'), house(928, 96, 104, '#321026'), house(172, 60, 78, '#2a0d20'), house(782, 58, 84, '#2a0d20'),
    p.rect(0, 296, 1024, 16, { fill: '#0f4a49' }), p.rect(0, 293, 1024, 4, { fill: '#cfd4d6' }), ...[60, 210, 814, 964].map((x) => p.rect(x - 9, 312, 18, 64, { fill: '#0b3837' })),
    p.rect(-10, 236, 268, 56, { rx: 14, fill: '#c4283a', stroke: '#2a0710', strokeWidth: 4 }), p.rect(-10, 238, 266, 32, { rx: 12, fill: '#f6ead0' }), windows(8, 241, 7, 26, 9), p.circle(250, 281, 5, { fill: '#fff2c8' }),
    p.rect(766, 236, 268, 56, { rx: 14, fill: '#c4283a', stroke: '#2a0710', strokeWidth: 4 }), p.rect(768, 238, 266, 32, { rx: 12, fill: '#f6ead0' }), windows(786, 241, 7, 26, 9), p.circle(776, 281, 5, { fill: '#fff2c8' }),
    // the big tulip with a ball in it, and two that are about to open
    p.circle(512, 262, 172, { fill: '#ffd890', opacity: 0.35, filter: 'url(#soft)' }), p.circle(512, 262, 132, { fill: '#0f4a49', stroke: '#f0c45c', strokeWidth: 8 }), p.rays(512, 262, 126, 32, { fill: '#1f7f7b' }, 0, 0.5),
    p.curve([[512, 330], [512, 390]], { stroke: '#2f9a6a', strokeWidth: 16 }), leaf(p, [512, 384], [396, 304], 0.2, 0.16, '#2f9a6a'), leaf(p, [512, 384], [628, 304], -0.2, 0.16, '#2f9a6a'),
    ...ball(p, 512, 186, 34), bloom(p, -1, 512, 268, 86, { petal: '#dc2f44', inner: '#ff9aa4' }),
    ...[[330, 316, 40, 0.24], [694, 316, 40, -0.24]].map(([x, y, s, turn]) => p.curve([[x, y + 30], [x + turn * 60, y + 66]], { stroke: '#2f9a6a', strokeWidth: 9 }) + bloom(p, -1, x, y, s, { petal: '#f2b632', inner: '#fff0b8', turn })),
    // nails and balls that fall between them
    ...[[318, 190], [352, 232], [312, 256], [386, 176], [672, 190], [706, 256], [712, 176], [640, 172], [744, 214], [280, 214]].map(([x, y]) => nail(x, y)),
    ...[[348, 200, 15], [292, 244, 13], [680, 222, 15], [738, 184, 12], [392, 214, 11], [630, 208, 12]].flatMap(([x, y, r]) => ball(p, x, y, r)),
    title(p, 'LUCKY TULIP', 512, 88, 122, { fill: '#fff2d0', stroke: '#7a1022', font: FONT, glow: '#ff6a4a', spacing: 6 }),
    // under the display: lacquer with waves
    p.rect(0, 372, 1024, 288, { fill: 'url(#low)' }), p.rect(0, 370, 1024, 6, { fill: '#f0c45c' }),
    ...[0, 1, 2].flatMap((j) => Array.from({ length: 5 }, (_, i) => [12 + (i % 2) * 14, 1012 - (i % 2) * 14].map((x) => p.circle(x, 400 + i * 56 + j * 14, 5, { fill: '#f0c45c' }))).flat()),
  ]);
}

function chapters() {
  const p = kit();
  const card = (a, b, ...body) => picture([p.rad('bg', [[0, a], [1, b]], { r: 0.75 }), steel(p)], [p.rect(0, 0, 256, 256, { fill: 'url(#bg)' }), ...body]);
  const stem = (x, y0, y1) => p.curve([[x, y0], [x, y1]], { stroke: '#2f9a6a', strokeWidth: 9 });
  const cabin = (a) => { const [x, y] = [128 + 78 * Math.cos(a), 112 + 78 * Math.sin(a)]; return p.rect(x - 14, y - 4, 28, 24, { rx: 8, fill: '#c4283a', stroke: '#fff2d0', strokeWidth: 3 }); };
  const drum = (x, face, bg = '#fff6e0') => [p.rect(x, 78, 66, 100, { rx: 8, fill: bg, stroke: '#3a0f18', strokeWidth: 5 }), face(x + 33, 128)];
  const seven = (x, y) => p.text(x, y, '7', { size: 84, font: FONT, weight: 900, fill: '#c4283a' });
  const hole = (x, y, c) => [p.circle(x, y, 25, { fill: '#160a10', stroke: c, strokeWidth: 7 })];
  return {
    spring: card('#f7d79a', '#c4283a', stem(128, 160, 256), stem(52, 180, 256), stem(204, 180, 256), leaf(p, [128, 250], [84, 176], 0.2, 0.16, '#2f9a6a'), leaf(p, [128, 250], [172, 176], -0.2, 0.16, '#2f9a6a'),
      bloom(p, -1, 52, 158, 38, { petal: '#f2b632', inner: '#fff0b8' }), bloom(p, -1, 204, 158, 38, { petal: '#f2b632', inner: '#fff0b8' }), ball(p, 128, 46, 24), bloom(p, -1, 128, 122, 66, { petal: '#dc2f44', inner: '#ff9aa4' })),
    wheel: card('#3a7f94', '#0c2b33', p.stars(rng(3), 30, [0, 0, 256, 130], { min: 1, max: 3 }), p.range(0, 256, 256, [40, 60, 44, 74, 52, 66, 40, 70, 48], { fill: '#061a20' }), p.line([[128, 112], [84, 250]], { stroke: '#fff2d0', strokeWidth: 8 }), p.line([[128, 112], [172, 250]], { stroke: '#fff2d0', strokeWidth: 8 }),
      p.circle(128, 112, 78, { fill: 'none', stroke: '#f0c45c', strokeWidth: 8 }), ...[0, 1, 2, 3].map((i) => p.line([[128 - 78 * Math.cos(i * 0.785), 112 - 78 * Math.sin(i * 0.785)], [128 + 78 * Math.cos(i * 0.785), 112 + 78 * Math.sin(i * 0.785)]], { stroke: '#f0c45c', strokeWidth: 4 })), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => cabin(i * 0.785)), ball(p, 128, 112, 18)),
    reach: card('#ff8a5a', '#5a1030', p.rays(128, 128, 200, 18, { fill: '#ffcf7a', opacity: 0.35 }), p.rect(8, 58, 240, 140, { rx: 18, fill: '#c4283a', stroke: '#f0c45c', strokeWidth: 7 }), drum(20, seven), drum(95, (x, y) => p.text(x, y, '?', { size: 84, font: FONT, weight: 900, fill: '#1f7f7b' }), '#ffe9a8'), drum(170, seven)),
    bamboo: card('#cfe0a0', '#2f6a4a', ...[30, 226, 200].map((x) => p.rect(x - 9, 0, 18, 256, { fill: '#3f8a4a', opacity: 0.6 })), p.g({ transform: 'rotate(-24 128 128)' }, p.rect(20, 100, 210, 54, { rx: 12, fill: '#ddcb8c', stroke: '#3a4a18', strokeWidth: 6 }), p.rect(96, 98, 10, 58, { fill: '#7f9440' }), p.rect(168, 98, 10, 58, { fill: '#7f9440' }), p.ellipse(226, 127, 14, 26, { fill: '#5a4a20' })), ball(p, 212, 48, 20), ball(p, 176, 26, 16), p.rect(116, 150, 24, 106, { fill: '#6b4522' })),
    cruun: card('#e8808e', '#651020', p.ellipse(128, 132, 116, 104, { fill: '#cfd4d6', stroke: '#3a0f18', strokeWidth: 6 }), p.ellipse(128, 136, 98, 88, { fill: '#1f7f7b' }), p.ellipse(128, 140, 72, 64, { fill: '#dccb9e' }), hole(128, 176, '#f0c45c'), hole(92, 118, '#8a1a2a'), hole(164, 118, '#8a1a2a'), ball(p, 196, 84, 20)),
    grand: card('#ffe29a', '#c4283a', p.line([[128, 120], [70, 256]], { stroke: '#8a5a2e', strokeWidth: 9 }), p.line([[128, 120], [186, 256]], { stroke: '#8a5a2e', strokeWidth: 9 }), ...[[92, 16, '#dc2f44', 22], [62, 12, '#fff6e0', 18], [34, 8, '#f2b632', 14]].flatMap(([r, n, c, s]) => Array.from({ length: n }, (_, i) => p.circle(128 + r * Math.cos((i * 6.283) / n), 112 + r * Math.sin((i * 6.283) / n), s, { fill: c, stroke: '#3a0f18', strokeWidth: 3 }))), bloom(p, -1, 128, 114, 26, { petal: '#dc2f44', inner: '#ff9aa4' })),
  };
}

export function paint({ table, rules }) {
  const out = { 'art/playfield.svg': field({ table, rules }), 'art/backglass.svg': glass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
