// Smoke: a thin fluid that the graphics card works out, and draws as a cloud with thickness. Balls plough through it, flippers
// and discs stir it, walls and bumpers stand in its way, wells drink it. It creeps to where gravity pulls, takes the light of
// the lamps below it, tears, and is gone after a while. It never hides a ball or a flipper.
//
//   view.smoke({ amount: 1, at: [20, 60], color: '#9adfff', sec: 2 })     the event 'smoke' does the same
//
//   | option | default | |
//   | --- | --- | --- |
//   | amount | 1 | 0.3: a wisp, 1: a good cloud, 2: a lot. 0: nothing yet, but everything is made ready so that the first one comes at once |
//   | at | 'all' | [x, y] on the table, or the id of a part. 'all': it rolls in over the edges from all sides |
//   | color | '#dfe4ea' | what the smoke itself is like. The light on it comes from the lamps |
//   | sec | 1 | how long it goes on coming |
//   | r | 2.5 | cm: how wide the place is that it comes from |
//   | z | 1 | how high above the playfield that is |
//   | hot | 0 | 1: it rises as far as the glass before it sinks (a chimney). 0: it creeps over the wood (dry ice) |
//   | dir, speed | 0, 0 | a jet: radians (0 is right, 1.57 up the table) and cm/s, up to 200 |
//
// Nothing of all this is there until the first smoke comes, and it rests as soon as the last has gone.
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { noise } from './flames.js';

const [WIDE, HIGH, LONG] = [64, 10.5, 116]; // cm: its space, a little larger than the playfield, as high as the glass
const CELL = 0.5; // cm
const [SOURCES, BALLS, BATS, WHIRLS] = [8, 6, 4, 6]; // how many of each can move it at the same time
const LASTS = 7; // s: after so long two thirds of it are gone. Where there is a lot of it, sooner: a volcano must not fill the whole table
const TURNS = 5; // of the pressure's calculation, two steps each
const STEPS = 18; // through the cloud
const LAMPS = 160;

const HEAD = `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  precision highp sampler3D;
  const vec2 SIZE = vec2(${WIDE}.0, ${LONG}.0);
  in vec2 vUv;`;
const FLAT = 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** What moves it: where it comes from (uFrom: x, z, r, how much a second; uBlow: its speed, height, heat), balls, flippers, whirls. */
const MOVERS = `
  uniform vec4 uFrom[${SOURCES}], uBlow[${SOURCES}];
  uniform vec4 uBall[${BALLS}], uBat[${BATS}], uWhirl[${WHIRLS}];
  uniform vec2 uBallGo[${BALLS}], uBatGo[${BATS}], uWhirlGo[${WHIRLS}];
  uniform vec4 uEdge; // over the edges: how much a second, how fast, how high, where the noise is just now
  uniform float uDt;
  uniform sampler3D uNoise;
  float spot(vec2 p, vec4 s) { vec2 d = (p - s.xy) / s.z; return exp(-dot(d, d)); }
  /** How near p is to the edge of the table, and which way is in. */
  vec3 edge(vec2 p) {
    vec2 d = vec2(29.0, 55.5) - abs(p);
    vec2 in_ = -sign(p);
    float near = min(d.x, d.y);
    float n = texture(uNoise, vec3(p * 0.02, uEdge.w)).r;
    return vec3(d.x < d.y ? vec2(in_.x, 0.0) : vec2(0.0, in_.y), exp(-near * near / 5.0) * smoothstep(0.38, 0.62, n));
  }`;

const FLOW = `${HEAD}
  ${MOVERS}
  uniform sampler2D uFlow, uDye, uPress, uWalls; // uFlow: speed across and down the table in cm/s, how high the smoke is, how hot
  uniform vec4 uPull; // where gravity draws it, and where to it rises (cm)
  out vec4 o;
  float curl(vec2 d) { return texture(uPress, vUv + d * ${CELL.toFixed(2)} / SIZE).b; }
  float restless(vec2 p) { vec4 n = texture(uNoise, vec3(p * 0.035, uEdge.w * 1.4)); return n.r + 0.55 * n.g; }
  void main() {
    vec2 p = (vUv - 0.5) * SIZE;
    vec4 f = texture(uFlow, vUv - texture(uFlow, vUv).xy * uDt / SIZE);
    float rho = texture(uDye, vUv).a;
    // small whirls that the coarse steps have rubbed out get some of their strength back
    float c = curl(vec2(0.0));
    vec2 n = vec2(abs(curl(vec2(0.0, 1.0))) - abs(curl(vec2(0.0, -1.0))), abs(curl(vec2(-1.0, 0.0))) - abs(curl(vec2(1.0, 0.0))));
    f.xy += n / (length(n) + 0.5) * c * 0.22 * uDt * 60.0 * 0.12;
    // air is never still: slow eddies as wide as a hand, or a cloud would lie there like a stain
    vec2 e = vec2(0.6, 0.0);
    f.xy += vec2(restless(p + e.yx) - restless(p - e.yx), restless(p - e.xy) - restless(p + e.xy)) * min(rho * 2.0, 1.0) * 330.0 * uDt;
    f.xy = (f.xy + uPull.xy * min(rho, 1.5) * uDt) * exp(-0.55 * uDt);

    float low = 1.1 + 1.1 * min(rho, 1.6);
    float goal = mix(uPull.w < 0.0 ? 8.6 : low, 8.8, min(1.0, f.w * 1.4));
    f.z += clamp((goal - f.z) * 1.3, -4.5, 13.0) * uDt;
    f.w *= exp(-0.75 * uDt);

    for (int i = 0; i < ${SOURCES}; i++) {
      if (uFrom[i].w <= 0.0) continue;
      float k = spot(p, uFrom[i]);
      float fresh = k * uFrom[i].w * uDt;
      f.xy = mix(f.xy, uBlow[i].xy, min(1.0, k * uDt * 14.0) * step(1.0, dot(uBlow[i].xy, uBlow[i].xy)));
      f.zw = mix(f.zw, uBlow[i].zw, fresh / (fresh + rho + 0.02));
    }
    if (uEdge.x > 0.0) {
      vec3 e = edge(p);
      f.xy = mix(f.xy, e.xy * uEdge.y, min(1.0, e.z * uDt * 5.0));
      float fresh = e.z * uEdge.x * uDt;
      f.zw = mix(f.zw, vec2(uEdge.z, 0.0), fresh / (fresh + rho + 0.02));
    }
    f.xy *= 1.0 - 0.8 * texture(uWalls, vUv).r * smoothstep(6.5, 3.5, f.z);
    for (int i = 0; i < ${BALLS}; i++) f.xy = mix(f.xy, uBallGo[i], uBall[i].w * smoothstep(1.7, 0.8, distance(p, uBall[i].xy) / uBall[i].z));
    for (int i = 0; i < ${BATS}; i++) {
      vec2 a = p - uBat[i].xy, b = uBat[i].zw;
      float t = clamp(dot(a, b) / dot(b, b), 0.0, 1.0);
      f.xy = mix(f.xy, uBatGo[i] * t, smoothstep(2.4, 0.8, distance(a, b * t)) * min(1.0, length(uBatGo[i]) * 0.02));
    }
    for (int i = 0; i < ${WHIRLS}; i++) {
      if (uWhirl[i].z <= 0.0) continue;
      vec2 d = p - uWhirl[i].xy;
      float q = length(d) / uWhirl[i].z;
      float k = smoothstep(1.0, 0.75, q) * uDt * 6.0;
      f.xy += (vec2(-d.y, d.x) * uWhirlGo[i].x * k - f.xy * 0.35 * k) - d * uWhirlGo[i].y * k / (0.25 + q);
    }
    float fast = length(f.xy);
    f.xy *= min(1.0, 220.0 / max(fast, 1.0));
    o = f;
  }`;

