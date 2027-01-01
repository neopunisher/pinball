// Full Circle: an ink painter's room on a still night. The ball is the brush: an ink stone fills it, and from then on it draws
// where it rolls. Whatever it draws a ring around is its own. Three ways lead round and across the ball's own path: the moon, a
// turning disc in a round wall with one opening, which carries the ball about and sends it out over the way it came in; the
// horseshoe around the carp pond, with a curved bank at its far end that does the same; and the pond inside it, whose round end
// turns a shot about and sends it out again beside the way it came. The bridge leads over the moon and back to the ink.
import { AUTHORS, MAT, base, r1, storyRing } from './lib.mjs';

const PAPER = '#efe6d2';
const INK = '#15130f';
const RED = '#d8402b';
const INDIGO = '#27335c';
const GOLD = '#c9a24a';
const Q = Math.PI / 2;
const rad = (deg) => (deg * Math.PI) / 180;
const on = ({ x, y }, r, deg) => [r1(x + r * Math.cos(rad(deg))), r1(y + r * Math.sin(rad(deg)))];

// ---- the moon: a round wall around a turning disc, open at the lower right
const MOON = { x: 38.2, y: 66, r: 8.7, from: -26, to: 259 };
// ---- the horseshoe: its outer bank is the side wall, then an arch that lets balls in from above, then a straight leg
const POND = { x: 11.8, y: 68, out: 11.8, in: 6.8, foot: 57.6 };
const BANK = { x: 8.5, y: 57.5, r: 8.5, to: 246 }; // the curved bank at the far end, which throws the ball back across its way
const LATCH = { from: 24, to: 54 }; // degrees round the arch
const STONE = { x: 22.8, y: 42.6, r: 2.4 };
const PEAK = { x: 44.2, y: 45 };
const RING = { x: 33.4, y: 42.4, r: 4.9 }; // the story, on a brushed circle

// ---- what stands on the paper. Few things, and all of them still
/** Three decimals are plenty. */
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const lacquer = { color: INK, roughness: 0.25 };
const rock = { color: '#a7a294', fade: '#6f6c60', roughness: 0.95, finish: 'cast' };
const cane = { color: '#8fa556', fade: '#6f8440', roughness: 0.5 };
const ngon = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(((i + turn) * 2 * Math.PI) / n), r * Math.sin(((i + turn) * 2 * Math.PI) / n)]);

/** A paper lantern that sits on a bumper: paper over hoops of split bamboo, and the light inside it. */
const lantern = (id, x, y) => {
  const hoops = 9;
  const [low, tall] = [0.3, 2.5];
  const belly = (k) => 1.5 + 1.12 * Math.sin(Math.PI * (0.1 + 0.8 * k)) ** 0.8;
  const paper = Array.from({ length: 2 * hoops + 1 }, (_, i) => { const k = i / (2 * hoops); return [belly(k) - (i % 2 ? 0 : 0.13), low + tall * k]; });
  return neat({
    id, x, y, z: 3.5,
    parts: [
      { shape: 'turned', outline: paper, round: 0.03, color: '#ffe3b0', emissive: '#ff9636', glow: 0.85, roughness: 0.9 },
      { shape: 'turned', outline: [[0, 0.02], [1.72, 0.02], [1.78, 0.1], [1.78, 0.34], [1.66, 0.42]], round: 0.04, ...lacquer },
      { shape: 'turned', outline: [[1.66, 2.72], [1.78, 2.78], [1.78, 2.98], [1.68, 3.06], [1.1, 3.06], [1.1, 2.9], [0, 2.9]], round: 0.04, ...lacquer },
      { shape: 'sphere', size: [0.34, 0.34, 0.3], at: [0, 0, 3.02], color: '#fff3d0', emissive: '#ffb04a', glow: 2.2 },
      { shape: 'rod', points: [[-1.4, 0, 3], [-1, 0, 3.66], [0, 0, 3.9], [1, 0, 3.66], [1.4, 0, 3]], size: [0.07], ...lacquer },
    ],
  });
};

/** A garden lantern of stone, on the deck in the right-hand corner. */
const stoneLantern = (x, y) => neat({
  id: 'stoneLantern', x, y, z: -0.5,
  base: [
    { shape: 'rock', size: [5.4, 4.6, 1.2], at: [0, 0, 0.1], seed: 5, ...rock, color: '#7f8a63', fade: '#565f45' },
    { shape: 'plate', points: ngon(6, 1.9), size: [0.5], at: [0, 0, 0.85], round: 0.14, ...rock },
    { shape: 'turned', outline: [[1.2, 1.1], [0.84, 1.5, 0.2], [0.72, 2.4], [0.84, 3.2, 0.2], [1.1, 3.5]], ...rock },
    { shape: 'plate', points: ngon(6, 1.75), size: [0.46], at: [0, 0, 3.7], round: 0.14, ...rock },
    { shape: 'plate', points: ngon(6, 1.08), size: [1.3], at: [0, 0, 4.58], round: 0.06, color: '#ffd38a', emissive: '#ff9a3a', glow: 1.4, roughness: 0.9 },
    { shape: 'rod', points: [[1.12, 0, 3.9], [1.12, 0, 5.26]], size: [0.2], around: 6, ...rock },
    { shape: 'turned', outline: [[0, 5.2], [2.1, 5.2], [2.5, 5.5, 0.1], [2.36, 5.7, 0.1], [1.3, 6.1, 0.6], [0.5, 6.7, 0.3], [0, 6.76]], grooves: { n: 6, deep: 0.16, from: 5.3, to: 6.6 }, ...rock },
    { shape: 'turned', outline: [[0.34, 6.6], [0.3, 6.8], [0.52, 7.1, 0.2], [0.36, 7.44, 0.2], [0, 7.8]], ...rock },
  ],
});

