// Gravity wells: a planet that hangs in a dent of the playfield. The painted wood really gives way around it, into space with
// stars in it, and takes along what stands there. A luminous grid shows how space is bent, also by the balls that roll over it.
//   { "id": "saturn", "x": 20, "y": 66, "r": 16, "core": 2.4, "force": 6000, "look": "gas", "color": "#e8b06a" }
//     look    what its core is: "earth", "gas", "moon", "ice" or "star". Left out: a star if it pushes balls away (force below
//             0; the floor bulges then), or else a gas giant if core is 2 or more, or else a moon
//     color, color2   two colours of the core: land and sea, light and dark bands, plains and hollows, ...
//     line    the colour of the grid, for others it is that of the air around the planet
//     ring    true, false: an own opinion about its ring. Only gas giants have one by themselves
//     moon    true, false: about its little moon. All but stars have one
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { NOISE, paint } from '../ball.js';
import { kept } from '../kept.js';

const TAU = Math.PI * 2;
const DENTS = 6; // balls that press into the floor at the same time
export const DENT = 0.2; // how deep: this part of a ball's radius
const TIP = 1; // cm, how round a funnel is at its lowest point
const ease = (k) => k * k * (3 - 2 * k);
const _v = new THREE.Vector3();

// ---- a floor that gives way -------------------------------------------------------------------------------------------
/** How deep the wood lies x cm across and z cm down from the middle of the table. One for every table, wells and lurkers share it. */
class Ground {
  constructor(view) {
    this.view = view;
    this.list = []; // THREE.Vector4: x, z, how far it reaches (below 0: a funnel, or else a hump), how high it is
    this.t = -1;
    this.u = { uBend: { value: this.list }, uRoom: { value: view.field.matrixWorld }, uBack: { value: new THREE.Matrix4() }, uDent: { value: Array.from({ length: DENTS }, () => new THREE.Vector4()) } };
  }
  add(x, z, reach) {
    const b = new THREE.Vector4(x, z, reach, 0);
    this.list.push(b);
    return b;
  }
  get glsl() {
    return `
  uniform vec4 uBend[${this.list.length}]; uniform mat4 uRoom, uBack;
  // height of the floor at p, and how much it rises along x and z
  vec3 ground(vec2 p) {
    vec3 h = vec3(0.0);
    for (int i = 0; i < ${this.list.length}; i++) {
      vec4 b = uBend[i];
      vec2 d = p - b.xy;
      float r = abs(b.z), q = length(d);
      if (q >= r) continue;
      if (b.z > 0.0) h += b.w * vec3(0.5 + 0.5 * cos(3.14159265 * q / r), -0.5 * 3.14159265 * sin(3.14159265 * q / r) / (r * max(q, 1e-4)) * d);
      else { float s = sqrt(q * q + ${(TIP * TIP).toFixed(1)}), k = max(0.0, 1.0 - (s - ${TIP.toFixed(1)}) / r); h += b.w * k * vec3(k, -2.0 / (r * s) * d); }
    }
    return h;
  }`;
  }
  /** How much deeper than the physics thinks a ball rolls that is at x, z, and its middle `up` above the floor. */
  sink(x, z, r, up) {
    let h = 0;
    for (const b of this.list) {
      if (b.z > 0) continue; // the physics knows about humps
      const q = Math.hypot(x - b.x, z - b.y);
      if (q > -b.z) continue;
      const k = Math.max(0, 1 - (Math.hypot(q, TIP) - TIP) / -b.z);
      h += b.w * k * k - DENT * r * Math.min(1, 4 * k) * Math.min(1, Math.abs(b.w));
    }
    return h * Math.max(0, 1 - Math.max(0, up - r - 0.2) / 2);
  }