/** uPress: the pressure, how much more flows out of a spot than in, and how fast it turns there. */
const SPLIT = `${HEAD}
  ${MOVERS}
  uniform sampler2D uFlow, uPress;
  out vec4 o;
  vec2 at(vec2 d) { return texture(uFlow, vUv + d * ${CELL.toFixed(2)} / SIZE).xy; }
  void main() {
    vec2 p = (vUv - 0.5) * SIZE;
    vec2 r = at(vec2(1.0, 0.0)), l = at(vec2(-1.0, 0.0)), t = at(vec2(0.0, 1.0)), b = at(vec2(0.0, -1.0));
    float grow = 0.0; // fresh smoke needs room, and pushes the rest aside
    for (int i = 0; i < ${SOURCES}; i++) grow += spot(p, uFrom[i]) * min(uFrom[i].w, 12.0) * 0.55;
    if (uEdge.x > 0.0) grow += edge(p).z * uEdge.y * 0.45 - uEdge.y * 0.05 * smoothstep(0.0, 14.0, min(29.0 - abs(p.x), 55.5 - abs(p.y)));
    for (int i = 0; i < ${WHIRLS}; i++) if (uWhirl[i].z > 0.0) grow -= smoothstep(uWhirl[i].w + 1.0, 0.0, distance(p, uWhirl[i].xy)) * uWhirlGo[i].y * 1.5;
    o = vec4(texture(uPress, vUv).r * 0.9, (r.x - l.x + t.y - b.y) / ${(2 * CELL).toFixed(2)} - grow, (r.y - l.y - t.x + b.x) / ${(2 * CELL).toFixed(2)}, 0.0);
  }`;
/** Two turns of the calculation at once. */
const PRESS = `${HEAD}
  uniform sampler2D uPress;
  out vec4 o;
  vec2 at(float x, float y) { return texture(uPress, vUv + vec2(x, y) * ${CELL.toFixed(2)} / SIZE).rg; }
  void main() {
    vec4 c = texture(uPress, vUv);
    float far = at(2.0, 0.0).r + at(-2.0, 0.0).r + at(0.0, 2.0).r + at(0.0, -2.0).r;
    float slant = at(1.0, 1.0).r + at(-1.0, 1.0).r + at(1.0, -1.0).r + at(-1.0, -1.0).r;
    float near = at(1.0, 0.0).g + at(-1.0, 0.0).g + at(0.0, 1.0).g + at(0.0, -1.0).g;
    vec2 e = min(vUv, 1.0 - vUv) - ${CELL.toFixed(2)} / SIZE;
    o = vec4(((4.0 * c.r + far + 2.0 * slant) / 16.0 - (c.g + near * 0.25) * ${(CELL * CELL * 0.25).toFixed(4)}) * step(0.0, min(e.x, e.y)), c.gba);
  }`;
const SOLVE = `${HEAD}
  uniform sampler2D uPress, uFlow;
  out vec4 o;
  void main() {
    vec2 d = ${CELL.toFixed(2)} / SIZE;
    o = texture(uFlow, vUv);
    o.x -= (texture(uPress, vUv + vec2(d.x, 0.0)).r - texture(uPress, vUv - vec2(d.x, 0.0)).r) / ${(2 * CELL).toFixed(2)};
    o.y -= (texture(uPress, vUv + vec2(0.0, d.y)).r - texture(uPress, vUv - vec2(0.0, d.y)).r) / ${(2 * CELL).toFixed(2)};
  }`;
