// WHAT'S UNDER THE QUILT?: a child's bed after lights out. Something friendly lives under the patchwork and carries balls about.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';

const C = { night: '#1c2550', navy: '#2c3a78', cream: '#f0dfb8', rose: '#d9667e', mint: '#6fc2a6', sky: '#79aee6', sun: '#ffcb5c', plum: '#7a4f9c', wood: '#b9824d', dark: '#6b4327', lump: '#9a7fd6' };

// ---- figures ---------------------------------------------------------------

const UP = Math.PI / 2; // turns a piece that lies so that it faces the player
const DECK = -0.5;
const neat = (v) => JSON.parse(JSON.stringify(v, (_, n) => (typeof n === 'number' ? Math.round(n * 1000) / 1000 : n)));
const both = (p) => [-1, 1].map((m) => ({ ...p, at: [p.at[0] * m, p.at[1], p.at[2]], ...(p.rot && { rot: [p.rot[0], p.rot[1] * m, p.rot[2] * m] }) }));
const ball = (size, at, more) => ({ shape: 'sphere', size, at, ...more });
const FUR = { color: '#a78be0', finish: 'fur', grain: 1.3, roughness: 0.9 };
const SOFT = { color: '#f3dfc0', finish: 'fur', grain: 1.6, roughness: 0.9 };
const INK = { color: '#231a33', roughness: 0.15 };
const SHINE = { color: '#ffffff', emissive: '#ffffff', glow: 0.7 };
const PINE = { color: C.wood, finish: 'planks', roughness: 0.6 };
const PAINTED = { finish: 'plastic', roughness: 0.42 };
const BRASS = { color: '#e3b052', metalness: 1, roughness: 0.26 };

/** The Lump, as far as it ever comes out: a round head with a nightcap, two paws on the headboard, and one that waves. */
const lumpHead = () => neat({
  id: 'face', x: 25, y: 106.2, z: 3.4, scale: 1.2, hum: 0, pose: 'rest',
  nodes: [{
    id: 'body', at: [0, 0, -0.8], rot: [-0.55, 0, 0], move: [{ bob: 0.16, sec: 3.4 }, { look: 'ball', most: 0.35, sec: 0.8 }],
    parts: [
      ball([4.1, 2.7, 3.7], [0, 0, 0], FUR), ball([2.1, 0.9, 1.35], [0, -2.1, -0.95], SOFT),
      ...both(ball([1.15, 0.7, 1.15], [3.1, 0.3, 2.6], FUR)), ...both(ball([0.7, 0.4, 0.72], [3.12, -0.2, 2.6], { color: '#f2a7b8', roughness: 0.9 })),
      ball([0.62, 0.42, 0.42], [0, -3, -0.35], { color: '#e8738c', roughness: 0.35 }),
      { shape: 'rod', points: [[-0.85, -2.86, -1.05], [-0.42, -3.02, -1.38], [0, -3.02, -1.12], [0.42, -3.02, -1.38], [0.85, -2.86, -1.05]], size: [0.075], round: 0.4, ...INK },
      ...both(ball([0.62, 0.2, 0.36], [2.35, -1.95, -0.7], { color: '#f09bb0', roughness: 0.9 })),
      { shape: 'turned', outline: [[2.3, 0], [2.5, 0.35, 0.2], [2.3, 0.75, 0.2], [2, 0.8]], at: [0, 0.1, 2.35], rot: [-0.08, 0, 0], grooves: { n: 22, deep: 0.05 }, color: '#fbf1da', roughness: 0.95 },
      { shape: 'horn', r: [2.05, 1.65, 1.1, 0.7, 0.3], points: [[0, 0.3, 2.8], [0.5, 0.8, 3.8], [1.8, 1, 4.3], [3.2, 0.7, 3.8], [4.1, 0.2, 2.7]], color: '#5aa6d6', fade: '#d9667e', roughness: 0.9 },
      ball([0.72, 0.72, 0.72], [4.3, 0, 2.2], { rough: 0.08, color: '#fbf1da', roughness: 1 }),
    ],
    nodes: [
      ...[-1, 1].map((m) => ({
        id: m < 0 ? 'eyeL' : 'eyeR', at: [1.38 * m, -2.05, 0.75], parts: [ball([0.98, 0.72, 1.06], [0, 0, 0], { color: '#fffaf0', roughness: 0.2 })],
        nodes: [
          { id: m < 0 ? 'pupL' : 'pupR', move: [{ look: 'ball', most: 0.5, sec: 0.25 }], parts: [ball([0.5, 0.24, 0.56], [0, -0.6, 0], INK), ball([0.17, 0.1, 0.17], [0.18 * m, -0.8, 0.22], SHINE)] },
          { id: m < 0 ? 'lidL' : 'lidR', move: [{ blink: 1.35, sec: 4.6, axis: 'x' }], rot: [-1.35, 0, 0], parts: [ball([1.07, 0.84, 0.62], [0, -0.05, 0.62], FUR)] },
        ],
      })),
    ],
  },
  ...[-1, 1].map((m) => ({
    id: m < 0 ? 'pawL' : 'pawR', at: [4.5 * m, -2.9, -0.7], move: [{ swing: 0.05, sec: 3.1, axis: 'y' }],
    parts: [ball([1.15, 1.2, 0.72], [0, 0, 0], FUR), ball([0.85, 2.3, 0.7], [-0.3 * m, 2.2, -0.2], FUR), ...[-0.62, 0, 0.62].map((d) => ball([0.36, 0.42, 0.36], [d, -0.98, -0.1], SOFT))],
  }))],
  poses: {
    sleep: { sec: 1.4, nodes: { body: { at: [0, 0, -3.6], rot: [-0.3, 0, 0] }, pawL: { at: [-4.5, -1.6, -4] }, pawR: { at: [4.5, -1.6, -4] }, lidL: { rot: [0.25, 0, 0] }, lidR: { rot: [0.25, 0, 0] } } },
    open: { sec: 0.7, bounce: 0.7, nodes: { body: { at: [0, 0, 2.2], rot: [-0.6, 0, 0] }, pawR: { at: [6, -1.8, 5], rot: [-UP, 0, 0.3], much: 9 } } },
  },
});

