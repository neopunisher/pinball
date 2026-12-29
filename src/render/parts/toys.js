// Toys: the figures on a table. Each is a list of simple pieces in table.json, so anyone can design one without writing code:
//
//   { "id": "ghost", "x": 28.5, "y": 74.5, "r": 1.7, "points": 1500, "base": [piece, ...], "parts": [piece, ...] }
//
// It stands at x, y on height z (0: the playfield; -0.5: the deck in the table's top corners). `parts` are the figure: it sways
// a little, or turns round with `spin` (radians a second). `base` is what it stands on, and keeps still. With an `r` the ball
// bounces off it and it rocks: between 0.5 and 2 cm high make it just as wide as that radius.
//
// A piece: { "shape": "cyl", "size": [1, 0.8, 3], "at": [0, 0, 1.5], "rot": [0, 0, 0], "color": "#d8262c" }
// in cm and radians, x to the right, y up the table, z up. `at` is the middle of a piece, or for the last five where its 0, 0, 0 goes.
//   box     size [wide, deep, high]
//   cyl     size [radius below, radius above, high]
//   cone    size [radius, high]
//   sphere  size [radius], or [wide, deep, high] as radii
//   torus   size [radius, thick]: a ring that faces the player
//   turned  outline [[radius, height, rounding?], ...] from bottom to top, as on a lathe. size stretches it
//   plate   points [[x, y], ...] cut from a sheet, size [thick]. It lies flat; rot [1.57, 0, 0] stands it up to face the player.
//           More than 24 points are taken for a curve: its edges are rounded, its corners stay
//   rod     points [[x, y, z], ...], size [radius]: a wire, a stalk, a straw
//   spring  size [radius, wire, high, turns]
//   rock    size [wide, deep, high], and a seed
//   screw   size [radius]: holds the base down, like all the others on the table
//   flame   size [radius, high]: it burns upwards, or wherever rot turns it. kind ("wood", "gas", "candle", "jet", "steam", "smoke"), light, embers: see ../flames.js
// Whatever its shape, a piece may have
//   round    how far its edges and corners are rounded     color, fade   its colour, and another one it takes on towards its foot
//   grooves  { n, deep, from?, to? }: flutes and folds in anything round, between two heights if you like
//   wave     [n, high]: its rim goes up and down n times, like lettuce, melting cheese or the hem of a sheet
//   rough    knocked out of true by so many cm: handmade, grown, weathered. Another seed gives other dents
//   finish   a surface from grain.js ("stone"), grain: 2 = twice as coarse, deep: how much of its depth is real (1 = all of it)
//   relief   { emblem or text, size, at: [x, height], cut, ink }, or a list of them: raised on its front, or cut into it
//   around   so many of it around the figure's middle: windows, rivets, fins        mirror   a second one on the other side
//   roughness, metalness, emissive, glow, opacity: as for a skin's materials
// Pieces made of the same stuff become one mesh, whatever their colours, so use as many as the figure needs.
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, displace, merge, outline, place, plate, rock, rod, seenFrom, spring, turned } from '../detail.js';
import { emblem, label } from '../draw.js';
import { TILE, noise3 } from '../grain.js';
import { torch } from '../flames.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const xyz = ([x, y, z = 0]) => new THREE.Vector3(x, z, -y);

/** How many sides something of radius r needs to look round. */
const sides = (r) => clamp(Math.round(5 + r * 22), 7, 56);
/** How far apart the vertices may be of a shape that knead() moves: the depth of a fine finish needs more of them. */
const step = ({ deep, grain = 1 }) => (deep ? clamp(0.2 * grain, 0.1, 0.2) : 0.3);

/** Turn an outline, with as many sides as its size, its grooves and its wavy rim need. */
function lathe(points, p) {
  const r = Math.max(...points.map((q) => q[0]));
  const seg = Math.max(sides(r), p.deep ? Math.round((TAU * r) / step(p)) : 0, 7 * Math.min(40, p.grooves?.n || 0), 8 * Math.min(40, p.wave?.[0] || 0));
  const g = turned(points, { round: p.round, steps: p.rough ? 4 : 2, seg, flutes: p.grooves ? { from: -99, to: 99, ...p.grooves } : null });
  g.userData.ring = seg + 1; // its vertices come in rings, two to a band: see slice()
  return g;
}
/** The UVs of three's own round shapes, in cm like all the others: whole tiles of a finish around, `high` cm the other way. */
function inCm(g, around, high) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(around / TILE)), (uv.getY(i) * high) / TILE);
  return g;
}

