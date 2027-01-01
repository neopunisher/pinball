// Overgrown: a glasshouse that nobody has weeded for a hundred years, by moonlight. Walls that are alive grow over the table while
// it is played. Two brambles with thorns and yellow flowers want to close the gutter lane and the mouth of the trellis: they are to
// be cut back. The midnight rose wants to bloom in the middle, the honeysuckle becomes a rail into the flytrap, and the ivy at each
// side closes an outlane: those are to be left alone. LAUNCH brings a frost, in which nothing grows and everything breaks.
import { AUTHORS, MAT, base, chase, r1, storyRing } from './lib.mjs';

const NIGHT = '#0e2a1c';
const LEAF = '#3fae5a';
const BLOOM = '#ff4fa3';
const MOON = '#cfe8ff';
const FIREFLY = '#ffe36a';
const THORN = '#9a9a34'; // the leaves of a bramble
const Q = Math.PI / 2;
const TAU = 2 * Math.PI;

const TRAP = { x: 33.5, y: 67 };
const LOOP = { x: 41, y: 80 }; // the iron obelisk that the wire rail winds round
const CAPS = [['toad1', 18.4, 82, 2.8], ['toad2', 27.6, 85.6, 2.8], ['puff', 24.4, 74.4, 2.9]];

/** Three decimals are plenty. */
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const on = (cx, cy, r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

// ---- what stands about
const iron = { color: '#2f4a42', metalness: 0.55, roughness: 0.5, finish: 'cast' };
const bark = { color: '#6b5236', fade: '#33261a', roughness: 0.95, finish: 'bark' };
const clay = { color: '#a85a38', fade: '#6e3722', roughness: 0.9, finish: 'cast' };
const moss = { color: '#4f7a3a', fade: '#22301c', roughness: 1, finish: 'fur', grain: 0.6 };
const green = { color: LEAF, roughness: 0.5 };
const leafy = [[0, 0], [0.3, 0.22], [0.42, 0.62], [0.3, 1.05], [0, 1.5], [-0.3, 1.05], [-0.42, 0.62], [-0.3, 0.22]];
/** A leaf cut from a sheet, a cm long or so, at p, pointing `a` round the table and `up` into the air. */
const leaf = (p, a, up, s = 1, color = LEAF) => ({ shape: 'plate', points: leafy.map(([x, y]) => [x * s, y * s]), size: [0.06], round: 0, at: p, rot: [up, 0, a], color, roughness: 0.5 });

/** The cap of a toadstool: it sits on a pop bumper, its rim uneven, with warts that no two have alike. */
const toadstool = (id, x, y, r, cap, wart, seed) => {
  const R = r * 1.16;
  return neat({
    id: 'cap_' + id, x, y, z: 3,
    parts: [
      { shape: 'turned', outline: [[r * 0.3, 0.28], [R * 0.9, 0.12], [R, 0.02, 0.1], [R * 1.02, 0.34, 0.25], [R * 0.86, 1.05, 0.7], [R * 0.52, 1.72, 0.9], [R * 0.16, 2.02, 0.5], [0, 2.05]], wave: [5, 0.26], rough: 0.24, seed, color: cap, fade: '#4a1420', roughness: 0.35, emissive: cap, glow: 0.16 },
      ...Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.4 + seed;
        const q = R * (0.2 + 0.62 * ((i * 0.37 + 0.13 * seed) % 1));
        const z = 2.05 - 1.35 * Math.pow(q / R, 2.1);
        const s = 0.24 + 0.2 * ((i * 0.53 + 0.3) % 1);
        return { shape: 'sphere', size: [s, (0.7 + 0.25 * (i % 2)) * s, 0.17], at: [q * Math.cos(a), q * Math.sin(a), z], rot: [-0.5 * (q / R) * Math.sin(a), 0.5 * (q / R) * Math.cos(a), a], color: wart, roughness: 0.9 };
      }),
    ],
  });
};
/** A puffball: not a cap but a whole fungus, lumpy, cracked, with a hole in its crown that smokes when it is hit. */
const puffball = (id, x, y, r) => neat({
  id: 'cap_' + id, x, y, z: 2.9,
  parts: [
    { shape: 'turned', outline: [[r * 0.5, 0.1], [r * 1.04, 0.5, 0.5], [r * 1.12, 1.15, 0.8], [r * 0.95, 1.9, 0.8], [r * 0.5, 2.4, 0.5], [0.42, 2.5, 0.12], [0.34, 2.2], [0, 2.1]], rough: 0.34, seed: 7, color: '#efe3c4', fade: '#8a6f4c', roughness: 0.85, finish: 'leather', emissive: FIREFLY, glow: 0.06 },
    ...Array.from({ length: 12 }, (_, i) => { const a = i * 2.4; const q = r * (0.55 + 0.45 * ((i * 0.41) % 1)); return { shape: 'cone', size: [0.14, 0.32], at: [q * Math.cos(a), q * Math.sin(a), 2.55 - 1.05 * Math.pow(q / r, 2.4)], rot: [0.7 * Math.sin(a) * -1, 0.7 * Math.cos(a), 0], color: '#b08a5a', roughness: 0.8 }; }),
  ],
});

/** One lobe of the flytrap. It is hinged on the root wall beside the mouth, and the plugin claps it over the ball. s: -1 left, 1 right. */
const jaw = (s) => {
  const rim = Array.from({ length: 11 }, (_, i) => on(0, 0, 1, -80 + 16 * i)).map(([x, y]) => [s * 3.3 * x, 3.1 * y]);
  return neat({
    id: s < 0 ? 'jawL' : 'jawR', x: TRAP.x + s * 2.75, y: TRAP.y + 0.3, z: 2.7,
    parts: [
      { shape: 'plate', points: [[0, -3.05], ...rim, [0, 3.05]], size: [0.34], round: 0.16, rough: 0.1, at: [0, 0, 0], color: '#5fae3c', fade: '#2f6a2a', roughness: 0.42 },
      { shape: 'plate', points: [[0, -2.5], ...rim.map(([x, y]) => [x * 0.84, y * 0.82]), [0, 2.5]], size: [0.2], round: 0.1, at: [0, 0, 0.17], color: '#d81e5a', roughness: 0.3, emissive: '#c0104a', glow: 0.4 },
      ...rim.slice(1, -1).map(([x, y]) => ({ shape: 'rod', points: [[x * 0.96, y * 0.96, 0.05], [x * 1.16, y * 1.16, 0.5], [x * 1.24, y * 1.24, 1.15]], size: [0.085], color: '#d8f0a0', roughness: 0.4 })),
      ...[[0.5, 0.5], [0.5, -0.5], [0.66, 0]].map(([x, y]) => ({ shape: 'cone', size: [0.07, 0.5], at: [s * 3.3 * x, 3.1 * y, 0.42], color: '#ffd0e0' })),
    ],
  });
};

