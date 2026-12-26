// LIBERTY OUT LOUD: a town square on a summer evening, and the five freedoms of the First Amendment. The ball is a citizen
// with a voice: whatever it hits makes the voice grow, the soapbox in the middle fills it at once, and then LAUNCH lets it
// SPEAK. The Bureau of Hush, an invented office of busybodies under Chief Shusher Mortimer Q. Muffle, lays black bars over
// whatever is worth saying; a shout breaks them. A cracked bell to ring, a press that hovers and stamps, lanterns in every
// colour, a crowd that gathers in a lock, and a petition to carry all the way round the table.
import { base, storyRing, r1, AUTHORS, MAT } from './lib.mjs';

const CREAM = '#f3e6c4';
const NAVY = '#14244a';
const RED = '#a3262b';
const BRASS = '#c9973f';
const GOLD = '#f0c75e';
const BELL = { x: 20.5, y: 67.5, r: 3 }; // left of the middle: what comes straight back from it finds a flipper
const BOX = { x: 26, y: 51.5, r: 2.4 };
const PRESS = { x: 47.6, y: 62.6 };
// five lanterns down the right-hand side of the square, each its own colour: any of them counts
const LANTERNS = [['#ff6a55', 'ROSE'], ['#ffb347', 'AMBER'], ['#7be08a', 'GREEN'], ['#5ab8ff', 'BLUE'], ['#c58bff', 'VIOLET']].map(([color, name], i) => ({ id: 'lantern' + (i + 1), lamp: 'lan' + (i + 1), color, name, y0: r1(40 + i * 3.9), y1: r1(43.4 + i * 3.9) }));

// ---- what stands, hangs and hovers ------------------------------------------------------------------------------------------
const neat = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const UP = Math.PI / 2; // stands a plate up, facing the player
const Q = Math.PI / 2;
const brass = { color: '#d9a548', metalness: 0.95, roughness: 0.28 };
const gold = { color: '#ffc85a', metalness: 0.95, roughness: 0.2 };
const bronze = { color: '#a8763a', fade: '#6e4a22', metalness: 0.9, roughness: 0.36, finish: 'cast', grain: 0.5 };
const iron = { color: '#2b2a2d', metalness: 0.7, roughness: 0.45, finish: 'cast' };
const oak = { color: '#7a4f28', fade: '#4c2f16', roughness: 0.6, finish: 'wood' };
const stone = { color: '#cfc6b2', fade: '#8d8573', roughness: 0.9, finish: 'stone', grain: 0.5 };
const paper = { color: '#f6ecd0', roughness: 0.8 };

/** The cracked bell in its oak yoke, on a round stone step. The ball rings it, and so does a shout. */
const bell = () => neat({
  id: 'bell', ...BELL, points: 750,
  base: [
    { shape: 'turned', outline: [[0, 0], [3, 0], [3, 1.7, 0.12], [2.6, 2, 0.1], [0, 2]], ...stone },
    { shape: 'box', size: [0.62, 0.62, 6.6], at: [-2.25, 0.35, 5.3], round: 0.1, mirror: true, ...oak },
    { shape: 'box', size: [0.5, 0.5, 2.6], at: [-1.75, 0.35, 3], rot: [0, 0.6, 0], round: 0.08, mirror: true, ...oak },
    { shape: 'box', size: [5.9, 0.95, 0.9], at: [0, 0.35, 8.95], round: 0.14, ...oak },
    { shape: 'box', size: [6.6, 1.25, 0.3], at: [0, 0.35, 9.55], round: 0.1, ...oak },
    { shape: 'sphere', size: [0.2], at: [-2.25, -0.02, 8.95], mirror: true, ...brass },
    { shape: 'screw', size: [0.2], at: [2.2, -1.7, 2], mirror: true },
  ],
  parts: [
    // it hangs from the yoke: a waist, a sound bow and a lip, and the crack up its front
    { shape: 'turned', outline: [[0, 3.3], [2.2, 3.3], [2.34, 3.5, 0.06], [2.05, 4.1, 0.25], [1.5, 5.3, 0.5], [1.22, 6.5, 0.4], [1.12, 7.3, 0.3], [0.7, 7.9, 0.3], [0, 8.1]], at: [0, 0.35, 0], seg: 36, ...bronze,
      relief: [{ text: 'LIBERTY', size: 0.36, at: [0, 6.9], ink: '#3a240e', cut: true }] },
    { shape: 'rod', points: [[0.14, -1.97, 3.4], [-0.1, -1.72, 4.1], [0.18, -1.44, 4.7], [-0.06, -1.14, 5.4], [0.12, -0.96, 6.05], [0.02, -0.9, 6.5]], size: [0.075], color: '#120a05', roughness: 0.9 },
    { shape: 'turned', outline: [[1.24, 6.3], [1.32, 6.42, 0.04], [1.24, 6.54]], at: [0, 0.35, 0], seg: 36, ...brass },
    { shape: 'turned', outline: [[2.08, 3.92], [2.18, 4.04, 0.04], [2.04, 4.18]], at: [0, 0.35, 0], seg: 36, ...brass },
    { shape: 'cyl', size: [0.34, 0.34, 0.55], at: [0, 0.35, 8.3], round: 0.08, ...iron },
    { shape: 'sphere', size: [0.42], at: [0, 0.35, 3.05], ...iron },
  ],
});

/** The torch: a copper hand-hold gone green, a gilded cup, and a flame that never goes out. */
const torch = (x, y) => neat({
  id: 'torch', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [2.3, 0], [2.4, 0.3, 0.1], [2, 0.7, 0.15], [0, 0.8]], ...stone },
    { shape: 'turned', outline: [[0, 0.8], [0.95, 0.8], [1, 1.1, 0.1], [0.55, 1.6, 0.2], [0.42, 3.6, 0.2], [0.6, 4.6, 0.2], [1.1, 5.1, 0.1], [1.5, 6.1, 0.3], [1.62, 6.9, 0.1], [1.3, 6.95], [0, 6.6]], grooves: { n: 12, deep: 0.07, from: 1.5, to: 4.6 }, color: '#5fb39a', fade: '#2f7464', metalness: 0.4, roughness: 0.55, finish: 'cast', grain: 0.6 },
    { shape: 'turned', outline: [[1.5, 6.05], [1.72, 6.2, 0.05], [1.74, 6.9, 0.05], [1.56, 7.02]], ...gold },
    { shape: 'sphere', size: [0.16], at: [1.74, 0, 6.55], around: 10, ...gold },
    { shape: 'flame', size: [1.05, 4.2], at: [0, 0, 6.8], kind: 'wood', light: 0.6, embers: 5 },
    { shape: 'screw', size: [0.2], at: [2, 0, 0.72], around: 4, phase: 0.5 },
  ],
});

