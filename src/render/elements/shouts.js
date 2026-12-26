// Shouts: a soapbox is a round of planks let into the playfield, with a brass rim and a star; the ring of light around it
// fills with the voice of the table and beats when it is full, and so does a glow under every ball that could shout now. A
// shout is a ring of sound that runs over the playfield from the ball, with its echoes behind it and a low wall of light
// above it. A bar of the censor is a slab of flat black that slams down from above; every hit of a ball leaves a crack of light
// in it, and when it breaks it goes to pieces.
//   color    of the voice: the ring around the soapbox and the shout itself, default '#ffd76a'
import * as THREE from 'three';
import { box, merge, outline, place, plate, turned } from '../detail.js';
import { voiceOf } from '../../core/elements/shouts.js';

const COLOR = '#ffd76a';
const RINGS = 6; // shouts drawn at a time, and balls that glow
const HIGH = 2.1; // cm: a bar
const FALL = 0.14; // s: so long a bar takes to come down
const SINK = 0.16; // s: and to go when the rules lift it
const FLAT = 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const adding = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: FLAT, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...more });

// the voice: twenty strokes round the soapbox, lit clockwise from the top
const METER = `
uniform vec3 color; uniform float voice, time, ready, flash, on; varying vec2 at;
void main() {
  float d = length(at);
  float part = fract(atan(at.x, at.y) / 6.2831853 + 1.0);
  float stroke = smoothstep(0.0, 0.16, fract(part * 20.0)) * smoothstep(1.0, 0.84, fract(part * 20.0));
  float band = smoothstep(INNER, INNER + 0.035, d) * (1.0 - smoothstep(0.955, 1.0, d));
  float lit = step(part, voice - 0.001);
  float beat = ready * (0.55 + 0.45 * sin(time * 9.0 - part * 12.566));
  gl_FragColor = vec4(color * on * band * (stroke * (0.07 + lit * (0.9 + beat)) + flash * 1.2), 1.0);
}`;
// a ball that has its voice
const HALO = 'uniform vec3 color; uniform float k; varying vec2 at; void main() { float d = length(at); gl_FragColor = vec4(color * k * (0.6 * pow(max(0.0, 1.0 - d), 2.0) + 0.7 * (1.0 - smoothstep(0.0, 0.13, abs(d - 0.8)))), 1.0); }';
// the shout on the floor: its front, and what follows it
const RING = `
uniform vec3 color; uniform float r, size, fade; varying vec2 at;
void main() {
  float d = length(at) * size;
  if (d > r + 2.5) discard;
  float back = max(0.0, r - d);
  float front = exp(-pow((d - r) / 0.8, 2.0));
  float waves = pow(max(0.0, sin(back * 1.9)), 3.0) * exp(-back / 5.0) * step(d, r);
  float a = atan(at.y, at.x);
  float rays = 0.75 + 0.25 * sin(a * 28.0 + sin(a * 5.0) * 2.0);
  gl_FragColor = vec4(color * fade * (1.25 * front * rays + 0.55 * waves + 0.06 * step(d, r) * exp(-back / 9.0)), 1.0);
}`;
// and in the air above it
const WALL = {
  vertexShader: 'varying float up; void main() { up = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 color; uniform float fade; varying float up; void main() { gl_FragColor = vec4(color * fade * 0.55 * pow(1.0 - up, 2.0), 1.0); }',
};

