// Art for Beacon Point: a storm night, a lighthouse on its rock, and something under the water.
import { kit, rng, playfield, backglass, picture, title } from './lib.mjs';

const C = { night: '#081425', deep: '#0a2238', sea: '#0f3a5c', foam: '#bfe4ee', amber: '#ffc94a', red: '#d8262c', cream: '#f4efe2', rock: '#141a24', teal: '#1f9c88', tealHi: '#7ff0d8', ink: '#f3e2b3' };

// a lighthouse standing on (x, y) in picture coordinates, s = tower height
function lighthouse(p, x, y, s, lit = true) {
  const w = s * 0.2;
  return [
    lit ? p.wedge(x, y - s * 1.08, s * 6, 8, 24, { fill: 'url(#beam)' }) + p.wedge(x, y - s * 1.08, s * 6, 156, 172, { fill: 'url(#beamL)' }) : '',
    p.poly([[x - w, y], [x + w, y], [x + w * 0.62, y - s], [x - w * 0.62, y - s]], { fill: C.cream }),
    p.poly([[x - w * 0.9, y - s * 0.28], [x + w * 0.9, y - s * 0.28], [x + w * 0.82, y - s * 0.48], [x - w * 0.82, y - s * 0.48]], { fill: C.red }),
    p.poly([[x - w * 0.74, y - s * 0.68], [x + w * 0.74, y - s * 0.68], [x + w * 0.66, y - s * 0.88], [x - w * 0.66, y - s * 0.88]], { fill: C.red }),
    p.poly([[x + w * 0.2, y], [x + w, y], [x + w * 0.62, y - s], [x + w * 0.2, y - s]], { fill: '#000', opacity: 0.22 }),
    p.rect(x - w * 0.95, y - s * 1.03, w * 1.9, s * 0.04, { fill: '#20242c' }),
    p.rect(x - w * 0.5, y - s * 1.16, w, s * 0.13, { fill: lit ? '#fff3b8' : '#39414f' }),
    lit ? p.circle(x, y - s * 1.09, s * 0.2, { fill: 'url(#glow)' }) : '',
    p.poly([[x - w * 0.7, y - s * 1.16], [x + w * 0.7, y - s * 1.16], [x, y - s * 1.32]], { fill: C.red }),
    p.rect(x - w * 0.16, y - s * 0.14, w * 0.32, s * 0.14, { fill: '#20242c' }),
  ];
}
// a sailing ship silhouette, centre (x, y), size s, tilt in degrees
function ship(p, x, y, s, tilt = 0, fill = '#0a0f18') {
  return p.g({ transform: `rotate(${tilt} ${x} ${y})`, fill }, [
    p.poly([[x - s, y], [x + s, y], [x + s * 0.7, y + s * 0.32], [x - s * 0.75, y + s * 0.32]]),
    p.rect(x - s * 0.03, y - s * 1.2, s * 0.06, s * 1.2),
    p.rect(x - s * 0.53, y - s * 0.9, s * 0.05, s * 0.9),
    p.poly([[x + s * 0.08, y - s * 1.12], [x + s * 0.75, y - s * 0.18], [x + s * 0.08, y - s * 0.18]]),
    p.poly([[x - s * 0.08, y - s * 1.05], [x - s * 0.44, y - s * 0.2], [x - s * 0.08, y - s * 0.2]]),
    p.poly([[x - s * 0.56, y - s * 0.8], [x - s * 0.95, y - s * 0.12], [x - s * 0.56, y - s * 0.12]]),
  ]);
}
// a tentacle with suckers along a curve
const tentacle = (k, pts, w, flipSide = 1) => [
  k.ribbon(pts, w, w * 0.12, { fill: 'url(#tent)', stroke: '#06302c', strokeWidth: w * 0.08, strokeLinejoin: 'round' }),
  k.along(pts, 9).map(([x, y], i) => k.circle(x + flipSide * 0, y, Math.max(0.12, (w * 0.2 * (9 - i)) / 9), { fill: C.tealHi, opacity: 0.75 })),
];
const DEFS = (p) => [
  p.lin('beam', [[0, '#fff3b8', 0.75], [1, '#fff3b8', 0]], { x1: 0, y1: 0, x2: 1, y2: 0 }),
  p.lin('beamL', [[0, '#fff3b8', 0], [1, '#fff3b8', 0.5]], { x1: 0, y1: 0, x2: 1, y2: 0 }),
  p.rad('glow', [[0, '#fffbe0', 1], [0.4, '#ffd76a', 0.6], [1, '#ffd76a', 0]]),
  p.lin('tent', [[0, '#27b39c'], [1, '#0d5a55']]),
  p.blur('titleGlow', 8),
  p.blur('soft', 6),
];

