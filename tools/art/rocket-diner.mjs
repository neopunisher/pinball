// Art for Rocket Diner: a chrome diner at the edge of the galaxy, open all night.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  night: '#04121a', deep: '#071e2a', teal: '#0e3a4a', haze: '#14586a', ink: '#06161f',
  cherry: '#ff4d6d', cherryDk: '#b3213f', turq: '#28d7d0', turqDk: '#0f7f80', mustard: '#ffc928', cream: '#fff8ec',
  chrome: '#dfe4ea', steel: '#8d9aa6', pink: '#ff8fc7', bun: '#e0a253', patty: '#5a2d16', lettuce: '#4fb54a', tomato: '#e23b2e',
};
const FONT = '"Arial Black", Impact, sans-serif';
const n2 = (v) => Math.round(v * 100) / 100;
const OUT = { stroke: C.ink, strokeWidth: 3, strokeLinejoin: 'round' };

// Sprites are drawn in picture pixels around (0,0), about 100 units big, then placed with put()
// (x, y in page coordinates; rot in degrees clockwise on the page).
const P = kit();
const put = (x, y, s, rot, ...body) => `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${s})">${body.flat(9).join('')}</g>`;
const path = (d, a) => P.el('path', { d, ...a });

// a burger seen from the side, 104 wide, centred a little above (0,0)
function burger() {
  return [
    path('M-48,22 L48,22 Q48,39 32,39 L-32,39 Q-48,39 -48,22Z', { fill: C.bun, ...OUT }),
    P.rect(-52, 8, 104, 16, { rx: 8, fill: C.patty, ...OUT }),
    P.poly([[-50, 2], [50, 2], [50, 9], [28, 9], [17, 21], [6, 9], [-50, 9]], { fill: C.mustard, ...OUT }),
    P.rect(-47, -6, 94, 10, { rx: 5, fill: C.tomato, ...OUT }),
    Array.from({ length: 7 }, (_, i) => P.circle(-45 + i * 15, -11, 8.5, { fill: C.lettuce, ...OUT })),
    path('M-50,-12 C-50,-60 50,-60 50,-12Z', { fill: C.bun, ...OUT }),
    path('M-37,-24 C-31,-44 8,-49 24,-43', { fill: 'none', stroke: '#f6d59c', strokeWidth: 5, strokeLinecap: 'round', opacity: 0.85 }),
    [[-20, -29], [-2, -37], [16, -31], [31, -23], [4, -21], [-33, -18]].map(([x, y], i) => P.ellipse(x, y, 3.6, 1.9, { fill: C.cream }, i % 2 ? 20 : -20)),
  ];
}
// a milkshake standing on (0,0), about 118 tall
function shake() {
  return [
    P.rect(-18, -6, 36, 6, { rx: 3, fill: 'url(#rdChrome)', ...OUT }),
    P.poly([[-4, -6], [4, -6], [7, -16], [-7, -16]], { fill: 'url(#rdChrome)', ...OUT }),
    P.poly([[-13, -15], [13, -15], [25, -76], [-25, -76]], { fill: C.pink, ...OUT }),
    P.poly([[-9, -20], [-4, -20], [-12, -72], [-19, -72]], { fill: '#fff', opacity: 0.45 }),
    P.line([[8, -70], [30, -114]], { stroke: C.ink, strokeWidth: 10, strokeLinecap: 'round' }),
    P.line([[8, -70], [30, -114]], { stroke: C.turq, strokeWidth: 5, strokeLinecap: 'round' }),
    [[-13, -85, 11], [11, -86, 12], [-1, -96, 11]].map(([x, y, r]) => P.circle(x, y, r, { fill: C.cream, ...OUT })),
    P.rect(-28, -82, 56, 8, { rx: 4, fill: '#ffd7ea', ...OUT }),
    path('M0,-106 Q3,-118 13,-121', { fill: 'none', stroke: C.ink, strokeWidth: 2.5, strokeLinecap: 'round' }),
    P.circle(0, -108, 6.5, { fill: '#e0142c', ...OUT, strokeWidth: 2.5 }),
    P.circle(-2, -110, 1.8, { fill: '#fff', opacity: 0.7 }),
  ];
}
// a fin-tailed rocket pointing up: nose at (0,-100), fins down to y=100, flame to y=150
function bez(p0, p1, p2, p3, n = 18) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [0, 1].map((j) => u * u * u * p0[j] + 3 * u * u * t * p1[j] + 3 * u * t * t * p2[j] + t * t * t * p3[j]);
  });
}
function rocket({ flame = true, fin = C.turq, nose = C.cherry } = {}) {
  const R = bez([0, -100], [34, -55], [36, 10], [20, 62]);
  const mirror = (pts) => pts.map(([x, y]) => [-x, y]).reverse();
  const hw = (y) => {
    for (let i = 1; i < R.length; i++) if (R[i][1] >= y) return R[i - 1][0] + ((R[i][0] - R[i - 1][0]) * (y - R[i - 1][1])) / (R[i][1] - R[i - 1][1] || 1);
    return R[R.length - 1][0];
  };
  const cap = [...R.filter(([, y]) => y < -52), [hw(-52), -52]];
  const finR = [[22, 4], [64, 60], [66, 100], [19, 62]];
  return [
    flame ? [P.poly([[-14, 70], [0, 150], [14, 70]], { fill: C.mustard }), P.poly([[-7, 70], [0, 116], [7, 70]], { fill: C.cream })] : '',
    P.poly(finR, { fill: fin, ...OUT }),
    P.poly(mirror(finR), { fill: fin, ...OUT }),
    P.poly([[-13, 60], [13, 60], [17, 74], [-17, 74]], { fill: '#59666f', ...OUT }),
    P.poly([...R, ...mirror(R)], { fill: 'url(#rdChromeX)', ...OUT }),
    P.poly([...cap, ...mirror(cap)], { fill: nose, ...OUT }),
    P.poly([[-hw(30), 30], [hw(30), 30], [hw(42), 42], [-hw(42), 42]], { fill: nose }),
    P.circle(0, -18, 13.5, { fill: C.ink }),
    P.circle(0, -18, 10, { fill: C.turq }),
    P.circle(-3, -21, 3.4, { fill: '#fff', opacity: 0.8 }),
    P.poly([[0, 14], [4.5, 48], [3.5, 60], [-3.5, 60], [-4.5, 48]], { fill: fin, ...OUT, strokeWidth: 2 }),
  ];
}
// an arch-topped jukebox standing on (0,0); the record window sits at (0, -h + w/2)
function jukebox(w = 100, h = 134) {
  const r = w / 2;
  const top = -h + r;
  const arch = (rr, a) => path(`M${n2(-rr)},-6 L${n2(-rr)},${n2(top)} A${n2(rr)},${n2(rr)} 0 0 1 ${n2(rr)},${n2(top)} L${n2(rr)},-6Z`, a);
  const g0 = top + r * 0.72;
  const g1 = -6 - r * 0.14;
  return [
    arch(r, { fill: C.cherry, ...OUT }),
    arch(r * 0.85, { fill: C.mustard }),
    arch(r * 0.7, { fill: '#0b2a36' }),
    Array.from({ length: 9 }, (_, i) => {
      const a = (Math.PI * (i + 0.5)) / 9;
      return P.circle(-Math.cos(a) * r * 0.775, top - Math.sin(a) * r * 0.775, r * 0.04, { fill: C.cream, opacity: 0.9 });
    }),
    P.circle(0, top, r * 0.54, { fill: C.ink, stroke: C.turq, strokeWidth: n2(r * 0.06) }),
    P.circle(0, top, r * 0.36, { fill: 'none', stroke: '#35505c', strokeWidth: n2(r * 0.03) }),
    P.circle(0, top, r * 0.18, { fill: C.cherry }),
    P.circle(0, top, r * 0.05, { fill: C.cream }),
    P.rect(-r * 0.56, g0, r * 1.12, g1 - g0, { rx: n2(r * 0.1), fill: C.turqDk }),
    Array.from({ length: 5 }, (_, i) => P.rect(-r * 0.43 + i * r * 0.2, g0 + r * 0.06, r * 0.07, g1 - g0 - r * 0.12, { fill: C.chrome })),
    P.rect(-r - 5, -8, w + 10, 8, { rx: 3, fill: 'url(#rdChrome)', ...OUT }),
  ];
}
// a ringed planet, radius 100
function planet(body, band, ring, tilt = -18) {
  return `<g transform="rotate(${tilt})">${[
    P.ellipse(0, 0, 190, 46, { fill: 'none', stroke: ring, strokeWidth: 18, opacity: 0.75 }),
    P.circle(0, 0, 100, { fill: body }),
    P.ellipse(0, -46, 84, 11, { fill: band, opacity: 0.6 }),
    P.ellipse(4, 64, 68, 9, { fill: band, opacity: 0.6 }),
    path('M0,-100 A100,100 0 0 1 0,100 A135,135 0 0 0 0,-100Z', { fill: '#000', opacity: 0.2 }),
    path('M-190,0 A190,46 0 0 0 190,0', { fill: 'none', stroke: ring, strokeWidth: 18 }),
    path('M-180,0 A180,40 0 0 0 180,0', { fill: 'none', stroke: '#fff', strokeWidth: 3, opacity: 0.5 }),
  ].join('')}</g>`;
}
const boomerang = (a) => P.blob([[-48, 26], [-22, -20], [28, -36], [50, -26], [22, -12], [-16, 14], [-32, 44]], a);
const note = (fill) => [P.ellipse(0, 0, 14, 10, { fill }, 20), P.rect(9.5, -64, 5, 64, { fill }), path('M12,-66 Q40,-56 34,-24 Q28,-42 12,-46Z', { fill })];