/** An eagle on a ball on a column, all of it gilded, as on top of a flagpole: wings wide, looking down the table. */
const eagle = (x, y) => neat({
  id: 'eagle', x, y, z: -0.5,
  base: [
    { shape: 'turned', outline: [[0, 0], [2.3, 0], [2.4, 0.3, 0.1], [2, 0.7, 0.15], [0, 0.8]], ...stone },
    { shape: 'turned', outline: [[0, 0.8], [1.05, 0.8], [1.1, 1.1, 0.1], [0.7, 1.5, 0.2], [0.58, 4.2], [0.9, 4.6, 0.15], [0.95, 4.9, 0.1], [0, 5]], grooves: { n: 14, deep: 0.06, from: 1.6, to: 4.2 }, color: NAVY, roughness: 0.35, finish: 'plastic' },
    { shape: 'sphere', size: [0.95], at: [0, 0, 5.75], ...gold },
    { shape: 'screw', size: [0.2], at: [2, 0, 0.72], around: 4, phase: 0.5 },
  ],
  parts: [
    { shape: 'sphere', size: [0.7, 0.85, 0.95], at: [0, 0.05, 7.4], ...gold },
    { shape: 'sphere', size: [0.46, 0.5, 0.5], at: [0, -0.5, 8.5], color: '#fff6dc', roughness: 0.5 },
    { shape: 'cone', size: [0.2, 0.62], at: [0, -1.1, 8.38], rot: [UP + 0.5, 0, 0], color: '#f2b52c', roughness: 0.4 },
    { shape: 'sphere', size: [0.075], at: [0.27, -0.84, 8.62], mirror: true, color: '#1a1208', roughness: 0.2 },
    // the wings: feathers cut from one sheet each, lifted and swept
    { shape: 'plate', points: [[0.4, -0.5], [1.4, -0.2], [2.5, 0.5], [3.5, 1.7], [3.95, 2.7], [3.3, 2.3], [3.3, 1.9], [2.7, 1.7], [2.6, 1.25], [2, 1.15], [1.9, 0.7], [1.3, 0.7], [1.1, 0.3], [0.4, 0.4]], size: [0.16], at: [0, 0.2, 7.6], rot: [UP, 0, 0], round: 0.05, mirror: true, ...gold },
    { shape: 'plate', points: [[-0.55, 0], [0.55, 0], [0.85, -1.5], [0.3, -1.3], [0, -1.6], [-0.3, -1.3], [-0.85, -1.5]], size: [0.14], at: [0, 0.75, 6.9], rot: [UP - 0.5, 0, 0], round: 0.04, ...gold },
    { shape: 'cyl', size: [0.1, 0.1, 0.5], at: [0.28, -0.1, 6.55], mirror: true, color: '#f2b52c' },
  ],
});

/** Five paper lanterns on a string along the right-hand rail, over the targets that light them. */
const lanterns = () => neat({
  id: 'lanterns', x: 50.75, y: 49.5,
  base: [
    { shape: 'rod', points: [[0.5, -11.6, 4.9], [0.2, -9.6, 4.6], [0.35, -5.9, 4.7], [0.2, -2, 4.6], [0.35, 1.9, 4.7], [0.2, 5.8, 4.6], [0.35, 9.7, 4.7], [0.5, 11.4, 4.9]], size: [0.045], color: '#3a2c1c' },
    { shape: 'cyl', size: [0.14, 0.14, 4.9], at: [0.62, -11.6, 2.45], ...brass }, { shape: 'cyl', size: [0.14, 0.14, 4.9], at: [0.62, 11.4, 2.45], ...brass },
  ],
  parts: LANTERNS.flatMap((l, i) => {
    const y = (l.y0 + l.y1) / 2 - 49.5;
    return [
      { shape: 'turned', outline: [[0, 2.7], [0.34, 2.7], [0.6, 3, 0.2], [0.68, 3.5, 0.3], [0.6, 4, 0.2], [0.34, 4.3], [0, 4.3]], at: [0.05, y, 0], grooves: { n: 12, deep: 0.035 }, seg: 24, color: l.color, emissive: l.color, glow: 0.55, roughness: 0.7 },
      { shape: 'cyl', size: [0.36, 0.36, 0.1], at: [0.05, y, 4.34], ...gold }, { shape: 'cyl', size: [0.36, 0.36, 0.1], at: [0.05, y, 2.66], ...gold },
      { shape: 'rod', points: [[0.05, y, 4.38], [0.2 + 0.15 * (i % 2), y, 4.62]], size: [0.03], color: '#3a2c1c' },
    ];
  }),
});

/** The press hovers over the hole that loads it: oak cheeks, an iron screw with its bar, and a platen that comes down on the
 *  ball. Every stamp sends a fresh sheet out of its side. Nothing holds it up, and nobody has dared to ask why. */
const press = () => neat({
  id: 'platen', x: PRESS.x, y: PRESS.y + 0.9, z: 6.4, hum: 0,
  nodes: [
    { id: 'frame', parts: [
      { shape: 'box', size: [0.75, 2, 5.6], at: [-3, 0, 0], round: 0.12, mirror: true, ...oak },
      { shape: 'box', size: [7.6, 2.2, 0.95], at: [0, 0, 3.1], round: 0.14, ...oak },
      { shape: 'box', size: [6, 1.7, 0.6], at: [0, 0, 1.05], round: 0.1, ...oak },
      { shape: 'box', size: [1.1, 0.5, 0.75], at: [-3, -0.95, -2.5], round: 0.1, mirror: true, ...oak },
      { shape: 'plate', points: [[-2.2, -0.42], [2.2, -0.42], [2.5, 0], [2.2, 0.42], [-2.2, 0.42], [-2.5, 0]], size: [0.1], at: [0, -1.13, 3.1], rot: [UP, 0, 0], round: 0.04, ...brass, relief: [{ text: 'THE CLARION', size: 0.42, at: [0, 0], cut: true, ink: '#2a1a08' }] },
      { shape: 'sphere', size: [0.13], at: [-3, -1.02, 2.2], mirror: true, ...brass }, { shape: 'sphere', size: [0.13], at: [-3, -1.02, -1.4], mirror: true, ...brass },
    ] },
    { id: 'screw', parts: [
      { shape: 'cyl', size: [0.36, 0.36, 4.2], at: [0, 0, 0.8], grooves: { n: 9, deep: 0.07 }, seg: 18, ...iron },
      { shape: 'cyl', size: [0.6, 0.6, 0.5], at: [0, 0, 1.6], round: 0.1, seg: 8, ...brass },
      { shape: 'cyl', size: [0.14, 0.14, 4.6], at: [1.3, 0, 2.2], rot: [0, Q, 0], seg: 10, ...iron },
      { shape: 'sphere', size: [0.3], at: [3.6, 0, 2.2], ...brass }, { shape: 'sphere', size: [0.2], at: [-1, 0, 2.2], ...brass },
    ] },
    { id: 'plate', at: [0, 0, -1.5], parts: [
      { shape: 'box', size: [4.6, 3.3, 0.5], round: 0.08, ...iron },
      { shape: 'box', size: [4.2, 2.9, 0.12], at: [0, 0, -0.3], round: 0.03, color: '#17130f', roughness: 0.6 },
      { shape: 'box', size: [0.9, 0.9, 0.7], at: [0, 0, 0.5], round: 0.1, ...iron },
    ] },
    { id: 'sheet', at: [0, -0.2, -2.35], scale: 0.05, parts: [
      { shape: 'box', size: [3.3, 2.5, 0.05], round: 0, ...paper, relief: [{ text: 'EXTRA!', size: 0.7, at: [0, 0.55], ink: '#15110c' }, { lines: 4, ink: '#3a342c', wide: 0.05 }], lay: 'top' },
    ] },
  ],
  poses: {
    stamp: { sec: 0.16, bounce: 0.25, wind: 0, nodes: { plate: { at: [0, 0, -3.5] }, screw: { rot: [0, 0, 2.6] }, sheet: { at: [-5.6, -1.6, -2.1], rot: [0.5, 0.3, 0.6], scale: 1, wait: 0.12, sec: 0.5 } } },
  },
});

