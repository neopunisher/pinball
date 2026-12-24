// Ski jumps: a painted flap on a hinge, pressed up to a lip, and behind it perhaps a basket: a wire hoop on a clear board, held
// up by a steel post, with a net, or with a clear tube that leads down through the wood into a ride.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { outline, HIGH, POLE, WIRE } from '../../core/elements/jumps.js';
import { HARDWARE, box, merge, outline as shape, place, plate, rod, seenFrom, turned } from '../detail.js';
import { emblem } from '../draw.js';
import { PLY, bezel, mesh, painted, printed, sawn } from './bowls.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** The flap in its own frame: x along the way it is taken, y up, -z to the left. top(u): how high it is there. */
function flap(view, c, p, top) {
  const pal = view.skin.palette;
  const long = p[3][0];
  const [l, w] = [long / 2, c.w / 2];
  const g = plate(shape(p), c.h, { round: 0.12, steps: 2 });
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, (position.getY(i) / c.h) * Math.max(0.05, top(position.getX(i))));
  // as many arrows as there is room for between the rivets and the lip, and not longer than that
  const size = Math.min(c.w, 1.9 * (c.len - 1.2));
  const room = long - 1.95 - 0.4 * size;
  const many = Math.max(1, Math.min(3, 1 + Math.floor(room / (0.22 * size))));
  const chevrons = (g) => {
    for (let i = 0; i < many; i++) {
      const u = 0.9 - l + (many > 1 ? (room * i) / (many - 1) : room / 2);
      g.beginPath();
      for (const [a, b] of [[0, 0.31], [0.13, 0.31], [0.4, 0], [0.13, -0.31], [0, -0.31], [0.27, 0]]) g.lineTo(u + a * size, b * size);
      g.fill();
    }
  };
  const lip = (g, back) => { g.beginPath(); for (const [u, v] of [[c.len - back, -w], [long, -w], [long, w], [c.len - back, w], [long - back, 0]]) g.lineTo(u - l, v); g.closePath(); };
  const paint = printed(view, { roughness: 0.35, clearcoat: 0.5 }, `jump:${pal.bg1}:${pal.bg2}:${pal.accent}:${pal.accent2}:${pal.text}:${c.w}:${c.len}:${long.toFixed(2)}`, { w: long, h: c.w, deep: 0.1, soft: 0.035, level: 0.5, hollow: 0.6, worn: 0.35 }, (g) => {
    const rise = g.createLinearGradient(-l, 0, l, 0); // lighter the higher it is
    rise.addColorStop(0, pal.bg2);
    rise.addColorStop(1, pal.bg1);
    g.fillStyle = rise;
    g.fillRect(-l, -w, 2 * l, 2 * w);
    g.fillStyle = pal.accent;
    chevrons(g);
    g.fillStyle = pal.accent2;
    for (const s of [-1, 1]) g.fillRect(-l, s * (w - 0.18) - 0.18, 2 * l, 0.36);
    g.save(); // warning stripes along the lip
    lip(g, 0.8);
    g.clip();
    g.fillStyle = pal.text;
    g.fillRect(-l, -w, 2 * l, 2 * w);
    g.fillStyle = '#15151a';
    for (let v = -w - 2; v < w + 2; v += 0.9) { g.beginPath(); for (const [a, b] of [[l - 3, v], [l, v + 1.2], [l, v + 1.65], [l - 3, v + 0.45]]) g.lineTo(a, b); g.fill(); }
    g.restore();
  }, (g) => {
    g.fillStyle = '#6e6e6e'; // ribs across it, for grip
    for (let u = -l + 0.5; u < l; u += 0.4) g.fillRect(u, -w + 0.36, 0.16, 2 * w - 0.72);
    g.fillStyle = '#fff';
    chevrons(g);
    for (const s of [-1, 1]) g.fillRect(-l, s * (w - 0.18) - 0.18, 2 * l, 0.36);
    lip(g, 0.8);
    g.fill();
  });
  return mesh(seenFrom(toCreasedNormals(g, 0.6), 'top', [long, c.w]), paint);
}

