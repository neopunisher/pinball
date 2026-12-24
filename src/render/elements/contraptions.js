// Contraptions: mechanisms that hang in the air (what the game knows of them is in src/core/elements/contraptions.js). One is
// written down as nodes: stiff things that hang on each other, each with pieces, its shapes, and motions.
//
//   { "id": "clock", "x": 28, "y": 60, "z": 24, "scale": 1, "nodes": [
//       { "id": "wheel", "move": [{ "spin": 0.5 }], "parts": [{ "shape": "gear", "size": [3, 0.4], "teeth": 24, "color": "#dba544", "metalness": 1 }] },
//       { "id": "pinion", "at": [4.5, 0, 0], "move": [{ "mesh": "wheel" }], "parts": [{ "shape": "gear", "size": [1.5, 0.4], "teeth": 12 }] }],
//     "poses": { "open": { "sec": 0.8, "bounce": 0.6, "nodes": { "wheel": { "at": [0, 0, 5] } } } } }
//
// Everything is in cm, s and radians along the axes of the table: x to the right, y up the table, z up. The front of a node, with
// which it looks at something or swims ahead, is -y. rot: [x, y, z] turns it about y, then z, then x. PI / 2 about x stands a flat thing up.
//
// NODE   id, at, rot, scale     nodes: what hangs on it     only: [0, 4]   just on these copies of the one it hangs on
//        around: 8              as many copies in a circle about its axis z (phase: 0.5 begins half a place further)
//        links: 7, step, shrink     as many, each hanging on the one before: `step` from it, `shrink` times its size
//        chain: 30, path        as many, following each other round a closed path [[x, y, z], ...] like the bones of a fish.
//          speed 12, gap 2 (from one to the next), thick [1, 0.4] (from head to tail), wave [0.8, 12, 2.4] (cm to each side, links,
//          s), bank 1 (it leans into bends), reach 0 and neck 7 (how far, and with how many links, it bends to the ball)
//        cube: { size, rod, colors: [near, far], turns: [a, b, c] }   a cube of four dimensions. open: 1 unfolds it
//        flame: { r: 1, tall: 9, kind: "jet", color, embers }   a fire out of it along its axis z, as high as its `open` says: 0..1 (../flames.js)
//        much: 1                how much of its motions there is, a pose can change it. 0 stops wheels in the place they were built in
// MOVE   spin: rad/s     swing: rad, sec     bob: cm, sec     orbit: cm, sec     slide: [x, y, z], sec, rest (there and back)
//        tick: 15, sec (a wheel that jumps from tooth to tooth)     flip: rad, with: the ticking one (its anchor)
//        mesh: id (a gear driven by another, nth: by which of its gears)     with: id, ratio (turns when it turns)
//        aim: id, off, stretch (a rod whose axis z always points at that node; stretch: as long as it is drawn, so that it gets there)
//        look: "ball", "player", "flippers" or "none", most (rad), sec, snap (it jumps from spot to spot, like an eye), back (it turns its
//          back to it: +y). If the rules say { "part": id, "to": "ramp" }, it looks there instead
//        hold: [x, y, z]        this spot of it keeps to the ball that is carried ("carries", see there)
//        blink: rad, sec     shiver: rad, sec     swell: 0.05, sec     pulse: 0.3, sec (its lamps)
//        with any of them: axis "x", "y", "z" (the default) or [x, y, z], phase 0..1, lag: how much later each copy is, in turns
// PIECE  as in a toy (src/render/parts/toys.js): shape, size, at, rot, around, mirror, color, fade, finish, metalness, roughness,
//        opacity, emissive, glow. The shapes box, cyl, cone, turned, sphere, plate, rod, torus, spring and rock, and besides:
//        gear [r, thick], teeth, hole, spokes, rake     ring [r, wide, thick]     screw r
//        horn [r, ..., r] along points: a round bar, as thick as that from one end to the other; flat: 0.5
//        seg: how many sides something round has     round: 0   no rounded edges (cheap)     sharp: round edges, but not round corners
//        relief: [{ text }, { emblem }, { circle }, { disc }, { line: [[x, y], ...] }, { lines: n }, { ticks: n, from, to, big },
//          { rule: n, big, names }, { names: [...], r }, { dots: n, r }, { scales: cm }, { planet: "bands", colors, seed }]: engraved, or
//          "raised"; "ink" colours it, "at", "turn", "size" and "wide" place it. lay: "wrap" lays it once around the piece, "top" on it. A ring
//          has it on its faces four times round, and "rim" on its outside
// POSE   sec 0.9, bounce 0.4, wind 0.1 (how far it leans back first), stagger 0.04 (s from copy to copy), speed 1 and glow 1 (of
//        everything), nodes: { id: { at, rot, scale, open, much, path, speed, glow, tint, sec, bounce, wind, wait } }, form: of its swarm
//        "rest" is how it is built. One called "off" is taken when it is switched off.
// swarm: { n, size, wide, high, form, colors }   several hundred tiles: see swarm() in tools/machines/wonders.mjs
// light: { node, color, level 1, reach 45 }      one lamp that really lights what is around it (not on phones)
//
// A whole contraption is one geometry for each stuff it is made of. A texture says where every node is and how brightly its lamps burn.
import * as THREE from 'three';
import { MOVES } from '../../core/elements/contraptions.js';
import { outline, place, seenFrom, turned } from '../detail.js';
import { emblem, label, rays } from '../draw.js';
import { flame } from '../flames.js';
import { kept } from '../kept.js';
import { SHAPES as TOYS, knead, shades, tint } from '../parts/toys.js';
import { TILE } from '../pbr.js';
import { letter } from '../scoreboard.js';
import { printed } from './bowls.js';