/** What all shouts of a table share: the rings, and the glow under the balls. */
class Rig {
  constructor(view, root, hue) {
    this.hue = hue;
    this.seen = voiceOf(view.physics).n;
    this.rings = Array.from({ length: RINGS }, () => {
      const u = { color: { value: hue }, r: { value: 0 }, size: { value: 1 }, fade: { value: 0 } };
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), adding(u, RING));
      floor.rotation.x = -Math.PI / 2;
      floor.renderOrder = 3;
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 56, 1, true), new THREE.ShaderMaterial({ uniforms: u, ...WALL, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
      wall.renderOrder = 4;
      floor.visible = wall.visible = false;
      root.add(floor, wall);
      return { u, floor, wall };
    });
    this.halos = Array.from({ length: RINGS }, () => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), adding({ color: { value: hue }, k: { value: 0 } }, HALO));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 3;
      m.visible = false;
      root.add(m);
      return m;
    });
    this.flash = new THREE.PointLight(hue, 0, 50, 2);
    root.add(this.flash);
  }
  update(view, t) {
    const ph = view.physics;
    const V = voiceOf(ph);
    const now = ph.time;
    const soft = view.calm ? 0.4 : 1; // less motion: the ring is a glimmer, and nothing flashes
    this.rings.forEach((slot, i) => {
      const ring = V.rings[i];
      slot.floor.visible = slot.wall.visible = !!ring;
      if (!ring) return;
      const size = ring.reach + 3;
      slot.floor.position.set(ring.x - view.W / 2, 0.08, view.L / 2 - ring.y);
      slot.floor.scale.set(size, size, 1);
      slot.wall.position.set(ring.x - view.W / 2, 1.5, view.L / 2 - ring.y);
      slot.wall.scale.set(Math.max(0.01, ring.r), 3, Math.max(0.01, ring.r));
      slot.u.r.value = ring.r;
      slot.u.size.value = size;
      slot.u.fade.value = soft * (ring.end ? 0.3 * Math.exp(-(now - ring.end) * 7) : 1 - 0.7 * (ring.r / ring.reach) ** 2);
    });
    if (V.n !== this.seen) {
      this.seen = V.n;
      for (const ring of V.rings) {
        if (ring.t !== V.spokeT) continue;
        view.fx.burst(ring.x, ring.y, { count: 26, color: '#fff3c4', speed: 95, up: 45, life: 0.45, size: 0.28, z: 1.4 });
        view.fx.ring(ring.x, ring.y, { color: this.hue, radius: 5, dur: 0.25, width: 0.3 });
        this.flash.position.set(ring.x - view.W / 2, 5, view.L / 2 - ring.y);
      }
    }
    const age = now - V.spokeT;
    this.flash.intensity = view.calm || age < 0 || age > 0.4 ? 0 : 90 * Math.exp(-age * 9);
    const loud = V.voice >= 1 ? ph.balls.filter((b) => !b.held && !(b.shooter && b.x > ph.plunger.x0)) : [];
    this.halos.forEach((m, i) => {
      const b = loud[i];
      m.visible = !!b;
      if (!b) return;
      m.position.set(b.x - view.W / 2, Math.max(0.06, b.z - b.r + 0.06), view.L / 2 - b.y);
      m.scale.setScalar(2.3 * b.r);
      m.material.uniforms.k.value = 0.55 + 0.3 * Math.sin(t * 9);
    });
  }
}

/** A star with five points, r wide. */
const star = (r) => outline(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5; const far = i % 2 ? r * 0.4 : r; return [far * Math.cos(a), far * Math.sin(a)]; }), 0);

