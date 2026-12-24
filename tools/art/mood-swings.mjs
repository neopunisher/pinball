// Art for Mood Swings: our own set of emoji, cut out like stickers. The playfield is one big face
// (its eyes and nose are bumpers, its teeth are drop targets) in the middle of a group chat.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  navy: '#0b1f66', blue: '#1f5fff', deep: '#12349a', sky: '#5ad1ff', ink: '#4a2a0c',
  sun: '#ffd21f', gold: '#ff9d1a', pink: '#ff4d8d', blush: '#ff8f6b', red: '#e8263a', maroon: '#7d1230', tongue: '#ff7a94',
  tear: '#4db8ff', white: '#ffffff', brown: '#8a5230', brownDk: '#5f3419', violet: '#8b5cff', green: '#38c96b',
};
const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
const n2 = (v) => Math.round(v * 100) / 100;
const P = kit();
const path = (d, a) => P.el('path', { d, ...a });
const put = (x, y, s, rot, ...body) => `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${rot}) scale(${s})">${body.flat(9).join('')}</g>`;
const stroke = (d, w = 6, color = C.ink) => path(d, { fill: 'none', stroke: color, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' });
// a sticker: the outline once in white and fat, then the drawing on top
const sticker = (d, a, w = 9) => [path(d, { fill: C.white, stroke: C.white, strokeWidth: w, strokeLinejoin: 'round' }), path(d, a)];

// ---- shapes, about 100 units across, centred on (0,0) ----
const DISC = 'M-50,0 A50,50 0 0 1 50,0 A50,50 0 0 1 -50,0Z';
const HEART = 'M0,42 C-70,-4 -46,-52 0,-24 C46,-52 70,-4 0,42Z';
const heart = (fill = C.pink) => [...sticker(HEART, { fill }), P.ellipse(-22, -18, 9, 6, { fill: C.white, opacity: 0.6 }, 35)];
const starPath = (r, inner = 0.48) => 'M' + Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const q = i % 2 ? r * inner : r;
  return `${n2(Math.cos(a) * q)},${n2(Math.sin(a) * q)}`;
}).join('L') + 'Z';
const star = (fill = C.sun) => sticker(starPath(48), { fill, stroke: fill, strokeWidth: 5, strokeLinejoin: 'round' }, 14);
const BOLT = 'M10,-50 L-28,8 L-4,8 L-12,50 L30,-12 L5,-12 L24,-50Z';
const bolt = () => sticker(BOLT, { fill: C.sun });
const FLAME = 'M2,-52 C8,-28 40,-16 36,16 C34,40 16,50 0,50 C-20,50 -36,36 -35,14 C-34,0 -26,-6 -24,-20 C-14,-14 -12,-8 -11,-2 C0,-14 6,-32 2,-52Z';
const fire = () => [...sticker(FLAME, { fill: '#ff5a1f' }), path('M3,-8 C8,8 22,12 20,28 C18,42 8,46 0,46 C-12,46 -20,38 -19,26 C-18,16 -10,14 -9,6 C-2,8 4,2 3,-8Z', { fill: C.sun })];
const THUMB = 'M-14,-8 C-2,-18 0,-30 0,-44 C12,-52 22,-38 16,-14 L36,-14 C46,-14 48,-2 40,2 C48,6 46,18 38,18 C44,24 40,34 32,33 C34,42 28,46 20,46 L-6,46 C-10,46 -12,44 -14,42Z';
const thumb = (fill = C.sun) => [
  ...sticker(THUMB, { fill }),
  stroke('M22,2 L38,2 M22,18 L36,18 M20,33 L31,33', 4, C.gold),
  ...sticker('M-42,-12 L-20,-12 L-20,48 L-42,48Z', { fill: C.blue, stroke: C.blue, strokeWidth: 4, strokeLinejoin: 'round' }),
];
const BUBBLE = 'M-46,-34 Q-50,-40 -40,-40 L40,-40 Q50,-40 50,-30 L50,14 Q50,24 40,24 L-10,24 L-32,44 L-28,24 L-40,24 Q-50,24 -50,14 L-50,-30Z';
const POOP = 'M4,-50 C14,-40 24,-34 18,-20 C34,-18 36,-2 28,4 C46,6 50,24 42,34 C36,44 20,46 0,46 C-20,46 -36,44 -42,34 C-50,24 -46,6 -28,4 C-36,-4 -32,-18 -18,-20 C-14,-34 4,-34 4,-50Z';
const poop = () => [
  ...sticker(POOP, { fill: C.brown }),
  stroke('M-26,6 Q0,16 28,4 M-16,-18 Q2,-12 18,-20', 4, C.brownDk),
  [-13, 13].map((x) => [P.ellipse(x, 4, 8.5, 10.5, { fill: C.white }), P.ellipse(x + 1, 6, 4, 5.5, { fill: C.ink })]),
  path('M-18,23 Q0,29 18,23 Q14,40 0,40 Q-14,40 -18,23Z', { fill: C.white }),
];

