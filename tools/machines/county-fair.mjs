// COUNTY FAIR: an electro-mechanical machine of about 1964. No ramps, no second ball: five attractions, five ribbons.
import { base, storyRing, AUTHORS, MAT } from './lib.mjs';

const DECK = -0.5;
const UP = Math.PI / 2; // stands a plate up, facing the player
const TAU = Math.PI * 2;
const RED = '#c9302c';
const CREAM = '#fbf1dc';
const GOLD = { color: '#e2ab3c', metalness: 0.9, roughness: 0.28 };
const PASTEL = ['#f29ca3', '#86cdb8', '#f5cf74', '#8fbfe0'];
const PLUM = '#4a2c4f';
const BULB = { color: '#ffe9b0', emissive: '#ffb84a', glow: 1.5 };
const turn = (n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * TAU, i)).flat();
const circle = (r, n = 40) => turn(n, (a) => [[r * Math.cos(a), r * Math.sin(a)]]);
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));

// ---- the figures. Those that move are turned by the plugin, so each stands on the middle it turns about --------------
const HUB = { x: 5.2, y: 103.2, z: 5.3, r: 3.7 };
function ferris() {
  const { r } = HUB;
  const legs = [-0.95, 0.95].flatMap((y) => [-1, 1].map((s) => ({ shape: 'rod', points: [[0, y, 0], [s * 2.5, y * 1.3, -HUB.z + DECK]], size: [0.17], color: CREAM })));
  const wheel = {
    id: 'ferris', x: HUB.x, y: HUB.y, z: HUB.z,
    base: [
      ...legs,
      { shape: 'rod', points: [[-1.4, -1.1, -3.1], [1.4, -1.1, -3.1]], size: [0.12], color: CREAM },
      { shape: 'box', size: [7.2, 3.6, 0.5], at: [0, 0, -HUB.z + DECK + 0.25], round: 0.15, color: RED, finish: 'planks' },
      { shape: 'sphere', size: [0.17], at: [3.2, -1.4, -HUB.z + DECK + 0.6], mirror: true, ...BULB },
    ],
    parts: [
      ...[-0.55, 0.55].flatMap((y) => [
        { shape: 'torus', size: [r, 0.13], at: [0, y, 0], color: RED },
        { shape: 'torus', size: [r * 0.62, 0.07], at: [0, y, 0], color: CREAM },
        ...turn(8, (a) => ({ shape: 'rod', points: [[0, y, 0], [r * Math.cos(a), y, r * Math.sin(a)]], size: [0.06], color: CREAM })),
      ]),
      { shape: 'cyl', size: [0.42, 0.42, 1.7], rot: [UP, 0, 0], round: 0.1, ...GOLD },
      { shape: 'plate', points: turn(8, (a) => [[1.15 * Math.cos(a), 1.15 * Math.sin(a)], [0.6 * Math.cos(a + 0.39), 0.6 * Math.sin(a + 0.39)]]), size: [0.16], at: [0, -0.75, 0], rot: [UP, 0, 0], round: 0.06, ...GOLD },
      ...turn(16, (a) => ({ shape: 'sphere', size: [0.13], at: [r * Math.cos(a + 0.2), -0.72, r * Math.sin(a + 0.2)], ...BULB })),
    ],
  };
  // the cabins hang from the rim: figures of their own, or they would stand on their heads at the top
  const cabins = turn(8, (_, i) => ({
    id: 'cabin' + (i + 1), x: HUB.x, y: HUB.y, z: HUB.z,
    parts: [
      { shape: 'turned', outline: [[0, -1.05], [0.42, -1, 0.15], [0.56, -0.5, 0.06], [0.5, -0.46], [0, -0.5]], color: PASTEL[i % 4] },
      { shape: 'turned', outline: [[0.62, 0.02], [0.6, 0.1, 0.05], [0, 0.42]], color: i % 2 ? RED : CREAM },
      { shape: 'rod', points: [[-0.46, 0, -0.5], [-0.46, 0, 0.06]], size: [0.04], mirror: true, color: CREAM },
    ],
  }));
  return [wheel, ...cabins];
}