/** The painter's brushes in their jar, in the left-hand corner. */
const brushes = (x, y) => neat({
  id: 'brushes', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.5, 0], [1.62, 0.2, 0.1], [1.95, 1.4, 0.8], [1.86, 2.9, 0.6], [1.62, 3.4, 0.2], [1.76, 3.7, 0.08], [1.58, 3.72, 0.06], [1.42, 3.3], [0, 3.2]], color: INDIGO, fade: '#131a33', roughness: 0.16 },
    { shape: 'torus', size: [1.9, 0.05], at: [0, 0, 2.5], rot: [Q, 0, 0], color: GOLD, metalness: 1, roughness: 0.3 },
    ...[[-0.8, 0.3, 7.4, 0.24], [0.5, 0.7, 8.2, 0.3], [1, -0.4, 7, 0.2], [-0.1, -0.7, 7.8, 0.34]].flatMap(([dx, dy, h, w]) => {
      const [x1, y1] = [dx * 2.3, dy * 1.7];
      const along = (k) => [dx * 0.5 + (x1 - dx * 0.5) * k, dy * 0.5 + (y1 - dy * 0.5) * k, 1 + (h - 1) * k];
      const tip = along(1.24);
      return [
        { shape: 'rod', points: [along(0), along(1)], size: [w * 0.62], color: '#c8a866', fade: '#a5823f', roughness: 0.5 },
        { shape: 'sphere', size: [w, w, w * 2.1], at: along(1.07), rot: [-y1 / h, x1 / h, 0], color: INK, roughness: 0.7 },
        { shape: 'cone', size: [w * 0.72, w * 2.6], at: tip, rot: [-y1 / h, x1 / h, 0], color: INK, roughness: 0.7 },
      ];
    }),
  ],
});

/** A few canes of bamboo, where no ball goes. */
const bamboo = (x, y) => {
  const canes = [[-1.3, -0.5, 6.2, 0.3, 0.5], [0.2, 0.9, 7.4, 0.34, -0.4], [1.5, -0.9, 5, 0.26, 0.7], [-0.3, -1.7, 4, 0.22, -0.6]];
  const leaf = [[0, 0], [0.5, 0.17], [1.15, 0.15], [1.9, 0], [1.15, -0.15], [0.5, -0.17]];
  return neat({
    id: 'bamboo', x, y,
    parts: canes.flatMap(([dx, dy, h, r, lean], n) => {
      const at = (k) => [dx + lean * k * k, dy + 0.3 * k * k, h * k];
      const knots = Math.round(h / 1.1);
      return [
        { shape: 'rod', points: [0, 0.35, 0.7, 1].map(at), size: [r], ...cane },
        ...Array.from({ length: knots }, (_, i) => ({ shape: 'torus', size: [r, 0.07], at: at((i + 0.7) / knots), rot: [Q, 0, 0], color: '#c2cf8e', roughness: 0.6 })),
        ...Array.from({ length: 5 }, (_, i) => ({ shape: 'plate', points: leaf, size: [0.03], at: at(0.55 + i * 0.11), rot: [0, 0.35 + 0.2 * (i % 3), n * 1.3 + i * 2.4], round: 0.02, color: i % 2 ? '#4f7a3c' : '#6c9448', roughness: 0.55 })),
      ];
    }),
  });
};

/** What stands where a wall ends: a short piece of bamboo over every post. */
const stakes = (posts) => neat({
  id: 'stakes', x: 26, y: 60,
  base: posts.flatMap((p) => {
    const at = [p.x - 26, p.y - 60, 0];
    const r = p.r + 0.04;
    return [
      { shape: 'turned', outline: [[r, 0], [r * 0.94, 0.3, 0.1], [r * 0.94, 1.1], [r * 1.12, 1.24, 0.06], [r * 0.94, 1.38], [r * 0.94, 2.5], [r * 1.12, 2.64, 0.06], [r * 0.96, 2.78], [r * 0.96, 3.3, 0.05], [r * 0.7, 3.3]], at, color: '#c3a866', fade: '#8f7a3e', roughness: 0.45 },
      { shape: 'cyl', size: [r * 0.72, r * 0.72, 0.1], at: [at[0], at[1], 3.1], color: '#5d4c24', roughness: 0.8 },
      { shape: 'torus', size: [r * 1.02, 0.07], at: [at[0], at[1], 1.9], rot: [Q, 0, 0], color: INK, roughness: 0.9 }, { shape: 'torus', size: [r * 1.02, 0.07], at: [at[0], at[1], 2.05], rot: [Q, 0, 0], color: INK, roughness: 0.9 },
    ];
  }),
});

