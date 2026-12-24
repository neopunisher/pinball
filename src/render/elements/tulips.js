// Tulip: two enamelled petals with a rolled rim and veins on brass hinges, a lit cup between them, and below it a shield that
// swings up like a visor to let the ball out.
import * as THREE from 'three';
import { CUP, LIFT } from '../../core/elements/bowls.js';
import { HINGE, HOLE, PETAL, SHIELD } from '../../core/elements/tulips.js';
import { HARDWARE, merge, outline, place, plate, seenFrom, turned } from '../detail.js';
import { band, emblem, label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { spun } from '../parts/holes.js';
import { bezel, mesh, printed, sawn } from './bowls.js';
import { INK } from './kickbacks.js';

const LEAF = PETAL.high + 0.16; // cm: the leaves lie on top of the walls a ball meets, higher than the ball itself
const DRAWN = [4.4, 7.4]; // the drawing of a leaf, across and along

/** The outline of a leaf, k = 1 the right one: seen from above, its hinge at 0, 0, the tip up the table and turned in. */
function leaf(len, k) {
  const pts = [[-0.62, -0.5], [0.62, -0.62], [1.35, 0.35], [1.72, len * 0.4], [1.45, len * 0.72], [0.7, len + 0.05], [-0.55, len + 0.95], [-0.42, len * 0.74], [-0.72, len * 0.4], [-0.8, 0.3]].map(([x, y]) => new THREE.Vector2(k * x, y));
  return new THREE.SplineCurve([...pts, pts[0]]).getPoints(32).slice(0, -1);
}
/** Its veins: they part at the hinge, follow the bulge of the leaf and meet again at the tip. */
function veins(c, len, k) {
  c.beginPath();
  for (const s of [-0.62, -0.3, 0.05, 0.42, 0.82, 1.2]) {
    c.moveTo(k * s * 0.35, -0.35);
    c.bezierCurveTo(k * (0.1 + s), -len * 0.3, k * (0.25 + s * 1.05), -len * 0.72, k * (-0.42 + s * 0.12), -len - 0.62);
  }
}
function enamel(view, color, len, k) {
  const pts = leaf(len, k);
  const line = (c) => { c.beginPath(); for (const p of pts) c.lineTo(p.x, -p.y); c.closePath(); };
  const [w, h] = DRAWN;
  const at = (c, draw) => { c.save(); c.translate(0, h / 2 - 0.9); draw(); c.restore(); };
  const deep = `#${new THREE.Color(color).multiplyScalar(0.45).getHexString()}`;
  const pale = `#${new THREE.Color(color).lerp(new THREE.Color('#fff4e6'), 0.62).getHexString()}`;
  return printed(view, { roughness: 0.16, clearcoat: 1 }, `petal:${color}:${len}:${k}`, { w, h, deep: 0.2, soft: 0.07, level: 0.45, hollow: 0.35, worn: 0, finish: null, px: 64 }, (c) => at(c, () => {
    const g = c.createLinearGradient(0, 0.6, 0, -len - 0.9);
    for (const [t, col] of [[0, deep], [0.28, color], [0.7, color], [1, pale]]) g.addColorStop(t, col);
    c.fillStyle = g;
    c.fillRect(-w, -h, 2 * w, 2 * h);
    c.strokeStyle = pale;
    c.lineWidth = 0.05;
    veins(c, len, k);
    c.stroke();
    c.strokeStyle = pale;
    c.lineWidth = 0.3;
    line(c);
    c.stroke();
  }), (c) => at(c, () => {
    c.strokeStyle = '#fff';
    c.lineWidth = 0.42;
    line(c);
    c.stroke();
    c.strokeStyle = '#c4c4c4';
    c.lineWidth = 0.09;
    veins(c, len, k);
    c.stroke();
  }));
}
/** A petal: the wall that a ball meets, and the leaf on it, domed a little. */
function petal(len, k) {
  const wall = outline([...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 8; return [PETAL.base * Math.cos(a), PETAL.base * Math.sin(a)]; }), ...Array.from({ length: 9 }, (_, i) => { const a = (i * Math.PI) / 8; return [PETAL.tip * Math.cos(a), len + PETAL.tip * Math.sin(a)]; })]);
  const top = plate(new THREE.Shape(leaf(len, k)), 0.3, { round: 0.14, steps: 2, seg: 8 });
  const g = merge([[plate(wall, PETAL.high + 0.1, { round: 0.06, steps: 1 }), place([0, 0.06, 0])], [top, place([0, LEAF, 0])]]);
  const { position: p, uv } = g.attributes;
  const plain = 0.5 + (k * 2.12) / DRAWN[0]; // beside the leaf the drawing has its colours, but no veins
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getY(i) < LEAF - 0.01 ? plain : 0.5 + p.getX(i) / DRAWN[0], 0.9 / DRAWN[1] - p.getZ(i) / DRAWN[1]);
  return g;
}

