// The figures that stand on the tables, as lists of simple pieces (what a piece can be: src/render/parts/toys.js).
// (x, y) is where they stand. Those with an r get hit by the ball: they are that wide where it touches them. The others stand
// on the DECK in the table's top corners, and none is taller than 10 cm above the playfield: the scoreboard is behind them.
const DECK = -0.5;
const UP = Math.PI / 2; // stands a plate up, facing the player
const TAU = Math.PI * 2;

/** An arched outline, w wide and h high, for a window or a headstone. */
const arch = (w, h, n = 6) => [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [(w / 2) * Math.cos((i / n) * Math.PI), h - w / 2 + (w / 2) * Math.sin((i / n) * Math.PI)])];
/** Where a plate stands against a round wall: a radians to the right of the player's side. */
const against = (a, r, z) => ({ at: [r * Math.sin(a), -r * Math.cos(a), z], rot: [UP, a, 0] });
/** What holds a figure down: steel lugs that stick out from under it to r cm from its middle, a radians to the right of the player's side. */
const lugs = (r, ...turns) => turns.flatMap((a) => [
  { shape: 'plate', points: [[-0.46, -r], [0.46, -r], [0.46, 0], [-0.46, 0]], size: [0.1], at: [0, 0, 0.05], rot: [0, 0, a], round: 0.44, color: '#c8ccd4', metalness: 1, roughness: 0.25 },
  { shape: 'screw', size: [0.24], at: [(r - 0.48) * Math.sin(a), -(r - 0.48) * Math.cos(a), 0.1] },
]);
/** Three decimals are plenty. */
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));