const TAU = Math.PI * 2;
const { clamp, lerp, smoothstep: ease } = THREE.MathUtils;
const LEN = 9; // what a pose can set in a node: at, rot, scale, open, much
const xyz = ([x = 0, y = 0, z = 0] = []) => new THREE.Vector3(x, z, -y); // from the table's axes to three's
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// ---- shapes that toys do not need ----------------------------------------------------------------------------------------
/** How many sides something round needs: fewer than a toy, a mechanism has so many pieces. */
const sides = (r, p) => p?.seg || clamp(Math.round(6 + 12 * r ** 0.6), 6, 44);
const solid = (pos, nor, uv, idx) => {
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(idx);
  return g;
};
/** A block whose edges shade round, from 44 triangles. */
function brick(w, h, d, round = 0.08) {
  const half = [w / 2, h / 2, d / 2];
  const r = Math.min(round, ...half.map((v) => v * 0.95));
  const [pos, nor, uv, idx] = [[], [], [], []];
  for (let c = 0; c < 8; c++) { // every corner is there three times, once for each face it belongs to
    const s = [1, 2, 4].map((bit) => (c & bit ? 1 : -1));
    for (let a = 0; a < 3; a++) {
      const p = s.map((k, i) => k * (half[i] - (i === a ? 0 : r)));
      const [i, j] = [[2, 1], [0, 2], [0, 1]][a];
      pos.push(...p);
      nor.push(...s.map((k, n) => (n === a ? k : 0)));
      uv.push(p[i] / TILE, p[j] / TILE);
    }
  }
  const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const face = (...q) => {
    for (let i = 2; i < q.length; i++) {
      A.fromArray(pos, q[0] * 3); B.fromArray(pos, q[i - 1] * 3).sub(A); C.fromArray(pos, q[i] * 3).sub(A);
      const out = B.clone().cross(C).dot(A.multiplyScalar(3).add(B).add(C)) > 0;
      idx.push(q[0], ...(out ? [q[i - 1], q[i]] : [q[i], q[i - 1]]));
    }
  };
  for (let a = 0; a < 3; a++) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    for (const at of [0, 1 << a]) face(...[0, 1 << b, (1 << b) | (1 << c), 1 << c].map((k) => (at | k) * 3 + a));
    for (const at of [0, 1 << b, (1 << b) | (1 << c), 1 << c]) face(at * 3 + b, (at | (1 << a)) * 3 + b, (at | (1 << a)) * 3 + c, at * 3 + c);
  }
  for (let c = 0; c < 24; c += 3) face(c, c + 1, c + 2);
  return solid(pos, nor, uv, idx);
}
const lathe = (points, p) => {
  const r = Math.max(...points.map((q) => q[0]));
  const seg = Math.max(sides(r, p), 6 * (p.grooves?.n || 0));
  const g = turned(points, { round: p.round, steps: p.fine ? 2 : 1, seg, flutes: p.grooves ? { from: -99, to: 99, ...p.grooves } : null });
  g.userData.ring = seg + 1;
  return g;
};
/** A round bar along a curve, as thick as its radii say from one end to the other: horns, claws, stalks, cables. */
function horn(radii, { points, flat = 1, seg, relief, steps }) {
  let line = points.map(xyz);
  if (line.length > 2) line = new THREE.CatmullRomCurve3(line, false, 'centripetal').getPoints(steps || (line.length - 1) * 3);
  const last = line.length - 1;
  const thick = (t) => { const u = t * (radii.length - 1); const i = Math.min(radii.length - 2, Math.floor(u)); return radii.length > 1 ? lerp(radii[i], radii[i + 1], u - i) : radii[0]; };
  const n = seg || clamp(Math.round(5 + 11 * Math.max(...radii) ** 0.6), 5, 18);
  const rings = [];
  const side = new THREE.Vector3(1, 0, 0);
  let s = 0;
  line.forEach((p, i) => {
    const d = line[Math.min(last, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize();
    if (!i && Math.abs(d.x) > 0.9) side.set(0, 0, 1);
    side.addScaledVector(d, -side.dot(d)).normalize();
    if (i) s += p.distanceTo(line[i - 1]);
    rings.push({ p, d, side: side.clone(), s, r: thick(i / last), lean: 0 });
  });
  rings.forEach((e, i) => { const [a, b] = [rings[Math.max(0, i - 1)], rings[Math.min(last, i + 1)]]; e.lean = Math.atan2(a.r - b.r, b.s - a.s || 1); });
  for (const [e, out, add] of [[rings[0], -1, 'unshift'], [rings[last], 1, 'push']]) { // both ends are round
    for (const [r, far, lean] of [[0.72, 0.45, 0.9], [0, 0.62, 1.57]]) rings[add]({ ...e, p: e.p.clone().addScaledVector(e.d, out * far * e.r), s: e.s + out * far * e.r, r: e.r * r, lean: out * lean });
  }
  const [pos, nor, uv, idx] = [[], [], [], []];
  const up = new THREE.Vector3();
  rings.forEach((e, j) => {
    up.crossVectors(e.d, e.side);
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * TAU;
      const [c, q] = [Math.cos(a), Math.sin(a)];
      _v.copy(e.p).addScaledVector(e.side, c * e.r).addScaledVector(up, q * e.r * flat);
      pos.push(_v.x, _v.y, _v.z);
      _v.set(0, 0, 0).addScaledVector(e.side, c * flat).addScaledVector(up, q).normalize().multiplyScalar(Math.cos(e.lean)).addScaledVector(e.d, Math.sin(e.lean));
      nor.push(_v.x, _v.y, _v.z);
      if (relief) uv.push(k / n, clamp(e.s / s, 0, 1)); else uv.push(e.s / TILE, (a * e.r) / TILE);
      if (j && k) { const [A, B] = [(j - 1) * (n + 1) + k, j * (n + 1) + k]; idx.push(A - 1, A, B, A - 1, B, B - 1); }
    }
  });
  return solid(pos, nor, uv, idx);
}
/** A sheet cut to shape, its edges bevelled, from height 0 to `thick`: the first loop is its outline, the others are holes in it. under: below as well. */
function slab(loops, thick, bevel, under = true) {
  const [pos, nor, uv, idx] = [[], [], [], []];
  const put = (x, y, z, nx, ny, nz, u = x, v = y) => { pos.push(x, z, -y); nor.push(nx, nz, -ny); uv.push(u / TILE, v / TILE); return pos.length / 3 - 1; };
  const cut = loops.map((loop, l) => {
    const area = loop.reduce((sum, [x, y], i) => { const [u, v] = loop[(i + 1) % loop.length]; return sum + x * v - u * y; }, 0);
    const pts = area > 0 === !l ? loop : [...loop].reverse(); // the sheet lies to the left of the way round
    const n = pts.length;
    const out = pts.map(([x, y], i) => { const [u, v] = pts[(i + 1) % n]; const far = Math.hypot(u - x, v - y) || 1; return [(v - y) / far, (x - u) / far]; });
    const to = out.map((b, i) => { const a = out[(i + n - 1) % n]; const k = 1 / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) * k, (a[1] + b[1]) * k]; }); // where a corner goes for each cm of bevel
    return { pts, out, to };
  });
  // an edge gets shorter towards the bevel, and must not turn round: at the tip of a fine tooth, in a tight bend
  for (const { pts, out, to } of cut) {
    pts.forEach(([x, y], i) => {
      const j = (i + 1) % pts.length;
      const less = (to[j][1] - to[i][1]) * out[i][0] - (to[j][0] - to[i][0]) * out[i][1];
      if (less > 0) bevel = Math.min(bevel, (0.8 * Math.hypot(pts[j][0] - x, pts[j][1] - y)) / less);
    });
  }
  const caps = [thick, 0].map((z) => ({ z, up: z ? 1 : -1, bevel: z || under ? bevel : 0, at: [], cut: [] }));
  cut.forEach(({ pts, out, to }, l) => {
    const n = pts.length;
    for (const c of caps) {
      const line = pts.map(([x, y], i) => [x - to[i][0] * c.bevel, y - to[i][1] * c.bevel]);
      c.cut.push(line.map(([x, y]) => new THREE.Vector2(x, y)));
      c.at.push(line.map(([x, y]) => put(x, y, c.z, 0, 0, c.up)));
    }
    let s = 0;
    pts.forEach((p, i) => {
      const j = (i + 1) % n;
      const q = pts[j];
      const soft = (a, b) => { const v = [a[0] + b[0], a[1] + b[1]]; const f = Math.hypot(...v); return f > 1.6 ? [v[0] / f, v[1] / f] : null; }; // a bend looks round, a corner does not
      const [a, b] = [soft(out[i], out[(i + n - 1) % n]) || out[i], soft(out[i], out[j]) || out[i]];
      const e = s + Math.hypot(q[0] - p[0], q[1] - p[1]);
      const wall = [thick - bevel, caps[1].bevel].map((z) => [put(...p, z, ...a, 0, s, z), put(...q, z, ...b, 0, e, z)]);
      s = e;
      idx.push(wall[0][0], wall[1][0], wall[1][1], wall[0][0], wall[1][1], wall[0][1]);
      const [top, foot] = caps.map((c) => c.at[l]);
      idx.push(top[i], wall[0][0], wall[0][1], top[i], wall[0][1], top[j]);
      if (under) idx.push(foot[i], wall[1][1], wall[1][0], foot[i], foot[j], wall[1][1]);
    });
  });
  for (const c of caps) {
    const at = c.at.flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c.cut[0], c.cut.slice(1))) idx.push(at[i], ...(c.up > 0 ? [at[j], at[k]] : [at[k], at[j]]));
  }
  return solid(pos, nor, uv, idx);
}
/** A wheel with teeth, lying flat. Two that mesh have teeth of the same size (r / teeth) and stand as far apart as their radii add up to. */
function gear([r, thick = 0.4], { teeth = 16, hole = 0.25, spokes = 0, rake = 0, round = 0.03 }) {
  const m = (2 * r) / teeth;
  const [tip, root] = [r + 0.9 * m, r - 1.1 * m];
  const polar = (q, a) => [q * Math.cos(a), q * Math.sin(a)];
  const loops = [Array.from({ length: teeth }, (_, i) => [[-0.32, root], [rake - 0.13, tip], [rake + 0.13, tip], [0.32, root]].map(([at, q]) => polar(q, ((i + at) * TAU) / teeth))).flat()];
  const round_ = hole > 1 ? 28 : 8;
  if (hole) loops.push(Array.from({ length: round_ }, (_, i) => polar(hole, (i * TAU) / round_)));
  const [from, to] = [hole + Math.max(0.2, r * 0.14), root - Math.max(0.12, r * 0.09)];
  for (let i = 0; i < spokes && to > from + 0.2; i++) {
    const at = (q, side) => polar(q, ((i + 0.5) * TAU) / spokes + side * (Math.PI / spokes - (0.1 + r * 0.03) / q));
    loops.push([at(to, -1), at(to, -0.33), at(to, 0.33), at(to, 1), at(from, 1), at(from, -1)]);
  }
  return slab(loops, thick, Math.min(round, thick * 0.3), false).translate(0, -thick / 2, 0);
}
/** Its head stands on height 0: a six-sided hole in a bevelled cap. */
const bolt = ([r = 0.16]) => turned([[1, 0], [1, 0.42], [0.84, 0.62], [0.5, 0.62], [0.44, 0.26], [0, 0.26]].map(([x, y]) => [x * r, y * r]), { round: 0, seg: 8 });
/** A hoop lying flat, r in radius, `wide` across, `thick` high. What is drawn on it goes round four times: on its face, and on its rim. */
function ring([r, wide = 0.8, thick = 0.4], { round = 0.06, seg = 56, relief, rim }, sheet) {
  const [a, b, h] = [r - wide, r, thick / 2];
  const c = Math.min(round, wide * 0.4, h * 0.8);
  const edge = [[a + c, -h, 0, -1], [b - c, -h, 0, -1], [b, c - h, 1, 0], [b, h - c, 1, 0], [b - c, h, 0, 1], [a + c, h, 0, 1], [a, h - c, -1, 0], [a, c - h, -1, 0]];
  const skin = (faces, strips) => {
    const [pos, nor, uv, idx] = [[], [], [], []];
    const n = Math.ceil(seg / strips);
    for (const f of faces) {
      const front = f === 2 || f === 4;
      for (let q = 0; q < strips; q++) {
        for (let i = 0; i <= n; i++) {
          const t = ((q + i / n) / strips) * TAU;
          for (const [k, e] of [edge[f], edge[(f + 1) % 8]].entries()) {
            pos.push(e[0] * Math.cos(t), e[1], -e[0] * Math.sin(t));
            nor.push(e[2] * Math.cos(t), e[3], -e[2] * Math.sin(t));
            if (strips > 1) uv.push(front ? i / n : 1 - i / n, front ? k : 1 - k); else uv.push((t * r) / TILE, (k * wide) / TILE);
            if (i && k) { const B = pos.length / 3 - 2; idx.push(B - 2, B, B + 1, B - 2, B + 1, B - 1); }
          }
        }
      }
    }
    return solid(pos, nor, uv, idx);
  };
  const out = [{ g: skin([1, 3, 5, 6, 7, ...(relief ? [] : [0, 4]), ...(rim ? [] : [2])], 1) }];
  if (relief) out.push({ g: skin([0, 4], 4), slot: sheet.slot(relief, (TAU * (r - wide / 2)) / 4, wide - 2 * c) });
  if (rim) out.push({ g: skin([2], 4), slot: sheet.slot(rim, (TAU * r) / 4, thick - 2 * c) });
  return out;
}
const SHAPES = {
  __proto__: null, // so that only these answer to a name
  ...TOYS,
  box: ([w, d = w, h = w], p) => brick(w, h, d, p.round),
  cyl: ([r, top = r, h = 1], p) => lathe([[0, -h / 2], [r, -h / 2], [top, h / 2], [0, h / 2]], p),
  cone: ([r, h = 1], p) => lathe([[0, -h / 2], [r, -h / 2], [r * 0.08, h / 2], [0, h / 2]], p),
  turned: ([x, y = x, z = 1], p) => lathe(p.outline, p).scale(x, z, y),
  sphere: ([x, y = x, z = x], p) => {
    const n = sides(Math.max(x, y, z), p);
    const g = new THREE.SphereGeometry(1, n, Math.round(n / 2));
    if (p.lay !== 'wrap') { const { uv } = g.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * TAU * x) / TILE, (uv.getY(i) * Math.PI * x) / TILE); }
    return g.scale(x, z, y);
  },
  plate: ([thick = 0.2], { points, round = 0.08, fine, sharp }) => {
    const line = (round && !sharp ? outline(points, round).getPoints(fine ? 4 : 2) : points.map(([x, y]) => ({ x, y }))).map(({ x, y }) => [x, y]);
    return slab([line.filter(([x, y], i) => { const [u, v] = line[(i + 1) % line.length]; return Math.hypot(x - u, y - v) > 1e-3; })], thick, Math.min(round, thick * 0.35));
  },
  gear, horn,
  screw: bolt,
};