/** The mobile: a wooden cross that turns by itself, stars, sheep and clouds on threads, and a moon that comes down for the ball. */
const mobile = () => {
  const thread = (z) => ({ shape: 'rod', points: [[0, 0, 0], [0, 0, z]], size: [0.045], color: '#fff3d0', emissive: '#fff3d0', glow: 0.3 });
  const five = (r) => Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 + UP; const q = i % 2 ? r * 0.5 : r; return [q * Math.cos(a), q * Math.sin(a)]; });
  const crescent = Array.from({ length: 9 }, (_, i) => { const a = 0.75 + (i / 8) * 4.78; return [2.25 * Math.cos(a), 0, 2.25 * Math.sin(a)]; });
  const wool = { color: '#fbf1da', roughness: 1, rough: 0.09 };
  return neat({
    id: 'mobile', x: -9, y: 81, z: 27, carries: 'moon', grip: 'grip', hum: 0.02, narrow: { x: -8, y: 88, z: 21, scale: 0.8 },
    light: { node: 'moon', color: '#ffe9a8', level: 0.7, reach: 34 },
    nodes: [
      { id: 'cross', move: [{ spin: 0.22 }, { bob: 0.4, sec: 6 }], parts: [
        { shape: 'turned', outline: [[0, -0.7], [0.7, -0.6, 0.2], [1.1, 0, 0.3], [0.7, 0.6, 0.2], [0.35, 1, 0.1], [0.45, 1.5, 0.1], [0, 1.8]], color: '#d9667e', ...PAINTED },
        { shape: 'rod', points: [[0, 0, 0], [9.4, 0, 0.5]], size: [0.24], around: 6, ...PINE }, ball([0.42], [9.5, 0, 0.5], { around: 6, color: C.sun, ...PAINTED }),
        { shape: 'torus', size: [5, 0.14], rot: [UP, 0, 0], at: [0, 0, 0.35], ...BRASS },
      ], nodes: [{ id: 'arm', around: 6, nodes: [{ id: 'string', at: [9.3, 0, 0.3], move: [{ swing: 0.1, sec: 3.7, axis: 'y', lag: 0.17 }], parts: [thread(-3.4)], nodes: [
        { id: 'star', only: [0, 3], at: [0, 0, -4.6], move: [{ spin: 0.6 }], parts: [{ shape: 'plate', points: five(1.5), size: [0.5], rot: [UP, 0, 0], round: 0.2, color: C.sun, emissive: '#ffc24a', glow: 0.6, roughness: 0.4 }] },
        { id: 'lamb', only: [1, 4], at: [0, 0, -4.5], move: [{ spin: -0.4 }], parts: [
          ball([1.35, 0.95, 0.95], [0, 0, 0], wool), ball([0.5, 0.45, 0.45], [1.3, 0, 0.35], { color: '#4a3b66', roughness: 0.6 }), ...[-0.6, 0.6].flatMap((a) => [-0.4, 0.4].map((b) => ({ shape: 'cyl', size: [0.13, 0.13, 0.8], at: [a, b, -1.1], color: '#4a3b66', roughness: 0.6 }))),
        ] },
        { id: 'cloud', only: [2, 5], at: [0, 0, -4.4], move: [{ spin: 0.35 }], parts: [ball([1, 0.6, 0.8], [0, 0, 0.1], wool), ...both(ball([0.75, 0.5, 0.55], [1, 0, -0.15], wool))] },
      ] }] }] },
      { id: 'moon', at: [0, -1, -6], move: [{ hold: [0.4, 0, -1.1] }, { bob: 0.3, sec: 4.3 }], parts: [
        { shape: 'horn', points: crescent, r: [0.06, 0.26, 0.48, 0.66, 0.74, 0.66, 0.48, 0.26, 0.06], color: '#ffe9a8', emissive: '#ffd978', glow: 0.8, roughness: 0.4 },
        ball([0.2, 0.12, 0.28], [-1.55, -0.5, 0.5], INK), { shape: 'rod', points: [[-1.75, -0.5, -0.45], [-1.45, -0.55, -0.75], [-1.05, -0.5, -0.7]], size: [0.07], round: 0.3, ...INK },
      ] },
      { id: 'line', move: [{ aim: 'moon', stretch: 6 }], parts: [{ shape: 'rod', points: [[0, 0, 0], [0, 0, 6]], size: [0.05], color: '#fff3d0', emissive: '#fff3d0', glow: 0.4 }] },
    ],
    poses: { grip: { sec: 0.4, bounce: 0.4, glow: 1.6, speed: 2.4 }, fast: { sec: 0.6, glow: 1.5, speed: 4 } },
  });
};

/** Toys that drift through the air while the room dreams: a boat, a rocket, a block and a duck. Awake, they are nowhere to be seen. */
const drifters = () => neat({
  id: 'drifters', x: 26, y: 70, z: 18, hum: 0, pose: 'rest',
  nodes: [{
    id: 'round', scale: 0.001, move: [{ spin: 0.16 }], nodes: [{ id: 'place', around: 4, nodes: [{
      id: 'thing', at: [25, 0, 0], scale: 1.9, move: [{ bob: 1.6, sec: 5.3, lag: 0.25 }, { swing: 0.35, sec: 4.1, axis: 'y', lag: 0.3 }], nodes: [
        { id: 'boat', only: [0], rot: [0, 0, UP], parts: [
          { shape: 'plate', points: [[-2.4, 0.5], [-1.7, -0.7], [1.6, -0.7], [2.5, 0.5]], size: [1.5], rot: [UP, 0, 0], round: 0.25, color: '#d9667e', ...PAINTED }, { shape: 'cyl', size: [0.1, 0.1, 3.4], at: [0, 0, 1.9], ...PINE },
          { shape: 'plate', points: [[0.15, 0.7], [2, 0.8], [0.15, 3.4]], size: [0.12], rot: [UP, 0, 0], color: '#fbf1da', roughness: 0.9 }, { shape: 'plate', points: [[-0.15, 0.9], [-1.5, 0.9], [-0.15, 3]], size: [0.12], rot: [UP, 0, 0], color: '#79aee6', roughness: 0.9 },
        ] },
        { id: 'rocket', only: [1], rot: [0.5, 0, 0], parts: [
          { shape: 'turned', outline: [[0.5, -1.7], [0.8, -1.2, 0.2], [0.95, 0, 0.4], [0.7, 1.2, 0.4], [0, 2.4]], color: '#fbf1da', fade: '#e2c89a', ...PAINTED }, ball([0.42, 0.2, 0.42], [0, -0.82, 0.4], { color: '#79aee6', roughness: 0.1 }),
          { shape: 'plate', points: [[0.6, -0.6], [1.7, -1.9], [0.5, -1.5]], size: [0.2], rot: [UP, 0, 0], around: 3, round: 0.06, color: '#d9667e', ...PAINTED },
        ] },
        { id: 'block', only: [2], rot: [0.4, 0.3, 0], parts: [{ shape: 'box', size: [2, 2, 2], round: 0.22, color: C.sun, ...PAINTED, relief: { text: 'Z', size: 1.4, ink: '#d9667e' } }] },
        { id: 'duck', only: [3], rot: [0, 0, 0.4], parts: [
          ball([1.5, 1, 0.95], [0, 0, 0], { color: '#ffd34f', ...PAINTED }), ball([0.8, 0.75, 0.75], [0.85, 0, 1.25], { color: '#ffd34f', ...PAINTED }), ball([0.5, 0.42, 0.16], [1.65, 0, 1.15], { color: '#ff8f3a', ...PAINTED }),
          ...[-0.62, 0.62].map((y) => ball([0.13], [1.15, y, 1.45], INK)), ball([0.7, 0.5, 0.45], [-1.2, 0, 0.5], { color: '#ffd34f', ...PAINTED }),
        ] },
      ],
    }] }],
  }],
  poses: { dream: { sec: 1.8, bounce: 0.2, nodes: { round: { scale: 0.8 } } } },
});

/** A sheep that walks to and fro before the night-light, because it cannot sleep. */
const sheep = () => neat([
  ...[[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.55], [0.75, 0.55]].map(([x, y]) => ({ shape: 'cyl', size: [0.24, 0.2, 1.1], at: [x, y, 0.55], color: '#4a3b66', roughness: 0.7 })),
  ball([1.75, 1.3, 1.25], [0, 0.1, 1.9], { color: '#fbf1da', roughness: 1, rough: 0.12 }),
  ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.7; return ball([0.62, 0.55, 0.55], [1.25 * Math.cos(a), 0.1 + 0.95 * Math.sin(a), 2.1 + (i % 3) * 0.35], { color: '#fff6e2', roughness: 1, rough: 0.05 }); }),
  ball([0.72, 0.85, 0.85], [0, -1.25, 2.45], { color: '#4a3b66', roughness: 0.6 }), ball([0.6, 0.45, 0.4], [0, -0.95, 3.2], { color: '#fff6e2', roughness: 1, rough: 0.05 }),
  ...both({ shape: 'sphere', size: [0.5, 0.2, 0.22], at: [0.95, -1.1, 2.75], rot: [0, 0.4, 0], color: '#4a3b66', roughness: 0.6 }),
  ...both(ball([0.24, 0.12, 0.28], [0.3, -1.98, 2.6], { color: '#ffffff', roughness: 0.2 })), ...both(ball([0.11, 0.06, 0.14], [0.27, -2.09, 2.58], INK)),
]);

