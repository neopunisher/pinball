// Portals: two rings of dark steel that are one hole. Who looks into the one sees out of the other, from the angle they look
// at it, and a ball on its way through is cut off at the one while the rest of it comes out of the other.
//   { "id": "blue", "x": 12, "y": 58, "r": 3, "faceDeg": 90, "to": "orange", "color": "#3aa0ff" }
//     color: its own, in the enamel around the ring. The light that runs around in it has the colour of the ring it leads to
// Off, or shut for a moment, it closes like the iris of a camera.
//
// What is seen through a ring is the whole table drawn once more, but only as many pixels of it as the ring covers, and no
// more than two rings in one picture. A slow computer sees a slow whirl in there instead.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE, plain } from '../ball.js';
import { box, outline, place, plate, turned } from '../detail.js';

const RIM = 0.92; // cm: how wide the ring is
const SIZE = 384; // pixels of the picture behind a ring, at most
const SHUT = 0.32; // s it takes the iris to close
const TAU = Math.PI * 2;

const eye = new THREE.PerspectiveCamera();
eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
eye.layers.enable(2); // what belongs to a ball, see ball.js
const _a = new THREE.Matrix4();
const _b = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _p = new THREE.Vector4();
const _q = new THREE.Vector4();

/** From a ring's own space (x along it, y up, z out of it, its middle on the playfield) to the table's. */
export function stand(view, it) {
  const p = view.P(it.cfg.x, it.cfg.y);
  return new THREE.Matrix4().set(-it.ny, 0, it.nx, p.x, 0, 1, 0, 0, -it.nx, 0, -it.ny, p.z, 0, 0, 0, 1);
}
/** From in front of ring `a` to behind ring `b`. */
const between = (view, a, b) => stand(view, b).multiply(_a.makeRotationY(Math.PI)).multiply(stand(view, a).invert());

