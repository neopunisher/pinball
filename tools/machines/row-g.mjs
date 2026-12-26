// THE CREATURE IN ROW G: the Gloriette Picture House shows "The Snorgle from Swamp Seven" at midnight, in Shudder-Vision 3-D,
// and the Snorgle has left the picture: it is under the seats in row G. There are two tables here, one behind each lens of
// the cardboard glasses. Through the red one you are in the house: the usher's velvet ropes guard the drains and close the
// balcony stairs, and something crawls under the floor. Through the cyan one you are in the picture: the ropes are gone, the
// bog bubbles, the vine turns the aisle into the swamp and the Snorgle stands on the screen. LAUNCH swaps the lens.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';

const RED = '#ff3b4a';
const CYAN = '#35e6ff';
const CREAM = '#fff1dc';
const GOLD = '#ffd24a';
const U = [0.911, 0.411]; // along row G: it climbs to the right, so that nothing lies down behind it
const ROW = [11.5, 55]; // where its first seat begins
const BACK = [-0.411, 0.911]; // the side the seats turn their backs to
const SEAT = 3.9;
const STEP = 4.25;
const seat = (i) => ({ a: [r1(ROW[0] + U[0] * i * STEP), r1(ROW[1] + U[1] * i * STEP)], b: [r1(ROW[0] + U[0] * (i * STEP + SEAT)), r1(ROW[1] + U[1] * (i * STEP + SEAT))] });
const BOOTH = { x: 41.2, y: 61.8 }; // the projector
const DOOR = { x: 48.6, y: 55.6 };
const STAIRS = { x: 48.6, y: 63 };
const BOG = [[13.5, 81.5], [21, 73], [27, 84]];

// ---- what stands about ---------------------------------------------------------------------------------------------------
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const HOLE = { color: '#000000', roughness: 1 };
const velvet = { color: '#7a0f1c', roughness: 0.9, finish: 'fur' };
const brass = { color: '#d9a441', metalness: 0.92, roughness: 0.3 };
const black = { color: '#15090c', roughness: 0.55 };

/** The Snorgle as the picture shows it: a rubber suit with a zipper, one eye on a stalk, and feelers. Light adds: black is nothing. */
const snorgle = neat([
  { shape: 'turned', outline: [[0.3, 0], [2.3, 0.2], [2.75, 1.5, 1], [2.45, 3.6, 1.2], [1.7, 5.3, 0.9], [1, 6.1, 0.5], [0, 6.25]], grooves: { n: 11, deep: 0.28 }, wave: [7, 0.3], rough: 0.25, seed: 7, color: '#3df2d2', fade: '#0a5a70' },
  // the zipper nobody was meant to see
  ...[0.8, 1.35, 1.9, 2.45, 3, 3.55].map((z) => ({ shape: 'box', size: [0.62, 0.2, 0.26], at: [0, -2.72 + Math.max(0, z - 2.4) * 0.2, z], color: '#ffffff' })),
  { shape: 'box', size: [0.34, 0.2, 0.7], at: [0.15, -2.4, 4.2], rot: [0, 0.3, 0], color: '#ffe9a8' },
  // one eye, on a stalk
  { shape: 'rod', points: [[0, 0, 5.9], [0.5, -0.2, 7.1], [0.1, -0.5, 8.1]], size: [0.32], color: '#3df2d2' },
  { shape: 'sphere', size: [1.3], at: [0.1, -0.6, 9], color: '#ffffff' },
  { shape: 'sphere', size: [0.62, 0.4, 0.62], at: [0.1, -1.62, 8.95], ...HOLE },
  { shape: 'sphere', size: [0.2, 0.2, 0.2], at: [0.35, -1.95, 9.25], color: '#ffffff' },
  // a grin with three teeth
  { shape: 'sphere', size: [1.25, 0.4, 0.5], at: [0, -2.05, 4.9], ...HOLE },
  ...[-0.7, 0, 0.7].map((x) => ({ shape: 'cone', size: [0.24, 0.5], at: [x, -2.3, 5.05], rot: [Math.PI, 0, 0], color: '#ffffff' })),
  // feelers and arms
  { shape: 'rod', points: [[0.9, 0, 5.8], [1.9, -0.2, 7], [2.7, -0.3, 7.2]], size: [0.16], mirror: true, color: '#9ffcf0' },
  { shape: 'sphere', size: [0.3], at: [2.75, -0.3, 7.2], mirror: true, color: '#ffffff' },
  { shape: 'rod', points: [[2.3, -0.6, 3.6], [3.5, -1.2, 4.4], [3.9, -1.5, 5.6]], size: [0.42], mirror: true, color: '#3df2d2' },
  ...[-0.4, 0, 0.4].map((d) => ({ shape: 'cone', size: [0.2, 0.75], at: [3.9 + d, -1.5, 6.2], rot: [0, d * 0.9, 0], mirror: true, color: '#ffffff' })),
  // three-toed feet
  ...[-0.55, 0, 0.55].map((d) => ({ shape: 'sphere', size: [0.42, 0.75, 0.3], at: [1.35 + d, -2.5, 0.25], mirror: true, color: '#9ffcf0' })),
]);

/** The silver screen, on two legs behind the top lanes. The title is printed twice, as everything is tonight. */
const screen = () => neat({
  id: 'screen', x: 26, y: 103.6, z: 0,
  base: [
    { shape: 'rod', points: [[-9.2, 0, 0], [-9.2, 0, 11.6]], size: [0.24], mirror: true, ...brass },
    { shape: 'box', size: [18.8, 0.34, 7.2], at: [0, 0.1, 8], round: 0.12, ...black },
    { shape: 'box', size: [17.4, 0.16, 5.9], at: [0, -0.16, 8], color: '#eef4f6', roughness: 0.92, emissive: '#bfeaf2', glow: 0.42,
      relief: [{ text: 'THE SNORGLE', size: 1.9, at: [-0.16, 0.95], ink: RED }, { text: 'THE SNORGLE', size: 1.9, at: [0.16, 0.85], ink: '#19c8e6' }, { text: 'FROM SWAMP SEVEN', size: 0.95, at: [0, -1.25], ink: '#1b0a10' }] },
    // the curtains, drawn back
    ...[-1, 1].map((s) => ({ shape: 'turned', outline: [[0, 0], [1.25, 0, 0.2], [0.8, 2.6, 0.5], [1.15, 5.4, 0.5], [1.35, 7.4, 0.2], [0, 7.4]], at: [s * 9.6, -0.35, 4.3], grooves: { n: 9, deep: 0.16 }, ...velvet })),
    { shape: 'box', size: [21.4, 0.9, 1.1], at: [0, -0.3, 12], round: 0.3, ...velvet },
    { shape: 'sphere', size: [0.34], at: [-9.6, -0.9, 9.1], mirror: true, ...brass },
  ],
});

