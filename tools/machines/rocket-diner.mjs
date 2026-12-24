// ROCKET DINER: the fun one. Chrome, burgers, a jukebox saucer and a milkshake-mixer magnet.
import { storyRing, layoutB, AUTHORS, MAT } from './lib.mjs';
import { burger, shake } from './toys.mjs';

export default {
  manifest: {
    format: 1, id: 'rocket-diner', name: 'Rocket Diner', version: '1.0.0', order: 40, theme: 'fun',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'Open all night at the edge of the galaxy. Fast table: a jukebox saucer, a burger to bash, a mixer magnet and a wire-rail ramp over the counter.',
    plugins: ['plugins/jukebox.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.9, saucer: { captureSpeed: 450 }, flipper: { upSpeed: 39, upAccel: 4200 }, bumper: { kick: 200 }, sling: { kick: 220 }, nudge: { strength: 30 }, magnet: { strength: 3400, captureSpeed: 300, hold: 0.9, fling: 240 } },
  table: layoutB({
    flip: true,
    guides: true,
    colors: { lane: '#28d7d0', flash: '#ffffff', flash2: '#ff4d6d', drop: '#ffc928', magnet: '#ff4d6d', story: ['#ff4d6d', '#28d7d0', '#ffc928', '#ff9d2e', '#c9a2ff'] },
    bumpers: [[24.5, 78], [36.5, 78], [30.5, 68.5]],
    magnet: [26, 57, 10],
    center: (t) => {
      // the arch of the jukebox stops the ball over the saucer, which kicks it out to the left flipper
      t.walls.push({ id: 'jukebox', mat: 'metal', pts: [[21.9, 43.4], { arc: [26, 46.4, 4.1, 180, 0, 16] }, [30.1, 43.4]] });
      t.posts.push({ id: 'juke1', x: 21.9, y: 43.4, r: 0.5, mat: 'metal' }, { id: 'juke2', x: 30.1, y: 43.4, r: 0.5, mat: 'metal' });
      t.kickers.push({ id: 'saucer', x: 26, y: 46, r: 2.5, hold: 0.9, eject: { angleDeg: 258.5, speed: 170, spread: 0.08 } });
      t.lamps.push(
        ...storyRing(26, 57, 6.4, ['#ff4d6d', '#28d7d0', '#ffc928', '#ff9d2e'], { chapters: 4, finale: -18 }), // below it is the saucer
      );
      t.lamps.find((l) => l.id === 'shotCenter').y = 36.6;
      // the bowl of the mixer, round the magnet: it turns while the mixer runs, and on the dance floor
      t.discs = [{ id: 'mixer', x: 26, y: 57, r: 4.8, speed: 24, on: false, points: 100 }];
    },
    toys: (X) => [burger(X(13.5), 63), shake(4.6, 103.6), shake(51.4, 103.6)].map((t, i) => ({ ...t, id: t.id + (i || '') })),
  }),
  skin: {
    emblem: 'atom',
    palette: { bg1: '#0e3a4a', bg2: '#071e2a', line: '#ffffff', accent: '#ff4d6d', accent2: '#28d7d0', text: '#fff8ec', ui: '#28d7d0' },
    playfield: { art: 'art/playfield.svg', font: '"Arial Black", Impact, system-ui, sans-serif', glow: 0 },
    materials: MAT({ wall: { color: '#8c939b', roughness: 0.5, metalness: 0.9, finish: 'quilt', grain: 1.7 }, cabinet: { color: '#c21f3c', roughness: 0.35 }, plastic: { color: '#fff8ec', roughness: 0.3 }, rubber: { color: '#ffffff', roughness: 0.8 }, sling: { color: '#28d7d0', roughness: 0.6 }, flipper: { color: '#ff4d6d', roughness: 0.35 }, flipperRubber: { color: '#ffffff' }, bumperBody: { color: '#dfe4ea', roughness: 0.2, metalness: 1 }, bumperCap: { color: '#ff4d6d', roughness: 0.25, emissive: '#ff1f48' }, bumperRing: { color: '#28d7d0' }, target: { color: '#28d7d0', roughness: 0.4, emissive: '#10a39d' }, dropTarget: { color: '#ffc928', roughness: 0.45 }, ramp: { color: '#aef6f2', roughness: 0.06, metalness: 0.2, opacity: 0.45 } }),
    lighting: {
      background: ['#04121a', '#0b2a36'], exposure: 0.78, env: 0.45,
      ambient: { color: '#e8fbff', intensity: 0.3 }, key: { color: '#ffffff', intensity: 1.05, pos: [-20, 92, 30] },
      lights: [{ color: '#ff4d6d', intensity: 60, pos: [26, 74, 16], distance: 70 }, { color: '#28d7d0', intensity: 55, pos: [26, 30, 16], distance: 60 }],
      bloom: { strength: 0.25, radius: 0.5, threshold: 0.96 },
    },
    backbox: { title: 'ROCKET DINER', art: 'art/backglass.svg', bg: '#071e2a', fg: '#ff4d6d', font: '"Arial Black", Impact, sans-serif', frame: '#dfe4ea', panel: 'rgba(7,30,42,0.9)', display: { type: 'reels' } },
    sound: { style: 'em', root: 60, scale: 'pent', bright: 1.15, reverb: 0.16, bumperPitch: 1.1 },
  },
  rules: {
    howTo: ['The jukebox starts a rush.', 'Orders and targets light the next one.', 'Serve it before the time runs out.', 'After four rushes it is closing time.'],
    game: { balls: 3, replay: 400000, laneChange: false, skill: { top1: 10000, top2: 20000 } },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'OVER THE COUNTER' },
      saucer: { on: 'kicker', id: 'saucer', lamp: 'shotCenter', name: 'THE JUKEBOX' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SPIN THE STOOLS' },
      drop: { on: 'drop', lamp: 'shotDrops', name: 'TAKE THE ORDERS' },
      stool: { on: 'standup', name: 'SEAT THE GUESTS' },
      burger: { on: 'bash', id: 'burger', name: 'FLIP THE BURGER' },
      bumper: { on: 'bumper', name: 'RING THE BELL' },
      grab: { on: 'magnet', phase: 'grab', name: 'THE MIXER' },
    },
    story: {
      name: 'The Night Shift',
      description: 'Drop a coin in the jukebox to start a rush. Take three orders, or seat the guests, to line up the next. Four rushes, then closing time.',
      start: 'saucer',
      qualify: { shot: ['drop', 'stool'], count: 3, say: 'JUKEBOX IS LIT' },
      chapters: [
        { id: 'breakfast', name: 'BREAKFAST RUSH', lamp: 'ch1', image: 'art/chapters/breakfast.svg', intro: ['ORDER UP', 'FLIP THREE BURGERS'], time: 50, shotScore: 4000, award: 40000,
          goals: [{ shot: 'burger', count: 3, say: 'FLIP THE BURGER' }], onStart: [{ gi: 0.8, color: '#ffc928' }] },
        { id: 'shakes', name: 'SHAKE IT UP', lamp: 'ch2', image: 'art/chapters/shakes.svg', intro: ['THE MIXER IS ON', 'GET MIXED TWICE'], time: 45, shotScore: 8000, award: 60000,
          goals: [{ shot: 'grab', count: 2, say: 'INTO THE MIXER' }], onStart: [{ magnet: 'magnet', on: true }, { part: 'mixer', on: true }, { gi: 0.55, color: '#ff8fc7' }], onComplete: [{ extraBall: true }], onEnd: [{ part: 'mixer', on: false }], onShot: { grab: [{ shake: 1 }, { flash: 'slings', dur: 0.6 }] } },
        { id: 'delivery', name: 'SPACE DELIVERY', lamp: 'ch3', image: 'art/chapters/delivery.svg', intro: ['TABLE NINE IS ON MARS', 'OVER THE COUNTER'], time: 50, ordered: true, shotScore: 6000, award: 70000,
          goals: [{ shot: 'ramp', count: 1, say: 'OVER THE COUNTER' }, { shot: 'orbit', count: 6, say: 'SPIN THE STOOLS' }], onStart: [{ gi: 0.5, color: '#28d7d0' }] },
        { id: 'dance', name: 'DANCE FLOOR', lamp: 'ch4', image: 'art/chapters/dance.svg', intro: ['TURN IT UP', 'SIX BUMPER HITS'], time: 45, shotScore: 800, award: 50000,
          goals: [{ shot: 'bumper', count: 6, say: 'DANCE' }], onStart: [{ part: 'mixer', on: true }, { gi: 0.45, color: '#c9a2ff' }], every: { sec: 1.2, do: [{ show: 'chase', dur: 1.2, hz: 8 }] }, onEnd: [{ part: 'mixer', on: false }] },
      ],
      finale: { id: 'closing', name: 'CLOSING TIME', lamp: 'finale', image: 'art/chapters/closing.svg', intro: ['LAST CALL', 'LIT SHOTS ARE JACKPOTS'], time: 55, multiball: 3,
        jackpot: { shots: ['ramp', 'saucer', 'burger'], value: 30000, step: 5000 }, onStart: [{ ballSave: 18 }, { part: 'mixer', on: true }, { gi: 0.7, color: '#ff4d6d' }], every: { sec: 2.5, do: [{ flash: 'all', dur: 0.25 }, { show: 'sparkle', dur: 1 }] }, onEnd: [{ part: 'mixer', on: false }, { gi: 1 }] },
    },
  },
  files: {
    'plugins/jukebox.js': `// Rocket Diner's own plugin: the jukebox. Each saucer shot outside a rush plays a tune and pays a tip.
const TUNES = [[0, 1, 2, 3, 2, 1, 0, 2], [2, 2, 3, 4, 4, 3, 2, 1], [0, 2, 4, 2, 0, 2, 4, 5], [4, 3, 2, 1, 0, 1, 2, 0]]; // up and down the chord of the moment
export default {
  id: 'jukebox',
  name: 'Jukebox',
  kind: 'feature',
  description: 'The saucer plays a tune and pays a growing tip.',
  setup(api) {
    const own = () => api.own(() => ({ plays: 0 })); // every player's tips grow by themselves
    api.audio.define('tune', (a, p) => {
      const notes = TUNES[(p.n || 0) % TUNES.length];
      notes.forEach((n, i) => {
        const t = a.step(i, 0.13);
        a.tone({ f: a.chord(n, 1, t), type: 'triangle', dur: 0.2, gain: 0.2, t });
        if (i % 2 === 0) a.tone({ f: a.chord(n, -1, t), type: 'sawtooth', dur: 0.26, gain: 0.09, t });
      });
    });
    api.on('kicker', (e) => {
      if (api.game.story || e.handled || api.state.tilted) return;
      const plays = own().plays++;
      const tip = 2000 + plays * 1000;
      api.physics.holdKicker(e.id, 1.1);
      api.audio.play('tune', { n: plays });
      api.score.add(tip, 'jukebox', { x: e.x, y: e.y });
      api.hud.message('JUKEBOX TIP ' + tip.toLocaleString(), 1500, 2);
      api.lamps.show('chase', { dur: 1.2, hz: 9 });
    });
  },
};
`,
  },
};
