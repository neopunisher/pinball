// DRAGON'S ANVIL: a forge deep in a mountain, where the ball itself is the work piece. Two lanes with a fire in each make it
// glow, and on the anvil in the narrow middle of the cave a hammer that nothing holds beats it into the next metal. A dragon
// swims through the air beside the machine and guards its gold; its young one carries the ball once around the room.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';
import { dragon } from './wonders.mjs';

const Q = Math.PI / 2;
const EMBER = '#ff8a2a';
const JADE = '#35d6a4';
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// ---- what things are made of
const rock = { color: '#4d5570', fade: '#171b28', finish: 'crater', roughness: 0.94 };
const iron = { color: '#3b4150', finish: 'hammered', metalness: 0.85, roughness: 0.42 };
const worn = { color: '#9aa3b2', finish: 'hammered', metalness: 0.95, roughness: 0.3 };
const brass = { color: '#d9a04a', finish: 'hammered', metalness: 1, roughness: 0.28 };
const oak = { color: '#7a4a28', fade: '#3d2212', finish: 'wood', roughness: 0.6 };
const hide = { color: '#8d3d22', fade: '#4a1c10', finish: 'leather', roughness: 0.62 };
const gold = { color: '#f2b93c', metalness: 1, roughness: 0.22 };
const scale = { color: '#d9683a', fade: '#7a2413', roughness: 0.34, finish: 'plastic' };
const hot = (glow = 1.6) => ({ color: '#4a1405', roughness: 0.6, emissive: '#ff6a1a', glow });

// ==== the table ==================================================================================
const table = (() => {
  const t = base({ lane: '#ffd27a', flash: '#ffb066', flash2: '#ffd9a0' });
  const steel = (id, pts, more = {}) => ({ id, mat: 'metal', pts, ...more });
  const stone = (id, pts, more = {}) => ({ id, mat: 'wood', pts, ...more });
  const knob = (x, y, r = 0.5) => t.posts.push({ id: 'k' + (t.posts.length + 1), x, y, r, mat: 'metal' });

  // the cave: an hourglass. On the left its rock is the outer wall, with a pocket for the hoard; on the right it stands before the plunger lane
  t.walls.find((w) => w.id === 'wallL').pts = [[0, 0], [0, 41.9], [4.3, 45.1], [0.5, 51.2], [6.9, 55.3], [10.9, 49.2], [9.6, 56], [9.6, 62], [0, 76], [0, 80]];
  t.walls.push(stone('rockR', [[52, 41.9], [47.7, 45.2], [41.6, 49], [42.4, 56], [41.6, 68], [52, 75.5]]));

  // the hearth in its middle: two piers and a roof, open to the player like a horseshoe, with the anvil inside
  t.walls.push(
    stone('pierL', [[16.2, 64], [16.2, 55], [20.4, 55], [23.4, 59.5], [24.4, 61.8], [27.6, 61.8], [28.6, 59.5], [31.6, 55], [35.8, 55], [35.2, 67]]),
    stone('roof', [[16.2, 64], [25, 73], [35.2, 67]]),
  );
  for (const [x, y] of [[16.2, 55], [20.4, 55], [31.6, 55], [35.8, 55], [10.9, 49.2], [41.6, 49]]) knob(x, y);
  t.kickers.push(
    { id: 'anvil', x: 26, y: 59.4, r: 2.5, hold: 1.35, captureSpeed: 800, eject: { angleDeg: 256, speed: 115, spread: 0.08 } },
    { id: 'nest', x: 10.6, y: 86, r: 2.5, hold: 0.9, captureSpeed: 420, eject: { angleDeg: 338, speed: 130, spread: 0.1 } },
  );
  t.fires = [
    { id: 'fireL', x: 12.9, y: 60, r: 2.1, tall: 9, hot: 0.7, burn: 16, points: 500 },
    { id: 'fireR', x: 38.8, y: 60.5, r: 2.1, tall: 9, hot: 0.7, burn: 16, points: 500 },
    { id: 'coalL', x: 18.9, y: 59.6, r: 1.3, tall: 8, hot: 0, on: false, points: 0 },
    { id: 'coalR', x: 33.1, y: 60, r: 1.3, tall: 8, hot: 0, on: false, points: 0 },
  ];
  t.standups.push(
    { id: 'brazL', a: [16.5, 54.3], b: [20.1, 54.3], mat: 'plastic', points: 500 },
    { id: 'brazR', a: [31.9, 54.3], b: [35.5, 54.3], mat: 'plastic', points: 500 },
    { id: 'pedal', a: [46.6, 45.07], b: [41.96, 47.95], mat: 'plastic', points: 1000 },
  );
  t.varis = [{ id: 'hoard', x: 7.5, y: 47, angleDeg: 122, w: 3.8, len: 5, notches: [500, 1500, 3000, 6000, 12000, 25000], reset: 1, full: 420 }];

  // the upper cave: bumpers under the three chimneys, the nest, and a third flipper that shoots at it
  t.bumpers.push({ id: 'b1', x: 21.2, y: 89.9, r: 2.8, points: 100 }, { id: 'b2', x: 30.8, y: 89.9, r: 2.8, points: 100 }, { id: 'b3', x: 24.5, y: 79, r: 2.8, points: 100 });
  t.walls.push(steel('nestWall', [[6.6, 82.6], [6.3, 88], [9, 91.2]]), steel('flipGuide', [[52, 85], [49.8, 81]]));
  knob(6.6, 82.6); knob(9, 91.2);
  for (const f of t.flippers) f.len = 9.1; // a little more room between them: the lanes give the ball back very often
  t.flippers.push({ id: 'flipU', x: 50.4, y: 79.5, len: 6.6, rBase: 1.5, rTip: 0.9, restDeg: -29.8, upDeg: 29.8, dir: -1, key: 'right', power: 0.92 });

  t.ramps.push(
    // neither of the two has a way in: the plugin hands the ball over, from the nest and from the bellows
    { // the young dragon's flight around the machine
      id: 'claws', float: true, speed: 150, guide: 'threads', color: '#ffd27a',
      path: [[10.6, 86, 2.8], [6, 94, 6], [-4, 101, 13], [-12, 109, 20], [-17, 124.5, 28], [1, 140.5, 31], [28, 144, 32], [55, 140.5, 31], [73, 124.5, 28], [73, 94, 21], [72, 62, 14], [72, 30, 9], [67, 0, 6], [47, -15, 5], [21, -16, 6], [-3, -10, 9], [-9.5, 9, 13], [-3, 28, 15], [11, 41, 11], [22, 46, 5], [26, 41, 3.2]],
      exit: { maxSpeed: 55 },
    },
    { // the bellows' wind: it lifts whatever is light enough into the nest
      id: 'draught', float: true, speed: 62, guide: 'threads', color: '#9fe8ff',
      path: [[43.6, 44.6, 0.2], [46.5, 50, 3.5], [46, 60, 9.5], [38, 69, 13.5], [27, 74, 14], [17, 78, 11], [13, 83, 6], [11, 85.6, 3.2]],
      exit: { maxSpeed: 30 },
    },
  );

  t.lamps.push(
    ...storyRing(26, 42, 5.4, ['#ff6a1a', '#ffd9a0', '#ffc23a', '#8fe8ff', '#5affb0']),
    { id: 'jackpot', x: 26, y: 42, size: 1.5, shape: 'star', color: '#fff0c0', group: 'shots' },
    { id: 'shotHoard', x: 10.9, y: 42, size: 1.4, shape: 'arrow', color: '#ffc23a', rotDeg: 122, group: 'shots' },
    { id: 'shotFireL', x: 14.4, y: 50, size: 1.4, shape: 'arrow', color: '#ff6a1a', rotDeg: 106, group: 'shots' },
    { id: 'shotAnvil', x: 26, y: 52.4, size: 1.6, shape: 'arrow', color: '#fff0c0', rotDeg: 90, group: 'shots' },
    { id: 'shotFireR', x: 37.6, y: 50, size: 1.4, shape: 'arrow', color: '#ff6a1a', rotDeg: 74, group: 'shots' },
    { id: 'shotBellows', x: 41.2, y: 41.6, size: 1.4, shape: 'arrow', color: '#8fe8ff', rotDeg: 58, group: 'shots' },
    { id: 'brazL', x: 18.8, y: 51.8, size: 1.1, shape: 'circle', color: '#ff9a3a', group: 'braziers' },
    { id: 'brazR', x: 33.2, y: 51.8, size: 1.1, shape: 'circle', color: '#ff9a3a', group: 'braziers' },
    { id: 'heat1', x: 22.9, y: 54.7, size: 0.9, shape: 'circle', color: '#ff5a1a', group: 'heat' },
    { id: 'heat2', x: 29.1, y: 54.7, size: 0.9, shape: 'circle', color: '#ffc23a', group: 'heat' },
    { id: 'shotNest', x: 16.4, y: 84.2, size: 1.3, shape: 'arrow', color: '#5affb0', rotDeg: 163, group: 'shots' },
    { id: 'flight', x: 12.4, y: 81.4, size: 1, shape: 'star', color: '#ffe14a', group: 'shots' },
  );
  t.flashers.push({ id: 'flAnvil', x: 21, y: 66, z: 1.9, color: '#ffb066', group: 'mid' });
  return t;
})();

