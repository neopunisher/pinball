// Veils: walls, posts, bumpers and targets of hard light, each in the colour of its world. What belongs to the world the table
// is in stands there as glass that glows from within; what belongs to the other is a faint drawing of itself in the air. When the
// worlds change, a ring runs over the playfield from where the ball is, and whatever it reaches burns away or grows out of the
// floor along a glowing seam. All of them are drawn in two goes, however many there are (48 at most).
//   color    of one veil, instead of its world's
//   In physics.json: "veils": { "colors": ["#ffb04a", "#62e6ff"] }   the colours of world a and world b
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { disc, merge, place, sweep, turned } from '../detail.js';
import { Wash } from '../beam.js';
import { worldOf } from '../../core/elements/veils.js';

const MOST = 48;
const HIGH = 2.6; // cm
const COLORS = ['#ffb04a', '#62e6ff'];

const VERTEX = `
uniform float ks[${MOST}], hits[${MOST}];
attribute vec2 who; // which veil, and how far a hit swells it
attribute vec3 hue;
varying vec3 vAt, vPlace, vUp, vHue;
varying float vK, vHit;
void main() {
  int i = int(who.x + 0.5);
  vK = ks[i];
  vHit = hits[i];
  vec3 p = position + vec3(normal.x, 0.0, normal.z) * who.y * 0.32 * vHit;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vAt = position;
  vPlace = w.xyz;
  vUp = normalize(mat3(modelMatrix) * normal);
  vHue = hue;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SHARED = `
uniform float time;
varying vec3 vAt, vPlace, vUp, vHue;
varying float vK, vHit;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grain(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// what of it is there: it grows out of the floor in patches. x: is this spot solid, y: how near the seam is
vec2 there() {
  float n = 0.5 * grain(vAt * 1.1) + 0.25 * grain(vAt * 3.7 + 9.0) + 0.25 * clamp(vAt.y / ${HIGH.toFixed(1)}, 0.0, 1.0);
  float at = vK * 1.3 - 0.15;
  return vec2(step(n, at), smoothstep(0.1, 0.0, abs(n - at)) * step(0.004, vK) * step(vK, 0.996));
}`;
const SOLID = `${SHARED}
void main() {
  vec2 is = there();
  if (is.x < 0.5) discard;
  vec3 N = normalize(vUp), V = normalize(cameraPosition - vPlace);
  float edge = pow(1.0 - abs(dot(N, V)), 2.5);
  float lit = 0.35 + 0.65 * max(0.0, dot(N, normalize(vec3(0.25, 0.9, 0.35))));
  float lines = 0.5 + 0.5 * sin(vAt.y * 9.0 - time * 3.0 + 4.0 * grain(vAt * 0.6));
  float top = smoothstep(${(HIGH - 0.5).toFixed(2)}, ${HIGH.toFixed(2)}, vAt.y);
  float foot = smoothstep(0.5, 0.0, vAt.y);
  vec3 c = vHue * mix(0.1, 0.34, lit) + vHue * (0.5 * edge + 0.1 * lines * lines + 0.75 * top + 0.3 * foot) + mix(vHue, vec3(1.0), 0.6) * (2.4 * is.y + vHit * (0.7 + edge));
  gl_FragColor = vec4(c, 1.0);
}`;
const GHOST = `${SHARED}
void main() {
  vec2 is = there();
  if (is.x > 0.5) discard;
  vec3 N = normalize(vUp), V = normalize(cameraPosition - vPlace);
  float edge = pow(1.0 - abs(dot(N, V)), 2.0);
  float scan = smoothstep(0.7, 1.0, 0.5 + 0.5 * sin(vAt.y * 16.0 + time * 1.7));
  float top = smoothstep(${(HIGH - 0.3).toFixed(2)}, ${HIGH.toFixed(2)}, vAt.y);
  float breath = 0.75 + 0.25 * grain(vec3(vAt.xz * 0.4, time * 0.6));
  gl_FragColor = vec4(vHue * ((0.028 + 0.13 * edge + 0.05 * scan + 0.16 * top) * breath + 1.8 * is.y), 1.0);
}`;
const WAVE = {
  vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform vec3 color; uniform vec2 from; uniform float r, fade;
    varying vec2 at;
    void main() {
      float d = distance(at, from);
      float front = exp(-pow((d - r) / 1.5, 2.0));
      float wake = smoothstep(r - 30.0, r, d) * step(d, r);
      vec2 g = abs(fract(at / 3.2) - 0.5);
      float lines = smoothstep(0.455, 0.5, max(g.x, g.y));
      gl_FragColor = vec4(color * (1.5 * front + wake * (0.3 * lines + 0.05)) * fade, 1.0);
    }`,
};

/** One veil, standing where it belongs. */
function shape(view, it) {
  if (!it.segs) {
    const r = it.cfg.r;
    const body = it.kind === 'bumper'
      ? turned([[0, 0.02], [r * 0.8, 0.02, 0], [r, 0.5], [r, 2.0], [r + 0.32, 2.2], [r + 0.32, 2.75, 0.1], [r * 0.5, 3.05, 0.2], [0, 3.05]], { seg: 32, steps: 2, round: 0.06 })
      : turned([[0, 0.02], [r, 0.02, 0], [r, HIGH - 0.5], [r * 0.6, HIGH + 0.3, 0.2], [0, HIGH + 0.3]], { seg: 24, steps: 2, round: 0.08 });
    return merge([[body, place(view.P(it.x, it.y, 0))]]);
  }
  const way = it.pts.map(([x, y]) => view.P(x, y, 0));
  const [half, high] = it.kind === 'target' ? [0.22, 2.3] : [0.13, HIGH];
  const pane = sweep([[-half, 0.02], [half, 0.02], [half, high], [-half, high]], way, { round: 0.04, steps: 1 });
  return merge([[pane], ...[way[0], way.at(-1)].map((p) => [disc(0.3, high + 0.25, 0.1, 0.24, { seg: 14 }), place(p)])]);
}

