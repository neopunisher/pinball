// Art for Moon Bunnies: a storybook night. A big smiling moon rises behind a green hill, the
// bumpers are its craters, cheeks and nose, and the bunnies are off to visit in their rocket.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  space: '#130c44', indigo: '#2a1b7a', purple: '#5b3fe0', violet: '#7b5cff', lilac: '#c9a8ff',
  yellow: '#ffe14a', pink: '#ff8fc7', hot: '#ff5f9e', sky: '#7de8ff', red: '#ff4d6d', orange: '#ff9d2e', orangeLo: '#e97a12',
  moon: '#ffeaa3', moonLo: '#f1cb78', crater: '#ecc878', blush: '#ff9ccb',
  grass1: '#66d98f', grass2: '#48c06a', grass3: '#33a659', leaf: '#2f9e55', leafHi: '#5fe08a',
  soil: '#a8713f', soilLo: '#7c4f28', hole: '#3b2314', fur: '#ffffff', furLo: '#c5b6f2', ink: '#2a1b4a', cloud: '#f1ecff', plate: '#24166b',
};
const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
const RAINBOW = ['#ff6b8b', '#ffa94d', '#ffe14a', '#7be08a', '#7de8ff', '#b79bff'];

// Every helper below draws with a kit and a direction: up = -1 for picture kits (y down),
// up = +1 for the playfield kit (y up the table). Sizes are in the caller's units.

// a round dark eye with a sparkle
const eye = (k, x, y, r, up = -1) => [k.ellipse(x, y, r * 0.86, r, { fill: C.ink }), k.circle(x - r * 0.28, y + up * r * 0.34, r * 0.32, { fill: '#fff' })];

// a puffy cloud about 6*s wide, flat side down, with an optional sleepy smile
function cloud(k, x, y, s, a = {}, up = -1, face = false) {
  const u = (dy) => y + up * dy * s;
  return [
    k.g({ fill: C.cloud, ...a }, [[-2, 0, 1.3], [-0.6, 0.75, 1.7], [1.1, 0.5, 1.5], [2.3, -0.1, 1.1], [0.2, -0.2, 1.6]].map(([dx, dy, r]) => k.circle(x + dx * s, u(dy), r * s)), k.poly([[x - 2 * s, u(-1.3)], [x + 2.3 * s, u(-1.2)], [x + 2.3 * s, u(0)], [x - 2 * s, u(0)]])),
    face ? [
      k.circle(x - 0.75 * s, u(0.2), 0.17 * s, { fill: C.ink }), k.circle(x + 0.75 * s, u(0.2), 0.17 * s, { fill: C.ink }),
      k.curve([[x - 0.38 * s, u(-0.2)], [x, u(-0.5)], [x + 0.38 * s, u(-0.2)]], { stroke: C.ink, strokeWidth: 0.14 * s }),
      k.circle(x - 1.3 * s, u(-0.25), 0.26 * s, { fill: C.pink, opacity: 0.7 }), k.circle(x + 1.3 * s, u(-0.25), 0.26 * s, { fill: C.pink, opacity: 0.7 }),
    ] : '',
  ];
}

// a daisy
const flower = (k, x, y, r, petal = '#fff', mid = C.yellow) => [Array.from({ length: 5 }, (_, i) => k.circle(x + r * 0.62 * Math.cos((i * 72 + 90) * Math.PI / 180), y + r * 0.62 * Math.sin((i * 72 + 90) * Math.PI / 180), r * 0.44, { fill: petal })), k.circle(x, y, r * 0.36, { fill: mid })];

// a spotted toadstool standing on (x, y), about 2*s wide
const toadstool = (k, x, y, s, up = -1) => {
  const u = (dy) => y + up * dy * s;
  return [
    k.poly([[x - 0.26 * s, u(0)], [x + 0.26 * s, u(0)], [x + 0.2 * s, u(0.8)], [x - 0.2 * s, u(0.8)]], { fill: '#fff3dc', stroke: '#fff3dc', strokeWidth: 0.12 * s, strokeLinejoin: 'round' }),
    k.blob([[x - s, u(0.62)], [x - 0.78 * s, u(1.12)], [x, u(1.46)], [x + 0.78 * s, u(1.12)], [x + s, u(0.62)], [x, u(0.52)]], { fill: C.red }),
    [[-0.5, 0.92, 0.16], [0.1, 1.16, 0.2], [0.56, 0.84, 0.13]].map(([dx, dy, r]) => k.circle(x + dx * s, u(dy), r * s, { fill: '#fff' })),
  ];
};

