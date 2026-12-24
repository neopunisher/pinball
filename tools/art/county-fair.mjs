// Art for County Fair: bone-white and pastel paint with red and gold, the fair at dusk, and a pig who has won.
import { backglass, kit, picture, playfield, rng, title } from './lib.mjs';

const C = { cream: '#f8eed6', bone: '#efe0bd', red: '#c9302c', gold: '#e2a93a', ink: '#5a2130', rose: '#f2a3a4', mint: '#8fcfb9', butter: '#f7d67e', sky: '#9cc7e4', plum: '#4a2c4f', blue: '#2f6fc0', deep: '#2a1838' };
const FONT = 'Rockwell, "Roboto Slab", Georgia, serif';
const TAU = Math.PI * 2;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const polar = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)];

/** A string of bulbs that sags from post to post. */
const bulbs = (k, a, b, sag, n, r, cord = C.ink) => {
  const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + sag * 4 * u * (1 - u)];
  return [k.line(range(17, (i) => at(i / 16)), { stroke: cord, strokeWidth: r * 0.35 }), range(n, (i) => { const [x, y] = at((i + 0.5) / n); return [k.circle(x, y, r * 2.4, { fill: '#ffd98a', opacity: 0.35 }), k.circle(x, y, r, { fill: '#fff3c9', stroke: C.gold, strokeWidth: r * 0.25 })]; })];
};
/** Pennants on a cord. */
const pennants = (k, a, b, sag, n, h, colors = [C.red, C.mint, C.butter, C.sky, C.rose]) => {
  const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + sag * 4 * u * (1 - u)];
  return [range(n, (i) => { const p = at(i / n + 0.1 / n); const q = at((i + 1) / n - 0.1 / n); return k.poly([p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + h]], { fill: colors[i % colors.length], stroke: C.ink, strokeWidth: Math.abs(h) * 0.05 }); }), k.line(range(17, (i) => at(i / 16)), { stroke: C.ink, strokeWidth: Math.abs(h) * 0.09 })];
};
/** A striped tent; u: which way is up (1 in table coordinates, -1 on a page). */
const tent = (k, x, y, w, h, u, [a, b], line = C.ink) => {
  const at = (px, py) => [x + px * w, y + py * h * u];
  const ln = { stroke: line, strokeWidth: w * 0.012, strokeLinejoin: 'round' };
  const n = 9;
  return [
    k.poly([at(-0.44, 0), at(0.44, 0), at(0.44, 0.45), at(-0.44, 0.45)], { fill: b, ...ln }),
    range(n, (i) => (i % 2 ? k.poly([at(-0.44 + (0.88 * i) / n, 0), at(-0.44 + (0.88 * (i + 1)) / n, 0), at(-0.44 + (0.88 * (i + 1)) / n, 0.45), at(-0.44 + (0.88 * i) / n, 0.45)], { fill: a, opacity: 0.85 }) : '')),
    k.poly([at(-0.1, 0), at(0.1, 0), at(0.02, 0.36), at(-0.02, 0.36)], { fill: C.deep }),
    k.poly([at(-0.54, 0.42), at(0.54, 0.42), at(0.03, 0.96), at(-0.03, 0.96)], { fill: b, ...ln }),
    range(n, (i) => (i % 2 ? '' : k.poly([at(-0.54 + (1.08 * i) / n, 0.42), at(-0.54 + (1.08 * (i + 1)) / n, 0.42), at(-0.03 + (0.06 * (i + 1)) / n, 0.95), at(-0.03 + (0.06 * i) / n, 0.95)], { fill: a }))),
    range(n, (i) => k.ellipse(...at(-0.48 + (1.08 * i) / n, 0.42), w * 0.06, h * 0.045, { fill: i % 2 ? b : a, ...ln })),
    k.poly([at(0, 1.18), at(0.16, 1.11), at(0, 1.04)], { fill: C.gold }), k.line([at(0, 0.94), at(0, 1.18)], { stroke: line, strokeWidth: w * 0.014 }),
  ];
};
const bigWheel = (k, x, y, r, { frame = C.red, spoke = C.cream, line = C.ink, foot = 1.32, u = 1, glow = true } = {}) => [
  k.poly([[x - r * 0.62, y - u * r * foot], [x - r * 0.5, y - u * r * foot], [x + r * 0.05, y], [x - r * 0.05, y]], { fill: spoke, stroke: line, strokeWidth: r * 0.012 }),
  k.poly([[x + r * 0.62, y - u * r * foot], [x + r * 0.5, y - u * r * foot], [x - r * 0.05, y], [x + r * 0.05, y]], { fill: spoke, stroke: line, strokeWidth: r * 0.012 }),
  range(12, (i) => k.line([[x, y], polar(x, y, r, (i / 12) * TAU)], { stroke: spoke, strokeWidth: r * 0.022 })),
  k.circle(x, y, r, { fill: 'none', stroke: line, strokeWidth: r * 0.075 }), k.circle(x, y, r, { fill: 'none', stroke: frame, strokeWidth: r * 0.055 }),
  k.circle(x, y, r * 0.66, { fill: 'none', stroke: spoke, strokeWidth: r * 0.025 }),
  k.star(x, y, r * 0.3, { fill: C.gold, stroke: line, strokeWidth: r * 0.015 }, 12, 0.6),
  range(24, (i) => { const [bx, by] = polar(x, y, r, ((i + 0.5) / 24) * TAU); return [glow ? k.circle(bx, by, r * 0.05, { fill: '#ffd98a', opacity: 0.45 }) : '', k.circle(bx, by, r * 0.022, { fill: '#fff6d8' })]; }),
  range(12, (i) => {
    const [bx, by] = polar(x, y, r, (i / 12) * TAU);
    const s = r * 0.115;
    return [k.poly([[bx - s, by - u * s * 0.9], [bx + s, by - u * s * 0.9], [bx + s * 0.75, by - u * s * 1.9], [bx - s * 0.75, by - u * s * 1.9]], { fill: [C.rose, C.mint, C.butter, C.sky][i % 4], stroke: line, strokeWidth: r * 0.012, strokeLinejoin: 'round' }), k.poly([[bx - s * 1.1, by - u * s * 0.35], [bx + s * 1.1, by - u * s * 0.35], [bx, by + u * s * 0.5]], { fill: i % 2 ? frame : C.cream, stroke: line, strokeWidth: r * 0.01 })];
  }),
];
const duck = (k, x, y, s, fill, line = C.ink, u = 1, way = 1) => {
  const P = (pts) => pts.map(([a, b]) => [x + a * s * way, y + b * s * u]);
  const ln = { stroke: line, strokeWidth: s * 0.07, strokeLinejoin: 'round' };
  return [k.blob(P([[-1.25, 0.75], [-0.9, 0.35], [-0.2, 0.42], [0.35, 0.6], [0.95, 0.2], [0.75, -0.5], [-0.5, -0.6], [-1.1, -0.1]]), { fill, ...ln }), k.circle(x + 0.62 * s * way, y + 0.95 * s * u, 0.52 * s, { fill, ...ln }), k.poly(P([[1.05, 1.1], [1.62, 0.88], [1.02, 0.72]]), { fill: '#f08a24', ...ln }), k.circle(x + 0.76 * s * way, y + 1.08 * s * u, 0.1 * s, { fill: line }), k.blob(P([[-0.7, 0.18], [-0.1, 0.22], [0.35, 0], [-0.1, -0.3], [-0.6, -0.2]]), { fill: '#fff', opacity: 0.45 })];
};
/** The ribbon a winner gets: pleats, a button and two tails. */
const rosette = (k, x, y, r, u = 1, { word = '1st', a = C.blue, b = '#6fa6e4', tails = true } = {}) => {
  const ln = { stroke: C.ink, strokeWidth: r * 0.025, strokeLinejoin: 'round' };
  const tail = (s) => [[x + s * r * 0.08, y - u * r * 0.5], [x + s * r * 0.62, y - u * r * 0.6], [x + s * r * 0.86, y - u * r * 2.1], [x + s * r * 0.55, y - u * r * 1.88], [x + s * r * 0.26, y - u * r * 2.2]];
  return [
    tails ? [k.poly(tail(-1), { fill: a, ...ln }), k.poly(tail(1), { fill: a, ...ln })] : '',
    range(20, (i) => { const c = polar(x, y, r * 0.86, (i / 20) * TAU); return k.circle(c[0], c[1], r * 0.17, { fill: i % 2 ? a : b, ...ln }); }),
    range(40, (i) => k.poly([[x, y], polar(x, y, r * 0.95, ((i - 0.5) / 40) * TAU), polar(x, y, r * 0.95, ((i + 0.5) / 40) * TAU)], { fill: i % 2 ? a : b })),
    k.circle(x, y, r * 0.63, { fill: C.gold, ...ln }), k.circle(x, y, r * 0.55, { fill: C.cream, ...ln }),
    word ? k.text(x, y, word, { size: r * 0.42, fill: a, font: FONT, weight: 900 }) : '',
  ];
};
/** The prize pig, looking out of the picture (page coordinates). */
const pig = (p, x, y, s) => {
  const P = (pts) => pts.map(([a, b]) => [x + a * s, y + b * s]);
  const ln = { stroke: C.ink, strokeWidth: s * 0.035, strokeLinejoin: 'round' };
  return [
    p.blob(P([[-1.15, 1.5], [-1.25, 0.6], [-0.7, 0.1], [0.7, 0.1], [1.25, 0.6], [1.15, 1.5]]), { fill: '#f4b0a8', ...ln }),
    p.blob(P([[-0.95, -0.55], [-1.22, -1.12], [-0.85, -1.2], [-0.35, -0.85]]), { fill: '#e98f8c', ...ln }), p.blob(P([[0.95, -0.55], [1.22, -1.12], [0.85, -1.2], [0.35, -0.85]]), { fill: '#e98f8c', ...ln }),
    p.ellipse(x, y - 0.12 * s, 1.02 * s, 0.88 * s, { fill: 'url(#pigSkin)', ...ln }),
    p.ellipse(x - 0.62 * s, y + 0.2 * s, 0.2 * s, 0.13 * s, { fill: '#ee7f80', opacity: 0.6 }), p.ellipse(x + 0.62 * s, y + 0.2 * s, 0.2 * s, 0.13 * s, { fill: '#ee7f80', opacity: 0.6 }),
    p.ellipse(x, y + 0.14 * s, 0.38 * s, 0.27 * s, { fill: '#f0948f', ...ln }), p.ellipse(x - 0.13 * s, y + 0.14 * s, 0.065 * s, 0.1 * s, { fill: C.ink }), p.ellipse(x + 0.13 * s, y + 0.14 * s, 0.065 * s, 0.1 * s, { fill: C.ink }),
    p.ellipse(x - 0.38 * s, y - 0.3 * s, 0.13 * s, 0.17 * s, { fill: '#fff', ...ln }), p.circle(x - 0.36 * s, y - 0.28 * s, 0.08 * s, { fill: C.ink }), p.circle(x - 0.33 * s, y - 0.32 * s, 0.03 * s, { fill: '#fff' }),
    p.curve(P([[0.22, -0.26], [0.38, -0.36], [0.54, -0.26]]), { stroke: C.ink, strokeWidth: 0.06 * s }),
    p.curve(P([[-0.34, 0.47], [0, 0.62], [0.34, 0.47]]), { stroke: C.ink, strokeWidth: 0.045 * s }),
    // a straw boater with a red band
    p.ellipse(x + 0.05 * s, y - 0.86 * s, 0.86 * s, 0.17 * s, { fill: '#f3d48a', ...ln }), p.poly(P([[-0.47, -0.9], [0.57, -0.9], [0.52, -1.32], [-0.42, -1.32]]), { fill: '#f7dfa0', ...ln }), p.poly(P([[-0.47, -0.9], [0.57, -0.9], [0.55, -1.06], [-0.45, -1.06]]), { fill: C.red, ...ln }),
  ];
};
const fireworks = (k, x, y, r, color, n = 18) => [k.circle(x, y, r * 1.1, { fill: color, opacity: 0.12 }), range(n, (i) => { const a = (i / n) * TAU; const e = r * (i % 2 ? 1 : 0.72); return [k.line([polar(x, y, r * 0.22, a), polar(x, y, e * 0.9, a)], { stroke: color, strokeWidth: r * 0.03, strokeLinecap: 'round', opacity: 0.85 }), k.circle(...polar(x, y, e, a), r * 0.045, { fill: '#fffbe8' })]; }), k.star(x, y, r * 0.16, { fill: '#fffbe8' }, 8, 0.4)];

