// Art for Prism Palace: a floor of black glass cut like a gem, silver lines, and no colour but that of the light.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const RAY = ['#ff3048', '#ffa31a', '#2dff8a', '#2f8bff', '#b04dff'];
const C = { black: '#05060c', floor: '#0b0e1a', hi: '#1c2340', line: '#8c9ab8', silver: '#cfdaf0', white: '#eef4ff', ink: '#03040a' };
const FONT = 'Futura, "Century Gothic", "Trebuchet MS", sans-serif';
const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const polar = (x, y, r, deg, u = 1) => [x + r * Math.cos((deg * Math.PI) / 180), y + u * r * Math.sin((deg * Math.PI) / 180)];

/** A cut stone seen from above: a table with n sides, and two rings of facets round it. u: 1 where y points up. */
function gem(k, x, y, r, n, color, { u = 1, spin = 90, line = C.silver, wide = 0.12, dark = C.ink, alpha = 1 } = {}) {
  const out = [];
  const ring = (rad, off = 0) => Array.from({ length: n }, (_, i) => polar(x, y, rad, spin + ((i + off) * 360) / n, u));
  const [a, b, c] = [ring(r), ring(r * 0.74, 0.5), ring(r * 0.46)];
  const tone = (i, base) => mix(dark, color, base + 0.3 * Math.abs(Math.sin(i * 1.9 + 0.6)));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push(k.poly([a[i], a[j], b[i]], { fill: tone(i, 0.16), opacity: alpha }));
    out.push(k.poly([b[i], a[j], b[j], c[j]], { fill: tone(i + 3, 0.34), opacity: alpha }));
    out.push(k.poly([c[i], b[i], c[j]], { fill: tone(i + 5, 0.5), opacity: alpha }));
    out.push(k.line([a[i], b[i], a[j], a[i]], { stroke: line, strokeWidth: wide }), k.line([c[i], b[i], c[j], c[i]], { stroke: line, strokeWidth: wide }));
  }
  out.push(k.poly(c, { fill: tone(1, 0.6), opacity: alpha, stroke: line, strokeWidth: wide }));
  return out;
}

