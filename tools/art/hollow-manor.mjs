// Art for Hollow Manor: one night in a crooked house on a hill. Three towers, a green door,
// a crypt under the attic, a graveyard on the right and something stirring under the floor.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  void: '#07040d', black: '#0a0612', wall: '#0c0716', roof: '#1b1033', rim: '#44306f',
  skyTop: '#140b2c', skyMid: '#2a1a52', skyLow: '#4b2f7c',
  ground: '#150d26', tile: '#2a1a4a',
  stone: '#4c4763', stoneHi: '#7b7496', stoneLo: '#2b2740',
  green: '#b6ff5a', greenMid: '#5fbf2a', greenDeep: '#1d4a12',
  violet: '#c59bff', violetMid: '#6b3fa0', moon: '#eef6c4', moonLo: '#d3dfa4',
  amber: '#ffc45a', amberLo: '#a8651c', bone: '#ece6ff', steel: '#9aa0b4',
};

// ---- shapes shared by the playfield (y up: u = 1) and the pictures (y down: u = -1) ----------
// Every shape is described in its own little frame with y pointing up, then placed with at().
const at = (x, y, s, u, tilt = 0) => {
  const c = Math.cos((tilt * Math.PI) / 180);
  const n = Math.sin((tilt * Math.PI) / 180);
  return ([px, py]) => [x + (px * c - py * n) * s, y + u * (px * n + py * c) * s];
};

const BAT = [[0, 0.2], [0.1, 0.44], [0.18, 0.24], [0.32, 0.3], [0.62, 0.5], [1, 0.26], [0.84, 0.1], [0.74, -0.14], [0.6, 0.06], [0.45, -0.2], [0.3, 0.02], [0.15, -0.12], [0, -0.3]];
// a bat, wingspan 2*s
const bat = (k, u, x, y, s, tilt = 0, a = {}) => k.poly([...BAT, ...BAT.slice(1, -1).reverse().map(([px, py]) => [-px, py])].map(at(x, y, s, u, tilt)), { fill: C.black, ...a });

const GHOST = [[0, 1], [0.42, 0.88], [0.64, 0.5], [0.68, -0.05], [0.76, -0.72], [0.56, -0.98], [0.36, -0.7], [0.14, -0.98], [-0.08, -0.7], [-0.3, -0.98], [-0.52, -0.72], [-0.76, -0.94], [-0.7, -0.3], [-0.66, 0.42], [-0.44, 0.88]];
// a sheet ghost about 2*s tall, arms up
function ghost(k, u, x, y, s, { fill = '#eafff2', face = C.black, arms = true, tilt = 0, ...a } = {}) {
  const m = at(x, y, s, u, tilt);
  const arm = (sx) => [k.ribbon([[sx * 0.45, 0.2], [sx * 0.86, 0.26], [sx * 1.06, 0.6]].map(m), s * 0.36, s * 0.22, { fill }), k.circle(...m([sx * 1.08, 0.64]), s * 0.14, { fill })];
  return k.g(a, [
    arms ? [arm(1), arm(-1)] : '',
    k.blob(GHOST.map(m), { fill }),
    k.ellipse(...m([-0.24, 0.44]), s * 0.11, s * 0.19, { fill: face }, tilt),
    k.ellipse(...m([0.24, 0.44]), s * 0.11, s * 0.19, { fill: face }, tilt),
    k.ellipse(...m([0, 0.02]), s * 0.15, s * 0.23, { fill: face }, tilt),
  ]);
}

// an arched opening standing on (cx, y0): half-width hw, straight sides `body` tall, then the arch
const arch = (k, u, cx, y0, hw, body, a, pointed = false) => {
  const pts = [[cx - hw, y0]];
  const n = 8;
  const rad = (deg) => (deg * Math.PI) / 180;
  if (pointed) {
    for (let i = 0; i <= n; i++) pts.push([cx + hw + 2 * hw * Math.cos(rad(180 - (60 * i) / n)), y0 + u * (body + 2 * hw * Math.sin(rad(180 - (60 * i) / n)))]);
    for (let i = n - 1; i >= 0; i--) pts.push([cx - hw - 2 * hw * Math.cos(rad(180 - (60 * i) / n)), y0 + u * (body + 2 * hw * Math.sin(rad(180 - (60 * i) / n)))]);
  } else for (let i = 0; i <= 2 * n; i++) pts.push([cx + hw * Math.cos(rad(180 - (180 * i) / (2 * n))), y0 + u * (body + hw * Math.sin(rad(180 - (180 * i) / (2 * n))))]);
  pts.push([cx + hw, y0]);
  return k.poly(pts, a);
};

// a round-topped headstone, (x, y) = middle of its base
const headstone = (k, u, x, y, w, h, tilt = 0, a = {}) => {
  const hw = w / 2;
  const pts = [[-hw, 0]];
  for (let i = 0; i <= 10; i++) pts.push([hw * Math.cos(Math.PI * (1 - i / 10)), h - hw + hw * Math.sin(Math.PI * (1 - i / 10))]);
  pts.push([hw, 0]);
  return k.poly(pts.map(at(x, y, 1, u, tilt)), { fill: C.stone, ...a });
};
// a grave cross, (x, y) = foot, h tall
const cross = (k, u, x, y, h, tilt = 0, a = {}) =>
  k.poly([[-0.09, 0], [0.09, 0], [0.09, 0.56], [0.34, 0.56], [0.34, 0.74], [0.09, 0.74], [0.09, 1], [-0.09, 1], [-0.09, 0.74], [-0.34, 0.74], [-0.34, 0.56], [-0.09, 0.56]].map(at(x, y, h, u, tilt)), { fill: C.stone, ...a });

