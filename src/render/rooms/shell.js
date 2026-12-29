// The body of a room (see ../room.js): what its floor, walls and things are made of, how they are put together, and how light
// falls on them. A kind of room (forge.js, hall.js ...) says what there is; this file makes it cheap to draw:
//
//   - the surfaces are drawn once, by the graphics card, from a few lines of GLSL each, into the layers of one picture
//   - all things become one mesh, whatever they are made of and whether they stand still or move; the floor is the second. A
//     polished floor really mirrors them: they are drawn once more, upside down below it
//   - the lamps of a room are its own and light nothing else, so that they cost nothing on the machine
//
// Lengths are cm, the middle of the machine is at 0, 0, 0, its floor at y = GROUND, the player stands at +z.
import * as THREE from 'three';
import { TILE } from '../grain.js';

export const GROUND = -80;
export const LAMPS = 4; // the lamps of the room
export const HEADS = 4; // the beams that sweep through it
export const PARTS = 40; // things that move
export const BLOBS = 8; // so many loose things darken what is near them
export const CUTS = 4; // sheets of light that draw a line where they meet something
const LIGHTS = LAMPS + HEADS;
/** The machine, as two blocks that throw shadows: [middle, half its size]. */
export const MACHINE = [[[0, -19, 1], [36, 21, 57]], [[0, 24, -66], [36, 26, 7.5]]];
const FLOOR_CELL = 6; // cm: how fine the floor knows how dark it is under things
const CELL = 9; // cm: the same for all else
const WORDS = 7; // of four bytes, that a corner takes

// ---- surfaces ----------------------------------------------------------------

const STAR = `
/** A star with five points, r from its middle to a point: how far p is outside of it. */
float star5(vec2 p, float r) {
  float a = abs(mod(atan(p.x, p.y) + 0.62832, 1.25664) - 0.62832);
  vec2 q = length(p) * vec2(cos(a), sin(a)) - vec2(r, 0.0);
  vec2 e = r * vec2(-0.63999, 0.26157);
  return dot(q, vec2(e.y, -e.x)) / length(e);
}
`;
const TOOLS = `
precision highp float;
uniform vec4 frame; // the part of the surface that is drawn: from x, y; size
uniform float texel;
uniform vec3 tones[4];
varying vec2 vUv;
struct Stuff { vec3 col; float high; float rough; float metal; };
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 h22(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/** Soft random hills, one a unit. It repeats every \`per\` units. */
float hills(vec2 p, vec2 per) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  float a = h2(mod(i, per));
  float b = h2(mod(i + vec2(1.0, 0.0), per));
  float c = h2(mod(i + vec2(0.0, 1.0), per));
  float d = h2(mod(i + vec2(1.0, 1.0), per));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
/** The same with ever finer hills on top. */
float rough5(vec2 p, vec2 per) {
  float sum = 0.0;
  float k = 0.5;
  for (int i = 0; i < 5; i++) { sum += k * hills(p, per); p = p * 2.0 + 7.0; per *= 2.0; k *= 0.5; }
  return sum;
}
float ridges(vec2 p, vec2 per) {
  float sum = 0.0;
  float k = 0.5;
  for (int i = 0; i < 5; i++) { float h = 1.0 - abs(2.0 * hills(p, per) - 1.0); sum += k * h * h; p = p * 2.0 + 3.0; per *= 2.0; k *= 0.5; }
  return sum;
}
/** Pebbles, one a unit: how far the nearest middle is, how far the edge, and which one it is. */
vec3 pebbles(vec2 p, vec2 per) {
  vec2 i = floor(p);
  float one = 9.0;
  float two = 9.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(float(x), float(y));
    vec2 q = mod(c, per);
    vec2 d = c + 0.15 + 0.7 * h22(q) - p;
    float l = length(d);
    if (l < one) { two = one; one = l; id = h2(q + 3.7); } else if (l < two) two = l;
  }
  return vec3(one, two - one, id);
}
/** Rows of blocks with uneven joints: how far the edge is (cm), and two random numbers of the block. n: blocks in a row, rows. */
vec3 blocks(vec2 p, vec2 size, vec2 n, float wild, float round) {
  float r = floor(p.y / size.y);
  float R = mod(r, n.y);
  float x = p.x / size.x + h1(R * 3.1 + 0.7) * 0.5 + 0.5 * mod(R, 2.0);
  float i = floor(x);
  float a = i + wild * (h2(vec2(mod(i, n.x), R)) - 0.5);
  float b = i + 1.0 + wild * (h2(vec2(mod(i + 1.0, n.x), R)) - 0.5);
  if (x < a) { i -= 1.0; b = a; a = i + wild * (h2(vec2(mod(i, n.x), R)) - 0.5); }
  else if (x > b) { i += 1.0; a = b; b = i + 1.0 + wild * (h2(vec2(mod(i + 1.0, n.x), R)) - 0.5); }
  float y = fract(p.y / size.y);
  vec2 d = vec2(min(x - a, b - x) * size.x, min(y, 1.0 - y) * size.y);
  vec2 q = max(round - d, 0.0);
  vec2 id = vec2(mod(i, n.x), R);
  return vec3(min(min(d.x, d.y), round - length(q)), h2(id + 11.3), h2(id + 29.9));
}
float line(float d, float half1, float soft) { return smoothstep(half1 + soft, half1 - soft, abs(d)); }
vec2 spin(vec2 p, float a) { float c = cos(a); float s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
${STAR}`;
const BAKE_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** First picture: colour (its square root) and roughness. Second: how it is tilted, how deep in a groove it lies, how much of it is metal. */
const bake = (glsl) => `${TOOLS}
uniform float second;
${glsl}
void main() {
  vec2 p = frame.xy + vUv * frame.zw;
  Stuff s;
  make(p, s);
  gl_FragColor = vec4(sqrt(clamp(s.col, 0.0, 1.0)), clamp(s.rough, 0.03, 1.0));
  if (second < 0.5) return;
  Stuff o;
  float wide = max(texel * 4.0, 0.8);
  vec4 high;
  for (int i = 0; i < 4; i++) {
    make(p + (i == 0 ? vec2(texel, 0.0) : i == 1 ? vec2(0.0, texel) : i == 2 ? vec2(wide, wide * 0.6) : vec2(-wide * 0.6, -wide)), o);
    high[i] = o.high;
  }
  vec3 n = normalize(vec3((s.high - high.xy) / texel, 1.0));
  float groove = clamp(0.72 + (s.high - 0.5 * (high.z + high.w)) / wide * 1.1, 0.0, 1.0);
  gl_FragColor = vec4(n.xy * 0.5 + 0.5, groove, clamp(s.metal, 0.0, 1.0));
}`;

