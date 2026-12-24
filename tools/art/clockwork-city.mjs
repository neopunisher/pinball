// Art for Clockwork City: a night town of brass and verdigris, its clock, and the girl and the wind-up cat who keep it going.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = { ink: '#1c0f08', walnut: '#3a2012', brown: '#6b3d1f', copper: '#c8703c', brass: '#e2ac4c', gold: '#ffd27a', cream: '#fbeccb', teal: '#1d5a52', mint: '#5fc4aa', night: '#10302f', rust: '#a8452a', glow: '#ffb347', steel: '#9fb4c9' };
const TAU = Math.PI * 2;
const FONT = 'Georgia, serif';
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** A toothed wheel, seen from above. turn: in teeth, so that two wheels can be made to mesh. */
function wheel(k, x, y, r, n, { fill = C.brass, dark = C.brown, spokes = 5, turn = 0, op = 1, deep = r * 0.13, line = r * 0.035 } = {}) {
  const pts = Array.from({ length: n * 4 }, (_, i) => { const a = ((i - 0.5 + turn * 4) / (n * 4)) * TAU; const q = i % 4 < 2 ? r : r - deep; return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
  const body = r - deep * 1.9;
  const hole = (i) => {
    const [a0, a1] = [((i + 0.14) / spokes) * TAU, ((i + 0.86) / spokes) * TAU];
    const at = (q, a) => [x + q * Math.cos(a), y + q * Math.sin(a)];
    const arc = (q, from, to) => Array.from({ length: 9 }, (_, j) => at(q, from + ((to - from) * j) / 8));
    return k.poly([...arc(body * 0.86, a0, a1), ...arc(body * 0.38, a1 - 0.12, a0 + 0.12)], { fill: dark, stroke: C.ink, strokeWidth: line * 0.6 });
  };
  return k.g({ opacity: op }, [
    k.poly(pts, { fill, stroke: C.ink, strokeWidth: line, strokeLinejoin: 'round' }),
    k.circle(x, y, body, { fill: 'none', stroke: '#fff', strokeWidth: line * 0.8, opacity: 0.35 }),
    spokes ? Array.from({ length: spokes }, (_, i) => hole(i)) : '',
    k.circle(x, y, body * 0.26, { fill, stroke: C.ink, strokeWidth: line }), k.circle(x, y, body * 0.11, { fill: C.ink }),
  ]);
}
/** A house front: w wide, h high up to the eaves, standing on y. up: 1 on the playfield, -1 in a picture. */
function house(k, x, y, w, h, up, { fill, roof, lit = 0.7, r = Math.random, line = w * 0.03 } = {}) {
  const Y = (v) => y + up * v;
  const box = (bx, by, bw, bh, a) => k.poly([[bx, Y(by)], [bx + bw, Y(by)], [bx + bw, Y(by + bh)], [bx, Y(by + bh)]], a);
  const cols = Math.max(2, Math.round(w / (h > w * 1.6 ? w / 2.4 : w / 3)));
  const rows = Math.max(1, Math.round(h / (w * 0.55)));
  const out = [
    box(x + w * 0.66, h, w * 0.14, w * 0.55, { fill: C.rust, stroke: C.ink, strokeWidth: line }),
    box(x, 0, w, h, { fill, stroke: C.ink, strokeWidth: line }), box(x + w * 0.72, 0, w * 0.28, h, { fill: C.ink, opacity: 0.18 }),
    k.poly([[x - w * 0.08, Y(h)], [x + w * 1.08, Y(h)], [x + w * 0.62, Y(h + w * 0.55)], [x + w * 0.38, Y(h + w * 0.55)]], { fill: roof, stroke: C.ink, strokeWidth: line, strokeLinejoin: 'round' }),
  ];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const [ww, hh] = [(w / cols) * 0.46, (h / rows) * 0.5];
    out.push(box(x + (w / cols) * (i + 0.27), (h / rows) * (j + 0.28), ww, hh, { fill: r() < lit ? C.gold : '#2b2a2a', stroke: C.ink, strokeWidth: line * 0.7 }));
  }
  return out;
}
/** The face of the clock. h, m: where its hands point, in turns. */
function face(p, x, y, r, h, m, { numerals = true, fill = 'url(#enamel)' } = {}) {
  const at = (q, t) => [x + q * Math.sin(t * TAU), y - q * Math.cos(t * TAU)];
  const hand = (t, len, w, color) => p.poly([at(-r * 0.16, t), [at(len * 0.6, t)[0] + w * Math.cos(t * TAU), at(len * 0.6, t)[1] + w * Math.sin(t * TAU)], at(len, t), [at(len * 0.6, t)[0] - w * Math.cos(t * TAU), at(len * 0.6, t)[1] - w * Math.sin(t * TAU)]], { fill: color, stroke: C.ink, strokeWidth: r * 0.02, strokeLinejoin: 'round' });
  return [
    p.circle(x, y, r * 1.2, { fill: C.copper, stroke: C.ink, strokeWidth: r * 0.05 }), p.circle(x, y, r * 1.12, { fill: 'none', stroke: C.gold, strokeWidth: r * 0.05 }),
    p.circle(x, y, r, { fill, stroke: C.ink, strokeWidth: r * 0.05 }),
    Array.from({ length: 60 }, (_, i) => p.line([at(r * 0.95, i / 60), at(r * (i % 5 ? 0.9 : 0.86), i / 60)], { stroke: C.walnut, strokeWidth: r * (i % 5 ? 0.012 : 0.035) })),
    numerals ? ROMAN.map((s, i) => p.text(...at(r * 0.7, i / 12), s, { size: r * 0.2, font: FONT, weight: 900, fill: C.walnut })) : Array.from({ length: 12 }, (_, i) => p.circle(...at(r * 0.7, i / 12), r * 0.05, { fill: C.walnut })),
    p.circle(x, y, r * 0.4, { fill: 'none', stroke: C.brass, strokeWidth: r * 0.03 }),
    hand(h, r * 0.52, r * 0.08, C.rust), hand(m, r * 0.84, r * 0.055, C.walnut), p.circle(x, y, r * 0.08, { fill: C.brass, stroke: C.ink, strokeWidth: r * 0.025 }),
  ];
}
const defs = (p) => [
  p.rad('enamel', [[0, '#fffaf0'], [0.7, '#fdebc2'], [1, '#e6bd77']]), p.rad('halo', [[0, '#ffdf9a', 0.95], [0.4, '#ffb347', 0.5], [1, '#ffb347', 0]]), p.blur('titleGlow', 9), p.blur('soft', 6),
];

function paintPlayfield({ table: T, rules }) {
  const k = kit(108);
  const r = rng(13);
  const D = { x: 26, y: 41 };
  const pipe = (pts, w, color) => [k.curve(pts, { stroke: C.ink, strokeWidth: w + 0.5 }), k.curve(pts, { stroke: color, strokeWidth: w }), k.curve(pts, { stroke: '#fff', strokeWidth: w * 0.18, opacity: 0.45 })];
  const flange = (x, y, a) => k.g({ transform: `rotate(${-a} ${x} ${k.Y(y)})` }, k.rect(x - 0.45, y - 1.25, 0.9, 2.5, { rx: 0.25, fill: C.brass, stroke: C.ink, strokeWidth: 0.18 }));
  const draw = (x, y, picture) => k.g({ transform: `translate(${x} ${k.Y(y)})` }, picture); // a picture whose y points down, at a spot on the table
  const cobbles = [];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) {
    const [x, y] = [34.2 + i * 1.62 + (j % 2) * 0.8, 47.5 + j * 1.86];
    if (x < 52) cobbles.push(k.rect(x - 0.72, y - 0.8, 1.44, 1.6, { rx: 0.5, fill: ['#5d7a72', '#54706a', '#67857b', '#4b645f'][Math.floor(r() * 4)] }));
  }
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#sky)' }),
    // the sky over the town, its moon and its roofs, behind the bells
    k.circle(46, 96, 9, { fill: 'url(#halo)' }), k.circle(46, 96, 3.6, { fill: C.cream }), k.circle(44.8, 97, 0.8, { fill: '#e6c990' }), k.circle(47.2, 95, 0.55, { fill: '#e6c990' }), k.circle(46.4, 97.8, 0.4, { fill: '#e6c990' }),
    k.stars(r, 60, [1, 84, 55, 107], { color: '#fff3d6', min: 0.07, max: 0.2 }),
    [[2, 1.1], [6.6, 0.8], [40, 1.2]].map(([x, s], i) => k.cloud(x + 4, 92 + i * 2.4, s, { fill: '#cfe5d6', opacity: 0.16 })),
    [[0, 4.6, 7], [4.8, 4, 10], [9, 5, 6.5], [14.4, 4.2, 9], [19, 5, 5.5], [24.2, 4.4, 8], [29, 4.8, 6], [34, 4, 9.5], [38.4, 5.2, 6], [44, 4.4, 9], [48.7, 5, 6.5]].map(([x, w, h], i) => house(k, x, 73, w, h, 1, { fill: ['#7d5a3c', '#5f7f74', '#a0653c', '#6c5b52'][i % 4], roof: ['#2c6a5c', '#7d3a22', '#39454b'][i % 3], r })),
    draw(7, 95, airship(kit(), 4.4)), draw(26, 104.2, airship(kit(), 2)),
    // the high street behind the tower, and the tram that goes round it
    k.rect(6.8, 60, 27, 13.2, { fill: '#6d5644' }), Array.from({ length: 7 }, (_, j) => Array.from({ length: 18 }, (_, i) => k.rect(7 + i * 1.55 + (j % 2) * 0.75, 61 + j * 1.72, 1.36, 1.5, { rx: 0.45, fill: ['#8a6e56', '#7d6450', '#937760', '#745c49'][Math.floor(r() * 4)] }))),
    k.rect(6.8, 72.6, 45, 0.7, { fill: C.walnut }), [9.6, 11].map((q) => k.line([[6.8, 57 + q], [34, 57 + q]], { stroke: C.steel, strokeWidth: 0.22 })), draw(13.4, 67.2, tram(kit(), 0, 0, 4.4)),
    // the street of the clock hands, lit by its lamps
    k.rect(6.8, 40, 27.2, 24, { fill: 'url(#street)' }), Array.from({ length: 11 }, (_, j) => k.line([[6.8, 41 + j * 2.1], [34, 41 + j * 2.1]], { stroke: C.ink, strokeWidth: 0.12, opacity: 0.4 })), Array.from({ length: 11 }, (_, j) => Array.from({ length: 9 }, (_, i) => k.line([[8 + i * 3.2 + (j % 2) * 1.6, 41 + j * 2.1], [8 + i * 3.2 + (j % 2) * 1.6, 43.1 + j * 2.1]], { stroke: C.ink, strokeWidth: 0.12, opacity: 0.4 }))),
    [[10.6, 51], [17, 54], [24.2, 55]].map(([x, y]) => k.ellipse(x, y, 5, 3.4, { fill: 'url(#halo)', opacity: 0.6 })),
    k.poly([[0, 34], [6.8, 40], [6.8, 73], [0, 76]], { fill: '#24605a' }),
    [1.4, 5.4].map((x) => k.line([[x, 36], [x, 78]], { stroke: C.steel, strokeWidth: 0.34 })), Array.from({ length: 22 }, (_, i) => k.rect(0.6, 37 + i * 1.8, 5.6, 0.5, { rx: 0.2, fill: C.walnut, opacity: 0.75 })),
    // the yard of the wheels: cobbles, and the wheels' own pits
    k.poly([[34, 46], [52, 40], [52, 80], [34, 80]], { fill: '#33463f' }), cobbles,
    T.discs.map((d) => [k.circle(d.x, d.y, d.r + 1.5, { fill: C.ink, opacity: 0.55 })]),
    // down here the town is all works: pipes, wheels and a spring
    k.poly([[0, 34], [10, 41], [18, 34], [34, 34], [43, 41], [52, 34], [52, 0], [0, 0]], { fill: 'url(#works)' }),
    wheel(k, 2, 20.5, 8.5, 22, { fill: '#a8672f', dark: '#4a2814', op: 0.9 }), wheel(k, 50.5, 19.5, 9, 24, { fill: '#a8672f', dark: '#4a2814', op: 0.9, spokes: 6 }),
    wheel(k, 12.6, 6.5, 6.6, 18, { fill: C.copper, dark: '#5a2d17', turn: 0.3 }), wheel(k, 39.6, 6, 6.8, 18, { fill: C.copper, dark: '#5a2d17', turn: 0.1 }),
    [[45.5, 38.5, 4.4, 14, 0.5], [6.5, 33, 5.2, 16, 0.5]].map(([x, y, q, n, op]) => wheel(k, x, y, q, n, { fill: '#8a5a2b', dark: '#3a2012', op, spokes: 4 })),
    wheel(k, 26, 22.8, 6.6, 20, { fill: '#8a5a2b', dark: '#3a2012', op: 0.85, spokes: 6 }),
    pipe([[0, 3], [9, 2.2], [18, 4.5], [26, 3], [34, 4.5], [43, 2.2], [52, 3]], 1.4, C.mint), [9, 26, 43].map((x) => flange(x, x === 26 ? 3 : 2.2, 0)),
    pipe([[9.2, 34], [12, 28.5], [16.4, 24.6], [18, 19.5]], 1.1, C.brass), pipe([[42.8, 34], [40, 28.5], [35.6, 24.6], [34, 19.5]], 1.1, C.brass), flange(12.6, 27.8, -40), flange(39.4, 27.8, 220),
    // the great dial: enamel in a brass bezel, with a street's worth of light round it
    k.circle(D.x, D.y, 14, { fill: 'url(#halo)', opacity: 0.55 }),
    wheel(k, D.x, D.y, 10, 34, { fill: C.brass, dark: C.brass, spokes: 0, deep: 0.8, line: 0.22 }),
    k.circle(D.x, D.y, 8.9, { fill: 'url(#enamel)', stroke: C.ink, strokeWidth: 0.3 }),
    Array.from({ length: 60 }, (_, i) => { const a = (i * TAU) / 60; return k.line([8.7, i % 5 ? 8.4 : 8.15].map((q) => [D.x + q * Math.cos(a), D.y + q * Math.sin(a)]), { stroke: C.walnut, strokeWidth: i % 5 ? 0.08 : 0.2 }); }),
    k.circle(D.x, D.y, 5.55, { fill: C.night }),
    draw(9.6, 40.6, cat(kit(), 0, 0, 2)),
    // steam over the drain
    [[8, 0.2, 1.6], [18, -0.6, 1.5], [28, -0.8, 1.7], [38, -0.4, 1.6], [47, 0.2, 1.5]].map(([x, y, s]) => k.cloud(x, y, s, { fill: '#f3e4c8', opacity: 0.5 })),
  ];
  const label = (x, y, str, size, rot = 0, color = C.cream) => k.text(x, y, str, { size, rot, font: FONT, weight: 900, spacing: size * 0.08, fill: color, stroke: C.ink, strokeWidth: size * 0.28, paintOrder: 'stroke' });
  const front = [
    // hours between the lamps of the dial, so that no lamp covers them
    ROMAN.map((s, i) => { const a = TAU / 4 - ((i + 0.5) * TAU) / 12; return k.circle(D.x + 6.9 * Math.cos(a), D.y + 6.9 * Math.sin(a), 0.22, { fill: C.rust }); }),
    k.arcText('yardArc', 42.5, 58.5, 8.7, 'TURN THE GEARS', { size: 1.15, mid: 262, under: true, font: FONT, weight: 900, spacing: 0.14, fill: C.cream, stroke: C.ink, strokeWidth: 0.35, paintOrder: 'stroke' }),
    ...[['works', 'THE WORKS', 111], ['tower', 'THE TOWER', 60]].map(([id, str, mid]) => k.arcText(id + 'Arc', D.x, D.y, 10.6, str, { size: 0.98, mid, font: FONT, weight: 900, spacing: 0.12, fill: C.cream, stroke: C.ink, strokeWidth: 0.35, paintOrder: 'stroke' })),
    label(11, 47.6, 'CLOCK HANDS', 0.92),
    label(22, 23.7, 'EXTRA', 0.8), label(29.6, 23.7, 'BALL', 0.8), label(22.4, 20, 'BALL', 0.8), label(29.6, 20, 'SAVE', 0.8),
    label(49.7, 49.4, 'STREET LAMPS', 0.95, 90),
    ...[[14, 44.5], [38, 45.5], [10.8, 37.5], [41.4, 38]].map(([x, y]) => [k.star(x, y, 2.1, { fill: C.glow, opacity: 0.55 }, 8, 0.6), k.circle(x, y, 1.5, { fill: 'none', stroke: C.cream, strokeWidth: 0.2 })]),
    k.rect(17.2, 14.7, 17.6, 2.6, { rx: 1.3, fill: C.walnut, stroke: C.brass, strokeWidth: 0.25 }), k.text(26, 16, 'CLOCKWORK CITY', { size: 1.45, font: FONT, weight: 900, spacing: 0.12, fill: C.gold }),
  ];
  return playfield({
    table: T, rules: { ...rules, story: { ...rules.story, name: '' } }, back, front, // its name would lie under the lamps of the dial
    style: { ink: C.ink, accent: C.brass, accent2: C.mint, text: C.cream, plate: '#22130a', font: FONT },
    defs: [...defs(k), k.lin('sky', [[0, '#0d3b3d'], [0.16, '#1d5f58'], [0.3, '#c98a4a'], [0.36, '#8f5a34'], [0.62, '#4a2a18'], [1, '#2a160c']]), k.lin('street', [[0, '#c78a4c'], [0.6, '#9a5c34'], [1, '#5c3420']]), k.lin('works', [[0, '#6e4024'], [0.6, '#4d2b18'], [1, '#2c180d']])],
    marks: { shotSpring: { hide: true }, shotHands: { hide: true }, shotWorks: { hide: true }, shotRamp: { hide: true }, extra: { hide: true }, save: { hide: true }, jackpot: { hide: true } },
  });
}

