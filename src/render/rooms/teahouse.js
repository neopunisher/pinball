// An ink painter's room on a still night: straw mats with dark cloth borders, paper screens that glow from behind, posts and beams
// of dark timber. The moon looks in through a round window, over hills and a pond, and lays the shadow of a branch on the floor; in
// the alcove hangs a scroll with one brushed circle and stands one flower. A low table with the ink stone, brushes on their rack and a
// sheet of paper, floor lanterns, a cushion, a kettle that steams on its brazier. Most of the room is empty, and that is meant.
import * as THREE from 'three';
import { GROUND } from './shell.js';
import { SURFACES, around, at, ball, box, ceiling, disc, fine, limb, outline, plate, ring, rod, tapered, turned, v3, wall } from './props.js';

const U = 80; // cm: half a mat. The room is four of them wide and five deep: ten mats
const size = { x: 2 * U, back: -140, front: -140 + 5 * U, top: 160 };
const F = GROUND;
const TALL = size.top - F;
const LINTEL = 180; // cm above the floor: the underside of the beam that the screens slide under
const ROUND = { x: -106, y: F + 66, r: 38 }; // the round window, in the wall at the back
const MOON = v3(0.21, -0.5, 0.84).normalize().toArray(); // the way its light falls
const NICHE = { x0: 56, x1: 152, deep: 38, floor: 11, top: 178 }; // the alcove: a recess behind the wall at the back
const POSTS = [-135, 20, 180, 255]; // where posts stand along the walls at the sides (z)
const K0 = 1.25; // how strong the first lantern is. What glows with the lanterns takes its colour and strength from that lamp
const STRONG = [K0, 1, 0.9];
const [BOUNCE, MOONLIT] = [0.3, 0.8]; // the moon as the mats throw it back, and on the machine
const LANTERNS = [[80, -44], [-124, 86], [118, 166]];
const FLAME = 31; // cm above the floor: where a lantern's flame is
const BRAZIER = [112, 36];
const TABLE = at(-100, F, -50, [0, 0.05, 0]);
const TOP = 29; // cm: how high the table is

const n1 = (x) => x.toFixed(1);

const floor = {
  tones: ['#948a62', '#c2b68c', '#665c40', '#d9cfa8'],
  paint: { relief: 0.9 },
  glsl: `
  void make(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    // ten mats, laid so that no four corners meet: where in the room (in half mats), and which mat that is
    vec2 g = clamp(vec2(p.x + ${n1(size.x)}, ${n1(-size.back)} - p.y) / ${n1(U)}, vec2(0.0), vec2(3.999, 4.999));
    vec4 m = vec4(0.0, 0.0, 1.0, 2.0);
    float id = 0.0;
    #define MAT(n, X, Z, W, D) if (g.x >= X && g.x < X + W && g.y >= Z && g.y < Z + D) { m = vec4(X, Z, W, D); id = n; }
    MAT(1.0, 1.0, 0.0, 2.0, 1.0) MAT(2.0, 3.0, 0.0, 1.0, 2.0) MAT(3.0, 1.0, 1.0, 2.0, 1.0) MAT(4.0, 0.0, 2.0, 2.0, 1.0) MAT(5.0, 2.0, 2.0, 2.0, 1.0)
    MAT(6.0, 1.0, 3.0, 2.0, 1.0) MAT(7.0, 0.0, 3.0, 1.0, 2.0) MAT(8.0, 3.0, 3.0, 1.0, 2.0) MAT(9.0, 1.0, 4.0, 2.0, 1.0)
    bool deep = m.w > m.z; // its long side runs from the back of the room to the front
    vec2 l = (g - m.xy) * ${n1(U)};
    vec2 t = deep ? l.yx : l; // along the mat, and across it
    float side = min(t.y, ${n1(U)} - t.y); // to the cloth on its long sides
    float end = min(t.x, ${n1(2 * U)} - t.x);
    // rush: every stalk runs across the mat, and dives under a thread every few centimetres
    const float pitch = 0.9;
    float fine1 = smoothstep(0.45, 0.2, texel / pitch); // a coarse picture cannot show them one by one
    float stalk = floor(t.x / pitch);
    float k = h2(vec2(stalk, id * 7.0 + 3.0));
    float rib = 1.0 - abs(fract(t.x / pitch) - 0.5) * 2.0;
    float dip = smoothstep(0.36, 0.5, abs(fract(t.y / 3.3 + 0.5 * mod(stalk, 2.0)) - 0.5));
    float worn = rough5(p / 45.0 + 20.0, many);
    float pale = rough5(p / 130.0 + 70.0, many);
    vec3 straw = mix(tones[0], tones[1], clamp(0.38 + 0.24 * mix(0.5, k, fine1) + 0.5 * (worn - 0.5), 0.0, 1.0));
    straw = mix(straw, tones[3], 0.55 * smoothstep(0.45, 0.75, pale));
    straw = mix(straw, tones[2], 0.25 * step(0.95, k) * fine1);
    straw *= 1.0 + fine1 * (0.2 * (rib - 0.5) - 0.14 * dip);
    straw *= (deep ? 1.0 : 0.9) * (0.94 + 0.12 * h1(id * 3.7)); // mats that lie the other way catch the light differently
    s.col = straw;
    s.high = fine1 * (0.05 * rib - 0.05 * dip) + 0.03 * worn;
    s.rough = 0.52 + 0.2 * k;
    s.col *= 1.0 - 0.14 * smoothstep(2.2, 0.0, end);
    // cloth on the long sides, with a small figure woven into it
    const float heri = 3.2;
    float cloth = smoothstep(heri, heri - 0.3, side);
    vec2 f = vec2((fract(t.x / 4.8) - 0.5) * 4.8, side - heri * 0.5);
    float figure = smoothstep(0.16, 0.0, abs(abs(f.x) + abs(f.y) - 0.8) - 0.12);
    float weave = 0.5 + 0.5 * sin(t.x * 6.2831 / 0.8) * sin(side * 6.2831 / 0.8);
    vec3 dark = mix(vec3(0.014, 0.015, 0.026), vec3(0.06, 0.075, 0.16), figure) * (0.8 + 0.4 * weave * fine1);
    s.col = mix(s.col, dark, cloth);
    s.high = mix(s.high, 0.12 * smoothstep(0.0, 0.6, side) + 0.02 * weave * fine1, cloth);
    s.rough = mix(s.rough, 0.95, cloth);
    // where two mats meet
    float seam = min(side, end);
    s.col *= 0.3 + 0.7 * smoothstep(0.0, 0.4, seam);
    s.high -= 0.35 * smoothstep(0.4, 0.0, seam);
    s.metal = 0.0;
  }`,
};

