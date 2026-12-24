// A smithy in a mountain: a hearth, a runnel of molten metal beside the machine, an anvil, chains and lanterns.
import { noise3 } from '../pbr.js';
import { rock } from '../detail.js';
import { GROUND } from './shell.js';
import { SURFACES, around, at, barrel, box, ceiling, crate, dice, disc, fine, lantern, rod, tapered, turned, v3, wall } from './props.js';

const size = { x: 165, back: -150, front: 230, top: 190 };
const RUN = -70; // x of the runnel
const F = GROUND;

const floor = {
  tones: ['#19181a', '#58544f', '#0d0c0d', '#7a7066'],
  glsl: `void make(vec2 p, out Stuff s) {
    vec2 big = vec2(400.0);
    vec2 w = p + (vec2(rough5(p / 22.0 + 50.0, big), rough5(p / 22.0 + 71.0, big)) - 0.48) * 5.0;
    vec3 c = blocks(w + 500.0, vec2(58.0, 41.0), vec2(999.0), 0.5, 5.0);
    float fine = rough5(p / 4.0 + 90.0, big);
    float worn = smoothstep(0.35, 0.65, rough5(p / 50.0 + 20.0, big));
    float up = smoothstep(0.3, 3.0, c.x + 1.2 * (fine - 0.5));
    s.high = 1.8 * up + 0.8 * (c.y - 0.5) * up + 0.55 * fine * (1.0 - 0.6 * worn) + 0.7 * rough5(p / 15.0 + 30.0, big);
    s.col = mix(tones[0], tones[1], clamp(0.2 + 0.55 * c.z + 0.9 * (fine - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.4 * worn * c.y);
    float soot = smoothstep(0.42, 0.72, rough5(p / 33.0 + 7.0, big));
    s.col *= 1.0 - 0.6 * soot;
    s.col = mix(tones[2], s.col, 0.12 + 0.88 * up);
    s.rough = mix(0.9, mix(0.62, 0.3, worn), up);
    s.metal = 0.0;
    // the bed of the runnel
    float run = smoothstep(9.0, 8.0, abs(p.x - ${RUN.toFixed(1)})) * smoothstep(-52.0, -50.0, p.y);
    s.high = mix(s.high, -3.0, run);
    s.col = mix(s.col, vec3(0.01), run);
    s.rough = mix(s.rough, 0.7, run);
  }`,
  paint: { relief: 1 },
};