/** uDye: the colour of the smoke times how much of it there is, and how much. */
const DYE = `${HEAD}
  ${MOVERS}
  uniform sampler2D uDye, uFlow;
  uniform vec3 uColor[${SOURCES}], uEdgeColor;
  uniform float uFade;
  out vec4 o;
  // between the cells with a curve instead of a straight line, so that thin threads of smoke stay thin. No more and no less than there is around it
  vec4 sharp(vec2 uv) {
    vec2 n = SIZE / ${CELL.toFixed(2)};
    vec2 c = floor(uv * n - 0.5) + 0.5;
    vec2 f = uv * n - c;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w = w1 + w2;
    vec2 a = (c - 1.0) / n, b = (c + w2 / w) / n, d = (c + 2.0) / n;
    vec4 s = texture(uDye, vec2(b.x, a.y)) * w.x * w0.y + texture(uDye, vec2(a.x, b.y)) * w0.x * w.y + texture(uDye, b) * w.x * w.y + texture(uDye, vec2(d.x, b.y)) * w3.x * w.y + texture(uDye, vec2(b.x, d.y)) * w.x * w3.y;
    s /= w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y;
    ivec2 i = ivec2(c - 0.5), most = ivec2(n) - 1;
    vec4 q = vec4(texelFetch(uDye, clamp(i, ivec2(0), most), 0).a, texelFetch(uDye, clamp(i + ivec2(1, 0), ivec2(0), most), 0).a, texelFetch(uDye, clamp(i + ivec2(0, 1), ivec2(0), most), 0).a, texelFetch(uDye, clamp(i + 1, ivec2(0), most), 0).a);
    float k = clamp(s.a, min(min(q.x, q.y), min(q.z, q.w)), max(max(q.x, q.y), max(q.z, q.w)));
    return vec4(clamp(s.rgb * k / max(s.a, 0.0001), 0.0, k), k);
  }
  void main() {
    vec2 p = (vUv - 0.5) * SIZE;
    // a thick heap of it runs apart under its own weight, with a steep front
    vec2 h = ${CELL.toFixed(2)} / SIZE;
    vec2 steep = vec2(texture(uDye, vUv + vec2(h.x, 0.0)).a - texture(uDye, vUv - vec2(h.x, 0.0)).a, texture(uDye, vUv + vec2(0.0, h.y)).a - texture(uDye, vUv - vec2(0.0, h.y)).a) / ${(2 * CELL).toFixed(2)};
    vec4 d = sharp(vUv - (texture(uFlow, vUv).xy - 3.0 * steep) * uDt / SIZE);
    d *= exp(-uDt * uFade);
    d *= max(0.0, 1.0 - uDt * 0.02 / (d.a + 0.001));
    for (int i = 0; i < ${SOURCES}; i++) if (uFrom[i].w > 0.0) {
      float n = texture(uNoise, vec3(p * 0.05, uEdge.w * 9.0 + float(i) * 0.37)).r;
      d += vec4(uColor[i], 1.0) * spot(p, uFrom[i]) * uFrom[i].w * uDt * smoothstep(0.25, 0.7, n) * 1.6;
    }
    if (uEdge.x > 0.0) d += vec4(uEdgeColor, 1.0) * edge(p).z * uEdge.x * uDt;
    for (int i = 0; i < ${BALLS}; i++) d *= 1.0 - uBall[i].w * smoothstep(1.35, 0.7, distance(p, uBall[i].xy) / uBall[i].z) * min(1.0, uDt * 22.0);
    for (int i = 0; i < ${WHIRLS}; i++) if (uWhirl[i].z > 0.0) d *= 1.0 - smoothstep(uWhirl[i].w + 0.8, uWhirl[i].w * 0.4, distance(p, uWhirl[i].xy)) * clamp(uDt * uWhirlGo[i].y * 3.0, 0.0, 1.0);
    d *= min(1.0, 2.5 / max(d.a, 0.001));
    o = d;
  }`;

/** The light around it: every lamp is a soft spot in a small picture of the table. */
const GLOW = {
  vertex: `
    precision highp float;
    in vec3 position; in vec4 aAt; in vec4 aLight; // x, z, how far it reaches, how high it is; its light
    out vec2 vAt; out vec4 vLight; out float vHigh;
    void main() {
      vAt = position.xy; vLight = aLight; vHigh = aAt.w / aAt.z;
      gl_Position = vec4((aAt.xy + position.xy * aAt.z) / vec2(${WIDE / 2}.0, ${LONG / 2}.0), 0.0, 1.0);
    }`,
  fragment: `
    precision highp float;
    in vec2 vAt; in vec4 vLight; in float vHigh;
    out vec4 o;
    void main() {
      float q = dot(vAt, vAt);
      float h = vHigh * vHigh + 0.02;
      o = vec4(vLight.rgb * max(0.0, 1.0 - q) * max(0.0, 1.0 - q) * h / (q + h), 1.0);
    }`,
};

/** The scene's depth in cm in front of the camera. */
const DEEP = `
  uniform sampler2D uDepth;
  uniform vec2 uLens; // the camera's near and far
  float deep(ivec2 at) { float d = texelFetch(uDepth, at, 0).r; return uLens.x * uLens.y / (uLens.y - d * (uLens.y - uLens.x)); }`;