export function lighthouse(x, y) {
  const wall = (z) => 1 + 0.5 * (Math.max(0, 7.8 - z) / 4.6) ** 1.7; // the tower's radius: wide at its foot, slim at the top
  const stone = { finish: 'cast', roughness: 0.95 };
  const paint = { finish: 'brick', grain: 0.5, roughness: 0.75 };
  const iron = { color: '#272a30', roughness: 0.55, finish: 'cast' };
  const white = '#f4efe2';
  const red = '#d8262c';
  const window = (a, z) => [
    { shape: 'plate', points: arch(0.6, 0.9), size: [0.2], ...against(a, wall(z), z), color: '#d8d0bc', ...stone },
    { shape: 'plate', points: arch(0.34, 0.64), size: [0.1], ...against(a, wall(z) + 0.09, z + 0.12), color: '#ffd98a', emissive: '#ffb84a', glow: 1.1 },
  ];
  return neat({
    id: 'lighthouse', x, y, z: DECK, spin: 0.8,
    base: [
      { shape: 'rock', size: [6.6, 5.6, 2.6], at: [0, 0, 0.1], seed: 4, color: '#8b8577', fade: '#2b3331', ...stone },
      { shape: 'rock', size: [2.7, 2.2, 1.9], at: [-2.1, -1.2, 0.3], seed: 9, color: '#7c776b', fade: '#2b3331', ...stone },
      { shape: 'rock', size: [2.2, 1.9, 1.7], at: [1.9, -1.9, 0.2], seed: 12, color: '#948d7e', fade: '#2b3331', ...stone },
      { shape: 'rock', size: [2.4, 2.4, 2.1], at: [2.2, 0.9, 0.3], seed: 17, color: '#7c776b', fade: '#2b3331', ...stone },
      ...lugs(3.7, -1.5, 2.4),
      // the granite foot, with a door and its steps. Hidden ends of round pieces are left open, here and below
      { shape: 'turned', outline: [[2, 0.8], [1.74, 3]], color: '#c9c2b0', fade: '#7d776a', finish: 'stone', grain: 0.5, deep: 1, roughness: 0.9 },
      { shape: 'turned', outline: [[1.7, 2.9], [1.86, 2.9], [1.86, 3.1], [1.6, 3.24], [1.4, 3.24]], round: 0.06, color: '#d8d0bc', ...stone },
      ...[[2.12, 1.08], [2.34, 0.9]].map(([r, z]) => ({ shape: 'box', size: [1.1, 0.5, 0.2], at: [r * Math.sin(0.5), -r * Math.cos(0.5), z], rot: [0, 0, 0.5], round: 0.05, color: '#d8d0bc', ...stone })),
      { shape: 'plate', points: arch(1, 1.6), size: [0.3], ...against(0.5, 1.82, 1.15), color: '#d8d0bc', ...stone },
      { shape: 'plate', points: arch(0.7, 1.36), size: [0.14], ...against(0.5, 1.96, 1.15), color: '#2f5d50', roughness: 0.4 },
      // the tower, in painted bands
      ...[white, red, white, red, white].map((color, i) => { const z = 3.2 + i * 0.92; return { shape: 'turned', outline: [[wall(z), z], [wall(z + 0.46), z + 0.46, 3], [wall(z + 0.92), z + 0.92]], color, ...paint }; }),
      ...window(-0.25, 4.3), ...window(0.3, 6.15), ...window(2, 5.2), ...window(-2.2, 5.6),
      // the gallery on its brackets, and the railing
      { shape: 'plate', points: [[0, 0], [0.5, 0.5], [0.5, 0.62], [0, 0.62]], size: [0.14], at: [0.95, 0, 7.36], rot: [UP, 0, 0], round: 0.04, around: 12, ...iron },
      { shape: 'turned', outline: [[0.9, 7.94], [1.44, 7.94], [1.5, 8.02], [1.5, 8.12], [0.8, 8.12]], round: 0.03, ...iron },
      { shape: 'rod', points: [[1.4, 0, 8.1], [1.4, 0, 8.72]], size: [0.035], around: 14, ...iron, color: white },
      { shape: 'torus', size: [1.4, 0.04], at: [0, 0, 8.74], rot: [UP, 0, 0], ...iron, color: white },
      { shape: 'torus', size: [1.4, 0.025], at: [0, 0, 8.44], rot: [UP, 0, 0], ...iron, color: white },
      // the lantern room: a low wall, glazing bars, and a dome
      { shape: 'turned', outline: [[0.86, 8.09], [0.86, 8.35], [0.4, 8.35]], round: 0.04, color: red, roughness: 0.4 },
      { shape: 'rod', points: [[0.8, 0, 8.3], [0.8, 0, 9.4]], size: [0.04], around: 8, ...iron },
      { shape: 'turned', outline: [[0.5, 9.34], [1.06, 9.34], [1.08, 9.44], [0.94, 9.62, 0.2], [0.6, 9.86, 0.4], [0.16, 9.98], [0, 9.98]], round: 0.04, grooves: { n: 12, deep: 0.05, from: 9.46 }, color: red, roughness: 0.4 },
      { shape: 'sphere', size: [0.15], at: [0, 0, 10.06], color: red, roughness: 0.4 },
      { shape: 'cone', size: [0.04, 0.4], at: [0, 0, 10.3], ...iron },
    ],
    parts: [ // the lens turns: rings of prisms, and four bull's-eyes that flash by
      { shape: 'turned', outline: [[0.4, 8.36], [0.5, 8.5], [0.45, 8.54], [0.56, 8.68], [0.51, 8.72], [0.58, 8.86], [0.51, 9], [0.56, 9.04], [0.45, 9.18], [0.5, 9.22], [0.4, 9.36]], round: 0.02, color: '#fff1b0', emissive: '#ffb938', glow: 1.2, roughness: 0.15 },
      { shape: 'sphere', size: [0.24, 0.14, 0.24], at: [0, -0.52, 8.86], around: 4, color: '#fff1b0', emissive: '#ffe08a', glow: 5 },
    ],
  });
}