// ---- playfield ------------------------------------------------------------------
function paintPlayfield({ table, rules }) {
  const k = kit(108);
  const rand = rng(41);
  const H = [26, 64.5];
  const outline = [[0, 0], [0, 20], [0, 40.5], [4.2, 49], [0.6, 59.5], [0.6, 73], [2.4, 88], [8.5, 101], [19, 107.4], [33.8, 107.4], [42.8, 103.7], [50.1, 97.2], [54.6, 88.65], [56, 80], [52, 73], [52, 59.5], [47.8, 49], [52, 40.5], [52, 20], [52, 0], [39, 0], [26, 0], [13, 0]];
  const defs = [
    k.rad('ppFloor', [[0, '#232b4e'], [0.45, '#121729'], [1, C.black]], { cx: 0.46, cy: 0.42, r: 0.62 }),
    ...RAY.map((c, i) => k.rad('ppGlow' + i, [[0, c, 0.6], [0.35, c, 0.2], [1, c, 0]])),
    k.rad('ppWhite', [[0, '#ffffff', 0.42], [0.4, '#a9c4ff', 0.13], [1, '#a9c4ff', 0]]),
    k.blur('ppSoft', 0.5),
  ];
  // the floor is one great cut stone: a ring of points half way between the hexagon and the walls joins them
  const girdle = outline.map(([x, y], i) => [x + (H[0] - x) * (i % 2 ? 0.44 : 0.36), y + (H[1] - y) * (i % 2 ? 0.36 : 0.28)]);
  const facets = [];
  const lines = [];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const shade = () => mix(C.ink, '#2c3866', 0.12 + rand() * 0.42);
    facets.push(k.poly([outline[i], outline[j], girdle[i]], { fill: shade(), opacity: 0.55 }), k.poly([girdle[i], outline[j], girdle[j]], { fill: shade(), opacity: 0.55 }), k.poly([girdle[i], girdle[j], H], { fill: shade(), opacity: 0.4 }));
    lines.push(k.line([outline[i], girdle[i], outline[j]], { stroke: C.line, strokeWidth: 0.1, opacity: 0.75 }), k.line([girdle[i], girdle[j]], { stroke: C.silver, strokeWidth: 0.13, opacity: 0.8 }), k.line([girdle[i], H], { stroke: C.line, strokeWidth: 0.08, opacity: 0.55 }));
  }
  // where the beams run when they are on their crystals: an engraved line, and the light that they leave on the floor
  const paths = table.lasers.map((b, i) => {
    const [a, z] = [[b.x, b.y], [b.aims[0].x, b.aims[0].y]];
    return [
      k.circle(z[0], z[1], 7.5, { fill: `url(#ppGlow${i})` }), k.circle(a[0], a[1], 5, { fill: `url(#ppGlow${i})`, opacity: 0.7 }),
      k.line([a, z], { stroke: C.ink, strokeWidth: 0.5, opacity: 0.7 }), k.line([a, z], { stroke: RAY[i], strokeWidth: 0.16, strokeDasharray: '1.1 0.7', opacity: 0.95 }),
    ];
  });
  const ringed = (x, y, r, color) => [k.circle(x, y, r, { fill: 'none', stroke: C.ink, strokeWidth: 0.5 }), k.circle(x, y, r, { fill: 'none', stroke: color, strokeWidth: 0.2 })];
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.black }), k.rect(0, 0, 56, 108, { fill: 'url(#ppFloor)' }), facets, lines,
    k.circle(H[0], H[1], 24, { fill: 'url(#ppWhite)' }),
    // colours thrown over the floor by the great prism: long soft splinters
    k.g({ filter: 'url(#ppSoft)', opacity: 0.34 }, RAY.map((c, i) => [k.poly([[26, 57], [3 + i * 3.4, 23 - i * 1.6], [5.6 + i * 3.4, 21.5 - i * 1.6]], { fill: c }), k.poly([[26, 57], [49 - i * 3.4, 23 - i * 1.6], [46.4 - i * 3.4, 21.5 - i * 1.6]], { fill: RAY[4 - i] })])),
    k.g({ filter: 'url(#ppSoft)', opacity: 0.4 }, RAY.map((c, i) => k.poly([[26, 78], [7 + i * 8.4, 107], [12.6 + i * 8.4, 107]], { fill: c }))),
    paths,
    // the heart: rings of silver round the saucer
    [7.4, 6.2].map((r) => ringed(26, 64.8, r, C.silver)), k.rays(26, 64.8, 7.4, 36, { fill: C.silver, opacity: 0.12 }, 0, 0.3),
    // a small cut stone in the colour of every beam, at the mouth of what it belongs to
    gem(k, 4.1, 71, 2, 6, RAY[4]), gem(k, 47.9, 71, 2, 6, RAY[4]),
    gem(k, 26, 5.6, 3.1, 8, '#a9c4ff'), gem(k, 11.4, 7.2, 1.9, 6, RAY[0]), gem(k, 40.6, 7.2, 1.9, 6, RAY[3]),
    Array.from({ length: 90 }, () => { const [x, y] = [1 + rand() * 50, 3 + rand() * 103]; return k.star(x, y, 0.16 + rand() * 0.34, { fill: C.white, opacity: 0.25 + rand() * 0.6 }, 4, 0.16, 90); }),
  ];
  const small = (x, y, str, size, rot = 0, fill = C.silver) => k.text(x, y, str, { size, rot, fill, font: FONT, weight: 700, spacing: size * 0.14, stroke: C.ink, strokeWidth: 0.35, paintOrder: 'stroke' });
  const front = [
    small(26, 50.6, 'THE HEART', 0.85, 0, C.white),
    small(26, 1.7, 'PRISM PALACE', 0.8),
    small(5.2, 25.4, 'INLANE', 0.66, 90), small(46.8, 25.4, 'INLANE', 0.66, 90),
  ];
  return playfield({
    table, rules, defs, back, front,
    style: { ink: C.ink, accent: '#9fb4e0', accent2: '#5a6796', text: C.white, plate: '#060810', font: FONT },
    marks: { mirrorL: { hide: true }, mirrorR: { hide: true }, shotHeart: { hide: true }, story: { size: 1.1 } },
  });
}

