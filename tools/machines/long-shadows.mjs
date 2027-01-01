// Long Shadows: a walled garden built for telling the time. The sun crosses the sky over the table in a minute and a half, and
// every shadow is solid. The great obelisk in the middle is the hand of a dial: it points at one of five hour stones, and the stone
// it points at strikes. Two brass blades stand where the ways to either side begin, and their shadows are doors: in the
// morning they shut the gate on the left and the stairs on the right, in the evening the well on the left and the gate on the
// right. At noon everything is open. At night a lantern throws the shadows apart. LAUNCH holds the sun still.
import { AUTHORS, MAT, base, r1 } from './lib.mjs';

const SAND = '#d9b98a';
const CLAY = '#c2562e';
const TILE = '#2fb6b0';
const DUSK = '#1b2a5a';
const GOLD = '#e8b23a';
const MOON = '#9fb4ff';
const Q = Math.PI / 2;
const TAU = 2 * Math.PI;
const CX = 26;
const star = ([x, y]) => [r1(2 * CX - x), y]; // the same on the other side

// ---- the dial: the great obelisk, and the five stones at the end of its hours
const DIAL = { x: CX, y: 50 };
const on = (deg, r, o = DIAL) => [r1(o.x + r * Math.cos((deg * Math.PI) / 180)), r1(o.y + r * Math.sin((deg * Math.PI) / 180))];
const STONE = 1.3; // how wide a stone is
const HOURS = [[150, 19.6], [117, 22], [90, 21.5], [63, 22], [30, 19.6]].map(([deg, far]) => on(deg, far));
const [S1, S2] = HOURS;
const BLADE = [9, 50]; // the door on the left hangs here
// a roof from the top of the lane by the wall down to the second stone, flush with the top of it: nothing comes to rest up there
const RIDGE = [9, 76.6];
const ROOF = (() => {
  const slope = Math.atan2(RIDGE[1] - S2[1] - STONE, S2[0] - RIDGE[0]);
  return [RIDGE, [r1(S2[0] + STONE * Math.sin(slope)), r1(S2[1] + STONE * Math.cos(slope))]];
})();
const WELL = [12.1, 69.4];
const STAIRS = 39.9;
const TOMB = { x: CX, y: 83, half: 4.6 }; // the pyramid, one corner towards the player

/** Three decimals are plenty. */
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const stone = { color: SAND, fade: '#a9824f', finish: 'cast', roughness: 0.95 };
const clay = { color: CLAY, fade: '#8a3a1e', finish: 'cast', roughness: 0.85 };
const glaze = { color: TILE, roughness: 0.14 };
const brass = { color: GOLD, metalness: 1, roughness: 0.26, finish: 'brushed' };
const square = (w) => [[-w, -w], [w, -w], [w, w], [-w, w]];

/** The stepped pyramid: seven courses, a stair up each side that the player sees, a band of tile, and a brass sun that turns on top. */
const pyramid = ({ x, y, half }) => {
  const side = half / Math.SQRT2 - 0.12; // half a side
  const course = (i) => ({ w: side * (1 - i * 0.125), z: i * 0.62 });
  const turned = [0, 0, Math.PI / 4];
  return neat({
    id: 'pyramid', x, y, spin: 0.5,
    base: [
      ...Array.from({ length: 6 }, (_, i) => { const { w, z } = course(i); return { shape: 'box', size: [2 * w, 2 * w, 0.64], at: [0, 0, z + 0.32], rot: turned, round: 0.07, rough: 0.05, ...(i === 3 ? { ...glaze } : stone) }; }),
      // a stair up each of the two sides in front, with its two balustrades
      ...[-1, 1].flatMap((s) => {
        const turn = s * Math.PI / 4;
        const out = (far, z, side2 = 0) => [far * Math.sin(turn) + side2 * Math.cos(turn), -far * Math.cos(turn) + side2 * Math.sin(turn), z];
        return [
          ...Array.from({ length: 11 }, (_, i) => ({ shape: 'box', size: [1.1, 0.24, 0.34], at: out(side * (1 - i * 0.0625) + 0.02, 0.17 + i * 0.31), rot: [0, 0, turn], round: 0.03, color: '#efd6a8', roughness: 0.9, finish: 'cast' })),
        ];
      }),
      { shape: 'box', size: [1.5, 1.5, 0.3], at: [0, 0, 3.86], rot: turned, round: 0.05, ...clay },
      { shape: 'cyl', size: [0.16, 0.12, 0.9], at: [0, 0, 4.4], ...brass },
    ],
    parts: [
      { shape: 'plate', points: Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 0.98 : 1.5; return [r * Math.cos((i * TAU) / 24), r * Math.sin((i * TAU) / 24)]; }), size: [0.16], at: [0, 0.08, 6.1], rot: [Q, 0, 0], round: 0.04, ...brass },
      { shape: 'sphere', size: [0.8, 0.3, 0.8], at: [0, 0, 6.1], color: '#ffd98a', emissive: '#ff9a2a', glow: 1.2, roughness: 0.3 },
    ],
  });
};

