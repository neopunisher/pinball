// The machine that `npm run new` starts you off with, made to be played first and taken apart after. Below, the playfield that
// every bundled machine has; above, a ramp, a spinner lane, drop targets, bumpers and a captive ball; two chapters and an
// opening night. Its art is a plan of itself: the lines are 10 cm apart and carry the numbers that table.json uses.
import { doc, kit, backglass, picture } from './art/lib.mjs';
import { AUTHORS, L, LANE, layoutB, MAT, W } from './machines/lib.mjs';

const BLUE = '#0e3d6e';
const DEEP = '#07264a';
const LINE = '#cfe6ff';
const PEN = '#ff9d3c';
const FONT = '"Courier New", ui-monospace, monospace';

const table = () => layoutB({
  colors: { lane: '#ffd24a', drop: '#ff9d3c' },
  bumpers: [[17, 77], [35, 77], [26, 86]],
  center: (t) => {
    t.captives = [{ id: 'cap', x: 26, y: 57, angleDeg: 90, len: 7 }];
    t.lamps.push(
      { id: 'ch1', x: 21.5, y: 49.5, size: 1.25, shape: 'circle', color: '#4af0ff', group: 'story' },
      { id: 'ch2', x: 30.5, y: 49.5, size: 1.25, shape: 'circle', color: '#5aff8c', group: 'story' },
      { id: 'finale', x: 26, y: 50.5, size: 1.5, shape: 'star', color: '#ffe14a', group: 'story' },
    );
  },
});

// how a song is written down: see the top of src/core/music.js
const music = {
  bpm: 108, beats: 4, swing: 0.3, echo: 0.75,
  band: { lead: 'whistle', arp: 'guitar', bass: 'contrabass', drums: 'hands' },
  parts: {
    bench: {
      chords: 'I | IV',
      arp: '1 3 5 3',
      bass: '1 . . .',
      drums: { tick: '. x . x' },
    },
    work: {
      chords: 'I | I | IV | V | I | vi | IV V | I',
      lead: '1 1 2 3 | 5 - 3 - | 4 4 3 2 | 2 - - . | 1 1 2 3 | 6 - 5 3 | 4 3 2 7, | 1 - - .',
      arp: '. 3 . 5',
      bass: '1 . 5 .',
      drums: { kick: 'x . o .', tick: '. x . x' },
    },
    whistle: {
      chords: 'vi | iii | IV | I | vi | iii | IV | V',
      lead: '6 - 5 6 | 5 3 - . | 4 - 3 4 | 3 1 - . | 6 - 5 6 | 5 3 - . | 4 - 3 4 | 5 - - .',
      arp: '1 3 5 3',
      bass: '1 - 5 -',
      drums: { kick: 'x . . .', tick: '. x . x x' },
    },
    doors: {
      chords: 'IV | V | I | I',
      lead: "6 6 1' 6 | 7 - 2' - | 1' - - - | - - - .",
      bass: '1 . 5 . | 1 . 5 . | 1 - - - | .',
      drums: { kick: 'x . x . | x x x x | X . . . | .', tick: '. x . x | x x x x | . | .' },
    },
  },
  play: { wait: 'bench', play: 'work work whistle', chapter: 'whistle', multi: 'whistle doors', over: 'doors' }, // the checks ask for all five
};

const skin = (name) => ({
  emblem: 'gear',
  palette: { bg1: BLUE, bg2: DEEP, line: LINE, accent: PEN, accent2: '#4af0ff', text: '#f2f8ff', ui: PEN },
  playfield: { art: 'art/playfield.svg', font: FONT, glow: 0 },
  materials: MAT({ wall: { color: '#c9a36b', roughness: 0.6 }, cabinet: { color: '#a9793f', roughness: 0.6 }, bumperCap: { color: '#f2f8ff', roughness: 0.3, emissive: PEN }, rubber: { color: PEN, roughness: 0.8 }, sling: { color: PEN, roughness: 0.8 }, flipperRubber: { color: PEN } }),
  lighting: { background: ['#081220', '#1b2c44'], ambient: { color: '#ffffff', intensity: 0.4 }, key: { color: '#fff4e0', intensity: 1.2, pos: [-20, 90, 30] } },
  backbox: { title: name, art: 'art/backglass.svg', bg: DEEP, fg: LINE, font: FONT, frame: '#a9793f', display: { type: 'alpha', color: '#8fd0ff' } },
  sound: { style: 'em', root: 62, scale: 'major', bright: 1, reverb: 0.16, bumperPitch: 1, music },
});