// ---- backglass ------------------------------------------------------------------
/** A tower of glass, w wide, from its foot at y up to its onion dome. */
function tower(p, x, y, w, h, color, { windows = 3, dome = 1 } = {}) {
  const top = y - h;
  const d = w * 0.72 * dome;
  return [
    p.poly([[x - w / 2, y], [x - w / 2, top], [x, top - w * 0.1], [x, y]], { fill: mix(C.ink, color, 0.5) }),
    p.poly([[x + w / 2, y], [x + w / 2, top], [x, top - w * 0.1], [x, y]], { fill: mix(C.ink, color, 0.24) }),
    p.rect(x - w * 0.62, top - 3, w * 1.24, 7, { fill: C.silver }),
    `<path d="M${x - d * 0.7},${top - 3}C${x - d * 1.35},${top - d * 0.9} ${x - d * 0.25},${top - d * 1.35} ${x},${top - d * 2.2}C${x + d * 0.25},${top - d * 1.35} ${x + d * 1.35},${top - d * 0.9} ${x + d * 0.7},${top - 3}Z" fill="${mix(C.ink, color, 0.78)}" stroke="${C.silver}" stroke-width="2"/>`,
    `<path d="M${x - d * 0.3},${top - 3}C${x - d * 0.75},${top - d * 0.9} ${x - d * 0.12},${top - d * 1.3} ${x},${top - d * 2.1}" fill="none" stroke="${C.white}" stroke-width="2" opacity="0.7"/>`,
    p.line([[x, top - d * 2.1], [x, top - d * 2.9]], { stroke: C.silver, strokeWidth: 2.5 }), p.star(x, top - d * 3, w * 0.16 + 3, { fill: C.white }, 4, 0.2),
    ...Array.from({ length: windows }, (_, i) => {
      const wy = top + 16 + i * ((h - 16) / windows);
      return p.poly([[x - w * 0.16, wy + w * 0.5], [x - w * 0.16, wy + w * 0.14], [x, wy - w * 0.06], [x + w * 0.16, wy + w * 0.14], [x + w * 0.16, wy + w * 0.5]], { fill: mix(color, '#ffffff', 0.62) });
    }),
  ];
}
/** The great prism, standing on its base: three sides of glass with an inner edge. */
const prism = (p, x, y, r) => {
  const [a, b, c] = [polar(x, y, r, 90, -1), polar(x, y, r, 210, -1), polar(x, y, r, 330, -1)];
  const m = [x + r * 0.12, y + r * 0.1];
  return [
    p.poly([a, b, c], { fill: '#0c1226', stroke: C.white, strokeWidth: r * 0.05, strokeLinejoin: 'round' }),
    p.poly([a, b, m], { fill: '#9fc4ff', opacity: 0.5 }), p.poly([a, m, c], { fill: '#e6f0ff', opacity: 0.32 }), p.poly([b, m, c], { fill: '#6a7fd0', opacity: 0.45 }),
    p.line([a, m, b], { stroke: C.white, strokeWidth: r * 0.025 }), p.line([m, c], { stroke: C.white, strokeWidth: r * 0.025 }),
  ];
};
const beam = (p, a, b, w0, w1, color, op = 1) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const q = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const quad = (k, o, fill) => p.poly([[a[0] + q[0] * w0 * k, a[1] + q[1] * w0 * k], [b[0] + q[0] * w1 * k, b[1] + q[1] * w1 * k], [b[0] - q[0] * w1 * k, b[1] - q[1] * w1 * k], [a[0] - q[0] * w0 * k, a[1] - q[1] * w0 * k]], { fill, opacity: o });
  return [quad(1.8, 0.2 * op, color), quad(1, 0.65 * op, color), quad(0.35, 0.8 * op, mix(color, '#ffffff', 0.7))];
};
const DEFS = (p) => [
  p.lin('sky', [[0, '#04050d'], [0.6, '#141a3c'], [1, '#2e2a63']]),
  p.rad('halo', [[0, '#ffffff', 0.85], [0.25, '#a9c4ff', 0.4], [1, '#5a5ad0', 0]]),
  p.lin('steel', [[0, '#ffffff'], [0.48, '#bccdf0'], [0.52, '#6f83b8'], [1, '#e8f0ff']]),
  p.lin('spectrum', RAY.map((c, i) => [i / 4, c]), { x2: 1, y2: 0 }),
  p.rad('orb', [[0, '#ffffff'], [0.35, '#bcd8ff'], [1, '#24305e']], { cx: 0.36, cy: 0.32, r: 0.75 }),
  p.blur('titleGlow', 10), p.blur('soft', 5),
];
function paintBackglass() {
  const p = kit();
  const rand = rng(8);
  const P = [512, 214];
  const towers = [[180, 60, 96, 3], [262, 46, 150, 2], [345, 66, 128, 0], [420, 42, 196, 4], [604, 42, 196, 1], [679, 66, 128, 2], [762, 46, 150, 3], [844, 60, 96, 0]];
  return backglass(DEFS(p), [
    p.rect(0, 0, 1024, 660, { fill: 'url(#sky)' }), p.stars(rand, 190, [0, 0, 1024, 330], { min: 0.8, max: 2.6 }),
    p.circle(P[0], P[1], 330, { fill: 'url(#halo)', opacity: 0.8 }),
    ...[[60, 80, 70], [118, 52, 110], [906, 52, 110], [964, 80, 70]].map(([x, w, h], i) => tower(p, x, 378, w, h, '#4a5a9c', { windows: 2 })),
    ...towers.map(([x, w, h, c]) => tower(p, x, 378, w, h, RAY[c], { windows: h > 140 ? 4 : 2 })),
    p.poly([[446, 378], [446, 322], [512, 286], [578, 322], [578, 378]], { fill: '#1a2246', stroke: C.silver, strokeWidth: 3 }), p.poly([[484, 378], [484, 346], [512, 322], [540, 346], [540, 378]], { fill: C.white }),
    p.rect(0, 376, 1024, 284, { fill: '#070914' }),
    beam(p, [0, 292], [P[0] - 26, P[1] + 8], 5, 6, '#e6f0ff'),
    RAY.map((c, i) => beam(p, [P[0] + 22, P[1] + 4], [1030, 118 + i * 58], 4, 22, c)),
    prism(p, P[0], P[1], 82),
    p.star(P[0] - 30, P[1] + 8, 30, { fill: C.white }, 4, 0.12),
    RAY.map((c, i) => p.poly([[i * 204.8, 660], [i * 204.8 + 102, 384], [i * 204.8 + 204.8, 660]], { fill: c, opacity: 0.14 })),
    title(p, 'PRISM PALACE', 512, 72, 98, { fill: 'url(#steel)', stroke: '#0a0d20', font: FONT, glow: '#7a5cff', spacing: 8 }),
    p.rect(150, 128, 724, 5, { fill: 'url(#spectrum)' }),
  ]);
}

