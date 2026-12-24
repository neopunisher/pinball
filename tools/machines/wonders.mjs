// Showpieces: mechanisms that hang in the air, made with src/core/elements/contraptions.js, for any table to use.
//
//   import { orrery, dragon } from './wonders.mjs';
//   ... contraptions: [orrery({ x: 28, y: 88, z: 34, scale: 0.8 }), dragon({ id: 'wyrm', color: '#7a2130' })]
//
// Each function returns one entry for "contraptions" in table.json. All of them take { id, x, y, z, scale, turnDeg, ... } and
// whatever else a contraption knows, next to their own options, which stand above each. "poses" are what the rules can switch
// between: { "part": "orrery", "pose": "angry", "sec": 6 }.
//
// Where they stand if nothing is said they hide nothing: beside the machine, with x from -45 to -6 on its left or from 62 to 100
// on its right, y about 60 to 80 and z 20 to 30, one on each side, and out of the way of the flights round the backbox and round
// the cabinet. One above the playfield hides from the player what lies behind it. A phone that is held upright shows nothing
// beside the machine: there they are smaller, in front of its loudspeakers ("narrow").

const TAU = Math.PI * 2;
const Q = TAU / 4;
const METAL = {
  brass: { color: '#e2a24a', metalness: 0.94, roughness: 0.3 },
  gold: { color: '#ffc05a', metalness: 0.94, roughness: 0.22 },
  copper: { color: '#d07a45', metalness: 0.94, roughness: 0.3 },
  steel: { color: '#ccd5e0', metalness: 1, roughness: 0.26 },
  dark: { color: '#4a566b', metalness: 1, roughness: 0.34 },
};
const metal = (m) => METAL[m] || { ...METAL.brass, ...(typeof m === 'string' ? { color: m } : m) };
const enamel = (color, more) => ({ color, roughness: 0.28, finish: 'plastic', ...more });
const light = (color, glow = 1.5) => ({ color: '#12100e', roughness: 0.5, emissive: color, glow });
/** Numbers no longer than they need to be, and nothing that is not there. */
const tidy = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** Its place, and the one on a narrow screen, unless the table has a place of its own for it. */
const stand = (own, narrow, { x, y }) => ({ ...own, ...(x === undefined && y === undefined && { narrow }) });
const polar = (r, a, ...z) => [r * Math.cos(a), r * Math.sin(a), ...z];

/**
 * An orrery: three engraved rings, one hung in the other, around a sun with four planets, each driven by its own pair of
 * wheels from one shaft, and at the front a clock's heart: escape wheel, anchor and balance. 24 cm across.
 *   metal, metal2, metal3   what the rings are made of: brass, gold, copper, steel, dark, or a colour
 *   sun: '#ffae3d'          the colour of its light      dial: '#16264a'   the enamel under the wheels
 *   signs                   what is engraved in the innermost ring: names of EMBLEMS (src/render/draw.js)
 * poses: rest, open (the rings lie down into one plane and stand wide), angry (the sun swells and turns red, and all of it runs wild)
 */