/** Red stripes on a white tent roof, every second one of ten: from radius r0 at height z0 up to r1 at z1. */
const stripes = (r0, z0, r1, z1) => {
  const half = Math.tan(Math.PI / 10);
  const long = Math.hypot(r0 - r1, z1 - z0);
  return { shape: 'plate', points: [[-r0 * half, 0], [r0 * half, 0], [r1 * half, long], [-r1 * half, long]], size: [0.14], at: [0, -r0, z0], rot: [Math.atan2(z1 - z0, r0 - r1), 0, 0], around: 5, round: 0.03, color: RED };
};
const flag = (z, color) => [
  { shape: 'rod', points: [[0, 0, z], [0, 0, z + 1.9]], size: [0.07], ...GOLD },
  { shape: 'plate', points: [[0, 0], [1.3, -0.35], [0, -0.8]], size: [0.08], at: [0.05, 0, z + 1.8], rot: [UP, 0, 0], round: 0.04, color },
];
const bigtop = () => ({
  id: 'bigtop', x: 51.2, y: 103.2, z: DECK, parts: [
    { shape: 'turned', outline: [[3.1, 0], [3.1, 2.7]], grooves: { n: 20, deep: 0.1 }, color: CREAM },
    { shape: 'box', size: [0.95, 0.12, 2.6], at: [0, -3.1, 1.3], around: 10, round: 0.05, color: RED },
    { shape: 'turned', outline: [[3.5, 2.55], [3.45, 2.75, 0.08], [0.5, 6.4], [0, 6.7]], color: CREAM },
    stripes(3.46, 2.78, 0.5, 6.42),
    { shape: 'turned', outline: [[3.5, 2.1], [3.62, 2.72], [3.4, 2.78]], wave: [20, 0.16], color: '#86cdb8' },
    { shape: 'sphere', size: [0.14], at: [0, -3.68, 2.75], around: 20, ...BULB },
    { shape: 'plate', points: [[-0.95, 0], [0.95, 0], [0.55, 1.5], [0, 2.1], [-0.55, 1.5]], size: [0.1], at: [0, -3.28, 0.05], rot: [UP, 0, 0], round: 0.05, color: '#2c1a30' },
    { shape: 'plate', points: [[0.18, 2.1], [1.05, 1.9], [1.1, 0], [0.75, 0], [0.7, 1.1]], size: [0.2], at: [0, -3.4, 0.05], rot: [UP, 0, 0], mirror: true, round: 0.08, color: '#f5cf74' },
    { shape: 'sphere', size: [0.3], at: [0, 0, 6.75], ...GOLD },
    ...flag(6.8, '#8fbfe0'),
  ],
});
const booth = () => ({
  id: 'booth', x: 53.5, y: 95.8, z: DECK, parts: [
    { shape: 'box', size: [2.9, 2.6, 1.7], at: [0, 0, 0.85], round: 0.12, color: '#86cdb8', finish: 'planks' },
    { shape: 'box', size: [3.3, 3, 0.25], at: [0, 0, 1.8], round: 0.1, color: CREAM },
    { shape: 'box', size: [2.5, 2.2, 1.7], at: [0, 0.1, 2.7], round: 0.08, color: '#40233f', emissive: '#ffb84a', glow: 0.25 },
    { shape: 'box', size: [0.2, 0.2, 1.8], at: [1.25, -1.15, 2.7], mirror: true, round: 0.05, color: CREAM },
    { shape: 'box', size: [3.4, 3.1, 0.3], at: [0, 0, 3.7], round: 0.12, color: RED },
    { shape: 'plate', points: [[-1.55, 0], [1.55, 0], [1.55, 0.75], [0, 1.25], [-1.55, 0.75]], size: [0.25], at: [0, -1.4, 3.85], rot: [UP, 0, 0], round: 0.1, color: CREAM, relief: { text: 'TICKETS', size: 0.5, at: [0, 0.45], ink: RED } },
    { shape: 'cyl', size: [0.34, 0.34, 0.12], at: [-0.5, -1.2, 2], round: 0.04, ...GOLD },
    { shape: 'sphere', size: [0.13], at: [1.5, -1.6, 3.7], mirror: true, ...BULB },
  ],
});
const balloons = () => ({
  id: 'balloons', x: 2.5, y: 95.6, z: DECK, parts: [
    { shape: 'turned', outline: [[0.9, 0], [0.9, 0.3, 0.1], [0.35, 0.6], [0.2, 1.4]], color: RED },
    ...[[0, 0, 5.9], [-1, 0.2, 5.1], [1, 0.1, 5.2], [0.1, -0.8, 4.4], [-0.5, 0.9, 6.9], [0.8, 0.9, 6.7]].flatMap(([x, y, z], i) => [
      { shape: 'sphere', size: [0.86, 0.86, 1.02], at: [x, y, z], color: [...PASTEL, RED, CREAM][i], roughness: 0.18 },
      { shape: 'cone', size: [0.16, 0.24], at: [x, y, z - 1.08], color: [...PASTEL, RED, CREAM][i] },
      { shape: 'rod', points: [[x, y, z - 1.1], [x * 0.4, y * 0.4, 2.8], [0, 0, 1.3]], size: [0.035], color: CREAM },
    ]),
  ],
});

