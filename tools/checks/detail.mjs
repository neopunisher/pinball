// The detail kit (src/render/detail.js): its shapes are closed, face outwards and stay inside the size that was asked for.
// That last one matters: the ball bounces off the layout's outline, so a part that grew past it would be hit from thin air.
import * as THREE from 'three';
import { faults } from '../../src/dev/faults.js';
import { FINISHES, heightAt } from '../../src/render/grain.js';
import { pbrSet } from '../../src/render/pbr.js';
import { HARDWARE, box, disc, displace, grid, outline, plate, rock, rod, spring, sweep, turned } from '../../src/render/detail.js';

export default function detail(check) {
  const cube = (w, h, d) => [-w / 2, w / 2, -h / 2, h / 2, -d / 2, d / 2];
  const round = (r, h) => [-r, r, 0, h, -r, r];
  const v = (...a) => new THREE.Vector3(...a);
  const shapes = {
    'box': [box(4, 2, 0.6, 0.15), cube(4, 2, 0.6)],
    'box, thinner than its rounding': [box(4, 2, 0.1, 0.15), cube(4, 2, 0.1)],
    'turned: a stepped cap': [turned([[0, 0], [2, 0], [2, 0.5], [1.4, 0.5], [1.2, 1.4, 0.3], [0, 1.5]]), round(2, 1.5)],
    'turned: a knob with grooves': [turned([[0, 0], [1, 0], [1, 1], [0, 1]], { flutes: { n: 12, deep: 0.1, from: 0, to: 1 } }), round(1, 1)],
    'turned: a cap with a scalloped rim': [turned([[0, 0], [2.5, 0], [2.8, 0.12], [2.8, 0.34], [2.5, 0.56, 0.2], [0, 0.8]], { round: 0.06, seg: 144, flutes: { n: 24, deep: 0.1, from: 0.1, to: 0.5 } }), round(2.8, 0.8)],
    'disc with sharp edges': [disc(1, 0.4, 0), round(1, 0.4)],
    'plate: a triangle': [plate(outline([[-3, -2], [3, -2], [0, 3]], 0.3), 0.6, { round: 0.12 }), [-3, 3, 0, 0.6, -3, 2]],
    'plate with a hole': [plate(Object.assign(outline([[-3, -2], [3, -2], [3, 2], [-3, 2]], 0.4), { holes: [new THREE.Path().absarc(0, 0, 1, 0, Math.PI * 2)] }), 0.3), [-3, 3, 0, 0.3, -2, 2]],
    'rod': [rod([v(0, 1, 0), v(4, 1, 0), v(6, 3, 0)], 0.2), [-0.2, 6.2, 0.8, 3.2, -0.2, 0.2]],
    'rod along a curve': [rod([v(0, 1, 0), v(4, 1, 1), v(6, 3, 4)], 0.2, { smooth: true }), [-0.21, 6.21, 0.6, 3.21, -0.3, 4.21]],
    'rubber ring around three posts': [rod([v(0, 1, 0), v(0, 1, 8), v(5, 1, 13)], 0.25, { closed: true, bend: 0.6 }), [-0.25, 5.25, 0.75, 1.25, -0.25, 13.25]],
    'spring': [spring(1, 0.1, 4, 6), [-1.11, 1.11, 0, 4, -1.11, 1.11]],
    'sweep: a wall with a corner': [sweep([[-0.3, 0], [0.3, 0], [0.3, 2], [-0.3, 2]], [v(0, 0, 0), v(0, 0, -6), v(5, 0, -6)], { round: 0.1 }), [-0.3, 5, 0, 2, -6.3, 0]],
    'sweep: a corner given twice': [sweep([[-0.3, 0], [0.3, 0], [0.3, 2], [-0.3, 2]], [v(0, 0, 0), v(0, 0, -6), v(-1e-9, 0, -6), v(5, 0, -6)], { round: 0.1 }), [-0.3, 5, 0, 2, -6.3, 0]],
    'sweep: sharp edges': [sweep([[-0.3, 0], [0.3, 0], [0.3, 2], [-0.3, 2]], [v(0, 0, 0), v(0, 0, -6), v(5, 0, -6)], { round: 0 }), [-0.3, 5, 0, 2, -6.3, 0]],
    'sweep: ends rounded more than one of the corners': [sweep([[-0.3, 0, 0.01], [0.3, 0, 0.1], [0.3, 1, 0.02], [0.1, 0.9, 0.05], [-0.3, 1, 0]], [v(0, 0, 0), v(0, 0, -6), v(5, 0, -6)], { round: 0.1 }), [-0.3, 5, 0, 1, -6.3, 0]],
    'sweep: a path that turns back': [sweep([[-0.15, 0], [0.15, 0], [0.15, 2], [-0.15, 2]], [v(1.7, 0, -2.8), v(0, 0, 0), v(0, 0, -15), v(4.5, 0, -7.5)], { round: 0.1 }), [-0.2, 4.7, 0, 2, -15.6, 0.2]],
    'sweep: a frame': [sweep([[0, 0], [1, 0], [1, 0.6], [0.5, 0.9], [0, 0.6]], [v(-5, 0, 4), v(-5, 0, -4), v(5, 0, -4), v(5, 0, 4)], { closed: true }), [-5, 5, 0, 0.9, -4, 4]],
    // it starts square to its first piece, which already leans 0.05 into the bend
    'sweep: a ramp climbing around a bend': [sweep([[-2.1, -0.1], [2.1, -0.1], [2.1, 1.4], [2, 1.4], [2, 0], [-2, 0], [-2, 1.4], [-2.1, 1.4]], Array.from({ length: 21 }, (_, i) => v(8 - 8 * Math.cos((i / 20) * 2), 1 + i / 5, -8 * Math.sin((i / 20) * 2))), { round: 0.04 }), [-2.1, 13.3, 0.89, 6.41, -10.1, 2.1 * Math.sin(0.05)]],
    'rock': [rock(4, 3, 2, 3), cube(4, 3, 2)],
    'stone block, displaced': [displace(grid(4, 3, 2, 0.12), 'stone'), cube(4, 3, 2)],
    'moon, displaced': [displace(new THREE.SphereGeometry(2, 96, 64), 'crater'), cube(4, 4, 4)],
  };
  for (const [name, h] of Object.entries(HARDWARE)) shapes[name] = [h.shape(), [-1.31, 1.31, 0, 1.75, -1.31, 1.31]];
  const bad = Object.entries(shapes).map(([name, [g, room]]) => [name, faults(g, room)]).filter(([, f]) => f);
  check('detail: shapes are closed, face outwards and stay inside their size', !bad.length, bad.map(([k, f]) => `${k}: ${f}`).join('; ') || Object.keys(shapes).join(', '));

  const wall = (deep) => { const g = displace(grid(4, 3, 2, 0.12), 'stone', { deep }); g.computeBoundingBox(); const p = g.attributes.position; let low = 9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 1.6 && Math.abs(p.getY(i)) < 1.1 && p.getZ(i) > 0) low = Math.min(low, p.getZ(i)); return 1 - low; };
  check('detail: displaced stone really is deeper between the stones', wall(1) > 0.12 && wall(2) > wall(1) * 1.7, `joints ${wall(1).toFixed(2)} cm deep, ${wall(2).toFixed(2)} at twice the depth`);

  const poor = [];
  for (const f of FINISHES) {
    const set = pbrSet(f, 256);
    const n = set.normalMap.image.data;
    let lean = 0;
    for (let i = 0; i < n.length; i += 4) lean += Math.hypot(n[i] - 127.5, n[i + 1] - 127.5) / 127.5;
    lean /= n.length / 4;
    let jump = 0; // a square that does not meet itself shows as a line on every part
    for (let q = 0; q < 1; q += 0.02) for (const [a, b] of [[[0.0001, q], [0.9999, q]], [[q, 0.0001], [q, 0.9999]]]) jump += Math.abs(heightAt(f, ...a.map((x) => x * set.map.repeat.x ** -1)) - heightAt(f, ...b.map((x) => x * set.map.repeat.x ** -1)));
    let inner = 0;
    for (let q = 0; q < 1; q += 0.02) for (const [a, b] of [[[0.37, q], [0.3702, q]], [[q, 0.61], [q, 0.6102]]]) inner += Math.abs(heightAt(f, ...a.map((x) => x * set.map.repeat.x ** -1)) - heightAt(f, ...b.map((x) => x * set.map.repeat.x ** -1)));
    if (!(lean > 0.0005 && lean < 0.75)) poor.push(`${f}: leans ${lean.toFixed(3)}`);
    if (jump > inner * 6 + 0.15) poor.push(`${f}: does not tile (${jump.toFixed(2)} across the seam, ${inner.toFixed(2)} inside)`);
  }
  check(`detail: all ${FINISHES.length} finishes have some relief and tile without a seam`, !poor.length, poor.join('; ') || FINISHES.join(', '));
}
