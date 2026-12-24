// CALDERA: an island volcano in its last hours. The crater is a bowl on top of the table: what drops into it runs through a
// lava tube into the breech of a cannon, and the cannon can put it straight back up.
import { base, storyRing, chase, r1, AUTHORS, MAT } from './lib.mjs';

const C = { x: 26, y: 73, r: 8 }; // the crater
const IN = 9.4; // cm: the inside of the cone, and its foot
const OUT = 12;
const GUN = { x: 44.2, y: 47 };
const at = (r, deg, c = C) => [r1(c.x + r * Math.cos((deg * Math.PI) / 180)), r1(c.y + r * Math.sin((deg * Math.PI) / 180))];
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));

const LAVA = '#ff5a1e';
const EMBER = '#ffb03a';
const LAGOON = '#2fe0cf';
const basalt = { color: '#4a4449', fade: '#1c181c', finish: 'crater', roughness: 0.92 };
const molten = (glow = 1.6) => ({ color: '#3a0d04', roughness: 0.6, emissive: '#ff4a12', glow });

/** Half a ring, lying flat, open to the player: from a0 to a1 degrees, between two radii that wander a little. */
function crescent(r0, r1_, a0, a1, wob = 0, seed = 1) {
  const n = Math.round((a1 - a0) / 9);
  const deg = (i) => ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
  const w = (i, k) => wob * Math.sin(i * 2.3 + seed * 1.7 + k) * Math.cos(i * 1.1 + seed);
  const outer = Array.from({ length: n + 1 }, (_, i) => [(r1_ + w(i, 0)) * Math.cos(deg(i)), (r1_ + w(i, 0)) * Math.sin(deg(i))]);
  const inner = Array.from({ length: n + 1 }, (_, i) => [r0 * Math.cos(deg(i)), r0 * Math.sin(deg(i))]);
  return [...outer, ...inner.reverse()];
}

/** The centrepiece: the cone in terraces of rock round the crater, with fire between them and a rim that glows. */
const cone = () => neat({
  id: 'cone', x: C.x, y: C.y,
  base: [
    // [how far it stands back inside and outside, how high it begins, how thick]
    ...[[0.5, 0, 0, 1.7], [0.75, 0.6, 1.9, 1.4], [0.95, 1.05, 3.5, 1.2], [1.05, 1.35, 4.9, 0.8]].flatMap(([back, off, z, thick], i) => [
      { shape: 'plate', points: crescent(IN + back, OUT - off, -30 + i * 5, 210 - i * 5, 0.18, i + 1), size: [thick], at: [0, 0, z], round: 0.14, rough: 0.1, seed: 6 + i * 7, ...basalt },
      i < 3 && { shape: 'plate', points: crescent(IN + back + 0.15, OUT - off - 0.4, -28 + i * 5, 208 - i * 5, 0, i + 7), size: [0.3], round: 0.04, at: [0, 0, z + thick - 0.03], ...molten(1.5 + i * 0.4) },
    ]).filter(Boolean),
    // the shoulders of the mountain, over the captive ball and beside the bridge
    { shape: 'rock', size: [4.2, 4.6, 3.6], at: [-10.4, -2.2, 0.6], seed: 5, ...basalt },
    { shape: 'rock', size: [3, 3.2, 2.8], at: [-13.4, 0.2, 0.5], seed: 9, ...basalt },
    { shape: 'rock', size: [3, 3.8, 3], at: [10.6, -4.4, 0.4], seed: 14, ...basalt },
    { shape: 'rock', size: [3.4, 2.6, 2.6], at: [13.6, 0.4, 0.3], seed: 21, ...basalt },
  ],
});

