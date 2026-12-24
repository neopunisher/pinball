// THE RUNAWAY ORRERY: a brass model of a solar system has come to life and left its shelf. Two planets hang over the wood and
// draw every ball into orbit; between them stands the sun, from where the ball travels round the room to other worlds. A
// keyhole leads into the smallest of them: a pinball table inside a ring, for a ball the size of a pea.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';
import { orrery } from './wonders.mjs';

const BRASS = '#e0aa4e';
const SKY = '#7fd4ff';
const BIG = { x: 14.5, y: 80 }; // Bollo, the giant
const ICE = { x: 39.4, y: 82 }; // Frostel
const SUN = { x: 27, y: 76 };
const RING = { x: 37, y: 58.5, r: 7.4 }; // Thimble, the world behind the keyhole
const KEY = { x: 35.6, y: 47.4 };
const at = (r, deg, c = RING) => [r1(c.x + r * Math.cos((deg * Math.PI) / 180)), r1(c.y + r * Math.sin((deg * Math.PI) / 180))];


// ---- what stands and hangs about: brass, enamel, stars ------------------------------------------------------------------
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const brass = { color: '#e2a24a', metalness: 0.94, roughness: 0.28 };
const gold = { color: '#ffc05a', metalness: 0.94, roughness: 0.2 };
const steel = { color: '#ccd5e0', metalness: 1, roughness: 0.26 };
const enamel = { color: '#1d3a86', roughness: 0.25, finish: 'plastic' };
const Q = Math.PI / 2;
const INK = '#2a1a08';

/** The centrepiece: a small sun in three hoops over the place where the ball sets off, with a wheel train round its foot and
 *  a golden hand that points at what the game asks for. Nothing holds it; it spins up when the sun has caught a ball. */
const gimbal = () => neat({
  id: 'gimbal', x: SUN.x, y: SUN.y + 1.4, z: 8.4, float: 0.6, hum: 0.04,
  light: { node: 'sol', color: '#ffb347', level: 0.8, reach: 34 },
  nodes: [
    { id: 'sol', move: [{ spin: 0.4 }, { swell: 0.03, sec: 2.6 }], parts: [
      { shape: 'sphere', size: 1.05, color: '#fff3d0', roughness: 0.6, emissive: '#ffae3d', glow: 1, relief: { planet: 'sun', colors: ['#ffd27a', '#ffb04a', '#fff6d8'], seed: 9 }, lay: 'wrap', seg: 24 },
      { shape: 'gear', size: [1.5, 0.14], teeth: 20, hole: 1.12, ...gold },
    ] },
    { id: 'tilt1', move: [{ spin: 0.35 }], nodes: [{ id: 'hoop1', rot: [0.3, 0, 0], parts: [
      { shape: 'ring', size: [4.1, 0.55, 0.3], ...brass, seg: 44, relief: [{ rule: 36, big: 3, names: ['0', '30', '60', '90'], ink: INK, size: 0.24 }], rim: [{ lines: 2, ink: INK, wide: 0.04 }] },
      { shape: 'sphere', size: 0.27, at: [4.1, 0, 0.3], around: 4, seg: 10, ...enamel },
    ] }] },
    { id: 'tilt2', move: [{ spin: -0.5 }], nodes: [{ id: 'hoop2', rot: [0, 0.42, 0], parts: [
      { shape: 'gear', size: [3.2, 0.2], teeth: 48, hole: 2.75, color: '#d07a45', metalness: 0.94, roughness: 0.28 },
      { shape: 'sphere', size: 0.42, at: [3.5, 0, 0.2], seg: 14, roughness: 0.4, relief: { planet: 'seas', colors: ['#1c5fb4', '#4f9a48', '#f4f8fb'], seed: 3 }, lay: 'wrap' },
    ] }] },
    { id: 'tilt3', move: [{ spin: 0.8 }], nodes: [{ id: 'hoop3', rot: [0.75, 0.2, 0], parts: [
      { shape: 'ring', size: [2.3, 0.3, 0.2], ...steel, seg: 36, relief: [{ ticks: 40, from: 0.1, to: 0.25, big: 5, ink: '#10233f' }] },
      { shape: 'sphere', size: 0.28, at: [2.3, 0, 0.15], seg: 12, color: '#d8789e', roughness: 0.4 },
    ] }] },
    { id: 'escape', at: [0, 0, 1.5], move: [{ tick: 15, sec: 1 }], parts: [{ shape: 'gear', size: [0.85, 0.12], teeth: 15, rake: 0.25, spokes: 5, hole: 0.12, ...gold }] },
    { id: 'hand', at: [0, 0, 1.85], move: [{ look: 'ball', most: 3.1, sec: 0.5 }], parts: [
      { shape: 'plate', size: 0.13, points: [[-0.13, -3.9], [-0.55, -3.8], [0, -5.3], [0.55, -3.8], [0.13, -3.9], [0.2, 1.7], [0.62, 2.3], [0, 2], [-0.62, 2.3], [-0.2, 1.7]], round: 0.04, ...gold },
      { shape: 'cyl', size: [0.36, 0.28, 0.3], at: [0, 0, 0.12], round: 0.06, seg: 14, ...steel },
    ] },
  ],
  poses: {
    open: { sec: 0.8, bounce: 0.5, speed: 5, glow: 1.5, nodes: { hoop1: { rot: [1.2, 0, 0], scale: 1.12 }, hoop2: { rot: [0, 1.3, 0], scale: 1.08 }, hoop3: { scale: 0.85 }, sol: { scale: 1.45 } } },
    angry: { sec: 0.6, speed: 3, glow: 1.4, nodes: { hoop1: { rot: [0, 0, 0], scale: 1.25 }, hoop2: { rot: [0, 0, 0] }, hoop3: { rot: [0, 0, 0] }, sol: { scale: 1.3 } } },
  },
});