/** A crane folded from a sheet of paper. It rises when its chapter begins. */
const crane = (x, y) => {
  const paper = { color: '#fbf6ea', roughness: 0.85 };
  const fold = (points, at, rot, more) => ({ shape: 'plate', points, size: [0.05], at, rot, round: 0.02, ...paper, ...more });
  return neat({
    id: 'crane', x, y, z: 0.6,
    parts: [
      // the body: two slopes that meet in a ridge
      fold([[-1.1, 0], [0, 0.72], [1.1, 0], [0, -0.1]], [0, -0.22, 0.5], [1.05, 0, 0]), fold([[-1.1, 0], [0, 0.72], [1.1, 0], [0, -0.1]], [0, 0.22, 0.5], [Math.PI - 1.05, 0, 0]),
      // wings, each folded once along its length
      fold([[-0.7, 0], [0.7, 0], [0.1, 2.7]], [0, 0.12, 1], [0.62, 0, 0]), fold([[-0.7, 0], [0.7, 0], [-0.1, 2.7]], [0, -0.12, 1], [0.62, 0, Math.PI]),
      // neck and head to the left, the tail to the right
      fold([[-0.8, 0.5], [-0.35, 0.5], [-2.1, 2.5]], [0, 0.03, 0.1], [Q, 0, 0]), fold([[-2.1, 2.5], [-1.9, 2.2], [-2.9, 2.05]], [0, 0.03, 0.1], [Q, 0, 0], { color: RED }),
      fold([[0.8, 0.5], [0.3, 0.5], [2.5, 2.3]], [0, 0.03, 0.1], [Q, 0, 0]),
    ],
  });
};

