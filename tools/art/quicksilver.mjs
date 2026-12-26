// Art for Quicksilver: the engine room of the survey ship Lantern Moth. Deck plates in deep navy, chrome pipes, instruments
// that glow teal, amber where it is dangerous, and beads of liquid metal wherever they should not be.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#02040a', void: '#04070f', navy: '#0b1a33', deck: '#0f2140', plate: '#06101f', steel: '#1d2f4c', line: '#2f4a72', rivet: '#51688c',
  chrome: '#dfe6ee', chromeDk: '#5d6c80', teal: '#3ff0d8', tealDk: '#0f6e66', amber: '#ffb23a', amberDk: '#8a4f12', ice: '#bfe9ff', white: '#ffffff', rose: '#ff8fb0',
};
const FONT = 'Futura, "Century Gothic", "Trebuchet MS", sans-serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const on = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** What every picture is painted with. */
const paints = (k) => [
  k.rad('chrome', [[0, '#ffffff'], [0.22, '#eef4fb'], [0.55, '#93a5bd'], [0.82, '#2a3850'], [1, '#0a1220']], { cx: 0.34, cy: 0.3, r: 0.78 }),
  k.rad('tealGlow', [[0, C.teal, 0.55], [0.5, C.teal, 0.16], [1, C.teal, 0]]),
  k.rad('amberGlow', [[0, C.amber, 0.5], [0.5, C.amber, 0.14], [1, C.amber, 0]]),
  k.rad('iceGlow', [[0, C.ice, 0.5], [0.5, C.ice, 0.14], [1, C.ice, 0]]),
  k.lin('pipe', [[0, '#f4f8fd'], [0.3, '#aab8cc'], [0.62, '#55647c'], [1, '#18233a']]),
  k.blur('soft', 2.2),
  k.blur('titleGlow', 9),
];

/** A bead of quicksilver. up: +1 where y points up the table, -1 on a picture. */
const bead = (k, x, y, r, up = -1) => [
  k.ellipse(x + r * 0.12, y - up * r * 0.2, r * 1.02, r * 0.92, { fill: C.ink, opacity: 0.45 }),
  k.circle(x, y, r, { fill: 'url(#chrome)' }),
  k.ellipse(x - r * 0.34, y + up * r * 0.4, r * 0.3, r * 0.17, { fill: '#fff', opacity: 0.92 }, up * 28),
  k.circle(x + r * 0.3, y - up * r * 0.42, r * 0.34, { fill: C.teal, opacity: 0.18 }),
];
/** A puddle of it: a few beads that have run into each other. */
const puddle = (k, x, y, s, up, spots) => spots.map(([dx, dy, r]) => bead(k, x + dx * s, y + dy * s, r * s, up));