/** Chief Shusher Mortimer Q. Muffle of the Bureau of Hush, at his desk, which hovers beside the square so that he can see
 *  everything. A bowler hat, a moustache, a rubber stamp in his fist and a roll of black tape. He follows the ball. */
const chief = () => neat({
  id: 'muffle', x: -17, y: 66, z: 21, turnDeg: 24, scale: 1.25, hum: 0,
  narrow: { x: 3.5, y: 104, z: 21, scale: 0.5, turnDeg: 10 },
  nodes: [
    { id: 'desk', move: [{ bob: 0.5, sec: 5 }], parts: [
      { shape: 'box', size: [9, 4.6, 0.5], at: [0, 0, 0], round: 0.12, color: '#5d6672', roughness: 0.5, finish: 'brushed' },
      { shape: 'box', size: [8.4, 0.4, 3.4], at: [0, -2, -1.9], round: 0.08, color: '#4a525d', roughness: 0.55, finish: 'brushed' },
      { shape: 'box', size: [0.4, 4.2, 3.4], at: [-4.1, 0, -1.9], round: 0.08, mirror: true, color: '#4a525d', roughness: 0.55, finish: 'brushed' },
      { shape: 'plate', points: [[-2.6, -0.5], [2.6, -0.5], [2.6, 0.5], [-2.6, 0.5]], size: [0.08], at: [0, -2.24, -1.3], rot: [UP, 0, 0], round: 0.04, ...brass, relief: [{ text: 'BUREAU OF HUSH', size: 0.44, at: [0, 0], cut: true, ink: '#1c1408' }] },
      // paperwork: a tray of forms, a stamp pad, and tape on a spindle
      { shape: 'box', size: [2.3, 1.7, 0.5], at: [-2.9, 0.6, 0.5], round: 0.06, ...paper }, { shape: 'box', size: [2.5, 1.9, 0.14], at: [-2.9, 0.6, 0.22], round: 0.04, ...iron },
      { shape: 'box', size: [1.5, 1.1, 0.22], at: [1.5, -1.1, 0.36], round: 0.05, color: '#16161a', roughness: 0.6 },
      { shape: 'cyl', size: [0.1, 0.1, 1.5], at: [3.3, 0.9, 1], ...brass },
      { shape: 'torus', size: [0.72, 0.3], at: [3.3, 0.9, 1.2], rot: [0, 0, 0], color: '#0c0c0f', roughness: 0.45 }, { shape: 'torus', size: [0.62, 0.26], at: [3.3, 0.72, 1.2], color: '#0c0c0f', roughness: 0.45 },
    ], nodes: [
      { id: 'body', at: [0, 1.5, 0.3], parts: [
        { shape: 'turned', outline: [[0, 0], [1.9, 0], [2.05, 1.2, 0.5], [1.7, 3.2, 0.6], [0.9, 4.1, 0.4], [0, 4.2]], color: '#6b7480', roughness: 0.7, seg: 22 },
        { shape: 'plate', points: [[-0.34, 0], [0.34, 0], [0.22, -2], [0, -2.4], [-0.22, -2]], size: [0.1], at: [0, -1.72, 3.5], rot: [UP + 0.18, 0, 0], round: 0.03, color: '#17171c', roughness: 0.5 },
        { shape: 'plate', points: [[-0.75, 0], [0, -0.55], [0.75, 0], [0.5, 0.45], [-0.5, 0.45]], size: [0.12], at: [0, -1.25, 3.72], rot: [UP + 0.3, 0, 0], round: 0.04, color: '#f4efe4', roughness: 0.6 },
      ], nodes: [
        { id: 'head', at: [0, 0, 5.3], move: [{ look: 'ball', most: 0.9, sec: 0.7 }], parts: [
          { shape: 'sphere', size: [1.25, 1.2, 1.3], color: '#e9c9a8', roughness: 0.65 },
          { shape: 'sphere', size: [0.3, 0.34, 0.3], at: [0, -1.24, -0.12], color: '#dfb492', roughness: 0.6 },
          { shape: 'sphere', size: [0.16, 0.1, 0.2], at: [0.46, -1.08, 0.25], mirror: true, color: '#15151a', roughness: 0.2 },
          { shape: 'box', size: [0.62, 0.1, 0.12], at: [0.46, -1.1, 0.62], rot: [0, -0.35, 0], mirror: true, round: 0.03, color: '#3a3a40' },
          // a moustache like the handles of a filing cabinet, and nothing but a line for a mouth
          { shape: 'plate', points: [[0, 0.1], [0.5, 0.22], [1.05, 0.02], [1.3, -0.32], [0.9, -0.14], [0.45, -0.1], [0, -0.16]], size: [0.16], at: [0, -1.2, -0.42], rot: [UP, 0, 0], round: 0.05, mirror: true, color: '#3a3a40', roughness: 0.7 },
          { shape: 'box', size: [0.5, 0.08, 0.07], at: [0, -1.12, -0.74], color: '#7a4a3c' },
          { shape: 'sphere', size: [0.2, 0.12, 0.3], at: [1.24, 0, 0], mirror: true, color: '#dfb492', roughness: 0.6 },
          // the bowler
          { shape: 'turned', outline: [[0, 0.55], [1.95, 0.55], [2, 0.66, 0.06], [1.32, 0.78, 0.1], [1.3, 1.5, 0.3], [0.8, 2.05, 0.4], [0, 2.15]], color: '#1a1a20', roughness: 0.55, seg: 26 },
          { shape: 'turned', outline: [[1.31, 0.78], [1.35, 0.9, 0.03], [1.31, 1.08]], color: '#3b3b44', roughness: 0.4, seg: 26 },
        ] },
        // the arm with the stamp: up, and down on whatever is on the desk
        { id: 'arm', at: [1.7, -0.3, 3.1], rot: [0.5, 0, 0], move: [{ swing: 0.5, sec: 1.7, axis: 'x' }], parts: [
          { shape: 'cyl', size: [0.4, 0.34, 2.4], at: [0, -1.2, 0], rot: [UP, 0, 0], round: 0.12, color: '#6b7480', roughness: 0.7 },
          { shape: 'sphere', size: [0.42], at: [0, -2.5, 0], color: '#e9c9a8', roughness: 0.65 },
          { shape: 'cyl', size: [0.2, 0.26, 1.1], at: [0, -2.6, -0.6], ...oak },
          { shape: 'box', size: [1.25, 0.85, 0.4], at: [0, -2.6, -1.3], round: 0.06, color: '#7a1d22', roughness: 0.6 },
          { shape: 'box', size: [1.3, 0.9, 0.12], at: [0, -2.6, -1.54], round: 0.02, color: '#111114', roughness: 0.7 },
        ] },
        { id: 'other', at: [-1.7, -0.3, 3.1], parts: [
          { shape: 'cyl', size: [0.4, 0.34, 2.2], at: [0, -0.9, -0.7], rot: [UP + 0.75, 0, 0], round: 0.12, color: '#6b7480', roughness: 0.7 },
          { shape: 'sphere', size: [0.4], at: [0, -1.75, -1.5], color: '#e9c9a8', roughness: 0.65 },
        ] },
      ] },
    ] },
    // a sign that he holds up to the square, for as long as anyone listens
    { id: 'sign', at: [-5.6, -0.4, 4.4], rot: [0, 0, 0.25], move: [{ swing: 0.07, sec: 2.6, axis: 'y' }], parts: [
      { shape: 'cyl', size: [0.11, 0.11, 5.6], at: [0, 0, -2.2], ...oak },
      { shape: 'box', size: [4.2, 0.16, 2.1], at: [0, 0, 1.4], round: 0.06, color: '#f4efe4', roughness: 0.7, relief: [{ text: 'HUSH', size: 1.15, at: [0, 0], ink: '#111114' }] },
    ] },
  ],
  poses: {
    angry: { sec: 0.4, speed: 3.2, nodes: { head: { tint: '#ff8a70', scale: 1.12 }, sign: { rot: [0, 0.5, -0.5] }, arm: { much: 2.2 } } },
    beaten: { sec: 0.9, bounce: 0.5, nodes: { sign: { rot: [1.5, 0, 1.2], at: [-5.6, -1.6, 1] }, head: { rot: [0.4, 0, 0] }, arm: { much: 0 } } },
  },
});

