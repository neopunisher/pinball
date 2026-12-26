// TOO CLOSE TO CALL: the night of the American midterm elections of 3 November 2026, in a television studio. A forecast needle
// hangs over the middle of the table and swings to the blue or to the red side; ballots lie about on the floor and are counted
// into a glass box; and a tipping plate shows one state after the other, all fifty. Every time needle or plate makes up its mind the desk calls a
// race that was really held, for whoever really won it.
//
// Who won what is a matter of record, for both parties alike: names, states and results, and nothing else. No face, no slogan, no
// campaign's emblem and no word that anybody is said to have said. The lists below are the results as they were reported by December 2026.
import { NAMES, STATES as SHAPES, TILES } from '../art/states.mjs';
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';

export const BLUE = '#2f7bff';
export const RED = '#ff3b45';
const CREAM = '#fff6e4';
const GOLD = '#ffd34a';
const HUB = [26, 62]; // the needle's pin
const DESK = { x: 41.2, y: 61.8 };

// ---- the map -----------------------------------------------------------------------------------------------------------
// Outlines of the five states with a chapter, drawn by hand from longitude and latitude
const DEGREES = {
  TX: [31.3, [-103.04, 36.5], [-100, 36.5], [-100, 34.56], [-99.2, 34.3], [-98.1, 34.13], [-97.2, 33.85], [-96.5, 33.8], [-95.5, 33.9], [-94.5, 33.65], [-94.04, 33.55], [-94.04, 31.99], [-93.85, 31.6], [-93.55, 31.1], [-93.7, 30.3], [-93.85, 29.7], [-94.7, 29.4], [-95.2, 29], [-96.4, 28.4], [-97.2, 27.6], [-97.4, 26.9], [-97.15, 25.95], [-98.2, 26.05], [-99.1, 26.4], [-99.5, 27.5], [-100.3, 28.3], [-100.7, 29.1], [-101.4, 29.77], [-102.3, 29.88], [-102.7, 29.7], [-103.2, 28.98], [-104, 29.3], [-104.5, 29.65], [-104.9, 30.6], [-106, 31.4], [-106.6, 31.9], [-103.06, 32]],
  FL: [28, [-87.6, 31], [-85, 31], [-84.86, 30.7], [-82.2, 30.55], [-82.05, 30.36], [-82, 30.75], [-81.45, 30.7], [-81.3, 29.9], [-80.9, 29], [-80.55, 28.4], [-80.3, 27.4], [-80.03, 26.8], [-80.1, 25.8], [-80.4, 25.2], [-81.1, 25.15], [-81.8, 26.1], [-82.1, 26.8], [-82.7, 27.5], [-82.8, 28.1], [-82.65, 28.9], [-83.1, 29.15], [-83.6, 29.75], [-84.1, 30.1], [-85, 29.6], [-85.4, 29.75], [-86.2, 30.35], [-87.5, 30.3]],
  AK: [64, [-141, 69.65], [-141, 60.3], [-139.5, 59.9], [-137.5, 58.9], [-135.5, 59.7], [-133.5, 58.4], [-131.8, 56.6], [-130, 55.9], [-130.3, 54.8], [-132.5, 55], [-134.5, 56.6], [-136.4, 58.1], [-139.5, 59.5], [-143.9, 60], [-146.5, 60.8], [-148.5, 60], [-151.7, 59.2], [-151.4, 60.8], [-153.5, 59.8], [-154.2, 58.6], [-156.5, 57.3], [-159, 55.9], [-162.5, 55], [-164.9, 54.6], [-161.5, 55.9], [-158.5, 57.5], [-157.5, 58.7], [-159.5, 58.6], [-162, 58.7], [-162.2, 60.1], [-165.2, 60.8], [-166, 61.7], [-164.6, 63.1], [-161, 63.6], [-161.2, 64.5], [-166.3, 64.5], [-168, 65.6], [-164.5, 66.5], [-162, 66.2], [-163.8, 67.2], [-166.4, 68.3], [-163.2, 69.4], [-160, 70.5], [-156.6, 71.35], [-152, 70.8], [-148, 70.4], [-143.5, 70.1]],
  LA: [31, [-94.04, 33.02], [-91.17, 33], [-91.1, 32.2], [-91.6, 31.4], [-91.6, 31], [-89.73, 31], [-89.85, 30.67], [-89.55, 30.18], [-89.4, 29.9], [-89.4, 29.4], [-89.05, 29.1], [-89.4, 28.95], [-90.1, 29.1], [-90.9, 29.05], [-91.3, 29.35], [-91.8, 29.5], [-92.3, 29.55], [-93.2, 29.78], [-93.85, 29.7], [-93.7, 30.3], [-93.55, 31.1], [-94.04, 31.99]],
  MS: [32.7, [-90.3, 35], [-88.2, 35], [-88.1, 34.9], [-88.47, 31.9], [-88.4, 30.37], [-89.55, 30.18], [-89.85, 30.67], [-89.73, 31], [-91.6, 31], [-91.6, 31.4], [-91.1, 32.2], [-91.17, 33], [-91.15, 33.7], [-90.9, 34.1], [-90.6, 34.6]],
};
/** Every outline in a square from -1 to 1, y to the north. */
export const STATES = Object.fromEntries(Object.entries(DEGREES).map(([id, [lat, ...pts]]) => {
  const flat = pts.map(([x, y]) => [x * Math.cos((lat * Math.PI) / 180), y]);
  const [xs, ys] = [flat.map((p) => p[0]), flat.map((p) => p[1])];
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const half = Math.max(Math.max(...xs) - mid[0], Math.max(...ys) - mid[1]);
  return [id, flat.map(([x, y]) => [r1((x - mid[0]) / half), r1((y - mid[1]) / half)])];
}));