/** Draw surfaces: [{ targets: both pictures, z: which layer, glsl, tones, frame, res }]. All shaders are made side by side before the first is needed. */
function draw(renderer, jobs) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const square = new THREE.PlaneGeometry(2, 2);
  const was = renderer.getRenderTarget();
  const scenes = jobs.map(({ targets, glsl, tones, frame, res }) => {
    const uniforms = {
      second: { value: 0 },
      frame: { value: new THREE.Vector4(...frame) },
      texel: { value: frame[2] / res },
      tones: { value: Array.from({ length: 4 }, (_, i) => new THREE.Color(tones?.[i] ?? '#808080')) },
    };
    const quad = new THREE.Mesh(square, new THREE.ShaderMaterial({ uniforms, vertexShader: BAKE_VERTEX, fragmentShader: bake(glsl), depthTest: false, depthWrite: false, toneMapped: false }));
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    renderer.setRenderTarget(targets[0]);
    renderer.compile(scene, cam);
    return [scene, quad.material];
  });
  jobs.forEach(({ targets, z = 0 }, n) => {
    const [scene, { uniforms }] = scenes[n];
    targets.forEach((target, i) => {
      uniforms.second.value = i;
      renderer.setRenderTarget(target, z);
      renderer.render(scene, cam);
      renderer.getContext().flush(); // one by one: a graphics driver gives up on work that takes too long in one piece
    });
  });
  renderer.setRenderTarget(was);
  for (const [, material] of scenes) material.dispose();
  square.dispose();
}

// ---- how light falls ---------------------------------------------------------

const CORNER = `
attribute vec4 spot; // where, as a part of span.x cm; its number among the things that move (-1: it stands still)
uniform vec2 span;
#ifndef FLOOR
uniform vec4 where[${PARTS}], turn[${PARTS}];
int part() { return int(floor(spot.w * 32767.0 + 0.5)); }
vec3 turned(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
`;
const VERTEX = `
${CORNER}
attribute vec2 facing, cloth; // the way it faces, folded flat; its place on the surface
attribute vec4 tint, look; // colour (its square root) and how open it lies; layer, roughness, metal, how deep its relief is
attribute vec2 glow; // how strongly it shines by itself, and what kind of light that is
vec3 unfold(vec2 f) {
  vec3 n = vec3(f, 1.0 - abs(f.x) - abs(f.y));
  float t = max(-n.z, 0.0);
  n.xy -= vec2(n.x >= 0.0 ? t : -t, n.y >= 0.0 ? t : -t);
  return normalize(n);
}
varying vec3 vP, vN;
varying vec2 vUv2;
varying float vOpen;
flat varying vec4 vLook; // the same all over a piece
flat varying vec3 vPaint;
flat varying vec2 vGlow;
flat varying float vPart;
uniform float time;
invariant gl_Position; // it comes out the same in both rounds: see first
KIND_BEND
void main() {
  vPaint = tint.rgb * tint.rgb;
  vOpen = tint.a;
  vLook = vec4(floor(look.x * 255.0 + 0.5), look.y * 2.0, look.z * 2.0 - 1.0, look.w * 4.0);
  vGlow = glow;
  vUv2 = cloth * span.y;
  vP = spot.xyz * span.x;
  vN = unfold(facing);
  #ifdef BEND
    bend(vP, vN, glow);
  #endif
  vPart = -1.0;
  #ifndef FLOOR
    int i = part();
    vPart = float(i);
    if (i >= 0) {
      vP = turned(vP, turn[i]) * where[i].w + where[i].xyz;
      vN = turned(vN, turn[i]);
    }
    #ifdef UNDER
      vP.y = max(vP.y, ${GROUND.toFixed(1)}); // the feet of things reach into the floor: not here
    #endif
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
}`;

