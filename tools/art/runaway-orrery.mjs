// Art for The Runaway Orrery: a star chart in deep blue enamel, every line of it inlaid brass.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#050817', night: '#0a1230', deep: '#122052', blue: '#1d3478', haze: '#3a5cb0', violet: '#4a3488', teal: '#1f6f86',
  brass: '#d9a24a', brassHi: '#ffd98a', brassDk: '#7d5420', cream: '#f0e0b8', ember: '#ff9a3a', rust: '#b4552c', ice: '#a9dcf2', pink: '#d8789e', green: '#4f9a78',
};
const FONT = '"Copperplate", "Palatino Linotype", Georgia, serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const on = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

/** An engraved scale: two circles and the marks between them, every `big`th longer. k: which kit draws it. */
const scale = (k, x, y, r, wide, n, big, { color = C.brass, w = 0.14, opacity = 1 } = {}) => k.g({ stroke: color, fill: 'none', opacity },
  k.circle(x, y, r, { strokeWidth: w * 1.6 }), k.circle(x, y, r + wide, { strokeWidth: w * 1.6 }),
  range(n, (i) => k.line([on(x, y, r + (i % big ? wide * 0.5 : 0), (i * 360) / n), on(x, y, r + wide, (i * 360) / n)], { strokeWidth: i % big ? w : w * 1.7 })));

/** A figure in the stars: its points, joined by a thin line. */
const figure = (k, x, y, s, pts, joins, big = 0.42) => {
  const at = pts.map(([a, b]) => [x + a * s, y + b * s]);
  return [joins.map(([a, b]) => k.line([at[a], at[b]], { stroke: C.ice, strokeWidth: 0.12 * Math.max(1, big / 0.42), opacity: 0.55 })), at.map(([a, b], i) => k.star(a, b, i % 3 ? big : big * 1.6, { fill: C.cream }, 4, 0.3, 0))];
};

/** A planet with bands, a shadow and a rim of light, on either kit. down: +1 if y points down. */
let made = 0;
const planet = (k, x, y, r, { base, bands = [], ring, rim = C.cream, tilt = -14 }, down = 1) => {
  const id = 'disc' + ++made;
  const rnd = rng(made * 7);
  return [
    ring && k.ellipse(x, y, r * 2, r * 0.5, { fill: 'none', stroke: ring, strokeWidth: r * 0.2, opacity: 0.9 }, tilt),
    `<clipPath id="${id}">${k.circle(x, y, r)}</clipPath>`,
    k.g({ clipPath: `url(#${id})` }, k.circle(x, y, r, { fill: base }),
      bands.map(([h, w, color]) => k.curve(range(7, (i) => [x - r * 1.1 + (i * r * 2.2) / 6, y - down * r * (h + 0.05 * Math.sin(i * 1.9 + rnd() * 2)) + (i - 3) * r * 0.05]), { stroke: color, strokeWidth: r * w })),
      k.circle(x + r * 0.42, y + down * r * 0.36, r * 1.18, { fill: 'none', stroke: C.ink, strokeWidth: r * 0.75, opacity: 0.38 })),
    k.circle(x, y, r, { fill: 'none', stroke: rim, strokeWidth: r * 0.05, opacity: 0.8 }),
    // the front half of its ring lies over it
    ring && `<clipPath id="${id}f">${down > 0 ? k.rect(x - r * 2.4, y, r * 4.8, r * 2) : k.rect(x - r * 2.4, y - r * 2, r * 4.8, r * 2)}</clipPath>` + k.g({ clipPath: `url(#${id}f)` }, k.ellipse(x, y, r * 2, r * 0.5, { fill: 'none', stroke: ring, strokeWidth: r * 0.2 }, tilt)),
  ];
};
const BOLLO = { base: '#c98a4c', bands: [[0.62, 0.16, '#8a4f28'], [0.3, 0.2, '#e8c08a'], [0.02, 0.14, '#a3592c'], [-0.28, 0.2, '#ecca98'], [-0.6, 0.18, '#8a4f28']] };
const FROSTEL = { base: '#8cc8e6', bands: [[0.55, 0.12, '#dff3fb'], [0.1, 0.08, '#4f8fc0'], [-0.2, 0.1, '#e6f7ff'], [-0.55, 0.1, '#4f8fc0']], rim: '#e6f7ff' };