const glsl = {
  help: `
  const vec2 ROUND = vec2(${n1(ROUND.x)}, ${n1(ROUND.y)});
  float taper(vec2 p, vec2 a, vec2 b, float w0, float w1) {
    vec2 d = b - a;
    float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
    return length(p - a - d * h) - mix(w0, w1, h);
  }
  /** A leaf that grows at a in the direction t. */
  float leaf(vec2 p, vec2 a, float t, float len) {
    p -= a;
    float c = cos(t);
    float s = sin(t);
    p = vec2(c * p.x + s * p.y, abs(c * p.y - s * p.x));
    float x = clamp(p.x / len, 0.0, 1.0);
    return p.y - 0.7 * len * x * (1.0 - x) * (1.35 - 0.7 * x) + abs(p.x - x * len);
  }
  /** The branch before the round window, seen from inside: how far outside of it a spot is (cm around the middle of the window). */
  float branch(vec2 q) {
    if (q.y < -8.0) return 4.0; // nothing of it hangs so low
    vec2 o = q + vec2(0.7 * sin(q.y * 0.31), 1.5 * sin(q.x * 0.17 + 0.6) + 0.35 * sin(q.x * 0.71)); // nothing that has grown is straight
    float d = taper(o, vec2(-46.0, 9.0), vec2(-20.0, 16.0), 2.5, 1.9);
    d = min(d, taper(o, vec2(-20.0, 16.0), vec2(8.0, 18.5), 1.9, 1.1));
    d = min(d, taper(o, vec2(8.0, 18.5), vec2(42.0, 20.0), 1.1, 0.2));
    d = min(d, taper(o, vec2(-16.0, 16.5), vec2(-9.0, 24.0), 0.9, 0.5));
    d = min(d, taper(o, vec2(-9.0, 24.0), vec2(4.0, 31.5), 0.5, 0.12));
    d = min(d, taper(o, vec2(0.0, 18.0), vec2(6.0, 9.0), 0.75, 0.4));
    d = min(d, taper(o, vec2(6.0, 9.0), vec2(17.0, 2.5), 0.4, 0.12));
    d = min(d, taper(o, vec2(17.0, 19.0), vec2(24.0, 27.0), 0.5, 0.12));
    // its last leaves
    d = min(d, min(leaf(o, vec2(17.0, 2.5), -0.9, 6.2), leaf(o, vec2(11.5, 5.8), -1.9, 5.2)));
    d = min(d, min(leaf(o, vec2(4.0, 31.5), 0.1, 6.0), leaf(o, vec2(-3.5, 27.4), 1.9, 4.8)));
    d = min(d, min(leaf(o, vec2(24.0, 27.0), 0.5, 5.8), leaf(o, vec2(30.0, 19.4), -1.0, 5.4)));
    return d;
  }
  /** The night behind the round window: the moon, a veil of cloud, hills, a pond in which all that is seen again. What is further away moves more as one walks past. */
  vec3 garden(vec3 p) {
    vec2 q = p.xy - ROUND;
    vec2 past1 = (p.xy - from.xy) / max(40.0, from.z - p.z);
    vec2 far = q + past1 * 26.0;
    const float shore = -25.0;
    float deep = shore - far.y; // how far below the far shore
    bool water = deep > 0.0;
    if (water) { // the sky upside down, and the nearer the water the wider its ripples
      far.y = shore + deep;
      far.x += (wave(vec2(far.x * 0.05 + time * 0.1, deep * 1.3 - time * 0.22)) - 0.5) * (0.6 + 0.16 * deep);
    }
    vec2 m = far - vec2(9.0, -9.0);
    float moon = smoothstep(7.3, 6.8, length(m));
    vec3 sky = mix(vec3(0.05, 0.085, 0.2), vec3(0.012, 0.02, 0.06), smoothstep(-25.0, 40.0, far.y)) + vec3(0.15, 0.19, 0.3) * exp(-length(m) * 0.08);
    vec2 i = floor(far / 9.0);
    float star = n1(i + 2.0);
    sky += vec3(0.5, 0.56, 0.7) * smoothstep(0.045, 0.0, length(fract(far / 9.0) - 0.2 - 0.6 * vec2(n1(i), n1(i + 5.0)))) * step(0.62, star) * star;
    float veil = smoothstep(0.45, 0.85, waves(vec2(far.x * 0.045 + time * 0.01, far.y * 0.13)));
    sky = mix(sky, vec3(0.10, 0.13, 0.2), veil * 0.6);
    sky = mix(sky, vec3(1.45, 1.38, 1.2) * (0.5 + 0.6 * waves(m * 0.4)), moon * (1.0 - 0.7 * veil));
    float top = shore + 1.5 + 9.0 * wave(vec2(far.x * 0.055, 3.0)) + 1.6 * wave(vec2(far.x * 0.34, 9.0));
    vec3 c = mix(mix(vec3(0.012, 0.018, 0.036), vec3(0.03, 0.045, 0.09), smoothstep(6.0, 0.0, far.y - shore)), sky, smoothstep(-0.4, 0.4, far.y - top));
    if (water) c = c * vec3(0.5, 0.56, 0.62) + vec3(0.02, 0.028, 0.045) * smoothstep(1.2, 0.0, deep);
    return mix(vec3(0.003, 0.004, 0.006), c, smoothstep(-0.25, 0.25, branch(q + past1 * 3.0)));
  }
  /** A leaf from 0, 0 in the direction a: how much of a spot it covers. */
  float blade(vec2 p, float a, float len, float wide) {
    float c = cos(a);
    float s = sin(a);
    vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
    return smoothstep(0.9, -0.9, abs(q.y) - wide * sin(3.1416 * sqrt(clamp(q.x / len, 0.0, 1.0)))) * smoothstep(-0.8, 0.3, q.x) * smoothstep(len + 0.8, len - 0.3, q.x);
  }
  /** Bamboo outside the screens on the moon's side: the shadow it throws on the paper. q: along the wall, and up. */
  float bamboo(vec2 q) {
    float shade = 0.0;
    float y = q.y + ${n1(-F)};
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      float lean = 0.09 * sin(f * 2.1 + 1.0) + 0.005 * sin(time * 0.45 + f * 2.0);
      float x = q.x - (-96.0 + f * 64.0 + 11.0 * sin(f * 5.0)) - lean * y;
      if (abs(x) > 21.0) continue; // no leaf reaches that far
      float n = y / 29.0 + f * 0.37; // its joints
      float joint = floor(n);
      float side = mod(joint, 2.0) * 2.0 - 1.0;
      vec2 v = vec2(x * side, (fract(n) - 0.5) * 29.0);
      float cane = smoothstep(2.5, 1.1, abs(x)) * (0.78 + 0.22 * smoothstep(1.0, 0.3, abs(v.y)));
      float sway = 0.05 * sin(time * 0.6 + joint * 1.7 + f);
      float leaves = max(max(blade(v, -0.28 + sway, 19.0, 1.7), blade(v, -0.62 + 1.4 * sway, 16.0, 1.5)), blade(v, 0.12 + sway, 14.0, 1.3));
      shade = max(shade, max(cane, leaves * step(0.3, n1(vec2(joint, f)))));
    }
    return shade;
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    vec3 lantern = lampHue[0] / ${K0.toFixed(2)}; // the colour of the lanterns just now, and how high they burn
    if (glow.y < 0.5) return hue * lantern * glow.x; // a flame
    if (glow.y < 1.5) { // the paper around it
      float h = p.y - ${n1(F + FLAME)};
      return hue * lantern * glow.x * (0.35 + 0.65 * facing) * (0.3 + exp(-h * h / 300.0)) * (0.85 + 0.3 * waves(p.xy * 1.3 + p.z));
    }
    if (glow.y < 2.5) return garden(p) * glow.x;
    if (glow.y < 3.5) { // paper screens, lit from behind
      float fibre = 0.82 + 0.3 * waves(p.zy * 0.9 + p.x);
      if (p.x < 0.0) return hue * glow.x * fibre * (1.0 - 0.72 * bamboo(p.zy)) * (0.5 + 0.5 * smoothstep(${n1(F)}, 40.0, p.y)) * min(1.0, level * 3.0); // by the moon
      vec2 a = p.zy - vec2(-50.0, ${n1(F + 44)}); // by the lamps of the passage behind them
      vec2 b = p.zy - vec2(112.0, ${n1(F + 40)});
      return hue * lantern * glow.x * fibre * (0.16 + 0.95 * exp(-dot(a, a) / 5200.0) + 0.7 * exp(-dot(b, b) / 4200.0));
    }
    // charcoal under ash
    float heat = waves(p.xz * 1.1 + vec2(time * 0.13, -time * 0.09));
    return mix(accent * 0.35, mix(accent, hot, 0.35) * 1.5, heat * heat) * glow.x * (0.75 + 0.25 * sin(time * 0.9 + p.x)) * (0.4 + 0.6 * min(level, 1.2));
  }`,
  // The moon does not go down with the lanterns: what the room takes from its light as it darkens is given back here.
  sun: `
  vec3 sunlight(vec3 p) {
    float t = (p.z - low.z) / sunTo.z; // how far its light has come since the wall
    if (t < 0.0) return vec3(0.0);
    vec2 q = p.xy - sunTo.xy * t - ROUND;
    float soft = 0.5 + t * 0.012;
    float k = smoothstep(soft, -soft, length(q) - ${n1(ROUND.r)});
    if (k <= 0.0) return vec3(0.0);
    return vec3(k * smoothstep(-soft, soft, branch(q)) / max(level, 0.25));
  }
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.xy / sunTo.z;
    if (d.z < 0.0) far = min(far, (low.z - o.z) / d.z); // on this side of the wall only
    vec2 s = through(o.xy - lean * (o.z - low.z) - ROUND, d.xy - lean * d.z, ${n1(ROUND.r)}, far);
    if (s.y <= s.x) return vec3(0.0);
    vec3 m = o + d * 0.5 * (s.x + s.y);
    return vec3((s.y - s.x) * (0.35 + 1.1 * waves(vec2(m.x * 0.04 + time * 0.015, m.y * 0.05 - m.z * 0.02))) / max(level, 0.25));
  }`,
};

