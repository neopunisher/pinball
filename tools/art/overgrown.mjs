// Art for Overgrown: the floor of an old glasshouse by moonlight. Worn tiles that the earth has broken up, ferns and roots that
// come in from the sides, the moon through iron ribs over the top lanes, fireflies. Where a vine will grow there is a dotted line
// with its flower at the end: yellow with thorns for those that are to be cut, pink and green for those that may grow.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = {
  ink: '#020805', night: '#06120c', deep: '#0a1f15', green: '#0e2a1c', bed: '#1a1a12', soil: '#2a2117', soilLt: '#3d3020', tile: '#7387a0', tileLt: '#2b5449', grout: '#3c4a62',
  leaf: '#3fae5a', leafDk: '#1c5a34', leafLt: '#8fe28a', bloom: '#ff4fa3', bloomDk: '#9a1c5c', moon: '#cfe8ff', fly: '#ffe36a', thorn: '#9a9a34', clay: '#b0623c', bone: '#f2f0dc', iron: '#16302a',
};
const FONT = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const P = kit();
const rad = (deg) => (deg * Math.PI) / 180;
const on = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

const paints = (k) => [
  k.rad('moonGlow', [[0, C.moon, 0.7], [0.4, C.moon, 0.22], [1, C.moon, 0]]),
  k.rad('bloomGlow', [[0, C.bloom, 0.5], [0.5, C.bloom, 0.14], [1, C.bloom, 0]]),
  k.rad('leafGlow', [[0, C.leaf, 0.45], [0.5, C.leaf, 0.14], [1, C.leaf, 0]]),
  k.rad('flyGlow', [[0, C.fly, 0.75], [0.35, C.fly, 0.24], [1, C.fly, 0]]),
  k.rad('moonFace', [[0, '#ffffff'], [0.7, '#e6f2ff'], [1, '#a8c8e8']], { cx: 0.4, cy: 0.4, r: 0.65 }),
  k.blur('soft', 2.2),
  k.blur('titleGlow', 9),
];

/** One leaf, l long, pointing `deg`: two halves, one in the light, and its rib. */
const leaf = (k, x, y, l, deg, fill = C.leaf, { wide = 0.3, dark = C.leafDk, up = 1, ...a } = {}) => {
  const at = (u, v) => { const [c, s] = [Math.cos(rad(deg)), up * Math.sin(rad(deg))]; return [x + l * (u * c - v * s), y + l * (u * s + v * c)]; };
  const side = (s) => [[0, 0], [0.18, 0.62 * wide], [0.42, wide], [0.7, 0.66 * wide], [1, 0]].map(([u, v]) => at(u, s * v));
  return k.g(a, k.poly([...side(1), at(0.5, 0)], { fill, strokeLinejoin: 'round' }), k.poly([...side(-1), at(0.5, 0)], { fill: dark }), k.line([at(0, 0), at(0.94, 0)], { stroke: C.ink, strokeWidth: l * 0.03, opacity: 0.45 }));
};
/** A frond: a bent rib with leaflets to both sides, smaller towards its tip. */
const frond = (k, pts, size, fill, dark, n = 12, a = {}) => {
  const s = k.along(pts, n + 2);
  return k.g(a, k.curve(pts, { stroke: dark, strokeWidth: size * 0.16 }), range(n, (i) => {
    const [x, y] = s[i + 1];
    const d = (Math.atan2(s[i + 2]?.[1] - s[i][1], s[i + 2]?.[0] - s[i][0]) * 180) / Math.PI;
    const l = size * (0.45 + 0.75 * Math.sin(Math.PI * Math.pow((i + 1) / (n + 1), 0.7)));
    return [leaf(k, x, y, l, d + 62, fill, { wide: 0.2, dark }), leaf(k, x, y, l, d - 62, fill, { wide: 0.2, dark })];
  }));
};
/** An open flower. */
const flower = (k, x, y, r, fill, { n = 7, heart = C.fly, spin = 0, edge = C.ink, o = 1 } = {}) => k.g({ opacity: o },
  range(n, (i) => { const a = spin + (i * 360) / n; return k.blob([[x, y], on(x, y, r * 0.55, a - 24), on(x, y, r * 0.95, a - 9), on(x, y, r * 0.9, a + 2), on(x, y, r * 0.95, a + 11), on(x, y, r * 0.55, a + 24)], { fill, stroke: edge, strokeWidth: r * 0.05 }); }),
  range(n, (i) => { const a = spin + (i * 360) / n; return k.line([on(x, y, r * 0.2, a), on(x, y, r * 0.66, a)], { stroke: '#ffffff', strokeWidth: r * 0.06, opacity: 0.45 }); }),
  k.circle(x, y, r * 0.27, { fill: heart, stroke: edge, strokeWidth: r * 0.04 }));
