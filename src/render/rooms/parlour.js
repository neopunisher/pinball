// A professor's study in the evening: low sun through a tall window, books up to the ceiling, an armchair with a cat asleep in it,
// tea, a tall clock, and a good carpet. When gravity takes the day off, all of it goes for a walk.
import * as THREE from 'three';
import { GROUND } from './shell.js';
import { SURFACES, around, at, ball, book, box, ceiling, dice, disc, facets, fine, limb, plate, ring, rod, spine, turned, v3, wall } from './props.js';

const size = { x: 160, back: -145, front: 225, top: 196 };
const F = GROUND;
const PANE = { z0: -66, z1: 22, y0: -14, y1: 118 }; // the window in the wall on the left
const DADO = 78; // how high the wood on the walls is
const RUG = [112, 124, 2]; // half its size, and its middle

const list = (a) => a.map((x) => x.toFixed(1)).join(', ');
const floor = {
  tones: ['#2b1609', '#7d4d25', '#120804', '#a9713b'],
  mirror: true,
  glsl: `
  /** Blocks of wood that meet at right angles. */
  void parquet(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    const float n = 6.0;
    vec2 u = spin(p, 0.7854) / 7.0 + 300.0;
    vec2 c = floor(u);
    float m = mod(c.x - c.y, 2.0 * n);
    float o = 2.0 * n - 1.0 - m;
    vec2 id = m < n ? vec2(c.x - m, c.y) : vec2(c.x + 0.5, c.y - o);
    vec2 q = m < n ? u - id : vec2(u.y - id.y, u.x - c.x);
    float k = h2(id * 1.37 + 3.0);
    float edge = min(min(q.x, n - q.x), min(q.y, 1.0 - q.y)) * 7.0;
    float fibre = rough5(vec2(q.x * 1.3, q.y * 11.0) + k * 170.0, many);
    float ring = 0.5 + 0.5 * sin(6.2831 * (q.y * 2.6 + 1.6 * hills(vec2(q.x * 0.5, q.y * 1.5) + k * 91.0, many)));
    s.col = mix(tones[0], tones[1], clamp(0.18 + 0.6 * k + 0.25 * ring + 0.7 * (fibre - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.22 * ring * k);
    s.col = mix(tones[2], s.col, smoothstep(0.05, 0.35, edge));
    s.high = 0.09 * smoothstep(0.0, 0.5, edge) + 0.05 * fibre + 0.03 * (k - 0.5) * q.y;
    s.rough = 0.24 + 0.16 * fibre + 0.10 * rough5(p / 30.0 + 40.0, many);
    s.metal = 0.0;
  }
  /** One flower of the carpet around 0, 0: 0 outside, 1 its leaves, 2 their edge, 3 its heart. */
  float bloom(vec2 p, float r, float n) {
    float a = atan(p.y, p.x);
    float l = length(p) / r;
    float leaf = 0.62 + 0.38 * abs(cos(a * n * 0.5));
    return l < 0.24 ? 3.0 : l < leaf - 0.16 ? 1.0 : l < leaf ? 2.0 : 0.0;
  }
  void carpet(vec2 p, float d, out Stuff s) {
    vec2 k = (floor(p / 0.62) + 0.5) * 0.62; // it is knotted
    vec2 half1 = vec2(${list(RUG.slice(0, 2))});
    vec2 q = abs(k);
    float e = min(half1.x - q.x, half1.y - q.y);
    vec3 red = vec3(0.20, 0.014, 0.018);
    vec3 blue = vec3(0.012, 0.022, 0.075);
    vec3 cream = vec3(0.50, 0.38, 0.22);
    vec3 gold = vec3(0.36, 0.17, 0.035);
    vec3 green = vec3(0.03, 0.075, 0.05);
    vec3 c;
    bool side = half1.x - q.x < half1.y - q.y; // which way the border runs here
    float along = side ? k.y : k.x;
    if (e < 2.4) c = blue * 0.7;
    else if (e < 4.4) c = mod(floor(along / 1.86), 2.0) < 0.5 ? cream : red;
    else if (e < 24.0) {
      float step1 = 19.8;
      vec2 b = vec2((fract(along / step1) - 0.5) * step1, e - 14.2);
      float one = bloom(b, 8.0, 8.0);
      vec2 b2 = vec2((fract(along / step1 + 0.5) - 0.5) * step1, abs(e - 14.2) - 6.5);
      float two = bloom(b2, 3.6, 5.0);
      float vine = abs(b.y - 5.2 * sin(along / step1 * 6.2831));
      c = blue;
      if (vine < 0.8) c = green * 1.8;
      if (two > 0.5) c = two > 2.5 ? cream : two > 1.5 ? gold : red * 1.5;
      if (one > 0.5) c = one > 2.5 ? gold : one > 1.5 ? cream : red;
    } else if (e < 26.0) c = cream;
    else if (e < 29.0) c = mod(floor(along / 1.24), 3.0) < 1.0 ? blue : gold;
    else if (e < 30.3) c = cream * 0.8;
    else {
      c = red;
      vec2 g = vec2(22.0, 28.0);
      vec2 r = abs(fract(k / g + 0.5) - 0.5) * g;
      float net = abs(r.x / g.x + r.y / g.y - 0.5) * 11.0;
      if (net < 0.62) c = blue * 1.6;
      if (net < 0.24) c = gold;
      float one = bloom((fract(k / g + 0.5) - 0.5) * g, 7.4, 6.0);
      float two = bloom((fract(k / g) - 0.5) * g, 5.6, 8.0);
      if (one > 0.5) c = one > 2.5 ? cream : one > 1.5 ? gold : blue * 1.5;
      if (two > 0.5) c = two > 2.5 ? red * 1.4 : two > 1.5 ? cream : green * 1.6;
    }
    vec2 f = fract(p / 0.62) - 0.5;
    float worn = rough5(p / 40.0 + 60.0, vec2(900.0));
    float knot = 1.0 - dot(f, f) * 2.2;
    s.col = c * (0.62 + 0.5 * knot) * (0.75 + 0.5 * worn) * (0.86 + 0.28 * h2(k));
    s.high = 0.9 * smoothstep(0.0, 1.2, d) + 0.14 * knot + 0.10 * worn;
    s.rough = 0.98;
    s.metal = 0.0;
  }
  void make(vec2 p, out Stuff s) {
    vec2 q = p + vec2(0.0, ${RUG[2].toFixed(1)});
    vec2 half1 = vec2(${list(RUG.slice(0, 2))});
    float d = min(half1.x - abs(q.x), half1.y - abs(q.y));
    float end = abs(q.y) - half1.y; // a fringe at both ends
    if (d > 0.0) carpet(q, d, s);
    else {
      parquet(p, s);
      float wave1 = q.x + 0.5 * sin(end * 1.1 + floor(q.x / 1.24) * 2.0);
      float strand = smoothstep(0.42, 0.18, abs(fract(wave1 / 1.24) - 0.5));
      if (end > 0.0 && end < 6.0 && abs(q.x) < half1.x) {
        s.col = mix(s.col * 0.6, vec3(0.42, 0.33, 0.2), strand);
        s.rough = mix(s.rough, 1.0, strand);
        s.high += 0.4 * strand;
      } else s.col *= 1.0 - 0.45 * exp(d * 0.6); // its edge throws a little shadow
    }
  }`,
};