// spear-topped iron railings from x0 to x1 standing on y, h tall
const fence = (k, u, x0, x1, y, h, a = {}) => {
  const n = Math.max(1, Math.round((x1 - x0) / (h * 0.3)));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const w = h * 0.04;
    out.push(k.poly([[x - w, y], [x + w, y], [x + w, y + u * h * 0.84], [x + w * 2.6, y + u * h * 0.9], [x, y + u * h * 1.1], [x - w * 2.6, y + u * h * 0.9], [x - w, y + u * h * 0.84]]));
  }
  for (const f of [0.22, 0.7]) out.push(k.poly([[x0, y + u * h * f], [x1, y + u * h * f], [x1, y + u * h * (f + 0.07)], [x0, y + u * h * (f + 0.07)]]));
  return k.g({ fill: C.black, ...a }, out);
};

// a chain of n links along a curve; r = half the length of one link
const chain = (k, u, pts, n, r, a = {}) => {
  const c = k.along(pts, n);
  return k.g({ fill: 'none', stroke: C.steel, strokeWidth: r * 0.3, ...a }, c.map(([x, y], i) => {
    const q = c[Math.min(n - 1, i + 1)];
    const o = c[Math.max(0, i - 1)];
    const ang = (Math.atan2(u * (q[1] - o[1]), q[0] - o[0]) * 180) / Math.PI;
    return k.ellipse(x, y, r, i % 2 ? r * 0.16 : r * 0.58, {}, ang);
  }));
};

// a piece of cobweb fanning out from (cx, cy) between two angles (degrees, counter-clockwise on the page)
const web = (k, u, cx, cy, r, a0, a1, spokes, rings, a = {}) => {
  const P = (ang, rr) => [cx + rr * Math.cos((ang * Math.PI) / 180), cy + u * rr * Math.sin((ang * Math.PI) / 180)];
  const A = (i) => a0 + ((a1 - a0) * i) / spokes;
  const out = [];
  for (let i = 0; i <= spokes; i++) out.push(k.line([[cx, cy], P(A(i), r * (i % 2 ? 0.9 : 1))]));
  for (let j = 1; j <= rings; j++) {
    const rr = (r * j) / (rings + 0.35);
    const xy = ([x, y]) => `${x.toFixed(2)},${k.Y(y)}`;
    let d = 'M' + xy(P(A(0), rr * (0.96 + 0.08 * ((j * 7) % 3) / 2)));
    for (let i = 0; i < spokes; i++) d += `Q${xy(P(A(i + 0.5), rr * 0.8))} ${xy(P(A(i + 1), rr * (0.96 + 0.08 * (((i + j) * 7) % 3) / 2)))}`;
    out.push(k.el('path', { d }));
  }
  return k.g({ fill: 'none', stroke: C.bone, strokeWidth: r * 0.012, opacity: 0.4, strokeLinejoin: 'round', ...a }, out);
};

// limbs drawn twice, outlined then plain, so the rim light runs round the whole silhouette only
const rimmed = (k, limbs, rim, w, fill = C.black) => [k.g({ fill, stroke: rim, strokeWidth: w, strokeLinejoin: 'round' }, limbs), k.g({ fill }, limbs)];
// a bare tree about 3*s tall rooted at (x, y); flip = -1 mirrors it
const tree = (k, u, x, y, s, flip = 1, rim = C.rim) => {
  const m = at(x, y, s, u);
  const f = (pts) => pts.map(([px, py]) => m([px * flip, py]));
  const limb = (pts, w0, w1) => k.ribbon(f(pts), s * w0, s * w1);
  return rimmed(k, [
    limb([[0, -0.1], [0.02, 0.5], [-0.05, 1], [-0.15, 1.42]], 0.5, 0.22),
    limb([[-0.3, 0.12], [-0.5, -0.04], [-0.85, -0.08]], 0.2, 0.03),
    limb([[0.25, 0.12], [0.5, -0.05], [0.8, -0.06]], 0.2, 0.03),
    limb([[-0.12, 1.3], [-0.4, 1.7], [-0.75, 1.95], [-0.9, 2.4]], 0.2, 0.025),
    limb([[-0.12, 1.32], [0.02, 1.9], [-0.1, 2.4], [0.1, 2.9]], 0.2, 0.025),
    limb([[0, 1.02], [0.38, 1.5], [0.6, 2], [0.5, 2.5]], 0.18, 0.025),
    limb([[-0.55, 1.84], [-0.9, 1.8], [-1.18, 2.02]], 0.08, 0.02),
    limb([[0.5, 1.74], [0.85, 1.9], [1.02, 2.26]], 0.08, 0.02),
    limb([[-0.04, 2.1], [-0.35, 2.5], [-0.3, 2.86]], 0.07, 0.02),
    limb([[0.58, 2.1], [0.3, 2.36], [0.28, 2.7]], 0.06, 0.02),
    limb([[-0.8, 2.1], [-0.6, 2.4], [-0.62, 2.62]], 0.05, 0.02),
  ], rim, s * 0.026);
};