/** A band of warning stripes from a to b, w wide. */
const hazard = (k, a, b, w, n = 8) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const nn = [-d[1], d[0]];
  const at = (s, o) => [a[0] + d[0] * s + nn[0] * o, a[1] + d[1] * s + nn[1] * o];
  const step = len / n;
  return [
    k.poly([at(0, -w / 2), at(len, -w / 2), at(len, w / 2), at(0, w / 2)], { fill: C.ink, opacity: 0.9 }),
    range(n, (i) => k.poly([at(i * step, -w / 2), at(i * step + step * 0.5, -w / 2), at(Math.min(len, i * step + step), w / 2), at(i * step + step * 0.5, w / 2)], { fill: C.amber, opacity: 0.9 })),
    k.poly([at(0, -w / 2), at(len, -w / 2), at(len, w / 2), at(0, w / 2)], { fill: 'none', stroke: C.amber, strokeWidth: 0.12 }),
  ];
};
/** A name on a dark plate. */
const tag = (k, x, y, str, size, rot = 0, color = C.ice) => {
  const w = str.length * size * 0.72 + size * 1.2;
  return [k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` }, k.rect(x - w / 2, y - size * 0.82, w, size * 1.64, { rx: size * 0.82, fill: C.plate, opacity: 0.8 })), k.text(x, y, str, { size, rot, fill: color, font: FONT, spacing: size * 0.08 })];
};

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(11);
  const wallOf = (id) => T.walls.find((w) => w.id === id).pts;
  const shear = T.splitters[0];
  const coil = T.magnets[0];
  const [shellL, shellR, liningL, liningR] = ['shearL', 'shearR', 'pipeL', 'pipeR'].map(wallOf);
  const edge = [shear.x, shear.y];
  const crotch = [...liningL, shellL[5], ...[...liningR].reverse()];
  const stem = [shellL[0], shellL[1], shellL[2], edge, shellR[2], shellR[1], shellR[0]];
  const pipes = [[shellL, liningL], [shellR, liningR]].map(([s, l]) => [s[2], s[3], s[4], l[1], l[0], edge]);
  const bank = wallOf('panel');
  const blot = (x, y, rx, ry, fill, o = 1, rot = 0) => k.ellipse(x, y, rx, ry, { fill, opacity: o }, rot);

  const plates = [];
  for (let y = 4; y < 108; y += 9) {
    plates.push(k.line([[0, y], [52, y]], { stroke: C.line, strokeWidth: 0.14, opacity: 0.55 }));
    const shift = (Math.round(y / 9) % 2) * 6.5;
    for (let x = shift; x <= 52; x += 13) {
      plates.push(k.line([[x, y], [x, y + 9]], { stroke: C.line, strokeWidth: 0.14, opacity: 0.55 }));
      for (const [dx, dy] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) plates.push(k.circle(x + dx, y + dy, 0.13, { fill: C.rivet, opacity: 0.6 }));
    }
  }
  // a chrome pipe that runs along the points, with its flanges
  const run = (pts, w = 1.5) => [
    k.curve(pts, { stroke: C.ink, strokeWidth: w + 0.5, opacity: 0.7 }),
    k.curve(pts, { stroke: '#4a5a74', strokeWidth: w }),
    k.curve(pts, { stroke: '#9fb0c8', strokeWidth: w * 0.6 }),
    k.curve(pts, { stroke: '#f2f7fc', strokeWidth: w * 0.18, opacity: 0.9 }),
    k.along(pts, 3).map(([x, y]) => [k.circle(x, y, w * 0.72, { fill: '#56667f', stroke: C.ink, strokeWidth: 0.1 }), k.circle(x, y, w * 0.34, { fill: '#c9d4e2' })]),
  ];
  const window = { x: 26, y: 97.5, r: 12.6 };
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#deck)' }),
    plates,
    // the window over the top lanes: the planet they are surveying, and the stars
    `<clipPath id="port">${k.circle(window.x, window.y, window.r)}</clipPath>`,
    k.g({ clipPath: 'url(#port)' },
      k.circle(window.x, window.y, window.r, { fill: '#030611' }),
      k.stars(rnd, 70, [13, 85, 39, 110], { color: '#e9f4ff', max: 0.22 }),
      k.circle(13.5, 110, 14, { fill: '#123a5c' }), k.circle(13.5, 110, 14, { fill: 'none', stroke: '#2e86a8', strokeWidth: 0.5, opacity: 0.8 }),
      k.ellipse(13.5, 105.5, 13, 1.1, { fill: '#1f6f86', opacity: 0.7 }, -8), k.ellipse(14.5, 102.3, 9.5, 0.8, { fill: '#43b8c8', opacity: 0.55 }, -8), k.ellipse(12, 99.4, 6, 0.5, { fill: '#8fe6ea', opacity: 0.4 }, -8),
      k.ellipse(36, 90.5, 7.5, 1.6, { fill: C.teal, opacity: 0.1 }, 20)),
    k.circle(window.x, window.y, window.r, { fill: 'none', stroke: '#16243c', strokeWidth: 1.5 }),
    k.circle(window.x, window.y, window.r, { fill: 'none', stroke: '#8fa1ba', strokeWidth: 0.34 }),
    k.circle(window.x, window.y, window.r + 0.75, { fill: 'none', stroke: '#33486a', strokeWidth: 0.2 }),
    range(20, (i) => k.circle(...on(window.x, window.y, window.r, i * 18 + 9), 0.2, { fill: '#c9d4e2' })),
    k.arcText('shipName', window.x, window.y, window.r + 1.55, 'S.V. LANTERN MOTH', { size: 1.05, mid: 270, under: true, fill: C.ice, font: FONT, spacing: 0.3, opacity: 0.85 }),
    // light from the instruments
    blot(coil.x, coil.y, 15, 15, 'url(#tealGlow)'),
    blot(shear.x, 71, 17, 15, 'url(#iceGlow)', 0.8),
    T.cannons.map((c) => blot(c.x, c.y, 11, 11, 'url(#amberGlow)', 0.9)),
    // pipes along the deck
    run([[1.6, 100], [2.4, 92], [6.5, 82], [3.2, 74]], 1.3), run([[50.4, 100], [49.6, 92], [47, 83], [48.6, 75]], 1.3),
    run([[2.2, 55], [3.5, 49], [7, 46.5]], 1.1), run([[49.8, 55], [48.5, 49], [45, 46.5]], 1.1),
    run([[15.6, 16.6], [18, 24], [16.2, 31.5]], 1), run([[36.4, 16.6], [34, 24], [35.8, 31.5]], 1),
    // where the injectors sweep
    T.cannons.map((c) => {
      const [a0, a1] = [Math.min(c.fromDeg, c.toDeg), Math.max(c.fromDeg, c.toDeg)];
      return [
        k.wedge(c.x, c.y, 17.5, a0, a1, { fill: C.amber, opacity: 0.07 }),
        range(9, (i) => k.line([on(c.x, c.y, 8.4, a0 + ((a1 - a0) * i) / 8), on(c.x, c.y, i % 4 ? 9.3 : 10.2, a0 + ((a1 - a0) * i) / 8)], { stroke: C.amber, strokeWidth: 0.16, opacity: 0.75 })),
        k.line(range(21, (i) => on(c.x, c.y, 17.5, a0 + ((a1 - a0) * i) / 20)), { stroke: C.amber, strokeWidth: 0.16, strokeDasharray: '0.7 0.6', opacity: 0.6 }),
      ];
    }),
    // the coil: windings round the story ring, and the gauge of beads over it
    range(4, (i) => k.circle(coil.x, coil.y, 10.5 + i * 0.5, { fill: 'none', stroke: i % 2 ? '#c8783a' : '#8a4a1e', strokeWidth: 0.3, strokeDasharray: '2.6 6.1 10.4 6.1', opacity: 0.75 })),
    range(36, (i) => (i < 4 || i > 14) && k.line([on(coil.x, coil.y, 10.3, i * 10), on(coil.x, coil.y, 12.3, i * 10)], { stroke: C.tealDk, strokeWidth: 0.2, opacity: 0.8 })),
    T.lamps.filter((l) => l.group === 'beads').map((l, i) => {
      const a = (Math.atan2(l.y - coil.y, l.x - coil.x) * 180) / Math.PI;
      return [k.circle(l.x, l.y, 1.15, { fill: C.plate, opacity: 0.85 }), k.circle(l.x, l.y, 1.15, { fill: 'none', stroke: C.ice, strokeWidth: 0.12, opacity: 0.7 }), k.text(...on(coil.x, coil.y, 11.2, a), String(i + 1), { size: 0.8, rot: a - 90, fill: C.ice, font: FONT, opacity: 0.85 })];
    }),
    // the Shear: its floor, the plate between the pipes, and a warning at the mouth
    k.poly(stem, { fill: '#162a4a' }), pipes.map((p) => k.poly(p, { fill: '#1b3558' })),
    k.poly(crotch, { fill: '#081426' }), k.poly(crotch, { fill: 'none', stroke: C.ice, strokeWidth: 0.14, opacity: 0.6 }),
    range(2, (i) => k.line([[shear.x - 1.1, 65.6 + i * 1.8], [shear.x, 66.7 + i * 1.8], [shear.x + 1.1, 65.6 + i * 1.8]], { stroke: C.ice, strokeWidth: 0.28, opacity: 0.35 + i * 0.2 })),
    pipes.map((p, s) => range(3, (i) => { const [x, y] = mix(mix(p[0], p[1], 0.3 + i * 0.22), mix(p[5], p[3], 0.3 + i * 0.22), 0.5); return k.star(x, y, 0.42, { fill: C.teal, opacity: 0.5 + i * 0.15 }, 3, 0.5, s ? 55 : 125); })),
    hazard(k, [16.9, 55], [20.3, 56], 1, 5), hazard(k, [31.7, 56], [35.1, 55], 1, 5),
    // the breaker panel
    hazard(k, [bank[0][0] + 1.4, bank[0][1] - 5.2], [bank[1][0] - 1.6, bank[1][1] - 6.3], 1, 9),
    // quicksilver where it should not be
    puddle(k, 11.6, 56.4, 1, 1, [[0, 0, 0.8], [1.1, 0.5, 0.5], [-0.9, 0.7, 0.36], [0.5, -1, 0.3]]),
    puddle(k, 43, 52, 1, 1, [[0, 0, 0.7], [-1, 0.6, 0.45], [0.9, 0.8, 0.3]]),
    puddle(k, 20.4, 24.6, 1, 1, [[0, 0, 0.55], [0.9, -0.3, 0.3]]), puddle(k, 32, 26, 1, 1, [[0, 0, 0.5], [-0.8, 0.5, 0.28], [0.3, 0.9, 0.2]]),
    puddle(k, 17, 80.6, 1, 1, [[0, 0, 0.5], [0.8, 0.5, 0.3]]), puddle(k, 37.6, 55, 1, 1, [[0, 0, 0.4], [0.6, -0.5, 0.25]]),
    // the lane beside the turbine: which way the coolant runs
    range(3, (i) => k.line([[39.4, 69.5 + i * 2.6], [40.75, 70.9 + i * 2.6], [42.1, 69.5 + i * 2.6]], { stroke: '#ffe14a', strokeWidth: 0.3, opacity: 0.3 + i * 0.2 })),
  ];
  const front = [
    k.text(shear.x, shear.y + 7.5, 'THE', { size: 0.75, fill: C.ice, font: FONT, spacing: 0.4, opacity: 0.9 }),
    k.text(shear.x, shear.y + 5.9, 'SHEAR', { size: 1.25, fill: C.white, font: FONT, spacing: 0.2 }),
    tag(k, 2.7, 46.8, 'PORT GAUGE', 0.8, 90, C.rose), tag(k, 49.3, 46.8, 'STBD GAUGE', 0.8, 90, C.rose),
    T.cannons.map((c, i) => tag(k, c.x + (i ? 0.9 : -0.9), c.y + 12.6, 'INJECTOR', 0.8, 0, C.amber)),
    tag(k, (bank[0][0] + bank[1][0]) / 2 + 2.4, (bank[0][1] + bank[1][1]) / 2 - 8.1, 'WHOLE BALLS ONLY', 0.72, 21.5, C.amber),
    tag(k, shear.x, 56.8, 'CUT', 0.7, 0, C.ice),
  ];
  const hide = Object.fromEntries(['shotShear', 'shotWhole', 'shotCapL', 'shotCapR', 'shotGaugeL', 'shotGaugeR', 'injL', 'injR', 'shotCoil', 'shotPumps', 'bead3', 'bead8'].map((id) => [id, { hide: true }]));
  return playfield({
    table: T, rules, back, front,
    defs: [...paints(k), k.lin('deck', [[0, '#0d2244'], [0.45, '#0a1830'], [1, '#050b18']])],
    style: { ink: C.ink, accent: C.teal, accent2: C.amber, text: '#e6f4ff', plate: C.plate, font: FONT },
    marks: { ...hide, shotRamp: { dx: 0.9 }, story: { size: 1.15 } },
  });
}

/** The Lantern Moth: a slim hull, two radiator wings like a moth's, and the lantern of her drive at the stern. */
const ship = (x, y, s) => P.g({ transform: `translate(${x} ${y}) scale(${s}) rotate(-12)` },
  // the drive: a lantern of teal light, and what it leaves behind
  P.ellipse(-178, 0, 130, 26, { fill: 'url(#tealGlow)' }),
  P.poly([[-96, -13], [-230, -5], [-300, 0], [-230, 5], [-96, 13]], { fill: C.teal, opacity: 0.35 }),
  P.poly([[-96, -7], [-190, 0], [-96, 7]], { fill: '#eafffb', opacity: 0.85 }),
  // wings: radiators on a lattice, glowing where they are hot
  [-1, 1].map((w) => [
    P.poly([[-40, w * 12], [-92, w * 96], [-30, w * 118], [36, w * 84], [44, w * 14]], { fill: '#0e1c33', stroke: '#8fa1ba', strokeWidth: 2.2, strokeLinejoin: 'round' }),
    range(5, (i) => P.line([[-34 + i * 17, w * 14], [-78 + i * 26, w * (98 + (i > 2 ? (2 - i) * 9 : i * 6))]], { stroke: C.amber, strokeWidth: 3.2, opacity: 0.35 + 0.12 * i })),
    P.line([[-66, w * 55], [40, w * 49]], { stroke: '#8fa1ba', strokeWidth: 1.6 }), P.line([[-84, w * 84], [38, w * 72]], { stroke: '#8fa1ba', strokeWidth: 1.6 }),
  ]),
  // the hull
  P.poly([[-100, -17], [-60, -22], [70, -20], [128, -10], [150, 0], [128, 10], [70, 20], [-60, 22], [-100, 17]], { fill: 'url(#hull)', stroke: '#0a1220', strokeWidth: 2, strokeLinejoin: 'round' }),
  P.poly([[-100, -17], [-60, -22], [70, -20], [128, -10], [150, 0], [60, -6], [-100, -5]], { fill: '#ffffff', opacity: 0.2 }),
  P.rect(-112, -20, 14, 40, { rx: 4, fill: '#33445e', stroke: '#0a1220', strokeWidth: 2 }),
  range(6, (i) => P.circle(-34 + i * 18, 0, 3.4, { fill: i === 5 ? C.amber : '#9ff5e8' })),
  P.line([[80, -19], [80, 19]], { stroke: '#0a1220', strokeWidth: 1.6 }), P.line([[-10, -21], [-10, 21]], { stroke: '#0a1220', strokeWidth: 1.6 }),
  P.poly([[112, -4], [138, -1], [138, 1], [112, 4]], { fill: '#0a1c30' }),
  P.line([[100, -14], [122, -40]], { stroke: '#c9d4e2', strokeWidth: 1.6 }), P.circle(123, -42, 3.6, { fill: C.amber }));

/** Plink, seen from the front, at any size. */
const drone = (x, y, s, { jar = true } = {}) => P.g({ transform: `translate(${x} ${y}) scale(${s})` },
  P.ellipse(0, -58, 70, 9, { fill: '#9fb0c8', opacity: 0.45 }), P.ellipse(0, -58, 70, 9, { fill: 'none', stroke: '#e9f0f8', strokeWidth: 2.5 }),
  P.rect(-5, -60, 10, 22, { rx: 3, fill: '#6b7c94' }),
  P.line([[16, -40], [30, -78]], { stroke: '#c9d4e2', strokeWidth: 2.4 }), P.circle(31, -81, 5.5, { fill: C.amber }), P.circle(31, -81, 11, { fill: 'url(#amberGlow)' }),
  P.circle(0, 0, 46, { fill: 'url(#chrome)', stroke: '#0a1220', strokeWidth: 2.5 }),
  P.ellipse(0, 2, 37, 21, { fill: '#07101f', stroke: '#5d6c80', strokeWidth: 2 }),
  P.circle(0, 2, 12.5, { fill: '#eafffb' }), P.circle(0, 2, 25, { fill: 'url(#tealGlow)' }), P.circle(0, 2, 12.5, { fill: 'none', stroke: C.teal, strokeWidth: 3 }), P.circle(3, 0, 4.5, { fill: '#06202a' }),
  P.ellipse(-17, -27, 13, 6, { fill: '#fff', opacity: 0.8 }, 24),
  P.curve([[-40, 22], [-66, 44], [-58, 72]], { stroke: '#8fa1ba', strokeWidth: 6 }), P.curve([[40, 22], [70, 40], [74, 62]], { stroke: '#8fa1ba', strokeWidth: 6 }),
  P.poly([[-70, 70], [-46, 70], [-52, 92], [-64, 92]], { fill: C.amber, stroke: '#0a1220', strokeWidth: 2, strokeLinejoin: 'round' }),
  jar && [P.rect(58, 60, 34, 42, { rx: 6, fill: C.ice, opacity: 0.3, stroke: '#dff6ff', strokeWidth: 2.4 }), P.rect(56, 54, 38, 8, { rx: 3, fill: '#8fa1ba' }), bead(P, 68, 92, 7), bead(P, 82, 90, 8.5), bead(P, 75, 78, 5.5)]);

function paintBackglass() {
  const rnd = rng(23);
  const trail = [[410, 222], [490, 246], [575, 234], [650, 256], [715, 244]];
  return backglass([...paints(P), P.lin('space', [[0, '#02040b'], [0.55, '#081a36'], [1, '#04101f']]), P.lin('hull', [[0, '#f2f7fc'], [0.45, '#9fb0c8'], [1, '#33445e']]), P.lin('qs', [[0, '#ffffff'], [0.45, '#c9d6e6'], [0.5, '#5d6c80'], [0.62, '#dfe9f5'], [1, '#8fa1ba']]),
    P.rad('world', [[0, '#3fb9c6'], [0.6, '#17607a'], [1, '#07263a']], { cx: 0.62, cy: 0.3, r: 0.8 })], [
    P.rect(0, 0, 1024, 660, { fill: 'url(#space)' }),
    P.stars(rnd, 240, [0, 0, 1024, 660], { color: '#eaf4ff', min: 0.5, max: 2 }),
    P.ellipse(760, 130, 330, 120, { fill: '#2a4a9a', opacity: 0.18, filter: 'url(#soft)' }, 12), P.ellipse(250, 330, 300, 110, { fill: '#17607a', opacity: 0.2, filter: 'url(#soft)' }, -14),
    // the world she is surveying, and its ring
    P.ellipse(96, 470, 420, 60, { fill: 'none', stroke: '#8fe6ea', strokeWidth: 16, opacity: 0.35 }, 16),
    P.circle(96, 470, 250, { fill: 'url(#world)' }),
    `<clipPath id="disc">${P.circle(96, 470, 250)}</clipPath>`,
    P.g({ clipPath: 'url(#disc)' }, [[290, 22, '#8fe6ea', 0.3], [340, 34, '#0b3550', 0.45], [396, 18, '#8fe6ea', 0.22], [450, 40, '#0b3550', 0.35]].map(([y, w, c, o]) => P.curve([[-180, y + 40], [0, y], [180, y - 16], [380, y + 10]], { stroke: c, strokeWidth: w, opacity: o }))),
    P.circle(96, 470, 250, { fill: 'none', stroke: '#bff6f4', strokeWidth: 3, opacity: 0.6 }),
    // the Lantern Moth, losing metal as she goes
    ship(300, 214, 0.7),
    P.along(trail, 11).map(([x, y], i) => bead(P, x, y + Math.sin(i * 2.1) * 7, 4 + (i % 3) * 2 + i * 0.4)),
    drone(868, 208, 0.8),
    bead(P, 770, 262, 12), P.curve([[800, 246], [786, 254]], { stroke: C.teal, strokeWidth: 3, opacity: 0.7 }), P.curve([[806, 262], [790, 264]], { stroke: C.teal, strokeWidth: 3, opacity: 0.7 }),
    // the title
    title(P, 'QUICKSILVER', 512, 70, 96, { fill: 'url(#qs)', stroke: '#06101f', font: FONT, glow: C.teal, spacing: 8 }),
    P.rect(322, 116, 380, 28, { rx: 14, fill: '#06101f', opacity: 0.8, stroke: C.teal, strokeWidth: 1.5 }),
    P.text(512, 131, 'ALL HANDS TO THE ENGINE ROOM', { size: 17, fill: C.ice, font: FONT, spacing: 2.6 }),
  ]);
}

function chapters() {
  const frame = (glow, ...body) => picture([...paints(P), P.lin('panelBg', [[0, '#0d2244'], [1, '#040a16']])], [
    P.rect(0, 0, 256, 256, { fill: 'url(#panelBg)' }),
    range(4, (i) => P.line([[0, 40 + i * 64], [256, 40 + i * 64]], { stroke: C.line, strokeWidth: 1.5, opacity: 0.5 })),
    P.circle(128, 128, 120, { fill: `url(#${glow})` }),
    ...body,
    P.rect(5, 5, 246, 246, { rx: 16, fill: 'none', stroke: '#8fa1ba', strokeWidth: 5 }),
  ]);
  const fat = (pts, w) => [P.curve(pts, { stroke: '#0a1220', strokeWidth: w + 8 }), P.curve(pts, { stroke: '#5d6c80', strokeWidth: w }), P.curve(pts, { stroke: '#b9c6d8', strokeWidth: w * 0.56 }), P.curve(pts, { stroke: '#ffffff', strokeWidth: w * 0.16, opacity: 0.9 })];
  const bolt = (pts, color) => P.poly(pts, { fill: color, stroke: '#0a1220', strokeWidth: 4, strokeLinejoin: 'round' });
  return {
    // a pipe with a crack in it, and what comes out
    leak: frame('amberGlow',
      fat([[18, 86], [128, 70], [238, 86]], 50),
      P.rect(52, 44, 20, 76, { rx: 6, fill: '#33445e', stroke: '#0a1220', strokeWidth: 4 }), P.rect(184, 44, 20, 76, { rx: 6, fill: '#33445e', stroke: '#0a1220', strokeWidth: 4 }),
      P.poly([[116, 62], [128, 78], [120, 84], [136, 100], [126, 100], [112, 86], [120, 80], [108, 66]], { fill: '#0a1220' }),
      bead(P, 124, 132, 15), bead(P, 108, 172, 20), bead(P, 138, 216, 24),
      bolt([[190, 150], [228, 216], [152, 216]], C.amber), P.rect(186, 172, 8, 22, { rx: 3, fill: '#0a1220' }), P.circle(190, 204, 5, { fill: '#0a1220' })),
    // two pipes, and a bead on its way up each
    pipes: frame('iceGlow',
      fat([[128, 236], [128, 150]], 44), fat([[118, 150], [52, 40]], 30), fat([[138, 150], [204, 40]], 30),
      P.poly([[128, 118], [112, 168], [144, 168]], { fill: '#f2f7fc', stroke: '#0a1220', strokeWidth: 4, strokeLinejoin: 'round' }),
      bead(P, 78, 84, 14), bead(P, 178, 84, 14),
      [[-1, 60], [1, 196]].map(([s, x]) => P.poly([[x, 18], [x - 14, 40], [x + 14, 40]], { fill: C.teal, stroke: '#0a1220', strokeWidth: 3, strokeLinejoin: 'round', transform: `rotate(${s * 30} ${x} 30)` }))),
    // the breaker: a lever between off and on, and the spark it wants
    panel: frame('amberGlow',
      P.rect(58, 40, 140, 184, { rx: 14, fill: '#1d2f4c', stroke: '#0a1220', strokeWidth: 5 }),
      P.rect(104, 64, 48, 136, { rx: 12, fill: '#050b18', stroke: '#5d6c80', strokeWidth: 4 }),
      P.poly([[112, 132], [144, 132], [162, 62], [136, 52]], { fill: C.amber, stroke: '#0a1220', strokeWidth: 5, strokeLinejoin: 'round' }),
      P.circle(128, 136, 15, { fill: '#c9d4e2', stroke: '#0a1220', strokeWidth: 4 }),
      P.text(84, 76, 'I', { size: 34, fill: C.teal, font: FONT }), P.text(84, 190, 'O', { size: 34, fill: '#5d6c80', font: FONT }),
      bolt([[196, 96], [224, 96], [208, 130], [232, 130], [186, 194], [198, 148], [178, 148]], '#fff2b0'),
      bead(P, 42, 212, 22)),
    // the coil, the field around it, and the ball it has got hold of
    flux: frame('tealGlow',
      [72, 96, 120].map((r, i) => P.ellipse(128, 128, r, r * 0.42, { fill: 'none', stroke: C.teal, strokeWidth: 5, opacity: 0.85 - i * 0.22 }, 0)),
      [72, 96, 120].map((r, i) => P.ellipse(128, 128, r * 0.42, r, { fill: 'none', stroke: C.teal, strokeWidth: 5, opacity: 0.85 - i * 0.22 }, 0)),
      range(7, (i) => P.rect(66 + i * 18, 92, 12, 72, { rx: 5, fill: i % 2 ? '#c8783a' : '#e89a52', stroke: '#0a1220', strokeWidth: 3 })),
      P.rect(52, 110, 16, 36, { rx: 5, fill: '#5d6c80', stroke: '#0a1220', strokeWidth: 3 }), P.rect(190, 110, 16, 36, { rx: 5, fill: '#5d6c80', stroke: '#0a1220', strokeWidth: 3 }),
      bead(P, 128, 128, 30)),
    // four beads, and the one ball they make
    muster: frame('iceGlow',
      [[52, 52], [204, 52], [52, 204], [204, 204]].map(([x, y]) => [P.line([[x, y], mix([x, y], [128, 128], 0.52)], { stroke: C.teal, strokeWidth: 7, strokeDasharray: '5 12', strokeLinecap: 'round' }), bead(P, x, y, 22)]),
      bead(P, 128, 128, 44),
      P.circle(128, 128, 60, { fill: 'none', stroke: '#ffffff', strokeWidth: 3, strokeDasharray: '3 9', opacity: 0.8 })),
    // the drive at full burn
    burn: frame('tealGlow',
      range(9, (i) => P.line([[18 + i * 28, 18 + ((i * 53) % 60)], [18 + i * 28, 60 + ((i * 53) % 60)]], { stroke: '#eaf4ff', strokeWidth: 3, opacity: 0.5 })),
      P.poly([[86, 118], [170, 118], [196, 256], [60, 256]], { fill: C.teal, opacity: 0.4 }),
      P.poly([[100, 118], [156, 118], [170, 256], [86, 256]], { fill: '#9ffff0', opacity: 0.75 }),
      P.poly([[114, 118], [142, 118], [146, 256], [110, 256]], { fill: '#ffffff' }),
      P.poly([[96, 34], [160, 34], [178, 96], [194, 124], [62, 124], [78, 96]], { fill: 'url(#chrome)', stroke: '#0a1220', strokeWidth: 5, strokeLinejoin: 'round' }),
      P.rect(84, 20, 88, 20, { rx: 6, fill: '#33445e', stroke: '#0a1220', strokeWidth: 4 }),
      P.line([[70, 110], [186, 110]], { stroke: '#0a1220', strokeWidth: 4 }),
      range(4, (i) => P.circle(92 + i * 24, 68, 6, { fill: C.amber, stroke: '#0a1220', strokeWidth: 2.5 }))),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