/** A stone face that looks out to sea, on the deck in a top corner. */
const guardian = (x, y, turn) => neat({
  id: 'guard' + Math.round(x), x, y, z: -0.5,
  base: [
    { shape: 'rock', size: [6.2, 5, 2], at: [0, 0, 0.1], seed: Math.round(x), ...basalt },
    { shape: 'cyl', size: [1.9, 1.7, 0.8], at: [0, 0, 1.3], round: 0.15, rough: 0.08, color: '#6d6560', fade: '#3a3335', finish: 'stone', roughness: 0.95 },
  ],
  parts: [
    { shape: 'box', size: [2.5, 2, 5.6], at: [0, 0, 4.4], rot: [0, 0, turn], round: 0.7, rough: 0.1, seed: 4, color: '#b5a99c', fade: '#6d605c', finish: 'stone', deep: 1, roughness: 0.95 },
    { shape: 'box', size: [2.8, 1, 0.8], at: [0.62 * Math.sin(turn), -0.75, 5.9], rot: [0, 0, turn], round: 0.3, rough: 0.08, color: '#b5a99c', finish: 'stone', roughness: 0.95 },
    { shape: 'box', size: [0.7, 1, 2.1], at: [0.9 * Math.sin(turn), -1.05, 4.7], rot: [-0.15, 0, turn], round: 0.28, color: '#c2b6a8', finish: 'stone', roughness: 0.95 },
    { shape: 'box', size: [1.5, 0.5, 0.36], at: [0.9 * Math.sin(turn), -0.95, 3.1], rot: [0, 0, turn], round: 0.15, color: '#c2b6a8', finish: 'stone', roughness: 0.95 },
    { shape: 'sphere', size: [0.3, 0.2, 0.2], at: [0.62 + 0.9 * Math.sin(turn), -0.95, 5.35], ...molten(2.4) },
    { shape: 'sphere', size: [0.3, 0.2, 0.2], at: [-0.62 + 0.9 * Math.sin(turn), -0.95, 5.35], ...molten(2.4) },
    { shape: 'turned', outline: [[0, 0], [1.6, 0, 0.1], [1.75, 0.5, 0.2], [1.3, 1, 0.3], [0, 1.1]], at: [0, 0, 7.1], rough: 0.1, color: '#8a3d28', fade: '#5a2418', finish: 'stone', roughness: 0.95 },
  ],
});

/** An outrigger canoe with a crab-claw sail: hull, float, two booms. */
const canoe = [
  { shape: 'turned', outline: [[0, -2.5], [0.34, -2.2, 0.3], [0.72, -1, 1], [0.78, 0, 1], [0.72, 1, 1], [0.34, 2.2, 0.3], [0, 2.5]], at: [0, -0.2, 0.75], rot: [0, 1.5708, 0], color: '#a5622f', fade: '#5e3216', finish: 'wood', roughness: 0.5 },
  { shape: 'box', size: [3.1, 0.7, 0.2], at: [0, -0.2, 1.4], round: 0.09, color: '#f3dfb4', roughness: 0.5, finish: 'wood' },
  { shape: 'turned', outline: [[0, -1.4], [0.24, -1.1, 0.2], [0.27, 0, 1], [0.24, 1.1, 0.2], [0, 1.4]], at: [0, 1.35, 0.5], rot: [0, 1.5708, 0], color: '#e8a640', finish: 'wood', roughness: 0.5 },
  { shape: 'rod', points: [[-0.8, -0.2, 1.35], [-0.8, 0.8, 1.5], [-0.8, 1.35, 0.6]], size: [0.09], color: '#d8b070', finish: 'wood' },
  { shape: 'rod', points: [[0.8, -0.2, 1.35], [0.8, 0.8, 1.5], [0.8, 1.35, 0.6]], size: [0.09], color: '#d8b070', finish: 'wood' },
  { shape: 'rod', points: [[-0.2, 0, 1.2], [-0.2, 0, 5.4]], size: [0.1], color: '#6d3f1e', finish: 'wood' },
  { shape: 'plate', points: [[-0.2, 0], [0.7, 0.6], [1.45, 1.5], [1.95, 2.6], [2.05, 3.7], [1.4, 3.25], [0.7, 3.15], [0.1, 3.5], [-0.35, 4.2], [-0.75, 3.1], [-0.8, 1.9], [-0.6, 0.8]], size: [0.1], at: [0, -0.1, 1.6], rot: [1.5708, 0, 0.12], round: 0.04, color: '#ff7a3a', fade: '#ffd27a', roughness: 0.75, relief: { emblem: 'flame', size: 0.8, at: [0.35, 2], ink: '#7a1e10' } },
];

