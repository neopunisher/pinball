// The Midnight Zone: a machine that stands on the sea bed, a thousand metres down. Two vents breathe bubbles that rise up the
// table. A ball that touches one is lifted over everything and carried along, past the jellyfish, until LAUNCH bursts the
// bubble, or its way ends over the top lanes. To port the way leads over the open clam; to starboard it ends on the spines of an
// urchin, unless a ball has sent the urchin to sleep. In the middle an anglerfish waits with its mouth open behind its lure, and
// the ramp runs up through the ribs of a whale.
import { AUTHORS, MAT, base, r1, storyRing } from './lib.mjs';

const CYAN = '#35f0e0';
const MAGENTA = '#ff4fd8';
const AMBER = '#ffb84a';
const PALE = '#c8f6ff';
const BONE = '#e9dfc4';
const ABYSS = '#03101c';
const Q = Math.PI / 2;
const TAU = 2 * Math.PI;

const CLAM = { x: 13.4, y: 69.6, r: 4.7 }; // the cup between its shells: open at the top, so only what comes from above gets in
const FISH = { x: 27.5, y: 63.3 }; // its gullet
const LURE = { from: 21.4, to: 33.6, y: 54 };
// the sill: from the head of the fish up to the ramp. In front of it the tube worms, behind it the garden
const SILL = { from: [32.4, 70], to: [41.9, 72.9] };
const SL = Math.hypot(SILL.to[0] - SILL.from[0], SILL.to[1] - SILL.from[1]);
const SD = [(SILL.to[0] - SILL.from[0]) / SL, (SILL.to[1] - SILL.from[1]) / SL];
const onSill = (s, out = 0.9) => [r1(SILL.from[0] + s * SD[0] + out * SD[1]), r1(SILL.from[1] + s * SD[1] - out * SD[0])];
const WORM = (i) => 0.5 + i * 3.1; // where the i-th worm begins on it
const RAMP = [[44.2, 59.4, 0.15], [44.4, 63.6, 0.9], [45, 68.6, 2.6], [45.7, 74.5, 4.7], [45.8, 83, 6.3], [43, 93, 7.1], [35, 101, 7.3], [25, 103.3, 7.2], [14, 100.9, 6.9], [6.4, 93, 6.5], [3.5, 81, 5.8], [3.2, 64, 5], [3.4, 50, 4.2], [4.4, 43, 3.7], [4.9, 39.5, 3.45], [5.2, 36.2, 3.2]];

/** Three decimals are plenty. */
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const bone = { color: BONE, fade: '#a89a7c', roughness: 0.75, finish: 'cast' };
const glows = (color, glow = 1.3) => ({ color, emissive: color, glow, roughness: 0.4 });

/** The anglerfish: a head that is mostly mouth, open towards the player. The ball rolls in between its teeth. Its skull and its back lie behind its throat, above where a ball can be. */
const angler = (x, y) => {
  const skin = { color: '#3a2440', fade: '#1a1024', roughness: 0.5, finish: 'leather' };
  const tooth = { color: '#f2ecd2', fade: '#b6a884', roughness: 0.3 };
  return neat({
    id: 'angler', x, y,
    parts: [
      { shape: 'sphere', size: [4.7, 3.5, 2.3], at: [0, 3.2, 4.9], rough: 0.5, seed: 3, ...skin },
      { shape: 'sphere', size: [3.1, 2.4, 1.5], at: [0, 4.2, 6.5], rough: 0.4, seed: 5, ...skin },
      // the upper lip, and the teeth that hang from it
      { shape: 'rod', points: [[-4.3, -2.2, 3.5], [-3.9, 0, 4.3], [-2.3, 1, 4.7], [0, 1.3, 4.8], [2.3, 1, 4.7], [3.9, 0, 4.3], [4.3, -2.2, 3.5]], size: [0.5], round: 1.4, ...skin, color: '#5a3358' },
      ...range(9, (i) => { const u = (i - 4) / 4; return { shape: 'cone', size: [0.2, i % 2 ? 1 : 1.5], at: [3.5 * u, 0.9 - 1.3 * u * u, i % 2 ? 4.05 : 3.8], rot: [Math.PI + 0.25, 0, 0], ...tooth }; }),
      // the lower jaw runs along the tops of the walls
      ...[-1, 1].flatMap((s) => range(4, (i) => ({ shape: 'cone', size: [0.22, i % 2 ? 1.1 : 1.6], at: [s * (3.75 + 0.1 * i), -3.2 + i * 1.15, 3.75], rot: [0, -s * 0.35, 0], ...tooth }))),
      // eyes that see nothing but light
      { shape: 'sphere', size: [0.85], at: [2.75, 2, 6.5], color: '#e7f7ee', roughness: 0.12, mirror: true },
      { shape: 'sphere', size: [0.42, 0.3, 0.42], at: [2.85, 1.32, 6.72], color: '#06121a', roughness: 0.05, mirror: true },
      // lights along its flanks, and a fringe of skin
      ...range(5, (i) => ({ shape: 'sphere', size: [0.17], at: [4.2 - 0.3 * i, 3 + 0.75 * i, 5.6 + 0.1 * i], mirror: true, ...glows(CYAN, 1.6) })),
      { shape: 'plate', points: [[0, 0], [2.6, 0.9], [2.1, 0.1], [2.8, -0.5], [2, -0.8], [0.2, -0.9]], size: [0.14], at: [4, 4.1, 5], rot: [0, -0.35, 0.2], mirror: true, ...skin, color: '#6a3a62' },
      { shape: 'plate', points: [[-1.9, 0], [-1.3, 1.3], [-0.5, 0.8], [0, 1.8], [0.6, 0.8], [1.3, 1.4], [1.9, 0]], size: [0.14], at: [0, 5.1, 7.3], rot: [Q - 0.7, 0, 0], ...skin, color: '#6a3a62' },
    ],
  });
};

/** What it holds out to you. Its stalk is drawn by the plugin, from here to the fish's forehead. */
const lure = [
  { shape: 'sphere', size: [1.05, 1.05, 1.15], at: [0, 0, 2.05], color: '#fff2cf', emissive: AMBER, glow: 1.7, roughness: 0.25 },
  { shape: 'turned', outline: [[0, 2.9], [0.72, 2.86], [0.62, 3.25, 0.15], [0.28, 3.7, 0.15], [0.14, 4.1], [0, 4.1]], color: '#5a3358', roughness: 0.5 },
  { shape: 'rod', points: [[0.75, 0, 1.3], [1.15, 0.1, 0.8], [1.02, 0.35, 0.35]], size: [0.07], around: 7, color: '#ff9a5a', emissive: AMBER, glow: 0.9 },
];