const extra = {
  /** Paper made by hand: long fibres, clouds. */
  paper: {
    tile: 40, tones: ['#d6ccb4', '#efe6d2', '#b5a98e', '#fff8ea'],
    glsl: `void make(vec2 p, out Stuff s) {
      float cloudy = rough5(p / 10.0, vec2(4.0));
      float a = rough5(vec2(p.x / 5.0 + p.y / 9.0, p.y / 0.5 - p.x / 1.1), vec2(12.0, 80.0));
      float b = rough5(vec2(p.x / 0.5 + p.y / 1.3, p.y / 5.0 - p.x / 8.0) + 9.0, vec2(80.0, 12.0));
      float fibre = smoothstep(0.62, 0.8, max(a, b));
      s.high = 0.03 * fibre + 0.02 * cloudy;
      s.col = mix(tones[0], tones[1], clamp(0.5 + 0.9 * (cloudy - 0.5), 0.0, 1.0));
      s.col = mix(s.col, fibre > 0.5 && a > b ? tones[3] : tones[2], fibre * 0.45);
      s.rough = 0.88;
      s.metal = 0.0;
    }`,
  },
  /** A wall of earth and sand, with chopped straw in it. */
  earth: {
    tile: 90, tones: ['#a08c82', '#c8b2a6', '#78675e', '#dccdb2'],
    glsl: `void make(vec2 p, out Stuff s) {
      float cloudy = rough5(p / 22.5, vec2(4.0));
      float sand = rough5(p / 0.9, vec2(100.0));
      vec2 i = floor(p / 3.0);
      vec2 k = h22(mod(i, 30.0));
      vec2 q = spin(p - (i + 0.3 + 0.4 * k) * 3.0, k.x * 6.2831);
      float straw = smoothstep(0.14, 0.04, abs(q.y)) * smoothstep(0.85, 0.6, abs(q.x)) * step(0.55, k.y);
      float trowel = rough5(vec2(p.x / 30.0, p.y / 4.5) + 3.0, vec2(3.0, 20.0));
      s.high = 0.09 * sand + 0.12 * trowel + 0.05 * straw;
      s.col = mix(tones[0], tones[1], clamp(0.5 + 0.9 * (cloudy - 0.5) + 0.5 * (sand - 0.5) + 0.3 * (trowel - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[2], 0.35 * smoothstep(0.55, 0.75, sand));
      s.col = mix(s.col, tones[3], straw * 0.8);
      s.rough = 0.96;
      s.metal = 0.0;
    }`,
  },
  /** The ceiling: broad thin boards, and the battens that carry them, one every 40 cm. */
  boards: {
    tile: 80, tones: ['#4a3322', '#7e5f3f', '#20140c', '#9c7a52'],
    glsl: `void make(vec2 p, out Stuff s) {
      float n = floor(p.x / 26.6667);
      float across = fract(p.x / 26.6667) * 26.6667;
      float edge = min(across, 26.6667 - across);
      float batten = abs(fract(p.y / 40.0) - 0.5) * 40.0;
      float bar = smoothstep(2.1, 1.7, batten);
      float fibre = rough5(vec2(p.x / 0.7, p.y / 10.0) + n * 17.0, vec2(120.0, 8.0));
      float ring1 = 0.5 + 0.5 * sin(6.2831 * (across / 8.0 + 1.3 * hills(vec2(p.y / 26.6667, across / 13.3333) + n * 5.0, vec2(3.0, 2.0))));
      s.col = mix(tones[0], tones[1], clamp(0.34 + 0.26 * ring1 + 0.8 * (fibre - 0.5) + 0.2 * h1(n), 0.0, 1.0));
      s.col = mix(s.col, tones[3], 0.2 * ring1 * fibre);
      s.col = mix(tones[2], s.col, smoothstep(0.0, 0.5, edge));
      s.col = mix(s.col, tones[2] * 1.4, bar);
      s.col *= 1.0 - 0.45 * smoothstep(5.0, 2.1, batten) * (1.0 - bar); // and the shadow beside it
      s.high = 1.6 * bar + 0.12 * smoothstep(0.0, 0.6, edge) + 0.05 * fibre;
      s.rough = 0.8;
      s.metal = 0.0;
    }`,
  },
  /** Anything glazed, lacquered or polished: white and smooth. Its paint says what it is. */
  glaze: {
    tile: 30, tones: ['#d9d9d9', '#ffffff', '#bcbcbc', '#ffffff'],
    glsl: `void make(vec2 p, out Stuff s) {
      float cloudy = rough5(p / 7.5, vec2(4.0));
      float fine1 = rough5(p / 0.8, vec2(40.0));
      s.high = 0.012 * fine1;
      s.col = mix(tones[0], tones[1], clamp(0.3 + 0.9 * cloudy, 0.0, 1.0));
      s.rough = 0.2 + 0.1 * fine1;
      s.metal = 0.0;
    }`,
  },
  /** The scroll in the alcove, 44 cm wide and 124 long: one circle, brushed in a single breath, on paper in a mount of silk. */
  scroll: {
    tile: 128, tones: ['#6d6450', '#857b62', '#d8ccb0', '#efe5cc'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec2 many = vec2(900.0);
      float fibre = rough5(p / 1.1, many);
      float cloudy = rough5(p / 13.0 + 5.0, many);
      float twill = 0.5 + 0.5 * sin((p.x + p.y) * 6.2831 / 0.9);
      bool body = p.y > 20.0 && p.y < 100.0;
      vec3 silk = body ? mix(tones[0], tones[1], fibre) : mix(vec3(0.045, 0.06, 0.12), vec3(0.08, 0.10, 0.19), fibre);
      s.col = silk * (0.86 + 0.2 * twill);
      s.high = 0.03 * twill;
      s.rough = 0.8;
      s.metal = 0.0;
      vec2 a = vec2(5.0, 26.0); // the corners of the picture
      vec2 b = vec2(39.0, 94.0);
      bool across = p.x > a.x && p.x < b.x;
      if (across && ((p.y > b.y && p.y < b.y + 2.2) || (p.y < a.y && p.y > a.y - 2.2))) { // a strip of gold cloth above and below
        s.col = vec3(0.62, 0.45, 0.16) * (0.7 + 0.5 * twill);
        s.metal = 0.8;
        s.rough = 0.42;
      }
      if (across && p.y > a.y && p.y < b.y) {
        vec3 paper = mix(tones[2], tones[3], clamp(0.55 + 0.8 * (cloudy - 0.5) + 0.3 * (fibre - 0.5), 0.0, 1.0));
        vec2 d = p - vec2(22.0, 63.0);
        float r = length(d);
        float t = fract(atan(-d.x, -d.y) / 6.2831 + 0.07); // along the stroke: 0 where the brush came down, 1 where it left
        float wide = mix(3.1, 1.3, smoothstep(0.0, 0.7, t)) * (0.86 + 0.14 * sin(t * 11.0));
        float off = r - 11.2 - 0.8 * sin(t * 4.2 + 0.5) + 1.1 * (t - 0.5); // not quite round, and it does not quite close
        float ragged = rough5(p * 1.4 + 30.0, many) - 0.5;
        float ink = smoothstep(0.16, -0.16, abs(off) - wide * 0.5 - 0.55 * ragged);
        ink *= smoothstep(0.0, 0.02, t) * smoothstep(0.93, 0.85, t + 0.06 * ragged);
        float streak = rough5(vec2(off * 3.4, t * 34.0) + 50.0, many); // the brush runs dry
        ink *= mix(1.0, smoothstep(0.36, 0.58, streak), smoothstep(0.4, 0.85, t));
        s.col = mix(paper, vec3(0.022, 0.02, 0.017), ink * (0.8 + 0.2 * smoothstep(0.35, 0.0, t)) * (0.86 + 0.14 * fibre));
        vec2 e = p - vec2(34.0, 32.5); // a seal, and no name in it
        float seal = step(max(abs(e.x), abs(e.y)), 1.45) * (1.0 - smoothstep(0.14, 0.04, abs(length(e) - 0.78) - 0.1));
        s.col = mix(s.col, vec3(0.6, 0.085, 0.045), seal * (0.55 + 0.45 * smoothstep(0.3, 0.6, fibre)));
        s.high = 0.02 * fibre;
        s.rough = 0.9;
      }
    }`,
  },
  /** The sliding doors at the front, 300 cm of them: far hills in thin ink, and the mist they stand in. */
  wash: {
    tile: 300, tones: ['#ddd5c2', '#f2ebda', '#27335c', '#15130f'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec2 many = vec2(900.0);
      float cloudy = rough5(p / 40.0, many);
      float grain = rough5(p / 2.5, many);
      float far = 92.0 + 34.0 * rough5(vec2(p.x / 75.0, 1.0), many) + 7.0 * rough5(vec2(p.x / 14.0, 5.0), many);
      float near = 44.0 + 30.0 * rough5(vec2(p.x / 55.0 + 7.0, 3.0), many) + 6.0 * rough5(vec2(p.x / 9.0, 8.0), many);
      float ink = 0.26 * smoothstep(1.5, -1.5, p.y - far) * smoothstep(far - 48.0, far, p.y);
      ink = max(ink, 0.5 * smoothstep(1.0, -1.0, p.y - near) * smoothstep(near - 34.0, near, p.y));
      ink *= 0.75 + 0.5 * rough5(p / 7.0 + 11.0, many);
      s.col = mix(tones[0], tones[1], clamp(0.5 + 0.8 * (cloudy - 0.5) + 0.3 * (grain - 0.5), 0.0, 1.0));
      s.col = mix(s.col, mix(tones[2], tones[3], 0.55), ink);
      s.high = 0.03 * grain;
      s.rough = 0.86;
      s.metal = 0.0;
    }`,
  },
};