export function orrery({ id = 'orrery', metal: m1 = 'brass', metal2 = 'steel', metal3 = 'copper', sun = '#ffae3d', dial = '#16264a', signs = ['star', 'moon', 'sun', 'compass', 'bolt', 'atom', 'flake', 'crown'], ...more } = {}) {
  const [A, B, C] = [m1, metal2, metal3].map(metal);
  const INK = '#2a1a08';
  const ALL = 36; // teeth of each pair together, so that all have the same distance
  const D = 4.2;
  const way = 0.62; // in which direction the driving shaft stands
  const planets = [ // from the outermost in, slow to fast
    { r: 1, orbit: 7.1, teeth: 24, map: { planet: 'bands', colors: ['#d8b27e', '#a86f40', '#f1dfbc'], seed: 3 }, rings: true },
    { r: 0.62, orbit: 5.5, teeth: 20, map: { planet: 'craters', colors: ['#b4502f', '#d98a5e', '#6e2a1a'], seed: 5 } },
    { r: 0.76, orbit: 4.05, teeth: 16, map: { planet: 'seas', colors: ['#1c5fb4', '#4f9a48', '#f4f8fb'], seed: 11 }, moon: true },
    { r: 0.42, orbit: 2.75, teeth: 12, map: { planet: 'craters', colors: ['#a59c90', '#d8d0c2', '#5d564d'], seed: 8 } },
  ];
  const size = (teeth) => (D * teeth) / ALL;
  const low = (k) => -5.05 + 0.46 * k;
  const arm = (k) => -1.85 - 0.3 * k;
  const pivot = (r, axis) => range(2, (i) => ({ shape: 'turned', outline: [[0, 0], [0.34, 0], [0.34, 0.16], [0.56, 0.2], [0.56, 0.42], [0.3, 0.6], [0, 0.62]], round: 0.04, seg: 10, at: axis === 'x' ? [r * (i ? -1 : 1), 0, 0] : [0, r * (i ? -1 : 1), 0], rot: axis === 'x' ? [0, i ? -Q : Q, 0] : [i ? Q : -Q, 0, 0], ...B }));
  const pin = (r, axis, to) => range(2, (i) => ({ shape: 'cyl', size: [0.13, 0.13, to], seg: 6, at: axis === 'x' ? [r * (i ? -1 : 1), 0, 0] : [0, r * (i ? -1 : 1), 0], rot: axis === 'x' ? [0, Q, 0] : [Q, 0, 0], ...B }));
  return tidy({
    id, ...stand({ x: -25, y: 72, z: 26, scale: 1.15 }, { x: -2.5, y: 104, z: 24, scale: 0.5 }, more),
    light: { node: 'sun', color: sun, level: 1, reach: 42 },
    nodes: [
      { id: 'outer', move: [{ spin: 0.11 }], nodes: [
        { id: 'hoop1', rot: [Q, 0, 0], parts: [
          { shape: 'ring', size: [12, 0.95, 0.5], ...A, seg: 48, relief: [{ rule: 45, big: 5, names: ['0', '10', '20', '30', '40', '50', '60', '70', '80'], ink: INK, size: 0.36 }], rim: [{ lines: 2, ink: INK, wide: 0.05 }] },
          ...pivot(11.95, 'x'),
        ] },
        { id: 'middle', much: 1, move: [{ swing: 1.15, sec: 19, axis: 'x' }], nodes: [
          { id: 'hoop2', parts: [
            { shape: 'ring', size: [10.75, 0.85, 0.44], ...B, seg: 48, relief: [{ rule: 60, big: 10, names: ['I', 'II', 'III', 'IV', 'V', 'VI'], ink: '#10233f', size: 0.36 }] },
            ...pin(10.95, 'x', 0.6), ...pivot(10.72, 'y'),
          ] },
          { id: 'inner', move: [{ swing: 1.3, sec: 13, axis: 'y' }], nodes: [
            { id: 'hoop3', move: [{ spin: -0.16 }], parts: [
              { shape: 'ring', size: [9.55, 0.9, 0.4], ...C, seg: 48, relief: [...signs.slice(0, 8).filter((_, i) => i % 2 === 0).map((emblem, i) => ({ emblem, size: 0.27, at: [(i - 1.5) * 3.55, 0], ink: INK })), ...range(4, (i) => ({ disc: 0.09, at: [(i - 1) * 3.55 - 1.78 + 0, 0], ink: INK })), { line: [[-9, 0.3], [9, 0.3]], ink: INK, wide: 0.04 }, { line: [[-9, -0.3], [9, -0.3]], ink: INK, wide: 0.04 }] },
            ] },
            { id: 'bearing', parts: pin(9.75, 'y', 0.6) },
          ] },
        ] },
      ] },
      { id: 'sun', move: [{ spin: 0.25 }, { swell: 0.02, sec: 3.1 }], parts: [
        { shape: 'sphere', size: 1.45, color: '#fff3d0', roughness: 0.6, emissive: sun, glow: 1.5, relief: { planet: 'sun', colors: ['#ffd27a', '#ffb04a', '#fff6d8'], seed: 4 }, lay: 'wrap', seg: 26 },
        { shape: 'gear', size: [2.02, 0.16], teeth: 24, hole: 1.56, ...METAL.gold },
      ] },
      { id: 'plate', parts: [
        { shape: 'cyl', size: [5.5, 5.5, 0.3], at: [0, 0, -5.55], round: 0.08, seg: 44, ...enamel(dial), lay: 'top', relief: [
          { ticks: 60, from: 4.95, to: 5.25, big: 5, ink: '#ffd27a', raised: true }, { circle: 4.6, ink: '#ffd27a', wide: 0.06, raised: true }, { circle: 5.36, ink: '#ffd27a', wide: 0.07, raised: true },
          ...signs.slice(0, 6).map((emblem, i) => ({ emblem, size: 0.34, at: polar(3.95, i * (TAU / 6) + 0.4), ink: '#d9e6ff', raised: true })),
        ] },
        { shape: 'turned', outline: [[0, -1.7], [0.3, -1.5], [0.45, -1], [1.5, -0.5], [4.6, -0.12], [5, 0]], at: [0, 0, -5.7], round: 0, seg: 32, ...A },
        { shape: 'screw', size: 0.2, at: [5.05, 0, -5.4], around: 6, ...B },
        { shape: 'cyl', size: [0.16, 0.16, 4.6], at: [0, 0, -3.1], seg: 8, round: 0, ...B },
        ...[[...polar(D, way), -4.5, 2.2], [-2.35, -4, -4.75, 1.3], [0, -4.25, -4.75, 1.3], [2.5, -4.1, -4.75, 1.3]].map(([x, y, z, h]) => ({ shape: 'cyl', size: [0.17, 0.12, h], at: [x, y, z], seg: 8, round: 0, ...B })),
        ...[[...polar(D, way), -3.32], [-2.35, -4, -4.02], [0, -4.25, -4.02], [2.5, -4.1, -4.02]].map((at) => ({ shape: 'sphere', size: [0.15, 0.15, 0.1], at, seg: 8, ...enamel('#c4102c') })),
      ] },
      { id: 'shaft', at: polar(D, way, 0), move: [{ spin: -0.42 }], parts: planets.map((p, k) => ({ shape: 'gear', size: [size(ALL - p.teeth), 0.26], teeth: ALL - p.teeth, spokes: p.teeth < 24 ? 5 : 0, hole: 0.17, at: [0, 0, low(k)], ...(k % 2 ? A : C) })) },
      ...planets.map((p, k) => ({
        id: `arm${k + 1}`, move: [{ mesh: 'shaft', nth: k }], parts: [
          { shape: 'gear', size: [size(p.teeth), 0.26], teeth: p.teeth, spokes: k < 3 ? 5 : 0, hole: 0.2, at: [0, 0, low(k)], ...(k % 2 ? C : A) },
          { shape: 'cyl', size: [0.25 + 0.09 * k, 0.25 + 0.09 * k, arm(k) - low(k) + 0.16], at: [0, 0, (arm(k) + low(k)) / 2], seg: 10, round: 0, ...(k % 2 ? A : B) },
          { shape: 'plate', size: 0.13, points: [[-1.5, -0.2], [0, -0.42], [p.orbit, -0.15], [p.orbit + 0.24, 0], [p.orbit, 0.15], [0, 0.42], [-1.5, 0.2]], round: 0.04, at: [0, 0, arm(k) - 0.06], ...(k % 2 ? C : A) },
          { shape: 'sphere', size: 0.36, at: [-1.55, 0, arm(k)], seg: 10, ...B },
          { shape: 'cyl', size: [0.06, 0.06, -arm(k)], at: [p.orbit, 0, arm(k) / 2], seg: 6, round: 0, ...B },
          { shape: 'cyl', size: [0.17, 0.1, 0.3], at: [p.orbit, 0, arm(k) + 0.16], seg: 8, round: 0, ...B },
        ],
        nodes: [{ id: `planet${k + 1}`, at: [p.orbit, 0, 0], rot: [0.2, 0.35, 0], move: [{ spin: 0.9 + 0.3 * k }], parts: [
          { shape: 'sphere', size: p.r, roughness: 0.5, relief: p.map, lay: 'wrap' },
          ...(p.rings ? [{ shape: 'ring', size: [1.85, 0.5, 0.05], seg: 28, color: '#e8cf9e', roughness: 0.6, relief: [{ lines: 3, ink: '#8a6238', wide: 0.06 }] }] : []),
        ], nodes: p.moon ? [{ id: 'moon', rot: [0.5, 0, 0], move: [{ spin: 2.1 }], parts: [{ shape: 'sphere', size: 0.2, at: [1.2, 0, 0], color: '#cfcabf', roughness: 0.6 }, { shape: 'cyl', size: [0.025, 0.025, 1.1], at: [0.6, 0, 0], rot: [0, Q, 0], seg: 5, ...B }] }] : undefined }],
      })),
      { id: 'escape', at: [-2.35, -4, -4.3], move: [{ tick: 15, sec: 1 }], parts: [{ shape: 'gear', size: [1.5, 0.18], teeth: 15, rake: 0.2, spokes: 5, hole: 0.17, ...METAL.gold }] },
      { id: 'anchor', at: [0, -4.25, -4.24], rot: [0, 0, -Q - 0.11], move: [{ flip: 0.11, with: 'escape' }], parts: [
        { shape: 'plate', size: 0.2, points: [[-1.42, -1.1], [-1.1, -1.22], [-0.86, -0.72], [-0.26, -0.3], [0.26, -0.3], [0.86, -0.72], [1.1, -1.22], [1.42, -1.1], [1.14, -0.34], [0.36, 0.26], [0.1, 1.15], [0.26, 1.5], [0.12, 1.56], [0, 1.28], [-0.12, 1.56], [-0.26, 1.5], [-0.1, 1.15], [-0.36, 0.26], [-1.14, -0.34]], round: 0.05, ...METAL.steel },
      ] },
      { id: 'balance', at: [2.5, -4.1, -4.2], move: [{ swing: 2.2, sec: 2 }], parts: [
        { shape: 'ring', size: [1.3, 0.2, 0.2], seg: 22, ...METAL.gold },
        { shape: 'box', size: [2.3, 0.16, 0.12], round: 0.03, ...METAL.gold }, { shape: 'cyl', size: [0.2, 0.14, 0.3], seg: 8, ...METAL.steel },
        { shape: 'cyl', size: [0.1, 0.1, 0.16], at: [1.36, 0, 0], rot: [0, Q, 0], seg: 5, round: 0, around: 8, ...METAL.steel },
        { shape: 'horn', size: 0.03, points: range(34, (i) => polar(0.2 + i * 0.022, i * 0.72, 0.2)), seg: 3, steps: 66, ...METAL.dark },
      ] },
    ],
    poses: {
      open: { sec: 1.6, bounce: 0.5, stagger: 0.1, nodes: { hoop1: { rot: [0, 0, 0], scale: 1.18 }, middle: { much: 0 }, inner: { much: 0 }, outer: { much: 1 } } },
      angry: { sec: 0.7, speed: 3.2, glow: 1.25, nodes: { sun: { scale: 1.28, tint: '#ff5a3c', glow: 1.5 }, hoop3: { speed: 2 } } },
    },
    ...more,
  });
}