/** The giant clam: a mantle that ripples in every colour, between two lips of fluted shell. They run along the top of the cup's wall. */
const clam = (x, y, r) => {
  const [a0, a1] = [186, 347];
  const rim = (n, rad, wide, z, high, waves) => range(n, (i) => { const u = i / (n - 1); const a = ((a0 + (a1 - a0) * u) * Math.PI) / 180; const w = Math.cos(u * TAU * waves); return [(rad + wide * w) * Math.cos(a), (rad + wide * w) * Math.sin(a), z + high * w]; });
  const shell = { color: '#f0eadb', fade: '#8c8a86', roughness: 0.6, finish: 'stone', grain: 0.6 };
  return neat({
    id: 'shells', x, y,
    base: [
      ...range(8, (i) => { const a = ((a0 + 8 + ((a1 - a0 - 16) * i) / 7) * Math.PI) / 180; return { shape: 'plate', points: [[-1, 0], [1, 0], [0.75, 1.5], [0, 3.5], [-0.75, 1.5]], size: [0.3], at: [(r + 0.3) * Math.cos(a), (r + 0.3) * Math.sin(a), 0], rot: [Q - 0.16, 0, a + Q], round: 0.14, ...shell }; }),
      { shape: 'rod', points: rim(17, r + 0.42, 0.53, 3.5, 0.38, 8), round: 9, size: [0.3], ...shell },
    ],
    parts: [
      { shape: 'rod', points: rim(17, r + 0.02, 0.43, 3.95, 0.3, 8), round: 9, size: [0.29], color: '#7a4bff', emissive: '#4a2bd8', glow: 0.8, roughness: 0.35 },
      { shape: 'rod', points: rim(17, r - 0.14, 0.43, 4.22, 0.3, 8), round: 9, size: [0.13], ...glows(CYAN, 1.3) },
    ],
  });
};

/** An anemone that has settled on a bumper. */
const anemone = (id, x, y, r, color, tip) => neat({
  id, x, y,
  parts: [
    { shape: 'rod', points: [[r * 0.62, 0, 3.3], [r * 0.98, 0.1, 4], [r * 1.12, 0.35, 4.9], [r * 0.98, 0.8, 5.7]], size: [0.24], around: 13, color, emissive: color, glow: 0.25, roughness: 0.4 },
    { shape: 'sphere', size: [0.31], at: [r * 0.98, 0.8, 5.75], around: 13, ...glows(tip) },
    { shape: 'rod', points: [[r * 0.34, 0.1, 3.4], [r * 0.52, 0, 4.4], [r * 0.5, 0.2, 5.5]], size: [0.21], rot: [0, 0, 0.24], around: 8, color, emissive: color, glow: 0.25, roughness: 0.4 },
    { shape: 'sphere', size: [0.27], at: [r * 0.49, 0.32, 5.55], around: 8, ...glows(tip) },
  ],
});

/** The ribs of the whale: they stand on the walls of the ramp and meet over it at the backbone. */
const ribs = () => {
  const at = (y) => { const i = RAMP.findIndex((p) => p[1] >= y); const [a, b] = [RAMP[Math.max(0, i - 1)], RAMP[i]]; const u = (y - a[1]) / (b[1] - a[1] || 1); return [a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u]; };
  const o = [44.4, 62];
  const back = (y) => 8.1 + 0.095 * (y - 62); // how high the backbone is
  const one = (y, k) => {
    const [cx, floor] = at(y);
    const foot = Math.max(3, floor + 0.4);
    const top = back(y);
    return { shape: 'rod', points: [[cx - 2.55, y - 0.9, foot], [cx - 3.25 * k, y - 0.3, foot + 0.4 * (top - foot)], [cx - 2.4 * k, y + 0.3, foot + 0.84 * (top - foot)], [cx, y + 0.5, top], [cx + 2.4 * k, y + 0.3, foot + 0.84 * (top - foot)], [cx + 3.25 * k, y - 0.3, foot + 0.4 * (top - foot)], [cx + 2.55, y - 0.9, foot]].map(([x, yy, z]) => [x - o[0], yy - o[1], z]), size: [0.27], round: 1.3, ...bone };
  };
  const ys = [60.6, 63.8, 67, 70.2, 73.4, 76.6, 79.8];
  return neat({
    id: 'whale', x: o[0], y: o[1],
    base: [
      ...ys.map((y, i) => one(y, 1.02 - 0.03 * Math.abs(i - 2))),
      ...range(14, (i) => { const y = 59.4 + i * 1.62; const [cx] = at(Math.max(59.4, y)); return { shape: 'turned', outline: [[0, -0.6], [0.5, -0.6], [0.56, -0.44, 0.06], [0.4, 0, 0.2], [0.56, 0.44, 0.06], [0.5, 0.6], [0, 0.6]], at: [cx - o[0], y - o[1], back(y) + 0.15], rot: [Q, 0, 0], ...bone }; }),
      ...range(14, (i) => { const y = 59.4 + i * 1.62; const [cx] = at(Math.max(59.4, y)); return { shape: 'plate', points: [[-0.36, 0], [0.36, 0], [0.5, 1.1], [0.1, 1.25]], size: [0.16], at: [cx - o[0], y - o[1], back(y) + 0.5], rot: [Q, 0, Q], round: 0.06, ...bone }; }),
    ],
  });
};

/** A coral fan on top of a wall: nothing of it is lower than the wall, where a ball could be. */
const coral = (id, x, y, turn, color, s = 1) => {
  const limbs = [];
  const grow = (px, pz, a, len, thick, deep) => {
    const q = [px + len * Math.sin(a), pz + len * Math.cos(a)];
    limbs.push([[px, 0, pz], [(px + q[0]) / 2 + 0.08 * len, 0.05 * (deep % 2 ? 1 : -1), (pz + q[1]) / 2], [q[0], 0, q[1]], thick]);
    if (deep) { grow(...q, a - 0.5, len * 0.74, thick * 0.74, deep - 1); grow(...q, a + 0.42, len * 0.8, thick * 0.74, deep - 1); }
  };
  grow(0, 2.9, 0.06, 1.25 * s, 0.24, 3);
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  return neat({ id, x, y, base: limbs.map(([a, b, e, thick]) => ({ shape: 'rod', points: [a, b, e].map(([px, py, pz]) => [px * c - py * d, px * d + py * c, pz]), size: [thick * s], color, emissive: color, glow: 0.18, roughness: 0.75, finish: 'cast' })) });
};

/** A tube worm on the sill behind its target: when the target is hit, its plume goes into the tube (the plugin does that). */
const worm = (i) => {
  const [x, y] = onSill(WORM(i) + 1.4, 0);
  const lean = 0.14 * (i - 1);
  return neat({
    id: 'worm' + (i + 1), x, y,
    base: [{ shape: 'turned', outline: [[0, 2.2], [0.44, 2.2], [0.4, 3.3], [0.48, 3.5, 0.05], [0.4, 3.7, 0.05], [0.47, 4.5], [0.56, 4.66, 0.06], [0.44, 4.74], [0, 4.6]], rot: [0, lean, 0], rough: 0.12, seed: i + 2, color: '#efe6d2', fade: '#a79c86', roughness: 0.7 }],
    parts: [{ shape: 'turned', outline: [[0, 4.3], [0.3, 4.3], [0.62, 5.2, 0.3], [0.7, 6, 0.4], [0.4, 6.9, 0.3], [0, 7.2]], grooves: { n: 9, deep: 0.16, from: 4.7 }, rot: [0, lean, 0], color: '#ff3552', fade: '#a10d2c', emissive: '#d01234', glow: 0.5, roughness: 0.5 }],
  });
};

