// PENGUIN POND: for small children, and for tired grown-ups. A frozen pond in the morning sun; nobody ever fails here.
import { base, storyRing, chase, r1, AUTHORS, MAT } from './lib.mjs';

const UP = Math.PI / 2; // turns a piece that stands so that it points at the player
const DECK = -0.5;
const C = { navy: '#2b3a63', snow: '#fbfdff', shade: '#c3dcf2', coral: '#ff7a66', sun: '#ffd23f', beak: '#ff9a2e', dark: '#1b2238', sky: '#5cbcf2', seal: '#8396b3', wood: '#a8703f' };
const neat = (v) => JSON.parse(JSON.stringify(v, (_, n) => (typeof n === 'number' ? Math.round(n * 1000) / 1000 : n)));
const SNOW = { roughness: 0.95, emissive: '#cfe6fa', glow: 0.1 };
const BLOCK = { finish: 'plastic', roughness: 0.6, emissive: '#cfe6fa', glow: 0.08 };
/** The turn of a block that stands at t round a dome and leans in by a. */
const laid = (t, a) => { // Rz(t - 90°) Rx(a), told as turns about x, y and z
  const [c, s, u, v] = [Math.sin(t), -Math.cos(t), Math.cos(a), Math.sin(a)];
  const b = Math.asin(s * v);
  return [Math.atan2(c * v, u), b, Math.atan2(s * u, c)];
};

// ---- figures ---------------------------------------------------------------

/** A penguin on its feet, 4.7 cm tall at s = 1. A chick is grey and fluffy, with a white mask. */
function penguin({ x = 0, y = 0, z = 0, s = 1, chick = false, scarf = C.coral, hat = null } = {}) {
  const coat = { color: chick ? '#93a6bf' : C.navy, finish: 'fur', grain: 1.4, roughness: chick ? 0.95 : 0.6 };
  const white = { color: C.snow, roughness: 0.7 };
  const at = (a, b, c) => [x + a * s, y + b * s, z + c * s];
  const pair = (piece, a, b, c) => [-1, 1].map((m) => ({ ...piece, at: at(a * m, b, c), ...(piece.rot && { rot: [piece.rot[0], piece.rot[1] * m, piece.rot[2] * m] }) }));
  const egg = (a, b, c) => [a * s, b * s, c * s];
  return [
    ...pair({ shape: 'sphere', size: egg(0.55, 0.85, 0.2), color: C.beak, roughness: 0.5 }, 0.66, -0.72, 0.2),
    { shape: 'sphere', size: egg(1.5, 1.32, 1.8), at: at(0, 0, 1.9), ...coat },
    { shape: 'sphere', size: egg(1.2, 1.02, 1.5), at: at(0, -0.42, 1.76), ...white },
    { shape: 'sphere', size: egg(1.12, 1.05, 1.02), at: at(0, 0, 3.8), ...coat },
    ...pair({ shape: 'sphere', size: egg(chick ? 0.62 : 0.56, 0.44, 0.7), ...white }, 0.36, -0.62, 3.8),
    ...pair({ shape: 'sphere', size: egg(0.19, 0.1, 0.26), color: C.dark, roughness: 0.15 }, 0.44, -1.02, 3.86),
    ...pair({ shape: 'sphere', size: [0.06 * s], color: '#ffffff', emissive: '#ffffff', glow: 0.6 }, 0.38, -1.12, 3.97),
    ...pair({ shape: 'sphere', size: egg(0.2, 0.08, 0.13), color: '#ff9d92', roughness: 0.7 }, 0.74, -0.9, 3.46),
    { shape: 'cone', size: [0.26 * s, 0.66 * s], at: at(0, -1.28, 3.5), rot: [UP, 0, 0], color: C.beak, roughness: 0.4 },
    ...pair({ shape: 'sphere', size: egg(0.24, 0.6, 1.15), rot: [0, -0.42, 0], ...coat }, 1.55, -0.05, 2.15),
    ...(scarf ? [
      { shape: 'torus', size: [0.98 * s, 0.25 * s], at: at(0, -0.05, 2.98), rot: [UP, 0, 0], grooves: { n: 18, deep: 0.05 }, color: scarf, roughness: 0.9 },
      { shape: 'plate', points: [[-0.3, 0], [0.3, 0], [0.38, -1.25], [-0.22, -1.25]].map((p) => p.map((v) => v * s)), size: [0.2 * s], at: at(0.55, -1.32, 2.95), rot: [UP - 0.1, 0, 0.25], round: 0.06, color: scarf, roughness: 0.9 },
    ] : []),
    ...(hat ? [
      { shape: 'turned', outline: [[1.12, 0], [1.16, 0.36], [1, 0.4], [0.86, 0.86, 0.4], [0.3, 1.24, 0.3], [0, 1.28]].map((p) => p.map((v) => v * s)), at: at(0, 0.05, 4.25), grooves: { n: 16, deep: 0.05 * s }, color: hat, roughness: 0.9 },
      { shape: 'sphere', size: [0.36 * s], at: at(0, 0.05, 5.68), rough: 0.06, color: C.snow, roughness: 1 },
    ] : []),
  ];
}

