// Art for Too Close to Call: a television studio on election night. Everything on the left is blue and everything on the right is
// red, and they meet under the needle. A map of the country in tiles, bunting, ticker tape and paper; no faces, no campaign's signs.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';
import { STATES, LEFT, RIGHT } from '../machines/too-close-to-call.mjs';

const C = { ink: '#050a18', night: '#0a1330', navy: '#12234d', blue: '#2f7bff', deepBlue: '#123a8c', red: '#ff3b45', deepRed: '#8c1722', cream: '#fff6e4', paper: '#f4efe2', gold: '#ffd34a', steel: '#8fa3c8', wood: '#5a4028' };
const FONT = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const P = kit();
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const rad = (deg) => (deg * Math.PI) / 180;
const polar = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];

/** The outline of a state, s from its middle to its edge. down: +1 on a picture, -1 on the playfield. */
const state = (k, id, x, y, s, down, a) => k.poly(STATES[id].map(([u, v]) => [x + u * s, y - down * v * s]), { strokeLinejoin: 'round', ...a });

/** Half a rosette of cloth, hung from (x, y): rings of red, white and blue in folds. */
const swag = (k, x, y, r, down) => {
  const half = (q, fill) => k.poly([...range(19, (i) => { const a = rad(180 + i * 10); return [x + q * Math.cos(a), y - down * q * Math.sin(a)]; })], { fill });
  return [half(r, C.red), half(r * 0.72, C.cream), half(r * 0.46, C.blue), range(7, (i) => k.line([[x, y], [x + r * Math.cos(rad(202 + i * 22.6)), y - down * r * Math.sin(rad(202 + i * 22.6))]], { stroke: C.ink, strokeWidth: r * 0.02, opacity: 0.35 })), k.star(x, y + down * r * 0.2, r * 0.13, { fill: C.gold })];
};

