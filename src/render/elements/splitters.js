// Splitter: a blade of polished steel on a turned foot, its edge a line of light. A ball that is cut leaves a spray of drops and a
// thread of quicksilver between its halves, which thins and snaps; the edge rings on for a moment. Where two pieces flow
// together a ripple runs over the playfield.
//   color   of its edge, default '#bfe9ff'
import * as THREE from 'three';
import { box, disc, merge, outline, place, plate, turned } from '../detail.js';
import { steel } from './captives.js';

const HIGH = 3.2; // cm
const COLOR = '#bfe9ff';
const THREAD = 0.42; // s: so long the thread between two halves holds
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export default {
  build(view, it, root) {
    const { x, y, len, w, angle } = it.cfg;
    const at = view.P(x, y);
    const turn = [0, angle, 0];
    const hue = new THREE.Color(it.def.color || COLOR);
    // the blade: ground hollow on both sides, on a foot that is screwed down behind it
    const blade = merge([
      [plate(outline([[0, 0], [-len, w / 2], [-len - 0.25, w / 2], [-len - 0.25, -w / 2], [-len, -w / 2]], 0), HIGH - 0.3, { round: 0.015, steps: 1 }), place([0, 0.3, 0])],
      [box(0.5, 0.24, w + 0.5, 0.06, 2), place([-len - 0.05, HIGH + 0.06, 0])],
    ]);
    view.still(blade, view.dyn.blade ||= view.mat({ color: '#dfe8f4', metalness: 1, roughness: 0.14 }), at, turn);
    const foot = merge([
      [plate(outline([[0.5, 0], [-len * 0.45, w / 2 + 0.75], [-len - 0.7, w / 2 + 0.75], [-len - 0.7, -w / 2 - 0.75], [-len * 0.45, -w / 2 - 0.75]], 0.3), 0.3, { round: 0.06 })],
      [disc(0.5, 0.5, 0.1, 0.42, { seg: 20 }), place([-len - 0.05, 0.25, 0])],
    ]);
    view.still(foot, steel(view), at, turn);
    const [dx, dz] = [Math.cos(angle), -Math.sin(angle)];
    for (const s of [-1, 1]) view.fasten('screw', new THREE.Vector3(at.x - (len + 0.15) * dx - s * (w / 2 + 0.38) * dz, 0.3, at.z - (len + 0.15) * dz + s * (w / 2 + 0.38) * dx), 0.2);

    // the edge: a hair of light, and its glow on the floor in front of it
    const edge = new THREE.Mesh(box(0.07, HIGH - 0.45, 0.07, 0.03, 1), new THREE.MeshBasicMaterial({ color: hue.clone(), toneMapped: false }));
    edge.position.set(at.x + 0.03 * dx, 0.3 + (HIGH - 0.3) / 2, at.z + 0.03 * dz);
    edge.rotation.y = angle;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.ShaderMaterial({
      uniforms: { color: { value: hue.clone() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; uniform float k; varying vec2 at; void main() { float d = length(at); gl_FragColor = vec4(color * k * pow(max(0.0, 1.0 - d), 2.0), 1.0); }',
    }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(at.x + 0.6 * dx, 0.05, at.z + 0.6 * dz);
    pool.scale.setScalar(4.5);
    pool.renderOrder = 3;
    const light = new THREE.PointLight(hue, 0, 22, 2);
    light.position.set(at.x + dx, 2, at.z + dz);
    // the thread between two fresh halves: thick at both ends, a hair in the middle
    const thread = new THREE.Mesh(turned([[0, -0.5], [1, -0.5, 0], [0.34, -0.2, 0.5], [0.2, 0, 0.5], [0.34, 0.2, 0.5], [1, 0.5, 0], [0, 0.5]], { seg: 20, steps: 4, round: 0.1 }), view.dyn.quick ||= view.mat({ color: '#f2f6ff', metalness: 1, roughness: 0.04 }));
    thread.visible = false;
    root.add(edge, pool, light, thread);
    return { edge, pool, light, thread, hue, cut: it.cutT, joined: it.joins.at(-1)?.t ?? -9 };
  },
  update(view, it, n, dt, t) {
    const now = view.physics.time;
    const since = now - it.cutT;
    const { x, y, angle } = it.cfg;
    if (it.cutT > n.cut) { // just now: drops fly on with the halves, and a flash where the edge met it
      n.cut = it.cutT;
      view.fx.burst(x, y, { count: 22, color: '#f4f8ff', speed: 120, up: 60, life: 0.4, size: 0.3, dir: angle + Math.PI, spread: 2.2, z: 1.3 });
      view.fx.burst(x, y, { count: 8, color: n.hue, speed: 40, up: 90, life: 0.5, size: 0.24, z: 2.4 });
      view.fx.ring(x, y, { color: n.hue, radius: 7, dur: 0.4, width: 0.14 });
    }
    const join = it.joins.at(-1);
    if (join && join.t > n.joined) {
      n.joined = join.t;
      view.fx.ring(join.x, join.y, { color: '#eaf2ff', radius: 3.2 * join.r, dur: 0.45, width: 0.12 });
      view.fx.ring(join.x, join.y, { color: n.hue, radius: 1.8 * join.r, dur: 0.3, width: 0.2 });
      view.fx.burst(join.x, join.y, { count: 9, color: '#f4f8ff', speed: 26, up: 46, life: 0.4, size: 0.22, z: join.r });
    }
    const ring = since < 1.2 ? Math.exp(-since * 4.5) * (0.75 + 0.25 * Math.sin(since * 150)) : 0; // it sings
    const lit = it.on ? 0.85 + 0.15 * Math.sin(t * 3.1 + x) + 4 * ring : 0.07;
    n.edge.material.color.copy(n.hue).multiplyScalar(lit);
    n.edge.scale.set(1 + 2.2 * ring, 1, 1 + 2.2 * ring);
    n.pool.material.uniforms.k.value = (it.on ? 0.16 : 0) + 0.9 * ring;
    n.light.intensity = view.calm ? 0 : 60 * ring;
    // the thread
    const [p, q] = it.pair || [];
    const far = p?.alive && q?.alive ? Math.hypot(p.x - q.x, p.y - q.y) : 99;
    const r = p ? Math.min(p.r, q.r) : 1;
    const thin = Math.max(0, 1 - since / THREAD) * Math.max(0, 1 - (far - 2 * r) / (11 * r)) ** 1.5;
    n.thread.visible = thin > 0.02 && far > 0.3;
    if (!n.thread.visible) return;
    _a.set(p.x - view.W / 2, p.z, view.L / 2 - p.y);
    _b.set(q.x - view.W / 2, q.z, view.L / 2 - q.y);
    n.thread.position.copy(_a).add(_b).multiplyScalar(0.5);
    n.thread.quaternion.setFromUnitVectors(UP, _b.sub(_a).normalize());
    n.thread.scale.set(0.95 * r * thin, far, 0.95 * r * thin);
  },
};