// ==== what floats, and what stands about =========================================================
/** The hammer: a head of iron on an oak shaft, driven by two wheels, over the anvil. Nothing holds it. */
const hammer = neat({
  id: 'hammer', x: 26, y: 64, z: 12.6, float: 0.5, hum: 0.04,
  light: { node: 'eye', color: '#ff9a3a', level: 0.5, reach: 22 },
  nodes: [{ id: 'frame', move: [{ bob: 0.25, sec: 4.3 }], parts: [
    { shape: 'cyl', size: [0.34, 0.34, 3.3], rot: [0, Q, 0], ...brass },
    { shape: 'box', size: [0.4, 1.5, 1], at: [1.75, 0.35, 0], round: 0.2, mirror: true, ...iron },
  ], nodes: [
    { id: 'wheel', at: [1.35, 0, 0], rot: [0, Q, 0], move: [{ spin: 0.8 }], parts: [{ shape: 'gear', size: [1.35, 0.3], teeth: 18, ...brass }] },
    { id: 'wheel2', at: [-1.35, 0, 0], rot: [0, Q, 0], move: [{ spin: 0.8 }], parts: [{ shape: 'gear', size: [1.35, 0.3], teeth: 18, ...brass }] },
    { id: 'eye', at: [0, 0.75, 0], move: [{ pulse: 0.5, sec: 1.6 }], parts: [{ shape: 'sphere', size: [0.55, 0.4, 0.55], color: '#ffb050', emissive: '#ff8a2a', glow: 2.2 }, { shape: 'torus', size: [0.68, 0.14], rot: [0, 0, 0], ...worn }] },
    { id: 'arm', rot: [-0.55, 0, 0], move: [{ swing: 0.05, sec: 3.1, axis: 'x' }], parts: [
      { shape: 'turned', outline: [[0.3, 0], [0.36, 1.2, 0.3], [0.27, 2.6, 0.5], [0.34, 4.6, 0.3], [0.3, 5]], rot: [Q, 0, 0], ...oak },
      { shape: 'box', size: [1.7, 1.75, 3], at: [0, -5, 0], round: 0.28, ...worn, relief: { emblem: 'flame', size: 1.1, at: [0, 0], cut: true, ink: '#ff7a1a' } },
      { shape: 'box', size: [1.95, 2, 0.5], at: [0, -5, 0.95], round: 0.14, mirror: false, ...brass },
      { shape: 'box', size: [1.95, 2, 0.5], at: [0, -5, -0.95], round: 0.14, ...brass },
      { shape: 'cyl', size: [0.75, 0.82, 0.22], at: [0, -5, -1.56], ...hot(1.5) },
    ] },
  ] }],
  poses: {
    lift: { sec: 0.4, bounce: 0.1, nodes: { arm: { rot: [-1.05, 0, 0] }, frame: { at: [0, 0.2, 0.8] }, eye: { glow: 2.5 } } },
    strike: { sec: 0.09, bounce: 0.15, nodes: { arm: { rot: [0.62, 0, 0] }, frame: { at: [0, 0, -6.3] }, eye: { glow: 3 } } },
    tap: { sec: 0.16, bounce: 0.3, nodes: { arm: { rot: [0.4, 0, 0] }, frame: { at: [0, 0, -4.4] } } },
  },
});

/** The bellows in the rock on the right: two boards and pleated hide between them, that breathe. */
const bellows = neat({
  id: 'bellows', to: 'draught', x: 47, y: 55.6, z: 4, turnDeg: -30, float: 0, hum: 0,
  nodes: [
    { id: 'low', parts: [{ shape: 'plate', points: [[-0.7, -4], [0.7, -4], [2.7, -0.6], [2.7, 1.6], [1.4, 3], [-1.4, 3], [-2.7, 1.6], [-2.7, -0.6]], size: 0.4, round: 0.12, at: [0, 0, -1.7], ...oak }, { shape: 'turned', outline: [[0.3, 0], [0.42, 0.4], [0.62, 1.6, 0.2], [0.8, 2.4]], at: [0, -5.8, -1], rot: [-Q, 0, 0], ...brass }] },
    { id: 'pleats', move: [{ swell: 0.03, sec: 3.4 }], parts: range(4, (i) => ({ shape: 'plate', points: [[-0.6, -3.7], [0.6, -3.7], [2.5, -0.5], [2.5, 1.5], [1.3, 2.8], [-1.3, 2.8], [-2.5, 1.5], [-2.5, -0.5]].map(([x, y]) => [x * (i % 2 ? 0.93 : 1.02), y * (i % 2 ? 0.95 : 1.02)]), size: 0.62, round: 0.28, at: [0, 0, -1.3 + i * 0.6], ...hide })) },
    { id: 'top', at: [0, -3.6, 1.1], rot: [0.12, 0, 0], move: [{ swing: 0.04, sec: 3.4, axis: 'x' }], parts: [{ shape: 'plate', points: [[-0.7, -0.4], [0.7, -0.4], [2.7, 3], [2.7, 5.2], [1.4, 6.6], [-1.4, 6.6], [-2.7, 5.2], [-2.7, 3]], size: 0.4, round: 0.12, ...oak, relief: { emblem: 'flame', size: 2, at: [0, 3.6], ink: '#ffb45a' } }, { shape: 'horn', size: [0.26, 0.24, 0.3], points: [[0, 6, 0.4], [0, 7.4, 0.8], [0, 8.6, 0.7]], ...brass }, { shape: 'screw', size: 0.28, at: [2.1, 4.2, 0.4], mirror: true }] },
  ],
  poses: { squeeze: { sec: 0.18, bounce: 0.25, nodes: { top: { at: [0, -3.6, -0.2], rot: [-0.04, 0, 0] }, pleats: { scale: 0.86, at: [0, 0, -0.5] } } } },
});

