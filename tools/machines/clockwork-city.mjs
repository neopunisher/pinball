// CLOCKWORK CITY: a town that runs on gears and steam. The left half is a street of narrow doors, the right half an open
// yard with three wheels that turn against each other. The hands of the tower show the time a chapter has left.
import { base, storyRing, chase, r1, AUTHORS, MAT } from './lib.mjs';

const DIAL = { x: 26, y: 41, r: 6.9 };
const TOWER = { x: 24.3, y: 69.4 }; // its foot is the back wall of the works: a ball that jumps the hole rocks it
// Meshed: 24 teeth against 16, so the small wheels turn half as fast again, and the other way. The plugin draws the teeth.
const GEARS = [
  { id: 'gearA', x: 42.5, y: 58.5, r: 6.6, speed: -22 },
  { id: 'gearB', x: 37.2, y: 68.1, r: 4.4, speed: 33 },
  { id: 'gearC', x: 46.6, y: 68.7, r: 4.4, speed: 33 },
];

// ---- toys ----------------------------------------------------------------------------------------
const UP = Math.PI / 2; // stands a plate up, facing the player
const TAU = Math.PI * 2;
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? r1(v) : v)));
const BRASS = { color: '#e0ac52', metalness: 1, roughness: 0.28 };
const COPPER = { color: '#cf7a48', metalness: 1, roughness: 0.32 };
const PATINA = { color: '#58ab92', fade: '#2c6a5c', metalness: 0.35, roughness: 0.6, finish: 'cast', grain: 0.6 };
const WALNUT = { color: '#5c3419', fade: '#3a1f10', roughness: 0.45, finish: 'wood' };
const IRON = { color: '#2a2523', roughness: 0.5, metalness: 0.6, finish: 'cast' };
const GLOW = { color: '#ffe6b0', emissive: '#ffb347', glow: 1.3 };
/** The outline of a toothed wheel. */
const cog = (r, n, deep) => Array.from({ length: n * 4 }, (_, i) => { const a = ((i - 0.5) / (n * 4)) * TAU; const q = i % 4 < 2 ? r : r - deep; return [q * Math.cos(a), q * Math.sin(a)]; });
const arch = (w, h, n = 6) => [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [(w / 2) * Math.cos((i / n) * Math.PI), h - w / 2 + (w / 2) * Math.sin((i / n) * Math.PI)])];
const screws = (r, ...turns) => turns.map((a) => ({ shape: 'screw', size: [0.42], at: [r * Math.cos(a), r * Math.sin(a), 0.32] }));