// ---- what is engraved and painted on them ----------------------------------------------------------------------------------
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** The surface of a world, drawn as a map: x once around it, y from pole to pole. `ink`: its colours, else its heights. */
function planet(c, { planet: kind, colors = ['#888', '#ccc', '#fff'], seed = 7 }, w, h, ink) {
  const rnd = random(seed * 7919);
  const [a, b, d] = colors;
  const pick = (color, grey) => (ink ? color : `rgb(${grey},${grey},${grey})`);
  const spot = (x, y, r, fill, flat = 1) => { // it goes on where the map begins again, and is wider near a pole
    c.fillStyle = fill;
    for (const k of [-w, 0, w]) { c.beginPath(); c.ellipse(x + k, y, Math.min(w, r / Math.max(0.2, Math.cos((y / h) * Math.PI))), r * flat, 0, 0, TAU); c.fill(); }
  };
  const [X, Y] = [() => (rnd() - 0.5) * w, () => (rnd() - 0.5) * h * 0.92];
  c.fillStyle = pick(a, 128);
  c.fillRect(-w / 2, -h / 2, w, h);
  if (kind === 'bands') {
    for (let y = -h / 2; y < h / 2;) {
      const high = (0.03 + 0.09 * rnd()) * h;
      const [tone, phase, n] = [[a, b, d][Math.floor(rnd() * 3)], rnd() * 6, 2 + Math.floor(rnd() * 4)];
      c.fillStyle = pick(tone, Math.round(110 + 40 * rnd()));
      c.beginPath();
      c.moveTo(-w / 2, h / 2);
      for (let i = 0; i <= 48; i++) c.lineTo((i / 48 - 0.5) * w, y + 0.012 * h * Math.sin((i / 48) * TAU * n + phase));
      c.lineTo(w / 2, h / 2);
      c.fill();
      y += high;
    }
    for (const [r, tone] of [[0.12, d], [0.085, b], [0.05, a]]) spot(-0.1 * w, 0.14 * h, r * h, pick(tone, 150), 0.6);
  } else if (kind === 'craters') {
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [X(), Y(), (0.012 + 0.1 * rnd() ** 4) * h];
      spot(x, y, r * 1.25, pick(b, 190));
      spot(x, y, r, pick(d, 50));
      spot(x + r * 0.2, y + r * 0.2, r * 0.7, pick(a, 90));
    }
  } else if (kind === 'seas') {
    for (let i = 0; i < 9; i++) { const [x, y] = [X(), Y() * 0.75]; for (let k = 0; k < 16; k++) spot(x + (rnd() - 0.5) * h * 0.4, y + (rnd() - 0.5) * h * 0.3, (0.02 + 0.07 * rnd()) * h, pick(b, 190)); }
    for (const s of [-1, 1]) for (let i = 0; i < 40; i++) spot(X(), s * h * (0.5 - 0.09 * rnd()), 0.05 * h, pick(d, 215), 0.6);
  } else for (let i = 0; i < 420; i++) spot(X(), Y(), (0.012 + 0.03 * rnd()) * h, pick(rnd() < 0.5 ? b : d, rnd() < 0.5 ? 90 : 170)); // a star boils
}
/** One mark each: c draws in cm, the origin in the middle of the piece, y down. */
const MARKS = {
  // the piece's own colour, from its top to its foot
  base: (c, { base }, w, h) => {
    const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
    base.forEach((tone, i) => g.addColorStop(i, tone));
    c.fillStyle = g;
    c.fillRect(-w, -h, 2 * w, 2 * h);
  },
  text: (c, m) => label(c, m.text, 0, 0, m.size ?? 0.5, { arc: m.arc || 0, fit: m.fit }),
  emblem: (c, m) => emblem(c, m.emblem, 0, 0, m.size ?? 0.5),
  circle: (c, m) => { c.beginPath(); c.arc(0, 0, m.circle, 0, TAU); c.stroke(); },
  disc: (c, m) => { c.beginPath(); c.arc(0, 0, m.disc, 0, TAU); c.fill(); },
  line: (c, m) => { c.beginPath(); m.line.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, -y)); if (m.closed) c.closePath(); c.stroke(); if (m.fill) c.fill(); },
  // `lines` of them, that run along it
  lines: (c, m, w, h) => { for (let i = 1; i <= m.lines; i++) c.fillRect(-w / 2, (i / (m.lines + 1) - 0.5) * h - (m.wide ?? 0.05) / 2, w, m.wide ?? 0.05); },
  // the marks of a dial: `ticks` of them between two radii, every `big`th one longer
  ticks: (c, m) => { const { from = 0.8, to = 1, big, wide = 0.05 } = m; rays(c, m.ticks, from, to, wide, Math.PI); if (big) rays(c, m.ticks / big, from - (to - from) * 0.8, to, wide * 1.5, Math.PI); },
  // the marks of a ruler, from the lower edge up; `names` stand over every `big`th
  rule: (c, m, w, h) => {
    const { big = 5, wide = 0.035, names, size = h * 0.42 } = m;
    for (let i = 0; i <= m.rule; i++) {
      const x = (i / m.rule - 0.5) * w;
      const high = h * (i % big ? 0.24 : 0.46);
      c.fillRect(x - wide / 2, h / 2 - high, wide, high);
      if (names && i % big === 0) label(c, names[(i / big) % names.length], x, -h * 0.2, size);
    }
  },
  // words round a circle, r from the middle
  names: (c, m) => m.names.forEach((text, i) => { c.save(); c.rotate((i * TAU) / m.names.length); label(c, text, 0, -m.r, m.size ?? 0.5); c.restore(); }),
  // rows of scales that lie on each other like tiles, `scales` cm wide
  scales: (c, m, w, h, ink) => {
    const n = Math.max(3, Math.round(w / m.scales));
    const [s, rows] = [w / n, Math.ceil(h / (m.scales * 0.62)) + 1];
    for (let j = rows; j >= 0; j--) for (let i = -1; i <= n; i++) {
      const [x, y] = [(i + (j % 2) / 2) * s - w / 2 + s / 2, h / 2 - j * s * 0.62];
      c.beginPath();
      if (ink) c.arc(x, y, s * 0.56, Math.PI - 0.11, TAU - 0.47); else c.arc(x, y, s * 0.56, 0, TAU); // only what the next ones leave to be seen
      if (!ink) { const g = c.createLinearGradient(0, y + s * 0.56, 0, y - s * 0.4); g.addColorStop(0, '#fff'); g.addColorStop(1, '#444'); c.fillStyle = g; c.fill(); }
      c.strokeStyle = ink ? m.ink : '#000';
      c.lineWidth = s * 0.07;
      c.stroke();
    }
  },
  dots: (c, m) => { for (let i = 0; i < m.dots; i++) { const a = (i * TAU) / m.dots; c.beginPath(); c.arc(m.r * Math.sin(a), -m.r * Math.cos(a), m.size ?? 0.06, 0, TAU); c.fill(); } },
  planet,
};
const GAP = 0.1; // cm from one drawing to the next
/** All drawings of one contraption, side by side on one picture, so that everything engraved is drawn in one go. */
class Sheet {
  constructor() {
    this.slots = new Map();
  }
  /** Room for a drawing w by h cm, whose middle is at x, y of the piece. */
  slot(marks, w, h, x = 0, y = 0) {
    const [W, H] = [w, h].map((v) => Math.max(0.05, Math.round(v * 100) / 100));
    const key = JSON.stringify([marks, W, H, x.toFixed(2), y.toFixed(2)]);
    if (!this.slots.has(key)) this.slots.set(key, { marks: [].concat(marks), w: W, h: H, x, y, left: 0, top: 0 });
    return this.slots.get(key);
  }
  pack() {
    const all = [...this.slots.values()].sort((a, b) => b.h - a.h);
    this.w = Math.max(Math.sqrt(all.reduce((n, s) => n + (s.w + GAP) * (s.h + GAP), 0)) * 1.1, ...all.map((s) => s.w + 2 * GAP));
    let [x, y, row] = [GAP, GAP, 0];
    for (const s of all) {
      if (x + s.w + GAP > this.w + 1e-6) { x = GAP; y += row + GAP; row = 0; }
      Object.assign(s, { left: x, top: y });
      x += s.w + GAP;
      row = Math.max(row, s.h);
    }
    this.h = y + row + GAP;
  }
  material(view, look) {
    const draw = (ink) => (c) => {
      for (const s of this.slots.values()) {
        c.save();
        c.translate(s.left + s.w / 2 - this.w / 2, s.top + s.h / 2 - this.h / 2);
        c.beginPath();
        c.rect(-s.w / 2 - GAP / 2, -s.h / 2 - GAP / 2, s.w + GAP, s.h + GAP);
        c.clip();
        for (const m of s.marks) {
          const tone = ink ? m.ink : m.raised ? '#fff' : '#000';
          if (m.base ? !ink : !tone && !m.planet) continue;
          const kind = Object.keys(MARKS).find((k) => m[k] !== undefined);
          c.save();
          if (!m.base && !m.planet) c.translate((m.at?.[0] || 0) - s.x, s.y - (m.at?.[1] || 0));
          if (m.turn) c.rotate(-m.turn);
          c.fillStyle = c.strokeStyle = tone;
          c.lineWidth = m.wide ?? 0.05;
          MARKS[kind]?.(c, m, s.w, s.h, ink);
          c.restore();
        }
        c.restore();
      }
    };
    const key = `contraption:${JSON.stringify([...this.slots.keys()])}`;
    return printed(view, look, key, { w: this.w, h: this.h, px: Math.min(64, 1024 / Math.max(this.w, this.h)), deep: 0.09, soft: 0.02, hollow: 0.85, worn: 0.35 }, draw(true), draw(false), { vertexColors: true });
  }
}
/** Lay the drawing of piece p over its shape: UVs 0..1 across it. */
function lay(g, p, sheet) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const [wide, high] = [max.x - min.x, max.y - min.y];
  if (p.lay === 'wrap') { // once around it; its middle is at the front
    const n = g.userData.ring;
    const { uv, position } = g.attributes;
    if (n) for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - (i % n) / (n - 1), (position.getY(i) - min.y) / high);
    return sheet.slot(p.relief, Math.PI * wide, p.shape === 'sphere' ? (Math.PI * high) / 2 : p.shape === 'horn' ? Math.hypot(wide, high, max.z - min.z) : high);
  }
  const flat = p.lay ? p.lay === 'top' : p.shape === 'plate';
  seenFrom(g, flat ? 'top' : 'front');
  const deep = max.z - min.z;
  return sheet.slot(p.relief, wide, flat ? deep : high, (min.x + max.x) / 2, flat ? -(min.z + max.z) / 2 : (min.y + max.y) / 2);
}
function forms(p, sheet) {
  const size = [].concat(p.size ?? 1);
  if (p.shape === 'ring') return ring(size, p, sheet);
  let g = (SHAPES[p.shape] || SHAPES.sphere)(size, p);
  if (p.wave || p.rough || p.deep) g = knead(g, p);
  return [{ g, slot: p.relief && lay(g, p, sheet) }];
}

// ---- what it does ------------------------------------------------------------------------------------------------------------
/** Weights on springs, w radians a second quick, z: 1 = without swinging over. Exact for steps of any length. true while they move. */
function settle(now, vel, goal, w, z, dt) {
  const d = w * Math.sqrt(Math.max(1e-6, 1 - z * z));
  const e = Math.exp(-z * w * dt);
  const c = Math.cos(d * dt) * e;
  const s = (Math.sin(d * dt) * e) / d;
  let moves = false;
  for (let i = 0; i < now.length; i++) {
    const x = now[i] - goal[i];
    const v = vel[i];
    if (Math.abs(x) + Math.abs(v) < 1e-6) { now[i] = goal[i]; vel[i] = 0; continue; }
    now[i] = goal[i] + x * c + (v + z * w * x) * s;
    vel[i] = v * c - (z * w * v + w * w * x) * s;
    moves = true;
  }
  return moves;
}
const turn = (n, axis, a) => { n.q.multiply(_q.setFromAxisAngle(axis, a)); n.angle += a; };
const beat = (n, m) => Math.sin((TAU * n.t) / m.sec + m.lag);
/** The way from 0 to 1 of a wheel that is let go for one tooth: it falls against the next one and rings. */
const snap = (t) => 1 - Math.exp(-26 * t) * (Math.cos(70 * t) + 0.37 * Math.sin(70 * t));
const [NONE, _h, _p] = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
const base = (n) => { // where it is, before it turns to look at something
  _m.compose(n.p, n.q, _s.setScalar(n.s));
  if (n.frame) _m.premultiply(n.frame);
  return n.up ? _m.premultiply(n.up.m) : _m;
};
const DO = {
  spin(n, m) {
    m.a += m.by * n.dt * Math.min(1, n.much);
    const whole = Math.round(m.a / TAU) * TAU;
    if (n.much < 0.002) m.a = whole;
    turn(n, m.axis, lerp(whole, m.a, Math.min(1, n.much)) + m.lag); // told to stop, it stops as it was built
  },
  swing(n, m) { turn(n, m.axis, m.by * n.much * beat(n, m)); },
  bob(n, m) { n.p.addScaledVector(m.axis, m.by * n.much * (beat(n, m) + 0.3 * Math.sin((1.73 * TAU * n.t) / m.sec + 2 * m.lag))); },
  orbit(n, m) { const a = (TAU * n.t) / m.sec + m.lag; n.p.addScaledVector(m.u, m.by * n.much * Math.cos(a)).addScaledVector(m.v, m.by * n.much * Math.sin(a)); },
  slide(n, m) { // there, a rest, and back
    const u = Math.abs((((n.t / m.sec + m.lag / TAU) % 1) + 1) % 1 * 2 - 1);
    n.p.addScaledVector(m.way, n.much * ease(u, m.rest / 2, 1 - m.rest / 2));
  },
  tick(n, m) {
    const t = Math.max(0, n.t + (m.lag / TAU) * m.sec);
    m.n = Math.floor(t / m.sec);
    m.k = snap(t - m.n * m.sec);
    turn(n, m.axis, (TAU / m.by) * (m.n + m.k));
  },
  flip(n, m) { const t = m.from.beats; if (t) turn(n, m.axis, m.by * (t.n % 2 ? 1 : -1) * (2 * t.k - 1)); },
  mesh(n, m) { turn(n, UP, m.off - m.from.angle * m.ratio); },
  with(n, m) { turn(n, m.axis, m.from.angle * m.ratio); },
  aim(n, m) { // its long axis points at a spot on another node, and it can stretch to reach it
    _v.copy(m.off).applyMatrix4(m.from.m).applyMatrix4(base(n).invert());
    const far = _v.length();
    n.q.multiply(_q.setFromUnitVectors(UP, _v.divideScalar(far || 1)));
    if (m.stretch) n.long = far / m.stretch;
  },
  look(n, m, rig, dt) {
    const to = rig.eyes.to || rig.eyes[m.by];
    if (to && rig.on) {
      _v.copy(to).applyMatrix4(base(n).invert());
      if (m.back) _v.negate();
      const yaw = Math.atan2(_v.x, _v.z);
      const side = Math.abs(yaw) > 2.6 ? Math.sign(m.goal[0]) * Math.abs(yaw) : yaw; // right behind it: it does not swing round for nothing
      m.wait -= dt;
      if (!m.snap || m.wait < 0) {
        m.goal[0] = clamp(side, -m.most, m.most);
        m.goal[1] = clamp(Math.atan2(-_v.y, Math.hypot(_v.x, _v.z)), -m.most, m.most);
        m.wait = 0.12 + 0.4 * Math.random(); // eyes jump from place to place
      }
    } else { m.goal[0] = m.by === 'none' ? 0 : 0.4 * m.most * Math.sin(0.5 * n.t + n.k); m.goal[1] = 0; }
    settle(m.now, m.vel, m.goal, m.snap ? 45 : 6 / m.sec, 0.72, dt);
    n.q.multiply(_q.setFromEuler(_e.set(m.now[1], m.now[0], 0, 'YXZ')));
    _e.order = 'XYZ';
  },
  hold(n, m, rig, dt) { // it keeps to the ball that is carried, and is there before it comes
    const { held, pace, gate, near } = rig.eyes;
    const { now, vel, goal } = m;
    if (held) {
      const H = held.toArray(_h);
      const V = pace.toArray(_p);
      if (!m.had) { m.had = true; for (let i = 0; i < 3; i++) { m.off[i] = now[i] - H[i]; m.offV[i] = vel[i] - V[i]; } }
      settle(m.off, m.offV, NONE, 16, 1, dt); // it catches up with it, and is as fast as it by then
      for (let i = 0; i < 3; i++) { now[i] = H[i] + m.off[i]; vel[i] = V[i] + m.offV[i]; }
      goal[3] = m.turn * Math.atan2(pace.x, pace.z || 0.01);
      goal[4] = clamp(-pace.y * 0.006, -0.5, 0.5);
    } else {
      if (m.had) { m.had = false; for (let i = 0; i < 3; i++) vel[i] *= 0.45; }
      _v.copy(n.p);
      if (gate) _v.lerp(gate, near);
      goal[0] = _v.x; goal[1] = _v.y; goal[2] = _v.z;
      goal[3] = goal[4] = 0;
      settle(m.now3, m.vel3, m.goal3, 5, 0.62, dt);
    }
    if (Math.abs(goal[3] - now[3]) > Math.PI) now[3] += Math.sign(goal[3] - now[3]) * TAU; // the short way round
    settle(m.turns, m.turnV, m.turnTo, 9, 0.7, dt);
    n.q.premultiply(_q.setFromEuler(_e.set(now[4], now[3], 0)));
    n.p.set(now[0], now[1], now[2]).sub(_w.copy(m.at).multiplyScalar(n.s).applyQuaternion(n.q));
  },
  blink(n, m) {
    if (n.t > m.next) { m.a = n.t; m.next = n.t + m.sec * (Math.random() < 0.2 ? 0.12 : 0.5 + Math.random()); }
    const x = n.t - m.a;
    turn(n, m.axis, m.by * (x < 0.08 ? ease(x, 0, 0.08) : 1 - ease(x, 0.12, 0.28)));
  },
  pulse(n, m) { n.shine *= 1 + m.by * beat(n, m); },
  shiver(n, m) {
    const t = n.t / m.sec + m.lag;
    turn(n, m.axis, m.by * n.much * (Math.sin(TAU * t) * 0.6 + Math.sin(TAU * 2.37 * t + 1) * 0.4) * (0.6 + 0.4 * Math.sin(0.7 * t)));
  },
  swell(n, m) { n.s *= 1 + m.by * n.much * beat(n, m); },
};

