// Force field: a curtain of light between two small pylons. It rises out of the floor, a hit runs through it as a ripple, and
// what it is made of, a comb of six-sided cells, shows only where it has been struck or where one looks along it.
//
//   the pylons stand on both ends, a and b (0.5 cm thick, as high as the curtain); put those against a wall or a post
//   color          default '#5ad7ff'. It also colours the light on the playfield
//   floor: true    looks the same, and is there while everything falls up
import * as THREE from 'three';
import { box, merge, place, turned } from '../detail.js';
import { Beams, Wash } from '../beam.js';

const HIGH = 4.3; // cm: higher than a ball
const RIPPLES = 6; // see core/elements/shields.js
const COLOR = '#5ad7ff';

const VERTEX = `
varying vec2 at; // along and up, cm
varying vec3 eye, spot;
void main() {
  at = uv;
  spot = position;
  eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAGMENT = `
uniform sampler3D air;
uniform vec3 color, side;
uniform vec4 hits[${RIPPLES}]; // along, up, age in seconds, power
uniform float len, k, time;
varying vec2 at;
varying vec3 eye, spot;
/** The cell that p is in: its middle, and how far p is from the nearest edge (0 at the edge, 0.5 in the middle). */
vec3 comb(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 o = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
  bool one = dot(o.xy, o.xy) < dot(o.zw, o.zw);
  vec2 q = abs(one ? o.xy : o.zw);
  return vec3(one ? c.xy * s : (c.zw + 0.5) * s, 0.5 - max(dot(q, s * 0.5), q.x));
}
void main() {
  const float cell = 0.72;
  float px = min(1.0, (fwidth(at.x) + fwidth(at.y)) / cell); // on its rim that can be endless
  float top = ${HIGH.toFixed(2)} * k;
  if (at.y > top) discard;
  vec3 v = normalize(spot - eye);
  float along = 1.0 / max(0.14, abs(dot(v, side))); // the way through it, longer at a slant
  vec3 c = comb(at / cell);
  vec2 mid = c.xy * cell;
  float line = smoothstep(0.075 + px, 0.0, c.z);
  float struck = 0.0;
  float wave = 0.0;
  for (int i = 0; i < ${RIPPLES}; i++) {
    float age = hits[i].z;
    if (age > 1.4) continue;
    float far = distance(at, hits[i].xy);
    float r = age * 30.0;
    float w = 0.55 + age * 2.6;
    float ring = exp(-(far - r) * (far - r) / (w * w)) * exp(-age * 3.0);
    float cells = distance(mid, hits[i].xy);
    float lit = exp(-(cells - r) * (cells - r) / (w * w * 2.2)) * exp(-age * 3.4) + exp(-cells * cells * 0.16) * exp(-age * 5.5);
    wave += ring * hits[i].w;
    struck += lit * hits[i].w;
  }
  float flow = texture(air, vec3(at.x * 0.05, at.y * 0.09 - time * 0.22, time * 0.03)).r;
  float grain = texture(air, vec3(at.x * 0.19 + time * 0.02, at.y * 0.16 - time * 0.5, 0.4)).r;
  float ends = smoothstep(0.0, 0.7, at.x) * smoothstep(len, len - 0.7, at.x);
  float foot = exp(-at.y * 1.5);
  float rim = exp(-(top - at.y) * 5.0);
  float slant = smoothstep(1.2, 4.5, along);
  float film = 0.035 + 0.13 * flow * flow + 0.10 * foot + 0.16 * smoothstep(0.55, 0.9, grain) * flow;
  float body = film * (0.5 + 0.5 * along) + line * (0.028 + 0.30 * slant * flow + 1.5 * struck) + 0.55 * struck * (0.35 + smoothstep(0.0, 0.5, c.z)) + 1.1 * wave;
  body += rim * (0.35 + 2.2 * (1.0 - k)) + 0.3 * foot * foot;
  vec3 light = color * body * mix(1.7, 1.0, ends) + mix(color, vec3(1.0), 0.8) * (0.9 * wave * wave + 0.7 * struck * line);
  gl_FragColor = vec4(light * smoothstep(0.0, 0.25, k), 1.0);
}`;

/** One pylon, its slot towards +x: [casing, the light in its slot]. */
function pylon() {
  const casing = merge([
    [turned([[0, 0], [0.66, 0], [0.66, 0.16, 0.05], [0.5, 0.3, 0.08], [0.42, 0.62, 0.04], [0, 0.62]], { seg: 20, steps: 2 })],
    [box(0.24, HIGH - 0.2, 0.62, 0.08, 2), place([-0.22, 0.4 + (HIGH - 0.2) / 2, 0])],
    ...[-1, 1].map((s) => [box(0.5, HIGH - 0.2, 0.16, 0.06, 2), place([-0.02, 0.4 + (HIGH - 0.2) / 2, s * 0.24])]),
    ...[0.9, 1.7, 2.5, 3.3].map((y) => [box(0.62, 0.1, 0.74, 0.04, 1), place([-0.06, y, 0])]),
    [turned([[0, 0], [0.44, 0, 0.03], [0.46, 0.14, 0.06], [0.3, 0.3, 0.08], [0, 0.34]], { seg: 20, steps: 2 }), place([-0.05, HIGH + 0.16, 0])],
  ]);
  return [casing, merge([[box(0.12, HIGH - 0.3, 0.2, 0.05), place([-0.02, 0.4 + (HIGH - 0.2) / 2, 0])]])];
}

/** What all force fields of a table share. */
class Rig {
  constructor(view, root) {
    const all = (this.all = view.physics.el.shields);
    this.beams = new Beams(view, all.length * 2);
    this.wash = new Wash(view, all.length, 9);
    root.add(this.beams.mesh, this.wash.mesh);
    const [casing, slot] = pylon();
    const places = all.flatMap(({ cfg: { a, b } }) => {
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return [place(view.P(...a, 0), [0, turn, 0]), place(view.P(...b, 0), [0, turn + Math.PI, 0])];
    });
    const copies = (g, material, shadow) => {
      const m = new THREE.InstancedMesh(g, material, places.length);
      places.forEach((p, i) => m.setMatrixAt(i, p));
      m.castShadow = m.receiveShadow = shadow;
      root.add(m);
      return m;
    };
    copies(casing, view.mat({ color: '#565d6b', metalness: 0.9, roughness: 0.36 }, {}, 'brushed'), true);
    this.slots = copies(slot, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), false);
    this.flash = new THREE.PointLight(COLOR, 0, 24, 2); // a hit lights up what is near
    root.add(this.flash);
    this.lit = { at: -9, power: 0 };
    this._c = new THREE.Color();
    this.nodes = all.map((it, i) => this.curtain(view, it, i, root));
  }

  curtain(view, it, i, root) {
    const { a, b, color = COLOR } = it.cfg;
    const [p, q] = [view.P(...a, 0), view.P(...b, 0)];
    const len = p.distanceTo(q);
    const g = new THREE.BufferGeometry();
    const side = new THREE.Vector3(q.z - p.z, 0, p.x - q.x).normalize();
    g.setAttribute('position', new THREE.Float32BufferAttribute([p.x, 0, p.z, q.x, 0, q.z, q.x, HIGH, q.z, p.x, HIGH, p.z], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => side.toArray()), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, len, 0, len, HIGH, 0, HIGH], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const hue = new THREE.Color(color);
    const uniforms = {
      air: this.beams.mesh.material.uniforms.air,
      color: { value: hue },
      side: { value: side },
      hits: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 9, 0)) },
      len: { value: len },
      k: { value: it.k },
      time: { value: 0 },
    };
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    mesh.renderOrder = 5;
    root.add(mesh);
    const lift = (y) => [p.clone().setY(y), q.clone().setY(y)];
    return { i, mesh, uniforms, hue, k: it.k, low: lift(0.12), high: lift(HIGH), p, dir: q.clone().sub(p).normalize() };
  }

  update(view, it, node, dt, t) {
    const { beams, wash } = this;
    const { i, uniforms: u, hue, low, high } = node;
    const now = view.physics.time;
    const k = it.k * it.k * (3 - 2 * it.k);
    node.mesh.visible = k > 0;
    u.k.value = k;
    u.time.value = t % 1000;
    let struck = 0;
    for (let n = 0; n < RIPPLES; n++) {
      const h = it.hits[n];
      const v = u.hits.value[n];
      if (!h) { v.z = 9; continue; }
      const x = h.x - view.W / 2 - node.p.x;
      const z = view.L / 2 - h.y - node.p.z;
      v.set(x * node.dir.x + z * node.dir.z, view.layout.ballRadius, now - h.t, 0.35 + 0.65 * h.power);
      struck += Math.exp(-v.z * 7) * v.w;
      if (h.t > this.lit.at) {
        Object.assign(this.lit, { at: h.t, power: v.w });
        this.flash.color.copy(hue);
        this.flash.position.set(h.x - view.W / 2, view.layout.ballRadius, view.L / 2 - h.y); // right where it was struck, so that the lacquer mirrors it there too
      }
    }
    if (k) {
      for (const p of high) p.y = HIGH * k;
      beams.laser(i * 2, low[0], low[1], hue, k * (0.5 + struck), 0.06, 1.1);
      beams.laser(i * 2 + 1, high[0], high[1], hue, k * (0.35 + 0.8 * struck) + (it.k < 1 ? 0.8 : 0), 0.05, 1);
      wash.curtain(i, node.p, low[1], HIGH * k, hue, k * (0.55 + 1.3 * struck));
    } else {
      beams.hide(i * 2);
      beams.hide(i * 2 + 1);
      wash.hide(i);
    }
    const ready = 0.12 + 0.05 * Math.sin(t * 2.4 + i); // switched off, the pylons still glimmer
    this._c.copy(hue).multiplyScalar(ready + k * 3);
    this.slots.setColorAt(i * 2, this._c);
    this.slots.setColorAt(i * 2 + 1, this._c);
    this.slots.instanceColor.needsUpdate = true;
    if (i < this.all.length - 1) return;
    this.flash.intensity = 42 * this.lit.power * Math.max(0, 1.06 * Math.exp(-(now - this.lit.at) * 8) - 0.06);
    beams.update(t, 0.3);
    wash.update(t);
  }
}

export default {
  build(view, it, root) {
    const rig = (view.dyn.shields ||= new Rig(view, root));
    return rig.nodes[rig.all.indexOf(it)];
  },
  update(view, it, node, dt, t) {
    view.dyn.shields.update(view, it, node, dt, t);
  },
};