export const ghost = (x, y) => neat({
  id: 'ghost', x, y, r: 1.7, points: 1500,
  base: [
    { shape: 'cyl', size: [1.56, 1.5, 0.24], at: [0, 0, 0.12], color: '#2a1b3d', roughness: 0.8, finish: 'rubber' },
    { shape: 'spring', size: [0.6, 0.09, 1.7, 5], at: [0, 0, 0.2], color: '#c8ccd4', metalness: 1, roughness: 0.25 },
  ],
  parts: [
    { shape: 'turned', outline: [[0, 0.95], [1.3, 0.95], [1.5, 0.5], [1.6, 0.3, 0.05], [1.67, 0.6], [1.67, 1.5, 1], [1.6, 2.3, 1.5], [1.38, 3.2, 1.5], [1.2, 4, 1], [1.16, 4.6, 0.8], [0.98, 5.2, 0.6], [0.56, 5.65, 0.6], [0, 5.8]], grooves: { n: 11, deep: 0.13, from: 0.2, to: 3.5 }, wave: [5, 0.15], rough: 0.06, color: '#eafff2', fade: '#7fcfa0', emissive: '#7dffb0', glow: 0.35, roughness: 0.6 },
    { shape: 'turned', outline: [[0, -0.8], [0.4, -0.8, 0.3], [0.5, -0.3, 0.6], [0.34, 0.5, 0.6], [0.28, 0.8, 0.26], [0, 0.86]], grooves: { n: 6, deep: 0.08, from: -0.7, to: 0.3 }, at: [1.45, -0.3, 3.75], rot: [0, 1, 0], mirror: true, color: '#eafff2', fade: '#c4f0d4', emissive: '#7dffb0', glow: 0.35, roughness: 0.6 },
    { shape: 'sphere', size: [0.24, 0.12, 0.36], at: [0.42, -0.98, 4.85], rot: [-0.45, 0, 0], mirror: true, color: '#0a0a12', roughness: 0.15 },
    { shape: 'sphere', size: [0.06], at: [0.5, -1.12, 5.02], mirror: true, color: '#ffffff', roughness: 0.15 },
    { shape: 'sphere', size: [0.25, 0.12, 0.38], at: [0, -1.17, 4.05], rot: [-0.1, 0, 0], color: '#0a0a12', roughness: 0.15 },
  ],
});

/** One on each side: a slab with a chipped corner on the left, a cross on the right. */
export function tombstone(x, y) {
  const stone = { finish: 'cast', roughness: 0.95, color: '#98a0ac', fade: '#56614f' };
  const slab = arch(3.4, 6, 12);
  slab.splice(2, 6, [1.7, 4.1], [1.42, 4.3], [1.3, 4.85], [0.95, 5], [0.8, 5.72]);
  return neat({
    id: 'tomb' + Math.round(x), x, y, z: DECK,
    base: [
      { shape: 'turned', outline: [[3.3, -0.2], [3.1, 0.35, 0.5], [2.1, 0.8, 1], [0, 1]], rough: 0.5, seed: Math.round(x), color: '#4c6138', fade: '#2a2119', finish: 'fur', grain: 0.6, roughness: 1 },
      ...lugs(3.9, ...(x < 28 ? [-1.5, 2.4] : [1.5, -2.4])),
      ...[[-2.3, -0.7, 0.55], [2.1, -1.1, 0.5], [1.7, 1.5, 0.5]].map(([a, b, h], i) => ({ shape: 'rock', size: [0.9 - i * 0.15, 0.8, 0.6], at: [a, b, h], seed: i + 2, ...stone })),
    ],
    parts: x < 28 ? [
      { shape: 'plate', points: slab, size: [0.95], at: [0, 0.1, 0.5], rot: [UP - 0.09, 0, 0.05], round: 0.12, rough: 0.16, ...stone, relief: [
        { emblem: 'skull', size: 0.78, at: [-0.1, 4.55], cut: true }, { text: 'HERE LIES', size: 0.55, at: [0, 3.25], cut: true }, { text: 'BALL 3', size: 0.85, at: [0, 2.4], cut: true }] },
    ] : [
      { shape: 'box', size: [2.7, 1.7, 0.8], at: [0, 0, 1.1], round: 0.1, rough: 0.12, ...stone },
      { shape: 'box', size: [2, 1.3, 0.6], at: [0, 0, 1.75], round: 0.1, rough: 0.12, ...stone },
      { shape: 'plate', points: [[-0.48, 0], [0.48, 0], [0.4, 2.1], [1.6, 2], [1.6, 3], [0.4, 2.9], [0.5, 4.4], [-0.5, 4.4], [-0.4, 2.9], [-1.6, 3], [-1.6, 2], [-0.4, 2.1]], size: [0.6], at: [0, 0, 1.9], rot: [UP - 0.05, 0, -0.07], round: 0.08, rough: 0.12, ...stone, relief: { text: 'TILT', size: 0.62, at: [0, 2.5], cut: true } },
      { shape: 'torus', size: [1.08, 0.17], at: [0.17, 0.13, 4.4], rot: [-0.05, 0.07, 0], rough: 0.08, ...stone },
    ],
  });
}

