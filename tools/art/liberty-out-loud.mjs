// Art for Liberty Out Loud: a town square on a summer evening, painted like the poster for a parade. Parchment and cobbles,
// navy and barn red, brass for every line, and the flat black of the Bureau's bars only where something breaks them.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  night: '#0b1330', navy: '#14244a', blue: '#22366e', dusk: '#5a4488', ember: '#e08a5a', roofs: '#172252',
  parch: '#f1e2bb', parchHi: '#fbf3da', parchDk: '#d9c48c', cobble: '#c9b27c', cream: '#f8efd6',
  red: '#a3262b', redHi: '#d2463f', brass: '#c9973f', gold: '#f0c75e', goldHi: '#ffe7a0',
  ink: '#1a1410', black: '#0c0c0f', bronze: '#b07c3c', bronzeDk: '#6e4a22', oak: '#7a4f28', oakDk: '#4c2f16', grey: '#6b7480', steel: '#cfd6e0',
};
const LANTERN = ['#ff6a55', '#ffb347', '#7be08a', '#5ab8ff', '#c58bff'];
const FREEDOMS = ['RELIGION', 'SPEECH', 'PRESS', 'ASSEMBLY', 'PETITION'];
const FONT = '"Rockwell", "Clarendon", Georgia, serif';
// The First Amendment, word for word. It is only ever broken into lines, never changed.
const AMENDMENT = 'Congress shall make no law respecting an establishment of religion, or prohibiting the free exercise thereof; or abridging the freedom of speech, or of the press; or the right of the people peaceably to assemble, and to petition the Government for a redress of grievances.';
const wrap = (str, n) => str.split(' ').reduce((lines, w) => {
  const last = lines[lines.length - 1];
  if (last && (last + ' ' + w).length > n) lines.push(w); else lines[lines.length - 1] = last ? last + ' ' + w : w;
  return lines;
}, ['']);

const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** +1 where y points up the table (the playfield), -1 on a picture. */
const upOf = (k) => (k.Y(1) < k.Y(0) ? 1 : -1);

/** Part of a circle, as a line: degrees counter-clockwise from +x as seen on the page. */
const arc = (k, x, y, r, a0, a1, a) => {
  const up = upOf(k);
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 6));
  return k.line(range(n + 1, (i) => [x + r * Math.cos(rad(a0 + ((a1 - a0) * i) / n)), y + up * r * Math.sin(rad(a0 + ((a1 - a0) * i) / n))]), { strokeLinecap: 'round', ...a });
};
/** Sound: a few arcs that grow and fade. */
const sound = (k, x, y, r0, gap, n, a0, a1, color, w) => range(n, (i) => arc(k, x, y, r0 + i * gap, a0, a1, { stroke: color, strokeWidth: w, opacity: Math.round((0.9 - (0.6 * i) / n) * 100) / 100 }));

/** Flags on a string. */
const bunting = (k, pts, n, size, colors = [C.red, C.cream, C.blue]) => {
  const up = upOf(k);
  return [k.curve(pts, { stroke: C.ink, strokeWidth: size * 0.09 }), k.along(pts, n).map(([x, y], i) => k.poly([[x - size * 0.44, y], [x + size * 0.44, y], [x, y - up * size]], { fill: colors[i % colors.length], stroke: C.ink, strokeWidth: size * 0.06, strokeLinejoin: 'round' }))];
};