export default {
  build(view, it, root) {
    const hue = new THREE.Color(it.def.color || view.physics.el.shouts[0].def.color || COLOR);
    const rig = (view.dyn.shouts ||= new Rig(view, root, hue));
    if (!it.bar) {
      const r = it.cfg.r;
      const at = view.P(it.x, it.y);
      const brass = (view.dyn.brass ||= view.mat({ color: '#c9a04a', metalness: 1, roughness: 0.28 }));
      view.still(turned([[r + 0.5, 0], [r + 0.45, 0.09, 0.04], [r + 0.06, 0.09, 0.03], [r, 0.03], [r, 0]], { round: 0, seg: 48, steps: 2 }), brass, at);
      view.still(turned([[r + 0.02, 0], [r + 0.02, 0.035], [0, 0.035]], { round: 0, seg: 40, steps: 1 }), view.dyn.planks ||= view.mat({ color: '#9a6a3c', roughness: 0.78 }), at, null, false);
      const gaps = [-0.5, 0, 0.5].map((k) => [box(2 * Math.sqrt(1 - k * k) * r - 0.1, 0.012, 0.07, 0.004, 1), place([0, 0.04, k * r])]);
      view.still(merge(gaps), view.dyn.gaps ||= view.mat({ color: '#3a2412', roughness: 0.9 }), at, null, false);
      view.still(plate(star(r * 0.52), 0.03, { round: 0.008, steps: 1 }), brass, view.P(it.x, it.y, 0.04), null, false);
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.39; view.fasten('rivet', new THREE.Vector3(at.x + (r + 0.27) * Math.cos(a), 0.08, at.z + (r + 0.27) * Math.sin(a)), 0.08); }
      const u = { color: { value: hue }, voice: { value: 0 }, time: { value: 0 }, ready: { value: 0 }, flash: { value: 0 }, on: { value: 1 } };
      const [inner, outer] = [r + 0.62, r + 1.3];
      const meter = new THREE.Mesh(new THREE.RingGeometry(inner / outer, 1, 64), adding(u, `#define INNER ${(inner / outer).toFixed(4)}\n${METER}`));
      meter.rotation.x = -Math.PI / 2;
      meter.position.set(at.x, 0.05, at.z);
      meter.scale.setScalar(outer);
      meter.renderOrder = 3;
      root.add(meter);
      return { rig, u };
    }
    // a bar: flat black, a white line along either edge, and the cracks that it will get
    const { w, hits } = it.cfg;
    const len = Math.hypot(it.bx - it.ax, it.by - it.ay);
    const angle = Math.atan2(it.by - it.ay, it.bx - it.ax);
    const half = len / 2 + w / 2;
    const slab = plate(outline([[-half, -w / 2], [half, -w / 2], [half, w / 2], [-half, w / 2]], w / 2 - 0.02), HIGH, { round: 0.06, steps: 2 });
    const body = new THREE.Mesh(slab, view.dyn.black ||= view.mat({ color: '#0a0a0d', roughness: 0.5 }));
    const white = (view.dyn.chalk ||= new THREE.MeshBasicMaterial({ color: '#b9b4a8', toneMapped: false }));
    const lines = new THREE.Mesh(merge([-1, 1].map((s) => [box(len - 0.3, 0.02, 0.07, 0.004, 1), place([0, HIGH + 0.005, s * (w / 2 - 0.22)])])), white);
    const glow = (view.dyn.crack ||= new THREE.MeshBasicMaterial({ color: hue.clone().lerp(new THREE.Color('#ffffff'), 0.5), toneMapped: false }));
    const cracks = Array.from({ length: Math.max(0, hits - 1) }, (_, i) => {
      const x = -len / 2 + ((i + 1) * len) / hits + ((i * 0.37) % 0.5) - 0.25;
      const zig = [-0.5, -0.17, 0.17, 0.5].map((k, j) => [k * w, (j % 2 ? 0.3 : -0.3) * (i % 2 ? -1 : 1)]);
      const bits = zig.slice(1).map(([z, dx], j) => {
        const [z0, dx0] = zig[j];
        const far = Math.hypot(z - z0, dx - dx0);
        return [box(0.09, 0.03, far + 0.06, 0.004, 1), place([x + (dx + dx0) / 2, HIGH + 0.012, (z + z0) / 2], [0, Math.atan2(dx - dx0, z - z0), 0])];
      });
      const side = [box(0.09, HIGH * 0.7, 0.03, 0.004, 1), place([x + zig[3][1], HIGH * 0.62, w / 2 + 0.005])];
      const m = new THREE.Mesh(merge([...bits, side]), glow);
      m.visible = false;
      return m;
    });
    const group = new THREE.Group();
    group.add(body, lines, ...cracks);
    const at = view.P(it.x, it.y);
    group.position.copy(at);
    group.rotation.y = angle;
    group.visible = it.on;
    root.add(group);
    return { rig, group, cracks, at, len, angle, landed: it.laidT, gone: it.goneT };
  },
  update(view, it, n, dt, t) {
    const ph = view.physics;
    const now = ph.time;
    if (it === ph.el.shouts[0]) n.rig.update(view, t);
    if (!it.bar) {
      const V = voiceOf(ph);
      n.u.voice.value += (V.voice - n.u.voice.value) * Math.min(1, dt * 10);
      n.u.time.value = t % 1000;
      n.u.ready.value = V.voice >= 1 ? 1 : 0;
      n.u.flash.value = view.calm ? 0 : Math.max(0, 1 - (now - it.boxT) / 0.35) ** 2;
      n.u.on.value += ((it.on ? 1 : 0.12) - n.u.on.value) * Math.min(1, dt * 6);
      return;
    }
    const { group } = n;
    const [since, gone] = [now - it.laidT, now - it.goneT];
    if (n.gone !== it.goneT) { // it has just gone: to pieces, if it was broken
      n.gone = it.goneT;
      if (it.how) {
        const [dx, dy] = [Math.cos(n.angle), Math.sin(n.angle)];
        for (let k = -2; k <= 2; k++) {
          const [x, y] = [it.x + (k * n.len * dx) / 5, it.y + (k * n.len * dy) / 5];
          view.fx.burst(x, y, { count: 9, color: '#141418', speed: 70, up: 95, life: 0.6, size: 0.36, z: 1.2 });
          view.fx.burst(x, y, { count: 5, color: '#f4f0e6', speed: 45, up: 120, life: 0.8, size: 0.24, z: 1.6, gravity: 0.5 });
        }
        view.fx.ring(it.x, it.y, { color: n.rig.hue, radius: n.len / 2 + 3, dur: 0.4, width: 0.2 });
      }
    }
    const sinking = !it.on && !it.how && gone >= 0 && gone < SINK;
    group.visible = it.on || sinking;
    if (!group.visible) return;
    if (it.on && n.landed !== it.laidT && since >= FALL) { // it has come down
      n.landed = it.laidT;
      view.fx.ring(it.x, it.y, { color: '#d8d2c4', radius: n.len / 2 + 2, dur: 0.3, width: 0.16 });
      view.fx.burst(it.x, it.y, { count: 12, color: '#cfc8b8', speed: 60, up: 14, life: 0.35, size: 0.22, z: 0.3 });
    }
    const falling = it.on && since >= 0 && since < FALL;
    const land = since - FALL;
    const hit = now - it.hitT;
    const shake = hit >= 0 && hit < 0.4 && !view.calm ? 0.1 * Math.exp(-hit * 12) * Math.sin(hit * 80) : 0;
    group.position.set(n.at.x - shake * Math.sin(n.angle), falling ? 9 * (1 - (since / FALL) ** 2) : 0, n.at.z - shake * Math.cos(n.angle));
    group.scale.y = sinking ? Math.max(0.02, 1 - gone / SINK) : it.on && land >= 0 && land < 0.5 ? 1 - 0.2 * Math.exp(-land * 16) * Math.cos(land * 38) : 1;
    const lost = it.cfg.hits - it.left;
    n.cracks.forEach((m, i) => { m.visible = it.on && i < lost; });
  },
};