const glsl = {
  help: `
  /** How far inside the window's glass a spot (z, y) of the wall is, less the bars. */
  float pane(vec2 q, float bars) {
    vec2 a = vec2(${PANE.z0.toFixed(1)}, ${PANE.y0.toFixed(1)});
    vec2 b = vec2(${PANE.z1.toFixed(1)}, ${PANE.y1.toFixed(1)});
    vec2 d = min(q - a, b - q);
    vec2 cell = abs(fract((q - a) / (b - a) * vec2(3.0, 4.0)) - 0.5) * (b - a) / vec2(3.0, 4.0);
    vec2 bar = (b - a) / vec2(3.0, 4.0) * 0.5 - cell;
    return min(min(d.x, d.y), min(bar.x, bar.y) - bars);
  }`,
  bend: `
  void bend(inout vec3 p, inout vec3 n, vec2 glow) {
    if (glow.y > 8.5) p += n * 0.32 * (0.5 + 0.5 * sin(time * 1.4)) * smoothstep(-6.0, 3.0, p.y); // someone breathes in his sleep
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) return hue * glow.x * level * (0.25 + 0.75 * facing) * (0.7 + 0.5 * groove) * (0.35 + 0.95 * exp(-(p.y - 45.0) * (p.y - 45.0) / 121.0)); // a shade of cloth with a lamp in it
    if (glow.y > 2.5) return hue * glow.x * level * (0.25 + 0.75 * facing) * (0.25 + 1.2 * smoothstep(0.7, -0.5, normalize(vN).y)); // one of glass
    // the evening behind the window: trees far away, the sky above them
    vec2 q = vec2(p.z * 0.02 + from.z * 0.004, p.y * 0.012 + (p.y - from.y) * 0.002);
    float trees = 0.18 + 0.16 * waves(vec2(q.x * 3.0, 1.0)) + 0.05 * waves(vec2(q.x * 14.0, 7.0));
    vec3 sky = mix(accent * 1.5 + 0.12, vec3(0.30, 0.30, 0.55), smoothstep(0.1, 1.3, q.y));
    sky += vec3(0.5, 0.25, 0.12) * smoothstep(0.45, 0.8, waves(vec2(q.x * 1.2 + time * 0.004, q.y * 5.0))) * 0.8;
    return mix(vec3(0.05, 0.03, 0.03), sky, smoothstep(0.0, 0.03, q.y - trees + 0.12)) * glow.x * (0.35 + 0.65 * level);
  }`,
  ground: 'vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }',
  sun: `
  vec3 sunlight(vec3 p) {
    float t = (p.x - low.x) / sunTo.x;
    vec2 q = p.zy - sunTo.zy * t;
    float k = smoothstep(-0.4 - t * 0.004, 0.5 + t * 0.006, pane(q, 1.3));
    return vec3(k > 0.0 ? k * (0.75 + 0.5 * waves(q * 0.22)) : 0.0); // old glass is not quite flat
  }
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.zy / sunTo.x;
    vec2 q = o.zy - lean * (o.x - low.x);
    vec2 dq = d.zy - lean * d.x;
    vec2 e = 1.0 / (dq + vec2(0.00001));
    vec2 way = between(q.y, e.y, ${PANE.y0.toFixed(1)}, ${PANE.y1.toFixed(1)});
    vec2 wide = between(q.x, e.x, ${PANE.z0.toFixed(1)}, ${PANE.z1.toFixed(1)});
    way = vec2(max(max(way.x, wide.x), 0.0), min(min(way.y, wide.y), far));
    if (way.y <= way.x) return vec3(0.0);
    const vec2 one = vec2(${((PANE.z1 - PANE.z0) / 3).toFixed(2)}, ${((PANE.y1 - PANE.y0) / 2).toFixed(2)});
    float sum = 0.0;
    for (int j = 0; j < 2; j++) { // the panes one by one: between them the bars throw their shadow into the air
      float y = ${PANE.y0.toFixed(1)} + one.y * float(j);
      vec2 row = between(q.y, e.y, y + 1.3, y + one.y - 1.3);
      row = vec2(max(row.x, way.x), min(row.y, way.y));
      for (int i = 0; i < 3; i++) {
        float z = ${PANE.z0.toFixed(1)} + one.x * float(i);
        vec2 s = between(q.x, e.x, z + 1.3, z + one.x - 1.3);
        sum += max(0.0, min(s.y, row.y) - max(s.x, row.x));
      }
    }
    vec3 m = o + d * 0.5 * (way.x + way.y);
    sum *= 0.45 + 1.1 * wave(vec2(m.z * 0.05 + time * 0.03, m.y * 0.03 - m.x * 0.03));
    return vec3(sum);
  }`,
};

