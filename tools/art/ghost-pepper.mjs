// Art for Ghost Pepper: a tiled kitchen after closing time. A cauldron in the middle, steam that has faces, checkered
// floor below, garlands of dried chillies. The upper half stays dark, or the ghosts in the glass could not be seen.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = { night: '#0b0508', wine: '#2a0d14', brick: '#43151a', red: '#d8321c', hot: '#ff5a2a', gold: '#ffb02e', cream: '#f0dcb4', lime: '#4fcf45', leaf: '#2c7a2f', cyan: '#7df0ff', deep: '#123a48', violet: '#b69af0', iron: '#1b2026', ironHi: '#4a5560' };
const FONT = '"Trebuchet MS", "Arial Black", sans-serif';
const P = kit();

// A shape in its own frame, y up, put down at x, y. u: 1 on the playfield, -1 in a picture
const at = (x, y, s, u, tilt = 0) => { const [c, n] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)]; return ([a, b]) => [x + (a * c - b * n) * s, y + u * (a * n + b * c) * s]; };
const BODY = [[0, -1.5], [0.22, -1.1], [0.52, -0.35], [0.68, 0.35], [0.5, 0.84], [0, 0.95], [-0.5, 0.84], [-0.68, 0.35], [-0.5, -0.35], [-0.12, -1.05]];
const LANTERN = [[0, -1.25], [0.3, -0.85], [0.8, -0.3], [0.86, 0.3], [0.5, 0.75], [0, 0.72], [-0.5, 0.75], [-0.86, 0.3], [-0.8, -0.3], [-0.26, -0.85]];
/** A chilli, about 2.6 s high. face: 'glad', 'angry', 'boo' or null. */
function pepper(k, u, x, y, s, fill, { tilt = 0, face = null, shape = BODY, opacity = 1, stem = C.leaf } = {}) {
  const m = at(x, y, s, u, tilt);
  const dot = (a, b, rx, ry, a2) => { const [px, py] = m([a, b]); return k.ellipse(px, py, rx * s, ry * s, a2, tilt); };
  const out = [
    k.curve([[0, 0.9], [0.04, 1.2], [0.3, 1.5]].map(m), { stroke: stem, strokeWidth: 0.2 * s }),
    k.blob(shape.map(m), { fill }), k.blob([[-0.42, 0.62], [-0.52, 0.2], [-0.4, -0.3], [-0.34, 0.1], [-0.3, 0.55]].map(m), { fill: '#fff', opacity: 0.35 }),
    k.blob([[0, 1.08], [0.5, 0.92], [0.56, 0.7], [0.25, 0.8], [0, 0.62], [-0.25, 0.8], [-0.56, 0.7], [-0.5, 0.92]].map(m), { fill: stem }),
  ];
  if (face) {
    const boo = face === 'boo';
    for (const d of [-1, 1]) {
      out.push(dot(d * 0.24, 0.3, 0.17, boo ? 0.23 : 0.2, { fill: boo ? C.night : '#fff' }));
      if (!boo) out.push(dot(d * 0.21, 0.27, 0.08, 0.11, { fill: C.night }));
      if (face === 'angry') out.push(k.line([[d * 0.46, 0.66], [d * 0.08, 0.46]].map(m), { stroke: C.night, strokeWidth: 0.12 * s, strokeLinecap: 'round' }));
    }
    out.push(face === 'glad' ? k.curve([[-0.24, -0.06], [0, -0.22], [0.24, -0.06]].map(m), { stroke: C.night, strokeWidth: 0.1 * s }) : dot(0, -0.2, boo ? 0.14 : 0.24, boo ? 0.22 : 0.1, { fill: C.night }));
  }
  return k.g({ opacity }, out);
}
const REAPER = [[0, -1.7], [0.3, -1.15], [0.95, -0.55], [1.12, 0.2], [0.82, 0.8], [0.3, 1], [0, 0.86], [-0.3, 1], [-0.82, 0.8], [-1.12, 0.2], [-0.95, -0.55], [-0.36, -1.1]];
function reaper(k, u, x, y, s, tilt = 0) {
  const m = at(x, y, s, u, tilt);
  return [
    k.line([[1.35, -1.5], [1.5, 1.5]].map(m), { stroke: '#a8743a', strokeWidth: 0.12 * s }), k.blob([[1.55, 1.55], [0.9, 1.85], [0.1, 1.62], [-0.4, 1.05], [0.3, 1.4], [0.95, 1.5], [1.5, 1.3]].map(m), { fill: '#d8f2ff' }),
    pepper(k, u, x, y, s, 'url(#gpReaper)', { tilt, shape: REAPER }),
    [-1, 1].map((d) => [k.poly([[d * 0.72, 0.5], [d * 0.12, 0.2], [d * 0.3, 0.02], [d * 0.62, 0.06]].map(m), { fill: '#ffe14a' }), k.circle(...m([d * 0.38, 0.17]), 0.07 * s, { fill: C.night })]),
    k.poly([[-0.62, -0.22], [-0.4, -0.32], [-0.28, -0.2], [-0.1, -0.36], [0.1, -0.2], [0.28, -0.36], [0.42, -0.2], [0.62, -0.22], [0.36, -0.58], [0, -0.68], [-0.36, -0.58]].map(m), { fill: C.night }),
  ];
}
const defs = (k) => [
  k.lin('gpWall', [[0, '#12060c'], [0.55, '#230b12'], [1, '#43151a']]), k.lin('gpGreen', [[0, '#7dee6a'], [1, '#14702c']]), k.lin('gpOrange', [[0, '#ffc04a'], [1, '#d4420c']]), k.lin('gpPale', [[0, '#e6fbff'], [1, '#4a9ab8']]), k.lin('gpViolet', [[0, '#f0e2ff'], [1, '#7a4fc0']]), k.lin('gpReaper', [[0, '#ff5a2a'], [1, '#7a0606']]),
  k.rad('gpGlow', [[0, C.hot, 0.55], [1, C.hot, 0]]), k.rad('gpCold', [[0, C.cyan, 0.4], [1, C.cyan, 0]]), k.lin('gpIron', [[0, '#4a5560'], [0.35, '#1b2026'], [1, '#0c0f12']]),
];

