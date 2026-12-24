// GHOST PEPPER: a hot-sauce kitchen haunted by what it cooked. After the machines of 1999 that hung a monitor upside down over
// the table and mirrored it onto the playfield: Pepper's ghost. The peppers are only light, and the ball hits them all the same.
import { chase, layoutB, storyRing, AUTHORS, MAT } from './lib.mjs';

const UP = Math.PI / 2;
const neat = (v) => JSON.parse(JSON.stringify(v, (_, n) => (typeof n === 'number' ? Math.round(n * 1000) / 1000 : n)));

// ---- the ghosts: light adds, so black is where there is nothing ------------------------------------------------
const HOLE = { color: '#000000', roughness: 1 };
const stalk = (z, lean = 0.5) => [
  { shape: 'turned', outline: [[0, 0], [1.25, -0.25], [1.05, 0.25, 0.2], [0.4, 0.6, 0.3], [0, 0.65]], at: [0, 0, z], wave: [6, 0.2], color: '#4fae3a' },
  { shape: 'rod', points: [[0, 0, z + 0.4], [0.1, 0, z + 1.1], [lean, 0.1, z + 1.8]], size: [0.24], round: 0.5, color: '#6fd04e' },
];
const eyes = (x, y, z, r, { angry = 0, look = 0 } = {}) => [
  { shape: 'sphere', size: [r, r * 0.5, r * 1.25], at: [x, y, z], mirror: true, color: '#ffffff' },
  { shape: 'sphere', size: [r * 0.52, r * 0.3, r * 0.66], at: [x - look, y - r * 0.42, z - r * 0.1], mirror: true, ...HOLE },
  ...(angry ? [{ shape: 'box', size: [r * 2.5, 0.4, r * 0.8], at: [x, y - 0.12, z + r * 1.15], rot: [0, -angry, 0], mirror: true, ...HOLE }] : []),
];
const mouth = (y, z, w, h) => ({ shape: 'sphere', size: [w, 0.4, h], at: [0, y, z], ...HOLE });