const TIED = new Set(['mesh', 'with', 'aim', 'flip']); // these follow another node
/** The motions of one node, ready to run. */
function motions(n) {
  return (n.def.move || []).map((o) => {
    const kind = MOVES.find((k) => o[k] !== undefined);
    const own = { kind, by: o[kind], run: DO[kind], axis: xyz(AXES[o.axis || 'z'] || o.axis).normalize(), sec: o.sec ?? 3, lag: TAU * ((o.phase ?? 0) + n.k * (o.lag ?? 0)), a: 0 };
    const m = TIED.has(kind) || kind === 'look' ? { ...o, ...own } : own; // the many simple ones are all built alike: that makes them quick
    if (kind === 'orbit') { m.u = new THREE.Vector3(1, 0, 0); if (Math.abs(m.axis.x) > 0.9) m.u.set(0, 0, -1); m.u.addScaledVector(m.axis, -m.u.dot(m.axis)).normalize(); m.v = m.axis.clone().cross(m.u); }
    if (kind === 'slide') Object.assign(m, { way: xyz(o.slide), rest: o.rest ?? 0.2 });
    if (kind === 'aim') m.off = xyz(o.off);
    if (kind === 'blink') m.next = 1 + n.k;
    if (kind === 'look') Object.assign(m, { most: o.most ?? 0.8, sec: o.sec ?? 0.8, wait: 0, now: new Float64Array(2), vel: new Float64Array(2), goal: new Float64Array(2) });
    if (kind === 'hold') {
      Object.assign(m, { at: xyz([].concat(o.hold)), turn: o.turn ?? 0.6, off: new Float64Array(3), offV: new Float64Array(3), had: false });
      for (const k of ['now', 'vel', 'goal']) m[k] = new Float64Array(5);
      Object.assign(m, { now3: m.now.subarray(0, 3), vel3: m.vel.subarray(0, 3), goal3: m.goal.subarray(0, 3), turns: m.now.subarray(3), turnV: m.vel.subarray(3), turnTo: m.goal.subarray(3) });
      m.now3.set(n.p0.toArray());
    }
    return m;
  });
}
const teethOf = (def, nth = 0) => (def.parts?.filter((p) => p.shape === 'gear')[nth]?.teeth ?? 16);

/** Something stiff that moves as one, copy k of its kind. */
class Node {
  constructor(def, k, many, up, rig) {
    const next = k && def.links;
    Object.assign(this, { def, k, up, i: rig.nodes.length, id: def.id, angle: 0, t: 0, dt: 0, rate: 1, rateTo: 1, pace: 1, shine: 1, long: 1, open: 0, much: def.much ?? 1, moves: [], beats: null, chain: null, r: 0 });
    Object.assign(this, { way: null, now: null, vel: null, goal: null, to: null, due: 0, w: 5, z: 0.6, wind: 0, ready: false }); // for one that has poses: see Rig.ways() and take()
    this.m = new THREE.Matrix4(); // where it is in the rig
    this.p0 = xyz(next ? def.step ?? def.at : def.at);
    this.q0 = spun(def.rot || [], new THREE.Quaternion());
    this.s0 = (def.scale ?? 1) * (next ? def.shrink ?? 1 : 1);
    this.frame = def.around ? new THREE.Matrix4().makeRotationY(((k + (def.phase ?? 0)) * TAU) / many) : def.chain ? new THREE.Matrix4() : null;
    this.p = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.s = 1;
    this.light = Float64Array.of(1, 1, 1); // its lamps now, what they are told to be, and with those of the node it hangs on
    this.lightTo = Float64Array.of(1, 1, 1);
    this.lamp = Float64Array.of(1, 1, 1);
  }
}
const spun = ([x = 0, y = 0, z = 0], q) => q.setFromEuler(_e.set(x, z, -y));

/** Links that follow each other round a closed curve like the bones of a fish. */
const FINE = 12; // places worked out between two points of the curve
class Chain {
  constructor(def, links) {
    const n = links.length;
    const flat = (path) => Float64Array.from(path.flatMap(([x, y, z = 0]) => [x, z, -y]));
    const { thick = [1], gap = 2 } = def;
    const [by, every, sec] = def.wave || [0.8, 12, 2.4];
    Object.assign(this, { def, links, n, by, every, sec, s: 0, t: 0, length: 1 });
    this.goal = flat(def.path);
    this.now = this.goal.slice();
    this.vel = new Float64Array(this.now.length);
    this.flat = flat;
    this.N = (this.now.length / 3) * FINE;
    this.table = new Float64Array((this.N + 1) * 4); // x, y, z, and how far along
    this.size = links.map((_, k) => { const u = (k / Math.max(1, n - 1)) * (thick.length - 1); const i = Math.min(thick.length - 2, Math.floor(u)); return thick.length > 1 ? lerp(thick[i], thick[i + 1], u - i) : thick[0]; });
    this.back = [0];
    for (let k = 1; k < n; k++) this.back.push(this.back[k - 1] + (gap * (this.size[k - 1] + this.size[k])) / 2);
    this.at = links.map(() => new THREE.Vector3());
    this.up = new THREE.Vector3(0, 1, 0);
    this.rear = { now: new Float64Array(3), vel: new Float64Array(3), goal: new Float64Array(3) };
    this.measure();
  }
  measure() {
    const { now, table, N } = this;
    const c = now.length / 3;
    let far = 0;
    for (let i = 0; i <= N; i++) {
      const j = Math.floor(i / FINE);
      const f = i / FINE - j;
      const f2 = f * f;
      const f3 = f2 * f;
      const w0 = (2 * f2 - f3 - f) / 2;
      const w1 = (3 * f3 - 5 * f2 + 2) / 2;
      const w2 = (4 * f2 - 3 * f3 + f) / 2;
      const w3 = (f3 - f2) / 2;
      const a = ((j + c - 1) % c) * 3;
      const b = (j % c) * 3;
      const d = ((j + 1) % c) * 3;
      const e = ((j + 2) % c) * 3;
      for (let k = 0; k < 3; k++) table[i * 4 + k] = w0 * now[a + k] + w1 * now[b + k] + w2 * now[d + k] + w3 * now[e + k];
      if (i) far += Math.hypot(table[i * 4] - table[i * 4 - 4], table[i * 4 + 1] - table[i * 4 - 3], table[i * 4 + 2] - table[i * 4 - 2]);
      table[i * 4 + 3] = far;
    }
    this.length = far;
  }
  /** The place s cm along the curve. */
  place(s, out) {
    const { table, N, length } = this;
    s -= Math.floor(s / length) * length;
    let lo = 0;
    let hi = N - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (table[mid * 4 + 3] <= s) lo = mid; else hi = mid - 1; }
    const i = lo * 4;
    const u = (s - table[i + 3]) / (table[i + 7] - table[i + 3] || 1);
    return out.set(lerp(table[i], table[i + 4], u), lerp(table[i + 1], table[i + 5], u), lerp(table[i + 2], table[i + 6], u));
  }
  step(rig, dt) {
    const { def, links, n, at, size, rear, by, every, sec } = this;
    const head = links[0];
    const pace = rig.rate * head.rate;
    if (settle(this.now, this.vel, this.goal, rig.quick, 0.9, dt)) this.measure();
    this.s = (this.s + ((def.speed ?? 12) * dt * pace) / this.length) % 1;
    this.t += dt * (0.4 + 0.6 * pace); // it never lies quite still
    for (let k = 0; k < n; k++) {
      const s = this.s * this.length - this.back[k];
      this.place(s, at[k]);
      this.place(s + 0.6, _v).sub(at[k]).normalize();
      const a = TAU * (k / every - this.t / sec);
      const much = by * ease(k, 0, n * 0.35);
      _w.set(_v.z, 0, -_v.x).normalize(); // to its side
      at[k].addScaledVector(_w, much * Math.sin(a)).y += much * 0.45 * Math.sin(a * 0.7 + 1);
    }
    // its neck bends towards what it looks at
    const { reach = 0, neck = 7 } = def;
    const to = reach && rig.on && (rig.eyes.to || rig.eyes[def.look || 'ball']);
    if (to) {
      _v.copy(to).applyMatrix4(_m.copy(base(head)).invert()).sub(at[0]);
      const far = _v.length();
      _v.multiplyScalar(Math.min(reach, far * 0.3) / (far || 1)).toArray(rear.goal);
    } else rear.goal.fill(0);
    settle(rear.now, rear.vel, rear.goal, 3, 0.7, dt);
    _w.fromArray(rear.now);
    for (let k = 0; k < Math.min(neck, n); k++) at[k].addScaledVector(_w, (1 - k / neck) ** 2);
    for (let k = 1; k < n; k++) { // and every link keeps its distance to the one before it
      _v.copy(at[k]).sub(at[k - 1]);
      at[k].copy(at[k - 1]).addScaledVector(_v, (this.back[k] - this.back[k - 1]) / (_v.length() || 1));
    }
    for (let k = 0; k < n; k++) { // it leans into the bends
      const a = at[Math.max(0, k - 1)];
      const b = at[Math.min(n - 1, k + 1)];
      const way = _v.copy(a).sub(b).normalize();
      const inside = _w.copy(a).add(b).multiplyScalar(0.5).sub(at[k]).multiplyScalar((def.bank ?? 1) * 1.2).add(UP);
      const up = this.up.lerp(inside, k ? 0.3 : Math.min(1, dt * 3));
      up.addScaledVector(way, -up.dot(way)).normalize();
      const f = links[k].frame;
      f.makeBasis(_w.crossVectors(up, way), up, way).scale(_s.setScalar(size[k])).setPosition(at[k]);
      if (!k) this.first = (this.first || new THREE.Vector3()).copy(up);
    }
    this.up.copy(this.first);
  }
}