// ---- the playfield ------------------------------------------------------------------------------------------
function field({ table, rules }) {
  const k = kit(table.length);
  const r = rng(11);
  const tiles = [];
  for (let j = 0; j < 14; j++) for (let i = -1; i < 11; i++) tiles.push(k.rect(i * 5.6 + (j % 2) * 2.8, 54 + j * 4, 5.35, 3.75, { rx: 0.3, fill: r() < 0.12 ? '#2e1219' : '#1d0a11', opacity: 0.55 + 0.45 * r() }));
  const floor = [];
  for (let j = 0; j < 12; j++) for (let i = 0; i < 14; i++) if ((i + j) % 2) floor.push(k.rect(i * 4, j * 4, 4, 4, { fill: '#5a1a17', opacity: 0.75 }));
  const steam = (pts, w, o) => k.ribbon(pts, w, 0.4, { fill: C.cyan, opacity: o });
  const garland = (x0, x1, y, n) => [k.curve([[x0, y], [(x0 + x1) / 2, y - 2.2], [x1, y]], { stroke: '#7a5a34', strokeWidth: 0.25 }), Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return pepper(k, 1, x0 + (x1 - x0) * t, y - 8.8 * t * (1 - t) - 1.5, 0.95, i % 3 === 1 ? 'url(#gpOrange)' : C.red, { tilt: 12 * Math.sin(i * 2.3) }); })];
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#gpWall)' }), tiles,
    k.rect(0, 0, 56, 48, { fill: '#2b0c10' }), floor, k.rect(0, 47.4, 56, 1, { fill: C.gold, opacity: 0.7 }), k.rect(0, 46.8, 56, 0.35, { fill: C.night }),
    k.circle(26, 72, 22, { fill: 'url(#gpGlow)', opacity: 0.6 }), k.circle(26, 60, 17, { fill: 'url(#gpCold)', opacity: 0.45 }),
    // steam out of the pot, with somebody in it
    steam([[20, 76], [14, 82], [19, 89], [13, 97], [18, 105]], 5, 0.13), steam([[32, 76], [39, 82], [33, 90], [40, 98], [35, 106]], 5, 0.13), steam([[26, 78], [23, 88], [28, 96], [25, 107]], 6, 0.1),
    // the cauldron
    k.blob([[14.6, 76], [15.6, 67], [20, 62.6], [26, 61.4], [32, 62.6], [36.4, 67], [37.4, 76], [32, 78.4], [20, 78.4]], { fill: 'url(#gpIron)' }), k.ellipse(26, 76.4, 12, 2.9, { fill: C.ironHi }), k.ellipse(26, 76.4, 10.6, 2.2, { fill: '#c23a12' }),
    [[19, 76.6, 0.8], [23, 75.6, 0.55], [31, 77, 0.7], [33.6, 76, 0.45]].map(([x, y, q]) => k.circle(x, y, q, { fill: C.gold, opacity: 0.8 })), k.curve([[17, 73], [17.6, 68], [20, 65]], { stroke: '#8fa0ae', strokeWidth: 0.5, opacity: 0.5 }),
    [[17, 60.6], [21, 59.6], [26, 59.2], [31, 59.6], [35, 60.6]].map(([x, y], i) => k.blob([[x - 1.5, y - 1.6], [x - 0.9, y + 0.6], [x, y + 2.2 + (i % 2)], [x + 0.9, y + 0.5], [x + 1.5, y - 1.6]], { fill: i % 2 ? C.gold : C.hot, opacity: 0.55 })),
    garland(6.5, 45.5, 95.2, 9),
    // the way to the ramp is a spilt bottle of milk
    k.blob([[48.4, 64], [51, 58], [49.6, 50], [51.2, 41], [48.4, 36], [45.6, 42], [46.6, 50], [44.6, 57]], { fill: '#d9ccb8', opacity: 0.4 }),
    pepper(k, 1, 9, 39, 2.5, 'url(#gpGreen)', { tilt: 14, face: 'glad' }), pepper(k, 1, 42.6, 39, 2.3, 'url(#gpOrange)', { tilt: -14, face: 'angry', shape: LANTERN }),
    pepper(k, 1, 26, 16, 3, 'url(#gpPale)', { face: 'boo', opacity: 0.9 }),
  ];
  return playfield({ table, rules, defs: defs(k), back, style: { ink: C.night, accent: C.gold, accent2: '#3fa8b8', text: C.cream, plate: '#14070b', font: FONT }, marks: { shotCenter: { hide: true }, shotRamp: { size: 0.75 }, story: { size: 1.15 } } });
}