const MARCH = `${HEAD}
  ${DEEP}
  uniform sampler2D uDye, uFlow, uGlow;
  uniform sampler3D uNoise;
  uniform mat4 uEye, uProject; // from the camera into the table's space, and from the picture into the camera's
  uniform vec3 uSky, uKey, uSun; // light from everywhere, light from the big lamp overhead, and where that is
  uniform vec4 uClear[${BALLS}]; // balls: x, y, z, r
  uniform vec4 uBats[${BATS}]; // flippers: x, z, how far around them it stays thin
  uniform float uTime, uScale;
  uniform int uSteps;
  uniform sampler2D uAround; // the picture, blurred: whatever shines near a spot lights the smoke there
  uniform mat4 uRoom, uField; // from the camera into the room, from the room into the table's space
  uniform vec4 uBank; // the smoke on the floor: how much, how far it has crept, how much falls over the rails
  uniform vec3 uBankColor;
  out vec4 o;

  vec3 lumps(vec3 p, vec4 go, vec3 when) { // fine detail that is carried along: two layers of noise that take turns, each starts afresh while the other is to be seen
    vec3 at = p * vec3(0.056, 0.08, 0.056);
    vec3 way = vec3(go.x, 2.5 + 7.0 * go.w, go.y) * 0.056 * 1.9;
    vec4 n = mix(texture(uNoise, at - way * (when.x - 0.5)), texture(uNoise, at - way * (when.y - 0.5) + vec3(0.37, 0.11, 0.73)), when.z);
    return vec3(n.r, n.a, n.g);
  }
  // how thick the smoke is in a spot, where much of it lies on height go.z
  float cloud(float y, float much, float high, vec3 n) {
    float thick = 0.8 + 1.0 * sqrt(much);
    float up = (y - high) / thick + (n.x - 0.5) * 2.2;
    float body = much * exp(-up * up) * 2.0;
    return max(0.0, body - 1.1 * (1.0 - 0.8 * n.y - 0.45 * (n.z - 0.5)) * exp(-0.8 * body)) / thick;
  }

  /** From where to where a ray runs through a box. */
  vec2 through(vec3 eye, vec3 dir, vec3 low, vec3 high) {
    vec3 a = (low - eye) / dir, b = (high - eye) / dir, n = min(a, b), f = max(a, b);
    return vec2(max(max(n.x, n.y), max(n.z, 1.0)), min(min(f.x, f.y), f.z));
  }
  vec3 when; // where the two layers of noise are in their turns

  /** What there is over the table on the way to far: the light that comes from it, and how much of what is behind it stays. */
  vec4 table(vec3 eye, vec3 dir, float far, float dither, vec3 around) {
    vec2 t = through(eye, dir, vec3(-SIZE.x * 0.5, 0.02, -SIZE.y * 0.5), vec3(SIZE.x * 0.5, ${HIGH.toFixed(1)}, SIZE.y * 0.5));
    if (t.y <= t.x || far <= t.x) return vec4(0.0, 0.0, 0.0, 1.0);
    float end = min(t.y, far);
    // round a ball there is always a gap, and all the way from the ball to the eye. Over the flippers it is thin
    float open = 1.0;
    float unit = dot(dir, dir);
    for (int i = 0; i < ${BALLS}; i++) {
      vec3 c = uClear[i].xyz - eye;
      vec3 off = c - dir * (dot(c, dir) / unit);
      open *= 1.0 - 0.95 * exp(-dot(off, off) / (uClear[i].w * uClear[i].w * 6.0));
    }
    vec3 foot = eye + dir * end;
    for (int i = 0; i < ${BATS}; i++) { vec2 d = (foot.xz - uBats[i].xy) / uBats[i].z; open *= 1.0 - 0.5 * exp(-dot(d, d)); }
    // the shadow it throws on what is behind it
    float shade = far < t.y + 0.5 ? exp(-0.4 * texture(uDye, (foot.xz + uSun.xz * 2.0) / SIZE + 0.5).a) : 1.0;

    float len = (end - t.x) / float(uSteps);
    float cm = len * 0.6 * sqrt(unit);
    float s = t.x + len * dither;
    vec3 from = normalize(uSun + vec3(-0.6, 0.0, -0.5)) * 1.6; // a little from the side, or the billows would show no relief
    vec3 light = vec3(0.0);
    float clear = 1.0;
    for (int i = 0; i < ${STEPS}; i++) {
      if (i >= uSteps || s > end || clear < 0.04) break;
      vec3 p = eye + dir * s;
      vec2 uv = p.xz / SIZE + 0.5;
      vec4 dye = texture(uDye, uv);
      if (dye.a < 0.015) { s += len * 1.2; continue; } // clear air: on with it
      vec4 go = texture(uFlow, uv);
      float gap = abs(p.y - go.z) - 1.8 * (1.0 + sqrt(dye.a)) - 1.0;
      if (gap > 0.0) { s += max(len * 0.6, 0.8 * gap / max(0.15, abs(dir.y))); continue; } // down to the layer in one go
      vec3 n = lumps(p, go, when);
      float d = cloud(p.y, dye.a, go.z, n) * smoothstep(32.0, 31.0, abs(p.x)) * smoothstep(58.0, 56.0, abs(p.z));
      s += len * 0.6;
      if (d <= 0.0) continue;
      // lit from above: what lies between here and the light takes some of it away
      vec3 q = p + from;
      float over = cloud(q.y, texture(uDye, q.xz / SIZE + 0.5).a, go.z, lumps(q, go, when));
      float sun = exp(-3.0 * over) * (0.35 + 0.65 * smoothstep(-1.6, 1.4, p.y - go.z));
      vec3 lamp = textureLod(uGlow, uv, 0.7 + p.y * 0.25).rgb * (0.45 + 0.55 * exp(-p.y * 0.22)) + around * (0.35 + 0.4 * exp(-p.y * 0.4));
      float take = exp(-d * 0.75 * cm);
      light += clear * (1.0 - take) * min(dye.rgb / dye.a, 1.0) * ((uSky + uKey) * (0.16 + 1.35 * sun) + lamp);
      clear *= take;
    }
    float most = 0.68 * open; // it never hides anything altogether
    return vec4(light * most, (1.0 - (1.0 - clear) * most) * mix(1.0, shade, open));
  }

  /** What falls over a side rail: quicker and quicker, so its folds are drawn out more and more. */
  vec4 fall(vec3 eye, vec3 dir, float far, float dither, vec3 light) {
    float side = eye.x + dir.x * (eye.y + 20.0) / max(0.01, -dir.y) < 0.0 ? -1.0 : 1.0;
    vec2 t = through(eye, dir, vec3(side * 36.0 - 6.0, -80.0, -60.0), vec3(side * 36.0 + 6.0, 6.5, 57.0));
    t.y = min(t.y, far);
    if (t.y <= t.x) return vec4(0.0, 0.0, 0.0, 1.0);
    float clear = 1.0;
    float lit = 0.0;
    for (int i = 0; i < 8; i++) {
      float u = (float(i) + dither) / 8.0; // short steps first: up there it is at its thinnest
      float cm = (t.y - t.x) * length(dir) * u / 4.0;
      vec3 p = eye + dir * mix(t.x, t.y, u * u);
      vec3 q = (uField * vec4(p, 1.0)).xyz;
      float x = side * q.x;
      float down = max(0.0, 4.6 - q.y);
      float run = sqrt(down + 0.3) - 0.55; // how long it has been falling
      float much = textureLod(uDye, vec2(0.5 + side * 30.0 / SIZE.x, q.z / SIZE.y + 0.5), 0.0).a + uBank.z * 0.5;
      vec4 m = texture(uNoise, vec3(q.z * 0.011, run * 0.12 - uTime * 0.15, side * 0.31));
      vec4 n = texture(uNoise, vec3(q.z * 0.024 + (m.r - 0.5) * 0.4, run * 0.3 - uTime * 0.5, x * 0.045 + side + m.g * 0.3));
      float away = (x - 32.0 - 0.75 * run - (n.r - 0.5) * (0.8 + 1.5 * run)) / (1.05 + 0.4 * run);
      float d = max(0.0, much * exp(-away * away) * (0.4 + 1.8 * m.g) - (0.12 + 0.2 * run) * (1.0 - n.a)) / (1.0 + 0.4 * run) * smoothstep(0.0, 1.6, 6.0 - q.y) * smoothstep(-80.0, -60.0, p.y);
      float take = exp(-d * 0.6 * cm);
      lit += clear * (1.0 - take) * (0.6 + 0.6 * exp(-down * 0.1));
      clear *= take;
    }
    return vec4(light * lit, clear);
  }

  /** What has come down creeps away over the floor. */
  vec4 bank(vec3 eye, vec3 dir, float far, float dither, vec3 light) {
    vec2 t = through(eye, dir, vec3(-330.0, -80.0, -330.0), vec3(330.0, -62.0, 330.0));
    t.y = min(t.y, far);
    if (t.y <= t.x) return vec4(0.0, 0.0, 0.0, 1.0);
    float len = (t.y - t.x) / 7.0;
    float cm = len * length(dir);
    float clear = 1.0;
    float lit = 0.0;
    for (int i = 0; i < 7; i++) {
      vec3 p = eye + dir * (t.x + (float(i) + dither) * len);
      vec2 d2 = max(abs(p.xz - vec2(0.0, -5.0)) - vec2(28.0, 58.0), 0.0) * sign(p.xz - vec2(0.0, -5.0));
      float from = length(d2);
      vec2 way = d2 / max(from, 1.0) * 26.0 * exp(-from * 0.008);
      vec3 at = vec3(p.x, p.y * 1.6, p.z) * 0.0085;
      vec3 go = vec3(way.x, 3.0, way.y) * 0.0085 * 3.8;
      vec4 n = mix(texture(uNoise, at - go * (when.x - 0.5)), texture(uNoise, at - go * (when.y - 0.5) + vec3(0.41, 0.17, 0.77)), when.z);
      float there = smoothstep(uBank.y, uBank.y * 0.45, from + (n.r - 0.5) * 90.0) * uBank.x;
      float high = (p.y + 80.0) / (4.0 + 9.0 * there * (0.3 + n.r));
      float d = max(0.0, there * exp(-high * high) * 1.5 - 0.75 * (1.0 - 0.9 * n.a - 0.3 * (n.g - 0.5)));
      float take = exp(-d * 0.16 * cm);
      lit += clear * (1.0 - take) * (0.55 + 0.75 * min(1.0, high));
      clear *= take;
    }
    return vec4(light * lit, clear);
  }

  void main() {
    float far = deep(ivec2(gl_FragCoord.xy * uScale));
    vec4 v = uProject * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    v.xyz /= -v.z;
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float turn = uTime / 1.9;
    when = vec3(fract(turn), fract(turn + 0.5), 0.0);
    when.z = abs(2.0 * when.x - 1.0);
    vec3 around = min(textureLod(uAround, vUv, 1.0).rgb, 4.0);
    o = table(uEye[3].xyz, mat3(uEye) * v.xyz, far, dither, around);
    if (uBank.x + uBank.z < 0.004) return;
    vec3 eye = uRoom[3].xyz, dir = mat3(uRoom) * v.xyz;
    vec3 light = uBankColor * (uSky * 0.18 + around * 0.6 + textureLod(uAround, vUv, 4.5).rgb * 1.2); // the whole table shines on it
    vec4 f = fall(eye, dir, far, dither, light), b = bank(eye, dir, far, dither, light);
    o = vec4(o.rgb + o.a * (f.rgb + f.a * b.rgb), o.a * f.a * b.a);
  }`;