// the manor as a silhouette for the pictures: door at (x, y), about 2.8*s wide and 2.2*s tall
function manor(p, x, y, s, { wall = C.wall, roof = C.roof, rim = C.rim, lit = C.amber, door = C.green } = {}) {
  const m = at(x, y, s, -1);
  const P = (pts, a) => p.poly(pts.map(m), a);
  const walls = { fill: wall, stroke: rim, strokeWidth: s * 0.012, strokeLinejoin: 'round' };
  const roofs = { fill: roof, stroke: rim, strokeWidth: s * 0.012, strokeLinejoin: 'round' };
  const win = (wx, wy, hw, h, on = true, pointed = true) => {
    const [cx, cy] = m([wx, wy]);
    return arch(p, -1, cx, cy, hw * s, h * s, { fill: on ? lit : '#241640' }, pointed) + (on ? p.line([[cx, cy], [cx, cy - (h + hw * 1.5) * s]], { stroke: wall, strokeWidth: s * 0.02 }) + p.line([[cx - hw * s, cy - h * s * 0.6], [cx + hw * s, cy - h * s * 0.6]], { stroke: wall, strokeWidth: s * 0.02 }) : '');
  };
  return [
    // left tower
    P([[-1.32, -0.1], [-0.84, -0.1], [-0.87, 1.3], [-1.27, 1.26]], walls),
    P([[-1.4, 1.22], [-0.76, 1.3], [-1.12, 1.92]], roofs),
    // right wing and its little turret
    P([[0.9, -0.1], [1.42, -0.1], [1.39, 0.7], [0.92, 0.72]], walls),
    P([[0.86, 0.7], [1.48, 0.66], [1.22, 1.08]], roofs),
    P([[0.55, 0.9], [0.86, 0.93], [0.88, 1.32], [0.56, 1.28]], walls),
    P([[0.47, 1.26], [0.96, 1.32], [0.76, 1.78]], roofs),
    // chimney, main block, roof, central tower
    P([[-0.64, 1.02], [-0.48, 1.03], [-0.46, 1.42], [-0.66, 1.4]], walls),
    P([[-1, -0.1], [1, -0.1], [0.98, 0.95], [-0.97, 0.92]], walls),
    P([[-1.04, 0.9], [1.03, 0.94], [0.82, 1.14], [-0.84, 1.1]], roofs),
    P([[-0.31, 0.9], [0.3, 0.9], [0.27, 1.58], [-0.31, 1.52]], walls),
    P([[-0.42, 1.5], [0.38, 1.58], [0.03, 2.2]], roofs),
    // windows and the door
    win(-1.07, 0.82, 0.07, 0.16), win(-1.07, 0.3, 0.07, 0.16, false),
    win(-0.62, 0.48, 0.08, 0.17), win(-0.62, 0.06, 0.08, 0.17, false),
    win(0.6, 0.48, 0.08, 0.17, false), win(0.6, 0.06, 0.08, 0.17),
    win(-0.02, 1.12, 0.09, 0.2), win(1.16, 0.26, 0.08, 0.17), win(0.71, 1.02, 0.05, 0.1),
    arch(p, -1, ...m([0, 0]), 0.17 * s, 0.26 * s, { fill: door, stroke: wall, strokeWidth: s * 0.03 }, true),
  ];
}

const spiral = (cx, cy, r0, r1, a0, turns, n = 9, pow = 2) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = ((a0 + turns * 360 * t) * Math.PI) / 180;
    const r = r0 + (r1 - r0) * t ** pow;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

