// NIGHT TRAIN: a heist on a night express, cut out of paper. Two ramps cross over a locomotive that stands in the middle.
import { base, storyRing, AUTHORS, MAT } from './lib.mjs';

const C = { green: '#0f3a30', brass: '#e0b04c', cream: '#f5ead0', red: '#e0342b', moon: '#bfe3ee', steam: '#dfeee6' };

// ---- the figures: pieces as in src/render/parts/toys.js. The engine faces the player, its chimney over the spot that is hit --------
const UP = Math.PI / 2;
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const BRASS = { color: '#e3b052', metalness: 1, roughness: 0.24 };
const STEEL = { color: '#c9d0d6', metalness: 1, roughness: 0.28 };
const IRON = { color: '#20272a', roughness: 0.55, finish: 'cast' };
const PAINT = { color: '#17694d', roughness: 0.26, finish: 'plastic' };
const RED = { color: '#d92f27', roughness: 0.32, finish: 'plastic' };
const LIT = { color: '#fff3cf', emissive: '#ffca6a', glow: 2.6, roughness: 0.2 };
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI)));

function engine(x, y) {
  const Z = 3.15; // the middle of the boiler
  const lying = (from, outline, more) => ({ shape: 'turned', outline, at: [0, from, Z], rot: [UP, 0, 0], ...more }); // turned pieces along the boiler, from back to front
  const band = (at) => lying(at, [[1.8, 0], [2.02, 0], [2.02, 0.26], [1.8, 0.26]], { round: 0.05, ...BRASS });
  return neat({
    id: 'engine', x, y, r: 2.9, points: 1500,
    base: [
      { shape: 'box', size: [4.3, 11.6, 0.4], at: [0, 3.9, 0.3], round: 0.08, ...IRON },
    ],
    parts: [
      // boiler with its bands, the black smokebox and its door
      lying(6.4, [[1.86, 0], [1.86, 6.3]], PAINT), band(6.1), band(4.1), band(2.1), band(0.35),
      lying(0.12, [[1.9, 0], [1.9, 1.75], [1.98, 1.8], [1.98, 2.02], [1.84, 2.1], [1.5, 2.12], [1.46, 2.2], [1.34, 2.36, 0.15], [0.8, 2.56, 0.4], [0, 2.62]], { round: 0.04, ...IRON }),
      lying(-1.9, [[1.5, 0], [1.62, 0], [1.62, 0.16], [1.5, 0.16]], { round: 0.04, ...BRASS }),
      ...ring(20, 1.76, (a, b) => ({ shape: 'sphere', size: [0.075, 0.06, 0.075], at: [a, -2, Z + b], ...STEEL })),
      { shape: 'rod', points: [[-0.42, 0, 0.42], [0.42, 0, -0.42]], size: [0.075], at: [0, -2.62, Z], ...STEEL }, { shape: 'rod', points: [[-0.42, 0, -0.42], [0.42, 0, 0.42]], size: [0.075], at: [0, -2.62, Z], ...STEEL },
      { shape: 'sphere', size: [0.2, 0.16, 0.2], at: [0, -2.6, Z], ...BRASS },
      ...[0.62, -0.62].map((d) => ({ shape: 'box', size: [1.5, 0.12, 0.2], at: [-0.72, -2.36, Z + d], round: 0.05, ...BRASS })),
      { shape: 'plate', points: [[-0.62, -0.24], [0.62, -0.24], [0.62, 0.24], [-0.62, 0.24]], size: [0.1], at: [0, -2.3, Z - 1.2], rot: [UP, 0, 0], round: 0.1, ...BRASS, relief: { text: '1931', size: 0.36, at: [0, 0], cut: 0.05, ink: '#20140a' } },
      // chimney, steam dome, safety valves, whistle
      { shape: 'turned', outline: [[0.98, 4.7], [0.66, 5], [0.56, 5.3], [0.6, 6.3], [0.8, 6.42], [0.86, 6.62], [0.72, 6.76], [0.5, 6.7], [0.44, 6]], at: [0, -0.9, 0], round: 0.06, ...IRON },
      { shape: 'turned', outline: [[0.6, 6.26], [0.86, 6.38], [0.93, 6.6], [0.86, 6.8], [0.7, 6.82]], at: [0, -0.9, 0], round: 0.05, ...BRASS },
      { shape: 'turned', outline: [[1.06, 4.75], [0.82, 5.05, 0.1], [0.8, 5.6, 0.2], [0.62, 6, 0.3], [0, 6.2]], at: [0, 1.5, 0], round: 0.1, ...BRASS },
      { shape: 'turned', outline: [[0.7, 4.85], [0.56, 5.1], [0.56, 5.45], [0.4, 5.62], [0, 5.68]], at: [0, 3.5, 0], round: 0.08, ...PAINT },
      ...[-0.24, 0.24].map((d) => ({ shape: 'turned', outline: [[0.17, 4.9], [0.17, 5.5], [0.1, 5.56], [0.1, 5.85], [0, 5.88]], at: [d, 4.9, 0], round: 0.02, ...BRASS })),
      { shape: 'rod', points: [[-1.75, 6, 1.1], [-1.86, 3, 1.1], [-1.86, -1.6, 1.1]], size: [0.07], at: [0, 0, Z - 0.1], mirror: true, ...STEEL },
      // running boards, cylinders and the red beam with its buffers
      { shape: 'box', size: [0.95, 8.4, 0.16], at: [2, 2.5, 2.05], round: 0.05, mirror: true, color: C.cream, roughness: 0.45 },
      { shape: 'box', size: [0.12, 8.4, 0.34], at: [2.48, 2.5, 1.94], round: 0.05, mirror: true, ...RED },
      { shape: 'turned', outline: [[0.3, -0.12], [0.62, -0.1], [0.62, 0.12], [0.56, 0.16], [0.56, 1.5], [0.62, 1.54], [0.62, 1.74], [0.3, 1.8], [0, 1.86]], at: [1.92, 0.2, 1.22], rot: [UP, 0, 0], round: 0.03, mirror: true, ...PAINT },
      { shape: 'box', size: [4, 0.44, 0.86], at: [0, -2, 1.36], round: 0.09, ...RED },
      ...[-1.7, -0.5, 0.5, 1.7].flatMap((d) => [1.14, 1.58].map((h) => ({ shape: 'sphere', size: [0.08], at: [d, -2.23, h], ...BRASS }))),
      { shape: 'turned', outline: [[0.26, 0], [0.26, 0.3], [0.46, 0.34], [0.5, 0.46, 0.05], [0, 0.56]], at: [1.12, -2.2, 1.36], rot: [UP, 0, 0], round: 0.03, mirror: true, ...STEEL },
      { shape: 'torus', size: [0.2, 0.06], at: [0, -2.36, 1.1], ...IRON },
      // the slatted guard under it
      ...Array.from({ length: 9 }, (_, i) => ({ shape: 'rod', points: [[(i - 4) * 0.42, -2.05, 0.98], [(i - 4) * 0.36, -2.6 + Math.abs(i - 4) * 0.12, 0.16]], size: [0.075], ...BRASS })),
      { shape: 'rod', points: [[-1.5, -2.14, 0.16], [0, -2.66, 0.16], [1.5, -2.14, 0.16]], size: [0.08], round: 0.3, ...BRASS },
      // lamps: the big one before the chimney, two small ones on the beam
      { shape: 'box', size: [0.5, 0.5, 0.3], at: [0, -1.95, 5], round: 0.06, ...IRON },
      { shape: 'turned', outline: [[0, 0], [0.42, 0], [0.56, 0.16], [0.58, 0.8], [0.66, 0.86], [0.66, 1], [0.54, 1.02], [0.5, 0.9]], at: [0, -1.5, 5.6], rot: [UP, 0, 0], round: 0.03, ...BRASS },
      { shape: 'sphere', size: [0.52, 0.2, 0.52], at: [0, -2.42, 5.6], ...LIT },
      { shape: 'turned', outline: [[0.24, 0], [0.24, 0.3], [0.3, 0.34], [0.22, 0.4]], at: [1.7, -2, 2.1], rot: [UP, 0, 0], round: 0.02, mirror: true, ...BRASS },
      { shape: 'sphere', size: [0.2, 0.1, 0.2], at: [1.7, -2.36, 2.1], mirror: true, ...LIT },
      // the cab, its round windows alight, and the roof
      { shape: 'box', size: [4.7, 2.9, 3.3], at: [0, 7.8, 3.7], round: 0.14, ...PAINT },
      { shape: 'turned', outline: [[0.42, 0], [0.56, 0], [0.56, 0.12], [0.42, 0.12]], at: [1.72, 6.34, 4.5], rot: [UP, 0, 0], round: 0.03, mirror: true, ...BRASS },
      { shape: 'cyl', size: [0.44, 0.44, 0.08], at: [1.72, 6.3, 4.5], rot: [UP, 0, 0], mirror: true, ...LIT, glow: 1.5 },
      { shape: 'turned', outline: [[0, 0], [2.7, 0], [2.7, 0.3, 0.1], [2.2, 0.62, 0.6], [0, 0.86]], size: [1, 0.68, 1], at: [0, 7.8, 5.3], round: 0.08, color: C.cream, roughness: 0.5 },
      { shape: 'box', size: [1.2, 0.8, 0.24], at: [0, 7.8, 6.16], round: 0.08, ...RED },
      { shape: 'rock', size: [3, 0.9, 1], at: [0, 9.4, 3], seed: 5, color: '#15181a', roughness: 0.9 },
    ],
  });
}

