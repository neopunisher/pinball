// Art for Dragon's Anvil: a cave of blue rock lit by melt, and a jade dragon wound around everything that is worth something.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#05070d', deep: '#0c101b', night: '#141a2a', rock: '#1f2740', stone: '#2c3654', edge: '#45517a', pale: '#8a97c0',
  jadeDk: '#0b3b36', jade: '#1c8a6c', leaf: '#35d6a4', mint: '#b9ffe2', ember: '#ff6a1a', fire: '#ff9a2e', warm: '#ffd27a', white: '#fff3d0',
  gold: '#e8a936', goldDk: '#8a5512', bone: '#efe0ba', iron: '#4a5269', ironLt: '#98a3bd', rust: '#b8441a',
};
const FONT = 'Copperplate, "Copperplate Gothic Light", Georgia, serif';
const P = kit();
const n2 = (v) => Math.round(v * 100) / 100;
const put = (x, y, s, rot, ...body) => `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${Array.isArray(s) ? s.join(' ') : s})">${body.flat(9).join('')}</g>`;
const path = (d, a) => P.el('path', { d, ...a });
const outlined = (fill, w = 3) => ({ fill, stroke: C.ink, strokeWidth: w, strokeLinejoin: 'round' });

const DEFS = [
  P.rad('daGlow', [[0, '#ffe9b0', 0.95], [0.25, '#ffa53a', 0.6], [0.6, '#ff5a14', 0.2], [1, '#ff5a14', 0]]),
  P.rad('daJade', [[0, '#7dffd0', 0.7], [0.5, '#35d6a4', 0.22], [1, '#35d6a4', 0]]),
  P.rad('daDark', [[0, '#05070d', 0], [0.7, '#05070d', 0.15], [1, '#05070d', 0.8]]),
  P.lin('daBody', [[0, '#35d6a4'], [0.55, '#1c8a6c'], [1, '#0b3b36']]),
  P.lin('daIron', [[0, '#b4bfd8'], [0.35, '#6b7694'], [1, '#262c3e']]),
  P.lin('daGold', [[0, '#fff0b0'], [0.4, '#f2b43c'], [1, '#8a5512']]),
  P.lin('daFlame', [[0, '#ff5a14'], [0.6, '#ff9a2e'], [1, '#ffe08a']]),
];