// ---- playfield ---------------------------------------------------------------------------------
function paintPlayfield(ctx) {
  const k = kit(108);
  const u = 1;
  const rand = rng(31);
  const T = ctx.table;
  const lampAt = (id, fallback) => {
    const l = T.lamps.find((x) => x.id === id);
    return l ? [l.x, l.y] : fallback;
  };
  const mag = T.magnets[0] || { x: 26, y: 49 };
  const scoop = T.holes[0] || { x: 9.75, y: 62 };
  const saucer = T.kickers[0] || { x: 10, y: 79 };
  const ghostToy = T.toys.find((t) => t.id === 'ghost') || { x: 28.5, y: 74.5 };
  const lanes = T.rollovers.filter((r) => r.kind === 'toplane');
  const walls = { fill: C.wall, stroke: C.rim, strokeWidth: 0.14, strokeLinejoin: 'round' };
  const roofs = { fill: C.roof, stroke: C.rim, strokeWidth: 0.14, strokeLinejoin: 'round' };

  // sky, moon, bats
  const sky = [
    k.rect(0, 60, 56, 48, { fill: 'url(#pfSky)' }),
    k.stars(rand, 70, [0, 70, 56, 108], { color: '#e6dcff', max: 0.2 }),
    k.circle(47, 92, 12, { fill: 'url(#pfMoonGlow)' }),
    k.circle(47, 92, 4.7, { fill: C.moon }),
    k.circle(45.4, 93.4, 1, { fill: C.moonLo }),
    k.circle(48.6, 90.4, 0.75, { fill: C.moonLo }),
    k.circle(48.3, 94.3, 0.45, { fill: C.moonLo }),
    k.ellipse(44, 88.2, 6.5, 0.8, { fill: C.skyTop, opacity: 0.8 }),
    k.ellipse(50, 96.4, 5, 0.6, { fill: C.skyTop, opacity: 0.7 }),
    k.ellipse(7, 91, 5.5, 0.7, { fill: C.skyTop, opacity: 0.7 }),
  ];
  const bats = [
    bat(k, u, 46.3, 93.2, 1.5, -8),
    bat(k, u, 42.3, 99.6, 1.0, 14),
    bat(k, u, 51.2, 99, 0.75, -20),
    bat(k, u, 3.6, 87.5, 1.1, 12),
    bat(k, u, 9.4, 99.3, 0.8, -10),
    bat(k, u, 51.6, 80.5, 0.9, 16),
  ];

  // the manor: three lane towers on a wide house, the attic tower on the left, the ghost at the door
  const leans = [-0.25, 0.1, 0.3];
  const tops = [101.2, 102.7, 101.6];
  const peaks = [105, 107.6, 105.4];
  const laneTowers = lanes.map((l, i) => [
    k.poly([[l.x - 3.2, 89.8], [l.x + 3.2, 89.8], [l.x + 3.1 + leans[i], tops[i]], [l.x - 3.1 + leans[i], tops[i]]], walls),
    k.poly([[l.x - 3.8 + leans[i], tops[i] - 0.3], [l.x + 3.8 + leans[i], tops[i] - 0.3], [l.x + leans[i] * 2.2, peaks[i]]], roofs),
    arch(k, u, l.x, l.y - 4.6, 1.9, 6.4, { fill: 'url(#pfTall)', opacity: 0.7 }, true),
  ]);
  const win = (x, y, on) => arch(k, u, x, y, 0.95, 1.9, { fill: on ? C.amber : '#241640', opacity: on ? 0.85 : 1 }, true) + (on ? k.line([[x, y], [x, y + 3.3]], { stroke: C.wall, strokeWidth: 0.16 }) + k.line([[x - 0.95, y + 1.3], [x + 0.95, y + 1.3]], { stroke: C.wall, strokeWidth: 0.16 }) : '');
  const rose = (b) => [
    k.circle(b.x, b.y, b.r + 2.9, { fill: '#1d1236', stroke: C.rim, strokeWidth: 0.2 }),
    k.circle(b.x, b.y, b.r + 2.9, { fill: 'url(#pfRose)' }),
  ];
  const dx = ghostToy.x;
  const house = [
    // attic tower (the saucer is its round window)
    k.poly([[5.6, 66], [14.4, 66], [14, 86.6], [6.2, 85.8]], walls),
    k.poly([[4.6, 85.4], [15.3, 86.8], [10.6, 94.6]], roofs),
    k.circle(saucer.x, saucer.y, 5.4, { fill: 'url(#pfAttic)' }),
    // chimney, main block, eaves
    k.poly([[39.6, 89], [42.2, 89.2], [42.6, 96.2], [39.9, 95.8]], walls),
    k.poly([[39.4, 95.6], [43.1, 96], [43.1, 96.9], [39.4, 96.5]], roofs),
    k.poly([[12.6, 66], [43.2, 66], [42.6, 89.6], [13.4, 88.8]], walls),
    laneTowers,
    k.poly([[12.2, 88.5], [43.4, 89.3], [41.9, 91.3], [13.9, 90.5]], roofs),
    T.bumpers.map(rose),
    win(20.3, 70.4, true), win(23.2, 70.4, false), win(34.2, 70.4, false), win(37.3, 70.4, true), win(40.5, 70.4, false),
    // the front door, with the ghost standing in it
    arch(k, u, dx, 67, 3.7, 7.6, { fill: C.stoneLo, stroke: C.rim, strokeWidth: 0.14 }, true),
    arch(k, u, dx, 67, 3.0, 7.4, { fill: 'url(#pfDoor)' }, true),
  ];

  // ground, the door's light and steps, the tiled floor falling away into the vortex
  const rowY = (n) => mag.y - mag.y / (1 + n * 0.32);
  const colX = (m, y) => mag.x + (m * 7.5 * (mag.y - y)) / mag.y;
  const tiles = [];
  for (let n = 0; n < 12; n++)
    for (let m = -18; m < 18; m++) {
      if ((n + m) & 1) continue;
      const [y0, y1] = [rowY(n), rowY(n + 1)];
      if (Math.max(colX(m, y0), colX(m + 1, y0)) < 0 || Math.min(colX(m, y0), colX(m + 1, y0)) > 56) continue;
      tiles.push(k.poly([[colX(m, y0), y0], [colX(m + 1, y0), y0], [colX(m + 1, y1), y1], [colX(m, y1), y1]]));
    }
  const ground = [
    k.waves(67.4, 0, 0.45, 23, { fill: 'url(#pfGround)' }, { phase: 0.2 }),
    k.poly([[dx - 3, 67], [dx + 3, 67], [dx + 6.5, 60.5], [dx - 6.5, 60.5]], { fill: 'url(#pfSpill)' }),
    k.rect(dx - 3.6, 66, 7.2, 1.1, { fill: '#3a2f58' }),
    k.rect(dx - 4.3, 64.9, 8.6, 1.1, { fill: '#2f2549' }),
    k.rect(dx - 5, 63.8, 10, 1.1, { fill: '#251d3c' }),
    k.g({ fill: C.tile }, tiles),
    k.rect(0, 20, 56, 21, { fill: 'url(#pfFade)' }),
  ];

  // the vortex under the floor and the star that joins the chapter lamps
  const arms = [];
  for (let i = 0; i < 5; i++) {
    // each arm swells as far as the ring, then trails away across the floor
    const g = spiral(mag.x, mag.y, 2.4, 15.6, i * 72, 0.85, 16, 1);
    arms.push(k.g({ fill: C.green, opacity: 0.26 }, k.ribbon(g.slice(0, 10), 0.1, 2), k.ribbon(g.slice(8), 2, 0.06)));
    const v = spiral(mag.x, mag.y, 2.2, 13.4, i * 72 + 36, 0.7, 14, 1);
    arms.push(k.g({ fill: C.violet, opacity: 0.22 }, k.ribbon(v.slice(0, 9), 0.1, 1), k.ribbon(v.slice(7), 1, 0.05)));
  }
  const ring = ['ch1', 'ch3', 'ch5', 'ch2', 'ch4'].map((id) => lampAt(id)).filter(Boolean);
  const vortex = [
    k.circle(mag.x, mag.y, 15.5, { fill: 'url(#pfVortex)' }),
    arms,
    ring.length === 5 ? k.poly(ring, { fill: 'none', stroke: C.violet, strokeWidth: 0.2, opacity: 0.5, strokeLinejoin: 'round' }) : '',
    k.circle(mag.x, mag.y, 2.1, { fill: C.void, stroke: C.green, strokeWidth: 0.2 }),
    k.circle(mag.x, mag.y, 0.8, { fill: C.green, opacity: 0.55 }),
  ];

  // a clock on the floor, a breath before midnight
  const [cx, cy] = [26, 26.4];
  const hand = (deg, r, w) => k.line([[cx, cy], [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)]], { stroke: C.green, strokeWidth: w, strokeLinecap: 'round', opacity: 0.8 });
  const clock = [
    k.circle(cx, cy, 5, { fill: C.void, opacity: 0.72 }),
    k.circle(cx, cy, 5, { fill: 'none', stroke: C.violet, strokeWidth: 0.24, opacity: 0.85 }),
    k.circle(cx, cy, 4.5, { fill: 'none', stroke: C.violet, strokeWidth: 0.1, opacity: 0.6 }),
    Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 * Math.PI) / 180;
      const r0 = i % 3 ? 3.9 : 3.5;
      return k.line([[cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)], [cx + 4.3 * Math.cos(a), cy + 4.3 * Math.sin(a)]], { stroke: C.violet, strokeWidth: i % 3 ? 0.16 : 0.3, opacity: 0.85 });
    }),
    hand(103, 3.6, 0.22), hand(92, 2.5, 0.34),
  ];

  // the staircase under the ramp
  const rp = T.ramps.find((r) => r.entry)?.path || [[15.4, 55], [14.6, 73]];
  const rampX = (y) => {
    const j = Math.max(1, rp.findIndex((q, n) => n > 0 && (q[1] >= y || q[1] < rp[n - 1][1])));
    const [a, b] = [rp[j - 1], rp[j]];
    return a[0] + ((b[0] - a[0]) * Math.max(-1, Math.min(1, (y - a[1]) / (b[1] - a[1] || 1))));
  };
  const stairs = [arch(k, u, rampX(73.2), 73.1, 2.1, 2.6, { fill: C.stoneLo, stroke: C.rim, strokeWidth: 0.14 }, true), arch(k, u, rampX(73.2), 73.1, 1.6, 2.5, { fill: 'url(#pfSide)' }, true)];
  for (let i = 0; i < 11; i++) {
    const y0 = 50.6 + i * 2.05;
    const w = 2.3 - i * 0.045;
    const sx = rampX(y0 + 1);
    stairs.push(k.rect(sx - w, y0, w * 2, 1.4, { fill: '#2a1f47' }), k.rect(sx - w, y0 + 1.4, w * 2, 0.65, { fill: '#4a3a78' }));
    stairs.push(k.rect(sx - w * 0.5, y0, w, 1.4, { fill: C.violetMid, opacity: 0.75 }), k.rect(sx - w * 0.5, y0 + 1.4, w, 0.65, { fill: '#9a6fdc', opacity: 0.8 }));
  }

  // the crypt: a stone front around the scoop, steps going down to it
  const sxp = scoop.x;
  const crypt = [
    k.circle(sxp, scoop.y, 7, { fill: 'url(#pfCrypt)' }),
    k.rect(sxp - 2.85, 56.8, 1.15, 9.8, { fill: C.stone }), k.rect(sxp + 1.7, 56.8, 1.15, 9.8, { fill: C.stone }),
    k.rect(sxp - 1.75, 56.8, 3.5, 9.6, { fill: C.void }),
    k.poly([[sxp - 3.6, 66.3], [sxp + 3.6, 66.3], [sxp, 69.9]], { fill: C.stone, stroke: C.stoneHi, strokeWidth: 0.14, strokeLinejoin: 'round' }),
    k.poly([[sxp - 2.2, 66.8], [sxp + 2.2, 66.8], [sxp, 69]], { fill: C.stoneLo }),
    cross(k, u, sxp, 66.95, 1.6, 0, { fill: C.stoneHi }),
    k.rect(sxp - 2.85, 55.6, 5.7, 1.2, { fill: '#5d5777' }),
    k.rect(sxp - 2.9, 54.4, 5.8, 1.2, { fill: '#454059' }),
    k.rect(sxp - 2.9, 53.2, 5.8, 1.2, { fill: '#332f45' }),
  ];

  // chains hanging in the orbit lane, either side of the spinner
  const chains = [
    chain(k, u, [[1.9, 54], [1.9, 62], [1.8, 70], [1.7, 78]], 28, 0.62, { opacity: 0.6 }),
    chain(k, u, [[5, 54], [5.1, 60], [5.1, 66], [5, 73]], 22, 0.62, { opacity: 0.6 }),
  ];

  // the graveyard: a headstone behind each drop target, a few more leaning in the grass
  const dropLamps = ['dropA1', 'dropA2', 'dropA3'].map((id) => lampAt(id)).filter(Boolean);
  const stoneAt = (x, y, w, h, tilt) => [k.ellipse(x, y, w * 0.8, 0.45, { fill: C.black, opacity: 0.55 }), headstone(k, u, x, y, w, h, tilt, { stroke: C.stoneHi, strokeWidth: 0.12 }), headstone(k, u, x + 0.18, y + 0.1, w * 0.72, h * 0.82, tilt, { fill: C.stoneLo, opacity: 0.45 })];
  const graves = [
    dropLamps.map(([x, y], i) => stoneAt(x - 0.75, y - 1.85, 3.1, 3.8, [4, -3, 5][i])),
    stoneAt(42.4, 51.6, 2.6, 3.2, 9), stoneAt(38.3, 60.8, 2.3, 2.9, -8), stoneAt(42.2, 61.5, 2.2, 2.6, 6),
    k.ellipse(39.9, 55.2, 1.5, 0.4, { fill: C.black, opacity: 0.55 }),
    cross(k, u, 39.9, 55.2, 3.6, -7, { stroke: C.stoneHi, strokeWidth: 0.1 }),
    ...[[36.5, 57], [44.5, 54.4], [40.6, 64.2], [37, 52.2], [44.8, 63.6]].map(([x, y]) => k.line([[x - 0.5, y + 0.7], [x - 0.15, y], [x, y + 0.9], [x + 0.15, y], [x + 0.55, y + 0.6]], { stroke: '#3f5a2c', strokeWidth: 0.14, strokeLinejoin: 'round', opacity: 0.8 })),
  ];

  // iron railings either side of the path, and the old tree with the tunnel in its hollow
  const exit = T.ramps.find((r) => r.kind === 'tunnel')?.path.at(-1) || [47.6, 67];
  const limb = (pts, w0, w1) => k.ribbon(pts, w0, w1);
  const yard = [
    fence(k, u, 18.8, 23.6, 62.4, 3.4, { stroke: C.rim, strokeWidth: 0.06 }),
    fence(k, u, 33.6, 43.6, 62.4, 3.4, { stroke: C.rim, strokeWidth: 0.06 }),
    limb([[exit[0] + 0.2, 57.4], [exit[0], 63], [exit[0] - 0.2, 69], [46.6, 75], [45.8, 79.6]], 7.6, 2.5),
    k.circle(exit[0], exit[1], 3.7),
    limb([[46, 78.4], [44.2, 83], [41.6, 86], [40.6, 90.5]], 1.7, 0.16),
    limb([[46.2, 78.6], [47, 84], [46, 89], [47.4, 94.6]], 1.6, 0.16),
    limb([[46.9, 76], [49.8, 80], [51.3, 85], [50.4, 90]], 1.4, 0.16),
    limb([[43.4, 84.2], [41, 84.6], [39.6, 86.6]], 0.5, 0.1),
    limb([[46.7, 86.4], [44.6, 89.4], [44.4, 92]], 0.5, 0.1),
    limb([[50.6, 82.4], [52.6, 84.6], [53.2, 87.6]], 0.45, 0.1),
    limb([[46.6, 91], [48.6, 93], [49, 96]], 0.4, 0.1),
  ];
  const oldTree = rimmed(k, yard.slice(2), C.rim, 0.2);

  const webs = [
    web(k, u, 0, 108, 13, -90, 0, 6, 6),
    web(k, u, 56, 108, 13, 180, 270, 6, 6),
    web(k, u, 0, 9.4, 9.5, 0, 90, 5, 5, { opacity: 0.32 }),
    web(k, u, 52, 9.4, 9.5, 90, 180, 5, 5, { opacity: 0.32 }),
  ];

  // creeping fog
  const fogs = k.g({ filter: 'url(#pfFog)' }, [
    [9, 14, 11, 2.1, 0.16], [41, 12.5, 13, 2.3, 0.16], [26, 7.5, 17, 2.4, 0.15], [4, 21, 6, 1.5, 0.12], [50, 19.5, 7, 1.5, 0.12],
    [26, 38.6, 25, 2, 0.15], [7, 41, 9, 1.6, 0.1], [47, 37, 10, 1.7, 0.12], [41, 57.5, 8, 1.4, 0.1], [27, 62, 9, 1.1, 0.1],
  ].map(([x, y, rx, ry, o]) => k.ellipse(x, y, rx, ry, { fill: '#cbbcf5', opacity: o })), k.ellipse(sxp, 55, 5, 1.3, { fill: C.green, opacity: 0.14 }));
  const wisps = [
    [[1, 13], [8, 14.8], [15, 13.2], [22, 14.6]], [[30, 12], [37, 13.6], [44, 12.2], [51, 13.4]], [[12, 6.6], [20, 8], [28, 6.8], [36, 8.2]], [[10, 38.2], [18, 39.4], [27, 38.2], [36, 39.6], [45, 38.4]],
  ].map((pts) => k.curve(pts, { stroke: '#cbbcf5', strokeWidth: 0.5, opacity: 0.16, filter: 'url(#pfWisp)' }));

  const back = [sky, house, bats, ground, vortex, clock, yard.slice(0, 2), stairs, crypt, chains, graves, oldTree, webs, fogs, wisps];
  const defs = [
    k.lin('pfSky', [[0, C.skyTop], [0.45, C.skyMid], [1, C.skyLow]]),
    k.lin('pfGround', [[0, '#21173d'], [0.4, C.ground], [1, '#090510']]),
    k.lin('pfFade', [[0, C.ground, 1], [1, C.ground, 0]]),
    k.lin('pfTall', [[0, C.amber], [1, C.amberLo]]),
    k.lin('pfSpill', [[0, C.green, 0.4], [1, C.green, 0]]),
    k.rad('pfMoonGlow', [[0, C.moon, 0.5], [0.4, '#b6e08a', 0.2], [1, '#b6e08a', 0]]),
    k.rad('pfRose', [[0, C.amber, 0.55], [0.7, C.violetMid, 0.3], [1, C.violetMid, 0.05]]),
    k.rad('pfAttic', [[0, C.amber, 0.55], [0.75, C.amber, 0.25], [1, C.amber, 0]]),
    k.rad('pfDoor', [[0, '#62c22c'], [0.6, '#2a6c19'], [1, '#102a0b']], { cy: 0.45 }),
    k.rad('pfVortex', [[0, C.green, 0.4], [0.55, C.greenMid, 0.16], [1, C.greenMid, 0]]),
    k.lin('pfSide', [[0, '#b58cff'], [1, '#4a2f7c']]),
    k.rad('pfCrypt', [[0, C.green, 0.4], [1, C.green, 0]]),
    k.blur('pfFog', 1.3),
    k.blur('pfWisp', 0.3),
  ];
  return playfield({
    ...ctx,
    defs,
    back,
    style: { ink: C.bone, accent: C.green, accent2: C.violet, text: C.bone, plate: '#0b0614', font: 'Georgia, serif' },
    // the headstones label would sit across the story ring: slide it down between the two posts
    marks: { motto: 'DO NOT WAKE THE HOUSE', how: ['CRYPT STARTS A CHAPTER', 'HEADSTONES OPEN CRYPT'], shotDrops: { dx: 3, dy: -6.9 } },
  });
}

