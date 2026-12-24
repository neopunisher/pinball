// A laboratory in a cellar: coils that spark, tall vessels in which something floats, a bench full of flasks, a control desk with
// round screens, and light that falls through two slow fans in the wall.
import * as THREE from 'three';
import { GROUND } from './shell.js';
import { SURFACES, along, around, at, ball, box, ceiling, dice, disc, fine, plate, ring, rod, turned, v3, wall } from './props.js';

const size = { x: 165, back: -150, front: 225, top: 206 };
const F = GROUND;
const FANS = [[-112, 92], [86, 92]]; // where they are in the back wall
const FAN = 34; // how big
const TANK = 16; // how thick the vessels are

const floor = {
  tones: ['#93978f', '#cfd0c6', '#121413', '#1f5f58'],
  mirror: true,
  glsl: `
  void make(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    // six-sided tiles
    const float wide = 13.0;
    const vec2 r = vec2(1.0, 1.7320508);
    vec2 q = p / wide + 200.0;
    vec4 c = floor(vec4(q, q - vec2(0.5, 1.0)) / r.xyxy) + 0.5;
    vec4 o = vec4(q - c.xy * r, q - (c.zw + 0.5) * r);
    bool one = dot(o.xy, o.xy) < dot(o.zw, o.zw);
    vec2 id = one ? c.xy : c.zw + 0.5;
    vec2 w = abs(one ? o.xy : o.zw);
    float edge = (0.5 - max(dot(w, r * 0.5), w.x)) * wide;
    vec2 mid = (id * r - 200.0) * wide;
    float k = h2(id * 2.0 + 1.0);
    float fine = rough5(p / 6.0 + 50.0, many);
    float dirt = rough5(p / 45.0 + 20.0, many);
    float R = length(mid);
    bool dark = abs(R - 112.0) < 9.0 || abs(mod(R, 400.0) - 160.0) < 7.0 || (k > 0.93);
    s.col = (dark ? mix(tones[3], tones[3] * 0.5, k) : mix(tones[0], tones[1], 0.25 + 0.6 * k)) * (0.8 + 0.35 * fine);
    float tile = smoothstep(0.25, 0.75, edge);
    s.col = mix(tones[2], s.col, tile);
    s.col *= 0.55 + 0.75 * smoothstep(0.3, 0.6, dirt);
    float chip = smoothstep(0.66, 0.7, rough5(p / 9.0 + 77.0, many)) * smoothstep(2.6, 0.6, edge);
    s.col = mix(s.col, vec3(0.16, 0.13, 0.10), chip * 0.8);
    s.high = 0.22 * smoothstep(0.2, 0.9, edge) + 0.05 * (k - 0.5) * tile + 0.03 * fine - 0.12 * chip;
    float wet = smoothstep(0.50, 0.62, rough5(p / 70.0 + 9.0, many));
    s.rough = mix(mix(0.75, 0.22 + 0.2 * fine, tile * (1.0 - chip)), 0.05, wet);
    s.high *= 1.0 - 0.85 * wet;
    s.col *= 1.0 - 0.35 * wet;
    s.metal = 0.0;
  }`,
};

