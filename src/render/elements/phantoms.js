// Phantom: a figure made of light, in the picture that the glass over the table mirrors (../hologram.js). It bobs, leans the
// way it goes and shrinks back when it is hit. Nothing of it is on the table itself but the ring that shows where it is.
import { Hologram } from '../hologram.js';
import { figure } from '../parts/toys.js';

const PLAIN = [ // for one without parts: a sheet with two holes
  { shape: 'turned', outline: [[0, 0.2], [2, 0.3], [2.1, 1.6, 1], [1.7, 3.6, 1], [0.9, 5, 0.8], [0, 5.3]], grooves: { n: 9, deep: 0.15, from: 0, to: 2.6 }, wave: [6, 0.25], color: '#bff6ff', roughness: 0.6 },
  { shape: 'sphere', size: [0.32, 0.2, 0.5], at: [0.62, -1.5, 3.7], mirror: true, color: '#000000' },
];

export default {
  build(view, it, root) {
    const holo = (view.dyn.hologram ||= new Hologram(view, root, it));
    const parts = it.def.parts || PLAIN;
    const { g, u } = holo.figure(JSON.stringify(parts), () => figure(view, parts));
    g.rotation.order = 'XZY';
    const ring = it.cfg.post ? null : holo.ring(it.cfg.r, it.def.color || view.skin.palette.accent);
    return { holo, g, u, ring, seed: (it.def.x * 7 + it.def.y * 3) % 6 };
  },
  update(view, it, n, dt, t) {
    n.holo.update(dt, t);
    const { k, cfg } = it;
    n.g.visible = k > 0.01;
    if (n.ring) n.ring.visible = n.g.visible;
    if (!n.g.visible) return;
    const since = view.physics.time - it.hitT;
    const hit = since >= 0 && since < 0.5 ? 1 - since / 0.5 : 0;
    const a = t * 2.1 + n.seed;
    n.g.position.copy(view.P(it.px, it.py, 0.7 + 0.45 * Math.sin(a)));
    n.g.rotation.set(-0.45 + 0.05 * Math.sin(a * 0.7), 0.25 * Math.sin(a * 0.5) + it.vx * 0.03, -Math.max(-0.35, Math.min(0.35, it.vx * 0.02)) + 0.4 * hit * Math.sin(since * 30));
    n.g.scale.set(1 + 0.25 * hit, 1 - 0.3 * hit, 1 + 0.25 * hit);
    n.u.uK.value = k;
    n.u.uHit.value = 0.8 * hit;
    n.u.uFlicker.value = cfg.fake && !view.calm ? 0.35 : 0;
    if (n.ring) {
      n.ring.position.copy(view.P(it.px, it.py, 0.12));
      n.ring.material.uniforms.uK.value = k * (0.8 + 0.2 * Math.sin(t * 5 + n.seed));
    }
  },
};