// a carrot. (x, y) is where the leaves sprout, s the length of the root. buried: only the shoulder shows above a mound
function carrot(k, x, y, s, up = -1, { buried = false, tilt = 0, leaf = 1 } = {}) {
  const u = (dy) => y + up * dy * s;
  const leaves = [[-0.3, 28], [0.3, -28], [0, 0]].map(([dx, rot], i) => k.ellipse(x + dx * s * leaf, u((0.42 - Math.abs(dx) * 0.25) * leaf), 0.16 * s * leaf, 0.46 * s * leaf, { fill: i === 2 ? C.leafHi : C.leaf }, rot));
  const body = buried
    ? [k.ellipse(x, u(-0.08), 0.26 * s, 0.24 * s, { fill: C.orange }), k.ellipse(x, u(-0.3), 0.62 * s, 0.2 * s, { fill: C.soilLo })]
    : [
        k.poly([[x - 0.2 * s, u(0)], [x + 0.2 * s, u(0)], [x + 0.26 * s, u(-0.14)], [x, u(-1)], [x - 0.26 * s, u(-0.14)]], { fill: C.orange, stroke: C.orange, strokeWidth: 0.1 * s, strokeLinejoin: 'round' }),
        [0.26, 0.48, 0.68].map((t, i) => k.line([[x + (i % 2 ? -0.2 : 0.2) * s * (1 - t), u(-t)], [x + (i % 2 ? 0.02 : -0.02) * s, u(-t - 0.03)]], { stroke: C.orangeLo, strokeWidth: 0.055 * s, strokeLinecap: 'round' })),
      ];
  const all = [leaves, body];
  return tilt ? k.g({ transform: `rotate(${tilt} ${x} ${k.Y(y)})` }, all) : all;
}

// a bunny, drawn in a picture kit (y down). (x, y) is the middle of the head, s the head radius;
// the whole bunny is about 3.5*s wide and 5*s tall (helmet top at y - 2.15*s, feet at y + 2.95*s).
function bunny(p, x, y, s, { suit = C.pink, boots, helmet = true, armL = 'down', armR = 'down', hat = null, holds = null, badge = C.yellow } = {}) {
  const X = (dx) => x + dx * s;
  const Y = (dy) => y + dy * s;
  const line = { stroke: C.furLo, strokeWidth: 0.05 * s };
  const hand = { up: [1.82, 0.3], out: [1.6, 1.2], down: [1.1, 2.05] };
  const arm = (side, pose) => {
    const [hx, hy] = hand[pose] || hand.down;
    return [p.line([[X(side * 0.6), Y(1.38)], [X(side * hx), Y(hy)]], { stroke: suit || C.fur, strokeWidth: 0.4 * s, strokeLinecap: 'round' }), p.circle(X(side * hx), Y(hy), 0.25 * s, { fill: C.fur, ...line })];
  };
  const earY = helmet ? -1.2 : -1.38;
  const earL = helmet ? 0.7 : 0.9;
  const ears = [-1, 1].map((side) => [
    p.ellipse(X(side * 0.44), Y(earY), 0.25 * s, earL * s, { fill: C.fur, ...line }, side * -11),
    p.ellipse(X(side * 0.44), Y(earY + 0.06), 0.11 * s, earL * 0.68 * s, { fill: C.pink }, side * -11),
  ]);
  const hx = hand[armR]?.[0] ?? 1.1;
  const hy = hand[armR]?.[1] ?? 2.05;
  return [
    p.circle(X(0.82), Y(2.35), 0.28 * s, { fill: C.fur, ...line }), // tail
    ears,
    [-1, 1].map((side) => p.ellipse(X(side * 0.46), Y(2.74), 0.48 * s, 0.24 * s, { fill: boots || C.fur, ...line })),
    p.ellipse(x, Y(1.8), 0.88 * s, 1.02 * s, suit ? { fill: suit } : { fill: C.fur, ...line }),
    suit ? p.star(x, Y(1.85), 0.3 * s, { fill: badge }) : p.ellipse(x, Y(1.95), 0.5 * s, 0.6 * s, { fill: '#fff0f7' }),
    holds === 'carrot' ? carrot(p, X(hx + 0.05), Y(hy - 0.55), 0.9 * s, -1, { tilt: 14 }) : '',
    arm(-1, armL), arm(1, armR),
    helmet ? p.ellipse(x, Y(1.02), 0.84 * s, 0.22 * s, { fill: '#eef2ff', stroke: '#b9c4ea', strokeWidth: 0.06 * s }) : '',
    p.ellipse(x, y, 1.04 * s, 0.96 * s, { fill: C.fur, ...line }),
    p.circle(X(-0.62), Y(0.3), 0.21 * s, { fill: C.pink, opacity: 0.75 }), p.circle(X(0.62), Y(0.3), 0.21 * s, { fill: C.pink, opacity: 0.75 }),
    eye(p, X(-0.38), Y(-0.02), 0.17 * s), eye(p, X(0.38), Y(-0.02), 0.17 * s),
    p.ellipse(x, Y(0.24), 0.11 * s, 0.08 * s, { fill: C.hot }),
    p.curve([[X(-0.2), Y(0.38)], [X(-0.1), Y(0.47)], [x, Y(0.36)], [X(0.1), Y(0.47)], [X(0.2), Y(0.38)]], { stroke: C.ink, strokeWidth: 0.06 * s }),
    helmet ? [
      p.circle(x, Y(-0.42), 1.72 * s, { fill: '#bfefff', fillOpacity: 0.22, stroke: '#e9fbff', strokeWidth: 0.11 * s }),
      p.curve([205, 222, 240].map((a) => [X(1.42 * Math.cos((a * Math.PI) / 180)), Y(-0.42 + 1.42 * Math.sin((a * Math.PI) / 180))]), { stroke: '#fff', strokeWidth: 0.13 * s, opacity: 0.85 }),
    ] : '',
    hat ? [
      p.poly([[X(-0.5), Y(helmet ? -1.98 : -0.82)], [X(0.5), Y(helmet ? -1.98 : -0.82)], [x, Y(helmet ? -3.15 : -2.0)]], { fill: hat, stroke: hat, strokeWidth: 0.08 * s, strokeLinejoin: 'round' }),
      p.line([[X(-0.3), Y(helmet ? -2.42 : -1.26)], [X(0.3), Y(helmet ? -2.42 : -1.26)]], { stroke: '#fff', strokeWidth: 0.13 * s, strokeLinecap: 'round' }),
      p.circle(x, Y(helmet ? -3.18 : -2.03), 0.2 * s, { fill: '#fff' }),
    ] : '',
  ];
}