const drift = (w, d, h, x, y, seed) => ({ shape: 'rock', size: [w, d, h], at: [x, y, 0.1], seed, color: C.snow, fade: C.shade, ...SNOW });

/** The family that watches from the corner: mother, father and two chicks on a floe. */
const family = (x, y) => neat({
  id: 'family', x, y, z: DECK,
  base: [drift(7, 5.6, 1.5, 0, 0, 4), drift(3, 2.4, 1.6, -2, 1.4, 8), drift(2.6, 2.2, 1.4, 2.3, 1.2, 11)],
  parts: [
    ...penguin({ x: -0.95, y: 0.6, z: 1.1, s: 1.12, scarf: C.sun, hat: C.sun }),
    ...penguin({ x: 1.6, y: 0.7, z: 1, s: 0.98, scarf: C.coral }),
    ...penguin({ x: 0.5, y: -1.5, z: 0.9, s: 0.55, chick: true, scarf: null }),
    ...penguin({ x: 2.3, y: -1.2, z: 0.8, s: 0.5, chick: true, scarf: null }),
  ],
});

/** A seal that balances a beach ball on its nose. It looks at the ice, not at the player: the ball would hide its face. */
const seal = (x, y) => {
  const skin = { color: C.seal, roughness: 0.28 }; // wet
  const pale = { color: '#d3dcea', roughness: 0.5 };
  const both = (p) => [-1, 1].map((m) => ({ ...p, at: [p.at[0] * m, p.at[1], p.at[2]], ...(p.rot && { rot: [p.rot[0], p.rot[1] * m, p.rot[2] * m] }) }));
  const turn = -1.1;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const head = (u, v, z) => [u * c - v * s, -0.8 + u * s + v * c, z]; // u to the side, v (below 0) to the front of the middle of its head
  const ball = head(0, -1.42, 6.44); // on the tip of its nose
  const band = (color, rot) => ({ shape: 'torus', size: [0.94, 0.17], at: ball, rot, color, roughness: 0.35 });
  return neat({
    id: 'seal', x, y, z: DECK,
    base: [drift(6.6, 5.4, 1.6, 0, 0, 14), drift(2.8, 2, 1.5, -2.2, 1.2, 19)],
    parts: [
      { shape: 'sphere', size: [1.75, 2.1, 1.35], at: [0, 0.7, 2], ...skin },
      { shape: 'sphere', size: [1.4, 1.25, 1.9], at: [0, -0.5, 3], rot: [0.16, 0, 0], ...skin },
      { shape: 'sphere', size: [1.02, 0.7, 1.5], at: [0, -1.3, 2.75], rot: [0.16, 0, 0], ...pale },
      { shape: 'sphere', size: [1.05, 1.1, 1], at: [0, -0.8, 4.9], ...skin },
      { shape: 'sphere', size: [0.24, 0.2, 0.18], at: head(0, -1.18, 5.28), rot: [0, 0, turn], color: C.dark, roughness: 0.2 },
      ...[-1, 1].flatMap((m) => [
        { shape: 'sphere', size: [0.46, 0.42, 0.36], at: head(0.32 * m, -0.92, 4.95), rot: [0, 0, turn], ...pale },
        { shape: 'sphere', size: [0.17, 0.1, 0.2], at: head(0.5 * m, -0.82, 5.45), rot: [0, 0, turn], color: C.dark, roughness: 0.12 },
        { shape: 'sphere', size: [0.055], at: head(0.46 * m, -0.91, 5.53), color: '#ffffff', emissive: '#ffffff', glow: 0.6 },
        ...[0.16, 0, -0.16].map((w) => ({ shape: 'rod', points: [[0, 0, 0], [0.5 * m, 0.05, 0.1 + w], [0.95 * m, 0.15, 0.05 + 2 * w]], size: [0.025], at: head(0.5 * m, -1.15, 4.98), rot: [0, 0, turn], color: '#f3f6fb' })),
      ]),
      ...both({ shape: 'sphere', size: [0.95, 0.5, 0.2], at: [1.65, -0.9, 1.75], rot: [0, 0.55, -0.5], ...skin }),
      ...both({ shape: 'sphere', size: [0.45, 0.95, 0.16], at: [0.5, 2.55, 1.75], rot: [0, 0, -0.5], ...skin }),
      { shape: 'sphere', size: [1], at: ball, color: C.snow, roughness: 0.3 },
      band(C.coral, [UP, 0, 0]), band(C.sun, [0.2, 0.5, 0]), band(C.sky, [0.2, 2.1, 0]),
    ],
  });
};

