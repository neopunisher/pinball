// Art for Caldera: black basalt with fire in its seams, a turquoise lagoon, and a mountain that has had enough.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  black: '#0d090b', rock: '#1d171a', rockHi: '#3a3035', rockEdge: '#5a4a4c', ash: '#6f6468', ashHi: '#a3938f',
  fire: '#ff5a1e', hot: '#ffb03a', white: '#fff0b8', ember: '#c22a0c', deep: '#5a1206',
  sea: '#0c7f86', seaHi: '#2fe0cf', seaDk: '#07434f', foam: '#d9fff4', sand: '#e9c98c', leaf: '#2f8f52', leafDk: '#17543a', wood: '#a5622f', cream: '#fff1dc',
};
const FONT = 'Impact, "Arial Narrow", sans-serif';
const TAU = Math.PI * 2;

// Drawings for both kits: u is 1 where y points up the table, -1 on a picture. m() turns the drawing's own units into the page's.
const place = (x, y, s, u, tilt = 0, flip = 1) => {
  const [c, n] = [Math.cos(tilt), Math.sin(tilt)];
  return ([px, py]) => [x + (px * flip * c - py * n) * s, y + u * (px * flip * n + py * c) * s];
};

/** A canoe under sail with its people, about 2 wide, seen from the side. */
function canoe(k, u, x, y, s, { sail = C.fire, flip = 1, people = 3 } = {}) {
  const m = place(x, y, s, u, 0, flip);
  return [
    k.poly([[-0.05, 0.15], [0.02, 1.75], [0.1, 0.15]].map(m), { fill: '#3a1d0c' }),
    k.poly([[0.02, 0.25], [0.55, 0.62], [0.9, 1.1], [1, 1.62], [0.7, 1.42], [0.36, 1.4], [0.1, 1.55], [-0.06, 1.85], [-0.24, 1.35], [-0.2, 0.75]].map(m), { fill: sail, stroke: C.black, strokeWidth: s * 0.05, strokeLinejoin: 'round' }),
    k.poly([[-0.12, 0.8], [0.5, 0.86], [0.78, 1.14], [0.3, 1.1], [-0.17, 1.14]].map(m), { fill: C.white, opacity: 0.55 }),
    ...Array.from({ length: people }, (_, i) => [k.circle(...m([-0.72 + i * 0.36, 0.52]), s * 0.11, { fill: '#6b3a1c' }), k.poly([[-0.85 + i * 0.36, 0.16], [-0.59 + i * 0.36, 0.16], [-0.64 + i * 0.36, 0.42], [-0.8 + i * 0.36, 0.42]].map(m), { fill: [C.seaHi, C.hot, '#ff8fb0'][i % 3] })]),
    k.poly([[-1.2, 0.36], [-0.9, 0.14], [0.85, 0.14], [1.2, 0.42], [0.95, -0.12], [0.6, -0.24], [-0.7, -0.24], [-1, -0.1]].map(m), { fill: C.wood, stroke: C.black, strokeWidth: s * 0.06, strokeLinejoin: 'round' }),
    k.line([[-0.95, 0], [0.98, 0]].map(m), { stroke: C.hot, strokeWidth: s * 0.05 }),
  ];
}

function palm(k, u, x, y, s, lean = 0.3, { fill = C.leaf, trunk = '#5b3a20' } = {}) {
  const m = place(x, y, s, u);
  const top = [lean, 1.5];
  return [
    k.ribbon([[0, 0], [lean * 0.25, 0.7], top].map(m), s * 0.2, s * 0.1, { fill: trunk }),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU + 0.3;
      const dx = Math.cos(a) * 0.85;
      return k.ribbon([top, [top[0] + dx * 0.55, top[1] + 0.3 + 0.2 * Math.sin(a)], [top[0] + dx, top[1] - 0.12 + 0.3 * Math.sin(a)]].map(m), s * 0.26, s * 0.02, { fill: i % 2 ? fill : C.leafDk });
    }),
    k.circle(...m([lean + 0.06, 1.42]), s * 0.08, { fill: '#3d2010' }), k.circle(...m([lean - 0.08, 1.38]), s * 0.08, { fill: '#4d2a14' }),
  ];
}

