// Vines: a stem that is drawn exactly as long as the physics has it, and as thick: a tube along its course that is bright
// green at the tip and thickens into brown wood behind it, so that a player sees what a ball can cut: three strands that wind
// round each other. Leaves unfold along it as it grows, two rows to the sides and one on its back, and shake where it is
// struck. It puts out tendrils that curl, or thorns if it is a bramble. A bud leads the way. At the end of its
// path the bud opens: two whorls of petals around a seed head that glows, and a hit scatters the seeds. What is cut off falls
// as leaves; a frost turns everything pale and brittle.
//   thorny   true: a bramble, with thorns instead of tendrils and smaller leaves
//   colors   [leaf, flower] of one vine, default ['#3fae5a', '#ff4fa3']. In physics.json, "vines": { "colors": [...] } for all
import * as THREE from 'three';
import { frostOf, half, spot } from '../../core/elements/vines.js';
import { rock } from '../detail.js';

const COLORS = ['#3fae5a', '#ff4fa3'];
const SIDES = 12; // of the stem
const STRANDS = 3; // that wind round each other, so deep:
const DEEP = 0.15;
const EVERY = 0.5; // cm from ring to ring
const GAP = 1.15; // cm from leaf to leaf
const UNFOLD = 3.6; // cm behind the tip a leaf is full grown
const SPURS = 1.9; // cm from tendril to tendril, or thorn to thorn
const OUTER = 7; // petals
const INNER = 5;
const ICE = new THREE.Color('#cfe8ff');
const WOOD = new THREE.Color('#8a5c34');
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YZX');
const V = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();
const ROUND = Array.from({ length: SIDES }, (_, j) => { const a = (j / SIDES) * Math.PI * 2; return [Math.cos(a), Math.sin(a), Math.cos(STRANDS * a), Math.sin(STRANDS * a)]; });
const at = [0, 0, 0, 0];
const ease = (k) => k * k * (3 - 2 * k);
const clamp = (x) => Math.max(0, Math.min(1, x));
/** Lays the pattern of a finish over a shape that has none yet: as seen from above. */
const spread = (g) => {
  const p = g.attributes.position;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getZ(i)]).flat(), 2));
  return g;
};
/** A number between 0 and 1 that is always the same for the same i. */
const dice = (i, salt = 0) => { const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * A blade that lies along +x, 1 long: pointed, folded along its midrib, its edges a little wavy, arched so that the tip hangs.
 * wide: how broad it is. notch: a petal has a dent in its tip. cup: how far its edges are raised.
 */
function blade({ wide = 0.3, cup = 0.12, arch = 0.16, notch = 0, steps = 7, colors }) {
  const pos = [];
  const col = [];
  const idx = [];
  const [rib, edge, base] = colors.map((c) => new THREE.Color(c));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const w = wide * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.8) * (1 - 0.15 * notch * u);
    const y = arch * Math.sin(Math.PI * u) - 0.55 * arch * u * u;
    for (let j = -2; j <= 2; j++) {
      const v = j / 2;
      const dent = notch * 0.12 * Math.max(0, u - 0.8) * (1 - Math.abs(v)) * 5;
      pos.push(u - dent, y + cup * Math.abs(v) * Math.abs(v) * (w / wide || 0) + 0.015 * Math.sin(u * 19 + v * 2), v * w);
      C.copy(Math.abs(j) === 2 ? edge : j ? edge.clone().lerp(rib, 0.45) : rib).lerp(base, Math.pow(1 - u, 3));
      col.push(C.r, C.g, C.b);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < 4; j++) {
    const a = i * 5 + j;
    idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return spread(g);
}

/** A bud, pointing along +x from 0: a drop with three sepals that clasp it. */
function budShape(leaf, flower) {
  const pos = [];
  const col = [];
  const idx = [];
  const [green, pink] = [new THREE.Color(leaf), new THREE.Color(flower)];
  const rings = 9;
  const sides = 9;
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    const r = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.6)), 0.9) * (1 - 0.35 * u);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const sepal = 0.5 + 0.5 * Math.cos(3 * a + u * 1.5); // three sepals, twisted a little
      const out = r * (1 + 0.16 * sepal * (1 - u));
      pos.push(u * 1.15, out * Math.sin(a), out * Math.cos(a));
      C.copy(green).multiplyScalar(0.75 + 0.35 * sepal).lerp(pink, clamp((u - 0.35 - 0.3 * sepal) * 2.6));
      col.push(C.r, C.g, C.b);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const [a, b] = [i * sides + j, i * sides + ((j + 1) % sides)];
    idx.push(a, a + sides, b, b, a + sides, b + sides);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return spread(g);
}