/** The net: strings that cross, 1 cm long so that it can be stretched. */
function net(r) {
  const strings = [];
  for (let i = 0; i < 14; i++) {
    for (const s of [-1, 1]) {
      const at = (k) => { const a = ((i + s * k) * TAU) / 14; const q = r * (1 - 0.28 * Math.sqrt(k)); return V(q * Math.cos(a), -k, q * Math.sin(a)); };
      strings.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0), at(0.5), at(1)]), 3, 0.045, 4)]);
    }
  }
  return merge(strings);
}

/** The board, clear with a printed frame. Its face looks back at the jump. The tube under the hoop is of the same plastic. */
function board(view, k, to) {
  const pal = view.skin.palette;
  const [wide, tall] = [2 * k.r + 2, HIGH + 0.3];
  const [w, h] = [wide / 2, tall / 2];
  const map = painted(wide, tall, (g) => {
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(-w, -h, wide, tall);
    g.strokeStyle = pal.accent2;
    g.lineWidth = 0.6;
    g.strokeRect(-w + 0.3, -h + 0.3, wide - 0.6, tall - 0.6);
    g.strokeStyle = pal.text;
    g.lineWidth = 0.3;
    g.strokeRect(-0.45 * w, 0.05, 0.9 * w, h - 1);
    g.fillStyle = pal.accent;
    emblem(g, view.emblem, 0, -0.42 * h, 0.28 * h);
  });
  const sheet = box(0.24, tall, wide, 0.1, 1);
  const { position: p, normal: n, uv } = sheet.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, ...(n.getX(i) < -0.7 ? [0.5 + p.getZ(i) / wide, 0.5 + p.getY(i) / tall] : [0.02, 0.5])); // behind the print, all rim
  const tube = turned([[k.r + 0.1, 0.05], [k.r + 0.1, k.z - 0.1], [k.r, k.z - 0.1], [k.r, 0.05]], { round: 0, seg: 36 });
  for (let i = 0; i < tube.attributes.uv.count; i++) tube.attributes.uv.setXY(i, 0.15, 0.5); // a spot without print
  const g = merge([[sheet, place([k.r + 0.52, k.z + h - 0.3, 0])], ...(to ? [[tube]] : [])]);
  // the tube is clearer than the board: you look through two walls of it, and down into the hole
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(4 * g.attributes.position.count).map((_, i) => (i % 4 < 3 || i < 4 * p.count ? 1 : 0.3)), 4));
  const mat = view.mat({ color: '#ffffff', roughness: 0.15, emissive: '#ffffff' }, { map, emissiveMap: map, vertexColors: true, transparent: true, depthWrite: false });
  mat.userData.ownMap = true;
  return mesh(g, mat, false);
}

/** What you see down in the hole under a basket: a ring of light below the wood, and the dark. */
function shaft(view, r) {
  const g = turned([[r, PLY], [r - 0.12, PLY - 0.07], [r - 0.12, PLY - 0.23], [r - 0.02, PLY - 0.3], [r - 0.05, -2.6], [r - 0.1, -4.4], [0, -4.4]], { round: 0, seg: 36 });
  const { position: p } = g.attributes;
  const glow = new THREE.Color(view.skin.palette.accent2);
  const at = new THREE.Color();
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => {
    const y = p.getY(i);
    return at.copy(glow).multiplyScalar(y > PLY - 0.25 ? 1.1 : 0.35 * Math.max(0, 1 + (y - PLY + 0.3) / 2.4) ** 2).toArray();
  }).flat(), 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