const HORSE = [[-1.15, 0.5], [-0.95, 0.95], [-0.3, 0.98], [0.25, 1], [0.5, 1.45], [0.72, 1.78], [0.95, 1.62], [1.32, 1.25], [1.2, 1.06], [0.9, 1.14], [0.75, 0.75], [1.18, 0.5], [1.02, 0.02], [0.82, 0.08], [0.85, 0.42], [0.4, 0.42], [-0.35, 0.45], [-0.5, 0.1], [-1.02, -0.05], [-1, 0.14], [-0.72, 0.3], [-0.8, 0.6]];
/** Six horses that go round a bumper, high enough for a ball to roll through under them. */
const carousel = (x, y) => ({
  id: 'carousel', x, y, z: 3.75, spin: 0.55, parts: [
    { shape: 'turned', outline: [[2.0, 0], [2.05, 0.3, 0.08], [1.9, 0.45], [1.9, 0.9], [2.15, 1.1, 0.08], [0.25, 2.3], [0, 2.4]], color: CREAM },
    stripes(2.14, 1.14, 0.25, 2.32),
    { shape: 'sphere', size: [0.26], at: [0, 0, 2.5], ...GOLD },
    { shape: 'sphere', size: [0.13], at: [0, -2.14, 1.02], around: 12, ...BULB },
    { shape: 'plate', points: [[0, 0.32], [0.28, 0], [0, -0.32], [-0.28, 0]], size: [0.1], at: [0, -1.93, 0.68], rot: [UP, 0, 0], around: 10, round: 0.03, color: '#8fbfe0' },
    { shape: 'torus', size: [4.3, 0.12], rot: [UP, 0, 0], ...GOLD },
    ...turn(6, (a, i) => {
      const at = (r, z) => [r * Math.cos(a), r * Math.sin(a), z];
      return [
        { shape: 'rod', points: [at(1.9, 0.12), at(4.3, 0)], size: [0.09], ...GOLD },
        { shape: 'rod', points: [at(4.3, 0), at(4.3, 2.5)], size: [0.07], ...GOLD },
        { shape: 'sphere', size: [0.15], at: at(4.3, 2.55), ...GOLD },
        { shape: 'plate', points: HORSE, size: [0.5], at: at(4.3, 0.3), rot: [UP, a + UP, 0], round: 0.2, color: i % 2 ? '#fffaf0' : '#f7e3c4' },
        { shape: 'plate', points: [[-0.45, 0.55], [0.35, 0.55], [0.3, 1.1], [-0.4, 1.08]], size: [0.62], at: at(4.3, 0.3), rot: [UP, a + UP, 0], round: 0.1, color: PASTEL[i % 4] },
        { shape: 'plate', points: [[0.22, 0.95], [0.62, 1.82], [0.42, 1.7], [0, 1.02]], size: [0.62], at: at(4.3, 0.3), rot: [UP, a + UP, 0], round: 0.06, color: RED },
      ];
    }),
  ],
});

const fortune = () => ({
  id: 'fortune', x: 41.6, y: 66.6, z: 4.3,
  base: [
    { shape: 'cyl', size: [0.38, 0.3, 4], at: [0, 0.35, -2.2], color: CREAM },
    { shape: 'turned', outline: [[1.5, -4.3], [1.45, -4, 0.1], [0.5, -3.6]], color: RED },
    { shape: 'plate', points: [[0, -0.55], [0.38, 0.3], [-0.38, 0.3]], size: [0.18], at: [0, 1.35, 2.62], rot: [UP - 0.6, 0, 0], round: 0.06, ...GOLD },
    { shape: 'rod', points: [[0, 0.35, 0], [0, 2.2, 2.3], [0, 1.6, 2.75]], size: [0.13], color: CREAM },
  ],
  parts: [
    { shape: 'plate', points: circle(2.55), size: [0.3], rot: [UP, 0, 0], round: 0.08, color: CREAM },
    ...turn(10, (a, i) => (i % 2 ? [] : [{ shape: 'plate', points: [[0.5 * Math.cos(a), 0.5 * Math.sin(a)], ...[0, 0.16, 0.32, 0.48, 0.628].map((d) => [2.3 * Math.cos(a + d), 2.3 * Math.sin(a + d)])], size: [0.08], at: [0, -0.18, 0], rot: [UP, 0, 0], round: 0.03, color: [RED, '#5fae98', '#e8b23f', '#5b93c0', '#dd6f7c'][i / 2] }])),
    { shape: 'torus', size: [2.5, 0.16], at: [0, -0.12, 0], ...GOLD },
    ...turn(10, (a) => ({ shape: 'sphere', size: [0.14], at: [2.5 * Math.cos(a), -0.32, 2.5 * Math.sin(a)], ...BULB })),
    { shape: 'sphere', size: [0.55, 0.3, 0.55], at: [0, -0.2, 0], ...GOLD },
  ],
});

const TOWER = { x: 2.7, y: 60.4 }; // on top of the housing, where the track ends
const striker = () => [
  { id: 'tower', ...TOWER, z: 2.95, parts: [
    { shape: 'box', size: [2.1, 1.2, 0.5], at: [0, 0, 0.25], round: 0.12, color: RED },
    { shape: 'box', size: [1.5, 0.5, 5.6], at: [0, 0, 3.1], round: 0.12, color: CREAM },
    { shape: 'box', size: [0.3, 0.12, 4.9], at: [0, -0.28, 3.1], round: 0.04, color: PLUM },
    ...[1.3, 2.2, 3.1, 4, 4.9].map((z, i) => ({ shape: 'box', size: [0.42, 0.1, 0.16], at: [0.48, -0.28, z], mirror: true, round: 0.03, color: [...PASTEL, RED][i] })),
    { shape: 'plate', points: turn(5, (a) => [[1.15 * Math.sin(a), 1.15 * Math.cos(a)], [0.5 * Math.sin(a + 0.628), 0.5 * Math.cos(a + 0.628)]]), size: [0.2], at: [0, 0.1, 6.1], rot: [UP, 0, 0], round: 0.06, color: RED },
    { shape: 'turned', outline: [[0.78, 5.6], [0.7, 5.8, 0.06], [0.52, 6.4], [0, 6.6]], ...GOLD },
    { shape: 'sphere', size: [0.16], at: [0, -0.2, 5.55], color: '#7a4a1c', metalness: 0.8, roughness: 0.4 },
  ] },
  { id: 'puck', ...TOWER, z: 3.75, parts: [{ shape: 'box', size: [0.9, 0.35, 0.5], at: [0, -0.5, 0], round: 0.14, color: RED, emissive: RED, glow: 0.4 }] },
];