// ---- who won: [where, who], in the order in which the desk calls them. The five races with a chapter of their own are not in it --------------
const SENATE = 'SENATE';
const GOV = 'GOVERNOR';
/** The race that the plate calls for a state: for the Senate, or for governor, or another one where neither was elected. */
const OTHERS = {
  LA: ['right', ['LOUISIANA SENATE', 'JULIA LETLOW']], MS: ['left', ['MISSISSIPPI SENATE', 'SCOTT COLOM']], ND: ['right', ['NORTH DAKOTA HOUSE', 'JULIE FEDORCHAK']], UT: ['left', ['UTAH HOUSE 1', 'BEN MCADAMS']],
  WA: ['left', ['WASHINGTON HOUSE 3', 'MARIE GLUESENKAMP PEREZ']], IN: ['left', ['INDIANA SECRETARY OF STATE', 'BEAU BAYH']], MO: ['right', ['MISSOURI AUDITOR', 'SCOTT FITZPATRICK']],
};
const raceOf = (id) => {
  const of = (office) => [['left', LEFT], ['right', RIGHT]].map(([side, list]) => [side, list.find(([race]) => race === `${NAMES[id]} ${office}`)]).find(([, race]) => race);
  return of(SENATE) || of(GOV) || OTHERS[id];
};
export const LEFT = [
  ['OHIO ' + SENATE, 'SHERROD BROWN'], ['NORTH CAROLINA ' + SENATE, 'ROY COOPER'], ['GEORGIA ' + SENATE, 'JON OSSOFF'], ['MAINE ' + SENATE, 'TROY JACKSON'], ['OHIO ' + GOV, 'AMY ACTON'],
  ['MICHIGAN ' + SENATE, 'ABDUL EL-SAYED'], ['IOWA ' + SENATE, 'JOSH TUREK'], ['ARIZONA ' + GOV, 'KATIE HOBBS'], ['KANSAS ' + SENATE, 'ADAM HAMILTON'], ['WISCONSIN ' + GOV, 'DAVID CROWLEY'],
  ['MINNESOTA ' + SENATE, 'PEGGY FLANAGAN'], ['SOUTH CAROLINA ' + SENATE, 'ANNIE ANDREWS'], ['PENNSYLVANIA ' + GOV, 'JOSH SHAPIRO'], ['NEW HAMPSHIRE ' + SENATE, 'CHRIS PAPPAS'], ['GEORGIA ' + GOV, 'KEISHA LANCE BOTTOMS'],
  ['TEXAS ' + GOV, 'GINA HINOJOSA'], ['ILLINOIS ' + SENATE, 'JULIANA STRATTON'], ['MICHIGAN ' + GOV, 'JOCELYN BENSON'], ['VIRGINIA ' + SENATE, 'MARK WARNER'], ['NEVADA ' + GOV, 'AARON FORD'],
  ['IOWA ' + GOV, 'ROB SAND'], ['NEW JERSEY ' + SENATE, 'CORY BOOKER'], ['CALIFORNIA ' + GOV, 'XAVIER BECERRA'], ['KANSAS ' + GOV, 'CINDY HOLSCHER'], ['COLORADO ' + SENATE, 'JOHN HICKENLOOPER'],
  ['NEW YORK ' + GOV, 'KATHY HOCHUL'], ['NEW MEXICO ' + SENATE, 'BEN RAY LUJÁN'], ['MINNESOTA ' + GOV, 'AMY KLOBUCHAR'], ['OREGON ' + SENATE, 'JEFF MERKLEY'], ['MARYLAND ' + GOV, 'WES MOORE'],
  ['MASSACHUSETTS ' + SENATE, 'ED MARKEY'], ['ALASKA ' + GOV, 'JONATHAN KREISS-TOMKINS'], ['DELAWARE ' + SENATE, 'CHRIS COONS'], ['NEW MEXICO ' + GOV, 'DEB HAALAND'], ['RHODE ISLAND ' + SENATE, 'JACK REED'],
  ['COLORADO ' + GOV, 'PHIL WEISER'], ['ILLINOIS ' + GOV, 'JB PRITZKER'], ['MAINE ' + GOV, 'HANNAH PINGREE'], ['CONNECTICUT ' + GOV, 'NED LAMONT'], ['MASSACHUSETTS ' + GOV, 'MAURA HEALEY'],
  ['OREGON ' + GOV, 'TINA KOTEK'], ['HAWAII ' + GOV, 'JOSH GREEN'], ['RHODE ISLAND ' + GOV, 'HELENA FOULKES'],
];
export const RIGHT = [
  ['NEW HAMPSHIRE ' + GOV, 'KELLY AYOTTE'], ['FLORIDA ' + SENATE, 'ASHLEY MOODY'], ['MONTANA ' + SENATE, 'KURT ALME'], ['SOUTH CAROLINA ' + GOV, 'ALAN WILSON'], ['NEBRASKA ' + SENATE, 'PETE RICKETTS'],
  ['TENNESSEE ' + GOV, 'MARSHA BLACKBURN'], ['KENTUCKY ' + SENATE, 'ANDY BARR'], ['ARKANSAS ' + GOV, 'SARAH HUCKABEE SANDERS'], ['ALABAMA ' + SENATE, 'BARRY MOORE'], ['VERMONT ' + GOV, 'PHIL SCOTT'],
  ['WEST VIRGINIA ' + SENATE, 'SHELLEY MOORE CAPITO'], ['OKLAHOMA ' + GOV, 'MIKE MAZZEI'], ['ARKANSAS ' + SENATE, 'TOM COTTON'], ['ALABAMA ' + GOV, 'TOMMY TUBERVILLE'], ['OKLAHOMA ' + SENATE, 'KEVIN HERN'],
  ['IDAHO ' + GOV, 'BRAD LITTLE'], ['TENNESSEE ' + SENATE, 'BILL HAGERTY'], ['NEBRASKA ' + GOV, 'JIM PILLEN'], ['SOUTH DAKOTA ' + SENATE, 'MIKE ROUNDS'], ['WYOMING ' + GOV, 'ERIC BARLOW'],
  ['IDAHO ' + SENATE, 'JIM RISCH'], ['SOUTH DAKOTA ' + GOV, 'LARRY RHODEN'], ['WYOMING ' + SENATE, 'HARRIET HAGEMAN'],
];

// ---- what stands about ---------------------------------------------------------------------------------------------------
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const marble = { color: '#f3eee2', roughness: 0.55 };
const shade = { color: '#cfc7b6', roughness: 0.6 };
const steel = { color: '#c9ced6', metalness: 0.95, roughness: 0.25 };