const table = (() => {
  const t = base({ lane: EMBER, flash: '#ffe2c0', flash2: LAVA });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const rock = (id, pts) => wall(id, pts, { mat: 'wood', outer: true }); // the ball rolls on the right of the way it is drawn
  const post = (id, [x, y]) => t.posts.push({ id, x, y, r: 0.5, mat: 'metal' });

  // the cone: inside, foot, and the two roofs that lead what comes down the back into the side lanes
  rock('craterIn', [[19.3, 63.4], { arc: [C.x, C.y, IN, 218, -38, 30] }, [32.6, 63.7]]);
  rock('coneL', [{ arc: [C.x, C.y, OUT, 90, 165, 12] }, [7.4, 72]]);
  rock('coneR', [[45.2, 72], { arc: [C.x, C.y, OUT, 15, 90, 12] }]);
  // left: the lane with the spinner, the captive ball, and the harbour where the canoe lies
  rock('laneL', [[7.4, 72], [7.5, 54.4]]);
  rock('rockR', [[52, 44.4], [51.1, 42.6], [51.1, 41.8], [52, 40.4]]);
  wall('footL', [[7.5, 54.4], [8.8, 55.6]]);
  rock('harbour', [[13.9, 57.6], [19.3, 63.4]]);
  wall('flank', [[14.9, 59], [14.1, 61], [13.9, 66.9], [7.2, 67.6]]); // under the rock: nothing gets in between the harbour and the captive ball
  // right: vent, bridge, lane down to the cannon
  wall('backR', [[32.6, 63.7], [36.3, 62]]); // behind the vent, and in front of the hollow under the rock
  wall('fillR', [[32.6, 63.7], [35.6, 66], [38.4, 68]]);
  wall('bridgeL', [[36.3, 62], [38.4, 68], [39.1, 75.2]]);
  wall('bridgeR', [[43.4, 62.4], [43.2, 68], [43.7, 72.8]]);
  wall('laneR', [[43.4, 62.4], [45.2, 72]]);
  rock('rockL', [[1.6, 47], [0, 49.4]]);
  rock('rockL2', [[0, 40], [1.6, 42], [1.6, 47]]);
  for (const [id, p] of [['c1', [19.3, 63.4]], ['c2', [32.6, 63.7]], ['c3', [36.3, 62]], ['c4', [43.4, 62.4]], ['c5', [7.5, 54.4]], ['c6', [13.9, 57.6]]]) post(id, p);

  [[13.4, 87], [26, 89], [38.6, 87]].forEach(([x, y], i) => t.bumpers.push({ id: 'b' + (i + 1), x, y, r: 2.8, points: 100 }));
  t.standups.push({ id: 'ventR', a: [32.9, 63.3], b: [36, 61.9], mat: 'plastic', points: 500 }, { id: 'ventL', a: [1.65, 42.4], b: [1.65, 46.8], mat: 'plastic', points: 500 });
  t.spinners.push({ id: 'spin1', x: 3.5, y: 62, w: 6.4, h: 2.2, lamp: 'spin' });
  t.captives = [{ id: 'quake', x: 11.2, y: 57.2, angleDeg: 96, len: 6.5, points: 300, target: 2500 }];
  t.bowls = [{ id: 'crater', ...C, depth: 4, to: 'tube', points: 2000 }];
  const tube = [[C.x, C.y, -4.6], [30, 64, -4.8], [38, 54, -4.8], [46.5, 46, -4.6], [45.9, 44.1, -4.3]];
  t.ramps.push({ id: 'tube', kind: 'tunnel', speed: 85, path: tube, exit: { pop: true, vx: -52, vy: 90, spread: 4 } });
  t.cannons = [{ id: 'gun', ...GUN, fromDeg: 97, toDeg: 145, secs: 2.6, speed: 330, wait: 6, on: false, points: 1000 }];
  t.jumps = [{ id: 'leap', x: 26, y: 41, w: 7, len: 6, h: 2.2, on: false, points: 500, basket: { x: 26, y: 77, r: 3.2, z: 3, points: 10000 } }];
  t.zones = [{ id: 'lava', kind: 'belt', pts: [[21.6, 51.5], [30.4, 51.5], [31, 61], [21, 61]], angleDeg: 270, speed: 70, on: false }];
  t.movers = [{ id: 'boat', path: [[16.6, 56.6], [22, 49.4], [32, 48.6]], r: 1.7, secs: 9, on: false, points: 1000, parts: neat(canoe), gait: 'drift', slot: false }];
  t.magnasaves = [{ id: 'saveL', x: 8.6, y: 41, r: 7 }, { id: 'saveR', x: 45.6, y: 38.6, on: false, each: false }];
  t.ramps.push({
    id: 'ramp', entry: { x: 40.2, y: 63.6, r: 2.8, minSpeed: 8 }, width: 4.4,
    path: [[40, 62.4, 0.3], [40.7, 67, 1.4], [41.2, 72.5, 3.5], [39, 78.4, 5.4], [34, 82.8, 6.6], [26, 84.6, 7], [18, 82.6, 6.7], [13.2, 77, 6.2], [10.6, 69, 5.5], [7.6, 59, 4.8], [5.6, 49.6, 4.15], [5.2, 41.4, 3.55], [5.2, 36.5, 3.2]],
    styles: [[0, 'ramp'], [3, 'wire']], exit: { maxSpeed: 85, spread: 4 },
  });

  t.lamps.push(
    { id: 'shotOrbit', x: 8.2, y: 47.6, size: 1.3, shape: 'arrow', color: '#ffe14a', rotDeg: 113, group: 'shots' },
    { id: 'spin', x: 4.4, y: 56.6, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotQuake', x: 12.4, y: 51.6, size: 1.3, shape: 'arrow', color: '#ff8fb0', rotDeg: 110, group: 'shots' },
    { id: 'shotBoat', x: 18.2, y: 52.6, size: 1.3, shape: 'arrow', color: LAGOON, rotDeg: 102, group: 'shots' },
    { id: 'shotCrater', x: 26, y: 63, size: 1.4, shape: 'arrow', color: LAVA, rotDeg: 90, group: 'shots' },
    { id: 'shotVent', x: 33.2, y: 58.8, size: 1.2, shape: 'arrow', color: '#c9f0ff', rotDeg: 75, group: 'shots' },
    { id: 'shotRamp', x: 37, y: 55.4, size: 1.3, shape: 'arrow', color: '#7dff8a', rotDeg: 69, group: 'shots' },
    { id: 'jackpot', x: 18.2, y: 41.2, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...['#ffe9a0', '#ffd24a', '#ffae2e', '#ff8a22', '#ff5a1e', '#ff2a1a'].map((color, i) => ({ id: 'p' + (i + 1), x: 34.6, y: r1(38 + i * 2.3), size: 0.85, shape: 'circle', color, group: 'pressure' })),
    ...storyRing(26, 43.6, 6.2, ['#ff8fb0', '#c9f0ff', LAGOON, LAVA, '#7dff8a']),
    ...chase(tube.slice(1), 4, LAVA),
  );
  for (const l of t.lamps) if (l.group === 'mult') l.y -= 2.4; // the name of the story runs under its ring
  t.flashers.push({ id: 'flC1', x: 16.2, y: 66.4, z: 2.6, color: LAVA, group: 'crater' }, { id: 'flC2', x: 36.2, y: 66.6, z: 2.6, color: LAVA, group: 'crater' });
  t.toys.push(cone(), guardian(4.6, 103.4, 0.35), guardian(51.4, 103.4, -0.35));
  return t;
})();

export default {
  manifest: {
    format: 1, id: 'caldera', name: 'Caldera', version: '1.0.0', order: 80, theme: 'adventure',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'An island volcano in the last hours before it blows. The ball circles the crater, drops into a lava tube and lands in a cannon that can fire it back. Mind the pressure.',
    plugins: ['plugins/pressure.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.2, bumper: { kick: 205 }, sling: { kick: 215 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'flame',
    palette: { bg1: '#1b1518', bg2: '#0a0708', line: '#ffb03a', accent: '#ff6a24', accent2: '#ffc23a', text: '#fff1dc', ui: '#ff8a3a' },
    playfield: { art: 'art/playfield.svg', font: 'Impact, "Arial Narrow", sans-serif', glow: 0 },
    finishes: { wall: 'crater', cabinet: 'cast' },
    materials: MAT({ wall: { color: '#3a3337', roughness: 0.92 }, cabinet: { color: '#2a2224', roughness: 0.75 }, rail: { color: '#d8a06a', roughness: 0.24, metalness: 1 }, plastic: { color: '#2b2226', roughness: 0.35 }, rubber: { color: '#17120f', roughness: 0.85 }, post: { color: '#ffb87a', roughness: 0.5 }, sling: { color: '#e04a18', roughness: 0.6 }, flipper: { color: '#2b2427', roughness: 0.35 }, flipperRubber: { color: '#ff5a1e' }, bumperBody: { color: '#2a2023', roughness: 0.45, metalness: 0.5 }, bumperCap: { color: '#e23c14', roughness: 0.3, emissive: '#ff2c06', emissiveIntensity: 0.3 }, bumperRing: { color: '#ff8a2a' }, target: { color: '#2fe0cf', roughness: 0.4, emissive: '#0a8a80' }, dropTarget: { color: '#ff7a3a', roughness: 0.45 }, ramp: { color: '#ffb07a', roughness: 0.08, metalness: 0.2, opacity: 0.42 }, plunger: { color: '#d8a06a', roughness: 0.3, metalness: 1 } }),
    lighting: {
      background: ['#0a0405', '#2a0e08'], exposure: 1.04, env: 0.4,
      ambient: { color: '#ffd8c0', intensity: 0.46 }, key: { color: '#ffe9d2', intensity: 1.15, pos: [24, 90, 32] },
      lights: [{ color: '#ff5a1e', intensity: 85, pos: [26, 74, 15], distance: 60 }, { color: '#2fe0cf', intensity: 75, pos: [26, 24, 15], distance: 55 }, { color: '#ffae5a', intensity: 60, pos: [26, 98, 14], distance: 45 }],
      bloom: { strength: 0.5, radius: 0.6, threshold: 1 },
    },
    backbox: { title: 'CALDERA', art: 'art/backglass.svg', bg: '#0a0607', fg: '#ff8a3a', font: 'Impact, "Arial Narrow", sans-serif', frame: '#4a3430', display: { type: 'dmd', color: '#ff6a1e' } },
    sound: { style: 'em', root: 50, scale: 'minor', bright: 0.85, reverb: 0.34, bumperPitch: 0.6, music: {
      bpm: 104, beats: 4, echo: 0.75,
      band: { lead: 'xylophone', second: ['whistle', 0.6], arp: ['xylophone', 0.55], pad: ['choir', 0.5], bass: 'contrabass', drums: 'hands' },
      parts: {
        embers: { // waiting: a slow drum far away and a few wooden bars
          chords: 'i | i | VI | v', arp: '1 . 5 . 8 . 5 . | . . . . 3 . 1 .', pad: 'o - - -', drums: { low: 'x . . . o . . .', kick: 'x . . . . . . .' },
        },
        village: {
          chords: 'i | i | VII | VII | VI | VII | i | i',
          lead: `1 . 1 3 5 . 3 1 | 5 . 3 . 1 - . . | 2 . 2 4 7 . 4 2 | 7, . 2 . 4 - . . | 1' . 7 6 5 . 6 3 | 7 . 6 5 4 . 5 2 | 3 . 5 3 1 . 7, 2 | 1 - . . . . . .`,
          bass: '1 . . 1 . . 5 . | 1 . . 1 . 5 1 .', drums: { kick: 'x . . x . . x .', low: '. . o . . o . o', shake: 'x o o x o o x o' },
        },
        slopes: {
          chords: 'iv | iv | i | i | VI | VII | v | i',
          lead: `4 . 6 1' . 6 4 . | 6 . 5 4 - . . . | 3 . 5 8 . 5 3 . | 5 . 4 3 - . . . | 6 . 6 1' 6 . 5 3 | 7 . 7 2' 7 . 6 4 | 5 . 4 . 2 . 7, . | 1 - - . . . 5, .`,
          second: '. | . . . . 6 - 5 4 | . | . . . . 5 - 4 3 | . | . | 5 - - - 2 - - - | 1 - - - - - - -',
          bass: '1 . 5 . 1 . 5 .', pad: 'o - - -', drums: { kick: 'x . . x . . x .', low: 'x . o . x . o o', shake: 'x o o x o o x o', snare: '. . . . x . . .' },
        },
        flood: { // a chapter: the drums close in
          chords: 'i | i | VI | VII | i | i | iv | v',
          lead: `1 1 . 3 . 1 5 . | 1 1 . 3 . 5 7 . | 6 6 . 1' . 6 3 . | 7 7 . 2' . 7 4 . | 1' 1' . 7 . 5 3 . | 5 5 . 4 . 3 1 . | 4 4 . 6 . 1' 6 . | 5 . 5 . 5 5 7 .`,
          bass: '1 1 . 1 . 1 5 .', pad: 'x . . x . . x .', drums: { kick: 'X . o x . o X .', low: 'x o x o x o x x', snare: '. . . . X . . o', shake: 'x x x x x x x x' }, band: { pad: ['choir', 0.45], second: 'horn' },
        },
        eruption: {
          chords: 'i | VI | VII | v | i | VI | iv | V',
          lead: `1' . 1' 7 1' . 5 . | 6 . 6 5 6 . 3 . | 7 . 7 6 7 . 4 . | 5 . 5 4 5 . 7 . | 1' . 1' 2' 3' . 1' . | 6 . 1' 6 3 . 6 . | 4 . 6 4 1 . 4 . | 5 5 5 . 7 7 7 .`,
          second: '1 - - - 5 - - - | 6 - - - 3 - - - | 7 - - - 4 - - - | 5 - - - 7 - - -', arp: '1 3 5 8 5 3 1 5', bass: '1 1 1 1 5 5 1 1', pad: 'x . . x . . x .',
          drums: { kick: 'X . x . X . x x', low: 'x x x x x x X X', snare: '. . X . . . X .', shake: 'x x x x x x x x' }, band: { second: ['horn', 0.8], pad: ['choir', 0.6] },
        },
        ash: { chords: 'VI | VII | i | i', lead: '6 . 5 . 3 . 1 . | 7 . 6 . 4 . 2 . | 1 - - - 5, - - - | 1 - - - . . . .', pad: 'o - - -', bass: '1 - - - 5 - - -', drums: { low: 'x . . . o . . .' } },
      },
      fill: { low: 'x x o x x o X X', snare: '. . . . x x X X' },
      play: { wait: 'embers', play: 'village village slopes village slopes', chapter: 'flood', multi: 'eruption', over: 'ash' },
    } },
  },
  rules: {
    howTo: ['Bumpers raise the pressure.', 'The crater vents it: high pays more.', 'It also starts a chapter when lit.', 'After five chapters she blows.'],
    game: { balls: 3, extraBalls: 1, replay: 1200000, skill: { top1: 5000, top2: 25000, top3: 10000 } },
    shots: {
      crater: { on: 'bowl', phase: 'drop', lamp: 'shotCrater', name: 'INTO THE CRATER' },
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'ROUND THE RIM' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SHORE ROAD' },
      quake: { on: 'captive', id: 'quake', lamp: 'shotQuake', name: 'SEISMOGRAPH' },
      boat: { on: 'mover', id: 'boat', lamp: 'shotBoat', name: 'THE CANOE' },
      vent: { on: 'standup', lamp: 'shotVent', name: 'STEAM VENT' },
      leap: { on: 'basket', name: 'OVER THE LAVA' },
      bumper: { on: 'bumper', name: 'PRESSURE' },
    },
    story: {
      name: 'Last Hours',
      description: 'Drop the ball in the crater to start a chapter. Three hits on the seismograph, the canoe or a steam vent light the next. After five chapters the mountain goes up.',
      start: 'crater',
      qualify: { shot: ['quake', 'boat', 'vent'], count: 3, say: 'THE CRATER IS LIT' },
      chapters: [
        { id: 'tremors', name: 'TREMORS', lamp: 'ch1', image: 'art/chapters/tremors.svg', intro: ['THE NEEDLE JUMPS', 'HIT THE SEISMOGRAPH'], time: 50, shotScore: 5000, award: 45000,
          goals: [{ shot: 'quake', count: 2, say: 'HIT THE SEISMOGRAPH' }],
          onStart: [{ quake: 0.7, sec: 1.5 }, { sound: 'rumble' }, { gi: 0.5, color: '#ff8fb0' }], onShot: { quake: [{ quake: 0.8, sec: 1 }, { sound: 'rumble' }] }, every: { sec: 9, do: [{ sound: 'rumble' }, { shake: 0.8 }] } },
        { id: 'ash', name: 'ASH FALL', lamp: 'ch2', image: 'art/chapters/ash.svg', intro: ['THE SKY GOES DARK', 'RUN THE SHORE ROAD'], time: 55, shotScore: 600, award: 40000,
          goals: [{ shot: 'orbit', count: 7, say: 'RUN THE SHORE ROAD' }],
          onStart: [{ gi: 0.5, color: '#b8c4d0' }, { room: { color: '#8a8f98', level: 0.5, haze: 0.5 } }, { smoke: 1, color: '#8c8a8c', sec: 3 }], onComplete: [{ extraBall: true }], every: { sec: 8, do: [{ smoke: 0.7, color: '#8c8a8c', sec: 2 }] }, onEnd: [{ room: null }] },
        { id: 'boats', name: 'TO THE BOATS', lamp: 'ch3', image: 'art/chapters/boats.svg', intro: ['EVERYBODY ABOARD', 'HIT THE CANOE'], time: 55, shotScore: 5000, award: 60000,
          goals: [{ shot: 'boat', count: 3, say: 'FILL THE CANOE' }],
          onStart: [{ part: 'boat', on: true }, { gi: 0.6, color: '#2fe0cf' }, { sound: 'conch' }], onShot: { boat: [{ sound: 'conch' }] }, onEnd: [{ part: 'boat', on: false }] },
        { id: 'flood', name: 'THE LAVA FLOOD', lamp: 'ch4', image: 'art/chapters/flood.svg', intro: ['LAVA CLOSES THE ROAD', 'JUMP OVER IT'], time: 55, shotScore: 10000, award: 80000,
          goals: [{ shot: 'leap', count: 1, say: 'JUMP OVER THE LAVA' }],
          onStart: [{ part: 'lava', on: true }, { part: 'leap', on: true }, { gi: 0.4, color: '#ff4a12' }, { sound: 'rumble' }], onEnd: [{ part: 'lava', on: false }, { part: 'leap', on: false }] },
        { id: 'rim', name: 'HIGH GROUND', lamp: 'ch5', image: 'art/chapters/rim.svg', intro: ['THE BRIDGE STILL STANDS', 'ROUND THE RIM'], time: 60, shotScore: 7000, award: 70000,
          goals: [{ shot: 'ramp', count: 1, say: 'ROUND THE RIM' }, { shot: ['quake', 'vent', 'boat'], count: 2, say: 'WARN THE VILLAGE' }],
          onStart: [{ gi: 0.5, color: '#7dff8a' }] },
      ],
      finale: { id: 'eruption', name: 'ERUPTION', lamp: 'finale', image: 'art/chapters/eruption.svg', intro: ['THE MOUNTAIN GOES UP', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['crater', 'ramp', 'quake', 'orbit', 'boat'], value: 6000, step: 300 },
        onStart: [{ quake: 1, sec: 2.5 }, { sound: 'blast' }, { ballSave: 8 }, { gi: 0.55, color: '#ff3a12' }, { room: { color: '#ff4a1a', level: 0.9, sweep: 0.4 } }],
        every: { sec: 4, do: [[{ flash: 'all', dur: 0.4 }, { sound: 'rumble' }], [{ smoke: 0.6, at: 'crater', color: '#a08c84', hot: 1, r: 3, z: 6, sec: 2 }, { shake: 0.8 }]] }, onEnd: [{ gi: 1 }, { room: null }] },
    },
  },
  files: {
    'plugins/pressure.js': `// Caldera's own plugin: the pressure under the mountain. Bumpers raise it, the crater lets it out and pays for it, and
// whoever waits too long gets nothing: the mountain vents by itself, and lava runs down in front of the crater for a while.
const COLD = [0.35, 0.06, 0.02];
const HOT = [3.2, 1.1, 0.25];
export default {
  id: 'pressure',
  name: 'Pressure',
  kind: 'feature',
  description: 'Bumpers raise the pressure, the crater vents it for points and loads the cannon. At 100 the mountain blows by itself.',
  settings: [{ key: 'smoke', label: 'Smoke and embers', type: 'bool', default: true }],
  setup(api) {
    const { crater, cone } = { crater: api.layout.bowls[0], cone: 10.55 };
    const own = () => api.own(() => ({ level: 20 })); // every player has a mountain of their own
    let shown = 0;
    let next = 0;
    let shot = -99; // when the cannon last fired
    let lava = 0; // counts the floods, so that an old one does not end a new one
    let flooded = false;

    // a ring of fire on the rim, as bright as the pressure is high
    const glow = new api.THREE.MeshBasicMaterial({ color: '#ff5a1e' });
    const ring = new api.THREE.Mesh(new api.THREE.TorusGeometry(cone, 0.17, 10, 72, (230 * Math.PI) / 180), glow);
    ring.position.copy(api.pos(crater.x, crater.y, 5.75));
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = (-25 * Math.PI) / 180;
    api.addObject(ring);

    // the flood: a sheet of melt that creeps over the belt, with a crust that breaks up and closes again
    const zone = api.layout.zones[0].pts;
    const [left, foot] = zone[0];
    const [right, top] = zone[2];
    const sheet = new api.THREE.PlaneGeometry(right - left + 1.4, top - foot + 1.6, 34, 40);
    const spots = sheet.attributes.position;
    const tint = new api.THREE.BufferAttribute(new Float32Array(spots.count * 4), 4);
    sheet.setAttribute('color', tint);
    const melt = new api.THREE.Mesh(sheet, new api.THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    melt.position.copy(api.pos((left + right) / 2, (foot + top) / 2, 0.16));
    melt.rotation.x = -Math.PI / 2;
    melt.visible = false;
    api.addObject(melt);
    let flow = 0; // how much of it has come: 0..1
    const pour = (t) => {
      const [w, l] = [(right - left) / 2 + 0.7, (top - foot) / 2 + 0.8];
      for (let i = 0; i < spots.count; i++) {
        const [x, y] = [spots.getX(i), spots.getY(i)];
        const u = y + t * 4.5; // it runs down the table
        const n = Math.sin(x * 1.3 + Math.sin(u * 0.7) * 1.6) + Math.sin(u * 1.1 - x * 0.6) + 0.6 * Math.sin(x * 2.9 + u * 1.9);
        const k = Math.max(0, Math.min(1, 0.45 + n * 0.32));
        const edge = Math.min((w - Math.abs(x) + 0.3 * Math.sin(u)) / 1.1, (l - Math.abs(y)) / 1.2, (y - l + flow * 2.3 * l) / 1.5);
        tint.setXYZW(i, 0.12 + 1.9 * k * k, 0.02 + 0.75 * k * k * k, 0.01 + 0.12 * k ** 5, Math.max(0, Math.min(1, edge)) * 0.95);
      }
      tint.needsUpdate = true;
    };

    const lamps = () => {
      const { level } = own();
      for (let i = 1; i <= 6; i++) {
        const full = level >= i * 16;
        if (level >= 84 && full) api.lamps.blink('p' + i, 6);
        else api.lamps.set('p' + i, full);
      }
    };
    const spew = (count, up) => api.fx.burst(crater.x, crater.y, { color: '#ff7a24', count, speed: 60, up });
    const calm = () => {
      if (!flooded) return;
      flooded = false;
      lava++;
      if (api.game.story?.name === 'THE LAVA FLOOD') return; // the chapter wants them where they are
      for (const id of ['lava', 'leap']) api.part(id).off();
    };
    const blow = () => {
      own().level = 0;
      lamps();
      api.quake(1, 1.6);
      api.audio.play('blast');
      api.lights.flash('all', 0.8);
      spew(60, 130);
      api.hud.message('TOO LATE  SHE BLOWS', 2000, 3);
      if (api.game.story) return;
      for (const id of ['lava', 'leap']) api.part(id).on();
      flooded = true;
      const mine = ++lava;
      api.after(14, () => { if (mine === lava) calm(); });
    };
    const raise = (by) => {
      if (api.state.tilted || api.state.mode !== 'play') return;
      const o = own();
      const was = o.level;
      o.level = Math.min(100, was + by);
      if (o.level >= 100) return blow();
      if (was < 84 && o.level >= 84) {
        api.hud.message('PRESSURE CRITICAL', 1500, 2);
        api.audio.play('rumble', { n: 2 });
      }
      lamps();
    };

    api.audio.define('rumble', (a, p) => {
      const n = p.n || 0;
      a.noise({ dur: 1.5 + n * 0.3, gain: 0.5, type: 'lowpass', f: 95 + n * 25, q: 1 });
      a.tone({ f: 38, f2: 27, dur: 1.4, gain: 0.24, type: 'sine', a: 0.2 });
    });
    api.audio.define('blast', (a) => {
      a.noise({ dur: 0.5, gain: 0.5, type: 'lowpass', f: 900, q: 0.7 });
      a.noise({ dur: 2.4, gain: 0.5, type: 'lowpass', f: 140, q: 0.8, t: 0.06 });
      a.tone({ f: 90, f2: 24, dur: 1.6, gain: 0.34, type: 'sine' });
    });
    api.audio.define('steam', (a, p) => a.noise({ dur: 0.5 + (p.n || 0) * 0.9, gain: 0.3, type: 'highpass', f: 2600, q: 0.8 }));
    api.audio.define('conch', (a) => {
      for (const [f, gain] of [[1, 0.2], [2, 0.09], [3, 0.03]]) a.tone({ f: a.note(0, 0) * f * 0.94, f2: a.note(0, 0) * f, dur: 1.1, gain, type: 'triangle', a: 0.14 });
    });

    api.on('bumper', () => raise(10));
    api.on('captive', () => raise(9));
    api.on('spinner', () => raise(2));
    api.on('standup', (e) => {
      const o = own();
      if (api.state.tilted) return;
      o.last = o.last && o.last !== e.id ? 'both' : e.id;
      if (o.last === 'both') {
        o.last = '';
        api.part('saveR').on();
        api.score.add(5000, 'vents', { x: e.x, y: e.y });
        api.hud.message('BOTH VENTS OPEN  RIGHT MAGNET LIT', 1800, 2);
      }
      o.level = Math.max(0, o.level - 10);
      lamps();
      api.audio.play('steam', { n: 0 });
      api.fx.smoke({ at: [e.x, e.y], amount: 0.5, color: '#e8f4f8', sec: 0.5 });
    });
    api.on('cannon', (e) => {
      if (e.phase !== 'fire') return;
      shot = api.physics.time;
      api.part('gun').off();
    });
    api.on('bowl', (e) => {
      if (e.phase !== 'drop' || api.state.tilted) return;
      const o = own();
      const hit = api.physics.time - shot < 7;
      const pays = Math.round(o.level) * 200 * (hit ? 2 : 1) + (hit ? 10000 : 0);
      shot = -99;
      api.score.add(pays, 'vent', { x: crater.x, y: crater.y - 10 });
      if (hit) api.hud.message('STRAIGHT BACK IN  ' + pays.toLocaleString('en-US'), 2000, 3);
      else if (o.level >= 20) api.hud.message('PRESSURE VENTED  ' + pays.toLocaleString('en-US'), 1800, 2);
      if (o.level >= 30) {
        api.part('gun').on();
        api.lights.flash('crater', 0.8);
        spew(40, 110);
      }
      api.audio.play('steam', { n: o.level / 100 });
      o.level = 0;
      lamps();
      calm();
    });
    api.on('ball:ready', () => { calm(); lamps(); });
    api.onFrame(({ t, dt }) => {
      const wild = api.game.story?.id === 'eruption' || api.game.story?.name === 'ERUPTION';
      const want = wild ? 100 : own().level;
      shown += (want - shown) * Math.min(1, (dt || 0.016) * 2);
      const k = (shown / 100) * (0.86 + 0.14 * Math.sin(t * (3 + shown * 0.09)));
      flow = Math.max(0, Math.min(1, flow + (api.part('lava').state.on ? 1.1 : -0.8) * (dt || 0.016)));
      melt.visible = flow > 0.01;
      if (melt.visible) pour(t);
      glow.color.setRGB(...COLD.map((c, i) => c + (HOT[+i] - c) * k));
      if (t < next || !api.settings.smoke || shown < 30) return;
      next = t + 1.5 + (100 - shown) * 0.05;
      if (shown > 60) spew(wild ? 34 : 8, 60 + shown * 0.6);
      api.fx.smoke({ at: [crater.x, crater.y], amount: shown / 320, color: wild ? '#b9a196' : '#aaa39f', hot: 1, r: 1.8, z: 5, sec: 1 });
    });
    return calm;
  },
};
`,
  },
};
