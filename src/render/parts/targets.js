// Standup targets: a moulded face on a spring-steel blade with a foam pad behind. Drop targets: tall faces that fall into a slot.
import * as THREE from 'three';
import { merge, outline, place, plate, seenFrom } from '../detail.js';
import { band, emblem } from '../draw.js';

const UP = [Math.PI / 2, 0, 0]; // stands a plate on its edge, its top to the front
const DROP = { h: 2.6, t: 0.34, deep: 2.56 }; // a dropped face still shows its top edge in the slot

const rock = (since) => (since < 0.6 ? Math.exp(-since * 9) * Math.sin(since * 48) : 0);
const slab = (w, from, to, r) => outline([[-w / 2, from], [w / 2, from], [w / 2, to], [-w / 2, to]], r);

/** Where a target stands: a frame with x along its face and z out of it, towards the ball. */
function frame(view, { a, b, back }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const away = back || [x - view.W / 2, y - view.L / 2]; // the body is behind the face: away from the middle unless the layout says otherwise
  let [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  if (nx * away[0] + ny * away[1] > 0) [nx, ny] = [-nx, -ny];
  const turn = Math.atan2(nx, -ny);
  const m = place(view.P(x, y, 0), [0, turn, 0]);
  const grp = new THREE.Group();
  grp.position.copy(view.P(x, y, 0));
  grp.rotation.set(0, turn, 0, 'YXZ');
  return { len, grp, at: (p, q) => m.clone().multiply(place(p, q)), point: (...p) => new THREE.Vector3(...p).applyMatrix4(m) };
}

/** Print and relief of a face: a raised rim, and in it whatever `marks` draws, in ink. */
const face = (view, key, w, h, r, marks) => view.relief(`${key}:${view.emblem}:${w}:${view.skin.palette.bg2}`, {
  w, h, deep: 0.12, soft: 0.03, level: 0.4, hollow: 0.6, px: 80,
  colour(c) { c.fillStyle = c.strokeStyle = view.skin.palette.bg2; marks(c); },
}, (c) => {
  c.fillStyle = c.strokeStyle = '#fff';
  c.lineWidth = 0.17;
  c.beginPath();
  c.roundRect(0.16 - w / 2, 0.16 - h / 2, w - 0.32, h - 0.32, r);
  c.stroke();
  marks(c);
});

export default {
  build(view, root) {
    const M = view.skin.materials;
    const steel = view.stock('rail');
    const foam = view.stock('rubber');
    const dark = new THREE.MeshBasicMaterial({ color: '#030306' });

    for (const s of view.layout.standups) {
      const { len, grp, at, point } = frame(view, s);
      const [h, low] = [2.5, 0.16];
      const print = face(view, 'standup', len, h, 0.34, (c) => { // a bullseye between bars
        band(c, 0, 0, 0.78, 0.92);
        emblem(c, view.emblem, 0, 0, 0.56);
        for (const k of [-1, 1]) for (let x = 1.16; x < len / 2 - 0.36; x += 0.27) { c.beginPath(); c.roundRect(k * x - 0.055, -0.78, 0.11, 1.56, 0.055); c.fill(); }
      });
      const mat = view.mat({ ...M.target, emissiveIntensity: 0.4 * (M.target.emissiveIntensity ?? 0.5) }, { relief: print }, 'target');
      const plastic = new THREE.Mesh(seenFrom(merge([[plate(slab(len, low, low + h, 0.45), 0.24, { round: 0.09, seg: 5 }), place([0, 0, -0.24], UP)]]), 'front'), mat);
      const blade = new THREE.Mesh(merge([[plate(slab(len - 0.3, 0.02, low + h - 0.12, 0.35), 0.05, { round: 0.015, steps: 1, seg: 2 }), place([0, 0, -0.29], UP)]]), steel);
      grp.add(plastic, blade);
      for (const o of [plastic, blade]) o.castShadow = o.receiveShadow = true;
      root.add(grp);
      view.still(plate(slab(len - 0.5, 0.3, low + h - 0.3, 0.3), 0.13, { round: 0.04, steps: 1, seg: 2 }), foam, at([0, 0, -0.42], UP));
      for (const k of [-1, 1]) { // its feet, screwed down in the gaps beside the face
        const x = k * (len / 2 + 0.3);
        view.still(plate(outline([[x - 0.3, -0.3], [x + 0.3, -0.3], [x + 0.3, 0.32], [x - 0.3, 0.32]], 0.1), 0.05, { round: 0.015, steps: 1, seg: 2 }), steel, at());
        view.still(plate(slab(0.6, 0, 1.1, 0.12), 0.05, { round: 0.015, steps: 1, seg: 2 }), steel, at([x, 0, -0.32], UP));
        view.fasten('screw', point(x, 0.05, 0), 0.2);
      }
      view.dyn.standups.push({ grp, mat, base: mat.emissiveIntensity, phys: view.physics.standups.find((x) => x.def.id === s.id) });
    }

    let mat = null;
    for (const d of view.physics.drops) {
      const { len, grp, at, point } = frame(view, d.def);
      mat ||= view.mat(M.dropTarget, { relief: face(view, 'drop', len, DROP.h, 0.16, (c) => {
        band(c, 0, -0.18, 0.72, 0.84);
        emblem(c, view.emblem, 0, -0.18, 0.56);
        for (const y of [0.78, 0.96]) { c.beginPath(); c.roundRect(0.42 - len / 2, y - 0.045, len - 0.84, 0.09, 0.045); c.fill(); }
      }) }, 'dropTarget');
      const m = new THREE.Mesh(seenFrom(merge([
        [plate(slab(len, -0.4, DROP.h, 0.2), DROP.t, { round: 0.08, seg: 4 }), place([0, 0, -DROP.t], UP)],
        [plate(slab(len * 0.7, 0, 0.4), 0.22, { round: 0.05, steps: 1 }), place([0, DROP.h - 0.56, -DROP.t])], // the ledge it hangs on when it is up
      ]), 'front', [len, 2 * (DROP.h / 2 + 0.2)]), mat);
      m.castShadow = m.receiveShadow = true;
      grp.add(m);
      root.add(grp);
      // the slot, and a trim plate around it
      const [front, behind, wide] = [0.34, -0.92, len / 2 + 0.37];
      const trim = outline([[-wide, -front], [wide, -front], [wide, -behind], [-wide, -behind]], 0.12);
      const slot = [[-len / 2 - 0.09, -0.09], [len / 2 + 0.09, -0.09], [len / 2 + 0.09, 0.76], [-len / 2 - 0.09, 0.76]];
      trim.holes.push(outline(slot));
      view.still(plate(trim, 0.07, { round: 0.025, steps: 1, seg: 3 }), steel, at());
      view.still(plate(outline(slot), 0.02, { round: 0 }), dark, at(), null, false);
      for (const k of [-1, 1]) view.fasten('rivet', point(k * (len / 2 + 0.23), 0.07, -0.3), 0.11);
      view.dyn.drops.push({ grp, m, d, up: -9 });
    }
  },
  update(view, { gt }) {
    for (const s of view.dyn.standups) {
      const t = gt - s.phys.hitT;
      s.mat.emissiveIntensity = s.base + Math.max(0, 1 - t / 0.25) * 2.5;
      s.grp.rotation.x = -0.14 * rock(t); // rocks on its blade; any further and the foam would come through the face
    }
    for (const s of view.dyn.drops) {
      if (!s.d.down && s.d.anim > 0) s.up = gt;
      s.m.position.y = -DROP.deep * s.d.anim + (s.d.anim ? 0 : 0.2 * rock(gt - s.up)); // the bank slams them up and they settle
      s.grp.rotation.x = -0.18 * rock(gt - s.d.hitT) * (1 - s.d.anim);
    }
  },
};
