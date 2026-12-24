// Clocks: a time machine let into the playfield, under glass level with the wood. An enamel ring with brass numerals, brass
// hands, and in the middle one looks down into its wheels. Lit, light comes up between them.
// When it saves a ball everything in it races backwards, a ring of bent space runs out over the table and takes the colours
// with it, and the ball goes back along the images of itself that hang on its way. Where it is let go, the colours come back.
//   { "id": "clock", "x": 26, "y": 26, "r": 3.6, "color": "#ffcf7a", "face": "#f3ead2" }
//     color: of its light and of the ring that runs over the table. face: the enamel. From r 3 on its wheels can be made out
import * as THREE from 'three';
import { BEHIND, plain } from '../ball.js';
import { box, disc, outline, place, plate, turned } from '../detail.js';
import { band, disk, rays } from '../draw.js';
import { mesh, printed } from './bowls.js';

const TAU = Math.PI * 2;
const NUMERALS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const FACE = -0.5; // cm: how deep the enamel lies under the glass
const RUN = 120; // cm/s: how fast the ring runs over the table
const FAR = 150; // cm: then it has left it
// its wheels: [radius, teeth, spokes, where, how high, how it turns against the first]. Lengths are parts of the opening's radius
const WHEELS = [[0.62, 30, 5, [0.3, 0.12], -1.02, 1], [0.36, 18, 4, [-0.55, -0.42], -0.9, -1.7], [0.44, 22, 5, [-0.42, 0.5], -0.95, -1.4], [0.24, 12, 3, [0.35, -0.62], -0.84, 2.6]];

/** A toothed wheel with spokes, r in radius. */
function wheel(r, teeth, spokes, h) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) for (const [t, q] of [[-0.27, 0.9], [-0.13, 1], [0.13, 1], [0.27, 0.9]]) {
    const a = ((i + t) / teeth) * TAU;
    s[i || t !== -0.27 ? 'lineTo' : 'moveTo'](r * q * Math.cos(a), r * q * Math.sin(a));
  }
  s.closePath();
  for (let i = 0; i < spokes; i++) { // the gaps between the spokes
    const p = new THREE.Path();
    const [a, b] = [((i + 0.12) / spokes) * TAU, ((i + 0.88) / spokes) * TAU];
    p.absarc(0, 0, r * 0.76, a, b, false);
    p.absarc(0, 0, r * 0.3, b - 0.12, a + 0.12, true);
    p.closePath();
    s.holes.push(p);
  }
  return plate(s, h, { round: 0.015, steps: 1, seg: 8 });
}
/** Numeral `text`, its middle at the origin, its foot towards +z: laid out of bars. */
function numeral(put, text, size) {
  const [thick, thin] = [size * 0.17, size * 0.07];
  const wide = { I: 0.26, V: 0.72, X: 0.72 };
  let x = (-size * [...text].reduce((a, c) => a + wide[c], 0)) / 2;
  const bar = (at, lean, w) => put(box(w, 0.075, size * (lean ? 1.02 : 0.98), 0.03, 1), place([at, 0.03, 0], [0, lean, 0]));
  for (const c of text) {
    const w = size * wide[c];
    const mid = x + w / 2;
    if (c === 'I') bar(mid, 0, thick);
    else if (c === 'V') { bar(mid - size * 0.14, -0.28, thick); bar(mid + size * 0.14, 0.28, thin); } else { bar(mid, -0.5, thick); bar(mid, 0.5, thin); }
    x += w;
  }
  for (const z of [-0.5, 0.5]) put(box(-2 * ((-size * [...text].reduce((a, c) => a + wide[c], 0)) / 2) + size * 0.06, 0.06, size * 0.075, 0.025, 1), place([0, 0.028, z * size]));
}

/**
 * The brass plate behind the wheels. Waves are cut into it, which throw the light about; lit, light comes up out of the cuts,
 * and the wheels stand dark against it.
 */