// the country in tiles, a square for each state: [column, row]
const TILES = { AK: [0, 0], ME: [10, 0], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], WI: [5, 1], MI: [6, 2], NY: [8, 2], RI: [9, 3], MA: [9, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [10, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };
const NAMES = { OHIO: 'OH', 'NORTH CAROLINA': 'NC', GEORGIA: 'GA', MAINE: 'ME', MICHIGAN: 'MI', IOWA: 'IA', KANSAS: 'KS', MINNESOTA: 'MN', 'SOUTH CAROLINA': 'SC', 'NEW HAMPSHIRE': 'NH', ILLINOIS: 'IL', VIRGINIA: 'VA', 'NEW JERSEY': 'NJ', COLORADO: 'CO', 'NEW MEXICO': 'NM', OREGON: 'OR', MASSACHUSETTS: 'MA', DELAWARE: 'DE', 'RHODE ISLAND': 'RI', FLORIDA: 'FL', MONTANA: 'MT', NEBRASKA: 'NE', KENTUCKY: 'KY', ALABAMA: 'AL', 'WEST VIRGINIA': 'WV', ARKANSAS: 'AR', OKLAHOMA: 'OK', TENNESSEE: 'TN', 'SOUTH DAKOTA': 'SD', IDAHO: 'ID', WYOMING: 'WY' };
/** The Senate races of 2026: blue or red for who won it; two in Florida and Ohio were special elections. */
const SENATE = (() => {
  const won = new Map([['TX', C.blue], ['AK', C.blue], ['MS', C.blue], ['LA', C.red]]);
  for (const [list, color] of [[LEFT, C.blue], [RIGHT, C.red]]) for (const [race] of list) if (race.endsWith(' SENATE')) won.set(NAMES[race.replace(' SENATE', '')], color);
  return won;
})();
/** The map, its top left corner at (x, y), tiles s wide. */
const map = (k, x, y, s, down, { names = true, opacity = 1 } = {}) => k.g({ opacity }, Object.entries(TILES).map(([id, [cx, cy]]) => {
  const fill = SENATE.get(id);
  const [px, py] = [x + cx * s, y + down * cy * s];
  return [k.rect(px, down > 0 ? py : py - s, s * 0.9, s * 0.9, { rx: s * 0.12, fill: fill || '#24345e', stroke: fill ? C.cream : '#3a4d80', strokeWidth: s * 0.03 }),
    names ? k.text(px + s * 0.45, down > 0 ? py + s * 0.48 : py - s * 0.58, id, { size: s * 0.44, fill: fill ? C.cream : '#7f93c4', font: FONT }) : ''];
}));

/** A sheet with ovals, one filled in. */
const ballot = (k, x, y, w, rot, down) => k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` }, k.rect(x - w / 2, y - w * 0.66, w, w * 1.32, { rx: w * 0.03, fill: C.paper, stroke: C.ink, strokeWidth: w * 0.02 }), k.rect(x - w * 0.42, y - down * w * 0.56 - w * 0.05, w * 0.84, w * 0.1, { fill: C.navy }),
  range(4, (i) => { const yy = y - down * (w * 0.3 - i * w * 0.24); return [k.ellipse(x - w * 0.3, yy, w * 0.09, w * 0.055, { fill: i === 1 ? C.navy : 'none', stroke: C.navy, strokeWidth: w * 0.025 }), k.rect(x - w * 0.12, yy - w * 0.03, w * (0.5 - 0.08 * (i % 2)), w * 0.06, { fill: C.steel })]; }));

/** A building with a dome, w wide, on (x, y). */
const capitol = (k, x, y, w, down, a = {}) => {
  const at = (u, v) => [x + u * w, y - down * v * w];
  const box = (u0, v0, u1, v1, o) => k.poly([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], o);
  const dark = { fill: a.dark || '#b9b3a2' };
  const light = { fill: a.light || C.paper };
  return [box(-0.56, 0, 0.56, 0.03, dark), box(-0.53, 0.03, 0.53, 0.06, light), box(-0.5, 0.06, 0.5, 0.2, light), box(-0.52, 0.2, 0.52, 0.22, dark),
    range(20, (i) => (Math.abs(i - 9.5) < 3 ? '' : box(-0.48 + i * 0.0495, 0.07, -0.462 + i * 0.0495, 0.19, dark))),
    box(-0.16, 0.05, 0.16, 0.22, light), range(6, (i) => box(-0.14 + i * 0.052, 0.06, -0.12 + i * 0.052, 0.21, dark)), k.poly([at(-0.18, 0.22), at(0.18, 0.22), at(0, 0.28)], light), k.line([at(-0.18, 0.22), at(0.18, 0.22), at(0, 0.28), at(-0.18, 0.22)], { stroke: dark.fill, strokeWidth: w * 0.006 }),
    box(-0.125, 0.25, 0.125, 0.33, light), range(8, (i) => box(-0.115 + i * 0.031, 0.26, -0.103 + i * 0.031, 0.32, dark)), box(-0.14, 0.33, 0.14, 0.345, dark),
    k.poly(range(19, (i) => { const t = rad(i * 10); return at(0.12 * Math.cos(t), 0.345 + 0.145 * Math.sin(t)); }), light), [-0.06, 0, 0.06].map((u) => k.line([at(u, 0.35), at(u * 0.4, 0.485)], { stroke: dark.fill, strokeWidth: w * 0.007 })),
    box(-0.022, 0.485, 0.022, 0.525, { fill: C.gold }), k.poly([at(-0.018, 0.525), at(0.018, 0.525), at(0, 0.57)], light)];
};

// ---- the playfield -----------------------------------------------------------------------------------------------------------
function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(2026);
  const n = T.needles[0];
  const [b] = T.ballots;
  const tx = T.seesaws[0];
  const wash = (i) => (i % 2 ? 0.34 : 0.2);
  const strip = (x, y, w, rot, words, fill) => k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` }, k.rect(x - w / 2, y - 0.75, w, 1.5, { fill, opacity: 0.92 }), k.text(x, y, words, { size: 0.95, fill: C.ink, font: FONT, spacing: 0.1 }));
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.night }),
    // two halves that fan out from the needle's pin
    range(12, (i) => [k.wedge(n.x, n.y, 90, 90 + i * 15, 97.5 + i * 15, { fill: C.blue, opacity: wash(i) }), k.wedge(n.x, n.y, 90, 97.5 + i * 15, 105 + i * 15, { fill: C.deepBlue, opacity: 0.5 }), k.wedge(n.x, n.y, 90, 82.5 - i * 15, 90 - i * 15, { fill: C.red, opacity: wash(i) }), k.wedge(n.x, n.y, 90, 75 - i * 15, 82.5 - i * 15, { fill: C.deepRed, opacity: 0.5 })]),
    k.rect(0, 0, 56, 108, { fill: 'url(#shade)' }),
    k.stars(rnd, 120, [1, 66, 51, 104], { color: C.cream, max: 0.3 }),
    // the studio floor: rings of light round the pin
    [15, 19.5, 24].map((r) => k.circle(n.x, n.y, r, { fill: 'none', stroke: C.cream, strokeWidth: 0.14, opacity: 0.22 })),

    // ---- the dial
    k.wedge(n.x, n.y, 12, 47, 133, { fill: C.ink, opacity: 0.82 }),
    k.wedge(n.x, n.y, 12, 90, 133, { fill: C.blue, opacity: 0.2 }), k.wedge(n.x, n.y, 12, 47, 90, { fill: C.red, opacity: 0.2 }),
    k.line(range(25, (i) => polar(n.x, n.y, 12, 47 + (i * 86) / 24)), { stroke: C.gold, strokeWidth: 0.3 }),
    k.line([polar(n.x, n.y, 12, 47), [n.x, n.y], polar(n.x, n.y, 12, 133)], { stroke: C.gold, strokeWidth: 0.22 }),
    range(21, (i) => { const a = 118 - (i * 56) / 20; return k.line([polar(n.x, n.y, i % 5 ? 7.4 : 6.8, a), polar(n.x, n.y, 8.1, a)], { stroke: C.cream, strokeWidth: i % 5 ? 0.1 : 0.2, opacity: 0.8 }); }),
    k.arcText('lean', n.x, n.y, 5.2, 'LEAN', { size: 0.95, mid: 114, font: FONT, fill: '#9cc0ff', spacing: 0.08 }), k.arcText('lean2', n.x, n.y, 5.2, 'LEAN', { size: 0.95, mid: 66, font: FONT, fill: '#ffb0b4', spacing: 0.08 }),

    // ---- the polling place: a scrubbed floor with a rope of tape round it, and booths along the wall
    k.rect(b.x - b.w / 2 - 0.4, b.y - b.h / 2 - 0.8, b.w + 0.8, b.h + 1.6, { rx: 1.2, fill: '#0b1838', opacity: 0.72, stroke: C.cream, strokeWidth: 0.16, strokeDasharray: '1.1 0.7' }),
    range(3, (i) => k.line([[16.4 + i * 1.2, 51.6 - i * 0.2], [17.2 + i * 1.2, 52.5 - i * 0.2], [16.4 + i * 1.2, 53.4 - i * 0.2]].map(([x, y]) => [x - 1.5, y]), { stroke: C.gold, strokeWidth: 0.28, opacity: 0.35 + i * 0.25 })),
    k.circle(b.box[0], b.box[1], b.r + 1.5, { fill: C.ink, opacity: 0.8 }), k.circle(b.box[0], b.box[1], b.r + 1.1, { fill: 'none', stroke: C.cream, strokeWidth: 0.3 }), k.rays(b.box[0], b.box[1], b.r + 2.4, 16, { fill: C.cream, opacity: 0.22 }, 0, 0.4),

    // ---- round Texas: a band that says what it does
    k.circle(tx.x, tx.y, tx.r + 1.7, { fill: C.ink, opacity: 0.75 }),
    k.g({ opacity: 0.85 }, range(18, (i) => k.wedge(tx.x, tx.y, tx.r + 1.5, 94 + i * 10, 100 + i * 10, { fill: C.blue })), range(18, (i) => k.wedge(tx.x, tx.y, tx.r + 1.5, 80 - i * 10, 86 - i * 10, { fill: C.red }))),
    k.circle(tx.x, tx.y, tx.r + 0.9, { fill: C.ink }),

    // ---- the news desk and its lane, the turnstile, the bridge
    k.poly([[38.1, 50.6], [45, 54.6], [43.4, 60], [39.1, 58.6]], { fill: C.navy, opacity: 0.85 }), range(4, (i) => k.poly([[40.2, 51.6 + i * 1.7], [41.6, 52.7 + i * 1.7], [43, 51.6 + i * 1.7], [43, 52.2 + i * 1.7], [41.6, 53.3 + i * 1.7], [40.2, 52.2 + i * 1.7]], { fill: C.gold, opacity: 0.3 + i * 0.18 })),
    k.rect(45.7, 55.4, 5.9, 24, { fill: C.ink, opacity: 0.5 }), range(9, (i) => k.poly([[46.4, 66 + i * 1.5], [48.6, 67.1 + i * 1.5], [50.8, 66 + i * 1.5], [50.8, 66.5 + i * 1.5], [48.6, 67.6 + i * 1.5], [46.4, 66.5 + i * 1.5]], { fill: '#c9a0ff', opacity: 0.15 + i * 0.06 })),
    k.rect(0.4, 44.6, 2.3, 14.6, { fill: '#5a3a08', opacity: 0.8 }),
    k.poly([[0.4, 80], [7.2, 72.4], [5.8, 63.6], [0.4, 63.6]], { fill: C.ink, opacity: 0.55 }),

    // ---- the lower third: the map on the studio floor, the bunting, the paper that has already come down
    map(k, 13.8, 38.2 - 0.6, 2.24, -1, { names: false, opacity: 0.34 }),
    range(70, () => { const x = 4 + rnd() * 44; const y = 12 + rnd() * 26; return k.g({ transform: `rotate(${r(rnd)} ${x} ${k.Y(y)})` }, k.rect(x, y, 0.62, 0.26, { fill: [C.red, C.cream, C.blue, C.gold][Math.floor(rnd() * 4)], opacity: 0.75 })); }),
    ballot(k, 13.6, 36.4, 2.5, 24, -1), ballot(k, 38.7, 35.6, 2.4, -20, -1), ballot(k, 36.6, 16.8, 2, 32, -1), ballot(k, 15.7, 17.4, 2, -40, -1),
    strip(17.6, 28.4, 8.4, 62, 'POLLS CLOSED', C.gold), strip(34.6, 28.4, 8.4, -62, 'COUNTING', C.gold),
    k.text(26, 9.8, 'EVERY VOTE COUNTS', { size: 0.95, fill: C.cream, font: FONT, opacity: 0.9 }),

    // ---- the top: the capitol between the bumpers, bunting along the arc
    k.g({ opacity: 0.5 }, capitol(k, 25.5, 85.6, 17, -1)),
    range(9, (i) => { const a = 34 + i * 14; const [x, y] = polar(28, 80, 26.2, a); return k.g({ transform: `rotate(${90 - a} ${x} ${k.Y(y)})` }, swag(k, x, y, 2.9, -1)); }),
  ];
  const front = [
    k.text(26, 15.95, '3X', { size: 0.85, fill: C.cream, font: FONT }), k.text(26, 31.6, 'ELECTION', { size: 1.12, fill: C.cream, font: FONT }), k.text(26, 30.2, 'NIGHT', { size: 1.12, fill: C.cream, font: FONT }), k.text(26, 28.8, 'NOV 3 2026', { size: 0.8, fill: C.gold, font: FONT }),
    k.text(20.2, 64.5, 'BALLOT BOX', { size: 0.95, fill: C.cream, font: FONT, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }),
    k.arcText('tilt1', tx.x, tx.y, tx.r + 2.2, 'TIPS BLUE', { size: 1, mid: 214, under: true, font: FONT, fill: '#a9c8ff', spacing: 0.12, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }),
    k.arcText('tilt2', tx.x, tx.y, tx.r + 2.2, 'TIPS RED', { size: 1, mid: 326, under: true, font: FONT, fill: '#ffb6ba', spacing: 0.12, stroke: C.ink, strokeWidth: 0.3, paintOrder: 'stroke' }),
    ...[1.5, 50.5].map((x) => [k.rect(x - 1.35, 33.4, 2.7, 1.5, { rx: 0.3, fill: C.ink, stroke: x < 9 ? C.blue : C.red, strokeWidth: 0.14 }), k.text(x, 34.15, 'RECOUNT', { size: 0.62, fill: C.cream, font: FONT })]),
  ];
  const defs = [k.rad('shade', [[0, C.night, 0], [0.6, C.night, 0.35], [1, C.ink, 0.85]], { cx: 0.47, cy: 0.42, r: 0.68 })];
  return playfield({
    table: T, rules, defs, back, front,
    style: { ink: C.ink, accent: C.gold, accent2: '#8fb4ff', text: C.cream, plate: C.ink, font: FONT },
    marks: { mult3: { hide: true }, shotTexas: { hide: true }, shotRight: { hide: true }, shotLeft: { hide: true }, shotBox: { hide: true }, shotTurnstile: { dx: -2.3, size: 0.95 }, shotDesk: { size: 0.86 }, shotBridge: { size: 0.95 }, shotPolls: { size: 0.95 }, shotExit: { size: 0.95 }, story: { hide: true } },
  });
}
const r = (rnd) => Math.round(rnd() * 180);

