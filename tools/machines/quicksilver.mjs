// Quicksilver: the engine room of the survey ship Lantern Moth, whose drive runs on liquid metal. The coolant loop has sprung a
// leak, and the crew chases beads of quicksilver through the machinery. In the middle of the table stands the Shear: a blade
// at the fork of two pipes. A ball shot up its stem is cut in two, the halves run up the pipes, drop into the subway and come
// up in the breech of the two injectors over the slingshots, which LAUNCH fires. Halves can be cut again, down to eight beads,
// and beads that touch flow together. Only a bead fits the pipes; only a whole ball of steel trips a breaker or sticks to the coil.
import { AUTHORS, MAT, base, r1, storyRing } from './lib.mjs';

const TEAL = '#3ff0d8';
const AMBER = '#ffb23a';
const ICE = '#bfe9ff';
const CHROME = '#dfe6ee';
const Q = Math.PI / 2;

// ---- the Shear: a mouth that narrows to a stem, the blade, and a pipe to either side of it
const CX = 26;
const FAN = 0.6; // radians: how far apart the halves leave, and how the pipes lie
const U = [-Math.sin(FAN), Math.cos(FAN)]; // up the port pipe
const N = [Math.cos(FAN), Math.sin(FAN)]; // across it, towards the blade
const EDGE = { x: CX, y: 70.5 }; // the point of the blade
const STEM = 2.4; // half as wide as the stem: a whole ball always meets the edge
const GATE = 3; // from the edge to the wall beside it: whatever is in a pipe can always roll out again
const PIPE = 3.6; // how wide a pipe is
const WAY = 2.05; // where the beads run in it, from its outer wall
const TIP = 11.2; // how long
const LIP = [21.6, 56.5]; // the port end of the mouth
const P0 = [EDGE.x - GATE * N[0], EDGE.y - GATE * N[1]];
/** A point of the port pipe: t cm up its outer wall, `off` cm across towards the blade. */
const pipe = (t, off = 0) => [r1(P0[0] + t * U[0] + off * N[0]), r1(P0[1] + t * U[1] + off * N[1])];
const star = (pts) => pts.map(([x, y]) => [r1(2 * CX - x), y]); // the same to starboard
const ELBOW = (CX - STEM - P0[0]) / U[0]; // where the stem ends and the pipe begins
const SINK = pipe(9.2, WAY); // the hole at the end of a pipe
const GUN = { x: 8.8, y: 40.2, from: 28, to: 92 }; // the port injector: across to the bypass, past the Shear, up to the breakers
const MID = ((GUN.from + GUN.to) / 2) * (Math.PI / 180); // where it points at rest
const BREECH = [r1(GUN.x - 3.4 * Math.cos(MID)), r1(GUN.y - 3.4 * Math.sin(MID))]; // the subway comes up behind it
const COIL = { x: CX, y: 46.5 };

// the breaker panel: three drop targets on a backboard that runs on from the port pipe
const BANK = { from: [5.4, 73.4], to: pipe(TIP) };
const BL = Math.hypot(BANK.to[0] - BANK.from[0], BANK.to[1] - BANK.from[1]);
const BD = [(BANK.to[0] - BANK.from[0]) / BL, (BANK.to[1] - BANK.from[1]) / BL];
const onBank = (s, out = 0.9) => [r1(BANK.from[0] + s * BD[0] + out * BD[1]), r1(BANK.from[1] + s * BD[1] - out * BD[0])];

