// Ink: the stone it comes from, the seals it is drawn around, and what the ball draws.
// The ink stone is a slab of dark slate let into the playfield: a rim, a grinding bed that slopes down to the well at its upper
// end, and the ink standing in it, black and wet. A ball dips into it with a ripple; switched off, the well is nearly dry.
// A seal is a square block of vermilion stone, its mark cut into it. (The marks are pictures, not writing.)
// A stroke is a ribbon exactly where the ball went: as wide as the ball was slow, black while it is wet and grey when it has
// dried, streaky where the brush ran dry, ragged at its end. A ring that closes flashes, and leaves a wash of colour where it was.
// A ball with ink on it is black and wet; it shows through as the ink is used up.
//   colors   ['#27335c', '#c9a24a']: the wash a ring leaves, and the light it closes with. On any stone of the table
//   color    of a seal, default '#d8402b'      z   cm that a seal stands higher, on the hub of a turntable for example
import * as THREE from 'three';
import { LONG, inkOf } from '../../core/elements/inks.js';
import { outline, plate, solid } from '../detail.js';
import { mesh, printed } from './bowls.js';

const TAU = Math.PI * 2;
const RIM = 0.45; // cm: how wide the rim of a stone is, and
const PROUD = 0.05; // how far it stands out of the wood
const DEEP = 0.62; // the well
const FULL = -0.07; // where the ink stands
const LIFT = 0.045; // cm over the wood: a stroke. A turntable (0.03) is under it
const FILM = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, transparent: true, depthWrite: false };
const _v = new THREE.Vector3();

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const STROKE = {
  vertexShader: `
    attribute vec4 look; // cm along the stroke, which side of it, when it was drawn, how dry the brush was
    attribute float wide;
    varying vec4 vLook; varying float vWide;
    void main() { vLook = look; vWide = wide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 ink, tint; uniform float now, len, fade, flash, seed, full;
    varying vec4 vLook; varying float vWide;
    ${NOISE}
    void main() {
      float d = vLook.x, side = vLook.y, age = now - vLook.z;
      float dry = max(vLook.w, 0.3 * (1.0 - vWide / full)); // a brush that flies over the paper hardly wets it
      float half_ = max(0.5 * vWide, 0.05);
      // the hairs of the brush run along the stroke
      float hair = noise(vec2(side * half_ * 11.0 + seed, d * 0.16));
      float grit = noise(vec2(side * half_ * 30.0 + seed, d * 1.1));
      float rag = noise(vec2(d * 1.7 + seed, side > 0.0 ? 3.0 : 9.0)); // the paper drinks at its edge, here more, there less
      float edge = 1.0 - smoothstep(0.78 - 0.2 * dry, 0.96, abs(side) + 0.3 * (hair - 0.5) + 0.16 * (grit - 0.5) + 0.2 * (rag - 0.5));
      // its ends are round: where the brush was set down and where it was lifted
      float e = min(d, len - d) / half_;
      float cap = e < 1.0 ? 1.0 - smoothstep(0.7, 1.0, length(vec2(side, 1.0 - e))) : 1.0;
      // a dry brush leaves streaks, and in the end only a few hairs write
      float body = smoothstep(dry * 1.15 - 0.2, dry * 1.15 + 0.1, mix(hair, grit, 0.35));
      float wet = exp(-max(age, 0.0) * 0.5);
      vec3 c = mix(ink * 1.9 + vec3(0.02, 0.019, 0.017), ink * (0.55 + 0.45 * hair), wet);
      float sheen = wet * smoothstep(0.55, 0.0, abs(side + 0.25)) * 0.05; // wet ink takes a little of the room's light
      c = mix(c + sheen, tint, flash * (0.55 + 0.45 * hair));
      float a = edge * cap * body * mix(0.9, 0.99, wet) * fade;
      if (a < 0.004) discard;
      gl_FragColor = vec4(c, a);
    }`,
};
const WASH = {
  vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform vec3 color, light; uniform float k, flash;
    varying vec2 at;
    ${NOISE}
    void main() {
      float paper = 0.6 * noise(at * 0.55) + 0.4 * noise(at * 2.3 + 7.0); // the wash pools in the paper
      gl_FragColor = vec4(mix(color, light, flash), (k * (0.55 + 0.6 * paper) + 0.6 * flash));
    }`,
};
const MARK = { // light on a seal: when it is ringed it glows, when it is switched off it is pale
  vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform vec3 light, pale; uniform float flash, off;
    varying vec2 at;
    void main() {
      float d = max(abs(at.x), abs(at.y));
      float glow = flash * (0.35 + 0.65 * smoothstep(1.0, 0.55, d)) * smoothstep(1.0, 0.9, d);
      float veil = off * smoothstep(1.0, 0.92, d);
      gl_FragColor = vec4(mix(pale, light, glow / max(glow + veil, 0.001)), max(glow, 0.72 * veil));
    }`,
};