const FRAGMENT = `
precision highp float;
#ifdef FLOOR
uniform sampler2D skins, bumps;
#else
uniform sampler2DArray skins, bumps;
#endif
uniform samplerCube echo; // the room as it looks from its middle, for all that shines
uniform vec3 echoHue, from, low, high; // how bright it is now; the camera; the corners of the room
uniform vec4 lampAt[${LIGHTS}]; // where, and how big
uniform vec4 lampTo[${LIGHTS}]; // which way it shines, and the cosine of half its angle (below -1: all around)
uniform vec3 lampHue[${LIGHTS}];
uniform vec4 airAt[${LAMPS}]; // from every lamp of the room to the camera; how far that is, squared, and a little more
uniform vec3 airHue[${LAMPS}];
uniform vec3 above, below, mist;
uniform float time, haze, airy, level, plain;
uniform vec2 polish; // how much one sees in the floor of its mirror image, and of the blurred picture of the room
uniform vec3 boxAt[2], boxHalf[2];
uniform vec3 accent, hot, hottest; // what glows, and what it becomes in great heat
uniform vec4 blob[${BLOBS}]; // loose things as balls
uniform float blobPart[${BLOBS}];
uniform vec4 cut[${CUTS}]; // sheets of light: planes
uniform vec4 cutFrom[${CUTS}]; // where they start, and the cosine of half their angle
uniform vec3 cutTo[${CUTS}], cutHue[${CUTS}];
uniform float cuts; // how many there are
varying vec3 vP, vN;
varying vec2 vUv2;
varying float vOpen;
flat varying vec4 vLook;
flat varying vec3 vPaint;
flat varying vec2 vGlow;
flat varying float vPart;
#ifdef SUN
uniform highp sampler2DShadow shade; // how far it gets before it meets something
uniform mat4 sunView;
uniform vec3 sunHue, sunTo;
uniform float thick; // how much of it the air throws back
#endif
float n1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float wave(vec2 p) { vec2 i = floor(p); vec2 f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(n1(i), n1(i + vec2(1.0, 0.0)), f.x), mix(n1(i + vec2(0.0, 1.0)), n1(i + 1.0), f.x), f.y); }
float waves(vec2 p) { return 0.55 * wave(p) + 0.3 * wave(p * 2.1 + 5.0) + 0.15 * wave(p * 4.3 + 11.0); }
${STAR}
/** How far a ray runs inside the machine, before it has gone \`far\` cm. */
float inside(vec3 p, vec3 d, float far) {
  float sum = 0.0;
  vec3 e = 1.0 / (d + vec3(0.00001));
  for (int i = 0; i < 2; i++) {
    vec3 m = e * (p - boxAt[i]);
    vec3 k = abs(e) * boxHalf[i];
    vec3 a = -m - k;
    vec3 b = -m + k;
    sum += max(0.0, min(min(min(b.x, b.y), b.z), far) - max(max(max(a.x, a.y), a.z), 0.0));
  }
  return sum;
}
/** How much of the light from all around gets past the loose things nearby. */
float past(vec3 p, vec3 n) {
  float sum = 1.0;
  for (int i = 0; i < ${BLOBS}; i++) {
    float r2 = blob[i].w * blob[i].w;
    vec3 d = blob[i].xyz - p;
    float l2 = max(dot(d, d), r2);
    if (r2 > 0.0 && l2 < r2 * 30.0 && abs(vPart - blobPart[i]) > 0.5) sum *= 1.0 - 0.85 * clamp(dot(n, d) / sqrt(l2), 0.0, 1.0) * r2 / l2;
  }
  return sum;
}
/** Where a ray runs through a beam of light that comes in through a square hole: q + s * dq is between lo and hi. s from .. to, never beyond far. */
vec2 through(vec2 q, vec2 dq, vec2 lo, vec2 hi, float far) {
  vec2 e = 1.0 / (dq + vec2(0.00001));
  vec2 a = (lo - q) * e;
  vec2 b = (hi - q) * e;
  float s = max(max(min(a.x, b.x), min(a.y, b.y)), 0.0);
  return vec2(s, max(s, min(min(max(a.x, b.x), max(a.y, b.y)), far)));
}
/** The same for a slit: x + s / e is between lo and hi. */
vec2 between(float x, float e, float lo, float hi) {
  float a = (lo - x) * e;
  float b = (hi - x) * e;
  return vec2(min(a, b), max(a, b));
}
/** The same for a round one: |q + s * dq| < r. */
vec2 through(vec2 q, vec2 dq, float r, float far) {
  float a = dot(dq, dq) + 0.00001;
  float b = dot(q, dq);
  float h = b * b - a * (dot(q, q) - r * r);
  if (h <= 0.0) return vec2(0.0);
  h = sqrt(h);
  float s = max((-b - h) / a, 0.0);
  return vec2(s, max(s, min((h - b) / a, far)));
}
/** Light that the air throws towards the camera on the way there, from one lamp: it goes with the angle under which the lamp sees that way. */
float airlight(vec3 d, float far, vec4 q) {
  float b = dot(d, q.xyz);
  float c2 = q.w - b * b;
  float x = c2 + (far + b) * b;
  float k = x * inversesqrt(x * x + far * far * c2);
  float a = min(abs(k), 1.0);
  a = sqrt(1.0 - a) * (1.5708 - 0.2146 * a);
  return (k < 0.0 ? 3.1416 - a : a) * inversesqrt(c2);
}
KIND_GLSL
void main() {
  #ifdef FLOOR
    vec4 c = texture(skins, vUv2);
    vec4 b = texture(bumps, vUv2);
  #else
    vec3 uvw = vec3(vUv2, vLook.x);
    vec4 c = texture(skins, uvw);
    vec4 b = texture(bumps, uvw);
  #endif
  vec3 albedo = c.rgb * c.rgb * (vLook.z < -0.5 ? mix(vPaint, vec3(1.0), b.a) : vPaint);
  vec3 n = normalize(vN);
  float open = vOpen * (0.35 + 0.65 * b.b);
  #ifndef UNDER
    open *= past(vP, n);
  #endif
  float metal = clamp(max(vLook.z, 0.0) + b.a, 0.0, 1.0);
  float rough = clamp(c.a * vLook.y, 0.04, 1.0);
  vec3 flat3 = n;
  #ifndef UNDER // what one sees in the floor is made with less care
    vec3 dx = dFdx(vP);
    vec3 dy = dFdy(vP);
    vec2 ux = dFdx(vUv2);
    vec2 uy = dFdy(vUv2);
    vec3 py = cross(dy, n);
    vec3 px = cross(n, dx);
    vec3 T = py * ux.x + px * uy.x;
    vec3 B = py * ux.y + px * uy.y;
    float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
    vec2 bump = (b.rg * 2.0 - 1.0) * vLook.w;
    n = normalize(n + (T * bump.x + B * bump.y) * m);
  #endif

  vec3 ray = vP - from;
  float far = length(ray);
  ray /= far;
  float nv = clamp(-dot(n, ray), 0.02, 1.0);
  vec3 f0 = mix(vec3(0.045), albedo, metal);
  vec3 dull = albedo * (1.0 - metal) * 0.318;
  float a2 = rough * rough;
  vec3 light = dull * 3.14 * mix(below, above, n.y * 0.5 + 0.5) * open;

  for (int i = 0; i < ${LIGHTS}; i++) {
    vec3 hue = lampHue[i];
    if (hue.r + hue.g + hue.b <= 0.0) continue;
    vec3 L = lampAt[i].xyz - vP;
    float d2 = dot(L, L);
    float d = sqrt(d2);
    L /= d;
    float cone = lampTo[i].w < -1.0 ? 1.0 : smoothstep(lampTo[i].w, mix(lampTo[i].w, 1.0, i < ${LAMPS} ? 0.45 : 0.7), -dot(L, lampTo[i].xyz));
    float nl = dot(n, L);
    if (cone <= 0.0 || nl <= 0.0) continue;
    float e = cone * 10000.0 / (d2 + lampAt[i].w * lampAt[i].w);
    #ifndef UNDER
      if (vP.x * lampAt[i].x < 0.0 || min(abs(vP.x), abs(lampAt[i].x)) < 38.0) e *= exp(-0.11 * inside(vP + flat3 * 1.5, L, d)); // unless the machine is not between them
    #endif
    #ifdef GOBO
      if (i == 0) e *= gobo(-L); // the first lamp throws a pattern
    #endif
    #ifdef UNDER
      light += hue * e * nl * dull;
    #else
      vec3 h = normalize(L - ray);
      float a = min(1.0, a2 + 0.25 * lampAt[i].w / d); // a big lamp has a big reflection
      float nh = clamp(dot(n, h), 0.0, 1.0);
      float lh = clamp(dot(L, h), 0.0, 1.0);
      float q = nh * nh * (a * a - 1.0) + 1.0;
      light += hue * e * nl * (dull * mix(open, 1.0, 0.4) + f0 * open * min(40.0, a2 * a2 / (3.1416 * q * q * max(0.1, lh * lh) * (4.0 * rough + 2.0))));
    #endif
  }
  #ifdef SUN
  {
    float nl = -dot(n, sunTo);
    vec3 gleam = nl > 0.0 ? sunlight(vP) : vec3(0.0);
    if (gleam.r + gleam.g + gleam.b > 0.002) {
      vec3 q = (sunView * vec4(vP + flat3 * 1.5, 1.0)).xyz * 0.5 + 0.5;
      q.z -= 0.004;
      #ifdef UNDER
        light += gleam * sunHue * nl * texture(shade, q) * dull * 3.14;
      #else
        float sum = texture(shade, q);
        vec2 o = vec2(0.0010, 0.0004);
        vec2 w = vec2(0.0024, -0.0016);
        for (int i = 0; i < 4; i++) { // two rings around it, so that its edge is soft
          sum += texture(shade, vec3(q.xy + o, q.z)) + texture(shade, vec3(q.xy + w, q.z));
          o = vec2(-o.y, o.x);
          w = vec2(-w.y, w.x);
        }
        vec3 h = normalize(-sunTo - ray);
        float nh = clamp(dot(n, h), 0.0, 1.0);
        float q2 = nh * nh * (a2 * a2 - 1.0) + 1.0;
        light += gleam * sunHue * nl * sum * 0.111 * (dull * 3.14 + f0 * min(6.0, a2 * a2 / (3.14 * q2 * q2)) * open);
      #endif
    }
  }
  #endif

  // what it mirrors: the room, less what the machine hides
  vec3 back = reflect(ray, n);
  float edge = 1.0 - nv;
  edge *= edge;
  vec3 f = f0 + (max(vec3(1.0 - rough), f0) - f0) * edge * edge * (1.0 - nv);
  #ifdef FLOOR
    back.y = max(back.y, 0.02);
    vec3 e = 1.0 / (back + vec3(0.00001));
    vec3 reach = max((high - vP) * e, (low - vP) * e);
    vec3 hit = vP + back * min(min(reach.x, reach.y), reach.z);
    float hidden = exp(-0.2 * inside(vP, back, 400.0));
    vec3 seen = textureLod(echo, hit - vec3(0.0, -10.0, 20.0), 7.0 * sqrt(rough)).rgb * hidden * polish.y;
  #else
    vec3 seen = textureLod(echo, back, 7.0 * sqrt(rough)).rgb;
  #endif
  light += seen * echoHue * f * open;

  if (vGlow.x > 0.0) light += shining(vGlow, vPaint, vP, vUv2, nv, b.b);
  #ifndef UNDER
    if (cuts > 0.0) for (int i = 0; i < ${CUTS}; i++) { // where a sheet of light meets something it draws a line
      vec3 way = vP - cutFrom[i].xyz;
      float q = dot(cut[i].xyz, vP) - cut[i].w;
      float wide = 0.22 + 0.0016 * far;
      float len = length(way);
      light += cutHue[i] * (exp(-q * q / (wide * wide)) + 0.05 * exp(-abs(q) * 0.35)) * smoothstep(cutFrom[i].w - 0.01, cutFrom[i].w + 0.01, dot(way, cutTo[i]) / len) * (0.25 + 0.75 * max(0.0, -dot(flat3, way) / len)) * (0.4 + albedo * 2.0) * smoothstep(420.0, 120.0, len);
    }
  #endif
  #ifdef FLOOR
    light += ground(vP, albedo, n, ray, light);
  #endif

  light = min(light, vec3(60.0)); // a lamp in the polished brass right beside it: any brighter, and its glow would flash over the picture

  // the air between here and the camera
  float clear = 1.0;
  #ifndef UNDER // up to the floor only, which has its own
  if (haze > 0.0) {
    clear = exp(-haze * 0.0011 * far);
    light *= clear;
    vec3 air = mist;
    for (int i = 0; i < ${LAMPS}; i++) air += airHue[i] * airlight(ray, far, airAt[i]);
    #ifdef SUN
      if (plain < 0.5) air += shaft(from, ray, far) * sunHue * thick;
    #endif
    light += air * haze * airy;
  }
  // half a step of what a screen can show, up or down: no edges where the light fades away slowly
  light += (fract(dot(vP, vec3(12.71, 7.47, 31.17))) - 0.5) * (0.0004 + 0.013 * light);
  #endif
  #ifdef FLOOR
    // what is drawn below the floor shines through as far as the floor is a mirror
    gl_FragColor = vec4(light, polish.x * clear * hidden * (1.0 - smoothstep(0.1, 0.6, rough)) * (f.r + f.g + f.b) / 3.0);
  #else
    gl_FragColor = vec4(light, 1.0);
  #endif
}`;

