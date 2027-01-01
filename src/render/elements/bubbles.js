// Bubbles: a black smoker, a chimney of rock in pieces that were stacked as they grew, with a mouth that glows; the bubbles
// it breathes, a skin of water that wobbles, with light round its rim and a window on its side, the ball seen inside; the
// jellyfish that hang over the table, bells that open and close above arms that trail after them; and urchins.
//   { "id": "vent", "x": 20, "y": 46, "path": [[22, 56], [27, 68]], "color": "#ffb84a" }     color: what glows in the chimney
//   { "id": "jelly", "kind": "jelly", "x": 24, "y": 63, "color": "#ff4fd8" }                 color: the jellyfish
//   { "id": "urchin", "kind": "spike", "x": 30, "y": 85, "color": "#ff4fd8" }                color: the tips of its spines
import * as THREE from 'three';
import { SHELL, STACK } from '../../core/elements/bubbles.js';
import { merge, place, rock, rod, turned } from '../detail.js';
import { FLAT } from '../sprites.js';

const SEEN = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
const UP = new THREE.Vector3(0, 1, 0);

const SKIN = {
  vertexShader: `
    uniform float uT, uPhase, uWob;
    varying vec3 vN, vV, vO;
    void main() {
      vec3 p = position;
      // the skin is never still: three slow waves run round it
      vec3 w = vec3(sin(p.y * 3.1 + uT * 2.3 + uPhase), sin(p.x * 4.3 - uT * 3.1 + uPhase * 1.7), sin(p.z * 3.7 + uT * 1.9 - uPhase));
      p *= 1.0 + uWob * (0.04 * w.x + 0.028 * w.y + 0.028 * w.z);
      p.y *= 1.0 - 0.05 * uWob * sin(uT * 2.6 + uPhase); // and it is pressed flat a little and drawn out again as it rises
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * normalize(normal + 0.22 * uWob * vec3(w.y, w.z, w.x) * (1.0 - abs(normal))));
      vV = normalize(-mv.xyz);
      vO = position;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uColor; uniform float uGlow, uT, uPhase;
    varying vec3 vN, vV, vO;
    void main() {
      vec3 n = normalize(vN), v = normalize(vV);
      float mu = abs(dot(n, v)), rim = pow(1.0 - mu, 2.6);
      // as thin as it is, it has the colours of oil on water, and they run
      vec3 film = 0.5 + 0.5 * cos(6.283 * (mu * 1.3 + vO.y * 0.22 + uT * 0.06 + uPhase * 0.16) + vec3(0.0, 2.1, 4.2));
      vec3 c = mix(uColor, film, 0.3) * (rim * 0.95 + 0.028);
      if (gl_FrontFacing) { // the light of the room lies on it as a window, and again, faintly, on the other side
        float s = pow(max(dot(reflect(-normalize(vec3(-0.45, 0.8, 0.4)), n), v), 0.0), 90.0);
        float s2 = pow(max(dot(reflect(-normalize(vec3(0.5, -0.55, 0.65)), n), v), 0.0), 26.0);
        c += vec3(0.9, 1.0, 1.0) * (s * 1.5 + s2 * 0.16);
      }
      gl_FragColor = vec4(c * uGlow, 1.0);
    }`,
};
// under every bubble the light it gathers lies on the floor: where a ball in it would come down
const CAUSTIC = 'uniform vec3 color; uniform float k, full; varying vec2 at; void main() { float d = length(at); float ring = smoothstep(0.16, 0.0, abs(d - 0.8)); gl_FragColor = vec4(color * k * (ring * (0.35 + 0.9 * full) + 0.3 * pow(max(0.0, 1.0 - d), 2.0)), 1.0); }';
const POOL = 'uniform vec3 color; uniform float k; varying vec2 at; void main() { float d = length(at); gl_FragColor = vec4(color * k * pow(max(0.0, 1.0 - d), 2.2), 1.0); }';