const firefly = (k, x, y, r) => [k.circle(x, y, r * 4, { fill: 'url(#flyGlow)' }), k.circle(x, y, r, { fill: '#fffbe0' })];
/** A toadstool, h high, standing at x, y. up: which way is up in the picture. */
const toadstool = (k, x, y, h, cap, up = -1) => {
  const Y = (v) => y + up * v * h;
  return [
    k.blob([[x - 0.14 * h, Y(0)], [x - 0.09 * h, Y(0.5)], [x + 0.09 * h, Y(0.5)], [x + 0.16 * h, Y(0)]], { fill: '#e8dcc0', stroke: C.ink, strokeWidth: h * 0.02 }),
    k.blob([[x - 0.5 * h, Y(0.5)], [x - 0.42 * h, Y(0.76)], [x - 0.06 * h, Y(1)], [x + 0.36 * h, Y(0.82)], [x + 0.5 * h, Y(0.52)], [x + 0.1 * h, Y(0.45)]], { fill: cap, stroke: C.ink, strokeWidth: h * 0.03 }),
    [[-0.24, 0.66, 0.07], [0.02, 0.84, 0.08], [0.26, 0.68, 0.06], [0.04, 0.6, 0.045]].map(([a, b, r]) => k.ellipse(x + a * h, Y(b), r * h, r * 0.8 * h, { fill: C.bone })),
  ];
};