const glsl = {
  help: `
  /** What metal of this heat glows like: 0 black, 0.4 dark red, 0.7 orange, 1 nearly white (if the accent is that of a fire). */
  vec3 heat(float k) {
    vec3 c = mix(accent * mix(0.05, 0.55, smoothstep(0.1, 0.45, k)), hot * 1.1, smoothstep(0.4, 0.72, k));
    return mix(c, hottest, smoothstep(0.7, 1.0, k)) * smoothstep(0.0, 0.3, k);
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x;
    if (glow.y < 1.5) return hue * glow.x * level * (0.5 + 0.7 * facing); // a flame behind glass
    if (glow.y > 3.5) { // firebrick, red hot where it touches the melt
      float off = max(abs(p.x - ${RUN.toFixed(1)}) - 9.0, 0.0) + 0.2 * max(p.y - ${F.toFixed(1)}, 0.0);
      return heat(0.68 * exp(-0.36 * off) * (0.62 + 0.38 * groove) * (0.7 + 0.6 * waves(p.xz * 0.22 + p.y * 0.1))) * glow.x;
    }
    if (glow.y > 2.5) return heat(0.52 + 0.3 * waves(p.xz * 0.12 + time * 0.2)) * glow.x; // the bed of embers
    // coals: ash on top, the fire breathes in the gaps between them
    float draught = waves(p.xz * 0.06 + vec2(time * 0.21, -time * 0.13));
    float k = smoothstep(0.62, -0.25, normalize(vN).y + 0.7 * (waves(p.xz * 0.4 + p.y * 0.3) - 0.5));
    return heat(clamp(k * (0.35 + 0.95 * draught), 0.0, 1.0)) * glow.x;
  }`,
  ground: `
  /** Plates of slag that float on the melt: how far the nearest gap between two of them is. */
  float slag(vec2 p) {
    vec2 i = floor(p);
    float one = 9.0;
    float two = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(float(x), float(y));
      vec2 d = c + 0.2 + 0.6 * vec2(n1(c), n1(c + 7.7)) - p;
      float l = dot(d, d);
      if (l < one) { two = one; one = l; } else if (l < two) two = l;
    }
    return sqrt(two) - sqrt(one);
  }
  vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) {
    float x = p.x - ${RUN.toFixed(1)};
    if (abs(x) > 95.0) return vec3(0.0);
    float end = 50.0;
    float in2 = smoothstep(9.0, 7.8, abs(x)) * smoothstep(end + 1.0, end - 1.0, p.z);
    // light of the melt on the stones: a glowing line that ends at \`end\`
    float h = 4.0;
    float d2 = x * x + h * h;
    float s = end - p.z;
    float e = 16.0 * h / d2 * (s / sqrt(d2 + s * s) + 1.0) + 4.0 * h / (d2 + 500.0);
    vec3 sum = paint * mix(accent, hot, 0.12) * e * (0.25 + 0.75 * smoothstep(-0.5, 0.7, n.x * -sign(x) + n.y - 0.6)) * (1.0 - in2);
    if (in2 > 0.0) {
      float flow = time * 0.11 * (1.0 - 0.010 * x * x);
      vec2 q = vec2(x * 0.13, p.z * 0.075 - flow);
      q += 0.35 * vec2(waves(q * 2.0), waves(q * 2.0 + 9.0));
      float gap = slag(q);
      float hot = waves(vec2(x * 0.05, p.z * 0.02 - flow * 0.4) + 3.0);
      float open = smoothstep(0.52, 0.72, hot); // here the melt is bare
      float skin = smoothstep(0.02, 0.17 + 0.12 * open, gap) * (1.0 - 0.8 * open);
      float k = mix(1.0, 0.06 + 0.34 * hot + 0.25 * smoothstep(0.35, 0.05, gap), skin) * mix(0.72, 1.0, smoothstep(8.2, 3.0, abs(x)));
      k *= 1.0 - 0.45 * smoothstep(0.45, 0.8, waves(q * 6.0)) * skin;
      k -= 0.10 * waves(vec2(x * 0.5, p.z * 0.12 - flow * 3.0)) * open;
      sum += in2 * (heat(clamp(k, 0.0, 1.0)) * 1.25 - light);
    }
    return sum;
  }`,
  // moonlight that falls in through a cleft in the rock
  sun: `
  float cleft(vec3 p, float soft) {
    float t = (high.y - p.y) / -sunTo.y;
    vec2 q = p.xz - sunTo.xz * t - vec2(148.0, -98.0);
    float r = length(q * vec2(1.0, 0.62)) - 15.0 - 9.0 * waves(q * 0.09);
    return smoothstep(soft, -soft, r) * step(0.0, t);
  }
  vec3 sunlight(vec3 p) { return vec3(cleft(p, 1.5)); }
  vec3 shaft(vec3 o, vec3 d, float far) {
    vec2 lean = sunTo.xz / sunTo.y;
    const vec2 k = vec2(1.0, 0.62);
    vec2 s = through((o.xz - lean * (o.y - high.y) - vec2(148.0, -98.0)) * k, (d.xz - lean * d.y) * k, 19.5, far);
    if (s.y <= s.x) return vec3(0.0);
    vec3 m = o + d * 0.5 * (s.x + s.y);
    return vec3((s.y - s.x) * (0.4 + 1.1 * waves(vec2(m.x * 0.05 + time * 0.03, m.z * 0.05 + m.y * 0.02))) * smoothstep(-90.0, 30.0, m.y));
  }`,
};

