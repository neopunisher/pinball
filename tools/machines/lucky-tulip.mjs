// LUCKY TULIP: half pinball, half pachinko, built around 1975 for the parlour beside the railway station. Above, a field of brass
// nails with tulips and windmills, which the ball only comes down through; below, two flippers and the shots that send it up again.
import { base, storyRing, AUTHORS, MAT } from './lib.mjs';

const RED = '#c4283a';
const TEAL = '#1f8a86';
const CREAM = '#efe2c0';
const WIN = 0.11; // the usual chance of a spin
const REELS = { x: 26, y: 44 };

// A march for a brass band of the station quarter, as it came out of every parlour's loudspeaker. The tune is our own.
const music = {
  bpm: 126, beats: 4, gain: 0.85,
  band: { lead: 'horn', second: ['xylophone', 0.55], arp: ['musicbox', 0.45], pad: ['concertina', 0.4], bass: 'contrabass', drums: 'drums' },
  parts: {
    vamp: { chords: 'I | vi | IV | V7', pad: '. x . x', bass: '1 . 5, .', second: '. . . . | 5 6 5 3 | . . . . | 4 6 5 2', drums: { brush: '. x . x' } },
    march: {
      chords: 'I | I | V7 | V7 | V7 | V7 | I | V7',
      lead: '5 - 3 5 8 - 5 . | 6 5 3 5 1 - - . | 4 - 2 4 7 - 4 . | 5 4 3 4 2 - - . | 5 - 4 5 7 - 5 . | 6 5 4 6 5 - - . | 3 5 8 7 6 5 4 3 | 2 - 5 6 7 - - .',
      pad: '. x . x', bass: '1 . 5, .', drums: { kick: 'x . x .', snare: '. x . x . x x x' },
    },
    street: {
      chords: 'IV | I | II7 | V7 | IV | I | V7 | I',
      lead: '6 - 8 - 6 4 6 . | 5 - 8 - 5 3 5 . | #4 - 6 - 8 6 #4 . | 5 6 7 8 9 - - . | 6 8 9 8 6 - 4 . | 5 8 9 8 5 - 3 . | 4 3 2 4 7 6 5 7 | 8 - 5 - 8 - . .',
      second: '. . . . | . . . . | . . . . | 7 5 7 9 | . . . . | . . . . | . . . . | 8 9 8 5',
      pad: '. x . x', bass: '1 . 5, .', drums: { kick: 'x . x .', snare: '. x . x', jingle: 'x . x .' },
    },
    lanterns: {
      chords: 'vi | iii | IV | I | vi | II7 | V | V7',
      second: '. . 6 - 8 7 6 - | 5 - - 3 - - - . | . . 4 - 6 5 4 - | 3 - - - - . . . | . . 6 - 8 7 6 - | #4 - 6 - 9 - 8 . | 7 - 5 - 2 - 5 - | 7 - - - . . . .',
      arp: '1 3 5 8 5 3 5 3', pad: 'o - - -', bass: '1 - 5, -', band: { second: ['vibes', 0.9] }, drums: { brush: '. x . x' },
    },
    rush: {
      chords: 'I | I | IV | V7 | I | vi | II7 V7 | I',
      lead: "8 8 . 8 5 6 8 . | 9 8 6 8 5 - 3 . | 4 4 . 4 6 8 6 . | 5 6 7 9 8 7 5 . | 8 8 . 8 5 6 8 . | 6 8 9 8 6 - 3 . | #4 6 9 #4 5 7 9 4' | 8 . 5 . 8 - - .",
      second: '3 . 5 . 3 . 5 . | 3 . 5 . 3 . 5 . | 4 . 6 . 4 . 6 . | 5 . 7 . 5 . 7 .',
      pad: 'x x x x', bass: '1 1 5, 5, 1 1 5, 5,', drums: { kick: 'X . x . X . x .', snare: '. x x x . x x x', hat: 'x x x x x x x x', jingle: 'x . x .' },
    },
    end: { chords: 'IV V7 | I | I', lead: '6 8 9 7 | 8 - 5 . | 8 - - .', pad: 'x x x x | x . x . | x - - .', bass: '1 . 1 . | 1 . 5, . | 1 - - .', drums: { snare: 'x x x x X X X X | X . x . | X . . .' } },
  },
  fill: { snare: 'x x x x x x X X' },
  play: { wait: 'vamp', play: 'march street lanterns march', chapter: 'street lanterns street', multi: 'rush street', over: 'end' },
};

