// The detail kit: rounded shapes and faked surface detail for everything on a table.
//
// A real edge is never perfectly sharp: it always catches a line of light. So nothing here is made from bare boxes and
// cylinders, but from
//   box()  turned()  plate()  sweep()  rod()  spring()     shapes with every edge rounded
// and on top of the shape, three ways to add detail, from cheap to real:
//   a finish     view.mat(spec, {}, 'stone')      a tiling surface (pbr.js): wood grain, brushed steel, masonry ...
//   relief()     view.mat(spec, { relief })       a drawing of heights turned into a normal map with dark hollows and worn
//                                                 edges: lettering, ribs, bullseyes, screw heads. Looks deep, is flat
//   displace()                                    the vertices really move, so the outline and the shadow show it too: for
//                                                 rock, masonry and craters seen up close
// Sizes are in cm. Shapes stand on the table: x to the right, y up, -z up the table. Their UVs are in cm / TILE, which is
// what finishes expect; for a relief, seenFrom() lays the drawing over the shape instead.
//
// What the ball touches is decided by the layout, not here: a rounded shape stays inside the size you ask for.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TILE, cached, heightAt, noise3, normalBytes, texture } from './pbr.js';

const TAU = Math.PI * 2;
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

function eachUv(g, fn) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...fn(uv.getX(i), uv.getY(i), i));
  return g;
}

// ---- shapes ------------------------------------------------------------------

/** A block w × h × d, centred, every edge rounded by `round`. */
export function box(w, h, d, round = 0.08, steps = 3) {
  const g = new RoundedBoxGeometry(w, h, d, steps, Math.min(round, w / 2, h / 2, d / 2));
  const side = g.attributes.uv.count / 6;
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  return eachUv(g, (u, v, i) => { const [a, b] = size[Math.floor(i / side)]; return [(u * a) / TILE, (v * b) / TILE]; });
}

/**
 * Round the corners of an outline [{ x, y, f }] (f: how much) → [x, y, normal x, normal y] points. The outside is to the right
 * of the way it runs. A corner left sharp comes out as two points with a normal each.
 */
function soften(P, steps, closed = false) {
  const n = P.length;
  const dir = (a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9; return [(b.x - a.x) / l, (b.y - a.y) / l, l]; };
  const out = [];
  P.forEach((p, i) => {
    const d1 = closed || i > 0 ? dir(P[(i + n - 1) % n], p) : null;
    const d2 = closed || i < n - 1 ? dir(p, P[(i + 1) % n]) : null;
    if (!d1 || !d2) { const d = d1 || d2; out.push([p.x, p.y, d[1], -d[0]]); return; }
    const turn = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);
    const half = Math.abs(turn) / 2;
    const start = Math.min(p.f * Math.tan(half), d1[2] * 0.48, d2[2] * 0.48); // the rounding starts this far from the corner
    const r = start / Math.tan(half);
    if (half < 0.01 || start < 1e-4) { out.push([p.x, p.y, d1[1], -d1[0]], [p.x, p.y, d2[1], -d2[0]]); return; }
    const s = Math.sign(turn);
    const cx = p.x - d1[0] * start - s * d1[1] * r;
    const cy = p.y - d1[1] * start + s * d1[0] * r;
    const a0 = Math.atan2(-s * d1[0], s * d1[1]);
    for (let k = 0; k <= steps; k++) {
      const a = a0 + (turn * k) / steps;
      const [c, q] = [Math.cos(a), Math.sin(a)];
      out.push([cx + r * c, cy + r * q, s * c, s * q]);
    }
  });
  return out;
}

/**
 * Anything round: its outline from bottom to top, [[radius, height, rounding?], ...], turned about the upright axis.
 * Start and end on radius 0 to close it. Corners are rounded by `round` unless they say otherwise (0 = sharp).
 * flutes: { n, deep, from, to } cuts n grooves around the part between two heights, running out softly at both ends: knobs,
 * caps, gear-like rims. Give it 6 or more segments (seg) a groove.
 */
