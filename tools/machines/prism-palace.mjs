// PRISM PALACE: a palace of glass and light at night. Five beams cross the table, one for each colour. The mirrors turn them,
// and a beam that finds its crystal opens the wall of light before the heart of the palace, where a cube turns through the
// fourth dimension. Every colour that is won stays on the table as the string of a harp, and the ball plays it.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';
import { tesseract } from './wonders.mjs';

const C = { red: '#ff3048', amber: '#ffa31a', green: '#2dff8a', blue: '#2f8bff', violet: '#b04dff' };
const X = (x) => r1(52 - x);
const mirror = ([x, y, ...z]) => [X(x), y, ...z];
const HEX = Array.from({ length: 6 }, (_, i) => [r1(26 + 9 * Math.cos((i * Math.PI) / 3)), r1(64.5 + 9 * Math.sin((i * Math.PI) / 3))]);
const FOOT = [0, 40.5]; // the facet of the wall that carries a mirror, from its foot
const APEX = [4.2, 49]; //                                          to its edge
const facet = (t, out = 0) => [r1(FOOT[0] + 0.443 * t + 0.897 * out), r1(FOOT[1] + 0.897 * t - 0.443 * out)];
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));

const silver = { color: '#cfd6e2', metalness: 1, roughness: 0.16, finish: 'brushed' };
const onyx = { color: '#171a26', metalness: 0.4, roughness: 0.18, finish: 'stone', deep: 0.2 };
const lit = (color, glow = 1.3) => ({ color, emissive: color, glow, roughness: 0.08 });

/** A splinter of crystal that stands upright: a flat gem with wide bevels. */
const shard = (x, y, w, h, color, { lean = 0, turn = 0, z = 0.4, glow = 0.16 } = {}) => ({
  shape: 'plate', points: [[-w * 0.8, 0], [-w, h * 0.68], [-w * 0.1, h], [w, h * 0.74], [w * 0.8, 0]], size: [w * 1.2], round: w * 0.42, at: [x, y, z], rot: [1.571, lean, turn], ...lit(color, glow), fade: '#0a0c18', opacity: 0.92,
});

/** A group of crystals in a silver setting, on the deck beside the table. */
const cluster = (id, x, y, flip, colors) => neat({
  id, x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [3.4, 0, 0.1], [3.4, 0.5, 0.15], [2.8, 0.9, 0.2], [2.5, 1.5, 0.2], [0, 1.6]], grooves: { n: 24, deep: 0.12, from: 0.55, to: 1.5 }, ...silver },
    { shape: 'torus', size: [3.0, 0.12], at: [0, 0, 0.75], rot: [1.571, 0, 0], ...lit(colors[1], 1) },
    shard(0, 0, 1.15, 8.4, colors[0], { z: 1.3 }),
    shard(-1.5 * flip, 0.3, 0.85, 5.8, colors[1], { lean: -0.24 * flip, turn: 0.5, z: 1.2 }),
    shard(1.5 * flip, -0.4, 0.8, 4.8, colors[2], { lean: 0.28 * flip, turn: -0.4, z: 1.2 }),
    shard(0.5 * flip, -1.6, 0.55, 3, colors[1], { lean: 0.14 * flip, turn: 0.3, z: 1.2 }),
  ],
});

/** A lantern tower with an onion dome of glass: it stands in the wall behind an emitter, in its colour. */
const lantern = (id, x, y, color, s = 1) => neat({
  id, x, y,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.35, 0, 0.08], [1.35, 0.5, 0.1], [1, 0.8, 0.15], [0.8, 1.6, 0.2], [0.8, 3.2, 0.1], [1.15, 3.6, 0.12], [1.15, 3.9, 0.06], [0, 4]].map(([a, b, c]) => [a * s, b, c]), grooves: { n: 12, deep: 0.1, from: 1.2, to: 3.2 }, ...silver },
    { shape: 'turned', outline: [[0, 0], [0.78, 0, 0.05], [1.06, 0.75, 0.6], [0.72, 1.6, 0.5], [0.2, 2.2, 0.3], [0, 2.6]].map(([a, b, c]) => [a * s, b, c]), at: [0, 0, 3.95], grooves: { n: 10, deep: 0.08 }, ...lit(color, 0.7), opacity: 0.9 },
    { shape: 'cyl', size: [0.07, 0.07, 1.7], at: [0, 0, 4.8], around: 6, ...silver },
    { shape: 'sphere', size: [0.2], at: [0, 0, 6.65], ...silver },
  ],
});

/** A spire on a corner of the hexagon: onyx, silver rings, a needle of light. */
const spire = (id, x, y, color, tall = 1) => neat({
  id, x, y,
  base: [
    { shape: 'turned', outline: [[0, 0], [0.62, 0, 0.05], [0.62, 2.3, 0.08], [0.9, 2.55, 0.1], [0.9, 2.8, 0.08], [0.5, 3.1, 0.15], [0.4, 3.1 + tall, 0.2], [0.66, 3.35 + tall, 0.1], [0.1, 5.2 + tall, 0.2], [0, 5.4 + tall]], ...onyx },
    { shape: 'torus', size: [0.72, 0.1], at: [0, 0, 2.68], rot: [1.571, 0, 0], ...silver },
    { shape: 'cone', size: [0.24, 1.7], at: [0, 0, 5.6 + tall], ...lit(color, 0.8) },
  ],
});

