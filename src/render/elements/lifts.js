// Lift: a big wheel between two trestles. 'ferris': enamelled gondolas with little roofs, white steel, lamps that run round the
// rim. 'mill': a water wheel of oak and mossy iron with buckets. Both dip through the playfield, stand in a low fence with a
// mouth in front and a chute at the back, and the ball is seen all the way.
// Built in the frame of the part: x the way it carries balls, y up, -z to the left of it.
import * as THREE from 'three';
import { LIFT, seat } from '../../core/elements/lifts.js';
import { blockSides } from '../../core/elements/captives.js';
import { box, disc, merge, outline, place, plate, rod, seenFrom, turned } from '../detail.js';
import { emblem, rays, band } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { UP, black, bow, frame, ink, printed } from './captives.js';

const RIM = 1.95; // cm: how far the two rims are from the middle
const TOWER = 2.42; // and the trestles
const BULBS = 24; // on each rim
const Q = Math.PI / 2;
const S = {};
const M = new THREE.Matrix4();
const E = new THREE.Matrix4();
const UPWARD = new THREE.Vector3(0, 1, 0);
const v = (...p) => new THREE.Vector3(...p);

/** A thin round bar from a to b, for those that end in something else. */
export function stick(a, b, r, seg = 6) {
  const way = b.clone().sub(a);
  return [new THREE.CylinderGeometry(r, r, way.length(), seg, 1, true), place(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPWARD, way.normalize()))];
}
/** A seat that hangs from its pivot at height 0: a tub that holds the lower half of the ball. */
function tub(wood) {
  const low = -LIFT.hang - 1.35 - 0.16;
  const top = -LIFT.hang - 0.12;
  return wood
    ? turned([[0, low], [1.2, low, 0.05], [1.52, top, 0], [1.4, top, 0], [1.12, low + 0.14, 0], [0, low + 0.14, 0]], { seg: 12, steps: 1 })
    : turned([[0, low - 0.08, 0], [0.95, low + 0.05, 0.25], [1.42, low + 0.62, 0.3], [1.58, top - 0.14, 0], [1.58, top, 0.05], [1.42, top, 0], [1.3, low + 0.68, 0], [0.9, low + 0.15, 0], [0, low + 0.14, 0]], { seg: 18, steps: 1 });
}
/** What holds it: a bow on either side up to the pivot, and what is on top. */
function hanger(wood) {
  const y = -LIFT.hang - 0.2;
  const w = wood ? 0.1 : 0.08;
  const bows = [-1, 1].flatMap((k) => [stick(v(0, y - 0.3, k * 1.5), v(0, y + 0.4, k * 1.64), w), stick(v(0, y + 0.4, k * 1.64), v(0, 0, k * 1.64), w)]);
  const pins = [disc(0.15, 2 * RIM + 0.5, 0, 0.15, { seg: 7, steps: 1 }), place([0, 0, -RIM - 0.25], [Q, 0, 0])];
  const hoops = wood ? [-0.45, -1].map((d) => [new THREE.TorusGeometry(1.52 + d * 0.22, 0.06, 4, 14).rotateX(Q), place([0, -LIFT.hang - 0.12 + d * 0.9, 0])]) : [[turned([[0.05, 0.46, 0], [0.13, 0.54, 0], [0, 0.68]], { seg: 6, steps: 1 })]];
  return merge([...bows, pins, ...hoops]);
}
/** The roof of a gondola: the scalloped rim of a parasol on its ribs. It is open, so that the ball is seen from above. */
function roof() {
  const n = 9;
  const g = turned([[0.88, 0.14, 0], [1.22, -0.16, 0.03], [1.27, -0.06, 0.03], [0.9, 0.25, 0], [0.88, 0.14, 0]], { seg: 2 * n, steps: 1 });
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getZ(i));
    if (r > 1.1) position.setY(i, position.getY(i) - 0.12 * (0.5 + 0.5 * Math.cos(n * Math.atan2(position.getZ(i), position.getX(i)))));
  }
  g.computeVertexNormals();
  return merge([[g], ...[0, 1, 2].map((k) => (k * 2 * Math.PI) / 3 + Q).map((a) => stick(v(0, 0.5, 0), v(0.92 * Math.cos(a), 0.2, 0.92 * Math.sin(a)), 0.07, 5))]);
}

