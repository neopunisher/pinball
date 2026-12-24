// An observatory at night: a telescope of brass, planets that hang in the room, a globe of rings with a little sun in it, and a
// polished floor with the paths of the planets let into it. Moonlight falls through the slit in the roof.
import * as THREE from 'three';
import { GROUND } from './shell.js';
import { SURFACES, along, around, at, ball, book, box, ceiling, dice, fine, ring, rod, turned, v3, wall } from './props.js';

const size = { x: 165, back: -150, front: 230, top: 230 };
const F = GROUND;
const SLIT = { x: 4, wide: 17, z0: -140, z1: 50 }; // the opening in the roof
const SUN = [100, 4, -8]; // the middle of the globe of rings

const floor = {
  tones: ['#0b1c26', '#1c4250', '#d9a94e', '#0a0f18'],
  mirror: true,
  glsl: `
  float ray2(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  /** A star with n points: 1 on the light side of a point, 2 on its dark side, 0 outside. */
  float star(vec2 p, float n, float turn, float R, float r1) {
    float half1 = 3.14159 / n;
    float a = atan(p.y, p.x) + turn;
    float k = floor(a / (2.0 * half1) + 0.5);
    float b = a - k * 2.0 * half1;
    vec2 q = length(p) * vec2(cos(b), sin(abs(b)));
    vec2 tip = vec2(R, 0.0);
    vec2 in1 = r1 * vec2(cos(half1), sin(half1));
    vec2 e = in1 - tip;
    return e.x * (q.y - tip.y) - e.y * (q.x - tip.x) > 0.0 && q.x > 0.0 ? 0.0 : b > 0.0 ? 1.0 : 2.0;
  }
  void make(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    float r = length(p);
    float a = atan(p.y, p.x);
    // stone chips in dark cement, another mixture in every ring
    vec3 c = pebbles(p / 1.7 + 400.0, many);
    float zone = r < 70.0 ? 0.0 : r < 97.0 ? 1.0 : r < 129.0 ? 0.35 : r < 160.0 ? 0.8 : 0.1;
    vec3 base = mix(tones[0], tones[1], 0.15 + 0.6 * zone);
    float chip = smoothstep(0.03, 0.10, c.y);
    s.col = mix(base * 0.55, base * (0.55 + 1.1 * c.z) + 0.05 * step(0.93, c.z), chip);
    float brass = 0.0;
    float edge = 9.0;
    #define LINE(d, w) { float l = (d) - (w); brass = max(brass, smoothstep(0.12, -0.12, l)); edge = min(edge, abs(l)); }
    float long8 = star(p, 8.0, 0.3927, 124.0, 34.0);
    float long4 = star(p, 8.0, 0.0, 92.0, 30.0);
    if (long4 > 0.5) s.col = long4 > 1.5 ? tones[3] : mix(tones[1], vec3(0.75, 0.72, 0.62), 0.5) * (0.8 + 0.3 * c.z);
    if (long8 > 0.5) { s.col = long8 > 1.5 ? tones[3] * 1.5 : tones[2]; brass = max(brass, long8 < 1.5 ? 1.0 : 0.0); }
    LINE(abs(r - 70.0), 0.55)
    LINE(abs(r - 97.0), 0.55)
    LINE(abs(r - 129.0), 0.7)
    LINE(abs(r - 136.0), 0.35)
    LINE(abs(r - 160.0), 0.55)
    LINE(abs(r - 196.0), 0.55)
    // a scale between two of the lines
    float deg = a * 57.29578;
    float tick = abs(mod(deg + 1.0, 2.0) - 1.0) * 0.01745 * r;
    float ten = abs(mod(deg + 5.0, 10.0) - 5.0) * 0.01745 * r;
    if (r > 129.0 && r < 136.0) { LINE(tick, r < 132.0 ? 0.12 : -1.0) LINE(ten, 0.28) }
    // small stars
    vec2 g = p / 19.0 + 200.0;
    vec2 i = floor(g);
    vec2 at1 = (i + 0.2 + 0.6 * h22(i)) * 19.0 - 3800.0;
    float big = 0.35 + 1.1 * pow(h2(i + 3.0), 4.0);
    if (long8 < 0.5 && long4 < 0.5) LINE(length(p - at1) * (0.75 + 0.25 * cos(atan(p.y - at1.y, p.x - at1.x) * 4.0 + 3.14159)), big)
    // planets of coloured stone on their paths
    for (int k = 0; k < 7; k++) {
      float f = float(k);
      float R = k < 2 ? 70.0 : k < 4 ? 97.0 : 160.0;
      float w = k == 0 ? 2.9 : k == 1 ? 0.15 : k == 2 ? 2.35 : k == 3 ? 5.75 : k == 4 ? 3.55 : k == 5 ? 5.95 : 2.62;
      vec2 m = R * vec2(cos(w), sin(w));
      float q = 4.6 + 3.4 * h1(f + 2.0);
      float d = length(p - m);
      if (d < q) {
        float bands = 0.5 + 0.5 * sin((p.y - m.y) * (0.6 + f * 0.12) + 3.0 * rough5((p - m) / 6.0 + 50.0, many));
        vec3 hue = 0.5 + 0.5 * cos(6.2831 * (vec3(0.02, 0.36, 0.66) + f * 0.17));
        s.col = mix(hue * 0.12, hue * 0.4, bands);
        brass = 0.0;
      }
      LINE(abs(d - q), 0.4)
    }
    s.col = mix(s.col, tones[2] * (0.75 + 0.35 * rough5(p / 2.0 + 30.0, many)), brass);
    s.high = -0.05 * smoothstep(0.25, 0.0, edge) + 0.004 * chip;
    s.rough = mix(0.16 + 0.12 * rough5(p / 25.0 + 9.0, many), 0.26, brass);
    s.metal = brass;
  }`,
  paint: { relief: 0.8 },
};