function paintPlayfield(ctx) {
  const k = kit(108);
  const rand = rng(7);
  const back = [
    k.rect(0, 0, 56, 108, { fill: 'url(#pfSky)' }),
    k.stars(rand, 90, [0, 70, 56, 108], { color: '#dfeaff', max: 0.22 }),
    // moon behind cloud
    k.circle(47.2, 89.5, 6.5, { fill: 'url(#moonGlow)' }),
    k.circle(47.2, 89.5, 3.1, { fill: '#f2f0dc' }),
    k.circle(46.2, 90.3, 0.7, { fill: '#d6d3bd' }),
    k.circle(48.3, 88.5, 0.5, { fill: '#d6d3bd' }),
    k.cloud(43, 86.6, 1.5, { fill: '#1b2b45' }),
    k.cloud(12, 101, 1.7, { fill: '#16233a' }),
    k.cloud(31, 90.5, 1.9, { fill: '#182841', opacity: 0.9 }),
    k.cloud(22, 79.5, 1.5, { fill: '#1d2e4a', opacity: 0.85 }),
    k.cloud(8, 76, 1.2, { fill: '#1d2e4a', opacity: 0.7 }),
    // the beam from the lighthouse, sweeping down across the table
    k.wedge(4.6, 103.6, 105, -62, -46, { fill: 'url(#pfBeam)' }),
    // sea
    k.waves(66.5, 0, 0.7, 9, { fill: '#0d3050' }),
    k.poly([[0, 66], [56, 66], [56, 64.6], [0, 64.6]], { fill: '#f2f0dc', opacity: 0.05 }),
    // a ship in trouble on the horizon
    `<g transform="translate(12.5 ${k.Y(67.2)}) scale(0.045)">${ship(kit(), 0, 0, 70, -9, '#060b13')}</g>`,
    k.waves(61, 0, 0.8, 11, { fill: '#0c2c4a' }, { phase: 0.3 }),
    k.waves(54, 0, 0.9, 13, { fill: '#0b2944' }, { phase: 0.6 }),
    k.waves(45, 0, 1.0, 15, { fill: '#0a2540' }, { phase: 0.1 }),
    k.waves(35, 0, 1.0, 17, { fill: '#0a233b' }, { phase: 0.45 }),
    k.waves(24, 0, 1.0, 19, { fill: '#092036' }, { phase: 0.8 }),
    k.waves(13, 0, 0.9, 16, { fill: '#081c30' }, { phase: 0.2 }),
    // foam lines
    ...[[61, 11, 0.3], [54, 13, 0.6], [45, 15, 0.1], [35, 17, 0.45], [24, 19, 0.8], [13, 16, 0.2]].map(([y, len, ph]) => `<g opacity="0.3">${Array.from({ length: Math.ceil(56 / len) + 1 }, (_, i) => k.curve([[(i - ph) * len + len * 0.1, y + 0.55], [(i - ph) * len + len * 0.25, y + 0.95], [(i - ph) * len + len * 0.4, y + 0.55]], { stroke: C.foam, strokeWidth: 0.22 })).join('')}</g>`),
    // the thing under the water: tentacles spreading from the magnet
    tentacle(k, [[20, 46], [13, 47], [9, 53], [10.5, 59], [14.5, 58.5], [14, 55.5]], 3.0),
    tentacle(k, [[31, 45], [37, 41], [44, 42.5], [47, 37], [43.5, 33.5], [41.5, 36.5]], 3.0),
    tentacle(k, [[22, 43], [18, 36], [11, 34], [8.5, 28], [12, 24.5], [14.5, 27.5]], 2.6),
    tentacle(k, [[29.5, 42.5], [32, 36.5], [29, 30], [33, 24], [37.5, 26], [36, 29.5]], 2.6),
    tentacle(k, [[23, 55], [21, 62], [26, 67], [31, 63.5], [29, 60]], 2.2),
    k.circle(26, 49, 12.5, { fill: '#06302c', opacity: 0.55, filter: 'url(#soft2)' }),
    k.ellipse(26, 49, 6.4, 5.6, { fill: '#0d5a55' }),
    k.ellipse(23.4, 50.4, 1.5, 1.05, { fill: '#ffe9a0' }, 20),
    k.ellipse(28.6, 50.4, 1.5, 1.05, { fill: '#ffe9a0' }, -20),
    k.ellipse(23.5, 50.4, 0.32, 0.95, { fill: '#10100a' }),
    k.ellipse(28.5, 50.4, 0.32, 0.95, { fill: '#10100a' }),
    // the rock and the cave on the right (where the scoop is)
    k.blob([[35, 69.5], [38, 73.5], [44, 75], [50, 72], [51.2, 64], [46, 58.5], [40, 57.5], [35.5, 61]], { fill: C.rock, opacity: 0.85 }),
    k.blob([[38.8, 66.5], [42.2, 68.6], [45.4, 66.2], [45, 59.6], [39.2, 59.6]], { fill: '#02050a' }),
    k.circle(42.25, 62, 3.6, { fill: 'url(#lantern)' }),
    // the cliff under the lighthouse and the wire rail
    k.blob([[-2, 96], [3, 97.5], [8.5, 92], [9, 84], [6.5, 76], [7.6, 66], [5, 58], [-2, 56]], { fill: C.rock, opacity: 0.8 }),
    k.curve([[1.5, 92], [4.5, 86], [3.6, 78], [5.2, 70], [3.6, 62]], { stroke: '#2b3442', strokeWidth: 0.35 }),
    // compass rose between the flippers' sights
    k.circle(26, 27, 6.3, { fill: '#061422', opacity: 0.7 }),
    k.circle(26, 27, 6.3, { fill: 'none', stroke: C.amber, strokeWidth: 0.25 }),
    k.circle(26, 27, 5.4, { fill: 'none', stroke: C.amber, strokeWidth: 0.12, strokeDasharray: '0.25 0.45' }),
    k.star(26, 27, 5.2, { fill: C.amber, opacity: 0.35 }, 4, 0.22, 45),
    k.star(26, 27, 6.1, { fill: C.amber, opacity: 0.9 }, 4, 0.2, 90),
    k.text(26, 34.4, 'N', { size: 1.3, fill: C.amber, font: 'Georgia, serif', opacity: 0 }),
    // rocks at the outlanes
    k.blob([[-1, 21], [2.6, 20], [4.4, 15.5], [2.5, 11.5], [-1, 11]], { fill: C.rock }),
    k.blob([[53, 21], [49.4, 20], [47.6, 15.5], [49.5, 11.5], [53, 11]], { fill: C.rock }),
    k.curve([[0.4, 21.6], [2.8, 21.4], [4.9, 19.4]], { stroke: C.foam, strokeWidth: 0.25, opacity: 0.5 }),
    k.curve([[51.6, 21.6], [49.2, 21.4], [47.1, 19.4]], { stroke: C.foam, strokeWidth: 0.25, opacity: 0.5 }),
  ];
  const defs = [
    k.lin('pfSky', [[0, '#050b18'], [0.3, '#0c1d38'], [0.39, '#16375a'], [0.4, '#0d3050'], [1, '#071626']]),
    k.lin('pfBeam', [[0, '#fff3b8', 0.42], [0.55, '#fff3b8', 0.1], [1, '#fff3b8', 0]], { x1: 0, y1: 0, x2: 0.55, y2: 1 }),
    k.rad('moonGlow', [[0, '#f2f0dc', 0.5], [1, '#f2f0dc', 0]]),
    k.rad('lantern', [[0, '#ffb347', 0.75], [1, '#ffb347', 0]]),
    k.lin('tent', [[0, '#27b39c'], [1, '#0d5a55']]),
    k.blur('soft2', 2.2),
  ];
  return playfield({ ...ctx, defs, back, style: { ink: C.ink, accent: C.amber, accent2: '#ff7a59', text: '#fdf3d7', plate: '#061422', font: 'Georgia, serif' }, marks: { motto: 'KEEP THE LIGHT ON', how: ['CAVE STARTS A CHAPTER', 'S-O-S LIGHTS THE CAVE'] } });
}