function guilloche(at, hole, color) {
  const m = new THREE.MeshStandardMaterial({ color: '#b98a3a', metalness: 1, roughness: 0.34 });
  const uGlow = { value: 0 };
  m.customProgramCacheKey = () => 'clock plate';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uGlow, uTint: { value: color }, uPlate: { value: new THREE.Vector3(at.x, at.z, hole) } });
    sh.vertexShader = `uniform vec3 uPlate; varying vec2 vS;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = (position.xz - uPlate.xy) / uPlate.z;');
    sh.fragmentShader = `uniform vec3 uTint; uniform float uGlow; uniform mat4 modelViewMatrix; varying vec2 vS;\n${sh.fragmentShader}`
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        float q = max(length(vS), 0.02), a = atan(vS.y, vS.x), phase = q * 44.0 + 2.6 * sin(a * 12.0);
        vec2 rise = cos(phase) * (44.0 * vS / q + 31.0 * cos(a * 12.0) * vec2(-vS.y, vS.x) / (q * q)) / 44.0;
        normal = normalize(normal - 0.34 * mat3(modelViewMatrix) * vec3(rise.x, 0.0, rise.y));
        float under = 1.0;
        ${WHEELS.map(([r, , , [x, z]]) => `under *= mix(0.42, 1.0, smoothstep(${(r * 0.82).toFixed(3)}, ${(r * 1.14).toFixed(3)}, distance(vS, vec2(${x.toFixed(3)}, ${z.toFixed(3)}))));`).join('\n        ')}
        diffuseColor.rgb *= under;
        totalEmissiveRadiance += uTint * uGlow * under * (0.3 + 1.1 * smoothstep(0.2, -0.9, sin(phase))) * (1.25 - 0.75 * q);`);
  };
  return { m, uGlow };
}

const GLOW = { // light that comes out of the clock, on the wood around it
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'uniform vec4 uAt; varying vec2 vQ, vA; void main() { vQ = position.xz; vA = vec2(uAt.x + vQ.x, uAt.y - vQ.y) / uAt.zw; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D uArt; uniform vec3 uColor; uniform float uK, uR; varying vec2 vQ, vA; void main() { float d = length(vQ) / uR; gl_FragColor = vec4(uColor * uK * (texture2D(uArt, vA).rgb + 0.015) * smoothstep(0.98, 1.02, d) * exp((1.0 - d) * 2.6) * smoothstep(2.6, 1.6, d), 1.0); }',
};
const VEIL = `
  uniform mat4 uInto, uOnto; uniform vec4 uOut, uIn, uKeep; uniform vec3 uColor; uniform vec2 uHalf; uniform float uK, uWarp; varying vec2 vQ;
  void main() {
    // the spot on the playfield that is seen here
    vec4 a = uInto * vec4(vQ, -1.0, 1.0), b = uInto * vec4(vQ, 1.0, 1.0);
    vec3 o = a.xyz / a.w, d = b.xyz / b.w - o;
    vec3 p = o - d * o.y / min(d.y, -1e-4);
    vec2 over = max(abs(p.xz) - uHalf, 0.0);
    float table = step(d.y, -1e-4) * smoothstep(6.0, 2.0, max(over.x, over.y));
    vec2 u = p.xz - uOut.xy, v = p.xz - uIn.xy;
    float q = length(u), s = length(v), e = (q - uOut.z) / 4.5, f = (s - uIn.z) / 4.5;
    float w = exp(-e * e) * uOut.w, x = exp(-f * f) * uIn.w;
    float pale = uK * table * smoothstep(1.0, -1.0, e) * smoothstep(-1.0, 1.0, f);`;

