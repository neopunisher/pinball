// A hall of black polished stone in the evening: tall windows of coloured glass whose light falls through the haze onto a floor
// like dark water, columns, crystals. It is the room for light shows.
import * as THREE from 'three';
import { GROUND } from './shell.js';
import { SURFACES, around, at, box, ceiling, cluster, dice, facets, plate, rod, turned, v3, wall } from './props.js';

const size = { x: 165, back: -150, front: 230, top: 230 };
const F = GROUND;
const WINDOWS = [-104, -52, 0, 52, 104]; // x of their middles
const HALF = 17;
const SILL = -34;
const SPRING = 104; // where the arch begins
const COLUMNS = [-104, -4, 96, 196];
const PLINTHS = [[-88, 24], [88, 24], [-96, -66], [96, -66]];

const floor = {
  tones: ['#08080b', '#14141a', '#c9d2de', '#2b2c36'],
  glsl: `
  float to(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  void make(vec2 p, out Stuff s) {
    // the facets of a cut stone, eight times around, as far as the columns
    vec2 q = vec2(p.x, p.y * 0.86);
    float r = length(q);
    float a = atan(q.y, q.x);
    float sector = 0.7853982;
    float i = floor(a / sector + 0.5);
    float b = abs(a - i * sector);
    vec2 l = r * vec2(cos(b), sin(b));
    const float R = 76.0;
    float half1 = R * 0.41421;
    vec2 corner = vec2(R, half1);
    vec2 tip = vec2(R * 1.36, 0.0);
    vec2 outer = 158.0 * vec2(0.92388, 0.38268);
    float d = to(l, vec2(R, 0.0), corner);
    d = min(d, to(l, corner, tip));
    d = min(d, to(l, tip, outer));
    d = min(d, to(l, corner, outer));
    d = min(d, to(l, tip, vec2(158.0, 0.0)));
    d = min(d, abs(r - 158.0));
    d = min(d, abs(r - 163.0));
    // which facet: each is cut from another stone
    float side = sign(a - i * sector);
    float which = l.x < R ? 1.0 : r > 158.0 ? 2.0 : (l.x - R) * half1 < (R * 0.36) * (half1 - l.y) ? 3.0 : l.y * (outer.x - tip.x) < (l.x - tip.x) * outer.y ? 4.0 + side : 7.0 + side;
    float id = h2(vec2(which, which < 3.5 && which != 3.0 ? 0.0 : mod(i, 8.0)) + 5.0);
    vec2 w = spin(p, id * 6.0) / 38.0 + id * 40.0;
    vec2 per = vec2(400.0);
    w += 0.7 * vec2(rough5(w * 0.8, per), rough5(w * 0.8 + 9.0, per));
    float vein = smoothstep(0.86, 0.99, ridges(w, per) * 1.18) * smoothstep(0.4, 0.7, rough5(w * 0.5 + 30.0, per));
    float cloudy = rough5(w * 2.0, per);
    float silver = smoothstep(0.62, 0.42, d);
    s.col = mix(tones[0], tones[1], clamp(id * 0.9 + cloudy - 0.5, 0.0, 1.0));
    s.col = mix(s.col, tones[3], vein * 0.8);
    s.col = mix(s.col, tones[2], silver);
    s.high = -0.10 * smoothstep(0.9, 0.55, d) + 0.004 * cloudy;
    s.rough = mix(0.10 + 0.07 * cloudy, 0.28, silver);
    s.metal = silver;
  }`,
  paint: { relief: 0.7 },
  mirror: true,
};