// a chubby toy rocket in a picture kit, nose up. (x, y) is the middle of the hull, s its length; the flame reaches y + 0.95*s
let rocketIds = 0;
function rocket(p, x, y, s, tilt = 0, { flame = true, rider = false } = {}) {
  const a = 0.27 * s;
  const b = 0.52 * s;
  const ell = (t0, t1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = ((t0 + ((t1 - t0) * i) / n) * Math.PI) / 180; return [x + a * Math.cos(t), y - b * Math.sin(t)]; });
  const cap = ell(40, 140);
  const [cx0, cy0] = cap[0];
  const sag = Array.from({ length: 9 }, (_, i) => { const u = (i + 1) / 10; return [cx0 - 2 * (cx0 - x) * (1 - u), cy0 + 0.07 * s * (1 - (2 * u - 1) ** 2)]; });
  const id = `port${++rocketIds}`;
  const wy = y - 0.1 * s;
  const wr = 0.135 * s;
  return p.g({ transform: `rotate(${tilt} ${x} ${y})` }, [
    flame ? [
      p.blob([[x - 0.13 * s, y + 0.44 * s], [x - 0.2 * s, y + 0.62 * s], [x, y + 0.95 * s], [x + 0.2 * s, y + 0.62 * s], [x + 0.13 * s, y + 0.44 * s]], { fill: C.orange }),
      p.blob([[x - 0.08 * s, y + 0.44 * s], [x - 0.11 * s, y + 0.58 * s], [x, y + 0.78 * s], [x + 0.11 * s, y + 0.58 * s], [x + 0.08 * s, y + 0.44 * s]], { fill: C.yellow }),
    ] : '',
    [-1, 1].map((side) => p.poly([[x + side * 0.22 * s, y + 0.06 * s], [x + side * 0.47 * s, y + 0.5 * s], [x + side * 0.14 * s, y + 0.38 * s]], { fill: C.red, stroke: C.red, strokeWidth: 0.06 * s, strokeLinejoin: 'round' })),
    p.rect(x - 0.11 * s, y + 0.36 * s, 0.22 * s, 0.1 * s, { rx: 0.03 * s, fill: '#8f96b8' }),
    p.poly(ell(-50, 230, 44), { fill: '#f7f8ff' }),
    p.poly(ell(-50, 40, 14).concat([[x + a * 0.45, y - b * 0.6], [x + a * 0.45, y + b * 0.77]]), { fill: '#d9dcf5' }),
    p.poly([...cap, ...sag], { fill: C.red }),
    p.ellipse(x, y + 0.31 * s, 0.045 * s, 0.13 * s, { fill: C.red }),
    p.circle(x, wy, wr * 1.28, { fill: C.yellow }),
    p.circle(x, wy, wr, { fill: rider ? '#49b8e8' : C.sky }),
    rider ? [
      `<clipPath id="${id}"><circle cx="${x}" cy="${wy}" r="${wr}"/></clipPath>`,
      p.g({ clipPath: `url(#${id})` }, [
        [-1, 1].map((side) => p.ellipse(x + side * 0.04 * s, wy - 0.07 * s, 0.022 * s, 0.07 * s, { fill: '#fff' }, side * -10)),
        p.circle(x, wy + 0.035 * s, 0.085 * s, { fill: '#fff' }),
        p.circle(x - 0.032 * s, wy + 0.025 * s, 0.014 * s, { fill: C.ink }), p.circle(x + 0.032 * s, wy + 0.025 * s, 0.014 * s, { fill: C.ink }),
        p.circle(x, wy + 0.05 * s, 0.01 * s, { fill: C.hot }),
      ]),
    ] : p.curve([[x - wr * 0.6, wy - wr * 0.15], [x - wr * 0.35, wy - wr * 0.55], [x, wy - wr * 0.68]], { stroke: '#fff', strokeWidth: 0.025 * s, opacity: 0.9 }),
  ]);
}