export function turned(outline, { round = 0.08, seg = 48, steps = 4, flutes = null } = {}) {
  let pts = soften(outline.map(([x, y, f]) => ({ x, y, f: f ?? round })), steps); // [r, y, normal r, normal y]
  if (flutes) { // the grooves need rows of their own where they start, reach their depth and end
    const { from, to } = flutes;
    const run = Math.min(flutes.deep * 1.5, (to - from) / 2);
    const cuts = [from, from + run / 2, from + run, to - run, to - run / 2, to];
    pts = pts.flatMap((p, i) => {
      const q = pts[i + 1];
      if (!q || Math.abs(q[1] - p[1]) < 1e-4) return [p];
      const t = cuts.map((y) => (y - p[1]) / (q[1] - p[1])).filter((k) => k > 0.02 && k < 0.98).sort((a, b) => a - b);
      return [p, ...t.map((k) => p.map((v, j) => v + (q[j] - v) * k))];
    });
  }
  const R = Math.max(...pts.map((p) => p[0]));
  const round_ = Math.max(1, Math.round((TAU * R) / TILE)); // whole tiles around, so that a coarse finish meets itself
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const groove = (y, a) => {
    if (!flutes) return 1;
    const run = Math.min(flutes.deep * 1.5, (flutes.to - flutes.from) / 2);
    return 1 - (flutes.deep / R) * (0.5 - 0.5 * Math.cos(flutes.n * a)) * ease((y - flutes.from) / run) * ease((flutes.to - y) / run);
  };
  let along = 0;
  for (let j = 0; j < pts.length - 1; j++) {
    const [p, q] = [pts[j], pts[j + 1]];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 1e-6) continue;
    const flat = Math.abs(p[3] + q[3]) > 1.4; // facing up or down: the finish lies flat on it instead of going around
    const base = pos.length / 3;
    for (const [k, e] of [p, q].entries()) {
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU - Math.PI / 2; // the seam is at the back
        const c = Math.cos(a);
        const s = Math.sin(a);
        const f = groove(e[1], a);
        pos.push(e[0] * f * c, e[1], e[0] * f * s);
        const df = (groove(e[1], a + 0.01) - groove(e[1], a - 0.01)) / 0.02;
        const up = e[3] * f - (e[0] * e[2] * (groove(e[1] + 0.01, a) - groove(e[1] - 0.01, a))) / 0.02;
        const nx = e[2] * c + (e[2] * df * s) / f;
        const nz = e[2] * s - (e[2] * df * c) / f;
        const l = Math.hypot(nx, up, nz) || 1;
        nor.push(nx / l, up / l, nz / l);
        if (flat) uv.push((e[0] * f * c) / TILE, (-e[0] * f * s) / TILE);
        else uv.push((1 - i / seg) * round_, (along + k * len) / TILE);
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = base + i;
      const b = a + seg + 1;
      if (p[0] > 1e-6) idx.push(a, b + 1, a + 1);
      if (q[0] > 1e-6) idx.push(a, b, b + 1);
    }
    along += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The usual turned shape: a disc or cylinder of radius r (r2 at the top) from height 0 to h. */
export const disc = (r, h, round = 0.08, r2 = r, opts = {}) => turned([[0, 0], [r, 0], [r2, h], [0, h]], { round, ...opts });

/** A flat shape (a THREE.Shape in table x / y, holes too) cut from a sheet h thick, lying on height 0. */
export function plate(shape, h, { round = 0.08, steps = 3, seg = 16 } = {}) {
  const b = Math.max(0, Math.min(round, h / 2 - 0.001));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: steps, curveSegments: seg });
  g.translate(0, 0, b);
  eachUv(g, (u, v) => [u / TILE, v / TILE]);
  g.rotateX(-Math.PI / 2);
  const out = toCreasedNormals(g, 0.7);
  // the flat faces are big triangles that reach the rounded rim: they stay flat, or the whole face would shade like a dish
  const p = out.attributes.position;
  const n = out.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    const y = p.getY(i);
    if (Math.abs(y - p.getY(i + 1)) + Math.abs(y - p.getY(i + 2)) < 1e-5) for (let k = 0; k < 3; k++) n.setXYZ(i + k, 0, y > h / 2 ? 1 : -1, 0);
  }
  return out;
}

