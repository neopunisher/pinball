// HOLLOW MANOR: the scary one. Layout A mirrored, ghost bash toy, dot-matrix display.
import { layoutA, AUTHORS, MAT } from './lib.mjs';
import { ghost, tombstone } from './toys.mjs';

// it stands in its door until somebody makes it angry, then it drifts about in front of the house
const G = ghost(28.5, 74.5);

export default {
  manifest: {
    format: 1, id: 'hollow-manor', name: 'Hollow Manor', version: '1.0.0', order: 20, theme: 'scary',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A house that does not want you in it. Staircase ramp, a crypt that swallows the ball, a poltergeist magnet and a ghost you can hit.',
    plugins: ['plugins/haunt.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.2, saucer: { captureSpeed: 260 }, bumper: { kick: 200 }, sling: { kick: 215 }, magnet: { strength: 3300, hold: 1.6, fling: 210 } },
  table: (() => {
    const t = layoutA({
      flip: true,
      colors: { lane: '#b6ff5a', flash: '#b6ff5a', flash2: '#c59bff', magnet: '#b6ff5a', drop: '#c59bff', tunnel: '#b6ff5a', story: ['#b6ff5a', '#c59bff', '#ff5a7a', '#7de8ff', '#ffb347'] },
      bumpers: [[17, 84], [31, 82.5]],
      toy: () => [tombstone(4.6, 103.6), tombstone(51.4, 103.6)],
    });
    t.movers = [{ id: G.id, path: [[G.x, G.y], [35.5, 67.5], [25.5, 65]], r: G.r, secs: 9, on: false, points: G.points, parts: G.parts, gait: 'drift', slot: false }];
    return t;
  })(),
  skin: {
    emblem: 'skull',
    palette: { bg1: '#1a0f2b', bg2: '#07040d', line: '#b6ff5a', accent: '#b6ff5a', accent2: '#c59bff', text: '#ece6ff', ui: '#b6ff5a' },
    playfield: { art: 'art/playfield.svg', font: 'Georgia, serif', glow: 0 },
    materials: MAT({ wall: { color: '#57506a', roughness: 0.9, finish: 'stone' }, cabinet: { color: '#0d0814', roughness: 0.5 }, rail: { color: '#aeb4c2', roughness: 0.25, metalness: 1 }, plastic: { color: '#3a2a55', roughness: 0.35 }, rubber: { color: '#101014', roughness: 0.85 }, post: { color: '#d9d2ee', roughness: 0.6 }, sling: { color: '#6b3fa0', roughness: 0.7, emissive: '#3d1f66' }, flipper: { color: '#e9e4f5', roughness: 0.4 }, flipperRubber: { color: '#7dff5a' }, bumperBody: { color: '#120c1c', roughness: 0.4, metalness: 0.6 }, bumperCap: { color: '#d9ffd0', roughness: 0.3, emissive: '#66ff3a' }, bumperRing: { color: '#b6ff5a' }, target: { color: '#c59bff', roughness: 0.4, emissive: '#8a4dff' }, dropTarget: { color: '#8a94a6', roughness: 0.8 }, ramp: { color: '#c9a8ff', roughness: 0.08, metalness: 0.2, opacity: 0.42 } }),
    lighting: {
      background: ['#020104', '#0c0714'], exposure: 0.9, env: 0.3,
      ambient: { color: '#b9a6ff', intensity: 0.3 }, key: { color: '#cfd6ff', intensity: 1.0, pos: [22, 90, 30] },
      lights: [{ color: '#8cff4a', intensity: 120, pos: [26, 80, 14], distance: 60 }, { color: '#9b5cff', intensity: 110, pos: [26, 48, 14], distance: 55 }, { color: '#9b5cff', intensity: 70, pos: [26, 18, 16], distance: 55 }],
      bloom: { strength: 0.5, radius: 0.6, threshold: 0.9 },
    },
    backbox: { title: 'HOLLOW MANOR', art: 'art/backglass.svg', bg: '#07040d', fg: '#b6ff5a', font: 'Georgia, serif', frame: '#3a2a55', display: { type: 'dmd', color: '#ff7a1f' } },
    sound: { style: 'synth', root: 50, scale: 'minor', bright: 0.8, reverb: 0.42, bumperPitch: 0.7 },
  },
  rules: {
    howTo: ['The crypt starts a chapter.', 'Headstones and candles open it again.', 'Make its shots before the time runs out.', 'After five chapters the house wakes.'],
    game: { balls: 3, replay: 380000, skill: { top1: 5000, top2: 25000 } },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'UP THE STAIRCASE' },
      scoop: { on: 'hole', id: 'scoop', lamp: 'shotScoop', name: 'THE CRYPT' },
      saucer: { on: 'kicker', id: 'saucer', lamp: 'shotSaucer', name: 'THE ATTIC' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'RATTLE THE CHAINS' },
      drop: { on: 'drop', lamp: 'shotDrops', name: 'TOPPLE THE HEADSTONES' },
      candle: { on: 'standup', name: 'SNUFF THE CANDLES' },
      ghost: { on: 'mover', id: 'ghost', name: 'HIT THE GHOST' },
      grab: { on: 'magnet', phase: 'grab', name: 'POLTERGEIST' },
    },
    story: {
      name: 'One Night in the Manor',
      description: 'The crypt starts a chapter. Three hits on the headstones or the candles open it again. Survive all five and the house comes for you.',
      start: 'scoop',
      qualify: { shot: ['drop', 'candle'], count: 3, say: 'THE CRYPT IS OPEN' },
      chapters: [
        { id: 'knock', name: 'KNOCK KNOCK', lamp: 'ch1', image: 'art/chapters/knock.svg', intro: ['NOBODY HOME', 'HIT THE GHOST'], time: 45, shotScore: 4000, award: 40000,
          goals: [{ shot: 'ghost', count: 3, say: 'HIT THE GHOST' }], onStart: [{ part: 'ghost', on: true }, { gi: 0.3, color: '#7dff5a' }], onEnd: [{ part: 'ghost', on: false }] },
        { id: 'stairs', name: 'THE STAIRCASE', lamp: 'ch2', image: 'art/chapters/stairs.svg', intro: ['IT GOES UP', 'DOES IT COME DOWN'], time: 50, ordered: true, shotScore: 6000, award: 55000,
          goals: [{ shot: 'ramp', count: 1, say: 'UP THE STAIRCASE' }, { shot: 'saucer', count: 1, say: 'HIDE IN THE ATTIC' }], onStart: [{ gi: 0.3, color: '#9b5cff' }] },
        { id: 'chains', name: 'RATTLING CHAINS', lamp: 'ch3', image: 'art/chapters/chains.svg', intro: ['SOMETHING IS DRAGGING', 'RATTLE THEM BACK'], time: 45, shotScore: 700, award: 45000,
          goals: [{ shot: 'orbit', count: 16, say: 'RATTLE THE CHAINS' }], onStart: [{ gi: 0.4, color: '#7de8ff' }], onComplete: [{ extraBall: true }], every: { sec: 6, do: [{ flash: 'top', dur: 0.3 }] } },
        { id: 'polter', name: 'POLTERGEIST', lamp: 'ch4', image: 'art/chapters/polter.svg', intro: ['THE BALL MOVES ITSELF', 'LET IT TAKE YOU'], time: 50, shotScore: 8000, award: 80000,
          goals: [{ shot: 'grab', count: 3, say: 'LET IT TAKE YOU' }],
          onStart: [{ magnet: 'magnet', on: true }, { gi: 0.25, color: '#ff3a5a' }], onShot: { grab: [{ shake: 1.4 }, { flash: 'all', dur: 0.6 }] } },
        { id: 'crypt', name: 'THE CRYPT', lamp: 'ch5', image: 'art/chapters/crypt.svg', intro: ['DOWN YOU GO', 'FIND THE WAY OUT'], time: 55, ordered: true, shotScore: 7000, award: 90000,
          goals: [{ shot: 'scoop', count: 1, say: 'INTO THE CRYPT' }, { shot: 'ramp', count: 1, say: 'RUN UPSTAIRS' }], onStart: [{ gi: 0.3, color: '#b6ff5a' }] },
      ],
      finale: { id: 'midnight', name: 'MIDNIGHT', lamp: 'finale', image: 'art/chapters/midnight.svg', intro: ['THE HOUSE WAKES', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'scoop', 'saucer', 'ghost'], value: 20000, step: 1500 },
        onStart: [{ part: 'ghost', on: true }, { gi: 0.4, color: '#ff3a5a' }, { ballSave: 20 }, { sound: 'organ' }], every: { sec: 4, do: [{ flash: 'all', dur: 0.3 }, { magnet: 'magnet', on: true }] }, onEnd: [{ part: 'ghost', on: false }, { gi: 1 }] },
    },
  },
  files: {
    'plugins/haunt.js': `// Hollow Manor's own plugin: flickering house lights, a pipe organ, and a ghost that gets angrier.
export default {
  id: 'haunt',
  name: 'Haunting',
  kind: 'animation',
  description: 'House lights flicker now and then, the ghost shrieks when hit, and a pipe organ plays the stings.',
  settings: [{ key: 'flicker', label: 'Flicker every (s)', type: 'range', min: 4, max: 40, step: 1, default: 14 }],
  setup(api) {
    let next = 8;
    const own = () => api.own(() => ({ hits: 0 })); // every player angers their own ghost
    // a chapter brings its own light, also one that begins in the middle of a flicker
    const house = (level) => { if (!api.game.story) api.lights.gi(level); };
    api.onFrame(({ t }) => {
      if (t < next || api.state.mode !== 'play' || api.game.story) return;
      next = t + api.settings.flicker * (0.6 + Math.random() * 0.8);
      house(0.15);
      api.lights.flash('top', 0.25);
      api.after(0.12, () => house(0.8));
      api.after(0.22, () => house(0.2));
      api.after(0.45, () => house(1));
    });
    api.audio.define('organ', (a) => {
      for (let i = 0; i < 4; i++) for (const oct of [0, 1]) a.tone({ f: a.chord(i, oct), type: 'square', dur: 1.8, gain: 0.05, t: i * 0.02, a: 0.04, curve: 'lin' });
    });
    api.audio.define('shriek', (a, p) => {
      a.tone({ f: 500 + (p.n || 0) * 90, f2: 1500 + (p.n || 0) * 160, dur: 0.35, gain: 0.12, type: 'sawtooth' });
      a.noise({ dur: 0.3, gain: 0.3, type: 'bandpass', f: 2600, q: 6 });
    });
    api.on('mover', (e) => {
      if (e.id !== 'ghost' || api.state.tilted) return;
      const hits = ++own().hits;
      api.audio.play('shriek', { n: hits % 5 });
      api.fx.burst(e.x, e.y, { color: '#b6ff5a', count: 26, speed: 80, up: 50 });
      if (hits % 5 === 0) {
        api.score.add(10000, 'ghost', { x: e.x, y: e.y });
        api.hud.message('GHOST BUSTED  10,000', 1800, 3);
        api.lights.flash('all', 0.5);
      }
    });
    return () => house(1); // switched off in the middle of a flicker
  },
};
`,
  },
};
