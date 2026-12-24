// The plunger: a tip that stands behind the ball, a steel rod through the front of the cabinet, the spring it squeezes, and a knob to pull.
import * as THREE from 'three';
import { merge, outline, place, plate, rod, spring, turned } from '../detail.js';

const HIGH = 1.35; // it strikes the ball in its middle
const BACK = 2; // the spring pushes against the housing, this far below the playfield's end
const FRONT = 2.6; // the outside of the cabinet's front board
const KNOB = 7.7; // from the tip to where the knob begins
const ALONG = [Math.PI / 2, 0, 0]; // turns an upright piece so that its top points to the player

export default {
  build(view, root) {
    const M = view.skin.materials;
    const p = view.physics.plunger;
    const steel = view.stock('plunger', 'chrome');
    const at = view.P((p.x0 + p.x1) / 2, 0, HIGH);
    const spot = (x, y, z) => at.clone().add(new THREE.Vector3(x, y, z));

    const grp = new THREE.Group(); // its middle is the tip's face
    grp.position.copy(at);
    const shaft = new THREE.Mesh(merge([[turned([[0.4, 0.57], [0.52, 0.57], [0.52, 0.66], [0.3, 0.66, 0], [0.3, KNOB - 0.5, 0], [0.62, KNOB - 0.5], [0.62, KNOB - 0.36], [0.5, KNOB - 0.3, 0], [0.5, KNOB + 0.02]], { round: 0.03, seg: 18, steps: 1 }), place([0, 0, 0], ALONG)]]), steel);
    const grip = new THREE.Mesh(merge([
      [turned([[0, 0], [0.5, 0, 0.12], [0.57, 0.5], [0.4, 0.58]], { round: 0.05, seg: 24, steps: 2 }), place([0, 0, 0], ALONG)],
      [turned([[0.5, KNOB], [0.6, KNOB, 0], [0.62, KNOB + 0.34, 0.2], [1.2, KNOB + 0.62, 0.7], [1.24, KNOB + 1.7, 0.8], [0.7, KNOB + 2.3, 0.6], [0, KNOB + 2.36]], { seg: 28, steps: 3 }), place([0, 0, 0], ALONG)],
    ]), view.mat({ color: M.flipperRubber?.color || M.sling.color, roughness: 0.3 }, {}, 'plastic'));
    // the main spring is squeezed between the tip and the housing. Only the end that shows in the lane is made, just over half of it
    const coil = (y) => merge([[rod(Array.from({ length: 80 }, (_, i) => new THREE.Vector3(0.45 * Math.cos(i * 0.35), 0.07 + (0.56 * (y + BACK - 0.68) * i) / 79, 0.45 * Math.sin(i * 0.35))), 0.07, { seg: 5, bend: 0 }), place([0, 0, 0.68], ALONG)]]);
    const g = coil(p.rest);
    g.morphAttributes.position = [coil(p.min).attributes.position];
    const main = new THREE.Mesh(g, view.stock('rail', 'chrome'));
    grp.add(shaft, grip, main);
    for (const o of grp.children) o.castShadow = o.receiveShadow = true;
    root.add(grp);

    // where it enters the lane: a plate with a dark hole that takes the spring
    view.still(plate(outline([[-1.5, -0.95], [1.5, -0.95], [1.5, 0.9], [-1.5, 0.9]], 0.25), 0.08, { round: 0.03, steps: 1, seg: 2 }), view.stock('rail'), spot(0, 0, -0.29), [-Math.PI / 2, 0, 0]);
    view.still(new THREE.CircleGeometry(0.74, 24), new THREE.MeshBasicMaterial({ color: '#030306' }), spot(0, 0, -0.4), [0, Math.PI, 0], false);
    // where it leaves the cabinet: a cast housing, and the short spring that catches the knob
    view.still(plate(outline([[-1.95, -1.75], [1.95, -1.75], [1.95, 1.75], [-1.95, 1.75]], 0.8), 0.28, { round: 0.1, seg: 6 }), steel, spot(0, 0, FRONT), ALONG);
    view.still(turned([[1.3, 0], [1.24, 0.5], [0.98, 0.62], [0.92, 1.2], [0.72, 1.32], [0.4, 1.32, 0], [0.4, 0.9]], { round: 0.06, seg: 24, steps: 1 }), steel, spot(0, 0, FRONT + 0.26), ALONG);
    view.still(spring(0.46, 0.08, 0.95, 3, 5), view.stock('rail', 'chrome'), spot(0, 0, FRONT + 1.56), ALONG);
    for (const x of [-1, 1]) for (const y of [-1, 1]) view.fasten('screw', spot(x * 1.42, y * 1.22, FRONT + 0.27), 0.25, ALONG);
    view.dyn.plunger = { grp, main, from: at.z, shot: -9, flying: false };
  },
  update(view, { gt }) {
    const [o, p] = [view.dyn.plunger, view.physics.plunger];
    if (o.flying && !p.vy) o.shot = gt; // it runs into its stop and trembles
    o.flying = p.vy > 0;
    const t = gt - o.shot;
    const jolt = t < 0.6 && !p.pulling ? 0.2 * Math.exp(-9 * t) * Math.sin(70 * t) : 0;
    const y = p.y - jolt;
    o.grp.position.z = o.from - y;
    o.main.morphTargetInfluences[0] = (p.rest - y) / (p.rest - p.min);
  },
};