/** Ribs and ends of a mail car around the ball lock: the balls stay in plain sight. (x, y) is the middle of the lane. */
function mailCar(x, y) {
  const rib = (d) => ({ shape: 'rod', points: [[-2.05, d, 0.1], [-2.05, d, 2.9], [-1.4, d, 3.75], [0, d, 4.05], [1.4, d, 3.75], [1.75, d, 2.9], [1.75, d, 0.1]], size: [0.11], round: 0.5, ...BRASS });
  return neat({
    id: 'mailcar', x, y,
    base: [
      ...[-3.7, -1.1, 1.5, 4.1].map(rib),
      ...[-1.4, 0, 1.4].map((d) => ({ shape: 'rod', points: [[d, -4, d ? 3.75 : 4.05], [d, 4.4, d ? 3.75 : 4.05]], size: [0.07], ...BRASS })),
      // the sign over its front end, with a little roof
      { shape: 'plate', points: [[-2, 0], [1.7, 0], [1.7, 1], [1, 1.42], [-0.15, 1.6], [-1.3, 1.42], [-2, 1]], size: [0.2], at: [0, -4, 3.1], rot: [UP, 0, 0], round: 0.12, ...RED, relief: { text: 'MAIL', size: 0.95, at: [-0.15, 0.68], cut: -0.06, ink: C.cream } },
      { shape: 'rod', points: [[-2.1, 0, 4.1], [-1.3, 0, 4.58], [-0.15, 0, 4.78], [1, 0, 4.58], [1.8, 0, 4.1]], size: [0.13], round: 0.4, at: [0, -4.04, 0], color: C.cream, roughness: 0.4 },
    ],
    parts: [{ shape: 'sphere', size: [0.26], at: [-2.05, -4.05, 3.1], ...LIT, emissive: '#ff4a2a', color: '#ff8a6a' }],
  });
}

