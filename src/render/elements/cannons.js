// Cannon: a ship's gun on a wooden carriage, on a steel turntable. Loaded, a spark runs along its fuse.
import * as THREE from 'three';
import { GUN } from '../../core/elements/cannons.js';
import { HARDWARE, disc, merge, place, plate, rod, seenFrom, turned } from '../detail.js';
import { band, emblem, rays } from '../draw.js';
import { INK, pit, printed } from './kickbacks.js';

const HIGH = 1.35; // cm: the middle of the barrel, as high as the middle of the ball
const OUT = GUN.bore + 2 * GUN.wall; // its thickest rings, where a ball touches it
const BACK = GUN.throat + 0.25; // along the part, where the barrel begins and ends
const FRONT = GUN.muzzle + GUN.wall;
const CHEEK = 0.25; // half as thick as the planks of the carriage
const PROUD = 0.08; // the wheels stand out this far beside these
const TABLE = 4.3;

/** Turned on a lathe, then laid down along the part: [[radius, along], ...]. */
const lying = (outline, opts) => turned(outline, opts).rotateZ(-Math.PI / 2).translate(0, HIGH, 0);

/** The barrel as cast: mouldings all round it, and the machine's emblem on top. */
function barrel(view) {
  const [w, h] = [2 * Math.PI * OUT, FRONT - BACK];
  const g = turned([[GUN.bore, BACK + 0.5], [GUN.bore, BACK, 0.1], [1.9, BACK, 0.1], [1.9, 5.2], [1.94, 5.5, 0.3], [OUT, 5.9, 0.3], [OUT, FRONT, GUN.wall], [GUN.bore, FRONT, GUN.wall - 0.02], [GUN.bore, FRONT - 0.5]], { seg: 32, steps: 1 });
  const { position, normal, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) if (Math.abs(normal.getY(i)) < 0.9) uv.setY(i, (position.getY(i) - BACK) / h);
  const at = (s) => h / 2 - (s - BACK);
  const drawn = view.relief(`gun:${view.emblem}`, { w, h, deep: 0.12, soft: 0.035, level: 0.5, hollow: 0.6, worn: 0.6, finish: 'cast', px: 40 }, (c) => {
    c.fillStyle = '#fff';
    for (const s of [1.4, 1.6, 2.9, 3.7, 5.05, 5.25]) c.fillRect(-w / 2, at(s) - 0.05, w, 0.1);
    emblem(c, view.emblem, -w / 4, at(4.25), 0.58); // a quarter of the way round is the top
    c.fillStyle = '#000';
    c.beginPath();
    c.arc(-w / 4, at(1.2), 0.12, 0, 7);
    c.fill();
  });
  return [g.rotateZ(-Math.PI / 2).translate(0, HIGH, 0), drawn];
}

/** The turntable: a dark, ridged plate in a steel ring with a mark every five degrees. */
const deck = (view) => printed(view, { color: '#ffffff', roughness: 0.42, metalness: 0.6 }, 'turntable', { w: 2 * TABLE, deep: 0.06, soft: 0.025, level: 0.5, hollow: 0.5, worn: 0.5, finish: 'brushed', px: 59 }, (c) => {
  c.fillStyle = '#b4bac4';
  c.fillRect(-TABLE, -TABLE, 2 * TABLE, 2 * TABLE);
  c.fillStyle = '#3c424d';
  band(c, 0, 0, 0, TABLE - 0.48);
  c.fillStyle = INK;
  rays(c, 72, TABLE - 0.3, TABLE - 0.12, 0.04);
}, (c) => {
  c.fillStyle = '#fff';
  for (let r = 0.35; r < TABLE - 0.6; r += 0.42) band(c, 0, 0, r, r + 0.2);
  c.fillStyle = '#000';
  rays(c, 72, TABLE - 0.3, TABLE - 0.12, 0.04);
});