function hut(k, u, x, y, s, lit = true) {
  const m = place(x, y, s, u);
  return [
    k.poly([[-0.6, 0], [0.6, 0], [0.6, 0.55], [-0.6, 0.55]].map(m), { fill: '#7a4b28' }),
    ...[-0.4, -0.2, 0.2, 0.4].map((q) => k.line([[q, 0], [q, 0.55]].map(m), { stroke: '#4d2c14', strokeWidth: s * 0.05 })),
    k.poly([[-0.16, 0], [0.16, 0], [0.16, 0.42], [-0.16, 0.42]].map(m), { fill: lit ? C.hot : C.black }),
    k.poly([[-0.95, 0.42], [0, 1.35], [0.95, 0.42], [0.55, 0.5], [0.3, 0.4], [0, 0.5], [-0.3, 0.4], [-0.6, 0.5]].map(m), { fill: '#d29a4a', stroke: C.black, strokeWidth: s * 0.05, strokeLinejoin: 'round' }),
    ...[-0.5, -0.2, 0.2, 0.5].map((q) => k.line([[q * 0.2, 1.15], [q, 0.52]].map(m), { stroke: '#8f5f24', strokeWidth: s * 0.04 })),
  ];
}

function turtle(k, u, x, y, s, tilt = 0) {
  const m = place(x, y, s, u, tilt);
  const flap = (pts) => k.blob(pts.map(m), { fill: '#5fae5a', stroke: C.seaDk, strokeWidth: s * 0.05 });
  return [
    flap([[0.4, 0.45], [0.95, 0.75], [1.35, 0.4], [1.2, 0.3], [0.7, 0.2]]), flap([[-0.4, 0.45], [-0.95, 0.75], [-1.35, 0.4], [-1.2, 0.3], [-0.7, 0.2]]),
    flap([[0.35, -0.6], [0.75, -0.75], [0.85, -1.05], [0.4, -0.85]]), flap([[-0.35, -0.6], [-0.75, -0.75], [-0.85, -1.05], [-0.4, -0.85]]),
    k.blob([[0, 1.45], [0.26, 1.2], [0.2, 0.8], [-0.2, 0.8], [-0.26, 1.2]].map(m), { fill: '#7cc86c', stroke: C.seaDk, strokeWidth: s * 0.05 }),
    k.circle(...m([0.13, 1.2]), s * 0.05, { fill: C.black }), k.circle(...m([-0.13, 1.2]), s * 0.05, { fill: C.black }),
    k.blob([[0, 0.92], [0.6, 0.5], [0.66, -0.2], [0, -0.95], [-0.66, -0.2], [-0.6, 0.5]].map(m), { fill: '#2c6e4a', stroke: C.seaDk, strokeWidth: s * 0.07 }),
    ...[[0, 0.42, 0.25], [0, -0.08, 0.27], [0, -0.55, 0.2], [0.38, 0.2, 0.17], [-0.38, 0.2, 0.17], [0.38, -0.28, 0.17], [-0.38, -0.28, 0.17]].map(([px, py, r]) => k.star(...m([px, py]), r * s, { fill: '#9fd070', opacity: 0.85 }, 6, 0.88, 0)),
  ];
}

const fish = (k, u, x, y, s, flip, fill) => {
  const m = place(x, y, s, u, 0, flip);
  return [k.blob([[-0.6, 0], [0, 0.4], [0.65, 0], [0, -0.4]].map(m), { fill }), k.poly([[-0.5, 0], [-1, 0.4], [-0.85, 0], [-1, -0.4]].map(m), { fill }), k.line([[0.05, 0.33], [0.05, -0.33]].map(m), { stroke: C.cream, strokeWidth: s * 0.12 }), k.circle(...m([0.38, 0.08]), s * 0.08, { fill: C.black })];
};

