// Flippers: a moulded bat with a sunk face on a steel shaft, in a thick rubber ring whose outside is what the ball bounces off.
import * as THREE from 'three';
import { merge, place, seenFrom, sweep, turned } from '../detail.js';
import { band, emblem } from '../draw.js';

const TAU = Math.PI * 2;
const BACK = 0.2; // the bat stands back this far behind the outside of its rubber
const FACE = 2.24; // height of the sunk face
const RIM = 0.44; // from the bat's edge to where the face begins
/** A slim tip has no room for all that: then rubber, edge and rim are thinner, too. */
const slim = ({ rBase, rTip }) => Math.min(1, rTip / 0.72, rBase / 0.72);
const thin = (profile, k) => profile.map(([across, up, ...round]) => [across * k, up, ...round]);
// cross-sections, from the inside out: [across, up, rounding?], 0 across is where the ball bounces
const RUBBER = [[-0.4, 0.6, 0], [-0.08, 0.6], [-0.08, 0.9], [0, 0.97], [0, 1.08], [-0.08, 1.15], [-0.08, 1.5], [0, 1.57], [0, 1.68], [-0.08, 1.75], [-0.08, 2.05], [-0.4, 2.05, 0]];
const LOW = 0.28; // of the bat's underside
const BAT = [[-BACK - RIM - 0.04, LOW, 0], [-BACK, LOW, 0.12], [-BACK, 2.28], [-BACK - 0.12, 2.44], [-BACK - 0.28, 2.44], [-BACK - RIM, FACE], [-BACK - RIM - 0.04, FACE, 0]];

/** Points along the flipper's outline, `inside` cm within what the ball bounces off, counterclockwise. The shaft is at 0, the tip points to +x. */
function around({ len, rBase, rTip }, inside = 0) {
  const lean = Math.acos((rBase - rTip) / len);
  const arc = (x, r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return new THREE.Vector3(x + (r - inside) * Math.cos(a), 0, -(r - inside) * Math.sin(a)); });
  return [...arc(0, rBase, lean, TAU - lean, 14), ...arc(len, rTip, -lean, lean, 9)];
}

/** What is moulded into the bat's face: a boss around the shaft, the machine's emblem, and chevrons that point to the tip. */
function face(view, d, w, h) {
  const ink = view.skin.materials.flipperRubber?.color || view.skin.palette.accent2;
  const mid = (d.len + d.rTip - d.rBase) / 2; // of the drawing, from the shaft
  const room = (x) => d.rBase - ((d.rBase - d.rTip) * x) / d.len - (BACK + RIM) * slim(d); // half the width of the face there
  const at = d.len * 0.34;
  const marks = (c) => {
    c.translate(-mid, 0);
    emblem(c, view.emblem, at, 0, room(at) * 0.86);
    for (const k of [0.56, 0.7, 0.84]) {
      const [x, r] = [d.len * k, room(d.len * k) * 0.72];
      c.beginPath();
      [[-0.75, -1], [-0.05, -1], [0.75, 0], [-0.05, 1], [-0.75, 1], [0.05, 0]].forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](x + a * r, b * r));
      c.closePath();
      c.fill();
    }
  };
  return view.relief(`flipper:${view.emblem}:${d.len}:${d.rBase}:${d.rTip}:${ink}`, {
    w, h, deep: 0.13, soft: 0.03, level: 0.45, hollow: 0.55, px: 42,
    colour(c) { c.fillStyle = ink; marks(c); },
  }, (c) => {
    c.fillStyle = '#fff';
    marks(c);
    band(c, 0, 0, 0.78, 0.96);
  });
}

export default {
  build(view, root) {
    const M = view.skin.materials;
    const steel = view.stock('rail', 'chrome');
    const rubberMat = view.mat(M.flipperRubber ? { color: M.flipperRubber.color || M.flipperRubber, roughness: 0.8 } : M.sling, {}, 'flipperRubber');
    const shaft = view.relief('flipperShaft', { w: 1.3, deep: 0.3, soft: 0.03, level: 0.75, hollow: 0.9, finish: 'brushed', px: 72 }, (c) => { // a hexagon socket
      c.fillStyle = '#000';
      c.beginPath();
      for (let i = 0; i < 6; i++) c.lineTo(0.27 * Math.cos((i * TAU) / 6), 0.27 * Math.sin((i * TAU) / 6));
      c.fill();
    });
    const shaftMat = view.mat(M.rail, { relief: shaft }, 'brushed');
    for (const f of view.physics.flippers) {
      const d = f.def;
      const at = view.P(d.x, d.y, 0);
      const k = slim(d);
      const grp = new THREE.Group();
      grp.position.copy(at);
      const floor = new THREE.ShapeGeometry(new THREE.Shape(around(d, (BACK + RIM + 0.02) * k).map((p) => new THREE.Vector2(p.x, -p.z)))); // what the ring leaves open
      const [w, h] = [d.len + d.rBase + d.rTip - 2 * BACK * k, 2 * (d.rBase - BACK * k)];
      // the right bat is the left one in a mirror, so that both emblems stand upright
      const bat = seenFrom(merge([[sweep(thin(BAT, k), around(d), { closed: true, steps: 1 })], [floor.clone(), place([0, FACE, 0], [-Math.PI / 2, 0, 0])], [floor, place([0, LOW, 0], [Math.PI / 2, 0, 0])]]), 'top', [w, h * d.dir]);
      const rubber = new THREE.Mesh(sweep(thin(RUBBER, k), around(d), { closed: true, steps: 1 }), rubberMat);
      const body = new THREE.Mesh(bat, view.mat(M.flipper, { relief: face(view, d, w, h) }, 'flipper'));
      const cap = new THREE.Mesh(seenFrom(turned([[0.62, FACE - 0.05], [0.62, FACE + 0.16], [0.5, FACE + 0.28], [0, FACE + 0.3]], { round: 0.05, seg: 24, steps: 1 })), shaftMat);
      for (const o of [rubber, body, cap]) o.castShadow = o.receiveShadow = true;
      grp.add(rubber, body, cap);
      root.add(grp);
      view.still(turned([[1.1, 0], [1.05, 0.12], [0.62, 0.12], [0.62, 0.3]], { round: 0, seg: 18 }), steel, at); // the bushing it turns in
      view.dyn.flippers.push({ grp, f });
    }
  },
  update(view, { flips }) {
    view.dyn.flippers.forEach(({ grp, f }, i) => { grp.rotation.y = flips ? flips[i] : f.theta; });
  },
};