// atomic-age starbursts; these work in either kit
const burst = (k, x, y, r, a, b = a) => [k.star(x, y, r, a, 4, 0.12, 90), k.star(x, y, r * 0.6, b, 4, 0.18, 45), k.circle(x, y, r * 0.1, a)];
const sputnik = (k, x, y, r, color, { n = 8, w = r * 0.06, opacity } = {}) =>
  k.g(
    { opacity },
    Array.from({ length: n }, (_, i) => {
      const ang = (i * 2 * Math.PI) / n + 0.2;
      const rr = i % 2 ? r * 0.62 : r;
      const e = [x + Math.cos(ang) * rr, y + Math.sin(ang) * rr];
      return k.line([[x, y], e], { stroke: color, strokeWidth: n2(w) }) + k.circle(e[0], e[1], w * 1.5, { fill: color });
    }),
    k.circle(x, y, w * 2.2, { fill: color }),
  );

const DEFS = (p) => [
  p.lin('rdChrome', [[0, '#f6f9fb'], [0.42, '#c3ccd4'], [0.56, '#8d9aa6'], [1, '#e4e9ee']]),
  p.lin('rdChromeX', [[0, '#aab5bf'], [0.3, '#f6f9fb'], [0.7, '#d5dce2'], [1, '#8d9aa6']], { x1: 0, y1: 0, x2: 1, y2: 0 }),
  p.lin('rdWin', [[0, '#fff6c9'], [1, '#ffc928']]),
  p.blur('titleGlow', 8),
  p.blur('rdSoft', 6),
];

