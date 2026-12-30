// Fire: flames that the graphics card looks through step by step, the light they throw, embers, and balls that glow and burn.
//
//   const f = flame(view, { r: 2, tall: 12 });      one flame. It stands on its own 0, 0, 0 and burns along its own y: put it
//   torch.add(f);                                   into any node, turn it any way. It lags behind when the node moves,
//   f.k = 0.5;                                      reaches up when it lies on its side, and gives way to balls. No update().
//   f.flare();                                      it flares up once, with a shower of sparks. r and tall can be changed, too
//
//   | option | default | |
//   | --- | --- | --- |
//   | r, tall | 2, 12 | cm: how wide its root is, and how high it burns |
//   | kind | 'wood' | 'wood', 'gas' (blue), 'candle' (it hardly moves), 'jet' (a rocket: straight and fast), and without fire: 'steam', 'smoke' |
//   | color | the kind's | what it burns with: '#40ff80' makes a green one |
//   | light | 0 | how strongly it lights what is near it. Each such light makes the whole table dearer to draw: two or three at most |
//   | embers | 0 | how many sparks rise from it a second |
//   | wild | the kind's | how restless it is, 0: a still flame |
//   | air | false | true: the hot air above it trembles. For one or two large ones |
//
//   emberLight(view)                                once, while the table is built: gets ready what hot balls need
//   heat(view, mesh, ball)                          every frame: lets a ball's mesh glow as hot as ball.heat (0..1) says, and
//                                                   burn while ball.burn > 0. fires.js does both for every table with a fire
//   noise(renderer)                                 the block of noise that smoke and fire are made from
import * as THREE from 'three';
import { sprites } from './sprites.js';

// ---- noise -----------------------------------------------------------------------------------------------------------
const NOISE = `
  uniform float uZ;
  varying vec2 vUv;
  vec3 slope(ivec3 c, int n, uint s) {
    uvec3 q = uvec3(c % n) * uvec3(1597334673u, 3812015801u, 2798796415u) + s;
    uint h = (q.x ^ q.y ^ q.z) * 1597334673u;
    h ^= h >> 15;
    return vec3((h * uvec3(2246822519u, 3266489917u, 668265263u)) >> 8) / 8388608.0 - 1.0;
  }
  float lumps(vec3 p, int n, uint s) {
    p *= float(n);
    ivec3 i = ivec3(floor(p));
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float v = 0.0;
    for (int k = 0; k < 8; k++) {
      ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2);
      vec3 w = mix(1.0 - u, u, vec3(o));
      v += w.x * w.y * w.z * dot(slope(i + o, n, s), f - vec3(o));
    }
    return v;
  }
  float cells(vec3 p, int n, uint s) {
    p *= float(n);
    ivec3 i = ivec3(floor(p));
    vec3 f = fract(p);
    float d = 9.0;
    for (int k = 0; k < 27; k++) {
      ivec3 o = ivec3(k % 3, (k / 3) % 3, k / 9) - 1;
      vec3 e = vec3(o) + 0.5 + 0.5 * slope(i + o + n, n, s) - f;
      d = min(d, dot(e, e));
    }
    return 1.0 - sqrt(d);
  }
  void main() {
    vec3 p = vec3(vUv, uZ);
    float round = 0.6 * cells(p, 5, 17u) + 0.28 * cells(p, 10, 19u) + 0.12 * cells(p, 20, 23u);
    gl_FragColor = vec4(0.5 + 0.75 * vec3(lumps(p, 4, 7u), lumps(p, 8, 11u), lumps(p, 16, 13u)), clamp(round, 0.0, 1.0));
  }`;
const SIDE = 64;
const blocks = new WeakMap();
/** A block of noise that repeats on all sides, made once. r, g, b: 4, 8 and 16 lumps across, around 0.5. a: round billows, 0..1. */
export function noise(renderer) {
  if (blocks.has(renderer)) return blocks.get(renderer).texture;
  const { LinearFilter, RepeatWrapping } = THREE;
  const block = new THREE.WebGL3DRenderTarget(SIDE, SIDE, SIDE, { depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
  block.texture.wrapR = RepeatWrapping;
  blocks.set(renderer, block);
  const fill = () => {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uZ: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NOISE, depthTest: false }));
    quad.frustumCulled = false;
    const was = renderer.getRenderTarget();
    const eye = new THREE.Camera();
    for (let i = 0; i < SIDE; i++) {
      quad.material.uniforms.uZ.value = (i + 0.5) / SIDE;
      renderer.setRenderTarget(block, i);
      renderer.render(quad, eye);
    }
    renderer.setRenderTarget(was);
    quad.geometry.dispose();
    quad.material.dispose();
  };
  fill();
  renderer.domElement.addEventListener('webglcontextrestored', fill); // what was drawn on the card is gone then
  return block.texture;
}

