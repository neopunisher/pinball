// A glasshouse that nobody has weeded for a hundred years: white iron ribs under an arched roof of old glass with the moon behind
// it, worn brick on the floor, benches full of pots, and ferns, palms and a vine that have long had the place to themselves.
// Fireflies are about. The kit has no foliage: leaves, fronds and flowers are made here (Foliage), and they breathe.
import * as THREE from 'three';
import { solid } from '../detail.js';
import { GROUND } from './shell.js';
import { SURFACES, along, around, at, ball, box, crate, dice, disc, facets, fine, lantern, limb, outline, plate, ring, rod, turned, v3, wall } from './props.js';

const size = { x: 162, back: -152, front: 226, top: 216 };
const F = GROUND;
const TAU = 2 * Math.PI;
const SILL = F + 46; // the top of the low wall of brick: from there up all is glass
const EAVES = 60; // where the roof begins
const BAY = 54; // from rib to rib
const [A, B] = [size.x, size.top - 3 - EAVES]; // the roof is half an ellipse: so wide, so high
const MOON = [-0.32, -0.64, 0.7]; // the way its light falls
const GUTTER = { x: 62, z: 52 }; // the runnel in the floor, and where its grating is
const LEVELS = 30; // steps in which a leaf knows how far it sways
const SWAY = 2.4; // cm, the tip of a frond
const STORM = 'smoothstep(0.5, 0.8, haze) * smoothstep(0.5, 0.9, level)'; // thick air that is not dark: every firefly of the house is up
const f1 = (x) => x.toFixed(1);

const floor = {
  tones: ['#4e362c', '#94624c', '#1b1712', '#3d5c26'],
  glsl: `
  void make(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    vec2 w = vec2(p.x, -p.y); // x and z of the room
    float fine = rough5(p / 3.0 + 31.0, many);
    float patchy = rough5(p / 34.0 + 7.0, many);
    float damp = rough5(p / 80.0 + 19.0, many);
    float walls = exp(-max(0.0, min(min(${f1(size.x - 7)} - abs(w.x), w.y - ${f1(size.back + 7)}), ${f1(size.front - 7)} - w.y)) / 26.0);
    float gx = abs(w.x - ${f1(GUTTER.x)});
    float run = exp(-gx / 22.0);
    // bricks in a herringbone, laid on the slant. Nothing lies quite straight any more
    vec2 q = spin(p, 0.7854) / 10.4 + 300.0 + 0.07 * (vec2(rough5(p / 17.0, many), rough5(p / 17.0 + 5.0, many)) - 0.5);
    vec2 c = floor(q);
    vec2 f = q - c;
    float d = mod(c.x - c.y, 4.0);
    vec2 id = d < 2.0 ? vec2(c.x - d, c.y) : vec2(c.x, c.y - 3.0 + d) + 0.5;
    vec2 l = d < 2.0 ? vec2(d + f.x, f.y) : vec2(3.0 - d + f.y, f.x); // where in the brick: 0..2 along, 0..1 across
    float edge = min(min(l.x, 2.0 - l.x), min(l.y, 1.0 - l.y)) * 10.4;
    float k = h2(id);
    float k2 = h2(id + 7.3);
    float up = smoothstep(0.35, 1.3, edge - 0.5 * fine);
    float worn = rough5(l * 3.0 + id * 9.0, many);
    s.col = mix(tones[0], tones[1], clamp(0.15 + 0.7 * k + 0.5 * (fine - 0.5), 0.0, 1.0));
    if (k2 > 0.82) s.col = mix(s.col, vec3(0.16, 0.12, 0.14), 0.7); // one that was burnt too long
    s.col *= 0.75 + 0.5 * worn;
    s.col = mix(tones[2] * (0.6 + 0.8 * fine), s.col, up);
    s.high = 0.75 * up + 0.16 * (k - 0.5) * up + 0.22 * (worn - 0.5) * up + 0.1 * fine;
    s.rough = mix(0.95, 0.78 - 0.25 * worn, up);
    float wet = smoothstep(0.50, 0.64, damp + 0.35 * run);
    // moss: in every joint, and over the bricks where it is damp, along the walls and beside the runnel
    float green = smoothstep(0.38, 0.62, 0.55 * patchy + 0.3 * damp + 0.6 * walls + 0.25 * run);
    float moss = max((1.0 - up) * smoothstep(0.42, 0.78, patchy + 0.5 * walls + fine * 0.4), green * smoothstep(0.7 + 3.6 * green, 0.0, edge - 2.4 * (fine - 0.5)));
    moss = max(moss, smoothstep(0.66, 0.78, 0.5 * patchy + 0.25 * fine + 0.5 * walls));
    s.col = mix(s.col, tones[3] * (0.45 + 1.1 * fine) * (0.7 + 0.6 * rough5(p / 1.1, many)), moss * 0.92);
    s.high += moss * (0.35 + 0.5 * fine);
    s.rough = mix(mix(s.rough, 0.22, wet * up * 0.8), 1.0, moss);
    s.metal = 0.0;
    // leaves that have come down and stayed
    vec2 cell = floor(p / 23.0 + 50.0);
    vec2 v = spin(p - (cell - 50.0 + 0.25 + 0.5 * h22(cell)) * 23.0, h2(cell + 1.7) * 6.2831);
    float len = 3.2 + 2.0 * h2(cell + 4.1);
    float leaf = step(0.62 - 0.3 * walls - 0.2 * run, h2(cell + 3.3)) * smoothstep(0.25, -0.1, abs(v.y) - 0.42 * len * (1.0 - v.x * v.x / (len * len))) * step(abs(v.x), len);
    vec3 dead = mix(vec3(0.34, 0.22, 0.07), vec3(0.42, 0.34, 0.10), h2(cell + 9.0)) * (0.55 + 0.6 * fine) * (1.0 - 0.45 * smoothstep(0.35, 0.0, abs(v.y)));
    s.col = mix(s.col, dead, leaf);
    s.high += 0.3 * leaf;
    s.rough = mix(s.rough, 0.7, leaf);
    // the runnel: a channel of stone, wet, with an iron grating over the drain
    if (gx < 8.5) {
      float in1 = smoothstep(8.5, 7.3, gx);
      float slab = abs(fract(w.y / 46.0 + 0.3) - 0.5) * 46.0; // to the joint between two stones
      vec3 stone = mix(vec3(0.20, 0.21, 0.19), vec3(0.34, 0.35, 0.31), rough5(p / 9.0 + 70.0, many)) * (0.7 + 0.5 * fine);
      stone = mix(stone, tones[3] * 0.5, 0.75 * smoothstep(0.45, 0.7, patchy + 0.5 * smoothstep(5.0, 8.0, gx)));
      stone = mix(stone, tones[2], smoothstep(0.5, 0.15, slab));
      float dish = 1.0 - gx * gx / 72.0;
      s.col = mix(s.col, stone * (1.0 - 0.45 * dish), in1);
      s.high = mix(s.high, -1.3 * dish - 0.3 * smoothstep(0.5, 0.15, slab), in1);
      s.rough = mix(s.rough, mix(0.75, 0.08, smoothstep(0.25, 0.8, dish)), in1);
      s.col = mix(s.col, dead * 0.8, leaf * 0.8);
    }
    vec2 g = abs(w - vec2(${f1(GUTTER.x)}, ${f1(GUTTER.z)})) - vec2(14.0, 18.0);
    float out1 = max(g.x, g.y);
    if (out1 < 0.0) {
      float frame1 = smoothstep(-2.7, -2.3, out1);
      float slot = smoothstep(0.30, 0.36, abs(fract((w.y - ${f1(GUTTER.z)}) / 3.6) - 0.5)) * smoothstep(0.9, 1.3, abs(w.x - ${f1(GUTTER.x)})); // bars across, and one down the middle
      float iron = max(frame1, 1.0 - slot);
      float rust = smoothstep(0.45, 0.7, rough5(p / 4.0 + 90.0, many));
      s.col = mix(vec3(0.004), mix(vec3(0.045, 0.05, 0.055), vec3(0.20, 0.09, 0.04), rust * 0.8) * (0.6 + 0.8 * fine), iron);
      s.high = mix(-2.5, 0.25 + 0.08 * fine - 0.1 * frame1, iron);
      s.rough = mix(1.0, 0.5 + 0.35 * rust, iron);
      s.metal = iron * (0.8 - 0.6 * rust);
    } else s.col *= 1.0 - 0.4 * exp(-out1 * 0.5);
  }`,
  paint: { relief: 1.3 },
};

