// Art for The Creature in Row G: a lurid poster for a midnight monster movie, printed twice, once in red and once in cyan,
// as everything is that is to be seen through cardboard glasses.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#070306', night: '#0c0508', wine: '#2a0a12', velvet: '#7a0f1c', plush: '#a3142a', red: '#ff3b4a', cyan: '#35e6ff', teal: '#0d6f80', deep: '#06303c',
  cream: '#fff1dc', gold: '#ffd24a', brass: '#d9a441', green: '#3df2d2', pale: '#9ffcf0', silver: '#dfe9ee', yellow: '#ffe14a',
};
const FONT = 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif';
const P = kit();
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const rad = (deg) => (deg * Math.PI) / 180;

/** The Snorgle: a rubber suit with a zipper, one eye on a stalk. It stands on (x, y) and is ten times s high.
 *  down: +1 on a picture, -1 on the playfield. fill: a shadow of it in one colour. */
const snorgle = (k, x, y, s, down, { fill = null } = {}) => {
  const at = (px, py) => [x + px * s, y - down * py * s];
  const c = (col) => fill || col;
  const body = [[-2.6, 0.2], [-3.1, 1.6], [-2.8, 3.4], [-2, 5], [-1.1, 6], [0, 6.3], [1.1, 6], [2, 5], [2.8, 3.4], [3.1, 1.6], [2.6, 0.2], [0, -0.2]].map(([a, b]) => at(a, b));
  const shag = (n, y0, w) => range(n, (i) => { const u = -w + (2 * w * (i + 0.5)) / n; return k.poly([at(u - 0.38, y0), at(u, y0 - 0.75), at(u + 0.38, y0)], { fill: C.teal }); });
  return [
    [-1, 1].map((m) => [
      k.ribbon([at(m * 2.5, 3.6), at(m * 3.9, 4.3), at(m * 4.4, 5.6)], 0.95 * s, 0.6 * s, { fill: c(C.green) }),
      [-0.45, 0, 0.45].map((d) => k.poly([at(m * 4.4 + d - 0.2, 5.5), at(m * 4.4 + d * 1.9, 6.9), at(m * 4.4 + d + 0.2, 5.5)], { fill: c(C.cream) })),
      [-0.55, 0, 0.55].map((d) => k.ellipse(...at(m * 1.5 + d, 0), 0.36 * s, 0.5 * s, { fill: c(C.pale) })),
      k.curve([at(m * 0.9, 5.8), at(m * 1.9, 7), at(m * 2.7, 7.2)], { stroke: c(C.pale), strokeWidth: 0.24 * s }),
      k.circle(...at(m * 2.75, 7.2), 0.32 * s, { fill: c(C.cream) }),
    ]),
    k.ribbon([at(0, 5.8), at(0.55, 7.1), at(0.1, 8.1)], 0.66 * s, 0.5 * s, { fill: c(C.green) }),
    k.blob(body, { fill: c(C.green) }),
    fill ? '' : [
      shag(6, 1.5, 2.4), shag(5, 2.9, 2.1), shag(4, 4.2, 1.5),
      k.line([at(0, 0.5), at(0, 3.9)], { stroke: C.cream, strokeWidth: 0.2 * s }),
      range(7, (i) => k.line([at(-0.32, 0.7 + i * 0.5), at(0.32, 0.7 + i * 0.5)], { stroke: C.cream, strokeWidth: 0.13 * s })),
      k.poly([at(-0.2, 4), at(0.2, 4), at(0.3, 4.5), at(-0.3, 4.5)], { fill: C.gold }),
      k.ellipse(...at(0, 5.05), 1.25 * s, 0.5 * s, { fill: C.ink }),
      [-0.7, 0, 0.7].map((d) => k.poly([at(d - 0.24, 5.5), at(d, 4.85), at(d + 0.24, 5.5)], { fill: C.cream })),
    ],
    k.circle(...at(0.1, 9), 1.3 * s, { fill: c(C.cream) }),
    fill ? '' : [k.circle(...at(0.1, 8.9), 0.62 * s, { fill: C.ink }), k.circle(...at(0.38, 9.28), 0.2 * s, { fill: C.cream })],
  ];
};
/** Printed twice, and once more where both prints lie over each other. d: how far apart. */
const twice = (k, x, y, s, down, d, o = 0.9) => [k.g({ opacity: o }, snorgle(k, x - d, y, s, down, { fill: C.red })), k.g({ opacity: o }, snorgle(k, x + d, y, s, down, { fill: C.cyan })), snorgle(k, x, y, s, down)];
/** Anything at all in two prints: draw(dx, colour) is called for red, for cyan and for the print in register. */
const ana = (draw, d, top = C.cream) => [draw(-d, C.red), draw(d, C.cyan), draw(0, top)];