function paintPlayfield(ctx) {
  const k = kit(108);
  const { table: T } = ctx;
  const at = (list, id) => T[list].find((x) => x.id === id);
  const D = T.discs[0];
  const rings = ['ringL', 'ringR'].map((id) => at('kickers', id));
  const diamonds = (x0, x1, y0, y1, a, b) => range(Math.ceil((y1 - y0) / 3), (j) => range(Math.ceil((x1 - x0) / 3), (i) => { const x = x0 + i * 3 + 1.5; const y = y0 + j * 3 + 1.5; return k.poly([[x - 1.5, y], [x, y + 1.5], [x + 1.5, y], [x, y - 1.5]], { fill: (i + j) % 2 ? a : b }); }));
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#pfDay)' }),
    // the lawn in front of the stalls: rays from the ribbon
    k.g({ clipPath: 'url(#lawn)' }, k.rays(26, 42, 70, 28, { fill: '#e6cf9c', opacity: 0.85 }, 4)),
    // dusk over the back of the fair
    k.g({ clipPath: 'url(#dusk)' }, [
      k.rect(0, 62, 56, 46, { fill: 'url(#pfSky)' }),
      k.stars(rng(8), 46, [1, 92, 51, 107], { color: '#fff4d0', min: 0.08, max: 0.26 }),
      k.cloud(44, 93, 1.3, { fill: '#f6c3b0', opacity: 0.55 }), k.cloud(6, 90.5, 1.1, { fill: '#f6c3b0', opacity: 0.5 }),
      bigWheel(k, 45.8, 91.5, 5.6, { frame: '#b9546a', spoke: '#f4d9bf', line: '#6d3a5a', glow: false }),
      tent(k, 6, 72.6, 13, 12, 1, ['#d9767a', '#f9e6cd'], '#8a4a5e'),
      tent(k, 49, 69, 11, 12, 1, ['#7dbfae', '#f9e6cd'], '#8a4a5e'),
      tent(k, 34, 71, 10, 9, 1, ['#e9bd62', '#f9e6cd'], '#8a4a5e'),
      tent(k, 13.5, 70, 9, 8, 1, ['#8db6d8', '#f9e6cd'], '#8a4a5e'),
      k.range(0, 56, 62, [9, 9.8, 8.6, 9.4, 8.4, 9.2, 8.8, 9.6, 8.7, 9.4], { fill: '#9fcfa8' }),
    ]),
    bulbs(k, [0, 104], [18, 106], -3, 9, 0.28), bulbs(k, [18, 106], [38, 106], -2.5, 10, 0.28), bulbs(k, [38, 106], [56, 104], -3, 9, 0.28),
    // the carousel's canopy, seen from above, round the platform
    range(20, (i) => k.wedge(D.x, D.y, 9.6, i * 18, i * 18 + 18, { fill: i % 2 ? C.red : C.cream })),
    range(20, (i) => k.circle(...polar(D.x, D.y, 9.6, ((i + 0.5) / 20) * TAU), 1.35, { fill: i % 2 ? C.red : C.cream, stroke: C.ink, strokeWidth: 0.12 })),
    k.circle(D.x, D.y, 9.55, { fill: 'none', stroke: C.gold, strokeWidth: 0.4 }), k.circle(D.x, D.y, 7.6, { fill: C.gold, stroke: C.ink, strokeWidth: 0.2 }),
    // the duck pond, a stall with a scalloped front
    k.rect(11.4, 64.6, 24.6, 5.2, { rx: 1.2, fill: '#5fa9cf', stroke: C.ink, strokeWidth: 0.25 }),
    k.g({ clipPath: 'url(#pond)' }, [k.waves(68.6, 64, 0.3, 2.6, { fill: '#7fc0de' }, { x0: 11, x1: 37 }), k.waves(66.4, 64, 0.3, 2.6, { fill: '#a5d8ea' }, { x0: 11, x1: 37, phase: 0.5 })]),
    range(13, (i) => k.wedge(12.35 + i * 1.9, 64.6, 0.95, 180, 360, { fill: i % 2 ? C.cream : C.red, stroke: C.ink, strokeWidth: 0.12 })),
    // the ring tosses: hoops on a cloth
    rings.map((h, i) => [k.circle(h.x, h.y, 5.4, { fill: i ? C.butter : C.rose, opacity: 0.95, stroke: C.ink, strokeWidth: 0.2 }), k.rays(h.x, h.y, 5.3, 12, { fill: C.cream, opacity: 0.8 }, 15)]),
    // the high striker's boards and the carpet of the turnstile
    k.poly([[0, 44], [11.4, 44], [8.2, 63], [0, 65]], { fill: C.mint, stroke: C.ink, strokeWidth: 0.2 }),
    k.star(9.2, 56.5, 1.1, { fill: C.red }), k.star(9.9, 52.6, 0.8, { fill: C.gold }), k.star(8.7, 60, 0.7, { fill: C.gold }),
    k.rect(45.4, 44, 6.6, 42, { fill: C.red }), k.rect(46, 44, 0.35, 42, { fill: C.gold }), k.rect(51.1, 44, 0.35, 42, { fill: C.gold }),
    range(5, (i) => k.poly([[47, 66.5 + i * 3.6], [48.7, 68.6 + i * 3.6], [50.4, 66.5 + i * 3.6], [50.4, 67.7 + i * 3.6], [48.7, 69.8 + i * 3.6], [47, 67.7 + i * 3.6]], { fill: C.cream, opacity: 0.85 })),
    // the wheel's stand: numbers round a painted wheel
    k.poly([[37.4, 66], [37.4, 53.6], [45, 53.6], [45, 75]], { fill: C.butter, stroke: C.ink, strokeWidth: 0.2 }),
    range(8, (i) => k.wedge(41.4, 57, 6.2, 180 + i * 22.5, 202.5 + i * 22.5, { fill: [C.red, C.cream, '#4f9f8c', C.cream][i % 4], stroke: C.ink, strokeWidth: 0.12 })),
    // the moles' garden
    T.popups.map((m, i) => [
      k.blob(range(12, (j) => polar(m.x, m.y, j % 2 ? 4 : 3.4, (j / 12) * TAU + i)), { fill: '#8cc79a', stroke: '#4d8a62', strokeWidth: 0.2 }),
      k.blob(range(10, (j) => polar(m.x, m.y - 0.2, j % 2 ? 2.75 : 2.4, (j / 10) * TAU)), { fill: '#a8714a', stroke: C.ink, strokeWidth: 0.18 }),
      range(9, (j) => k.circle(...polar(m.x, m.y - 0.2, 2.25, (j / 9) * TAU + 0.3), 0.22, { fill: '#7a4c30' })),
      range(5, (j) => { const [x, y] = polar(m.x, m.y, 3.4, (j / 5) * TAU + 0.5); return [range(5, (q) => k.circle(...polar(x, y, 0.32, (q / 5) * TAU), 0.24, { fill: [C.cream, C.rose, C.butter][j % 3] })), k.circle(x, y, 0.2, { fill: C.gold })]; }),
    ]),
    // the ribbon everything is about
    k.poly([[22.5, 38], [25.6, 36], [24.6, 27.8], [22.7, 29.6], [20.2, 28.6]], { fill: C.blue, stroke: C.ink, strokeWidth: 0.2 }), k.poly([[29.5, 38], [26.4, 36], [27.4, 27.8], [29.3, 29.6], [31.8, 28.6]], { fill: C.blue, stroke: C.ink, strokeWidth: 0.2 }),
    range(28, (i) => k.circle(...polar(26, 42, 7.6, (i / 28) * TAU), 1, { fill: i % 2 ? C.blue : '#6fa6e4', stroke: C.ink, strokeWidth: 0.12 })),
    range(56, (i) => k.wedge(26, 42, 7.8, i * 6.43, i * 6.43 + 6.43, { fill: i % 2 ? C.blue : '#6fa6e4' })),
    k.circle(26, 42, 3.9, { fill: C.gold, stroke: C.ink, strokeWidth: 0.2 }), k.circle(26, 42, 3.45, { fill: C.sky }),
    `<g transform="translate(26 ${k.Y(41.6)})">${pig(kit(), 0, 0.15, 2.15).slice(1).flat(9).join('')}</g>`,
    // harlequin cloth at the sides, bunting over the flippers
    k.g({ opacity: 0.95 }, [diamonds(0, 3, 0, 42, C.mint, C.cream), diamonds(49, 52, 0, 42, C.mint, C.cream)]),
    k.g({ clipPath: 'url(#skirtL)' }, diamonds(3, 18, 12, 33, C.rose, C.cream)), k.g({ clipPath: 'url(#skirtR)' }, diamonds(33, 51, 12, 33, C.rose, C.cream)),
    k.blob([[15.5, 5.4], [18, 8.6], [26, 10], [34, 8.6], [36.5, 5.4], [34, 1.6], [26, 0.6], [18, 1.6]], { fill: C.red, stroke: C.gold, strokeWidth: 0.4 }),
    k.star(18.6, 5.3, 1.1, { fill: C.gold }), k.star(33.4, 5.3, 1.1, { fill: C.gold }), k.text(26, 6.7, 'COUNTY', { size: 2.5, fill: C.cream, font: FONT, weight: 900, spacing: 0.25 }), k.text(26, 3.7, 'FAIR', { size: 2.5, fill: C.butter, font: FONT, weight: 900, spacing: 0.4 }),
    pennants(k, [9, 20], [26, 17.8], -1.6, 8, -1.9), pennants(k, [26, 17.8], [43, 20], -1.6, 8, -1.9),
    // cotton candy and a toffee apple
    k.poly([[17, 21.6], [16.2, 26.6], [17.8, 26.6]], { fill: C.butter, stroke: C.ink, strokeWidth: 0.16 }), k.g({ stroke: C.ink, strokeWidth: 0.16 }, [[15.7, 27.4, 1.3], [18.3, 27.4, 1.3], [15.9, 29.3, 1.4], [18.2, 29.3, 1.4], [17, 30.8, 1.3]].map(([x, y, r]) => k.circle(x, y, r, { fill: C.rose }))), k.blob([[15.6, 27], [18.4, 27], [18.8, 29.4], [17, 31], [15.2, 29.4]], { fill: C.rose }), k.curve([[15.7, 28.2], [17, 28.9], [18.4, 28.3]], { stroke: '#fbd3d0', strokeWidth: 0.3 }), k.curve([[16, 29.8], [17, 30.3], [18, 29.8]], { stroke: '#fbd3d0', strokeWidth: 0.3 }),
    k.line([[35, 26], [35, 31.6]], { stroke: C.ink, strokeWidth: 0.75, strokeLinecap: 'round' }), k.line([[35, 26], [35, 31.6]], { stroke: C.butter, strokeWidth: 0.45, strokeLinecap: 'round' }), k.blob([[35, 28.2], [36.6, 28.7], [37.4, 27], [36.7, 24.8], [35, 24.2], [33.3, 24.8], [32.6, 27], [33.4, 28.7]], { fill: C.red, stroke: C.ink, strokeWidth: 0.18 }), k.ellipse(33.8, 27.2, 0.35, 0.75, { fill: '#fff', opacity: 0.7 }, -20),
    // two paper bags of popcorn on the lawn
    [[15.2, 38.5, 1], [37.2, 38, -1]].map(([x, y, s]) => [k.g({ transform: `rotate(${8 * s} ${x} ${108 - y})` }, [range(9, (i) => k.circle(x - 1.6 + (i % 5) * 0.8, y + 2.2 + (i > 4 ? 0.8 : 0) + (i % 2) * 0.3, 0.62, { fill: '#fff6d6', stroke: C.gold, strokeWidth: 0.12 })), k.poly([[x - 2, y + 2], [x + 2, y + 2], [x + 1.5, y - 2.4], [x - 1.5, y - 2.4]], { fill: C.cream, stroke: C.ink, strokeWidth: 0.16 }), [-1.2, 0, 1.2].map((d) => k.poly([[x + d - 0.36, y + 2], [x + d + 0.36, y + 2], [x + d * 0.78 + 0.28, y - 2.4], [x + d * 0.78 - 0.28, y - 2.4]], { fill: C.red }))])]),
  ];
  const clip = (id, body) => `<clipPath id="${id}">${body}</clipPath>`;
  const defs = [
    k.lin('pfDay', [[0, '#f6ebd2'], [0.6, '#efdfbd'], [1, '#ecd8b0']]),
    k.lin('pfSky', [[0, '#6b4a86'], [0.3, '#b76a90'], [0.62, '#f0a48c'], [1, '#fbdca4']]),
    k.rad('pigSkin', [[0, '#ffd3c6'], [1, '#f2a39c']], { cy: 0.35, r: 0.65 }), clip('lawn', k.rect(0, 0, 56, 72)), clip('dusk', k.poly([[0, 108], [56, 108], [56, 68], [44, 66], [28, 70], [12, 66], [0, 69]])),
    clip('pond', k.rect(11.6, 64.8, 24.2, 4.8, { rx: 1 })), clip('skirtL', k.poly([[3, 33], [7, 33], [7, 24], [12.6, 18.6], [18, 14], [15.6, 13], [3, 22.4]])), clip('skirtR', k.poly([[49, 33], [45, 33], [45, 24], [39.4, 18.6], [34, 14], [36.4, 13], [49, 22.4]])),
  ];
  const names = [
    k.text(5.4, 46, 'RING THE BELL', { size: 0.9, fill: C.ink, font: FONT }),
    [[31, 58.4, 'WHACK-A-MOLE', 1.05], [18.2, 70.9, 'BRASS RING', 0.8]].map(([x, y, str, size]) => k.text(x, y, str, { size, fill: C.ink, font: FONT, stroke: '#fff8e4', strokeWidth: 0.4, paintOrder: 'stroke' })),
    k.text(47.2, 48.2, 'ADMIT ONE', { size: 0.8, rot: 90, fill: C.cream, font: FONT }),
  ];
  return playfield({ ...ctx, defs, back, front: names, style: { ink: C.ink, accent: C.red, accent2: '#4f9f8c', text: C.ink, plate: '#fff8e4', font: FONT }, marks: { shotMole: { hide: true }, free: T.popups.map((m) => [m.x, m.y, 2]) } });
}