const table = (() => {
  const t = base({ lane: '#e8f0ff', flash: '#7f94cc', flash2: '#8fa4d8' });
  // the outline of a cut gem: straight facets all round
  t.walls = t.walls.filter((w) => !['wallL', 'arc', 'arcStop', 'tg1'].includes(w.id));
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  wall('wallL', [[0, 0], FOOT, APEX, [0.6, 59.5], [0.6, 73], [2.4, 88], [8.5, 101], [19, 107.4], [33.8, 107.4], [42.8, 103.7], [50.1, 97.2], [54.6, 88.65], [56, 80]], { mat: 'wood', outer: true });
  wall('facetR', [[52, 59.5], mirror(APEX), mirror(FOOT)], { mat: 'wood', outer: true });
  wall('tg1', [[12.5, 94], [12.5, 98.5]], { mat: 'plastic' });
  wall('arcStop', [[12.5, 98.5], [10.3, 102.1]], { oneWay: true, front: [0.853, 0.521] }); // a full plunge drops into the lanes here
  t.gates[0].len = 9.4;

  // the hexagon, open to the player, and the roof that leads what falls behind it into the side lanes
  wall('hexL', [HEX[4], HEX[3]], { mat: 'mirror' });
  wall('hexR', [HEX[0], HEX[5]], { mat: 'mirror' });
  wall('hexBack', [HEX[3], HEX[2], HEX[1], HEX[0]]);
  wall('roofL', [[7.8, 67.7], [26, 77]]);
  wall('roofR', [[26, 77], mirror([7.8, 67.7])]);
  wall('laneL', [[8.4, 56], [7.8, 67.7]]);
  wall('laneR', [[8.4, 56], [7.8, 67.7]].map(mirror));
  wall('mouthL', [[8.4, 56], [9.6, 61], [9.4, 66.5]]);
  wall('mouthR', [[8.4, 56], [9.6, 61], [9.4, 66.5]].map(mirror));
  wall('innerL', [[16.4, 59.2], HEX[3]]);
  wall('innerR', [mirror([16.4, 59.2]), HEX[0]]);
  t.posts.push({ id: 'doorL', x: HEX[4][0], y: HEX[4][1], r: 0.5, mat: 'metal' }, { id: 'doorR', x: HEX[5][0], y: HEX[5][1], r: 0.5, mat: 'metal' });

  // five beams and their crystals, which are the corners of the lanes
  t.lasers = [
    { id: 'red', x: 4.6, y: 48.8, color: C.red, aims: [{ id: 'ruby', x: 43.6, y: 55.6 }] },
    { id: 'amber', x: 47.4, y: 48.8, color: C.amber, aims: [{ id: 'topaz', x: 8.4, y: 55.6 }] },
    { id: 'green', x: X(facet(0.9, 0.4)[0]), y: facet(0.9)[1], color: C.green, aims: [{ id: 'emerald', x: 16.4, y: 58.8 }] },
    { id: 'blue', x: facet(0.9, 0.4)[0], y: facet(0.9)[1], color: C.blue, aims: [{ id: 'sapphire', x: 35.6, y: 58.8 }] },
    { id: 'violet', x: 1.8, y: 82, color: C.violet, aims: [{ id: 'amethyst', x: 26, y: 78 }] },
  ].map((b) => ({ ...b, on: false, angleDeg: 90, points: 25, aims: b.aims.map((a) => ({ r: 1.1, points: 0, color: b.color, ...a })) }));

  t.shields = [
    { id: 'door', a: [22.1, 56.7], b: [29.9, 56.7], on: true, color: '#e6f0ff', points: 100 },
    { id: 'wallA', a: [9.3, 59.6], b: [15.9, 60.2], color: C.green, points: 1000 },
    { id: 'wallB', a: [42.7, 59.6], b: [36.1, 60.2], color: C.green, points: 1000 },
    { id: 'guardL', a: [0.2, 40.9], b: [3, 38.2], color: '#9fd8ff', points: 100 },
    { id: 'guardR', a: [51.8, 40.9], b: [49, 38.2], color: '#9fd8ff', points: 100 },
    { id: 'floor', a: [9, 0.7], b: [43, 3.1], color: '#ffffff', points: 100 },
  ];
  t.standups.push(
    { id: 'mirL', a: facet(1.9, 0.12), b: facet(8.1, 0.12), mat: 'plastic', points: 500 },
    { id: 'mirR', a: mirror(facet(1.9, 0.12)), b: mirror(facet(8.1, 0.12)), mat: 'plastic', points: 500 },
  );
  t.kickers.push({ id: 'heart', x: 26, y: 65, r: 2.7, hold: 0.9, captureSpeed: 650, eject: { angleDeg: 260, speed: 110, spread: 0.08 } });
  [[16.5, 84], [35.5, 84], [26, 88]].forEach(([x, y], i) => t.bumpers.push({ id: 'b' + (i + 1), x, y, r: 2.8, points: 100 }));
  t.spinners.push({ id: 'spin1', x: 47.9, y: 63.5, w: 6.4, h: 2.2, lamp: 'spin' });
  t.rollovers.push({ id: 'orbL', x: 4.2, y: 63.5, r: 1.5, w: 6, kind: 'lane' });
  t.ramps.push(
    { id: 'ramp', entry: { x: 13, y: 61.4, r: 2.8, minSpeed: 8 }, width: 4.4,
      path: [[13, 60.3, 0.3], [13, 65, 1.6], [12.8, 70, 3.6], [11.8, 75.6, 4.9], [8, 79.6, 5.3], [4.6, 76.6, 5.1], [3.9, 70, 4.8], [4.4, 60, 4.4], [6.8, 50.5, 3.95], [5.9, 43, 3.55], [5.2, 36.5, 3.2]],
      styles: [[0, 'ramp'], [3, 'wire']], exit: { maxSpeed: 85, spread: 4 } },
    { id: 'steps', entry: { x: 39, y: 61.4, r: 2.8, minSpeed: 8 }, width: 4.4, path: [[39, 60.3, 0.3], [39.1, 64.6, 1.6], [39.4, 70, 4.1], [39, 72.6, 4.6]], styles: [[0, 'ramp']], next: 'bridge' },
    { id: 'bridge', float: true, speed: 120, color: '#bfe6ff', guide: 'hoops', hoops: 9, // there the light takes over: once round the cube, and down to the inlane
      path: [[39, 72.6, 4.6], [37.2, 77.6, 6.8], [32, 81.5, 8.8], [22, 81.3, 9.7], [14.6, 75, 9.9], [12.4, 65, 9.8], [16, 55.5, 9.4], [25, 50.8, 8.8], [34.5, 50.4, 7.9], [42, 47.6, 6.2], [46, 42.5, 4.4], [46.8, 36.5, 3.2]],
      exit: { maxSpeed: 60 } },
  );
  t.contraptions = [neat(tesseract({ id: 'cube', x: 26, y: 65, z: 8.4, scale: 0.5, turnDeg: 0, colors: ['#6b80b0', '#3f78b0'], turns: [0.5, 0.31, 0.19] }))].map(({ narrow, ...c }) => c);
  delete t.contraptions[0].nodes[0].cube.metal; // steel is what it is made of anyway

  const arrow = (id, x, y, color, rotDeg, size = 1.35) => ({ id, x, y, size, shape: 'arrow', color, rotDeg, group: 'shots' });
  t.lamps.push(
    arrow('shotOrbitL', 8.6, 49.6, C.violet, 114), arrow('shotRamp', 14.2, 53.6, C.amber, 100), arrow('shotHeart', 26, 53, '#ffffff', 90),
    arrow('shotBridge', 37.8, 53.6, C.blue, 80), arrow('shotOrbitR', 43.4, 49.6, C.violet, 66),
    { id: 'spin', x: 47.6, y: 57.6, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'mirrorL', x: facet(5, 2.9)[0], y: facet(5, 2.9)[1], size: 1.15, shape: 'circle', color: '#dff2ff', group: 'shots' },
    { id: 'mirrorR', x: X(facet(5, 2.9)[0]), y: facet(5, 2.9)[1], size: 1.15, shape: 'circle', color: '#dff2ff', group: 'shots' },
    { id: 'jackpot', x: 26, y: 60, size: 1.2, shape: 'star', color: '#ffffff', group: 'shots' },
    ...storyRing(26, 42, 5.9, Object.values(C)),
  );
  for (const l of t.lamps) {
    if (l.group === 'mult') l.y -= 3.6;
    if (l.id === 'finale') l.color = '#ffffff';
  }
  t.flashers.push({ id: 'flH1', x: 18.6, y: 70.6, z: 2.6, color: '#8fa4d8', group: 'heart' }, { id: 'flH2', x: 33.4, y: 70.6, z: 2.6, color: '#8fa4d8', group: 'heart' });
  t.toys.push(
    cluster('gemsL', 4, 102.6, 1, [C.violet, C.blue, C.green]), cluster('gemsR', 51.6, 103.4, -1, [C.red, C.amber, C.violet]),
    lantern('lampRed', 1.35, 50, C.red, 0.85), lantern('lampAmber', 50.65, 50, C.amber, 0.85),
    spire('spire1', ...HEX[3], '#dfe8ff'), spire('spire2', ...HEX[0], '#dfe8ff'), spire('spire3', ...HEX[2], '#bfd4ff', 1.6), spire('spire4', ...HEX[1], '#bfd4ff', 1.6),
  );
  return t;
})();

