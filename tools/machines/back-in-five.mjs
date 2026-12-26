// BACK IN FIVE MINUTES: a small shop that stands a little outside ordinary time. The card in its door has said "back in five
// minutes" for as long as anyone remembers, and the same five minutes keep coming round. Mr Halfpast, who keeps it, is always
// just out; his cat Meanwhile is always in two places at once. A pocket watch is let into the cobbles of the alley beside the
// shop, where the back stairs and the way round the block both come down: whoever rolls over it while it is wound meets
// themselves coming the other way. The last eight seconds happen again, three times over, and everything they hit is hit again
// and counts.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';

const C = {
  ink: '#0d0b1f', night: '#17123a', plum: '#2a1d4a', violet: '#7b5cff', lilac: '#b9a8ff', brass: '#d8a94e', gold: '#ffd98a',
  bone: '#efe6cf', rose: '#ff9ad0', mint: '#8fe9d2', amber: '#ffb347', ghost: '#9fe8ff', red: '#a5142c', sun: '#ffd76a',
};
const UP = Math.PI / 2; // stands a plate up, facing the player
const WATCH = { x: 48.7, y: 56.4, r: 2.4 }; // the pocket watch, let into the cobbles of the alley
const SPRING = { x: 26, y: 28.2, r: 3.4 }; // the mainspring, which winds a lost ball back
const COUNTER = { x: 26.6, y: 62.6 };
const CAT = { x: 38, y: 60.5 };
const NEST = [[17.8, 78.2], [24.6, 86.6], [31.6, 78.4]]; // three clocks that do not agree
// the wall beside the stairs, where the spare keys hang: from a up to b, with the keys on the side that faces the flippers
const KEYS = (() => {
  const [a, b] = [[15.4, 54.2], [18.1, 65.4]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { a, b, dir, out: [dir[1], -dir[0]] };
})();
// The shop clock hangs at the back and leans, so that the player looks straight at it. The plugin puts the hands on it.
const FACE = { x: 26, y: 102.6, z: 8.8, lean: r1(Math.PI / 2 - 0.55), r: 3.9 };

// ---- what stands about in the shop ---------------------------------------------------------------------------------------
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const brass = { color: '#dba24a', metalness: 0.94, roughness: 0.3 };
const gold = { color: '#ffc864', metalness: 0.94, roughness: 0.22 };
const fur = { color: '#1c1733', roughness: 0.9 };
const paper = { color: C.bone, roughness: 0.6 };
/** The pieces of a figure, k times as big. */
const scaled = (pieces, k) => pieces.map((p) => ({
  ...p,
  size: p.size && [].concat(p.size).map((v) => v * k),
  at: p.at && p.at.map((v) => v * k),
  outline: p.outline && p.outline.map((q) => q.map((v) => v * k)),
  points: p.points && p.points.map((q) => q.map((v) => v * k)),
}));

/** Meanwhile, the shop cat: she sits and looks at you, one eye green and one amber. */
const catParts = [
  { shape: 'turned', outline: [[0, 0.3], [1.45, 0.3], [1.62, 0.9, 0.5], [1.3, 2.1, 0.6], [0.78, 2.9, 0.3], [0, 3]], ...fur },
  { shape: 'sphere', size: [0.98, 0.9, 0.88], at: [0, -0.25, 3.45], ...fur },
  { shape: 'cone', size: [0.36, 0.8], at: [0.56, -0.2, 4.32], rot: [0, 0.28, 0], ...fur },
  { shape: 'cone', size: [0.36, 0.8], at: [-0.56, -0.2, 4.32], rot: [0, -0.28, 0], ...fur },
  { shape: 'sphere', size: [0.21, 0.09, 0.25], at: [0.38, -1.06, 3.56], color: C.mint, emissive: C.mint, glow: 1.3, roughness: 0.2 },
  { shape: 'sphere', size: [0.21, 0.09, 0.25], at: [-0.38, -1.06, 3.56], color: C.amber, emissive: C.amber, glow: 1.3, roughness: 0.2 },
  { shape: 'sphere', size: [0.62, 0.3, 0.8], at: [0, -1.22, 1.75], ...paper },
  { shape: 'sphere', size: [0.3, 0.26, 0.2], at: [0.5, -1.5, 0.5], mirror: true, ...paper },
  { shape: 'rod', points: [[1.2, 0.5, 0.55], [2, 0.2, 0.6], [2.25, -0.6, 0.8], [1.9, -1.1, 1.3]], size: [0.22], ...fur },
];
const plinth = [{ shape: 'turned', outline: [[0, 0], [1.75, 0], [1.8, 0.14, 0.05], [1.6, 0.3, 0.08], [0, 0.34]], ...brass }];
const cat = (id, x, y, more = {}, k = 1) => neat({ id, x, y, ...more, base: scaled(plinth, k), parts: scaled(catParts, k) });

/** The bell on the counter: it stands at the back of the counter, so a ball that comes in hard rings it before it settles. */
const bell = (x, y) => neat({
  id: 'bell', x, y, r: 1.15, points: 250,
  base: [{ shape: 'turned', outline: [[0, 0], [1.25, 0], [1.3, 0.12, 0.04], [1.1, 0.26, 0.06], [0, 0.28]], color: '#241a3c', roughness: 0.5 }],
  parts: [
    { shape: 'turned', outline: [[0, 0.25], [1.12, 0.25], [1.16, 0.42, 0.05], [1, 0.95, 0.3], [0.55, 1.4, 0.3], [0.13, 1.55, 0.1], [0.13, 1.8], [0.22, 1.85, 0.04], [0.22, 2, 0.05], [0, 2.05]], ...gold },
  ],
});

/** The card from the door, on a post in the top right corner. */
const doorSign = (x, y) => neat({
  id: 'doorsign', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.5, 0], [1.55, 0.2, 0.06], [1.2, 0.45, 0.1], [0.3, 0.62, 0.1], [0.2, 6.6], [0.34, 6.7, 0.05], [0.34, 6.95, 0.05], [0, 7.05]], ...brass },
    { shape: 'rod', points: [[0, 0, 6.4], [-5.3, 0, 6.4]], size: [0.12], ...brass },
    { shape: 'rod', points: [[-1.3, -0.05, 6.4], [-1.3, -0.05, 5.6]], size: [0.04], color: C.bone },
    { shape: 'rod', points: [[-4.7, -0.05, 6.4], [-4.7, -0.05, 5.6]], size: [0.04], color: C.bone },
  ],
  parts: [
    { shape: 'plate', points: [[-2.3, -1.25], [2.3, -1.25], [2.3, 1.25], [-2.3, 1.25]], size: [0.16], at: [-3, -0.1, 4.45], rot: [UP - 0.12, 0, 0], round: 0.1, ...paper,
      relief: [{ text: 'BACK IN', size: 0.72, at: [0, 0.48], ink: C.ink }, { text: '5 MINUTES', size: 0.6, at: [0, -0.5], ink: C.red }] },
  ],
});