function paintBackglass() {
  const p = kit();
  const rand = rng(12);
  return backglass(
    [p.lin('bgSky', [[0, '#2a1a4e'], [0.28, '#6c3a78'], [0.5, '#d86f74'], [0.66, '#f8b571'], [1, '#5a2c4a']]), p.rad('pigSkin', [[0, '#ffd3c6'], [1, '#f2a39c']], { cy: 0.35, r: 0.65 }), p.rad('halo', [[0, '#ffe6a6', 0.85], [1, '#ffe6a6', 0]]), p.lin('sign', [[0, '#e2483f'], [1, '#a81f28']])],
    [
      p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
      p.stars(rand, 90, [0, 0, 1024, 190], { color: '#fff1cf', min: 0.7, max: 2.4 }),
      p.circle(512, 300, 330, { fill: 'url(#halo)', opacity: 0.6 }), p.rays(512, 320, 700, 26, { fill: '#ffe2a0', opacity: 0.1 }, 3),
      fireworks(p, 330, 172, 62, '#ffd76a'), fireworks(p, 705, 160, 56, '#8fe0c8'), fireworks(p, 640, 236, 34, '#ff9fb0', 14),
      p.range(0, 1024, 400, [40, 58, 44, 66, 50, 70, 48, 60, 42, 56], { fill: '#a34a68', opacity: 0.8 }),
      bigWheel(p, 158, 214, 142, { u: -1, line: '#4a1f3a', foot: 1.25 }),
      tent(p, 868, 400, 300, 268, -1, [C.red, C.cream], '#4a1f3a'), tent(p, 672, 402, 150, 130, -1, ['#4f9f8c', C.cream], '#4a1f3a'), tent(p, 352, 402, 150, 122, -1, ['#e2a93a', C.cream], '#4a1f3a'),
      bulbs(p, [0, 262], [330, 292], 40, 13, 4.5, '#4a1f3a'), bulbs(p, [700, 292], [1024, 262], 40, 13, 4.5, '#4a1f3a'),
      p.rect(0, 392, 1024, 268, { fill: '#4a2340' }), p.waves(392, 660, 5, 90, { fill: '#5f2d4c' }, { x0: 0, x1: 1024 }),
      pig(p, 512, 296, 86), `<g transform="rotate(8 604 326)">${[rosette(p, 604, 326, 34, -1)].flat(9).join('')}</g>`,
      duck(p, 262, 344, 27, C.butter, '#4a1f3a', -1), duck(p, 762, 344, 27, C.cream, '#4a1f3a', -1, -1),
      // the painted sign, with bulbs all round
      p.poly([[196, 26], [828, 26], [862, 76], [828, 126], [196, 126], [162, 76]], { fill: C.gold, stroke: '#4a1f3a', strokeWidth: 6, strokeLinejoin: 'round' }),
      p.poly([[206, 38], [818, 38], [844, 76], [818, 114], [206, 114], [180, 76]], { fill: 'url(#sign)', stroke: '#7d1520', strokeWidth: 3, strokeLinejoin: 'round' }),
      range(27, (i) => [[212 + i * 23.1, 32], [212 + i * 23.1, 120]].map(([x, y]) => [p.circle(x, y, 9, { fill: '#ffd98a', opacity: 0.35 }), p.circle(x, y, 4.6, { fill: '#fff8dc' })])),
      title(p, 'COUNTY FAIR', 512, 78, 68, { fill: '#fff3d2', stroke: '#5a1420', font: FONT, spacing: 5 }),
      pennants(p, [0, 392], [512, 398], 14, 16, 26), pennants(p, [512, 398], [1024, 392], 14, 16, 26),
    ],
  );
}