const rules = {
  howTo: ['Knock the captive ball: a chapter.', 'Two drop targets light the next.', 'After both chapters it opens:', 'two balls, and jackpots.'],
  game: { balls: 3, replay: 300000, skill: { top1: 5000, top2: 15000, top3: 5000 } },
  shots: {
    ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'RAMP' },
    orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SPINNER LANE' },
    drops: { on: 'drop', lamp: 'shotDrops', name: 'DROP TARGETS' },
    captive: { on: 'captive', id: 'cap', lamp: 'shotCenter', name: 'CAPTIVE BALL' },
    bumper: { on: 'bumper', name: 'BUMPERS' },
  },
  story: {
    name: 'Opening Night',
    description: 'Knock the captive ball to begin a chapter, two drop targets to light the next. Plan it, build it, and the doors open.',
    start: 'captive',
    qualify: { shot: 'drops', count: 2, say: 'KNOCK THE CAPTIVE BALL' },
    chapters: [
      {
        id: 'plan', name: 'MEASURE TWICE', lamp: 'ch1', image: 'art/chapters/plan.svg', intro: ['THE PLAN COMES FIRST', 'RUN THE TAPE'], time: 50, shotScore: 2000, award: 30000,
        goals: [{ shot: 'orbit', count: 3, say: 'RUN THE TAPE' }],
        onStart: [{ gi: 0.6, color: '#4af0ff' }],
      },
      {
        id: 'build', name: 'CUT ONCE', lamp: 'ch2', image: 'art/chapters/build.svg', intro: ['TO THE WORKSHOP', 'TARGETS THEN THE RAMP'], time: 60, shotScore: 3000, award: 40000,
        goals: [{ shot: 'drops', count: 2, say: 'KNOCK OUT TWO PARTS' }, { shot: 'ramp', count: 1, say: 'CARRY THEM UP' }],
        onStart: [{ gi: 0.6, color: '#5aff8c' }, { ballSave: 10 }],
        onComplete: [{ extraBall: true }],
      },
    ],
    finale: {
      id: 'opening', name: 'OPENING NIGHT', lamp: 'finale', image: 'art/chapters/opening.svg', intro: ['THE DOORS ARE OPEN', 'TWO BALLS'], time: 60, multiball: 2,
      jackpot: { shots: ['ramp', 'captive', 'drops'], value: 50000, step: 10000 },
      onStart: [{ ballSave: 15 }, { show: 'sparkle', dur: 3 }],
      every: { sec: 4, do: [{ flash: 'all', dur: 0.2 }] },
    },
  },
};

const plugin = (id, name) => `// A plugin is for what rules.json cannot say. This one rings a bell when the captive ball reaches the end of its track.
// src/plugins/_template.js shows what else there is, and the game's own plugins beside it are examples to learn from.
export default {
  id: '${id}',
  name: ${JSON.stringify(name + ' extras').replace(/'/g, '’')},
  kind: 'feature',
  description: 'Rings a bell and pays a bonus when the captive ball goes all the way.',
  settings: [{ key: 'bonus', label: 'Bonus', type: 'range', min: 0, max: 10000, step: 500, default: 2500 }],
  setup(api) {
    api.audio.define('workbell', (a) => {
      a.bell({ f: 1320, dur: 1.2, gain: 0.2 });
      a.bell({ f: 1980, dur: 0.9, gain: 0.12, t: 0.12 });
    });
    api.on('captive:target', (e) => {
      api.audio.play('workbell');
      api.score.add(api.settings.bonus, 'workbell', { x: e.x, y: e.y });
      api.fx.burst(e.x, e.y, { color: '${PEN}', count: 20, speed: 70, up: 50 });
    });
  },
};
`;