// a smiling full moon in a picture kit
function smilingMoon(p, x, y, r, fill = 'url(#moonG)') {
  return [
    p.circle(x, y, r, { fill, stroke: C.moonLo, strokeWidth: r * 0.03 }),
    [[-0.58, -0.52, 0.13], [0.5, -0.6, 0.1], [0.74, 0.02, 0.08], [-0.78, 0.1, 0.07], [0.3, 0.7, 0.12], [-0.36, 0.7, 0.08], [0.02, -0.76, 0.07]].map(([dx, dy, rr]) => [p.circle(x + dx * r, y + dy * r, rr * r, { fill: C.crater }), p.circle(x + dx * r, y + (dy + rr * 0.22) * r, rr * r * 0.8, { fill: C.moon })]),
    p.circle(x - 0.5 * r, y + 0.16 * r, 0.14 * r, { fill: C.blush, opacity: 0.8 }), p.circle(x + 0.5 * r, y + 0.16 * r, 0.14 * r, { fill: C.blush, opacity: 0.8 }),
    eye(p, x - 0.3 * r, y - 0.1 * r, 0.1 * r), eye(p, x + 0.3 * r, y - 0.1 * r, 0.1 * r),
    p.curve([[x - 0.25 * r, y + 0.2 * r], [x - 0.13 * r, y + 0.36 * r], [x, y + 0.41 * r], [x + 0.13 * r, y + 0.36 * r], [x + 0.25 * r, y + 0.2 * r]], { stroke: '#6b3270', strokeWidth: 0.06 * r }),
  ];
}

// a ringed planet in a picture kit
const planet = (p, x, y, r, body = C.pink, ring = C.yellow, tilt = -18) => p.g({ transform: `rotate(${tilt} ${x} ${y})` }, [
  p.ellipse(x, y, r * 1.75, r * 0.5, { fill: 'none', stroke: ring, strokeWidth: r * 0.2 }),
  p.circle(x, y, r, { fill: body }),
  p.ellipse(x, y - r * 0.35, r * 0.82, r * 0.18, { fill: '#fff', opacity: 0.3 }),
  p.curve(Array.from({ length: 9 }, (_, i) => { const t = (Math.PI * i) / 8; return [x - r * 1.75 * Math.cos(t), y + r * 0.5 * Math.sin(t)]; }), { stroke: ring, strokeWidth: r * 0.2 }),
]);

const DEFS = (p) => [
  p.rad('moonG', [[0, '#fff8d8'], [0.65, C.moon], [1, '#f6d488']], { cx: 0.4, cy: 0.36, r: 0.7 }),
  p.rad('halo', [[0, '#fff2b0', 0.5], [0.7, '#fff2b0', 0.14], [1, '#fff2b0', 0]]),
  p.blur('titleGlow', 8),
];

