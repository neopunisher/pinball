// Art for Gravity's Day Off: a professor's parlour seen from the side, drawn so that its floor and its ceiling could change places.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#1f0d16', wall: '#74233f', wallLt: '#8c3354', wallDk: '#4c152a', cream: '#e3cfa0', paper: '#cdb888', gold: '#dca346', goldDk: '#8a5a1c',
  oak: '#8d552b', oakLt: '#a56a38', oakDk: '#59311a', teal: '#1f5a57', tealLt: '#2f7f78', tealDk: '#123a3b', mint: '#7af0d0', red: '#dc4436', redDk: '#8e211d',
  sky: '#4d7f8a', skyLt: '#6b9ea6', skyDk: '#2f5560', skin: '#e9b48c', blue: '#3aa0ff', orange: '#ff8a2a',
};
const FONT = '"Futura", "Century Gothic", "Trebuchet MS", sans-serif';
const P = kit();
const n2 = (v) => Math.round(v * 100) / 100;
const put = (x, y, s, rot, ...body) => `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${s})">${body.flat(9).join('')}</g>`;
const path = (d, a) => P.el('path', { d, ...a });
const both = (f) => [f(-1), f(1)];
const line = { stroke: C.ink, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// ---- sprites in pixels, standing on (0, 0), y down ------------------------------------------------
const apple = () => [
  path('M0,-8 C-10,-20 -34,-14 -32,8 C-30,30 -14,40 0,34 C14,40 30,30 32,8 C34,-14 10,-20 0,-8Z', { fill: C.red, ...line }),
  path('M-22,-2 C-20,-10 -14,-12 -10,-10', { fill: 'none', stroke: '#ffb9a0', strokeWidth: 5, strokeLinecap: 'round' }),
  path('M0,-8 C0,-18 4,-24 10,-30', { fill: 'none', stroke: C.oakDk, strokeWidth: 5, strokeLinecap: 'round' }), path('M6,-20 C16,-34 32,-32 38,-24 C28,-14 14,-12 6,-20Z', { fill: '#5fa03a', ...line }),
];
const cup = () => [
  P.ellipse(0, -5, 46, 8, { fill: C.cream, ...line }), path('M30,-44 C58,-50 58,-14 22,-18', { fill: 'none', stroke: C.ink, strokeWidth: 12 }), path('M30,-44 C58,-50 58,-14 22,-18', { fill: 'none', stroke: C.cream, strokeWidth: 6 }),
  path('M-34,-52 L34,-52 C34,-24 22,-8 12,-6 L-12,-6 C-22,-8 -34,-24 -34,-52Z', { fill: C.cream, ...line }), P.ellipse(0, -52, 34, 7, { fill: '#8a431c', ...line }), path('M-30,-36 C-10,-28 10,-28 31,-36', { fill: 'none', stroke: C.tealLt, strokeWidth: 5 }),
];
const chair = () => [
  both((d) => P.rect(d * 34 - 5, -14, 10, 14, { rx: 3, fill: C.goldDk, ...line })), P.rect(-42, -98, 84, 84, { rx: 24, fill: C.tealLt, ...line }),
  range(3, (i) => range(2, (j) => P.circle(-22 + i * 22, -78 + j * 20, 3, { fill: C.tealDk }))), P.rect(-34, -46, 68, 20, { rx: 9, fill: '#3f988e', ...line }), P.rect(-46, -28, 92, 16, { rx: 6, fill: C.teal, ...line }),
  both((d) => P.rect(d * 44 - 11, -58, 22, 46, { rx: 11, fill: C.tealLt, ...line })),
];
const lamp = () => [
  P.ellipse(0, -4, 20, 5, { fill: C.gold, ...line }), P.rect(-2.5, -112, 5, 108, { fill: C.gold, ...line, strokeWidth: 2 }), P.circle(0, -96, 44, { fill: 'url(#gdGlow)' }),
  path('M-14,-136 L14,-136 L30,-98 L-30,-98Z', { fill: '#ffd98a', ...line }), range(4, (i) => P.circle(-22 + i * 15, -95, 3, { fill: C.gold })),
];
const cat = () => [
  path('M26,-10 C60,-6 58,-44 46,-52', { fill: 'none', stroke: C.ink, strokeWidth: 15, strokeLinecap: 'round' }), path('M26,-10 C60,-6 58,-44 46,-52', { fill: 'none', stroke: '#e08a3c', strokeWidth: 10, strokeLinecap: 'round' }),
  path('M-24,0 C-34,-30 -20,-56 0,-56 C20,-56 36,-28 28,0Z', { fill: '#e08a3c', ...line }), path('M-10,0 C-14,-20 -6,-34 0,-34 C8,-34 14,-18 12,0Z', { fill: C.cream }),
  path('M-26,-64 L-24,-94 L-9,-82 L9,-82 L24,-94 L26,-64 C24,-44 -24,-44 -26,-64Z', { fill: '#e08a3c', ...line }), both((d) => [P.ellipse(d * 11, -68, 6, 7, { fill: '#c8ff8a' }), P.ellipse(d * 11, -68, 2.2, 6, { fill: C.ink })]),
  P.poly([[-4, -58], [4, -58], [0, -53]], { fill: '#c0504a' }), both((d) => [0, 5].map((y) => P.line([[d * 10, -56 + y], [d * 32, -59 + y * 1.8]], { stroke: C.cream, strokeWidth: 1.6 }))),
];
/** A grand piano from the side, 150 wide. */
const piano = () => [
  [-58, 40, 62].map((x) => path(`M${x - 6},-44 L${x + 6},-44 L${x + 3},-4 L${x - 3},-4Z M${x - 4},-4 h8 v5 h-8Z`, { fill: C.ink })), P.poly([[-60, -84], [66, -84], [40, -146], [-30, -150]], { fill: '#2d1a24', stroke: C.gold, strokeWidth: 2.5, strokeLinejoin: 'round' }),
  P.line([[34, -84], [30, -128]], { stroke: C.gold, strokeWidth: 3 }), P.rect(-74, -84, 148, 42, { rx: 8, fill: '#22131b', stroke: C.gold, strokeWidth: 2.5 }), P.rect(-92, -62, 40, 12, { rx: 3, fill: C.cream, ...line }), range(6, (i) => P.rect(-89 + i * 6, -62, 3, 7, { fill: C.ink })),
  path('M-20,-74 C10,-80 40,-76 60,-72', { fill: 'none', stroke: '#8a6a78', strokeWidth: 3, strokeLinecap: 'round' }), P.text(8, -54, 'UP & DOWN', { size: 13, font: FONT, fill: C.gold, spacing: 2 }),
];
/** The professor, 200 tall, arms out; his hair knows better than he where down is: `hair` 1 hangs, -1 stands on end. */
const professor = (hair = -1) => {
  const limb = (pts, c, w) => [P.curve(pts, { stroke: C.ink, strokeWidth: w + 6 }), P.curve(pts, { stroke: c, strokeWidth: w })];
  return [
    limb([[-12, -72], [-16, -40], [-20, -8]], '#3a3f66', 17), limb([[12, -72], [16, -40], [20, -8]], '#3a3f66', 17), both((d) => P.ellipse(d * 26, -4, 17, 7, { fill: C.goldDk, ...line })),
    limb([[-22, -120], [-52, -128], [-74, -152]], C.tealLt, 16), limb([[22, -120], [50, -112], [76, -126]], C.tealLt, 16), P.circle(-77, -156, 9, { fill: C.skin, ...line }), P.circle(80, -128, 9, { fill: C.skin, ...line }),
    path('M-26,-132 L26,-132 L36,-62 C20,-52 -20,-52 -36,-62Z', { fill: C.tealLt, ...line }), path('M-10,-132 L10,-132 L4,-84 L-4,-84Z', { fill: C.cream }), P.poly([[-13, -130], [0, -122], [13, -130], [13, -114], [0, -122], [-13, -114]], { fill: C.red, ...line, strokeWidth: 2 }),
    range(9, (i) => { const a = (-160 + i * 17.5) * (Math.PI / 180); const [x, y] = [Math.cos(a) * 22, Math.sin(a) * 20 - 160]; return P.poly([[x - 9, y + 6], [x * 1.5, y - (hair < 0 ? 34 : -6)], [x + 9, y + 6]], { fill: '#efe9dc', ...line, strokeWidth: 2 }); }),
    P.ellipse(0, -158, 25, 28, { fill: C.skin, ...line }), both((d) => [P.circle(d * 10, -160, 9, { fill: '#fffaf0', ...line, strokeWidth: 2.4 }), P.circle(d * 10, -160, 3.2, { fill: C.ink })]),
    path('M-14,-145 C-8,-152 8,-152 14,-145 C8,-140 -8,-140 -14,-145Z', { fill: '#efe9dc', ...line, strokeWidth: 2 }), P.ellipse(0, -151, 5, 4, { fill: '#d99874' }), P.ellipse(0, -138, 5, 4, { fill: C.redDk }),
  ];
};
const books = () => [[C.wallLt, 0, 74], [C.tealLt, -18, 64], [C.gold, -36, 70]].map(([c, y, w], i) => [P.rect(-w / 2 + i * 3, y - 18, w, 17, { rx: 3, fill: c, ...line }), P.rect(-w / 2 + 8 + i * 3, y - 14, 5, 9, { fill: C.cream })]);
const globe = () => [P.rect(-20, -6, 40, 6, { rx: 3, fill: C.goldDk, ...line }), P.rect(-3, -34, 6, 30, { fill: C.gold, ...line, strokeWidth: 2 }), P.circle(0, -66, 34, { fill: C.sky, ...line }), P.blob([[-20, -84], [-2, -90], [4, -74], [-10, -58], [-24, -66]], { fill: '#6d9c4c' }), P.blob([[10, -64], [24, -70], [26, -52], [12, -44]], { fill: '#6d9c4c' }), path('M-10,-104 C52,-100 52,-34 0,-28', { fill: 'none', stroke: C.gold, strokeWidth: 5 })];
const tallClock = () => [P.rect(-24, -8, 48, 8, { rx: 2, fill: C.oakDk, ...line }), P.rect(-17, -92, 34, 86, { rx: 3, fill: C.oak, ...line }), P.rect(-9, -84, 18, 66, { rx: 3, fill: C.ink }), P.line([[0, -84], [4, -40]], { stroke: C.gold, strokeWidth: 2.4 }), P.circle(4, -36, 7, { fill: C.gold }), path('M-24,-94 L-24,-124 C-20,-142 20,-142 24,-124 L24,-94Z', { fill: C.oakLt, ...line }), P.circle(0, -114, 15, { fill: C.cream, ...line }), P.line([[0, -124], [0, -114], [8, -110]], { stroke: C.ink, strokeWidth: 3 })];
const zoom = (x, y, s, up) => range(3, (i) => P.line([[x + (i - 1) * 16 * s, y], [x + (i - 1) * 16 * s, y + (up ? 1 : -1) * (26 + (i === 1 ? 14 : 0)) * s]], { stroke: C.cream, strokeWidth: 4 * s, strokeLinecap: 'round', opacity: 0.6 }));

/** Wallpaper: an ogee with a small flower, as an SVG pattern `s` units wide. */
const damask = (id, s, a = C.wall, b = C.wallLt) => `<pattern id="${id}" width="${s}" height="${s * 1.6}" patternUnits="userSpaceOnUse"><rect width="${s}" height="${s * 1.6}" fill="${a}"/><g transform="scale(${s / 40})" fill="none" stroke="${b}" stroke-width="2.4"><path d="M20,2 C36,16 36,48 20,62 C4,48 4,16 20,2Z"/><path d="M0,-30 C16,-16 16,16 0,30 C-16,16 -16,-16 0,-30Z M40,-30 C56,-16 56,16 40,30 C24,16 24,-16 40,-30Z M0,34 C16,48 16,80 0,94 M40,34 C24,48 24,80 40,94"/><path d="M20,18 C28,26 28,38 20,46 C12,38 12,26 20,18Z M20,32 m-3,0 a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0" fill="${b}" stroke="none"/></g></pattern>`;

// ---- the playfield ---------------------------------------------------------------------------------
const B = { x0: 11, x1: 41, y0: 33, y1: 75 }; // the back wall; from its corners the floor, the ceiling and the sides come towards us
function field({ table, rules }) {
  const k = kit(108);
  const r = rng(11);
  const mix = (a, b, t) => a + (b - a) * t;
  const floor = (u, v) => [mix(mix(0, B.x0, v), mix(52, B.x1, v), u), mix(0, B.y0, v)]; // u across, v away from us
  const ceil = (u, v) => { const [x, y] = floor(u, v); return [x, 108 - y]; };
  const quad = (f, u0, u1, v0, v1, a) => k.poly([f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)], a);
  const N = 13;
  const boards = range(N, (i) => {
    const cuts = [0, 0.18 + r() * 0.3, 0.6 + r() * 0.25, 1];
    return range(3, (j) => [quad(floor, i / N, (i + 1) / N, cuts[j], cuts[j + 1], { fill: [C.oak, '#85502a', '#96602f', '#7d4925'][Math.floor(r() * 4)], stroke: C.oakDk, strokeWidth: 0.14 }),
      k.line([floor((i + 0.3 + r() * 0.4) / N, cuts[j] + 0.03), floor((i + 0.4 + r() * 0.2) / N, cuts[j + 1] - 0.03)], { stroke: C.oakDk, strokeWidth: 0.09, opacity: 0.6 })]);
  });
  const rug = [
    quad(floor, 0.2, 0.8, 0.09, 0.86, { fill: C.tealDk }), quad(floor, 0.215, 0.785, 0.12, 0.835, { fill: C.teal, stroke: C.gold, strokeWidth: 0.28 }), quad(floor, 0.26, 0.74, 0.18, 0.78, { fill: C.wallDk, stroke: C.gold, strokeWidth: 0.18 }),
    range(16, (i) => [[0.12, 0.18], [0.78, 0.835]].map(([a, b]) => { const u = 0.25 + (i + 0.5) * 0.5 / 16; const [x, y] = floor(u, (a + b) / 2); return k.star(x, y, 0.5, { fill: C.gold, opacity: 0.8 }, 4, 0.5); })),
    range(24, (i) => k.line([floor(0.2 + (i + 0.5) * 0.6 / 24, 0.09), floor(0.2 + (i + 0.5) * 0.6 / 24, 0.06)], { stroke: C.cream, strokeWidth: 0.25, opacity: 0.8 })),
  ];
  const coffers = range(6, (i) => range(4, (j) => {
    const [u0, u1, v0, v1] = [i / 6 + 0.012, (i + 1) / 6 - 0.012, j / 4 + 0.02, (j + 1) / 4 - 0.02];
    const [du, dv] = [0.022, 0.04];
    return [quad(ceil, u0, u1, v0, v1, { fill: C.skyLt }), quad(ceil, u0 + 0.008, u1 - 0.008, v0 + 0.015, v1 - 0.015, { fill: C.skyDk }), quad(ceil, u0 + du, u1 - du, v0 + dv, v1 - dv, { fill: C.sky, stroke: C.paper, strokeWidth: 0.1 })];
  }));
  const rose = [k.circle(26, 94, 7.4, { fill: C.skyDk }), k.circle(26, 94, 7, { fill: C.sky, stroke: C.cream, strokeWidth: 0.35 }), range(16, (i) => { const a = (i * Math.PI) / 8; return k.circle(26 + 6 * Math.cos(a), 94 + 6 * Math.sin(a), 0.62, { fill: C.cream, opacity: 0.85 }); }), k.star(26, 94, 5.1, { fill: C.skyLt, stroke: C.cream, strokeWidth: 0.16 }, 16, 0.8)];
  const side = (d) => { // the walls beside us, in stripes that run away from us
    const X = (x) => (d < 0 ? x : 52 - x);
    const at = (s, v) => [X(mix(0, B.x0, v)), mix(mix(0, B.y0, v), mix(108, B.y1, v), s)];
    return [k.poly([at(0, 0), at(0, 1), at(1, 1), at(1, 0)], { fill: C.wallDk }),
      range(8, (i) => k.poly([at(0, i / 8), at(0, (i + 0.5) / 8), at(1, (i + 0.5) / 8), at(1, i / 8)], { fill: '#5c1c34' })),
      [[0.12, 0.135], [0.865, 0.88]].map(([a, b]) => k.poly([at(a, 0), at(a, 1), at(b, 1), at(b, 0)], { fill: C.gold, opacity: 0.8 })),
      k.poly([at(0, 0), at(0, 1), at(0.12, 1), at(0.12, 0)], { fill: C.oakDk }), k.poly([at(1, 0), at(1, 1), at(0.88, 1), at(0.88, 0)], { fill: C.skyDk })];
  };
  const at = (x, y, s, rot, ...body) => put(x, k.Y(y), s, rot, ...body);
  const lineY = (y, h, fill) => k.rect(B.x0, y, B.x1 - B.x0, h, { fill });
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.wallDk }), k.rect(52, 0, 4, 108, { fill: C.oakDk }), side(-1), side(1),
    k.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, { fill: 'url(#gdPaper)' }), k.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, { fill: 'url(#gdShade)' }),
    boards, rug, k.poly([[0, 108], [52, 108], [B.x1, B.y1], [B.x0, B.y1]], { fill: C.paper }), coffers, rose,
    // panels below, a moulding above
    lineY(B.y0, 5.2, C.oak), range(10, (i) => k.rect(B.x0 + 0.4 + i * 2.96, B.y0 + 1, 2.4, 3.4, { fill: C.oakDk, stroke: C.oakLt, strokeWidth: 0.16 })), lineY(B.y0 + 5.2, 0.45, C.gold), lineY(B.y1 - 1.6, 1.6, C.cream), lineY(B.y1 - 2.1, 0.4, C.gold), range(30, (i) => k.rect(B.x0 + 0.2 + i, B.y1 - 1.35, 0.55, 0.8, { fill: C.paper })),
    k.line([[B.x0, B.y0], [B.x1, B.y0]], { stroke: C.ink, strokeWidth: 0.25 }), k.line([[B.x0, B.y1], [B.x1, B.y1]], { stroke: C.ink, strokeWidth: 0.25 }),
    // the furniture, once on the floor and once on the ceiling
    k.ellipse(16.6, 27.2, 4.2, 0.9, { fill: C.ink, opacity: 0.4 }), at(16.6, 27.3, 0.083, 0, chair()), k.ellipse(35.4, 27.2, 3, 0.8, { fill: C.ink, opacity: 0.4 }), at(35.4, 27.3, 0.095, 0, globe()),
    at(15.2, 85.5, 0.082, 180, tallClock()), at(36.8, 85.5, 0.08, 180, lamp()),
    // what falls: down below, up above
    [[19.4, 41.6, apple, 0.04, 20, 0], [32.6, 41.4, cup, 0.04, -18, 0], [16.6, 65.4, books, 0.036, 196, 1], [35.6, 63.6, apple, 0.036, 170, 1]].map(([x, y, what, s, rot, up]) => [put(x, k.Y(y + (up ? -1.4 : 1.4)), 0.04, 0, zoom(0, 0, 1, up)), at(x, y, s, rot, what())]),
    // the switch: a brass plate with both ways on it
    k.rect(21.9, 47.9, 8.2, 13.4, { rx: 1.2, fill: C.goldDk }), k.rect(22.1, 48.2, 7.8, 13, { rx: 1.1, fill: C.gold, stroke: C.cream, strokeWidth: 0.16 }), [[22.9, 49], [29.1, 49], [22.9, 60.4], [29.1, 60.4]].map(([x, y]) => k.circle(x, y, 0.3, { fill: C.goldDk })),
  ];
  const text = (x, y, s, size, o = {}) => k.text(x, y, s, { size, font: FONT, fill: C.cream, stroke: C.ink, strokeWidth: size * 0.16, strokeLinejoin: 'round', paintOrder: 'stroke', spacing: size * 0.08, ...o });
  const front = [
    text(26, 14.2, 'FLOOR', 2.5), text(26, 92.7, 'CEILING', 2.1, { rot: 180 }), text(26, 59.2, 'THE SWITCH', 0.92, { fill: C.ink, stroke: 'none' }),
    at(26, 80.3, 0.045, 0, apple()),
    [16.6, 35.4].map((x, i) => [text(x, 47.2, 'MASS', 0.95), text(x, 59.8, 'TIME', 0.95), text(x, 45.3, 'MOUSE HOLE', 0.75, { fill: '#ffb4d0' }), text([3.5, 48.5][i], 63.2, ['BLUE DOOR', 'ORANGE'][i], 0.72, { fill: ['#9ad0ff', '#ffc07a'][i] })]),
    text(16.35, 51.6, 'SMALL', 0.95, { fill: '#9ad8ff' }), text(35.65, 51.6, 'BIG', 0.95, { fill: '#ffc07a' }), text(16.35, 56, 'GATE', 0.8, { fill: '#9ad8ff' }), text(35.65, 56, 'GATE', 0.8, { fill: '#ffc07a' }),
    text(26, 62.4, 'GREEN DOOR = SKILL SHOT', 0.62, { fill: C.mint }),
  ];
  return playfield({
    table, rules, style: { ink: C.ink, accent: C.gold, accent2: C.mint, text: C.cream, plate: '#2b0f1c', font: FONT },
    defs: [damask('gdPaper', 3.2), k.rad('gdShade', [[0, '#ffdf9a', 0.16], [0.55, '#000', 0], [1, '#000', 0.4]], { r: 0.72 }), P.rad('gdGlow', [[0, '#ffe9a8', 0.75], [1, '#ffd070', 0]])],
    back, front, marks: { ...Object.fromEntries(['shotSwitch', 'shotLaneL', 'shotLaneR', 'shotMass', 'shotTime', 'shotMouse'].map((id) => [id, { hide: true }])), story: { hide: true } },
  });
}

