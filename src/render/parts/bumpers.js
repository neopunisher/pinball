// Pop bumpers: a dish the ball rolls onto, a grooved body, a steel ring on two rods that slams down on the ball, and a lit cap.
import * as THREE from 'three';
import { merge, place, seenFrom, turned } from '../detail.js';
import { band, emblem, label, rays } from '../draw.js';

const REST = 2.42; // the ring waits here and strikes down to DOWN
const DOWN = 1.05;
const BULB = new THREE.Color('#fff6e6'); // the lamp under the cap: a hit shows its white, whatever the cap's colour is

/** What is moulded into the cap: ribs around the edge, the machine's emblem (or the value) in the middle. */
function capRelief(view, r, value) {
  const ink = view.skin.materials.bumperRing?.color || '#ffffff';
  return view.relief(`bumperCap:${view.emblem}:${value}:${r}:${ink}`, {
    w: 2 * r, deep: 0.16, soft: 0.035, level: 0.45, hollow: 0.7, px: 72,
    colour(c) {
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, r); // the bulb sits under the middle
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.6, '#e4e4e4');
      glow.addColorStop(1, '#8c8c8c');
      c.fillStyle = glow;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.fillStyle = ink;
      emblem(c, view.emblem, 0, 0, r * 0.38);
      band(c, 0, 0, r * 0.52, r * 0.56);
    },
  }, (c) => {
    c.fillStyle = '#fff';
    band(c, 0, 0, r * 0.5, r * 0.58);
    rays(c, 20, r * 0.66, r * 0.92, r * 0.055, Math.PI / 20);
    emblem(c, view.emblem, 0, 0, r * 0.4);
    if (value) label(c, value, 0, 0, r * 0.19, { arc: -r * 0.62 });
  });
}

export default {
  build(view, root) {
    const M = view.skin.materials;
    const body = view.stock('bumperBody');
    const steel = view.stock('rail', 'chrome');
    const dish = view.stock('post', 'plastic');
    for (const b of view.layout.bumpers) {
      const r = b.r;
      const at = view.P(b.x, b.y, 0);
      // both are open where another piece covers them
      view.still(turned([[r + 0.42, 0], [r + 0.42, 0.13, 0.06], [r + 0.1, 0.24, 0.04], [r + 0.04, 0.2, 0.03], [r * 0.93, 0.34, 0.04], [r * 0.86, 0.3, 0.03], [r * 0.82, 0.42]], { seg: 64, steps: 1 }), dish, at);
      view.still(turned([[r * 0.84, 0.36], [r * 0.84, 0.66], [r * 0.79, 0.72], [r * 0.76, 2.08], [r * 0.86, 2.2], [r * 0.86, 2.5]], { round: 0.05, seg: 64, steps: 1, flutes: { n: 16, deep: 0.16, from: 0.72, to: 2.1 } }), body, at);

      const g = new THREE.Group();
      g.position.copy(at);
      const rods = [-1, 1].map((s) => [turned([[0.13, 0], [0.13, 2.2]], { seg: 8 }), place([s * r * 0.92, -2.1, 0])]);
      const ring = new THREE.Mesh(merge([[turned([[r * 0.8, 0.16], [r * 0.93, 0], [r, 0], [r, 0.12], [r * 0.8, 0.3]], { round: 0.035, seg: 60, steps: 1 })], ...rods]), steel);
      ring.position.y = REST;
      const capMat = view.mat(M.bumperCap, { relief: capRelief(view, r, b.label || '') }, 'bumperCap');
      const cap = new THREE.Mesh(seenFrom(turned([[0, 2.78], [r * 0.9, 2.78], [r * 0.99, 2.9], [r * 0.99, 3.12], [r * 0.9, 3.34, 0.2], [r * 0.64, 3.52, 0.3], [0, 3.6]], { round: 0.06, seg: 80, steps: 1, flutes: { n: 20, deep: 0.1, from: 2.88, to: 3.3 } })), capMat);
      const ringMat = new THREE.MeshBasicMaterial({ color: M.bumperRing?.color || '#fff' });
      const glow = new THREE.Mesh(turned([[r * 0.93, 2.5], [r * 0.93, 2.78]], { seg: 60 }), ringMat);
      for (const o of [ring, cap]) o.castShadow = o.receiveShadow = true;
      g.add(ring, cap, glow);
      root.add(g);
      for (const s of [-1, 1]) view.fasten('screw', at.clone().add(new THREE.Vector3(s * r * 0.76, 3.4, 0)), 0.17);
      view.dyn.bumpers.push({ ring, capMat, glow: capMat.emissiveIntensity, tint: capMat.emissive.clone(), ringMat, ringBase: ringMat.color.clone(), phys: view.physics.bumpers.find((x) => x.def.id === b.id) });
    }
  },
  update(view, { gt }) {
    for (const b of view.dyn.bumpers) {
      const s = gt - b.phys.hitT;
      const flash = s < 0 ? 0 : Math.max(0, 1 - s / 0.25);
      // the ring is pulled down in a few milliseconds and floats back up on its springs
      const down = s < 0 || s > 0.3 ? 0 : s < 0.035 ? 1 : (1 - (s - 0.035) / 0.265) ** 2;
      b.ring.position.y = REST + (DOWN - REST) * down;
      b.capMat.emissive.copy(b.tint).lerp(BULB, 0.7 * flash);
      b.capMat.emissiveIntensity = b.glow + 2 * flash;
      b.ringMat.color.copy(b.ringBase).multiplyScalar(0.6 + 2.2 * flash);
    }
  },
};