/** What all veils of a table share. */
class Rig {
  constructor(view, root) {
    const all = (this.all = view.physics.el.veils.slice(0, MOST));
    const named = all[0].cfg.colors || [];
    this.hues = { a: new THREE.Color(named[0] || COLORS[0]), b: new THREE.Color(named[1] || COLORS[1]) };
    let lights = 0;
    const parts = [];
    this.nodes = all.map((it, i) => {
      const hue = new THREE.Color(it.def.color || this.hues[it.world]);
      const g = shape(view, it);
      const n = g.attributes.position.count;
      const who = new Float32Array(n * 2);
      const tint = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) {
        who[2 * j] = i;
        who[2 * j + 1] = it.kind === 'bumper' ? 1 : 0;
        hue.toArray(tint, 3 * j);
      }
      g.setAttribute('who', new THREE.BufferAttribute(who, 2));
      g.setAttribute('hue', new THREE.BufferAttribute(tint, 3));
      parts.push(g);
      const first = lights;
      const ends = it.segs ? it.segs.map(([ax, ay, bx, by]) => [view.P(ax, ay, 0), view.P(bx, by, 0.1)]) : [[view.P(it.x, it.y, 0.1)]];
      lights += ends.length;
      return { i, hue, first, ends, hit: it.hitT };
    });
    const g = mergeGeometries(parts);
    this.u = { ks: { value: new Float32Array(MOST) }, hits: { value: new Float32Array(MOST) }, time: { value: 0 } };
    const solid = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERTEX, fragmentShader: SOLID, toneMapped: false }));
    const ghost = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERTEX, fragmentShader: GHOST, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    ghost.renderOrder = 5;
    this.wash = new Wash(view, lights, 6);
    // the ring that runs over the playfield when the worlds change
    this.w = { color: { value: new THREE.Color() }, from: { value: new THREE.Vector2() }, r: { value: 0 }, fade: { value: 0 } };
    this.wave = new THREE.Mesh(new THREE.PlaneGeometry(view.W, view.L), new THREE.ShaderMaterial({ uniforms: this.w, ...WAVE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.wave.rotation.x = -Math.PI / 2;
    this.wave.position.y = 0.07;
    this.wave.renderOrder = 3;
    this.wave.visible = false;
    this.flash = new THREE.PointLight('#ffffff', 0, 60, 2);
    this.seen = worldOf(view.physics).n;
    root.add(solid, ghost, this.wash.mesh, this.wave, this.flash);
  }

  update(view, it, node, dt, t) {
    const { u, wash } = this;
    const now = view.physics.time;
    const k = it.k * it.k * (3 - 2 * it.k);
    const since = now - it.hitT;
    const struck = since < 0.5 ? Math.exp(-since * 9) : 0;
    u.ks.value[node.i] = it.k;
    u.hits.value[node.i] = struck;
    if (it.hitT > node.hit) {
      node.hit = it.hitT;
      const at = it.hits.at(-1) || it;
      view.fx.ring(at.x, at.y, { color: node.hue, radius: it.kind === 'bumper' ? 7 : 4.5, dur: 0.35, width: 0.14 });
      view.fx.burst(at.x, at.y, { count: 10, color: node.hue, speed: 60, up: 50, life: 0.4, size: 0.28 });
    }
    node.ends.forEach(([p, q], j) => {
      if (!k) wash.hide(node.first + j);
      else if (q) wash.curtain(node.first + j, p, q, HIGH * k, node.hue, k * (0.5 + 1.6 * struck));
      else wash.pool(node.first + j, p, it.cfg.r + 2.4, node.hue, k * (0.45 + 1.4 * struck));
    });
    if (node.i < this.all.length - 1) return;
    // once a frame
    u.time.value = t % 1000;
    wash.update(t);
    const W = worldOf(view.physics);
    const age = now - W.t;
    if (W.n !== this.seen) {
      this.seen = W.n;
      this.w.color.value.copy(this.hues[W.world]);
      this.w.from.value.set(W.x - view.W / 2, W.y - view.L / 2); // the sheet lies flat: its own y is the table's
      this.flash.color.copy(this.hues[W.world]);
      this.flash.position.set(W.x - view.W / 2, 6, view.L / 2 - W.y);
    }
    const fade = age >= 0 && age < 1 ? Math.max(0, 1 - age) ** 1.5 : 0;
    this.wave.visible = fade > 0;
    this.w.r.value = age * W.spread;
    const soft = view.calm ? 0.35 : 1; // less motion: the ring is a glimmer, and nothing flashes
    this.w.fade.value = fade * soft;
    this.flash.intensity = view.calm ? 0 : 120 * Math.max(0, 1 - age / 0.3) * (fade > 0 ? 1 : 0);
  }
}

export default {
  build(view, it, root) {
    const rig = (view.dyn.veils ||= new Rig(view, root));
    return rig.nodes[rig.all.indexOf(it)] || null;
  },
  update(view, it, node, dt, t) {
    if (node) view.dyn.veils.update(view, it, node, dt, t);
  },
};