const BELL = {
  vertexShader: `
    uniform float uT, uPhase, uHit, uR;
    varying vec3 vN, vV; varying vec2 vWhere; varying float vRound;
    void main() {
      vec3 p = position;
      float beat = sin(uT * 2.3 + uPhase);
      if (uv.x < 0.005) { // the bell: it opens and closes from the rim, and shuts when it is stung
        float rim = 1.0 - uv.y;
        p.xz *= 1.0 + (0.14 * beat - 0.3 * uHit) * rim * rim;
        p.y += uR * (0.07 * beat + 0.12 * uHit) * uv.y;
      } else { // an arm: it trails after the bell, a wave running down it
        float d = uv.x, a = uT * 1.5 + uv.y * 6.283 + uPhase;
        p.xz *= 1.0 + (0.14 * beat - 0.3 * uHit) * (1.0 - d) * (1.0 - d);
        p.x += uR * (0.26 * sin(a - d * 4.2) + 0.1 * sin(a * 2.3 - d * 9.0)) * d * d;
        p.z += uR * (0.26 * cos(a * 0.8 - d * 3.4) + 0.1 * sin(a * 1.9 - d * 8.0)) * d * d;
        p.y += uR * 0.1 * sin(uT * 2.3 + uPhase - 0.8 - d * 2.5) * d;
      }
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      vWhere = uv;
      vRound = atan(position.z, position.x);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uColor, uColor2; uniform float uGlow, uHit, uT, uPhase;
    varying vec3 vN, vV; varying vec2 vWhere; varying float vRound;
    void main() {
      float mu = abs(dot(normalize(vN), normalize(vV)));
      vec3 c;
      if (vWhere.x < 0.005) {
        float canals = 0.72 + 0.28 * pow(0.5 + 0.5 * cos(vRound * 8.0), 3.0); // eight canals run from the top to the rim
        float edge = smoothstep(0.22, 0.0, vWhere.y); // and the rim is lit
        c = uColor * (0.1 + 0.75 * pow(1.0 - mu, 1.7)) * canals + mix(uColor, uColor2, 0.6) * edge * 0.55;
        c += uColor2 * 0.3 * smoothstep(0.75, 1.0, vWhere.y); // what it has inside shows through the top
      } else {
        float beads = 0.55 + 0.45 * sin(vWhere.x * 34.0 - uT * 3.2 + vWhere.y * 40.0 + uPhase); // light runs down the arms
        c = mix(uColor2, uColor, vWhere.x) * beads * (0.55 - 0.3 * vWhere.x);
      }
      gl_FragColor = vec4((c + vec3(1.0) * uHit * (0.25 + 0.5 * (1.0 - mu))) * uGlow, 1.0);
    }`,
};

const lump = (x, y, z, seed) => Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + seed * 2.7) * Math.sin(z * 5.7 - seed * 1.3) + 0.5 * Math.sin(x * 11.3 - seed) * Math.sin(y * 9.1 + z * 10.7);