/** A piece of furniture that stands behind one of the two rings, on the roof that leads balls around it. */
const FOOT = [[-4.25, 0.2], [4.25, 0.2], [4.25, 1.1], [-4.25, 5.9]];
const chest = (x, y) => neat({ id: 'chest', x, y, base: [
  { shape: 'plate', points: FOOT, size: [5], at: [0, 0, 2.5], round: 0.15, color: '#4f8fc4', ...PAINTED },
  { shape: 'plate', points: [[-4.5, -0.1], [4.5, -0.1], [4.5, 1.25], [-4.5, 6.2]], size: [0.45], at: [0, 0, 5.2], round: 0.15, ...PINE, color: '#d8a468' },
  ...[4.35, 2.9].map((z) => ({ shape: 'box', size: [1.1, 0.35, 1.1], at: [3.55, 0, z], round: 0.12, mirror: true, color: '#79aee6', ...PAINTED })), ...[4.35, 2.9].map((z) => ball([0.2], [3.55, -0.28, z], { mirror: true, ...BRASS })),
  // a sock that somebody has been looking for, and a clock
  { shape: 'plate', points: [[-0.5, 0], [0.5, 0], [0.5, -1.4], [1.35, -2], [1.2, -2.6], [0.1, -2.5], [-0.5, -1.7]], size: [0.35], at: [-3.1, -0.42, 6], rot: [UP, 0, 0], round: 0.15, color: '#d9667e', roughness: 0.95, finish: 'fur' },
  { shape: 'torus', size: [1, 0.26], at: [1.7, 0.9, 6.7], color: '#d9667e', ...PAINTED }, { shape: 'cyl', size: [0.95, 0.95, 0.4], at: [1.7, 0.95, 6.7], rot: [UP, 0, 0], color: '#fff6e2', roughness: 0.5 },
  { shape: 'rod', points: [[-0.35, 0, 0.35], [0, 0, 0], [0.55, 0, 0.2]], size: [0.07], at: [1.7, 0.7, 6.7], ...INK }, ...[0.6, -0.6].map((d) => ball([0.42, 0.35, 0.35], [1.7 + d, 0.95, 7.75], BRASS)),
], parts: [] });
const wardrobe = (x, y) => neat({ id: 'closet', x, y, base: [
  { shape: 'plate', points: FOOT.map(([a, b]) => [-a, b]).reverse(), size: [6.6], at: [0, 0, 3.3], round: 0.15, ...PINE, color: '#c9743f' },
  { shape: 'plate', points: [[-4.55, 6.5], [4.55, 6.5], [4.2, 7.3], [2.2, 7.6], [0, 8.7], [-2.2, 7.6], [-4.2, 7.3]], size: [0.7], at: [0, 0.15, 0], rot: [UP, 0, 0], round: 0.18, color: '#f0dfb8', ...PAINTED },
  { shape: 'plate', points: [[0, 0.75], [0.25, 0.2], [0.75, 0], [0.25, -0.2], [0, -0.75], [-0.25, -0.2], [-0.75, 0], [-0.25, 0.2]], size: [0.25], at: [0, -0.3, 7.5], rot: [UP, 0, 0], color: C.sun, emissive: '#ffb347', glow: 0.5 },
  // its doors stand open, one on each side of the ring
  { shape: 'box', size: [0.3, 2.2, 5.6], at: [3.95, -0.9, 3.4], round: 0.1, mirror: true, color: '#e39a55', ...PAINTED }, ball([0.22], [3.7, -1.6, 3.6], { mirror: true, ...BRASS }),
], parts: [] });

const teddy = (x, y) => {
  const brown = { color: '#c08a55', finish: 'fur', grain: 1.4, roughness: 0.95 };
  const pale = { color: '#ecd0a0', roughness: 0.95 };
  return neat({ id: 'teddy', x, y, z: DECK, parts: [
    ball([1.75, 1.45, 1.8], [0, 0, 1.7], brown), ball([1.15, 0.5, 1.2], [0, -1.12, 1.6], pale), ball([1.55, 1.35, 1.35], [0, -0.1, 4.2], brown),
    ...both(ball([0.58, 0.36, 0.58], [1.2, 0.05, 5.25], brown)), ...both(ball([0.35, 0.2, 0.35], [1.2, -0.26, 5.25], pale)), ball([0.72, 0.5, 0.55], [0, -1.3, 3.9], pale), ball([0.27, 0.18, 0.2], [0, -1.8, 4.12], INK),
    ...both(ball([0.16, 0.1, 0.2], [0.55, -1.36, 4.6], INK)), ...both(ball([0.62, 0.7, 1.05], [1.65, -0.55, 2.3], { rot: [0.6, -0.5, 0], ...brown })), ...both(ball([0.75, 1.15, 0.72], [1.15, -1.5, 0.75], brown)), ...both(ball([0.45, 0.16, 0.45], [1.18, -2.6, 0.8], pale)),
    { shape: 'plate', points: [[0, 0], [1.05, 0.55], [1.05, -0.55]], size: [0.3], at: [0, -1.45, 3], rot: [UP, 0, 0], round: 0.1, color: '#5aa6d6', roughness: 0.8 }, { shape: 'plate', points: [[0, 0], [-1.05, -0.55], [-1.05, 0.55]], size: [0.3], at: [0, -1.45, 3], rot: [UP, 0, 0], round: 0.1, color: '#5aa6d6', roughness: 0.8 }, ball([0.3], [0, -1.55, 3], { color: '#5aa6d6', roughness: 0.8 }),
  ] });
};
const nursery = (x, y) => neat({ id: 'nursery', x, y, z: DECK, base: [
  ...[[-0.2, 0.4, 0, 0.2, C.sky, 'Z'], [-1.5, -1.7, 0, -0.25, C.sun, 'Z'], [-0.7, -0.4, 2.05, 0.1, C.rose, 'Z']].map(([a, b, z, r, color, text]) => ({ shape: 'box', size: [2, 2, 2], at: [a, b, z + 1], rot: [0, 0, r], round: 0.2, color, ...PAINTED, relief: { text, size: 1.35, ink: '#fff6e2' } })),
  ...[1.35, 1.15, 0.95, 0.72].map((r, i) => ({ shape: 'torus', size: [r, 0.36], at: [1.9, -1.9, 0.4 + i * 0.66], rot: [UP, 0, 0], color: [C.rose, C.sun, C.mint, C.sky][i], ...PAINTED })), ball([0.5], [1.9, -1.9, 3.2], { color: '#fbf1da', ...PAINTED }),
], parts: [] });
/** Two pillows on the deck behind the headboard, on either side of the Lump. */
const pillow = (id, x, y, turn) => neat({ id, x, y, z: DECK, base: [ball([4.1, 1.5, 1.9], [0, 0, 1.2], { rot: [0.3, 0, turn], color: '#dcd3ee', fade: '#a79ccb', finish: 'fur', grain: 0.7, roughness: 1 })], parts: [] });
/** What the night-light stands on. Its glass is the plugin's, because it goes out. */
const lampFoot = (x, y) => neat({ id: 'lampfoot', x, y, base: [
  { shape: 'turned', outline: [[3.95, 2.9], [4.05, 3.2, 0.1], [3.7, 3.5, 0.1], [2.4, 3.6], [2.3, 4, 0.1], [0, 4.05]], color: '#f0dfb8', ...PAINTED },
  { shape: 'torus', size: [3.75, 0.13], at: [0, 0, 3.45], rot: [UP, 0, 0], ...BRASS },
], parts: [] });

