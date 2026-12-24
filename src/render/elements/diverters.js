// Diverter: a cast flap that swings on a bolt, with a coloured strip along its top that shows which way it lies.
import * as THREE from 'three';
import { FLAP } from '../../core/elements/diverters.js';
import { HARDWARE, box, disc, merge, place, plate, seenFrom, turned } from '../detail.js';

const LOW = 0.16; // it swings this far above the floor
const TOP = 0.12; // the strip on top is this thick

/** The flap from above, `pad` cm smaller all round: thick at the hinge, thin at the tip. */
function blade(len, pad) {
  const a = Math.acos((FLAP.base - FLAP.tip) / len);
  const s = new THREE.Shape();
  s.absarc(0, 0, FLAP.base - pad, a, 2 * Math.PI - a);
  s.absarc(len, 0, FLAP.tip - pad, -a, a);
  s.closePath();
  return s;
}

/** Its sides: a hollow in the casting, stiffened by slanting ribs. */
const casting = (view, len, w, h) => view.relief(`flap:${len}`, { w, h, deep: 0.16, soft: 0.05, level: 0.8, hollow: 0.55, worn: 0.5, finish: 'cast', px: Math.min(72, 512 / w) }, (c) => {
  const x0 = -w / 2 + FLAP.base + 0.75;
  const x1 = w / 2 - FLAP.tip - 0.1;
  const y = h / 2 - 0.36;
  c.beginPath();
  c.roundRect(x0, -y, x1 - x0, 2 * y, 0.22);
  c.fillStyle = '#000';
  c.fill();
  c.clip();
  c.strokeStyle = '#a0a0a0';
  c.lineWidth = 0.17;
  const n = Math.max(1, Math.round((x1 - x0) / 1.5));
  c.beginPath();
  for (let i = 0; i <= n; i++) c.lineTo(x0 + ((x1 - x0) * i) / n, i % 2 ? -y : y);
  c.stroke();
});
/** The strip: raised chevrons that run to the tip. */
const chevrons = (view, len, w, h) => view.relief(`flapTop:${len}`, { w, h, deep: 0.12, soft: 0.025, level: 0.4, hollow: 0.6, worn: 0.3, px: Math.min(96, 512 / w) }, (c) => {
  c.strokeStyle = '#fff';
  c.lineWidth = 0.11;
  for (let x = -w / 2 + 1.5; x < w / 2 - 0.4; x += 0.5) {
    c.beginPath();
    c.moveTo(x - 0.2, -h); c.lineTo(x + 0.2, 0); c.lineTo(x - 0.2, h);
    c.stroke();
  }
});

export default {
  build(view, it, root) {
    const { len, z, a0, a1 } = it.cfg;
    const M = view.skin.materials;
    const steel = view.stock('rail');
    const at = view.P(it.def.x, it.def.y, z);
    const flap = new THREE.Group();
    flap.position.copy(at);

    const long = len + FLAP.base + FLAP.tip;
    const tall = FLAP.tall - LOW - TOP;
    const body = seenFrom(plate(blade(len, 0), tall, { round: 0.08, steps: 2, seg: 8 }), 'front').translate(0, LOW, 0);
    const pad = 0.07;
    const strip = seenFrom(plate(blade(len, pad), TOP + 0.04, { round: 0.05, steps: 2, seg: 8 })).translate(0, FLAP.tall - TOP - 0.04, 0);
    const iron = view.mat({ ...M.rail, roughness: 0.4 }, { relief: casting(view, len, long, tall) }, 'brushed');
    const paint = view.mat(M.target, { relief: chevrons(view, len, long - 2 * pad, 2 * (FLAP.base - pad)) }, 'target');
    const bolt = merge([
      [turned([[0, 0], [0.46, 0], [0.46, 0.1, 0.04], [0.36, 0.16, 0.04], [0, 0.16]], { seg: 24, steps: 1 }), place([0, FLAP.tall - 0.02, 0])],
      [HARDWARE.acorn.shape(), place([0, FLAP.tall + 0.12, 0], null, 0.22)],
      [disc(0.3, LOW + 0.1, 0, 0.3, { seg: 16 })],
    ]);
    for (const [g, m] of [[body, iron], [strip, paint], [bolt, steel]]) {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = mesh.receiveShadow = true;
      flap.add(mesh);
    }
    root.add(flap);

    // the bearing it turns in, screwed down where the flap never goes
    view.still(turned([[1.05, 0], [1, 0.07, 0.04], [0.56, 0.1, 0.04], [0.5, LOW - 0.02, 0.02], [0, LOW - 0.02]], { seg: 32, steps: 1 }), steel, at);
    const back = (a0 + a1) / 2 + Math.PI;
    for (const a of [back - 1, back, back + 1]) view.fasten('screw', at.clone().add(new THREE.Vector3(0.79 * Math.cos(a), 0.07, -0.79 * Math.sin(a))), 0.12);

    if (z > 2.4) { // up on a ramp the coil that turns it hangs below, in its bracket
      const turn = [0, back, 0];
      const copper = view.mat({ color: '#b8713a', roughness: 0.42, metalness: 0.8 }, {}, 'brushed');
      view.still(disc(0.56, 1.3, 0.03, 0.56, { seg: 24, steps: 1 }), copper, at.clone().add(new THREE.Vector3(0, -2, 0)));
      for (const y of [-0.72, -2.1]) view.still(disc(0.76, 0.1, 0.03, 0.76, { seg: 24, steps: 1 }), steel, at.clone().add(new THREE.Vector3(0, y, 0)));
      view.still(disc(0.2, 0.7, 0, 0.2, { seg: 12 }), steel, at.clone().add(new THREE.Vector3(0, -0.7, 0)));
      for (const [w, h, x, y] of [[1.2, 0.1, 0.42, -2.14], [0.1, 2, 0.98, -1.18]]) view.still(box(w, h, 0.9, 0.03, 1), steel, place(at, turn).multiply(place([x, y, 0])));
    }
    return flap;
  },
  update(view, it, flap) {
    flap.rotation.y = it.a;
  },
};