// ---- backglass ---------------------------------------------------------------------------------
const DEFS = (p) => [
  p.rad('glow', [[0, '#f4ffd8', 1], [0.4, C.green, 0.55], [1, C.green, 0]]),
  p.rad('halo', [[0, C.moon, 0.55], [0.45, '#b6e08a', 0.22], [1, '#b6e08a', 0]]),
  p.lin('sheet', [[0, '#f6fff0'], [0.6, '#cfffd9'], [1, '#8fe6a8']]),
  p.blur('titleGlow', 8),
  p.blur('soft', 7),
];

function paintBackglass() {
  const p = kit();
  const u = -1;
  const rand = rng(13);
  const hill = [[-40, 700], [-40, 436], [110, 410], [290, 380], [430, 358], [512, 352], [600, 358], [740, 382], [900, 410], [1064, 432], [1064, 700]];
  return backglass(
    [...DEFS(p), p.lin('bgSky', [[0, C.void], [0.2, C.skyTop], [0.45, C.skyMid], [0.6, C.skyLow], [1, C.skyLow]]), p.lin('bgHill', [[0, '#1a1130'], [0.3, C.black], [1, C.void]]), p.blur('mist', 10), p.lin('bgPath', [[0, C.green, 0.45], [1, C.green, 0]])],
    [
      p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
      p.stars(rand, 130, [0, 0, 1024, 340], { color: '#e6dcff', min: 0.6, max: 2.1 }),
      // the moon
      p.circle(512, 236, 250, { fill: 'url(#halo)' }),
      p.circle(512, 236, 122, { fill: C.moon }),
      p.circle(462, 196, 22, { fill: C.moonLo }), p.circle(566, 176, 13, { fill: C.moonLo }), p.circle(590, 262, 17, { fill: C.moonLo }), p.circle(446, 276, 10, { fill: C.moonLo }), p.circle(520, 150, 8, { fill: C.moonLo }),
      p.ellipse(330, 250, 150, 13, { fill: C.skyTop, opacity: 0.85 }), p.ellipse(700, 205, 130, 11, { fill: C.skyTop, opacity: 0.85 }), p.ellipse(880, 300, 150, 12, { fill: C.skyTop, opacity: 0.7 }), p.ellipse(120, 160, 140, 10, { fill: C.skyTop, opacity: 0.6 }),
      // bats
      bat(p, u, 400, 170, 30, 12), bat(p, u, 612, 216, 22, -14), bat(p, u, 690, 150, 26, 8), bat(p, u, 300, 196, 18, -8), bat(p, u, 780, 250, 16, 18), bat(p, u, 96, 216, 15, 10), bat(p, u, 950, 180, 14, -12),
      // a little ghost round the back of the house
      ghost(p, u, 690, 250, 34, { fill: C.green, opacity: 0.35, tilt: -14, filter: 'url(#soft)', arms: false }),
      ghost(p, u, 690, 250, 30, { fill: 'url(#sheet)', tilt: -14, arms: false, opacity: 0.92 }),
      // hill, manor, railings, graves, tree
      p.blob(hill, { fill: 'url(#bgHill)' }),
      manor(p, 512, 356, 100),
      p.poly([[495, 356], [529, 356], [566, 440], [458, 440]], { fill: 'url(#bgPath)' }),
      fence(p, u, 190, 372, 385, 30, { transform: 'rotate(-9.4 281 385)', stroke: C.rim, strokeWidth: 1 }),
      fence(p, u, 662, 842, 387, 30, { transform: 'rotate(9.9 752 387)', stroke: C.rim, strokeWidth: 1 }),
      tree(p, u, 884, 420, 92),
      p.ellipse(880, 372, 13, 19, { fill: C.void }),
      p.ellipse(875, 370, 3.4, 4.6, { fill: C.green }), p.ellipse(886, 370, 3.4, 4.6, { fill: C.green }),
      headstone(p, u, 770, 398, 30, 40, 7, { stroke: C.stoneHi, strokeWidth: 1.5 }), cross(p, u, 818, 408, 46, -6, { stroke: C.stoneHi, strokeWidth: 1.5 }), headstone(p, u, 966, 428, 30, 38, -8, { stroke: C.stoneHi, strokeWidth: 1.5 }),
      headstone(p, u, 62, 428, 30, 38, 8, { stroke: C.stoneHi, strokeWidth: 1.5 }), headstone(p, u, 318, 392, 26, 34, -7, { stroke: C.stoneHi, strokeWidth: 1.5 }),
      // the big ghost
      ghost(p, u, 178, 276, 104, { fill: C.green, opacity: 0.4, tilt: 8, filter: 'url(#soft)' }),
      ghost(p, u, 178, 276, 96, { fill: 'url(#sheet)', tilt: 8 }),
      // fog rolling on under the score display
      p.g({ filter: 'url(#mist)' }, [[150, 440, 260, 22, 0.3], [560, 452, 320, 24, 0.26], [900, 446, 230, 20, 0.28], [340, 520, 380, 30, 0.2], [760, 560, 400, 34, 0.18], [200, 610, 360, 30, 0.16]].map(([x, y, rx, ry, o]) => p.ellipse(x, y, rx, ry, { fill: '#cbbcf5', opacity: o }))),
      title(p, 'HOLLOW MANOR', 512, 70, 92, { fill: C.green, stroke: '#16072b', glow: '#7dff3a', spacing: 6 }),
    ],
  );
}