/** The disc on the ends of the axle, printed with rays and the machine's emblem. */
function boss(view, r) {
  const { accent, accent2 } = view.skin.palette;
  const dark = ink(view);
  const mark = (c) => { rays(c, 16, r * 0.72, r * 0.9, 0.09); emblem(c, view.emblem, 0, 0, r * 0.55); };
  return printed(view, { color: '#ffffff', roughness: 0.32, clearcoat: 0.5 }, `boss:${view.emblem}:${accent}:${accent2}:${dark}`, { w: 2 * r, h: 2 * r, deep: 0.1, soft: 0.03, level: 0.35, px: 90,
    colour(c) { c.fillStyle = accent; c.fillRect(-r, -r, 2 * r, 2 * r); c.fillStyle = '#f6efdc'; band(c, 0, 0, 0, r * 0.64); c.fillStyle = dark; mark(c); } }, (c) => { c.fillStyle = '#fff'; mark(c); band(c, 0, 0, r * 0.64, r * 0.7); band(c, 0, 0, r * 0.92, r); });
}

export default {
  build(view, it, root) {
    const pal = view.skin.palette;
    const wood = it.cfg.style === 'mill';
    const { r, seats: n } = it.cfg;
    const { axle, end, mouth, angle = it.cfg.angle } = it.m;
    const { grp, at } = frame(view, it.def, angle);
    const iron = view.mat({ color: '#3f5a45', roughness: 0.62, metalness: 0.55 }, {}, 'cast');
    const white = wood ? iron : view.mat({ color: '#f1ede2', roughness: 0.32, metalness: 0.1, clearcoat: 0.5 }, {}, 'plastic');
    const oak = view.mat({ color: '#8a5a2e', roughness: 0.7 }, {}, 'planks');
    const frameMat = wood ? oak : white;

    // ---- what stands still: slot, fence, trestles, chute, dish
    const slot = Math.sqrt(Math.max(1, r * r - axle * axle)) + 1.9;
    view.still(new THREE.PlaneGeometry(2 * Math.min(slot, mouth + 0.6), 2 * RIM + 0.4).rotateX(-Q), black(view), at([0, 0.012, 0]), null, false);
    const sides = blockSides(0, 0, 1, 0, -end, end, LIFT.half);
    const tall = 1.75;
    for (const k of [1, 3]) {
      const s = sides[k];
      const l = Math.sign(s.ay) * (LIFT.half - 0.32);
      const line = bow(s);
      const board = new THREE.Shape([...line, new THREE.Vector2(s.bx, l), new THREE.Vector2(s.ax, l)]);
      view.still(plate(board, tall, { round: 0.08, steps: 1 }), wood ? oak : view.stock('plastic'), at());
      view.still(rod(line.map((p) => v(p.x, tall + 0.02, -p.y - Math.sign(s.ay) * -0.16)), 0.13, { seg: 6, bend: 0 }), wood ? iron : view.stock('rail'), at());
      for (const x of [-0.75, -0.25, 0.25, 0.75]) view.fasten(wood ? 'rivet' : 'screw', v(0, 0, 0).applyMatrix4(at([x * end, 1.1, -(l + Math.sign(l) * (0.32 + 0.045 * 2 * end * (1 - x * x)))])), 0.16, new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(0, 0, -Math.sign(l)).applyAxisAngle(v(0, 1, 0), angle)));
    }
    const post = () => turned([[0.42, 0, 0], [LIFT.post, 0.15, 0.06], [LIFT.post, 2.3, 0], [0.42, 2.4, 0.05], [0.42, 2.6, 0.06], [0.2, 2.7, 0], [0.32, 2.95, 0.15], [0, 3.15]], { seg: 12, steps: 1 });
    for (const x of [-end + LIFT.post, end - LIFT.post]) for (const k of [-1, 1]) view.still(post(), frameMat, at([x, 0, k * (LIFT.half - LIFT.post)]));
    for (const k of [-1, 1]) {
      const z = k * TOWER;
      const leg = (a, b, w = wood ? 0.24 : 0.17) => view.still(wood ? merge([[box(w * 1.8, a.distanceTo(b), w * 1.5, 0.05, 1), place(a.clone().add(b).multiplyScalar(0.5), [0, 0, Math.atan2(a.x - b.x, b.y - a.y)])]]) : rod([a, b], w, { seg: 8 }), frameMat, at());
      leg(v(-3.1, 0, z), v(0, axle, z));
      leg(v(3.1, 0, z), v(0, axle, z));
      const h = axle * 0.42;
      leg(v(-3.1 * (1 - h / axle), h, z), v(3.1 * (1 - h / axle), h, z), 0.12);
      view.still(merge([[seenFrom(turned([[0, 0], [0.86, 0, 0.04], [0.92, 0.12, 0.06], [0.8, 0.26, 0.08], [0, 0.32]], { seg: 28, steps: 1 }))]]), boss(view, 0.92), at([0, axle, z + k * 0.12], [k * Q, 0, 0]));
      view.fasten('acorn', v(0, 0, 0).applyMatrix4(at([0, axle, z + k * 0.42])), 0.2, new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(0, 0, k).applyAxisAngle(v(0, 1, 0), angle)));
    }
    // the chute, ribbed, as steep as the ball finds it
    const from = 2.9;
    const long = Math.hypot(end - from, (end - from) * 0.45);
    view.still(merge([
      [box(long, 0.16, 4, 0.05, 1), place([(end + from) / 2, ((end - from) * 0.45) / 2 - 0.09, 0], [0, 0, -Math.atan(0.45)])],
      ...[-1.5, -0.5, 0.5, 1.5].map((z) => [box(long - 0.2, 0.08, 0.14, 0.03, 1), place([(end + from) / 2, ((end - from) * 0.45) / 2, z], [0, 0, -Math.atan(0.45)])]),
    ]), wood ? oak : view.stock('rail'), at());
    view.still(turned([[1.62, 0], [1.56, 0.07, 0.03], [1.36, 0.02, 0.02], [0, 0.02]], { seg: 28, steps: 1 }), wood ? iron : view.stock('rail'), at([-mouth - 0.1, 0, 0]));

    // ---- the wheel
    const wheel = new THREE.Group();
    wheel.position.set(0, axle, 0);
    const spoke = (a, k, w) => stick(v(0.4 * Math.cos(a), 0.4 * Math.sin(a), k * (RIM - 0.25)), v((r - 0.1) * Math.cos(a), (r - 0.1) * Math.sin(a), k * RIM), w, 5);
    const angles = Array.from({ length: n }, (_, i) => Math.PI - i * it.step);
    const hoop = (R, w, h, k) => [turned([[R - w, -h, 0], [R, -h, 0.05], [R, h, 0.05], [R - w, h, 0], [R - w, -h, 0]], { seg: 48, steps: 1 }), place([0, 0, k * RIM], [Q, 0, 0])];
    const steel = merge([-1, 1].flatMap((k) => (wood
      ? [hoop(r + 0.2, 0.12, 0.2, k), [disc(0.75, 0.3, 0.06, 0.75, { seg: 20, steps: 1 }), place([0, 0, k * (RIM - 0.1) - 0.15], [Q, 0, 0])]]
      : [hoop(r + 0.16, 0.3, 0.1, k), hoop(r * 0.62, 0.14, 0.07, k), ...angles.flatMap((a) => [spoke(a, k, 0.085), spoke(a + it.step / 2, k, 0.055)])])
      .concat([[disc(0.26, 2 * TOWER, 0.04, 0.26, { seg: 12, steps: 1 }), place([0, 0, -TOWER], [Q, 0, 0])]])));
    const parts = [[steel, white]];
    if (wood) parts.push([merge([-1, 1].flatMap((k) => [hoop(r + 0.08, 0.62, 0.15, k), ...angles.map((a) => [box(r - 0.3, 0.42, 0.2, 0.05, 1), place([(r / 2) * Math.cos(a + it.step / 2), (r / 2) * Math.sin(a + it.step / 2), k * (RIM - 0.05)], [0, 0, a + it.step / 2])])])
      .concat(angles.map((a) => [box(0.75, 0.13, 2 * RIM, 0.04, 1), place([(r - 0.25) * Math.cos(a + it.step / 2), (r - 0.25) * Math.sin(a + it.step / 2), 0], [0, 0, a + it.step / 2])]))), oak]);
    for (const [g, m] of parts) {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = mesh.receiveShadow = true;
      wheel.add(mesh);
    }
    let bulbs = null;
    if (!wood) {
      const spots = [-1, 1].flatMap((k) => Array.from({ length: BULBS }, (_, i) => place([(r + 0.01) * Math.cos((i * 2 * Math.PI) / BULBS), (r + 0.01) * Math.sin((i * 2 * Math.PI) / BULBS), k * (RIM + 0.14)])));
      bulbs = lit(view, new THREE.SphereGeometry(0.14, 6, 4), new THREE.MeshStandardMaterial({ color: '#7a5c34', roughness: 0.3 }), spots, 'outgoingLight = outgoingLight * 0.6 + glow;');
      wheel.add(bulbs);
    }

    // ---- the seats: bodies and what they hang from, all of a kind in one go
    const body = wood ? tub(true) : merge([[tub(false)], [roof()]]);
    const bodies = new THREE.InstancedMesh(body, wood ? oak : view.mat({ color: '#ffffff', roughness: 0.3, clearcoat: 0.6 }, {}, 'plastic'), n);
    const irons = new THREE.InstancedMesh(hanger(wood), wood ? iron : view.stock('rail'), n);
    if (!wood) for (let i = 0; i < n; i++) bodies.setColorAt(i, new THREE.Color([pal.accent, pal.accent2, '#f3ead2'][i % (n % 3 === 1 ? 2 : 3)]));
    for (const m of [bodies, irons]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }

    // ---- the gate in front of the mouth, and the little swing door at the end of the chute
    const bars = (w, zs, y0, y1) => merge([...zs.map((z) => stick(v(0, y0, z), v(0, y1, z), 0.09)), [rod([v(0, y1, -w), v(0, y1, w)], 0.12, { seg: 6 })]]);
    const flap = new THREE.Mesh(bars(1.6, [-1.5, -0.5, 0.5, 1.5], 0, 2.1), view.stock('rail'));
    flap.position.set(LIFT.post - end, 0, 0);
    const door = new THREE.Mesh(bars(2.35, [-1.8, -0.9, 0, 0.9, 1.8], -2.3, 0), view.stock('rail'));
    door.position.set(end - LIFT.post, 2.75, 0);
    flap.castShadow = door.castShadow = true;
    grp.add(wheel, bodies, irons, flap, door);
    root.add(grp);
    return { wheel, bodies, irons, bulbs, flap, door, lamp: new THREE.Color('#ffd27a'), swing: 0, v: 0, beat: -1, a: NaN };
  },
  update(view, it, n, dt, t) {
    n.flap.position.y = -2.3 * (1 - it.flap);
    n.flap.visible = it.flap > 0.01;
    // the ball pushes the door open, and it falls shut and swings a little
    const b = it.gone[0];
    const push = b ? Math.min(1.25, Math.max(0, 0.75 * ((b.x - it.def.x) * it.m.tx + (b.y - it.def.y) * it.m.ty - it.m.end + 1.9))) : 0;
    if (push > n.swing) { n.swing = push; n.v = 0; }
    else if (n.swing || n.v) {
      n.v += (-60 * n.swing - 5 * n.v) * dt;
      n.swing += n.v * dt;
      if (Math.abs(n.swing) + Math.abs(n.v) < 0.004) n.swing = n.v = 0;
    }
    n.door.rotation.z = n.swing;
    if (n.bulbs) { // every third lamp is lit, and they run on: faster with somebody in it
      const beat = Math.floor(t * (it.queue.length ? 9 : 3));
      if (beat !== n.beat) {
        n.beat = beat;
        for (let i = 0; i < 2 * BULBS; i++) shine(n.bulbs, i, n.lamp, !it.on && !it.queue.length ? 0 : (i + beat) % 3 ? 0.1 : 3.2);
      }
    }
    if (n.a === it.a && !it.dphi.some((w) => Math.abs(w) > 0.002)) return;
    n.a = it.a;
    n.wheel.rotation.z = -it.a;
    for (let i = 0; i < it.cfg.seats; i++) {
      seat(it, i, S);
      M.makeTranslation(S.a, S.z, 0).multiply(E.makeRotationZ(it.phi[i]));
      n.bodies.setMatrixAt(i, M);
      n.irons.setMatrixAt(i, M);
    }
    n.bodies.instanceMatrix.needsUpdate = n.irons.instanceMatrix.needsUpdate = true;
  },
};