  /** Let material m go along with the floor. floor: it is the floor itself, see sheet(). */
  bend(m, floor = null) {
    const [before, name] = [m.onBeforeCompile, m.customProgramCacheKey];
    const plain = name === THREE.Material.prototype.customProgramCacheKey;
    m.customProgramCacheKey = () => `bent ${this.list.length} ${floor?.key} ${plain ? before : name.call(m)}`;
    const lit = m.isMeshStandardMaterial && !m.flatShading;
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r);
      Object.assign(sh.uniforms, this.u, floor?.uniforms);
      sh.vertexShader = `${this.glsl}\n${floor ? DIMPLES : ''}\n${sh.vertexShader}`.replace('#include <project_vertex>', `${floor ? `{
        vPlace = (uBack * modelMatrix * vec4(transformed, 1.0)).xz;
        ${sh.vertexShader.includes('vSpot') ? 'vSpot = vPlace; // where the wood is sawn open' : ''}
        transformed.y += dimples(vPlace, ground(vPlace)).x;
        vec3 at = vec3(0.5 + vPlace.x / uSheet.x, 0.5 - vPlace.y / uSheet.y, 1.0);
        vMapUv = (mapTransform * at).xy;
        #ifdef USE_NORMALMAP
          vNormalMapUv = (normalMapTransform * at).xy;
        #endif
      }` : `{
        mat4 own = modelMatrix;
        #ifdef USE_INSTANCING
          own = own * instanceMatrix;
        #endif
        vec3 q = (uBack * own * vec4(transformed, 1.0)).xyz;
        vec3 g = ground(q.xz) * smoothstep(6.5, 3.4, q.y); // what hangs high above it stays where it is
        mat3 turn = mat3(own);
        if (abs(determinant(turn)) > 1e-9) transformed += inverse(turn) * (mat3(uRoom) * vec3(-g.y * q.y, g.x, -g.z * q.y)); // it stands upright on the slope
        ${lit ? 'vNormal = normalize(vNormal + cross(mat3(viewMatrix) * (mat3(uRoom) * vec3(-g.z, 0.0, g.y)), vNormal));' : ''}
      }`}\n#include <project_vertex>`);
      if (!floor) return;
      sh.fragmentShader = `${this.glsl}\n${DIMPLES}\n${floor.head || ''}\n${sh.fragmentShader}`
        .replace('void main() {', `void main() {\nvec3 slope = dimples(vPlace, ground(vPlace));\n${floor.shape || ''}\nvec3 up = normalize(vec3(-slope.y, 1.0, -slope.z));`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${floor.skin || ''}`)
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normalize( vNormal )', 'normalize(mat3(viewMatrix) * (mat3(uRoom) * up))') + (floor.smooth ? `\nnonPerturbedNormal = normalize(mat3(viewMatrix) * (mat3(uRoom) * ${floor.smooth}));` : ''))
        .replace('#include <opaque_fragment>', `${floor.glow || ''}\n#include <opaque_fragment>`);
    };
  }
  /**
   * A round piece of the playfield, r in radius, that can take any shape. floor: { key, uniforms, head, shape, skin, glow }, GLSL
   * that knows vPlace, where it is. shape may change slope (height, and how it rises along x and z), skin diffuseColor,
   * glow outgoingLight. smooth: the normal of the lacquer, if it is another one than that of the wood.
   */
  sheet(r, floor, { rings = 40, seg = 112, inner = 1 } = {}) {
    const { view } = this;
    const { W, L, dyn } = view;
    const g = new THREE.RingGeometry(0.001, r, seg, rings).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // its rings lie closer together in the middle
      const [x, z] = [p.getX(i), p.getZ(i)];
      const k = (Math.hypot(x, z) / r) ** (inner - 1);
      p.setXYZ(i, x * k, 0, z * k);
    }
    const { onBeforeCompile, customProgramCacheKey } = dyn.playfield;
    const mat = Object.assign(dyn.playfield.clone(), { onBeforeCompile, customProgramCacheKey });
    Object.assign(mat.userData, { ownMap: false, loose: true });
    this.bend(mat, { ...floor, uniforms: { uSheet: { value: new THREE.Vector2(W, L) }, ...floor.uniforms } });
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }

  /** Once, when all of the table has been built: let everything on it go along, and take the painted wood away where there is a funnel. */
  follow() {
    const { view } = this;
    const seen = new Set();
    for (const mesh of new Set(view.dyn.lamps.flatMap((l) => [l.mesh, l.spill]))) { // one big triangle would not bend
      const fine = new TessellateModifier(0.34, 4).modify(mesh.geometry);
      fine.setAttribute('glow', mesh.glow);
      mesh.geometry.dispose();
      mesh.geometry = fine;
    }
    view.tableRoot.traverse((o) => {
      for (const m of [o.material].flat()) {
        if (!m || seen.has(m) || m.userData.loose || m.isShaderMaterial) continue;
        seen.add(m);
        if (m !== view.dyn.playfield) { this.bend(m); continue; }
        const { onBeforeCompile: before, customProgramCacheKey: name } = m;
        m.customProgramCacheKey = () => `open ${this.list.length} ${name.call(m)}`;
        m.onBeforeCompile = (sh, r) => {
          before.call(m, sh, r);
          Object.assign(sh.uniforms, this.u);
          sh.vertexShader = `varying vec2 vPlace;\n${sh.vertexShader}`.replace('#include <project_vertex>', 'vPlace = position.xz;\n#include <project_vertex>');
          sh.fragmentShader = `uniform vec4 uBend[${this.list.length}]; varying vec2 vPlace;\n${sh.fragmentShader}`
            .replace('void main() {', `void main() {\nfor (int i = 0; i < ${this.list.length}; i++) if (uBend[i].z < 0.0 && distance(vPlace, uBend[i].xy) < -uBend[i].z - 0.01) discard;`);
        };
      }
    });
  }
  /** In every picture. */
  update() {
    const { view, u } = this;
    if (this.t === view.t) return;
    if (this.t < 0) this.follow();
    this.t = view.t;
    view.field.updateWorldMatrix(true, false);
    u.uBack.value.copy(view.field.matrixWorld).invert();
    let n = 0;
    for (const m of view.ballMeshes.values()) {
      if (n === DENTS) break;
      const r = m.scale.x * view.layout.ballRadius;
      if (m.visible && m.position.y < r + 0.5) u.uDent.value[n++].set(m.position.x, m.position.z, r, DENT * r);
    }
    while (n < DENTS) u.uDent.value[n++].w = 0;
  }
  /** Things the skin's settings change while the table stays. */
  match(m) {
    const { playfield } = this.view.dyn;
    m.clearcoat = playfield.clearcoat;
    m.roughness = playfield.roughness;
  }
}
const DIMPLES = `
  uniform vec4 uDent[${DENTS}]; uniform vec2 uSheet; varying vec2 vPlace;
  // where balls press into it
  vec3 dimples(vec2 p, vec3 h) {
    float soft = min(1.0, abs(h.x) * 4.0);
    for (int i = 0; i < ${DENTS}; i++) {
      vec4 b = uDent[i];
      if (b.w <= 0.0) break; // no more balls
      vec2 d = p - b.xy;
      float s = 2.2 * b.z * b.z, e = b.w * exp(-dot(d, d) / s) * soft;
      h += vec3(-e, 2.0 * e / s * d);
    }
    return h;
  }`;