const table = (() => {
  const t = base({ lane: GOLD, flash: '#fff3d0', flash2: '#ffd98a' });
  const wall = (id, pts, more) => t.walls.push({ id, mat: 'metal', pts, ...more });
  const post = (id, [x, y], r = 0.5) => t.posts.push({ id, x, y, r, mat: 'metal' });
  const lamp = (id) => t.lamps.find((l) => l.id === id);

  // the lanes beside the slings are not safe: their rails begin lower down, and on the left only an appeal (the kickback) helps
  t.walls.find((w) => w.id === 'railL').pts = [[3.3, 33.6], [3.3, 22.5], [15.8, 13.1]];
  t.walls.find((w) => w.id === 'railR').pts = [[48.7, 36.2], [48.7, 22.5], [36.2, 13.1]];
  // Signature Street on the left runs up and all the way round the top; beside it the stairs of Town Hall
  wall('street', [[8, 48.6], [7, 55], [7, 78]], { style: 'wire' });
  wall('stairsR', [[15, 49.4], [13.6, 56], [13.6, 64.5]]);
  wall('stairsBack', [[7, 68], [13.6, 64.5]]); // leads what comes down round the low end of the ramp
  post('s1', [8, 48.6]); post('s2', [15, 49.4]); post('s3', [7, 78]);
  // the awning of the print shop: whatever leaves the square above it rolls down it to the left
  wall('awning', [[52, 70.5], [44, 66]]);
  post('a1', [44.1, 65.45], 0.4); // under its end, so that nothing can lie in the corner between them

  t.bumpers.push({ id: 'drum', x: 16.5, y: 80, r: 2.8, points: 100 }, { id: 'fife', x: 26, y: 86.5, r: 2.8, points: 100 }, { id: 'tuba', x: 36, y: 80, r: 2.8, points: 100 });
  [[40, 43.2], [43.8, 47], [47.6, 50.8]].forEach(([a, b], i) => t.drops.push({ id: 'stamp' + (i + 1), bank: 'A', a: [1, a], b: [1, b], points: 500 }));
  for (const l of LANTERNS) t.standups.push({ id: l.id, a: [51.2, l.y0], b: [51.2, l.y1], mat: 'plastic', points: 500 });
  t.spinners.push({ id: 'petition', x: 3.5, y: 62, w: 6.2, h: 2.2, lamp: 'spin', points: 30 });
  t.kickers.push({ id: 'press', ...PRESS, r: 2.5, hold: 1.1, captureSpeed: 430, points: 1000, eject: { angleDeg: 253, speed: 140, spread: 0.06 } });
  t.kickbacks = [{ id: 'kickL', x: 1.5, y: 24, angleDeg: 88, on: false }];
  t.popups = [{ id: 'bollard', x: 26, y: 7.6, r: 0.9, secs: 10 }]; // the hitching post between the flippers: up for a while when a freedom begins
  // the square itself: whoever comes round Signature Street arrives here, and while it is lit, stays
  t.locks = [{ id: 'crowd', x: 50, y: 84.5, path: [[50.05, 82], [50.05, 73.6]], size: 3, exit: { angleDeg: 268, speed: 90 } }];
  // the petition's way: up the stairs, across the roofs of the square, and down to the right-hand lane
  t.ramps.push({
    id: 'hall', entry: { x: 10.8, y: 53, r: 2.6, minSpeed: 8 }, width: 4.4, styles: [[0, 'ramp'], [5, 'wire']],
    path: [[11, 51.5, 0.15], [10.4, 57.5, 1.5], [10.2, 65, 3.6], [10.2, 73, 4.8], [10.8, 80.5, 5.4], [14, 87.5, 6.1], [21, 91, 6.8], [29, 91.4, 6.7], [37, 91, 6.5], [42.4, 88.6, 6.3], [45, 82, 5.9], [45.2, 73, 5.3], [42.8, 62, 4.7], [41.2, 54, 4.2], [41.6, 47, 3.8], [44.6, 42, 3.5], [46.6, 38.2, 3.3], [46.9, 34.4, 3.2]],
    exit: { maxSpeed: 50, spread: 3 },
  });

  // the voice: a soapbox in the middle of the square, and the black bars of the Bureau, each across something worth having
  t.shouts = [
    { id: 'box', ...BOX, points: 1500, color: '#ffd76a' },
    { id: 'barBell', kind: 'bar', a: [13.9, 62.1], b: [27, 57], hits: 2 }, // its high end is in the wall: no corner for a ball to lie in,
    { id: 'barWest', kind: 'bar', a: [6.4, 43.4], b: [18.5, 39.5], hits: 2 },
    { id: 'barPress', kind: 'bar', a: [38.5, 52.5], b: [50.8, 57.9], hits: 2 },
    { id: 'barLantern', kind: 'bar', a: [45.3, 43], b: [45.8, 53.6], hits: 2 },
  ];

  for (const [id, x, y] of [['mult2', 21.4, 29.1], ['mult3', 26, 29.3], ['mult5', 30.6, 29.1], ['extra', 26, 25.2], ['save', 26, 20.9]]) Object.assign(lamp(id), { x, y });
  const shot = (id, x, y, rotDeg, color, size = 1.3) => ({ id, x, y, size, shape: 'arrow', color, rotDeg, group: 'shots' });
  t.lamps.push(
    ...[41.6, 45.4, 49.2].map((y, i) => ({ id: 'dropA' + (i + 1), x: 3.7, y, size: 0.9, shape: 'circle', color: '#ff7a6a', group: 'drops' })),
    ...LANTERNS.map((l) => ({ id: l.lamp, x: 48.7, y: r1((l.y0 + l.y1) / 2), size: 1, shape: 'circle', color: l.color, group: 'lanterns' })),
    shot('shotSign', 9.6, 38.4, 122, '#ffe9a8', 1.2), { id: 'spin', x: 3.5, y: 57.3, size: 1, shape: 'circle', color: '#ffe14a', group: 'shots' },
    shot('shotRamp', 14.6, 36.8, 100, '#ffb347'),
    shot('shotBell', 22.6, 55.4, 95, GOLD),
    shot('shotPress', 37.6, 38.6, 66, '#ff8a6a'),
    shot('shotLantern', 41.2, 35.2, 55, '#c9a8ff', 1.1),
    shot('shotStamps', 5.9, 39.2, 135, '#ff7a6a', 1.1),
    { id: 'jackpot', x: 26, y: 39.6, size: 1.4, shape: 'star', color: '#ffe14a', group: 'shots' },
    ...storyRing(26, 39.6, 5.2, LANTERNS.map((l) => l.color)),
  );
  t.flashers.push({ id: 'flBell', x: 20.5, y: 72.5, z: 3, color: '#ffe2a0', group: 'mid' }, { id: 'flPress', x: 49.6, y: 67.4, z: 2.6, color: '#ffd98a', group: 'mid' });
  t.toys.push(bell(), torch(4.6, 103.2), eagle(51.6, 103.4), lanterns());
  t.contraptions = [press(), chief()];
  return t;
})();