/**
 * A cube of four dimensions, made of tubes full of light. What is near in the fourth dimension is large and has one colour,
 * what is far is small and has the other, and as it turns the small cube comes out through the large one. 9 cm across.
 *   size: 4.4   colors: ['#ffb14a', '#3fd8ff'], near and far   turns: [0.5, 0.31, 0.19] how fast it turns in the fourth dimension, each way
 * poses: rest, open (it unfolds into the eight cubes that are its sides), angry
 */
export function tesseract({ id = 'tesseract', size = 4.4, rod = 0.17, colors = ['#ffb14a', '#3fd8ff'], turns, metal: m = 'steel', ...more } = {}) {
  const M = metal(m);
  return tidy({
    id, ...stand({ x: -23, y: 70, z: 26 }, { x: -2.5, y: 104, z: 24, scale: 0.55 }, more),
    light: { node: 'cube', color: colors[1], level: 0.8, reach: 40 },
    nodes: [
      { id: 'cube', move: [{ spin: 0.13 }], cube: { size, rod, colors, turns, metal: M.color } },
      { id: 'cradle', move: [{ spin: -0.09 }], nodes: [
        { id: 'ring', move: [{ swing: 0.35, sec: 11, axis: 'x' }], parts: [
          { shape: 'ring', size: [size * 2.1, 0.7, 0.4], seg: 64, ...METAL.dark, relief: [{ rule: 48, big: 6, names: ['X', 'Y', 'Z', 'W'], ink: '#aef0ff', size: 0.34, raised: true }], rim: [{ lines: 1, ink: '#aef0ff', wide: 0.08, raised: true }] },
          { shape: 'screw', size: 0.17, at: [size * 2.1 - 0.35, 0, 0.2], around: 8, ...M },
        ] },
      ] },
      { id: 'horn', around: 4, nodes: [{ id: 'point', at: [size * 2.1 + 0.7, 0, 0], move: [{ slide: [0.5, 0, 0], sec: 5, lag: 0.25 }], parts: [
        { shape: 'turned', outline: [[0, 0], [0.5, 0.06], [0.42, 0.5], [0.16, 1.5], [0, 1.6]], rot: [0, -Q, 0], round: 0.03, seg: 10, ...M },
        { shape: 'sphere', size: 0.2, at: [-1.72, 0, 0], seg: 8, ...light(colors[1], 2.2) },
      ] }] },
    ],
    poses: {
      open: { sec: 3.2, bounce: 0.2, wind: 0.02, nodes: { cube: { open: 1, much: 0.4 }, ring: { scale: 1.25 }, point: { at: [size * 2.1 + 3.4, 0, 0] } } },
      angry: { speed: 3.5, glow: 1.5, nodes: { cube: { scale: 1.15 } } },
    },
    ...more,
  });
}

/**
 * Several hundred tiles that fly as one: they stream along a band with half a twist, or form a ball, two wheels, a cloth of
 * water, a cube, a double helix, an arrow that points at a part, any of the EMBLEMS, or words: a display in the air.
 *   n: 340   size: 0.9 (cm, of a tile)   wide, high: 36, 20 (cm that a text or picture may take)   colors: of the letters, of what goes round them
 *   form: 'band'   what it does when it has nothing to say: band, ring, sphere, helix, wave, cube, or an emblem
 * { "part": "swarm", "text": "JACKPOT" }   "{score}" and "{ball}" in a text are the player's; "text": "" ends it
 * { "part": "swarm", "form": "arrow", "to": "ramp" }   { "part": "swarm", "form": "heart" }
 */
export const swarm = ({ id = 'swarm', n, size, wide, high, form, colors, metal: m = '#39465c', back, ...more } = {}) => tidy({
  id, ...stand({ x: -26, y: 80, z: 30 }, { x: 28, y: 85, z: 22, scale: 0.8 }, more),
  swarm: { n, size, wide, high, form, colors, metal: m, back },
  poses: { sphere: { form: 'sphere' }, ring: { form: 'ring' }, helix: { form: 'helix' }, wave: { form: 'wave' }, cube: { form: 'cube' }, angry: { form: 'ring', speed: 2.6, glow: 1.3 } },
  ...more,
});

/**
 * Paths for a ramp with "float": true (src/render/parts/flights.js draws it) that keep clear of the machine:
 *   flight('backbox')     up through the glass, once behind the backbox, and down on the other side
 *   flight('cabinet')     the same, and then all the way round the machine, past the player
 *   flight('corkscrew')   up through the glass in a spiral around the middle of the table, and down again
 * from: [10, 46], to: [42, 46]   where the ball takes off, going up the table, and where it lands. On the right half all of it is mirrored.
 *   ramps: [{ id: 'comet', float: true, speed: 170, path: flight('backbox'), entry: { x: 10, y: 46, r: 2.6 }, exit: { maxSpeed: 60 } }]
 */