// ---- chapter pictures (256×256) ----------------------------------------------------------------
const frame = (p, bg, body) => picture(DEFS(p), [p.rect(0, 0, 256, 256, { fill: bg }), body, p.rect(4, 4, 248, 248, { fill: 'none', stroke: C.green, strokeWidth: 6 })]);
function chapters() {
  const p = kit();
  const u = -1;
  const turned = (deg, x, y, ...kids) => p.g({ transform: `rotate(${deg} ${x} ${y})` }, kids);
  return {
    // KNOCK KNOCK: a big door, a knocker, somebody looking out
    knock: frame(p, '#140b24', [
      arch(p, u, 128, 240, 84, 104, { fill: C.stone }),
      arch(p, u, 128, 240, 68, 104, { fill: '#3a2466', stroke: C.black, strokeWidth: 6 }),
      p.line([[128, 72], [128, 236]], { stroke: C.black, strokeWidth: 5 }),
      p.rect(96, 84, 64, 26, { rx: 4, fill: C.void, stroke: C.black, strokeWidth: 5 }),
      p.ellipse(114, 97, 8, 6, { fill: C.green }), p.ellipse(142, 97, 8, 6, { fill: C.green }),
      p.circle(114, 97, 2.6, { fill: C.void }), p.circle(142, 97, 2.6, { fill: C.void }),
      p.circle(128, 134, 9, { fill: C.amber }),
      p.circle(128, 160, 24, { fill: 'none', stroke: C.amber, strokeWidth: 9 }),
      p.rect(60, 232, 136, 10, { fill: C.green }),
      p.star(36, 120, 26, { fill: '#ffe14a' }, 8, 0.42, 0), p.star(222, 178, 22, { fill: '#ffe14a' }, 8, 0.42, 22), p.star(214, 62, 14, { fill: '#ffe14a' }, 8, 0.42, 0),
    ]),
    // THE STAIRCASE: straight up to a lit door, and someone is already there
    stairs: frame(p, '#120a22', [
      p.circle(128, 62, 78, { fill: 'url(#glow)', opacity: 0.6 }),
      arch(p, u, 128, 92, 28, 36, { fill: C.green }, true),
      ghost(p, u, 128, 66, 22, { fill: C.void, face: C.green, arms: false }),
      ...Array.from({ length: 5 }, (_, i) => {
        const w = 104 + i * 30;
        const y = 92 + i * 30;
        return [p.rect(128 - w / 2, y, w, 30, { fill: i % 2 ? '#6b3fa0' : '#8a5cc8' }), p.rect(128 - w / 2, y, w, 8, { fill: C.bone }), p.rect(128 - w * 0.2, y + 8, w * 0.4, 22, { fill: '#d8266a', opacity: 0.85 })];
      }),
    ]),
    // RATTLING CHAINS: a chain slung across the dark, dragging its weight
    chains: frame(p, '#0c1020', [
      chain(p, u, [[10, 34], [70, 100], [128, 120], [186, 100], [246, 34]], 11, 17, { stroke: '#d5dbea', strokeWidth: 7 }),
      chain(p, u, [[128, 128], [128, 150], [128, 172]], 2, 15, { stroke: '#d5dbea', strokeWidth: 7 }),
      p.circle(128, 204, 34, { fill: C.steel, stroke: C.black, strokeWidth: 5 }),
      p.circle(116, 192, 10, { fill: '#e9ecf5' }),
      ...[[62, 190, 1], [194, 190, -1]].map(([x, y, s]) => [p.curve([[x, y - 26], [x - s * 12, y], [x, y + 26]], { stroke: '#7de8ff', strokeWidth: 6 }), p.curve([[x - s * 20, y - 18], [x - s * 28, y], [x - s * 20, y + 18]], { stroke: '#7de8ff', strokeWidth: 5 })]),
    ]),
    // POLTERGEIST: the ball in the middle of a whirl, the furniture going round it
    polter: frame(p, '#170a24', [
      ...[0, 120, 240].map((a0) => p.ribbon(spiral(128, 128, 30, 150, a0, 0.6), 4, 34, { fill: C.green, opacity: 0.5 })),
      p.circle(128, 128, 52, { fill: 'url(#glow)', opacity: 0.8 }),
      p.circle(128, 128, 27, { fill: '#c9ced6', stroke: C.black, strokeWidth: 4 }), p.circle(118, 118, 9, { fill: '#fff' }),
      // chair
      turned(-24, 62, 62, p.rect(36, 24, 13, 74, { rx: 3, fill: C.bone }), p.rect(36, 58, 52, 13, { fill: C.bone }), p.rect(76, 58, 12, 40, { rx: 3, fill: C.bone }), p.rect(42, 30, 4, 24, { fill: '#170a24' })),
      // candle
      turned(20, 198, 62, p.rect(189, 52, 18, 44, { fill: C.bone }), p.ellipse(198, 36, 9, 15, { fill: '#ffb347' }), p.rect(180, 94, 36, 9, { fill: C.amber })),
      // book
      turned(16, 62, 198, p.rect(32, 178, 60, 42, { rx: 3, fill: C.violet }), p.rect(32, 178, 12, 42, { fill: C.violetMid }), p.rect(52, 190, 30, 6, { fill: '#170a24' })),
      // picture frame
      turned(-18, 198, 198, p.rect(170, 174, 56, 46, { fill: 'none', stroke: C.amber, strokeWidth: 9 }), p.circle(198, 192, 7, { fill: C.bone }), p.rect(188, 200, 20, 12, { fill: C.bone })),
    ]),
    // THE CRYPT: stone front, steps going down into the green, eyes in the dark
    crypt: frame(p, '#0b0714', [
      bat(p, u, 44, 46, 22, 12, { fill: C.violetMid }), bat(p, u, 216, 60, 17, -14, { fill: C.violetMid }),
      p.poly([[30, 98], [226, 98], [128, 40]], { fill: C.stoneHi }),
      p.poly([[62, 90], [194, 90], [128, 52]], { fill: C.stone }),
      cross(p, u, 128, 88, 34, 0, { fill: C.bone }),
      p.rect(30, 98, 196, 18, { fill: C.stone }),
      p.rect(40, 116, 36, 124, { fill: C.stoneHi }), p.rect(180, 116, 36, 124, { fill: C.stoneHi }),
      p.rect(76, 116, 104, 124, { fill: C.void }),
      p.circle(128, 236, 70, { fill: 'url(#glow)', opacity: 0.85 }),
      p.rect(76, 116, 104, 44, { fill: C.void }),
      p.rect(104, 182, 48, 16, { fill: '#2c6a16' }), p.rect(94, 198, 68, 18, { fill: '#48a022' }), p.rect(84, 216, 88, 24, { fill: '#7fd63f' }),
      p.ellipse(112, 142, 9, 6, { fill: C.green }), p.ellipse(144, 142, 9, 6, { fill: C.green }),
      p.ellipse(112, 142, 2.6, 5, { fill: C.void }), p.ellipse(144, 142, 2.6, 5, { fill: C.void }),
    ]),
    // MIDNIGHT: the moon is a clock, both hands up, and the house is awake
    midnight: frame(p, '#1c0718', [
      p.rays(128, 106, 200, 12, { fill: '#ff3a5a', opacity: 0.22 }, 15),
      p.circle(128, 106, 88, { fill: C.moon, stroke: '#ff5a7a', strokeWidth: 6 }),
      ...Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        const r0 = i % 3 ? 70 : 62;
        return p.line([[128 + r0 * Math.cos(a), 106 + r0 * Math.sin(a)], [128 + 80 * Math.cos(a), 106 + 80 * Math.sin(a)]], { stroke: C.void, strokeWidth: i % 3 ? 5 : 9 });
      }),
      p.line([[128, 106], [128, 38]], { stroke: C.void, strokeWidth: 9, strokeLinecap: 'round' }),
      p.line([[128, 106], [123, 58]], { stroke: '#d8266a', strokeWidth: 12, strokeLinecap: 'round' }),
      p.circle(128, 106, 9, { fill: C.void }),
      bat(p, u, 40, 44, 22, 14, { fill: C.void, stroke: '#ff5a7a', strokeWidth: 2 }), bat(p, u, 220, 60, 18, -12, { fill: C.void, stroke: '#ff5a7a', strokeWidth: 2 }),
      p.rect(0, 236, 256, 20, { fill: C.void }),
      manor(p, 128, 236, 50, { wall: C.void, roof: C.void, rim: '#ff5a7a', lit: '#ffe14a', door: '#ff3a5a' }),
    ]),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