// ---- playfield ---------------------------------------------------------------
function paintPlayfield(ctx) {
  const k = kit(108);
  const u = 1;
  const rand = rng(80);
  const T = ctx.table;
  const bowl = T.bowls[0];
  const cx = bowl.x;
  const cy = bowl.y;
  const shore = (x) => 38.6 + 1.5 * Math.sin(x * 0.42) + 0.8 * Math.sin(x * 1.1 + 1); // where the lava meets the lagoon

  // basalt breaks into six-sided columns when it cools: tiles over a bed of fire, hotter near the crater
  const R = 1.72;
  const tiles = [];
  for (let row = 0; row < 32; row++) for (let i = 0; i < 21; i++) {
    const x = i * R * 1.732 + (row % 2) * R * 0.866 - 1;
    const y = 34 + row * R * 1.5;
    if (y < shore(x) - 0.4) continue;
    const far = Math.hypot(x - cx, y - cy);
    const gap = 0.05 + 0.27 * Math.exp(-(((far - 8) / 11) ** 2)) * (0.6 + 0.8 * rand());
    const v = 24 + rand() * 24 + Math.max(0, 14 - far * 0.3);
    const tint = `rgb(${Math.round(v * 1.16 + 6)},${Math.round(v * 0.9)},${Math.round(v * 0.98)})`;
    const pts = Array.from({ length: 6 }, (_, j) => { const a = ((j * 60 + 30) * Math.PI) / 180; const q = (R - gap) * (0.97 + rand() * 0.05); return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
    tiles.push(k.poly(pts, { fill: tint }), k.line([pts[1], pts[2], pts[3]], { stroke: '#8c7672', strokeWidth: 0.1, opacity: 0.35 }));
  }
  const crack = (deg, len, w, bend) => {
    const a = (deg * Math.PI) / 180;
    const p = (r, off) => [cx + r * Math.cos(a) - off * Math.sin(a), cy + r * Math.sin(a) + off * Math.cos(a)];
    const pts = [p(8, 0), p(8 + len * 0.3, bend), p(8 + len * 0.6, -bend * 0.7), p(8 + len, bend * 0.5)];
    return [k.ribbon(pts, w * 2.1, 0.1, { fill: C.ember, opacity: 0.55 }), k.ribbon(pts, w, 0.05, { fill: 'url(#pfLava)' }), k.ribbon(pts, w * 0.36, 0, { fill: C.white, opacity: 0.8 })];
  };

  // the flow: out of the crater, under the belt, round the lamps and into the sea
  const flows = [
    [[26, 67], [25.6, 60], [26.3, 53], [24, 49.6], [18.6, 46.6], [17.4, 42.2], [19.6, 39.8], [20, 36.8]],
    [[26, 67], [25.6, 60], [26.3, 53], [28.6, 49.8], [32.4, 47.6], [32.6, 42], [31.4, 39.6], [31.6, 36.6]],
  ];
  const lava = [
    ...flows.map((p) => k.ribbon(p, 9.4, 3.8, { fill: C.deep, opacity: 0.85 })), ...flows.map((p) => k.ribbon(p, 7.8, 2.6, { fill: C.ember })),
    ...flows.map((p) => k.ribbon(p, 6.2, 1.8, { fill: C.fire })), ...flows.map((p) => k.ribbon(p, 3.2, 0.9, { fill: C.hot })), ...flows.map((p) => k.ribbon(p, 1, 0.3, { fill: C.white, opacity: 0.85 })),
    ...Array.from({ length: 26 }, () => { const p = flows[rand() < 0.5 ? 0 : 1]; const [x, y] = k.along(p, 40)[Math.floor(rand() * 40)]; return k.blob(Array.from({ length: 6 }, (_, j) => { const a = (j / 6) * TAU; const q = 0.25 + rand() * 0.45; return [x + (rand() - 0.5) * 0.4 + (q + 0.15) * Math.cos(a), y + q * Math.sin(a) + (rand() - 0.5) * 0.3]; }), { fill: C.rock, opacity: 0.8 }); }),
  ];

  // the lagoon
  const beach = Array.from({ length: 57 }, (_, x) => [x, shore(x)]);
  const inset = (d, a) => k.poly([[0, -1], ...beach.map(([x, y]) => [x, y - d + 0.25 * Math.sin(x * 1.7 + d * 3)]), [56, -1]], a);
  const net = Array.from({ length: 46 }, () => { // light on the bottom of shallow water
    const [x, y] = [rand() * 56, 7 + rand() * 27];
    const s = 0.8 + rand() * 1.3;
    return k.curve([[x - s, y], [x - s * 0.3, y + s * 0.42], [x + s * 0.4, y + s * 0.06], [x + s, y + s * 0.36]], { stroke: C.foam, strokeWidth: 0.13, opacity: 0.16 + rand() * 0.2 });
  });
  const coral = (x, y, s, fill) => k.g({ opacity: 0.9 }, [[-0.9, 1.2], [-0.35, 1.9], [0.3, 1.7], [0.9, 1.1]].map(([dx, dy]) => [k.ribbon([[x, y], [x + dx * s * 0.6, y + dy * s * 0.5], [x + dx * s, y + dy * s]], 0.55 * s, 0.3 * s, { fill }), k.circle(x + dx * s, y + dy * s, 0.24 * s, { fill })]));
  const lagoon = [
    inset(-1.5, { fill: '#2a1c17' }), inset(-0.9, { fill: C.sand }), inset(0, { fill: C.foam }), inset(0.4, { fill: 'url(#pfSea)' }), inset(6, { fill: C.sea, opacity: 0.35 }), inset(13, { fill: C.seaDk, opacity: 0.4 }), net,
    coral(16.6, 17.6, 1.5, '#ff7a6a'), coral(35.6, 17.2, 1.7, '#ff9a5a'), coral(19.4, 16.6, 1, '#d86ab0'), coral(33, 16.6, 0.9, '#ffd06a'),
    turtle(k, u, 18.4, 27, 2.7, -0.5),
    fish(k, u, 33.4, 29.4, 1.5, -1, '#ffb03a'), fish(k, u, 36, 27.2, 1.2, -1, '#ff6a5a'), fish(k, u, 32.4, 26, 1.1, -1, '#ffb03a'), fish(k, u, 35, 24.4, 0.9, -1, '#ffe08a'), fish(k, u, 21.6, 21.4, 0.8, 1, '#ff8fb0'),
    fish(k, u, 5, 26, 0.7, 1, '#ffb03a'), fish(k, u, 47.4, 25.6, 0.7, -1, '#ff8fb0'),
  ];
  // steam where fire meets water
  const steam = flows.map((p) => p[p.length - 1]).flatMap(([x, y]) => [0, 1, 2, 3].map((i) => k.cloud(x + (i - 1.5) * 1.3, y + 0.4 + (i % 2) * 0.7, 0.42, { fill: C.cream, opacity: 0.4 })));

  // ash and lightning over the summit
  const plume = [[4, 97, 2.2], [12, 104.4, 1.9], [22, 104.8, 2.2], [33, 105, 2.1], [43, 103, 2.2], [50, 95, 1.9], [4, 88.6, 1.5], [49.6, 88, 1.3]].flatMap(([x, y, s]) => [k.cloud(x + 0.4, y - 0.6, s, { fill: C.deep, opacity: 0.75 }), k.cloud(x, y, s, { fill: '#3a2e33', opacity: 0.94 }), k.cloud(x - 0.5, y + 0.7, s * 0.6, { fill: C.ash, opacity: 0.4 })]);
  const flash = (pts, w) => [k.line(pts, { stroke: '#ffb0e0', strokeWidth: w * 2.4, opacity: 0.3, strokeLinejoin: 'round' }), k.line(pts, { stroke: '#fff4ff', strokeWidth: w, strokeLinejoin: 'round' })];
  const embers = Array.from({ length: 90 }, () => { const a = rand() * TAU; const r = 13 + rand() * 24; const [x, y] = [cx + r * Math.cos(a), cy + 5 + r * Math.abs(Math.sin(a))]; return k.circle(x, y, 0.08 + rand() * 0.2, { fill: rand() < 0.4 ? C.white : C.hot, opacity: 0.5 + rand() * 0.5 }); });

  const shoreLife = [
    hut(k, u, 47.6, 57.6, 2.2), hut(k, u, 50.3, 56.2, 1.5),
    canoe(k, u, 43.4, 33.4, 1.5, { flip: -1, people: 2 }),
    palm(k, u, 3.8, 33.6, 2.6, 0.3),
  ];
  return playfield({
    ...ctx,
    style: { ink: C.black, accent: C.hot, accent2: C.seaHi, text: C.cream, plate: '#120a0a', font: FONT },
    defs: [
      k.rad('pfBed', [[0, C.white], [0.18, C.hot], [0.36, C.fire], [0.56, C.ember], [0.8, '#3a0d06'], [1, '#160a0a']], { cx: 26 / 56, cy: (108 - cy) / 108, r: 0.46 }),
      k.lin('pfLava', [[0, C.hot], [1, C.fire]]), k.lin('pfSea', [[0, C.seaHi], [0.35, '#14aaa8'], [1, C.seaDk]]),
      k.rad('pfHalo', [[0, C.fire, 0.75], [0.55, C.fire, 0.28], [1, C.fire, 0]]),
    ],
    back: [
      k.rect(0, 0, 56, 108, { fill: 'url(#pfBed)' }), tiles,
      k.circle(cx, cy, 24, { fill: 'url(#pfHalo)' }),
      [[14, 17, 0.7, 1.3], [38, 20, 0.6, -1.2], [62, 16, 0.6, 1], [118, 17, 0.6, -1], [143, 19, 0.7, 1.4], [168, 16, 0.6, -1], [200, 20, 0.7, 1.2], [226, 22, 0.8, -1.4], [318, 20, 0.7, 1.3], [342, 19, 0.7, -1.2]].map((a) => crack(...a)),
      plume, flash([[8, 101], [6.4, 97.6], [8, 96.6], [5.4, 92.4]], 0.2), flash([[45.8, 101], [47.4, 97.4], [45.6, 96.2], [48.6, 91.6]], 0.2), embers,
      lava, lagoon, steam, shoreLife,
    ],
    marks: { shotOrbit: { hide: true }, shotQuake: { size: 0.95 }, shotBoat: { size: 0.95 }, shotCrater: { hide: true }, shotVent: { size: 0.85 }, shotRamp: { size: 0.95 }, jackpot: {} },
    front: [
      k.text(35.4, 36.1, 'PRESSURE', { size: 0.95, font: FONT, fill: C.cream, stroke: C.black, strokeWidth: 0.35, paintOrder: 'stroke', spacing: 0.06 }),
      k.text(2.3, 55.4, 'SHORE ROAD', { size: 0.95, rot: 90, font: FONT, fill: C.cream, stroke: C.black, strokeWidth: 0.35, paintOrder: 'stroke', spacing: 0.06 }),
      k.line([[33.1, 37.2], [33.1, 50.4], [36.1, 50.4], [36.1, 37.2], [33.1, 37.2]], { stroke: C.hot, strokeWidth: 0.22, opacity: 0.8 }),
    ],
  });
}

// ---- backglass ----------------------------------------------------------------
/** A volcano seen from the sea: its slopes, streams of lava, a fountain and the cloud that it makes. */
function volcano(p, x, y, w, h, rand, { cloud = 1, streams = true } = {}) {
  const side = (sx) => [[0.13, 1], [0.2, 0.84], [0.3, 0.62], [0.46, 0.38], [0.68, 0.18], [1, 0]].map(([a, b]) => [x + sx * a * w, y - b * h]);
  const lip = [[-0.13, 1], [-0.07, 0.95], [0, 0.97], [0.06, 0.94], [0.13, 1]].map(([a, b]) => [x + a * w, y - b * h]);
  const top = y - h * 0.96;
  const puff = (dx, dy, r) => [p.circle(x + dx + r * 0.1, top - dy + r * 0.16, r, { fill: C.ember }), p.circle(x + dx, top - dy, r * 0.97, { fill: '#4a3438' }), p.circle(x + dx - r * 0.2, top - dy - r * 0.22, r * 0.68, { fill: '#6a5054', opacity: 0.8 }), p.circle(x + dx - r * 0.3, top - dy - r * 0.35, r * 0.36, { fill: '#927570', opacity: 0.7 })];
  const puffs = cloud ? [[-190, 150, 60], [195, 160, 64], [-125, 178, 74], [130, 186, 78], [-60, 192, 84], [64, 200, 82], [0, 214, 88], [-84, 112, 48], [88, 116, 50], [-34, 116, 52], [36, 120, 52], [0, 76, 40]].map(([a, b, r]) => puff(a * cloud, b * cloud, r * cloud)) : [];
  const stream = (pts, a, b) => [p.ribbon(pts, a * 1.9, b * 1.9, { fill: C.ember, opacity: 0.8 }), p.ribbon(pts, a, b, { fill: C.fire }), p.ribbon(pts, a * 0.4, b * 0.4, { fill: C.white })];
  const at = ([a, b]) => [x + a * w, y - b * h];
  const jet = (a, len) => { const e = [x + Math.sin(a) * len, top - Math.cos(a) * len]; const pts = [[x, top + 8], [x + Math.sin(a) * len * 0.4, top - Math.cos(a) * len * 0.62], e, [e[0] + Math.sin(a) * len * 0.4, e[1] + len * 0.4]]; return [p.ribbon(pts, 26, 3, { fill: C.fire }), p.ribbon(pts, 13, 1, { fill: C.hot }), p.ribbon(pts, 5, 0, { fill: C.white }), p.circle(e[0] + Math.sin(a) * len * 0.4, e[1] + len * 0.42, 5 + rand() * 4, { fill: C.hot })]; };
  return [
    puffs, p.circle(x, top, w * 0.42, { fill: 'url(#bgGlow)' }),
    [-1.05, -0.7, -0.38, 0.4, 0.74, 1.1].map((a, i) => jet(a, h * (0.36 + 0.1 * (i % 3)))), [-0.16, 0.05, 0.2].map((a) => jet(a, h * 0.62)),
    p.poly([...side(-1).reverse(), ...lip, ...side(1)], { fill: 'url(#bgRock)' }),
    p.poly([...side(1), [x + 0.5 * w, y], [x + 0.24 * w, y - 0.3 * h], [x + 0.12 * w, y - 0.6 * h]], { fill: C.black, opacity: 0.45 }),
    [[-0.5, 0.1], [-0.3, 0.3], [-0.16, 0.55], [0.3, 0.2], [0.42, 0.08]].map((q, i) => p.line([at(q), at([q[0] * 0.72, q[1] + 0.22])], { stroke: C.rockEdge, strokeWidth: 3, opacity: 0.5 + 0.1 * (i % 2) })),
    streams ? [stream([[-0.03, 0.95], [-0.07, 0.72], [-0.02, 0.5], [-0.15, 0.24], [-0.12, 0]].map(at), 15, 24), stream([[0.07, 0.94], [0.14, 0.7], [0.12, 0.48], [0.3, 0.2], [0.32, 0]].map(at), 10, 18), stream([[-0.1, 0.93], [-0.2, 0.7], [-0.33, 0.4], [-0.52, 0.14]].map(at), 8, 6)] : [],
    p.ribbon(lip, 9, 9, { fill: C.hot }),
  ];
}
const DEFS = (p) => [
  p.rad('bgGlow', [[0, C.white, 0.95], [0.3, C.hot, 0.6], [1, C.fire, 0]]), p.lin('bgRock', [[0, '#5a3a34'], [0.35, '#2e2024'], [1, C.black]]), p.blur('titleGlow', 12),
  p.lin('bgSky', [[0, '#14060f'], [0.25, '#4a1020'], [0.45, '#b8321a'], [0.56, '#ff9a3a'], [1, '#ff9a3a']]), p.lin('bgSea', [[0, C.seaHi], [0.4, C.sea], [1, C.seaDk]]), p.lin('bgFire', [[0, C.white], [0.4, C.hot], [0.75, C.fire], [1, C.ember]]),
];

function paintBackglass() {
  const p = kit();
  const u = -1;
  const rand = rng(8);
  const V = [748, 338];
  return backglass(DEFS(p), [
    p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
    p.stars(rand, 60, [0, 0, 560, 150], { color: '#ffe0c8', min: 0.6, max: 1.8 }),
    p.rays(V[0], 165, 900, 18, { fill: C.hot, opacity: 0.1 }, 4),
    p.range(0, 480, 338, [20, 44, 30, 62, 34, 48, 22, 30, 10], { fill: '#5a1a1a' }),
    volcano(p, ...V, 330, 178, rand, { cloud: 0.7 }),
    p.rect(0, 334, 1024, 326, { fill: 'url(#bgSea)' }),
    Array.from({ length: 34 }, () => { const x = V[0] + (rand() - 0.5) * 420; const y = 338 + rand() * 60; return p.ellipse(x, y, 14 + rand() * 40, 2.4, { fill: rand() < 0.5 ? C.hot : C.fire, opacity: 0.7 }); }),
    Array.from({ length: 30 }, () => p.ellipse(rand() * 560, 340 + rand() * 60, 14 + rand() * 34, 2, { fill: C.foam, opacity: 0.45 })),
    p.g({ opacity: 0.9 }, [610, 690, 850, 870].map((x, i) => p.cloud(x, 332 - (i % 2) * 6, 9, { fill: C.cream, opacity: 0.55 }))),
    canoe(p, u, 262, 340, 58, { people: 3 }), canoe(p, u, 420, 337, 42, { sail: C.seaHi, people: 3 }), canoe(p, u, 530, 338, 27, { sail: '#ff8fb0', people: 2 }),
    palm(p, u, 122, 384, 88, 0.3, { fill: '#1f6a48', trunk: '#241318' }), palm(p, u, 930, 384, 92, -0.45, { fill: '#1f6a48', trunk: '#241318' }),
    Array.from({ length: 70 }, () => { const a = rand() * TAU; const r = 60 + rand() * 330; return p.circle(V[0] + r * Math.cos(a), 190 - Math.abs(r * Math.sin(a)) * 0.6 + rand() * 120, 1.4 + rand() * 3.4, { fill: rand() < 0.5 ? C.white : C.hot, opacity: 0.9 }); }),
    title(p, 'CALDERA', 352, 118, 128, { fill: 'url(#bgFire)', stroke: '#1c0608', font: FONT, glow: C.fire, spacing: 5 }),
    p.text(352, 208, 'THE LAST HOURS OF AN ISLAND', { size: 25, font: FONT, fill: C.cream, stroke: '#1c0608', strokeWidth: 7, paintOrder: 'stroke', spacing: 3, weight: 400 }),
  ]);
}

// ---- chapters -----------------------------------------------------------------
function chapters() {
  const p = kit();
  const u = -1;
  const rand = rng(5);
  const frame = (bg, body, rim = C.fire) => picture(DEFS(p), [p.rect(0, 0, 256, 256, { fill: bg }), body, p.rect(4, 4, 248, 248, { fill: 'none', stroke: rim, strokeWidth: 6 })]);
  const line = { stroke: C.black, strokeWidth: 6, strokeLinejoin: 'round' };
  return {
    tremors: frame('#33131c', [ // the needle leaves the paper
      p.rect(24, 66, 208, 132, { rx: 10, fill: C.cream, ...line }),
      ...[92, 118, 144, 170].map((y) => p.line([[28, y], [228, y]], { stroke: '#d8b08a', strokeWidth: 3 })),
      p.line([[28, 132], [62, 132], [72, 118], [82, 146], [94, 104], [106, 162], [118, 78], [132, 188], [146, 96], [158, 156]], { stroke: C.ember, strokeWidth: 8, strokeLinejoin: 'round', strokeLinecap: 'round' }),
      p.poly([[158, 156], [214, 34], [232, 44]], { fill: C.rockHi, ...line }), p.circle(222, 38, 17, { fill: C.hot, ...line }),
      p.rect(24, 198, 208, 24, { rx: 6, fill: C.wood, ...line }),
    ], '#ff8fb0'),
    ash: frame('#3a3438', [ // huts under a dark sky
      ...[[50, 60, 40], [104, 44, 48], [164, 50, 46], [216, 62, 38]].map(([x, y, r]) => [p.circle(x + 5, y + 7, r, { fill: C.ember }), p.circle(x, y, r, { fill: '#6a5c60' }), p.circle(x - 10, y - 10, r * 0.6, { fill: C.ashHi, opacity: 0.6 })]),
      p.rect(0, 206, 256, 50, { fill: '#8a7d80' }), hut(p, u, 84, 212, 56), hut(p, u, 178, 216, 44), palm(p, u, 232, 216, 56, -0.3),
      Array.from({ length: 46 }, () => p.circle(12 + rand() * 232, 96 + rand() * 140, 2 + rand() * 3.4, { fill: C.cream, opacity: 0.85 })),
    ], '#c9f0ff'),
    boats: frame('#ff9a3a', [
      p.circle(190, 78, 44, { fill: C.white }), p.rect(0, 168, 256, 88, { fill: 'url(#bgSea)' }), canoe(p, u, 122, 176, 86, { people: 3 }),
      p.waves(206, 256, 7, 60, { fill: C.sea }, { x1: 256 }), p.waves(226, 256, 6, 44, { fill: C.seaDk }, { x1: 256, phase: 0.4 }),
    ], C.seaHi),
    flood: frame('#1a0a0c', [ // a ball in the air over a river of fire
      p.poly([[0, 150], [84, 128], [84, 256], [0, 256]], { fill: C.rockHi, ...line }), p.poly([[256, 150], [178, 132], [178, 256], [256, 256]], { fill: C.rockHi, ...line }),
      p.poly([[84, 196], [178, 196], [178, 256], [84, 256]], { fill: 'url(#bgFire)' }), p.waves(196, 226, 8, 47, { fill: C.hot }, { x0: 84, x1: 178 }),
      p.curve([[34, 122], [80, 60], [130, 40], [176, 58]], { stroke: C.hot, strokeWidth: 9, strokeDasharray: '3 17' }),
      p.circle(188, 74, 27, { fill: '#c9ced6', ...line }), p.circle(179, 64, 8, { fill: '#ffffff' }),
    ]),
    rim: frame('#241418', [ // a rope bridge round the crater
      p.circle(128, 250, 120, { fill: 'url(#bgGlow)' }), p.poly([[0, 256], [0, 116], [40, 104], [66, 150], [78, 256]], { fill: C.rockHi, ...line }), p.poly([[256, 256], [256, 116], [216, 104], [190, 150], [178, 256]], { fill: C.rockHi, ...line }),
      p.curve([[34, 72], [90, 112], [166, 112], [222, 72]], { stroke: C.sand, strokeWidth: 6 }), p.curve([[34, 108], [90, 146], [166, 146], [222, 108]], { stroke: C.wood, strokeWidth: 15 }),
      ...[58, 90, 128, 166, 198].map((x) => p.line([[x, 92 + 18 * Math.cos((x - 128) / 50)], [x, 126 + 18 * Math.cos((x - 128) / 50)]], { stroke: C.sand, strokeWidth: 5 })),
      p.circle(128, 122, 19, { fill: '#c9ced6', ...line }), p.circle(121, 115, 6, { fill: '#ffffff' }),
    ], '#7dff8a'),
    eruption: frame('#3a0c12', [p.rays(128, 110, 220, 14, { fill: C.hot, opacity: 0.22 }), volcano(p, 128, 236, 116, 120, rand, { cloud: 0.42 }), p.rect(0, 234, 256, 22, { fill: C.sea })], C.hot),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