/** What a kind of room does not say itself. */
const PLAIN_GLSL = {
  shining: 'vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) { return hue * glow.x * (glow.y > 0.5 ? level : 1.0); }',
  ground: 'vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }',
};

/**
 * GLSL for the light in the air behind a window with bars, in the wall on the left ('low') or on the right ('high').
 * z0, z1, y0, y1: its opening. across, up: how many panes. bar: half as wide as a bar. drift: which way the dust in it wanders.
 */
export const panes = ({ z0, z1, y0, y1 }, { wall, across, up, bar, drift }) => `
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.zy / sunTo.x;
    vec2 q = o.zy - lean * (o.x - ${wall}.x);
    vec2 dq = d.zy - lean * d.x;
    vec2 e = 1.0 / (dq + vec2(0.00001));
    vec2 way = between(q.y, e.y, ${y0.toFixed(1)}, ${y1.toFixed(1)});
    vec2 wide = between(q.x, e.x, ${z0.toFixed(1)}, ${z1.toFixed(1)});
    way = vec2(max(max(way.x, wide.x), 0.0), min(min(way.y, wide.y), far));
    if (way.y <= way.x) return vec3(0.0);
    const vec2 one = vec2(${((z1 - z0) / across).toFixed(2)}, ${((y1 - y0) / up).toFixed(2)});
    float sum = 0.0;
    for (int j = 0; j < ${up}; j++) { // the panes one by one: between them the bars throw their shadow into the air
      float y = ${y0.toFixed(1)} + one.y * float(j);
      vec2 row = between(q.y, e.y, y + ${bar.toFixed(1)}, y + one.y - ${bar.toFixed(1)});
      row = vec2(max(row.x, way.x), min(row.y, way.y));
      for (int i = 0; i < ${across}; i++) {
        float z = ${z0.toFixed(1)} + one.x * float(i);
        vec2 s = between(q.x, e.x, z + ${bar.toFixed(1)}, z + one.x - ${bar.toFixed(1)});
        sum += max(0.0, min(s.y, row.y) - max(s.x, row.x));
      }
    }
    vec3 m = o + d * 0.5 * (way.x + way.y);
    sum *= 0.45 + 1.1 * wave(vec2(m.z * 0.05 + time * 0.03, m.y * 0.03 ${drift} m.x * 0.03));
    return vec3(sum);
  }`;