/** The chimney: pieces of rock, each turned a little against the one below and not quite on top of it. */
function chimney(r, seed) {
  const piece = (y0, y1, r0, r1, n, k, lip = false) => {
    const h = y1 - y0;
    const top = lip ? [[r1 * 1.1, y1 - 0.12, 0.1], [r1 * 1.08, y1, 0.08], [r1 * 0.7, y1, 0.05], [r1 * 0.62, y1 - 0.55, 0.05], [0, y1 - 0.55]] : [[r1 * 0.9, y1, 0.18], [0, y1]];
    const g = turned([[0, y0], [r0, y0, 0.15], [r0 * 1.06, y0 + 0.3 * h, 0.3], [r1 * 1.03, y0 + 0.72 * h, 0.3], ...top], { seg: 28, steps: 2, flutes: { n, deep: 0.13 * r0, from: y0 + 0.05, to: y1 - (lip ? 0.2 : 0.05) } });
    return [g, place([0.07 * r * Math.sin(seed + k * 2.1), 0, 0.07 * r * Math.cos(seed * 1.3 + k * 1.7)], [0.05 * Math.sin(seed * 3 + k), seed + k * 1.9, 0.05 * Math.cos(seed * 2 + k)])];
  };
  const g = merge([piece(0, 1.32, r * 0.98, r * 0.93, 5, 0), piece(1.22, 2.4, r * 0.9, r * 0.8, 7, 1), piece(2.3, STACK, r * 0.77, r * 0.68, 6, 2, true)]);
  // grown, not turned: it is knocked about a little
  const p = g.attributes.position;
  const nor = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const flat = Math.hypot(nor.getX(i), nor.getZ(i)); // not the mouth, and not so far that it would stand out beyond what a ball meets
    const d = 0.05 * r * lump(x, y, z, seed) * flat * Math.min(1, y + 0.2, 0.25 + 0.9 * Math.max(0, STACK - y)) - 0.03 * r; // and its lip least of all: it is thin
    p.setXYZ(i, x + nor.getX(i) * d, y, z + nor.getZ(i) * d);
  }
  g.computeVertexNormals();
  const a = seed * 2.4;
  return merge([
    [g, place([0, 0, 0])],
    // a young one grows beside it
    [turned([[0, 0], [0.34 * r, 0, 0.1], [0.3 * r, 1.1, 0.2], [0.2 * r, 1.85, 0.12], [0.1 * r, 1.85, 0.04], [0.08 * r, 1.6], [0, 1.6]], { seg: 12, steps: 2 }), place([0.6 * r * Math.cos(a), 0, 0.6 * r * Math.sin(a)], [0.1 * Math.sin(a), a, 0.1 * Math.cos(a)])],
    ...[1.9, 3.7, 5.2].map((b, i) => [rock(0.55 * r, 0.42 * r, 0.5 * r, 3 + i + Math.round(seed * 10), { detail: 2, cut: 4 }), place([0.72 * r * Math.cos(a + b), 0.14, 0.72 * r * Math.sin(a + b)])]),
  ]);
}

/** What glows in it: the mouth, and the seams between its pieces. */
function embers(r, seed) {
  const lit = (g, far) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, far(Math.hypot(p.getX(i), p.getZ(i))), 0); return g; }; // in its uv: how brightly it glows there
  const seam = (y, rr, k) => [lit(new THREE.TorusGeometry(rr, 0.05, 5, 28).rotateX(Math.PI / 2), () => 0.55), place([0.07 * r * Math.sin(seed + k * 2.1), y, 0.07 * r * Math.cos(seed * 1.3 + k * 1.7)], [0.05 * Math.sin(seed * 3 + k), 0, 0.05 * Math.cos(seed * 2 + k)])];
  const mouth = lit(new THREE.CircleGeometry(0.5 * r, 20, 0, 2 * Math.PI).rotateX(-Math.PI / 2), (d) => 1.7 - 1.45 * Math.pow(d / (0.5 * r), 1.5)); // white hot in the middle
  return merge([[mouth, place([0.07 * r * Math.sin(seed + 4.2), STACK - 0.5, 0.07 * r * Math.cos(seed * 1.3 + 3.4)])], seam(1.27, 0.83 * r, 1), seam(2.35, 0.715 * r, 2)]);
}
const EMBER = { vertexShader: 'varying float lit; void main() { lit = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 color; uniform float k; varying float lit; void main() { gl_FragColor = vec4(mix(color, vec3(1.0, 0.95, 0.8), clamp(lit - 0.9, 0.0, 0.6)) * k * lit, 1.0); }' };