/** The comet: an enamel head in a brass cage, with a tail of three curled vanes. */
const comet = neat([
  { shape: 'sphere', size: [1.05], at: [0, 0, 1.7], color: '#dff3ff', fade: '#5a8fe0', emissive: '#6fb4ff', glow: 0.55, roughness: 0.3 },
  { shape: 'torus', size: [1.2, 0.11], at: [0, 0, 1.7], ...brass }, { shape: 'torus', size: [1.2, 0.11], at: [0, 0, 1.7], rot: [0, 0, Q], ...brass },
  { shape: 'torus', size: [1.22, 0.13], at: [0, 0, 1.7], rot: [Q, 0, 0], ...gold },
  ...[-1, 0, 1].map((i) => ({ shape: 'plate', points: [[0.9, -0.26], [2, -0.5], [3.1, -0.42], [4.3, -0.05 + i * 0.1], [3.1, 0.18], [2, 0.3], [0.9, 0.26]], size: [0.1], at: [0, 0, 1.7 + i * 0.5], rot: [0.5 * i, -0.25 - 0.1 * Math.abs(i), i * 0.32], round: 0.04, color: i ? '#8fc4ff' : '#eaf6ff', emissive: '#4f8fe0', glow: 0.45, roughness: 0.3 })),
  { shape: 'turned', outline: [[0, 0], [0.95, 0], [1.05, 0.12, 0.05], [0.7, 0.35, 0.1], [0.2, 0.5, 0.1], [0.14, 0.75], [0, 0.75]], ...brass },
]);

/** A brass telescope on a fork, in the top left corner. */
const telescope = (x, y) => neat({
  id: 'telescope', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [2.7, 0], [2.8, 0.25, 0.1], [2.3, 0.6, 0.15], [1.2, 0.8, 0.3], [0.75, 1.6, 0.3], [0.62, 3.1, 0.2], [0.95, 3.4, 0.1], [0, 3.5]], grooves: { n: 18, deep: 0.06, from: 0.9, to: 3 }, ...brass },
    { shape: 'cyl', size: [2.3, 2.3, 0.1], at: [0, 0, 0.62], ...enamel, relief: { emblem: 'compass', size: 1.8, ink: '#ffd98a' } },
    { shape: 'screw', size: [0.22], at: [2.45, 0, 0.42], around: 6 },
  ],
  parts: [
    { shape: 'box', size: [0.3, 0.8, 1.7], at: [0.95, 0, 4.1], round: 0.1, mirror: true, ...brass },
    { shape: 'turned', outline: [[0, -3.1], [0.45, -3.1], [0.52, -2.9, 0.05], [0.52, -2.2, 0.05], [0.66, -2.1, 0.05], [0.66, -0.4], [0.82, -0.3, 0.05], [0.82, 1.9], [1.02, 2, 0.05], [1.02, 3.2, 0.08], [0.82, 3.2], [0.8, 2.9], [0, 2.9]], at: [0, 0, 5], rot: [-0.85, 0, 0.4], ...enamel },
    ...[-2.15, -0.35, 1.95, 3.1].map((h, i) => ({ shape: 'turned', outline: [[0, h - 0.12], [[0.72, 0.9, 1.1, 1.12][i], h - 0.12, 0.05], [[0.72, 0.9, 1.1, 1.12][i], h + 0.12, 0.05], [0, h + 0.12]], at: [0, 0, 5], rot: [-0.85, 0, 0.4], ...gold })),
  ],
});

/** An hourglass that a ship's astronomer would swear by, in the top right corner. */
const hourglass = (x, y) => neat({
  id: 'hourglass', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [2.2, 0], [2.3, 0.2, 0.08], [2.1, 0.55, 0.1], [1.9, 0.65], [0, 0.65]], ...brass },
    { shape: 'turned', outline: [[0, 6.1], [1.9, 6.1], [2.1, 6.2, 0.1], [2.3, 6.55, 0.08], [2.2, 6.75, 0.08], [0.9, 6.85, 0.2], [0.35, 7.3, 0.2], [0, 7.4]], ...brass },
    { shape: 'turned', outline: [[0.13, 0.65], [0.24, 1.3, 0.1], [0.14, 2, 0.1], [0.24, 3.35, 0.15], [0.14, 4.7, 0.1], [0.24, 5.4, 0.1], [0.13, 6.1]], at: [1.75, 0, 0], around: 4, ...gold },
    { shape: 'turned', outline: [[0, 0.66], [1.2, 0.66], [1.25, 1.1, 0.2], [0.8, 1.9, 0.4], [0, 2.4]], color: '#ffcf7a', emissive: '#ffae3d', glow: 0.35, rough: 0.03, roughness: 0.9 },
    { shape: 'turned', outline: [[1.1, 0.66], [1.4, 1.2, 0.4], [1.2, 2.3, 0.5], [0.2, 3.35, 0.2], [1.2, 4.4, 0.5], [1.4, 5.5, 0.4], [1.1, 6.1]], color: '#bfe4ff', roughness: 0.05, opacity: 0.3 },
    { shape: 'screw', size: [0.2], at: [2, 0, 0.6], around: 4, phase: 0.5 },
  ],
});

