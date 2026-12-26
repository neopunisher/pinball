// Table layout: pure data, no rendering. Units are centimetres.
// x runs left→right (0..W), y runs from the drain (0) up-table to the top (L).
// Both the physics engine and the 3D builder read this file, so editing it
// reshapes the whole machine. Plugins may also push extra elements at runtime.

import '../core/sums.js'; // sums that come out the same everywhere: before anything here is worked out
export const W = 56;
export const L = 108;
const LANE_X = 52; // inner wall of the plunger lane
const mirror = (x) => LANE_X - x; // playfield is symmetric about x = 26

function arc(cx, cy, r, a0, a1, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function side(sign) {
  // Build one half (left = +1, right = -1) of the symmetric lower playfield.
  const X = sign > 0 ? (x) => x : mirror;
  const id = sign > 0 ? 'L' : 'R';
  const walls = [
    // outlane rail (separates outlane from inlane) + inlane guide that ends on the flipper hub (no nook for a ball to sit in)
    { id: 'rail' + id, mat: 'metal', pts: [[X(3.0), 38], [X(3.0), 22.5], [X(15.8), 13.1]] },
    // little rounded cap on top of the rail
    { id: 'railcap' + id, mat: 'metal', pts: [[X(3.0), 38], [X(3.0), 38.1]] },
  ];
  const sling = {
    id: 'sling' + id,
    mat: 'rubber',
    tri: [[X(7.2), 32], [X(7.2), 24.0], [X(12.6), 18.93]], // face runs tri[0] → tri[2]; the inlane runs underneath
    kick: 205,
    points: 10,
  };
  const flipper = {
    id: 'flip' + id,
    x: X(15.2), // 4.8 cm between the tips, a ball and three quarters, as on a real table
    y: 11.5,
    len: 9.5,
    rBase: 1.7,
    rTip: 0.95,
    rest: -0.52,
    up: 0.49,
    dir: sign, // +1 left flipper, -1 right (mirrored)
    key: id === 'L' ? 'left' : 'right',
  };
  const rollovers = [
    { id: 'in' + id, x: X(5.2), y: 29, r: 1.25, kind: 'inlane' },
    { id: 'out' + id, x: X(1.6 + (sign > 0 ? 0 : 0)), y: 29, r: 1.2, kind: 'outlane' },
  ];
  return { walls, sling, flipper, rollovers };
}

const left = side(1);
const right = side(-1);
// right outlane centre sits between rail (48.8) and wall (52): fix its x
right.rollovers[1].x = 50.4;

export const layout = {
  name: 'Silver Ball',
  howTo: ['Shoot the saucer to lock a ball.', 'The drop targets light the next lock.', 'Two locked balls start multiball:', 'then every ramp is a jackpot.'], // printed on a card beside the drain
  game: { replay: 550000, skill: { top1: 5000, top2: 25000, top3: 25000 } },
  width: W,
  length: L,
  ballRadius: 1.35,
  tiltDeg: 7,
  drainY: 0.9,
  laneX: LANE_X,

  walls: [
    // outer left wall, top arc, right wall
    { id: 'wallL', mat: 'wood', pts: [[0, 0], [0, 80]] },
    { id: 'arc', mat: 'wood', pts: arc(28, 80, 28, Math.PI, 0, 56) },
    { id: 'wallR', mat: 'wood', pts: [[56, 80], [56, 0]] },
    // plunger lane floor and inner wall, with a one-way gate at the top
    { id: 'laneFloor', mat: 'wood', pts: [[LANE_X, 0], [56, 0]] },
    { id: 'laneWall', mat: 'wood', pts: [[LANE_X, 0], [LANE_X, 85]] },
    ...left.walls,
    ...right.walls,
    // top lane guides (rounded rubber ends are posts below)
    { id: 'tg1', mat: 'plastic', pts: [[12.5, 94], [12.5, 100]] },
    { id: 'tg2', mat: 'plastic', pts: [[21.25, 94], [21.25, 100]] },
    { id: 'tg3', mat: 'plastic', pts: [[30.75, 94], [30.75, 100]] },
    { id: 'tg4', mat: 'plastic', pts: [[39.5, 94], [39.5, 100]] },
    { id: 'arcStop', mat: 'metal', oneWay: true, front: [0.79, 0.613], pts: [[12.5, 100], [10.8, 102.1]] }, // a full plunge drops into the lanes here; balls coming up the side pass
    { id: 'rampBack', mat: 'metal', pts: [[0, 81], [7.8, 72.6], [6.3, 63]] }, // leads balls that come down the side around the ramp's low end
    // spinner lane (right) walls
    { id: 'spinLane', mat: 'metal', pts: [[45.2, 57], [45.2, 72]] },
  ],

  posts: [
    { id: 'p3', x: 12.5, y: 94, r: 0.5, mat: 'metal' },
    { id: 'p4', x: 21.25, y: 94, r: 0.5, mat: 'metal' },
    { id: 'p5', x: 30.75, y: 94, r: 0.5, mat: 'metal' },
    { id: 'p6', x: 39.5, y: 94, r: 0.5, mat: 'metal' },
    { id: 'p7', x: 45.2, y: 57, r: 0.5, mat: 'metal' },
  ],

  bumpers: [
    { id: 'b1', x: 20, y: 75, r: 2.8, points: 100 },
    { id: 'b2', x: 32, y: 75, r: 2.8, points: 100 },
    { id: 'b3', x: 26, y: 65, r: 2.8, points: 100 },
  ],

  slings: [left.sling, right.sling],
  flippers: [left.flipper, right.flipper],

  // standup targets (static scoring faces, normal faces into the playfield)
  standups: [
    { id: 'st1', a: [51.2, 40], b: [51.2, 44.2], mat: 'plastic', points: 500 },
    { id: 'st2', a: [51.2, 45.8], b: [51.2, 50], mat: 'plastic', points: 500 },
  ],

  // a ball on a track of its own: hit it hard enough and it rings the target at the end
  captives: [{ id: 'captive', x: 15, y: 55.5, angleDeg: 98, len: 6, points: 500, target: 3000 }],

  // drop-target bank (hinged on the left wall, faces point +x)
  drops: [
    { id: 'd1', bank: 'A', a: [1, 46], b: [1, 49.4], points: 250 },
    { id: 'd2', bank: 'A', a: [1, 50.2], b: [1, 53.6], points: 250 },
    { id: 'd3', bank: 'A', a: [1, 54.4], b: [1, 57.8], points: 250 },
  ],

  rollovers: [
    { id: 'top1', x: 16.9, y: 96, r: 1.5, w: 7, kind: 'toplane', lamp: 'lane1' },
    { id: 'top2', x: 26, y: 96, r: 1.5, w: 7, kind: 'toplane', lamp: 'lane2' },
    { id: 'top3', x: 35.1, y: 96, r: 1.5, w: 7, kind: 'toplane', lamp: 'lane3' },
    ...left.rollovers,
    ...right.rollovers,
  ],

  spinners: [{ id: 'spin1', x: 48.6, y: 64, w: 5.4, h: 2.2, lamp: 'spinLamp' }],

  kickers: [{ id: 'saucer', x: 26, y: 47, r: 2.5, captureSpeed: 450, hold: 0.9, eject: { angle: Math.PI / 2, speed: 250, spread: 0.08 } }],

  ramps: [
    {
      id: 'ramp1',
      entry: { x: 3.4, y: 66, r: 2.6, minSpeed: 8 },
      exit: { maxSpeed: 95, spread: 6 },
      width: 4.2,
      // 3D centre-line (x, y, height above playfield)
      path: [
        [3.4, 64, 0.6], [4.5, 70, 1.8], [8, 80, 4.5], [16, 87, 6.8], [26, 89.5, 7.6],
        [36, 88, 6.8], [44, 83, 5.2], [47.4, 77.5, 4.2], [47.6, 72, 3.3], // it ends high enough for a ball to roll by underneath
      ],
    },
  ],

  // hinged flap at the top of the plunger lane: the ball pushes it open from the lane side,
  // a ball coming back from the playfield is stopped by it (it can't swing past vertical)
  gates: [{ id: 'laneGate', hx: LANE_X, hy: 85, len: 10.5, a0: Math.PI / 2, open: 1.0, inertia: 22 }],

  plunger: { x0: 52, x1: 56, rest: 3.0, min: 0.4 },

  // Lamps (inserts). `group` lets plugins address several at once.
  lamps: [
    { id: 'lane1', x: 16.9, y: 96, size: 1.6, shape: 'circle', color: '#ffd24a', group: 'lanes' },
    { id: 'lane2', x: 26, y: 96, size: 1.6, shape: 'circle', color: '#ffd24a', group: 'lanes' },
    { id: 'lane3', x: 35.1, y: 96, size: 1.6, shape: 'circle', color: '#ffd24a', group: 'lanes' },
    { id: 'inL', x: 5.2, y: 29, size: 1.2, shape: 'circle', color: '#4af0ff', group: 'inlanes' },
    { id: 'inR', x: 46.8, y: 29, size: 1.2, shape: 'circle', color: '#4af0ff', group: 'inlanes' },
    { id: 'outL', x: 1.6, y: 29, size: 1.1, shape: 'circle', color: '#ff5a5a', group: 'outlanes' },
    { id: 'outR', x: 50.4, y: 29, size: 1.1, shape: 'circle', color: '#ff5a5a', group: 'outlanes' },
    { id: 'dropA1', x: 3.6, y: 47.7, size: 1.0, shape: 'circle', color: '#ff6ad5', group: 'drops' },
    { id: 'dropA2', x: 3.6, y: 51.9, size: 1.0, shape: 'circle', color: '#ff6ad5', group: 'drops' },
    { id: 'dropA3', x: 3.6, y: 56.1, size: 1.0, shape: 'circle', color: '#ff6ad5', group: 'drops' },
    { id: 'spinLamp', x: 48.6, y: 58.5, size: 1.6, shape: 'arrow', color: '#7dff6a', rot: Math.PI / 2, group: 'shots' },
    { id: 'rampLamp', x: 6.6, y: 61.2, size: 1.7, shape: 'arrow', color: '#ffb347', rot: Math.PI / 2, group: 'shots' },
    { id: 'lock1', x: 22.2, y: 53.6, size: 1.1, shape: 'circle', color: '#ff3b3b', group: 'locks' },
    { id: 'lock2', x: 26, y: 54.4, size: 1.1, shape: 'circle', color: '#ff3b3b', group: 'locks' },
    { id: 'lock3', x: 29.8, y: 53.6, size: 1.1, shape: 'circle', color: '#ff3b3b', group: 'locks' },
    { id: 'mystery', x: 26, y: 42.4, size: 1.5, shape: 'star', color: '#c77dff', group: 'shots' },
    { id: 'mult2', x: 21, y: 36.5, size: 1.1, shape: 'circle', color: '#4af0ff', group: 'mult' },
    { id: 'mult3', x: 26, y: 35.5, size: 1.1, shape: 'circle', color: '#4af0ff', group: 'mult' },
    { id: 'mult5', x: 31, y: 36.5, size: 1.1, shape: 'circle', color: '#4af0ff', group: 'mult' },
    { id: 'extra', x: 26, y: 27, size: 1.5, shape: 'star', color: '#ffe14a', group: 'shots' },
    { id: 'save', x: 26, y: 22, size: 1.4, shape: 'circle', color: '#5aff8c', group: 'shots' },
    { id: 'jackpot', x: 38.5, y: 87, size: 1.6, shape: 'star', color: '#ffe14a', group: 'shots' },
  ],

  // painted text on the playfield, drawn by the skin (font and colours are skin-owned)
  labels: [
    { text: 'BUMPERS', x: 26, y: 83.5, size: 1.8, color: 'accent' },
    { text: 'SPIN', x: 48.6, y: 55.5, size: 1.5, color: 'text' },
    { text: 'RAMP', x: 6.2, y: 58.4, size: 1.3, color: 'text', rot: Math.PI / 2 },
    { text: 'LOCK', x: 26, y: 57.4, size: 1.6, color: 'accent2' },
    { text: 'RING IT', x: 15.6, y: 51.2, size: 1.3, color: 'accent2' },
    { text: 'MYSTERY', x: 26, y: 39.5, size: 1.5, color: 'accent' },
    { text: 'BONUS', x: 26, y: 33.2, size: 1.3, color: 'text' },
    { text: 'IN', x: 5.2, y: 25.6, size: 1.1, color: 'text' },
    { text: 'IN', x: 46.8, y: 25.6, size: 1.1, color: 'text' },
    { text: 'OUT', x: 1.6, y: 25.4, size: 0.9, color: 'accent2', rot: 0 },
    { text: 'OUT', x: 50.4, y: 25.4, size: 0.9, color: 'accent2', rot: 0 },
    { text: 'SHOOT AGAIN', x: 26, y: 19.5, size: 1.2, color: 'accent' },
  ],

  // art anchors used by skins' painters (rings around bumpers, etc.)
  lampGroups: {},
};