/** A bar with sharp edges and twelve triangles, w × h × d, its foot at 0, 0, 0: for lattices, of which the screens have hundreds. */
const slat = (w, h, d) => tapered(w, d, w, d, h);
/** The same lying down: from -len / 2 to len / 2 along x. */
const rail = (len, h, d) => slat(h, len, d).rotateZ(-Math.PI / 2).translate(-len / 2, 0, 0);

/** A stroke of the brush on a sheet that lies flat: through points [x, z, how wide]. */
function stroke(points, y = 0.14) {
  const [p, n, uv, ix] = [[], [], [], []];
  points.forEach(([x, z, wide], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const k = wide / 2 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    const [u, w] = [(a[1] - b[1]) * k, (b[0] - a[0]) * k];
    p.push(x + u, y, z + w, x - u, y, z - w);
    n.push(0, 1, 0, 0, 1, 0);
    uv.push(0, 0, 0, 0);
    if (i) ix.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  const g = new THREE.BufferGeometry();
  [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]].forEach(([name, a, size1]) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size1)));
  g.setIndex(ix);
  return g;
}
/** A circle of ink around 0, 0 from the angle `from` on, `turns` of a whole one: heavy where the brush came down, thin where it left. */
const circle = (r, from, turns, wide, n = 44) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  const a = from + t * turns * 2 * Math.PI;
  const R = r * (1 + 0.05 * Math.sin(t * 4.2 + 0.5) - 0.06 * (t - 0.5));
  return [R * Math.cos(a), R * Math.sin(a), wide * (0.16 + 0.84 * Math.min(1, t * 14) * (1 - 0.72 * t ** 1.5) * (0.9 + 0.1 * Math.sin(t * 11)) * Math.min(1, (1 - t) * 12 + 0.1))];
});

/**
 * The steam of the kettle: one thin thread that rises from its spout, wavers and is gone. The kit has nothing one can see
 * through, so this is a mesh of its own: the room keeps it with its other small things, hides it from mirrors and puts it away.
 */