// ---- putting it together -----------------------------------------------------

/**
 * Pieces that are drawn in one go, each with a paint of its own: first what stands still (the last one first, because walls come
 * before what is in front of them), then what moves, of that last what glows, then the bare ones, that throw no shadow.
 */
class Pile {
  constructor(layers) {
    this.layers = layers;
    this.pieces = [];
    this.count = this.corners = 0;
  }
  add(geometry, paint, matrix, part) {
    const g = geometry.index ? geometry : geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
    if (matrix) g.applyMatrix4(matrix);
    this.pieces.push([g, paint, part]);
    this.count += g.attributes.position.count;
    this.corners += g.index.count;
  }
  /**
   * One geometry of all. `open(x, y, z, nx, ny, nz)` says how open a spot lies. A corner takes 28 bytes instead of the usual 72 and
   * equal ones become one, because a graphics card that is full fetches them from far away for every picture.
   */
  build(open) {
    const n = this.count;
    const rank = ([, paint, part]) => (part === undefined ? (paint.bare ? 3 : 0) : [].concat(paint.glow ?? 0)[0] > 0 ? 2 : 1);
    this.pieces.reverse().sort((a, b) => rank(a) - rank(b));
    const upTo = (r) => this.pieces.reduce((sum, o) => sum + (rank(o) < r ? o[0].index.count : 0), 0);
    const [dull, solid] = [upTo(2), upTo(3)];
    const [spot, faces, cloth] = [3, 3, 2].map((size) => new Float32Array(n * size));
    const index = new Uint32Array(this.corners);
    const words = new Uint32Array(n * WORDS); // of a corner: where (2), which way it faces, its place on the surface, colour, looks, glow
    const [bytes, shorts, whole] = [new Uint8Array(words.buffer), new Int16Array(words.buffer), new Uint16Array(words.buffer)];
    const byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
    const c = new THREE.Color();
    const span = [1, 1]; // the farthest corner from the middle (cm), the farthest place on a surface (tiles)
    let v = 0;
    let w = 0;
    for (const [g, paint, part] of this.pieces) {
      const { position: p, normal, uv } = g.attributes;
      const layer = Math.max(0, this.layers.findIndex((l) => l.name === paint.skin));
      const tile = this.layers[layer]?.tile ?? 50;
      const [glow, kind] = [].concat(paint.glow ?? 0, 0).map(THREE.DataUtils.toHalfFloat);
      const { array: ix } = g.index;
      for (let i = 0; i < ix.length; i++) index[w + i] = ix[i] + v;
      w += ix.length;
      c.set(paint.color ?? '#ffffff');
      const rgb = [c.r, c.g, c.b].map((x) => byte(Math.sqrt(x)));
      const looks = [layer, byte((paint.rough ?? 1) / 2), byte(((paint.dye ? -1 : paint.metal ?? 0) + 1) / 2), byte((paint.relief ?? 1) / 4)];
      const s = paint.raw ? 1 : ((paint.scale ?? 1) * TILE) / tile;
      const [turnU, turnV] = paint.upright ? [1, 0] : [0, 1];
      let [u0, v0] = [0, 0];
      if (!paint.raw && !paint.fixed) { // no two boards show the same knots
        [u0, v0] = [Infinity, Infinity];
        for (let i = 0; i < p.count; i++) { u0 = Math.min(u0, uv.getX(i)); v0 = Math.min(v0, uv.getY(i)); }
        [u0, v0] = [Math.floor(u0 * s) / s, Math.floor(v0 * s) / s]; // whole tiles away, so that the numbers stay small
      }
      const shift = paint.raw || paint.fixed ? 0 : (this.pieces.length * 0.37 + v * 0.013) % 1;
      for (let i = 0; i < p.count; i++, v++) {
        const [q, k] = [v * 3, v * WORDS];
        for (let j = 0; j < 3; j++) { spot[q + j] = p.getComponent(i, j); faces[q + j] = normal.getComponent(i, j); }
        const [a, b] = [(uv.getX(i) - u0) * s, (uv.getY(i) - v0) * s];
        cloth[v * 2] = (turnU ? b : a) + shift;
        cloth[v * 2 + 1] = turnV * b - turnU * a + shift;
        span[0] = Math.max(span[0], Math.abs(spot[q]), Math.abs(spot[q + 1]), Math.abs(spot[q + 2]));
        span[1] = Math.max(span[1], Math.abs(cloth[v * 2]), Math.abs(cloth[v * 2 + 1]));
        shorts[k * 2 + 3] = part ?? -1;
        bytes.set(rgb, (k + 4) * 4);
        bytes[(k + 4) * 4 + 3] = part === undefined ? byte(open(spot, faces, q)) : 255;
        bytes.set(looks, (k + 5) * 4);
        whole[(k + 6) * 2] = glow;
        whole[(k + 6) * 2 + 1] = kind;
      }
      g.dispose();
    }
    for (let i = 0; i < n; i++) {
      const [q, k] = [i * 3, i * WORDS * 2];
      for (let j = 0; j < 3; j++) shorts[k + j] = Math.round((spot[q + j] / span[0]) * 32767);
      // a direction as a spot on an octahedron that has been folded flat
      const [x, y, z] = [faces[q], faces[q + 1], faces[q + 2]];
      const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
      const [a, b] = [x / sum, y / sum];
      const [fx, fy] = z >= 0 ? [a, b] : [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
      shorts[k + 4] = Math.round(fx * 32767);
      shorts[k + 5] = Math.round(fy * 32767);
      shorts[k + 6] = Math.round((cloth[i * 2] / span[1]) * 32767);
      shorts[k + 7] = Math.round((cloth[i * 2 + 1] / span[1]) * 32767);
    }
    const count = weld(words, index);
    const g = new THREE.BufferGeometry();
    const take = (from, len, Type, size, normal) => {
      const out = new Uint32Array(count * len);
      for (let i = 0; i < count; i++) for (let j = 0; j < len; j++) out[i * len + j] = words[i * WORDS + from + j];
      return new Type(Type === THREE.BufferAttribute ? new Int16Array(out.buffer) : out.buffer, size, normal);
    };
    g.setAttribute('spot', take(0, 2, THREE.Int16BufferAttribute, 4, true));
    g.setAttribute('facing', take(2, 1, THREE.Int16BufferAttribute, 2, true));
    g.setAttribute('cloth', take(3, 1, THREE.Int16BufferAttribute, 2, true));
    g.setAttribute('tint', take(4, 1, THREE.Uint8BufferAttribute, 4, true));
    g.setAttribute('look', take(5, 1, THREE.Uint8BufferAttribute, 4, true));
    g.setAttribute('glow', take(6, 1, THREE.Float16BufferAttribute, 2, false));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), span[0] * 2);
    g.userData = { dull, solid, span: new THREE.Vector2(...span) };
    this.pieces = [];
    return g;
  }
}
/** Corners that are the same become one: moves them together in `words`, corrects the index, returns how many there are. */
function weld(words, index) {
  const n = words.length / WORDS;
  const mask = 2 ** Math.ceil(Math.log2(n * 2 + 2)) - 1;
  const seen = new Int32Array(mask + 1).fill(-1);
  const now = new Uint32Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const from = i * WORDS;
    let h = 0;
    for (let j = 0; j < WORDS; j++) { h = Math.imul(h ^ words[from + j], 0x9e3779b1); h ^= h >>> 15; }
    for (h &= mask; ; h = (h + 1) & mask) {
      const k = seen[h];
      if (k < 0) {
        seen[h] = count;
        words.copyWithin(count * WORDS, from, from + WORDS);
        now[i] = count++;
        break;
      }
      let j = 0;
      while (j < WORDS && words[k * WORDS + j] === words[from + j]) j++;
      if (j === WORDS) { now[i] = k; break; }
    }
  }
  for (let i = 0; i < index.length; i++) index[i] = now[index[i]];
  return count;
}