/** A cube of four dimensions, seen in ours: what is further away in the fourth looks smaller. It can unfold into the eight cubes that are its sides. */
class Cube {
  constructor(node, rig) {
    const { size = 4, rod = 0.16, colors = ['#ffb14a', '#3fd8ff'], turns = [0.5, 0.31, 0.19] } = node.def.cube;
    Object.assign(this, { node, size, rod, turns, a: [0, 0, 0], first: rig.bones });
    this.near = new THREE.Color(colors[0]);
    this.far = new THREE.Color(colors[1]);
    this.p = Array.from({ length: 64 }, () => new THREE.Vector4());
    this.rods = [];
    const seen = new Set(); // folded, three of the eight cubes share every rod
    for (let c = 0; c < 8; c++) for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
      if (i & bit) continue;
      const key = [i, i | bit].map((k) => this.corner(c, k, 0, _4).toArray().map(Math.round)).join('|');
      this.rods.push([c * 8 + i, c * 8 + (i | bit), !seen.has(key)]);
      seen.add(key);
    }
    seen.clear();
    this.once = this.p.map((_, j) => { const key = this.corner(j >> 3, j & 7, 0, _4).toArray().map(Math.round).join(); const is = !seen.has(key); seen.add(key); return is; });
    rig.bones += this.rods.length * 2 + 64;
  }
  /** Corner i of cube c in four dimensions; u: 0 folded, 1 laid out flat. */
  corner(c, i, u, out) {
    const s = _h;
    for (let k = 0; k < 3; k++) s[k] = (i >> k) & 1 ? 1 : -1;
    const sin = Math.sin((u * Math.PI) / 2);
    const cos = Math.cos((u * Math.PI) / 2);
    let w = -1;
    if (c === 7) { // hangs on the lowest one
      const d = s[1] + 1;
      s[1] = -1 - 2 * sin + d * (cos * cos - sin * sin);
      w = -1 + 2 * cos + d * 2 * sin * cos;
    } else if (c) { // hangs on one face of the first
      const axis = (c - 1) >> 1;
      const d = s[axis] + 1;
      s[axis] = (c % 2 ? -1 : 1) * (1 + d * sin);
      w = -1 + d * cos;
    }
    return out.set(s[0], s[1] + sin, s[2], w);
  }
  step(rig, dt) {
    const { node, a, p, size, rod } = this;
    const flat = ease(node.open, 0, 0.3);
    let off = 0;
    for (let k = 0; k < 3; k++) {
      a[k] += this.turns[k] * dt * node.pace * (1 - flat);
      a[k] += (Math.round(a[k] / TAU) * TAU - a[k]) * (1 - Math.exp(-5 * dt * flat)); // laid out, it lies in our three dimensions
      off = Math.max(off, Math.abs(Math.round(a[k] / TAU) * TAU - a[k]));
    }
    const u = clamp(node.open, 0, 1) * (1 - ease(off, 0.05, 0.6)); // and it unfolds only when it does
    const c0 = Math.cos(a[0]);
    const s0 = Math.sin(a[0]);
    const c1 = Math.cos(a[1]);
    const s1 = Math.sin(a[1]);
    const c2 = Math.cos(a[2]);
    const s2 = Math.sin(a[2]);
    const big = size * 0.5 * lerp(1, 0.72, u);
    for (let j = 0; j < 64; j++) {
      const v = this.corner(j >> 3, j & 7, u, p[j]);
      const x = v.x * c0 - v.w * s0; // each of our three directions turns with the fourth
      let w = v.x * s0 + v.w * c0;
      const y = v.y * c1 - w * s1;
      w = v.y * s1 + w * c1;
      const z = v.z * c2 - w * s2;
      w = v.z * s2 + w * c2;
      if (w > 1) w = 2.2 - 1.2 * Math.exp((1 - w) / 1.2); // never too near
      const f = 3.3 / (3.3 - w);
      v.set(x * f * big, y * f * big, z * f * big, f);
    }
    let bone = this.first;
    for (const ends of this.rods) {
      const A = p[ends[0]];
      const B = p[ends[1]];
      const way = _v.set(B.x - A.x, B.y - A.y, B.z - A.z).normalize();
      const side = _w.set(way.y, way.z, way.x).cross(way).normalize();
      const up = _s.crossVectors(way, side);
      const thick = ends[2] ? 1 : Math.min(1, u * 30);
      for (let k = 0; k < 2; k++) {
        const e = k ? B : A;
        const r = e.w * thick;
        _m.set(side.x * r, way.x * r, up.x * r, e.x, side.y * r, way.y * r, up.y * r, e.y, side.z * r, way.z * r, up.z * r, e.z, 0, 0, 0, 1);
        this.write(rig, bone++, e.w);
      }
    }
    for (let j = 0; j < 64; j++) {
      const r = p[j].w * (this.once[j] ? 1 : Math.min(1, u * 30));
      _m.makeScale(r, r, r).setPosition(p[j].x, p[j].y, p[j].z);
      this.write(rig, bone++, p[j].w);
    }
  }
  write(rig, bone, size) {
    const { near, far, node: { m, lamp } } = this;
    const k = clamp((size - 0.65) / 1.2, 0, 1);
    const b = rig.glow * lerp(0.5, 1.5, k);
    rig.frames.write(bone, _m.premultiply(m), lerp(far.r, near.r, k) * b * lamp[0], lerp(far.g, near.g, k) * b * lamp[1], lerp(far.b, near.b, k) * b * lamp[2]);
  }
  /** Its pieces: tubes of glass with light in them, a collar at each end, and joints. bone: 0 at one end of a rod, 1 at the other. */
  forms() {
    const r = this.rod;
    const { metal = '#c9d4e6', glass = '#dff6ff' } = this.node.def.cube;
    const tube = (q, seg) => {
      const g = turned([[q, 0], [q, 1]], { round: 0, seg });
      g.userData.bone = Array.from(g.attributes.position.array.filter((_, i) => i % 3 === 1), Math.round);
      g.attributes.position.array.forEach((v, i, all) => { if (i % 3 === 1) all[i] = 0; });
      return g;
    };
    const collar = (s) => {
      const g = turned([[r * 2.1, 0.4 * s], [r * 2.1, 0.76 * s], [r * 1.7, 0.88 * s]].sort((x, y) => x[1] - y[1]), { round: 0, seg: 7 });
      g.userData.bone = Array(g.attributes.position.count).fill(s > 0 ? 0 : 1);
      return g;
    };
    const rods = this.rods.map((_, k) => this.first + 2 * k);
    const joints = this.p.map((_, j) => this.first + 2 * rods.length + j);
    const steel = { color: metal, roughness: 0.28, metalness: 1, finish: 'brushed' };
    return [
      [tube(r, 6), { color: '#101418', roughness: 0.5, emissive: '#ffffff', glow: 1.7 }, rods],
      [tube(r * 1.75, 8), { color: glass, roughness: 0.06, opacity: 0.16 }, rods],
      [collar(1), steel, rods], [collar(-1), steel, rods],
      [brick(r * 4.6, r * 4.6, r * 4.6, r * 1.1), steel, joints],
      [new THREE.OctahedronGeometry(r * 3.6, 0), { color: '#101418', emissive: '#ffffff', glow: 1.2, roughness: 0.4 }, joints],
    ];
  }
}
const _4 = new THREE.Vector4();