// ---- sprites, in pixels around (0, 0), y down --------------------------------------------------
/** Tongues of fire, 100 wide and 150 high, standing on (0, 0). */
const flame = (inner = C.white) => [
  path('M-48,0 C-70,-50 -30,-60 -38,-105 C-14,-88 -16,-70 -10,-62 C-6,-100 14,-110 8,-150 C44,-116 34,-84 34,-66 C42,-72 46,-84 44,-96 C70,-56 60,-20 46,0Z', { fill: C.ember }),
  path('M-32,0 C-46,-34 -16,-48 -20,-76 C-4,-60 -4,-48 2,-44 C6,-66 16,-78 12,-104 C38,-72 28,-52 26,-44 C44,-34 40,-12 32,0Z', { fill: C.fire }),
  path('M-18,0 C-26,-22 -6,-30 -6,-48 C8,-36 6,-30 10,-26 C14,-34 16,-42 16,-52 C32,-26 24,-8 18,0Z', { fill: inner }),
];
/** The dragon's head from the side, looking to the right: 230 wide, its neck leaves at (-60, 30) to the left. */
const head = (open = 1) => {
  const jaw = 14 * open;
  return [
    // ruff
    [[-150, -70, -58], [-168, -28, -24], [-160, 22, 14], [-128, 66, 44]].map(([x, y, m]) => [path(`M-50,${m - 16} Q-100,${(m + y) / 2 - 18} ${x},${y} Q-96,${(m + y) / 2 + 16} -46,${m + 12}Z`, outlined(C.jade, 4)), path(`M-52,${m} L${x * 0.86},${y * 0.9}`, { stroke: C.leaf, strokeWidth: 4, fill: 'none', strokeLinecap: 'round' })]),
    // horns
    path('M-30,-50 C-60,-92 -110,-104 -146,-142 C-134,-84 -92,-50 -44,-30Z', outlined(C.bone, 4)), path('M-60,-72 L-50,-58 M-82,-88 L-70,-68 M-106,-104 L-92,-82', { stroke: C.goldDk, strokeWidth: 4, fill: 'none' }),
    path('M4,-54 C-6,-84 -28,-98 -40,-122 C-46,-86 -36,-62 -18,-44Z', outlined(C.bone, 4)),
    // lower jaw, tongue, teeth
    path(`M-40,34 C-6,${44 + jaw} 44,${46 + jaw * 2} 96,${30 + jaw * 2.4} C104,${36 + jaw * 2.4} 102,${50 + jaw * 2.4} 88,${54 + jaw * 2.4} C40,${76 + jaw * 2} -20,${76 + jaw} -54,52Z`, outlined(C.jade, 4)),
    path(`M-20,34 C20,${36 + jaw} 50,${40 + jaw * 1.6} 84,${22 + jaw * 1.4} C60,${50 + jaw * 2} 10,${54 + jaw * 2} -24,44Z`, { fill: '#c23a3a' }),
    [26, 48, 70].map((x, i) => P.poly([[x, 42 + jaw * (1.5 + i * 0.35)], [x + 6, 20 + jaw * (1.4 + i * 0.3)], [x + 13, 42 + jaw * (1.6 + i * 0.35)]], outlined(C.bone, 2))),
    // skull and snout
    path('M-64,-10 C-60,-56 -20,-72 16,-56 C40,-44 60,-34 92,-34 C122,-34 134,-14 124,8 C116,24 96,22 76,20 C40,18 14,30 -8,38 C-40,50 -66,30 -64,-10Z', outlined('url(#daBody)', 4.5)),
    path('M-50,-20 C-40,-52 -14,-58 14,-46 C40,-34 66,-26 94,-26', { stroke: C.mint, strokeWidth: 5, fill: 'none', opacity: 0.65, strokeLinecap: 'round' }),
    [[-30, 6], [-14, 18], [-36, 22], [-12, -4], [6, 12], [24, 8], [44, 6], [62, 6]].map(([x, y]) => path(`M${x - 8},${y - 5} q8,12 16,0`, { stroke: C.jadeDk, strokeWidth: 3, fill: 'none' })),
    [54, 78, 100].map((x, i) => P.poly([[x, 18], [x + 6, 36 + 4 * (i === 2)], [x + 13, 18]], outlined(C.bone, 2))),
    P.ellipse(110, -16, 6, 4.5, { fill: C.ink }), path('M96,-32 q14,-16 26,-2', outlined(C.leaf, 3)),
    // a grumpy eye
    P.ellipse(22, -22, 17, 12, { fill: C.warm, stroke: C.ink, strokeWidth: 4 }), P.ellipse(26, -21, 4.5, 11, { fill: C.ink }), P.circle(29, -26, 2.6, { fill: '#fff' }),
    path('M-6,-46 L48,-26 L46,-16 C28,-28 10,-32 -8,-32Z', outlined(C.jade, 3.5)),
    path('M104,2 C140,14 150,44 188,36', { stroke: C.gold, strokeWidth: 6, fill: 'none', strokeLinecap: 'round' }),
  ];
};
/** Its body along a curve: a tapered ribbon with a belly, scales and a crest. `s` is how fine it is drawn, `side` where the crest stands. */
function body(k, pts, w0, w1, s, side = 1) {
  const n = Math.round(46 / Math.sqrt(s));
  const on = k.along(pts, n);
  const up = k.Y(1) < k.Y(0) ? 1 : -1;
  const way = on.map((p, i) => { const [a, b] = [on[Math.max(0, i - 1)], on[Math.min(n - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const w = (i) => (w0 + ((w1 - w0) * i) / (n - 1)) / 2;
  const at = (i, along, out) => { const [dx, dy] = way[i]; return [on[i][0] + dx * along - dy * out * side * up, on[i][1] + dy * along + dx * out * side * up]; };
  return [
    on.map((_, i) => (i % 2 ? '' : k.poly([at(i, -w(i) * 0.5, w(i) * 0.8), at(i, w(i) * 0.35, w(i) * 1.75), at(i, w(i) * 0.6, w(i) * 0.8)], { fill: C.gold, stroke: C.ink, strokeWidth: 0.16 * s, strokeLinejoin: 'round' }))),
    k.ribbon(pts, w0 + 0.5 * s, w1 + 0.4 * s, { fill: C.ink }), k.ribbon(pts, w0, w1, { fill: C.jade }),
    k.curve(on.map((_, i) => at(i, 0, w(i) * 0.5)), { stroke: C.leaf, strokeWidth: w0 * 0.2, opacity: 0.75 }),
    k.curve(on.map((_, i) => at(i, 0, -w(i) * 0.68)), { stroke: '#d8c28a', strokeWidth: w0 * 0.24, opacity: 0.85 }),
    on.map((_, i) => [0.62, 0, -0.35].map((o, j) => { const q = (i + j * 0.5) % 1; const c = at(i, q * w(i), o * w(i)); const [a, b] = [at(i, q * w(i) + w(i) * 0.3, (o + 0.24) * w(i)), at(i, q * w(i) + w(i) * 0.3, (o - 0.24) * w(i))]; return k.curve([a, c, b], { stroke: C.jadeDk, strokeWidth: w0 * 0.055 }); })),
  ];
}
/** An anvil, 220 wide, its face at y -50. */
const anvil = () => [
  path('M-60,60 L60,60 L52,36 C30,30 26,14 30,-4 L-30,-4 C-26,14 -30,30 -52,36Z', outlined('url(#daIron)', 5)),
  path('M-74,-50 L76,-50 L76,-34 C112,-36 128,-40 140,-48 C134,-14 96,-2 60,0 L-58,0 C-80,-8 -76,-24 -110,-34 L-110,-46Z', outlined('url(#daIron)', 5)),
  P.line([[-104, -44], [74, -44]], { stroke: '#e6ecfa', strokeWidth: 4, opacity: 0.8 }), P.line([[-44, 48], [46, 48]], { stroke: C.ink, strokeWidth: 3, opacity: 0.5 }),
  P.star(0, -20, 11, { fill: C.gold, stroke: C.ink, strokeWidth: 2 }),
];
/** The hammer, its head at (0, 0), the shaft going up to the right. */
const hammer = () => [
  P.line([[10, -6], [150, -92]], { stroke: C.ink, strokeWidth: 26, strokeLinecap: 'round' }), P.line([[10, -6], [150, -92]], { stroke: '#8a5a32', strokeWidth: 17, strokeLinecap: 'round' }), P.line([[30, -24], [140, -91]], { stroke: '#c98d54', strokeWidth: 4, strokeLinecap: 'round' }),
  [0, 1, 2].map((i) => P.line([[92 + i * 13, -68 - i * 8], [100 + i * 13, -52 - i * 8]], { stroke: C.gold, strokeWidth: 6 })),
  put(0, 0, 1, -31, P.rect(-34, -62, 68, 124, { rx: 12, ...outlined('url(#daIron)', 6) }), P.rect(-39, -40, 78, 16, { rx: 4, ...outlined('url(#daGold)', 4) }), P.rect(-39, 24, 78, 16, { rx: 4, ...outlined('url(#daGold)', 4) }), P.rect(-30, 56, 60, 10, { rx: 4, fill: C.ember }), P.line([[-22, -50], [-22, 50]], { stroke: '#eaf0ff', strokeWidth: 5, opacity: 0.6 })),
];
/** A coin seen a little from above. */
const coin = (x, y, r, tilt = 0.42) => [P.ellipse(x, y + r * 0.24, r, r * tilt, { fill: C.goldDk, stroke: C.ink, strokeWidth: r * 0.09 }), P.ellipse(x, y, r, r * tilt, { fill: 'url(#daGold)', stroke: C.goldDk, strokeWidth: r * 0.08 }), P.ellipse(x, y, r * 0.66, r * tilt * 0.66, { fill: 'none', stroke: C.goldDk, strokeWidth: r * 0.08 })];
/** A heap of gold on y = 0: `rows` high, so many cm or pixels a coin. */
function heap(seed, rows, r) {
  const rand = rng(seed);
  const out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < (rows - j) * 2 + 1; i++) out.push(coin((i - (rows - j)) * r * 1.25 + (rand() - 0.5) * r * 0.7, -j * r * 0.62 + (rand() - 0.5) * r * 0.3, r * (0.85 + rand() * 0.3), 0.34 + rand() * 0.2));
  return out;
}
const star = (r) => [P.circle(0, 0, r * 2.6, { fill: 'url(#daGlow)' }), P.star(0, 0, r * 1.9, { fill: C.warm, opacity: 0.85 }, 8, 0.4), P.circle(0, 0, r, { fill: C.white }), P.circle(-r * 0.25, -r * 0.25, r * 0.4, { fill: '#fff' })];
const egg = () => [
  P.ellipse(0, 0, 62, 82, outlined('url(#daBody)', 6)), P.ellipse(-20, -30, 14, 26, { fill: C.mint, opacity: 0.55 }, -18),
  [[14, -46, 9], [30, -12, 12], [-10, 10, 10], [18, 38, 11], [-34, 34, 7]].map(([x, y, r]) => P.ellipse(x, y, r, r * 1.2, { fill: C.gold, stroke: C.jadeDk, strokeWidth: 3 })),
];
const brazier = () => [flame(), path('M-58,-6 L58,-6 C52,30 28,44 10,46 L16,84 L40,96 L-40,96 L-16,84 L-10,46 C-28,44 -52,30 -58,-6Z', outlined('url(#daIron)', 5)), P.rect(-66, -14, 132, 14, { rx: 6, ...outlined('url(#daGold)', 4) })];
const pump = () => [
  path('M-96,-34 L60,-16 L96,-6 L96,6 L60,16 L-96,34 C-118,20 -118,-20 -96,-34Z', outlined('#8d3d22', 5)), [0, 1, 2, 3].map((i) => P.line([[-86 + i * 34, -29 + i * 4], [-86 + i * 34, 29 - i * 4]], { stroke: '#4a1c10', strokeWidth: 6 })),
  path('M-124,-52 L64,-22 L64,-12 L-120,-36Z', outlined('#a5673a', 5)), path('M-124,52 L64,22 L64,12 L-120,36Z', outlined('#a5673a', 5)), path('M62,-12 L128,-5 L128,5 L62,12Z', outlined('url(#daGold)', 4)),
];

/** A wall of broken rock: facets around a jittered grid, lit from where the fires are. w x h, `cell` big. */
function facets(k, rand, [x0, y0, x1, y1], cell, lit) {
  const cols = Math.ceil((x1 - x0) / cell) + 1;
  const rows = Math.ceil((y1 - y0) / cell) + 1;
  const g = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => [x0 + (i - 0.5 + (rand() - 0.5) * 0.85) * cell, y0 + (j - 0.5 + (rand() - 0.5) * 0.85) * cell]));
  const out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const t of [[g[j][i], g[j][i + 1], g[j + 1][i]], [g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]]) {
    const [cx, cy] = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3];
    const near = Math.max(0, ...lit.map(([x, y, r]) => 1 - Math.hypot(cx - x, cy - y) / r));
    const u = rand();
    out.push(k.poly(t, { fill: [C.night, C.rock, C.rock, C.stone][Math.floor(u * 4)], stroke: C.deep, strokeWidth: cell * 0.03 }));
    if (near > 0) out.push(k.poly(t, { fill: '#b8541e', opacity: n2(near * (0.25 + 0.4 * rand())) }));
  }
  return out;
}

