// A child's room at night: moonlight through the window, a night-light that throws turning stars on walls and ceiling, a bed with
// a patchwork quilt that something friendly crawls about under, toys, a little train that still goes round, and a wardrobe that
// is not quite shut.
import * as THREE from 'three';
import { GROUND } from './shell.js';
import { SURFACES, around, at, ball, book, box, ceiling, dice, disc, fine, outline, plate, ring, rod, turned, v3, wall } from './props.js';

const size = { x: 150, back: -140, front: 215, top: 170 };
const F = GROUND;
const PANE = { z0: -84, z1: 4, y0: -16, y1: 92 }; // the window in the wall on the right
const DADO = 62;
const LIGHT = [70, F + 76, -121]; // the night-light
const BED = { x: -147, w: 88, z0: -134, z1: 58, y: F + 48 };
const TRACK = { x: 98, z: 34, a: 37, b: 46 }; // the oval of the little train

const floor = {
  tones: ['#6b4a30', '#a87c52', '#3a2718', '#cfa679'],
  glsl: `
  void make(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    // broad boards with nails
    vec2 q = vec2(p.y + 300.0, p.x + 304.0);
    float row = floor(q.y / 16.0);
    float x = q.x / 170.0 + h1(row * 3.7);
    float id = h2(vec2(floor(x), row));
    float across = fract(q.y / 16.0) * 16.0;
    float edge = min(min(across, 16.0 - across), min(fract(x), 1.0 - fract(x)) * 170.0);
    float fibre = rough5(vec2(q.x / 9.0, q.y / 0.8) + id * 77.0, many);
    vec2 w = vec2(q.x / 34.0, q.y / 7.0) + id * 31.0;
    float ring = 0.5 + 0.5 * sin(6.2831 * (w.y * 1.4 + 1.5 * hills(w, many)));
    s.col = mix(tones[0], tones[1], clamp(0.25 + 0.4 * id + 0.35 * ring + 0.6 * (fibre - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.25 * ring);
    s.col = mix(tones[2], s.col, smoothstep(0.1, 0.6, edge));
    vec2 nail = vec2(abs(min(fract(x), 1.0 - fract(x)) * 170.0 - 3.0), abs(abs(across - 8.0) - 5.0));
    float head = smoothstep(0.55, 0.4, length(nail));
    s.col = mix(s.col, vec3(0.05), head * 0.8);
    s.high = 0.25 * smoothstep(0.0, 0.8, edge) + 0.10 * fibre + 0.06 * ring - 0.08 * head;
    s.rough = 0.42 + 0.2 * fibre + 0.12 * rough5(p / 30.0 + 40.0, many);
    s.metal = 0.0;
    // a round rug, plaited from old clothes
    float r = length(p + vec2(0.0, 4.0));
    float R = 122.0;
    if (r < R) {
      float a = atan(p.y + 4.0, p.x);
      const float wide = 5.2;
      float ringNo = floor((R - r) / wide);
      float c = fract((R - r) / wide) - 0.5;
      float along = a * r / 3.6 + h1(ringNo) * 9.0;
      float lean = c > 0.0 ? along + c * 1.9 : along - c * 1.9 + 0.5;
      float cell = fract(lean) - 0.5;
      float round1 = sqrt(max(0.0, 1.0 - 3.4 * cell * cell)) * sqrt(max(0.0, 1.0 - 14.0 * (abs(c) - 0.24) * (abs(c) - 0.24)));
      float n = mod(ringNo, 9.0);
      vec3 hue = n < 1.0 ? vec3(0.50, 0.14, 0.10) : n < 2.0 ? vec3(0.52, 0.32, 0.10) : n < 3.0 ? vec3(0.44, 0.40, 0.32) : n < 4.0 ? vec3(0.09, 0.27, 0.29) : n < 5.0 ? vec3(0.05, 0.10, 0.25) : n < 6.0 ? vec3(0.44, 0.40, 0.32) : n < 7.0 ? vec3(0.16, 0.28, 0.12) : n < 8.0 ? vec3(0.45, 0.19, 0.20) : vec3(0.22, 0.13, 0.28);
      float one = h2(vec2(floor(lean), ringNo + (c > 0.0 ? 40.0 : 0.0)));
      float weave = rough5(vec2(lean * 3.0, c * 12.0) + ringNo * 3.0, many);
      s.col = hue * (0.55 + 0.75 * one) * (0.45 + 0.65 * round1) * (0.75 + 0.5 * weave);
      s.high = 0.9 * round1 + 0.2 * weave;
      s.rough = 1.0;
    } else s.col *= 1.0 - 0.5 * exp((R - r) * 0.5);
  }`,
};