// ---- the town band: a fife over horns, a tuba that walks, and a drum that will not be told to be quiet --------------------
// Every tune here is our own: a march for the parade, a slower strain for the trio, a rally and a chorus for all of them.
const OOM = '1 . 5 . 1 . 5 .';
const MUSIC = {
  bpm: 112,
  band: { lead: 'whistle', second: ['horn', 0.7], arp: ['xylophone', 0.4], pad: ['concertina', 0.35], bass: 'contrabass', drums: 'drums' },
  parts: {
    green: { // the square before anyone has spoken: a drum, and the fife trying a phrase
      chords: 'I | I | V | I',
      lead: `. . . . 1 . 3 1 | 5 - - . . . . . | . . . . 2 . 5 7 | 1' - - . . . . .`,
      bass: '1 . . . 5 . . .', drums: { snare: 'o . . o o . . .', kick: 'x . . . . . . .' },
    },
    parade: {
      chords: 'I | I | IV | V | I | vi | ii V | I',
      lead: `1 . 3 1 5 . 3 5 | 1' - 7 6 5 - . 3 | 4 . 6 4 1' . 6 4 | 2 - 5 7 2' - . . | 1 . 3 1 5 . 3 5 | 1' - 6 3 6 - . 1' | 2' . 1' 6 7 . 5 7 | 1' - - . 5 . 1' .`,
      second: `3 - - - 5 - - - | 3 - - - 1 - - - | 4 - - - 6 - - - | 5 - - - 7, - - - | 3 - - - 5 - - - | 3 - - - 1 - - - | 4 - - - 2 - - - | 3 - - - 1 - - -`,
      bass: OOM, arp: '. . 3 5 . . 3 5',
      drums: { kick: 'x . . . x . . .', snare: '. . x o . o x x', hat: '. o . o . o . o' },
    },
    trio: { // softer, and it sings
      chords: 'IV | I | V | I | IV | I | ii V | I',
      lead: `6 - - 4 1' - 6 - | 5 - - 3 1' - 5 - | 7 - 5 7 2' - 7 - | 1' - - - 3' - - . | 4' - - 1' 6 - 4' - | 3' - - 1' 5 - 3' - | 2' - 6 4 7 - 2' - | 1' - - - - - . .`,
      second: `4 - - - - - - - | 3 - - - - - - - | 2 - - - - - 4 - | 3 - - - 5 - - - | 6 - - - - - - - | 5 - - - - - - - | 4 - - - 5 - - - | 3 - - - - - - -`,
      bass: '1 . . 5 1 . 5 .', pad: 'x - - - - - - -', arp: '1 3 5 8 5 3 5 3',
      drums: { kick: 'x . . . x . . .', snare: '. . o . . . o o' },
      band: { lead: ['fiddle', 0.9] },
    },
    rally: { // a freedom is at stake
      chords: 'vi | IV | I | V | vi | IV | V | V',
      lead: `6 6 . 1' . 6 3 . | 4 4 . 6 . 1' 6 . | 5 5 . 1' . 3' 1' . | 7 - 5 7 2' - - . | 6 6 . 1' . 3' 1' . | 4' - 1' 6 4 - 6 . | 5 . 7 . 2' . 4' . | 5' - - - . . 5 5`,
      second: `1 - - - 3 - - - | 1 - - - 4 - - - | 3 - - - 5 - - - | 2 - - - 5 - - - | 1 - - - 3 - - - | 6, - - - 1 - - - | 2 - - - 4 - - - | 7, - - - 2 - - -`,
      bass: '1 . 1 5 1 . 5 1', pad: 'x . . x . . x .',
      drums: { kick: 'x . . x x . . .', snare: '. . x . . x x o', hat: 'x o x o x o x o' },
    },
    chorus: { // everyone at once
      chords: 'I | IV | I | V | I | IV | I V | I',
      lead: `1' . 1' 3' 5' - 3' 1' | 6 . 1' 4' 6' - 4' 1' | 5 . 1' 3' 5' . 3' 1' | 2' - 7 5 2' - - . | 1' . 1' 3' 5' - 3' 1' | 4' . 6' 4' 1' - 6 . | 5 . 3' 1' 7 . 2' 7 | 1' - - - 1' . . .`,
      second: `5 - 3 - 5 - 1' - | 4 - 6 - 4 - 1 - | 3 - 5 - 3 - 1 - | 2 - 5 - 7 - 5 - | 5 - 3 - 5 - 1' - | 6 - 4 - 6 - 4 - | 3 - 5 - 2 - 5 - | 3 - - - 3 . . .`,
      bass: '1 1 5 1 1 5 1 5', pad: 'x - - - x - - -', arp: '1 3 5 8 5 3 5 8',
      drums: { kick: 'X . x . X . x .', snare: '. x X o . x X x', hat: 'x x x x x x x x', crash: 'x . . . . . . . | . | . | .' },
      band: { pad: ['choir', 0.55], second: ['horn', 0.85] },
    },
    home: { chords: 'IV | V | I', lead: `6 - 4 - 1' - 6 - | 7 - 5 - 2' - - - | 1' - - - - - - -`, second: '4 - - - 6 - - - | 5 - - - 7 - - - | 5 - - - - - - -', pad: 'x - - - - - - -', bass: '1 - - - 1 - - - | 1 - - - 5 - - - | 1 - - - - - - -', drums: { snare: 'o o x . o o x . | o o x o x . x . | X . . . . . . .' } },
  },
  fill: { snare: 'x o o x o o X X' },
  play: { wait: 'green', play: 'parade parade trio', chapter: 'rally', multi: 'chorus', over: 'home' },
};

