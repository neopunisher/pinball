// Art for The Midnight Zone: the sea bed a thousand metres down. Black water that goes to deep blue, and on it only what makes
// its own light: cyan, magenta, and the amber of the anglerfish's lure. Along the ways of the bubbles the bubbles are painted.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#01060c', abyss: '#03101c', deep: '#0b2d4a', mid: '#0a2238', silt: '#16324a', dune: '#1d4058', line: '#1f5f7a', cyan: '#35f0e0', cyanDk: '#0d6f78', magenta: '#ff4fd8', magentaDk: '#7a1f78',
  amber: '#ffb84a', amberDk: '#8a4a12', pale: '#c8f6ff', bone: '#e9dfc4', boneDk: '#9a8d70', violet: '#8a5cff', violetDk: '#2b1650', coral: '#ff7a5a', red: '#ff3552', white: '#ffffff', fish: '#2a1830', fishLt: '#6a3a62',
};
const FONT = 'Optima, Candara, "Gill Sans", "Trebuchet MS", sans-serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const on = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

const paints = (k) => [
  ...[['cyanGlow', C.cyan, 0.5], ['magentaGlow', C.magenta, 0.5], ['amberGlow', C.amber, 0.6], ['violetGlow', C.violet, 0.5], ['paleGlow', C.pale, 0.5]].map(([id, c, o]) => k.rad(id, [[0, c, o], [0.45, c, o * 0.32], [1, c, 0]])),
  k.rad('bubble', [[0, C.pale, 0.02], [0.72, C.pale, 0.07], [0.93, C.pale, 0.4], [1, C.white, 0.75]]),
  k.rad('steel', [[0, '#ffffff'], [0.25, '#e6eef5'], [0.6, '#8fa3b5'], [0.85, '#2a3c4e'], [1, '#0a1622']], { cx: 0.36, cy: 0.3, r: 0.78 }),
  k.rad('pearl', [[0, '#ffffff'], [0.45, '#f3ecff'], [0.8, '#b9a8e0'], [1, '#6a5a9a']], { cx: 0.36, cy: 0.32, r: 0.75 }),
  k.lin('bell', [[0, C.magenta, 0.9], [1, C.magenta, 0.25]]), k.lin('bellCyan', [[0, C.cyan, 0.9], [1, C.cyan, 0.22]]),
  k.blur('soft', 2.4), k.blur('titleGlow', 10), k.blur('far', 7),
];

/** A bubble, with the window on its skin. up: +1 where y points up the table, -1 on a picture. */
const bubble = (k, x, y, r, up = -1, o = 1) => k.g({ opacity: o },
  k.circle(x, y, r, { fill: 'url(#bubble)' }), k.circle(x, y, r, { fill: 'none', stroke: C.pale, strokeWidth: r * 0.07, opacity: 0.8 }),
  k.ellipse(x - r * 0.42, y + up * r * 0.46, r * 0.24, r * 0.13, { fill: '#fff', opacity: 0.9 }, up * 40), k.circle(x + r * 0.45, y - up * r * 0.5, r * 0.08, { fill: '#fff', opacity: 0.7 }));

