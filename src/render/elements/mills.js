// Mill: a wind wheel on a steel pin. Enamelled sails between two brass rails and a brass post at the end, which is what the ball
// meets, a fluted hub, and on top a rosette in the colours of the sails.
// Built round the pin: y up, the first sail along x.
import * as THREE from 'three';
import { HUB, TALL, THICK } from '../../core/elements/mills.js';
import { disc, merge, place, plate, outline, seenFrom, turned } from '../detail.js';
import { band, emblem } from '../draw.js';
import { UP, ink, printed } from './captives.js';
import { stick } from './lifts.js';

const LOW = 0.45; // cm: the sails clear the playfield by this much
const SAIL = 0.16; // how thick one is

/** The sails' print, both colours side by side: a bright border, slats that lie aslant and the emblem at the outer end. */
function sails(view, w, h) {
  const { accent, accent2 } = view.skin.palette;
  const dark = ink(view);
  const each = (c, fn) => [-1, 1].forEach((k) => { c.save(); c.translate((k * w) / 2, 0); c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); fn(k); c.restore(); });
  const slats = (c) => { for (let x = -w; x < w * 0.2; x += 0.42) { c.beginPath(); c.moveTo(x, h / 2 - 0.25); c.lineTo(x + 0.7, 0.25 - h / 2); c.lineTo(x + 0.9, 0.25 - h / 2); c.lineTo(x + 0.2, h / 2 - 0.25); c.fill(); } };
  return [`sail:${view.emblem}:${w.toFixed(2)}:${accent}:${accent2}:${dark}`, { w: 2 * w, h, deep: 0.1, soft: 0.03, level: 0.4, hollow: 0.55, worn: 0.3, px: 72,
    colour: (c) => each(c, (k) => {
      c.fillStyle = k < 0 ? accent : accent2;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = '#f6efdc';
      slats(c);
      c.fillStyle = k < 0 ? accent : accent2;
      c.beginPath(); c.arc(w / 2 - 0.85, 0, 0.78, 0, 7); c.fill();
      c.fillStyle = dark;
      emblem(c, view.emblem, w / 2 - 0.85, 0, 0.5);
    }) }, (c) => each(c, () => {
    c.fillStyle = c.strokeStyle = '#fff';
    slats(c);
    c.lineWidth = 0.13;
    c.strokeRect(0.08 - w / 2, 0.08 - h / 2, w - 0.16, h - 0.16);
    band(c, w / 2 - 0.85, 0, 0.66, 0.78);
    emblem(c, view.emblem, w / 2 - 0.85, 0, 0.5);
  })];
}