export function flight(round, { from = [10, 46], to = [42, 46] } = {}) {
  const left = from[0] < 28;
  const [[x0, y0], [x1, y1]] = left ? [from, to] : [from, to].map(([x, y]) => [56 - x, y]);
  const path = [[x0, y0, 0], [x0, y0 + 13, 4]];
  if (round === 'corkscrew') {
    path.push(...range(11, (i) => { // narrower and narrower, so that it does not meet itself the second time round
      const [a, r] = [Math.PI - 0.3 * Math.PI * i, 18 - 1.15 * i];
      return [28 + r * Math.cos(a), y0 + 28 + 0.95 * r * Math.sin(a), 8 + 22 * Math.sin((Math.PI * (i + 0.5)) / 11)];
    }));
  } else {
    path.push([lerp(x0, -13, 0.4), y0 + 31, 13], [-11, Math.max(y0 + 50, 98), 23], [-17, 124.5, 28], [1, 140.5, 31], [28, 144, 32], [55, 140.5, 31], [73, 124.5, 28]);
    if (round === 'cabinet') path.push([73, 94, 21], [72, 62, 14], [72, 30, 9], [67, 0, 6], [47, -15, 5], [21, -16, 6], [-3, -10, 9], [-9.5, 9, 13], [-4, 27, 17]);
    else path.push([67, Math.max(y1 + 50, 98), 23], [lerp(x1, 69, 0.4), y1 + 31, 13]);
  }
  path.push(round === 'cabinet' ? [lerp(-4, x1, 0.55), y1 - 2, 13] : [x1, y1 + 13, 4], [x1, y1, 0.5]);
  return tidy(left ? path : path.map(([x, y, z]) => [56 - x, y, z]));
}
const lerp = (a, b, t) => a + (b - a) * t;

/** A closed way round, `wide` and `long` cm across, that rises and falls by `high` as it goes: for the path of a dragon, or a ramp. */
export const loop = (wide, long, high = 4, points = 10, waves = 2) => range(points, (i) => { const a = (i * TAU) / points; return [(wide / 2) * Math.cos(a), (long / 2) * Math.sin(a), high * Math.sin(waves * a + 0.6)]; });

/**
 * A dragon of 30 links that swims through the air on its own path, with lamps that run along its flanks. It bends its neck to
 * the ball, blinks, spreads its ruff, opens its jaws and breathes fire. 55 cm long at scale 1.
 *   color: '#2aa583', fade: '#0d4a45'   its scales, and their shaded side      trim: 'gold'   its crest, horns' feet and claws
 *   glow: '#ff8a2a'   the light inside it      eyes: '#ffc23a'      long: 30   links
 *   fire: { r: 0.5, tall: 13.5, kind: 'jet', embers: 14 }   what it breathes, as in src/render/flames.js, false: nothing. If you give
 *     it another glow, its fire has that colour too
 *   path: loop(24, 56, 5)   the way it swims, [[x, y, z], ...] around x, y, z of the contraption, closed      speed: 15 (cm/s)
 *   hunt   the path of its pose "hunt", of as many points
 * poses: rest, open (jaws and ruff), angry (the same, red-eyed and fast, and it breathes fire), hunt
 */