/** An igloo of real blocks, laid in rings that lean in, with a door towards the player. Its middle is a hole in the ice. */
const igloo = (x, y) => {
  const [R, H] = [3.95, 5];
  const parts = [];
  for (const [i, n] of [14, 13, 11, 8, 5].entries()) {
    const a = ((i + 0.5) / 5) * UP * 0.92;
    const r = R * Math.cos(a);
    for (let j = 0; j < n; j++) {
      const t = -UP + ((j + (i % 2) * 0.5 + 0.5) / n) * 4 * UP;
      if (i < 3 && Math.min(t + UP, 3 * UP - t) < [0.7, 0.62, 0.45][i]) continue; // the door
      parts.push({ shape: 'box', size: [(4 * UP * (r + 0.25)) / n - 0.05, 0.8, 1.42], at: [r * Math.cos(t), r * Math.sin(t), 0.15 + H * Math.sin(a)], rot: laid(t, a), round: 0.2, color: ['#ffffff', '#eaf4fd', '#dcecfa'][(i * 2 + j) % 3], ...BLOCK });
    }
  }
  parts.push({ shape: 'turned', outline: [[1.3, 0], [1.25, 0.4, 0.2], [0, 0.6]], at: [0, 0, H - 0.1], color: '#ffffff', ...BLOCK });
  for (let j = 0; j < 7; j++) { // the arch of the door
    const t = (j / 6) * 2 * UP;
    parts.push({ shape: 'box', size: [1.32, 1.5, 0.85], at: [2.55 * Math.cos(t), -R + 0.1, 0.45 + 2.75 * Math.sin(t)], rot: [0, UP - t, 0], round: 0.18, color: j % 2 ? '#ffffff' : '#d3e7f8', ...BLOCK });
  }
  parts.push({ shape: 'rod', points: [[0, 0, H], [0, 0, H + 2.3]], size: [0.09], color: C.wood }, { shape: 'plate', points: [[0, 0], [1.7, 0.45], [0, 0.95]], size: [0.1], at: [0, 0, H + 1.3], rot: [UP, 0, 0], round: 0.04, color: C.coral, roughness: 0.7 });
  return neat({ id: 'dome', x, y, base: parts, parts: [] });
};

/** The heap of snow that the snowman grows on. */
const mound = (x, y) => neat({ id: 'mound', x, y, r: 2.3, points: 300, base: [{ shape: 'turned', outline: [[2.3, 0], [2.3, 0.9], [2.1, 1.35, 0.4], [1.2, 1.75, 0.5], [0, 1.85]], rough: 0.07, color: C.snow, fade: C.shade, ...SNOW }], parts: [] });

// ---- the table -------------------------------------------------------------