/** A THREE.Shape through [x, y] points, its corners rounded by r. For plate(), whose edge rounding must be smaller than r (or r = 0). */
export function outline(points, r = 0) {
  const s = new THREE.Shape();
  const n = points.length;
  points.forEach(([x, y], i) => {
    const [px, py] = points[(i + n - 1) % n];
    const [qx, qy] = points[(i + 1) % n];
    const lp = Math.hypot(px - x, py - y);
    const lq = Math.hypot(qx - x, qy - y);
    const cos = ((px - x) * (qx - x) + (py - y) * (qy - y)) / (lp * lq || 1);
    const half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;
    const t = Math.min(r / Math.max(0.05, Math.tan(half)), lp * 0.49, lq * 0.49);
    s[i ? 'lineTo' : 'moveTo'](x + ((px - x) * t) / lp, y + ((py - y) * t) / lp);
    if (t > 0) s.quadraticCurveTo(x, y, x + ((qx - x) * t) / lq, y + ((qy - y) * t) / lq);
  });
  s.closePath();
  return s;
}

/**
 * A rod or wire of radius r along THREE.Vector3 points, with round ends. It runs straight from point to point and turns
 * each corner with radius `bend`, so a guide wire lies exactly where the layout has its wall. `smooth`: a curve through
 * the points instead (a ramp's samples). `closed`: a ring, such as a rubber around posts.
 */