/** A cluster of crystals growing out of the rock at (x, y), lit from within. */
function crystals(k, x, y, s, turn, [dark, mid, light]) {
  return [[-1.5, 2.4, 34], [1.5, 2.7, -30], [-0.7, 3.6, 14], [0.8, 3.9, -12], [0, 4.7, 1]].map(([dx, h, lean]) => {
    const a = ((90 + lean + turn) * Math.PI) / 180;
    const [ux, uy, vx, vy] = [Math.cos(a), Math.sin(a), Math.sin(a), -Math.cos(a)];
    const q = (u, v) => [x + s * (dx * Math.cos((turn * Math.PI) / 180) + u * ux + v * vx), y + s * (dx * Math.sin((turn * Math.PI) / 180) + u * uy + v * vy)];
    return [k.poly([q(0, -0.6), q(h * 0.72, -0.72), q(h, 0), q(h * 0.72, 0.72), q(0, 0.6)], { fill: mid, stroke: C.ink, strokeWidth: 0.24 * s, strokeLinejoin: 'round' }), k.poly([q(0, 0.05), q(h * 0.7, 0.05), q(h, 0), q(h * 0.72, 0.72), q(0, 0.6)], { fill: dark }), k.poly([q(0.2, -0.5), q(h * 0.7, -0.6), q(h * 0.72, -0.3), q(0.2, -0.24)], { fill: light, opacity: 0.8 })];
  });
}

