// What stands on a table, as you see it from the outside in the arcade: every part in a few simple shapes and the machine's
// colours. Toys, figures and mechanisms are the pieces that they are made of on the table itself (parts/toys.js), only coarser.
// For another kind of part, say in MINI what it looks like, in such pieces.
import * as THREE from 'three';
import { ringOf } from '../core/elements/bowls.js';
import { ELEMENTS } from '../core/elements/index.js';
import { LIFT } from '../core/elements/lifts.js';
import { places } from '../core/elements/nails.js';
import { trough } from '../core/elements/tippers.js';
import { box, outline, place, plate, rod, sweep, turned } from './detail.js';

const TAU = Math.PI * 2;
const Q = Math.PI / 2;
const STEEL = '#b9c0cc';
const DARK = '#14121b';
const SMALL = 0.3; // cm: whatever fits into a ball of this radius is left out
const GLASS = 11; // cm: nothing reaches higher, or it would come out of the glass

// ---- pieces ------------------------------------------------------------------
const sides = (r) => Math.max(6, Math.min(16, Math.round(6 + r * 5)));
const xyz = ([x, y, z = 0]) => new THREE.Vector3(x, z, -y);
/** How wide a strip with this outline is, on average: what it holds, over half its edge. */
function wide(p) {
  let [area, edge] = [0, 0];
  p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; area += x * v - u * y; edge += Math.hypot(u - x, v - y); });
  return Math.abs(area) / edge;
}
const SHAPES = {
  __proto__: null, // so that only these answer to a name
  box: ([w, d = w, h = w]) => box(w, h, d, 0.08, 1),
  cyl: ([r, top = r, h = 1]) => new THREE.CylinderGeometry(top, r, h, sides(Math.max(r, top)), 1),
  cone: ([r, h = 1]) => new THREE.CylinderGeometry(r * 0.08, r, h, sides(r), 1),
  sphere: ([x, y = x, z = x]) => new THREE.SphereGeometry(1, sides(Math.max(x, y, z)), Math.round(sides(Math.max(x, y, z)) * 0.6)).scale(x, z, y),
  torus: ([r, thick = 0.2]) => new THREE.TorusGeometry(r, thick, 5, sides(r) + 6),
  ring: ([r, wide = 0.8, h = 0.4]) => turned([[r - wide, 0], [r - wide, h], [r, h], [r, 0]], { round: 0, seg: sides(r) + 6, steps: 1 }).translate(0, -h / 2, 0),
  gear: ([r, h = 0.4]) => new THREE.CylinderGeometry(r, r, h, sides(r) + 6, 1),
  turned: ([x, y = x, z = 1], p) => turned(p.outline.map(([r, h]) => [r, h]), { round: 0, seg: sides(Math.max(...p.outline.map((q) => q[0])) * x), steps: 1 }).scale(x, z, y),
  plate([h = 0.2], { points: p, round = 0 }) {
    const many = p.length > 24;
    if (many && wide(p) < SMALL) return null; // with every other point its edges would cross
    return plate(outline(many ? p.filter((_, i) => i % 2 === 0) : p, many ? 0 : round), h, { round: 0, steps: 1, seg: 2 }).translate(0, -h / 2, 0);
  },
  rod: ([r], p) => rod(p.points.map(xyz), r, { seg: 5, bend: Math.max(0.01, p.round || r) }),
  spring: ([r, , h]) => new THREE.CylinderGeometry(r, r, h, sides(r), 1),
  rock: ([w, d = w, h = w]) => new THREE.IcosahedronGeometry(1, 1).scale(w / 2, h / 2, d / 2),
};

/** Pieces of a toy or a mechanism → [geometry, place, colour, clear] for each, `at` being where they stand. */
function pieces(list, at, out) {
  for (const p of (list || []).flatMap((q) => (q.mirror ? [q, { ...q, at: q.at && [-q.at[0], q.at[1], q.at[2]], rot: q.rot && [q.rot[0], -q.rot[1], -q.rot[2]], points: q.points?.map(([x, ...rest]) => [-x, ...rest]) }] : [q]))) {
    const g = SHAPES[p.shape]?.([].concat(p.size ?? 1), p);
    if (!g) continue; // a screw, a flame, a hair
    g.computeBoundingSphere();
    const color = new THREE.Color(p.color || '#ffffff');
    if (p.fade) color.lerp(new THREE.Color(p.fade), 0.4);
    color.multiplyScalar(0.55); // the lamps shine on it from close by
    if (p.emissive) color.add(new THREE.Color(p.emissive).multiplyScalar(0.8));
    const own = seat(p);
    for (let i = 0, n = Math.min(p.around || 1, 24); i < n; i++) {
      const to = at.clone().multiply(new THREE.Matrix4().makeRotationY((i * TAU) / n)).multiply(own);
      if (g.boundingSphere.radius * to.getMaxScaleOnAxis() > SMALL) out.push([i ? g.clone() : g, to, color, (p.opacity ?? 1) < 0.75]); // merge() uses them up
    }
  }
}
/** Where something is that says so with at, rot and scale. */
const seat = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }) => place([at[0], at[2] || 0, -at[1]], [rot[0] || 0, rot[2] || 0, -(rot[1] || 0)], scale);
/** A mechanism, standing still: its nodes, and what hangs on them. */
function hang(nodes, at, out) {
  for (const n of nodes || []) {
    for (let i = 0, k = n.around || 1; i < k; i++) {
      const own = at.clone().multiply(new THREE.Matrix4().makeRotationY((i * TAU) / k)).multiply(seat(n));
      pieces(n.parts, own, out);
      hang(n.nodes, own, out);
    }
  }
}