const WINDOW = {
  vertexShader: `
    uniform mat4 uView; varying vec2 vQ; varying vec4 vC; varying vec3 vE;
    void main() {
      vec4 p = modelMatrix * vec4(position, 1.0);
      vQ = uv * 2.0 - 1.0;
      vC = uView * p;
      vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `
    uniform sampler2D uPic; uniform vec2 uPart; uniform vec3 uColor, uLight; uniform vec4 uHit; uniform float uT, uShut, uLook, uGain;
    varying vec2 vQ; varying vec4 vC; varying vec3 vE;
    ${NOISE}
    void main() {
      float d = length(vQ);
      // eight blades. Each lies on the one before it, and all of them turn as they close
      float gap = mix(1.03, -0.02, uShut), each = 0.7853982, turn = uShut * 1.1;
      float i = floor((atan(vQ.y, vQ.x) - turn) / each) + 3.0, e = -1.0, next = 1.0;
      for (int n = 0; n < 7; n++) {
        float a = i * each + turn;
        e = dot(vQ, vec2(cos(a), sin(a))) - gap;
        if (e > 0.0) break;
        next = e;
        i -= 1.0;
      }
      if (e > 0.0 && uShut > 0.0) {
        float a = i * each + turn;
        vec2 along = vec2(-sin(a), cos(a));
        float brushed = 0.8 + 0.4 * noise(vec3(dot(vQ, along) * 2.0, e * 60.0, i)).x;
        float light = (0.12 + 0.2 * pow(0.5 + 0.5 * cos(a - 1.9), 2.0)) * brushed * smoothstep(0.0, 0.16, -next) + 0.5 * smoothstep(0.035, 0.0, abs(e - 0.018));
        gl_FragColor = vec4(uLight * light + uColor * 0.12 * smoothstep(0.12, 0.0, e) * (1.0 - uShut), 1.0);
        return;
      }
      float edge = max(0.0, 1.0 - d);
      vec2 out2 = vQ / max(d, 0.01);
      float swirl = noise(vec3(out2 * 2.2, edge * 3.0 - uT * 0.5)).x;
      // what a ball has stirred up runs outwards from where it went through
      float far = distance(vQ, uHit.xy) - uHit.z * 3.2;
      float wave = uHit.w * exp(-far * far * 45.0);
      vec3 seen;
      if (uLook > 0.5) {
        vec2 px = vC.xy / vC.w * 0.5 + 0.5 + out2 * (exp(-edge * 14.0) * 0.05 * (swirl - 0.2) + wave * 0.05);
        seen = texture2D(uPic, clamp(px, 0.004, 0.996) * uPart).rgb;
      } else {
        // a whirl, with depth: what is further in moves against what is nearer when you move
        seen = vec3(0.0);
        for (int n = 0; n < 4; n++) {
          float deep = float(n) * 0.22;
          vec2 q = vQ - vE.xy / max(abs(vE.z), 0.3) * deep * 0.35;
          float r = length(q), a = atan(q.y, q.x) + 2.4 * log(r + 0.12) + uT * (0.5 + deep);
          float n1 = noise(vec3(cos(a) * 1.8, sin(a) * 1.8, r * 2.0 + float(n) * 4.0 - uT * 0.3)).y;
          seen += mix(uColor, vec3(1.0), 0.25) * pow(n1, 3.0) * (0.55 - 0.1 * float(n)) * smoothstep(0.1, 0.8, r) * uGain;
        }
      }
      vec3 light = uColor * uGain * (exp(-edge * 11.0) * (0.7 + 1.5 * swirl) + wave * 0.9);
      gl_FragColor = vec4(seen + light * (1.0 - uShut), 1.0);
    }`,
};
// The tube of light in the ring, its light on the wood in front of it, and the shock when something goes through.
const GLOW = {
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float aPart; uniform vec4 uHit; uniform vec2 uTable; varying vec2 vQ, vA; varying float vPart;
    void main() {
      vec4 p = modelMatrix * vec4(position, 1.0);
      vQ = uv; vPart = aPart;
      vec4 at = instanceless(position);
      vA = vec2(at.x, -at.z) / uTable + 0.5;
      gl_Position = aPart > 1.5 && uHit.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `
    uniform sampler2D uArt; uniform vec3 uColor, uWas; uniform vec4 uHit; uniform float uT, uOn, uTurn, uGain; varying vec2 vQ, vA; varying float vPart;
    void main() {
      vec3 c;
      if (vPart < 0.5) { // light that runs around, and takes a new colour with it
        float run = fract(vQ.x * 2.0 - uT * 0.28);
        c = mix(uWas, uColor, step(fract(vQ.x + 0.25), uTurn)) * (0.6 + 2.4 * pow(run, 9.0) + 2.0 * uHit.w) * uOn;
      } else if (vPart < 1.5) {
        float d = length(vec2(vQ.x, vQ.y * 1.25));
        c = uColor * exp(-d * d * 2.6) * (1.0 - vQ.y) * smoothstep(0.0, 0.14, vQ.y) * (1.0 + 1.4 * uHit.w) * uOn * (texture2D(uArt, vA).rgb * 0.8 + 0.14); // the lacquer shines, too: orange light on blue paint alone would be nothing
      } else {
        float d = length(vQ), at = (d - 0.6 - 0.3 * sqrt(uHit.z)) / 0.03;
        c = uColor * exp(-at * at) * uHit.w * 0.9;
      }
      gl_FragColor = vec4(c * uGain, 1.0);
    }`,
};
/** Say of every corner of g which part of the light it belongs to. */
const part = (g, n) => g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(n), 1));

/** What the ring is made of: it never moves, so all of it is drawn together with the rest of the table. */
function forge(view, it, at, R, high, tall) {
  const gun = view.stocks.get('portal') || view.stocks.set('portal', view.mat({ color: '#7d8794', metalness: 0.9, roughness: 0.4 }, {}, 'brushed')).get('portal');
  const chrome = view.stock('rail', 'chrome');
  const enamel = view.mat({ color: it.def.color || view.skin.palette.accent, roughness: 0.28, clearcoat: 1 });
  const upright = at.clone().multiply(place([0, high, 0])).scale(new THREE.Vector3(1, tall, 1));
  const lie = (g) => g.rotateX(Math.PI / 2); // turned about the upright axis: its top becomes its front
  view.still(lie(turned([[R, -0.42, 0.04], [R + 0.62, -0.44], [R + RIM, -0.26, 0.06], [R + RIM, -0.07, 0.03], [R + RIM - 0.13, -0.05, 0.02], [R + RIM - 0.13, 0.13, 0.02], [R + RIM, 0.15, 0.03], [R + RIM, 0.3, 0.06], [R + 0.74, 0.46], [R + 0.52, 0.5, 0.05], [R + 0.5, 0.36, 0.04], [R + 0.24, 0.36, 0.04], [R + 0.22, 0.5, 0.05], [R, 0.42], [R, -0.42, 0.04]], { seg: 96, steps: 2 })), gun, upright);
  view.still(lie(turned([[R - 0.05, -0.1, 0.02], [R + 0.03, 0.42, 0.02], [R + 0.17, 0.545, 0.05], [R + 0.21, 0.49, 0.02]], { seg: 96, steps: 2 })), chrome, upright);
  view.still(lie(turned([[0, -0.4], [0.5, -0.44], [0.62, -0.36, 0.03], [R * 0.5, -0.36, 0.05], [R * 0.54, -0.46, 0.06], [R * 0.76, -0.46, 0.06], [R * 0.8, -0.38, 0.05], [R + 0.1, -0.4]], { seg: 64, steps: 2 })), gun, upright);
  for (let i = 0; i < 16; i++) { // clamps with an enamel plate on each, as far down as they can be seen
    const a = ((i + 0.5) / 16) * TAU;
    if (high + tall * (R + RIM) * Math.sin(a) < 0.3) continue;
    const spot = upright.clone().multiply(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2));
    view.still(box(0.78, 0.16, 0.86, 0.05, 2), gun, spot.clone().multiply(place([0, R + RIM - 0.02, 0.02])));
    view.still(box(0.6, 0.15, 0.06, 0.025, 2), enamel, spot.clone().multiply(place([0, R + 0.63, 0.485])), null, false);
  }
  const foot = high + 0.2 < R ? R * Math.sqrt(1 - (high / tall / R) ** 2) : R;
  view.still(plate(outline([[-foot - 1.5, -0.72], [foot + 1.5, -0.72], [foot + 1.5, 0.82], [-foot - 1.5, 0.82]], 0.5), 0.07, { round: 0.03, steps: 2 }), gun, at.clone().multiply(place([0, 0, 0])));
  for (const s of [-1, 1]) {
    view.still(box(0.95, 0.72, 1.3, 0.12), gun, at.clone().multiply(place([s * (foot + 0.62), 0.32, 0.02])));
    for (const z of [-0.42, 0.5]) view.fasten('screw', new THREE.Vector3(s * (foot + 0.62), 0.67, z).applyMatrix4(at), 0.17);
  }
}

/** Where on the screen a ring is, from -1 to 1, and whether anybody can see into it. */
function look(view, n) {
  const { camera, field } = view;
  _a.multiplyMatrices(field.matrixWorld, n.pane.matrix);
  _v.setFromMatrixPosition(_a);
  _n.setFromMatrixColumn(_a, 2);
  if (_n.dot(_v.sub(camera.position)) >= 0) return false; // it shows us its back
  _b.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(_a);
  const { rect: r, R } = n;
  r[0] = r[1] = 1;
  r[2] = r[3] = -1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    _p.set(R * 1.02 * Math.cos(a), Math.max(-n.high / n.tall, R * 1.02 * Math.sin(a)), 0, 1).applyMatrix4(_b);
    if (_p.w < 1) return false; // the camera flies through it
    r[0] = Math.min(r[0], _p.x / _p.w);
    r[1] = Math.min(r[1], _p.y / _p.w);
    r[2] = Math.max(r[2], _p.x / _p.w);
    r[3] = Math.max(r[3], _p.y / _p.w);
  }
  for (const i of [0, 1]) { r[i] = Math.max(-1, r[i]); r[i + 2] = Math.min(1, r[i + 2]); }
  return r[2] - r[0] > 0.002 && r[3] - r[1] > 0.002;
}
/** Draw what can be seen through ring n. */
function peer(view, n) {
  const { renderer, scene, camera, field, dyn: { playfield } } = view;
  const [x0, y0, x1, y1] = n.rect;
  // our eye, taken through the hole
  _a.copy(field.matrixWorld).multiply(n.hole).multiply(_b.copy(field.matrixWorld).invert());
  eye.matrixWorld.multiplyMatrices(_a, camera.matrixWorld);
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
  const [w, h] = [2 / (x1 - x0), 2 / (y1 - y0)];
  eye.projectionMatrix.multiplyMatrices(_b.set(w, 0, 0, -w * (x0 + x1) / 2, 0, h, 0, -h * (y0 + y1) / 2, 0, 0, 1, 0, 0, 0, 0, 1), camera.projectionMatrix);
  n.u.uView.value.multiplyMatrices(eye.projectionMatrix, camera.matrixWorldInverse);
  // nothing that stands behind the other ring: its plane is where the picture begins
  _n.setFromMatrixColumn(n.pane.matrix, 2).negate().transformDirection(n.hole).transformDirection(field.matrixWorld);
  _v.setFromMatrixPosition(n.pane.matrix).applyMatrix4(n.hole).applyMatrix4(field.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
  _n.transformDirection(eye.matrixWorldInverse);
  _p.set(_n.x, _n.y, _n.z, -_v.dot(_n));
  const e = eye.projectionMatrix.elements;
  _q.set((Math.sign(_p.x) + e[8]) / e[0], (Math.sign(_p.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  _p.multiplyScalar(2 / _p.dot(_q));
  [e[2], e[6], e[10], e[14]] = [_p.x, _p.y, _p.z + 1, _p.w];
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

  const { target } = n;
  const { width, height } = renderer.domElement;
  const [pw, ph] = [Math.min(SIZE, Math.ceil(((x1 - x0) / 2) * width * 1.4)), Math.min(SIZE, Math.ceil(((y1 - y0) / 2) * height * 1.4))];
  target.viewport.set(0, 0, pw, ph);
  target.scissor.set(0, 0, pw, ph);
  n.u.uPart.value.set(pw / SIZE, ph / SIZE);
  const { shadowMap } = renderer;
  const [auto, before, coat, rough] = [shadowMap.autoUpdate, renderer.getRenderTarget(), playfield.clearcoat, playfield.roughness];
  shadowMap.autoUpdate = n.pane.visible = false;
  playfield.clearcoat *= 0.15; // so low over the lacquer one would see the lights of the room in it, and nothing else
  playfield.roughness = 0.9;
  renderer.setRenderTarget(target);
  renderer.render(scene, eye);
  renderer.setRenderTarget(before);
  shadowMap.autoUpdate = auto;
  playfield.clearcoat = coat;
  playfield.roughness = rough;
  n.pane.visible = true;
}
/** The rings that somebody can look into, those first that have waited longest: one a picture, two while a ball is near. */
function peers(view, list) {
  const poor = plain(view);
  for (const n of list) {
    n.wait++;
    n.seen = !poor && n.open < 1 && look(view, n);
    if (!n.seen) n.u.uLook.value = 0;
  }
  if (!view.keyLight.shadow.map && view.shadowsOn) return; // nothing has been drawn yet
  for (let k = list.some((n) => n.near) ? 2 : 1; k > 0; k--) {
    let first = null;
    for (const n of list) if (n.seen && n.wait > 0 && n.wait > (first?.wait ?? 0)) first = n;
    if (!first) return;
    first.target ||= first.make();
    peer(view, first);
    first.u.uLook.value = 1;
    first.wait = 0;
  }
}

export default {
  build(view, it, root) {
    const { matter } = view;
    matter.start();
    const { r } = it.cfg;
    const R = r + 0.3;
    const high = Math.min(2.2, 0.56 * R);
    const tall = Math.min(1, (10.8 - high) / (R + RIM)); // a wide one is lower than round: there is a glass over the table
    const at = stand(view, it);
    forge(view, it, at, R, high, tall);

    const color = new THREE.Color(it.def.color || view.skin.palette.accent);
    const { uT, uNoise, uLight, uGain } = matter.shared;
    const uHit = { value: new THREE.Vector4(0, 0, 9, 0) }; // where something went through, how long ago, and how much there still is of it
    const uColor = { value: color.clone() };
    const u = { uT, uNoise, uLight, uGain, uHit, uColor, uPic: { value: null }, uPart: { value: new THREE.Vector2(1, 1) }, uView: { value: new THREE.Matrix4() }, uShut: { value: 1 }, uLook: { value: 0 } };
    const pane = new THREE.Mesh(new THREE.CircleGeometry(R + 0.02, 64), new THREE.ShaderMaterial({ uniforms: u, ...WINDOW }));
    pane.matrixAutoUpdate = false;
    pane.matrix.copy(at).multiply(place([0, high, 0])).scale(new THREE.Vector3(1, tall, 1));

    // one tube in its face, and a thin one in the groove around it that can be seen from every side
    const tube = [[0.37, 0.1, 0.45], [RIM - 0.08, 0.09, 0.04]].map(([q, thick, z]) => part(new THREE.TorusGeometry(R + q, thick, 8, 96).scale(1, tall, 1).translate(0, high, z), 0));
    const floor = part(new THREE.PlaneGeometry(4 * R, 9).rotateX(-Math.PI / 2).translate(0, 0.105, 4.5), 1);
    const shock = part(new THREE.PlaneGeometry(4.4 * R, 4.4 * R).translate(0, high, 0.6), 2);
    for (let i = 0; i < 4; i++) {
      floor.attributes.uv.setXY(i, floor.attributes.position.getX(i) / R / 1.4, floor.attributes.position.getZ(i) / 9);
      shock.attributes.uv.setXY(i, shock.attributes.position.getX(i) / R / 2.2, (shock.attributes.position.getY(i) - high) / R / 2.2);
    }
    const g = { uT, uGain, uHit, uColor, uWas: { value: color.clone() }, uTurn: { value: 1 }, uOn: { value: 0 }, uTable: { value: new THREE.Vector2(view.W, view.L) }, uArt: { value: view.dyn.playfield.map }, uStand: { value: at } };
    const glow = new THREE.Mesh(mergeGeometries([...tube, floor, shock]), new THREE.ShaderMaterial({ uniforms: g, ...GLOW, vertexShader: GLOW.vertexShader.replace('instanceless(position)', 'uStand * vec4(position, 1.0)').replace('uniform vec2 uTable;', 'uniform vec2 uTable; uniform mat4 uStand;') }));
    glow.matrixAutoUpdate = false;
    glow.matrix.copy(at);
    root.add(pane, glow);

    const n = { it, u, g, pane, R, high, tall, color, rect: [0, 0, 0, 0], open: 0, wait: 1, seen: false, near: false, last: it.last, goal: null, hole: null, holes: new Map(), target: null };
    n.make = () => {
      const t = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, samples: view.quality.smooth ? 4 : 0 });
      t.scissorTest = true;
      matter.bin.push(t);
      u.uPic.value = t.texture;
      return t;
    };
    if (!view.dyn.portals) {
      const list = (view.dyn.portals = []);
      matter.before.push(() => peers(view, list));
    }
    view.dyn.portals.push(n);
    return n;
  },

  update(view, it, n, dt) {
    const { physics, matter, fx, ballMeshes } = view;
    const to = physics.parts.get(it.goal);
    const first = !n.goal; // a new table: it is the way it has long been
    if (n.goal !== it.goal) { // it leads somewhere else from now on: the new colour runs around the ring
      n.g.uWas.value.copy(n.goal ? n.u.uColor.value : n.color);
      n.goal = it.goal;
      n.u.uColor.value.set(to.def.color || view.skin.palette.accent);
      n.g.uTurn.value = 0;
      if (!n.holes.has(n.goal)) n.holes.set(n.goal, between(view, it, to));
      n.hole = n.holes.get(n.goal);
      n.u.uLook.value = 0;
      n.wait = 99;
    }
    n.g.uTurn.value = first ? 1 : Math.min(1, n.g.uTurn.value + dt / 0.3);
    const shut = it.on && it.shut <= 0 && to.on && to.shut <= 0 ? 0 : 1;
    n.open = first ? shut : n.open + Math.max(-dt / SHUT, Math.min(dt / SHUT, shut - n.open));
    n.u.uShut.value = n.open * n.open * (3 - 2 * n.open);
    n.g.uOn.value += ((shut ? 0.06 : 1) - n.g.uOn.value) * (first ? 1 : Math.min(1, dt * 9));

    const hit = n.u.uHit.value;
    hit.z += dt * physics.pace;
    hit.w = Math.max(0, 1 - hit.z / 0.55) ** 2;
    if (it.last !== n.last) {
      n.last = it.last;
      hit.set(0, (1.35 - n.high) / n.R, 0, 1);
      fx.burst(it.cfg.x + it.nx, it.cfg.y + it.ny, { count: 24, color: n.u.uColor.value, speed: 75, up: 55, dir: it.cfg.face, spread: 1.9, life: 0.4, size: 0.16, z: n.high });
      fx.ring(it.cfg.x, it.cfg.y, { color: n.u.uColor.value, radius: 2 * n.R, dur: 0.4, width: 0.03 });
    }
    // balls in its opening
    n.near = false;
    const [px, pz] = [it.cfg.x - view.W / 2, view.L / 2 - it.cfg.y];
    for (const [id, m] of ballMeshes) {
      const [x, z] = [m.position.x - px, m.position.z - pz];
      const r = m.scale.x * view.layout.ballRadius;
      const d = x * it.nx - z * it.ny;
      const s = -x * it.ny - z * it.nx;
      n.near ||= Math.abs(s) < 9 && d < 14 && d > -3;
      if (shut || !m.visible || m.position.y > 5 || d >= r || d <= -r || Math.abs(s) > it.cfg.r - 0.3 || (d < 0 && !matter.lags.has(id))) continue;
      hit.x = s / n.R;
      hit.y = (m.position.y - n.high) / n.R / n.tall;
      matter.through(m, it, n.hole, n.u.uColor.value);
    }
  },
};