/** The bell, as high as s, its middle at x, y. */
const bellShape = (k, x, y, s, { fill = C.bronze, crack = true } = {}) => {
  const up = upOf(k);
  const prof = [[0.64, 0], [0.62, 0.07], [0.5, 0.15], [0.42, 0.3], [0.37, 0.5], [0.34, 0.68], [0.29, 0.82], [0.18, 0.93], [0, 0.97]];
  const at = ([w, h]) => [x + w * s, y + up * (h - 0.5) * s];
  const pts = [...prof.map(at), ...prof.slice(0, -1).reverse().map(([w, h]) => at([-w, h]))];
  return [
    k.circle(...at([0, -0.05]), s * 0.08, { fill: C.ink }),
    k.poly(pts, { fill, stroke: C.ink, strokeWidth: s * 0.035, strokeLinejoin: 'round' }),
    k.line([at([-0.6, 0.085]), at([0.6, 0.085])], { stroke: C.bronzeDk, strokeWidth: s * 0.03 }),
    k.line([at([-0.35, 0.62]), at([0.35, 0.62])], { stroke: C.bronzeDk, strokeWidth: s * 0.025 }),
    k.curve([at([-0.36, 0.18]), at([-0.27, 0.48]), at([-0.22, 0.78])], { stroke: C.goldHi, strokeWidth: s * 0.05, opacity: 0.6 }),
    crack && k.line([at([0.1, 0]), at([0.03, 0.13]), at([0.13, 0.23]), at([0.04, 0.35]), at([0.11, 0.46]), at([0.06, 0.56])], { stroke: C.ink, strokeWidth: s * 0.035, strokeLinejoin: 'round' }),
  ];
};

/** A paper lantern, with the light it gives. */
const lantern = (k, x, y, s, color, glow = true) => {
  const up = upOf(k);
  const cap = (dy) => k.poly([[x - s * 0.3, y + up * dy], [x + s * 0.3, y + up * dy], [x + s * 0.3, y + up * (dy + s * 0.16)], [x - s * 0.3, y + up * (dy + s * 0.16)]], { fill: C.brass, stroke: C.ink, strokeWidth: s * 0.05 });
  return [
    glow && k.circle(x, y, s * 2, { fill: color, opacity: 0.3, filter: 'url(#soft)' }),
    k.ellipse(x, y, s * 0.64, s * 0.8, { fill: color, stroke: C.ink, strokeWidth: s * 0.07 }),
    k.ellipse(x, y, s * 0.3, s * 0.8, { fill: 'none', stroke: C.ink, strokeWidth: s * 0.04, opacity: 0.45 }),
    k.ellipse(x - s * 0.2, y + up * s * 0.2, s * 0.14, s * 0.3, { fill: '#ffffff', opacity: 0.45 }),
    cap(s * 0.74), cap(-s * 0.9),
  ];
};

/** The citizen: a steel ball. */
const ball = (k, x, y, r) => {
  const up = upOf(k);
  return [k.circle(x, y, r, { fill: C.steel, stroke: C.ink, strokeWidth: r * 0.1 }), k.circle(x + r * 0.2, y - up * r * 0.22, r * 0.62, { fill: '#8f9aab', opacity: 0.5 }), k.circle(x - r * 0.34, y + up * r * 0.36, r * 0.26, { fill: '#ffffff' })];
};

/** A sheet of the paper, w wide: a masthead, a headline, and columns nobody has blacked out. */
const sheet = (k, x, y, w, rot, head = 'EXTRA!') => {
  const up = upOf(k);
  const h = w * 1.3;
  const line = (dy, x0, x1, wide = 0.035) => k.line([[x + x0 * w, y + up * dy * h], [x + x1 * w, y + up * dy * h]], { stroke: C.ink, strokeWidth: w * wide, opacity: 0.7 });
  return k.g({ transform: `rotate(${-rot} ${x} ${k.Y(y)})` },
    k.poly([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], { fill: C.parchHi, stroke: C.ink, strokeWidth: w * 0.03, strokeLinejoin: 'round' }),
    k.text(x, y + up * h * 0.37, 'THE CLARION', { size: w * 0.12, fill: C.ink, font: FONT }),
    line(0.3, -0.42, 0.42, 0.02),
    k.text(x, y + up * h * 0.16, head, { size: w * 0.25, fill: C.red, font: FONT, weight: 900 }),
    range(5, (i) => [line(-0.02 - i * 0.085, -0.42, -0.04), line(-0.02 - i * 0.085, 0.04, 0.42)]));
};

/** A firework: thin rays and a ring of sparks. */
const firework = (k, x, y, r, color) => [k.rays(x, y, r, 16, { fill: color, opacity: 0.5 }, 4, 0.1), range(16, (i) => k.circle(x + r * 1.08 * Math.cos(rad(i * 22.5 + 11)), y + r * 1.08 * Math.sin(rad(i * 22.5 + 11)), r * 0.04, { fill: color, opacity: 0.9 })), k.circle(x, y, r * 0.1, { fill: C.goldHi })];