const jalapeno = neat([
  { shape: 'turned', outline: [[0, 0], [0.35, 0.5, 0.3], [1.15, 2.1, 1], [1.95, 4.3, 1.2], [2.1, 5.8, 1], [1.5, 6.9, 0.8], [0, 7.1]], color: '#52e84a', fade: '#0d6b2c' },
  ...stalk(7), ...eyes(0.75, -1.85, 5.2, 0.55), mouth(-1.82, 3.7, 0.6, 0.35),
  { shape: 'sphere', size: [0.35, 0.35, 0.8], at: [2.25, -0.4, 4.2], rot: [0, 0.8, 0], mirror: true, color: '#52e84a' },
]);
const habanero = neat([
  { shape: 'turned', outline: [[0, 0], [0.45, 0.7, 0.3], [1.6, 1.7, 0.7], [2.5, 3.2, 1], [2.45, 4.6, 1], [1.6, 5.5, 0.7], [0, 5.5]], grooves: { n: 5, deep: 0.35 }, color: '#ff9a1f', fade: '#c43206' },
  ...stalk(5.4, -0.6), ...eyes(0.95, -2.2, 3.9, 0.62, { angry: 0.45 }), mouth(-2.25, 2.3, 0.85, 0.42),
]);
const pale = (color, fade) => neat([
  { shape: 'turned', outline: [[0.1, 0], [1.7, 0.1], [1.75, 1.2, 0.8], [2, 3.2, 1.2], [2.25, 5.4, 1.2], [1.7, 7.4, 1], [0.8, 8.2, 0.6], [0, 8.3]], grooves: { n: 8, deep: 0.22, from: 0, to: 5 }, wave: [6, 0.4], rough: 0.25, seed: 4, color, fade },
  ...stalk(8.1, 0.8), ...eyes(0.8, -1.95, 5.9, 0.62, { look: 0.12 }), mouth(-2.1, 4.1, 0.55, 0.85),
  { shape: 'sphere', size: [0.5, 0.5, 1.3], at: [2.6, -0.8, 4.6], rot: [0.5, 1.1, 0], mirror: true, color },
]);
const reaper = neat([
  { shape: 'turned', outline: [[0, 0], [0.3, 0.4], [1.5, 1.2, 0.5], [3.1, 3.2, 1.2], [3.6, 5.6, 1.4], [3, 7.6, 1.2], [1.5, 8.7, 0.8], [0, 8.8]], grooves: { n: 6, deep: 0.45 }, rough: 0.5, seed: 9, color: '#ff2a1a', fade: '#7a0606' },
  ...stalk(8.6, 1.4),
  { shape: 'sphere', size: [0.95, 0.5, 0.72], at: [1.3, -3.1, 6.1], rot: [0, 0.35, 0], mirror: true, color: '#ffe14a', emissive: '#ffd21f', glow: 1 },
  { shape: 'sphere', size: [0.22, 0.3, 0.6], at: [1.2, -3.5, 6.05], mirror: true, ...HOLE },
  { shape: 'box', size: [2.6, 0.7, 0.7], at: [1.35, -3.3, 7], rot: [0, -0.45, 0], mirror: true, ...HOLE },
  mouth(-3.4, 3.9, 1.9, 0.75),
  ...[-1.1, -0.37, 0.37, 1.1].map((x) => ({ shape: 'cone', size: [0.3, 0.75], at: [x, -3.75, 4.25], rot: [Math.PI, 0, 0], color: '#fff6d8' })),
  // the scythe it took from the wall, a mezzaluna on a broomstick
  { shape: 'rod', points: [[4.4, -1.2, 0.5], [4.7, -1.2, 10.5]], size: [0.22], color: '#c98f4a' },
  { shape: 'plate', points: [[0.2, 0.4], [-1.5, 0.7], [-3.2, 0.1], [-4.4, -1.3], [-2.9, -0.7], [-1.4, -0.5], [0.2, -0.5]], size: [0.25], at: [4.7, -1.2, 10.3], rot: [UP, 0, 0], round: 0.04, color: '#dff6ff', emissive: '#8fe6ff', glow: 0.5 },
]);

const PAIR = [[15, 63], [37, 63], [26, 57]];
const phantoms = [
  // three small ones and a hothead are always about
  ...PAIR.map(([x, y], i) => ({ id: `jala${i + 1}`, x, y, r: 2.7, roam: 6.5, speed: 9, back: 5, points: 1500, color: '#52e84a', parts: jalapeno })),
  ...[[17, 60], [35, 60]].map(([x, y], i) => ({ id: `haba${i + 1}`, x, y, r: 3.4, roam: 10, speed: 28, gait: 'dart', back: 3, on: i === 0, points: 4000, color: '#ff9a1f', parts: habanero })),
  ...[['truth', 26, 60], ['lie1', 16, 60], ['lie2', 36, 60]].map(([id, x, y]) => ({ id, x, y, r: 3.1, roam: 6, gait: 'blink', speed: 5, back: 1.5, on: false, points: 6000, color: '#a8f4ff', parts: pale('#c9f7ff', '#3f8fb0'), ...(id !== 'truth' && { fake: true }) })),
  { id: 'pale', x: 26, y: 58, r: 3.7, roam: 7, speed: 10, back: 2.5, on: false, points: 8000, color: '#d9c2ff', parts: pale('#e6d2ff', '#7a4fc0') },
  { id: 'reaper', x: 26, y: 66, r: 2.6, hits: 6, back: 4, on: false, gait: 'stay', post: 'reaperPost', points: 5000, color: '#ff4a2a', parts: reaper },
];
const show = (on, ...ids) => ids.map((part) => ({ part, on }));
const JALAS = ['jala1', 'jala2', 'jala3'];