/** An iron obelisk for climbing plants: four legs that lean together, hoops, a finial, and something in flower that winds up it. */
const obelisk = (x, y) => neat({
  id: 'obelisk', x, y, r: 1.5, points: 250,
  base: [
    { shape: 'turned', outline: [[1.5, 0], [1.56, 0.5, 0.1], [1.5, 1.5, 0.3], [1.62, 1.62, 0.05], [1.62, 1.9, 0.05], [1.4, 1.95], [1.3, 1.7], [0, 1.7]], ...clay },
    { shape: 'turned', outline: [[1.34, 1.6], [0.8, 1.95, 0.4], [0, 2.05]], rough: 0.2, seed: 3, ...moss },
  ],
  parts: [
    { shape: 'rod', points: [[0.95, 0, 1.7], [0.72, 0, 5], [0.2, 0, 8.3]], size: [0.1], around: 4, ...iron },
    ...[[0.88, 3.2], [0.74, 4.9], [0.52, 6.5]].map(([r, z]) => ({ shape: 'torus', size: [r, 0.07], at: [0, 0, z], rot: [Q, 0, 0], ...iron })),
    { shape: 'turned', outline: [[0, 8.1], [0.3, 8.15, 0.05], [0.16, 8.45], [0.36, 8.8, 0.3], [0.1, 9.3, 0.1], [0, 9.6]], ...iron },
    { shape: 'rod', points: Array.from({ length: 34 }, (_, i) => { const t = i / 33; const r = 1.02 - 0.74 * t; return [r * Math.cos(t * 3.2 * TAU), r * Math.sin(t * 3.2 * TAU), 1.9 + 6.1 * t]; }), size: [0.13], color: '#4c7a34', roughness: 0.6 },
    ...Array.from({ length: 20 }, (_, i) => { const t = (i + 0.5) / 20; const a = t * 3.2 * TAU; const r = 1.1 - 0.74 * t; return leaf([r * Math.cos(a), r * Math.sin(a), 1.9 + 6.1 * t], a - Q + (i % 2 ? 0.7 : -0.7), 0.2 + 0.5 * (i % 3), 0.75, i % 3 ? LEAF : '#2f8a48'); }),
    ...[0.24, 0.52, 0.8].flatMap((t, k) => { const a = t * 3.2 * TAU + 0.3; const r = 1.25 - 0.74 * t; const at = [r * Math.cos(a), r * Math.sin(a), 1.9 + 6.1 * t]; return [{ shape: 'turned', outline: [[0, 0], [0.16, 0.1], [0.24, 0.4, 0.2], [0.6, 0.62], [0.5, 0.56], [0, 0.3]], wave: [5, 0.14], at, rot: [-0.9 * Math.sin(a), 0.9 * Math.cos(a), 0], color: k === 1 ? '#ffffff' : BLOOM, emissive: BLOOM, glow: 0.3, roughness: 0.5 }]; }),
  ],
});

/** A trellis arch over the mouth of a lane: two posts, a bow of laths, and what has grown over it. */
const arch = (id, x, y, w, turn = 0) => {
  const bow = (r, z = 3.1) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [r * Math.cos(a), 0, z + r * 0.8 * Math.sin(a)]; });
  return neat({
    id, x, y,
    base: [
      ...[-0.34, 0.34].map((d) => ({ shape: 'rod', points: [[w, 0, 0], ...bow(w), [-w, 0, 0]].map(([a, , z]) => [a * Math.cos(turn) - d * Math.sin(turn), a * Math.sin(turn) + d * Math.cos(turn), z]), size: [0.11], color: '#e7efe6', roughness: 0.6 })),
      ...bow(w).concat([[w, 0, 1.2], [w, 0, 2.2], [-w, 0, 1.2], [-w, 0, 2.2]]).map(([a, , z]) => ({ shape: 'rod', points: [-0.5, 0.5].map((d) => [a * Math.cos(turn) - d * Math.sin(turn), a * Math.sin(turn) + d * Math.cos(turn), z]), size: [0.07], color: '#e7efe6', roughness: 0.6 })),
      ...bow(w * 1.03).slice(1, -1).flatMap(([a, , z], i) => [leaf([a * Math.cos(turn), a * Math.sin(turn), z + 0.1], i * 1.9, 0.35, 0.8, i % 2 ? LEAF : '#2c7a42'), ...(i % 3 === 1 ? [{ shape: 'sphere', size: [0.26, 0.26, 0.2], at: [a * Math.cos(turn), a * Math.sin(turn) - 0.4, z + 0.16], color: MOON, emissive: MOON, glow: 0.5 }] : [])]),
    ],
  });
};

/** A root along a wall: it lies on top of it, thicker at one end, with side roots that go into the earth. */
const along = (pts, step) => {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
};
const root = (id, pts, back, seed = 0) => {
  const [x, y] = pts[0];
  const line = along(pts, 1.6);
  const wig = (i, k) => 0.13 * Math.sin(i * 1.7 + k + seed);
  return neat({
    id, x, y,
    base: [
      ...[[0.3, 0, 2.62], [0.22, 2.1, 2.5]].map(([size, k, z]) => ({ shape: 'rod', points: line.map(([a, b], i) => [a - x + wig(i, k), b - y + wig(i, k + 1.3), z + 0.12 * Math.sin(i * 1.1 + k)]), size: [size], ...bark })),
      ...line.filter((_, i) => i % 3 === 1).map(([a, b], i) => ({ shape: 'rod', points: [[a - x, b - y, 2.6], [a - x + back[0] * 0.5, b - y + back[1] * 0.5, 1.9], [a - x + back[0] * (0.75 + 0.1 * (i % 2)), b - y + back[1] * 0.75, 0]], size: [0.16], ...bark })),
      ...line.filter((_, i) => i % 4 === 2).map(([a, b], i) => leaf([a - x, b - y, 2.85], i * 2.1 + seed, 0.4, 0.8, i % 2 ? LEAF : '#2c7a42')),
    ],
  });
};