function paintBackglass() {
  const p = kit();
  const rand = rng(3);
  return backglass(
    [...DEFS(p), p.lin('bgSky', [[0, '#040914'], [0.55, '#10294a'], [0.56, '#0d3050'], [1, '#06121f']]), p.rad('moon', [[0, '#f2f0dc', 0.55], [1, '#f2f0dc', 0]])],
    [
      p.rect(0, 0, 1024, 660, { fill: 'url(#bgSky)' }),
      p.stars(rand, 120, [0, 0, 1024, 330], { color: '#dfeaff', min: 0.6, max: 2.2 }),
      p.circle(820, 215, 120, { fill: 'url(#moon)' }),
      p.circle(820, 215, 54, { fill: '#f2f0dc' }),
      p.circle(802, 200, 11, { fill: '#d9d6c0' }),
      p.circle(838, 232, 8, { fill: '#d9d6c0' }),
      p.circle(832, 196, 5, { fill: '#d9d6c0' }),
      p.cloud(760, 258, 26, { fill: '#14233c' }),
      p.cloud(905, 190, 20, { fill: '#182a47', opacity: 0.9 }),
      p.cloud(420, 232, 30, { fill: '#14233c', opacity: 0.85 }),
      p.cloud(120, 60, 24, { fill: '#101c32', opacity: 0.9 }),
      p.cloud(610, 285, 22, { fill: '#182a47', opacity: 0.8 }),
      // lightning far off
      p.line([[955, 70], [935, 130], [958, 128], [930, 205]], { stroke: '#cfe3ff', strokeWidth: 3, opacity: 0.55, strokeLinejoin: 'round' }),
      // horizon ship
      ship(p, 560, 368, 46, -8),
      // sea
      p.waves(370, 660, 7, 150, { fill: '#0d3050' }, { x1: 1024 }),
      p.waves(410, 660, 9, 190, { fill: '#0b2944' }, { x1: 1024, phase: 0.4 }),
      p.waves(470, 660, 11, 230, { fill: '#092036' }, { x1: 1024, phase: 0.7 }),
      // the kraken rising on the right
      p.ribbon([[905, 520], [880, 440], [925, 372], [985, 388], [975, 432], [948, 426]], 58, 8, { fill: 'url(#tent)', stroke: '#06302c', strokeWidth: 4 }),
      p.along([[905, 520], [880, 440], [925, 372], [985, 388], [975, 432], [948, 426]], 10).map(([x, y], i) => p.circle(x, y, Math.max(2, 9 - i), { fill: C.tealHi, opacity: 0.75 })),
      p.ribbon([[700, 520], [715, 455], [680, 412], [650, 430], [664, 452]], 40, 6, { fill: 'url(#tent)', stroke: '#06302c', strokeWidth: 4 }),
      // the rock and the lighthouse
      p.blob([[-40, 700], [-40, 395], [40, 352], [150, 338], [245, 356], [300, 420], [345, 520], [380, 700]], { fill: C.rock }),
      p.blob([[40, 380], [120, 352], [215, 366], [262, 420], [180, 400], [90, 398]], { fill: '#222b3a' }),
      lighthouse(p, 150, 344, 215),
      p.waves(540, 660, 12, 260, { fill: '#071a2c' }, { x1: 1024, phase: 0.15 }),
      // title
      title(p, 'BEACON', 610, 78, 104, { fill: C.amber, stroke: '#3a1d05', glow: '#ff9a2e', spacing: 10 }),
      title(p, 'POINT', 610, 170, 78, { fill: C.cream, stroke: '#3a1d05', glow: '#ff9a2e', spacing: 22 }),
    ],
  );
}