export default {
  build(view, it, root) {
    const { matter } = view;
    matter.start();
    const { x, y, r } = it.cfg;
    const { def } = it;
    const at = view.P(x, y);
    const color = new THREE.Color(def.color || '#ffcf7a');
    const brass = view.mat({ color: '#e2b04a', metalness: 1, roughness: 0.3 }, {}, 'brushed');
    const face = new THREE.Color(def.face || '#f3ead2').getStyle();
    const R = r - 0.06;
    const hole = R * 0.52;
    const w = 2 * R;

    // the case: a ring with a milled edge on the wood, a brass slope that catches the light, then the enamel
    view.still(turned([[r + 0.72, 0], [r + 0.66, 0.06, 0.03], [r + 0.16, 0.085, 0.05], [r - 0.02, 0.03, 0.03], [r - 0.02, -0.05]], { seg: 128, steps: 2 }), brass, at);
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; view.fasten('screw', view.P(x + (r + 0.42) * Math.cos(a), y + (r + 0.42) * Math.sin(a), 0.06), 0.15); }
    const onFace = (z = 0) => place([at.x, FACE + z, at.z]);
    view.still(turned([[R * 0.9, FACE - 0.04], [R * 0.905, FACE + 0.07, 0.02], [R * 0.925, FACE + 0.08, 0.02], [R * 0.985, -0.02, 0.02], [R + 0.02, 0.01]].reverse(), { seg: 128, steps: 2 }), view.mat({ color: '#e8bc5c', metalness: 1, roughness: 0.24 }, {}, 'chrome'), at);
    const ink = '#1d1a18';
    const enamel = printed(view, { roughness: 0.3, clearcoat: 0.8 }, `clock:${face}:${r}`, { w, deep: 0.05, soft: 0.02, level: 0.5, hollow: 0.5, worn: 0.1 }, (c) => {
      c.fillStyle = face;
      c.fillRect(-R, -R, w, w);
      c.fillStyle = ink;
      band(c, 0, 0, R * 0.885, R * 0.892);
      band(c, 0, 0, R * 0.835, R * 0.842);
      rays(c, 60, R * 0.84, R * 0.887, 0.03);
      rays(c, 12, R * 0.82, R * 0.89, 0.1);
      band(c, 0, 0, hole * 1.02, hole * 1.045);
    }, (c) => {
      c.fillStyle = '#8c8c8c';
      disk(c, 0, 0, R);
      c.fillStyle = '#606060'; // the minutes are printed a little deeper
      rays(c, 60, R * 0.84, R * 0.887, 0.03);
    });
    const ring = new THREE.RingGeometry(hole, R * 0.905, 96, 1).rotateX(-Math.PI / 2);
    const { position: p, uv } = ring.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / w, 0.5 - p.getZ(i) / w);
    view.still(ring, enamel, onFace(), null, false);
    view.still(turned([[hole - 0.02, -0.5], [hole - 0.02, 0.03, 0.02], [hole + 0.07, 0.03, 0.02], [hole + 0.09, 0]].reverse(), { seg: 72, steps: 1 }), brass, onFace());
    NUMERALS.forEach((text, i) => {
      const a = (i / 12) * TAU;
      const spot = onFace().multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(place([0, 0, -R * 0.68]));
      numeral((g, m) => view.still(g, brass, spot.clone().multiply(m), null, r > 2), text, R * 0.2);
    });

    // what one sees through the middle: a plate that light comes through, and wheels before it
    const glow = guilloche(at, hole, color);
    view.still(disc(hole + 0.3, 0.05, 0.02), glow.m, place([at.x, -1.24, at.z]), null, false);
    const box_ = new THREE.Group();
    box_.position.copy(at);
    root.add(box_);
    const steel = view.stock('rail', 'chrome');
    const wheels = WHEELS.map(([q, teeth, spokes, [u, v], h, ratio], i) => {
      const m = mesh(wheel(q * hole, teeth, spokes, 0.07), i % 2 ? steel : brass);
      m.position.set(u * hole, h, v * hole);
      box_.add(m);
      view.still(turned([[0.13, -0.3], [0.13, 0.1, 0.03], [0.05, 0.14, 0.02], [0, 0.14]], { seg: 16, steps: 1 }), brass, place([at.x + u * hole, h, at.z + v * hole]), null, false);
      return { m, ratio };
    });

    // its hands: a leaf for the hours, a needle for the minutes, a thin red one that never rests
    const hand = (points, round, h, mat) => {
      const m = mesh(plate(outline(points.map(([u, v]) => [u * R, v * R]), round), 0.06, { round: 0.022, steps: 1 }), mat);
      m.position.y = h;
      box_.add(m);
      return m;
    };
    const blue = view.mat({ color: '#1b2f7a', metalness: 0.9, roughness: 0.25 });
    const hour = hand([[-0.035, -0.12], [0.035, -0.12], [0.03, 0.2], [0.085, 0.36], [0, 0.56], [-0.085, 0.36], [-0.03, 0.2]], 0.03, FACE + 0.12, blue);
    const minute = hand([[-0.028, -0.16], [0.028, -0.16], [0.022, 0.5], [0.05, 0.62], [0, 0.86], [-0.05, 0.62], [-0.022, 0.5]], 0.02, FACE + 0.2, blue);
    const second = hand([[-0.03, -0.24], [0.03, -0.24], [0.012, -0.1], [0.008, 0.82], [-0.008, 0.82], [-0.012, -0.1]], 0.005, FACE + 0.28, view.mat({ color: '#c8281e', roughness: 0.4 }));
    view.still(turned([[0.15 * R * 0.6, FACE + 0.05], [0.15 * R * 0.6, FACE + 0.33, 0.04], [0, FACE + 0.37]], { seg: 28, steps: 2 }), brass, at);

    // the glass, level with the wood
    const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.03, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    glass.position.set(at.x, 0.015, at.z);
    const spill = new THREE.Mesh(new THREE.RingGeometry(r * 0.98, r * 2.6, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uAt: { value: new THREE.Vector4(x, y, view.W, view.L) }, uArt: { value: view.dyn.playfield.map }, uColor: { value: color }, uK: { value: 0 }, uR: { value: r } }, ...GLOW }));
    spill.position.set(at.x, 0.1, at.z);
    root.add(glass, spill);

    const u = {
      uInto: { value: new THREE.Matrix4() }, uOnto: { value: new THREE.Matrix4() }, uHalf: { value: new THREE.Vector2(view.W / 2, view.L / 2) }, uColor: { value: color }, uK: { value: 0 }, uWarp: { value: 0 },
      uOut: { value: new THREE.Vector4(at.x, at.z, -9, 0) }, uIn: { value: new THREE.Vector4(0, 0, -9, 0) }, // rings: x, z, how far they have run, how strong
      uKeep: { value: new THREE.Vector4(0, 0, 0, 1) }, // the ball it is all about keeps its colours: x, y in pixels, its radius there
    };
    const look = { uniforms: u, depthTest: false, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }' };
    const veil = plain(view)
      ? matter.add(new THREE.Mesh(matter.shapes.card, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...look, fragmentShader: `${VEIL} pale *= 0.32; gl_FragColor = vec4(uColor * (w + x) * table * 0.5 + vec3(0.09, 0.11, 0.14) * pale, pale); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 3)
      : matter.lens(matter.shapes.card, { ...look, fragmentShader: `${BEHIND}\n${VEIL}
        // the ring bends what is seen through it, like the edge of a lens
        vec3 to = p;
        to.xz += (u / max(q, 0.1) * e * w + v / max(s, 0.1) * f * x) * uWarp;
        vec4 c = uOnto * vec4(to, 1.0);
        vec2 px = gl_FragCoord.xy + (c.xy / c.w - vQ) * 0.5 * uSize * table;
        vec3 seen = behind(px);
        float own = smoothstep(uKeep.z * 1.6, uKeep.z * 1.05, distance(gl_FragCoord.xy, uKeep.xy));
        float grey = dot(seen, vec3(0.2126, 0.7152, 0.0722));
        seen = mix(seen, grey * vec3(0.93, 1.0, 1.1), 0.82 * pale * (1.0 - own));
        gl_FragColor = vec4(seen + uColor * (w * smoothstep(1.6, 0.0, abs(e)) + x) * table * 0.16, min(1.0, (pale + w + x) * 40.0));
      }` });
    veil.renderOrder = 8;
    return { wheels, hour, minute, second, glow: glow.uGlow, spill: spill.material.uniforms.uK, veil, u, at, angle: it.angle, lit: it.on ? 0.8 : 0, pale: 0, first: true, shown: new Map() };
  },

  update(view, it, n, dt, t) {
    const { matter, physics } = view;
    const { u } = n;
    n.angle += (it.angle - n.angle) * Math.min(1, dt * 14);
    const a = -n.angle;
    n.second.rotation.y = a * 2;
    n.minute.rotation.y = a * 0.5;
    n.hour.rotation.y = a / 24 + 1;
    for (const { m, ratio } of n.wheels) m.rotation.y = a * ratio * 0.5;
    const back = it.trips.size > 0;
    n.lit += ((back ? 1.5 : it.on ? 0.8 + 0.2 * Math.sin(t * 2) : 0) - n.lit) * Math.min(1, dt * 5);
    n.glow.value = 1.5 * n.lit * matter.gain;
    n.spill.value = 0.9 * n.lit * matter.gain;

    // the ring that runs out over the table, and the one that brings the colours back
    const [out, into] = [u.uOut.value, u.uIn.value];
    if (back && !n.back) { out.z = 0; into.z = -9; n.gone = 0; }
    if (!back && n.back) into.z = 0;
    n.back = back;
    if (n.first) matter.ghost(n.at, 0.01, '#000', 0); // so that it is there when it is needed
    n.first = false;
    const busy = back || (into.z >= 0 && into.z < FAR);
    n.veil.visible = busy;
    if (!n.veil.visible) { u.uK.value = 0; return; }
    out.z = Math.min(FAR, out.z + dt * RUN);
    if (into.z >= 0) into.z += dt * RUN;
    out.w = busy ? Math.max(0, 1 - out.z / FAR) ** 0.5 : 0;
    into.w = into.z >= 0 ? Math.max(0, 1 - into.z / FAR) ** 0.5 : 0;
    u.uK.value = !busy ? 0 : view.calm ? 0.5 : 1;
    u.uWarp.value = view.calm ? 0.6 : 3.4;
    u.uOnto.value.multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse).multiply(view.field.matrixWorld);
    u.uInto.value.copy(u.uOnto.value).invert();
    for (const [b, trip] of it.trips) {
      const l = it.past.get(b);
      const p = view.P(b.x, b.y, b.z);
      into.x = p.x;
      into.y = p.z;
      const m = view.ballMeshes.get(b.id);
      if (m) {
        const e = p.applyMatrix4(u.uOnto.value);
        const { width, height } = view.renderer.domElement;
        u.uKeep.value.set((e.x * 0.5 + 0.5) * width, (e.y * 0.5 + 0.5) * height, matter.pixels(m.position, b.r), 0);
      }
      // images of itself, as far apart as it is wide
      let [px, py] = [b.x, b.y];
      const d = Math.min(1, b.trip / trip.sec);
      const now = trip.from + (trip.to - trip.from) * d * d * (3 - 2 * d);
      for (const way of [-1, 1]) {
        [px, py] = [b.x, b.y];
        for (let i = Math.round(now); i >= trip.to && i <= trip.from; i += way) {
          const s = l[i];
          if (!s || Math.hypot(s.x - px, s.y - py) < 1.5 * s.r) continue;
          [px, py] = [s.x, s.y];
          matter.ghost(view.P(s.x, s.y, s.z), s.r, u.uColor.value, (way < 0 ? 0.5 : 0.28) * Math.max(0.15, 1 - Math.abs(i - now) / 90));
        }
      }
    }
    if (!back) u.uKeep.value.z = 0;
  },
};