/** A domed capitol on a lit stage behind the top lanes. */
const capitol = () => neat({
  id: 'capitol', x: 26, y: 103.6, z: 0,
  base: [
    { shape: 'rod', points: [[-9.4, 0, 0], [-9.4, 0, 4]], size: [0.24], mirror: true, ...steel },
    { shape: 'box', size: [21, 2.6, 0.5], at: [0, 0, 4.1], round: 0.12, color: '#101a33', roughness: 0.4 },
    { shape: 'box', size: [21.1, 0.1, 0.22], at: [0, -1.3, 4.1], color: '#ffffff', emissive: '#9cc4ff', glow: 1.3 },
    ...[1.25, 0.95].map((d, i) => ({ shape: 'box', size: [18.6 - i * 0.8, 2 * d, 0.22], at: [0, 0, 4.46 + i * 0.22], round: 0.04, ...shade })),
    // the two wings and the middle, each with its columns
    { shape: 'box', size: [17, 1.5, 2], at: [0, 0.1, 5.8], round: 0.05, ...marble },
    { shape: 'box', size: [17.5, 1.75, 0.24], at: [0, 0.05, 6.9], round: 0.06, ...marble },
    { shape: 'box', size: [5.4, 1.9, 2.3], at: [0, 0, 5.95], round: 0.05, ...marble },
    { shape: 'plate', size: [0.34], points: [[-3.1, 0], [3.1, 0], [0, 1.05]], at: [0, -0.95, 7.1], rot: [Math.PI / 2, 0, 0], ...marble },
    ...[-8, -7.1, -6.2, -5.3, -4.4, -3.5, -2.2, -1.3, -0.45, 0.45, 1.3, 2.2, 3.5, 4.4, 5.3, 6.2, 7.1, 8].map((x) => ({ shape: 'cyl', size: [0.15, 0.13, 2], at: [x, Math.abs(x) < 3 ? -1.05 : -0.8, 5.75], ...marble })),
    ...[-7.55, -5.75, -3.95, 3.95, 5.75, 7.55].map((x) => ({ shape: 'box', size: [0.4, 0.08, 1], at: [x, -0.67, 5.7], color: '#ffe0a0', emissive: '#ffc86a', glow: 0.9 })),
    // drum, dome and lantern
    { shape: 'cyl', size: [2.05, 2, 1.3], at: [0, 0.2, 7.7], ...marble },
    { shape: 'cyl', size: [0.1, 0.1, 1.2], at: [2.12, 0.2, 7.7], around: 16, ...shade },
    { shape: 'turned', outline: [[0, 0], [2.3, 0, 0.06], [2.2, 0.26, 0.05], [1.95, 0.4], [1.8, 1.1, 0.5], [1.3, 1.75, 0.5], [0.5, 2.1, 0.2], [0, 2.1]], at: [0, 0.2, 8.35], ...marble },
    { shape: 'cyl', size: [0.34, 0.3, 0.6], at: [0, 0.2, 10.6], color: '#ffe0a0', emissive: '#ffc86a', glow: 1.1 },
    { shape: 'cone', size: [0.3, 0.7], at: [0, 0.2, 11.2], ...shade },
  ],
});

/** Three yard signs on wire legs, one over the other. The highest stands furthest back. */
const yard = (id, x, y, color, names) => neat({
  id, x, y, z: -0.5,
  base: names.flatMap(([who, where], i) => [
    { shape: 'rod', points: [[-1.7, 0.5 * i, 0], [-1.7, 0.5 * i, 2.6 + 2.05 * i]], size: [0.09], mirror: true, ...steel },
    { shape: 'box', size: [6, 0.14, 1.9], at: [0, 0.5 * i, 2.5 + 2.05 * i], rot: [-0.35, 0, 0], round: 0.05, color, roughness: 0.5, emissive: color, glow: 0.22,
      relief: [{ text: who, size: 0.86, at: [0, 0.26], ink: '#ffffff' }, { text: where, size: 0.46, at: [0, -0.52], ink: '#ffe9a8' }] },
  ]),
});

/** The lit sign over the news desk. */
const onAir = (x, y) => neat({
  id: 'onair', x, y, z: 0,
  base: [
    { shape: 'rod', points: [[-2.3, 0, 0], [-2.3, 0, 4.4]], size: [0.14], mirror: true, ...steel },
    { shape: 'box', size: [5.9, 0.5, 1.9], at: [0, 0, 4.7], rot: [-0.45, 0, 0], round: 0.12, color: '#0c1226', roughness: 0.4 },
    { shape: 'box', size: [5.5, 0.1, 1.5], at: [0, -0.27, 4.78], rot: [-0.45, 0, 0], round: 0.04, color: '#c8152a', roughness: 0.4, emissive: '#ff2a3c', glow: 0.75, relief: [{ text: 'ELECTION DESK', size: 0.74, at: [0, 0], ink: '#ffffff' }] },
  ],
});

/** A studio camera, looking at the needle from the corner under the ramp. */
const camera = (x, y) => neat({
  id: 'camera', x, y, z: 0,
  base: [
    { shape: 'rod', points: [[0, 0, 1.8], [0.9, 0, 0]], size: [0.12], around: 3, ...steel },
    { shape: 'cyl', size: [0.2, 0.2, 0.8], at: [0, 0, 1.9], ...steel },
    { shape: 'box', size: [1.7, 0.95, 1], at: [0, 0, 2.7], rot: [0, 0, -0.75], round: 0.12, color: '#1b2233', roughness: 0.45 },
    { shape: 'cyl', size: [0.42, 0.34, 0.8], at: [0.86, -0.8, 2.7], rot: [0, Math.PI / 2, -0.75], color: '#0a0d16', roughness: 0.3 },
    { shape: 'sphere', size: [0.14], at: [-0.35, 0.3, 3.3], color: '#ff2a3c', emissive: '#ff2a3c', glow: 1.6 },
  ],
});