/** Thimble's only house: a mushroom with a door and a light in the window. */
const house = (x, y) => neat({
  id: 'house', x, y, r: 0.62, points: 500,
  base: [{ shape: 'turned', outline: [[0, 0], [0.9, 0], [0.85, 0.12, 0.05], [0, 0.16]], color: '#5e9a5c', finish: 'fur', roughness: 0.95 }],
  parts: [
    { shape: 'turned', outline: [[0, 0.1], [0.52, 0.1], [0.44, 0.6, 0.2], [0.4, 1.1], [0, 1.1]], color: '#f0e0b8', roughness: 0.7 },
    { shape: 'turned', outline: [[0.4, 1], [1, 0.95, 0.06], [0.98, 1.2, 0.15], [0.6, 1.7, 0.3], [0, 1.9]], color: '#d8486a', roughness: 0.35 },
    ...[[0.5, 1.45, 0.4], [-0.55, 1.4, 0.35], [0, 1.72, 0.45], [0.1, 1.25, 0.9]].map(([px, z, d]) => ({ shape: 'sphere', size: [0.17, 0.17, 0.1], at: [px, -d, z], color: '#fff3d8', roughness: 0.5 })),
    { shape: 'box', size: [0.3, 0.1, 0.5], at: [0, -0.47, 0.36], round: 0.05, color: '#7a4a2a', finish: 'wood' },
    { shape: 'sphere', size: [0.1, 0.06, 0.1], at: [0.28, -0.4, 0.75], color: '#ffe9a8', emissive: '#ffc84a', glow: 1.4 },
  ],
});

/** A brass escutcheon leaning on the ring, over the keyhole. */
const lock = () => neat({
  id: 'escutcheon', x: 36.2, y: 50.6,
  base: [
    { shape: 'plate', points: [[-2.6, 0], [2.6, 0], [2.6, 1.1], [1.9, 1.5], [1.1, 1.75], [0, 2.3], [-1.1, 1.75], [-1.9, 1.5], [-2.6, 1.1]], size: [0.22], rot: [1.15, 0, 0], round: 0.07, ...gold, relief: [{ text: 'THIMBLE', size: 0.72, at: [0, 0.62], cut: true, ink: '#0a0c18' }] },
    { shape: 'screw', size: [0.16], at: [2.25, -0.1, 0.25], rot: [1.15, 0, 0], mirror: true },
  ],
});

