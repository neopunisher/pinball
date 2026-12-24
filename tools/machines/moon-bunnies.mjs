// MOON BUNNIES: for kids. Bright, forgiving, five balls, a rabbit hole down the middle.
import { storyRing, chase, layoutB, AUTHORS, MAT } from './lib.mjs';
import { bunny, rocket } from './toys.mjs';

// three carrots come up out of the patch when the bunnies are hungry
const PATCH = [[7.2, 41.4], [13, 38.2], [18.8, 41.4]];
const carrots = (on) => PATCH.map((_, i) => ({ part: `carrot${i + 1}`, on }));

export default {
  manifest: {
    format: 1, id: 'moon-bunnies', name: 'Moon Bunnies', version: '1.0.0', order: 30, theme: 'kids',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'Help the bunnies fly their rocket to the moon. Gentle slope, five balls, big bumpers and a rabbit hole that pops you out at the top.',
    plugins: ['plugins/hop.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 5.8, rollingDrag: 0.06, flipper: { upSpeed: 38 }, bumper: { kick: 220 }, sling: { kick: 170 }, nudge: { strength: 30, gap: 3.6, warnings: 2 }, hole: { captureSpeed: 380 } },
  table: layoutB({
    colors: { lane: '#ffe14a', flash: '#ffffff', flash2: '#ff8fc7', drop: '#ff9d2e', tunnel: '#7de8ff', story: ['#ff8fc7', '#7de8ff', '#ffe14a', '#9dff7a', '#c9a2ff'] },
    bumpers: [[16.5, 76, 3.1], [35.5, 76, 3.1], [26, 68, 3.1], [26, 83.5, 3.1]],
    center: (t) => {
      const tun = [[26, 48, -4.4], [20, 58, -4.6], [15, 72, -4.6], [20, 86, -4.6], [26, 90.5, -4.3]];
      t.popups = PATCH.map(([x, y], i) => ({ id: `carrot${i + 1}`, x, y, r: 1.6, kind: 'target', points: 2000 }));
      t.holes.push({ id: 'burrow', x: 26, y: 48, r: 2.5, to: 'tunnel', points: 1000 });
      t.ramps.push({ id: 'tunnel', kind: 'tunnel', speed: 85, path: tun, exit: { pop: true, vx: 0, vy: -20, spread: 14 } });
      t.lamps.push(...chase(tun, 5, '#7de8ff'), ...storyRing(26, 57, 6.2, ['#ff8fc7', '#7de8ff', '#ffe14a'], { chapters: 3, finale: -18 }));
    },
    toys: (X) => [bunny(X(12), 62), rocket(51.4, 103.6), rocket(4.6, 103.6)].map((t, i) => ({ ...t, id: t.id + (i || '') })),
  }),
  skin: {
    emblem: 'carrot',
    palette: { bg1: '#7b5cff', bg2: '#2a1b7a', line: '#ffffff', accent: '#ffe14a', accent2: '#ff8fc7', text: '#ffffff', ui: '#ffe14a' },
    playfield: { art: 'art/playfield.svg', font: '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif', glow: 0 },
    materials: MAT({ wall: { color: '#cfc4ff', roughness: 0.8, finish: 'crater' }, cabinet: { color: '#5b3fe0', roughness: 0.4 }, plastic: { color: '#fff3b8', roughness: 0.3 }, rubber: { color: '#ff5f9e', roughness: 0.8 }, post: { color: '#ffffff', roughness: 0.5 }, sling: { color: '#ff5f9e', roughness: 0.7 }, flipper: { color: '#ffffff', roughness: 0.35 }, flipperRubber: { color: '#ff9d2e' }, bumperBody: { color: '#ffffff', roughness: 0.3 }, bumperCap: { color: '#ffe14a', roughness: 0.3, emissive: '#ffb000' }, bumperRing: { color: '#ff8fc7' }, target: { color: '#7de8ff', roughness: 0.4, emissive: '#2ab6e0' }, dropTarget: { color: '#ff9d2e', roughness: 0.45 }, ramp: { color: '#ffd1ec', roughness: 0.08, metalness: 0.1, opacity: 0.5 } }),
    lighting: {
      background: ['#1a1147', '#3a2a8f'], exposure: 0.62, env: 0.3,
      ambient: { color: '#ffffff', intensity: 0.3 }, key: { color: '#fff7e6', intensity: 0.85, pos: [-18, 95, 30] },
      lights: [{ color: '#ff8fc7', intensity: 35, pos: [26, 76, 16], distance: 70 }, { color: '#7de8ff', intensity: 30, pos: [26, 30, 16], distance: 60 }],
      bloom: { strength: 0.1, radius: 0.4, threshold: 1.0 },
    },
    backbox: { title: 'MOON BUNNIES', art: 'art/backglass.svg', bg: '#2a1b7a', fg: '#ffe14a', font: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', frame: '#ff8fc7', display: { type: 'led', color: '#5ad1ff' } },
    sound: { style: 'chip', root: 67, scale: 'major', bright: 1.1, reverb: 0.12, bumperPitch: 1.3 },
  },
  rules: {
    howTo: ['Hop down the rabbit hole to begin.', 'Then do what the bunnies ask.', 'There is always another game ready.', 'After three comes the Moon Party!'],
    game: { balls: 5, extraBalls: 1, replay: 3000000, skill: { top1: 10000, top2: 20000 } },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'LAUNCH THE ROCKET' },
      burrow: { on: 'hole', id: 'burrow', lamp: 'shotCenter', name: 'DOWN THE RABBIT HOLE' },
      bumper: { on: 'bumper', name: 'BOUNCE ON THE MOON' },
      carrot: { on: 'drop', lamp: 'shotDrops', name: 'PICK THE CARROTS' },
      patch: { on: 'popup', phase: 'hit', name: 'PICK THE CARROTS' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SPIN THE STARS' },
      bunny: { on: 'bash', id: 'bunny', name: 'BOOP THE BUNNY' },
    },
    story: {
      name: 'Rocket to the Moon',
      description: 'Jump down the rabbit hole to start an adventure. There is always one ready, and plenty of time.',
      start: 'burrow', autoLight: true,
      chapters: [
        { id: 'carrots', name: 'CARROT PATCH', lamp: 'ch1', image: 'art/chapters/carrots.svg', intro: ['THE BUNNIES ARE HUNGRY', 'PICK FOUR CARROTS'], time: 90, shotScore: 2000, award: 20000,
          goals: [{ shot: ['carrot', 'patch'], count: 4, say: 'PICK THE CARROTS' }], onStart: [{ ballSave: 4 }, ...carrots(true)], every: { sec: 8, do: carrots(true) }, onEnd: carrots(false) },
        { id: 'launch', name: 'BLAST OFF', lamp: 'ch2', image: 'art/chapters/launch.svg', intro: ['FIVE FOUR THREE TWO ONE', 'SHOOT THE ROCKET RAMP'], time: 90, shotScore: 3000, award: 30000,
          goals: [{ shot: 'ramp', count: 1, say: 'LAUNCH THE ROCKET' }], onStart: [{ ballSave: 4 }, { flash: 'all', dur: 1 }], onComplete: [{ extraBall: true }] },
        { id: 'bounce', name: 'MOON BOUNCE', lamp: 'ch3', image: 'art/chapters/bounce.svg', intro: ['LOW GRAVITY', 'BOUNCE ON THE BUMPERS'], time: 90, shotScore: 500, award: 25000,
          goals: [{ shot: 'bumper', count: 15, say: 'BOUNCE' }], onStart: [{ ballSave: 4 }] },
      ],
      finale: { id: 'party', name: 'MOON PARTY', lamp: 'finale', image: 'art/chapters/party.svg', intro: ['EVERYBODY HOP', 'TWO BALLS'], time: 60, multiball: 2,
        jackpot: { shots: ['ramp', 'burrow', 'bunny'], value: 35000, step: 5000 }, onStart: [{ ballSave: 15 }, { show: 'sparkle', dur: 3 }], every: { sec: 3, do: [{ flash: 'all', dur: 0.2 }] } },
    },
  },
  files: {
    'plugins/hop.js': `// Moon Bunnies' own plugin: confetti, a squeaky bunny, and a long ball save so nobody goes home sad.
export default {
  id: 'hop',
  name: 'Bunny Helpers',
  kind: 'feature',
  description: 'Every ball gets a long ball save, bumpers throw confetti and the bunny squeaks.',
  settings: [{ key: 'save', label: 'Ball save (s)', type: 'range', min: 0, max: 60, step: 4, default: 12 }],
  setup(api) {
    const colors = ['#ff8fc7', '#7de8ff', '#ffe14a', '#9dff7a', '#c9a2ff'];
    let n = 0;
    api.on('ball:launch', (e) => { if (!e.relaunch) api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + api.settings.save); });
    api.on('bumper', (e) => api.fx.burst(e.x, e.y, { color: colors[n++ % colors.length], count: 14, speed: 70, up: 60 }));
    api.audio.define('squeak', (a) => {
      a.tone({ f: 900, f2: 1900, dur: 0.09, gain: 0.16, type: 'square' });
      a.tone({ f: 1900, f2: 1100, dur: 0.12, gain: 0.12, type: 'square', t: 0.09 });
    });
    api.on('bash', (e) => {
      api.audio.play('squeak');
      api.fx.popup?.(e.x, e.y, 'BOOP!', { color: '#ff8fc7' });
    });
  },
};
`,
  },
};