// ---- the table -------------------------------------------------------------

export const PAD = [10.2, 77.2]; // where the mobile takes a ball up: behind the chest of drawers, out of reach of both flippers

function table() {
  const t = base({ lane: C.sun, flash: '#ffe9b8', flash2: '#c9b8ff' });
  const wall = (id, pts, more) => ({ id, mat: 'wood', pts, ...more });
  // the bed: a foot end with straight sides and a headboard with one small and one large corner. Behind it lie the pillows
  t.walls = t.walls.filter((w) => !['wallL', 'arc', 'wallR', 'tg1', 'tg2', 'tg3', 'tg4', 'arcStop'].includes(w.id));
  t.walls.unshift(
    wall('wallL', [[0, 0], [0, 88]], { outer: true }),
    wall('headL', [{ arc: [13, 88, 13, 180, 90, 18] }], { outer: true }),
    wall('headTop', [[13, 101], [36, 103]], { outer: true }),
    wall('headR', [{ arc: [36, 83, 20, 90, 0, 26] }], { outer: true }),
    wall('wallR', [[56, 83], [56, 0]], { outer: true }),
  );
  const tops = [12.5, 21.25, 30.75, 39.5];
  tops.forEach((x, i) => t.walls.push({ id: 'tg' + (i + 1), mat: 'plastic', pts: [[x, 89], [x, 95]] }));
  t.walls.push({ id: 'headStop', mat: 'metal', oneWay: true, front: [0.964, 0.266], pts: [[12.5, 95], [10.9, 100.8]] });
  t.posts = tops.map((x, i) => ({ id: 'p' + (i + 3), x, y: 89, r: 0.5, mat: 'metal' }));
  for (const o of [...t.rollovers, ...t.lamps]) if (/^(top|lane)\d/.test(o.id)) o.y = 91.2;
  for (const f of t.flashers) if (/^flT/.test(f.id)) f.y = 92;
  for (const f of t.flippers) f.len = 9.6;
  for (const [id, x] of [['railL', 3.5], ['railR', 48.5]]) for (const i of [0, 1]) t.walls.find((w) => w.id === id).pts[i][0] = x; // the middle is well guarded, so the sides may be a little wider

  // two lanes along the rails, and between them and the quilt the drawer and the wardrobe: two ends of one hole
  t.walls.push(
    wall('sideL', [[6.8, 54], [6.8, 70], [15.4, 64.6], [15.4, 57.5]]),
    wall('sideR', [[45.2, 55], [45.2, 70], [36.6, 64.6], [36.6, 57.5]]),
    wall('mouthL', [[6.8, 54], [8, 61]]), wall('mouthR', [[45.2, 55], [44, 61]]),
    // whatever comes down along the rails is led round the blocks and the socks
    wall('ledgeL', [[0, 54.4], [1.1, 51.9]], { mat: 'metal' }), wall('ledgeR', [[52, 55.6], [50.8, 53.2]], { mat: 'metal' }),
    // the night-light in its niche, with a round roof
    wall('niche', [[21.4, 64.5], [22.4, 70.5], { arc: [26, 70.5, 3.6, 180, 0, 16] }, [29.6, 70.5], [30.6, 64.5]]),
  );
  for (const [i, [x, y]] of [[6.8, 54], [15.4, 57.5], [21.4, 64.5], [30.6, 64.5], [36.6, 57.5], [45.2, 55]].entries()) t.posts.push({ id: 'knob' + (i + 1), x, y, r: 0.6, mat: 'rubber' });
  t.portals = [
    { id: 'drawer', x: 11.5, y: 61.6, r: 3, faceDeg: 272, to: 'wardrobe', color: C.sky, points: 1500 },
    { id: 'wardrobe', x: 40.5, y: 61.6, r: 3, faceDeg: 268, to: 'drawer', color: '#ff9a4d', points: 1500 },
  ];
  t.kickers.push({ id: 'light', x: 26, y: 70.4, r: 2.5, hold: 1.2, eject: { angleDeg: 262, speed: 120, spread: 0.12 } });
  t.lurkers = [{ id: 'lump', x: 23, y: 63.5, roam: 19, r: 7.6, h: 1.9, speed: 15, hunt: 0, color: '#ffe08a', eyes: 2, points: 500 }];
  t.bumpers.push({ id: 'b1', x: 18, y: 81.6, r: 2.8, points: 100 }, { id: 'b2', x: 34, y: 81.6, r: 2.8, points: 100 }, { id: 'b3', x: 42.6, y: 77, r: 2.8, points: 100 });
  [[40.6, 44], [44.9, 48.3], [49.2, 52.6]].forEach(([a, b], i) => t.drops.push({ id: 'sock' + (i + 1), bank: 'A', a: [51, a], b: [51, b], points: 500 }));
  t.standups.push({ id: 'block1', a: [0.8, 41.2], b: [0.8, 45.4], mat: 'plastic', points: 500 }, { id: 'block2', a: [0.8, 47], b: [0.8, 51.2], mat: 'plastic', points: 500 });
  t.spinners.push({ id: 'spinL', x: 3.4, y: 63, w: 5.6, h: 2.2, lamp: 'spinL' }, { id: 'spinR', x: 48.6, y: 63, w: 5.6, h: 2.2, lamp: 'spinR' });
  t.rollovers.push({ id: 'runL', x: 3.4, y: 69, r: 1.5, w: 5, kind: 'run' }, { id: 'runR', x: 48.6, y: 69, r: 1.5, w: 5, kind: 'run' });
  // the ride on the moon, out of the pool of moonlight behind the drawer
  const [px, py] = PAD;
  t.ramps.push(
    { id: 'pool', kind: 'tunnel', speed: 60, next: 'moon', path: [[px, py, -0.5], [px, py - 1.5, -4.4], [px - 2.5, py, -4.6], [px, py + 1.5, -4.4], [px, py, -0.6]] },
    { id: 'moon', float: true, width: 1.2, speed: 72, guide: 'none', color: '#fff1b8', path: [[px, py, -0.4], [px - 1.7, py + 2.3, 4.4], [5, 84, 9], [1, 90, 13], [-1.8, 98, 16.5], [5, 105, 19], [14, 103.5, 20], [18, 94, 19.5], [13, 83, 18], [4, 74, 15.5], [-0.6, 63, 12], [2, 51, 7.6], [5.1, 43, 4.8], [5.2, 39.4, 3.7], [5.2, 36.6, 3.2]].map((p) => p.map(r1)), exit: { maxSpeed: 60, spread: 4 } });
  t.holes.push({ id: 'pad', x: PAD[0], y: PAD[1], r: 1.7, to: 'pool', points: 2500 });
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, each: false }, { id: 'kickR', x: 50.5, y: 24, angleDeg: 92, on: false }];
  t.popups = [{ id: 'pillow', x: 26, y: 7.6, r: 0.9, secs: 8 }];
  t.movers = [{ id: 'sheep', path: [[31, 57], [26, 55.6], [20.8, 57]], r: 1.8, secs: 9, points: 1000, slot: false, parts: sheep(), gait: 'walk' }];
  t.contraptions = [lumpHead(), mobile(), drifters()];
  t.toys.push(chest(11.05, 63.7), wardrobe(40.95, 63.7), lampFoot(26, 70.6), teddy(4.1, 103.4), nursery(51.6, 103.6), pillow('pillowL', 15.5, 105.6, 0.12), pillow('pillowR', 36.5, 106.2, -0.1));

  const lamp = (id, x, y, size, shape, color, group, rotDeg) => ({ id, x, y, size, shape, color, group, ...(rotDeg != null && { rotDeg }) });
  t.lamps.push(
    lamp('shotRunL', 3.4, 55, 1.4, 'arrow', C.mint, 'shots', 90), lamp('spinL', 3.4, 59.4, 1, 'circle', C.sun, 'shots'),
    lamp('shotRunR', 48.6, 55, 1.4, 'arrow', C.mint, 'shots', 90), lamp('spinR', 48.6, 59.4, 1, 'circle', C.sun, 'shots'),
    lamp('shotDrawer', 12.4, 54, 1.5, 'arrow', C.sky, 'shots', 104), lamp('shotWardrobe', 39.6, 54, 1.5, 'arrow', '#ff9a4d', 'shots', 76),
    lamp('shotLight', 26, 61.4, 1.5, 'arrow', C.sun, 'shots', 90),
    lamp('shotSock', 46.6, 46.6, 1.3, 'arrow', C.rose, 'shots', 0), lamp('shotBlock', 5.2, 46.2, 1.3, 'arrow', '#b48bff', 'shots', 180),
    lamp('jackpot', 26, 86.4, 1.3, 'star', C.sun, 'shots'), lamp('shotMoon', PAD[0], PAD[1], 1.5, 'star', '#fff1b8', 'moon'),
    ...[16.6, 20, 23.4].map((x, i) => lamp('zed' + (i + 1), x, 57.4 + (i % 2) * 0.8, 0.95, 'circle', '#c9b8ff', 'zeds')),
    ...storyRing(26, 46, 5.4, [C.rose, C.cream, C.sky, '#ff9a4d', C.mint]),
  );
  return t;
}