/** Cardboard glasses, one lens red and one cyan. (x, y): the bridge; w: from temple to temple. */
const glasses = (k, x, y, w, down, { lenses = true } = {}) => {
  const at = (px, py) => [x + px * w, y - down * py * w];
  return [
    k.poly([at(-0.5, 0.13), at(-0.08, 0.13), at(0, 0.07), at(0.08, 0.13), at(0.5, 0.13), at(0.5, -0.1), at(0.1, -0.14), at(0, -0.04), at(-0.1, -0.14), at(-0.5, -0.1)], { fill: C.cream, stroke: C.ink, strokeWidth: 0.012 * w, strokeLinejoin: 'round' }),
    lenses ? [k.poly([at(-0.44, 0.08), at(-0.12, 0.08), at(-0.14, -0.08), at(-0.44, -0.06)], { fill: C.red }), k.poly([at(0.44, 0.08), at(0.12, 0.08), at(0.14, -0.08), at(0.44, -0.06)], { fill: C.cyan })] : '',
  ];
};

/** A torn ticket. */
const ticket = (k, x, y, w, rot, text = 'ADMIT ONE') => k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` },
  k.poly([[x - w / 2, y - w * 0.22], [x + w / 2 - w * 0.06, y - w * 0.22], [x + w / 2, y - w * 0.1], [x + w / 2 - w * 0.07, y], [x + w / 2, y + w * 0.12], [x + w / 2 - w * 0.05, y + w * 0.22], [x - w / 2, y + w * 0.22]], { fill: '#ffd98a', stroke: C.ink, strokeWidth: w * 0.012 }),
  k.text(x - w * 0.04, y, text, { size: w * 0.15, fill: '#7a0f1c', font: FONT }));

/** Three toes and a heel, wet from the bog. */
const print = (k, x, y, s, rot, color) => k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})`, fill: color }, k.ellipse(x, y, 0.55 * s, 0.75 * s), [-0.6, 0, 0.6].map((d) => k.ellipse(x + d * s, y + (1.15 - Math.abs(d) * 0.4) * s, 0.24 * s, 0.42 * s, {}, -d * 30)));

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(11);
  const veil = (id) => T.veils.find((v) => v.id === id);
  const bubs = T.veils.filter((v) => v.kind === 'bumper');
  const seats = T.drops;
  const SCR = { x0: 8.4, x1: 35.4, y0: 64.2, y1: 93 };
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.night }),
    k.rect(0, 0, 56, 108, { fill: 'url(#house)' }),
    // the carpet: a lattice of worn diamonds, and the red runner up the aisle
    k.g({ stroke: '#4a121e', strokeWidth: 0.13, opacity: 0.75 }, range(26, (i) => k.line([[-34 + i * 4.4, 0], [4 + i * 4.4, 64]])), range(26, (i) => k.line([[-34 + i * 4.4, 64], [4 + i * 4.4, 0]]))),
    k.rect(0, 46, 7, 36, { fill: C.velvet, opacity: 0.55 }),
    k.line([[0.5, 46], [0.5, 80]], { stroke: C.brass, strokeWidth: 0.16, opacity: 0.8 }), k.line([[6.4, 49], [6.4, 80]], { stroke: C.brass, strokeWidth: 0.16, opacity: 0.8 }),
    range(7, (i) => k.poly([[3.5, 66 + i * 2.1], [2.6, 65 + i * 2.1], [4.4, 65 + i * 2.1]], { fill: C.brass, opacity: 0.25 + i * 0.07 })),
    // the rows behind row G, seen from above: backs of seats in the dark
    ...[[40.2, 'H'], [34.6, 'J'], [29, 'K'], [23.4, 'L']].map(([y, name], row) => [
      range(6, (i) => { const x = 14.6 + i * 4.56; const dip = 0.035 * (x - 26) ** 2; return k.rect(x - 1.9, y - dip - 1, 3.8, 2.2, { rx: 0.9, fill: C.velvet, stroke: '#3a0a12', strokeWidth: 0.14, opacity: 0.5 - row * 0.05 }); }),
      k.text(14.4, y - 4.6, 'ROW ' + name, { size: 0.9, fill: C.brass, font: FONT, opacity: 0.55, anchor: 'start' }),
    ]),
    // spilled popcorn and torn tickets
    range(34, () => { const x = 9 + rnd() * 34; const y = 14 + rnd() * 26; return k.circle(x, y, 0.2 + rnd() * 0.22, { fill: rnd() < 0.3 ? C.gold : C.cream, opacity: 0.5 + rnd() * 0.4 }); }),
    ticket(k, 14.4, 38.2, 5.6, 24), ticket(k, 38.6, 36.6, 5.2, -18), ticket(k, 36.2, 17.6, 4.6, 12, 'ROW G'), ticket(k, 15.8, 19.2, 4.6, -30),
    // footprints, wet from the bog, down from the screen to row G and under it
    ...[[9.6, 62.8, 200], [11.6, 51.4, 212], [9.2, 46.6, 196], [13.4, 43.8, 236], [16.8, 46.4, 262]].map(([x, y, rot], i) => ana((d, col) => k.g({ opacity: col === C.cream ? 0.85 : 0.8 }, print(k, x + d + (i % 2 ? 0.9 : -0.9), y, 1, rot, col === C.cream ? C.pale : col)), 0.22)),

    // ---- the silver screen, and the picture on it: Swamp Seven by night
    k.rect(SCR.x0 - 0.7, SCR.y0 - 0.7, SCR.x1 - SCR.x0 + 1.4, SCR.y1 - SCR.y0 + 1.4, { rx: 1.2, fill: '#1a0a0e', stroke: C.silver, strokeWidth: 0.35 }),
    `<clipPath id="scr">${k.rect(SCR.x0, SCR.y0, SCR.x1 - SCR.x0, SCR.y1 - SCR.y0, { rx: 0.7 })}</clipPath>`,
    k.g({ clipPath: 'url(#scr)' },
      k.rect(SCR.x0, SCR.y0, 27, 29, { fill: 'url(#film)' }),
      k.circle(29.4, 88.2, 2.9, { fill: '#d8fbff', opacity: 0.85 }), k.circle(30.6, 88.9, 2.7, { fill: '#0a4a5c', opacity: 0.9 }),
      // far trees, hung with moss
      range(9, (i) => { const x = 9.5 + i * 3.4 + rnd() * 1.2; const h = 9 + rnd() * 7; return [k.ribbon([[x, 72], [x + 0.5, 72 + h * 0.6], [x - 0.4 + rnd(), 72 + h]], 1.1, 0.3, { fill: '#073440', opacity: 0.9 }), range(3, (j) => k.curve([[x - 1.5 + j * 1.4, 72 + h * 0.95], [x - 1.2 + j * 1.4, 72 + h * 0.7], [x - 1.6 + j * 1.4, 72 + h * 0.48]], { stroke: '#0a4c58', strokeWidth: 0.3 }))]; }),
      // the water, and what rises out of it
      k.waves(73.4, 60, 0.35, 5.2, { fill: '#0b5566', opacity: 0.85 }, { x0: 8, x1: 36 }),
      k.waves(70.2, 60, 0.3, 4.1, { fill: '#0d6f80', opacity: 0.7 }, { x0: 8, x1: 36, phase: 0.4 }),
      k.waves(67.2, 60, 0.28, 3.3, { fill: '#0f8496', opacity: 0.55 }, { x0: 8, x1: 36, phase: 0.2 }),
      range(13, (i) => { const x = 9 + rnd() * 26; return k.curve([[x, 64.4], [x + rnd() - 0.5, 67 + rnd() * 3], [x + rnd() * 1.6 - 0.8, 70 + rnd() * 4]], { stroke: '#35c8d8', strokeWidth: 0.16, opacity: 0.6 }); }),
      twice(k, 14.2, 65.2, 1.05, -1, 0.3, 0.85),
      // scratches and a hair in the gate
      range(7, () => { const x = 9 + rnd() * 26; return k.line([[x, 64.4], [x + rnd() * 0.3, 93]], { stroke: '#dffcff', strokeWidth: 0.05, opacity: 0.25 }); }),
    ),
    // the projector's beam, from the top right corner
    k.poly([[51.5, 100.5], [35.4, 93], [35.4, 64.2]], { fill: 'url(#beam)', opacity: 0.5 }),
    // every bubble of the bog, in two prints
    bubs.map((b) => [ana((d, col) => k.circle(b.x + d, b.y, b.r + 1.5, { fill: 'none', stroke: col, strokeWidth: col === C.cream ? 0.22 : 0.42, opacity: 0.9 }), 0.3), k.circle(b.x, b.y, b.r + 0.5, { fill: '#062a36', opacity: 0.75 }), k.circle(b.x - 0.9, b.y + 0.9, 0.5, { fill: '#dffcff', opacity: 0.55 })]),
    // the vine that hangs across the aisle
    (() => { const v = veil('vine'); return [k.curve([[v.a[0] - 0.6, v.a[1] + 0.6], [(v.a[0] + v.b[0]) / 2, (v.a[1] + v.b[1]) / 2 - 0.5], [v.b[0] + 0.5, v.b[1] - 0.5]], { stroke: '#0f8496', strokeWidth: 0.9, opacity: 0.7 }), range(5, (i) => k.ellipse(v.a[0] + ((v.b[0] - v.a[0]) * (i + 0.5)) / 5, v.a[1] + ((v.b[1] - v.a[1]) * (i + 0.5)) / 5 - 1.1, 0.4, 0.9, { fill: '#35c8d8', opacity: 0.6 }, 20 - i * 12))]; })(),

    // ---- the house: the stairs to the balcony, the projector's hatch, the staff door and the closet
    range(7, (i) => k.line([[31.7 + i * 0.12, 51.6 + i * 2], [37.1 - i * 0.06, 51.6 + i * 2]], { stroke: C.brass, strokeWidth: 0.22, opacity: 0.35 + i * 0.07 })),
    k.g({ opacity: 0.75 }, range(6, (i) => k.rect(39.3 + (i % 2) * 2.6, 51.6 + i * 1.05, 1.2, 0.7, { fill: C.cream, opacity: 0.5 })), k.line([[39, 51.2], [39.6, 58]], { stroke: C.cream, strokeWidth: 0.12 }), k.line([[43.6, 53.4], [43, 58]], { stroke: C.cream, strokeWidth: 0.12 })),
    k.rect(45.5, 55.2, 6.2, 14, { fill: '#3a0a12', opacity: 0.8 }),
    k.text(53.95, 62, 'STAFF ONLY', { size: 1.05, rot: 90, fill: C.gold, font: FONT, opacity: 0.85 }),
    k.rect(47.9, 72.6, 4, 12.4, { rx: 0.6, fill: '#1a070b', stroke: C.brass, strokeWidth: 0.2, opacity: 0.9 }),
    k.text(53.95, 79, 'BROOM CLOSET', { size: 1.05, rot: 90, fill: C.gold, font: FONT, opacity: 0.85 }),
    // the usher's rope posts: a brass knob at each end of every rope
    ...['ropeL', 'ropeR', 'rope'].map((id) => { const v = veil(id); return [k.line([v.a, v.b], { stroke: C.plush, strokeWidth: 0.5, strokeDasharray: '0.7 0.5', opacity: 0.7 }), k.circle(...v.a, 0.62, { fill: C.brass, stroke: C.ink, strokeWidth: 0.1 }), k.circle(...v.b, 0.62, { fill: C.brass, stroke: C.ink, strokeWidth: 0.1 })]; }),

    // row G itself: its letter on the carpet, in two prints
    ana((d, col) => k.text(8.9 + d, 53.2, 'G', { size: 3.4, fill: col, font: FONT, opacity: col === C.cream ? 1 : 0.85 }), 0.2),
    k.line([[seats[0].a[0] + 0.6, seats[0].a[1] - 1.1], [seats[3].b[0] + 0.6, seats[3].b[1] - 1.1]], { stroke: C.brass, strokeWidth: 0.14, opacity: 0.5 }),
    // exits: where every ball goes in the end
    ...[1.5, 50.5].map((x) => [k.rect(x - 1.35, 33.4, 2.7, 1.5, { rx: 0.3, fill: '#0c2a12', stroke: '#5aff8c', strokeWidth: 0.12 }), k.text(x, 34.15, 'EXIT', { size: 0.95, fill: '#5aff8c', font: FONT })]),
    ana((d, col) => k.text(26 + d, 4.3, 'THE END', { size: 2.6, fill: col, font: FONT, spacing: 0.2, opacity: col === C.cream ? 0.9 : 0.75 }), 0.18),
    // the bulbs of the marquee, round the top
    range(23, (i) => { const a = rad(28 + i * 5.64); return k.circle(28 + 25.1 * Math.cos(a), 80 + 25.1 * Math.sin(a), 0.34, { fill: i % 2 ? C.gold : C.cream, opacity: 0.8 }); }),
  ];
  const front = [
    // the cardboard glasses round the two lens lamps
    glasses(k, 26, 28.4, 13.6, -1, { lenses: false }),
    k.circle(23, 28.4, 1.75, { fill: '#3a0a12', stroke: C.red, strokeWidth: 0.2 }), k.circle(29, 28.4, 1.75, { fill: '#062a36', stroke: C.cyan, strokeWidth: 0.2 }),
    k.text(20.2, 30.95, 'HOUSE', { size: 0.8, fill: C.red, font: FONT, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }), k.text(31.8, 30.95, 'PICTURE', { size: 0.8, fill: C.cyan, font: FONT, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }),
    // what each 3-D target is: an eye and two claws
    ana((d, col) => [k.ellipse(29.6 + d, 75.4, 1.9, 1.05, { fill: 'none', stroke: col, strokeWidth: 0.28 }), k.circle(29.6 + d, 75.4, 0.55, { fill: col })], 0.22),
    ...[[2.4, 48.05], [49.6, 48.05]].map(([x, y]) => k.text(x, y, '3-D', { size: 0.62, fill: C.cream, font: FONT, stroke: C.ink, strokeWidth: 0.25, paintOrder: 'stroke' })),
    k.text(29.3, 66.1, 'THE EYE IN 3-D', { size: 0.72, fill: C.cream, font: FONT, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }),
    k.text(39.6, 91.6, 'POPCORN', { size: 0.9, fill: C.gold, font: FONT, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke', rot: -24 }),
  ];
  const defs = [
    k.rad('house', [[0, '#5a1220', 0.95], [0.55, '#2a0a12', 0.9], [1, C.night, 0]], { cx: 0.47, cy: 0.66, r: 0.62 }),
    k.lin('film', [[0, '#0a4050'], [0.5, '#06303c'], [1, '#031a22']], { y1: 0, y2: 1 }),
    k.lin('beam', [[0, '#eaffff', 0.5], [1, '#eaffff', 0.02]], { x1: 1, y1: 0, x2: 0, y2: 0.6 }),
  ];
  return playfield({
    table: T, rules, defs, back, front,
    style: { ink: C.ink, accent: C.red, accent2: C.cyan, text: C.cream, plate: '#14060a', font: FONT },
    marks: { lensRed: { hide: true }, lensCyan: { hide: true }, shotAisle: { dx: 1 }, shotDoor: { dx: -1.35 }, shotCloset: { size: 0.9 }, shotLump: { size: 0.85 }, shotGhost: { size: 0.9 }, shotBog: { size: 0.95 }, story: { size: 1.15 } },
  });
}

// ---- the backglass: the poster in the lobby -------------------------------------------------------------------------------
function paintBackglass() {
  const rnd = rng(23);
  const defs = [
    P.rad('glow', [[0, '#ff5a48', 0.95], [0.45, '#7a0f1c', 0.8], [1, C.ink, 0]], { cx: 0.5, cy: 0.42, r: 0.7 }),
    P.rad('moon', [[0, '#eaffff'], [0.7, '#8ff0ff'], [1, '#35e6ff']]),
    P.lin('floor', [[0, '#12060a', 0], [1, C.ink, 1]], { y1: 0, y2: 1 }),
    P.blur('titleGlow', 9), P.blur('soft', 14),
  ];
  const heads = range(13, (i) => { const x = 20 + i * 82 + (rnd() - 0.5) * 22; const r = 26 + rnd() * 9; return [x, 318 + rnd() * 10, r]; });
  const word = (str, x, y, size, fill, tilt, d = 6) => ana((dx, col) => (col === C.cream
    ? title(P, str, x + dx, y, size, { fill, stroke: C.ink, font: FONT, spacing: 2, tilt, glow: fill === C.yellow ? '#ff3b4a' : null })
    : P.text(x + dx, y, str, { size, fill: col, font: FONT, spacing: 2, rot: tilt, weight: 900, opacity: 0.9 })), d);
  const body = [
    P.rect(0, 0, 1024, 660, { fill: C.ink }),
    P.rect(0, 0, 1024, 660, { fill: 'url(#glow)' }),
    // rays behind it, alternately red and nearly black
    P.g({ opacity: 0.55 }, P.rays(512, 200, 760, 20, { fill: '#a3142a' }, 4, 0.5)),
    P.circle(512, 150, 150, { fill: 'url(#moon)', opacity: 0.95 }),
    P.circle(512, 150, 190, { fill: '#35e6ff', opacity: 0.25, filter: 'url(#soft)' }),
    // the Snorgle, out of the picture and over the audience
    twice(P, 512, 372, 31, 1, 10, 0.9),
    // the title, printed twice and in register: to the left and to the right of what it is about
    word('THE', 176, 52, 56, C.cream, -4), word('CREATURE', 176, 116, 78, C.yellow, -4, 7),
    word('IN', 848, 52, 56, C.cream, 4), word('ROW G', 848, 120, 96, C.yellow, 4, 7),
    P.text(512, 33, 'MIDNIGHT ONLY AT THE GLORIETTE', { size: 14, fill: C.gold, font: FONT, spacing: 3, stroke: C.ink, strokeWidth: 4, paintOrder: 'stroke' }),
    // popcorn in the air
    range(34, () => { const x = 40 + rnd() * 944; const y = 170 + rnd() * 130; return x > 384 && x < 640 ? '' : P.circle(x, y, 3 + rnd() * 4, { fill: rnd() < 0.35 ? C.gold : C.cream, opacity: 0.9 }); }),
    // what the poster promises
    P.g({ transform: 'rotate(-9 150 236)' }, P.star(150, 236, 84, { fill: C.yellow, stroke: C.ink, strokeWidth: 5 }, 14, 0.78, 0),
      P.text(150, 214, 'IN', { size: 21, fill: C.ink, font: FONT }), P.text(150, 238, 'SHUDDER-', { size: 28, fill: '#c81e30', font: FONT }), P.text(150, 266, 'VISION 3-D!', { size: 24, fill: '#c81e30', font: FONT })),
    P.g({ transform: 'rotate(7 866 232)' }, P.rect(762, 184, 208, 98, { rx: 10, fill: C.ink, stroke: C.cyan, strokeWidth: 4 }),
      P.text(866, 210, 'IT GOT OUT OF', { size: 25, fill: C.cream, font: FONT }), P.text(866, 239, 'THE PICTURE', { size: 30, fill: C.cyan, font: FONT }), P.text(866, 266, 'AND SAT DOWN!', { size: 23, fill: C.cream, font: FONT })),
    // the house: heads in the dark and one hat
    heads.map(([x, y, r], i) => [P.circle(x, y, r, { fill: C.ink }), P.rect(x - r * 1.5, y + r * 0.6, r * 3, 300, { rx: r * 0.8, fill: C.ink }), i === 4 ? P.rect(x - r * 0.9, y - r * 1.5, r * 1.8, r * 0.7, { rx: 6, fill: C.ink }) : '', i % 4 === 1 ? glasses(P, x, y - 4, r * 1.5, 1) : '']),
    P.rect(0, 356, 1024, 304, { fill: C.ink }),
    // marquee bulbs along the top
    range(33, (i) => P.circle(16 + i * 31, 12, 5.5, { fill: i % 2 ? C.gold : C.cream })),
  ];
  return backglass(defs, body);
}

// ---- a picture for every reel ----------------------------------------------------------------------------------------------
function chapters() {
  const frame = (bg, inner) => picture([P.blur('soft', 6), P.rad('spot', [[0, '#fff6c8', 0.95], [1, '#fff6c8', 0]]), P.lin('swamp', [[0, '#0a4a5c'], [1, '#031a22']], { y1: 0, y2: 1 })], [P.rect(0, 0, 256, 256, { fill: bg }), inner, P.rect(3, 3, 250, 250, { fill: 'none', stroke: C.cream, strokeWidth: 5, rx: 14 })]);
  const seatRow = (y, n = 5, color = C.plush) => range(n, (i) => { const x = 128 + (i - (n - 1) / 2) * (232 / n); const w = 200 / n; return [P.rect(x - w / 2, y, w, 82, { rx: 16, fill: color, stroke: C.ink, strokeWidth: 5 }), P.rect(x - w / 2 + 6, y + 58, w - 12, 30, { rx: 8, fill: C.velvet, stroke: C.ink, strokeWidth: 4 })]; });
  return {
    // Wendell the usher, his pillbox hat and his torch
    usher: frame(C.wine, [
      P.poly([[150, 96], [256, 26], [256, 196]], { fill: 'url(#spot)', opacity: 0.95 }),
      P.poly([[150, 96], [256, 26], [256, 196]], { fill: '#fff6c8', opacity: 0.35 }),
      P.rect(48, 150, 96, 120, { rx: 26, fill: C.plush, stroke: C.ink, strokeWidth: 6 }),
      range(4, (i) => P.circle(96, 172 + i * 22, 5, { fill: C.gold })),
      P.circle(96, 104, 40, { fill: '#ffd9b0', stroke: C.ink, strokeWidth: 6 }),
      P.rect(62, 46, 68, 34, { rx: 8, fill: C.plush, stroke: C.ink, strokeWidth: 6 }), P.rect(62, 66, 68, 10, { fill: C.gold }),
      P.circle(82, 104, 6, { fill: C.ink }), P.circle(110, 104, 6, { fill: C.ink }), P.ellipse(96, 124, 9, 6, { fill: C.ink }),
      P.poly([[84, 146], [96, 152], [108, 146], [108, 160], [96, 154], [84, 160]], { fill: C.ink }),
      P.rect(120, 86, 40, 20, { rx: 6, fill: C.silver, stroke: C.ink, strokeWidth: 5 }), P.rect(104, 150, 22, 20, { rx: 8, fill: '#ffd9b0', stroke: C.ink, strokeWidth: 5, transform: 'rotate(-58 115 160)' }),
      P.text(190, 232, 'ROW G', { size: 34, fill: C.cream, font: FONT, stroke: C.ink, strokeWidth: 6, paintOrder: 'stroke' }),
    ]),
    // reel two: the bog bubbles, in cyan
    bog: frame('#031a22', [
      P.rect(0, 0, 256, 256, { fill: 'url(#swamp)' }),
      P.circle(196, 58, 30, { fill: '#d8fbff' }), P.circle(208, 50, 28, { fill: '#0a4a5c' }),
      range(5, (i) => P.ribbon([[18 + i * 14, 256], [22 + i * 14, 150 - i * 9], [12 + i * 16, 96 - i * 6]], 9, 2, { fill: '#073440' })),
      P.waves(176, 256, 5, 64, { fill: '#0d6f80' }, { x0: 0, x1: 256 }),
      [[70, 150, 34], [150, 124, 26], [196, 170, 22], [112, 198, 18]].map(([x, y, r]) => [ana((d, col) => P.circle(x + d, y, r, { fill: 'none', stroke: col, strokeWidth: col === C.cream ? 4 : 7 }), 5), P.circle(x - r * 0.35, y - r * 0.35, r * 0.2, { fill: C.cream })]),
      P.ribbon([[128, 200], [136, 176], [128, 152]], 10, 8, { fill: C.green }), P.circle(128, 142, 18, { fill: C.cream, stroke: C.ink, strokeWidth: 5 }), P.circle(128, 142, 8, { fill: C.ink }),
    ]),
    // something under the seats
    lump: frame(C.wine, [
      seatRow(40),
      P.rect(0, 170, 256, 86, { fill: '#4a121e' }),
      P.blob([[20, 214], [70, 196], [128, 150], [186, 196], [236, 214], [128, 226]], { fill: C.velvet, stroke: C.ink, strokeWidth: 6 }),
      [-1, 0, 1].map((i) => P.curve([[128 + i * 34, 168 + Math.abs(i) * 14], [128 + i * 52, 196 + Math.abs(i) * 6]], { stroke: C.ink, strokeWidth: 4 })),
      P.ribbon([[128, 160], [140, 128], [128, 104]], 14, 11, { fill: C.green, stroke: C.ink, strokeWidth: 4 }),
      P.circle(128, 88, 26, { fill: C.cream, stroke: C.ink, strokeWidth: 6 }), P.circle(134, 92, 11, { fill: C.ink }), P.circle(139, 86, 4, { fill: C.cream }),
    ]),
    // the film has jumped the gate: half of everything is where it should not be
    slip: frame(C.ink, [
      P.g({ transform: 'rotate(-12 128 128)' },
        P.rect(-30, 60, 320, 136, { fill: '#1a0a0e', stroke: C.cream, strokeWidth: 4 }),
        range(11, (i) => [P.rect(-18 + i * 28, 68, 14, 12, { rx: 3, fill: C.cream }), P.rect(-18 + i * 28, 176, 14, 12, { rx: 3, fill: C.cream })]),
        P.rect(18, 88, 100, 80, { fill: C.red }), P.rect(138, 88, 100, 80, { fill: C.cyan }),
        snorgle(P, 68, 160, 6.4, 1, { fill: C.ink }), snorgle(P, 188, 160, 6.4, 1, { fill: C.ink })),
      P.poly([[112, 0], [140, 70], [118, 128], [146, 190], [122, 256], [136, 256], [160, 190], [132, 128], [154, 70], [126, 0]], { fill: C.ink, stroke: C.cream, strokeWidth: 3 }),
    ]),
    // up the stairs with it, and back onto the screen
    chase: frame('#12060a', [
      P.rect(118, 18, 124, 104, { rx: 6, fill: 'url(#swamp)', stroke: C.silver, strokeWidth: 6 }),
      range(6, (i) => P.rect(8 + i * 22, 222 - i * 26, 120, 26, { fill: i % 2 ? C.plush : C.velvet, stroke: C.ink, strokeWidth: 4 })),
      twice(P, 178, 122, 9.6, 1, 4, 0.9),
      [[40, 206, 30], [66, 180, 30], [92, 152, 30]].map(([x, y, rot]) => P.g({ transform: `rotate(${rot} ${x} ${y})`, fill: C.pale }, P.ellipse(x, y, 7, 10), [-8, 0, 8].map((d) => P.ellipse(x + d, y - 15 + Math.abs(d) * 0.5, 3, 5.5)))),
    ]),
    theend: frame(C.ink, [
      P.rect(22, 30, 212, 150, { rx: 8, fill: C.silver, stroke: C.velvet, strokeWidth: 8 }),
      ana((d, col) => P.text(128 + d, 78, 'THE END', { size: 50, fill: col === C.cream ? C.ink : col, font: FONT }), 4),
      ana((d, col) => P.text(190 + d, 132, '?', { size: 76, fill: col === C.cream ? C.ink : col, font: FONT }), 4),
      [0, 1, 2].map((i) => P.poly([[44 + i * 26, 96], [58 + i * 26, 104], [50 + i * 26, 176], [36 + i * 26, 168]], { fill: C.ink })),
      P.ribbon([[60, 256], [78, 214], [84, 176]], 34, 22, { fill: C.green, stroke: C.ink, strokeWidth: 5 }),
      [-16, 0, 16].map((d) => P.poly([[78 + d, 180], [84 + d * 1.7, 140], [92 + d, 178]], { fill: C.cream, stroke: C.ink, strokeWidth: 4 })),
      seatRow(206, 6, C.velvet),
    ]),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