export function dragon({ id = 'dragon', color = '#2aa583', fade = '#0d4a45', trim = 'gold', glow: inside, eyes = '#ffc23a', long = 30, path = loop(24, 56, 5), speed = 15, hunt, fire = {}, ...more } = {}) {
  const glow = inside || '#ff8a2a';
  const G = metal(trim);
  const SCALE = enamel(color, { fade });
  const SEAM = '#06231f';
  const BONE = { color: '#f3e8cf', fade: '#b99a63', roughness: 0.38, finish: 'plastic' };
  const upright = [Q, Q, 0]; // a plate drawn as [back, up] stands along the body
  const only = (from, to) => range(to - from + 1, (i) => from + i);
  const flank = 0.95; // where the lamps sit
  const whisker = (id_, s) => ({
    id: id_, links: 11, at: [0.55 * s, -4.55, -0.05], step: [0, -0.64, 0], rot: [0.06, 0, 0.36 * s], shrink: 0.955, move: [{ swing: 0.085, sec: 2.3, lag: -0.085, axis: 'z', phase: s > 0 ? 0 : 0.4 }, { swing: 0.065, sec: 3.1, lag: -0.07, axis: 'x' }],
    parts: [{ shape: 'horn', size: [0.11, 0.1], points: [[0, 0, 0], [0, -0.64, 0]], seg: 5, ...G }],
  });
  const open = { jaw: { rot: [0.62, 0, 0], sec: 0.45, bounce: 0.6 }, blade: { rot: [0, 0.3, 0], sec: 0.6 }, throat: { glow: 2.6 } };
  return tidy({
    id, ...stand({ x: -29, y: 60, z: 30, scale: 1.3 }, { x: 28, y: 97, z: 32, scale: 0.75, turnDeg: 90 }, more),
    light: { node: 'throat', color: glow, level: 0.7, reach: 34 },
    nodes: [{
      id: 'body', chain: long, gap: 1.86, path, speed, wave: [0.9, 13, 2.7], reach: 4.5, neck: 8, bank: 1,
      thick: [0.95, 0.98, 1.06, 1.12, 1.1, 1.02, 0.92, 0.8, 0.66, 0.5, 0.34],
      move: [{ pulse: 0.75, sec: 1.9, lag: -0.075 }],
      parts: [
        { shape: 'turned', outline: [[1.43, -0.8], [1.5, -0.4], [1.42, 0.2], [0.95, 0.82]], round: 0, seg: 15, rot: [Q, 0, 0], ...SCALE, color: fade, fade: color, lay: 'wrap', relief: [{ scales: 0.62, ink: SEAM }] },
        { shape: 'turned', outline: [[0.98, -1.1], [1.38, -1.1], [1.45, -0.78]], round: 0, seg: 15, rot: [Q, 0, 0], ...G },
        { shape: 'turned', outline: [[0.92, -1.5], [0.92, 1]], round: 0, seg: 8, rot: [Q, 0, 0], ...light(glow, 1.3) },
        { shape: 'box', size: [1.5, 1.7, 0.36], at: [0, 0.1, -1.2], round: 0.13, ...G },
        { shape: 'sphere', size: 0.17, at: [1.46, 0.34, 0.12], seg: 6, mirror: true, ...light(glow, 2.6) },
      ],
      nodes: [
        { id: 'crest', only: only(1, long - 4), move: [{ swing: 0.1, sec: 2.7, axis: 'y' }], parts: [{ shape: 'plate', size: 0.16, points: [[-0.6, 1.25], [0.95, 1.12], [1.95, 2.75], [0.7, 2.2]], round: 0.05, sharp: true, rot: upright, at: [-0.08, 0, 0], ...G, relief: [[-0.1, 1.3, 0.95, 2.3], [0.3, 1.25, 1.35, 2.45], [0.7, 1.2, 1.7, 2.6]].map(([a, b, c, d]) => ({ line: [[a, b], [c, d]], ink: '#6b3f0c', wide: 0.07 })) }] },
        { id: 'leg', only: [6, 17], at: [0, 0, -0.5], move: [{ swing: 0.22, sec: 2.4, axis: 'x' }], parts: [
          { shape: 'sphere', size: [0.6, 0.85, 0.75], at: [1.3, 0, 0], seg: 9, mirror: true, ...SCALE },
          { shape: 'horn', size: [0.42, 0.34, 0.24, 0.2], points: [[1.45, 0.1, -0.2], [2.0, 0.95, -0.9], [1.95, 0.35, -1.8]], seg: 7, mirror: true, ...SCALE },
          ...[-0.45, 0, 0.45].map((x) => ({ shape: 'horn', size: [0.17, 0.14, 0.03], points: [[1.95, 0.35, -1.8], [1.95 + x, -0.35, -1.95], [1.95 + x * 1.5, -0.85, -2.45]], seg: 5, steps: 3, mirror: true, ...G })),
        ] },
        { id: 'tail', only: [long - 1], at: [0, 0.8, 0], scale: 2.5, move: [{ swing: 0.25, sec: 1.7, axis: 'z' }], parts: [0, Q].map((lean) => ({ shape: 'plate', size: 0.14, points: [[-0.2, -0.32], [1.2, -0.95], [3.2, -1.7], [2.5, -0.5], [4.3, 0], [2.5, 0.5], [3.2, 1.7], [1.2, 0.95], [-0.2, 0.32]], round: 0.04, sharp: true, rot: lean ? [0, 0, Q] : upright, at: lean ? [0, 0, -0.07] : [-0.07, 0, 0], ...G, color: lean ? G.color : color, metalness: lean ? 1 : 0.4 })) },
        { id: 'head', only: [0], at: [0, -1.1, 0.25], move: [{ look: 'ball', most: 0.8, sec: 0.55 }, { swing: 0.05, sec: 3.7, axis: 'z' }], parts: [
          { shape: 'sphere', size: [1.5, 1.95, 1.2], at: [0, -0.9, 0.35], seg: 18, ...SCALE, lay: 'top', relief: { scales: 0.5, ink: '#5f8f83' } },
          { shape: 'horn', size: [1.22, 1.05, 0.88, 0.76, 0.2], points: [[0, -1.2, 0.3], [0, -2.4, 0.2], [0, -3.6, 0.02], [0, -4.5, 0], [0, -4.95, 0.04]], flat: 0.56, seg: 14, ...SCALE, fade: undefined, lay: 'wrap', relief: { scales: 0.42, ink: '#176d60' } },
          { shape: 'sphere', size: [0.75, 0.56, 0.5], at: [0, -4.62, 0.08], seg: 12, ...SCALE },
          { shape: 'sphere', size: [0.13, 0.12, 0.15], at: [0.36, -5, 0.32], seg: 6, mirror: true, color: '#140806', roughness: 0.6 },
          { shape: 'horn', size: 0.1, points: [[1.34, -0.7, -0.25], [1.12, -2.3, -0.26], [0.86, -3.8, -0.36], [0.5, -4.85, -0.3], [0, -5.08, -0.28]], seg: 5, mirror: true, ...G },
          { shape: 'horn', size: [0.08, 0.33, 0.26, 0.05], points: [[0.4, -2.35, 0.86], [0.78, -1.75, 1.16], [1.24, -0.95, 1.36], [1.95, 0.25, 1.95]], seg: 7, mirror: true, ...G },
          { shape: 'horn', size: [0.4, 0.33, 0.24, 0.05], points: [[0.72, -0.3, 1.1], [1.12, 0.95, 2.05], [1.4, 2.5, 2.5], [1.2, 4, 3.45]], seg: 9, mirror: true, ...BONE },
          { shape: 'horn', size: [0.22, 0.15, 0.03], points: [[1.3, 1.8, 2.32], [1.8, 2.3, 3.1], [1.85, 3.1, 3.9]], seg: 7, mirror: true, ...BONE },
          { shape: 'sphere', size: 0.47, at: [0.9, -1.78, 0.68], seg: 10, mirror: true, ...light(eyes, 2.4) },
          { shape: 'sphere', size: [0.09, 0.14, 0.32], at: [1.15, -2.09, 0.79], seg: 6, mirror: true, color: '#0a0502', roughness: 0.3 },
          ...[[0.94, -2.3, 0.46], [0.84, -2.95, 0.5], [0.76, -3.55, 0.5], [0.44, -4.62, 0.9]].map(([x, y, h]) => ({ shape: 'cone', size: [0.13, h], at: [x, y, -0.36 - h / 2], rot: [Math.PI, 0, 0], round: 0, seg: 5, mirror: true, ...BONE })),
        ], nodes: [
          { id: 'jaw', at: [0, -0.5, -0.35], rot: [0.05, 0, 0], move: [{ swing: 0.035, sec: 3.4, axis: 'x' }], parts: [
            { shape: 'horn', size: [1.02, 0.92, 0.74, 0.62, 0.42], points: [[0, 0, -0.3], [0, -1.4, -0.5], [0, -2.8, -0.58], [0, -3.7, -0.52], [0, -4.1, -0.44]], flat: 0.42, seg: 12, ...SCALE, color: fade, fade: color },
            { shape: 'horn', size: [0.44, 0.42, 0.32, 0.06], points: [[0, -0.6, -0.12], [0, -1.8, -0.1], [0, -2.9, 0], [0, -3.7, 0.2]], flat: 0.32, seg: 8, color: '#d2293f', roughness: 0.3 },
            ...[[0.7, -2.2, 0.36], [0.62, -2.9, 0.38], [0.36, -3.85, 0.6]].map(([x, y, h]) => ({ shape: 'cone', size: [0.12, h], at: [x, y, -0.3 + h / 2], round: 0, seg: 5, mirror: true, ...BONE })),
            { shape: 'cyl', size: [0.46, 0.4, 0.26], at: [1.16, 0, -0.1], rot: [0, Q, 0], seg: 12, mirror: true, ...G },
            ...[-0.3, 0, 0.3].map((x, i) => ({ shape: 'horn', size: [0.15, 0.1, 0.02], points: [[x, -3.4, -0.7], [x * 1.4, -3.3, -1.5], [x * 1.8, -2.7 - 0.3 * (i % 2), -2.3]], seg: 5, steps: 3, ...G })),
          ] },
          { id: 'lids', at: [0, -1.78, 0.68], move: [{ blink: 1.45, sec: 4.5, axis: 'x' }], parts: [{ shape: 'turned', outline: [[0.54, -0.05], [0.5, 0.21], [0.33, 0.42], [0, 0.55]], round: 0, seg: 10, rot: [-0.62, 0, 0], at: [0.9, 0, 0], mirror: true, ...SCALE, color: fade }] },
          { id: 'ruff', at: [0, 0.35, 0.1], rot: [Q, 0, 0], nodes: [{ id: 'mount', around: 9, phase: 0.25, nodes: [{ id: 'blade', at: [1.25, 0, 0], rot: [0, 1.12, 0], move: [{ swing: 0.05, sec: 2.9, lag: 0.31, axis: 'y' }], parts: [
            { shape: 'plate', size: 0.1, points: [[-0.1, -0.42], [1.1, -0.62], [2.9, 0], [1.1, 0.62], [-0.1, 0.42]], round: 0.03, sharp: true, at: [0, 0, -0.05], color, roughness: 0.28, finish: 'plastic', relief: [[0.14, 0.2, 2.2], [0.28, 0.42, 1.5]].flatMap(([a, b, x]) => [1, -1].map((s) => ({ line: [[0, a * s], [x, b * s]], ink: fade, wide: 0.06, raised: true }))) },
            { shape: 'horn', size: [0.13, 0.1, 0.03], points: [[-0.1, 0, 0.06], [1.6, 0, 0.1], [3.15, 0, 0]], seg: 5, steps: 3, ...G },
          ] }] }] },
          { id: 'throat', at: [0, -1.3, -0.12], parts: [{ shape: 'sphere', size: [0.8, 1.2, 0.22], seg: 10, ...light(glow, 1.1) }] },
          { id: 'flame', at: [0, -1.6, -0.6], rot: [Q + 0.32, 0, 0], open: 0, flame: fire ? { r: 0.5, tall: 13.5, kind: 'jet', color: inside, embers: 14, ...fire } : undefined },
          whisker('whiskerR', 1), whisker('whiskerL', -1),
        ] },
      ],
    }],
    poses: {
      open: { sec: 0.7, nodes: open },
      angry: { sec: 0.6, speed: 1.7, glow: 1.3, nodes: { ...open, head: { tint: '#ff7a5a' }, flame: { open: 1, wait: 0.35, sec: 0.5, wind: 0 }, throat: { glow: 4 } } },
      hunt: { sec: 2.4, speed: 1.25, nodes: { ...open, body: { path: hunt || path.map(([x, y, z]) => [x * 1.3 + 39, y * 0.65 + 18.5, z * 0.5 + 4.5]) } } },
    },
    ...more,
  });
}

