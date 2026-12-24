// Nails: brass nails with a tapered shank and a domed head, each in the little dark ring that it has pressed into the wood. They
// all lean a little up the table, no two quite alike, and the one that is struck quivers.
import * as THREE from 'three';
import { NAIL } from '../../core/elements/nails.js';
import { merge, turned } from '../detail.js';

const DEEP = 0.2; // cm: its point is in the wood
const LEAN = 0.06; // rad
const SECS = 0.45; // s: how long one quivers
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const M = new THREE.Matrix4();
const ONE = new THREE.Vector3(1, 1, 1);

/** Shank, collar, head and the ring round its foot, in one shape. */
function shape(seg) {
  const { r, tall, head } = NAIL;
  const nail = turned([[r * 0.8, -DEEP, 0], [r, tall - 0.36, 0.05], [head, tall - 0.24, 0.04], [head * 0.8, tall - 0.02, 0.12], [0, tall + 0.05, 0]], { seg, steps: 1 });
  const ring = new THREE.RingGeometry(r * 0.7, 0.36, seg, 1).rotateX(-Math.PI / 2).translate(0, 0.012, 0);
  const count = nail.attributes.position.count;
  const g = merge([[nail], [ring]]);
  const { position } = g.attributes;
  const shade = new Float32Array(3 * position.count).fill(1); // the ring is dark, and lighter at its edge
  for (let i = count; i < position.count; i++) shade.fill(Math.hypot(position.getX(i), position.getZ(i)) > 0.3 ? 0.2 : 0.03, 3 * i, 3 * i + 3);
  g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  return g;
}

/** How nail i stands, `bend` rad further towards `dir`. */
function stand(n, i, bend = 0, dir = 0) {
  const own = Math.sin(i * 12.9898) * 43758.5453;
  const odd = own - Math.floor(own) - 0.5; // its own way of leaning
  E.set(-LEAN + 0.05 * odd - bend * Math.sin(dir), odd * 7, 0.06 * (((odd * 97) % 1) - 0.5) - bend * Math.cos(dir));
  M.compose(n.at[i], Q.setFromEuler(E), ONE);
  n.mesh.setMatrixAt(i, M);
}

export default {
  build(view, it, root) {
    const mesh = new THREE.InstancedMesh(shape(it.at.length > 60 ? 7 : 10), view.mat({ color: '#d8b368', roughness: 0.16, metalness: 1 }, { vertexColors: true }), it.at.length);
    mesh.castShadow = mesh.receiveShadow = true;
    const n = { mesh, at: it.at.map(([x, y]) => view.P(x, y)), hits: it.hits, until: 0 };
    for (let i = 0; i < n.at.length; i++) stand(n, i);
    mesh.computeBoundingSphere();
    root.add(mesh);
    return n;
  },
  update(view, it, n) {
    const now = view.physics.time;
    if (it.hits !== n.hits) { n.hits = it.hits; n.until = now + SECS; }
    if (!n.until) return;
    for (let i = 0; i < n.at.length; i++) {
      const since = now - it.struck[i];
      if (since > SECS + 0.1) continue;
      stand(n, i, since < SECS ? 0.13 * it.hard[i] * Math.exp(-9 * since) * Math.cos(since * 95) * (1 - since / SECS) : 0, it.dir[i]);
    }
    n.mesh.instanceMatrix.needsUpdate = true;
    if (now > n.until) n.until = 0;
  },
};