/** A jellyfish, about its own middle. In its uv: x 0 for the bell and otherwise how far down an arm, y how high in the bell or which arm. */
function jelly(r, reach) {
  const top = 0.72 * r;
  const rim = -0.3 * r;
  const bell = new THREE.SphereGeometry(1, 32, 12, 0, 2 * Math.PI, 0, Math.PI * 0.6);
  {
    const p = bell.attributes.position;
    const uv = bell.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = Math.max(0, Math.min(1, (y + 0.309) / 1.309)); // 0 at the rim, 1 at the top
      const a = Math.atan2(z, x);
      const flare = 1 + 0.1 * Math.pow(1 - k, 3) * (1 + 0.7 * Math.cos(a * 16)); // sixteen lappets round the rim
      p.setXYZ(i, x * r * flare, rim + (top - rim) * Math.pow(k, 0.85), z * r * flare);
      uv.setXY(i, 0, k);
    }
    bell.computeVertexNormals();
  }
  const arm = (x0, z0, len, thick, lean, which, points = 7) => {
    const pts = Array.from({ length: points }, (_, j) => { const d = j / (points - 1); return new THREE.Vector3(x0 * (1 + lean * d), rim * (x0 || z0 ? 0.8 : 0.2) - len * d, z0 * (1 + lean * d)); });
    const g = rod(pts, thick, { seg: 5, bend: 0 });
    const p = g.attributes.position;
    const y0 = pts[0].y;
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, Math.max(0.01, Math.min(1, (y0 - p.getY(i)) / len)), which);
    return [g];
  };
  const pieces = [[bell]];
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; pieces.push(arm(0.16 * r * Math.cos(a), 0.16 * r * Math.sin(a), reach * (0.62 + 0.09 * (i % 2)), 0.085 * r, 0.8, 0.11 + i * 0.21)); } // the four it eats with
  for (let i = 0; i < 8; i++) { const a = i * 0.785; pieces.push(arm(0.9 * r * Math.cos(a), 0.9 * r * Math.sin(a), reach * (0.8 + 0.2 * ((i * 5) % 3) / 2), 0.03 * r, -0.12, 0.03 + i * 0.12, 8)); }
  return merge(pieces);
}

/** The spines of an urchin: the longest stand `tall` high, none reaches far beyond its shell. */
function spines(r, tall) {
  const shafts = [];
  const tips = [];
  const q = new THREE.Quaternion();
  const n = 44;
  for (let i = 0; i < n; i++) {
    const up = 0.16 + 0.84 * ((i + 0.5) / n); // how steeply it stands
    const flat = Math.sqrt(1 - up * up);
    const a = i * 2.39996;
    const dir = new THREE.Vector3(flat * Math.cos(a), up, flat * Math.sin(a));
    const from = new THREE.Vector3(dir.x * r * 0.86, 0.8 + dir.y * 1.02, dir.z * r * 0.86);
    const len = Math.max(0.4, Math.min((tall - from.y) / up, (r + 0.75 - Math.hypot(from.x, from.z)) / Math.max(flat, 0.05)) * (0.8 + 0.2 * Math.abs(Math.sin(i * 7.7))));
    q.setFromUnitVectors(UP, dir);
    shafts.push([new THREE.ConeGeometry(0.075, len, 4, 1).translate(0, len / 2, 0), place(from, q.clone())]);
    tips.push([new THREE.OctahedronGeometry(0.065), place(from.clone().addScaledVector(dir, len))]);
  }
  return [merge(shafts), merge(tips)];
}