function paintPlayfield(ctx) {
  const k = kit(108);
  const [M] = ctx.table.magnets; // the mixer
  const rand = rng(11);
  const H = 37; // where the diner floor meets the sky

  // checkerboard floor in perspective, vanishing at (26, H); kept low in contrast so the ball reads
  const tiles = [];
  const step = 0.35;
  const cw = 9;
  const drop = H + 2;
  for (let r = 0; r < 19; r++) {
    const z0 = 1 + r * step;
    const z1 = z0 + step;
    const y0 = H - drop / z0;
    const y1 = H - drop / z1;
    const cmax = Math.ceil((31 * z1) / cw) + 1;
    let row = '';
    for (let c = -cmax; c < cmax; c++) {
      if ((((c + r) % 2) + 2) % 2) continue;
      row += k.poly([[26 + (c * cw) / z0, y0], [26 + ((c + 1) * cw) / z0, y0], [26 + ((c + 1) * cw) / z1, y1], [26 + (c * cw) / z1, y1]]);
    }
    tiles.push(k.g({ fill: '#eadfc6', opacity: n2(0.06 + 0.14 * (1 - r / 19)) }, row));
  }

  // milkshake swirl in the mixer
  const swirl = [];
  const spiral = (base, t) => {
    const a = ((base + t * 200) * Math.PI) / 180;
    return [M.x + Math.cos(a) * t * 8.4, M.y + Math.sin(a) * t * 8.4];
  };
  for (let i = 0; i < 6; i++) {
    const pts = [];
    for (let j = 0; j <= 14; j++) pts.push(spiral(i * 60, j / 14));
    for (let j = 1; j < 4; j++) pts.push(spiral(i * 60 + j * 7.5, 1));
    for (let j = 14; j >= 0; j--) pts.push(spiral(i * 60 + 30, j / 14));
    swirl.push(k.poly(pts, { fill: i % 2 ? C.pink : '#fff1e0', opacity: 0.75 }));
  }

  const stool = (x, y) => [
    k.ellipse(x, y - 0.1, 2, 0.4, { fill: '#000', opacity: 0.35 }),
    k.poly([[x - 1.5, y], [x + 1.5, y], [x + 0.45, y + 1], [x - 0.45, y + 1]], { fill: 'url(#rdChrome)' }),
    k.rect(x - 0.32, y + 0.9, 0.64, 3.5, { fill: 'url(#rdChromeX)' }),
    k.ellipse(x, y + 2.1, 1.15, 0.3, { fill: 'none', stroke: C.chrome, strokeWidth: 0.18 }),
    k.rect(x - 2.05, y + 4.2, 4.1, 0.55, { rx: 0.25, fill: 'url(#rdChrome)' }),
    k.rect(x - 1.9, y + 4.65, 3.8, 1.25, { rx: 0.6, fill: C.cherry }),
    k.rect(x - 1.3, y + 5.4, 2, 0.22, { rx: 0.11, fill: '#fff', opacity: 0.45 }),
    k.curve([[x - 2.5, y + 5.9], [x - 2.95, y + 5.2], [x - 2.5, y + 4.5]], { stroke: C.cream, strokeWidth: 0.16, opacity: 0.6 }),
    k.curve([[x + 2.5, y + 5.9], [x + 2.95, y + 5.2], [x + 2.5, y + 4.5]], { stroke: C.cream, strokeWidth: 0.16, opacity: 0.6 }),
  ];

  // neon OPEN sign by the spinner lane
  const sign = (() => {
    const cx = 11.2;
    const cy = 67.3;
    const w = 7.8;
    const h = 3.5;
    const box = (a) => k.rect(cx - w / 2, cy - h / 2, w, h, { rx: 1.1, fill: 'none', ...a });
    return `<g transform="rotate(-5 ${cx} ${k.Y(cy)})">${[
      k.rect(cx - w / 2 - 0.35, cy - h / 2 - 0.35, w + 0.7, h + 0.7, { rx: 1.35, fill: C.ink, opacity: 0.75 }),
      box({ stroke: C.cherry, strokeWidth: 0.75, opacity: 0.6, filter: 'url(#rdNeon)' }),
      box({ stroke: C.cherry, strokeWidth: 0.28 }),
      box({ stroke: '#ffd9e0', strokeWidth: 0.08 }),
      k.text(cx, cy, 'OPEN', { size: 1.9, font: FONT, fill: C.turq, opacity: 0.7, filter: 'url(#rdNeon)', spacing: 0.12 }),
      k.text(cx, cy, 'OPEN', { size: 1.9, font: FONT, fill: '#d6fffb', stroke: C.turq, strokeWidth: 0.12, spacing: 0.12 }),
    ].join('')}</g>`;
  })();

  const counter = [[46.4, 35.6], [46.3, 44], [46.6, 53], [47.7, 61], [48.6, 66.6]];
  const trail = [[48.5, 67.5], [48.1, 73], [47, 77.6], [45.3, 81.4]];

  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#rdSky)' }),
    k.stars(rand, 90, [0, 80, 56, 108], { color: '#e8fbff', max: 0.22 }),
    k.stars(rand, 40, [0, 39, 56, 80], { color: '#e8fbff', max: 0.16, twinkle: 0.15 }),
    // planets and atomic starbursts
    put(8.6, k.Y(93.2), 0.034, 0, planet(C.mustard, '#e58a2b', C.cherry, 20)),
    k.circle(46.6, 92, 1.7, { fill: '#9fe9e4' }),
    k.circle(46.1, 92.5, 0.45, { fill: '#5fbdb8' }),
    k.circle(47.2, 91.4, 0.3, { fill: '#5fbdb8' }),
    burst(k, 26, 104.3, 2.7, { fill: C.mustard, opacity: 0.9 }, { fill: C.cherry, opacity: 0.9 }),
    burst(k, 14.5, 103, 1.5, { fill: C.turq, opacity: 0.8 }),
    burst(k, 38.5, 103.2, 1.5, { fill: C.turq, opacity: 0.8 }),
    sputnik(k, 44.5, 99, 1.8, C.cream, { opacity: 0.6 }),
    sputnik(k, 6.6, 84.6, 1.4, C.turq, { opacity: 0.6 }),
    sputnik(k, 40.5, 71.5, 1.7, C.cream, { opacity: 0.45 }),
    put(10.4, k.Y(77), 0.055, -35, boomerang({ fill: C.turq, opacity: 0.3 })),
    put(38.6, k.Y(47.2), 0.05, 150, boomerang({ fill: C.pink, opacity: 0.3 })),
    put(26, k.Y(87.5), 0.05, 12, boomerang({ fill: C.cherry, opacity: 0.3 })),
    // atom orbits behind the bumpers
    [30, 150, 90].map((rot) => k.ellipse(26, 72.8, 10.8, 3.8, { fill: 'none', stroke: C.turq, strokeWidth: 0.3, opacity: 0.45 }, rot)),
    [[25.6, 73.2, C.cherry], [26.6, 73, C.mustard], [26, 72.2, C.cream]].map(([x, y, c]) => k.circle(x, y, 0.55, { fill: c, opacity: 0.9 })),
    // the delivery rocket leaving the ramp
    k.ribbon(trail, 3.2, 1.1, { fill: 'url(#rdTrail)' }),
    k.along(trail, 6).map(([x, y], i) => k.circle(x + (i % 2 ? 0.8 : -0.8), y, 1.15 - i * 0.14, { fill: C.cream, opacity: n2(0.1 + i * 0.035) })),
    put(40.8, k.Y(85.6), 0.045, -49, rocket()),
    // order up: a plate under the burger
    burst(k, 38.5, 63, 5.8, { fill: C.mustard, opacity: 0.5 }, { fill: C.cherry, opacity: 0.45 }),
    k.circle(38.5, 63, 3.1, { fill: C.cream, opacity: 0.92 }),
    k.circle(38.5, 63, 2.45, { fill: 'none', stroke: C.turq, strokeWidth: 0.22 }),
    // the mixer
    k.circle(M.x, M.y, 8.7, { fill: '#7b2a5c', opacity: 0.9 }),
    swirl,
    [[-9.7, 7.2, 0.5], [9.7, -5.8, 0.45], [-9.4, -7.1, 0.35], [10, 5.3, 0.4], [-10.8, 1, 0.3]].map(([x, y, r]) => k.circle(M.x + x, M.y + y, r, { fill: C.pink, opacity: 0.7 })),
    // the floor
    k.rect(0, 0, 56, H, { fill: '#081820' }),
    tiles,
    k.rect(0, H - 13, 56, 13, { fill: 'url(#rdHaze)' }),
    k.rect(0, H - 0.5, 56, 1.4, { fill: C.cherry, opacity: 0.5, filter: 'url(#rdNeon)' }),
    k.rect(0, H - 0.2, 56, 0.7, { fill: 'url(#rdChrome)' }),
    // floor inlay under the extra ball star
    k.circle(26, 27, 6.3, { fill: C.ink, opacity: 0.7 }),
    k.circle(26, 27, 6.3, { fill: 'none', stroke: C.turq, strokeWidth: 0.25 }),
    k.circle(26, 27, 5.5, { fill: 'none', stroke: C.mustard, strokeWidth: 0.12, strokeDasharray: '0.25 0.5' }),
    burst(k, 26, 27, 6, { fill: C.mustard, opacity: 0.55 }, { fill: C.cherry, opacity: 0.4 }),
    sputnik(k, 4.2, 15.5, 1.6, C.mustard, { opacity: 0.5 }),
    sputnik(k, 47.8, 15.5, 1.6, C.mustard, { opacity: 0.5 }),
    // the counter, running up to the ramp
    k.circle(46.4, 35.6, 3.1, { fill: 'url(#rdChrome)' }),
    k.ribbon(counter, 6.2, 4.2, { fill: 'url(#rdChromeX)' }),
    k.circle(46.4, 35.6, 2.7, { fill: C.turqDk }),
    k.ribbon(counter, 5.4, 3.4, { fill: C.turqDk }),
    k.curve(counter.map(([x, y]) => [x - 1.7 + (y - 35) * 0.022, y]), { stroke: C.cream, strokeWidth: 0.14, opacity: 0.35 }),
    // a doughnut and a coffee waiting at the end of it
    k.circle(46.9, 39.4, 1.6, { fill: C.cream }),
    k.circle(46.9, 39.4, 1.02, { fill: C.bun }),
    k.circle(46.9, 39.4, 0.66, { fill: 'none', stroke: C.pink, strokeWidth: 0.5 }),
    k.circle(46.9, 39.4, 0.3, { fill: C.cream }),
    k.circle(46.75, 43.4, 0.42, { fill: 'none', stroke: C.cream, strokeWidth: 0.2 }),
    k.circle(45.8, 43.4, 0.95, { fill: C.cream }),
    k.circle(45.8, 43.4, 0.68, { fill: C.patty }),
    // stools and the jukebox along the back of the room
    stool(7.6, H + 0.5),
    stool(16.9, H + 0.5),
    stool(35.3, H + 0.5),
    put(26, k.Y(H + 0.5), 0.1, 0, jukebox(132, 150)),
    // a shake on a tray beside the mixer
    k.ellipse(11.4, 46.5, 3.9, 0.7, { fill: 'url(#rdChrome)' }),
    put(11.4, k.Y(46.7), 0.125, 0, shake()),
    sign,
    // shade behind the apron cards, so their titles read over the tiles
    k.poly([[0, 0], [25, 0], [25, 2.6], [0, 12.4]], { fill: C.ink, opacity: 0.6 }),
    k.poly([[52, 0], [27, 0], [27, 2.6], [52, 12.4]], { fill: C.ink, opacity: 0.6 }),
    // plunger lane
    k.rect(52, 0, 4, 108, { fill: C.ink, opacity: 0.55 }),
  ];
  const defs = [
    ...DEFS(k),
    k.lin('rdSky', [[0, C.night], [0.38, '#0a2b38'], [0.66, C.haze]]),
    k.lin('rdHaze', [[0, C.haze, 0.96], [1, C.haze, 0]]),
    k.lin('rdTrail', [[0, '#fff6c9', 0.9], [0.3, C.mustard, 0.6], [1, C.cherry, 0]]),
    k.blur('rdNeon', 0.45),
  ];
  return playfield({
    ...ctx,
    defs,
    back,
    style: { ink: C.cream, accent: C.cherry, accent2: C.turq, text: C.cream, plate: C.ink, font: FONT },
    // the two labels the table stacks on top of other lamps are nudged clear
    marks: { shotCenter: { hide: true }, shotRamp: { dx: -2.4, dy: 7.6, size: 0.95 }, free: [[26, 46, 6.7]] }, // the jukebox itself is painted around its saucer
  });
}

