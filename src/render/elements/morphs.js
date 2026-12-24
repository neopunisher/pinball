// Morph gates: a heavy steel arch that floats over the lane, touching nothing. From its two ends light comes down to a rail in
// the wood, and holds up a film that shows what the gate does: seen through it things are larger or smaller, and round its rim
// runs the matter that the balls will be made of. In its keystone a ball does it all the time, small and slowly.
//   { "id": "giant", "x": 16, "y": 62, "w": 8, "angleDeg": 90, "size": 1.7, "of": "star", "color": "#ffb050" }
//     color: of its light and its enamel. Left out: that of the matter, or blue where balls only shrink and amber where they grow
// Nothing of it is in the way of an ordinary ball; one of more than 1.4 in radius brushes its ends if it goes through at the side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BEHIND, NOISE, looks, plain } from '../ball.js';
import { assemble, box, outline, place, plate, rod, sweep, turned } from '../detail.js';
import { stand } from './portals.js';

const LOW = 2.95; // cm: its ends float so high over the wood, just clear of a ball
const DEEP = 1.05; // from front to back
const TAU = Math.PI * 2;
const ease = (k) => k * k * (3 - 2 * k);
const _v = new THREE.Vector3();

/** The line of an arch, half as wide as `a`: straight legs from `low` up to `mid`, then half an ellipse `high` high. */
function line(a, low, mid, high) {
  const N = 44;
  return [[a, low], ...Array.from({ length: N + 1 }, (_, i) => [a * Math.cos((i / N) * Math.PI), mid + high * Math.sin((i / N) * Math.PI)]), [-a, low]];
}
/** A cross-section [[outwards, to the front, rounding?], ...] all along that line, standing upright. */
const arch = (profile, points) => sweep(profile, points.map(([x, y]) => new THREE.Vector3(x, 0, -y)), { steps: 2 }).rotateX(Math.PI / 2);