// The tower's dial leans back, so that the player looks straight at it. The plugin hangs the hands on it, so it needs these too.
const FACE = { x: 0, y: -2.95, z: 7.2, lean: Math.PI / 2 - 0.5, r: 2.25 };
function tower(x, y) {
  const { lean } = FACE;
  const on = (u, v, w) => [FACE.x + u, FACE.y + v * Math.cos(lean) - w * Math.sin(lean), FACE.z + v * Math.sin(lean) + w * Math.cos(lean)];
  const turned = (outline, more) => ({ shape: 'turned', outline, at: on(0, 0, 0), rot: [lean, 0, 0], ...more });
  return neat({
    id: 'tower', x, y, r: 3.2, points: 500,
    base: [
      { shape: 'turned', outline: [[3.2, 0], [3.2, 1.2], [3, 1.45], [2.7, 1.6], [0, 1.6]], round: 0.08, color: '#8d8272', fade: '#4d453b', finish: 'stone', grain: 0.5, roughness: 0.9 },
      { shape: 'box', size: [3.9, 3.9, 4], at: [0, 0, 3.5], round: 0.15, color: '#a4623f', fade: '#5d321f', finish: 'brick', grain: 0.5, roughness: 0.8 },
      { shape: 'cyl', size: [0.36, 0.32, 3.9], at: [1.95, 1.95, 3.5], around: 4, round: 0.05, ...COPPER, grooves: { n: 8, deep: 0.05 } },
      { shape: 'box', size: [4.9, 4.9, 0.42], at: [0, 0, 5.55], round: 0.14, ...BRASS },
      { shape: 'box', size: [4.3, 4.3, 3.6], at: [0, 0, 7.4], round: 0.18, ...WALNUT },
      { shape: 'box', size: [5, 5, 0.36], at: [0, 0, 9.3], round: 0.14, ...BRASS },
      { shape: 'sphere', size: [0.34], at: [2.2, 2.2, 9.75], around: 4, ...COPPER },
      { shape: 'turned', outline: [[2.95, 9.42], [2.75, 9.6], [2.1, 10.3, 0.6], [1.2, 11.5, 0.8], [0.5, 12.7], [0.3, 12.8], [0, 12.8]], round: 0.05, grooves: { n: 16, deep: 0.09 }, ...PATINA },
      // steam pipes up its flanks
      { shape: 'rod', points: [[2.5, -1.1, 1.4], [2.5, -1.1, 5], [2.9, -1.1, 6.2], [2.9, -1.1, 8.6]], size: [0.24], mirror: true, ...COPPER },
      { shape: 'cyl', size: [0.36, 0.36, 0.3], at: [2.5, -1.1, 3.2], round: 0.08, mirror: true, ...BRASS },
      { shape: 'cyl', size: [0.42, 0.34, 0.5], at: [2.9, -1.1, 8.7], round: 0.1, mirror: true, ...PATINA },
      { shape: 'plate', points: arch(1, 1.5), size: [0.12], at: [0, -2, 2.3], rot: [UP, 0, 0], round: 0.03, ...GLOW },
      { shape: 'plate', points: arch(0.6, 1.1), size: [0.12], at: [1.25, -1.98, 2.5], rot: [UP, 0, 0], round: 0.03, mirror: true, ...GLOW },
      // the clock: a copper drum, an enamel dial that glows, a brass rim, twelve strokes
      turned([[2.1, -1.6], [2.45, 0], [2.45, 0.3], [2, 0.3]], { round: 0.06, ...COPPER, grooves: { n: 36, deep: 0.05, to: 8 } }),
      turned([[2.2, 0.28], [2.2, 0.34], [0, 0.34]], { color: '#fff3d6', emissive: '#ffcf86', glow: 0.14, roughness: 0.3 }),
      turned([[2.12, 0.3], [2.14, 0.6], [2.32, 0.7], [2.5, 0.55], [2.52, 0.2]], { round: 0.05, ...BRASS }),
      turned([[0.98, 0.34], [0.98, 0.37], [1.04, 0.37], [1.04, 0.34]], { ...BRASS }),
      ...Array.from({ length: 12 }, (_, i) => { const a = (i * TAU) / 12; const big = i % 3 === 0; return { shape: 'box', size: [big ? 0.17 : 0.09, big ? 0.52 : 0.36, 0.06], at: on(1.7 * Math.sin(a), 1.7 * Math.cos(a), 0.37), rot: [lean, 0, -a], color: i ? '#3a2212' : '#b5482a', roughness: 0.5 }; }),
    ],
    parts: [ // the weathercock is a wheel with an arrow
      { shape: 'rod', points: [[0, 0, 12.6], [0, 0, 14.2]], size: [0.09], ...BRASS },
      { shape: 'sphere', size: [0.26], at: [0, 0, 13], ...BRASS },
      { shape: 'plate', points: cog(0.62, 9, 0.18), size: [0.14], at: [0, 0.07, 14.1], rot: [UP, 0, 0], round: 0.03, ...COPPER },
      { shape: 'plate', points: [[-1.2, 0.06], [-1.2, -0.06], [0.8, -0.06], [0.8, -0.24], [1.3, 0], [0.8, 0.24], [0.8, 0.06]], size: [0.1], at: [0, 0.05, 13.4], rot: [UP, 0, 0], ...BRASS },
    ],
  });
}
/** A boiler with its fire door, gauge and chimney. */
const boiler = (x, y) => neat({
  id: 'boiler', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[2.5, 0], [2.5, 0.35], [2.2, 0.5], [0, 0.5]], round: 0.08, ...IRON },
    ...screws(2.3, 0.8, 2.4, 3.9, 5.6),
    { shape: 'turned', outline: [[1.9, 0.5], [2, 1.2], [2, 4.4], [1.7, 5.2, 0.5], [0.9, 5.8, 0.4], [0, 5.9]], round: 0.05, color: '#cf7a48', fade: '#7d4022', metalness: 1, roughness: 0.34 },
    ...[1.3, 2.9, 4.4].map((z) => ({ shape: 'turned', outline: [[1.98, z - 0.18], [2.12, z - 0.14], [2.12, z + 0.14], [1.98, z + 0.18]], round: 0.04, ...BRASS })),
    ...[1.3, 2.9, 4.4].map((z) => ({ shape: 'sphere', size: [0.09], at: [2.12, 0, z], around: 18, ...COPPER })),
    { shape: 'plate', points: arch(1.3, 1.1), size: [0.2], at: [0, -2, 1.55], rot: [UP, 0, 0], round: 0.05, ...IRON },
    { shape: 'plate', points: arch(0.9, 0.75), size: [0.2], at: [0, -2.1, 1.7], rot: [UP, 0, 0], round: 0.04, color: '#ffb347', emissive: '#ff7a1f', glow: 2.2 },
    { shape: 'cyl', size: [0.62, 0.62, 0.24], at: [0, -2.05, 3.65], rot: [UP, 0, 0], round: 0.08, ...BRASS },
    { shape: 'cyl', size: [0.48, 0.48, 0.26], at: [0, -2.08, 3.65], rot: [UP, 0, 0], color: '#fff3d6', emissive: '#ffcf86', glow: 0.5 },
    { shape: 'box', size: [0.07, 0.42, 0.06], at: [0.1, -2.24, 3.75], rot: [UP, 0, -0.6], color: '#b5482a' },
    { shape: 'cyl', size: [0.55, 0.5, 2.6], at: [0.6, 0.5, 6.6], round: 0.05, ...PATINA },
    { shape: 'turned', outline: [[0.48, 0], [0.78, 0.35], [0.8, 0.55], [0.55, 0.6]], at: [0.6, 0.5, 7.8], round: 0.05, grooves: { n: 12, deep: 0.05 }, ...COPPER },
    { shape: 'rod', points: [[-1.5, 0, 4.6], [-2.5, -0.2, 5], [-2.6, -0.4, 3], [-2.5, -0.5, 0.4]], size: [0.22], ...COPPER },
  ],
  parts: [{ shape: 'sphere', size: [0.3], at: [-0.7, -0.4, 6.25], ...BRASS }, { shape: 'cyl', size: [0.14, 0.14, 0.6], at: [-0.7, -0.4, 5.9], ...BRASS }],
});
/** Wheels on one axle, turning, under a winding key. */
const train = (x, y) => neat({
  id: 'train', x, y, z: -0.5, spin: 0.7,
  base: [
    { shape: 'turned', outline: [[2.5, 0], [2.5, 0.35], [2.2, 0.5], [0, 0.5]], round: 0.08, ...IRON },
    ...screws(2.3, 0.8, 2.4, 3.9, 5.6),
    { shape: 'spring', size: [0.75, 0.13, 1.5, 6], at: [0, 0, 0.5], color: '#9fb4c9', metalness: 1, roughness: 0.3 },
  ],
  parts: [
    { shape: 'cyl', size: [0.22, 0.22, 6.6], at: [0, 0, 3.6], ...IRON },
    { shape: 'plate', points: cog(2.5, 20, 0.36), size: [0.5], at: [0, 0, 2.2], round: 0.06, ...BRASS },
    { shape: 'turned', outline: [[1.7, 2.6], [1.7, 2.86], [1.4, 2.86], [1.3, 2.74], [0.7, 2.74], [0.6, 3.1], [0, 3.1]], round: 0.05, ...COPPER },
    { shape: 'plate', points: cog(1.75, 14, 0.32), size: [0.45], at: [0, 0, 3.7], round: 0.06, ...COPPER },
    { shape: 'plate', points: cog(1.15, 10, 0.26), size: [0.45], at: [0, 0, 4.9], round: 0.06, ...PATINA },
    { shape: 'turned', outline: [[0.5, 6.1], [0.6, 6.3], [0.5, 6.9], [0.2, 7], [0, 7]], round: 0.04, ...BRASS },
    { shape: 'plate', points: [[0, -0.2], [0.5, -0.5], [1.1, -0.55], [1.5, -0.2], [1.5, 0.2], [1.1, 0.55], [0.5, 0.5], [0, 0.2]], size: [0.26], at: [0.1, 0.13, 7.5], rot: [UP, 0, 0], round: 0.08, mirror: true, ...BRASS },
  ],
});
/** A cuckoo's house on the roof of the mainspring. */
const cuckoo = (x, y) => neat({
  id: 'cuckoo', x, y, z: 3.4,
  base: [
    { shape: 'box', size: [3.4, 2.6, 2.2], at: [0, 0, 1.1], round: 0.1, ...WALNUT },
    { shape: 'plate', points: [[-1.7, 0], [1.7, 0], [0, 1.6]], size: [2.6], at: [0, 1.3, 2.2], rot: [UP, 0, 0], ...WALNUT },
    { shape: 'box', size: [2.9, 3.3, 0.26], at: [-1.1, -0.1, 3.05], rot: [0, -0.76, 0], round: 0.08, color: '#58ab92', fade: '#2c6a5c', roughness: 0.6, finish: 'shingle' },
    { shape: 'box', size: [2.9, 3.3, 0.26], at: [1.1, -0.1, 3.05], rot: [0, 0.76, 0], round: 0.08, color: '#58ab92', fade: '#2c6a5c', roughness: 0.6, finish: 'shingle' },
    { shape: 'cyl', size: [0.72, 0.72, 0.16], at: [0, -1.36, 0.95], rot: [UP, 0, 0], round: 0.05, color: '#fff3d6', emissive: '#ffcf86', glow: 0.4 },
    { shape: 'box', size: [0.1, 0.5, 0.08], at: [0, -1.48, 1.12], rot: [UP, 0, 0], color: '#3a2212' },
    { shape: 'box', size: [0.1, 0.36, 0.08], at: [0.14, -1.48, 0.88], rot: [UP, 0, 1.9], color: '#3a2212' },
    { shape: 'plate', points: arch(0.9, 1), size: [0.1], at: [0, -1.33, 1.95], rot: [UP, 0, 0], color: '#1c0f08' },
    { shape: 'sphere', size: [0.26, 0.2, 0.26], at: [1.35, -1.35, 0.4], mirror: true, ...BRASS },
  ],
  parts: [
    { shape: 'sphere', size: [0.32, 0.42, 0.34], at: [0, -1.6, 2.4], color: '#e8c04a', roughness: 0.5 },
    { shape: 'sphere', size: [0.24], at: [0, -1.86, 2.72], color: '#f0cc58', roughness: 0.5 },
    { shape: 'cone', size: [0.09, 0.32], at: [0, -2.18, 2.7], rot: [UP, 0, 0], color: '#e0662a' },
    { shape: 'sphere', size: [0.05], at: [0.13, -2.03, 2.8], mirror: true, color: '#1c0f08', roughness: 0.2 },
  ],
});
/** Two narrow houses that lean on each other, over the clock hands. */
const houses = (id, x, y, colors, turn = 0) => neat({
  id, x, y, z: 3.6,
  base: colors.flatMap((color, i) => {
    const at = i ? 1.35 : -1.35;
    const h = i === turn ? 2.6 : 1.9;
    const roof = { color: i === turn ? '#58ab92' : '#8a4a2c', fade: '#33251c', finish: 'shingle', roughness: 0.65 };
    return [
      { shape: 'box', size: [2.5, 2, h], at: [at, 0, h / 2], round: 0.08, color, roughness: 0.75, finish: 'stone', grain: 0.4 },
      { shape: 'plate', points: [[-1.45, -0.05], [1.45, -0.05], [1.2, 0.25], [0.15, 1.3], [-0.15, 1.3], [-1.2, 0.25]], size: [2.3], at: [at, 1.15, h], rot: [UP, 0, 0], round: 0.06, ...roof },
      ...[-0.55, 0.55].map((u) => ({ shape: 'plate', points: arch(0.55, 0.9), size: [0.08], at: [at + u, -0.99, h - 1.2], rot: [UP, 0, 0], ...GLOW })),
      { shape: 'cyl', size: [0.28, 0.28, 0.08], at: [at, -1.16, h + 0.55], rot: [UP, 0, 0], ...GLOW },
      { shape: 'box', size: [2.6, 0.12, 0.14], at: [at, -1.02, h - 1.35], round: 0.03, color: '#3a2212' },
      { shape: 'cyl', size: [0.22, 0.2, 1.1], at: [at + 0.75, 0.3, h + 1.1], round: 0.04, ...COPPER },
    ];
  }),
  parts: [],
});