const glsl = {
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) { // the little sun boils
      float b = waves(p.xy * 0.5 + time * 0.2) * 0.6 + waves(p.zy * 0.9 - time * 0.3) * 0.5;
      return mix(hue * 0.7, vec3(1.0, 0.9, 0.7) * 1.3, b * b) * glow.x * (0.35 + 0.65 * level) * (0.5 + 0.6 * facing);
    }
    // the sky in the slit of the roof
    vec2 q = p.xz * 0.16;
    vec2 i = floor(q);
    vec2 d = fract(q) - 0.2 - 0.6 * vec2(n1(i), n1(i + 9.0));
    float s = smoothstep(0.10 + 0.12 * n1(i + 4.0), 0.0, length(d)) * n1(i + 2.0) * (0.75 + 0.25 * sin(time * 2.0 + 30.0 * n1(i)));
    float river = smoothstep(0.35, 0.8, waves(p.xz * 0.03 + 4.0));
    return (hue * (0.25 + 0.55 * river) + vec3(0.9, 0.95, 1.0) * s * 3.0) * glow.x;
  }`,
  ground: 'vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }',
  sun: `
  float slit(vec3 p, float soft) {
    float t = (high.y - p.y) / -sunTo.y;
    vec2 q = p.xz - sunTo.xz * t;
    return smoothstep(-soft, soft, ${SLIT.wide.toFixed(1)} - abs(q.x - ${SLIT.x.toFixed(1)})) * smoothstep(-soft, soft, q.y - ${SLIT.z0.toFixed(1)}) * smoothstep(-soft, soft, ${SLIT.z1.toFixed(1)} - q.y);
  }
  vec3 sunlight(vec3 p) { return vec3(slit(p, 1.2)); }
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.xz / sunTo.y;
    vec2 s = through(o.xz - lean * (o.y - high.y), d.xz - lean * d.y, vec2(${(SLIT.x - SLIT.wide).toFixed(1)}, ${SLIT.z0.toFixed(1)}), vec2(${(SLIT.x + SLIT.wide).toFixed(1)}, ${SLIT.z1.toFixed(1)}), far);
    if (s.y <= s.x) return vec3(0.0);
    vec3 m = o + d * 0.5 * (s.x + s.y);
    return vec3((s.y - s.x) * (0.3 + 1.2 * waves(vec2(m.x * 0.03 + m.y * 0.012 + time * 0.02, m.z * 0.03))));
  }`,
};

const planet = (tones, wild) => ({
  tile: 60, tones,
  glsl: `void make(vec2 p, out Stuff s) {
    float swirl = rough5(p / 15.0, vec2(4.0));
    float y = p.y / 60.0 + ${wild.toFixed(2)} * (swirl - 0.5) * 0.12;
    float b = 0.5 + 0.5 * sin(6.2831 * (y * 7.0 + sin(6.2831 * y * 2.0)));
    float fine = rough5(p / 4.0, vec2(15.0));
    s.col = mix(tones[0], tones[1], b);
    s.col = mix(s.col, tones[3], smoothstep(0.55, 0.8, swirl) * 0.6);
    s.col = mix(s.col, tones[2], smoothstep(0.62, 0.8, fine) * 0.5);
    s.high = 0.12 * fine + 0.1 * b;
    s.rough = 0.5 + 0.2 * fine;
    s.metal = 0.0;
  }`,
});

export default {
  size,
  floor,
  glsl,
  sun: { to: [-0.28, -0.9, 0.32], k: 1.5, color: '#b4ccff', start: 172, air: 0.3 },
  skins: Object.entries({
    starry: SURFACES.starry(), panel: SURFACES.panel(), brass: SURFACES.brass(), walnut: SURFACES.oak(['#1a0d07', '#4c2a17', '#0b0503', '#6e4426']),
    planet: planet(['#c9b28c', '#7d5a3a', '#eadfc4', '#a3452a'], 1), iron: SURFACES.iron(['#101418', '#2a333b', '#1a1a1c', '#66727c']), cloth: SURFACES.cloth(),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffd19a',
  accent: '#3f7dff',
  above: '#1b2542',
  below: '#10131c',
  mist: '#070a14',
  cord: '#b08a4a',
  dust: '#e8f0ff',
  haze: 0.24,
  sky: 4.5,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const rnd = dice(21);
    const brass = { skin: 'brass' };
    const dark = { skin: 'iron' };
    const wood = { skin: 'walnut' };
    const lay = (pieces, m = null) => { for (const [g, paint, own] of pieces) S.add(g, paint, own && m ? m.clone().multiply(own) : own || m); };

    // walls: panels below, a painted sky above, with a ledge and columns between
    const tall = size.top - F;
    around(size, (w, h) => wall(w, h, 16), (g, m) => S.add(g, { skin: 'starry', color: look.walls || '#ffffff' }, m));
    around({ ...size, x: size.x - 3, back: size.back + 3, front: size.front - 3 }, (w) => wall(w, 90, 20), (g, m) => S.add(g, { skin: 'panel' }, m));
    around({ ...size, x: size.x - 3, back: size.back + 3, front: size.front - 3 }, (w) => box(w, 5, 10, 1.6), (g, m) => { S.add(g, wood, m.clone().multiply(at(0, 92, 0))); });
    around({ ...size, x: size.x - 3, back: size.back + 3, front: size.front - 3 }, (w) => box(w, 12, 5, 1.2), (g, m) => { S.add(g, wood, m.clone().multiply(at(0, 6, 0))); });
    around({ ...size, x: size.x - 3, back: size.back + 3, front: size.front - 3 }, (w) => box(w, 1.2, 1.6, 0.4), (g, m) => { S.add(g, brass, m.clone().multiply(at(0, 96, 4))); });
    S.add(ceiling(size), { skin: 'starry', color: '#8a93b8' });
    const [sx, sz, sl] = [SLIT.x, (SLIT.z0 + SLIT.z1) / 2, SLIT.z1 - SLIT.z0];
    S.add(wall(2 * SLIT.wide, sl, 60).translate(0, -sl / 2, 0).rotateX(Math.PI / 2), { skin: 'brass', color: look.accent, glow: [0.9, 2], bare: true }, at(sx, size.top - 0.6, sz));
    for (const s of [-1, 1]) S.add(box(4, 7, sl + 8, 1), brass, at(sx + s * (SLIT.wide + 2), size.top - 3, sz));
    for (const z of [SLIT.z0, -92, -45, 2, SLIT.z1]) S.add(box(2 * SLIT.wide + 8, 6, 3.4, 0.8), brass, at(sx, size.top - 3, z));
    for (const s of [-1, 1]) for (const z of [-148, -52, 44, 140]) {
      S.add(turned([[0, 96], [7, 96, 0.6], [7.6, 99, 1], [5.4, 102, 0.8], [4.8, tall - 16, 0.6], [7, tall - 12, 2], [9, tall, 1], [0, tall]], { seg: 24 }), wood, at(s * 162, F, z));
      S.add(rod([v3(s * 160, size.top - 6, z), v3(s * 80, size.top - 3, z), v3(sx + s * 20, size.top - 2, z)], 2.2, { seg: 8, bend: 30 }), brass);
    }

    // the telescope
    const [E, O] = [[-86, -30, 12], [-122, 84, -112]];
    const T = along(E, O);
    const tube = (outline, opts) => turned(outline, { seg: 48, steps: 3, ...opts });
    lay([
      [tube([[0, 0], [2.6, 0, 0.4], [3.2, 3, 0.4], [2.2, 4.4, 0.4], [2.2, 11], [3.6, 12, 0.4], [3.6, 22, 0.5], [6.4, 24, 0.6], [6.4, 28, 0.6], [0, 28]]), brass],
      [tube([[0, 26], [8.4, 26, 0.6], [8.4, 78, 0.4], [10.6, 84, 1], [10.6, 134, 0.4], [0, 134]]), { skin: 'cloth', color: '#efe2c6', rough: 0.36, relief: 0.06 }], // ivory lacquer
      ...[[8.4, 30], [8.4, 74], [10.6, 88], [10.6, 128]].map(([r, y]) => [tube([[r - 1, y - 2.4], [r + 1.1, y - 2.4, 0.4], [r + 1.1, y + 2.4, 0.4], [r - 1, y + 2.4]]), brass]),
      [tube([[10, 132], [13, 134, 1], [13, 166, 0.5], [14.2, 168, 0.6], [14.2, 172, 0.7], [12.2, 172, 0.5], [12, 150], [0, 150]]), brass],
      [tube([[0, 150], [11.8, 150], [7, 152.4, 3], [0, 153]]), { ...dark, color: '#24407a', rough: 0.1, relief: 0 }],
      [tube([[0, 30], [2.1, 30, 0.3], [2.1, 62, 0.3], [2.9, 63, 0.4], [2.9, 72, 0.5], [0, 72]]), brass, at(0, 0, 13.4)], // the finder on its back
      ...[38, 60].map((y) => [box(1.4, 2.4, 6, 0.3), brass, at(0, y, 10.4)]),
      [turned([[0, 0], [3, 0, 0.5], [3, 2.2, 0.6], [0, 2.4]], { seg: 30, flutes: { n: 15, deep: 0.3, from: 0, to: 3 } }).rotateZ(-Math.PI / 2), brass, at(3.6, 17, 0)],
    ], T);
    const M = v3(...E).lerp(v3(...O), 0.44);
    const gear = (r, n, h = 2.4) => turned([[0, 0], [r, 0, 0.3], [r, h, 0.3], [r * 0.86, h, 0.4], [r * 0.82, h - 0.8, 0.4], [r * 0.3, h - 0.8, 0.4], [r * 0.26, h + 0.8, 0.5], [0, h + 0.8]], { seg: n * 6, flutes: { n, deep: 1.1, from: -1, to: h + 1 } });
    lay([
      [turned([[0, 0], [23, 0, 0.8], [24, 5, 1.4], [15, 9, 3], [10, 16, 4], [8, 30, 6], [7.4, 66, 1], [11, 72, 2], [11, 76, 0.8], [0, 76]], { seg: 96, flutes: { n: 12, deep: 0.8, from: 18, to: 66 } }), { ...dark, color: '#c8d8f0', upright: true }],
      ...[5, 17, 68].map((y, i) => [turned([[1, y - 1.4], [[20.6, 10.6, 9][i], y - 1.4, 0.4], [[20.6, 10.6, 9][i], y + 1.4, 0.4], [1, y + 1.4]], { seg: 48 }), brass]),
      [gear(15, 40), brass, at(0, 76, 0)],
      [box(8, 26, 26, 2.4), dark, at(0, 90, 0)],
    ], at(M.x + 2, F, M.z + 6));
    S.add(gear(17, 48).rotateZ(-Math.PI / 2), brass, at(M.x + 13, M.y - 3, M.z + 2));
    S.add(rod([v3(M.x - 8, M.y - 4, M.z + 4), v3(M.x + 24, M.y - 5, M.z + 4)], 1.7, { seg: 10 }), brass);
    lay([[turned([[0, 0], [6.4, 0, 1], [6.4, 9, 1], [0, 9]], { seg: 36 }).rotateZ(-Math.PI / 2), dark]], at(M.x + 17, M.y - 5, M.z + 4));
    move([[gear(6.5, 18), brass]], (w, q, t) => { w.set(M.x + 22, F + 77, M.z + 6, 1); q.set(0, Math.sin(-t * 0.12), 0, Math.cos(-t * 0.12)); });

    // the globe of rings with a little sun
    const [gx, gy, gz] = SUN;
    lay([
      [turned([[0, 0], [21, 0, 0.8], [22, 4, 1.2], [12, 8, 2.4], [5, 13, 2], [4, 22, 3], [6.5, 28, 2], [3.4, 33, 2], [3, 47, 1], [0, 47]], { seg: 48 }), wood],
      ...[[21.4, 5], [6.4, 28]].map(([r, y]) => [ring(r, 0.8), brass, at(0, y, 0)]),
      ...[0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2 + 0.6; return [rod([v3(0, 46, 0), v3(18 * Math.cos(a), 50, 18 * Math.sin(a)), v3(33 * Math.cos(a), 72, 33 * Math.sin(a)), v3(34 * Math.cos(a), 84, 34 * Math.sin(a))], 1.2, { seg: 8, smooth: true, per: 0.4 }), brass]; }),
      [turned([[32.6, 0], [32.6, 2, 0.3], [37, 2, 0.4], [37, 0, 0.4], [32.6, 0]], { seg: 96 }), brass, at(0, 83, 0)],
    ], at(gx, F, gz));
    const spin = (rx, rz, speed) => { const base = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)); const own = new THREE.Quaternion(); const up = v3(0, 1, 0); return (w, q, t) => { w.set(gx, gy, gz, 1); q.copy(base).multiply(own.setFromAxisAngle(up, t * speed)); }; };
    const planetoid = (r, color) => [ball(r, 24), { skin: 'planet', color, scale: 3 }];
    move([[ring(30.5, 0.9), brass], [ring(30.5, 0.9).rotateX(Math.PI / 2), brass]], spin(0.41, 0, 0.09));
    move([[ring(25, 0.7), brass], [rod([v3(7, 0, 0), v3(25, 0, 0)], 0.35, { seg: 6 }), brass], [...planetoid(3.2, '#8fc2ff'), at(25, 0, 0)]], spin(0.2, 0.1, 0.5));
    move([[ring(18.5, 0.6), brass], [rod([v3(-7, 0, 0), v3(-18.5, 0, 0)], 0.35, { seg: 6 }), brass], [...planetoid(2.4, '#ffb27a'), at(-18.5, 0, 0)]], spin(-0.25, 0.3, -0.8));
    move([[ring(12.5, 0.45), brass], [...planetoid(1.7, '#ffffff'), at(12.5, 0, 0)]], spin(0.5, -0.2, 1.3));
    S.add(ball(5.4), { color: look.light, skin: 'brass', relief: 0, glow: [2.6, 1], bare: true }, at(gx, gy, gz));
    S.add(rod([v3(gx, F + 46, gz), v3(gx, gy, gz)], 0.8, { seg: 8 }), brass);
    lamp({ at: SUN, k: 0.95, size: 7 });
    onMachine({ color: '#8fb0ff', k: 0.9 }, { color: look.light, k: 1.5 }); // the moon, and the little sun

    // a chest with drawers in the corner, and what lies on it
    const chest = at(120, F, -112, [0, -0.35, 0]);
    lay([
      [box(72, 70, 40, 1), wood, at(0, 39, 0)], [box(78, 4, 46, 1.2), wood, at(0, 76, 0)], [box(76, 6, 44, 1.4), wood, at(0, 3, 0)],
      ...[18, 40, 62].flatMap((y, i) => [[box(62, 18, 3, 1), { ...wood, color: '#ffe2c0' }, at(0, y - 1, 19.6)], ...[-17, 17].map((x) => [ball(1.7, 16), brass, at(x, y, 22.4 + i * 0)])]),
    ], chest);
    const on = (x, z) => v3(x, 78, z).applyMatrix4(chest);
    const covers = ['#7c2a22', '#28476e', '#3c5a34', '#8a6a2c', '#4a2f58'];
    const paper = { skin: 'cloth', color: '#fff2d8', rough: 1, relief: 0.4 };
    const put = (x, z, h, r, pieces, turn = 0) => { const p = on(x, z); loose({ at: [p.x, p.y + h, p.z], turn: [0, turn, 0], pieces, r, high: 2 }); };
    [0, 1, 2].forEach((i) => put(-22 + rnd() * 2, 2, i * 4.2, 9, book(15, 21, 4.1, { skin: 'cloth', color: covers[i] }, paper), rnd() - 0.5));
    { const p = on(16, 0); loose({ at: [p.x, p.y, p.z], pieces: [[turned([[0, 0], [7, 0, 0.5], [6, 2.4, 1], [2, 4, 1], [1.4, 9], [0, 9]], { seg: 32 }), wood], [ball(9), { skin: 'planet', color: '#7fb4d8', scale: 1.4 }, at(0, 18, 0)], [ring(10.2, 0.45).rotateX(Math.PI / 2), brass, at(0, 18, 0)]], r: 10, high: 14 }); }
    loose({ at: [84, F, 58], turn: [0, 0.4, 0], pieces: [...book(17, 24, 4.6, { skin: 'cloth', color: covers[3] }, paper)], r: 10, high: 2.3 });
    loose({ at: [-78, F, 62], turn: [0, -0.5, 0], pieces: [[turned([[0, 0], [3.4, 0, 0.6], [3.4, 40, 0.6], [0, 40]], { seg: 24 }).rotateZ(Math.PI / 2), paper, at(20, 3.4, 0)], [ring(3.6, 0.4).rotateZ(Math.PI / 2), { skin: 'cloth', color: '#a32a22' }, at(0, 3.4, 0)]], r: 14, high: 3.4 });
    lamp({ at: [112, 30, -104], k: 0.55, size: 12 });
    lamp({ at: [-62, 34, 24], k: 0.55, size: 40, color: '#8fb0ff' }); // the moon again, from the floor: it shows the telescope

    // planets on wires, at all distances
    [[-74, 34, 0, 11, 122, '#ffb48a', 0], [92, -84, 1, 17, 116, '#ffe6bc', 1], [126, 44, 2, 10, 176, '#9fd0ff', 0], [-138, -10, 3, 13, 96, '#c8a8ff', 0], [72, -128, 4, 7, 84, '#ff9a7a', 0]].forEach(([x, z, i, r, cord, color, rings]) => {
      hang({
        at: [x, size.top - 4, z], cord, high: 2 * r + 2, r: rings ? r * 2 : r,
        pieces: [
          [ball(r, 48), { skin: 'planet', color, scale: 12 / r }, at(0, -r - 2, 0, [0.3, i, 0.35])],
          [turned([[0, 0], [1.6, 0, 0.3], [1, 2, 0.4], [0, 2.4]], { seg: 16 }), brass, at(0, -2.6, 0)],
          ...(rings ? [[1.42, 1.66], [1.72, 2.02]].map(([a, b]) => [turned([[r * a, 0], [r * b, 0, 0.1], [r * b, 0.5, 0.1], [r * a, 0.5], [r * a, 0]], { seg: 80, round: 0.1 }), brass, at(0, -r - 2, 0, [0.42, 0, 0.3])]) : []),
        ],
      });
    });
    const h = hang({ at: [-104, size.top - 4, 78], cord: 118, high: 22, r: 12, pieces: [
      [turned([[0, 0], [1.6, 0], [1.6, -3, 0.5], [6, -5, 1.5], [13.5, -17, 3], [14, -18.4, 0.4], [13, -18.4, 0.3], [5.4, -6.4, 1.4], [0, -6]].reverse(), { seg: 48 }), brass],
      [ball(4.2, 20), { color: look.light, skin: 'brass', relief: 0, glow: [3, 0] }, at(0, -14, 0)],
    ] });
    lamp({ on: h, low: 14, k: 1.5, size: 6, cone: 0.42, beam: 90 });
  },
  /** On the bar: a small world with a ring around it, and a spinning top that has fallen over. */
  bar: (view) => {
    const { ball, turned } = fine;
    const brass = view.mat({ color: '#c8963e', metalness: 1, roughness: 0.28 }, {}, 'brushed');
    const world = view.mat({ color: '#2f6f8a', roughness: 0.35 }, {}, 'plastic');
    const wood = view.mat({ color: '#7a1f1a', roughness: 0.3 }, {}, 'plastic');
    return [
      { x: -21, r: 1.6, high: 0.95, turn: [0.42, 0.3, 0.25], pieces: [[ball(0.95, 32), world], [turned([[1.2, -0.03], [1.65, -0.03, 0.02], [1.65, 0.03, 0.02], [1.2, 0.03, 0.02], [1.2, -0.03]], { seg: 56 }), brass]] },
      { x: 21, r: 1.4, high: 0.62, turn: [0, 0.5, 1.15], pieces: [[turned([[0, -1.3], [0.1, -1.2, 0.05], [0.3, -0.7, 0.1], [1.3, -0.05, 0.25], [1.25, 0.2, 0.15], [0.3, 0.5, 0.2], [0, 0.5]], { seg: 40 }), wood], [turned([[0.9, 0.22], [1.33, 0.02, 0.05], [1.36, 0.12, 0.05], [0.95, 0.36, 0.05]], { seg: 40 }), brass], [turned([[0, 0.4], [0.16, 0.4], [0.13, 1.2, 0.05], [0.2, 1.4, 0.08], [0, 1.45]], { seg: 20 }), brass]] },
    ];
  },
};