export const SHAPES = {
  __proto__: null, // so that only these answer to a name
  box: ([w, d = w, h = w], p) => box(w, h, d, p.round, p.rough || Math.min(w, d, h) < 0.25 ? 1 : 2), // nobody sees how round the edges of a thin strip are
  cyl: ([r, top = r, h = 1], p) => lathe([[0, -h / 2], [r, -h / 2], [top, h / 2], [0, h / 2]], p),
  cone: ([r, h = 1], p) => lathe([[0, -h / 2], [r, -h / 2], [r * 0.08, h / 2], [0, h / 2]], p),
  sphere: ([x, y = x, z = x]) => { const r = Math.max(x, y, z); const n = Math.min(sides(r), Math.round(4 + 19 * Math.sqrt(r))); return inCm(new THREE.SphereGeometry(r, n, Math.round(n / 2)), TAU * r, Math.PI * r).scale(x / r, z / r, y / r); },
  torus: ([r, thick = 0.2]) => inCm(new THREE.TorusGeometry(r, thick, clamp(sides(thick), 6, 14), sides(r + thick)), TAU * r, TAU * thick),
  turned: ([x, y = x, z = 1], p) => lathe(p.outline, p).scale(x, z, y),
  plate: ([thick], { points, round = 0.08, rough }) => {
    const corner = points.length > 24 ? 0 : round; // so many points draw a curve, which has no corners
    return plate(outline(points, corner), thick, { round: Math.min(round * 0.8, thick * 0.45), steps: rough ? 1 : 2, seg: clamp(Math.round(round * 20), 2, 6) }).translate(0, -thick / 2, 0);
  },
  rod: ([r], p) => rod(p.points.map(xyz), r, { bend: p.round, seg: clamp(sides(r), 6, 14) }),
  spring: ([r, wire, h, turns]) => spring(r, wire, h, turns),
  rock: ([w, d = w, h = w], p) => rock(w, h, d, p.seed),
};

/** Cut a turned shape across until its rings are no more than `every` cm apart. */
function slice(g, every) {
  const n = g.userData.ring;
  const from = ['position', 'normal', 'uv'].map((k) => g.attributes[k]);
  const to = from.map(() => []);
  const index = [];
  const p = from[0].array;
  for (let ring = 0; ring < from[0].count; ring += 2 * n) {
    let far = 0;
    for (let i = ring * 3; i < (ring + n) * 3; i += 3) far = Math.max(far, Math.hypot(p[i + n * 3] - p[i], p[i + n * 3 + 1] - p[i + 1], p[i + n * 3 + 2] - p[i + 2]));
    const cuts = Math.max(1, Math.round(far / every));
    const base = to[0].length / 3;
    for (let k = 0; k <= cuts; k++) {
      from.forEach(({ array, itemSize: m }, j) => {
        for (let i = ring * m; i < (ring + n) * m; i++) to[j].push(array[i] + ((array[i + n * m] - array[i]) * k) / cuts);
      });
      if (k < cuts) for (let v = base + k * n; v < base + (k + 1) * n - 1; v++) index.push(v, v + n + 1, v + 1, v, v + n, v + n + 1);
    }
  }
  const out = new THREE.BufferGeometry();
  ['position', 'normal', 'uv'].forEach((k, j) => out.setAttribute(k, new THREE.Float32BufferAttribute(to[j], from[j].itemSize)));
  out.setIndex(index);
  return out;
}