/** A glazed case in a top corner, with something in it that should not be in there. */
const fernCase = (x, y) => neat({
  id: 'case', x, y, z: -0.5,
  base: [
    { shape: 'box', size: [5.2, 3.6, 0.9], at: [0, 0, 0.45], round: 0.12, ...iron },
    { shape: 'turned', outline: [[2.3, 0.8], [1.5, 1.35, 0.5], [0, 1.6]], size: [1, 0.68, 1], rough: 0.25, seed: 5, ...moss },
    ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU; const l = 1.5 + 0.5 * (i % 3); return { shape: 'rod', points: [[0, 0, 1.4], [0.5 * Math.cos(a), 0.34 * Math.sin(a), 2.4 + 0.5 * (i % 2)], [l * Math.cos(a), 0.66 * l * Math.sin(a), 2.9 + 0.4 * (i % 3)], [1.16 * l * Math.cos(a), 0.75 * l * Math.sin(a), 2.4]], size: [0.1], color: i % 2 ? LEAF : '#2f8a48', roughness: 0.6 }; }),
    { shape: 'sphere', size: [0.17], at: [-0.5, -0.9, 2.5], mirror: true, color: FIREFLY, emissive: FIREFLY, glow: 2 }, // two eyes
    { shape: 'plate', points: [[-2.4, 0], [2.4, 0], [2.4, 3.2], [-2.4, 3.2]], size: [0.07], at: [0, -1.6, 0.9], rot: [Q, 0, 0], color: MOON, opacity: 0.2, roughness: 0.05 },
    ...[[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]].map(([a, b]) => ({ shape: 'rod', points: [[a, b, 0.8], [a, b, 4.1], [a * 0.5, 0, 6], [0, 0, 6.1]], size: [0.1], round: 0.3, ...iron })),
    ...[[-2.4, -1.6, 2.4, -1.6], [2.4, -1.6, 2.4, 1.6], [2.4, 1.6, -2.4, 1.6], [-2.4, 1.6, -2.4, -1.6]].map(([a, b, c, d]) => ({ shape: 'rod', points: [[a, b, 4.1], [c, d, 4.1]], size: [0.1], ...iron })),
    { shape: 'turned', outline: [[0, 6], [0.3, 6.05], [0.14, 6.3], [0.24, 6.6, 0.2], [0, 7]], ...iron },
  ],
});
/** A watering can that somebody put down a hundred years ago. A plant has moved in. */
const can = (x, y) => neat({
  id: 'can', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.9, 0], [1.96, 0.16, 0.05], [1.86, 0.34], [1.76, 3.5], [1.9, 3.66, 0.06], [1.62, 3.8], [1.5, 3.5], [0, 3.3]], color: '#7e9a92', metalness: 0.7, roughness: 0.5, finish: 'hammered' },
    { shape: 'rod', points: [[-1.7, -0.2, 0.9], [-2.9, -0.6, 2], [-3.5, -0.9, 4.4]], size: [0.26], color: '#7e9a92', metalness: 0.7, roughness: 0.5 },
    { shape: 'turned', outline: [[0.26, 0], [0.8, 0.7], [0.8, 0.86, 0.05], [0, 1]], at: [-3.45, -0.88, 4.2], rot: [0.3, -0.6, 0], color: '#c79a4a', metalness: 0.9, roughness: 0.3 },
    { shape: 'rod', points: [[1.7, 0.3, 0.9], [3, 0.6, 1.8], [2.7, 0.5, 4.2], [0.4, 0.1, 5.4], [-1.3, -0.2, 3.7]], size: [0.15], color: '#7e9a92', metalness: 0.7, roughness: 0.5 },
    { shape: 'turned', outline: [[1.5, 3.2], [0.9, 3.9, 0.5], [0, 4.1]], rough: 0.3, seed: 2, ...moss },
    ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.2; return { shape: 'rod', points: [[0.3 * Math.cos(a), 0.3 * Math.sin(a), 3.9], [0.9 * Math.cos(a), 0.9 * Math.sin(a), 5.6 + 0.3 * (i % 3)], [2.1 * Math.cos(a), 2 * Math.sin(a), 5.2 + 0.5 * (i % 2)]], size: [0.1], ...green }; }),
    ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.2; return leaf([2 * Math.cos(a), 1.9 * Math.sin(a), 5.3 + 0.5 * (i % 2)], a - Q, -0.3, 1.1, i % 2 ? LEAF : '#2c7a42'); }),
  ],
});

// ---- the walls that guide the ball
const ROOF = [[6, 76.4], [10.6, 73.5], [16, 70.2]]; // over the trellis: whatever comes down goes on to the middle
const RAMP_L = [[9.7, 57.6], [10.4, 62], [10.5, 73.5]];
const RAMP_R = [[16, 57.6], [15.7, 62], [16, 70.2]];
const STUMP = [[6, 59.4], [7.9, 57], [9.7, 57.6]]; // where both brambles come out of the ground
const TRAP_L = [[30.4, 62.2], [30.3, 65], [30.9, 68.6], [32.6, 70.6], [36.2, 70.4]];
const SHELF = [[36.2, 70.4], [36.4, 69], [47.2, 63.2]]; // behind the pods. What comes down the right side rolls along it to the hatch
const TRAP_R = [[36.4, 69], [36.9, 65], [37.3, 61.2]];
const HATCH = { x: 49.6, y: 65.2 };
const pod = (i, off = 0.75) => { const [[ax, ay], [bx, by]] = [SHELF[1], SHELF[2]]; const l = Math.hypot(bx - ax, by - ay); const [ux, uy] = [(bx - ax) / l, (by - ay) / l]; return [r1(ax + ux * i + uy * off), r1(ay + uy * i - ux * off)]; };

const VINES = [
  // to be cut: thorns, dull leaves, yellow flowers
  { id: 'creeper', thorny: true, colors: [THORN, FIREFLY], path: [[7.2, 57], [5.4, 53.4], [3, 52.3], [1.7, 54.4]], rate: 0.5, tender: 5.5, start: 1.5, flower: 1.6, door: 4.6, room: [[0, 52], [0, 79], [6, 79], [6, 59.4], [7, 57], [5, 52]], points: 100, bloom: 7500 },
  { id: 'bramble', thorny: true, colors: [THORN, FIREFLY], path: [[8.6, 56.8], [10.4, 53.2], [13, 52.4], [15.6, 54.2]], rate: 0.55, tender: 5.5, start: 1.5, flower: 1.6, door: 6, room: [[9.5, 57.6], [10.3, 70], [16, 70], [16, 54], [12, 51.5], [9, 54]], points: 100, bloom: 7500 },
  // to be left alone: green leaves, pink flowers
  { id: 'rose', path: [[30.2, 66.6], [28.4, 62.6], [25.2, 59.8], [21.8, 58.2]], colors: [LEAF, BLOOM], rate: 0.7, tender: 6, start: 2, flower: 2, points: 50, bloom: 10000 },
  { id: 'honeysuckle', path: [[37.5, 60.2], [38.4, 56.4], [40.4, 52.8], [43.2, 49.6]], colors: ['#58b848', BLOOM], rate: 0.6, tender: 5, start: 2, flower: 0, points: 50 },
  { id: 'ivyL', path: [[0.35, 47], [1.2, 43.4], [2.9, 39]], colors: ['#4aa890', BLOOM], rate: 0.27, tender: 4, start: 2, flower: 0, w: 1.1, points: 50 },
  { id: 'ivyR', path: [[51.65, 47], [50.8, 43.4], [49.1, 39]], colors: ['#4aa890', BLOOM], rate: 0.27, tender: 4, start: 2, flower: 0, w: 1.1, points: 50 },
];