function paintPlayfield(ctx) {
  const T = ctx.table;
  const k = kit(T.length);
  const P = kit();
  const rand = rng(11);
  // a picture-kit drawing placed on the table: (x, y) in table cm, one picture unit = sc cm
  const put = (x, y, sc, body, rot = 0) => `<g transform="translate(${x} ${k.Y(y)})${rot ? ` rotate(${rot})` : ''} scale(${sc})">${[body].flat(9).join('')}</g>`;
  const B = Object.fromEntries(T.bumpers.map((b) => [b.id, b]));
  const hole = T.holes.find((h) => h.id === 'burrow') || { x: 26, y: 48, r: 2.5 };
  const toy = T.toys.find((t) => t.id === 'bunny') || { x: 12, y: 62 };
  // the moon carries the bumper cluster: side bumpers are its cheeks, the top one its nose
  const M = { x: (B.b1.x + B.b2.x) / 2, y: (B.b3.y + B.b4.y) / 2 + 1.2, r: 20.5 };
  // the story ring sits where lib.mjs draws it
  const fin = T.lamps.find((l) => l.id === 'finale');
  const chs = T.lamps.filter((l) => /^ch\d$/.test(l.id));
  const ringR = Math.max(...chs.map((l) => Math.abs(l.x - fin.x))) / Math.cos((18 * Math.PI) / 180);
  const ring = { x: fin.x, y: fin.y + ringR, r: ringR };

  const arc = (r, a0, a1) => Array.from({ length: 25 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / 24) * Math.PI) / 180; return [ring.x + r * Math.cos(a), ring.y + r * Math.sin(a)]; });
  const tuft = (x, y, s = 1, c = '#2c9a50') => k.line([[x - 0.55 * s, y + 0.55 * s], [x - 0.22 * s, y], [x, y + 0.85 * s], [x + 0.22 * s, y], [x + 0.55 * s, y + 0.55 * s]], { stroke: c, strokeWidth: 0.2, strokeLinejoin: 'round', strokeLinecap: 'round', opacity: 0.8 });
  // bunny tracks hopping up to the rabbit hole
  const hops = k.along([[14.6, 27.5], [16.4, 33], [19, 38.5], [21.6, 43], [23.4, 45.6]], 5);
  const tracks = hops.map(([x, y], i) => {
    const [nx, ny] = hops[Math.min(hops.length - 1, i + 1)];
    const [ox, oy] = hops[Math.max(0, i - 1)];
    const ang = Math.atan2(ny - oy, nx - ox);
    const deg = (ang * 180) / Math.PI;
    const [dx, dy] = [Math.cos(ang), Math.sin(ang)];
    return k.g({ fill: '#eaffd6', opacity: 0.85 }, [-1, 1].map((side) => k.ellipse(x - dy * side * 0.5, y + dx * side * 0.5, 0.72, 0.3, {}, deg)), k.circle(x - dx * 1.15 + dy * 0.14, y - dy * 1.15 - dx * 0.14, 0.24), k.circle(x - dx * 1.7 - dy * 0.14, y - dy * 1.7 + dx * 0.14, 0.24));
  });
  const trail = [[3.3, 62.6], [3.5, 67.5], [4.6, 72.5], [5.6, 77.5], [5.6, 82.5], [5.1, 86.4]];

  const back = [
    k.rect(0, 0, T.width, T.length, { fill: 'url(#pfSky)' }),
    k.stars(rand, 120, [0, 58, 56, 108], { color: '#ffffff', max: 0.2 }),
    k.stars(rand, 16, [0, 60, 56, 108], { color: C.yellow, min: 0.14, max: 0.3, twinkle: 1 }),
    // planets
    put(46.4, 92.4, 1, planet(P, 0, 0, 2.3)),
    k.circle(11.6, 99, 1.3, { fill: C.sky }), k.ellipse(11.6, 99.3, 1.1, 0.25, { fill: '#fff', opacity: 0.45 }), k.ellipse(11.4, 98.5, 0.8, 0.2, { fill: '#3aa7d8', opacity: 0.6 }),
    // a shooting star over the top lanes
    k.ribbon([[41.5, 101.6], [37.5, 103.4], [33, 104.4]], 0.9, 0.05, { fill: '#fff3b0', opacity: 0.75 }), k.star(41.8, 101.5, 1.1, { fill: C.yellow }),
    // the moon
    k.circle(M.x, M.y, M.r + 6.5, { fill: 'url(#pfHalo)' }),
    k.circle(M.x, M.y, M.r, { fill: 'url(#pfMoon)', stroke: C.moonLo, strokeWidth: 0.35 }),
    [[-15.6, -3.5, 1.5], [-13.6, -9.6, 0.9], [15.8, -4.6, 1.6], [13.4, -10.4, 1], [-13.4, 12.6, 1.2], [14.2, 14, 1.3], [5.6, 16.4, 0.8], [-5.6, 16, 0.8], [-17.6, 4.2, 0.8], [18, 3.6, 0.9]].map(([dx, dy, r]) => [k.circle(M.x + dx, M.y + dy, r, { fill: C.crater }), k.circle(M.x + dx, M.y + dy - r * 0.22, r * 0.8, { fill: '#f9e19a' })]),
    // bumper craters; the two side ones blush
    k.circle(B.b3.x, B.b3.y, B.b3.r + 3.9, { fill: C.crater }), k.circle(B.b4.x, B.b4.y, B.b4.r + 3.9, { fill: C.crater }),
    k.circle(B.b1.x, B.b1.y, B.b1.r + 4.3, { fill: C.blush, opacity: 0.85 }), k.circle(B.b2.x, B.b2.y, B.b2.r + 4.3, { fill: C.blush, opacity: 0.85 }),
    // its face: eyes either side of the nose bumper, a small smile in the gap between all four
    eye(k, M.x - 8.5, B.b4.y + 1.3, 1.6, 1), eye(k, M.x + 8.5, B.b4.y + 1.3, 1.6, 1),
    k.curve([[M.x - 2.7, B.b1.y + 1.05], [M.x - 1.5, B.b1.y - 0.4], [M.x, B.b1.y - 0.95], [M.x + 1.5, B.b1.y - 0.4], [M.x + 2.7, B.b1.y + 1.05]], { stroke: '#6b3270', strokeWidth: 0.6 }),
    // stars swirling up the spinner lane
    [[47.2, 59.5, 0.8], [50.4, 61.6, 0.55], [47.6, 67.6, 0.6], [50.6, 69.6, 0.9], [47.4, 74.5, 0.7], [50.2, 78.5, 0.5]].map(([x, y, r], i) => k.star(x, y, r, { fill: C.yellow, opacity: 0.9 }, 5, 0.5, 90 + i * 17)),
    // the rocket and its trail of puffs up the left side, under the ramp
    k.ribbon(trail, 2.8, 0.8, { fill: '#fff', opacity: 0.22 }),
    k.along(trail, 9).map(([x, y], i) => k.circle(x + (i % 2 ? 0.35 : -0.3), y, 1.25 - i * 0.085, { fill: i % 3 === 1 ? '#ffe9f4' : '#ffffff', opacity: 0.9 })),
    put(7.5, 91.4, 6.2, rocket(P, 0, 0, 1, 24)),
    // friendly clouds
    cloud(k, 10.2, 68.6, 0.95, {}, 1, true),
    cloud(k, 42.6, 65.8, 1.0, {}, 1, true),
    // rainbow behind the hill on the right
    RAINBOW.map((c, i) => k.circle(38.5, 52.5, 8.2 - i * 0.8, { fill: 'none', stroke: c, strokeWidth: 0.85 })),
    // hills
    k.blob([[-8, 60.5], [6, 62.2], [17, 62], [27, 59.5], [36, 55], [46, 50.5], [64, 47.5], [64, -10], [-8, -10]], { fill: C.grass1 }),
    k.curve([[0, 61.4], [6, 61.6], [17, 61.3], [27, 58.8], [36, 54.3], [46, 49.8], [56, 47.6]], { stroke: '#a5f2bb', strokeWidth: 0.45, opacity: 0.8 }),
    k.blob([[-8, 37], [8, 36], [20, 32.5], [32, 31], [44, 34], [64, 38.5], [64, -10], [-8, -10]], { fill: C.grass2 }),
    k.curve([[0, 36], [8, 35.4], [20, 31.9], [32, 30.4], [44, 33.4], [56, 36.2]], { stroke: '#7be39c', strokeWidth: 0.4, opacity: 0.7 }),
    // somebody is peeking over the front hill
    put(34.6, 16.3, 1.45, bunny(P, 0, 0, 1, { suit: null, helmet: false })),
    k.blob([[-8, 21], [8, 19.5], [20, 15.5], [32, 15], [44, 18.5], [64, 22], [64, -10], [-8, -10]], { fill: C.grass3 }),
    k.curve([[0, 20], [8, 18.9], [20, 14.9], [32, 14.4], [44, 17.9], [56, 20.2]], { stroke: '#5fd184', strokeWidth: 0.4, opacity: 0.7 }),
    [33.3, 35.9].map((x) => k.ellipse(x, 15.55, 0.5, 0.36, { fill: C.fur, stroke: C.furLo, strokeWidth: 0.07 })),
    toadstool(k, 18.3, 18.4, 1.15, 1), toadstool(k, 20.3, 17.6, 0.75, 1),
    // pale backing so the slingshots stay pink on the grass, and a shaded launch lane
    T.slings.map((sl) => k.poly(sl.tri, { fill: '#ffe3f2' })),
    k.rect(T.laneX, 0, T.width - T.laneX, 86, { fill: 'url(#pfLane)' }),
    // a banner over the story ring, behind its name
    [[152, 163], [28, 17]].map(([a0, a1]) => k.line(arc(ring.r + 2.5, a0, a1), { stroke: '#3a25a8', strokeWidth: 2.3 })),
    k.line(arc(ring.r + 3.4, 153, 27), { stroke: C.purple, strokeWidth: 2.5, strokeLinecap: 'round' }),
    k.line(arc(ring.r + 4.3, 151, 29), { stroke: '#8f78ff', strokeWidth: 0.25, strokeLinecap: 'round' }),
    // spot under the bunny toy
    k.circle(toy.x, toy.y, 2.8, { fill: C.yellow, opacity: 0.85 }), k.circle(toy.x, toy.y, 2.8, { fill: 'none', stroke: C.hot, strokeWidth: 0.35, strokeDasharray: '0.9 0.7' }),
    // the rabbit hole
    k.blob([[hole.x - 6.2, hole.y - 0.6], [hole.x - 4, hole.y + 4.6], [hole.x + 1, hole.y + 5.9], [hole.x + 5.4, hole.y + 3.4], [hole.x + 6, hole.y - 1.6], [hole.x + 2.6, hole.y - 5.6], [hole.x - 3.2, hole.y - 5.2]], { fill: C.soil }),
    k.circle(hole.x, hole.y, hole.r + 2.3, { fill: C.soilLo }), k.circle(hole.x, hole.y, hole.r + 0.6, { fill: C.hole }),
    [[-5.2, 2.2, 0.35], [4.6, 3.4, 0.3], [5, -2.6, 0.4], [-3.6, -4.4, 0.3], [0.4, 5.2, 0.28]].map(([dx, dy, r]) => k.circle(hole.x + dx, hole.y + dy, r, { fill: '#c98f58' })),
    tracks,
    // the carrot patch below the drop targets
    k.blob([[1.2, 41.5], [5, 44.3], [12, 44.3], [19.4, 43], [20.4, 39], [16, 35.8], [8, 35.4], [3, 37.6]], { fill: C.soil }),
    [36.9, 39.4, 41.9].map((y) => k.curve([[3.6, y + 0.4], [10, y - 0.2], [18.6, y + 0.3]], { stroke: C.soilLo, strokeWidth: 0.35, opacity: 0.6 })),
    // the big ones pop up by themselves: a mound round each
    T.popups.map((p) => [k.ellipse(p.x, p.y - 0.2, p.r + 1, p.r + 0.75, { fill: '#c98f58' }), k.ellipse(p.x, p.y, p.r + 0.6, p.r + 0.5, { fill: C.soilLo })]),
    [[3.9, 40.2], [7.6, 37.2], [18.2, 37.4]].map(([x, y]) => carrot(k, x, y, 1.7, 1, { buried: true })),
    // flowers and grass
    [[2.2, 33.4, '#fff'], [4.2, 20, C.pink], [50.2, 34.2, C.pink], [47.8, 20, '#fff'], [18, 23, '#fff'], [34.5, 22.6, C.pink], [42.6, 46.6, '#fff'], [36.4, 49.4, C.yellow], [30.4, 13.2, '#fff'], [21.6, 13.4, C.pink], [54, 42, '#fff'], [54, 14, C.pink], [37.8, 28.2, '#fff'], [15.4, 47.4, C.pink]].map(([x, y, c]) => flower(k, x, y, 0.85, c, c === C.yellow ? C.orange : C.yellow)),
    [[10, 58.4], [16.6, 57.6], [36.6, 46], [44, 43.4], [40.2, 52], [30, 40], [22.4, 28.4], [30.2, 25.4], [12, 33.8], [41, 30.4], [5, 12.5], [47.4, 12.6], [18, 17.6], [39.6, 21.4], [54.2, 30], [54, 52]].map(([x, y], i) => tuft(x, y, 1, i > 9 ? '#23874a' : '#2fa556')),
    // two helpers on the grass
    put(15, 52.4, 1.2, bunny(P, 0, 0, 1, { suit: null, helmet: false, armR: 'out', holds: 'carrot' })),
    put(37.2, 38.2, 1.35, bunny(P, 0, 0, 1, { suit: C.sky, armL: 'up' })),
  ];
  const defs = [
    k.lin('pfSky', [[0, C.space], [0.25, C.indigo], [0.42, C.purple], [0.52, '#9274ff'], [0.6, C.lilac]]),
    k.rad('pfMoon', [[0, '#fff3c0'], [0.6, C.moon], [1, '#f4d083']], { cx: 0.42, cy: 0.38, r: 0.68 }),
    k.lin('pfLane', [[0, C.indigo, 0], [0.45, C.indigo, 0.3], [1, C.indigo, 0.5]]),
    k.rad('pfHalo', [[0, '#fff2b0', 0.55], [0.72, '#fff2b0', 0.2], [1, '#fff2b0', 0]]),
  ];
  return playfield({
    ...ctx, defs, back,
    style: { ink: C.indigo, accent: C.yellow, accent2: C.pink, text: '#ffffff', plate: C.plate, font: FONT },
    marks: { shotRamp: { dx: 3.6, dy: 1.4, size: 0.95 }, shotDrops: { dy: -6.9, size: 0.95 }, shotCenter: { dx: 7, dy: 12.3 } },
  });
}