// ---- faces: only the features, so the balls can use them too ----
const dots = (dx = 17) => [-dx, dx].map((x) => [P.ellipse(x, -12, 6.5, 10, { fill: C.ink }), P.ellipse(x - 2, -16, 2, 3, { fill: C.white })]);
const happy = (x) => stroke(`M${x - 11},-7 Q${x},-25 ${x + 11},-7`, 6);
const laugh = () => [
  path('M-31,7 Q0,14 31,7 Q29,39 0,39 Q-29,39 -31,7Z', { fill: C.maroon }),
  path('M-29.5,8.5 Q0,14.5 29.5,8.5 L27.5,17 Q0,22 -27.5,17Z', { fill: C.white }),
  path('M-17,33 Q0,21 17,33 Q9,38.5 0,38.5 Q-9,38.5 -17,33Z', { fill: C.tongue }),
];
const cheeks = () => [-34, 34].map((x) => P.ellipse(x, 6, 8, 5, { fill: C.blush, opacity: 0.6 }));
const spiral = (x, y, r) => stroke('M' + Array.from({ length: 34 }, (_, i) => `${n2(x + Math.cos(i * 0.42) * i * (r / 33))},${n2(y + Math.sin(i * 0.42) * i * (r / 33))}`).join('L'), 3.6);
const drop = (x, y, s, rot) => put(x, y, s, rot, path('M0,-20 C10,-4 14,2 14,9 A14,14 0 0 1 -14,9 C-14,2 -10,-4 0,-20Z', { fill: C.tear, stroke: C.white, strokeWidth: 3 }));
const shades = () => [
  path('M-41,-24 L41,-24 L40,-14 Q38,6 22,6 Q8,6 5,-12 L-5,-12 Q-8,6 -22,6 Q-38,6 -40,-14Z', { fill: '#14161f', stroke: '#14161f', strokeWidth: 3, strokeLinejoin: 'round' }),
  path('M-34,-19 L-22,-19 L-31,-3 Q-36,-8 -34,-19Z M12,-19 L24,-19 L15,-3 Q10,-8 12,-19Z', { fill: C.sky, opacity: 0.7 }),
];
const FEATURES = {
  grin: () => [dots(), laugh(), cheeks()],
  joy: () => [happy(-18), happy(18), laugh()],
  love: () => [put(-19, -13, 0.36, 0, path(HEART, { fill: C.red })), put(19, -13, 0.36, 0, path(HEART, { fill: C.red })), laugh()],
  cool: () => [shades(), stroke('M-14,24 Q8,30 22,16', 6)],
  wink: () => [P.ellipse(-17, -12, 6.5, 10, { fill: C.ink }), happy(18), stroke('M-24,10 Q0,28 24,10', 6), path('M-4,20 L16,16 Q20,38 8,38 Q-3,38 -4,20Z', { fill: C.tongue, stroke: C.ink, strokeWidth: 3 })],
  blown: () => [[-17, 17].map((x) => [P.circle(x, -8, 11, { fill: C.white, stroke: C.ink, strokeWidth: 2.5 }), P.circle(x, -8, 4, { fill: C.ink })]), P.ellipse(0, 24, 10, 12, { fill: C.maroon })],
  angry: () => [[-17, 17].map((x) => P.ellipse(x, -3, 6, 8, { fill: C.ink })), stroke('M-31,-20 L-8,-10 M31,-20 L8,-10', 6.5), stroke('M-20,28 Q0,10 20,28', 6.5)],
  dizzy: () => [spiral(-18, -11, 13), spiral(18, -11, 13), stroke('M-24,20 Q-16,10 -8,20 T8,20 T24,20', 5.5)],
  star: () => [put(-19, -12, 0.36, 0, path(starPath(48), { fill: C.white })), put(19, -12, 0.36, 0, path(starPath(48), { fill: C.white })), laugh()],
  party: () => [happy(-18), happy(18), path('M-6,14 L6,14 L6,24 L-6,24Z', { fill: C.maroon }), path('M5,14 L46,6 Q56,8 54,18 Q50,26 43,20 L5,24Z', { fill: C.pink }), stroke('M16,13 L18,22 M28,10 L30,21', 3, C.white)],
  cry: () => [stroke('M-28,-14 Q-18,-4 -8,-14 M28,-14 Q18,-4 8,-14', 6), path('M-25,-6 L-12,-6 L-12,38 Q-19,42 -25,34Z M25,-6 L12,-6 L12,38 Q19,42 25,34Z', { fill: C.tear }), P.ellipse(0, 22, 11, 12, { fill: C.maroon })],
  sleep: () => [stroke('M-28,-12 Q-18,-3 -8,-12 M28,-12 Q18,-3 8,-12', 5.5), P.ellipse(2, 20, 7, 8, { fill: C.maroon })],
};
const EXTRAS = {
  joy: () => [drop(-42, 6, 0.85, 38), drop(42, 6, 0.85, -38)],
  blown: () => [
    path('M-46,-24 L-30,-32 L-18,-22 L-4,-34 L10,-22 L24,-33 L46,-24 L46,-62 L-46,-62Z', { fill: '#ff5a1f' }),
    [[-28, -60, 17], [28, -60, 17], [0, -70, 22], [-14, -52, 14], [14, -52, 14]].map(([x, y, r]) => P.circle(x, y, r, { fill: '#ffb36b' })),
    [[-22, -64, 9], [6, -76, 10], [26, -64, 8]].map(([x, y, r]) => P.circle(x, y, r, { fill: '#ffe0b8' })),
  ],
  party: () => [
    put(-14, -46, 1, -18, path('M-24,6 L0,-50 L24,6 Q0,14 -24,6Z', { fill: C.violet, stroke: C.white, strokeWidth: 3.5, strokeLinejoin: 'round' }), stroke('M-14,-14 L10,-26 M-20,2 L18,-10', 5, C.sky), P.circle(0, -50, 7, { fill: C.pink })),
    [[52, -34, C.pink], [40, -52, C.sky], [58, -10, C.green], [-56, 22, C.sky], [-54, -30, C.pink], [50, 40, C.sun]].map(([x, y, c], i) => put(x, y, 1, i * 37, P.rect(-4, -2.5, 8, 5, { fill: c }))),
  ],
  sleep: () => [P.text(44, -34, 'Z', { size: 28, font: FONT, fill: C.white }), P.text(62, -56, 'Z', { size: 20, font: FONT, fill: C.white })],
};
/** a whole sticker face */
const face = (mood) => [
  ...sticker(DISC, { fill: mood === 'angry' ? 'url(#msRed)' : 'url(#msSun)' }),
  FEATURES[mood](),
  EXTRAS[mood]?.() || '',
];
const bubble = (fill, ...body) => [path(BUBBLE, { fill }), body];