/** Three decimals are plenty. */
const neat = (toy) => JSON.parse(JSON.stringify(toy, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const steel = { color: '#8b96a6', metalness: 0.95, roughness: 0.32, finish: 'brushed' };
const chrome = { color: CHROME, metalness: 1, roughness: 0.06 };
const dark = { color: '#141d30', roughness: 0.4, metalness: 0.4 };

/** Plink, the maintenance drone: a chrome pod on a rotor ring, one eye, and a jar for the beads it has caught. */
const plink = (x, y) => neat({
  id: 'plink', x, y,
  base: [
    { shape: 'turned', outline: [[0, 0], [1.5, 0], [1.56, 0.14, 0.05], [1.2, 0.36, 0.1], [0.4, 0.5, 0.1], [0.3, 1.25], [0, 1.25]], ...steel },
    { shape: 'screw', size: [0.16], at: [1.2, 0, 0.3], around: 3 },
  ],
  parts: [
    { shape: 'sphere', size: [1.2, 1.1, 1], at: [0, 0, 2.45], ...chrome },
    { shape: 'sphere', size: [0.96, 0.5, 0.56], at: [0, -0.72, 2.55], color: '#0a1424', roughness: 0.12 },
    { shape: 'sphere', size: [0.36, 0.16, 0.36], at: [0, -1.14, 2.58], color: '#d8fff8', emissive: TEAL, glow: 1.7 },
    { shape: 'torus', size: [1.5, 0.07], at: [0, 0, 3.1], rot: [Q, 0, 0], ...steel },
    { shape: 'cyl', size: [0.16, 0.16, 0.5], at: [0, 0, 3.3], ...steel },
    { shape: 'rod', points: [[0.55, 0.2, 3.3], [0.8, 0.3, 4.2]], size: [0.045], ...steel },
    { shape: 'sphere', size: [0.14], at: [0.8, 0.3, 4.26], color: '#ffe0a0', emissive: AMBER, glow: 1.5 },
    { shape: 'rod', points: [[-1.05, -0.2, 2.2], [-1.55, -0.7, 1.75], [-1.45, -1.15, 1.3]], size: [0.07], ...steel },
    { shape: 'rod', points: [[1.05, -0.2, 2.2], [1.55, -0.7, 1.75], [1.45, -1.15, 1.3]], size: [0.07], ...steel },
    { shape: 'cyl', size: [0.34, 0.34, 0.56], at: [1.45, -1.15, 1], color: ICE, opacity: 0.4, roughness: 0.05 },
    { shape: 'sphere', size: [0.2], at: [1.45, -1.15, 0.92], ...chrome },
    { shape: 'sphere', size: [0.13], at: [1.36, -1.05, 1.16], ...chrome },
    { shape: 'cone', size: [0.2, 0.36], at: [-1.45, -1.15, 1.12], rot: [Math.PI, 0, 0], color: AMBER, roughness: 0.5 },
  ],
});

/** A coolant tank in a top corner: glass, a column of quicksilver, a cap with a pipe, and a warning lamp. */
const tank = (id, x, y, level, turn) => neat({
  id, x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [2.5, 0], [2.6, 0.2, 0.08], [2.3, 0.5, 0.1], [2.05, 0.62], [0, 0.62]], ...steel },
    { shape: 'turned', outline: [[0, 0.64], [1.7, 0.64], [1.7, level, 0.06], [0, level + 0.12]], color: '#e9eef5', metalness: 1, roughness: 0.04 },
    { shape: 'turned', outline: [[1.9, 0.62], [1.95, 1.1, 0.3], [1.95, 5.3, 0.3], [1.9, 5.8]], color: ICE, roughness: 0.04, opacity: 0.26 },
    { shape: 'torus', size: [1.98, 0.09], at: [0, 0, 2.3], rot: [Q, 0, 0], ...steel },
    { shape: 'torus', size: [1.98, 0.09], at: [0, 0, 4.1], rot: [Q, 0, 0], ...steel },
    { shape: 'turned', outline: [[0, 5.8], [2.1, 5.8], [2.28, 5.94, 0.08], [2.28, 6.28, 0.08], [1.2, 6.7, 0.3], [0.5, 7.2, 0.2], [0, 7.26]], ...steel },
    { shape: 'rod', points: [[0, 0, 7.1], [0, 0, 8], [1.7 * turn, 0.9, 8.6], [3.2 * turn, 2.2, 8.6]], size: [0.24], ...chrome },
    { shape: 'cyl', size: [0.3, 0.3, 0.34], at: [-1.3 * turn, -0.9, 6.86], ...dark },
    { shape: 'sphere', size: [0.3, 0.3, 0.34], at: [-1.3 * turn, -0.9, 7.2], color: '#ffd9a0', emissive: AMBER, glow: 1.6 },
    { shape: 'plate', points: [[-1.1, 0], [1.1, 0], [1.1, 0.8], [-1.1, 0.8]], size: [0.08], at: [0, -1.99, 3], rot: [Q, 0, 0], round: 0.1, color: '#10203a', roughness: 0.4, relief: { text: id === 'tankL' ? 'PORT' : 'STBD', size: 0.42, at: [0, 0.4], ink: TEAL } },
    { shape: 'screw', size: [0.2], at: [2.3, 0, 0.45], around: 6 },
  ],
});