/** What is cut into a seal, in a square from -1 to 1, y down. line(points...) and dot(x, y, r) draw with a round chisel. */
const MARKS = {
  moon: ({ c }) => { c.beginPath(); c.arc(-0.05, 0, 0.62, 0.9, TAU - 0.9); c.arc(0.42, 0, 0.5, TAU - 1.25, 1.25, true); c.closePath(); c.fill(); },
  carp: ({ c, line, dot }) => {
    c.beginPath(); c.moveTo(-0.72, 0.02); c.quadraticCurveTo(-0.2, -0.52, 0.3, -0.02); c.quadraticCurveTo(-0.2, 0.5, -0.72, 0.02); c.fill();
    line([0.26, -0.02], [0.7, -0.4]); line([0.26, -0.02], [0.7, 0.36]); line([-0.16, -0.3], [0.04, -0.58]);
    c.globalCompositeOperation = 'destination-out'; dot(-0.44, -0.05, 0.075); c.globalCompositeOperation = 'source-over';
  },
  peak: ({ line }) => { line([-0.72, 0.5], [-0.16, -0.58], [0.16, 0.02]); line([0.02, 0.5], [0.42, -0.2], [0.74, 0.5]); line([-0.7, 0.68], [0.72, 0.68]); },
  crane: ({ line, dot }) => { line([-0.74, -0.12], [-0.3, -0.46], [0.02, 0.06]); line([0.02, 0.06], [0.36, -0.5], [0.74, -0.2]); line([0.02, 0.06], [0.1, 0.62]); dot(-0.12, 0.34, 0.1); },
  pine: ({ line }) => { line([0, -0.7], [0, 0.72]); for (const [y, w] of [[-0.34, 0.34], [0.04, 0.52], [0.42, 0.7]]) line([-w, y + 0.16], [0, y - 0.14], [w, y + 0.16]); },
  wave: ({ c }) => { for (const y of [-0.42, 0.02, 0.46]) { c.beginPath(); c.moveTo(-0.72, y + 0.14); c.bezierCurveTo(-0.4, y - 0.36, -0.2, y - 0.3, 0, y + 0.02); c.bezierCurveTo(0.2, y + 0.3, 0.44, y + 0.3, 0.72, y - 0.14); c.stroke(); } },
  reed: ({ line, dot }) => { line([-0.4, 0.72], [-0.3, -0.1], [-0.52, -0.62]); line([0.02, 0.72], [0.06, -0.3], [0.3, -0.7]); line([0.44, 0.72], [0.46, 0.1], [0.72, -0.26]); dot(-0.56, -0.66, 0.1); dot(0.34, -0.72, 0.1); },
  cloud: ({ c }) => { c.beginPath(); c.arc(-0.3, 0.1, 0.36, 0.6, TAU - 0.5); c.stroke(); c.beginPath(); c.arc(0.28, -0.08, 0.42, Math.PI + 0.3, TAU + 1.9); c.stroke(); c.beginPath(); c.moveTo(-0.72, 0.6); c.lineTo(0.72, 0.6); c.stroke(); },
};
/** Draw a seal's face, 2 × 2 cm around the middle. `ground`, `cut`: its two colours. */
function carve(c, mark, ground, cut) {
  c.fillStyle = ground;
  c.fillRect(-1, -1, 2, 2);
  c.fillStyle = c.strokeStyle = cut;
  c.lineWidth = 0.09;
  c.strokeRect(-0.86, -0.86, 1.72, 1.72);
  c.lineCap = c.lineJoin = 'round';
  c.save();
  c.scale(0.86, 0.86);
  c.lineWidth = 0.2;
  (MARKS[mark] || MARKS.moon)({ c, line: (...pts) => { c.beginPath(); for (const [x, y] of pts) c.lineTo(x, y); c.stroke(); }, dot: (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } });
  c.restore();
}