export const bunny = (x, y) => {
  const vinyl = { roughness: 0.38 };
  const white = '#ffffff';
  const pink = '#ff8fc7';
  const ear = [[0, 0], [0.26, 0, 0.1], [0.4, 0.8, 0.8], [0.3, 1.6, 0.6], [0.12, 1.95, 0.12], [0, 2]];
  return neat({
    id: 'bunny', x, y, r: 1.6, points: 1000,
    parts: [
      { shape: 'turned', outline: [[0, 0.08], [1.2, 0.08, 0.2], [1.5, 0.5, 0.6], [1.57, 1.2, 1.2], [1.42, 2.1, 1.2], [1.02, 2.8, 0.6], [0.8, 3.1], [0, 3.1]], color: pink, fade: '#f070b0', ...vinyl },
      { shape: 'torus', size: [0.9, 0.17], at: [0, 0, 3], rot: [UP, 0, 0], color: '#ffd84a', ...vinyl },
      { shape: 'plate', points: Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.19 : 0.42; return [r * Math.sin((i * TAU) / 10), r * Math.cos((i * TAU) / 10)]; }), size: [0.14], at: [0, -1.36, 2.12], rot: [UP - 0.3, 0, 0], round: 0.05, color: '#ffd84a', ...vinyl },
      { shape: 'sphere', size: [0.52, 0.76, 0.25], at: [0.7, -1.08, 0.26], mirror: true, color: white, ...vinyl },
      // the head
      { shape: 'sphere', size: [1.3, 1.12, 1.06], at: [0, -0.05, 4], color: white, ...vinyl },
      { shape: 'sphere', size: [0.26, 0.2, 0.2], at: [0.2, -1.05, 3.86], mirror: true, color: white, ...vinyl },
      { shape: 'sphere', size: [0.15, 0.1, 0.1], at: [0, -1.24, 4.02], color: '#ff5f9e', ...vinyl },
      { shape: 'sphere', size: [0.16, 0.08, 0.24], at: [0.47, -0.98, 4.32], rot: [-0.3, 0, 0], mirror: true, color: '#1b1b2a', ...vinyl },
      { shape: 'sphere', size: [0.05], at: [0.53, -1.04, 4.42], mirror: true, color: white, ...vinyl },
      { shape: 'sphere', size: [0.22, 0.05, 0.15], at: [0.82, -0.83, 3.92], rot: [0, 0, 0.75], mirror: true, color: '#ffb0d6', ...vinyl },
      { shape: 'turned', outline: ear, size: [1, 0.55, 1], at: [-0.5, 0.1, 4.8], rot: [0, -0.2, 0], color: white, ...vinyl },
      { shape: 'turned', outline: ear, size: [0.62, 0.4, 0.78], at: [-0.55, -0.02, 5], rot: [0, -0.2, 0], color: '#ffb0d6', ...vinyl },
      { shape: 'turned', outline: ear, size: [1, 0.55, 0.62], at: [0.5, 0.1, 4.8], rot: [0, 0.25, 0], color: white, ...vinyl },
      { shape: 'turned', outline: ear, size: [1, 0.5, 0.6], at: [0.74, 0.02, 5.75], rot: [0.5, 1.9, 0], color: white, ...vinyl },
      // arms up, and a carrot
      { shape: 'turned', outline: [[0, 0], [0.36, 0, 0.3], [0.3, 1, 0.2], [0, 1.05]], at: [0.98, -0.1, 2.35], rot: [0, 0.75, 0], mirror: true, color: pink, ...vinyl },
      { shape: 'sphere', size: [0.38, 0.34, 0.38], at: [1.8, -0.15, 3.22], mirror: true, color: white, ...vinyl },
      { shape: 'turned', outline: [[0, -0.9], [0.08, -0.86], [0.3, 0.3], [0.26, 0.5, 0.2], [0, 0.56]], grooves: { n: 5, deep: 0.03 }, at: [1.86, -0.5, 3.5], rot: [0.5, 0.35, 0], color: '#ff8a2a', ...vinyl },
      { shape: 'sphere', size: [0.09, 0.05, 0.32], at: [2.05, -0.78, 4.25], rot: [0.5, 0.2, 0], color: '#48b04a', ...vinyl },
      { shape: 'sphere', size: [0.09, 0.05, 0.3], at: [2.18, -0.74, 4.18], rot: [0.5, 0.8, 0], color: '#48b04a', ...vinyl },
      // a cotton tail, low enough that the ball rolls over it
      ...Array.from({ length: 8 }, (_, i) => { const h = 1 - (i + 0.5) / 4; const q = Math.sqrt(1 - h * h); const a = i * 2.4; return { shape: 'sphere', size: [0.21], at: [0.2 * q * Math.cos(a), 1.48 + 0.18 * h, 0.42 + 0.2 * q * Math.sin(a)], color: white, ...vinyl }; }),
    ],
  });
};