// ---- the tune --------------------------------------------------------------

// A lullaby for a music box and a double bass. In a dream the box has nearly run down: the same tune, half as fast.
const music = {
  bpm: 108,
  beats: 3,
  echo: 1.5,
  band: { lead: 'musicbox', second: ['glass', 0.5], arp: ['musicbox', 0.45], pad: ['strings', 0.45], bass: 'contrabass', drums: 'hands' },
  parts: {
    wind: { chords: 'I | IV | I | V', arp: '1 . 3 5 . 3', bass: '1 . .' },
    tune: {
      chords: 'I | vi | IV | V | I | vi | ii V | I',
      lead: "5 - 3 5 - - | 6 - 5 3 - . | 4 - 6 1' - - | 7 - 5 2 - . | 5 - 3 5 - - | 1' - 6 3 - . | 4 - 2 7, - 2 | 1 - - . . .",
      bass: '1 . 5, | 1 . .', pad: 'o - -', drums: { kick: 'x . .', shake: '. o o' },
    },
    tiptoe: {
      chords: 'IV | I | IV | I | vi | iii | ii | V',
      lead: "6 . 5 4 . . | 5 . 3 1 . . | 6 . 5 4 . 6 | 5 - - . . . | 3 . 1' 6 . . | 2 . 7 5 . . | 4 . 6 4 . 2 | 5 - - . . .",
      second: '. . . . 1\' . | . . . . 5 .', bass: '1 . . | 1 . 5,', drums: { kick: 'x . . | . . .', shake: 'o . o' },
    },
    hum: { chords: 'I | vi | ii | V', arp: '1 3 5 8 5 3', second: '3 - - - - . | 1 - - - - . | 6, - - - - . | 7, - - - - .', bass: '1 - -' },
    dream: {
      chords: 'I | I | iv | iv | I | I | bVII | V',
      lead: "5 - - - - - | 3 - - 5 - - | 4 - - - - - | . . . 1 - - | 5 - - - - - | 3 - - 1' - - | 7 - - - - - | 5 - - . . .",
      arp: '1 . . 5 . .', pad: 'o - -', bass: '1 - - | . . .', band: { pad: ['choir', 0.4], arp: ['glass', 0.4] },
    },
    deeper: {
      chords: 'vi | vi | iii | iii | IV | iv | I | V',
      second: "3 - - - - - | 1' - - - - - | 7 - - - - - | 5 - - . . . | 6 - - - - - | 4 - - - - - | 3 - - - - - | 2 - - . . .",
      arp: '1 . . 3 . .', pad: 'o - -', bass: '1 - - | . . .', band: { second: ['musicbox', 0.8], pad: ['choir', 0.4] },
    },
    fight: {
      chords: 'I | IV | V | I | I | IV | ii V | I',
      lead: "5 5 3 5 1' . | 6 6 4 6 1' . | 7 7 5 7 2' . | 1' . 5 3 . . | 5 5 3 5 1' . | 6 6 4 6 1' . | 6 4 2 7 5 2 | 1 . 1' 1' . .",
      bass: '1 5, 5,', pad: 'x . o', drums: { kick: 'x . .', snare: '. x x', shake: 'o o o o o o' }, band: { lead: 'xylophone', bass: ['horn', 0.8] },
    },
    asleep: { chords: 'IV V | I', lead: '6 - 4 2 - 7, | 1 - - - - -', bass: '1 . 1 | 1 - -', pad: 'o - -' },
  },
  fill: { shake: 'o o x o x x' },
  play: { wait: 'wind', play: 'tune tiptoe tune hum', chapter: 'dream deeper', multi: 'fight', over: 'asleep' },
};

const DREAM = [{ gi: 0.62, color: '#b9a8ff' }, { room: { level: 0.5, color: '#9f8cff', haze: 0.25 }, sec: 2 }, { slow: 0.45, sec: 2.2 }, { part: 'drifters', pose: 'dream' }, { ballSave: 2 }];
const AWAKE = [{ part: 'drifters', pose: 'rest' }];
const chapter = (id, name, lamp, intro, goals, more = {}) => ({ id, name, lamp, image: `art/chapters/${id}.svg`, intro, time: 60, shotScore: 4000, award: 30000, goals, ...more, onStart: [...DREAM, ...(more.onStart || [])], onEnd: AWAKE });