function paintBackglass() {
  const p = P;
  const rand = rng(5);
  const G = 372; // ground line
  const o4 = { ...OUT, strokeWidth: 4 };
  const windows = [];
  for (let i = 0; i < 8; i++) {
    const x = 104 + i * 72;
    if (i === 4) continue;
    windows.push(p.rect(x, 286, 58, 38, { rx: 8, fill: 'url(#rdWin)', ...OUT }));
    if (i === 1 || i === 2 || i === 6) windows.push(p.circle(x + 22 + i * 3, 309, 7.5, { fill: '#0b2a36', opacity: 0.85 }), path(`M${x + 8 + i * 3},323 A14,11 0 0 1 ${x + 36 + i * 3},323Z`, { fill: '#0b2a36', opacity: 0.85 }));
  }
  const checks = [];
  for (let i = 0; i < 79; i++) checks.push(p.rect(70 + i * 8, i % 2 ? 364 : 356, 8, 8, { fill: C.cream }));
  return backglass(
    [...DEFS(p), p.lin('bgSky', [[0, '#020d14'], [0.35, '#0a2b38'], [0.565, '#1a6f7c'], [1, '#1a6f7c']]), p.lin('bgGround', [[0, '#0f4350'], [1, '#051a22']]), p.rad('bgGlow', [[0, C.turq, 0.45], [1, C.turq, 0]])],
    [
      p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
      p.stars(rand, 150, [0, 0, 1024, 330], { color: '#e8fbff', min: 0.6, max: 2.2 }),
      p.ellipse(420, 372, 560, 130, { fill: 'url(#bgGlow)' }),
      // planets and starbursts
      put(952, 86, 0.4, 0, planet(C.mustard, '#e58a2b', C.cherry, -20)),
      p.circle(56, 92, 22, { fill: '#9fe9e4' }),
      p.circle(48, 84, 6, { fill: '#5fbdb8' }),
      p.circle(63, 100, 4, { fill: '#5fbdb8' }),
      sputnik(p, 318, 150, 26, C.cream, { opacity: 0.7 }),
      sputnik(p, 60, 196, 20, C.mustard, { opacity: 0.7 }),
      burst(p, 312, 44, 22, { fill: C.turq, opacity: 0.9 }),
      burst(p, 990, 226, 18, { fill: C.turq, opacity: 0.9 }),
      p.rays(880, 286, 150, 16, { fill: C.mustard, opacity: 0.13 }, 4),
      // ground
      p.rect(0, G, 1024, 660 - G, { fill: 'url(#bgGround)' }),
      p.ellipse(400, G + 14, 360, 16, { fill: C.mustard, opacity: 0.14 }),
      [[90, 420, 60, 9], [960, 470, 52, 8], [1000, 400, 30, 5], [20, 520, 40, 7], [985, 580, 36, 6], [520, 440, 80, 9]].map(([x, y, rx, ry]) => p.ellipse(x, y, rx, ry, { fill: '#07232d' })),
      // the big burger sign
      p.rect(872, 350, 16, 30, { fill: 'url(#rdChromeX)', ...OUT }),
      p.ellipse(880, 381, 40, 8, { fill: '#59666f', ...OUT }),
      put(880, 296, 1.75, 0, burger()),
      burst(p, 968, 316, 14, { fill: C.cream }),
      burst(p, 792, 250, 10, { fill: C.cream }),
      // the rocket on the roof
      p.line([[150, 256], [178, 196]], { stroke: C.ink, strokeWidth: 11 }),
      p.line([[242, 256], [214, 196]], { stroke: C.ink, strokeWidth: 11 }),
      p.line([[150, 256], [178, 196]], { stroke: C.chrome, strokeWidth: 5 }),
      p.line([[242, 256], [214, 196]], { stroke: C.chrome, strokeWidth: 5 }),
      p.ellipse(196, 182, 66, 14, { fill: 'none', stroke: C.cherry, strokeWidth: 12, opacity: 0.5, filter: 'url(#rdSoft)' }),
      p.ellipse(196, 182, 66, 14, { fill: 'none', stroke: C.cherry, strokeWidth: 5 }),
      put(196, 146, 1.08, 0, rocket({ flame: false })),
      path('M130,182 A66,14 0 0 0 262,182', { fill: 'none', stroke: C.cherry, strokeWidth: 5 }),
      path('M130,182 A66,14 0 0 0 262,182', { fill: 'none', stroke: '#ffd9e0', strokeWidth: 1.5 }),
      // the diner
      p.ellipse(385, 374, 350, 9, { fill: '#000', opacity: 0.4 }),
      path('M70,372 L70,314 Q70,268 116,268 L654,268 Q700,268 700,314 L700,372Z', { fill: 'url(#rdChrome)', ...o4 }),
      [334, 341, 348].map((y) => p.line([[72, y], [698, y]], { stroke: C.steel, strokeWidth: 2 })),
      p.rect(72, 326, 626, 6, { fill: C.cherry }),
      p.rect(70, 356, 630, 16, { fill: C.ink }),
      checks,
      windows,
      p.rect(396, 288, 50, 84, { rx: 8, fill: C.cherry, ...OUT }),
      p.circle(421, 316, 12, { fill: 'url(#rdWin)', ...OUT }),
      p.rect(436, 334, 5, 14, { rx: 2.5, fill: C.chrome }),
      p.rect(60, 266, 650, 10, { fill: C.turq, opacity: 0.6, filter: 'url(#rdSoft)' }),
      p.rect(54, 252, 662, 18, { rx: 9, fill: C.cream, ...o4 }),
      p.rect(74, 272, 622, 4, { rx: 2, fill: C.turq }),
      p.rect(74, 273, 622, 1.4, { fill: '#d6fffb' }),
      // title, as a neon sign
      title(p, 'ROCKET', 612, 76, 100, { fill: C.cherry, stroke: '#3b0612', glow: C.cherry, font: FONT, spacing: 6 }),
      p.text(612, 76, 'ROCKET', { size: 100, font: FONT, weight: 900, fill: 'none', stroke: '#ffd9e0', strokeWidth: 2, spacing: 6, opacity: 0.85 }),
      title(p, 'DINER', 612, 170, 84, { fill: '#d6fffb', stroke: '#06323a', glow: C.turq, font: FONT, spacing: 18 }),
      p.text(612, 170, 'DINER', { size: 84, font: FONT, weight: 900, fill: 'none', stroke: C.turq, strokeWidth: 2.5, spacing: 18 }),
      p.curve([[392, 226], [600, 216], [800, 228]], { stroke: C.mustard, strokeWidth: 12, opacity: 0.45, filter: 'url(#rdSoft)' }),
      p.curve([[392, 226], [600, 216], [800, 228]], { stroke: C.mustard, strokeWidth: 5 }),
      p.curve([[392, 226], [600, 216], [800, 228]], { stroke: '#fff6c9', strokeWidth: 1.5 }),
      burst(p, 868, 34, 20, { fill: C.mustard }),
    ],
  );
}

