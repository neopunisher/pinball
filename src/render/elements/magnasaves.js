// Saving magnet: a pot magnet set flush into the wood, its name cast into the ring around it, and ten small lamps.
import * as THREE from 'three';
import { CORE } from '../../core/elements/magnasaves.js';
import { place, seenFrom, turned } from '../detail.js';
import { band, label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { INK, font, printed } from './kickbacks.js';

const LAMPS = 10;
const COIL = CORE + 0.5; // the copper winding lies between the core and this
const R = CORE + 1.9; // the edge of its ring
const BEADS = R - 0.36; // where the lamps sit

/** Seen from above: the turned steel of the core, copper wire, and a dark ring with raised letters. */
function face(view) {
  const { accent, text } = view.skin.palette;
  const name = (c, size) => { for (const arc of [1, -1]) label(c, 'MAGNA SAVE', 0, 0, size, { ...font(view), arc: arc * (COIL + 0.46) }); };
  return printed(view, { color: '#ffffff', roughness: 0.42, metalness: 0.85 }, `magnasave:${accent}:${text}:${view.skin.playfield.font}`, { w: 2 * R, deep: 0.05, soft: 0.02, level: 0.5, hollow: 0.55, worn: 0.4, finish: 'brushed', px: 73 }, (c) => {
    c.fillStyle = '#aab0ba';
    c.fillRect(-R, -R, 2 * R, 2 * R);
    c.fillStyle = '#d9783c';
    band(c, 0, 0, CORE, COIL);
    c.fillStyle = INK;
    band(c, 0, 0, COIL + 0.05, R - 0.1);
    c.fillStyle = accent;
    band(c, 0, 0, R - 0.14, R);
    c.fillStyle = text;
    name(c, 0.6);
  }, (c) => {
    c.fillStyle = '#fff';
    for (let r = 0.1; r < CORE - 0.1; r += 0.16) band(c, 0, 0, r, r + 0.07);
    for (let r = CORE + 0.02; r < COIL; r += 0.12) band(c, 0, 0, r, r + 0.075);
    c.fillStyle = '#000';
    band(c, 0, 0, COIL + 0.05, R - 0.14);
    c.fillStyle = '#fff';
    name(c, 0.6);
  });
}

export default {
  build(view, it, root) {
    const at = view.P(it.def.x, it.def.y);
    if (!view.stocks.has('magnasave')) view.stocks.set('magnasave', face(view));
    view.still(seenFrom(turned([[R, 0], [R - 0.02, 0.07, 0.04], [R - 0.14, 0.07, 0.03], [R - 0.2, 0.04, 0.02], [COIL + 0.06, 0.04, 0.02], [COIL, 0.06, 0.02], [CORE, 0.03, 0.02], [CORE - 0.05, 0.07, 0.03], [0, 0.07]], { seg: 64, steps: 1 })), view.stocks.get('magnasave'), at);
    for (const x of [-1, 1]) view.fasten('screw', at.clone().add(new THREE.Vector3(x * (COIL + 0.46), 0.04, 0)), 0.16);

    // small lamps all round: lit while it is charged, and going out one by one while it pulls
    const beads = lit(view, turned([[0.19, 0], [0.15, 0.09, 0.05], [0, 0.12]], { seg: 14, steps: 2 }), view.mat({ color: view.skin.palette.accent, roughness: 0.25, clearcoat: 0.5 }),
      Array.from({ length: LAMPS }, (_, i) => { // clockwise from the top
        const a = Math.PI / 2 - ((i + 0.5) * 2 * Math.PI) / LAMPS;
        return place(at.clone().add(new THREE.Vector3(BEADS * Math.cos(a), 0.035, -BEADS * Math.sin(a))));
      }), 'outgoingLight += glow;');

    // the pull: rings of light that run in from as far as it reaches
    const field = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: view.skin.palette.accent, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    field.position.copy(at).setY(0.09);
    root.add(beads, field);
    return { beads, field, color: new THREE.Color(view.skin.palette.accent) };
  },
  update(view, it, { beads, field, color }, dt, t) {
    const lamps = it.left > 0 ? Math.ceil((it.left / it.cfg.secs) * LAMPS) : it.on ? LAMPS : 0;
    for (let i = 0; i < LAMPS; i++) shine(beads, i, color, i < lamps ? 1.6 : 0);
    field.visible = it.left > 0;
    const k = (t * 3.2) % 1;
    field.scale.setScalar(it.cfg.r + (CORE - it.cfg.r) * k);
    field.material.opacity = 0.15 + 0.75 * k;
  },
};