const extra = {
  /** Wallpaper: a pattern of leaves in two greens and a little gold. */
  paper: {
    tile: 60, tones: ['#14271f', '#1f3d30', '#0c1812', '#8d7434'],
    glsl: `
    float leaf(vec2 p, float a, float l, float w) { p = spin(p, a); p.x -= l * 0.5; float t = clamp(abs(p.x) / (l * 0.5), 0.0, 1.0); return smoothstep(0.35, -0.35, abs(p.y) - w * sqrt(1.0 - t * t) * (1.0 - 0.3 * p.x / l)); }
    float spray(vec2 p) {
      p.x = abs(p.x);
      float d = 0.0;
      for (int i = 0; i < 5; i++) { float f = float(i); d = max(d, leaf(p - vec2(0.0, -9.0 + f * 4.2), -0.25 - 0.22 * f, 11.5 - 1.3 * f, 1.9 - 0.18 * f)); }
      d = max(d, leaf(p - vec2(0.0, 7.5), -1.5708, 9.0, 2.3));
      return max(d, smoothstep(0.8, 0.3, abs(p.x)) * step(-13.0, p.y) * step(p.y, 9.0));
    }
    void make(vec2 p, out Stuff s) {
      vec2 g = vec2(30.0, 60.0);
      float d = max(spray((fract(p / g) - 0.5) * g), spray((fract(p / g + 0.5) - 0.5) * g));
      float fine = rough5(p / 3.0, vec2(20.0));
      float line1 = smoothstep(0.35, 0.65, d) * smoothstep(1.0, 0.7, d);
      s.col = mix(tones[0], tones[1], d * 0.9 + 0.3 * (fine - 0.5));
      s.col = mix(s.col, tones[3], line1);
      s.high = 0.06 * d + 0.05 * fine;
      s.rough = 0.8 - 0.25 * d;
      s.metal = 0.7 * line1;
    }`,
  },
  /** Backs of books: leather with bands, and gold on them. */
  spines: {
    tile: 40, tones: ['#8a8a8a', '#c8c8c8', '#3a3a3a', '#e0b050'],
    glsl: `void make(vec2 p, out Stuff s) {
      float fine = rough5(p / 2.0, vec2(20.0));
      float y = mod(p.y, 20.0);
      float band = smoothstep(0.7, 0.3, abs(y - 4.0)) + smoothstep(0.7, 0.3, abs(y - 12.0));
      float gold = smoothstep(0.24, 0.1, abs(abs(y - 4.0) - 1.1)) + smoothstep(0.24, 0.1, abs(abs(y - 12.0) - 1.1));
      float title = step(0.62, hills(vec2(p.x * 3.0, floor(y / 0.9) * 7.0), vec2(120.0, 400.0))) * step(6.0, y) * step(y, 10.0) * step(0.3, fract(y / 0.9));
      gold = max(gold, title);
      s.high = 0.2 * band + 0.05 * fine;
      s.col = mix(tones[0], tones[1], clamp(0.4 + 0.9 * (fine - 0.5) + 0.3 * band, 0.0, 1.0));
      s.col = mix(s.col, tones[3], gold);
      s.rough = mix(0.5 + 0.2 * fine, 0.3, gold);
      s.metal = gold;
    }`,
  },
  /** The coat of a ginger cat: stripes across, hair along it. */
  tabby: {
    tile: 40, tones: ['#7a3c14', '#cf8440', '#4a1f0a', '#f2c48a'],
    glsl: `void make(vec2 p, out Stuff s) {
      float hair = rough5(vec2(p.x / 2.0, p.y / 0.25) + 2.0 * rough5(p / 4.0, vec2(10.0)), vec2(20.0, 160.0));
      float bend1 = hills(p / 8.0, vec2(5.0)) + 0.6 * hills(p / 4.0, vec2(10.0));
      float band = 0.5 + 0.5 * sin(6.2831 * (p.x / 5.0 + 0.55 * bend1));
      float stripe = smoothstep(0.55, 0.82, band + 0.25 * (hair - 0.5));
      s.high = 0.20 * hair + 0.12 * hills(p / 1.6, vec2(25.0));
      s.col = mix(tones[0], tones[1], clamp(0.45 + 0.9 * (hair - 0.35), 0.0, 1.0));
      s.col = mix(s.col, tones[3], 0.5 * smoothstep(0.6, 0.85, hair));
      s.col = mix(s.col, tones[2], 0.78 * stripe);
      s.rough = 1.0;
      s.metal = 0.0;
    }`,
  },
  /** White porcelain with a blue border. */
  china: {
    tile: 20, tones: ['#d9dade', '#ffffff', '#1f3f9a', '#c9a24a'],
    glsl: `void make(vec2 p, out Stuff s) {
      float y = mod(p.y, 10.0);
      vec2 q = vec2((fract(p.x / 2.5) - 0.5) * 2.5, y - 2.2);
      float a = atan(q.y, q.x);
      float flower = smoothstep(0.1, -0.1, length(q) - 0.55 - 0.35 * abs(cos(a * 2.5)));
      float lines = smoothstep(0.12, 0.04, abs(y - 0.8)) + smoothstep(0.12, 0.04, abs(y - 3.7));
      float cloudy = rough5(p / 5.0, vec2(4.0));
      s.col = mix(mix(tones[0], tones[1], cloudy), tones[2], clamp(flower + lines, 0.0, 1.0));
      s.high = 0.0;
      s.rough = 0.12;
      s.metal = 0.0;
    }`,
  },
  /** The face of a clock, 40 cm across. */
  dial: {
    tile: 40, tones: ['#e9dcc0', '#f6ecd6', '#17120c', '#c89a4a'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec2 q = p - 20.0;
      float r = length(q);
      float a = atan(q.x, q.y) / 6.2831 + 1.0;
      float hour = (fract(a * 12.0 + 0.5) - 0.5) / 12.0 * 6.2831 * r;
      float minute = (fract(a * 60.0 + 0.5) - 0.5) / 60.0 * 6.2831 * r;
      float n = mod(floor(a * 12.0 + 0.5), 12.0);
      float strokes = 1.0 + mod(n, 3.0);
      float bar = abs(abs(hour) - 0.55 * (strokes - 1.0) * 0.5);
      float ink = smoothstep(0.34, 0.2, strokes > 2.5 ? min(bar, abs(hour)) : bar) * step(11.0, r) * step(r, 15.2);
      ink = max(ink, smoothstep(0.16, 0.06, abs(minute)) * step(16.2, r) * step(r, 17.2));
      ink = max(ink, smoothstep(0.14, 0.05, abs(abs(r - 16.7) - 0.6)));
      float old = rough5(p / 10.0, vec2(4.0));
      s.col = mix(mix(tones[0], tones[1], old), tones[2], ink);
      float rim = smoothstep(18.0, 18.3, r);
      s.col = mix(s.col, tones[3], rim);
      s.metal = rim;
      s.rough = mix(0.45, 0.25, rim);
      s.high = 0.05 * rim;
    }`,
  },
};

/** A line of ink through points [[x, z], ...] on a sheet of paper that lies flat. */
function ink(points, wide = 0.12) {
  const [p, n, uv, ix] = [[], [], [], []];
  points.forEach(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const k = wide / 2 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    const [u, w] = [(a[1] - b[1]) * k, (b[0] - a[0]) * k];
    p.push(x + u, 0.075, z + w, x - u, 0.075, z - w);
    n.push(0, 1, 0, 0, 1, 0);
    uv.push(0, 0, 0, 0);
    if (i) ix.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  const g = new THREE.BufferGeometry();
  [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]].forEach(([name, a, size]) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size)));
  g.setIndex(ix);
  return g;
}

const COVERS = ['#6e1f1a', '#23406b', '#2f5233', '#7a5a20', '#4b2b56', '#5a3a22', '#1f1f28', '#8a4a24', '#30575c', '#73283f'];

export default {
  size,
  floor,
  glsl,
  sun: { to: [0.66, -0.73, 0.10], k: 3.2, color: '#ffc07c', air: 0.2 },
  skins: Object.entries({
    paper: extra.paper, panel: SURFACES.panel(), walnut: SURFACES.oak(['#1c0e07', '#56311a', '#0b0503', '#7d5030']), spines: extra.spines, leather: SURFACES.leather(),
    brass: SURFACES.brass(), cloth: SURFACES.cloth(), china: extra.china, dial: extra.dial, tabby: extra.tabby, plush: SURFACES.plush(['#8a7a68', '#fff6e8', '#6a5c4c', '#ffffff']), plaster: SURFACES.smooth(['#8d8474', '#c9bea8', '#5e574a', '#d8cfbc']),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffc27a',
  accent: '#ff8a3c',
  above: '#352e3c',
  below: '#241812',
  mist: '#0f0b0c',
  cord: '#a5843f',
  dust: '#ffe2b8',
  haze: 0.3,
  sky: 4.5,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const rnd = dice(33);
    const wood = { skin: 'walnut' };
    const up = { skin: 'walnut', upright: true };
    const brass = { skin: 'brass' };
    const hide = { skin: 'leather' };
    const china = { skin: 'china' };
    const page = { skin: 'cloth', color: '#fff0d2', relief: 0.4 };
    const lay = (pieces, m = null) => { for (const [g, paint, own] of pieces) S.add(g, paint, own && m ? m.clone().multiply(own) : own || m); };
    const tall = size.top - F;

    // walls; the one on the left has the window in it
    const inner = { ...size, x: size.x - 2.5, back: size.back + 2.5, front: size.front - 2.5 };
    const paper = { skin: 'paper', color: look.walls || '#ffffff' };
    around(size, (w, h, side) => (side === 'left' ? wall(1, 1, 1) : wall(w, h, 14)), (g, m, side) => { if (side !== 'left') S.add(g, paper, m); });
    const [mid, deep] = [(size.front + size.back) / 2, size.front - size.back];
    const [y0, y1] = [PANE.y0 - F, PANE.y1 - F];
    const hole = (more) => [[mid - PANE.z1 - more, y0 - more], [mid - PANE.z0 + more, y0 - more], [mid - PANE.z0 + more, y1 + more], [mid - PANE.z1 - more, y1 + more]].map((p) => new THREE.Vector2(...p));
    const left = new THREE.Shape([[-deep / 2, 0], [deep / 2, 0], [deep / 2, tall], [-deep / 2, tall]].map((p) => new THREE.Vector2(...p)));
    left.holes = [new THREE.Path(hole(1))];
    const onLeft = at(-size.x, F, mid, [0, Math.PI / 2, 0]);
    S.add(plate(left, 12, { round: 0.4, steps: 1 }).rotateX(Math.PI / 2), paper, onLeft.clone().multiply(at(0, 0, -12)));
    const [cz, cy, ww, wh] = [mid - (PANE.z0 + PANE.z1) / 2, (y0 + y1) / 2, PANE.z1 - PANE.z0, PANE.y1 - PANE.y0];
    lay([
      [wall(ww + 8, wh + 8, 30), { skin: 'plaster', glow: [1.15, 2], bare: true }, at(cz, y0 - 4, -14)],
      ...[-1, 0, 1, 2].map((i) => [box(i === -1 || i === 2 ? 5 : 2.4, wh + 4, 4, 0.6), wood, at(cz - ww / 2 + (i + 1) * (ww / 3), cy, -7)]),
      ...[0, 1, 2, 3, 4].map((i) => [box(ww + 4, i % 4 ? 2.4 : 5, 4, 0.6), wood, at(cz, y0 + i * (wh / 4), -7)]),
      ...[-1, 1].map((s) => [box(9, wh + 22, 5, 1.2), wood, at(cz + s * (ww / 2 + 5), cy, 1.5)]),
      [box(ww + 28, 11, 7, 1.6), wood, at(cz, y1 + 7, 2)], [box(ww + 32, 4, 17, 1.4), wood, at(cz, y0 - 4, 5)],
      // curtains of velvet on a brass pole
      [rod([v3(cz - ww / 2 - 30, y1 + 22, 11), v3(cz + ww / 2 + 30, y1 + 22, 11)], 1.6, { seg: 12 }), brass],
      ...[-1, 1].flatMap((s) => [
        [ball(3.4, 20), brass, at(cz + s * (ww / 2 + 31), y1 + 22, 11)],
        [wall(30, y1 + 20, 2.6, (x, y) => 3.4 * Math.sin(x * 0.95 + s) * (0.5 + 0.5 * Math.min(1, y / 60)) + 1.4 * Math.sin(x * 0.4 + y * 0.012)), { skin: 'cloth', color: '#7a1420', upright: true, relief: 0.6 }, at(cz + s * (ww / 2 + 15), 2, 10)],
      ]),
    ], onLeft);
    around(inner, (w, h, side) => (side === 'left' ? wall(w, y0 - 8, 16) : wall(w, DADO, 16)), (g, m) => S.add(g, { skin: 'panel', scale: DADO > 70 ? 0.94 : 1 }, m));
    around(inner, (w, h, side) => (side === 'left' ? box(1, 1, 1) : box(w, 5, 8, 1.6)), (g, m, side) => { if (side !== 'left') S.add(g, wood, m.clone().multiply(at(0, DADO + 2, 0))); });
    around(inner, (w) => box(w, 14, 4.5, 1.2), (g, m) => S.add(g, wood, m.clone().multiply(at(0, 7, 0))));
    around(size, (w) => rod([v3(-w / 2, 0, 0), v3(w / 2, 0, 0)], 9, { seg: 12 }), (g, m) => S.add(g, { skin: 'plaster' }, m.clone().multiply(at(0, tall, 0))));
    S.add(ceiling(size), { skin: 'plaster' });

    // bookcases on both sides of the back wall
    const shelf = (cx, w, m) => {
      const [h, d] = [236, 30];
      lay([
        ...[-1, 1].map((s) => [box(5, h, d, 0.8), up, at(cx + s * (w / 2), h / 2, d / 2)]),
        [box(w + 14, 9, d + 5, 1.6), wood, at(cx, h + 3, d / 2)], [box(w + 8, 13, d + 3, 1.2), wood, at(cx, 6.5, d / 2)],
        [wall(w, h, 30), { ...up, color: '#8a7a70' }, at(cx, 0, 1)],
      ], m);
      for (let k = 0; k < 7; k++) {
        const y = 14 + k * 32;
        S.add(box(w - 4, 2.6, d - 3, 0.5), wood, m.clone().multiply(at(cx, y, d / 2)));
        for (let x = -w / 2 + 4; x < w / 2 - 8;) {
          const [bw, bh, bd] = [3 + 5 * rnd() ** 1.6, 19 + 9 * rnd(), 17 + 5 * rnd()];
          const lean = rnd() < 0.08 ? 0.16 : 0;
          if (rnd() < 0.05) { x += 7 + 9 * rnd(); continue; }
          S.add(spine(bw, bh, bd, Math.min(1.1, bw * 0.3)), { skin: 'spines', color: COVERS[Math.floor(rnd() * COVERS.length)], dye: true }, m.clone().multiply(at(cx + x + bw / 2 + lean * 9, y + 1.3 + bh / 2, d - 5 - bd / 2, [0, 0, -lean])));
          x += bw + 0.25 + lean * bh;
        }
      }
    };
    const back = at(0, F, size.back);
    shelf(-106, 96, back);
    shelf(100, 88, back);

    // the armchair, and who sleeps in it
    const stud = (x, y, z) => [ball(1, 12).scale(1, 1, 0.6), { ...brass }, at(x, y, z)];
    const armchair = [
      [box(68, 15, 62, 4, 3), hide, at(0, 23, 0)], [box(54, 14, 54, 5.4, 4), hide, at(0, 36, 4)],
      [box(62, 70, 16, 6.5, 4), hide, at(0, 68, -25, [-0.13, 0, 0])],
      ...[-1, 1].flatMap((s) => [
        [box(14, 32, 60, 5.5, 4), hide, at(s * 34, 40, 0)],
        [turned([[0, -30], [8.6, -30, 1.6], [8.6, 30, 1.6], [0, 30]], { seg: 32 }).rotateX(Math.PI / 2), hide, at(s * 35, 55, 1)],
        [box(11, 46, 28, 4.6, 4), hide, at(s * 31, 78, -16, [-0.13, s * -0.22, 0])],
        [turned([[0, 0], [2.2, 0, 0.6], [3, 4, 1.4], [2.4, 8, 1], [4.4, 14, 1.4], [4.4, 16.4, 0.4], [0, 16.4]], { seg: 20 }), wood, at(s * 28, 0, 25)],
        [box(4, 17, 4, 0.8), wood, at(s * 28, 8, -25, [0.12, 0, 0])],
        ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * Math.PI; return stud(s * 35 + 6.8 * Math.cos(a), 55 + 6.8 * Math.sin(a), 31.4); }),
      ]),
      ...[-18, 0, 18].flatMap((x) => [58, 73, 88].map((y) => [ball(1.7, 14).scale(1, 1, 0.7), { ...hide, color: '#b08070' }, at(x + (y === 73 ? 9 : 0) - (x === 18 && y === 73 ? 27 : 0), y, -17.6 - (y - 68) * 0.13)])),
      ...Array.from({ length: 17 }, (_, i) => stud(-32 + i * 4, 17.5, 31.4)),
    ];
    loose({ at: [-101, F, -30], turn: [0, 0.75, 0], pieces: armchair, r: 40, high: 48 });
    const fur = { skin: 'tabby', glow: [0, 9] }; // 9: it breathes
    const cream = { skin: 'plush', color: '#fff2dc' };
    const dark = { skin: 'plush', color: '#2a1208' };
    const cat = [
      [limb([[10, 6.4, 6, 5], [12.4, 7.6, 0, 7.8], [8, 8.2, -7, 8.4], [-1, 8.3, -9.4, 8.2], [-9.4, 7.8, -6.6, 7.5], [-13.4, 7.2, -0.4, 6], [-12, 6.8, 5.6, 4.6]], { seg: 28, per: 4 }), fur], // curled up
      [ball(6.2, 24).scale(1.15, 0.9, 1.1), fur, at(8.6, 6, 3.6)], // a hind leg
      [limb([[11, 2.6, 7, 2.6], [6, 2.2, 10.4, 2.1], [0.6, 2, 10.6, 1.9]], { seg: 14 }), cream],
      [limb([[-9, 2.6, 1, 2.4], [-3, 2, 5, 2], [2, 1.9, 7, 1.9]], { seg: 14 }), cream],
      [ball(5.6, 28).scale(1.08, 0.9, 1), fur, at(-9, 7.2, 8.6, [0.1, 0.4, 0])],
      [ball(2.5, 18).scale(1.2, 0.8, 1.1), cream, at(-5.4, 5.6, 11.6)], [ball(0.6, 10), { skin: 'plush', color: '#c85a50' }, at(-3.2, 6.5, 12.6)],
      ...[[-7.6, 9, 13.1, 0.5], [-4.2, 8.6, 9.4, 1.3]].map(([x, y, z, turn]) => [rod([v3(-1.2, 0.3, 0), v3(0, -0.35, 0.25), v3(1.2, 0.3, 0)], 0.24, { seg: 6, smooth: true, per: 0.4 }), dark, at(x, y, z, [-0.4, turn, 0])]), // its eyes are shut
      ...[[-13, 11.2, 10.4, 0.45], [-8.6, 11.6, 4.6, -0.1]].map(([x, y, z, lean]) => [turned([[0, -1], [2.7, -1, 0.5], [0.3, 4, 0.4], [0, 4.2]], { seg: 16 }).scale(1, 1, 0.5), fur, at(x, y, z, [0.1, 0.9, lean])]),
      [limb([[14, 4.6, 3, 2.9], [15.4, 3.2, 9.4, 2.5], [9, 2.7, 15, 2.4], [0, 2.6, 17, 2.3], [-8, 2.5, 16.4, 2], [-13, 2.3, 13.6, 1.5]], { seg: 16 }), fur], // the tail around it all
    ];
    const seat = v3(1, 43, 7).applyMatrix4(at(-101, F, -30, [0, 0.75, 0]));
    loose({ at: [seat.x, seat.y, seat.z], turn: [0, 0.5, 0], pieces: cat, r: 17, high: 7 });

    // tea on a small table, a lamp behind it
    const table = at(-66, F, -96);
    lay([
      [turned([[0, 51], [23, 51, 0.3], [24.5, 52, 0.7], [23.6, 54, 0.5], [22, 53.6, 0.3], [0, 53.6]], { seg: 56 }), wood],
      [turned([[0, 14], [3.4, 14, 1], [5, 20, 2], [2.4, 27, 2], [3.4, 40, 3], [2.4, 44, 1], [6, 51, 1], [0, 51]], { seg: 32 }), wood],
      ...[0.4, 2.5, 4.6].map((a) => [rod([v3(1.5 * Math.cos(a), 20, 1.5 * Math.sin(a)), v3(11 * Math.cos(a), 17, 11 * Math.sin(a)), v3(18 * Math.cos(a), 5, 18 * Math.sin(a)), v3(23 * Math.cos(a), 1.8, 23 * Math.sin(a))], 1.9, { seg: 10, smooth: true, per: 0.6 }), wood]),
    ], table);
    const cup = () => [
      [turned([[0, 0], [4.4, 0, 0.3], [7.6, 1.2, 0.8], [7.4, 1.7, 0.2], [3, 0.8, 0.4], [0, 0.8]], { seg: 36 }), china],
      [turned([[0, 0.8], [2.2, 0.8, 0.3], [2.4, 1.6, 0.4], [4.4, 4.4, 2], [4.8, 7, 0.4], [4.5, 7, 0.2], [4.1, 4.6, 1.8], [2, 2, 1], [0, 1.9]], { seg: 36 }), china],
      [disc(4.35, 0.1, 0.02), { skin: 'plaster', color: '#5a2a10', rough: 0.15, relief: 0 }, at(0, 5.9, 0)],
      [rod([v3(4.5, 6, 0), v3(7, 5.8, 0), v3(6.6, 3.2, 0), v3(3.9, 3.4, 0)], 0.36, { seg: 8, smooth: true, per: 0.5 }), china],
    ];
    const pot = [
      [turned([[0, 0], [5, 0, 0.5], [5.2, 1.4, 0.6], [9.6, 7, 4], [8.4, 13, 3], [5, 15.4, 1], [0, 15.4]], { seg: 44 }), china],
      [turned([[0, 15], [5.6, 15, 0.4], [4.4, 17, 1.6], [1, 18.2, 0.6], [1.6, 20, 1], [0, 21]], { seg: 32 }), china],
      [rod([v3(8, 6, 0), v3(13, 8, 0), v3(15, 13, 0), v3(17, 14.6, 0)], 1.4, { seg: 12, smooth: true, per: 0.5 }), china],
      [rod([v3(-7.6, 13, 0), v3(-14, 13.4, 0), v3(-14.4, 6, 0), v3(-9, 4.6, 0)], 0.8, { seg: 10, smooth: true, per: 0.5 }), china],
    ];
    loose({ at: [-72, F + 54, -100], turn: [0, 0.7, 0], pieces: pot, r: 12, high: 10 });
    loose({ at: [-57, F + 54, -92], turn: [0, 2, 0], pieces: cup(), r: 7, high: 3.5 });
    const shade = turned([[13, 0], [23, 0, 0.3], [13.6, 27, 0.3], [12.8, 27, 0.2], [22, 0.6]], { seg: 48 });
    lay([
      [turned([[0, 0], [15, 0, 0.8], [15.6, 2.4, 1], [8, 4.4, 2], [3, 9, 2], [0, 9]], { seg: 40 }), brass],
      [turned([[0, 6], [1.5, 6], [1.5, 60, 0.4], [2.8, 62, 0.8], [1.5, 64, 0.4], [1.5, 128], [0, 128]], { seg: 20 }), brass],
      [shade, { skin: 'cloth', color: look.light, glow: [1.25, 1], bare: true }, at(0, 116, 0)],
      [ball(3.6, 18), { skin: 'china', color: look.light, glow: [3, 0], bare: true }, at(0, 128, 0)],
      [rod([v3(5, 122, 0), v3(5, 106, 0)], 0.16, { seg: 5 }), brass], [ball(0.8, 10), brass, at(5, 105, 0)],
    ], at(-140, F, -84));
    lamp({ at: [-140, F + 127, -84], k: 1.0, size: 12 });
    onMachine({ color: look.light.clone().lerp(look.accent, 0.4), k: 1.6 }, { color: '#8ea6e8', k: 0.7 }); // the evening sun, and the blue hour

    // the tall clock; its pendulum obeys gravity like everything else
    const clock = at(133, F, -62, [0, -Math.PI / 2 + 0.25, 0]);
    lay([
      [box(50, 34, 32, 1.2), wood, at(0, 17, 0)], [box(56, 7, 36, 1.4), wood, at(0, 3.5, 0)], [box(52, 5, 34, 1.6), wood, at(0, 36, 0)],
      ...[-1, 1].map((s) => [box(8, 96, 26, 1), up, at(s * 15, 86, 0)]), [box(38, 96, 3, 0.4), { ...up, color: '#6a5a50' }, at(0, 86, -11.5)],
      [box(38, 8, 26, 1), wood, at(0, 42, 0)], [box(38, 8, 26, 1), wood, at(0, 131, 0)],
      [box(50, 5, 34, 1.6), wood, at(0, 137, 0)], [box(46, 50, 30, 1.2), wood, at(0, 164, 0)], [box(54, 5, 36, 1.8), wood, at(0, 190, 0)],
      [turned([[0, 0], [25, 0, 1], [25, 5, 2], [0, 5]], { seg: 48 }).rotateX(Math.PI / 2).scale(1, 0.62, 1), wood, at(0, 190, 11)],
      ...[-1, 0, 1].map((s) => [turned([[0, 0], [2, 0, 0.4], [1.2, 3, 0.8], [3, 7, 2], [0.5, 12, 1], [0, 12.4]], { seg: 20 }), brass, at(s * 23, 192 + (s ? 0 : 15), 8)]),
      ...[-1, 1].map((s) => [turned([[0, 0], [2.6, 0, 0.4], [2.8, 3, 0.6], [1.8, 5, 0.6], [1.8, 40, 0.6], [2.8, 43, 0.6], [2.6, 46, 0.4], [0, 46]], { seg: 20 }), { ...wood }, at(s * 22, 141, 15)]),
      [wall(40, 40, 40).translate(0, -20, 0), { skin: 'dial', fixed: true }, at(0, 164, 15.4)],
      [turned([[18.4, 0], [20.4, 0, 0.5], [20.4, 1.6, 0.7], [18.4, 1.6, 0.4], [18.4, 0]], { seg: 64 }).rotateX(Math.PI / 2), brass, at(0, 164, 15.2)],
      ...[-7.5, 7.5].map((x, i) => [turned([[0, 0], [2.6, 0, 0.4], [2.6, 15, 0.4], [0, 15]], { seg: 24 }), brass, at(x, 62 + i * 14, -6)]),
      ...[-7.5, 7.5].map((x, i) => [rod([v3(x, 76 + i * 14, -6), v3(x, 128, -6)], 0.22, { seg: 5 }), brass]),
    ], clock);
    const hung = v3(0, 126, 2).applyMatrix4(clock);
    const facing = new THREE.Quaternion().setFromRotationMatrix(clock);
    const swing = new THREE.Quaternion();
    const Z = v3(0, 0, 1);
    const p = { a: 0.12, v: 0 };
    move([[rod([v3(0, 0, 0), v3(0, -56, 0)], 0.5, { seg: 8 }), brass], [turned([[0, 0], [7.4, 0, 0.5], [6, 1.6, 1], [0, 2]], { seg: 40 }).rotateX(Math.PI / 2), brass, at(0, -58, -0.6)]], (w, q, t, dt, room) => {
      const g = -room.gravity.y / 42;
      for (let n = 0; n < 4; n++) {
        const h = Math.min(dt, 0.05) / 4;
        const drive = g > 6 ? 0.5 * (0.0072 * g - 0.5 * p.v * p.v - 0.5 * g * p.a * p.a) * 12 : 0; // the clockwork keeps it going
        p.v += (-g * Math.sin(p.a) - 0.08 * p.v + drive * p.v) * h;
        p.a += p.v * h;
        if (Math.abs(p.a) > 0.2) { p.a = 0.2 * Math.sign(p.a); p.v *= -0.4; } // it knocks against the case
      }
      if (g > 6 && Math.abs(p.a) + Math.abs(p.v) < 0.01) p.v = 0.05;
      w.set(hung.x, hung.y, hung.z, 1);
      q.copy(facing).multiply(swing.setFromAxisAngle(Z, p.a));
    });
    const middle = v3(0, 164, 16.4).applyMatrix4(clock);
    const hand = (l, r, speed, start) => move([[box(r, l, 0.3, 0.14, 1), { skin: 'dial', color: '#1a1410', scale: 0.02 }, at(0, l / 2 - 1.5, 0)], [disc(r * 1.1, 0.4, 0.1).rotateX(Math.PI / 2), { skin: 'dial', color: '#1a1410', scale: 0.02 }]], (w, q, t) => {
      w.set(middle.x, middle.y, middle.z, 1);
      q.copy(facing).multiply(swing.setFromAxisAngle(Z, -(start + t * speed)));
    });
    hand(9, 1.1, 0.0105, 5.4);
    hand(13.6, 0.8, 0.126, 1.1);

    // the desk: books, papers, a lamp with a green shade
    const desk = at(112, F, 22, [0, -Math.PI / 2 - 0.12, 0]);
    lay([
      ...[-1, 1].flatMap((s) => [
        [box(38, 62, 54, 1), wood, at(s * 44, 35, 0)], [box(41, 6, 57, 1.2), wood, at(s * 44, 3, 0)],
        ...[15, 34, 52].flatMap((y) => [[box(31, 15, 2.4, 0.8), { ...wood, color: '#ffe6cc' }, at(s * 44, y, 27)], [ring(2.6, 0.42, 7, 20).rotateX(Math.PI / 2), brass, at(s * 44, y - 1, 29)], [ball(1, 12), brass, at(s * 44, y + 1.6, 28.6)]]),
      ]),
      [box(134, 4.4, 64, 1.6), wood, at(0, 68.4, 0)], [box(48, 12, 3, 0.8), wood, at(0, 60, 25)],
      [box(118, 0.5, 48, 0.2, 1), { ...hide, color: '#4a7a5a' }, at(0, 70.7, 0)],
      [turned([[0, 0], [9, 0, 0.6], [9.6, 1.6, 0.8], [4, 3.4, 1.4], [1.1, 6, 1], [1.1, 28], [0, 28]], { seg: 36 }), brass, at(-46, 70.6, -14)],
    ], desk);
    const glass = v3(-46, 70.6 + 31, -11).applyMatrix4(desk);
    const half = turned([[0, -17], [4.2, -16.4, 1.6], [6.6, -13, 4], [6.8, 0], [6.6, 13, 4], [4.2, 16.4, 1.6], [0, 17]], { seg: 40 }).rotateX(Math.PI / 2);
    for (let i = 0, { position: p } = half.attributes; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0); // it is open below
    lay([
      [half, { skin: 'plaster', color: '#2be07e', glow: [1, 3], relief: 0, rough: 0.3, bare: true }],
      [rod([[6.7, -12.4], [4.6, -16], [0, -17], [-4.6, -16], [-6.7, -12.4], [-6.8, 0], [-6.7, 12.4], [-4.6, 16], [0, 17], [4.6, 16], [6.7, 12.4], [6.8, 0]].map(([x, z]) => v3(x, 0, z)), 0.4, { seg: 7, smooth: true, closed: true, per: 0.6 }), brass],
      [ring(6.9, 0.34, 6, 36).rotateX(Math.PI / 2), brass],
      [turned([[0, 6.6], [1.5, 6.6, 0.3], [1.2, 7.4, 0.3], [0.5, 8, 0.3], [1, 9, 0.6], [0, 10.2, 0.6]], { seg: 16 }), brass],
    ], at(glass.x, glass.y - 2, glass.z, [0, -0.12, 0]));
    lamp({ at: [glass.x - 2, glass.y - 9, glass.z], to: [-0.15, -0.98, 0], cone: 0.25, k: 0.55, size: 7 });
    const on = (x, z, h = 0) => v3(x, 71 + h, z).applyMatrix4(desk).toArray();
    const cover = (i) => ({ skin: 'spines', color: COVERS[i], dye: true, scale: 0.5 });
    [[34, -6, 0, 0.2], [35, -5, 5, -0.1], [33, -6, 9.4, 0.5]].forEach(([x, z, h, turn], i) => loose({ at: on(x, z, h), turn: [0, turn - 1.7, 0], pieces: book(17 - i, 23 - i, i ? 4.4 : 5, cover(i + 1), page), r: 10, high: 2.4 }));
    const pen = { skin: 'plaster', color: '#1c2746', relief: 0 };
    const red = { ...pen, color: '#b02a1c' };
    const sheet = { skin: 'plaster', color: '#fff4dc', relief: 0.1 };
    const chance = dice(7);
    const words = (z, x = -8, end = 8) => { // in a hand that only he can read
      const line = [];
      while (x < end) {
        line.push([ink(Array.from({ length: 4 + Math.floor(chance() * 6) }, () => [(x += 0.36), z + (chance() - 0.5) * 1.1])), pen]);
        x += 0.55;
      }
      return line;
    };
    const text = (from, to) => Array.from({ length: Math.floor((to - from) / 1.9) + 1 }, (_, i) => words(from + i * 1.9, -8, 8 - 5 * (i % 4 === 3) * chance())).flat();
    const apple = [[0, -1.4], [0.9, -2], [1.9, -1.6], [2.4, -0.4], [2.1, 1], [1.3, 2.1], [0.5, 2.3], [0, 2.1]];
    const idea = [ // an apple that falls upwards
      [ink([...apple, ...apple.slice(0, -1).reverse().map(([x, z]) => [-x, z])], 0.22), pen], [ink([[0, -1.4], [0.1, -2.2], [0.5, -2.9]], 0.22), pen], [ink([[0.2, -2.4], [1, -3.3], [2, -3.3], [1.4, -2.6], [0.2, -2.4]], 0.18), pen],
      [ink([[0, -4], [0.25, -6.5], [0, -9.4]], 0.3), red], [ink([[-1.3, -8], [0, -9.8], [1.4, -8.1]], 0.3), red],
      [ink([[4.4, -7.4], [4.9, -8.6], [6.1, -8.7], [6.6, -7.6], [5.9, -6.4], [5.5, -5.2]], 0.3), red], [ink([[5.4, -4.3], [5.5, -3.9]], 0.34), red],
    ];
    [[-6, 4, 0.1, text(-11, 0)], [2, 10, -0.5, text(-11, 11)], [-16, -4, 0.6, text(-11, 11)], [8, -12, 1.2, [...idea, ...text(5, 11)]]].forEach(([x, z, turn, written], i) => {
      loose({ at: on(x, z, i * 0.14), turn: [0, turn, 0], pieces: [[box(20, 0.12, 28, 0.04, 1), sheet], ...written], r: 9, high: 0.1 });
    });
    loose({ at: on(-20, 16), turn: [0, 0.4, 0], pieces: cup(), r: 7, high: 3.5 });

    // what lies on the floor by the chair, and a footstool
    [[-72, 34, 0, 0.3], [-71, 35, 5, -0.3]].forEach(([x, z, h, turn], i) => loose({ at: [x, F + h + 0.8, z], turn: [0, turn, 0], pieces: book(18, 25, 4.8, cover(6 + i * 3), page), r: 11, high: 2.4 }));
    loose({ at: [-134, F + 0.8, 38], turn: [0, 0.3, 0], pieces: [
      [turned([[0, 13], [22, 13, 1], [23, 18, 3], [19, 25, 5], [0, 27]], { seg: 44, flutes: { n: 16, deep: 0.5, from: 14, to: 24 } }), { ...hide, color: '#e0d0c0' }],
      ...[0.7, 2.27, 3.84, 5.41].map((a) => [turned([[0, 0], [1.4, 0, 0.4], [2.6, 12, 1], [0, 13.5]], { seg: 16 }), wood, at(16 * Math.cos(a), 0, 16 * Math.sin(a))]),
    ], r: 21, high: 13 });

    // two pictures and a lamp of glass and brass that hangs from the ceiling
    for (const [x, y, z, w, h, turn] of [[size.x - 4, 62, -8, 58, 44, -Math.PI / 2], [size.x - 4, 60, 74, 40, 52, -Math.PI / 2]]) {
      lay([
        [wall(w, h, 60).translate(0, -h / 2, 0), { skin: 'plaster', color: '#4a4030', scale: 2, rough: 0.6 }],
        ...[-1, 1].flatMap((s) => [[box(w + 10, 5.4, 4.4, 1.4), brass, at(0, s * (h / 2 + 1.4), 1)], [box(5.4, h + 10, 4.4, 1.4), brass, at(s * (w / 2 + 1.4), 0, 1)]]),
      ], at(x, y, z, [0, turn, 0]));
    }
    const arms = Array.from({ length: 8 }, (_, i) => (i / 8) * 2 * Math.PI);
    const light = hang({ at: [82, size.top - 5, -96], cord: 58, high: 42, r: 27, pieces: [
      [turned([[0, 0], [1.4, 0], [1.8, -6, 1], [4.6, -10, 2], [2, -15, 1.4], [2.4, -22, 1], [6.6, -29, 3], [4, -36, 2], [1.4, -39, 0.6], [1.8, -41, 0.6], [0, -42]].reverse(), { seg: 32 }), brass],
      ...arms.flatMap((a) => {
        const [c, d] = [Math.cos(a), Math.sin(a)];
        return [
          [rod([v3(3 * c, -28, 3 * d), v3(11 * c, -36, 11 * d), v3(20 * c, -34, 20 * d), v3(23 * c, -25, 23 * d)], 0.7, { seg: 8, smooth: true, per: 0.5 }), brass],
          [turned([[0, 0], [3.6, 0, 0.4], [4, 1.4, 0.5], [1.4, 1.8, 0.3], [1.3, 7], [0, 7]], { seg: 20 }), brass, at(23 * c, -26, 23 * d)],
          [turned([[0, 0], [1.1, 0, 0.3], [1.5, 2, 0.8], [0.2, 5.6, 0.6], [0, 5.8]], { seg: 14 }), { skin: 'china', color: look.light, glow: [3, 0], relief: 0 }, at(23 * c, -19, 23 * d)],
          [facets(6, [[0, -5.4], [1, -1.6], [0.6, 0], [0.01, 0.6]]), { skin: 'china', color: '#ffffff', rough: 0.4, glow: [0.5, 0] }, at(14 * c, -36.4, 14 * d)],
        ];
      }),
    ] });
    lamp({ on: light, low: 24, k: 0.75, size: 24 });
    lamp({ at: [96, 44, 52], k: 0.4, size: 50, color: '#8ea6e8' }); // the blue hour, on the side that the evening sun does not reach
  },
  /** On the bar: a pawn that has lost its game, and two coins for the next one. */
  bar: (view) => {
    const { turned } = fine;
    const ivory = view.mat({ color: '#e8d9b8', roughness: 0.35 }, {}, 'plastic');
    const coin = view.mat({ color: '#d8b060', metalness: 1, roughness: 0.3 }, {}, 'brushed');
    const money = [[turned([[0, 0], [1.15, 0, 0.04], [1.15, 0.17, 0.04], [1, 0.17, 0.03], [0.96, 0.13, 0.03], [0, 0.13]], { seg: 40, flutes: { n: 60, deep: 0.02, from: 0.02, to: 0.15 } }), coin]];
    return [
      { x: -21, r: 1.4, high: 1.4, pieces: [[turned([[0, 0], [1.15, 0, 0.1], [1.2, 0.3, 0.15], [0.8, 0.62, 0.15], [0.42, 1.1, 0.4], [0.36, 1.9, 0.2], [0.66, 2.02, 0.06], [0.4, 2.2, 0.1], [0.66, 2.7, 0.4], [0, 3.2, 0.5]], { seg: 32 }).translate(0, -1.4, 0), ivory]] },
      { x: 19.2, r: 1.2, high: 0.09, turn: [0, 0.3, 0], pieces: [[money[0][0].clone().translate(0, -0.09, 0), coin]] },
      { x: 21.9, r: 1.2, high: 0.09, turn: [0, 1.3, 0], pieces: [[money[0][0].translate(0, -0.09, 0), coin]] },
    ];
  },
};