const glsl = {
  help: `
  const float SILL = ${f1(SILL)};
  const float EAVES = ${f1(EAVES)};
  /** The night outside, the way d. */
  vec3 night(vec3 d) {
    float m = max(dot(d, -sunTo), 0.0);
    vec3 c = mix(vec3(0.020, 0.052, 0.070), vec3(0.006, 0.015, 0.036), smoothstep(-0.05, 0.7, d.y));
    c += vec3(0.16, 0.24, 0.30) * pow(m, 40.0) + vec3(0.035, 0.06, 0.08) * pow(m, 5.0);
    vec2 s = d.xz / (abs(d.y) + 0.55) * 24.0;
    vec2 i = floor(s);
    float star = smoothstep(0.018 + 0.045 * pow(n1(i + 5.0), 3.0), 0.0, length(s - i - 0.2 - 0.6 * vec2(n1(i), n1(i + 9.0)))) * step(0.5, n1(i + 2.0)) * (0.9 + 0.5 * sin(time * 1.3 + 40.0 * n1(i)));
    float puff = smoothstep(0.50, 0.85, waves(s * 0.10 + vec2(time * 0.006, 3.0)));
    c = mix(c + vec3(0.8, 0.9, 1.0) * star * 0.7, vec3(0.030, 0.045, 0.055) + vec3(0.10, 0.14, 0.17) * pow(m, 6.0), puff * 0.7);
    c = mix(c, vec3(1.25, 1.35, 1.3) * (0.82 + 0.3 * waves(d.xy * 70.0)), smoothstep(0.99905, 0.99925, m) * (1.0 - 0.6 * puff));
    float az = atan(d.x, -d.z);
    float trees = 0.05 + 0.20 * wave(vec2(az * 4.0 + 3.0, 1.0)) + 0.06 * wave(vec2(az * 17.0, 5.0)) + 0.02 * wave(vec2(az * 61.0, 9.0));
    return mix(vec3(0.003, 0.008, 0.006), c, smoothstep(0.0, 0.02, d.y - trees));
  }
  /** A pane of old glass: x how clouded it is (0: it has gone), y how far it is to the bar that holds it (cm), z a number of its own. */
  vec3 pane(vec2 id, vec2 f, float e) {
    float r = n1(id + 3.1);
    float milky = 0.14 + 0.8 * smoothstep(0.3, 0.95, n1(id + 17.0));
    if (r < 0.075 && f.x + f.y > 0.35 + 0.7 * abs(fract(f.x * 2.3 + r * 90.0) - 0.5)) milky = 0.0; // broken out, but for a shard in one corner
    return vec3(milky, e, r);
  }
  vec3 rows(vec2 q, vec2 cell, out vec2 f) {
    vec2 g = q / cell;
    vec2 id = floor(g);
    f = g - id;
    vec2 d = min(f, 1.0 - f) * cell;
    return pane(id, f, min(d.x, d.y));
  }
  /** The half wheel in the end walls: q from its hub. */
  vec3 wheel(vec2 q, out vec2 f) {
    float r = length(q);
    vec2 g = vec2(atan(q.y, q.x) / 0.261799, r / 54.0);
    vec2 id = floor(g);
    f = g - id;
    vec2 d = min(f, 1.0 - f) * vec2(0.261799 * r, 54.0);
    return pane(id + 40.0, f, min(min(d.x, d.y), r - 13.0));
  }
  /** What one sees in a pane o at q on its wall. upright: water runs down it. */
  vec3 glass(vec3 o, vec2 f, vec2 q, vec3 p, float upright) {
    vec3 d = normalize(p - from);
    vec3 c = night(d);
    float m = max(dot(d, -sunTo), 0.0);
    vec3 pale = (vec3(0.030, 0.046, 0.050) + vec3(0.13, 0.19, 0.22) * pow(m, 8.0)) * (0.6 + 0.8 * waves(q * 0.11 + o.z * 50.0));
    float milky = o.x;
    if (upright > 0.5 && milky > 0.0) { // where a drop has run down the damp inside, one sees out
      float col = floor(q.x / 2.3);
      float own = n1(vec2(col, 4.0));
      float t = fract(q.y / 55.0 + time * (0.02 + 0.05 * own) + own * 7.0);
      float across = abs(fract(q.x / 2.3) - 0.5 + 0.18 * sin(q.y * 0.21 + own * 30.0));
      milky *= 1.0 - 0.85 * step(0.62, own) * smoothstep(0.32, 0.12, across) * smoothstep(0.0, 0.01, t) * pow(1.0 - t, 6.0);
    }
    c = mix(c, pale, milky);
    // green that grows in from the bars, and up from the sill
    float grain = waves(q * 0.62 + 3.0);
    float grime = smoothstep(0.62, 0.92, 0.62 * waves(q * 0.075 + 20.0) + 0.3 * grain + 0.45 * exp(-o.y * 0.28) + (upright > 0.5 ? 0.42 * exp(-max(q.y, 0.0) * 0.045) : 0.02)) * step(0.001, o.x);
    c = mix(c, (vec3(0.005, 0.014, 0.008) + 0.3 * pale * vec3(0.5, 0.9, 0.5)) * (0.4 + 1.2 * grain), grime * 0.85);
    if (o.z > 0.84 && o.x > 0.0) { // a stone has hit it: cracks run out from there, and they catch the light
      vec2 g = (f - 0.3 - 0.4 * vec2(fract(o.z * 71.0), fract(o.z * 133.0))) * vec2(27.0, 44.0);
      float r = length(g);
      float ray = atan(g.y, g.x) * 0.95493 + o.z * 90.0 + 0.24 * (wave(vec2(r * 0.22, o.z * 70.0)) - 0.5); // six of them
      float own = n1(vec2(mod(floor(ray), 6.0), floor(o.z * 400.0)));
      float off = abs(fract(ray) - 0.5 + 0.35 * (own - 0.5)) * 1.0472 * r;
      c += (pale + 0.02) * 1.5 * smoothstep(0.30, 0.04, off) * smoothstep(8.0 + 34.0 * own, 2.0, r);
    }
    return mix(c, above * 0.75 + vec3(0.008), smoothstep(1.15, 0.8, o.y)); // the bars between the panes were white once
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    vec2 f;
    if (glow.y < 2.5) { // the long walls
      vec2 q = vec2(p.z - ${f1(size.back)}, p.y - SILL);
      return glass(rows(q, vec2(27.0, 47.0), f), f, q, p, 1.0) * glow.x;
    }
    if (glow.y < 3.5) { // the end walls: panes below, a half wheel above
      vec2 q = vec2(p.x + ${f1(A)}, p.y - SILL);
      vec3 o = p.y < EAVES ? rows(q, vec2(27.0, 47.0), f) : wheel(vec2(p.x, p.y - EAVES), f);
      return glass(o, f, q, p, 1.0) * glow.x;
    }
    if (glow.y < 4.5) { // the roof
      vec2 q = vec2(p.z - ${f1(size.back)}, atan(p.y - EAVES, -p.x) * 157.0);
      return glass(rows(q, vec2(27.0, 41.1), f), f, q, p, 0.0) * glow.x;
    }
    if (glow.y < 5.5) return hue * glow.x * (0.82 + 0.18 * sin(time * 9.0) * sin(time * 5.3)) * (0.4 + 0.6 * level); // a flame behind glass
    if (glow.y < 6.5) { // two eyes in the compost. They open when the air is thick and dark
      float t = fract(time * 0.11 + 0.3);
      float lid = t < 0.03 || (t > 0.05 && t < 0.075) ? 0.0 : 1.0;
      vec2 look = vec2(sin(floor(time * 0.27) * 2.4), 0.3 * sin(floor(time * 0.27) * 5.1)) * 0.06;
      return vec3(0.58, 1.0, 0.10) * glow.x * lid * smoothstep(0.08, 0.11, length((uv - look) * vec2(2.2, 0.8))) * smoothstep(0.35, 0.6, haze) * smoothstep(0.95, 0.6, level);
    }
    if (glow.y < 7.5) { // the moon through a leaf: its rib and the thicker spots stay dark
      float rib = abs(fract(uv.x) - 0.5) * 2.0;
      float vein = abs(fract(fract(uv.y) * 10.0 - rib * 2.2) - 0.5) * 2.0;
      return hue * vec3(0.17, 0.50, 0.15) * mix(sunHue, vec3(dot(sunHue, vec3(0.3, 0.5, 0.2))), 0.6) * 0.046 * max(0.0, dot(normalize(vN), sunTo)) * (0.25 + 1.1 * waves(uv * vec2(5.0, 9.0))) * (0.55 + 0.45 * smoothstep(0.0, 0.3, rib)) * (0.7 + 0.3 * smoothstep(0.1, 0.4, vein));
    }
    if (glow.y < 8.5) { // a firefly lights up now and then
      float s = glow.x;
      float storm = ${STORM};
      float lit = smoothstep(0.45 - 0.75 * storm, 0.95 - 0.4 * storm, sin(time * (0.9 + 0.6 * fract(s * 1.7)) + s * 9.0));
      return vec3(1.0, 0.77, 0.14) * (0.02 + (5.0 + 7.0 * storm) * lit) * (fract(glow.y) > 0.1 ? ${STORM} : 1.0);
    }
    float t = fract(uv.y); // a flower that opens at night: gold in its throat, dark around it, pale along the middle of every petal
    float x = abs(fract(uv.x) - 0.5) * 2.0;
    vec3 c = hue * mix(vec3(0.22, 0.10, 0.16), vec3(0.80), t * t) * (1.0 - 0.6 * x * x + 0.12 * sin(x * 22.0));
    c += (vec3(0.5, 0.32, 0.42) + 0.3 * hue) * 0.55 * smoothstep(0.34, 0.0, x) * smoothstep(0.25, 0.7, t);
    c = mix(c, vec3(1.0, 0.66, 0.16), smoothstep(0.34, 0.12, t));
    return c * glow.x * (0.55 + 0.45 * facing) * (0.88 + 0.12 * sin(time * 0.8 + p.x * 0.3 + p.z * 0.2)) * (0.45 + 0.55 * level);
  }`,
  sun: `
  vec3 sunlight(vec3 p) {
    float tb = (p.z - low.z) / sunTo.z; // back to where it came in: through the end wall,
    float tr = (p.x - high.x) / sunTo.x; // through the long one on the right,
    float t = min(tb, tr);
    vec3 h = p - sunTo * t;
    vec2 f;
    vec3 o;
    if (tb < tr && h.y < EAVES + ${f1(B)} * sqrt(max(0.0, 1.0 - h.x * h.x / ${f1(A * A)}))) o = h.y < EAVES ? rows(vec2(h.x + ${f1(A)}, h.y - SILL), vec2(27.0, 47.0), f) : wheel(vec2(h.x, h.y - EAVES), f);
    else if (tr <= tb && h.y < EAVES) o = rows(vec2(h.z - low.z, h.y - SILL), vec2(27.0, 47.0), f);
    else { // or through the roof, where leaves lie on the glass
      const vec2 R = vec2(${f1(A)}, ${f1(B)});
      vec2 a = (p.xy - vec2(0.0, EAVES)) / R;
      vec2 d = -sunTo.xy / R;
      float dd = dot(d, d);
      float ad = dot(a, d);
      t = (sqrt(max(0.0, ad * ad + dd * (1.0 - dot(a, a)))) - ad) / dd;
      h = p - sunTo * t;
      o = rows(vec2(h.z - low.z, atan(h.y - EAVES, -h.x) * 157.0), vec2(27.0, 41.1), f);
      o.x = max(o.x, 1.3 * smoothstep(0.62, 0.42, waves(h.xz * 0.045)));
    }
    float soft = 0.25 + t * 0.006;
    return vec3((o.x > 0.0 ? 1.0 - 0.5 * o.x : 1.25) * smoothstep(1.3 - soft, 1.3 + soft, o.y));
  }
  /** Bars of it in the air, bay by bay. */
  vec3 shaft(vec3 o, vec3 d, float far) {
    float sum = 0.0;
    {
      vec2 lean = sunTo.xy / sunTo.z;
      vec2 q = o.xy - lean * (o.z - low.z);
      vec2 e = 1.0 / (d.xy - lean * d.z + vec2(0.00001));
      vec2 up = between(q.y, e.y, SILL, EAVES + 56.0);
      up = vec2(max(up.x, 0.0), min(up.y, far));
      if (up.y > up.x) for (int i = 0; i < 6; i++) {
        float x = ${f1(-A)} + ${f1(BAY)} * float(i);
        vec2 s = between(q.x, e.x, x + 1.6, x + ${f1(BAY - 1.6)});
        sum += max(0.0, min(s.y, up.y) - max(s.x, up.x));
      }
    }
    {
      vec2 lean = sunTo.zy / sunTo.x;
      vec2 q = o.zy - lean * (o.x - high.x);
      vec2 e = 1.0 / (d.zy - lean * d.x + vec2(0.00001));
      vec2 up = between(q.y, e.y, SILL, EAVES);
      up = vec2(max(up.x, 0.0), min(up.y, far));
      if (up.y > up.x) for (int i = 0; i < 5; i++) {
        float z = ${f1(size.back)} + ${f1(BAY)} * float(i);
        vec2 s = between(q.x, e.x, z + 1.6, z + ${f1(BAY - 1.6)});
        sum += max(0.0, min(s.y, up.y) - max(s.x, up.x));
      }
    }
    vec3 m = o + d * far * 0.5;
    return vec3(sum * (0.35 + 0.9 * waves(vec2(m.x * 0.03 + time * 0.02, m.y * 0.03 + m.z * 0.02))));
  }`,
  /** Leaves and flowers breathe, each as far as it is from its root; a firefly goes its own way. */
  bend: `
  uniform float haze, level;
  void bend(inout vec3 p, inout vec3 n, vec2 glow) {
    if (glow.y < 6.5) return;
    if (glow.y < 7.5 || glow.y > 8.5) {
      float far = (floor(vUv2.y) + fract(vUv2.y) * floor(vUv2.x)) / ${f1(LEVELS)};
      float ph = p.x * 0.031 + p.z * 0.023;
      p += vec3(sin(time * 0.9 + ph), 0.4 * sin(time * 1.3 + ph * 1.7), cos(time * 0.7 + ph * 1.3)) * (glow.y > 8.5 ? ${f1(SWAY)} : glow.x) * far;
      return;
    }
    float s = glow.x;
    float storm = ${STORM};
    p += vec3(sin(time * 0.23 + s * 5.1) + 0.5 * sin(time * 0.61 + s * 3.3), 0.6 * sin(time * 0.31 + s * 7.7) + 0.3 * sin(time * 0.83 + s), cos(time * 0.19 + s * 2.9) + 0.5 * cos(time * 0.53 + s * 4.1)) * (12.0 + 5.0 * storm);
    if (fract(glow.y) > 0.1) p.y -= 430.0 * (1.0 - storm) * (1.0 - storm); // the others wait in the ground
  }`,
};