/**
 * A hand of enamel and steel that floats palm up on its own light. With "carries" (the id of a ramp with "float": true) it
 * waits at the ramp's entrance, closes round the ball, takes it along the whole way and lets go. 12 cm long.
 *   color: '#e8edf3'   its shells      trim: 'gold'      glow: '#4fd8ff'
 * poses: rest, grip, point ({ "part": "hand", "pose": "point", "to": "ramp", "sec": 6 }: at that part), fist, stop (the palm to the
 * player), come (it beckons)
 */
export function hand({ id = 'hand', color = '#e8edf3', trim = 'gold', glow = '#4fd8ff', carries, ...more } = {}) {
  const G = metal(trim);
  const SHELL = enamel(color, { fade: '#9aa6b8' });
  const D = METAL.dark;
  const joint = (r, w) => ({ shape: 'cyl', size: [r, r, w], rot: [0, Q, 0], seg: 12, round: 0.05, ...D });
  const cap = (r, w) => ({ shape: 'cyl', size: [r * 0.6, r * 0.5, 0.1], at: [w / 2 + 0.04, 0, 0], rot: [0, Q, 0], seg: 8, round: 0, mirror: true, ...G });
  const bone = (l, r, tip) => [
    { shape: 'cyl', size: [r * 0.5, r * 0.5, l], at: [0, l / 2, 0], rot: [-Q, 0, 0], seg: 7, round: 0, ...METAL.steel },
    tip
      ? { shape: 'turned', outline: [[r * 0.7, 0.3], [r, 0.42], [r * 0.98, l * 0.62], [r * 0.72, l * 0.9], [r * 0.3, l * 1.03], [0, l * 1.06]], round: 0.05, seg: 12, rot: [-Q, 0, 0], ...SHELL }
      : { shape: 'turned', outline: [[r * 0.72, 0.32], [r * 1.02, 0.46], [r * 1.08, l * 0.5], [r * 0.94, l - 0.48], [r * 0.66, l - 0.36]], round: 0.05, seg: 12, rot: [-Q, 0, 0], ...SHELL },
    ...(tip ? [{ shape: 'sphere', size: [r * 0.62, l * 0.3, r * 0.4], at: [0, l * 0.62, r * 0.72], seg: 8, ...light(glow, 1.4) }] : []),
  ];
  const limb = (name, at, turn_, lengths, r, k) => {
    const wave = (a) => [{ swing: 0.42 * a, sec: 1.5, phase: -0.1 * k, axis: 'x' }];
    const [a, b, c] = lengths;
    return { id: `${name}1`, at, rot: [0.34, 0, turn_], much: 0.1, move: wave(1), parts: [joint(r * 1.1, r * 2.3), cap(r * 1.1, r * 2.3), ...bone(a, r)], nodes: [
      { id: `${name}2`, at: [0, a, 0], rot: [0.42, 0, 0], much: 0.1, move: wave(1.3), parts: [joint(r, r * 2.1), cap(r, r * 2.1), ...bone(b, r * 0.93, !c)], nodes: c ? [
        { id: `${name}3`, at: [0, b, 0], rot: [0.3, 0, 0], much: 0.1, move: wave(0.8), parts: [joint(r * 0.9, r * 1.9), ...bone(c, r * 0.86, true)] },
      ] : undefined },
    ] };
  };
  const FINGERS = ['index', 'middle', 'ring', 'little'];
  const spread = [-0.1, -0.03, 0.04, 0.13];
  const curl = (list, thumb, much) => ({
    ...Object.fromEntries(FINGERS.flatMap((f, i) => { const [a, b, c] = list[i] || list[0]; return [[`${f}1`, { rot: [a, 0, spread[i]], much }], [`${f}2`, { rot: [b, 0, 0], much }], [`${f}3`, { rot: [c, 0, 0], much }]]; })),
    thumb1: { rot: [thumb[0], 0, thumb[1]], much }, thumb2: { rot: [thumb[2], 0, 0], much },
  });
  const FIST = [1.45, 1.6, 1.15];
  return tidy({
    id, ...stand({ x: 82, y: 62, z: 20 }, { x: 61, y: 104, z: 24, scale: 0.75 }, more),
    carries, grip: carries ? 'grip' : undefined,
    light: { node: 'cuff', color: glow, level: 0.6, reach: 30 },
    nodes: [{
      id: 'cuff', move: [{ look: 'none', back: true, most: 3, sec: 0.7 }, ...(carries ? [{ hold: [0, 2.5, 1.55], turn: 0.3 }] : []), { bob: 0.35, sec: 4.1 }],
      parts: [
        { shape: 'turned', outline: [[0.9, -3.7], [1.15, -3.5], [1.35, -2.7], [1.8, -1.7], [1.92, -0.7], [1.72, -0.1], [1.3, 0.02]], round: 0.1, seg: 22, rot: [-Q, 0, 0], ...SHELL, lay: 'wrap', relief: [{ line: [[-7, 0.6], [7, 0.6]], ink: '#2b3546' }, { line: [[-7, -0.5], [7, -0.5]], ink: '#2b3546' }, { emblem: 'star', size: 0.42, at: [0, 0.05], ink: G.color }] },
        { shape: 'ring', size: [2.12, 0.4, 0.62], at: [0, -1.05, 0], rot: [-Q, 0, 0], seg: 32, ...G, rim: [{ rule: 12, big: 3, ink: '#2a1a08' }] },
        { shape: 'turned', outline: [[1.24, -0.15], [1.34, 0.05], [1.02, 0.2], [1.3, 0.42], [0.98, 0.6], [1.24, 0.82], [0.94, 1.0], [1.15, 1.2]], round: 0, seg: 16, rot: [-Q, 0, 0], color: '#20262f', roughness: 0.6, finish: 'plastic' },
        { shape: 'ring', size: [1.3, 0.3, 0.3], at: [0, -3.72, 0], rot: [-Q, 0, 0], seg: 22, ...G },
        ...[[0.95, 0.35, 2.4], [0.72, 0.9, 1.5], [0.46, 1.5, 0.9]].map(([r, y, g]) => ({ shape: 'cyl', size: [r, r * 0.8, 0.22], at: [0, -3.6 - y, 0], rot: [Q, 0, 0], seg: 18, ...light(glow, g) })),
      ],
      nodes: [{
        id: 'palm', at: [0, 2.35, 0], move: [{ swing: 0.05, sec: 5.3, axis: 'z' }], parts: [
          { shape: 'plate', size: 1.1, points: [[-1.35, -1.7], [1.35, -1.7], [2.15, -0.5], [2.2, 1.55], [-2.2, 1.55], [-2.1, -0.2]], round: 0.36, fine: true, at: [0, 0, -1.1], ...SHELL },
          { shape: 'cyl', size: [1.56, 1.5, 0.16], at: [0, 0.15, 0.03], seg: 28, ...D, lay: 'top', relief: [{ ticks: 36, from: 1.2, to: 1.42, big: 9, ink: '#c4f2ff', raised: true }, { circle: 1.1, ink: '#c4f2ff', raised: true }, { emblem: 'compass', size: 0.78, ink: G.color, raised: true }] },
          { shape: 'ring', size: [1.78, 0.2, 0.2], at: [0, 0.15, 0.04], seg: 32, ...light(glow, 1.7) },
          { shape: 'sphere', size: [0.78, 1.2, 0.5], at: [1.42, -0.75, -0.15], seg: 12, ...SHELL },
          { shape: 'cyl', size: [0.5, 0.5, 4.2], at: [0, 1.6, -0.5], rot: [0, Q, 0], seg: 12, ...D },
          { shape: 'box', size: [3.3, 2.5, 0.3], at: [0, -0.1, -1.2], round: 0.1, ...D },
          ...[[1.75, 1.15], [1.0, -1.35]].map(([x, y]) => ({ shape: 'screw', size: 0.17, at: [x, y, 0], mirror: true, ...METAL.steel })),
        ],
        nodes: [
          ...FINGERS.map((f, i) => limb(f, [[1.62, 0.55, -0.53, -1.6][i], 1.62, -0.5], spread[i], [[1.85, 1.35, 1.1], [2.05, 1.5, 1.2], [1.9, 1.4, 1.12], [1.5, 1.1, 0.95]][i], [0.47, 0.48, 0.47, 0.42][i], i)),
          limb('thumb', [2.0, -0.75, -0.45], -0.95, [1.75, 1.5], 0.5, 4),
        ],
      }],
    }],
    poses: {
      grip: { sec: 0.32, bounce: 0.5, nodes: { ...curl([[0.72, 0.95, 0.7]], [0.75, -0.7, 0.7], 0), palm: { much: 0 } } },
      point: { sec: 0.6, nodes: { cuff: { rot: [0.25, 0, 0] }, ...curl([[0.02, 0.04, 0.04], FIST, FIST, FIST], [0.8, -0.2, 1.1], 0) } },
      fist: { sec: 0.35, bounce: 0.6, nodes: curl([FIST], [0.9, -0.2, 1.1], 0) },
      stop: { sec: 0.7, nodes: { cuff: { rot: [Q * 0.8, 0, 0] }, ...curl([[-0.08, 0.02, 0.02]], [0.1, -1.05, 0.05], 0.05) } },
      come: { sec: 0.6, nodes: curl([[0.75, 0.7, 0.5]], [0.3, -0.95, 0.3], 1) },
    },
    ...more,
  });
}