const page = (p, sky, ...body) => picture([p.lin('sky', [[0, sky[0]], [1, sky[1]]]), p.rad('pigSkin', [[0, '#ffd3c6'], [1, '#f2a39c']])], [p.rect(0, 0, 256, 256, { fill: 'url(#sky)' }), p.rays(128, 128, 200, 16, { fill: '#fff', opacity: 0.12 }), ...body, p.rect(4, 4, 248, 248, { fill: 'none', stroke: C.gold, strokeWidth: 8 })]);
const ln = { stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' };
function chapters() {
  const p = kit();
  const hoop = (x, y, r, color) => [p.ellipse(x, y, r, r * 0.36, { fill: 'none', stroke: C.ink, strokeWidth: 17 }), p.ellipse(x, y, r, r * 0.36, { fill: 'none', stroke: color, strokeWidth: 10 })];
  const bottle = (x, color) => p.poly([[x - 22, 222], [x + 22, 222], [x + 22, 140], [x + 8, 112], [x + 8, 72], [x - 8, 72], [x - 8, 112], [x - 22, 140]], { fill: color, ...ln });
  return {
    ducks: page(p, ['#f7b7a0', '#fbe3b0'], duck(p, 128, 128, 58, C.butter, C.ink, -1), p.waves(168, 256, 8, 52, { fill: '#5fa9cf', stroke: C.ink, strokeWidth: 5 }, { x0: -10, x1: 266 }), p.waves(196, 256, 7, 44, { fill: '#8ccbe4' }, { x0: 0, x1: 256, phase: 0.4 }), p.circle(118, 142, 34, { fill: 'none', stroke: C.red, strokeWidth: 7 }), p.circle(118, 142, 9, { fill: C.red })),
    striker: page(p, ['#4a2c6e', '#e48484'], p.rect(104, 74, 48, 160, { fill: C.cream, ...ln }), range(5, (i) => p.rect(112, 100 + i * 25, 32, 11, { fill: [C.red, C.gold, '#4f9f8c', C.sky, C.rose][i] })), p.star(128, 60, 54, { fill: C.gold, ...ln }, 10, 0.62), p.poly([[96, 78], [160, 78], [150, 52], [128, 34], [106, 52]], { fill: '#ffe08a', ...ln }), p.circle(128, 82, 9, { fill: C.ink }), p.g({ transform: 'rotate(38 200 180)' }, [p.rect(194, 130, 12, 100, { fill: '#b9783c', ...ln }), p.rect(168, 108, 64, 38, { rx: 8, fill: C.red, ...ln })])),
    wheel: page(p, ['#4f9f8c', '#cfeadb'], range(12, (i) => p.wedge(128, 138, 94, i * 30, i * 30 + 30, { fill: [C.red, C.cream, C.gold, C.cream, C.blue, C.cream][i % 6], ...ln, strokeWidth: 3 })), p.circle(128, 138, 94, { fill: 'none', stroke: C.ink, strokeWidth: 16 }), p.circle(128, 138, 94, { fill: 'none', stroke: C.gold, strokeWidth: 9 }), p.circle(128, 138, 20, { fill: C.gold, ...ln }), p.poly([[110, 20], [146, 20], [128, 66]], { fill: C.red, ...ln })),
    rings: page(p, ['#8f5a9a', '#f6b79a'], bottle(64, C.mint), bottle(128, C.red), bottle(192, C.sky), hoop(128, 124, 42, C.butter), hoop(192, 122, 40, C.cream), hoop(84, 46, 40, C.butter)),
    moles: page(p, ['#9cc7e4', '#e9f4d9'], p.blob([[52, 206], [58, 110], [96, 58], [160, 58], [198, 110], [204, 206]], { fill: '#8a5a3c', ...ln }), p.ellipse(128, 146, 50, 38, { fill: '#e9b99a', ...ln }), p.ellipse(128, 118, 17, 13, { fill: '#ef7f8c', ...ln }), p.circle(94, 100, 9, { fill: C.ink }), p.circle(162, 100, 9, { fill: C.ink }), p.circle(97, 97, 3, { fill: '#fff' }), p.circle(165, 97, 3, { fill: '#fff' }), p.rect(114, 156, 28, 22, { fill: '#fff', ...ln, strokeWidth: 4 }), p.line([[128, 156], [128, 178]], { stroke: C.ink, strokeWidth: 4 }), p.blob([[8, 260], [20, 206], [70, 190], [128, 198], [186, 190], [236, 206], [248, 260]], { fill: '#6fb37f', ...ln }), p.ellipse(66, 196, 22, 15, { fill: '#e9b99a', ...ln }), p.ellipse(190, 196, 22, 15, { fill: '#e9b99a', ...ln })),
    best: page(p, ['#241548', '#8a4a86'], fireworks(p, 62, 66, 48, '#ffd76a'), fireworks(p, 198, 70, 44, '#8fe0c8'), fireworks(p, 206, 186, 32, '#ff9fb0', 14), fireworks(p, 50, 188, 32, '#9cc7ff', 14), rosette(p, 128, 112, 62, -1)),
  };
}

export function paint(ctx) {
  return { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass(), ...Object.fromEntries(Object.entries(chapters()).map(([id, svg]) => [`art/chapters/${id}.svg`, svg])) };
}