/** The young dragon: it sits over the nest, and flies with the ball in its claws. */
const wyrm = (() => {
  const wing = (s) => ({ id: s > 0 ? 'wingR' : 'wingL', at: [0.55 * s, 0.1, 0.45], rot: [0, -0.35 * s, 0], move: [{ swing: 0.5, sec: 0.62, axis: 'y', phase: s > 0 ? 0 : 0.5 }], parts: [
    { shape: 'horn', size: [0.2, 0.16, 0.05], points: [[0, 0, 0], [1.9 * s, -0.9, 0.5], [4.3 * s, 0.3, 0.2]], ...scale },
    ...[[3, 2.2], [1.9, 2.5]].map(([x, y]) => ({ shape: 'horn', size: [0.1, 0.03], points: [[1.9 * s, -0.9, 0.5], [x * s, y, 0]], ...scale })),
    { shape: 'plate', size: 0.07, round: 0, points: (s > 0 ? [[0, 0], [1.9, -0.85], [4.2, 0.3], [3.4, 1.1], [3, 2.1], [2.4, 1.6], [1.9, 2.4], [1, 1.5], [0.1, 1.4]] : [[-0.1, 1.4], [-1, 1.5], [-1.9, 2.4], [-2.4, 1.6], [-3, 2.1], [-3.4, 1.1], [-4.2, 0.3], [-1.9, -0.85], [0, 0]]), at: [0, 0, 0.18], color: '#ffb45a', fade: '#c2481c', finish: 'leather', grain: 0.35, roughness: 0.5 },
  ] });
  return neat({
    id: 'wyrm', x: 5.4, y: 92.6, z: 8.4, scale: 1.15, carries: 'claws', to: 'claws', grip: 'grip', hum: 0,
    nodes: [{ id: 'body', move: [{ hold: [0, 0.1, -1.95], turn: 1 }, { bob: 0.3, sec: 2.4 }], parts: [
      { shape: 'sphere', size: [0.95, 1.5, 0.95], ...scale }, { shape: 'sphere', size: [0.72, 1.2, 0.7], at: [0, -0.15, -0.4], color: '#ffd9a0', roughness: 0.45 },
      ...range(4, (i) => ({ shape: 'cone', size: [0.2, 0.55], at: [0, -0.8 + i * 0.55, 1.02 - 0.09 * Math.abs(i - 1.2)], ...gold })),
      { shape: 'horn', size: [0.5, 0.42, 0.4], points: [[0, -1, 0.35], [0, -1.7, 0.95], [0, -2, 1.5]], ...scale },
    ], nodes: [
      wing(1), wing(-1),
      { id: 'head', at: [0, -2.1, 1.75], move: [{ look: 'ball', most: 0.7, sec: 0.4 }], parts: [
        { shape: 'sphere', size: [0.78, 0.8, 0.68], ...scale }, { shape: 'sphere', size: [0.5, 0.62, 0.38], at: [0, -0.72, -0.16], ...scale },
        { shape: 'sphere', size: [0.24, 0.12, 0.27], at: [0.36, -0.6, 0.26], color: '#fff6e0', emissive: '#fff0c0', glow: 0.5, mirror: true }, { shape: 'sphere', size: [0.13, 0.08, 0.17], at: [0.37, -0.7, 0.24], color: '#120a08', roughness: 0.2, mirror: true },
        { shape: 'horn', size: [0.17, 0.12, 0.03], points: [[0.38, 0.25, 0.5], [0.6, 0.75, 0.95], [0.55, 1.15, 1.4]], mirror: true, ...gold },
        { shape: 'sphere', size: [0.07, 0.06, 0.06], at: [0.17, -1.3, 0], color: '#3a1208', mirror: true },
      ] },
      { id: 'tail', at: [0, 1.3, -0.1], links: 6, step: [0, 0.75, 0], shrink: 0.86, rot: [0.12, 0, 0], move: [{ swing: 0.2, sec: 1.5, lag: 0.12, axis: 'z' }], parts: [{ shape: 'sphere', size: [0.48, 0.62, 0.45], ...scale }, { shape: 'cone', size: [0.14, 0.4], at: [0, 0, 0.5], ...gold }] },
      { id: 'legR', at: [0.6, 0.2, -0.7], rot: [0, 0.15, 0], parts: [{ shape: 'horn', size: [0.32, 0.22, 0.2], points: [[0, 0, 0], [0.45, 0.1, -0.7], [0.5, -0.1, -1.2]], ...scale }, ...[-0.4, 0, 0.4].map((y) => ({ shape: 'horn', size: [0.13, 0.1, 0.02], points: [[0.5, -0.1, -1.2], [0.55, y - 0.1, -1.7], [0.2, y - 0.1, -2.2]], ...gold }))] },
      { id: 'legL', at: [-0.6, 0.2, -0.7], rot: [0, -0.15, 0], parts: [{ shape: 'horn', size: [0.32, 0.22, 0.2], points: [[0, 0, 0], [-0.45, 0.1, -0.7], [-0.5, -0.1, -1.2]], ...scale }, ...[-0.4, 0, 0.4].map((y) => ({ shape: 'horn', size: [0.13, 0.1, 0.02], points: [[-0.5, -0.1, -1.2], [-0.55, y - 0.1, -1.7], [-0.2, y - 0.1, -2.2]], ...gold }))] },
    ] }],
    poses: { grip: { sec: 0.3, bounce: 0.3, speed: 1.6, nodes: { legR: { rot: [0, -0.12, 0] }, legL: { rot: [0, 0.12, 0] } } } },
  });
})();

