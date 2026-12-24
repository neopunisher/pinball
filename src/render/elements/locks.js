// Ball lock: a lane of wire rails under a clear cover, a rubber stop at its front that sinks, a lit number for every ball.
import * as THREE from 'three';
import { LANE } from '../../core/elements/locks.js';
import { merge, outline, place, plate, rod, seenFrom, turned } from '../detail.js';
import { band, label, rays } from '../draw.js';
import { shine } from '../parts/lamps.js';
import { PLASTIC, WHITE, font, inkOn, pit, printed, sign } from './kickbacks.js';

const WIDE = LANE.rail + LANE.wire;
const CUP = 2; // cm: how high the stop stands
const SPOT = 2.24; // how wide the picture of one number is
const DISC = 1.4; // the lamp at the mouth: a disc this big, then an arrow

/** The stop from above, open towards the lane: a horseshoe from radius r0 to r1, `more` cm longer than it is. */
function shoe(r0, r1, more = 0) {
  const back = -LANE.cup + 0.25 - more;
  const s = new THREE.Shape();
  s.moveTo(back, r1);
  s.absarc(0, 0, r1, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(back, -r1);
  s.lineTo(back, -r0);
  s.absarc(0, 0, r0, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(back, r0);
  s.closePath();
  return s;
}

/** 1, 2, 3 ... side by side, each on a round lens. */
function numbers(view, size) {
  const { accent } = view.skin.palette;
  const each = (c, fn) => { for (let i = 0; i < size; i++) { c.save(); c.translate(SPOT * (i - (size - 1) / 2), 0); fn(i); c.restore(); } };
  return printed(view, PLASTIC, `locked:${size}:${accent}:${view.skin.playfield.font}`, { w: SPOT * size, h: SPOT, deep: 0.12, soft: 0.04, level: 0.4, hollow: 0.55, worn: 0.4, finish: null, px: Math.min(76, 512 / (SPOT * size)) }, (c) => {
    c.fillStyle = accent;
    c.fillRect((-SPOT * size) / 2, -SPOT / 2, SPOT * size, SPOT);
    c.fillStyle = inkOn(accent);
    each(c, (i) => label(c, i + 1, 0, 0, 1.35, font(view)));
  }, (c) => each(c, (i) => {
    c.fillStyle = '#fff';
    band(c, 0, 0, 0.98, 1.08);
    rays(c, 20, 0.78, 0.94, 0.08);
    label(c, i + 1, 0, 0, 1.35, font(view));
  }));
}

/** The lamp before the mouth: LOCK, upright for the player, and an arrow that points in (along +x). */
function mouth(view, way) {
  const { accent2 } = view.skin.palette;
  const tip = 1.75; // from the middle of the disc to the arrow, and from there to its point
  const g = merge([
    [turned([[DISC, 0], [DISC - 0.03, 0.05, 0.03], [0, 0.05]], { seg: 28, steps: 1 })],
    [plate(outline([[tip, -1], [tip + 1, 0], [tip, 1], [tip + 0.25, 0]], 0.06), 0.05, { round: 0.02, steps: 1, seg: 2 })],
  ]);
  const w = DISC + tip + 1;
  const mid = w / 2 - DISC; // from the disc's middle to the picture's
  const text = (c) => { c.save(); c.translate(-mid, 0); c.rotate(way); label(c, 'LOCK', 0, 0, 1.05, { ...font(view), fit: 2.35 }); c.restore(); };
  const mat = printed(view, PLASTIC, `lock:${way.toFixed(3)}:${accent2}:${view.skin.playfield.font}`, { w, h: 2 * DISC, deep: 0.12, soft: 0.04, level: 0.4, hollow: 0.55, worn: 0.4, finish: null, px: 96 }, (c, ww, h) => {
    c.fillStyle = accent2;
    c.fillRect(-ww / 2, -h / 2, ww, h);
    c.fillStyle = inkOn(accent2);
    text(c);
  }, (c) => {
    c.fillStyle = '#fff';
    band(c, -mid, 0, DISC - 0.14, DISC - 0.03);
    text(c);
  });
  return [seenFrom(g.translate(-tip - 1, 0, 0)), mat]; // its point is the origin
}

export default {
  build(view, it, root) {
    const M = view.skin.materials;
    const steel = view.stock('rail');
    const { path } = it;
    const { r, size } = it.cfg;
    const from = r + 0.3;
    const to = path.length - LANE.cup;
    const beside = (p, off) => [p.x - p.ty * off, p.y + p.tx * off];
    const lane = (end, n) => Array.from({ length: n + 1 }, (_, i) => path.at(from + ((end - from) * i) / n)); // cut across now and then

    // two rods on either side, one at the height of the ball and one that carries the cover, on posts with a cap nut each
    const cross = lane(to, Math.max(3, Math.ceil((to - from) / 1.6)));
    const posts = lane(to, Math.max(1, Math.round((to - from) / 9)));
    for (const side of [-LANE.rail, LANE.rail]) {
      const line = cross.map((p) => beside(p, side));
      for (const [z, wire, seg] of [[1.45, LANE.wire, 6], [LANE.tall - 0.12, 0.1, 4]]) view.still(rod(line.map(([x, y]) => view.P(x, y, z)), wire, { seg, smooth: true, per: 1 }), steel);
      for (const [x, y] of posts.map((p) => beside(p, side))) {
        view.still(turned([[0.36, 0], [LANE.wire, 0.18, 0.08], [LANE.wire, LANE.tall - 0.12, 0.05], [0.27, LANE.tall]], { seg: 8, steps: 1 }), steel, view.P(x, y));
        view.fasten('acorn', view.P(x, y, LANE.tall + 0.14), 0.17);
      }
    }

    // the clear cover, round at both ends: you see the balls that wait below it
    const lid = new THREE.Shape();
    const rim = lane(path.length, Math.max(4, Math.ceil(path.length / 1.6)));
    const [first, last] = [rim[0], rim.at(-1)];
    const a0 = Math.atan2(first.ty, first.tx);
    const a1 = Math.atan2(last.ty, last.tx);
    lid.absarc(first.x, first.y, WIDE, a0 + Math.PI / 2, a0 + Math.PI * 1.5);
    for (const p of rim.slice(1, -1)) lid.lineTo(...beside(p, -WIDE));
    lid.absarc(last.x, last.y, WIDE, a1 - Math.PI / 2, a1 + Math.PI / 2);
    for (const p of rim.slice(1, -1).reverse()) lid.lineTo(...beside(p, WIDE));
    lid.closePath();
    const glass = new THREE.Mesh(plate(lid, 0.14, { round: 0.05, steps: 1, seg: 7 }), view.mat({ ...M.ramp, opacity: Math.min(0.3, M.ramp.opacity ?? 1), emissive: undefined }, { depthWrite: false }));
    glass.position.copy(view.P(0, 0, LANE.tall));
    root.add(glass);

    // the stop at the front, in a slot in a steel shoe
    const front = view.P(it.end.x, it.end.y);
    const turn = [0, a1, 0];
    const sole = shoe(LANE.rail - LANE.wire - 0.3, WIDE + 0.42, 0.3);
    sole.holes.push(shoe(LANE.rail - LANE.wire - 0.06, WIDE + 0.06, 0.06));
    view.still(plate(sole, 0.06, { round: 0.025, steps: 1, seg: 7 }), steel, front, turn);
    view.still(new THREE.ShapeGeometry(shoe(LANE.rail - LANE.wire - 0.1, WIDE + 0.1, 0.1), 10).rotateX(-Math.PI / 2), pit(view), front.clone().setY(0.012), turn, false);
    for (const a of [-0.75, 0.75]) view.fasten('screw', new THREE.Vector3((WIDE + 0.24) * Math.cos(a), 0.05, (WIDE + 0.24) * Math.sin(a)).applyMatrix4(place(front, turn)), 0.13);
    const rib = (CUP - 0.02) / 3;
    const cup = new THREE.Mesh(merge([0, 1, 2].map((i) => [plate(shoe(LANE.rail - LANE.wire, WIDE), rib + 0.02, { round: 0.11, steps: 1, seg: 8 }), place([0, i * rib, 0])])), view.stock('rubber'));
    cup.castShadow = cup.receiveShadow = true;
    cup.applyMatrix4(place(front, turn));
    root.add(cup);

    // where each ball will lie, its number: one picture for all of them, but every lens has a light of its own
    const lenses = merge(Array.from({ length: size }, (_, i) => {
      const lens = seenFrom(turned([[1.08, 0], [1.05, 0.05, 0.03], [0, 0.05]], { seg: 18, steps: 1 }), 'top', [SPOT, SPOT]);
      const { uv } = lens.attributes;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / size);
      const p = path.at(path.length - 2.7 * i);
      return [lens, place(view.P(p.x, p.y, 0.012))];
    }));
    const places = sign(view, lenses, numbers(view, size));
    const glow = new THREE.BufferAttribute(new Float32Array(lenses.attributes.position.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    lenses.setAttribute('glow', glow);

    const way = Math.atan2(it.way.ty, it.way.tx);
    const lamp = sign(view, ...mouth(view, way), view.P(it.def.x - it.way.tx * 0.4, it.def.y - it.way.ty * 0.4, 0.012), [0, way, 0]);
    root.add(places, lamp);
    return { cup, glow, lamp };
  },
  update(view, it, { cup, glow, lamp }, dt, t) {
    cup.position.y = (it.cup - 1) * (CUP - 0.05);
    let n = 0;
    for (const b of it.queue) if (b.held === it) n++;
    // lit: the arrow beckons, and so does the place the next ball will take
    const beat = 0.4 + 0.35 * Math.sin(t * 7);
    shine(lamp, 0, WHITE, it.on && n < it.cfg.size ? 0.25 + beat : 0);
    const one = glow.count / it.cfg.size;
    for (let i = 0; i < glow.count; i++) {
      const k = !it.on ? 0 : Math.floor(i / one) === n ? 0.25 + beat : 0.3;
      glow.setXYZ(i, k, k, k);
    }
    glow.needsUpdate = true;
  },
};