const glsl = {
  help: `
  /** The opening of a fan: how much light gets past its blades. */
  float fans(vec2 q, float soft) {
    float sum = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 d = q - (i == 0 ? vec2(${FANS[0].map((x) => x.toFixed(1)).join(', ')}) : vec2(${FANS[1].map((x) => x.toFixed(1)).join(', ')}));
      float r = length(d);
      if (r > ${FAN.toFixed(1)} + soft) continue;
      float a = atan(d.y, d.x) + time * (i == 0 ? 0.55 : -0.42);
      float b = (fract(a / 6.2831 * 4.0 + 0.3 * r / ${FAN.toFixed(1)}) - 0.5) / 4.0 * 6.2831 * max(r, 6.0); // from the middle of the gap between two blades
      float gap = 0.33 * 6.2831 / 4.0 * max(r, 6.0) * 0.72;
      sum += smoothstep(soft, -soft, abs(b) - gap) * smoothstep(${FAN.toFixed(1)} + soft, ${FAN.toFixed(1)} - soft, r) * smoothstep(7.0 - soft, 7.0 + soft, r);
    }
    return sum;
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) { // a small lamp that goes on and off, each in its own time
      float n = 2.0 * fract(glow.y);
      return hue * glow.x * (0.12 + 0.88 * smoothstep(-0.2, 0.3, sin(time * (0.5 + 1.8 * n) + n * 40.0))) * (0.5 + 0.5 * facing);
    }
    if (glow.y < 2.5) return hue * glow.x * (0.3 + 0.7 * level); // day behind the fans
    if (glow.y < 3.5) { // a vessel: what one sees on the way through the liquid
      vec3 rd = normalize(p - from);
      vec2 out2 = normalize(vN.xz);
      vec2 mid = p.xz - out2 * ${TANK.toFixed(1)};
      vec3 e = refract(rd, normalize(vec3(out2.x, 0.0, out2.y)), 0.76);
      float way = 2.0 * ${TANK.toFixed(1)} * max(0.05, -dot(normalize(e.xz + 0.0001), out2)) / max(0.2, length(e.xz));
      float own = n1(floor(mid * 0.1 + 0.5));
      float up = (p.y - ${(F + 20).toFixed(1)}) / 104.0;
      vec3 c = hue * (0.10 + 0.55 * way / ${(2 * TANK).toFixed(1)}) * (0.35 + 0.9 * exp(-up * 2.2) + 0.5 * exp(-(1.0 - up) * 7.0));
      c *= 0.7 + 0.6 * waves(vec2(uv.x * 2.0 + p.x * 0.03, p.y * 0.035 - time * 0.09));
      // a steel ball that nothing holds
      vec3 b = vec3(mid.x, ${(F + 66).toFixed(1)} + 9.0 * sin(time * 0.35 + own * 6.0), mid.y) - p;
      float along1 = dot(b, e);
      float off2 = dot(b, b) - along1 * along1;
      const float R2 = 64.0;
      if (off2 < R2) {
        vec3 n = normalize(e * (along1 - sqrt(R2 - off2)) - b);
        vec3 r = reflect(e, n);
        float rim = 1.0 - clamp(-dot(n, e), 0.0, 1.0);
        float lamp1 = dot(r, normalize(vec3(out2.x - 0.5 * out2.y, 1.9, out2.y + 0.5 * out2.x)));
        c = mix(hue, vec3(0.75), 0.25) * (0.07 + 0.62 * smoothstep(0.02, 0.9, r.y) + 0.34 * smoothstep(-0.12, -0.8, r.y) + 0.4 * rim * rim) + vec3(1.0, 1.05, 1.0) * (1.3 * smoothstep(0.972, 0.980, lamp1) + 0.25 * smoothstep(0.80, 0.97, lamp1));
      }
      for (int i = 0; i < 3; i++) { // bubbles, in three layers
        float f = float(i);
        vec2 q = vec2(uv.x * (3.0 + f) + dot(e.xz, vec2(out2.y, -out2.x)) * f * 2.0, (p.y * (0.09 + 0.03 * f)) - time * (0.5 + 0.22 * f));
        vec2 cell = floor(q);
        float n = n1(cell + f * 31.0 + own * 9.0);
        vec2 d = fract(q) - 0.5 - 0.3 * vec2(sin(time * 1.3 + n * 30.0), n - 0.5);
        float r = 0.08 + 0.15 * n;
        float l = length(d);
        if (n > 0.45) c += hue * (smoothstep(r, r * 0.8, l) * smoothstep(r * 0.45, r * 0.95, l) * 0.9 + smoothstep(0.05, 0.0, length(d - r * 0.4)) * 1.6) * (0.9 - 0.2 * f);
      }
      return c * glow.x * (0.35 + 0.65 * level);
    }
    if (glow.y > 5.9) { // the glass of a flask: what glows in it shines out at its edges, at its lip and just above the liquid
      float lip = smoothstep(0.7, 0.9, normalize(vN).y);
      return hue * glow.x * (0.05 + 0.6 * lip + (1.0 - lip) * 0.6 * exp(-9.0 * max(uv.y, 0.0)) + 0.7 * pow(1.0 - facing, 2.5));
    }
    if (glow.y > 4.5) { // what is in it: light collects at its foot, and bubbles rise
      float h = max(0.0, uv.y * 10.0 - 40.0 * fract(glow.y)); // cm above its foot
      vec2 q = vec2(uv.x * 4.0, h * 0.45 - time * 0.4);
      float n = n1(floor(q));
      float l = length(fract(q) - 0.5 - 0.25 * vec2(sin(n * 40.0), n - 0.5));
      float r = 0.10 + 0.14 * n;
      float ring1 = n > 0.45 ? smoothstep(r, r * 0.8, l) * smoothstep(r * 0.4, r * 0.95, l) : 0.0;
      return hue * glow.x * (0.12 + 0.62 * exp(-0.38 * h) + 0.42 * pow(facing, 2.5) * (0.4 + 0.6 * waves(p.xz * 0.35 + p.y * 0.2 + time * 0.12)) + 0.35 * smoothstep(0.25, 0.0, facing) + 0.55 * ring1);
    }
    // a round screen: a line that wanders
    vec2 q = uv / 1.32;
    float wave1 = 0.42 * sin(q.x * 9.0 + time * 1.7) * cos(q.x * 2.1 - time * 0.6) + 0.12 * sin(q.x * 31.0 + time * 4.0);
    float line1 = 0.03 / (0.02 + abs(q.y - wave1));
    float net = 0.10 * smoothstep(0.90, 0.96, max(fract(q.x * 4.0), fract(q.y * 4.0)));
    return hue * glow.x * (0.07 + 0.55 * min(line1, 2.2) + net) * smoothstep(1.0, 0.9, length(q)) * (0.8 + 0.2 * q.y);
  }`,
  ground: 'vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }',
  sun: `
  vec3 sunlight(vec3 p) {
    float t = (p.z - low.z) / sunTo.z;
    return t < 0.0 ? vec3(0.0) : vec3(fans(p.xy - sunTo.xy * t, 0.6 + t * 0.008));
  }
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.xy / sunTo.z;
    vec2 q = o.xy - lean * (o.z - low.z);
    vec2 dq = d.xy - lean * d.z;
    float sum = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 c = i == 0 ? vec2(${FANS[0].map((x) => x.toFixed(1)).join(', ')}) : vec2(${FANS[1].map((x) => x.toFixed(1)).join(', ')});
      vec2 s = through(q - c, dq, ${FAN.toFixed(1)}, far);
      if (s.y <= s.x) continue;
      vec2 a = q + dq * mix(s.x, s.y, 0.3);
      vec2 b = q + dq * mix(s.x, s.y, 0.7);
      sum += (s.y - s.x) * (0.3 + 0.6 * (fans(a, 6.0) + fans(b, 6.0))) * exp(-(o.z + d.z * 0.5 * (s.x + s.y) - low.z) * 0.004);
    }
    return vec3(sum);
  }`,
};