/** Roofs against the evening: a row of houses between x0 and x1 standing on yb, with lit windows. */
const town = (k, x0, x1, yb, tall, rnd, n = 9) => {
  const up = upOf(k);
  const w = (x1 - x0) / n;
  return range(n, (i) => {
    const x = x0 + i * w;
    const h = tall * (0.55 + 0.45 * rnd());
    const gable = rnd() < 0.6;
    const roof = gable ? [[x, yb + up * h], [x + w / 2, yb + up * (h + w * 0.42)], [x + w, yb + up * h]] : [[x, yb + up * h], [x + w, yb + up * h]];
    return [
      k.poly([[x, yb], ...roof, [x + w, yb]], { fill: C.roofs, stroke: C.night, strokeWidth: w * 0.02 }),
      range(2, (r) => range(3, (c) => rnd() < 0.7 && k.poly([[x + w * (0.16 + c * 0.26), yb + up * h * (0.3 + r * 0.32)], [x + w * (0.3 + c * 0.26), yb + up * h * (0.3 + r * 0.32)], [x + w * (0.3 + c * 0.26), yb + up * h * (0.48 + r * 0.32)], [x + w * (0.16 + c * 0.26), yb + up * h * (0.48 + r * 0.32)]], { fill: C.gold, opacity: Math.round((0.55 + 0.45 * rnd()) * 100) / 100 }))),
    ];
  });
};

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(1791);
  const box = T.shouts[0];
  const bell = T.toys.find((t) => t.id === 'bell');
  const press = T.kickers[0];
  const ring = { x: T.lamps.find((l) => l.id === 'jackpot').x, y: T.lamps.find((l) => l.id === 'jackpot').y };
  const lamps = LANTERN.map((color, i) => ({ color, ...T.lamps.find((l) => l.id === 'lan' + (i + 1)) }));
  const ARC = { x: 26, y: -40, r: 68 }; // below it the stripes, along it the stars
  const letter = { font: FONT, stroke: C.parch, strokeWidth: 0.4, strokeLinejoin: 'round', paintOrder: 'stroke' };
  const defs = [
    k.lin('sky', [[0, C.night], [0.55, C.navy], [1, C.dusk]]), k.blur('soft', 1.1),
    `<clipPath id="low">${k.circle(ARC.x, ARC.y, ARC.r)}</clipPath>`,
  ];
  const back = [
    k.rect(0, 0, 56, 108, { fill: C.parch }),
    // the square: cobbles in rings round the soapbox, worn lighter where everybody walks
    range(15, (i) => k.circle(box.x, box.y, 4.4 + i * 2.1, { fill: 'none', stroke: C.cobble, strokeWidth: 1.05, strokeDasharray: `${1.3 + (i % 3) * 0.35} 0.4`, opacity: 0.5 })),
    k.circle(box.x, box.y, 9, { fill: C.parchHi, opacity: 0.5, filter: 'url(#soft)' }),
    // the stripes: thirteen of them, out of the drain
    k.g({ clipPath: 'url(#low)' }, k.rect(0, 0, 56, 40, { fill: C.cream }), range(13, (i) => i % 2 === 0 && k.wedge(26, -7, 60, 6 + i * (168 / 13), 6 + (i + 1) * (168 / 13), { fill: C.red, opacity: 0.92 }))),
    // and the stars, on a navy ribbon over them
    k.circle(ARC.x, ARC.y, ARC.r + 1.3, { fill: 'none', stroke: C.navy, strokeWidth: 2.8 }),
    k.circle(ARC.x, ARC.y, ARC.r - 0.1, { fill: 'none', stroke: C.brass, strokeWidth: 0.22 }), k.circle(ARC.x, ARC.y, ARC.r + 2.7, { fill: 'none', stroke: C.brass, strokeWidth: 0.22 }),
    range(12, (i) => { const a = rad(90 + (i % 2 ? 1 : -1) * (1.9 + 3.8 * (i >> 1))); return k.star(ARC.x + (ARC.r + 1.3) * Math.cos(a), ARC.y + (ARC.r + 1.3) * Math.sin(a), 0.8, { fill: C.cream }); }),
    k.rect(0, 0, 56, 5.2, { fill: C.navy }), k.line([[0, 5.2], [56, 5.2]], { stroke: C.brass, strokeWidth: 0.25 }),
    range(9, (i) => k.star(4 + i * 5.5, 2.6, 0.9, { fill: C.cream, opacity: 0.9 })),
    // evening over the roofs
    k.rect(0, 73, 56, 35, { fill: 'url(#sky)' }),
    k.stars(rnd, 70, [1, 80, 55, 107], { color: '#fff6da', min: 0.06, max: 0.2 }),
    firework(k, 7.5, 91, 4.6, C.redHi), firework(k, 44.5, 90.5, 4, C.goldHi), firework(k, 26, 104, 3, '#9fd0ff'),
    town(k, 0, 52, 71.2, 6.4, rnd, 8),
    k.line([[0, 71.2], [52, 71.2]], { stroke: C.brass, strokeWidth: 0.3 }),
    // the bandstand, under the three of the band
    k.ellipse(26, 82.6, 16.4, 7.6, { fill: C.blue, stroke: C.gold, strokeWidth: 0.35, opacity: 0.92 }),
    k.ellipse(26, 82.6, 14.8, 6.5, { fill: 'none', stroke: C.cream, strokeWidth: 0.16, strokeDasharray: '0.6 0.6', opacity: 0.7 }),
    bunting(k, [[0.5, 80.6], [8.5, 76.4], [17, 78.2], [26, 75.8], [35, 78.2], [43.5, 76.4], [51.5, 80.6]], 23, 1.5),
    k.rect(52, 0, 4, 108, { fill: C.navy }),
    // the petition, rolled out along Signature Street: it has no end
    k.rect(1.25, 51.6, 4.5, 28.4, { fill: C.parchHi, stroke: C.oak, strokeWidth: 0.2, rx: 0.3 }),
    k.ellipse(3.5, 51.6, 2.6, 0.75, { fill: C.parchDk, stroke: C.oak, strokeWidth: 0.2 }), k.ellipse(3.5, 80, 2.6, 0.75, { fill: C.parchDk, stroke: C.oak, strokeWidth: 0.2 }),
    range(15, (i) => { const y = 78.2 - i * 0.95 - (i > 7 ? 9.6 : 0); const w = 1.6 + 1.6 * rnd(); return k.curve([[2, y], [2 + w * 0.3, y + 0.35], [2 + w * 0.55, y - 0.3], [2 + w * 0.8, y + 0.3], [2 + w, y]], { stroke: i % 4 === 1 ? C.blue : C.ink, strokeWidth: 0.13, opacity: 0.8 }); }),
    // what the press has printed
    sheet(k, 34.6, 64.4, 4.4, 14), sheet(k, 38.6, 60.2, 4.4, -9),
    // every lantern throws its own colour on the cobbles
    lamps.map((l) => k.circle(l.x, l.y, 2.5, { fill: l.color, opacity: 0.42, filter: 'url(#soft)' })),
    k.line(lamps.map((l, i) => [l.x + 1.5 + (i % 2) * 0.25, l.y]), { stroke: C.oakDk, strokeWidth: 0.12 }),
    // the bell rings out over the square
    sound(k, bell.x, bell.y, 4.3, 1.5, 4, 150, 215, C.brass, 0.3), sound(k, bell.x, bell.y, 4.3, 1.5, 4, -35, 30, C.brass, 0.3),
    // and so does whoever stands on the box
    sound(k, box.x, box.y, 7.4, 1.4, 3, 160, 200, C.red, 0.28), sound(k, box.x, box.y, 7.4, 1.4, 3, -20, 20, C.red, 0.28),
  ];
  const front = [
    k.text(3.5, 67.6, 'SIGN HERE', { size: 1, rot: 90, fill: C.red, font: FONT, spacing: 0.08 }),
    k.arcText('bellArc', bell.x, bell.y, 4.9, 'RING THE BELL', { size: 1, mid: 270, under: true, fill: C.navy, spacing: 0.06, ...letter }),
    k.arcText('boxL', box.x, box.y, 4.6, 'STEP UP', { size: 0.95, mid: 180, fill: C.navy, spacing: 0.05, ...letter }),
    k.arcText('boxR', box.x, box.y, 4.6, 'SPEAK OUT', { size: 0.95, mid: 0, fill: C.navy, spacing: 0.05, ...letter }),
    FREEDOMS.map((name, i) => k.arcText('free' + i, ring.x, ring.y, 7.3, name, { size: 0.8, mid: 198 - i * 54, fill: C.red, spacing: 0.05, ...letter })),
  ];
  return playfield({
    table: T, rules, defs, back, front,
    style: { plate: C.navy, text: C.cream, accent: C.brass, accent2: C.redHi, ink: C.ink, font: FONT },
    marks: { story: { hide: true }, shotBell: { hide: true } },
  });
}

