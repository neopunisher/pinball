// What moves in a room (see ../room.js): lamps and other things on cords, loose things on shelves and on the floor, dust, sparks.
// Each has weight: they swing on after a quake, hop, and fall whichever way gravity points in this moment. Nothing here
// creates anything while it runs.
import * as THREE from 'three';
import { GROUND } from './shell.js';

const STEP = 1 / 120; // s
const G = 420; // cm/s²: things fall slower than in a real room, or one could not watch them
const KEEP = 54; // cm: things that hang or float keep this far from the middle, where they would hide the playfield
const GRAINS = 260; // dust that falls from the ceiling in a quake
const MOTES = 420; // dust that is always in the air
const CORD = 20; // pieces of a cord

const UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const random = (() => { let s = 11; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();

/** The machine as a block that nothing gets into: push p out of it, r cm away. */
const BLOCK = { x: 38, z0: -76, z1: 60, y: 54 };
function out(p, v, r) {
  const x = BLOCK.x + r - Math.abs(p.x);
  const y = BLOCK.y + r - p.y;
  const z = Math.min(p.z - (BLOCK.z0 - r), BLOCK.z1 + r - p.z);
  if (x <= 0 || y <= 0 || z <= 0) return;
  const s = p.x < 0 ? -1 : 1;
  if (x < z) {
    p.x += s * x;
    if (v.x * s < 0) v.x *= -0.3;
  } else {
    const f = p.z < (BLOCK.z0 + BLOCK.z1) / 2 ? -1 : 1;
    p.z += f * z;
    if (v.z * f < 0) v.z *= -0.3;
  }
}

/** Something on a cord: two weights, where the cord ends and the lower end of the thing. That is enough for it to swing, tumble and lie on the ceiling. */
export class Hanging {
  constructor({ at, cord, high, part, r = 8 }) {
    this.from = new THREE.Vector3(...at);
    this.cord = cord;
    this.high = high;
    this.part = part;
    this.r = r;
    this.a = this.from.clone().add(new THREE.Vector3(0, -cord, 0));
    this.b = this.a.clone().add(new THREE.Vector3(0, -high, 0));
    this.va = new THREE.Vector3();
    this.vb = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0); // along the thing
    this.q = new THREE.Quaternion();
    this.side = Math.sign(at[0]) || 1;
    this._d = new THREE.Vector3();
    this._o = new THREE.Vector3();
  }
  /** g: gravity (cm/s²), jolt: how the ceiling is thrown about (cm/s²). */
  step(h, g, jolt, size) {
    const { a, b, va, vb, _d: d, _o: o } = this;
    this.fall(a, va, 0.35, h, g, jolt);
    this.fall(b, vb, 0.22, h, g, jolt);
    for (let n = 0; n < 3; n++) {
      d.copy(b).sub(a);
      const off = (d.length() - this.high) / (d.length() || 1);
      a.addScaledVector(d, off * 0.25);
      va.addScaledVector(d, (off * 0.25) / h);
      b.addScaledVector(d, -off * 0.75);
      vb.addScaledVector(d, (-off * 0.75) / h);
      d.copy(a).sub(this.from);
      const l = d.length();
      if (l > this.cord) {
        o.copy(d).multiplyScalar(this.cord / l - 1);
        a.add(o);
        va.addScaledVector(o, 1 / h);
      }
      this.keep(a, va, size);
      this.keep(b, vb, size);
    }
  }
  fall(p, v, drag, h, g, jolt) {
    v.addScaledVector(g, h).addScaledVector(jolt, h).multiplyScalar(1 - drag * h);
    p.addScaledVector(v, h);
  }
  /** It stays in the room, and on its own side of the machine. */
  keep(p, v, size) {
    const top = size.top - 3;
    if (p.y > top) { p.y = top; v.y = Math.min(0, -0.25 * v.y); v.x *= 0.96; v.z *= 0.96; }
    if (p.x * this.side < KEEP) { p.x = KEEP * this.side; if (v.x * this.side < 0) v.x *= -0.3; }
    const wall = size.x - this.r;
    if (Math.abs(p.x) > wall) { p.x = wall * this.side; v.x *= -0.3; }
    if (p.z < size.back + this.r) { p.z = size.back + this.r; v.z *= -0.3; }
  }
  pose(where, turn) {
    this.up.copy(this.a).sub(this.b).normalize();
    this.q.setFromUnitVectors(UP, this.up);
    if (this.part === null) return;
    where[this.part].set(this.a.x, this.a.y, this.a.z, 1);
    turn[this.part].copy(this.q);
  }
}

/** The cords of everything that hangs: one mesh. A slack cord sags in the direction in which things fall. */
export class Cords {
  constructor(list, color, uniforms) {
    const ring = 6;
    const n = list.length;
    const at = new Float32Array(n * (CORD + 1) * ring * 3); // cord, how far along it, around it
    const index = [];
    for (let c = 0, i = 0; c < n; c++) for (let s = 0; s <= CORD; s++) for (let k = 0; k < ring; k++, i++) {
      at.set([c, s / CORD, (k / ring) * 2 * Math.PI], i * 3);
      if (s < CORD) { const j = i - k + ((k + 1) % ring); index.push(i, j, i + ring, j, j + ring, i + ring); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setIndex(index);
    this.list = list;
    this.points = Array.from({ length: 4 * n }, () => new THREE.Vector3());
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { points: { value: this.points }, color: { value: new THREE.Color(color) }, lampAt: uniforms.lampAt, lampHue: uniforms.lampHue, above: uniforms.above },
      toneMapped: false,
      vertexShader: `
        uniform vec3 points[${4 * n}];
        varying vec3 p, n;
        void main() {
          int i = int(position.x + 0.5) * 4;
          float t = position.y;
          float s = 1.0 - t;
          vec3 mid = s * s * s * points[i] + 3.0 * s * s * t * points[i + 1] + 3.0 * s * t * t * points[i + 2] + t * t * t * points[i + 3];
          vec3 way = normalize(s * s * (points[i + 1] - points[i]) + 2.0 * s * t * (points[i + 2] - points[i + 1]) + t * t * (points[i + 3] - points[i + 2]) + vec3(0.0001));
          vec3 u = normalize(cross(way, abs(way.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
          n = cos(position.z) * u + sin(position.z) * cross(way, u);
          p = mid + n * 0.42;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 color, above;
        uniform vec4 lampAt[8];
        uniform vec3 lampHue[8];
        varying vec3 p, n;
        void main() {
          vec3 light = above;
          for (int i = 0; i < 4; i++) { vec3 l = lampAt[i].xyz - p; float d = length(l); light += lampHue[i] * (0.4 + 0.6 * max(0.0, dot(n, l / d))) * 1000.0 / (d * d + 100.0); }
          gl_FragColor = vec4(color * light, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this._g = new THREE.Vector3();
  }
  update(g, t) {
    const pull = this._g.copy(g).multiplyScalar(1 / G);
    const { points } = this;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      const p = points[4 * i];
      const q = points[4 * i + 1];
      const r = points[4 * i + 2];
      const s = points[4 * i + 3];
      p.copy(o.from);
      s.copy(o.a);
      const slack = Math.max(0, o.cord - p.distanceTo(s));
      const sag = 0.75 * Math.sqrt(slack * (o.cord + 1));
      q.copy(p).lerp(s, 0.3).addScaledVector(pull, sag);
      r.copy(p).lerp(s, 0.7).addScaledVector(pull, sag);
      const free = slack * 0.35 * Math.max(0, 1 - pull.length()); // without weight it curls
      q.x += free * Math.sin(t * 0.7 + i);
      q.z += free * Math.cos(t * 0.9 + i * 2);
      r.x -= free * Math.sin(t * 0.8 + i * 3);
      r.y += free * Math.cos(t * 0.6 + i);
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/**
 * Something that lies loose. It rests at home until the ground shakes (it hops) or gravity lets go of it (it drifts, tumbles
 * and lies down on whatever is down now). When all is as usual again it takes itself back to its place, in an arc.
 * shelf { x, y }: it stands on the steel bar in front of the player, which reaches that far to both sides, and is that high
 */
export class Loose {
  constructor({ at, turn = [0, 0, 0], part, r, high, shelf = null }) {
    this.part = part;
    this.shelf = shelf;
    this.r = r;
    this.high = high; // half its height: it lies that far above what it lies on
    this.home = new THREE.Vector3(at[0], at[1] + high, at[2]);
    this.homeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
    this.p = this.home.clone();
    this.q = this.homeQ.clone();
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3(); // how fast it turns, about which axis
    this.state = 'rest';
    this.t = 0;
    this.start = new THREE.Vector3();
    this.startQ = new THREE.Quaternion();
    this._q = new THREE.Quaternion();
  }
  /** The ground hits it from below, if it stands on it. */
  hop(power) {
    if (this.state === 'back' || this.state === 'free' || this.p.y > this.home.y + 0.4) return;
    this.state = 'hop';
    const k = Math.sqrt(power) * (0.4 + 0.8 * random()) * Math.min(1, 9 / this.r + 0.25);
    this.v.set((random() - 0.5) * 22 * k, 56 * k, (random() - 0.5) * 22 * k);
    this.w.set((random() - 0.5) * 5 * k, (random() - 0.5) * 7 * k, (random() - 0.5) * 5 * k);
  }
  step(h, g, usual, size) {
    if (this.state === 'rest') {
      if (usual) return;
      this.state = 'free';
      this.v.set((random() - 0.5) * 8, 6 + 10 * random(), (random() - 0.5) * 8);
      this.w.set((random() - 0.5) * 1.6, (random() - 0.5) * 1.6, (random() - 0.5) * 1.6);
    }
    const { p, v, w } = this;
    if (this.state === 'back') {
      this.t += h / 2.2;
      const k = clamp(this.t, 0, 1);
      const e = k * k * k * (k * (6 * k - 15) + 10);
      p.copy(this.start).lerp(this.home, e);
      p.y += Math.sin(Math.PI * e) * 26;
      this.q.copy(this.startQ).slerp(this.homeQ, e);
      if (k < 1) return;
      this.state = 'rest';
      p.copy(this.home);
      this.q.copy(this.homeQ);
      return;
    }
    v.addScaledVector(g, h).multiplyScalar(1 - 0.5 * h);
    p.addScaledVector(v, h);
    const turn = w.length();
    if (turn > 1e-4) this.q.premultiply(this._q.setFromAxisAngle(this.start.copy(w).multiplyScalar(1 / turn), turn * h));
    if (this.state === 'hop') { // it lands about where it was, and settles
      v.x += (this.home.x - p.x) * 14 * h - v.x * 2 * h;
      v.z += (this.home.z - p.z) * 14 * h - v.z * 2 * h;
      this.q.slerp(this.homeQ, Math.min(1, 7 * h));
      if (p.y > this.home.y) {
        if (!usual) this.state = 'free';
        return;
      }
      p.y = this.home.y;
      v.multiplyScalar(0.5);
      v.y = -0.32 * v.y * 2;
      w.multiplyScalar(0.4);
      if (Math.abs(v.y) < 9) { this.state = 'rest'; p.copy(this.home); this.q.copy(this.homeQ); v.set(0, 0, 0); }
      return;
    }
    const { r, shelf } = this;
    const lie = Math.min(r, this.high * 1.1);
    const s = this.home.x < 0 ? -1 : 1;
    if (shelf && p.y > shelf.y - 2) {
      if (Math.abs(p.x) < shelf.x && Math.abs(p.z - this.home.z) < 2.5) this.wall('y', shelf.y + lie, 1, h);
      if (p.y > shelf.y + lie + 1 && p.x * s < KEEP) v.x += s * 240 * h; // off to the side at once, not over the flippers
    } else {
      out(p, v, r);
      if (p.x * s < KEEP * 0.75 + r) v.x += s * 90 * h; // on its own side of the machine, so that it never floats before the playfield
    }
    this.wall('y', GROUND + lie, 1, h);
    this.wall('y', size.top - lie, -1, h);
    this.wall('x', -size.x + r, 1, h);
    this.wall('x', size.x - r, -1, h);
    this.wall('z', size.back + r, 1, h);
    this.wall('z', size.front - r, -1, h);
    if (usual && this.calm(h)) { this.state = 'back'; this.t = 0; this.start.copy(p); this.startQ.copy(this.q); v.set(0, 0, 0); w.set(0, 0, 0); }
  }
  /** It does not get past `at` on this axis: it bounces a little, and what it lies on slows it down. */
  wall(axis, at, dir, h) {
    const { p, v } = this;
    if ((p[axis] - at) * dir > 0) return;
    p[axis] = at;
    if (v[axis] * dir >= 0) return;
    const hard = Math.abs(v[axis]) > 20;
    const slide = 1 - Math.min(1, 3 * h + (hard ? 0.12 : 0));
    const back = -0.28 * v[axis];
    v.multiplyScalar(slide);
    v[axis] = back;
    this.w.multiplyScalar(hard ? 0.7 : 0.94);
  }
  /** Gravity is as usual again: it falls first, and goes home when it lies still, or after a while. */
  calm(h) {
    this.still = (this.still || 0) + h * (this.v.length() < 12 ? 4 : 1);
    if (this.still < 2.6) return false;
    this.still = 0;
    return true;
  }
  pose(where, turn) {
    where[this.part].set(this.p.x, this.p.y, this.p.z, 1);
    turn[this.part].copy(this.q);
  }
}

/** Dust: motes that always hang in the light, and grains that trickle from the ceiling when it is shaken. */
export class Dust {
  constructor(size, uniforms, color) {
    this.size = size;
    const n = MOTES + GRAINS;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); // where, and how big
    g.setAttribute('at', this.at);
    g.instanceCount = n;
    this.speed = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.cracks = Array.from({ length: 14 }, (_, i) => [(i % 2 ? 1 : -1) * (48 + random() * (size.x - 60)), size.back + 20 + random() * (size.front - size.back - 90)]); // where it trickles from
    for (let i = 0; i < n; i++) {
      const mote = i < MOTES;
      this.at.setXYZW(i, (random() * 2 - 1) * size.x, GROUND + random() * (size.top - GROUND), size.back + random() * (size.front - size.back), mote ? 0.1 + 0.16 * random() ** 3 : 0);
    }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { lampAt: uniforms.lampAt, lampTo: uniforms.lampTo, lampHue: uniforms.lampHue, above: uniforms.above, color: { value: new THREE.Color(color) }, pixel: { value: 0.001 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `
        attribute vec4 at;
        uniform vec4 lampAt[8], lampTo[8];
        uniform vec3 lampHue[8], above;
        uniform float pixel;
        varying vec3 light;
        varying vec2 q;
        void main() {
          light = above * 0.6;
          for (int i = 0; i < 8; i++) {
            vec3 l = lampAt[i].xyz - at.xyz;
            float d2 = dot(l, l);
            float cone = lampTo[i].w < -1.0 ? 1.0 : smoothstep(lampTo[i].w, mix(lampTo[i].w, 1.0, 0.5), -dot(l, lampTo[i].xyz) / sqrt(d2));
            light += lampHue[i] * cone * 2600.0 / (d2 + 500.0);
          }
          q = position.xy;
          vec4 p = modelViewMatrix * vec4(at.xyz, 1.0);
          float r = max(at.w, 0.9 * -p.z * pixel);
          light *= min(1.0, at.w * at.w / (r * r)) * smoothstep(30.0, 90.0, -p.z);
          p.xy += position.xy * r;
          gl_Position = at.w > 0.0 ? projectionMatrix * p : vec4(0.0, 0.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 color;
        varying vec3 light;
        varying vec2 q;
        void main() { gl_FragColor = vec4(color * light * smoothstep(1.0, 0.1, length(q)), 1.0); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.next = 0;
  }
  /** shaking: 0..1, how hard dust is shaken loose just now. */
  update(dt, t, g, shaking) {
    const { at, speed, life, size } = this;
    const a = at.array;
    const gx = g.x / G;
    const gy = g.y / G;
    const gz = g.z / G;
    const wide = 2 * size.x;
    const deep = size.front - size.back;
    const tall = size.top - GROUND;
    for (let i = 0; i < MOTES; i++) {
      const o = i * 4;
      const s = 1 + (i % 7) * 0.3;
      a[o] += dt * (gx * 26 * s + 1.6 * Math.sin(t * 0.31 + i));
      a[o + 1] += dt * ((gy + 0.86) * 22 * s + 1.1 * Math.sin(t * 0.43 + i * 1.7)); // warm air nearly holds it up
      a[o + 2] += dt * (gz * 26 * s + 1.6 * Math.cos(t * 0.27 + i * 2.3));
      if (a[o] < -size.x) a[o] += wide; else if (a[o] > size.x) a[o] -= wide;
      if (a[o + 1] < GROUND) a[o + 1] += tall; else if (a[o + 1] > size.top) a[o + 1] -= tall;
      if (a[o + 2] < size.back) a[o + 2] += deep; else if (a[o + 2] > size.front) a[o + 2] -= deep;
    }
    this.next += shaking * dt * 130;
    for (let i = MOTES; i < MOTES + GRAINS; i++) {
      const o = i * 4;
      const v = i * 3;
      if (life[i] <= 0) {
        if (this.next < 1) continue;
        this.next--;
        const [x, z] = this.cracks[Math.floor(random() * this.cracks.length)];
        a[o] = x + (random() - 0.5) * 7;
        a[o + 1] = size.top - 1;
        a[o + 2] = z + (random() - 0.5) * 7;
        a[o + 3] = 0.22 + 0.5 * random() ** 3;
        speed[v] = (random() - 0.5) * 9;
        speed[v + 1] = -20 * random();
        speed[v + 2] = (random() - 0.5) * 9;
        life[i] = 2.6 + 1.6 * random();
        continue;
      }
      life[i] -= dt;
      const k = Math.min(1, 1.6 * dt / a[o + 3] ** 0.5);
      speed[v] += (gx * 190 - speed[v]) * k + (random() - 0.5) * 40 * dt;
      speed[v + 1] += (gy * 190 - speed[v + 1]) * k;
      speed[v + 2] += (gz * 190 - speed[v + 2]) * k + (random() - 0.5) * 40 * dt;
      a[o] += speed[v] * dt;
      a[o + 1] += speed[v + 1] * dt;
      a[o + 2] += speed[v + 2] * dt;
      if (a[o + 1] < GROUND || a[o + 1] > size.top) life[i] = 0;
      if (life[i] <= 0) a[o + 3] = 0;
    }
    if (this.next > 40) this.next = 40;
    at.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const KINKS = 30; // pieces of a spark
const STRANDS = 4; // threads of light that a spark is twisted from
/**
 * Sparks between two points, [{ from: [x, y, z], to: [x, y, z], color }]. One stands for a few seconds, wanders, is carried up by
 * the air that it heats, tears off and starts again: never in quick flashes. power[i] is how bright spark i is just now, 0..1.
 */
export class Arcs {
  constructor(list, uniforms) {
    const n = list.length;
    this.power = list.map(() => 0);
    this.wait = list.map((_, i) => i * 1.3); // how long until it starts, or until it tears off
    this.on = list.map(() => false);
    this.live = list.map((_, i) => new THREE.Vector4(0, i * 17, 0, 0)); // brightness, which shape, how far it has risen
    const position = [];
    const who = [];
    const index = [];
    for (let a = 0; a < n; a++) for (let s = 0; s < STRANDS; s++) for (let i = 0; i <= KINKS; i++) {
      const v = position.length / 3;
      for (const side of [-1, 1]) { position.push(i / KINKS, side, 0); who.push(a, s); }
      if (i < KINKS) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('who', new THREE.Float32BufferAttribute(who, 2));
    g.setIndex(index);
    const all = (key, make) => ({ value: list.map((o) => make(o[key])) });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { from: all('from', (p) => new THREE.Vector3(...p)), to: all('to', (p) => new THREE.Vector3(...p)), hue: all('color', (c) => new THREE.Color(c)), live: { value: this.live }, time: uniforms.time },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec2 who;
        uniform vec3 from[${n}], to[${n}], hue[${n}];
        uniform vec4 live[${n}];
        uniform float time;
        varying vec3 colour;
        varying vec2 q;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453) * 2.0 - 1.0; }
        /** It has kinks along the spark, and wanders smoothly in time. */
        float jag(float s, float t) {
          vec2 i = floor(vec2(s, t));
          vec2 f = vec2(s, t) - i;
          f.y = f.y * f.y * (3.0 - 2.0 * f.y);
          return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y);
        }
        vec3 way(float s, int i) {
          vec3 a = from[i];
          vec3 d = to[i] - a;
          float len = length(d);
          vec3 u = normalize(cross(d, vec3(0.31, 0.12, 0.94)));
          vec3 w = cross(d / len, u);
          float held = sqrt(max(0.0, sin(3.1416 * s)));
          float seed = live[i].y + who.y * 3.0;
          vec2 off = vec2(0.0);
          float k = 0.13;
          float f = 3.0;
          for (int o = 0; o < 4; o++) {
            float own = o < 2 ? live[i].y : seed; // the threads share the large turns and part in the small ones
            off += k * vec2(jag(s * f + own, time * (0.9 + float(o)) + own), jag(s * f + own + 50.0, time * (0.8 + float(o)) + own));
            k *= 0.52;
            f *= 2.3;
          }
          return a + d * s + (u * off.x + w * off.y) * len * held + vec3(0.0, len * 0.42 * live[i].z * sin(3.1416 * s), 0.0);
        }
        void main() {
          int i = int(who.x + 0.5);
          float s = position.x;
          vec3 p = (modelViewMatrix * vec4(way(s, i), 1.0)).xyz;
          vec3 on = (modelViewMatrix * vec4(way(min(s + 0.03, 1.03), i), 1.0)).xyz;
          float wide = who.y < 0.5 ? 4.5 : 1.7;
          vec3 side = normalize(cross(on - p, p));
          p += side * position.y * wide;
          q = vec2(position.y * wide, who.y);
          colour = hue[i] * live[i].x * (who.y < 0.5 ? 1.0 : 0.5);
          gl_Position = live[i].x > 0.003 ? projectionMatrix * vec4(p, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 colour;
        varying vec2 q;
        void main() {
          float d = abs(q.x);
          float wide = q.y < 0.5 ? 4.5 : 1.7;
          float edge = 1.0 - d / wide;
          float core = exp(-d * d * (q.y < 0.5 ? 9.0 : 22.0));
          gl_FragColor = vec4((colour + 0.7 * dot(colour, vec3(0.33))) * core * 4.0 + colour * edge * edge * 0.35, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  update(dt, t, strong) {
    for (let i = 0; i < this.live.length; i++) {
      const v = this.live[i];
      this.wait[i] -= dt;
      if (this.wait[i] < 0) {
        this.on[i] = !this.on[i];
        this.wait[i] = this.on[i] ? 2.2 + 2.6 * random() : 0.8 + 1.8 * random();
        if (this.on[i]) { v.y = Math.floor(random() * 900); v.z = 0; }
      }
      const goal = this.on[i] ? 0.8 + 0.2 * Math.sin(t * 7 + i) * Math.sin(t * 4.3) : 0;
      this.power[i] += (goal - this.power[i]) * Math.min(1, dt * (this.on[i] ? 9 : 4.5));
      if (this.on[i]) v.z += dt * 0.32;
      v.x = this.power[i] < 0.004 ? 0 : this.power[i] * strong;
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