export const rocket = (x, y) => {
  const paint = { roughness: 0.3 };
  const steel = { color: '#c8ccd4', metalness: 1, roughness: 0.25 };
  const dust = { finish: 'cast', grain: 1.5, roughness: 0.95 };
  const white = '#f5f7ff';
  const red = '#ff4d6d';
  return neat({
    id: 'rocket', x, y, z: DECK, spin: 0.6,
    base: [
      { shape: 'turned', outline: [[3.3, -0.2], [3.1, 0.3, 0.3], [2.4, 0.62, 0.5], [0, 0.7]], rough: 0.3, color: '#e9dba0', fade: '#8f7f56', ...dust },
      ...[[-2.35, -0.4, 0.44], [-1.5, -1.85, 0.52], [2.25, 0.8, 0.52], [1.4, 2.05, 0.42], [-1.75, 1.6, 0.56], [2.05, -1.35, 0.38], [0.3, -2.45, 0.3], [-0.3, 2.5, 0.34]].map(([a, b, r]) => ({ shape: 'turned', outline: [[r * 1.6, -0.02], [r, 0.12, 0.06], [r * 0.7, -0.04, 0.2], [0, -0.1]], at: [a, b, 0.94 - 0.13 * Math.hypot(a, b)], rot: [-b * 0.12, a * 0.12, 0], color: '#f0e2a8', fade: '#8f7f56', ...dust })),
      ...lugs(3.9, ...(x < 28 ? [-1.5, 2.4] : [1.5, -2.4])),
      { shape: 'turned', outline: [[1.5, 0.4], [1.5, 0.8], [1.3, 0.86], [1.2, 0.76], [0, 0.76]], round: 0.04, ...steel },
      { shape: 'sphere', size: [0.12, 0.12, 0.08], at: [0.98, 0, 0.76], around: 8, ...steel },
    ],
    parts: [
      { shape: 'turned', outline: [[0, 1.9], [0.66, 1.9], [1, 2.6, 2], [1.24, 3.7, 0.02], [1.2, 3.73, 0.02], [1.2, 3.77, 0.02], [1.25, 3.8, 0.02], [1.3, 4.9, 4], [1.22, 6.1, 0.02], [1.17, 6.13, 0.02], [1.17, 6.17, 0.02], [1.21, 6.2, 0.02], [0.98, 7.3]], color: white, ...paint },
      { shape: 'turned', outline: [[0.98, 7.3], [1.04, 7.32], [1.04, 7.5], [0.92, 7.55], [0.62, 8.5, 2], [0.22, 9.5, 0.6], [0, 9.75]], round: 0.04, color: red, ...paint },
      { shape: 'sphere', size: [0.045], at: [0, -1.21, 3.55], around: 18, color: white, ...paint },
      { shape: 'sphere', size: [0.045], at: [0, -1.25, 3.97], around: 18, color: white, ...paint },
      { shape: 'sphere', size: [0.045], at: [0, -1.23, 5.95], around: 18, color: white, ...paint },
      { shape: 'torus', size: [0.44, 0.09], at: [0, -1.25, 5.05], around: 3, ...steel },
      { shape: 'sphere', size: [0.4, 0.14, 0.4], at: [0, -1.24, 5.05], around: 3, color: '#7fe3ff', emissive: '#48c8ff', glow: 1.2, roughness: 0.1 },
      { shape: 'plate', points: [[0.9, 3.9], [1.24, 3.7], [2.1, 2.3], [2.5, 1.1], [2.5, 0.85], [2.2, 0.85], [1.7, 1.7], [0.6, 2.2]], size: [0.2], rot: [UP, 0, 0], round: 0.12, around: 4, color: red, ...paint },
      { shape: 'turned', outline: [[0, 1.3], [0.62, 1.3], [0.66, 1.34], [0.46, 1.75, 0.3], [0.56, 1.98], [0, 1.98]], round: 0.03, ...steel },
      { shape: 'turned', outline: [[0, 0.72], [0.22, 0.78, 0.1], [0.46, 1.15, 0.3], [0.4, 1.36], [0, 1.36]], grooves: { n: 6, deep: 0.08 }, color: '#ffd24a', emissive: '#ff9a1f', glow: 2.5 },
      { shape: 'rod', points: [[0, 0, 9.7], [0, 0, 10.1]], size: [0.035], ...steel },
      { shape: 'sphere', size: [0.13], at: [0, 0, 10.16], color: red, ...paint },
    ],
  });
};