/** What a swarm can form: tile i of n at time t, the tiles d apart. Writes where it is (p), which way it faces (n), its right side (r) and how brightly it is lit. */
const FIGURES = {
  __proto__: null,
  // a band with half a twist in it: it has only one side, and every tile runs along all of it
  band(i, n, t, d, o) {
    const wide = 2 * Math.round(Math.sqrt(n / 28)) + 1;
    const long = Math.floor(n / wide);
    if (i >= wide * long) return false;
    const a = (Math.floor(i / wide) / long) * TAU + t * 0.22;
    const v = ((i % wide) - (wide - 1) / 2) * d;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const half = Math.sin(a / 2);
    const r = (long * d) / TAU + v * Math.cos(a / 2);
    o.p.set(c * r, v * half, s * r);
    o.r.set(-s, 0, c);
    o.n.set(-half * c, Math.cos(a / 2), -half * s);
    o.lit = 0.25 + 0.75 * Math.max(0, Math.sin(3 * a - t * 2.4)) ** 3;
  },
  // two wheels, one in the other, that turn against each other
  ring(i, n, t, d, o) {
    const out = i < n * 0.56;
    const k = out ? i : i - Math.ceil(n * 0.56);
    const m = Math.floor(n * (out ? 0.56 : 0.44) / 3);
    if (k >= 3 * m) return false;
    const a = (Math.floor(k / 3) / m) * TAU + t * (out ? 0.5 : -0.7);
    const r = (m * d) / TAU;
    o.p.set(Math.cos(a) * r, Math.sin(a) * r, ((k % 3) - 1) * d);
    o.n.set(Math.cos(a), Math.sin(a), 0);
    o.r.set(0, 0, 1);
    o.lit = (Math.floor(k / 3) + Math.floor(t * 9)) % 9 < 3 ? 1 : 0.12;
  },
  sphere(i, n, t, d, o) {
    const y = 1 - (2 * i + 1) / n;
    const a = i * 2.399963 + t * 0.35;
    const q = Math.sqrt(1 - y * y);
    const r = d * Math.sqrt(n / (2 * TAU)) * (1.06 + 0.05 * Math.sin(t * 1.4));
    o.n.set(q * Math.cos(a), y, q * Math.sin(a));
    o.p.copy(o.n).multiplyScalar(r);
    o.r.set(-Math.sin(a), 0, Math.cos(a));
    o.lit = 0.15 + 0.85 * Math.max(0, Math.sin(y * 5 - t * 2.2)) ** 4;
  },
  helix(i, n, t, d, o) { // two strands, and rungs between them
    const floor = Math.floor(i / 9);
    const floors = Math.floor(n / 9);
    if (floor >= floors) return false;
    const k = i % 9;
    const a = floor * 0.42 + t * 0.7;
    const y = (floor - (floors - 1) / 2) * d * 0.78;
    const r = 4.2 * d * (k < 4 ? (k % 2 ? 1 : -1) : ((k - 6) / 3) * 0.72);
    o.p.set(Math.cos(a) * r, y + (k < 4 ? (k > 1 ? 0.39 : 0) * d : 0), Math.sin(a) * r);
    if (k < 4) o.n.set(Math.cos(a) * Math.sign(r), 0, Math.sin(a) * Math.sign(r)); else o.n.set(0, 1, 0);
    o.r.set(-Math.sin(a), 0, Math.cos(a));
    o.lit = k < 4 ? 0.9 : 0.12;
    o.tone = k < 4 ? k % 2 : 0;
  },
  wave(i, n, t, d, o) { // a cloth of water
    const wide = Math.floor(Math.sqrt(n * 1.8));
    const deep = Math.floor(n / wide);
    if (i >= wide * deep) return false;
    const x = ((i % wide) - (wide - 1) / 2) * d;
    const z = (Math.floor(i / wide) - (deep - 1) / 2) * d;
    const a = x * 0.42 + t * 1.9;
    const b = x * 0.17 - z * 0.5 + t * 1.3;
    o.p.set(x, 1.5 * Math.sin(a) + 0.9 * Math.sin(b), z);
    o.n.set(-0.63 * Math.cos(a) - 0.15 * Math.cos(b), 1, 0.45 * Math.cos(b)).normalize();
    o.r.set(1, 0, 0);
    o.lit = Math.max(0.1, Math.sin(a) ** 3);
  },
  cube(i, n, t, d, o) {
    const m = Math.floor(Math.sqrt(n / 6));
    if (i >= 6 * m * m) return false;
    const f = Math.floor(i / (m * m));
    const k = i % (m * m);
    const x = (k % m) - (m - 1) / 2;
    const y = Math.floor(k / m) - (m - 1) / 2;
    const s = f < 3 ? 1 : -1;
    _q.setFromEuler(_e.set(0.62, t * 0.4, 0.78));
    onFace(f, o.p, x * d, y * d, s * (m / 2 + 0.12) * d);
    onFace(f, o.n, 0, 0, s);
    onFace(f, o.r, 1, 0, 0);
    o.lit = Math.max(Math.abs(x), Math.abs(y)) > m / 2 - 1 ? 0.12 : 0.55 + 0.45 * Math.sin(t * 2 + f * 2.1);
    o.tone = f % 2;
  },
};
/** A spot or a direction as seen by one of the six faces of the cube, turned with it. */
const onFace = (f, v, a, b, c) => (f % 3 === 0 ? v.set(c, a, b) : f % 3 === 1 ? v.set(b, c, a) : v.set(a, b, c)).applyQuaternion(_q);
const _r = { x: 0, y: 0, a: 0 };
/** s cm along a rectangle with round corners: the middle of the corner's circle, or the spot beside it, and the direction out from there. */
function rim(s, a, b, r) {
  const arc = (r * TAU) / 4;
  s %= 4 * (a + b + arc);
  for (let q = 0; ; q++) {
    const x = q % 4 < 2 ? a : -a;
    const y = q % 4 === 1 || q % 4 === 2 ? b : -b;
    const long = q % 2 ? 2 * a : 2 * b;
    _r.a = (q * TAU) / 4;
    if (s < long) { _r.x = x - (q === 1 ? s : q === 3 ? -s : 0); _r.y = y + (q === 0 ? s : q === 2 ? -s : 0); return; }
    s -= long;
    if (s < arc) { _r.x = q === 0 || q === 3 ? a : -a; _r.y = q < 2 ? b : -b; _r.a += s / r; return; }
    s -= arc;
  }
}
/** Several hundred tiles that fly from one figure into the next, and can write. */
class Swarm {
  constructor(def, rig) {
    Object.assign(this, { n: 340, size: 0.9, wide: 36, high: 20, form: 'band', colors: ['#ffb43c', '#4fd0ff'], metal: '#39465c', back: '#d9a441', ...def });
    const { n } = this;
    this.first = rig.bones;
    rig.bones += n;
    this.gap = this.size * 1.14; // from one tile to the next
    this.p = new Float64Array(n * 3);
    this.v = new Float64Array(n * 3);
    this.up = new Float64Array(n * 3); // which way each faces
    this.side = new Float64Array(n * 3);
    this.lit = new Float64Array(n);
    this.tone = new Float64Array(n);
    this.wait = new Float64Array(n); // s until it sets off
    this.job = Uint16Array.from({ length: n }, (_, i) => i); // its place in the figure
    this.big = 1;
    this.tones = this.colors.map((c) => new THREE.Color(c));
    this.o = { p: new THREE.Vector3(), n: new THREE.Vector3(), r: new THREE.Vector3(), lit: 0, tone: 0 };
    this.face = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }; // the plane it writes in
    this.goal = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
    this.t = 0;
    this.show({ form: this.form }, true);
  }
  /** { text } or { form, to: a spot in the rig's space for an arrow }. now: without flying there. */
  show({ text, form, to }, now = false) {
    this.dots = text ? this.write(text) : FIGURES[form] ? null : form === 'arrow' ? arrowhead() : drawn(form, this.n * 0.7);
    this.make = this.dots ? null : FIGURES[form] || FIGURES.band;
    this.to = form === 'arrow' ? to || null : null;
    this.arrow = form === 'arrow';
    const { n, dots } = this;
    this.big = 1;
    if (dots) {
      this.w = dots.w;
      this.h = dots.h;
      this.big = Math.min(1.7, this.wide / (dots.w * this.gap), this.high / (dots.h * this.gap));
    }
    this.turnFace(1);
    // every place takes the nearest tile that is still free, those first that a tile is in already
    const free = new Set(Array.from({ length: n }, (_, i) => i));
    const at = Array.from({ length: n }, (_, k) => { this.place(k); return this.o.p.clone(); });
    const far = (i, q) => (this.p[i * 3] - q.x) ** 2 + (this.p[i * 3 + 1] - q.y) ** 2 + (this.p[i * 3 + 2] - q.z) ** 2;
    const rest = [];
    const give = (k, i) => { this.job[i] = k; free.delete(i); };
    at.forEach((q, k) => { let i = -1; for (const j of free) if (far(j, q) < 0.2) { i = j; break; } if (i < 0) rest.push(k); else give(k, i); });
    for (const k of rest) {
      let [best, least] = [-1, Infinity];
      for (const i of free) { const d = far(i, at[k]); if (d < least) [best, least] = [i, d]; }
      give(k, best);
      const i3 = best * 3;
      if (now) { at[k].toArray(this.p, i3); continue; }
      this.wait[best] = 0.12 + 0.35 * clamp(0.5 + at[k].x / 30, 0, 1) + 0.12 * Math.random(); // from left to right, as one writes
      const kick = Math.min(16, Math.sqrt(least) * 2); // they start with a swing and fly in an arc
      this.v[i3] -= this.p[i3 + 1] * 0.4 + (Math.random() - 0.5) * kick;
      this.v[i3 + 1] += (Math.random() - 0.3) * kick;
      this.v[i3 + 2] += (Math.random() - 0.2) * kick;
    }
  }
  /** The dots of a text, in as many lines as let it be largest: [x, y, line] from its middle. */
  write(text) {
    const words = String(text).toUpperCase().split(/\s+/).filter(Boolean);
    let best = null;
    for (const big of [2, 1]) {
      const gap = big;
      const width = (line) => [...line].reduce((w, ch) => w + letter(ch, big, big).w + gap, -gap);
      for (const most of new Set(words.map((_, i) => width(words.slice(0, i + 1).join(' '))).concat(words.map(width)))) {
        const lines = [];
        for (const w of words) if (lines.length && width(`${lines.at(-1)} ${w}`) <= most) lines[lines.length - 1] += ` ${w}`; else lines.push(w);
        const [w, h] = [Math.max(...lines.map(width)), lines.length * 9 * big - 2 * big];
        const dots = lines.flatMap((line, j) => {
          let x = -width(line) / 2 + 0.5;
          return [...line].flatMap((ch) => { const g = letter(ch, big, big); const at = x; x += g.w + gap; return g.on.map(([a, b]) => [at + a, h / 2 - 0.5 - b - j * 9 * big]); });
        });
        const size = Math.min(this.wide / w, this.high / h) * big;
        if (dots.length <= this.n && (!best || size > best.size * 1.02)) best = Object.assign(dots, { w, h, size });
      }
    }
    return best || Object.assign([], { w: 1, h: 1 });
  }
  /** The plane that it writes in faces the player; an arrow lies in it as well as it can. */
  turnFace(much, eyes = null) {
    const { face, goal } = this;
    if (eyes) goal.z.copy(eyes.player).normalize(); else if (!goal.z.lengthSq()) goal.z.set(0, 0.6, 0.8);
    if (this.arrow) {
      if (this.to) goal.y.copy(this.to).normalize(); else goal.y.set(0, -1, 0.2);
      goal.x.crossVectors(goal.y, goal.z).normalize();
      goal.z.crossVectors(goal.x, goal.y);
    } else { // level on the screen, not in the room: it is there to be read
      if (eyes) goal.x.copy(eyes.right).addScaledVector(goal.z, -eyes.right.dot(goal.z)).normalize(); else goal.x.crossVectors(UP, goal.z).normalize();
      goal.y.crossVectors(goal.z, goal.x);
    }
    face.x.lerp(goal.x, much).normalize();
    face.y.lerp(goal.y, much).normalize();
    face.z.lerp(goal.z, much).normalize();
  }
  /** Where tile number k of the figure belongs just now, written into o. */
  place(k) {
    const { o, dots, face, gap, big, n, t } = this;
    o.tone = 0;
    if (this.make && this.make(k, n, t, gap, o) !== false) return;
    const d = gap * big;
    let x;
    let y;
    let z = 0;
    if (dots && k < dots.length) {
      x = dots[k][0];
      y = dots[k][1];
      o.lit = this.arrow ? 0.35 + 0.65 * Math.max(0, Math.sin(y * 0.55 - t * 7)) : 1;
      o.n.copy(face.z);
      o.r.copy(face.x);
    } else { // whoever has nothing to do goes round it
      const i = (k - (dots ? dots.length : 0)) * 1.25;
      const w = dots ? this.w / 2 + 2.4 : n * 0.045;
      const h = dots ? this.h / 2 + 2.4 : n * 0.045;
      const r = Math.min(w, h) * 0.85;
      const round = 4 * (w + h - 2 * r) + TAU * r;
      const lane = Math.floor(i / round);
      rim(i + t * (lane % 2 ? -3 : 3) + 99 * round, w - r, h - r, r);
      const c = Math.cos(_r.a);
      const e = Math.sin(_r.a);
      x = _r.x + c * (r + lane * 1.15);
      y = _r.y + e * (r + lane * 1.15);
      z = -lane * 1.1 - 0.6;
      o.n.copy(face.z).multiplyScalar(0.5).addScaledVector(face.x, c).addScaledVector(face.y, e).normalize();
      o.r.copy(face.y).multiplyScalar(c).addScaledVector(face.x, -e);
      o.lit = (k + Math.floor(t * 6)) % 8 < 2 ? 0.7 : 0.03;
      o.tone = 1;
    }
    o.p.set(0, 0, 0).addScaledVector(face.x, x * d).addScaledVector(face.y, y * d).addScaledVector(face.z, z * d);
  }
  step(rig, dt) {
    const { n, p, v, up, side, o, job, lit, tone, wait, tones: [a, b] } = this;
    this.t += dt * rig.rate;
    this.turnFace(1 - Math.exp(-3 * dt), rig.eyes);
    const near = rig.eyes.ball;
    const steps = Math.max(1, Math.ceil(dt / 0.02));
    const h = dt / steps;
    const soon = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < n; i++) {
      this.place(job[i]);
      const i3 = i * 3;
      wait[i] -= dt;
      const hold = 46 * ease(-wait[i], 0, 0.3) * (rig.on ? 1 : 0.5);
      if (near) { // a ball that flies through scatters them
        _v.set(p[i3] - near.x, p[i3 + 1] - near.y, p[i3 + 2] - near.z);
        const far = _v.length();
        if (far < 5) { const k = ((5 - far) * 90 * dt) / (far || 1); v[i3] += _v.x * k; v[i3 + 1] += _v.y * k; v[i3 + 2] += _v.z * k; }
      }
      const sway = 0.05 * Math.sin(this.t * 1.9 + i * 1.7);
      let left = 0;
      for (let k = 0; k < 3; k++) {
        const goal = (k === 0 ? o.p.x : k === 1 ? o.p.y + sway : o.p.z);
        for (let q = 0; q < steps; q++) { v[i3 + k] += ((goal - p[i3 + k]) * hold - v[i3 + k] * 9.5) * h; p[i3 + k] += v[i3 + k] * h; }
        left += (goal - p[i3 + k]) ** 2;
      }
      _v.fromArray(up, i3).lerp(o.n, soon).normalize().toArray(up, i3);
      _w.fromArray(side, i3).lerp(o.r, soon).addScaledVector(_v, -_w.dot(_v)).normalize().toArray(side, i3);
      const tum = Math.min(7, Math.sqrt(left) * 0.8); // over and over on its way, and flat again when it is there
      const c = Math.cos(tum);
      const s = Math.sin(tum);
      _s.crossVectors(_w, _v);
      const big = this.big * (this.dots && job[i] >= this.dots.length ? 0.72 : 1);
      _m.set(
        _w.x * big, (_v.x * c + _s.x * s) * big, (_s.x * c - _v.x * s) * big, p[i3],
        _w.y * big, (_v.y * c + _s.y * s) * big, (_s.y * c - _v.y * s) * big, p[i3 + 1],
        _w.z * big, (_v.z * c + _s.z * s) * big, (_s.z * c - _v.z * s) * big, p[i3 + 2],
        0, 0, 0, 1,
      );
      lit[i] += (o.lit * (rig.on ? 1 : 0) - lit[i]) * soon;
      tone[i] += (o.tone - tone[i]) * soon;
      const g = lit[i] * rig.glow;
      rig.frames.write(this.first + i, _m, lerp(a.r, b.r, tone[i]) * g, lerp(a.g, b.g, tone[i]) * g, lerp(a.b, b.b, tone[i]) * g);
    }
  }
  /** A bevelled tile: metal, with a lamp for a face and a back of brass. */
  forms() {
    const { size, metal, back } = this;
    const all = Array.from({ length: this.n }, (_, i) => this.first + i);
    const tile = brick(size, size * 0.3, size, size * 0.11);
    const { normal } = tile.attributes;
    const { array } = tile.index;
    const part = (is) => { const g = tile.clone(); const keep = []; for (let i = 0; i < array.length; i += 3) if (is([0, 1, 2].every((k) => normal.getY(array[i + k]) > 0.9), [0, 1, 2].every((k) => normal.getY(array[i + k]) < -0.9))) keep.push(array[i], array[i + 1], array[i + 2]); g.setIndex(keep); return g; };
    return [
      [part((f) => f), { color: '#151b28', roughness: 0.46, metalness: 0.2, finish: 'brushed', emissive: '#ffffff', glow: 1.6 }, all],
      [part((f, b) => b), { color: back, roughness: 0.3, metalness: 1, finish: 'brushed' }, all],
      [part((f, b) => !f && !b), { color: metal, roughness: 0.25, metalness: 1, finish: 'brushed' }, all],
    ];
  }
}
/** An arrow that points up, as dots. */
function arrowhead() {
  const dots = [];
  for (let y = -10; y <= 9; y++) { const w = y < 1 ? 2 : 9 - y; for (let x = -w; x <= w; x++) dots.push([x, y]); }
  return Object.assign(dots, { w: 17, h: 20 });
}
/** One of the EMBLEMS, as about `most` dots. */
const pictures = new Map();
function drawn(name, most) {
  const key = name + most;
  if (!pictures.has(key)) {
    let dots = [];
    for (let size = 34; size > 6; size--) {
      const c = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d', { willReadFrequently: true });
      c.fillStyle = '#fff';
      emblem(c, name, size / 2, size / 2, size / 2 - 0.5);
      const { data } = c.getImageData(0, 0, size, size);
      dots = [];
      for (let i = 0; i < size * size; i++) if (data[i * 4 + 3] > 120) dots.push([(i % size) - size / 2 + 0.5, size / 2 - 0.5 - Math.floor(i / size)]);
      if (dots.length <= most) { pictures.set(key, Object.assign(dots, { w: size, h: size })); break; }
    }
  }
  return pictures.get(key);
}