/** A comet: its head at x, y, its tail towards `to`. */
const comet = (k, x, y, to, r, color = C.ice) => [
  k.ribbon([[x, y], [(x + to[0]) / 2 + r * 0.6, (y + to[1]) / 2 + r * 0.9], to], r * 2.1, 0.02, { fill: color, opacity: 0.28 }),
  k.ribbon([[x, y], [(x + to[0]) / 2, (y + to[1]) / 2 + r * 0.4], [to[0] + r * 0.6, to[1] - r]], r * 1.3, 0.02, { fill: color, opacity: 0.45 }),
  k.circle(x, y, r, { fill: color }), k.circle(x - r * 0.25, y, r * 0.55, { fill: C.cream }),
];

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(5);
  const [B, F] = T.wells;
  const sun = T.kickers[0];
  const ring = { x: 37, y: 58.5, r: 7.4 };
  const clock = T.clocks[0];
  const blot = (x, y, rx, ry, color, o, rot = 0) => k.ellipse(x, y, rx, ry, { fill: color, opacity: o, filter: 'url(#soft)' }, rot);
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.night }),
    k.circle(26, 80, 28.5, { fill: 'url(#sky)' }),
    blot(10, 92, 11, 5, C.violet, 0.75, 30), blot(44, 95, 9, 5, C.teal, 0.6, -30), blot(20, 66, 12, 5, C.violet, 0.55, 12), blot(46, 70, 6, 11, C.violet, 0.5), blot(10, 47, 9, 8, C.teal, 0.45), blot(38, 40, 13, 5, C.violet, 0.45, -8), blot(26, 14, 20, 8, C.blue, 0.7),
    k.stars(rnd, 260, [1, 2, 51, 107], { color: C.cream, max: 0.24 }),
    // the edge of the sky, with its degrees
    scale(k, 26, 80, 23.7, 1.5, 144, 6, { opacity: 0.85 }), k.circle(26, 80, 19.6, { fill: 'none', stroke: C.brass, strokeWidth: 0.16, strokeDasharray: '1.2 0.6', opacity: 0.7 }),
    range(24, (i) => i % 2 === 0 && k.text(...on(26, 80, 22.7, i * 15), String(i * 15), { size: 0.95, rot: i * 15 - 90, fill: C.brassHi, font: FONT, opacity: 0.85 })),
    k.g({ stroke: C.brass, strokeWidth: 0.12, fill: 'none', opacity: 0.5 }, range(12, (i) => k.line([on(26, 80, 4, i * 30 + 15), on(26, 80, 23.7, i * 30 + 15)])), k.ellipse(26, 80, 23, 13, {}, 23), k.ellipse(26, 80, 23, 13, {}, -23)),
    // the roads of the ball round either planet
    [[B, C.ember], [F, C.ice]].map(([w, c]) => [k.circle(w.x, w.y, w.r * 0.9, { fill: c, opacity: 0.07 }), [0.42, 0.62, 0.84].map((f, i) => k.circle(w.x, w.y, w.r * f, { fill: 'none', stroke: c, strokeWidth: 0.22 + i * 0.06, strokeDasharray: i % 2 ? '0.2 0.9' : '3 0.8', strokeLinecap: 'round', opacity: 0.8 })),
      range(3, (i) => { const [x, y] = on(w.x, w.y, w.r * 0.62, 40 + i * 120); return k.poly([on(x, y, 1, 130 + i * 120), on(x, y, 0.8, 20 + i * 120), on(x, y, 0.8, 240 + i * 120)], { fill: c, opacity: 0.85 }); })]),
    // the sun
    k.rays(sun.x, sun.y, 8.4, 16, { fill: C.ember, opacity: 0.5 }, 0, 0.45), k.rays(sun.x, sun.y, 6.4, 16, { fill: C.brassHi, opacity: 0.55 }, 11, 0.4), k.circle(sun.x, sun.y, 4.6, { fill: C.rust }), k.circle(sun.x, sun.y, 4.6, { fill: 'none', stroke: C.brassHi, strokeWidth: 0.3 }),
    // figures in the stars, each of our own
    figure(k, 9.5, 62.5, 1, [[0, 0], [2, 1.6], [4.2, 1.4], [5.8, -0.6], [3.6, -1.6], [1.6, -1.2]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]),
    figure(k, 45.4, 84, 1, [[0, 6], [2.6, 3.2], [1, 0], [3, -3.4], [1.4, -6.6]], [[0, 1], [1, 2], [2, 3], [3, 4]]),
    comet(k, 24.6, 52.4, [15.4, 63], 1.7),
    // the dial round the clock, and long hands from it
    k.circle(clock.x, clock.y, 14.6, { fill: C.deep, opacity: 0.55 }), scale(k, clock.x, clock.y, 8.8, 1.1, 120, 10, { opacity: 0.9 }), k.circle(clock.x, clock.y, 14.6, { fill: 'none', stroke: C.brass, strokeWidth: 0.16, strokeDasharray: '1.6 0.7', opacity: 0.6 }),
    k.g({ stroke: C.brass, strokeWidth: 0.14, opacity: 0.45 }, range(24, (i) => k.line([on(clock.x, clock.y, 12.9, i * 15), on(clock.x, clock.y, 14.6, i * 15)]))),
    range(3, (i) => k.circle(26, 2, 6 + i * 4.4, { fill: 'none', stroke: C.brass, strokeWidth: 0.16, opacity: 0.4 })), k.rays(26, 2, 5, 12, { fill: C.brass, opacity: 0.35 }),
    planet(k, 47.4, 37.6 + 3.2, 1.5, FROSTEL, -1), planet(k, 9, 38.6, 1.7, { ...BOLLO, ring: C.cream }, -1),
  ];
  const label = (x, y, str, size, o = {}) => k.text(x, y, str, { size, fill: C.cream, font: FONT, stroke: C.ink, strokeWidth: size * 0.28, paintOrder: 'stroke', spacing: size * 0.1, ...o });
  const front = [
    // Thimble: meadows, a pond and a path, as seen from high above
    k.circle(ring.x, ring.y, ring.r, { fill: '#2f6e58' }), blot(34, 62.4, 3.4, 1.8, '#6fae74', 0.7, 20), blot(40.4, 57, 2.6, 2.2, '#24584e', 0.9), k.ellipse(38.6, 61.6, 1.7, 0.9, { fill: '#3f8fb4', stroke: C.cream, strokeWidth: 0.12 }, -12),
    k.curve([[37, 53.4], [36.2, 55.6], [37.8, 57.8], [36.8, 60], [37, 63]], { stroke: '#d8bd84', strokeWidth: 0.7, strokeDasharray: '0.9 0.25', strokeLinecap: 'butt' }),
    range(26, () => { const a = rnd() * 360; const r = 1.6 + rnd() * 4.6; const [x, y] = on(ring.x, ring.y + 0.6, r, a); return k.circle(x, y, 0.2 + rnd() * 0.16, { fill: rnd() < 0.5 ? '#e9a0b8' : C.cream, opacity: 0.8 }); }),
    k.circle(37, 52.2, 1.35, { fill: C.ink }), k.circle(37, 52.2, 1.35, { fill: 'none', stroke: C.brass, strokeWidth: 0.25 }),
    k.arcText('nBollo', B.x, B.y, B.r * 0.72, 'GREAT BOLLO', { size: 1.5, mid: 250, under: true, fill: C.brassHi, font: FONT, spacing: 0.35, stroke: C.ink, strokeWidth: 0.35, paintOrder: 'stroke' }),
    k.arcText('nFrost', F.x, F.y, F.r * 0.72, 'FROSTEL', { size: 1.5, mid: 300, under: true, fill: C.ice, font: FONT, spacing: 0.35, stroke: C.ink, strokeWidth: 0.35, paintOrder: 'stroke' }),
    label(20.6, 46.4, 'THE RUNAWAY ORRERY', 1.3, { fill: C.brassHi }),
    k.arcText('nThimble', ring.x, ring.y, ring.r + 1.1, 'THIMBLE  \u2022  FOR PEAS ONLY', { size: 1.05, mid: 128, fill: C.pink, font: FONT, spacing: 0.2, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }),
  ];
  const defs = [k.rad('sky', [[0, C.blue], [0.6, C.deep], [1, C.night]]), k.blur('soft', 2.6)];
  return playfield({ table: T, rules, defs, back, front, style: { plate: C.ink, text: C.cream, accent: C.brass, accent2: '#6fb4dc', ink: C.ink, font: FONT }, marks: {
    shotRimL: { size: 0.95 }, shotBollo: { hide: true }, shotFrostel: { hide: true }, shotSun: { size: 0.95 }, shotKey: { size: 0.95 }, story: { hide: true }, extra: { side: -1 },
  } });
}

