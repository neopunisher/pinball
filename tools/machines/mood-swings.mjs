// MOOD SWINGS: the emoji one. The table is a face whose eyes follow the ball, and the balls are faces too.
import { base, storyRing, chase, r1, AUTHORS, MAT } from './lib.mjs';

function layoutFace({ colors, toys }) {
  const t = base(colors);
  const smile = (r, deg) => [r1(26 + r * Math.cos((deg * Math.PI) / 180)), r1(71 + r * Math.sin((deg * Math.PI) / 180))];
  const teeth = [236, 253, 270, 287, 304];
  t.walls.push({ id: 'spinLane', mat: 'metal', style: 'wire', pts: [[6.8, 57], [6.8, 72]] });
  t.walls.push({ id: 'rampBack', mat: 'metal', pts: [[52, 81], [44.2, 72.6], [45.7, 63]] }); // leads balls that come down the side around the ramp's low end
  t.posts.push({ id: 'p7', x: 6.8, y: 57, r: 0.5, mat: 'metal' });
  t.bumpers.push({ id: 'eyeL', x: 19.4, y: 74.5, r: 3.2, points: 100 }, { id: 'eyeR', x: 32.6, y: 74.5, r: 3.2, points: 100 }, { id: 'nose', x: 26, y: 67.5, r: 2, kick: 60, points: 150 });
  teeth.forEach((a, i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: smile(14, a - 7.3), b: smile(14, a + 7.3), back: [0, 1], points: 250 }));
  t.standups.push({ id: 'like1', a: [0.8, 41], b: [0.8, 45.2], mat: 'plastic', points: 500 }, { id: 'like2', a: [51.2, 41], b: [51.2, 45.2], mat: 'plastic', points: 500 });
  t.spinners.push({ id: 'spin1', x: 3.4, y: 64, w: 5.4, h: 2.2 });
  t.holes.push({ id: 'mouth', x: 26, y: 59.4, r: 2.3, to: 'gut', points: 1500 });
  const gut = [[26, 59.4, -4.4], [31.5, 54.6, -4.6], [37.5, 52, -4.6], [37, 48.6, -4.6], [41, 46.6, -4.6], [45, 50, -4.6], [42.5, 55.5, -4.3]];
  t.ramps.push({ id: 'gut', kind: 'tunnel', speed: 60, path: gut, exit: { pop: true, vx: 0, vy: -25 } });
  t.ramps.push({
    id: 'ramp',
    entry: { x: 48.6, y: 66, r: 2.3, minSpeed: 40 },
    width: 4.2,
    path: [[48.6, 64, 0.6], [47.5, 70, 1.8], [44, 80, 4.5], [36, 87, 6.8], [26, 89.5, 7.6], [16, 88, 7.1], [8, 82, 6.4], [4, 72, 5.6], [3.2, 60, 4.6], [3.2, 48, 4.2], [3.7, 42, 3.7], [5.2, 38.5, 3.4], [5.2, 36.5, 3.2]], // it ends high enough for a ball to pass below
    styles: [[0, 'ramp'], [3, 'wire']],
    exit: { maxSpeed: 85, spread: 4 },
  });
  t.magnets.push({ id: 'heart', x: 26, y: 44.5, r: 8, core: 1.5, color: colors.magnet });
  // the lamps between the slings move down a little to make room for the mouth's arrow
  for (const [id, y] of [['mult2', 31.6], ['mult3', 30.8], ['mult5', 31.6], ['extra', 25.8], ['save', 20.6]]) t.lamps.find((l) => l.id === id).y = y;
  t.lamps.push(
    ...teeth.map((a, i) => { const [x, y] = smile(16, a); return { id: 'dropA' + (i + 1), x, y, size: 0.6, shape: 'circle', color: colors.drop, group: 'drops' }; }),
    { id: 'shotOrbit', x: 3.4, y: 54, size: 1.4, shape: 'arrow', color: '#7dff6a', rotDeg: 90, group: 'shots' },
    { id: 'shotRamp', x: 48.6, y: 58.6, size: 1.4, shape: 'arrow', color: '#ffb347', rotDeg: 90, group: 'shots' },
    { id: 'shotMouth', x: 26, y: 35, size: 1.3, shape: 'arrow', color: '#ff6b8b', rotDeg: 90, group: 'shots' },
    { id: 'jackpot', x: 26, y: 86.4, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(26, 44.5, 5.6, colors.story),
    ...chase(gut, 6, colors.tunnel),
  );
  t.toys.push(...toys);
  return t;
}