/** Chief Shusher Mortimer Q. Muffle, taken aback: his hat has left his head. On a picture; s: how tall he is. */
const muffle = (x, y, s) => {
  const u = s / 100;
  const at = (dx, dy) => [x + dx * u, y + dy * u];
  const line = { stroke: C.ink, strokeWidth: 2.4 * u, strokeLinejoin: 'round' };
  return [
    P.poly([at(-30, 50), at(-22, 4), at(22, 4), at(30, 50)], { fill: C.grey, ...line }),
    P.poly([at(-5, 6), at(5, 6), at(3, 34), at(0, 40), at(-3, 34)], { fill: C.black }),
    P.poly([at(-10, 4), at(0, 12), at(10, 4)], { fill: C.cream, ...line }),
    P.circle(...at(0, -18), 23 * u, { fill: '#e9c9a8', ...line }),
    P.circle(...at(-8, -22), 5 * u, { fill: '#ffffff', ...line }), P.circle(...at(8, -22), 5 * u, { fill: '#ffffff', ...line }),
    P.circle(...at(-8, -22), 1.8 * u, { fill: C.ink }), P.circle(...at(8, -22), 1.8 * u, { fill: C.ink }),
    P.blob([at(0, -12), at(12, -14), at(22, -8), at(26, -2), at(14, -5), at(0, -6), at(-14, -5), at(-26, -2), at(-22, -8), at(-12, -14)], { fill: '#3a3a40', ...line }),
    P.ellipse(...at(0, 0), 4 * u, 3 * u, { fill: C.ink }),
    // the bowler, a hand's breadth above where it belongs
    P.g({ transform: `rotate(-18 ${x} ${y - 58 * u})` }, P.ellipse(...at(0, -50), 30 * u, 5 * u, { fill: C.black }), P.poly([at(-19, -51), at(-19, -62), at(-12, -72), at(12, -72), at(19, -62), at(19, -51)], { fill: C.black, strokeLinejoin: 'round', stroke: C.black, strokeWidth: 3 * u })),
    // the stamp, dropped
    P.g({ transform: `rotate(24 ${x + 44 * u} ${y + 20 * u})` }, P.rect(x + 39 * u, y + 2 * u, 10 * u, 16 * u, { fill: C.oak, ...line }), P.rect(x + 32 * u, y + 18 * u, 24 * u, 9 * u, { fill: C.red, ...line })),
    P.line([at(22, 12), at(36, 4)], { ...line, stroke: C.grey, strokeWidth: 9 * u, strokeLinecap: 'round' }),
  ];
};