/** The seed head in the middle of a flower: a dome of seeds, and a ring of stamens around it. Its middle is at 0, 1 is its radius. */
function headShape() {
  const dome = new THREE.SphereGeometry(0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const p = dome.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const bump = 1 + 0.09 * Math.sin(p.getX(i) * 40) * Math.sin(p.getZ(i) * 40);
    p.setXYZ(i, p.getX(i) * bump, p.getY(i) * bump * 0.8, p.getZ(i) * bump);
  }
  const bits = [dome];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    const s = new THREE.SphereGeometry(0.07, 6, 4);
    s.translate(0.5 * Math.cos(a), 0.2 + 0.05 * (i % 2), 0.5 * Math.sin(a));
    const stalk = new THREE.CylinderGeometry(0.018, 0.024, 0.34, 4, 1);
    stalk.rotateZ(-0.9).rotateY(-a).translate(0.39 * Math.cos(a), 0.1, 0.39 * Math.sin(a));
    bits.push(s, stalk);
  }
  const pos = [];
  const nor = [];
  const idx = [];
  for (const b of bits) {
    const base = pos.length / 3;
    pos.push(...b.attributes.position.array);
    nor.push(...b.attributes.normal.array);
    idx.push(...Array.from(b.index.array, (i) => i + base));
    b.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return spread(g);
}

/** A tendril that curls up like a spring and gets thinner, from 0 along +x. */
function tendrilShape() {
  const pts = Array.from({ length: 26 }, (_, i) => {
    const u = i / 25;
    const a = u * u * Math.PI * 4.4;
    const r = 0.3 * (1 - 0.72 * u);
    return new THREE.Vector3(0.95 * (1 - Math.pow(1 - u, 3)) + r * Math.sin(a) * u, 0.5 * u + r * (1 - Math.cos(a)) * 1.1, 0.35 * u * Math.sin(a * 0.5));
  });
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.05, 5);
  const p = g.attributes.position;
  const c = new THREE.Vector3();
  for (let i = 0; i <= 30; i++) { // thinner towards its end
    c.set(0, 0, 0);
    for (let j = 0; j < 5; j++) c.add(V.fromBufferAttribute(p, i * 6 + j));
    c.multiplyScalar(0.2);
    for (let j = 0; j < 6; j++) { V.fromBufferAttribute(p, i * 6 + j).sub(c).multiplyScalar(1.15 - 0.85 * (i / 30)).add(c); p.setXYZ(i * 6 + j, V.x, V.y, V.z); }
  }
  g.computeVertexNormals();
  return spread(g);
}
/** A thorn: broad at its foot, and hooked back. */
function thornShape() {
  const g = new THREE.ConeGeometry(0.2, 0.8, 6, 5);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getY(i) / 0.8 + 0.5; p.setXYZ(i, p.getX(i) * (1 + 0.7 * (1 - u) * (1 - u)) - 0.3 * u * u, p.getY(i) + 0.36, p.getZ(i) * 0.7); }
  g.rotateZ(-Math.PI / 2); // along +x
  g.computeVertexNormals();
  return spread(g);
}