/** All light here is given as it is to look in the picture. The view's exposure is taken out of it again: any brighter, and fire turns pale. */
export const gain = (view) => ({ value: 1 / view.exposure });
/** The colour of something that is so hot: 0.3 dull red, 0.6 orange, 1 a yellow that is nearly white. Needs uGain: gain(view). */
export const INCANDESCENT = 'uniform float uGain; vec3 incandescent(float h) { h = clamp(h, 0.0, 1.15); return vec3(1.9 * pow(h, 1.6), 1.35 * pow(h, 3.4), 0.35 * pow(h, 6.0)) * uGain; }';

// ---- flames ----------------------------------------------------------------------------------------------------------
const HULL = [-1, 0.03, 0.3, 0.65, 1.2]; // a flame is drawn in a tube with rings at these heights, the first one below its root
const AROUND = 8;
const hull = () => {
  const pos = [];
  const idx = [];
  const n = AROUND;
  HULL.forEach((h, j) => {
    for (let i = 0; i < n; i++) pos.push(Math.cos((i * Math.PI * 2) / n), h, Math.sin((i * Math.PI * 2) / n));
    if (j) for (let i = 0; i < n; i++) { const [a, b] = [(j - 1) * n + i, (j - 1) * n + ((i + 1) % n)]; idx.push(a, a + n, b, b, a + n, b + n); }
  });
  const low = HULL.length * n;
  pos.push(0, HULL[0], 0, 0, HULL.at(-1), 0);
  for (let i = 0; i < n; i++) { const k = (i + 1) % n; idx.push(low, i, k, low + 1, low - n + k, low - n + i); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
};

const VERT = `
  uniform vec4 uSize;
  uniform vec2 uBend;
  uniform float uFlare;
  varying vec3 vAt, vEye;
  void main() {
    float h = max(position.y, 0.0);
    float y = position.y < 0.0 ? -uSize.w : h * uSize.y;
    vec3 p = vec3(position.x, 0.0, position.z) * (uSize.x * (1.7 + 1.7 * uFlare * h) + 0.1 * h * uSize.y) + vec3(uBend.x * h * h, y, uBend.y * h * h);
    vAt = p;
    vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const FRAG = `
  uniform highp sampler3D uNoise;
  uniform vec4 uSize; // radius of its root, height, how wide the hole is that it burns in (0: none), how far below its root it reaches
  uniform vec2 uBend; // how far its tip is pushed aside
  uniform float uT, uK, uWild, uBlue, uSoot, uSolid, uMany, uDrop, uFlare, uLow, uTurn;
  uniform vec3 uSeed, uHot, uMid, uRim, uRoot, uLight;
  uniform vec4 uBalls[2];
  varying vec3 vAt, vEye;

  // how boldly to leap where nothing is, how much longer the way through it can be, how soft its skin is
  #ifdef CLOUD
    const float LEAP = 0.7, LONG = 0.35, SOFT = 0.35;
  #else
    const float LEAP = 0.4, LONG = 0.0, SOFT = 0.2;
  #endif
  #ifdef JET
  // Driven out by force: it hardly spreads, and along its middle stand the bright diamonds of the shock waves in it
  vec3 fire(vec3 p) {
    float h = max(p.y, 0.0) / uSize.y;
    vec2 q = (p.xz - uBend * h * h) / uSize.x;
    float go = h * uSize.y / uSize.x * 0.1 - uT * 1.6;
    vec4 a = texture(uNoise, vec3(q.x * 0.16, go, q.y * 0.16) + uSeed), b = texture(uNoise, vec3(q.x * 0.34, go * 1.7, q.y * 0.34) + uSeed.zxy);
    float n = (a.r - 0.5) * 1.1 + (b.g - 0.5) * 0.8;
    float d = length(q);
    float cell = p.y / uSize.x / 2.3;
    float near = abs(fract(cell) - 0.5);
    float still = exp(-cell * 0.34) * uK;
    float wide = mix(0.62 + 0.2 * near * still, 0.95, smoothstep(0.0, 0.8, h)) * (0.35 + 0.65 * uK);
    float f = wide - d + n * (0.12 + 1.3 * h) - 1.15 * h * h * h - (1.0 - uK) * h * 1.6;
    float gem = max(0.0, 1.0 - near * 3.4 - d * 1.9) * still;
    return vec3(f, 0.85 * exp(-h * 1.3) + 0.25 * f - 0.25 * h + 0.3 * n + 1.5 * gem, 0.35 + 0.5 * exp(-h * 3.0) + 1.6 * gem);
  }
  #elif defined(CLOUD)
  // No fire but what rises from one, or from hot water: it billows, spreads, thins and tears. "Hot" is how much light falls on a spot
  vec3 fire(vec3 p) {
    float h = max(p.y, 0.0) / uSize.y;
    vec2 q = (p.xz - uBend * h * h) / uSize.x;
    float go = sqrt(h + 0.05) - 0.224 - uT * 0.4; // it slows down as it rises
    vec4 a = texture(uNoise, vec3(q.x * 0.06, go * 0.45, q.y * 0.06) + uSeed);
    q += (a.rg - 0.5) * uWild * 7.0 * h * h / (h + 0.15); // down at its root it has not swayed yet, or it would tear off there
    float wide = 0.8 + uFlare * pow(h, 0.8);
    float size = 0.17 / (0.6 + 0.5 * wide); // its billows grow with it
    vec3 at = vec3(q.x * size, go * 1.25, q.y * size) + uSeed.yzx;
    vec4 c = texture(uNoise, at), up = texture(uNoise, at + vec3(0.035, 0.07, 0.03));
    float f = 1.0 - length(q) / wide - (1.0 - c.a) * (0.2 + 0.9 * h) + (c.r - 0.5) * 0.6 - 0.75 * h * h - (1.0 - uK) * (0.4 + h);
    return vec3(f * wide * 0.6, 0.42 + 2.4 * (c.a - up.a) + 0.5 * (c.r - up.r) - 0.5 * min(f, 0.5) + 0.3 * h, 0.85 * smoothstep(0.0, 0.35, f) * (1.0 - 0.75 * h) / wide);
  }
  #else
  // How deep in the fire a spot is (0: at its skin, below: outside), how hot, and how much of a fold in the flame is there
  vec3 fire(vec3 p) {
    float h = max(p.y, 0.0) / uSize.y;
    vec3 q = vec3(p.x - uBend.x * h * h, min(p.y, 0.0), p.z - uBend.y * h * h) / uSize.x;
    float go = sqrt(h + 0.1) - 0.316 - uT; // how long the gas has been on its way: it goes faster and faster, so that all shapes grow longer
    vec2 m = q.xz * uMany;
    vec4 a = texture(uNoise, vec3(m.x * 0.12, go * 0.55, m.y * 0.12) + uSeed);
    vec4 b = texture(uNoise, vec3(m.x * 0.09, go * 0.62, m.y * 0.09) + uSeed.zxy);
    vec2 sway = (vec2(a.r, b.r) - 0.5) * uWild;
    q.xz += sway * (0.35 + 2.9 * h);
    m = q.xz * uMany;
    vec4 c = texture(uNoise, vec3(m.x * 0.25, go * 0.85, m.y * 0.25) + uSeed.yzx);
    vec4 d = texture(uNoise, vec3(m.x * 0.6, go * 0.95 + sway.x * 0.3, m.y * 0.6) + uSeed.xzy); // the fine streaks
    float fine = (d.g - 0.5) * (1.0 - 0.75 * h);
    float n = ((c.r - 0.5) * 1.05 + (c.g - 0.5) * 0.7 + fine * 0.34) * uWild;
    // it breathes: every now and then a bulge leaves the root, climbs, grows, and is pinched off at the top
    float puff = sin(6.283 * (go * 2.3 + (a.g - 0.5) * 0.9));
    float wide = mix(0.05 + 0.95 * pow(max(0.0, 1.0 - h), 0.85), 2.1 * sqrt(h + 0.05) * max(0.0, 1.0 - h), uDrop) * (1.0 + uWild * puff * (0.07 + 0.3 * h));
    float f = wide - length(q) + n * (0.55 + 1.9 * h) - (0.5 * h * h + 2.5 * max(0.0, h - 0.85)) * (1.0 - uDrop) - (1.0 - uK) * (0.35 + h);
    float fold = 1.0 - min(1.0, abs(c.r - 0.5) * 4.2 + abs(c.g - 0.5) * 2.2 + abs(fine) * 1.5);
    fold = mix(fold, 0.62, uDrop);
    float hot = 0.3 + 0.5 * min(f, 0.7) - 0.28 * h + 0.3 * n + 0.6 * fold * fold + 0.18 * (1.0 - h) * smoothstep(0.1, 0.6, f);
    return vec3(f, hot + uDrop * (0.5 * smoothstep(0.05, 0.45, h) - 0.42), fold); // a still flame is dark round its wick
  }
  #endif
  vec3 glow(float hot) {
    #ifdef CLOUD
      return mix(uRim, uHot, smoothstep(0.1, 1.0, hot)) * uLight;
    #else
      vec3 c = mix(uRim * 0.3, uRim, smoothstep(0.0, 0.25, hot));
      c = mix(c, uMid, smoothstep(0.2, 0.6, hot));
      return mix(c, uHot, smoothstep(0.55, 1.0, hot));
    #endif
  }

  void main() {
    vec3 dir = normalize(vAt - vEye);
    float t = distance(vAt, vEye);
    float end = t + (3.4 + 3.4 * uFlare) * uSize.x + 0.35 * uSize.y + uSize.w;
    for (int i = 0; i < 2; i++) { // a ball in it hides what is behind
      vec3 o = vEye - uBalls[i].xyz;
      float b = dot(o, dir), d = b * b - dot(o, o) + uBalls[i].w * uBalls[i].w;
      if (d > 0.0) end = min(end, -b - sqrt(d));
    }
    if (dir.y < 0.0) { // so does the wood around the hole
      float down = -vEye.y / dir.y;
      if (length(vEye.xz + dir.xz * down) > uSize.z) end = min(end, down);
      end = min(end, (-uSize.w - vEye.y) / dir.y);
    }
    float least = (uSize.x * 3.6 * (1.0 + 0.5 * uFlare) + LONG * uSize.y) / float(STEPS);
    t += least * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTurn); // begins somewhere else in every picture, or one would see the steps as a pattern
    vec3 light = vec3(0.0);
    float clear = 1.0;
    for (int i = 0; i < STEPS; i++) {
      if (t > end || clear < 0.03) break;
      vec3 p = vEye + dir * t;
      vec3 f = fire(p);
      float h = p.y / uSize.y;
      float go = clamp(-f.x * uSize.x * LEAP, least, 3.5 * least); // outside it can take bigger steps
      float len = go / uSize.x;
      float body = smoothstep(0.0, SOFT, f.x) * smoothstep(uLow, uLow + 0.24, h) * (0.9 + 4.0 * f.z * f.z);
      float soot = uSoot * smoothstep(-0.3, 0.1, f.x) * smoothstep(0.6, 1.05, h);
      float take = exp(-(body * 1.5 + soot) * len);
      light += clear * (1.0 - take) * glow(f.y) * (body / (body + soot + 0.001));
      light += clear * uRoot * uBlue * smoothstep(-0.04, 0.04, f.x) * smoothstep(0.3, 0.05, f.x) * exp(-max(p.y, 0.0) / uSize.x * 1.6) * len;
      clear *= take;
      t += go;
    }
    float a = (1.0 - clear) * uSolid;
    if (a + light.r + light.b < 0.004) discard;
    gl_FragColor = vec4(light, a);
  }`;

/** The hot air over a flame, which bends what is behind it. ball.js has the picture for that (see Balls.lens), so without it the air is still. */
const HOT_AIR = {
  vertexShader: `
    uniform vec4 uForm; uniform vec2 uBend, uSize;
    varying vec2 vQ; varying float vPx; // how many pixels a cm has here
    void main() {
      vQ = position.xy;
      float h = 1.1 + 0.75 * position.y;
      vec4 p = modelViewMatrix * vec4(uBend.x * h * h, h * uForm.y, uBend.y * h * h, 1.0);
      vec2 up = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy + 0.0001);
      p.xy += vec2(up.y, -up.x) * position.x * uForm.x * (0.9 + 0.7 * h);
      gl_Position = projectionMatrix * p;
      vPx = projectionMatrix[1][1] * uSize.y * 0.5 / gl_Position.w;
    }`,
  fragmentShader: `
    uniform highp sampler3D uNoise; uniform sampler2D uBehind; uniform vec2 uSize; uniform float uT, uK;
    varying vec2 vQ; varying float vPx;
    void main() {
      float h = vQ.y * 0.5 + 0.5;
      vec2 n = texture(uNoise, vec3(vQ.x * 0.13, h * 0.5 - uT * 0.7, 0.3)).rg + 0.6 * texture(uNoise, vec3(vQ.x * 0.31, h * 1.2 - uT * 1.1, 0.7)).gb - 0.8;
      float k = uK * (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.3, h) * (1.0 - h);
      gl_FragColor = vec4(texture(uBehind, clamp((gl_FragCoord.xy + n * k * vPx * 0.9) / uSize, 0.002, 0.998)).rgb, smoothstep(0.0, 0.1, k));
    }`,
};
let card = null;

const rgb = (r, g, b) => new THREE.Color(r, g, b);
const KINDS = {
  __proto__: null, // so that only these answer to a name
  wood: { hot: rgb(1.85, 1.3, 0.22), mid: rgb(1.12, 0.36, 0.018), rim: rgb(0.36, 0.03, 0.001), root: rgb(0.03, 0.1, 0.55), blue: 0.4, soot: 0.5, solid: 0.94 },
  gas: { hot: rgb(0.6, 1.02, 1.6), mid: rgb(0.1, 0.32, 1.15), rim: rgb(0.05, 0.06, 0.55), root: rgb(0.12, 0.5, 1.6), blue: 1.6, wild: 0.4, solid: 0.35, fast: 1.5 },
  candle: { hot: rgb(1.9, 1.5, 0.5), mid: rgb(1.4, 0.68, 0.09), rim: rgb(0.7, 0.18, 0.01), root: rgb(0.04, 0.14, 0.7), blue: 0.9, wild: 0.1, solid: 0.85, drop: 1 },
  jet: { hot: rgb(1.75, 1.6, 1.55), mid: rgb(1.3, 0.55, 0.17), rim: rgb(0.5, 0.1, 0.05), root: rgb(0.12, 0.3, 1.2), blue: 0.5, solid: 0.88, fast: 1.6, make: 'JET' },
  steam: { hot: rgb(0.95, 0.97, 1), rim: rgb(0.35, 0.38, 0.45), blue: 0, solid: 0.75, fast: 0.7, flare: 2.4, make: 'CLOUD' },
  smoke: { hot: rgb(0.2, 0.19, 0.185), rim: rgb(0.035, 0.032, 0.03), blue: 0, solid: 0.8, fast: 0.6, flare: 2, make: 'CLOUD' },
};
/** The colours of something else that burns: copper salts green, magic violet. Smoke is dyed simply. */
function dyed(color, cloud) {
  const x = new THREE.Color(color);
  if (cloud) return { hot: x, rim: x.clone().multiplyScalar(0.3) };
  const w = Math.max(x.r, x.g, x.b) || 1;
  const deep = (k, n) => rgb(k * (x.r / w) ** n, k * (x.g / w) ** n, k * (x.b / w) ** n);
  return { hot: deep(1.2, 0.7).addScalar(0.6), mid: deep(1.12, 1.1), rim: deep(0.36, 1.7), root: deep(0.6, 1.5) };
}
const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _c = new THREE.Color();
const _inv = new THREE.Matrix4();
let tube = null;
/** How fast time goes in the picture: slow motion on the table, and a replay. */
const slow = (view) => (view.physics.pace ?? 1) * (view.replay?.speed ?? 1);

export class Flame extends THREE.Mesh {
  constructor(view, { r = 2, tall = 12, kind = 'wood', color = null, light = 0, embers = 0, wild = null, hole = 0, below = 0.05 * tall, air = false } = {}) {
    const { make = '', blue, soot = 0, solid, fast = 1, drop = 0, flare = 0, ...K } = KINDS[kind] || KINDS.wood;
    const cloud = make === 'CLOUD';
    const { hot, rim, mid = rim, root = rim } = color ? dyed(color, cloud) : K;
    const u = (value) => ({ value });
    const lit = (c) => u(c.clone().multiplyScalar(cloud ? 1 : gain(view).value));
    super((tube ||= hull()), new THREE.ShaderMaterial({
      defines: { STEPS: view.quality.smooth ? 46 : cloud ? 36 : 26, ...(make && { [make]: 1 }) },
      uniforms: {
        uNoise: u(noise(view.renderer)), uT: u(9 * Math.random()), uK: u(1), uSize: u(new THREE.Vector4(r, tall, hole, below)), uBend: u(new THREE.Vector2()), uSeed: u(new THREE.Vector3().random()),
        uWild: u(wild ?? K.wild ?? 1), uBlue: u(blue), uSoot: u(soot), uSolid: u(solid), uDrop: u(drop), uFlare: u(flare), uLow: u(-0.02), uTurn: u(0), uLight: u(new THREE.Color(1, 1, 1)), uMany: u(Math.max(0.7, Math.min(2, r / 2.2))),
        uHot: lit(hot), uMid: lit(mid), uRim: lit(rim), uRoot: lit(root), uBalls: u([new THREE.Vector4(0, -99, 0, 0), new THREE.Vector4(0, -99, 0, 0)]),
      },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    Object.assign(this, { view, r, tall, fast, stiff: make === 'JET' ? 0.1 : 1, cloud, at: view.t, frustumCulled: false, renderOrder: 3 });
    this.own = null; // the id of the ball it burns on
    this.was = null; // where its root was
    this.lag = new THREE.Vector3(); // how far its tip is pushed aside, on the table
    this.go = new THREE.Vector3(); // and how fast that changes
    this.sparks = embers ? sparks(view) : null;
    this.every = embers;
    this.due = 0;
    this.up = 0; // how much it flares up just now
    if (air && view.quality.smooth) {
      const { uSize: uForm, uBend, uNoise, uT, uK } = this.material.uniforms;
      this.air = view.matter?.lens?.((card ||= new THREE.PlaneGeometry(2, 2)), { ...HOT_AIR, uniforms: { uForm, uBend, uNoise, uT, uK } });
    }
    if (light) {
      const c = mid.clone().lerp(hot, 0.35);
      this.light = new THREE.PointLight(c.multiplyScalar(1 / Math.max(c.r, c.g, c.b)), 0, tall * 5 + 18, 1.4); // a flame is no point: close by, its light is softer than that of one
      this.power = 0.2 * light;
      this.add(this.light);
    }
  }
  /** How high it burns, 0..1. */
  get k() { return this.material.uniforms.uK.value; }
  set k(v) {
    this.material.uniforms.uK.value = v;
    this.visible = v > 0.01;
    if (this.light && !this.visible) this.light.intensity = 0;
    if (this.air) this.air.visible = this.visible;
  }
  flare(power = 1) {
    this.up = Math.max(this.up, power);
    this.due += 10 * power;
  }
  onBeforeRender(renderer) {
    const { view } = this;
    this.material.uniforms.uTurn.value = (renderer.info.render.frame * 0.618) % 1;
    const dt = Math.min(0.05, view.t - this.at);
    if (dt <= 0) return;
    this.at = view.t;
    this.sway(dt * slow(view));
  }
  sway(dt) {
    const { view, lag, go, r } = this;
    const U = this.material.uniforms;
    this.up *= Math.exp(-3.5 * dt);
    const tall = this.tall * (1 + 0.45 * this.up);
    U.uSize.value.x = r;
    U.uSize.value.y = tall;
    U.uT.value += dt * this.fast * 1.8 * Math.sqrt(12 / tall);
    // everything happens in the space of the table, where the balls and gravity are
    _inv.copy(view.field.matrixWorld).invert().multiply(this.matrixWorld).decompose(_v, _q, _w);
    if (this.air) {
      this.air.matrix.copy(_inv);
      this.air.matrixWorldNeedsUpdate = this.air.visible = true;
    }
    this.was ||= _v.clone();
    const speed = _u.subVectors(_v, this.was).divideScalar(dt || 1);
    if (speed.lengthSq() > 1e5) speed.set(0, 0, 0); // it has not moved but been put somewhere else
    this.was.copy(_v);
    const { slope = 0, cross = 0, down = 981 } = view.physics;
    // hot gas goes up, wherever up is just now, and stays behind when the flame is moved
    const want = _w.set(-cross, Math.max(down, 0), -slope).multiplyScalar((1.1 / 981) * tall).addScaledVector(speed, -0.05).multiplyScalar(this.stiff);
    let n = 0;
    for (const b of view.shown ?? view.physics.balls) {
      const dx = b.x - view.W / 2 - _v.x;
      const dz = view.L / 2 - b.y - _v.z;
      const far = Math.hypot(dx, dz);
      if (far > 4 * r + 4 || b.ride) continue;
      if (n < 2) U.uBalls.value[n++].set(dx, b.z - _v.y, dz, b.r);
      if (b.id === this.own) continue;
      const near = Math.exp(-((far / (1.6 * r + 1.5)) ** 2)) * dt * 5 * this.stiff;
      go.x += b.vx * near;
      go.z -= b.vy * near;
    }
    while (n < 2) U.uBalls.value[n++].set(0, -99, 0, 0);
    _u.copy(UP).applyQuaternion(_q); // what pulls along its axis does not bend it
    want.addScaledVector(_u, -want.dot(_u));
    const w = 15 * Math.sqrt(12 / tall);
    go.addScaledVector(want.sub(lag), w * w * dt).multiplyScalar(1 / (1 + 0.8 * w * dt));
    lag.addScaledVector(go, dt).clampLength(0, 0.9 * tall);
    this.due += dt * this.every * this.k * (view.calm ? 0.4 : 1);
    for (; this.due > 1; this.due--) this.sparks?.rise(_v, r, tall, lag);
    if (this.cloud) { // it does not shine: it is as bright as the table is
      const { ambient: a, keyLight: k } = view;
      U.uLight.value.copy(a.color).multiplyScalar(a.intensity * 0.32).add(_c.copy(k.color).multiplyScalar(k.intensity * 0.24)).addScalar(0.12 * view.scene.environmentIntensity);
    }
    const side = _w.copy(lag).applyQuaternion(_q.invert());
    U.uBend.value.set(side.x, side.z);
    if (this.light) {
      const f = U.uT.value * 0.6;
      const dance = 0.86 + 0.09 * Math.sin(f * 7.1) * Math.sin(f * 4.3 + 1) + 0.05 * Math.sin(f * 17.3 + 2 * Math.sin(f * 5));
      this.light.intensity = this.power * this.k * (view.calm ? 0.86 : dance) * (1 + 0.5 * this.up);
      this.light.position.set(side.x * 0.16, Math.min(r * 1.1, tall * 0.4), side.z * 0.16); // so low that its mirror image in the lacquer lies in the fire, not in front of it
    }
  }
}
export const flame = (view, opts) => new Flame(view, opts);
/** The same as a piece of a toy, measured like its other pieces: { shape: 'flame', size: [r, tall], at, rot, around, mirror, kind, color, light, embers, wild }. */
export function torch(view, { size = [1, 5], at = [0, 0, 0], rot = [0, 0, 0], around = 1, mirror = false, ...opts }) {
  const all = new THREE.Group();
  for (let i = 0; i < around; i++) for (const side of mirror ? [1, -1] : [1]) {
    const arm = new THREE.Group();
    const f = flame(view, { ...opts, r: size[0], tall: size[1] });
    arm.rotation.y = (i * Math.PI * 2) / around;
    f.position.set(side * at[0], at[2] || 0, -at[1]);
    f.rotation.set(rot[0] || 0, side * (rot[2] || 0), -side * (rot[1] || 0));
    all.add(arm.add(f));
  }
  return all;
}

// ---- embers ----------------------------------------------------------------------------------------------------------
const MANY = 256;
/** Glowing specks that rise in curls. The graphics card moves them: each is written down once, when it leaves the fire. */
class Embers extends THREE.Mesh {
  constructor(view) {
    const g = sprites();
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(MANY * 12).fill(-99), 12);
    ['aAt', 'aGo', 'aLook'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 4, i * 4)));
    g.instanceCount = MANY;
    super(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uPx: { value: 0 }, uGain: gain(view) },
      vertexShader: `
        uniform float uT, uPx; // uPx: how large a pixel is at a distance of 1
        attribute vec4 aAt, aGo, aLook; // where and when it began; how fast it goes; how long it lives, how big it is, two numbers of its own
        varying vec2 vQ; varying float vHeat, vThin;
        vec3 way(float t) {
          float curl = t * (1.0 + 1.6 * t);
          vec2 a = aLook.zw * 6.283 + t * vec2(7.1, 5.9) * (0.7 + aLook.zw);
          return aAt.xyz + aGo.xyz * (1.0 - exp(-1.6 * t)) / 1.6 + vec3(sin(a.x) + 0.6 * sin(a.y * 1.9), 0.4 * sin(a.x + a.y), cos(a.y) + 0.6 * cos(a.x * 1.7)) * curl * aGo.w;
        }
        void main() {
          float age = uT - aAt.w, u = age / aLook.x;
          vQ = position.xy;
          vHeat = (1.0 - u) * (0.75 + 0.25 * sin(age * 31.0 * (0.5 + aLook.z) + aLook.w * 6.283));
          if (u >= 1.0 || u < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec4 a = modelViewMatrix * vec4(way(age), 1.0), b = modelViewMatrix * vec4(way(max(0.0, age - 0.016)), 1.0);
          vec2 d = a.xy - b.xy;
          float l = length(d), px = -a.z * uPx, own = aLook.y * (1.0 - 0.6 * u), r = max(own, px);
          vThin = own / r;
          d = l > 0.001 ? d / l : vec2(1.0, 0.0);
          a.xy += d * position.x * (r + l * 0.5) + vec2(-d.y, d.x) * position.y * r;
          gl_Position = projectionMatrix * a;
        }`,
      fragmentShader: `
        varying vec2 vQ; varying float vHeat, vThin;
        ${INCANDESCENT}
        void main() { float a = max(0.0, 1.0 - dot(vQ, vQ)); gl_FragColor = vec4(incandescent(0.35 + 0.65 * vHeat), 1.0) * min(1.0, 2.0 * a) * min(1.0, vHeat * 4.0) * vThin; }`,
    }));
    Object.assign(this, { view, data, next: 0, t: 0, at: view.t, frustumCulled: false, renderOrder: 4 });
  }
  /** One more, from somewhere in a flame that stands at `at`. */
  rise(at, r, tall, lag) {
    const [a, q, h] = [Math.random() * 6.283, Math.sqrt(Math.random()) * r * 0.7, Math.random() ** 2 * 0.6];
    const up = (0.9 + 0.8 * Math.random()) * tall * 1.5;
    this.data.array.set([at.x + q * Math.cos(a) + lag.x * h * h, at.y + 0.5 + h * tall, at.z + q * Math.sin(a) + lag.z * h * h, this.t,
      lag.x * 1.2, up, lag.z * 1.2, 0.5 + 0.7 * Math.random(), 0.7 + 1.1 * Math.random(), 0.028 + 0.05 * Math.random() ** 2, Math.random(), Math.random()], this.next * 12);
    this.data.addUpdateRange(this.next * 12, 12);
    this.data.needsUpdate = true;
    this.next = (this.next + 1) % MANY;
  }
  onBeforeRender(renderer, scene, camera) {
    const U = this.material.uniforms;
    const { view } = this;
    this.t += Math.max(0, view.t - this.at) * slow(view);
    this.at = view.t;
    U.uT.value = this.t;
    U.uPx.value = 1.6 / (camera.projectionMatrix.elements[5] * this.view.renderer.domElement.height);
  }
}
/** The one flock of embers a table has. */
function sparks(view) {
  if (!view.dyn.embers) view.tableRoot.add((view.dyn.embers = new Embers(view)));
  return view.dyn.embers;
}

// ---- hot balls -------------------------------------------------------------------------------------------------------
const sets = new WeakMap(); // view → { root: the table it was made for, all: what hot balls wear there }
function worn(view) {
  let set = sets.get(view);
  if (set?.root !== view.tableRoot) {
    const old = set?.all || [];
    view.gone.push(() => { for (const b of old) b.dispose(); }); // after the next picture: the new ones have the same shaders
    sets.set(view, (set = { root: view.tableRoot, all: [] }));
  }
  return set.all;
}
/** The light that the hottest ball throws. It goes out by itself when nobody looks after it any more. */
class Ember extends THREE.PointLight {
  constructor(view) {
    super('#ff7a30', 0, 40, 1.1); // it comes from all of the ball, so it is not as harsh close by as that of a point would be
    this.view = view;
    this.at = -1;
  }
  updateMatrixWorld(force) {
    if (this.view.t - this.at > 0.05) this.intensity *= 0.8;
    super.updateMatrixWorld(force);
  }
}
let round = null;
/** What one hot ball wears: a skin that glows and turns along with it, a flame, a light. They are handed on from ball to ball. */
class Blaze {
  constructor(view) {
    this.view = view;
    this.mesh = null; // the ball that wears it
    this.at = -1; // when it was looked after last
    this.k = 0;
    this.glow = new THREE.Mesh((round ||= new THREE.SphereGeometry(1, 48, 32)), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      uniforms: { uNoise: { value: noise(view.renderer) }, uHeat: { value: 0 }, uT: { value: 0 }, uGain: gain(view) },
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vE; void main() { vP = position; vec4 e = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -e.xyz; gl_Position = projectionMatrix * e; }',
      fragmentShader: `
        uniform highp sampler3D uNoise; uniform float uHeat, uT;
        varying vec3 vP, vN, vE;
        ${INCANDESCENT}
        void main() {
          vec4 n = texture(uNoise, vP * 0.17 + 0.5), m = texture(uNoise, vP * 0.31 + vec3(0.0, uT * 0.02, 0.0) + (n.rgb - 0.5) * 0.12);
          float vein = 1.0 - min(1.0, 7.0 * abs(m.r - 0.5)); // cracks in the crust, through which one sees how hot it is inside
          float face = max(0.0, dot(normalize(vN), normalize(vE)));
          float h = uHeat * (0.66 + 0.2 * smoothstep(0.35, 0.65, n.g) + 0.3 * vein * vein) * (0.82 + 0.22 * face);
          gl_FragColor = vec4(incandescent(h), 0.93 * smoothstep(0.04, 0.42, h));
        }`,
    }));
    this.glow.frustumCulled = false;
    this.flame = flame(view, { r: 1.7, tall: 7, embers: 24 });
    this.flame.k = 0;
    this.flame.material.uniforms.uLow.value = -0.45; // it burns all around the ball
    this.to = new THREE.Quaternion();
  }
  wear(mesh) {
    this.mesh = mesh;
    this.k = this.glow.material.uniforms.uHeat.value = 0;
    this.glow.position.y = this.flame.position.y = 0;
    mesh.add(this.glow, this.flame);
  }
  /** No ball is hot: they wait, unseen, with the light, and go when the table goes. */
  rest() {
    this.mesh = null;
    for (const o of [this.glow, this.flame]) { o.visible = false; if (this.view.dyn.ember) this.view.dyn.ember.add(o); else o.removeFromParent(); }
  }
  dispose() {
    for (const o of [this.glow, this.flame]) { o.removeFromParent(); o.material.dispose(); }
  }
}

/**
 * While the table is built: the light of hot balls, and what the first of them will wear. A new light, or a new kind of
 * surface, would halt the game while the graphics card makes itself ready for it. So they are drawn once with the first
 * picture, so deep under the table that nobody sees it.
 */
export function emberLight(view) {
  if (view.dyn.ember) return;
  view.tableRoot.add((view.dyn.ember = new Ember(view)));
  const first = new Blaze(view);
  worn(view).push(first);
  first.rest();
  for (const o of [first.glow, first.flame]) {
    o.position.y = -400;
    o.visible = true;
    o.onAfterRender = () => { o.visible = false; delete o.onAfterRender; };
  }
}
/**
 * Every frame, for every ball that may have been in a fire. `mesh`, or whatever stands for the ball with its middle at 0, 0, 0,
 * glows as hot as ball.heat (0..1) says, over whatever it is made of, and burns while ball.burn > 0. `ball` needs { id, r, vx, vy, heat, burn }.
 * A cold ball costs nothing.
 */
export function heat(view, mesh, ball) {
  const all = worn(view);
  let b = null;
  for (const o of all) if (o.mesh === mesh) b = o;
  if (!b) {
    if (!(ball.heat > 0.02 || ball.burn > 0)) return;
    b = all.find((o) => !o.mesh?.parent) || all[all.push(new Blaze(view)) - 1];
    b.wear(mesh);
  }
  const dt = Math.min(0.05, view.t - b.at);
  if (dt <= 0) return;
  b.at = view.t;
  const { r, vx, vy } = ball;
  const size = 1 / mesh.scale.x; // the ball's own size is already in its mesh
  const U = b.glow.material.uniforms;
  U.uHeat.value += (Math.max(ball.heat || 0, ball.burn > 0 ? 0.85 : 0) - U.uHeat.value) * Math.min(1, dt * 8);
  U.uT.value = view.t;
  b.glow.visible = U.uHeat.value > 0.02;
  b.glow.scale.setScalar(r * 1.004 * size);
  const want = ball.burn > 0 ? Math.min(1, 0.45 + ball.burn * 0.4) : 0; // it dies down little by little
  b.k += Math.max(-3 * dt, Math.min(4 * dt, want - b.k));
  const f = b.flame;
  f.k = b.k;
  if (b.k <= 0.01) f.own = null;
  else {
    if (f.own !== ball.id) f.flare(1.6); // it catches fire
    f.own = ball.id;
    f.r = r * 1.35;
    f.tall = r * 5 + Math.min(8, Math.hypot(vx, vy) * 0.035);
    f.material.uniforms.uSize.value.w = r * 1.3;
    f.scale.setScalar(size);
    b.to.slerp(_q.setFromUnitVectors(UP, _u.set(-vx / 110, 1, vy / 110).normalize()), Math.min(1, dt * 15));
    f.quaternion.copy(mesh.quaternion).invert().multiply(b.to); // the ball turns, its flames do not
  }
  const lamp = view.dyn.ember;
  if (lamp) {
    if (lamp.at !== view.t) Object.assign(lamp, { at: view.t, intensity: 0 });
    const k = 16 * b.k * (view.calm ? 1 : 0.9 + 0.1 * Math.sin(view.t * 9 + 2 * Math.sin(view.t * 5.3))) + 7 * U.uHeat.value ** 3;
    if (k > lamp.intensity) { lamp.intensity = k; lamp.position.copy(mesh.position).y -= r * 0.45; } // so low that the ball hides its mirror image in the lacquer
  }
  if (!b.glow.visible && b.k <= 0.01) b.rest();
}