function paintPlayfield({ table: T, rules }) {
  const k = kit(T.length);
  const rnd = rng(1887);
  const wallOf = (id) => T.walls.find((w) => w.id === id).pts;
  const blot = (x, y, rx, ry, fill, o = 1, rot = 0) => k.ellipse(x, y, rx, ry, { fill, opacity: o }, rot);

  // tiles: eight-sided ones with small squares between them, worn and cracked, and missing where the earth has come up
  const earth = (x, y) => { // how far inside the beds: above 0 the tiles are gone
    const a = 1 - Math.hypot((x - 26) / 15.5, (y - 50) / 12.5);
    const b = 1 - Math.hypot((x - 24) / 26, (y - 80) / 17);
    return Math.max(a, b) + 0.1 * Math.sin(x * 0.9 + y * 0.5) + 0.07 * Math.sin(x * 2.1 - y * 1.4);
  };
  const S = 4;
  const tiles = [];
  for (let i = -1; i < 15; i++) for (let j = -1; j < 28; j++) {
    const [x, y] = [i * S + 2, j * S + 2];
    const e = earth(x, y);
    const c = 0.29 * S;
    if (e < 0.06 + 0.12 * rnd()) {
      const tone = rnd();
      const [dx, dy] = e > -0.16 ? [0.3 * (rnd() - 0.5), 0.3 * (rnd() - 0.5)] : [0, 0]; // loose at the edge
      const h = S / 2 - 0.1;
      tiles.push(k.poly([[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]].map(([a, b]) => [x + a + dx, y + b + dy]), { fill: tone > 0.86 ? '#8fa4bc' : tone > 0.5 ? C.tile : '#657a94', stroke: '#b4c8de', strokeWidth: 0.05, opacity: 0.92 }));
      if ((i * 7 + j * 3) % 5 === 0) tiles.push(k.star(x + dx, y + dy, 1.15, { fill: '#c4d6ea', opacity: 0.55 }, 8, 0.5, 22), k.circle(x + dx, y + dy, 0.36, { fill: C.clay, opacity: 0.75 }));
      if (rnd() > 0.84) tiles.push(k.line([[x - 1.6, y - 0.4 + rnd()], [x - 0.3, y + 0.5 * rnd()], [x + 0.6, y - 0.6], [x + 1.7, y + rnd()]], { stroke: C.grout, strokeWidth: 0.12 }));
    }
    if (earth(x + 2, y + 2) < 0.1) tiles.push(k.poly([[0, c], [c, 0], [0, -c], [-c, 0]].map(([a, b]) => [x + 2 + a * 0.86, y + 2 + b * 0.86]), { fill: rnd() > 0.5 ? '#8d6a72' : '#7a5c68', opacity: 0.85 }));
  }
  const crumbs = range(330, () => {
    const [x, y] = [rnd() * 52, 30 + rnd() * 74];
    const e = earth(x, y);
    return e > -0.1 ? k.ellipse(x, y, 0.1 + 0.34 * rnd() * rnd(), 0.08 + 0.2 * rnd(), { fill: ['#8c8478', '#a59c8c', '#454652', '#77766e'][Math.floor(rnd() * 4)], opacity: 0.8 }, rnd() * 180) : '';
  });
  const sprouts = range(60, () => {
    const [x, y] = [1 + rnd() * 50, 34 + rnd() * 68];
    return earth(x, y) > 0 ? range(3, (i) => leaf(k, x, y, 0.8 + 0.7 * rnd(), 40 + i * 50 + 20 * rnd(), rnd() > 0.5 ? '#5f8a80' : '#527a74', { dark: '#3d5f60' })) : '';
  });

  // where a vine will grow: a dotted line, thorns or leaves, and the flower at its end
  const course = (v) => {
    const bad = !!v.thorny;
    const color = bad ? C.fly : v.flower ? C.bloom : '#7dffd8';
    const [ex, ey] = v.path.at(-1);
    const s = k.along(v.path, 9);
    return [
      k.curve(v.path, { stroke: C.ink, strokeWidth: 1.5, opacity: 0.4 }),
      k.curve(v.path, { stroke: color, strokeWidth: 0.34, strokeDasharray: '0.1 0.95', opacity: 0.95 }),
      s.slice(1, 8).map(([x, y], i) => {
        const d = (Math.atan2(s[i + 2][1] - s[i][1], s[i + 2][0] - s[i][0]) * 180) / Math.PI + (i % 2 ? 70 : -70);
        return bad ? k.poly([on(x, y, 0.55, d - 24), on(x, y, 1.3, d), on(x, y, 0.55, d + 24)], { fill: color, opacity: 0.75 }) : leaf(k, ...on(x, y, 0.5, d), 1.1, d, color, { opacity: 0.55 });
      }),
      v.flower ? [k.circle(ex, ey, v.flower + 0.5, { fill: C.ink, opacity: 0.4 }), k.circle(ex, ey, v.flower + 0.5, { fill: 'none', stroke: color, strokeWidth: 0.16, strokeDasharray: '0.5 0.4' }), flower(k, ex, ey, v.flower, color, { o: 0.45, n: bad ? 5 : 7 })] : '',
    ];
  };

  const [moonX, moonY, moonR] = [26, 98, 10.6];
  const side = (flip) => {
    const X = (x) => (flip ? 52 - x : x);
    const m = (pts) => pts.map(([x, y]) => [X(x), y]);
    return [
      frond(k, m([[-1, 30], [3, 36], [7.6, 38], [11.6, 36]]), 2.5, '#4a6c78', '#37535f', 12, { opacity: 0.9 }),
      frond(k, m([[-1, 27], [4, 30], [9, 29.5], [13, 26.5]]), 2, '#45656f', '#334d58', 11, { opacity: 0.85 }),
      frond(k, m([[-1, 84], [3.4, 90], [8, 92], [12, 90]]), 2.4, '#4a6c78', '#37535f', 11, { opacity: 0.85 }),
      frond(k, m([[8, -1], [12, 5], [17.5, 7], [23, 5.5]]), 2.2, '#4a6c78', '#37535f', 12, { opacity: 0.85 }),
    ];
  };
  const rose = T.vines.find((v) => v.id === 'rose').path.at(-1);
  const trap = T.kickers[0];
  const shelf = wallOf('shelf');
  const beast = T.lurkers[0];
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#ground)' }),
    tiles, crumbs, sprouts,
    // the moon through the ribs of the roof, and the shafts that fall from it
    `<clipPath id="pane">${k.circle(moonX, moonY, moonR + 2.6)}</clipPath>`,
    k.g({ clipPath: 'url(#pane)' }, k.circle(moonX, moonY, moonR + 2.6, { fill: '#08182a' }), k.stars(rnd, 50, [12, 84, 40, 109], { color: C.moon, max: 0.16 }),
      k.circle(moonX, moonY + 0.5, 15, { fill: 'url(#moonGlow)' }), k.circle(moonX, moonY + 1, 6.6, { fill: 'url(#moonFace)' }),
      [[-2.2, 2.4, 1.3], [1.8, 3.4, 0.8], [2.4, -0.6, 1.5], [-1.4, -1.8, 0.9], [-3.8, -0.2, 0.7]].map(([a, b, r]) => k.circle(moonX + a, moonY + 1 + b, r, { fill: '#a9c4e0', opacity: 0.5 })),
      range(7, (i) => k.curve([[moonX - 15 + i * 5, moonY - 14], [moonX - 11.4 + i * 3.8, moonY], [moonX - 6 + i * 2, moonY + 14]], { stroke: C.iron, strokeWidth: 0.55 })),
      [-7, 0, 7].map((d) => k.line([[moonX - 15, moonY + d], [moonX + 15, moonY + d]], { stroke: C.iron, strokeWidth: 0.45 }))),
    k.circle(moonX, moonY, moonR + 2.6, { fill: 'none', stroke: '#244a40', strokeWidth: 1.1 }), k.circle(moonX, moonY, moonR + 2.6, { fill: 'none', stroke: '#a8c8a0', strokeWidth: 0.22 }),
    range(24, (i) => leaf(k, ...on(moonX, moonY, moonR + 2.6, i * 15 + 4), 1.7, i * 15 + 4 + (i % 2 ? 62 : -50), i % 3 ? '#2f8048' : '#24633a', { dark: '#173f28' })),
    k.poly([[14, 84], [25, 84], [14, 30], [-4, 30]], { fill: C.moon, opacity: 0.13 }), k.poly([[28, 84], [38, 84], [48, 30], [30, 30]], { fill: C.moon, opacity: 0.13 }),
    side(false), side(true),
    // light where the story happens
    blot(rose[0], rose[1], 11, 10, 'url(#bloomGlow)', 0.9), blot(trap.x, trap.y - 4, 8, 11, 'url(#bloomGlow)', 0.7), blot(beast.x, beast.y - 6, 14, 12, 'url(#leafGlow)', 0.55),
    // the throat of the flytrap: the way in is striped like the inside of a pitcher
    k.poly([[30.6, 62.4], [30.5, 68.4], [36.3, 68.6], [37.1, 61.6], [35.4, 57.6], [31.8, 57.6]], { fill: '#5a1030', opacity: 0.9 }),
    range(5, (i) => k.curve([[31.9 + i * 0.95, 57.8], [31.7 + i * 1.0, 62], [32.6 + i * 0.45, 66.4]], { stroke: '#ff6a9a', strokeWidth: 0.26, opacity: 0.7 })),
    // under the shelf: pods that have split
    range(5, (i) => { const [x, y] = [39.6 + i * 1.7, shelf[1][1] - 4.6 - i * 1.0]; return [k.ellipse(x, y, 0.95, 0.42, { fill: '#5f9a3a', stroke: C.ink, strokeWidth: 0.1 }, 62 - i * 9), k.circle(x + 0.12, y + 0.1, 0.17, { fill: C.bone }), k.circle(x - 0.1, y - 0.32, 0.17, { fill: C.bone })]; }),
    T.vines.map(course),
    // what lives in the compost has left its marks
    range(3, (r) => k.line(range(24, (i) => on(beast.x, beast.y - 6, 9.9 + r * 0.6, 196 + i * 6.4)), { stroke: '#6b5636', strokeWidth: 0.24, strokeDasharray: '1.1 0.8', opacity: 0.55 })),
    // a border of old tiles along the apron
    [[18, 20], [34, 20]].map(([x, y]) => flower(k, x, y + 2.6, 1.25, '#ffffff', { n: 5, spin: 18, o: 0.55 })),
    // fireflies, but none on the words
    range(16, () => { const [x, y] = [3 + rnd() * 46, 16 + rnd() * 66]; const r = 0.13 + 0.07 * rnd(); return Math.abs(x - 26) < 13 && y < 34 ? '' : firefly(k, x, y, r); }),
  ];
  const label = (x, y, str, size, color, rot = 0) => k.text(x, y, str, { size, rot, fill: color, font: FONT, spacing: 0.16, stroke: C.ink, strokeWidth: 0.42, strokeLinejoin: 'round', paintOrder: 'stroke' });
  const [ringX, ringY] = [26, 41]; // the story ring
  const front = [
    // moss in the moonlight inside the ring, instead of the usual dark plate
    k.circle(ringX, ringY, 8.8, { fill: '#66806f' }), k.circle(ringX, ringY, 8.8, { fill: 'url(#moonGlow)', opacity: 0.35 }),
    range(70, () => { const [x, y] = on(ringX, ringY, 8.3 * Math.sqrt(rnd()), 360 * rnd()); return k.circle(x, y, 0.12 + 0.3 * rnd(), { fill: rnd() > 0.5 ? '#7d9883' : '#55705f', opacity: 0.7 }); }),
    k.circle(ringX, ringY, 8.95, { fill: 'none', stroke: C.leafLt, strokeWidth: 0.3 }), k.circle(ringX, ringY, 5.4, { fill: 'none', stroke: '#ffb0d4', strokeWidth: 0.2, strokeDasharray: '0.5 0.5' }),
    k.arcText('over', moonX, moonY, moonR + 4.1, 'KEEP THE DOOR SHUT', { size: 1.05, mid: 270, under: true, fill: C.moon, font: FONT, spacing: 0.3, opacity: 0.85 }),
  ];
  front.push(label(26, 24.2, 'FROST', 0.8, C.moon), label(26, 45.9, 'BOUQUET', 0.85, C.bone));
  const hide = Object.fromEntries(['shotToads', 'frost', 'seed2', 'shotBells', 'shotPods', 'shotRose', 'shotHatch', 'spin'].map((id) => [id, { hide: true }]));
  front.push(label(44.1, 55.1, 'BELL JARS', 0.65, C.moon), label(44.1, 57.1, 'COMPOST', 0.68, '#e0bc88'), label(37.8, 48.2, 'SEED PODS', 0.85, '#a8ffb0'), label(22.6, 50.4, 'ROSE', 0.85, '#ff9fcc'));
  return playfield({
    table: T, rules, back, front,
    defs: [...paints(k), k.lin('ground', [[0, '#55637c'], [0.4, '#625f66'], [0.62, '#5b6070'], [1, '#4a5a74']])],
    style: { ink: C.ink, accent: C.leafLt, accent2: '#ff8fc0', text: C.bone, plate: '#06140d', font: FONT },
    marks: { ...hide, story: { size: 1.1, hide: true } },
  });
}