export function paint(ctx) {
  const { table: T, rules } = ctx;
  const k = kit(108);
  const rand = rng(71);
  const down = (x, y, s, rot, ...b) => put(x, 108 - y, s, rot, ...b); // a sprite on the playfield, s cm to the pixel
  const fires = T.fires.filter((f) => f.hot).map((f) => [f.x, f.y, 13]);
  const melt = [[26, 61], [26, 55.5], [23.8, 50], [27.6, 44.5], [24.4, 38.5], [28.4, 32.5], [30.4, 27], [27.4, 21], [24.4, 14.5], [26, 8], [26, -2]];
  const crack = (pts, w) => [k.curve(pts, { stroke: C.ember, strokeWidth: w * 3, opacity: 0.18 }), k.curve(pts, { stroke: C.ember, strokeWidth: w }), k.curve(pts, { stroke: C.warm, strokeWidth: w * 0.4 })];
  const coil = [[15.6, 21.8], [13.4, 26], [13.6, 32], [15.4, 38.4], [16.8, 44.6], [20.5, 50.2], [26, 52.2], [31.8, 50], [35.8, 44.2], [35.8, 38], [33.8, 32.5], [35.8, 27.6], [38, 23.4], [36.4, 18.8], [33.2, 18.4]];

  const back = [
    facets(k, rand, [0, 0, 56, 108], 5.2, [...fires, [26, 60, 16], [26, 6, 17], [26, 26, 11]]),
    fires.map(([x, y]) => k.circle(x, y, 9, { fill: 'url(#daGlow)', opacity: 0.55 })), k.circle(26, 58, 12, { fill: 'url(#daGlow)', opacity: 0.5 }), k.circle(8, 88, 13, { fill: 'url(#daJade)', opacity: 0.8 }),
    // the runnel: from the anvil down to the player
    k.ribbon(melt, 12, 22, { fill: '#b8441a', opacity: 0.16 }), k.ribbon(melt, 5.6, 9.4, { fill: C.ink }), k.ribbon(melt, 4.6, 8, { fill: '#7a240a' }), k.ribbon(melt, 3.4, 6.2, { fill: C.ember }),
    [-0.32, 0.02, 0.34].map((o, j) => k.curve(melt.map(([x, y], i) => [x + (o + 0.1 * Math.sin(i * 2.1 + j)) * (2.6 + 0.3 * i), y]), { stroke: [C.fire, C.warm, C.fire][j], strokeWidth: [0.8, 1.1, 0.6][j], strokeDasharray: ['5 2.2', '7 3.4 2 2', '3 2.6'][j], opacity: 0.9 })),
    // black crust adrift on it
    k.along(melt, 15).map(([x, y], i) => { const [w, side] = [0.9 + 0.75 * rand(), (i % 2 ? 1 : -1) * (0.8 + i * 0.09)]; return k.g({}, k.poly([[-1, -0.5], [-0.3, -0.9], [0.8, -0.6], [1, 0.3], [0.2, 0.9], [-0.8, 0.6]].map(([a, b]) => [x + side + a * w, y + b * w * 0.8]), { fill: '#3a120a', stroke: '#c2480f', strokeWidth: 0.14, strokeLinejoin: 'round' })); }),
    // stones and old iron in the rock
    [[45, 100, 0], [8, 98, 1], [47.4, 79.6, 2], [15.4, 69.8, 0], [46.8, 31.6, 1], [4.6, 34.8, 2], [18, 12.4, 0], [35, 11, 1]].map(([x, y, c], i) => k.g({}, [[-1, 0], [-0.4, 0.9], [0.5, 1], [1, 0.1], [0.2, -1]].map((p, j, all) => { const q = all[(j + 1) % 5]; return k.poly([[x, y], [x + p[0], y + p[1] * 0.9], [x + q[0], y + q[1] * 0.9]], { fill: [C.leaf, C.fire, '#8fe8ff'][c], opacity: n2(0.35 + 0.14 * ((j * 2 + i) % 5)), stroke: C.ink, strokeWidth: 0.1 }); }))),
    // cracks of fire in the upper cave
    crack([[13, 63], [10, 69], [6, 72], [4.6, 78], [2.4, 84], [3, 91]], 0.3), crack([[39, 68], [36.5, 73], [38.6, 78], [35, 82], [36.4, 87], [41, 90]], 0.3), crack([[36.5, 73], [31, 75.5], [28.6, 74.4]], 0.2), crack([[10, 69], [14.6, 72.4], [17.6, 77]], 0.2), crack([[41, 90], [46, 93], [47.5, 98]], 0.24),
    crack([[4, 6], [8, 12], [6.4, 15.6]], 0.24), crack([[48, 6], [43.6, 11], [46, 15]], 0.24),
    // crystals in the upper cave, and a ring of runes around the nest
    k.circle(44.6, 91, 8, { fill: 'url(#daJade)', opacity: 0.7 }), crystals(k, 48.6, 88, 1.25, 38, ['#145f78', '#3fb4d8', '#dcfaff']), crystals(k, 38.6, 74.6, 0.75, 12, ['#0f5c46', '#2fc495', '#d2ffea']),
    crystals(k, 5.6, 71.6, 0.85, -30, ['#0f5c46', '#2fc495', '#d2ffea']), crystals(k, 14.4, 71.4, 0.7, -10, ['#145f78', '#3fb4d8', '#dcfaff']), crystals(k, 46.2, 101.4, 0.8, 150, ['#0f5c46', '#2fc495', '#d2ffea']),
    k.circle(10.6, 86, 5.1, { fill: 'none', stroke: C.leaf, strokeWidth: 0.18, opacity: 0.8 }), k.circle(10.6, 86, 6.3, { fill: 'none', stroke: C.leaf, strokeWidth: 0.12, opacity: 0.6 }),
    Array.from({ length: 18 }, (_, i) => { const a = (i * Math.PI) / 9; const at = (r, o) => [10.6 + r * Math.cos(a + o), 86 + r * Math.sin(a + o)]; return k.line([[at(5.35, 0), at(6.05, 0), at(5.7, 0.09)], [at(6.05, -0.05), at(5.35, 0.05), at(5.7, 0.1)], [at(5.35, -0.04), at(6.05, 0), at(5.35, 0.06)]][i % 3], { stroke: C.mint, strokeWidth: 0.16, strokeLinejoin: 'round', opacity: 0.85 }); }),
    // the dragon, wound around the five metals
    body(k, coil, 3.9, 1.1, 0.5, -1),
    down(17.6, 21.4, 0.043, 2, head(1)),
    // its breath, and what it guards
    down(28.4, 19, [0.024, 0.032], 88, flame()),
  ];
  const label = (x, y, str, size, rot = 0, fill = C.warm) => k.text(x, y, str, { size, rot, fill, font: FONT, spacing: size * 0.08, stroke: C.ink, strokeWidth: size * 0.28, paintOrder: 'stroke', strokeLinejoin: 'round' });
  const front = [
    label(26, 103.6, 'THE CHIMNEYS', 1.5), label(12.2, 77.4, 'FLIGHT', 0.95, 0, C.mint),
    label(40.4, 84.4, 'TO THE NEST', 1.05, 16, C.mint),
    k.text(41.2, 34.9, 'BELLOWS', { size: 1.05, rot: 90, fill: '#ffeed2', font: FONT, spacing: 0.06, stroke: C.ink, strokeWidth: 0.35, paintOrder: 'stroke' }),
  ];

  // ---- backglass ------------------------------------------------------------------------------
  const r3 = rng(5);
  const long = [[1090, 250], [960, 190], [880, 250], [800, 200], [700, 128], [520, 118], [330, 128], [150, 118], [40, 200], [36, 310], [130, 372], [212, 330], [236, 268]];
  const glass = backglass([DEFS, P.blur('titleGlow', 14), P.rad('daSky', [[0, '#5a2a18'], [0.4, '#2a2030'], [1, '#080b14']], { cx: 0.62, cy: 0.42, r: 0.75 })], [
    P.rect(0, 0, 1024, 660, { fill: 'url(#daSky)' }),
    P.g({ opacity: 0.55 }, facets(P, r3, [0, 0, 1024, 660], 92, [[640, 300, 420]])),
    P.circle(640, 262, 330, { fill: 'url(#daGlow)', opacity: 0.9 }), P.rays(640, 236, 620, 18, { fill: C.warm, opacity: 0.07 }, 5, 0.42),
    // stalactites
    P.range(0, 1024, 0, [90, 40, 130, 34, 74, 20, 48, 14, 40, 12, 46, 20, 60, 28, 110, 44, 150, 70].map((h) => -h), { fill: C.ink }),
    // floor and gold
    P.range(0, 1024, 660, [330, 316, 330, 300, 286, 280, 268, 262, 262, 270, 284, 300, 330, 352, 372, 390], { fill: C.deep }), P.range(0, 1024, 660, [300, 290, 300, 280, 262, 250, 244, 240, 240, 246, 260, 280, 300, 322, 340, 356], { fill: C.night }),
    put(890, 372, 1, 0, heap(9, 7, 27)), put(110, 420, 1, 0, heap(4, 6, 24)),
    body(P, long, 66, 88, 11, 1),
    put(446, 300, [0.9, 1.75], 86, flame('#eafff5')), // its breath over the anvil
    put(352, 236, 1.28, 4, head(1.5)),
    put(700, 330, 1.18, 0, anvil()), P.ellipse(690, 414, 170, 22, { fill: C.ink, opacity: 0.4 }),
    put(694, 236, 1, 0, star(35)), put(792, 128, 1.02, 12, hammer()),
    Array.from({ length: 60 }, () => { const a = -Math.PI * r3(); const d = 60 + r3() * 230; return P.circle(694 + d * Math.cos(a), 244 + d * 0.72 * Math.sin(a), 1.5 + r3() * 3.4, { fill: r3() < 0.5 ? C.warm : C.fire, opacity: n2(1 - d / 340) }); }),
    P.rect(0, 0, 1024, 660, { fill: 'url(#daDark)', opacity: 0.55 }),
    title(P, "DRAGON'S ANVIL", 512, 62, 84, { fill: 'url(#daGold)', stroke: C.ink, font: FONT, glow: '#ff7a1a', spacing: 4 }),
  ]);

  // ---- chapter pictures -------------------------------------------------------------------------
  const scene = (glow, ...b) => picture([DEFS], [P.rect(0, 0, 256, 256, { fill: C.night }), P.g({ opacity: 0.8 }, facets(P, rng(12), [0, 0, 256, 256], 52, [])), P.circle(128, 128, 150, { fill: `url(#${glow})` }), b, P.rect(3, 3, 250, 250, { fill: 'none', stroke: C.gold, strokeWidth: 6, rx: 10 })]);
  return {
    'art/playfield.svg': playfield({ table: T, rules, defs: DEFS, style: { ink: C.ink, accent: C.fire, accent2: C.leaf, text: '#ffeed2', plate: C.deep, font: FONT }, back, front, marks: { story: { hide: true }, brazL: { size: 0.8 }, brazR: { size: 0.8 }, shotAnvil: { hide: true }, shotNest: { hide: true }, shotBellows: { hide: true } } }),
    'art/backglass.svg': glass,
    'art/chapters/light.svg': scene('daGlow', put(74, 150, 0.82, 0, brazier()), put(182, 150, 0.82, 0, brazier()), put(128, 66, 1, 0, P.circle(0, 0, 30, { fill: '#2a0d08', stroke: C.ember, strokeWidth: 7 }), path('M-20,-8 L-4,2 L-8,18 M-4,2 L14,-6 L22,8 M14,-6 L10,-22', { stroke: C.warm, strokeWidth: 6, fill: 'none', strokeLinejoin: 'round' }))),
    'art/chapters/bellows.svg': scene('daJade', put(110, 142, 0.76, -14, pump()), [0, 1, 2].map((i) => path(`M${206 - i * 4},${70 + i * 34} q14,-16 28,0 t24,-6`, { stroke: '#dfe9ff', strokeWidth: 8, fill: 'none', strokeLinecap: 'round', opacity: 0.85 }))),
    'art/chapters/gold.svg': scene('daGlow', put(128, 214, 1, 0, heap(3, 5, 21)), put(112, 92, 0.72, 10, head(0.2))),
    'art/chapters/glass.svg': scene('daJade', path('M20,210 C90,220 60,150 130,170 C200,190 180,110 236,60', { stroke: '#dfe9ff', strokeWidth: 10, fill: 'none', opacity: 0.5, strokeLinecap: 'round' }), P.circle(128, 122, 64, { fill: '#7df0ff', opacity: 0.35, stroke: '#eaffff', strokeWidth: 7 }), path('M128,162 C74,124 88,84 112,88 C122,90 128,100 128,106 C128,100 134,90 144,88 C168,84 182,124 128,162Z', { fill: '#ff8fc8', stroke: '#fff', strokeWidth: 4 }), P.ellipse(100, 90, 10, 18, { fill: '#fff', opacity: 0.85 }, -35)),
    'art/chapters/egg.svg': scene('daJade', put(128, 118, 1, 0, egg()), Array.from({ length: 11 }, (_, i) => P.curve([[24 + i * 4, 186 + (i % 3) * 9], [128, 226 - (i % 4) * 9], [232 - i * 4, 184 + (i % 2) * 14]], { stroke: i % 2 ? C.iron : C.ironLt, strokeWidth: 8 })), path('M94,96 L112,108 L122,92 L140,110 L156,96', { stroke: C.warm, strokeWidth: 6, fill: 'none', strokeLinejoin: 'round' })),
    'art/chapters/star.svg': scene('daGlow', put(122, 196, 0.84, 0, anvil()), put(126, 100, 1, 0, star(38))),
  };
}