const extra = {
  /** Glazed tiles, laid like bricks. */
  tiles: {
    tile: 80, tones: ['#a9b2ab', '#dcdfd6', '#2a302e', '#efefe6'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec3 c = blocks(p, vec2(20.0, 10.0), vec2(4.0, 8.0), 0.0, 0.5);
      float fine = rough5(p / 4.0, vec2(20.0));
      float up = smoothstep(0.15, 0.7, c.x);
      float dirt = rough5(p / 20.0, vec2(4.0));
      s.high = 0.3 * up + 0.05 * (c.y - 0.5) * p.x * 0.02 + 0.02 * fine;
      s.col = mix(tones[0], tones[1], 0.2 + 0.7 * c.z) * (0.88 + 0.2 * fine);
      s.col = mix(tones[2], s.col, up);
      s.col *= 0.55 + 0.7 * smoothstep(0.25, 0.6, dirt);
      s.rough = mix(0.85, 0.14 + 0.14 * dirt, up);
      s.metal = 0.0;
    }`,
  },
  /** Copper wire, wound close. The turns run along x. */
  winding: {
    tile: 10, tones: ['#7a3312', '#d9752c', '#200c05', '#ffc08a'],
    glsl: `void make(vec2 p, out Stuff s) {
      float y = fract(p.y / 0.8333) * 2.0 - 1.0;
      float up = sqrt(max(0.0, 1.0 - y * y));
      s.high = 0.42 * up;
      s.col = mix(tones[2], mix(tones[0], tones[1], 0.5 + 0.5 * h1(floor(p.y / 0.8333))), up);
      s.rough = 0.3 + 0.1 * rough5(p / 2.0, vec2(5.0));
      s.metal = up;
    }`,
  },
};

export default {
  size,
  floor,
  glsl,
  sun: { to: [0.10, -0.76, 0.64], k: 2.1, color: '#e4f2ff', air: 0.8 },
  skins: Object.entries({
    tiles: extra.tiles, plates: SURFACES.plates(), winding: extra.winding, steel: SURFACES.brass(['#5a6066', '#a9b2ba', '#23282c', '#dfe8ee']), copper: SURFACES.brass(['#6e3216', '#cf7a3c', '#1d2a22', '#ffb888']),
    iron: SURFACES.iron(['#15181a', '#353c40', '#3a2a1e', '#7c868c']), smooth: SURFACES.smooth(['#c8c8c8', '#ffffff', '#b0b0b0', '#ffffff']), wood: SURFACES.oak(['#20140c', '#4a3020', '#0c0705', '#6e4a30']),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#fff0dc',
  accent: '#37ff9c',
  above: '#222c30',
  below: '#101413',
  mist: '#070b0c',
  cord: '#5a6062',
  dust: '#dffff0',
  haze: 0.28,
  sky: 4.5,

  build({ S, look, hang, loose, lamp, move, arc, onMachine }) {
    const rnd = dice(51);
    const [steel, copper, iron, wood] = ['steel', 'copper', 'iron', 'wood'].map((skin) => ({ skin }));
    const paint = (color, more) => ({ skin: 'smooth', color, rough: 0.6, relief: 0.4, ...more });
    const lay = (pieces, m = null) => { for (const [g, look1, own] of pieces) S.add(g, look1, own && m ? m.clone().multiply(own) : own || m); };
    const tall = size.top - F;
    const DADO = 120;

    // walls: glazed tiles below, riveted steel above, the back one with the holes for the fans
    const tile = { skin: 'tiles', color: look.walls || '#ffffff' };
    const inner = { ...size, x: size.x - 4, back: size.back + 4, front: size.front - 4 };
    around(size, (w, h, side) => (side === 'back' ? wall(1, 1, 1) : wall(w, h, 18)), (g, m, side) => { if (side !== 'back') S.add(g, { skin: 'plates' }, m); });
    const back = new THREE.Shape([[-172, F - 4], [172, F - 4], [172, size.top + 4], [-172, size.top + 4]].map((p) => new THREE.Vector2(...p)));
    back.holes = FANS.map(([x, y]) => new THREE.Path().absarc(x, y, FAN + 1, 0, 6.2832, false));
    S.add(plate(back, 10, { round: 0.4, steps: 1, seg: 40 }).rotateX(Math.PI / 2), { skin: 'plates' }, at(0, 0, size.back - 10));
    around(inner, (w) => wall(w, DADO, 15), (g, m) => S.add(g, tile, m));
    around(inner, (w) => box(w, 6, 5, 1.6), (g, m) => S.add(g, { ...tile, color: '#2f6f63', rough: 0.8 }, m.clone().multiply(at(0, DADO + 2, 0))));
    around(inner, (w) => box(w, 9, 4, 1), (g, m) => S.add(g, { ...tile, color: '#2f6f63' }, m.clone().multiply(at(0, 4.5, 0))));
    S.add(ceiling(size), { skin: 'plates', color: '#8a9490' });
    for (const [x, y] of FANS) {
      S.add(disc(FAN + 4, 0.4, 0.1).rotateX(Math.PI / 2), paint('#d8ffe8', { glow: [1.7, 2], bare: true }), at(x, y, size.back - 22));
      S.add(turned([[FAN, -4], [FAN + 7, -4, 1], [FAN + 7, 3, 1.4], [FAN + 1, 4.5, 1], [FAN, 3], [FAN, -4]], { seg: 72 }).rotateX(Math.PI / 2), iron, at(x, y, size.back));
      for (const r of [10, 18, 26]) S.add(ring(r, 0.5, 6, 48).rotateX(Math.PI / 2), steel, at(x, y, size.back + 3));
      for (let i = 0; i < 6; i++) S.add(rod([v3(0, 0, 0), v3((FAN + 3) * Math.cos(i * 1.0472), (FAN + 3) * Math.sin(i * 1.0472), 0)], 0.7, { seg: 6 }), steel, at(x, y, size.back + 3));
    }
    const blade = () => plate(new THREE.Shape(Array.from({ length: 13 }, (_, i) => { const r = 6 + 27 * (i / 12); const a = -0.3 * (r / FAN) * 1.57 + 0.42; return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)); }).concat(Array.from({ length: 13 }, (_, i) => { const r = 33 - 27 * (i / 12); const a = -0.3 * (r / FAN) * 1.57 + 1.15; return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)); }))), 0.8, { round: 0.2, steps: 1 }).rotateX(Math.PI / 2);
    const seen = { ...iron, glow: [0.0001, 0] }; // a hint, because from above a floor mirrors only what glows, and one is to see them turn
    FANS.forEach(([x, y], n) => move([...[0, 1, 2, 3].map((i) => [blade().rotateZ(i * Math.PI / 2), seen]), [turned([[0, -3], [6.4, -3, 1], [6.4, 3, 2], [0, 4.4]], { seg: 32 }).rotateX(Math.PI / 2), seen]], (w, q, t) => {
      const a = -t * (n ? -0.42 : 0.55);
      w.set(x, y, size.back - 7, 1);
      q.set(0, 0, Math.sin(a / 2), Math.cos(a / 2));
    }));

    // the coils: copper wire around a tall drum, a hollow ring on top, and what jumps from there to the rod beside it
    const coil = (x, z, h, side) => {
      const m = at(x, F, z);
      lay([
        [turned([[0, 0], [31, 0, 1], [31, 6, 1], [27, 8, 1], [27, 26, 1], [31, 28, 1], [31, 33, 1.4], [0, 33]], { seg: 64, flutes: { n: 16, deep: 0.8, from: 8, to: 26 } }), wood],
        ...[0, 1, 2, 3, 4].map((i) => [ring(18 + i * 2.6, 0.95, 10, 56), copper, at(0, 36 + i * 1.5, 0)]),
        ...[0, 1, 2, 3].map((i) => [box(3, 9, 16, 0.6), wood, at(24 * Math.cos(i * 1.5708 + 0.4), 38, 24 * Math.sin(i * 1.5708 + 0.4), [0, -i * 1.5708 - 0.4 + 1.5708, 0])]),
        [turned([[0, 33], [11.6, 33, 0.6], [11.6, 40, 0.4], [10.4, 41, 0.3], [0, 41]], { seg: 48 }), wood],
        [turned([[0, 41], [10, 41], [10, h - 8], [0, h - 8]], { seg: 48, round: 0 }), { skin: 'winding' }],
        [turned([[0, h - 9], [11.4, h - 9, 0.4], [11.4, h - 3, 0.6], [4, h - 2, 0.6], [4, h + 4], [0, h + 4]], { seg: 40 }), steel],
        [turned(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 6.2832 - 1.5708; return [16 + 7.4 * Math.cos(a), h + 9 + 7.4 * Math.sin(a), 0]; }), { seg: 72, round: 0 }), steel],
        [turned([[0, h + 5], [17, h + 5, 0.4], [17, h + 6, 0.4], [0, h + 7]], { seg: 40 }), steel],
      ], m);
      const post = x + side * 45;
      lay([
        [turned([[0, 0], [11, 0, 0.8], [11, 4, 1.2], [3, 7, 2], [2, 12, 1], [2, h - 22], [0, h - 22]], { seg: 32 }), iron],
        ...[0, 1, 2, 3, 4].map((i) => [turned([[0, 0], [5.6, 0, 0.5], [6, 1.4, 0.8], [3, 3.4, 0.8], [3, 5], [0, 5]], { seg: 32 }), paint('#7a3a22', { rough: 0.3 }), at(0, h - 48 + i * 5, 0)]),
        [ball(5.4, 32), copper, at(0, h - 18, 0)],
      ], at(post, F, z + 18));
      arc({ from: [x + side * 20, F + h + 12, z + 7], to: [post, F + h - 14, z + 18], color: '#9fb4ff' });
      return [x + side * 34, F + h, z + 14];
    };
    const spark = coil(-104, -84, 142, -1);
    lamp({ at: spark, k: 0.85, size: 8, color: '#93adff', arc: 0 });

    // vessels with something in them
    const liquid = look.accent.clone();
    [[70, -112, 0], [108, -104, -0.06], [142, -78, 0.09]].forEach(([x, z, turn], i) => {
      lay([
        [turned([[0, 0], [21, 0, 1], [21, 5, 1.4], [18.6, 7, 1], [18.6, 15, 1], [20.4, 17, 0.8], [20.4, 21, 1], [0, 21]], { seg: 56, flutes: { n: 12, deep: 0.7, from: 7, to: 15 } }), steel],
        [turned([[TANK, 20], [TANK, 126]], { seg: 64, round: 0 }), { skin: 'smooth', color: liquid.clone().offsetHSL(turn * 1.4, 0, 0), glow: [1.05, 3], rough: 0.12, relief: 0, bare: true }],
        [turned([[0, 125], [20.4, 125, 1], [20.4, 130, 1], [18, 132, 1], [17, 140, 4], [8, 146, 3], [4.4, 147, 0.6], [4.4, 156, 0.6], [0, 156]], { seg: 56 }), steel],
        ...[0, 1, 2, 3].map((k) => { const a = k * 1.5708 + 0.785 + i; return [rod([v3(18.6 * Math.cos(a), 19, 18.6 * Math.sin(a)), v3(18.6 * Math.cos(a), 127, 18.6 * Math.sin(a))], 0.9, { seg: 10 }), copper]; }),
        [rod([v3(0, 154, 0), v3(0, 176, 0), v3(4, 178, -(z - size.back) + 4)], 3, { seg: 14, bend: 9 }), copper],
        [disc(3.6, 2.2, 0.5).rotateX(Math.PI / 2), { ...steel }, at(0, 11, 18)], [disc(2.7, 0.4, 0.1).rotateX(Math.PI / 2), paint('#ff6a3a', { glow: [1.8, 1.05 + 0.13 * i], bare: true }), at(0, 11, 20.2)],
      ], at(x, F, z));
    });
    lamp({ at: [112, -6, -78], k: 0.5, size: 34, color: liquid });
    onMachine({ color: '#93adff', k: 1.3, arc: 0 }, { color: liquid, k: 1.3 }); // the spark, and the vessels

    // pipes along the walls, with valves and dials
    const pipe = (pts, r, look1) => S.add(rod(pts.map((p) => v3(...p)), r, { seg: 14, bend: r * 3 }), look1);
    pipe([[-161 + 6, 78, 220], [-155, 78, -141], [-58, 78, -141], [-58, 210, -141]], 4.2, copper);
    pipe([[-153, 64, 220], [-153, 64, -139], [-70, 64, -139], [-70, F, -139]], 3, steel);
    pipe([[153, 88, 220], [153, 88, -141], [44, 88, -141], [44, 210, -141]], 4.6, iron);
    for (let z = -120; z < 210; z += 46) { S.add(turned([[4, -2], [5.8, -2, 0.5], [5.8, 2, 0.5], [4, 2]], { seg: 28 }).rotateX(Math.PI / 2), steel, at(-155, 78, z)); S.add(turned([[4, -2], [6.4, -2, 0.5], [6.4, 2, 0.5], [4, 2]], { seg: 28 }).rotateX(Math.PI / 2), steel, at(153, 88, z)); }
    for (const [x, y, z, turn, color] of [[-146, 64, -28, Math.PI / 2, '#b8301f'], [-146, 78, 52, Math.PI / 2, '#c89a20'], [145, 88, 10, -Math.PI / 2, '#b8301f']]) {
      lay([[rod([v3(0, 0, -8), v3(0, 0, 3)], 1.3, { seg: 10 }), steel], [ring(9, 1.1, 10, 40).rotateX(Math.PI / 2), paint(color), at(0, 0, 3)], ...[0, 1, 2].map((i) => [rod([v3(-9 * Math.cos(i * 1.047), -9 * Math.sin(i * 1.047), 0), v3(9 * Math.cos(i * 1.047), 9 * Math.sin(i * 1.047), 0)], 0.7, { seg: 8 }), paint(color), at(0, 0, 3)]), [ball(2, 16), steel, at(0, 0, 3.4)]], at(x, y, z, [0, turn, 0]));
    }

    // the control desk on the left
    const desk = at(-128, F, 14, [0, 1.25, 0]);
    lay([
      [box(98, 62, 34, 1.6), { skin: 'plates', color: '#c4d4cc', scale: 0.8 }, at(0, 33, 0)], [box(104, 5, 40, 1.6), steel, at(0, 65, 0)], [box(100, 7, 38, 1), iron, at(0, 3.5, 0)],
      [box(98, 44, 9, 1.6), { skin: 'plates', color: '#c4d4cc', scale: 0.5 }, at(0, 86, -9, [-0.42, 0, 0])],
      ...[-34, 0].flatMap((x) => [[turned([[13, 0], [15.6, 0, 0.6], [15.6, 2.6, 0.8], [13, 2.6, 0.5], [13, 0]], { seg: 48 }), steel, at(x, 88, -5.6, [Math.PI / 2 - 0.42, 0, 0])], [disc(13.2, 0.8, 0.3).rotateX(Math.PI / 2), { skin: 'smooth', color: x ? look.accent : '#7ad8ff', glow: [1.1, 4], raw: true, relief: 0, bare: true }, at(x, 87.8, -5.2, [-0.42, 0, 0])]]),
      ...Array.from({ length: 15 }, (_, i) => [turned([[0, 0], [1.5, 0, 0.3], [1.5, 1, 0.5], [0, 1.6]], { seg: 16 }), paint(['#ff5a3a', '#ffd04a', '#5aff8a', '#5ab8ff', '#ffffff'][(i * 3) % 5], { glow: [1.5, 1 + ((i * 7) % 15) / 32], bare: true }), at(23 + (i % 5) * 5.6, 98 - Math.floor(i / 5) * 8, -9.3 + Math.floor(i / 5) * 3.6, [Math.PI / 2 - 0.42, 0, 0])]),
      ...[-40, -30, -20, -10].map((x, i) => [rod([v3(x, 67, 6), v3(x, 77, 8 + (i % 2) * -5)], 0.8, { seg: 8 }), steel]), ...[-40, -30, -20, -10].map((x, i) => [ball(2, 16), paint(i % 2 ? '#b8301f' : '#1c1c1c', { rough: 0.3 }), at(x, 78, 8 + (i % 2) * -5)]),
      [turned([[0, 0], [6, 0, 0.5], [6, 2, 0.6], [4.6, 3, 0.6], [4.6, 5, 0.8], [0, 5.6]], { seg: 32, flutes: { n: 16, deep: 0.3, from: 2.6, to: 6 } }), iron, at(26, 67, 4)],
      [turned([[0, 0], [7.4, 0, 0.4], [7, 2, 1], [0, 3.4]], { seg: 40 }), paint('#c22a1c', { rough: 0.3 }), at(7, 67.4, 5)],
    ], desk);

    // the bench on the right: flasks, a burner, a rack
    const bench = at(122, F, 16, [0, -1.42, 0]);
    const filled = (color, r) => paint(new THREE.Color(color).multiplyScalar(0.55), { glow: [1.7, 5 + r / 40], rough: 0.12, relief: 0, raw: true });
    const glass = (color) => paint(new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(0.14), { glow: [3.4, 6], rough: 0.08, relief: 0, raw: true });
    lay([
      [box(116, 5, 48, 1), steel, at(0, 68, 0)], [box(112, 3, 44, 0.6), steel, at(0, 18, 0)], ...[-1, 1].flatMap((s) => [-1, 1].map((e) => [box(5, 67, 5, 0.8), steel, at(s * 54, 33, e * 20)])),
      [box(34, 30, 26, 1.2), { skin: 'plates', color: '#a8bcb4', scale: 0.4 }, at(-30, 35, 0)], [box(24, 20, 30, 1), wood, at(18, 30, 0)],
      [turned([[0, 0], [6, 0, 0.6], [6, 1.6, 0.6], [1.7, 3.4, 1], [1.7, 13, 0.3], [2.1, 13.4, 0.3], [2.1, 16, 0.3], [0, 16]], { seg: 28 }), copper, at(-42, 70.4, -6)],
      [turned([[0, 0], [1.4, 0.4, 0.4], [1.9, 3, 1.6], [0.3, 9, 1], [0, 9.6]], { seg: 20 }), paint('#5aa0ff', { glow: [1.6, 2], bare: true }), at(-42, 86.6, -6)],
      [rod([v3(-52, 70, -10), v3(-52, 104, -10)], 0.8, { seg: 10 }), steel], [rod([v3(-52, 98, -10), v3(-46, 98, -6)], 0.6, { seg: 8 }), steel], [ring(5, 0.5, 8, 32), steel, at(-42, 98, -6)],
      [box(28, 1.4, 7, 0.4), wood, at(8, 82, -14)], [box(28, 1.4, 7, 0.4), wood, at(8, 72, -14)], ...[-1, 1].map((s) => [box(1.4, 14, 7, 0.4), wood, at(8 + s * 13.6, 77, -14)]),
      ...['#ff7a4a', '#5affc0', '#ffd45a', '#8a7aff', '#5ad0ff'].flatMap((color, i) => {
        const full = 11 + (i * 3) % 5 * 0.6;
        return [[turned([[0, 0], [1.3, 0.2, 0.8], [1.5, 3], [1.5, full, 0.1], [0, full]], { seg: 18 }), filled(color, 1.5)], [turned([[1.5, full], [1.5, 15, 0.2], [1.9, 15.4, 0.2], [1.2, 15.4, 0.1], [1.2, full]], { seg: 18 }), glass(color)]]
          .map((o) => [...o, at(-3 + i * 5.4, 73, -14)]);
      }),
    ], bench);
    const on = (x, z) => v3(x, 70.6, z).applyMatrix4(bench).toArray();
    const flask = (color, r, h, fill) => [
      [turned([[0, 0], [r, 0, 0.8], [r * (1 - 0.7 * fill), h * 0.72 * fill, 0.1], [0, h * 0.72 * fill]], { seg: 40 }), filled(color, r)],
      [turned([[r * (1 - 0.7 * fill), h * 0.72 * fill], [r * 0.3, h * 0.72, 1.4], [r * 0.3, h * 0.96, 0.2], [r * 0.42, h, 0.2], [r * 0.24, h, 0.1], [r * 0.24, h * 0.7]], { seg: 40 }), glass(color)],
    ];
    [[-42, -6, '#ff8a3a', 5, 12, 0.6, 28.6], [-14, 8, '#4dffb0', 8.4, 23, 0.55], [2, 12, '#ff5a8a', 6.4, 17, 0.7], [26, 2, '#7a8cff', 9, 25, 0.4], [44, -8, '#ffd04a', 7, 19, 0.62], [38, 14, '#4dd0ff', 5.4, 14, 0.5]].forEach(([x, z, color, r, h, fill, up = 0]) => {
      const p = on(x, z);
      loose({ at: [p[0], p[1] + up, p[2]], pieces: flask(color, r, h, fill), r, high: h / 2 });
    });
    const p = on(10, 4);
    loose({ at: p, turn: [0, 0.4, 0], pieces: [[box(2.2, 0.9, 20, 0.4), steel, at(0, 0.5, 0)], [turned([[2.4, 0], [4.2, 0, 0.3], [4.2, 1.2, 0.3], [2.4, 1.2, 0.2], [2.4, 0]], { seg: 6, round: 0.1 }), steel, at(0, 0, 12)], [turned([[1.8, 0], [3.4, 0, 0.3], [3.4, 1.2, 0.3], [1.8, 1.2, 0.2], [1.8, 0]], { seg: 24 }), steel, at(0, 0, -12)]], r: 10, high: 0.6 });
    loose({ at: [86, F, 58], turn: [0, 0.7, 0], pieces: [
      [turned([[0, 52], [15, 52, 0.8], [15.6, 54, 0.8], [14, 56, 1], [0, 56]], { seg: 40 }), wood], [rod([v3(0, 12, 0), v3(0, 53, 0)], 1.8, { seg: 12 }), steel], [ring(13, 0.9, 8, 40), steel, at(0, 18, 0)],
      ...[0, 1, 2, 3].map((i) => [rod([v3(0, 14, 0), v3(10 * Math.cos(i * 1.571), 10, 10 * Math.sin(i * 1.571)), v3(17 * Math.cos(i * 1.571), 1, 17 * Math.sin(i * 1.571))], 1.4, { seg: 10, bend: 5 }), steel]),
    ], r: 18, high: 28 });
    loose({ at: [-84, F, 56], turn: [0, 0.3, 0], pieces: [[box(26, 18, 20, 1), { skin: 'plates', color: '#c8a050', scale: 0.3 }, at(0, 9, 0)], [box(27, 3, 21, 0.8), iron, at(0, 18, 0)], [rod([v3(-6, 19, 0), v3(-6, 24, 0), v3(6, 24, 0), v3(6, 19, 0)], 0.8, { seg: 8, bend: 2 }), iron]], r: 15, high: 12 });

    // long lamps on chains
    for (const [x, z, cord] of [[-88, -8, 96], [90, -18, 92]]) {
      const h = hang({ at: [x, size.top - 3, z], cord, high: 16, r: 30, pieces: [
        ...[-1, 1].map((s) => [rod([v3(0, 0, 0), v3(0, -9, s * 24)], 0.4, { seg: 6 }), steel]),
        [plate(new THREE.Shape([[-11, -14], [-9.6, -14], [-4, -8.6], [4, -8.6], [9.6, -14], [11, -14], [5, -7], [-5, -7]].map((q) => new THREE.Vector2(...q))), 64, { round: 0.3, steps: 1 }).rotateX(Math.PI / 2).translate(0, 0, -32), paint('#e4ece6', { rough: 0.5 })],
        ...[-3.4, 3.4].map((s) => [rod([v3(s, -11.4, -29), v3(s, -11.4, 29)], 1.5, { seg: 14 }), paint(look.light, { glow: [2.6, 0] })]),
      ] });
      lamp({ on: h, low: 14, k: 1.05, size: 26, cone: 0.05, color: look.light });
    }
    for (let i = 0; i < 9; i++) S.add(rod([v3(-161, 40 - i * 13, 118 + i * 3), v3(-150, 34 - i * 13, 116 + i * 3)], 1, { seg: 8 }), steel); // rungs of a ladder that nobody has finished
    S.add(rod([v3(-104, F + 40, -84), v3(-70, F + 6, -96), v3(-58, F + 2, -60), v3(-90, F + 2, -20), v3(-122, F + 3, 0)], 1.6, { seg: 10, smooth: true, per: 0.4 }), paint('#1a1a1a')); // the cable from the desk to the coil
    S.add(turned([[0, 0], [7 + rnd(), 0, 0.5], [7, 1, 0.5], [0, 1]], { seg: 30 }), iron, along([-122, F + 1, 0], [-122, F + 9, 0]));
  },
  /** On the bar: a hexagon nut and a small flask that glows. */
  bar: (view, look) => {
    const { turned } = fine;
    const steel = view.mat({ color: '#9aa4aa', metalness: 1, roughness: 0.35 }, {}, 'brushed');
    const glass = view.mat({ color: '#c8dcd8', roughness: 0.1 });
    const glow = view.mat({ color: '#' + look.accent.getHexString(), emissive: '#' + look.accent.getHexString(), emissiveIntensity: 0.9, roughness: 0.2 });
    return [
      { x: -21, r: 1.4, high: 0.5, turn: [0, 0.3, 0], pieces: [[turned([[0.72, -0.5], [1.4, -0.5, 0.16], [1.4, 0.5, 0.16], [0.72, 0.5, 0.05], [0.72, -0.5, 0.05]], { seg: 6, round: 0.05 }), steel]] },
      { x: 21, r: 1.2, high: 1.6, pieces: [[turned([[0, -1.6], [1.15, -1.6, 0.2], [0.72, -0.2, 0.05], [0, -0.2]], { seg: 32 }), glow], [turned([[0.72, -0.2], [0.32, 0.7, 0.3], [0.32, 1.4, 0.05], [0.46, 1.6, 0.05], [0.24, 1.6, 0.04], [0.24, 0.7]], { seg: 32 }), glass]] },
    ];
  },
};