// ---- the backglass ------------------------------------------------------------------------------------------------------------
function paintBackglass() {
  const rnd = rng(1103);
  const defs = [P.rad('mid', [[0, '#ffffff', 0.34], [0.5, '#ffffff', 0.05], [1, '#ffffff', 0]], { cx: 0.5, cy: 0.42, r: 0.5 }), P.lin('fall', [[0, C.ink, 0], [1, C.ink, 1]]), P.blur('titleGlow', 10)];
  const call = (x, y, w, color, who, what) => [P.rect(x, y, w, 42, { rx: 5, fill: C.ink, opacity: 0.86 }), P.rect(x, y, 9, 42, { fill: color }), P.text(x + 19, y + 15, who, { size: 19, anchor: 'start', fill: C.cream, font: FONT }), P.text(x + 19, y + 32, what, { size: 12.5, anchor: 'start', fill: color === C.blue ? '#9cc0ff' : '#ffb0b4', font: FONT, weight: 700 }), P.poly([[x + w - 27, y + 21], [x + w - 20, y + 28], [x + w - 9, y + 13], [x + w - 12, y + 10], [x + w - 20, y + 21], [x + w - 24, y + 17]], { fill: C.gold })];
  const body = [
    P.rect(0, 0, 1024, 660, { fill: C.night }),
    P.poly([[0, 0], [540, 0], [484, 660], [0, 660]], { fill: C.deepBlue }), P.poly([[540, 0], [1024, 0], [1024, 660], [484, 660]], { fill: C.deepRed }),
    P.g({ opacity: 0.35 }, P.rays(512, 330, 800, 30, { fill: C.ink }, 3, 0.5)),
    P.rect(0, 0, 1024, 660, { fill: 'url(#mid)' }),
    range(12, (i) => swag(P, 40 + i * 86, 0, 40, 1)),
    // the map in tiles: who won the Senate races
    P.rect(338, 126, 348, 226, { rx: 12, fill: C.ink, opacity: 0.72, stroke: C.gold, strokeWidth: 3 }),
    map(P, 366, 134, 26.8, 1),
    title(P, 'TOO CLOSE TO CALL', 512, 82, 82, { fill: C.gold, stroke: C.ink, font: FONT, glow: '#ffffff', spacing: 3 }),
    // five races, five names, as a results board would show them
    call(36, 134, 262, C.blue, 'JAMES TALARICO', 'TEXAS  SENATE  D'), call(36, 184, 262, C.blue, 'MARY PELTOLA', 'ALASKA  SENATE  D'), call(36, 234, 262, C.blue, 'SCOTT COLOM', 'MISSISSIPPI  SENATE  D'), call(36, 284, 262, C.blue, 'SHERROD BROWN', 'OHIO  SENATE  D'),
    call(726, 134, 262, C.red, 'BYRON DONALDS', 'FLORIDA  GOVERNOR  R'), call(726, 184, 262, C.red, 'JULIA LETLOW', 'LOUISIANA  SENATE  R'), call(726, 234, 262, C.red, 'KELLY AYOTTE', 'NEW HAMPSHIRE  GOVERNOR  R'), call(726, 284, 262, C.red, 'PHIL SCOTT', 'VERMONT  GOVERNOR  R'),
    P.rect(0, 340, 300, 26, { fill: C.gold }), P.text(150, 354, 'LIVE  ELECTION NIGHT 2026', { size: 16, fill: C.ink, font: FONT }), P.rect(724, 340, 300, 26, { fill: C.gold }), P.text(874, 354, 'POLLS CLOSED  STILL COUNTING', { size: 16, fill: C.ink, font: FONT }),
    range(60, () => { const x = rnd() * 1024; const y = 96 + rnd() * 270; return x > 300 && x < 724 ? '' : P.g({ transform: `rotate(${r(rnd)} ${x} ${y})` }, P.rect(x, y, 9, 4, { fill: [C.red, C.cream, C.blue, C.gold][Math.floor(rnd() * 4)], opacity: 0.6 })); }),
    P.rect(0, 390, 1024, 270, { fill: C.ink, opacity: 0.8 }),
  ];
  return backglass(defs, body);
}

