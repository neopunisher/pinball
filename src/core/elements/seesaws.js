// Seesaw: a round piece of the playfield, as light as a drum skin, balanced on a ridge under its middle. It always leans to one
// side. A ball that rolls onto the raised half tips it over with its own weight: the floor goes down under the ball, comes up
// behind it, and leans the other way until the next ball changes its mind. Its rim stays level with the wood around it, so
// nothing stands in a ball's way; the floor bends in between.
//   { id, x, y, r: 8, leanDeg: 4.5, angleDeg: 90, side: 'left', points: 500 }
//     r: 5 to 12. leanDeg: how far it leans, 1 to 5: more on a table that is steeper, or a ball would lie down in the low half
//     angleDeg: which way the ridge runs, 90: up the table, so that it leans left or right
//     side: the one that is down when a game begins. weight: 1, how hard it is to tip, 0.3 to 5
//     colors: [left, right] what the halves are lit with while they are down      picture: [[x, y], ...] an outline that is
//     inlaid in it, as wide and high as -1 to 1, y up the table. A list of outlines, if it is in several pieces
//     text: a name on it
//     faces: [{ text, picture }, ...] pictures that take turns on it, instead of the one: the rules or a plugin say which
//     third: 0, the chance (0 to 1) that a ball that tips it brings it to rest dead level instead, for `rest`: 3 seconds; then
//     it goes on to the side it was falling to. A third color in `colors` is what it is lit with meanwhile
// ph.setPart(id, true, { side: 'right' }) tips it over without a ball, { face: 7 } turns it round to that face, { won: 'left' }
// lights the picture in the colour of that side ('third' for the third one, null: in both again). Off, it lies level and counts nothing.
// It must not have anything standing on it, nor any lamps, which would float above it.
// it.side: which half is down. it.k: -1 (left is down) to 1 (right is down), where it is on its way between them. it.face, it.won
// Events: 'seesaw' { phase: 'tip', side, ball } a ball has tipped it over to that side | { phase: 'third', side, ball } or brought it to rest level
//   | { phase: 'lean', side } the rules have tipped it | { phase: 'face', face } or turned it round
import { inPlace, gapTo, most, within } from './bowls.js';
import { located } from './shared.js';

export const FLAT = 0.4; // so much of its radius is a stiff board, the rest bends
const SETTLED = 0.3; // s: it does not tip back sooner than this
const HOLD = 1.6; // cm: a ball has to be this far over on the raised half to begin to tip it
const PUSH = 160; // 1/s² for each cm the ball is out: how fast it goes over
const USUAL = { r: 8, lean: (4.5 * Math.PI) / 180, angle: Math.PI / 2, side: 'left', weight: 1, points: 500, third: 0, rest: 3 };

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** The floor of a seesaw that leans by k: { z, sx, sy } at dx, dy from its middle. */
export function floorAt(it, dx, dy, k = it.k) {
  const { r, lean } = it.cfg;
  const q = Math.hypot(dx, dy);
  if (q >= r) return { z: 0, sx: 0, sy: 0 };
  const T = Math.tan(lean) * k;
  const s = dx * it.vx + dy * it.vy; // how far out on the right
  const u = (r - q) / (r * (1 - FLAT));
  const win = ease(u);
  const fall = u >= 1 || q < 1e-6 ? 0 : (-6 * u * (1 - u)) / (r * (1 - FLAT)); // d win / d q
  return { z: -T * s * win, sx: -T * (it.vx * win + (s * fall * dx) / (q || 1)), sy: -T * (it.vy * win + (s * fall * dy) / (q || 1)) };
}
/** One outline, or a list of them, as a list. */
export const outlines = (picture) => (picture ? (Array.isArray(picture[0]?.[0]) ? picture : [picture]) : []);
const drawn = (picture) => Array.isArray(picture) && picture.length > 0 && outlines(picture).every((o) => Array.isArray(o) && o.length > 2 && o.every((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])));
const lift = (it, dx, dy) => floorAt(it, dx, dy, 1).z;