const table = (() => {
  const t = base({ lane: FIREFLY, flash: MOON, flash2: FIREFLY });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'wood', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);
  for (const f of t.flippers) f.len = 9.3; // the way down between them is a little wider: the ivy saves enough balls

  // the left: the gutter lane by the wall, and beside it the trellis
  wall('laneL', [[6, 59.4], [6, 76.4]]);
  wall('stump', STUMP);
  wall('rampL', RAMP_L);
  wall('rampR', RAMP_R);
  wall('roof', ROOF);
  post('p7', [16, 57.6]);
  post('p9', [6, 76.4]);
  t.spinners.push({ id: 'vane', x: 3, y: 67, w: 5.6, h: 2.2, lamp: 'spin' });
  t.ramps.push({
    id: 'trellis', entry: { x: 13, y: 63, r: 2.5, minSpeed: 30 }, width: 4.6,
    path: [[13.1, 61.6, 0.15], [13, 66, 1.3], [12.6, 71.5, 3.3], [12.2, 78.5, 5.4], [13.6, 86, 7.1], [19.5, 91.6, 8.2], [29, 92.6, 8.5], [37, 88.4, 8.3],
      ...[[78, 8.05], [30, 7.7], [-20, 7.3], [-70, 6.9], [-120, 6.4], [-170, 5.9], [140, 5.4], [95, 4.9], [50, 4.5]].map(([a, z], i) => [...on(LOOP.x, LOOP.y, 5.6 + 0.08 * i, a).map(r1), z]),
      [47.6, 79, 4.15], [48.3, 70, 3.9], [48.2, 58, 3.7], [47.4, 46, 3.45], [46.8, 37.4, 3.2]],
    styles: [[0, 'ramp'], [4, 'wire']], exit: { maxSpeed: 85, spread: 4 },
  });

  // the middle: the flytrap in its bay of roots
  wall('trapL', TRAP_L);
  wall('trapR', TRAP_R);
  post('p10', [30.4, 62.2]);
  post('p11', [37.3, 61.2]);
  t.kickers.push({ id: 'trap', ...TRAP, r: 2.5, hold: 0.9, points: 1500, captureSpeed: 230, eject: { angleDeg: 255, speed: 165, spread: 0.06 } });

  // the right: seed pods under a shelf of roots, and the hatch of the compost behind it
  wall('shelf', SHELF);
  [0, 1, 2].forEach((i) => t.drops.push({ id: 'pod' + (i + 1), bank: 'A', a: pod(1.9 + i * 3.2), b: pod(4.7 + i * 3.2), points: 400 }));
  t.holes.push({ id: 'hatch', ...HATCH, r: 2.1, to: 'burrow', points: 1000, captureSpeed: 700 });
  const burrow = [[HATCH.x, HATCH.y, -4.4], [44, 55, -4.6], [31, 46.5, -4.6], [17, 44.5, -4.6], [8.8, 46.6, -4.3]];
  t.ramps.push({ id: 'burrow', kind: 'tunnel', speed: 95, path: burrow, exit: { pop: true, vx: 60, vy: 70, spread: 8 } });
  t.standups.push({ id: 'bell1', kind: 'bell', a: [51.35, 50.2], b: [51.35, 54], mat: 'plastic', points: 500 }, { id: 'bell2', kind: 'bell', a: [51.35, 54.8], b: [51.35, 58.6], mat: 'plastic', points: 500 });

  for (const [id, x, y, r] of CAPS) t.bumpers.push({ id, x, y, r, points: 100 });
  t.vines = VINES;
  t.lurkers = [{ id: 'compost', x: 26, y: 47, roam: 13, r: 7.5, h: 1.7, speed: 15, hunt: 0.5, on: false, eyes: 3, color: FIREFLY, points: 500 }];

  for (const [id, x, y] of [['mult2', 21, 32.1], ['mult3', 26, 31.1], ['mult5', 31, 32.1], ['extra', 14.6, 30], ['save', 26, 21.5]]) Object.assign(lamp(id), { x, y });
  const arrow = (id, x, y, rotDeg, color, size = 1.3) => ({ id, x, y, size, shape: 'arrow', color, rotDeg, group: 'shots' });
  t.lamps.push(
    arrow('shotGutter', 4.4, 48.6, 102, FIREFLY),
    { id: 'spin', x: 3, y: 62.4, size: 1, shape: 'circle', color: '#7dff8a', group: 'shots' },
    arrow('shotTrellis', 14.6, 48.4, 102, FIREFLY),
    arrow('shotRose', 22.6, 53.2, 94, BLOOM),
    arrow('shotTrap', 33, 57.2, 84, '#ff5a6a'),
    arrow('shotPods', 37.8, 50.8, 70, '#7dff8a', 1.2),
    arrow('shotHatch', 44, 59.3, 52, '#c9a06a', 1.2),
    arrow('shotBells', 44.6, 53.3, 10, MOON, 1.1),
    ...[0, 1, 2].map((i) => { const [x, y] = pod(3.3 + i * 3.2, 2.7); return { id: 'dropA' + (i + 1), x, y, size: 0.85, shape: 'circle', color: '#7dff8a', group: 'drops' }; }),
    { id: 'shotToads', x: 21.4, y: 78.6, size: 0.9, shape: 'circle', color: '#ff8fb0', group: 'shots' },
    { id: 'frost', x: 26, y: 26.4, size: 1.1, shape: 'star', color: MOON, group: 'shots' },
    { id: 'jackpot', x: 37.4, y: 30, size: 1.4, shape: 'star', color: FIREFLY, group: 'shots' },
    { id: 'guardL', x: 8.4, y: 41, size: 0.8, shape: 'circle', color: '#7dffd8', group: 'guards' },
    { id: 'guardR', x: 43.6, y: 41, size: 0.8, shape: 'circle', color: '#7dffd8', group: 'guards' },
    { id: 'rail', x: 40.6, y: 46.6, size: 0.8, shape: 'circle', color: '#7dffd8', group: 'guards' },
    { id: 'seed1', x: 22.4, y: 42.2, size: 0.85, shape: 'circle', color: BLOOM, group: 'bouquet' },
    { id: 'seed2', x: 26, y: 43.2, size: 0.85, shape: 'circle', color: FIREFLY, group: 'bouquet' },
    { id: 'seed3', x: 29.6, y: 42.2, size: 0.85, shape: 'circle', color: FIREFLY, group: 'bouquet' },
    ...storyRing(26, 41, 7.2, [THORN, BLOOM, '#ff5a6a', '#c9a06a', MOON]),
    ...chase(burrow, 7, '#c9a06a'),
  );
  // the line of lamps over the tunnel leaves out those that would lie on another lamp, a label or the rim of a hole
  t.lamps = t.lamps.filter((l) => !/^tun[2347]$/.test(l.id));
  t.flashers.push({ id: 'flTrap', x: 38.6, y: 72.2, z: 2.6, color: BLOOM, group: 'mid' }, { id: 'flGate', x: 8, y: 77.8, z: 2.6, color: LEAF, group: 'mid' });
  t.toys.push(
    ...CAPS.map(([id, x, y, r], i) => (id === 'puff' ? puffball(id, x, y, r) : toadstool(id, x, y, r, i ? '#c2305a' : '#d8402e', i ? '#ffd9e8' : '#fff1d0', 3 + 4 * i))),
    jaw(-1), jaw(1), obelisk(LOOP.x, LOOP.y),
    arch('archL', 3, 61.2, 2.75),
    root('rootRoof', ROOF, [0.3, 0.9], 1), root('rootTrap', TRAP_L, [-0.9, 0.2], 2), root('rootShelf', SHELF.slice(1), [0.4, 0.8], 4),
    fernCase(4.6, 103.3), can(51.2, 103.2),
  );
  return t;
})();