const DEFS = (p) => [
  p.rad('msSun', [[0, '#ffe352'], [0.7, C.sun], [1, C.gold]], { cx: 0.42, cy: 0.34, r: 0.7 }),
  p.rad('msRed', [[0, '#ff8a5a'], [0.7, '#f0392e'], [1, '#b81828']], { cx: 0.42, cy: 0.7, r: 0.75 }),
  p.blur('titleGlow', 9),
];

function paintPlayfield(ctx) {
  const k = kit(108);
  const rand = rng(21);
  const at = (x, y, s, rot, ...body) => put(x, k.Y(y), s, rot, ...body); // sprites are in picture units, 100 across
  const cx = 26;
  const cy = 68;

  // the chat scrolling by behind everything
  const chat = [];
  for (let row = 0; row < 12; row++) for (let col = 0; col < 5; col++) chat.push(at(3 + col * 12 + (row % 2) * 6, 6 + row * 9, 0.05 + rand() * 0.025, 0, `<g transform="scale(${(row + col) % 2 ? 1 : -1} 1)">${path(BUBBLE, { fill: C.white, opacity: n2(0.035 + rand() * 0.045) })}</g>`));

  // the big face is a deeper yellow than the balls, so they show up on it
  // the smile: gum line under the teeth, dark mouth inside, tongue lolling round the hole
  const smile = (r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [26 + r * Math.cos(a), 71 + r * Math.sin(a)];
  });
  const lip = [[36.6, 61.8], [31.5, 63.1], [26, 63.6], [20.5, 63.1], [15.4, 61.8]];
  const eye = (x) => [
    k.circle(x, 74.5, 4.7, { fill: C.gold, opacity: 0.55 }),
    k.circle(x, 74.5, 4.1, { fill: C.white }),
    k.circle(x, 74.5, 4.1, { fill: 'none', stroke: C.ink, strokeWidth: 0.35 }),
  ];

  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#msSky)' }),
    chat,
    k.rays(cx, cy, 60, 18, { fill: C.sky, opacity: 0.07 }, 5),
    // under the ramp and round the arch
    at(8.2, 92.4, 0.07, -14, face('sleep')),
    at(44.6, 91.6, 0.07, 12, face('star')),
    at(26, 102.6, 0.062, 0, heart()),
    at(17, 102.4, 0.045, -12, star()),
    at(35, 102.4, 0.045, 12, star()),
    at(11.4, 84.5, 0.045, -16, bolt()),
    at(41.4, 82.5, 0.05, 14, fire()),
    // the face
    k.circle(cx, cy, 16.9, { fill: C.navy, opacity: 0.35 }),
    k.circle(cx, cy, 16.3, { fill: '#eeeef2' }),
    k.circle(cx, cy, 15.5, { fill: 'url(#msFace)' }),
    k.ellipse(20, 80.6, 4.4, 1.3, { fill: C.white, opacity: 0.55 }, 24),
    k.ellipse(14.2, 66.6, 2.5, 1.7, { fill: C.blush, opacity: 0.75 }),
    k.ellipse(37.8, 66.6, 2.5, 1.7, { fill: C.blush, opacity: 0.75 }),
    eye(19.4),
    eye(32.6),
    k.circle(26, 67.5, 3, { fill: C.gold, opacity: 0.6 }),
    k.poly([...smile(15.1, 219, 321), ...lip], { fill: C.ink }),
    k.poly([...smile(14.5, 220, 320), ...lip.map(([x, y]) => [26 + (x - 26) * 0.96, y - 0.45])], { fill: C.maroon }),
    k.ellipse(26, 59.3, 5.2, 2.9, { fill: C.tongue }),
    k.line([[26, 62], [26, 61.6]], { stroke: C.maroon, strokeWidth: 0.25 }),
    // the way through: a gut from the mouth to the poop
    k.curve(ctx.table.ramps[0].path.slice(1).map(([x, y]) => [x, y]), { stroke: C.white, strokeWidth: 2.5, opacity: 0.85 }),
    k.curve(ctx.table.ramps[0].path.slice(1).map(([x, y]) => [x, y]), { stroke: C.tongue, strokeWidth: 1.8 }),
    k.star(40.2, 62, 4.6, { fill: C.sun }, 12, 0.7),
    k.star(40.2, 62, 3.6, { fill: C.pink }, 12, 0.72),
    // messages at either side
    at(11.4, 53.6, 0.075, 0, bubble(C.white, P.text(0, -8, 'LOL', { size: 40, font: FONT, fill: C.blue }))),
    at(9.6, 62.4, 0.052, -8, face('joy')),
    at(8, 43.2, 0.05, -10, thumb()),
    at(44.6, 42.2, 0.05, 10, `<g transform="scale(-1 1)">${thumb().flat(9).join('')}</g>`),
    // the heart magnet, behind the story ring
    at(26, 44.6, 0.14, 0, heart()),
    // down by the flippers
    k.circle(26, 25.8, 6, { fill: C.navy, opacity: 0.45 }),
    k.rays(26, 25.8, 6, 12, { fill: C.sky, opacity: 0.25 }),
    at(15.8, 31.8, 0.055, -12, face('wink')),
    at(36.8, 31, 0.055, 12, face('cool')),
    at(17.6, 23.8, 0.05, -10, face('angry')),
    at(34.4, 23.8, 0.05, 10, face('love')),
    at(4.4, 16, 0.045, -14, poop()),
    at(47.6, 16, 0.045, 12, face('cry')),
    k.rect(52, 0, 4, 108, { fill: C.navy, opacity: 0.55 }),
  ];
  const say = (x, y, str, size) => {
    const w = str.length * size * 0.68 + size * 1.2;
    return k.rect(x - w / 2, y - size * 0.82, w, size * 1.65, { rx: n2(size * 0.82), fill: C.navy, opacity: 0.8 }) + k.text(x, y, str, { size, fill: C.white, font: FONT, spacing: 0.06 });
  };
  return playfield({
    ...ctx,
    // the face is drawn above, so the kit leaves its bumpers, teeth and mouth alone
    table: { ...ctx.table, bumpers: [], drops: [], holes: [] },
    defs: [
      ...DEFS(k),
      k.lin('msSky', [[0, '#1a3fd0'], [0.45, C.blue], [1, C.navy]]),
      k.rad('msFace', [[0, '#f2bb29'], [0.72, '#f2a71b'], [1, '#e8800b']], { cx: 0.44, cy: 0.36, r: 0.68 }),
    ],
    back,
    front: [say(33.8, 35.6, 'FEED THE FACE', 0.95)],
    style: { ink: C.white, accent: C.sun, accent2: C.pink, text: C.white, plate: C.navy, font: FONT },
    marks: { motto: 'IT HAS FEELINGS', how: ['FEED IT TO START A MOOD', '5 TEETH LINE UP THE NEXT'], shotMouth: { hide: true } },
  });
}