// ---- the figures. Paw, heap and train are moved by the plugin --------------------------------
const UP = Math.PI / 2; // stands a plate up, facing the player
const DECK = -0.5;
const GOLD = { color: '#dba63c', metalness: 0.9, roughness: 0.25 };
const LACQUER = { color: '#8c1a2a', roughness: 0.14 };
const PORCELAIN = { color: '#f2ead6', roughness: 0.16 };
const TULIP = [[-0.62, 0.92], [-0.3, 0.76], [-0.26, 0.5], [0, 1], [0.26, 0.5], [0.3, 0.76], [0.62, 0.92], [0.78, 0.2], [0.5, -0.45], [0, -0.62], [-0.5, -0.45], [-0.78, 0.2]];
const times = (pts, k) => pts.map(([x, y]) => [x * k, y * k]);
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
/** All enamel is alike: then a figure is one or two meshes, whatever its colours. */
const glaze = (p) => (p.metalness || p.emissive || p.opacity ? p : { ...p, roughness: 0.2 });
const PAW = { x: 1.5, y: 102.3, z: 3.3 };
const cat = () => [
  { id: 'cat', x: 3.5, y: 102.7, z: DECK, parts: [
    { shape: 'turned', outline: [[2.3, 0], [2.4, 0.5, 0.12], [2.2, 0.75]], ...LACQUER },
    { shape: 'turned', outline: [[1.8, 0.7], [2.1, 1.5, 0.5], [1.75, 2.9, 0.6], [1.15, 3.7]], ...PORCELAIN },
    { shape: 'sphere', size: [0.75, 0.9, 0.5], at: [0.95, -1.3, 1.1], mirror: true, ...PORCELAIN },
    { shape: 'sphere', size: [1.75, 1.45, 1.4], at: [0, -0.1, 4.7], ...PORCELAIN },
    { shape: 'plate', points: [[0.35, 0], [1.5, -0.35], [1.42, 1.15]], size: [0.5], at: [0, 0.1, 5.75], rot: [UP, 0, 0], mirror: true, round: 0.18, ...PORCELAIN },
    { shape: 'plate', points: [[0.62, 0.05], [1.3, -0.15], [1.27, 0.75]], size: [0.2], at: [0, -0.12, 5.78], rot: [UP, 0, 0], mirror: true, round: 0.08, color: '#e58a92' },
    { shape: 'rod', points: [[0.42, -1.5, 4.85], [0.68, -1.46, 5.05], [0.95, -1.34, 4.88]], size: [0.075], mirror: true, color: '#2a1518', roughness: 0.4 },
    { shape: 'sphere', size: [0.17, 0.13, 0.12], at: [0, -1.53, 4.52], color: '#c4283a' },
    { shape: 'rod', points: [[0, -1.52, 4.4], [0.2, -1.5, 4.22], [0.42, -1.42, 4.28]], size: [0.055], mirror: true, color: '#2a1518' },
    { shape: 'rod', points: [[0.8, -1.32, 4.42], [1.95, -1.1, 4.5]], size: [0.035], mirror: true, color: '#6b4a40' },
    { shape: 'rod', points: [[0.8, -1.3, 4.22], [1.9, -1.1, 4.05]], size: [0.035], mirror: true, color: '#6b4a40' },
    { shape: 'cyl', size: [1.42, 1.36, 0.32], at: [0, -0.05, 3.55], round: 0.12, color: '#c4283a', roughness: 0.3 },
    { shape: 'sphere', size: [0.34], at: [0, -1.45, 3.4], ...GOLD },
    { shape: 'cyl', size: [1.05, 1.05, 0.22], at: [0.35, -2.05, 2.05], rot: [UP, 0, 0], round: 0.07, ...GOLD },
    { shape: 'plate', points: times(TULIP, 0.62), size: [0.12], at: [0.35, -2.18, 2.0], rot: [UP, 0, 0], round: 0.04, color: '#c4283a' },
    { shape: 'sphere', size: [0.55, 0.6, 0.5], at: [1.45, -1.55, 2.2], ...PORCELAIN },
  ] },
  { id: 'paw', ...PAW, parts: [
    { shape: 'rod', points: [[0, 0, 0], [-0.35, -0.3, 1.1], [-0.4, -0.45, 2.3]], size: [0.52], ...PORCELAIN },
    { shape: 'sphere', size: [0.68, 0.6, 0.66], at: [-0.4, -0.55, 2.7], ...PORCELAIN },
    { shape: 'sphere', size: [0.24, 0.14, 0.2], at: [-0.4, -1.1, 2.7], color: '#e58a92' },
  ] },
];
/** The glass pipe that fills with the balls that were won: the heap stands under the deck and rises. */
const PIPE = { x: 52.3, y: 102.9 };
const pipe = () => [
  { id: 'pipe', ...PIPE, z: DECK, parts: [
    { shape: 'turned', outline: [[2.5, 0], [2.6, 0.6, 0.15], [2.1, 1], [1.95, 1.5, 0.1]], ...LACQUER },
    { shape: 'cyl', size: [1.62, 1.62, 7.6], at: [0, 0, 5.1], color: '#dff4f2', roughness: 0.05, opacity: 0.22 },
    { shape: 'torus', size: [1.66, 0.13], at: [0, 0, 3.6], rot: [UP, 0, 0], ...GOLD },
    { shape: 'torus', size: [1.66, 0.13], at: [0, 0, 6.2], rot: [UP, 0, 0], ...GOLD },
    { shape: 'turned', outline: [[1.9, 8.7], [1.95, 9.1, 0.1], [1.2, 9.5], [0.5, 9.7], [0.55, 10.1, 0.15], [0, 10.4]], ...GOLD },
    { shape: 'rod', points: [[1.86, 0, 1.4], [1.86, 0, 8.8]], size: [0.12], around: 3, ...GOLD },
    { shape: 'plate', points: [[-2.4, -0.55], [2.4, -0.55], [2.4, 0.55], [-2.4, 0.55]], size: [0.25], at: [0, -2.55, 1.25], rot: [UP - 0.25, 0, 0], round: 0.1, ...PORCELAIN, relief: { text: 'BALLS WON', size: 0.62, at: [0, 0], ink: '#c4283a' } },
  ] },
  { id: 'heap', ...PIPE, z: -7.4, parts: Array.from({ length: 9 }, (_, i) => [0, Math.PI].map((a) => ({ shape: 'sphere', size: [0.74], at: [0.78 * Math.cos(a + i * UP), 0.78 * Math.sin(a + i * UP), 0.74 + i * 0.86], color: '#d3d5d8', metalness: 1, roughness: 0.08 }))).flat() },
];
/** A wreath on three legs, as they stand at the door when a parlour opens. */
const wreath = (id, x, y, a, b) => ({ id, x, y, z: DECK, parts: [
  { shape: 'rod', points: [[0, 0.3, 5], [1.3, -0.5, 0]], size: [0.1], mirror: true, color: '#c9a468' },
  { shape: 'rod', points: [[0, 0.3, 5], [0, 1.2, 0]], size: [0.1], color: '#c9a468', roughness: 0.6 },
  ...[[2.1, 14, a, 0], [1.45, 10, '#f6efdc', 0.16], [0.85, 7, b, 0.32]].flatMap(([r, n, color, out]) => Array.from({ length: n }, (_, i) => {
    const t = ((i + out) / n) * 2 * Math.PI;
    return { shape: 'sphere', size: [0.46, 0.2, 0.34], at: [(r - 0.3) * Math.cos(t), -out - 0.1, 5.2 + (r - 0.3) * Math.sin(t)], rot: [0, -t, 0], color, roughness: 0.6 };
  })),
  { shape: 'sphere', size: [0.5, 0.3, 0.5], at: [0, -0.5, 5.2], color: '#e8b23a' },
  { shape: 'plate', points: [[-0.5, 0], [0.5, 0], [0.5, 2.3], [-0.5, 2.3]], size: [0.1], at: [0, -0.45, 0.75], rot: [UP, 0, 0], round: 0.04, ...PORCELAIN },
  { shape: 'plate', points: times(TULIP, 0.38), size: [0.1], at: [0, -0.53, 2.0], rot: [UP, 0, 0], round: 0.03, color: '#c4283a' },
] });
/** The line behind the parlour: lanterns hang from it, and a railcar goes over when somebody takes the express lane. */
const TRAIN = { y: 107, z: 5.5, from: 14.5, to: 41.5 };
const line = () => [
  { id: 'viaduct', x: 28, y: 107, z: 4.8, parts: [
    { shape: 'box', size: [38, 1.1, 0.35], at: [0, 0, 0], round: 0.1, color: '#14625f', roughness: 0.3 },
    { shape: 'box', size: [37.6, 0.12, 0.16], at: [0, -0.33, 0.24], round: 0.04, color: '#c9ccd1' },
    { shape: 'cyl', size: [0.28, 0.22, 5.2], at: [18.4, 0, -2.7], mirror: true, color: '#14625f', roughness: 0.3 },
    { shape: 'turned', outline: [[0.7, -5.3], [0.7, -4.9, 0.1], [0.32, -4.5]], at: [18.4, 0, 0], mirror: true, ...GOLD },
    ...Array.from({ length: 7 }, (_, i) => -15 + i * 5).flatMap((x, i) => [
      { shape: 'rod', points: [[x, -0.2, -0.1], [x, -0.2, -0.6]], size: [0.05], ...GOLD },
      { shape: 'turned', outline: [[0.42, -2.6], [0.78, -2.25, 0.2], [0.95, -1.65, 0.3], [0.78, -1.05, 0.2], [0.42, -0.7]], at: [x, -0.2, 0], grooves: { n: 5, deep: 0.05 }, color: i % 2 ? '#fff0d0' : '#ff6a5a', emissive: '#ff9a5a', glow: 0.4, roughness: 0.7 },
      { shape: 'cyl', size: [0.45, 0.45, 0.18], at: [x, -0.2, -0.65], round: 0.05, color: '#2a1518' },
      { shape: 'cyl', size: [0.45, 0.45, 0.18], at: [x, -0.2, -2.65], round: 0.05, color: '#2a1518' },
    ]),
  ] },
  { id: 'railcar', x: TRAIN.from, y: TRAIN.y, z: TRAIN.z, parts: [-2.9, 2.9].flatMap((x) => [
    { shape: 'box', size: [5.5, 1.25, 1.05], at: [x, 0, 0.55], round: 0.22, color: '#c4283a', roughness: 0.2 },
    { shape: 'box', size: [5.45, 1.22, 0.85], at: [x, 0, 1.35], round: 0.3, ...PORCELAIN },
    { shape: 'box', size: [5, 1.0, 0.2], at: [x, 0, 1.85], round: 0.09, color: '#8d9399', roughness: 0.4 },
    ...[-1.8, -0.9, 0, 0.9, 1.8].map((w) => ({ shape: 'box', size: [0.62, 0.08, 0.45], at: [x + w, -0.62, 1.35], round: 0.06, color: '#fff2c8', emissive: '#ffd890', glow: 0.8 })),
    ...[-1.7, 1.7].map((w) => ({ shape: 'cyl', size: [0.3, 0.3, 1.2], at: [x + w, 0, 0.02], rot: [UP, 0, 0], round: 0.05, color: '#3a3d44' })),
  ]) },
];
const toys = () => [...cat(), ...pipe(), wreath('wreathL', 9.7, 105.4, '#e0506a', '#f2b632'), wreath('wreathR', 46.3, 105.4, '#f2b632', '#e0506a'), ...line()].map((toy) => neat({ ...toy, parts: toy.parts.map(glaze) }));