/** In the top corners: an old chimney with a garden round it, and the skull that the ribs belong to. */
const chimney = (x, y) => neat({
  id: 'chimney', x, y, z: -0.5,
  base: [
    { shape: 'rock', size: [5.4, 4.6, 1.8], at: [0, 0, 0.2], seed: 6, color: '#2b3a46', fade: '#111a22', roughness: 0.9, finish: 'stone' },
    { shape: 'turned', outline: [[0, 0.4], [1.9, 0.4], [1.5, 2.1, 0.3], [1.65, 2.5, 0.2], [1.15, 4.6, 0.3], [1.3, 5, 0.2], [0.8, 7.3, 0.2], [0.95, 7.7, 0.1], [0.55, 7.7], [0.5, 7], [0, 7]], rough: 0.5, seed: 4, color: '#33424e', fade: '#141d26', roughness: 0.9, finish: 'stone' },
    { shape: 'cyl', size: [0.52, 0.52, 0.1], at: [0, 0, 7.24], ...glows(AMBER, 1.8) },
    ...[[-1.9, -1.1, 3.3], [-1.4, -1.9, 2.5], [1.8, -1.5, 2.9], [2.3, -0.7, 2.2], [0.9, -2.1, 1.9]].flatMap(([a, b, h]) => [
      { shape: 'turned', outline: [[0, 0.6], [0.3, 0.6], [0.27, h, 0.05], [0.33, h + 0.1], [0, h + 0.1]], at: [a, b, 0], rough: 0.1, color: '#efe6d2', fade: '#8f8672', roughness: 0.7 },
      { shape: 'turned', outline: [[0, h], [0.2, h], [0.42, h + 0.6, 0.2], [0.3, h + 1.2, 0.2], [0, h + 1.35]], grooves: { n: 7, deep: 0.1 }, at: [a, b, 0], color: '#ff3552', emissive: '#d01234', glow: 0.5, roughness: 0.5 },
    ]),
  ],
  parts: [],
});
const skull = (x, y) => neat({
  id: 'skull', x, y, z: -0.5,
  base: [
    { shape: 'rock', size: [5, 4.4, 1.5], at: [0, 0, 0.1], seed: 11, color: '#2b3a46', fade: '#111a22', roughness: 0.9, finish: 'stone' },
    { shape: 'sphere', size: [1.8, 1.9, 1.4], at: [0.2, 0.5, 2.5], rough: 0.3, ...bone },
    { shape: 'turned', outline: [[0, 0], [1.25, 0, 0.2], [0.95, 1.8, 0.3], [0.5, 3.6, 0.3], [0, 4.1]], at: [-0.1, -0.4, 2.5], rot: [Q + 0.3, 0, 0.35], size: [1, 1, 1], ...bone },
    { shape: 'sphere', size: [0.5, 0.4, 0.46], at: [-1.2, -0.6, 2.9], color: '#0a141c', roughness: 0.9 },
    { shape: 'sphere', size: [0.5, 0.4, 0.46], at: [1.3, -0.9, 2.9], color: '#0a141c', roughness: 0.9 },
    { shape: 'rod', points: [[-1.5, 0.3, 1.4], [-2, -1.7, 1.2], [-1.5, -3.4, 1.1]], size: [0.2], round: 1, ...bone },
    { shape: 'rod', points: [[1.7, 0, 1.4], [1.2, -2.2, 1.2], [0, -3.7, 1.1]], size: [0.2], round: 1, ...bone },
  ],
  parts: [],
});