export function rod(points, r, { seg = 10, bend = r * 3, smooth = false, per = 3, closed = false } = {}) {
  let line = [];
  if (smooth) {
    const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
    line = curve.getSpacedPoints(Math.max(2, Math.min(900, Math.round(curve.getLength() * per))));
    if (closed) line.pop();
  } else {
    const n = points.length;
    points.forEach((p, i) => {
      if (!closed && (i === 0 || i === n - 1)) { line.push(p.clone()); return; }
      const a = points[(i + n - 1) % n].clone().sub(p);
      const b = points[(i + 1) % n].clone().sub(p);
      const [la, lb] = [a.length(), b.length()];
      const half = a.angleTo(b) / 2;
      const t = Math.min(bend / Math.max(0.02, Math.tan(half)), la * 0.49, lb * 0.49);
      if (Math.PI / 2 - half < 0.02 || t < 1e-3) { line.push(p.clone()); return; }
      const from = p.clone().addScaledVector(a, t / la);
      const axis = b.clone().cross(a).normalize();
      const mid = a.divideScalar(la).add(b.divideScalar(lb)).normalize().multiplyScalar(t / Math.cos(half)).add(p); // of the arc
      const steps = Math.max(2, Math.ceil((Math.PI - 2 * half) / 0.26));
      for (let k = 0; k <= steps; k++) line.push(from.clone().sub(mid).applyAxisAngle(axis, ((Math.PI - 2 * half) * k) / steps).add(mid));
    });
  }
  const n = line.length;
  const dirAt = (i) => {
    const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)];
    const b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    return b.clone().sub(a).normalize();
  };
  // carry one sideways direction along the line, so that the skin does not twist
  let side = new THREE.Vector3(0, 1, 0);
  const d0 = dirAt(0);
  if (Math.abs(side.dot(d0)) > 0.9) side.set(1, 0, 0);
  const rings = [];
  let s = 0;
  for (let i = 0; i < n + (closed ? 1 : 0); i++) {
    const p = line[i % n];
    const d = dirAt(i % n);
    side = side.clone().addScaledVector(d, -side.dot(d)).normalize();
    if (i) s += p.distanceTo(line[(i - 1) % n]);
    rings.push({ p, d, side, s, r, lean: 0 });
  }
  if (closed) { // the ring comes back turned by some angle: spread that over its length
    const [a, b] = [rings[0], rings[n]];
    const off = Math.atan2(b.side.clone().cross(a.side).dot(a.d), a.side.dot(b.side));
    rings.forEach((e, i) => { e.side = e.side.clone().applyAxisAngle(e.d, (off * i) / n); });
  } else { // round ends
    const cap = (e, out) => [0.35, 0.7, 1.05, 1.4].map((a) => ({ ...e, p: e.p.clone().addScaledVector(e.d, out * r * Math.sin(a)), s: e.s + out * r * a, r: r * Math.cos(a), lean: out * a }));
    rings.unshift(...cap(rings[0], -1).reverse());
    rings.push(...cap(rings[rings.length - 1], 1));
  }
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (const e of rings) {
    const other = e.d.clone().cross(e.side);
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * TAU;
      const out = e.side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
      pos.push(e.p.x + out.x * e.r, e.p.y + out.y * e.r, e.p.z + out.z * e.r);
      out.multiplyScalar(Math.cos(e.lean)).addScaledVector(e.d, Math.sin(e.lean));
      nor.push(out.x, out.y, out.z);
      uv.push(e.s / TILE, (a * r) / TILE);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k; const b = a + seg + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  if (!closed) {
    for (const [i, out] of [[0, -1], [rings.length - 1, 1]]) { // a point closes each end
      const e = rings[i];
      const tip = pos.length / 3;
      const at = e.p.clone().addScaledVector(e.d, out * r * (1 - Math.sin(1.4)));
      pos.push(at.x, at.y, at.z);
      nor.push(e.d.x * out, e.d.y * out, e.d.z * out);
      uv.push(e.s / TILE, 0);
      for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k; idx.push(...(out < 0 ? [tip, a + 1, a] : [tip, a, a + 1])); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * A cross-section drawn along a path: walls, ramps, trims, mouldings. `profile` is a closed outline [[across, up, rounding?], ...]
 * as seen by someone who walks along the path (across: to the right); `points` are THREE.Vector3. Corners in the path are
 * mitred, so the thickness stays the same, except where the path turns back on itself: there it ends and begins anew.
 * The cross-section stays upright on a slope. The finish runs along the path.
 */
export function sweep(profile, path, { round = 0.05, steps = 3, closed = false } = {}) {
  const points = path.filter((p, i) => (!i && !closed) || p.distanceTo(path.at(i - 1)) > 1e-3); // two in one place have no direction between them
  const n = points.length;
  const seg = Array.from({ length: closed ? n : n - 1 }, (_, i) => points[(i + 1) % n].clone().sub(points[i]));
  const turn = closed ? -1 : seg.findIndex((d, i) => i && d.dot(seg[i - 1]) < -0.5 * d.length() * seg[i - 1].length());
  if (turn > 0) return merge([points.slice(0, turn + 1), points.slice(turn)].map((way) => [sweep(profile, way, { round, steps }), null]));
  const P = profile.map(([x, y, f]) => ({ x, y, f: f ?? round }));
  if (THREE.ShapeUtils.area(P) < 0) P.reverse();
  const ring = soften(P, steps, true);
  const along = [0];
  for (const d of seg) along.push(along[along.length - 1] + d.length());
  const right = seg.map((d) => new THREE.Vector3(-d.z, 0, d.x).normalize()); // to the right of the way
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const put = (v, m, uvw) => { pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); uv.push(uvw[0] / TILE, uvw[1] / TILE); return pos.length / 3 - 1; };
  const girth = [0];
  ring.forEach((p, j) => { const q = ring[(j + 1) % ring.length]; girth.push(girth[j] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  // the joint at path point i: which way is sideways there, and how much longer the mitre is
  const joint = (i) => {
    const a = right[closed ? (i + n - 1) % n : i - 1];
    const b = right[closed ? i % n : i];
    if (!a || !b) return { side: a || b, long: 1, soft: true };
    const side = a.clone().add(b);
    if (side.lengthSq() < 1e-6) return { side: b, long: 1, soft: false };
    side.normalize();
    return { side, long: Math.min(3, 1 / Math.max(0.05, side.dot(b))), soft: a.dot(b) > 0.86 };
  };
  const joints = Array.from({ length: n + (closed ? 1 : 0) }, (_, i) => joint(i));
  const at = (i, [x, y]) => points[i % n].clone().addScaledVector(joints[i].side, x * joints[i].long).add(new THREE.Vector3(0, y, 0));
  const inwards = ring.map(([x, y, nx, ny], j) => { // how a point of the outline moves when the outline shrinks by 1
    const twin = [ring[(j + 1) % ring.length], ring.at(j - 1)].find((q) => Math.hypot(q[0] - x, q[1] - y) < 1e-6) || [x, y, nx, ny];
    const k = -1 / Math.max(0.2, 1 + nx * twin[2] + ny * twin[3]);
    return [(nx + twin[2]) * k, (ny + twin[3]) * k];
  });
  let cap = Math.min(round, ...seg.map((d) => d.length() * 0.3));
  ring.forEach((p, j) => { // it may only shrink until its smallest corner has become a point
    const i = (j + 1) % ring.length;
    const long = girth[j + 1] - girth[j];
    const less = -((inwards[i][0] - inwards[j][0]) * (ring[i][0] - p[0]) + (inwards[i][1] - inwards[j][1]) * (ring[i][1] - p[1])) / long;
    if (long > 1e-6 && less > 1e-6 && long / less < cap * 0.999) cap = long / less;
  });
  const small = ring.map(([x, y], j) => [x + inwards[j][0] * cap, y + inwards[j][1] * cap]); // the outline of an end face
  seg.forEach((d, i) => {
    const dir = d.clone().normalize();
    const ends = [0, 1].map((e) => {
      const J = joints[i + e];
      const open = !closed && (e ? i === n - 2 : i === 0);
      return { k: i + e, open, back: open ? cap * (e ? -1 : 1) : 0, side: J.soft ? J.side : right[i] };
    });
    const rows = ends.map(({ k, back, side }) => ring.concat([ring[0]]).map((p, j) => put(at(k, p).addScaledVector(dir, back), side.clone().multiplyScalar(p[2]).add(new THREE.Vector3(0, p[3], 0)), [along[i] + (k - i) * d.length() + back, girth[j]])));
    for (let j = 0; j < ring.length; j++) {
      if (girth[j + 1] - girth[j] < 1e-6) continue;
      const [a, b, c, e] = [rows[0][j], rows[0][j + 1], rows[1][j + 1], rows[1][j]];
      idx.push(a, e, b, e, c, b);
    }
    // the two ends: a rounded edge, then a flat face
    for (const [e, { k, open, back }] of ends.entries()) {
      if (!open) continue;
      const out = dir.clone().multiplyScalar(e ? 1 : -1);
      const F = small.map((p) => put(at(k, p), out, p));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(small.map((p) => new THREE.Vector2(...p)), [])) idx.push(...(e ? [F[a], F[c], F[b]] : [F[a], F[b], F[c]]));
      if (!back) continue;
      const lean = (p, w) => right[i].clone().multiplyScalar(p[2]).add(new THREE.Vector3(0, p[3], 0)).multiplyScalar(w).addScaledVector(out, Math.sqrt(1 - w * w));
      const A = ring.map((p, j) => put(at(k, p).addScaledVector(dir, back), lean(p, 0.92), [along[k] + back, girth[j]]));
      const B = ring.map((p, j) => put(at(k, small[j]), lean(p, 0.38), [along[k], girth[j]]));
      for (let j = 0; j < ring.length; j++) {
        const q = (j + 1) % ring.length;
        if (girth[j + 1] - girth[j] < 1e-6) continue;
        if (e) idx.push(A[j], B[j], A[q], B[j], B[q], A[q]);
        else idx.push(A[j], A[q], B[j], B[j], A[q], B[q]);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** A coil spring standing on height 0. */
export function spring(r, wire, h, turns, seg = 8) {
  const pts = [];
  for (let i = 0; i <= turns * 12; i++) {
    const t = i / (turns * 12);
    pts.push(new THREE.Vector3(r * Math.cos(t * turns * TAU), wire + t * (h - 2 * wire), r * Math.sin(t * turns * TAU)));
  }
  return rod(pts, wire, { seg, bend: 0 });
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
/** Where a piece goes: a THREE.Matrix4 from a position (Vector3 or [x, y, z]) and a turn ([x, y, z] radians or a Quaternion). */
export function place(at, turn = null, scale = 1) {
  const p = Array.isArray(at) ? new THREE.Vector3(...at) : at || new THREE.Vector3();
  if (turn?.isQuaternion) _q.copy(turn);
  else _q.setFromEuler(turn ? _e.set(...turn) : _e.set(0, 0, 0));
  return _m.clone().compose(p, _q, _s.clone().multiplyScalar(scale));
}

/** Several pieces → one geometry: [[geometry, Matrix4?], ...]. The pieces are used up. */
export function merge(pieces) {
  const list = pieces.map(([g, m]) => {
    if (m) g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    g.clearGroups();
    return g;
  });
  return list.length === 1 ? list[0] : mergeGeometries(list);
}

/** A part from pieces [[geometry, material, Matrix4?], ...]: a group with one mesh per material, however many pieces. */
export function assemble(pieces, { shadow = true } = {}) {
  const by = new Map();
  for (const [g, mat, m] of pieces) by.set(mat, [...(by.get(mat) || []), [g, m]]);
  const out = new THREE.Group();
  for (const [mat, list] of by) {
    const mesh = new THREE.Mesh(merge(list), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    out.add(mesh);
  }
  return out;
}

/**
 * Lay a drawing (a relief) over a shape: UVs 0..1 across it, as seen from above ('top') or from its front ('front', +z).
 * `size` [w, h] says how big the drawing is when it is not as big as the shape; it sits on the shape's middle.
 */
export function seenFrom(g, side = 'top', size = null) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const [w, h] = size || (side === 'top' ? [max.x - min.x, max.z - min.z] : [max.x - min.x, max.y - min.y]);
  const cx = (min.x + max.x) / 2;
  const c2 = side === 'top' ? (min.z + max.z) / 2 : (min.y + max.y) / 2;
  return eachUv(g, (_u, _v, i) => [0.5 + (p.getX(i) - cx) / w, side === 'top' ? 0.5 - (p.getZ(i) - c2) / h : 0.5 + (p.getY(i) - c2) / h]);
}

// ---- displacement ------------------------------------------------------------

/** A block like box(), but with a vertex every `every` cm, for displace(). */
export function grid(w, h, d, every = 0.25) {
  const n = (l) => Math.max(1, Math.min(160, Math.round(l / every)));
  const g = new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d));
  const p = g.attributes.position;
  const nn = g.attributes.normal;
  return eachUv(g, (_u, _v, i) => (Math.abs(nn.getX(i)) > 0.5 ? [(p.getZ(i) * -Math.sign(nn.getX(i))) / TILE, p.getY(i) / TILE]
    : Math.abs(nn.getY(i)) > 0.5 ? [p.getX(i) / TILE, -p.getZ(i) / TILE] : [(p.getX(i) * Math.sign(nn.getZ(i))) / TILE, p.getY(i) / TILE]));
}

/**
 * Give a shape the real depth of a finish: vertices sink along their normals by its height map, the same one its normal
 * map is made from, so the two line up. `deep` exaggerates it, `scale` must be the scale of the material's finish. Vertices
 * only ever sink, so the shape stays within its size. It takes a vertex every 0.1-0.3 cm: use grid() or a finely cut sphere.
 */
export function displace(g, finish, { deep = 1, scale = 1, crease = 0.9 } = {}) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  let top = 0;
  const h = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) top = Math.max(top, (h[i] = heightAt(finish, uv.getX(i), uv.getY(i), scale)));
  // vertices that share a place (edges, seams) move together, or the shape would crack open
  const at = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e3)).join();
    let v = at.get(key);
    if (!v) at.set(key, (v = { x: 0, y: 0, z: 0, n: 0, list: [] }));
    const sink = (h[i] - top) * deep;
    v.x += n.getX(i) * sink; v.y += n.getY(i) * sink; v.z += n.getZ(i) * sink;
    v.n++;
    v.list.push(i);
  }
  for (const v of at.values()) for (const i of v.list) p.setXYZ(i, p.getX(i) + v.x / v.n, p.getY(i) + v.y / v.n, p.getZ(i) + v.z / v.n);
  return toCreasedNormals(g, crease);
}

/** A boulder that fits in w × h × d, centred: a ball knocked about by noise, with flat broken faces. Give it a 'cast' or 'stone' finish. */
export function rock(w, h, d, seed = 1, { rough = 0.35, cut = 7, detail = 5 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const cuts = Array.from({ length: cut }, (_, i) => new THREE.Vector3(noise3(i * 7.3, seed, 1) - 0.5, noise3(i * 7.3, seed, 5) - 0.5, noise3(i * 7.3, seed, 9) - 0.5).normalize());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1;
    for (const c of cuts) r = Math.min(r, 0.8 / Math.max(0.05, v.dot(c))); // broken off flat
    r *= 1 - rough * (0.6 * noise3(v.x * 2 + 9, v.y * 2 + 9, v.z * 2 + 9, seed) + 0.25 * noise3(v.x * 6 + 9, v.y * 6 + 9, v.z * 6 + 9, seed));
    p.setXYZ(i, (v.x * r * w) / 2, (v.y * r * h) / 2, (v.z * r * d) / 2);
  }
  const out = toCreasedNormals(g, 0.6);
  const q = out.attributes.position;
  const n = out.attributes.normal;
  return eachUv(out, (_u, _v, i) => { // the finish is projected from the side the surface faces most
    const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    return x > y && x > z ? [q.getZ(i) / TILE, q.getY(i) / TILE] : y > z ? [q.getX(i) / TILE, q.getZ(i) / TILE] : [q.getX(i) / TILE, q.getY(i) / TILE];
  });
}

// ---- relief ------------------------------------------------------------------

// box blurs, twice each way: close to a gaussian. r in texels
function blur(src, w, h, r, tiled) {
  const n = Math.round(r * 0.9);
  if (n < 1) return src;
  const k = 1 / (2 * n + 1);
  const pass = (from, len, lines, stepIn, stepLine) => {
    const to = new Float32Array(from.length);
    const at = tiled ? (i) => ((i % len) + len) % len : (i) => Math.max(0, Math.min(len - 1, i));
    for (let l = 0; l < lines; l++) {
      const o = l * stepLine;
      let sum = 0;
      for (let i = -n; i <= n; i++) sum += from[o + at(i) * stepIn];
      for (let i = 0; i < len; i++) {
        to[o + i * stepIn] = sum * k;
        sum += from[o + at(i + n + 1) * stepIn] - from[o + at(i - n) * stepIn];
      }
    }
    return to;
  };
  let a = src;
  for (let i = 0; i < 2; i++) a = pass(pass(a, w, h, 1, w), h, w, w, 1);
  return a;
}

/**
 * A drawing of heights → { map, normalMap, roughnessMap } for view.mat(spec, { relief }).
 *
 *   relief('bullseye', { w: 3, deep: 0.15 }, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); })
 *
 * paint(c, w, h) draws on a 2D canvas in cm: the origin is the middle, x goes right, y goes DOWN (so text comes out upright).
 * It starts out mid grey (`level`); white stands proud, black is sunk, `deep` cm from black to white.
 *   soft     how far an edge slopes, in cm: the bevel       hollow   how dark the hollows get, 0..1
 *   worn     how much raised edges shine through, 0..1      finish   the grain on top of it (see pbr.js), true to scale
 *   colour   (c, w, h) => paints colours the same way; without it the material's own colour shows
 *   px       texels per cm (at the default texture detail)  tiled    the drawing repeats; for a strip that goes around
 * `key` names the drawing: the same key always gives the same textures, so put everything that changes it into the key.
 */
export function relief(key, { w, h = w, deep = 0.12, soft = 0.04, level = 0.5, hollow = 0.6, worn = 0.25, finish = 'plastic', px = 56, colour = null, tiled = false, detail = 1, anisotropy = 8 }, paint) {
  if (typeof document === 'undefined') return null; // no canvas: the headless checks
  return cached(`relief:${key}@${detail}`, () => {
    const k = Math.min(px * detail, 1024 / Math.max(w, h));
    const W = Math.max(8, Math.round(w * k));
    const Hh = Math.max(8, Math.round(h * k));
    const draw = (fill, fn) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = Hh;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.fillStyle = fill;
      c.fillRect(0, 0, W, Hh);
      c.translate(W / 2, Hh / 2);
      c.scale(W / w, Hh / h);
      c.lineCap = c.lineJoin = 'round';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      fn(c, w, h);
      return c.getImageData(0, 0, W, Hh).data;
    };
    const grey = Math.round(level * 255);
    const ink = draw(`rgb(${grey},${grey},${grey})`, paint);
    const col = colour ? draw('#ffffff', colour) : null;
    const flat = new Float32Array(W * Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) flat[(Hh - 1 - y) * W + x] = (ink[(y * W + x) * 4] / 255) * deep;
    const H = blur(flat, W, Hh, soft * k, tiled);
    const wide = blur(H, W, Hh, Math.max(3, Math.min(0.3, soft * 4) * k), tiled);
    const map = new Uint8ClampedArray(W * Hh * 4);
    const rough = new Uint8ClampedArray(W * Hh * 4);
    for (let y = 0; y < Hh; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const d = (H[i] - wide[i]) / (deep * 0.25); // > 0 on an edge that stands out, < 0 in a hollow
        const dark = 1 - hollow * sat(-d);
        const shine = worn * sat(d);
        const from = ((Hh - 1 - y) * W + x) * 4;
        for (let c = 0; c < 3; c++) map[i * 4 + c] = (col ? col[from + c] : 255 * (1 - 0.12 * worn)) * dark * (1 + 0.35 * shine);
        rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = 255 * sat(0.85 + 0.15 * (1 - dark) - 0.35 * shine);
        map[i * 4 + 3] = rough[i * 4 + 3] = 255;
        if (finish) H[i] += heightAt(finish, x / k / TILE, y / k / TILE);
      }
    }
    return {
      map: texture(map, W, Hh, { srgb: true, tiled, anisotropy }),
      normalMap: texture(normalBytes(H, W, Hh, 1 / k, tiled), W, Hh, { tiled, anisotropy }),
      roughnessMap: texture(rough, W, Hh, { tiled, anisotropy }),
    };
  });
}

// ---- hardware ----------------------------------------------------------------

/** A hexagon nut on a washer. */
const onWasher = () => [
  [turned([[0, 0], [1.3, 0, 0], [1.3, 0.14, 0.05], [0, 0.14]], { seg: 16, steps: 1 })],
  [plate(outline(Array.from({ length: 6 }, (_, i) => [Math.cos((i * TAU) / 6), Math.sin((i * TAU) / 6)])), 0.75, { round: 0.12, steps: 1 }), place([0, 0.12, 0])],
];
/**
 * The little things that hold a table together, one cm in radius, standing on height 0. Put them down with
 * view.fasten(kind, position, radius): all of a kind are drawn at once, so use as many as a real machine would. There are
 * over a hundred on a table and each is a few pixels wide, so they are cut no finer than that needs.
 */
export const HARDWARE = {
  screw: { // pan head, cross recess
    shape: () => seenFrom(turned([[0, 0], [1, 0, 0], [1, 0.22, 0.3], [0.5, 0.58, 0.5], [0, 0.6]], { seg: 16, steps: 2 })),
    relief: ['screw', { w: 2, deep: 0.5, soft: 0.05, level: 0.8, hollow: 0.95, finish: null, px: 48 }, (c) => {
      c.strokeStyle = '#000';
      c.lineWidth = 0.24;
      c.beginPath();
      c.moveTo(-0.52, 0); c.lineTo(0.52, 0); c.moveTo(0, -0.52); c.lineTo(0, 0.52);
      c.stroke();
    }],
  },
  acorn: { shape: () => merge([...onWasher(), [turned([[0, 0.8], [0.78, 0.8, 0], [0.74, 1.35, 0.7], [0, 1.72]], { seg: 12, steps: 3 })]]) },
  nut: { shape: () => merge([...onWasher(), [turned([[0, 0.8], [0.55, 0.8, 0], [0.55, 1.35, 0.12], [0, 1.35]], { seg: 10, steps: 1 })]]) },
  rivet: { shape: () => turned([[0, 0], [1, 0, 0], [0.92, 0.3, 0.35], [0, 0.46]], { seg: 12, steps: 2 }) },
};