// ---- the newer parts, and the small ones -----------------------------------------
const along = (a, far, z = 0, side = 0) => [far * Math.cos(a) - side * Math.sin(a), far * Math.sin(a) + side * Math.cos(a), z];
const flat = [Q, 0, 0]; // lays a ring down
const hoop = (r, thick, color, z = 0.25) => ({ shape: 'torus', size: [r, thick], at: [0, 0, z], rot: flat, color });
const pit = (r, color) => [{ shape: 'cyl', size: [r, r, 0.12], at: [0, 0, 0.1], color: DARK }, hoop(r, 0.25, color)];
const bar = (from, to, r, color, more) => ({ shape: 'rod', size: [r], points: [from, to], color, ...more });
/** Arrows that lie one behind the other, at the places in `spots`, and point the way a. */
const arrows = (spots, a, w, color, tilt = 0) => spots.map((at) => ({ shape: 'plate', size: [0.1], at, rot: [0, -tilt, a], points: [[-w * 0.3, -w / 2], [0, -w / 2], [w * 0.3, 0], [0, w / 2], [-w * 0.3, w / 2], [0, 0]], color }));
/** How far a beam gets from x, y in direction a before it meets a wall. */
function reach({ walls }, x, y, a, far) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  for (const { pts } of walls) for (let i = 1; i < pts.length; i++) {
    const [[x0, y0], [x1, y1]] = [pts[i - 1], pts[i]];
    const [dx, dy] = [x1 - x0, y1 - y0];
    const det = dx * s - dy * c;
    const [t, u] = [(dx * (y0 - y) - dy * (x0 - x)) / det, (c * (y0 - y) - s * (x0 - x)) / det];
    if (t > 2 && t < far && u >= 0 && u <= 1) far = t;
  }
  return far;
}
const MINI = {
  posts: ({ r }) => [{ shape: 'cyl', size: [r, r, 1.7], at: [0, 0, 0.95], color: '#d8d2c6' }, { shape: 'cyl', size: [r * 0.6, r * 0.6, 0.7], at: [0, 0, 2.1], color: STEEL }],
  rollovers: () => [{ shape: 'box', size: [0.3, 2.2, 0.4], at: [0, 0, 0.3], color: STEEL }],
  spinners: ({ w }, P) => [{ shape: 'box', size: [w * 0.86, 0.16, 1.9], at: [0, 0, 1.5], color: P.accent }, bar([-w / 2, 0, 2.5], [w / 2, 0, 2.5], 0.12, STEEL)],
  kickers: ({ r }, P) => pit(r, P.accent),
  holes: ({ r }) => pit(r, STEEL),
  magnets: () => [{ shape: 'cyl', size: [1.7, 1.7, 0.16], at: [0, 0, 0.1], color: STEEL }],
  magnasaves: () => [{ shape: 'cyl', size: [1.3, 1.3, 0.16], at: [0, 0, 0.1], color: STEEL }],
  tulips: ({ angle, len, open, on, color }, P) => [...pit(1.75, STEEL), ...[1, -1].map((k) => { const a = angle - k * (on ? open : 0.05); return bar(along(angle - k * Q, 2.2, 1.6), along(a, len, 1.6, -k * 2.2 * Math.cos(angle - a)), 0.75, color || P.accent2); }),
    { shape: 'cyl', size: [2.4, 1.9, 0.5], at: along(angle, -1.6, 2.2), color: STEEL }],
  trapdoors: ({ w, d }, P) => [{ shape: 'box', size: [w + 0.9, d + 2, 0.12], at: [0, -0.55, 0.08], color: STEEL }, { shape: 'box', size: [w, d, 0.14], at: [0, 0, 0.12], color: P.accent }, { shape: 'box', size: [w + 0.9, 1.4, 0.2], at: [0, -d / 2 - 2.4, 0.12], color: DARK },
    ...[-0.4, -0.25, 0.25, 0.4].map((k) => ({ shape: 'sphere', size: [0.42], at: [k * w, -d / 2 - 2.4, 0.25], color: P.accent2, emissive: P.accent2 }))],
  roulettes: ({ r, slots }, P) => [{ shape: 'cyl', size: [r, r, 0.1], at: [0, 0, 0.06], color: '#6b3a1e' }, { shape: 'cyl', size: [r * 0.62, r * 0.62, 0.12], at: [0, 0, 0.12], color: '#e0ab48' },
    ...slots.map((s, i) => { const a = ((i + 0.5) * 4 * Q) / slots.length; return { shape: 'cyl', size: [1.2, 1.2, 0.12], at: [r * 0.43 * Math.cos(a), r * 0.43 * Math.sin(a), 0.2], color: s.color || (i % 2 ? '#1c1d26' : P.accent) }; }),
    { shape: 'cone', size: [0.9, 2], at: [0, 0, 1.2], color: '#e0ab48' }, hoop(r, 0.35, STEEL, 0.35)],
  bowls: ({ r, hole, holes, colors, ...d }, P) => [
    ...[1, 0.8, 0.6, 0.4].map((k, i) => ({ shape: 'cyl', size: [r * k, r * k, 0.1], at: [0, 0, 0.06 + i * 0.05], color: new THREE.Color((colors || [P.accent, P.accent2])[i % (colors?.length || 2)]).multiplyScalar(1 - 0.2 * i) })),
    ...(holes ? holes.map((h) => [along(h.angle, ringOf({ ...d, r, hole, holes })), h.r || hole, h.color || STEEL]) : [[[0, 0], hole || 1.9, DARK]])
      .flatMap(([[x, y], wide, color]) => pit(wide, color).map((p) => ({ ...p, at: [x, y, p.at[2] + 0.2] }))), hoop(r, 0.35, STEEL, 0.35)],
  cannons: ({ r, from, to }, P) => [{ shape: 'cyl', size: [r * 1.15, r, 1.2], at: [0, 0, 0.6], color: P.accent2 }, bar(along((from + to) / 2, -r * 0.8, 1.9), along((from + to) / 2, r * 1.9, 2.3), 1.45, '#3a3d48'), bar(along((from + to) / 2, r * 1.6, 2.2), along((from + to) / 2, r * 2, 2.3), 1.75, STEEL)],
  captives: ({ angle, len }, P) => [{ shape: 'sphere', size: [1.35], at: [0, 0, 1.35], color: '#eef2f8' }, ...[-1.7, 1.7].map((s) => bar(along(angle, -1, 1.1, s), along(angle, len, 1.1, s), 0.22, STEEL)), { shape: 'box', size: [0.4, 3, 2.4], at: along(angle, len, 1.3), rot: [0, 0, angle], color: P.accent }],
  discs: ({ r, colors = ['#d8262c', '#f4d24a'] }) => [{ shape: 'cyl', size: [r, r, 0.2], at: [0, 0, 0.12], color: colors[0] }, { shape: 'plate', size: [0.1], at: [0, 0, 0.26], points: [[r * 0.2, 0], [r * 0.95, -r * 0.24], [r * 0.95, r * 0.24]], around: 6, color: colors[1 % colors.length] }, { shape: 'cyl', size: [r * 0.2, r * 0.16, 0.5], at: [0, 0, 0.3], color: STEEL }],
  diverters: ({ len, a0, z = 0 }) => [bar([0, 0, z + 1.2], along(a0, len, z + 1.2), 0.3, STEEL), { shape: 'cyl', size: [0.5, 0.5, 2], at: [0, 0, z + 1], color: STEEL }],
  gallery: ({ a, b, count }, P) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const turn = Math.atan2(dy, dx);
    return [{ shape: 'box', size: [Math.hypot(dx, dy), 0.4, 3.4], at: [(a[0] + b[0]) / 2 - 1.6 * Math.sin(turn), (a[1] + b[1]) / 2 + 1.6 * Math.cos(turn), 1.7], rot: [0, 0, turn], color: P.accent },
      ...Array.from({ length: count }, (_, i) => [a[0] + (dx * (i + 0.5)) / count, a[1] + (dy * (i + 0.5)) / count]).flatMap(([x, y]) => [{ shape: 'sphere', size: [1.1, 0.5, 0.75], at: [x, y, 1], color: '#ffd23d' }, { shape: 'sphere', size: [0.55], at: [x - 0.6, y, 2], color: '#ffd23d' }])];
  },
  jumps: ({ x, y, angle, w, len, h, basket: b }, P) => [{ shape: 'box', size: [Math.hypot(len, h), w, 0.3], at: along(angle, len / 2, h / 2), rot: [0, -Math.atan2(h, len), angle], color: '#4a4e5a' },
    ...arrows([0.3, 0.7].map((k) => along(angle, len * k, h * k + 0.24)), angle, w * 0.6, P.accent, Math.atan2(h, len)),
    ...(b ? [{ ...hoop(b.r, 0.25, '#ff7a2a'), at: [b.x - x, b.y - y, b.z ?? 3] }] : [])],
  kickbacks: ({ w, angle, on }, P) => [{ shape: 'box', size: [1.5, w, 0.12], at: [0, 0, 0.08], rot: [0, 0, angle], color: DARK }, ...(on ? [{ shape: 'box', size: [0.8, w, 2.1], at: [0, 0, 1.1], rot: [0, 0, angle], color: P.accent }] : [])],
  locks: ({ r, x, y, path }) => [...pit(r, STEEL), { shape: 'rod', size: [0.25], points: [[0, 0, 2.6], ...path.map(([a, b]) => [a - x, b - y, 2.6])], color: STEEL }],
  movers: ({ parts, r }) => parts || [{ shape: 'sphere', size: [r, 0.3, r], at: [0, 0, r + 0.2], color: '#ffffff' }, { shape: 'sphere', size: [r * 0.6, 0.36, r * 0.6], at: [0, 0, r + 0.2], color: '#d8262c' }],
  popups: ({ on, r }, P) => (on ? [{ shape: 'cyl', size: [r, r, 2.4], at: [0, 0, 1.2], color: P.accent }] : pit(r, STEEL)),
  rotos: ({ angle, w }, P) => [{ shape: 'box', size: [3.4, w, 3], at: along(angle, -1.8, 1.5), rot: [0, 0, angle], color: P.accent2 }, { shape: 'box', size: [0.3, w * 0.8, 2.2], at: along(angle, 0, 1.6), rot: [0, 0, angle], color: '#f4ecd8' }],
  varis: ({ angle, w, len }, P) => [{ shape: 'box', size: [0.5, w, 2.4], at: along(angle, 0, 1.4), rot: [0, 0, angle], color: P.accent }, bar(along(angle, 0, 0.5), along(angle, len, 0.5), 0.3, STEEL)],
  zones({ kind, pts, r = 4, angle = 0, colors: [band = '#24252e', dart] = [] }, P) {
    if (kind !== 'belt') return []; // ice and the others are part of the painting
    const [cx, cy] = pts ? pts.reduce(([a, b], [x, y]) => [a + x / pts.length, b + y / pts.length], [0, 0]) : [0, 0];
    return [{ ...(pts ? { shape: 'plate', size: [0.1], points: pts } : { shape: 'cyl', size: [r, r, 0.1] }), at: [0, 0, 0.08], color: band },
      ...arrows([-2.4, 2.4].map((k) => [cx + k * Math.cos(angle), cy + k * Math.sin(angle), 0.18]), angle, 5, dart || P.accent)];
  },
  portals: ({ r, face }, P) => [{ shape: 'torus', size: [r, 0.45], at: [0, 0, r + 0.5], rot: [0, 0, face + Q], color: P.accent2 }, { shape: 'sphere', size: [r * 0.9, 0.12, r * 0.9], at: [0, 0, r + 0.5], rot: [0, 0, face + Q], color: DARK, emissive: P.accent }],
  morphs: ({ w, angle }, P) => [{ shape: 'torus', size: [w / 2, 0.3], at: [0, 0, 0.4], rot: [0, 0, angle + Q], color: STEEL, emissive: P.accent2 }],
  wells: ({ core, look, color, ring }, P) => (core ? [{ shape: 'sphere', size: [core], at: [0, 0, core + 0.7], color: color || P.accent, ...(look === 'star' && { emissive: '#ffb347' }) }, ...((ring ?? look === 'gas') ? [{ shape: 'ring', size: [core * 1.9, core * 0.6, 0.1], at: [0, 0, core + 0.7], rot: [-0.34, 0.26, 0], color: '#d9c49a' }] : [])] : []),
  lasers: ({ x, y, angle, range, color, on, aims }, P, L) => [{ shape: 'cyl', size: [1.2, 0.9, 1.9], at: [0, 0, 1], color: '#30323c' }, ...(on ? [bar(along(angle, 1, 1.4), along(angle, reach(L, x, y, angle, range), 1.4), 0.14, DARK, { emissive: color || P.accent })] : []),
    ...(aims || []).map((a) => ({ shape: 'cyl', size: [a.r || 1.1, a.r || 1.1, 2.6], at: [a.x - x, a.y - y, 1.3], color: P.accent2 }))],
  fires: ({ r, tall }) => [{ shape: 'cyl', size: [r * 0.7, r, 1.2], at: [0, 0, 0.6], color: '#3a3430' }, { shape: 'cone', size: [r * 0.75, Math.min(tall * 0.6, 7)], at: [0, 0, 1 + Math.min(tall * 0.3, 3.5)], color: DARK, emissive: '#ff6a1a' }, { shape: 'cone', size: [r * 0.4, Math.min(tall * 0.4, 5)], at: [0, -r * 0.4, 1 + Math.min(tall * 0.2, 2.5)], color: DARK, emissive: '#ffd050' }],
  clocks: ({ r }, P) => [{ shape: 'cyl', size: [r, r, 0.14], at: [0, 0, 0.1], color: '#f4ecd8' }, hoop(r, 0.3, P.accent), ...[[r * 0.75, 0.9], [r * 0.5, 3.6]].map(([far, a]) => bar([0, 0, 0.35], along(a, far, 0.35), 0.13, DARK))],
  lurkers: ({ r, h }, P) => [{ shape: 'sphere', size: [r, r * 0.8, h + 0.4], color: P.bg2 || '#2a2440' }],
  splitters: ({ angle, len, w, color }, P) => [{ shape: 'plate', size: [2.9], at: [0, 0, 0.3], rot: [0, 0, angle], points: [[0, 0], [-len, w / 2], [-len, -w / 2]], color: '#e9eef6' }, { shape: 'box', size: [0.22, 0.22, 2.8], at: [0, 0, 1.7], color: DARK, emissive: color || P.accent2 }],
  echoes: ({ r, color }, P) => [{ shape: 'cyl', size: [r, r, 0.1], at: [0, 0, 0.08], color: DARK, emissive: color || P.accent2 }, hoop(r + 0.3, 0.25, STEEL, 0.14), ...[[r * 0.74, 2.2], [r * 0.5, 0.4]].map(([far, a]) => bar([0, 0, 0.24], along(a, far, 0.24), 0.12, '#f4f8ff'))],
  veils: ({ a, b, path, r, world, start, color, colors }) => {
    const look = { color: DARK, emissive: color || (colors || ['#ffb04a', '#62e6ff'])[world === 'a' ? 0 : 1], opacity: world === start ? 1 : 0.3 }; // what is in the other world is only a glimmer
    const way = path || (a ? [a, b] : null);
    if (!way) return [{ shape: 'cyl', size: [r, r, 2.6], at: [0, 0, 1.3], ...look }];
    return way.slice(1).map((q, i) => ({ shape: 'box', size: [Math.hypot(q[0] - way[i][0], q[1] - way[i][1]), 0.26, 2.6], at: [(q[0] + way[i][0]) / 2, (q[1] + way[i][1]) / 2, 1.3], rot: [0, 0, Math.atan2(q[1] - way[i][1], q[0] - way[i][0])], ...look }));
  },
  shouts: ({ kind, on, a, b, r, w }, P) => (kind === 'bar'
    ? (on === true ? [{ shape: 'box', size: [Math.hypot(b[0] - a[0], b[1] - a[1]), w, 2.1], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.05], rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], color: '#0a0a0d' }] : [])
    : [{ shape: 'cyl', size: [r, r, 0.12], at: [0, 0, 0.08], color: '#9a6a3c' }, hoop(r + 0.3, 0.22, '#c9a04a', 0.12)]),
  needles: ({ angle, len, arm, colors: [l, r] = [] }, P) => [{ shape: 'cyl', size: [1, 1, 2.8], at: [0, 0, 1.4], color: STEEL }, bar([0, 0, 2.5], along(angle, len, 2.5), 0.4, '#ffd34a'),
    bar([0, 0, 1.6], along(angle + 2.18, arm, 1.6), 0.55, r || P.accent2), bar([0, 0, 1.6], along(angle - 2.18, arm, 1.6), 0.55, l || P.accent)],
  shadows: ({ kind, x = 0, y = 0, h, r }) => (kind === 'sun' ? [{ shape: 'sphere', size: [1.5], at: [42 - x, 38 - y, 9], color: '#fff0b8', emissive: '#ffb020' }] : kind === 'stone' ? [{ shape: 'box', size: [1.8, 1.8, 2], at: [0, 0, 1], color: '#d9b98a' }] : kind === 'lantern' ? [{ shape: 'cyl', size: [0.3, 0.45, h], at: [0, 0, h / 2], color: DARK }] : [{ shape: 'cone', size: [r, h], at: [0, 0, h / 2], color: '#d9b98a' }, { shape: 'box', size: [1.6 * h, 2 * r, 0.08], at: [-0.57 * h, 0.57 * h, 0.07], rot: [0, 0, 2.36], color: '#141a33' }]),
  vines: ({ path, flower = 1.7, w = 1.2, colors: [leaf = '#3fae5a', bloom = '#ff4fa3'] = [] }) => [{ shape: 'rod', size: [w / 2], points: path.map(([x, y]) => [x, y, 0.7]), color: leaf }, ...(flower ? [{ shape: 'sphere', size: [flower, flower, 0.8], at: [...path.at(-1), 1.1], color: bloom, emissive: bloom }] : [])],
  inks: ({ kind, r = kind ? 1.5 : 2.6, color }) => (kind ? [{ shape: 'box', size: [2 * r, 2 * r, 0.14], at: [0, 0, 0.1], color: color || '#d8402b' }, hoop(0.5 * r, 0.24, '#f1e6cf', 0.18)] : [{ shape: 'box', size: [2 * r, 2.6 * r, 0.2], at: [0, 0, 0.12], color: color || '#2a2b30' }, { shape: 'box', size: [1.7 * r, 1.05 * r, 0.06], at: [0, 0.6 * r, 0.24], color: '#050507' }]),
  bubbles: ({ kind, r = kind === 'jelly' ? 2 : 1.5, z, tall = 5, size = 2.5, color }, P) => (kind === 'jelly' ? [{ shape: 'sphere', size: [r, r, 0.6 * r], at: [0, 0, z ? 0 : 6.6], color: DARK, emissive: color || P.accent2, opacity: 0.75 }, { shape: 'cone', size: [0.5 * r, 1.2 * r], at: [0, 0, (z ? 0 : 6.6) - 0.9 * r], color: DARK, emissive: color || P.accent2, opacity: 0.5 }] : kind === 'spike' ? [{ shape: 'sphere', size: [r, r, 1], at: [0, 0, 0.9], color: '#1d1233' }, { shape: 'cone', size: [0.75 * r, tall - 1], at: [0, 0, (tall + 1) / 2], color: '#1d1233', emissive: color || P.accent2 }] : [{ shape: 'turned', outline: [[0, 0], [r, 0], [0.9 * r, 1.3], [0.7 * r, 3.4], [0, 3.4]], color: '#18212c' }, { shape: 'cyl', size: [0.45 * r, 0.45 * r, 0.1], at: [0, 0, 3.42], color: DARK, emissive: color || '#ffb84a' }, { shape: 'sphere', size: [0.5 * size], at: [0, 0, 3.7 + 0.5 * size], color: '#dff8ff', opacity: 0.3 }]),
  seesaws: ({ r, angle, colors: [l, c] = [] }, P) => [[-1, l || P.accent], [1, c || P.accent2]].map(([k, color]) => ({ shape: 'plate', size: [0.12], at: [0, 0, 0.1], rot: [0, 0, angle - Math.PI / 2], points: Array.from({ length: 9 }, (_, i) => along(((i - 4) * Math.PI) / 8 + (k < 0 ? Math.PI : 0), r)), color })).concat(hoop(r + 0.2, 0.2, '#c9a04a', 0.12)),
  ballots: ({ x, y, w, h, box, r, colors: [c] = [] }, P) => [{ shape: 'cyl', size: [r, r, 4.4], at: [box[0] - x, box[1] - y, 2.2], color: c || P.accent }, { shape: 'box', size: [r * 1.2, r * 0.8, 0.3], at: [box[0] - x, box[1] - y, 4.5], color: '#f4efe2' },
    ...Array.from({ length: 9 }, (_, i) => ({ shape: 'box', size: [1.7, 1.2, 0.1], at: [w * (((i * 0.618) % 1) - 0.5), h * (((i * 0.37 + 0.2) % 1) - 0.5), 0.1], rot: [0, 0, i * 2.4], color: '#fbf8ef' }))],
  shields: ({ on, a, b, color }, P) => (on ? [{ shape: 'box', size: [Math.hypot(b[0] - a[0], b[1] - a[1]), 0.2, 4], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2], rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], color: DARK, emissive: color || P.accent, opacity: 0.4 }] : []),
  phantoms: ({ parts }) => (parts || []).map((p) => ({ ...p, opacity: 0.5 })),
  reels: ({ angle, w, lie }, P) => (lie ? [{ shape: 'cyl', size: [0.68 * w, 0.68 * w, 0.12], at: [0, 0, 0.1], color: P.bg2 }, { shape: 'box', size: [0.8 * w, 2.8, 0.1], at: [0, 0, 0.2], color: '#f7f1e0' }]
    : [{ shape: 'box', size: [6.8, w, 3], at: along(angle, -3.4, 1.5), rot: [0, 0, angle], color: P.accent2 }, { shape: 'box', size: [4.6, w * 0.8, 0.4], at: along(angle, -2.6, 3.7), rot: [0, 0.69, angle], color: '#f7f1e0' }]),
  races: ({ angle, w, runners }) => runners.flatMap((r, i) => [{ shape: 'box', size: [1.6, w - 0.7, 1.5 + 0.8 * i], at: along(angle, -1.4 - 1.6 * i, 0.75 + 0.4 * i), rot: [0, 0, angle], color: '#5f9e4a' },
    { shape: 'sphere', size: [0.7], at: along(angle, -1.4 - 1.6 * i, 2.2 + 0.8 * i, 0.4 * w - 2.5 * ((i * 2) % 3)), color: r.color || '#d8262c' }]),
  chimes: ({ x, y, a, b, style, w, notes }, P) => notes.map((_, i) => {
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const u = style === 'bars' ? (i + 0.5) / notes.length : i / Math.max(1, notes.length - 1);
    const at = (z) => [a[0] + u * (b[0] - a[0]) - (x || 0), a[1] + u * (b[1] - a[1]) - (y || 0), z];
    return style === 'bells' ? { shape: 'cone', size: [1.25, 3.2], at: at(1.7), color: '#d8a441' } : style === 'strings' ? { shape: 'box', size: [0.2, w, 0.2], at: at(0.2), rot: [0, 0, turn], color: '#eef2f6' }
      : { shape: 'box', size: [Math.hypot(b[0] - a[0], b[1] - a[1]) / notes.length - 0.4, 0.9, 3], at: at(1.6), rot: [0, 0, turn], color: i % 2 ? P.accent2 : P.accent };
  }),
  mills: ({ blades, len }, P) => [{ shape: 'cyl', size: [0.65, 0.65, 2.7], at: [0, 0, 1.35], color: '#d9a441' }, { shape: 'box', size: [len - 0.6, 0.3, 1.9], at: [len / 2 + 0.3, 0, 1.4], around: blades, color: P.accent }],
  lifts: ({ angle, r, seats, style }, P) => {
    const [axle, wood] = [LIFT.top - r, style === 'mill'];
    return [...[-1.95, 1.95].map((s) => ({ shape: 'torus', size: [r, 0.2], at: along(angle, 0, axle, s), rot: [0, 0, angle], color: wood ? '#6b4522' : '#f1ede2' })),
      ...[-2.4, 2.4].flatMap((s) => [-3.1, 3.1].map((a) => bar(along(angle, a, 0, s), along(angle, 0, axle, s), 0.2, wood ? '#6b4522' : '#f1ede2'))),
      ...Array.from({ length: seats }, (_, i) => (i * 2 * Math.PI) / seats + 0.4).filter((a) => axle + r * Math.sin(a) > 3).map((a, i) => ({ shape: 'cyl', size: [1.1, 1.5, 1.3], at: along(angle, r * Math.cos(a), axle + r * Math.sin(a) - 2.3), color: wood ? '#8a5a2e' : i % 2 ? P.accent : P.accent2 }))];
  },
  tippers: (d) => {
    const { angle, style } = d;
    const [m, wood] = [trough(d), style !== 'skip'];
    const [cane, dark] = wood ? ['#ddcb8c', '#7f9440'] : ['#5d626b', '#3a3d44'];
    return [bar(along(angle, -m.back, 1), along(angle, m.len - m.back, m.lip + 0.8), 1.5, cane), bar(along(angle, m.len - m.back, m.lip), along(angle, m.front, 0.2), 0.9, cane), ...[-2.1, 2.1].map((s) => bar(along(angle, -m.back, 1.3, s), along(angle, m.front, 1.3, s), 0.3, dark))];
  },
  nails: ({ x = 0, y = 0, ...d }, P, L) => places({ x, y, ...d }, L).map(([a, b]) => ({ shape: 'cyl', size: [0.31, 0.31, 3], at: [a - x, b - y, 1.5], color: '#d8b368' })),
  toys: ({ base = [], parts = [] }) => [...base, ...parts],
};
const USUAL = Object.fromEntries(ELEMENTS.map((e) => [e.list, e.defaults]));