/** How crowded the room is, in blocks of CELL cm: spots near things get less of the light that comes from everywhere. */
class Crowd {
  constructor([x0, y0, z0], [x1, y1, z1]) {
    this.low = [x0, y0, z0];
    this.n = [x1 - x0, y1 - y0, z1 - z0].map((d) => Math.ceil(d / CELL) + 2);
    this.full = new Float32Array(this.n[0] * this.n[1] * this.n[2]);
  }
  cell(x, y, z) {
    const [a, b, c] = [Math.floor((x - this.low[0]) / CELL) + 1, Math.floor((y - this.low[1]) / CELL) + 1, Math.floor((z - this.low[2]) / CELL) + 1];
    const [X, Y, Z] = this.n;
    return a < 0 || b < 0 || c < 0 || a >= X || b >= Y || c >= Z ? -1 : a + X * (b + Y * c);
  }
  /** Triangles of a piece fill the blocks that they run through. */
  fill(g) {
    const p = g.attributes.position;
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
      const A = [p.getX(a), p.getY(a), p.getZ(a)];
      const u = [p.getX(b) - A[0], p.getY(b) - A[1], p.getZ(b) - A[2]];
      const w = [p.getX(c) - A[0], p.getY(c) - A[1], p.getZ(c) - A[2]];
      const steps = Math.min(40, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...w)) / CELL));
      for (let s = 0; s <= steps; s++) for (let t = 0; t <= steps - s; t++) {
        const [k, l] = steps ? [s / steps, t / steps] : [1 / 3, 1 / 3];
        const at = this.cell(A[0] + u[0] * k + w[0] * l, A[1] + u[1] * k + w[1] * l, A[2] + u[2] * k + w[2] * l);
        if (at >= 0) this.full[at] = 1;
      }
    }
  }
  block([x, y, z], [a, b, c]) {
    for (let i = x - a; i <= x + a; i += CELL) for (let j = y - b; j <= y + b; j += CELL) for (let k = z - c; k <= z + c; k += CELL) {
      const at = this.cell(i, j, k);
      if (at >= 0) this.full[at] = 1;
    }
  }
  blur(times = 2) {
    const [X, Y, Z] = this.n;
    let { full } = this;
    for (let n = 0; n < times; n++) {
      for (const [step, len] of [[1, X], [X, Y], [X * Y, Z]]) {
        const out = new Float32Array(full.length);
        for (let i = 0; i < full.length; i++) {
          const k = Math.floor(i / step) % len;
          out[i] = (full[i] * 2 + (k > 0 ? full[i - step] : 0) + (k < len - 1 ? full[i + step] : 0)) / 4;
        }
        full = out;
      }
    }
    this.full = full;
  }
  get(x, y, z) {
    const [a, b, c] = [(x - this.low[0]) / CELL + 0.5, (y - this.low[1]) / CELL + 0.5, (z - this.low[2]) / CELL + 0.5];
    const [i, j, k] = [Math.floor(a), Math.floor(b), Math.floor(c)];
    const [X, Y, Z] = this.n;
    if (i < 0 || j < 0 || k < 0 || i >= X - 1 || j >= Y - 1 || k >= Z - 1) return 0;
    const [u, v, w] = [a - i, b - j, c - k];
    const { full } = this;
    const at = i + X * (j + Y * k);
    const row = (o) => full[o] * (1 - u) + full[o + 1] * u;
    return (row(at) * (1 - v) + row(at + X) * v) * (1 - w) + (row(at + X * Y) * (1 - v) + row(at + X * Y + X) * v) * w;
  }
}

/** A flat grid of w × h cm whose cells know how dark it is there. It faces +z, its uv run over it in cm / TILE. */
export function sheet(w, h, cell) {
  const g = new THREE.PlaneGeometry(w, h, Math.ceil(w / cell), Math.ceil(h / cell));
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / TILE, (uv.getY(i) * h) / TILE);
  return g;
}

export class Shell {
  /** size: { x: half its width, back, front, top }; skins: [{ name, tile: cm, glsl, tones }]; floor: { glsl, tones }; glsl: { help, shining, ground, sun, gobo, bend }; sun: { to, k, color, air: how much of it one sees on its way, start } */
  constructor(view, { size, skins, floor, glsl = {}, sun = null }) {
    this.view = view;
    this.size = size;
    this.skins = skins;
    this.floor = floor;
    this.glsl = { ...PLAIN_GLSL, ...glsl };
    this.sun = sun;
    this.pile = new Pile(skins);
    this.low = [-size.x, GROUND, size.back];
    this.high = [size.x, size.top, size.front];
    this.crowd = new Crowd(this.low, this.high);
    for (const [at, half] of MACHINE) this.crowd.block(at, half);
    this.parts = 0;
  }