const table = (() => {
  const t = base({ lane: '#ffe9b0', flash: '#ffffff', flash2: '#ffe9b0' });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // on the left: the drop targets on the side wall, the way up to the bridge above them, and the ballot box
  wall('rampBack', [[0, 81], [7.8, 72.6], [6.3, 63]]); // leads balls that come down the side around the ramp's low end
  [[46, 49.4], [50.2, 53.6], [54.4, 57.8]].forEach(([a, b], i) => t.drops.push({ id: 'poll' + (i + 1), bank: 'P', a: [1, a], b: [1, b], points: 400 }));
  t.ramps.push({
    id: 'bridge',
    entry: { x: 3.4, y: 66, r: 2.6, minSpeed: 8 },
    width: 4.2,
    path: [[3.4, 64, 0.6], [4.5, 70, 1.8], [8, 80, 4.5], [16, 87, 6.8], [26, 89.5, 7.6], [36, 88, 7.2], [44, 83, 6.6], [48, 75, 6], [48.8, 62, 5.2], [48.8, 48, 4.2], [48.3, 42, 3.7], [46.8, 38.5, 3.4], [46.8, 36.5, 3.2]], // it ends high enough for a ball to roll by underneath
    styles: [[0, 'ramp'], [3, 'wire']],
    exit: { maxSpeed: 85, spread: 4 },
  });

  // on the right: the hatch of the news desk under its roof, the turnstile lane and the exit polls
  wall('hatchL', [[37.6, 50.5], [38.9, 58.5], [38.9, 66.2]]); // narrows, so that whatever goes in ends up at the desk
  wall('hatchR', [[45.2, 55], [43.6, 60], [43.6, 67.1]]);
  wall('jamb', [[45.2, 55], [45.2, 67.5]]);
  wall('roof', [[38.9, 66.25], [45.2, 67.5]]); // whatever lands on it rolls off to the left
  post('g1', [37.6, 50.5]);
  post('g2', [45.2, 55]);
  t.kickers.push({ id: 'desk', ...DESK, r: 2.5, hold: 0.9, eject: { angleDeg: 264, speed: 130, spread: 0.02 } });
  t.spinners.push({ id: 'turnstile', x: 48.6, y: 62, w: 5.4, h: 2.2, lamp: 'spin' });
  t.standups.push({ id: 'exit1', a: [51.2, 40], b: [51.2, 44.2], mat: 'plastic', points: 500 }, { id: 'exit2', a: [51.2, 45.8], b: [51.2, 50], mat: 'plastic', points: 500 });
  t.bumpers.push(...[[17.5, 84], [31, 83.5], [24, 77.5]].map(([x, y], i) => ({ id: 'b' + (i + 1), x, y, r: 2.8, points: 100 })));
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, on: false }, { id: 'kickR', x: 50.5, y: 24, angleDeg: 92, on: false }];

  // ---- the three new parts: the forecast, the ballots, and Texas
  t.needles = [{ id: 'forecast', x: HUB[0], y: HUB[1], len: 8, arm: 5.5, colors: [BLUE, RED, GOLD], third: 0.01, points: 300 }];
  t.ballots = [{ id: 'votes', x: 23, y: 57.6, w: 29, h: 8, count: 26, pack: 10, box: [13.5, 65], r: 2.1, again: 5, colors: ['#17366f', CREAM], points: 120 }];
  t.seesaws = [{ id: 'plate', x: 26, y: 46.5, r: 8, leanDeg: 5, side: 'right', colors: [BLUE, RED, GOLD], third: 0.01, faces: Object.keys(NAMES).map((id) => ({ text: NAMES[id], picture: SHAPES[id] })), points: 750 }];

  for (const [id, x, y] of [['mult2', 21.2, 19.4], ['mult3', 26, 18.1], ['mult5', 30.8, 19.4], ['extra', 26, 22.1], ['save', 26, 13.7]]) Object.assign(lamp(id), { x, y });
  const shot = (id, x, y, rotDeg, color, more) => ({ id, x, y, size: 1.35, shape: 'arrow', color, rotDeg, group: 'shots', ...more });
  const dot = (id, x, y, color, size = 0.8, group = 'pairs') => ({ id, x: r1(x), y: r1(y), size, shape: 'circle', color, group });
  /** On the arc round the needle, over the ends of its scale. */
  const arc = (deg, far = 10.7) => [HUB[0] + far * Math.cos((deg * Math.PI) / 180), HUB[1] + far * Math.sin((deg * Math.PI) / 180)];
  t.lamps.push(
    ...[47.7, 51.9, 56.1].map((y, i) => dot('dropP' + (i + 1), 3.6, y, '#ffb04a', 1, 'drops')),
    shot('shotPolls', 7, 51.9, 180, '#ffb04a', { size: 1.3 }),
    shot('shotBridge', 6.4, 60.2, 94, '#7dff9a'),
    shot('shotBox', 14.2, 60, 98, CREAM, { size: 1.25 }),
    shot('shotRight', 20.4, 56.2, 98, RED, { size: 1.2 }), // the left paddle sends it to the right
    shot('shotLeft', 31.6, 56.2, 82, BLUE, { size: 1.2 }),
    shot('shotDesk', 41.4, 53.2, 88, GOLD),
    shot('shotTurnstile', 48.6, 53.6, 90, '#c9a0ff'),
    dot('spin', 48.6, 57.6, '#ffe14a', 1, 'shots'),
    shot('shotExit', 48.4, 41.6, 0, '#6af0ff', { size: 1.2 }),
    { id: 'shotTexas', x: 26, y: 56.6, size: 1.35, shape: 'star', color: '#ffffff', group: 'shots' },
    { id: 'jackpot', x: 34.6, y: 73.6, size: 1.3, shape: 'star', color: '#ffe14a', group: 'shots' },
    // the tally: five calls to a side, filling up from the middle outwards
    ...[0, 1, 2, 3, 4].flatMap((i) => [dot('callL' + (i + 1), ...arc(97 + i * 8.6), BLUE, 0.78, 'calls'), dot('callR' + (i + 1), ...arc(83 - i * 8.6), RED, 0.78, 'calls')]),
    ...storyRing(26, 30.2, 4.9, [BLUE, RED, BLUE, RED, BLUE]),
  );
  t.flashers.push({ id: 'flBox', x: 10.2, y: 69.4, z: 2.2, color: '#cfe0ff', group: 'blue' }, { id: 'flDesk', x: 36.6, y: 68.4, z: 2.4, color: '#ffd0d0', group: 'red' });
  t.toys.push(capitol(), onAir(42, 69.4), camera(3, 77.6),
    yard('signsL', 4.4, 103.2, '#1c55cf', [['TALARICO', 'TEXAS SENATE'], ['PELTOLA', 'ALASKA SENATE'], ['COLOM', 'MISSISSIPPI SENATE']]),
    yard('signsR', 51.6, 103.2, '#cf2233', [['DONALDS', 'FLORIDA GOVERNOR'], ['LETLOW', 'LOUISIANA SENATE'], ['AYOTTE', 'NEW HAMPSHIRE GOVERNOR']]));
  return t;
})();