/** The projector, in the top right corner: two reels, a lamp house and a lens that looks at the screen. */
const projector = (x, y) => neat({
  id: 'projector', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [2.3, 0, 0.1], [2.3, 0.35, 0.1], [0.7, 0.6, 0.2], [0.55, 2.6], [0, 2.6]], ...black },
    { shape: 'box', size: [2.2, 3.4, 2.5], at: [0, 0, 3.9], round: 0.25, color: '#2a2f38', metalness: 0.7, roughness: 0.38 },
    { shape: 'cyl', size: [0.62, 0.8, 1.5], at: [-1.7, 0, 3.8], rot: [0, 0, Math.PI / 2], ...brass },
    { shape: 'cyl', size: [0.5, 0.5, 0.12], at: [-2.5, 0, 3.8], rot: [0, 0, Math.PI / 2], color: '#dff8ff', emissive: '#bff4ff', glow: 1.6 },
    { shape: 'screw', size: [0.2], at: [1.9, 0, 0.4], around: 3 },
  ],
  parts: [
    ...[[-0.2, 1.15, 6.9], [0.3, -1.15, 6.6]].map(([px, py, z]) => [
      { shape: 'cyl', size: [1.55, 1.55, 0.3], at: [px, py, z], rot: [0, 0, Math.PI / 2], color: '#c9ced6', metalness: 0.95, roughness: 0.25 },
      { shape: 'cyl', size: [1.2, 1.2, 0.36], at: [px, py, z], rot: [0, 0, Math.PI / 2], color: '#241016', roughness: 0.5 },
      { shape: 'cyl', size: [0.3, 0.3, 0.5], at: [px, py, z], rot: [0, 0, Math.PI / 2], ...brass },
    ]).flat(),
  ],
});

/** A box of popcorn as tall as a seat, in the top left corner. */
const popcorn = (x, y) => neat({
  id: 'popcorn', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.7, 0, 0.08], [2.4, 5.2, 0.1], [0, 5.2]], color: '#f6efe2', roughness: 0.6 },
    { shape: 'box', size: [0.62, 0.16, 4.7], at: [0, -2.1, 2.65], rot: [0.134, 0, 0], around: 7, color: '#c81e30', roughness: 0.6 },
  ],
  parts: [
    ...[[0, 0, 5.7, 0.9], [-1, 0.5, 5.5, 0.75], [1.1, 0.3, 5.5, 0.8], [0.3, -1, 5.5, 0.7], [-0.6, -0.8, 5.9, 0.6], [0.7, 0.9, 6, 0.6], [-0.2, 0.3, 6.4, 0.7], [0.9, -0.5, 6.2, 0.55], [-1.3, -0.3, 6, 0.5]]
      .map(([px, py, z, r], i) => ({ shape: 'rock', size: [r * 2, r * 2, r * 1.8], at: [px, py, z], seed: 3 + i, round: 0.3, color: i % 3 ? '#fff6d8' : '#ffe9a0', roughness: 0.85 })),
  ],
});

/** STAFF ONLY, over the door the usher guards. */
const sign = (x, y) => neat({
  id: 'staff', x, y, z: 0,
  base: [
    { shape: 'rod', points: [[-2.6, 0, 0], [-2.6, 0, 5.1]], size: [0.14], mirror: true, ...brass },
    { shape: 'box', size: [6.2, 0.22, 1.7], at: [0, 0, 5.2], rot: [-0.5, 0, 0], round: 0.1, color: '#1b0a10', roughness: 0.5, emissive: '#ff2a3c', glow: 0.25,
      relief: [{ text: 'STAFF ONLY', size: 0.82, at: [0, 0], ink: '#ffd9a0' }] },
  ],
});