/** A water jar in the corner, glazed and banded, with reeds in it; and the tortoise that keeps the garden's time. */
const jar = (id, x, y, turn) => neat({
  id, x, y, z: -0.5,
  base: [
    { shape: 'box', size: [4.6, 4.6, 0.7], at: [0, 0, 0.35], rot: [0, 0, 0.3 * turn], round: 0.08, ...stone },
    { shape: 'box', size: [3.6, 3.6, 0.6], at: [0, 0, 1], rot: [0, 0, 0.3 * turn], round: 0.08, ...glaze },
    { shape: 'turned', outline: [[0, 1.3], [0.9, 1.3], [1.1, 1.5, 0.1], [1.75, 3.1, 1.4], [1.6, 4.5, 1], [0.95, 5.5, 0.5], [0.9, 5.9, 0.2], [1.25, 6.3, 0.1], [1.1, 6.34, 0.05], [0.7, 5.8]], ...clay },
    { shape: 'turned', outline: [[1.68, 2.72], [1.8, 2.78, 0.04], [1.83, 3.3, 0.04], [1.72, 3.36]], ...glaze },
    { shape: 'turned', outline: [[1.72, 3.66], [1.79, 3.7, 0.03], [1.77, 3.86, 0.03], [1.68, 3.9]], ...brass },
    { shape: 'sphere', size: [0.16], at: [1.76, 0, 3.04], around: 12, ...brass },
    ...[[0.2, 0.1, 0.4, 9.4], [-0.3, 0.2, -0.9, 8.7], [0.1, -0.3, 1.2, 8.4], [-0.2, -0.2, -0.3, 9.8], [0.35, 0.3, 0.1, 9]].flatMap(([a, b, lean, h], i) => [
      { shape: 'rod', points: [[a, b, 5.4], [a + lean * 0.3, b, 7.2], [a + lean, b + 0.2, h]], size: [0.07], round: 0.8, color: '#7d9a4a', roughness: 0.7 },
      ...(i % 2 ? [] : [{ shape: 'sphere', size: [0.2, 0.2, 0.62], at: [a + lean, b + 0.2, h + 0.3], color: '#8a5a2e', roughness: 0.9 }]),
    ]),
  ],
  parts: [],
});
const tortoise = (x, y) => {
  const skin = { color: '#8f8a52', fade: '#5f5a34', finish: 'leather', roughness: 0.8 };
  return neat({
    id: 'tortoise', x, y, z: -0.5,
    base: [
      { shape: 'box', size: [5, 5, 0.7], at: [0, 0, 0.35], rot: [0, 0, -0.3], round: 0.08, ...stone },
      { shape: 'box', size: [4.1, 4.1, 0.5], at: [0, 0, 0.95], rot: [0, 0, -0.3], round: 0.08, ...glaze },
      ...[[1.3, 1], [1.3, -1], [-1.2, 1.05], [-1.2, -1.05]].map(([a, b]) => ({ shape: 'turned', outline: [[0, 1.2], [0.5, 1.2, 0.1], [0.46, 1.9, 0.3], [0, 2.2]], at: [-a, b - 0.4, 0], ...skin })),
      { shape: 'turned', outline: [[0, 1.75], [1.9, 1.75], [2.1, 1.95, 0.12], [1.95, 2.3, 0.2], [1.5, 3.2, 0.9], [0.7, 3.75, 0.9], [0, 3.85]], size: [1, 0.84, 1], at: [0, -0.3, 0], grooves: { n: 9, deep: 0.1, from: 2.2, to: 3.5 }, color: '#a8692e', fade: '#6b3f1c', finish: 'cast', roughness: 0.6 },
      // what it carries: a little sundial of brass
      { shape: 'cyl', size: [0.95, 0.95, 0.14], at: [0, -0.3, 3.92], ...brass },
      { shape: 'plate', points: [[-0.75, 0], [0.7, 0], [0.7, 1.05]], size: [0.1], at: [0, -0.35, 3.98], rot: [Q, 0, 0.5], round: 0.03, ...glaze },
    ],
    parts: [
      { shape: 'rod', points: [[-1.5, -0.6, 2.1], [-2.3, -1, 2.5], [-2.6, -1.25, 2.95]], size: [0.36], round: 0.6, ...skin },
      { shape: 'sphere', size: [0.62, 0.52, 0.46], at: [-2.75, -1.4, 3.1], rot: [0, 0, 0.5], ...skin },
      { shape: 'sphere', size: [0.09], at: [-2.72, -1.86, 3.26], color: '#14100a', roughness: 0.1 },
      { shape: 'sphere', size: [0.09], at: [-3.2, -1.45, 3.26], color: '#14100a', roughness: 0.1 },
    ],
  });
};