/** Give a shape vertices in between and move them all: a wavy rim, dents, and the finish's own depth. */
export function knead(g, p) {
  const { wave, rough = 0, deep = 0, finish = 'cast', grain = 1, seed = 1 } = p;
  g.computeBoundingSphere();
  g = g.userData.ring ? slice(g, step(p)) : new TessellateModifier(Math.max(0.45, g.boundingSphere.radius / 20), 16).modify(g); // a mountain more coarsely, or it would use up the triangles of a whole table
  if (wave || rough) {
    const at = g.attributes.position;
    const v = new THREE.Vector3();
    let wide = 0;
    for (let i = 0; i < at.count; i++) wide = Math.max(wide, Math.hypot(at.getX(i), at.getZ(i)));
    const dent = (s) => rough * (noise3(v.x * 1.3 + 40, v.y * 1.3 + 40, v.z * 1.3 + 40, seed + s) - 0.5);
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      const up = wave ? wave[1] * (Math.hypot(v.x, v.z) / wide) ** 4 * Math.cos(wave[0] * Math.atan2(v.z, v.x)) : 0;
      at.setXYZ(i, v.x + dent(0), v.y + dent(20) + up, v.z + dent(40));
    }
    g = toCreasedNormals(g, 0.9);
  }
  return deep ? displace(g, finish, { deep, scale: grain }) : g;
}

/** A piece's drawings as a relief as big as the piece, whose middle is at x, y. */
function drawing(view, marks, finish, [x, y, w, h]) {
  const paint = (pick) => (c) => {
    c.translate(-x, y);
    for (const m of marks) {
      c.fillStyle = pick(m);
      const [mx, my] = m.at || [0, 0];
      if (m.text) label(c, m.text, mx, -my, m.size, { fit: w * 0.8 }); // it never runs off its piece
      else emblem(c, m.emblem, mx, -my, m.size);
    }
  };
  return view.relief(`toy:${JSON.stringify([marks, finish, x, y, w, h])}`, { w, h, deep: 0.13, soft: 0.03, hollow: 0.85, finish, colour: marks.some((m) => m.ink) ? paint((m) => m.ink || '#fff') : null }, paint((m) => (m.cut ? '#000' : '#fff')));
}

/** How dark every vertex is: hollows and dents catch less light. */
export function shades(g, { grooves: cut, rough }) {
  const p = g.attributes.position;
  return Float32Array.from({ length: p.count }, (_, i) => {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const groove = cut && y > (cut.from ?? -99) && y < (cut.to ?? 99) ? 0.5 - 0.5 * Math.cos(cut.n * Math.atan2(z, x)) : 0;
    return (1 - 0.4 * groove) * (rough ? 0.78 + 0.22 * noise3(x * 2 + 60, y * 2 + 60, z * 2 + 60, 7) : 1);
  });
}
/** The colour of every vertex: `foot` below, `top` above, times its shade. */
export function tint(g, top, foot, shade) {
  const p = g.attributes.position;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.lerpColors(foot, top, (p.getY(i) - min.y) / (max.y - min.y || 1)).multiplyScalar(shade[i]).toArray(out, i * 3);
  return out;
}