  /** Something that stands still. paint: { skin, color, rough, metal, relief, glow: k or [k, kind], scale, upright: its grain runs up, dye: the color leaves metal in the surface as it is, bare: it throws no shadow and does not darken what is near, fixed: its surface begins at 0, 0, for one that is a picture }. */
  add(geometry, paint, matrix = null) {
    this.pile.add(geometry, paint, matrix);
    if (!paint.bare) this.crowd.fill(geometry);
  }
  /** Several things that belong together and stand still: pieces [[geometry, paint, where in the whole?], ...], and where the whole stands. */
  lay(pieces, matrix = null) {
    for (const [g, paint, own] of pieces) this.add(g, paint, own && matrix ? matrix.clone().multiply(own) : own || matrix);
  }
  /** Something that moves: pieces [[geometry, paint, matrix?], ...] around its own middle. Returns its number. */
  part(pieces) {
    if (this.parts >= PARTS) throw new Error(`a room can move ${PARTS} things`);
    for (const [g, paint, m] of pieces) this.pile.add(g, paint, m, this.parts);
    return this.parts++;
  }

  /** What the surfaces are drawn into. */
  pictures() {
    const { quality, anisotropy } = this.view;
    // finer than the screen can show from the player's seat would only fill the graphics card
    const res = quality.texRes === 1024 && innerHeight * quality.dpr < 1300 ? 768 : Math.min(1024, quality.texRes);
    const wide = Math.min(2 * quality.texRes, 2048);
    const options = { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(4, anisotropy) };
    this.layers = [0, 1].map(() => new THREE.WebGLArrayRenderTarget(res, res, this.skins.length, options));
    this.ground = [0, 1].map(() => new THREE.WebGLRenderTarget(wide, wide, { ...options, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }));
  }
  /** Draw the surfaces, or draw them again when the graphics card has lost them. */
  bake() {
    const { x, back, front } = this.size;
    // What is the same all over a triangle is to come from its first corner: by default it is the last, for which graphics cards
    // by Apple have to be given all triangles anew in every picture. All three say the same anyway.
    const first = this.view.renderer.getContext().getExtension('WEBGL_provoking_vertex');
    first?.provokingVertexWEBGL(first.FIRST_VERTEX_CONVENTION_WEBGL);
    draw(this.view.renderer, [
      ...this.skins.map((s, z) => ({ ...s, targets: this.layers, z, frame: [0, 0, s.tile, s.tile], res: this.layers[0].width })),
      { ...this.floor, targets: this.ground, frame: [-x, -front, 2 * x, front - back], res: this.ground[0].width },
    ]);
  }