/** A black bar, going to pieces. */
const brokenBar = (x, y, w, h, rot) => P.g({ transform: `rotate(${rot} ${x} ${y})` },
  P.rect(x - w / 2, y - h / 2, w * 0.44, h, { fill: C.black }), P.poly([[x - w * 0.02, y - h / 2], [x + w * 0.5, y - h / 2 - h * 0.25], [x + w * 0.52, y + h * 0.6], [x + w * 0.05, y + h / 2]], { fill: C.black }),
  P.line([[x - w * 0.07, y - h * 0.7], [x - w * 0.01, y - h * 0.1], [x - w * 0.06, y + h * 0.2], [x, y + h * 0.75]], { stroke: C.goldHi, strokeWidth: h * 0.14, strokeLinejoin: 'round' }));

function paintBackglass() {
  // the display covers everything below y = 300 or so: the whole picture stands above it
  const rnd = rng(1791);
  const defs = [P.lin('bgSky', [[0, C.night], [0.26, '#1d2a66'], [0.4, C.dusk], [0.47, C.ember], [1, C.ember]]), P.blur('titleGlow', 9), P.blur('soft', 7), P.rad('bellGlow', [[0, C.goldHi, 0.85], [1, C.gold, 0]])];
  const lines = wrap(AMENDMENT, 43);
  const string = [[306, 126], [410, 150], [540, 152], [684, 122]];
  const body = [
    P.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
    P.stars(rnd, 110, [0, 0, 1024, 210], { color: '#fff6da', min: 0.6, max: 2.1 }),
    firework(P, 52, 150, 40, C.redHi), firework(P, 640, 196, 26, '#9fd0ff'),
    town(P, 0, 1024, 306, 78, rnd, 13),
    P.rect(0, 302, 1024, 358, { fill: C.night }),
    // the bell in its yoke, and how far it carries
    P.circle(196, 212, 170, { fill: 'url(#bellGlow)' }),
    sound(P, 196, 220, 100, 26, 5, -34, 34, C.goldHi, 6), sound(P, 196, 220, 100, 26, 3, 150, 210, C.goldHi, 6),
    P.rect(100, 122, 18, 190, { fill: C.oak, stroke: C.ink, strokeWidth: 3 }), P.rect(274, 122, 18, 190, { fill: C.oak, stroke: C.ink, strokeWidth: 3 }),
    P.rect(86, 112, 220, 24, { rx: 5, fill: C.oak, stroke: C.ink, strokeWidth: 3 }),
    P.g({ transform: 'rotate(-11 196 136)' }, P.rect(189, 130, 14, 20, { fill: C.ink }), bellShape(P, 196, 220, 150)),
    // a string of lanterns, one of every colour
    P.curve(string, { stroke: C.ink, strokeWidth: 2.5 }),
    P.along(string, 5).map(([x, y], i) => [P.line([[x, y], [x, y + 10]], { stroke: C.ink, strokeWidth: 2 }), lantern(P, x, y + 24, 16, LANTERN[i])]),
    // the citizen on the soapbox
    sound(P, 420, 216, 44, 20, 4, -42, 42, C.cream, 6),
    P.poly([[376, 248], [464, 248], [471, 304], [369, 304]], { fill: C.oak, stroke: C.ink, strokeWidth: 4, strokeLinejoin: 'round' }),
    P.line([[374, 268], [466, 268]], { stroke: C.oakDk, strokeWidth: 3 }), P.line([[372, 288], [468, 288]], { stroke: C.oakDk, strokeWidth: 3 }),
    P.star(420, 277, 15, { fill: C.gold, stroke: C.ink, strokeWidth: 2 }),
    ball(P, 420, 216, 32),
    // the Bureau of Hush, and what becomes of its bars
    brokenBar(536, 208, 84, 20, -24), brokenBar(552, 262, 68, 16, 16),
    muffle(606, 262, 78),
    // the words themselves
    P.g({ transform: 'rotate(1.6 850 204)' },
      P.rect(696, 110, 312, 190, { fill: C.ink, opacity: 0.35, rx: 4, transform: 'translate(6 7)' }),
      P.rect(696, 110, 312, 190, { fill: C.parch, stroke: C.bronzeDk, strokeWidth: 3, rx: 4 }),
      P.rect(703, 117, 298, 176, { fill: 'none', stroke: C.brass, strokeWidth: 1.2, rx: 2 }),
      P.text(852, 135, 'AMENDMENT I', { size: 17, fill: C.red, font: FONT, spacing: 3 }),
      P.line([[772, 148], [932, 148]], { stroke: C.brass, strokeWidth: 1.5 }),
      lines.map((str, i) => P.text(852, 165 + i * 19.4, str, { size: 13.6, fill: C.ink, font: 'Georgia, "Times New Roman", serif', weight: 600 }))),
    // bunting from edge to edge, and the name of the place
    bunting(P, [[-10, 4], [180, 22], [512, 8], [844, 22], [1034, 4]], 31, 20),
    title(P, 'LIBERTY OUT LOUD', 512, 72, 72, { fill: C.goldHi, stroke: C.red, font: FONT, glow: C.gold, spacing: 3 }),
  ];
  return backglass(defs, body);
}