/** A jellyfish: a bell with canals, and arms that trail. s: half its width. */
const jelly = (k, x, y, s, color, { up = -1, tilt = 0, glow = 'magentaGlow', bell = 'bell', long = 2.6 } = {}) => {
  const turn = ([a, b]) => { const [c, d] = [Math.cos(rad(tilt)), Math.sin(rad(tilt))]; return [x + s * (a * c - b * d), y + up * s * (a * d + b * c)]; };
  const dome = range(25, (i) => { const a = Math.PI * (1 - i / 24); return [Math.cos(a) * (1 - 0.04 * Math.sin(a)), 1.06 * Math.pow(Math.sin(a), 0.85)]; });
  const hem = range(13, (i) => [1 - i / 6, i % 2 ? -0.17 : 0.02]);
  return [
    k.circle(x, y, s * 2.3, { fill: `url(#${glow})`, opacity: 0.8 }),
    range(7, (i) => { const a = -0.84 + i * 0.28; const w = (i % 2 ? 0.2 : -0.18); return k.curve([[a, -0.05], [a * 0.95 + w, -long * 0.3], [a * 0.85 - w, -long * 0.62], [a * 0.9 + w * 0.8, -long * (0.85 + 0.1 * (i % 3))]].map(turn), { stroke: color, strokeWidth: s * 0.05, opacity: 0.75 }); }),
    [-0.26, 0.06, 0.3].map((a, i) => k.ribbon([[a, 0], [a + 0.2, -0.5], [a - 0.16, -1], [a + 0.12, -1.5 - 0.2 * i]].map(turn), s * 0.26, s * 0.03, { fill: color, opacity: 0.55 })),
    k.poly([...dome, ...hem].map(turn), { fill: `url(#${bell})`, stroke: color, strokeWidth: s * 0.06, strokeLinejoin: 'round' }),
    [-0.55, -0.2, 0.2, 0.55].map((a) => k.curve([[a * 0.35, 0.96], [a * 0.95, 0.55], [a * 1.15, 0.06]].map(turn), { stroke: '#fff', strokeWidth: s * 0.035, opacity: 0.55 })),
    k.ellipse(...turn([-0.4, 0.66]), s * 0.24, s * 0.1, { fill: '#fff', opacity: 0.55 }, 30 + tilt),
  ];
};

/** A branch of coral, from its foot. a: which way it grows (degrees, 90 is up the page). */
const coral = (k, x, y, len, a, color, { up = -1, deep = 4, w = 0.2, seed = 1 } = {}) => {
  const rnd = rng(seed);
  const out = [];
  const grow = (px, py, dir, l, wide, n) => {
    const q = [px + l * Math.cos(rad(dir)), py + up * l * Math.sin(rad(dir))];
    out.push(k.line([[px, py], q], { stroke: color, strokeWidth: wide, strokeLinecap: 'round' }));
    if (!n) { out.push(k.circle(q[0], q[1], wide * 0.95, { fill: C.white, opacity: 0.6 })); return; }
    grow(...q, dir + 16 + 22 * rnd(), l * (0.66 + 0.18 * rnd()), wide * 0.76, n - 1);
    grow(...q, dir - 14 - 24 * rnd(), l * (0.66 + 0.18 * rnd()), wide * 0.76, n - 1);
  };
  grow(x, y, a, len, len * w, deep);
  return out;
};