function table() {
  const t = base({ lane: '#ffcf6a', flash: '#ffe2ae', flash2: '#ffb35c' });
  const wire = (id, pts) => ({ id, mat: 'metal', style: 'wire', pts });
  const metal = (id, pts) => ({ id, mat: 'metal', pts });
  t.walls.push(
    wire('orbitWall', [[6.8, 49], [6.8, 61]]),
    metal('roofL', [[6.8, 61], [13.4, 62.8], [20, 65], [21.7, 67.6]]),
    metal('doorL', [[20.6, 56.5], [21.9, 67.2]]),
    metal('doorR', [[27.3, 56.5], [26.8, 67.2]]),
    metal('rampL', [[27.3, 56.5], [28.3, 61], [28.4, 66.4]]),
    metal('rampR', [[33.9, 56.5], [33.9, 62.6]]),
    metal('roofR', [[27.1, 67.9], [33.9, 62.6]]),
    metal('springRoof', [[38.2, 84.4], [42.6, 88.4], [46.2, 85.4]]),
    metal('outGuideL', [[0, 43.5], [1.2, 41.6]]),
    metal('outGuideR', [[52, 43.1], [51.2, 41.8]]),
  );
  t.posts.push(...[[6.8, 49], [20.6, 56.5], [27.3, 56.5], [33.9, 56.5]].map(([x, y], i) => ({ id: 'gp' + (i + 1), x, y, r: 0.5, mat: 'metal' })));
  t.bumpers.push(...[[13.5, 84], [22.5, 87.5], [31.8, 84.5]].map(([x, y], i) => ({ id: 'b' + (i + 1), x, y, r: 2.6, points: 100 })));
  t.standups.push({ id: 'st1', a: [51.2, 44.4], b: [51.2, 48.6], mat: 'plastic', points: 500 }, { id: 'st2', a: [51.2, 50.2], b: [51.2, 54.4], mat: 'plastic', points: 500 });
  t.spinners.push({ id: 'spin1', x: 3.4, y: 56, w: 5.4, h: 2.2, lamp: 'spin' });
  t.holes.push({ id: 'works', x: 24.2, y: 60.6, r: 2.5, to: 'tunnel', points: 1500 });
  const tun = [[24.2, 60.6, -4.4], [30, 72, -4.6], [38, 81, -4.6], [45, 82, -4.6], [49, 79, -4.4], [49, 77.4, -4.3]];
  t.ramps.push(
    { id: 'tunnel', kind: 'tunnel', speed: 95, path: tun, exit: { pop: true, vx: -10, vy: -25, spread: 10 } },
    {
      id: 'ramp',
      entry: { x: 30.7, y: 57.4, r: 2.6, minSpeed: 8 },
      width: 4.6,
      path: [[30.7, 55.5, 0.15], [30.7, 59.8, 0.9], [30.9, 65, 3], [31.1, 72, 5.4], [28.8, 78, 6.9], [23.5, 80, 7.3], [16.5, 78, 7.1], [10.5, 73.5, 6.6], [6, 66, 5.9], [4, 57, 5.1], [3.3, 48, 4.2], [3.7, 42, 3.7], [5.2, 38.5, 3.4], [5.2, 36.5, 3.2]],
      styles: [[0, 'ramp'], [4, 'wire']],
      exit: { maxSpeed: 85, spread: 4 },
    },
  );
  t.discs = GEARS.map((g) => ({ ...g, points: 100, colors: ['#8a5a2b', '#c98a3c'] }));
  t.movers = [{ id: 'pendulum', x: TOWER.x, y: 67.6, len: 19, swingDeg: 26, r: 1.6, secs: 3, points: 750 }];
  t.rotos = [
    { id: 'handH', x: 10.6, y: 54.4, angleDeg: 278, w: 4.4, faces: [500, 1000, 750, 2000, 500, 5000] },
    { id: 'handM', x: 16.9, y: 57.6, angleDeg: 274, w: 4.4, faces: [750, 500, 2000, 750, 5000, 500] },
  ];
  t.varis = [{ id: 'spring', x: 42, y: 78.2, angleDeg: 84, w: 3.4, len: 6, notches: [500, 1000, 2000, 4000, 10000] }];
  t.popups = [
    { id: 'guard', x: 26, y: 7.6, r: 0.9, secs: 12 },
    ...[[14, 44.5], [38, 45.5], [10.8, 37.5], [41.4, 38]].map(([x, y], i) => ({ id: 'lamp' + (i + 1), kind: 'target', x, y, points: 1000 })),
  ];
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, on: false }, { id: 'kickR', x: 50.5, y: 24, angleDeg: 92, on: false }];
  const move = { mult2: [21.4, 28.2], mult3: [26, 27.4], mult5: [30.6, 28.2], extra: [26, 23.7], save: [26, 20] };
  for (const l of t.lamps) if (move[l.id]) [l.x, l.y] = move[l.id];
  const shot = (id, x, y, color, rotDeg = 90, size = 1.4) => ({ id, x, y, size, shape: 'arrow', color, rotDeg, group: 'shots' });
  t.lamps.push(
    ...Array.from({ length: 12 }, (_, i) => { const a = Math.PI / 2 - ((i + 1) * Math.PI) / 6; return { id: 'h' + (i + 1), x: r1(DIAL.x + DIAL.r * Math.cos(a)), y: r1(DIAL.y + DIAL.r * Math.sin(a)), size: 0.95, shape: 'circle', color: i === 11 ? '#ff6a3a' : '#ffc45a', group: 'dial' }; }),
    ...storyRing(DIAL.x, DIAL.y, 3.8, ['#ffc45a', '#59d6b4', '#ff7a4a', '#9fd8ff', '#f3a0c8']),
    shot('shotOrbit', 3.4, 46.5, '#59d6b4'), { id: 'spin', x: 3.4, y: 51.6, size: 1.1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    shot('shotHands', 14, 50, '#ffc45a', 100), shot('shotWorks', 24.2, 54.6, '#ff7a4a'), shot('shotRamp', 30.6, 54, '#9fd8ff'),
    shot('shotSpring', 41.7, 73.9, '#f3a0c8', 84, 1.2),
    { id: 'jackpot', x: DIAL.x, y: DIAL.y, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...chase(tun, 6, '#ff9a4a').filter((l) => l.id !== 'tun4' && l.id !== 'tun6'), // those would lie under the spring and in the hole
  );
  t.toys = [tower(TOWER.x, TOWER.y), boiler(4.6, 103.6), train(51.4, 103.6), cuckoo(42.3, 83), houses('houseL', 10.2, 58, ['#d9b98a', '#b8714a']), houses('houseR', 16.7, 61.2, ['#8fae9f', '#d8a45e'], 1)];
  return t;
}

// ---- the soundtrack: a ticking pulse, a music box over plucked strings, and a waltzing answer that never stops ticking --------
const TICK = 'x . o . x . o . x . o . x . o .';
const MUSIC = {
  bpm: 108,
  echo: 0.75,
  band: { lead: 'musicbox', second: ['vibes', 0.6], arp: ['pluck', 0.6], pad: ['strings', 0.5], bass: 'contrabass', drums: 'hands' },
  parts: {
    idle: {
      chords: 'i | i | VI | V',
      arp: '1 . . . 5 . . . 3 . . . 5 . . .',
      lead: "5 - - - 3 - - - | 1 - - - - - . . | 6 - - - 3 - - - | #7, - - - - - . .",
      drums: { tick: TICK },
    },
    walk: {
      chords: 'i | i | iv | i | VI | iv | V | i',
      lead: `1 . 3 . 5 . 3 5 | 8 . 7 . 5 - - . | 4 . 6 . 1' . 6 4 | 5 . 3 . 1 - - . | 6 . 5 6 1' . 6 3 | 4 . 3 4 6 . 4 1 | 5 . #7 . 2' . #7 5 | 1' - - . 5 1' . .`,
      bass: '1 . 5 . 1 . 5 .',
      arp: '. . 3 5 . . 3 5 . . 3 5 . . 3 5',
      drums: { tick: TICK, kick: 'x . . . x . . .', snare: '. . o . . . o .' },
    },
    town: {
      chords: 'III | VII | VI | iv | III | VII | iv V | i',
      lead: `3 - 5 3 7 - 5 - | 2 - 4 2 7 - 4 - | 1 - 3 1 6 - 3 - | 4 - 3 4 6 - - . | 3' - 2' 1' 7 - 5 - | 2' - 1' 7 4 - - . | 6 - 4 6 5 - #7 2' | 1' - - - . . . .`,
      second: '5 - - - - - - - | 4 - - - - - - - | 3 - - - - - - - | 6, - - - 1 - - - | 5 - - - - - - - | 4 - - - - - - - | 4 - - - 2 - - - | 3 - - - 1 - - -',
      bass: '1 . 1 5 1 . 5 .',
      pad: 'x - - -',
      arp: '1 3 5 8 5 3 1 3 5 8 5 3 5 3 1 3',
      drums: { tick: TICK, kick: 'x . . x x . . .', snare: '. . x . . . x o' },
      band: { lead: ['xylophone', 0.9] },
    },
    rush: {
      chords: 'i | iv | i | V | i | VI | iv V | i',
      lead: `1 3 5 3 1 3 5 8 | 4 6 1' 6 4 6 1' 4' | 5 3 1 3 5 8 5 3 | 2 5 #7 5 2' #7 5 2 | 1' - 7 5 3 - 5 7 | 1' - 6 3 1 - 3 6 | 4 6 1' 6 5 #7 2' 4' | 3' - 1' - 1' - . .`,
      bass: '1 1 5 1 1 1 5 5',
      arp: "1 5 8 5 3 5 8 5 1 5 8 5 3 5 8 5",
      pad: 'x . . x . . x .',
      drums: { hat: 'x o x o x o x o x o x o x o x o', kick: 'x . x . x . x .', snare: '. . x . . . x x' },
    },
    thirteen: { // the same tune, the other way round
      chords: 'i | V | iv | VI | i | iv | V | i',
      lead: `1' . 5 1' - - . 5 | #7 2' . #7 . 5 - . | 1 4 6 . 4 3 . 4 | 3 6 . 1' 6 5 . 6 | . 1 - - . 3 . 5 | 4 6 1' . 6 . 4 . | 5 - - 5 . 7 . 8 | 5 3 . 5 . 3 . 1`,
      second: "1' - 7 - 5 - 3 - | 2' - #7 - 5 - 2 - | 1' - 6 - 4 - 1 - | 6 - 5 - 3 - 1 - | 1' - 7 - 5 - 3 - | 1' - 6 - 4 - 1 - | 2' - #7 - 5 - 2 - | 1' - 5 - 3 - 1 -",
      bass: '5 1 1 1 5 1 1 1',
      arp: "8 5 3 1 8 5 3 1 8 5 3 1 8 5 3 1",
      pad: 'x - - -',
      drums: { hat: 'x x o x x x o x x x o x x x o x', kick: 'X . x . X . x .', snare: '. x . X . x . X', crash: 'x . . . | . | . | .' },
      band: { second: ['bell', 0.5], pad: ['choir', 0.7] },
    },
    end: { chords: 'iv V | i', lead: "6 - 4 6 5 - #7 2' | 1' - - - - - - -", pad: 'x - - -', bass: '1 - - - 1 - - - | 1 - - - - - - -', drums: { hat: 'x . o . x . o . | x . . . . . . .' } },
  },
  fill: { snare: '. . . . x x X X' },
  play: { wait: 'idle', play: 'walk walk town walk', chapter: 'rush town', multi: 'thirteen', over: 'end' },
};

/** The plugin needs to know where the tower's dial hangs. */
const plugin = (code) => code.replace('%FACE%', JSON.stringify({ x: TOWER.x, y: r1(TOWER.y + FACE.y), z: FACE.z, lean: r1(FACE.lean) }));

export default {
  manifest: {
    format: 1, id: 'clockwork-city', name: 'Clockwork City', version: '1.0.0', order: 70, theme: 'steam',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A town that runs on gears and steam. Three wheels turn against each other, a pendulum swings across the street, and the hands of the tower show the time you have left.',
    plugins: ['plugins/clockwork.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.5, saucer: { captureSpeed: 450 }, bumper: { kick: 200 }, sling: { kick: 215 }, nudge: { strength: 28 } },
  table: table(),
  skin: {
    emblem: 'gear',
    palette: { bg1: '#3a2415', bg2: '#170d08', line: '#e8c27a', accent: '#e0a040', accent2: '#4fae94', text: '#fff0d0', ui: '#e8b04a' },
    playfield: { art: 'art/playfield.svg', font: 'Georgia, serif', glow: 0 },
    materials: MAT({
      wall: { color: '#4a2a17', roughness: 0.5 }, cabinet: { color: '#2f1a10', roughness: 0.45 }, rail: { color: '#e0a95a', roughness: 0.22, metalness: 1 },
      plastic: { color: '#e9dcc0', roughness: 0.35 }, rubber: { color: '#1b1613', roughness: 0.85 }, post: { color: '#d08a4c', roughness: 0.3, metalness: 1 },
      sling: { color: '#3f8f7a', roughness: 0.6 }, flipper: { color: '#f3e6c8', roughness: 0.35 }, flipperRubber: { color: '#b5482a' },
      bumperBody: { color: '#7a4a2a', roughness: 0.3, metalness: 0.9 }, bumperCap: { color: '#e2b45c', roughness: 0.25, emissive: '#ff8a1f' }, bumperRing: { color: '#4fae94' },
      target: { color: '#4fae94', roughness: 0.4, emissive: '#1f8f72' }, dropTarget: { color: '#c8622e', roughness: 0.45 }, ramp: { color: '#ffdca0', roughness: 0.07, metalness: 0.2, opacity: 0.45 }, plunger: { color: '#e0a95a', roughness: 0.25, metalness: 1 },
    }),
    lighting: {
      background: ['#0b0705', '#23140b'], exposure: 0.95, env: 0.45,
      ambient: { color: '#ffe3bd', intensity: 0.34 }, key: { color: '#fff0d8', intensity: 1.15, pos: [-22, 92, 34] },
      lights: [{ color: '#ff9a3c', intensity: 95, pos: [26, 80, 16], distance: 65 }, { color: '#4fd0b0', intensity: 55, pos: [44, 56, 14], distance: 45 }, { color: '#ffb866', intensity: 60, pos: [26, 24, 16], distance: 60 }],
      bloom: { strength: 0.3, radius: 0.55, threshold: 0.94 },
    },
    backbox: { title: 'CLOCKWORK CITY', art: 'art/backglass.svg', bg: '#170d08', fg: '#ffcf6a', font: 'Georgia, serif', frame: '#b07a34', panel: 'rgba(30,16,9,0.9)', display: { type: 'reels' } },
    sound: { style: 'em', root: 55, scale: 'minor', bright: 1, reverb: 0.26, bumperPitch: 0.95, music: MUSIC },
  },
  rules: {
    howTo: ['The works under the tower start an hour.', 'Clock hands and lamps open them again.', 'Twelve strokes wind the gears faster.', 'After five hours the clock strikes 13.'],
    game: { balls: 3, replay: 1000000, skill: { top1: 5000, top2: 25000, top3: 10000 } },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'UP THE TOWER' },
      works: { on: 'hole', id: 'works', lamp: 'shotWorks', name: 'THE WORKS' },
      hand: { on: 'roto', lamp: 'shotHands', name: 'CLOCK HANDS' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'STEAM TRAM' },
      spring: { on: 'vari', lamp: 'shotSpring', name: 'MAINSPRING' },
      gear: { on: 'disc', name: 'TURN THE GEARS' },
      pendulum: { on: 'mover', id: 'pendulum', name: 'HIT THE PENDULUM' },
      light: { on: 'popup', phase: 'hit', name: 'LIGHT THE LAMPS' },
      street: { on: 'standup', name: 'STREET LAMPS' },
      bell: { on: 'bumper', name: 'RING THE BELLS' },
    },
    story: {
      name: 'The Night Shift of Time',
      description: 'The works under the tower start an hour of the night. Three hits on the clock hands or the street lamps open them again. After five hours the clock strikes thirteen.',
      start: 'works',
      qualify: { shot: ['hand', 'street'], count: 3, say: 'THE WORKS ARE OPEN' },
      chapters: [
        { id: 'lamps', name: 'THE LAMPLIGHTER', lamp: 'ch1', image: 'art/chapters/lamps.svg', intro: ['EIGHT IN THE EVENING', 'LIGHT THREE LAMPS'], time: 50, shotScore: 5000, award: 45000,
          goals: [{ shot: ['light', 'street'], count: 3, say: 'LIGHT THE LAMPS' }], onStart: [{ gi: 0.4, color: '#ffb35c' }],
          every: { sec: 4, do: [[{ part: 'lamp1', on: true, secs: 8 }], [{ part: 'lamp2', on: true, secs: 8 }], [{ part: 'lamp3', on: true, secs: 8 }], [{ part: 'lamp4', on: true, secs: 8 }]] },
          onEnd: [1, 2, 3, 4].map((n) => ({ part: 'lamp' + n, on: false })) },
        { id: 'pendulum', name: 'STOP THE PENDULUM', lamp: 'ch2', image: 'art/chapters/pendulum.svg', intro: ['TEN AT NIGHT', 'HIT THE PENDULUM'], time: 45, shotScore: 5000, award: 50000,
          goals: [{ shot: 'pendulum', count: 3, say: 'HIT THE PENDULUM' }], onStart: [{ gi: 0.55, color: '#59d6b4' }] },
        { id: 'tram', name: 'THE LAST TRAM', lamp: 'ch3', image: 'art/chapters/tram.svg', intro: ['THE LAST TRAM HOME', 'UP THE TOWER'], time: 65, shotScore: 5000, award: 60000,
          goals: [{ shot: 'ramp', count: 2, say: 'UP THE TOWER' }], onStart: [{ gi: 0.45, color: '#9fd8ff' }] },
        { id: 'gears', name: 'RUNAWAY GEARS', lamp: 'ch4', image: 'art/chapters/gears.svg', intro: ['THE GEARS RUN AWAY', 'WIND THE MAINSPRING'], time: 50, shotScore: 1500, award: 60000,
          goals: [{ shot: 'gear', count: 12, say: 'RIDE THE GEARS' }, { shot: 'spring', count: 1, say: 'WIND THE MAINSPRING' }], onStart: [{ gi: 0.6, color: '#ff7a4a' }], onComplete: [{ extraBall: true }] },
        { id: 'cuckoo', name: 'THE LOST CUCKOO', lamp: 'ch5', image: 'art/chapters/cuckoo.svg', intro: ['A CUCKOO IN THE WORKS', 'SHAKE THE HANDS'], time: 55, ordered: true, shotScore: 4000, award: 70000,
          goals: [{ shot: 'hand', count: 2, say: 'SHAKE THE HANDS' }, { shot: ['works', 'ramp'], count: 1, say: 'INTO THE TOWER' }], onStart: [{ part: 'guard', on: true }, { gi: 0.5, color: '#f3a0c8' }] },
      ],
      finale: { id: 'thirteen', name: 'THE THIRTEENTH HOUR', lamp: 'finale', image: 'art/chapters/thirteen.svg', intro: ['THE CLOCK STRIKES 13', 'TIME RUNS BACKWARDS'], time: 55, multiball: 3,
        jackpot: { shots: ['ramp', 'works', 'hand', 'spring', 'orbit'], value: 10000, step: 1000 }, onStart: [{ ballSave: 8 }, { gi: 0.6, color: '#4fd0b0' }], every: { sec: 3, do: [{ flash: 'all', dur: 0.25 }] }, onEnd: [{ gi: 1 }] },
    },
  },
  files: {
    'plugins/clockwork.js': plugin(`// Clockwork City's own plugin: the dial, the wheels and the tower. Every shot moves the dial on by an hour. At twelve the
// clock strikes: the wheels are wound up a step, run faster and pay more. In the thirteenth hour they run backwards.
const GEARS = ['gearA', 'gearB', 'gearC'];
const MOST = 3; // steps the wheels can be wound up
export default {
  id: 'clockwork',
  name: 'Clockwork',
  kind: 'feature',
  description: 'Shots light the twelve hours of the dial. At twelve the gears are wound up: they run faster and pay more.',
  setup(api) {
    const own = () => api.own(() => ({ hour: 0, wound: 0, side: false }));
    const { lamps, game } = api;
    const finale = () => game.story?.name === 'THE THIRTEENTH HOUR';
    api.fx.smoke({ amount: 0 }); // so that all is ready when it strikes twelve
    api.audio.define('tock', (a, p) => {
      const hi = p.n % 2 ? 1 : 0.8;
      a.noise({ f: 2600 * hi, q: 3, dur: 0.03, gain: 0.3 });
      a.tone({ f: 900 * hi, f2: 500 * hi, dur: 0.05, gain: 0.14 });
    });
    api.audio.define('strike', (a) => {
      for (const i of [0, 1, 2, 3]) a.bell({ f: a.chord(i === 3 ? 0 : 2 - i, i === 3 ? -2 : -1, a.step(i, 0.36)), gain: 0.2, dur: 1.8, t: a.step(i, 0.36) });
      for (let i = 0; i < 14; i++) a.noise({ f: 1500 + i * 130, q: 5, dur: 0.02, gain: 0.12, t: i * 0.045 }); // the ratchet of the winding key
    });
    api.audio.define('bong', (a, p) => a.bell({ f: a.chord(0, -1), gain: 0.12 + 0.12 * (p.k || 0), dur: 1.4 }));
    let jolt = 0; // a hit on the tower makes its hands tremble
    api.on('bash', (e) => {
      if (e.id !== 'tower') return;
      jolt = Math.min(1, 0.3 + e.speed / 300);
      api.audio.play('bong', { k: jolt });
    });
    const show = () => {
      const { hour } = own();
      for (let i = 1; i <= 12; i++) {
        if (i === hour + 1) lamps.pulse('h' + i, 1.6);
        else lamps.set('h' + i, i <= hour);
      }
    };
    const tick = (e) => {
      if (api.state.tilted) return;
      const me = own();
      me.hour++;
      api.audio.play('tock', { n: me.hour, pan: 0 });
      if (me.hour === 12) {
        me.hour = 0;
        const step = me.wound < MOST;
        if (step) me.wound++;
        const pay = 5000 + 5000 * me.wound;
        api.score.add(pay, 'clockwork', { x: 26, y: 41 });
        api.hud.message('TWELVE! GEARS X' + (1 + me.wound), 2200, 2);
        api.audio.play('strike');
        if (step) { // one steam piston for each, left and right by turns
          me.side = !me.side;
          api.part(me.side ? 'kickL' : 'kickR').on();
        }
        api.fx.smoke({ at: 'tower', color: '#f3e4c8', amount: 0.7, sec: 1.5 });
        lamps.show('radial', { x: 26, y: 41, dur: 1.4 });
        api.lights.flash('all', 0.6);
      }
      show();
    };
    api.on('roto', tick);
    api.on('hole', tick);
    api.on('vari', tick);
    api.on('ramp', (e) => { if (e.id === 'ramp' && e.phase === 'exit') tick(e); });
    api.on('popup', (e) => { if (e.phase === 'hit') tick(e); });
    api.on('disc', (e) => { const n = own().wound; if (n && e.speed > 1) api.score.add(100 * n, 'clockwork'); });
    api.on('ball:ready', show);

    // ---- what turns: teeth on the wheels, hands on the tower
    const T = api.THREE;
    const metal = (color, rough) => new T.MeshStandardMaterial({ color, metalness: 0.95, roughness: rough });
    const cut = (shape, depth) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2, curveSegments: 20 });
    const toothed = (r, n) => {
      const wheel = new T.Shape();
      for (let i = 0; i < n * 4; i++) {
        const a = ((i - 0.5) * Math.PI) / (n * 2);
        const q = i % 4 < 2 ? r + 0.3 : r - 0.42;
        if (!i) wheel.moveTo(q * Math.cos(a), q * Math.sin(a)); else wheel.lineTo(q * Math.cos(a), q * Math.sin(a));
      }
      const spokes = n > 20 ? 6 : 4;
      for (let i = 0; i < spokes; i++) {
        const [from, to] = [((i + 0.1) * Math.PI * 2) / spokes, ((i + 0.9) * Math.PI * 2) / spokes];
        const gap = new T.Path();
        gap.absarc(0, 0, r - 1.15, from, to, false);
        gap.absarc(0, 0, 1.6, to - 0.1, from + 0.1, true);
        gap.closePath();
        wheel.holes.push(gap);
      }
      return cut(wheel, 0.04);
    };
    /** A group on the table in which x goes to the right, y up the table and z up in the air. */
    const flat = (x, y, z) => {
      const g = api.addObject(new T.Group());
      g.position.copy(api.pos(x, y, z));
      g.rotation.x = -Math.PI / 2;
      return g;
    };
    const A = api.part('gearA').state?.def;
    const wheels = GEARS.map((id) => {
      const it = api.part(id).state;
      if (!it) return null;
      const { x, y, r } = it.def;
      const n = id === 'gearA' ? 24 : 16;
      const mesh = new T.Mesh(toothed(r, n), metal(id === 'gearA' ? '#d9a24a' : '#c4713f', 0.36));
      mesh.receiveShadow = true;
      flat(x, y, 0.03).add(mesh);
      // a tooth of the great wheel falls into a gap of the small one, wherever they stand
      const way = Math.atan2(y - A.y, x - A.x);
      const at = (way * 24) / (Math.PI * 2);
      const off = id === 'gearA' ? 0 : way + Math.PI - ((0.5 - at) * Math.PI * 2) / 16;
      return { it, mesh, off };
    });
    const FACE = %FACE%;
    const face = new T.Group();
    face.rotation.x = FACE.lean;
    flat(FACE.x, FACE.y, FACE.z).add(face);
    const hand = (len, wide, z, color) => {
      const s = new T.Shape();
      s.moveTo(-wide * 0.5, -0.4); s.lineTo(wide * 0.5, -0.4); s.lineTo(wide, len * 0.62); s.lineTo(0, len); s.lineTo(-wide, len * 0.62); s.closePath();
      const m = new T.Mesh(cut(s, 0.05), metal(color, 0.45));
      m.position.z = z;
      face.add(m);
      return m;
    };
    const hands = [hand(1.15, 0.2, 0.42, '#8a2f1c'), hand(1.85, 0.13, 0.52, '#2a1a10')];
    const cap = new T.Mesh(new T.SphereGeometry(0.2, 16, 10), metal('#e2ac4c', 0.3));
    cap.position.z = 0.6;
    face.add(cap);
    let was = false; // was it the thirteenth hour a moment ago?
    let hour = 0; // what the hands show, in hours
    api.onFrame(({ dt, t }) => {
      for (const w of wheels) if (w) w.mesh.rotation.z = w.it.angle + w.off;
      // in a chapter the minute hand runs from full to nothing with its time; in the thirteenth hour everything races backwards
      const { story } = game;
      const now = finale();
      if (now) {
        hour -= dt * 1.1;
        const at = ((Math.floor(hour) % 12) + 12) % 12;
        for (let i = 1; i <= 12; i++) lamps.set('h' + i, (i - at + 12) % 12 < 4);
      } else {
        const left = story && story.timeTotal ? story.timeLeft / story.timeTotal : 0;
        const goal = own().hour + left;
        hour += (goal - (((hour % 12) + 12) % 12)) * Math.min(1, dt * 5);
      }
      jolt *= Math.exp(-3 * dt);
      const shiver = jolt * 0.5 * Math.sin(t * 45);
      hands[0].rotation.z = -(hour * Math.PI) / 6 + shiver * 0.4;
      hands[1].rotation.z = -hour * Math.PI * 2 + shiver;
      if (was && !now) show();
      was = now;
      const pace = now ? -1.7 : (story?.name === 'RUNAWAY GEARS' ? 1.6 : 1) * (1 + 0.35 * own().wound);
      for (const id of GEARS) if (api.part(id).state.pace !== pace) api.part(id).on({ pace });
    });
  },
};
`),
  },
};