/** The bed of a stone, w × d cm around 0, 0: it slopes from the player's end down into the well. */
function bed(w, d) {
  const us = [0, 0.03, 0.1, 0.25, 0.5, 0.75, 0.9, 0.97, 1];
  const ts = [0, 0.02, 0.06, 0.14, 0.24, 0.34, 0.44, 0.52, 0.58, 0.64, 0.72, 0.82, 0.9, 0.95, 0.985, 1];
  const ease = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const high = (u, t) => {
    const wall = Math.min(ease(0, 0.06, u), ease(1, 0.94, u), ease(0, 0.04, t), ease(1, 0.96, t)); // at its edge it comes up to the rim
    const floor = -0.02 - 0.04 * ease(0, 0.5, t) - (DEEP - 0.08) * ease(0.5, 0.7, t) - 0.02 * (1 - (2 * u - 1) * (2 * u - 1));
    return floor * wall;
  };
  const [pos, uv, idx] = [[], [], []];
  for (const t of ts) for (const u of us) { pos.push((u - 0.5) * w, high(u, t), (0.5 - t) * d); uv.push((u * w) / 6, (t * d) / 6); }
  const n = us.length;
  for (let j = 0; j < ts.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = solid(pos, null, uv, idx);
  g.computeVertexNormals();
  return g;
}

/** One stroke's ribbon, for `most` points. */
function ribbon(most, colors, full) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['look', 4], ['wide', 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(most * 2 * size), size).setUsage(THREE.DynamicDrawUsage));
  const idx = new (most * 2 > 65535 ? Uint32Array : Uint16Array)((most - 1) * 6);
  for (let i = 0; i < most - 1; i++) idx.set([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2], 6 * i);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setDrawRange(0, 0);
  const uniforms = { ink: { value: new THREE.Color('#15130f') }, tint: { value: colors[1] }, now: { value: 0 }, len: { value: 1 }, fade: { value: 1 }, flash: { value: 0 }, seed: { value: 0 }, full: { value: full } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, ...STROKE, ...FILM, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  m.renderOrder = 2;
  return { mesh: m, u: uniforms, most, stroke: null, rev: -1, n: 0, far: new Float32Array(most + 1), nx: 1, nz: 0 };
}
/** Write points `from` onwards of a stroke into its ribbon; `head`: where the ball is now, one point more. */
function lay(view, slot, s, from, head) {
  const g = slot.mesh.geometry;
  const [pos, look, wide] = [g.attributes.position, g.attributes.look, g.attributes.wide];
  const n = s.x.length;
  const all = head ? n + 1 : n;
  const X = (i) => (i < n ? s.x[i] : head.x);
  const Y = (i) => (i < n ? s.y[i] : head.y);
  for (let i = Math.max(0, from); i < all; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(all - 1, i + 1)];
    const [tx, tz] = [X(b) - X(a), -(Y(b) - Y(a))];
    const l = Math.hypot(tx, tz);
    if (l > 0.01) [slot.nx, slot.nz] = [-tz / l, tx / l];
    const k = Math.min(i, n - 1);
    if (i) slot.far[i] = slot.far[i - 1] + Math.hypot(X(i) - X(i - 1), Y(i) - Y(i - 1));
    else slot.far[0] = 0;
    const w = s.w[k];
    for (const q of [0, 1]) {
      const side = q ? 1 : -1;
      pos.setXYZ(2 * i + q, X(i) - view.W / 2 + side * 0.5 * w * slot.nx, LIFT, view.L / 2 - Y(i) + side * 0.5 * w * slot.nz);
      look.setXYZW(2 * i + q, slot.far[i], side, i < n ? s.t[k] : 1e9, s.d[k]);
      wide.setX(2 * i + q, w);
    }
  }
  pos.needsUpdate = look.needsUpdate = wide.needsUpdate = true;
  g.setDrawRange(0, Math.max(0, all - 1) * 6);
  slot.u.len.value = Math.max(0.01, slot.far[all - 1]);
  slot.n = n;
}

const WASHED = 124; // corners a wash can have
function wash(colors) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WASHED * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(WASHED * 3), 1));
  g.setDrawRange(0, 0);
  const uniforms = { color: { value: colors[0].clone() }, light: { value: colors[1] }, k: { value: 0 }, flash: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, ...WASH, ...FILM, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  m.renderOrder = 1;
  return { mesh: m, u: uniforms, ring: null };
}
function fill(view, slot, r) {
  const g = slot.mesh.geometry;
  const pos = g.attributes.position;
  const pts = [];
  for (let i = 0; i < r.pts.length && pts.length < WASHED; i += 2) pts.push(new THREE.Vector2(r.pts[i], r.pts[i + 1]));
  const faces = THREE.ShapeUtils.triangulateShape(pts, []);
  pts.forEach((p, i) => pos.setXYZ(i, p.x - view.W / 2, LIFT - 0.008, view.L / 2 - p.y));
  const idx = g.index;
  faces.forEach((f, i) => idx.setXYZ(3 * i, f[0], f[1], f[2]));
  pos.needsUpdate = idx.needsUpdate = true;
  g.setDrawRange(0, faces.length * 3);
  slot.ring = r;
}

