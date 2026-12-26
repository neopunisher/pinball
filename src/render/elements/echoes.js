// Echo: a clock face let into the playfield whose hands run backwards. Every echo is a ball of light on a ribbon that shows the
// whole of its way: dashes run along the ribbon, the ball draws images of itself behind it, and at the end of a round it
// races back along the ribbon to where it began. An echo that meets its own ball goes out in a burst.
//   color    of the clock face, default '#7fe9ff'
//   colors   of the echoes, one after the other: ['#7fe9ff', '#ff8adf', '#ffd76a', '#9dff9a']
import * as THREE from 'three';
import { turned } from '../detail.js';

const COLORS = ['#7fe9ff', '#ff8adf', '#ffd76a', '#9dff9a'];
const EVERY = 2; // of the frames an echo has, the ribbon takes every second one
const WIDE = 0.45; // cm: half the width of a ribbon
const JUMP = 12; // cm from one frame to the next: no ball rolls that fast, it was taken there
const IMAGES = 5;
const _p = new THREE.Vector3();

const FACE = {
  vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform vec3 color; uniform float k, time, ready, flash;
    varying vec2 at;
    float hand(float a, float d, float turn, float len, float wide) {
      float off = abs(mod(a - turn + 3.14159265, 6.2831853) - 3.14159265);
      return smoothstep(wide, wide * 0.3, off * d) * smoothstep(len, len - 0.06, d) * step(off, 1.5);
    }
    void main() {
      float d = length(at), a = atan(at.y, at.x);
      if (d > 1.0) discard;
      float ticks = smoothstep(0.32, 0.12, abs(fract(a * 12.0 / 6.2831853) - 0.5)) * smoothstep(0.78, 0.82, d) * smoothstep(0.97, 0.93, d);
      float rim = smoothstep(0.06, 0.0, abs(d - 0.97));
      // it is wound up again after each echo: the rim fills, clockwise
      float wound = step(mod(1.5707963 - a, 6.2831853) / 6.2831853, ready);
      float hands = hand(a, d, -time * 2.6, 0.74, 0.05) + hand(a, d, -time * 0.22 + 1.0, 0.5, 0.07);
      float whirl = 0.5 + 0.5 * sin(a * 3.0 + 9.0 * log(d + 0.08) + time * 3.2);
      float body = 0.10 * whirl * whirl * smoothstep(1.0, 0.2, d) + 0.9 * hands + 0.7 * ticks * mix(0.25, 1.0, wound) + 0.8 * rim * mix(0.2, 1.0, wound) + 0.5 * exp(-d * d * 22.0);
      gl_FragColor = vec4(color * (body * k + flash * (0.5 + 1.5 * exp(-pow((d - 0.5) * 3.0, 2.0)))), 1.0);
    }`,
};
const RIBBON = {
  vertexShader: `
    attribute vec3 look; // how far along its way, cm; which side of the ribbon; 0 where its way is broken
    varying vec3 vLook;
    void main() { vLook = look; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 color; uniform float k, time, head, len, back;
    varying vec3 vLook;
    void main() {
      float d = vLook.x, side = abs(vLook.y);
      float soft = (1.0 - side) * (1.0 - side);
      float dash = smoothstep(0.5, 0.62, fract(d * 0.16 - time * (back > 0.0 ? -7.0 : 1.4)));
      float near = exp(-abs(d - head) * 0.11) + 0.5 * exp(-abs(d - head) * 0.02);
      float ends = smoothstep(0.0, 4.0, d) * smoothstep(len, len - 4.0, d);
      float line = smoothstep(0.34, 0.0, side);
      float body = (0.16 + 0.42 * dash + 0.9 * near + 1.4 * back) * soft + 0.35 * line * (0.4 + near);
      gl_FragColor = vec4(color * body * k * vLook.z * mix(0.35, 1.0, ends), 1.0);
    }`,
};

/** One echo's ribbon, for as many frames as an echo of this ring can have. */
function ribbon(most) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(most * 6), 3));
  g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(most * 6), 3));
  const idx = [];
  for (let i = 0; i < most - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  g.setIndex(idx);
  g.setDrawRange(0, 0);
  const uniforms = { color: { value: new THREE.Color() }, k: { value: 0 }, time: { value: 0 }, head: { value: 0 }, len: { value: 1 }, back: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, ...RIBBON, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  return { mesh, u: uniforms, id: 0, k: 0, far: new Float32Array(most), n: 0, hue: new THREE.Color() };
}

/** Lay a ribbon along the way an echo goes. */
function lay(view, slot, e) {
  const f = e.frames;
  const frames = f.length / 4;
  const pos = slot.mesh.geometry.attributes.position;
  const look = slot.mesh.geometry.attributes.look;
  const n = Math.min(slot.far.length, Math.floor((frames - 1) / EVERY) + 1);
  let far = 0;
  let [nx, nz] = [1, 0];
  for (let i = 0; i < n; i++) {
    const [a, b] = [Math.max(0, i - 1) * EVERY, Math.min(n - 1, i + 1) * EVERY];
    const here = i * EVERY;
    const [x, y, z] = [f[4 * here], f[4 * here + 1], f[4 * here + 2] - f[4 * here + 3] + 0.14];
    let whole = 1;
    for (let j = Math.max(1, here - EVERY); j <= Math.min(frames - 1, here + EVERY); j++) if (Math.hypot(f[4 * j] - f[4 * j - 4], f[4 * j + 1] - f[4 * j - 3]) > JUMP) whole = 0;
    if (i) far += whole ? Math.hypot(x - f[4 * (here - EVERY)], y - f[4 * (here - EVERY) + 1]) : 0;
    const [tx, tz] = [f[4 * b] - f[4 * a], -(f[4 * b + 1] - f[4 * a + 1])];
    const l = Math.hypot(tx, tz);
    if (l > 0.02 && whole) [nx, nz] = [-tz / l, tx / l];
    slot.far[i] = far;
    for (const s of [0, 1]) {
      const side = s ? 1 : -1;
      pos.setXYZ(2 * i + s, x - view.W / 2 + side * WIDE * nx, z, view.L / 2 - y + side * WIDE * nz);
      look.setXYZ(2 * i + s, far, side, whole);
    }
  }
  pos.needsUpdate = look.needsUpdate = true;
  slot.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
  slot.n = n;
  slot.u.len.value = Math.max(1, far);
}

export default {
  build(view, it, root) {
    const { x, y, r, sec, most } = it.cfg;
    const at = view.P(x, y);
    const hue = new THREE.Color(it.def.color || COLORS[0]);
    view.still(turned([[r + 0.55, 0], [r + 0.5, 0.09, 0.04], [r + 0.08, 0.09, 0.03], [r, 0.02], [r, 0]], { round: 0, seg: 56, steps: 2 }), view.stock('rail'), at);
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; view.fasten('rivet', new THREE.Vector3(at.x + (r + 0.29) * Math.cos(a), 0.07, at.z + (r + 0.29) * Math.sin(a)), i % 3 ? 0.07 : 0.11); }
    const u = { color: { value: hue.clone() }, k: { value: 0 }, time: { value: 0 }, ready: { value: 1 }, flash: { value: 0 } };
    const face = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShaderMaterial({ uniforms: u, ...FACE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    face.rotation.x = -Math.PI / 2;
    face.position.set(at.x, 0.045, at.z);
    face.scale.setScalar(r);
    face.renderOrder = 3;
    const light = new THREE.PointLight(hue, 0, 26, 2);
    light.position.set(at.x, 2.5, at.z);
    const slots = Array.from({ length: most + 1 }, () => ribbon(Math.ceil((sec * 60) / EVERY) + 2)); // one more: the oldest fades while the newest comes
    root.add(face, light, ...slots.map((s) => s.mesh));
    const colors = (it.def.colors || COLORS).map((c) => new THREE.Color(c));
    view.matter.ghost(_p.set(0, -9, 0), 0.01, '#000000', 0); // so that the images of an echo are ready before the first one is made
    return { u, face, light, slots, colors, hue, gone: it.gone?.t ?? -9, made: it.made };
  },
  update(view, it, n, dt, t) {
    const { fx, matter } = view;
    const now = view.physics.time;
    const since = now - it.hitT;
    const flash = since < 0.8 ? Math.exp(-since * 5) : 0;
    n.u.time.value = t % 1000;
    n.u.k.value += ((it.on ? 1 : 0.07) - n.u.k.value) * Math.min(1, dt * 6);
    n.u.ready.value = it.on ? 1 - Math.max(0, it.cool) / it.cfg.wait : 0;
    n.u.flash.value = flash;
    n.light.intensity = view.calm ? 0 : 70 * flash;
    if (it.made > n.made) { // a new one: the face throws it out
      n.made = it.made;
      const hue = n.colors[(it.made - 1) % n.colors.length];
      fx.ring(it.cfg.x, it.cfg.y, { color: hue, radius: 4 * it.cfg.r, dur: 0.6, width: 0.16 });
      fx.ring(it.cfg.x, it.cfg.y, { color: '#ffffff', radius: 2 * it.cfg.r, dur: 0.35, width: 0.1 });
      fx.burst(it.cfg.x, it.cfg.y, { count: 16, color: hue, speed: 50, up: 70, life: 0.6, size: 0.3, gravity: 0.25 });
    }
    if (it.gone && it.gone.t > n.gone) {
      n.gone = it.gone.t;
      const g = it.gone;
      const hue = n.colors[(g.n - 1) % n.colors.length];
      if (g.phase === 'meet') { // what cannot be: both at one place
        fx.burst(g.x, g.y, { count: 40, color: '#ffffff', speed: 130, up: 120, life: 0.7, size: 0.4, z: g.z });
        fx.burst(g.x, g.y, { count: 24, color: hue, speed: 70, up: 60, life: 0.9, size: 0.5, z: g.z, gravity: 0.2 });
        for (const [radius, dur] of [[6, 0.3], [13, 0.55], [22, 0.85]]) fx.ring(g.x, g.y, { color: radius > 10 ? hue : '#ffffff', radius, dur, width: 0.18 });
      } else {
        fx.ring(g.x, g.y, { color: hue, radius: 5, dur: 0.5, width: 0.12 });
        fx.burst(g.x, g.y, { count: 10, color: hue, speed: 24, up: 40, life: 0.6, size: 0.25, z: g.z, gravity: 0.2 });
      }
    }
    for (const s of n.slots) {
      const e = s.id ? it.echoes.find((o) => o.n === s.id) : null;
      s.k = Math.max(0, Math.min(1, s.k + (e ? dt / 0.35 : -dt / 0.4)));
      if (!e && s.k <= 0) s.id = 0;
      s.mesh.visible = s.k > 0;
      s.u.k.value = s.k;
      s.u.time.value = t % 1000;
      if (!e) { s.u.back.value = Math.max(0, s.u.back.value - dt * 4); continue; }
      // where it is on its ribbon, and the images it leaves behind
      const at = Math.max(0, Math.min(s.n - 1.001, e.p / EVERY));
      const i = Math.floor(at);
      s.u.head.value = s.far[i] + (s.far[i + 1] - s.far[i]) * (at - i);
      s.u.back.value = e.back > 0 ? 0.5 + 0.5 * e.back : Math.max(0, s.u.back.value - dt * 4);
      const pulse = 0.85 + 0.15 * Math.sin(t * 9 + e.n);
      matter.ghost(_p.set(e.x - view.W / 2, e.z, view.L / 2 - e.y), e.r * 1.04, s.hue, 1.5 * s.k * pulse);
      matter.ghost(_p, e.r * 0.62, '#ffffff', 0.5 * s.k);
      const f = e.frames;
      const last = f.length / 4 - 1;
      for (let j = 1; j <= IMAGES; j++) {
        const q = Math.round(e.p + (e.back > 0 ? 5 : -3) * j);
        if (q < 0 || q > last) break;
        matter.ghost(_p.set(f[4 * q] - view.W / 2, f[4 * q + 2], view.L / 2 - f[4 * q + 1]), f[4 * q + 3] * (1 - 0.09 * j), s.hue, 0.6 * s.k * (1 - j / (IMAGES + 1)));
      }
    }
    // an echo without a ribbon takes one
    for (const e of it.echoes) {
      if (n.slots.some((s) => s.id === e.n)) continue;
      const s = n.slots.find((o) => !o.id) || n.slots.reduce((a, b) => (a.k < b.k ? a : b));
      s.id = e.n;
      s.k = 0;
      s.hue.copy(n.colors[(e.n - 1) % n.colors.length]);
      s.u.color.value.copy(s.hue);
      lay(view, s, e);
    }
  },
};