/** The picture an eighth as large: every pixel counts, or a small bright lamp would flicker. */
const BLUR = `${HEAD}
  uniform sampler2D uScene;
  out vec4 o;
  void main() {
    vec2 d = 1.0 / vec2(textureSize(uScene, 0));
    vec3 c = vec3(0.0);
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) c += min(texture(uScene, vUv + (vec2(x, y) * 2.0 - 3.0) * d).rgb, 6.0);
    o = vec4(c / 16.0, 1.0);
  }`;

const LAY = `${HEAD}
  ${DEEP}
  uniform sampler2D uScene, uSmoke;
  uniform float uScale;
  out vec4 o;
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    vec4 scene = texelFetch(uScene, px, 0);
    ivec2 most = textureSize(uSmoke, 0) - 1;
    vec2 at = gl_FragCoord.xy / uScale;
    ivec2 c = ivec2(at);
    vec2 f = at - vec2(c) - 0.5;
    vec4 sum = vec4(0.0);
    float all = 0.0;
    float here = deep(px);
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { // nine places, or one would see where each ray has begun. But never across the edge of a part
      ivec2 q = clamp(c + ivec2(x, y), ivec2(0), most);
      vec2 d = vec2(x, y) - f;
      float w = exp(-0.8 * dot(d, d)) / (0.02 + abs(deep(ivec2((vec2(q) + 0.5) * uScale)) - here) / here * 6.0);
      sum += texelFetch(uSmoke, q, 0) * w;
      all += w;
    }
    sum /= all;
    o = vec4(scene.rgb * sum.a + sum.rgb, scene.a);
  }`;

const shader = (fragmentShader, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
const target = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...more });
const pool = (n, V) => ({ value: Array.from({ length: n }, () => new V()) });
const u = (value = null) => ({ value });
const _c = new THREE.Color();
const _v = new THREE.Vector3();

/** Everything on the graphics card. */
class Air {
  constructor(view) {
    this.view = view;
    this.quad = new FullScreenQuad();
    const [w, h] = [WIDE / CELL, LONG / CELL];
    this.flow = [target(w, h), target(w, h)];
    this.dye = [target(w, h), target(w, h)];
    this.press = [target(w, h), target(w, h)];
    this.glow = target(64, 116, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    this.map = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
    this.walls = Object.assign(new THREE.CanvasTexture(this.map.canvas), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter });
    const U = (this.U = {
      uFlow: u(), uDye: u(), uPress: u(), uWalls: u(this.walls), uNoise: u(noise(view.renderer)), uGlow: u(this.glow.texture),
      uDt: u(0), uFade: u(0), uPull: u(new THREE.Vector4()), uEdge: u(new THREE.Vector4()), uEdgeColor: u(new THREE.Color()), uColor: pool(SOURCES, THREE.Color),
      uFrom: pool(SOURCES, THREE.Vector4), uBlow: pool(SOURCES, THREE.Vector4), uBall: pool(BALLS, THREE.Vector4), uBallGo: pool(BALLS, THREE.Vector2),
      uBat: pool(BATS, THREE.Vector4), uBatGo: pool(BATS, THREE.Vector2), uWhirl: pool(WHIRLS, THREE.Vector4), uWhirlGo: pool(WHIRLS, THREE.Vector2),
    });
    this.steps = Object.fromEntries(Object.entries({ FLOW, SPLIT, PRESS, SOLVE, DYE }).map(([k, s]) => [k, shader(s, U)]));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', (this.at = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 4), 4).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute('aLight', (this.light = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 4), 4).setUsage(THREE.DynamicDrawUsage)));
    this.lamps = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLOW.vertex, fragmentShader: GLOW.fragment, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    this.lamps.frustumCulled = false;
    this.eye = new THREE.Camera();
  }