function table() {
  const t = base({ lane: C.sun, flash: '#ffffff', flash2: '#fff0b0' });
  const [ix, iy, ir] = [40.85, 64.5, 4.55]; // the igloo: a round house, so nothing can rest on its roof
  t.walls.push(
    { id: 'slideL', mat: 'metal', pts: [[7.4, 53], [6.6, 58.5], [6.6, 71]] },
    { id: 'slideIn', mat: 'metal', pts: [[7.4, 53], [8.3, 60], [8.3, 66]] },
    { id: 'slideR', mat: 'metal', pts: [[14.2, 52.4], [14.2, 64.5], [6.6, 71]] },
{ id: 'houseL', mat: 'metal', pts: [[34.8, 53.5], [36.3, 60], [ix - ir, iy]] },
    { id: 'houseR', mat: 'metal', pts: [[ix + ir, iy], [45.4, 55]] },
    { id: 'bank', mat: 'wood', pts: [[ix - ir, iy], { arc: [ix, iy, ir, 180, 0, 18] }] }, // a bank of snow round its back
    { id: 'hall', mat: 'metal', pts: [[45.4, 55], [43.4, 60], [43.3, 67.6]] },
  );
  for (const f of t.flippers) f.len = 9;
  for (const [id, x] of [['railL', 3.15], ['railR', 48.85]]) for (const i of [0, 1]) t.walls.find((w) => w.id === id).pts[i][0] = x; // the middle is well guarded, so the sides may be a little wider
  for (const [i, [x, y]] of [[7.4, 53], [14.2, 52.4], [34.8, 53.5], [45.4, 55]].entries()) t.posts.push({ id: 'post' + (i + 1), x, y, r: 0.55, mat: 'metal' });
  for (const [i, [x, y]] of [[19.4, 78.5], [35.6, 78], [17.6, 88.4]].entries()) t.bumpers.push({ id: 'b' + (i + 1), x, y, r: 2.9, points: 100 });
  t.standups.push(
    { id: 'fish1', a: [51.2, 43.6], b: [51.2, 47.6], mat: 'plastic', points: 750 },
    { id: 'fish2', a: [51.2, 48.4], b: [51.2, 52.6], mat: 'plastic', points: 750 },
    { id: 'fish3', a: [0.8, 43.6], b: [0.8, 47.6], mat: 'plastic', points: 750 },
  );
  t.spinners.push({ id: 'spinL', x: 3.3, y: 62.5, w: 5.6, h: 2.2, lamp: 'spinL' }, { id: 'spinR', x: 48.7, y: 62.5, w: 5.6, h: 2.2, lamp: 'spinR' });
  t.rollovers.push({ id: 'runL', x: 3.3, y: 68.5, r: 1.5, w: 5, kind: 'run' }, { id: 'runR', x: 48.7, y: 68.5, r: 1.5, w: 5, kind: 'run' });
  // under the ice: from the igloo to the back of the pond, and from the fishing hole to the right inlane
  const under = [[39.8, 62.8, -4.4], [36, 70, -4.6], [30, 86, -4.6], [27, 91.5, -4.3]];
  const river = [[26, 82, -0.5], [27, 80, -4.6], [33, 66, -4.8], [42, 50, -4.6], [46.8, 44, -4.3]];
  t.holes.push({ id: 'igloo', x: 39.8, y: 62.8, r: 2.6, to: 'under', points: 2500 });
  t.ramps.push(
    { id: 'under', kind: 'tunnel', speed: 80, path: under, exit: { pop: true, vx: -20, vy: -20, spread: 14 } },
    { id: 'river', kind: 'tunnel', speed: 85, path: river, exit: { pop: true, vx: 0, vy: -25, spread: 5 } },
    { id: 'slide', entry: { x: 11, y: 55, r: 2.5, minSpeed: 8 }, width: 4.6,
      path: [[11, 53.4, 0.15], [11.2, 59, 1.2], [11.2, 65, 2.9], [12.6, 71, 4.6], [14.9, 76.5, 5.6], [15.1, 82.5, 6.2], [11.4, 86.6, 6.4], [6.8, 86, 6.2], [4.4, 81, 5.9], [4.6, 73, 5.5], [5.4, 63, 5], [5.5, 52, 4.4], [5.3, 44, 3.8], [5.2, 38.6, 3.4], [5.2, 36.3, 3.2]],
      styles: [[0, 'ramp']], exit: { maxSpeed: 80, spread: 4 } },
  );
  t.zones = [{ id: 'pond', kind: 'ice', x: 26, y: 41, r: 9.2, mu: 0.01 }];
  t.jumps = [{ id: 'jump', x: 26, y: 53.5, w: 6.6, len: 6, h: 2.1, points: 500, basket: { x: 26, y: 82, r: 3.7, z: 3.2, points: 5000 }, to: 'river' }];
  t.gallery = [{ id: 'chicks', a: [17, 70], b: [34, 70], count: 4, w: 2.6, speed: 6, figure: 'chick', points: 400, back: 14 }];
  t.movers = [{ id: 'penguin', path: [[15.6, 46], [26, 43.4], [36.4, 46]], r: 1.8, secs: 11, points: 500, slot: false, parts: neat(penguin({ s: 1.05 })) }];
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88 }, { id: 'kickR', x: 50.5, y: 24, angleDeg: 92, on: false }];
  // a floe between the flippers: up with every new ball, and again when all the chicks have been fed
  t.popups = [{ id: 'floe', x: 26, y: 7.6, r: 0.9, secs: 12 }];
  t.toys.push(family(4.6, 103.4), seal(51.4, 103.4), igloo(ix, iy), mound(9.7, 79.4));
  const lamp = (id, x, y, size, shape, color, group, more) => ({ id, x, y, size, shape, color, group, ...more });
  t.lamps.push(
    lamp('shotRunL', 3.4, 51, 1.4, 'arrow', C.sun, 'shots', { rotDeg: 90 }),
    lamp('spinL', 3.3, 56.6, 1.1, 'circle', C.sun, 'shots'),
    lamp('shotSlide', 12.4, 49, 1.5, 'arrow', '#ff8a5c', 'shots', { rotDeg: 108 }),
    lamp('shotFish', 26, 51, 1.4, 'arrow', '#4ad9ff', 'shots', { rotDeg: 90 }),
    lamp('shotIgloo', 37.6, 49.6, 1.5, 'arrow', '#b48bff', 'shots', { rotDeg: 74 }),
    lamp('shotRunR', 48.6, 53, 1.4, 'arrow', C.sun, 'shots', { rotDeg: 90 }),
    lamp('spinR', 48.7, 57.6, 1.1, 'circle', C.sun, 'shots'),
    lamp('shotChicks', 20.4, 65.6, 1.2, 'star', C.sun, 'shots'),
    lamp('jackpot', 31, 65.6, 1.3, 'star', '#ff6fa8', 'shots'),
    ...storyRing(26, 41, 5.4, ['#ff7a66', '#4ad9ff', '#ffd23f', '#b48bff'], { chapters: 4 }),
    ...chase(under, 5, '#5affea'),
  );
  t.flashers.push({ id: 'flPond', x: 34.6, y: 62.6, z: 2.4, color: '#bfeaff', group: 'mid' }, { id: 'flSnow', x: 16.4, y: 62.6, z: 2.4, color: '#fff0b0', group: 'mid' });
  return t;
}

// ---- the tune --------------------------------------------------------------