const table = (() => {
  const t = base({ lane: '#ffd9a0', flash: '#fff0e0', flash2: CYAN });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // the aisle, on the left: once round the house, past the turnstile
  wall('aisle', [[8, 48.6], [7, 55], [7, 78]], { style: 'wire' });
  post('a1', [8, 48.6]);
  post('a2', [7, 78]);
  t.spinners.push({ id: 'turnstile', x: 3.5, y: 62, w: 6.2, h: 2.2, lamp: 'spin' });

  // on the right, side by side: the balcony stairs, the projector's hatch and the staff door, all under one sloping roof
  wall('stairsL', [[31, 50], [32.4, 55.5], [32.6, 65]]);
  wall('stairsR', [[37.6, 50.5], [36.9, 55.5], [36.9, 65.8]]);
  wall('hatchL', [[37.6, 50.5], [38.9, 58.5], [38.9, 66.2]]); // narrows, so that whatever goes in ends up at the projector
  wall('hatchR', [[45.2, 55], [43.6, 60], [43.6, 67.1]]);
  wall('jamb', [[45.2, 55], [45.2, 67.5]]);
  wall('roof', [[32.6, 65], [45.2, 67.5], [52, 70.8]]); // whatever lands on it rolls off to the left
  post('g1', [31, 50]);
  post('g2', [37.6, 50.5]);
  post('g3', [45.2, 55]);
  t.ramps.push({
    id: 'balcony',
    entry: { x: 34.2, y: 56.5, r: 2.4, minSpeed: 30 },
    width: 4.6,
    path: [[34.1, 55, 0.15], [34.4, 60, 0.9], [35.2, 66, 2.9], [35.8, 73, 5.2], [34.6, 82, 6.8], [30, 89.5, 7.4], [22, 92.5, 7.2], [13, 90.5, 6.6], [6.5, 84, 6.2], [3.6, 74, 5.8], [3.2, 60, 5], [3.2, 48, 4.2], [3.7, 42, 3.7], [5.2, 38.5, 3.4], [5.2, 36.5, 3.2]], // it ends high enough for a ball to roll by underneath
    styles: [[0, 'ramp'], [5, 'wire']],
    exit: { maxSpeed: 85, spread: 4 },
  });
  t.kickers.push({ id: 'booth', ...BOOTH, r: 2.5, hold: 0.9, eject: { angleDeg: 264, speed: 130, spread: 0.02 } });

  // the staff door: a drum that goes down when it is hit. Behind it the back stairs lead up to the broom closet
  t.popups = [{ id: 'door', ...DOOR, r: 1.6, kind: 'target', on: true, once: true, points: 1000 }];
  t.holes.push({ id: 'stairs', ...STAIRS, r: 2.5, to: 'corridor', points: 1500 });
  t.ramps.push({ id: 'corridor', kind: 'tunnel', speed: 95, path: [[STAIRS.x, STAIRS.y, -4.4], [47.2, 70, -4.6], [46.4, 79, -4.6], [48.4, 86, -4.4], [49.8, 87.4, -4.3]], exit: { pop: true, vx: 0, vy: -20, spread: 3 } });
  t.locks = [{ id: 'closet', x: 50, y: 84.5, path: [[50.05, 82], [50.05, 73.6]], size: 3, exit: { angleDeg: 268, speed: 90 } }];

  // row G: four seats in a slanted row
  [0, 1, 2, 3].forEach((i) => t.drops.push({ id: 'seat' + (i + 1), bank: 'G', ...seat(i), back: BACK, points: 500 }));

  // the popcorn machine: two bumpers that are always there
  t.bumpers.push({ id: 'pop1', x: 37.5, y: 86, r: 2.8, points: 100 }, { id: 'pop2', x: 41.5, y: 77.5, r: 2.8, points: 100 });
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, on: false }];

  // ---- the two worlds. Red (a) is the house, the one every ball starts in: its veils come first in this list, because the
  // check in the browser changes worlds by the first veil. The usher's ropes over both outlanes and across the balcony stairs
  t.veils = [
    { id: 'ropeL', world: 'a', kind: 'target', a: [0, 45.4], b: [1.65, 42.4], points: 100 },
    { id: 'ropeR', world: 'a', kind: 'target', a: [52, 45.4], b: [50.35, 42.4], points: 100 },
    { id: 'rope', world: 'a', kind: 'target', a: [31, 50.2], b: [35.2, 47.4], points: 100 }, // it leaves a way out on the right for a ball that rolls back down the stairs
    { id: 'eyeA', world: 'a', kind: 'target', a: [27.6, 70.6], b: [31.6, 72.3], points: 750 },
    { id: 'clawLA', world: 'a', kind: 'target', a: [0.75, 46], b: [0.75, 50.2], points: 750 },
    { id: 'clawRA', world: 'a', kind: 'target', a: [51.25, 46], b: [51.25, 50.2], points: 750 },
    // cyan (b) is the picture: the bog bubbles on the screen, a vine across the aisle, and the other half of every 3-D target
    ...BOG.map(([x, y], i) => ({ id: 'bub' + (i + 1), world: 'b', kind: 'bumper', x, y, r: 2.6, kick: 170, points: 400 })),
    { id: 'vine', world: 'b', kind: 'target', a: [2.2, 92.5], b: [9.5, 88], points: 250 }, // the aisle ends in the swamp
    { id: 'eyeB', world: 'b', kind: 'target', a: [27.45, 70.9], b: [31.45, 72.6], points: 750 },
    { id: 'clawLB', world: 'b', kind: 'target', a: [1, 46.3], b: [1, 50.5], points: 750 },
    { id: 'clawRB', world: 'b', kind: 'target', a: [51, 46.3], b: [51, 50.5], points: 750 },
  ];

  // in the house it crawls under the floor, in the picture it stands on the screen
  t.lurkers = [{ id: 'lump', x: 24, y: 47, roam: 9, r: 6.5, h: 1.5, speed: 14, hunt: 0.5, points: 300, color: '#ff5a66', eyes: 1 }];
  t.phantoms = [{ id: 'snorgle', x: 23.5, y: 76, r: 3, roam: 8, speed: 10, gait: 'drift', hits: 3, back: 6, on: false, points: 1500, color: CYAN, parts: snorgle }];

  for (const [id, x, y] of [['mult2', 21.5, 33.2], ['mult3', 26, 32.4], ['mult5', 30.5, 33.2], ['extra', 26, 24.4], ['save', 26, 20.2]]) Object.assign(lamp(id), { x, y });
  const shot = (id, x, y, rotDeg, color, more) => ({ id, x, y, size: 1.35, shape: 'arrow', color, rotDeg, group: 'shots', ...more });
  const dot = (id, x, y, color, size = 0.8, group = 'pairs') => ({ id, x, y, size, shape: 'circle', color, group });
  t.lamps.push(
    shot('shotAisle', 4.4, 53.6, 90, GOLD),
    dot('spin', 3.5, 57.6, '#ffe14a', 1, 'shots'),
    shot('shotSeats', 17.6, 51.8, 114, '#ff8a5a', { size: 1.3 }),
    ...[0, 1, 2, 3].map((i) => { const s = seat(i); return dot('dropG' + (i + 1), r1((s.a[0] + s.b[0]) / 2 - BACK[0] * 2.3), r1((s.a[1] + s.b[1]) / 2 - BACK[1] * 2.3), '#ff8a5a', 0.9, 'drops'); }),
    shot('shotBalcony', 34.4, 44.6, 90, '#ffb347'),
    shot('shotBooth', 41.3, 49.4, 90, '#c9a0ff'),
    shot('shotDoor', 48.6, 51.9, 90, '#ff5a5a', { size: 1.2 }),
    dot('shotCloset', 46.3, 78, GOLD, 1.1, 'shots'),
    dot('shotBog', 19.4, 80.4, CYAN, 1.3, 'shots'),
    dot('shotGhost', 23.4, 67.4, '#9affea', 1.2, 'shots'),
    dot('shotLump', 26, 44.5, RED, 1.3, 'shots'),
    // the cardboard glasses over the flippers: the lens you look through is lit
    dot('lensRed', 23, 28.4, RED, 1.3, 'lens'),
    dot('lensCyan', 29, 28.4, CYAN, 1.3, 'lens'),
    // every 3-D target has two halves
    dot('eyeALamp', 28.2, 67.6, RED), dot('eyeBLamp', 30.4, 68.5, CYAN),
    dot('clawLALamp', 2.4, 46.9, RED), dot('clawLBLamp', 2.4, 49.2, CYAN),
    dot('clawRALamp', 49.6, 46.9, RED), dot('clawRBLamp', 49.6, 49.2, CYAN),
    { id: 'jackpot', x: 29.6, y: 57.6, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(26, 44.5, 5.6, [RED, CYAN, RED, GOLD, CYAN]),
  );
  t.flashers.push({ id: 'flBog', x: 20.5, y: 78, z: 2.2, color: CYAN, group: 'film' }, { id: 'flRoof', x: 40.4, y: 70.2, z: 2.9, color: RED, group: 'house' }, { id: 'flScreen', x: 26, y: 91, z: 2.4, color: '#ffffff', group: 'film' });
  t.toys.push(screen(), projector(51.6, 103.4), popcorn(4.6, 103.4), sign(48.7, 70.6));
  return t;
})();