/** An anvil in the rock behind the saucer, under the hammer. */
const anvil = { id: 'block', x: 26, y: 67.4, base: [
  { shape: 'box', size: [4.4, 2.8, 0.8], at: [0, 0, 1.9], round: 0.2, ...iron }, { shape: 'turned', outline: [[1.5, 0, 0.1], [0.95, 0.6, 0.5], [1.1, 1.2, 0.3]], at: [0, 0, 2.2], ...iron },
  { shape: 'box', size: [5.4, 2, 1], at: [-0.2, 0, 3.8], round: 0.16, ...worn, relief: { text: "DRAGON'S", size: 0.62, at: [0, 0], cut: true, ink: '#ff8a2a' } },
  { shape: 'horn', size: [0.9, 0.62, 0.12], points: [[2.3, 0, 3.85], [3.6, 0, 3.95], [4.9, 0, 4.2]], ...worn }, { shape: 'screw', size: 0.24, at: [1.75, -1, 2.3], mirror: true },
] };

/** The hoard: coins, a chest, a goblet and a few stones on a ledge of rock. */
const hoard = (() => {
  let a = 7;
  const rand = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  return neat({ id: 'treasure', x: 3.6, y: 61.4, base: [
    { shape: 'rock', size: [7.4, 9.5, 2], at: [-0.4, 0, 0.3], seed: 3, ...rock }, { shape: 'rock', size: [4, 5, 1.8], at: [-1, 0, 1.1], seed: 8, ...gold, rough: 0.12, finish: 'hammered', roughness: 0.4 },
    ...range(46, (i) => { const [d, w] = [Math.sqrt(rand()) * 2.7, rand() * 6.3]; return { shape: 'cyl', size: [0.52, 0.52, 0.13], round: 0.04, at: [d * Math.cos(w) - 0.7, d * 1.25 * Math.sin(w), 2.25 - d * 0.34 + 0.02 * (i % 5)], rot: [rand() * 0.9 - 0.45, rand() * 0.9 - 0.45, 0], ...gold }; }),
    { shape: 'box', size: [2.5, 1.6, 1.3], at: [-1, 2.6, 2.3], rot: [0.1, 0, 0.3], round: 0.12, ...oak }, { shape: 'cyl', size: [0.8, 0.8, 2.5], at: [-1.05, 2.8, 3], rot: [0, Q, 0.3], ...oak }, { shape: 'box', size: [0.5, 1.75, 1.5], at: [-1, 2.55, 2.35], rot: [0.1, 0, 0.3], round: 0.1, ...brass },
    { shape: 'turned', outline: [[0.55, 0], [0.5, 0.12, 0.05], [0.13, 0.3, 0.1], [0.13, 0.9, 0.1], [0.55, 1.3, 0.3], [0.62, 2]], at: [0.8, -1.4, 1.7], rot: [0.2, 0.25, 0], ...gold },
    ...[['#ff4a5a', 0.3, 0.9], ['#5affc8', -1.6, -1.5], ['#6aa8ff', 0.4, -2.7]].map(([color, x, y], i) => ({ shape: 'rock', size: [0.9, 0.9, 0.9], at: [x, y, 2.1 - i * 0.12], seed: 20 + i, color, roughness: 0.1, emissive: color, glow: 0.45 })),
  ] });
})();

/** The egg, in a nest of bent iron on the wall behind the saucer. */
const egg = neat({ id: 'egg', x: 7, y: 90, z: 3, base: [
  ...range(5, (i) => ({ shape: 'torus', size: [1.75 + 0.16 * (i % 3), 0.17], at: [0, 0, 0.35 + i * 0.24], rot: [Q + 0.16 * Math.sin(i * 2.1), 0.14 * Math.cos(i * 1.7), 0], ...(i % 2 ? worn : iron) })),
  { shape: 'cyl', size: [0.3, 0.4, 3.2], at: [1.3, 0.9, -1.4], ...iron },
], parts: [
  { shape: 'turned', outline: [[0, 0], [0.85, 0.2, 0.4], [1.3, 1.2, 0.8], [1.12, 2.2, 0.8], [0.6, 3, 0.4], [0, 3.25]], at: [0, 0, 0.5], color: '#4be0ae', fade: '#0f6b56', roughness: 0.25, finish: 'plastic', emissive: '#1affa0', glow: 0.14 },
  ...range(9, (i) => ({ shape: 'sphere', size: [0.2, 0.2, 0.2], at: [(1.22 - 0.1 * (i % 3)) * Math.cos(i * 0.7), (1.22 - 0.1 * (i % 3)) * Math.sin(i * 0.7), 1.5 + 0.62 * (i % 3)], ...gold })),
] });

/** Loose rock, crystals and chains where no ball rolls. */
const slab = (id, points, thick, stones = [], x = 0, y = 0) => ({ id, x, y, base: [{ shape: 'plate', points: points.map(([a, b]) => [a - x, b - y]), size: thick, round: 0.22, ...rock }, ...stones.map(([a, b, r], i) => ({ shape: 'rock', size: [r * 1.7, r * 1.5, r * 1.1], at: [a - x, b - y, thick - 0.1], seed: 50 + i + Math.round(a), ...rock }))] });
const crystal = (x, y, z, h, lean, color = '#5affc8') => ({ shape: 'turned', outline: [[0.42, 0], [0.5, h * 0.7], [0, h]], at: [x, y, z], rot: [lean, lean * 0.7, 0], round: 0, color, roughness: 0.12, emissive: color, glow: 0.7 });
const cave = (x, y, s) => neat({ id: 'cave' + Math.round(x), x, y, z: -0.5, base: [
  { shape: 'rock', size: [6.6, 5.4, 4.4], at: [0, 0, 0.6], seed: 31 + s, ...rock }, { shape: 'rock', size: [4.2, 3.6, 6.4], at: [-1.4 * s, 1.2, 1], seed: 12 + s, ...rock }, { shape: 'rock', size: [2, 2, 5.6], at: [1.6 * s, 0.6, 2.4], seed: 77 + s, ...rock },
  crystal(0.7 * s, -1.7, 2.4, 3, 0.35), crystal(1.7 * s, -1.6, 1.8, 2, 0.6), crystal(-0.3 * s, -2, 1.9, 1.8, 0.7, '#8fe8ff'),
] });
const basket = (id, x, y) => neat({ id, x, y, base: [{ shape: 'torus', size: [1.9, 0.16], at: [0, 0, 2.5], rot: [Q, 0, 0], ...brass }, ...range(8, (i) => ({ shape: 'rod', points: [[1.75 * Math.cos(i * 0.785 + 0.4), 1.75 * Math.sin(i * 0.785 + 0.4), 0], [2.05 * Math.cos(i * 0.785 + 0.4), 2.05 * Math.sin(i * 0.785 + 0.4), 1.3], [1.9 * Math.cos(i * 0.785 + 0.4), 1.9 * Math.sin(i * 0.785 + 0.4), 2.5]], size: 0.11, ...iron }))] });
const toys = [
  slab('ledge', [[17, 64.7], [25, 72], [34.5, 66.8], [34.8, 64.6], [34.8, 62.6], [28, 62.5], [24, 62.5], [17, 62.6]], 1.7, [[31.4, 66.6, 1.4], [33, 65.8, 0.9], [23.2, 69.4, 0.9]]),
  slab('lair', [[0.4, 53.4], [6.6, 56.4], [9, 56.8], [9, 62], [0.4, 74.6]], 1.3, [[2, 69.6, 2], [5, 65.8, 1.3], [1.4, 72.6, 1.2], [7.6, 58, 1]]), slab('spur2', [[0.4, 42.9], [3.4, 45.8], [0.4, 50.4]], 1.6, [[1.3, 46.4, 1]]),
  slab('shelf', [[51.6, 42], [48.2, 46.3], [42.5, 49.9], [43.1, 56], [42.4, 67.7], [51.6, 74.4]], 1.5, [[50.4, 45.4, 1.2], [44.2, 64.6, 1.1], [50.6, 50, 0.9], [44, 67.4, 0.9]]),
  neat({ id: 'spur', x: 46, y: 66, base: [{ shape: 'rock', size: [6, 5, 3.4], at: [1.6, 1.4, 1.2], seed: 41, ...rock }, { shape: 'rock', size: [3.2, 3, 4.6], at: [3.6, 3.4, 1.2], seed: 6, ...rock }, crystal(-0.8, 0.2, 1.8, 2.6, 0.3), crystal(0.2, -0.8, 1.6, 1.9, 0.55, '#8fe8ff'), crystal(-1.6, 1, 1.5, 1.6, 0.2)] }),
  anvil, hoard, egg, basket('basketL', 18.9, 59.6), basket('basketR', 33.1, 60), cave(4.4, 103.6, 1), cave(51.6, 103.6, -1),
];
Object.assign(table, { toys, contraptions: [dragon({ color: '#23a07c', fade: '#0b3b36', glow: '#5affc8', eyes: '#ffd23a', x: -26, scale: 1.55, fire: { r: 0.7, tall: 13, kind: 'jet', color: '#5affc8' }, narrow: { x: 28, y: 104, z: 61, scale: 0.72, turnDeg: 90 } }), hammer, bellows, wyrm] });