export const burger = (x, y) => {
  const food = { roughness: 0.55 };
  const bun = { color: '#c47f36', fade: '#ecc487', ...food };
  return neat({
    id: 'burger', x, y, r: 1.9, points: 1000,
    parts: [
      { shape: 'turned', outline: [[0.9, 0.05], [1.55, 0.05, 0.2], [1.84, 0.4, 0.3], [1.86, 0.8, 0.2], [1.66, 0.98], [1.2, 0.98]], ...bun, color: '#ecc487', fade: '#b9742f' },
      { shape: 'turned', outline: [[1.3, 0.9], [1.3, 2.5]], color: '#4a2413', ...food }, // so that you cannot look through between the layers
      { shape: 'turned', outline: [[1.2, 1.06], [1.87, 1.06], [1.87, 1.13], [1.2, 1.13]], round: 0.02, wave: [11, 0.14], rough: 0.08, color: '#5fc152', fade: '#2f8a3a', ...food },
      { shape: 'turned', outline: [[1.2, 1.1], [1.6, 1.1], [1.8, 1.3, 0.2], [1.8, 1.65, 0.2], [1.6, 1.85], [1, 1.85]], rough: 0.14, deep: 3, color: '#6b3a1e', fade: '#3f1f10', finish: 'cast', roughness: 0.8 },
      { shape: 'turned', outline: [[1, 1.92], [1.9, 1.92], [1.92, 1.98], [1.9, 2.04], [1, 2.04]], round: 0.05, grooves: { n: 4, deep: 0.42 }, wave: [4, -0.34], rough: 0.08, rot: [0, 0, 0.5], color: '#ffc928', ...food },
      { shape: 'turned', outline: [[1, 2.06], [1.56, 2.06], [1.62, 2.15], [1.56, 2.24], [1, 2.24]], round: 0.06, color: '#e23b2e', ...food },
      { shape: 'turned', outline: [[1.1, 2.32], [1.94, 2.32], [1.94, 2.39], [1.1, 2.39]], round: 0.02, wave: [9, 0.15], rough: 0.08, seed: 5, color: '#5fc152', fade: '#2f8a3a', ...food },
      { shape: 'turned', outline: [[1.2, 2.42], [1.6, 2.42], [1.86, 2.62, 0.2], [1.82, 3.05, 1], [1.36, 3.66, 1], [0.6, 3.92, 1], [0, 3.96]], rough: 0.06, ...bun },
      ...[[0.35, 0.3, 3.93], [0.9, 0.1, 3.82], [0.75, 0.85, 3.65], [1.25, 0.5, 3.6], [1.45, -0.25, 3.45], [1.1, 1.15, 3.33], [1.72, 0.2, 3.1]].map(([a, b, h], i) => ({ shape: 'sphere', size: [0.11, 0.065, 0.045], at: [a, b, h], rot: [-b * 0.5, a * 0.5, i * 1.3], around: 5, color: '#fbeccb', ...food })),
    ],
  });
};