// ---- art ---------------------------------------------------------------------------------------------------------
const pen = { stroke: LINE, strokeWidth: 0.16, fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' };
const type = (size, more) => ({ size, font: FONT, weight: 700, fill: LINE, ...more });

/** A line with an arrow head at both ends and its length written beside it. */
function measure(k, [x0, y0], [x1, y1], text, side = 1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const [ux, uy] = [(x1 - x0) / d, (y1 - y0) / d];
  const head = (x, y, s) => k.line([[x + s * (ux - uy * 0.4), y + s * (uy + ux * 0.4)], [x, y], [x + s * (ux + uy * 0.4), y + s * (uy - ux * 0.4)]], { ...pen, stroke: PEN });
  const turn = (Math.atan2(uy, ux) * 180) / Math.PI;
  return [k.line([[x0, y0], [x1, y1]], { ...pen, stroke: PEN }), head(x0, y0, 0.8), head(x1, y1, -0.8), k.text((x0 + x1) / 2 - uy * side, (y0 + y1) / 2 + ux * side, text, type(0.95, { fill: PEN, rot: turn > 90 || turn <= -90 ? turn + 180 : turn }))];
}

function playfield(T, name, author) {
  const k = kit(L);
  const grid = [];
  for (let v = 2; v < L; v += 2) if (v % 10) grid.push(k.line([[0, v], [W, v]], { ...pen, strokeWidth: 0.06, opacity: 0.22 }), v < W ? k.line([[v, 0], [v, L]], { ...pen, strokeWidth: 0.06, opacity: 0.22 }) : '');
  for (let v = 10; v < L; v += 10) {
    grid.push(k.line([[0, v], [W, v]], { ...pen, strokeWidth: 0.12, opacity: 0.45 }), k.text(1.4, v + 0.75, String(v), type(0.95)), k.text(LANE - 1.4, v + 0.75, String(v), type(0.95)));
    if (v < 50) grid.push(k.line([[v, 0], [v, L]], { ...pen, strokeWidth: 0.12, opacity: 0.45 }), ...[38.4, 91].map((y) => k.text(v + 0.9, y, String(v), type(0.95))));
  }
  const lamp = (id) => T.lamps.find((l) => l.id === id);
  const tag = (id, text, dy = 0, rot = 0) => { const l = lamp(id); return k.text(l.x, l.y - l.size - 1.1 + dy, text, type(1.05, { rot, fill: '#ffffff' })); };
  const cap = T.captives[0];
  return doc(W * 16, L * 16, `0 0 ${W} ${L}`, k.lin('paper', [[0, DEEP], [1, BLUE]]), [
    k.rect(0, 0, W, L, { fill: 'url(#paper)' }),
    grid,
    // each part as it would be drawn on a plan
    T.bumpers.map((b) => [k.circle(b.x, b.y, b.r + 0.5, pen), k.circle(b.x, b.y, b.r + 1.6, { ...pen, strokeDasharray: '0.9 0.6' }), k.line([[b.x - b.r - 2.6, b.y], [b.x + b.r + 2.6, b.y]], { ...pen, strokeDasharray: '1.6 0.4 0.4 0.4' }), k.line([[b.x, b.y - b.r - 2.6], [b.x, b.y + b.r + 2.6]], { ...pen, strokeDasharray: '1.6 0.4 0.4 0.4' })]),
    T.slings.map((s) => k.poly(s.tri, { ...pen, fill: LINE, fillOpacity: 0.14 })),
    T.ramps.map((r) => k.curve(r.path.map(([x, y]) => [x, y]), { ...pen, strokeWidth: 0.2, strokeDasharray: '1.2 0.8' })),
    T.drops.map((d) => k.line([d.a, d.b], { ...pen, strokeWidth: 0.5 })),
    T.rollovers.filter((r) => r.kind === 'toplane').map((r) => k.rect(r.x - 2.6, r.y - 5, 5.2, 9, { ...pen, rx: 2.6 })),
    k.rect(cap.x - 2.6, cap.y - 1.4, 5.2, cap.len + 5.4, { ...pen, rx: 0.6 }),
    measure(k, [cap.x + 4.4, cap.y], [cap.x + 4.4, cap.y + cap.len], `${cap.len}`, -1),
    [[T.bumpers[0], T.bumpers[1], 71], [T.flippers[0], T.flippers[1], 5.6]].map(([a, b, y]) => measure(k, [a.x, y], [b.x, y], String(Math.round((b.x - a.x) * 10) / 10))),
    // names
    tag('shotCenter', 'CAPTIVE BALL'), tag('shotOrbit', 'SPIN', -1), tag('shotRamp', 'RAMP', -0.6), tag('shotDrops', 'DROPS', -0.4),
    tag('ch1', 'PLAN'), tag('ch2', 'BUILD'), tag('finale', 'OPEN'), tag('jackpot', 'JACKPOT'), tag('extra', 'EXTRA BALL'), tag('save', 'SAVE'),
    ...['mult2', 'mult3', 'mult5'].map((id) => tag(id, id.slice(4) + 'X')),
    // who drew it
    k.rect(18, 13, 16, 4.2, { ...pen, fill: DEEP, fillOpacity: 0.6 }),
    k.text(26, 15.9, name.toUpperCase(), type(Math.min(1.5, 23 / name.length), { fill: '#ffffff' })),
    k.text(26, 14.1, `DRAWN BY ${author.toUpperCase()}`, type(Math.min(0.9, 23 / (author.length + 9)))),
  ]);
}

function glass(name) {
  const p = kit();
  const ink = { ...pen, strokeWidth: 3 };
  const grid = Array.from({ length: 25 }, (_, i) => p.line([[i * 42, 0], [i * 42, 660]], { ...ink, strokeWidth: 1, opacity: 0.2 }) + (i < 16 ? p.line([[0, i * 42], [1024, i * 42]], { ...ink, strokeWidth: 1, opacity: 0.2 }) : ''));
  return backglass(p.lin('paper', [[0, BLUE], [1, DEEP]]), [
    p.rect(0, 0, 1024, 660, { fill: 'url(#paper)' }),
    grid,
    // the machine from the side: cabinet, legs, backbox, plunger, ball. The display covers all that is lower than 340
    p.poly([[250, 270], [690, 206], [690, 300], [250, 314]], ink),
    p.poly([[690, 64], [760, 64], [760, 300], [690, 300]], ink),
    p.line([[268, 314], [268, 334], [292, 334], [292, 313]], ink), p.line([[720, 300], [720, 334], [744, 334], [744, 300]], ink),
    p.line([[250, 292], [214, 295]], { ...ink, stroke: PEN, strokeWidth: 6 }), p.circle(470, 212, 13, { ...ink, stroke: PEN }),
    p.line([[250, 254], [690, 190]], { ...ink, strokeDasharray: '14 9' }),
    p.text(512, 160, name.toUpperCase(), type(Math.min(96, 1250 / name.length), { fill: '#ffffff', stroke: DEEP, strokeWidth: 10, paintOrder: 'stroke' })),
    p.text(512, 46, 'YOUR ART GOES HERE: art/backglass.svg', type(22)),
  ]);
}

const CHAPTERS = {
  // a set square and a pencil
  plan: (p, ink) => [p.poly([[40, 206], [40, 60], [186, 206]], ink), p.poly([[74, 172], [74, 142], [104, 172]], ink), p.line([[222, 40], [120, 142], [108, 154]], { ...ink, stroke: PEN, strokeWidth: 20 })],
  // a hammer on a nail
  build: (p, ink) => [p.poly([[58, 70], [150, 40], [164, 82], [72, 112]], { ...ink, fill: LINE }), p.line([[116, 96], [160, 220]], { ...ink, stroke: PEN, strokeWidth: 18 }), p.line([[76, 128], [76, 216]], ink), p.line([[60, 128], [92, 128]], ink), p.line([[36, 216], [130, 216]], ink)],
  // a star between two curtains
  opening: (p, ink) => [p.star(128, 124, 62, { fill: PEN }), p.poly([[16, 26], [70, 26], [54, 130], [22, 230]], { ...ink, fill: LINE }), p.poly([[240, 26], [186, 26], [202, 130], [234, 230]], { ...ink, fill: LINE }), p.line([[10, 26], [246, 26]], { ...ink, strokeWidth: 14 })],
};

// ---- the files ---------------------------------------------------------------------------------------------------
const flat = (v) => (Array.isArray(v) ? `[${v.map(flat).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `"${k}": ${flat(x)}`).join(', ')} }` : JSON.stringify(v));
/** JSON that is pleasant to edit: whatever fits on a line stays on one. */
function write(v, pad = '') {
  const one = flat(v);
  if (!pad ? !v || typeof v !== 'object' : one.length + pad.length <= 130 || typeof v !== 'object') return one;
  const rows = Array.isArray(v) ? v.map((x) => write(x, pad + '  ')) : Object.entries(v).map(([k, x]) => `"${k}": ${write(x, pad + '  ')}`);
  const [a, b] = Array.isArray(v) ? '[]' : '{}';
  return `${a}\n${rows.map((r) => `${pad}  ${r}`).join(',\n')}\n${pad}${b}`;
}

/** The files of a new machine: Map(path → text). */
export function starter(id, name, author) {
  const T = table();
  const p = kit();
  const files = new Map();
  const json = (path, v) => files.set(path, write(v) + '\n');
  json('machine.json', {
    format: 1, id, name, version: '1.0.0', order: 50, theme: 'new', authors: [{ name: author }, ...AUTHORS.filter((a) => a.name !== author)], license: 'CC-BY-4.0',
    description: 'A plan of a table that opens tonight. Knock the captive ball to begin.', plugins: [`plugins/${id}.js`], builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  });
  json('physics.json', { tiltDeg: 6.5, flipper: { upSpeed: 37 }, bumper: { kick: 230 }, nudge: { strength: 26, gap: 3, calm: 2.5, warnings: 2 } });
  json('table.json', T);
  json('skin.json', skin(name));
  json('rules.json', rules);
  files.set(`plugins/${id}.js`, plugin(id, name));
  files.set('art/playfield.svg', playfield(T, name, author));
  files.set('art/backglass.svg', glass(name));
  for (const [c, draw] of Object.entries(CHAPTERS)) files.set(`art/chapters/${c}.svg`, picture('', [p.rect(0, 0, 256, 256, { fill: BLUE }), draw(p, { ...pen, strokeWidth: 9 })]));
  return files;
}