function steam(uniforms) {
  const n = 30;
  const [position, index] = [[], []];
  for (let i = 0; i <= n; i++) {
    position.push(i / n, -1, 0, i / n, 1, 0);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  const own = { foot: { value: new THREE.Vector3() }, up: { value: new THREE.Vector3(0, 1, 0) }, hue: { value: new THREE.Color() }, time: uniforms.time };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: own, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `
      uniform vec3 foot, up;
      uniform float time;
      varying vec2 q;
      void main() {
        float t = position.x;
        float h = t * 44.0;
        float a = time * 1.3 - h * 0.23;
        vec3 side = normalize(cross(up, vec3(0.31, 0.12, 0.94)));
        vec3 p = foot + up * h + (side * (sin(a) + 0.5 * sin(a * 2.3 + 1.0)) + cross(up, side) * (cos(a * 0.8 + 2.0) + 0.4 * sin(a * 1.9))) * (0.2 + 0.1 * h) * t;
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        v.x += position.y * (0.35 + 3.4 * t);
        q = vec2(position.y, t);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 hue;
      uniform float time;
      varying vec2 q;
      void main() {
        float across = 1.0 - q.x * q.x;
        float along = smoothstep(0.0, 0.1, q.y) * (1.0 - q.y) * (1.0 - q.y);
        float wisp = 0.55 + 0.45 * sin(q.y * 26.0 - time * 3.2 + q.x * 2.5);
        gl_FragColor = vec4(hue * across * across * along * wisp, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.layers.set(2); // the ball need not mirror it
  return { mesh, ...own, dispose: () => { g.dispose(); mesh.material.dispose(); } };
}

export default {
  size,
  floor,
  glsl,
  sun: { to: MOON, k: 1.9, color: '#a9c0ff', air: 0.45 },
  skins: Object.entries({
    paper: extra.paper, earth: extra.earth, timber: SURFACES.oak(['#2f1d12', '#6b4a2f', '#150d08', '#8a6640']), boards: extra.boards, glaze: extra.glaze,
    cloth: SURFACES.cloth(['#8a8a8a', '#d8d8d8', '#6a6a6a', '#ffffff']), iron: SURFACES.iron(), brass: SURFACES.brass(['#6a4a1c', '#c9a24a', '#2a2012', '#f0d890']),
    scroll: extra.scroll, wash: extra.wash,
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffcb96',
  accent: '#e8502c',
  above: '#665c56',
  below: '#453a33',
  mist: '#0b0908',
  cord: '#b8a070',
  dust: '#ffe9c8',
  haze: 0.22,
  sky: 2.1,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const [mid, deep] = [(size.front + size.back) / 2, size.front - size.back];
    const dark = { skin: 'timber', color: '#b9a898' };
    const up = { ...dark, upright: true };
    const earth = { skin: 'earth', color: look.walls || '#ffffff' };
    const paper = { skin: 'paper' };
    const ink = { skin: 'glaze', color: '#15130f', rough: 2, relief: 0 };
    const lacquer = { skin: 'glaze', color: '#17130f', rough: 0.8 };
    const bronze = { skin: 'brass', color: '#c8a878' };
    const gold = { skin: 'brass' };
    const iron = { skin: 'iron' };
    const cast = { skin: 'iron', scale: 3.4, relief: 0.8 }; // the same with small bumps, as on a kettle
    const cloth = (color, more) => ({ skin: 'cloth', color, ...more });
    const [VERMILION, INDIGO] = ['#d8402b', '#27335c'];
    const things = []; // what lies loose, in the order in which the room gets it
    const lay = (o) => { loose(o); things.push(o); return things.length - 1; };

    // ---- the walls -------------------------------------------------------------
    // at the sides: earth above the beam and at the front end, paper screens in the two bays behind that
    const sideWall = (s) => at(s * size.x, F, mid, [0, (-s * Math.PI) / 2, 0]);
    const along = (s, z) => s * (z - mid); // where on the wall of that side (its own x) a depth z of the room is
    around(size, (w, h, side) => (side === 'back' ? wall(1, 1, 1) : wall(w, h, 18)), (g, m, side) => { if (side !== 'back') S.add(g, earth, m); });
    S.add(ceiling(size), { skin: 'boards' });
    /** What every wall has of timber: a sill, the beam over the screens with a rail on it, a strip under the ceiling. From x0 to x1 of the wall. */
    const timbers = (m, x0, x1, sill = true) => {
      const [w, x] = [x1 - x0, (x0 + x1) / 2];
      S.lay([
        ...(sill ? [[box(w, 3.4, 10, 0.5), dark, at(x, 1.7, 5)]] : []),
        [box(w, 7, 10, 0.6), dark, at(x, LINTEL + 3.5, 5)], [box(w, 11, 2.6, 0.6), dark, at(x, LINTEL + 12, 10.6)],
        [box(w, 4.5, 4.5, 0.6), dark, at(x, TALL - 2.2, 2.2)],
      ], m);
    };
    const post = (m, x, d = 11) => S.add(box(10, TALL, d, 0.7), up, m.clone().multiply(at(x, TALL / 2, d / 2)));
    /** A strip of dark blue paper along the foot of a wall of earth, where sleeves would rub it. */
    const dado = (m, x0, x1) => S.add(wall(x1 - x0, 21, 40), { skin: 'paper', color: INDIGO }, m.clone().multiply(at((x0 + x1) / 2, 3.4, 0.5)));
    /** A screen: paper on a lattice in a frame, w × h, its foot at 0, 0, 0. The paper glows. */
    const screen = (w, h, color, k) => {
      const [stile, top, foot, cols, rows] = [3.4, 4.4, 9, 4, 8];
      const [iw, ih] = [w - 2 * stile, h - top - foot];
      return [
        [wall(w - 2, h - 4, 40), { skin: 'paper', color, glow: [k, 3], bare: true }, at(0, 2, 0.9)],
        ...[-1, 1].map((e) => [box(stile, h, 2.8, 0.3), up, at((e * (w - stile)) / 2, h / 2, 1.4)]),
        [box(iw, top, 2.6, 0.3), dark, at(0, h - top / 2, 1.4)], [box(iw, foot, 2.6, 0.3), dark, at(0, foot / 2, 1.4)],
        ...Array.from({ length: cols - 1 }, (_, i) => [slat(0.9, ih, 1.5), up, at(-iw / 2 + ((i + 1) * iw) / cols, foot, 1.75)]),
        ...Array.from({ length: rows - 1 }, (_, j) => [rail(iw, 0.9, 1.3), dark, at(0, foot + ((j + 1) * ih) / rows, 1.75)]),
      ];
    };
    for (const s of [-1, 1]) {
      const m = sideWall(s);
      timbers(m, -deep / 2, deep / 2);
      for (const z of POSTS) post(m, along(s, z));
      for (let b = 0; b < 2; b++) { // two screens to a bay, one before the other
        const [z0, z1] = [POSTS[b] + 5, POSTS[b + 1] - 5];
        const w = (z1 - z0) / 2 + 2.5;
        [0, 1].forEach((i) => S.lay(screen(w, LINTEL - 3.4, s < 0 ? '#9db4ec' : '#fff0d6', s < 0 ? 0.5 : 0.8), m.clone().multiply(at(along(s, i ? z1 - w / 2 : z0 + w / 2), 3.4, i ? 4.6 : 1.4))));
      }
      dado(m, ...[along(s, POSTS[2] + 5), along(s, POSTS[3] - 5)].sort((a, b) => a - b));
    }
    // at the front: four sliding doors with hills in ink on them
    const front = at(0, F, size.front, [0, Math.PI, 0]);
    timbers(front, -size.x, size.x);
    for (const x of [-155, 155]) post(front, x);
    S.lay([
      [wall(300, LINTEL - 3.4, 40), { skin: 'wash', fixed: true }, at(0, 3.4, 1)],
      ...[-150, -75, 0, 75, 150].map((x) => [box(2.6, LINTEL - 3.4, 2.4, 0.4), lacquer, at(x, (LINTEL + 3.4) / 2, 1.6)]),
      ...[-1, 1].map((e) => [box(300, 2.4, 2.4, 0.4), lacquer, at(0, e > 0 ? LINTEL - 1.2 : 4.6, 1.6)]),
      ...[-81.5, -68.5, 68.5, 81.5].map((x) => [turned([[0, 0], [2.7, 0, 0.3], [2.7, 0.6, 0.3], [2, 0.6, 0.2], [1.8, 0.2, 0.2], [0, 0.2]], { seg: 24 }).rotateX(Math.PI / 2), bronze, at(x, 82, 1.1)]),
    ], front);

    // at the back: a wall of earth with the round window in it, and the alcove
    const back = at(0, F, size.back);
    const { x0, x1, deep: recess, floor: step, top: head } = NICHE;
    const face = new THREE.Shape([[-size.x, 0], [x0, 0], [x0, head], [x1, head], [x1, 0], [size.x, 0], [size.x, TALL], [-size.x, TALL]].map((p) => new THREE.Vector2(...p)));
    const hole = new THREE.Path();
    hole.absarc(ROUND.x, ROUND.y - F, ROUND.r, 0, 2 * Math.PI, true);
    face.holes = [hole];
    S.add(plate(face, 8, { round: 0.4, steps: 1, seg: 72 }).rotateX(Math.PI / 2), earth, back.clone().multiply(at(0, 0, -8)));
    timbers(back, -size.x, x0 - 11, true);
    S.add(box(x1 - x0 + 14, 8, 9, 0.6), dark, back.clone().multiply(at((x0 + x1) / 2 - 2, head + 5, 4.5))); // the beam over the alcove
    S.add(box(x1 - x0 + 14, 4.5, 4.5, 0.6), dark, back.clone().multiply(at((x0 + x1) / 2 - 2, TALL - 2.2, 2.2)));
    for (const x of [-155, 155]) post(back, x);
    dado(back, -150, x0 - 11);
    S.lay([
      [wall(2 * ROUND.r + 12, 2 * ROUND.r + 12, 30), { skin: 'glaze', color: '#050608', rough: 2, relief: 0, glow: [1, 2], bare: true }, at(ROUND.x, ROUND.y - F - ROUND.r - 6, -9)],
      [turned([[ROUND.r - 0.6, 0], [ROUND.r + 3.6, 0, 0.5], [ROUND.r + 3.6, 2.4, 0.8], [ROUND.r - 0.6, 2.4, 0.5], [ROUND.r - 0.6, 0]], { seg: 72 }).rotateX(Math.PI / 2), dark, at(ROUND.x, ROUND.y - F, 0)],
    ], back);
    // the alcove: a post that was left as it grew, a floor of one board a step up, and behind it nothing but the wall
    const [nx, nw] = [(x0 + x1) / 2, x1 - x0];
    const niche = { skin: 'earth', color: '#d9cfae' };
    S.lay([
      [turned([[0, 0], [5.6, 0, 0.5], [5.9, 60, 20], [5.4, 130, 30], [5.7, 200, 20], [5.5, TALL, 0.5], [0, TALL]], { seg: 24 }), { skin: 'timber', color: '#e6b890', upright: true, rough: 0.6 }, at(x0 - 5.5, 0, 4)],
      [box(nw, step, recess + 2, 0.5), { skin: 'timber', color: '#d8c0a8', rough: 0.7 }, at(nx, step / 2, -recess / 2 + 1)],
      [box(nw + 1, step + 0.6, 3, 0.8), lacquer, at(nx, step / 2, 1.2)],
      [wall(nw, head - step, 24), niche, at(nx, step, -recess)],
      [wall(recess, head - step, 24), niche, at(x0, step, -recess / 2, [0, Math.PI / 2, 0])],
      [wall(recess, head - step, 24), niche, at(x1, step, -recess / 2, [0, -Math.PI / 2, 0])],
      [wall(nw, recess, 24).rotateX(Math.PI / 2), niche, at(nx, head, -recess)],
    ], back);
    // the scroll. It hangs deeper than the room is, so it is told that the wall is that much further away
    const hung = [nx - 6, F + 172, size.back - recess + 1.3];
    const mount = { skin: 'timber', color: '#4a4038' };
    const scroll = hang({ at: hung, cord: 2.4, high: 131, r: -(recess - 0.8), pieces: [
      ...[-1, 1].map((e) => [rod([v3(e * 15, -3.6, 0), v3(0, 0, 0)], 0.13, { seg: 5 }), cloth('#b8a070')]),
      [box(45.5, 1.3, 1, 0.3), mount, at(0, -4, 0)],
      [wall(44, 124, 31), { skin: 'scroll', fixed: true }, at(0, -128.4, 0.25)],
      [rod([v3(-22, -129, 0), v3(22, -129, 0)], 1.25, { seg: 12 }), { skin: 'paper', color: INDIGO }],
      ...[-1, 1].map((e) => [turned([[0, 0], [1.5, 0, 0.3], [1.7, 1.6, 0.4], [1.2, 2.2, 0.3], [0, 2.2]], { seg: 16 }).rotateZ((-e * Math.PI) / 2), mount, at(e * 22.4, -129, 0)]),
    ] });
    // it is a sheet of paper: the air soon stops it, it stays between the walls of the alcove, and there it has no room to fall upwards
    const [swing, held, pull] = [scroll.step.bind(scroll), scroll.keep.bind(scroll), v3(0, 0, 0)];
    scroll.step = (h, g, jolt, room) => {
      swing(h, pull.set(g.x, Math.min(g.y, -90), g.z), jolt, room);
      scroll.va.multiplyScalar(1 - 1.1 * h);
      scroll.vb.multiplyScalar(1 - 1.1 * h);
    };
    scroll.keep = (p, v, room) => {
      held(p, v, room);
      const x = Math.max(x0 + 25, Math.min(x1 - 25, p.x));
      if (x !== p.x) { p.x = x; v.x *= -0.2; }
    };
    // one flower, in a vase cut from bamboo, on a black board
    const green = { skin: 'glaze', color: '#24361c', rough: 1.6 };
    const red = { skin: 'glaze', color: VERMILION, rough: 2 };
    const bloom = [5, 5, 3].flatMap((n, row) => Array.from({ length: n }, (_, k) => { // three rings of petals, the inner ones closer and more upright
      const a = ((k + 0.5 * row) / n) * 2 * Math.PI;
      const [r, long, up1] = [[2, 1.9, 0.5], [1.25, 1.6, 0.95], [0.6, 1.1, 1.25]][row];
      return [ball(1, 14).scale(long, 0.26, long * 0.86), row ? red : { ...red, color: '#c23420' }, at(r * Math.cos(a), 0.4 + 0.45 * row, r * Math.sin(a)).multiply(at(0, 0, 0, [0, -a, 0])).multiply(at(0, 0, 0, [0, 0, up1]))];
    }));
    const leafy = (len, wide) => plate(outline([[-len, 0], [-0.5 * len, 0.75 * wide], [0.15 * len, wide], [0.7 * len, 0.45 * wide], [len, 0], [0.7 * len, -0.45 * wide], [0.15 * len, -wide], [-0.5 * len, -0.75 * wide]], 0.5), 0.16, { round: 0.05, steps: 1, seg: 4 });
    S.lay([
      [box(26, 0.8, 19, 0.3), lacquer, at(0, 0.4, 0)],
      [turned([[0, 0.8], [4.3, 0.8, 0.3], [4.3, 11, 0.2], [4.6, 11.5, 0.3], [4.3, 12, 0.2], [4.3, 25, 0.3], [3.6, 25, 0.2], [3.6, 19, 0.2], [0, 19]], { seg: 28 }), { skin: 'glaze', color: '#8f8450', rough: 1.7, upright: true }, at(-2, 0, 0)],
      [rod([v3(-2, 19, 0), v3(-1, 29, 0.6), v3(2.6, 36, 2), v3(7.6, 40, 3.6)], 0.3, { seg: 6, smooth: true, per: 0.5 }), { skin: 'timber', color: '#9a8a70' }],
      ...[[0.4, 31, 1.2, 0.5, -0.9], [4.4, 37.6, 2.8, -0.3, 0.4], [-2.4, 27, 0.2, 2.4, 0.5]].map(([x, y, z, turn, tilt]) => [leafy(3.1, 1.3), green, at(x, y, z, [tilt * 0.4, turn, tilt])]),
      ...[...bloom, [ball(0.7, 12).scale(1, 1.3, 1), gold, at(0, 1.5, 0)]].map(([g, paint, m]) => [g, paint, at(8.3, 40, 4.2, [0.95, 0, -0.45]).multiply(m)]),
      [ball(0.8, 12).scale(1, 1.5, 1), red, at(-0.6, 30.4, 0.5, [0.2, 0, 0.3])], // a bud
      [ball(1, 12).scale(1.5, 0.16, 1.1), red, at(12, 0.9, 5.4, [0, 0.7, 0])], // and a petal that has fallen
    ], back.clone().multiply(at(x1 - 28, step, -recess / 2 - 1)));

    // ---- the lanterns: paper on a frame of wood, a flame in a dish. They stand on their trays and rock when the ground shakes ----
    const shade = { skin: 'paper', color: '#5a5246', glow: [10, 1], bare: true }; // dark paint that glows strongly: on pale paper the lamp right behind it would burn a hole into the picture
    const lantern = () => {
      const [w, y0, y1, top] = [22, 9, 57, 63];
      const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      return [
        ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [box(1.8, top - 1.6, 1.8, 0.35), up, at((a * w) / 2, (top + 1.6) / 2, (b * w) / 2)]),
        ...[y0, y1, top - 1].flatMap((y) => sides.map(([a, b]) => [box(a ? 1.5 : w, 1.7, a ? w : 1.5, 0.3), dark, at((a * w) / 2, y, (b * w) / 2)])),
        [box(w, 1, w, 0.3), dark, at(0, y0, 0)],
        ...sides.flatMap(([a, b]) => [
          [box(a ? 0.24 : w - 1.6, y1 - y0, a ? w - 1.6 : 0.24, 0.08, 1), shade, at(a * (w / 2 - 0.5), (y0 + y1) / 2, b * (w / 2 - 0.5))],
          [slat(a ? 0.7 : w - 1.6, 0.8, a ? w - 1.6 : 0.7), dark, at(a * (w / 2 - 0.1), y0 + (y1 - y0) * 0.64, b * (w / 2 - 0.1))],
        ]),
        [rod([v3(-w / 2, top - 1, 0), v3(-w / 2, top + 9, 0), v3(w / 2, top + 9, 0), v3(w / 2, top - 1, 0)], 0.75, { seg: 8, bend: 3.4 }), dark],
        [turned([[0, 0], [1, 0, 0.2], [1.2, 12, 0.3], [4.6, 13, 0.4], [5.2, 14.6, 0.4], [4.6, 14.6, 0.2], [3.8, 13.8, 0.3], [0, 13.8]], { seg: 20 }), iron, at(0, y0 + 0.5, 0)],
        [ball(1.5, 14).scale(1, 2, 1), { skin: 'paper', color: '#fff2dc', glow: [3.4, 0], bare: true }, at(0, FLAME, 0)],
      ];
    };
    LANTERNS.forEach(([x, z], i) => {
      S.add(box(28, 1.6, 28, 0.6), lacquer, at(x, F + 0.8, z, [0, 0.2 + i, 0]));
      const lean = { x: 0, z: 0, vx: 0, vz: 0 };
      move(lantern().map(([g, paint, m]) => [g, paint, at(0, 1.6, 0, [0, 0.2 + i, 0]).multiply(m || at(0, 0, 0))]), (w, q, t, dt, room) => {
        const shake = room.shaking || 0;
        for (let n = 0, h = Math.min(dt, 0.05) / 3; n < 3; n++) { // a pendulum upside down, held by its four feet
          lean.vx += (-52 * lean.x - 1.5 * lean.vx + shake * 3.4 * Math.sin(t * 11 + i * 2)) * h;
          lean.vz += (-52 * lean.z - 1.5 * lean.vz + shake * 3.4 * Math.sin(t * 13 + i * 3 + 1)) * h;
          lean.x = Math.max(-0.14, Math.min(0.14, lean.x + lean.vx * h));
          lean.z = Math.max(-0.14, Math.min(0.14, lean.z + lean.vz * h));
        }
        w.set(x, F, z, 1);
        const burns = Math.min(1, (room.now.level * room.spec.level) / 0.62); // when the evening goes dark it is the lanterns that go down: what is left is the moon
        room.lamps[i].k = STRONG[i] * burns;
        if (!i) {
          room.lamps[LANTERNS.length].k = BOUNCE * (2.4 - 1.4 * burns);
          room.sides[0].k = MOONLIT * (1.8 - 0.8 * burns);
        }
        q.set(Math.sin(lean.x / 2), 0, Math.sin(lean.z / 2), 1).normalize();
      });
      lamp({ at: [x, F + FLAME + 4, z], k: STRONG[i], size: 9, flicker: 0.025 });
    });
    lamp({ at: [-76, F + 30, -24], k: BOUNCE, size: 55, color: '#9db4f0', own: true }); // the moon again, from the mats it falls on
    onMachine({ color: '#a9bdf5', k: MOONLIT }, { color: look.light, k: 1.05 }); // the moon, and the lanterns

    // ---- the table of the painter ----------------------------------------------
    const table = { skin: 'timber', color: '#e8c8a4', rough: 0.75 };
    S.lay([
      [box(84, 2.4, 36, 0.9), table, at(0, TOP - 1.2, 0)],
      ...[-1, 1].flatMap((e) => [
        [box(2.4, TOP - 2.4, 31, 0.8), { ...table, upright: true }, at(e * 36, (TOP - 2.4) / 2, 0)],
        [rod([v3(e * 41, TOP + 0.3, -16.6), v3(e * 41, TOP + 0.3, 16.6)], 1, { seg: 10 }), table], // so that a brush does not roll off
      ]),
      [box(70, 4, 1.6, 0.5), table, at(0, TOP - 9, -12)],
      [box(32, 0.3, 34, 0.12, 1), cloth(INDIGO), at(-1, TOP + 0.15, 0)], // felt under the paper
      // the ink stone: ink has been rubbed, and stands in it
      [box(9.6, 2, 15, 0.5), { ...ink, color: '#1b1b20' }, at(31, TOP + 1, -5)],
      [plate(Object.assign(outline([[-4.8, -7.5], [4.8, -7.5], [4.8, 7.5], [-4.8, 7.5]], 0.5), { holes: [new THREE.Path([[-3.8, -6.3], [3.8, -6.3], [3.8, 6.3], [-3.8, 6.3]].map((p) => new THREE.Vector2(...p)))] }), 0.6, { round: 0.15, steps: 1, seg: 4 }), { ...ink, color: '#1b1b20' }, at(31, TOP + 2, -5)],
      [box(7.6, 0.16, 12.6, 0.05, 1), { skin: 'glaze', color: '#050506', rough: 0.3, relief: 0 }, at(31, TOP + 2.1, -5)],
      // a rest for brushes that are in use
      [rod([v3(-2.6, 0, 0), v3(-1.4, 1.7, 0), v3(0, 0.9, 0), v3(1.4, 1.7, 0), v3(2.6, 0, 0)], 0.62, { seg: 8, smooth: true, per: 1 }), { skin: 'glaze', color: '#9fc0b0', rough: 1 }, at(20, TOP + 0.55, -8.4)],
      // and the rack for the others
      [box(22, 1.3, 6.4, 0.5), table, at(-30, TOP + 0.65, -10)],
      ...[-1, 1].map((e) => [turned([[0, 0], [0.9, 0, 0.2], [0.7, 2, 0.4], [0.7, 25, 0.3], [1, 26, 0.3], [0, 26.6]], { seg: 12 }), table, at(-30 + e * 9.4, TOP + 1.2, -10)]),
      [box(23, 1.3, 1.5, 0.5), table, at(-30, TOP + 25.6, -10)],
      ...[-6.2, 0, 6.2].map((x) => [rod([v3(0, 0, 0), v3(0, 0, 2.2)], 0.22, { seg: 6 }), bronze, at(-30 + x, TOP + 25.4, -10)]),
    ], TABLE);
    const on = (x, z, y = 0) => v3(x, TOP + y, z).applyMatrix4(TABLE).toArray();
    const cane = { skin: 'paper', color: '#d9b672', rough: 0.55, relief: 0.3 };
    const hair = { skin: 'cloth', color: '#e9dcc0', relief: 0.5 };
    /** A brush that hangs by its loop at 0, 0, 0, its hair `len` below. wet: how much of the hair is black with ink. */
    const brush = (len, k, wet = 0.5) => {
      const [tip, tuft] = [-len, len * 0.27];
      return [
        [ring(0.55, 0.09, 5, 12).rotateX(Math.PI / 2), cloth('#b8a070'), at(0, -0.5, 0)],
        [rod([v3(0, -1, 0), v3(0, tip + tuft + 0.8, 0)], 0.42 * k, { seg: 8 }), cane],
        [turned([[0.36 * k, tip + tuft], [0.62 * k, tip + tuft, 0.1], [0.62 * k, tip + tuft + 1.4, 0.15], [0.36 * k, tip + tuft + 1.4]], { seg: 10 }), lacquer],
        [turned([[0, tip + tuft * wet], [0.16 * k + 0.5 * k * wet, tip + tuft * wet, 0], [0.66 * k, tip + tuft * 0.82, 0.4], [0.5 * k, tip + tuft, 0.1], [0, tip + tuft]], { seg: 10 }), hair],
        ...(wet ? [[turned([[0, tip, 0], [0.16 * k + 0.5 * k * wet, tip + tuft * wet, 0], [0, tip + tuft * wet, 0]], { seg: 10 }), ink]] : []),
      ];
    };
    [[-6.2, 21, 1, 0], [0, 23, 1.5, 0], [6.2, 19, 0.8, 0.3]].forEach(([x, len, k, wet]) => hang({ at: on(-30 + x, -8.1, 25.2), cord: 1.5, high: len, r: 2, pieces: brush(len, k, wet) }));
    // two brushes lie across the rest, their wet ends up
    [[18.4, 20, 1.2, 0.09], [21.8, 18, 0.9, -0.06]].forEach(([x, len, k, turn]) => {
      const high = 0.45 * k + 0.11 * (len / 2);
      const lying = at(-len / 2, high, 0, [0, 0, Math.PI / 2]);
      lay({ at: on(x, -1.5), turn: [0, Math.PI / 2 + turn, 0.11], r: len / 2, high, pieces: brush(len, k, 0.7).slice(1).map(([g, paint]) => [g, paint, lying]) });
    });
    // paper: the sheet with the circle that has just been brushed, and one that has slid off the table
    const sheet = () => [box(23, 0.12, 31, 0.04, 1), { skin: 'paper', color: '#fff6e4', relief: 0.5 }, at(0, 0.06, 0)];
    lay({ at: on(-0.6, 0, 0.3), turn: [0, -0.04, 0], r: 12, high: 0.06, pieces: [sheet(), [stroke(circle(7.6, 2.0, 0.93, 2.5)), ink, at(0, 0, -1)]] });
    lay({ at: [-58, F, -13], turn: [0, 0.55, 0], r: 12, high: 0.06, pieces: [sheet(), [stroke(circle(7, 2.4, 0.42, 2.3, 24)), ink, at(1, 0, 1)], [disc(0.9, 0.02, 0).translate(0, 0.13, 0), ink, at(-6.5, 0, 9)], [disc(0.45, 0.02, 0).translate(0, 0.13, 0), ink, at(-4.6, 0, 10.4)]] });
    lay({ at: on(-1, -13.2, 0.43), turn: [0, 0.03, 0], r: 9, high: 0.5, pieces: [[box(19, 1, 1.6, 0.35), bronze, at(0, 0.5, 0)]] }); // a weight on the paper
    lay({ at: on(31.2, 2.6, 2.6), turn: [0.09, 0.5, 0], r: 4.4, high: 0.5, pieces: [[box(1.9, 1, 8.4, 0.18), ink, at(0, 0.5, 0)], [box(1.96, 1.06, 1.1, 0.18), gold, at(0, 0.5, 2.4)]] }); // the stick of ink, on the edge of the stone
    lay({ at: on(29.6, 11.6), turn: [0, 2.3, 0], r: 3.4, high: 1.7, pieces: [ // water for the ink, drop by drop
      [turned([[0, 0], [2.1, 0, 0.4], [3.1, 1.3, 1.2], [2.5, 3, 1], [0.9, 3.4, 0.3], [0.55, 3.1, 0.15], [0, 3.1]], { seg: 24 }), { skin: 'glaze', color: '#9fc0b0', rough: 0.8 }],
      [rod([v3(2.5, 1.9, 0), v3(4.2, 2.9, 0)], 0.3, { seg: 7 }), { skin: 'glaze', color: '#9fc0b0', rough: 0.8 }],
    ] });
    // where the painter kneels
    lay({ at: [-100, F, 3], turn: [0, 0.07, 0], r: 30, high: 3.6, pieces: [
      [box(54, 7.2, 54, 3.4, 3), cloth('#3c4b82'), at(0, 3.6, 0)], [ball(1.3, 12).scale(1, 0.5, 1), cloth('#c9a24a'), at(0, 6.9, 0)],
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [ball(1.1, 10), cloth('#c9a24a'), at(a * 25.6, 3.6, b * 25.6)]),
    ] });

    // ---- the brazier, and the kettle on it --------------------------------------
    const [bx, bz] = BRAZIER;
    const ember = { skin: 'iron', color: '#ffffff', glow: [1.2, 4], bare: true };
    S.lay([
      [turned([[0, 0], [12, 0, 1], [17.4, 5, 5], [18, 15, 4], [16.6, 21, 0.8], [15.2, 21, 0.5], [15.8, 15, 3], [0, 15]], { seg: 44 }), { skin: 'glaze', color: INDIGO, rough: 0.9 }],
      [disc(15.6, 2.4, 0.3), { skin: 'earth', color: '#cfc8bc' }, at(0, 14.4, 0)], // ash
      ...[[-3, 1.5, 0.4], [2.6, -2, 1.9], [0.4, 3.4, 2.7]].flatMap(([x, z, turn]) => [
        [rod([v3(-2.6, 0, 0), v3(2.6, 0, 0)], 1.25, { seg: 7 }), { skin: 'iron', color: '#3a3634' }, at(x, 17.2, z, [0, turn, 0])],
        [rod([v3(-2.2, 0, 0), v3(2.2, 0, 0)], 1.05, { seg: 7 }), ember, at(x, 17.75, z, [0, turn, 0])],
      ]),
      [ring(8.4, 0.5, 6, 28), iron, at(0, 21, 0)],
      ...[0.5, 2.6, 4.7].map((a) => [rod([v3(8.4 * Math.cos(a), 21, 8.4 * Math.sin(a)), v3(10.4 * Math.cos(a), 15.5, 10.4 * Math.sin(a))], 0.5, { seg: 6 }), iron]),
    ], at(bx, F, bz));
    const spout = v3(14.8, 11.2 - 7, 0); // where the steam leaves the kettle, from its middle
    const kettle = lay({ at: [bx, F + 21.5, bz], turn: [0, 2.5, 0], r: 11, high: 7, pieces: [
      [turned([[0, 0], [5.5, 0, 1], [9.7, 3, 3], [10.1, 6.4, 3], [7.4, 10.4, 2], [5.3, 11.1, 0.5], [0, 11.1]], { seg: 48 }), cast],
      [turned([[0, 10.9], [5, 10.9, 0.3], [4.6, 11.9, 0.6], [1.2, 12.4, 0.4], [1.7, 13.7, 0.6], [0, 14.3]], { seg: 24 }), { ...cast, color: '#c8b8a0' }],
      [limb([[8.4, 5, 0, 1.7], [11.8, 7, 0, 1.25], [14.4, 10.8, 0, 0.8]], { seg: 12 }), iron],
      [rod([v3(-7.4, 10, 0), v3(-8.4, 17, 0), v3(0, 21.4, 0), v3(8.4, 17, 0), v3(7.4, 10, 0)], 0.55, { seg: 8, smooth: true, per: 2 }), iron],
    ] });
    let thread = null;
    const [tip, lit, glint] = [v3(0, 0, 0), new THREE.Color(), new THREE.Color()];
    move([], (w, q, t, dt, room) => {
      if (!thread) { // the room is there now: give it the steam to look after
        thread = steam(room.shell.uniforms);
        room.group.add(thread.mesh);
        room.small.push(thread);
      }
      const { p, q: turn } = room.loose[kettle];
      thread.foot.value.copy(tip.copy(spout).applyQuaternion(turn).add(p));
      const g = room.gravity.length();
      if (g > 40) thread.up.value.copy(room.gravity).multiplyScalar(-1 / g); // it rises against whatever pulls
      const u = room.shell.uniforms;
      lit.copy(u.above.value).multiplyScalar(0.9);
      for (let i = 0; i < 4; i++) {
        const { x, y, z } = u.lampAt.value[i];
        lit.add(glint.copy(u.lampHue.value[i]).multiplyScalar(260 / (tip.set(x, y, z).distanceToSquared(thread.foot.value) + 900)));
      }
      thread.hue.value.copy(lit).multiplyScalar(0.5);
    });
  },
  /** On the bar: a bowl of tea that is getting cold, and a seal with its paste. */
  bar: (view) => {
    const { box: block, turned: lathe, disc: round } = fine;
    const clay = view.mat({ color: '#1c1a18', roughness: 0.42 }, {}, 'plastic');
    const tea = view.mat({ color: '#46551f', roughness: 0.75 }, {}, 'plastic');
    const china = view.mat({ color: '#e9e4d6', roughness: 0.25 }, {}, 'plastic');
    const paste = view.mat({ color: '#93210f', roughness: 0.7 }, {}, 'plastic');
    const stone = view.mat({ color: '#cfc6a8', roughness: 0.35 }, {}, 'plastic');
    return [
      { x: -21, r: 1.7, high: 0.8, turn: [0, 0.4, 0], pieces: [
        [lathe([[0, 0], [0.75, 0, 0.05], [0.8, 0.22, 0.08], [1.5, 0.7, 0.5], [1.62, 1.6, 0.2], [1.5, 1.6, 0.05], [1.36, 0.9, 0.4], [0, 0.55]], { seg: 40 }).translate(0, -0.8, 0), clay],
        [round(1.42, 0.05, 0.01).translate(0, 0.42, 0), tea],
      ] },
      { x: 19.6, r: 1.3, high: 0.38, pieces: [
        [lathe([[0, 0], [0.9, 0, 0.05], [1.25, 0.2, 0.2], [1.3, 0.76, 0.12], [1.12, 0.76, 0.04], [1.08, 0.36, 0.1], [0, 0.32]], { seg: 36 }).translate(0, -0.38, 0), china],
        [round(1.1, 0.12, 0.03).translate(0, 0.14, 0), paste],
      ] },
      { x: 22.6, r: 1.3, high: 0.55, turn: [0, 0.5, Math.PI / 2], pieces: [[block(1.1, 2.3, 1.1, 0.14, 3), stone], [block(1, 0.08, 1, 0.03, 1).translate(0, -1.17, 0), paste]] },
    ];
  },
};
