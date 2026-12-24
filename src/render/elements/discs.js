// Spinning discs: a grooved rubber turntable with a swirl on it, level with the playfield, in a steel ring held by screws.
import * as THREE from 'three';
import { seenFrom, turned } from '../detail.js';
import { band, emblem } from '../draw.js';
import { bezel, mesh, printed } from './bowls.js';

const TAU = Math.PI * 2;

export default {
  build(view, it, root) {
    const { x, y, r, speed } = it.cfg;
    const pal = view.skin.palette;
    const [a = pal.accent, b = pal.accent2] = it.def.colors || [];
    const way = Math.sign(speed) || 1;
    // Long arms that trail behind as it turns: you see which way it goes even while it stands. With more of them a fast disc
    // would seem to turn backwards, like the wheels in a western
    const arms = Math.max(2, Math.min(4, Math.floor(175 / Math.abs(speed || 1))));
    const swirl = (c, from, wide) => {
      c.beginPath();
      for (const [q0, q1, on] of [[0, 1.1 * r, 0], [1.1 * r, 0, wide]]) for (let k = 0; k <= 30; k++) { const q = q0 + ((q1 - q0) * k) / 30; const t = way * (from + (q / r) * 1.5 + on); c.lineTo(q * Math.cos(t), q * Math.sin(t)); }
      c.fill();
    };
    const each = (fn) => { for (let i = 0; i < arms; i++) fn((i * TAU) / arms); };
    const rubber = printed(view, { roughness: 0.6, clearcoat: 0.15 }, `disc:${a}:${b}:${pal.text}:${r}:${way}:${arms}`, { w: 2 * r, deep: 0.1, soft: 0.03, level: 0.5, hollow: 0.7, worn: 0.2, finish: 'rubber' }, (c) => {
      c.fillStyle = b;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      each((from) => {
        c.fillStyle = a;
        swirl(c, from, Math.PI / arms);
        c.globalAlpha = 0.22; // the arm fades out behind
        for (let k = 1; k < 5; k++) swirl(c, from + Math.PI / arms, k * 0.07);
        c.globalAlpha = 1;
        c.fillStyle = pal.text;
        swirl(c, from, 0.045);
      });
      c.fillStyle = '#15161a';
      band(c, 0, 0, r - 0.3, r + 1);
    }, (c) => {
      c.fillStyle = '#c4c4c4';
      each((from) => swirl(c, from, Math.PI / arms));
      c.fillStyle = 'rgba(0,0,0,0.55)'; // the grooves that give it its grip
      for (let q = 1.6; q < r - 0.5; q += 0.42) band(c, 0, 0, q, q + 0.12);
      c.fillStyle = '#000';
      band(c, 0, 0, r - 0.16, r + 1);
    });

    const g = new THREE.Group();
    g.position.copy(view.P(x, y));
    const top = mesh(new THREE.CircleGeometry(r, 56).rotateX(-Math.PI / 2).translate(0, 0.03, 0), rubber, false);
    // the hub, flat enough for the ball to roll over
    const cap = view.relief(`discHub:${view.emblem}`, { w: 2.4, deep: 0.1, soft: 0.03, level: 0.5, hollow: 0.8, worn: 0.5, finish: 'brushed' }, (c) => {
      c.fillStyle = '#fff';
      band(c, 0, 0, 0.98, 1.06);
      emblem(c, view.emblem, 0, 0, 0.62);
    });
    const hub = mesh(seenFrom(turned([[1.2, 0.03], [1.12, 0.1, 0.06], [0, 0.12]], { seg: 32, steps: 2 }), 'top', [2.4, 2.4]), view.mat(view.skin.materials.rail, { relief: cap }, 'brushed'), false);
    g.add(top, hub);
    root.add(g);
    bezel(view, x, y, r);
    return g;
  },
  update(view, it, g) {
    g.rotation.y = it.angle;
  },
};