/** Mr Halfpast's coat and hat, on the stand in the top left corner. He cannot have gone far. */
const coatStand = (x, y) => neat({
  id: 'coatstand', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.6, 0], [1.65, 0.2, 0.06], [1.2, 0.5, 0.12], [0.32, 0.7, 0.1], [0.2, 7.2], [0.36, 7.35, 0.08], [0.2, 7.6, 0.08], [0, 7.7]], ...brass },
    { shape: 'rod', points: [[0, 0, 6.5], [0.9, 0, 6.9]], size: [0.09], around: 4, ...brass },
    { shape: 'turned', outline: [[0.2, 2.3], [1.2, 2.3, 0.2], [1.05, 4.4, 0.3], [0.8, 5.9, 0.3], [0.3, 6.5, 0.1]], at: [0.5, -0.45, 0], grooves: { n: 9, deep: 0.1 }, color: '#3a2a6a', roughness: 0.95 },
    { shape: 'cyl', size: [1.02, 1.02, 0.08], at: [-0.1, -0.2, 7.74], color: '#15122a', roughness: 0.8 },
    { shape: 'sphere', size: [0.62, 0.62, 0.52], at: [-0.1, -0.2, 8.02], color: '#15122a', roughness: 0.8 },
    { shape: 'torus', size: [0.62, 0.05], at: [-0.1, -0.2, 7.86], rot: [UP, 0, 0], color: C.red, roughness: 0.6 },
  ],
});

/** The shop clock: five minutes on its dial and no more. Whatever it shows, the one in its window ticks to another beat. */
const shopClock = () => neat({
  id: 'clock', x: FACE.x, y: FACE.y, z: FACE.z, hum: 0.03,
  light: { node: 'face', color: '#ffe2b0', level: 0.45, reach: 30 },
  nodes: [
    { id: 'face', rot: [FACE.lean, 0, 0], parts: [
      { shape: 'cyl', size: [4.5, 4.5, 0.8], at: [0, 0, -0.45], seg: 48, ...brass },
      { shape: 'ring', size: [4.2, 0.62, 0.42], at: [0, 0, 0.08], seg: 48, ...gold, relief: [{ ticks: 60, from: 0.1, to: 0.3, big: 12, ink: C.ink }] },
      { shape: 'cyl', size: [FACE.r, FACE.r, 0.12], at: [0, 0, 0.02], seg: 48, lay: 'top', color: C.bone, roughness: 0.55, emissive: '#fff0c8', glow: 0.3,
        relief: [{ ticks: 25, from: 3.2, to: 3.7, big: 5, wide: 0.07, ink: C.ink }, { circle: 3.78, ink: C.ink }, { names: ['5', '1', '2', '3', '4'], r: 2.5, size: 1.05, ink: C.ink }, { text: 'MINUTES', size: 0.42, at: [0, -1.1], ink: C.red }] },
      { shape: 'sphere', size: [0.42], at: [3.4, 3.4, -0.3], mirror: true, ...gold },
      { shape: 'cone', size: [0.5, 1.3], at: [0, 4.9, -0.3], rot: [UP, 0, 0], ...gold },
    ], nodes: [
      { id: 'escape', at: [0, 1.45, 0.1], move: [{ tick: 15, sec: 1 }], parts: [{ shape: 'gear', size: [0.6, 0.1], teeth: 15, rake: 0.25, spokes: 5, hole: 0.1, ...gold }] },
      { id: 'bob', at: [0, -1.55, 0.1], move: [{ swing: 0.5, sec: 1.25, axis: 'z' }], parts: [
        { shape: 'box', size: [0.1, 1.3, 0.05], at: [0, -0.65, 0], ...brass },
        { shape: 'cyl', size: [0.36, 0.36, 0.1], at: [0, -1.35, 0.02], seg: 20, ...gold },
      ] },
    ] },
  ],
  poses: {
    ring: { sec: 0.25, bounce: 0.7, speed: 6, glow: 1.6, nodes: { face: { scale: 1.06 } } },
    fast: { sec: 0.6, speed: 3, glow: 1.3 },
    open: { sec: 0.8, bounce: 0.5, speed: 7, glow: 1.8 },
  },
});