// ---- the backglass -------------------------------------------------------------------------------------------
function glass() {
  const k = P;
  const shelf = (y) => [k.rect(40, y, 944, 12, { fill: '#5a2a18' }), k.rect(40, y + 12, 944, 6, { fill: '#1a090a' })];
  const jar = (x, y, h, fill) => [k.rect(x - 17, y - h, 34, h, { rx: 7, fill }), k.rect(x - 9, y - h - 16, 18, 18, { fill: '#caa46a' }), k.rect(x - 17, y - h * 0.65, 34, h * 0.35, { fill: C.cream, opacity: 0.85 })];
  return backglass([defs(k), '<filter id="titleGlow"><feGaussianBlur stdDeviation="11"/></filter>'], [
    k.rect(0, 0, 1024, 660, { fill: 'url(#gpWall)' }), Array.from({ length: 11 }, (_, j) => Array.from({ length: 15 }, (_, i) => k.rect(i * 76 - (j % 2) * 38, j * 40, 73, 37, { rx: 3, fill: '#fff', opacity: 0.018 + 0.02 * ((i * 7 + j * 3) % 3) }))),
    shelf(250), [[84, 74, C.red], [128, 96, '#8c2a10'], [172, 62, C.gold], [852, 90, '#2f7a34'], [898, 66, C.red], [944, 100, '#b85a12']].map(([x, h, f]) => jar(x, 250, h, f)),
    k.circle(512, 330, 330, { fill: 'url(#gpGlow)' }), k.circle(512, 240, 230, { fill: 'url(#gpCold)' }),
    // the monitor that hangs upside down, and the one who climbs out of it
    k.poly([[372, 0], [652, 0], [612, 44], [412, 44]], { fill: '#1b2026' }), k.poly([[392, 6], [632, 6], [602, 36], [422, 36]], { fill: C.cyan, opacity: 0.75 }), k.poly([[422, 40], [602, 40], [700, 330], [324, 330]], { fill: C.cyan, opacity: 0.1 }),
    pepper(k, -1, 250, 268, 62, 'url(#gpGreen)', { face: 'glad', tilt: 14 }), pepper(k, -1, 776, 262, 58, 'url(#gpOrange)', { face: 'angry', tilt: -12, shape: LANTERN }),
    reaper(k, -1, 660, 270, 46, -8), pepper(k, -1, 366, 280, 48, 'url(#gpViolet)', { face: 'boo', tilt: 8, opacity: 0.92 }), pepper(k, -1, 512, 268, 84, 'url(#gpPale)', { face: 'boo', opacity: 0.95 }),
    k.blob([[300, 380], [340, 338], [420, 350], [512, 334], [604, 350], [684, 338], [724, 380]], { fill: '#10161b' }),
    title(k, 'GHOST PEPPER', 512, 112, 104, { fill: C.gold, stroke: '#3a0a06', glow: C.hot, font: FONT, spacing: 4 }),
    k.text(512, 184, 'THE OLD HAUNT HOT SAUCE CO.', { size: 22, fill: C.cream, font: FONT, spacing: 5, stroke: C.night, strokeWidth: 5, paintOrder: 'stroke' }),
  ]);
}