const table = (() => {
  const t = base({ lane: TEAL, flash: '#e8fbff', flash2: AMBER });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // open at the top: the lanes beside the slings are not safe, and the injectors need the room
  t.walls.find((w) => w.id === 'railL').pts = [[3.3, 33.6], [3.3, 22.5], [15.8, 13.1]];
  t.walls.find((w) => w.id === 'railR').pts = [[48.7, 33.6], [48.7, 22.5], [36.2, 13.1]];

  // the Shear. Its mouth opens downwards, so whatever does not get through rolls out again; nothing can come in from above
  const shell = [LIP, [CX - STEM, 66], pipe(ELBOW), pipe(TIP), pipe(TIP, PIPE), [CX, 83]];
  const lining = [[CX - 0.7, EDGE.y + 3.2], pipe(5.6, PIPE), pipe(TIP, PIPE)];
  wall('shearL', shell);
  wall('shearR', star(shell));
  wall('pipeL', lining);
  wall('pipeR', star(lining));
  post('s1', LIP);
  post('s2', star([LIP])[0]);
  t.splitters = [{ id: 'shear', x: EDGE.x, y: EDGE.y, angleDeg: 270, len: 3.2, w: 1.4, speed: 55, fan: FAN, refill: 6, most: 8, points: 750, color: ICE }];
  t.holes.push(
    { id: 'capL', x: SINK[0], y: SINK[1], r: 1.25, to: 'subL', points: 400, captureSpeed: 900 },
    { id: 'capR', x: r1(2 * CX - SINK[0]), y: SINK[1], r: 1.25, to: 'subR', points: 400, captureSpeed: 900 },
  );

  // the subway: from the end of each pipe to the breech of the injector on that side
  const subL = [[SINK[0], SINK[1], -4.4], [15, 66, -4.6], [8.2, 54, -4.6], [5.6, 44.5, -4.6], [BREECH[0], BREECH[1], -4.3]];
  const subR = subL.map(([x, y, z]) => [r1(2 * CX - x), y, z]);
  const pop = { x: r1(104 * Math.cos(MID)), y: r1(104 * Math.sin(MID)) };
  t.ramps.push(
    { id: 'subL', kind: 'tunnel', speed: 95, path: subL, exit: { pop: true, vx: pop.x, vy: pop.y, spread: 3 } },
    { id: 'subR', kind: 'tunnel', speed: 95, path: subR, exit: { pop: true, vx: -pop.x, vy: pop.y, spread: 3 } },
  );
  // the sumps: whatever runs down a side wall from the pumps drops into one, and comes up in the same breech
  const drainL = [[2.25, 66.2, -4.4], [2.4, 56, -4.6], [3.6, 46.5, -4.6], [BREECH[0], BREECH[1], -4.3]];
  const drainR = drainL.map(([x, y, z]) => [r1(2 * CX - x), y, z]);
  t.ramps.push(
    { id: 'drainL', kind: 'tunnel', speed: 95, path: drainL, exit: { pop: true, vx: pop.x, vy: pop.y, spread: 3 } },
    { id: 'drainR', kind: 'tunnel', speed: 95, path: drainR, exit: { pop: true, vx: -pop.x, vy: pop.y, spread: 3 } },
  );
  t.holes.push(
    { id: 'sumpL', x: drainL[0][0], y: drainL[0][1], r: 1.5, to: 'drainL', points: 300, captureSpeed: 900 },
    { id: 'sumpR', x: drainR[0][0], y: drainR[0][1], r: 1.5, to: 'drainR', points: 300, captureSpeed: 900 },
  );
  wall('downL', [[4.2, 63.5], [4.2, 69]]);
  post('d1', [4.2, 63.5]);
  post('d2', [4.2, 69]);
  post('d3', [47.8, 63.5]);
  // the port one swings up first, to the breakers above it; the starboard one to the turbine above it, past the bypass
  t.cannons = [
    { id: 'gunL', x: GUN.x, y: GUN.y, fromDeg: GUN.from, toDeg: GUN.to, secs: 3.6, speed: 330, wait: 7, points: 500 },
    { id: 'gunR', x: r1(2 * CX - GUN.x), y: GUN.y, fromDeg: 146, toDeg: 90, secs: 3.6, speed: 330, wait: 7, points: 500 },
  ];
  // a guard over each outlane: what falls down the wall is sent to the flipper, and only a bounce gets past
  wall('guardL', [[0.2, 40], [1.7, 36.6]]);
  wall('guardR', [[51.8, 40], [50.3, 36.6]]);

  // port: the breaker panel. Its backboard leads whatever comes down behind it into the lane by the wall
  wall('panel', [BANK.from, BANK.to]); // no post at its lower end: a ball would come to rest against it
  [0, 1, 2].forEach((i) => t.drops.push({ id: 'brk' + (i + 1), bank: 'A', a: onBank(1 + i * 3.7), b: onBank(4.5 + i * 3.7), points: 500 }));

  // starboard: the bypass ramp, which shares the lip of the mouth, and beside it the lane with the turbine
  const lipR = star([LIP])[0];
  const meet = star([pipe(ELBOW + 8.6)])[0]; // where the ramp's guide ends on the pipe
  wall('rampA', [lipR, [32.4, 64], [33, 70], meet]);
  wall('rampB', [[37.3, 61], [37.3, 66], [38.3, 71]]);
  wall('rampBack', [[33.1, 72.5], [38.3, 71]]);
  wall('loopWall', [[44.2, 62], [44.2, 73], [47.8, 69], [47.8, 63.5]]); // and on, as the roof and the wall of the starboard sump's way down
  post('r2', [37.3, 61]);
  post('r3', [44.2, 62]);
  t.ramps.push({
    id: 'bypass', entry: { x: 35, y: 65.6, r: 2.3, minSpeed: 30 }, width: 4.4,
    path: [[34.9, 64.2, 0.15], [35.2, 68, 0.9], [36, 72.6, 2.6], [37, 78, 4.6], [37.8, 85, 6.2], [36.6, 94, 7.1], [30.5, 101.6, 7.3], [21, 103, 7.1], [11.5, 99.5, 6.8], [5.6, 92, 6.4], [3.4, 80, 5.8], [3.2, 64, 5], [3.4, 50, 4.2], [4.4, 43, 3.7], [4.9, 39.5, 3.45], [5.2, 36.2, 3.2]],
    styles: [[0, 'ramp'], [4, 'wire']], exit: { maxSpeed: 85, spread: 4 },
  });
  t.spinners.push({ id: 'turbine', x: 40.8, y: 66.5, w: 6.2, h: 2.2, lamp: 'spin' });

  // the gauges on the side walls, where the injector across the table can reach them
  for (const [side, kind, x] of [['L', 'port', 0.65], ['R', 'starboard', 51.35]]) t.standups.push({ id: 'gauge' + side, kind, a: [x, 53.4], b: [x, 57.8], mat: 'plastic', points: 750 }, { id: 'dial' + side, kind, a: [x, 58.4], b: [x, 62.8], mat: 'plastic', points: 750 });

  t.bumpers.push({ id: 'pumpL', x: 9.6, y: 86.2, r: 2.8, points: 100 }, { id: 'pumpC', x: CX, y: 89.4, r: 2.4, points: 100 }, { id: 'pumpR', x: 44.6, y: 85.6, r: 2.8, points: 100 });
  t.magnets.push({ id: 'coil', ...COIL, r: 9, core: 1.6, hold: 0.55, fling: 320, flingAngleDeg: 90, flingSpread: 0.05, cooldown: 2.2, captureSpeed: 240, color: TEAL });

  for (const [id, x, y] of [['mult2', 21, 32.1], ['mult3', 26, 31.1], ['mult5', 31, 32.1], ['extra', 14.6, 30], ['save', 26, 21.5]]) Object.assign(lamp(id), { x, y });
  const arc = (i) => { const a = ((146 - i * 16) * Math.PI) / 180; return { x: r1(COIL.x + 8.4 * Math.cos(a)), y: r1(COIL.y + 8.4 * Math.sin(a)) }; };
  const chase = (id, path, n) => Array.from({ length: n }, (_, i) => {
    const f = ((i + 0.5) / n) * (path.length - 1);
    const k = Math.floor(f);
    return { id: id + (i + 1), x: r1(path[k][0] + (path[k + 1][0] - path[k][0]) * (f - k)), y: r1(path[k][1] + (path[k + 1][1] - path[k][1]) * (f - k)), size: 0.55, shape: 'circle', color: TEAL, group: id };
  });
  const mid = pipe(4.6, WAY);
  const aim = (g, far) => ({ x: r1(g.x + far * Math.cos(MID) * (g.x < CX ? 1 : -1)), y: r1(g.y + far * Math.sin(MID)) });
  t.lamps.push(
    { id: 'shotShear', x: CX, y: 59.2, size: 1.3, shape: 'arrow', color: ICE, rotDeg: 90, group: 'shots' },
    { id: 'shotWhole', x: CX, y: 63.6, size: 1.1, shape: 'star', color: '#ffffff', group: 'shots' },
    { id: 'shotCapL', x: mid[0], y: mid[1], size: 0.8, shape: 'circle', color: ICE, group: 'shots' },
    { id: 'shotCapR', x: r1(2 * CX - mid[0]), y: mid[1], size: 0.8, shape: 'circle', color: ICE, group: 'shots' },
    { id: 'shotBreakers', x: 14.6, y: 66.6, size: 1.3, shape: 'arrow', color: AMBER, rotDeg: 104, group: 'shots' },
    { id: 'shotRamp', x: 34.5, y: 59.6, size: 1.3, shape: 'arrow', color: '#7dff8a', rotDeg: 86, group: 'shots' },
    { id: 'shotLoop', x: 40.7, y: 57.6, size: 1.3, shape: 'arrow', color: '#ffe14a', rotDeg: 82, group: 'shots' },
    { id: 'spin', x: 40.8, y: 62.6, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    { id: 'shotGaugeL', x: 4.3, y: 58.1, size: 1.2, shape: 'arrow', color: '#ff8fb0', rotDeg: 180, group: 'shots' },
    { id: 'shotGaugeR', x: 47.7, y: 58.1, size: 1.2, shape: 'arrow', color: '#ff8fb0', rotDeg: 0, group: 'shots' },
    { id: 'injL', ...aim(t.cannons[0], 9.4), size: 1.1, shape: 'circle', color: AMBER, group: 'shots' },
    { id: 'injR', ...aim(t.cannons[1], 9.4), size: 1.1, shape: 'circle', color: AMBER, group: 'shots' },
    { id: 'shotCoil', x: CX, y: 49.4, size: 0.8, shape: 'circle', color: TEAL, group: 'shots' },
    { id: 'shotPumps', x: CX, y: 85.4, size: 0.8, shape: 'circle', color: AMBER, group: 'shots' },
    { id: 'jackpot', x: 37.4, y: 30, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...[0, 1, 2].map((i) => { const [x, y] = onBank(2.75 + i * 3.7, 3); return { id: 'dropA' + (i + 1), x, y, size: 0.9, shape: 'circle', color: AMBER, group: 'drops' }; }),
    ...Array.from({ length: 8 }, (_, i) => ({ id: 'bead' + (i + 1), ...arc(i), size: 0.75, shape: 'circle', color: i < 7 ? ICE : '#ffffff', group: 'beads' })),
    ...storyRing(COIL.x, COIL.y, 5.6, ['#ffb23a', ICE, '#ff8fb0', TEAL, '#b89aff']),
    ...chase('subL', subL.slice(1), 4),
    ...chase('subR', subR.slice(1), 4),
  );
  t.flashers.push({ id: 'flShear', x: CX, y: 80.6, z: 2.8, color: ICE, group: 'shear' }, { id: 'flPanel', x: 4, y: 79.5, z: 2.6, color: AMBER, group: 'mid' }, { id: 'flLoop', x: 48, y: 76, z: 2.6, color: AMBER, group: 'mid' });
  t.toys.push(plink(CX, EDGE.y + 9.9), tank('tankL', 4.6, 103.3, 4.2, 1), tank('tankR', 51.4, 103.3, 2.6, -1));
  return t;
})();

// ---- the hum of the drive: a pulse in the bass, glass over it, and a lead that climbs when the alarms go
const MUSIC = {
  bpm: 108, beats: 4, echo: 1.5,
  band: { lead: 'lead', second: ['glass', 0.55], arp: ['pluck', 0.42], pad: ['synthpad', 0.5], bass: 'synthbass', drums: 'machine' },
  parts: {
    idle: { chords: 'i | i | VI | VII', arp: '1 . 5 . 8 . 5 .', pad: 'o - - -', drums: { hat: 'o . . . o . . .' } },
    watch: {
      chords: 'i | VI | III | VII | i | VI | iv | V',
      lead: `5 . 1' . 7 5 . 3 | 6 . 1' . 6 4 . 1 | 5 . 7 . 3' . 2' 7 | 2' - . 7 5 - . . | 5 . 1' . 2' 3' . 1' | 6 . 4' . 3' 1' . 6 | 4 . 6 . 1' . 6 4 | 5 - 7 - 2' - . .`,
      arp: '1 5 8 5 3 5 8 5', bass: '1 . 1 5 1 . 5 .', drums: { kick: 'x . . . x . . .', snare: '. . x . . . x .', hat: 'x o x o x o x o' },
    },
    pumps: {
      chords: 'VI | VII | i | i | VI | VII | III | V',
      lead: `1' - 6 - 4 6 1' . | 2' - 7 - 5 7 2' . | 3' . 2' 1' 7 - 5 . | 1' - - . . 5 7 1' | 4' - 1' - 6 1' 4' . | 5' - 2' - 7 2' 5' . | 3' . 5' . 3' 1' . 7 | 2' - - . 7 - 5 .`,
      second: `. | . | 5 - - - 3 - - - | 1 - - - . . . . | . | . | 3 - - - 5 - - - | 7 - - - 2' - - -`,
      arp: '1 3 5 8 5 3 5 8', pad: 'o - - -', bass: '1 . 1 . 5 . 1 .', drums: { kick: 'x . . x x . . .', snare: '. . x . . . x .', hat: 'x o x o x o x x' },
    },
    alarm: {
      chords: 'i | bII | i | VII | iv | bII | V | V',
      lead: `1' . 1' 5 . 1' . 5 | b2' . b2' 4 . b2' . 4 | 1' . 3' . 5' . 3' 1' | 7 - 5 . 2 . 5 . | 4' . 4' 1' . 4' . 6 | b2' . 4' . 6' . 4' b2' | 2' . 7 . 5 . 7 2' | 5' - - - . 7 2' 5'`,
      arp: '1 5 1 5 8 5 1 5', pad: 'x - - -', bass: '1 1 . 1 1 . 5 1', drums: { kick: 'x . . x . . x .', snare: '. . x . . x . x', hat: 'x x x x x x x x' },
      band: { second: ['bell', 0.5] },
    },
    burn: {
      chords: 'i | VII | VI | VII | i | III | iv | V',
      lead: `1' 1' . 5 1' . 3' . | 2' 2' . 7 2' . 4' . | 1' . 6 . 4' . 3' 1' | 2' - 7 - 5 . 7 2' | 3' 3' . 1' 3' . 5' . | 5' . 3' . 7 . 3' 5' | 4' . 1' 6 4' . 1' 6 | 5' . 7' . 5' - . .`,
      second: `5 - - - 3 - - - | 7 - - - 5 - - - | 6 - - - 4 - - - | 7 - - - 2' - - -`,
      arp: '1 3 5 8 5 3 1 3', pad: 'x - x -', bass: '1 . 1 1 5 . 1 5', drums: { kick: 'x . . x x . x .', snare: '. . x . . . x x', hat: 'x x x x x x x x' },
      band: { second: ['horn', 0.6], pad: ['choir', 0.6] },
    },
    rest: { chords: 'VI | VII | i | i', lead: `6 - 4 - 1' - 6 - | 7 - 5 - 2' - 7 - | 5 - - - 3 - 1 - | 1 - - - . . . .`, pad: 'o - - -', bass: '1 - - - 5 - - -' },
  },
  fill: { hat: 'x x x x x x x x', snare: '. . . . o o x X' },
  play: { wait: 'idle', play: 'watch pumps watch', chapter: 'alarm', multi: 'burn', over: 'rest' },
};

const DARK = [{ gi: 1 }, { room: null }];

export default {
  manifest: {
    format: 1, id: 'quicksilver', name: 'Quicksilver', version: '1.0.0', order: 170, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'The survey ship Lantern Moth runs on liquid metal, and her coolant loop has sprung a leak. A blade in the engine room cuts the ball into beads of quicksilver, two injectors fire them back, and whatever touches flows together again.',
    plugins: ['plugins/coolant.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7, drop: { threshold: 170 }, bumper: { kick: 190 }, sling: { kick: 215 }, nudge: { strength: 28 } },
  table,
  skin: {
    emblem: 'star',
    palette: { bg1: '#0b1a33', bg2: '#04070f', line: '#9fb3c8', accent: TEAL, accent2: AMBER, text: '#e6f4ff', ui: TEAL },
    playfield: { art: 'art/playfield.svg', font: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', glow: 0 },
    finishes: { wall: 'brushed', cabinet: 'brushed', bumperBody: 'brushed', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#aab6c6', roughness: 0.2, metalness: 0.95 }, cabinet: { color: '#0d1830', roughness: 0.3, metalness: 0.5 }, rail: { color: CHROME, roughness: 0.12, metalness: 1 },
      plastic: { color: '#12284a', roughness: 0.2 }, rubber: { color: '#0b1020', roughness: 0.8 }, post: { color: '#e6eef8', roughness: 0.15, metalness: 0.9 },
      sling: { color: AMBER, roughness: 0.5 }, flipper: { color: '#e8eef6', roughness: 0.2, metalness: 0.3 }, flipperRubber: { color: TEAL },
      bumperBody: { color: '#c4cedc', roughness: 0.14, metalness: 1 }, bumperCap: { color: '#0f2a4a', roughness: 0.2, emissive: TEAL }, bumperRing: { color: '#e9fbff' },
      target: { color: '#ffd98a', roughness: 0.3, emissive: '#d9861a' }, dropTarget: { color: '#ffb23a', roughness: 0.35 }, ramp: { color: '#cfeeff', roughness: 0.05, metalness: 0.2, opacity: 0.36 },
      plunger: { color: CHROME, roughness: 0.15, metalness: 1 }, mercuryBall: { color: '#f4f8ff', color2: '#7fd8e6' },
    }),
    room: { kind: 'laboratory', level: 0.66, floor: '#6b7c94', walls: '#44546e', light: '#bfe9ff', accent: TEAL, haze: 0.22 },
    lighting: {
      background: ['#03060d', '#0b1a33'], exposure: 1.2, env: 0.8,
      ambient: { color: '#c4dcff', intensity: 0.38 }, key: { color: '#eaf4ff', intensity: 0.95, pos: [-20, 92, 34] },
      lights: [{ color: '#3fe0d0', intensity: 70, pos: [26, 78, 15], distance: 58 }, { color: '#ffb23a', intensity: 50, pos: [8, 40, 14], distance: 46 }, { color: '#ffb23a', intensity: 50, pos: [44, 40, 14], distance: 46 }, { color: '#9cc4ff', intensity: 45, pos: [26, 22, 16], distance: 56 }],
      bloom: { strength: 0.45, radius: 0.55, threshold: 1.6 },
    },
    backbox: { title: 'QUICKSILVER', art: 'art/backglass.svg', bg: '#050a16', fg: '#dff6ff', font: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', frame: '#9fb3c8', display: { type: 'dmd', color: '#5ff5e0' } },
    sound: { style: 'synth', root: 50, scale: 'minor', bright: 1.1, reverb: 0.5, bumperPitch: 1.35, music: MUSIC },
  },
  rules: {
    howTo: ['Shoot the middle: the Shear cuts the ball in two.', 'Beads run up the pipes and load the injectors.', 'LAUNCH fires them. Cut beads again, down to eight.', 'Let every bead flow back into one ball to cash in.'],
    action: 'fires the injectors',
    game: { balls: 3, extraBalls: 1, replay: 1600000, skill: { top1: 8000, top2: 20000, top3: 8000 } },
    shots: {
      cut: { on: 'splitter', phase: 'cut', lamp: 'shotShear', name: 'THE SHEAR' },
      capL: { on: 'hole', id: 'capL', lamp: 'shotCapL', name: 'PORT PIPE' },
      capR: { on: 'hole', id: 'capR', lamp: 'shotCapR', name: 'STARBOARD PIPE' },
      breakers: { on: 'drop', lamp: 'shotBreakers', name: 'BREAKERS' },
      ramp: { on: 'ramp', id: 'bypass', phase: 'exit', lamp: 'shotRamp', name: 'BYPASS' },
      loop: { on: 'spinner', id: 'turbine', lamp: 'shotLoop', name: 'TURBINE' },
      gaugeL: { on: 'standup', kind: 'port', lamp: 'shotGaugeL', name: 'PORT GAUGE' },
      gaugeR: { on: 'standup', kind: 'starboard', lamp: 'shotGaugeR', name: 'STARBOARD GAUGE' },
      fireL: { on: 'cannon', id: 'gunL', phase: 'fire', lamp: 'injL', name: 'PORT INJECTOR' },
      fireR: { on: 'cannon', id: 'gunR', phase: 'fire', lamp: 'injR', name: 'STARBOARD INJECTOR' },
      coil: { on: 'magnet', id: 'coil', phase: 'grab', lamp: 'shotCoil', name: 'THE COIL' },
      pumps: { on: 'bumper', lamp: 'shotPumps', name: 'PUMPS' },
      three: { on: 'beads', phase: 'three', lamp: 'bead3', name: 'THREE BEADS' },
      eight: { on: 'beads', phase: 'eight', lamp: 'bead8', name: 'EIGHT BEADS' },
      whole: { on: 'beads', phase: 'reunion', lamp: 'shotWhole', name: 'ALL TOGETHER' },
    },
    story: {
      name: 'Seal The Loop',
      description: 'Three cuts, breakers, gauges or beads up a pipe light the bypass and the turbine, which start the next job in the engine room. After five jobs the loop is sealed and the drive burns at full.',
      start: ['ramp', 'loop'],
      qualify: { shot: ['cut', 'breakers', 'capL', 'capR', 'gaugeL', 'gaugeR'], count: 3, say: 'BYPASS AND TURBINE LIT' },
      chapters: [
        { id: 'leak', name: 'FIND THE LEAK', lamp: 'ch1', image: 'art/chapters/leak.svg', intro: ['THE LOOP IS LOSING METAL', 'CUT THE BALL TO TRACE IT'], time: 50, shotScore: 4000, award: 40000,
          goals: [{ shot: 'cut', count: 2, say: 'TWO CUTS AT THE SHEAR' }],
          onStart: [{ gi: 0.7, color: AMBER }, { room: { color: AMBER, level: 0.8, strobe: 1 } }, { smoke: 0.35, at: 'shear', color: '#cfe6ff', sec: 2 }], onEnd: DARK },
        { id: 'pipes', name: 'PRIME THE INJECTORS', lamp: 'ch2', image: 'art/chapters/pipes.svg', intro: ['ONLY A BEAD FITS THE PIPES', 'LAUNCH FIRES WHAT COMES OUT'], time: 55, shotScore: 4000, award: 50000,
          goals: [{ shot: ['capL', 'capR'], count: 2, say: 'TWO BEADS UP THE PIPES' }, { shot: ['fireL', 'fireR'], count: 2, say: 'FIRE BOTH INJECTORS' }],
          onStart: [{ gi: 0.75, color: ICE }, { room: { color: '#9fd0ff', level: 0.8, haze: 0.4 } }], onEnd: DARK },
        { id: 'panel', name: 'BREAKER PANEL', lamp: 'ch3', image: 'art/chapters/panel.svg', intro: ['THE LIGHTS ARE OUT', 'ONLY A WHOLE BALL TRIPS A BREAKER'], time: 55, shotScore: 5000, award: 50000,
          goals: [{ shot: 'breakers', count: 3, say: 'TRIP THREE BREAKERS' }],
          onStart: [{ gi: 0.4, color: '#8fa8ff' }, { room: { color: '#5f78c8', level: 0.35 } }], onComplete: [{ flash: 'all', dur: 0.8 }, { show: 'sweepUp' }], onEnd: DARK },
        { id: 'flux', name: 'FLUX STORM', lamp: 'ch4', image: 'art/chapters/flux.svg', intro: ['THE COIL SNATCHES STEEL', 'BEADS SLIP THE FIELD'], time: 55, shotScore: 5000, award: 50000,
          goals: [{ shot: ['coil', 'cut'], count: 4, say: 'FEED THE COIL AND THE SHEAR' }],
          onStart: [{ magnet: 'coil', on: true }, { gi: 0.6, color: TEAL }, { room: { color: TEAL, level: 0.9, sweep: 0.25, haze: 0.4 } }, { quake: 0.4, sec: 1.2 }],
          every: { sec: 7, do: [[{ flash: 'all', dur: 0.3 }, { shake: 0.4 }], [{ show: 'radial' }]] }, onEnd: [{ magnet: 'coil', on: false }, ...DARK] },
        { id: 'muster', name: 'ALL HANDS', lamp: 'ch5', image: 'art/chapters/muster.svg', intro: ['SPLIT IT IN THREE', 'THEN BRING THEM ALL HOME'], time: 75, shotScore: 6000, award: 90000, ordered: true,
          goals: [{ shot: 'three', count: 1, say: 'THREE BEADS AT ONCE' }, { shot: 'whole', count: 1, say: 'ALL BACK IN ONE BALL' }],
          onStart: [{ gi: 0.7, color: '#ffffff' }, { room: { color: '#dfe9ff', level: 1.1 } }], onEnd: DARK },
      ],
      finale: { id: 'burn', name: 'FULL BURN', lamp: 'finale', image: 'art/chapters/burn.svg', intro: ['THE LOOP IS SEALED', 'EVERY LIT SHOT IS A JACKPOT'], time: 60, multiball: 3,
        jackpot: { shots: ['cut', 'ramp', 'loop', 'breakers', 'capL', 'capR'], value: 8000, step: 500 },
        onStart: [{ ballSave: 9 }, { quake: 0.7, sec: 2 }, { gi: 0.8, color: TEAL }, { room: { color: TEAL, level: 1, haze: 0.55, lasers: { n: 14, form: 'fan' } } }],
        every: { sec: 6, do: [[{ show: 'sweepUp' }], [{ flash: 'all', dur: 0.3 }]] }, onEnd: DARK },
    },
  },
  files: {
    'plugins/coolant.js': `// The coolant loop. It counts the beads of quicksilver on the table and shows them on the gauge over the coil, pays a reunion
// when they have all flowed back into one ball (the more beads there were, the more), pays a bead that an injector fires
// straight back into the Shear, and lights the way through the subway.
const REUNION = [0, 0, 3000, 8000, 15000, 25000, 40000, 60000, 100000]; // all back in one ball, by how many beads there were at most
const EIGHT = 50000; // eight beads at once
const INJECT = 2500; // a bead from an injector that is cut again: times the beads there are then
const NAMES = ['NO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'];
const ICE = '${ICE}';
const TEAL = '${TEAL}';
const AMBER = '${AMBER}';
export default {
  id: 'coolant',
  name: 'Coolant Loop',
  kind: 'feature',
  description: 'Counts the beads of quicksilver, pays when they flow back into one ball, and runs the injectors.',
  setup(api) {
    const shear = { x: ${EDGE.x}, y: ${EDGE.y} };
    const fired = new Map(); // ball: until when a cut of it is an injection
    const own = () => api.own(() => ({ hints: 0, reunions: 0 }));
    let most = 0; // beads at once since the ball was last whole
    let shown = -1;
    let eight = false;
    let nag = -9;
    const beads = () => api.ball.all().filter((b) => b.alive && b.vol < 1).length;
    const gauge = (n) => { for (let i = 1; i <= 8; i++) api.lamps.set('bead' + i, i <= n); };
    const fresh = () => { most = 0; eight = false; fired.clear(); };
    api.fx.smoke({ amount: 0 }); // so that the first puff does not halt the game

    api.audio.define('reunion', (a, p) => { for (let i = 0; i < Math.min(8, (p.n || 2) + 1); i++) a.tone({ type: 'triangle', f: a.note(i * 2, 1), dur: 0.5, gain: 0.07, t: i * 0.05 }); });
    api.audio.define('octet', (a) => { for (let i = 0; i < 8; i++) a.tone({ type: 'sine', f: a.note(7 - i, 2), f2: a.note(7 - i, 1), dur: 0.3, gain: 0.08, t: i * 0.06 }); });
    api.audio.define('primed', (a) => { a.tone({ type: 'square', f: a.note(4, 0), dur: 0.09, gain: 0.05 }); a.tone({ type: 'square', f: a.note(7, 0), dur: 0.14, gain: 0.05, t: 0.1 }); });

    api.on('splitter', (e) => {
      const n = Math.min(8, e.parts ?? beads());
      const at = { x: e.x ?? shear.x, y: e.y ?? shear.y };
      if (e.phase === 'cut') {
        most = Math.max(most, n);
        api.lamps.flash('shotShear', 0.3, 10);
        api.fx.burst(shear.x, shear.y, { color: ICE, count: 8 + 2 * n, speed: 70 });
        if (e.ball && fired.get(e.ball) > api.game.t) {
          fired.delete(e.ball);
          const pay = INJECT * Math.max(2, n);
          api.score.add(pay, 'injection', at);
          api.hud.message('INJECTION  ' + pay.toLocaleString(), 1500, 3);
        } else if (n >= 2) api.hud.message(NAMES[+n] + ' BEADS', 900, 2);
        if (n >= 3) api.emit('beads', { phase: 'three', of: n, x: at.x, y: at.y });
        if (n >= 8 && !eight) {
          eight = true;
          api.score.add(EIGHT, 'eight', at);
          api.emit('beads', { phase: 'eight', of: n, x: at.x, y: at.y });
          api.hud.message('A FULL SET OF EIGHT  ' + EIGHT.toLocaleString(), 2200, 4);
          api.audio.play('octet');
          api.lamps.show('sparkle', { dur: 1.6, group: 'beads' });
          api.fx.ring(shear.x, shear.y, { color: '#ffffff', radius: 16, dur: 0.9 });
          if (!api.game.story) api.room({ color: ICE, level: 1.4, sweep: 0.3 }, 2.5);
        }
      }
      if (e.phase === 'whole') {
        const was = most;
        fresh();
        if (was < 2) return;
        const pay = REUNION[+was];
        api.score.add(pay, 'reunion', at);
        api.emit('beads', { phase: 'reunion', of: was, x: at.x, y: at.y });
        api.hud.message(NAMES[+was] + ' BEADS, ONE BALL  ' + pay.toLocaleString(), 1900, 3);
        api.audio.play('reunion', { n: was });
        api.fx.ring(at.x, at.y, { color: TEAL, radius: 5 + 2 * was, dur: 0.8 });
        api.fx.burst(at.x, at.y, { color: '#ffffff', count: 6 * was, speed: 60 });
        api.lamps.show('radial', { x: at.x, y: at.y, dur: 1 });
        api.lamps.flash('shotWhole', 1.2, 8);
        own().reunions += 1;
      }
      if (e.phase === 'refill') {
        fresh();
        api.hud.message('TOPPED UP', 900, 1);
      }
      if (e.phase === 'spill' && n === 1) api.hud.message('ONE BEAD LEFT: KEEP IT', 1200, 2);
    });

    // the gauge shows what is on the table, whatever became of it
    api.onFrame(() => {
      const n = Math.min(8, beads());
      if (n === shown) return;
      shown = n;
      gauge(n);
    });
    api.on('ball:ready', (e) => { if (!e.relaunch) fresh(); });
    api.on('game:start', fresh);

    // the pipes and the subway
    api.on('hole', (e) => {
      if (e.id === 'sumpL' || e.id === 'sumpR') { api.lamps.flash(e.id === 'sumpL' ? 'injL' : 'injR', 0.8, 10); return; }
      if (e.id !== 'capL' && e.id !== 'capR') return;
      const port = e.id === 'capL';
      api.lamps.show('chase', { group: port ? 'subL' : 'subR', dur: 0.9, hz: 14 });
      api.lamps.flash(port ? 'shotCapL' : 'shotCapR', 0.6, 10);
    });

    // the injectors
    api.on('cannon', (e) => {
      const port = e.id === 'gunL';
      if (e.phase === 'load') {
        api.lamps.flash(port ? 'injL' : 'injR', 7, 3);
        api.audio.play('primed');
        const me = own();
        if (me.hints < 4) api.hud.message((port ? 'PORT' : 'STARBOARD') + ' INJECTOR LOADED  LAUNCH', 1400, 2);
        me.hints += 1;
      }
      if (e.phase === 'fire') {
        api.lamps.flash(port ? 'injL' : 'injR', 0.25, 12);
        api.lights.flash(port ? 'flL' : 'flR', 0.3);
        if (e.ball) {
          fired.set(e.ball, api.game.t + 2.5);
          api.fx.burst(e.ball.x, e.ball.y, { color: AMBER, count: 8, speed: 60 });
        }
      }
    });

    // a breaker that a bead knocks at stays where it is
    api.on('impact', (e) => {
      if (!e.id || !e.ball || !e.id.startsWith('brk') || !(e.ball.vol < 1) || e.speed < 60 || api.game.t < nag + 6) return;
      if (api.physics.drops.some((d) => d.def.id === e.id && d.hitT === api.physics.time)) return;
      nag = api.game.t;
      api.hud.message('A BREAKER WANTS A WHOLE BALL', 1400, 1);
    });
    api.on('magnet', (e) => {
      if (e.id !== 'coil') return;
      if (e.phase === 'grab') api.fx.ring(e.x, e.y, { color: TEAL, radius: 7, dur: 0.5 });
      if (e.phase === 'release') api.fx.burst(e.x, e.y, { color: TEAL, count: 14, speed: 90 });
    });
    return () => { gauge(0); };
  },
};
`,
  },
};
