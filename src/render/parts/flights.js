// Flights: the way through the air of a ball on a ramp with "float": true. No rail holds it there. Hoops of three jaws hang
// around its path, and two threads of light run through them. Empty, the way only glimmers, with a slow pulse in its direction.
// In front of a ball it wakes up: the jaws open, let the ball through and shut behind it, and the light fades. Around the ball
// itself two thin rings turn. Where the way leads through the glass, the glass ripples like water, and if it leads out of the
// picture, the camera draws back in time to show all of it, and is back before the ball lands. The views that go along with a
// ball fly behind it, through the hoops, and see it come down from the player's side.
//
//   { "id": "comet", "float": true, "speed": 130, "path": [[x, y, height], ...], "entry": {...}, "exit": {...},
//     "color": "#7df9ff"     its light, else the accent colour of the skin
//     "guide": "both"        what shows the way: hoops, threads, both, or none (when a contraption carries the ball)
//     "hoops": 20 }          how many, else one every 7 cm, 36 at most
//
// Give the path room: 2.8 cm around the ball. tools/machines/wonders.mjs has ready ones, around the backbox and the cabinet.
import * as THREE from 'three';
import { Frames, assemble } from '../elements/contraptions.js';
import { kept } from '../kept.js';

const TAU = Math.PI * 2;
const { clamp, lerp, smoothstep: ease } = THREE.MathUtils;
const INNER = 2.12; // cm from the ball's middle to a jaw
const OUTER = 2.72;
const ACROSS = 1.92; // to a thread
const GAP = 7; // from hoop to hoop
const MOST = 36;
const STEP = 0.9; // cm between two points of a thread
const WAKE = 26; // cm in front of the ball that the way wakes up
const RIDERS = 4; // balls that the light can follow at once
const RUN = 24; // cm/s: the pulse of an empty way
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Color();
const OUT = {};

const arc = (r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n); return [r * Math.cos(a), r * Math.sin(a)]; });
/** A jaw: a piece of a hoop, cut from thick sheet, with a boss on its back. */
const jaw = (fine) => [...arc(OUTER, -0.86, -0.3, 3), ...arc(OUTER + 0.3, -0.2, 0.2, 2), ...arc(OUTER, 0.3, 0.86, 3), ...arc(INNER, 0.94, -0.94, fine ? 11 : 7)];
/** The lamp on its inner side. */
const lamp = (fine) => [...arc(INNER + 0.1, -0.8, 0.8, fine ? 5 : 4), ...arc(INNER - 0.07, 0.8, -0.8, fine ? 10 : 5)];
/** Every so many cm along a ride: where the ball's middle is, which way it goes (y), what is right of it (x). It never rolls over. */
function frames(view, rd) {
  const r = view.layout.ballRadius;
  const n = Math.ceil(rd.path.length / STEP);
  const side = new THREE.Vector3(1, 0, 0);
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (i / n) * rd.path.length;
    const { x, y, z, tx, ty, tz } = rd.path.at(s, OUT);
    const way = new THREE.Vector3(tx, tz, -ty).normalize();
    const level = _v.set(-way.z, 0, way.x); // as level as the way allows
    if (level.length() > 0.3) side.lerp(level.normalize().multiplyScalar(level.dot(side) < 0 && i ? -1 : 1), i ? 0.2 : 1);
    side.addScaledVector(way, -side.dot(way)).normalize();
    return { s, x, y, at: view.P(x, y, z + r), high: z + r, way, side: side.clone(), up: new THREE.Vector3().crossVectors(side, way) };
  });
}