// ---- the sound of a newsroom that has been on the air since six: brass over a ticker, in C major ------------------------------------
const MUSIC = {
  bpm: 126, beats: 4, echo: 0.4,
  band: { lead: ['horn', 1.05], second: ['strings', 0.55], arp: ['xylophone', 0.34], pad: ['strings', 0.42], bass: 'contrabass', drums: 'drums' },
  parts: {
    greenroom: { // waiting for the first polls to close
      chords: 'I | I | IV | V',
      bass: '1 . . 1 5 . . . | 1 . . 1 5 . . . | 1 . . 1 5 . . . | 1 . . 1 5 . 3 .',
      arp: '1 1 . 1 5 . 1 .', pad: 'x - - - - - - -', drums: { hat: 'x x x x x x x x', kick: 'x . . . x . . .' },
    },
    headline: {
      chords: 'I | V | vi | IV | I | V | IV | V',
      lead: `1 . 5 5 1' - - . | 7 . 5 5 2' - - . | 1' . 6 6 3' - 2' 1' | 6 - 4 . 6 1' - .
           | 1 . 5 5 1' - - . | 2' . 1' 7 5 - - . | 4 . 6 . 1' . 6 . | 5 - - 5 6 7 2' .`,
      second: `5 - - - 3 - - - | 5 - - - 2 - - - | 3 - - - 6 - - - | 4 - - - 1 - - - | 5 - - - 3 - - - | 5 - - - 7 - - - | 6 - - - 4 - - - | 2 - - - 5 - - -`,
      bass: '1 . 1 1 5 . 1 .', arp: '1 1 5 1 3 1 5 1',
      drums: { kick: 'x . . x x . . .', snare: '. . x . . . x .', hat: 'x x x x x x x x' },
    },
    counting: { // nobody knows anything yet
      chords: 'vi | vi | ii | ii | IV | IV | V | V',
      lead: `. . 6 . 1' - 7 6 | 3 - - - - - . . | . . 2 . 4 - 6 4 | 2 - - - - - . . | . . 4 . 6 - 1' 6 | 2' - 1' - 6 - . . | 5 . 5 6 7 . 5 . | 2' - - - 7 - - .`,
      bass: '1 . . 1 . . 5 .', arp: '1 5 8 5 3 5 8 5', pad: 'x - - - x - - -',
      band: { lead: ['vibes', 0.8] },
      drums: { kick: 'x . . . x . . .', rim: '. . x . . x . .', hat: 'x o x o x o x o' },
    },
    race: {
      chords: 'I | bVII | IV | I | vi | IV | V | V',
      lead: `1' 1' . 5 1' . 3' . | 2' b7 . 4 b7 . 2' . | 1' . 6 . 4 . 6 1' | 5 - - . 3 4 5 .
           | 6 6 . 3 6 . 1' . | 1' . 6 . 2' . 1' . | 7 7 . 5 7 . 2' . | 5' - 4' - 2' - 7 .`,
      bass: '1 1 . 1 5 . 1 1', arp: '1 3 5 8 5 3 5 3', pad: 'x . . x . . x .',
      drums: { kick: 'x . . x x . x .', snare: '. . x . . . x x', hat: 'x x x x x x x x' },
    },
    landslide: {
      chords: 'I | IV | V | I | vi | ii | IV V | I',
      lead: `1' 5 3 5 1' 3' 5' 3' | 4' 1' 6 1' 4' - 3' 1' | 2' 7 5 7 2' 4' 2' 7 | 1' - 5 - 3' - - .
           | 3' 1' 6 1' 3' 6 1' 3' | 4' 2' 6 2' 4' - 2' . | 1' 6 4 6 2' 7 5 7 | 1' . 1' 1' 1' - - .`,
      second: '1 - - - 5 - - - | 1 - - - 6 - - - | 2 - - - 5 - - - | 3 - - - 5 - - - | 6 - - - 3 - - - | 4 - - - 2 - - - | 4 - - - 5 - - - | 5 - - - 3 - - -',
      bass: '1 1 5 1 1 1 5 3', arp: '1 3 5 8 5 3 5 8', pad: 'x . x . x . x .',
      band: { lead: ['horn', 1.2] },
      drums: { kick: 'x . x . x . x .', snare: '. . X . . . X .', hat: 'x x x x x x x x', tom: '. . . . . . o x' },
    },
    signoff: {
      chords: 'IV | V | I | I',
      lead: `4 . 6 . 1' - 6 . | 5 . 7 . 2' - 7 . | 1' - 5 - 3 - 5 - | 1' - - - - - . .`,
      bass: '1 . . . 5 . . . | 1 . . . 5 . . . | 1 . . . 5 . . . | 1 - - - . . . .',
      pad: 'x - - - - - - -', drums: { hat: 'o . . . o . . .' },
    },
  },
  fill: { snare: '. . . . x x X X', tom: 'o . o . . . . .' },
  play: { wait: 'greenroom', play: 'headline counting headline', chapter: 'race', multi: 'landslide', over: 'signoff' },
};

const needle = (home, more) => ({ part: 'forecast', on: true, home, ...more });