function paintBackglass() {
  const p = kit();
  const rand = rng(5);
  const puffs = [[566, 352, 20], [540, 372, 26], [585, 384, 22], [505, 392, 30], [470, 380, 20]];
  return backglass(
    [...DEFS(p), p.lin('bgSky', [[0, C.space], [0.3, C.indigo], [0.52, C.purple], [0.62, '#8d6cff'], [1, C.purple]]), p.lin('bgHill', [[0, C.grass1], [0.25, C.grass2], [1, C.grass3]])],
    [
      p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
      p.stars(rand, 130, [0, 0, 1024, 350], { color: '#ffffff', min: 0.7, max: 2.4 }),
      [[60, 150, 13], [452, 150, 10], [770, 262, 12], [990, 268, 9], [760, 30, 9], [408, 258, 8], [224, 168, 8]].map(([x, y, r], i) => p.star(x, y, r, { fill: C.yellow }, 5, 0.5, 90 + i * 13)),
      // the moon, waiting
      p.circle(880, 152, 150, { fill: 'url(#halo)' }),
      smilingMoon(p, 880, 152, 96),
      planet(p, 946, 318, 17, C.sky, C.pink, -20),
      cloud(p, 800, 338, 15, { opacity: 0.9 }),
      cloud(p, 36, 318, 13, { opacity: 0.9 }),
      // the hill
      p.blob([[-80, 372], [120, 338], [330, 352], [520, 372], [700, 364], [900, 348], [1100, 362], [1100, 760], [-80, 760]], { fill: 'url(#bgHill)' }),
      p.blob([[-80, 470], [200, 440], [520, 462], [820, 438], [1100, 468], [1100, 760], [-80, 760]], { fill: C.grass3 }),
      [[420, 362], [448, 372], [395, 380]].map(([x, y]) => carrot(p, x, y, 26, -1, { buried: true })),
      [[40, 368, '#fff'], [226, 362, C.pink], [640, 384, '#fff'], [760, 372, C.pink], [868, 366, '#fff'], [980, 374, C.pink]].map(([x, y, c]) => flower(p, x, y, 9, c)),
      // lift-off: the rocket heads for the moon, leaving puffs on the hill
      puffs.map(([x, y, r], i) => p.circle(x, y, r, { fill: i % 2 ? '#ffe9f4' : '#ffffff', opacity: 0.95 })),
      rocket(p, 664, 226, 176, 38, { rider: true }),
      // two bunnies cheering it on
      bunny(p, 138, 232, 39, { suit: C.pink, armL: 'up', armR: 'up' }),
      bunny(p, 308, 246, 36, { suit: C.sky, armR: 'up', badge: C.yellow }),
      title(p, 'MOON', 168, 72, 80, { fill: C.yellow, stroke: '#24135f', glow: C.pink, font: FONT, spacing: 4, tilt: 3 }),
      title(p, 'BUNNIES', 526, 72, 80, { fill: '#ffffff', stroke: '#24135f', glow: C.pink, font: FONT, spacing: 4, tilt: -2 }),
    ],
  );
}