// ---- midnight movie music: a twanging guitar over a cheap organ, in E minor, and a theremin whenever the picture is on -----
const MUSIC = {
  bpm: 134, beats: 4, echo: 0.75,
  band: { lead: ['guitar', 1.1], second: ['organ', 0.5], arp: ['organ', 0.35], pad: ['organ', 0.3], bass: 'contrabass', drums: 'drums' },
  parts: {
    lobby: {
      chords: 'i | i | VI | V7',
      bass: '1 . . 1 5 . . . | 1 . . 1 5 . . . | 1 . . 1 5 . . . | 1 . 1 . 5 . 3 .',
      pad: 'x - - - . . x .', drums: { hat: 'o . x . o . x .', kick: 'x . . . . . . .' },
      second: '. | . | . | . . . . 5 - #7 -',
    },
    feature: {
      chords: 'i | i | iv | iv | VI | V7 | i | V7',
      lead: `1 . 1 3 . 5 . 3 | 1 . 1 3 . 5 6 5 | 4 . 4 6 . 1' . 6 | 4 . 4 6 . 1' 2' 1'
           | 6 . 1' 6 . 4 . 3 | 5 . #7 5 . 2 . #7, | 1 . 3 5 . 3 1 . | 5, . #7, 2 . 5 . .`,
      bass: '1 . 1 . 5 . 1 3', arp: '. 5 . 3 . 5 . 3',
      drums: { kick: 'x . . x . . x .', snare: '. . x . . . x .', hat: 'x x x x x x x x' },
    },
    creep: {
      chords: 'i | bII | i | bII | iv | V7 | i | V7',
      lead: `1' - - 7 b7 - 6 - | b6 - - - . . 4 - | 1' - - 7 b7 - 6 - | b6 - 4 - b2 - - -
           | 4 - 6 - 1' - 6 - | 5 - #7 - 2' - 4' - | 3' - 1' - 5 - 3 - | 2 - - - #7, - . .`,
      bass: '1 . . . 5 . . .', pad: 'x - - - x - - -', arp: '1 3 5 8 5 3 1 3',
      band: { lead: ['theremin', 1], arp: ['vibes', 0.4] },
      drums: { kick: 'x . . . x . . .', ride: 'x . o . x . o .', rim: '. . x . . . x .' },
    },
    reel: { // a chapter: the picture runs, and something in it is looking at you
      chords: 'i | i | VI | VI | iv | iv | V7 | V7',
      lead: `5 5 . 5 b6 . 5 . | 3 . . 1 . . 3 . | 6 6 . 6 b7 . 6 . | 4 . . 1' . . 6 .
           | 4 4 . 4 5 . 6 . | 1' . 6 . 4 . 6 . | 5 . #7 . 2' . #7 . | 5 #7 2' 4' 2' #7 5 .`,
      second: `. | 5' - - - 3' - - - | . | 6' - - - 4' - - - | . | 4' - - - 6' - - - | . | 2' - - - 5' - - -`,
      bass: '1 1 . 1 1 . 5 3', arp: '1 5 8 5 1 5 8 5',
      band: { second: ['theremin', 0.7] },
      drums: { kick: 'x . . x x . . .', snare: '. . x . . . x x', hat: 'x x x x x x x x', tom: '. . . . . . . o' },
    },
    panic: {
      chords: 'i | VII | VI | V7 | i | VII | VI V7 | i',
      lead: `1' 1' 5 1' 3' 3' 1' 5 | 7 7 5 7 2' 2' 7 5 | 6 6 4 6 1' 1' 6 4 | 5 5 #7 5 2' 2' #7 5
           | 1' 5 3 5 1' 5 3 5 | 2' 7 5 7 2' 7 5 7 | 1' 6 4 6 2' #7 5 #7 | 1' . 1' . 1' - - .`,
      second: '1 - - - 5 - - - | 7, - - - 5 - - - | 6, - - - 4 - - - | 5, - - - #7, - - -',
      bass: '1 1 1 1 5 5 1 1', arp: '1 3 5 8 5 3 5 8', pad: 'x . x . x . x .',
      band: { second: ['theremin', 0.6], lead: ['guitar', 1.25] },
      drums: { kick: 'x . x . x . x .', snare: '. . X . . . X .', hat: 'x x x x x x x x', tom: '. . . . . . o x' },
    },
    credits: {
      chords: 'iv | V7 | i | i',
      lead: `4 . 6 4 . 1 . . | 5 . #7, 2 . 5 . . | 1 . 3 . 5 . 3 . | 1 - - - . . . .`,
      bass: '1 . . . 5 . . . | 1 . . . 5 . . . | 1 . . . 5 . . . | 1 - - - . . . .',
      pad: 'x - - - - - - -', drums: { hat: 'o . . . o . . .' },
    },
  },
  fill: { snare: '. . . . x x X X', tom: 'o . o . . . . .' },
  play: { wait: 'lobby', play: 'feature creep feature', chapter: 'reel', multi: 'panic', over: 'credits' },
};