/** Where a part stands: a figure that walks at the start of its way, one that swings at the end of its rod. */
const spot = ({ path, x = 0, y = 0, z = 0, len, at }, kind) => (kind !== 'movers' ? [x, y, z] : path ? path[0] : [x + len * Math.cos(at), y + len * Math.sin(at), 0]);

// ---- the whole table ---------------------------------------------------------------
/** What stands on a playfield → pieces [geometry, place, colour], solid and clear ones, and where the bumper caps go. `table`: from the table's cm to those of the arcade. */
export function furniture({ layout: L, skins: [{ materials = {}, palette: P }] }, table) {
  const [solid, clear, caps] = [[], [], []];
  const tone = (color) => new THREE.Color(color).multiplyScalar(0.55);
  const known = new Map(); // shapes that several parts of this table have
  const again = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key).clone(); };
  const put = (g, name, at = place([0, 0, 0]), list = solid) => list.push([g, table.clone().multiply(at), tone(materials[name]?.color || P.line || '#ffffff')]);
  const simple = { round: 0.1, steps: 1, seg: 5 };
  for (const w of L.walls) {
    if (w.mat === 'metal') put(rod(w.pts.map(([x, y]) => xyz([x, y, 1.4])), 0.22, { seg: 5, bend: 0.6 }), 'rail');
    else if (!w.outer || w.pts.length > 2) put(sweep([[-0.3, 0], [0.3, 0], [0.3, 2.6], [-0.3, 2.6]], w.pts.filter((_, i, l) => i % 3 === 0 || i === l.length - 1).map(xyz), { round: 0.12, steps: 1 }), w.mat === 'plastic' ? 'ramp' : 'wall');
  }
  for (const s of L.slings) {
    put(plate(outline(s.tri, 0.8), 1, simple), 'rubber', place([0, 0.8, 0]));
    put(plate(outline(s.tri, 1), 0.3, simple), 'sling', place([0, 2.3, 0]));
  }
  for (const [list, name] of [[L.standups, 'target'], [L.drops, 'dropTarget']]) for (const { a, b } of list) {
    const wide = (Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.3).toFixed(1);
    put(again(`target ${wide}`, () => box(+wide, 2.4, 0.5, 0.15, 1)), name, place([(a[0] + b[0]) / 2, 1.2, -(a[1] + b[1]) / 2], [0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0]));
  }
  for (const r of L.ramps) {
    if (r.kind === 'tunnel' || r.float) continue; // nobody can see it
    const line = new THREE.CatmullRomCurve3(r.path.map(xyz), false, 'centripetal');
    const w = (r.width || 4) / 2;
    put(sweep([[-w, 0], [w, 0], [w, 1.5], [w - 0.25, 1.5], [w - 0.25, 0.3], [0.25 - w, 0.3], [0.25 - w, 1.5], [-w, 1.5]], line.getSpacedPoints(24), { round: 0, steps: 1 }), 'ramp', undefined, clear);
  }
  for (const { len, rBase, rTip, x, y, dir, rest } of L.flippers) {
    const bat = (inset, high, round) => again(`bat ${[len, rBase, rTip, inset]}`, () => { // the hull of two circles
      const a = Math.acos((rBase - rTip) / len);
      const s = new THREE.Shape();
      s.absarc(len, 0, rTip - inset, -a, a, false);
      s.absarc(0, 0, rBase - inset, a, 2 * Math.PI - a, false);
      return plate(s, high, { ...simple, round });
    });
    const at = (h) => place([x, h, -y], [0, dir > 0 ? rest : Math.PI - rest, 0]);
    put(bat(0, 1.2, 0.1), 'flipperRubber', at(0.5));
    put(bat(0.25, 2, 0.2), 'flipper', at(0.2));
  }
  for (const { x, y, r } of L.bumpers) {
    put(again(`skirt ${r}`, () => turned([[r * 1.25, 0], [r * 1.25, 0.3], [r * 0.8, 0.45], [r * 0.75, 2]], { round: 0.1, seg: 18, steps: 1 })), 'bumperBody', place([x, 0, -y]));
    put(again(`ring ${r}`, () => turned([[r * 0.75, 2], [r * 1.05, 2.1], [r * 1.05, 2.6], [r * 0.7, 2.7]], { round: 0.1, seg: 18, steps: 1 })), 'bumperRing', place([x, 0, -y]));
    caps.push(table.clone().multiply(place([x, 2.65, -y], null, r)));
  }
  const more = [];
  const on = (d, p) => table.clone().multiply(place([p[0], p[2] || 0, -p[1]], [0, d.turn || 0, 0], d.scale || 1));
  for (const [kind, look] of Object.entries(MINI)) for (const def of L[kind] || []) {
    const d = { ...USUAL[kind], ...def };
    pieces(look(d, P, L), on(kind === 'toys' ? d : {}, spot(d, kind)), more);
  }
  for (const def of L.contraptions || []) { // one that hangs beside the machine would hang in the next one here
    const d = { ...USUAL.contraptions, ...def };
    if (d.x > 0 && d.x < L.width && d.y > 0 && d.y < L.length) hang(d.nodes, on(d, [d.x, d.y, Math.min(d.z, GLASS - 2)]), more);
  }
  for (const [g, at, color, see] of more) (see ? clear : solid).push([g, at, color]);
  return { solid, clear, caps };
}