// ---- chapter pictures (256×256) ----
const frame = (p, bg, body) => picture(DEFS(p), [p.rect(0, 0, 256, 256, { fill: bg }), body, p.rect(4, 4, 248, 248, { fill: 'none', stroke: C.amber, strokeWidth: 6 })]);
function chapters() {
  const p = kit();
  const sea = (y = 190) => [p.waves(y, 256, 6, 64, { fill: '#0d3050' }, { x1: 256 }), p.waves(y + 26, 256, 7, 80, { fill: '#092036' }, { x1: 256, phase: 0.4 })];
  return {
    lamp: frame(p, '#0a1a30', [p.rays(128, 78, 190, 14, { fill: '#ffd76a', opacity: 0.22 }, 6), p.blob([[40, 256], [70, 215], [128, 200], [186, 215], [216, 256]], { fill: C.rock }), lighthouse(p, 128, 214, 118, false), p.circle(128, 85, 40, { fill: 'url(#glow)' }), p.star(128, 85, 22, { fill: '#fffbe0' }, 8, 0.4, 0)]),
    fog: frame(p, '#1c3046', [ship(p, 128, 150, 62, -4, '#0a121c'), sea(170), ...[60, 104, 140, 196].map((y, i) => p.rect(i % 2 ? -20 : 40, y, 240, 20, { rx: 10, fill: '#dbe7ee', opacity: 0.5 })), ...[82, 122, 170].map((y, i) => p.rect(i % 2 ? 70 : -30, y, 190, 14, { rx: 7, fill: '#dbe7ee', opacity: 0.32 }))]),
    ship: frame(p, '#0a1a30', [p.star(196, 58, 30, { fill: '#ff6a4d' }, 8, 0.35, 0), p.circle(196, 58, 12, { fill: '#fff3b8' }), p.line([[150, 150], [170, 110], [192, 70]], { stroke: '#ff6a4d', strokeWidth: 3, strokeDasharray: '4 7' }), ship(p, 112, 172, 76, -17, '#04080f'), sea(180), p.text(70, 48, 'S O S', { size: 34, fill: '#ff6a4d', font: 'Georgia, serif' })]),
    kraken: frame(p, '#06202a', [
      p.ribbon([[40, 256], [30, 170], [66, 110], [104, 128], [92, 160], [72, 150]], 46, 6, { fill: 'url(#tent)', stroke: '#06302c', strokeWidth: 4 }),
      p.ribbon([[216, 256], [226, 180], [190, 96], [150, 110], [160, 140], [178, 134]], 46, 6, { fill: 'url(#tent)', stroke: '#06302c', strokeWidth: 4 }),
      p.ellipse(128, 222, 74, 62, { fill: '#0d5a55', stroke: '#06302c', strokeWidth: 4 }),
      p.ellipse(100, 200, 20, 13, { fill: '#ffe9a0' }, -18), p.ellipse(156, 200, 20, 13, { fill: '#ffe9a0' }, 18),
      p.ellipse(100, 200, 4, 12, { fill: '#10100a' }), p.ellipse(156, 200, 4, 12, { fill: '#10100a' }),
      p.circle(128, 66, 20, { fill: '#c9ced6' }), p.circle(121, 59, 6, { fill: '#fff' }),
    ]),
    smugglers: frame(p, '#141a24', [
      p.blob([[30, 256], [36, 130], [86, 62], [160, 58], [214, 120], [226, 256]], { fill: '#03060b' }),
      p.circle(128, 150, 70, { fill: 'url(#glow)', opacity: 0.7 }),
      p.rect(118, 128, 20, 30, { rx: 4, fill: '#ffd76a' }), p.rect(114, 122, 28, 8, { fill: '#4a3210' }), p.rect(114, 156, 28, 8, { fill: '#4a3210' }), p.line([[116, 122], [128, 104], [140, 122]], { stroke: '#4a3210', strokeWidth: 4 }),
      p.rect(60, 196, 54, 44, { fill: '#6b4a22', stroke: '#2a1b08', strokeWidth: 4 }), p.line([[60, 196], [114, 240]], { stroke: '#2a1b08', strokeWidth: 4 }), p.line([[114, 196], [60, 240]], { stroke: '#2a1b08', strokeWidth: 4 }),
      p.rect(140, 206, 46, 34, { fill: '#7a5528', stroke: '#2a1b08', strokeWidth: 4 }), p.rect(150, 176, 38, 30, { fill: '#6b4a22', stroke: '#2a1b08', strokeWidth: 4 }),
    ]),
    storm: frame(p, '#0a1426', [
      p.cloud(96, 70, 26, { fill: '#33415c' }), p.cloud(170, 86, 22, { fill: '#27344d' }),
      p.poly([[140, 86], [98, 156], [130, 156], [104, 226], [176, 136], [142, 136], [168, 86]], { fill: '#fff3b8', stroke: '#ffc94a', strokeWidth: 4, strokeLinejoin: 'round' }),
      ...[[40, 120], [70, 150], [200, 130], [222, 164], [54, 186]].map(([x, y]) => p.line([[x, y], [x - 8, y + 20]], { stroke: '#9fc4ff', strokeWidth: 4, strokeLinecap: 'round' })),
      p.waves(206, 256, 12, 70, { fill: '#0d3050' }, { x1: 256, sharp: true }), p.waves(228, 256, 10, 90, { fill: '#092036' }, { x1: 256, phase: 0.4, sharp: true }),
    ]),
  };
}

export function paint(ctx) {
  const out = { 'art/playfield.svg': paintPlayfield(ctx), 'art/backglass.svg': paintBackglass() };
  for (const [id, svg] of Object.entries(chapters())) out[`art/chapters/${id}.svg`] = svg;
  return out;
}