/** The outline of the shield, half of it: from the hinge over its scroll down to the point. */
const HALF = [[2.55, 0.62], [3.05, 0.3], [3.1, -0.35], [2.72, -0.8], [2.86, -1.5], [2.62, -2.4], [1.85, -3.15], [0.9, -3.5], [0, -3.95]];
function shield(view, text) {
  const line = [...HALF, ...HALF.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-1.62, 0.5], [-1.55, -0.5], [-0.95, -1.28], [0, -1.55], [0.95, -1.28], [1.55, -0.5], [1.62, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
  const ring = (r0, r1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, Math.PI, 2 * Math.PI); s.absarc(0, 0, r0, 2 * Math.PI, Math.PI, true); s.closePath(); return s; };
  const curve = new THREE.SplineCurve([...line, line[0]]).getPoints(60).slice(0, -1);
  const face = seenFrom(plate(new THREE.Shape(curve), 0.26, { round: 0.12, steps: 1, seg: 4 }), 'top', [6.6, 5]);
  const wall = plate(ring(HINGE - SHIELD, HINGE + SHIELD), PETAL.high - 0.2, { round: 0.08, steps: 1, seg: 18 });
  const { uv } = wall.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.02);
  const pal = view.skin.palette;
  const say = (c) => { if (text) label(c, String(text).toUpperCase(), 0, 0.72, 0.92, { fit: 4.1 }); else emblem(c, view.emblem, 0, 0.82, 0.72); };
  const y0 = (0.72 - 4.05) / 2; // the middle of the drawing
  const drawn = printed(view, { roughness: 0.22, metalness: 0.92 }, `shield:${text}:${view.emblem}:${pal.accent}`, { w: 6.6, h: 5, deep: 0.14, soft: 0.04, hollow: 0.55, worn: 0.4, finish: 'brushed', px: 72 }, (c) => {
    c.fillStyle = '#e9e4d8';
    c.fillRect(-4, -4, 8, 8);
    c.fillStyle = INK;
    say(c);
  }, (c) => {
    c.save();
    c.translate(0, y0);
    c.beginPath();
    for (const p of curve) c.lineTo(p.x, -p.y);
    c.closePath();
    c.strokeStyle = '#fff';
    c.lineWidth = 0.4;
    c.stroke();
    for (const k of [-1, 1]) { band(c, k * 2.45, 0.1, 0.2, 0.34); }
    c.restore();
    c.fillStyle = '#000';
    say(c);
  });
  const rivets = [[-2.2, -2.2], [2.2, -2.2], [0, -3.35]].map(([x, y]) => [HARDWARE.rivet.shape().scale(0.17, 0.17, 0.17), place([x, 0.24, -y])]);
  for (const [r] of rivets) for (let i = 0; i < r.attributes.uv.count; i++) r.attributes.uv.setXY(i, 0.5, 0.02);
  return mesh(merge([[wall, place([0, 0.05 - PETAL.high, 0])], [face], ...rivets]), drawn);
}