// ---- a waltz for a harp and a glass in the small hours; when something wakes it walks faster
const MUSIC = {
  bpm: 126, beats: 3, echo: 1.5,
  band: { lead: ['glass', 0.9], second: ['strings', 0.6], arp: ['harp', 0.55], pad: ['strings', 0.5], bass: 'contrabass', drums: 'hands' },
  parts: {
    dew: { chords: 'i | i | VI | VI | iv | iv | V | V', arp: '1 . 5 8 . 5', pad: 'o - -' },
    moon: {
      chords: 'i | VI | III | VII | iv | i | V | V',
      lead: `5 - 1' | 6 - 1' | 7 - 5 | 2' - . | 4' 3' 1' | 5 - . | 2' - 7 | 5 . .`,
      arp: '1 3 5 8 5 3', bass: '1 . .', drums: { kick: 'x . .', hat: '. o o' },
    },
    fireflies: {
      chords: 'VI | VII | i | i | VI | iv | V | V',
      lead: `1' . 3' 4' 3' 1' | 2' . 4' 2' 7 . | 5' - 3' 1' . . | 5 . . . 1' 3' | 4' . 3' 1' 6 . | 4' - 1' 6 . . | 5' . 4' 2' 7 2' | 5 - - . . .`,
      second: '. | . | 3 - 5 | 1 - . | . | . | 7 - 2\' | 5 - .',
      arp: '1 5 8 5 3 5', bass: '1 . 5', pad: 'o - -', drums: { kick: 'x . .', snare: '. . o', hat: 'o x x' },
    },
    roots: {
      chords: 'i | bII | i | VII | iv | bII | V | V',
      lead: `1' . 1' 5 . 1' | b2' . 4' b2' . . | 1' . 3' 5' . 3' | 2' - 7 . . . | 4' . 4' 1' . 4' | b2' . 6' 4' . b2' | 2' . 7 5 7 2' | 5' - - . . .`,
      arp: '1 5 1 8 5 1', bass: '1 . 1 1 . 5', pad: 'x - -', drums: { kick: 'x . . x . .', snare: '. . x . . x', hat: 'x o x x o x' },
      band: { lead: 'fiddle' },
    },
    bloom: {
      chords: 'i | III | VII | iv | VI | III | V | V',
      lead: `5' . 3' 1' . 3' | 5' . 7' 5' 3' . | 4' . 2' 7 . 2' | 4' - 1' 6 . . | 6' . 4' 1' . 4' | 5' . 3' 7 . 3' | 2' . 4' 5' 4' 2' | 7' - 5' . . .`,
      second: `3 - 5 | 5 - 7 | 2' - 7 | 1' - 6 | 1' - 6 | 7 - 5 | 7 - 2' | 5 - 7`,
      arp: '1 3 5 8 5 3', bass: '1 . 5 1 . 5', pad: 'x - -', drums: { kick: 'x . . x . x', snare: '. . x . . x', hat: 'x x x x x x' },
      band: { second: ['horn', 0.6], pad: ['choir', 0.6] },
    },
    dawn: { chords: 'VI | iv | V | i', lead: `1' - 6 | 4' - 1' | 2' - 7 | 1' - -`, arp: '1 3 5 8 5 3', pad: 'o - -', bass: '1 - -' },
  },
  fill: { hat: 'x x x x x x', snare: '. . . o x X' },
  play: { wait: 'dew', play: 'moon fireflies moon', chapter: 'roots', multi: 'bloom', over: 'dawn' },
};

const ALL = VINES.map((v) => v.id);
const grow = (ids, opts) => ids.map((part) => ({ part, ...opts }));
const CALM = [{ gi: 1 }, { room: null }, ...grow(ALL.filter((id) => !/^ivy/.test(id)), { rate: 1 })]; // how fast the ivy grows is up to the plugin