const poop = (x, y) => ({
  id: 'poop', x, y, r: 1.8, points: 1000,
  parts: [
    { shape: 'cyl', size: [1.8, 1.8, 0.3], at: [0, 0, 0.15], color: '#ff5f9e' },
    { shape: 'sphere', size: [2.0, 1.9, 0.85], at: [0, 0, 1.0], color: '#b06f42', roughness: 0.3 },
    { shape: 'sphere', size: [1.6, 1.5, 0.8], at: [0, 0, 2.1], color: '#b06f42', roughness: 0.3 },
    { shape: 'sphere', size: [1.1, 1.05, 0.7], at: [0, 0, 3.1], color: '#b06f42', roughness: 0.3 },
    { shape: 'cone', size: [0.7, 1.4], at: [0.1, 0, 4.0], rot: [0, 0.25, 0], color: '#b06f42', roughness: 0.3 },
    { shape: 'sphere', size: [0.5, 0.3, 0.55], at: [-0.6, -1.25, 2.5], color: '#ffffff' },
    { shape: 'sphere', size: [0.5, 0.3, 0.55], at: [0.6, -1.25, 2.5], color: '#ffffff' },
    { shape: 'sphere', size: [0.22, 0.16, 0.27], at: [-0.55, -1.52, 2.5], color: '#1b1b2a' },
    { shape: 'sphere', size: [0.22, 0.16, 0.27], at: [0.55, -1.52, 2.5], color: '#1b1b2a' },
    { shape: 'sphere', size: [0.75, 0.25, 0.28], at: [0, -1.72, 1.35], color: '#ffffff' },
  ],
});

const head = (id, x, y, wear) => ({
  id, x, y, z: 3.6,
  parts: [
    { shape: 'cyl', size: [1.3, 1.6, 0.5], at: [0, 0, 0.25], color: '#ff5f9e' },
    { shape: 'sphere', size: [2.3], at: [0, 0, 2.6], color: '#ffc91f', roughness: 0.3 },
    // a smile: beads run together along the front of the head
    ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => {
      const x = i * 0.27;
      const z = 0.45 * (i / 4) ** 2 - 0.85;
      return { shape: 'sphere', size: [0.2], at: [r1(x), r1(-Math.sqrt(2.3 * 2.3 - x * x - z * z)), r1(2.6 + z)], color: '#4a2a0c' };
    }),
    ...wear,
  ],
});

const SHADES = [
  { shape: 'box', size: [1.5, 0.3, 0.95], at: [-0.88, -2.2, 3.3], color: '#14161f', roughness: 0.12 },
  { shape: 'box', size: [1.5, 0.3, 0.95], at: [0.88, -2.2, 3.3], color: '#14161f', roughness: 0.12 },
  { shape: 'box', size: [3.9, 0.25, 0.28], at: [0, -2.12, 3.72], color: '#14161f', roughness: 0.12 },
];

const PARTY_HAT = [
  { shape: 'sphere', size: [0.32, 0.25, 0.45], at: [-0.75, -2.05, 3.3], color: '#4a2a0c' },
  { shape: 'sphere', size: [0.32, 0.25, 0.45], at: [0.75, -2.05, 3.3], color: '#4a2a0c' },
  { shape: 'cone', size: [1.35, 2.8], at: [0, 0, 5.9], color: '#ff4d8d' },
  { shape: 'torus', size: [1.05, 0.14], at: [0, 0, 5.2], rot: [Math.PI / 2, 0, 0], color: '#5ad1ff' },
  { shape: 'sphere', size: [0.45], at: [0, 0, 7.4], color: '#ffe14a', emissive: '#ffc400', glow: 0.8 },
];