const table = (() => {
  const t = base({ lane: BRASS, flash: '#fff0d0', flash2: SKY });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // open at the top: the lanes beside the slings are not safe
  t.walls.find((w) => w.id === 'railL').pts = [[3.3, 33.6], [3.3, 22.5], [15.8, 13.1]];
  t.walls.find((w) => w.id === 'railR').pts = [[48.7, 34.6], [48.7, 22.5], [36.2, 13.1]];

  t.flippers[0].x -= 0.85;
  t.flippers[1].x += 0.85;

  // the sky is round: its edge comes in on the left, and what runs along it is led to the right flipper
  const edge = t.walls.find((w) => w.id === 'wallL');
  edge.pts = [[0, 0], [0, 55], { arc: [26, 80, 26, 217, 180, 14] }];
  post('neck', [5.4, 64.3], 0.6);
  wall('ecliptic', [{ arc: [26, 80, 19.6, 212, 194, 8] }]);
  post('e1', at(19.6, 212, { x: 26, y: 80 }));
  post('e2', at(19.6, 194, { x: 26, y: 80 }));

  // Thimble: the ring, its two bats, three plates and two bumpers, all of them for a ball half as wide
  for (const [i, a] of [[0, 90], [1, 270]]) wall('ring' + (i + 1), [{ arc: [RING.x, RING.y, RING.r, a, a - 180, 24] }], { style: 'wire' });
  wall('keyL', [at(7.4, 214), [31.9, 46.8]]);
  wall('keyR', [at(7.4, 300), [39.7, 45.6]]);
  post('k1', [31.9, 46.8]);
  post('k2', [39.7, 45.6]);
  wall('tinyL', [at(7.3, 194), [32.9, 55.6]]); // over the hinge, or a pea lies in the notch
  wall('tinyR', [at(7.3, 346), [41.1, 55.6]]);
  const bat = { y: 54.3, len: 2.55, rBase: 0.85, rTip: 0.72, restDeg: -29.8, upDeg: 28.1 };
  t.flippers.push({ id: 'tinyFL', x: 32.6, dir: 1, key: 'left', ...bat }, { id: 'tinyFR', x: 41.4, dir: -1, key: 'right', ...bat });
  [130, 90, 50].forEach((deg, i) => t.standups.push({ id: 'tiny' + (i + 1), a: at(6.6, deg + 10), b: at(6.6, deg - 10), mat: 'plastic', points: 1500 }));
  t.bumpers.push({ id: 'pea1', x: 35.15, y: 61.2, r: 0.9, points: 150, kick: 90 }, { id: 'pea2', x: 38.85, y: 61.2, r: 0.9, points: 150, kick: 90 });
  t.holes.push({ id: 'key', ...KEY, r: 2.5, to: 'shrink', points: 2000, captureSpeed: 460 }, { id: 'tinyOut', x: 37, y: 52.2, r: 1, to: 'grow', points: 0 });
  t.ramps.push({ id: 'shrink', kind: 'tunnel', speed: 60, path: [[KEY.x, KEY.y, -4.4], [36.4, 53, -4.6], [37, 64.3, -4.3]], exit: { pop: true, vx: 0, vy: 18, spread: 4 } });
  t.ramps.push({ id: 'grow', kind: 'tunnel', speed: 90, path: [[37, 52.2, -4.4], [30, 45, -4.6], [14, 42, -4.6], [5.4, 37, -4.4]], exit: { pop: true, vx: 0, vy: -25, spread: 6 } });

  // the sky: two planets, the sun between them, and the flight round the room
  t.wells = [
    { id: 'bollo', ...BIG, r: 14, core: 2.8, force: 7000, look: 'gas', hold: 1.9, points: 500 },
    { id: 'frostel', ...ICE, r: 12.5, core: 2.2, force: 6500, look: 'ice', hold: 1.9, points: 500 },
  ];
  t.kickers.push({ id: 'sun', ...SUN, r: 2.6, hold: 1, captureSpeed: 460, eject: { angleDeg: 90, speed: 95, spread: 0.02 } });
  t.ramps.push({
    id: 'voyage', float: true, speed: 150, entry: { x: 27, y: 80.4, r: 2.6, minSpeed: 8 },
    path: [[27, 79.6, 0], [27, 81, 0.9], [27, 81.3, 3], [26.6, 83.4, 5.6], [25, 88, 9.6], [18.5, 92, 16], [6, 93.5, 21], [-8, 97, 24], [-16, 112, 27], [-9, 130, 30], [8, 141, 31], [28, 144, 32], [55, 140.5, 31], [72, 125, 28], [70, 99, 23], [59, 74, 14], [49.5, 55, 7.6], [46.8, 45, 4.4], [46.8, 38.6, 3.2]],
    exit: { maxSpeed: 60 }, guide: 'hoops',
  });
  t.bumpers.push({ id: 'flare', x: 27, y: 88.8, r: 2.4, points: 100 });
  t.movers = [{ id: 'comet', path: [[11, 56], [17, 61], [25.4, 60]], r: 1.5, secs: 11, points: 1000, parts: comet, gait: 'drift', slot: false }];
  [[41.6, 45.2], [45.8, 49.4], [50, 53.6]].forEach(([a, b], i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: [1, a], b: [1, b], points: 500 }));
  t.standups.push({ id: 'st1', a: [51.2, 41], b: [51.2, 45.2], mat: 'plastic', points: 500 }, { id: 'st2', a: [51.2, 46.8], b: [51.2, 51], mat: 'plastic', points: 500 });
  t.spinners.push({ id: 'spinR', x: 48.3, y: 60, w: 6.6, h: 2.2, lamp: 'spinR' }, { id: 'spinL', x: 5.3, y: 73.6, w: 6, h: 2.2, angleDeg: 0, lamp: 'spinL' });
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, on: false }];
  t.clocks = [{ id: 'clock', x: 26, y: 28.2, r: 3.5, back: 2.5, color: '#ffcf7a' }];

  for (const [id, x, y] of [['mult2', 21, 40.6], ['mult3', 26, 41.4], ['mult5', 31, 40.6], ['extra', 14.6, 29.4], ['save', 26, 16.4]]) Object.assign(lamp(id), { x, y });
  t.lamps.push(
    { id: 'shotRimL', x: 11.6, y: 58, size: 1.3, shape: 'arrow', color: '#ffe14a', rotDeg: 113, group: 'shots' },
    { id: 'shotBollo', x: 18.6, y: 65.4, size: 1.3, shape: 'arrow', color: '#ffb066', rotDeg: 104, group: 'shots' },
    { id: 'shotSun', x: 27, y: 71.2, size: 1.3, shape: 'arrow', color: '#ffd24a', rotDeg: 90, group: 'shots' },
    { id: 'shotFrostel', x: 34.2, y: 70.4, size: 1.3, shape: 'arrow', color: SKY, rotDeg: 66, group: 'shots' },
    { id: 'shotKey', x: 33.8, y: 42.8, size: 1.3, shape: 'arrow', color: '#ff9ac2', rotDeg: 72, group: 'shots' },
    { id: 'shotRimR', x: 48.2, y: 52.6, size: 1.3, shape: 'arrow', color: '#ffe14a', rotDeg: 86, group: 'shots' },
    { id: 'shotDrops', x: 4.4, y: 47.6, size: 1.2, shape: 'arrow', color: '#a8ff9a', rotDeg: 180, group: 'shots' },
    { id: 'shotStand', x: 47.6, y: 46, size: 1.2, shape: 'arrow', color: '#a8ff9a', rotDeg: 0, group: 'shots' },
    { id: 'spinR', x: 48.2, y: 56.4, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'spinL', x: 7.4, y: 68.6, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'jackpot', x: 37.4, y: 29.4, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(26, 28.2, 6.6, ['#ffb066', '#c9d2dc', '#b89aff', SKY, '#ff9ac2']),
  );
  const model = orrery({ metal2: 'dark', sun: '#ffb347', dial: '#16264a' });
  for (const n of ['shaft', 'arm3']) for (const p of model.nodes.find((o) => o.id === n).parts) if (p.shape === 'gear') p.hole = 0.24; // a narrower one leaves a face inside out
  t.contraptions = [model, gimbal()];
  t.toys.push(telescope(4.6, 103.2), hourglass(51.6, 103.4), house(37, 57.6), lock());
  return t;
})();