export default {
  manifest: {
    format: 1, id: 'overgrown', name: 'Overgrown', version: '1.0.0', order: 230, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A glasshouse nobody has weeded for a hundred years. The vines grow while you play: cut them back with the ball before they close the lanes, or let one reach the end of its way and bloom.',
    plugins: ['plugins/gardener.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.8, drop: { threshold: 40 }, bumper: { kick: 190 }, sling: { kick: 240 }, nudge: { strength: 28 }, vines: { frost: 7, frosts: 1 } },
  table,
  skin: {
    emblem: 'moon',
    palette: { bg1: NIGHT, bg2: '#06120c', line: '#a8c8a0', accent: LEAF, accent2: BLOOM, text: '#eef8e8', ui: '#7ddf8c' },
    playfield: { art: 'art/playfield.svg', font: '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif', glow: 0 },
    finishes: { wall: 'bark', cabinet: 'planks', bumperBody: 'bark', bumperCap: 'leather', plastic: 'plastic' },
    materials: MAT({
      wall: { color: '#6b5236', roughness: 0.9 }, cabinet: { color: '#1d3a2a', roughness: 0.7 }, rail: { color: '#b8c8bc', roughness: 0.25, metalness: 1 },
      plastic: { color: '#e4efe2', roughness: 0.35 }, rubber: { color: '#16241a', roughness: 0.85 }, post: { color: '#d8e6d0', roughness: 0.5 },
      sling: { color: '#5fae3c', roughness: 0.6 }, flipper: { color: '#f2f6ea', roughness: 0.35 }, flipperRubber: { color: BLOOM },
      bumperBody: { color: '#d8c8a4', roughness: 0.9 }, bumperCap: { color: '#8a5a3a', roughness: 0.6, emissive: '#ff9a4a' }, bumperRing: { color: '#c9a06a' },
      target: { color: MOON, roughness: 0.25, emissive: '#7fb8e8' }, dropTarget: { color: '#7fbf4a', roughness: 0.5 }, ramp: { color: '#d8f2e4', roughness: 0.06, metalness: 0.1, opacity: 0.38 },
      plunger: { color: '#c9a04a', roughness: 0.25, metalness: 1 },
    }),
    room: { kind: 'greenhouse', level: 1, haze: 0.25 },
    lighting: {
      background: ['#04100a', NIGHT], exposure: 1.3, env: 0.85,
      ambient: { color: '#cfe4e0', intensity: 0.6 }, key: { color: MOON, intensity: 1.3, pos: [-24, 92, 30] },
      lights: [{ color: '#8fd8a0', intensity: 60, pos: [26, 74, 16], distance: 58 }, { color: FIREFLY, intensity: 34, pos: [8, 48, 13], distance: 44 }, { color: BLOOM, intensity: 30, pos: [44, 62, 13], distance: 42 }, { color: MOON, intensity: 46, pos: [26, 24, 16], distance: 56 }],
      bloom: { strength: 0.45, radius: 0.55, threshold: 1.6 },
    },
    backbox: { title: 'OVERGROWN', art: 'art/backglass.svg', bg: '#07140d', fg: '#eef8e8', font: '"Palatino Linotype", Palatino, Georgia, serif', frame: '#3b5a42', display: { type: 'dmd', color: '#9dff8a' } },
    sound: { style: 'em', root: 57, scale: 'minor', bright: 0.95, reverb: 0.55, bumperPitch: 0.8, music: MUSIC },
  },
  rules: {
    howTo: ['Thorns and yellow flowers: cut them, they shut the lanes.', 'Green leaves: let them grow, they help you.', 'Hit a flower. The midnight rose pays most.', 'LAUNCH brings a frost: the vines stop, and break.'],
    action: 'brings a frost: nothing grows, and every vine breaks where you hit it',
    game: { balls: 3, extraBalls: 1, replay: 1800000, skill: { top1: 8000, top2: 15000, top3: 8000 } },
    shots: {
      ramp: { on: 'ramp', id: 'trellis', phase: 'exit', lamp: 'shotTrellis', name: 'THE TRELLIS' },
      gutter: { on: 'spinner', id: 'vane', lamp: 'shotGutter', name: 'THE GUTTER' },
      trap: { on: 'kicker', id: 'trap', lamp: 'shotTrap', name: 'THE FLYTRAP' },
      pods: { on: 'drop', lamp: 'shotPods', name: 'SEED PODS' },
      hatch: { on: 'hole', id: 'hatch', lamp: 'shotHatch', name: 'THE COMPOST' },
      bells: { on: 'standup', kind: 'bell', lamp: 'shotBells', name: 'BELL JARS' },
      toads: { on: 'bumper', lamp: 'shotToads', name: 'TOADSTOOLS' },
      cut: { on: 'cut', name: 'CUT A VINE' },
      flower: { on: 'vine', phase: 'flower', lamp: 'shotRose', name: 'A FLOWER' },
      rose: { on: 'vine', id: 'rose', phase: 'flower', lamp: 'shotRose', name: 'THE MIDNIGHT ROSE' },
      ice: { on: 'vine', phase: 'break', lamp: 'frost', name: 'BREAK A FROZEN VINE' },
      beast: { on: 'lurker', phase: 'touch', lamp: 'seed2', name: 'WHAT IS IN THE COMPOST' },
    },
    story: {
      name: 'A Night In The Glasshouse',
      description: 'Three cuts, flowers, pods or bell jars light the flytrap and the trellis, which start the next chapter of the night. After five chapters the whole house blooms at once.',
      start: ['trap', 'ramp', 'hatch'],
      qualify: { shot: ['cut', 'flower', 'pods', 'bells'], count: 3, say: 'THE FLYTRAP IS HUNGRY' },
      chapters: [
        { id: 'pruning', name: 'PRUNING', lamp: 'ch1', image: 'art/chapters/pruning.svg', intro: ['THE BRAMBLES ARE OUT OF HAND', 'CUT THEM BACK'], time: 50, shotScore: 3000, award: 40000,
          goals: [{ shot: ['cut', 'flower'], count: 4, say: 'CUT THE VINES' }],
          onStart: [{ gi: 1, color: '#dcffc8' }, { room: { color: '#7ab070', level: 0.7 } }, ...grow(['creeper', 'bramble'], { len: 7, rate: 3 }), ...grow(['rose', 'honeysuckle'], { rate: 2 })], onEnd: CALM },
        { id: 'midnight', name: 'MIDNIGHT BLOOM', lamp: 'ch2', image: 'art/chapters/midnight.svg', intro: ['ONE NIGHT A YEAR IT OPENS', 'LET THE ROSE GROW, THEN HIT IT'], time: 60, shotScore: 10000, award: 60000,
          goals: [{ shot: 'flower', count: 1, say: 'HIT A FLOWER' }],
          onStart: [{ gi: 0.7, color: MOON }, { room: { color: MOON, level: 0.4, haze: 0.4 } }, { part: 'rose', len: 9, rate: 6 }], onComplete: [{ flash: 'all', dur: 0.8 }, { slow: 0.5, sec: 1.2 }], onEnd: CALM },
        { id: 'feeding', name: 'FEEDING TIME', lamp: 'ch3', image: 'art/chapters/feeding.svg', intro: ['THE FLYTRAP WANTS SUPPER', 'SHAKE FLIES OUT OF THE TOADSTOOLS'], time: 55, shotScore: 2000, award: 50000,
          goals: [{ shot: 'toads', count: 6, say: 'SHAKE THE TOADSTOOLS' }, { shot: 'trap', count: 1, say: 'FEED THE FLYTRAP' }],
          onStart: [{ gi: 0.75, color: '#ff9ab0' }, { room: { color: '#ff5a6a', level: 0.7, sweep: 0.15 } }, { part: 'honeysuckle', len: 99 }], onEnd: CALM },
        { id: 'compost', name: 'SOMETHING IN THE COMPOST', lamp: 'ch4', image: 'art/chapters/compost.svg', intro: ['THE HEAP IS WARM. IT BREATHES', 'ROLL OVER IT. SEND IT BACK TO SLEEP'], time: 50, shotScore: 4000, award: 50000,
          goals: [{ shot: ['beast', 'hatch'], count: 4, say: 'ROLL OVER WHAT CRAWLS' }],
          onStart: [{ part: 'compost', on: true }, { quake: 0.5, sec: 1.6 }, { gi: 0.85, color: '#ecc890' }, { room: { color: '#7a5228', level: 0.5, haze: 0.62 } }, { smoke: 0.15, at: 'hatch', color: '#b8c8a0', sec: 1 }],
          every: { sec: 9, do: [[{ quake: 0.25, sec: 0.7 }], [{ smoke: 0.1, at: 'hatch', color: '#b8c8a0', sec: 0.8 }]] }, onEnd: [{ part: 'compost', on: false }, ...CALM] },
        { id: 'frost', name: 'THE FIRST FROST', lamp: 'ch5', image: 'art/chapters/frost.svg', intro: ['SOMEBODY LEFT THE DOOR OPEN', 'BREAK WHAT IS FROZEN'], time: 45, shotScore: 5000, award: 60000,
          goals: [{ shot: 'ice', count: 4, say: 'BREAK FOUR FROZEN VINES' }],
          onStart: [...grow(['creeper', 'bramble'], { len: 7 }), { part: 'rose', len: 9 }, { part: 'honeysuckle', len: 9, frost: 45 }, { gi: 0.8, color: '#a8d0ff' }, { room: { color: '#a8d0ff', level: 0.95, haze: 0.5 } }], onEnd: [{ part: 'rose', frost: 0.1 }, ...CALM] },
      ],
      finale: { id: 'bloom', name: 'EVERYTHING IN BLOOM', lamp: 'finale', image: 'art/chapters/bloom.svg', intro: ['THE WHOLE HOUSE OPENS AT ONCE', 'EVERY LIT SHOT IS A JACKPOT'], time: 60, multiball: 3,
        jackpot: { shots: ['flower', 'ramp', 'gutter', 'trap', 'pods', 'hatch'], value: 14000, step: 1400 },
        onStart: [{ ballSave: 7 }, ...grow(ALL, { bloom: true, rate: 5 }), { gi: 1.25, color: '#ffe0f0' }, { room: { color: '#8a5070', level: 0.9, haze: 0.82, sweep: 0.15 } }, { quake: 0.4, sec: 1.4 }],
        every: { sec: 7, do: [[{ show: 'sweepUp' }], [{ flash: 'all', dur: 0.3 }]] }, onEnd: [...CALM, ...grow(['ivyL', 'ivyR'], { rate: 1 })] },
    },
  },
  files: {
    'README.md': `# Overgrown

A pinball table in a glasshouse that nobody has weeded for a hundred years. Its vines are walls that grow while you play.

* Those with thorns and yellow flowers close the gutter lane and the mouth of the trellis. Cut them: hit the green end. If one is
  already in flower, the lane is shut until you hit the flower.
* Those with green leaves are on your side. The midnight rose pays when it blooms, the honeysuckle grows into a rail that leads the
  ball into the flytrap, and the ivy closes an outlane until it has saved a ball. It grows back more slowly each time.
* LAUNCH brings a frost, once for each ball: nothing grows for a few seconds, and every vine breaks wherever you hit it.

Three cuts, flowers, pods or bell jars light a chapter; the flytrap, the trellis or the compost hatch starts it. After five chapters
the whole house blooms.

Designed by Carter Cole, built with an AI assistant (Claude).
`,
    'plugins/gardener.js': `// The gardener. It tells cuts from rustles, pays for the rose and for a bouquet of all three flowers, lets an ivy go once it has
// saved a ball and the honeysuckle once it has led one into the flytrap, hands out frosts for the top lanes, and works the jaws.
const ROSE = 5000; // every rose is worth so much more than the one before
const BOUQUET = 40000; // one flower of each: the rose, the creeper and the bramble
const LED = 7500; // the honeysuckle led a ball into the flytrap
const HELD = 2500; // an ivy kept a ball out of the outlane
const SEEDS = new Map([['rose', 'seed1'], ['creeper', 'seed2'], ['bramble', 'seed3']]); // the lamp of each flower of the bouquet
const SHUT = new Map([['creeper', 'GUTTER OVERGROWN'], ['bramble', 'TRELLIS OVERGROWN']]);
const LIT = new Map([['ivyL', 'guardL'], ['ivyR', 'guardR'], ['honeysuckle', 'rail']]); // the lamp that says that it has grown all the way
const CAPS = ${JSON.stringify(CAPS.map(([id]) => id))};
const LEAF = '${LEAF}';
const BLOOM = '${BLOOM}';
const MOON = '${MOON}';
const FIREFLY = '${FIREFLY}';
export default {
  id: 'gardener',
  name: 'The Gardener',
  kind: 'feature',
  description: 'Pays for cuts, flowers and a whole bouquet, lets a vine go when it has done its work, and brings a frost for the top lanes.',
  setup(api) {
    const own = () => api.own(() => ({ roses: 0, picked: [], hints: 0 }));
    const vine = (id) => api.part(id).state;
    const ivy = new Map(); // id: it has held a ball, and is about to let go
    const tired = new Map(); // id: how many balls it has held since this ball was served. It grows back half as fast each time
    const wobble = new Map(CAPS.map((id) => [id, 9])); // how long ago a toadstool was hit
    let bite = 0; // 0 open, 1 shut: the flytrap
    let want = 0;
    let t = 0;
    api.fx.smoke({ amount: 0 }); // so that the first puff does not halt the game

    api.audio.define('trapShut', (a) => { a.noise({ f: 900, f2: 300, q: 1.2, dur: 0.1, gain: 0.35 }); a.tone({ type: 'triangle', f: 330, f2: 196, dur: 0.14, gain: 0.2 }); a.noise({ f: 3200, q: 4, dur: 0.03, gain: 0.25, t: 0.05 }); });
    api.audio.define('trapOpen', (a) => { a.tone({ type: 'triangle', f: 262, f2: 392, dur: 0.12, gain: 0.14 }); a.noise({ f: 1800, f2: 3400, q: 2, dur: 0.08, gain: 0.14 }); });
    api.audio.define('bouquet', (a) => { for (let i = 0; i < 7; i++) a.tone({ type: 'sine', f: a.note(i % 2 ? i + 2 : i, 1), dur: 0.5, gain: 0.09, t: i * 0.07 }); });
    api.audio.define('held', (a) => { a.tone({ type: 'triangle', f: a.note(0, 1), dur: 0.12, gain: 0.12 }); a.tone({ type: 'triangle', f: a.note(4, 1), dur: 0.2, gain: 0.12, t: 0.09 }); });

    let frosts = 1; // in hand
    const frostLamp = () => api.lamps.set('frost', frosts > 0);

    api.on('vine', (e) => {
      const at = { x: e.x, y: e.y };
      if (e.phase === 'cut' || e.phase === 'break') {
        api.emit('cut', { id: e.id, ball: e.ball, x: e.x, y: e.y });
        const me = own();
        if (LIT.get(e.id)) api.lamps.set(LIT.get(e.id), false);
        if (e.phase === 'cut' && me.hints < 3 && !SEEDS.get(e.id)) { me.hints += 1; api.hud.message('THAT ONE WAS ON YOUR SIDE', 1300, 1); }
        else if (e.phase === 'cut' && e.cut > 4) api.hud.message('SNIP  ' + Math.round(e.cut) + ' CM', 800, 1);
        if (e.phase === 'break') api.fx.ring(e.x, e.y, { color: MOON, radius: 5, dur: 0.4 });
      }
      if (e.phase === 'shut' && SHUT.get(e.id)) api.hud.message(SHUT.get(e.id), 1400, 2);
      if (e.phase === 'bloom') {
        api.lights.flash('mid', 0.4);
        api.hud.message(e.id === 'rose' ? 'THE MIDNIGHT ROSE IS OPEN' : 'IN FLOWER. HIT IT', 1600, 3);
        if (e.id === 'rose') {
          api.lamps.flash('shotRose', 3, 6);
          if (!api.game.story) { api.room({ color: '#a04a80', level: 0.75, haze: 0.15 }, 0.8); api.after(2.5, () => { if (!api.game.story) api.room(null, 2); }); }
        }
      }
      if (e.phase === 'grown' && LIT.get(e.id)) {
        api.lamps.set(LIT.get(e.id), true);
        if (own().hints < 3) api.hud.message(e.id === 'honeysuckle' ? 'A RAIL INTO THE FLYTRAP' : 'THE IVY GUARDS AN OUTLANE', 1300, 1);
      }
      if (e.phase === 'wither' && LIT.get(e.id)) { api.lamps.set(LIT.get(e.id), false); ivy.delete(e.id); }
      if (e.phase === 'flower') pick(e, at);
      if (e.phase === 'touch' && (e.id === 'ivyL' || e.id === 'ivyR') && !ivy.has(e.id) && vine(e.id).full) {
        // it has kept a ball out of the outlane: that was its work
        ivy.set(e.id, true);
        api.score.add(HELD, 'ivy', at);
        api.hud.message('THE IVY HELD', 1300, 2);
        api.audio.play('held');
        const id = e.id;
        api.after(1.4, () => { 
          if (!ivy.delete(id)) return;
          tired.set(id, (tired.get(id) || 0) + 1);
          api.part(id).on({ wither: true, rate: Math.pow(0.5, tired.get(id)) });
        });
      }
      if (e.phase === 'frost') {
        frosts = e.left;
        frostLamp();
        if (!api.game.story) { api.hud.message('FROST. EVERYTHING BREAKS', 1700, 3); api.room({ color: '#a8d0ff', level: 0.95, haze: 0.5 }, 0.6); }
        api.fx.smoke({ amount: 0.35, color: '#dcecff', sec: 1.2 });
      }
      if (e.phase === 'thaw' && !api.game.story) api.room(null, 2);
    });

    const pick = (e, at) => {
      const me = own();
      if (e.id === 'rose') {
        me.roses += 1;
        const pay = ROSE * Math.min(8, me.roses);
        api.score.add(pay, 'rose', at);
        api.hud.message('MIDNIGHT ROSE  ' + (pay + e.def.bloom).toLocaleString(), 2000, 4);
        api.fx.ring(e.x, e.y, { color: BLOOM, radius: 16, dur: 0.9 });
        api.fx.burst(e.x, e.y, { color: FIREFLY, count: 30, speed: 110 });
        api.lamps.show('radial', { x: e.x, y: e.y, dur: 1 });
      } else if (SHUT.get(e.id)) api.hud.message('THE WAY IS OPEN AGAIN', 1500, 3);
      if (!api.game.story) api.room(null, 2);
      const lamp = SEEDS.get(e.id);
      if (!lamp) return;
      if (!me.picked.includes(lamp)) me.picked.push(lamp);
      paint();
      if (['seed1', 'seed2', 'seed3'].some((s) => !has(s))) return;
      me.picked = [];
      api.score.add(BOUQUET, 'bouquet', at);
      api.hud.message('A WHOLE BOUQUET  ' + BOUQUET.toLocaleString(), 2400, 4);
      api.audio.play('bouquet');
      for (const s of ['seed1', 'seed2', 'seed3']) api.lamps.flash(s, 2, 8);
      api.after(2, paint);
    };
    const has = (s) => own().picked.includes(s);
    const paint = () => { for (const s of ['seed1', 'seed2', 'seed3']) api.lamps.set(s, has(s)); };

    // the flytrap
    api.on('kicker', (e) => {
      if (e.id !== 'trap') return;
      want = 1;
      api.audio.play('trapShut');
      if (!vine('honeysuckle').full) return;
      api.score.add(LED, 'honeysuckle', { x: e.x, y: e.y });
      api.hud.message('SWEET SCENT  ' + LED.toLocaleString(), 1500, 2);
      api.part('honeysuckle').on({ wither: true });
    });
    api.on('eject', (e) => { if (e.id === 'trap') { want = 0; api.audio.play('trapOpen'); } });

    api.on('bumper', (e) => {
      if (wobble.has(e.id)) wobble.set(e.id, 0);
      if (e.id === 'puff') api.fx.burst(e.x, e.y, { color: '#e8d8a8', count: 10, speed: 40 });
    });
    api.on('hole', (e) => { if (e.id === 'hatch') api.lamps.show('chase', { group: 'tunnel', dur: 0.9, hz: 14 }); });

    // the top lanes: another frost
    api.on('lanes:complete', () => {
      if (frosts >= 3) return;
      frosts += 1;
      api.part('creeper').on({ frosts: 1 });
      frostLamp();
      api.after(1.9, () => api.hud.message('ANOTHER FROST IN HAND', 1400, 2));
    });
    const fresh = () => {
      frosts = 1;
      ivy.clear();
      tired.clear();
      for (const id of LIT.values()) api.lamps.set(id, false);
      frostLamp();
      paint();
    };
    api.on('ball:ready', (e) => { if (!e.relaunch) fresh(); });
    api.on('game:start', fresh);

    api.onFrame(({ dt }) => {
      t += dt;
      bite += Math.max(-dt / 0.35, Math.min(dt / 0.07, want - bite));
      const open = 0.95 - 1.75 * bite + (want ? 0 : 0.05 * Math.sin(t * 1.3)); // it breathes while it waits
      api.fx.toy('jawL', (c) => { c.rotation.z = -open; });
      api.fx.toy('jawR', (c) => { c.rotation.z = open; });
      for (const id of CAPS) {
        const s = wobble.get(id);
        if (s > 1) continue;
        wobble.set(id, s + dt);
        const k = s + dt > 1 ? 0 : 0.26 * Math.exp(-5 * s) * Math.cos(s * 34);
        api.fx.toy('cap_' + id, (c) => { c.scale.set(1 + 0.5 * k, 1 - k, 1 + 0.5 * k); });
      }
    });
    return () => {
      for (const id of CAPS) api.fx.toy('cap_' + id, (c) => { c.scale.set(1, 1, 1); });
      for (const id of [...LIT.values(), ...SEEDS.values(), 'frost']) api.lamps.set(id, false);
    };
  },
};
`,
  },
};
