// Authoring script for the bundled machines. It writes plain data into machines/<id>/ :
// machine.json, physics.json, table.json, skin.json, rules.json (+ art via tools/art/*.mjs).
// The folders are the source of truth the game loads; this script is just a faster pen than
// typing five tables' coordinates by hand.   Run:  npm run machines
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { MACHINES_DIR } from './machines-lib.mjs';

const W = 56;
const L = 108;
const LANE = 52;
const r1 = (n) => Math.round(n * 100) / 100;

// ---- shared lower playfield (slings, inlanes, main flippers, top lanes, plunger) -------------
function base(o = {}) {
  const t = {
    width: W,
    length: L,
    laneX: LANE,
    walls: [
      { id: 'wallL', mat: 'wood', outer: true, pts: [[0, 0], [0, 80]] },
      { id: 'arc', mat: 'wood', outer: true, pts: [{ arc: [28, 80, 28, 180, 0, 56] }] },
      { id: 'wallR', mat: 'wood', outer: true, pts: [[56, 80], [56, 0]] },
      { id: 'laneFloor', mat: 'wood', pts: [[LANE, 0], [56, 0]] },
      { id: 'laneWall', mat: 'wood', pts: [[LANE, 0], [LANE, 85]] },
      { id: 'railL', mat: 'metal', style: 'wire', pts: [[3, 38], [3, 22.5], [14.8, 13.1]] },
      { id: 'railR', mat: 'metal', style: 'wire', pts: [[49, 38], [49, 22.5], [37.2, 13.1]] },
      { id: 'tg1', mat: 'plastic', pts: [[12.5, 94], [12.5, 100]] },
      { id: 'tg2', mat: 'plastic', pts: [[21.25, 94], [21.25, 100]] },
      { id: 'tg3', mat: 'plastic', pts: [[30.75, 94], [30.75, 100]] },
      { id: 'tg4', mat: 'plastic', pts: [[39.5, 94], [39.5, 100]] },
    ],
    posts: [
      { id: 'p1', x: 14, y: 43, r: 1.0, mat: 'rubber' },
      { id: 'p2', x: 38, y: 43, r: 1.0, mat: 'rubber' },
      { id: 'p3', x: 12.5, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p4', x: 21.25, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p5', x: 30.75, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p6', x: 39.5, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p8', x: 11, y: 38, r: 0.9, mat: 'rubber' },
      { id: 'p9', x: 41, y: 38, r: 0.9, mat: 'rubber' },
    ],
    bumpers: [],
    slings: [
      { id: 'slingL', mat: 'rubber', tri: [[7.2, 32], [7.2, 24], [12.6, 18.93]], points: 10 },
      { id: 'slingR', mat: 'rubber', tri: [[44.8, 32], [44.8, 24], [39.4, 18.93]], points: 10 },
    ],
    flippers: [
      { id: 'flipL', x: 14.2, y: 11.5, len: 8.6, rBase: 1.7, rTip: 0.95, restDeg: -29.8, upDeg: 28.1, dir: 1, key: 'left' },
      { id: 'flipR', x: 37.8, y: 11.5, len: 8.6, rBase: 1.7, rTip: 0.95, restDeg: -29.8, upDeg: 28.1, dir: -1, key: 'right' },
    ],
    standups: [],
    drops: [],
    rollovers: [
      { id: 'top1', x: 16.9, y: 96, r: 1.5, kind: 'toplane', lamp: 'lane1' },
      { id: 'top2', x: 26, y: 96, r: 1.5, kind: 'toplane', lamp: 'lane2' },
      { id: 'top3', x: 35.1, y: 96, r: 1.5, kind: 'toplane', lamp: 'lane3' },
      { id: 'inL', x: 5.2, y: 29, r: 1.25, kind: 'inlane' },
      { id: 'outL', x: 1.6, y: 29, r: 1.2, kind: 'outlane' },
      { id: 'inR', x: 46.8, y: 29, r: 1.25, kind: 'inlane' },
      { id: 'outR', x: 50.4, y: 29, r: 1.2, kind: 'outlane' },
    ],
    spinners: [],
    kickers: [],
    holes: [],
    magnets: [],
    ramps: [],
    gates: [{ id: 'laneGate', hx: LANE, hy: 85, len: 10.5, a0Deg: 90, openDeg: 57.3, inertia: 22 }],
    plunger: { x0: LANE, x1: 56, rest: 3.0, min: 0.4 },
    lamps: [
      { id: 'lane1', x: 16.9, y: 96, size: 1.6, shape: 'circle', color: o.lane || '#ffd24a', group: 'lanes' },
      { id: 'lane2', x: 26, y: 96, size: 1.6, shape: 'circle', color: o.lane || '#ffd24a', group: 'lanes' },
      { id: 'lane3', x: 35.1, y: 96, size: 1.6, shape: 'circle', color: o.lane || '#ffd24a', group: 'lanes' },
      { id: 'inL', x: 5.2, y: 29, size: 1.2, shape: 'circle', color: '#4af0ff', group: 'inlanes' },
      { id: 'inR', x: 46.8, y: 29, size: 1.2, shape: 'circle', color: '#4af0ff', group: 'inlanes' },
      { id: 'outL', x: 1.6, y: 29, size: 1.1, shape: 'circle', color: '#ff5a5a', group: 'outlanes' },
      { id: 'outR', x: 50.4, y: 29, size: 1.1, shape: 'circle', color: '#ff5a5a', group: 'outlanes' },
      { id: 'mult2', x: 21, y: 34.5, size: 1.1, shape: 'circle', color: '#4af0ff', group: 'mult' },
      { id: 'mult3', x: 26, y: 33.5, size: 1.1, shape: 'circle', color: '#4af0ff', group: 'mult' },
      { id: 'mult5', x: 31, y: 34.5, size: 1.1, shape: 'circle', color: '#4af0ff', group: 'mult' },
      { id: 'extra', x: 26, y: 27, size: 1.5, shape: 'star', color: '#ffe14a', group: 'shots' },
      { id: 'save', x: 26, y: 21.5, size: 1.4, shape: 'circle', color: '#5aff8c', group: 'shots' },
    ],
    labels: [],
    flashers: [
      { id: 'flL', x: 9, y: 25.3, z: 2.1, color: o.flash || '#ffffff', group: 'slings' },
      { id: 'flR', x: 43, y: 25.3, z: 2.1, color: o.flash || '#ffffff', group: 'slings' },
      { id: 'flT1', x: 21.25, y: 97, z: 2.9, r: 0.9, color: o.flash2 || '#ffd27a', group: 'top' },
      { id: 'flT2', x: 30.75, y: 97, z: 2.9, r: 0.9, color: o.flash2 || '#ffd27a', group: 'top' },
    ],
    toys: [],
  };
  return t;
}

// story lamps on a ring: five chapters over the top, the finale at the bottom
function storyRing(cx, cy, rad, colors) {
  const out = [];
  [198, 144, 90, 36, -18].forEach((a, i) => out.push({ id: 'ch' + (i + 1), x: r1(cx + rad * Math.cos((a * Math.PI) / 180)), y: r1(cy + rad * Math.sin((a * Math.PI) / 180)), size: 1.25, shape: 'circle', color: colors[i % colors.length], group: 'story' }));
  out.push({ id: 'finale', x: cx, y: r1(cy - rad), size: 1.5, shape: 'star', color: '#ffe14a', group: 'story' });
  return out;
}
// small chase lamps along a tunnel so you can follow the ball under the playfield
function chase(path, n, color) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = ((i + 0.5) / n) * (path.length - 1);
    const k = Math.floor(f);
    const u = f - k;
    out.push({ id: 'tun' + (i + 1), x: r1(path[k][0] + (path[k + 1][0] - path[k][0]) * u), y: r1(path[k][1] + (path[k + 1][1] - path[k][1]) * u), size: 0.55, shape: 'circle', color, group: 'tunnel' });
  }
  return out;
}