// ==== the plugin =================================================================================
const forge = `// The forge: fires heat the ball, the hammer strikes when it glows. Braziers want a glowing ball, the wind a light one, and the
// hoard gives way to a heavy one. Who steals gold three times gets the dragon's breath, which makes every ball glow at once.
const GRUMBLES = ['WHO TOUCHED MY GOLD?', 'THAT COIN HAD A NAME', 'I COUNTED THEM, YOU KNOW'];
const LIGHT = 0.5; // of steel: what the bellows can lift
export default {
  id: 'forge',
  name: 'The Forge',
  kind: 'feature',
  description: 'The ball glows after two fires, and the hammer forges it. The dragon guards its gold, and its young one takes the ball for a flight.',
  setup(api) {
    const ph = api.physics;
    const own = () => api.own(() => ({ theft: 0, pumped: 0, braziers: [], flight: true, glow: true }));
    const ride = (id) => ph.rides.find((r) => r.def.id === id);
    const say = (text, ms = 1700, pri = 3) => api.hud.message(text, ms, pri);
    const glowing = (b) => b.burn > 0 || b.heat > 0.99;
    let launched = -99;
    let clean = false; // nothing touched since the plunge
    api.fx.smoke({ amount: 0 }); // get it ready, so that the first cloud does not halt the game

    const lamps = () => {
      const o = own();
      const heat = Math.max(0, ...api.ball.all().map((b) => (glowing(b) ? 1 : b.heat || 0)));
      api.lamps.set('heat1', heat > 0.3);
      api.lamps.set('heat2', heat > 0.94);
      for (const id of ['brazL', 'brazR']) api.lamps.set(id, o.braziers.includes(id));
      api.lamps.set('flight', o.flight);
    };
    /** From now on the ball glows, until the hammer has made something of it: that lights the anvil. */
    const kindle = (b) => {
      if (api.game.story || own().glow) return;
      own().glow = true;
      api.emit('glow', { ball: b, x: b.x, y: b.y });
    };
    /** A chapter is over: one that was finished leaves the ball warm, so that a single fire is enough. */
    const cool = (heat) => { for (const b of api.ball.all()) { b.heat = heat; b.burn = 0; } lamps(); };

    api.audio.define('anvil', (a, p) => {
      const k = p.n || 0; // 0 a cold ring, 1 the great blow
      for (const [f, gain, dur] of [[523, 0.2, 1.5], [1408, 0.13, 1.1], [2210, 0.08, 0.7], [3340, 0.05, 0.4]]) a.tone({ f: f * (1 - 0.12 * k), dur: dur * (0.6 + k * 0.7), gain: gain * (0.45 + 0.55 * k), type: 'sine' });
      a.noise({ dur: 0.03, gain: 0.5, type: 'highpass', f: 3000, q: 0.7 });
      if (!k) return;
      a.tone({ f: 88, f2: 34, dur: 0.7, gain: 0.45, type: 'sine' });
      a.noise({ dur: 1.1, gain: 0.35, type: 'lowpass', f: 160, q: 0.8 });
    });
    api.audio.define('bellows', (a) => {
      a.noise({ dur: 0.75, gain: 0.32, type: 'bandpass', f: 320, f2: 900, q: 0.8, a: 0.16 });
      a.noise({ dur: 0.9, gain: 0.16, type: 'bandpass', f: 700, f2: 240, q: 0.9, a: 0.2, t: 0.8 });
    });
    api.audio.define('growl', (a, p) => {
      const k = p.n || 0;
      for (const f of [58, 61.5, 87]) a.tone({ f: f * (1 + 0.15 * k), f2: f * 0.7, dur: 0.9 + k * 0.7, gain: 0.13, type: 'sawtooth', a: 0.12 });
      a.noise({ dur: 0.9 + k, gain: 0.22 + 0.25 * k, type: 'lowpass', f: 260 + 900 * k, q: 1, a: 0.15 });
    });
    api.audio.define('chirp', (a) => { for (const i of [0, 1, 2]) a.tone({ f: 900 + 260 * i, f2: 1500 + 200 * i, dur: 0.11, gain: 0.12, type: 'triangle', t: i * 0.13 }); });
    api.audio.define('wings', (a) => { for (const i of [0, 1, 2, 3]) a.noise({ dur: 0.2, gain: 0.26, type: 'bandpass', f: 420, f2: 160, q: 0.8, t: i * 0.3, a: 0.05 }); });

    api.on('score:before', (e) => { if (e.source !== 'bonus' && api.ball.all().some((b) => b.of === 'gold')) e.points *= 2; }); // gold pays double

    // ---- the fires
    api.on('fire', (e) => {
      if (e.phase === 'touch') {
        api.score.add(500, 'fire', { x: e.x, y: e.y });
        clean = false;
      }
      if (e.phase === 'light' && e.ball) {
        kindle(e.ball);
      }
      api.after(0.05, lamps);
    });

    // ---- the anvil: the hammer falls at once, and the story makes the new metal of it
    api.on('kicker', (e) => {
      if (e.id !== 'anvil' || api.state.tilted) return;
      clean = false;
      const b = e.ball || {};
      const was = api.game.story;
      api.after(0.02, () => {
        const works = glowing(b) || (api.game.story && !was);
        if (api.game.story) own().glow = false;
        api.part('hammer').on({ pose: works ? 'lift' : 'tap', sec: works ? 0.5 : 0.35 });
        api.after(works ? 0.5 : 0.18, () => {
          api.audio.play('anvil', { n: works ? 1 : 0 });
          api.fx.burst(26, 59.6, { color: works ? '#ffc060' : '#c8d4e8', count: works ? 70 : 8, speed: works ? 120 : 50, up: works ? 110 : 40 });
          if (!works) {
            api.score.add(500, 'anvil', { x: 26, y: 61 });
            if (!api.game.story) say('COLD IRON ONLY RINGS  FIRES FIRST', 1500, 2);
            return;
          }
          api.part('hammer').on({ pose: 'strike', sec: 0.45 });
          api.quake(0.9, 0.9);
          api.room({ color: '#ffb060', level: 1.6 }, 0.8);
          api.lights.flash('flAnvil', 0.6);
          api.fx.smoke({ at: [26, 60], amount: 0.2, color: '#e8f0ea', sec: 0.3 });
          api.score.add(5000, 'forge', { x: 26, y: 61 });
        });
      });
    });

    // ---- the dragon and its gold
    const breath = () => {
      api.part('dragon').on({ pose: 'angry', sec: 4 });
      api.audio.play('growl', { n: 1 });
      api.room({ color: '#35d6a4', level: 0.7 }, 4);
      say("DRAGON'S BREATH  EVERYTHING GLOWS", 2200, 4);
      api.after(0.9, () => {
        for (const id of ['fireL', 'fireR']) api.part(id).on();
        for (const b of api.ball.all()) if (!b.held && !b.ride && b.x < 52) { b.heat = 1; b.burn = 16; kindle(b); }
        api.fx.smoke({ at: 'all', amount: 0.5, color: '#c8f0e0', sec: 1 });
        lamps();
      });
    };
    api.on('vari', (e) => {
      if (api.state.tilted) return;
      const o = own();
      o.theft++;
      clean = false;
      api.fx.burst(6, 52, { color: '#ffc23a', count: 6 + (e.notch || 1) * 6, speed: 60, up: 60 + 12 * (e.notch || 1) });
      if (o.theft % 3 === 0) return breath();
      api.part('dragon').on({ pose: 'open', sec: 2 });
      api.audio.play('growl', { n: 0 });
      if (!api.game.story) say(GRUMBLES[o.theft % GRUMBLES.length], 1700, 2);
    });
    api.on('vari:full', () => {
      api.score.add(15000, 'hoard', { x: 7, y: 50 });
      api.quake(0.5, 0.6);
      say('THE HOARD SPILLS OVER');
    });

    // ---- bellows and braziers
    api.on('standup', (e) => {
      const b = e.ball || { matter: {} };
      clean = false;
      if (e.id === 'pedal') {
        api.part('bellows').on({ pose: 'squeeze', sec: 0.7 });
        api.audio.play('bellows');
        api.fx.smoke({ at: [44, 47], dir: 3.9, speed: 90, r: 1.4, z: 1, amount: 0.4, color: '#e8f0ea', sec: 0.7 });
        if (!glowing(b)) b.heat = Math.min(0.9, (b.heat || 0) + 0.45);
        api.score.add(1000, 'bellows', { x: e.x, y: e.y });
        lamps();
        const strong = ++own().pumped % 3 === 0; // the third blow lifts anything
        if (strong && !api.game.story) say('A MIGHTY WIND');
        if (strong || b.matter.density < LIGHT) api.after(0.02, () => { if (b.alive && !b.ride && !b.held) ph.enterRide(b, ride('draught'), 0, 62); }); // otherwise the wind takes only what is light
        return;
      }
      const o = own();
      if (!glowing(b) && b.of !== 'molten' && b.of !== 'star') {
        api.fx.smoke({ at: [e.x, e.y], amount: 0.2, color: '#9fb0c8', sec: 0.3 });
        return;
      }
      if (o.braziers.includes(e.id)) return;
      o.braziers.push(e.id);
      api.part(e.id === 'brazL' ? 'coalL' : 'coalR').on();
      api.score.add(4000, 'brazier', { x: e.x, y: e.y });
      if (o.braziers.length > 1) {
        api.score.add(10000, 'braziers', { x: 26, y: 50 });
        o.flight = true;
        say('BOTH BRAZIERS LIT  FLIGHT READY');
        api.audio.play('chirp');
        api.after(6, () => {
          o.braziers.length = 0;
          for (const id of ['coalL', 'coalR']) api.part(id).off();
          lamps();
        });
      }
      lamps();
    });

    // ---- the nest and the flight
    api.on('kicker', (e) => {
      if (e.id !== 'nest' || api.state.tilted) return;
      const o = own();
      if (clean && api.game.t - launched < 9) {
        api.score.add(20000, 'skillshot', { x: e.x, y: e.y });
        say('SKILL SHOT  INTO THE NEST', 1800, 4);
      }
      clean = false;
      if (!o.flight) { api.score.add(3000, 'nest', { x: e.x, y: e.y }); return; }
      api.audio.play('chirp');
      say('HOLD A FLIPPER', 1500, 3);
      api.after(1.5, () => say('IT DROPS THERE', 1500, 3));
    });
    api.on('eject', (e) => {
      const o = own();
      if (e.id !== 'nest' || !o.flight || api.state.tilted) return;
      o.flight = false;
      lamps();
      if (e.ball) ph.enterRide(e.ball, ride('claws'), 0, 150);
      api.audio.play('wings');
    });
    api.on('ramp', (e) => {
      if (e.phase !== 'exit' || !e.ball) return;
      if (e.id === 'draught') { api.score.add(12000, 'draught', { x: 12, y: 84 }); return; }
      if (e.id !== 'claws') return;
      const held = ph.flippers.find((f) => f.pressed);
      const side = held ? -held.def.dir : Math.random() < 0.5 ? -1 : 1;
      e.ball.vx = side * 62;
      e.ball.vy = -40;
      api.score.add(15000, 'flight', { x: e.x, y: e.y });
      api.audio.play('wings');
    });

    // ---- what goes on by itself
    api.on('chapter', (e) => { if (e.phase !== 'start') cool(e.phase === 'complete' ? 0.55 : 0); });
    api.on('bumper', () => { clean = false; });
    api.on('plunger', (e) => { if (e.phase === 'fire') { launched = api.game.t; clean = true; } });
    api.on('ball:ready', (e) => {
      if (!e.relaunch) own().flight = true;
      api.after(0.1, () => {
        for (const id of own().braziers) api.part(id === 'brazL' ? 'coalL' : 'coalR').on();
        lamps();
      });
    });
    let next = 0;
    api.onFrame(({ t }) => {
      if (own().glow && !api.game.story && api.state.mode === 'play') for (const b of api.ball.all()) b.heat = 1;
      // a big star does not fit into the lanes along the sides: it rolls back to the middle, instead of lying down on their rails
      for (const b of api.ball.all()) if (b.r > 1.6 && !b.held && !b.ride && b.y > 31 && b.y < 47 && Math.abs(b.x - 26) > 18 && b.x < 52 && Math.hypot(b.vx, b.vy) < 9) { b.vx = b.x < 26 ? 48 : -48; b.vy = 50; }
      if (t > next) { next = t + 0.5; lamps(); }
    });
  },
};
`;