/** A contraption at work: works out where every node is. It draws nothing, so that tools/checks can try it. */
export class Rig {
  constructor(def) {
    Object.assign(this, { def, nodes: [], bones: 0, chains: [], cubes: [], t: 0, on: true, rate: 1, rateTo: 1, glow: 1, glowTo: 1, quick: 4 });
    this.eyes = { ball: null, to: null, player: new THREE.Vector3(0, 60, 90), right: new THREE.Vector3(1, 0, 0), flippers: new THREE.Vector3(), held: null, pace: new THREE.Vector3(), gate: null, near: 0 };
    this.made = new Map(); // a node as it is written down → its copies
    this.plant(def.nodes, null);
    this.bones = this.nodes.length;
    for (const n of this.nodes) if (n.def.cube) this.cubes.push(new Cube(n, this));
    this.swarm = def.swarm ? new Swarm(def.swarm, this) : null;
    this.wire();
    this.ways();
    this.frames = new Frames(this.bones);
    this.take(def.pose || 'rest', true, true);
    this.step(0);
  }
  plant(list, up) {
    for (const def of list || []) {
      if (def.only && !def.only.includes(up?.k)) continue;
      const many = def.around || def.links || def.chain || 1;
      const all = [];
      let on = up;
      for (let k = 0; k < many; k++) {
        const n = new Node(def, k, many, on, this);
        this.nodes.push(n);
        all.push(n);
        this.plant(def.nodes, n);
        if (def.links) on = n;
      }
      if (def.chain) { all[0].chain = new Chain(def, all); this.chains.push(all[0].chain); }
      this.made.set(def, [...(this.made.get(def) || []), ...all]);
    }
  }
  /** The node called `id` that is nearest to n in the tree, the same copy if there are several. */
  find(id, n = null) {
    const all = this.nodes.filter((o) => o.id === id);
    const under = (o, a) => { for (; o; o = o.up) if (o === a) return true; return !a; };
    for (let a = n; ; a = a.up) {
      const here = all.filter((o) => under(o, a));
      if (here.length || !a) return here.find((o) => o.k === n?.k) || here[0];
    }
  }
  /** Tell every motion which node it follows, and find an order in which each comes after those. */
  wire() {
    for (const n of this.nodes) { n.moves = motions(n); n.beats = n.moves.find((m) => m.kind === 'tick') || null; }
    for (const n of this.nodes) for (const m of n.moves) {
      if (!TIED.has(m.kind)) continue;
      m.from = this.find(m.kind === 'flip' ? m.with : m.by, n);
      if (m.kind === 'with') m.ratio ??= 1;
      if (m.kind !== 'mesh') continue;
      const [a, b] = [teethOf(m.from.def, m.nth), teethOf(n.def)];
      const to = Math.atan2(m.from.p0.z - n.p0.z, n.p0.x - m.from.p0.x); // which way it stands from the other
      m.ratio = a / b;
      m.off = to + Math.PI - Math.PI / b + to * m.ratio; // a tooth of one falls into a gap of the other
    }
    this.order = [];
    const [done, on] = [new Set(), new Set()];
    const visit = (n) => {
      if (!n || done.has(n) || on.has(n)) return;
      on.add(n);
      visit(n.up);
      for (const m of n.moves) visit(m.from);
      done.add(n);
      this.order.push(n);
    };
    this.nodes.forEach(visit);
  }
  /** Where each node is in every pose. */
  ways() {
    const poses = { rest: {}, ...this.def.poses };
    const posed = new Set(Object.values(poses).flatMap((p) => Object.keys(p.nodes || {})));
    for (const n of this.nodes) {
      if (!posed.has(n.id)) continue;
      const own = [...(n.k && n.def.links ? n.def.step ?? n.def.at : n.def.at) || [], 0, 0, 0].slice(0, 3);
      n.way = new Map(Object.entries(poses).map(([name, { nodes }]) => {
        const p = nodes?.[n.id] || {};
        return [name, Float64Array.of(...(p.at || own), ...(p.rot || n.def.rot || [0, 0, 0]), p.scale ?? n.s0, p.open ?? n.def.open ?? 0, p.much ?? n.def.much ?? 1)];
      }));
      Object.assign(n, { now: n.way.get('rest').slice(), vel: new Float64Array(LEN), goal: n.way.get('rest').slice() });
    }
  }
  /** Take a pose. on: false = its motors run down and its lights go out. */
  take(name, on = true, now = false) {
    const pose = this.def.poses?.[name] || {};
    this.pose = name;
    const { sec = 0.9, bounce = 0.4, wind = 0.1, stagger = 0.04 } = pose;
    this.on = on;
    this.rateTo = on || name === 'off' ? pose.speed ?? 1 : 0;
    this.glowTo = on ? pose.glow ?? 1 : 0;
    this.quick = 3.5 / Math.max(0.15, sec);
    for (const n of this.nodes) {
      const p = pose.nodes?.[n.id];
      n.rateTo = p?.speed ?? 1;
      _c.set(p?.tint || '#fff').multiplyScalar(p?.glow ?? 1).toArray(n.lightTo);
      if (n.chain) n.chain.goal.set(n.chain.flat(p?.path || n.def.path));
      if (!n.now) continue;
      n.z = 1 - 0.55 * clamp(p?.bounce ?? bounce, 0, 1);
      n.w = 4 / (n.z * (p?.sec ?? sec));
      n.to = n.way.get(name) || n.way.get('rest');
      n.due = this.t + (p?.wait ?? 0) + n.k * stagger;
      n.wind = p?.wind ?? wind;
      n.ready = false;
      if (now) { n.now.set(n.to); n.goal.set(n.to); n.vel.fill(0); n.to = null; }
    }
    if (!now) return;
    this.rate = this.rateTo;
    this.glow = this.glowTo;
    for (const n of this.nodes) n.light.set(n.lightTo);
  }
  /** What its swarm shows: the text or form that the rules asked for, or else the figure of its pose. to: where that part is, for an arrow. */
  show(says, to, now = false) {
    this.swarm?.show(says ? { text: says.text, form: says.form, to } : { form: this.def.poses?.[this.pose]?.form || this.swarm.form }, now);
  }
  step(dt) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const soon = 1 - Math.exp(-dt * this.quick);
    this.rate += (this.rateTo - this.rate) * soon;
    this.glow += (this.glowTo - this.glow) * soon;
    for (const n of this.order) {
      n.rate += (n.rateTo - n.rate) * soon;
      n.pace = this.rate * n.rate * (n.up ? n.up.pace / (this.rate || 1) : 1);
      n.dt = dt * n.pace;
      n.t += n.dt;
      n.p.copy(n.p0);
      n.q.copy(n.q0);
      n.s = n.s0;
      n.angle = 0;
      n.shine = n.long = 1;
      if (n.now) {
        if (n.to && this.t >= n.due) { // it leans back first, then it goes
          if (!n.ready) { n.ready = true; n.due += 0.9 / n.w; for (let i = 0; i < LEN; i++) n.goal[i] = n.now[i] - n.wind * (n.to[i] - n.now[i]); } else { n.goal.set(n.to); n.to = null; }
        }
        settle(n.now, n.vel, n.goal, n.w, n.z, dt);
        const { now } = n;
        n.p.set(now[0], now[2], -now[1]);
        n.q.setFromEuler(_e.set(now[3], now[5], -now[4]));
        n.s = Math.max(0, now[6]);
        n.open = now[7];
        n.much = Math.max(0, now[8]);
      }
      if (n.chain) n.chain.step(this, dt);
      for (const m of n.moves) m.run(n, m, this, dt);
      n.m.compose(n.p, n.q, _s.set(n.s, n.s * n.long, n.s));
      if (n.frame) n.m.premultiply(n.frame);
      if (n.up) n.m.premultiply(n.up.m);
      for (let i = 0; i < 3; i++) {
        n.light[i] += (n.lightTo[i] - n.light[i]) * soon;
        n.lamp[i] = n.light[i] * n.shine * (n.up ? n.up.lamp[i] : 1);
      }
      this.frames.write(n.i, n.m, n.lamp[0] * this.glow, n.lamp[1] * this.glow, n.lamp[2] * this.glow);
    }
    for (const c of this.cubes) c.step(this, dt);
    this.swarm?.step(this, dt);
  }
}
const _c = new THREE.Color();

// ---- how it looks -------------------------------------------------------------------------------------------------------------
const BLACK = new THREE.Color(0, 0, 0);
const WHITE = new THREE.Color(1, 1, 1);
/** With `mirror` a piece is two: itself, and its mirror image on the other side. */
const twins = (p) => (p.mirror ? [p, { ...p, at: p.at && [-p.at[0], p.at[1], p.at[2]], rot: p.rot && [p.rot[0], -p.rot[1], -p.rot[2]], points: p.points?.map(([x, ...rest]) => [-x, ...rest]) }] : [p]);
/** Where the copies of a piece go that stand `around` in a circle. */
function spots({ at = [0, 0, 0], rot = [0, 0, 0], around = 1 }) {
  const own = place([at[0], at[2] ?? 0, -at[1]], [rot[0] || 0, rot[2] || 0, -(rot[1] || 0)]);
  const n = clamp(around, 1, 72);
  return Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeRotationY((i * TAU) / n).multiply(own));
}
/** Ink can only darken what is under it. So that gold shows on blue, the colour of the piece is printed with it (not on a lamp, whose light shines through). */
function primed(p, tone) {
  const { color = '#ffffff', fade } = p;
  const inked = (marks) => [].concat(marks || []).some((m) => m.ink);
  const flat = p.lay ? p.lay === 'top' : p.shape === 'plate';
  if (p.emissive || (flat && fade) || !(inked(p.relief) || inked(p.rim))) return p;
  const base = { base: [color, fade || color].map((c) => `#${tone(c).getHexString()}`) };
  const on = (marks) => marks && [base, ...[].concat(marks)];
  return { ...p, relief: on(p.relief), rim: on(p.rim), base };
}