function waterTower(x, y) {
  const wood = { color: '#8a5a33', fade: '#4a2f1a', finish: 'wood', roughness: 0.8 };
  return neat({
    id: 'watertower', x, y, z: -0.5,
    base: [
      ...[0.785, 2.356, 3.927, 5.498].map((a) => ({ shape: 'rod', points: [[2 * Math.cos(a), 2 * Math.sin(a), 0], [1.5 * Math.cos(a), 1.5 * Math.sin(a), 4.6]], size: [0.17], ...wood })),
      ...[1.4, 3].map((h) => ({ shape: 'torus', size: [1.9 - h * 0.1, 0.07], at: [0, 0, h], rot: [UP, 0, 0], ...IRON })),
      { shape: 'cyl', size: [2.35, 2.35, 0.28], at: [0, 0, 4.7], round: 0.08, ...wood },
      { shape: 'turned', outline: [[2, 4.84], [2.08, 6.2, 1], [1.94, 7.7], [0, 7.7]], grooves: { n: 22, deep: 0.07 }, ...wood, color: '#a56a3a' },
      ...[5.2, 6.2, 7.2].map((h, i) => ({ shape: 'torus', size: [[2.05, 2.1, 2.02][i], 0.07], at: [0, 0, h], rot: [UP, 0, 0], ...BRASS })),
      { shape: 'turned', outline: [[2.3, 7.66], [2.36, 7.8], [1.2, 8.7, 0.3], [0.24, 9.2], [0, 9.24]], grooves: { n: 16, deep: 0.05, from: 7.8 }, round: 0.05, color: C.green, roughness: 0.5 },
      { shape: 'sphere', size: [0.22], at: [0, 0, 9.36], ...BRASS },
      { shape: 'rod', points: [[-1.2, -1.4, 5], [-2, -2, 4.6], [-2.4, -2.3, 3.2]], size: [0.2], round: 0.5, ...IRON },
      { shape: 'plate', points: [[-0.9, -0.42], [0.9, -0.42], [0.9, 0.42], [-0.9, 0.42]], size: [0.12], at: [-0.35, -2.14, 6.2], rot: [UP, -0.17, 0], round: 0.1, color: C.cream, roughness: 0.4, relief: { text: 'WATER', size: 0.5, at: [0, 0], cut: 0.05, ink: C.red } },
    ],
    parts: [{ shape: 'sphere', size: [0.12], at: [0, 0, 9.55], ...LIT }],
  });
}

/** The six wheels of the engine, the rods that couple them and the ones that drive them. The two sides are a quarter of a turn apart, or it could not start. */
function wheels(x, y) {
  const [pace, crank] = [1.7, 0.36]; // rad/s, cm
  const side = (s, name) => {
    const pin = s < 0 ? [0, crank] : [-crank, 0];
    const wheel = (d, i) => ({
      id: `${name}${i}`, at: [s * 2.2, d, 0], rot: [0, UP, 0], move: [{ spin: pace }],
      parts: [
        { shape: 'ring', size: [0.9, 0.1, 0.4], ...STEEL }, { shape: 'ring', size: [0.81, 0.12, 0.3], ...RED },
        { shape: 'box', size: [0.09, 0.52, 0.14], at: [0, 0.45, 0], around: 10, ...RED }, { shape: 'cyl', size: [0.25, 0.25, 0.46], ...RED },
        { shape: 'box', size: s < 0 ? [0.8, 0.28, 0.26] : [0.28, 0.8, 0.26], at: [-pin[0] * 1.5, -pin[1] * 1.5, 0], ...RED },
        { shape: 'cyl', size: [0.12, 0.12, 0.5], at: [...pin, s * 0.2], ...STEEL },
      ],
      ...(i === 1 ? { nodes: [{ id: `${name}Pin`, at: [...pin, s * 0.52] }] } : {}),
    });
    return [
      ...[1.6, 4.1, 6.6].map(wheel),
      { id: `${name}Rod`, at: [s * 2.5, 4.1, 0], move: [{ orbit: crank, sec: (2 * Math.PI) / pace, axis: 'x', phase: s < 0 ? 0 : 0.25 }], parts: [{ shape: 'box', size: [0.13, 5.7, 0.26], ...STEEL }, ...[-2.5, 0, 2.5].map((d) => ({ shape: 'cyl', size: [0.24, 0.24, 0.18], at: [0, d, 0], rot: [0, UP, 0], ...STEEL }))] },
      { id: `${name}Drive`, at: [s * 2.72, 1.7, 0.05], move: [{ aim: `${name}Pin`, stretch: true }], parts: [{ shape: 'rod', points: [[0, 0, 0], [0, 0, 2.4]], size: [0.1], ...BRASS }] },
    ];
  };
  return { id: 'wheels', x, y, z: 1.02, float: 0, hum: 0, nodes: [...side(-1, 'l'), ...side(1, 'r')], poses: { fast: { sec: 1.5, bounce: 0, speed: 2.6 } } };
}

/** The mast of a signal. Its two arms are the plugin's: they fall, and their lamps turn from red to green, when the points are set. */
function signal(x, y) {
  return neat({
    id: 'signal', x, y, z: -0.5,
    base: [
      { shape: 'turned', outline: [[1.1, 0], [1.1, 0.3], [0.7, 0.5], [0.42, 0.8], [0.34, 1.5], [0.24, 9.4], [0.34, 9.5], [0.34, 9.64], [0.12, 9.9], [0.1, 10.3], [0, 10.4]], round: 0.05, color: C.cream, roughness: 0.4 },
      { shape: 'turned', outline: [[0.34, 1.7], [0.42, 1.8], [0.42, 2.6], [0.33, 2.7]], round: 0.04, ...RED },
      ...Array.from({ length: 8 }, (_, i) => ({ shape: 'rod', points: [[-0.9, 0.3, 1.5 + i], [-0.3, 0.3, 1.5 + i]], size: [0.04], ...STEEL })),
      ...[-0.9, -0.3].map((d) => ({ shape: 'rod', points: [[d, 0.3, 0.1], [d, 0.3, 9.1]], size: [0.05], ...STEEL })),
      ...[8.5, 6.1].map((h) => ({ shape: 'turned', outline: [[0.2, 0], [0.2, 0.9], [0.28, 0.95], [0, 1]], at: [0, 0, h], rot: [UP, 0, 0], round: 0.02, ...BRASS })),
    ],
    parts: [{ shape: 'sphere', size: [0.14], at: [0, 0, 10.4], ...BRASS }],
  });
}