// ---- the bridge: its way in space, and the red railing and planks where it arches over the moon
const SPAN = [[49.4, 59.2, 0.15], [49.5, 63.5, 0.9], [49.4, 69.5, 2.9], [48.2, 76, 5], [44.4, 81.6, 6.2], [38, 83.8, 6.6], [31.6, 81.2, 6.2], [28, 75, 5.5], [26.8, 67, 4.8], [26.6, 59, 4.1], [25.8, 53, 3.6], [24.8, 49, 3.25]];
const along = (u) => {
  const i = Math.min(SPAN.length - 2, Math.floor(u));
  const t = u - i;
  const [a, b, c, d] = [SPAN[Math.max(0, i - 1)], SPAN[i], SPAN[i + 1], SPAN[Math.min(SPAN.length - 1, i + 2)]];
  return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
};
const railing = (x, y, from, to) => {
  const red = { color: RED, roughness: 0.3 };
  const beside = (u, off, up) => {
    const [p, q] = [along(u - 0.02), along(u + 0.02)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [(p[0] + q[0]) / 2 - x - (off * (q[1] - p[1])) / l, (p[1] + q[1]) / 2 - y + (off * (q[0] - p[0])) / l, (p[2] + q[2]) / 2 + up];
  };
  const posts = 7;
  const at = (i) => from + ((to - from) * i) / (posts - 1);
  const line = (off, up) => Array.from({ length: 25 }, (_, i) => beside(from + ((to - from) * i) / 24, off, up));
  return neat({
    id: 'railing', x, y,
    base: [-1, 1].flatMap((s) => [
      { shape: 'rod', points: line(s * 2.95, 2.5), size: [0.17], ...red }, { shape: 'rod', points: line(s * 2.95, 1.3), size: [0.1], ...red },
      ...Array.from({ length: posts }, (_, i) => {
        const [px, py, pz] = beside(at(i), s * 2.95, 0);
        const end = i === 0 || i === posts - 1;
        return [
          { shape: 'cyl', size: [0.24, 0.24, end ? 3.5 : 3], at: [px, py, pz + (end ? 1.35 : 1.1)], ...red },
          ...(end ? [{ shape: 'turned', outline: [[0.3, 0], [0.34, 0.16], [0.2, 0.26], [0.36, 0.56, 0.16], [0.2, 0.86, 0.1], [0, 1.1]], at: [px, py, pz + 3.1], ...lacquer }] : []),
        ];
      }).flat(),
    ]),
  });
};

const table = (() => {
  const t = base({ lane: GOLD, flash: '#fff2d8', flash2: '#ffc890' });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'wood', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'wood' });

  // the moon
  wall('moonWall', [{ arc: [MOON.x, MOON.y, MOON.r, MOON.from, MOON.to, 44] }]);
  post('m1', on(MOON, MOON.r + 0.5, MOON.from)); // outside the curve, so that nothing on the way round trips over it
  post('m2', on(MOON, MOON.r + 0.5, MOON.to));
  t.discs = [{ id: 'wheel', x: MOON.x, y: MOON.y, r: 7.4, speed: 34, grip: 0.6, points: 150, colors: ['#e9dcc0', '#d9c9a6'] }];

  // the horseshoe
  const inner = POND.in;
  wall('pondIn', [[POND.x + inner, POND.foot], { arc: [POND.x, POND.y, inner, 0, 180, 28] }, [POND.x - inner, POND.foot + 1.5]]);
  post('h1', [POND.x + inner, POND.foot]);
  post('h2', [POND.x - inner, POND.foot + 1.5]);
  wall('pondOut', [[POND.x + POND.out, POND.foot], { arc: [POND.x, POND.y, POND.out, 0, LATCH.from, 4] }]);
  post('h3', [POND.x + POND.out, POND.foot]);
  // one straight latch in the arch lets balls in from above. (It has to be one piece: a ball gets through one at a time.)
  const mid = rad((LATCH.from + LATCH.to) / 2);
  wall('latch', [on(POND, POND.out, LATCH.from), on(POND, POND.out, LATCH.to)], { oneWay: true, front: [-Math.round(Math.cos(mid) * 1000) / 1000, -Math.round(Math.sin(mid) * 1000) / 1000] });
  wall('arch', [{ arc: [POND.x, POND.y, POND.out, LATCH.to, 180, 24] }]);
  wall('eaves', [[0, 85.5], on(POND, POND.out, 68)]); // what comes down on the left rolls over the arch to the latch
  wall('bank', [{ arc: [BANK.x, BANK.y, BANK.r, 180, BANK.to, 14] }]);
  post('b1', on(BANK, BANK.r + 0.5, BANK.to));

  // behind the moon: whatever comes down from the lanterns rolls to the left, and through the arch
  const [ax, ay] = on(POND, POND.out, LATCH.from);
  wall('roof', [[52, 84], [32, 75.5], on(MOON, MOON.r, 125)]);
  wall('sill', [[32, 75.5], [ax, ay]], { oneWay: true, front: [-0.25, 0.968] });
  wall('bridgeBack', [on(MOON, MOON.r, 5), [52, 69.5]]);

  wall('guardR', [[52, 43.4], [50.7, 41.4]]);

  // the bridge: up the right side, over the moon, down the middle to the ink
  t.ramps.push({
    id: 'bridge', entry: { x: 49.3, y: 61, r: 2.4, minSpeed: 30 }, width: 4.2,
    path: SPAN,
    styles: [[0, 'ramp']], exit: { maxSpeed: 80, spread: 4 },
  });

  t.inks = [
    { id: 'stone', ...STONE, line: 240, colors: [INDIGO, RED] },
    { id: 'rain', x: 36.2, y: 88.8, r: 1.9, line: 200 },
    { id: 'moon', kind: 'seal', x: MOON.x, y: MOON.y, r: 1.5, z: 0.1, mark: 'moon', points: 5000 },
    { id: 'carp1', kind: 'seal', x: 11.8, y: 70.4, r: 1.3, mark: 'carp', points: 2500 },
    { id: 'carp2', kind: 'seal', x: 8.6, y: 64.6, r: 1.3, mark: 'wave', points: 2500 },
    { id: 'carp3', kind: 'seal', x: 15, y: 64.6, r: 1.3, mark: 'reed', points: 2500 },
    { id: 'cloud', kind: 'seal', x: 43.5, y: 90.4, r: 1.4, mark: 'cloud', points: 3000 },
    { id: 'peak', kind: 'seal', ...PEAK, r: 1.6, mark: 'peak', points: 5000 },
  ];
  t.bumpers.push({ id: 'lampA', x: 16.4, y: 87.6, r: 2.6, points: 100 }, { id: 'lampB', x: 27.6, y: 88.4, r: 2.6, points: 100 }, { id: 'lampC', x: 24.6, y: 81.6, r: 2.6, points: 100 });
  t.standups.push(
    { id: 'blockL1', kind: 'left', a: [0.8, 39.6], b: [0.8, 43.4], mat: 'plastic', points: 500 }, { id: 'blockL2', kind: 'left', a: [0.8, 44.4], b: [0.8, 48.2], mat: 'plastic', points: 500 },
    { id: 'blockR1', kind: 'right', a: [51.2, 43.6], b: [51.2, 47.4], mat: 'plastic', points: 500 }, { id: 'blockR2', kind: 'right', a: [51.2, 48.4], b: [51.2, 52.2], mat: 'plastic', points: 500 },
  );
  t.spinners.push({ id: 'reed', x: 21.1, y: 61, w: 4.4, h: 2.2, lamp: 'spin', points: 50 });

  const lamp = (id) => t.lamps.find((l) => l.id === id);
  for (const [id, x, y] of [['mult2', 21.4, 33], ['mult3', 26, 32.2], ['mult5', 30.6, 33], ['extra', 26, 25.2], ['save', 26, 19.6]]) Object.assign(lamp(id), { x, y });
  const shot = (id, x, y, color, rotDeg, size = 1.3) => ({ id, x, y, size, shape: rotDeg === undefined ? 'circle' : 'arrow', color, ...(rotDeg === undefined ? {} : { rotDeg }), group: 'shots' });
  t.lamps.push(
    shot('shotMoon', 41, 54.6, '#cfdcff', 70), shot('shotPond', 21, 53.6, '#6fb6ff', 94), shot('shotCarp', 12.6, 54.4, '#ff8a5c', 106), shot('shotBridge', 49.1, 56.2, '#ff5a40', 78),
    shot('shotLamps', 27, 57.4, '#ffb04a', 90, 1.1), shot('shotPeak', PEAK.x, PEAK.y - 3.2, '#ffffff', undefined, 0.8),
    shot('shotBlocksL', 3.9, 43.9, '#ffd24a', 180, 1.1), shot('shotBlocksR', 47.9, 47.9, '#ffd24a', 0, 1.1), shot('spin', 21.1, 57.6, '#ffe14a', undefined, 0.8),
    { id: 'jackpot', x: 38.6, y: 31.6, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...['moon', 'carp1', 'carp2', 'carp3', 'cloud', 'peak'].map((id, i) => ({ id: 'g:' + id, x: 19.6 + i * 2.6, y: 28.8, size: 0.85, shape: 'circle', color: RED, group: 'gallery' })),
    ...storyRing(RING.x, RING.y, RING.r, ['#cfdcff', '#ff8a5c', '#ffb04a', '#9fd0a0', '#ffffff']),
  );
  t.flashers.push({ id: 'flMoon', x: 30.4, y: 73.6, z: 2.8, color: '#dfe8ff', group: 'mid' });
  t.toys.push(
    ...t.bumpers.map((b, i) => lantern('paper' + (i + 1), b.x, b.y)),
    brushes(4.6, 103.3), stoneLantern(51.4, 103.3), bamboo(3, 80.2), crane(41.2, 76.8), railing(38, 76, 2.5, 7.5), stakes(t.posts.filter((p) => /^[mhb]\d/.test(p.id))),
  );
  return t;
})();