const MUSIC = {
  bpm: 88, beats: 4, echo: 0.75,
  band: { lead: 'glass', second: ['bell', 0.4], arp: ['musicbox', 0.5], pad: ['synthpad', 0.55], bass: 'synthbass', drums: 'machine' },
  parts: {
    night: { // waiting: single notes in a big dark room
      chords: 'i | VI | III | VII', pad: 'o - - -', arp: '1 . . 5 . . 8 . | . . 5 . . 3 . .',
      second: '. . . . | . . 3 - | . . . . | . . 2 - ',
    },
    rays: {
      chords: 'i | VI | III | VII | i | VI | iv | v',
      lead: `5 - - 3 - - 1 - | 3 - - 1 - - . . | 5 - - 7 - - 5 - | 4 - - 2 - - . . | 5 - - 3 - - 1' - | 6 - - 5 - 3 . . | 4 - 6 - 1' - 6 - | 5 - - - - . . .`,
      arp: '1 5 8 5 3 5 8 5', pad: 'o - - -', bass: '1 - . 1 . . 5 .', drums: { kick: 'x . . . x . . .', hat: '. . o . . . o .' },
    },
    facets: {
      chords: 'VI | VII | i | i | VI | VII | III | v',
      lead: `. . . . | 7 - 6 5 4 - 2 - | 3 - - - 1 - - - | . . . . | 1' - 7 6 5 - 3 - | 7 - 6 7 2' - 7 - | 5 - - - - - - - | . . . .`,
      second: `6 - - 1' - - 3' - | . | . | 5 - - 1 - - 3 - | . | . | . . 7 - 5 - 3 - | 2 - - - - - . .`,
      arp: '8 5 3 5 8 5 3 1', pad: 'x - - -', bass: '1 . . 1 . 1 . 5', drums: { kick: 'x . . . x . . .', snare: '. . . . x . . .', hat: 'o . x . o . x .' },
    },
    puzzle: {
      chords: 'i | i | VI | VI | iv | iv | v | VII',
      lead: `1 . 5 . 3 . 5 . | 1' - - - . . . . | 1 . 6 . 3 . 6 . | 1' - - - . . . . | 1 . 4 . 6 . 4 . | 1' - 6 - 4 - . . | 2 . 5 . 7 . 5 . | 2' - - - 7 - 4 -`,
      arp: '1 3 5 8 1 3 5 8', pad: 'o - - -', bass: '1 1 . 1 1 . 1 .', drums: { kick: 'x . x . x . x .', hat: '. x . x . x . x', snare: '. . . . o . . .' },
    },
    white: {
      chords: 'i | VI | III | VII | i | VI | iv | V',
      lead: `1' - 5 1' 3' - 2' 1' | 6 - 3 6 1' - 7 6 | 5 - 3 5 7 - 5 3 | 7 - 4 7 2' - 1' 7 | 1' - 5 1' 3' - 5' - | 3' - 1' 6 3' - . . | 4' - 1' 6 4 6 1' 4' | 5' - - - 2' - 7 -`,
      second: '1 - 5 - | 6 - 3 - | 3 - 7 - | 7 - 4 - | 1 - 5 - | 6 - 3 - | 4 - 6 - | 5 - 7 -',
      arp: '1 5 8 5 3 8 5 3', pad: 'x . . x . . x .', bass: '1 1 1 1 5 5 1 1', drums: { kick: 'X . . . X . . .', snare: '. . . . X . . o', hat: 'x o X o x o X o' },
      band: { lead: ['glass', 1.15], second: ['bell', 0.6], pad: ['choir', 0.6] },
    },
    dawn: { chords: 'VI | VII | i | i', lead: `6 - 5 - 3 - - - | 7 - 5 - 4 - 2 - | 1 - - - - - - - | 1' - - - . . . .`, pad: 'o - - -', bass: '1 - - -' },
  },
  fill: { snare: '. . . . o o x x', kick: 'x . . . x . . .' },
  play: { wait: 'night', play: 'rays rays facets rays facets', chapter: 'puzzle', multi: 'white', over: 'dawn' },
};