// ---- layout A: ramp + wire rail across the table, scoop with a tunnel, upper flipper, magnet --
// `flip` mirrors the whole upper playfield, which makes a different-playing table from the same parts.
function layoutA({ flip = false, colors, toy, bumpers }) {
  const X = flip ? (x) => r1(LANE - x) : (x) => x;
  const A = flip ? (d) => 180 - d : (d) => d;
  const t = base(colors);
  const pt = ([x, y]) => [X(x), y];
  t.walls.push(
    { id: 'orbitWall', mat: 'metal', style: 'wire', pts: [[45.2, 55], [45.2, 67.5]].map(pt) },
    { id: 'rampGuideA', mat: 'metal', pts: [[34.2, 53.5], [34.8, 65]].map(pt) },
    { id: 'rampGuideB', mat: 'metal', pts: [[39.3, 54], [39.3, 66.1]].map(pt) },
    { id: 'backstop', mat: 'metal', pts: [[34.8, 65], [45.2, 67.5]].map(pt) },
    { id: 'flipGuide', mat: 'metal', pts: [[0, 65.5], [2.2, 61.5]].map(pt) }, // or a ball rests between the side wall and the upper flipper
  );
  t.posts.push({ id: 'gp1', x: X(34.2), y: 53.5, r: 0.5, mat: 'metal' }, { id: 'gp2', x: X(39.3), y: 54, r: 0.5, mat: 'metal' }, { id: 'gp3', x: X(45.2), y: 55, r: 0.5, mat: 'metal' });
  t.flippers.push({ id: 'flipU', x: X(1.6), y: 60, len: 6.6, rBase: 1.5, rTip: 0.9, restDeg: -29.8, upDeg: 29.8, dir: flip ? -1 : 1, key: flip ? 'right' : 'left', power: 0.92 });
  [[41.5, 44.9], [45.7, 49.1], [49.9, 53.3]].forEach(([a, b], i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: [X(1), a], b: [X(1), b], points: 250 }));
  t.standups.push({ id: 'st1', a: [X(51.2), 40], b: [X(51.2), 44.2], mat: 'plastic', points: 500 }, { id: 'st2', a: [X(51.2), 45.8], b: [X(51.2), 50], mat: 'plastic', points: 500 });
  for (const [i, [x, y]] of (bumpers || [[17, 84], [31, 82.5], [23.5, 75.5]]).entries()) t.bumpers.push({ id: 'b' + (i + 1), x: X(x), y, r: 2.8, points: 100 });
  t.kickers.push({ id: 'saucer', x: X(42), y: 79, r: 2.5, hold: 0.9, eject: { angleDeg: A(190.7), speed: 180, spread: 0.1 } });
  t.spinners.push({ id: 'spin1', x: X(48.6), y: 62, w: 5.4, h: 2.2 });
  t.holes.push({ id: 'scoop', x: X(42.25), y: 62, r: 2.3, to: 'tunnel', points: 1500 });
  const tun = [[42.25, 62, -4.4], [37, 51, -4.6], [25, 45, -4.6], [11, 53, -4.6], [4.4, 64, -4.4], [4.4, 67, -4.3]].map(([x, y, z]) => [X(x), y, z]);
  t.ramps.push({ id: 'tunnel', kind: 'tunnel', speed: 95, path: tun, exit: { pop: true, vx: 0, vy: -25 } });
  t.ramps.push({
    id: 'ramp',
    entry: { x: X(36.8), y: 56.5, r: 2.0, minSpeed: 30 },
    width: 4.2,
    path: [[36.6, 55, 0.15], [36.9, 60, 0.9], [37.3, 66, 2.9], [37.4, 73, 5.2], [35.5, 82, 6.8], [30, 89.5, 7.4], [22, 92.5, 7.2], [13, 90.5, 6.6], [6.5, 84, 6.0], [3.6, 74, 5.4], [3.2, 60, 4.6], [3.2, 48, 3.6], [3.7, 40, 2.4], [5.2, 35.5, 1.0], [5.2, 33.5, 0.2]].map(([x, y, z]) => [X(x), y, z]),
    styles: [[0, 'ramp'], [5, 'wire']],
    exit: { maxSpeed: 85, spread: 4 },
  });
  t.magnets.push({ id: 'magnet', x: 26, y: 49, r: 9, core: 1.5, color: colors.magnet });
  t.lamps.push(
    ...[43.2, 47.4, 51.6].map((y, i) => ({ id: 'dropA' + (i + 1), x: X(3.6), y, size: 1.0, shape: 'circle', color: colors.drop || '#ff6ad5', group: 'drops' })),
    { id: 'shotOrbit', x: X(48.6), y: 51.5, size: 1.4, shape: 'arrow', color: '#7dff6a', rotDeg: 90, group: 'shots' },
    { id: 'shotScoop', x: X(42.25), y: 50.3, size: 1.4, shape: 'arrow', color: '#c77dff', rotDeg: 90, group: 'shots' },
    { id: 'shotRamp', x: X(36.5), y: 49.3, size: 1.4, shape: 'arrow', color: '#ffb347', rotDeg: 90, group: 'shots' },
    { id: 'shotSaucer', x: X(42), y: 74.2, size: 1.2, shape: 'star', color: '#ffe14a', group: 'shots' },
    { id: 'shotDrops', x: X(6.9), y: 47.4, size: 1.3, shape: 'arrow', color: colors.drop || '#ff6ad5', rotDeg: A(180), group: 'shots' },
    { id: 'jackpot', x: 26, y: 62.5, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(26, 49, 7.6, colors.story),
    ...chase(tun, 5, colors.tunnel || '#5affea'),
  );
  t.flashers.push({ id: 'flMid', x: X(40), y: 66.3, z: 2.4, color: colors.flash2 || '#ffd27a', group: 'mid' });
  if (toy) t.toys.push(...toy(X));
  return t;
}

// ---- layout B: the house geometry (side ramp over the top, spinner lane, centre shot) with extras --
function layoutB({ flip = false, colors, bumpers, center, toys, magnet, wire = true }) {
  const X = flip ? (x) => r1(LANE - x) : (x) => x;
  const A = flip ? (d) => 180 - d : (d) => d;
  const t = base(colors);
  t.walls.push({ id: 'spinLane', mat: 'metal', style: 'wire', pts: [[X(45.2), 57], [X(45.2), 72]] });
  t.posts.push({ id: 'p7', x: X(45.2), y: 57, r: 0.5, mat: 'metal' });
  for (const [i, [x, y, r]] of bumpers.entries()) t.bumpers.push({ id: 'b' + (i + 1), x: X(x), y, r: r || 2.8, points: 100 });
  t.standups.push({ id: 'st1', a: [X(51.2), 40], b: [X(51.2), 44.2], mat: 'plastic', points: 500 }, { id: 'st2', a: [X(51.2), 45.8], b: [X(51.2), 50], mat: 'plastic', points: 500 });
  [[46, 49.4], [50.2, 53.6], [54.4, 57.8]].forEach(([a, b], i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: [X(1), a], b: [X(1), b], points: 250 }));
  t.spinners.push({ id: 'spin1', x: X(48.6), y: 64, w: 5.4, h: 2.2 });
  t.ramps.push({
    id: 'ramp',
    entry: { x: X(3.4), y: 66, r: 2.3, minSpeed: 40 },
    width: 4.2,
    path: [[3.4, 64, 0.6], [4.5, 70, 1.8], [8, 80, 4.5], [16, 87, 6.8], [26, 89.5, 7.6], [36, 88, 6.8], [44, 83, 4.8], [48.2, 77, 2.4], [48.6, 72, 1.0]].map(([x, y, z]) => [X(x), y, z]),
    styles: wire ? [[0, 'ramp'], [3, 'wire']] : [[0, 'ramp']],
    exit: { maxSpeed: 95, spread: 6 },
  });
  t.lamps.push(
    ...[47.7, 51.9, 56.1].map((y, i) => ({ id: 'dropA' + (i + 1), x: X(3.6), y, size: 1.0, shape: 'circle', color: colors.drop || '#ff6ad5', group: 'drops' })),
    { id: 'shotOrbit', x: X(48.6), y: 54, size: 1.5, shape: 'arrow', color: '#7dff6a', rotDeg: 90, group: 'shots' },
    { id: 'shotRamp', x: X(6.4), y: 60.6, size: 1.5, shape: 'arrow', color: '#ffb347', rotDeg: 90, group: 'shots' },
    { id: 'shotDrops', x: X(7), y: 51.9, size: 1.3, shape: 'arrow', color: colors.drop || '#ff6ad5', rotDeg: A(180), group: 'shots' },
    { id: 'shotCenter', x: 26, y: 41.2, size: 1.5, shape: 'arrow', color: '#c77dff', rotDeg: 90, group: 'shots' },
    { id: 'jackpot', x: X(38.5), y: 87, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
  );
  center(t, X, A);
  if (magnet) t.magnets.push({ id: 'magnet', x: X(magnet[0]), y: magnet[1], r: 8, core: 1.5, color: colors.magnet });
  if (toys) t.toys.push(...toys(X));
  return t;
}