// ---- a slow song with room in it: a harp, a flute that answers, a frame drum now and then
const MUSIC = {
  bpm: 76, beats: 4, echo: 1.5,
  band: { lead: 'harp', second: ['whistle', 0.5], arp: ['harp', 0.4], pad: ['strings', 0.45], bass: ['contrabass', 0.8], drums: 'hands' },
  parts: {
    still: { chords: 'i | i | VI | v', arp: '1 . . 5 . . 8 .', pad: 'o - - -' },
    paper: {
      chords: 'i | i | VI | v | i | iv | v | i',
      lead: `5 - . 1' - . . 7 | 5 - - - . . 3 4 | 6 - . 1' . . 6 - | 5 - - - . . . . | 1' - . 5' - . 4' 3' | 4' - 1' - . . 6 - | 5 - . 7 . . 2' - | 1' - - - . . . .`,
      bass: '1 - - - | 5 - - - | 1 - - - | 1 - . 5', drums: { kick: 'o . . .', snare: '. . . .' },
    },
    water: {
      chords: 'VI | VII | i | v | VI | iv | VII | i',
      lead: `1' - 6 . 4 - . . | 2' - 7 . 5 - . . | 3' - . 1' 5 - . . | 2' - - - . . . . | 6 - . 1' 4' - . . | 4' - 3' 1' 6 - . . | 2' . 4' - . 2' 7 - | 1' - - - . . . .`,
      second: `. | . | . | . . . . 5 - 7 - | . | . | . | . . . . 5' - 3' -`,
      arp: '1 . 5 . 8 . 5 .', pad: 'o - - -', bass: '1 - . 5', drums: { kick: 'o . . .', snare: '. . . o' },
    },
    stroke: {
      chords: 'i | VII | VI | v | i | VII | iv | v',
      lead: `5 . 1' 5 . 7 5 . | 4 . 7 4 . 2' 7 . | 6 . 1' 6 . 3' 1' . | 5 - - . 7 . 5 . | 1' . 3' 1' . 5' 3' . | 2' . 4' 2' . 7 4' . | 4' - 1' . 6 . 1' . | 2' - - - . . . .`,
      arp: '1 5 8 5 1 5 8 5', pad: 'o - - -', bass: '1 . 5 .', drums: { kick: 'x . . o x . . .', snare: '. . o . . . x o' },
    },
    circle: {
      chords: 'i | VI | III | VII | i | VI | iv | v',
      lead: `1' . 5 1' 3' . 5' . | 4' . 1' . 6 . 1' . | 5' . 3' . 7 . 3' . | 2' - 4' - 2' . 7 . | 1' . 3' . 5' . 3' . | 6 . 1' . 4' . 3' . | 4' . 6 . 1' . 4' . | 5' - - - 2' . . .`,
      second: `5 - - - 3 - - - | 6 - - - 4 - - - | 7 - - - 5 - - - | 4 - - - 2 - - - | 5 - - - 3 - - - | 1' - - - 6 - - - | 6 - - - 4 - - - | 7 - - - 5 - - -`,
      arp: '1 3 5 8 5 3 1 5', pad: 'x - - -', bass: '1 . 1 5', drums: { kick: 'x . o . x . o .', snare: '. . x . . o x o' },
    },
    dry: { chords: 'VI | v | i | i', lead: `6 - 4 - 1' - 6 - | 5 - 7 - 5 - - - | 1' - 5 - 3 - - - | 1 - - - - - - -`, pad: 'o - - -', bass: '1 - - -' },
  },
  fill: { kick: 'o . . .', snare: '. . o o' },
  play: { wait: 'still', play: 'paper water paper still', chapter: 'stroke water', multi: 'circle', over: 'dry' },
};

const EVENING = [{ gi: 1 }, { room: null }];