// ---- pictures: pixels, y down --------------------------------------------------------------------
const line = { stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' };
const gear = (x, y, r, n, a, hole = 0.4) => [P.poly(range(n * 4, (i) => on(x, y, r * (i % 4 < 2 ? 1.14 : 0.94), ((i + 0.5) * 360) / (n * 4))), a), P.circle(x, y, r * 0.7, { fill: C.brassDk, opacity: 0.6 }), range(5, (i) => P.line([[x, y], on(x, y, r * 0.8, i * 72)], { stroke: a.fill, strokeWidth: r * 0.16 })), P.circle(x, y, r * hole * 0.5, { ...a })];

/** The machine itself, running off on three brass legs: about 300 wide around the sun at 0, 0. */
const runaway = () => {
  const leg = (pts) => [P.line(pts, { stroke: C.ink, strokeWidth: 19, strokeLinejoin: 'round', strokeLinecap: 'round' }), P.line(pts, { stroke: C.brass, strokeWidth: 11, strokeLinejoin: 'round', strokeLinecap: 'round' }), pts.slice(0, 2).map(([x, y]) => P.circle(x, y, 9, { fill: C.brassHi, ...line, strokeWidth: 3 }))];
  const hoop = (rx, ry, rot, w = 9) => [P.ellipse(0, 0, rx, ry, { fill: 'none', stroke: C.ink, strokeWidth: w + 6 }, rot), P.ellipse(0, 0, rx, ry, { fill: 'none', stroke: C.brass, strokeWidth: w }, rot), P.ellipse(0, 0, rx, ry, { fill: 'none', stroke: C.brassHi, strokeWidth: w * 0.25 }, rot)];
  const arm = (x, y) => [P.line([[0, 0], [x, y]], { stroke: C.ink, strokeWidth: 11 }), P.line([[0, 0], [x, y]], { stroke: C.brassHi, strokeWidth: 5 })];
  return [
    leg([[-18, 78], [-62, 112], [-118, 96], [-134, 112]]), leg([[4, 80], [-4, 130], [-40, 158], [-58, 150]]), leg([[24, 76], [72, 104], [92, 150], [118, 148]]),
    P.poly([[-52, 62], [52, 62], [36, 92], [-36, 92]], { fill: C.brass, ...line }), gear(-20, 76, 15, 10, { fill: C.brassHi, stroke: C.ink, strokeWidth: 2 }), gear(16, 76, 19, 12, { fill: '#c88a3a', stroke: C.ink, strokeWidth: 2 }),
    hoop(136, 48, 18), hoop(118, 104, -32, 7),
    arm(-128, -36), arm(104, -62), arm(66, 44),
    P.rays(0, 0, 64, 16, { fill: C.ember }, 0, 0.5), P.circle(0, 0, 41, { fill: C.brassHi, ...line }), P.circle(-15, -6, 5.5, { fill: C.ink }), P.circle(15, -6, 5.5, { fill: C.ink }), P.curve([[-17, 10], [0, 23], [17, 10]], { stroke: C.ink, strokeWidth: 5 }),
    planet(P, -128, -36, 27, { ...BOLLO, ring: C.cream }), planet(P, 104, -62, 21, FROSTEL), planet(P, 66, 44, 13, { base: C.pink, bands: [[0.1, 0.3, '#f0b0c8']] }),
  ];
};

function paintBackglass() {
  const rnd = rng(21);
  const defs = [P.lin('bgSky', [[0, '#050a24'], [0.55, '#1c2f74'], [1, '#5a3a86']]), P.rad('bgGlow', [[0, C.brassHi, 0.95], [0.4, C.ember, 0.4], [1, C.ember, 0]]), P.blur('titleGlow', 9), P.blur('haze', 22)];
  const tower = [P.poly([[86, 400], [96, 316], [214, 316], [224, 400]], { fill: '#0c1536' }), P.poly([...range(13, (i) => on(155, 318, 62, 180 + i * 15))], { fill: '#142252', stroke: C.brass, strokeWidth: 3 }), P.poly([[150, 318], [140, 262], [170, 262], [176, 318]], { fill: C.ember, opacity: 0.85 }), P.line([[158, 296], [110, 224]], { stroke: C.brass, strokeWidth: 15 }), P.line([[118, 236], [104, 214]], { stroke: C.brassHi, strokeWidth: 21 })];
  return backglass(defs, [
    P.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }), P.g({ filter: 'url(#haze)', opacity: 0.6 }, P.ellipse(260, 170, 230, 60, { fill: C.violet }, 14), P.ellipse(720, 260, 280, 70, { fill: C.teal }, -10)),
    P.stars(rnd, 210, [0, 0, 1024, 400], { color: '#fff3d8', min: 0.8, max: 3.6 }),
    P.g({ opacity: 0.5 }, scale(P, 512, 236, 330, 18, 180, 5, { w: 1.2 }), P.circle(512, 236, 262, { fill: 'none', stroke: C.brass, strokeWidth: 1.6, strokeDasharray: '14 8' })),
    planet(P, 905, 128, 116, { ...BOLLO, ring: '#f0d8a4', tilt: 16 }), planet(P, 92, 96, 54, FROSTEL),
    comet(P, 392, 116, [170, 188], 15), P.g({ transform: 'translate(-60 44) scale(0.94)' }, tower),
    P.g({ transform: 'translate(604 206) rotate(7) scale(0.98)' }, P.circle(0, 0, 190, { fill: 'url(#bgGlow)' }), runaway()),
    // the ball on its way round the room
    P.curve([[690, 330], [806, 306], [880, 262], [842, 232], [760, 256]], { stroke: C.ice, strokeWidth: 5, strokeDasharray: '2 13' }), P.circle(690, 330, 23, { fill: '#c9d2de', ...line, strokeWidth: 4 }), P.circle(682, 321, 7, { fill: '#ffffff' }),
    P.poly([[0, 402], [120, 380], [330, 396], [560, 384], [800, 398], [1024, 378], [1024, 660], [0, 660]], { fill: '#080e28' }), P.line([[0, 402], [120, 380], [330, 396], [560, 384], [800, 398], [1024, 378]], { stroke: C.brass, strokeWidth: 3 }),
    title(P, 'THE RUNAWAY', 512, 44, 46, { fill: '#ffe2a6', stroke: C.ink, font: FONT, glow: C.ember, spacing: 8 }), title(P, 'ORRERY', 286, 268, 74, { fill: '#ffcf7a', stroke: C.ink, font: FONT, glow: C.ember, spacing: 7 }),
    P.g({ opacity: 0.6 }, scale(P, 512, 760, 300, 16, 180, 5, { w: 1.2 }), scale(P, 512, 760, 210, 10, 120, 5, { w: 1.2 })),
  ]);
}

