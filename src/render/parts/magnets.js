// Electromagnets: a steel pot with its winding, set flush into the wood, and a ring of light around it.
import * as THREE from 'three';
import { place, seenFrom, turned } from '../detail.js';
import { band } from '../draw.js';
import { lit, shine } from './lamps.js';

/** How far the steel of a magnet reaches from its middle: the wood is sawn open there. */
export const reach = (view, m) => (m.def.core ?? view.physics.cfg.magnet.core) * 1.25;

/** The face of a pot magnet of radius 1: turned steel, and copper wire in the groove between the pole and the shell. */
const face = (view) => view.relief('magnet', {
  w: 2, deep: 0.02, soft: 0.008, level: 0.5, hollow: 0.4, worn: 0.4, finish: 'brushed', px: 200,
  colour(c) { c.fillStyle = '#e07a3a'; band(c, 0, 0, 0.6, 0.78); },
}, (c) => {
  c.fillStyle = '#fff';
  for (let r = 0.04; r < 0.6; r += 0.05) band(c, 0, 0, r, r + 0.025);
  for (let r = 0.6; r < 0.78; r += 0.045) band(c, 0, 0, r, r + 0.03);
  for (let r = 0.8; r < 1; r += 0.05) band(c, 0, 0, r, r + 0.025);
  c.fillStyle = '#000';
  band(c, 0, 0, 0, 0.1); // where the lathe held it
});

export default {
  build(view, root) {
    const { magnets } = view.physics;
    if (!magnets.length) return;
    const steel = view.mat({ color: '#aab0ba', roughness: 0.4, metalness: 1 }, { relief: face(view) });
    const chrome = view.stock('rail', 'chrome');
    for (const m of magnets) {
      const r = reach(view, m);
      const at = view.P(m.def.x, m.def.y);
      view.still(seenFrom(turned([[r, 0], [r, 0.02, 0.02], [r * 0.79, 0.02], [r * 0.78, -0.06], [r * 0.61, -0.06], [r * 0.6, 0.02], [0, 0.03]], { round: 0, seg: 48, steps: 1 })), steel, at);
      const [a, b] = [r * 1.36 - 0.2, r * 1.36 + 0.2]; // the ring of light lies between two lips of steel
      view.still(turned([[b + 0.12, 0], [b + 0.1, 0.05, 0.03], [b, 0.05], [b, 0]], { round: 0, seg: 56, steps: 1 }), chrome, at);
      view.still(turned([[a, 0], [a, 0.05], [a - 0.1, 0.05, 0.03], [a - 0.12, 0]], { round: 0, seg: 56, steps: 1 }), chrome, at);
    }
    const r = reach(view, magnets[0]);
    const places = magnets.map((m) => place(view.P(m.def.x, m.def.y), null, reach(view, m) / r));
    const ring = lit(view, turned([[r * 1.36 + 0.2, 0.01], [r * 1.36 + 0.12, 0.05, 0.05], [r * 1.36 - 0.12, 0.05, 0.05], [r * 1.36 - 0.2, 0.01]], { seg: 56, steps: 1 }),
      view.mat({ color: '#ffffff', roughness: 0.3, clearcoat: 0.5 }, {}, 'plastic'), places, 'outgoingLight += glow;');
    const spill = lit(view, new THREE.RingGeometry(r, r * 2.6, 32, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      places.map((m) => m.clone().setPosition(m.elements[12], 0.09, m.elements[14])), `float far = abs(length(at.xz) - ${(r * 1.36).toFixed(3)}) / ${(r * 1.24).toFixed(3)}; outgoingLight += glow * pow(max(0.0, 1.0 - far), 2.5);`, view.dyn.sawn);
    spill.renderOrder = -1;
    root.add(ring, spill);
    magnets.forEach((m, i) => {
      const base = new THREE.Color(m.def.color || view.skin.palette.accent);
      ring.setColorAt(i, base);
      view.dyn.magnets.push({ m, i, ring, spill, base, pulse: 0 });
    });
  },
  update(view, { dt, t }) {
    for (const mg of view.dyn.magnets) {
      const { on, held, def } = mg.m;
      const hum = on ? (held ? 2.1 : 1.2 + 0.6 * Math.sin(t * 18)) : 0;
      shine(mg.ring, mg.i, mg.base, 0.05 + hum);
      shine(mg.spill, mg.i, mg.base, hum * (0.4 + 0.12 * Math.sin(t * 14))); // the light breathes with the field
      if (on && (mg.pulse -= dt) <= 0) {
        mg.pulse = 0.45;
        view.fx.ring(def.x, def.y, { color: '#' + mg.base.getHexString(), radius: (def.r ?? view.physics.cfg.magnet.range) * 0.8 });
      }
    }
  },
};