export default {
  build(view, it, root) {
    const c = it.cfg;
    const steel = view.stock('rail', 'chrome');
    const p = outline(c);
    const top = (u) => (c.h * u) / c.len;

    // --- the flap, a bead of steel around its edge, its hinge and two rivets
    const wedge = new THREE.Group();
    wedge.position.copy(view.P(c.x, c.y, 0.01));
    wedge.rotation.y = c.angle;
    const tilt = Math.atan(c.h / c.len);
    const w = c.w / 2;
    wedge.add(flap(view, c, p, top), mesh(merge([
      [rod([1, 2, 3, 4, 0].map((i) => V(Math.max(0, p[i][0] - 0.07), top(p[i][0]) - 0.03, -p[i][1] * (1 - 0.14 / c.w))), 0.07, { seg: 6, bend: 0.1 })],
      [rod([V(0, -0.02, -w - 0.2), V(0, -0.02, w + 0.2)], 0.12, { seg: 8 })],
      ...[-1, 1].map((s) => [HARDWARE.rivet.shape().scale(0.17, 0.17, 0.17), place([0.55, top(0.55), s * (w - 0.75)], [0, 0, tilt])]),
    ]), steel));
    root.add(wedge);
    if (!it.basket) return { wedge };

    // --- the basket
    const k = it.basket;
    const at = place(view.P(k.x, k.y), [0, c.angle, 0]);
    const put = (x, y, z = 0, turn = null) => at.clone().multiply(place([x, y, z], turn));
    const post = k.r + 1; // where the pole stands
    const tall = k.z + HIGH * 0.7;
    view.still(turned([[0, 0], [POLE + 0.5, 0], [POLE + 0.42, 0.14, 0.05], [POLE, 0.24, 0.1], [POLE, tall, 0.2], [0, tall + 0.05]], { seg: 20, steps: 1 }), steel, put(post, 0));
    for (const h of [0.25, 0.6]) {
      view.still(box(0.16, 0.5, 2.6, 0.05, 1), steel, put(k.r + 0.7, k.z + HIGH * h));
      for (const s of [-1, 1]) {
        const m = put(k.r + 0.77, k.z + HIGH * h, s * 0.95, [0, 0, -Math.PI / 2]);
        view.fasten('acorn', new THREE.Vector3().setFromMatrixPosition(m), 0.13, new THREE.Quaternion().setFromRotationMatrix(m));
      }
    }
    view.still(box(0.6, 0.16, 1.1, 0.05, 1), steel, put(k.r + 0.25, k.z)); // carries the hoop
    const stand = new THREE.Group();
    stand.applyMatrix4(at);
    const face = board(view, k, c.to);
    const hoop = new THREE.Group();
    hoop.position.y = k.z;
    const ring = Array.from({ length: 32 }, (_, i) => V(k.r * Math.cos((i * TAU) / 32), 0, k.r * Math.sin((i * TAU) / 32)));
    hoop.add(mesh(rod(ring, WIRE, { closed: true, bend: 0, seg: 8 }), view.stock('target')));
    let strings = null;
    if (c.to) {
      stand.add(shaft(view, k.r));
      sawn(view, k.x, k.y, k.r);
      bezel(view, k.x, k.y, k.r, 4);
    } else hoop.add((strings = mesh(net(k.r - 0.05), view.mat({ color: '#f4f4f4', roughness: 0.9 }))));
    stand.add(face, hoop);
    root.add(stand);
    return { wedge, hoop, net: strings, board: face.material };
  },
  update(view, it, n, dt) {
    n.wedge.scale.y = Math.max(0.01, it.level);
    if (!n.hoop) return;
    const since = view.physics.time - it.scoredT;
    const k = since < 1 ? Math.exp(-since * 5) : 0;
    n.hoop.rotation.z = -0.12 * k * Math.cos(since * 30); // the hoop nods as the ball goes through
    n.board.emissiveIntensity = 0.12 + 1.2 * k;
    if (!n.net) return;
    // the net swings up with the ball, and lies over one that rolls along under it
    let low = 1.2 + 0.7 * k * Math.sin(since * 22);
    for (const b of view.physics.balls) if (Math.abs(b.x - it.basket.x) < it.basket.r && Math.abs(b.y - it.basket.y) < it.basket.r && b.z < it.basket.z) low = 0.35;
    n.net.scale.y += (low - n.net.scale.y) * Math.min(1, dt * 25);
  },
};