/** The glasshouse, seen from the garden: iron ribs, panes with the moon in them, and everything that grows out of it. */
const house = (x, y, s) => {
  const rib = (w, h) => range(25, (i) => { const a = (i / 24) * Math.PI; return [w * Math.cos(a), -h * Math.sin(a)]; });
  return P.g({ transform: `translate(${x} ${y}) scale(${s})` },
    P.poly([[-300, 130], [-300, 0], ...rib(300, 170).reverse(), [300, 0], [300, 130]], { fill: '#123a2c' }),
    P.poly([[-300, 130], [-300, 0], ...rib(300, 170).reverse(), [300, 0], [300, 130]], { fill: 'url(#inside)' }),
    range(9, (i) => P.curve([[-300 + i * 75, 130], [-300 + i * 75, 0], [-225 + i * 56, -110], [-96 + i * 24, -168]], { stroke: '#dfeee4', strokeWidth: 4, opacity: 0.8 })),
    [0, 62, -62, -118].map((d) => { const w = d >= 0 ? 300 : 300 * Math.sqrt(1 - (d / 170) * (d / 170)); return P.line([[-w, d], [w, d]], { stroke: '#dfeee4', strokeWidth: 3.5, opacity: 0.7 }); }),
    P.line([...rib(300, 170)], { stroke: '#f2fbf4', strokeWidth: 8 }), P.line([[-300, 0], [-300, 130]], { stroke: '#f2fbf4', strokeWidth: 8 }), P.line([[300, 0], [300, 130]], { stroke: '#f2fbf4', strokeWidth: 8 }),
    P.poly([[-16, -168], [16, -168], [10, -196], [0, -214], [-10, -196]], { fill: '#f2fbf4' }),
    // the door, ajar, and the light that comes out of it
    P.poly([[-34, 130], [-34, 22], [0, -8], [34, 22], [34, 130]], { fill: '#fff2b0' }), P.poly([[-34, 130], [-34, 22], [-8, 6], [-8, 138]], { fill: '#1c4a38', stroke: '#f2fbf4', strokeWidth: 4 }));
};