/** What all vines of a table share: every leaf and every petal in one go each, and what they are made of. */
class Rig {
  constructor(view, root) {
    const all = (this.all = view.physics.el.vines);
    const named = all[0].cfg.colors || [];
    this.hues = all.map((it) => [new THREE.Color(it.def.colors?.[0] || named[0] || COLORS[0]), new THREE.Color(it.def.colors?.[1] || named[1] || COLORS[1])]);
    this.stem = view.mat({ color: '#ffffff', roughness: 0.62 }, { vertexColors: true });
    this.leaf = view.mat({ color: '#ffffff', roughness: 0.5 }, { vertexColors: true, side: THREE.DoubleSide });
    this.petal = view.mat({ color: '#ffffff', roughness: 0.42, emissive: '#ffffff', emissiveIntensity: 0.05 }, { vertexColors: true, side: THREE.DoubleSide });
    this.head = view.mat({ color: '#ffe36a', roughness: 0.5, emissive: '#ffd23a', emissiveIntensity: 1.5 });
    this.knot = view.mat({ color: '#3a2a18', roughness: 0.95 }, {}, 'bark');
    // where every leaf sits: so far from the root, on which side, how big, and a turn of its own
    this.spots = all.map((it, v) => {
      const list = [];
      for (let i = 0; i < 5; i++) list.push({ s: 0, side: 0, yaw: (i / 5) * Math.PI * 2 + dice(v, 3), size: 1.8 + 0.7 * dice(i, v), roll: 0, root: true });
      for (let i = 0, s = 0.8; s < it.way.total - 0.3; i++, s += GAP * (0.8 + 0.4 * dice(i, v))) list.push({ s, side: [1, -1, 0][i % 3], yaw: 0.5 * (dice(i, v + 5) - 0.5), size: (1.9 + 1.2 * dice(i, v + 9)) * (it.def.thorny ? 0.72 : 1), roll: 0.6 * (dice(i, v + 2) - 0.5) });
      return list;
    });
    this.spurs = all.map((it, v) => Array.from({ length: Math.max(0, Math.floor((it.way.total - 1.6) / (it.def.thorny ? 0.62 * SPURS : SPURS))) }, (_, i) => {
      const s = 1.3 + i * (it.def.thorny ? 0.62 * SPURS : SPURS) + 0.5 * dice(i, v + 11);
      return { s, side: dice(i, v + 12) > 0.5 ? 1 : -1, yaw: 0.9 * (dice(i, v + 13) - 0.5), up: it.def.thorny ? 0.2 + 1.1 * dice(i, v + 14) : 0.3 + 0.5 * dice(i, v + 14), size: it.def.thorny ? 0.75 + 0.35 * dice(i, v + 15) : 0.75 + 0.5 * dice(i, v + 15) };
    }));
    this.pins = [false, true].map((thorny) => {
      const n = all.reduce((sum, it, v) => sum + (!!it.def.thorny === thorny ? this.spurs[v].length : 0), 0);
      if (!n) return null;
      const m = new THREE.InstancedMesh(thorny ? thornShape() : tendrilShape(), view.mat(thorny ? { color: '#c9a06a', roughness: 0.4 } : { color: '#8ed06a', roughness: 0.5 }, thorny ? {} : { side: THREE.DoubleSide }), n);
      m.castShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(m);
      return m;
    });
    const pin = [0, 0];
    this.pinned = all.map((it, v) => { const k = it.def.thorny ? 1 : 0; const from = pin[k]; pin[k] += this.spurs[v].length; return from; });
    const leaves = this.spots.reduce((n, l) => n + l.length, 0);
    const blooms = all.filter((it) => it.cfg.flower > 0).length;
    this.leaves = new THREE.InstancedMesh(blade({ wide: 0.42, colors: ['#9be28a', '#ffffff', '#2c6a35'] }), this.leaf, leaves);
    this.petals = new THREE.InstancedMesh(blade({ wide: 0.38, cup: 0.2, arch: 0.22, notch: 1, colors: ['#ffd0e6', '#ffffff', '#fff2b0'] }), this.petal, Math.max(1, blooms * (OUTER + INNER)));
    for (const m of [this.leaves, this.petals]) {
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    this.petals.visible = blooms > 0;
    M.makeScale(0, 0, 0);
    for (let i = 0; i < this.petals.count; i++) this.petals.setMatrixAt(i, M);
    let n = 0;
    let p = 0;
    this.first = all.map((it, v) => { const from = [n, p]; n += this.spots[v].length; if (it.cfg.flower > 0) p += OUTER + INNER; return from; });
    // each leaf in a green of its own; the petals in their vine's colour, paler towards the middle
    all.forEach((it, v) => {
      const [leaf, flower] = this.hues[v];
      this.spots[v].forEach((l, i) => this.leaves.setColorAt(this.first[v][0] + i, C.copy(leaf).multiplyScalar(0.75 + 0.5 * dice(i, v + 7)).lerp(WOOD, l.root ? 0.35 : 0)));
      if (it.cfg.flower > 0) for (let i = 0; i < OUTER + INNER; i++) this.petals.setColorAt(this.first[v][1] + i, i < OUTER ? C.copy(flower).multiplyScalar(1.25) : C.copy(flower).lerp(new THREE.Color('#ffffff'), 0.5).multiplyScalar(1.4));
    });
    this.frost = 0;
    root.add(this.leaves, this.petals);
  }
}

/** The stem of one vine: rings of vertices along its whole course, which update() places as far as it has grown. */
function stemShape(it) {
  const rings = Math.ceil(it.way.total / EVERY) + 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((rings * SIDES + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((rings * SIDES + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array((rings * SIDES + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: rings * SIDES + 1 }, (_, i) => [(i % SIDES) / SIDES, Math.floor(i / SIDES) * EVERY * 0.2]).flat(), 2));
  const idx = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < SIDES; j++) {
    const [a, b] = [i * SIDES + j, i * SIDES + ((j + 1) % SIDES)];
    idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
  }
  for (let j = 0; j < SIDES; j++) idx.push((rings - 1) * SIDES + ((j + 1) % SIDES), (rings - 1) * SIDES + j, rings * SIDES); // and a point at its end
  g.setIndex(idx);
  return { g, rings };
}

export default {
  build(view, it, root) {
    const rig = (view.dyn.vines ||= new Rig(view, root));
    const v = rig.all.indexOf(it);
    const [leaf, flower] = rig.hues[v];
    const { g, rings } = stemShape(it);
    const stem = new THREE.Mesh(g, rig.stem);
    stem.castShadow = stem.receiveShadow = true;
    stem.frustumCulled = false;
    const bud = new THREE.Mesh((view.dyn.vineBud ||= new Map()).get(v) || budShape(leaf, flower), rig.leaf);
    view.dyn.vineBud.set(v, bud.geometry);
    bud.castShadow = true;
    const [rx, ry] = it.way.pts[0];
    const knot = new THREE.Mesh(rock(1.5, 0.7, 1.3, 3 + v, { detail: 2, rough: 0.5 }), rig.knot);
    knot.position.copy(view.P(rx, ry, 0.16));
    knot.rotation.y = v * 1.7;
    knot.castShadow = knot.receiveShadow = true;
    root.add(stem, bud, knot);
    let head = null;
    if (it.cfg.flower > 0) {
      head = new THREE.Mesh((view.dyn.vineHead ||= headShape()), rig.head);
      head.position.copy(view.P(it.ex, it.ey, 0.5));
      head.visible = false;
      root.add(head);
    }
    return { rig, v, stem, rings, bud, head, leaf, flower, drawn: -1, ripe: -1, len: -1, k: -1, frost: -1, cutT: it.cutT, seedT: it.seedT, state: it.state, still: false, green: leaf.clone().multiplyScalar(1.6).lerp(new THREE.Color('#e0ff5a'), 0.6), wood: WOOD.clone().lerp(leaf, 0.12) };
  },
  update(view, it, n, dt, t) {
    const { rig, v } = n;
    const ph = view.physics;
    const now = ph.time;
    const c = it.cfg;
    const { way } = it;
    if (v === 0) { // once a frame: the frost comes quickly and goes slowly
      const want = now < frostOf(ph).until ? 1 : 0;
      rig.frost += Math.max(-dt / 0.8, Math.min(dt / 0.25, want - rig.frost));
      for (const m of [rig.stem, rig.leaf]) { m.emissive.copy(ICE); m.emissiveIntensity = 0.55 * rig.frost; }
    }
    // what has just happened to it
    if (it.cutT !== n.cutT) {
      n.cutT = it.cutT;
      const frozen = rig.frost > 0.5;
      for (let s = it.cutS; s <= it.cutLen; s += 1.6) {
        spot(way, s, at);
        view.fx.burst(at[0], at[1], { count: frozen ? 7 : 5, color: frozen ? '#e6f4ff' : n.leaf, speed: 42, up: 70, life: 0.7, size: 0.34, z: 1.1, gravity: frozen ? 1 : 0.45 });
      }
      spot(way, it.cutS, at);
      view.fx.ring(at[0], at[1], { color: frozen ? ICE : n.green, radius: 3.2, dur: 0.3, width: 0.16 });
    }
    if (it.seedT !== n.seedT) {
      n.seedT = it.seedT;
      view.fx.burst(it.ex, it.ey, { count: 34, color: '#ffe36a', speed: 85, up: 120, life: 0.9, size: 0.26, z: 1.4, gravity: 0.5 });
      view.fx.burst(it.ex, it.ey, { count: 14, color: n.flower, speed: 50, up: 90, life: 0.8, size: 0.4, z: 1.2, gravity: 0.35 });
      view.fx.ring(it.ex, it.ey, { color: n.flower, radius: 7, dur: 0.5, width: 0.2 });
    }
    if (it.state === 'wither' && n.len > it.len + 0.01) { // dry leaves come down where it was
      for (let s = n.len; s > it.len; s -= 2.2) {
        spot(way, s, at);
        view.fx.burst(at[0], at[1], { count: 2, color: '#b08a3c', speed: 22, up: 30, life: 0.8, size: 0.32, z: 1, gravity: 0.3 });
      }
    }
    const shaken = now - it.hitT;
    const shaking = shaken >= 0 && shaken < 0.7;
    const frosted = rig.frost !== n.frost;
    const growing = it.len !== n.len || it.k !== n.k || rig.frost !== n.frost;
    if (!growing && !shaking && n.still) return;
    n.still = !growing && !shaking;
    Object.assign(n, { len: it.len, k: it.k, frost: rig.frost });
    const len = it.len;
    const ripe = it.state === 'bloom' ? ease(it.k) : 0; // in bloom it is wood all the way

    // the stem
    const p = n.stem.geometry.attributes.position;
    const nor = n.stem.geometry.attributes.normal;
    const col = n.stem.geometry.attributes.color;
    n.stem.visible = len > 0.05;
    if (n.stem.visible) {
      // the old wood stays as it is: while it only grows, no more is worked out than what is young
      const same = n.ripe === ripe && !frosted && n.drawn >= 0 && len >= n.drawn;
      const old = same ? Math.max(0, Math.floor((n.drawn - Math.max(c.tender, 5) - 1.5) / EVERY)) : 0;
      Object.assign(n, { drawn: len, ripe });
      for (let i = old; i < n.rings; i++) {
        const s = Math.min(len, i * EVERY);
        const age = len - s;
        spot(way, s, at);
        const full = half(c, age) * (1 + 0.07 * Math.sin(s * 2.3 + v));
        const r = i * EVERY > len ? 0.55 * full : full; // its end is blunt
        const nose = i * EVERY > len ? 0.9 : age < EVERY ? 0.4 : 0; // ... and looks ahead
        const lift = full + 0.16 * (1 + Math.sin(s * 0.8 + v * 2)) * clamp(age / 5) * clamp(s / 2);
        const x = at[0] - view.W / 2;
        const z = view.L / 2 - at[1];
        const [sx, sz] = [at[3], at[2]]; // to its side, in the room's own directions
        const [cx, sx2] = [Math.cos(s * 0.55 + v), Math.sin(s * 0.55 + v)]; // the strands wind round it
        const shade = 0.88 + 0.24 * dice(i, v);
        const woody = Math.max(ripe, clamp((age - c.tender + 0.4) / 0.8));
        C.copy(n.green).lerp(n.wood, woody).multiplyScalar(shade).lerp(ICE, 0.55 * rig.frost);
        for (let j = 0; j < SIDES; j++) {
          const [ca, sa, c3, s3] = ROUND[j];
          const [lobe, dent] = [c3 * cx - s3 * sx2, s3 * cx + c3 * sx2]; // cos and sin of STRANDS times the angle, turned
          const q = r * (1 - 0.35 * DEEP + DEEP * lobe);
          const o = (i * SIDES + j) * 3;
          p.array[o] = x + sx * ca * q;
          p.array[o + 1] = lift + sa * q;
          p.array[o + 2] = z + sz * ca * q;
          const turn = STRANDS * DEEP * dent; // how far the bark leans away from straight out
          const [nc, ns] = [ca - turn * sa, sa + turn * ca];
          const l = 1 / Math.sqrt(1 + turn * turn + nose * nose);
          nor.array[o] = (sx * nc + at[2] * nose) * l;
          nor.array[o + 1] = ns * l;
          nor.array[o + 2] = (sz * nc - at[3] * nose) * l;
          const dark = 0.72 + 0.28 * lobe; // the grooves between them lie in shade
          col.array[o] = C.r * dark;
          col.array[o + 1] = C.g * dark;
          col.array[o + 2] = C.b * dark;
        }
      }
      spot(way, len, at);
      const o = n.rings * SIDES * 3;
      const r = half(c, 0);
      p.array[o] = at[0] - view.W / 2 + at[2] * r;
      p.array[o + 1] = r;
      p.array[o + 2] = view.L / 2 - at[1] - at[3] * r;
      nor.array[o] = at[2];
      nor.array[o + 1] = 0;
      nor.array[o + 2] = -at[3];
      n.green.toArray(col.array, o);
      p.needsUpdate = nor.needsUpdate = col.needsUpdate = true;
    }

    // the leaves: each unfolds as the tip leaves it behind
    const from = rig.first[v][0];
    const sway = view.calm ? 0 : 1;
    rig.spots[v].forEach((l, i) => {
      const grown = l.root ? clamp(0.55 + len / 6) : ease(clamp((len - l.s - 0.2) / UNFOLD));
      if (grown <= 0) { M.makeScale(0, 0, 0); rig.leaves.setMatrixAt(from + i, M); return; }
      // bright where a ball can cut it, dark over the wood, so that one look tells them apart
      const fresh = l.root ? 0 : (1 - ripe) * (1 - clamp((len - l.s - c.tender + 0.4) / 0.8));
      rig.leaves.setColorAt(from + i, C.copy(n.leaf).multiplyScalar(0.45 + 0.3 * dice(i, v + 7)).lerp(WOOD, l.root ? 0.35 : 0.1).lerp(n.green, 0.85 * fresh));
      spot(way, l.s, at);
      const r = l.root ? 0.1 : half(c, len - l.s);
      const along = Math.atan2(at[3], at[2]);
      const shake = shaking && !l.root ? sway * 0.5 * Math.exp(-shaken * 6) * Math.sin(shaken * 46 + i * 1.7) * Math.exp(-Math.abs(l.s - it.hitS) / 4) : 0;
      const spread = l.root ? 0 : l.side * (0.3 + 0.8 * grown);
      E.set(l.roll + shake, along + l.yaw + spread + shake * 0.6, l.root ? 0.16 + 0.1 * dice(i, v) : (l.side ? 0.95 - 0.5 * grown : 1.25 - 0.5 * grown) + shake * 0.5);
      Q.setFromEuler(E);
      const out = l.root ? 0.5 : 0.75 * r;
      V.set(at[0] - view.W / 2 + (l.root ? Math.cos(along + l.yaw) * out : -at[3] * l.side * out), l.root ? 0.12 : r * (l.side ? 1.3 : 1.9), view.L / 2 - at[1] - (l.root ? Math.sin(along + l.yaw) * out : at[2] * l.side * out));
      rig.leaves.setMatrixAt(from + i, M.compose(V, Q, S.setScalar(l.size * grown * (1 - 0.25 * ripe * (l.root ? 0 : 1)))));
    });
    rig.leaves.instanceMatrix.needsUpdate = rig.leaves.instanceColor.needsUpdate = true;

    const pins = rig.pins[it.def.thorny ? 1 : 0];
    if (pins) {
      rig.spurs[v].forEach((l, i) => {
        const grown = ease(clamp((len - l.s - 1) / 3));
        if (grown <= 0) { M.makeScale(0, 0, 0); pins.setMatrixAt(rig.pinned[v] + i, M); return; }
        spot(way, l.s, at);
        const r = half(c, len - l.s);
        E.set(0, Math.atan2(at[3], at[2]) + l.side * (1.25 + l.yaw), l.up);
        Q.setFromEuler(E);
        const out = 0.8 * r * Math.cos(l.up);
        V.set(at[0] - view.W / 2 - at[3] * l.side * out, r * (1 + 0.8 * Math.sin(l.up)) + 0.1, view.L / 2 - at[1] - at[2] * l.side * out);
        pins.setMatrixAt(rig.pinned[v] + i, M.compose(V, Q, S.setScalar(l.size * grown)));
      });
      pins.instanceMatrix.needsUpdate = true;
    }

    // the bud at its tip, which opens at the end of its way
    const open = it.state === 'bloom' ? it.k : 0;
    n.bud.visible = len > 0.05 && open < 0.5;
    if (n.bud.visible) {
      spot(way, len, at);
      const r = half(c, 0);
      n.bud.position.set(at[0] - view.W / 2 - at[2] * 0.1, r + 0.12, view.L / 2 - at[1] + at[3] * 0.1);
      n.bud.rotation.set(0, Math.atan2(at[3], at[2]), 0.3 + 0.9 * open);
      n.bud.scale.setScalar((c.flower > 0 ? 1 : 0.7) * (0.8 + 1.6 * open) * (0.7 + 0.3 * clamp(len / 3)));
    }
    if (!n.head) return;
    n.head.visible = open > 0.25;
    const k = ease(open);
    const R = c.flower;
    n.head.scale.setScalar(R * (0.5 + 0.5 * k));
    n.head.position.y = 0.45 + 0.35 * k;
    const beat = shaking && it.hitS >= way.total ? 0.3 * Math.exp(-shaken * 7) : 0;
    const first = rig.first[v][1];
    for (let i = 0; i < OUTER + INNER; i++) {
      const outer = i < OUTER;
      const a = outer ? (i / OUTER) * Math.PI * 2 + v : ((i - OUTER + 0.5) / INNER) * Math.PI * 2 + v;
      if (open <= 0) { M.makeScale(0, 0, 0); rig.petals.setMatrixAt(first + i, M); continue; }
      const lean = outer ? 1.45 - 1.22 * k : 1.5 - 0.75 * k; // from upright, wrapped round each other, to spread out
      E.set(0.12 * Math.sin(i * 2.4), a + (1 - k) * 0.9, lean + beat);
      Q.setFromEuler(E);
      const inn = 0.2 * R * k;
      V.set(it.ex - view.W / 2 + Math.cos(a) * inn, 0.42 + 0.3 * k + (outer ? 0 : 0.12), view.L / 2 - it.ey - Math.sin(a) * inn);
      rig.petals.setMatrixAt(first + i, M.compose(V, Q, S.setScalar((outer ? 1 : 0.64) * R * (0.45 + 0.55 * k))));
    }
    rig.petals.instanceMatrix.needsUpdate = true;
  },
};