export default {
  build(view, it, root) {
    const pal = view.skin.palette;
    const { x, y, r } = it.cfg;
    const at = view.P(x, y);
    const seed = ((x * 12.9898 + y * 78.233) % 6.283 + 6.283) % 6.283;
    if (it.kind === 'jelly') {
      const reach = Math.max(0.6 * r, Math.min(1.5 * r, it.cfg.z - 0.3 * r - 3.1)); // its arms end above a ball that rolls through under it
      const color = new THREE.Color(it.def.color || pal.accent2 || '#ff4fd8');
      const u = { uT: { value: 0 }, uPhase: { value: seed }, uHit: { value: 0 }, uR: { value: r }, uGlow: { value: 1 }, uColor: { value: color }, uColor2: { value: color.clone().lerp(new THREE.Color('#d8fbff'), 0.55) } };
      const mesh = new THREE.Mesh(jelly(r, reach), new THREE.ShaderMaterial({ uniforms: u, ...BELL, ...SEEN, side: THREE.DoubleSide }));
      mesh.position.set(at.x, it.cfg.z, at.z);
      mesh.renderOrder = 4;
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({ uniforms: { color: { value: color.clone() }, k: { value: 0.2 } }, ...SEEN, vertexShader: FLAT, fragmentShader: POOL }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(at.x, 0.045, at.z);
      pool.scale.setScalar(r * 2.2);
      pool.renderOrder = 3;
      root.add(mesh, pool);
      return { mesh, u, pool, seed, on: it.on ? 1 : 0, hit: it.hitT ?? -9 };
    }
    const dark = (view.dyn.seaRock ||= view.mat({ color: '#18212c', roughness: 0.8, metalness: 0.2 }, {}, 'cast'));
    if (it.kind === 'spike') {
      const shell = (view.dyn.urchin ||= view.mat({ color: '#1d1233', roughness: 0.5, metalness: 0.3 }, {}, 'cast'));
      view.still(new THREE.SphereGeometry(1, 20, 12).scale(r, 1.1, r).translate(0, 0.8, 0), shell, at);
      const [shafts, tips] = spines(r, it.cfg.tall);
      const g = new THREE.Group();
      g.position.copy(at);
      const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(it.def.color || pal.accent2 || '#ff4fd8'), toneMapped: false });
      const quills = new THREE.Mesh(shafts, shell);
      quills.castShadow = true;
      g.add(quills, new THREE.Mesh(tips, glow));
      root.add(g);
      return { g, glow, base: glow.color.clone(), seed, up: it.on ? 1 : 0, burst: -9 };
    }
    const c = it.cfg;
    view.still(chimney(r, seed), dark, at);
    const hot = new THREE.Color(it.def.color || '#ffb84a');
    const glow = new THREE.ShaderMaterial({ uniforms: { color: { value: hot }, k: { value: 1 } }, ...EMBER, toneMapped: false });
    const mouth = new THREE.Mesh(embers(r, seed), glow);
    mouth.position.copy(at);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({ uniforms: { color: { value: hot.clone() }, k: { value: 0.3 } }, ...SEEN, vertexShader: FLAT, fragmentShader: POOL }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(at.x, 0.04, at.z);
    pool.scale.setScalar(r + 3.2);
    pool.renderOrder = 3;
    root.add(mouth, pool);
    // as many bubbles as it may have at once, and the light each throws on the floor
    const sea = new THREE.Color(it.def.color2 || pal.accent || '#35f0e0').lerp(new THREE.Color('#e6fbff'), 0.45);
    const ball = new THREE.SphereGeometry(1, 36, 22);
    const disc = new THREE.CircleGeometry(1, 28);
    const pooled = Array.from({ length: c.most }, () => {
      const u = { uT: { value: 0 }, uPhase: { value: 0 }, uWob: { value: 1 }, uGlow: { value: 1 }, uColor: { value: sea } };
      const skin = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: u, ...SKIN, ...SEEN, side: THREE.DoubleSide }));
      skin.renderOrder = 5;
      skin.visible = false;
      const mark = new THREE.Mesh(disc, new THREE.ShaderMaterial({ uniforms: { color: { value: sea }, k: { value: 0 }, full: { value: 0 } }, ...SEEN, vertexShader: FLAT, fragmentShader: CAUSTIC }));
      mark.rotation.x = -Math.PI / 2;
      mark.renderOrder = 3;
      mark.visible = false;
      root.add(skin, mark);
      return { skin, mark, u };
    });
    const pale = '#' + sea.getHexString();
    return {
      glow, pool, pooled, seed, seen: view.physics.time, heat: it.on ? 1 : 0, drip: 0,
      trickle: { count: 1, color: pale, speed: 2.5, up: 17, life: 1.1, size: 0.2, z: STACK + 0.2, gravity: 0 },
      spray: { count: 22, color: pale, speed: 24, up: 26, life: 0.6, size: 0.5, z: 5, gravity: 0 },
      drops: { count: 8, color: pale, speed: 12, up: 18, life: 0.45, size: 0.32, z: 3, gravity: 0 },
      ring: { color: pale, radius: 4, dur: 0.4, width: 0.14 },
    };
  },
  update(view, it, n, dt, t) {
    const now = view.physics.time;
    if (it.kind === 'jelly') {
      n.on += ((it.on ? 1 : 0) - n.on) * Math.min(1, dt * 4);
      const since = now - (it.hitT ?? -9);
      const hit = since >= 0 && since < 0.7 ? Math.pow(1 - since / 0.7, 2) : 0;
      if ((it.hitT ?? -9) > n.hit) {
        n.hit = it.hitT;
        view.fx.ring(it.cfg.x, it.cfg.y, n.ring ||= { color: '#' + n.u.uColor.value.getHexString(), radius: it.cfg.r * 2.6, dur: 0.45, z: it.cfg.z - 0.3 * it.cfg.r, width: 0.16 });
        view.fx.burst(it.cfg.x, it.cfg.y, n.sparks ||= { count: 14, color: '#' + n.u.uColor2.value.getHexString(), speed: 20, up: 6, life: 0.5, size: 0.35, z: it.cfg.z, gravity: 0.12 });
      }
      n.u.uT.value = t;
      n.u.uHit.value = hit;
      n.u.uGlow.value = (0.1 + 0.9 * n.on) * (view.calm ? 0.85 : 0.88 + 0.12 * Math.sin(t * 1.3 + n.seed));
      n.mesh.position.y = it.cfg.z + 0.16 * Math.sin(t * 0.8 + n.seed);
      n.pool.material.uniforms.k.value = n.on * (0.16 + 0.5 * hit);
      return;
    }
    if (it.kind === 'spike') {
      n.up += ((it.on ? 1 : 0) - n.up) * Math.min(1, dt * 5);
      n.g.scale.set(1.25 - 0.25 * n.up, 0.3 + 0.7 * n.up, 1.25 - 0.25 * n.up); // off, it lays them flat
      n.g.rotation.y = 0.05 * Math.sin(t * 0.7 + n.seed);
      n.glow.color.copy(n.base).multiplyScalar((0.15 + 0.85 * n.up) * (1.1 + 0.35 * Math.sin(t * 2.1 + n.seed)));
      return;
    }
    const c = it.cfg;
    // the bubbles
    let swell = 0;
    for (let i = 0; i < n.pooled.length; i++) {
      const o = n.pooled[i];
      const q = it.list[i];
      o.skin.visible = o.mark.visible = !!q;
      if (!q) continue;
      const k = q.k * q.k * (3 - 2 * q.k);
      const size = c.size * (0.22 + 0.78 * k);
      if (q.k < 1) swell = Math.max(swell, 1 - q.k);
      o.skin.position.set(q.x - view.W / 2, q.z, view.L / 2 - q.y);
      o.skin.scale.setScalar(size);
      o.u.uT.value = t;
      o.u.uPhase.value = q.phase;
      o.u.uWob.value = q.ball ? 1 + 2.2 * Math.max(0, 1 - q.heldT / 0.5) : q.k < 1 ? 1.8 : 1; // it shakes as it closes round the ball
      o.u.uGlow.value = q.ball ? 1.25 : 0.8;
      o.mark.position.set(q.x - view.W / 2, 0.05, view.L / 2 - q.y);
      o.mark.scale.setScalar(size * (q.ball ? 0.75 : 1));
      const u = o.mark.material.uniforms;
      u.full.value = q.ball ? 1 : 0;
      u.k.value = q.k < 1 ? 0 : q.ball ? 0.7 + 0.2 * Math.sin(t * 9) : 0.22 / (1 + 0.3 * q.z);
    }
    // those that have burst since the last picture
    let last = n.seen;
    for (const p of it.pops) {
      if (p.t <= n.seen) continue;
      last = Math.max(last, p.t);
      const o = p.full ? n.spray : n.drops;
      o.z = p.z;
      view.fx.burst(p.x, p.y, o);
      if (p.full) { n.ring.radius = c.size * 1.7; view.fx.ring(p.x, p.y, n.ring); }
    }
    n.seen = last;
    // the chimney glows, more as the next bubble grows in its mouth, and small bubbles trickle from it
    n.heat += ((it.on ? 1 : 0) - n.heat) * Math.min(1, dt * 3);
    const beat = view.calm ? 1 : 0.9 + 0.1 * Math.sin(t * 5.3 + n.seed) + 0.06 * Math.sin(t * 13.1 + n.seed * 2);
    n.glow.uniforms.k.value = (0.1 + n.heat * (1.0 + 1.3 * swell)) * beat;
    n.pool.material.uniforms.k.value = 0.05 + n.heat * (0.24 + 0.3 * swell);
    if (it.on && (n.drip -= dt) < 0) {
      n.drip = 0.3 + 0.25 * Math.abs(Math.sin(t * 3.7 + n.seed));
      view.fx.burst(c.x, c.y, n.trickle);
    }
  },
};
