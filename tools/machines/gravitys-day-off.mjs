// GRAVITY'S DAY OFF: the parlour of a professor who has built a switch for gravity. The table is as good upside down: a second pair of
// flippers hangs from the ceiling, and what faces up can only be hit from there.
import { base, r1, storyRing, AUTHORS, MAT } from './lib.mjs';

const up = (y) => r1(108 - y); // the same place, seen from the ceiling
const right = (x) => r1(52 - x);
/** Two plates on a slanted face from p to q, `off` in front of it (more, and a ball comes to rest on their edge): where each begins and ends along it, 0..1. */
const plates = (p, q, spans, off = 0.5) => {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const s = Math.sign((q[1] - p[1]) * (26 - p[0])) || 1; // it faces the middle of the table
  const n = [(s * (q[1] - p[1]) * off) / l, (-s * (q[0] - p[0]) * off) / l];
  const at = (t) => [r1(p[0] + (q[0] - p[0]) * t + n[0]), r1(p[1] + (q[1] - p[1]) * t + n[1])];
  return spans.map(([a, b]) => ({ a: at(a), b: at(b) }));
};

const t = base({ lane: '#ffd23a', flash: '#ffffff', flash2: '#7af0d0' });
const gone = new Set(['arc', 'wallL', 'wallR', 'laneWall', 'tg1', 'tg2', 'tg3', 'tg4', 'arcStop', 'lane1', 'lane2', 'lane3', 'flT1', 'flT2']);
for (const k of ['walls', 'lamps', 'flashers']) t[k] = t[k].filter((o) => !gone.has(o.id));
t.posts = [];
t.gates = [];
t.rollovers = t.rollovers.filter((r) => r.kind !== 'toplane');
const steel = (id, pts, more = {}) => ({ id, mat: 'metal', pts, ...more });
const knob = (x, y) => t.posts.push({ id: 'k' + (t.posts.length + 1), x, y, r: 0.5, mat: 'metal' });

// ---- the room: a box with a floor and a ceiling
const wood = (id, pts) => ({ id, mat: 'wood', outer: true, pts });
t.walls.unshift(wood('wallL', [[0, 0], [0, 104]]), wood('lid', [[0, 104], [26, 108], [52, 104]]), wood('wallR', [[52, 104], [52, 84.4]]), wood('laneTop', [[52, 84.4], [56, 84.4]]), wood('laneR', [[56, 84.4], [56, 0]]), { id: 'laneWall', mat: 'wood', pts: [[52, 0], [52, 84.4]] });

// ---- everything that hangs from the ceiling is what stands on the floor, the other way up
t.walls.push(steel('railUL', [[3, up(38)], [3, up(22.5)], [15.8, up(13.1)]], { style: 'wire' }), steel('railUR', [[49, up(38)], [49, up(22.5)], [36.2, up(13.1)]], { style: 'wire' }));
t.slings.push(...t.slings.map((s) => ({ ...s, id: s.id.replace('sling', 'slingU'), tri: s.tri.map(([x, y]) => [x, up(y)]) })));
t.flippers.push(...t.flippers.map((f) => ({ ...f, id: f.id.replace('flip', 'flipU'), y: up(f.y), over: true })));
t.rollovers.push(...t.rollovers.map((r) => ({ ...r, id: r.id + 'U', y: up(r.y), kind: r.kind === 'inlane' ? 'inlane' : 'attic' })), { id: 'ceiling', x: 26, y: 104.6, r: 3.4, kind: 'ceiling' });
t.shields = [{ id: 'floor', a: [0, 4.2], b: [52, 4.2], floor: true, color: '#7af0d0' }];

// ---- the middle: two lanes along the sides, a wedge on each of their walls, the switch between two rails
const L1 = [[7, 46.5], [11.5, 54]];
const L2 = [[11.5, 54], [7, 61.5]];
const flip = (pts) => pts.map(([x, y]) => [right(x), y]);
// the gap in the lower face is a mouse hole. No wider: a ball of the usual size would lie down in it when gravity is off
const guide = [[8.68, 49.3], [7, 46.5], [7, 61.5], [11.5, 54], [9.82, 51.2]];
const nook = [[8.68, 49.3], [7, 49.9]]; // its walls leave no room for a ball that misses the hole
const nook2 = [[9.82, 51.2], [7, 52.6]];
t.walls.push(steel('guideL', guide), steel('guideR', flip(guide)), steel('nookL', nook), steel('nookR', flip(nook)), steel('nookL2', nook2), steel('nookR2', flip(nook2)));
for (const x of [7, 45]) { knob(x, 46.5); knob(x, 61.5); }
knob(11.5, 54); knob(40.5, 54);
t.walls.push(steel('kickL', [[0, 50], [1.9, 42.4], [0, 40]]), steel('kickR', [[52, 50], [50.1, 42.4], [52, 40]]), steel('kickUL', [[0, up(46)], [2.6, up(42.4)], [0, up(40)]]), steel('kickUR', [[52, up(46)], [49.4, up(42.4)], [52, up(40)]]));
for (const [i, x] of [21.2, 30.8].entries()) { t.walls.push(steel('switch' + 'LR'[i], [[x, 49.5], [x, 58.5]])); knob(x, 49.5); knob(x, 58.5); }
const spans = [[0.05, 0.47], [0.53, 0.95]];
const plate = (id, list, more) => list.forEach((p, i) => t.standups.push({ id: id + (i + 1), ...p, mat: 'plastic', points: 500, ...more }));
const beside = [[0.02, 0.3], [0.7, 0.98]]; // far enough from the gap that a ball cannot lie down between them
plate('massL', plates(...L1, beside));
plate('massR', plates(...flip(L1), beside));
[...plates(...L2, spans), ...plates(...flip(L2), spans)].forEach((p, i) => t.drops.push({ id: 'time' + (i + 1), bank: 'A', ...p, points: 500 }));
t.kickers.push({ id: 'switch', x: 26, y: 54, r: 2.5, hold: 1.1, eject: { angleDeg: 255, speed: 150, spread: 0.12 } });
t.spinners.push({ id: 'spinL', points: 20, x: 3.5, y: 51.5, w: 5.4, h: 2.2, lamp: 'spinL' }, { id: 'spinR', points: 20, x: 48.5, y: 51.5, w: 5.4, h: 2.2, lamp: 'spinR' });
t.bumpers.push({ id: 'b1', x: 20.2, y: 68, r: 2.4, points: 100 }, { id: 'b2', x: 31.8, y: 68, r: 2.4, points: 100 });
t.holes.push({ id: 'mouseL', x: 8.1, y: 51.5, r: 1.5, to: 'burrowL', points: 5000, captureSpeed: 700 }, { id: 'mouseR', x: 43.9, y: 51.5, r: 1.5, to: 'burrowR', points: 5000, captureSpeed: 700 });
const dig = [[8.1, 51.5, -4.4], [15, 46, -4.6], [18, 62, -4.6], [26, 80, -4.4]];
const popUp = { pop: true, vx: 0, vy: 40, spread: 20 };
t.ramps.push({ id: 'burrowL', kind: 'tunnel', speed: 70, path: dig, exit: popUp }, { id: 'burrowR', kind: 'tunnel', speed: 70, path: dig.map(([x, y, z]) => [right(x), y, z]), exit: popUp });
t.portals = [
  { id: 'launch', x: 54, y: 83.4, r: 2, faceDeg: 270, to: ['doorL', 'doorM', 'doorR'], every: 0.9, points: 0, color: '#ffd23a' },
  { id: 'doorL', x: 3.5, y: 57, faceDeg: 270, to: 'doorR', color: '#3aa0ff' },
  { id: 'doorM', x: 26, y: 65.5, faceDeg: 270, to: ['doorL', 'doorR'], color: '#7af0d0' },
  { id: 'doorR', x: 48.5, y: 57, faceDeg: 270, to: 'doorL', color: '#ff8a2a' },
];
t.morphs = [{ id: 'tiny', x: 16.35, y: 54, w: 8.4, size: 0.5, sec: 14, color: '#7ac8ff', on: false }, { id: 'big', x: 35.65, y: 54, w: 8.4, size: 1.45, of: 'rubber', sec: 8, on: false }];
t.clocks = [{ id: 'clock', x: 26, y: 42, r: 3, color: '#7af0d0' }];