export default {
  size,
  floor,
  glsl,
  skins: Object.entries({ rock: SURFACES.rock(['#17181b', '#54525a', '#211f24', '#7a746e']), ashlar: SURFACES.ashlar(), oak: SURFACES.oak(), iron: SURFACES.iron(), lumps: SURFACES.lumps() }).map(([name, s]) => ({ name, ...s })),
  sun: { to: [-0.25, -0.93, 0.2], k: 1.5, color: '#9db9ff', start: 175 },
  light: '#ffc58c',
  accent: '#ff5a14',
  above: '#262e46',
  below: '#21150f',
  mist: '#090a10',
  cord: '#1b1a1a',
  dust: '#ffd9b0',
  haze: 0.15,
  sky: 4,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const rnd = dice(5);
    const stone = { skin: 'rock', color: look.walls || '#ffffff', relief: 1.2 };
    const block = { skin: 'ashlar', color: look.walls || '#ffffff' };
    const oak = { skin: 'oak' };
    const iron = { skin: 'iron' };
    const coal = { skin: 'lumps' };
    const lay = (pieces, m) => { for (const [g, paint, own] of pieces) S.add(g, paint, own ? m.clone().multiply(own) : m); };

    // the mountain
    const lumpy = (seed) => (x, y) => {
      const foot = Math.max(0, 1 - y / 45); // down there it reaches over the edge of the floor
      return (46 * (noise3(x / 70 + 40, y / 70 + 9, seed) - 0.66) + 17 * (noise3(x / 26 + 60, y / 26 + 20, seed + 4) - 0.5)) * (1 - foot) + 7 * noise3(x / 11 + 90, y / 11 + 30, seed) + foot * (6 + 9 * noise3(x / 26 + 60, 3, seed));
    };
    around(size, (w, h, side) => wall(w + 90, h, 11, lumpy(side.length * 3)), (g, m) => S.add(g, stone, m));
    S.add(ceiling(size), { ...stone, color: '#8a8078' });
    // timber that holds it up
    for (const z of [-118, 10, 140]) {
      for (const s of [-1, 1]) {
        S.add(box(15, 262, 15, 1.4), { ...oak, upright: true }, at(s * 150, F + 131, z, [0, 0, s * 0.02]));
        S.add(box(46, 11, 11, 1), oak, at(s * 132, 158, z, [0, 0, -s * 0.8]));
        S.add(box(17, 5, 17, 0.6), iron, at(s * 150, F + 24, z));
        S.add(box(17, 5, 17, 0.6), iron, at(s * 149, 140, z));
      }
    }
    move([-118, 10, 140].map((z) => [box(330, 16, 16, 1.4), oak, at(0, 181, z)]), (w, q, t, dt, room) => { // not in the way of a camera that is higher up
      w.set(0, 0, 0, room.lofty ? 0 : 1);
      q.set(0, 0, 0, 1);
    });

    // the hearth, in the corner on the left, with a hood over it
    const hearth = at(-116, F, -104);
    lay([
      [box(86, 46, 74, 2.5), block, at(0, 23, 0)],
      [box(94, 8, 82, 2), block, at(0, 48, 0)],
      ...[[0, 37, 90, 8], [0, -37, 90, 8]].map(([x, z, w, d]) => [box(w, 9, d, 2), block, at(x, 55, z)]),
      ...[-41, 41].map((x) => [box(8, 9, 68, 2), block, at(x, 55, 0)]),
      [box(82, 6, 68, 1), { ...coal, color: '#ff8a4a', glow: [1.2, 3], bare: true }, at(0, 50, 0)],
      ...Array.from({ length: 84 }, (_, i) => { const a = i * 2.4; const r = 36 * Math.sqrt((i + 0.5) / 84); return [rock(8 + 5 * rnd(), 6 + 3 * rnd(), 8 + 4 * rnd(), i, { detail: 1 }), { ...coal, glow: [1.25, 2], bare: true }, at(1.05 * r * Math.cos(a), 54 + 7 * (1 - r / 36), 0.88 * r * Math.sin(a), [0.7 * rnd(), rnd() * 6, 0.7 * rnd()])]; }),
      [box(92, 8, 80, 1.5), iron, at(0, 120, 0)],
      [tapered(88, 76, 34, 30, 58), iron, at(0, 124, 0)],
      [box(34, 100, 30, 1), iron, at(0, 230, 0)],
      ...[[-38, -30], [38, -30], [-38, 30], [38, 30]].map(([x, z]) => [rod([v3(x, 58, z), v3(x * 0.98, 120, z * 0.98)], 1.8, { seg: 10 }), iron]),
    ], hearth);
    const fire = look.accent.clone().lerp(look.light, 0.4);
    lamp({ at: [-110, -4, -98], k: 1.5, size: 20, color: fire, own: true, flicker: 0.12 });
    onMachine({ color: fire, k: 1.6, flicker: 0.12 }, { color: '#9db9ff', k: 0.6 }); // the hearth, and the moon

    // the curbs of the runnel, of firebrick, and the mould that it fills
    const brick = { skin: 'ashlar', color: '#ffe2c8', scale: 2, glow: [1, 4] };
    for (let z = -146; z < 44; z += 27) for (const s of [-1, 1]) S.add(box(5, 7, 26.4, 1), brick, at(RUN + s * 11.6, F + 1.4 + rnd(), z + 13, [0, (rnd() - 0.5) * 0.02, 0]));
    S.add(box(28, 7, 5, 1), { ...iron, color: '#c9b8a8' }, at(RUN, F + 2, 53));
    lamp({ at: [RUN, F + 14, -20], k: 0.5, size: 40, color: fire, own: true, flicker: 0.05 });
    // it comes out of the rock through an iron gate
    for (const s of [-1, 1]) S.add(box(8, 44, 12, 1.2), iron, at(RUN + s * 16, F + 20, -140));
    S.add(box(44, 9, 14, 1.4), iron, at(RUN, F + 42, -140));
    S.add(box(26, 24, 3, 0.8), { ...iron, color: '#d0b8a8' }, at(RUN, F + 27, -141));
    for (const x of [-8, 0, 8]) S.add(rod([v3(RUN + x, F + 14, -138.5), v3(RUN + x, F + 60, -138.5)], 1.2, { seg: 8 }), iron);

    // the anvil on its block, and what is needed there
    const anvil = at(100, F, -22, [0, -0.5, 0]);
    lay([
      [turned([[0, 0], [24, 0, 1.5], [21, 6, 4], [19.5, 38, 1.5], [0, 38]], { seg: 36, flutes: { n: 13, deep: 1.1, from: -5, to: 36 } }), { ...oak, upright: true }],
      ...[9, 29].map((y) => [turned([[20, y - 2, 0.3], [23.4, y - 2, 0.4], [22.6, y + 2, 0.4], [19.5, y + 2, 0.3]], { seg: 40, steps: 2 }), iron]),
      [box(34, 6, 18, 1.8), iron, at(0, 41, 0)],
      [box(21, 9, 10, 3), iron, at(0, 47, 0)],
      [box(38, 9, 13, 1.1), { ...iron, rough: 0.75 }, at(-2, 55.5, 0)],
      [turned([[0, 0], [5.6, 0, 0.5], [4.4, 8, 6], [1.4, 19, 3], [0, 20]], { seg: 28 }).rotateZ(-Math.PI / 2).scale(1, 0.8, 1), { ...iron, rough: 0.75 }, at(16.5, 56.4, 0)],
    ], anvil);
    const onAnvil = (x, z) => v3(x, 60, z).applyMatrix4(anvil);
    const h1 = onAnvil(-6, 1);
    const hammer = (l) => [[box(9, 4.6, 4.6, 0.7), iron, at(0, 2.3, 0)], [rod([v3(0, 2.3, 3), v3(0, 2.3, l)], 1.15, { seg: 10 }), oak]];
    loose({ at: [h1.x, h1.y, h1.z], turn: [0, 0.5, 0], pieces: hammer(24), r: 9, high: 2.3 });
    const h2 = onAnvil(9, -2);
    loose({ at: [h2.x, h2.y, h2.z], turn: [0, 1.4, 0], pieces: [[rod([v3(-5, 0.7, 4), v3(-5.5, 0.7, -2), v3(0, 0.7, -6.5), v3(5.5, 0.7, -2), v3(5, 0.7, 4)], 0.75, { seg: 8, bend: 4, smooth: true }), iron]], r: 6, high: 0.8 });

    // a barrel of water to cool the work, crates, a grindstone
    lay(barrel(21, 58, oak, iron), at(128, F, -78));
    S.add(disc(15.2, 1, 0.1), { skin: 'iron', color: '#1c2a33', rough: 0.12, relief: 0.15 }, at(128, F + 51, -78));
    lay(barrel(17, 46, oak, iron), at(92, F, -118));
    lay(crate(46, 38, 40, oak), at(126, F, 36, [0, 0.25, 0]));
    const top = F + 38;
    loose({ at: [118, top, 32], turn: [0, 0.6, 0], pieces: [[box(20, 5, 8, 1), { ...iron, color: '#ffc98a', metal: 1 }, at(0, 2.5, 0)]], r: 9, high: 2.5 });
    loose({ at: [121, top, 43], turn: [0, 0.35, 0], pieces: [[box(20, 5, 8, 1), { ...iron, color: '#ffc98a', metal: 1 }, at(0, 2.5, 0)]], r: 9, high: 2.5 });
    loose({ at: [136, top, 38], turn: [0, -0.3, 0], pieces: [[turned([[0, 0], [7, 0, 0.5], [9, 14, 1], [8.2, 14, 0.3], [6.4, 1.4, 0.5], [0, 1.4]], { seg: 28 }), iron]], r: 8, high: 7 });
    const wheel = at(74, F, -92, [0, 0.35, 0]);
    lay([-1, 1].flatMap((s) => [[box(4, 44, 5, 0.6), oak, at(-16, 20, s * 8, [0, 0, -0.3])], [box(4, 44, 5, 0.6), oak, at(16, 20, s * 8, [0, 0, 0.3])], [box(46, 4, 5, 0.6), oak, at(0, 24, s * 8)]]), wheel);
    move([[turned([[0, -4], [20, -4, 0.8], [20, 4, 0.8], [0, 4]], { seg: 44 }).rotateX(Math.PI / 2), { skin: 'rock', color: '#cdbfae', scale: 2 }], [rod([v3(0, 0, -14), v3(0, 0, 14)], 1.6, { seg: 10 }), iron], [rod([v3(0, 0, 14), v3(0, 9, 14), v3(0, 9, 20)], 1.1, { seg: 8, bend: 2 }), iron]], (w, q, t) => {
      w.set(74, F + 42, -92, 1);
      const a = t * 0.5;
      q.set(Math.sin(0.175) * Math.sin(a / 2), Math.sin(0.175) * Math.cos(a / 2), Math.cos(0.175) * Math.sin(a / 2), Math.cos(0.175) * Math.cos(a / 2));
    });

    // coal in the corner behind it
    for (let i = 0; i < 30; i++) { const a = rnd() * 6.28; const r = 30 * rnd() ** 0.5; S.add(rock(8 + 9 * rnd(), 7 + 6 * rnd(), 8 + 8 * rnd(), i, { detail: 1 }), coal, at(-128 + r * Math.cos(a), F + 3 + Math.max(0, 20 - r * 0.8) * rnd(), 0 + r * 1.3 * Math.sin(a), [rnd() * 3, rnd() * 3, 0])); }
    // rubble along the foot of the walls
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; const g = 6 + 16 * rnd() ** 2; S.add(rock(g * 1.4, g, g * 1.2, 40 + i, { detail: 2 }), stone, at(s * (150 - 12 * rnd()), F + g * 0.25, -140 + 340 * rnd(), [0, rnd() * 6, 0])); }

    // lanterns and chains
    const flame = { color: look.light, glow: [2.6, 1], rough: 0.4 };
    for (const [x, z, cord] of [[-92, -36, 92], [96, -52, 84]]) {
      const h = hang({ at: [x, size.top - 8, z], cord, high: 34, pieces: lantern(iron, flame), r: 11 });
      lamp({ on: h, low: 24, k: 1.0, size: 7, flicker: 0.03 });
    }
    for (const [x, z, cord] of [[-66, 62, 60], [70, 40, 74], [118, 6, 96]]) hang({ at: [x, size.top - 8, z], cord, high: 14, r: 5, pieces: [[rod([v3(0, 0, 0), v3(0, -5, 0), v3(4.5, -9, 0), v3(2, -14, 0), v3(-3.6, -13, 0), v3(-4.4, -9.6, 0)], 0.95, { seg: 9, bend: 3, smooth: true }), iron]] });
  },
  /** On the bar: a horseshoe, and two nails that a smith has made. */
  bar: (view) => {
    const { box, rod, turned } = fine;
    const iron = view.mat({ color: '#5a5c62', metalness: 0.9, roughness: 0.5 }, {}, 'brushed');
    const shoe = Array.from({ length: 11 }, (_, i) => { const a = -0.62 + (i / 10) * 4.38; return v3(1.35 * Math.cos(a), 0, -1.55 * Math.sin(a)); });
    const nail = (x, z, turn) => [[turned([[0, -1.6], [0.03, -1.6, 0], [0.13, 1.3, 0], [0, 1.3]], { seg: 6 }).rotateZ(Math.PI / 2 - 0.06), iron, at(x, 0, z, [0, turn, 0])], [box(0.14, 0.36, 0.36, 0.05, 1), iron, at(x - 1.35 * Math.cos(turn), 0.08, z + 1.35 * Math.sin(turn), [0, turn, 0])]];
    return [
      { x: -21, r: 1.7, high: 0.16, turn: [0, 0.5, 0], pieces: [[rod(shoe, 0.34, { seg: 10, smooth: true, per: 0.2 }).scale(1, 0.46, 1), iron], ...[-0.2, 0.35, 2.8, 3.35].map((a) => [box(0.12, 0.05, 0.3, 0.02, 1), view.mat({ color: '#0c0c0e', roughness: 0.9 }), at(1.35 * Math.cos(a), 0.15, -1.55 * Math.sin(a), [0, a, 0])])] },
      { x: 20.4, r: 1.6, high: 0.14, turn: [0, 0.35, 0], pieces: nail(0, 0, 0) },
      { x: 22.2, r: 1.6, high: 0.14, turn: [0, 1.5, 0], pieces: nail(0, 0, 0) },
    ];
  },
};