/** A sea star. */
const star = (k, x, y, r, color, spin = 90) => [k.star(x, y, r, { fill: color, stroke: C.ink, strokeWidth: r * 0.08, strokeLinejoin: 'round' }, 5, 0.42, spin), range(5, (i) => range(3, (j) => k.circle(...on(x, y, r * (0.25 + 0.22 * j), spin + i * 72), r * 0.06, { fill: '#fff', opacity: 0.75 })))];
/** A lantern fish, head to the right. */
const fish = (k, x, y, s, color, flip = 1, up = -1) => [
  k.blob([[1, 0], [0.5, 0.32], [-0.3, 0.26], [-0.8, 0.06], [-0.8, -0.06], [-0.3, -0.26], [0.5, -0.3]].map(([a, b]) => [x + flip * s * a, y + up * s * b]), { fill: '#123a54', stroke: color, strokeWidth: s * 0.05 }),
  k.poly([[-0.74, 0], [-1.25, 0.32], [-1.1, 0], [-1.25, -0.32]].map(([a, b]) => [x + flip * s * a, y + up * s * b]), { fill: '#123a54', stroke: color, strokeWidth: s * 0.05, strokeLinejoin: 'round' }),
  k.circle(x + flip * s * 0.62, y + up * s * 0.06, s * 0.12, { fill: '#fff' }), k.circle(x + flip * s * 0.64, y + up * s * 0.06, s * 0.06, { fill: C.ink }),
  range(5, (i) => k.circle(x + flip * s * (0.36 - i * 0.22), y - up * s * 0.14, s * 0.05, { fill: color })),
];
/** A nautilus, its mouth to the left, r from the middle to the farthest edge. */
const nautilus = (k, x, y, r) => {
  const whorl = (a) => r * Math.pow(0.5, (360 - a) / 180); // a: 0 to 360 from the inside out; each turn of 180 degrees twice as far
  const at = (a, f = 1) => on(x, y, whorl(a) * f, a - 170);
  return [
    k.circle(x, y, r * 1.25, { fill: 'url(#cyanGlow)', opacity: 0.5 }),
    k.blob(range(37, (i) => at(Math.max(0, 360 - i * 10))).concat([on(x, y, r * 0.06, -170)]), { fill: '#0d3d55', opacity: 0.95 }),
    range(9, (i) => k.poly([at(200 + i * 16 - 180), at(200 + i * 16), at(208 + i * 16), at(208 + i * 16 - 180)], { fill: i % 2 ? C.magenta : C.coral, opacity: 0.32 })),
    range(17, (i) => { const a = 90 + i * 16; return k.curve([at(a - 180 < 0 ? 0 : a - 180), at(a + 5, 0.72), at(a)], { stroke: C.pale, strokeWidth: 0.13, opacity: 0.6 }); }),
    k.line(range(73, (i) => at(i * 5)), { stroke: C.cyan, strokeWidth: 0.34, strokeLinecap: 'round' }),
    k.line([at(360), at(180)], { stroke: C.cyan, strokeWidth: 0.34 }),
    k.circle(...at(352, 0.72), r * 0.1, { fill: '#fff4d8', stroke: C.ink, strokeWidth: 0.1 }), k.circle(...at(352, 0.72), r * 0.045, { fill: C.ink }),
    range(5, (i) => k.curve([at(360, 0.58 + i * 0.07), on(x - r * 1.25, y - 0.4 + (i - 2) * 0.75, 0, 0), on(x - r * (1.45 + 0.07 * (i % 2)), y - 1.2 + (i - 2) * 0.95, 0, 0)], { stroke: '#ffb0ee', strokeWidth: 0.26, opacity: 0.85 })),
  ];
};
/** The path of points a cm-list as single points, evenly spaced. */
const evenly = (pts, every) => {
  const out = [];
  let left = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = left; s < len; s += every) out.push([a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len]);
    left = (left - len) % every;
    if (left < 0) left += every;
  }
  return out;
};

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(5);
  const part = (list, id) => T[list].find((p) => p.id === id);
  const clam = part('kickers', 'clam');
  const gullet = part('holes', 'gullet');
  const cup = { x: 13.4, y: 69.6 };
  const [ventL, ventR] = ['ventL', 'ventR'].map((id) => part('bubbles', id));
  const blot = (x, y, rx, ry, fill, o = 1, rot = 0) => k.ellipse(x, y, rx, ry, { fill: `url(#${fill})`, opacity: o }, rot);
  const way = (v) => evenly([[v.x, v.y + 3.4], ...v.path], 3.1).slice(1).map(([x, y], i) => bubble(k, x + 0.5 * Math.sin(i * 1.7), y, 0.75 + 0.16 * Math.sin(i * 2.3), 1, 0.62));
  const jaw = T.walls.find((w) => w.id === 'jawL').pts;
  const jawR = T.walls.find((w) => w.id === 'jawR').pts;
  const mouth = [...jaw.slice(0, 5), ...[...jawR].reverse()];

  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#water)' }),
    // light that lives: glows under everything
    blot(cup.x, cup.y + 1, 15, 14, 'violetGlow', 0.75), blot(ventL.x, ventL.y, 10, 9, 'amberGlow', 0.6), blot(ventR.x, ventR.y, 9, 8, 'amberGlow', 0.6),
    blot(gullet.x, 54, 12, 10, 'amberGlow', 0.55), blot(26.8, 83, 19, 15, 'magentaGlow', 0.6), blot(49, 70, 9, 18, 'cyanGlow', 0.55), blot(3, 66, 8, 20, 'cyanGlow', 0.45), blot(26, 21, 17, 13, 'cyanGlow', 0.35), blot(31, 42.6, 12, 12, 'cyanGlow', 0.3),
    // the slow bands of the current
    range(15, (i) => { const y = 8 + i * 7.1; const s = i % 2 ? 1 : -1; return k.curve(range(8, (j) => [-2 + j * 8.6, y + 1.7 * Math.sin(j * 1.1 + i * 1.9) + s * j * 0.35]), { stroke: i % 3 ? C.line : C.cyanDk, strokeWidth: 0.16 + 0.12 * (i % 3), opacity: 0.34 }); }),
    // the sand: dunes from the flippers up, with ripples
    k.waves(37, 0, 0.9, 27, { fill: C.mid, opacity: 0.85 }, { phase: 0.1 }), k.waves(29, 0, 1, 31, { fill: C.silt, opacity: 0.55 }, { phase: 0.5 }), k.waves(18, 0, 0.8, 24, { fill: C.dune, opacity: 0.42 }, { phase: 0.2 }),
    range(13, (i) => k.curve(range(7, (j) => [2 + j * 8, 2.5 + i * 2.5 + 0.5 * Math.sin(j * 1.3 + i * 0.8)]), { stroke: C.pale, strokeWidth: 0.11, opacity: 0.1 })),
    // marine snow
    k.stars(rnd, 190, [0.5, 1, 51.5, 107], { color: C.pale, min: 0.05, max: 0.17, twinkle: 0.1 }),
    // the backbone of the whale goes on under the rail
    evenly(T.ramps[0].path.slice(4).map(([x, y]) => [x, y]), 2.7).map(([x, y], i) => [k.ellipse(x, y, 0.78, 0.5, { fill: C.bone, opacity: 0.3 }, i * 9 + 10), k.circle(x, y, 0.24, { fill: C.boneDk, opacity: 0.5 })]),
    // the floor of the lanes
    k.rect(0.5, 57.5, 5.2, 22, { rx: 2.6, fill: C.cyan, opacity: 0.08 }), k.rect(47.2, 58.8, 4.6, 22, { rx: 2.3, fill: C.cyan, opacity: 0.12 }),
    // the ways of the bubbles
    way(ventL), way(ventR),
    // the vents stand in black silt, cracked and glowing
    [ventL, ventR].map((v, n) => [
      k.blob(range(11, (i) => on(v.x, v.y, (n ? 2.9 : 3.5) * (1 + 0.16 * Math.sin(i * 2.7 + n)), i * 32.7)), { fill: '#060c13', opacity: 0.92 }),
      range(7, (i) => k.curve([on(v.x, v.y, 1.5, i * 51 + 12), on(v.x, v.y, 2.3, i * 51 + 24), on(v.x, v.y, n ? 2.9 : 3.4, i * 51 + 10)], { stroke: C.amber, strokeWidth: 0.17, opacity: 0.9 })),
    ]),
    // the clam: mother-of-pearl inside, and the fan of its shell below
    range(9, (i) => { const a = 199 + i * 17.7; return k.poly([on(cup.x, cup.y, 4.6, a - 6), on(cup.x, cup.y, 7.9, a - 7.6), on(cup.x, cup.y, 8.6, a), on(cup.x, cup.y, 7.9, a + 7.6), on(cup.x, cup.y, 4.6, a + 6)], { fill: i % 2 ? '#3a2470' : '#4a2f8a', stroke: C.violet, strokeWidth: 0.16, opacity: 0.55, strokeLinejoin: 'round' }); }),
    k.wedge(cup.x, cup.y, 4.6, 180, 360, { fill: '#cdbcf0', opacity: 0.6 }), range(5, (i) => k.curve(range(9, (j) => on(cup.x, cup.y + 0.5, 1.4 + i * 0.75, 184 + j * 21.5)), { stroke: i % 2 ? C.cyan : C.magenta, strokeWidth: 0.2, opacity: 0.5 })),
    // the fish: its tongue, and the dark of its throat
    k.poly(mouth, { fill: '#25102a' }), k.poly([[24.3, 60], [30.7, 60], [31.2, 64.8], [23.8, 64.8]], { fill: '#8a2450', opacity: 0.75 }), range(3, (i) => k.curve([[25 + i * 1.25, 60.1], [25.4 + i * 1.05, 62.4]], { stroke: '#ff8fb0', strokeWidth: 0.18, opacity: 0.5 })),
    // what grows at the edges
    coral(k, 1.2, 41.5, 1.9, 62, C.coral, { up: 1, seed: 3 }), coral(k, 50.8, 41.3, 1.9, 118, C.coral, { up: 1, seed: 8 }),
    coral(k, 7.4, 78.6, 1.3, 96, '#ff4f8a', { up: 1, seed: 5 }), coral(k, 42.6, 79, 1.5, 76, '#ff4f8a', { up: 1, seed: 12 }), coral(k, 19.8, 71.5, 1.2, 84, C.cyan, { up: 1, seed: 6, deep: 3 }),
    // and what swims
    fish(k, 11.4, 38.8, 1.7, C.cyan, 1, 1), fish(k, 8.4, 36.2, 1.15, C.cyan, 1, 1), fish(k, 14.4, 35.4, 1.25, C.magenta, 1, 1), fish(k, 42.6, 43.4, 1.3, C.magenta, -1, 1), fish(k, 40.8, 39.8, 1.6, C.cyan, -1, 1),
    star(k, 20.6, 25.4, 1.5, C.coral, 74), star(k, 32.4, 26, 1.1, C.magenta, 110),
    // the nautilus between the flippers: its shell is a spiral, with a wall for every chamber it has outgrown
    nautilus(k, 26.3, 20.6, 6.4),
    // how deep it is, along the plunger's lane
    k.rect(52, 0, 4, 108, { fill: C.ink, opacity: 0.45 }),
    range(41, (i) => k.line([[55.9, 4 + i * 2], [i % 5 ? 55.3 : 54.7, 4 + i * 2]], { stroke: C.pale, strokeWidth: 0.12, opacity: 0.6 })),
    range(8, (i) => k.text(53.4, 14 + i * 10, `${900 - i * 100} M`, { size: 0.95, rot: 90, fill: C.pale, font: FONT, opacity: 0.85 })),
    // the arrows of the lane to port
    range(3, (i) => k.line([[1.9, 68 + i * 2.4], [3.05, 69.3 + i * 2.4], [4.2, 68 + i * 2.4]], { stroke: '#ffe14a', strokeWidth: 0.3, opacity: 0.35 + i * 0.2 })),
  ];
  const tag = (x, y, str, size, color = C.pale, rot = 0) => {
    const w = str.length * size * 0.66 + size * 1.3;
    return [k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` }, k.rect(x - w / 2, y - size * 0.82, w, size * 1.64, { rx: size * 0.82, fill: C.abyss, opacity: 0.8 })), k.text(x, y, str, { size, rot, fill: color, font: FONT, spacing: size * 0.06 })];
  };
  const front = [
    tag(23.4, 39.4, 'RIDE', 0.85), tag(19.4, 60.1, 'PEARL', 0.85, '#d9c8ff'), tag(9.4, 86.6, 'STING', 0.8, '#ffb0ee'),
    tag(10.8, 56.4, 'KNOCK', 0.85), tag(9.4, 53.4, 'SEA PEN', 0.85, '#fff0a8'), tag(34.9, 58, 'WORMS', 0.95, '#ffc0c8', 80), tag(49.3, 52.9, 'CURRENT', 0.85, C.pale, 90),
    tag(41.8, 90.2, 'URCHIN', 0.75, '#ffb0ee'), tag(27.3, 48.3, 'MOUTH', 0.85, '#ffdca0'), tag(43.1, 50, 'RIBS', 0.95, '#fff0c8', 82),
  ];
  const hide = Object.fromEntries(['shotRide', 'shotRideR', 'shotClam', 'shotSting', 'shotGarden', 'shotUrchin', 'shotLure', 'shotMouth', 'shotRibs', 'shotKnock', 'shotLoop', 'shotWorms', 'shotCurrent'].map((id) => [id, { hide: true }]));
  return playfield({
    table: T, rules, back, front,
    defs: [...paints(k), k.lin('water', [[0, '#150d33'], [0.2, '#10244a'], [0.5, '#0a2440'], [0.8, '#06182a'], [1, C.abyss]])],
    style: { ink: C.ink, accent: C.cyan, accent2: C.magenta, text: '#dff8ff', plate: C.abyss, font: FONT },
    marks: { ...hide, shotWhelks: { dy: -1.9 }, shotLimpets: { dy: -1.9 }, story: { size: 1.15 } },
  });
}

/** The anglerfish from the side, looking left, its mouth open. s: scale; about 300 wide. */
const angler = (x, y, s) => P.g({ transform: `translate(${x} ${y}) scale(${s})` },
  P.blob([[-118, -58], [-60, -104], [20, -112], [92, -74], [132, -30], [186, -62], [176, -12], [192, 44], [134, 18], [90, 62], [20, 96], [-62, 92], [-128, 66], [-58, 22], [-52, -14]], { fill: 'url(#hide)', stroke: C.fishLt, strokeWidth: 4 }),
  P.poly([[10, -108], [30, -140], [44, -110], [66, -134], [74, -90]], { fill: C.fish, stroke: C.fishLt, strokeWidth: 3, strokeLinejoin: 'round' }),
  P.blob([[40, 6], [92, -8], [104, 22], [70, 44]], { fill: '#472748', stroke: C.fishLt, strokeWidth: 3 }), range(3, (i) => P.line([[56, 12 + i * 9], [94, 4 + i * 11]], { stroke: C.fishLt, strokeWidth: 2 })),
  // the mouth, and its teeth
  P.blob([[-118, -50], [-70, -38], [-34, 4], [-66, 50], [-124, 62], [-84, 14]], { fill: '#1a0410' }), P.blob([[-96, 44], [-58, 26], [-46, 6], [-62, 46], [-92, 54]], { fill: '#a02a58', opacity: 0.8 }),
  [[-112, -50, 34], [-94, -47, 26], [-77, -41, 40], [-60, -30, 24], [-47, -16, 22]].map(([a, b, l], i) => P.poly([[a - 5, b], [a + 6, b + 2], [a - 3 - i * 2, b + l]], { fill: '#f6f0d8' })),
  [[-120, 62, 38], [-103, 62, 24], [-88, 58, 36], [-70, 50, 22], [-56, 38, 26]].map(([a, b, l], i) => P.poly([[a - 5, b], [a + 7, b - 2], [a + 1 - i * 2, b - l]], { fill: '#f6f0d8' })),
  P.circle(-34, -62, 17, { fill: '#dff6ea', stroke: C.ink, strokeWidth: 3 }), P.circle(-40, -60, 7, { fill: C.ink }), P.circle(-43, -64, 2.6, { fill: '#fff' }),
  range(6, (i) => P.circle(0 + i * 21, 66 - i * 9, 4, { fill: C.cyan })), range(5, (i) => P.circle(6 + i * 22, -76 + i * 8, 2.6, { fill: C.cyan, opacity: 0.8 })),
  // the stalk and the lure
  P.curve([[-40, -94], [-76, -158], [-150, -170], [-196, -120]], { stroke: C.fishLt, strokeWidth: 7 }),
  P.circle(-198, -100, 74, { fill: 'url(#amberGlow)' }), P.circle(-198, -100, 17, { fill: C.amber }), P.circle(-198, -100, 10, { fill: '#fffbe6' }), range(4, (i) => P.curve([[-206 + i * 6, -84], [-210 + i * 8, -72], [-204 + i * 5, -62]], { stroke: C.amber, strokeWidth: 2.4 })));

/** The whale, looking left. */
const whale = (k, x, y, s, a) => k.g({ transform: `translate(${x} ${y}) scale(${s})` }, k.blob([[-200, 6], [-190, -28], [-120, -48], [0, -52], [110, -26], [176, -10], [226, -48], [246, -40], [218, 2], [240, 34], [214, 34], [170, 12], [90, 26], [-20, 44], [-120, 46], [-184, 32]], a), k.blob([[-70, 36], [-30, 40], [-10, 92], [-34, 98], [-62, 66]], a));

function paintBackglass() {
  const rnd = rng(31);
  return backglass([...paints(P), P.lin('sea', [[0, '#0d4a78'], [0.16, '#0b2d4a'], [0.42, '#05182a'], [1, '#01050a']]), P.lin('hide', [[0, '#4a2a48'], [1, '#170b1c']]), P.lin('name', [[0, '#ffffff'], [0.5, '#9ffaf0'], [1, '#2fc8c8']])], [
    P.rect(0, 0, 1024, 660, { fill: 'url(#sea)' }),
    // the last of the daylight
    [[180, 20], [330, 26], [520, 34], [700, 24], [850, 20]].map(([x, w], i) => P.poly([[x - w, 0], [x + w, 0], [x + w * 2.4 - (i - 2) * 30, 330], [x - w * 1.6 - (i - 2) * 30, 330]], { fill: '#7fd0ff', opacity: 0.045 })),
    whale(P, 560, 176, 1.25, { fill: '#03111f', opacity: 0.75 }),
    P.stars(rnd, 170, [0, 0, 1024, 640], { color: C.pale, min: 0.6, max: 2.1, twinkle: 0 }),
    // the sea bed behind the display, and its chimneys
    P.range(0, 1024, 660, [180, 210, 190, 260, 300, 250, 205, 225, 200, 260, 310, 290, 240, 210, 230], { fill: '#061420' }),
    jelly(P, 112, 236, 52, C.magenta, { tilt: 10 }), jelly(P, 262, 300, 32, C.cyan, { tilt: -12, glow: 'cyanGlow', bell: 'bellCyan' }), jelly(P, 236, 186, 20, C.magenta, { tilt: 8 }),
    jelly(P, 960, 214, 30, C.cyan, { tilt: -8, glow: 'cyanGlow', bell: 'bellCyan' }),
    angler(798, 276, 0.92),
    // the ball in its bubble, on the way up
    P.circle(430, 262, 120, { fill: 'url(#paleGlow)', opacity: 0.55 }), P.circle(430, 268, 31, { fill: 'url(#steel)' }), bubble(P, 430, 262, 62),
    [[392, 352, 9], [450, 362, 13], [418, 384, 6], [500, 196, 8], [368, 190, 6], [484, 336, 6]].map(([x, y, r]) => bubble(P, x, y, r)),
    title(P, 'THE MIDNIGHT ZONE', 512, 64, 66, { fill: 'url(#name)', stroke: '#02101c', font: FONT, glow: C.cyan, spacing: 6 }),
    P.rect(340, 110, 344, 28, { rx: 14, fill: C.abyss, opacity: 0.75, stroke: C.cyan, strokeWidth: 1.4 }),
    P.text(512, 125, 'A THOUSAND METRES DOWN', { size: 17, fill: C.pale, font: FONT, spacing: 3 }),
  ]);
}

function chapters() {
  const frame = (glow, ...body) => picture([...paints(P), P.lin('panelBg', [[0, '#0b3a5e'], [0.5, '#07203a'], [1, '#02080f']]), P.lin('hide', [[0, '#4a2a48'], [1, '#170b1c']])], [
    P.rect(0, 0, 256, 256, { fill: 'url(#panelBg)' }), P.circle(128, 128, 126, { fill: `url(#${glow})` }), ...body,
    P.rect(5, 5, 246, 246, { rx: 16, fill: 'none', stroke: C.cyan, strokeWidth: 5, opacity: 0.8 }),
  ]);
  const smoker = (x, y, h, w) => P.poly([[x - w, y], [x - w * 0.72, y - h * 0.3], [x - w * 0.8, y - h * 0.38], [x - w * 0.5, y - h * 0.7], [x - w * 0.58, y - h], [x + w * 0.52, y - h], [x + w * 0.46, y - h * 0.68], [x + w * 0.78, y - h * 0.4], [x + w * 0.7, y - h * 0.3], [x + w, y]], { fill: '#1b2833', stroke: C.ink, strokeWidth: 4, strokeLinejoin: 'round' });
  return {
    // the sun above, and the ball going down
    light: frame('cyanGlow',
      P.circle(128, 8, 66, { fill: '#d8fbff', opacity: 0.9 }), range(7, (i) => P.wedge(128, 8, 190, 210 + i * 20, 218 + i * 20, { fill: '#9fe6ff', opacity: 0.3 })),
      [104, 136, 170].map((y, i) => P.waves(y, y + 5, 5, 64, { fill: C.pale, opacity: 0.5 - i * 0.14 }, { x1: 256, phase: i * 0.3 })),
      P.circle(128, 190, 25, { fill: 'url(#steel)' }), [[112, 148, 7], [140, 134, 9], [124, 112, 5]].map(([x, y, r]) => bubble(P, x, y, r)),
      P.poly([[116, 222], [140, 222], [128, 240]], { fill: C.cyan })),
    // two chimneys, and what they breathe
    vents: frame('amberGlow',
      smoker(74, 242, 126, 44), smoker(184, 242, 88, 36), P.ellipse(72, 116, 22, 7, { fill: C.amber }), P.ellipse(184, 154, 17, 6, { fill: C.amber }),
      P.circle(74, 72, 21, { fill: 'url(#steel)' }), bubble(P, 74, 68, 40), bubble(P, 186, 108, 27), bubble(P, 166, 52, 15), bubble(P, 210, 60, 9)),
    bloom: frame('magentaGlow', jelly(P, 128, 110, 62, C.magenta, { long: 2 }), jelly(P, 46, 74, 25, C.cyan, { tilt: 12, glow: 'cyanGlow', bell: 'bellCyan' }), jelly(P, 214, 78, 23, C.cyan, { tilt: -12, glow: 'cyanGlow', bell: 'bellCyan' })),
    // the eye of something very large, and one small light
    passing: frame('cyanGlow',
      P.blob([[-30, 30], [120, 14], [290, 60], [290, 190], [130, 176], [-30, 150]], { fill: '#020a12', stroke: '#2f6f9a', strokeWidth: 4 }), range(6, (i) => P.curve([[-10, 112 + i * 9], [110, 128 + i * 8], [270, 146 + i * 7]], { stroke: '#2f6f9a', strokeWidth: 2.4, opacity: 0.7 })),
      P.circle(92, 80, 19, { fill: '#d8f4ff' }), P.circle(92, 80, 11, { fill: C.ink }), P.circle(87, 74, 4, { fill: '#fff' }),
      P.circle(196, 220, 34, { fill: 'url(#amberGlow)' }), P.circle(196, 220, 9, { fill: '#fff2cf' })),
    // the clam, open, with what it keeps
    pearls: frame('violetGlow',
      range(9, (i) => P.wedge(128, 176, 128, 14 + i * 17, 30 + i * 17, { fill: i % 2 ? '#8a6ae0' : '#b49af5', stroke: C.ink, strokeWidth: 3 })),
      P.poly([[14, 150], [36, 172], [58, 152], [82, 174], [106, 154], [128, 176], [150, 154], [174, 174], [198, 152], [220, 172], [242, 150], [214, 222], [128, 244], [42, 222]], { fill: '#6a48c8', stroke: C.ink, strokeWidth: 4, strokeLinejoin: 'round' }),
      P.circle(128, 142, 54, { fill: 'url(#paleGlow)' }), P.circle(128, 142, 32, { fill: 'url(#pearl)', stroke: C.ink, strokeWidth: 3 })),
    // the fish with its mouth open, and every light lit
    glow: frame('amberGlow', P.rays(51, 88, 220, 14, { fill: C.cyan, opacity: 0.16 }), angler(166, 146, 0.58), [[30, 190, 13], [68, 222, 9], [226, 46, 11], [200, 26, 7]].map(([x, y, r]) => bubble(P, x, y, r)), P.star(51, 88, 34, { fill: '#fff', opacity: 0.9 }, 8, 0.2)),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