function chapters() {
  const frame = (bg, body, edge = C.brass) => picture([P.rad('bgGlow', [[0, C.brassHi, 0.95], [1, C.ember, 0]])], [P.rect(0, 0, 256, 256, { fill: bg }), P.stars(rng(9), 40, [4, 4, 252, 252], { min: 0.7, max: 2.6 }), body, P.rect(5, 5, 246, 246, { rx: 14, fill: 'none', stroke: edge, strokeWidth: 9 })]);
  const ball = (x, y, r, fill = '#c9d2de') => [P.circle(x, y, r, { fill, ...line }), P.circle(x - r * 0.35, y - r * 0.38, r * 0.3, { fill: '#ffffff' })];
  return {
    bollo: frame('#2a1410', [planet(P, 128, 104, 74, { ...BOLLO, ring: C.cream }), ball(128, 214, 22), P.poly([[84, 196], [100, 226], [68, 226]], { fill: C.ember }), P.poly([[172, 196], [188, 226], [156, 226]], { fill: C.ember })], C.ember),
    wisp: frame('#1a2140', [P.circle(74, 218, 84, { fill: '#c4c9d2', ...line }), [[40, 176, 13], [88, 186, 18], [66, 218, 9]].map(([x, y, r]) => P.circle(x, y, r, { fill: '#8f97a8' })), P.curve([[62, 122], [92, 56], [150, 42], [196, 86]], { stroke: C.ice, strokeWidth: 7, strokeDasharray: '3 15' }), ball(198, 92, 25)], '#c9d2dc'),
    kite: frame('#241a48', [comet(P, 180, 82, [26, 206], 30, '#c8b0ff'), P.curve([[204, 150], [196, 208], [128, 222], [92, 196]], { stroke: C.brassHi, strokeWidth: 11 }), P.poly([[72, 186], [106, 176], [94, 212]], { fill: C.brassHi })], '#b89aff'),
    frost: frame('#10304a', [planet(P, 150, 96, 62, FROSTEL), P.poly([[0, 196], [256, 158], [256, 256], [0, 256]], { fill: C.ice, ...line }), P.curve([[20, 206], [80, 197], [128, 189]], { stroke: '#ffffff', strokeWidth: 6 }), ball(160, 158, 25, '#dff3fb')], C.ice),
    thimble: frame('#3a1830', [P.circle(128, 108, 62, { fill: C.brass, ...line }), P.poly([[104, 136], [152, 136], [172, 226], [84, 226]], { fill: C.brass, ...line }), P.circle(128, 104, 36, { fill: '#0c1230' }), P.poly([[114, 126], [142, 126], [154, 204], [102, 204]], { fill: '#0c1230' }), P.circle(128, 176, 21, { fill: C.green }), ball(128, 148, 8)], C.pink),
    align: frame('#120a2c', [P.circle(128, 128, 120, { fill: 'url(#bgGlow)' }), P.line([[128, 14], [128, 244]], { stroke: C.brassHi, strokeWidth: 5 }), P.circle(128, 42, 15, { fill: C.pink, ...line }), planet(P, 128, 92, 25, FROSTEL), P.rays(128, 144, 34, 12, { fill: C.ember }), P.circle(128, 144, 21, { fill: C.brassHi, ...line }), planet(P, 128, 206, 31, { ...BOLLO, ring: C.cream })], C.brassHi),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