function paintBackglass() {
  const p = P;
  const rand = rng(8);
  const crowd = ['grin', 'cool', 'cry', 'love', 'wink', 'dizzy', 'joy', 'star', 'sleep', 'grin', 'cool', 'joy', 'wink'];
  const bubbles = [];
  for (let i = 0; i < 34; i++) bubbles.push(put(rand() * 1024, rand() * 380, 0.5 + rand() * 0.9, 0, `<g transform="scale(${i % 2 ? 1 : -1} 1)">${path(BUBBLE, { fill: C.white, opacity: n2(0.04 + rand() * 0.05) })}</g>`));
  // a playground swing: two ropes from the bar down to a seat, with someone on it
  const swing = (x, y, lean, mood) => `<g transform="rotate(${lean} ${x} ${y})">${[
    [-46, 46].map((d) => [p.line([[x + d, y], [x + d, y + 226]], { stroke: C.navy, strokeWidth: 9 }), p.line([[x + d, y], [x + d, y + 226]], { stroke: C.white, strokeWidth: 4 })]),
    p.rect(x - 60, y + 222, 120, 15, { rx: 7, fill: C.pink, stroke: C.navy, strokeWidth: 4 }),
    put(x, y + 168, 1.12, 0, face(mood)),
  ].flat(9).join('')}</g>`;
  return backglass(
    [...DEFS(p), p.lin('bgSky', [[0, '#0b1f66'], [0.55, C.blue], [1, C.navy]])],
    [
      p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
      p.rays(512, 190, 760, 22, { fill: C.sky, opacity: 0.1 }, 4),
      bubbles,
      // the crowd along the bottom, two rows deep
      crowd.map((m, i) => put(30 + i * 81, 334 + (i % 2) * 9, 0.62, (i % 3) * 9 - 9, face(m))),
      crowd.map((_, i) => put(-8 + i * 87, 384 + (i % 2) * 8, 0.68, 8 - (i % 3) * 8, face(crowd[(i * 5 + 3) % crowd.length]))),
      // the swings
      p.line([[36, 10], [988, 10]], { stroke: C.navy, strokeWidth: 20 }),
      p.line([[36, 10], [988, 10]], { stroke: C.sun, strokeWidth: 11 }),
      swing(150, 12, 13, 'joy'),
      swing(874, 12, -13, 'angry'),
      put(270, 262, 0.42, -12, heart()),
      put(752, 258, 0.46, 10, fire()),
      title(p, 'MOOD', 512, 98, 124, { fill: C.sun, stroke: C.navy, glow: C.sky, font: FONT, spacing: 8 }),
      title(p, 'SWINGS', 512, 214, 104, { fill: C.white, stroke: C.navy, glow: C.pink, font: FONT, spacing: 6 }),
    ],
  );
}