t.lamps.push(
  ...storyRing(26, 80, 6, ['#ff6b5a', '#c9d2dc', '#7ad7ff', '#ffb03a', '#b7f07a']),
  { id: 'shotSwitch', x: 26, y: 47, size: 1.5, shape: 'arrow', color: '#7af0d0', rotDeg: 90, group: 'shots' },
  { id: 'shotLaneL', x: 3.5, y: 47.5, size: 1.4, shape: 'arrow', color: '#3aa0ff', rotDeg: 90, group: 'shots' },
  { id: 'shotLaneR', x: 48.5, y: 47.5, size: 1.4, shape: 'arrow', color: '#ff8a2a', rotDeg: 90, group: 'shots' },
  { id: 'spinL', x: 3.5, y: 54.2, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
  { id: 'spinR', x: 48.5, y: 54.2, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
  { id: 'shotMass', x: 13.4, y: 47.6, size: 1.3, shape: 'arrow', color: '#ffd23a', rotDeg: 149, group: 'shots' },
  { id: 'shotMass2', x: 38.6, y: 47.6, size: 1.3, shape: 'arrow', color: '#ffd23a', rotDeg: 31, group: 'shots' },
  { id: 'shotTime', x: 13.4, y: 60.2, size: 1.3, shape: 'arrow', color: '#ff6b5a', rotDeg: 211, group: 'shots' },
  { id: 'shotTime2', x: 38.6, y: 60.2, size: 1.3, shape: 'arrow', color: '#ff6b5a', rotDeg: 329, group: 'shots' },
  { id: 'shotMouse', x: 11.6, y: 48.9, size: 1.1, shape: 'arrow', color: '#ff9ac2', rotDeg: 149, group: 'shots' },
  { id: 'shotMouse2', x: 40.4, y: 48.9, size: 1.1, shape: 'arrow', color: '#ff9ac2', rotDeg: 31, group: 'shots' },
  { id: 'inLU', x: 5.2, y: up(29), size: 1.2, shape: 'circle', color: '#4af0ff', group: 'inlanes' },
  { id: 'inRU', x: 46.8, y: up(29), size: 1.2, shape: 'circle', color: '#4af0ff', group: 'inlanes' },
);
t.flashers.push({ id: 'flU1', x: 9, y: up(25.3), z: 2.1, color: '#7af0d0', group: 'top' }, { id: 'flU2', x: 43, y: up(25.3), z: 2.1, color: '#7af0d0', group: 'top' });

// ---- the professor's things: none of them is held by anything, and all of them fall wherever down is just now
const PI = Math.PI;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const brass = { color: '#e0a848', metalness: 0.94, roughness: 0.26 };
const lacquer = { color: '#1b1418', roughness: 0.1, finish: 'plastic' };
const china = { color: '#f3e9d4', roughness: 0.16, finish: 'plastic' };
const rope = { color: '#c49a55', roughness: 0.9 };
const MINT = '#7af0d0';

/** The thing that holds nothing up: two rings around a small light. */
const nowhere = () => [
  { id: 'ringA', move: [{ spin: 0.5, axis: 'y' }], parts: [{ shape: 'ring', size: [2.5, 0.5, 0.34], ...brass, relief: [{ ticks: 24, from: 2.3, to: 2.7, big: 6 }] }],
    nodes: [{ id: 'ringB', move: [{ spin: -0.8, axis: 'x' }], parts: [{ shape: 'ring', size: [1.8, 0.4, 0.26], color: '#cfd8e2', metalness: 1, roughness: 0.22 }] }] },
  { id: 'heart', move: [{ swell: 0.08, sec: 2.4 }, { pulse: 0.3, sec: 2.4 }], parts: [{ shape: 'sphere', size: [0.75], color: '#10302a', emissive: MINT, glow: 1.6, roughness: 0.3 }] },
];
const case0 = [[-4.5, -3.2], [4.5, -3.2], [4.5, 0.6], [4.2, 2.2], [3.2, 3.4], [2.1, 4.4], [1.5, 5.6], [0.6, 6.8], [-0.8, 7.5], [-2.6, 7.4], [-4, 6.6], [-4.5, 5.2]];
const shrink = (k) => case0.map(([x, y]) => [r1(x * k), r1((y - 1.8) * k + 1.8)]);
const piano = {
  id: 'piano', x: -27, y: 72, z: 29, scale: 1.75, turnDeg: 24, narrow: { x: -2, y: 106, z: 31, scale: 0.52, turnDeg: 10 },
  nodes: [
    ...nowhere(),
    { id: 'rope', move: [{ swing: 0.07, sec: 3.4, axis: 'y' }, { swing: 0.04, sec: 2.7, axis: 'x' }], parts: [
      { shape: 'rod', points: [[0, 0, -0.4], [0, 0, -5]], size: [0.17], ...rope }, { shape: 'torus', size: [0.5, 0.14], at: [0, 0, -5.3], ...brass },
      ...[[-4.4, -3.3], [4.4, -3.3], [-4.2, 5.8], [2.2, 4.6]].map(([x, y]) => ({ shape: 'rod', points: [[0, 0, -5.6], [x, y, -11.1], [x * 1.02, y, -12.9]], size: [0.12], ...rope })),
    ], nodes: [{ id: 'grand', at: [0, 0, -13], parts: [
      { shape: 'plate', points: case0, size: [1.7], round: 0.12, ...lacquer },
      { shape: 'plate', points: shrink(0.94), size: [0.12], at: [0, 0, -0.1], color: '#a8652f', finish: 'wood', roughness: 0.45 },
      ...[[-2.6, 0.2], [0, 0.4], [2.4, 0]].map(([x, turn]) => ({ shape: 'box', size: [0.4, 6.4, 0.3], at: [x, 0.8, -0.24], rot: [0, 0, turn], round: 0.06, color: '#c98845', finish: 'wood', roughness: 0.5 })),
      { shape: 'plate', points: shrink(0.93), size: [0.1], at: [0, 0, 1.68], ...brass, finish: 'brushed' },
      { shape: 'box', size: [9.2, 2, 0.7], at: [0, -4.1, 0.35], round: 0.14, ...lacquer },
      { shape: 'box', size: [7.7, 1.45, 0.16], at: [0, -4.3, 0.76], round: 0.03, color: '#f6efdf', roughness: 0.25 },
      ...range(21, (i) => ({ shape: 'box', size: [0.035, 1.44, 0.02], at: [-3.5 + i * 0.35, -4.3, 0.84], round: 0, color: '#6a5f50' })),
      ...range(21, (i) => i).filter((i) => ![2, 6, 9, 13, 16, 20].includes(i)).map((i) => ({ shape: 'box', size: [0.2, 0.86, 0.18], at: [-3.5 + i * 0.35, -4.05, 0.92], round: 0.03, color: '#120e10', roughness: 0.2 })),
      { shape: 'box', size: [0.75, 2, 0.5], at: [4.22, -4.1, 0.9], round: 0.12, mirror: true, ...lacquer },
      { shape: 'box', size: [7.8, 0.3, 1], at: [0, -3.2, 1.2], round: 0.06, ...lacquer, relief: [{ text: 'UPSIDE & DOWN', size: 0.42, ink: '#e0a848' }] },
      { shape: 'plate', points: [[-1.7, 0], [1.7, 0], [1.5, 1.5], [-1.5, 1.5]], size: [0.1], at: [0, -2.7, 1.8], rot: [1.25, 0, 0], color: '#fbf4e2', roughness: 0.7, relief: [{ lines: 5, ink: '#5a4a48', at: [0, 0.75], size: 1.2 }] },
      ...[[-3.7, -3], [3.7, -3], [-1.8, 6]].flatMap(([x, y]) => [
        { shape: 'turned', outline: [[0.2, -3.6], [0.3, -3.1, 0.2], [0.26, -2.9], [0.5, -0.6, 0.6], [0.62, -0.3], [0.62, 0]], round: 0.05, at: [x, y, 0], ...lacquer }, { shape: 'sphere', size: [0.3], at: [x, y, -3.8], ...brass }]),
      { shape: 'rod', points: [[-0.5, 1, -0.2], [-0.4, -1.4, -3.2]], size: [0.1], mirror: true, ...brass }, { shape: 'box', size: [1.5, 0.5, 0.4], at: [0, -1.4, -3.2], round: 0.1, ...lacquer },
    ], nodes: [{ id: 'lid', at: [-4.5, 0, 1.85], parts: [{ shape: 'plate', points: case0.map(([x, y]) => [x + 4.5, y]), size: [0.2], round: 0.08, ...lacquer }] }] }] },
  ],
  poses: {
    over: { sec: 1.3, bounce: 0.55, nodes: { rope: { rot: [0, PI, 0] }, ringA: { speed: 3 }, heart: { glow: 2 } } },
    play: { sec: 0.4, bounce: 0.5, nodes: { lid: { rot: [0, -0.5, 0] }, heart: { glow: 2.4 } } },
  },
};
const chandelier = {
  id: 'chandelier', x: 84, y: 72, z: 29, scale: 1.8, turnDeg: -14, narrow: { x: 58, y: 106, z: 31, scale: 0.52 },
  light: { node: 'crown', color: '#ffdca0', level: 0.8, reach: 42 },
  nodes: [
    ...nowhere(),
    { id: 'crown', move: [{ swing: 0.08, sec: 2.9, axis: 'y' }, { swing: 0.05, sec: 3.7, axis: 'x' }], parts: [
      ...range(9, (i) => ({ shape: 'torus', size: [0.32, 0.08], at: [0, 0, -0.6 - i * 0.5], rot: [0, 0, i % 2 ? PI / 2 : 0], ...brass })),
      { shape: 'turned', outline: [[0.1, -12.6], [0.5, -12.3, 0.2], [0.2, -11.9], [1.1, -11, 0.4], [1.3, -10.4, 0.3], [0.5, -9.7], [0.35, -8.6], [0.8, -8, 0.3], [0.35, -7.3], [0.28, -5.8], [0.6, -5.4], [0.2, -5]], round: 0.05, grooves: { n: 12, deep: 0.06 }, ...brass },
      { shape: 'rod', points: [[0.5, 0, -10.4], [2, 0, -11.6], [3.8, 0, -11.2], [4.7, 0, -9.8]], size: [0.15], around: 8, ...brass },
      { shape: 'turned', outline: [[0, 0], [0.25, 0], [0.85, 0.35, 0.2], [0.8, 0.45], [0.3, 0.25], [0, 0.25]], at: [4.7, 0, -9.9], around: 8, ...brass },
      { shape: 'cyl', size: [0.24, 0.22, 1.5], at: [4.7, 0, -8.9], around: 8, color: '#f7eeda', roughness: 0.6 },
      { shape: 'turned', outline: [[0, 0], [0.16, 0.1], [0.24, 0.4, 0.2], [0.1, 0.85, 0.2], [0, 1.1]], at: [4.7, 0, -8.15], around: 8, color: '#ffe2a8', emissive: '#ffbe5a', glow: 2 },
      { shape: 'rod', points: [[2.4, -2.4, -6.6], [3.3, 0, -8.6], [4.6, 0, -9.7]], size: [0.05], around: 8, color: '#dff4ff', roughness: 0.05, metalness: 0.3 },
      { shape: 'turned', seg: 6, outline: [[0, -1.2], [0.3, -0.5], [0.12, 0], [0, 0.02]], at: [4.7, 0, -10.1], around: 8, color: '#e4f6ff', roughness: 0.04, metalness: 0.35, emissive: '#7ac8ff', glow: 0.25 },
      { shape: 'turned', seg: 6, outline: [[0, -0.9], [0.24, -0.4], [0.1, 0], [0, 0.02]], at: [2.4, 0, -11.7], around: 8, color: '#e4f6ff', roughness: 0.04, metalness: 0.35, emissive: '#7ac8ff', glow: 0.25 },
      { shape: 'turned', seg: 6, outline: [[0, -1.4], [0.42, -0.6], [0.15, 0], [0, 0.02]], at: [0, 0, -12.6], color: '#e4f6ff', roughness: 0.04, metalness: 0.35, emissive: MINT, glow: 0.6 },
    ] },
  ],
  poses: { over: { sec: 1.5, bounce: 0.6, nodes: { crown: { rot: [0, PI, 0] }, ringA: { speed: 3 } } } },
};
// the plumb bob over the switch: it says where down is. Its rope lies along the table, for that is where the ball will roll
const plumb = {
  id: 'plumb', x: 26, y: 54, z: 9, hum: 0,
  nodes: [
    { id: 'gimbal', move: [{ swing: 0.2, sec: 5, axis: 'x' }], parts: [{ shape: 'ring', size: [2.5, 0.3, 0.26], ...brass, relief: [{ ticks: 24, from: 2.36, to: 2.64, big: 6 }] }] },
    { id: 'gimbal2', rot: [0, 0.5, 0], move: [{ swing: 0.3, sec: 4, axis: 'y' }], parts: [{ shape: 'ring', size: [2.05, 0.24, 0.22], color: '#cfd8e2', metalness: 1, roughness: 0.2 }] },
    { id: 'bob', move: [{ swing: 0.1, sec: 1.6 }], parts: [
      { shape: 'sphere', size: [0.34], ...brass }, { shape: 'rod', points: [[0, 0, 0], [0, -1.1, 0]], size: [0.06], ...rope },
      { shape: 'turned', outline: [[0, 0], [0.12, 0.3], [0.62, 1.5, 0.2], [0.55, 1.85, 0.2], [0.2, 2], [0.2, 2.2], [0, 2.2]], round: 0.04, at: [0, -3.2, 0], rot: [-PI / 2, 0, 0], color: '#ff5a4a', roughness: 0.2, emissive: '#ff3a2a', glow: 0.7 },
    ] },
  ],
  poses: { over: { sec: 1, bounce: 0.75, nodes: { bob: { rot: [0, 0, PI] }, gimbal: { speed: 3 } } }, turn: { sec: 0.5, nodes: { bob: { speed: 5 } } } },
};
// ---- small things that float beside the rails and fall to the ceiling
const cup = [
  { shape: 'turned', outline: [[0, 0], [1.1, 0], [1.9, 0.3, 0.3], [1.86, 0.4], [1.1, 0.2], [0, 0.2]], round: 0.03, ...china },
  { shape: 'turned', outline: [[0.55, 0.2], [0.65, 0.35], [1.1, 0.8, 0.4], [1.3, 1.7], [1.22, 1.7], [1, 0.9], [0, 0.6]], round: 0.02, ...china },
  { shape: 'cyl', size: [1.17, 1.17, 0.06], at: [0, 0, 1.4], color: '#9a4a1e', roughness: 0.08 },
  { shape: 'ring', size: [1.32, 0.12, 0.08], at: [0, 0, 1.66], ...brass }, { shape: 'torus', size: [0.42, 0.13], at: [1.55, 0, 1.05], ...china },
];
const book = (color, z, turn, w = 3.2) => {
  const c = [Math.cos(turn), Math.sin(turn)];
  return [{ shape: 'box', size: [w, 2.3, 0.13], at: [0, 0, z + 0.07], rot: [0, 0, turn], color, finish: 'leather', roughness: 0.5 }, { shape: 'box', size: [w, 2.3, 0.13], at: [0, 0, z + 0.73], rot: [0, 0, turn], color, finish: 'leather', roughness: 0.5 },
    { shape: 'box', size: [w - 0.2, 2.1, 0.56], at: [0, 0, z + 0.4], rot: [0, 0, turn], round: 0.02, color: '#efe3c4', finish: 'ribbed', roughness: 0.8 }, { shape: 'box', size: [w, 0.16, 0.8], at: [r1(1.12 * c[1]), r1(-1.12 * c[0]), z + 0.4], rot: [0, 0, turn], round: 0.07, color, roughness: 0.4 }];
};
const books = [...book('#8e2a4a', 0, 0.1), ...book('#2f6b62', 0.82, -0.22, 3), ...book('#c98a2a', 1.64, 0.3, 2.7)];
const plush = { color: '#2f7a6c', finish: 'leather', roughness: 0.7 };
const chair = [
  { shape: 'box', size: [3.6, 3.2, 1.3], at: [0, 0, 1.2], round: 0.35, ...plush }, { shape: 'box', size: [2.5, 2.7, 0.7], at: [0, -0.3, 2.1], round: 0.3, ...plush, color: '#3d9382' },
  { shape: 'box', size: [3.7, 1, 4.4], at: [0, 1.5, 2.9], rot: [-0.12, 0, 0], round: 0.45, ...plush }, { shape: 'box', size: [0.85, 3.2, 1.7], at: [1.7, -0.1, 2.2], round: 0.4, mirror: true, ...plush },
  ...[[-1.4, -1.3], [1.4, -1.3], [-1.4, 1.3], [1.4, 1.3]].map(([x, y]) => ({ shape: 'cyl', size: [0.14, 0.24, 0.7], at: [x, y, 0.3], ...brass })),
];
const fish = { color: '#ff7a1e', fade: '#ffc84a', roughness: 0.3 };
const bowl = [ // a goldfish, whose water knows as well as the ball where down is
  { shape: 'turned', outline: [[0, 0], [0.9, 0], [1.05, 0.12], [0.7, 0.3], [0, 0.3]], round: 0.04, ...brass },
  { shape: 'turned', outline: [[0.7, 0.3], [1.5, 0.8, 0.6], [1.8, 1.8, 0.8], [1.5, 2.8, 0.6], [1.05, 3.2], [1.2, 3.4]], color: '#d8f4ff', opacity: 0.28, roughness: 0.04 },
  { shape: 'turned', outline: [[0, 0.4], [0.7, 0.4], [1.4, 0.9, 0.5], [1.68, 1.8, 0.6], [1.5, 2.45], [0, 2.45]], color: '#3fb4d8', opacity: 0.45, roughness: 0.05, emissive: '#1a6a8a', glow: 0.4 },
  { shape: 'torus', size: [1.18, 0.07], at: [0, 0, 3.4], rot: [PI / 2, 0, 0], color: '#eafaff', roughness: 0.05 },
  { shape: 'sphere', size: [0.75, 0.3, 0.42], at: [0.1, -0.3, 1.6], ...fish }, { shape: 'plate', points: [[0, 0], [-0.7, 0.5], [-0.5, 0], [-0.7, -0.5]], size: [0.08], at: [-0.5, -0.3, 1.6], rot: [PI / 2, 0, 0], ...fish },
  { shape: 'sphere', size: [0.09], at: [0.5, -0.56, 1.72], color: '#140c10', roughness: 0.1 },
];
const apple = [
  { shape: 'turned', outline: [[0, 0.3], [0.4, 0.08], [1.15, 0.6, 0.5], [1.3, 1.5, 0.6], [0.8, 2.2, 0.4], [0.15, 2]], round: 0.05, color: '#d8302a', fade: '#f0b43a', roughness: 0.18 },
  { shape: 'rod', points: [[0, 0, 1.9], [0.12, 0, 2.4], [0.35, 0, 2.8]], size: [0.07], color: '#5a3a1c' }, { shape: 'sphere', size: [0.55, 0.28, 0.07], at: [0.75, 0, 2.6], rot: [0, -0.4, 0.3], color: '#5aa63c', roughness: 0.5 },
];
const LOOSE = [['fish', bowl, -38, -8, 1.8], ['tea', cup, -37.5, 13, 1.6], ['appleL', apple, -37, 30, 1.5], ['chair', chair, 38.4, -8, 1.7], ['books', books, 38, 13, 1.7], ['appleR', apple, 37.4, 31, 1.5]];
const clutter = {
  id: 'clutter', x: 28, y: 40, z: 7, hum: 0,
  nodes: LOOSE.map(([id, parts, x, y, scale], i) => ({ id, at: [x, y, 0], scale, rot: [0, 0, i % 2 ? 0.3 : -0.2], move: [{ bob: 0.35, sec: 2.6 + i * 0.37 }, { swing: 0.09, sec: 3.1 + i * 0.4, axis: i % 2 ? 'x' : 'y' }], parts })),
  poses: { over: { sec: 1.1, bounce: 0.35, nodes: Object.fromEntries(LOOSE.map(([id, , x, y], i) => [id, { at: [x * 1.12, y + 6, 27 + (i % 3) * 3], rot: [i % 2 ? PI : 0, i % 2 ? 0 : PI, 0.5], wait: 0.07 * i }])) } },
};
t.contraptions = [piano, chandelier, plumb, clutter];

// ---- on the two wedges: what a professor leaves lying about, and who lives behind the wall
const mouse = [
  { shape: 'turned', outline: [[0, 0], [1.5, 0], [1.55, 0.15], [1.3, 0.2], [0, 0.2]], round: 0.03, at: [0, 0, 0.6], ...china },
  { shape: 'plate', points: [[-1.1, -0.7], [1.2, -0.1], [-0.9, 1]], size: [1], round: 0.08, at: [-0.1, 0.1, 0.8], color: '#f2bd3a', roughness: 0.5 },
  ...[[0.1, -0.42, 1.2, 0.17], [-0.6, -0.6, 1.5, 0.12], [-0.4, 0.2, 1.8, 0.16]].map(([x, y, z, q]) => ({ shape: 'sphere', size: [q], at: [x, y, z], color: '#a87418', roughness: 0.7 })),
  { shape: 'sphere', size: [0.5, 0.72, 0.5], at: [0, 0.2, 2.25], color: '#9aa3b4', finish: 'fur', roughness: 0.9 }, { shape: 'sphere', size: [0.36, 0.44, 0.35], at: [0, -0.5, 2.65], color: '#a9b2c2', finish: 'fur', roughness: 0.9 },
  { shape: 'sphere', size: [0.3, 0.07, 0.3], at: [0.33, -0.35, 3.05], mirror: true, color: '#e8a0ac', roughness: 0.8 }, { shape: 'sphere', size: [0.07], at: [0.15, -0.87, 2.75], mirror: true, color: '#140c10', roughness: 0.1 }, { shape: 'sphere', size: [0.08], at: [0, -0.96, 2.58], color: '#e07a86' },
];
const small = (list, k) => list.map((q) => ({ ...q, ...(q.points && { points: q.points.map((v) => v.map((c) => r1(c * k))) }), ...(q.outline && { outline: q.outline.map(([a, b, c]) => (c === undefined ? [r1(a * k), r1(b * k)] : [r1(a * k), r1(b * k), r1(c * k)])) }), ...(q.size && q.shape !== 'turned' && { size: q.size.map((c) => r1(c * k)) }), ...(q.at && { at: q.at.map((c) => r1(c * k)) }) }));
const pillar = (color) => ({ shape: 'turned', outline: [[1.5, 0], [1.5, 0.3], [1.3, 0.45], [1.25, 1.9, 0.1], [1.55, 2.1], [1.55, 2.35], [0, 2.35]], round: 0.06, grooves: { n: 14, deep: 0.07, from: 0.5, to: 1.8 }, color, roughness: 0.4 });
const lift = (list, z) => list.map((q) => ({ ...q, at: [q.at?.[0] || 0, q.at?.[1] || 0, r1((q.at?.[2] || 0) + z)] }));
t.toys.push(
  { id: 'teaset', x: 8.75, y: 56.2, base: [pillar('#8e2a4a')], parts: [...lift(small(books, 0.72), 2.35), ...lift(small(cup, 0.72).map(({ ring, ...q }) => q).filter((q) => q.shape !== 'ring'), 4.15)] },
  { id: 'mouse', x: right(8.75), y: 56.2, base: [pillar('#2f7a6c')], parts: lift(mouse, 1.75) },
);

// ---- the soundtrack: a waltz for a parlour piano, and the same waltz from its end to its beginning
/** A line played backwards: every note keeps its length, the last one comes first. */
const backwards = (song) => {
  const notes = [];
  const signs = song.split('|').map((bar) => bar.trim().split(/\s+/));
  for (const sign of signs.flat()) if (sign === '-' && notes.length) notes.at(-1).push('-'); else notes.push([sign]);
  const all = notes.reverse().flat();
  let at = 0;
  return signs.map((bar) => all.slice(at, (at += bar.length)).join(' ')).join(' | ');
};
const WALTZ = '3 - 4 5 - 3 | 1\' - 7 1\' - 5 | 4 - 5 6 - 4 | 2 - - - . . | 2 - 3 4 - 2 | 7 - 6 7 - 4 | 3 - 4 5 - 6 | 5 - - - . .';
const SECOND = '6 - 1\' 6 - 4 | 1\' - - 7 6 - | 5 - 1\' 5 - 3 | 3 - - - . . | 4 - 6 4 - 2 | 7, - 2 4 - 7 | 1\' - 5 3 - 2 | 1 - - - . .';
const HOME = 'I | I | V7 | V7 | V7 | V7 | I | I';
const AWAY = 'IV | IV | I | vi | ii | V7 | I | I';
const flipped = (chords) => chords.split(' | ').reverse().join(' | ');
const OOM = { bass: '1 . .', pad: '. x x' };
const HO = { bass: '. . 1', pad: 'x x .' };
const music = {
  bpm: 164, beats: 3,
  band: { lead: 'piano', second: ['musicbox', 0.5], arp: ['harp', 0.5], pad: ['piano', 0.45], bass: 'contrabass', drums: ['hands', 0.6] },
  parts: {
    vamp: { chords: 'I | vi | ii | V7', arp: '1 3 5 8 5 3', bass: '1 - - | . . .', pad: '. o o' },
    waltz: { chords: HOME, lead: WALTZ, ...OOM, drums: { shake: '. o o' } },
    second: { chords: AWAY, lead: SECOND, second: '. . . . . . | . . 5\' - 3\' - | . | 1\' - 5 - 3 - | . | . . 4\' - 2\' - | . | 1\' - 5 - 1\' -', ...OOM, drums: { shake: '. o o', kick: 'o . .' } },
    rest: { chords: 'vi | iii | IV | I | ii | vi | V7 | V7', second: '6 - - 5 - 3 | 7 - - - . . | 6 - - 4 - 1 | 5 - - - . . | . | 6 - - 1\' - 6 | 5 - - 4 - 2 | 5 - - - . .', arp: '1 3 5 8 5 3', bass: '1 - -' },
    test: { chords: 'vi | vi | ii | ii | IV | IV | V7 | V7', lead: '6 . 6 1\' . 6 | 3 - - - . . | 4 . 4 6 . 4 | 2 - - - . . | 4 - 6 1\' - 6 | 2\' - 1\' 6 - 4 | 5 . 5 7 . 5 | 2 - - - . .', bass: '1 . 1', pad: '. x x', arp: '1 5 8 5 3 5', drums: { kick: 'x . .', shake: 'o o o' } },
    back: { chords: flipped(HOME), lead: backwards(WALTZ), ...HO, arp: '5 3 1', band: { lead: 'concertina', pad: ['concertina', 0.4], arp: ['glass', 0.5] } },
    backSecond: { chords: flipped(AWAY), lead: backwards(SECOND), ...HO, arp: '5 3 1', band: { lead: 'theremin', pad: ['concertina', 0.4], arp: ['glass', 0.5] } },
    end: { chords: 'IV | V7 | I | I', lead: '6 - 4 6 - 1\' | 7 - 5 7 - 2\' | 1\' - - 5 - 3 | 1 - - - - -', bass: '1 . . | 1 . . | 1 . 5 | 1 - -', pad: '. x x | . x x | . x x | x - -' },
  },
  fill: { snare: '. o x' },
  play: { wait: 'vamp', play: 'waltz second waltz rest', chapter: 'test second', multi: 'back backSecond', over: 'end' },
};

const PLUGIN = `// The switch: a ball in it turns gravity over. Upside down every hit fills the pot, which is paid at the switch and lost at the ceiling.
// Each time gravity comes back it is a little stronger, and in a long ball it grows by itself: nobody plays for ever.
// MASS spelled below opens two gates: one makes the ball small, for the mouse holes, the other makes it big, for double points.
const LONG = 13; // s upside down
const FIRST = 5000;
const HIT = 2000;
const HEAVIER = 0.08; // more pull with every return
const CALM = 25; // s, from then on it grows by itself
const EVERY = 5; // s
const GROWS = 0.06;
const MOST = 2.4;
const CHEESE = 8000;
const GATES = ['tiny', 'big'];
const DRAUGHT = 3500; // cm/s², what draws a small ball into a mouse hole
const SKILL = 15000;
export default {
  id: 'switch',
  name: 'The Switch',
  kind: 'feature',
  description: 'Turns gravity over, and back again.',
  setup(api) {
    let up = false;
    let pot = 0;
    let left = 0;
    let said = 0;
    let returns = 0; // of this ball
    let age = 0; // of this ball, s
    let grown = 0;
    let pull = 1;
    let bent = false; // sideways, by an experiment
    const weight = () => Math.min(MOST, 1 + HEAVIER * returns + GROWS * grown);
    let borrowed = false; // time, once a ball
    const own = () => api.own(() => ({ mass: [], cheese: 0 }));
    const nests = api.layout.holes;
    api.table.addForce((b, h) => {
      if (b.r > 1 || b.y > 52 || b.x < 7.4 || b.x > 44.6) return; // only from in front, or it would cling to the wall behind
      for (const n of nests) {
        const dx = n.x - b.x;
        const dy = n.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d > 9 || d < 0.1) continue;
        b.vx += (dx / d) * DRAUGHT * h;
        b.vy += (dy / d) * DRAUGHT * h;
      }
    });
    const furnish = (over) => {
      for (const id of ['piano', 'chandelier', 'plumb', 'clutter']) api.part(id).on({ pose: over ? 'over' : 'rest' });
      api.lights.gi(1, over ? '#d4fff0' : null);
      api.room(over ? { color: '#a4ecd6', level: 1.15 } : null, 1);
      api.audio.scene(over ? 'multi' : null); // its waltz backwards, for as long as the world is upside down
    };
    api.fx.smoke({ amount: 0 }); // so that the first cloud does not halt the game
    api.audio.define('gravity-off', (a) => { for (const [i, n] of [0, 2, 4, 7, 9].entries()) a.tone({ f: a.note(n), f2: a.note(n, 1), dur: 1, gain: 0.07, type: 'triangle', a: 0.25, t: i * 0.09 }); a.noise({ dur: 0.9, gain: 0.1, type: 'bandpass', f: 300, f2: 2600, q: 1.4, a: 0.5 }); });
    api.audio.define('gravity-on', (a) => { a.tone({ f: 420, f2: 46, dur: 0.75, gain: 0.2, type: 'triangle' }); a.noise({ dur: 0.35, gain: 0.35, type: 'lowpass', f: 220, t: 0.6 }); for (const n of [0, 4, 9]) a.tone({ f: a.note(n, -1), dur: 1.3, gain: 0.08, type: 'triangle', t: 0.66 }); });
    api.audio.define('squeak', (a) => { for (const t of [0, 0.13, 0.22]) a.tone({ f: 1500 + 900 * t, f2: 2500, dur: 0.08, gain: 0.08, t }); });
    const turn = (to, say) => {
      if (!to) returns++;
      api.audio.play(to ? 'gravity-off' : 'gravity-on');
      api.slow(0.5, 0.7);
      if (to) api.fx.smoke({ at: 'switch', amount: 0.22, color: '#eef8f2', sec: 1 });
      api.gravity({ pull: to ? -1 : weight() }, 0.8);
      if (!to) api.quake(0.8, 0.9);
      api.hud.message(say, 1600, 3);
    };
    api.on('gravity', (e) => {
      if (e.pull < 0 && !up) { pot = FIRST; left = LONG; said = LONG; }
      if (up !== e.pull < 0) furnish(!up);
      up = e.pull < 0;
      bent = !!e.turn;
      pull = e.pull;
    });
    api.on('kicker', (e) => {
      if (e.id !== 'switch' || api.state.tilted) return;
      if (!up) { turn(true, 'GRAVITY IS OFF'); return; }
      api.score.add(pot, 'collect', { x: e.x, y: e.y });
      turn(false, 'COLLECTED ' + pot.toLocaleString());
      api.after(1.4, () => api.part('piano').on({ pose: 'play', sec: 3 }));
    });
    api.on('rollover', (e) => { if (e.id === 'ceiling' && up) turn(false, 'OUCH! THE CEILING'); });
    api.on('standup', (e) => {
      const { mass } = own();
      if (!mass.includes(e.id)) mass.push(e.id);
      if (mass.length < 4) return;
      mass.length = 0;
      for (const id of GATES) api.part(id).on();
      api.hud.message('LEFT GATE SMALL  RIGHT GATE BIG', 2200, 3);
    });
    api.on('morph', (e) => {
      if (e.phase !== 'change') return;
      for (const id of GATES) api.part(id).off();
      if (e.size < 1) { api.hud.message('SMALL BALL  FIND A MOUSE HOLE', 2000, 3); return; }
      api.state.doubleUntil = Math.max(api.state.doubleUntil || 0, api.game.t + 8);
      api.hud.message('BIG BALL  DOUBLE POINTS', 1600, 3);
    });
    api.on('hole', (e) => {
      const me = own();
      const won = CHEESE + 2000 * me.cheese++;
      api.score.add(won, 'cheese', { x: e.x, y: e.y });
      api.audio.play('squeak');
      api.hud.message('CHEESE! ' + won.toLocaleString(), 1800, 3);
    });
    api.on('portal', (e) => {
      if (e.id !== 'launch' || e.phase !== 'in' || e.to !== 'doorM') return;
      api.score.add(SKILL, 'skill', { x: 26, y: 62 });
      api.hud.message('SKILL SHOT! THE GREEN DOOR', 1800, 3);
    });
    api.on('ball:ready', (e) => { if (!e.relaunch) { borrowed = false; returns = 0; age = 0; grown = 0; } });
    api.on('bank:complete', () => {
      if (borrowed) return;
      borrowed = true;
      api.part('clock').on();
      api.hud.message('BORROWED TIME', 1600, 3);
    });
    for (const n of ['standup', 'drop', 'bumper']) api.on(n, () => { if (up) pot += n === 'bumper' ? 200 : HIT; });
    api.onFrame((e) => {
      if (!up) {
        if (api.physics.balls.some((b) => b.y > 5 && b.x < api.layout.laneX)) age += e.dt;
        if (bent) return;
        const more = weight() < MOST && age > CALM + EVERY * grown;
        if (more) grown++;
        if (Math.abs(pull - weight()) > 0.01) api.gravity({ pull: weight() }, 1); // an experiment that ends puts it back to normal
        if (!more || grown % 4 !== 1) return;
        api.hud.message('GRAVITY GROWS  +' + Math.round(100 * (weight() - 1)) + '%', 1500, 1);
        return;
      }
      left -= e.dt;
      if (left <= 0) { turn(false, 'BACK TO EARTH'); return; }
      if (Math.ceil(left) >= said) return;
      said = Math.ceil(left);
      api.hud.message('POT ' + pot.toLocaleString() + '   ' + said + ' S', 1000, 1);
      if (said <= 3) api.audio.play('tick');
    });
  },
};
`;

export default {
  manifest: {
    format: 1, id: 'gravitys-day-off', name: "Gravity's Day Off", version: '1.0.0', order: 110, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A professor has built a switch for gravity. Hit it, and everything in his parlour falls up: play on with the flippers that hang from the ceiling.',
    plugins: ['plugins/switch.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award', 'skill-shot'] },
  },
  physics: { tiltDeg: 7.8, spinner: { drag: 3, gain: 0.12 }, saucer: { captureSpeed: 420 }, flipper: { upSpeed: 39, upAccel: 4200 }, bumper: { kick: 200 }, sling: { kick: 200 }, nudge: { strength: 30 } },
  table: t,
  skin: {
    room: { kind: 'parlour', light: '#ffd49a', accent: '#7af0d0', level: 0.85, haze: 0.2 },
    emblem: 'atom',
    palette: { bg1: '#6a1f3a', bg2: '#2b0f1c', line: '#e3cfa0', accent: '#e0a848', accent2: '#7af0d0', text: '#f3e6c8', ui: '#e0a848' },
    playfield: { art: 'art/playfield.svg', font: '"Futura", "Century Gothic", "Trebuchet MS", sans-serif', glow: 0 },
    materials: MAT({ ball: { color: '#eef0f4', roughness: 0.03, metalness: 1 },
      wall: { color: '#6b3a1e', roughness: 0.35 }, cabinet: { color: '#5a1a32', roughness: 0.35 }, rail: { color: '#e0b05a', roughness: 0.2, metalness: 1 }, plastic: { color: '#e3cfa0', roughness: 0.35 }, rubber: { color: '#2f7a6c', roughness: 0.75 },
      post: { color: '#f0dfb4', roughness: 0.4 }, bumperBody: { color: '#2b0f1c', roughness: 0.3, metalness: 0.4 }, bumperCap: { color: '#f0dfb8', roughness: 0.25, emissive: '#ff6a4a' }, bumperRing: { color: '#e0a848' },
      flipper: { color: '#f3e6c8', roughness: 0.3 }, flipperRubber: { color: '#2f7a6c' }, sling: { color: '#e0483a', roughness: 0.7 }, target: { color: '#e0a848', roughness: 0.3, emissive: '#ffae30' }, dropTarget: { color: '#e0483a', roughness: 0.35 },
      rubberBall: { color: '#e0483a' }, starBall: { color: '#fff0c8' }, bubbleBall: { color: '#c8f4ff' },
    }),
    finishes: { wall: 'wood', cabinet: 'leather' },
    lighting: {
      background: ['#12060c', '#3a1626'], exposure: 0.95, env: 0.36,
      ambient: { color: '#ffeedd', intensity: 0.32 }, key: { color: '#fff1dc', intensity: 0.9, pos: [-20, 92, 30] },
      lights: [{ color: '#ffd9a0', intensity: 70, pos: [26, 84, 16], distance: 66 }, { color: '#ffb878', intensity: 65, pos: [26, 28, 16], distance: 60 }],
      bloom: { strength: 0.25, radius: 0.5, threshold: 0.96 },
    },
    backbox: { title: "GRAVITY'S DAY OFF", art: 'art/backglass.svg', bg: '#2b0f1c', fg: '#e0a848', font: '"Futura", "Century Gothic", sans-serif', frame: '#8a5a1c', panel: 'rgba(43,15,28,0.9)', display: { type: 'dmd', color: '#ffb84a' } },
    sound: { style: 'em', root: 60, scale: 'major', bright: 1.05, reverb: 0.26, music },
  },
  rules: {
    howTo: ['Hit THE SWITCH: gravity turns over.', 'Up there, hits fill a pot. Switch pays.', 'MASS x4 opens the gates: small or big.', '5 experiments, then GRAVITY QUITS.'],
    game: { balls: 3, replay: 480000, laneChange: false },
    shots: {
      switch: { on: 'kicker', id: 'switch', lamp: 'shotSwitch', name: 'THE SWITCH' },
      left: { on: 'portal', id: 'doorL', phase: 'in', lamp: 'shotLaneL', name: 'THE BLUE DOOR' },
      right: { on: 'portal', id: 'doorR', phase: 'in', lamp: 'shotLaneR', name: 'THE ORANGE DOOR' },
      spin: { on: 'spinner', name: 'SPIN IT' },
      time: { on: 'drop', lamp: 'shotTime', name: 'TIME' },
      bumper: { on: 'bumper', name: 'ATOMS' },
      mouse: { on: 'hole', lamp: 'shotMouse', name: 'THE MOUSE HOLE' },
      mass: { on: 'standup', lamp: 'shotMass', name: 'MASS' },
    },
    story: {
      name: 'Five Experiments',
      description: 'Hit three weights to light an experiment, then hit the switch.',
      start: 'switch',
      qualify: { shot: ['mass', 'time'], count: 3, say: 'EXPERIMENT IS LIT' },
      chapters: [
        { id: 'apples', name: 'APPLES FALL UP', lamp: 'ch1', image: 'art/chapters/apples.svg', intro: ['WHAT GOES DOWN', 'MUST COME UP'], time: 60, shotScore: 5000, award: 40000, goals: [{ shot: 'time', count: 3, say: 'SPELL TIME UP THERE' }] },
        { id: 'heavy', name: 'HEAVY HOMEWORK', lamp: 'ch2', image: 'art/chapters/heavy.svg', intro: ['A BALL AS HEAVY AS A STAR'], time: 50, shotScore: 6000, award: 50000, goals: [{ shot: 'mass', count: 3, say: 'HIT THREE WEIGHTS' }], onStart: [{ ball: { of: 'star' }, sec: 1 }] },
        { id: 'bubble', name: 'SOAP BUBBLE', lamp: 'ch3', image: 'art/chapters/bubble.svg', intro: ['HANDLE WITH CARE'], time: 50, shotScore: 1000, award: 50000, goals: [{ shot: 'spin', count: 10, say: 'SPIN THE WHEELS' }], onStart: [{ ball: { of: 'bubble', size: 1.3 }, sec: 1 }] },
        { id: 'sideways', name: 'WHICH WAY IS DOWN', lamp: 'ch4', image: 'art/chapters/sideways.svg', intro: ['HOLD ON'], time: 50, shotScore: 5000, award: 50000, goals: [{ shot: ['left', 'right'], count: 2, say: 'THROUGH TWO DOORS' }], every: { sec: 5, do: [[{ gravity: { turn: 28 }, sec: 1.5 }], [{ gravity: { turn: -28 }, sec: 1.5 }]] } },
        { id: 'small', name: 'THE MOUSE HOLE', lamp: 'ch5', image: 'art/chapters/small.svg', intro: ['SMALL ENOUGH', 'FOR A MOUSE HOLE'], time: 60, shotScore: 20000, award: 60000, goals: [{ shot: 'mouse', count: 1, say: 'FIND THE MOUSE HOLE' }], onStart: [{ ball: { size: 0.55 }, sec: 1 }] },
      ],
      finale: { id: 'chaos', name: 'GRAVITY QUITS', lamp: 'finale', image: 'art/chapters/chaos.svg', intro: ['HOLD ON TO SOMETHING', 'LIT SHOTS ARE JACKPOTS'], time: 45, multiball: 3, jackpot: { shots: ['switch', 'mass', 'time', 'left', 'right'], value: 4000, step: 500 }, onStart: [{ ballSave: 10 }],
        every: { sec: 9, do: [[{ gravity: { pull: -1 }, sec: 1 }, { quake: 0.6 }], [{ gravity: {}, sec: 1 }, { quake: 1 }]] } },
    },
  },
  files: {
    'plugins/switch.js': PLUGIN,
  },
};