export default {
  manifest: {
    format: 1, id: 'full-circle', name: 'Full Circle', version: '1.0.0', order: 240, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'An ink painter\'s room on a still night. The ball is the brush: roll it through the ink and it draws where it goes, and whatever it draws a ring around is yours.',
    plugins: ['plugins/brush.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7, sling: { kick: 220 }, inks: { wide: 1.5, thin: 0.42 } },
  table,
  skin: {
    emblem: 'moon',
    palette: { bg1: PAPER, bg2: '#d9ccb0', line: INK, accent: RED, accent2: INDIGO, text: '#f6efdf', ui: GOLD },
    playfield: { art: 'art/playfield.svg', font: 'Optima, Candara, "Gill Sans", "Trebuchet MS", sans-serif', glow: 0 },
    finishes: { wall: 'wood', cabinet: 'wood', plastic: 'plastic' },
    materials: MAT({
      wall: { color: '#1d1916', roughness: 0.32 }, cabinet: { color: '#2a1d15', roughness: 0.45 }, rail: { color: '#94804f', roughness: 0.3, metalness: 1 },
      plastic: { color: RED, roughness: 0.35 }, rubber: { color: '#1b1815', roughness: 0.8 }, post: { color: '#c3a866', roughness: 0.5 },
      sling: { color: INK, roughness: 0.6 }, flipper: { color: '#f4ecd9', roughness: 0.35 }, flipperRubber: { color: RED },
      bumperBody: { color: '#1b1714', roughness: 0.35 }, bumperCap: { color: '#ffdfa8', roughness: 0.5, emissive: '#ff9636' }, bumperRing: { color: '#ffd79a' },
      target: { color: RED, roughness: 0.45, emissive: '#7a1408' }, dropTarget: { color: RED, roughness: 0.45 }, ramp: { color: '#e8a58c', roughness: 0.1, metalness: 0, opacity: 0.34 },
      plunger: { color: '#b99a55', roughness: 0.3, metalness: 1 },
    }),
    room: { kind: 'teahouse', level: 0.8, light: '#ffe6c4', accent: '#ffb070', haze: 0.2 },
    lighting: {
      background: ['#0a0908', '#1a1612'], exposure: 1, env: 0.55,
      ambient: { color: '#f6f4ff', intensity: 0.34 }, key: { color: '#fbf8ff', intensity: 0.8, pos: [-26, 90, 30] },
      lights: [{ color: '#ffc68c', intensity: 30, pos: [22, 86, 14], distance: 50 }, { color: '#cfdcff', intensity: 34, pos: [38, 66, 16], distance: 42 }, { color: '#fff0da', intensity: 30, pos: [26, 24, 16], distance: 56 }],
      bloom: { strength: 0.35, radius: 0.5, threshold: 1.7 },
    },
    backbox: { title: 'FULL CIRCLE', art: 'art/backglass.svg', bg: '#14110e', fg: '#f6efdf', font: 'Optima, Candara, "Gill Sans", "Trebuchet MS", sans-serif', frame: '#3a2a1e', display: { type: 'dmd', color: '#ff7a4a' } },
    sound: { style: 'em', root: 50, scale: 'minor', bright: 0.8, reverb: 0.6, bumperPitch: 0.8, music: MUSIC },
  },
  rules: {
    howTo: ['Roll over the ink stone: now the ball draws.', 'Cross your own line and the ring is closed.', 'Red seals inside a ring are yours.', 'LAUNCH lifts the brush, to keep ink for later.'],
    action: 'lifts the brush, and sets it down again',
    game: { balls: 3, extraBalls: 1, replay: 500000, skill: { top1: 5000, top2: 10000, top3: 20000 } },
    shots: {
      ring: { on: 'ink', phase: 'ring', lamp: 'jackpot', name: 'ANY RING' },
      moon: { on: 'ink', id: 'moon', phase: 'hit', lamp: 'shotMoon', name: 'THE MOON' },
      wheel: { on: 'disc', id: 'wheel', lamp: 'shotMoon', name: 'THE MOON' },
      carp: { on: 'brush', phase: 'carp', lamp: 'shotCarp', name: 'THE CARP' },
      pond: { on: 'spinner', id: 'reed', lamp: 'shotPond', name: 'ROUND THE POND' },
      peak: { on: 'ink', id: 'peak', phase: 'hit', lamp: 'shotPeak', name: 'THE MOUNTAIN' },
      bridge: { on: 'ramp', id: 'bridge', phase: 'exit', lamp: 'shotBridge', name: 'THE BRIDGE' },
      lamps: { on: 'bumper', lamp: 'shotLamps', name: 'LANTERNS' },
      blocksL: { on: 'standup', kind: 'left', lamp: 'shotBlocksL', name: 'LEFT SEAL BLOCKS' },
      blocksR: { on: 'standup', kind: 'right', lamp: 'shotBlocksR', name: 'RIGHT SEAL BLOCKS' },
    },
    story: {
      name: 'One Brush, Five Pictures',
      description: 'A ring with something in it, or a seal block, lights the bridge and the moon, which begin the next picture. After five pictures the scroll is full, and every ball draws.',
      start: ['bridge', 'wheel'],
      qualify: { shot: ['ring', 'blocksL', 'blocksR'], count: 2, say: 'THE NEXT PICTURE WAITS' },
      chapters: [
        { id: 'moon', name: 'THE MOON', lamp: 'ch1', image: 'art/chapters/moon.svg', intro: ['THE MOON IS IN THE WATER', 'DRAW A RING AROUND IT'], time: 60, shotScore: 4000, award: 60000,
          goals: [{ shot: 'moon', count: 1, say: 'RING THE MOON' }],
          onStart: [{ part: 'stone', on: true, line: 260 }, { gi: 0.6, color: '#cfdcff' }, { room: { color: '#b9ccff', level: 0.5, haze: 0.3 } }], onEnd: EVENING },
        { id: 'carp', name: 'THE CARP', lamp: 'ch2', image: 'art/chapters/carp.svg', intro: ['THREE CARP IN A STILL POND', 'ROUND THE POND, ROUND THE CARP'], time: 60, shotScore: 4000, award: 50000,
          goals: [{ shot: 'carp', count: 6, say: 'RING SIX CARP' }],
          onStart: [{ gi: 0.75, color: '#8fc4ff' }, { room: { color: '#6fa4e0', level: 0.7, sweep: 0.08, haze: 0.35 } }], onEnd: EVENING },
        { id: 'lanterns', name: 'THE LANTERNS', lamp: 'ch3', image: 'art/chapters/lanterns.svg', intro: ['THE LANTERNS SWING', 'KNOCK THEM ALL AWAKE'], time: 60, shotScore: 3000, award: 50000,
          goals: [{ shot: 'lamps', count: 8, say: 'EIGHT KNOCKS AT THE LANTERNS' }],
          onStart: [{ part: 'rain', on: true, line: 260 }, { gi: 0.55, color: '#ffb04a' }, { room: { color: '#ffa040', level: 0.75 } }], onEnd: EVENING },
        { id: 'peak', name: 'THE MOUNTAIN', lamp: 'ch4', image: 'art/chapters/peak.svg', intro: ['THE MOUNTAIN COMES OUT OF THE MIST', 'OVER THE BRIDGE, OR ALL THE WAY ROUND IT'], time: 60, shotScore: 5000, award: 60000,
          goals: [{ shot: ['peak', 'bridge'], count: 2, say: 'RING IT, OR CROSS THE BRIDGE' }],
          onStart: [{ part: 'stone', on: true, line: 420 }, { smoke: 0.4, at: 'peak', color: '#f2ede0', sec: 3 }, { quake: 0.3, sec: 1 }, { gi: 0.7, color: '#dfe8d8' }, { room: { color: '#c8d8c8', level: 0.6, haze: 0.6 } }], onEnd: EVENING },
        { id: 'crane', name: 'THE CRANE', lamp: 'ch5', image: 'art/chapters/crane.svg', intro: ['A CRANE LIFTS OFF THE PAPER', 'THREE RINGS BEFORE IT IS GONE'], time: 60, shotScore: 5000, award: 70000,
          goals: [{ shot: 'ring', count: 3, say: 'THREE RINGS WITH SOMETHING IN THEM' }],
          onStart: [{ part: 'stone', on: true, line: 300 }, { gi: 0.9, color: '#ffffff' }, { room: { color: '#ffffff', level: 1.15, haze: 0.3 } }], onEnd: EVENING },
      ],
      finale: { id: 'circle', name: 'FULL CIRCLE', lamp: 'finale', image: 'art/chapters/circle.svg', intro: ['THE SCROLL IS FULL', 'THREE BRUSHES AT ONCE'], time: 60, multiball: 3,
        jackpot: { shots: ['moon', 'carp', 'peak', 'bridge', 'ring', 'blocksL', 'blocksR'], value: 8000, step: 500 },
        onStart: [{ ballSave: 10 }, { part: 'stone', on: true, line: 420, dip: true }, { gi: 0.9, color: '#ffd9a0' }, { room: { color: '#ffc060', level: 1.1, sweep: 0.12, haze: 0.4 } }],
        every: { sec: 7, do: [[{ part: 'stone', on: true, line: 420, dip: true }, { show: 'radial' }]] }, onEnd: EVENING },
    },
  },
  files: {
    'README.md': `# Full Circle

An ink painter's room on a still night, and a table on which the ball is the brush. An ink stone fills it; from then on it
draws a stroke wherever it rolls. Where the stroke crosses itself a ring is closed, and whatever lies inside it is hit as if
by the ball: seals, lanterns, blocks.

* **Three ways round.** The moon is a turning disc in a round wall: a ball that goes in at the lower right is carried about
  and comes out across its own line. The horseshoe runs round the carp pond, from the reed spinner over the arch to the curved
  bank on the left, which throws the ball back across the way it came. And the pond itself has a round end that turns a shot
  about: it often comes out across its own line, with a carp or two inside. The lanterns only make knots.
* **The mountain and the cloud** stand in the open: only a long line, up one side and down the other, closes around them.
* **Ink runs out.** The launch button lifts the brush and sets it down again, to keep ink for the loop that counts. The bridge
  leads over the moon and back to the ink.
* **The story.** Two rings with something in them (or hits on the seal blocks at the sides) light the bridge and the moon, which
  begin the next picture: the moon, the carp, the lanterns, the mountain, the crane. After five the scroll is full, and three
  balls draw at once.

Designed by Carter Cole, built with an AI assistant (Claude). Licence: CC BY 4.0.
`,
    'plugins/brush.js': `// The painter's eye: it tells a ring around a carp from the others, keeps the gallery of seals that were ringed with this ball,
// pays a second and a third ring that are drawn with one load of ink, moves the paper lanterns and the crane, and says what
// there is to do with the ink the first few times.
const SEALS = ['moon', 'carp1', 'carp2', 'carp3', 'cloud', 'peak'];
const GALLERY = 50000; // every seal of the table ringed with one ball
const AGAIN = 2500; // the second ring of one load, and as much more for each one after it, up to five
const COUNT = ['', '', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
const RED = '${RED}';
const GOLD = '${GOLD}';
export default {
  id: 'brush',
  name: 'The Painter',
  kind: 'feature',
  description: 'Keeps a gallery of the seals ringed with one ball, pays several rings drawn with one load of ink, and moves the lanterns and the crane.',
  setup(api) {
    const own = () => api.own(() => ({ dips: 0, hung: [] }));
    const swing = [0, 0, 0]; // how much each lantern swings
    let rings = 0; // with this load of ink
    let fly = 0; // the crane: 0 on its stone, 1 in the air
    let up = false;
    const gallery = () => { const { hung } = own(); for (const id of SEALS) api.lamps.set('g:' + id, hung.includes(id)); };

    api.audio.define('hung', (a) => { for (let i = 0; i < 6; i++) a.tone({ type: 'sine', f: a.note(i * 2, 1), dur: 0.5, a: 0.005, gain: 0.08, t: i * 0.08 }); });
    api.audio.define('knot', (a, p) => { for (let i = 0; i < Math.min(5, p.n || 2); i++) a.tone({ type: 'triangle', f: a.note(4 + i, 1), dur: 0.22, gain: 0.07, t: 0.25 + i * 0.07 }); });

    api.on('ink', (e) => {
      if (e.phase === 'load') {
        rings = 0;
        const me = own();
        me.dips += 1;
        if (me.dips <= 3) api.hud.message(me.dips === 1 ? 'THE BALL IS A BRUSH' : 'CROSS YOUR OWN LINE', 1500, 2);
      }
      if (e.phase === 'hit') {
        api.lamps.flash('g:' + e.id, 0.8, 10);
        if (e.id.startsWith('carp')) api.emit('brush', { phase: 'carp', id: e.id, ball: e.ball, x: e.x, y: e.y });
        const me = own();
        if (me.hung.includes(e.id)) return;
        me.hung.push(e.id);
        if (me.hung.length >= SEALS.length) {
          me.hung = [];
          api.score.add(GALLERY, 'gallery', { x: e.x, y: e.y });
          api.hud.message('EVERY SEAL IS YOURS  ' + GALLERY.toLocaleString(), 2400, 4);
          api.audio.play('hung');
          api.lamps.show('sparkle', { dur: 1.6, group: 'gallery' });
          if (!api.game.story) api.room({ color: GOLD, level: 1.3 }, 3);
        }
        gallery();
      }
      if (e.phase === 'ring') {
        rings += 1;
        if (rings > 1) {
          const n = Math.min(6, rings);
          const pay = AGAIN * (n - 1);
          api.score.add(pay, 'one brush', { x: e.x, y: e.y });
          api.hud.message(COUNT[+n] + ' RINGS, ONE BRUSH  ' + pay.toLocaleString(), 1500, 3);
          api.audio.play('knot', { n });
        } else if (!api.game.story) api.hud.message(e.held > 1 ? 'A RING AROUND ' + e.held : 'A RING', 1000, 2);
        if (e.held >= 3) api.room({ color: RED, level: 1.25 }, 1);
      }
      if (e.phase === 'lift') api.hud.message('BRUSH UP', 700, 1);
      if (e.phase === 'down') api.hud.message('BRUSH DOWN', 700, 1);
    });
    api.on('ball:ready', (e) => {
      if (e.relaunch) return;
      rings = 0;
      own().hung = [];
      gallery();
    });

    // the lanterns swing when they are knocked, and the crane rises while its picture is painted
    api.on('bumper', (e) => { const i = ['lampA', 'lampB', 'lampC'].indexOf(e.id); if (i >= 0) swing[+i] = 1; });
    api.on('chapter', (e) => { up = e.phase === 'start' && (e.id === 'crane' || e.id === 'circle'); });
    api.onFrame(({ dt, t }) => {
      for (let i = 0; i < 3; i++) {
        swing[+i] *= Math.exp(-2.6 * dt);
        const lean = 0.22 * swing[+i] * Math.sin(t * 15);
        api.fx.toy('paper' + (i + 1), (piece) => { piece.rotation.z = lean; piece.rotation.x = 0.6 * lean; });
      }
      fly += ((up ? 1 : 0) - fly) * Math.min(1, dt * 0.9);
      const lift = fly * (5.5 + 0.6 * Math.sin(t * 1.7));
      api.fx.toy('crane', (piece) => { piece.position.y = lift; piece.rotation.z = fly * 0.14 * Math.sin(t * 1.7 + 1); });
    });
    return () => { for (const id of SEALS) api.lamps.set('g:' + id, false); };
  },
};
`,
  },
};