export default {
  manifest: {
    format: 1, id: 'mood-swings', name: 'Mood Swings', version: '1.0.0', order: 45, theme: 'emoji',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'The table is one big emoji and it has feelings. Its eyes follow the ball, you knock out its teeth to feed it, and what goes in comes out. Even the balls are emoji.',
    plugins: ['plugins/moods.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.5, flipper: { upSpeed: 38 }, bumper: { kick: 225 }, sling: { kick: 200 }, nudge: { strength: 29, limit: 4, window: 4, warnings: 1 }, magnet: { strength: 2700, hold: 1.2, fling: 200 }, hole: { captureSpeed: 360 } },
  table: layoutFace({
    colors: { lane: '#ffe14a', flash: '#ffffff', flash2: '#ff8fc7', drop: '#ffffff', magnet: '#ff4d8d', tunnel: '#c98a5a', story: ['#ffe14a', '#ff4d8d', '#ff9d2e', '#ff4a3a', '#c9a2ff'] },
    toys: [poop(40.2, 62), head('cool', 4.6, 103.6, SHADES), head('party', 51.4, 103.6, PARTY_HAT)],
  }),
  skin: {
    palette: { bg1: '#1f5fff', bg2: '#0b1f66', line: '#ffffff', accent: '#ffd21f', accent2: '#ff4d8d', text: '#ffffff', ui: '#ffd21f' },
    playfield: { art: 'art/playfield.svg', font: '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif', glow: 0 },
    materials: MAT({
      wall: { color: '#2a4fd8', roughness: 0.45 }, cabinet: { color: '#ffc91f', roughness: 0.4, finish: null }, plastic: { color: '#ffffff', roughness: 0.3 }, rubber: { color: '#ff4d8d', roughness: 0.8 }, post: { color: '#ffffff', roughness: 0.5 },
      sling: { color: '#ff4d8d', roughness: 0.7 }, flipper: { color: '#ffd21f', roughness: 0.35 }, flipperRubber: { color: '#ff4d8d' }, bumperBody: { color: '#4a2a0c', roughness: 0.4 }, bumperCap: { color: '#ffffff', roughness: 0.3 }, bumperRing: { color: '#ffffff' },
      target: { color: '#3b9bff', roughness: 0.4, emissive: '#1a6fe0' }, dropTarget: { color: '#ffffff', roughness: 0.25 }, ramp: { color: '#ffd9ec', roughness: 0.08, metalness: 0.1, opacity: 0.45 },
      ball: { color: '#ffc91f', roughness: 0.28, metalness: 0, faces: ['grin', 'cool', 'love', 'joy', 'wink'].map((f) => `art/balls/${f}.svg`) },
    }),
    lighting: {
      background: ['#081247', '#1a3fae'], exposure: 0.88, env: 0.32,
      ambient: { color: '#ffffff', intensity: 0.32 }, key: { color: '#fff9ec', intensity: 0.95, pos: [-18, 94, 30] },
      lights: [{ color: '#ffd9a0', intensity: 35, pos: [26, 74, 18], distance: 70 }, { color: '#ff8fc7', intensity: 35, pos: [26, 28, 16], distance: 60 }],
      bloom: { strength: 0.14, radius: 0.45, threshold: 1.0 },
    },
    backbox: { title: 'MOOD SWINGS', art: 'art/backglass.svg', bg: '#0b1f66', fg: '#ffd21f', font: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', frame: '#ff4d8d', display: { type: 'dmd', color: '#ffd21f' } },
    sound: { style: 'synth', root: 65, scale: 'major', bright: 1.1, reverb: 0.14, bumperPitch: 1.25 },
  },
  rules: {
    howTo: ['Feed the mouth: it sets off a mood.', 'Five teeth down light the next one.', 'Do what the mood asks before time is up.', 'After five moods comes the party.'],
    game: { balls: 3, replay: 350000 },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'OVER ITS HEAD' },
      mouth: { on: 'hole', id: 'mouth', lamp: 'shotMouth', name: 'FEED THE FACE' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'HEAD SPIN' },
      tooth: { on: 'drop', name: 'KNOCK OUT TEETH' },
      bank: { on: 'bank:complete' },
      poke: { on: 'bumper', name: 'POKE THE FACE' },
      like: { on: 'standup', name: 'LIKE' },
      poop: { on: 'bash', id: 'poop', name: 'HIT THE POOP' },
      hug: { on: 'magnet', phase: 'grab', name: 'THE HEART' },
    },
    story: {
      name: 'All the Feels',
      description: 'Feed the face to set off a mood. Knock out all five teeth to line up the next. Five moods, then the party.',
      start: 'mouth',
      qualify: { shot: 'bank', count: 1, say: 'IT IS HUNGRY' },
      chapters: [
        { id: 'tickled', name: 'TICKLED', lamp: 'ch1', image: 'art/chapters/tickled.svg', intro: ['STOP IT', 'POKE THE FACE'], time: 45, shotScore: 800, award: 40000,
          goals: [{ shot: 'poke', count: 15, say: 'POKE THE FACE' }], onStart: [{ gi: 0.9, color: '#ffe14a' }, { sound: 'giggle' }] },
        { id: 'lovestruck', name: 'LOVESTRUCK', lamp: 'ch2', image: 'art/chapters/lovestruck.svg', intro: ['IT LIKES YOU', 'GET HUGGED TWICE'], time: 50, shotScore: 8000, award: 60000,
          goals: [{ shot: 'hug', count: 2, say: 'INTO THE HEART' }], onStart: [{ magnet: 'heart', on: true }, { gi: 0.6, color: '#ff8fc7' }], onShot: { hug: [{ sound: 'kiss' }, { flash: 'slings', dur: 0.6 }] } },
        { id: 'blown', name: 'MIND BLOWN', lamp: 'ch3', image: 'art/chapters/blown.svg', intro: ['WAIT WHAT', 'GO OVER ITS HEAD'], time: 50, shotScore: 6000, award: 65000,
          goals: [{ shot: 'ramp', count: 2, say: 'OVER ITS HEAD' }], onStart: [{ gi: 0.55, color: '#ff9d2e' }], onShot: { ramp: [{ shake: 1.2 }, { flash: 'all', dur: 0.6 }] } },
        { id: 'furious', name: 'SEEING RED', lamp: 'ch4', image: 'art/chapters/furious.svg', intro: ['WHO DID THAT', 'BLAME THE POOP'], time: 50, shotScore: 5000, award: 70000,
          goals: [{ shot: 'poop', count: 3, say: 'HIT THE POOP' }], onStart: [{ gi: 0.4, color: '#ff3a2a' }, { shake: 1 }], every: { sec: 5, do: [{ shake: 0.6 }, { flash: 'top', dur: 0.3 }] } },
        { id: 'dizzy', name: 'HEAD SPIN', lamp: 'ch5', image: 'art/chapters/dizzy.svg', intro: ['ROUND AND ROUND', 'THEN FEED IT'], time: 55, ordered: true, shotScore: 700, award: 80000,
          goals: [{ shot: 'orbit', count: 12, say: 'SPIN IT' }, { shot: 'mouth', count: 1, say: 'FEED THE FACE' }], onStart: [{ gi: 0.5, color: '#c9a2ff' }], every: { sec: 1.4, do: [{ show: 'chase', dur: 1.4, hz: 7 }] } },
      ],
      finale: { id: 'party', name: 'GROUP CHAT', lamp: 'finale', image: 'art/chapters/party.svg', intro: ['EVERYONE IS HERE', 'JACKPOTS ALL ROUND'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'mouth', 'poop'], value: 25000, step: 5000 }, onStart: [{ ballSave: 20 }, { show: 'sparkle', dur: 3 }], every: { sec: 3, do: [{ flash: 'all', dur: 0.2 }, { show: 'sparkle', dur: 1 }] }, onEnd: [{ gi: 1 }] },
    },
  },
  // its plugin, machines/mood-swings/plugins/moods.js, is written by hand and left alone here
};