// ---- layout C: the table is a face. Two bumpers are its eyes and a third its nose; five drop targets
// are the teeth of a smile that cups the mouth, a hole you reach from below by knocking teeth out, or
// from above by falling in. What it swallows comes back out further down the line.
function layoutFace({ colors, toys }) {
  const t = base(colors);
  const smile = (r, deg) => [r1(26 + r * Math.cos((deg * Math.PI) / 180)), r1(71 + r * Math.sin((deg * Math.PI) / 180))];
  const teeth = [236, 253, 270, 287, 304];
  t.walls.push({ id: 'spinLane', mat: 'metal', style: 'wire', pts: [[6.8, 57], [6.8, 72]] });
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
    path: [[48.6, 64, 0.6], [47.5, 70, 1.8], [44, 80, 4.5], [36, 87, 6.8], [26, 89.5, 7.6], [16, 88, 7.1], [8, 82, 6.4], [4, 72, 5.6], [3.2, 60, 4.6], [3.2, 48, 3.6], [3.7, 40, 2.4], [5.2, 35.5, 1.0], [5.2, 33.5, 0.2]],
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

// ---- toys (figures built from primitives) -------------------------------------------------------
const lighthouse = (x, y) => ({
  id: 'lighthouse', x, y, z: 3.6,
  parts: [
    { shape: 'cyl', size: [2.3, 2.0, 1.0], at: [0, 0, 0.5], color: '#5c5f66' },
    { shape: 'cyl', size: [1.9, 1.3, 9], at: [0, 0, 5.5], color: '#f4efe2' },
    { shape: 'cyl', size: [1.82, 1.68, 1.5], at: [0, 0, 3.0], color: '#d8262c' },
    { shape: 'cyl', size: [1.56, 1.43, 1.5], at: [0, 0, 7.0], color: '#d8262c' },
    { shape: 'cyl', size: [1.9, 1.9, 0.3], at: [0, 0, 10.1], color: '#22252b' },
    { shape: 'sphere', size: [1.05], at: [0, 0, 11.2], color: '#fff1b0', emissive: '#ffcf4a', glow: 3 },
    { shape: 'cone', size: [1.5, 1.6], at: [0, 0, 12.9], color: '#d8262c' },
  ],
});
const ghost = (x, y) => ({
  id: 'ghost', x, y, r: 1.7, points: 1500,
  parts: [
    { shape: 'cyl', size: [1.7, 1.7, 0.5], at: [0, 0, 0.25], color: '#2a1b3d' },
    { shape: 'cyl', size: [0.35, 0.35, 1.2], at: [0, 0, 1.0], color: '#9aa0aa', metalness: 1, roughness: 0.3 },
    { shape: 'sphere', size: [1.7, 1.6, 2.3], at: [0, 0, 3.6], color: '#eafff2', emissive: '#7dffb0', glow: 0.7 },
    { shape: 'sphere', size: [0.36, 0.2, 0.5], at: [-0.62, -1.35, 4.2], color: '#0a0a12' },
    { shape: 'sphere', size: [0.36, 0.2, 0.5], at: [0.62, -1.35, 4.2], color: '#0a0a12' },
    { shape: 'sphere', size: [0.45, 0.2, 0.62], at: [0, -1.45, 3.0], color: '#0a0a12' },
  ],
});
const tombstone = (x, y, z = 3.6) => ({
  id: 'tomb' + Math.round(x), x, y, z,
  parts: [
    { shape: 'box', size: [3.2, 0.8, 3.6], at: [0, 0, 1.8], color: '#6d7480', roughness: 0.9 },
    { shape: 'cyl', size: [1.6, 1.6, 0.8], at: [0, 0, 3.6], rot: [Math.PI / 2, 0, 0], color: '#6d7480', roughness: 0.9 },
    { shape: 'box', size: [1.6, 0.2, 0.35], at: [0, -0.45, 3.0], color: '#2b2f36' },
    { shape: 'box', size: [0.35, 0.2, 1.8], at: [0, -0.45, 2.6], color: '#2b2f36' },
  ],
});
const bunny = (x, y) => ({
  id: 'bunny', x, y, r: 1.6, points: 1000,
  parts: [
    { shape: 'cyl', size: [1.6, 1.6, 0.5], at: [0, 0, 0.25], color: '#ff8fc7' },
    { shape: 'sphere', size: [1.45, 1.3, 1.6], at: [0, 0, 2.0], color: '#ffffff' },
    { shape: 'sphere', size: [1.05], at: [0, -0.2, 3.9], color: '#ffffff' },
    { shape: 'sphere', size: [0.3, 0.25, 1.3], at: [-0.5, 0, 5.4], color: '#ffffff' },
    { shape: 'sphere', size: [0.3, 0.25, 1.3], at: [0.5, 0, 5.4], color: '#ffffff' },
    { shape: 'sphere', size: [0.14, 0.14, 0.9], at: [-0.5, -0.18, 5.4], color: '#ffb0d6' },
    { shape: 'sphere', size: [0.14, 0.14, 0.9], at: [0.5, -0.18, 5.4], color: '#ffb0d6' },
    { shape: 'sphere', size: [0.17], at: [-0.4, -1.1, 4.1], color: '#1b1b2a' },
    { shape: 'sphere', size: [0.17], at: [0.4, -1.1, 4.1], color: '#1b1b2a' },
    { shape: 'sphere', size: [0.2, 0.15, 0.15], at: [0, -1.2, 3.75], color: '#ff5f9e' },
  ],
});
const rocket = (x, y) => ({
  id: 'rocket', x, y, z: 3.6, spin: 0.6,
  parts: [
    { shape: 'cyl', size: [1.5, 1.5, 6], at: [0, 0, 4.6], color: '#f5f7ff', roughness: 0.25 },
    { shape: 'cone', size: [1.5, 2.6], at: [0, 0, 8.9], color: '#ff4d6d' },
    { shape: 'sphere', size: [0.6, 0.3, 0.6], at: [0, -1.35, 5.6], color: '#7fe3ff', emissive: '#48c8ff', glow: 1.5 },
    { shape: 'box', size: [4.6, 0.3, 2.0], at: [0, 0, 2.2], color: '#ff4d6d' },
    { shape: 'box', size: [0.3, 4.6, 2.0], at: [0, 0, 2.2], color: '#ff4d6d' },
    { shape: 'cone', size: [1.0, 1.6], at: [0, 0, 0.9], rot: [Math.PI, 0, 0], color: '#ffd24a', emissive: '#ff9a1f', glow: 2.5 },
  ],
});
const burger = (x, y) => ({
  id: 'burger', x, y, r: 1.9, points: 1000,
  parts: [
    { shape: 'cyl', size: [1.9, 1.9, 0.4], at: [0, 0, 0.2], color: '#c8ccd4', metalness: 1, roughness: 0.25 },
    { shape: 'cyl', size: [1.75, 1.85, 0.8], at: [0, 0, 1.1], color: '#d99a4e' },
    { shape: 'cyl', size: [1.95, 1.95, 0.6], at: [0, 0, 1.8], color: '#5a2d16', roughness: 0.9 },
    { shape: 'box', size: [3.7, 3.7, 0.16], at: [0, 0, 2.2], rot: [0, 0, 0.5], color: '#ffc928' },
    { shape: 'cyl', size: [2.0, 2.0, 0.22], at: [0, 0, 2.42], color: '#4fb54a' },
    { shape: 'cyl', size: [1.8, 1.8, 0.25], at: [0, 0, 2.66], color: '#e23b2e' },
    { shape: 'sphere', size: [1.85, 1.85, 1.15], at: [0, 0, 2.9], color: '#e0a253' },
  ],
});
const shake = (x, y) => ({
  id: 'shake', x, y, z: 3.6,
  parts: [
    { shape: 'cyl', size: [0.9, 1.5, 4.2], at: [0, 0, 2.6], color: '#ffd7ea', roughness: 0.15 },
    { shape: 'cyl', size: [1.3, 1.3, 0.3], at: [0, 0, 0.3], color: '#c8ccd4', metalness: 1, roughness: 0.2 },
    { shape: 'sphere', size: [1.45, 1.45, 0.9], at: [0, 0, 4.9], color: '#ffffff' },
    { shape: 'sphere', size: [0.4], at: [0, 0, 5.9], color: '#e0142c', emissive: '#e0142c', glow: 0.6 },
    { shape: 'cyl', size: [0.13, 0.13, 3.4], at: [0.7, 0, 5.6], rot: [0, 0.35, 0], color: '#28d7d0' },
  ],
});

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
// a round yellow head for the corners, with something to wear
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

// ---- the machines ---------------------------------------------------------------------------
const AUTHORS = [{ name: 'Carter Cole', github: 'neopunisher' }];
const MAT = (o) => ({
  wall: { color: '#5b3a1e', roughness: 0.55 },
  rail: { color: '#d9dde3', roughness: 0.18, metalness: 1 },
  plastic: { color: '#f2ead0', roughness: 0.35 },
  rubber: { color: '#d8262c', roughness: 0.8 },
  post: { color: '#f3f3f3', roughness: 0.6 },
  bumperBody: { color: '#222a38', roughness: 0.4, metalness: 0.6 },
  bumperCap: { color: '#f5efe0', roughness: 0.3, emissive: '#ff3b2f' },
  bumperRing: { color: '#ffcf3a' },
  flipper: { color: '#f2f2f2', roughness: 0.4 },
  flipperRubber: { color: '#d8262c' },
  sling: { color: '#d8262c', roughness: 0.8 },
  target: { color: '#ffcf3a', roughness: 0.4, emissive: '#ffae00' },
  dropTarget: { color: '#ff5a4d', roughness: 0.45 },
  cabinet: { color: '#3b2413', roughness: 0.6 },
  ramp: { color: '#c8e7ff', roughness: 0.08, metalness: 0.2, opacity: 0.5 },
  ball: { color: '#c9ced6', roughness: 0.03, metalness: 1 },
  plunger: { color: '#c9ccd1', roughness: 0.3, metalness: 1 },
  ...o,
});

const machines = [];

// 1. BEACON POINT: moody, for grown-ups. A lighthouse keeper's long night.
machines.push({
  manifest: {
    format: 1, id: 'beacon-point', name: 'Beacon Point', version: '1.0.0', order: 10, theme: 'moody',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A lighthouse keeper, a storm and something large under the water. Three flippers, a wire rail across the table, a smuggler\'s tunnel and a magnet.',
    plugins: ['plugins/beacon.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.8, flipper: { upSpeed: 37 }, nudge: { strength: 26, limit: 3, window: 4, warnings: 1 }, magnet: { strength: 2900, hold: 1.3, fling: 190 } },
  table: layoutA({
    colors: { lane: '#ffd24a', flash: '#dff3ff', flash2: '#ffd27a', magnet: '#35e0c8', drop: '#ff7a59', tunnel: '#5affea', story: ['#ffd24a', '#9fd8ff', '#ff7a59', '#35e0c8', '#c9a2ff'] },
    toy: () => [lighthouse(4.6, 103.6)],
  }),
  skin: {
    palette: { bg1: '#0d2a44', bg2: '#06131f', line: '#f3e2b3', accent: '#ffc94a', accent2: '#ff6a4d', text: '#fdf3d7', ui: '#ffc94a' },
    playfield: { art: 'art/playfield.svg', font: 'Georgia, serif', glow: 0 },
    materials: MAT({ wall: { color: '#2b1c12', roughness: 0.6 }, cabinet: { color: '#10202e', roughness: 0.5 }, rubber: { color: '#16181c', roughness: 0.85 }, sling: { color: '#f1ede2', roughness: 0.7 }, flipperRubber: { color: '#d8262c' }, bumperCap: { color: '#f5efe0', roughness: 0.3, emissive: '#ffb02e' }, bumperRing: { color: '#ffc94a' }, target: { color: '#ffc94a', roughness: 0.4, emissive: '#ff9a00' }, dropTarget: { color: '#ff6a4d', roughness: 0.45 }, ramp: { color: '#bfe9ff', roughness: 0.08, metalness: 0.2, opacity: 0.45 } }),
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
    game: { balls: 3 },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'CLIMB THE STAIRS' },
      scoop: { on: 'hole', id: 'scoop', lamp: 'shotScoop', name: 'THE CAVE' },
      saucer: { on: 'kicker', id: 'saucer', lamp: 'shotSaucer', name: 'THE LANTERN ROOM' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SOUND THE HORN' },
      drop: { on: 'drop', lamp: 'shotDrops', name: 'SIGNAL S O S' },
      bank: { on: 'bank:complete' },
      bumper: { on: 'bumper', name: 'RIDE THE SWELL' },
      grab: { on: 'magnet', phase: 'grab', name: 'THE KRAKEN' },
    },
    story: {
      name: 'The Long Night',
      description: 'Shoot the cave to start a chapter. Finish its goals before the clock runs out; knock down S-O-S to light the next one. Five chapters, then the storm.',
      start: 'scoop',
      qualify: { shot: 'bank', count: 1, say: 'THE CAVE IS LIT' },
      chapters: [
        { id: 'lamp', name: 'LIGHT THE LAMP', lamp: 'ch1', image: 'art/chapters/lamp.svg', intro: ['THE LAMP IS OUT', 'CLIMB THE STAIRS'], time: 50, ordered: true, shotScore: 5000, award: 50000,
          goals: [{ shot: 'ramp', count: 2, say: 'CLIMB THE STAIRS' }, { shot: 'saucer', count: 1, say: 'LIGHT THE LANTERN' }],
          onStart: [{ gi: 0.3, color: '#3a66ff' }], onComplete: [{ gi: 1 }, { show: 'radial', x: 42, y: 79, dur: 1.6 }] },
        { id: 'fog', name: 'FOG BANK', lamp: 'ch2', image: 'art/chapters/fog.svg', intro: ['SHIPS ARE BLIND', 'SOUND THE HORN'], time: 45, shotScore: 600, award: 40000,
          goals: [{ shot: 'orbit', count: 18, say: 'SOUND THE HORN' }],
          onStart: [{ gi: 0.45, color: '#cfe3ee' }, { sound: 'foghorn' }], every: { sec: 9, do: [{ sound: 'foghorn' }] } },
        { id: 'ship', name: 'SHIP IN DISTRESS', lamp: 'ch3', image: 'art/chapters/ship.svg', intro: ['S O S', 'LAUNCH THE LIFEBOAT'], time: 55, ordered: true, shotScore: 4000, award: 60000,
          goals: [{ shot: 'drop', count: 3, say: 'ANSWER S O S' }, { shot: 'scoop', count: 1, say: 'LAUNCH THE LIFEBOAT' }],
          onStart: [{ gi: 0.6, color: '#ff6a4d' }, { flash: 'all', dur: 1 }] },
        { id: 'kraken', name: 'THE KRAKEN', lamp: 'ch4', image: 'art/chapters/kraken.svg', intro: ['SOMETHING HAS THE BALL', 'BREAK FREE'], time: 50, shotScore: 7500, award: 75000,
          goals: [{ shot: 'grab', count: 2, say: 'FEED THE KRAKEN' }, { shot: 'ramp', count: 1, say: 'ESCAPE UP THE STAIRS' }],
          onStart: [{ magnet: 'magnet', on: true }, { gi: 0.35, color: '#1fd6b8' }], onShot: { grab: [{ shake: 1.2 }, { flash: 'slings', dur: 0.8 }, { score: 5000 }] } },
        { id: 'smugglers', name: 'SMUGGLERS', lamp: 'ch5', image: 'art/chapters/smugglers.svg', intro: ['LANTERNS IN THE CAVE', 'FOLLOW THE TUNNEL'], time: 55, ordered: true, shotScore: 6000, award: 80000,
          goals: [{ shot: 'scoop', count: 1, say: 'INTO THE CAVE' }, { shot: 'saucer', count: 1, say: 'UP TO THE LANTERN' }, { shot: 'orbit', count: 6, say: 'RAISE THE ALARM' }],
          onStart: [{ gi: 0.4, color: '#c9a2ff' }] },
      ],
      finale: { id: 'storm', name: 'THE GREAT STORM', lamp: 'finale', image: 'art/chapters/storm.svg', intro: ['ALL HANDS', 'EVERY SHOT IS A JACKPOT'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'scoop', 'saucer'], value: 25000, step: 5000 },
        onStart: [{ gi: 0.5, color: '#9fc4ff' }, { sound: 'thunder' }, { ballSave: 20 }], every: { sec: 3.5, do: [{ flash: 'all', dur: 0.35 }, { sound: 'thunder' }, { shake: 0.5 }] }, onEnd: [{ gi: 1 }] },
    },
  },
  files: {
    'plugins/beacon.js': `// Beacon Point's own plugin: the lighthouse beam that sweeps the table, and the sounds of the place.
export default {
  id: 'beacon',
  name: 'Lighthouse Beam',
  kind: 'animation',
  description: 'A beam sweeps the table from the lighthouse; it burns brighter once the lamp chapter is done. Adds the foghorn and thunder.',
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
    api.onFrame(({ t }) => {
      const a = -0.25 - (0.5 + 0.5 * Math.sin(t * api.settings.speed)) * 1.25;
      target.position.copy(api.pos(4.6 + Math.cos(a) * 70, 103.6 + Math.sin(a) * 70, 0));
      beam.intensity = 9000 * lit;
    });
    api.audio.define('foghorn', (a) => {
      a.tone({ f: 87, dur: 1.5, gain: 0.3, type: 'sawtooth', a: 0.15, curve: 'lin' });
      a.tone({ f: 130.5, dur: 1.5, gain: 0.16, type: 'sawtooth', a: 0.15, curve: 'lin' });
      a.tone({ f: 73, dur: 1.2, gain: 0.3, type: 'sawtooth', a: 0.1, t: 1.3, curve: 'lin' });
    });
    api.audio.define('thunder', (a) => {
      a.noise({ dur: 0.06, gain: 0.5, type: 'highpass', f: 1800 });
      a.noise({ dur: 1.8, gain: 0.55, type: 'lowpass', f: 320, f2: 60, a: 0.03, body: 1 });
      a.noise({ dur: 1.1, gain: 0.3, type: 'lowpass', f: 140, t: 0.5 });
    });
  },
};
`,
  },
});

// 2. HOLLOW MANOR: the scary one. Layout A mirrored, ghost bash toy, dot-matrix display.
machines.push({
  manifest: {
    format: 1, id: 'hollow-manor', name: 'Hollow Manor', version: '1.0.0', order: 20, theme: 'scary',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A house that does not want you in it. Staircase ramp, a crypt that swallows the ball, a poltergeist magnet and a ghost you can hit.',
    plugins: ['plugins/haunt.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.2, bumper: { kick: 245 }, sling: { kick: 215 }, nudge: { strength: 28, limit: 3, window: 5, warnings: 1 }, magnet: { strength: 3300, hold: 1.6, fling: 210 } },
  table: (() => {
    const t = layoutA({
      flip: true,
      colors: { lane: '#b6ff5a', flash: '#b6ff5a', flash2: '#c59bff', magnet: '#b6ff5a', drop: '#c59bff', tunnel: '#b6ff5a', story: ['#b6ff5a', '#c59bff', '#ff5a7a', '#7de8ff', '#ffb347'] },
      bumpers: [[17, 84], [31, 82.5]],
      toy: (X) => [ghost(X(23.5), 74.5), tombstone(4.6, 103.6), tombstone(51.4, 103.6)],
    });
    return t;
  })(),
  skin: {
    palette: { bg1: '#1a0f2b', bg2: '#07040d', line: '#b6ff5a', accent: '#b6ff5a', accent2: '#c59bff', text: '#ece6ff', ui: '#b6ff5a' },
    playfield: { art: 'art/playfield.svg', font: 'Georgia, serif', glow: 0 },
    materials: MAT({ wall: { color: '#15101c', roughness: 0.7 }, cabinet: { color: '#0d0814', roughness: 0.5 }, rail: { color: '#aeb4c2', roughness: 0.25, metalness: 1 }, plastic: { color: '#3a2a55', roughness: 0.35 }, rubber: { color: '#101014', roughness: 0.85 }, post: { color: '#d9d2ee', roughness: 0.6 }, sling: { color: '#6b3fa0', roughness: 0.7, emissive: '#3d1f66' }, flipper: { color: '#e9e4f5', roughness: 0.4 }, flipperRubber: { color: '#7dff5a' }, bumperBody: { color: '#120c1c', roughness: 0.4, metalness: 0.6 }, bumperCap: { color: '#d9ffd0', roughness: 0.3, emissive: '#66ff3a' }, bumperRing: { color: '#b6ff5a' }, target: { color: '#c59bff', roughness: 0.4, emissive: '#8a4dff' }, dropTarget: { color: '#8a94a6', roughness: 0.8 }, ramp: { color: '#c9a8ff', roughness: 0.08, metalness: 0.2, opacity: 0.42 } }),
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
    game: { balls: 3 },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'UP THE STAIRCASE' },
      scoop: { on: 'hole', id: 'scoop', lamp: 'shotScoop', name: 'THE CRYPT' },
      saucer: { on: 'kicker', id: 'saucer', lamp: 'shotSaucer', name: 'THE ATTIC' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'RATTLE THE CHAINS' },
      drop: { on: 'drop', lamp: 'shotDrops', name: 'TOPPLE THE HEADSTONES' },
      bank: { on: 'bank:complete' },
      ghost: { on: 'bash', id: 'ghost', name: 'HIT THE GHOST' },
      grab: { on: 'magnet', phase: 'grab', name: 'POLTERGEIST' },
    },
    story: {
      name: 'One Night in the Manor',
      description: 'The crypt starts a chapter. Topple the three headstones to light the next. Survive all five and the house comes for you.',
      start: 'scoop',
      qualify: { shot: 'bank', count: 1, say: 'THE CRYPT IS OPEN' },
      chapters: [
        { id: 'knock', name: 'KNOCK KNOCK', lamp: 'ch1', image: 'art/chapters/knock.svg', intro: ['NOBODY HOME', 'HIT THE GHOST'], time: 45, shotScore: 4000, award: 40000,
          goals: [{ shot: 'ghost', count: 4, say: 'HIT THE GHOST' }], onStart: [{ gi: 0.3, color: '#7dff5a' }] },
        { id: 'stairs', name: 'THE STAIRCASE', lamp: 'ch2', image: 'art/chapters/stairs.svg', intro: ['IT GOES UP', 'DOES IT COME DOWN'], time: 50, ordered: true, shotScore: 6000, award: 55000,
          goals: [{ shot: 'ramp', count: 2, say: 'UP THE STAIRCASE' }, { shot: 'saucer', count: 1, say: 'HIDE IN THE ATTIC' }], onStart: [{ gi: 0.3, color: '#9b5cff' }] },
        { id: 'chains', name: 'RATTLING CHAINS', lamp: 'ch3', image: 'art/chapters/chains.svg', intro: ['SOMETHING IS DRAGGING', 'RATTLE THEM BACK'], time: 45, shotScore: 700, award: 45000,
          goals: [{ shot: 'orbit', count: 16, say: 'RATTLE THE CHAINS' }], onStart: [{ gi: 0.4, color: '#7de8ff' }], every: { sec: 6, do: [{ flash: 'top', dur: 0.3 }] } },
        { id: 'polter', name: 'POLTERGEIST', lamp: 'ch4', image: 'art/chapters/polter.svg', intro: ['THE BALL MOVES ITSELF', 'LET IT TAKE YOU'], time: 50, shotScore: 8000, award: 80000,
          goals: [{ shot: 'grab', count: 3, say: 'LET IT TAKE YOU' }],
          onStart: [{ magnet: 'magnet', on: true }, { gi: 0.25, color: '#ff3a5a' }], onShot: { grab: [{ shake: 1.4 }, { flash: 'all', dur: 0.6 }] } },
        { id: 'crypt', name: 'THE CRYPT', lamp: 'ch5', image: 'art/chapters/crypt.svg', intro: ['DOWN YOU GO', 'FIND THE WAY OUT'], time: 55, ordered: true, shotScore: 7000, award: 90000,
          goals: [{ shot: 'scoop', count: 2, say: 'INTO THE CRYPT' }, { shot: 'ramp', count: 1, say: 'RUN UPSTAIRS' }], onStart: [{ gi: 0.3, color: '#b6ff5a' }] },
      ],
      finale: { id: 'midnight', name: 'MIDNIGHT', lamp: 'finale', image: 'art/chapters/midnight.svg', intro: ['THE HOUSE WAKES', 'JACKPOTS EVERYWHERE'], time: 60, multiball: 3,
        jackpot: { shots: ['ramp', 'scoop', 'saucer', 'ghost'], value: 30000, step: 5000 },
        onStart: [{ gi: 0.4, color: '#ff3a5a' }, { ballSave: 20 }, { sound: 'organ' }], every: { sec: 4, do: [{ flash: 'all', dur: 0.3 }, { magnet: 'magnet', on: true }] }, onEnd: [{ gi: 1 }] },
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
    let hits = 0;
    api.onFrame(({ t }) => {
      if (api.state.mode !== 'play' || api.game.story) return;
      if (t > next) {
        next = t + api.settings.flicker * (0.6 + Math.random() * 0.8);
        api.lights.gi(0.15);
        api.lights.flash('top', 0.25);
        api.after(0.12, () => api.lights.gi(0.8));
        api.after(0.22, () => api.lights.gi(0.2));
        api.after(0.45, () => api.lights.gi(1));
      }
    });
    api.audio.define('organ', (a) => {
      [0, 3, 7, 12].forEach((d, i) => {
        for (const oct of [-1, 0]) a.tone({ f: a.note(0, oct) * Math.pow(2, d / 12), type: 'square', dur: 1.8, gain: 0.05, t: i * 0.02, a: 0.04, curve: 'lin' });
      });
    });
    api.audio.define('shriek', (a, p) => {
      a.tone({ f: 500 + (p.n || 0) * 90, f2: 1500 + (p.n || 0) * 160, dur: 0.35, gain: 0.12, type: 'sawtooth' });
      a.noise({ dur: 0.3, gain: 0.12, type: 'bandpass', f: 2600, q: 6 });
    });
    api.on('bash', (e) => {
      if (e.id !== 'ghost') return;
      hits++;
      api.audio.play('shriek', { n: hits % 5 });
      api.fx.burst(e.x, e.y, { color: '#b6ff5a', count: 26, speed: 80, up: 50 });
      if (hits % 5 === 0) {
        api.score.add(10000, 'ghost', { x: e.x, y: e.y });
        api.hud.message('GHOST BUSTED  10,000', 1800, 3);
        api.lights.flash('all', 0.5);
      }
    });
    api.on('game:start', () => { hits = 0; });
  },
};
`,
  },
});

// 3. MOON BUNNIES: for kids. Bright, forgiving, five balls, a rabbit hole down the middle.
machines.push({
  manifest: {
    format: 1, id: 'moon-bunnies', name: 'Moon Bunnies', version: '1.0.0', order: 30, theme: 'kids',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'Help the bunnies fly their rocket to the moon. Gentle slope, five balls, big bumpers and a rabbit hole that pops you out at the top.',
    plugins: ['plugins/hop.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 5.6, rollingDrag: 0.06, flipper: { upSpeed: 38 }, bumper: { kick: 200 }, sling: { kick: 170 }, nudge: { strength: 30, limit: 6, window: 3, warnings: 2 }, hole: { captureSpeed: 380 } },
  table: layoutB({
    colors: { lane: '#ffe14a', flash: '#ffffff', flash2: '#ff8fc7', drop: '#ff9d2e', tunnel: '#7de8ff', story: ['#ff8fc7', '#7de8ff', '#ffe14a', '#9dff7a', '#c9a2ff'] },
    bumpers: [[16.5, 76, 3.1], [35.5, 76, 3.1], [26, 68, 3.1], [26, 83.5, 3.1]],
    center: (t) => {
      const tun = [[26, 48, -4.4], [20, 58, -4.6], [15, 72, -4.6], [20, 86, -4.6], [26, 90.5, -4.3]];
      t.holes.push({ id: 'burrow', x: 26, y: 48, r: 2.5, to: 'tunnel', points: 1000 });
      t.ramps.push({ id: 'tunnel', kind: 'tunnel', speed: 85, path: tun, exit: { pop: true, vx: 0, vy: -20 } });
      t.lamps.push(...chase(tun, 5, '#7de8ff'), ...storyRing(26, 57, 6.2, ['#ff8fc7', '#7de8ff', '#ffe14a', '#9dff7a', '#c9a2ff']).filter((l) => ['ch1', 'ch2', 'ch3', 'finale'].includes(l.id)));
    },
    toys: (X) => [bunny(X(12), 62), rocket(51.4, 103.6), rocket(4.6, 103.6)].map((t, i) => ({ ...t, id: t.id + (i || '') })),
  }),
  skin: {
    palette: { bg1: '#7b5cff', bg2: '#2a1b7a', line: '#ffffff', accent: '#ffe14a', accent2: '#ff8fc7', text: '#ffffff', ui: '#ffe14a' },
    playfield: { art: 'art/playfield.svg', font: '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif', glow: 0 },
    materials: MAT({ wall: { color: '#cfc4ff', roughness: 0.5 }, cabinet: { color: '#5b3fe0', roughness: 0.4 }, plastic: { color: '#fff3b8', roughness: 0.3 }, rubber: { color: '#ff5f9e', roughness: 0.8 }, post: { color: '#ffffff', roughness: 0.5 }, sling: { color: '#ff5f9e', roughness: 0.7 }, flipper: { color: '#ffffff', roughness: 0.35 }, flipperRubber: { color: '#ff9d2e' }, bumperBody: { color: '#ffffff', roughness: 0.3 }, bumperCap: { color: '#ffe14a', roughness: 0.3, emissive: '#ffb000' }, bumperRing: { color: '#ff8fc7' }, target: { color: '#7de8ff', roughness: 0.4, emissive: '#2ab6e0' }, dropTarget: { color: '#ff9d2e', roughness: 0.45 }, ramp: { color: '#ffd1ec', roughness: 0.08, metalness: 0.1, opacity: 0.5 } }),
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
    game: { balls: 5 },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'LAUNCH THE ROCKET' },
      burrow: { on: 'hole', id: 'burrow', lamp: 'shotCenter', name: 'DOWN THE RABBIT HOLE' },
      bumper: { on: 'bumper', name: 'BOUNCE ON THE MOON' },
      carrot: { on: 'drop', lamp: 'shotDrops', name: 'PICK THE CARROTS' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SPIN THE STARS' },
      bunny: { on: 'bash', id: 'bunny', name: 'BOOP THE BUNNY' },
    },
    story: {
      name: 'Rocket to the Moon',
      description: 'Jump down the rabbit hole to start an adventure. There is always one ready, and plenty of time.',
      start: 'burrow', autoLight: true,
      chapters: [
        { id: 'carrots', name: 'CARROT PATCH', lamp: 'ch1', image: 'art/chapters/carrots.svg', intro: ['THE BUNNIES ARE HUNGRY', 'PICK THREE CARROTS'], time: 90, shotScore: 2000, award: 20000,
          goals: [{ shot: 'carrot', count: 3, say: 'PICK THE CARROTS' }], onStart: [{ ballSave: 30 }] },
        { id: 'launch', name: 'BLAST OFF', lamp: 'ch2', image: 'art/chapters/launch.svg', intro: ['FIVE FOUR THREE TWO ONE', 'SHOOT THE ROCKET RAMP'], time: 90, shotScore: 3000, award: 30000,
          goals: [{ shot: 'ramp', count: 2, say: 'LAUNCH THE ROCKET' }], onStart: [{ ballSave: 30 }, { flash: 'all', dur: 1 }] },
        { id: 'bounce', name: 'MOON BOUNCE', lamp: 'ch3', image: 'art/chapters/bounce.svg', intro: ['LOW GRAVITY', 'BOUNCE ON THE BUMPERS'], time: 90, shotScore: 500, award: 25000,
          goals: [{ shot: 'bumper', count: 15, say: 'BOUNCE' }], onStart: [{ ballSave: 30 }] },
      ],
      finale: { id: 'party', name: 'MOON PARTY', lamp: 'finale', image: 'art/chapters/party.svg', intro: ['EVERYBODY HOP', 'TWO BALLS'], time: 60, multiball: 2,
        jackpot: { shots: ['ramp', 'burrow', 'bunny'], value: 10000, step: 2000 }, onStart: [{ ballSave: 40 }, { show: 'sparkle', dur: 3 }], every: { sec: 3, do: [{ flash: 'all', dur: 0.2 }] } },
    },
  },
  files: {
    'plugins/hop.js': `// Moon Bunnies' own plugin: confetti, a squeaky bunny, and a long ball save so nobody goes home sad.
export default {
  id: 'hop',
  name: 'Bunny Helpers',
  kind: 'feature',
  description: 'Every ball gets a long ball save, bumpers throw confetti and the bunny squeaks.',
  settings: [{ key: 'save', label: 'Ball save (s)', type: 'range', min: 0, max: 60, step: 5, default: 25 }],
  setup(api) {
    const colors = ['#ff8fc7', '#7de8ff', '#ffe14a', '#9dff7a', '#c9a2ff'];
    let n = 0;
    api.on('ball:launch', (e) => { if (!e.relaunch) api.state.saveUntil = Math.max(api.state.saveUntil || 0, api.game.t + api.settings.save); });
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
});

// 4. ROCKET DINER: the fun one. Chrome, burgers, a jukebox saucer and a milkshake-mixer magnet.
machines.push({
  manifest: {
    format: 1, id: 'rocket-diner', name: 'Rocket Diner', version: '1.0.0', order: 40, theme: 'fun',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'Open all night at the edge of the galaxy. Fast table: a jukebox saucer, a burger to bash, a mixer magnet and a wire-rail ramp over the counter.',
    plugins: ['plugins/jukebox.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.4, flipper: { upSpeed: 39, upAccel: 4200 }, bumper: { kick: 255 }, sling: { kick: 220 }, nudge: { strength: 30, limit: 3, window: 4, warnings: 1 }, magnet: { strength: 2400, hold: 0.9, fling: 240 } },
  table: layoutB({
    flip: true,
    colors: { lane: '#28d7d0', flash: '#ffffff', flash2: '#ff4d6d', drop: '#ffc928', magnet: '#ff4d6d', story: ['#ff4d6d', '#28d7d0', '#ffc928', '#ff9d2e', '#c9a2ff'] },
    bumpers: [[20, 76], [32, 76], [26, 66.5]],
    magnet: [26, 54],
    center: (t) => {
      t.kickers.push({ id: 'saucer', x: 26, y: 46, r: 2.5, hold: 0.9, eject: { angleDeg: 90, speed: 250, spread: 0.08 } });
      t.lamps.push(
        ...storyRing(26, 54, 6.4, ['#ff4d6d', '#28d7d0', '#ffc928', '#ff9d2e', '#c9a2ff']).filter((l) => ['ch1', 'ch2', 'ch3', 'ch4', 'finale'].includes(l.id)),
      );
      t.lamps.find((l) => l.id === 'shotCenter').y = 36.6;
    },
    toys: (X) => [burger(X(13.5), 63), shake(4.6, 103.6), shake(51.4, 103.6)].map((t, i) => ({ ...t, id: t.id + (i || '') })),
  }),
  skin: {
    palette: { bg1: '#0e3a4a', bg2: '#071e2a', line: '#ffffff', accent: '#ff4d6d', accent2: '#28d7d0', text: '#fff8ec', ui: '#28d7d0' },
    playfield: { art: 'art/playfield.svg', font: '"Arial Black", Impact, system-ui, sans-serif', glow: 0 },
    materials: MAT({ wall: { color: '#e9edf2', roughness: 0.2, metalness: 0.9 }, cabinet: { color: '#c21f3c', roughness: 0.35 }, plastic: { color: '#fff8ec', roughness: 0.3 }, rubber: { color: '#ffffff', roughness: 0.8 }, sling: { color: '#28d7d0', roughness: 0.6 }, flipper: { color: '#ff4d6d', roughness: 0.35 }, flipperRubber: { color: '#ffffff' }, bumperBody: { color: '#dfe4ea', roughness: 0.2, metalness: 1 }, bumperCap: { color: '#ff4d6d', roughness: 0.25, emissive: '#ff1f48' }, bumperRing: { color: '#28d7d0' }, target: { color: '#28d7d0', roughness: 0.4, emissive: '#10a39d' }, dropTarget: { color: '#ffc928', roughness: 0.45 }, ramp: { color: '#aef6f2', roughness: 0.06, metalness: 0.2, opacity: 0.45 } }),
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
    game: { balls: 3 },
    shots: {
      ramp: { on: 'ramp', id: 'ramp', phase: 'exit', lamp: 'shotRamp', name: 'OVER THE COUNTER' },
      saucer: { on: 'kicker', id: 'saucer', lamp: 'shotCenter', name: 'THE JUKEBOX' },
      orbit: { on: 'spinner', lamp: 'shotOrbit', name: 'SPIN THE STOOLS' },
      drop: { on: 'drop', lamp: 'shotDrops', name: 'TAKE THE ORDERS' },
      bank: { on: 'bank:complete' },
      burger: { on: 'bash', id: 'burger', name: 'FLIP THE BURGER' },
      bumper: { on: 'bumper', name: 'RING THE BELL' },
      grab: { on: 'magnet', phase: 'grab', name: 'THE MIXER' },
    },
    story: {
      name: 'The Night Shift',
      description: 'Drop a coin in the jukebox to start a rush. Take three orders to line up the next. Four rushes, then closing time.',
      start: 'saucer',
      qualify: { shot: 'bank', count: 1, say: 'JUKEBOX IS LIT' },
      chapters: [
        { id: 'breakfast', name: 'BREAKFAST RUSH', lamp: 'ch1', image: 'art/chapters/breakfast.svg', intro: ['ORDER UP', 'FLIP FOUR BURGERS'], time: 45, shotScore: 4000, award: 40000,
          goals: [{ shot: 'burger', count: 4, say: 'FLIP THE BURGER' }], onStart: [{ gi: 0.8, color: '#ffc928' }] },
        { id: 'shakes', name: 'SHAKE IT UP', lamp: 'ch2', image: 'art/chapters/shakes.svg', intro: ['THE MIXER IS ON', 'GET MIXED TWICE'], time: 45, shotScore: 8000, award: 60000,
          goals: [{ shot: 'grab', count: 2, say: 'INTO THE MIXER' }], onStart: [{ magnet: 'magnet', on: true }, { gi: 0.55, color: '#ff8fc7' }], onShot: { grab: [{ shake: 1 }, { flash: 'slings', dur: 0.6 }] } },
        { id: 'delivery', name: 'SPACE DELIVERY', lamp: 'ch3', image: 'art/chapters/delivery.svg', intro: ['TABLE NINE IS ON MARS', 'OVER THE COUNTER'], time: 50, ordered: true, shotScore: 6000, award: 70000,
          goals: [{ shot: 'ramp', count: 2, say: 'OVER THE COUNTER' }, { shot: 'orbit', count: 8, say: 'SPIN THE STOOLS' }], onStart: [{ gi: 0.5, color: '#28d7d0' }] },
        { id: 'dance', name: 'DANCE FLOOR', lamp: 'ch4', image: 'art/chapters/dance.svg', intro: ['TURN IT UP', 'TWENTY BUMPER HITS'], time: 45, shotScore: 800, award: 50000,
          goals: [{ shot: 'bumper', count: 20, say: 'DANCE' }], onStart: [{ gi: 0.45, color: '#c9a2ff' }], every: { sec: 1.2, do: [{ show: 'chase', dur: 1.2, hz: 8 }] } },
      ],
      finale: { id: 'closing', name: 'CLOSING TIME', lamp: 'finale', image: 'art/chapters/closing.svg', intro: ['LAST CALL', 'EVERYTHING IS A JACKPOT'], time: 55, multiball: 3,
        jackpot: { shots: ['ramp', 'saucer', 'burger'], value: 20000, step: 4000 }, onStart: [{ ballSave: 18 }, { gi: 0.7, color: '#ff4d6d' }], every: { sec: 2.5, do: [{ flash: 'all', dur: 0.25 }, { show: 'sparkle', dur: 1 }] }, onEnd: [{ gi: 1 }] },
    },
  },
  files: {
    'plugins/jukebox.js': `// Rocket Diner's own plugin: the jukebox. Each saucer shot outside a rush plays a tune and pays a tip.
const TUNES = [[0, 2, 4, 5, 4, 2, 0, 4], [4, 4, 5, 7, 7, 5, 4, 2], [0, 4, 7, 4, 0, 4, 7, 9], [7, 5, 4, 2, 0, 2, 4, 0]];
export default {
  id: 'jukebox',
  name: 'Jukebox',
  kind: 'feature',
  description: 'The saucer plays a tune and pays a growing tip. Bumpers ring the order bell.',
  setup(api) {
    let plays = 0;
    api.audio.define('tune', (a, p) => {
      const notes = TUNES[(p.n || 0) % TUNES.length];
      notes.forEach((d, i) => {
        a.tone({ f: a.note(d, 1), type: 'triangle', dur: 0.2, gain: 0.13, t: i * 0.14 });
        if (i % 2 === 0) a.tone({ f: a.note(d, -1), type: 'sawtooth', dur: 0.26, gain: 0.07, t: i * 0.14 });
      });
    });
    api.on('kicker', (e) => {
      if (api.game.story || e.handled) return;
      const tip = 2000 + plays * 1000;
      api.physics.holdKicker(e.id, 1.1);
      api.audio.play('tune', { n: plays++ });
      api.score.add(tip, 'jukebox', { x: e.x, y: e.y });
      api.hud.message('JUKEBOX TIP ' + tip.toLocaleString(), 1500, 2);
      api.lamps.show('chase', { dur: 1.2, hz: 9 });
    });
    api.on('game:start', () => { plays = 0; });
  },
};
`,
  },
});

// 5. MOOD SWINGS: the emoji one. The table is a face whose eyes follow the ball, and the balls are faces too.
machines.push({
  manifest: {
    format: 1, id: 'mood-swings', name: 'Mood Swings', version: '1.0.0', order: 50, theme: 'emoji',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'The table is one big emoji and it has feelings. Its eyes follow the ball, you knock out its teeth to feed it, and what goes in comes out. Even the balls are emoji.',
    plugins: ['plugins/moods.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 6.5, flipper: { upSpeed: 38 }, bumper: { kick: 225 }, sling: { kick: 200 }, nudge: { strength: 29, limit: 4, window: 4, warnings: 1 }, magnet: { strength: 2700, hold: 1.2, fling: 200 }, hole: { captureSpeed: 360 } },
  table: layoutFace({
    colors: { lane: '#ffe14a', flash: '#ffffff', flash2: '#ff8fc7', drop: '#ffffff', magnet: '#ff4d8d', tunnel: '#c98a5a', story: ['#ffe14a', '#ff4d8d', '#ff9d2e', '#ff4a3a', '#c9a2ff'] },
    toys: [poop(41.6, 62), head('cool', 4.6, 103.6, SHADES), head('party', 51.4, 103.6, PARTY_HAT)],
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
    game: { balls: 3 },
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
});

// ---- write -------------------------------------------------------------------------------------
const line = (v) => JSON.stringify(v).replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '"$1": ').replace(/,(?=\S)/g, ', ');
function pretty(obj) {
  // one table element per line: readable, diffable, and still plain JSON
  const out = ['{'];
  const keys = Object.keys(obj);
  keys.forEach((k, i) => {
    const v = obj[k];
    const tail = i === keys.length - 1 ? '' : ',';
    if (Array.isArray(v) && v.length && typeof v[0] === 'object') {
      out.push(`  "${k}": [`);
      v.forEach((e, j) => out.push(`    ${line(e)}${j === v.length - 1 ? '' : ','}`));
      out.push(`  ]${tail}`);
    } else if (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length > 100) {
      out.push(`  "${k}": ${JSON.stringify(v, null, 2).replace(/\n/g, '\n  ')}${tail}`);
    } else out.push(`  "${k}": ${line(v)}${tail}`);
  });
  out.push('}');
  return out.join('\n') + '\n';
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const m of machines) {
  if (only.length && !only.includes(m.manifest.id)) continue;
  const dir = join(MACHINES_DIR, m.manifest.id);
  await mkdir(join(dir, 'plugins'), { recursive: true });
  await mkdir(join(dir, 'art', 'chapters'), { recursive: true });
  await writeFile(join(dir, 'machine.json'), JSON.stringify(m.manifest, null, 2) + '\n');
  await writeFile(join(dir, 'physics.json'), JSON.stringify(m.physics, null, 2) + '\n');
  await writeFile(join(dir, 'table.json'), pretty(m.table));
  await writeFile(join(dir, 'skin.json'), JSON.stringify(m.skin, null, 2) + '\n');
  await writeFile(join(dir, 'rules.json'), JSON.stringify(m.rules, null, 2) + '\n');
  for (const [p, src] of Object.entries(m.files || {})) await writeFile(join(dir, p), src);
  // art: each theme has a painter in tools/art/<id>.mjs that reads the table it is decorating
  if (!process.argv.includes('--no-art')) {
    const art = await import(`./art/${m.manifest.id}.mjs`).catch((e) => (e.code === 'ERR_MODULE_NOT_FOUND' ? null : Promise.reject(e)));
    if (art) for (const [p, svg] of Object.entries(art.paint({ table: m.table, skin: m.skin, rules: m.rules, manifest: m.manifest }))) {
      await mkdir(dirname(join(dir, p)), { recursive: true });
      await writeFile(join(dir, p), svg);
    }
    else console.warn(`  (no painter for ${m.manifest.id} yet)`);
  }
  console.log('wrote machines/' + m.manifest.id);
}