// A march for short legs: the tuba goes left, right, left, right, and a glockenspiel hops about on top of it.
const music = {
  bpm: 112,
  beats: 4,
  band: { lead: 'bell', second: ['whistle', 0.6], arp: ['xylophone', 0.55], pad: ['concertina', 0.5], bass: 'horn', drums: 'hands' },
  parts: {
    wait: {
      chords: 'I | IV | I | V',
      arp: '1 . 3 . 5 . 3 .', bass: '1 . 5, .', pad: '. o . o',
    },
    walk: {
      chords: 'I | I | IV | V | I | I | V | I',
      lead: "5 . 3 . 5 6 5 3 | 1 . 3 . 5 - - . | 6 . 4 . 6 7 6 4 | 5 . 2 . 5 - - . | 5 . 3 . 5 6 5 3 | 1' . 5 . 3 - - . | 4 4 3 2 5 . 7, . | 1 . 5 . 1 - . .",
      bass: '1 . 5, .', pad: '. o . o', drums: { kick: 'x . . .', shake: '. x . x' },
    },
    skip: {
      chords: 'IV | I | V | I | IV | I | ii V | I',
      lead: "6 - 5 4 6 . . . | 5 - 4 3 5 . . . | 4 - 3 2 4 . 7, . | 1 2 3 4 5 . . . | 6 - 5 4 6 . 1' . | 5 - 4 3 5 . 3 . | 4 . 6 . 5 . 7, . | 1 . . . 1' . . .",
      second: '. . . . | . 5 3 5 | . . . . | . 3 1 3 | . . . . | . 5 3 5 | . . . . | . . . .',
      bass: '1 . 5, . | 1 . 5, .', pad: '. o . o', drums: { kick: 'x . x .', snare: '. x . x', shake: 'o o o o o o o o' },
    },
    glide: {
      chords: 'vi | IV | I | V | vi | IV | V | I',
      lead: "3 - - . | 1 - 2 - | 3 - 5 - | 2 - - . | 3 - - . | 6 - 5 4 | 5 - 4 2 | 1 - - .",
      arp: '1 3 5 3 8 5 3 5', bass: '1 - 5, -', drums: { shake: 'o . o .' },
    },
    party: {
      chords: 'I | IV | V | I | I | IV | V | I',
      lead: "1' 1' 5 5 6 6 5 . | 4 4 6 6 1' . 6 . | 5 5 7 7 2' . 7 . | 1' . 5 . 3 . 5 . | 1' 1' 5 5 6 6 5 . | 4 4 6 6 1' . 6 . | 5 6 5 4 3 . 2 . | 1 . 1' . 1' - . .",
      bass: '1 5, 1 5,', pad: '. o . o . o . o', drums: { kick: 'x . x .', snare: '. x . x', hat: 'x o x o x o x o' },
    },
    bye: { chords: 'IV V | I', lead: "6 4 5 7, | 1 - - -", bass: '1 1 | 1 - - -', pad: 'x - - -' },
  },
  fill: { snare: '. . . . x x X X' },
  play: { wait: 'wait', play: 'walk skip walk glide', chapter: 'skip walk', multi: 'party', over: 'bye' },
};