// ---- the threads --------------------------------------------------------------------------------------------------------------
const THREAD = {
  vertexShader: `
    attribute vec3 aWay; attribute vec4 aOn; // how far along, which ride, which edge, how near to its ends
    uniform vec4 uBall[${RIDERS}]; uniform float uT; uniform float uPixel;
    varying vec2 vOn; varying float vAcross; varying float vEnd;
    void main() {
      vOn = aOn.xy; vAcross = aOn.z; vEnd = aOn.w;
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vec3 way = normalize(mat3(modelViewMatrix) * aWay);
      float pluck = 0.0;
      for (int i = 0; i < ${RIDERS}; i++) if (abs(uBall[i].y - aOn.y) < 0.5) { float d = (aOn.x - uBall[i].x) / 9.0; pluck += uBall[i].z * exp(-d * d); }
      vec3 side = normalize(cross(way, p.xyz));
      p.xyz += side * (aOn.z * max(0.3, -p.z * uPixel * 1.6) + 0.07 * pluck * sin(aOn.x * 0.8 - uT * 34.0));
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform vec4 uBall[${RIDERS}]; uniform float uT; uniform vec3 uColors[${RIDERS}];
    varying vec2 vOn; varying float vAcross; varying float vEnd;
    void main() {
      float run = fract((vOn.x - uT * ${RUN.toFixed(1)}) / 58.0);
      float level = 0.1 + 0.5 * smoothstep(0.9, 0.99, run) * smoothstep(1.0, 0.995, run);
      for (int i = 0; i < ${RIDERS}; i++) if (abs(uBall[i].y - vOn.y) < 0.5) {
        float d = vOn.x - uBall[i].x;
        level += uBall[i].z * (d > 0.0 ? 1.5 * exp(-d / 9.0) : 1.5 * exp(d / 26.0));
      }
      int k = int(clamp(vOn.y + 0.5, 0.0, ${RIDERS - 1}.0));
      vec3 color = uColors[0];
      for (int i = 1; i < ${RIDERS}; i++) if (i == k) color = uColors[i];
      float a = abs(vAcross);
      float light = smoothstep(0.42, 0.2, a) * 1.5 + pow(1.0 - a, 3.0) * 0.4;
      gl_FragColor = vec4(mix(color, vec3(1.0), 0.35 * smoothstep(0.8, 1.6, level) * smoothstep(0.5, 0.0, a)) * light * level * vEnd, 1.0);
    }`,
};
function threads(view, flights) {
  const [pos, way, on, idx] = [[], [], [], []];
  flights.forEach((f, k) => {
    if (!f.threads) return;
    for (const lean of [-0.62, Math.PI + 0.62]) {
      const [c, s] = [Math.cos(lean) * ACROSS, Math.sin(lean) * ACROSS];
      f.line.forEach((p, i) => {
        const at = _v.copy(p.at).addScaledVector(p.side, c).addScaledVector(p.up, s);
        const end = ease(p.s, 0.5, 7) * ease(f.long - p.s, 0.5, 7);
        for (const edge of [-1, 1]) { pos.push(at.x, at.y, at.z); way.push(p.way.x, p.way.y, p.way.z); on.push(p.s, k, edge, end); }
        if (i) { const b = pos.length / 3 - 4; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
      });
    }
  });
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', pos, 3], ['aWay', way, 3], ['aOn', on, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(idx);
  const uniforms = { uT: { value: 0 }, uPixel: { value: 0.001 }, uBall: { value: Array.from({ length: RIDERS }, () => new THREE.Vector4(0, -9, 0, 0)) }, uColors: { value: Array.from({ length: RIDERS }, (_, i) => (flights[i] || flights[0]).color) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...THREAD, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}

// ---- the glass that ripples ------------------------------------------------------------------------------------------------------
const WIDE = 12; // cm that the rings get
/** Where a flight goes through the glass over the playfield. */
function crossings(view, f) {
  const glass = view.physics.cfg.glass;
  return f.line.flatMap((p, i) => {
    const q = f.line[i + 1];
    if (!q || (p.high - glass) * (q.high - glass) > 0) return [];
    const t = (glass - p.high) / (q.high - p.high || 1);
    const [x, y] = [lerp(p.x, q.x, t), lerp(p.y, q.y, t)];
    return x > 0 && x < view.W && y > 0 && y < view.L ? [{ f, s: lerp(p.s, q.s, t), x, y, glass, slant: p.way }] : [];
  });
}
function water(view, c) {
  const key = view.skin.lighting.key;
  const uniforms = {
    uAge: { value: 99 }, uRim: { value: 0 }, uPower: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(...key.pos).normalize() }, uKey: { value: new THREE.Color(key.color) }, uColor: { value: c.f.color },
    uPane: { value: new THREE.Vector4(-c.x - 1, view.W - c.x + 1, c.y - view.L - 1, c.y + 1) }, // from here to the left, right, upper and lower end of the glass
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * WIDE, 2 * WIDE).rotateX(-TAU / 4), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uAge; uniform float uRim; uniform float uPower; uniform vec3 uEye; uniform vec3 uSun; uniform vec3 uKey; uniform vec3 uColor; uniform vec4 uPane;
      varying vec3 vP;
      float wave(float r) { // how high the glass stands r cm from the middle: a train of rings that runs outwards and dies away
        float at = (r - uAge * 11.0) / (1.6 + uAge * 3.2);
        return sin(r * 2.5 - uAge * 34.0) * exp(-at * at) * exp(-uAge * 1.5) / (1.0 + r * 0.12);
      }
      vec2 slope(vec2 p) {
        float r = length(p);
        return p / max(r, 0.01) * (wave(r + 0.06) - wave(r - 0.06)) / 0.12;
      }
      void main() {
        float rail = min(min(vP.x - uPane.x, uPane.y - vP.x), min(vP.z - uPane.z, uPane.w - vP.z));
        if (rail < 0.0) discard;
        float r = length(vP.xz);
        float side = -uPane.x < uPane.y ? uPane.x : uPane.y; // the nearer rail throws the waves back
        vec2 g = (slope(vP.xz) + slope(vP.xz - vec2(2.0 * side, 0.0))) * 0.42 * uPower;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 back = reflect(normalize(vP - uEye), n);
        float sun = pow(max(dot(back, uSun), 0.0), 70.0) * 1.3;
        float room = 0.16 * smoothstep(0.1, 0.9, back.y);
        float lift = clamp(-dot(g, vP.xz) / max(r, 0.01) * 1.7, 0.0, 1.0); // the slopes that face the ball carry its light
        float shown = smoothstep(0.02, 0.35, length(g)) * smoothstep(${WIDE.toFixed(1)}, ${(WIDE * 0.55).toFixed(1)}, r) * smoothstep(0.0, 1.0, rail);
        float edge = (r - uRim) / 0.13;
        float rim = uRim > 0.0 ? exp(-edge * edge) * 1.6 : 0.0;
        vec3 light = (uKey * (sun + room) + uColor * lift * lift * lift * exp(-r * 0.16) * 1.7) * shown + mix(uColor, vec3(1.0), 0.5) * rim;
        gl_FragColor = vec4(light, shown * 0.16);
      }`,
  }));
  mesh.position.copy(view.P(c.x, c.y, c.glass));
  mesh.renderOrder = 3;
  mesh.scale.setScalar(1e-4);
  return Object.assign(c, { mesh, uniforms, t: 99, fresh: 9 }); // drawn a few times before it is needed: then its shader is ready
}

// ---- the camera -------------------------------------------------------------------------------------------------------------------
const STAND = new Set(['player', 'top', 'low']); // these views stand still: they draw back
const ALONG = new Set(['ball', 'follow']); // these go with the ball: they fly behind it, through the hoops
const GO = 0.9; // s it takes to draw back
const COME = 1.1; // and to come in again
/** Show a ball that flies out of the picture. With other balls on the table the camera stays where it is. */
function director(view, flights) {
  const eye = view.camera.clone();
  let [size, mode, k, was, on] = ['', '', 0, 0, null];
  const plan = () => { // where this view does not show the way, and from where all of it can be seen
    const [at, look] = [view.camTarget, view.camLookTarget];
    const [far, up] = [at.distanceTo(look), THREE.MathUtils.radToDeg(Math.atan2(at.y - look.y, Math.hypot(at.x - look.x, at.z - look.z)))];
    eye.copy(view.camera);
    eye.position.copy(at);
    eye.lookAt(look);
    eye.updateMatrixWorld(true);
    for (const f of flights) {
      const seen = f.line.map((p) => { const q = view.toWorld(p.at); _v.copy(q).project(eye); return { q, s: p.s, out: Math.abs(_v.x) > 0.96 || Math.abs(_v.y) > 0.96 }; });
      const out = seen.filter((p) => p.out);
      f.away = out.length ? [out[0].s, out.at(-1).s] : null;
      if (!out.length) continue;
      const box = new THREE.Box3().setFromPoints(seen.map((p) => p.q));
      for (const [x, y] of [[0, 0], [view.W, 0], [0, view.L], [view.W, view.L]]) box.expandByPoint(view.toWorld(view.P(x, y, 0)));
      const mid = box.getCenter(new THREE.Vector3());
      f.wide = view.findFit(up > 40 ? up - 10 : up + 4, mid, 1, seen.map((p) => p.q));
      f.wide.at.copy(f.wide.at.clone().sub(mid).setLength(Math.min(f.wide.far, 1.8 * far)).add(mid)); // no further, or the table would be tiny
    }
  };
  /** How far back it is when a ball that flies at v is s cm along: there before the ball leaves the picture, and home before it lands. */
  const back = (f, s, v) => {
    const from = Math.max(-0.2 * v, f.away[0] - GO * v);
    const home = Math.min(f.away[1] + COME * v, f.long - 0.15 * v);
    return ease(s, from, from + GO * v) * (1 - ease(s, home - COME * v, home));
  };
  const free = (b) => !b.ride && !b.held && b.x < view.layout.laneX;
  const stand = (dt) => {
    let goal = 0;
    if (!view.physics.balls.some(free)) for (const f of flights) for (const b of f.rd.riding) {
      const far = f.away && b.ride.v > 20 ? back(f, b.ride.s, b.ride.v) : 0;
      if (far > goal) { goal = far; on = f; }
    }
    if (view.calm) goal = Math.round(goal); // it cuts there, and back
    const step = view.calm ? 1 : (1.8 * dt) / GO;
    k += clamp(goal - k, -step, step);
    if (view.calm && k !== was) view.camSmooth = 100;
    else if (k > 0) view.camSmooth = Math.max(view.camSmooth, lerp(5, 14, k));
    was = k;
    if (!k) return;
    view.camTarget.lerp(on.wide.at, k);
    view.camLookTarget.lerp(on.wide.look, k);
  };
  let last = 0;
  /** Where a ball is `at` cm along flight f, `up` cm above it, in the room. */
  const spot = (f, b, at, up, out) => { f.rd.path.at(clamp(at, 0, f.long), OUT); return view.put(out, OUT.x, OUT.y, OUT.z + b.r + up); };
  const fly = () => {
    const b = view.along;
    const f = b?.ride && flights.find((o) => o.rd === b.ride.ride);
    if (!f) { last = 0; return; }
    const s = b.ride.s + b.ride.v * view.physics.acc;
    let behind = 17 * view.far;
    const bend = spot(f, b, s - behind, 0, _v).add(spot(f, b, s, 0, _w)).multiplyScalar(0.5).distanceTo(spot(f, b, s - behind / 2, 0, _w));
    behind *= Math.min(1, Math.sqrt(1.2 / Math.max(0.01, bend))); // nearer in a bend, or the hoops between them are in the way
    spot(f, b, s - behind, 0.9, _v);
    // where that is on the other side of the ball than this view's own place, it cuts: when the ball dives through the glass
    const facing = _a.copy(view.camTarget).sub(spot(f, b, s, 0, _w)).dot(_b.copy(_v).sub(_w)) < 0;
    const near = facing ? +(s > 12 && s < f.dive) : ease(s, 2, 22) * (1 - ease(s, f.long - 35, f.long));
    view.camTarget.lerp(_v, near);
    view.camLookTarget.lerp(spot(f, b, s + 8, 3, _v), near);
    view.camSmooth = Math.abs(near - last) > 0.5 ? 100 : lerp(view.camSmooth, 45, near);
    last = near;
  };
  return (dt, shot) => {
    if (ALONG.has(shot)) fly();
    if (!STAND.has(shot)) { k = 0; return; }
    if (size !== view.size || mode !== shot) { size = view.size; mode = shot; plan(); }
    stand(dt);
  };
}

export default {
  build(view, root) {
    view.flight = null;
    const rides = view.physics.rides.filter((r) => r.def.float);
    if (!rides.length) return;
    const flights = rides.map((rd, k) => {
      const guide = rd.def.guide || 'both';
      const f = { rd, k, long: rd.path.length, line: frames(view, rd), color: new THREE.Color(rd.def.color || view.skin.palette.accent), threads: guide === 'both' || guide === 'threads', hoops: guide === 'both' || guide === 'hoops' };
      f.through = crossings(view, f);
      f.dive = f.through.findLast((c) => c.slant.y < 0)?.s ?? f.long - 35;
      return f;
    });
    // hoops
    const hoops = flights.flatMap((f) => {
      const n = f.hoops ? clamp(f.rd.def.hoops || Math.round(f.long / GAP), 2, MOST) : 0;
      return kept(f.rd, () => Array.from({ length: n }, (_, i) => ({ a: i * 0.36, spin: 0, lit: 0, open: 0, pace: 0, seed: i * 2.4 }))).map((h, i) => {
        const p = f.line[Math.round(((i + 0.5) / n) * (f.line.length - 1))];
        const base = new THREE.Matrix4().makeBasis(p.side, p.way, _v.crossVectors(p.side, p.way).clone()).setPosition(p.at);
        const gate = p.high < 3.6 && Math.abs(p.way.y) < 0.5; // down here it is an arch of two jaws, or one would reach into the wood
        return Object.assign(h, { f, s: p.s, base, gate });
      });
    });
    const steel = `#${new THREE.Color(view.skin.materials.rail.color).multiplyScalar(0.5).getHexString()}`;
    const count = hoops.length * 3;
    const bones = new Frames(count + RIDERS * 2);
    const all = Array.from({ length: count }, (_, i) => i);
    const fine = view.quality.smooth; // the ball's own view goes right through them
    const ring = new THREE.TorusGeometry(1, 0.032, 4, 30).rotateX(TAU / 4);
    const pieces = [
      { p: { shape: 'plate', size: 0.62, points: jaw(fine), round: 0.09, sharp: true, at: [0, 0, -0.31], color: steel, metalness: 1, roughness: 0.42, relief: [{ line: arc(INNER + 0.13, -0.8, 0.8, 12), ink: '#dfe8f2', wide: 0.04 }, { line: arc(OUTER - 0.13, -0.76, 0.76, 12), ink: '#14181e', wide: 0.05 }] }, bones: all },
      { p: { shape: 'plate', size: 0.26, points: lamp(fine), round: 0.05, sharp: true, at: [0, 0, -0.13], color: '#0b0d10', roughness: 0.5, finish: 'brushed', emissive: '#ffffff', glow: 1.5 }, bones: all },
      { p: { shape: 'screw', size: 0.17, at: [OUTER - 0.02, 0, 0.3], color: '#e8b04a', metalness: 1, roughness: 0.25 }, bones: all },
      { g: ring, p: { color: '#0b0d10', roughness: 0.5, finish: 'brushed', emissive: '#ffffff', glow: 2 }, bones: Array.from({ length: RIDERS * 2 }, (_, i) => count + i) },
    ].filter((p) => p.bones.length);
    const meshes = assemble(view, pieces, bones);
    const group = new THREE.Group();
    group.add(...meshes);
    const thread = threads(view, flights);
    if (thread) group.add(thread);
    const glass = flights.flatMap((f) => f.through).map((c) => water(view, c));
    for (const c of glass) group.add(c.mesh);
    root.add(group);
    let light = null;
    if (view.quality.smooth) { // it lights the table as it flies over it
      light = new THREE.PointLight(flights[0].color, 0, 48, 2);
      root.add(light);
    }
    const riders = Array.from({ length: RIDERS }, () => ({ ball: null, here: false, f: null, s: 0, was: 0, v: 0, lit: 0, r: 1, at: new THREE.Vector3(), a: 0 }));
    view.dyn.flights = { flights, hoops, bones, count, group, meshes, thread, glass, light, riders, hang: new THREE.Vector3(), pull: new THREE.Vector3(), cab: { x: 0, y: 0 }, next: 0, spark: { count: 2, color: '#fff', speed: 26, up: 8, life: 0.55, size: 0.24, z: 0, gravity: 0.15 } };
    view.flight = director(view, flights);
  },

  update(view, { dt, t }) {
    const F = view.dyn.flights;
    if (!F) return;
    const { physics: ph } = view;
    const { hoops, riders, bones, count, hang, pull } = F;
    // who is on the way
    for (const w of riders) w.here = false;
    if (view.replay) retrace(view, F);
    else for (const f of F.flights) for (const b of f.rd.riding) follow(view, riders, f, b, b.ride.s + b.ride.v * ph.acc, b.ride.v, ph.acc);
    for (const w of riders) if (!w.here) w.ball = null;
    const ready = Math.min(1, dt * 60);
    for (const w of riders) w.lit += ((w.ball ? 1 : 0) - w.lit) * (1 - Math.exp(-dt * (w.ball ? 9 : 5)));

    // the hoops hang in the room: a shove leaves them behind for a moment
    hang.x -= (ph.cab.x - F.cab.x) * 0.7;
    hang.z += (ph.cab.y - F.cab.y) * 0.7;
    F.cab.x = ph.cab.x;
    F.cab.y = ph.cab.y;
    pull.addScaledVector(hang, -40 * dt).multiplyScalar(Math.exp(-4 * dt));
    hang.addScaledVector(pull, dt);
    F.group.position.copy(hang);
    const calm = view.calm ? 0.35 : 1;
    let bone = 0;
    for (const h of hoops) {
      let near = 0;
      let wide = 0;
      let kick = 0;
      for (const w of riders) {
        if (!w.ball || w.f !== h.f) continue;
        const d = h.s - w.s; // > 0: the ball is still to come
        near = Math.max(near, d > 0 ? 1 - ease(d, 3, WAKE) : ease(d, -14, 0));
        const at = 1 - ease(Math.abs(d), 1.5, 9);
        wide = Math.max(wide, at * (0.55 + Math.max(0, w.r + 0.75 - INNER)));
        kick = Math.max(kick, at);
      }
      const run = (((h.s - t * RUN) / 58) % 1 + 1) % 1;
      const goal = Math.max(near * 1.5, 0.07 + 0.4 * ease(run, 0.9, 0.98) * (1 - ease(run, 0.98, 1)));
      h.lit += (goal - h.lit) * (1 - Math.exp(-dt * (goal > h.lit ? 16 : 2.6)));
      h.pace += (wide - h.open) * 520 * dt * ready;
      h.pace *= Math.exp(-15 * dt);
      h.open += h.pace * dt;
      h.spin += (kick * 7 * calm - h.spin) * (1 - Math.exp(-dt * (kick ? 12 : 1.6)));
      h.a += (0.1 * calm + h.spin) * dt;
      const { r, g, b } = h.f.color;
      const bob = 0.07 * calm * Math.sin(t * 1.1 + h.seed);
      for (let j = 0; j < 3; j++, bone++) {
        _n.makeRotationY(h.gate ? 1.03 * (1 - 2 * j) - TAU / 4 : h.a + (j * TAU) / 3 + 0.03 * Math.sin(t * 0.8 + h.seed)).multiply(_m.makeTranslation(h.open, bob, 0));
        if (h.gate && j === 2) _n.scale(_v.setScalar(1e-4));
        bones.write(bone, _n.premultiply(h.base), r * h.lit, g * h.lit, b * h.lit);
      }
    }
    // two rings around each ball
    for (let i = 0; i < RIDERS; i++) {
      const w = riders[i];
      const size = (w.r + 0.45) * w.lit * (1 + 0.5 * Math.sin(Math.PI * Math.min(1, w.lit)) * (w.ball ? 0.4 : 1.4));
      w.a += dt * (3 + 5 * w.lit) * calm;
      const { r, g, b } = (w.f || F.flights[0]).color;
      for (let s = -1; s < 2; s += 2) {
        _n.makeRotationX(w.a * s + s).multiply(_m.makeRotationZ(1.1 * s + w.a * 0.6)).scale(_v.setScalar(Math.max(1e-4, size * (s > 0 ? 1 : 0.92)))).setPosition(w.at);
        const l = w.lit * 1.3;
        bones.write(count + i * 2 + (s > 0 ? 1 : 0), _n, r * l, g * l, b * l);
      }
    }
    bones.tex.needsUpdate = true;
    if (F.thread) {
      const u = F.thread.material.uniforms;
      u.uT.value = t % 580; // whole runs of the pulse
      u.uPixel.value = (2 * Math.tan((view.camera.fov * Math.PI) / 360)) / view.renderer.domElement.height;
      for (let i = 0; i < RIDERS; i++) { const w = riders[i]; u.uBall.value[i].set(w.s, w.f ? w.f.k : -9, w.lit, w.r); }
    }
    if (F.light) {
      let first = riders[0];
      for (const w of riders) if (rank(w) > rank(first)) first = w;
      F.light.position.copy(first.at);
      if (first.f) F.light.color.copy(first.f.color);
      F.light.intensity = 90 * first.lit;
    }
    // sparks, and the glass
    F.next -= dt * calm;
    if (F.next < 0) {
      F.next = 0.07;
      for (const w of riders) {
        if (!w.ball) continue;
        F.spark.color = _c.copy(w.f.color).lerp(WHITE, 0.3);
        F.spark.z = w.at.y;
        view.fx.burst(w.at.x + view.W / 2, view.L / 2 - w.at.z, F.spark);
      }
    }
    for (const c of F.glass) {
      c.t += dt;
      let rim = 0;
      for (const w of riders) {
        if (!w.ball || w.f !== c.f) continue;
        if ((w.was - c.s) * (w.s - c.s) <= 0 && w.s !== w.was && c.t > 0.25) splash(view, c, w);
        const deep = Math.abs(w.at.y - c.glass);
        if (Math.abs(w.s - c.s) < 8 && deep < w.r) rim = Math.sqrt(w.r * w.r - deep * deep);
      }
      const busy = c.t < 3 || rim > 0;
      c.mesh.visible = busy || c.fresh-- > 0;
      c.mesh.scale.setScalar(busy ? 1 : 1e-4);
      if (!busy) continue;
      c.uniforms.uAge.value = c.t;
      c.uniforms.uRim.value = rim;
      view.field.worldToLocal(c.uniforms.uEye.value.copy(view.camera.position)).sub(c.mesh.position);
    }
  },
};
const WHITE = new THREE.Color(1, 1, 1);

/** A light goes with ball b, s cm along flight f: the one it has, or else the darkest of those that are free. */
function follow(view, riders, f, b, s, v, on) {
  let w = null;
  for (const o of riders) {
    if (o.ball === b.id) { w = o; break; }
    if (!o.ball && (!w || o.lit < w.lit)) w = o;
  }
  if (!w) return;
  if (w.ball !== b.id || w.f !== f) { w.ball = b.id; w.f = f; w.s = s; }
  w.here = true;
  w.v = v;
  w.was = w.s;
  w.s = s;
  w.r = b.r;
  w.at.set(b.x + (b.vx || 0) * on - view.W / 2, b.z, view.L / 2 - b.y - (b.vy || 0) * on);
  const m = view.ballMeshes.get(b.id);
  if (m) m.visible = true; // also under the table
}
/** The tape of a replay knows where a ball was, and that it rode on something, but not how far along which way. */
function retrace(view, { flights, riders }) {
  const b = view.camBall;
  let f = null;
  let p = null;
  let least = 9; // cm squared
  if (b?.ride) for (const o of flights) for (const q of o.line) {
    const far = (q.x - b.x) ** 2 + (q.y - b.y) ** 2 + (q.high - b.z) ** 2;
    if (far < least) { f = o; p = q; least = far; }
  }
  if (f) follow(view, riders, f, b, p.s + p.way.x * (b.x - p.x) + p.way.y * (b.z - p.high) + p.way.z * (p.y - b.y), 100, 0);
}
const rank = (w) => (w.ball ? 2 : w.lit);
/** The ball breaks through the glass. */
function splash(view, c, w) {
  c.t = 0;
  c.uniforms.uPower.value = clamp(Math.abs(w.v) / 120, 0.5, 1.3) * (view.calm ? 0.5 : 1);
  view.fx.burst(c.x, c.y, { count: 14, color: w.f.color, speed: 38, up: w.s > w.was && w.at.y > c.glass ? 34 : 12, life: 0.7, size: 0.3, z: c.glass, gravity: 0.6 });
}