export default {
  manifest: {
    format: 1, id: 'prism-palace', name: 'Prism Palace', version: '1.0.0', order: 130, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A palace of glass and light at night. Turn the beams on to their crystals with mirrors, open the wall of light, and win five colours. Each one you win becomes the string of a harp that the ball plays.',
    plugins: ['plugins/light.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: {
    tiltDeg: 6.8, bumper: { kick: 195 }, sling: { kick: 205 },
    matter: { star: { density: 1.1, weight: 1, bounce: 1, grip: 1 }, glass: { density: 0.75 } }, // these balls are light, not lumps: they have to be played
  },
  table,
  skin: {
    emblem: 'compass',
    palette: { bg1: '#0c0e1c', bg2: '#04050b', line: '#c9d6ee', accent: '#9fd8ff', accent2: '#b04dff', text: '#eef4ff', ui: '#9fd8ff' },
    playfield: { art: 'art/playfield.svg', font: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', glow: 0 },
    finishes: { wall: 'stone', cabinet: 'brushed' },
    materials: MAT({
      wall: { color: '#1b1f30', roughness: 0.2, metalness: 0.35 }, cabinet: { color: '#12141f', roughness: 0.25, metalness: 0.5 }, rail: { color: '#a3aec6', roughness: 0.2, metalness: 1 },
      plastic: { color: '#1c2136', roughness: 0.14 }, rubber: { color: '#0d0f18', roughness: 0.7 }, post: { color: '#dfe9ff', roughness: 0.12, metalness: 0.6 },
      sling: { color: '#e9efff', roughness: 0.4 }, flipper: { color: '#eaf2ff', roughness: 0.16 }, flipperRubber: { color: '#5a35d6' },
      bumperBody: { color: '#c4cde0', roughness: 0.14, metalness: 1 }, bumperCap: { color: '#dfeaff', roughness: 0.08, emissive: '#6aa8ff' }, bumperRing: { color: '#ffffff' },
      target: { color: '#eaf6ff', roughness: 0.05, metalness: 0.6, emissive: '#7fc8ff' }, ramp: { color: '#dcecff', roughness: 0.04, metalness: 0.2, opacity: 0.34 },
      plunger: { color: '#dfe6f2', roughness: 0.15, metalness: 1 }, starBall: { color: '#e8c8ff' }, glassBall: { color: '#ffffff' },
    }),
    lighting: {
      background: ['#04050b', '#0d1024'], exposure: 1, env: 0.5,
      ambient: { color: '#c4d0ff', intensity: 0.34 }, key: { color: '#e4ebff', intensity: 0.95, pos: [-20, 92, 34] },
      lights: [{ color: '#5a7bff', intensity: 60, pos: [8, 88, 15], distance: 55 }, { color: '#b05aff', intensity: 55, pos: [46, 84, 15], distance: 55 }, { color: '#bcd4ff', intensity: 60, pos: [26, 24, 16], distance: 58 }],
      bloom: { strength: 0.5, radius: 0.6, threshold: 1 },
    },
    room: { kind: 'hall', light: '#8fa4ff', accent: '#7fc8ff', level: 0.6, haze: 0.4 },
    render: { matter: ['glass', 'star'] },
    backbox: { title: 'PRISM PALACE', art: 'art/backglass.svg', bg: '#05060d', fg: '#dfeaff', font: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', frame: '#a9b6cf', display: { type: 'dmd', color: '#9fd8ff' } },
    sound: { style: 'synth', root: 57, scale: 'minor', bright: 1.1, reverb: 0.55, bumperPitch: 1.5, music: MUSIC },
  },
  rules: {
    howTo: ['Mirrors turn the beam to its crystal.', 'That opens the door: shoot the heart.', 'Three beams crossed play a chord.', 'Five colours won make white light.'],
    game: { balls: 3, extraBalls: 1, replay: 500000, skill: { top1: 10000, top2: 25000, top3: 5000 } },
    shots: {
      heart: { on: 'kicker', id: 'heart', lamp: 'shotHeart', name: 'THE HEART' },
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'GLASS STAIRS' },
      bridge: { on: 'ramp', id: 'bridge', phase: 'exit', lamp: 'shotBridge', name: 'LIGHT BRIDGE' },
      orbitL: { on: 'rollover', id: 'orbL', lamp: 'shotOrbitL', name: 'WEST HALL' },
      orbitR: { on: 'spinner', lamp: 'shotOrbitR', name: 'EAST HALL' },
      mirrorL: { on: 'standup', id: 'mirL', lamp: 'mirrorL', name: 'MIRROR' },
      mirrorR: { on: 'standup', id: 'mirR', lamp: 'mirrorR', name: 'MIRROR' },
      bumper: { on: 'bumper', name: 'THE ROOF' },
      knock: { on: 'shield', id: 'door', phase: 'hit', name: 'KNOCK' },
      redCut: { on: 'laser', id: 'red', phase: 'cut', name: 'BREAK THE RED BEAM' },
      breakA: { on: 'shield', id: 'wallA', phase: 'hit', lamp: 'shotRamp' },
      breakB: { on: 'shield', id: 'wallB', phase: 'hit', lamp: 'shotBridge' },
    },
    story: {
      name: 'Five Colours',
      description: 'Shoot the heart when its door is open to start a colour. Hit a mirror or knock at the door twice to turn the next beam on to its crystal. Win all five for White Light.',
      start: 'heart',
      qualify: { shot: ['mirrorL', 'mirrorR', 'knock'], count: 2, say: 'THE DOOR IS OPEN' },
      chapters: [
        { id: 'ruby', name: 'RUBY', lamp: 'ch1', image: 'art/chapters/ruby.svg', intro: ['THE RED BEAM SEARCHES', 'ROLL THROUGH IT'], time: 45, shotScore: 2500, award: 30000,
          goals: [{ shot: 'redCut', count: 10, say: 'BREAK THE BEAM' }],
          onStart: [{ gi: 0.55, color: C.red }, { room: { color: C.red, level: 0.7, haze: 0.5 } }] },
        { id: 'topaz', name: 'AMBER', lamp: 'ch2', image: 'art/chapters/topaz.svg', intro: ['THE BEAM KNOWS THE WAY', 'SHOOT WHERE IT POINTS'], time: 90, shotScore: 10000, award: 45000, ordered: true,
          goals: [{ shot: ['orbitL', 'mirrorL'], count: 1, say: 'WEST HALL' }, { shot: 'ramp', count: 1, say: 'GLASS STAIRS' }, { shot: 'heart', count: 1, say: 'THE HEART' }], onComplete: [{ extraBall: true }],
          onStart: [{ gi: 0.6, color: C.amber }, { room: { color: C.amber, level: 0.8, haze: 0.5 } }] },
        { id: 'emerald', name: 'EMERALD', lamp: 'ch3', image: 'art/chapters/emerald.svg', intro: ['WALLS OF LIGHT', 'BREAK THEM AND GO THROUGH'], time: 60, shotScore: 7500, award: 45000,
          goals: [{ shot: 'breakA', count: 1, say: 'BREAK THE LEFT WALL' }, { shot: 'breakB', count: 1, say: 'BREAK THE RIGHT WALL' }, { shot: ['ramp', 'bridge'], count: 1, say: 'NOW GO THROUGH' }],
          onStart: [{ part: 'wallA', on: true }, { part: 'wallB', on: true }, { gi: 0.6, color: C.green }, { room: { color: C.green, level: 0.7, haze: 0.5 } }],
          onShot: { breakA: [{ part: 'wallA', on: false }, { sound: 'shatter' }, { smoke: 0.4, color: '#b8ffd0', sec: 0.5 }], breakB: [{ part: 'wallB', on: false }, { sound: 'shatter' }, { smoke: 0.4, color: '#b8ffd0', sec: 0.5 }] },
          onEnd: [{ part: 'wallA', on: false }, { part: 'wallB', on: false }] },
        { id: 'sapphire', name: 'SAPPHIRE', lamp: 'ch4', image: 'art/chapters/sapphire.svg', intro: ['A BALL OF GLASS', 'CROSS THE LIGHT BRIDGE'], time: 60, shotScore: 10000, award: 50000,
          goals: [{ shot: 'bridge', count: 1, say: 'CROSS THE BRIDGE' }, { shot: ['orbitR', 'orbitL', 'ramp'], count: 2, say: 'CARRY THE LIGHT' }], onComplete: [{ multiball: 2 }, { say: 'THE GLASS SPLITS IN TWO', ms: 2200 }],
          onStart: [{ ball: { size: 1, of: 'glass' }, sec: 0.8 }, { gi: 0.6, color: C.blue }, { room: { color: C.blue, level: 0.7, haze: 0.5 } }] },
        { id: 'amethyst', name: 'AMETHYST', lamp: 'ch5', image: 'art/chapters/amethyst.svg', intro: ['THE LAMPS GO OUT', 'THE BALL IS THE LIGHT'], time: 75, shotScore: 7500, award: 45000,
          goals: [{ shot: ['orbitL', 'ramp'], count: 1, say: 'LIGHT THE WEST' }, { shot: ['orbitR', 'bridge'], count: 1, say: 'LIGHT THE EAST' }, { shot: 'bumper', count: 2, say: 'LIGHT THE ROOF' }],
          onStart: [{ ball: { size: 1.1, of: 'star' }, sec: 0.8 }, { gi: 0.12, color: C.violet }, { room: { color: C.violet, level: 0.3, haze: 0.5 } }],
          onShot: { orbitL: [{ slow: 0.5, sec: 1.2 }], ramp: [{ slow: 0.5, sec: 1.2 }], bridge: [{ slow: 0.5, sec: 1.2 }] }, onEnd: [{ gi: 1 }] },
      ],
      finale: { id: 'white', name: 'WHITE LIGHT', lamp: 'finale', image: 'art/chapters/white.svg', intro: ['ALL COLOURS ARE ONE', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'bridge', 'heart', 'orbitL', 'orbitR'], value: 5000, step: 250 },
        onStart: [{ ball: { size: 1, of: 'glass' }, sec: 0.8 }, { ballSave: 9 }, { part: 'cube', pose: 'open' }, { sound: 'chordAll' }, { gi: 0.6, color: '#dfe8ff' }, { room: { color: '#ffffff', level: 0.9, haze: 0.7, sweep: 0.15, lasers: { n: 24, form: 'tunnel', spread: 80 } } }],
        every: { sec: 2.73, do: Object.values(C).map((color, i) => [{ room: { color, level: 0.8, haze: 0.7, sweep: 0.15, lasers: { n: 22, form: i % 2 ? 'fan' : 'tunnel', spread: 80, turn: 0.08 } }, sec: 1 }]) },
        onEnd: [{ part: 'cube', pose: 'rest' }, { gi: 1 }] },
    },
  },
  files: {
    'plugins/light.js': `// The light of the palace. It turns the beams, opens and closes the door before the heart, plays the harp when the ball
// crosses a beam, and splits the light that falls through a ball of glass.
const STEP = 21; // degrees that a mirror turns a beam
const STEPS = 2; // so many of them, and it is on its crystal
const DEG = 180 / Math.PI;
// chapter, how far round it is turned with every step, its colour, its note on the harp
const RAYS = [
  { id: 'red', chapter: 'ruby', dir: -1, color: '#ff3048', note: 0, name: 'RUBY' },
  { id: 'amber', chapter: 'topaz', dir: 1, color: '#ffa31a', note: 2, name: 'AMBER' },
  { id: 'green', chapter: 'emerald', dir: 1, color: '#2dff8a', note: 4, name: 'EMERALD' },
  { id: 'blue', chapter: 'sapphire', dir: -1, color: '#2f8bff', note: 6, name: 'SAPPHIRE' },
  { id: 'violet', chapter: 'amethyst', dir: -1, color: '#b04dff', note: 8, name: 'AMETHYST' },
];
// where the amber beam points for each goal of its chapter
const WAY = [['WEST HALL', [4, 62]], ['GLASS STAIRS', [13, 60]], ['THE HEART', [26, 57]]];

export default {
  id: 'light',
  name: 'Beams and harp',
  kind: 'feature',
  description: 'Mirrors turn the beams on to their crystals. Each colour that is won stays on the table as the string of a harp: three of them crossed in a row play a chord, and a floor of light closes the drain.',
  settings: [{ key: 'fans', label: 'Light in the room', type: 'bool', default: true }],
  setup(api) {
    const { THREE } = api;
    let first = -1; // the colour this game begins with, as the story counts it
    const fresh = () => ({ at: Math.max(0, first), lit: true, turns: 0, played: [], won: [], sides: [], guard: 0 });
    const own = () => api.own(fresh);
    let run = null; // the chapter that is running
    let glow = 0; // counts the changes of the room, so that an old one does not end a new one
    let last = ''; // what the beams were last told
    let doorOpen = null;
    let quiet = 0; // no chord before this moment
    const crossed = new Map(); // when the ball last crossed a beam

    const home = (i) => {
      const { x, y, aims } = api.layout.lasers[+i];
      return Math.atan2(aims[0].y - y, aims[0].x - x) * DEG;
    };
    /** The colour that comes next, or 5: all of them are played. */
    const next = () => {
      const o = own();
      for (let k = 0; k < 5; k++) if (!o.played.includes((o.at + k) % 5)) return (o.at + k) % 5;
      return 5;
    };

    // ---- the beams and the door ----
    const beams = (sec = 0.7) => {
      const o = own();
      const n = next();
      const idle = api.state.mode !== 'play';
      const all = idle || run === 'white';
      const off = o.lit ? 0 : STEPS - Math.min(STEPS, o.turns);
      const want = RAYS.map((r, i) => {
        if (all || run === r.chapter) return 0;
        if (!run && (n === i || n === 5)) return off;
        return o.won.includes(i) ? 0 : -1; // -1: dark
      });
      const now = want.join() + run;
      if (now === last) return;
      last = now;
      RAYS.forEach((r, i) => {
        const w = want[+i];
        if (w < 0) api.part(r.id).off();
        else api.part(r.id).on({ angle: home(i) + r.dir * STEP * w, sec });
      });
    };
    const inside = (b) => Math.hypot(b.x - 26, b.y - 64.5) < 7.6 && b.y > 56.2;
    const door = () => {
      const goal = api.game.story?.goal || '';
      const open = api.state.mode === 'play' && (run ? run === 'white' || goal.includes('HEART') : own().lit) || api.ball.all().some(inside); // closed while nobody plays
      if (open === doorOpen) return;
      doorOpen = open;
      if (open) api.part('door').off();
      else api.part('door').on();
    };
    const room = (color, sec, more) => {
      if (!api.settings.fans || run) return;
      const mine = ++glow;
      api.room({ color, level: 0.9, haze: 0.6, sweep: 0.1, ...more }, 0.5);
      api.after(sec, () => { if (mine === glow && !run) api.room(null); });
    };
    const again = () => { last = ''; doorOpen = null; beams(); };

    const turned = () => {
      const o = own();
      if (run || o.lit || api.state.tilted) return;
      o.turns++;
      api.audio.play('turn', { n: o.turns });
      const n = next();
      const ray = RAYS.at(Math.min(n, 4));
      if (o.turns >= STEPS) {
        o.lit = true;
        api.lights.flash('heart', 0.8);
        api.after(0.7, () => api.audio.play('voice', { note: ray.note }));
        room(n === 5 ? '#ffffff' : ray.color, 3);
      } else api.hud.message('ONE MORE TURN', 1300, 2);
      beams();
    };

    // ---- sounds: a glass harmonica, struck glass, a deep machine ----
    const glass = (a, f, gain, dur, t = 0) => {
      a.tone({ f, dur, gain, type: 'sine', a: 0.05, t });
      a.tone({ f: f * 2.003, dur: dur * 0.7, gain: gain * 0.35, type: 'sine', a: 0.08, t });
      a.tone({ f: f * 5.1, dur: 0.12, gain: gain * 0.15, type: 'sine', t });
    };
    api.audio.define('harp', (a, p) => glass(a, a.note(p.note || 0, 1), 0.2, 1.5));
    api.audio.define('voice', (a, p) => {
      glass(a, a.note(p.note || 0, 0), 0.24, 3);
      glass(a, a.note((p.note || 0) + 4, 1), 0.12, 2.6, 0.12);
      a.tone({ f: a.note(0, -2), dur: 2.4, gain: 0.16, type: 'sawtooth', a: 0.4 });
    });
    api.audio.define('chordAll', (a, p) => {
      for (let i = 0; i < (p.n || 5); i++) glass(a, a.note(i * 2, 1), 0.15, 3.2, i * 0.07);
      a.tone({ f: a.note(0, -2), f2: a.note(0, -1), dur: 2, gain: 0.2, type: 'sawtooth', a: 0.3 });
    });
    api.audio.define('turn', (a, p) => {
      a.noise({ dur: 0.35, gain: 0.16, type: 'bandpass', f: 900, f2: 2600, q: 4 });
      glass(a, a.note(2 * (p.n || 1), 1), 0.14, 0.8, 0.18);
    });
    api.audio.define('shatter', (a) => {
      for (let i = 0; i < 9; i++) a.tone({ f: 1800 + ((i * 977) % 2600), dur: 0.25 + (i % 4) * 0.12, gain: 0.07, type: 'sine', t: i * 0.028 });
      a.noise({ dur: 0.4, gain: 0.3, type: 'highpass', f: 4200, q: 0.8 });
    });
    api.audio.define('laserCut', () => {}); // the harp takes the place of the usual sizzle
    api.audio.define('laserHit', (a) => a.tone({ f: a.note(4, 2), dur: 0.5, gain: 0.05, type: 'sine', a: 0.03 }));

    // ---- a ball of glass in a beam: the colours that come out of it ----
    const spread = 7;
    const fanShape = new THREE.BufferGeometry();
    const [at, tint] = [[], []];
    for (let i = 0; i < spread; i++) {
      const c = new THREE.Color().setHSL(i / (spread + 1.2), 1, 0.55);
      const [a0, a1] = [i, i + 1].map((k) => ((k / spread) * 2 - 1) * 0.5);
      at.push(0, 0, 0, Math.cos(a0) * 26, 0, -Math.sin(a0) * 26, Math.cos(a1) * 26, 0, -Math.sin(a1) * 26);
      tint.push(c.r, c.g, c.b, 0.9, c.r, c.g, c.b, 0, c.r, c.g, c.b, 0);
    }
    fanShape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    fanShape.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    fanShape.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4));
    const fan = new THREE.Mesh(fanShape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    fan.visible = false;
    api.addObject(fan);
    const split = { ball: null, from: null, k: 0 };

    // glass is hard to see on a black floor: it gathers what light there is into a bright spot under itself
    const spots = [0, 1, 2].map(() => {
      const spot = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.5, 40, 1), new THREE.MeshBasicMaterial({ color: '#7fb4e8', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      spot.rotation.x = -Math.PI / 2;
      spot.visible = false;
      return api.addObject(spot);
    });

    // ---- the great prism: white light falls into the cube, and what is won comes out on the other side ----
    const shafts = [{ color: '#eaf2ff', a: [-70, 92, 34], b: [22, 67, 9.4] }, ...RAYS.map((r, i) => ({ color: r.color, a: [30, 64, 9.4], b: [118, 84 - i * 15, 15 + i * 1.5] }))].map((s) => {
      const [a, b] = [api.pos(...s.a), api.pos(...s.b)];
      const stuff = new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, a.distanceTo(b), 8, 1, true), stuff);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      api.addObject(mesh);
      return stuff;
    });

    // ---- the light bridge: two threads of light beside the way of the ball, brighter while it is under way ----
    const way3 = api.layout.ramps.find((r) => r.id === 'bridge').path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const line = new THREE.CatmullRomCurve3(way3);
    const silk = new THREE.MeshBasicMaterial({ color: '#8fcaff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const side of [-1.7, 1.7]) {
      const thread = line.getSpacedPoints(70).map((p, i) => {
        const to = line.getTangentAt(i / 70);
        const l = Math.hypot(to.x, to.y) || 1;
        return api.pos(p.x - (to.y / l) * side, p.y + (to.x / l) * side, p.z);
      });
      api.addObject(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(thread), 140, 0.06, 6), silk));
    }
    let crossing = 0; // how brightly the bridge shines
    api.on('ramp', (e) => {
      if (e.id === 'bridge' && e.phase === 'enter') crossing = 1;
    });

    // ---- what happens ----
    api.on('standup', (e) => {
      if (api.state.tilted) return;
      turned();
      const o = own();
      if (!o.sides.includes(e.id)) o.sides.push(e.id);
      if (o.sides.length < 2) return;
      o.sides = [];
      for (const id of ['guardL', 'guardR']) api.part(id).on();
      api.score.add(5000, 'mirrors', { x: e.x, y: e.y });
      api.hud.message('OUTLANES CLOSED', 1800, 2);
      const mine = (o.guard = o.guard + 1);
      api.after(25, () => {
        if (o.guard === mine) for (const id of ['guardL', 'guardR']) api.part(id).off();
      });
    });
    api.on('kicker', (e) => {
      if (e.id === 'heart') api.part('cube').on({ pose: 'angry', sec: 2 });
    });
    api.on('shield', (e) => {
      if (e.id === 'door' && e.phase === 'hit') turned();
    });
    const chord = (n, e) => {
      quiet = api.physics.time + 20;
      crossed.clear();
      const pays = n * 2000;
      api.score.add(pays, 'chord', { x: e.x, y: e.y });
      api.hud.message(\`CHORD OF \${n}\`, 1300, 3);
      api.after(1.4, () => api.hud.message('DRAIN CLOSED', 1500, 2));
      api.audio.play('chordAll', { n });
      api.lights.flash('all', 0.6);
      api.part('floor').on();
      api.after(8, () => api.part('floor').off());
      if (!run) room('#ffffff', 3, { lasers: { n: 16, form: 'fan', color: '#cfe0ff', spread: 80 } });
    };
    api.on('laser', (e) => {
      const i = RAYS.findIndex((r) => r.id === e.id);
      if (i < 0 || api.state.mode !== 'play' || api.state.tilted) return;
      if (e.phase !== 'cut') return;
      const { x, y } = api.layout.lasers[+i];
      api.audio.play('harp', { note: RAYS.at(i).note });
      if (e.ball?.of === 'glass') {
        split.ball = e.ball;
        split.from = [x, y];
        split.k = 1;
        api.score.add(150, 'spectrum');
      }
      const t = api.physics.time;
      crossed.set(i, t);
      const n = [...crossed.values()].filter((s) => t - s < 3.5).length;
      if (n >= 3 && t > quiet && run !== 'white') chord(n, e);
    });
    api.on('chapter', (e) => {
      const o = own();
      const i = RAYS.findIndex((r) => r.chapter === e.id);
      if (e.phase === 'start') {
        run = e.id;
        o.lit = false;
        o.turns = 0;
      } else {
        run = null;
        if (i >= 0) o.played.push(i);
        if (i >= 0 && e.phase === 'complete') {
          o.won.push(i);
          api.audio.play('voice', { note: RAYS.at(i).note });
          room(RAYS.at(i).color, 4, { lasers: { n: 16, form: 'fan', color: RAYS.at(i).color, spread: 80 } });
        }
        if (e.id === 'white') { // the story begins again
          o.played = [];
          o.won = [];
        }
      }
      beams();
    });
    api.on('sling', () => {
      const n = next();
      if (run || n === 5) return;
      own().at = (n + 1) % 5;
      beams(0.4);
    });
    api.on('game:start', () => { first = (first + 1) % 5; run = null; own().at = first; again(); });
    api.on('player', () => { run = null; again(); });
    api.on('ball:end', () => { run = null; crossed.clear(); quiet = 0; });
    api.on('ball:ready', () => {
      // a chapter that goes on with this ball says so on the backglass, no event does
      run = RAYS.find((r) => r.name === api.game.story?.name)?.chapter || (api.game.story ? 'white' : null);
      again();
    });
    api.on('game:over', () => { run = null; again(); });

    let swing = 0;
    let way = '';
    api.onFrame(({ t, dt = 0.016 }) => {
      beams();
      door();
      if (run === 'ruby' && t > swing) { // a searchlight, to and fro
        swing = t + 2.2;
        const side = Math.floor(t / 2.2) % 2 ? 1 : -1;
        api.part('red').on({ angle: home(0) + side * 17 - 8, sec: 2.1 });
      }
      if (run === 'topaz') {
        const goal = api.game.story?.goal || '';
        const to = WAY.find(([say]) => goal.includes(say));
        if (to && goal !== way) api.part('amber').on({ to: to[1], sec: 0.6 });
        way = goal;
      } else way = '';
      if (split.ball && api.part('red').state) {
        const cut = RAYS.some((r) => api.part(r.id).state.cutBy === split.ball);
        split.k = Math.max(0, Math.min(1, split.k + (cut ? 8 : -5) * dt));
        fan.visible = split.k > 0.01;
        const { x, y, z } = split.ball;
        if (cut) fan.rotation.y = Math.atan2(y - split.from[1], x - split.from[0]);
        fan.position.copy(api.pos(x, y, z));
        fan.material.opacity = split.k * 0.75;
        if (!fan.visible) split.ball = null;
      }
      const clear = api.ball.all().filter((b) => b.of === 'glass');
      spots.forEach((s, i) => {
        const b = clear.at(i);
        s.visible = i < clear.length;
        if (s.visible) s.position.copy(api.pos(b.x, b.y, Math.max(0.05, b.z - b.r + 0.05)));
      });
      crossing = Math.max(0, crossing - dt * 0.4);
      silk.opacity = 0.2 + 0.6 * crossing;
      const o = own();
      const all = run === 'white' || api.state.mode !== 'play';
      shafts.forEach((s, i) => {
        const on = api.settings.fans && (i === 0 ? 0.12 : all || o.won.includes(i - 1) ? 0.26 : 0);
        s.opacity += (on * (0.92 + 0.08 * Math.sin(t * 1.7 + i)) - s.opacity) * Math.min(1, dt * 2);
      });
    });
    beams();
  },
};
`,
  },
};