  /** Where it cannot flow: walls, posts, bumpers, toys, as a small picture seen from above. Another table has others. */
  survey() {
    const { physics: ph, W, L } = this.view;
    const c = this.map;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, WIDE / CELL, LONG / CELL);
    c.setTransform(1 / CELL, 0, 0, -1 / CELL, (WIDE - W) / 2 / CELL, (LONG + L) / 2 / CELL);
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 0.9;
    c.beginPath();
    for (const s of ph.segs) { c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); }
    c.stroke();
    const round = (x, y, r) => { c.beginPath(); c.arc(x, y, r + 0.2, 0, 7); c.fill(); };
    for (const p of ph.posts) round(p.x, p.y, p.r);
    for (const { def } of [...ph.bumpers, ...ph.toys]) round(def.x, def.y, def.r);
    this.walls.needsUpdate = true;
  }

  draw(material, to) {
    this.quad.material = material;
    this.view.renderer.setRenderTarget(to);
    this.quad.render(this.view.renderer);
  }
  /** One more lamp for the next moment: where it is, how far it reaches, how high it is, its light. */
  lamp(x, z, far, high, { r, g, b }, k) {
    if (this.lights === LAMPS || (r + g + b) * k < 0.002) return;
    const [at, light] = [this.at.array, this.light.array];
    const i = this.lights++ * 4;
    at[i] = x; at[i + 1] = z; at[i + 2] = far; at[i + 3] = high;
    light[i] = r * k; light[i + 1] = g * k; light[i + 2] = b * k; light[i + 3] = 1;
  }
  run(material, pair) {
    const { U } = this;
    U.uFlow.value = this.flow[0].texture;
    U.uDye.value = this.dye[0].texture;
    U.uPress.value = this.press[0].texture;
    this.draw(material, pair[1]);
    pair.reverse();
  }
  /** Calculate one more moment, `dt` seconds later. */
  step(dt, turns) {
    const { U, steps, view: { renderer: r } } = this;
    const was = r.getRenderTarget();
    const clear = r.autoClear;
    r.autoClear = false;
    U.uDt.value = dt;
    this.run(steps.FLOW, this.flow);
    this.run(steps.SPLIT, this.press);
    for (let i = 0; i < turns; i++) this.run(steps.PRESS, this.press);
    this.run(steps.SOLVE, this.flow);
    this.run(steps.DYE, this.dye);
    U.uFlow.value = this.flow[0].texture; // from here on they are looked at
    U.uDye.value = this.dye[0].texture;
    this.lamps.geometry.instanceCount = this.lights;
    this.at.needsUpdate = this.light.needsUpdate = true;
    r.autoClear = true;
    r.setRenderTarget(this.glow);
    r.render(this.lamps, this.eye);
    r.autoClear = clear;
    r.setRenderTarget(was);
  }
}

/** Lays the smoke over the picture of the table, before anything glows. */
class Cover extends Pass {
  constructor(view, air) {
    super();
    this.view = view;
    this.half = target(1, 1);
    this.around = target(1, 1, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    const { uDye, uFlow, uGlow, uNoise } = air.U;
    this.U = {
      uDye, uFlow, uGlow, uNoise, uDepth: u(), uLens: u(new THREE.Vector2()), uScale: u(2), uSteps: u(STEPS), uEye: u(new THREE.Matrix4()), uRoom: u(), uField: u(new THREE.Matrix4()), uProject: u(),
      uSky: u(new THREE.Color()), uKey: u(new THREE.Color()), uSun: u(new THREE.Vector3()), uClear: pool(BALLS, THREE.Vector4), uBats: pool(BATS, THREE.Vector4), uTime: u(0),
      uBank: u(new THREE.Vector4()), uBankColor: u(new THREE.Color()), uScene: u(), uSmoke: u(this.half.texture), uAround: u(this.around.texture),
    };
    this.jobs = [[shader(BLUR, this.U), this.around], [shader(MARCH, this.U), this.half], [shader(LAY, this.U), null]];
    this.quad = new FullScreenQuad();
  }
  setSize(w, h) {
    const { quality: q, pixelScale } = this.view;
    this.fine = q.smooth && q.dpr >= Math.min(window.devicePixelRatio || 1, 2); // else the game has found that this computer has enough to do
    const s = (this.U.uScale.value = pixelScale < 1 ? 1 : this.fine ? 2 : 3); // drawn that much coarser than the picture
    this.U.uSteps.value = this.fine ? STEPS : 11;
    this.half.setSize(Math.ceil(w / s), Math.ceil(h / s));
    this.around.setSize(Math.ceil(w / 8), Math.ceil(h / 8));
  }
  render(renderer, write, read) {
    const { U, view } = this;
    const { camera, keyLight, ambient, scene, field, physics, layout } = view;
    U.uDepth.value = read.depthTexture;
    U.uScene.value = read.texture;
    U.uLens.value.set(camera.near, camera.far);
    U.uRoom.value = camera.matrixWorld;
    U.uField.value.copy(field.matrixWorld).invert();
    U.uEye.value.multiplyMatrices(U.uField.value, camera.matrixWorld);
    U.uProject.value = camera.projectionMatrixInverse;
    U.uTime.value = view.t;
    U.uSky.value.copy(ambient.color).multiplyScalar(ambient.intensity * 0.32).addScalar(0.14 * scene.environmentIntensity);
    U.uKey.value.copy(keyLight.color).multiplyScalar(keyLight.intensity * 0.2);
    U.uSun.value.copy(keyLight.position).normalize();
    let i = 0;
    for (const m of view.ballMeshes.values()) if (i < BALLS && m.visible) U.uClear.value[i++].set(m.position.x, m.position.y, m.position.z, layout.ballRadius * m.scale.x);
    while (i < BALLS) U.uClear.value[i++].set(0, -999, 0, 1);
    for (i = 0; i < BATS; i++) {
      const f = physics.flippers[i];
      if (f) U.uBats.value[i].set(f.def.x + (Math.cos(f.theta) * f.def.len) / 2 - view.W / 2, view.L / 2 - f.def.y - (Math.sin(f.theta) * f.def.len) / 2, f.def.len * 0.8, 0);
      else U.uBats.value[i].set(999, 999, 1, 0);
    }
    for (const [material, to] of this.jobs) {
      this.quad.material = material;
      renderer.setRenderTarget(to || write);
      this.quad.render(renderer);
    }
  }
  /** The view throws the pass away with every skin, but it comes back with the next one: only what is as large as the picture goes. */
  dispose() {
    this.half.dispose();
    this.around.dispose();
  }
}

const NONE = [];
const BURNT = new THREE.Color('#38322e');
/** From nothing to all of it and back again, instead of on and off. */
const ease = (f) => Math.min(1, (f.sec - f.left) / 0.15 + 0.2, f.left / 0.25 + 0.1);

export class Smoke {
  constructor(view) {
    this.view = view;
    this.air = null;
    this.cover = null;
    this.able = false; // everything is ready
    this.wait = 0;
    this.from = []; // where it is coming out just now
    this.edge = null; // the same, over the edges
    this.much = 0; // about how much of it is in the air
    this.bank = { much: 0, reach: 0, fall: 0, color: new THREE.Color('#dfe4ea') }; // and outside the machine
    this.due = 0; // s that have not been calculated yet
    this.cab = new THREE.Vector2();
    view.bus.on('smoke', (e) => this.add(e), 'view');
  }