// ---- chapter pictures (256×256) ----
const frame = (p, bg, body) => picture(DEFS(p), [p.rect(0, 0, 256, 256, { fill: bg }), body, p.rect(5, 5, 246, 246, { rx: 20, fill: 'none', stroke: C.yellow, strokeWidth: 8 })]);
function chapters() {
  const p = kit();
  const rand = rng(21);
  const stars = (n, box) => p.stars(rand, n, box, { color: '#fff', min: 1.2, max: 3 });
  return {
    // CARROT PATCH: three fat carrots in the soil, seen from the side
    carrots: frame(p, C.purple, [
      stars(14, [10, 10, 246, 90]),
      smilingMoon(p, 206, 48, 27),
      p.rect(0, 124, 256, 132, { fill: C.soilLo }),
      p.waves(116, 140, 5, 64, { fill: C.grass2 }, { x1: 256 }),
      [[60, 128, 96], [128, 130, 108], [196, 128, 92]].map(([x, y, s]) => carrot(p, x, y, s, -1, { leaf: 0.62 })),
      [[30, 190], [96, 222], [160, 210], [226, 196]].map(([x, y]) => p.circle(x, y, 5, { fill: C.soil })),
    ]),
    // BLAST OFF: the rocket leaves the hill
    launch: frame(p, C.indigo, [
      stars(18, [10, 10, 246, 200]),
      [[44, 56, 14], [212, 84, 11], [206, 30, 8]].map(([x, y, r]) => p.star(x, y, r, { fill: C.yellow })),
      [[60, 96], [44, 136], [196, 122], [212, 160]].map(([x, y]) => p.line([[x, y], [x, y + 30]], { stroke: '#fff', strokeWidth: 6, strokeLinecap: 'round', opacity: 0.55 })),
      rocket(p, 128, 104, 150, 0, { rider: true }),
      p.waves(232, 256, 5, 90, { fill: C.grass2 }, { x1: 256 }),
      [[60, 226, 26], [104, 214, 30], [152, 216, 30], [196, 226, 26], [128, 232, 28], [26, 236, 20], [230, 236, 20]].map(([x, y, r], i) => p.circle(x, y, r, { fill: i % 2 ? '#ffe9f4' : '#ffffff' })),
    ]),
    // MOON BOUNCE: a big floaty hop over the craters
    bounce: frame(p, '#1d1463', [
      stars(16, [10, 10, 246, 150]),
      p.star(40, 44, 11, { fill: C.yellow }), p.star(220, 70, 9, { fill: C.yellow }),
      p.circle(128, 420, 236, { fill: 'url(#moonG)', stroke: C.moonLo, strokeWidth: 4 }),
      [[52, 218, 24, 8], [206, 222, 28, 9], [128, 240, 18, 6]].map(([x, y, rx, ry]) => p.ellipse(x, y, rx, ry, { fill: C.crater })),
      p.curve([[34, 196], [58, 120], [100, 70]], { stroke: '#fff', strokeWidth: 6, strokeDasharray: '2 15', opacity: 0.9 }),
      p.curve([[156, 70], [198, 120], [222, 196]], { stroke: '#fff', strokeWidth: 6, strokeDasharray: '2 15', opacity: 0.9 }),
      p.ellipse(128, 204, 36, 7, { fill: '#d9ad55', opacity: 0.8 }),
      [[-1, 0], [1, 0]].map(([side]) => p.curve([[128 + side * 52, 190], [128 + side * 60, 178], [128 + side * 56, 166]], { stroke: C.sky, strokeWidth: 5 })),
      bunny(p, 128, 92, 27, { suit: C.pink, armL: 'up', armR: 'up' }),
    ]),
    // MOON PARTY: hats, balloons and confetti
    party: frame(p, C.purple, [
      Array.from({ length: 34 }, (_, i) => { const x = 14 + rand() * 228; const y = 14 + rand() * 228; const c = [C.yellow, C.pink, C.sky, '#fff'][i % 4]; return i % 3 ? p.circle(x, y, 4, { fill: c }) : p.rect(x, y, 11, 5, { fill: c, transform: `rotate(${Math.round(rand() * 180)} ${Math.round(x)} ${Math.round(y)})` }); }),
      p.curve([[40, 86], [48, 130], [28, 176]], { stroke: '#fff', strokeWidth: 3 }), p.curve([[218, 80], [208, 126], [228, 176]], { stroke: '#fff', strokeWidth: 3 }),
      p.ellipse(40, 58, 24, 29, { fill: C.hot }), p.ellipse(32, 48, 6, 9, { fill: '#fff', opacity: 0.6 }),
      p.ellipse(218, 52, 24, 29, { fill: C.sky }), p.ellipse(210, 42, 6, 9, { fill: '#fff', opacity: 0.6 }),
      p.poly([[98, 88], [152, 74], [114, 28]], { fill: C.hot, stroke: C.hot, strokeWidth: 6, strokeLinejoin: 'round' }),
      p.line([[108, 68], [140, 59]], { stroke: C.yellow, strokeWidth: 8, strokeLinecap: 'round' }), p.line([[112, 49], [125, 45]], { stroke: C.yellow, strokeWidth: 8, strokeLinecap: 'round' }),
      p.circle(114, 27, 10, { fill: '#fff' }),
      smilingMoon(p, 128, 148, 70),
      bunny(p, 50, 198, 19, { suit: C.sky, armL: 'up', hat: C.yellow }),
      bunny(p, 206, 198, 19, { suit: C.pink, armR: 'up', hat: C.yellow }),
    ]),
  };
}

export function paint(ctx) {
  rocketIds = 0;
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