/** The ground of this table. The first part that moves it makes it. */
export const ground = (view) => (view.dyn.ground ||= new Ground(view));

// ---- planets ------------------------------------------------------------------------------------------------------------
// GLSL as for the matters in ball.js: it may set color, rough, bump and glow, and knows O, the spot on a ball with radius 1.
// uSun: the way to the light. air: the colour at its edge
const PLANETS = {
  earth: {
    color: '#4f9a3c', color2: '#0a4aa8', air: '#7cc4ff',
    head: 'float land(vec3 p) { return fbm(p * 1.35 + 0.5 * (noise(p * 2.1 + 4.0).xyz - 0.5) + 2.6) + 0.09 * (noise(p * 13.0).x - 0.5); }',
    skin: `
      float h = land(O);
      vec3 e = vec3(0.014, 0.0, 0.0);
      vec3 rise = (vec3(land(O + e.xyy), land(O + e.yxy), land(O + e.yyx)) - h) / e.x;
      float dry = smoothstep(0.515, 0.53, h), high = smoothstep(0.58, 0.72, h);
      float cold = smoothstep(0.88, 0.93, abs(O.y) + 0.16 * (noise(O * 5.0).x - 0.5));
      vec3 woods = uColor * mix(0.35, 0.95, noise(O * 6.0).y) * (0.8 + 0.4 * noise(O * 19.0).z);
      vec3 soil = mix(mix(vec3(0.5, 0.4, 0.2), woods, smoothstep(0.518, 0.54, h)), vec3(0.34, 0.26, 0.18), max(high, 0.8 * smoothstep(0.56, 0.7, noise(O * 2.6 + 6.0).w)));
      color = mix(uColor2 * mix(0.25, 1.3, smoothstep(0.4, 0.52, h)), soil, dry);
      color = mix(color, vec3(0.5, 0.55, 0.62), max(cold, smoothstep(0.7, 0.78, h)));
      bump = rise * 0.16 * max(dry, cold) + (noise(O * 22.0).xyz - 0.5) * 0.25 * dry;
      rough = mix(0.22, 0.9, max(dry, cold));
      // clouds, and the shadow they throw on what is under them
      float a = uT * 0.03;
      vec3 c = vec3(cos(a) * O.x + sin(a) * O.z, O.y * 1.7, cos(a) * O.z - sin(a) * O.x);
      vec3 stir = 0.9 * (noise(c * 1.6 + 9.0).xyz - 0.5);
      float wisp = 0.42 * (fbm(c * 8.0 + stir * 4.0) - 0.5);
      float cloud = smoothstep(0.53, 0.7, fbm(c * 2.1 + stir) + wisp), shade = smoothstep(0.53, 0.7, fbm(c * 2.1 + stir + 0.07) + wisp);
      color = mix(color * (1.0 - 0.5 * shade), vec3(0.42, 0.45, 0.5) * (0.75 + 2.2 * max(0.0, wisp)), cloud * 0.94);
      rough = mix(rough, 0.95, cloud);
      bump = mix(bump, (noise(c * 9.0).xyz - 0.5) * 0.5 + (noise(c * 21.0).xyz - 0.5) * 0.3 * fine, cloud);`,
  },
  gas: {
    color: '#f0c078', color2: '#a8542c', air: '#ffcf96', ring: true,
    skin: `
      // a storm as large as a continent, and bands that flow around it
      vec3 to = normalize(vec3(0.55, 0.42, 0.72)), east = normalize(cross(vec3(0.0, 1.0, 0.0), to));
      vec2 s = vec2(dot(O, east) / 0.42, (O.y - to.y) / 0.17);
      float eye = dot(O, to) > 0.0 ? exp(-dot(s, s) * 1.6) : 0.0, whirl = length(s);
      float y = O.y + 0.055 * (fbm(vec3(O.x * 3.2, O.y * 8.0 + uT * 0.02, O.z * 3.2)) - 0.5) + 0.05 * eye * sign(s.y);
      float band = noise(vec3(y * 6.5, 2.5, 5.5)).x * 0.7 + noise(vec3(y * 19.0, 8.5, 1.5)).y * 0.3;
      float streak = noise(vec3(O.x * 5.0, y * 40.0, O.z * 5.0) + 1.7).z;
      color = mix(uColor2, uColor, smoothstep(0.3, 0.62, band + 0.16 * (streak - 0.5)));
      color = mix(color, vec3(0.96, 0.9, 0.8), 0.6 * smoothstep(0.62, 0.8, band));
      vec3 red = mix(vec3(0.72, 0.2, 0.09), vec3(0.95, 0.72, 0.5), 0.5 + 0.5 * sin(whirl * 9.0 - uT * 0.8 + atan(s.y, s.x) * 2.0));
      color = mix(color, red, smoothstep(0.25, 0.5, eye));
      color *= mix(1.0, 0.72, smoothstep(0.7, 1.0, abs(O.y)));
      bump = vec3(0.0, (noise(vec3(1.5, y * 19.0 + 0.4, 1.5)).y - noise(vec3(1.5, y * 19.0 - 0.4, 1.5)).y) * 0.3, 0.0) + (noise(O * 7.0).xyz - 0.5) * 0.08;
      rough = 0.75;`,
  },
  moon: {
    color: '#cfcac0', color2: '#6d6a68', air: '#c8d4ff',
    head: `
      // craters: a bowl with a raised rim around the middle of every stone that is big enough
      float dug(vec3 p, float n) {
        vec3 q = p * n, i = floor(q);
        float h = 0.0;
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec4 k = texelFetch(uNoise, ivec3(mod(i + vec3(x, y, z), 32.0)), 0);
          float r = 0.2 + 0.42 * k.w, d = distance(q, i + vec3(x, y, z) + 0.2 + 0.6 * k.xyz) / r;
          h += r * (0.34 * smoothstep(0.55, 0.95, d) * smoothstep(1.7, 1.0, d) - 0.5 * smoothstep(0.95, 0.25, d));
        }
        return h / n;
      }
      float moon(vec3 p) { return dug(p, 2.2) + (uFine > 0.3 ? dug(p + 4.0, 5.5) : 0.0); }`,
    skin: `
      float h = moon(O);
      vec3 e = vec3(0.012, 0.0, 0.0);
      bump = (vec3(moon(O + e.xyy), moon(O + e.yxy), moon(O + e.yyx)) - h) / e.x * mix(0.35, 0.75, fine) + (noise(O * 24.0).xyz - 0.5) * 0.3 * fine;
      float plain = smoothstep(0.44, 0.6, fbm(O * 1.3 + 3.0));
      color = mix(uColor2, uColor, plain) * (0.85 + 2.2 * h) * (0.86 + 0.28 * noise(O * 9.0).x);
      rough = 0.95;`,
  },
  ice: {
    color: '#dff4ff', color2: '#3d86c4', air: '#9fe4ff',
    skin: `
      vec2 c = cells(O * 2.6 + 0.35 * (noise(O * 4.0).xyz - 0.5), 0.0);
      float rift = smoothstep(0.09, 0.0, c.x), drift = fbm(O * 2.0);
      color = mix(uColor2, uColor, smoothstep(0.32, 0.62, drift + 0.3 * (c.y - 0.5)));
      color = mix(color, uColor2 * 0.45, rift * 0.8);
      bump = (noise(O * 3.0).xyz - 0.5) * 0.4 + (noise(O * 15.0).xyz - 0.5) * 0.3 * fine;
      rough = mix(0.3, 0.7, drift);
      glow = uColor2 * rift * 0.25;`,
  },
};
const RINGS = [1.4, 2.25]; // its ring lies between so many times the radius of the planet