export default {
  list: 'seesaws',
  defaults: USUAL,
  types: { list: 'colors picture faces' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within({ ...c, leanDeg: (c.lean * 180) / Math.PI }, { r: [5, 12], leanDeg: [1, 6], weight: [0.3, 5], third: [0, 1], rest: [0.5, 10] });
    if (!Number.isFinite(c.angle)) err.push('angleDeg must be a number');
    if (c.side !== 'left' && c.side !== 'right') err.push('side must be "left" or "right"');
    if (c.picture && !drawn(c.picture)) err.push('picture must be an outline, a list of three or more [x, y], or a list of outlines');
    if (c.faces && !(Array.isArray(c.faces) && c.faces.length && c.faces.every((f) => f && (!f.picture || drawn(f.picture)) && (f.text === undefined || typeof f.text === 'string')))) err.push('faces must be a list of { "text", "picture" }, each picture an outline or a list of them');
    if (err.length) return err;
    if (c.x < c.r || c.x > L.width - c.r || c.y < c.r || c.y > L.length - c.r) return ['it reaches off the table'];
    // the low half must still run down to the player: 1.05 is how steep the bend can be, for a board that leans by 1
    const slope = Math.tan((L.tiltDeg * Math.PI) / 180);
    const top = (Math.atan((0.72 * slope) / 0.9) * 180) / Math.PI;
    if (c.lean * (180 / Math.PI) > top + 0.001) err.push(`a ball would come to rest in its low half: leanDeg at most ${most(top)} on a table this flat`);
    const inside = inPlace(L, (s) => gapTo(s, { x: c.x, y: c.y }) < c.r);
    if (inside) err.push(`"${inside.id}" stands on it: keep that ${c.r} cm away from its middle`);
    const lamp = L.lamps?.find((l) => Math.hypot(l.x - c.x, l.y - c.y) < c.r + (l.size || 1) * 0.5);
    if (lamp) err.push(`the lamp "${lamp.id}" lies on it and would float: move it off`);
    return err;
  },
  build(ph, { cfg: c }) {
    const k = c.side === 'left' ? -1 : 1;
    return { k, w: 0, side: c.side, vx: Math.sin(c.angle), vy: -Math.cos(c.angle), tipT: -9, by: null, rise: 0, face: 0, faceT: -9, won: null, evenT: -9 };
  },
  cut: ({ cfg: c }) => ({ x: c.x, y: c.y, r: c.r }),
  fresh(ph, it) {
    it.on = it.cfg.on ?? true;
    it.evenT = -9;
  },
  step(ph, it, h) {
    const { x, y, r, weight } = it.cfg;
    const level = !it.on || ph.time < it.evenT;
    const goal = level ? 0 : it.side === 'left' ? -1 : 1;
    let push = 0; // to the right
    for (const b of ph.balls) {
      if (b.ride || b.held) continue;
      const [dx, dy] = [b.x - x, b.y - y];
      if (dx * dx + dy * dy >= r * r || b.z - b.r > floorAt(it, dx, dy).z + 0.6) continue;
      const s = dx * it.vx + dy * it.vy;
      push += Math.cbrt(b.m) * s; // it is so light that a small ball will do
      if (s * goal < -HOLD) it.by = b;
    }
    const was = it.k;
    if (level) it.w = (0 - it.k) * 6;
    else if (push * goal < -HOLD && ph.time - it.tipT > SETTLED) it.w += ((PUSH * push) / weight) * h; // the ball wins
    else it.w += goal * 90 * h; // it falls to the side it leans to
    it.k += it.w * h;
    if (!level && Math.sign(was) === goal && Math.sign(it.k) === -goal) { // over the ridge: it falls the rest of the way by itself
      it.side = goal < 0 ? 'right' : 'left';
      it.tipT = ph.time;
      const third = it.by && it.cfg.third > 0 && ph.rand() < it.cfg.third;
      if (third) it.evenT = ph.time + it.cfg.rest;
      ph.tell(it, 'seesaw', { phase: third ? 'third' : 'tip', side: it.side, ball: it.by });
      it.by = null;
    }
    if (Math.abs(it.k) > 1) { it.k = Math.sign(it.k); it.w = Math.abs(it.w) > 3 ? -0.22 * it.w : 0; }
    it.rise = (it.k - was) / h;
  },
  ground(ph, it, b, g) {
    const dx = b.x - it.cfg.x;
    const dy = b.y - it.cfg.y;
    const { r } = it.cfg;
    if (dx * dx + dy * dy >= r * r) return;
    const f = floorAt(it, dx, dy);
    g.z += f.z;
    g.sx += f.sx;
    g.sy += f.sy;
    // the board has no weight to throw a ball with: it goes away from under one, but does not kick it up faster than it could climb
    if (it.rise) g.rise += Math.min(12, lift(it, dx, dy) * it.rise);
  },
  set(ph, it, on, { side, face, won } = {}) {
    it.on = !!on;
    if (won !== undefined) it.won = won;
    if (Number.isInteger(face) && it.cfg.faces?.[face] && face !== it.face) {
      it.face = face;
      it.faceT = ph.time;
      ph.tell(it, 'seesaw', { phase: 'face', face });
    }
    if (!on || (side !== 'left' && side !== 'right') || side === it.side) return;
    it.side = side;
    it.tipT = ph.time;
    it.by = null;
    ph.tell(it, 'seesaw', { phase: 'lean', side, ball: null });
  },
  score: { seesaw: (e) => (e.ball ? e.def.points ?? USUAL.points : 0) },
  sound: {
    seesaw: (e, play, pan) => {
      if (e.phase === 'third') play('seesawThird', { pan: pan(e.x) });
      else if (e.phase === 'face') play('seesawFace', { pan: pan(e.x) });
      else play('seesaw', { side: e.side, gain: e.phase === 'lean' ? 0.45 : 1, pan: pan(e.x) });
    },
  },
  voices: {
    // a board creaks over its ridge and claps down on felt, with a tone for the side it has chosen
    seesaw: (a, { side = 'right', gain = 1 } = {}) => {
      a.tone({ type: 'sawtooth', f: side === 'right' ? 210 : 260, f2: side === 'right' ? 270 : 190, dur: 0.12, a: 0.02, gain: 0.07 * gain });
      a.tone({ f: 150, f2: 85, dur: 0.14, gain: 0.45 * gain, t: 0.09, body: 0.9 });
      a.noise({ f: 650, q: 0.9, dur: 0.05, gain: 0.45 * gain, t: 0.09, body: 0.6 });
      a.tone({ type: 'triangle', f: a.note(side === 'right' ? 4 : 0, 1), dur: 0.35, a: 0.01, gain: 0.15 * gain, t: 0.12 });
    },
    // it turns round: a ratchet, and a latch that falls in
    seesawFace: (a) => {
      for (let i = 0; i < 7; i++) a.noise({ f: 1700 + 130 * i, q: 5, dur: 0.014, gain: 0.22, t: i * 0.045 });
      a.noise({ f: 900, q: 1.2, dur: 0.035, gain: 0.4, t: 0.34, body: 0.6 });
      a.tone({ f: 190, f2: 120, dur: 0.07, gain: 0.3, t: 0.34, body: 0.8 });
    },
    // dead level: it catches, and three notes hang in the air
    seesawThird: (a) => {
      a.noise({ f: 2200, q: 2, dur: 0.03, gain: 0.4 });
      a.tone({ f: 150, dur: 0.12, gain: 0.35, body: 0.9 });
      for (const [i, n] of [0, 4, 8].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.6, a: 0.02, gain: 0.16, t: 0.06 + i * 0.09 });
    },
  },
};