export default {
  manifest: {
    format: 1, id: 'under-the-quilt', name: "What's Under the Quilt?", version: '1.0.0', order: 150, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A bed after lights out. Something friendly lives under the patchwork: stroke it awake, and it carries the ball to the moon.',
    plugins: ['plugins/lump.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6, saucer: { captureSpeed: 450 }, bumper: { kick: 165 }, sling: { kick: 175 }, nudge: { strength: 28 } },
  table: table(),
  skin: {
    emblem: 'moon',
    palette: { bg1: '#2c3a78', bg2: '#141a3c', line: C.cream, accent: C.sun, accent2: '#c9b8ff', text: '#f7ecd2', ui: C.sun },
    playfield: { art: 'art/playfield.svg', font: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', glow: 0 },
    render: { matter: ['rubber', 'bubble'] },
    room: { kind: 'bedroom', level: 0.95, haze: 0.12 },
    materials: MAT({
      wall: { color: '#c08a55', roughness: 0.5 }, cabinet: { color: '#8d5f38', roughness: 0.5 }, rail: { color: '#e7c27a', roughness: 0.24, metalness: 1 }, plastic: { color: '#7fb4e4', roughness: 0.4 },
      rubber: { color: C.rose, roughness: 0.85 }, post: { color: C.cream, roughness: 0.55 }, sling: { color: C.rose, roughness: 0.85 }, flipper: { color: C.cream, roughness: 0.4 }, flipperRubber: { color: '#5aa6d6' },
      bumperBody: { color: '#c94f68', roughness: 0.45, metalness: 0 }, bumperCap: { color: C.cream, roughness: 0.6, emissive: '#7a4f20' }, bumperRing: { color: C.sun }, target: { color: '#b48bff', roughness: 0.5, emissive: '#4a2f80' }, dropTarget: { color: C.rose, roughness: 0.7 },
      ball: { color: '#e2e7ee', roughness: 0.03, metalness: 1 }, // light steel: the room is dark
      rubberBall: { color: '#ff9438', color2: '#ffe0b0' }, bubbleBall: { color: '#cfe6ff' },
    }),
    finishes: { bumperBody: 'plastic', bumperCap: 'leather', sling: 'quilt' },
    lighting: {
      background: ['#080c24', '#1c2550'], exposure: 0.86, env: 0.44,
      ambient: { color: '#cfcfff', intensity: 0.32 }, key: { color: '#dbe4ff', intensity: 1.15, pos: [40, 88, 26] },
      lights: [{ color: '#ffc36a', intensity: 130, pos: [26, 74, 13], distance: 58 }, { color: '#8f9cff', intensity: 80, pos: [46, 96, 16], distance: 60 }, { color: '#ffb0a0', intensity: 105, pos: [24, 18, 16], distance: 60 }],
      bloom: { strength: 0.32, radius: 0.6, threshold: 0.93 },
    },
    backbox: { title: 'UNDER THE QUILT', art: 'art/backglass.svg', bg: '#141a3c', fg: C.sun, font: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', frame: '#8d5f38', display: { type: 'dmd', color: '#ffb84d' } },
    sound: { style: 'em', root: 65, scale: 'major', bright: 0.9, reverb: 0.32, bumperPitch: 0.75, music },
  },
  rules: {
    howTo: ['Night-light or moon: a dream begins.', 'Socks and blocks light the next dream.', 'Stroke the Lump until it wakes.', 'Awake, it takes your ball to the moon.'],
    game: { balls: 3, replay: 1000000, skill: { top1: 5000, top2: 10000, top3: 15000 } },
    shots: {
      light: { on: 'kicker', id: 'light', lamp: 'shotLight', name: 'NIGHT-LIGHT' },
      drawer: { on: 'portal', id: 'drawer', phase: 'in', lamp: 'shotDrawer', name: 'THE DRAWER' },
      wardrobe: { on: 'portal', id: 'wardrobe', phase: 'in', lamp: 'shotWardrobe', name: 'THE WARDROBE' },
      runL: { on: 'rollover', id: 'runL', lamp: 'shotRunL', name: 'ALONG THE BED' },
      runR: { on: 'rollover', id: 'runR', lamp: 'shotRunR', name: 'ALONG THE BED' },
      sock: { on: 'drop', lamp: 'shotSock', name: 'SOCKS' },
      block: { on: 'standup', lamp: 'shotBlock', name: 'BLOCKS' },
      drum: { on: 'bumper', name: 'DRUMS' },
      lump: { on: 'lurker', id: 'lump', phase: 'touch', name: 'THE LUMP' },
      sheep: { on: 'mover', id: 'sheep', name: 'A SHEEP' },
      ride: { on: 'ramp', id: 'moon', phase: 'exit', lamp: 'shotMoon', name: 'RIDE THE MOON' },
    },
    story: {
      name: 'Five Dreams',
      description: 'The night-light and the moon start a dream. Two hits on socks, blocks or the Lump light the next one. After five dreams: the Pillow Fight.',
      start: ['light', 'ride'],
      qualify: { shot: ['sock', 'block', 'lump'], count: 2, say: 'HIT THE NIGHT-LIGHT' },
      chapters: [
        chapter('sock', 'LOST SOCK', 'ch1', ['THE BALL IS AS BIG', 'AS AN ORANGE'], [{ shot: ['sock', 'block'], count: 2, say: 'LOOK BEHIND THE TARGETS' }], { onStart: [{ ball: { size: 1.55, of: 'rubber' }, sec: 1.2 }] }),
        chapter('sheep', 'COUNT THE SHEEP', 'ch2', ['YOU WEIGH NEXT TO NOTHING', 'COUNT THE SHEEP'], [{ shot: 'sheep', count: 2, say: 'BUMP INTO THE SHEEP' }], { onStart: [{ gravity: { weight: 0.35 }, sec: 1.5 }, { sound: 'baa' }] }),
        chapter('bubble', 'SOAP BUBBLE DREAM', 'ch3', ['THE BALL IS A BUBBLE', 'BOUNCE IT SOFTLY'], [{ shot: ['drum', 'lump', 'runL', 'runR'], count: 5, say: 'BOUNCE THE BUBBLE' }], { shotScore: 2000, onStart: [{ ball: { size: 1.5, of: 'bubble' }, sec: 1.2 }] }),
        chapter('closet', 'THE WARDROBE', 'ch4', ['IT MAKES YOU SMALL', 'OR VERY LARGE'], [{ shot: ['wardrobe', 'drawer'], count: 2, say: 'THROUGH THE WARDROBE' }], { shotScore: 6000 }),
        chapter('hide', 'HIDE AND SEEK', 'ch5', ['THE LUMP IS HIDING', 'FIND IT'], [{ shot: 'lump', count: 3, say: 'FIND THE LUMP' }]),
      ],
      finale: { id: 'fight', name: 'PILLOW FIGHT', lamp: 'finale', image: 'art/chapters/fight.svg', intro: ['THREE SOFT BALLS', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['drawer', 'wardrobe', 'runL', 'runR', 'light'], value: 15000, step: 1000 },
        onStart: [{ ballSave: 9 }, { ball: { size: 1.2, of: 'rubber' }, sec: 1 }, { part: 'drifters', pose: 'dream' }, { part: 'mobile', pose: 'fast' }, { part: 'face', pose: 'open' }, { room: { level: 1.3, color: '#ffc98a', sweep: 0.18, haze: 0.4 }, sec: 1 }, { quake: 0.3, sec: 1 }],
        every: { sec: 6, do: [[{ sound: 'boing' }, { smoke: 0.35, at: [18, 72], color: '#fff0dc', sec: 1 }], [{ flash: 'top', dur: 0.4 }, { smoke: 0.35, at: [34, 66], color: '#e6dcff', sec: 1 }]] }, onEnd: AWAKE },
    },
  },
  files: {
    'plugins/lump.js': `// The Lump: something friendly under the quilt. Asleep it lies in the middle and purrs. Stroked three times it wakes up and
// comes for the ball; when it has it on its back it walks round behind the chest of drawers and hands it up to the moon.
// Also here: the night-light, which goes out in every dream, the feathers of the pillow fight, and all the voices.
const HOME = [18, 50];
const WAY = [[18.6, 58], [18.4, 71], [10.2, 77.2]]; // to the pool of moonlight, between the drawers and the night-light
const HIDING = [[13.5, 49.5], [36.5, 50.5], [26, 66], [24, 49]];
const FAST = 190; // cm/s: a ball that goes faster rolls off its back again
const FEATHERS = 64;

export default {
  id: 'lump',
  name: 'The Lump',
  kind: 'feature',
  description: 'Something friendly lives under the quilt. Stroke it until it wakes, and it carries the ball to the moon.',
  settings: [{ key: 'strokes', label: 'Strokes until it wakes', type: 'range', min: 1, max: 8, step: 1, default: 5 }],
  setup(api) {
    const T = api.THREE;
    const own = () => api.own(() => ({ strokes: 0, awake: false, rides: 0 }));
    let mode = 'sleep'; // awake: it follows the ball. carry, hide and play: what it says
    let since = 0;
    let carried = null;
    let leg = 0;
    let rest = 0; // s until it takes another ball
    let snore = 2;
    let spot = 0;
    let still = 0;
    let turning = 0;
    let side = 1;
    let dream = null; // the chapter that is running
    const need = () => Math.min(14, api.settings.strokes + 3 * own().rides); // the more it has carried, the sounder it sleeps
    const lump = () => api.part('lump').state;
    const face = (pose, sec) => api.part('face').on({ pose, sec });

    const lamps = () => {
      const o = own();
      for (let i = 1; i <= 3; i++) {
        if (mode === 'sleep') api.lamps.set('zed' + i, o.strokes * 3 >= i * need());
        else api.lamps.pulse('zed' + i, 1.2);
      }
      if (mode === 'awake' || mode === 'carry') api.lamps.blink('shotMoon', 1.5);
      else api.lamps.set('shotMoon', false);
    };
    const be = (to) => {
      if (to !== mode) since = 0;
      mode = to;
      if (to !== 'carry') carried = null;
      const l = lump();
      if (l && to !== 'hide') l.on = true;
      if (to === 'sleep') face('sleep');
      else if (to === 'awake' || to === 'hide') face('rest');
      else face('open');
      lamps();
    };
    const usual = () => be(dream === 'hide' ? 'hide' : dream === 'fight' ? 'play' : own().awake ? 'awake' : 'sleep');

    /** Where it is to crawl, and how fast. */
    const go = (l, x, y, speed) => {
      l.goal = [x, y];
      const d = Math.hypot(x - l.px, y - l.py);
      l.cfg.speed = d < 2.2 ? 0.5 : Math.min(speed, 4 + d * 4);
    };
    const moves = new Map([
      ['sleep', (l) => {
        // a ball that comes to rest against it tickles: it turns over, and the ball rolls on
        const near = api.ball.all().some((b) => b.alive && !b.ride && !b.held && Math.hypot(b.vx, b.vy) < 9 && Math.hypot(b.x - l.px, b.y - l.py) < 9.5);
        still = near ? still + 1 / 60 : 0;
        if (still > 1.1 || turning > 0) {
          if (still > 1.1) { still = 0; turning = 1.6; side = -side; }
          l.goal = [HOME[0] + 9 * side, HOME[1] + 3];
          l.cfg.speed = 26;
        } else go(l, HOME[0], HOME[1], 14);
      }],
      ['awake', (l, b) => {
        if (!b) { go(l, HOME[0], HOME[1], 14); return; }
        go(l, b.x, b.y, 24);
        if (rest > 0 || Math.hypot(b.x - l.px, b.y - l.py) > 4.2 || Math.hypot(b.vx, b.vy) > FAST || b.z > b.r + 3) return;
        be('carry');
        carried = b;
        leg = l.py > 68 && l.px < 22 ? 2 : l.py > 60 && l.px < 22 ? 1 : 0;
        api.audio.play('giggle', { n: 3 });
        api.hud.message('UP WE GO', 1600, 3);
      }],
      ['carry', (l) => {
        const b = carried;
        if (!b || !b.alive || b.ride || b.held || since > 9 || Math.hypot(b.x - l.px, b.y - l.py) > 6.5) { rest = 2.5; usual(); return; }
        const [x, y] = WAY[+leg];
        l.goal = [x, y];
        l.cfg.speed = 30;
        if (leg < 2 && Math.hypot(x - l.px, y - l.py) < 3) leg++;
      }],
      ['hide', (l, b) => {
        const [x, y] = HIDING[+spot];
        go(l, x, y, 20);
        if (l.on && since > 7) { l.on = false; since = 0; }
        if (l.on || l.k > 0 || since < 0.8) return;
        spot = (spot + 1 + Math.floor(Math.random() * 3)) % 4;
        const [u, v] = HIDING[+spot];
        if (b && Math.hypot(b.x - u, b.y - v) < 9) return; // never right under the ball: that would throw it
        l.px = u; l.py = v; l.goal = [u, v];
        l.on = true;
        since = 0;
        api.audio.play('peep');
      }],
      ['play', (l, b) => { if (b) go(l, b.x, b.y, 32); else go(l, HOME[0], HOME[1], 20); }],
    ]);

    // a ball on its back is held there, as if by two soft arms
    api.table.addForce((b, h) => {
      if (b !== carried) return;
      const l = lump();
      b.vx += ((l.px - b.x) * 420 - (b.vx - l.go * Math.cos(l.way)) * 34) * h;
      b.vy += ((l.py - b.y) * 420 - (b.vy - l.go * Math.sin(l.way)) * 34) * h;
    });

    api.on('lurker', (e) => {
      if (e.phase !== 'touch' || api.state.tilted) return;
      const o = own();
      if (mode === 'sleep') {
        o.strokes++;
        api.audio.play('giggle', { n: o.strokes });
        api.fx.popup(e.x, e.y + 3, o.strokes < need() ? 'HEE HEE' : 'HELLO', { color: '#ffe9a8', size: 3 });
        if (o.strokes >= need()) {
          o.awake = true;
          be('awake');
          api.hud.message('THE LUMP IS AWAKE', 1800, 3);
          api.score.add(3000, 'lump', { x: e.x, y: e.y });
          rest = 0.6;
        }
        lamps();
      } else if (mode === 'hide') {
        api.audio.play('giggle', { n: 4 });
        api.fx.popup(e.x, e.y + 3, 'FOUND', { color: '#ffe9a8', size: 3 });
        since = 7;
      } else if (mode === 'play') {
        if (rest > 0) return;
        rest = 1.4;
        api.audio.play('boing');
        const b = e.ball;
        b.vy = Math.max(b.vy, 110 + 60 * Math.random()); // it is on your side: it throws them back up
        fluff(e.x, e.y, 8);
      }
    });
    api.on('hole', (e) => {
      if (e.id !== 'pad' || api.state.tilted) return;
      const o = own();
      const brought = mode === 'carry';
      if (brought) { o.awake = false; o.strokes = 0; o.rides++; }
      api.score.add(brought ? 10000 + 5000 * Math.min(o.rides, 5) : 5000, 'moon', { x: e.x, y: e.y });
      api.hud.message(brought ? 'A RIDE ON THE MOON' : 'THE MOON SAW YOU', 2200, 3);
      api.audio.play('stars');
      if (brought) { usual(); face('open', 4); }
    });
    api.on('portal', (e) => {
      if (e.phase !== 'out' || dream !== 'closet') return; // every time through, small or very large
      const small = !(e.ball.r < 1.2);
      api.ball.change(e.ball, small ? { size: 0.68 } : { size: 1.5, of: 'rubber' }, 0.35);
      api.audio.play(small ? 'peep' : 'boing');
    });
    api.on('chapter', (e) => {
      if (e.phase === 'start') {
        dream = e.id;
        api.audio.play('yawn');
      } else {
        if (e.phase === 'complete') { face('open', 4); api.audio.play('giggle', { n: 5 }); if (e.id === 'fight') fluff(26, 60, 30); }
        if (dream === 'closet') for (const b of api.ball.all()) api.ball.change(b, null, 0.4);
        dream = null;
      }
      const l = lump();
      if (l) l.on = true;
      if (mode !== 'carry') usual();
    });
    api.on('bank:complete', () => {
      if (api.state.tilted) return;
      api.part('kickR').on(); // a clean pair of socks for the right side
      api.hud.message('ALL SOCKS FOUND  KICKBACK LIT', 1800, 3);
    });
    api.on('jackpot', (e) => fluff(e.x ?? 26, e.y ?? 60, 24));
    for (const n of ['bumper', 'sling']) api.on(n, (e) => { if (dream === 'fight') fluff(e.x ?? 26, e.y ?? 40, 3); });
    api.on('game:start', () => { dream = null; });
    api.on('ball:ready', (e) => { if (!e.relaunch) { rest = 0; usual(); } });
    api.on('ball:launch', (e) => { if (!e.relaunch) api.part('pillow').on(); });

    // ---- the night-light: a moon of milky glass on its foot
    const glass = new T.MeshStandardMaterial({ color: '#fff0cc', emissive: '#ffbe5c', emissiveIntensity: 1, roughness: 0.35 });
    const lamp = new T.Mesh(new T.SphereGeometry(2.35, 40, 28), glass);
    lamp.position.copy(api.pos(26, 70.6, 5.9));
    lamp.castShadow = true;
    api.addObject(lamp);
    let glow = 1;

    // ---- feathers
    const shape = new T.Shape();
    shape.moveTo(0, -1.1);
    shape.quadraticCurveTo(0.55, -0.2, 0.1, 1.1);
    shape.quadraticCurveTo(-0.6, 0.1, 0, -1.1);
    const down = new T.InstancedMesh(new T.ShapeGeometry(shape, 6), new T.MeshStandardMaterial({ color: '#fff4e0', roughness: 1, side: T.DoubleSide }), FEATHERS);
    down.frustumCulled = false;
    down.visible = false;
    api.addObject(down);
    const flying = Array.from({ length: FEATHERS }, () => ({ x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, life: 0, a: 0 }));
    let next = 0;
    const fluff = (x, y, n) => {
      for (let i = 0; i < n; i++) {
        const f = flying[+(next++ % FEATHERS)];
        const a = Math.random() * 6.28;
        const v = 6 + 16 * Math.random();
        f.x = x; f.y = y; f.z = 2; f.a = a;
        f.u = v * Math.cos(a); f.v = v * Math.sin(a); f.w = 14 + 12 * Math.random();
        f.life = 4 + 2 * Math.random();
      }
    };
    const one = new T.Object3D();
    const float = (dt) => {
      let any = false;
      flying.forEach((f, i) => {
        if (f.life > 0) {
          any = true;
          f.life -= dt;
          const k = Math.exp(-1.6 * dt);
          f.u *= k; f.v *= k;
          f.w = f.w * k - 6 * dt; // so light that it soon sinks no faster than this
          f.a += dt;
          f.x += (f.u + 5 * Math.sin(f.a * 2.1 + i)) * dt;
          f.y += f.v * dt;
          f.z = Math.max(0.15, f.z + f.w * dt);
        }
        one.position.copy(api.pos(f.x, f.y, f.z));
        one.rotation.set(-1.2 + 0.6 * Math.sin(f.a * 2.1 + i), i, 0.7 * Math.cos(f.a * 1.7 + i));
        one.scale.setScalar(f.life > 0 ? Math.min(1, f.life) : 0.0001);
        one.updateMatrix();
        down.setMatrixAt(i, one.matrix);
      });
      down.visible = any;
      down.instanceMatrix.needsUpdate = true;
    };

    api.onFrame(({ dt }) => {
      since += dt;
      rest = Math.max(0, rest - dt);
      turning = Math.max(0, turning - dt);
      const l = lump();
      if (l) {
        let b = null; // the lowest ball that is out on the quilt
        for (const o of api.ball.all()) if (o.alive && !o.ride && !o.held && o.y > 41 && o.y < 80 && o.x < 44 && (!b || o.y < b.y)) b = o;
        moves.get(mode)(l, b);
        if (mode === 'sleep' && api.state.mode === 'play' && (snore -= dt) < 0) {
          snore = 3.6;
          api.audio.play('purr');
          api.fx.popup(l.px + 4, l.py + 5, 'Z', { color: '#c9b8ff', size: 2.6, dur: 1.8 });
        }
      }
      if (dream === 'fight' && Math.random() < dt * 5) fluff(4 + 44 * Math.random(), 45 + 45 * Math.random(), 1);
      glow += ((dream && dream !== 'fight' ? 0.05 : 1) - glow) * Math.min(1, dt * 3);
      glass.emissiveIntensity = glow;
      float(dt);
    });

    // ---- voices
    api.audio.define('giggle', (a, p) => {
      const up = 1 + 0.08 * Math.min(6, p.n || 0);
      for (let i = 0; i < 4; i++) a.tone({ type: 'triangle', f: (520 + (i % 2) * 90 + i * 35) * up, f2: (640 + i * 30) * up, dur: 0.09, gain: 0.16, t: i * 0.105, a: 0.012 });
    });
    api.audio.define('purr', (a) => { for (let i = 0; i < 12; i++) a.tone({ type: 'triangle', f: 64 + 5 * Math.sin(i / 3.5), f2: 56, dur: 0.07, gain: 0.05 + 0.05 * Math.sin((Math.PI * i) / 12), t: i * 0.075, a: 0.02 }); });
    api.audio.define('yawn', (a) => { a.tone({ type: 'triangle', f: 230, f2: 420, dur: 0.6, gain: 0.12, a: 0.2 }); a.tone({ type: 'triangle', f: 420, f2: 170, dur: 0.9, gain: 0.12, t: 0.55, a: 0.05 }); });
    api.audio.define('peep', (a) => { a.tone({ f: 700, f2: 1250, dur: 0.14, gain: 0.14, a: 0.01 }); a.tone({ f: 1250, f2: 900, dur: 0.12, gain: 0.1, t: 0.13, a: 0.01 }); });
    api.audio.define('boing', (a) => { a.tone({ type: 'triangle', f: 130, f2: 330, dur: 0.24, gain: 0.26, a: 0.005 }); a.noise({ dur: 0.12, gain: 0.16, type: 'lowpass', f: 700, q: 0.7 }); });
    api.audio.define('baa', (a) => { for (let i = 0; i < 7; i++) a.tone({ type: 'sawtooth', f: 330 + (i % 2) * 26, f2: 310, dur: 0.075, gain: 0.05, t: i * 0.07, a: 0.01 }); });
    api.audio.define('stars', (a) => { for (let i = 0; i < 9; i++) a.tone({ f: a.chord(i % 4, 1 + Math.floor(i / 4)), dur: 0.7, gain: 0.08, t: i * 0.11, a: 0.004 }); });
    usual();
    return () => { const l = lump(); if (l) l.on = l.cfg.on; };
  },
};
`,
  },
};