export default {
  build(view, it, root) {
    const { x, y, angle, len, to, text } = it.cfg;
    const pal = view.skin.palette;
    const color = it.cfg.color || pal.accent2;
    const brass = view.stocks.get('brass') || view.stocks.set('brass', view.mat({ color: '#d9a441', roughness: 0.26, metalness: 1 }, {}, 'brushed')).get('brass');
    sawn(view, x, y, HOLE);
    bezel(view, x, y, HOLE, 3);
    const end = to ? 5 : CUP + 0.45;
    view.still(turned([[HOLE, -1.25], [HOLE - 0.05, -1.3, 0], [HOLE - 0.05, -end, 0.4], [0, -end]], { seg: 28, steps: 2 }), view.stock('bumperBody', 'brushed'), view.P(x, y));
    const glow = lit(view, turned([[HOLE - 0.02, -0.3], [HOLE - 0.09, -0.36], [HOLE - 0.09, -0.62], [HOLE - 0.02, -0.68]], { round: 0, seg: 32 }), view.mat({ color: pal.accent2, roughness: 0.4 }), [place(view.P(x, y))], 'outgoingLight = 0.5 * outgoingLight + glow;');
    root.add(glow);

    const g = new THREE.Group();
    g.position.copy(view.P(x, y));
    g.rotation.y = angle - Math.PI / 2;
    root.add(g);
    const petals = it.petals.map((p) => {
      const m = mesh(petal(len, p.k), enamel(view, color, len, p.k));
      m.position.set(p.k * HINGE, 0, 0);
      g.add(m);
      return m;
    });
    // hinge pins right through the petals, with fluted caps
    const pin = () => turned([[0.6, 0], [0.55, 0.08, 0.04], [0.3, 0.1, 0.04], [0.3, LEAF + 0.3, 0.02], [0.46, LEAF + 0.3, 0.05], [0.46, LEAF + 0.56, 0.08], [0.2, LEAF + 0.68, 0.06], [0, LEAF + 0.7]], { seg: 24, steps: 1, flutes: { n: 8, deep: 0.08, from: LEAF + 0.31, to: LEAF + 0.6 } });
    const caps = mesh(merge([1, -1].map((k) => [pin(), place([k * HINGE, 0, 0])])), brass);
    g.add(caps);
    const visor = new THREE.Group();
    visor.position.y = PETAL.high + 0.05;
    visor.add(shield(view, text));
    g.add(visor);
    const plunger = to ? null : mesh(seenFrom(turned([[0.95, 0], [0.95, 0.24, 0.05], [0, 0.26]], { seg: 24, steps: 1 }), 'top', [5.2, 5.2]), view.mat(view.skin.materials.rail, { relief: spun(view) }, 'brushed'));
    if (plunger) { plunger.position.copy(view.P(x, y)); root.add(plunger); }
    return { petals, visor, glow, plunger, color: new THREE.Color(pal.accent2), up: 0, v: 0, lit: null };
  },
  update(view, it, n, dt, t) {
    const { time } = view.physics;
    for (const [i, p] of it.petals.entries()) {
      const since = time - p.hitT;
      n.petals[i].rotation.y = -p.k * p.a + (since < 0.5 ? 0.035 * Math.sin(since * 70) * Math.exp(-9 * since) : 0);
      n.petals[i].rotation.x = since < 0.5 ? 0.02 * Math.sin(since * 95) * Math.exp(-9 * since) : 0;
    }
    // the visor is thrown up by the ball, falls shut by itself and rattles
    const goal = it.out ? 1.25 : 0;
    if (goal || n.up || n.v) {
      const h = Math.min(dt, 0.03);
      n.v += goal ? 520 * h : -70 * h;
      n.up += n.v * h;
      if (n.up > 1.25) { n.up = 1.25; n.v = 0; }
      if (n.up < 0) { n.up = 0; n.v = n.v < -1.5 ? -0.3 * n.v : 0; }
      n.visor.rotation.x = -n.up;
    }
    const since = time - it.inT;
    const k = since < 0.9 ? 1.2 + Math.sin(since * 40) : it.on ? 1.1 + 0.4 * Math.sin(t * 5) : 0.22;
    if (k !== n.lit) { n.lit = k; shine(n.glow, 0, n.color, k); }
    if (n.plunger) {
      const { hold } = it.cfg;
      const up = it.held ? (it.timer - it.extra - hold) / LIFT : 1 - (time - it.fireT) / 0.25;
      n.plunger.position.y = -0.27 - CUP * (1 - Math.max(0, Math.min(1, up)));
    }
  },
};