function paintBackglass() {
  const rnd = rng(77);
  const vineAt = (pts, w, n, size, fills) => { const s = P.along(pts, n); return [P.ribbon(pts, w, w * 0.35, { fill: '#3a2c1a', stroke: C.ink, strokeWidth: 2.5 }), P.curve(pts, { stroke: '#7a9a4a', strokeWidth: w * 0.16, opacity: 0.7 }), s.map(([x, y], i) => leaf(P, x, y, size * (0.8 + 0.5 * rnd()), (i % 2 ? 50 : -60) + 40 * rnd() + (i * 31) % 50, fills[i % fills.length], { stroke: C.ink, strokeWidth: 1.2 }))]; };
  return backglass([...paints(P), P.lin('sky', [[0, '#030a12'], [0.5, '#0c2a38'], [1, '#071a12']]), P.lin('inside', [[0, C.fly, 0.12], [0.5, '#6fe08a', 0.4], [1, C.fly, 0.5]]), P.lin('goldleaf', [[0, '#f6ffe8'], [0.5, '#9fe88a'], [1, '#3fae5a']])], [
    P.rect(0, 0, 1024, 660, { fill: 'url(#sky)' }),
    P.stars(rnd, 130, [0, 0, 1024, 330], { color: C.moon, min: 0.5, max: 1.8 }),
    P.circle(806, 118, 190, { fill: 'url(#moonGlow)' }), P.circle(806, 118, 66, { fill: 'url(#moonFace)' }),
    [[-20, -14, 13], [18, 10, 17], [-10, 28, 9], [26, -26, 8]].map(([a, b, r]) => P.circle(806 + a, 118 + b, r, { fill: '#a9c4e0', opacity: 0.55 })),
    P.range(0, 1024, 420, [90, 130, 104, 150, 118, 96, 140, 100, 128, 92, 134, 110], { fill: '#06180f' }),
    P.ellipse(512, 330, 470, 120, { fill: 'url(#leafGlow)' }),
    house(512, 268, 0.94),
    // what stands behind the glass: palms, a flower that opens, and eyes
    range(7, (i) => frond(P, [[512, 372], [512 + (i - 3) * 34, 300 - 12 * (3 - Math.abs(i - 3))], [512 + (i - 3) * 84, 268 + 16 * Math.abs(i - 3)]], 26, i % 2 ? '#2f8a4a' : '#236b3a', '#123c22', 11, { opacity: 0.92 })),
    P.rect(0, 378, 1024, 282, { fill: '#050f09' }),
    // the vines that have found their way out
    vineAt([[-20, 420], [70, 330], [60, 210], [150, 130], [126, 30], [210, -10]], 30, 22, 44, [C.leaf, '#2c7a42', '#6cc86a']),
    vineAt([[1044, 430], [960, 350], [985, 250], [905, 214], [930, 120], [1030, 60]], 28, 19, 42, ['#2c7a42', C.leaf, '#6cc86a']),
    vineAt([[60, 420], [200, 372], [330, 392], [420, 372]], 20, 12, 34, [C.leaf, '#2c7a42']), vineAt([[970, 420], [850, 374], [720, 392], [620, 374]], 20, 12, 34, ['#2c7a42', C.leaf]),
    flower(P, 166, 236, 58, C.bloom, { spin: 12 }), flower(P, 62, 118, 34, C.bloom, { spin: 30 }), flower(P, 900, 318, 46, C.bloom, { spin: 4 }), flower(P, 974, 178, 27, C.fly, { n: 5, heart: C.clay }),
    toadstool(P, 262, 378, 66, '#d8402e'), toadstool(P, 312, 380, 42, '#c2305a'), toadstool(P, 752, 380, 58, '#c2305a'),
    range(22, () => firefly(P, 120 + rnd() * 790, 150 + rnd() * 215, 2 + 1.6 * rnd())),
    title(P, 'OVERGROWN', 512, 76, 104, { fill: 'url(#goldleaf)', stroke: '#04100a', font: FONT, glow: C.leaf, spacing: 8 }),
    P.rect(330, 128, 364, 28, { rx: 14, fill: '#04100a', opacity: 0.85, stroke: C.leafLt, strokeWidth: 1.5 }),
    P.text(512, 143, 'A NIGHT IN THE GLASSHOUSE', { size: 17, fill: C.moon, font: FONT, spacing: 2.4 }),
  ]);
}