/** The ink on a ball: a black, wet skin that goes as the ink is used up. */
function skin() {
  const uInk = { value: 1 };
  const m = new THREE.MeshPhysicalMaterial({ color: '#07070a', roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.customProgramCacheKey = () => 'ink on a ball';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uInk = uInk;
    sh.vertexShader = `varying vec3 vOwn;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    sh.fragmentShader = `uniform float uInk; varying vec3 vOwn;\n${sh.fragmentShader}`.replace('void main() {', `void main() {
      vec3 q = vOwn * 4.2;
      float blot = 0.5 + 0.25 * (sin(q.x + 1.3) * sin(q.y * 0.9 + 0.4) + sin(q.z * 1.1 + 2.1) * sin(q.x * 0.7 + q.y * 0.8)) + 0.08 * sin(q.x * 3.1) * sin(q.y * 2.9) * sin(q.z * 3.3);
      if (blot > uInk * 1.12) discard;`);
  };
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
  shell.visible = false;
  return { shell, uInk, k: 0, ball: null };
}

/** Everything that is drawn for the table as a whole: the strokes, the washes and the inked balls. */
function paper(view, it, root) {
  const colors = [new THREE.Color(it.def.colors?.[0] || '#27335c'), new THREE.Color(it.def.colors?.[1] || '#c9a24a')];
  const group = new THREE.Group();
  root.add(group);
  const ribbons = [ribbon(256, colors, it.cfg.wide)];
  ribbons[0].mesh.position.y = -9; // so that the first stroke does not wait for its shader
  group.add(ribbons[0].mesh);
  const washes = Array.from({ length: 6 }, () => wash(colors));
  const skins = Array.from({ length: 2 }, skin);
  group.add(...washes.map((w) => w.mesh), ...skins.map((s) => s.shell));
  for (const s of skins) { s.shell.position.y = -9; s.shell.scale.setScalar(0.01); s.shell.visible = true; s.shell.onAfterRender = () => { s.shell.visible = false; delete s.shell.onAfterRender; }; }
  return { group, colors, ribbons, washes, skins, seen: inkOf(view.physics)?.made ?? 0 };
}
function draw(view, it, n, dt) {
  const S = inkOf(view.physics);
  const P = n.paper;
  const now = view.physics.time;
  const keep = it.cfg.keep;
  // every stroke has its ribbon
  for (const slot of P.ribbons) if (slot.stroke && !S.strokes.includes(slot.stroke)) { slot.stroke = null; slot.mesh.geometry.setDrawRange(0, 0); slot.mesh.visible = false; }
  for (const s of S.strokes) {
    let slot = P.ribbons.find((o) => o.stroke === s);
    const need = s.x.length + 2;
    if (slot && slot.most < need) { slot.stroke = null; slot.mesh.visible = false; slot = null; }
    if (!slot) {
      slot = P.ribbons.filter((o) => !o.stroke && o.most >= need).sort((a, b) => a.most - b.most)[0];
      if (!slot) { slot = ribbon(Math.max(256, 2 ** Math.ceil(Math.log2(need * 1.5))), P.colors, it.cfg.wide); P.ribbons.push(slot); P.group.add(slot.mesh); }
      Object.assign(slot, { stroke: s, rev: -1, n: 0 });
      slot.mesh.position.y = 0;
      slot.u.seed.value = (s.n * 7.31) % 50;
    }
    const live = s.endT < 0;
    const ball = live && !view.replay ? view.shown.find((b) => b.id === s.ball?.id) : null;
    if (slot.rev !== s.rev) { lay(view, slot, s, 0, ball); slot.rev = s.rev; } else if (slot.n !== s.x.length || ball || slot.live !== live) lay(view, slot, s, Math.max(0, Math.min(slot.n, s.x.length) - 2), ball);
    slot.live = live;
    slot.mesh.visible = true;
    slot.u.now.value = now;
    const life = s.ring ? 1.5 * keep : keep;
    slot.u.fade.value = live ? 1 : Math.max(0, Math.min(1, (life - (now - s.endT)) / 3));
    slot.u.flash.value = s.ring && s.held ? Math.exp(-Math.max(0, now - s.endT) * 3.2) : 0;
  }
  // a ring that closes: light runs round it, and a wash stays
  for (const r of S.rings) {
    if (r.n <= P.seen) continue;
    P.seen = r.n;
    const slot = P.washes.find((o) => !o.ring) || P.washes.reduce((a, b) => (a.ring.t < b.ring.t ? a : b));
    fill(view, slot, r);
    slot.u.color.value.copy(r.held ? P.colors[0] : _c.set('#6f6a5e'));
    if (r.held) {
      const size = Math.sqrt(r.area / Math.PI);
      view.fx.ring(r.x, r.y, { color: P.colors[1], radius: size * 1.5, dur: 0.55, width: 0.12 });
      if (r.held > 1) view.fx.ring(r.x, r.y, { color: '#ffffff', radius: size * 2.2, dur: 0.8, width: 0.08 });
    }
  }
  if (S.made < P.seen) P.seen = S.made;
  for (const slot of P.washes) {
    const r = slot.ring;
    if (!r) continue;
    const age = now - r.t;
    const life = r.held ? 0.9 * keep : 0.35 * keep;
    if (age > life || age < 0 || !S.rings.includes(r)) { slot.ring = null; slot.mesh.geometry.setDrawRange(0, 0); continue; }
    slot.u.k.value = (r.held ? 0.3 : 0.12) * Math.min(1, age * 6) * Math.min(1, (life - age) / 2.5);
    slot.u.flash.value = r.held ? Math.exp(-Math.max(0, age) * 5) * (view.calm ? 0.4 : 1) : 0;
  }
  // balls with ink on them
  for (const s of P.skins) {
    const m = s.ball && S.brushes.get(s.ball);
    const mesh = m && !view.replay && view.ballMeshes.get(s.ball.id);
    const want = mesh && m.ink > 0 ? Math.min(1, 0.25 + m.ink / (0.45 * m.of)) : 0;
    s.k += Math.max(-3 * dt, Math.min(6 * dt, want - s.k));
    if (!mesh || s.k <= 0.01) { s.ball = null; s.k = 0; s.shell.visible = false; continue; }
    s.uInk.value = s.k;
    s.shell.visible = mesh.visible;
    s.shell.position.copy(mesh.position);
    s.shell.quaternion.copy(mesh.quaternion);
    s.shell.scale.setScalar(m.ball.r * 1.012);
  }
  for (const [ball, m] of S.brushes) {
    if (!(m.ink > 0) || P.skins.some((s) => s.ball === ball)) continue;
    let s = P.skins.find((o) => !o.ball);
    if (!s) { s = skin(); P.skins.push(s); P.group.add(s.shell); }
    s.ball = ball;
    s.k = 0;
  }
}
const _c = new THREE.Color();

export default {
  build(view, it, root) {
    const first = it === view.physics.el.inks[0];
    const node = { paper: first ? paper(view, it, root) : null };
    const { x, y } = it;
    if (it.seal) {
      const r = it.r;
      const z = it.def.z ?? 0;
      const ground = it.def.color || '#d8402b';
      const face = printed(view, { roughness: 0.5 }, `seal:${it.mark}:${ground}`, { w: 2, deep: 0.05, soft: 0.02, level: 1, hollow: 0.5, worn: 0.3, finish: 'cast', px: 96 }, (c) => carve(c, it.mark, ground, '#f1e6cf'), (c) => carve(c, it.mark, '#fff', '#000'));
      // the block: its sides are plain, the mark is on top
      const side = view.mat({ color: ground, roughness: 0.55 }, {}, 'cast');
      view.still(plate(outline([[-r, -r], [r, -r], [r, r], [-r, r]], 0.14), 0.045, { round: 0.02, steps: 1, seg: 3 }), side, view.P(x, y, z - 0.005));
      const top = mesh(new THREE.PlaneGeometry(2 * r - 0.1, 2 * r - 0.1).rotateX(-Math.PI / 2), face, false);
      top.position.copy(view.P(x, y, z + 0.043));
      const u = { light: { value: new THREE.Color('#ffd9a0') }, pale: { value: new THREE.Color(view.skin.palette?.playfield || '#efe6d2') }, flash: { value: 0 }, off: { value: 0 } };
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2 * r + 0.5, 2 * r + 0.5).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, ...MARK, transparent: true, depthWrite: false }));
      glow.position.copy(view.P(x, y, z + 0.05));
      glow.renderOrder = 3;
      root.add(top, glow);
      return { ...node, u, glow, hit: it.hitT };
    }
    // the stone
    const [r, half] = [it.r, LONG * it.r];
    const at = view.P(x, y);
    const slate = view.mat({ color: it.def.color || '#2a2b30', roughness: 0.72 }, {}, 'cast');
    const frame = outline([[-r, -half], [r, -half], [r, half], [-r, half]], 0.5);
    frame.holes.push(outline([[-r + RIM, -half + RIM], [r - RIM, -half + RIM], [r - RIM, half - RIM], [-r + RIM, half - RIM]], 0.12));
    view.still(plate(frame, PROUD + 0.02, { round: 0.03, steps: 2, seg: 6 }), slate, view.P(x, y, -0.02));
    view.still(bed(2 * (r - RIM) + 0.06, 2 * (half - RIM) + 0.06), slate, at, null, false);
    // gold leaf: a line across the rim at the well, and a dot in each lower corner
    const gold = view.mat({ color: '#c9a24a', roughness: 0.3, metalness: 1 });
    view.still(plate(outline([[-0.5 * r, -0.05], [0.5 * r, -0.05], [0.5 * r, 0.05], [-0.5 * r, 0.05]], 0.04), 0.012, { round: 0, steps: 1 }), gold, view.P(x, y + half - RIM / 2, PROUD));
    for (const k of [-1, 1]) view.still(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 12).translate(0, 0.006, 0), gold, view.P(x + k * (r - RIM / 2), y - half + RIM / 2, PROUD));
    // the ink in it
    const wet = new THREE.MeshPhysicalMaterial({ color: '#040406', roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2 * (r - RIM), 2 * (half - RIM)).rotateX(-Math.PI / 2), wet);
    pool.position.set(at.x, it.on ? FULL : -DEEP + 0.1, at.z);
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8f97a8', transparent: true, opacity: 0, depthWrite: false }));
    ripple.position.set(at.x, 0, at.z);
    ripple.visible = false;
    root.add(pool, ripple);
    return { ...node, pool, ripple, dip: it.dipT, at: { x: it.x, y: it.y + 0.45 * half } };
  },
  update(view, it, n, dt) {
    const now = view.physics.time;
    if (n.paper) draw(view, it, n, dt);
    if (it.seal) {
      const since = now - it.hitT;
      n.u.flash.value = since >= 0 && since < 1.6 ? Math.exp(-since * 2.6) * (view.calm ? 0.5 : 1) : 0;
      n.u.off.value += ((it.on ? 0 : 1) - n.u.off.value) * Math.min(1, dt * 5);
      n.glow.visible = n.u.flash.value > 0.01 || n.u.off.value > 0.01;
      if (it.hitT > n.hit) { // pressed: the paper takes its print
        view.fx.ring(it.x, it.y, { color: '#ff8a5c', radius: 3.2 * it.r, dur: 0.45, width: 0.14 });
        view.fx.burst(it.x, it.y, { count: 10, color: '#ffc08a', speed: 26, up: 34, life: 0.5, size: 0.22, z: 0.4, gravity: 0.5 });
      }
      n.hit = it.hitT;
      return;
    }
    // the stone: the ink stands in it, or has nearly gone; a ball that dips leaves a ripple
    const level = it.on ? FULL : -DEEP + 0.1;
    n.pool.position.y += (level - n.pool.position.y) * Math.min(1, dt * 1.5);
    if (it.dipT > n.dip) {
      const b = view.shown.find((o) => Math.abs(o.x - it.x) < it.r + 1 && Math.abs(o.y - it.y) < LONG * it.r + 1);
      n.at = b ? { x: b.x, y: b.y } : { x: it.x, y: it.y };
    }
    n.dip = it.dipT;
    const since = now - it.dipT;
    n.ripple.visible = since >= 0 && since < 0.7 && it.on;
    if (n.ripple.visible) {
      const k = since / 0.7;
      _v.copy(view.P(n.at.x, n.at.y, n.pool.position.y + 0.012));
      n.ripple.position.copy(_v);
      n.ripple.scale.setScalar(0.3 + 1.5 * k * it.r * 0.5);
      n.ripple.material.opacity = 0.5 * (1 - k) * (1 - k);
    }
  },
};