const HOUSE = [{ part: 'rope', on: true }]; // the red lens
const PICTURE = [{ part: 'bub1', on: true }]; // the cyan one
const BOGS = ['bog1', 'bog2', 'bog3']; // the three bubbles count as one shot

export default {
  manifest: {
    format: 1, id: 'row-g', name: 'The Creature in Row G', version: '1.0.0', order: 190, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A midnight monster movie in 3-D, and the monster has left the picture. Two tables in one: LAUNCH swaps the lens. Red is the picture house, where the usher\'s ropes guard the drains; cyan is the picture, where the bog bubbles and the balcony is open.',
    plugins: ['plugins/shudder.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.4, bumper: { kick: 185 }, sling: { kick: 215 }, veils: { start: 'a', wait: 0.5, spread: 320, button: true, colors: [RED, CYAN] } },
  table,
  skin: {
    emblem: 'star',
    palette: { bg1: '#2a0a12', bg2: '#080306', line: RED, accent: RED, accent2: CYAN, text: CREAM, ui: '#ff5a66' },
    playfield: { art: 'art/playfield.svg', font: 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif', glow: 0 },
    finishes: { wall: 'brushed', cabinet: 'leather', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#4a1820', roughness: 0.45, metalness: 0.55 }, cabinet: { color: '#3a0c14', roughness: 0.7 }, rail: { color: '#e0b25a', roughness: 0.22, metalness: 1 },
      plastic: { color: '#f3e6cf', roughness: 0.3 }, rubber: { color: '#15090c', roughness: 0.8 }, post: { color: '#e0b25a', roughness: 0.28, metalness: 0.9 },
      sling: { color: '#b5142a', roughness: 0.7 }, flipper: { color: '#f3e6cf', roughness: 0.32 }, flipperRubber: { color: '#c8182e' },
      bumperBody: { color: '#c8182e', roughness: 0.35, metalness: 0.3 }, bumperCap: { color: '#fff3d0', roughness: 0.3, emissive: '#ffb040' }, bumperRing: { color: '#ffd98a' },
      target: { color: '#fff1dc', roughness: 0.35, emissive: '#ff5a3a' }, dropTarget: { color: '#a3142a', roughness: 0.6 }, ramp: { color: '#ffd9d0', roughness: 0.08, metalness: 0.2, opacity: 0.42 }, plunger: { color: '#e0b25a', roughness: 0.25, metalness: 1 },
    }),
    room: { kind: 'hall', light: '#ff5a66', accent: CYAN, level: 0.6, haze: 0.3 },
    lighting: {
      background: ['#060205', '#2a0a14'], exposure: 1.38, env: 0.85,
      ambient: { color: '#ffe0d8', intensity: 0.4 }, key: { color: '#fff0e4', intensity: 0.9, pos: [-20, 92, 36] },
      lights: [{ color: '#ff4a5a', intensity: 80, pos: [10, 40, 15], distance: 60 }, { color: '#35e6ff', intensity: 80, pos: [40, 80, 16], distance: 62 }],
      bloom: { strength: 0.42, radius: 0.55, threshold: 1.62 },
    },
    backbox: { title: 'THE CREATURE IN ROW G', art: 'art/backglass.svg', bg: '#080306', fg: '#ff5a66', font: 'Impact, "Arial Narrow", sans-serif', frame: '#7a0f1c', display: { type: 'dmd', color: '#ff5a48' } },
    sound: { style: 'em', root: 52, scale: 'minor', bright: 1, reverb: 0.4, bumperPitch: 0.9, music: MUSIC },
  },
  rules: {
    howTo: ['LAUNCH swaps the lens: house or picture.', 'Red: ropes guard the drains, balcony shut.', 'Cyan: the bog bubbles, the balcony is open.', 'Three tickets load a reel in the projector.'],
    action: 'swaps the lens: red for the picture house, cyan for the picture',
    game: { balls: 3, extraBalls: 1, replay: 550000, skill: { top1: 5000, top2: 15000, top3: 10000 } },
    shots: {
      booth: { on: 'kicker', id: 'booth', lamp: 'shotBooth', name: 'PROJECTOR' },
      seats: { on: 'drop', lamp: 'shotSeats', name: 'ROW G' },
      aisle: { on: 'spinner', id: 'turnstile', lamp: 'shotAisle', name: 'THE AISLE' },
      balcony: { on: 'ramp', id: 'balcony', phase: 'exit', lamp: 'shotBalcony', name: 'BALCONY' },
      door: { on: 'popup', id: 'door', phase: 'hit', lamp: 'shotDoor', name: 'STAFF DOOR' },
      closet: { on: 'lock', phase: 'keep', lamp: 'shotCloset', name: 'CLOSET' },
      bog1: { on: 'veil', id: 'bub1', phase: 'hit', lamp: 'shotBog', name: 'THE BOG' },
      bog2: { on: 'veil', id: 'bub2', phase: 'hit', lamp: 'shotBog', name: 'THE BOG' },
      bog3: { on: 'veil', id: 'bub3', phase: 'hit', lamp: 'shotBog', name: 'THE BOG' },
      ghost: { on: 'phantom', id: 'snorgle', lamp: 'shotGhost', name: 'ON SCREEN' },
      lump: { on: 'lurker', id: 'lump', phase: 'touch', lamp: 'shotLump', name: 'THE LUMP' },
      red: { on: 'lens', phase: 'a', lamp: 'lensRed', name: 'RED LENS' },
      cyan: { on: 'lens', phase: 'b', lamp: 'lensCyan', name: 'CYAN LENS' },
    },
    story: {
      name: 'The Midnight Show',
      description: 'Seats, 3-D targets, bog bubbles and the staff door tear tickets: three of them load a reel, and the projector runs it. Some reels play in the house and some in the picture. After five of them the Snorgle is loose for good.',
      start: 'booth',
      qualify: { shot: ['seats', 'door', 'red', 'cyan', ...BOGS, 'balcony'], count: 3, say: 'REEL LOADED  SHOOT THE PROJECTOR' },
      chapters: [
        { id: 'usher', name: 'PLEASE BE SEATED', lamp: 'ch1', image: 'art/chapters/usher.svg', intro: ['WENDELL THE USHER SAYS', 'ROW G AND NO RUNNING'], time: 50, shotScore: 4000, award: 40000, onStart: HOUSE,
          goals: [{ shot: 'seats', count: 3, say: 'TAKE THREE SEATS IN ROW G' }], onComplete: [{ part: 'kickL', on: true }, { say: 'WENDELL LIGHTS THE KICKBACK' }] },
        { id: 'bog', name: 'REEL TWO: THE BOG', lamp: 'ch2', image: 'art/chapters/bog.svg', intro: ['SWAMP SEVEN BUBBLES', 'IN GLORIOUS CYAN'], time: 55, shotScore: 3000, award: 50000, onStart: [...PICTURE, { smoke: 0.4, at: [20.5, 79], color: '#9ff7ff', sec: 3 }],
          goals: [{ shot: BOGS, count: 6, say: 'POP SIX BOG BUBBLES' }], onEnd: HOUSE },
        { id: 'lump', name: 'UNDER ROW G', lamp: 'ch3', image: 'art/chapters/lump.svg', intro: ['SOMETHING IS UNDER', 'THE SEATS IN ROW G'], time: 55, shotScore: 5000, award: 50000, onStart: [...HOUSE, { quake: 0.4, sec: 1 }],
          goals: [{ shot: 'lump', count: 3, say: 'ROLL OVER THE LUMP' }] },
        { id: 'slip', name: 'THE PROJECTOR SLIPS', lamp: 'ch4', image: 'art/chapters/slip.svg', intro: ['THE LENS WILL NOT', 'HOLD STILL'], time: 60, shotScore: 4000, award: 60000,
          goals: [{ shot: ['red', 'seats', 'lump'], count: 3, say: 'THREE THINGS IN THE HOUSE' }, { shot: ['cyan', ...BOGS, 'ghost'], count: 3, say: 'THREE THINGS IN THE PICTURE' }],
          every: { sec: 5, do: [PICTURE, HOUSE] }, onEnd: HOUSE },
        { id: 'chase', name: 'BACK IN THE PICTURE', lamp: 'ch5', image: 'art/chapters/chase.svg', intro: ['SHOO IT UP THE BALCONY', 'AND BACK ON THE SCREEN'], time: 75, shotScore: 6000, award: 70000, ordered: true, onStart: PICTURE,
          goals: [{ shot: 'balcony', count: 1, say: 'UP THE BALCONY STAIRS' }, { shot: 'ghost', count: 2, say: 'HIT IT ON THE SCREEN' }], onEnd: HOUSE, onComplete: [{ extraBall: true }] },
      ],
      finale: { id: 'theend', name: 'THE END?', lamp: 'finale', image: 'art/chapters/theend.svg', intro: ['IT IS LOOSE IN THE HOUSE', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['booth', 'seats', 'aisle', 'balcony', 'door'], value: 8000, step: 500 },
        onStart: [{ quake: 0.6, sec: 1.5 }, { smoke: 0.5, at: [26, 86], color: '#ffd0d4', sec: 4 }], every: { sec: 6, do: [PICTURE, HOUSE] }, onEnd: HOUSE },
    },
  },
  files: {
    'plugins/shudder.js': `// Shudder-Vision: what the two lenses do. It tints the room by the world the table is in, sends the Snorgle under the
// floor of the house or onto the screen of the picture, pays for whatever has been hit through both lenses, opens the staff
// door to the broom closet, and lets the projector slip when the closet bursts.
const RED = '${RED}';
const CYAN = '${CYAN}';
const OPEN = 9; // seconds the staff door stays open
const PANIC = 26; // seconds the projector slips after the closet has burst
const SLIP = 4; // seconds between two slips
const POT = 12000; // what a feature can be worth at most
export default {
  id: 'shudder',
  name: 'Shudder-Vision',
  kind: 'feature',
  description: 'Tints the house by the lens, pays for things seen through both lenses, opens the staff door and lets the projector slip.',
  setup(api) {
    const { lamps } = api;
    const SPOTS = new Map([['eye', 'THE EYE'], ['clawL', 'LEFT CLAW'], ['clawR', 'RIGHT CLAW']]);
    const HALF = new Map([['eyeA', 'eye'], ['eyeB', 'eye'], ['clawLA', 'clawL'], ['clawLB', 'clawL'], ['clawRA', 'clawR'], ['clawRB', 'clawR']]);
    const own = () => api.own(() => ({ seen: [], pairs: 0, house: 0, picture: 0, hints: 0 }));
    const at = (e) => ({ x: e.x, y: e.y });
    let world = 'a';
    let since = -9; // when the lens was changed last,
    let hand = false; // and whether the player did it
    let pressed = -9;
    let begun = -9; // when a chapter began last
    let open = 0; // until when the staff door stays open,
    let hide = false; // and whether whoever gets up the back stairs in that time may hide in the closet
    let raise = false; // the door is to come up again as soon as nobody is behind it
    let panic = 0; // until when the projector slips
    let slip = 0;
    let shown = '';
    let checked = 0;
    api.fx.smoke({ amount: 0 }); // so that the first fog does not halt the game

    api.audio.define('lensB', (a) => { a.tone({ type: 'sine', f: a.note(0, 1), f2: a.note(4, 2), dur: 0.5, gain: 0.07, a: 0.05 }); a.noise({ f: 3200, q: 6, dur: 0.05, gain: 0.08 }); });
    api.audio.define('lensA', (a) => { a.tone({ type: 'triangle', f: a.note(4, 1), f2: a.note(0, 0), dur: 0.4, gain: 0.08, a: 0.02 }); a.noise({ f: 900, q: 3, dur: 0.06, gain: 0.08 }); });
    api.audio.define('growl', (a) => { a.tone({ type: 'sawtooth', f: 82, f2: 55, dur: 0.6, gain: 0.07, a: 0.05 }); a.tone({ type: 'sawtooth', f: 85, f2: 52, dur: 0.6, gain: 0.05, a: 0.08 }); });
    api.audio.define('shriek', (a) => { a.tone({ type: 'sine', f: a.note(4, 2), f2: a.note(0, 3), dur: 0.22, gain: 0.06, a: 0.02 }); a.tone({ type: 'sine', f: a.note(0, 3), f2: a.note(2, 2), dur: 0.5, gain: 0.05, a: 0.02, t: 0.2 }); });
    api.audio.define('creak', (a) => { for (const [i, f] of [140, 170, 150, 200].entries()) a.tone({ type: 'sawtooth', f, f2: f * 1.25, dur: 0.11, gain: 0.04, t: i * 0.1 }); });
    api.audio.define('both', (a, p) => { for (const [i, n] of [0, 2, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(n + (p.n || 0), 1), dur: 0.6, gain: 0.08, t: i * 0.07 }); });
    api.audio.define('flicker', (a) => { for (let i = 0; i < 6; i++) a.noise({ f: 2400, q: 4, dur: 0.02, gain: 0.07, t: i * 0.045 }); });

    const loose = () => api.ball.all().filter((b) => b.alive && !b.held);
    const bring = (w) => { if (w === 'b') api.part('bub1').on(); else api.part('rope').on(); };

    // the house in red and the picture in cyan; whoever is not in a world stays out of it
    const look = (sec = 0.8) => {
      const film = world === 'b';
      shown = world;
      api.room(film ? { color: CYAN, level: 0.78, haze: 0.42 } : { color: RED, level: 0.6, haze: 0.14 }, sec);
      api.lights.gi(film ? 0.86 : 1, film ? '#a8f2ff' : '#ffc4b8');
    };
    const cast = () => {
      if (world === 'b') { api.part('lump').off(); api.part('snorgle').on(); } else { api.part('snorgle').off(); api.part('lump').on(); }
    };
    const glasses = () => {
      for (const [id, w] of [['lensRed', 'a'], ['lensCyan', 'b']]) {
        const l = lamps.get(id);
        if (l && l.mode !== 'blink' && l.mode !== 'pulse') lamps.set(id, world === w);
      }
    };
    const halves = () => {
      const { seen } = own();
      for (const id of HALF.keys()) lamps.set(id + 'Lamp', seen.includes(id));
    };

    api.on('action', (e) => { if (e.pressed) pressed = api.game.t; });

    // ---- the two lenses --------------------------------------------------------------------------------------------
    const usher = (e) => {
      if (hand && world === 'a' && api.game.t - since < 1.6) {
        api.score.add(2500, 'usher', at(e));
        api.hud.message('WENDELL SAVES  2,500', 1300, 3);
        api.fx.popup(e.x, e.y + 3, 'SAVED', { color: RED, size: 3 });
      } else if (e.id === 'rope') api.hud.message('BALCONY CLOSED  SAYS WENDELL', 1100, 1);
      api.fx.burst(e.x, e.y, { color: RED, count: 8, speed: 40 });
    };
    const half = (e, spot) => {
      const me = own();
      api.emit('lens', { phase: e.world, x: e.x, y: e.y });
      if (e.world === 'a') me.house = Math.min(POT, me.house + 500); else me.picture = Math.min(POT, me.picture + 500);
      if (!me.seen.includes(e.id)) me.seen.push(e.id);
      const twin = e.id.slice(0, -1) + (e.world === 'a' ? 'B' : 'A');
      if (!me.seen.includes(twin)) {
        halves();
        lamps.flash(e.id + 'Lamp', 0.5);
        api.hud.message(SPOTS.get(spot) + '  NOW THE OTHER LENS', 1300, 2);
        return;
      }
      me.seen = me.seen.filter((id) => id !== e.id && id !== twin);
      me.pairs += 1;
      const pts = 7500 + 2500 * Math.min(me.pairs, 7);
      api.score.add(pts, '3-d', at(e));
      api.emit('pair', { id: spot, x: e.x, y: e.y });
      api.audio.play('both', { n: me.pairs % 4 });
      api.fx.ring(e.x, e.y, { color: RED, radius: 7, dur: 0.6 });
      api.fx.ring(e.x + 0.6, e.y, { color: CYAN, radius: 7, dur: 0.7 });
      api.fx.popup(e.x, e.y + 3, 'IN 3-D', { color: '#ffffff', size: 3.4 });
      for (const id of [e.id, twin]) lamps.flash(id + 'Lamp', 1.2);
      api.after(1.2, halves);
      if (me.pairs % 3) { api.hud.message(SPOTS.get(spot) + ' IN 3-D  ' + pts.toLocaleString(), 1800, 3); return; }
      api.score.add(25000, '3-d', at(e));
      api.part('kickL').on();
      api.lights.flash('all', 0.8);
      api.hud.message('FULL SHUDDER-VISION  25,000', 2400, 4);
    };
    api.on('veil', (e) => {
      if (e.phase === 'shift') {
        world = e.world;
        since = api.game.t;
        hand = since - pressed < 0.05;
        cast();
        look(0.5);
        glasses();
        api.audio.play(world === 'b' ? 'lensB' : 'lensA');
        api.lights.flash(world === 'b' ? 'film' : 'house', 0.5);
        if (api.state.mode === 'play') api.hud.message(world === 'b' ? 'CYAN LENS  IN THE PICTURE' : 'RED LENS  IN THE HOUSE', 1000, 1);
        return;
      }
      if (e.phase !== 'hit') return;
      const me = own();
      if (e.kind === 'bumper') {
        me.picture = Math.min(POT, me.picture + 250);
        if (panic) api.score.add(400, 'panic', at(e));
        return;
      }
      const spot = HALF.get(e.id);
      if (spot) half(e, spot);
      else if (e.id === 'vine') { api.hud.message('THE AISLE ENDS IN THE BOG', 1100, 1); api.fx.burst(e.x, e.y, { color: CYAN, count: 10, speed: 50 }); } else usher(e);
    });

    // what the house and the picture have saved up, the balcony pays out: both at once, or nothing
    api.on('drop', () => { const me = own(); me.house = Math.min(POT, me.house + 500); });
    api.on('lurker', (e) => {
      if (e.phase !== 'touch') return;
      const me = own();
      me.house = Math.min(POT, me.house + 250);
      api.audio.play('growl');
      if (me.hints < 2) { me.hints += 1; api.hud.message('IT IS UNDER THE FLOOR', 1200, 1); }
    });
    api.on('phantom', (e) => {
      if (e.phase === 'fake') return;
      const me = own();
      me.picture = Math.min(POT, me.picture + 750);
      api.audio.play('shriek');
      if (e.phase !== 'pop') return;
      api.score.add(10000, 'snorgle', at(e));
      api.hud.message('RIGHT ON THE ZIPPER  10,000', 1800, 3);
      api.fx.burst(e.x, e.y, { color: CYAN, count: 28, speed: 80 });
    });
    api.on('ramp', (e) => {
      if (e.id !== 'balcony') return;
      if (e.phase === 'enter' && hand && world === 'b' && api.game.t - since < 1.6) {
        api.score.add(5000, 'usher', at(e));
        api.hud.message('PAST THE USHER  5,000', 1500, 3);
        api.audio.play('creak');
      }
      if (e.phase !== 'exit') return;
      const me = own();
      if (!me.house || !me.picture) { if (me.house + me.picture) api.hud.message(me.house ? 'HALF A FEATURE  NOW THE PICTURE' : 'HALF A FEATURE  NOW THE HOUSE', 1500, 2); return; }
      const pts = me.house + me.picture;
      me.house = 0;
      me.picture = 0;
      api.score.add(pts, 'feature', at(e));
      api.hud.message('DOUBLE FEATURE  ' + pts.toLocaleString(), 2000, 4);
      api.audio.play('both', { n: 3 });
      api.lights.flash('all', 0.5);
    });

    // ---- the projector pulls a ball into the picture, unless a reel has its own idea ---------------------------------
    api.on('chapter', (e) => {
      if (e.phase === 'start') begun = api.game.t;
      const l = api.part('lump').state;
      if (l) { l.cfg.hunt = e.id === 'lump' && e.phase === 'start' ? 1 : 0.5; l.cfg.speed = e.id === 'lump' && e.phase === 'start' ? 24 : 14; }
      api.after(0.1, () => { look(0.6); glasses(); });
    });
    api.on('kicker', (e) => {
      if (e.id !== 'booth') return;
      const t = api.game.t;
      api.audio.play('flicker');
      api.after(0.05, () => {
        if (api.game.story || begun >= t - 0.01 || world === 'b' || api.state.mode !== 'play') return;
        bring('b');
        api.hud.message('THE PROJECTOR PULLS YOU IN', 1400, 2);
      });
    });

    // ---- the staff door, the back stairs and the broom closet ------------------------------------------------------
    const behind = () => loose().some((b) => !b.ride && b.x > 44.6 && b.y > 53.5 && b.y < 71.5) || api.ball.all().some((b) => b.ride && b.ride.ride && b.ride.ride.def.id === 'corridor');
    const shut = () => {
      open = 0;
      hide = false;
      raise = true;
      api.part('closet').off();
      lamps.set('shotCloset', false);
    };
    api.on('popup', (e) => {
      if (e.id !== 'door' || e.phase !== 'hit') return;
      api.audio.play('creak');
      api.fx.burst(e.x, e.y, { color: '#ffd9a0', count: 10, speed: 50 });
      if (loose().length > 1 || panic) { open = api.game.t + 3; return; } // with more balls about, nobody hides
      open = api.game.t + OPEN;
      hide = true;
      api.hud.message('STAFF DOOR OPEN  UP THE BACK STAIRS', 1900, 3);
    });
    // only who takes the back stairs finds the closet open: round the aisle one runs past it
    api.on('hole', (e) => {
      if (e.id !== 'stairs' || !hide) return;
      open = Math.max(open, api.game.t + 3);
      api.part('closet').on();
    });
    api.on('lock', (e) => {
      if (e.phase === 'pass') { api.part('closet').off(); return; }
      if (e.phase !== 'keep') return;
      shut();
      api.score.add(5000 * e.n, 'closet', at(e));
      if (e.n < 3) { api.hud.message(e.n === 1 ? 'ONE HIDES IN THE BROOM CLOSET' : 'TWO IN THE BROOM CLOSET', 2000, 3); return; }
      api.part('closet').off({ release: true });
      api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + 4);
      panic = api.game.t + PANIC;
      slip = api.game.t + SLIP;
      api.hud.message('THE CLOSET BURSTS  PANIC IN THE AISLES', 2600, 5);
      api.audio.play('shriek');
      api.lights.flash('all', 0.9);
      api.fx.shake(1.4);
      api.fx.smoke({ at: [50, 78], amount: 0.5, color: '#ffd0d4', sec: 2 });
    });

    const fresh = () => {
      open = 0;
      hide = false;
      raise = false;
      panic = 0;
      api.after(0.05, () => { cast(); look(0.3); glasses(); halves(); });
    };
    api.on('game:start', () => { world = 'a'; fresh(); });
    api.on('player', () => api.after(0.05, halves));
    api.on('ball:ready', (e) => {
      if (e.relaunch) return;
      if (since !== api.game.t) world = 'a'; // every ball begins in the house, unless a reel that goes on has said otherwise just now
      fresh();
    });
    api.on('ball:end', () => { panic = 0; });
    api.on('game:over', () => { panic = 0; api.room(null); api.lights.gi(1, null); });
    api.cleanup(() => { api.lights.gi(1, null); });

    api.onFrame(() => {
      const t = api.game.t;
      if (open && t > open) shut();
      if (hide) { const l = lamps.get('shotCloset'); if (l && l.mode !== 'blink') lamps.blink('shotCloset', 5); }
      if (raise && !open && !behind()) { raise = false; api.part('door').on(); }
      if (panic) {
        if (t > panic || loose().length < 2) { panic = 0; api.hud.message('THE PROJECTIONIST IS BACK', 1400, 2); }
        else if (t > slip) { slip = t + SLIP; bring(world === 'a' ? 'b' : 'a'); api.audio.play('flicker'); }
      }
      if (t < checked + 0.5) return;
      checked = t;
      // what the table says goes: a lens can change without a word, as with every new ball
      const first = api.part('bub1').state;
      if (first && t > since + 0.9 && t > first.at + 0.4) {
        const w = first.k >= 0.5 ? 'b' : 'a';
        if (w !== world) { world = w; cast(); }
      }
      if (api.state.mode === 'play' || api.state.mode === 'ready') { if (shown !== world) look(0.5); glasses(); }
    });
  },
};
`,
  },
};