/** A ball of rock, gas or ice, 1 cm in radius. */
function planet(view, name, def, ring, fine = 1) {
  const P = PLANETS[name];
  const { matter } = view;
  const u = { uColor: { value: new THREE.Color(def.color || P.color) }, uColor2: { value: new THREE.Color(def.color2 || P.color2) }, uAir: { value: new THREE.Color(P.air) }, uFine: { value: fine } };
  const mat = paint(matter, {
    spec: { roughness: 0.9 },
    head: `uniform vec3 uAir, uSun;\n${P.head || ''}`,
    skin: P.skin,
    last: `
      ${ring ? `{ // the shadow of its ring
        vec3 s = uSun * mat3(modelMatrix);
        float far = -O.y / s.y * step(0.0, -O.y * s.y), q = length(O + s * far);
        float band = smoothstep(${RINGS[0].toFixed(2)}, ${(RINGS[0] + 0.08).toFixed(2)}, q) * smoothstep(${RINGS[1].toFixed(2)}, ${(RINGS[1] - 0.1).toFixed(2)}, q);
        outgoingLight *= 1.0 - step(0.001, far) * band * (0.35 + 0.35 * noise(vec3(q * 9.0, 0.5, 0.5)).x);
      }` : ''}
      float day = 0.25 + 0.75 * smoothstep(-0.3, 0.6, dot(W, uSun));
      outgoingLight *= 0.4 + 0.65 * day;
      outgoingLight += uAir * uLight * day * (0.12 + 1.5 * pow(1.0 - mu, 2.6));`,
  }, u, `planet ${name} ${!!ring}`);
  return new THREE.Mesh(matter.shapes.globe ||= matter.keep(new THREE.SphereGeometry(1, 72, 48)), mat);
}
/** The glow of its air against what is behind it. */
const AIR = {
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uR; varying vec2 vQ;
    void main() { vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vQ = position.xy * 1.6; c.xy += vQ * uR; gl_Position = projectionMatrix * c; }`,
  fragmentShader: `
    uniform vec3 uAir, uLight; varying vec2 vQ;
    void main() { float d = length(vQ); gl_FragColor = vec4(uAir * uLight * (exp(-max(0.0, d - 0.98) * 11.0) * 0.8 + 0.12 * exp(-d)) * smoothstep(1.6, 1.0, d), 1.0); }`,
};
/** Ice and dust in thin bands. It makes way for balls. */
const RING = {
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `
    uniform mat4 uBack; varying vec3 vP, vT;
    void main() { vP = position; vec4 p = modelMatrix * vec4(position, 1.0); vT = (uBack * p).xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `
    uniform vec3 uColor, uLight, uSun; uniform float uT; uniform vec4 uDent[${DENTS}]; varying vec3 vP, vT; uniform mat4 modelMatrix;
    ${NOISE}
    void main() {
      float q = length(vP.xy), a = atan(vP.y, vP.x);
      float bands = 0.25 + 0.75 * smoothstep(0.3, 0.62, noise(vec3(q * 9.0, 0.5, 0.5)).x * 0.65 + noise(vec3(q * 38.0, 3.5, 0.5)).y * 0.35);
      float turn = a - uT * 0.5 / (q * q);
      float dust = 0.7 + 0.6 * noise(vec3(cos(turn) * 9.0, sin(turn) * 9.0, q * 30.0)).z;
      float there = bands * smoothstep(${RINGS[0].toFixed(2)}, ${(RINGS[0] + 0.05).toFixed(2)}, q) * smoothstep(${RINGS[1].toFixed(2)}, ${(RINGS[1] - 0.06).toFixed(2)}, q) * (1.0 - 0.85 * exp(-pow((q - 1.93) / 0.03, 2.0)));
      for (int i = 0; i < ${DENTS}; i++) if (uDent[i].w > 0.0) there *= smoothstep(uDent[i].z * 0.95, uDent[i].z * 1.7, distance(vT.xz, uDent[i].xy));
      vec3 s = uSun * mat3(modelMatrix); // the planet's shadow falls on it
      s = normalize(s);
      float along = dot(vP, s), off = length(vP - s * along);
      float lit = along < 0.0 ? smoothstep(0.92, 1.08, off) : 1.0;
      gl_FragColor = vec4(uColor * uLight * dust * (0.15 + 0.95 * lit), there * 0.85);
    }`,
};

const FLOOR = {
  head: `
    uniform vec4 uWell; uniform vec3 uLine, uLight; uniform float uK, uT, uWave, uCore, uWay;
    varying vec3 vEye;
    ${NOISE}
    // stars far below the floor
    float stars(vec2 p, float size) {
      vec2 i = floor(p / size), f = p / size - i;
      vec4 h = texelFetch(uNoise, ivec3(mod(vec3(i, 5.0), 32.0)), 0);
      return smoothstep(0.09, 0.0, distance(f, 0.2 + 0.6 * h.xy)) * smoothstep(0.35, 1.0, h.z) * (0.75 + 0.25 * sin(uT * 2.0 + h.w * 40.0));
    }`,
  skin: `
    vec2 off = vPlace - uWell.xy;
    float q = length(off), near = max(0.0, 1.0 - q / uWell.z);
    float deep = uWay > 0.0 ? smoothstep(0.36, 0.72, near) * uK : 0.0;
    diffuseColor.rgb *= 1.0 - 0.97 * deep;`,
  glow: `
    // lines of a grid, drawn in towards the planet (or pushed away from it)
    vec2 p = vPlace + off / sqrt(q * q + 1.6) * uWay * uK * 2.4 * near * near * near;
    vec2 g = p / 2.0, w = fwidth(g), l = abs(fract(g + 0.5) - 0.5);
    vec2 thin = smoothstep(w * 1.1 + 0.012, vec2(0.006), l), wide = exp(-l * 15.0);
    float run = 0.5 + 0.5 * sin(q * 1.15 + uWay * uT * 3.0); // it runs to where the balls are drawn
    float wave = exp(-pow((q - uCore - uWave * 26.0) / 1.3, 2.0)) * max(0.0, 1.0 - uWave * 1.6);
    float line = (max(thin.x, thin.y) * (0.45 + 0.8 * run) + 0.14 * max(wide.x, wide.y)) * smoothstep(0.0, 0.7, near);
    // shade in the depth, and the planet's own light in it
    outgoingLight *= 1.0 - 0.6 * uK * near * step(0.0, uWay);
    if (deep > 0.0) {
      vec3 eye = normalize(vEye);
      vec2 far = eye.xz / max(eye.y, 0.25);
      float cloud = fbm(vec3((vPlace - far * 5.0) * 0.16, 1.0 + uT * 0.02));
      outgoingLight += deep * (vec3(0.7, 0.85, 1.0) * (stars(vPlace - far * 4.0, 0.9) + 0.7 * stars(vPlace - far * 9.0 + 7.0, 0.6)) + uLine * 0.25 * smoothstep(0.45, 0.75, cloud));
    }
    vec3 to = vec3(uWell.x - vPlace.x, 0.8 - slope.x, uWell.y - vPlace.y);
    float shine = max(0.0, dot(up, normalize(to))) / (1.0 + 0.09 * dot(to, to));
    outgoingLight += uK * (uLine * (line * (0.5 + wave * 3.0) + wave * 0.25) + uLine * shine * (diffuseColor.rgb + 0.03) * 1.4);`,
};

export default {
  build(view, it, root) {
    const { matter } = view;
    matter.start();
    const { x, y, r, core, force } = it.cfg;
    const { def } = it;
    const { uT, uNoise, uLight, uSun } = matter.shared;
    const away = force < 0;
    const look = PLANETS[def.look] || def.look === 'star' ? def.look : away ? 'star' : core >= 2 ? 'gas' : 'moon';
    const P = PLANETS[look];
    const air = new THREE.Color(def.line || P?.air || '#ffb050').multiplyScalar(matter.gain);
    const at = view.P(x, y);
    const g = ground(view);
    const bend = g.add(at.x, at.z, -r);

    const u = { uWell: { value: new THREE.Vector4(at.x, at.z, r, 0) }, uLine: { value: air }, uLight, uT, uNoise, uK: { value: 0 }, uWave: { value: 9 }, uCore: { value: core }, uWay: { value: away ? -1 : 1 } };
    const floor = g.sheet(r + 0.06, { key: 'well', uniforms: u, ...FLOOR }, { inner: 1.5 });
    const patch = floor.material.onBeforeCompile;
    floor.material.onBeforeCompile = (sh, gl) => {
      patch(sh, gl);
      sh.vertexShader = `varying vec3 vEye;\n${sh.vertexShader}`.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvEye = (uBack * vec4(cameraPosition, 1.0)).xyz - (uBack * modelMatrix * vec4(transformed, 1.0)).xyz;');
    };
    floor.position.set(at.x, -0.002, at.z); // its edge lies under the wood around it, so that nothing is seen between the two
    root.add(floor);

    // the deeper its hold, the deeper the floor
    const strong = Math.min(1.5, Math.max(0.55, Math.sqrt(Math.abs(force) / 6000)));
    const n = { bend, floor, u, g, away, deep: (away ? 0.9 + 0.55 * core : -1.4 - 1.25 * core) * strong * Math.min(1, r / 12), last: it.hitT, go: kept(it, () => ({ body: 0, moon: 0 })), seen: { at: new THREE.Vector3(at.x, 0, at.z), r: core, px: 40, shown: true } };
    if (!core) return n;
    n.tilt = new THREE.Group(); // its axis leans away from the player, who would look down on its pole otherwise
    n.tilt.rotation.set(-0.34, 0, 0.26);
    root.add(n.tilt);
    if (look === 'star') {
      n.jewel = matter.jewel('star');
      n.corona = matter.extra('corona', n.jewel.look);
      n.body = n.jewel.mesh;
      n.size = core / view.layout.ballRadius;
    } else {
      const ring = def.ring ?? P.ring;
      n.body = planet(view, look, def, ring);
      n.body.castShadow = true;
      n.size = core;
      n.air = new THREE.Mesh(matter.shapes.card, new THREE.ShaderMaterial({ uniforms: { uAir: { value: new THREE.Color(P.air) }, uLight, uR: { value: core } }, ...AIR }));
      n.air.frustumCulled = false;
      root.add(n.air);
      if (ring) {
        const uColor = { value: new THREE.Color(def.color || P.color).lerp(new THREE.Color('#fff'), 0.35) };
        n.ring = new THREE.Mesh(new THREE.RingGeometry(RINGS[0], RINGS[1], 128), new THREE.ShaderMaterial({ uniforms: { uT, uNoise, uLight, uSun, uColor, uBack: g.u.uBack, uDent: g.u.uDent }, ...RING }));
        n.ring.rotation.x = -Math.PI / 2;
        n.ring.scale.setScalar(core);
        n.ring.renderOrder = 1;
        n.tilt.add(n.ring);
      }
      if (def.moon ?? true) {
        n.moon = planet(view, 'moon', { color: '#b8b2a8', color2: '#5c5a58' }, false, 0);
        Object.assign(n.moon, { renderOrder: 6 }).material.transparent = true; // after the dent of light, or there would be two of it
        n.moon.scale.setScalar(core * 0.2);
        n.moon.castShadow = true;
        root.add(n.moon);
      }
    }
    n.tilt.add(n.body);
    n.dent = matter.extra('dent');
    return n;
  },

  update(view, it, n, dt, t) {
    const { u, g, seen } = n;
    const { core } = it.cfg;
    g.update();
    g.match(n.floor.material);
    const k = ease(it.k);
    n.bend.w = n.deep * k;
    u.uK.value = k;
    u.uWave.value += dt;
    if (it.hitT !== n.last) { n.last = it.hitT; u.uWave.value = 0; }
    if (!core) return;
    // it rests on the floor. When it comes on it sinks in with it, but never touches it again
    seen.at.y = core + 0.05 + ((n.away ? n.deep * 0.7 : 0.62 - 0.55 * core) + 0.3 + 0.1 * Math.sin(t * 0.8)) * k;
    seen.px = view.matter.pixels(seen.at, core);
    n.tilt.position.copy(seen.at);
    n.body.scale.setScalar(n.size * (1 + 0.04 * Math.exp(-u.uWave.value * 7) * Math.sin(u.uWave.value * 40)));
    n.body.rotation.y = n.go.body += dt * (0.05 + 0.2 * k);
    if (n.jewel) {
      n.jewel.aim(seen.px);
      n.corona.aim(seen, 0.25 + 0.75 * k);
    } else n.air.position.copy(seen.at);
    if (n.moon) {
      const a = (n.moon.rotation.y = n.go.moon += dt * (0.15 + 0.75 * k));
      const far = core * (n.ring ? 2.5 : 1.75);
      n.moon.position.set(seen.at.x + far * Math.cos(a), seen.at.y + core * (0.75 + 0.55 * Math.sin(a + 0.7)), seen.at.z + far * Math.sin(a));
    }
    n.dent.aim(seen, k * 0.38); // any more, and a ball beside it is pulled out of shape
  },
};