// ---- chapters -------------------------------------------------------------------
function chapters() {
  const p = kit();
  const rand = rng(5);
  const frame = (bg, body, rim) => picture(DEFS(p), [p.rect(0, 0, 256, 256, { fill: bg }), body, p.rect(4, 4, 248, 248, { fill: 'none', stroke: rim, strokeWidth: 6 })]);
  const ball = (x, y, r, fill = 'url(#orb)') => [p.circle(x, y, r, { fill, stroke: C.ink, strokeWidth: 5 }), p.circle(x - r * 0.34, y - r * 0.38, r * 0.2, { fill: '#ffffff' })];
  const [red, amber, green, blue, violet] = RAY;
  return {
    ruby: frame('#22060d', [p.rays(20, 236, 340, 14, { fill: red, opacity: 0.12 }, 4), beam(p, [16, 220], [128, 128], 8, 9, red), beam(p, [128, 128], [206, 246], 9, 12, red), ball(134, 118, 42), gem(p, 206, 54, 34, 6, red, { u: -1, wide: 3 })], red),
    topaz: frame('#241503', [p.circle(76, 84, 58, { fill: 'none', stroke: C.white, strokeWidth: 9 }), p.circle(76, 84, 32, { fill: 'none', stroke: amber, strokeWidth: 9 }), p.circle(76, 84, 10, { fill: C.white }), beam(p, [240, 234], [80, 88], 13, 8, amber), p.star(76, 84, 40, { fill: '#fff0c8' }, 4, 0.16), ball(196, 194, 26)], amber),
    emerald: frame('#04190f', [
      ...Array.from({ length: 5 }, (_, r) => Array.from({ length: 6 }, (_, q) => { const [x, y] = [18 + q * 46 + (r % 2) * 23, 34 + r * 42]; return Math.hypot(x - 150, y - 116) < 44 ? '' : p.poly(Array.from({ length: 6 }, (_, i) => polar(x, y, 25, 30 + i * 60)), { fill: green, opacity: 0.28, stroke: green, strokeWidth: 4 }); })),
      ...Array.from({ length: 9 }, () => { const a = rand() * 360; const [x, y] = polar(150, 116, 52 + rand() * 30, a); return p.poly([[x, y], [x + 16, y + 6], [x + 5, y + 18]], { fill: '#d8ffe8' }); }),
      p.line([[60, 214], [128, 138]], { stroke: C.white, strokeWidth: 8, strokeDasharray: '4 14', strokeLinecap: 'round' }), ball(150, 116, 34),
    ], green),
    sapphire: frame('#050f26', [beam(p, [8, 180], [120, 130], 7, 8, '#ffffff'), RAY.map((c, i) => beam(p, [130, 126], [262, 50 + i * 34], 5, 16, c)), p.circle(126, 126, 56, { fill: '#8fc4ff', opacity: 0.35, stroke: C.white, strokeWidth: 6 }), p.curve([[92, 150], [120, 112], [160, 104]], { stroke: C.white, strokeWidth: 8 }), p.circle(106, 104, 10, { fill: '#ffffff' })], blue),
    amethyst: frame('#07040f', [p.rays(128, 150, 230, 16, { fill: violet, opacity: 0.2 }, 6), p.circle(128, 150, 96, { fill: violet, opacity: 0.35 }), ...[30, 76, 180, 226].map((x) => p.poly([[x - 13, 256], [x - 11, 60], [x, 40], [x + 11, 60], [x + 13, 256]], { fill: '#1c1236', stroke: '#6a4ab0', strokeWidth: 3 })), p.circle(128, 150, 42, { fill: '#f6e8ff' }), p.star(128, 150, 74, { fill: '#ffffff' }, 4, 0.14)], violet),
    white: frame('#0a0e1e', [RAY.map((c, i) => { const [x, y] = polar(128, 134, 190, 90 + i * 72, -1); return beam(p, [x, y], [128, 134], 14, 8, c); }), p.circle(128, 134, 58, { fill: '#dfeaff', opacity: 0.35 }), p.star(128, 134, 88, { fill: '#ffffff' }, 6, 0.3), ball(128, 134, 22)], C.white),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