/** A dial on each bumper, every one of them sure of another time. */
const dials = () => {
  const mid = { x: 24.6, y: 81 };
  const rates = [[0.9, -0.11], [-1.7, 0.21], [2.6, 0.33]];
  return neat({
    id: 'dials', x: mid.x, y: mid.y, z: 3.72, hum: 0,
    nodes: NEST.flatMap(([x, y], i) => {
      const at = [x - mid.x, y - mid.y];
      return [
        { id: 'dial' + (i + 1), at: [...at, 0], parts: [
          { shape: 'cyl', size: [1.72, 1.72, 0.1], seg: 36, lay: 'top', color: C.bone, roughness: 0.5, emissive: '#fff0c8', glow: 0.4, relief: [{ ticks: 12, from: 1.15, to: 1.5, wide: 0.09, ink: C.ink }, { circle: 1.58, ink: C.ink }] },
          { shape: 'ring', size: [1.8, 0.24, 0.16], seg: 36, ...gold },
        ] },
        { id: 'long' + (i + 1), at: [...at, 0.1], move: [{ spin: rates[i][0] }], parts: [{ shape: 'box', size: [0.12, 1.3, 0.05], at: [0, 0.5, 0], round: 0, color: C.ink, roughness: 0.5 }] },
        { id: 'short' + (i + 1), at: [...at, 0.16], move: [{ spin: rates[i][1] }], parts: [{ shape: 'box', size: [0.2, 0.86, 0.05], at: [0, 0.32, 0], round: 0, color: C.red, roughness: 0.5 }, { shape: 'cyl', size: [0.16, 0.16, 0.1], seg: 10, ...gold }] },
      ];
    }),
  });
};

