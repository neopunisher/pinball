// Light that one sees on its way through the air: laser beams, the cones of lamps, sheets of light, and what they do where they
// arrive. All beams of one Beams are a single mesh, drawn in one go; so are all lights of one Wash.
//
//   const b = new Beams(view, 24);  parent.add(b.mesh);
//   new Beams(view, 24, { low, high, boxes: [[middle, half its size] ×2] })   beams in a room with a machine in it: they grow soft
//                                                where they meet a wall or the machine, and pale where they cross the view of its playfield
//                                                or its display (the front of the second box)
//   b.laser(i, from, to, color, k, core, glow)   a thin beam: k how bright, core and glow how thick (cm)
//   b.cone(i, from, to, color, k, r0, r1, ends)  the light of a lamp, r0 wide where it starts and r1 at its end; from `ends` (0.6) of its way on it fades
//   b.dot(i, at, color, k, core, glow)           the bright speckled spot where a beam arrives; core 0: only its glow
//   b.sheet(i, from, to, wide, color, k)         a sheet of light: a triangle from `from` to the line to - wide ... to + wide
//   b.hide(i)                                    beams stay as they are until they are set or hidden
//   b.update(t, haze)                            once a frame. haze 0..1: how much there is in the air to light up
//   const w = new Wash(view, 24);  view.tableRoot.add(w.mesh);
//   w.line(i, from, to, color, k)                the light of a beam on the painted playfield below it, and its mirror image in the lacquer
//   w.curtain(i, from, to, high, color, k)       the same for an upright sheet of light
//   w.pool(i, at, r, color, k, turn)             light broken by a crystal, r cm around it
//   w.hide(i)  w.update(t)
//   b.dispose()  w.dispose()                     (whatever is under view.tableRoot is disposed with the table)
//
// Positions are Vector3 in the coordinates of the mesh's parent, colours THREE.Color. Nothing is created after the constructor.
import * as THREE from 'three';

const N = 32; // cells along each side of the block of haze