// ---- pictures: y points down ---------------------------------------------------------------------
function cat(p, x, y, s, flip = 1) { // a wind-up cat with a key in its back
  const X = (v) => x + flip * v * s;
  const fur = { fill: C.brass, stroke: C.ink, strokeWidth: 0.035 * s, strokeLinejoin: 'round' };
  return [
    p.curve([[X(0.62), y - 0.2 * s], [X(1.05), y - 0.35 * s], [X(1.1), y - 0.85 * s], [X(0.85), y - 1.05 * s]], { stroke: C.ink, strokeWidth: 0.17 * s }), p.curve([[X(0.62), y - 0.2 * s], [X(1.05), y - 0.35 * s], [X(1.1), y - 0.85 * s], [X(0.85), y - 1.05 * s]], { stroke: C.copper, strokeWidth: 0.11 * s }),
    p.line([[X(0.5), y - 0.75 * s], [X(0.85), y - 0.9 * s]], { stroke: C.ink, strokeWidth: 0.08 * s }), [-0.13, 0.13].map((d) => p.circle(X(0.92 + d * 0.4), y - (0.93 + d) * s, 0.13 * s, { fill: 'none', stroke: C.gold, strokeWidth: 0.07 * s })),
    p.blob([[X(-0.45), y], [X(-0.42), y - 0.6 * s], [X(0), y - 0.95 * s], [X(0.48), y - 0.65 * s], [X(0.68), y - 0.15 * s], [X(0.55), y]], fur),
    p.circle(X(0.12), y - 0.42 * s, 0.2 * s, { fill: C.walnut, stroke: C.ink, strokeWidth: 0.02 * s }), wheel(p, X(0.12), y - 0.42 * s, 0.15 * s, 9, { fill: C.mint, spokes: 0 }),
    [-1, 1].map((e) => p.poly([[X(-0.15 + e * 0.38), y - 1.2 * s], [X(-0.15 + e * 0.36), y - 1.62 * s], [X(-0.15 + e * 0.08), y - 1.4 * s]], fur)),
    p.ellipse(X(-0.15), y - 1.1 * s, 0.45 * s, 0.38 * s, fur),
    [-0.17, 0.17].map((e) => [p.circle(X(-0.15 + e), y - 1.13 * s, 0.125 * s, { fill: '#d6fff0', stroke: C.ink, strokeWidth: 0.03 * s }), p.ellipse(X(-0.17 + e), y - 1.13 * s, 0.035 * s, 0.09 * s, { fill: C.ink })]),
    p.poly([[X(-0.2), y - 0.97 * s], [X(-0.1), y - 0.97 * s], [X(-0.15), y - 0.91 * s]], { fill: C.rust }), p.curve([[X(-0.27), y - 0.86 * s], [X(-0.2), y - 0.83 * s], [X(-0.15), y - 0.9 * s], [X(-0.1), y - 0.83 * s], [X(-0.03), y - 0.86 * s]], { stroke: C.ink, strokeWidth: 0.025 * s }),
    [-0.32, 0.02].map((d) => p.ellipse(X(d), y - 0.03 * s, 0.17 * s, 0.09 * s, fur)),
  ];
}
function girl(p, x, y, s) { // the clockmaker, from the waist up: goggles on her cap, a spanner in her hand
  const o = { stroke: C.ink, strokeWidth: 0.03 * s, strokeLinejoin: 'round' };
  const skin = '#e9b184';
  return [
    p.blob([[x - 0.42 * s, y - 0.95 * s], [x - 0.62 * s, y - 0.5 * s], [x - 0.5 * s, y - 0.12 * s], [x - 0.2 * s, y - 0.5 * s]], { fill: C.rust, ...o }), p.blob([[x + 0.42 * s, y - 0.95 * s], [x + 0.6 * s, y - 0.5 * s], [x + 0.46 * s, y - 0.12 * s], [x + 0.2 * s, y - 0.5 * s]], { fill: C.rust, ...o }),
    p.poly([[x - 0.62 * s, y + 0.75 * s], [x - 0.5 * s, y + 0.02 * s], [x - 0.15 * s, y - 0.14 * s], [x + 0.15 * s, y - 0.14 * s], [x + 0.5 * s, y + 0.02 * s], [x + 0.62 * s, y + 0.75 * s]], { fill: C.cream, ...o }),
    p.poly([[x - 0.34 * s, y + 0.75 * s], [x - 0.3 * s, y + 0.2 * s], [x + 0.3 * s, y + 0.2 * s], [x + 0.34 * s, y + 0.75 * s]], { fill: C.teal, ...o }), [-0.28, 0.28].map((d) => p.line([[x + d * s, y + 0.22 * s], [x + d * 0.8 * s, y - 0.1 * s]], { stroke: C.teal, strokeWidth: 0.1 * s })), wheel(p, x, y + 0.42 * s, 0.13 * s, 9, { spokes: 0 }),
    p.rect(x - 0.1 * s, y - 0.3 * s, 0.2 * s, 0.22 * s, { fill: skin, ...o }),
    p.ellipse(x, y - 0.62 * s, 0.36 * s, 0.4 * s, { fill: skin, ...o }),
    p.blob([[x - 0.38 * s, y - 0.62 * s], [x - 0.3 * s, y - 0.92 * s], [x + 0.1 * s, y - 0.86 * s], [x + 0.36 * s, y - 0.6 * s], [x + 0.4 * s, y - 0.95 * s], [x, y - 1.15 * s], [x - 0.42 * s, y - 0.95 * s]], { fill: C.rust, ...o }),
    p.blob([[x - 0.46 * s, y - 0.92 * s], [x - 0.36 * s, y - 1.2 * s], [x, y - 1.32 * s], [x + 0.36 * s, y - 1.2 * s], [x + 0.46 * s, y - 0.92 * s], [x, y - 1.0 * s]], { fill: C.walnut, ...o }),
    [-0.17, 0.17].map((d) => [p.circle(x + d * s, y - 1.03 * s, 0.15 * s, { fill: C.brass, ...o }), p.circle(x + d * s, y - 1.03 * s, 0.1 * s, { fill: C.mint }), p.circle(x + (d - 0.03) * s, y - 1.06 * s, 0.03 * s, { fill: '#fff' })]),
    [-0.14, 0.14].map((d) => [p.ellipse(x + d * s, y - 0.6 * s, 0.055 * s, 0.08 * s, { fill: C.ink }), p.circle(x + (d + 0.02) * s, y - 0.63 * s, 0.02 * s, { fill: '#fff' }), p.circle(x + d * 1.6 * s, y - 0.47 * s, 0.055 * s, { fill: C.copper, opacity: 0.55 })]),
    p.curve([[x - 0.12 * s, y - 0.42 * s], [x, y - 0.35 * s], [x + 0.12 * s, y - 0.42 * s]], { stroke: C.ink, strokeWidth: 0.03 * s }),
    p.g({ transform: `rotate(24 ${x + 0.72 * s} ${y})` }, [p.rect(x + 0.66 * s, y - 0.75 * s, 0.13 * s, 1.0 * s, { rx: 0.04 * s, fill: C.steel, ...o }), p.poly([[x + 0.56 * s, y - 1.02 * s], [x + 0.66 * s, y - 1.02 * s], [x + 0.66 * s, y - 0.86 * s], [x + 0.79 * s, y - 0.86 * s], [x + 0.79 * s, y - 1.02 * s], [x + 0.89 * s, y - 1.02 * s], [x + 0.89 * s, y - 0.76 * s], [x + 0.56 * s, y - 0.76 * s]], { fill: C.steel, ...o })]),
    p.line([[x + 0.5 * s, y + 0.1 * s], [x + 0.72 * s, y + 0.05 * s]], { stroke: C.ink, strokeWidth: 0.27 * s, strokeLinecap: 'round' }), p.line([[x + 0.48 * s, y + 0.1 * s], [x + 0.72 * s, y + 0.05 * s]], { stroke: C.cream, strokeWidth: 0.2 * s, strokeLinecap: 'round' }), p.circle(x + 0.78 * s, y - 0.02 * s, 0.12 * s, { fill: skin, ...o }),
  ];
}
const tram = (p, x, y, s) => [
  p.rect(x - s, y - s * 0.9, 2 * s, s * 0.75, { rx: s * 0.1, fill: C.mint, stroke: C.ink, strokeWidth: s * 0.04 }), p.rect(x - s, y - s * 0.42, 2 * s, s * 0.12, { fill: C.gold }), p.rect(x - s * 1.08, y - s * 1.04, s * 2.16, s * 0.17, { rx: s * 0.08, fill: C.rust, stroke: C.ink, strokeWidth: s * 0.04 }),
  [-0.84, -0.42, 0, 0.42].map((d) => p.rect(x + d * s, y - s * 0.8, s * 0.34, s * 0.32, { rx: s * 0.05, fill: C.gold, stroke: C.ink, strokeWidth: s * 0.03 })), [-0.55, 0.55].map((d) => wheel(p, x + d * s, y - s * 0.08, s * 0.24, 10, { fill: C.copper, spokes: 4 })),
  p.rect(x + s * 0.55, y - s * 1.5, s * 0.2, s * 0.48, { fill: C.copper, stroke: C.ink, strokeWidth: s * 0.04 }), [[0.5, 1.7, 0.18], [0.2, 1.95, 0.24], [-0.25, 2.1, 0.3]].map(([dx, dy, q]) => p.circle(x + dx * s, y - dy * s, q * s, { fill: C.cream, opacity: 0.75 })),
];