const list = (a) => a.map((x) => x.toFixed(1)).join(', ');
const glsl = {
  help: `
  /** The same colour further round the wheel. */
  vec3 onward(vec3 c, float a) { const vec3 k = vec3(0.57735); float s = sin(a); float o = cos(a); return max(vec3(0.0), c * o + cross(k, c) * s + k * dot(k, c) * (1.0 - o)); }
  /** How far inside one of the pointed windows a spot of the back wall is (cm); in \`which\` the number of the window. */
  float window(vec2 q, out float which) {
    const float xs[5] = float[5](${list(WINDOWS)});
    float best = -99.0;
    which = 0.0;
    for (int i = 0; i < 5; i++) {
      float x = abs(q.x - xs[i]);
      float d = min(${HALF.toFixed(1)} - x, q.y - ${SILL.toFixed(1)});
      if (q.y > ${SPRING.toFixed(1)}) d = min(d, ${(2 * HALF).toFixed(1)} - length(vec2(x + ${HALF.toFixed(1)}, q.y - ${SPRING.toFixed(1)})));
      if (d > best) { best = d; which = float(i); }
    }
    return best;
  }
  vec3 tone(float which) { return onward(accent, (which - 2.0) * 0.85); }
  /** Panes of coloured glass in lead. */
  vec3 panes(vec2 q, float wide) {
    float which;
    float d = window(q, which);
    if (d < 0.0) return vec3(0.0);
    float x = q.x - (which - 2.0) * 52.0;
    vec2 g = vec2(x / 8.5, q.y / 13.0);
    g = vec2(g.x + g.y, g.x - g.y);
    vec2 cell = floor(g);
    vec2 f = abs(fract(g) - 0.5);
    float lead = smoothstep(0.5, 0.5 - 0.05 - wide * 0.02, max(f.x, f.y)) * smoothstep(1.2, 2.0, d) * smoothstep(0.5, 1.2, abs(d - 4.5)) * smoothstep(0.7, 1.3, abs(x) + max(0.0, q.y - ${(SPRING + 8).toFixed(1)}) * 3.0) ;
    float k = n1(cell + which * 13.0);
    vec3 c = d < 4.5 ? onward(accent, (which - 2.0) * 0.85 + 0.9) : onward(accent, (which - 2.0) * 0.85 + (k - 0.5) * 0.9);
    return c * (0.35 + 0.9 * n1(cell * 1.7 + which)) * lead;
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) return panes(p.xy, 1.0) * glow.x * (0.75 + 0.5 * waves(p.xy * 0.05 + time * 0.03)) * (0.4 + 0.6 * level);
    // crystal: what one sees through it, broken at its faces, and a little light of its own that wanders about in there
    vec3 n = normalize(vN);
    vec3 d = refract(normalize(p - from), n, 0.6);
    vec3 e = reflect(d, normalize(vec3(n.z, 0.4 - n.y, -n.x)));
    vec3 seen = textureLod(echo, d, 2.0).rgb * 0.8 + textureLod(echo, e, 1.0).rgb * 1.3;
    float rim = 1.0 - facing;
    float own = 0.05 + 0.5 * rim * rim * rim + 0.9 * pow(waves(p.xy * 0.13 + e.xz * 1.5 + vec2(p.z * 0.1, time * 0.07)), 4.0);
    return hue * glow.x * (seen * echoHue * 1.6 + own * (0.35 + 0.65 * level));
  }`,
  ground: `vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }`,
  sun: `
  vec3 sunlight(vec3 p) {
    float t = (p.z - low.z) / sunTo.z;
    return t < 0.0 ? vec3(0.0) : panes(p.xy - sunTo.xy * t, 2.0);
  }
  vec3 shaft(vec3 o, vec3 d, float far) {
    const float xs[5] = float[5](${list(WINDOWS)});
    vec2 lean = sunTo.xy / sunTo.z;
    vec2 q = o.xy - lean * (o.z - low.z);
    vec2 dq = d.xy - lean * d.z;
    vec2 e = 1.0 / (dq + vec2(0.00001));
    vec2 tall = between(q.y, e.y, ${SILL.toFixed(1)}, ${(SPRING + 15).toFixed(1)});
    tall = vec2(max(tall.x, 0.0), min(tall.y, far));
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      vec2 s = between(q.x - xs[i], e.x, ${(-HALF).toFixed(1)}, ${HALF.toFixed(1)});
      s = vec2(max(s.x, tall.x), min(s.y, tall.y));
      float len = s.y - s.x;
      if (len <= 0.0) continue;
      vec3 m = o + d * 0.5 * (s.x + s.y);
      sum += tone(float(i)) * len * exp(-(m.z - low.z) * 0.0045) * (0.5 + wave(vec2(m.x * 0.035 + time * 0.03, m.y * 0.02 + m.z * 0.03)));
    }
    return sum;
  }`,
};

/** A window's opening, a little wider than its glass. */
function arch(x, more) {
  const [w, r] = [HALF + more, 2 * HALF + more];
  const p = new THREE.Path();
  p.moveTo(x - w, SILL - more);
  p.lineTo(x + w, SILL - more);
  p.lineTo(x + w, SPRING);
  const top = Math.acos(HALF / r);
  p.absarc(x - HALF, SPRING, r, 0, top, false);
  p.absarc(x + HALF, SPRING, r, Math.PI - top, Math.PI, false);
  p.closePath();
  return p;
}