const music = {
  bpm: 152, beats: 4, swing: 0.3, echo: 0.5,
  band: { lead: ['horn', 0.8], second: ['vibes', 0.6], arp: ['guitar', 0.5], pad: ['horn', 0.3], bass: ['contrabass', 1.1], drums: ['drums', 0.75] },
  parts: {
    platform: { // the engine waits under steam
      chords: 'i | i | iv | V7',
      bass: '1 . . . 5 . . . | 1 . . . 5 . 3 .',
      second: '. . 5 . b5 4 3 . | . | . . 6 . 5 . 4 . | #7, - - - . . . .',
      drums: { brush: 'x . o . x . o . o . o . x . o .' },
    },
    rails: {
      chords: 'i | i | iv7 | i | VI7 | V7 | i VI7 | V7',
      lead: `. . 5 . b5 4 3 1 | . . . . 1 3 4 .   | 6 . 4 . 6 1' . 6 | 5 - - . . . . .
           | . . 6 . 5 4 3 1  | 2 - - 4 - #7, - . | 1 . 3 . 6, . 1 . | 2 - - - . . . .`,
      arp: '. . 1 . . . 5 .', bass: '1 . 3 . 5 . 6 . | 8 . 6 . 5 . 3 .',
      drums: { brush: 'o o x o o o X o o o x o o x X o', kick: 'x . . . x . . .', ride: 'o . . . x . . o' },
    },
    heist: { // on tiptoe along the corridor
      chords: 'i | bII7 | i | V7 | iv | i | bII7 | V7',
      second: `1 . . 3 . . 5 .  | b5 . . 4 . . 2 . | 1 . . 3 . . 5 .  | #7 - . 5 . 4 2 .
             | 4 . . 6 . . 1' . | 7 . . 5 . . 3 .  | 4 . b5 . 4 . 2 . | 2 - #7, - 5, - . .`,
      bass: '1 . . . 1 . . 5 | 1 . . . 5 . 3 .',
      drums: { brush: 'o . x . o . x o', hat: '. . x . . . x .' },
    },
    chase: {
      chords: 'i | i | bII7 | i | iv | iv | V7 | V7',
      lead: `1 1 . 3 . 4 b5 .  | 5 - - . 3 . 1 .  | b5 . 4 . b5 . 4 2 | 1 - - . . . . .
           | 4 4 . 6 . 7 1' .  | 1' - - . 6 . 4 . | 5 . #7 . 2' . 1' . | #7 - 5 - 2 - #7, -`,
      pad: '. . x . . . x .', arp: '1 . 5 . 1 . 5 .', bass: '1 1 3 1 5 1 6 5',
      drums: { kick: 'x . x . x . x .', brush: 'x o o x o o X o x o o x o x X o', snare: '. . x . . . X .' },
    },
    robbery: {
      chords: 'i | VII | VI7 | V7 | i | VII | VI7 V7 | i',
      lead: `5 . 5 5 . 3 5 .   | 4 . 4 4 . 2 4 .  | 3 . 3 4 . 3 1 . | 2 - - #7, - - 5, -
           | 5 . 5 5 . 7 1' . | 7 . 5 4 . 2 4 .  | 3 . 6 . 5 . #7 . | 1' - - - . . 5 .`,
      second: '1 - - - 3 - - - | 2 - - - 7, - - - | 1 - - - 6, - - - | #7, - - - 2 - - -',
      pad: 'x . . x . . x .', bass: '1 . 5 . 1 . 5 6',
      drums: { kick: 'X . x . X . x .', snare: '. . X . . x X .', brush: 'x o x o x o x o x o x o x o x o', crash: 'x . . . | . | . | .' },
    },
    arrival: { chords: 'iv | V7 | i', lead: "4 - 6 - 1' - 6 - | 5 - #7 - 2' - - - | 1' - - - - - - -", bass: '1 - - - 1 - - - | 1 - - - 5 - - - | 1 - - - - - - -', pad: 'x - - -', drums: { brush: 'x . o . x . o . | x . x . o . o . | X . . . . . . .' } },
  },
  fill: { brush: 'x o x o x x x x X x X x X X X X' },
  play: { wait: 'platform', play: 'rails heist rails chase', chapter: 'chase heist', multi: 'robbery', over: 'arrival' },
};