const airship = (p, s) => [
  p.ellipse(0, 0, s, s * 0.42, { fill: C.copper, stroke: C.ink, strokeWidth: s * 0.04 }), p.ellipse(0, -s * 0.05, s * 0.98, s * 0.2, { fill: C.brass, opacity: 0.8 }), [-0.5, 0, 0.5].map((d) => p.ellipse(d * s, 0, s * 0.07, s * 0.41 * Math.sqrt(1 - d * d), { fill: 'none', stroke: C.ink, strokeWidth: s * 0.025 })),
  p.poly([[-s * 0.8, 0], [-s * 1.2, -s * 0.35], [-s * 1.12, 0], [-s * 1.2, s * 0.35]], { fill: C.mint, stroke: C.ink, strokeWidth: s * 0.035 }),
  p.rect(-s * 0.3, s * 0.48, s * 0.62, s * 0.2, { rx: s * 0.06, fill: C.walnut, stroke: C.gold, strokeWidth: s * 0.03 }), [-0.18, 0, 0.18].map((d) => p.circle(d * s, s * 0.58, s * 0.05, { fill: C.gold })), [-0.22, 0.22].map((d) => p.line([[d * s, s * 0.38], [d * s, s * 0.5]], { stroke: C.ink, strokeWidth: s * 0.03 })),
];