function chapters() {
  const line = { stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' };
  const frame = (bg, body, edge = C.gold) => picture([P.blur('soft', 5), P.rad('bgGlow', [[0, C.goldHi, 0.9], [1, C.gold, 0]])], [P.rect(0, 0, 256, 256, { fill: bg }), body, P.rect(5, 5, 246, 246, { rx: 14, fill: 'none', stroke: edge, strokeWidth: 9 })]);
  return {
    // any of them counts: five lanterns, five colours, one string
    lanterns: frame('#141c44', [P.curve([[10, 52], [70, 84], [128, 66], [186, 84], [246, 52]], { stroke: C.cream, strokeWidth: 4 }), [[38, 118, 0], [84, 150, 1], [128, 124, 2], [172, 150, 3], [218, 118, 4]].map(([x, y, i]) => [P.line([[x, y - 60], [x, y - 20]], { stroke: C.cream, strokeWidth: 3 }), lantern(P, x, y, 26, LANTERN[i])]), P.stars(rng(3), 14, [14, 180, 242, 240], { min: 1, max: 3 })], '#ffb347'),
    // a box, a ball, and something to say
    soapbox: frame('#7a1f24', [sound(P, 128, 96, 56, 22, 3, -40, 40, C.goldHi, 9), sound(P, 128, 96, 56, 22, 3, 140, 220, C.goldHi, 9), P.poly([[66, 150], [190, 150], [200, 232], [56, 232]], { fill: C.oak, ...line }), P.line([[62, 190], [194, 190]], { stroke: C.oakDk, strokeWidth: 5 }), P.star(128, 192, 26, { fill: C.gold, ...line, strokeWidth: 3 }), ball(P, 128, 104, 44)], C.goldHi),
    // hot off the press
    extra: frame(C.blue, [P.g({ transform: 'rotate(-8 128 128)' }, P.rect(46, 34, 164, 196, { fill: C.parchHi, ...line }), P.text(128, 86, 'EXTRA!', { size: 44, fill: C.red, font: FONT, weight: 900 }), P.line([[62, 116], [194, 116]], { stroke: C.ink, strokeWidth: 5 }), range(4, (i) => [P.line([[62, 140 + i * 22], [120, 140 + i * 22]], { stroke: C.ink, strokeWidth: 7 }), P.line([[136, 140 + i * 22], [194, 140 + i * 22]], { stroke: C.ink, strokeWidth: 7 })]))], C.cream),
    // three of them, and room for more
    gathering: frame(C.dusk, [bunting(P, [[6, 34], [128, 70], [250, 34]], 7, 34), P.ellipse(128, 222, 108, 20, { fill: C.night, opacity: 0.5 }), ball(P, 72, 176, 38), ball(P, 184, 176, 38), ball(P, 128, 150, 44)], '#8fd0ff'),
    // it keeps getting longer
    petition: frame('#3a2a5c', [P.poly([[70, 40], [186, 40], [186, 226], [70, 226]], { fill: C.parchHi, ...line }), P.ellipse(128, 40, 66, 13, { fill: C.parchDk, ...line }), P.ellipse(128, 226, 66, 13, { fill: C.parchDk, ...line }), range(6, (i) => P.curve([[88, 78 + i * 24], [108, 70 + i * 24], [124, 86 + i * 24], [146, 72 + i * 24], [166, 80 + i * 24]], { stroke: i % 2 ? C.blue : C.ink, strokeWidth: 6 })), P.ribbon([[236, 58], [212, 110], [176, 168]], 34, 4, { fill: C.cream, ...line, strokeWidth: 4 }), P.circle(196, 208, 18, { fill: C.red, ...line, strokeWidth: 4 })], '#c58bff'),
    // the whole square at once
    loud: frame(C.red, [P.circle(128, 128, 122, { fill: 'url(#bgGlow)' }), P.rays(128, 128, 150, 14, { fill: C.goldHi, opacity: 0.55 }, 6, 0.4), P.g({ transform: 'rotate(-12 128 40)' }, bellShape(P, 128, 132, 168)), P.star(40, 44, 20, { fill: C.cream }), P.star(216, 44, 20, { fill: C.cream })], C.goldHi),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
