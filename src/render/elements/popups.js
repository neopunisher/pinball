// Pop-up: a steel post in a ribbed rubber sleeve, or a moulded drum with a lamp in it, that comes up through a collar in the playfield.
import * as THREE from 'three';
import { HIGH } from '../../core/elements/popups.js';
import { seenFrom, turned } from '../detail.js';
import { band, emblem, rays } from '../draw.js';
import { black, flash, rock } from './captives.js';

const LID = 0.07; // its top, when it is down: flush with the collar
const TOUCH = 1.35 - HIGH; // where a ball touches it. Heights are measured from its top

/** The drum's lid: ribs round the edge, and the machine's emblem in a ring. */
function lid(view, r) {
  const ink = view.skin.palette.bg2;
  const marks = (c) => { band(c, 0, 0, r * 0.58, r * 0.65); emblem(c, view.emblem, 0, 0, r * 0.45); };
  return view.relief(`popup:${view.emblem}:${r}:${ink}`, {
    w: 2 * r, deep: 0.1, soft: 0.03, level: 0.4, hollow: 0.6, px: Math.min(100, 256 / r),
    colour(c) {
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, r); // the bulb sits under the middle
      glow.addColorStop(0.3, '#ffffff');
      glow.addColorStop(1, '#a8a8a8');
      c.fillStyle = glow;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.fillStyle = ink;
      marks(c);
    },
  }, (c) => {
    c.fillStyle = '#fff';
    marks(c);
    rays(c, 18, r * 0.74, r * 0.93, r * 0.07);
  });
}

export default {
  build(view, it, root) {
    const { r, kind } = it.cfg;
    const chrome = view.stock('rail', 'chrome');
    const at = view.P(it.def.x, it.def.y);
    view.still(turned([[r + 0.44, 0], [r + 0.4, LID, 0.05], [r + 0.1, LID, 0.02], [r + 0.1, 0]], { round: 0, seg: 40, steps: 1 }), view.stock('rail'), at);
    view.still(turned([[r + 0.11, 0.015], [0, 0.015]], { seg: 32 }), black(view), at, null, false);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.5; view.fasten('rivet', new THREE.Vector3(at.x + (r + 0.25) * Math.cos(a), LID - 0.02, at.z + (r + 0.25) * Math.sin(a)), 0.09); }

    const move = new THREE.Group(); // it hangs below the playfield, its top at 0
    move.position.copy(at);
    let paint = null;
    if (kind === 'post') {
      const [bead, groove] = [r - 0.02, r - 0.13];
      const sleeve = [[r * 0.6, TOUCH - 0.98], [r - 0.08, TOUCH - 0.98, 0.1], [bead, TOUCH - 0.5, 0.1], [groove, TOUCH - 0.42], [groove, TOUCH - 0.36], [r, TOUCH - 0.28, 0.06], [r, TOUCH + 0.28, 0.06], [groove, TOUCH + 0.36], [groove, TOUCH + 0.42], [bead, TOUCH + 0.5, 0.1], [r - 0.08, TOUCH + 0.84, 0.1], [r * 0.6, TOUCH + 0.84]];
      const pin = [[r * 0.66, -HIGH - 0.5], [r * 0.66, -0.4], [r * 0.94, -0.38], [r * 0.94, -0.12, 0.12], [r * 0.7, 0, 0.12], [r * 0.36, 0], [r * 0.3, -0.12], [0, -0.13]];
      move.add(new THREE.Mesh(turned(pin, { round: 0.03, seg: 28, steps: 2 }), chrome), new THREE.Mesh(turned(sleeve, { round: 0.03, seg: 28, steps: 2 }), view.stock('rubber')));
    } else {
      const M = view.skin.materials.target;
      const n = Math.max(8, Math.round(r * 9));
      paint = view.mat({ ...M, emissiveIntensity: 0.4 * (M.emissiveIntensity ?? 0.5) }, { relief: lid(view, r) }, 'target');
      move.add(new THREE.Mesh(seenFrom(turned([[r, -HIGH - 0.4], [r, -0.3], [r * 0.95, -0.12, 0.1], [r * 0.8, -0.02, 0.1], [0, 0]], { seg: 6 * n, steps: 2, flutes: { n, deep: Math.min(0.1, r * 0.1), from: 0.2 - HIGH, to: -0.36 } }), 'top'), paint));
    }
    for (const o of move.children) o.castShadow = o.receiveShadow = true;
    root.add(move);
    return { move, paint, glow: paint?.emissiveIntensity };
  },
  update(view, it, n) {
    const since = view.physics.time - it.hitT;
    n.move.position.y = LID + (HIGH - LID) * it.z;
    if (n.paint) n.paint.emissiveIntensity = n.glow * (0.4 + 0.6 * it.z) + flash(since); // its lamp is brighter while it is up
    else n.move.rotation.x = -0.07 * rock(since);
  },
};