  /** Make the meshes. */
  build(group, floorTint = '#ffffff') {
    const { size, crowd } = this;
    crowd.blur();
    const open = (p, n, i) => {
      const [x, y, z, a, b, c] = [p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]];
      let sum = 0;
      for (const [d, k] of [[7, 0.9], [16, 1], [30, 1]]) sum += k * crowd.get(x + a * d, y + b * d, z + c * d);
      const edge = (d) => 1 - 0.45 * Math.exp(-Math.max(0, d) / 16); // corners of the room are dark as well
      const corner = (Math.abs(a) > 0.7 ? 1 : edge(size.x - Math.abs(x))) * (Math.abs(b) > 0.7 ? 1 : edge(y - GROUND) * edge(size.top - y)) * (Math.abs(c) > 0.7 ? 1 : edge(z - size.back) * edge(size.front - z));
      return corner / (1 + 1.5 * sum);
    };
    this.pictures();
    const lamps = (n, make) => Array.from({ length: n }, make);
    const v3 = (a) => new THREE.Vector3(...a);
    this.uniforms = {
      echo: { value: null },
      echoHue: { value: new THREE.Color(0, 0, 0) },
      from: { value: new THREE.Vector3() },
      low: { value: v3(this.low) },
      high: { value: v3(this.high) },
      lampAt: { value: lamps(LIGHTS, () => new THREE.Vector4(0, 0, 0, 1)) },
      lampTo: { value: lamps(LIGHTS, () => new THREE.Vector4(0, -1, 0, -2)) },
      lampHue: { value: lamps(LIGHTS, () => new THREE.Color(0, 0, 0)) },
      above: { value: new THREE.Color() },
      below: { value: new THREE.Color() },
      mist: { value: new THREE.Color() },
      accent: { value: new THREE.Color() },
      hot: { value: new THREE.Color() },
      hottest: { value: new THREE.Color() },
      time: { value: 0 },
      haze: { value: 0 },
      airy: { value: 1 }, // how much of the light hangs in the haze, see enough() in room.js
      level: { value: 1 },
      plain: { value: 0 },
      polish: { value: new THREE.Vector2(0, 1) },
      airAt: { value: lamps(LAMPS, () => new THREE.Vector4()) },
      airHue: { value: lamps(LAMPS, () => new THREE.Color(0, 0, 0)) },
      boxAt: { value: MACHINE.map(([at]) => v3(at)) },
      boxHalf: { value: MACHINE.map(([, half]) => v3(half)) },
      ...(this.sun ? { shade: { value: null }, sunView: { value: new THREE.Matrix4() }, sunHue: { value: new THREE.Color() }, sunTo: { value: v3(this.sun.to).normalize() }, thick: { value: 0.0035 * (this.sun.air ?? 1) } } : {}),
      blob: { value: lamps(BLOBS, () => new THREE.Vector4()) },
      blobPart: { value: lamps(BLOBS, () => -1) },
      cut: { value: lamps(CUTS, () => new THREE.Vector4()) },
      cutFrom: { value: lamps(CUTS, () => new THREE.Vector4()) },
      cutTo: { value: lamps(CUTS, () => new THREE.Vector3()) },
      cutHue: { value: lamps(CUTS, () => new THREE.Color(0, 0, 0)) },
      cuts: { value: 0 },
      where: { value: lamps(PARTS, () => new THREE.Vector4(0, 0, 0, 1)) },
      turn: { value: lamps(PARTS, () => new THREE.Quaternion()) },
    };
    const kindly = `${this.glsl.help ?? ''}\n${this.glsl.shining}\n${this.glsl.ground}\n${this.sun ? this.glsl.sun : ''}\n${this.glsl.gobo ?? ''}`;
    const { where, turn, from, haze: air, polish: gloss, ...most } = this.uniforms;
    const material = (textures, own, defines = {}) => new THREE.ShaderMaterial({
      vertexShader: VERTEX.replace('KIND_BEND', this.glsl.bend ?? ''),
      fragmentShader: FRAGMENT.replace('KIND_GLSL', kindly),
      defines: { ...defines, ...(this.sun ? { SUN: 1 } : {}), ...(this.glsl.gobo ? { GOBO: 1 } : {}), ...(this.glsl.bend ? { BEND: 1 } : {}) },
      uniforms: { ...most, from, haze: air, polish: gloss, skins: { value: textures[0].texture }, bumps: { value: textures[1].texture }, ...own },
      toneMapped: false,
    });
    const mesh = (g, m, order) => {
      m.uniforms.span = { value: g.userData.span };
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.renderOrder = order; // after the machine, which hides much of it
      group.add(o);
      return o;
    };
    const ground = new Pile([]);
    const plane = sheet(2 * size.x, size.front - size.back, FLOOR_CELL).rotateX(-Math.PI / 2).translate(0, GROUND, (size.front + size.back) / 2);
    const { uv } = plane.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * TILE) / (2 * size.x), (uv.getY(i) * TILE) / (size.front - size.back));
    ground.add(plane, { raw: true, ...this.floor.paint, color: floorTint });
    const things = this.pile.build(open);
    this.things = mesh(things, material(this.layers, { where, turn }), 3);
    this.meshes = [this.things, mesh(ground.build(open), material(this.ground, {}, { FLOOR: 1 }), 5)];
    // a round before that only notes how far everything is (a hair further, to be safe): then nothing is painted that hides behind something else
    const { vertexShader, defines, uniforms } = this.things.material;
    this.first = mesh(things, new THREE.ShaderMaterial({ vertexShader, defines, uniforms, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), 2);
    this.first.layers.set(2); // in the mirror of the ball it would not pay
    if (this.floor.mirror) {
      const [, floor] = this.meshes;
      Object.assign(floor.material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
      // seen from below the floor, which is the same as upside down from above; the haze is up to the floor
      this.fromBelow = new THREE.Vector3();
      const own = new THREE.BufferGeometry(); // the same corners, but not always all of them
      Object.assign(own, { index: things.index, attributes: things.attributes, userData: things.userData });
      this.below = mesh(own, material(this.layers, { where, turn, from: { value: this.fromBelow } }, { UNDER: 1 }), 4);
      this.below.scale.y = -1;
      this.below.position.y = 2 * GROUND;
      this.below.layers.set(2); // the ball need not see it
      this.meshes.push(this.below);
    }
  }
  /** Where the camera is, and how steeply it looks down (0 .. 1). */
  look(p, down = 0) {
    const { from, lampAt, lampTo, lampHue, airAt, airHue, polish } = this.uniforms;
    from.value.copy(p);
    for (let i = 0; i < LAMPS; i++) {
      const l = lampAt.value[i];
      const a = airAt.value[i].set(p.x - l.x, p.y - l.y, p.z - l.z, 0);
      a.w = a.x * a.x + a.y * a.y + a.z * a.z + l.w * l.w + 60;
      airHue.value[i].copy(lampHue.value[i]).multiplyScalar(lampTo.value[i].w < -1 ? 1.6 : 0.6);
    }
    if (!this.below?.visible) return;
    this.fromBelow.set(p.x, 2 * GROUND - p.y, p.z);
    // from above one sees little more in a floor than what shines: only that is drawn, and the blurred picture stands in for the rest
    polish.value.y = Math.max(0, Math.min(0.6, (down - 0.55) * 6));
    this.below.geometry.setDrawRange(down > 0.65 ? this.things.geometry.userData.dull : 0, Infinity);
  }
  /** On a slow machine the floor makes do with the blurred picture of the room, taken from its middle. */
  spare(on) {
    this.first.visible = this.view.quality.smooth; // phones find out by themselves what is hidden
    if (!this.below) return;
    this.below.visible = !on;
    this.uniforms.polish.value.set(on ? 0 : 1, on ? 1 : this.uniforms.polish.value.y);
  }

  /** What stands in the way of the light from outside: one picture of how far it gets, of all that is not `bare`. Drawn again while something moves. */
  shadow() {
    const { renderer } = this.view;
    const { geometry } = this.things;
    const { scene, cam } = (this.caster ||= this.casting());
    const was = renderer.getRenderTarget();
    geometry.setDrawRange(0, geometry.userData.solid);
    renderer.setRenderTarget(this.shade);
    renderer.render(scene, cam);
    renderer.setRenderTarget(was);
    geometry.setDrawRange(0, Infinity);
  }
  casting() {
    const { sunTo, sunView, shade, where, turn } = this.uniforms;
    const res = Math.min(1024, this.view.quality.texRes);
    const depth = new THREE.DepthTexture(res, res);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter; // the card itself softens the edge
    this.shade = new THREE.WebGLRenderTarget(res, res, { depthTexture: depth });
    shade.value = depth;
    const scene = new THREE.Scene();
    const put = (g, extra = {}) => {
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
        side: THREE.DoubleSide, colorWrite: false, toneMapped: false, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
        vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', ...extra,
      }));
      o.frustumCulled = false;
      scene.add(o);
      return o;
    };
    const { geometry } = this.things;
    put(geometry, {
      uniforms: { where, turn, span: { value: geometry.userData.span } },
      vertexShader: `${CORNER}
        void main() {
          vec3 p = spot.xyz * span.x;
          int i = part();
          if (i >= 0) p = turned(p, turn[i]) * where[i].w + where[i].xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
    });
    for (const [at, half] of MACHINE) put(new THREE.BoxGeometry(...half.map((x) => 2 * x))).position.set(...at);
    const mid = new THREE.Vector3(0, (GROUND + this.size.top) / 2, (this.size.back + this.size.front) / 2);
    const cam = new THREE.OrthographicCamera(-230, 230, 230, -230, 300 - (this.sun.start ?? 299), 620); // start: a roof without a real hole in it must not be in the way
    cam.position.copy(mid).addScaledVector(sunTo.value, -300);
    cam.lookAt(mid);
    cam.updateMatrixWorld();
    sunView.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return { scene, cam };
  }

  dispose() {
    for (const m of [...this.meshes, this.first]) { m.geometry.dispose(); m.material.dispose(); }
    for (const t of [...this.layers, ...this.ground]) t.dispose();
    for (const o of this.caster?.scene.children ?? []) { o.geometry.dispose(); o.material.dispose(); }
    this.shade?.depthTexture.dispose();
    this.shade?.dispose();
  }
}