export const shake = (x, y) => {
  const glass = { color: '#e8f8ff', opacity: 0.3, roughness: 0.05 };
  const soft = { roughness: 0.4 };
  /** A coil of cream that winds inwards from radius a to b and up from height low to high. Both its ends dive into what is below it. */
  const coil = (turns, [a, b], [low, high]) => Array.from({ length: turns * 16 + 1 }, (_, i) => {
    const t = i / (turns * 16);
    const [first, last] = [Math.max(0, 1 - t * turns * 3.5), Math.max(0, 1 - (1 - t) * turns * 3.5)];
    const r = a + (b - a) * t - 0.3 * first;
    return [r * Math.cos(t * turns * TAU), r * Math.sin(t * turns * TAU), low + (high - low) * t - 0.6 * first - 0.4 * last * last];
  });
  const straw = (t) => [0.35 + 0.75 * t, 0.35, 6 + 4 * t];
  return neat({
    id: 'shake', x, y, z: DECK,
    base: [
      { shape: 'turned', outline: [[1.4, 0], [2.2, 0.34, 0.3], [2.3, 0.46], [2.18, 0.5], [1.4, 0.22, 0.2], [0, 0.2]], round: 0.05, color: '#c8ccd4', metalness: 1, roughness: 0.25 },
      { shape: 'screw', size: [0.2], at: [1.36, 0, 0.21], around: 3 },
    ],
    parts: [
      { shape: 'turned', outline: [[1.2, 0.24], [1.24, 0.38], [0.56, 0.7, 0.3], [0.36, 1.1, 0.3], [0.5, 1.5, 0.3], [0.8, 1.8]], round: 0.05, ...glass },
      { shape: 'turned', outline: [[0.8, 1.8], [0.98, 2.05, 0.5], [1.2, 3.6, 3], [1.4, 5.6, 2], [1.62, 6.5], [1.54, 6.52], [1.36, 5.7]], round: 0.05, grooves: { n: 12, deep: 0.12, from: 1.9, to: 5.7 }, ...glass },
      { shape: 'turned', outline: [[0.3, 1.8], [0.7, 1.95, 0.3], [1.08, 3.6, 3], [1.27, 5.6, 2], [1.4, 6.35], [0, 6.35]], round: 0, grooves: { n: 12, deep: 0.1, from: 2.2, to: 5.7 }, color: '#ff9ccb', fade: '#f27fb8', ...soft },
      { shape: 'rod', points: coil(2.25, [1.02, 0.62], [6.55, 7.4]), size: [0.46], round: 0, color: '#fff6ea', ...soft },
      { shape: 'rod', points: coil(1.5, [0.58, 0.36], [7.55, 8]), size: [0.32], round: 0, color: '#fff6ea', ...soft },
      { shape: 'turned', outline: [[0, 7.8], [0.5, 7.8], [0.46, 8.1, 0.2], [0.12, 8.6], [0, 8.65]], color: '#fff6ea', ...soft },
      { shape: 'turned', outline: [[0, -0.42], [0.2, -0.4, 0.2], [0.42, 0, 0.42], [0.3, 0.36, 0.2], [0.1, 0.33, 0.1], [0, 0.28]], at: [-0.1, -0.2, 8.45], color: '#e0142c', emissive: '#e0142c', glow: 0.35, roughness: 0.15 },
      { shape: 'rod', points: [[-0.1, -0.2, 8.72], [-0.15, -0.2, 9.2], [-0.5, -0.1, 9.6]], size: [0.035], round: 0.5, color: '#7a9a3a', ...soft },
      ...Array.from({ length: 10 }, (_, i) => ({ shape: 'cyl', size: [0.15, 0.15, 0.408], round: 0.01, at: straw((i + 0.5) / 10), rot: [0, 0.185, 0], color: i % 2 ? '#ffffff' : '#28d7d0', ...soft })),
    ],
  });
};