function paintBackglass() {
  const p = kit();
  const r = rng(5);
  const town = (y, scale, colors, roofs, lit) => { const out = []; for (let x = -20; x < 1040;) { const w = (44 + r() * 34) * scale; out.push(house(p, x, y, w, (60 + r() * 110) * scale, -1, { fill: colors[Math.floor(r() * colors.length)], roof: roofs[Math.floor(r() * roofs.length)], lit, r })); x += w * 1.04; } return out; };
  const [cx, cy] = [512, 262];
  return backglass([...defs(p), p.lin('dusk', [[0, '#0b2d33'], [0.35, '#1e655f'], [0.55, '#e08f45'], [0.72, '#7a3b20'], [1, '#1c0f08']]), p.lin('stone', [[0, '#5c3419'], [0.4, '#c07a48'], [0.6, '#b06a3c'], [1, '#4a2814']], { x2: 1, y2: 0 })], [
    p.rect(0, 0, 1024, 660, { fill: 'url(#dusk)' }), p.stars(r, 90, [0, 0, 1024, 200], { color: '#fff3d6', min: 1, max: 3 }),
    p.rays(cx, cy, 700, 24, { fill: '#ffd27a', opacity: 0.1 }, 4),
    wheel(p, 130, 250, 150, 26, { fill: '#2f7a70', dark: '#1b4f4c', op: 0.55 }), wheel(p, 905, 240, 165, 28, { fill: '#2f7a70', dark: '#1b4f4c', op: 0.55, spokes: 6, turn: 0.4 }), wheel(p, 735, 330, 80, 16, { fill: '#3d9080', dark: '#1b4f4c', op: 0.5, spokes: 4 }), wheel(p, 292, 330, 82, 16, { fill: '#3d9080', dark: '#1b4f4c', op: 0.5, spokes: 4 }),
    town(420, 0.8, ['#4f7a70', '#6f5a48', '#5d6d68'], ['#25534b', '#5a2d1c'], 0.5), p.rect(0, 300, 1024, 90, { fill: C.glow, opacity: 0.16, filter: 'url(#soft)' }),
    town(470, 1, ['#b8774a', '#8a5c3c', '#cf9a5c', '#6f8d80'], ['#2c6a5c', '#7d3a22', '#39454b'], 0.8),
    p.g({ transform: 'translate(706 150)' }, airship(p, 62)), p.g({ transform: 'translate(330 186)' }, airship(p, 34)),
    // the tower
    p.circle(cx, cy, 235, { fill: 'url(#halo)' }),
    p.poly([[cx - 88, 500], [cx - 80, 330], [cx + 80, 330], [cx + 88, 500]], { fill: 'url(#stone)', stroke: C.ink, strokeWidth: 5 }), p.rect(cx - 112, 372, 224, 16, { rx: 5, fill: C.brass, stroke: C.ink, strokeWidth: 4 }),
    p.poly([[cx - 120, 178], [cx + 120, 178], [cx + 62, 118], [cx + 16, 84], [cx - 16, 84], [cx - 62, 118]], { fill: '#58ab92', stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' }), [-70, -35, 0, 35, 70].map((d) => p.line([[cx + d * 1.5, 176], [cx + d * 0.24, 86]], { stroke: C.ink, strokeWidth: 2.5, opacity: 0.5 })),
    face(p, cx, cy, 104, 0.985, 0.915),
    [-1, 1].map((d) => [p.rect(cx + d * 136 - 12, 210, 24, 190, { rx: 10, fill: C.copper, stroke: C.ink, strokeWidth: 4 }), p.rect(cx + d * 136 - 17, 300, 34, 14, { rx: 5, fill: C.brass, stroke: C.ink, strokeWidth: 3 }), [[0, 0, 20], [d * 14, -28, 27], [d * 40, -52, 33]].map(([dx, dy, q]) => p.circle(cx + d * 136 + dx, 192 + dy, q, { fill: '#fdf0d6', opacity: 0.55 }))]),
    wheel(p, 372, 352, 58, 16, { fill: C.copper, dark: '#5a2d17' }), wheel(p, 655, 350, 62, 17, { fill: C.copper, dark: '#5a2d17', turn: 0.5 }), wheel(p, 742, 396, 42, 12, { fill: C.brass, dark: '#5a2d17', spokes: 4 }), wheel(p, 288, 398, 44, 12, { fill: C.brass, dark: '#5a2d17', spokes: 4 }),
    girl(p, 170, 330, 165), cat(p, 836, 392, 150),
    p.rect(0, 440, 1024, 220, { fill: C.ink, opacity: 0.55 }),
    title(p, 'CLOCKWORK', 258, 66, 64, { fill: C.gold, stroke: C.ink, font: FONT, glow: '#ff8a1f', spacing: 2 }), title(p, 'CITY', 790, 66, 92, { fill: '#b9f2de', stroke: C.ink, font: FONT, glow: '#1fa384', spacing: 10 }),
  ]);
}

function chapters() {
  const p = kit();
  const scene = (sky, body, extra = []) => picture([...defs(p), p.lin('bg', sky), ...extra], [p.rect(0, 0, 256, 256, { fill: 'url(#bg)' }), body]);
  const roofs = (y, r) => Array.from({ length: 6 }, (_, i) => house(p, i * 44 - 4, y, 42, 40 + r() * 46, -1, { fill: ['#4f7a70', '#7d5a3c', '#8a5c3c'][i % 3], roof: ['#25534b', '#7d3a22'][i % 2], r }));
  const night = [[0, '#0b2d33'], [0.6, '#2a7268'], [1, '#c98a4a']];
  const warm = [[0, '#4a2514'], [1, '#b8642f']];
  return {
    lamps: scene(night, [roofs(256, rng(3)), p.circle(128, 88, 100, { fill: 'url(#halo)' }), p.rect(120, 118, 16, 138, { fill: C.ink }), p.rect(104, 214, 48, 42, { rx: 8, fill: C.ink }), p.poly([[92, 56], [164, 56], [150, 122], [106, 122]], { fill: C.gold, stroke: C.ink, strokeWidth: 8, strokeLinejoin: 'round' }), p.poly([[80, 58], [176, 58], [140, 22], [116, 22]], { fill: C.mint, stroke: C.ink, strokeWidth: 7, strokeLinejoin: 'round' }), p.circle(128, 16, 8, { fill: C.brass, stroke: C.ink, strokeWidth: 5 }), p.blob([[128, 66], [142, 92], [128, 112], [114, 92]], { fill: C.rust })]),
    pendulum: scene(warm, [wheel(p, 128, 8, 78, 20, { fill: C.copper, dark: '#5a2d17' }), [-34, 34].map((a) => p.g({ transform: `rotate(${a} 128 10)`, opacity: 0.3 }, [p.rect(122, 10, 12, 150, { fill: C.gold }), p.circle(128, 182, 40, { fill: C.gold })])), p.rect(120, 10, 16, 150, { fill: C.brass, stroke: C.ink, strokeWidth: 5 }), p.circle(128, 184, 50, { fill: C.brass, stroke: C.ink, strokeWidth: 7 }), p.circle(128, 184, 34, { fill: 'none', stroke: C.cream, strokeWidth: 5 }), p.star(128, 184, 24, { fill: C.rust, stroke: C.ink, strokeWidth: 3 }, 8, 0.5)]),
    tram: scene(night, [p.circle(204, 46, 24, { fill: C.cream }), roofs(200, rng(8)), p.rect(0, 200, 256, 56, { fill: C.walnut }), p.line([[0, 214], [256, 214]], { stroke: C.steel, strokeWidth: 6 }), tram(p, 128, 216, 88)]),
    gears: scene(warm, [p.rays(128, 128, 200, 14, { fill: C.gold, opacity: 0.25 }), wheel(p, 84, 158, 74, 16, { fill: C.brass, dark: '#5a2d17' }), wheel(p, 183, 78, 58, 13, { fill: C.mint, dark: C.teal, turn: 0.4 }), wheel(p, 200, 196, 44, 10, { fill: C.copper, dark: '#5a2d17', spokes: 4, turn: 0.2 })]),
    cuckoo: scene(night, [p.poly([[128, 18], [236, 108], [214, 128], [42, 128], [20, 108]], { fill: C.mint, stroke: C.ink, strokeWidth: 7, strokeLinejoin: 'round' }), p.rect(48, 118, 160, 138, { fill: '#7d4a28', stroke: C.ink, strokeWidth: 7 }), p.circle(128, 206, 34, { fill: C.cream, stroke: C.ink, strokeWidth: 6 }), p.line([[128, 206], [128, 184]], { stroke: C.ink, strokeWidth: 6 }), p.line([[128, 206], [146, 214]], { stroke: C.ink, strokeWidth: 6 }), p.circle(128, 96, 36, { fill: C.ink }), p.ellipse(128, 112, 38, 32, { fill: C.gold, stroke: C.ink, strokeWidth: 5 }), p.circle(128, 78, 27, { fill: C.gold, stroke: C.ink, strokeWidth: 5 }), p.poly([[116, 84], [140, 84], [128, 108]], { fill: C.rust, stroke: C.ink, strokeWidth: 4 }), [-11, 11].map((d) => p.circle(128 + d, 72, 5, { fill: C.ink }))]),
    thirteen: scene([[0, '#06201f'], [0.6, '#12675a'], [1, '#5fc4aa']], [p.rays(128, 128, 200, 13, { fill: '#b9f2de', opacity: 0.3 }), p.circle(128, 128, 106, { fill: C.copper, stroke: C.ink, strokeWidth: 7 }), p.circle(128, 128, 88, { fill: 'url(#enamel)', stroke: C.ink, strokeWidth: 5 }), Array.from({ length: 13 }, (_, i) => { const a = (i * TAU) / 13; return p.circle(128 + 72 * Math.sin(a), 128 - 72 * Math.cos(a), i ? 6 : 10, { fill: i ? C.walnut : C.rust }); }), p.text(128, 122, '13', { size: 92, font: FONT, weight: 900, fill: C.rust, stroke: C.ink, strokeWidth: 7, paintOrder: 'stroke' }), p.curve([[196, 44], [128, 8], [58, 44]], { stroke: C.gold, strokeWidth: 9 }), p.poly([[36, 62], [72, 52], [50, 26]], { fill: C.gold, stroke: C.ink, strokeWidth: 4 })]),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