// ---- the music of the spheres: a celesta over the ticking of the wheels, and a choir that comes in with the planets
const MUSIC = {
  bpm: 84, beats: 3, echo: 1.5,
  band: { lead: 'musicbox', second: ['vibes', 0.6], arp: ['glass', 0.4], pad: ['choir', 0.5], bass: 'contrabass', drums: 'machine' },
  parts: {
    dusk: { chords: 'I | II | I | V', arp: '1 . 5 . 8 . | 3 . 5 . 8 .', pad: 'o - -', drums: { hat: 'o . o . o .' } },
    wheels: {
      chords: 'I | II | I | iii | IV | II | V | I',
      lead: `5 . 3 5 1' - | 7 - 6 #4 - . | 5 . 3 1 5 - | 7, - 2 3 - . | 6 . 4 6 1' - | 2' - 1' 6 - . | 7 5 . 2 4 7, | 1 - - - . .`,
      bass: '1 - . . 5 . | 1 - . . 5 .', drums: { hat: 'x . o . o .', kick: 'x . . . . .' },
    },
    orbit: {
      chords: 'vi | IV | I | V | vi | II | IV | V',
      lead: `1' - - 7 6 - | 6 - - 4 1 - | 3 - 5 1' - 5 | 2 - - . . . | 3' - - 2' 1' - | #4 - 6 2' - . | 1' - 6 4 - 6 | 5 - - . . .`,
      second: `. | 1 - 4 6 - - | . | 7 - 5 2 - - | . | 6 - #4 2 - - | . | 7 - 5 4 - 2`,
      arp: '1 3 5 8 5 3', pad: 'o - -', bass: '1 - - - 5 -', drums: { hat: 'x . o . o .', kick: 'x . . . o .' },
    },
    voyage: { // a chapter: another world, another key of light
      chords: 'i | bVII | IV | i | bVI | bVII | V | V',
      lead: `1' . 5 . b3 . | 4 . 2 . b7, . | 6 . 4 . 1' . | 5 - . b3 1 - | 1' . b6 . b3 . | 2' . b7 . 4 . | 7 . 5 . 2 . | 4 2 7, . . .`,
      arp: '1 5 8 5 3 5', pad: 'x - -', bass: '1 . 1 . 5 .', drums: { hat: 'x o x o x o', kick: 'x . . . x .', snare: '. . . x . .' },
    },
    align: {
      chords: 'I | bVII | IV | I | vi | II | IV | V',
      lead: `1' 1' . 5 1' 2' | b7 - 4 b7 - . | 1' . 6 4 6 1' | 3' - - 1' - . | 3' 3' . 1' 6 1' | 2' - #4 6 - . | 6 6 . 1' 6 4 | 5 . 7 . 2' .`,
      second: '1 - - 5 - - | b7, - - 4 - - | 6, - - 4 - - | 1 - - 3 - -', arp: '1 3 5 8 5 3', pad: 'x - x', bass: '1 . 1 1 5 .',
      drums: { kick: 'x . . x . x', snare: '. . x . . x', hat: 'x x x x x x' }, band: { second: ['horn', 0.6], pad: ['choir', 0.7] },
    },
    rest: { chords: 'IV | II | I | I', lead: '6 - 4 - 1 - | 2 - #4 - 6 - | 5 - 3 - 1 - | 1 - - - . .', pad: 'o - -', bass: '1 - - - - -' },
  },
  fill: { hat: 'x x x x x x', snare: '. . . o x X' },
  play: { wait: 'dusk', play: 'wheels orbit wheels', chapter: 'voyage', multi: 'align', over: 'rest' },
};