  /** Where a part is, by its id: [x, y]. */
  spot(id) {
    const { physics: ph, layout } = this.view;
    const it = ph.parts.get(id)?.cfg || Object.values(layout).flatMap((l) => (Array.isArray(l) ? l : [])).find((d) => d?.id === id);
    if (!it) return null;
    if (it.x !== undefined) return [it.x, it.y];
    if (it.hx !== undefined) return [it.hx, it.hy];
    const pts = it.path || it.pts || it.tri || (it.a && [it.a, it.b]);
    return pts ? [0, 1].map((k) => pts.reduce((sum, p) => sum + p[k], 0) / pts.length) : null;
  }

  /** Make everything it needs, in the background, so that the game does not halt for it. */
  ready() {
    if (this.air) return;
    const { view } = this;
    this.air = new Air(view);
    this.cover = new Cover(view, this.air);
    const all = new THREE.Group();
    for (const m of [...Object.values(this.air.steps), ...this.cover.jobs.map(([m]) => m)]) all.add(new THREE.Mesh(this.air.quad._mesh.geometry, m));
    all.add(this.air.lamps);
    view.renderer.compileAsync(all, view.camera).then(() => { this.able = true; });
  }

  add({ amount, at, color, sec, r, z, hot, dir, speed } = {}) {
    const { view } = this;
    amount = Math.max(0, Math.min(3, +(amount ?? 1) || 0)) * (view.calm ? 0.7 : 1);
    sec = Math.max(0.15, +(sec ?? 1));
    this.ready();
    this.much = Math.min(3, Math.max(this.much, 0.005) + amount); // even for none at all it runs for a moment, unseen: then nothing is left to be made when some comes
    if (!amount) return;
    const place = Array.isArray(at) ? at : at != null ? this.spot(at) : null;
    const tone = new THREE.Color(color ?? '#dfe4ea');
    for (const k of ['r', 'g', 'b']) tone[k] = (tone[k] + Math.sqrt(tone[k])) / 2; // light goes to and fro in it, so a cloud is paler than what it is made of
    if (!place) {
      this.edge = { rate: (amount * 2) / sec, left: sec, sec, color: tone };
      return;
    }
    r = Math.max(0.6, +(r ?? 2.5));
    if (this.from.length === SOURCES) this.from.splice(this.from.reduce((k, f, i, all) => (f.left < all[k].left ? i : k), 0), 1);
    const p = view.P(place[0], place[1]);
    const rate = amount * (6 / sec + (0.22 * (speed ?? 0)) / r); // a jet carries it off at once: that takes more of it
    this.from.push({ x: p.x, z: p.z, r, rate, left: sec, sec, color: tone, high: +(z ?? 1), hot: +(hot ?? 0), vx: Math.cos(dir ?? 0) * (speed ?? 0), vz: -Math.sin(dir ?? 0) * (speed ?? 0) });
  }

  /** Lay the pass into the view's composer. A new skin comes with a new one. */
  attach() {
    const c = this.view.composer;
    if (this.composer === c) return;
    this.composer = c;
    const { renderTarget2: first } = c;
    first.depthTexture = new THREE.DepthTexture(first.width, first.height);
    first.dispose(); // it is set up anew, with the depth
    c.insertPass(this.cover, 1);
    // the pass writes into the other target, so before the next picture the two change places again: only the first one draws smooth edges
    const back = new Pass();
    back.needsSwap = false;
    back.render = () => { if (c.readBuffer !== first) c.swapBuffers(); };
    c.insertPass(back, 0);
  }