export default {
  manifest: {
    format: 1, id: 'too-close-to-call', name: 'Too Close to Call', version: '1.0.0', order: 210, theme: 'news',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'Election night, November 2026. Knock the forecast needle to the blue side or the red, sweep the ballots into the box, tip all fifty states, and let the desk call the midterm races for the people who really won them.',
    plugins: ['plugins/decision-desk.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7, bumper: { kick: 180 }, sling: { kick: 210 } },
  table,
  skin: {
    emblem: 'star',
    palette: { bg1: '#12234d', bg2: '#070d20', line: '#8fb4ff', accent: BLUE, accent2: RED, text: CREAM, ui: GOLD },
    playfield: { art: 'art/playfield.svg', font: '"Arial Narrow", "Helvetica Neue", Arial, sans-serif', glow: 0 },
    finishes: { wall: 'brushed', cabinet: 'plastic', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#1b2f63', roughness: 0.4, metalness: 0.5 }, cabinet: { color: '#0f1c40', roughness: 0.45 }, rail: { color: '#d5dae3', roughness: 0.18, metalness: 1 },
      plastic: { color: '#f4efe2', roughness: 0.3 }, rubber: { color: '#f4efe2', roughness: 0.7 }, post: { color: '#e6e9f0', roughness: 0.28, metalness: 0.8 },
      sling: { color: '#f4efe2', roughness: 0.6 }, flipper: { color: '#f7f3e8', roughness: 0.3 }, flipperRubber: { color: '#c8152a' },
      bumperBody: { color: '#17366f', roughness: 0.35, metalness: 0.3 }, bumperCap: { color: '#eef3ff', roughness: 0.3, emissive: '#8fb4ff' }, bumperRing: { color: '#e6e9f0' },
      target: { color: '#f7f3e8', roughness: 0.35, emissive: '#5ab0ff' }, dropTarget: { color: '#ffb04a', roughness: 0.5 }, ramp: { color: '#cfe0ff', roughness: 0.08, metalness: 0.2, opacity: 0.42 },
    }),
    room: { kind: 'watchparty', level: 0.85 },
    lighting: {
      background: ['#04070f', '#12234d'], exposure: 1.36, env: 0.95,
      ambient: { color: '#e4ecff', intensity: 0.42 }, key: { color: '#fff8ec', intensity: 0.95, pos: [-20, 92, 36] },
      lights: [{ color: '#4a8cff', intensity: 85, pos: [8, 40, 40], distance: 60 }, { color: '#ff5560', intensity: 85, pos: [44, 40, 40], distance: 60 }],
      bloom: { strength: 0.4, radius: 0.5, threshold: 1.62 },
    },
    backbox: { title: 'TOO CLOSE TO CALL', art: 'art/backglass.svg', bg: '#070d20', fg: GOLD, font: '"Arial Narrow", "Helvetica Neue", Arial, sans-serif', frame: '#17366f', display: { type: 'dmd', color: '#ffc85a' } },
    sound: { style: 'synth', root: 48, scale: 'major', bright: 1, reverb: 0.24, bumperPitch: 1.05, music: MUSIC },
  },
  rules: {
    howTo: ['Paddles swing the needle: a race is called.', 'Sweep the ballots, then hit the box.', 'Tip the plate: next state. There are fifty.', 'Yellow wins 1 in 100, and all of the JACKPOT.'],
    game: { balls: 3, extraBalls: 1, replay: 700000, skill: { top1: 5000, top2: 15000, top3: 10000 } },
    shots: {
      desk: { on: 'kicker', id: 'desk', lamp: 'shotDesk', name: 'ELECTION DESK' },
      paddleL: { on: 'needle', phase: 'hit', paddle: 'left', lamp: 'shotRight', name: 'PUSH IT RED' },
      paddleR: { on: 'needle', phase: 'hit', paddle: 'right', lamp: 'shotLeft', name: 'PUSH IT BLUE' },
      callL: { on: 'needle', phase: 'call', side: 'left', lamp: 'shotLeft' },
      callR: { on: 'needle', phase: 'call', side: 'right', lamp: 'shotRight' },
      cast: { on: 'ballot', phase: 'cast', lamp: 'shotBox', name: 'BALLOT BOX' },
      pack: { on: 'ballot', phase: 'pack', lamp: 'shotBox' },
      plate: { on: 'seesaw', id: 'plate', phase: 'tip', lamp: 'shotTexas', name: 'TIP THE STATE' },
      plateBlue: { on: 'seesaw', id: 'plate', phase: 'tip', side: 'left', lamp: 'shotTexas' },
      polls: { on: 'drop', lamp: 'shotPolls', name: 'PRECINCTS' },
      bridge: { on: 'ramp', id: 'bridge', phase: 'exit', lamp: 'shotBridge', name: 'THE BRIDGE' },
      turnstile: { on: 'spinner', id: 'turnstile', lamp: 'shotTurnstile', name: 'TURNOUT' },
      exit: { on: 'standup', lamp: 'shotExit', name: 'EXIT POLLS' },
    },
    story: {
      name: 'Election Night',
      description: 'Any three of the lit shots make a race too close to call, and the election desk takes it up. Five races have a chapter of their own; between them every swing of the needle calls another one. When all five are in, the last call goes out with three balls.',
      start: 'desk',
      qualify: { shot: ['polls', 'exit', 'cast', 'plate', 'bridge', 'callL', 'callR'], count: 3, say: 'TOO CLOSE TO CALL  SHOOT THE DESK' },
      chapters: [
        { id: 'texas', name: 'TEXAS TIPS', lamp: 'ch1', image: 'art/chapters/texas.svg', intro: ['TEXAS SENATE', 'LAST BLUE WIN 1988'], time: 55, shotScore: 5000, award: 50000,
          goals: [{ shot: 'plateBlue', count: 3, say: 'TIP TEXAS BLUE  THREE TIMES' }], onComplete: [{ part: 'kickL', on: true }] },
        { id: 'florida', name: 'FLORIDA BY A POINT', lamp: 'ch2', image: 'art/chapters/florida.svg', intro: ['FLORIDA GOVERNOR', '50.0 TO 48.7'], time: 55, shotScore: 5000, award: 50000, onStart: [needle(-0.45, { free: true })],
          goals: [{ shot: 'callR', count: 1, say: 'PUSH THE NEEDLE ALL THE WAY RED' }], onEnd: [needle(0)], onComplete: [{ part: 'kickR', on: true }] },
        { id: 'alaska', name: 'STILL COUNTING', lamp: 'ch3', image: 'art/chapters/alaska.svg', intro: ['ALASKA SENATE', 'TWO WEEKS OF BALLOTS'], time: 60, shotScore: 5000, award: 55000, ordered: true, onStart: [{ part: 'votes', on: true, pour: 26 }],
          goals: [{ shot: 'pack', count: 1, say: 'SWEEP UP TEN BALLOTS' }, { shot: 'cast', count: 1, say: 'NOW HIT THE BALLOT BOX' }] },
        { id: 'louisiana', name: 'OVER THE BRIDGE', lamp: 'ch4', image: 'art/chapters/louisiana.svg', intro: ['LOUISIANA SENATE', '50.9 TO 49.1'], time: 60, shotScore: 5000, award: 55000,
          goals: [{ shot: ['bridge', 'turnstile'], count: 2, say: 'BRIDGE OR TURNSTILE  TWICE' }, { shot: 'polls', count: 1, say: 'AND ONE PRECINCT' }] },
        { id: 'mississippi', name: 'EVERY VOTE COUNTS', lamp: 'ch5', image: 'art/chapters/mississippi.svg', intro: ['MISSISSIPPI SENATE', 'LESS THAN ONE POINT'], time: 75, shotScore: 6000, award: 70000, onStart: [{ part: 'votes', on: true, pour: 26 }, needle(0.3, { free: true })],
          goals: [{ shot: 'cast', count: 1, say: 'CAST THE BALLOTS' }, { shot: 'plate', count: 1, say: 'TIP THE PLATE' }, { shot: 'paddleR', count: 1, say: 'NUDGE THE NEEDLE BLUE' }], onEnd: [needle(0)], onComplete: [{ extraBall: true }] },
      ],
      finale: { id: 'lastcall', name: 'THE LAST CALL', lamp: 'finale', image: 'art/chapters/lastcall.svg', intro: ['ALL PRECINCTS ARE IN', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['desk', 'cast', 'plate', 'bridge', 'callL', 'callR'], value: 9000, step: 500 },
        onStart: [{ part: 'votes', on: true, pour: 26 }, { flash: 'all', dur: 1 }], every: { sec: 8, do: [[{ part: 'votes', on: true, pour: 26 }]] } },
    },
  },
  files: {
    'README.md': `# Too Close to Call

A pinball table about the American midterm elections of 3 November 2026, set in a television studio on the night itself.
A forecast needle with two paddles stands in the middle, ballots lie about on the floor, and a plate that never lies level
shows one state after the other, all fifty. The room is a watch party, and its two screens show the results of your game.

## How to start its story

Make any three lit shots, then shoot the ELECTION DESK. Five close races have a chapter each: the Texas Senate race,
the Florida governor's, the Alaska, Louisiana and Mississippi Senate races. After all five, the desk starts
**The Last Call**: three balls, and jackpots on the lit shots.

Between chapters, every time the needle is knocked all the way to one side the desk calls another race of that night for
the person who won it. All 71 winners for the Senate and for governor are in it, 46 Democrats and 25 Republicans.
Tipping the plate calls a race of the state that is on it, and brings in the next state. Five states elected neither a
senator nor a governor that night; they have another race: Indiana (secretary of state), Missouri (auditor), North
Dakota, Utah and Washington (one seat each in the House).

One call in a hundred goes to neither side but to a third party, in yellow, and pays the jackpot. That one is made up:
it stands for no race and no person, and the state's real result still comes later.

## What it says about real people

Names, states, offices, parties and results, as they were reported by December 2026. There are no portraits, slogans,
campaign emblems or quotations in it, and nobody named here has endorsed it or had anything to do with it.
`,
    'plugins/decision-desk.js': `// The decision desk: every time the needle is decided it calls a race of the 2026 midterm elections, for whoever really won
// it, and keeps the tally on the two arcs over the needle. Five calls to a side light that side's kickback; the fifteenth in
// all is worth an extra ball. After a call the needle leans the other way for a while: the count goes on.
// Names, states and results only, both parties alike.
const BLUE = '${BLUE}';
const RED = '${RED}';
const CALL = 5000; // points for the first call of a ball,
const MORE = 1500; // and so many more for each that follows it
const EXTRA = 15; // calls for the extra ball
const STATE = 2500; // points for a race called on the plate
const POT = 500000; // the jackpot of the third party, at first,
const GROW = 10000; // and by how much every call makes it grow
const GOLD = '#ffd34a';
// the states in the order in which they are on the plate; where each has its tile; what was decided there: race, who, side, and its name
const CODES = '${Object.keys(NAMES).join(' ')}'.split(' ');
const TILES = ${JSON.stringify(TILES).replaceAll('"', '')};
const RACES = new Map([
${Object.keys(NAMES).map((id) => { const [side, [race, who]] = raceOf(id); return `  ['${id}', ['${race}', '${who}', '${side}', '${NAMES[id]}']],`; }).join('\n')}
]);
const LEAN = 0.3; // how far the needle leans the other way after a call
const LEFT = [
${LEFT.map((e) => `  ${JSON.stringify(e).replaceAll('"', "'").replace(',', ', ')},`).join('\n')}
];
const RIGHT = [
${RIGHT.map((e) => `  ${JSON.stringify(e).replaceAll('"', "'").replace(',', ', ')},`).join('\n')}
];
// the races that have a chapter: which side they go to, and what is said when it is done
const OWN = new Map([
  ['texas', ['left', 'JAMES TALARICO', 'WINS TEXAS (D)']],
  ['florida', ['right', 'BYRON DONALDS', 'WINS FLORIDA (R)']],
  ['alaska', ['left', 'MARY PELTOLA', 'WINS ALASKA (D)']],
  ['louisiana', ['right', 'JULIA LETLOW', 'WINS LOUISIANA (R)']],
  ['mississippi', ['left', 'SCOTT COLOM', 'WINS MISSISSIPPI (D)']],
]);
export default {
  id: 'decision-desk',
  name: 'Decision Desk',
  kind: 'feature',
  description: 'Calls a race of the 2026 midterms whenever the needle is decided, and keeps the tally of both sides.',
  setup(api) {
    const { lamps } = api;
    // of each player: races called on either side, and how many lamps of the tally are lit
    const own = () => api.own(() => ({ blue: 0, red: 0, third: 0, lampsL: 0, lampsR: 0, calls: 0, extra: false, tour: 0, done: [], won: [], list: [], pot: POT }));
    const money = (n) => n.toLocaleString('en-US');
    let first = 35; // the state that a game begins with: Texas, then another one in every game
    let chapter = null;
    let news = 0; // which bulletin is on the screens
    // 17 has no divisor in common with 50: every state comes once before any comes again
    const code = () => (chapter === 'texas' ? 'TX' : CODES[+((first + 17 * own().tour) % CODES.length)]);
    /** What the big screens in the room show: all of it, every time. */
    const screens = (more) => {
      const me = own();
      const id = code();
      const face = api.part('plate').state?.cfg.faces?.[+CODES.indexOf(id)];
      api.emit('screens', {
        title: 'ELECTION NIGHT', colors: { left: BLUE, right: RED, third: GOLD },
        sides: [{ name: 'BLUE', side: 'left', n: me.blue }, { name: 'THIRD PARTY', side: 'third', n: me.third }, { name: 'RED', side: 'right', n: me.red }],
        list: me.list, pot: { name: 'THIRD PARTY JACKPOT', text: money(me.pot), note: '1% CHANCE' },
        map: { cells: TILES, won: me.won, now: id, text: me.tour + ' OF 50', name: face?.text, picture: face?.picture }, ...more,
      });
    };
    /** A race is called: it goes on the list and the map, and has the screens for itself for a moment. */
    const called = (race, who, side, note = 'RACE CALLED') => {
      const me = own();
      const party = side === 'left' ? ' (D)' : side === 'right' ? ' (R)' : '';
      const id = CODES.find((c) => race.startsWith(RACES.get(c)[3] + ' '));
      if (side !== 'third') {
        if (!me.done.includes(race)) me.done.push(race);
        if (side === 'left') me.blue += 1; else me.red += 1;
        me.pot += GROW;
        if (id) me.won.push([id, side]);
      }
      me.list = [{ who: who + party, what: race, side }, ...me.list].slice(0, 3);
      const mine = ++news;
      screens({ news: { who: who + party, what: race, side, note }, cheer: side });
      api.after(side === 'third' ? 6 : 2.6, () => { if (mine === news) screens(); });
    };
    /** The state whose turn it is comes in, and leans away from the side that won it: the next ball tips it there. */
    const turn = () => {
      const id = code();
      const goes = id === 'TX' ? 'left' : RACES.get(id)[2];
      api.part('plate').on({ face: CODES.indexOf(id), won: null, side: goes === 'left' ? 'right' : 'left' });
      screens();
    };
    /** One in a hundred: neither blue nor red. Nobody's race is given away, the real result still comes. */
    const jackpot = (e) => {
      const me = own();
      const pot = me.pot;
      me.pot = POT;
      me.third += 1;
      api.score.add(pot, 'third', { x: e.x, y: e.y });
      api.audio.play('landslide');
      api.hud.message('THIRD PARTY WINS  JACKPOT ' + money(pot), 5200, 6);
      api.fx.popup(e.x, e.y + 8, 'JACKPOT', { color: GOLD, size: 6 });
      api.fx.burst(e.x, e.y, 3, GOLD, 60);
      glow('third', 6);
      called('JACKPOT ' + money(pot), 'THIRD PARTY', 'third', '1 IN 100');
    };
    let streak = 0; // calls with this ball
    let story = false; // a chapter is running
    let warned = 0;

    api.audio.define('bulletin', (a, p) => {
      const up = p.side === 'right' ? 2 : 0;
      for (const [i, n] of [0, 0, 0, 4].entries()) a.tone({ type: 'sawtooth', f: a.note(n + up, 1), dur: i === 3 ? 0.42 : 0.07, a: 0.008, gain: 0.05, t: i * 0.1 });
      for (const [i, n] of [2, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + up, 1), dur: 0.42, a: 0.01, gain: 0.07, t: 0.3 + i * 0.01 });
    });
    api.audio.define('teletype', (a) => { for (let i = 0; i < 7; i++) a.noise({ f: 2600 + 500 * (i % 3), q: 5, dur: 0.014, gain: 0.12, t: i * 0.048 }); });

    const tally = () => {
      const me = own();
      for (let i = 1; i <= 5; i++) {
        lamps.set('callL' + i, i <= me.lampsL);
        lamps.set('callR' + i, i <= me.lampsR);
      }
    };
    api.audio.define('landslide', (a) => {
      for (const [i, n] of [0, 2, 4, 7, 9, 11, 14].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.5, a: 0.01, gain: 0.16, t: i * 0.09 });
      for (const n of [0, 4, 7]) a.tone({ type: 'sawtooth', f: a.note(n, 0), dur: 1.4, a: 0.03, gain: 0.05, t: 0.66 });
    });
    const glow = (side, sec) => {
      const color = side === 'third' ? GOLD : side === 'left' ? BLUE : RED;
      api.lights.gi(1, side === 'third' ? '#ffe28a' : side === 'left' ? '#a8c8ff' : '#ffb4b4');
      api.lights.flash(side === 'left' ? 'blue' : 'red', 0.6);
      api.room({ color, level: 0.9, haze: 0.25 }, 0.25);
      api.after(sec, () => { api.lights.gi(1, null); api.room(null, 0.8); });
    };
    /** One more for that side. Says whether it was the fifth. */
    const add = (side, x, y) => {
      const me = own();
      const left = side === 'left';
      me.calls += 1;
      const n = (left ? me.lampsL : me.lampsR) + 1;
      if (left) me.lampsL = n; else me.lampsR = n;
      tally();
      lamps.flash((left ? 'callL' : 'callR') + n, 1);
      if (me.calls >= EXTRA && !me.extra) { me.extra = true; api.after(2.6, () => api.ball.extra('FIFTEEN CALLS  EXTRA BALL')); }
      if (n < 5) return false;
      api.after(1.6, () => { const it = own(); if (left) it.lampsL = 0; else it.lampsR = 0; tally(); });
      api.score.add(20000, 'desk', { x, y });
      api.part(left ? 'kickL' : 'kickR').on();
      api.after(1.7, () => api.hud.message((left ? 'FIVE BLUE CALLS' : 'FIVE RED CALLS') + '  KICKBACK LIT  20,000', 2000, 3));
      return true;
    };

    api.on('needle', (e) => {
      if (e.phase === 'free') { api.part('forecast').on({ home: story || e.side === 'middle' ? 0 : e.side === 'left' ? LEAN : -LEAN }); return; }
      if (e.phase !== 'call' || !e.ball) return;
      if (e.side === 'middle') { jackpot(e); return; }
      const me = own();
      const left = e.side === 'left';
      const list = left ? LEFT : RIGHT;
      const [race, who] = list.find((o) => !me.done.includes(o[0])) || list[+((left ? me.blue : me.red) % list.length)];
      called(race, who, e.side);
      streak += 1;
      const pts = CALL + MORE * (streak - 1);
      api.score.add(pts, 'call', { x: e.x, y: e.y });
      api.audio.play('bulletin', { side: e.side });
      api.hud.message(race + '  ' + who + (left ? ' (D)' : ' (R)'), 2300, story ? 2 : 4);
      api.fx.popup(e.x, e.y + 9, 'CALLED', { color: left ? BLUE : RED, size: 3.4 });
      glow(e.side, 2.2);
      add(e.side, e.x, e.y);
    });
    api.on('ballot', (e) => {
      if (e.phase === 'pack') {
        api.audio.play('teletype');
        api.hud.message(e.count * 10 + ' BALLOTS IN  CAST THEM AT THE BOX', 1700, 2);
      } else if (e.phase === 'cast') {
        api.hud.message(e.count + (e.count === 1 ? ' BALLOT' : ' BALLOTS') + ' CAST', 1300, 2);
        if (e.count >= 10) api.fx.popup(e.x, e.y + 4, e.count + ' VOTES', { color: '#fff6e4', size: 3 });
      } else if (e.phase === 'box' && warned < 2) { warned += 1; api.hud.message('EMPTY BOX  SWEEP UP SOME BALLOTS', 1300, 1); }
    });
    api.on('seesaw', (e) => {
      if (!e.ball) return;
      if (e.phase === 'third') { jackpot(e); return; }
      if (e.phase !== 'tip') return;
      if (chapter === 'texas') { // it falls back by itself, until it has gone blue often enough
        api.hud.message(e.side === 'left' ? 'TEXAS TIPS BLUE' : 'TEXAS TIPS RED', 900, 1);
        api.after(1.3, () => { if (chapter === 'texas') turn(); });
        return;
      }
      const me = own();
      const [race, who, side] = RACES.get(code());
      if (e.side !== side || me.turning) return;
      me.turning = true;
      me.tour += 1;
      const n = me.tour;
      api.part('plate').on({ won: side });
      api.score.add(STATE, 'state', { x: e.x, y: e.y });
      api.audio.play('bulletin', { side });
      called(race, who, side);
      api.hud.message(race + '  ' + who + (side === 'left' ? ' (D)' : ' (R)'), 1900, story ? 2 : 3);
      if (n === 50) { api.score.add(250000, 'fifty', { x: e.x, y: e.y }); api.after(2, () => api.hud.message('ALL FIFTY STATES  250,000', 3000, 5)); }
      else if (n % 10 === 0) { api.score.add(10000, 'ten', { x: e.x, y: e.y }); api.after(2, () => api.hud.message(n + ' OF 50 STATES  10,000', 1800, 3)); }
      api.after(1.7, () => { me.turning = false; turn(); });
    });
    api.on('chapter', (e) => {
      story = e.phase === 'start';
      const was = chapter;
      chapter = story ? e.id : null;
      if (was === 'texas' || chapter === 'texas') api.after(0.4, turn);
      if (story) { api.audio.play('teletype'); return; }
      const race = e.phase === 'complete' && OWN.get(e.id);
      if (!race) return;
      const [side, who, what] = race;
      api.audio.play('bulletin', { side });
      api.after(2.9, () => api.hud.message(who + '  ' + what, 2800, 5));
      glow(side, 4);
      called(e.id.toUpperCase() + (e.id === 'florida' ? ' GOVERNOR' : ' SENATE'), who, side);
      add(side, 26, 62);
    });

    const fresh = () => { streak = 0; warned = 0; api.after(0.05, tally); };
    api.on('game:start', () => { fresh(); chapter = null; first = (first + 7) % CODES.length; api.after(0.05, turn); });
    api.on('player', () => api.after(0.05, () => { own().turning = false; tally(); turn(); }));
    api.on('skin', () => api.after(0.05, () => screens())); // the room is new
    api.on('ball:ready', (e) => { if (!e.relaunch) fresh(); });
    api.on('game:over', () => { story = false; chapter = null; screens({ cheer: 'all' }); api.room(null); api.lights.gi(1, null); });
    api.cleanup(() => api.lights.gi(1, null));
  },
};
`,
  },
};