/** Where no nail may stand: wherever the petals of a tulip swing, and around its cup. */
const swing = ({ x, y }) => [[x, y, 4.6], ...[0.5, 1].flatMap((u) => [0, 0.23, 0.45, 0.68, 0.91].flatMap((a) => [-1, 1].map((m) => [x + m * (2.18 + 4.6 * u * Math.sin(a)), y + 4.6 * u * Math.cos(a), 3.55])))];

function table() {
  const t = base({ flash: '#ffe2b0', flash2: '#ffb0a0' });
  // no top lanes here: the plunger throws the ball onto the nails
  const drop = (list, ids) => { t[list] = t[list].filter((o) => !ids.includes(o.id)); };
  drop('walls', ['tg1', 'tg2', 'tg3', 'tg4', 'arcStop']);
  drop('posts', ['p3', 'p4', 'p5', 'p6']);
  drop('rollovers', ['top1', 'top2', 'top3']);
  drop('lamps', ['lane1', 'lane2', 'lane3', 'mult2', 'mult3', 'mult5']);
  drop('flashers', ['flT1', 'flT2']);
  const wall = (id, mat, ...pts) => t.walls.push({ id, mat, pts });
  wall('stop', 'metal', [4.7, 96.6], [8.9, 93.4]); // the strongest pull ends here, over the left tulip
  wall('laneL', 'metal', [45.6, 51], [45.6, 70]);
  wall('outGuideL', 'metal', [0, 43], [0.6, 42.1]);
  wall('outGuideR', 'metal', [52, 43], [51.4, 42.1]);
  t.posts.push({ id: 'pLane', x: 45.6, y: 51, r: 0.55, mat: 'rubber' }, { id: 'pLane2', x: 45.6, y: 70, r: 0.5, mat: 'rubber' });
  t.mills = [{ id: 'mill', x: 26, y: 96.6, blades: 4, len: 3.4, inertia: 9 }];
  const tulip = (id, x, y, text, color, angleDeg, more) => ({ id, x, y, text, color, eject: { angleDeg, speed: 100 }, ...more });
  t.tulips = [
    tulip('tulL', 11.8, 76, 'LEFT', '#e0506a', 290, { opens: ['tulC'] }),
    tulip('tulC', 26, 84.6, 'LUCKY', '#c4283a', 270, { opens: ['tulL', 'tulR'], points: 2000, openPoints: 5000 }),
    tulip('tulR', 39, 76, 'RIGHT', '#e0506a', 250, { opens: ['tulC'] }),
  ];
  t.nails = [{ id: 'field', x: 26.1, y: 88.1, w: 44, h: 27.1, gap: 3.85, leave: [[26, 70, 11], [50.8, 80, 3.7], [50.8, 85, 3.7], [50.4, 90, 3.7], ...t.tulips.flatMap(swing)] }];
  t.lifts = [{ id: 'lift', x: 8.5, y: 59, r: 5.2, to: 'sky', out: { z: 6, speed: 200 }, points: 3000 }];
  t.ramps = [{ id: 'sky', path: [[8.5, 62.3, 6], [6, 70, 5.8], [3.6, 78, 5.6], [5, 88, 5.2], [10, 96.4, 4.8], [18, 102.4, 4.4], [25, 103.4, 4]], styles: [[0, 'wire']], points: 0, exit: { maxSpeed: 60, spread: 10 } }];
  t.bowls = [{ id: 'cruun', x: 26, y: 70, r: 8, depth: 3.2, colors: [TEAL, CREAM], holes: [
    { id: 'win', angleDeg: 270, r: 1.65, points: 10000, color: '#e8b23a', eject: { angleDeg: 270, speed: 105 } },
    { id: 'left', angleDeg: 150, r: 1.85, points: 1000, eject: { angleDeg: 215, speed: 110 } },
    { id: 'right', angleDeg: 30, r: 1.85, points: 1000, eject: { angleDeg: 325, speed: 110 } },
  ] }];
  t.kickers = [{ id: 'start', x: 26, y: 57, r: 2.4, hold: 0.8, points: 1500, eject: { angleDeg: 235, speed: 100, spread: 0.12 } }];
  t.tippers = [{ id: 'bamboo', x: 39.6, y: 61, angleDeg: 266, count: 3, points: 2500 }];
  t.reels = [{ id: 'reels', ...REELS, w: 10, lie: true, spunBy: ['start'], faces: ['7', 'tulip', 'star', 'moon', 'crown', 'sun', 'heart'], win: WIN, reach: 0.3, mercy: 14, points: 5000, prizes: { 7: 20000 }, title: 'LUCKY TULIP' }];
  t.trapdoors = [{ id: 'door', x: 26, y: 30.5, w: 12, d: 4, sec: 18, count: 3, text: 'RUSH', points: 800, out: { x: 5.4, y: 37, angleDeg: 280, speed: 50 } }];
  t.spinners.push({ id: 'turnstile', x: 48.8, y: 60, w: 5.8, h: 2.2, lamp: 'spin' });
  t.rollovers.push({ id: 'express', x: 48.8, y: 66, r: 1.6, kind: 'lane' });
  const move = (id, x, y) => Object.assign(t.lamps.find((l) => l.id === id), { x, y });
  move('extra', 21.5, 22.4); move('save', 26, 20.4);
  const arrow = (id, x, y, rotDeg, color) => ({ id, x, y, size: 1.4, shape: 'arrow', color, rotDeg, group: 'shots' });
  t.lamps.push(
    ...storyRing(REELS.x, REELS.y, 8.6, ['#ff7a8c', '#4ad6c8', '#ffd24a', '#ff9a4a', '#9ad06a']),
    arrow('shotLift', 8.8, 48.6, 95, '#4ad6c8'),
    arrow('shotStart', 21.2, 55.6, 25, '#ffd24a'),
    arrow('shotCruun', 31.2, 58.6, 118, '#ff7a8c'),
    arrow('shotTip', 39.4, 49.4, 84, '#9ad06a'),
    arrow('shotLane', 48.8, 47.6, 90, '#ff9a4a'),
    ...[['aimL', 11.8, 71.4], ['aimC', 26, 80], ['aimR', 39, 71.4]].map(([id, x, y]) => ({ id, x, y, size: 0.9, shape: 'circle', color: '#ff5a78', group: 'tulips' })),
    { id: 'golden', x: 26, y: 60.9, size: 0.9, shape: 'star', color: '#ffe14a', group: 'shots' },
    { id: 'spin', x: 48.8, y: 54.4, size: 1.1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'jackpot', x: 30.5, y: 22.4, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
  );
  t.toys = toys();
  return t;
}

const chapter = (id, n, name, intro, goals, more = {}) => ({ id, name, lamp: 'ch' + n, image: `art/chapters/${id}.svg`, intro, time: 60, shotScore: 1500, award: 15000, goals, ...more });

export default {
  manifest: {
    format: 1, id: 'lucky-tulip', name: 'Lucky Tulip', version: '1.0.0', order: 95, theme: 'pachinko',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'Half pinball, half pachinko, from the little parlour beside the station. The ball trickles down through brass nails into tulips that open one another. The hole in the middle spins three reels: three alike, and the trapdoor opens for the Tulip Rush.',
    plugins: ['plugins/parlour.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award', 'skill-shot', 'bonus-multiplier'] },
  },
  physics: { tiltDeg: 7.1, saucer: { captureSpeed: 450 }, plunger: { minSpeed: 138, maxSpeed: 214, spread: 0.008 }, sling: { kick: 185 }, flipper: { upSpeed: 38 } },
  table: table(),
  skin: {
    emblem: 'tulip',
    palette: { bg1: '#e2d3ac', bg2: '#8a1a2c', line: '#14625f', accent: RED, accent2: TEAL, text: '#5a1420', ui: '#ffcf7a' },
    finishes: { cabinet: 'plastic' },
    playfield: { art: 'art/playfield.svg', font: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', glow: 0 },
    materials: MAT({
      wall: { color: '#7a1522', roughness: 0.22 }, cabinet: { color: '#7a1522', roughness: 0.16 }, plastic: { color: CREAM, roughness: 0.25 }, rubber: { color: '#f3ead2', roughness: 0.8 }, sling: { color: '#f3ead2', roughness: 0.7 },
      flipper: { color: CREAM, roughness: 0.25 }, flipperRubber: { color: TEAL }, post: { color: TEAL, roughness: 0.4 }, target: { color: '#e8b23a', roughness: 0.4, emissive: '#ffae00' }, ball: { color: '#d3d5d8', roughness: 0.04, metalness: 1 },
    }),
    lighting: {
      background: ['#12181f', '#3a1420'], exposure: 0.74, env: 0.45,
      ambient: { color: '#fff0dc', intensity: 0.3 }, key: { color: '#fff4e2', intensity: 0.95, pos: [-20, 90, 30] },
      lights: [{ color: '#ffc27a', intensity: 50, pos: [26, 92, 16], distance: 70 }, { color: '#6ae0d8', intensity: 14, pos: [6, 60, 14], distance: 50 }, { color: '#ff9a8a', intensity: 26, pos: [28, 24, 16], distance: 55 }],
      bloom: { strength: 0.28, radius: 0.5, threshold: 1 },
    },
    backbox: { title: 'LUCKY TULIP', art: 'art/backglass.svg', bg: '#2a0a12', fg: '#ffcf7a', font: 'Futura, "Century Gothic", sans-serif', frame: '#7a1522', panel: 'rgba(40,10,18,0.9)', display: { type: 'reels' } },
    sound: { style: 'em', root: 62, scale: 'major', bright: 1.1, reverb: 0.2, bumperPitch: 1.1, music },
  },
  rules: {
    howTo: ['Pull just enough to reach the lit tulip.', 'Centre hole spins: 3 alike is a RUSH.', 'In a RUSH fill the trapdoor with balls.', 'Lift and right lane: up to the nails.'],
    game: { balls: 3, replay: 700000 },
    shots: {
      lift: { on: 'lift', phase: 'in', lamp: 'shotLift', name: 'SKY WHEEL' },
      start: { on: 'kicker', id: 'start', lamp: 'shotStart', name: 'START' },
      cruun: { on: 'bowl', phase: 'drop', lamp: 'shotCruun', name: 'CRUUN' },
      bamboo: { on: 'tipper', phase: 'in', lamp: 'shotTip', name: 'BAMBOO' },
      express: { on: 'rollover', id: 'express', lamp: 'shotLane', name: 'EXPRESS' },
      tulip: { on: 'tulip', name: 'ANY TULIP' },
      reach: { on: 'reels:reach', name: 'REACH' },
    },
    story: {
      name: 'An Evening Out',
      description: 'The sky wheel, the express lane or the bamboo begins the next chapter of an evening at the parlour. After all five comes the grand opening.',
      start: ['lift', 'express', 'bamboo'],
      autoLight: true,
      chapters: [
        chapter('spring', 1, 'SPRING IN THE NAILS', ['THE TULIPS ARE OUT', 'LAND IN TWO TULIPS'], [{ shot: 'tulip', count: 2, say: 'INTO THE TULIPS' }], { onStart: [{ part: 'tulL', on: true }, { part: 'tulC', on: true }, { part: 'tulR', on: true }] }),
        chapter('wheel', 2, 'OVER THE ROOFS', ['THE VIEW IS FINE TONIGHT', 'UP TO THE NAILS TWICE'], [{ shot: ['lift', 'express'], count: 2, say: 'SKY WHEEL OR EXPRESS' }]),
        chapter('reach', 3, 'REACH!', ['TWO ALIKE...', 'SHOOT THE START HOLE'], [{ shot: 'start', count: 1, say: 'SHOOT THE START HOLE' }]),
        chapter('bamboo', 4, 'THE GARDEN', ['QUIET, THE BAMBOO', 'FEED IT ONE BALL'], [{ shot: 'bamboo', count: 1, say: 'SHOOT THE BAMBOO' }]),
        chapter('cruun', 5, 'ROUND AND ROUND', ['THREE HOLES, ONE WINNER', 'TWO BALLS IN THE CRUUN'], [{ shot: 'cruun', count: 2, say: 'INTO THE CRUUN' }]),
      ],
      finale: {
        id: 'grand', name: 'GRAND OPENING', lamp: 'finale', image: 'art/chapters/grand.svg', intro: ['FLOWERS AT THE DOOR', 'LIT SHOTS ARE JACKPOTS'], time: 50,
        jackpot: { shots: ['lift', 'start', 'bamboo', 'express', 'tulip'], value: 30000, step: 6000 },
        onStart: [{ gi: 0.6, color: '#ffb0c0' }, { ballSave: 9 }], every: { sec: 2.4, do: [[{ show: 'sparkle', dur: 1 }], [{ flash: 'all', dur: 0.3 }]] }, onEnd: [{ gi: 1 }],
      },
    },
  },
  files: {
    'plugins/parlour.js': `// Lucky Tulip's own plugin: the skill shot, the reach, the Tulip Rush, the counter for balls won, and what moves.
const TULIPS = new Map([['tulL', 'aimL'], ['tulC', 'aimC'], ['tulR', 'aimR']]); // and the lamp below each
const USUAL = ${WIN};
const COUNT = 3;
const FULL = 400; // so many balls won fill the glass pipe
export default {
  id: 'parlour',
  name: 'The Parlour',
  kind: 'feature',
  description: 'Land the plunge in the lit tulip. Three alike opens the trapdoor for the Tulip Rush, and every ball won counts at the end.',
  setup(api) {
    const { lamps, hud, audio } = api;
    const own = () => api.own(() => ({ won: 0, paid: 0, skill: 0 }));
    const bamboo = () => api.part('bamboo').state;
    const money = (n) => n.toLocaleString();
    const say = (text, ms = 2000, pri = 4) => hud.message(text, ms, pri);
    const save = (sec) => { api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + sec); };
    // ---- balls won: three from a shut tulip, ten from an open one, and so on. At the end of the ball they are changed for points
    let shine = 0;
    const win = (n, why) => {
      const me = own();
      const before = me.won;
      me.won += n;
      shine = 1;
      api.score.bonus(n * 50);
      if (why) say(why + '  BALLS WON  ' + me.won, 1500, 2);
      if (Math.floor(me.won / 100) > Math.floor(before / 100)) {
        audio.play('pour');
        api.score.add(10000, 'hundred balls');
        say(Math.floor(me.won / 100) * 100 + ' BALLS WON  10,000', 2200, 4);
      }
    };
    // ---- the skill shot: one of the three tulips is lit and open, and how far the plunger is pulled decides where the ball comes down
    let aim = null;
    let until = 0;
    const noAim = () => {
      if (!aim) return;
      lamps.set(TULIPS.get(aim), false);
      if (own().shut) api.part(aim).off();
      aim = null;
    };
    api.on('ball:ready', (e) => {
      noAim();
      if (api.state.mode === 'attract' || e.relaunch || e.others) return;
      aim = [...TULIPS.keys()].at(Math.floor(api.physics.rand() * 3));
      until = Infinity;
      lamps.blink(TULIPS.get(aim), 3);
      own().shut = !api.part(aim).state.on; // it stands open for this shot, and shuts again if nobody comes
      if (own().shut) api.part(aim).on();
    });
    api.on('ball:launch', () => { if (aim) until = api.game.t + 9; });
    api.on('tulip', (e) => {
      if (aim && e.id === aim) own().shut = false;
      if (aim && e.id === aim && api.game.t < until) {
        const pts = 10000 + 5000 * Math.min(3, own().skill++);
        api.score.add(pts, 'skillshot', { x: e.x, y: e.y });
        say('SKILL SHOT  ' + money(pts), 2200, 5);
        audio.play('jackpot');
        api.fx.burst(e.x, e.y, { color: '#ffb0c0', count: 40, speed: 80 });
        api.part('reels').on({ spin: 1 });
      }
      noAim();
      win(e.open ? 10 : 3, e.open ? 'OPEN TULIP' : null);
    });
    // ---- the start hole and the cruun outside of a rush
    let rush = 0; // which round is on
    let rounds = 0;
    let last = 0; // until when the cruun can save the rush
    let quiet = false;
    const usual = () => api.part('reels').on({ win: USUAL });
    api.on('kicker', (e) => { if (e.id === 'start') win(3); });
    api.on('bowl', (e) => {
      if (e.phase !== 'drop') return;
      if (e.hole !== 'win') { win(1); return; }
      win(20);
      audio.play('jackpot');
      if (last) { more(); return; }
      for (const id of TULIPS.keys()) api.part(id).on();
      api.part('reels').on({ win: 0.22, spin: 1 });
      say('THE GOLDEN HOLE  TULIPS OPEN, A LUCKY SPIN', 2600, 4);
    });
    // two alike: the parlour holds its breath
    const hush = (on) => {
      if (quiet === on) return;
      quiet = on;
      api.lights.gi(on ? 0.4 : 1, on ? '#ff8aa0' : null);
    };
    let beat = 0;
    api.on('reels:reach', () => { hush(true); beat = 0; say('REACH!', 2600, 4); });
    api.on('reels:miss', () => { hush(false); usual(); });
    // ---- the Tulip Rush
    const open = () => {
      say('ROUND ' + rush + ' OF ' + rounds + '  FILL THE TRAPDOOR', 2200, 4);
      api.part('door').on({ sec: 18, count: COUNT });
    };
    const over = () => {
      rush = 0;
      last = 0;
      rest(false);
      lamps.set('golden', false);
      audio.scene(null);
      api.room(null);
    };
    const more = () => {
      last = 0;
      lamps.set('golden', false);
      rounds = Math.min(9, Math.max(rounds, rush) + 1);
      rush++;
      say('THE RUSH GOES ON', 1600, 5);
      save(6);
      api.after(1.4, () => { if (rush) open(); });
    };
    api.on('reels:win', (e) => {
      hush(false);
      usual();
      win(15);
      api.fx.flash('#ffd0a0', 500);
      if (rush) { rounds = Math.min(9, rounds + 1); say('ONE MORE ROUND', 1800, 5); return; }
      rush = 1;
      rounds = e.face === '7' ? 5 : 3;
      say('TULIP RUSH  ' + rounds + ' ROUNDS', 2600, 5);
      audio.play('fanfare');
      audio.scene('multi');
      api.room({ color: '#ff5a78', level: 0.85, sweep: 0.3 });
      lamps.show('sparkle', { dur: 1.6 });
      save(8);
      // the bamboo pours out what it has collected, or there is one more
      if (bamboo().queue.length) api.part('bamboo').on({ tip: true }); else api.ball.serve(1);
      api.after(1.6, () => { if (rush) open(); });
    });
    api.on('trapdoor', (e) => {
      const pts = 3000 * rush;
      if (pts) api.score.add(pts, 'rush', { x: 26, y: 32 });
      win(5);
      audio.play('count', { n: e.got });
    });
    api.on('trapdoor:shut', (e) => {
      if (!rush) return;
      if (e.got >= COUNT && rush >= rounds) {
        api.score.add(100000, 'grand rush');
        say('ALL ROUNDS FULL  100,000', 3000, 5);
        audio.play('fanfare');
        win(50);
        over();
      } else if (e.got >= COUNT) {
        const pts = 15000 * rush;
        api.score.add(pts, 'rush');
        say('ROUND ' + rush + ' FULL  ' + money(pts), 1300, 5);
        rush++;
        api.after(1.4, () => { if (rush) open(); });
      } else {
        last = api.game.t + 15;
        lamps.blink('golden', 3);
        say('LAST CHANCE  THE GOLDEN HOLE IN THE CRUUN', 2600, 5);
      }
    });
    // ---- the bamboo: three balls, and it tips over by itself
    api.on('tipper', (e) => {
      if (e.phase === 'in') win(5);
      if (e.phase !== 'tip') return;
      rest(true);
      save(5);
      audio.play('pour');
      if (!rush) say('THE BAMBOO TIPS', 2000, 4);
    });
    // after that the gardener lets it rest: it hands balls back until a rush is over or the garden chapter begins. If it kept
    // on collecting while several balls are in play, the machine would go on serving new ones
    const rest = (on) => {
      if (!!own().rest === on) return;
      own().rest = on;
      if (on) api.after(3, () => { if (own().rest) api.part('bamboo').off(); });
      else wake();
    };
    // not while a ball is on its way through it: that one would stay in there, and nobody would miss it
    const wake = () => {
      if (own().rest) return;
      if (bamboo().queue.length && !bamboo().on) api.after(0.5, wake); else api.part('bamboo').on();
    };
    api.on('chapter', (e) => { if (e.id === 'bamboo' && e.phase === 'start') rest(false); });
    const reset = () => {
      noAim();
      hush(false);
      if (rush) { api.part('door').off(); over(); }
    };
    api.on('ball:end', reset);
    api.on('tilt', reset);
    api.on('player', reset);
    api.on('game:start', reset);
    api.onFrame(({ dt }) => {
      if (aim && api.game.t > until) noAim();
      if (last && api.game.t > last) { say('RUSH OVER  BALLS WON  ' + own().won, 2200, 4); over(); }
      if (quiet && (beat -= dt) < 0) { beat = 0.8; audio.play('heart'); }
      shine = Math.max(0, shine - 1.2 * dt);
      paw += dt * (2 + 9 * shine);
      api.fx.toy('paw', (c) => { c.rotation.x = 0.28 + 0.34 * Math.sin(paw); });
      const top = Math.min(1, own().won / FULL) * 7.4;
      heap += (top - heap) * Math.min(1, 2 * dt);
      api.fx.toy('heap', (c) => { c.position.y = heap; });
      if (ride > 0) ride = Math.min(1, ride + dt / 4.5); // over the bridge, and next time back
      const way = ride * ride * (3 - 2 * ride);
      api.fx.toy('railcar', (c) => { c.position.x = ${TRAIN.to - TRAIN.from} * (east ? way : 1 - way); });
      if (ride === 1) { ride = 0; east = !east; }
    });
    // ---- what moves: the cat's paw, the pipe of balls won, the railcar
    let paw = 0;
    let heap = 0;
    let ride = 0;
    let east = true;
    api.on('rollover', (e) => {
      if (e.def?.id !== 'express') return;
      if (!ride) ride = 0.001;
      audio.play('horn');
    });
    // ---- voices
    audio.define('horn', (a) => [3, 1].forEach((n, i) => { for (const k of [0, 2]) a.tone({ f: a.note(n - 1 + k, 0), dur: 0.26, gain: 0.07, type: 'square', t: i * 0.24 }); }));
    audio.define('heart', (a) => { a.tone({ f: 62, f2: 40, dur: 0.16, gain: 0.5, type: 'sine' }); a.tone({ f: 56, f2: 38, dur: 0.18, gain: 0.35, type: 'sine', t: 0.2 }); });
    audio.define('count', (a, p) => { a.tone({ f: a.note((p.n || 1) - 1, 1), dur: 0.22, gain: 0.14, type: 'triangle' }); a.ring({ f: 2600, dur: 0.14, gain: 0.08 }); });
    audio.define('pour', (a) => { for (let i = 0; i < 16; i++) a.ring({ f: 2100 + 190 * ((i * 7) % 9), dur: 0.09, gain: 0.07, t: i * 0.045 }); });
    audio.define('fanfare', (a) => [1, 1, 1, 3, 5, 3, 5, 8].forEach((n, i) => a.tone({ f: a.note(n - 1, 0), dur: i === 7 ? 0.7 : 0.16, gain: 0.13, type: 'sawtooth', t: i * 0.13 })));
    return () => { reset(); };
  },
};
`,
  },
};