const FILM = (L, bends) => ({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `
    varying vec2 vP; varying vec3 vE;
    void main() { vP = position.xy; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform mat4 projectionMatrix, modelViewMatrix; uniform vec4 uHit; uniform vec3 uColor, uColor2, uTint, uLight; uniform vec2 uMid, uHalf; uniform float uT, uOn, uSize1, uOpen, uGain;
    varying vec2 vP; varying vec3 vE;
    ${bends ? BEHIND : ''}
    ${NOISE}
    ${L.head || ''}
    void main() {
      vec2 p = (vP - uMid) / uHalf;
      float d = length(p), rim = min(1.0, d);
      float edge = min(uHalf.x - abs(vP.x - uMid.x), vP.y);
      // rings that run out from where something has gone through
      float far = distance(vP, uHit.xy) - uHit.z * 16.0;
      float wave = uHit.w * exp(-far * far * 1.6);
      vec3 V = normalize(vE);
      float slant = 1.0 - abs(V.z);
      // the matter, as a thin ball between the ends of the arch
      vec3 O = normalize(vec3(p, 0.35 + sqrt(max(0.0, 1.0 - rim * rim)))), W = O;
      O = vec3(O.x * cos(uT * 0.4) + O.z * sin(uT * 0.4), O.y, O.z * cos(uT * 0.4) - O.x * sin(uT * 0.4));
      float mu = max(0.2, O.z), fine = 1.0, px = 0.7 * length(fwidth(p)), tiny = smoothstep(0.04, 0.11, px), rough = 0.5, metal = 0.0, blur = 0.0, grey = 0.0;
      vec3 color = uColor, bump = vec3(0.0), glow = vec3(0.0);
      { ${L.film || L.skin || 'color = mix(uColor, uColor2, smoothstep(0.35, 0.65, fbm(O * 2.4)));'} }
      vec3 stuff = color * uLight * (0.75 + 0.5 * dot(normalize(O - bump * 0.4), vec3(-0.3, 0.6, 0.6))) + min(glow, vec3(1.6)) * 0.6 * uGain;
      float cover = smoothstep(0.6, 1.08, d) * 0.8 * (0.6 + 0.6 * noise(vec3(p * 2.0, uT * 0.3)).x) + 0.04;
      vec3 light = uTint * uGain * (0.05 + 0.35 * smoothstep(0.55, 0.0, edge) + 0.9 * wave + 0.16 * pow(slant, 3.0));
      ${bends ? `
      float s = smoothstep(1.05, 0.15, d);
      vec2 q = vP - (vP - uMid) * (1.0 - 1.0 / uSize1) * s * uOn + (vP - uHit.xy) / max(0.2, distance(vP, uHit.xy)) * wave * 0.5;
      vec4 c = projectionMatrix * modelViewMatrix * vec4(q, 0.0, 1.0);
      vec3 seen = behind((c.xy / c.w * 0.5 + 0.5) * uSize);
      gl_FragColor = vec4(mix(seen, stuff, cover * uOn) + light * uOn, 1.0);` : `
      gl_FragColor = vec4(stuff * cover + light, cover) * uOn;`}
    }`,
});
/** Its tubes, the two beams at its ends and what they do to the wood. aPart: 0 tube, 1 light in the ends, 2 on the floor */
const GLOW = {
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float aPart; uniform mat4 uStand; uniform vec2 uTable; varying vec3 vP; varying vec2 vQ, vA; varying float vPart;
    void main() { vP = position; vQ = uv; vPart = aPart; vec4 at = uStand * vec4(position, 1.0); vA = vec2(at.x, -at.z) / uTable + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D uArt; uniform vec3 uTint; uniform float uT, uOn, uFlash, uGain; varying vec3 vP; varying vec2 vQ, vA; varying float vPart;
    void main() {
      float k;
      if (vPart < 0.5) k = 0.7 + 1.6 * pow(0.5 + 0.5 * sin(abs(vP.x) * 1.4 - vP.y * 0.9 + uT * 3.0), 6.0) + 2.0 * uFlash;
      else if (vPart < 1.5) k = 2.2 + 2.0 * uFlash;
      else k = 0.0;
      vec3 c = uTint * k;
      if (vPart > 1.5) c = uTint * max(0.0, exp(-dot(vQ, vQ) * 3.2) - 0.041) * (0.8 + 1.5 * uFlash) * (texture2D(uArt, vA).rgb * 0.8 + 0.12); // on the paint, and a little of it in the lacquer
      gl_FragColor = vec4(c * uOn * uGain, 1.0);
    }`,
};
const part = (g, n) => g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(n), 1));

export default {
  build(view, it, root) {
    const { matter } = view;
    matter.start();
    const { w, size, of } = it.cfg;
    const L = looks(of);
    const tint = new THREE.Color(it.def.color || (of !== 'steel' ? L.lip : size > 1 ? '#ffb14a' : '#5ad0ff'));
    const at = stand(view, { cfg: it.cfg, nx: -it.tx, ny: -it.ty }); // its front looks to where balls come from
    const a = w / 2 + 0.35;
    const high = Math.min(0.8 * a, 3.4);
    const mid = LOW + 0.7;

    // ---- the arch ----
    const gun = view.mat({ color: '#76808d', metalness: 0.85, roughness: 0.42 }, {}, 'cast');
    const enamel = view.mat({ color: tint.clone().lerp(new THREE.Color('#ffffff'), 0.1).getStyle(), roughness: 0.3, clearcoat: 1 });
    const chrome = view.mat(view.skin.materials.rail, {}, 'chrome');
    const pieces = [];
    const put = (g, m, ...where) => pieces.push([g, m, where.length ? place(...where) : null]);
    const D = DEEP / 2;
    // a bar with a groove inside for the light, one outside for a fin, and a bed on both faces for the enamel
    put(arch([[0, -D + 0.1, 0.1], [0.12, -D, 0.05], [0.24, -D, 0.02], [0.27, -D + 0.07, 0.02], [0.75, -D + 0.07, 0.02], [0.78, -D, 0.02], [0.9, -D, 0.05], [1.02, -D + 0.12, 0.08], [1.02, -0.17, 0.04], [0.88, -0.12, 0.02], [0.88, 0.12, 0.02], [1.02, 0.17, 0.04], [1.02, D - 0.12, 0.08], [0.9, D, 0.05], [0.78, D, 0.02], [0.75, D - 0.07, 0.02], [0.27, D - 0.07, 0.02], [0.24, D, 0.02], [0.12, D, 0.05], [0, D - 0.1, 0.1], [0, 0.2, 0.04], [0.13, 0.13, 0.03], [0.13, -0.13, 0.03], [0, -0.2, 0.04]], line(a, LOW, mid, high)), gun);
    for (const z of [-1, 1]) put(arch([[0.3, z * (D - 0.1), 0], [0.72, z * (D - 0.1), 0], [0.69, z * (D + 0.02), 0.05], [0.33, z * (D + 0.02), 0.05]], line(a, LOW + 0.4, mid, high)), enamel);
    put(arch([[0.86, -0.075, 0], [1.2, -0.05, 0.04], [1.2, 0.05, 0.04], [0.86, 0.075, 0]], line(a, LOW + 0.25, mid, high)), chrome);
    // chrome bars across the enamel, as far apart as it is wide
    const curve = new THREE.CatmullRomCurve3(line(a + 0.51, LOW + 0.4, mid, high + 0.51).map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const bars = Math.round(curve.getLength() / 1.1);
    for (let i = 1; i < bars; i++) {
      const { x, y } = curve.getPointAt(i / bars);
      const go = curve.getTangentAt(i / bars);
      for (const z of [-1, 1]) put(box(0.52, 0.07, 0.07, 0.03, 1), chrome, [x, y, z * (D + 0.025)], [0, 0, Math.atan2(go.y, go.x) + Math.PI / 2]);
    }
    for (const s of [-1, 1]) {
      const x = s * (a + 0.5);
      put(turned([[0.3, -0.34, 0.03], [0.52, -0.3, 0.04], [0.6, -0.05, 0.05], [0.6, 0.22, 0.05], [0.5, 0.3]], { seg: 32, steps: 2, flutes: { n: 12, deep: 0.05, from: -0.1, to: 0.2 } }), chrome, [x, LOW, 0]);
      for (const z of [-1, 1]) for (const h of [0.75, 1.15]) put(turned([[0.1, 0], [0.1, 0.05, 0.02], [0, 0.07]], { seg: 12, steps: 1 }), chrome, [x, LOW + h, (z * DEEP) / 2 + z * 0.06], [(z * Math.PI) / 2, 0, 0]);
    }
    // on top of it a cage for the ball that shows what happens
    const cage = Math.max(0.8, 0.62 * size + 0.16);
    const top = mid + high + 1.1 + cage;
    put(turned([[1.0, -0.1], [0.95, 0.1, 0.06], [0.62, 0.3, 0.1], [0.55, 0.6]], { seg: 32, steps: 2 }), gun, [0, mid + high + 0.95, 0]);
    put(turned([[cage, -0.5, 0.05], [cage + 0.34, -0.46, 0.08], [cage + 0.34, 0.46, 0.08], [cage, 0.5, 0.05], [cage - 0.06, 0], [cage, -0.5]], { seg: 56, steps: 2 }), gun, [0, top, 0], [Math.PI / 2, 0, 0]);
    for (const z of [-1, 1]) put(turned([[cage - 0.03, 0, 0.02], [cage + 0.14, 0.0, 0.04], [cage + 0.12, 0.12, 0.04], [cage + 0.0, 0.1, 0.03]].concat([[cage - 0.03, 0]]), { seg: 56, steps: 1 }), chrome, [0, top, z * 0.46], [(z * Math.PI) / 2, 0, 0]);
    for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU + Math.PI / 2; put(box(0.16, 0.16, 0.5, 0.05), chrome, [Math.cos(t) * (cage + 0.02), top + Math.sin(t) * (cage + 0.02), 0], [0, 0, t]); }
    const body = assemble(pieces, {});
    const float = new THREE.Group(); // what floats
    float.add(body);
    const jewel = matter.jewel(of);
    jewel.mesh.castShadow = false;
    float.add(jewel.mesh);

    // ---- light ----
    const inner = line(a, LOW, mid, high);
    const tube = part(rod(inner.map(([x, y]) => new THREE.Vector3(x + 0.06 * Math.sign(x), y + (y > mid ? 0.05 : 0), 0)), 0.1, { seg: 8, smooth: true, per: 2 }), 0);
    const ends = [-1, 1].map((s) => part(new THREE.CircleGeometry(0.34, 24).rotateX(Math.PI / 2).translate(s * (a + 0.5), LOW - 0.32, 0), 1));
    const { uT, uGain } = matter.shared;
    const glow = { uT, uGain, uTint: { value: tint }, uOn: { value: 0 }, uFlash: { value: 0 }, uStand: { value: at }, uTable: { value: new THREE.Vector2(view.W, view.L) }, uArt: { value: view.dyn.playfield.map } };
    const tubes = new THREE.Mesh(mergeGeometries([tube, ...ends]), new THREE.ShaderMaterial({ uniforms: glow, ...GLOW }));
    float.add(tubes);
    const frame = new THREE.Group();
    frame.matrixAutoUpdate = false;
    frame.matrix.copy(at);
    frame.add(float);
    const pool = part(new THREE.PlaneGeometry(2 * a + 7, 9).rotateX(-Math.PI / 2).translate(0, 0.105, 0), 2);
    for (let i = 0; i < 4; i++) pool.attributes.uv.setXY(i, pool.attributes.position.getX(i) / (a + 3.5), pool.attributes.position.getZ(i) / 4.5);
    frame.add(new THREE.Mesh(pool, tubes.material));

    // the film
    const s = new THREE.Shape();
    s.moveTo(-a, 0.03);
    s.lineTo(a, 0.03);
    for (const [x, y] of inner) s.lineTo(x, y);
    s.closePath();
    const own = jewel.look.u;
    const u = { ...matter.shared, uHit: { value: new THREE.Vector4(0, 1.4, 9, 0) }, uColor: own.uColor, uColor2: own.uColor2, uOpen: { value: 0.6 }, uTint: { value: tint }, uMid: { value: new THREE.Vector2(0, 0.42 * (mid + high)) }, uHalf: { value: new THREE.Vector2(a, 0.6 * (mid + high)) }, uOn: glow.uOn, uSize1: { value: size === 1 ? 1.12 : size } };
    const bends = !plain(view);
    const shape = new THREE.ShapeGeometry(s, 8);
    let film;
    if (bends) {
      film = matter.lens(shape, { uniforms: u, ...FILM(L, true) }, Math.hypot(a, mid + high));
      matter.keep(shape);
      film.matrix.copy(at);
    } else {
      film = new THREE.Mesh(shape, new THREE.ShaderMaterial({ uniforms: u, ...FILM(L, false) }));
      frame.add(film);
    }
    root.add(frame);

    // the rail in the wood that catches the light
    const steel = view.stock('rail', 'chrome');
    const rail = new THREE.Matrix4().copy(at);
    view.still(plate(outline([[-a, -0.2], [a, -0.2], [a, 0.2], [-a, 0.2]], 0.15), 0.045, { round: 0.015, steps: 1 }), steel, rail);
    for (const e of [-1, 1]) view.fasten('screw', new THREE.Vector3(e * (a - 0.35), 0.045, 0).applyMatrix4(at), 0.13);
    return { float, jewel, film, glow, u, at, top, size, on: it.on ? 1 : 0, kick: 0, v: 0, near: new Map() }; // near: ball → how far in front of the film it is
  },

  update(view, it, n, dt, t) {
    const { matter, physics, ballMeshes } = view;
    n.on += ((it.on ? 1 : 0) - n.on) * Math.min(1, dt * 5);
    n.glow.uOn.value = n.on < 0.01 ? 0 : n.on;
    n.film.visible = n.on > 0.01;
    // something has gone through: whatever its side of the film was a moment ago, it is on the other one now
    const hit = n.u.uHit.value;
    hit.z += dt * physics.pace;
    hit.w = Math.max(0, 1 - hit.z / 0.6) ** 2;
    n.glow.uFlash.value = hit.w;
    for (const [id, m] of ballMeshes) {
      const [x, z] = [m.position.x - n.at.elements[12], m.position.z - n.at.elements[14]];
      const far = -x * it.tx + z * it.ty; // in front of it
      const side = x * it.ty + z * it.tx;
      const was = n.near.get(id);
      if (was !== undefined && was * far < 0 && Math.abs(side) < it.cfg.w / 2 && Math.abs(far) < 6 && n.on > 0.5) {
        hit.set(side, m.position.y, 0, 1);
        n.v += Math.sign(was) * 5; // it is pushed along a little
      }
      n.near.set(id, far);
    }
    if (n.near.size > ballMeshes.size) for (const id of n.near.keys()) if (!ballMeshes.has(id)) n.near.delete(id);
    // it floats: it breathes up and down, and swings back when something has pushed it
    n.v += (-90 * n.kick - 5 * n.v) * Math.min(dt, 0.03);
    n.kick += n.v * Math.min(dt, 0.03);
    n.float.position.set(0, -0.35 * (1 - n.on) + 0.09 * n.on * Math.sin(t * 1.4 + n.top), -n.kick * 0.25);
    n.float.rotation.set(-n.kick * 0.05, 0, 0.008 * Math.sin(t * 0.9));
    // small, and then as it will be
    const c = (t * 0.4) % 1;
    const k = ease(Math.min(1, Math.max(0, c < 0.5 ? (c - 0.15) / 0.12 : 1 - (c - 0.8) / 0.12)));
    const r = 0.62 * (1 + (n.size - 1) * k);
    const { mesh } = n.jewel;
    mesh.position.set(0, n.top, 0);
    mesh.scale.setScalar(r / view.layout.ballRadius);
    mesh.rotation.set(0.4, t * 0.8, 0);
    n.jewel.aim(matter.pixels(_v.copy(mesh.position).applyMatrix4(n.at), r));
  },
};