const table = (() => {
  const t = base({ lane: C.gold, flash: C.bone, flash2: C.lilac });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // round the block: up the left side, over the top, and down into the cupboard on the right
  wall('blockWall', [[8, 49.6], [7, 55.5], [7, 78]], { style: 'wire' });
  post('pBlock', [8, 49.6]);
  post('pBlockTop', [7, 78]);
  t.rollovers.push({ id: 'block', x: 3.5, y: 70, r: 1.3, w: 6.4, kind: 'lane' });
  wall('outGuideL', [[0, 43.5], [0.4, 42.8]]); // a nub: without it everything that comes back down the block is lost, with more of it nothing is

  // the back stairs: up between the block and their own wall, over the clocks, and into the cupboard as well.
  // The spare keys hang on that wall, which leans: both flippers see them, and a shot at the clocks brushes past them
  wall('stairGuide', [KEYS.a, KEYS.b]);
  wall('stairSide', [KEYS.a, [13.5, 57.6], [13.2, 66.8]]); // no ball gets between that wall and the stairs
  wall('stairBack', [[7, 68.6], KEYS.b]); // leads what comes from above around the low end of the stairs
  post('pStair', KEYS.a);
  t.ramps.push({
    id: 'stairs', entry: { x: 11.7, y: 53.2, r: 3, minSpeed: 8 }, width: 4.4, styles: [[0, 'ramp'], [5, 'wire']], points: 3000,
    path: [[11.6, 51.5, 0.15], [10.6, 57.5, 1.5], [10.2, 65, 3.6], [10.2, 73, 4.8], [10.8, 80.5, 5.3], [14, 87.5, 6], [21, 91, 6.8], [29, 91.3, 6.65], [37, 91, 6.5], [43, 92.2, 5.8], [47.4, 94, 4.8], [49.8, 93.2, 4], [49.95, 90.6, 3.4]],
    exit: { maxSpeed: 40, spread: 0 }, // it sets the ball down just above the mouth of the cupboard: any further and it would land on the cover
  });

  // the counter: a cup of wood with the bell at its back
  wall('counterTop', [[22.2, 57.6], [22.8, 65.6], [26.6, 70.4], [30.4, 65.6], [31, 57.6]], { mat: 'wood' });
  post('pCounterL', [22.2, 57.6]);
  post('pCounterR', [31, 57.6]);
  t.kickers.push({ id: 'counter', ...COUNTER, r: 2.5, hold: 0.9, captureSpeed: 450, eject: { angleDeg: 261, speed: 120, spread: 0.05 } });

  // the alley: under the cupboard, past the sign in the door and over the watch, and out at the right flipper
  wall('alleyWall', [[45.4, 53.6], [45.4, 69.4], [48.1, 73.8]], { style: 'wire' });
  wall('alleyGuide', [[52, 54], [49.4, 48.4], [48.7, 46.6]]); // sends what comes down the alley past the sling to the right flipper
  post('pAlley', [45.4, 53.6]);
  t.spinners.push({ id: 'sign', x: 48.7, y: 62, w: 6.2, h: 2.2, lamp: 'spin' });
  t.locks = [{ id: 'cupboard', x: 50.05, y: 84.5, path: [[50.05, 82], [50.05, 73.6]], size: 2, exit: { angleDeg: 268, speed: 90 } }];
  t.echoes = [{ id: 'watch', ...WATCH, sec: 8, loops: 3, most: 3, wait: 3, points: 1000, meet: 2000, color: C.ghost, colors: [C.ghost, C.rose, C.sun] }];

  const keyAt = (i, along, out) => [r1(KEYS.a[0] + KEYS.dir[0] * (0.2 + i * 3.8 + along) + KEYS.out[0] * out), r1(KEYS.a[1] + KEYS.dir[1] * (0.2 + i * 3.8 + along) + KEYS.out[1] * out)];
  for (let i = 0; i < 3; i++) t.drops.push({ id: 'key' + (i + 1), bank: 'A', a: keyAt(i, 0, 0.5), b: keyAt(i, 3.3, 0.5), points: 250 });
  t.standups.push({ id: 'tag1', a: [44.7, 55.2], b: [44.7, 59.2], mat: 'plastic', points: 500 }, { id: 'tag2', a: [44.7, 60.4], b: [44.7, 64.4], mat: 'plastic', points: 500 });
  NEST.forEach(([x, y], i) => t.bumpers.push({ id: 'clock' + (i + 1), x, y, r: 2.8, points: 100 }));
  t.clocks = [{ id: 'spring', ...SPRING, back: 2.5, color: C.gold }];
  t.magnasaves = [{ id: 'doorstop', x: 8.6, y: 41, r: 7 }];

  for (const [id, x, y] of [['mult2', 21, 40.6], ['mult3', 26, 41.4], ['mult5', 31, 40.6], ['extra', 14.6, 29.4], ['save', 26, 16.4]]) Object.assign(lamp(id), { x, y });
  const shot = (id, x, y, rotDeg, color, more) => ({ id, x, y, size: 1.3, shape: 'arrow', color, rotDeg, group: 'shots', ...more });
  t.lamps.push(
    ...[0, 1, 2].map((i) => { const [x, y] = keyAt(i, 1.65, 2.3); return { id: 'dropA' + (i + 1), x, y, size: 0.8, shape: 'circle', color: C.gold, group: 'drops' }; }),
    shot('shotKeys', 20.6, 56.4, 166, C.gold, { size: 1.1 }),
    shot('shotBlock', 4, 54.5, 94, C.mint),
    shot('shotStairs', 13.1, 46.4, 100, C.amber),
    shot('shotCounter', 26.6, 55.6, 90, C.rose, { size: 1.35 }),
    shot('shotCat', 37.6, 54.4, 88, C.mint, { size: 1.2 }),
    shot('shotTags', 42.2, 57.2, 0, C.lilac, { size: 1.05 }),
    { id: 'spin', x: 48.7, y: 69, size: 0.9, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotClocks', x: 24.7, y: 80.6, size: 1.2, shape: 'star', color: C.amber, group: 'shots' },
    shot('shotWatch', 46.6, 49.4, 76, C.ghost, { size: 1 }),
    ...[46.9, 48.7, 50.5].map((x, i) => ({ id: 'you' + (i + 1), x, y: 65.6, size: 0.7, shape: 'circle', color: [C.ghost, C.rose, C.sun][i], group: 'echoes' })),
    { id: 'jackpot', x: 26.6, y: 47.6, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(SPRING.x, SPRING.y, 6.6, [C.lilac, C.amber, C.gold, C.ghost, C.rose]),
  );
  t.flashers.push({ id: 'flMid', x: 26.6, y: 73.6, z: 2.6, color: C.rose, group: 'mid' });
  t.contraptions = [shopClock(), dials()];
  t.toys.push(cat('cat', CAT.x, CAT.y, { r: 1.7, points: 750 }), cat('catToo', 50.05, 78.6, { z: 2.95 }, 0.72), bell(26.6, 68.2), doorSign(51.6, 103.2), coatStand(4.6, 103.2));
  return t;
})();

// ---- five beats in every bar, of course: a musical box over the ticking, and a second voice that comes a little late
const MUSIC = {
  bpm: 138, beats: 5, echo: 1.5,
  band: { lead: 'musicbox', second: ['theremin', 0.45], arp: ['glass', 0.4], pad: ['choir', 0.4], bass: 'contrabass', drums: 'drums' },
  parts: {
    shut: { chords: 'i | i | iv | i', arp: '1 . . 5 . | 1 . . 3 .', drums: { tick: 'x o o x o' } },
    street: {
      chords: 'i | i | VI | V7 | i | iv | bII | V7',
      lead: `1 . 3 5 . | 4 3 1 . 7, | 6, . 1 3 . | 2 - #7, . . | 1 . 3 5 . | 6 5 4 . 1' | b2' . 1' 6 . | 5 - #7 - .`,
      second: '. | . | . | . | 5 - - 3 - | 4 - - 6 - | 4 - - b2 - | 2 - - - .',
      arp: '1 . 5 8 . | 1 . 5 3 .', bass: '1 . . 5 . | 1 . . 3 .',
      drums: { tick: 'x o o x o', kick: 'x . . x .', brush: '. . x . x' },
    },
    shop: {
      chords: 'i | VII | VI | V7 | i | VII | iv | V7',
      lead: `5 . 3 . 1 . 3 5 . . | 4 . 2 . 7, . 2 4 . . | 3 . 1 . 6, . 1 3 . . | 2 . #7, . 5, . #7, 2 . . | 5 . 3 . 1 . 3 5 1' . | 7 . 5 . 2 . 4 7 . . | 6 . 4 . 1 . 4 6 . 5 | 4 . 2 . #7, . . . 5, .`,
      arp: '1 . 3 . 5 . 8 . 5 .', pad: 'o - - - -', bass: '1 . . 5 . | 1 . . 1 5',
      drums: { tick: 'x o o x o', kick: 'x . . . .', brush: '. . x . x', rim: '. . . x .' },
    },
    minute: { // a chapter: the clock is running
      chords: 'i | i | bII | i | iv | iv | V7 | V7',
      lead: `1 1 . 3 . 5 . 3 1 . | 1 1 . 3 . 5 . 6 5 . | b2 b2 . 4 . 6 . 4 b2 . | 1 - - . 5, . #7, . 1 . | 4 4 . 6 . 1' . 6 4 . | 4 4 . 6 . 1' . 2' 1' . | 5 . #7 . 2' . 4' . 2' . | 5' - - - 5 . #7 . 2' .`,
      arp: '1 5 8 5 3 5 8 5 3 5', pad: 'x - - x -', bass: '1 . . . . . 5 . . . | 1 . . . . . 5 . 3 .',
      drums: { tick: 'x o o o o o x o o o', kick: 'x . . . . . x . . .', snare: '. . . . x . . . x .', hat: '. x . x . x . x . x' },
    },
    again: { // all of you at once
      chords: 'i | VI | III | VII | i | VI | iv | V7',
      lead: `1' . 5 1' . 3' . 1' 5 . | 6 . 4 6 . 1' . 6 4 . | 3 . 5 7 . 3' . 7 5 . | 2' . 7 5 . 2 . 5 7 . | 1' . 5 1' . 3' . 5' 3' . | 4' . 1' 6 . 4 . 6 1' . | 6 . 4 . 2' . 1' . 6 . | 5 . #7 . 2' . 5' - - -`,
      second: '1 - - - - | 6, - - - - | 3 - - - - | 7, - - - - | 1 - - - - | 6, - - - - | 4 - - - - | 5 - - #7 -',
      arp: '1 3 5 8 5 3 5 8 5 3', pad: 'x - - x -', bass: '1 . . 5 . . 1 . 5 .',
      drums: { kick: 'x . . x . . x . x .', snare: '. . . . x . . . . x', hat: 'x x x x x x x x x x', crash: 'x . . . . | . | . | .' },
      band: { second: ['horn', 0.5], pad: ['strings', 0.6] },
    },
    closed: { chords: 'iv | V7 | i', lead: '6 - 4 - 1 | 2 - #7, - 5, | 1 - - - -', bass: '1 - - - - | 1 - - - - | 1 - - - -', pad: 'o - - - -', drums: { tick: 'x . . x . | x . . x . | x . . . .' } },
  },
  fill: { tick: 'x x x x x x x x x x', snare: '. . . . . . o x X X' },
  play: { wait: 'shut', play: 'street shop street shop', chapter: 'minute', multi: 'again', over: 'closed' },
};

const dusk = (color, level = 0.6) => [{ gi: 0.62, color }, { room: { color, level, haze: 0.3 } }];
const day = [{ room: null }, { gi: 1 }];

export default {
  manifest: {
    format: 1, id: 'back-in-five', name: 'Back in Five Minutes', version: '1.0.0', order: 180, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0',
    description: 'A shop outside ordinary time, where the same five minutes keep coming round. Roll over the pocket watch and you meet yourself coming the other way: your last eight seconds happen again, and everything they hit is hit again and counts.',
    plugins: ['plugins/again.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.4, bumper: { kick: 185 }, sling: { kick: 215 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'gear',
    palette: { bg1: '#1a1440', bg2: '#0b0a1c', line: C.brass, accent: C.gold, accent2: C.lilac, text: C.bone, ui: C.gold },
    playfield: { art: 'art/playfield.svg', font: '"Didot", "Bodoni MT", Georgia, serif', glow: 0 },
    finishes: { wall: 'wood', cabinet: 'wood', bumperBody: 'brushed', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#3a2552', roughness: 0.5 }, cabinet: { color: '#1b1438', roughness: 0.45 }, rail: { color: '#e6b85e', roughness: 0.2, metalness: 1 },
      plastic: { color: C.bone, roughness: 0.4 }, rubber: { color: '#15122a', roughness: 0.85 }, post: { color: '#ffd08a', roughness: 0.25, metalness: 0.9 },
      sling: { color: C.lilac, roughness: 0.55 }, flipper: { color: C.bone, roughness: 0.35 }, flipperRubber: { color: '#7b5cff' },
      bumperBody: { color: '#b98236', roughness: 0.28, metalness: 0.95 }, bumperCap: { color: '#3a2a78', roughness: 0.3, emissive: '#ffb347' }, bumperRing: { color: C.gold },
      target: { color: C.bone, roughness: 0.4, emissive: '#8a6cff' }, dropTarget: { color: '#e6b85e', roughness: 0.35 },
      ramp: { color: '#d8ccff', roughness: 0.06, metalness: 0.2, opacity: 0.4 }, plunger: { color: '#e6b85e', roughness: 0.25, metalness: 1 },
    }),
    room: { kind: 'parlour', light: '#ffd9a0', accent: C.lilac, level: 0.72, haze: 0.15 },
    lighting: {
      background: ['#06051a', '#1a1440'], exposure: 1.5, env: 0.62,
      ambient: { color: '#ddd8ff', intensity: 0.38 }, key: { color: '#fff0d8', intensity: 0.82, pos: [-22, 90, 34] },
      lights: [{ color: '#ffb861', intensity: 54, pos: [24, 90, 18], distance: 60 }, { color: '#8a7bff', intensity: 40, pos: [31, 36, 24], distance: 62 }], // the lower one hangs high and to one side: straight over the mainspring its glass throws the light back at the player
      bloom: { strength: 0.4, radius: 0.55, threshold: 1.6 },
    },
    backbox: { title: 'BACK IN FIVE MINUTES', art: 'art/backglass.svg', bg: '#0b0a1c', fg: C.gold, font: '"Didot", Georgia, serif', frame: '#a0762c', display: { type: 'dmd', color: '#ffcf7a' } },
    sound: { style: 'em', root: 57, scale: 'minor', bright: 0.95, reverb: 0.4, bumperPitch: 1.1, music: MUSIC },
  },
  rules: {
    howTo: ['The bell on the counter starts a minute.', 'Stairs and block lead over the watch.', 'Your echo hits it all again: it counts.', 'After five minutes it is Opening Time.'],
    action: 'switches on the doorstop, the magnet beside the left outlane',
    game: { balls: 3, extraBalls: 1, replay: 1000000, skill: { top1: 5000, top2: 20000, top3: 10000 } },
    shots: {
      counter: { on: 'kicker', id: 'counter', lamp: 'shotCounter', name: 'THE COUNTER' },
      stairs: { on: 'ramp', id: 'stairs', phase: 'exit', lamp: 'shotStairs', name: 'BACK STAIRS' },
      block: { on: 'rollover', id: 'block', lamp: 'shotBlock', name: 'ROUND THE BLOCK' },
      sign: { on: 'spinner', id: 'sign', lamp: 'spin', name: 'THE SIGN IN THE DOOR' },
      cat: { on: 'bash', id: 'cat', lamp: 'shotCat', name: 'MEANWHILE' },
      keys: { on: 'drop', lamp: 'shotKeys', name: 'SPARE KEYS' },
      tags: { on: 'standup', lamp: 'shotTags', name: 'PRICE TAGS' },
      clocks: { on: 'bumper', lamp: 'shotClocks', name: 'THREE CLOCKS' },
      again: { on: 'echo', phase: 'start', lamp: 'shotWatch', name: 'THE WATCH' },
      paradox: { on: 'echo', phase: 'meet', name: 'PARADOX' },
      lost: { on: 'lock', phase: 'keep', name: 'LOST PROPERTY' },
    },
    story: {
      name: 'The Same Five Minutes',
      description: 'The bell on the counter starts a minute. Four keys, price tags or strokes of the cat light the next one. The back stairs and the way round the block come down the alley, over the pocket watch: while it is wound your last eight seconds happen again, three times, and what an echo hits counts as yours. After five minutes the shop opens, and all of you score at once.',
      start: 'counter',
      qualify: { shot: ['keys', 'tags', 'cat'], count: 4, say: 'RING THE BELL ON THE COUNTER' },
      chapters: [
        { id: 'gone', name: 'NOBODY HOME', lamp: 'ch1', image: 'art/chapters/gone.svg', intro: ['THE CARD SAYS BACK IN 5', 'TRY ROUND THE BACK'], time: 55, shotScore: 4000, award: 40000,
          goals: [{ shot: ['block', 'stairs'], count: 4, say: 'ROUND THE BLOCK OR UP THE STAIRS' }],
          onStart: [...dusk('#9f8cff', 0.55), { part: 'clock', pose: 'fast' }], onEnd: day },
        { id: 'clocks', name: 'THE CLOCKS DISAGREE', lamp: 'ch2', image: 'art/chapters/clocks.svg', intro: ['THREE CLOCKS', 'AND THREE TIMES OF DAY'], time: 55, shotScore: 1500, award: 45000,
          goals: [{ shot: 'clocks', count: 12, say: 'STRIKE THE THREE CLOCKS' }],
          onStart: [...dusk('#ffb861', 0.7), { part: 'clock', pose: 'fast' }], every: { sec: 6, do: [[{ sound: 'cuckoo' }, { flash: 'top', dur: 0.5 }], [{ flash: 'mid', dur: 0.5 }]] }, onEnd: day },
        { id: 'keys', name: 'THE SPARE KEYS', lamp: 'ch3', image: 'art/chapters/keys.svg', intro: ['YOU TOOK THEM JUST NOW', 'THEY ARE BACK ON THE HOOKS'], time: 60, shotScore: 3000, award: 50000,
          goals: [{ shot: 'keys', count: 3, say: 'TAKE THE SPARE KEYS' }, { shot: ['counter', 'lost'], count: 1, say: 'LEAVE THEM ON THE COUNTER' }],
          onStart: [...dusk('#ffd98a', 0.75), { sound: 'keys' }], onComplete: [{ extraBall: true }], onEnd: day },
        { id: 'stopped', name: 'THE STOPPED WATCH', lamp: 'ch4', image: 'art/chapters/stopped.svg', intro: ['THE WATCH HAS RUN DOWN', 'A PRICE TAG WINDS IT'], time: 60, shotScore: 6000, award: 55000, ordered: true,
          goals: [{ shot: 'tags', count: 1, say: 'WIND IT: HIT A PRICE TAG' }, { shot: ['again', 'paradox'], count: 3, say: 'STAIRS OR BLOCK: OVER THE WATCH' }],
          onStart: [...dusk('#9fe8ff', 0.5), { part: 'watch', on: false }], onShot: { tags: [{ part: 'watch', on: true }, { sound: 'wind' }] }, onEnd: [{ part: 'watch', on: true }, ...day] },
        { id: 'glass', name: 'THE GLASS MINUTE', lamp: 'ch5', image: 'art/chapters/glass.svg', intro: ['THE LAST MINUTE IS THIN', 'AS GLASS AND AS LIGHT'], time: 60, shotScore: 4000, award: 60000,
          goals: [{ shot: ['cat', 'tags', 'keys', 'counter'], count: 6, say: 'TIDY UP: KEYS, TAGS, CAT, COUNTER' }],
          onStart: [...dusk('#ff9ad0', 0.6), { ball: { of: 'glass', size: 0.8 }, sec: 1 }, { ballSave: 4 }], onEnd: day },
      ],
      finale: { id: 'open', name: 'OPENING TIME', lamp: 'finale', image: 'art/chapters/open.svg', intro: ['HE IS BACK AND SO ARE YOU', 'ALL OF YOU SCORE AT ONCE'], time: 55,
        jackpot: { shots: ['stairs', 'counter', 'block', 'cat', 'keys', 'tags'], value: 9000, step: 1000 },
        onStart: [{ part: 'watch', on: true, echo: true }, { part: 'spring', on: true }, { part: 'clock', pose: 'open' }, { ballSave: 8 }, { quake: 0.5, sec: 1.5 }, { gi: 0.8, color: C.gold }, { room: { color: C.gold, level: 1, haze: 0.55, sweep: 0.14, lasers: { n: 16, form: 'fan' } } }],
        every: { sec: 2.6, do: [{ part: 'watch', on: true, echo: true }] }, onEnd: [{ part: 'clock', pose: 'rest' }, ...day] },
    },
  },
  files: {
    'plugins/again.js': `// What happens again. This counts the echoes that are on their way ("3 OF YOU"), makes every shot pay more while there are
// any, hangs the spare keys back on their hooks for an echo to take, makes a show of a paradox, lets the cat make an echo,
// fills the cupboard with lost property, winds the mainspring, puts the doorstop back and moves the hands of the shop clock.
const MORE = 0.5; // each echo on its way adds this much to what a shot pays
const STROKES = 3; // so many strokes, and the cat makes an echo
const RIPE = 6000; // a paradox: for every round the echo had already been. One that is met at once is worth little
const FACE = ${JSON.stringify(FACE)};
export default {
  id: 'again',
  name: 'Again',
  kind: 'feature',
  description: 'Counts your echoes, pays more while they run, puts the spare keys back for them, and makes a show of meeting yourself.',
  setup(api) {
    const { game, lamps } = api;
    const PAID = new Set(['bumper', 'standup', 'drop', 'bank', 'ramp', 'spinner', 'saucer', 'bash', 'lane', 'lanes']);
    const HUES = ['#9fe8ff', '#ff9ad0', '#ffd76a'];
    const own = () => api.own(() => ({ strokes: 0, banks: 0, parties: 0, met: 0 }));
    const watch = () => api.part('watch').state;
    const echoes = () => { const it = watch(); return it && it.echoes ? it.echoes.length : 0; };
    let both = false; // the balls out of the cupboard are in play
    let open = false; // it is opening time
    let wedged = false; // the price tags have put the doorstop back with this ball
    const tags = new Set(); // the price tags hit with this ball
    api.fx.smoke({ amount: 0 }); // so that nothing halts at the first paradox

    api.audio.define('ding', (a) => { a.bell({ f: a.note(4, 2), gain: 0.16, dur: 1.3 }); a.noise({ f: 5200, q: 3, dur: 0.02, gain: 0.25 }); });
    api.audio.define('meow', (a) => {
      a.tone({ type: 'sawtooth', f: 560, f2: 900, dur: 0.16, gain: 0.06, a: 0.03 });
      a.tone({ type: 'sawtooth', f: 900, f2: 470, dur: 0.34, gain: 0.06, t: 0.15 });
    });
    api.audio.define('again', (a, p) => { for (let i = 0; i <= (p.n || 1); i++) for (const [k, n] of [0, 2, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + 2 * i, 1), dur: 0.5, gain: 0.07 / (1 + i), t: 0.5 + i * 0.22 + k * 0.05 }); });
    api.audio.define('paradox', (a, p) => {
      for (const [i, n] of [7, 4, 2, 0, 2, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), f2: a.note(n, 1) * 1.03, dur: 0.3, gain: 0.09, t: i * 0.07 });
      for (const [i, n] of [0, 2, 4, 7, 4, 2, 0].entries()) a.tone({ type: 'sine', f: a.note(n, 2), dur: 0.3, gain: 0.07, t: i * 0.07 });
      if (p.n) a.noise({ f: 300, f2: 6000, q: 2, dur: 0.6, a: 0.4, gain: 0.2 });
    });
    api.audio.define('cuckoo', (a) => { for (const [i, n] of [4, 2, 4, 2].entries()) a.tone({ type: 'sine', f: a.note(n, 1), dur: 0.2, gain: 0.12, t: i * 0.26, a: 0.02 }); });
    api.audio.define('keys', (a) => { for (let i = 0; i < 5; i++) a.ring({ f: 2400 + i * 310, gain: 0.05, dur: 0.25, t: i * 0.045 }); });
    api.audio.define('wind', (a) => { for (let i = 0; i < 9; i++) a.noise({ f: 1700 + i * 140, q: 6, dur: 0.02, gain: 0.16, t: i * 0.06 }); a.bell({ f: a.note(0, 2), gain: 0.1, dur: 0.9, t: 0.56 }); });
    api.audio.define('found', (a) => { for (const [i, n] of [0, 2, 4, 7, 9].entries()) a.bell({ f: a.note(n, 1), gain: 0.12, dur: 1.2, t: i * 0.11 }); });

    const scene = () => api.audio.scene(both || open ? 'multi' : null);
    /** The lamps over the watch: one for every echo that is on its way. */
    const paint = () => {
      const n = echoes();
      for (let i = 1; i <= 3; i++) { if (i <= n) lamps.pulse('you' + i, 1.5); else lamps.set('you' + i, false); }
    };

    /** The keys an echo took are hung back on their hooks, so that it can take them again. */
    const rehang = (echo) => {
      if (!echo || !echo.events) return;
      let up = 0;
      for (const v of echo.events) {
        if (v.name !== 'drop') continue;
        const d = api.physics.drops.find((o) => o.def.id === v.id);
        if (!d || !d.down) continue;
        api.physics.raise(d);
        if (!d.down) up++;
      }
      if (!up) return;
      api.physics.drops.forEach((d, i) => lamps.set('dropA' + (i + 1), d.down));
      api.audio.play('keys');
    };

    /** The ball has met its own echo, which ends the echo. The longer that one had been about, the more this is worth. */
    const paradox = (e) => {
      const me = own();
      const it = watch();
      const rounds = e.echo && it ? Math.max(0, it.cfg.loops - e.echo.left) : 0; // the rounds it had made
      me.met++;
      api.fx.ring(e.x, e.y, { color: '#ffffff', radius: 9 + 6 * rounds, dur: 0.9 });
      api.fx.burst(e.x, e.y, { color: HUES[0], count: 16 + 14 * rounds, speed: 80, up: 70 });
      api.fx.popup(e.x, e.y, 'PARADOX', { color: HUES[2], size: 3 + rounds, dur: 1.2 });
      api.audio.play('paradox', { n: rounds });
      if (!rounds) { api.hud.message('PARADOX  TOO SOON', 1100, 2); return; }
      api.score.add(RIPE * rounds, 'paradox', { x: e.x, y: e.y });
      api.hud.message('PARADOX  YOU MET YOURSELF', 1700, 5);
      api.slow(0.35, 0.9);
      api.fx.flash('#f3ecff', 240);
      api.fx.shake(0.6 * rounds);
      api.fx.burst(e.x, e.y, { color: HUES[1], count: 30, speed: 60, up: 110 });
      lamps.show('radial', { x: e.x, y: e.y, dur: 1.2 });
      api.lights.flash('all', 0.8);
      if (rounds > 1) { // in its last round: that winds the mainspring
        api.part('spring').on();
        api.after(1.5, () => api.hud.message('THE MAINSPRING IS WOUND', 1500, 3));
      }
      if (game.story) return; // a minute has its own light
      api.room({ color: '#b48bff', level: 0.35, strobe: 2.5, haze: 0.5 }, 0.2);
      api.after(1.6, () => { if (!game.story) api.room(null, 1.5); });
    };

    api.on('echo', (e) => {
      if (api.state.tilted) return;
      const n = echoes();
      if (e.phase === 'start') {
        rehang(e.echo);
        api.hud.message(n > 1 ? (n + 1) + ' OF YOU' : 'THERE YOU GO AGAIN', 1500, 3);
        api.audio.play('again', { n });
        api.fx.ring(e.x, e.y, { color: HUES[(n + 2) % 3], radius: 12, dur: 0.9 });
        if (both) api.score.add(10000, 'found', { x: e.x, y: e.y });
      } else if (e.phase === 'loop') rehang(e.echo);
      else if (e.phase === 'meet') paradox(e);
      else if (e.phase === 'end' && !n && !game.story) api.hud.message('ONLY ONE OF YOU NOW', 1100, 1);
      paint();
    });
    // while there is more than one of you, everything is worth more
    api.on('score:before', (ev) => {
      const n = echoes();
      if (n && PAID.has(ev.source)) ev.points = Math.round((ev.points * (1 + MORE * n)) / 10) * 10;
    });

    // the cat: stroke her three times and, meanwhile, you did it all again. The bell just rings
    api.on('bash', (e) => {
      if (api.state.tilted) return;
      if (e.id === 'bell') { api.audio.play('ding'); return; }
      if (e.id !== 'cat' || e.echo) return; // the echo of a stroke is no stroke
      const me = own();
      api.audio.play('meow');
      me.strokes++;
      if (me.strokes < STROKES) { api.hud.message('MEANWHILE  ' + me.strokes + ' OF ' + STROKES, 1000, 2); return; }
      me.strokes = 0;
      const it = watch();
      const lit = !it || it.on;
      api.part('watch').on({ echo: true });
      if (!lit) api.part('watch').off(); // a stopped watch stays stopped: she knows another way
      api.hud.message('MEANWHILE  YOU DID IT AGAIN', 1700, 3);
    });
    api.on('kicker', (e) => {
      if (e.id !== 'counter') return;
      api.audio.play('ding');
      api.part('clock').on({ pose: 'ring', sec: 1.2 });
    });

    // two sets of the spare keys unlock the cupboard; when it is full, everything that was lost comes back at once
    api.on('bank:complete', () => {
      const it = api.part('cupboard').state;
      if (api.state.tilted || !it || it.on || both) return;
      const me = own();
      me.banks++;
      if (me.banks < me.parties + 2) { api.hud.message('ONE MORE SET OF KEYS', 1500, 2); return; } // two sets the first time, and one more every time after
      me.banks = 0;
      api.part('cupboard').on();
      api.audio.play('wind');
      api.hud.message('THE CUPBOARD IS UNLOCKED', 1800, 3);
    });
    api.on('lock', (e) => {
      if (e.phase !== 'keep') return;
      const it = api.part('cupboard').state;
      api.part('cupboard').off();
      if (!it || e.n < it.cfg.size) { api.hud.message('LOST PROPERTY  ' + e.n + ' OF ' + (it ? it.cfg.size : 2), 1800, 3); return; }
      own().parties++;
      both = true;
      api.part('cupboard').off({ release: true });
      api.part('watch').on();
      api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 6);
      api.hud.message('LOST AND FOUND  ' + it.cfg.size + ' BALLS', 2400, 5);
      api.audio.play('found');
      api.lights.flash('all', 0.9);
      api.fx.shake(1.2);
      scene();
    });
    api.on('ball:lost', (e) => { if (both && e.remaining <= 1) { both = false; scene(); } });
    api.on('ball:end', () => { both = false; scene(); });

    // both price tags put the doorstop back, once a ball
    api.on('ball:ready', (e) => { if (!e.relaunch) { tags.clear(); wedged = false; } paint(); });
    api.on('standup', (e) => {
      if (api.state.tilted || e.echo || wedged || !e.id) return;
      tags.add(e.id);
      const stop = api.part('doorstop').state;
      if (tags.size < 2 || !stop || stop.on) return;
      wedged = true;
      api.part('doorstop').on();
      api.hud.message('THE DOORSTOP IS BACK', 1500, 3);
    });
    api.on('clock', (e) => { if (e.phase === 'back') api.hud.message('NOT SO FAST  BACK YOU COME', 1600, 4); });
    api.on('chapter', (e) => {
      if (e.id !== 'open') return;
      open = e.phase === 'start';
      scene();
    });
    api.on('game:start', () => { both = open = false; paint(); });

    // ---- the hands of the shop clock. A minute runs backwards on it, from five to nothing, and nothing is five again
    const T = api.THREE;
    const flatMat = (color) => new T.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.5 });
    /** A group on the table in which x goes to the right, y up the table and z up in the air. */
    const flat = (x, y, z) => {
      const g = api.addObject(new T.Group());
      g.position.copy(api.pos(x, y, z));
      g.rotation.x = -Math.PI / 2;
      return g;
    };
    const face = new T.Group();
    face.rotation.x = FACE.lean;
    flat(FACE.x, FACE.y, FACE.z).add(face);
    const hand = (len, wide, z, color) => {
      const s = new T.Shape();
      s.moveTo(-wide * 0.5, -0.5); s.lineTo(wide * 0.5, -0.5); s.lineTo(wide, len * 0.6); s.lineTo(0, len); s.lineTo(-wide, len * 0.6); s.closePath();
      const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), flatMat(color));
      m.position.z = z;
      face.add(m);
      return m;
    };
    const long = hand(FACE.r * 0.84, 0.17, 0.2, '#15122a');
    const short = hand(FACE.r * 0.5, 0.2, 0.28, '#a5142c');
    const cap = new T.Mesh(new T.SphereGeometry(0.24, 14, 8), flatMat('#e2ac4c'));
    cap.position.z = 0.34;
    face.add(cap);
    let turn = 0; // of the long hand, backwards
    api.onFrame(({ dt, t }) => {
      const { story } = game;
      const run = story && story.timeTotal ? 1 - story.timeLeft / story.timeTotal : 0.04 * Math.sin(t * 0.8);
      turn += (run - turn) * Math.min(1, dt * 5);
      long.rotation.z = turn * Math.PI * 2;
      short.rotation.z = -t * (open ? 6 : 0.9); // the short one keeps another time altogether
    });
  },
};
`,
  },
};