// the light of a node lies in the spare corners of its matrix: see Rig.write()
const LAMP = ['X', 'Y'].map((b, i) => `skinWeight.${'xy'[i]} * vec3(boneMat${b}[0][3], boneMat${b}[1][3], boneMat${b}[2][3])`).join(' + ');
// a lamp that hangs in the air is no point: what is only a few cm away from it would be burnt out
const NEAR = THREE.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', '( pow( lightDistance, decayExponent ) + 70.0 )');
/** Give a material what every vertex says about itself: how rough, metallic and lacquered it is there (made), and the light that comes out of it. */
function alive(mat) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec3 glow;\nattribute vec3 made;\nvarying vec3 vGlow;\nvarying vec3 vMade;\n${s.vertexShader}`
      .replace('#include <project_vertex>', `#include <project_vertex>\nvMade = made;\nvGlow = glow * (${LAMP});`);
    s.fragmentShader = `varying vec3 vGlow;\nvarying vec3 vMade;\n${s.fragmentShader}`
      .replace('#include <lights_pars_begin>', NEAR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vMade.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vMade.y;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat *= vMade.z;
      #endif`)
      .replace('#include <opaque_fragment>', `{
        // a wheel that turns its face to the light mirrors it for a moment, all of it: bright, but not a flash
        float top = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (top > 0.8) outgoingLight *= (0.8 + 0.6 * (1.0 - exp((0.8 - top) / 0.6))) / top;
        float facing = abs(dot(normal, normalize(vViewPosition)));
        vec3 shine = vGlow * (0.5 + 0.65 * facing * sqrt(facing)); // bright in the middle, or it would look flat
        #ifdef USE_MAP
          shine *= sampledDiffuseColor.rgb;
        #endif
        outgoingLight += shine;
        ${mat.transparent ? 'diffuseColor.a = mix(diffuseColor.a, 1.0, pow(1.0 - facing, 3.0));' : ''}
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `contraption${mat.transparent}`;
  mat.roughness = mat.metalness = 1;
  return mat;
}

/** A place for every bone, as the graphics card reads it, and in the spare corners of each matrix the light of what hangs on it. */
export class Frames {
  constructor(bones) {
    this.size = Math.max(4, Math.ceil(Math.sqrt(bones * 4) / 4) * 4);
    this.data = new Float32Array(this.size * this.size * 4);
  }
  write(bone, m, r, g, b) {
    const { data } = this;
    const i = bone * 16;
    data.set(m.elements, i);
    data[i + 3] = r;
    data[i + 7] = g;
    data[i + 11] = b;
  }
}
/**
 * Pieces on bones: [{ p: what a piece says about itself, as in a toy, g: its shape if it has one of its own, bones: which of
 * them carry a copy of it }] → one mesh for each stuff they are made of, however many there are. Frames says where the bones are.
 */
export function assemble(view, pieces, frames) {
  const sheet = new Sheet();
  const piles = new Map();
  const tones = new Map();
  const tone = (c) => { if (!tones.has(c)) tones.set(c, view.mat({ color: c }).color); return tones.get(c); }; // mat() tones white down for this table's light
  for (const piece of pieces) {
    const { bones } = piece;
    piece.r = 0;
    for (const p of piece.g ? [piece.p] : twins(piece.p).map((one) => primed(one, tone))) for (const { g, slot } of piece.g ? [{ g: piece.g }] : forms(p, sheet)) {
      const { roughness = 0.4, metalness = 0, opacity = 1, emissive, glow = 1, finish = metalness > 0.5 ? 'brushed' : 'plastic', grain = 1, color = '#ffffff', fade = color } = p;
      const key = JSON.stringify(slot ? ['sheet'] : [finish, opacity, grain]);
      if (!piles.has(key)) piles.set(key, { look: { color: '#ffffff', roughness: 0.3, metalness: 0, opacity, finish, grain }, sheet: !!slot, list: [] });
      const e = { slot, color: slot && p.base ? tint(g, WHITE, WHITE, shades(g, p)) : tint(g, tone(color), tone(fade), shades(g, p)), glow: emissive ? new THREE.Color(emissive).multiplyScalar(glow) : BLACK, made: [roughness, metalness, metalness < 0.5 && roughness < 0.45 ? 1 : 0], bones };
      for (const m of piece.g ? [null] : spots(p)) {
        const copy = m ? g.clone().applyMatrix4(m) : g;
        copy.computeBoundingSphere();
        piece.r = Math.max(piece.r, copy.boundingSphere.center.length() + copy.boundingSphere.radius);
        piles.get(key).list.push({ ...e, g: copy });
      }
    }
  }
  if (sheet.slots.size) sheet.pack();
  const tex = (frames.tex = new THREE.DataTexture(frames.data, frames.size, frames.size, THREE.RGBAFormat, THREE.FloatType));
  tex.needsUpdate = true;
  const skeleton = { boneTexture: tex, update() {} };
  const meshes = [...piles.values()].map((pile) => {
    const mat = alive(pile.sheet ? sheet.material(view, pile.look) : view.mat(pile.look, { vertexColors: true }));
    mat.color.set('#fff');
    if (mat.transparent) mat.depthWrite = false;
    const mesh = new THREE.SkinnedMesh(sew(pile.list, sheet), mat);
    mesh.bindMode = THREE.DetachedBindMode;
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    mesh.frustumCulled = false;
    mesh.receiveShadow = !mat.transparent;
    mesh.castShadow = !mat.transparent && view.quality.smooth; // a phone has enough to do
    return mesh;
  });
  meshes[0]?.geometry.addEventListener('dispose', () => tex.dispose());
  return meshes;
}
/** All that a rig is made of, put together. */
function dress(view, rig) {
  const pieces = [...rig.made].flatMap(([def, copies]) => (def.parts || []).map((p) => ({ p, copies, bones: copies.map((n) => n.i) })));
  for (const c of [...rig.cubes, rig.swarm]) for (const [g, p, bones] of c?.forms() || []) pieces.push({ g, p, bones });
  const meshes = assemble(view, pieces, rig.frames);
  for (const n of rig.nodes) n.r = n.def.cube ? 2.4 * (n.def.cube.size ?? 4) : 0;
  for (const { copies = [], r } of pieces) for (const n of copies) n.r = Math.max(n.r, r);
  const far = reach(rig);
  for (const m of meshes) { m.boundingSphere.radius = far; m.frustumCulled = Number.isFinite(far); }
  return meshes;
}
/** No node ever gets further from the middle than this, in cm. */
function reach(rig) {
  const far = (n) => {
    if (n.moves.some((m) => m.kind === 'hold')) return Infinity;
    let r = n.r || 0;
    for (const o of rig.nodes) if (o.up === n) r = Math.max(r, far(o));
    let [at, big] = [n.p0.length(), n.s0];
    for (const w of n.way?.values() || []) { at = Math.max(at, Math.hypot(w[0], w[1], w[2])); big = Math.max(big, w[6]); }
    for (const m of n.moves) at += { bob: 1.3 * Math.abs(m.by), orbit: Math.abs(m.by), slide: m.way?.length() }[m.kind] || 0;
    if (n.def.chain) for (const { nodes } of [{}, ...Object.values(rig.def.poses || {})]) for (const p of nodes?.[n.id]?.path || n.def.path) at = Math.max(at, 1.08 * Math.hypot(...p) + (n.def.reach || 0) + (n.def.wave?.[0] ?? 0.8) + 1.5);
    return at + 1.1 * r * big;
  };
  return Math.max(rig.swarm ? Math.max(rig.swarm.wide, rig.swarm.high) * 0.75 + 9 : 1, ...rig.nodes.filter((n) => !n.up).map(far));
}
/** One geometry from many: every vertex remembers the node it belongs to. */
function sew(list, sheet) {
  let [verts, corners] = [0, 0];
  for (const e of list) {
    e.n = e.g.attributes.position.count;
    e.idx = e.g.index ? e.g.index.array : Uint32Array.from({ length: e.n }, (_, i) => i);
    verts += e.n * e.bones.length;
    corners += e.idx.length * e.bones.length;
    if (!e.slot) continue;
    const { uv } = e.g.attributes;
    for (let i = 0; i < e.n; i++) uv.setXY(i, (e.slot.left + clamp(uv.getX(i), 0, 1) * e.slot.w) / sheet.w, 1 - (e.slot.top + (1 - clamp(uv.getY(i), 0, 1)) * e.slot.h) / sheet.h);
  }
  const F = (n) => new Float32Array(verts * n);
  const [position, normal, uv, color, glow, made, bone, weight, index] = [F(3), F(3), F(2), F(3), F(3), F(3), new Uint16Array(verts * 4), new Uint8Array(verts * 4), new Uint32Array(corners)];
  let [v, t] = [0, 0];
  for (const e of list) for (const b of e.bones) {
    const { attributes: a, userData: { bone: end } } = e.g;
    position.set(a.position.array, v * 3);
    normal.set(a.normal.array, v * 3);
    uv.set(a.uv.array, v * 2);
    color.set(e.color, v * 3);
    for (let i = v; i < v + e.n; i++) {
      e.glow.toArray(glow, i * 3);
      made.set(e.made, i * 3);
      bone[i * 4] = b + (end ? end[i - v] : 0);
      weight[i * 4] = 255;
    }
    for (let i = 0; i < e.idx.length; i++) index[t++] = e.idx[i] + v;
    v += e.n;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3], ['glow', glow, 3], ['made', made, 3], ['skinIndex', bone, 4], ['skinWeight', weight, 4]]) g.setAttribute(name, new THREE.BufferAttribute(data, n, name === 'skinWeight'));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** Which ball it has its eyes on: the nearest that rolls about, but it does not change its mind all the time. */
function watch(view, it, last) {
  if (view.replay) return view.camBall; // the one on the tape
  let best = null;
  let least = Infinity;
  for (const b of view.physics.balls) {
    if (b.held || (b.x > view.layout.laneX && !b.ride)) continue;
    const far = Math.hypot(b.x - it.cfg.x, b.y - it.cfg.y) - (b === last ? 12 : 0);
    if (far < least) { best = b; least = far; }
  }
  return best;
}
/** What the rules let it write, with the game's numbers in it: "{score}" and "{ball}". */
const filled = ({ text, form }, { score, ball }) => ({ form, text: text.replace('{score}', Math.round(score).toLocaleString('en-US')).replace('{ball}', ball) });
/** Where a part is, by its id, or a spot [x, y, height], in the table's space. */
function spotOf(view, to) {
  if (Array.isArray(to)) return view.P(to[0], to[1], to[2] ?? 1);
  for (const list of Object.values(view.layout)) {
    const d = Array.isArray(list) && list.find((o) => o?.id === to);
    if (d) { const [x, y] = d.pos || d.path?.[0] || (d.a ? [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2] : [d.x, d.y]); return view.P(x, y, 1); }
  }
  return view.P(view.W / 2, 0, 1);
}
/** Where node `name` of contraption `id` is now, as a matrix in the table's space, for something that is to come out of it: a flame, smoke. */
export function socket(view, id, name, out = new THREE.Matrix4()) {
  const part = view.dyn.parts.find((p) => p.it.def.id === id);
  const n = part?.node.rig?.find(name);
  return n ? out.multiplyMatrices(part.node.g.matrix, n.m) : null;
}

export default {
  build(view, it, root) {
    const { x, y, z, scale, turn: way } = it.cfg;
    const own = kept(it, () => {
      const rig = new Rig(it.def);
      rig.take(it.pose, it.on, true);
      rig.show(null, null, true);
      return { rig, hang: { now: new Float64Array(5), vel: new Float64Array(5), goal: new Float64Array(5) }, cab: { x: 0, y: 0 }, bent: 0, hitT: -9 };
    });
    const { rig } = own;
    const g = new THREE.Group();
    const meshes = dress(view, rig);
    for (const m of meshes) g.add(m);
    g.scale.setScalar(scale);
    root.add(g);
    const fires = rig.nodes.filter((n) => n.def.flame).map((n) => {
      const f = flame(view, { ...n.def.flame, light: 0 }); // the light of the whole thing is its own
      f.matrixAutoUpdate = false;
      g.add(f);
      return { n, f, fresh: 9 };
    });
    const node = Object.assign(own, { g, meshes, fires, home: view.P(x, y, z), slim: false, way, pose: it.pose, on: it.on, ball: null, back: new THREE.Matrix4(), seen: new THREE.Vector3(), to: null, spot: null, seenTo: new THREE.Vector3(), says: null, form: it.pose, held: new THREE.Vector3(), seed: (x * 7 + y * 3) % 6, gate: null, light: null });
    if (it.ride) { const p = it.ride.path.at(0); node.gate = { x: p.x, y: p.y, at: view.P(p.x, p.y, p.z + view.layout.ballRadius), seen: new THREE.Vector3() }; }
    const { light } = it.def;
    if (light && view.quality.smooth) { // it lights what is near it
      node.light = new THREE.PointLight(light.color || view.skin.palette.accent, 0, light.reach ?? 45, 2);
      node.level = (light.level ?? 1) * 110;
      node.lit = rig.find(light.node) || rig.nodes[0];
      root.add(node.light);
    }
    return node;
  },
  update(view, it, n, dt, t) {
    const { rig, g, hang } = n;
    const ph = view.physics;
    if (it.pose !== n.pose || it.on !== n.on) {
      n.pose = it.pose;
      n.on = it.on;
      rig.take(!it.on && it.def.poses?.off ? 'off' : it.pose, it.on);
    }
    const slim = view.camera.aspect < 1;
    if (slim !== n.slim) { // a narrow screen shows nothing of the room beside the machine
      n.slim = slim;
      const { x, y, z, scale, turn } = slim && it.cfg.narrow ? { ...it.cfg, ...it.cfg.narrow } : it.cfg;
      n.home.copy(view.P(x, y, z));
      n.way = turn;
      g.scale.setScalar(scale);
    }
    if (rig.swarm) {
      const { says } = it;
      const { score, ball } = view.game.state;
      if (says !== n.says || it.pose !== n.form || (n.counts && (score !== n.score || ball !== n.turn))) {
        Object.assign(n, { says, form: it.pose, score, turn: ball, counts: !!says?.text?.includes('{') });
        rig.show(says && filled(says, view.game.state), says?.to && spotOf(view, says.to).applyMatrix4(n.back));
      }
    }
    if (it.to !== n.to) { n.to = it.to; n.spot = it.to && spotOf(view, it.to); }
    // it hangs in the room and not in the machine: a shove leaves it behind, a hit makes it rock
    hang.now[0] -= (ph.cab.x - n.cab.x) * 0.8;
    hang.now[2] += (ph.cab.y - n.cab.y) * 0.8;
    n.cab.x = ph.cab.x;
    n.cab.y = ph.cab.y;
    if (it.hitT !== n.hitT) {
      if (it.hitT > 0) { hang.vel[3] -= it.ny * it.power * 1.4; hang.vel[4] -= it.nx * it.power * 1.4; }
      n.hitT = it.hitT;
    }
    if (!!ph.bent !== !!n.bent) { n.bent = ph.bent; hang.vel[1] += ph.bent ? 14 : -9; }
    settle(hang.now, hang.vel, hang.goal, 4.2, 0.28, dt);
    const drift = it.cfg.float * (view.calm ? 0.4 : 1);
    const T = t + n.seed * 9;
    g.position.copy(n.home);
    g.position.x += hang.now[0] + 0.22 * drift * Math.sin(T * 0.53);
    g.position.y += hang.now[1] + 0.32 * drift * (Math.sin(T * 0.91) + 0.35 * Math.sin(T * 1.73));
    g.position.z += hang.now[2] + 0.18 * drift * Math.sin(T * 0.67 + 1);
    g.rotation.set(hang.now[3] + 0.016 * drift * Math.sin(T * 0.61), n.way + 0.02 * drift * Math.sin(T * 0.37), hang.now[4] + 0.016 * drift * Math.sin(T * 0.79 + 2));
    g.updateMatrix();
    n.back.copy(g.matrix).invert();
    // what it sees
    const { eyes } = rig;
    const b = (n.ball = watch(view, it, n.ball));
    eyes.ball = b && n.seen.set(b.x - view.W / 2, b.z, view.L / 2 - b.y).applyMatrix4(n.back);
    eyes.to = n.spot && n.seenTo.copy(n.spot).applyMatrix4(n.back);
    eyes.player.copy(view.camera.position);
    view.field.worldToLocal(eyes.player).applyMatrix4(n.back);
    eyes.right.setFromMatrixColumn(view.camera.matrixWorld, 0).add(view.camera.position);
    view.field.worldToLocal(eyes.right).applyMatrix4(n.back).sub(eyes.player).normalize();
    eyes.flippers.set(view.bats.x - view.W / 2, 1, view.L / 2 - view.bats.y).applyMatrix4(n.back);
    if (n.gate) {
      const c = it.ball;
      eyes.held = c && n.held.set(c.x + c.vx * ph.acc - view.W / 2, c.z, view.L / 2 - c.y - c.vy * ph.acc).applyMatrix4(n.back);
      if (c) eyes.pace.set(c.vx, c.vz || 0, -c.vy);
      eyes.near = b && !c ? 1 - ease(Math.hypot(b.x - n.gate.x, b.y - n.gate.y), 7, 26) : 0;
      eyes.gate = n.gate.seen.copy(n.gate.at).applyMatrix4(n.back);
    }
    rig.step(dt * ph.pace * (view.calm ? 0.6 : 1));
    rig.frames.tex.needsUpdate = true;
    for (const fire of n.fires) {
      const { f } = fire;
      f.k = clamp(fire.n.open, 0, 1) * Math.min(1, rig.glow);
      f.matrix.copy(fire.n.m);
      if (fire.fresh > 0) { fire.fresh--; f.k = 0.02; f.matrix.scale(_s.setScalar(1e-4)); } // drawn too small to be seen, long before it is needed: then its shader is ready
      f.matrixWorldNeedsUpdate = true;
    }
    if (n.light) {
      n.light.position.setFromMatrixPosition(n.lit.m).applyMatrix4(g.matrix);
      n.light.intensity = n.level * rig.glow * n.lit.lamp[1];
    }
  },
};