const table = (() => {
  const t = base({ lane: CYAN, flash: PALE, flash2: MAGENTA });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // to port: the lane with the sea pen that turns, and the clam on its shoulder
  wall('clamWall', [[6.1, 57], [6.1, 74.2], [8.9, 70.4], { arc: [CLAM.x, CLAM.y, CLAM.r, 184, 350, 14] }, [18.5, 70.6]]);
  wall('clamFoot', [[6.1, 65.2], [9.5, 66.6]]); // no ball is thrown up into the corner between the lane and the cup
  post('c1', [6.1, 57]);
  post('c2', [6.1, 74.2]);
  post('c3', [18.5, 70.6]);
  t.kickers.push({ id: 'clam', x: CLAM.x, y: 67.5, r: 2.5, hold: 1, points: 2000, eject: { angleDeg: 74, speed: 165, spread: 0.1 } });
  wall('ledge', [[0, 43.5], [1.2, 41.6], [0, 40.6]]); // what comes straight down that lane is not always lost
  t.spinners.push({ id: 'seapen', x: 3.05, y: 63, w: 5.6, h: 2.2, lamp: 'spin' });

  // the anglerfish, and the sill that runs from its brow to the ramp
  wall('jawL', [[23.6, 59.6], [22.9, 64], [24.5, 67.3], [27.5, 68.6], SILL.from, SILL.to]);
  wall('jawR', [[31.4, 59.6], [32.1, 64], [31.6, 69.6]]);
  wall('throat', [[23.2, 65.4], [25.2, 66.7], [29.8, 66.7], [32, 65.4]]);
  post('j1', [23.6, 59.6]);
  post('j2', [31.4, 59.6]);
  t.holes.push({ id: 'gullet', x: FISH.x, y: FISH.y, r: 2.4, points: 1500, eject: { angleDeg: 261, speed: 135, spread: 0.07 } });
  t.movers = [{ id: 'lure', path: [[LURE.from, LURE.y], [LURE.to, LURE.y]], r: 1.35, secs: 4.6, points: 750, slot: false, parts: neat(lure) }];
  range(3, (i) => t.drops.push({ id: 'plume' + (i + 1), bank: 'A', a: onSill(WORM(i)), b: onSill(WORM(i) + 2.8), points: 400 }));

  // starboard: the ramp through the ribs, and the lane with the current
  wall('rampA', [[40.3, 58.4], [41.6, 62.6], SILL.to]);
  wall('rampB', [[46.6, 57.4], [46.6, 66], [47, 71.4]]);
  wall('rampBack', [SILL.to, [47, 71.4]]);
  post('r1', [46.6, 57.4]);
  post('r2', [40.3, 58.4]);
  t.ramps.push({ id: 'spine', entry: { x: 44.2, y: 60.6, r: 2.2, minSpeed: 30 }, width: 4.4, path: RAMP, styles: [[0, 'ramp'], [5, 'wire']], exit: { maxSpeed: 85, spread: 4 } });
  t.zones = [{ id: 'current', kind: 'wind', pts: [[47.6, 59.5], [51.6, 59.5], [51.6, 80], [47.6, 80]], angleDeg: 90, force: 330, gust: 0.3, colors: [CYAN, PALE] }];

  // the vents, and what hangs and waits along the ways of their bubbles
  t.bubbles = [
    { id: 'ventL', x: 20, y: 43, every: 4.6, rise: 15, most: 2, sway: 1, path: [[17, 54], [13.6, 67], [13.9, 79], [16.9, 90], [16.9, 100]], points: 500 },
    { id: 'ventR', x: 35, y: 50.4, every: 5.4, rise: 14, most: 2, sway: 1, path: [[35.4, 60], [36, 68], [37.2, 79], [36.6, 88], [35.1, 95], [35.1, 100]], points: 500 },
    { id: 'jelly1', kind: 'jelly', x: 15.6, y: 56.4, z: 6.8, r: 2, color: MAGENTA, points: 1500 },
    { id: 'jelly2', kind: 'jelly', x: 12.4, y: 77.6, z: 6.6, r: 1.8, color: CYAN, points: 1500 },
    { id: 'jelly3', kind: 'jelly', x: 17.6, y: 88.4, z: 7, r: 2.1, color: MAGENTA, points: 1500 },
    { id: 'jelly4', kind: 'jelly', x: 37, y: 73, z: 6.8, r: 2, color: CYAN, points: 1500 },
    { id: 'crown', kind: 'jelly', x: 34.6, y: 92.4, z: 7.2, r: 2.5, color: AMBER, points: 5000 },
    { id: 'urchin', kind: 'spike', x: 38.6, y: 85.4, r: 1.6, tall: 5.4, color: MAGENTA },
  ];

  t.bumpers.push({ id: 'ane1', x: 22.4, y: 80, r: 2.5, points: 100 }, { id: 'ane2', x: 31.2, y: 79.4, r: 2.5, points: 100 }, { id: 'ane3', x: 26.8, y: 87.4, r: 2.5, points: 100 });
  t.standups.push(
    { id: 'knock', kind: 'shell', a: [11.3, 63.9], b: [15.5, 63.9], mat: 'plastic', points: 400 },
    { id: 'limpet1', kind: 'limpet', a: [0.65, 43.6], b: [0.65, 47.6], mat: 'plastic', points: 500 }, { id: 'limpet2', kind: 'limpet', a: [0.65, 48.4], b: [0.65, 52.4], mat: 'plastic', points: 500 },
    { id: 'whelk1', kind: 'whelk', a: [51.35, 43.6], b: [51.35, 47.6], mat: 'plastic', points: 500 }, { id: 'whelk2', kind: 'whelk', a: [51.35, 48.4], b: [51.35, 52.4], mat: 'plastic', points: 500 },
  );

  for (const [id, x, y] of [['mult2', 18.2, 35], ['mult3', 21.6, 33], ['mult5', 25.3, 31.4], ['extra', 14.6, 30], ['save', 26, 21.5]]) Object.assign(lamp(id), { x, y });
  const beside = (a, far) => ({ x: r1(CLAM.x + far * Math.cos((a * Math.PI) / 180)), y: r1(CLAM.y + far * Math.sin((a * Math.PI) / 180)) });
  t.lamps.push(
    { id: 'shotLoop', x: 3.05, y: 55, size: 1.3, shape: 'arrow', color: '#ffe14a', rotDeg: 90, group: 'shots' },
    { id: 'spin', x: 3.05, y: 59.4, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotClam', x: 19.4, y: 62.4, size: 1.1, shape: 'star', color: '#b89aff', group: 'shots' },
    { id: 'shotKnock', x: 10.8, y: 58.9, size: 1.1, shape: 'arrow', color: PALE, rotDeg: 90, group: 'shots' },
    { id: 'shotRide', x: 20, y: 39.4, size: 1.1, shape: 'circle', color: PALE, group: 'shots' },
    { id: 'shotRideR', x: 38.3, y: 49.4, size: 0.9, shape: 'circle', color: PALE, group: 'shots' },
    { id: 'shotLure', x: 27.5, y: 57.8, size: 0.9, shape: 'circle', color: AMBER, group: 'shots' },
    { id: 'shotMouth', x: 27.5, y: 50.6, size: 1.3, shape: 'arrow', color: AMBER, rotDeg: 90, group: 'shots' },
    { id: 'shotWorms', x: 35.4, y: 62.6, size: 1.3, shape: 'arrow', color: '#ff5a6e', rotDeg: 80, group: 'shots' },
    { id: 'shotRibs', x: 43.4, y: 53.6, size: 1.3, shape: 'arrow', color: '#fff0c8', rotDeg: 82, group: 'shots' },
    { id: 'shotCurrent', x: 49.3, y: 57.4, size: 1.2, shape: 'arrow', color: CYAN, rotDeg: 90, group: 'shots' },
    { id: 'shotLimpets', x: 4.1, y: 48, size: 1.2, shape: 'arrow', color: '#9dffb0', rotDeg: 180, group: 'shots' },
    { id: 'shotWhelks', x: 47.9, y: 48, size: 1.2, shape: 'arrow', color: '#9dffb0', rotDeg: 0, group: 'shots' },
    { id: 'shotSting', x: 9.4, y: 84.6, size: 0.9, shape: 'circle', color: MAGENTA, group: 'shots' },
    { id: 'shotGarden', x: 26.8, y: 82.4, size: 0.9, shape: 'circle', color: MAGENTA, group: 'shots' },
    { id: 'shotUrchin', x: 41.9, y: 88.4, size: 0.9, shape: 'circle', color: MAGENTA, group: 'shots' },
    { id: 'jackpot', x: 38.4, y: 31, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...range(3, (i) => { const [x, y] = onSill(WORM(i) + 1.4, 2.9); return { id: 'dropA' + (i + 1), x, y, size: 0.9, shape: 'circle', color: '#ff5a6e', group: 'drops' }; }),
    ...range(5, (i) => ({ id: 'pearl' + (i + 1), ...beside(214 + i * 26, 6.5), size: 0.7, shape: 'circle', color: '#ffffff', group: 'pearls' })),
    ...storyRing(32, 40.2, 5.2, ['#8fd8ff', AMBER, MAGENTA, '#b89aff', CYAN]),
  );
  t.flashers.push({ id: 'flGarden', x: 43.6, y: 76, z: 2.6, color: MAGENTA, group: 'mid' }, { id: 'flClam', x: 8, y: 75.5, z: 2.6, color: CYAN, group: 'mid' });
  t.toys.push(
    angler(FISH.x, FISH.y), clam(CLAM.x, CLAM.y, CLAM.r), ribs(), ...range(3, worm),
    anemone('arms1', 22.4, 80, 2.5, '#c02a8e', '#ffb0ee'), anemone('arms2', 31.2, 79.4, 2.5, '#12807e', '#9ffff4'), anemone('arms3', 26.8, 87.4, 2.5, '#6a35c8', '#d9c2ff'),
    coral('coral1', 6.1, 60.5, Q, '#ff7a5a'), coral('coral2', 6.1, 67.5, Q, '#ff4f8a', 1.1),
    chimney(4.6, 103.3), skull(51.4, 103.3),
  );
  return t;
})();

// ---- slow water: bells over a deep bass, a tune for glass that sinks a step at a time, and a pulse when things light up
const MUSIC = {
  bpm: 88, beats: 4, echo: 1.5,
  band: { lead: ['vibes', 0.9], second: ['glass', 0.55], arp: ['bell', 0.3], pad: ['choir', 0.5], bass: 'contrabass', drums: 'machine' },
  parts: {
    still: { chords: 'i | VI | iv | i', arp: '1 . . 5 . . 8 .', pad: 'o - - -' },
    sink: {
      chords: 'i | VII | VI | V | i | VII | iv | V',
      lead: `1' - 5 . 7 - 5 . | 7 - 4 . 5 - 2 . | 6 - 3 . 5 - 1 . | 2 - - . 5 - . . | 1' - 3' . 2' - 1' . | 2' - 7 . 1' - 4 . | 6 - 4 . 1' - 6 . | 5 - - - 7 - . .`,
      arp: '1 . 5 . 8 . 5 .', pad: 'o - - -', bass: '1 - . 1 5 - . .', drums: { kick: 'x . . . o . . .', hat: '. . o . . . o .' },
    },
    drift: {
      chords: 'VI | III | iv | i | VI | III | iv | V',
      lead: `3' - 1' 6 . 3' - . | 3' - 7 5 . 7 - . | 4' - 1' 6 . 4' - . | 3' - . 1' 5 - . . | 1' - 6 1' . 3' - . | 5' - 3' 7 . 5 - . | 6 - 1' 4' . 1' - . | 2' - - . 7 - 5 .`,
      second: `. | 5 - - - 7 - - - | . | 5 - - - 3 - - - | . | 3 - - - 5 - - - | . | 7 - - - 5 - - -`,
      arp: '1 3 5 8 . 5 3 .', pad: 'o - - -', bass: '1 - . 5 1 - . .', drums: { kick: 'x . . . x . o .', snare: '. . . . o . . .', hat: 'o . o . o . o .' },
    },
    hunt: {
      chords: 'i | i | bII | i | iv | i | bII | V',
      lead: `1' . 1' 5 . 3' - . | 1' . 5 7 . 1' - . | b2' . 4' 6 . b2' - . | 1' - 5 . 3 - . . | 4' . 1' 6 . 4' - . | 3' . 1' 5 . 3' - . | b2' . 6 4 . b2' - . | 2' - 7 . 5 . 7 2'`,
      arp: '1 5 8 5 1 5 8 5', pad: 'x - - -', bass: '1 . 1 1 . 1 5 .', drums: { kick: 'x . . x . . x .', snare: '. . . . x . . .', hat: 'x o x o x o x o' },
    },
    glow: {
      chords: 'i | VI | III | VII | i | VI | iv | V',
      lead: `1' 3' 5' . 3' 1' 5 . | 1' 3' 6' . 3' 1' 6 . | 3' 5' 7' . 5' 3' 7 . | 2' 4' 7' . 4' 2' 7 . | 5' - 3' 1' 5' . 3' . | 6' - 3' 1' 6' . 3' . | 4' - 1' 6 4' . 6' . | 5' - 2' 7 5' - . .`,
      second: `5 - - - 3 - - - | 6 - - - 3 - - - | 7 - - - 5 - - - | 7 - - - 4 - - -`,
      arp: '1 3 5 8 5 3 5 8', pad: 'x - - -', bass: '1 . 1 1 5 . 1 5', drums: { kick: 'x . . . x . . .', snare: '. . x . . . x .', hat: 'x x x x x x x x' },
      band: { lead: ['bell', 0.8], arp: ['pluck', 0.4], pad: ['strings', 0.5] },
    },
    rest: { chords: 'iv | VI | i | i', lead: `6 - 4 - 1' - 6 - | 3' - 1' - 6 - 3 - | 5 - - - 3 - 1 - | 1 - - - . . . .`, pad: 'o - - -', bass: '1 - - - 5 - - -' },
  },
  fill: { hat: 'o o x x x x X X', snare: '. . . . o . x .' },
  play: { wait: 'still', play: 'sink drift sink', chapter: 'hunt', multi: 'glow', over: 'rest' },
};

const DARK = [{ gi: 1 }, { room: null }];
const BOTH = (on, more = {}) => ['ventL', 'ventR'].map((part) => ({ part, on, ...more }));
const USUAL = [{ part: 'ventL', on: true, every: 4.6, rise: 15 }, { part: 'ventR', on: true, every: 5.4, rise: 14 }];

const README = `# The Midnight Zone

A pinball machine that stands on the sea bed, a thousand metres down, where nothing is lit but what makes its own light.

Two vents breathe bubbles that rise up the table. A ball that touches one is taken inside and carried over everything, past
the jellyfish, which nothing else reaches. LAUNCH pops the bubble, and the ball falls where it is: over the open clam, for
one. Left alone, a bubble ends over the top lanes, or on the spines of the urchin, which a hit sends to sleep.

The story is a dive in five chapters. Three worms, limpets, whelks, knocks on the clam, bubbles or
pearls light the mouth of the anglerfish and the ramp through the whale's ribs; either one starts the next chapter. After five, everything shines, with three balls.

Designed by Carter Cole. Built with an AI assistant (Claude).
`;

export default {
  manifest: {
    format: 1, id: 'midnight-zone', name: 'The Midnight Zone', version: '1.0.0', order: 250, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A machine that stands on the sea bed, a thousand metres down. Vents breathe bubbles that lift the ball over everything: ride one, and pop it with LAUNCH to fall where you choose. The jellyfish hang where only a bubble reaches.',
    plugins: ['plugins/deep.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.6, rollingDrag: 0.07, drop: { threshold: 30 }, bumper: { kick: 185 }, sling: { kick: 210 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'star',
    palette: { bg1: '#0b2d4a', bg2: ABYSS, line: '#1f5f7a', accent: CYAN, accent2: MAGENTA, text: '#dff8ff', ui: CYAN },
    playfield: { art: 'art/playfield.svg', font: 'Optima, Candara, "Gill Sans", "Trebuchet MS", sans-serif', glow: 0 },
    finishes: { wall: 'stone', cabinet: 'hammered', bumperBody: 'bark', bumperCap: 'leather', post: 'stone', plastic: 'leather' },
    materials: MAT({
      wall: { color: '#33566a', roughness: 0.7 }, cabinet: { color: '#0a2233', roughness: 0.45, metalness: 0.5 }, rail: { color: '#9fc4cf', roughness: 0.22, metalness: 1 },
      plastic: { color: '#0e3a52', roughness: 0.35 }, rubber: { color: '#0a1a28', roughness: 0.8 }, post: { color: '#e2d8c0', roughness: 0.6 },
      sling: { color: MAGENTA, roughness: 0.5 }, flipper: { color: '#dff6f4', roughness: 0.25 }, flipperRubber: { color: '#0fa79c' },
      bumperBody: { color: '#4a2a62', roughness: 0.6 }, bumperCap: { color: '#3a1650', roughness: 0.3, emissive: MAGENTA }, bumperRing: { color: '#ffd9f6' },
      target: { color: '#9dffb0', roughness: 0.3, emissive: '#1f9a5a' }, dropTarget: { color: '#ff3552', roughness: 0.4 }, ramp: { color: '#bdf3ff', roughness: 0.05, metalness: 0.1, opacity: 0.3 },
      plunger: { color: '#9fc4cf', roughness: 0.2, metalness: 1 },
    }),
    room: { kind: 'seabed', level: 0.95, light: '#8fd8ff', accent: CYAN, haze: 0.25 },
    lighting: {
      background: ['#010409', '#062236'], exposure: 1.15, env: 0.6,
      ambient: { color: '#8fc8e8', intensity: 0.34 }, key: { color: '#c8ecff', intensity: 0.85, pos: [-16, 92, 30] },
      lights: [{ color: CYAN, intensity: 60, pos: [12, 66, 15], distance: 50 }, { color: MAGENTA, intensity: 55, pos: [32, 88, 15], distance: 50 }, { color: AMBER, intensity: 40, pos: [28, 56, 12], distance: 40 }, { color: '#7fc4ff', intensity: 45, pos: [26, 22, 16], distance: 56 }],
      bloom: { strength: 0.6, radius: 0.65, threshold: 1.4 },
    },
    backbox: { title: 'THE MIDNIGHT ZONE', art: 'art/backglass.svg', bg: ABYSS, fg: '#dff8ff', font: 'Optima, Candara, "Gill Sans", "Trebuchet MS", sans-serif', frame: '#1f5f7a', display: { type: 'dmd', color: '#6ff7e8' } },
    sound: { style: 'synth', root: 53, scale: 'minor', bright: 0.85, reverb: 0.75, bumperPitch: 0.8, music: MUSIC },
  },
  rules: {
    howTo: ['Touch a bubble with the ball: it takes you up.', 'LAUNCH pops it. Fall into the clam for a pearl.', 'Only a bubble reaches the jellyfish: sting them.', 'The lit mouth or the whale ribs start a dive.'],
    action: 'pops your bubble',
    game: { balls: 3, extraBalls: 1, replay: 600000, skill: { top1: 8000, top2: 20000, top3: 8000 } },
    shots: {
      ride: { on: 'bubble', phase: 'take', lamp: 'shotRide', name: 'A BUBBLE' },
      sting: { on: 'bubble', phase: 'sting', lamp: 'shotSting', name: 'JELLYFISH' },
      clam: { on: 'kicker', id: 'clam', lamp: 'shotClam', name: 'THE CLAM' },
      mouth: { on: 'hole', id: 'gullet', lamp: 'shotMouth', name: 'THE MOUTH' },
      lure: { on: 'mover', id: 'lure', lamp: 'shotLure', name: 'THE LURE' },
      ribs: { on: 'ramp', id: 'spine', phase: 'exit', lamp: 'shotRibs', name: 'WHALE RIBS' },
      worms: { on: 'drop', lamp: 'shotWorms', name: 'TUBE WORMS' },
      loop: { on: 'spinner', id: 'seapen', lamp: 'shotLoop', name: 'SEA PEN' },
      current: { on: 'zone', id: 'current', phase: 'enter', lamp: 'shotCurrent', name: 'THE CURRENT' },
      limpets: { on: 'standup', kind: 'limpet', lamp: 'shotLimpets', name: 'LIMPETS' },
      whelks: { on: 'standup', kind: 'whelk', lamp: 'shotWhelks', name: 'WHELKS' },
      knock: { on: 'standup', kind: 'shell', lamp: 'shotKnock', name: 'KNOCK' },
      garden: { on: 'bumper', lamp: 'shotGarden', name: 'ANEMONES' },
      asleep: { on: 'deep', phase: 'asleep', lamp: 'shotUrchin', name: 'THE URCHIN' },
    },
    story: {
      name: 'The Long Dive',
      description: 'Three worms, limpets, whelks, knocks, bubbles or pearls light the mouth and the whale ribs, which start the next dive. After five dives everything down here lights up at once.',
      start: ['mouth', 'ribs'],
      qualify: { shot: ['worms', 'limpets', 'whelks', 'knock', 'ride', 'clam'], count: 3, say: 'THE MOUTH AND THE RIBS ARE LIT' },
      chapters: [
        { id: 'light', name: 'PAST THE LAST LIGHT', lamp: 'ch1', image: 'art/chapters/light.svg', intro: ['THE SUN ENDS HERE', 'FOLLOW THE CURRENT DOWN'], time: 55, shotScore: 3000, award: 40000,
          goals: [{ shot: ['loop', 'current', 'ribs'], count: 3, say: 'SEA PEN, CURRENT OR RIBS' }],
          onStart: [{ gi: 0.75, color: '#5fb0ff' }, { room: { color: '#2f7fd0', level: 0.45, haze: 0.45 }, sec: 5 }],
          every: { sec: 9, do: [[{ gi: 0.6, color: '#4a8fe0' }], [{ gi: 0.5, color: '#3a6fc0' }], [{ gi: 0.42, color: '#2f54a0' }]] }, onEnd: DARK },
        { id: 'vents', name: 'THE VENT FIELD', lamp: 'ch2', image: 'art/chapters/vents.svg', intro: ['THE SEA BED IS BOILING', 'RIDE WHAT IT BREATHES'], time: 60, shotScore: 3000, award: 45000,
          goals: [{ shot: 'ride', count: 3, say: 'RIDE THREE BUBBLES' }],
          onStart: [{ gi: 0.7, color: AMBER }, { room: { color: '#ff9a3a', level: 0.8, haze: 0.5 }, sec: 2 }, { quake: 0.4, sec: 1.2 }, { smoke: 0.3, at: 'ventL', color: '#3a4650', sec: 2 }, { smoke: 0.3, at: 'ventR', color: '#3a4650', sec: 2 }, ...BOTH(true, { every: 2.2, breathe: true })],
          onEnd: [...USUAL, ...DARK] },
        { id: 'bloom', name: 'THE BLOOM', lamp: 'ch3', image: 'art/chapters/bloom.svg', intro: ['THE JELLYFISH ARE LIGHTING UP', 'STING THEM FROM A BUBBLE'], time: 65, shotScore: 3000, award: 55000,
          goals: [{ shot: 'sting', count: 3, say: 'STING THREE JELLYFISH' }],
          onStart: [{ gi: 0.85, color: '#ff8fe4' }, { room: { color: '#a8389a', level: 0.85, haze: 0.25, sweep: 0.12 }, sec: 2 }, { part: 'urchin', on: false }, ...BOTH(true, { every: 2.6, breathe: true })],
          onEnd: [{ part: 'urchin', on: true }, ...USUAL, ...DARK] },
        { id: 'passing', name: 'SOMETHING LARGE PASSES', lamp: 'ch4', image: 'art/chapters/passing.svg', intro: ['KEEP STILL', 'ONLY THE LURE IS LIT'], time: 60, shotScore: 4000, award: 60000,
          goals: [{ shot: ['lure', 'mouth'], count: 3, say: 'THE LURE OR THE MOUTH' }],
          onStart: [{ gi: 0.42, color: '#5a86c8' }, { room: { color: '#1f3f6a', level: 0.16, haze: 0.5 }, sec: 2.5 }, { quake: 0.5, sec: 2.5 }],
          every: { sec: 11, do: [[{ quake: 0.35, sec: 1.6 }, { flash: 'mid', dur: 0.5 }]] }, onEnd: DARK },
        { id: 'pearls', name: 'THE PEARL', lamp: 'ch5', image: 'art/chapters/pearls.svg', intro: ['THE CLAM HAS OPENED', 'FALL IN FROM ABOVE'], time: 65, shotScore: 4000, award: 60000,
          goals: [{ shot: ['clam', 'worms'], count: 3, say: 'THE CLAM OR THE WORMS' }],
          onStart: [{ gi: 0.75, color: '#b89aff' }, { room: { color: '#a98aff', level: 0.8, haze: 0.3 }, sec: 2 }, { part: 'ventL', on: true, every: 2.4, breathe: true }],
          onEnd: [...USUAL, ...DARK] },
      ],
      finale: { id: 'glow', name: 'EVERYTHING SHINES', lamp: 'finale', image: 'art/chapters/glow.svg', intro: ['THE WHOLE SEA LIGHTS UP', 'EVERY LIT SHOT IS A JACKPOT'], time: 60, multiball: 3,
        jackpot: { shots: ['ride', 'sting', 'clam', 'mouth', 'ribs', 'loop', 'worms'], value: 6500, step: 350 },
        onStart: [{ ballSave: 9 }, { gi: 0.85, color: CYAN }, { room: { color: '#2ab8b4', level: 1.15, haze: 0.22, sweep: 0.2, lasers: { n: 12, form: 'fan' } }, sec: 2 }, { quake: 0.5, sec: 2 }, { part: 'urchin', on: false }, ...BOTH(true, { every: 1.6, rise: 18, breathe: true })],
        every: { sec: 6, do: [[{ show: 'sweepUp' }, { room: { color: '#a8389a', level: 1.15, haze: 0.22, sweep: 0.2 }, sec: 2 }], [{ show: 'radial' }, { room: { color: '#2ab8b4', level: 1.15, haze: 0.22, sweep: 0.2 }, sec: 2 }]] },
        onEnd: [{ part: 'urchin', on: true }, ...USUAL, ...DARK] },
    },
  },
  files: {
    'README.md': README,
    'plugins/deep.js': `// Life on the sea bed: what a ride in a bubble is worth when the ball falls where it was meant to, the pearls in the clam, the
// urchin that a hit sends to sleep, and everything that moves by itself: the stalk of the anglerfish, the arms of the
// anemones, the plumes of the tube worms, and the shadow of something large.
const FALL = 6000; // popped over the clam, and in: times what the ride had stung, and one
const STRING = 50000; // five pearls
const NAP = 25; // seconds that an urchin sleeps
const CYAN = '${CYAN}';
const AMBER = '${AMBER}';
const PALE = '${PALE}';
export default {
  id: 'deep',
  name: 'Life On The Sea Bed',
  kind: 'feature',
  description: 'Pays for a fall into the clam, strings the pearls, lets the urchin sleep, and moves what lives down here.',
  setup(api) {
    const THREE = api.THREE;
    const own = () => api.own(() => ({ hints: 0, pearls: 0, naps: 0, knocks: 0 }));
    const rides = new Map(); // ball: what its ride has stung, and until when a fall into the clam is the player's doing
    let nap = 0; // until when the urchin sleeps
    let chapter = '';
    const string = () => { for (let i = 1; i <= 5; i++) api.lamps.set('pearl' + i, i <= own().pearls); };
    const pays = (n) => n.toLocaleString();

    api.audio.define('pearl', (a, p) => { for (let i = 0; i < 3; i++) a.bell({ f: a.note((p.n || 1) + 2 * i, 2), gain: 0.14, dur: 1, t: i * 0.08 }); });
    api.audio.define('asleep', (a) => { for (let i = 0; i < 3; i++) a.tone({ type: 'triangle', f: a.note(5 - 2 * i, 1), dur: 0.28, a: 0.03, gain: 0.12, t: i * 0.12 }); });
    api.audio.define('whale', (a) => { a.tone({ f: a.note(1, 0), f2: a.note(5, 0), dur: 0.55, a: 0.12, gain: 0.16 }); a.tone({ f: a.note(5, 0), f2: a.note(3, 0), dur: 0.55, a: 0.1, gain: 0.14, t: 0.5 }); });

    // ---- rides
    api.on('bubble', (e) => {
      if (e.phase === 'take') {
        rides.set(e.ball, { stung: 0, until: -1 });
        const me = own();
        if (me.hints < 3) api.hud.message('LAUNCH POPS THE BUBBLE', 1500, 2);
        me.hints += 1;
        api.lamps.flash(e.id === 'ventL' ? 'shotRide' : 'shotRideR', 0.8, 10);
      }
      const r = e.ball && rides.get(e.ball);
      if (!r) return;
      if (e.phase === 'sting') {
        r.stung = e.count;
        api.lamps.flash('shotSting', 0.5, 12);
        if (e.count > 1) api.hud.message(e.count + ' IN ONE RIDE', 1000, 2);
      }
      if (e.phase === 'pop') {
        if (e.by === 'button') r.until = api.game.t + 2.5;
        if (e.by === 'spike') api.hud.message('THE URCHIN POPPED IT  HIT IT AND IT SLEEPS', 2200, 2);
      }
    });
    api.on('ball:end', () => rides.clear());

    // ---- pearls: one for every ball the clam takes, five make a string
    api.on('kicker', (e) => {
      if (e.id !== 'clam') return;
      const me = own();
      me.pearls += 1;
      string();
      const r = rides.get(e.ball);
      if (r && r.until > api.game.t) {
        rides.delete(e.ball);
        const pay = FALL * (1 + Math.min(4, r.stung));
        api.score.add(pay, 'fall', { x: ${CLAM.x}, y: ${CLAM.y} });
        api.hud.message('INTO THE CLAM  ' + pays(pay), 1700, 4);
        api.emit('deep', { phase: 'fall', stung: r.stung, x: ${CLAM.x}, y: ${CLAM.y} });
        api.fx.ring(${CLAM.x}, ${CLAM.y}, { color: PALE, radius: 11, dur: 0.8 });
      }
      api.audio.play('pearl', { n: me.pearls });
      api.fx.burst(${CLAM.x}, ${CLAM.y}, { color: '#ffffff', count: 12, speed: 40 });
      if (me.pearls < 5) { api.lamps.flash('pearl' + me.pearls, 1, 9); return; }
      me.pearls = 0;
      api.score.add(STRING, 'pearls', { x: ${CLAM.x}, y: ${CLAM.y} });
      api.hud.message('A STRING OF PEARLS  ' + pays(STRING), 2200, 4);
      api.lamps.show('sparkle', { dur: 1.6, group: 'pearls' });
      if (!api.game.story) api.room({ color: PALE, level: 1.15, sweep: 0.2 }, 2);
      api.after(1.7, string);
    });
    api.on('ball:ready', string);
    api.on('game:start', () => { rides.clear(); nap = 0; chapter = ''; string(); });

    // ---- the urchin sleeps for a while when a ball hits it, and then the way to the crown is open
    api.on('impact', (e) => {
      if (e.id !== 'urchin' || !(e.speed > 25) || nap > api.game.t || !api.part('urchin').state.on) return;
      nap = api.game.t + NAP;
      api.part('urchin').off();
      api.audio.play('asleep');
      api.lamps.flash('shotUrchin', NAP, 2);
      api.score.add(2500, 'urchin', { x: e.x, y: e.y });
      api.emit('deep', { phase: 'asleep', x: e.x, y: e.y });
      const me = own();
      if (me.naps < 2) api.hud.message('THE URCHIN SLEEPS  THE WAY UP IS OPEN', 1900, 2);
      me.naps += 1;
    });
    const wake = () => { nap = 0; if (chapter !== 'bloom' && chapter !== 'glow') api.part('urchin').on(); };

    // ---- all the worms are in: the vents are busy for a while
    api.on('bank:complete', () => {
      if (chapter) return;
      api.hud.message('THE VENTS ARE BUSY', 1500, 2);
      for (const v of ['ventL', 'ventR']) api.part(v).on({ every: 1.8, breathe: true });
      api.after(14, () => { if (!chapter) { api.part('ventL').on({ every: 4.6 }); api.part('ventR').on({ every: 5.4 }); } });
    });

    // ---- a knock on the shell of the clam, or on the whelks, and the vent on that side breathes
    api.on('standup', (e) => {
      const v = e.id === 'knock' ? 'ventL' : e.id === 'whelk1' || e.id === 'whelk2' ? 'ventR' : null;
      if (!v || !api.part(v).state.on) return;
      api.part(v).on({ breathe: true });
      api.lamps.flash(v === 'ventL' ? 'shotRide' : 'shotRideR', 1, 8);
      const me = own();
      if (me.knocks < 2) api.hud.message('A KNOCK, AND THE VENT BREATHES', 1400, 1);
      me.knocks += 1;
    });

    // ---- the stalk of the anglerfish: it bows from the fish's forehead to the lure, wherever that is
    const joints = [];
    const skin = new THREE.MeshStandardMaterial({ color: '#5a3358', roughness: 0.6 });
    const shape = new THREE.CylinderGeometry(0.16, 0.2, 1, 8);
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(shape, skin); m.castShadow = true; joints.push(api.addObject(m)); }
    const root = api.pos(${FISH.x}, ${FISH.y + 5.2}, 7.4);
    const up = new THREE.Vector3(0, 1, 0);
    const [p, q, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const along = (u, end, sway, out) => {
      const v = 1 - u;
      const midX = (root.x + end.x) / 2 + sway;
      out.set(v * v * root.x + 2 * u * v * midX + u * u * end.x, v * v * root.y + 2 * u * v * 13.4 + u * u * end.y, v * v * root.z + 2 * u * v * (0.35 * root.z + 0.65 * end.z) + u * u * end.z);
      return out;
    };
    const stalk = (t) => {
      const l = api.part('lure').state;
      if (!l) return;
      const end = api.pos(l.x, l.y, 4.05);
      const sway = 0.5 * Math.sin(t * 1.3);
      along(0, end, sway, p);
      joints.forEach((m, i) => {
        along((i + 1) / joints.length, end, sway, q);
        d.copy(q).sub(p);
        const long = d.length();
        m.position.copy(p).addScaledVector(d, 0.5);
        m.scale.set(1.25 - 0.05 * i, long * 1.06, 1.25 - 0.05 * i);
        m.quaternion.setFromUnitVectors(up, d.divideScalar(long));
        p.copy(q);
      });
    };

    // ---- something large: its shadow goes over the table while its chapter runs
    const half = [[0, 30], [3.2, 27], [5, 21], [5.4, 14], [12.5, 8.5], [13.5, 5], [5.6, 8.5], [4.4, -2], [2.6, -13], [1.5, -21], [7.5, -26.5], [6.8, -28.5], [0, -25.5]];
    const outline = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
    const body = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const shade = new THREE.Mesh(new THREE.ShapeGeometry(body), new THREE.MeshBasicMaterial({ color: '#00060d', transparent: true, opacity: 0, depthWrite: false }));
    shade.renderOrder = 2;
    shade.visible = false;
    const sea = api.flat(0, 0, 0.055);
    sea.add(shade);
    let since = -1; // seconds since it came
    const passes = (dt) => {
      if (since < 0) return;
      since += dt;
      const u = (since % 14) / 14;
      if (chapter !== 'passing' && (u < 0.02 || u > 0.98 || since > 28)) { since = -1; shade.visible = false; return; }
      shade.visible = true;
      shade.position.set(${52 / 2} + 9 * Math.sin(u * 3.1 - 1), -45 + 200 * u, 0);
      shade.rotation.z = -0.16 * Math.cos(u * 3.1 - 1);
      shade.scale.set(1.25 + 0.04 * Math.sin(since * 1.1), 1.25, 1);
      shade.material.opacity = 0.62 * Math.min(1, 6 * u, 6 * (1 - u));
    };
    api.on('chapter', (e) => {
      chapter = e.phase === 'start' ? e.id : '';
      if (e.phase !== 'start') { if (nap > api.game.t) api.part('urchin').off(); return; }
      if (e.id === 'passing') { since = 0; api.audio.play('whale'); }
    });

    // ---- arms and plumes
    const felt = { ane1: -9, ane2: -9, ane3: -9 };
    api.on('bumper', (e) => {
      if (e.id === 'ane1') felt.ane1 = api.game.t;
      if (e.id === 'ane2') felt.ane2 = api.game.t;
      if (e.id === 'ane3') felt.ane3 = api.game.t;
    });
    const arms = (id, hit, t, turn) => {
      const shut = Math.max(0, 1 - (t - hit) / 0.7);
      const k = 1 - 0.34 * shut * shut;
      api.fx.toy(id, (piece) => { piece.scale.set(k, 1 + 0.12 * (1 - k), k); piece.rotation.y = turn + 0.16 * Math.sin(t * 0.9 + turn * 5); });
    };
    const out = [1, 1, 1];
    const plumes = (dt) => {
      out.forEach((o, i) => {
        const gone = !!api.physics.drops.find((x) => x.def.id === 'plume' + (i + 1))?.down;
        const now = o + ((gone ? 0 : 1) - o) * Math.min(1, dt * (gone ? 16 : 2.5));
        out[+i] = now;
        api.fx.toy('worm' + (i + 1), (piece) => { piece.position.y = -2.4 * (1 - now); piece.scale.set(0.45 + 0.55 * now, 1, 0.45 + 0.55 * now); });
      });
    };
    let beat = 0;
    api.onFrame((f) => {
      const t = api.game.t;
      beat += f.dt;
      if (nap && t > nap) wake();
      stalk(beat);
      passes(f.dt);
      arms('arms1', felt.ane1, t, 0);
      arms('arms2', felt.ane2, t, 1);
      arms('arms3', felt.ane3, t, 2);
      plumes(f.dt);
    });
    return () => { for (let i = 1; i <= 5; i++) api.lamps.set('pearl' + i, false); if (nap) api.part('urchin').on(); };
  },
};
`,
  },
};