export default {
  build(view, it, root) {
    const pal = view.skin.palette;
    const { len, blades: n } = it.cfg;
    const at = view.P(it.def.x, it.def.y);
    const w = len - 2 * THICK - HUB + 0.12;
    const h = TALL - LOW - 0.36;
    const mid = LOW + 0.18 + h / 2;
    const v = (x, y) => new THREE.Vector3(x, y, 0);

    const cloth = merge(Array.from({ length: n }, (_, i) => {
      const g = seenFrom(plate(outline([[0, 0], [w, 0], [w, h], [0, h]], 0.05), SAIL, { round: 0.04, steps: 1 }));
      // the plate's face carries the print; one colour after the other
      const { uv } = g.attributes;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + (i % 2)) / 2);
      return [g, place([0, 0, 0], [0, i * it.step, 0]).multiply(place([HUB - 0.06, mid - h / 2, -SAIL / 2], UP))];
    }));
    const brass = merge([
      ...Array.from({ length: n }, (_, i) => i * it.step).flatMap((a) => [
        [turned([[0, LOW - 0.1], [THICK, LOW - 0.1, 0.06], [THICK, LOW + 0.24, 0], [THICK - 0.05, LOW + 0.28, 0], [THICK - 0.05, TALL - 0.28, 0], [THICK, TALL - 0.24, 0], [THICK, TALL, 0.1], [0.08, TALL + 0.05, 0], [0, TALL + 0.16]], { seg: 10, steps: 1 }), place(null, [0, a, 0]).multiply(place([len - THICK, 0, 0]))],
        ...[LOW + 0.1, TALL - 0.12].map((y) => { const [g, m] = stick(v(HUB - 0.1, y), v(len - THICK, y), 0.1); return [g, place(null, [0, a, 0]).multiply(m)]; }),
      ]),
      [turned([[0, 0.2], [HUB, 0.2, 0.06], [HUB, 0.5, 0.05], [HUB - 0.12, 0.6, 0.05], [HUB - 0.12, TALL - 0.3, 0.05], [HUB + 0.06, TALL - 0.16, 0.05], [HUB + 0.06, TALL + 0.2, 0.08], [0, TALL + 0.2]], { seg: 54, steps: 1, flutes: { n: 9, deep: 0.07, from: 0.65, to: TALL - 0.35 } })],
    ]);
    const top = 1.02;
    const rosette = printed(view, { color: '#ffffff', roughness: 0.3, clearcoat: 0.6 }, `rosette:${n}:${pal.accent}:${pal.accent2}`, { w: 2 * top, h: 2 * top, deep: 0.1, soft: 0.03, level: 0.4, hollow: 0.5, px: 96,
      colour(c) {
        for (let i = 0; i < 2 * n; i++) {
          const a = (i * Math.PI) / n;
          c.fillStyle = i % 2 ? '#f6efdc' : (i / 2) % 2 ? pal.accent2 : pal.accent;
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, top, a, a + Math.PI / n + 0.01); c.fill();
        }
      } }, (c) => {
      c.strokeStyle = '#fff';
      c.lineWidth = 0.05;
      for (let i = 0; i < 2 * n; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(top * Math.cos((i * Math.PI) / n), top * Math.sin((i * Math.PI) / n)); c.stroke(); }
      c.fillStyle = '#fff';
      band(c, 0, 0, top - 0.12, top);
    });
    const cap = merge([[seenFrom(turned([[0, 0], [top - 0.1, 0, 0.04], [top, 0.1, 0.05], [top - 0.05, 0.22, 0.07], [0.3, 0.42, 0.1], [0, 0.42]], { seg: 32, steps: 2 })), place([0, TALL + 0.18, 0])]]);

    const wheel = new THREE.Group();
    wheel.position.copy(at);
    for (const [g, m] of [[cloth, printed(view, { color: '#ffffff', roughness: 0.38, clearcoat: 0.5 }, ...sails(view, w, h))], [brass, view.mat({ color: '#d9a441', roughness: 0.26, metalness: 1 }, {}, 'brushed')], [cap, rosette]]) {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = mesh.receiveShadow = true;
      wheel.add(mesh);
    }
    root.add(wheel);
    const steel = view.stock('rail');
    view.still(turned([[1.12, 0], [1.08, 0.08, 0.04], [0.8, 0.12, 0.03], [0.74, 0.2, 0.04], [0, 0.2]], { seg: 28, steps: 1 }), steel, at);
    for (let i = 0; i < 3; i++) view.fasten('screw', at.clone().add(new THREE.Vector3(0.94 * Math.cos(2.1 * i + 0.5), 0.09, 0.94 * Math.sin(2.1 * i + 0.5))), 0.11);
    view.still(disc(0.16, 0.3, 0.05, 0.16, { seg: 12, steps: 1 }), steel, at.clone().setY(at.y + TALL + 0.55));
    view.fasten('acorn', at.clone().setY(at.y + TALL + 0.6), 0.24);
    return { wheel, at, tilt: 0, v: 0 };
  },
  update(view, it, n, dt) {
    n.wheel.rotation.y = it.a;
    // struck, it rattles a little on its pin
    const since = view.physics.time - it.hitT;
    const k = since < 0.35 ? 0.05 * it.hitK * Math.exp(-since * 12) * Math.sin(since * 70) : 0;
    if (k === n.tilt) return;
    n.tilt = k;
    n.wheel.rotation.x = k;
    n.wheel.rotation.z = 0.6 * k;
  },
};