export default {
  manifest: {
    format: 1, id: 'runaway-orrery', name: 'The Runaway Orrery', version: '1.0.0', order: 140, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A brass solar system has left its shelf. Planets catch the ball in orbit, the sun sends it once round the room to other worlds, and behind a keyhole lies a pinball table for a ball the size of a pea.',
    plugins: ['plugins/heavens.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.4, bumper: { kick: 190 }, sling: { kick: 225 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'star',
    palette: { bg1: '#101a3a', bg2: '#070c1e', line: '#e0aa4e', accent: '#e8b45a', accent2: '#7fd4ff', text: '#fff3d8', ui: '#e8b45a' },
    playfield: { art: 'art/playfield.svg', font: '"Copperplate", "Palatino Linotype", Georgia, serif', glow: 0 },
    finishes: { wall: 'brushed', cabinet: 'wood', bumperBody: 'brushed', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#8f6430', roughness: 0.42, metalness: 0.75 }, cabinet: { color: '#161d3c', roughness: 0.4 }, rail: { color: '#e8b45a', roughness: 0.2, metalness: 1 },
      plastic: { color: '#1d3a86', roughness: 0.28 }, rubber: { color: '#10142a', roughness: 0.8 }, post: { color: '#ffd08a', roughness: 0.25, metalness: 0.9 },
      sling: { color: '#e8b45a', roughness: 0.5 }, flipper: { color: '#1f3f92', roughness: 0.28 }, flipperRubber: { color: '#ffc45a' },
      bumperBody: { color: '#b98236', roughness: 0.28, metalness: 0.95 }, bumperCap: { color: '#20409a', roughness: 0.25, emissive: '#ff9a3a' }, bumperRing: { color: '#ffd98a' },
      target: { color: '#ffd98a', roughness: 0.35, emissive: '#c87a1a' }, dropTarget: { color: '#2a57b8', roughness: 0.35 }, ramp: { color: '#bfe0ff', roughness: 0.06, metalness: 0.2, opacity: 0.4 }, plunger: { color: '#e8b45a', roughness: 0.25, metalness: 1 },
    }),
    room: { kind: 'observatory', level: 0.74, floor: '#7f8798', light: '#ffd9a0', accent: '#7fd4ff', haze: 0 },
    lighting: {
      background: ['#050814', '#15224a'], exposure: 1.42, env: 0.9,
      ambient: { color: '#dfe6ff', intensity: 0.42 }, key: { color: '#fff0d8', intensity: 0.95, pos: [-22, 90, 34] },
      lights: [{ color: '#ffb861', intensity: 85, pos: [27, 78, 15], distance: 60 }, { color: '#6aa8ff', intensity: 75, pos: [26, 28, 15], distance: 58 }],
      bloom: { strength: 0.4, radius: 0.55, threshold: 1.64 },
    },
    backbox: { title: 'THE RUNAWAY ORRERY', art: 'art/backglass.svg', bg: '#070c1e', fg: '#ffcf7a', font: '"Copperplate", Georgia, serif', frame: '#b07a30', display: { type: 'dmd', color: '#ffb347' } },
    sound: { style: 'em', root: 62, scale: 'major', bright: 1.05, reverb: 0.34, bumperPitch: 1.2, music: MUSIC },
  },
  rules: {
    howTo: ['Planets catch the ball in orbit.', 'LAUNCH lets go: fling it at the sun.', 'The lit sun takes you to a new world.', 'See all five: the planets line up.'],
    action: 'makes a planet let go of the ball',
    game: { balls: 3, extraBalls: 1, replay: 1300000, skill: { top1: 5000, top2: 20000, top3: 10000 } },
    shots: {
      sun: { on: 'kicker', id: 'sun', lamp: 'shotSun', name: 'THE SUN' },
      bollo: { on: 'revolution', id: 'bollo', lamp: 'shotBollo', name: 'GREAT BOLLO' },
      frostel: { on: 'revolution', id: 'frostel', lamp: 'shotFrostel', name: 'FROSTEL' },
      key: { on: 'hole', id: 'key', lamp: 'shotKey', name: 'KEYHOLE' },
      rimR: { on: 'spinner', id: 'spinR', lamp: 'shotRimR', name: 'EAST RIM' },
      rimL: { on: 'spinner', id: 'spinL', lamp: 'shotRimL', name: 'WEST RIM' },
      stars: { on: 'drop', lamp: 'shotDrops', name: 'STARS' },
      moons: { on: 'standup', lamp: 'shotStand', name: 'MOONS' },
      comet: { on: 'mover', id: 'comet', name: 'THE COMET' },
    },
    story: {
      name: 'Five Worlds',
      description: 'Four stars, moons, comets or keyholes light the sun. The sun takes the ball round the room to another world with laws of its own. After five worlds all planets line up.',
      start: 'sun',
      qualify: { shot: ['stars', 'moons', 'comet', 'key'], count: 4, say: 'THE SUN IS LIT' },
      chapters: [
        { id: 'bollo', name: 'GREAT BOLLO', lamp: 'ch1', image: 'art/chapters/bollo.svg', intro: ['HERE ALL THINGS WEIGH', 'HALF AS MUCH AGAIN'], time: 55, shotScore: 5000, award: 60000, goals: [{ shot: 'bollo', count: 2, say: 'TWO ORBITS OF BOLLO' }], onStart: [{ room: { color: '#ff9a4a', level: 1.1 } }, { gi: 0.7, color: '#ffb066' }, { quake: 0.5, sec: 1.2 }, { part: 'gimbal', to: 'bollo' }, { gravity: { weight: 1.5 }, sec: 1.5 }], onEnd: [{ room: null }, { part: 'gimbal', to: '' }, { gi: 1 }] },
        { id: 'wisp', name: 'LITTLE WISP', lamp: 'ch2', image: 'art/chapters/wisp.svg', intro: ['A MOON SO SMALL', 'THAT ALL THINGS FLOAT'], time: 60, shotScore: 5000, award: 60000, goals: [{ shot: ['bollo', 'frostel', 'comet'], count: 3, say: 'ORBITS AND COMETS' }], onStart: [{ room: { color: '#c9d8f0', level: 0.6, haze: 0.4 } }, { gi: 0.6, color: '#c9d8f0' }, { smoke: 0.4, at: [26, 60], color: '#e8f0ea', sec: 3 }, { part: 'gimbal', to: 'comet' }, { gravity: { weight: 0.4 }, sec: 1.5 }], onEnd: [{ room: null }, { part: 'gimbal', to: '' }, { gi: 1 }] },
        { id: 'kite', name: 'COMET KITE', lamp: 'ch3', image: 'art/chapters/kite.svg', intro: ['HOLD ON TIGHT', 'DOWN GOES ROUND HERE'], time: 60, shotScore: 6000, award: 60000, onStart: [{ room: { color: '#a98aff', level: 0.9, haze: 0.3 } }, { gi: 0.65, color: '#b89aff' }, { part: 'gimbal', to: 'comet' }], goals: [{ shot: 'comet', count: 2, say: 'HIT THE COMET TWICE' }], every: { sec: 5, do: [[{ gravity: { turn: 20 }, sec: 2.5 }], [{ gravity: { turn: -20 }, sec: 2.5 }]] }, onEnd: [{ room: null }, { part: 'gimbal', to: '' }, { gi: 1 }] },
        { id: 'frost', name: 'FROSTEL', lamp: 'ch4', image: 'art/chapters/frost.svg', intro: ['A BALL OF ICE', 'GLIDES AND GLIDES'], time: 60, shotScore: 5000, award: 60000, goals: [{ shot: ['stars', 'moons'], count: 4, say: 'BREAK STARS AND MOONS' }], onStart: [{ room: { color: '#8fd4ff', level: 0.7, haze: 0.5 } }, { gi: 0.75, color: '#a9dcf2' }, { smoke: 0.45, at: 'frostel', color: '#dff3ff', sec: 3 }, { part: 'gimbal', to: 'd2' }, { ball: { of: 'ice' }, sec: 1 }], onEnd: [{ room: null }, { part: 'gimbal', to: '' }, { gi: 1 }] },
        { id: 'thimble', name: 'THIMBLE', lamp: 'ch5', image: 'art/chapters/thimble.svg', intro: ['A WORLD FOR MICE', 'MIND YOUR HEAD'], time: 60, shotScore: 8000, award: 70000, onStart: [{ room: { color: '#ff9ac2', level: 0.8 } }, { gi: 0.75, color: '#ffb0cc' }, { part: 'gimbal', to: 'key' }], goals: [{ shot: 'key', count: 1, say: 'THROUGH THE KEYHOLE' }], onEnd: [{ room: null }, { part: 'gimbal', to: '' }, { gi: 1 }] },
      ],
      finale: { id: 'align', name: 'GRAND ALIGNMENT', lamp: 'finale', image: 'art/chapters/align.svg', intro: ['ALL PLANETS IN LINE', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3, jackpot: { shots: ['sun', 'bollo', 'frostel', 'key', 'stars'], value: 8000, step: 500 }, onStart: [{ part: 'orrery', pose: 'open' }, { part: 'gimbal', pose: 'angry' }, { quake: 0.7, sec: 2 }, { room: { color: '#ffcf7a', level: 1, haze: 0.55, lasers: { n: 14, form: 'fan' } } }, { gi: 0.8, color: '#ffcf7a' }, { ballSave: 9 }], onEnd: [{ room: null }, { part: 'gimbal', to: '' }, { gi: 1 }] },
    },
  },
  files: {
    'plugins/heavens.js': `// How the heavens work. Laps round a planet are counted and pay more and more; LAUNCH lets go of a ball in orbit, and whoever
// waits is thrown at the sun by the planet itself. The sun sends the ball round the room. Behind the keyhole it is a pea,
// and whoever hits all three plates in there twice gets a second ball, once a game: one for each planet.
const LAP = 300; // points for the first lap, twice as much for the second...
const ORBIT = 2; // so many laps count as an orbit
const FLING = 270; // cm/s at least, when the player lets go
const THROW = 190; // when the planet does
const HELP = 0.6; // radians: a ball let go in about the right direction flies to the sun
const PEA = 0.5;
export default {
  id: 'heavens',
  name: 'The Heavens',
  kind: 'feature',
  description: 'Counts laps round the planets, lets go with LAUNCH, and shrinks the ball behind the keyhole.',
  setup(api) {
    const [bollo, frostel] = api.layout.wells;
    const sun = api.layout.kickers[0];
    const ring = { x: ${RING.x}, y: ${RING.y}, r: ${RING.r} };
    const glow = new Map([['bollo', '#ffb066'], ['frostel', '#a9dcf2']]);
    const laps = new Map(); // ball: { id, a: where it was last, sum: how far round, n }
    const flung = new Map(); // ball: until when it is on its way from a planet to the sun
    const homing = new Map(); // ball: { v, until }, on a beam that ends in the sun
    const own = () => api.own(() => ({ tiny: [], sets: 0, hints: 0 }));
    const inside = (b) => Math.hypot(b.x - ring.x, b.y - ring.y) < ring.r - 0.4;
    api.fx.smoke({ amount: 0 }); // so that the first stardust does not halt the game

    // a note for every sixth of a round, higher the faster the ball goes, and a bell for the whole
    api.audio.define('sphere', (a, p) => a.tone({ type: 'triangle', f: a.note(p.n, 1), dur: 0.5, gain: 0.07, a: 0.004 }));
    api.audio.define('lapped', (a, p) => { for (const [i, n] of [0, 2, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + Math.min(p.n, 5), 1), dur: 0.7, gain: 0.08, t: i * 0.06 }); });
    api.audio.define('depart', (a) => { for (const n of [0, 2, 4, 7]) a.tone({ f: a.note(n, 0), f2: a.note(n, 1), dur: 2.2, gain: 0.05, a: 0.7, type: 'triangle', curve: 'lin' }); });

    const orbit = (b) => {
      if (!b.alive || b.ride || b.held) { laps.delete(b); return; }
      const d = [bollo, frostel].find((w) => api.part(w.id).state.guests.has(b));
      if (!d) { laps.delete(b); return; }
      const a = Math.atan2(b.y - d.y, b.x - d.x);
      let g = laps.get(b);
      if (!g || g.id !== d.id) laps.set(b, (g = { id: d.id, a, sum: 0, n: 0, sixth: 0 }));
      g.sum += Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a));
      g.a = a;
      const round = Math.abs(g.sum) / (Math.PI * 2);
      if (Math.floor(round * 6) > g.sixth) {
        g.sixth = Math.floor(round * 6);
        api.audio.play('sphere', { n: Math.min(14, Math.floor(Math.hypot(b.vx, b.vy) / 22)) });
      }
      if (round < g.n + 1) return;
      g.n += 1;
      api.score.add(LAP * g.n, 'lap', { x: d.x, y: d.y });
      api.audio.play('lapped', { n: g.n });
      api.fx.ring(d.x, d.y, { color: glow.get(d.id), radius: d.r * 0.8, dur: 0.7 });
      if (g.n !== ORBIT) return;
      api.emit('revolution', { id: d.id, ball: b, x: d.x, y: d.y });
      const me = own();
      if (me.hints < 3) api.hud.message('IN ORBIT  LAUNCH LETS GO', 1200, 2);
      me.hints += 1;
    };

    // both planets hold their breath, so that the ball flies straight
    const send = (b, a, v) => {
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      for (const w of [bollo, frostel]) api.part(w.id).off();
      api.after(0.6, () => { for (const w of [bollo, frostel]) api.part(w.id).on(); });
    };

    // LAUNCH: the planet lets go, and the ball flies on the way it was going
    const letGo = () => {
      for (const [b, g] of laps) {
        const v = Math.max(FLING, 1.25 * Math.hypot(b.vx, b.vy));
        const way = Math.atan2(b.vy, b.vx);
        const to = Math.atan2(sun.y - b.y, sun.x - b.x);
        const off = Math.abs(Math.atan2(Math.sin(to - way), Math.cos(to - way)));
        send(b, way, v);
        if (off < HELP) homing.set(b, { v, until: api.game.t + 0.6 }); // nearly right is right enough
        flung.set(b, api.game.t + 2);
        api.fx.burst(b.x, b.y, { color: glow.get(g.id), count: 16, speed: 70 });
        api.hud.message('LET GO!', 900, 3);
      }
      laps.clear();
    };
    api.on('action', (e) => { if (e.pressed) letGo(); });
    api.on('well', (e) => {
      if (e.phase !== 'go') return;
      const b = e.ball;
      const a = Math.atan2(sun.y - b.y, sun.x - b.x) + (Math.random() - 0.5) * 0.4;
      send(b, a, THROW);
      api.fx.burst(b.x, b.y, { color: glow.get(e.id), count: 10, speed: 50 });
    });

    // the sun, and the voyage
    api.on('kicker', (e) => {
      if (e.id !== 'sun') return;
      api.part('gimbal').on({ pose: 'open', sec: 2.4 });
      if (!(flung.get(e.ball) > api.game.t)) return;
      flung.delete(e.ball);
      api.score.add(15000, 'slingshot', { x: e.x, y: e.y });
      api.hud.message('SLINGSHOT 15,000', 1500, 3);
    });
    api.on('ramp', (e) => {
      if (e.id === 'voyage' && e.phase === 'enter') {
        api.audio.play('depart');
        api.fx.smoke({ at: [sun.x, sun.y], amount: 0.18, color: '#fff0d0', sec: 0.6 });
        if (!api.game.story) api.room({ level: 1.5 }, 1);
        api.after(4.5, () => { if (!api.game.story) api.room(null); });
      }
      if (e.id === 'shrink' && e.phase === 'enter') api.ball.change(e.ball, { size: PEA }, 0.3);
      if (e.id === 'shrink' && e.phase === 'exit') arrived = api.game.t;
      if (e.id === 'shrink' && e.phase === 'exit' && api.ball.all().length === 1) api.slow(0.6, 2.5); // time to get used to it
      if (e.id === 'grow' && e.phase === 'exit') api.ball.change(e.ball, {}, 0.5);
    });

    // Thimble: hit all three plates in there and it is yours
    let arrived = -9;
    api.on('standup', (e) => {
      if (!e.id.startsWith('tiny') || api.game.t < arrived + 0.7) return; // the way in throws it at the first one
      const me = own();
      const { tiny } = me;
      if (!tiny.includes(e.id)) tiny.push(e.id);
      if (tiny.length < 3) return;
      tiny.length = 0;
      api.score.add(25000, 'thimble', { x: ring.x, y: ring.y });
      api.fx.burst(ring.x, ring.y, { color: '#ff9ac2', count: 30, speed: 80 });
      me.sets += 1;
      if (me.sets !== 2 || api.ball.all().length > 1) { api.hud.message('THIMBLE IS YOURS 25,000', 1800, 3); return; }
      api.ball.serve(1); // a second ball: one for each planet
      api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + 8);
      api.hud.message('THIMBLE SENDS A SECOND BALL', 2000, 4);
    });

    // both moons light the clock, three stars the kickback: each once a ball
    const moons = new Set();
    let late = false;
    let kicked = false;
    api.on('ball:ready', (e) => { if (!e.relaunch) { late = kicked = false; moons.clear(); } });
    api.on('standup', (e) => {
      if (!e.id.startsWith('st') || late) return;
      moons.add(e.id);
      if (moons.size < 2) return;
      late = true;
      api.part('clock').on();
      api.hud.message('THE CLOCK CAN TURN BACK', 1400, 3);
    });
    api.on('bank:complete', () => { if (kicked) return; kicked = true; api.part('kickL').on(); api.hud.message('KICKBACK IS LIT', 1200, 2); });

    // a ball round either planet at the same time
    let paired = false;
    const conjunction = () => {
      const pair = new Set([...laps.values()].filter((g) => g.n > 0).map((g) => g.id)).size === 2;
      if (pair && !paired) {
        api.score.add(30000, 'conjunction', { x: sun.x, y: sun.y });
        api.hud.message('CONJUNCTION 30,000', 1800, 4);
        api.audio.play('depart');
        for (const w of [bollo, frostel]) api.fx.ring(w.x, w.y, { color: glow.get(w.id), radius: w.r, dur: 1 });
      }
      paired = pair;
    };

    api.onFrame(() => {
      conjunction();
      for (const b of api.ball.all()) {
        orbit(b);
        const h = homing.get(b);
        if (h && (h.until < api.game.t || !b.alive || b.ride || b.held)) homing.delete(b);
        if (!b.alive || b.ride || b.held) continue;
        if (h) {
          const [dx, dy] = [sun.x - b.x, sun.y - b.y];
          const q = Math.hypot(dx, dy) || 1;
          b.vx = (dx / q) * h.v;
          b.vy = (dy / q) * h.v;
        }
        const small = (b.goal || b.r) < 0.9;
        if (inside(b) !== small) api.ball.change(b, small ? {} : { size: PEA }, 0.3); // whatever a chapter made of it
      }
    });
  },
};
`,
  },
};