// ---- chapter pictures (256×256) ----
const frame = (bg, body) => picture(DEFS(P), [P.rect(0, 0, 256, 256, { fill: bg }), body, P.rect(4, 4, 248, 248, { fill: 'none', stroke: C.cherry, strokeWidth: 6 }), P.rect(10, 10, 236, 236, { fill: 'none', stroke: C.cream, strokeWidth: 1.5 })]);
function chapters() {
  const p = P;
  const danceFloor = [];
  const hues = [C.cherry, C.turq, C.mustard, C.pink];
  for (let r = 0; r < 9; r++) {
    const z0 = 1 + r * 0.45;
    const z1 = z0 + 0.45;
    for (let c = -8; c < 8; c++) {
      if ((((c + r) % 2) + 2) % 2) continue;
      danceFloor.push(p.poly([[128 + (c * 64) / z0, 170 + 96 / z0], [128 + ((c + 1) * 64) / z0, 170 + 96 / z0], [128 + ((c + 1) * 64) / z1, 170 + 96 / z1], [128 + (c * 64) / z1, 170 + 96 / z1]], { fill: hues[(((c * 3 + r) % 4) + 4) % 4] }));
    }
  }
  return {
    // flip four burgers
    breakfast: frame(C.teal, [
      p.rays(128, 150, 240, 16, { fill: C.mustard, opacity: 0.3 }, 5),
      p.circle(128, 132, 92, { fill: C.mustard, opacity: 0.28 }),
      p.curve([[44, 176], [32, 140], [46, 104]], { stroke: C.cream, strokeWidth: 6, strokeDasharray: '2 13' }),
      p.curve([[212, 176], [224, 140], [210, 104]], { stroke: C.cream, strokeWidth: 6, strokeDasharray: '2 13' }),
      put(126, 112, 1.5, -12, burger()),
      `<g transform="rotate(7 128 210)">${[
        p.line([[150, 211], [238, 226]], { stroke: C.ink, strokeWidth: 20, strokeLinecap: 'round' }),
        p.line([[150, 211], [238, 226]], { stroke: C.cherry, strokeWidth: 12, strokeLinecap: 'round' }),
        p.rect(26, 200, 134, 20, { rx: 5, fill: 'url(#rdChrome)', ...OUT, strokeWidth: 4 }),
        [52, 84, 116].map((x) => p.rect(x, 206, 18, 8, { rx: 4, fill: '#59666f' })),
      ].join('')}</g>`,
    ]),
    // the mixer is on
    shakes: frame('#0b2f3d', [
      p.rays(128, 128, 240, 12, { fill: C.turq, opacity: 0.22 }, 0),
      [[36, 0], [220, 1]].map(([x, m]) => p.line([0, 1, 2, 3, 4].map((i) => [x + (i % 2 ? (m ? -18 : 18) : 0), 86 + i * 22]), { stroke: C.mustard, strokeWidth: 8, strokeLinejoin: 'round', strokeLinecap: 'round' })),
      [[70, 44, 8], [202, 52, 7], [224, 196, 5], [38, 204, 6]].map(([x, y, r]) => p.circle(x, y, r, { fill: C.pink, ...OUT })),
      put(140, 240, 1.85, -8, shake()),
    ]),
    // table nine is on Mars
    delivery: frame(C.deep, [
      p.stars(rng(21), 40, [0, 0, 256, 256], { color: '#e8fbff', min: 0.7, max: 2.2 }),
      p.circle(200, 58, 42, { fill: '#e2573b', ...OUT, strokeWidth: 4 }),
      p.circle(186, 46, 9, { fill: '#b83d27' }),
      p.circle(212, 70, 7, { fill: '#b83d27' }),
      p.circle(210, 40, 4, { fill: '#b83d27' }),
      p.curve([[152, 104], [162, 94], [168, 86]], { stroke: C.cream, strokeWidth: 5, strokeDasharray: '2 11' }),
      put(100, 160, 0.7, 42, rocket()),
      p.circle(204, 204, 36, { fill: C.cream, stroke: C.cherry, strokeWidth: 5 }),
      put(204, 207, 0.5, 0, burger()),
    ]),
    // turn it up
    dance: frame('#2a1650', [
      p.poly([[104, 0], [152, 0], [236, 256], [20, 256]], { fill: '#c9a2ff', opacity: 0.2 }),
      p.rect(0, 170, 256, 86, { fill: '#160a2e' }),
      danceFloor,
      put(128, 200, 1, 0, jukebox(104, 142)),
      put(40, 92, 0.85, -12, note(C.mustard)),
      put(204, 76, 0.95, 10, note(C.turq)),
      put(214, 150, 0.6, -8, note(C.pink)),
      put(36, 152, 0.55, 12, note(C.cream)),
    ]),
    // last call
    closing: frame(C.deep, [
      p.stars(rng(9), 26, [0, 0, 256, 256], { color: '#e8fbff', min: 0.7, max: 2 }),
      p.circle(214, 44, 19, { fill: C.cream }),
      p.circle(223, 38, 17, { fill: C.deep }),
      sputnik(p, 128, 94, 78, C.mustard, { n: 12, w: 5 }),
      p.circle(128, 94, 44, { fill: C.cream, ...OUT, strokeWidth: 5 }),
      p.circle(128, 94, 36, { fill: 'none', stroke: C.turq, strokeWidth: 3 }),
      Array.from({ length: 12 }, (_, i) => p.circle(128 + Math.cos((i * Math.PI) / 6) * 29, 94 + Math.sin((i * Math.PI) / 6) * 29, i % 3 ? 1.8 : 3.2, { fill: C.ink })),
      p.line([[128, 94], [128, 66]], { stroke: C.ink, strokeWidth: 5, strokeLinecap: 'round' }),
      p.line([[128, 94], [116, 78]], { stroke: C.ink, strokeWidth: 7, strokeLinecap: 'round' }),
      p.circle(128, 94, 5, { fill: C.cherry }),
      p.line([[70, 204], [128, 186], [186, 204]], { stroke: C.cream, strokeWidth: 3 }),
      p.circle(128, 186, 4, { fill: C.chrome }),
      p.rect(48, 202, 160, 42, { rx: 8, fill: C.cherry, ...OUT, strokeWidth: 4 }),
      p.rect(54, 208, 148, 30, { rx: 5, fill: 'none', stroke: C.cream, strokeWidth: 2 }),
      p.text(128, 223.5, 'CLOSED', { size: 25, font: FONT, fill: C.cream, spacing: 2 }),
    ]),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
