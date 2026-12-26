// An evening when results come in: a hired hall with two big screens on a low stage (see screens.js), sofas in front of them, guests
// who hop when their side has won something, balloons, bunting, bowls of snacks and confetti on polished parquet.
// The guests are pegs of wood without faces: they stand for nobody.
import * as THREE from 'three';
import { TILE } from '../pbr.js';
import { GROUND } from './shell.js';
import { SURFACES, around, at, ball, box, ceiling, dice, disc, fine, plate, ring, rod, turned, v3, wall } from './props.js';

const size = { x: 165, back: -150, front: 230, top: 215 };
const F = GROUND;
const DADO = 74;
const [BLUE, RED, GOLD, CREAM] = ['#2f7bff', '#ff3b45', '#ffd34a', '#fff6e4'];
const SHIRTS = { left: '#2a66d8', right: '#d8323c', third: '#e8b62a' };
const WIDE = 100; // the picture of a screen
const TALL = (WIDE * 9) / 16;
const STAGE = 12;
/** Where the screens stand, and how they are turned to the player. */
const SCREENS = [[-102, 'map', 0.4], [102, 'list', -0.4]].map(([x, show, turn]) => ({ show, m: at(x, F + STAGE + 9 + TALL / 2, -104, [-0.16, turn, 0]) }));

const floor = {
  tones: ['#2c1810', '#6a4126', '#120906', '#d9ae5c'],
  glsl: `
  void make(vec2 p, out Stuff s) {
    // parquet: short boards that meet in a zigzag
    vec2 many = vec2(900.0);
    vec2 q = p + 600.0;
    float col = floor(q.x / 26.0);
    float x = fract(q.x / 26.0) * 26.0;
    float up = mod(col, 2.0) < 1.0 ? 1.0 : -1.0;
    float y = q.y + up * (x - 13.0);
    float row = floor(y / 9.0);
    float across = fract(y / 9.0) * 9.0;
    float id = h2(vec2(col, row));
    float edge = min(min(across, 9.0 - across) * 0.7071, min(x, 26.0 - x));
    float fibre = rough5(vec2((x + up * y) / 9.0, y / 0.7) + id * 60.0, many);
    s.col = mix(tones[0], tones[1], clamp(0.15 + 0.6 * id + 0.7 * (fibre - 0.5), 0.0, 1.0));
    s.col = mix(tones[2], s.col, smoothstep(0.05, 0.3, edge));
    s.high = 0.06 * smoothstep(0.0, 0.3, edge) + 0.01 * fibre;
    s.rough = 0.15 + 0.10 * fibre;
    s.metal = 0.0;
    // a ring of brass with stars, let into it around the machine
    vec2 c = vec2(p.x, p.y * 0.86);
    float r = length(c);
    const float sector = 0.2617994;
    float a = atan(c.y, c.x);
    vec2 o = spin(c, -floor(a / sector + 0.5) * sector) - vec2(112.0, 0.0);
    float d = min(star5(o.yx, 7.5), abs(abs(r - 112.0) - 11.0) - 0.6);
    float brass = smoothstep(0.25, -0.25, d);
    s.col = mix(s.col, tones[3], brass);
    s.metal = brass;
    s.rough = mix(s.rough, 0.25, brass);
    // confetti, most of it near the stage
    for (int k = 0; k < 2; k++) {
      vec2 g = p / 10.0 + float(k) * 31.7;
      vec2 i = floor(g);
      vec2 n = h22(i + float(k) * 9.0);
      vec2 b = spin((fract(g) - 0.25 - 0.5 * n) * 10.0, n.x * 6.283);
      float one = h2(i + 4.0);
      if (one > 0.30 + 0.45 * smoothstep(40.0, -160.0, p.y)) continue;
      float in1 = smoothstep(0.12, -0.12, max(abs(b.x) - 1.25, abs(b.y) - 0.6));
      float hue = fract(one * 37.0);
      s.col = mix(s.col, hue < 0.3 ? vec3(0.03, 0.14, 0.80) : hue < 0.6 ? vec3(0.75, 0.04, 0.05) : hue < 0.85 ? vec3(0.85, 0.80, 0.70) : vec3(0.85, 0.52, 0.05), in1);
      s.rough = mix(s.rough, 0.75, in1);
      s.metal *= 1.0 - in1;
      s.high += 0.05 * in1;
    }
  }`,
  paint: { relief: 0.6 },
  mirror: true,
};