export default {
  size,
  floor,
  glsl,
  sun: { to: [0.10, -0.62, 0.78], k: 2.6, start: 178, air: 0.5 },
  skins: Object.entries({ smooth: SURFACES.smooth(), crystal: SURFACES.crystal(), ashlar: SURFACES.ashlar(['#23232c', '#50505f', '#0f0f15', '#6b6b7c']), brass: SURFACES.brass(['#6f747e', '#c4cad4', '#2a2c34', '#f2f6ff']) }).map(([name, s]) => ({ name, ...s })),
  light: '#cfe0ff',
  accent: '#4a6bff',
  above: '#0a0b16',
  below: '#07070d',
  mist: '#05060c',
  cord: '#8a90a0',
  dust: '#dfe8ff',
  haze: 0.42,
  sky: 4,

  build({ S, look, hang, loose, lamp, onMachine }) {
    const rnd = dice(9);
    const stone = { skin: 'smooth', color: look.walls || '#ffffff' };
    const block = { skin: 'ashlar', color: look.walls || '#ffffff' };
    const silver = { skin: 'brass' };
    const glass = (k = 1, turn = 0) => ({ skin: 'crystal', color: look.accent.clone().offsetHSL(turn, 0, 0.08), glow: [k, 2], bare: true });
    const lay = (pieces, m) => { for (const [g, paint, own] of pieces) S.add(g, paint, own ? m.clone().multiply(own) : m); };

    around(size, (w, h, side) => (side === 'back' ? wall(1, 1, 1) : wall(w, h, 16)), (g, m, side) => { if (side !== 'back') S.add(g, block, m); });
    S.add(ceiling(size), { ...stone, color: '#8c8ca0' });
    const front = new THREE.Shape([[-170, F - 4], [170, F - 4], [170, size.top + 4], [-170, size.top + 4]].map((p) => new THREE.Vector2(...p)));
    front.holes = WINDOWS.map((x) => arch(x, 0.6));
    S.add(plate(front, 9, { round: 0.6, steps: 1, seg: 12 }).rotateX(Math.PI / 2), block, at(0, 0, size.back - 9));
    for (const x of WINDOWS) { // a moulding around each, and the glass
      const way = [v3(x - HALF - 2, SILL, 0), v3(x - HALF - 2, SPRING, 0), ...Array.from({ length: 7 }, (_, i) => { const a = Math.PI - (i / 6) * Math.acos(HALF / (2 * HALF + 2)); return v3(x + HALF + (2 * HALF + 2) * Math.cos(a), SPRING + (2 * HALF + 2) * Math.sin(a), 0); })];
      const back = way.slice(0, -1).reverse().map((p) => v3(2 * x - p.x, p.y, 0));
      S.add(rod([...way, ...back], 1.7, { seg: 10, bend: 1 }), stone, at(0, 0, size.back + 0.6));
      S.add(box(48, 5, 9, 1), stone, at(x, SILL - 3, size.back + 2));
      S.add(wall(2 * HALF, 175, 40), { ...stone, glow: [2.3, 1], bare: true }, at(x, SILL - 1, size.back - 6));
    }

    // columns on both sides, with ribs from one to the next
    for (const s of [-1, 1]) {
      for (const z of COLUMNS) {
        lay([
          [box(38, 9, 38, 0.8), stone, at(0, 4.5, 0)],
          [turned([[0, 9], [17.5, 9, 0.5], [18.5, 12, 1.8], [17.5, 15, 1], [14.6, 17, 1], [15.6, 19.5, 1.4], [13.6, 22, 0.8], [0, 22]], { seg: 40 }), stone],
          [turned([[0, 22], [12.6, 22], [11.6, 208], [0, 208]], { seg: 128, round: 0, flutes: { n: 16, deep: 1.1, from: 22, to: 208 } }), { ...stone, upright: true }],
          [turned([[0, 206], [12.4, 206, 0.6], [13.6, 209, 0.8], [12.6, 212, 0.6], [15.5, 222, 5], [21, 230, 0.8], [0, 230]], { seg: 40 }), stone],
          [box(44, 5, 44, 0.8), stone, at(0, 232, 0)],
        ], at(s * 114, F, z));
      }
      for (const z of [...COLUMNS.slice(0, -1), -204]) {
        const arc = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return v3(s * 114, 152 + 64 * Math.sin(a) ** 0.8, z + 50 - 50 * Math.cos(a)); });
        S.add(rod(arc, 3.4, { seg: 10, smooth: true, per: 0.2 }), stone);
      }
      S.add(box(28, 12, 380, 1.2), stone, at(s * 151, F + 6, 40)); // a step along the wall
    }
    for (const z of COLUMNS) S.add(rod(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return v3(-114 * Math.cos(a), 152 + 74 * Math.sin(a) ** 0.7, z); }), 3.8, { seg: 10, smooth: true, per: 0.16 }), stone);

    // crystals at the feet of the columns
    [[-1, -104, 7], [1, -104, 6], [-1, 58, 6], [1, 66, 7], [-1, -30, 5], [1, -38, 5]].forEach(([s, z, n], i) => {
      const [r, h] = i < 2 ? [6.5, 58] : i < 4 ? [4.6, 36] : [3.6, 25];
      lay(cluster(n, r, h, glass(0.85, (rnd() - 0.5) * 0.22), rnd), at(s * (i < 2 ? 92 : i < 4 ? 98 : 137), F + (i < 4 ? 0 : 12), z));
    });

    // a cut stone on each of four plinths
    PLINTHS.forEach(([x, z], i) => {
      lay([
        [box(19, 4, 19, 0.6), stone, at(0, 2, 0)],
        [turned([[0, 4], [7.6, 4, 0.5], [8, 6, 1], [6, 9, 1], [5.4, 32, 0.6], [7.6, 36, 1], [0, 36]], { seg: 96, flutes: { n: 12, deep: 0.6, from: 9, to: 32 } }), { ...stone, upright: true }],
        [box(18, 3, 18, 0.7), silver, at(0, 37.5, 0)],
      ], at(x, F, z));
      loose({ at: [x, F + 39, z], turn: [0, i, 0], pieces: [[facets(8, [[0, 0], [3.4, 2.4], [7, 7.4], [5.6, 11.4], [3, 13.6], [0.01, 13.7]]), glass(1.1, (i - 1.5) * 0.09)]], r: 7, high: 7 });
    });

    // two rings of crystal drops hang from the vault
    for (const [x, z] of [[-90, -28], [90, -28]]) {
      const drops = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283; const r = i % 2 ? 17 : 24; return [facets(6, [[0, -9], [1.7, -2.2], [1.1, 0.4], [0.01, 1.4]]), { ...glass(3, 0), glow: [2.2, 0], color: look.light }, at(r * Math.cos(a), -38 - (i % 2) * 4, r * Math.sin(a))]; });
      const ring = (r, y, t) => [rod(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283; return v3(r * Math.cos(a), y, r * Math.sin(a)); }), t, { seg: 8, smooth: true, per: 0.5, closed: true }), silver];
      const h = hang({
        at: [x, size.top - 3, z], cord: 74, high: 46, r: 24,
        pieces: [
          [turned([[0, -4], [3, -4, 0.6], [4, -1, 1], [1.4, 0, 0.4], [0, 0]], { seg: 24 }), silver],
          ring(24, -36, 0.9), ring(17, -40, 0.7),
          ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * 6.283; return [rod([v3(1.4 * Math.cos(a), -2, 1.4 * Math.sin(a)), v3(24 * Math.cos(a), -36, 24 * Math.sin(a))], 0.32, { seg: 6 }), silver]; }),
          ...drops,
          [facets(8, [[0, -58], [4.6, -49], [3.4, -44], [0.01, -42]]), { ...glass(3, 0), glow: [1.8, 0], color: look.light }],
        ],
      });
      lamp({ on: h, low: 40, k: 1.05, size: 20 });
    }
    const [left, right] = [-0.12, 0.12].map((h) => look.accent.clone().offsetHSL(h, 0, 0.05));
    lamp({ at: [-78, 40, -118], k: 0.5, size: 40, color: left });
    lamp({ at: [78, 40, -118], k: 0.5, size: 40, color: right });
    onMachine({ color: left, k: 1.3 }, { color: right, k: 1.3 });
  },
  /** On the bar: two cut stones that somebody has left there. */
  bar: (view, look) => [[-21, 0, 0.9], [-18.8, 0.1, 0.55], [21, -0.1, 0.8]].map(([x, turn, r], i) => {
    const color = look.accent.clone().offsetHSL([0, 0.12, -0.12][i], 0, 0.05);
    const stone = view.mat({ color: `#${color.getHexString()}`, metalness: 0.6, roughness: 0.06, emissive: `#${color.getHexString()}`, emissiveIntensity: 0.35 });
    return { x, r: 1.1 * r, high: 0.62 * r, turn: [0.92, turn, 0], pieces: [[facets(8, [[0.01, -1.05 * r], [r, 0], [r, 0.12 * r], [0.6 * r, 0.5 * r], [0.01, 0.5 * r]]), stone]] };
  }),
};