// ---- a picture for every race -----------------------------------------------------------------------------------------------------
function chapters() {
  const frame = (color, inner) => picture([P.blur('soft', 7)], [P.rect(0, 0, 256, 256, { fill: C.night }), P.g({ opacity: 0.5 }, P.rays(128, 128, 200, 16, { fill: color }, 0, 0.5)), inner, P.rect(4, 4, 248, 248, { fill: 'none', stroke: C.cream, strokeWidth: 6, rx: 14 })]);
  const glow = (id, x, y, s, fill) => [state(P, id, x, y, s, 1, { fill, stroke: fill, strokeWidth: 16, opacity: 0.45, filter: 'url(#soft)' }), state(P, id, x, y, s, 1, { fill, stroke: C.cream, strokeWidth: 5 })];
  const foot = (words, size = 26) => [P.rect(8, 206, 240, 40, { fill: C.ink, opacity: 0.88 }), P.text(128, 228, words, { size, fill: C.gold, font: FONT })];
  return {
    // the plate on its ridge
    texas: frame(C.deepBlue, [P.g({ transform: 'rotate(-9 128 118)' }, glow('TX', 128, 108, 82, C.blue), P.star(134, 112, 24, { fill: C.cream })), P.poly([[128, 184], [104, 206], [152, 206]], { fill: C.gold, stroke: C.ink, strokeWidth: 4 }), foot('TEXAS TIPS')]),
    // a needle that is only just over the middle
    florida: frame(C.deepRed, [glow('FL', 116, 112, 84, C.red), P.g({}, P.wedge(150, 176, 74, 40, 140, { fill: C.ink, stroke: C.gold, strokeWidth: 4 }), range(9, (i) => P.line([[150 + 60 * Math.cos(rad(50 + i * 10)), 176 - 60 * Math.sin(rad(50 + i * 10))], [150 + 69 * Math.cos(rad(50 + i * 10)), 176 - 69 * Math.sin(rad(50 + i * 10))]], { stroke: i < 4 ? C.red : i > 4 ? C.blue : C.cream, strokeWidth: 5 })), P.line([[150, 176], [168, 112]], { stroke: C.gold, strokeWidth: 8, strokeLinecap: 'round' }), P.circle(150, 176, 10, { fill: C.cream, stroke: C.ink, strokeWidth: 4 })), foot('1.3 POINTS')]),
    // two weeks of paper
    alaska: frame(C.deepBlue, [P.g({ opacity: 0.8 }, P.ribbon([[0, 40], [70, 22], [150, 46], [256, 20]], 26, 14, { fill: '#5fe0a0', opacity: 0.6 }), P.ribbon([[0, 70], [90, 52], [180, 70], [256, 48]], 14, 8, { fill: '#9cc0ff', opacity: 0.6 })), glow('AK', 128, 112, 98, C.blue), [[60, 176, -14], [92, 184, 8], [164, 184, -6], [198, 174, 16], [128, 178, 2]].map(([x, y, t]) => ballot(P, x, y, 32, t, 1)), foot('STILL COUNTING', 24)]),
    // a long bridge over the water
    louisiana: frame(C.deepRed, [glow('LA', 128, 84, 72, C.red), P.waves(178, 256, 4, 40, { fill: C.deepBlue }, { x0: 8, x1: 248 }), P.curve([[6, 176], [70, 160], [128, 150], [190, 160], [250, 176]], { stroke: C.cream, strokeWidth: 9 }), range(9, (i) => P.line([[22 + i * 26.5, 164 - 10 * Math.sin((i / 8) * Math.PI)], [22 + i * 26.5, 200]], { stroke: C.steel, strokeWidth: 5 })), foot('OVER THE BRIDGE', 24)]),
    // one ballot, and the box
    mississippi: frame(C.deepBlue, [glow('MS', 74, 104, 82, C.blue), P.rect(134, 128, 88, 74, { rx: 6, fill: C.navy, stroke: C.cream, strokeWidth: 5 }), P.rect(126, 114, 104, 20, { rx: 5, fill: C.deepBlue, stroke: C.cream, strokeWidth: 5 }), P.rect(152, 118, 52, 7, { fill: C.ink }), ballot(P, 178, 78, 46, 9, 1), P.star(178, 168, 20, { fill: C.gold }), foot('EVERY VOTE COUNTS', 22)]),
    lastcall: frame(C.navy, [P.circle(128, 110, 86, { fill: C.gold, opacity: 0.25, filter: 'url(#soft)' }), P.star(64, 62, 20, { fill: C.blue, stroke: C.cream, strokeWidth: 3 }), P.star(192, 62, 20, { fill: C.red, stroke: C.cream, strokeWidth: 3 }), P.star(128, 34, 20, { fill: C.gold }), capitol(P, 128, 196, 210, 1), foot('THE LAST CALL')]),
  };
}

export function paint(o) {
  return { 'art/playfield.svg': paintPlayfield(o), 'art/backglass.svg': paintBackglass(), ...Object.fromEntries(Object.entries(chapters()).map(([id, svg]) => [`art/chapters/${id}.svg`, svg])) };
}