export default {
  manifest: {
    format: 1, id: 'penguin-pond', name: 'Penguin Pond', version: '1.0.0', order: 90, theme: 'kids',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A frozen pond in the morning sun, for small children and tired grown-ups. Five balls, a ski jump over the chicks, a snowman that grows, and a penguin that waddles about with its family.',
    plugins: ['plugins/pond.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 5.8, bumper: { kick: 140 }, sling: { kick: 150 }, nudge: { strength: 26 } },
  table: table(),
  skin: {
    emblem: 'flake',
    palette: { bg1: '#58b8ee', bg2: '#1d6fb8', line: '#ffffff', accent: C.sun, accent2: C.coral, text: '#ffffff', ui: '#ffd23f' },
    playfield: { art: 'art/playfield.svg', font: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', glow: 0 },
    materials: MAT({ wall: { color: '#f4f8fc', roughness: 0.5 }, cabinet: { color: '#3f9fdd', roughness: 0.4 }, rail: { color: '#e8f1f8', roughness: 0.2, metalness: 1 }, rubber: { color: C.coral, roughness: 0.7 }, sling: { color: C.coral, roughness: 0.7 }, flipper: { color: C.sun, roughness: 0.35 }, flipperRubber: { color: C.coral }, bumperBody: { color: '#e9f4fd', roughness: 0.4, metalness: 0.1 }, bumperCap: { color: '#ff8f7d', roughness: 0.45, emissive: '#ff8a70', emissiveIntensity: 0.3 }, bumperRing: { color: '#ffffff' }, target: { color: C.coral, roughness: 0.4, emissive: '#ff5a3a' }, dropTarget: { color: C.sun, roughness: 0.45 }, ramp: { color: '#dff3ff', roughness: 0.1, metalness: 0.1, opacity: 0.55 }, post: { color: '#ffffff', roughness: 0.5 } }),
    finishes: { wall: 'plastic', cabinet: 'plastic', bumperBody: 'plastic', bumperCap: 'plastic' },
    lighting: {
      background: ['#9fd6f7', '#e6f5ff'], exposure: 0.76, env: 0.45,
      ambient: { color: '#dff0ff', intensity: 0.42 }, key: { color: '#fff1d0', intensity: 1, pos: [-28, 90, 30] },
      lights: [{ color: '#ffd9a0', intensity: 60, pos: [10, 86, 16], distance: 60 }, { color: '#8fd4ff', intensity: 50, pos: [26, 41, 14], distance: 50 }, { color: '#ffffff', intensity: 40, pos: [26, 18, 16], distance: 55 }],
      bloom: { strength: 0.2, radius: 0.5, threshold: 0.97 },
    },
    backbox: { title: 'PENGUIN POND', art: 'art/backglass.svg', bg: '#0f4c86', fg: '#ffd23f', font: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', frame: '#ff7a66', display: { type: 'alpha', color: '#ffd23f' } },
    sound: { style: 'em', root: 65, scale: 'major', bright: 1.2, reverb: 0.22, bumperPitch: 1.35, music },
  },
  rules: {
    howTo: ['Any lit arrow starts a game.', 'Take your time: there is plenty.', 'Snowballs build the snowman.', 'After four games comes the Fish Party.'],
    game: { balls: 5, replay: 1500000, skill: { top1: 5000, top2: 10000, top3: 10000 } },
    shots: {
      slide: { on: 'ramp', id: 'slide', phase: 'exit', lamp: 'shotSlide', name: 'SNOW SLIDE' },
      igloo: { on: 'hole', id: 'igloo', lamp: 'shotIgloo', name: 'IGLOO' },
      fishing: { on: 'basket', id: 'jump', lamp: 'shotFish', name: 'GO FISHING' },
      run: { on: 'rollover', id: 'runL', lamp: 'shotRunL', name: 'SLEDGE RUN' },
      run2: { on: 'rollover', id: 'runR', lamp: 'shotRunR', name: 'SLEDGE RUN' },
      chick: { on: 'gallery', lamp: 'shotChicks', name: 'CHICKS' },
      fish: { on: 'standup', name: 'FISH' },
      penguin: { on: 'mover', id: 'penguin', name: 'HELLO PENGUIN' },
      snowball: { on: 'bumper', name: 'SNOWBALLS' },
    },
    story: {
      name: 'A Day on the Pond',
      description: 'The igloo, the slide or the fishing hole starts a game. There is plenty of time, and a game goes on with the next ball. After all four games the whole pond has a party.',
      start: ['igloo', 'slide', 'fishing'],
      qualify: { shot: ['fish', 'chick', 'penguin', 'run', 'run2'], count: 3, say: 'PLAY A NEW GAME' },
      chapters: [
        { id: 'chicks', name: 'FEED THE CHICKS', lamp: 'ch1', image: 'art/chapters/chicks.svg', intro: ['HUNGRY CHICKS', 'BRING THEM FISH'], time: 240, shotScore: 2000, award: 30000,
          goals: [{ shot: 'chick', count: 4, say: 'FEED THE CHICKS' }, { shot: ['fish', 'fishing'], count: 2, say: 'CATCH MORE FISH' }], onStart: [{ sound: 'cheep' }] },
        { id: 'snowman', name: 'BUILD A SNOWMAN', lamp: 'ch2', image: 'art/chapters/snowman.svg', intro: ['LOTS OF SNOW', 'ROLL SNOWBALLS'], time: 240, shotScore: 500, award: 30000,
          goals: [{ shot: 'snowball', count: 15, say: 'ROLL SNOWBALLS' }] },
        { id: 'race', name: 'SLEDGE RACE', lamp: 'ch3', image: 'art/chapters/race.svg', intro: ['READY STEADY GO', 'DOWN THE HILL'], time: 240, shotScore: 5000, award: 40000,
          goals: [{ shot: 'slide', count: 1, say: 'UP THE SNOW SLIDE' }, { shot: ['run', 'run2'], count: 3, say: 'RIDE YOUR SLEDGE' }], onStart: [{ sound: 'bells' }] },
        { id: 'hide', name: 'HIDE AND SEEK', lamp: 'ch4', image: 'art/chapters/hide.svg', intro: ['WHERE IS EVERYONE', 'LOOK IN THE IGLOO'], time: 240, shotScore: 4000, award: 40000,
          goals: [{ shot: 'penguin', count: 3, say: 'SAY HELLO' }, { shot: 'igloo', count: 1, say: 'LOOK IN THE IGLOO' }] },
      ],
      finale: { id: 'party', name: 'FISH PARTY', lamp: 'finale', image: 'art/chapters/party.svg', intro: ['FISH FOR ALL', 'EVERY LIT SHOT PAYS'], time: 60, multiball: 2,
        jackpot: { shots: ['slide', 'igloo', 'fishing', 'run', 'run2'], value: 25000, step: 2000 },
        onStart: [{ ballSave: 20 }, { part: 'floe', on: true }, { sound: 'bells' }], every: { sec: 5, do: [[{ sound: 'cheep' }, { flash: 'top', dur: 0.4 }], [{ sound: 'bells' }, { flash: 'mid', dur: 0.4 }]] } },
    },
  },
  files: {
    'plugins/pond.js': `// Penguin Pond's own plugin: a snowman that grows with the snowballs, chicks that follow the penguin about (one more for
// every game that is finished), and the voices of the pond.
export default {
  id: 'pond',
  name: 'Life on the Pond',
  kind: 'feature',
  description: 'Snowballs build a snowman piece by piece. For every game you finish a chick comes to walk behind the penguin. A floe between the flippers guards every new ball, and comes up again when all the chicks are fed.',
  settings: [{ key: 'rolls', label: 'Snowballs for each piece of the snowman', type: 'range', min: 1, max: 10, step: 1, default: 6 }],
  setup(api) {
    const T = api.THREE;
    const paint = (color, roughness = 0.75) => new T.MeshStandardMaterial({ color, roughness });
    const snow = paint('#fbfdff', 0.95);
    const coal = paint('#1b2238', 0.3);
    const coral = paint('#ff7a66', 0.85);
    const carrot = paint('#ff9a2e', 0.5);
    const wood = paint('#8a5a35', 0.9);
    const down = paint('#93a6bf', 1);
    const mask = paint('#ffffff', 0.8);
    const ball = new T.SphereGeometry(1, 24, 18);
    /** A piece in table directions: x to the right, y up the table, z up. */
    const put = (group, geometry, material, [x, y, z], [w, d, h]) => {
      const m = new T.Mesh(geometry, material);
      m.position.set(x, z, -y);
      m.scale.set(w, h, d);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };
    const stand = (x, y, z) => {
      const g = new T.Group();
      g.position.copy(api.pos(x, y, z));
      api.addObject(g);
      return g;
    };

    // ---- the snowman: five pieces, each a group that grows out of the one below
    const [SX, SY] = [9.7, 79.4];
    const pieces = [1.5, 3.6, 5.6, 6.2, 6.9].map((z) => stand(SX, SY, z));
    put(pieces[0], ball, snow, [0, 0, 1.2], [1.8, 1.8, 1.6]);
    put(pieces[1], ball, snow, [0, 0, 0.9], [1.4, 1.4, 1.25]);
    for (const z of [0.5, 1.05, 1.55]) put(pieces[1], ball, coal, [0, -1.36 + Math.abs(z - 0.95) * 0.16, z], [0.15, 0.1, 0.15]);
    put(pieces[2], ball, snow, [0, 0, 0.75], [1.05, 1.05, 1]);
    for (const x of [-0.36, 0.36]) put(pieces[3], ball, coal, [x, -0.93, 0.42], [0.14, 0.09, 0.17]);
    const nose = put(pieces[3], new T.ConeGeometry(0.2, 1.15, 14), carrot, [0, -1.45, 0.12], [1, 1, 1]);
    nose.rotation.x = Math.PI / 2;
    for (const x of [-0.42, -0.22, 0, 0.22, 0.42]) put(pieces[3], ball, coal, [x, -0.9, -0.42 + x * x * 0.9], [0.075, 0.06, 0.075]);
    const scarf = put(pieces[4], new T.TorusGeometry(0.98, 0.24, 12, 32), coral, [0, 0, -1.45], [1, 1, 1]);
    scarf.rotation.x = Math.PI / 2;
    put(pieces[4], new T.BoxGeometry(0.55, 1.5, 0.22), coral, [0.62, -1.4, -2.1], [1, 1, 1]).rotation.z = 0.2;
    put(pieces[4], new T.CylinderGeometry(1.15, 1.15, 0.14, 28), coal, [0, 0, 0.18], [1, 1, 1]);
    put(pieces[4], new T.CylinderGeometry(0.78, 0.7, 1.1, 28), coal, [0, 0, 0.75], [1, 1, 1]);
    put(pieces[4], new T.CylinderGeometry(0.76, 0.75, 0.24, 28), coral, [0, 0, 0.36], [1, 1, 1]);
    for (const s of [-1, 1]) put(pieces[4], new T.CylinderGeometry(0.07, 0.1, 1.9, 8), wood, [1.75 * s, 0, -2.2], [1, 1, 1]).rotation.z = -1 * s;
    const size = pieces.map(() => 1);
    let mine = { hits: 0, built: 5, chicks: 2 }; // on show, before anybody plays
    let building = false; // the chapter about the snowman is running: three snowballs a piece
    let proud = 0;

    // ---- the chicks that walk behind the penguin
    const chicks = [0, 1, 2, 3, 4].map(() => {
      const g = stand(26, 43, 0);
      put(g, ball, down, [0, 0, 0.95], [0.82, 0.78, 0.92]);
      put(g, ball, mask, [0, -0.26, 0.85], [0.6, 0.6, 0.7]);
      put(g, ball, down, [0, 0, 1.95], [0.66, 0.62, 0.6]);
      for (const s of [-1, 1]) {
        put(g, ball, mask, [0.24 * s, -0.36, 1.95], [0.33, 0.28, 0.36]);
        put(g, ball, coal, [0.23 * s, -0.62, 2.03], [0.09, 0.06, 0.12]);
        put(g, ball, carrot, [0.34 * s, -0.4, 0.12], [0.32, 0.46, 0.12]);
        put(g, ball, down, [0.84 * s, 0, 1.05], [0.14, 0.32, 0.6]);
      }
      const beak = put(g, new T.ConeGeometry(0.16, 0.42, 10), carrot, [0, -0.78, 1.88], [1, 1, 1]);
      beak.rotation.x = Math.PI / 2;
      g.scale.setScalar(0.001);
      return { g, jump: 0, x: 26, y: 43 };
    });
    const trail = [];

    const seat = () => { mine = api.own(() => ({ hits: 0, built: 1, chicks: 1 })); };
    api.on('game:start', () => { building = false; proud = 0; seat(); });
    api.on('player', seat);
    api.on('bumper', () => {
      if (api.state.tilted || proud > 0) return;
      if (mine.built >= 5) { mine.built = 0; mine.hits = 0; }
      mine.hits++;
      if (mine.hits < (building ? 3 : api.settings.rolls)) return;
      mine.hits = 0;
      mine.built++;
      api.audio.play('plop', { n: mine.built });
      api.fx.burst(SX, SY, { color: '#ffffff', count: 16, z: 6 });
      if (mine.built < 5) return;
      proud = 12;
      api.score.add(10000, 'snowman', { x: SX, y: SY });
      api.hud.message('HELLO SNOWMAN', 1800, 3);
      api.audio.play('bells');
      api.part('kickR').on();
    });
    api.on('chapter', (e) => {
      if (e.id === 'snowman') {
        building = e.phase === 'start';
        if (building) { mine.built = 0; mine.hits = 0; proud = 0; }
      }
      if (e.phase !== 'complete') return;
      if (e.id === 'party') mine.chicks = Math.min(mine.chicks, 1); // the others go to bed
      else mine.chicks = Math.min(5, mine.chicks + 1);
      api.audio.play('cheep');
    });
    api.on('ball:launch', (e) => { if (!e.relaunch) api.part('floe').on(); }); // small hands need a moment to find the buttons
    api.on('gallery:clear', () => {
      if (api.state.tilted) return;
      api.part('floe').on();
      api.hud.message('ICE FLOE IS UP', 1500, 2);
    });
    api.on('mover', () => api.audio.play('squeak'));
    api.on('basket', () => api.audio.play('splash'));

    api.onFrame(({ dt, t }) => {
      proud = Math.max(0, proud - dt);
      pieces.forEach((g, i) => {
        const want = i < mine.built ? 1 : 0.001;
        size[+i] += (want - size[+i]) * Math.min(1, dt * 7);
        g.scale.setScalar(size[+i] + (want === 1 ? 0.35 * size[+i] * (1 - size[+i]) : 0));
        g.visible = size[+i] > 0.02;
        g.rotation.z = proud > 0 ? Math.sin(t * 7) * 0.05 * (i + 1) * 0.5 : 0; // he dances when he is finished
      });
      const p = api.part('penguin').state;
      if (!p) return;
      trail.unshift({ x: p.x, y: p.y, t });
      while (trail.length > 2 && t - trail[trail.length - 1].t > 6) trail.pop();
      chicks.forEach((c, i) => {
        const at = trail.find((s) => t - s.t > (i + 1) * 0.95) || trail[trail.length - 1];
        const step = at.x - c.x;
        c.x += step * Math.min(1, dt * 6);
        c.y += (at.y + 2.9 - c.y) * Math.min(1, dt * 6); // a little behind, so that nobody walks through anybody
        const near = api.ball.all().some((b) => Math.hypot(b.x - c.x, b.y - c.y) < 4.2); // they hop over the ball
        c.jump += ((near ? 1 : 0) - c.jump) * Math.min(1, dt * 16);
        const walk = t * 9 + i * 1.7;
        c.g.position.copy(api.pos(c.x, c.y, c.jump * 3.4 + Math.abs(Math.sin(walk)) * 0.16));
        c.g.rotation.set(0, Math.max(-0.7, Math.min(0.7, step * 0.8)), Math.sin(walk) * 0.09);
        const s = c.g.scale.x + ((i < mine.chicks ? 1 : 0.001) - c.g.scale.x) * Math.min(1, dt * 4);
        c.g.scale.setScalar(s);
        c.g.visible = s > 0.02;
      });
    });

    // ---- voices
    api.audio.define('squeak', (a) => {
      a.tone({ type: 'triangle', f: 760, f2: 1320, dur: 0.09, gain: 0.26, a: 0.01 });
      a.tone({ type: 'triangle', f: 1240, f2: 820, dur: 0.13, gain: 0.24, a: 0.01, t: 0.1 });
    });
    api.audio.define('cheep', (a) => {
      for (const [i, f] of [2300, 2700, 2450, 2900].entries()) a.tone({ f, f2: f * 1.28, dur: 0.07, gain: 0.1, a: 0.01, t: i * 0.13 });
    });
    api.audio.define('splash', (a) => {
      a.noise({ dur: 0.5, gain: 0.3, f: 1500, f2: 420, q: 0.7, a: 0.01 });
      for (let i = 0; i < 4; i++) a.tone({ f: 480 + i * 130, f2: 900 + i * 160, dur: 0.07, gain: 0.13, a: 0.01, t: 0.16 + i * 0.09 });
    });
    api.audio.define('plop', (a, p) => {
      a.noise({ dur: 0.12, gain: 0.3, type: 'lowpass', f: 900, f2: 240 });
      a.bell({ f: a.note((p && p.n) || 1, 1), gain: 0.2, dur: 0.5, t: 0.05 });
    });
    api.audio.define('bells', (a) => {
      for (let i = 0; i < 8; i++) a.bell({ f: a.note(5 + (i % 2) * 2, 1), gain: 0.1 + 0.05 * (i % 2), dur: 0.35, t: a.step ? i * 0.12 : 0, ratios: [1, 2.4, 3.9, 5.6] });
    });
  },
};
`,
  },
};