const glsl = {
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) return hue * glow.x * (0.55 + 0.45 * sin(time * 1.6 + n1(floor(p.xz * 0.2)) * 40.0)) * (0.4 + 0.6 * level); // small bulbs on a wire
    return hue * glow.x * (0.25 + 0.75 * (1.0 - facing)) * (0.4 + 0.6 * level); // a balloon: light goes through its skin
  }`,
  ground: 'vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) { return vec3(0.0); }',
};

const star = (r) => new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5; const k = i % 2 ? 0.4 * r : r; return new THREE.Vector2(k * Math.cos(a), k * Math.sin(a)); }));
// What stands here is a room's width away and drawn three times for every picture (how far it is, itself, and in the floor): it has
// no more corners than one can see from there. 67,000 triangles in all, fewer than the hall has.
/** A half ring of cloth that hangs down, facing +z: it lies flat on what is behind it. */
const half = (r0, r1, k) => {
  const g = new THREE.RingGeometry(r0 * k, r1 * k, 12, 1, Math.PI, Math.PI).scale(1, 0.8, 1);
  const { position, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / TILE, position.getY(i) / TILE);
  return g;
};
/** A curtain: folds need corners from side to side, hardly any from top to bottom. */
const curtain = (w, h, wide, high, bulge) => {
  const g = new THREE.PlaneGeometry(w, h, wide, high).translate(0, h / 2, 0);
  const { position, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * w) / TILE, (uv.getY(i) * h) / TILE);
    position.setZ(i, bulge(position.getX(i), position.getY(i)));
  }
  g.computeVertexNormals();
  return g;
};

export default {
  size,
  floor,
  glsl,
  skins: Object.entries({
    smooth: SURFACES.smooth(['#c4c4c4', '#ffffff', '#b0b0b0', '#ffffff']), starry: SURFACES.starry(), panel: SURFACES.panel(), oak: SURFACES.oak(['#7a5636', '#c39a6a', '#4a3320', '#dcb98a']),
    cloth: SURFACES.cloth(['#a8a8a8', '#ffffff', '#808080', '#ffffff']), brass: SURFACES.brass(), iron: SURFACES.iron(['#101216', '#262a32', '#181a20', '#4a505c']),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffe2b8',
  accent: '#2f7bff',
  above: '#28304e',
  below: '#1c120c',
  mist: '#070a14',
  cord: '#1c1c22',
  dust: '#ffe9c8',
  haze: 0.18,
  sky: 4,

  build({ S, look, hang, loose, lamp, onMachine, move, screen }) {
    const rnd = dice(26);
    const paint = (color, more) => ({ skin: 'smooth', color, rough: 0.55, relief: 0.3, ...more });
    const cloth = (color, more) => ({ skin: 'cloth', color, ...more });
    const [brass, iron, oak] = ['brass', 'iron', 'oak'].map((skin) => ({ skin }));
    const lay = (pieces, m) => { for (const [g, look1, own] of pieces) S.add(g, look1, own ? m.clone().multiply(own) : m); };

    // the hall: panels, a rail, stars on dark blue above
    around(size, (w, h) => wall(w, h, 18), (g, m) => S.add(g, { skin: 'starry', color: look.walls || '#ffffff' }, m));
    const inner = { ...size, x: size.x - 3, back: size.back + 3, front: size.front - 3 };
    around(inner, (w) => wall(w, DADO, 16), (g, m) => S.add(g, { skin: 'panel' }, m));
    around(inner, (w) => box(w, 5, 7, 1.4), (g, m) => S.add(g, { skin: 'panel', color: '#c8a888' }, m.clone().multiply(at(0, DADO + 2, 0))));
    S.add(ceiling(size), paint('#2a3352'));

    // a curtain behind the stage, the stage, and half rounds of bunting along its edge
    S.add(curtain(300, 190, 110, 5, (x, y) => 4 * Math.sin(x * 0.42) * (0.55 + 0.45 * Math.min(1, y / 90)) + 1.5 * Math.sin(x * 0.17 + y * 0.01)), cloth('#16245a', { upright: true, relief: 0.6 }), at(0, F + STAGE, size.back + 14));
    S.add(rod([v3(-154, F + 203, size.back + 14), v3(154, F + 203, size.back + 14)], 1.8, { seg: 12 }), brass);
    S.add(box(318, STAGE, 74, 1), { skin: 'oak', color: '#8a7466' }, at(0, F + STAGE / 2, -112));
    S.add(box(320, 1.6, 2, 0.5), brass, at(0, F + STAGE, -75));
    const bunting = (x, y, z, k, turn = 0) => lay([[half(0, 0.36, k), cloth('#2350b8')], [half(0.36, 0.7, k), cloth('#fff6e4')], [half(0.7, 1, k), cloth('#c8262e')]], at(x, y, z, [0, turn, 0]));
    for (let i = 0; i < 13; i++) if (Math.abs(i - 6) > 1) bunting((i - 6) * 24, F + STAGE - 0.5, -74.4, 11.5);
    for (const s of [-1, 1]) for (const z of [-60, 0, 60, 120, 180]) bunting(s * (size.x - 5), F + 128, z, 26, -s * Math.PI / 2);

    // the screens: a frame as thin as a finger, two posts and a foot
    SCREENS.forEach(({ show, m }) => {
      const [w, h] = [WIDE + 4, TALL + 4];
      lay([
        [box(w, h, 4, 1), iron, at(0, 0, -2.8)],
        ...[-1, 1].flatMap((s) => [[box(w, 1.6, 2, 0.6), brass, at(0, (s * (h - 1.6)) / 2, 0)], [box(1.6, h, 2, 0.6), brass, at((s * (w - 1.6)) / 2, 0, 0)]]),
      ], m);
      const foot = v3(0, 0, -6).applyMatrix4(m);
      for (const s of [-1, 1]) {
        const p = v3(s * 26, -h / 2 + 4, -6).applyMatrix4(m);
        S.add(rod([v3(p.x, F + STAGE, p.z), p], 2, { seg: 12 }), iron);
        S.add(box(7, 2, 40, 0.8), iron, at(p.x, F + STAGE + 1, p.z, [0, Math.atan2(-foot.x, 200), 0]));
      }
      screen({ at: m.clone().multiply(at(0, 0, 0.3)), w: WIDE, h: TALL, show });
      const [mid, out] = [v3(0, -10, 60).applyMatrix4(m), foot.x < 0 ? BLUE : RED];
      lamp({ at: [mid.x, mid.y, mid.z], k: 0.55, size: 46, color: out }); // it lights whoever sits in front of it
    });

    // sofas before them, seen from behind, and who sits there. They hop when their side has won something
    const guests = [];
    const guest = (x, y, z, side, turn, k = 1) => guests.push([x, y, z, side, turn, k]);
    const sofa = (x, z, turn, hue, sides) => {
      const m = at(x, F, z, [0, turn, 0]);
      const c = cloth(hue);
      lay([
        [box(78, 13, 34, 4, 2), c, at(0, 11, 0)], [box(80, 30, 11, 4.5, 3), c, at(0, 21, 16, [0.12, 0, 0])],
        ...[-1, 1].flatMap((s) => [[box(11, 24, 38, 4.5, 3), c, at(s * 40, 15, 1)], [box(33, 7, 28, 3, 2), cloth(hue, { color: new THREE.Color(hue).offsetHSL(0, 0, 0.05) }), at(s * 17, 19, -2)]]),
        ...[-1, 1].flatMap((s) => [-1, 1].map((t) => [disc(2, 5, 0.4), oak, at(s * 36, 0, t * 13)])),
      ], m);
      sides.forEach((side, i) => { const p = v3((i - (sides.length - 1) / 2) * 22, 21, -2).applyMatrix4(m); guest(p.x, p.y, p.z, side, turn, 0.92 + 0.14 * rnd()); });
    };
    sofa(-102, -30, 0.3, '#2c3f78', ['left', 'right', 'left']);
    sofa(102, -30, -0.3, '#7a2a34', ['right', 'left', 'right']);
    for (const [x, z, side] of [[-140, 28, 'right'], [-116, 40, 'third'], [140, 28, 'left'], [116, 40, 'third']]) { // and on cushions
      S.add(turned([[0, 0], [15, 0, 4], [17, 5, 4], [14, 10, 4], [0, 11]], { seg: 32 }), cloth(['#caa24a', '#4a6ab0', '#b04a52'][Math.floor(rnd() * 3)]), at(x, F, z));
      guest(x, F + 9.5, z, side, x < 0 ? 0.35 : -0.35);
    }
    const WOODS = ['#ffe2bc', '#c98f5e', '#8a5a38', '#f0c090', '#5e3c26'];
    guests.forEach(([x, y, z, side, turn, k], n) => {
      const pieces = [
        [turned([[0, 0], [7.4, 0, 2.4], [8.6, 7, 4], [7, 17, 4], [3.4, 23.4, 1.4], [0, 24]], { seg: 20, steps: 2 }), cloth(SHIRTS[side])],
        [ball(6.2, 20), { skin: 'oak', color: WOODS[n % WOODS.length], rough: 0.8 }, at(0, 28.4, 0)],
        ...(n % 3 === 1 ? [[turned([[0, 0], [4.4, 0, 0.3], [0.4, 12, 0.3], [0, 12]], { seg: 16, steps: 1 }), paint([GOLD, CREAM][n % 2]), at(0, 32.4, 0, [0.1, 0, 0.12])], [ball(1.3, 8), paint(RED), at(-1.4, 44.4, 1.2)]] : []),
        ...(n % 3 === 2 ? [[rod([v3(8, 12, -4), v3(9.4, 32, -7)], 0.4, { seg: 6 }), oak], [box(10, 6.5, 0.4, 0.1), cloth(SHIRTS[side]), at(14.4, 29, -7)]] : []), // a plain little flag
      ];
      for (const o of pieces) o[2] = at(0, 0, 0, null, k).multiply(o[2] || at(0, 0, 0));
      move(pieces, (w, q, t, dt, room) => {
        const glad = Math.min(1, 1.6 * (side === 'third' ? room.joy.third : Math.max(room.joy[side], room.joy.third))) * (room.view.calm ? 0.25 : 1);
        const hop = Math.abs(Math.sin(t * 7.2 + n * 1.7));
        w.set(x, y + 9 * glad * hop, z, 1);
        const [a, b] = [(turn + 0.10 * Math.sin(t * 0.5 + n * 2.1)) / 2, 0.02 * Math.sin(t * 0.9 + n) + 0.07 * glad * Math.sin(t * 7.2 + n)];
        q.set(0, Math.sin(a), b, Math.cos(a)).normalize();
      });
    });

    // high tables beside the machine with cups and bowls
    const crisp = paint('#e8b45a', { rough: 0.9 });
    for (const s of [-1, 1]) {
      const [x, z] = [s * 84, 74];
      const m = at(x, F, z);
      lay([
        [turned([[0, 0], [15, 0, 0.8], [15.4, 2, 0.8], [3.4, 5, 2], [2.6, 8, 1], [2.6, 50, 1], [6, 54, 1], [0, 54]], { seg: 36 }), iron],
        [turned([[0, 54], [24, 54, 0.6], [24, 57, 0.8], [0, 57]], { seg: 48 }), oak], [ring(24, 0.7), brass, at(0, 55.6, 0)],
      ], m);
      const top = F + 57;
      loose({
        at: [x - s * 4, top, z - 6], r: 8.5, high: 3.4, turn: [0, 0.4, 0],
        pieces: [
          [turned([[0, 0], [4.4, 0, 0.4], [8.4, 5.4, 0.6], [7.8, 5.6, 0.2], [4, 1.2, 0.6], [0, 1]], { seg: 32 }), paint(s < 0 ? '#2a66d8' : '#d8323c', { rough: 0.3 })],
          ...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4; const r = 1.25 * Math.sqrt(i); return [ball(1.3 + 0.4 * rnd(), 7).scale(1, 0.75, 1), crisp, at(r * Math.cos(a), 6.2 - 0.05 * r * r + 0.7 * rnd(), r * Math.sin(a))]; }),
        ],
      });
      for (const [i, [dx, dz, hue]] of [[10, 8, '#d8323c'], [-9, 11, '#fff6e4'], [15, -5, '#2a66d8']].entries()) loose({
        at: [x + dx, top, z + dz], r: 3.4, high: 5, turn: [0, i, 0],
        pieces: [[turned([[0, 0], [2.5, 0, 0.2], [3.4, 9.8, 0.2], [3.7, 10, 0.2], [3.3, 10.1, 0.1], [2.5, 1, 0.2], [0, 1]], { seg: 20, steps: 1 }), paint(hue, { rough: 0.35 })], [disc(3.1, 0.3, 0.05), paint('#5a2c14', { rough: 0.15 }), at(0, 8, 0)]],
      });
    }

    // balloons on strings, tied to weights, that lean about in the air
    const bunch = (x, z, h, hues) => {
      S.add(turned([[0, 0], [4, 0, 1], [4.4, 3, 1.4], [1.4, 6, 1], [0, 6]], { seg: 24 }), brass, at(x, F, z));
      const pieces = hues.flatMap((hue, i) => {
        const a = i * 2.4 + x;
        const [bx, by, bz] = [11 * Math.sqrt(i) * Math.cos(a), h + 9 * Math.cos(i * 1.9), 11 * Math.sqrt(i) * Math.sin(a)];
        return [
          [ball(10, 20).scale(1, 1.18, 1), paint(hue, { rough: 0.22, relief: 0, glow: [0.16, 2] }), at(bx, by, bz)],
          [turned([[0, 0], [1.4, 0, 0.2], [0.3, 1.8, 0.2], [0, 1.8]], { seg: 8, steps: 1 }), paint(hue), at(bx, by - 13.2, bz)],
          [rod([v3(0, 5, 0), v3(bx * 0.45, h * 0.5, bz * 0.45), v3(bx, by - 12, bz)], 0.16, { seg: 4, smooth: true, per: 0.06 }), paint('#d8d8d8')],
        ];
      });
      move(pieces, (w, q, t, dt, room) => {
        const [a, b] = [0.022 * Math.sin(t * 0.6 + x) + 0.03 * room.joy.third * Math.sin(t * 5), 0.018 * Math.sin(t * 0.47 + z)];
        w.set(x, F, z, 1);
        q.set(b, 0, a, 1).normalize();
      });
    };
    bunch(-152, -66, 118, [BLUE, CREAM, RED, BLUE, GOLD]);
    bunch(152, -66, 118, [RED, CREAM, BLUE, RED, GOLD]);
    bunch(-34, -128, 128, [GOLD, BLUE, CREAM]);
    bunch(34, -128, 128, [GOLD, RED, CREAM]);
    bunch(-146, 96, 112, [CREAM, BLUE, RED]);
    bunch(146, 96, 112, [CREAM, RED, BLUE]);

    // bulbs on wires, from wall to wall
    for (const [z, low] of [[-70, 26], [20, 30], [120, 26]]) {
      const line = Array.from({ length: 25 }, (_, i) => { const u = (i / 24) * 4 - 2; return v3(u * (size.x / 2 - 1), size.top - 34 - low * (1 - (u % 2 === 0 ? 1 : 0)) * Math.abs(Math.sin((u * Math.PI) / 2)), z); });
      S.add(rod(line, 0.35, { seg: 6, smooth: true, per: 0.1 }), iron);
      line.forEach((p, i) => { if (i % 24) S.add(ball(2.1, 7).scale(1, 1.25, 1), paint([GOLD, CREAM, '#ffb060'][i % 3], { relief: 0, glow: [2.4, 1], bare: true }), at(p.x, p.y - 2.8, p.z)); });
    }

    // two wide shades of brass that hang over the sofas
    for (const s of [-1, 1]) {
      const h = hang({
        at: [s * 92, size.top - 3, 6], cord: 58, high: 14, r: 19,
        pieces: [
          [turned([[0, 0], [2.4, 0, 0.5], [3, -4, 0.6], [18.6, -13, 1.4], [19, -14.4, 0.4], [18, -14.2, 0.3], [2, -5, 0.6], [0, -5]].reverse(), { seg: 48 }), brass],
          [ball(5, 24), paint('#fff0d4', { relief: 0, glow: [3.2, 0], bare: true }), at(0, -9.5, 0)],
        ],
      });
      lamp({ on: h, low: 12, k: 1.15, size: 9 });
    }
    onMachine({ color: BLUE, k: 1.2 }, { color: RED, k: 1.1 });
  },
  /** On the bar: three badges with a star, that somebody has taken off. */
  bar: (view) => [[-21.4, 1, BLUE, 0.2], [-18.6, 0.8, GOLD, -0.5], [21, 1, RED, 0.7]].map(([x, r, hue, turn]) => ({
    x, r, high: 0.2 * r, turn: [0, turn, 0],
    pieces: [
      [fine.turned([[0, -0.2 * r], [0.94 * r, -0.2 * r, 0.04], [r, -0.05 * r, 0.06], [0.8 * r, 0.14 * r, 0.2], [0, 0.2 * r]], { seg: 48 }), view.mat({ color: hue, roughness: 0.25, clearcoat: 0.8 })],
      [fine.plate(star(0.52 * r), 0.08, { round: 0.03, steps: 1 }), view.mat({ color: CREAM, roughness: 0.4 }), at(0, 0.15 * r, 0)],
    ],
  })),
};
