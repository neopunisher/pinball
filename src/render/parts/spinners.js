// Spinners: a printed sheet-metal flap on a wire between two folded strips of steel. It hangs heavy side down, in the ball's way.
import * as THREE from 'three';
import { disc, merge, outline, place, plate, rod, sweep } from '../detail.js';
import { disk, emblem, rays } from '../draw.js';

const AXIS = 2.95; // the ball just fits under the wire
const [TOP, LOW] = [1.3, 2.2]; // how far the flap reaches above and below it
const [WIDE, SHEET] = [0.46, 0.06]; // the brackets' steel
// a bracket seen along the lane, [out from the end of the spinner's line, height]: a foot that the ball rolls over, then up
// along the wall, which may be hollowed out where the ball touches it, and in to the wire
const SIDE = [[-0.24, 0.03], [0.14, 0.03], [0.2, 0.09], [0.22, 0.2], [0.5, 0.74], [0.55, 0.9], [0.55, 1.78], [0.51, 1.93], [0.31, 2.26], [0.27, 2.4], [0.27, AXIS]];

/** Both sides of the flap in one drawing: the front above, the back below, as it shows once the flap has turned over. */
function decal(view, w) {
  const P = view.skin.palette;
  const h = TOP + LOW;
  const sides = (c, paint) => [[P.accent, P.accent2], [P.accent2, P.accent]].forEach(([ground, ink], i) => {
    c.save();
    c.beginPath();
    c.rect(-w / 2, (i - 1) * h, w, h);
    c.clip();
    c.translate(0, (i - 0.5) * h); // the middle of this side
    paint(ground, ink, (i ? -1 : 1) * (TOP / 2 + 0.05)); // the emblem sits in the larger half
    c.restore();
  });
  const frame = (c) => { c.lineWidth = 0.13; c.beginPath(); c.roundRect(0.2 - w / 2, 0.2 - h / 2, w - 0.4, h - 0.4, 0.16); c.stroke(); };
  return view.relief(`spinner:${view.emblem}:${w}:${P.accent}:${P.accent2}:${P.bg2}`, {
    w, h: 2 * h, deep: 0.05, soft: 0.02, level: 0.4, hollow: 0.45, px: 73,
    colour(c) {
      sides(c, (ground, ink, y) => {
        c.fillStyle = ground;
        c.fillRect(-w / 2, -h / 2, w, h);
        c.save();
        c.translate(0, y);
        c.fillStyle = P.bg2;
        rays(c, 16, 0, 6, 0.42);
        for (const [r, tone] of [[0.92, ground], [0.82, P.bg2]]) { c.fillStyle = tone; disk(c, 0, 0, r); }
        c.fillStyle = ink;
        emblem(c, view.emblem, 0, 0, 0.62);
        c.restore();
        c.strokeStyle = ink;
        frame(c);
      });
    },
  }, (c) => sides(c, (_ground, _ink, y) => {
    c.fillStyle = c.strokeStyle = '#fff';
    frame(c);
    emblem(c, view.emblem, 0, y, 0.62);
  }));
}

/** The flap: thin sheet that bulges around the wire, its upper and lower edge rolled up. */
function flap(w) {
  const curl = (y, r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [r * Math.cos(a), y + r * Math.sin(a), 0]; });
  const half = [...curl(-LOW + 0.09, 0.09, -Math.PI / 2, 1.2, 5), ...curl(0, 0.17, -1.35, 1.35, 6), ...curl(TOP - 0.09, 0.09, -1.2, Math.PI / 2, 5)];
  const back = half.slice(1, -1).reverse().map(([x, y]) => [-x, y, 0]);
  const g = sweep([...half, ...back], [new THREE.Vector3(-w / 2, 0, 0), new THREE.Vector3(w / 2, 0, 0)], { round: 0.02, steps: 1 });
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) { // front: the upper half of the drawing. Back: the lower half, the right way up once it has turned over
    const y = (p.getY(i) + LOW) / (TOP + LOW);
    uv.setXY(i, 0.5 + p.getX(i) / w, n.getZ(i) >= 0 ? 0.5 + 0.5 * y : 0.5 - 0.5 * y);
  }
  return g;
}

/** A bracket: the line of SIDE drawn as thick as the sheet and as wide as the strip. k: -1 left, 1 right. */
function strip(k) {
  const edge = (out) => SIDE.map(([x, y], i) => {
    const [a, b] = [SIDE[Math.max(0, i - 1)], SIDE[Math.min(SIDE.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [k * (x + (out * (b[1] - a[1])) / len), y - (out * (b[0] - a[0])) / len];
  });
  return plate(outline([...edge(SHEET / 2), ...edge(-SHEET / 2).reverse()]), WIDE, { round: 0.015, steps: 1 });
}

export default {
  build(view, root) {
    const M = view.skin.materials;
    const steel = view.stock('rail', 'chrome');
    const folded = view.stock('rail');
    for (const s of view.physics.spinners) {
      const w = s.def.w - 0.3;
      const at = view.P(s.def.x, s.def.y, 0);
      const print = decal(view, w);
      const grp = new THREE.Group();
      grp.position.copy(at).setY(AXIS);
      const plastic = new THREE.Mesh(flap(w), view.mat(print ? { color: '#ffffff', roughness: 0.4, metalness: 0.1 } : M.plastic, { relief: print }, 'plastic'));
      const end = s.def.w / 2 + 0.35;
      const wire = new THREE.Mesh(merge([[rod([new THREE.Vector3(-end, 0, 0), new THREE.Vector3(end, 0, 0)], 0.075, { seg: 8 })], ...[-1, 1].map((k) => [disc(0.14, 0.12, 0.03, 0.14, { seg: 12, steps: 1 }), place([k * (w / 2 + 0.09) - 0.06, 0, 0], [0, 0, -Math.PI / 2])])]), steel);
      for (const o of [plastic, wire]) o.castShadow = o.receiveShadow = true;
      grp.add(plastic, wire);
      root.add(grp);
      for (const k of [-1, 1]) {
        const x = at.x + (k * s.def.w) / 2;
        view.still(strip(k), folded, place([x, 0, at.z - WIDE / 2], [Math.PI / 2, 0, 0]));
        view.still(disc(WIDE / 2, SHEET, 0.015, WIDE / 2, { seg: 14, steps: 1 }), folded, place([x + k * SIDE.at(-1)[0] - SHEET / 2, AXIS, at.z], [0, 0, -Math.PI / 2])); // its round end
        view.fasten('screw', new THREE.Vector3(x - k * 0.03, SHEET, at.z), 0.13);
      }
      view.dyn.spinners.push({ grp, s, was: s.angle, at: view.physics.time, a: 0, w: 0 });
    }
  },
  update(view, { gt }) {
    for (const o of view.dyn.spinners) {
      const h = Math.min(0.05, gt - o.at);
      o.at = gt;
      if (o.s.omega) { // driven by the ball
        o.a += o.s.angle - o.was;
        o.w = o.s.omega;
      } else { // then it swings until its heavy side is down
        o.w += (-90 * Math.sin(o.a) - 3 * o.w) * h;
        o.a += o.w * h;
      }
      o.was = o.s.angle;
      o.grp.rotation.x = o.a + 0.3 * Math.sin(o.a); // quick at the bottom, slow over the top
    }
  },
};