// ---- the chapters --------------------------------------------------------------------------------------------
const scene = (glow, ...body) => picture(defs(P), [P.rect(0, 0, 256, 256, { fill: 'url(#gpWall)' }), P.circle(128, 128, 140, { fill: `url(#${glow})` }), body, P.rect(5, 5, 246, 246, { rx: 12, fill: 'none', stroke: C.gold, strokeWidth: 5 })]);
const SCENES = {
  starters: () => scene('gpGlow', P.ellipse(128, 206, 96, 20, { fill: C.cream }), [[70, 118, 44, 14], [186, 118, 44, -14], [128, 104, 56, 0]].map(([x, y, s, t]) => pepper(P, -1, x, y, s, 'url(#gpGreen)', { tilt: t, face: 'glad' }))),
  fever: () => scene('gpGlow', P.rays(128, 128, 190, 12, { fill: C.gold, opacity: 0.18 }), pepper(P, -1, 84, 134, 62, 'url(#gpOrange)', { shape: LANTERN, face: 'angry', tilt: 12 }), pepper(P, -1, 182, 108, 50, 'url(#gpOrange)', { shape: LANTERN, face: 'angry', tilt: -14 })),
  mirrors: () => scene('gpCold', [[56, 0.3], [200, 0.3], [128, 1]].map(([x, o]) => pepper(P, -1, x, 122, o === 1 ? 66 : 48, 'url(#gpPale)', { face: 'boo', opacity: o })), [92, 164].map((x) => P.line([[x, 24], [x, 232]], { stroke: C.cyan, strokeWidth: 4, opacity: 0.6 }))),
  milk: () => scene('gpCold', P.blob([[84, 230], [84, 120], [100, 92], [102, 44], [154, 44], [156, 92], [172, 120], [172, 230]], { fill: '#f6f0e2' }), P.rect(98, 30, 60, 20, { rx: 5, fill: C.red }), P.rect(84, 136, 88, 54, { fill: '#8ec8e8' }), P.text(128, 164, 'MILK', { size: 32, fill: '#123a48', font: FONT }), pepper(P, -1, 212, 100, 32, 'url(#gpViolet)', { face: 'boo', tilt: -16 })),
  reaper: () => scene('gpGlow', reaper(P, -1, 122, 132, 72, 0)),
  showdown: () => scene('gpGlow', P.rays(128, 128, 190, 14, { fill: C.hot, opacity: 0.3 }), pepper(P, -1, 52, 96, 34, 'url(#gpGreen)', { face: 'glad', tilt: 14 }), pepper(P, -1, 204, 96, 34, 'url(#gpOrange)', { shape: LANTERN, face: 'angry', tilt: -14 }), reaper(P, -1, 122, 146, 58, 0)),
};

export function paint(ctx) {
  const out = { 'art/playfield.svg': field(ctx), 'art/backglass.svg': glass() };
  for (const [id, draw] of Object.entries(SCENES)) out[`art/chapters/${id}.svg`] = draw();
  return out;
}