/** Make the pieces and sort them by what they are made of. `to`: where the toy is, if they don't move with it. */
function pile(view, pieces, piles = new Map(), to = new THREE.Matrix4()) {
  for (const one of (pieces || []).flatMap((p) => (p.mirror ? [p, { ...p, at: p.at && [-p.at[0], p.at[1], p.at[2]], rot: p.rot && [p.rot[0], -p.rot[1], -p.rot[2]], points: p.points?.map(([x, ...rest]) => [-x, ...rest]) }] : [p]))) {
    const [at, rot] = [one.at || [0, 0, 0], one.rot || [0, 0, 0]];
    const own = place([at[0], at[2], -at[1]], [rot[0] || 0, rot[2] || 0, -(rot[1] || 0)]);
    const n = clamp(one.around || 1, 1, 72);
    const spots = Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeRotationY((i * TAU) / n).multiply(own));
    if (one.shape === 'flame') continue; // see build()
    if (one.shape === 'screw') {
      for (const m of spots) { const p = new THREE.Vector3(); const q = new THREE.Quaternion(); m.premultiply(to).decompose(p, q, new THREE.Vector3()); view.fasten('screw', p, [].concat(one.size ?? 0.26)[0], q); }
      continue;
    }
    let g = (SHAPES[one.shape] || SHAPES.sphere)([].concat(one.size ?? 1), one);
    if (one.wave || one.rough || one.deep) g = knead(g, one);
    const { roughness = 0.4, metalness = 0, emissive, glow = 0.8, opacity, grain, finish = metalness > 0.5 ? 'chrome' : 'plastic' } = one;
    let relief = null;
    if (one.relief && view.pbrOn) {
      const flat = one.shape === 'plate';
      seenFrom(g, flat ? 'top' : 'front');
      const { min, max } = g.boundingBox;
      relief = drawing(view, [].concat(one.relief), finish, [min.x + max.x, flat ? -min.z - max.z : min.y + max.y, 2 * (max.x - min.x), 2 * (flat ? max.z - min.z : max.y - min.y)].map((v) => Math.round(v * 500) / 1000));
    }
    const key = JSON.stringify([roughness, metalness, emissive, glow, opacity, grain, finish, relief && relief.map.uuid]);
    if (!piles.has(key)) {
      const mat = view.mat({ color: '#fff', roughness, metalness, emissive, emissiveIntensity: glow, opacity, finish, grain }, { vertexColors: true, relief });
      mat.color.set('#fff'); // the pieces bring their own
      piles.set(key, { mat, list: [] });
    }
    const [top, foot] = [one.color || '#ffffff', one.fade || one.color || '#ffffff'].map((color) => view.mat({ color }).color); // mat() tones white down for this table's light
    const shade = shades(g, one);
    spots.forEach((m, i) => {
      const copy = (i < n - 1 ? g.clone() : g).applyMatrix4(m);
      const color = tint(copy, top, foot, shade);
      piles.get(key).list.push([copy.applyMatrix4(to), color]);
    });
  }
  return piles;
}

/** One mesh per pile. */
function meshes(piles) {
  return [...piles.values()].map(({ mat, list }) => {
    const color = new Float32Array(list.reduce((n, [, c]) => n + c.length, 0));
    let n = 0;
    for (const [, c] of list) { color.set(c, n); n += c.length; }
    const mesh = new THREE.Mesh(merge(list.map(([g]) => [g])), mat);
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    mesh.castShadow = mesh.receiveShadow = !mat.transparent;
    return mesh;
  });
}

/** A figure made of such pieces, standing on 0, 0, 0, for a part that wears one. */
export const figure = (view, parts) => { const g = new THREE.Group(); g.add(...meshes(pile(view, parts))); return g; };

export default {
  build(view, root) {
    const still = new Map();
    const figures = new Map(); // two of the same share everything
    for (const def of view.layout.toys) {
      const g = new THREE.Group();
      g.position.copy(view.P(def.x, def.y, def.z ?? 0));
      g.rotation.order = 'XZY'; // it turns first and tips over then
      pile(view, def.base, still, place(g.position));
      const key = JSON.stringify(def.parts);
      if (!figures.has(key)) figures.set(key, meshes(pile(view, def.parts)));
      for (const m of figures.get(key)) g.add(m.clone());
      for (const p of [...(def.base || []), ...(def.parts || [])]) if (p.shape === 'flame') g.add(torch(view, p));
      root.add(g);
      view.dyn.toys.push({ g, def, phys: view.physics.toys.find((x) => x.def.id === def.id) });
    }
    for (const m of meshes(still)) root.add(m);
  },
  update(view, { t, gt }) {
    for (const { g, def, phys } of view.dyn.toys) {
      const since = phys ? gt - phys.hitT : -1;
      const hit = since >= 0 && since < 1.2 ? Math.exp(-since * 4.5) * Math.sin(since * 26) * 0.4 * (phys.power || 1) : 0; // away from the ball, then to and fro
      const sway = def.spin ? 0 : Math.sin(t * 2 + g.position.x) * 0.02; // a figure on a spring never quite stands still
      g.rotation.set(sway - (phys?.ny || 0) * hit, t * (def.spin || 0), -(phys?.nx || 0) * hit);
      g.position.y = (def.z ?? 0) + (def.r || 0) * Math.abs(hit); // it rocks on its edge, not through the table
    }
  },
};