// ---- what stands in the top corners: a bottle of the house sauce, and the plant it all came from ---------------------
const sauce = { id: 'sauce', x: 4.4, y: 103.4, z: -0.5, parts: neat([
  { shape: 'turned', outline: [[0, 0], [1.7, 0, 0.2], [1.75, 0.4, 0.2], [1.75, 4.6, 0.9], [0.75, 6, 0.6], [0.62, 7.4], [0, 7.4]], color: '#e0301c', fade: '#8c0f0a', roughness: 0.12 },
  { shape: 'cyl', size: [1.79, 1.79, 2.6], at: [0, 0, 2.6], color: '#f4e3bd', roughness: 0.8, relief: { text: 'BOO!', size: 1.05, at: [0, 2.6], cut: true, ink: '#a5140c' } },
  { shape: 'cyl', size: [0.8, 0.72, 1.5], at: [0, 0, 8], round: 0.12, grooves: { n: 14, deep: 0.06 }, color: '#3fae4a', roughness: 0.4 },
]) };
const plant = { id: 'plant', x: 51.6, y: 103.4, z: -0.5, parts: neat([
  { shape: 'turned', outline: [[0, 0], [1.4, 0, 0.1], [1.9, 2.2, 0.1], [2.15, 2.25, 0.1], [2.15, 2.9, 0.1], [1.8, 2.9], [0, 2.6]], color: '#c9643a', roughness: 0.9, finish: 'cast' },
  { shape: 'rod', points: [[0, 0, 2.5], [0.2, 0, 4.6], [-0.2, 0, 6.8]], size: [0.22], round: 0.6, color: '#3d7a2c' },
  ...[[-1.5, 0.2, 5, 0.6], [1.6, -0.3, 5.6, -0.6], [0.2, 0.4, 7.4, 0.1], [-1, -0.6, 6.8, 0.4], [1, 0.5, 7, -0.3]].map(([x, y, z, a]) => ({ shape: 'sphere', size: [1.25, 0.8, 0.28], at: [x, y, z], rot: [0.4, a, 0], color: '#3f9a3a', roughness: 0.6 })),
  ...[[-1.4, -0.9, 4.1], [1.5, -0.9, 4.5], [0.1, -1.1, 5.6]].map(([x, y, z]) => ({ shape: 'cone', size: [0.42, 1.8], at: [x, y, z], rot: [Math.PI, 0, 0.1], color: '#ff3420', roughness: 0.2, emissive: '#ff2a10', glow: 0.35 })),
]) };

// ---- the soundtrack: a twangy guitar in an empty kitchen ---------------------------------------------------------
const music = {
  bpm: 124, beats: 4, swing: 0.25, echo: 0.75,
  band: { lead: 'guitar', second: ['theremin', 0.5], arp: ['vibes', 0.45], pad: ['organ', 0.35], bass: 'contrabass', drums: 'drums' },
  parts: {
    simmer: { chords: 'i | i | iv | V', arp: '1 . 3 . 5 . 3 .', bass: '1 . . . 5 . . .', drums: { rim: '. . x . . . x .', brush: 'x x x x' } },
    stroll: {
      chords: 'i | i | iv | i | VI | iv | V | i',
      lead: "1 . 1 3 5 - 3 1 | 5 - b5 4 3 - . . | 4 . 4 6 1' - 6 4 | 5 - 3 - 1 - . . | 6 . 6 1' 6 - 5 4 | 4 - 6 - 4 - 3 2 | 2 - 5 - #7 - 5 - | 1' - . 5 1 - . .",
      bass: '1 . 5 . 1 . 5 5', pad: '. x . x', drums: { kick: 'x . . o x . . .', snare: '. . x . . . x .', hat: 'x o x o x o x o' },
    },
    haunt: {
      chords: 'VI | VII | i | i | iv | VI | V | V',
      second: "6 - - - 5 - 4 - | 5 - - - 4 - 3 - | 3 - - - - - 1 - | 5 - - - - - - - | 4 - - - 5 - 6 - | 1' - - - 6 - 4 - | 5 - - - #7 - - - | 2' - - - #7 - - -",
      arp: "1 5 3 5 8 5 3 5", bass: '1 - - - 5 - 1 -', pad: 'x - - -', drums: { kick: 'x . . . x . . .', rim: '. . x . . . x o', shake: 'x o x o x o x o' },
    },
    boil: {
      chords: 'i | bII | i | bII | iv | i | V | i',
      lead: "1' 1' 7 5 1' - 7 5 | b2' - 1' - #7 - 5 - | 1' 1' 7 5 3' - 1' - | b2' - 1' - #7 - - - | 4' - 3' - 1' - 6 - | 5 - 3 - 5 - 1' - | 2' - #7 - 5 - 4 - | 1' - . 1 1' - . .",
      bass: '1 1 5 1 1 1 5 5', pad: 'x . x .', drums: { kick: 'X . x . X . x x', snare: '. . X . . . X o', hat: 'x x x x x x x x', tom: '. . . . . . . x' },
    },
    cold: { chords: 'iv | i | V | i', lead: '4 - 6 - 4 - 3 - | 5 - 3 - 1 - - - | 2 - #7, - 2 - 5 - | 1 - - - - - - .', bass: '1 - - - 5 - - -', pad: 'x - - -' },
  },
  fill: { snare: '. . . . x x X X', tom: 'x . x . . . . .' },
  play: { wait: 'simmer', play: 'stroll stroll haunt', chapter: 'haunt boil', multi: 'boil', over: 'cold' },
};