function chapters() {
  const frame = (glow, ...body) => picture([...paints(P), P.lin('pane', [[0, '#123628'], [1, '#06120c']])], [
    P.rect(0, 0, 256, 256, { fill: 'url(#pane)' }),
    P.circle(128, 128, 124, { fill: `url(#${glow})` }),
    ...body,
    P.rect(5, 5, 246, 246, { rx: 16, fill: 'none', stroke: '#a8c8a0', strokeWidth: 5 }),
  ]);
  const edge = { stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' };
  const stalk = (pts, w, color = '#4f7a34') => [P.curve(pts, { stroke: C.ink, strokeWidth: w + 9 }), P.curve(pts, { stroke: color, strokeWidth: w })];
  return {
    // shears, open, and the stalk they are about to close on
    pruning: frame('leafGlow',
      stalk([[24, 214], [90, 160], [150, 96], [232, 40]], 20, '#8a8a34'),
      [[60, 188, 20], [110, 138, 200], [172, 84, 20], [204, 58, 200]].map(([x, y, d]) => P.poly([on(x, y, 8, d - 60), on(x, y, 32, d), on(x, y, 8, d + 60)], { fill: C.fly, ...edge, strokeWidth: 3 })),
      P.poly([[40, 24], [66, 20], [146, 132], [126, 146]], { fill: '#dfeaf0', ...edge }), P.poly([[20, 128], [26, 104], [146, 126], [140, 150]], { fill: '#b8c8d2', ...edge }),
      [[[138, 138], [156, 158], [170, 176]], [[138, 138], [158, 142], [176, 146]]].map((pts) => stalk(pts, 14, '#d8402e')),
      P.ellipse(182, 196, 34, 22, { fill: 'none', stroke: C.ink, strokeWidth: 24 }, -50), P.ellipse(182, 196, 34, 22, { fill: 'none', stroke: '#d8402e', strokeWidth: 14 }, -50),
      P.ellipse(206, 148, 34, 20, { fill: 'none', stroke: C.ink, strokeWidth: 24 }, -12), P.ellipse(206, 148, 34, 20, { fill: 'none', stroke: '#d8402e', strokeWidth: 14 }, -12),
      P.circle(138, 138, 11, { fill: C.clay, ...edge })),
    // the rose, open, and the moon behind it
    midnight: frame('moonGlow',
      P.circle(176, 76, 52, { fill: 'url(#moonFace)' }),
      stalk([[110, 250], [124, 214], [112, 170]], 14), leaf(P, 118, 214, 72, 28, C.leaf, { up: -1 }), leaf(P, 116, 226, 66, 158, '#2c7a42', { up: -1 }),
      flower(P, 112, 122, 82, C.bloom, { spin: 14 }), flower(P, 112, 122, 44, '#ffb8dc', { spin: 38, n: 5 })),
    // a pair of jaws, and supper
    feeding: frame('bloomGlow',
      stalk([[128, 250], [126, 214], [128, 184]], 20),
      [-1, 1].map((s) => [
        P.blob([[128, 190], [128 + s * 52, 176], [128 + s * 100, 110], [128 + s * 92, 56], [128 + s * 62, 64], [128 + s * 22, 130]], { fill: C.leaf, ...edge }),
        P.blob([[128 + s * 4, 178], [128 + s * 44, 160], [128 + s * 80, 108], [128 + s * 78, 76], [128 + s * 56, 86], [128 + s * 20, 136]], { fill: '#d81e5a' }),
        range(6, (i) => { const [x, y] = [[92, 56], [100, 84], [99, 112], [86, 138], [70, 160], [46, 176]][i]; return P.line([[128 + s * x, y], [128 + s * (x + 20 - i * 1.5), y - 20 + i * 6]], { stroke: C.leafLt, strokeWidth: 7, strokeLinecap: 'round' }); })]),
      P.ellipse(116, 60, 24, 11, { fill: '#eaf6ff', opacity: 0.85, stroke: C.ink, strokeWidth: 3 }, 30), P.ellipse(144, 56, 24, 11, { fill: '#eaf6ff', opacity: 0.85, stroke: C.ink, strokeWidth: 3 }, -30),
      P.ellipse(130, 78, 16, 22, { fill: '#26343a', ...edge }), P.circle(124, 64, 6, { fill: '#ff5a4a' }), P.circle(137, 64, 6, { fill: '#ff5a4a' })),
    // a heap with three eyes
    compost: frame('flyGlow',
      P.blob([[8, 234], [34, 160], [84, 96], [128, 78], [178, 100], [222, 164], [250, 234], [128, 248]], { fill: '#4a3620', ...edge }),
      range(16, (i) => P.ellipse(38 + ((i * 53) % 184), 214 - ((i * 37) % 62), 9, 4, { fill: ['#7a5a30', '#2c7a42', '#a8622c'][i % 3] }, (i * 47) % 180)),
      [[82, 150, 20], [130, 128, 26], [180, 152, 18]].map(([x, y, r]) => [P.ellipse(x, y, r, r * 0.8, { fill: C.fly, ...edge }), P.ellipse(x, y, r * 0.24, r * 0.68, { fill: C.ink })]),
      [[74, 84], [128, 58], [184, 86]].map(([x, y], i) => P.curve([[x, y], [x + 10, y - 14], [x - 6, y - 26], [x + 6, y - 42 + i * 4]], { stroke: '#cfe0c0', strokeWidth: 6, opacity: 0.7 }))),
    // a leaf in ice
    frost: frame('moonGlow',
      P.g({ opacity: 0.95 }, leaf(P, 52, 222, 236, 47, '#bfe2ee', { wide: 0.26, dark: '#7fb0c8', up: -1 })),
      P.line([[52, 222], [206, 56]], { stroke: '#ffffff', strokeWidth: 5 }),
      [[72, 78, 46], [196, 186, 40]].map(([x, y, r]) => range(6, (i) => [P.line([[x, y], on(x, y, r, i * 60 + 30)], { stroke: '#ffffff', strokeWidth: 7, strokeLinecap: 'round' }), [-28, 28].map((d) => P.line([on(x, y, r * 0.58, i * 60 + 30), on(...on(x, y, r * 0.58, i * 60 + 30), r * 0.32, i * 60 + 30 + d * 1.6)], { stroke: '#ffffff', strokeWidth: 5, strokeLinecap: 'round' }))]))),
    // the whole house at once
    bloom: frame('bloomGlow',
      [[60, 70, 42, C.fly, 5], [192, 62, 46, C.bloom, 7], [52, 176, 46, C.bloom, 7], [206, 174, 42, C.fly, 5]].map(([x, y, r, c, n], i) => flower(P, x, y, r, c, { n, spin: i * 20, heart: c === C.fly ? C.clay : C.fly })),
      range(6, (i) => leaf(P, 128, 130, 104, i * 60 + 30, i % 2 ? C.leaf : '#2c7a42', { wide: 0.2 })),
      flower(P, 128, 130, 66, '#ffffff', { spin: 8 }), flower(P, 128, 130, 40, '#ffb8dc', { spin: 34, n: 5 })),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
