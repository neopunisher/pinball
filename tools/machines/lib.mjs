// What the bundled machines share: the lower playfield every table has, two layouts to build an upper playfield
// from, and small helpers. Each machine is one file beside this one; tools/make-machines.mjs writes them out.
export const W = 56;
export const L = 108;
export const LANE = 52;
export const r1 = (n) => Math.round(n * 100) / 100;

// ---- shared lower playfield (slings, inlanes, main flippers, top lanes, plunger) -------------
export function base(o = {}) {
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
      { id: 'railL', mat: 'metal', style: 'wire', pts: [[3, 38], [3, 22.5], [15.8, 13.1]] },
      { id: 'railR', mat: 'metal', style: 'wire', pts: [[49, 38], [49, 22.5], [36.2, 13.1]] },
      { id: 'tg1', mat: 'plastic', pts: [[12.5, 94], [12.5, 100]] },
      { id: 'tg2', mat: 'plastic', pts: [[21.25, 94], [21.25, 100]] },
      { id: 'tg3', mat: 'plastic', pts: [[30.75, 94], [30.75, 100]] },
      { id: 'tg4', mat: 'plastic', pts: [[39.5, 94], [39.5, 100]] },
      { id: 'arcStop', mat: 'metal', oneWay: true, front: [0.79, 0.613], pts: [[12.5, 100], [10.8, 102.1]] }, // a full plunge drops into the lanes here; balls coming up the side pass
    ],
    posts: [
      { id: 'p3', x: 12.5, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p4', x: 21.25, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p5', x: 30.75, y: 94, r: 0.5, mat: 'metal' },
      { id: 'p6', x: 39.5, y: 94, r: 0.5, mat: 'metal' },
    ],
    bumpers: [],
    slings: [
      { id: 'slingL', mat: 'rubber', tri: [[7.2, 32], [7.2, 24], [12.6, 18.93]], points: 10 },
      { id: 'slingR', mat: 'rubber', tri: [[44.8, 32], [44.8, 24], [39.4, 18.93]], points: 10 },
    ],
    flippers: [
      { id: 'flipL', x: 15.2, y: 11.5, len: 9.5, rBase: 1.7, rTip: 0.95, restDeg: -29.8, upDeg: 28.1, dir: 1, key: 'left' },
      { id: 'flipR', x: 36.8, y: 11.5, len: 9.5, rBase: 1.7, rTip: 0.95, restDeg: -29.8, upDeg: 28.1, dir: -1, key: 'right' },
    ],
    standups: [],
    drops: [],
    rollovers: [
      { id: 'top1', x: 16.9, y: 96, r: 1.5, w: 7, kind: 'toplane', lamp: 'lane1' },
      { id: 'top2', x: 26, y: 96, r: 1.5, w: 7, kind: 'toplane', lamp: 'lane2' },
      { id: 'top3', x: 35.1, y: 96, r: 1.5, w: 7, kind: 'toplane', lamp: 'lane3' },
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

/** Story lamps on a ring: the chapters over the top, from left to right, then the finale: at the bottom, or last in the row if there is a hole. */
export function storyRing(cx, cy, rad, colors, { chapters = 5, finale = 270 } = {}) {
  const at = (deg) => ({ x: r1(cx + rad * Math.cos((deg * Math.PI) / 180)), y: r1(cy + rad * Math.sin((deg * Math.PI) / 180)) });
  const step = 216 / (finale === 270 ? chapters - 1 : chapters);
  const out = Array.from({ length: chapters }, (_, i) => ({ id: 'ch' + (i + 1), ...at(198 - i * step), size: 1.25, shape: 'circle', color: colors[i % colors.length], group: 'story' }));
  out.push({ id: 'finale', ...at(finale), size: 1.5, shape: 'star', color: '#ffe14a', group: 'story' });
  return out;
}
// small chase lamps along a tunnel so you can follow the ball under the playfield
export function chase(path, n, color) {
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
export function layoutA({ flip = false, colors, toy, bumpers }) {
  const X = flip ? (x) => r1(LANE - x) : (x) => x;
  const A = flip ? (d) => 180 - d : (d) => d;
  const t = base(colors);
  const pt = ([x, y]) => [X(x), y];
  t.walls.push(
    { id: 'orbitWall', mat: 'metal', style: 'wire', pts: [[45.2, 55], [45.2, 67.5]].map(pt) },
    { id: 'rampGuideA', mat: 'metal', pts: [[29.4, 50], [31.2, 55.5], [32, 65]].map(pt) },
    { id: 'rampGuideB', mat: 'metal', pts: [[37.6, 50.5], [36.9, 55.5], [36.9, 65.8]].map(pt) }, // ends under the backstop: a tip above it would hold a ball
    { id: 'scoopGuideA', mat: 'metal', pts: [[37.6, 50.5], [38.9, 58.5], [38.9, 66.2]].map(pt) }, // narrows, so that whatever goes in ends up in the hole
    { id: 'scoopGuideB', mat: 'metal', pts: [[45.2, 55], [43.6, 60], [43.6, 67.1]].map(pt) },
    { id: 'backstop', mat: 'metal', pts: [[32, 65], [45.2, 67.5]].map(pt) },
    { id: 'flipGuide', mat: 'metal', pts: [[0, 65.5], [2.2, 61.5]].map(pt) }, // or a ball rests between the side wall and the upper flipper
  );
  t.posts.push({ id: 'gp1', x: X(29.4), y: 50, r: 0.5, mat: 'metal' }, { id: 'gp2', x: X(37.6), y: 50.5, r: 0.5, mat: 'metal' }, { id: 'gp3', x: X(45.2), y: 55, r: 0.5, mat: 'metal' });
  t.flippers.push({ id: 'flipU', x: X(1.6), y: 60, len: 6.6, rBase: 1.5, rTip: 0.9, restDeg: -29.8, upDeg: 29.8, dir: flip ? -1 : 1, key: flip ? 'right' : 'left', power: 0.92 });
  [[41.5, 44.9], [45.7, 49.1], [49.9, 53.3]].forEach(([a, b], i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: [X(1), a], b: [X(1), b], points: 250 }));
  t.standups.push({ id: 'st1', a: [X(51.2), 40], b: [X(51.2), 44.2], mat: 'plastic', points: 500 }, { id: 'st2', a: [X(51.2), 45.8], b: [X(51.2), 50], mat: 'plastic', points: 500 });
  for (const [i, [x, y]] of (bumpers || [[17, 84], [31, 82.5], [23.5, 75.5]]).entries()) t.bumpers.push({ id: 'b' + (i + 1), x: X(x), y, r: 2.8, points: 100 });
  t.kickers.push({ id: 'saucer', x: X(42), y: 79, r: 2.5, hold: 0.9, eject: { angleDeg: A(190.7), speed: 180, spread: 0.1 } });
  t.spinners.push({ id: 'spin1', x: X(48.6), y: 62, w: 5.4, h: 2.2, lamp: 'spin' });
  t.holes.push({ id: 'scoop', x: X(41.2), y: 61.8, r: 2.5, to: 'tunnel', points: 1500 });
  const tun = [[41.2, 61.8, -4.4], [37, 51, -4.6], [25, 45, -4.6], [11, 53, -4.6], [4.4, 64, -4.4], [4.4, 67, -4.3]].map(([x, y, z]) => [X(x), y, z]);
  t.ramps.push({ id: 'tunnel', kind: 'tunnel', speed: 95, path: tun, exit: { pop: true, vx: 0, vy: -25, spread: 10 } });
  t.ramps.push({
    id: 'ramp',
    entry: { x: X(34.2), y: 56.5, r: 2.4, minSpeed: 30 },
    width: 4.6,
    path: [[34.1, 55, 0.15], [34.4, 60, 0.9], [35.2, 66, 2.9], [35.8, 73, 5.2], [34.6, 82, 6.8], [30, 89.5, 7.4], [22, 92.5, 7.2], [13, 90.5, 6.6], [6.5, 84, 6.2], [3.6, 74, 5.8], [3.2, 60, 5], [3.2, 48, 4.2], [3.7, 40, 3.7], [5.2, 35.5, 3.4], [5.2, 33.5, 3.2]].map(([x, y, z]) => [X(x), y, z]), // it ends high enough for a ball to roll by underneath
    styles: [[0, 'ramp'], [5, 'wire']],
    exit: { maxSpeed: 85, spread: 4 },
  });
  t.magnets.push({ id: 'magnet', x: 26, y: 49, r: 9, core: 1.5, color: colors.magnet });
  t.lamps.push(
    ...[43.2, 47.4, 51.6].map((y, i) => ({ id: 'dropA' + (i + 1), x: X(3.6), y, size: 1.0, shape: 'circle', color: colors.drop || '#ff6ad5', group: 'drops' })),
    { id: 'shotOrbit', x: X(48.6), y: 51.5, size: 1.4, shape: 'arrow', color: '#7dff6a', rotDeg: 90, group: 'shots' },
    { id: 'spin', x: X(48.6), y: 56.5, size: 1.1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotScoop', x: X(41.3), y: 49.4, size: 1.4, shape: 'arrow', color: '#c77dff', rotDeg: 90, group: 'shots' },
    { id: 'shotRamp', x: X(34.9), y: 46, size: 1.4, shape: 'arrow', color: '#ffb347', rotDeg: A(94), group: 'shots' },
    { id: 'shotSaucer', x: X(42), y: 74.2, size: 1.2, shape: 'star', color: '#ffe14a', group: 'shots' },
    { id: 'shotDrops', x: X(6.9), y: 47.4, size: 1.3, shape: 'arrow', color: colors.drop || '#ff6ad5', rotDeg: A(180), group: 'shots' },
    { id: 'jackpot', x: 26, y: 62.5, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(26, 49, 6, colors.story),
    ...chase(tun, 6, colors.tunnel || '#5affea'),
  );
  t.flashers.push({ id: 'flMid', x: X(40), y: 66.3, z: 2.4, color: colors.flash2 || '#ffd27a', group: 'mid' });
  if (toy) t.toys.push(...toy(X));
  return t;
}

// ---- layout B: the house geometry (side ramp over the top, spinner lane, centre shot) with extras --
// `guides` puts a small deflector over each outlane, so that a ball rolling down the side wall is not always lost.
export function layoutB({ flip = false, colors, bumpers, center, toys, magnet, wire = true, guides = false }) {
  const X = flip ? (x) => r1(LANE - x) : (x) => x;
  const A = flip ? (d) => 180 - d : (d) => d;
  const t = base(colors);
  t.walls.push({ id: 'spinLane', mat: 'metal', style: 'wire', pts: [[X(45.2), 57], [X(45.2), 72]] });
  t.walls.push({ id: 'rampBack', mat: 'metal', pts: [[X(0), 81], [X(7.8), 72.6], [X(6.3), 63]] }); // leads balls that come down the side around the ramp's low end
  t.posts.push({ id: 'p7', x: X(45.2), y: 57, r: 0.5, mat: 'metal' });
  for (const [i, [x, y, r]] of bumpers.entries()) t.bumpers.push({ id: 'b' + (i + 1), x: X(x), y, r: r || 2.8, points: 100 });
  if (guides) t.walls.push({ id: 'outGuideL', mat: 'metal', pts: [[0, 43.5], [1.2, 41.6]] }, { id: 'outGuideR', mat: 'metal', pts: [[52, 43.5], [50.8, 41.6]] });
  const st = guides ? 43.4 : 40;
  t.standups.push({ id: 'st1', a: [X(51.2), st], b: [X(51.2), st + 4.2], mat: 'plastic', points: 500 }, { id: 'st2', a: [X(51.2), st + 5.8], b: [X(51.2), st + 10], mat: 'plastic', points: 500 });
  [[46, 49.4], [50.2, 53.6], [54.4, 57.8]].forEach(([a, b], i) => t.drops.push({ id: 'd' + (i + 1), bank: 'A', a: [X(1), a], b: [X(1), b], points: 250 }));
  t.spinners.push({ id: 'spin1', x: X(48.6), y: 64, w: 5.4, h: 2.2, lamp: 'spin' });
  t.ramps.push({
    id: 'ramp',
    entry: { x: X(3.4), y: 66, r: 2.6, minSpeed: 40 },
    width: 4.2,
    path: [[3.4, 64, 0.6], [4.5, 70, 1.8], [8, 80, 4.5], [16, 87, 6.8], [26, 89.5, 7.6], [36, 88, 6.8], [44, 83, 5.2], [47.4, 77.5, 4.2], [47.6, 72, 3.3]].map(([x, y, z]) => [X(x), y, z]),
    styles: wire ? [[0, 'ramp'], [3, 'wire']] : [[0, 'ramp']],
    exit: { maxSpeed: 95, spread: 6 },
  });
  t.lamps.push(
    ...[47.7, 51.9, 56.1].map((y, i) => ({ id: 'dropA' + (i + 1), x: X(3.6), y, size: 1.0, shape: 'circle', color: colors.drop || '#ff6ad5', group: 'drops' })),
    { id: 'shotOrbit', x: X(48.6), y: 54, size: 1.5, shape: 'arrow', color: '#7dff6a', rotDeg: 90, group: 'shots' },
    { id: 'spin', x: X(48.6), y: 59, size: 1.1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotRamp', x: X(6.4), y: 60.6, size: 1.5, shape: 'arrow', color: '#ffb347', rotDeg: 90, group: 'shots' },
    { id: 'shotDrops', x: X(7), y: 51.9, size: 1.3, shape: 'arrow', color: colors.drop || '#ff6ad5', rotDeg: A(180), group: 'shots' },
    { id: 'shotCenter', x: 26, y: 41.2, size: 1.5, shape: 'arrow', color: '#c77dff', rotDeg: 90, group: 'shots' },
    { id: 'jackpot', x: X(38.5), y: 87, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
  );
  center(t, X, A);
  if (magnet) t.magnets.push({ id: 'magnet', x: X(magnet[0]), y: magnet[1], r: magnet[2] || 8, core: 1.5, color: colors.magnet });
  if (toys) t.toys.push(...toys(X));
  return t;
}

export const AUTHORS = [{ name: 'Carter Cole', github: 'neopunisher' }];
export const MAT = (o) => ({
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