// ---- chapter pictures (256×256): also shown as dots on the display, so one bold face on dark ----
const card = (glow, ...body) => picture([...DEFS(P), P.rad('cardGlow', [[0, glow, 0.75], [1, glow, 0]])], [P.rect(0, 0, 256, 256, { fill: '#070f36' }), P.circle(128, 128, 150, { fill: 'url(#cardGlow)' }), body]);
const scatter = (list) => list.map(([x, y, s, rot, what]) => put(x, y, s, rot, what));

export function paint(ctx) {
  const out = {
    // under the table's lamps full white and yellow would glow instead of looking painted
    'art/playfield.svg': paintPlayfield(ctx).replaceAll('#ffffff', '#eeeef2').replaceAll(C.sun, '#f2c71d').replaceAll('#ffe352', '#f2d74e'),
    'art/backglass.svg': paintBackglass(),
    'art/chapters/tickled.svg': card(C.gold, put(128, 134, 1.95, -8, face('joy'))),
    'art/chapters/lovestruck.svg': card(C.pink, put(122, 140, 1.75, 6, face('love')), scatter([[214, 54, 0.6, 16, heart()], [40, 48, 0.45, -18, heart()], [222, 200, 0.4, -10, heart()]])),
    'art/chapters/blown.svg': card('#ff5a1f', put(128, 168, 1.62, 0, face('blown'))),
    'art/chapters/furious.svg': card(C.red, put(128, 138, 1.95, 0, face('angry')), scatter([[34, 50, 0.6, -14, fire()], [222, 50, 0.6, 14, fire()]])),
    'art/chapters/dizzy.svg': card(C.violet, put(128, 138, 1.9, 12, face('dizzy')), scatter([[44, 38, 0.4, 0, star()], [128, 20, 0.34, 20, star()], [212, 38, 0.4, 40, star()]])),
    'art/chapters/party.svg': card(C.sky, put(122, 156, 1.6, 0, face('party'))),
  };
  // the balls: features only (the renderer paints the ball yellow), cropped to the face
  for (const f of ctx.skin.materials.ball.faces) out[f] = ballFace(f.split('/').pop().replace('.svg', ''));
  return out;
}
const ballFace = (mood) => `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="-50 -50 100 100">${FEATURES[mood]().flat(9).join('')}</svg>\n`;