const table = (() => {
  const t = base({ lane: GOLD, flash: '#ffe9c0', flash2: '#ffb45a' });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);
  const both = (id, pts) => { wall(id + 'L', pts); wall(id + 'R', pts.map(star)); };

  for (const f of t.flippers) f.len = 8.9; // the shadows keep a ball up for long: the way down between the flippers is a little wider

  t.shadows = [
    { id: 'sun', kind: 'sun', secs: 90, night: 0.22, start: 0.25, holds: 3, hold: 6 },
    { id: 'great', ...DIAL, h: 9, r: 1.3, most: 13.5, great: true, points: 250 },
    { id: 'bladeL', x: BLADE[0], y: BLADE[1], h: 3.6, r: 0.9, most: 10.5, style: 'fin' },
    { id: 'bladeR', x: star(BLADE)[0], y: BLADE[1], h: 3.6, r: 0.9, most: 10.5, style: 'fin' },
    ...HOURS.map(([x, y], i) => ({ id: 'hour' + (i + 1), kind: 'stone', x, y, r: STONE, spanDeg: 14, points: 4000 })),
    { id: 'lantern', kind: 'lantern', x: CX, y: 42.6, h: 3.4 },
  ];

  // the ways up either side, and the two courts behind the stones: the well on the left, the stairs on the right
  both('way', [S1, RIDGE]);
  both('roof', ROOF);
  both('guard', [[0, 43.5], [1.2, 41.6]]);
  t.rollovers.push({ id: 'westGate', x: 4.5, y: 66, r: 1.5, w: 8.2, kind: 'gate' });
  t.spinners.push({ id: 'eastGate', x: 47.5, y: 66, w: 8.2, h: 2.2, lamp: 'spin' });
  t.holes.push({ id: 'well', x: WELL[0], y: WELL[1], r: 2.1, to: 'cistern', points: 1500 });
  const cistern = [[WELL[0], WELL[1], -4.4], [14, 61, -4.6], [15, 53, -4.6], [10.5, 46.5, -4.6], [5.4, 43.2, -4.3]];
  t.ramps.push({ id: 'cistern', kind: 'tunnel', speed: 90, path: cistern, exit: { pop: true, vx: 4, vy: -25, spread: 6 } });
  t.ramps.push({
    id: 'stairs', entry: { x: STAIRS, y: 66, r: 2.3, minSpeed: 30 }, width: 4.4,
    path: [[STAIRS, 64.5, 0.15], [STAIRS, 68, 0.95], [40, 71.6, 2.6], [40.2, 74.6, 3.9], [40.9, 79.8, 5.2], [42.2, 86, 6.1], [44.6, 89.6, 6.5], [47.6, 89, 6.4], [49.2, 84.8, 6.1], [49.5, 76, 5.5], [49.4, 64, 4.8], [49.3, 50, 4.1], [48.2, 43, 3.7], [47.1, 39.5, 3.45], [46.8, 36.2, 3.2]],
    styles: [[0, 'ramp'], [4, 'wire']], exit: { maxSpeed: 85, spread: 4 },
  });

  // the pyramid in the court at the top: two tiles on each of the sides that face the flippers
  const { x, y, half } = TOMB;
  t.walls.push({ id: 'tomb', mat: 'metal', pts: [[x - half, y], [x, y - half], [x + half, y], [x, y + half], [x - half, y]] });
  [-1, 1].forEach((s) => [0, 1].forEach((i) => {
    const at = (d) => [r1(x + s * (half - d * Math.SQRT1_2 + 0.64)), r1(y - d * Math.SQRT1_2 - 0.64)];
    t.drops.push({ id: 'step' + (s < 0 ? i + 1 : 4 - i), bank: 'A', a: at(0.4 + i * 3.05), b: at(3.15 + i * 3.05), points: 500 });
  }));
  t.bumpers.push({ id: 'drumL', x: 14.4, y: 85.6, r: 2.8, points: 100 }, { id: 'drumR', x: 37.6, y: 85.6, r: 2.8, points: 100 });

  // glazed tiles on the side walls
  for (const [side, kind, sx] of [['L', 'west', 0.65], ['R', 'east', 51.35]]) [0, 1].forEach((i) => t.standups.push({ id: 'tile' + side + (i + 1), kind, a: [sx, r1(45 + i * 4.5)], b: [sx, r1(49 + i * 4.5)], mat: 'plastic', points: 750 }));

  for (const [id, lx, ly] of [['mult2', 21, 32.1], ['mult3', 26, 31.1], ['mult5', 31, 32.1]]) Object.assign(lamp(id), { x: lx, y: ly });
  const story = (id, deg, color, shape = 'circle') => { const [sx, sy] = on(deg, 9.4); return { id, x: sx, y: sy, size: shape === 'star' ? 1.5 : 1.3, shape, color, group: 'story' }; };
  t.lamps.push(
    story('ch1', 198, '#ff8a5a'), story('ch2', 232, '#ffd24a'), story('ch3', 308, '#ff5a3a'), story('ch4', 342, '#7f9cff'), story('finale', 270, '#fff2c0', 'star'),
    ...HOURS.map(([hx, hy], i) => { const a = Math.atan2(hy - DIAL.y, hx - DIAL.x); return { id: 'hour' + (i + 1), x: r1(hx - 2.7 * Math.cos(a)), y: r1(hy - 2.7 * Math.sin(a)), size: 0.8, shape: 'circle', color: '#5cf2e6', group: 'hours' }; }),
    { id: 'shotHours', x: CX, y: 60.4, size: 1, shape: 'star', color: '#5cf2e6', group: 'shots' },
    { id: 'shotWest', x: 4.4, y: 63, size: 1.3, shape: 'arrow', color: '#7dff8a', rotDeg: 96, group: 'shots' },
    { id: 'shotEast', x: 47.6, y: 62.6, size: 1.3, shape: 'arrow', color: '#ffe14a', rotDeg: 84, group: 'shots' },
    { id: 'spin', x: 45, y: 69.2, size: 0.9, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotWell', x: 14.6, y: 61.4, size: 1.3, shape: 'arrow', color: '#4ac8ff', rotDeg: 108, group: 'shots' },
    { id: 'shotStairs', x: 37.6, y: 60.8, size: 1.3, shape: 'arrow', color: '#ffb347', rotDeg: 74, group: 'shots' },
    { id: 'shotSteps', x: CX, y: 75.2, size: 0.9, shape: 'circle', color: '#ff8a5a', group: 'shots' },
    { id: 'shotTiles', x: 4.6, y: 49.3, size: 1.1, shape: 'arrow', color: '#2ff0e0', rotDeg: 180, group: 'shots' },
    { id: 'shotTilesR', x: 47.4, y: 49.3, size: 1.1, shape: 'arrow', color: '#2ff0e0', rotDeg: 0, group: 'shots' },
    { id: 'shotDrums', x: 14.4, y: 79.6, size: 0.8, shape: 'circle', color: GOLD, group: 'shots' },
    { id: 'jackpot', x: 37.4, y: 29.6, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...[0, 1, 2].map((i) => ({ id: 'hold' + (i + 1), x: r1(13.6 + i * 1.5), y: r1(34.6 - i * 2.9), size: 0.9, shape: 'circle', color: '#ffd98a', group: 'holds' })),
    ...[1, 2, 3, 4].map((n) => { const d = t.drops.find((o) => o.id === 'step' + n); const s = n < 3 ? -1 : 1; return { id: 'dropA' + n, x: r1((d.a[0] + d.b[0]) / 2 + s * 1.5), y: r1((d.a[1] + d.b[1]) / 2 - 1.5), size: 0.75, shape: 'circle', color: '#ff8a5a', group: 'drops' }; }),
  );
  t.flashers.push({ id: 'flWell', x: 5.6, y: 79.6, z: 2.6, color: '#7fe8ff', group: 'mid' }, { id: 'flStairs', x: 46.4, y: 79.6, z: 2.6, color: '#ffb45a', group: 'mid' });
  t.toys.push(pyramid(TOMB), jar('jar', 4.6, 103.3, 1), tortoise(51.2, 103.2));
  return t;
})();

// ---- a slow dance in the shade: harp and hand drums, a whistle over them, and a half step down where the shadow falls
const MUSIC = {
  bpm: 98, beats: 4, echo: 1.5,
  band: { lead: 'whistle', second: ['vibes', 0.5], arp: ['harp', 0.7], pad: ['strings', 0.5], bass: 'contrabass', drums: 'hands' },
  parts: {
    shade: { chords: 'i | bII | i | VII', arp: '1 . 5 . 8 5 3 .', pad: 'o - - -', drums: { kick: 'o . . . o . . .' } },
    court: {
      chords: 'i | bII | i | VII | iv | i | bII | V',
      lead: `5 . 6 5 4 3 . 1 | 4 - . 3 b2 . . 4 | 5 . 6 5 3' . 1' . | 7 - . 5 4 . 2 . | 6 . 4 . 1' . 6 4 | 5 - 3 . 1 . . . | 4 . b2 . 4 6 . 4 | 5 - - . #7 . 2' .`,
      arp: '1 5 8 5 3 5 8 5', bass: '1 . . 1 5 . 1 .', drums: { kick: 'x . . x . . x .', snare: '. . o . x . . o', hat: 'x o x o x o x o' },
    },
    water: {
      chords: 'VI | VII | III | i | VI | VII | iv | V',
      lead: `3' . 1' . 6 . 1' . | 2' - 7 . 4 . . . | 5 . 7 . 3' . 2' 7 | 1' - 5 . . . 3 5 | 6 . 1' 3' . 1' 6 . | 7 . 2' 4' - . 2' . | 1' . 6 4 . 6 1' . | 2' - #7 . 5 . . .`,
      second: '. | 7 - - - 4 - - - | . | 5 - - - 3 - - - | . | 2 - - - 4 - - - | . | 5 - - - #7 - - -',
      arp: '8 5 3 5 8 5 3 1', pad: 'o - - -', bass: '1 . 5 . 1 . 5 .', drums: { kick: 'x . . . x . o .', snare: '. . x . . o x .', hat: 'o x o x o x o x' },
    },
    hours: {
      chords: 'i | i | bII | i | iv | VII | bII | V',
      lead: `1' . 1' 5 . 6 5 . | 3' . 1' . 5 . . 3 | b2' . b2' . 6 4 . . | 1' . 5 . 3 . 1 . | 4' . 1' . 6 . 4 6 | 7 . 2' . 4' . 2' . | 6 . 4 b2' . 4 6 . | 5 . #7 2' 5' . . .`,
      arp: '1 3 5 8 5 3 1 5', pad: 'x - - -', bass: '1 . 1 . 5 1 . 5', drums: { kick: 'x . . x x . . x', snare: '. . x . . x x .', hat: 'x x x o x x x o' },
      band: { lead: 'fiddle', second: ['bell', 0.5] },
    },
    corona: {
      chords: 'i | VII | VI | V | i | bII | iv | V',
      lead: `5' . 3' 1' . 5 1' . | 4' . 2' 7 . 2' 4' . | 3' . 1' 6 . 1' 3' . | 2' . #7 5 . #7 2' . | 1' 1' . 3' 5' . 3' . | 4' . b2' 6 . b2' 4' . | 6' . 4' 1' . 4' 6' . | 5' - - . 2' . #7 .`,
      second: '5 - - - 3 - - - | 7 - - - 4 - - - | 6 - - - 3 - - - | 5 - - - #7 - - -',
      arp: '1 5 8 5 3 5 1 5', pad: 'x - x -', bass: '1 1 . 1 5 . 1 5', drums: { kick: 'x . x . x . x .', snare: '. x . x . x . x', hat: 'x x x x x x x x' },
      band: { lead: 'fiddle', second: ['horn', 0.6], pad: ['choir', 0.6] },
    },
    rest: { chords: 'VI | VII | i | i', lead: `6 - 3' - 1' - 6 - | 7 - 4' - 2' - 7 - | 5 - - - 3 - - - | 1 - - - . . . .`, pad: 'o - - -', bass: '1 - - - 5 - - -' },
  },
  fill: { snare: '. . o x . x X X', hat: 'x . x . x x x x' },
  play: { wait: 'shade', play: 'court water court', chapter: 'hours', multi: 'corona', over: 'rest' },
};

const FONT = '"Avenir Next", Avenir, "Segoe UI", "Trebuchet MS", sans-serif';
const DAWN = { color: CLAY, level: 0.62 };
const NOON = { color: GOLD, level: 1.5 };
const EVENING = { color: '#c23a1e', level: 0.6 };
const NIGHT = { color: '#2a46a8', level: 0.42 };
const PACE = { part: 'sun', on: true, pace: 1 };

export default {
  manifest: {
    format: 1, id: 'long-shadows', name: 'Long Shadows', version: '1.0.0', order: 220, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A sundial garden where the sun crosses the sky in a minute and a half. Here every shadow is solid: they swing over the playfield like slow doors, push the ball, open one lane and close another. LAUNCH holds the sun still.',
    plugins: ['plugins/daylight.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.1, drop: { threshold: 120 }, bumper: { kick: 200 }, sling: { kick: 240 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'sun',
    palette: { bg1: '#8a5a34', bg2: '#22160f', line: GOLD, accent: GOLD, accent2: TILE, text: '#fff3dc', ui: GOLD },
    playfield: { art: 'art/playfield.svg', font: FONT, glow: 0 },
    finishes: { wall: 'brick', cabinet: 'cast', rail: 'brushed', bumperBody: 'cast', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#cfa672', roughness: 0.9 }, cabinet: { color: '#a8492a', roughness: 0.75 }, rail: { color: '#e0b04a', roughness: 0.24, metalness: 1 },
      plastic: { color: TILE, roughness: 0.16 }, rubber: { color: '#4a2416', roughness: 0.85 }, post: { color: '#f0d9ae', roughness: 0.6 },
      sling: { color: CLAY, roughness: 0.6 }, flipper: { color: '#f6e6c6', roughness: 0.3 }, flipperRubber: { color: TILE },
      bumperBody: { color: SAND, roughness: 0.9 }, bumperCap: { color: '#c2562e', roughness: 0.25, emissive: '#ff8a2a' }, bumperRing: { color: '#ffd98a' },
      target: { color: TILE, roughness: 0.14, emissive: '#0f6a66' }, dropTarget: { color: CLAY, roughness: 0.3 }, ramp: { color: '#ffe3b0', roughness: 0.08, metalness: 0.1, opacity: 0.42 },
      plunger: { color: GOLD, roughness: 0.25, metalness: 1 },
    }),
    room: { kind: 'courtyard', light: '#ffd9a0', accent: TILE, level: 1, haze: 0.12 },
    lighting: {
      background: ['#1a2448', '#c27a4a'], exposure: 1.1, env: 0.75,
      ambient: { color: '#ffe6c4', intensity: 0.42 }, key: { color: '#fff0d6', intensity: 0.95, pos: [22, 92, 40] },
      lights: [{ color: '#ffb45a', intensity: 45, pos: [26, 80, 16], distance: 60 }, { color: '#ffd9a0', intensity: 40, pos: [8, 42, 14], distance: 46 }, { color: '#ffd9a0', intensity: 40, pos: [44, 42, 14], distance: 46 }, { color: '#9fd8e8', intensity: 34, pos: [26, 20, 16], distance: 52 }],
      bloom: { strength: 0.4, radius: 0.55, threshold: 1.6 },
    },
    backbox: { title: 'LONG SHADOWS', art: 'art/backglass.svg', bg: '#1a0f0a', fg: '#ffe9c0', font: FONT, frame: '#b8863a', display: { type: 'dmd', color: '#ffb23a' } },
    sound: { style: 'em', root: 50, scale: 'minor', bright: 0.95, reverb: 0.45, bumperPitch: 0.8, music: MUSIC },
  },
  rules: {
    howTo: ['Shadows are solid. They turn with the sun.', 'The obelisk points at an hour stone: hit it.', 'LAUNCH holds the sun still, 3 times a ball.', 'The well and the stairs begin an hour of the story.'],
    action: 'holds the sun still for six seconds, three times with every ball',
    game: { balls: 3, extraBalls: 1, replay: 450000, skill: { top1: 8000, top2: 20000, top3: 8000 } },
    shots: {
      strike: { on: 'shadow', phase: 'strike', lamp: 'shotHours', name: 'HOUR STONES' },
      well: { on: 'hole', id: 'well', lamp: 'shotWell', name: 'THE WELL' },
      stairs: { on: 'ramp', id: 'stairs', phase: 'exit', lamp: 'shotStairs', name: 'THE STAIRS' },
      west: { on: 'rollover', id: 'westGate', lamp: 'shotWest', name: 'EVENING GATE' },
      east: { on: 'spinner', id: 'eastGate', lamp: 'shotEast', name: 'MORNING GATE' },
      steps: { on: 'drop', lamp: 'shotSteps', name: 'PYRAMID' },
      tilesL: { on: 'standup', kind: 'west', lamp: 'shotTiles', name: 'TILES' },
      tilesR: { on: 'standup', kind: 'east', lamp: 'shotTilesR', name: 'TILES' },
      drums: { on: 'bumper', lamp: 'shotDrums', name: 'DRUMS' },
    },
    story: {
      name: 'The Hours Of A Day',
      description: 'Two hits on hour stones, pyramid, tiles or gates light the well and the stairs, which begin an hour of the day. After dawn, noon, dusk and night comes the eclipse.',
      start: ['well', 'stairs'],
      qualify: { shot: ['strike', 'steps', 'west', 'east', 'tilesL', 'tilesR'], count: 2, say: 'THE WELL AND THE STAIRS ARE LIT' },
      chapters: [
        { id: 'dawn', name: 'FIRST LIGHT', lamp: 'ch1', image: 'art/chapters/dawn.svg', intro: ['THE SUN COMES UP', 'HIT THE LIT STONE'], time: 60, shotScore: 5000, award: 40000,
          goals: [{ shot: 'strike', count: 2, say: 'TWO HOUR STONES' }],
          onStart: [{ part: 'sun', on: true, time: 0.1, sec: 1.8, pace: 0.8 }, { gi: 0.8, color: '#ffb08a' }, { room: DAWN }], onEnd: [PACE] },
        { id: 'noon', name: 'HIGH NOON', lamp: 'ch2', image: 'art/chapters/noon.svg', intro: ['THE SHADOWS ARE SHORT', 'EVERY WAY IS OPEN'], time: 50, shotScore: 5000, award: 50000,
          goals: [{ shot: ['stairs', 'well'], count: 2, say: 'STAIRS OR WELL' }],
          onStart: [{ part: 'sun', on: true, time: 0.42, sec: 1.8, pace: 0.25 }, { gi: 1.1, color: '#fff0c8' }, { room: NOON }], onEnd: [PACE] },
        { id: 'dusk', name: 'THE LONG SHADOW', lamp: 'ch3', image: 'art/chapters/dusk.svg', intro: ['THE SUN GOES DOWN', 'TAKE THE PYRAMID BEFORE DARK'], time: 65, shotScore: 5000, award: 50000,
          goals: [{ shot: 'steps', count: 1, say: 'ONE PYRAMID TILE' }, { shot: ['west', 'east'], count: 1, say: 'OUT BY A GATE' }],
          onStart: [{ part: 'sun', on: true, time: 0.72, sec: 1.8, pace: 0.26 }, { gi: 0.8, color: '#ff8a5a' }, { room: EVENING }], onEnd: [PACE] },
        { id: 'night', name: 'LANTERN LIGHT', lamp: 'ch4', image: 'art/chapters/night.svg', intro: ['ONE LANTERN IS LIT', 'ITS SHADOWS STAND APART'], time: 60, shotScore: 5000, award: 60000,
          goals: [{ shot: ['tilesL', 'tilesR'], count: 2, say: 'WALL TILES' }, { shot: ['stairs', 'well'], count: 1, say: 'STAIRS OR WELL' }],
          onStart: [{ part: 'sun', on: true, time: 'night', sec: 1.8, pace: 0.3 }, { part: 'lantern', on: true }, { gi: 0.55, color: MOON }, { room: NIGHT }], onEnd: [PACE] },
      ],
      finale: { id: 'eclipse', name: 'THE ECLIPSE', lamp: 'finale', image: 'art/chapters/eclipse.svg', intro: ['THE MOON COVERS THE SUN', 'EVERY LIT SHOT IS A JACKPOT'], time: 60, multiball: 3,
        jackpot: { shots: ['strike', 'stairs', 'well', 'west', 'east', 'steps'], value: 8000, step: 500 },
        onStart: [{ ballSave: 9 }, { part: 'sun', on: true, time: 0.1, sec: 1.2, pace: 1, eclipse: true }, { part: 'lantern', on: true }, { quake: 0.5, sec: 1.8 }, { gi: 0.6, color: '#b8a0ff' }, { room: { level: 0.4, haze: 0.4 } }],
        every: { sec: 9, do: [
          [{ part: 'sun', on: true, eclipse: false }, { say: 'THE SUN IS BACK' }, { gi: 0.9, color: '#ffd9a0' }, { room: { color: GOLD, level: 1.3 } }, { show: 'sweepUp' }],
          [{ part: 'sun', on: true, eclipse: true }, { say: 'DARK AGAIN' }, { gi: 0.6, color: '#b8a0ff' }, { room: { level: 0.4, haze: 0.4 } }, { show: 'radial' }],
        ] },
        onEnd: [{ part: 'sun', on: true, pace: 1, eclipse: false }] },
    },
  },
  files: {
    'plugins/daylight.js': `// The day in the garden. The court around the table and the lights on it follow the sun of the table while no chapter tells them
// otherwise, the lantern is lit every night, and three lamps show how often the sun can still be held with this ball. Hitting a
// stone with a ball that came along a shadow pays more, and so does every new hour: all five of them are a full day.
const HOUR = [0, 2000, 4000, 7000, 12000, 30000]; // by how many of the five hours have been struck
const RAIL = 5000; // the ball came to the stone along the shadow
const SKY = new Map([
  ['dawn', [{ color: '${CLAY}', level: 0.62 }, 0.85]],
  ['day', [null, 1]],
  ['noon', [{ color: '${GOLD}', level: 1.5 }, 1.05]],
  ['dusk', [{ color: '#c23a1e', level: 0.6 }, 0.85]],
  ['night', [{ color: '#2a46a8', level: 0.42 }, 0.62]],
]);
export default {
  id: 'daylight',
  name: 'Daylight',
  kind: 'feature',
  description: 'The courtyard follows the sun of the table, the lantern is lit at night, and five different hour stones make a full day.',
  setup(api) {
    const sun = api.physics.parts.get('sun');
    const along = new Map(); // ball: when it last touched the shadow of the great obelisk
    const own = () => api.own(() => ({ hours: new Set(), days: 0, told: 0 }));
    let hour = '';
    let shown = -1;
    let nag = -9;

    api.audio.define('fullDay', (a) => { for (let i = 0; i < 9; i++) a.tone({ type: i % 2 ? 'sine' : 'triangle', f: a.note(i, 1), dur: 0.5, gain: 0.08, t: i * 0.06 }); });
    api.audio.define('alongTheShadow', (a) => { a.tone({ type: 'sine', f: a.note(7, 1), f2: a.note(11, 1), dur: 0.28, gain: 0.1 }); a.noise({ f: 1200, f2: 4200, q: 1.4, dur: 0.24, a: 0.05, gain: 0.1 }); });

    /** What time it is, by the sun of the table. */
    const now = () => (sun.u === null ? 'night' : sun.u < 0.16 ? 'dawn' : sun.u > 0.84 ? 'dusk' : sun.u > 0.38 && sun.u < 0.62 ? 'noon' : 'day');
    const sky = () => {
      const [room, gi] = SKY.get(hour);
      api.room(room, 1.2);
      api.lights.gi(gi, null); // the court has the colour of the hour; the table only grows darker or brighter
    };
    const lantern = (on) => { if (on) api.part('lantern').on(); else api.part('lantern').off(); };
    const stones = () => { const { hours } = own(); for (let i = 1; i <= 5; i++) api.lamps.set('hour' + i, hours.has(i - 1)); };

    api.onFrame(() => {
      const t = now();
      if (t !== hour) {
        hour = t;
        if (!api.game.story) { sky(); lantern(t === 'night'); }
      }
      const left = sun.u === null ? 0 : sun.holds;
      if (left === shown) return;
      shown = left;
      for (let i = 1; i <= 3; i++) api.lamps.set('hold' + i, i <= left);
    });
    // a chapter has its own light. When it is over, the hour of the table counts again
    api.on('chapter', (e) => { if (e.phase !== 'start') hour = ''; });
    api.on('ball:ready', () => { along.clear(); if (!api.game.story) hour = ''; }); // the story has put the light right, and the table the lantern
    api.on('game:start', stones);
    api.on('player', stones);

    api.on('action', (e) => {
      if (!e.pressed || sun.heldT > 0 || api.game.t < nag + 4) return;
      if (sun.u !== null && sun.holds > 0) return;
      nag = api.game.t;
      api.hud.message(sun.u === null ? 'NO SUN TO HOLD AT NIGHT' : 'NO MORE HOLDS WITH THIS BALL', 1200, 1);
    });

    api.on('shadow', (e) => {
      if (e.phase === 'hold') {
        api.hud.message('THE SUN STANDS STILL', 1300, 2);
        api.fx.ring(${DIAL.x}, ${DIAL.y}, { color: '#ffe9a8', radius: 20, dur: 0.9 });
        api.lamps.show('radial', { x: ${DIAL.x}, y: ${DIAL.y}, dur: 0.8 });
      }
      if (e.phase === 'hour') {
        api.lamps.blink('hour' + (e.hour + 1), 4);
        const me = own();
        if (api.game.state.mode === 'play' && me.told < 3 && !api.game.story) {
          me.told += 1;
          api.hud.message('HIT THE LIT STONE', 1500, 1);
        }
      }
      if (e.phase === 'past') stones();
      if (e.phase === 'wall') {
        if (e.id === 'great') along.set(e.ball, api.game.t);
        if (e.speed > 60) api.fx.burst(e.x, e.y, { color: '#5470c8', count: 5, speed: 40 });
      }
      if (e.phase !== 'strike') return;
      const me = own();
      const at = { x: e.x, y: e.y };
      api.fx.ring(e.x, e.y, { color: '#5cf2e6', radius: 9, dur: 0.6 });
      api.fx.burst(e.x, e.y, { color: '${GOLD}', count: 16, speed: 80 });
      if (along.get(e.ball) > api.game.t - 1.5) {
        api.score.add(RAIL, 'shadow rail', at);
        api.audio.play('alongTheShadow');
        api.hud.message('ALONG THE SHADOW  ' + RAIL.toLocaleString(), 1400, 3);
      }
      if (!me.hours.has(e.hour)) {
        me.hours.add(e.hour);
        const n = me.hours.size;
        const pay = HOUR[+n];
        api.score.add(pay, 'hours', at);
        if (n >= 5) {
          me.days += 1;
          me.hours.clear();
          api.hud.message('A FULL DAY  ' + pay.toLocaleString(), 2200, 4);
          api.audio.play('fullDay');
          api.lamps.show('sparkle', { dur: 1.6 });
          api.lights.flash('all', 0.6);
        } else api.hud.message(n + ' OF 5 HOURS  ' + pay.toLocaleString(), 1300, 2);
      }
      stones();
    });
    return () => { for (let i = 1; i <= 5; i++) api.lamps.set('hour' + i, false); for (let i = 1; i <= 3; i++) api.lamps.set('hold' + i, false); lantern(false); api.lights.gi(1, null); api.room(null); };
  },
};
`,
    'README.md': `# Long Shadows

A sundial garden where the sun crosses the sky in a minute and a half, and every shadow is solid. The shadow of the great obelisk
points at one of five hour stones: that one strikes, and is worth hitting. The shadows of the two brass blades are doors: in
the morning they shut the gate on the left and the stairs, in the evening the well and the gate on the right. LAUNCH holds the
sun still for six seconds, three times with every ball.

Hit hour stones, the pyramid, the tiles or a gate twice, then shoot the well or the stairs: that begins an hour of the story. After
dawn, noon, dusk and night comes the eclipse, with three balls.

Designed by Carter Cole, built with an AI assistant (Claude).
`,
  },
};