const MOLES = [[16.5, 50.5], [26, 54], [35.5, 50.5]];
/** The mole lives below the wood; the plugin lifts it with its target. */
const mole = ([x, y], i) => ({ id: 'digger' + (i + 1), x, y, z: -7, parts: [
  { shape: 'turned', outline: [[1.18, 0], [1.24, 0.5], [1.14, 1.3], [0.85, 2, 0.3], [0, 2.35]], color: '#8a5a3c', fade: '#5e3a28', finish: 'fur', roughness: 0.95 },
  { shape: 'sphere', size: [0.66, 0.5, 0.45], at: [0, -0.95, 1.12], color: '#e9b99a' },
  { shape: 'sphere', size: [0.25], at: [0, -1.42, 1.36], color: '#ef7f8c', roughness: 0.3 },
  { shape: 'sphere', size: [0.17], at: [0.4, -0.93, 1.72], mirror: true, color: '#1d1420', roughness: 0.15 },
  { shape: 'box', size: [0.34, 0.12, 0.3], at: [0, -1.3, 0.76], round: 0.05, color: '#ffffff' },
  { shape: 'sphere', size: [0.32, 0.36, 0.22], at: [0.95, -0.8, 0.35], mirror: true, color: '#e9b99a' },
  { shape: 'turned', outline: [[0.62, 2.1], [0.66, 2.22, 0.05], [0.42, 2.3], [0.38, 2.95, 0.08], [0, 3]], color: i === 1 ? RED : '#5b93c0' },
] });

const bunting = () => {
  const at = (u) => [-18 + 36 * u, 0, -2.6 * Math.sin(Math.PI * ((u * 3) % 1 || 0)) * 0.5];
  const cord = Array.from({ length: 37 }, (_, i) => at(i / 36));
  return { id: 'bunting', x: 28, y: 107, z: 6.6, parts: [
    { shape: 'rod', points: cord, size: [0.06], color: CREAM },
    ...Array.from({ length: 18 }, (_, i) => { const [x, , z] = at((i + 0.5) / 18); return { shape: 'plate', points: [[-0.8, 0], [0.8, 0], [0, -1.7]], size: [0.08], at: [x, 0, z], rot: [UP, 0, 0], round: 0.05, color: [...PASTEL, RED][i % 5] }; }),
    ...[-18, 18].map((x) => ({ shape: 'cyl', size: [0.16, 0.16, 7.2], at: [x, 0, -3.5], ...GOLD })),
  ] };
};