  update(dt) {
    if (this.view.physics.el.fires && this.cover?.fine !== false) for (const b of this.view.physics.balls) if (b.burn > 0) { this.much = Math.max(this.much, 0.1); this.ready(); } // a burning ball leaves some behind
    if (!this.much && !this.bank.much) return;
    if (!this.able && this.wait++ < 60) return; // the shaders are being made ready. If they take too long, the picture has to wait for them
    const { view, bank, edge, cover } = this;
    const fade = (this.air.U.uFade.value = Math.max(1, this.much) / LASTS);
    this.much = Math.max(edge || this.from.length ? 0.1 : 0, this.much * Math.exp(-dt * fade));
    const over = edge ? Math.min(1, edge.rate * edge.sec * 0.5) : 0;
    bank.fall += (over - bank.fall) * Math.min(1, dt * (over > bank.fall ? 2.5 : 0.6));
    bank.much += bank.fall * dt * 0.7 * (1 - bank.much) - bank.much * dt * (bank.fall > 0.1 ? 0 : 0.11);
    bank.reach = bank.much < 0.01 ? 20 : bank.reach + (150 - bank.reach) * dt * 0.22;
    if (edge) bank.color.lerp(edge.color, Math.min(1, dt * 2));
    if (this.much < 0.004 && bank.much < 0.02) {
      this.much = bank.much = bank.fall = this.due = 0;
      cover.enabled = false;
      return;
    }
    this.attach();
    cover.enabled = true;
    cover.U.uBank.value.set(bank.much, bank.reach, bank.fall, 0);
    cover.U.uBankColor.value.copy(bank.color);
    this.due += dt;
    if (this.due < (cover.fine ? 1 / 90 : 1 / 40)) return; // a very fast screen, or a computer that has enough to do
    const now = Math.min(0.045, this.due) * (view.physics.pace ?? 1);
    this.due = 0;
    if (now <= 0) return;
    this.stir(now);
    this.shine();
    this.air.step(now, cover.fine ? TURNS : TURNS - 2);
  }

  /** Tell the graphics card what moves it now. */
  stir(dt) {
    const { view, from, edge, air: { U } } = this;
    const { cross = 0, slope = 0, down = 981, cab, balls, flippers, bumpers, el, time } = view.physics;
    const [w, l] = [view.W / 2, view.L / 2];
    let n = 0;
    for (const f of from) {
      U.uFrom.value[n].set(f.x, f.z, f.r, f.rate * ease(f));
      U.uBlow.value[n].set(f.vx, f.vz, f.high, f.hot);
      U.uColor.value[n++].copy(f.color);
      f.left -= dt;
    }
    if (el.fires) for (const b of balls) if (b.burn > 0 && n < SOURCES) {
      U.uFrom.value[n].set(b.x - w, l - b.y, b.r * 1.3, 1.1);
      U.uBlow.value[n].set(b.vx * 0.3, -b.vy * 0.3, 5, 0.7);
      U.uColor.value[n++].copy(BURNT);
    }
    while (n < SOURCES) U.uFrom.value[n++].set(0, 0, 1, 0);
    for (let i = from.length - 1; i >= 0; i--) if (from[i].left <= 0) from.splice(i, 1);
    U.uEdge.value.set(edge ? edge.rate * ease(edge) : 0, 16, 5, view.t * 0.03);
    if (edge) {
      U.uEdgeColor.value.copy(edge.color);
      if ((edge.left -= dt) <= 0) this.edge = null;
    }
    // heavier than air, it creeps down the slope. A shove of the cabinet slops it about
    U.uPull.value.set(cross * 0.055 - ((cab.vx - this.cab.x) / dt) * 0.02, slope * 0.055 + ((cab.vy - this.cab.y) / dt) * 0.02, 0, down);
    this.cab.set(cab.vx, cab.vy);

    let i = 0;
    for (const b of balls) if (i < BALLS && b.z < 9 && b.z > -1) {
      U.uBall.value[i].set(b.x - w, l - b.y, b.r, 1);
      U.uBallGo.value[i++].set(b.vx, -b.vy);
    }
    while (i < BALLS) U.uBall.value[i++].set(999, 999, 1, 0);
    for (i = 0; i < BATS; i++) {
      const f = flippers[i];
      if (!f) { U.uBat.value[i].set(999, 999, 1, 0); U.uBatGo.value[i].set(0, 0); continue; }
      const cs = Math.cos(f.theta) * f.def.len;
      const sn = Math.sin(f.theta) * f.def.len;
      U.uBat.value[i].set(f.def.x - w, l - f.def.y, cs, -sn);
      U.uBatGo.value[i].set(-sn * f.omega, -cs * f.omega);
    }
    i = 0;
    for (const { k, cfg } of el.wells || NONE) if (i < WHIRLS && k > 0) {
      U.uWhirl.value[i].set(cfg.x - w, l - cfg.y, cfg.r, cfg.core + 1);
      U.uWhirlGo.value[i++].set(1.2 * k, (cfg.force / 6000) * 1.6 * k);
    }
    for (const { w: spin, cfg } of el.discs || NONE) if (i < WHIRLS && Math.abs(spin) > 1) {
      U.uWhirl.value[i].set(cfg.x - w, l - cfg.y, cfg.r + 1, 0);
      U.uWhirlGo.value[i++].set(-spin * 0.12, 0);
    }
    for (const { def, hitT } of bumpers) if (i < WHIRLS && time - hitT < 0.1) { // it kicks the smoke away as well
      U.uWhirl.value[i].set(def.x - w, l - def.y, def.r + 5, def.r);
      U.uWhirlGo.value[i++].set(0, -4);
    }
    while (i < WHIRLS) U.uWhirl.value[i++].set(0, 0, 0, 0);
  }

  /** Which lamps shine into it now. */
  shine() {
    const { view, air } = this;
    air.lights = 0;
    for (const { lamp, color } of view.dyn.lamps) {
      const k = view.lamps.value(lamp.def.id) * 1.1;
      if (k > 0.02) air.lamp(lamp.def.x - view.W / 2, view.L / 2 - lamp.def.y, 9, 1.6, color, k);
    }
    if (this.root !== view.tableRoot) {
      this.root = view.tableRoot;
      air.survey();
      this.points = [];
      view.scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) this.points.push(o); });
    }
    for (const o of this.points) {
      if (!o.visible || o.intensity < 0.5) continue;
      const p = view.field.worldToLocal(o.getWorldPosition(_v));
      const high = Math.max(2.5, Math.abs(p.y - 2.5));
      if (Math.abs(p.x) < 50 && Math.abs(p.z) < 75 && high < 60) air.lamp(p.x, p.z, Math.min(60, high * 5), high, o.color, (o.intensity * 0.09) / (high * high));
    }
  }
}