const BARS = ['barBell', 'barWest', 'barPress', 'barLantern'];
const lay = (...ids) => ids.map((part) => ({ part, on: true }));
const lift = BARS.map((part) => ({ part, on: false }));
const calm = [...lift, { room: null }, { gi: 1 }, { part: 'muffle', pose: 'rest' }];

export default {
  manifest: {
    format: 1, id: 'liberty-out-loud', name: 'Liberty Out Loud', version: '1.0.0', order: 200, theme: 'future',
    authors: AUTHORS, license: 'CC-BY-4.0', description: 'A town square on a summer evening, and the five freedoms of the First Amendment. Here the ball has a voice: fill it, press LAUNCH, and it speaks so loud that targets fall and the black bars of the Bureau of Hush go to pieces. A cracked bell, a press that hovers, lanterns in every colour.',
    plugins: ['plugins/outloud.js'],
    builtinPlugins: { disable: ['multiball', 'mystery-award'] },
  },
  physics: { tiltDeg: 7.2, bumper: { kick: 195 }, sling: { kick: 215 }, nudge: { strength: 28 }, shouts: { reach: 26, spread: 110, gain: 0.05 } },
  table,
  skin: {
    emblem: 'star',
    palette: { bg1: '#1b2c5c', bg2: '#0c1430', line: BRASS, accent: GOLD, accent2: '#d2463f', text: CREAM, ui: GOLD },
    playfield: { art: 'art/playfield.svg', font: '"Rockwell", "Clarendon", Georgia, serif', glow: 0 },
    finishes: { wall: 'wood', cabinet: 'wood', bumperBody: 'brushed', bumperCap: 'plastic' },
    materials: MAT({
      wall: { color: '#22366e', roughness: 0.5 }, cabinet: { color: '#182a5a', roughness: 0.45 }, rail: { color: '#e0b25c', roughness: 0.2, metalness: 1 },
      plastic: { color: CREAM, roughness: 0.4 }, rubber: { color: '#8f1f25', roughness: 0.8 }, post: { color: '#f0c770', roughness: 0.28, metalness: 0.9 },
      sling: { color: RED, roughness: 0.6 }, flipper: { color: '#f8efd6', roughness: 0.32 }, flipperRubber: { color: RED },
      bumperBody: { color: '#c59542', roughness: 0.28, metalness: 0.95 }, bumperCap: { color: '#f6ecd0', roughness: 0.3, emissive: '#d2463f' }, bumperRing: { color: '#ffd98a' },
      target: { color: '#fbf3dc', roughness: 0.4, emissive: '#ffb84a' }, dropTarget: { color: '#5d6672', roughness: 0.5 }, ramp: { color: '#ffeccc', roughness: 0.07, metalness: 0.2, opacity: 0.42 }, plunger: { color: '#e0b25c', roughness: 0.25, metalness: 1 },
    }),
    room: { kind: 'parlour', light: '#ffd9a0', accent: GOLD, level: 0.92, haze: 0.14 },
    lighting: {
      background: ['#0a1026', '#2a2247'], exposure: 1.12, env: 0.7,
      ambient: { color: '#ffecd0', intensity: 0.46 }, key: { color: '#fff1da', intensity: 1.05, pos: [-20, 92, 34] },
      lights: [{ color: '#ffc470', intensity: 95, pos: [26, 70, 16], distance: 62 }, { color: '#9fc0ff', intensity: 55, pos: [8, 92, 16], distance: 55 }, { color: '#ffd9a0', intensity: 70, pos: [26, 24, 16], distance: 60 }],
      bloom: { strength: 0.36, radius: 0.55, threshold: 1.5 },
    },
    backbox: { title: 'LIBERTY OUT LOUD', art: 'art/backglass.svg', bg: '#0c1430', fg: GOLD, font: '"Rockwell", Georgia, serif', frame: '#a3762c', display: { type: 'dmd', color: '#ffc85a' } },
    sound: { style: 'em', root: 62, scale: 'major', bright: 1.1, reverb: 0.3, bumperPitch: 1.1, music: MUSIC },
  },
  rules: {
    howTo: ['Ring the lit bell: a freedom begins.', 'Hits fill your voice. So does the soapbox.', 'Voice full? LAUNCH speaks out loud.', 'A shout breaks the Bureau\u2019s black bars.'],
    action: 'lets the ball speak when its voice is full: a shout that hits whatever is near and breaks black bars',
    game: { balls: 3, extraBalls: 1, replay: 1000000, skill: { top1: 5000, top2: 20000, top3: 10000 } },
    shots: {
      bell: { on: 'bash', id: 'bell', lamp: 'shotBell', name: 'RING THE BELL' },
      box: { on: 'shout', phase: 'box', name: 'THE SOAPBOX' },
      break: { on: 'shout', phase: 'break', name: 'BREAK A BAR' },
      press: { on: 'kicker', id: 'press', lamp: 'shotPress', name: 'THE PRESS' },
      deliver: { on: 'ramp', id: 'hall', phase: 'exit', lamp: 'shotRamp', name: 'TOWN HALL' },
      sign: { on: 'spinner', id: 'petition', lamp: 'shotSign', name: 'SIGN HERE' },
      pen: { on: 'rollover', kind: 'inlane', name: 'SIGN HERE' },
      gather: { on: 'lock', phase: 'keep', name: 'THE SQUARE' },
      lantern: { on: 'standup', lamp: 'shotLantern', name: 'LANTERNS' },
      stamp: { on: 'drop', lamp: 'shotStamps', name: 'STAMPS' },
    },
    story: {
      name: 'Five Freedoms',
      description: 'Three stamps, lanterns or signatures light the bell, and the bell begins one of the five freedoms. The Bureau of Hush lays black bars over whatever it needs: a ball wears one down, a shout breaks it at once. After all five the whole square is loud.',
      start: 'bell',
      qualify: { shot: ['stamp', 'lantern', 'pen'], count: 3, say: 'THE BELL IS LIT' },
      chapters: [
        { id: 'lanterns', name: 'LANTERN NIGHT', lamp: 'ch1', image: 'art/chapters/lanterns.svg', intro: ['FREEDOM OF RELIGION', 'ANY LANTERN IS YOURS'], time: 55, shotScore: 5000, award: 50000,
          goals: [{ shot: 'lantern', count: 3, say: 'LIGHT ANY LANTERN' }],
          onStart: [...lay('barLantern'), { gi: 0.6, color: '#ffd9a0' }, { room: { color: '#ffb866', level: 0.75, haze: 0.3 } }, { part: 'muffle', pose: 'angry', sec: 3 }, { part: 'bollard', on: true }], onEnd: calm },
        { id: 'soapbox', name: 'THE SOAPBOX', lamp: 'ch2', image: 'art/chapters/soapbox.svg', intro: ['FREEDOM OF SPEECH', 'STEP UP AND SAY IT'], time: 55, shotScore: 4000, award: 45000,
          goals: [{ shot: 'box', count: 2, say: 'STEP ONTO THE SOAPBOX' }, { shot: 'break', count: 3, say: 'BREAK THE BLACK BARS' }],
          onStart: [...lay('barBell', 'barWest', 'barPress'), { gi: 0.65, color: '#ffe2a6' }, { room: { color: '#ffd76a', level: 0.9 } }, { part: 'muffle', pose: 'angry', sec: 3 }, { part: 'bollard', on: true }],
          onShot: { box: [{ part: 'box', on: true, shout: true }] },
          every: { sec: 8, do: [lay('barBell'), lay('barWest'), lay('barPress')] }, onEnd: calm },
        { id: 'extra', name: 'EXTRA! EXTRA!', lamp: 'ch3', image: 'art/chapters/extra.svg', intro: ['FREEDOM OF THE PRESS', 'LOAD IT AND PRINT'], time: 65, ordered: true, shotScore: 4000, award: 55000,
          goals: [{ shot: 'press', count: 1, say: 'LOAD THE PRESS' }, { shot: ['deliver', 'bell', 'lantern', 'stamp', 'gather'], count: 5, say: 'SPREAD THE NEWS' }],
          onStart: [{ gi: 0.6, color: '#fff0d8' }, { room: { color: '#ff9a6a', level: 0.8 } }, { part: 'muffle', pose: 'angry', sec: 3 }, { part: 'bollard', on: true }],
          onShot: { press: [{ multiball: 2 }, { say: 'EXTRA! EXTRA!  COPIES FOR ALL' }, { flash: 'mid', dur: 0.6 }, ...lay('barBell', 'barLantern')] }, onEnd: calm },
        { id: 'gathering', name: 'THE GATHERING', lamp: 'ch4', image: 'art/chapters/gathering.svg', intro: ['PEACEABLY TO ASSEMBLE', 'MEET IN THE SQUARE'], time: 70, shotScore: 8000, award: 60000,
          goals: [{ shot: 'gather', count: 2, say: 'ROUND THE STREET TO THE SQUARE' }],
          onStart: [{ part: 'crowd', on: true }, ...lay('barWest'), { gi: 0.6, color: '#bfe0ff' }, { room: { color: '#8fd0ff', level: 0.8 } }, { part: 'muffle', pose: 'angry', sec: 3 }, { part: 'bollard', on: true }],
          onComplete: [{ part: 'crowd', on: false, release: true }, { part: 'box', on: true, voice: 1 }],
          onEnd: [{ part: 'crowd', on: false, release: true }, ...calm] },
        { id: 'petition', name: 'THE LONG PETITION', lamp: 'ch5', image: 'art/chapters/petition.svg', intro: ['THE RIGHT TO PETITION', 'SIGN IT THEN DELIVER'], time: 75, ordered: true, shotScore: 1500, award: 90000,
          goals: [{ shot: ['sign', 'pen'], count: 8, say: 'COLLECT SIGNATURES' }, { shot: 'deliver', count: 1, say: 'UP THE STAIRS OF TOWN HALL' }],
          onStart: [...lay('barWest'), { gi: 0.6, color: '#e9d2ff' }, { room: { color: '#c58bff', level: 0.8 } }, { part: 'muffle', pose: 'angry', sec: 3 }, { part: 'bollard', on: true }],
          onEnd: calm },
      ],
      finale: { id: 'loud', name: 'LIBERTY OUT LOUD', lamp: 'finale', image: 'art/chapters/loud.svg', intro: ['THE WHOLE SQUARE IS LOUD', 'LIT SHOTS ARE JACKPOTS'], time: 60, multiball: 3,
        jackpot: { shots: ['bell', 'press', 'deliver', 'lantern', 'stamp'], value: 8000, step: 500 },
        onStart: [...lay(...BARS), { part: 'box', on: true, voice: 1 }, { ballSave: 8 }, { sound: 'toll' }, { quake: 0.5, sec: 1.5 }, { gi: 0.8, color: '#ffe2a6' }, { room: { color: '#ffd76a', level: 1.1, haze: 0.5, sweep: 0.2, lasers: { n: 14, form: 'fan' } } }, { part: 'muffle', pose: 'angry' }],
        every: { sec: 6, do: [[{ part: 'box', on: true, voice: 1 }, { sound: 'toll' }], lay('barBell', 'barPress'), [{ part: 'box', on: true, voice: 1 }, { flash: 'all', dur: 0.4 }], lay('barWest', 'barLantern')] },
        onEnd: [...lift, { room: null }, { gi: 1 }, { part: 'muffle', pose: 'beaten', sec: 8 }] },
    },
  },
  files: {
    'plugins/outloud.js': `// Liberty Out Loud's own plugin: what a voice is worth. A shout pays more the more it reaches, and more again when several
// balls shout at once. Every black bar that breaks is counted. The bell tolls, the press stamps and prints, the lanterns stay
// lit in the colour you chose, the petition counts its signatures, and Chief Muffle of the Bureau of Hush has his say.
const LANTERNS = new Map(${JSON.stringify(LANTERNS.map((l) => [l.id, { lamp: l.lamp, color: l.color, name: l.name }]))});
const HEARD = 300; // a shout pays this for the first thing it reaches, twice as much for the second...
const CHORUS = 6000; // for every voice more than one
const HUSH = ['CHIEF MUFFLE SAYS HUSH', 'NOT SO LOUD PLEASE', 'PERMIT DENIED', 'THE BUREAU OBJECTS', 'KINDLY WHISPER'];
export default {
  id: 'outloud',
  name: 'Out Loud',
  kind: 'feature',
  description: 'A shout pays for everything it reaches, and a chorus pays more. Bars, bell, press, lanterns and signatures are counted.',
  setup(api) {
    const { lamps, game } = api;
    const own = () => api.own(() => ({ bars: 0, rings: 0, copies: 0, names: 0, lit: [], hints: 0, sets: 0 }));
    const playing = () => api.state.mode === 'play' && !api.state.tilted;
    const bell = api.layout.toys.find((t) => t.id === 'bell');
    const box = api.layout.shouts[0];
    const press = api.layout.kickers[0];
    let hush = 0;
    api.fx.smoke({ amount: 0 });

    // the cracked bell: a deep note, a second one that is not quite in tune with it, and the buzz of the crack
    api.audio.define('toll', (a, p) => {
      const f = a.note(0, -1);
      const g = 0.16 + 0.14 * (p.k || 0.5);
      a.bell({ f, gain: g, dur: 2.6, ratios: [1, 2.02, 2.76, 4.1] });
      a.bell({ f: f * 1.503, gain: g * 0.45, dur: 1.8, t: 0.01 });
      a.tone({ type: 'sawtooth', f: f * 2.02, f2: f * 1.98, dur: 0.35, gain: g * 0.2, t: 0.005 });
      a.noise({ f: 2400, q: 2, dur: 0.04, gain: g });
    });
    // the press: the bar is pulled, the platen lands, the sheet flies
    api.audio.define('print', (a) => {
      a.noise({ f: 900, f2: 300, q: 1.2, dur: 0.1, gain: 0.3 });
      a.tone({ type: 'sine', f: 120, f2: 60, dur: 0.18, gain: 0.5, t: 0.1 });
      a.noise({ f: 300, f2: 140, q: 0.8, dur: 0.12, gain: 0.6, t: 0.1 });
      a.noise({ f: 3200, f2: 5200, q: 2, dur: 0.22, a: 0.03, gain: 0.16, t: 0.26 });
    });
    api.audio.define('lantern', (a, p) => { for (const [i, n] of [0, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + (p.n || 0), 1), dur: 0.5, gain: 0.09, t: i * 0.07 }); });
    api.audio.define('quill', (a, p) => a.noise({ f: 2600 + 300 * ((p.n || 0) % 4), f2: 4200, q: 3, dur: 0.07, a: 0.01, gain: 0.12 }));
    api.audio.define('cheer', (a, p) => {
      for (let i = 0; i < 5; i++) a.noise({ f: 700 + i * 320, f2: 1100 + i * 380, q: 1.4, dur: 0.7, a: 0.12, gain: 0.07 + 0.02 * (p.n || 1), t: i * 0.04 });
      for (const [i, n] of [0, 2, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.4, gain: 0.1, t: 0.05 + i * 0.07 });
    });

    // ---- the voice ----
    api.on('shout', (e) => {
      if (!playing()) return;
      const me = own();
      if (e.phase === 'ready') {
        me.hints += 1;
        api.hud.message(me.hints <= 3 ? 'YOUR VOICE IS READY  PRESS LAUNCH' : 'SPEAK!', me.hints <= 3 ? 1800 : 1000, 2);
        lamps.flash('shotBell', 0.5, 6);
      }
      if (e.phase === 'speak') {
        if (e.count > 1) {
          api.score.add(CHORUS * (e.count - 1), 'chorus', { x: e.x, y: e.y });
          api.hud.message('A CHORUS OF ' + e.count + '  ' + (CHORUS * (e.count - 1)).toLocaleString(), 1600, 4);
          api.audio.play('cheer', { n: e.count });
        }
        api.lights.flash('all', 0.35);
        if (!game.story) { api.room({ color: '#ffd76a', level: 1.5 }, 0.2); api.after(0.7, () => { if (!game.story) api.room(null, 1); }); }
      }
      if (e.phase === 'done' && e.hits > 0) {
        const pay = HEARD * e.hits * (e.hits + 1) / 2;
        api.score.add(pay, 'heard', { x: e.x, y: e.y });
        api.hud.message('HEARD BY ' + e.hits + '  ' + pay.toLocaleString(), 1500, 3);
      }
      if (e.phase === 'laid') {
        hush += 1;
        if (hush % 2) api.hud.message(HUSH[+(hush >> 1) % HUSH.length], 1300, 1);
      }
      if (e.phase === 'bar') api.hud.message(e.left === 1 ? 'ONE MORE AND IT BREAKS' : 'THE BAR CRACKS', 900, 1);
      if (e.phase === 'break') {
        me.bars += 1;
        const pay = 1000 * Math.min(me.bars, 10);
        api.score.add(pay, 'bars', { x: e.x, y: e.y });
        api.hud.message((e.by === 'shout' ? 'SHOUTED DOWN' : 'WORN DOWN') + '  BAR ' + me.bars, 1300, 2);
        api.part('muffle').on({ pose: 'beaten', sec: 1.6 });
        if (me.bars % 5 === 0) { api.score.add(10000, 'bars', { x: e.x, y: e.y }); api.hud.message(me.bars + ' BARS BROKEN  10,000', 1800, 3); }
      }
    });

    // ---- the bell ----
    api.on('bash', (e) => {
      if (e.id !== 'bell') return;
      api.audio.play('toll', { k: Math.min(1, (e.speed || 160) / 300) });
      api.fx.ring(bell.x, bell.y, { color: '#ffd98a', radius: 11, dur: 0.8 });
      if (!playing()) return;
      const me = own();
      me.rings += 1;
      if (me.rings % 6 === 0) { api.score.add(6000, 'bell', { x: bell.x, y: bell.y }); api.hud.message('LET IT RING  6,000', 1400, 2); }
    });

    // ---- the press ----
    api.on('kicker', (e) => {
      if (e.id !== 'press') return;
      api.part('platen').on({ pose: 'stamp', sec: 0.9 });
      api.audio.play('print');
      api.fx.burst(press.x, press.y, { color: '#f6ecd0', count: 14, speed: 50, up: 60 });
      if (!playing()) return;
      const me = own();
      me.copies += 1;
      const pay = 1000 * Math.min(me.copies, 8);
      api.score.add(pay, 'press', { x: press.x, y: press.y });
      if (!game.story) api.hud.message('EDITION ' + me.copies + '  ' + pay.toLocaleString(), 1500, 2);
    });

    // ---- the lanterns: whichever you like ----
    const show = () => { const { lit } = own(); for (const [id, l] of LANTERNS) lamps.set(l.lamp, lit.includes(id)); };
    api.on('standup', (e) => {
      const l = LANTERNS.get(e.id);
      if (!l || !playing()) return;
      const me = own();
      api.audio.play('lantern', { n: me.lit.length });
      api.fx.ring(e.x, e.y, { color: l.color, radius: 6, dur: 0.6 });
      if (!game.story) { api.room({ color: l.color, level: 1.1 }, 0.4); api.after(1.6, () => { if (!game.story) api.room(null, 1.5); }); }
      if (me.lit.includes(e.id)) return;
      me.lit.push(e.id);
      if (me.lit.length < LANTERNS.size) { show(); if (!game.story) api.hud.message(l.name + ' LANTERN LIT', 1100, 1); return; }
      me.lit.length = 0;
      me.sets += 1;
      api.score.add(20000, 'lanterns', { x: e.x, y: e.y });
      api.hud.message('ALL FIVE LANTERNS  20,000', 2000, 3);
      for (const [, o] of LANTERNS) lamps.flash(o.lamp, 1.4, 8);
      api.after(1.5, show);
    });

    // ---- stamps: knock the whole set off the desk and your appeal is granted ----
    api.on('bank:complete', () => { if (!playing()) return; api.part('kickL').on(); api.hud.message('APPEAL GRANTED  KICKBACK LIT', 1600, 2); });

    // ---- the petition ----
    api.on('spinner', () => {
      if (!playing()) return;
      const me = own();
      me.names += 1;
      api.audio.play('quill', { n: me.names });
      if (me.names % 10) return;
      api.score.add(2500, 'petition');
      if (!game.story) api.hud.message(me.names + ' SIGNATURES  2,500', 1400, 2);
    });

    // ---- the square ----
    api.on('lock', (e) => {
      if (!playing()) return;
      if (e.phase === 'keep') { api.hud.message((e.n || 1) + ' IN THE SQUARE', 1600, 3); api.audio.play('cheer', { n: e.n || 1 }); }
      if (e.phase === 'pass' && !game.story) api.score.add(1500, 'square', { x: e.x, y: e.y });
    });
    api.on('chapter', (e) => {
      if (e.id === 'gathering' && e.phase === 'complete') api.after(2.9, () => api.hud.message('ALL TOGETHER NOW  PRESS LAUNCH', 2200, 4));
      if (e.id === 'loud' && e.phase === 'start') api.audio.play('cheer', { n: 3 });
    });

    api.on('ball:ready', show);
    api.on('game:start', () => { hush = 0; show(); });
    show();
    return () => { for (const [, l] of LANTERNS) lamps.set(l.lamp, false); };
  },
};
`,
  },
};