export default {
  build(view, it, root) {
    const M = view.skin.materials;
    const pal = view.skin.palette;
    const at = view.P(it.def.x, it.def.y);
    view.still(seenFrom(turned([[TABLE, 0], [TABLE - 0.03, 0.12, 0.05], [TABLE - 0.42, 0.12, 0.04], [TABLE - 0.48, 0.06, 0.03], [0, 0.06]], { seg: 48, steps: 1 })), deck(view), at);
    for (let i = 0; i < 4; i++) view.fasten('screw', at.clone().add(new THREE.Vector3((TABLE - 0.22) * Math.cos((i + 0.5) * Math.PI / 2), 0.1, (TABLE - 0.22) * Math.sin((i + 0.5) * Math.PI / 2))), 0.14);

    // The carriage: two cheeks that open towards the back and come down in steps, on four wheels. Together they are as
    // thick as the wall a ball meets there: the cheek on the inside, the wheels on the outside
    const slope = (it.cfg.r - GUN.bore) / (GUN.tail + GUN.throat);
    const beside = (s) => GUN.bore + GUN.wall + Math.max(0, GUN.throat - s) * slope;
    const cheek = (side, s0, s1, tall) => {
      const across = (s) => side * (beside(s) + GUN.wall - PROUD - CHEEK);
      const a = Math.atan2(across(s1) - across(s0), s1 - s0);
      const p = new THREE.Shape();
      p.absarc(s0, across(s0), CHEEK, a + Math.PI / 2, a + Math.PI * 1.5);
      p.absarc(s1, across(s1), CHEEK, a - Math.PI / 2, a + Math.PI / 2);
      p.closePath();
      return [plate(p, tall - 0.12, { round: 0.07, steps: 1, seg: 4 }), place([0, 0.12, 0])];
    };
    /** Something round on the outside of a cheek, `out` cm into it from where a ball would touch. */
    const outside = (g, side, s, y, out) => [g, place([s, y, -side * (beside(s) + GUN.wall - out)], [0, s < GUN.throat ? -side * Math.atan(slope) : 0, 0]).multiply(place(null, [(-side * Math.PI) / 2, 0, 0]))];
    const sides = [-1, 1];
    const wheels = sides.flatMap((k) => [[k, -1.75], [k, 2.6]]);
    const fuse = new THREE.CatmullRomCurve3([[1.2, 3.3], [1.05, 3.62], [0.5, 3.78], [-0.1, 3.6], [-0.45, 3.3]].map(([s, y]) => new THREE.Vector3(s, y, 0)));
    const wood = merge([
      ...sides.flatMap((k) => [cheek(k, -GUN.tail, -1.2, 2.15), cheek(k, -1.3, GUN.throat, GUN.cheek), cheek(k, GUN.throat, 3.4, 2.45)]),
      ...wheels.map(([k, s]) => outside(turned([[0.82, 0], [0.82, 0.24, 0.04], [0.66, 0.24, 0], [0.62, 0.18, 0], [0, 0.18]], { seg: 16, steps: 1 }), k, s, 0.88, 0.24)),
      [rod(fuse.getPoints(8), 0.08, { seg: 5, bend: 0 })],
    ]);

    // the barrel in the machine's dark metal, a little lighter, or it is lost on a dark playfield
    const [tube, drawn] = barrel(view);
    const dark = '#' + new THREE.Color(M.bumperBody.color).lerp(new THREE.Color('#a4aebd'), 0.25).getHexString();
    const iron = merge([
      [tube],
      [disc(0.4, 2 * OUT, 0.08, 0.4, { seg: 14, steps: 1 }), place([2, 2.35, -OUT], [Math.PI / 2, 0, 0])], // the pins it lies on, in their straps
      ...sides.map((k) => [rod([[1.42, 2.42], [1.5, 2.72], [1.8, 2.88], [2.2, 2.88], [2.5, 2.72], [2.58, 2.42]].map(([s, y]) => new THREE.Vector3(s, y, k * (OUT - 0.22))), 0.1, { seg: 6, bend: 0 })]),
      ...wheels.map(([k, s]) => outside(turned([[0.24, 0], [0.24, 0.12, 0.05], [0, 0.15]], { seg: 10, steps: 1 }), k, s, 0.88, 0.15)),
      ...sides.flatMap((k) => [-2.7, 0.1].map((s) => outside(HARDWARE.rivet.shape().scale(0.18, 0.18, 0.18), k, s, 1.8, PROUD))),
    ]);
    const ring = (s, w, r) => [lying([[r - 0.07, s], [r, s + 0.07], [r, s + w - 0.07], [r - 0.07, s + w]], { seg: 32, round: 0 })];
    const brass = merge([ring(0.75, 0.38, 1.96), ring(3.15, 0.3, 1.96), ring(5.98, 0.3, OUT + 0.005)]);
    const bore = merge([
      [new THREE.CylinderGeometry(GUN.bore - 0.01, GUN.bore - 0.01, FRONT - BACK - 0.7, 24, 1, true).rotateZ(-Math.PI / 2).translate((FRONT + BACK) / 2, HIGH, 0)],
      [new THREE.PlaneGeometry(FRONT - BACK - 0.7, 2 * GUN.bore).rotateX(-Math.PI / 2).translate((FRONT + BACK) / 2, 0.09, 0)],
    ]);

    const g = new THREE.Group();
    g.position.copy(at);
    const gun = new THREE.Group();
    for (const [geometry, mat] of [[wood, view.stock('wall')], [iron, view.mat({ color: dark, roughness: 0.42, metalness: 0.65 }, { relief: drawn }, 'cast')], [brass, view.mat({ color: pal.accent, roughness: 0.28, metalness: 1 }, {}, 'brushed')], [bore, pit(view)]]) {
      const m = new THREE.Mesh(geometry, mat);
      m.castShadow = m.receiveShadow = true;
      gun.add(m);
    }
    const ember = new THREE.Mesh(merge([
      [new THREE.SphereGeometry(0.14, 8, 5)],
      ...Array.from({ length: 9 }, (_, i) => [new THREE.ConeGeometry(0.05, 0.3 + 0.1 * (i % 3), 3, 1, true).translate(0, 0.26, 0), place(null, [i * 2.4, 0, i * 1.7])]),
    ]), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    gun.add(ember);
    g.add(gun);
    root.add(g);
    return { g, gun, fuse, ember, hot: new THREE.Color(pal.accent2).lerp(new THREE.Color('#ffffff'), 0.5), fired: it.fireT };
  },
  update(view, it, n, dt, t) {
    n.g.rotation.y = it.a;
    const since = it.fireT == null ? 9 : view.physics.time - it.fireT;
    n.gun.position.x = -0.6 * Math.max(0, Math.min(since / 0.02, 1 - (since - 0.05) / 0.3)); // it jumps back, then rolls forward again
    // loaded, a spark runs along the fuse and gets there when the cannon fires by itself
    n.ember.visible = !!it.held;
    if (it.held) {
      n.fuse.getPoint(1 - Math.min(1, Math.max(0, it.timer - it.extra) / it.cfg.wait), n.ember.position);
      n.ember.rotation.set(t * 41, t * 23, 0); // it spits
      n.ember.material.color.copy(n.hot).multiplyScalar(5 + 2 * Math.sin(t * 60) + Math.sin(t * 97));
    }
    if (it.fireT !== n.fired) {
      n.fired = it.fireT;
      const x = it.def.x + Math.cos(it.a) * 6.8;
      const y = it.def.y + Math.sin(it.a) * 6.8;
      view.fx.burst(x, y, { count: 34, color: '#ffc65a', speed: 90, up: 12, life: 0.22, size: 0.7, z: HIGH, spread: 0.7, dir: it.a });
      view.fx.burst(x, y, { count: 16, color: '#8a8a92', speed: 26, up: 16, life: 0.8, size: 1.1, z: HIGH + 0.4, spread: 1.4, dir: it.a, gravity: 0.1 });
    }
  },
};