export default {
  manifest: {
    format: 1, id: 'ghost-pepper', name: 'Ghost Pepper', version: '1.0.0', order: 160, theme: 'scary',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A hot-sauce kitchen, haunted by what it cooked. A monitor hangs upside down over the table, and a half-silvered glass puts its ghosts on the playfield, where the ball can hit them.',
    plugins: ['plugins/scoville.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.3, bumper: { kick: 200 }, sling: { kick: 205 }, hole: { captureSpeed: 320 } },
  table: layoutB({
    flip: true, guides: true,
    colors: { lane: '#ffc94a', flash: '#ff7a3a', flash2: '#7df0ff', drop: '#ffb02e', story: ['#5cff52', '#ff9a1f', '#a8f4ff', '#d9c2ff', '#ff3a24'] },
    bumpers: [[14.5, 82.5], [37.5, 82.5], [26, 84.5]],
    center: (t) => {
      const drain = [[26, 74, -4.4], [18, 64, -4.6], [10, 54, -4.6], [5.3, 46, -4.3]];
      t.holes.push({ id: 'pot', x: 26, y: 74, r: 2.6, to: 'drain', points: 1500 });
      t.ramps.push({ id: 'drain', kind: 'tunnel', speed: 90, path: drain, exit: { pop: true, vx: 0, vy: -25, spread: 8 } });
      t.popups = [{ id: 'reaperPost', x: 26, y: 66, r: 2, kind: 'target', once: false, points: 0 }];
      t.phantoms = phantoms;
      for (const w of t.walls) if (/^outGuide/.test(w.id)) w.pts = w.pts.map(([x, y]) => [x < 26 ? x * 0.75 : 52 - (52 - x) * 0.75, y]); // they save less than usual
      t.lamps.push(...chase(drain, 4, '#7df0ff'), ...storyRing(26, 48.5, 6, ['#5cff52', '#ff9a1f', '#a8f4ff', '#d9c2ff', '#ff3a24']));
      Object.assign(t.lamps.find((l) => l.id === 'shotCenter'), { y: 48.5, size: 1.7 });
    },
    toys: () => [sauce, plant],
  }),
  skin: {
    emblem: 'flame',
    palette: { bg1: '#2a0d14', bg2: '#0b0508', line: '#ffc94a', accent: '#ff5a2a', accent2: '#7df0ff', text: '#fff1d6', ui: '#ffb02e' },
    playfield: { art: 'art/playfield.svg', font: '"Trebuchet MS", "Arial Black", system-ui, sans-serif', glow: 0 },
    materials: MAT({ wall: { color: '#4a2018', roughness: 0.6 }, cabinet: { color: '#2a0c0c', roughness: 0.5 }, plastic: { color: '#ffcf6a', roughness: 0.3 }, rubber: { color: '#141014', roughness: 0.85 }, post: { color: '#fff1d6', roughness: 0.6 }, sling: { color: '#d8321c', roughness: 0.6 }, flipper: { color: '#fff1d6', roughness: 0.35 }, flipperRubber: { color: '#ff4a22' }, bumperBody: { color: '#20262c', roughness: 0.35, metalness: 0.7 }, bumperCap: { color: '#ffd9a0', roughness: 0.3, emissive: '#ff5a1a' }, bumperRing: { color: '#d9dde3' }, target: { color: '#ff5a2a', roughness: 0.4, emissive: '#e02a08' }, dropTarget: { color: '#ffb02e', roughness: 0.45 }, ramp: { color: '#fff6e6', roughness: 0.08, metalness: 0.1, opacity: 0.42 } }),
    lighting: {
      background: ['#050203', '#160709'], exposure: 0.8, env: 0.28,
      ambient: { color: '#ffd9c0', intensity: 0.26 }, key: { color: '#fff0dc', intensity: 0.85, pos: [20, 92, 30] },
      lights: [{ color: '#ff5a2a', intensity: 70, pos: [26, 24, 16], distance: 60 }, { color: '#54d8ff', intensity: 45, pos: [26, 74, 16], distance: 55 }],
      bloom: { strength: 0.45, radius: 0.55, threshold: 0.95 },
    },
    backbox: { title: 'GHOST PEPPER', art: 'art/backglass.svg', bg: '#0b0508', fg: '#ffb02e', font: '"Trebuchet MS", "Arial Black", sans-serif', frame: '#7a1c10', display: { type: 'dmd', color: '#ff6a1f' } },
    sound: { style: 'synth', root: 52, scale: 'minor', bright: 0.95, reverb: 0.32, bumperPitch: 0.85, music },
  },
  rules: {
    howTo: ['Hit the ghosts: roll right through them.', 'The pot starts a chapter. Jars and paprika relight it.', 'Not every reflection is real.', 'After five chapters: the Scoville Showdown.'],
    game: { balls: 3, replay: 800000, skill: { top1: 5000, top2: 25000 } },
    shots: {
      pot: { on: 'hole', id: 'pot', lamp: 'shotCenter', name: 'THE HAUNTED POT' },
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'MILK RAMP' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'TURN THE GRINDER' },
      jar: { on: 'drop', lamp: 'shotDrops', name: 'SMASH THE JARS' },
      paprika: { on: 'standup', name: 'SHAKE THE PAPRIKA' },
      ...Object.fromEntries(JALAS.map((id) => [id, { on: 'phantom', id, phase: 'pop', name: 'POP A JALAPENO' }])),
      haba1: { on: 'phantom', id: 'haba1', phase: 'pop', name: 'CATCH A HABANERO' },
      haba2: { on: 'phantom', id: 'haba2', phase: 'pop', name: 'CATCH A HABANERO' },
      truth: { on: 'phantom', id: 'truth', phase: 'pop', name: 'FIND THE REAL ONE' },
      pale: { on: 'phantom', id: 'pale', phase: 'pop', name: 'HIT THE GHOST PEPPER' },
      reaper: { on: 'phantom', id: 'reaper', name: 'BASH THE REAPER' },
    },
    story: {
      name: 'The Night Shift',
      description: 'The pot starts a chapter. Two hits on the jars or the paprika light it again. Survive all five for the Scoville Showdown.',
      start: 'pot',
      qualify: { shot: ['jar', 'paprika'], count: 2, say: 'THE POT IS BOILING' },
      chapters: [
        { id: 'starters', name: 'APPETIZERS', lamp: 'ch1', image: 'art/chapters/starters.svg', intro: ['THE JALAPENOS ARE LOOSE', 'POP FIVE OF THEM'], time: 50, shotScore: 3000, award: 40000,
          goals: [{ shot: JALAS, count: 5, say: 'POP THE JALAPENOS' }], onStart: [...show(true, ...JALAS), { gi: 0.35, color: '#5cff52' }] },
        { id: 'fever', name: 'HABANERO FEVER', lamp: 'ch2', image: 'art/chapters/fever.svg', intro: ['TWO HOTHEADS', 'CATCH THEM FOUR TIMES'], time: 55, shotScore: 5000, award: 55000,
          goals: [{ shot: ['haba1', 'haba2'], count: 4, say: 'CATCH THE HABANEROS' }], onStart: [...show(false, ...JALAS), ...show(true, 'haba1', 'haba2'), { gi: 0.35, color: '#ff8a1f' }], onEnd: [...show(false, 'haba2'), ...show(true, ...JALAS)] },
        { id: 'mirrors', name: 'SMOKE AND MIRRORS', lamp: 'ch3', image: 'art/chapters/mirrors.svg', intro: ['THREE GHOSTS IN THE GLASS', 'THE FAKES FLICKER'], time: 60, shotScore: 8000, award: 70000,
          goals: [{ shot: 'truth', count: 3, say: 'FIND THE REAL ONE' }], onStart: [...show(false, 'haba1', ...JALAS), ...show(true, 'truth', 'lie1', 'lie2'), { gi: 0.3, color: '#7df0ff' }], onEnd: [...show(false, 'truth', 'lie1', 'lie2'), ...show(true, 'haba1', ...JALAS)] },
        { id: 'milk', name: 'MILK RUN', lamp: 'ch4', image: 'art/chapters/milk.svg', intro: ['YOUR MOUTH IS ON FIRE', 'POUR THE MILK'], time: 70, ordered: true, shotScore: 8000, award: 75000,
          goals: [{ shot: 'ramp', count: 1, say: 'POUR THE MILK' }, { shot: 'pale', count: 2, say: 'HIT THE GHOST PEPPER' }], onStart: [...show(false, 'jala3'), ...show(true, 'pale'), { gi: 0.35, color: '#d9c2ff' }], onComplete: [{ extraBall: true }], onEnd: [...show(false, 'pale'), ...show(true, 'jala3')] },
        { id: 'reaper', name: 'THE REAPER', lamp: 'ch5', image: 'art/chapters/reaper.svg', intro: ['TWO MILLION SCOVILLE', 'BASH HIM THREE TIMES'], time: 60, shotScore: 7000, award: 100000,
          goals: [{ shot: 'reaper', count: 3, say: 'BASH THE REAPER' }], onStart: [...show(false, 'haba1', ...JALAS), ...show(true, 'reaper'), { gi: 0.3, color: '#ff3a1a' }, { sound: 'cackle' }], onShot: { reaper: [{ shake: 0.8 }, { flash: 'all', dur: 0.3 }] }, onEnd: [...show(false, 'reaper'), ...show(true, 'haba1', ...JALAS)] },
      ],
      finale: { id: 'showdown', name: 'SCOVILLE SHOWDOWN', lamp: 'finale', image: 'art/chapters/showdown.svg', intro: ['THE WHOLE RACK IS HAUNTED', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'pot', 'reaper', 'pale'], value: 20000, step: 2000 },
        onStart: [...show(true, 'reaper', 'pale'), { gi: 0.45, color: '#ff4a1a' }, { ballSave: 18 }, { sound: 'cackle' }], every: { sec: 5, do: [{ flash: 'all', dur: 0.3 }] }, onEnd: [...show(false, 'reaper', 'pale')] },
    },
  },
  files: {
    'plugins/scoville.js': `// Ghost Pepper's own plugin: every ghost makes it hotter, big words float in the glass, and the ghosts parade when nobody plays.
const HEAT = new Map([['jala', 5000], ['haba', 100000], ['truth', 150000], ['pale', 400000], ['reaper', 200000]]); // Scoville units
const STEPS = [[25000, 'TINGLY', 5000], [250000, 'SPICY', 15000], [1000000, 'SCORCHING', 40000], [2500000, 'VOLCANIC', 100000]];
const CAST = ['pale', 'haba2', 'truth', 'reaper'];

export default {
  id: 'scoville',
  name: 'Scoville Scale',
  kind: 'feature',
  description: 'Every ghost you hit adds to the heat, and every step on the scale pays. The glass shows it in big letters.',
  settings: [
    { key: 'view', label: 'Show', type: 'select', options: ['Glass and ghosts', 'Ghosts only', 'Bare table'], default: 'Glass and ghosts' },
    { key: 'words', label: 'Words in the glass', type: 'bool', default: true },
  ],
  setup(api) {
    const own = () => api.own(() => ({ heat: 0, step: 0 }));
    const glass = (text, color, sec = 1.8) => { if (api.settings.words) api.emit('hologram', { text, color, sec }); };
    // the glass, the monitor and the ghosts can be taken away, to look at the table under them
    let seen = null;
    const look = () => {
      if (seen === api.settings.view) return;
      seen = api.settings.view;
      api.emit('hologram', { show: seen === 'Bare table' ? 'none' : seen === 'Ghosts only' ? 'ghosts' : 'all' });
    };
    api.cleanup(() => api.emit('hologram', { show: 'all' }));
    api.audio.define('cackle', (a) => {
      for (let i = 0; i < 6; i++) {
        a.tone({ type: 'sawtooth', f: 330 - i * 26, f2: 200 - i * 14, dur: 0.11, gain: 0.1, t: i * 0.13 });
        a.noise({ f: 1500 - i * 120, q: 3, dur: 0.09, gain: 0.14, t: i * 0.13 });
      }
    });
    api.audio.define('sizzle', (a) => {
      a.noise({ type: 'highpass', f: 5200, f2: 3000, dur: 0.9, a: 0.05, gain: 0.16 });
      a.tone({ type: 'triangle', f: 220, f2: 880, dur: 0.5, gain: 0.14 });
    });
    api.on('phantom', (e) => {
      if (api.state.mode !== 'play' || api.state.tilted || e.phase === 'fake') return;
      const me = own();
      me.heat += HEAT.get(String(e.id).replace(/[0-9]/g, '')) || 0;
      const next = STEPS.at(me.step);
      if (me.step >= STEPS.length || me.heat < next[0]) return;
      me.step++;
      api.score.add(next[2], 'heat', { x: e.x, y: e.y });
      api.hud.message(next[1] + '  ' + next[0].toLocaleString() + ' SCOVILLE', 2400, 3);
      api.audio.play('sizzle');
      api.fx.smoke({ at: [26, 74], amount: 0.7, color: '#ffb080', sec: 1.2 });
      if (!api.game.story) glass(next[1] + '!', '#ffb02e');
    });
    api.on('chapter', (e) => { if (e.phase === 'start') glass(e.chapter.name, '#7df0ff', 2.4); else if (e.phase === 'complete') glass('DELICIOUS!', '#5cff52'); });
    api.on('jackpot', () => glass('JACKPOT!', '#ffc94a', 1.4));
    // nobody plays: one after the other they come out to be looked at
    let wait = 2;
    let n = 0;
    let out = null;
    const back = () => { if (out) api.part(out).off(); out = null; };
    api.onFrame(({ dt }) => {
      look();
      if (api.state.mode !== 'attract') { out = null; return; }
      if ((wait -= dt) > 0) return;
      wait = 6;
      back();
      if (n % 3 === 0) glass('GHOST PEPPER', '#ff6a2a', 3.4);
      out = CAST.at(n++ % CAST.length);
      api.part(out).on();
    });
    return back;
  },
};
`,
  },
};