// ---- backglass and pictures ------------------------------------------------------------------------
const shades = () => [damask('gdPaper', 46), P.rad('gdGlow', [[0, '#ffe9a8', 0.8], [1, '#ffd070', 0]]), P.rad('gdDim', [[0, '#ffdf9a', 0.22], [0.5, '#000', 0], [1, '#000', 0.55]], { r: 0.75 }), P.blur('titleGlow', 9)];
function glass() {
  const plank = (y0, y1, f, s) => range(17, (i) => P.poly([[512 + (i - 8.5) * 62, y0], [512 + (i - 7.5) * 62, y0], [512 + (i - 7.5) * 92, y1], [512 + (i - 8.5) * 92, y1]], { fill: f[i % f.length], stroke: s, strokeWidth: 2 }));
  return backglass(shades(), [
    P.rect(0, 0, 1024, 660, { fill: 'url(#gdPaper)' }), plank(62, 0, [C.sky, C.skyLt], C.skyDk), P.rect(0, 58, 1024, 12, { fill: C.cream }), P.rect(0, 70, 1024, 4, { fill: C.goldDk }),
    P.rect(0, 316, 1024, 30, { fill: C.oakDk }), P.rect(0, 312, 1024, 6, { fill: C.gold }), plank(346, 660, [C.oak, C.oakLt, '#96602f'], C.oakDk), P.rect(0, 0, 1024, 660, { fill: 'url(#gdDim)' }),
    // on the ceiling: the professor, his chair and his lamp. On the floor: only the cat, who stays where she is
    put(842, 72, 1.12, 180, professor(1)), put(954, 72, 0.98, 180, chair()), put(690, 72, 0.8, 180, lamp()),
    P.line([[142, 350], [142, 236]], { stroke: C.gold, strokeWidth: 5 }), P.circle(142, 354, 8, { fill: 'none', stroke: C.gold, strokeWidth: 5 }), put(150, 84, 1.05, 184, piano()),
    put(60, 372, 0.95, 0, cat()), put(262, 300, 0.7, 164, cup()), zoom(262, 318, 0.8, true), put(946, 268, 0.8, 150, apple()), zoom(946, 306, 0.9, true), put(330, 116, 0.55, 200, books()), put(620, 126, 0.55, 190, apple()), put(740, 300, 0.62, 195, cup()), zoom(740, 318, 0.7, true),
    title(P, "GRAVITY'S", 500, 206, 92, { fill: C.cream, stroke: C.ink, font: FONT, glow: C.red, spacing: 3 }),
    'DAY OFF'.split('').map((c, i) => (c === ' ' ? '' : title(P, c, 300 + i * 64, 306 - [0, 6, 1, 0, 2, 10, 26][i], 84, { fill: i > 3 ? C.mint : C.gold, stroke: C.ink, font: FONT, tilt: [0, -4, 3, 0, 8, -10, 16][i] }))),
  ]);
}
const scene = (sky, ...body) => picture([P.rad('gdDim', [[0, '#fff', 0.25], [0.6, '#000', 0], [1, '#000', 0.45]], { r: 0.75 }), P.rad('gdGlow', [[0, '#fff6d0', 1], [0.4, '#ffd070', 0.7], [1, '#ff9a30', 0]])], [P.rect(0, 0, 256, 256, { fill: sky }), P.rect(0, 0, 256, 256, { fill: 'url(#gdDim)' }), body]);
const PICTURES = {
  apples: () => scene('#3c6e4a', P.rect(0, 0, 256, 34, { fill: C.oakDk }), P.circle(128, 40, 70, { fill: '#5fa03a' }), P.circle(62, 34, 52, { fill: '#4c8a30' }), P.circle(196, 34, 54, { fill: '#4c8a30' }), put(128, 150, 1.5, 0, apple()), P.line([[92, 236], [92, 206]], { stroke: C.cream, strokeWidth: 8, strokeLinecap: 'round' }), P.line([[128, 246], [128, 212]], { stroke: C.cream, strokeWidth: 8, strokeLinecap: 'round' }), P.line([[164, 236], [164, 206]], { stroke: C.cream, strokeWidth: 8, strokeLinecap: 'round' }), put(48, 116, 0.6, 20, apple()), put(210, 122, 0.6, -20, apple())),
  heavy: () => scene('#241a4a', P.circle(128, 118, 104, { fill: 'url(#gdGlow)' }), P.circle(128, 118, 46, { fill: '#fff4cc' }), P.poly([[0, 196], [84, 200], [108, 232], [148, 232], [172, 200], [256, 196], [256, 256], [0, 256]], { fill: C.oak, ...line }), P.line([[108, 232], [96, 256]], line), P.line([[148, 232], [166, 256]], line), P.text(128, 134, '1 KG?', { size: 34, font: FONT, fill: C.ink })),
  bubble: () => scene('#2a5f8a', P.circle(128, 128, 84, { fill: '#8fe0ff', opacity: 0.28 }), P.circle(128, 128, 84, { fill: 'none', stroke: '#dff8ff', strokeWidth: 7 }), path('M72,102 C80,76 100,62 122,60', { fill: 'none', stroke: '#fff', strokeWidth: 10, strokeLinecap: 'round' }), put(128, 178, 1.05, 0, cat()), [[36, 52, 18], [222, 60, 14], [218, 214, 22], [38, 208, 13]].map(([x, y, q]) => P.circle(x, y, q, { fill: 'none', stroke: '#dff8ff', strokeWidth: 5 }))),
  sideways: () => scene('#7a3a1c', put(128, 128, 1, 28, P.rect(-190, 60, 380, 200, { fill: C.oak, ...line }), put(-30, 60, 0.95, 0, professor(-1)), put(70, 60, 0.9, 0, chair())), P.curve([[30, 40], [128, 14], [222, 44]], { stroke: C.mint, strokeWidth: 9 }), P.poly([[206, 24], [240, 56], [198, 62]], { fill: C.mint })),
  small: () => scene('#5a2038', P.rect(0, 206, 256, 50, { fill: C.oak, ...line }), path('M62,206 L62,128 C62,44 194,44 194,128 L194,206Z', { fill: C.ink, stroke: C.gold, strokeWidth: 8 }), P.poly([[92, 206], [92, 168], [170, 186], [170, 206]], { fill: '#f2bd3a', ...line }), P.circle(112, 192, 6, { fill: '#a87418' }), P.circle(144, 196, 5, { fill: '#a87418' }), both((d) => [P.circle(128 + d * 24, 96, 18, { fill: '#e8a0ac', ...line })]), P.ellipse(128, 126, 32, 30, { fill: '#a9b2c2', ...line }), both((d) => P.circle(128 + d * 11, 120, 5, { fill: C.ink })), P.circle(128, 138, 6, { fill: '#e07a86' }), P.circle(224, 190, 14, { fill: '#dfe6ee', ...line })),
  chaos: () => scene('#12403c', P.circle(128, 128, 120, { fill: 'url(#gdGlow)', opacity: 0.55 }), P.rays(128, 128, 180, 12, { fill: C.mint, opacity: 0.25 }), put(128, 170, 0.95, 18, piano()), put(48, 78, 0.6, 200, cup()), put(204, 62, 0.62, -30, apple()), put(58, 226, 0.62, 150, cat()), put(206, 226, 0.6, 30, books())),
};

export function paint({ table, rules }) {
  const files = { 'art/playfield.svg': field({ table, rules }), 'art/backglass.svg': glass() };
  for (const [id, draw] of Object.entries(PICTURES)) files[`art/chapters/${id}.svg`] = draw();
  return files;
}