/** Haze: a little block of clouds that repeats in every direction. */
export function clouds() {
  const data = new Uint8Array(N ** 3);
  let seed = 7;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const sum = new Float32Array(N ** 3);
  for (const [cells, k] of [[4, 0.5], [8, 0.3], [16, 0.2]]) {
    const dots = Float32Array.from({ length: cells ** 3 }, random);
    const at = (x, y, z) => dots[(x % cells) + cells * ((y % cells) + cells * (z % cells))];
    const step = N / cells;
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const [a, b, c] = [x / step, y / step, z / step];
      const [X, Y, Z] = [Math.floor(a), Math.floor(b), Math.floor(c)];
      const [u, v, w] = [a - X, b - Y, c - Z].map((t) => t * t * (3 - 2 * t));
      const row = (dy, dz) => at(X, Y + dy, Z + dz) * (1 - u) + at(X + 1, Y + dy, Z + dz) * u;
      sum[i] += k * ((row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w);
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = 255 * Math.min(1, Math.max(0, (sum[i] - 0.2) / 0.6));
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RedFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** One flat square with corners x 0..1, y -1..1, and what is different in each of its copies. */
function copies(max, shape) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of Object.entries(shape)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
  }
  g.instanceCount = max;
  return g;
}
/** Both kinds of light keep their copies the same way: [from], [to], [hue], [how], and send them to the card when something changed. */
class Lights {
  constructor(max, shape, material) {
    this.mesh = new THREE.Mesh(copies(max, shape), material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.max = max;
  }
  put(i, from, to, color, k, a, b, kind) {
    const { from: f, to: t, hue, how } = this.mesh.geometry.attributes;
    f.setXYZ(i, from.x, from.y, from.z);
    t.setXYZ(i, to.x, to.y, to.z);
    hue.setXYZ(i, color.r, color.g, color.b);
    how.setXYZW(i, k, a, b, kind);
    this.fresh = true;
  }
  hide(i) {
    const { how } = this.mesh.geometry.attributes;
    if (!how.getX(i)) return;
    how.setX(i, 0);
    this.fresh = true;
  }
  /** Send what has changed. With no light at all there is nothing to draw. */
  send() {
    if (!this.fresh) return;
    this.fresh = false;
    const { attributes } = this.mesh.geometry;
    for (const name in attributes) if (name !== 'position') attributes[name].needsUpdate = true;
    let any = false;
    for (let i = 0; i < this.max && !any; i++) any = attributes.how.getX(i) > 0;
    this.mesh.visible = any;
  }
  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const BEAM_VERTEX = `
attribute vec3 from, to, hue, wide;
attribute vec4 how; // strength, two sizes, kind: 0 .. 0.4 cone (0.4 * ends), 1 laser, 2 dot, 3 sheet
uniform float pixel; // how high one pixel is, 1 cm in front of the camera
varying vec3 at; // along, across, length: cm
varying vec3 place, colour;
varying vec4 sort;
varying float fine; // cm in a pixel here
varying float toward; // how much of the light that dust throws on comes this way
#ifdef ROOM
varying vec3 eye;
#endif
void main() {
  #ifdef ROOM
    eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #endif
  colour = hue;
  sort = how;
  vec3 a = (modelViewMatrix * vec4(from, 1.0)).xyz;
  vec3 way = (modelViewMatrix * vec4(to, 1.0)).xyz - a;
  float len = length(way);
  vec3 dir = len > 0.001 ? way / len : vec3(1.0, 0.0, 0.0);
  vec3 p;
  if (how.w > 2.5) {
    vec3 out3 = (modelViewMatrix * vec4(wide, 0.0)).xyz;
    p = a + (way + out3 * position.y) * position.x;
    at = vec3(position.x * len, position.y, len);
    vec3 flat3 = normalize(cross(way, out3));
    toward = 0.35 / max(0.16, abs(dot(flat3, normalize(p))));
    place = from + (to - from + wide * position.y) * position.x;
  } else {
    // a strip that always turns its face to the camera
    vec3 side = len > 0.001 ? cross(dir, a) : vec3(0.0, 1.0, 0.0);
    side = dot(side, side) > 0.000001 ? normalize(side) : vec3(0.0, 1.0, 0.0);
    float past = how.w < 0.5 ? 0.0 : how.z; // the glow is round at the ends
    float along = mix(-past, len + past, position.x);
    float across = position.y * (how.w < 0.5 ? mix(how.y, how.z, position.x) : how.z);
    p = a + dir * along + side * across;
    if (how.w > 1.5) p -= normalize(p) * how.z * 0.6; // in front of what it lies on
    at = vec3(along, across, len);
    place = from + (len > 0.001 ? (to - from) * (along / len) : vec3(0.0)) + across * (side * mat3(modelViewMatrix));
    toward = 0.75 + 1.6 * pow(max(0.0, 0.5 - 0.5 * dot(dir, normalize(p))), 6.0);
  }
  fine = max(0.0001, -p.z * pixel);
  gl_Position = how.x > 0.0 ? projectionMatrix * vec4(p, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
}`;

const BEAM_FRAGMENT = `
uniform sampler3D air;
uniform float time, haze, plain;
varying vec3 at, place, colour;
varying vec4 sort;
varying float fine, toward;
#ifdef ROOM
uniform vec3 low, high, boxAt[2], boxHalf[2];
uniform vec2 table;
varying vec3 eye;
#endif
float cloud(vec3 p, float size) { return texture(air, p / size + time * vec3(0.011, -0.007, 0.009)).r; }
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  float k = sort.x;
  #ifdef ROOM
    if (sort.w < 0.5 || sort.w > 2.5) {
      vec3 w = min(place - low, high - place);
      float room = min(w.x, min(w.y, w.z)) + 2.0;
      for (int i = 0; i < 2; i++) room = min(room, length(max(abs(place - boxAt[i]) - boxHalf[i], 0.0)));
      k *= smoothstep(0.0, sort.w < 0.5 ? 16.0 : 5.0, room);
    }
    vec3 ray = place - eye;
    if (place.y > 0.0 && ray.y < 0.0) {
      vec2 q = abs(eye.xz - ray.xz * (eye.y / ray.y)) / table;
      k *= mix(0.16, 1.0, smoothstep(0.9, 1.15, max(q.x, q.y)));
    }
    float front = boxAt[1].z + boxHalf[1].z;
    if (place.z > front && ray.z < 0.0) {
      vec2 q = abs(eye.xy + ray.xy * ((front - eye.z) / ray.z) - boxAt[1].xy) / boxHalf[1].xy;
      k *= mix(0.2, 1.0, smoothstep(0.9, 1.15, max(q.x, q.y)));
    }
  #endif
  vec3 light;
  if (sort.w < 0.5) { // the cone of a lamp: wider and thinner the further it gets
    float far = clamp(at.x / at.z, 0.0, 1.0);
    float r = mix(sort.y, sort.z, far);
    float edge = clamp(1.0 - at.y * at.y / (r * r), 0.0, 1.0);
    float smoke = cloud(place, 90.0);
    if (plain < 0.5) smoke = smoke * 0.6 + 0.6 * cloud(place * vec3(1.0, 0.7, 1.0) + 40.0, 23.0) * smoke + 0.1;
    float thin = sort.y / r;
    float body = edge * sqrt(edge) * 0.55 + 0.6 * exp(-at.y * at.y / (r * r * 0.05)); // as thick as a round thing is, and brighter along its middle
    light = colour * k * toward * (0.15 + haze) * body * (0.45 + 1.1 * smoke) * mix(thin, sqrt(thin), 0.5) * smoothstep(1.0, min(0.99, sort.w * 2.5), far);
  } else if (sort.w < 1.5) { // a laser: a core that is white from sheer brightness, and the glow of the air around it
    float past = max(0.0, max(-at.x, at.x - at.z));
    float q = length(vec2(past, at.y));
    float core = max(sort.y, 0.8 * fine);
    float smoke = cloud(place, sort.z * 9.0);
    float dust = 0.0;
    if (plain < 0.5) {
      float speck = cloud(place * 1.7 + 3.0, sort.z * 1.3) * cloud(place, sort.z * 3.1);
      dust = smoothstep(0.42, 0.72, speck);
    }
    float edge = clamp(1.0 - q / sort.z, 0.0, 1.0);
    float glow = edge * edge * (0.05 + 0.24 / (1.0 + pow(q / (3.0 * sort.y + 0.5 * fine), 2.0)));
    float line = exp(-2.0 * q * q / (core * core)) * sqrt(min(1.0, 1.4 * sort.y / core));
    float shimmer = 0.55 + 0.75 * smoke + 0.9 * dust;
    light = k * toward * ((mix(colour, vec3(1.0), 0.55) * 3.2 * line + colour * 1.6 * line) * (0.65 + 0.35 * shimmer) + colour * glow * shimmer * (0.45 + 1.1 * haze));
  } else if (sort.w < 2.5) { // where it arrives: the light of a laser is grainy, as fine as the eye can see and wherever one stands, and it boils
    float q = length(at.xy) / sort.z;
    vec2 g = at.xy / (fine * 1.9);
    vec2 cell = floor(g);
    vec2 f = g - cell;
    f = f * f * (3.0 - 2.0 * f);
    float now = floor(time * 12.0) * 17.0;
    float boil = mix(mix(grain(cell + now), grain(cell + vec2(1.0, 0.0) + now), f.x), mix(grain(cell + vec2(0.0, 1.0) + now), grain(cell + 1.0 + now), f.x), f.y);
    float edge = clamp(1.0 - q, 0.0, 1.0);
    float core = sort.y > 0.0 ? exp(-pow(q * sort.z / max(sort.y, fine), 2.0)) : 0.0;
    float rays = 0.6 + 0.4 * cos(atan(at.y, at.x) * 6.0);
    light = k * (mix(colour, vec3(1.0), 0.7) * 5.0 * core + colour * edge * edge * edge * (0.45 * rays + 1.9 * boil * boil * boil * edge));
  } else { // a sheet: smoke that drifts through a plane of light
    float far = clamp(at.x / at.z, 0.0, 1.0);
    float smoke = cloud(place, 120.0) * 0.6 + cloud(place + 17.0, 43.0) * 0.4;
    float fold = plain < 0.5 ? cloud(place * 1.0 + smoke * 14.0, 19.0) : 0.5;
    float edge = smoothstep(1.0, 0.94, abs(at.y));
    light = colour * k * toward * (0.3 + haze) * (smoothstep(0.30, 0.80, smoke) * (0.25 + 1.1 * fold * fold) + 0.05) * edge * smoothstep(1.0, 0.45, far) * smoothstep(0.0, 0.03, far) / (0.35 + 1.6 * far);
  }
  gl_FragColor = vec4(light, 1.0);
}`;

/** A material that only adds light to what is behind it. */
const adding = (vertexShader, fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...extra });

export class Beams extends Lights {
  constructor(view, max, room = null) {
    const air = clouds();
    const uniforms = { air: { value: air }, time: { value: 0 }, haze: { value: 0.3 }, plain: { value: 0 }, pixel: { value: 0.001 } };
    if (room) {
      const list = (n) => ({ value: room.boxes.map((b) => new THREE.Vector3(...b[n])) });
      Object.assign(uniforms, { low: { value: new THREE.Vector3(...room.low) }, high: { value: new THREE.Vector3(...room.high) }, boxAt: list(0), boxHalf: list(1), table: { value: new THREE.Vector2(view.W / 2, view.L / 2) } });
    }
    super(max, { from: 3, to: 3, hue: 3, how: 4, wide: 3 }, adding(BEAM_VERTEX, BEAM_FRAGMENT, uniforms, room ? { defines: { ROOM: 1 } } : {}));
    this.view = view;
    this.mesh.renderOrder = 6;
    this.mesh.material.addEventListener('dispose', () => air.dispose());
  }
  laser(i, from, to, color, k = 1, core = 0.07, glow = 1.6) {
    this.put(i, from, to, color, k, core, glow, 1);
  }
  cone(i, from, to, color, k, r0, r1, ends = 0.6) {
    this.put(i, from, to, color, k, r0, r1, 0.4 * ends);
  }
  dot(i, at, color, k = 1, core = 0.16, glow = 1.6) {
    this.put(i, at, at, color, k, core, glow, 2);
  }
  sheet(i, from, to, wide, color, k) {
    this.put(i, from, to, color, k, 0, 0, 3);
    this.mesh.geometry.attributes.wide.setXYZ(i, wide.x, wide.y, wide.z);
  }
  update(t, haze = 0.3) {
    this.send();
    if (!this.mesh.visible) return;
    const { uniforms: u } = this.mesh.material;
    const { camera, renderer, quality } = this.view;
    u.time.value = t % 1000;
    u.haze.value = haze;
    u.plain.value = quality.smooth ? 0 : 1;
    u.pixel.value = 2 / (camera.projectionMatrix.elements[5] * renderer.domElement.height);
  }
}

const HOLES = 12;
const WASH_VERTEX = `
attribute vec3 from, to, hue;
attribute vec4 how; // strength, height or radius, turn, kind: 1 line, 2 curtain, 3 crystal
uniform float reach;
varying vec3 a, b, eye, spot, colour;
varying vec4 sort;
void main() {
  a = from;
  b = to;
  colour = hue;
  sort = how;
  vec2 way = to.xz - from.xz;
  float len = length(way);
  vec2 dir = len > 0.001 ? way / len : vec2(1.0, 0.0);
  float out1 = how.w > 2.5 ? how.y : reach;
  vec2 p = from.xz + dir * mix(-out1, len + out1, position.x) + vec2(-dir.y, dir.x) * out1 * position.y;
  spot = vec3(p.x, 0.045, p.y);
  eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  gl_Position = how.x > 0.0 ? projectionMatrix * modelViewMatrix * vec4(spot, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
}`;
const WASH_FRAGMENT = `
uniform sampler2D art;
uniform vec4 size; // width and length of the table, its left end and its far end
uniform vec3 holes[${HOLES}];
uniform float time, reach, gloss;
varying vec3 a, b, eye, spot, colour;
varying vec4 sort;
vec2 spin(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/** Bright seams of light, as at the bottom of a pool. */
float seams(vec2 p) {
  vec2 cell = floor(p);
  float one = 9.0;
  float two = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y));
    vec2 d = c + 0.5 + 0.42 * sin(6.2831 * spin(cell + c) + time * 0.9) - (p - cell);
    float l = dot(d, d);
    if (l < one) { two = one; one = l; } else if (l < two) two = l;
  }
  return smoothstep(0.32, 0.0, sqrt(two) - sqrt(one));
}
void main() {
  for (int i = 0; i < ${HOLES}; i++) if (length(spot.xz - holes[i].xy) < holes[i].z) discard;
  vec2 uv = vec2((spot.x - size.z) / size.x, (size.w - spot.z) / size.y);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec3 paint = texture2D(art, uv).rgb + 0.02;
  vec3 view3 = normalize(spot - eye);
  float shiny = gloss * (0.04 + 0.96 * pow(1.0 - clamp(-view3.y, 0.0, 1.0), 5.0));
  vec3 up = vec3(view3.x, -view3.y, view3.z); // the way on after the lacquer has thrown it back
  vec3 light;
  if (sort.w > 2.5) {
    vec2 p = (spot.xz - a.xz) / sort.y;
    float q = length(p);
    float c = cos(sort.z);
    float s = sin(sort.z);
    vec2 r = mat2(c, s, -s, c) * p;
    float ang = q > 0.0001 ? atan(r.y, r.x) : 0.0;
    float petal = pow(max(0.0, 0.5 + 0.5 * cos(ang * 8.0 + 2.0 * sin(q * 7.0 - time * 0.7))), 5.0);
    float web = seams(r * (5.0 - 2.0 * q)) * 0.75 + 0.35 * seams(r * 9.0 + 7.0);
    float fade = clamp(1.0 - q, 0.0, 1.0);
    vec3 split = 0.6 + 0.6 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + q * 1.5 + ang * 0.32)); // the colours of the rainbow, a little
    light = paint * mix(colour, colour * split * 1.4, 0.45) * sort.x * fade * fade * (0.35 + 2.4 * web * (0.35 + petal) + 1.3 * petal * fade);
  } else {
    vec2 way = b.xz - a.xz;
    float len = length(way);
    vec2 dir = way / max(len, 0.0001);
    vec2 off = spot.xz - a.xz;
    float s = dot(off, dir);
    float q = dot(off, vec2(-dir.y, dir.x));
    float edge = smoothstep(reach, reach * 0.4, abs(q)) * smoothstep(-reach, 0.0, s) * smoothstep(len + reach, len, s);
    if (sort.w < 1.5) {
      float h = a.y;
      float d2 = q * q + h * h;
      float e = h / d2 * (s / sqrt(d2 + s * s) + (len - s) / sqrt(d2 + (len - s) * (len - s)));
      light = paint * colour * sort.x * e * edge;
      // its mirror image: how close the ray that the lacquer throws back comes to the beam
      vec3 along = vec3(dir.x, 0.0, dir.y);
      vec3 n = cross(up, along);
      float miss = abs(dot(a - spot, n)) / max(length(n), 0.05);
      vec3 w = spot - a;
      float ua = dot(up, along);
      float t = (ua * dot(along, w) - dot(up, w)) / max(1.0 - ua * ua, 0.0025);
      float where = dot(w + up * t, along);
      float seen = smoothstep(-0.5, 0.2, where) * smoothstep(len + 0.5, len - 0.2, where);
      light += sort.x * shiny * seen * edge * (mix(colour, vec3(1.0), 0.4) * 5.0 * exp(-miss * miss * 90.0) + colour * 0.9 * exp(-miss * miss * 6.0));
    } else {
      float d2 = q * q + 0.12;
      float ends = 0.5 * (s / sqrt(d2 + 1.0 + s * s) + (len - s) / sqrt(d2 + 1.0 + (len - s) * (len - s)));
      light = paint * colour * sort.x * 0.5 * log((d2 + sort.y * sort.y) / d2) * ends * edge;
      float t = -q / (abs(dot(up.xz, vec2(-dir.y, dir.x))) < 0.001 ? 0.001 : dot(up.xz, vec2(-dir.y, dir.x)));
      vec3 hit = spot + up * t;
      float where = dot(hit.xz - a.xz, dir);
      float seen = step(0.0, t) * smoothstep(0.0, 0.3, where) * smoothstep(len, len - 0.3, where) * smoothstep(sort.y, sort.y * 0.7, hit.y);
      light += sort.x * colour * shiny * seen * edge * (1.2 + 2.0 * exp(-2.5 * max(hit.y, 0.0))); // under the table exp() would be endless, and 0 times that is no number
    }
  }
  gl_FragColor = vec4(light, 1.0);
}`;

export class Wash extends Lights {
  constructor(view, max, reach = 7) {
    const holes = Array.from({ length: HOLES }, (_, i) => {
      const o = view.dyn.sawn?.[i];
      return o ? new THREE.Vector3(o.x - view.W / 2, view.L / 2 - o.y, o.r) : new THREE.Vector3(0, 0, -1);
    });
    super(max, { from: 3, to: 3, hue: 3, how: 4 }, adding(WASH_VERTEX, WASH_FRAGMENT, {
      art: { value: view.dyn.playfield?.map ?? null },
      size: { value: new THREE.Vector4(view.W, view.L, -view.W / 2, view.L / 2) },
      holes: { value: holes },
      time: { value: 0 },
      reach: { value: reach },
      gloss: { value: view.quality.glass ? 1 : 0.35 },
    }));
    this.mesh.renderOrder = 2;
  }
  line(i, from, to, color, k = 1) {
    this.put(i, from, to, color, k, 0, 0, 1);
  }
  curtain(i, from, to, high, color, k = 1) {
    this.put(i, from, to, color, k, high, 0, 2);
  }
  pool(i, at, r, color, k = 1, turn = 0) {
    this.put(i, at, at, color, k, r, turn, 3);
  }
  update(t) {
    this.send();
    this.mesh.material.uniforms.time.value = t % 1000;
  }
}