// ---- the table --------------------------------------------------------------
const DISC = { x: 23, y: 81.5 };
function table() {
  const t = base({ lane: '#ffcf5a', flash: '#fff0c8', flash2: '#ffc46a' });
  const wall = (id, ...pts) => t.walls.push({ id, mat: 'wood', pts });
  const post = (id, x, y) => t.posts.push({ id, x, y, r: 0.55, mat: 'rubber' });
  // left: the high striker leans on the side wall under a lid of its own, and the first ring toss stands under a roof
  wall('strikerLid', [0, 64], [5.5, 60.9]);
  wall('ringRoofL', [0, 83], [8.4, 78.2]);
  // right: the wheel's stand, with the turnstile lane beside it and the second ring toss on top
  wall('turnWall', [45.2, 55.5], [45.2, 85.3]);
  wall('stand', [45.2, 74.5], [38.3, 66], [38.3, 58.4]);
  wall('standLid', [45.2, 65.9], [38.3, 64.5]);
  wall('ringRoofR', [45.2, 85.3], [35.4, 81]);
  wall('outGuideL', [0, 43], [0.4, 42.3]); // or the left side loses more than its share
  post('pRoofL', 8.1, 77.8);
  post('pTurn', 45.2, 55.5);
  post('pStand', 38.3, 66);
  post('pRoofR', 35.7, 80.5);
  t.captives = [{ id: 'hammer', x: 6.1, y: 48.2, angleDeg: 105, len: 11, points: 100, target: 1000 }];
  t.gallery = [{ id: 'ducks', a: [14, 67], b: [33, 67], count: 4, w: 2.6, speed: 6, points: 300, back: 14 }];
  t.rotos = [{ id: 'wheel', x: 41.6, y: 57.6, angleDeg: 264, faces: [100, 500, 200, 1000, 300, 2000] }];
  t.discs = [{ id: 'platform', ...DISC, r: 7, speed: 20, colors: ['#f29ca3', '#fbf1dc'], points: 100 }];
  t.popups = MOLES.map(([x, y], i) => ({ id: 'mole' + (i + 1), x, y, kind: 'target', r: 1.5, points: 500, secs: 5 }));
  t.bumpers.push(
    { id: 'b1', x: 11, y: 87, r: 2.8, points: 100 },
    { id: 'b2', ...DISC, r: 2.4, points: 100 },
    { id: 'b3', x: 34.4, y: 88.5, r: 2.5, points: 100 },
  );
  t.kickers.push(
    { id: 'ringL', x: 4.7, y: 75, r: 2.5, hold: 0.9, eject: { angleDeg: 292, speed: 90, spread: 0.12 } },
    { id: 'ringR', x: 37.5, y: 77.4, r: 2.5, hold: 0.9, eject: { angleDeg: 256, speed: 90, spread: 0.12 } },
  );
  t.spinners.push({ id: 'turnstile', x: 48.6, y: 63, w: 5.6, h: 2.2, lamp: 'spin' });
  t.standups.push({ id: 'ticket', a: [51.2, 46], b: [51.2, 50.4], mat: 'plastic', points: 500 });
  const move = (id, x, y) => Object.assign(t.lamps.find((l) => l.id === id), { x, y });
  move('mult2', 21, 30.9); move('mult3', 26, 30.1); move('mult5', 31, 30.9); move('extra', 26, 26.9); move('save', 26, 22);
  const arrow = (id, x, y, rotDeg, color) => ({ id, x, y, size: 1.4, shape: 'arrow', color, rotDeg, group: 'shots' });
  t.lamps.push(
    ...storyRing(26, 42, 5.4, ['#5fa8ff']),
    arrow('shotStriker', 10.9, 43.4, 128, '#ff5a4d'),
    arrow('shotRingL', 9.6, 69.5, 125, '#ffb347'),
    arrow('shotRingR', 35.2, 70.6, 74, '#ffb347'),
    arrow('shotDucks', 23, 62.3, 90, '#ffe14a'),
    arrow('shotWheel', 40.9, 52.8, 84, '#7dff9a'),
    arrow('shotTurn', 48.6, 53, 90, '#6ad5ff'),
    { id: 'spin', x: 48.6, y: 58.6, size: 1.1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotMole', x: 26, y: 50.3, size: 1.1, shape: 'circle', color: '#ff8fb0', group: 'shots' },
    { id: 'brass', x: 23, y: 72, size: 1.3, shape: 'star', color: '#ffd24a', group: 'shots' },
    { id: 'jackpot', x: 31.4, y: 74, size: 1.2, shape: 'star', color: '#ffe14a', group: 'shots' },
  );
  t.flashers.push({ id: 'flMid', x: 41.7, y: 71.2, z: 2.2, color: '#ffc46a', group: 'mid' });
  t.toys.push(...[...ferris(), bigtop(), booth(), balloons(), carousel(DISC.x, DISC.y), fortune(), ...striker(), ...MOLES.map(mole), bunting()].map(neat));
  return t;
}

const chapter = (id, n, name, intro, goals, more = {}) => ({ id, name, lamp: 'ch' + n, image: `art/chapters/${id}.svg`, intro, time: 50, shotScore: 1000, award: 10000, goals, ...more });

export default {
  manifest: {
    format: 1, id: 'county-fair', name: 'County Fair', version: '1.0.0', order: 50, theme: 'classic',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'The fair at dusk, on a wood-rail machine of the sixties: score reels, bells and an organ waltz. Ducks to shoot, a bell to ring, moles to whack, and a blue ribbon for each of five attractions.',
    plugins: ['plugins/fair.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.7, saucer: { captureSpeed: 450 }, flipper: { upSpeed: 38 }, bumper: { kick: 165 }, sling: { kick: 195 }, nudge: { strength: 28 } },
  table: table(),
  skin: {
    emblem: 'star',
    palette: { bg1: '#f6ead0', bg2: '#4a2c4f', line: '#8c2a2a', accent: '#c9302c', accent2: '#4f9f8c', text: '#5a2130', ui: '#ffc46a' },
    finishes: { cabinet: 'plastic' },
    playfield: { art: 'art/playfield.svg', font: 'Rockwell, "Roboto Slab", Georgia, serif', glow: 0 },
    materials: MAT({
      wall: { color: '#b9783c', roughness: 0.4 }, cabinet: { color: '#efe2c4', roughness: 0.45 }, plastic: { color: '#fbf1dc', roughness: 0.3 }, rubber: { color: '#f7f2e6', roughness: 0.8 }, sling: { color: '#f7f2e6', roughness: 0.7 },
      flipper: { color: '#fbf1dc', roughness: 0.3 }, flipperRubber: { color: '#c9302c' }, post: { color: '#c9302c', roughness: 0.45 }, bumperBody: { color: '#fbf1dc', roughness: 0.35 },
      bumperCap: { color: '#d8433a', roughness: 0.25, emissive: '#ff5a30' }, bumperRing: { color: '#fff3d0' }, target: { color: '#8fbfe0', roughness: 0.4, emissive: '#5fa8ff' }, dropTarget: { color: '#86cdb8', roughness: 0.45 }, ball: { color: '#d3d3d0', roughness: 0.05, metalness: 1 },
    }),
    lighting: {
      background: ['#1b1030', '#54304a'], exposure: 0.71, env: 0.4,
      ambient: { color: '#ffe3c4', intensity: 0.3 }, key: { color: '#fff0d8', intensity: 0.95, pos: [-22, 90, 32] },
      lights: [{ color: '#ffb45e', intensity: 58, pos: [26, 84, 16], distance: 70 }, { color: '#ff9a8a', intensity: 20, pos: [10, 50, 14], distance: 50 }, { color: '#ffcf8a', intensity: 34, pos: [30, 22, 16], distance: 55 }],
      bloom: { strength: 0.25, radius: 0.5, threshold: 1 },
    },
    backbox: { title: 'COUNTY FAIR', art: 'art/backglass.svg', bg: '#2a1838', fg: '#ffc46a', font: 'Rockwell, "Roboto Slab", Georgia, serif', frame: '#b9783c', panel: 'rgba(42,20,44,0.88)', display: { type: 'reels' } },
    sound: {
      style: 'em', root: 60, scale: 'major', bright: 1, reverb: 0.22, bumperPitch: 1.05,
      // the organ on the carousel: an oom-pah-pah of its own, with the little bells of its clockwork
      music: {
        bpm: 172, beats: 3, gain: 0.9,
        band: { lead: 'organ', second: ['musicbox', 0.7], arp: ['whistle', 0.5], pad: ['concertina', 0.55], bass: 'horn', drums: 'drums' },
        parts: {
          vamp: { chords: 'I | I | V7 | V7', pad: '. x x', bass: '1 . . | 5, . .', second: '. . . | 5 6 5 | . . . | 4 5 4' },
          verse: {
            chords: 'I | I | ii | V7 | V7 | V7 | I | I | I | I7 | IV | iv | I | V7 | I | V7',
            lead: '3 #2 3 5 8 5 | 3 - 1 | 4 3 4 6 9 6 | 4 - . | 7, 1 2 4 6 5 | 4 - 2 | 3 4 #4 5 6 5 | 3 - . | 5 #4 5 8 9 8 | b7 - . | 6 #5 6 8 9 8 | b6 - . | 5 8 5 3 1 3 | 2 5 4 2 7, 2 | 1 3 5 | 7 6 5',
            pad: '. x x', bass: '1 . . | 5, . .', drums: { kick: 'x . .', brush: '. x x' },
          },
          turn: {
            chords: 'vi | vi | iii | iii | IV | I | V7 | V7 | vi | vi | II7 | II7 | V | V7 | V7 | V7',
            lead: '6 - 8 | 9 8 6 | 5 - 7 | 7 . . | 6 5 4 | 3 5 8 | 7 6 #5 6 7 6 | 5 . . | 6 - 8 | 9 8 6 | #4 5 6 8 9 6 | #4 - . | 5 6 7 | 9 8 7 | 5 #5 6 #6 7 8 | 9 7 5',
            second: '. . . | . . . | . . . | 5\' 3\' 1\' | . . . | . . . | . . . | 5\' 4\' 2\'',
            pad: '. x x', bass: '1 . . | 5, . .', drums: { kick: 'x . .', brush: '. x x', jingle: 'x . .' },
          },
          ride: {
            chords: 'I | IV | I | V7 | I | IV | V7 | I', lead: '1 3 5 8 5 3 | 4 6 8 9 8 6 | 5 3 5 8 5 3 | 2 4 5 7 5 4 | 3 5 8 9 8 5 | 6 8 9 8 6 4 | 5 7 9 7 5 4 | 3 5 1',
            pad: '. x x', bass: '1 . . | 5, . .', band: { lead: ['whistle', 0.9] }, drums: { kick: 'x . .', brush: '. x x', jingle: '. x x' },
          },
          end: { chords: 'I | V7 | I | I', lead: '5 6 7 8 9 7 | 5 4 2 | 1 3 5 | 8 . .', pad: 'x x x | x x x | x - - | x - -', bass: '1 . . | 5, . . | 1 . . | 1 - -', drums: { kick: 'x . . | x . . | x . . | X . .' } },
          fireworks: {
            chords: 'I | I | IV | IV | II7 | II7 | V7 | V7', lead: "8 7 8 3' 2' 8 | 5 8 3' | 4' 3' 4' 6' 5' 4' | 8 - 6 | #4 6 8 2' 3' 2' | 8 6 #4 | 5 7 2' 4' 3' 2' | 7 - .",
            second: "3' . 3' | . . . | 4' . 4' | . . . | 2' . 2' | . . . | 4' . 4' | 2' 7 5", pad: 'X x x', bass: '1 . 5, | 1 . 5,', band: { lead: ['organ', 1], second: ['musicbox', 0.9] },
            drums: { kick: 'X . .', snare: '. x x', jingle: 'x x x x x x' },
          },
        },
        fill: { snare: 'x x x x X X' },
        play: { wait: 'vamp', play: 'verse turn verse ride', chapter: 'turn ride verse', multi: 'fireworks ride', over: 'end' },
      },
    },
  },
  rules: {
    howTo: ['Ring toss or turnstile: opens a stall.', 'Do what it asks: it pays a blue ribbon.', 'Three ribbons double your end bonus.', 'All five: an extra ball, then fireworks.'],
    game: { balls: 5, replay: 600000, skill: { top1: 1000, top2: 5000, top3: 2500 } },
    shots: {
      ringL: { on: 'kicker', id: 'ringL', lamp: 'shotRingL', name: 'RING TOSS' },
      ringR: { on: 'kicker', id: 'ringR', lamp: 'shotRingR', name: 'RING TOSS' },
      turnstile: { on: 'spinner', lamp: 'shotTurn', name: 'TURNSTILE' },
      duck: { on: 'gallery', id: 'ducks', lamp: 'shotDucks', name: 'DUCKS' },
      clear: { on: 'gallery:clear', id: 'ducks', lamp: 'shotDucks', name: 'DUCKS' },
      bell: { on: 'captive:target', id: 'hammer', lamp: 'shotStriker', name: 'HIGH STRIKER' },
      wheel: { on: 'roto', id: 'wheel', lamp: 'shotWheel', name: 'WHEEL' },
      mole: { on: 'popup', phase: 'hit', lamp: 'shotMole', name: 'WHACK-A-MOLE' },
      ride: { on: 'disc', id: 'platform', name: 'THE CAROUSEL' },
      ticket: { on: 'standup', id: 'ticket', name: 'ADMIT ONE' },
    },
    story: {
      name: 'Blue Ribbons',
      description: 'A ring toss, the turnstile or the ticket opens the next stall. Do what it asks for before it closes and win its blue ribbon. After the five stalls come the fireworks.',
      start: ['ringL', 'ringR', 'turnstile', 'ticket'],
      autoLight: true,
      chapters: [
        chapter('ducks', 1, 'SHOOTING GALLERY', ['STEP RIGHT UP', 'SHOOT FIVE DUCKS'], [{ shot: 'duck', count: 5, say: 'SHOOT THE DUCKS' }]),
        chapter('striker', 2, 'HIGH STRIKER', ['TEST YOUR STRENGTH', 'RING THE BELL'], [{ shot: 'bell', count: 1, say: 'RING THE BELL' }]),
        chapter('wheel', 3, 'WHEEL OF FORTUNE', ['ROUND SHE GOES', 'SPIN THE WHEEL TWICE'], [{ shot: 'wheel', count: 2, say: 'SPIN THE WHEEL' }]),
        chapter('rings', 4, 'RING TOSS', ['THREE FOR A DIME', 'A RING ON EITHER SIDE'], [{ shot: 'ringL', count: 1, say: 'LEFT RING TOSS' }, { shot: 'ringR', count: 1, say: 'RIGHT RING TOSS' }]),
        chapter('moles', 5, 'WHACK-A-MOLE', ['HERE THEY COME', 'WHACK FOUR MOLES'], [{ shot: 'mole', count: 4, say: 'WHACK THE MOLES' }]),
      ],
      finale: {
        id: 'best', name: 'BEST IN SHOW', lamp: 'finale', image: 'art/chapters/best.svg', intro: ['FIREWORKS', 'LIT SHOTS ARE JACKPOTS'], time: 50,
        jackpot: { shots: ['clear', 'bell', 'wheel', 'ringL', 'ringR'], value: 20000, step: 4000 },
        onStart: [{ gi: 0.45, color: '#8f7fff' }, { ballSave: 20 }], every: { sec: 1.8, do: [[{ sound: 'rocket' }, { flash: 'all', dur: 0.3 }], [{ show: 'sparkle', dur: 1 }], [{ sound: 'rocket' }, { show: 'radial', dur: 1.2, x: 23, y: 81 }]] }, onEnd: [{ gi: 1 }],
      },
    },
  },
  files: {
    'plugins/fair.js': `// County Fair's own plugin: the moles, the ribbons, the brass ring, and everything that turns.
const MOLES = ['mole1', 'mole2', 'mole3'];
export default {
  id: 'fair',
  name: 'The Fairground',
  kind: 'feature',
  description: 'Moles pop up all evening. Three ribbons double the end bonus, all five are worth an extra ball. Every fifth ride on the carousel catches the brass ring.',
  setup(api) {
    const own = () => api.own(() => ({ ribbons: 0, rides: 0, ring: 2000, due: 0 }));
    const rnd = () => api.physics.rand();
    let whack = false;
    let wait = 3;
    let last = -1;
    // ---- rules
    const double = () => {
      if (own().ribbons < 3 || api.state.bonusMult > 1) return;
      api.state.bonusMult = 2;
      api.lamps.set('mult2', true);
    };
    const brass = () => { if (own().rides % 5 === 4) api.lamps.blink('brass', 4); else api.lamps.set('brass', false); };
    api.on('chapter', (e) => {
      whack = e.id === 'moles' && e.phase === 'start';
      if (whack) wait = 0;
      if (e.phase !== 'complete' || e.id === 'best') return;
      const n = ++own().ribbons;
      api.audio.play('ribbon');
      if (n === 3) {
        double();
        api.after(2.9, () => api.hud.message('THREE RIBBONS  DOUBLE BONUS', 2200, 4));
      }
      if (n === 5) api.after(2.9, () => api.ball.extra());
    });
    api.on('ball:ready', () => { double(); brass(); });
    api.on('player', () => { whack = false; });
    api.on('disc', (e) => {
      push = 5;
      const me = own();
      if (api.state.tilted || api.game.t < me.due) return; // a ball that dances round the bumper is on one ride
      me.due = api.game.t + 2;
      api.score.bonus(100);
      if (++me.rides % 5 === 0) {
        api.score.add(me.ring, 'brass ring', { x: e.x, y: e.y });
        api.hud.message('BRASS RING  ' + me.ring.toLocaleString(), 1800, 3);
        api.audio.play('ribbon');
        api.lamps.show('sparkle', { dur: 0.9 });
        me.ring = Math.min(5000, me.ring + 500);
      }
      brass();
    });
    // the moles come up one at a time, and in the chapter as fast as they can
    api.onFrame(({ dt }) => {
      if (api.state.mode !== 'play' || api.state.tilted || (wait -= dt) > 0) return;
      const down = MOLES.filter((id, i) => i !== last && !api.part(id).state.up);
      wait = whack ? 0.9 : 5 + 4 * rnd();
      if (down.length < (whack ? 1 : 2)) return;
      const id = down[Math.floor(rnd() * down.length)];
      last = MOLES.indexOf(id);
      api.part(id).on({ secs: whack ? 7 : 5 });
    });
    // ---- what turns and moves
    let push = 0;
    let ride = 0;
    let wheel = 0;
    let luck = 0;
    let puck = 0;
    let up = 0;
    api.on('roto', () => { luck = 16; });
    api.on('captive', (e) => { up = Math.max(up, Math.min(17, e.speed * 0.1)); });
    api.on('captive:target', () => { up = 28; api.audio.play('gong'); });
    api.on('gallery', () => api.audio.play('quack'));
    api.on('popup', (e) => { if (e.phase === 'hit') api.audio.play('squeak'); });
    api.onFrame(({ dt, t }) => {
      ride += push * dt;
      push *= Math.exp(-0.7 * dt);
      api.fx.toy('carousel', (c) => { c.rotation.y = ride; });
      const a = t * 0.22;
      api.fx.toy('ferris', (c) => { c.rotation.z = a; });
      for (let i = 0; i < 8; i++) {
        const w = a + (i * Math.PI) / 4;
        api.fx.toy('cabin' + (i + 1), (c) => { c.position.set(${HUB.r} * Math.cos(w), ${HUB.r} * Math.sin(w), 0); c.rotation.z = 0.12 * Math.sin(t * 1.7 + i); });
      }
      wheel -= luck * dt;
      luck *= Math.exp(-1.1 * dt);
      api.fx.toy('fortune', (c) => { c.rotation.x = -0.6; c.rotation.z = wheel; });
      puck = Math.max(0, Math.min(4.3, puck + up * dt));
      up = puck > 0 || up > 0 ? up - 42 * dt : 0;
      if (puck === 0 && up < 0) up = 0;
      api.fx.toy('puck', (c) => { c.position.y = puck; });
      MOLES.forEach((id, i) => {
        const z = api.part(id).state?.z || 0;
        api.fx.toy('digger' + (i + 1), (c) => { c.position.y = z > 0.02 ? 7 - 3.4 + 6 * z : 0; c.rotation.y = 0.25 * Math.sin(t * 5 + i); });
      });
    });
    // ---- voices
    api.audio.define('gong', (a) => {
      a.bell({ f: 1180, dur: 1.6, gain: 0.22 });
      a.tone({ f: a.note(9, 1), dur: 0.9, gain: 0.12, type: 'sine' });
    });
    api.audio.define('quack', (a) => {
      a.tone({ f: 480, f2: 330, dur: 0.11, gain: 0.1, type: 'sawtooth' });
      a.ring({ f: 2300, dur: 0.18, gain: 0.12 });
    });
    api.audio.define('squeak', (a) => a.tone({ f: 620, f2: 1250, dur: 0.12, gain: 0.14, type: 'triangle' }));
    api.audio.define('ribbon', (a) => [1, 3, 5, 8, 5, 8].forEach((n, i) => a.tone({ f: a.note(n - 1, 1), dur: 0.3, gain: 0.13, type: 'triangle', t: i * 0.1 })));
    api.audio.define('rocket', (a) => {
      a.tone({ f: 420, f2: 1500, dur: 0.5, gain: 0.05, type: 'sine' });
      a.noise({ dur: 0.5, gain: 0.3, type: 'lowpass', f: 900, f2: 120, t: 0.5 });
      a.noise({ dur: 0.7, gain: 0.08, type: 'highpass', f: 4000, t: 0.55 });
    });
    return () => {
      for (const id of MOLES) api.part(id).off();
      api.lamps.set('brass', false);
      ['digger1', 'digger2', 'digger3'].forEach((id) => api.fx.toy(id, (c) => { c.position.y = 0; }));
    };
  },
};
`,
  },
};