/**
 * An eye of ivory and brass in a ring with a scale, with lids, an iris of ten blades, and cables that trail behind it. It
 * follows the ball, or stares at a part: { "part": "watcher", "to": "ramp", "sec": 6 }. 12 cm across. It is made for the right side
 * of the machine; on the left turn it the other way: turnDeg 20.
 *   color: '#f1ead8'   the ball of it      lids: '#8e2f3c'      trim: 'brass'      glow: '#59e0ff'   the light behind its pupil
 * poses: rest, open (wide awake), angry (narrow and red), sleep
 */
export function watcher({ id = 'watcher', color = '#f1ead8', lids = '#8e2f3c', trim = 'brass', glow = '#59e0ff', ...more } = {}) {
  const G = metal(trim);
  const LID = enamel(lids, { fade: '#4a1520' });
  const dome = (r, to, n) => range(n, (i) => [i, i + 1].map((k, j) => { const a = to * (1 - k / n); return [(r - 0.1 * j) * Math.sin(a), (r - 0.1 * j) * Math.cos(a)]; })).flat(); // the cap of a ball, from its rim to its top: n plates that lie on each other
  const lid = (id_, s, rest) => ({ id: id_, rot: [rest, 0, 0], move: [{ blink: s * 0.95, sec: 5, axis: 'x' }], parts: [
    { shape: 'turned', outline: dome(3.76, 1.42, 5), round: 0, seg: 26, rot: s > 0 ? [0, 0, 0] : [Math.PI, 0, 0], ...LID },
    { shape: 'ring', size: [3.82, 0.24, 0.26], at: [0, 0, s * 0.55], seg: 40, ...G },
  ] });
  return tidy({
    id, ...stand({ x: 85, y: 78, z: 26, turnDeg: -20 }, { x: 60, y: 104, z: 24, scale: 0.75 }, more),
    light: { node: 'gaze', color: glow, level: 0.7, reach: 36 },
    nodes: [
      { id: 'hoop', rot: [Q, 0, 0], move: [{ spin: 0.09 }], parts: [
        { shape: 'ring', size: [5.7, 0.9, 0.5], seg: 52, ...G, relief: [{ rule: 36, big: 12, names: ['0', '30', '60'], ink: '#2a1a08', size: 0.34 }], rim: [{ lines: 1, ink: '#2a1a08' }] },
        { shape: 'turned', outline: [[0, 0], [0.42, 0.05], [0.36, 0.5], [0.14, 1.35], [0, 1.4]], round: 0.03, at: [5.6, 0, 0], rot: [0, Q, 0], seg: 9, around: 4, ...G },
        { shape: 'screw', size: 0.18, at: [5.25, 0, 0.24], around: 8, ...METAL.steel },
      ] },
      { id: 'head', rot: [-0.6, 0, 0], nodes: [ // it looks up to the player
        { id: 'axle', parts: [{ shape: 'cyl', size: [0.3, 0.3, 1.3], at: [4.35, 0, 0], rot: [0, Q, 0], seg: 10, mirror: true, ...METAL.steel }, { shape: 'cyl', size: [0.75, 0.6, 0.34], at: [3.95, 0, 0], rot: [0, Q, 0], seg: 18, mirror: true, ...G }] },
        { id: 'eyeball', move: [{ look: 'ball', most: 0.72, sec: 0.4, snap: true }], parts: [
          { shape: 'turned', outline: [[0, -3.4], [1.7, -2.94], [2.9, -1.78], [3.4, 0], [3.12, 1.35], [2.6, 2.2], [2.2, 2.6]], round: 0.5, seg: 30, rot: [Q, 0, 0], ...enamel(color, { fade: '#b8a888' }), lay: 'wrap', relief: [{ line: [[-11, 0.55], [11, 0.55]], ink: '#8a6a3a', wide: 0.05 }, { line: [[-11, 1.95], [11, 1.95]], ink: '#8a6a3a', wide: 0.05 }, ...range(12, (i) => ({ disc: 0.09, at: [(i - 5.5) * 1.78, 1.65], ink: '#8a6a3a' }))] },
          { shape: 'ring', size: [2.42, 0.42, 0.34], at: [0, -2.62, 0], rot: [Q, 0, 0], seg: 36, ...G, relief: [{ rule: 15, big: 5, ink: '#2a1a08' }] },
          { shape: 'cyl', size: [2.05, 2.05, 0.2], at: [0, -1.4, 0], rot: [Q, 0, 0], seg: 24, color: '#0a0d14', roughness: 0.5 },
          { shape: 'turned', outline: [[2.02, 0], [1.75, 0.42], [1.2, 0.76], [0.6, 0.93], [0, 0.98]], round: 0.3, at: [0, -2.62, 0], rot: [Q, 0, 0], seg: 24, color: '#dff4ff', roughness: 0.05, opacity: 0.12 },
        ], nodes: [
          { id: 'pupil', at: [0, -1.75, 0], move: [{ pulse: 0.12, sec: 2.6 }], parts: [{ shape: 'sphere', size: [1.3, 1.3, 0.4], rot: [Q, 0, 0], seg: 22, ...light(glow, 1.9), lay: 'top', relief: [{ ticks: 44, from: 0.6, to: 1.2, big: 4, wide: 0.045, ink: '#5b8794' }, { circle: 1.26, wide: 0.1, ink: '#5b8794' }, { circle: 0.62, wide: 0.07, ink: '#33525c' }, { disc: 0.5, ink: '#03070a' }] }, { shape: 'ring', size: [1.75, 0.18, 0.16], rot: [Q, 0, 0], seg: 28, ...light(glow, 0.9) }] },
          { id: 'gaze', at: [0, -5, 0] },
          { id: 'iris', at: [0, -2.4, 0], rot: [Q, 0, 0], nodes: [{ id: 'mount', around: 10, nodes: [{ id: 'blade', at: [2, 0, 0], rot: [0.09, 0, 0.44], move: [{ swing: 0.05, sec: 2.6, lag: 0 }], parts: [
            { shape: 'plate', size: 0.06, points: [[0.12, -0.2], [-0.3, -0.75], [-0.95, -1.3], [-1.75, -1.6], [-2.0, -1.45], [-1.45, -0.95], [-0.95, -0.35], [-0.5, 0.1], [0.1, 0.2]], round: 0.02, sharp: true, ...METAL.dark, color: '#7d8da8' },
            { shape: 'screw', size: 0.09, at: [-0.02, 0, 0.06], ...G },
          ] }] }] },
        ] },
        lid('lidUp', 1, -0.5), lid('lidLow', -1, 0.55),
        ...[[-0.9, 0.5], [0.9, 0.5], [0, -0.9]].map(([x, z], k) => ({ id: `cable${k + 1}`, links: 9, at: [x, 3.05, z], step: [0, 1.25, 0], rot: [-0.28 - 0.1 * k, 0, -0.16 * x], move: [{ swing: 0.09, sec: 3 + k * 0.4, lag: -0.12, axis: 'z' }, { swing: 0.07, sec: 3.7, lag: -0.1, axis: 'x' }], parts: [
          { shape: 'horn', size: 0.24, points: [[0, 0, 0], [0, 1.25, 0]], seg: 7, color: k === 2 ? '#7c1f2b' : '#1d232d', roughness: 0.5 }, { shape: 'ring', size: [0.34, 0.12, 0.2], rot: [Q, 0, 0], seg: 8, ...G },
        ] })),
      ] },
    ],
    poses: {
      open: { sec: 0.4, bounce: 0.6, nodes: { lidUp: { rot: [-0.85, 0, 0] }, lidLow: { rot: [0.9, 0, 0] }, blade: { rot: [0.09, 0, 0.7], scale: 0.72 } } },
      angry: { sec: 0.35, glow: 1.4, nodes: { lidUp: { rot: [-0.12, 0.16, 0] }, lidLow: { rot: [0.3, 0, 0] }, blade: { rot: [0.09, 0, 0.12] }, eyeball: { tint: '#ff3a22' }, hoop: { speed: 9 } } },
      sleep: { sec: 1.4, bounce: 0, glow: 0.25, speed: 0.4, nodes: { lidUp: { rot: [0.02, 0, 0] }, lidLow: { rot: [0.02, 0, 0] } } },
    },
    ...more,
  });
}