const glsl = {
  help: `
  float pane(vec2 q, float bars) {
    vec2 a = vec2(${PANE.z0.toFixed(1)}, ${PANE.y0.toFixed(1)});
    vec2 b = vec2(${PANE.z1.toFixed(1)}, ${PANE.y1.toFixed(1)});
    vec2 d = min(q - a, b - q);
    vec2 n = vec2(2.0, 3.0);
    vec2 cell = abs(fract((q - a) / (b - a) * n) - 0.5) * (b - a) / n;
    vec2 bar = (b - a) / n * 0.5 - cell;
    return min(min(d.x, d.y), min(bar.x, bar.y) - bars);
  }
  /** Where the night-light has a hole in the shape of a star. */
  float starry(vec3 d, float soft) {
    float e = asin(clamp(d.y, -1.0, 1.0));
    float row = floor(e / 0.40);
    float n = max(3.0, floor(13.5 * cos((row + 0.5) * 0.40)));
    float u = (atan(d.z, d.x) + time * 0.06) / 6.2831 * n + row * 0.37;
    vec2 q = vec2((fract(u) - 0.5) * 6.2831 / n * cos(e), (fract(e / 0.40) - 0.5) * 0.40);
    float big = 0.6 + 0.5 * fract(sin(row * 7.7 + floor(u + 40.0) * 3.1) * 91.0);
    return smoothstep(soft, -soft, star5(q, 0.135 * big));
  }`,
  gobo: 'float gobo(vec3 d) { return 0.07 + 2.3 * starry(d, 0.012); }',
  /** Something crawls about under the quilt: up and down, and it breathes. */
  bend: `
  void bend(inout vec3 p, inout vec3 n, vec2 glow) {
    if (glow.y < 8.5) return;
    vec2 c = vec2(${(BED.x + 46).toFixed(1)} + 19.0 * sin(time * 0.31), -14.0 + 44.0 * sin(time * 0.19 + 1.0) + 9.0 * sin(time * 0.53));
    vec2 d = p.xz - c;
    float h = (15.0 + 1.2 * sin(time * 2.0)) * exp(-dot(d, d) / 330.0) * n.y;
    vec2 e = d - vec2(17.0 * cos(time * 0.31), 14.0 * cos(time * 0.19 + 1.0)) * 0.9; // a smaller bump goes before it: its head
    float h2 = 7.0 * exp(-dot(e, e) / 90.0) * n.y;
    p.y += h + h2;
    n = normalize(n + vec3(d.x, 0.0, d.y) * h / 165.0 + vec3(e.x, 0.0, e.y) * h2 / 45.0);
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) return hue * glow.x * level * (0.35 + 0.65 * facing);
    if (glow.y < 2.5) { // night behind the window: the moon, stars, hills
      vec2 q = vec2(p.z + (p.z - from.z) * 0.12, p.y + (p.y - from.y) * 0.12);
      vec2 m = q - vec2(-78.0, 74.0);
      float moon = smoothstep(9.4, 8.8, length(m));
      vec2 i = floor(q / 9.0);
      float star = smoothstep(0.07, 0.0, length(fract(q / 9.0) - 0.2 - 0.6 * vec2(n1(i), n1(i + 5.0)))) * step(0.45, n1(i + 2.0));
      float hill = -14.0 + 16.0 * wave(vec2(q.x * 0.03, 2.0)) + 5.0 * wave(vec2(q.x * 0.11, 6.0));
      vec3 sky = mix(vec3(0.05, 0.10, 0.28), vec3(0.015, 0.03, 0.11), smoothstep(-20.0, 90.0, q.y)) + vec3(0.12, 0.16, 0.26) * exp(-length(m) * 0.045);
      float puff = smoothstep(0.52, 0.8, waves(vec2(q.x * 0.03 + time * 0.012, q.y * 0.07)));
      sky = mix(sky + star * 0.8, vec3(0.16, 0.20, 0.33), puff * 0.7);
      sky = mix(sky, vec3(1.5, 1.45, 1.25) * (0.75 + 0.35 * waves(m * 0.35)), moon * (1.0 - 0.8 * puff));
      return mix(vec3(0.008, 0.012, 0.03), sky, smoothstep(0.0, 0.6, q.y - hill)) * glow.x;
    }
    if (glow.y < 3.5) return hue * glow.x * (0.10 + 1.6 * starry(normalize(p - vec3(${LIGHT.map((x) => x.toFixed(1)).join(', ')})), 0.03)) * level;
    // two eyes in the dark. They blink, and look about
    float t = fract(time * 0.13 + 0.2);
    float lid = t < 0.03 || (t > 0.05 && t < 0.075) ? 0.0 : 1.0;
    vec2 look = vec2(sin(floor(time * 0.31) * 2.4), 0.35 * sin(floor(time * 0.31) * 5.1)) * 0.10;
    return hue * glow.x * lid * smoothstep(0.07, 0.10, length((uv - look * 0.6) * vec2(1.7, 1.0)));
  }`,
  ground: 'vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }',
  sun: `
  vec3 sunlight(vec3 p) {
    float t = (p.x - high.x) / sunTo.x;
    vec2 q = p.zy - sunTo.zy * t;
    return vec3(smoothstep(-0.3 - t * 0.003, 0.4 + t * 0.004, pane(q, 1.6)));
  }
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.zy / sunTo.x;
    vec2 q = o.zy - lean * (o.x - high.x);
    vec2 dq = d.zy - lean * d.x;
    vec2 e = 1.0 / (dq + vec2(0.00001));
    vec2 way = between(q.y, e.y, ${PANE.y0.toFixed(1)}, ${PANE.y1.toFixed(1)});
    vec2 wide = between(q.x, e.x, ${PANE.z0.toFixed(1)}, ${PANE.z1.toFixed(1)});
    way = vec2(max(max(way.x, wide.x), 0.0), min(min(way.y, wide.y), far));
    if (way.y <= way.x) return vec3(0.0);
    const vec2 one = vec2(${((PANE.z1 - PANE.z0) / 2).toFixed(2)}, ${((PANE.y1 - PANE.y0) / 3).toFixed(2)});
    float sum = 0.0;
    for (int j = 0; j < 3; j++) { // the panes one by one: between them the bars throw their shadow into the air
      float y = ${PANE.y0.toFixed(1)} + one.y * float(j);
      vec2 row = between(q.y, e.y, y + 1.6, y + one.y - 1.6);
      row = vec2(max(row.x, way.x), min(row.y, way.y));
      for (int i = 0; i < 2; i++) {
        float z = ${PANE.z0.toFixed(1)} + one.x * float(i);
        vec2 s = between(q.x, e.x, z + 1.6, z + one.x - 1.6);
        sum += max(0.0, min(s.y, row.y) - max(s.x, row.x));
      }
    }
    vec3 m = o + d * 0.5 * (way.x + way.y);
    sum *= 0.45 + 1.1 * wave(vec2(m.z * 0.05 + time * 0.03, m.y * 0.03 + m.x * 0.03));
    return vec3(sum);
  }`,
};

