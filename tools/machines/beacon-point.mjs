// BEACON POINT: moody, for grown-ups. A lighthouse keeper's long night.
import { layoutA, AUTHORS, MAT } from './lib.mjs';
import { lighthouse } from './toys.mjs';

export default {
  manifest: {
    format: 1, id: 'beacon-point', name: 'Beacon Point', version: '1.0.0', order: 10, theme: 'moody',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A lighthouse keeper, a storm and something large under the water. Three flippers, a wire rail across the table, a smuggler\'s tunnel and a magnet.',
    plugins: ['plugins/beacon.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.8, saucer: { captureSpeed: 260 }, flipper: { upSpeed: 37 }, nudge: { strength: 26 }, magnet: { strength: 2900, hold: 1.3, fling: 190 } },
  // S O S brings up a lifebuoy: a post between the flippers
  table: { ...layoutA({
    colors: { lane: '#ffd24a', flash: '#dff3ff', flash2: '#ffd27a', magnet: '#35e0c8', drop: '#ff7a59', tunnel: '#5affea', story: ['#ffd24a', '#9fd8ff', '#ff7a59', '#35e0c8', '#c9a2ff'] },
    toy: () => [lighthouse(4.6, 103.6)],
  }), popups: [{ id: 'buoy', x: 26, y: 7.6, r: 0.9, secs: 15 }] },
  skin: {
    emblem: 'anchor',
    palette: { bg1: '#0d2a44', bg2: '#06131f', line: '#f3e2b3', accent: '#ffc94a', accent2: '#ff6a4d', text: '#fdf3d7', ui: '#ffc94a' },
    playfield: { art: 'art/playfield.svg', font: 'Georgia, serif', glow: 0 },
    materials: MAT({ wall: { color: '#5a4030', roughness: 0.7, finish: 'planks' }, cabinet: { color: '#10202e', roughness: 0.5 }, rubber: { color: '#16181c', roughness: 0.85 }, sling: { color: '#f1ede2', roughness: 0.7 }, flipperRubber: { color: '#d8262c' }, bumperCap: { color: '#f5efe0', roughness: 0.3, emissive: '#ffb02e' }, bumperRing: { color: '#ffc94a' }, target: { color: '#ffc94a', roughness: 0.4, emissive: '#ff9a00' }, dropTarget: { color: '#ff6a4d', roughness: 0.45 }, ramp: { color: '#bfe9ff', roughness: 0.08, metalness: 0.2, opacity: 0.45 } }),
    lighting: {
      background: ['#02050b', '#0a1420'], exposure: 0.9, env: 0.4,
      ambient: { color: '#b9d4ff', intensity: 0.38 }, key: { color: '#e8f1ff', intensity: 1.25, pos: [-24, 90, 34] },
      lights: [{ color: '#ffb35a', intensity: 110, pos: [24, 80, 16], distance: 70 }, { color: '#35e0c8', intensity: 70, pos: [26, 49, 12], distance: 45 }, { color: '#7fb6ff', intensity: 60, pos: [26, 20, 16], distance: 60 }],
      bloom: { strength: 0.32, radius: 0.55, threshold: 0.95 },
    },
    backbox: { title: 'BEACON POINT', art: 'art/backglass.svg', bg: '#07131f', fg: '#ffc94a', font: 'Georgia, serif', frame: '#8a6a2a', display: { type: 'alpha', color: '#ff9a2e' } },
    sound: { style: 'em', root: 57, scale: 'minor', bright: 0.9, reverb: 0.3, bumperPitch: 0.85 },
  },
  rules: {
    howTo: ['The cave starts a chapter.', 'S-O-S targets and flags light the next.', 'Make its shots before the time runs out.', 'After five chapters comes the Great Storm.'],
    game: { balls: 3, replay: 260000, skill: { top1: 5000, top2: 25000, top3: 25000 } },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'CLIMB THE STAIRS' },
      scoop: { on: 'hole', id: 'scoop', lamp: 'shotScoop', name: 'THE CAVE' },
      saucer: { on: 'kicker', id: 'saucer', lamp: 'shotSaucer', name: 'THE LANTERN ROOM' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SOUND THE HORN' },
      drop: { on: 'drop', lamp: 'shotDrops', name: 'SIGNAL S O S' },
      signal: { on: 'standup', name: 'SIGNAL FLAGS' },
      bumper: { on: 'bumper', name: 'RIDE THE SWELL' },
      grab: { on: 'magnet', phase: 'grab', name: 'THE KRAKEN' },
    },
    story: {
      name: 'The Long Night',
      description: 'Shoot the cave to start a chapter and finish its goals before the clock runs out. Three hits on S-O-S or the signal flags light the next one. Five chapters, then the storm.',
      start: 'scoop',
      qualify: { shot: ['drop', 'signal'], count: 3, say: 'THE CAVE IS LIT' },
      chapters: [
        { id: 'lamp', name: 'LIGHT THE LAMP', lamp: 'ch1', image: 'art/chapters/lamp.svg', intro: ['THE LAMP IS OUT', 'CLIMB THE STAIRS'], time: 50, shotScore: 5000, award: 50000,
          goals: [{ shot: 'ramp', count: 2, say: 'CLIMB THE STAIRS' }],
          onStart: [{ gi: 0.3, color: '#3a66ff' }], onComplete: [{ gi: 1 }, { show: 'radial', x: 42, y: 79, dur: 1.6 }] },
        { id: 'fog', name: 'FOG BANK', lamp: 'ch2', image: 'art/chapters/fog.svg', intro: ['SHIPS ARE BLIND', 'SOUND THE HORN'], time: 45, shotScore: 600, award: 40000,
          goals: [{ shot: 'orbit', count: 18, say: 'SOUND THE HORN' }],
          onStart: [{ gi: 0.45, color: '#cfe3ee' }, { sound: 'foghorn' }], onComplete: [{ extraBall: true }], every: { sec: 9, do: [{ sound: 'foghorn' }] } },
        { id: 'ship', name: 'SHIP IN DISTRESS', lamp: 'ch3', image: 'art/chapters/ship.svg', intro: ['S O S', 'KNOCK DOWN THE SIGNALS'], time: 55, shotScore: 4000, award: 60000,
          goals: [{ shot: 'drop', count: 3, say: 'ANSWER S O S' }],
          onStart: [{ gi: 0.6, color: '#ff6a4d' }, { flash: 'all', dur: 1 }] },
        { id: 'kraken', name: 'THE KRAKEN', lamp: 'ch4', image: 'art/chapters/kraken.svg', intro: ['SOMETHING HAS THE BALL', 'BREAK FREE'], time: 50, shotScore: 7500, award: 75000,
          goals: [{ shot: 'grab', count: 2, say: 'FEED THE KRAKEN' }, { shot: 'ramp', count: 1, say: 'ESCAPE UP THE STAIRS' }],
          onStart: [{ magnet: 'magnet', on: true }, { gi: 0.35, color: '#1fd6b8' }], onShot: { grab: [{ shake: 1.2 }, { flash: 'slings', dur: 0.8 }, { score: 5000 }] } },
        { id: 'smugglers', name: 'SMUGGLERS', lamp: 'ch5', image: 'art/chapters/smugglers.svg', intro: ['LANTERNS ON THE CLIFF', 'UP TO THE LANTERN ROOM'], time: 55, shotScore: 6000, award: 80000,
          goals: [{ shot: 'saucer', count: 1, say: 'UP TO THE LANTERN' }, { shot: 'orbit', count: 6, say: 'RAISE THE ALARM' }],
          onStart: [{ gi: 0.4, color: '#c9a2ff' }] },
      ],
      finale: { id: 'storm', name: 'THE GREAT STORM', lamp: 'finale', image: 'art/chapters/storm.svg', intro: ['ALL HANDS', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'scoop', 'saucer'], value: 40000, step: 5000 },
        onStart: [{ gi: 0.5, color: '#9fc4ff' }, { sound: 'thunder' }, { ballSave: 20 }], every: { sec: 3.5, do: [{ flash: 'all', dur: 0.35 }, { sound: 'thunder' }, { shake: 0.5 }] }, onEnd: [{ gi: 1 }] },
    },
  },
  files: {
    'plugins/beacon.js': `// Beacon Point's own plugin: the lighthouse beam that sweeps the table, and the sounds of the place.
export default {
  id: 'beacon',
  name: 'Lighthouse Beam',
  kind: 'animation',
  description: 'A beam sweeps the table from the lighthouse; it burns brighter once the lamp chapter is done. S O S brings up a lifebuoy between the flippers. Adds the foghorn and thunder.',
  settings: [{ key: 'speed', label: 'Sweep speed', type: 'range', min: 0.1, max: 2, step: 0.1, default: 0.6 }],
  setup(api) {
    const T = api.THREE;
    const beam = new T.SpotLight('#ffe6a8', 0, 150, 0.2, 0.6, 1.2);
    const target = new T.Object3D();
    beam.position.copy(api.pos(4.6, 103.6, 15));
    beam.target = target;
    api.addObject(beam);
    api.addObject(target);
    let lit = 0.35;
    api.on('chapter', (e) => { if (e.id === 'lamp' && e.phase === 'complete') lit = 1; });
    api.on('game:start', () => { lit = 0.35; });
    api.on('bank:complete', () => {
      if (api.state.tilted) return;
      api.part('buoy').on();
      api.hud.message('LIFEBUOY  15 SECONDS', 1600, 2);
    });
    api.onFrame(({ t }) => {
      const a = -0.25 - (0.5 + 0.5 * Math.sin(t * api.settings.speed)) * 1.25;
      target.position.copy(api.pos(4.6 + Math.cos(a) * 70, 103.6 + Math.sin(a) * 70, 0));
      beam.intensity = 1100 * lit;
    });
    api.audio.define('foghorn', (a) => {
      a.tone({ f: a.note(5, -2), dur: 1.5, gain: 0.2, type: 'sawtooth', a: 0.15, curve: 'lin' });
      a.tone({ f: a.note(2, -1), dur: 1.5, gain: 0.16, type: 'sawtooth', a: 0.15, curve: 'lin' });
      a.tone({ f: a.note(3, -2), dur: 1.2, gain: 0.2, type: 'sawtooth', a: 0.1, t: 1.3, curve: 'lin' });
    });
    api.audio.define('thunder', (a) => {
      a.noise({ dur: 0.06, gain: 0.5, type: 'highpass', f: 1800 });
      a.noise({ dur: 1.8, gain: 0.35, type: 'lowpass', f: 320, f2: 60, a: 0.03, body: 0.6 });
      a.noise({ dur: 0.9, gain: 0.55, f: 800, f2: 260, q: 0.6, a: 0.03 });
      a.noise({ dur: 1.1, gain: 0.4, f: 420, f2: 240, q: 0.7, a: 0.15, t: 0.5 });
    });
  },
};
`,
  },
};