// ==== the machine ================================================================================
const shape = (of, size, sec = 1) => ({ ball: { of, ...(size ? { size } : {}) }, sec });
export default {
  manifest: {
    format: 1, id: 'dragons-anvil', name: "Dragon's Anvil", version: '1.0.0', order: 120, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A forge deep in a mountain, where the ball is the work piece. Heat it in the fires, let the floating hammer beat it into molten iron, gold and glass, and forge a star at last. Mind the dragon: it counts its coins.',
    plugins: ['plugins/forge.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.8, matter: { gold: { density: 2.6 }, star: { density: 2.2, weight: 1, bounce: 0.6 } }, flipper: { upSpeed: 41, upAccel: 4500 }, bumper: { kick: 190 }, sling: { kick: 205 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'flame',
    palette: { bg1: '#1a2030', bg2: '#0a0d16', line: '#ffb45a', accent: EMBER, accent2: JADE, text: '#ffeed2', ui: '#ffb45a' },
    playfield: { art: 'art/playfield.svg', font: 'Copperplate, "Copperplate Gothic Light", Georgia, serif', glow: 0 },
    finishes: { wall: 'crater', cabinet: 'hammered', bumperCap: 'hammered' },
    materials: MAT({
      wall: { color: '#4a526b', roughness: 0.94 }, rail: { color: '#b9835a', roughness: 0.26, metalness: 1 }, plastic: { color: '#2a3040', roughness: 0.4 }, rubber: { color: '#15161c', roughness: 0.85 },
      post: { color: '#c9853c', roughness: 0.4 }, bumperBody: { color: '#2b303e', roughness: 0.4, metalness: 0.8 }, bumperCap: { color: '#a8502a', roughness: 0.35, metalness: 0.5, emissive: '#ff6a1a' }, bumperRing: { color: '#e0a85a' },
      flipper: { color: '#262b39', roughness: 0.35 }, flipperRubber: { color: EMBER }, sling: { color: '#b8441a', roughness: 0.6 }, target: { color: '#e0902e', roughness: 0.4, emissive: '#ff7a1a' },
      cabinet: { color: '#232836', roughness: 0.6, metalness: 0.4 }, moltenBall: { color: '#ffd27a' }, glassBall: { color: '#7df0ff' },
    }),
    lighting: {
      background: ['#06080f', '#1c1410'], exposure: 1.14, env: 0.58,
      ambient: { color: '#cfd8ff', intensity: 0.42 }, key: { color: '#fff0dc', intensity: 1.35, pos: [-24, 92, 30] },
      lights: [{ color: '#ff7a2a', intensity: 70, pos: [26, 62, 15], distance: 55 }, { color: '#5a8cff', intensity: 45, pos: [26, 24, 16], distance: 55 }, { color: JADE, intensity: 50, pos: [14, 92, 15], distance: 45 }],
      bloom: { strength: 0.4, radius: 0.55, threshold: 1.1 },
    },
    room: { kind: 'forge', level: 0.6, haze: 0.3, accent: '#c4481a' },
    backbox: { title: "DRAGON'S ANVIL", art: 'art/backglass.svg', bg: '#0a0d16', fg: '#ffb45a', font: 'Copperplate, "Copperplate Gothic Light", Georgia, serif', frame: '#3b4150', display: { type: 'dmd', color: '#ff9a3a' } },
    sound: { style: 'em', root: 45, scale: 'minor', bright: 0.8, reverb: 0.4, bumperPitch: 0.5, music: {
      bpm: 88, beats: 4, echo: 0.75,
      band: { lead: 'horn', second: ['strings', 0.7], arp: ['harp', 0.55], pad: ['strings', 0.55], bass: 'contrabass', drums: 'hands' },
      parts: {
        coals: { // waiting: the bellows breathe, a hammer far away
          chords: 'i | i | VI | v', pad: 'o - - -', bass: '1 - - - - - 5 -', drums: { surf: 'x . . . . . . .', snare: '. . . . o . . .' },
        },
        shift: { // the hammers in rhythm: long, short short, long
          chords: 'i | i | VI | VII | i | i | iv | v',
          lead: `1 - . 1 3 - 2 . | 1 - 5, - . . . . | 6, - . 1 3 - 4 . | 2 - - - . . . . | 5 - . 5 4 - 3 . | 1 - 3 - . . 2 1 | 4 - . 3 1 - 6, . | 7, - - . . . . .`,
          bass: '1 . 1 1 . 1 5 .', drums: { kick: 'x . . x . . x .', snare: 'X . x x . . X .', low: 'x . . . o . . .' },
        },
        gold: {
          chords: 'VI | VII | i | i | VI | VII | V | V',
          lead: `6 - - 5 3 - 1 . | 7 - - 6 4 - 2 . | 1' - - 7 5 - 3 . | 5 - - - . . . . | 6 - 1' - 3' - 1' . | 2' - 7 - 4 - 2 . | 5 - - #7 2' - #7 . | 5 - - . . . . .`,
          second: '1 - - - 3 - - - | 2 - - - 4 - - - | 3 - - - 5 - - - | 1 - - - - - - -', arp: '1 3 5 8 5 3 5 3', bass: '1 . . 5 . . 1 .', drums: { kick: 'x . . . x . . .', snare: '. . x . . . x .', shake: 'o . o . o . o .' },
        },
        heat: { // a chapter: the hammers close in
          chords: 'i | i | bII | i | iv | iv | v | V',
          lead: `1 . 1 . 3 2 1 . | 5 . 5 . 4 3 1 . | b2 . b2 . 4 3 b2 . | 1 - - - . . . . | 4 . 4 . 6 5 4 . | 1' . 7 . 6 5 4 . | 5 . 5 . 7 6 5 . | #7 - - - 5 - . .`,
          bass: '1 1 . 1 1 . 5 .', pad: 'x . . x . . x .', drums: { kick: 'X . x . X . x .', snare: 'x . x X . x X .', low: 'x o o x o o x o', shake: 'x x x x x x x x' },
        },
        starfire: {
          chords: 'i | VI | III | VII | i | VI | iv | V',
          lead: `1' - 5 . 1' - 2' . | 3' - 1' . 6 - 5 . | 5 - 3 . 5 - 7 . | 2' - 7 . 4 - . . | 1' - 5 . 1' - 3' . | 5' - 3' . 1' - 6 . | 4' - 1' . 6 - 4 . | 5 - #7 - 2' - #7 -`,
          second: '1 - - - - - - - | 6 - - - - - - - | 5 - - - - - - - | 4 - - - 2 - - -', arp: '1 5 8 5 3 5 8 5', bass: '1 . 1 1 5 . 1 1', pad: 'x . . x . . x .',
          drums: { kick: 'X . x . X . x x', snare: 'x . X . x . X X', low: 'x x . x x . x x', shake: 'x x x x x x x x' }, band: { second: ['choir', 0.7], pad: ['strings', 0.6] },
        },
        embers: { chords: 'VI | VII | i | i', lead: '6 - 5 - 3 - 1 - | 7 - 6 - 4 - 2 - | 1 - - - 5, - - - | 1 - - - - - . .', pad: 'o - - -', bass: '1 - - - 5 - - -', drums: { surf: 'x . . . . . . .' } },
      },
      fill: { snare: 'x . x x X . X X', low: 'x . . x . . X X' },
      play: { wait: 'coals', play: 'shift gold shift shift gold', chapter: 'heat', multi: 'starfire', over: 'embers' },
    } },
  },
  rules: {
    howTo: ['Two fires make the ball glow.', 'Glowing? Shoot it onto the anvil.', 'Every new metal has its own shot.', 'Forge all five, then forge a star.'],
    game: { balls: 3, extraBalls: 1, replay: 1200000, skill: { top1: 5000, top2: 15000, top3: 10000 } },
    shots: {
      glow: { on: 'glow', name: 'GLOWING' },
      anvil: { on: 'kicker', id: 'anvil', lamp: 'shotAnvil', name: 'THE ANVIL' },
      fireL: { on: 'fire', id: 'fireL', phase: 'touch', lamp: 'shotFireL', name: 'LEFT FIRE' },
      fireR: { on: 'fire', id: 'fireR', phase: 'touch', lamp: 'shotFireR', name: 'RIGHT FIRE' },
      hoard: { on: 'vari', id: 'hoard', lamp: 'shotHoard', name: 'THE HOARD' },
      bellows: { on: 'standup', id: 'pedal', lamp: 'shotBellows', name: 'BELLOWS' },
      brazL: { on: 'standup', id: 'brazL', lamp: 'brazL', name: 'BRAZIER' },
      brazR: { on: 'standup', id: 'brazR', lamp: 'brazR', name: 'BRAZIER' },
      nest: { on: 'kicker', id: 'nest', lamp: 'shotNest', name: 'THE NEST' },
      wind: { on: 'ramp', id: 'draught', phase: 'exit', lamp: 'shotBellows', name: 'ON THE WIND' },
      bumper: { on: 'bumper', name: 'KETTLES' },
    },
    story: {
      name: 'Five Metals',
      description: 'Two passes through the fires make the ball glow. On the anvil the hammer forges it into the next metal, and every metal has a shot of its own. After all five a star is forged.',
      start: 'anvil',
      qualify: { shot: 'glow', count: 1, say: 'IT GLOWS  TO THE ANVIL' },
      chapters: [
        { id: 'light', name: 'LIGHT THE FORGE', lamp: 'ch1', image: 'art/chapters/light.svg', intro: ['A MOLTEN BALL', 'LIGHT THE BRAZIERS'], time: 50, shotScore: 5000, award: 45000,
          goals: [{ shot: ['brazL', 'brazR'], count: 3, say: 'LIGHT THE BRAZIERS' }],
          onStart: [shape('molten'), { gi: 0.8, color: '#ffa468' }], onEnd: [{ gi: 1 }] },
        { id: 'bellows', name: 'BELLOWS', lamp: 'ch2', image: 'art/chapters/bellows.svg', intro: ['THE MOUNTAIN BREATHES', 'PUMP THE BELLOWS'], time: 60, shotScore: 5000, award: 50000,
          goals: [{ shot: 'bellows', count: 2, say: 'PUMP THE BELLOWS' }, { shot: ['fireL', 'fireR'], count: 1, say: 'NOW THROUGH THE FIRES' }],
          onStart: [{ smoke: 0.7, at: [44, 47], r: 3, z: 0.5, color: '#c9d8f0', sec: 3 }, { room: { color: '#8fb0ff', level: 0.7, haze: 0.6 } }], onShot: { bellows: [{ smoke: 0.6, at: 'all', color: '#c9d8f0', sec: 1.5 }] },
          every: { sec: 6, do: [[{ gravity: { turn: 14 }, sec: 1.4 }, { sound: 'bellows' }], [{ gravity: { turn: -14 }, sec: 1.4 }, { sound: 'bellows' }]] }, onEnd: [{ gravity: null }, { room: null }] },
        { id: 'gold', name: 'GOLD FOR THE DRAGON', lamp: 'ch3', image: 'art/chapters/gold.svg', intro: ['GOLD PAYS DOUBLE', 'PUSH INTO THE HOARD'], time: 70, shotScore: 8000, award: 60000,
          goals: [{ shot: 'hoard', count: 1, say: 'PUSH INTO THE HOARD' }],
          onStart: [shape('gold'), { gi: 0.85, color: '#ffd68a' }], onEnd: [{ gi: 1 }] },
        { id: 'glass', name: 'GLASS HEART', lamp: 'ch4', image: 'art/chapters/glass.svg', intro: ['LIGHT AS A BREATH', 'RIDE THE WIND'], time: 50, shotScore: 8000, award: 60000,
          goals: [{ shot: 'wind', count: 1, say: 'SHOOT AT THE BELLOWS' }, { shot: ['brazL', 'brazR', 'anvil'], count: 1, say: 'NOW A TOUCH OF FIRE' }],
          onStart: [shape('glass', 0.9), { gi: 0.8, color: '#a8e6ff' }], onEnd: [{ gi: 1 }] },
        { id: 'egg', name: 'THE EGG', lamp: 'ch5', image: 'art/chapters/egg.svg', intro: ['THE EGG IS GETTING COLD', 'BRING IT WARMTH'], time: 60, shotScore: 5000, award: 60000,
          goals: [{ shot: ['fireL', 'fireR'], count: 3, say: 'CARRY FIRE UPSTAIRS' }, { shot: ['nest', 'bumper'], count: 3, say: 'WARM THE NEST' }],
          onStart: [{ gi: 0.8, color: '#9affd0' }, { part: 'dragon', to: 'nest' }], onEnd: [{ gi: 1 }, { part: 'dragon', to: '' }] },
      ],
      finale: { id: 'star', name: 'A STAR IS FORGED', lamp: 'finale', image: 'art/chapters/star.svg', intro: ['A STAR IS FORGED', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['anvil', 'hoard', 'bellows', 'brazL', 'brazR'], value: 10000, step: 500 },
        onStart: [shape('star', 1.2, 1.2), { quake: 1, sec: 2 }, { ballSave: 8 }, { gi: 0.65, color: '#ffe0b0' }, { room: { color: '#ffc870', level: 0.7, haze: 0.6, lasers: { n: 16, form: 'fan' } } }, { part: 'dragon', pose: 'hunt' }],
        every: { sec: 7, do: [[shape('star', 1.6)], [shape('star', 1.85)], [shape('star', 1.2)]] }, onEnd: [{ gi: 1 }, { room: null }, { part: 'dragon', pose: 'rest' }] },
    },
  },
  files: { 'plugins/forge.js': forge },
};