const extra = {
  /** Wallpaper: a night sky with clouds, moons and stars. */
  paper: {
    tile: 80, tones: ['#27406a', '#35548a', '#8fa9d6', '#e8cf8a'],
    glsl: `
    float puff(vec2 p) { return min(min(length(p) - 4.4, length(p - vec2(5.2, -0.8)) - 3.3), min(length(p + vec2(5.0, 1.0)) - 3.0, max(abs(p.x) - 6.4, abs(p.y + 2.4) - 1.7))); }
    void make(vec2 p, out Stuff s) {
      vec2 g = vec2(40.0);
      vec2 k = mod(floor(p / g), 2.0);
      vec2 q = (fract(p / g) - 0.5) * g;
      float fine = rough5(p / 2.5, vec2(32.0));
      float c = min(puff(q - vec2(-7.0, 8.0) - k.yx * vec2(5.0, 3.0)), puff((q - vec2(10.0, -11.0) + k * 3.0) * 1.35) / 1.35);
      vec2 m = q - vec2(11.0, 9.0) + k.yx * 3.0;
      float moon = max(length(m) - 3.6, 3.3 - length(m - vec2(1.9, 0.9)));
      float star = 9.0;
      for (int i = 0; i < 5; i++) {
        float f = float(i);
        vec2 d = q - (vec2(h1(f * 3.1 + k.x), h1(f * 5.3 + k.y + 9.0)) - 0.5) * 36.0;
        star = min(star, star5(spin(d, f), 0.7 + 0.8 * h1(f + 2.0)));
      }
      float gold = smoothstep(0.12, -0.12, min(moon, c > 0.3 ? star : 9.0));
      s.col = mix(tones[0], tones[1], 0.5 + 0.5 * (fine - 0.5) + 0.25 * sin(p.y / 80.0 * 6.2831));
      s.col = mix(s.col, tones[2], 0.75 * smoothstep(0.15, -0.15, c) * (0.8 + 0.2 * smoothstep(-6.0, 0.0, q.y)));
      s.col = mix(s.col, tones[3], gold);
      s.high = 0.05 * fine + 0.05 * gold;
      s.rough = 0.85 - 0.3 * gold;
      s.metal = 0.0;
    }`,
  },
  /** Boards with a groove between them, painted. */
  boards: {
    tile: 48, tones: ['#b8c4c4', '#dfe6e0', '#5d6a6c', '#f4f4ea'],
    glsl: `void make(vec2 p, out Stuff s) {
      float x = fract(p.x / 12.0) * 12.0;
      float edge = min(x, 12.0 - x);
      float brush = rough5(vec2(p.x / 0.6, p.y / 12.0), vec2(80.0, 4.0));
      float worn = smoothstep(0.62, 0.8, rough5(p / 12.0, vec2(4.0)) + 0.12 * smoothstep(1.4, 0.4, edge));
      s.high = 0.35 * smoothstep(0.15, 0.9, edge) + 0.06 * brush - 0.08 * worn;
      s.col = mix(tones[0], tones[1], clamp(0.6 + 0.8 * (brush - 0.5), 0.0, 1.0));
      s.col = mix(tones[2], s.col, smoothstep(0.1, 0.6, edge));
      s.col = mix(s.col, vec3(0.30, 0.20, 0.12), worn * 0.6);
      s.rough = 0.5 + 0.2 * brush;
      s.metal = 0.0;
    }`,
  },
  /** Patchwork, padded and stitched. */
  quilt: {
    tile: 108, tones: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
    glsl: `
    vec3 cloth3(float n) {
      n = mod(n, 7.0);
      return n < 1.0 ? vec3(0.46, 0.10, 0.09) : n < 2.0 ? vec3(0.62, 0.36, 0.10) : n < 3.0 ? vec3(0.09, 0.24, 0.30) : n < 4.0 ? vec3(0.62, 0.56, 0.44) : n < 5.0 ? vec3(0.17, 0.30, 0.14) : n < 6.0 ? vec3(0.05, 0.09, 0.27) : vec3(0.52, 0.23, 0.25);
    }
    void make(vec2 p, out Stuff s) {
      vec2 g = p / 18.0;
      vec2 i = mod(floor(g), 6.0);
      vec2 q = (fract(g) - 0.5) * 18.0;
      float k = floor(h2(i + 5.0) * 97.0);
      vec3 a = cloth3(k);
      vec3 b = cloth3(k + 1.0 + floor(h2(i + 8.0) * 5.0));
      float kind = mod(i.x + i.y * 2.0, 6.0);
      float t = 0.0;
      if (kind < 1.0) t = step(length(mod(q, 3.0) - 1.5), 0.75); // dots
      else if (kind < 2.0) t = step(0.5, fract(q.x / 2.6)); // stripes
      else if (kind < 3.0) t = 0.5 * step(0.5, fract(q.x / 3.6)) + 0.5 * step(0.5, fract(q.y / 3.6)); // checks
      else if (kind < 4.0) t = step(abs(q.x) + abs(q.y), 5.4) + step(7.4, abs(q.x) + abs(q.y)) * 0.0;
      else if (kind < 5.0) t = step(star5(q, 6.6), 0.0); // a star sewn on
      else t = step(q.x, q.y);
      float e = 9.0 - max(abs(q.x), abs(q.y));
      float along = abs(q.x) > abs(q.y) ? q.y : q.x;
      float stitch = smoothstep(0.32, 0.14, abs(e - 1.1)) * smoothstep(0.42, 0.34, abs(fract(along / 1.5) - 0.5));
      float shape = kind > 2.5 && kind < 4.5 ? smoothstep(0.0, 1.0, t) : 0.0;
      vec2 w2 = fract(p / 0.4) - 0.5;
      float weave = 1.0 - 1.6 * dot(w2, w2);
      float pull = smoothstep(0.0, 1.0, abs(fract(along / 3.0) - 0.5)) * exp(-e * 0.9);
      s.col = mix(a, b, t) * (0.72 + 0.4 * weave) * (0.85 + 0.3 * rough5(p / 4.5, vec2(24.0)));
      s.col = mix(s.col, vec3(0.75, 0.70, 0.58), stitch * 0.9);
      s.high = 2.6 * (1.0 - exp(-e * 0.42)) + 0.35 * shape - 0.5 * pull - 0.25 * stitch + 0.05 * weave + 0.6 * rough5(p / 13.5, vec2(8.0));
      s.rough = 0.95;
      s.metal = 0.0;
    }`,
  },
  /** Painted wood, for toys: smooth, a little chipped. */
  paint: {
    tile: 40, tones: ['#dedede', '#ffffff', '#8a6a48', '#ffffff'],
    glsl: `void make(vec2 p, out Stuff s) {
      float brush = rough5(vec2(p.x / 4.0, p.y / 0.5), vec2(10.0, 80.0));
      float chip = smoothstep(0.76, 0.80, rough5(p / 5.0, vec2(8.0)));
      s.high = 0.02 * brush - 0.05 * chip;
      s.col = mix(mix(tones[0], tones[1], brush), tones[2], chip * 0.5);
      s.rough = 0.32 + 0.15 * brush + 0.3 * chip;
      s.metal = 0.0;
    }`,
  },
  /** One side of a building block, 8 cm wide, in the corner of a square of 10: a frame with a star in it. */
  block: {
    tile: 10, tones: ['#ffffff', '#f2dfb8', '#d9b98a', '#6e4c2c'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec2 q = p - 4.0;
      float e = 4.0 - max(abs(q.x), abs(q.y));
      float star = smoothstep(0.08, -0.08, star5(q, 2.7));
      float frame1 = smoothstep(0.06, -0.06, abs(e - 0.72) - 0.36);
      float ink = max(star, frame1);
      float grain = rough5(vec2(p.x / 2.5, p.y / 0.25), vec2(4.0, 40.0));
      s.col = mix(tones[1] * (0.8 + 0.3 * grain), tones[0], ink);
      s.high = 0.05 * ink + 0.02 * grain;
      s.rough = 0.5 - 0.15 * ink;
      s.metal = 1.0 - ink; // so that the paint colours the picture and leaves the wood, see \`dye\`
    }`,
  },
  /** A ball in six colours. */
  beach: {
    tile: 60, tones: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
    glsl: `void make(vec2 p, out Stuff s) {
      float n = floor(p.x / 10.0);
      vec3 c = n < 1.0 ? vec3(0.62, 0.05, 0.05) : n < 2.0 ? vec3(0.80, 0.76, 0.66) : n < 3.0 ? vec3(0.75, 0.46, 0.04) : n < 4.0 ? vec3(0.03, 0.18, 0.50) : n < 5.0 ? vec3(0.80, 0.76, 0.66) : vec3(0.05, 0.32, 0.16);
      float e = abs(fract(p.x / 10.0) - 0.5);
      s.high = 0.06 * smoothstep(0.5, 0.47, e);
      s.col = c;
      s.rough = 0.28;
      s.metal = 0.0;
    }`,
  },
};

/** Cloth that hangs: w × h cm, `n` pieces wide, each eight times as high as it is wide. `bulge(x, y)` lays it in folds. */
function folds(w, h, n, bulge) {
  const g = wall(w, h / 8, w / n, (x, y) => bulge(x, y * 8)).scale(1, 8, 1);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 8);
  return g;
}

/** A flat star or crescent to cut out of card or wood. */
const star = (r, n = 5, k = 0.45) => outline(Array.from({ length: 2 * n }, (_, i) => { const a = (i * Math.PI) / n + Math.PI / 2; const l = i % 2 ? r * k : r; return [l * Math.cos(a), l * Math.sin(a)]; }), r * 0.14);
function crescent(r) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0.75, 5.53, false);
  s.absarc(r * 0.46, 0, r * 0.74, 5.05, 1.23, true);
  s.closePath();
  return s;
}

export default {
  size,
  floor,
  glsl,
  sun: { to: [-0.62, -0.765, 0.17], k: 1.6, color: '#9db8ff', air: 0.6 },
  skins: Object.entries({
    paper: extra.paper, boards: extra.boards, quilt: extra.quilt, paint: extra.paint, block: extra.block, beach: extra.beach,
    plush: SURFACES.plush(), cloth: SURFACES.cloth(['#8a8a8a', '#d8d8d8', '#6a6a6a', '#ffffff']), wood: SURFACES.oak(['#7a5232', '#b98a58', '#4a2f1a', '#e0b888']), brass: SURFACES.brass(),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffc46e',
  accent: '#ffd98a',
  above: '#2f3c66',
  below: '#20223a',
  mist: '#070a14',
  cord: '#b9b2a4',
  dust: '#dfe6ff',
  haze: 0.24,
  sky: 3.4,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const rnd = dice(77);
    const paint = (color, more) => ({ skin: 'paint', color, ...more });
    const wood = { skin: 'wood' };
    const cloth = (color, more) => ({ skin: 'cloth', color, ...more });
    const brass = { skin: 'brass' };
    const [RED, YELLOW, BLUE, GREEN, CREAM, TEAL] = ['#c23a2a', '#e8b23a', '#2d5fb0', '#4c8a4a', '#f3e6c8', '#3c8f96'];
    const lay = (pieces, m = null) => { for (const [g, look1, own] of pieces) S.add(g, look1, own && m ? m.clone().multiply(own) : own || m); };
    const tall = size.top - F;
    const [mid, deep] = [(size.front + size.back) / 2, size.front - size.back];

    // walls; the one on the right has the window in it
    const paper = { skin: 'paper', color: look.walls || '#ffffff' };
    const [y0, y1] = [PANE.y0 - F, PANE.y1 - F];
    const right = new THREE.Shape([[-deep / 2, 0], [deep / 2, 0], [deep / 2, tall], [-deep / 2, tall]].map((p) => new THREE.Vector2(...p)));
    const [a0, a1] = [PANE.z0 - mid - 1, PANE.z1 - mid + 1];
    right.holes = [new THREE.Path([[a0, y0 - 1], [a1, y0 - 1], [a1, y1 + 1], [a0, y1 + 1]].map((p) => new THREE.Vector2(...p)))];
    const onRight = at(size.x, F, mid, [0, -Math.PI / 2, 0]);
    S.add(plate(right, 12, { round: 0.4, steps: 1 }).rotateX(Math.PI / 2), paper, onRight.clone().multiply(at(0, 0, -12)));
    around(size, (w, h, side) => wall(side === 'right' ? 1 : w, side === 'right' ? 1 : h, 14), (g, m, side) => { if (side !== 'right') S.add(g, paper, m); });
    const inner = { ...size, x: size.x - 2, back: size.back + 2, front: size.front - 2 };
    const board = { skin: 'boards' };
    around(inner, (w) => wall(w, DADO, 16), (g, m) => S.add(g, board, m));
    around(inner, (w) => box(w, 4, 7, 1.4), (g, m) => S.add(g, paint('#eef0e6'), m.clone().multiply(at(0, DADO + 1.6, 0))));
    around(inner, (w) => box(w, 12, 4, 1), (g, m) => S.add(g, paint('#eef0e6'), m.clone().multiply(at(0, 6, 0))));
    S.add(ceiling(size), { skin: 'paper', color: '#7f86a8', scale: 1.2 });
    const [cz, cy, ww, wh] = [(a0 + a1) / 2, (y0 + y1) / 2, a1 - a0, y1 - y0];
    lay([
      [wall(ww + 10, wh + 10, 30), { skin: 'paint', glow: [1, 2], bare: true }, at(cz, y0 - 5, -16)],
      ...[-1, 0, 1].map((i) => [box(i ? 5 : 3, wh + 4, 4, 0.7), paint(CREAM), at(cz + (i * ww) / 2, cy, -7)]),
      ...[0, 1, 2, 3].map((i) => [box(ww + 4, i % 3 ? 3 : 5, 4, 0.7), paint(CREAM), at(cz, y0 + (i * wh) / 3, -7)]),
      ...[-1, 1].map((s) => [box(8, wh + 20, 4, 1), paint(CREAM), at(cz + s * (ww / 2 + 5), cy, 1.4)]),
      [box(ww + 24, 9, 6, 1.4), paint(CREAM), at(cz, y1 + 6, 2)], [box(ww + 30, 4, 20, 1.4), paint(CREAM), at(cz, y0 - 3, 7)],
      [rod([v3(cz - ww / 2 - 24, y1 + 19, 10), v3(cz + ww / 2 + 24, y1 + 19, 10)], 1.3, { seg: 10 }), wood],
      ...[-1, 1].map((s) => [folds(24, wh + 46, 28, (x, y) => 2.6 * Math.sin(x * 1.1 + s) * (0.6 + 0.4 * Math.min(1, (wh + 46 - y) / 50)) + Math.sin(x * 0.4 + y * 0.02)), cloth('#c8566a', { upright: true, relief: 0.6 }), at(cz + s * (ww / 2 + 13), y1 + 18 - wh - 46, 9)]),
    ], onRight);

    // the bed
    const { x: bx, w: bw, z0, z1, y: by } = BED;
    const post = (x, z, h) => [[turned([[0, 0], [2.4, 0, 0.6], [3.2, 6, 1.6], [3.6, 9, 0.8], [3.6, h - 14, 0.8], [2.4, h - 11, 1], [3.8, h - 8, 1], [3.4, h - 6, 1], [0, h - 5.6]], { seg: 28 }), paint(CREAM), at(x, F, z)], [ball(5, 24), paint(CREAM), at(x, F + h - 2, z)]];
    lay([...post(bx + 3, z0, 104), ...post(bx + bw - 1, z0, 104), ...post(bx + 3, z1, 76), ...post(bx + bw - 1, z1, 76)]);
    const head = (h, r) => { const s = new THREE.Shape(); const w = bw / 2 - 3; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h); s.quadraticCurveTo(w * 0.5, h + r * 0.3, 0, h + r); s.quadraticCurveTo(-w * 0.5, h + r * 0.3, -w, h); s.closePath(); return plate(s, 4, { round: 1, steps: 2 }).rotateX(Math.PI / 2); };
    S.add(head(60, 18), paint(TEAL), at(bx + bw / 2, F + 26, z0 - 2));
    S.add(head(34, 13), paint(TEAL), at(bx + bw / 2, F + 24, z1 - 2));
    for (const [z, h] of [[z0 + 2.4, 72], [z1 + 2.4, 48], [z1 - 2.6, 48]]) S.add(plate(star(9), 1.2, { round: 0.4, steps: 2 }).rotateX(Math.PI / 2), paint(YELLOW), at(bx + bw / 2, F + h, z));
    S.add(box(4, 20, z1 - z0 - 6, 1), paint(CREAM), at(bx + bw - 2, F + 27, (z0 + z1) / 2));
    S.add(box(bw - 8, 18, z1 - z0 - 8, 5, 3), cloth('#efe6d2'), at(bx + bw / 2 - 1, by - 8, (z0 + z1) / 2));
    // the quilt: flat over the mattress, down over its edge, a fold at the pillow
    const bed0 = z0 + 44;
    const quilt = wall(bw + 32, z1 - 8 - bed0, 3.4);
    const p = quilt.attributes.position;
    const edge = bw - 6; // where it bends down
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + (bw + 32) / 2;
      const v = p.getY(i);
      const lump = 1.5 * Math.sin(u * 0.11 + 1) * Math.sin(v * 0.07) + 1.1 * Math.sin(u * 0.05 + v * 0.13);
      const r = 5;
      const bent = Math.max(0, Math.min(1, (u - edge) / (r * 1.57)));
      const down = Math.max(0, u - edge - r * 1.57);
      const fold = down > 0 ? 1.3 * Math.sin(v * 0.33 + 0.6 * Math.sin(v * 0.09)) * Math.min(1, down / 12) : 0;
      p.setXYZ(i, bx + 3 + Math.min(u, edge) + r * Math.sin(bent * 1.57) + fold + down * 0.05, by + 4 + lump * (1 - bent) - r * (1 - Math.cos(bent * 1.57)) - down, z1 - 8 - v);
    }
    quilt.computeVertexNormals();
    S.add(quilt, { skin: 'quilt', glow: [0, 9] });
    S.add(rod([v3(bx + 5, by + 3.6, bed0), v3(bx + bw - 5, by + 3.6, bed0)], 3.6, { seg: 16 }), cloth('#f3ecd9'));
    S.add(box(62, 15, 34, 7, 5), cloth('#f6f1e4'), at(bx + bw / 2, by + 7, z0 + 24, [0.25, 0.05, 0]));

    // a bear, blocks, a ball
    const fur = { skin: 'plush' };
    const pad = { skin: 'cloth', color: '#e2c49a' };
    const bear = (s) => [
      [ball(10, 28).scale(1, 1.08, 0.88), fur, at(0, 10.5, 0)], [ball(6.4, 20).scale(1, 1.1, 0.3), pad, at(0, 10, 7)],
      [ball(8.2, 28).scale(1.08, 0.96, 0.96), fur, at(0, 26, 1)], [ball(3.6, 20).scale(1.15, 0.85, 1), pad, at(0, 24, 8)],
      [ball(1.2, 12).scale(1.3, 0.8, 0.8), { skin: 'paint', color: '#1a1210' }, at(0, 25.4, 11.2)],
      ...[-1, 1].flatMap((e) => [
        [ball(3.1, 18).scale(1, 1, 0.5), fur, at(e * 6.4, 33, 0)], [ball(2, 14).scale(1, 1, 0.4), pad, at(e * 6.4, 33, 1.2)],
        [ball(0.95, 12), { skin: 'paint', color: '#120d0a', rough: 0.3 }, at(e * 2.9, 28, 7.7)],
        [ball(3.7, 18).scale(1, 2.1, 1), fur, at(e * 10.4, 14, 3, [-0.5, 0, e * 0.55])],
        [ball(4.3, 18).scale(1, 1, 2), fur, at(e * 6, 4.4, 9, [0, e * 0.35, 0])], [ball(3.2, 16).scale(1, 1, 0.3), pad, at(e * 9, 4.6, 17, [0, e * 0.35, 0])],
      ]),
      [turned([[7, 18.4], [8, 18.4, 0.4], [8.2, 20, 0.6], [7, 20.2]], { seg: 32 }), { skin: 'cloth', color: RED }], ...[-1, 1].map((e) => [ball(2.6, 14).scale(1.3, 0.8, 0.5), { skin: 'cloth', color: RED }, at(e * 3, 18.6, 8.6, [0, 0, e * 0.3])]),
    ].map(([g, l, m]) => [g, l, (m || at(0, 0, 0)).premultiply(at(0, 0, 0, null, s))]);
    loose({ at: [70, F + 1, 70], turn: [0, -0.35, 0], pieces: bear(1), r: 14, high: 17 });
    loose({ at: [bx + 52, by + 7, z0 + 36], turn: [-0.3, 0.25, 0], pieces: bear(0.62), r: 9, high: 10 });
    const cube = (color) => [[box(8, 8, 8, 0.6, 2), { skin: 'block', color, raw: true, dye: true }, at(0, 4, 0)]];
    [[92, 28, 0, RED, 0.1], [101, 26, 0, BLUE, -0.14], [97, 27, 8, YELLOW, 0.35], [104, 40, 0, GREEN, 0.7], [90, 42, 0, TEAL, 1.2]].forEach(([x, z, h, color, turn]) => loose({ at: [x, F + h, z], turn: [0, turn, 0], pieces: cube(color), r: 5.6, high: 4 }));
    loose({ at: [-76 + 24, F + 1, 84], turn: [0.4, 0, 0.5], pieces: [[ball(11, 48), { skin: 'beach', scale: 0.8681 }, at(0, 11, 0)]], r: 11, high: 11 });
    const onCover = (shape, x, z, seg = 3) => [plate(shape, 0.22, { round: 0.07, steps: 1, seg }), paint(YELLOW), at(x, 2.9, z)];
    loose({ at: [78, F + 1, -30], turn: [0, 0.5, 0], r: 13, high: 1.5, pieces: [
      ...book(24, 30, 3, paint('#40608a'), { skin: 'cloth', color: '#fff6e0' }),
      onCover(crescent(6), -0.5, -3.4, 14), onCover(star(2.4), 4.2, -3.4), onCover(star(1.3), 7.2, -9), onCover(star(1.1), -6.6, -10), onCover(star(1.2), 7.4, 2.6),
      [box(14, 0.22, 3.4, 0.07, 1), paint(CREAM), at(0.4, 3, 8.4)], ...[7.7, 9.1].map((z, i) => [box(10 - 3 * i, 0.1, 0.5, 0.03, 1), paint(BLUE), at(0.4, 3.13, z)]),
      ...[-13.2, 13.2].map((z) => [box(20.6, 0.16, 0.5, 0.05, 1), paint(YELLOW), at(0.4, 3, z)]), ...[-9.9, 10.7].map((x) => [box(0.5, 0.16, 26.9, 0.05, 1), paint(YELLOW), at(x, 3, 0)]),
    ] });

    // the railway, and the little train on it
    const oval = (t, out1 = 0) => v3(TRACK.x + (TRACK.a + out1) * Math.cos(t), F + 1.6, TRACK.z + (TRACK.b + out1) * Math.sin(t));
    for (const o of [-2.4, 2.4]) S.add(rod(Array.from({ length: 48 }, (_, i) => oval((i / 48) * 2 * Math.PI, o)), 0.5, { seg: 6, bend: 0.01, closed: true }), wood);
    for (let i = 0; i < 44; i++) { const t = (i / 44) * 2 * Math.PI; const c = oval(t); S.add(box(9, 0.9, 2.2, 0.3, 1), wood, at(c.x, F + 0.7, c.z, [0, -Math.atan2(TRACK.a * Math.sin(t), TRACK.b * Math.cos(t)) + 0, 0])); }
    const wheels = (z) => [-1, 1].map((s) => [turned([[0, 0], [1.9, 0, 0.3], [1.9, 1.1, 0.3], [0, 1.3]], { seg: 24 }).rotateZ(-s * Math.PI / 2), paint(YELLOW), at(s * 2.9, 2, z)]);
    const engine = [
      [box(7, 2, 17, 0.8), paint(RED), at(0, 4, 0)], ...wheels(-5.4), ...wheels(0), ...wheels(5.4),
      [turned([[0, 0], [3.1, 0, 0.5], [3.1, 11, 0.5], [0, 11.4]], { seg: 28 }).rotateX(Math.PI / 2), paint(BLUE), at(0, 8, -2.6)],
      [box(7.4, 9, 6.4, 0.8), paint(RED), at(0, 9, -5.4)], [box(9, 1.2, 8.4, 0.5), paint(YELLOW), at(0, 14, -5.4)],
      [turned([[0, 0], [1.1, 0, 0.2], [1.1, 3, 0.2], [2, 5, 0.4], [1.4, 5, 0.2], [0, 4]], { seg: 20 }), paint(YELLOW), at(0, 10.6, 5.6)],
      [ball(1.4, 14), brass, at(0, 11.4, 1.8)], [ball(0.9, 12), { skin: 'paint', color: look.light, glow: [3, 0] }, at(0, 8, 9)],
    ];
    const wagon = (color, load) => [[box(7, 2, 13, 0.8), paint(color), at(0, 4, 0)], ...wheels(-3.8), ...wheels(3.8), ...[-1, 1].flatMap((s) => [[box(0.9, 4, 13, 0.3), paint(color), at(s * 3.1, 7, 0)], [box(7, 4, 0.9, 0.3), paint(color), at(0, 7, s * 6)]]), ...load];
    const cars = [[engine, 0], [wagon(GREEN, [-3, 0, 3].map((z, i) => [ball(2.1, 16), paint([RED, YELLOW, BLUE][i]), at(0, 7.4, z)])), 0.36], [wagon(YELLOW, [[box(4.6, 5, 9, 0.8), paint(TEAL), at(0, 8, 0)]]), 0.68]];
    let gone = 0; // how far the train has gone; it stops while the world is upside down
    cars.forEach(([pieces, behind], i) => move(pieces, (w, q, t, dt, room) => {
      if (!i) gone += dt * 0.34 * Math.max(0, Math.min(1, -room.gravity.y / 300));
      const c = oval(-(gone - behind));
      const d = oval(-(gone - behind) - 0.02).sub(c);
      w.set(c.x, F + 1.6 + (i ? 0 : 0.12 * Math.sin(t * 17)), c.z, 1);
      const turn = Math.atan2(d.x, d.z) / 2;
      q.set(0, Math.sin(turn), 0, Math.cos(turn));
    }));

    // a chest of drawers with the night-light, and the wardrobe
    lay([
      [box(48, 62, 34, 1.4), paint(CREAM), at(0, 35, 0)], [box(53, 3.6, 38, 1.4), paint(CREAM), at(0, 67.6, 0)],
      ...[14, 33, 52].flatMap((y, i) => [[box(41, 16, 3, 1.2), paint([TEAL, '#d98a6a', YELLOW][i]), at(0, y + 1, 17)], ...[-11, 11].map((x) => [ball(1.9, 16), paint(CREAM), at(x, y + 1, 20)])]),
      ...[-1, 1].flatMap((s) => [-1, 1].map((e) => [ball(3.4, 16), paint(CREAM), at(s * 20, 2.6, e * 13)])),
    ], at(LIGHT[0], F, LIGHT[2] + 1));
    lay([
      [turned([[0, -9.4], [8, -9.4, 0.6], [8.6, -7.4, 0.8], [7, -6.4, 0.5], [0, -6.4]], { seg: 40 }), paint(CREAM)],
      [ball(7.4, 48), { skin: 'paint', color: look.accent, glow: [1.9, 3], relief: 0, bare: true }],
      [turned([[0, 6.4], [2.6, 6.6, 0.4], [1.2, 8, 0.4], [0.5, 9.6, 0.3], [0, 9.8]], { seg: 24 }), brass],
    ], at(...LIGHT));
    lamp({ at: LIGHT, k: 1.75, size: 3, color: look.light });
    onMachine({ color: '#ffb884', k: 0.8 }, { color: '#9db8ff', k: 1.4 }); // the little lamps, and the moon
    lamp({ at: [-60, 48, size.back + 16], k: 0.42, size: 30, color: '#ffb884' }); // the little lamps on the wall
    lamp({ at: [52, F + 14, 30], k: 0.34, size: 50, color: '#8fb0ff', own: true }); // the moon again, from the floor
    const robe = at(121, F, -110, [0, -0.5, 0]);
    lay([
      ...[-1, 1].map((s) => [box(3, 172, 42, 0.8), paint(TEAL), at(s * 34, 94, 0)]), [box(71, 172, 2, 0.4), paint('#2a4a50'), at(0, 94, -20)],
      [box(71, 6, 42, 0.8), paint(TEAL), at(0, 10, 0)], [box(78, 7, 48, 2.4), paint(CREAM), at(0, 183, 0)], [box(75, 9, 46, 1.6), paint(CREAM), at(0, 4.5, 0)],
      [box(33.4, 166, 2.4, 0.8), paint(TEAL), at(-17, 96, 21)], ...[56, 136].map((y) => [box(24, 62, 1.6, 0.8), paint('#d98a6a'), at(-17, y, 22.6)]),
      [ball(1.9, 16), brass, at(-3.6, 92, 24.6)],
      ...[[0, '#8a3a4a'], [7, '#c8a050'], [-8, '#3a5a8a']].map(([x, color], i) => [folds(9, 86, 10, (u, v) => 1.6 * Math.sin(u * 1.4 + i) + 0.4 * Math.sin(v * 0.2)), cloth(color, { upright: true }), at(16 + x, 62, -6 + i * 2)]),
    ], robe);
    const door = robe.clone().multiply(at(33.4, 0, 21, [0, 1.05, 0]));
    lay([[box(33.4, 166, 2.4, 0.8), paint(TEAL), at(-16.7, 96, 0)], ...[56, 136].map((y) => [box(24, 62, 1.6, 0.8), paint('#d98a6a'), at(-16.7, y, 1.6)]), [ball(1.9, 16), brass, at(-30, 92, 3.6)]], door);
    for (const x of [6.4, 13.6]) S.add(disc(2.5, 0.4, 0.1).rotateX(Math.PI / 2), { skin: 'paint', color: '#ffe066', glow: [1.6, 4], raw: true, bare: true }, robe.clone().multiply(at(x, 44, 4)));

    // things that hang: a mobile over the bed, a kite, a string of flags and lights along the wall
    const card = (shape, color, x, y, z, turn) => [plate(shape, 0.9, { round: 0.3, steps: 2 }).rotateX(Math.PI / 2), paint(color), at(x, y, z, [0, turn, 0])];
    const strings = [[20, 0, 19], [6.2, 19, 14], [-16.2, 11.8, 21], [-16.2, -11.8, 15], [6.2, -19, 23]];
    hang({ at: [-98, size.top - 3, -26], cord: 46, high: 32, r: 24, pieces: [
      [ring(20, 0.7, 8, 40), wood, at(0, -7, 0)], ...[0, 1, 2].map((i) => [rod([v3(0, 0, 0), v3(20 * Math.cos(i * 2.094), -7, 20 * Math.sin(i * 2.094))], 0.16, { seg: 5 }), wood]),
      ...strings.map(([x, z, l]) => [rod([v3(x, -7, z), v3(x, -7 - l, z)], 0.14, { seg: 5 }), wood]),
      card(crescent(7), '#ffe6a0', 0, -30, 0, 0.4), [rod([v3(0, -7, 0), v3(0, -23, 0)], 0.14, { seg: 5 }), wood],
      ...strings.map(([x, z, l], i) => card(star(4.6), [YELLOW, CREAM, RED, TEAL, YELLOW][i], x, -11 - l, z, i)),
    ] });
    hang({ at: [92, size.top - 3, -60], cord: 34, high: 40, r: 20, pieces: [
      [plate(outline([[0, -26], [15, 4], [0, 16], [-15, 4]], 1), 0.7, { round: 0.2, steps: 1 }).rotateX(Math.PI / 2), cloth(RED), at(0, -17, 0, [0.3, 0.5, 0])],
      [rod([v3(0, -1, 0), v3(0, -43, 0)], 0.5, { seg: 6 }), wood, at(0, 0, 0.2)], [rod([v3(-14, -13, 7), v3(13, -13, -7)], 0.5, { seg: 6 }), wood],
      ...[0, 1, 2, 3].map((i) => [box(6.4, 2.4, 0.6, 0.3, 1), cloth([YELLOW, CREAM, TEAL, YELLOW][i]), at(Math.sin(i) * 2, -50 - i * 8, 0, [0, i, 0.5 * (i % 2 ? 1 : -1)])]),
    ] });
    const sag = (x) => 58 + 13 * ((x / 74 - Math.round(x / 74)) ** 2 * 4 - 0.6);
    const line = Array.from({ length: 61 }, (_, i) => { const x = -146 + (i * 292) / 60; return v3(x, sag(x), size.back + 5); });
    S.add(rod(line, 0.35, { seg: 5, bend: 0.01 }), wood);
    for (let i = 0; i < 25; i++) {
      const x = -140 + i * 11.6;
      if (i % 2) S.add(plate(outline([[-4.6, 0], [4.6, 0], [0, -11]], 0.3), 0.4, { round: 0.1, steps: 1 }).rotateX(Math.PI / 2), cloth([RED, YELLOW, TEAL, CREAM, BLUE][i % 5]), at(x, sag(x) - 0.4, size.back + 5, [0.08 + 0.1 * rnd(), 0, 0]));
      else S.add(ball(1.5, 12).scale(1, 1.3, 1), { skin: 'paint', color: ['#ffb45a', '#ff8a6a', '#ffd97a', '#9adfff', '#ffb45a'][(i / 2) % 5], glow: [2.4, 1], bare: true }, at(x, sag(x) - 2.2, size.back + 5));
    }
  },
  /** On the bar: a rubber duck and a building block. */
  bar: (view) => {
    const { ball, box, plate } = fine;
    const yellow = view.mat({ color: '#f2b91c', roughness: 0.32 }, {}, 'plastic');
    const orange = view.mat({ color: '#e0601a', roughness: 0.4 }, {}, 'plastic');
    const black = view.mat({ color: '#15110e', roughness: 0.2 });
    const red = view.mat({ color: '#b8301f', roughness: 0.4 }, {}, 'plastic');
    return [
      { x: -21, r: 1.6, high: 1.1, turn: [0, -0.5, 0], pieces: [
        [ball(1.2, 28).scale(1.25, 0.82, 1), yellow, at(0, -0.12, 0)], [ball(0.5, 16).scale(1.3, 0.9, 0.9), yellow, at(-1.35, 0.22, 0, [0, 0, -0.6])],
        [ball(0.78, 26), yellow, at(0.85, 1.12, 0)], [ball(0.36, 16).scale(1.2, 0.42, 1), orange, at(1.65, 1.02, 0)],
        ...[-1, 1].map((s) => [ball(0.13, 10), black, at(1.36, 1.36, s * 0.44)]), ...[-1, 1].map((s) => [ball(0.62, 16).scale(1.2, 0.7, 0.4), yellow, at(-0.15, 0.06, s * 1.1)]),
      ] },
      { x: 21, r: 1.3, high: 1, turn: [0, 0.4, 0], pieces: [[box(2, 2, 2, 0.22, 3), red], ...[[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]].map(([a, b]) => [plate(star(0.7), 0.14, { round: 0.05, steps: 1 }), yellow, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, 0, -b)).multiply(at(0, 0.95, 0))])] },
    ];
  },
};