function table() {
  const t = base({ lane: C.brass, flash: C.cream, flash2: C.brass });
  const tunnel = [[47.6, 55.4, -4.4], [41, 47, -4.6], [38, 44.5, -4.6], [31.9, 39, -4.6], [16.3, 37.4, -4.6], [11.4, 40.6, -4.4], [9.4, 42.6, -4.3]];
  t.walls.push(
    // the main line (orbit), the two ramp mouths, and what leads balls from above around their low ends
    { id: 'orbitWall', mat: 'metal', style: 'wire', pts: [[8, 48.6], [7, 55], [7, 78]] },
    { id: 'westGuide', mat: 'metal', pts: [[15, 49.4], [13.6, 56], [13.6, 64.5]] },
    { id: 'westBack', mat: 'metal', pts: [[7, 68], [13.6, 64.5]] },
    { id: 'eastGuideA', mat: 'metal', pts: [[31, 50], [31, 66]] },
    { id: 'eastGuideB', mat: 'metal', pts: [[37.6, 50], [37.6, 63.4]] },
    { id: 'eastBack', mat: 'metal', pts: [[31, 66], [37.6, 63.4]] },
    { id: 'loco', mat: 'metal', style: 'wire', pts: [[19.9, 61.5], [19.9, 69], [22.7, 71.4], [25.5, 69], [25.5, 61.5]] },
    { id: 'platform', mat: 'metal', pts: [[43, 50.8], [44, 58.6], [52, 63.2]] },
    { id: 'flipGuide', mat: 'metal', pts: [[52, 70.5], [49.8, 66.5]] }, // or a ball rests between the side wall and the upper flipper
  );
  t.posts.push(
    { id: 'gp1', x: 8, y: 48.6, r: 0.5, mat: 'metal' }, { id: 'gp2', x: 15, y: 49.4, r: 0.5, mat: 'metal' },
    { id: 'gp3', x: 31, y: 50, r: 0.5, mat: 'metal' }, { id: 'gp4', x: 37.6, y: 50, r: 0.5, mat: 'metal' },
    { id: 'gp5', x: 43, y: 50.8, r: 0.5, mat: 'metal' }, { id: 'gp6', x: 7, y: 78, r: 0.5, mat: 'metal' },
  );
  // the outlanes a little wider than usual, for a fast table
  for (const w of t.walls) if (w.id === 'railL' || w.id === 'railR') for (const i of [0, 1]) w.pts[i][0] = w.id === 'railL' ? 3.65 : 48.5;
  t.flippers.push({ id: 'flipU', x: 50.4, y: 65, len: 6.6, rBase: 1.5, rTip: 0.9, restDeg: -29.8, upDeg: 29.8, dir: -1, key: 'right', power: 0.92 });
  [[40, 43.2], [43.8, 47], [47.6, 50.8]].forEach(([a, b], i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: [51, a], b: [51, b], points: 250 }));
  t.standups.push({ id: 'sig1', a: [1, 40], b: [1, 43.8], mat: 'plastic', points: 500 }, { id: 'sig2', a: [1, 45], b: [1, 48.8], mat: 'plastic', points: 500 });
  [[19, 77.5], [21.5, 87.5], [29, 80]].forEach(([x, y], i) => t.bumpers.push({ id: 'b' + (i + 1), x, y, r: 2.8, points: 100 }));
  t.spinners.push({ id: 'spin1', x: 3.5, y: 62, w: 6.2, h: 2.2, lamp: 'spin' });
  t.holes.push({ id: 'scoop', x: 47.6, y: 55.4, r: 2.5, to: 'tunnel', points: 1500 });
  t.varis = [{ id: 'safe', x: 39.5, y: 80.5, angleDeg: 110, w: 3.6, len: 5 }];
  t.popups = [{ id: 'buffer', x: 26, y: 7.6, r: 0.9, secs: 8 }]; // the buffer stop at the end of the line
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, each: false }];
  // the mail car stands on the siding above the upper flipper: what comes round the main line rolls into it, or through it
  t.locks = [{ id: 'mail', x: 50, y: 84.5, path: [[50.05, 82], [50.05, 73.6]], size: 3, exit: { angleDeg: 268, speed: 90 } }];
  t.ramps.push(
    { id: 'tunnel', kind: 'tunnel', speed: 95, path: tunnel, exit: { pop: true, vx: -13, vy: -20, spread: 4 } },
    { id: 'west', entry: { x: 10.8, y: 53, r: 2.6, minSpeed: 8 }, width: 4.4, styles: [[0, 'ramp'], [5, 'wire']],
      path: [[11, 51.5, 0.15], [10.4, 57.5, 1.5], [10.2, 65, 3.6], [10.2, 73, 4.8], [10.8, 80.5, 5.3], [14, 87.5, 6], [21, 91, 6.8]], next: 'yard' },
    { id: 'yard', width: 4.2, styles: [[0, 'wire']], path: [[21, 91, 6.8], [29, 91.3, 6.65], [37, 91, 6.5]], next: 'local', switch: { by: 'points', to: 'siding' } }, // a short piece downhill, so that no ball can roll back over the points
    { id: 'local', width: 4.2, styles: [[0, 'wire']], path: [[37, 91, 6.5], [42.4, 88.6, 6.3], [45, 82, 5.9], [45.2, 73, 5.3], [42.8, 62, 4.7], [41.2, 54, 4.2], [41, 47, 3.8], [43, 41, 3.45], [46.8, 36.3, 3.2]], exit: { maxSpeed: 50, spread: 3 } },
    { id: 'siding', width: 4.2, styles: [[0, 'wire']], path: [[37, 91, 6.5], [43, 91.8, 5.8], [48.2, 89.6, 4.6], [50, 85.6, 3.4]], exit: { maxSpeed: 60, spread: 0 } },
    { id: 'east', entry: { x: 34.3, y: 53, r: 2.6, minSpeed: 8 }, width: 4.4, styles: [[0, 'ramp'], [5, 'wire']],
      path: [[34.3, 51.5, 0.15], [34.4, 58, 1.8], [35.2, 65, 3.8], [36.4, 72, 5.8], [33.6, 79.5, 7.6], [26, 83.6, 8.6], [16, 84.4, 8.8], [7.5, 81.5, 8.3], [3.6, 74, 7.4], [3.1, 64, 6.3], [3.1, 52, 4.9], [3.6, 43, 3.8], [5.2, 36.5, 3.2]], exit: { maxSpeed: 50, spread: 3 } },
  );
  t.diverters = [{ id: 'points', x: 37.4, y: 91.2, len: 4.2, a0Deg: 24, a1Deg: -34, z: 6.5 }];
  t.toys = [engine(22.7, 61), mailCar(50.05, 78.4), waterTower(51.2, 103.4), signal(4.7, 103.4)];
  t.contraptions = [wheels(22.7, 61)];
  const shot = (id, x, y, rotDeg, color, more) => ({ id, x, y, size: 1.35, shape: 'arrow', color, rotDeg, group: 'shots', ...more });
  t.lamps.push(
    ...[41.6, 45.4, 49.2].map((y, i) => ({ id: 'dropA' + (i + 1), x: 48.8, y, size: 0.95, shape: 'circle', color: C.red, group: 'drops' })),
    shot('shotLine', 6.5, 46.4, 97, '#7dffb0', { size: 1.2 }), { id: 'spin', x: 3.5, y: 55, size: 1.1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    shot('shotBoard', 13.4, 45.6, 101, '#ffb347'), shot('shotEngine', 22.9, 55, 90, C.red, { size: 1.25 }), shot('shotRoofs', 33.8, 45.6, 84, C.moon),
    shot('shotPlatform', 45, 46.6, 63, '#ffe14a'), shot('shotSafe', 41.6, 74.6, 110, '#ffcf5a', { size: 1.2 }), shot('shotDrops', 46.3, 41.6, 0, C.red, { size: 1.1 }),
    { id: 'jackpot', x: 28.2, y: 57.2, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(24, 45.2, 5.6, [C.brass, C.red, '#ffe14a', C.moon, '#7dffb0']),
    ...[[38, 44.5], [31.9, 39], [16.3, 37.4]].map(([x, y], i) => ({ id: 'tun' + (i + 1), x, y, size: 0.55, shape: 'circle', color: C.brass, group: 'tunnel' })),
  );
  for (const l of t.lamps) if (l.group === 'mult') { l.y -= 1.4; l.x -= 1; } // room for the name around the ring
  t.flashers.push({ id: 'flMid', x: 29.2, y: 68, z: 2.4, color: C.red, group: 'mid' });
  return t;
}

export default {
  manifest: {
    format: 1, id: 'night-train', name: 'Night Train', version: '1.0.0', order: 60, theme: 'fast',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A heist on the night express. Two crossing ramps, points that turn before your eyes, a mail car that keeps three balls, a safe to crack and a locomotive that lets off steam.',
    plugins: ['plugins/express.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 8.2, saucer: { captureSpeed: 450 }, flipper: { upSpeed: 40, upAccel: 4300 }, bumper: { kick: 190 }, sling: { kick: 215 } },
  table: table(),
  skin: {
    emblem: 'star',
    palette: { bg1: '#0f3a30', bg2: '#06140f', line: C.cream, accent: C.brass, accent2: C.red, text: C.cream, ui: C.brass },
    playfield: { art: 'art/playfield.svg', font: 'Georgia, serif', glow: 0 },
    materials: MAT({ wall: { color: '#0c2a22', roughness: 0.45 }, cabinet: { color: '#0d2f27', roughness: 0.4 }, rail: { color: '#e2bd6a', roughness: 0.22, metalness: 1 }, plastic: { color: C.cream, roughness: 0.35 }, rubber: { color: '#14110e', roughness: 0.85 }, post: { color: C.brass, roughness: 0.3, metalness: 1 }, sling: { color: C.red, roughness: 0.7 }, flipper: { color: C.cream, roughness: 0.35 }, flipperRubber: { color: C.red }, bumperBody: { color: '#b98a35', roughness: 0.3, metalness: 1 }, bumperCap: { color: '#14523f', roughness: 0.3, emissive: '#1c8a62' }, bumperRing: { color: C.brass }, target: { color: C.cream, roughness: 0.4, emissive: '#7a4a10' }, dropTarget: { color: C.red, roughness: 0.4 }, ramp: { color: '#dff5e6', roughness: 0.08, metalness: 0.2, opacity: 0.42 } }),
    lighting: {
      background: ['#020806', '#0b211b'], exposure: 0.86, env: 0.42,
      ambient: { color: '#d7efe4', intensity: 0.34 }, key: { color: '#e6f4ff', intensity: 1.2, pos: [20, 90, 34] },
      lights: [{ color: '#ffb45a', intensity: 120, pos: [24, 60, 14], distance: 60 }, { color: '#9fd8ff', intensity: 80, pos: [8, 92, 16], distance: 60 }, { color: '#ffcf8a', intensity: 60, pos: [26, 20, 16], distance: 60 }],
      bloom: { strength: 0.34, radius: 0.55, threshold: 0.94 },
    },
    backbox: { title: 'NIGHT TRAIN', art: 'art/backglass.svg', bg: '#06140f', fg: C.brass, font: 'Georgia, serif', frame: '#8a6a2a', display: { type: 'alpha', color: '#ffb03a' } },
    sound: { style: 'em', root: 55, scale: 'minor', bright: 0.95, reverb: 0.28, bumperPitch: 0.8, music },
  },
  rules: {
    howTo: ['The platform (right) starts a chapter.', 'Couplings and signals light the next.', 'All 3 couplings open the mail car.', 'Five chapters lead to the Last Station.'],
    game: { balls: 3, replay: 420000, skill: { top1: 5000, top2: 25000, top3: 10000 } },
    shots: {
      board: { on: 'ramp', id: 'west', phase: 'exit', lamp: 'shotBoard', name: 'ALL ABOARD' },
      roofs: { on: 'ramp', id: 'east', phase: 'exit', lamp: 'shotRoofs', name: 'OVER THE ROOFS' },
      line: { on: 'spinner', lamp: 'shotLine', name: 'MAIN LINE' },
      engine: { on: 'bash', id: 'engine', lamp: 'shotEngine', name: 'ENGINE' },
      platform: { on: 'hole', id: 'scoop', lamp: 'shotPlatform', name: 'PLATFORM' },
      safe: { on: 'vari', lamp: 'shotSafe', name: 'THE SAFE' },
      coupling: { on: 'drop', lamp: 'shotDrops', name: 'COUPLINGS' },
      signal: { on: 'standup', name: 'THE SIGNALS' },
      mail: { on: 'lock', phase: 'keep', name: 'THE MAIL CAR' },
    },
    story: {
      name: 'The Night Express',
      description: 'The platform starts a chapter. Two hits on the couplings or the signals light the next one. Play all five to reach the Last Station.',
      start: 'platform',
      qualify: { shot: ['coupling', 'signal'], count: 2, say: 'THE PLATFORM IS LIT' },
      chapters: [
        { id: 'board', name: 'BOARD THE TRAIN', lamp: 'ch1', image: 'art/chapters/board.svg', intro: ['IT IS LEAVING', 'RUN THEN JUMP ON'], time: 60, shotScore: 3000, award: 40000,
          goals: [{ shot: 'line', count: 5, say: 'RUN ALONG THE MAIN LINE' }, { shot: 'board', count: 1, say: 'JUMP ON: LEFT RAMP' }], onStart: [{ gi: 0.55, color: '#ffcf8a' }, { sound: 'whistle' }] },
        { id: 'wagon', name: 'UNCOUPLE THE WAGON', lamp: 'ch2', image: 'art/chapters/wagon.svg', intro: ['SPLIT THE TRAIN', 'COUPLINGS AND SIGNALS'], time: 55, shotScore: 4000, award: 45000,
          goals: [{ shot: 'coupling', count: 2, say: 'KNOCK OUT THE COUPLINGS' }, { shot: 'signal', count: 1, say: 'STOP IT: SIGNALS ON THE LEFT' }], onStart: [{ gi: 0.5, color: '#ff7a5a' }], onShot: { coupling: [{ shake: 0.8 }, { sound: 'clank' }] }, onComplete: [{ sound: 'steam' }] },
        { id: 'safe', name: 'CRACK THE SAFE', lamp: 'ch3', image: 'art/chapters/safe.svg', intro: ['TURN THE DIAL: SPINNER', 'UPPER FLIPPER TO THE SAFE'], time: 60, shotScore: 3000, award: 60000,
          goals: [{ shot: 'line', count: 5, say: 'TURN THE DIAL: MAIN LINE' }, { shot: ['safe', 'mail'], count: 1, say: 'NOW THE SAFE' }], onStart: [{ gi: 0.35, color: '#ffe08a' }], onComplete: [{ extraBall: true }] },
        { id: 'roofs', name: 'OVER THE ROOFS', lamp: 'ch4', image: 'art/chapters/roofs.svg', intro: ['THEY ARE AFTER YOU', 'BOTH RAMPS'], time: 60, shotScore: 6000, award: 60000,
          goals: [{ shot: 'roofs', count: 1, say: 'RIGHT RAMP' }, { shot: 'board', count: 1, say: 'LEFT RAMP' }], onStart: [{ gi: 0.4, color: '#9fd8ff' }], every: { sec: 7, do: [{ sound: 'whistle' }] } },
        { id: 'tunnel', name: 'THE TUNNEL', lamp: 'ch5', image: 'art/chapters/tunnel.svg', intro: ['LIGHTS OUT', 'MAIN LINE AND ENGINE'], time: 50, shotScore: 1000, award: 55000,
          goals: [{ shot: 'line', count: 8, say: 'RACE THE MAIN LINE' }, { shot: 'engine', count: 2, say: 'STOKE THE ENGINE' }], onStart: [{ gi: 0.18, color: '#e0342b' }, { sound: 'whistle' }], every: { sec: 5, do: [{ flash: 'mid', dur: 0.4 }] } },
      ],
      finale: { id: 'station', name: 'THE LAST STATION', lamp: 'finale', image: 'art/chapters/station.svg', intro: ['THREE BALLS NO BRAKES', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['board', 'roofs', 'engine', 'platform', 'safe'], value: 10000, step: 800 },
        onStart: [{ gi: 0.6, color: '#ffd9a0' }, { sound: 'whistle' }, { ballSave: 14 }], every: { sec: 4, do: [[{ flash: 'all', dur: 0.3 }, { sound: 'steam' }], [{ flash: 'mid', dur: 0.4 }]] }, onEnd: [{ gi: 1 }] },
    },
  },
  files: { 'plugins/express.js': `// Night Train's own plugin: the mail car and its robbery, the points, and the sounds of a train at night.
export default {
  id: 'express',
  name: 'Night Express',
  kind: 'feature',
  description: 'All three couplings set the points for the mail car. Three balls in it start the Great Robbery: the ramps pay jackpots in turn.',
  setup(api) {
    const { game, lamps } = api;
    const SHOTS = new Map([['west', 'shotBoard'], ['east', 'shotRoofs']]);
    let clear = false; // the arms of the signal are down: the points are set for the mail car
    const own = () => api.own(() => ({ banks: 0, robberies: 0, signal: null }));
    let turn = null; // the ramp that pays next while the robbery runs
    let worth = 0;
    const set = (on) => { clear = on; for (const id of ['mail', 'points']) if (on) api.part(id).on(); else api.part(id).off(); };
    const paint = () => { if (turn) SHOTS.forEach((lamp, id) => { if (id === turn) lamps.blink(lamp, 6); else lamps.set(lamp, false); }); };
    const stop = () => { if (!turn) return; turn = null; SHOTS.forEach((lamp) => lamps.set(lamp, false)); lamps.set('jackpot', false); };
    api.fx.smoke({ amount: 0 }); // so that all is ready for the first hit
    api.on('game:start', () => { turn = null; set(false); });
    api.on('bank:complete', () => {
      const me = own();
      if (api.state.tilted || turn || api.part('mail').state.on) return;
      if (++me.banks <= me.robberies) { api.hud.message('ONCE MORE FOR THE MAIL CAR', 1800, 3); return; } // the guards are awake now
      me.banks = 0;
      set(true);
      api.audio.play('clank');
      api.hud.message('POINTS SET: MAIL CAR OPEN', 2200, 3);
    });
    api.on('lock', (e) => {
      if (e.phase !== 'keep') return;
      set(false);
      if (e.n < api.part('mail').state.cfg.size) { api.hud.message('BALL ' + e.n + ' IN THE MAIL CAR', 2000, 3); return; }
      own().robberies++;
      turn = 'west';
      worth = 10000;
      api.part('mail').off({ release: true });
      api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 8);
      api.hud.message('THE GREAT ROBBERY', 2600, 5);
      api.audio.play('whistle');
      api.lights.flash('all', 0.9);
      api.fx.shake(1.5);
      lamps.pulse('jackpot', 2);
      paint();
    });
    api.on('ramp', (e) => {
      if (!turn || e.id !== turn || e.phase !== 'exit') return;
      api.score.add(worth, 'jackpot', { x: e.x, y: e.y });
      api.hud.message('LOOT  ' + worth.toLocaleString(), 1800, 4);
      api.audio.play('jackpot');
      api.lights.flash('all', 0.4);
      worth += 2500;
      turn = turn === 'west' ? 'east' : 'west';
      paint();
    });
    // a chapter begins, or both signals are hit: a buffer stop comes up between the flippers for a while. The signals light the kickback too
    api.on('chapter', (e) => { if (e.phase === 'start') api.part('buffer').on(); });
    api.on('standup', (e) => {
      const me = own();
      if (api.state.tilted || me.signal === e.id) return;
      if (me.signal) { api.part('buffer').on(); api.part('kickL').on(); api.hud.message('BUFFER STOP AND KICKBACK', 1600, 2); }
      me.signal = me.signal ? null : e.id;
    });
    api.on('ball:lost', (e) => { if (e.remaining <= 1) stop(); });
    api.on('ball:end', stop);
    api.on('bash', (e) => {
      if (e.id !== 'engine' || api.state.tilted) return;
      api.fx.smoke({ amount: 1, at: [22.7, 60], color: '#e8f0ea', sec: 1.2 });
      api.fx.burst(22.7, 60, { color: '#f5ead0', count: 18, speed: 16, up: 46, gravity: 0.1 }); // and a little where smoke is switched off
      api.audio.play('steam');
      lit = 2.4;
    });
    // the engine's lamp shines down the line to the player
    const T = api.THREE;
    const lamp = new T.SpotLight('#ffe2a0', 0, 75, 0.34, 0.7, 1.1);
    const target = new T.Object3D();
    lamp.position.copy(api.pos(22.7, 57, 6));
    target.position.copy(api.pos(24, 26, 0));
    lamp.target = target;
    api.addObject(lamp);
    api.addObject(target);
    // the arms of the signal: red with a cream stripe, and a lamp behind coloured glass
    const arms = [8.05, 5.65].map((h, i) => {
      const arm = new T.Group();
      const w = i ? 3 : 3.6;
      const cut = (pts, deep) => new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: deep, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
      const red = new T.MeshStandardMaterial({ color: '#d92f27', roughness: 0.35 });
      const cream = new T.MeshStandardMaterial({ color: '#f5ead0', roughness: 0.4 });
      const glass = new T.MeshStandardMaterial({ color: '#301010', emissive: '#ff3a22', emissiveIntensity: 2.4, roughness: 0.2 });
      const lens = new T.Mesh(new T.SphereGeometry(0.44, 18, 12), glass);
      lens.scale.z = 0.4;
      lens.position.set(-0.75, 0, 0.1);
      const rim = new T.Mesh(new T.TorusGeometry(0.5, 0.1, 8, 22), new T.MeshStandardMaterial({ color: '#20272a', roughness: 0.5 }));
      rim.position.copy(lens.position);
      arm.add(new T.Mesh(cut([[-0.3, -0.38], [w, -0.46], [w - 0.4, 0], [w, 0.46], [-0.3, 0.38]], 0.12), red), new T.Mesh(cut([[w - 1.4, -0.4], [w - 1, -0.42], [w - 1, 0.42], [w - 1.4, 0.4]], 0.18), cream), lens, rim);
      arm.position.copy(api.pos(4.7, 102.3, h));
      api.addObject(arm);
      return { arm, glass, at: 0, v: 0 };
    });
    let lit = 1;
    let joint = 0; // seconds to the next rail joint
    api.onFrame(({ dt }) => {
      for (const a of arms) { // heavy arms: they swing past and settle
        const step = Math.min(dt, 0.03);
        a.v += ((clear ? -0.8 : 0) - a.at) * 90 * step - a.v * 7 * step;
        a.at += a.v * step;
        a.arm.rotation.z = a.at;
        a.glass.emissive.set(a.at < -0.4 ? '#22ff8a' : '#ff3a22');
      }
      lit += (1 - lit) * Math.min(1, dt * 2.5);
      lamp.intensity = 260 * lit * (turn || api.game.story ? 1.5 : 1);
      if (api.state.mode !== 'play' || api.state.tilted) return;
      if ((joint -= dt) > 0) return;
      // wheels over the joints: faster with the score, and faster still as a chapter runs out of time
      const story = api.game.story;
      const haste = Math.min(1, api.state.score / 400000) * 0.5 + (story ? 0.5 * (1 - story.timeLeft / story.timeTotal) : 0) + (turn ? 0.3 : 0);
      joint = 1.5 - Math.min(1, haste) * 0.85;
      api.audio.play('joint', { n: haste });
      const way = haste > 0.5 ? 'fast' : 'rest';
      if (api.part('wheels').state.pose !== way) api.part('wheels').on({ pose: way });
      if (turn) api.fx.smoke({ amount: 0.35, at: [22.7, 60], color: '#dfeae2', sec: 0.8 });
    });
    api.audio.define('joint', (a, p) => {
      for (const [t, g] of [[0, 1], [0.09, 0.7]]) {
        a.noise({ dur: 0.05, gain: 0.05 * g * (1 + (p.n || 0)), type: 'bandpass', f: 420, q: 2, t });
        a.tone({ f: 88, f2: 60, dur: 0.07, gain: 0.045 * g, t });
      }
    });
    api.audio.define('whistle', (a) => { for (const n of [0, 2, 4]) a.tone({ f: a.note(n, 1), dur: 1.1, gain: 0.06, type: 'triangle', a: 0.06, curve: 'lin' }); });
    api.audio.define('steam', (a) => a.noise({ dur: 0.7, gain: 0.16, type: 'highpass', f: 2600, a: 0.02 }));
    api.audio.define('clank', (a) => { a.tone({ f: 310, dur: 0.25, gain: 0.12, type: 'square' }); a.noise({ dur: 0.08, gain: 0.3, type: 'bandpass', f: 1700, q: 3 }); });
  },
};
` },
};