const extra = {
  /** Old brick in rows. Damp and moss rise from its foot: lay it \`fixed\`. */
  brick: {
    tile: 90, tones: ['#4a2519', '#9a563a', '#8f8878', '#3f6426'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec3 c = blocks(p, vec2(22.5, 7.5), vec2(4.0, 12.0), 0.06, 0.5);
      float fine = rough5(p / 2.5, vec2(36.0));
      float stain = rough5(p / 22.5, vec2(4.0));
      float up = smoothstep(0.2, 1.0, c.x - 0.4 * fine);
      float foot = exp(-p.y / 15.0);
      s.col = mix(tones[0], tones[1], clamp(0.15 + 0.7 * c.z + 0.5 * (fine - 0.5), 0.0, 1.0));
      if (c.y > 0.84) s.col = mix(s.col, vec3(0.13, 0.10, 0.12), 0.7);
      s.col = mix(tones[2] * (0.5 + 0.5 * fine), s.col, 0.12 + 0.88 * up);
      s.col = mix(s.col, vec3(0.62, 0.60, 0.54), 0.3 * smoothstep(0.55, 0.8, stain) * (1.0 - foot));
      float moss = smoothstep(0.44, 0.64, 0.55 * rough5(p / 11.25 + 3.0, vec2(8.0)) + 0.6 * foot + 0.22 * (1.0 - up));
      s.col = mix(s.col, tones[3] * (0.5 + 0.9 * fine), moss * 0.88);
      s.high = 0.9 * up + 0.3 * fine * up + 0.5 * moss * fine;
      s.rough = 0.92;
      s.metal = 0.0;
    }`,
  },
  /** Iron that was painted white, a long time ago. */
  paint: {
    tile: 40, tones: ['#b4bbb2', '#eef0e6', '#6e3a1c', '#5a7048'],
    glsl: `void make(vec2 p, out Stuff s) {
      float brush = rough5(vec2(p.x / 5.0, p.y / 0.625), vec2(8.0, 64.0));
      float rust = smoothstep(0.56, 0.72, rough5(p / 5.0 + 3.0, vec2(8.0)));
      float runs = smoothstep(0.55, 0.85, rough5(vec2(p.x / 1.25, p.y / 20.0), vec2(32.0, 2.0)));
      float green = smoothstep(0.45, 0.75, rough5(p / 10.0 + 9.0, vec2(4.0)));
      s.col = mix(tones[0], tones[1], brush);
      s.col = mix(s.col, tones[3], green * 0.4);
      s.col = mix(s.col, tones[2], max(rust, runs * 0.45) * 0.85);
      s.high = 0.03 * brush - 0.07 * rust;
      s.rough = 0.42 + 0.2 * brush + 0.35 * rust;
      s.metal = rust * 0.35;
    }`,
  },
  /** Fired clay, as a pot is turned from it: lime blooms on it, and it is green where it stays wet. */
  clay: {
    tile: 30, tones: ['#8a452a', '#c8714a', '#d8cbb4', '#4f6430'],
    glsl: `void make(vec2 p, out Stuff s) {
      float turn1 = rough5(vec2(p.x / 15.0, p.y / 0.5), vec2(2.0, 60.0));
      float lime = smoothstep(0.50, 0.75, rough5(p / 7.5 + 2.0, vec2(4.0)));
      float damp = smoothstep(0.45, 0.80, rough5(p / 10.0 + 6.0, vec2(3.0)));
      float fine = rough5(p / 1.25, vec2(24.0));
      s.col = mix(tones[0], tones[1], clamp(0.3 + 0.5 * turn1 + 0.5 * (fine - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[2], lime * 0.45);
      s.col = mix(s.col, tones[3], damp * fine * 0.8);
      s.high = 0.05 * turn1 + 0.04 * fine;
      s.rough = 0.86;
      s.metal = 0.0;
    }`,
  },
  /** Moss, and earth that is mostly roots: soft tufts. */
  moss: {
    tile: 30, tones: ['#1c2a10', '#5f7c34', '#3a2a18', '#a8bc62'],
    glsl: `void make(vec2 p, out Stuff s) {
      float tuft1 = rough5(p / 3.0, vec2(10.0));
      float hair = rough5(vec2(p.x / 0.5, p.y / 0.5) + tuft1 * 3.0, vec2(60.0));
      float dry = smoothstep(0.50, 0.72, rough5(p / 7.5 + 4.0, vec2(4.0)));
      s.col = mix(tones[0], tones[1], clamp(1.5 * tuft1 - 0.3 + 0.8 * (hair - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[2], dry * 0.8);
      s.col = mix(s.col, tones[3], 0.5 * smoothstep(0.56, 0.76, hair) * tuft1);
      s.high = 1.3 * tuft1 + 0.35 * hair;
      s.rough = 1.0;
      s.metal = 0.0;
    }`,
  },
  /** A leaf: its rib down the middle (x = 8 of 16), veins that run out and forward from it. Foliage lays it on every blade. */
  leaf: {
    tile: 16, tones: ['#1d5229', '#4ea65a', '#6a5a2a', '#9ccf80'],
    glsl: `void make(vec2 p, out Stuff s) {
      float x = abs(p.x - 8.0) / 8.0;
      float rib = smoothstep(0.10, 0.03, x);
      float v = abs(fract(p.y / 1.6 - x * 2.2) - 0.5) * 2.0;
      float vein = smoothstep(0.24, 0.06, v) * smoothstep(0.02, 0.14, x);
      float blotch = rough5(p / 4.0 + 11.0, vec2(4.0));
      float fine = rough5(p / 0.8, vec2(20.0));
      s.col = mix(tones[0], tones[1], clamp(0.2 + 0.8 * blotch + 0.3 * (fine - 0.5) - 0.2 * x, 0.0, 1.0));
      s.col = mix(s.col, tones[3], max(rib, vein * 0.55) * 0.75);
      s.col = mix(s.col, tones[2], 0.6 * smoothstep(0.70, 0.80, rough5(p / 2.0 + 40.0, vec2(8.0)) + 0.12 * x));
      s.high = 0.10 * v * (1.0 - rib) - 0.12 * rib + 0.02 * fine;
      s.rough = 0.36 + 0.25 * blotch;
      s.metal = 0.0;
    }`,
  },
};

// ---- what grows -----------------------------------------------------------------

// where a blade has corners along its length, and how wide it is there
const LANCE = [[0, 0.1], [0.18, 0.72], [0.42, 1], [0.68, 0.8], [0.88, 0.42], [1, 0]];
const LEAFLET = [[0, 0], [0.3, 1], [1, 0]]; // 0: a point, which saves half of the triangles
const PADDLE = [[0, 0.07], [0.27, 0.08], [0.35, 0.62], [0.5, 0.95], [0.67, 1], [0.83, 0.86], [0.95, 0.5], [1, 0]];
const HEART = [[0, 0.72], [0.2, 1], [0.55, 0.7], [1, 0]];
const STRAP = [[0, 0.6], [0.4, 1], [1, 0]];
const PETAL = [[0, 0.22], [0.4, 0.74], [0.75, 1], [1, 0.16]];

/**
 * Leaves, as one shape a plant. A blade is two strips of triangles with a crease along its rib, seen from both sides; its
 * place on the surface 'leaf' is 0..1 across and along, and the whole numbers in front of that say how far it sways: see bend.
 */
class Foliage {
  constructor() {
    Object.assign(this, { pos: [], uv: [], idx: [], _p: new THREE.Vector3(), _m: new THREE.Matrix4() });
  }
  put(m, x, y, z, u, v) {
    const p = this._p.set(x, y, z).applyMatrix4(m);
    this.pos.push(p.x, p.y, p.z);
    this.uv.push(u, v);
  }
  /**
   * A blade with its foot at the origin of m. It grows towards +z, `rise` radians above level, and bends down by `droop` on
   * its way. fold: how far its halves are tilted up from the rib. k0, k1: how far its foot and its tip sway, 0..1.
   */
  blade(m, { len, wide, rise = 0.6, droop = 1, fold = 0.3, rows = LANCE, k0 = 0, k1 = 1 }) {
    const K = Math.round(k0 * LEVELS);
    const G = Math.max(0, Math.round((k1 - k0) * LEVELS));
    const [cf, sf] = [Math.cos(fold), Math.sin(fold)];
    const first = this.pos.length / 3;
    let [y, z, last] = [0, 0, 0];
    rows.forEach(([t, part], i) => {
      const mid = rise - droop * ((t + last) / 2) ** 1.3;
      y += (t - last) * len * Math.sin(mid);
      z += (t - last) * len * Math.cos(mid);
      last = t;
      const a = rise - droop * t ** 1.3;
      const w = (part * wide) / 2;
      const [ey, ez] = [y + w * sf * Math.cos(a), z - w * sf * Math.sin(a)]; // its edges are a little higher than its rib
      const v = K + 0.02 + 0.96 * t;
      for (let side = 0; side < 2; side++) { // from above, from below
        this.put(m, -w * cf, ey, ez, G + 0.04, v);
        this.put(m, 0, y, z, G + 0.5, v);
        this.put(m, 0, y, z, G + 0.5, v);
        this.put(m, w * cf, ey, ez, G + 0.96, v);
      }
      if (!i) return;
      const [a0, a1] = [first + (i - 1) * 8, first + i * 8];
      for (const h of [0, 2]) {
        if (rows[i - 1][1]) this.idx.push(a0 + h, a1 + h + 1, a0 + h + 1, a0 + 4 + h, a0 + 5 + h, a1 + 5 + h);
        if (part) this.idx.push(a0 + h, a1 + h, a1 + h + 1, a0 + 4 + h, a1 + 5 + h, a1 + 4 + h);
      }
    });
    return this;
  }
  /** A stalk with three sides through points [x, y, z] in m, r0 thick at its foot and r1 at its tip. */
  stem(m, points, r0, r1, k0 = 0, k1 = 1) {
    const K = Math.round(k0 * LEVELS);
    const G = Math.max(0, Math.round((k1 - k0) * LEVELS));
    const first = this.pos.length / 3;
    const n = points.length;
    const [d, u, w] = [v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0)];
    points.forEach((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(n - 1, i + 1)]];
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      u.set(1, 0, 0);
      if (Math.abs(d.x) > 0.9) u.set(0, 0, 1);
      u.addScaledVector(d, -u.dot(d)).normalize();
      w.crossVectors(d, u);
      const t = i / (n - 1);
      const r = r0 + (r1 - r0) * t;
      for (let k = 0; k < 3; k++) {
        const [c, s] = [r * Math.cos(k * 2.0944), r * Math.sin(k * 2.0944)];
        this.put(m, p[0] + u.x * c + w.x * s, p[1] + u.y * c + w.y * s, p[2] + u.z * c + w.z * s, G + 0.46 + 0.04 * k, K + 0.02 + 0.96 * t);
      }
      if (i) for (let k = 0; k < 3; k++) {
        const [a1, b1] = [first + (i - 1) * 3 + k, first + (i - 1) * 3 + ((k + 1) % 3)];
        this.idx.push(a1, b1, b1 + 3, a1, b1 + 3, a1 + 3);
      }
    });
    return this;
  }
  /**
   * A frond: a stalk that arches over as a blade does, with leaflets in pairs along it. leaf, wide: how long and wide they
   * are, long(t): how much of that along the stalk. lean: how far they point towards its tip, hang: how far they droop.
   */
  frond(m, { len, rise = 1, droop = 1.5, pairs = 12, leaf = 6, wide = 2, from = 0.16, lean = 0.45, hang = 0.15, thick = 0.5, k0 = 0, k1 = 1, long = () => 1 }) {
    const N = len > 50 ? 9 : 6;
    const line = [[0, 0, rise]];
    for (let i = 1; i <= N; i++) {
      const mid = rise - droop * ((i - 0.5) / N) ** 1.3;
      line.push([line[i - 1][0] + (len / N) * Math.sin(mid), line[i - 1][1] + (len / N) * Math.cos(mid), rise - droop * (i / N) ** 1.3]);
    }
    this.stem(m, line.map(([y, z]) => [0, y, z]), thick, thick * 0.3, k0, k1);
    const put = (t, s) => {
      const k = Math.min(N - 1e-6, t * N);
      const i = Math.floor(k);
      const [y, z, a] = line[i].map((v, j) => v + (line[i + 1][j] - v) * (k - i));
      const T = v3(0, Math.sin(a), Math.cos(a));
      const up = v3(0, Math.cos(a), -Math.sin(a));
      const D = (s ? v3(s * Math.cos(lean), 0, 0).addScaledVector(T, Math.sin(lean)) : T.clone()).addScaledVector(up, -hang).normalize();
      const U = up.addScaledVector(D, -up.dot(D)).normalize();
      const own = this._m.makeBasis(U.clone().cross(D), U, D).setPosition(0, y, z).premultiply(m);
      const far = k0 + (k1 - k0) * t;
      this.blade(own.clone(), { len: leaf * long(t), wide, rise: 0.08, droop: 0.55, fold: 0.28, rows: LEAFLET, k0: far, k1: Math.min(1, far + 0.07) });
    };
    for (let j = 0; j < pairs; j++) {
      const t = from + ((1 - from) * (j + 0.5)) / pairs;
      put(t, 1);
      put(Math.min(1, t + (0.4 * (1 - from)) / pairs), -1);
    }
    put(1, 0);
    return this;
  }
  /** A flower with its foot at the origin of m, open towards +y. far: how far it sways with what it grows on. */
  flower(m, { wide = 4.5, petals = 6, far = 1 } = {}) {
    for (let j = 0; j < petals; j++) this.blade(m.clone().multiply(at(0, 0, 0, [0, (j * TAU) / petals, 0])), { len: wide * (j % 2 ? 1 : 0.9), wide: wide * 0.66, rise: j % 2 ? 1.0 : 1.2, droop: j % 2 ? 1.5 : 1.35, fold: 0.3, rows: PETAL, k0: far, k1: far });
    return this;
  }
  geometry() {
    return solid(this.pos, null, this.uv, this.idx);
  }
}

/** A fern: fronds all round (or between two directions), the young ones upright in the middle. */
function fern(rnd, { fronds = 13, len = 42, pairs = 12, leaf = 6.4, wide = 2.3, arc = [0, TAU], droop = 1.5 } = {}) {
  const f = new Foliage();
  for (let i = 0; i < fronds; i++) {
    const young = i % 4 === 0;
    const a = arc[0] + ((i + 0.4 * rnd()) / fronds) * (arc[1] - arc[0]);
    f.frond(at(0, 0, 0, [0, a, 0]), {
      len: len * (young ? 0.7 : 0.85 + 0.3 * rnd()), rise: young ? 1.3 : 0.7 + 0.4 * rnd(), droop: young ? droop * 0.7 : droop + 0.5 * rnd(), pairs: young ? pairs - 3 : pairs,
      leaf, wide, hang: 0.12, long: (t) => Math.min(1, 0.45 + 3 * t, 0.12 + 2.6 * (1 - t)),
    });
  }
  return f.geometry();
}
/** The crown of a palm: long fronds whose leaflets hang. */
function palm(rnd, { fronds = 9, len = 92, pairs = 17, leaf = 21, arc = [0, TAU], droop = 1.25 } = {}) {
  const f = new Foliage();
  for (let i = 0; i < fronds; i++) {
    const young = i % 4 === 1;
    const a = arc[0] + ((i + 0.4 * rnd()) / fronds) * (arc[1] - arc[0]);
    f.frond(at(0, 0, 0, [0, a, 0]), {
      len: len * (young ? 0.72 : 0.9 + 0.2 * rnd()), rise: young ? 1.35 : 0.8 + 0.4 * rnd(), droop: young ? 0.7 : droop + 0.4 * rnd(), pairs, leaf, wide: 2.9,
      from: 0.22, lean: 0.55, hang: 0.45, thick: 0.9, long: (t) => Math.sin(Math.PI * (0.12 + 0.8 * t)) ** 0.6,
    });
  }
  return f.geometry();
}
/** Big paddles on long stalks, the young ones upright in the middle. */
function paddles(rnd, n = 7, len = 100) {
  const f = new Foliage();
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    f.blade(at(0, 0, 0, [0, i * 2.4 + 0.3 * rnd(), 0]), { len: len * (1 - 0.32 * k + 0.1 * rnd()), wide: 28 - 7 * k, rise: 1.16 + 0.3 * k, droop: 1.3 - 0.75 * k, fold: 0.24, rows: PADDLE });
  }
  return f.geometry();
}
/** Blades from one spot: a tuft of grass, or with `rows` LANCE a plant in a pot. */
function tuft(rnd, { n = 7, len = 12, wide = 1.5, rows = STRAP, rise = 1.1, droop = 1.1, into = new Foliage(), m = at(0, 0, 0) } = {}) {
  for (let i = 0; i < n; i++) into.blade(m.clone().multiply(at(0, 0, 0, [0, (i / n) * TAU + rnd(), 0])), { len: len * (0.6 + 0.6 * rnd()), wide, rise: rise - 0.5 * rnd(), droop: droop * (0.6 + 0.7 * rnd()), fold: 0.3, rows });
  return into;
}
/** Leaves along a line of points (THREE.Vector3), one every so many of them: the stalk itself is not ours. Returns [leaves, flowers]. */
function climber(rnd, line, { every = 3, len = 10, blooms = 0 } = {}) {
  const [leaves, flowers] = [new Foliage(), new Foliage()];
  const m = new THREE.Matrix4();
  const up = v3(0, 1, 0);
  for (let i = 1; i < line.length - 1; i += every) {
    const T = line[i + 1].clone().sub(line[i - 1]).normalize();
    const D = v3(rnd() - 0.5, rnd() - 0.85, rnd() - 0.5); // out from the stalk, and rather down than up
    D.addScaledVector(T, -D.dot(T)).normalize();
    if (D.y > 0.3) D.y *= -1;
    const U = up.clone().addScaledVector(D, -up.dot(D));
    if (U.lengthSq() < 0.01) U.copy(T);
    U.normalize();
    m.makeBasis(U.clone().cross(D), U, D).setPosition(line[i]);
    leaves.stem(m, [[0, 0, 0], [0, 0.2, 3]], 0.22, 0.16, 0.1, 0.3);
    leaves.blade(m.clone().multiply(at(0, 0.2, 2.8)), { len: len * (0.7 + 0.5 * rnd()), wide: len * 0.82, rise: 0.15, droop: 0.9, fold: 0.16, rows: HEART, k0: 0.3, k1: 1 });
  }
  for (let j = 0; j < blooms; j++) {
    const p = line[Math.floor(((j + 0.5 + 0.4 * (rnd() - 0.5)) / blooms) * (line.length - 2)) + 1];
    const tip = [2 * (rnd() - 0.5), -4 - 3 * rnd(), 2 * (rnd() - 0.5)];
    leaves.stem(m.makeTranslation(p.x, p.y, p.z), [[0, 0, 0], [tip[0] * 0.7, tip[1] * 0.5, tip[2] * 0.7], tip], 0.25, 0.2, 0.1, 1);
    flowers.flower(at(p.x + tip[0], p.y + tip[1], p.z + tip[2], [Math.PI - 0.5 + rnd(), 0, rnd() - 0.5]), { wide: 5 });
  }
  return [leaves.geometry(), flowers.geometry()];
}

export default {
  size,
  floor,
  glsl,
  sun: { to: MOON, k: 2, color: '#cfe8ff', air: 0.2 },
  skins: Object.entries({
    brick: extra.brick, paint: extra.paint, clay: extra.clay, leaf: extra.leaf, moss: extra.moss,
    wood: SURFACES.oak(['#3a3128', '#7d6c58', '#19140f', '#9c8c76']), iron: SURFACES.iron(), soil: SURFACES.lumps(['#3a3026', '#8c7c66', '#1a1410', '#b0a088']), zinc: SURFACES.brass(['#596067', '#a4aeb6', '#262c30', '#d8e2e8']),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffc98a',
  accent: '#ff4fa3',
  above: '#27454f',
  below: '#16291f',
  mist: '#050c0a',
  cord: '#3d4a2c',
  dust: '#ffe36a',
  haze: 0.15,
  sky: 3.6,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const rnd = dice(1891);
    const [iron, white, wood, clay, zinc] = ['iron', 'paint', 'wood', 'clay', 'zinc'].map((skin) => ({ skin }));
    const soil = { skin: 'soil', color: '#5a4632' };
    const moss = { skin: 'moss' };
    const brassy = { skin: 'zinc', color: '#d6a550' };
    const leaf = (color = '#ffffff', more) => ({ skin: 'leaf', color, raw: true, glow: [SWAY, 7], ...more });
    const petal = (color = look.accent, k = 0.9) => ({ skin: 'paint', color, raw: true, glow: [k, 9] });
    const [FERN, PALM, DARK, PALE, SERE] = ['#e4f2b4', '#c4e2c0', '#9cc0a0', '#f0ffc8', '#d8b466'];
    const [mid, deep] = [(size.front + size.back) / 2, size.front - size.back];
    const roof = []; // what spans the room overhead: out of the way of a camera that looks in from above

    // ---- the house: glass all round and overhead, on a low wall of brick
    const glass = (kind) => ({ skin: 'zinc', color: '#07100d', rough: 0.4, relief: 0, glow: [1, kind], bare: true });
    around(size, (w, h) => wall(w, h, 70), (g, m, side) => S.add(g, glass(side === 'left' || side === 'right' ? 2 : 3), m));
    {
      const [nx, nz] = [28, 7];
      const [pos, nor, uv, idx] = [[], [], [], []];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const [c, s] = [Math.cos((i / nx) * Math.PI), Math.sin((i / nx) * Math.PI)];
        const l = Math.hypot(c / A, s / B);
        pos.push(-A * c, EAVES + B * s, size.back + (j / nz) * deep);
        nor.push(c / A / l, -s / B / l, 0);
        uv.push((i / nx) * 49, (j / nz) * 38);
        if (i && j) { const v = j * (nx + 1) + i; idx.push(v - nx - 2, v - nx - 1, v, v - nx - 2, v, v - 1); }
      }
      S.add(solid(pos, nor, uv, idx), glass(4));
    }
    const inner = { ...size, x: size.x - 7, back: size.back + 7, front: size.front - 7 };
    const coping = { skin: 'clay', color: '#a39c8e' };
    around(inner, (w) => wall(w, 43, 14), (g, m) => S.add(g, { skin: 'brick', color: look.walls || '#ffffff', fixed: true }, m));
    around(inner, (w) => box(w + 4, 5, 15, 1.3), (g, m) => S.add(g, coping, m.clone().multiply(at(0, 43.5, -2.5))));

    // ribs of iron: a post on the wall at either side and half an ellipse between them
    const rib = (z, thick, far) => {
      const line = (a, b) => Array.from({ length: 33 }, (_, i) => [-a * Math.cos((i / 32) * Math.PI), EAVES + b * Math.sin((i / 32) * Math.PI)]);
      const pts = [[-A + 0.6, SILL], ...line(A - 0.6, B - 0.6), [A - 0.6, SILL], [A - 0.6 - far, SILL], ...line(A - 0.6 - far, B - 0.6 - far).reverse(), [-A + 0.6 + far, SILL]];
      return [plate(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), thick, { round: 0.5, steps: 1 }).rotateX(Math.PI / 2), { ...white, upright: true }, at(0, 0, z - thick / 2)];
    };
    for (let z = size.back + BAY; z < size.front - 1; z += BAY) roof.push(rib(z, 3.2, 5));
    for (const a of [35, 62, 90, 118, 145]) { // and what ties them together along the house
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      roof.push([box(4.4, 2.6, deep, 0.5, 1), white, at(-(A - 6) * c, EAVES + (B - 6) * s, mid, [0, 0, Math.atan2(B * c, A * s)])]);
    }
    for (const s of [-1, 1]) S.add(box(6, 6, deep, 1, 1), white, at(s * (A - 4.5), EAVES, mid));
    for (const [z, s] of [[size.back, 1], [size.front, -1]]) { // the end walls: posts below, a half wheel above
      S.lay([rib(0, 4.4, 7)], at(0, 0, z + s * 3));
      S.add(box(2 * A - 12, 4.4, 4.4, 0.8, 1), white, at(0, EAVES, z + s * 3));
      for (let x = -A + BAY; x < A - 1; x += BAY) S.add(box(3.4, EAVES - SILL, 3.6, 0.6, 1), { ...white, upright: true }, at(x, (EAVES + SILL) / 2, z + s * 2.6));
      S.add(disc(13, 3.4, 0.8).rotateX(Math.PI / 2), white, at(0, EAVES, z + s * (s > 0 ? 1.5 : 4.9)));
      for (const a of [30, 60, 90, 120, 150]) {
        const [c, q] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
        const len = 1 / Math.hypot(c / (A - 6), q / (B - 6)) - 11;
        S.add(box(2.4, len, 2.8, 0.5, 1).translate(0, len / 2 + 11, 0), { ...white, upright: true }, at(0, EAVES, z + s * 2.4, [0, 0, ((a - 90) * Math.PI) / 180]));
      }
    }
    // a door in the wall behind the player
    S.lay([...[-1, 1].map((s) => [box(4.4, 142, 5, 0.8, 1), { ...white, upright: true }, at(s * 27, 69, 0)]), [box(58, 4.4, 5, 0.8, 1), white, at(0, 140, 0)], [box(50, 4, 3, 0.6, 1), white, at(0, 70, 0)], [box(50, 38, 2, 0.6, 1), white, at(0, 24, 0)], [ball(2.2, 14), brassy, at(21, 72, -3.4)]], at(0, F, size.front - 6));

    // ---- light: a lantern on the left, the moon from behind on the right, and what blooms
    const flame = { skin: 'zinc', color: look.light, relief: 0, glow: [3.2, 5] };
    const lamp1 = hang({ at: [-76, 191, 10], cord: 58, high: 36, r: 11, pieces: lantern(iron, flame) });
    lamp({ on: lamp1, low: 24, k: 1.15, size: 7, flicker: 0.05 });
    lamp({ at: [74, F + 14, 24], k: 0.5, size: 50, color: '#9fc4e8', own: true, to: [1, 0, 0], cone: -0.99 }); // the moon again, from the floor
    lamp({ at: [112, 26, 2], k: 0.06, size: 16, color: look.accent }); // the flowers on the bench
    lamp({ at: [-46, 70, -104], k: 0.55, size: 44, color: '#9fc4e8', to: [0, -1, 0], cone: -0.99 }); // and the sky, on what stands at the back
    onMachine({ color: look.light, k: 0.95, flicker: 0.04 }, { color: '#cfe8ff', k: 1.35 });

    // ---- pots
    /** A clay pot, r wide at its rim. full: with earth in it. */
    const pot = (r, full = true, h = r * 1.75, paint = clay, o = r < 7 ? { seg: 18, steps: 1 } : { seg: 28, steps: 2 }) => [
      [turned(full
        ? [[0, 0], [r * 0.64, 0, 0.3], [r * 0.92, h * 0.78, 0.15], [r, h * 0.78, 0.25], [r, h, 0.3], [r * 0.84, h, 0.2], [r * 0.84, h * 0.88, 0], [0, h * 0.88]]
        : [[0, 0], [r * 0.64, 0, 0.3], [r * 0.92, h * 0.78, 0.15], [r, h * 0.78, 0.25], [r, h, 0.3], [r * 0.84, h, 0.2], [r * 0.58, h * 0.1, 0.3], [0, h * 0.1]], o), paint],
      ...(full ? [[disc(r * 0.84, 0.6, 0.2, r * 0.84, { seg: 16 }), soil, at(0, h * 0.86, 0)]] : []),
    ];
    /** A square tub of boards, as orange trees stand in. */
    const tub = (w, h) => [
      [box(w - 2, h - 4, w - 2, 0.6, 1), { ...white, color: '#c8d4c4' }, at(0, h / 2 + 2, 0)],
      ...[-1, 1].flatMap((s) => [-1, 1].flatMap((e) => [[box(4.4, h + 2, 4.4, 0.8, 1), { ...white, upright: true }, at((s * w) / 2, h / 2 + 1, (e * w) / 2)], [ball(3.2, 14), white, at((s * w) / 2, h + 4.4, (e * w) / 2)]])),
      ...[5, h - 2].flatMap((y) => [[box(w, 3.4, w + 1.2, 0.6, 1), white, at(0, y, 0)], [box(w + 1.2, 3.4, w, 0.6, 1), white, at(0, y, 0)]]),
      [box(w - 3, 1, w - 3, 0.3, 1), soil, at(0, h - 1, 0)],
    ];

    // ---- what stands on the floor
    // a palm in the corner at the back on the left, and a younger one on the right
    const trunk = (h, r, lean = 0) => limb([[0, 0, 0, r * 1.5], [lean * 0.2, h * 0.25, 0, r * 1.1], [lean * 0.55, h * 0.6, 0, r], [lean, h, 0, r * 0.9], [lean, h + 4, 0, r * 0.4]], { seg: 10, per: 2 });
    S.lay([...tub(40, 34), [trunk(84, 5.4, 9), { ...wood, color: '#b09a7a' }, at(0, 32, 0)], [palm(dice(7), { arc: [-0.3, 3.6] }), leaf(PALM), at(9, 118, 0)], [palm(dice(9), { fronds: 3, len: 70, droop: 2.1, arc: [0.5, 3] }), leaf(SERE), at(9, 112, 0)]], at(-118, F, -112, [0, 0.55, 0]));
    S.lay([...tub(34, 30), [trunk(50, 4.4, -5), { ...wood, color: '#b09a7a' }, at(0, 28, 0)], [palm(dice(12), { fronds: 8, len: 70, pairs: 14, leaf: 17, arc: [1.9, 5.8] }), leaf(PALM), at(-5, 80, 0)]], at(126, F, -116, [0, 0.3, 0]));
    // paddles beside the machine on the right, a big fern on the left
    S.lay([...tub(32, 28), [paddles(dice(5)), leaf(PALE), at(0, 27, 0)]], at(96, F, -52, [0, 0.4, 0]));
    S.lay([...pot(17, true, 26), [turned([[0, 0], [21, 0, 0.5], [21, 2.4, 0.8], [0, 2.4]], { seg: 28 }), clay, at(0, -0.4, 0)], [fern(dice(3), { fronds: 15, len: 46, pairs: 13 }), leaf(FERN), at(0, 23, 0)]], at(-88, F + 0.4, -14));
    // behind the player: a palm, a fern, crates
    S.lay([...tub(36, 32), [trunk(66, 5, 6), { ...wood, color: '#b09a7a' }, at(0, 30, 0)], [palm(dice(21), { fronds: 8, len: 80, arc: [2.4, 6.4] }), leaf(PALM), at(6, 98, 0)]], at(122, F, 180, [0, 0.2, 0]));
    S.lay([...pot(15, true, 24), [fern(dice(23), { fronds: 12, len: 40 }), leaf(DARK), at(0, 21, 0)]], at(-70, F, 196));
    S.lay([...crate(40, 26, 30, wood), ...crate(34, 22, 26, wood).map(([g, l, m]) => [g, l, at(3, 26, 1, [0, 0.3, 0]).multiply(m)])], at(-126, F, 168, [0, 0.2, 0]));
    // weeds wherever there is a joint to root in
    {
      const weeds = new Foliage();
      for (const [x, z, n, len] of [[52, -30, 6, 9], [70, 84, 8, 13], [GUTTER.x - 10, 20, 7, 11], [GUTTER.x + 9, 70, 6, 9], [-56, 40, 7, 10], [-100, 34, 8, 14], [-62, -52, 6, 9], [108, 8, 7, 12], [-148, 80, 9, 15], [148, 96, 9, 15], [-40, -138, 8, 14], [40, -140, 8, 13], [-146, -78, 8, 13], [30, 196, 8, 14], [-20, 120, 6, 8], [140, -60, 7, 12], [64, 130, 7, 11], [-112, 112, 7, 12]]) {
        tuft(rnd, { n, len, wide: 1.3, into: weeds, m: at(x, F, z) });
        if (n > 7) tuft(rnd, { n: 4, len: len * 0.7, wide: 3.2, rows: LANCE, rise: 0.9, into: weeds, m: at(x + 3, F, z - 2) });
      }
      S.add(weeds.geometry(), leaf('#d8f0a0'));
    }

    // ---- benches of slats along both long walls, and what is on them
    const bench = (len, far = 38, h = 76) => [
      ...[-1, 1].flatMap((s) => [-1, 1].map((e) => [box(5, h - 3, 5, 0.6, 1), { ...wood, upright: true }, at(s * (len / 2 - 4), (h - 3) / 2, e * (far / 2 - 3.5))])),
      ...[-1, 1].map((e) => [box(len - 4, 6, 2.4, 0.5, 1), wood, at(0, h - 6.2, e * (far / 2 - 3.5))]),
      ...[-1, 1].map((s) => [box(2.4, 6, far - 10, 0.5, 1), wood, at(s * (len / 2 - 4), h - 6.2, 0)]),
      ...Array.from({ length: 6 }, (_, i) => [box(len, 2.6, far / 6 - 1.2, 0.5, 1), wood, at(0, h - 1.9, (i - 2.5) * (far / 6))]),
      ...Array.from({ length: 4 }, (_, i) => [box(len - 8, 2.2, far / 5 - 1.4, 0.5, 1), wood, at(0, 21, (i - 1.5) * (far / 5))]),
      ...[-1, 1].map((s) => [box(2.4, 4, far - 10, 0.5, 1), wood, at(s * (len / 2 - 4), 18.4, 0)]),
    ];
    const TOP = 75.4;
    const left = at(-136, F, -4, [0, Math.PI / 2, 0]); // its own x runs towards the back of the house, z into the room
    const right = at(136, F, 16, [0, -Math.PI / 2, 0]); // and here x runs towards the player
    S.lay(bench(128), left);
    S.lay(bench(128), right);
    const put = (m, x, z, y = TOP) => v3(x, y, z).applyMatrix4(m).toArray();

    // on the left: seedlings in rows of pots, a tray of them, empty pots, a trowel
    {
      const young = new Foliage();
      const row = [];
      for (let i = 0; i < 8; i++) {
        const [x, z, r] = [-52 + i * 9.6 + rnd(), -9 + 2 * rnd(), 3.6 + 0.8 * rnd()];
        row.push(...pot(r, i !== 5).map(([g, l, m]) => [g, l, at(x, TOP, z).multiply(m || at(0, 0, 0))]));
        if (i !== 5 && i !== 2) tuft(rnd, { n: 2 + (i % 3), len: 4 + 3 * rnd(), wide: 2.2, rows: LANCE, rise: 1.2, droop: 0.8, into: young, m: at(x, TOP + r * 1.5, z) });
      }
      // the tray
      row.push([box(34, 5, 22, 0.5, 1), wood, at(40, TOP + 2.5, -4)], [box(32, 1, 20, 0.3, 1), soil, at(40, TOP + 4.8, -4)]);
      for (let i = 0; i < 24; i++) if (rnd() > 0.2) tuft(rnd, { n: 2, len: 2.6 + 1.4 * rnd(), wide: 1.5, rows: LEAFLET, rise: 1, droop: 0.7, into: young, m: at(27 + (i % 6) * 5.2, TOP + 5.2, -11 + Math.floor(i / 6) * 4.8) });
      // under it: pots turned over, one in the other
      for (const [x, r] of [[-40, 8], [-18, 6.5], [30, 9]]) for (let k = 0; k < 3; k++) row.push([pot(r - k * 0.3, false, undefined, clay, { seg: 20, steps: 1 })[0][0].rotateX(Math.PI), clay, at(x, 22.2 + r * 1.75 + k * r * 0.4, 2)]);
      S.lay([...row, [young.geometry(), leaf(PALE)]], left);
      for (const [x, z, r] of [[-44, 9, 4.6], [-32, 11, 3.8], [6, 10, 4.2]]) loose({ at: put(left, x, z), pieces: pot(r, false), r, high: r * 0.875 });
      loose({ at: put(left, -16, 8), turn: [0, 0.4, 0], r: 6, high: 6.4, pieces: [0, 1, 2, 3].map((k) => [pot(5 - k * 0.25, false)[0][0], clay, at(0, k * 2.2, 0)]) });
      loose({ at: put(left, 14, 9), turn: [0, 2.2, 0], r: 8, high: 1, pieces: [ // the trowel
        [turned([[0, 0], [1.1, 0.2, 0.5], [1.4, 4, 2], [1.1, 9, 1], [0.7, 9.6, 0.3], [0, 9.6]], { seg: 14 }).rotateZ(Math.PI / 2), { ...wood, color: '#c8a070' }, at(-2, 1.4, 0)],
        [rod([v3(-2, 1.4, 0), v3(1.5, 1.4, 0), v3(3, 0.6, 0)], 0.45, { seg: 6, bend: 1 }), iron],
        [plate(outline([[0, -1.4], [5, -3.1], [11, -2.2], [13.6, 0], [11, 2.2], [5, 3.1], [0, 1.4]], 1.2), 0.3, { round: 0.1, steps: 1 }), { ...iron, color: '#c8d0d8', rough: 0.7 }, at(2.6, 0.1, 0)],
      ] });
    }
    // on the right: what flowers at night, a watering can, a fern in its pot
    {
      const [green, blooms] = [new Foliage(), new Foliage()];
      const row = [];
      for (const [x, z, n] of [[-44, -7, 2], [-20, -4, 3], [2, -9, 2]]) {
        row.push(...pot(6.2, true).map(([g, l, m]) => [g, l, at(x, TOP, z).multiply(m || at(0, 0, 0))]));
        const m = at(x, TOP + 9.4, z);
        tuft(rnd, { n: 8, len: 15, wide: 3.4, rows: LANCE, rise: 1.0, droop: 1.2, into: green, m });
        for (let i = 0; i < n; i++) {
          const a = i * 2.3 + x;
          const tip = [6 * Math.cos(a), 17 + 5 * rnd(), 6 * Math.sin(a)];
          green.stem(m, [[0, 0, 0], [tip[0] * 0.3, tip[1] * 0.55, tip[2] * 0.3], tip], 0.4, 0.28, 0, 1);
          blooms.flower(m.clone().multiply(at(...tip, [0.5 * Math.sin(a), 0, -0.5 * Math.cos(a)])), { wide: 5.4 });
        }
      }
      for (let i = 0; i < 5; i++) { // small pots along the front, some with something in them
        const [x, z, r] = [-54 + i * 8.6 + rnd(), 11 + rnd(), 3.2 + 0.6 * rnd()];
        row.push(...pot(r, i % 2 === 0).map(([g, l, m]) => [g, l, at(x, TOP, z).multiply(m || at(0, 0, 0))]));
        if (i % 2 === 0) tuft(rnd, { n: 5, len: 5, wide: 1.6, rows: LANCE, into: green, m: at(x, TOP + r * 1.5, z) });
      }
      row.push([box(30, 24, 26, 1, 1), { ...zinc, color: '#aeb8b8', rough: 1.5 }, at(-30, 34.4, 0)], ...crate(30, 20, 26, wood).map(([g, l, m]) => [g, l, at(22, 22.2, 0).multiply(m)]));
      S.lay([...row, [green.geometry(), leaf(DARK)], [blooms.geometry(), petal()]], right);
      // the hand fork, left where it was last used
      S.lay([
        [turned([[0, 0], [1.1, 0.2, 0.5], [1.4, 4, 2], [1.1, 9, 1], [0, 9.6]], { seg: 14 }).rotateZ(Math.PI / 2), { ...wood, color: '#c8a070' }, at(-2, 1.4, 0)],
        [rod([v3(-2, 1.4, 0), v3(2, 1.4, 0)], 0.45, { seg: 6 }), iron], [box(1, 0.8, 5, 0.3, 1), iron, at(2.4, 1.2, 0)],
        ...[-2, 0, 2].map((z) => [rod([v3(2.6, 1.2, z), v3(7, 0.9, z), v3(10, 0.4, z)], 0.38, { seg: 5, bend: 4 }), iron]),
      ], right.clone().multiply(at(18, TOP, 9, [0, 0.5, 0])));
      loose({ at: put(right, 40, 0), turn: [0, 0.6, 0], r: 13, high: 8, pieces: [ // the watering can
        [turned([[0, 0], [8.4, 0, 0.6], [8.4, 15, 0.5], [7.7, 16, 0.4], [7.3, 15.4, 0.2], [7.3, 1, 0.3], [0, 1]], { seg: 28, steps: 2 }), zinc],
        [rod([v3(7, 3, 0), v3(19, 14.4, 0), v3(23, 17.6, 0)], 1.4, { seg: 8, bend: 6 }), zinc],
        [turned([[0, 0], [1.5, 0, 0.2], [3.5, 2.6, 0.3], [3.5, 3.2, 0.2], [0, 3.5]], { seg: 16 }), zinc, along([22.6, 17.3, 0], [25.4, 19.6, 0])],
        [rod([v3(-7.6, 13, 0), v3(-15, 12, 0), v3(-15, 4.4, 0), v3(-7.8, 3.4, 0)], 0.8, { seg: 6, bend: 3 }), zinc],
        [rod([v3(-5, 15.6, 0), v3(-3, 21, 0), v3(4, 21, 0), v3(6, 15.6, 0)], 0.8, { seg: 6, bend: 3 }), zinc],
      ] });
      loose({ at: put(right, -58, -4), r: 10, high: 9, pieces: [...pot(6, true), [fern(dice(31), { fronds: 9, len: 19, pairs: 8, leaf: 3.4, wide: 1.5 }), leaf(FERN), at(0, 9.4, 0)]] });
    }

    // ---- on the floor, beside the machine: pots, a bucket, the hose
    loose({ at: [100, F, 62], r: 9, high: 7.6, pieces: [...pot(8.7, true), [tuft(dice(41), { n: 9, len: 16, wide: 3.6, rows: LANCE, rise: 1 }).geometry(), leaf(PALE), at(0, 13.4, 0)]] });
    loose({ at: [84, F, 84], r: 6, high: 5.2, pieces: pot(6, false) });
    loose({ at: [114, F, 44], turn: [0, 0, 1.45], r: 7, high: 6.8, pieces: pot(7, false).map(([g, l]) => [g, l, at(0, 6.8, 0, [0, 0, 0])]).map(([g, l, m]) => [g.translate(0, -6.1, 0), l, m]) }); // one that has fallen over
    loose({ at: [-104, F, 58], turn: [0, 0.8, 0], r: 11, high: 9.6, pieces: [
      [turned([[0, 0], [7, 0, 0.5], [9.6, 18, 0.3], [10.2, 18, 0.3], [10.2, 19.2, 0.3], [9.2, 19.2, 0.2], [6.8, 1, 0.3], [0, 1]], { seg: 28, steps: 2 }), zinc],
      [rod(Array.from({ length: 9 }, (_, i) => v3(10 * Math.cos((i / 8) * Math.PI), 18.2 - 2.4 * Math.sin((i / 8) * Math.PI), 9 * Math.sin((i / 8) * Math.PI))), 0.4, { seg: 5, bend: 0 }), iron],
    ] });
    S.lay([ // the hose, rolled up where it was dropped
      [rod(Array.from({ length: 64 }, (_, i) => v3((17.5 - 0.1 * i) * Math.cos(i * 0.31), 1.4 + i * 0.05, (17.5 - 0.1 * i) * Math.sin(i * 0.31))), 1.35, { seg: 7, smooth: true, per: 0.45 }), { ...white, color: '#3c7a48', rough: 1.2 }],
      [rod([v3(17.5, 1.4, 0), v3(19, 1.4, -14), v3(30, 1.4, -24)], 1.35, { seg: 7, bend: 9 }), { ...white, color: '#3c7a48', rough: 1.2 }],
      [turned([[0, 0], [1.7, 0, 0.3], [1.7, 3, 0.3], [1, 4, 0.3], [0.8, 8, 0.3], [0, 8]], { seg: 14 }), brassy, along([30, 1.4, -24], [36, 1.4, -29.5])],
    ], at(-76, F, 74, [0, 0.4, 0]));
    // a spade and a rake against the wall
    S.lay([
      [rod([v3(0, 24, 0), v3(0, 112, 0)], 1.5, { seg: 8 }), { ...wood, color: '#c8a070', upright: true }],
      [plate(outline([[-8, 0], [8, 0], [8.6, 20], [0, 24], [-8.6, 20]], 2), 0.5, { round: 0.2, steps: 1 }).rotateX(-Math.PI / 2), { ...iron, rough: 0.8 }, at(0, 0, 0.25)],
      [rod([v3(-4.4, 112, 0), v3(-4.4, 120, 0), v3(4.4, 120, 0), v3(4.4, 112, 0), v3(-4.4, 112, 0)], 1, { seg: 6, bend: 2 }), { ...wood, color: '#c8a070' }],
    ], at(-148, F, 84, [0.1, 1.2, 0.09]));
    S.lay([
      [rod([v3(0, 2, 0), v3(0, 126, 0)], 1.3, { seg: 8 }), { ...wood, color: '#c8a070', upright: true }], [box(30, 1.8, 1.8, 0.4, 1), iron, at(0, 1.4, 0)],
      ...Array.from({ length: 9 }, (_, i) => [rod([v3(-13.6 + i * 3.4, 1.4, 0), v3(-13.6 + i * 3.4, 1, 5)], 0.4, { seg: 5 }), iron]),
    ], at(-147, F, 100, [0.13, 1.45, 0.1]));

    // ---- the stove, cold for a hundred years, and its pipe out through the end wall
    S.lay([
      [turned([[0, 8], [11, 8, 1], [13, 12, 2], [15.6, 26, 6], [14, 40, 4], [11, 46, 2], [12.6, 48, 0.6], [12.6, 50, 0.6], [6, 53, 2], [5.4, 56, 0.5], [0, 56]], { seg: 32, steps: 2, flutes: { n: 16, deep: 0.5, from: 14, to: 40 } }), iron],
      ...[0, 1, 2].map((i) => { const a = i * 2.094 + 0.5; return [rod([v3(9 * Math.cos(a), 12, 9 * Math.sin(a)), v3(13 * Math.cos(a), 5, 13 * Math.sin(a)), v3(15 * Math.cos(a), 0.8, 15 * Math.sin(a))], 1.3, { seg: 7, bend: 4 }), iron]; }),
      [box(9.6, 8.6, 2.4, 0.8, 1), iron, at(0, 25, 14.6)], [ball(1, 10), brassy, at(3, 25, 16.2)], [turned([[0, 0], [7, 0, 0.4], [7, 1.2, 0.4], [1.2, 2, 0.5], [1, 4, 0.4], [0, 4.2]], { seg: 20 }), iron, at(0, 56, 0)],
      [rod([v3(0, 54, -4), v3(0, 178, -4), v3(0, 190, -30)], 4.6, { seg: 12, bend: 12 }), { ...iron, color: '#b8b0a8', rough: 1.4 }],
      ...[92, 140].map((y) => [turned([[4.6, -1.4], [5.5, -1.4, 0.3], [5.5, 1.4, 0.3], [4.6, 1.4]], { seg: 20 }), iron, at(0, y, -4)]),
      [disc(9.6, 1.4, 0.4).rotateX(Math.PI / 2), zinc, along([0, 187.5, -24], [0, 188, -25.2]).multiply(at(0, 0, 0, [-Math.PI / 2, 0, 0]))],
    ], at(-66, F, -124));

    // ---- the compost, in a bin of slats in the corner. Something lives in it
    S.lay([
      ...[-1, 1].flatMap((s) => [-1, 1].map((e) => [box(4.4, 46, 4.4, 0.6, 1), { ...wood, upright: true }, at(s * 23, 23, e * 17)])),
      ...[0, 1, 3, 4].map((i) => [box(48, 6.4, 1.8, 0.5, 1), wood, at(0, 6 + i * 8.6 + (i === 3 ? 1 : 0), 19.4, [0, 0, i === 3 ? 0.05 : 0])]),
      ...[-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => [box(1.8, 6.4, 34, 0.5, 1), wood, at(s * 25.4, 6 + i * 8.6, 0)])),
      [box(44, 30, 30, 2, 1), { ...soil, color: '#2a2018' }, at(0, 15, 0)],
      [ball(24, 20).scale(1, 0.5, 0.78), { ...soil, color: '#4a3a28' }, at(0, 36, -1)],
      ...[-4.4, 4.4].map((x) => [disc(2.1, 0.4, 0.1).rotateX(Math.PI / 2), { skin: 'soil', color: '#14100a', glow: [1.5, 6], raw: true, relief: 0, bare: true }, at(x, 24.4, 15.2)]),
      [tuft(dice(61), { n: 9, len: 15, wide: 2.8, rows: LANCE, rise: 0.8, m: at(8, 46, 2) }).blade(at(-10, 45, 4, [0, 2, 0]), { len: 26, wide: 9, rise: 0.5, droop: 1.1, rows: PADDLE }).geometry(), leaf(SERE)],
    ], at(72, F, -126, [0, -0.12, 0]));

    // ---- what hangs: baskets of fern with something in flower trailing from them
    const basket = (seed, tint) => {
      const r = dice(seed);
      const [green, blooms] = [new Foliage(), new Foliage()];
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + seed;
        const line = [[11, 1], [16, 0.5], [19.5, -7], [20.5, -17], [19.5, -25 - 6 * r()]].map(([x, y]) => [x * Math.cos(a), y, x * Math.sin(a)]);
        green.stem(at(0, 0, 0), line, 0.4, 0.25, 0.1, 1);
        for (const k of [2, 3]) green.blade(at(...line[k], [0, -a + 1.57 + k, 0]), { len: 6, wide: 4.6, rise: -0.2, droop: 0.6, rows: HEART, k0: 0.5, k1: 0.8 });
        blooms.flower(at(...line[4], [Math.PI - 0.4, a, 0]), { wide: 4.6 });
      }
      return [
        [turned([[0, -12], [5, -11.6, 2], [11, -6, 4], [13, 0, 0.6], [13.6, 0.4, 0.3], [13, 1, 0.3], [11.6, 0.6, 0.3], [0, 0.4]], { seg: 18, steps: 1 }), moss, at(0, -27, 0)],
        [ring(13.5, 0.5, 5, 14), iron, at(0, -26.6, 0)],
        ...[0, 1, 2].map((i) => [rod([v3(0, 0, 0), v3(13 * Math.cos(i * 2.094), -26.4, 13 * Math.sin(i * 2.094))], 0.28, { seg: 5 }), iron]),
        [fern(r, { fronds: 11, len: 33, pairs: 10, leaf: 5.6, wide: 2.1, droop: 1.9 }), leaf(tint), at(0, -26, 0)],
        [green.geometry(), leaf(DARK), at(0, -26, 0)], [blooms.geometry(), petal(), at(0, -26, 0)],
      ];
    };
    [[76, -44, 60, FERN], [-76, -98, 78, DARK], [76, 64, 72, FERN], [-76, 118, 64, FERN], [76, 172, 70, DARK]].forEach(([x, z, cord, tint], i) => hang({ at: [x, 191, z], cord, high: 38, r: 26, pieces: basket(i + 2, tint) }));

    // ---- the vine: up a post on the left, over the roof along a rib, and on along the house; another comes the other way
    {
      const over = (z, from, to, n) => Array.from({ length: n }, (_, i) => { const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180; return v3(-(A - 8) * Math.cos(a), EAVES + (B - 8) * Math.sin(a), z + 2.4 * Math.sin(i * 0.9)); });
      const one = [...Array.from({ length: 12 }, (_, i) => v3(-A + 9 + 2 * Math.sin(i * 1.3), F + 4 + (i * (EAVES - F - 4)) / 12, size.back + BAY + 2.4 * Math.cos(i * 1.3))), ...over(size.back + BAY, 0, 117, 40), ...Array.from({ length: 22 }, (_, i) => v3(72 + 2 * Math.sin(i), 190 - 1.5 * Math.cos(i * 0.7), size.back + BAY + 6 + i * 7))];
      const two = [...Array.from({ length: 12 }, (_, i) => v3(A - 9 - 2 * Math.sin(i * 1.1), F + 4 + (i * (EAVES - F - 4)) / 12, size.back + 5 * BAY + 2.4 * Math.cos(i * 1.1))), ...over(size.back + 5 * BAY, 180, 91, 34), ...Array.from({ length: 16 }, (_, i) => v3(2 * Math.sin(i), 207 - 1.2 * Math.cos(i * 0.8), size.back + 5 * BAY - 6 - i * 7))];
      const end = Array.from({ length: 15 }, (_, i) => v3(-52 + i * 7.6, 150 + 42 * Math.sin((i / 14) * Math.PI) ** 0.8 - 4 * Math.sin(i * 1.1), size.back + 7.4 - 2 * Math.cos(i * 0.8))); // and one across the half wheel, before the moon
      for (const [line, seed, blooms] of [[one, 71, 6], [two, 73, 4], [end, 75, 2]]) {
        const spaced = new THREE.CatmullRomCurve3(line, false, 'centripetal').getSpacedPoints(Math.round(line.length * 2.2));
        const [green, flowers] = climber(dice(seed), spaced, { every: 1, len: 9.5, blooms });
        const pieces = [[rod(line, 0.95, { seg: 5, smooth: true, per: 0.14 }), { ...wood, color: '#8a9a6a' }], [green, leaf(seed === 73 ? FERN : '#ffffff')], [flowers, petal()]];
        if (line === end) S.lay(pieces);
        else roof.push(...pieces);
      }
      S.lay(pot(9, true, 14), at(-A + 18, F, size.back + BAY + 4));
    }
    // strands of it that hang down and swing
    [[58, -98, 34, 81], [-30, 64, 30, 83], [100, 118, 26, 85]].forEach(([x, z, high, seed]) => {
      const y = Math.min(204, EAVES + (B - 10) * Math.sqrt(1 - (x / (A - 10)) ** 2));
      const r = dice(seed);
      const line = Array.from({ length: 2 * Math.round(high / 5) + 1 }, (_, i) => v3(1.2 * Math.sin(i * 1.3), -i * 2.5, 1.2 * Math.cos(i * 0.9)));
      const [green, flowers] = climber(r, line, { every: 1, len: 8, blooms: 1 });
      hang({ at: [x, y, z], cord: 14 + 10 * r(), high, r: 8, pieces: [[rod(line, 0.5, { seg: 4, smooth: true, per: 0.3 }), { ...wood, color: '#8a9a6a' }], [green, leaf()], [flowers, petal()]] });
    });
    move(roof, (w, q, t, dt, room) => {
      w.set(0, 0, 0, room.lofty ? 0 : 1);
      q.set(0, 0, 0, 1);
      if (room.gravity.y < 0 && Math.abs(room.gravity.x) < 200) return;
      // whatever falls upwards comes to lie under the arch: the room itself only knows of a flat ceiling above it
      const under = (p, v, r) => {
        const most = EAVES + (B - 6) * Math.sqrt(Math.max(0, 1 - (p.x / (A - 6)) ** 2)) - r;
        if (p.y <= most) return;
        p.y = most;
        v.multiplyScalar(0.94);
        if (v.y > 0) v.y *= -0.25;
      };
      for (const o of room.loose) under(o.p, o.v, Math.min(o.r, o.high));
      for (const o of room.hanging) { under(o.a, o.va, 3); under(o.b, o.vb, 3); }
    });

    // ---- fireflies: a few are always about, the others come up out of the ground when the house wakes
    for (let i = 0; i < 150; i++) {
      const s = i % 2 ? 1 : -1;
      const p = [s * (62 + 84 * rnd()), F + 16 + 150 * rnd() ** 1.6, size.back + 26 + (deep - 60) * rnd()];
      if (Math.abs(p[0]) > 118 && p[1] > 90) p[1] = F + 20 + 70 * rnd(); // not outside the roof
      S.add(facets(4, [[0, -0.7], [0.6, 0], [0, 0.7]]), { skin: 'soil', color: '#3a2c10', relief: 0, glow: [0.3 + i * 0.37, i < 36 ? 8 : 8.25], bare: true }, at(...p));
    }
  },
  /** On the bar: a seedling in the smallest pot of the house, and a snail that is in no hurry. */
  bar: (view) => {
    const { ball, plate, rod, turned } = fine;
    const clay = view.mat({ color: '#b5613c', roughness: 0.85 });
    const earth = view.mat({ color: '#2a1f16', roughness: 1 });
    const green = view.mat({ color: '#3fae5a', roughness: 0.45 }, {}, 'plastic');
    const shell = view.mat({ color: '#a8743c', roughness: 0.3 }, {}, 'plastic');
    const body = view.mat({ color: '#c9b78e', roughness: 0.4 }, {}, 'plastic');
    const blade = (len, wide) => plate(outline([[0, -0.06], [len * 0.45, -wide / 2], [len, 0], [len * 0.45, wide / 2], [0, 0.06]], wide * 0.3), 0.05, { round: 0.02, steps: 1 });
    return [
      { x: -21, r: 1.3, high: 1.1, turn: [0, 0.5, 0], pieces: [
        [turned([[0, -1.1], [0.62, -1.1, 0.06], [0.9, 0.05, 0.03], [1, 0.05, 0.05], [1, 0.42, 0.06], [0.86, 0.42, 0.04], [0.84, 0.28, 0], [0, 0.28]], { seg: 32 }), clay],
        [turned([[0, 0.2], [0.84, 0.2, 0], [0.8, 0.31, 0.05], [0, 0.34]], { seg: 24 }), earth],
        [rod([v3(0, 0.3, 0), v3(0.05, 0.95, 0)], 0.055, { seg: 8 }), green],
        [blade(0.8, 0.5), green, at(0.04, 0.95, 0, [0, 0, 0.45])], [blade(0.7, 0.46), green, at(0.04, 0.95, 0, [0, Math.PI, 0.5])],
      ] },
      { x: 21, r: 1.5, high: 0.75, turn: [0, -0.4, 0], pieces: [
        [limb([[-1.5, -0.62, 0, 0.1], [-0.6, -0.55, 0, 0.26], [0.6, -0.5, 0, 0.3], [1.25, -0.3, 0, 0.26], [1.5, 0.05, 0, 0.2]], { seg: 14, per: 3 }), body],
        ...[-1, 1].map((s) => [rod([v3(1.45, 0.1, s * 0.1), v3(1.75, 0.52, s * 0.24)], 0.035, { seg: 6 }), body]), ...[-1, 1].map((s) => [ball(0.07, 10), body, at(1.76, 0.55, s * 0.245)]),
        [ball(0.74, 28).scale(1, 1, 0.62), shell, at(-0.15, 0.02, 0)],
        ...[0.5, 0.28].map((r, i) => [turned([[r, -0.07, 0.05], [r + 0.1, 0, 0.05], [r, 0.07, 0.05]], { seg: 28, round: 0.05 }).rotateX(Math.PI / 2), shell, at(-0.15 + 0.1 * (i + 1), 0.02 - 0.08 * (i + 1), 0.46)]),
      ] },
    ];
  },
};
