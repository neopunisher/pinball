// Reels: three heavy drums of pictures side by side behind a pane, in a housing with a sloping front. When all three show the
// same, that is a win.
//   { id, x, y, angleDeg: 270, w: 11, spunBy: ['ids of parts'], faces: ['7', 'star', ...], win: 0.12, reach: 0.25, mercy: 25,
//     points: 5000, prizes: { '7': 20000 }, title: 'LUCKY', lie: false }
//     x, y: the middle of its front edge; angle: the way it looks (270 = to the player). It is w wide and 6.8 cm deep behind that edge
//     lie: true sinks it into the playfield under a round glass, x, y its middle, 0.68 w in radius: balls roll across
//     spunBy: a hit on one of these spins it. While it runs, up to four more spins wait: lamps under the pane count them.
//          The rules spin it with ph.setPart(id, true, { spin: 1 })
//     faces: 5 to 10 pictures on a drum, the same on all three: names of EMBLEMS (src/render/draw.js), numbers, short words
//     win: the chance of a spin, drawn when it starts. The rules raise it with setPart(id, true, { win: 0.4 }), and
//          setPart(id, true) makes everything as at the start: the usual chance, no spins waiting
//     reach: how many of the others stop with two alike, so that the third one keeps everybody waiting
//     mercy: after so many spins without a win the next one wins
//     points: for a win, or `prizes` by picture
// Left, right in the middle, right: the drums stop one after the other. With the first two alike the third one creeps up to the
// picture and stops there, or falls back onto it, or just misses it. Spins that wait make those before them shorter. Without a ball
// in play no spin begins, and what the drums say counts from the moment the next ball is on its way.
// Events: 'reels:spin' { waiting }   'reels:stop' { reel: 0..2, face }   'reels:reach' { face }   'reels:win' { face }   'reels:miss' { reach }
import { blockSides, blocks, hitBlock, pocket } from './captives.js';

export const DEEP = 6.8; // cm from its front edge to its back
export const LIP = 1.8; // the height of the upright front
export const TOP = 5.1; // and of the back
export const ROOF = [[0, LIP], [0.5, LIP], [4.5, TOP], [DEEP, TOP]]; // [how far behind the front edge, how high there]
export const WAIT = 4; // so many spins can wait
export const ROUND = 0.68; // the radius of its glass when it lies in the playfield, as a share of w

const FAST = 13; // pictures a second
const JERK = 70; // pictures/s²: how a drum picks up speed, and how it is braked
const GRIP = 27; // 1/s: the detent that catches it, a stiff spring
const STOPS = [0.6, 1, 1.4]; // s after the start, when the brakes come on
const PARTY = 2.4; // s that a win stays

// ---- a house with a sloping front, also used by races.js ---------------------------

/** What the ball meets: { x, y, tx, ty (into the house), hw, roof: [[a, height], ...], sides }. x, y is the middle of the front edge. */
export function house({ x, y, angle }, w, deep, roof) {
  const [tx, ty] = [-Math.cos(angle), -Math.sin(angle)];
  const [front, ...rest] = blockSides(x, y, tx, ty, 0, deep, w / 2);
  return { x, y, tx, ty, hw: w / 2, deep, roof, sides: [front, { ...front }, ...rest], reach: Math.hypot(deep / 2, w / 2) + 1 }; // hitBlock() leaves the first one out
}
/** Its height so far behind the front edge, and how steeply it rises there. */
function under({ roof }, a) {
  let i = 1;
  while (i < roof.length - 1 && a > roof[i][0]) i++;
  const [[a0, h0], [a1, h1]] = [roof[i - 1], roof[i]];
  const s = (h1 - h0) / (a1 - a0);
  return a <= a0 ? [h0, 0] : a >= a1 ? [h1, 0] : [h0 + s * (a - a0), s];
}
const into = (b, H) => (b.x - H.x) * H.tx + (b.y - H.y) * H.ty;
const near = (b, H) => Math.hypot(b.x - H.x - (H.tx * H.deep) / 2, b.y - H.y - (H.ty * H.deep) / 2) < H.reach + b.r;
/** Over the roof, or no deeper in it than one step takes a fast ball. */
const over = (ph, b, high) => b.z - b.r > high - 0.3 - (1.2 * Math.hypot(b.vx, b.vy) + Math.abs(b.vz)) * ph.h && b.z - b.r > high - 1.2;
/** ground(): what comes down on the house rolls down its front, or off its back. */
export function roofOf(ph, H, b, g) {
  if (b.z - b.r < 1 || !near(b, H)) return;
  const lat = Math.abs((b.x - H.x) * H.ty - (b.y - H.y) * H.tx);
  const a = into(b, H);
  if (lat > H.hw || a < 0 || a > H.deep) return;
  const [high, slope] = under(H, a);
  if (!over(ph, b, high)) return;
  g.z = high;
  g.sx = slope * H.tx;
  g.sy = slope * H.ty;
}
/** collide(): its four sides. */
export function wallsOf(ph, it, H, b) {
  if (!near(b, H) || over(ph, b, under(H, into(b, H))[0])) return;
  const sp = hitBlock(ph, b, H.sides, ph.mats.plastic);
  if (sp > 0) ph.impact(b, 'wall', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
}
/** For check(): what is wrong with the place of a house. */
export function placed(L, d, w, deep) {
  const [x, y] = [d.x - deep * Math.cos(d.angle), d.y - deep * Math.sin(d.angle)];
  if (x < 0 || x > L.width || y < 0 || y > L.length) return [`its back is off the table, at ${x.toFixed(0)}, ${y.toFixed(0)}`];
  return [pocket(L, house(d, w, deep, ROOF).sides.slice(1))].filter(Boolean);
}
/** For check(): ids in `list` that nothing on the table has. */
export const strangers = (L, list) => {
  const all = new Set(Object.values(L).filter(Array.isArray).flatMap((l) => l.map((o) => o?.id)));
  return [].concat(list ?? []).filter((id) => !all.has(id)).map((id) => `there is no part "${id}" on the table that could set it off`);
};

// ---- the drums ---------------------------------------------------------------------

const USUAL = { angle: (3 * Math.PI) / 2, w: 11, faces: ['7', 'star', 'moon', 'heart', 'bolt', 'crown', 'sun', 'flake'], win: 0.12, reach: 0.25, mercy: 25, points: 5000, lie: false };
blocks('reels', USUAL, (d) => (d.lie ? [] : house(d, d.w, DEEP, ROOF).sides.slice(1)));

const mod = (i, n) => ((i % n) + n) % n;
/** A ball that somebody plays. */
export const live = (ph) => ph.inPlay - (ph.waiting ? 1 : 0) > 0;

/** Draw the result and set the drums going. */
function start(ph, it) {
  const n = it.cfg.faces.length;
  const pick = (but = -1) => { const k = Math.floor(ph.rand() * (but < 0 ? n : n - 1)); return but >= 0 && k >= but ? k + 1 : k; };
  const win = ph.rand() < it.win || it.dry >= it.cfg.mercy;
  const reach = win || ph.rand() < it.cfg.reach;
  const first = pick();
  const second = reach ? first : pick(first);
  it.queue--;
  it.run = { t: 0, win, reach, second: ph.rand() < 0.5, faces: [first, second, win ? first : reach ? -1 : pick()], hurry: it.queue > 1 ? 0.5 : 1, stopped: 0, told: false };
  for (const d of it.drums) Object.assign(d, { v: -4, fast: FAST / it.run.hurry, legs: null, caught: false, still: false });
  ph.tell(it, 'reels:spin', { waiting: it.queue });
}
/** When its brake comes on: the way a drum still has to go, in legs { to, v: how fast, soft: how gently it slows down, wait: s at its end }. */
function brake(it, k) {
  const d = it.drums[k];
  const { faces, reach, win, second } = it.run;
  const v = d.fast;
  const n = it.cfg.faces.length;
  const next = (face, from) => from + mod(face - from, n);
  if (k < 2 || !reach) return [{ to: next(faces[k], Math.ceil(d.a + 2.5)), v, soft: (0.5 * JERK) / it.run.hurry }];
  const goal = next(faces[0], Math.ceil(d.a + 6)); // the picture everybody waits for
  const creep = (to, wait) => [{ to: goal - 4, v, on: true }, { to, v: 3, soft: 0.6, wait }];
  if (win) return second ? [...creep(goal + 0.55, 0.4), { to: goal, v: 9, soft: 0.5 * JERK }] : creep(goal, 0);
  return second ? [...creep(goal, 0.45), { to: goal + 1, v: 2.2, soft: 3 }] : [...creep(goal - 0.42, 0.4), { to: goal - 1, v: 9, soft: 0.5 * JERK }];
}
/** One drum through one step. */
function turn(d, h) {
  if (d.still) return;
  const leg = d.legs?.[0];
  if (d.caught) { // the detent pulls it into place, and it rocks
    const off = leg.to - d.a;
    d.v += (GRIP * GRIP * off - 0.7 * GRIP * d.v) * h;
    d.a += d.v * h;
    if (Math.abs(off) < 0.003 && Math.abs(d.v) < 0.08) Object.assign(d, { a: leg.to, v: 0, still: true });
    return;
  }
  if (leg?.held > 0) { d.held = true; if ((leg.held -= h) <= 0) d.legs.shift(); return; }
  d.held = false;
  const left = leg ? leg.to - d.a : 1;
  const way = Math.sign(left) || 1;
  const want = way * (leg && !leg.on ? Math.min(leg.v, Math.sqrt(2 * leg.soft * Math.abs(left)) + 0.28) : d.fast);
  const most = (leg ? 2 * JERK : JERK) * h;
  d.v += Math.max(-most, Math.min(most, want - d.v));
  d.a += d.v * h;
  if (!leg) return;
  const last = d.legs.length === 1;
  if (last ? Math.abs(left) < 0.2 : (leg.to - d.a) * way <= 0) {
    if (last) d.caught = true;
    else if (leg.on) d.legs.shift();
    else { d.v = 0; leg.held = leg.wait; }
  }
}

export default {
  list: 'reels',
  defaults: USUAL,
  check(d, L) {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) return ['needs x and y'];
    const c = { ...this.defaults, ...d };
    const err = [];
    if (!(c.w >= 8 && c.w <= 16)) err.push('w must be between 8 and 16');
    if (!Array.isArray(c.faces) || c.faces.length < 5 || c.faces.length > 10 || new Set(c.faces.map(String)).size < c.faces.length) err.push('faces must be a list of 5 to 10 different pictures or numbers');
    for (const k of ['win', 'reach']) if (!(c[k] >= 0 && c[k] <= 1)) err.push(`${k} must be from 0 (never) to 1 (always)`);
    if (!(c.mercy >= 1)) err.push('mercy must be 1 or more');
    err.push(...strangers(L, c.spunBy));
    if ([].concat(c.spunBy).includes(d.id)) err.push('it cannot spin itself');
    if (err.length) return err;
    const r = ROUND * c.w;
    if (c.lie) return c.x < r || c.x > L.width - r || c.y < r || c.y > L.length - r ? ['its round glass reaches over the edge of the table'] : [];
    return placed(L, c, c.w, DEEP);
  },
  build(ph, it) {
    const { w, win, lie } = it.cfg;
    const n = it.cfg.faces.length;
    return {
      // a: how many pictures a drum has turned (a whole number: that picture is in the middle), v: its speed in pictures/s
      drums: [0, 1, 2].map((k) => ({ a: (k * 3) % n, v: 0, fast: FAST, legs: null, caught: false, still: true, held: false })),
      by: new Set([].concat(it.cfg.spunBy ?? [])), heard: new Map(),
      queue: 0, run: null, win, dry: 0, rest: 0, wonT: -9,
      house: lie ? null : house(it.cfg, w, DEEP, ROOF),
    };
  },
  set(ph, it, on, { spin = 0, win = null } = {}) {
    it.on = !!on;
    if (win != null) it.win = win;
    if (spin) it.queue = Math.min(WAIT, it.queue + spin);
    if (on && (spin || win != null)) return;
    it.win = it.cfg.win;
    it.queue = 0;
    if (!it.run) return;
    it.run = null; // whatever it was, it no longer counts: the drums drop into the nearest picture
    for (const d of it.drums) if (!d.still) Object.assign(d, { legs: [{ to: Math.ceil(d.a) }], v: Math.min(d.v, 4), caught: true });
  },
  hear(ph, it, name, e) {
    if (!it.on || !it.by.has(e.id) || !counts(name, e) || again(ph, it, e.id)) return;
    it.queue = Math.min(WAIT, it.queue + 1);
  },
  step(ph, it, h) {
    for (const d of it.drums) turn(d, h);
    const R = it.run;
    if (!R) {
      if (it.rest > 0) it.rest -= h;
      else if (it.queue && it.on && live(ph)) start(ph, it);
      return;
    }
    R.t += h;
    it.drums.forEach((d, k) => {
      if (!d.legs && R.t > STOPS[k] * R.hurry && (!k || it.drums[k - 1].caught)) d.legs = brake(it, k);
      if (!d.caught || R.stopped > k) return;
      R.stopped = k + 1;
      ph.tell(it, 'reels:stop', { reel: k, face: it.cfg.faces[mod(d.legs[0].to, it.cfg.faces.length)] });
      if (k === 1 && R.reach) ph.tell(it, 'reels:reach', { face: it.cfg.faces[R.faces[0]] });
    });
    if (R.stopped < 3 || !it.drums[2].still || !live(ph)) return;
    it.run = null;
    it.dry = R.win ? 0 : it.dry + 1;
    it.rest = R.win ? PARTY : 0.35;
    if (R.win) it.wonT = ph.time;
    if (R.win) ph.tell(it, 'reels:win', { face: it.cfg.faces[R.faces[0]] });
    else ph.tell(it, 'reels:miss', { reach: R.reach });
  },
  ground(ph, it, b, g) { if (it.house) roofOf(ph, it.house, b, g); },
  collide(ph, it, b) { if (it.house) wallsOf(ph, it, it.house, b); },
  cut: (it) => (it.cfg.lie ? { x: it.cfg.x, y: it.cfg.y, r: ROUND * it.cfg.w - 0.35 } : null),
  hum: (it) => 0.1 * it.drums.filter((d) => Math.abs(d.v) > 1).length,
  score: {
    'reels:reach': () => ({ say: 'TWO ALIKE' }),
    'reels:win': (e) => ({ points: e.item.cfg.prizes?.[e.face] ?? e.item.cfg.points, say: 'THREE ALIKE' }),
  },
  sound: {
    'reels:spin': (e, play, pan) => play('reelsSpin', { pan: pan(e.x) }),
    'reels:stop': (e, play, pan) => play('reelsStop', { reel: e.reel, slot: `reel${e.reel}`, pan: pan(e.x) }),
    'reels:reach': (e, play, pan) => play('reelsReach', { pan: pan(e.x) }),
    'reels:win': (e, play, pan) => play('reelsWin', { pan: pan(e.x) }),
    'reels:miss': (e, play, pan) => { if (e.reach) play('reelsMiss', { pan: pan(e.x) }); },
  },
  voices: {
    // a lever, and three drums that get going one after the other
    reelsSpin: (a) => {
      a.coil({ gain: 0.3, f: 150, dur: 0.09, clack: 1300, buzz: 0.02 });
      for (let i = 0; i < 3; i++) a.noise({ f: 480, f2: 1100, q: 1.5, dur: 0.24, gain: 0.22, a: 0.08, t: 0.05 + i * 0.05, body: 0.5 });
      for (let i = 0; i < 12; i++) a.noise({ f: 1900 + 300 * (i % 3), q: 5, dur: 0.01, gain: 0.2 * (1 - i / 14), t: 0.08 + 0.045 * i });
    },
    // a brake shoe and a heavy drum that rocks into place, one note higher each time
    reelsStop: (a, p) => {
      a.tone({ f: 170, f2: 95, dur: 0.12, gain: 0.5, body: 0.9 });
      a.noise({ f: 900, q: 1.4, dur: 0.035, gain: 0.8, body: 0.5 });
      a.noise({ f: 1700, q: 3, dur: 0.016, gain: 0.3, t: 0.07 });
      a.ring({ f: a.chord((p.reel || 0) + 1, 1), gain: 0.06, dur: 0.35, ratios: [1, 2.76, 5.4] });
    },
    // the breath is held: a low heart that beats faster, and a shimmer that climbs over it
    reelsReach: (a) => {
      for (let i = 0, t = 0.1; i < 9; i++, t += 0.46 - 0.028 * i) {
        a.tone({ f: 86, f2: 54, dur: 0.16, gain: 0.34 + 0.02 * i, t, body: 0.8 });
        a.tone({ f: 172, f2: 110, dur: 0.07, gain: 0.16, t: t + 0.14, body: 0.6 });
      }
      a.noise({ f: 700, f2: 4200, q: 3, dur: 3.2, a: 2.6, gain: 0.05 });
      for (const [i, oct] of [[1, 1], [2, 1]]) a.tone({ type: 'triangle', f: a.chord(i, oct), dur: 3.3, a: 2.4, gain: 0.05, curve: 'lin' });
    },
    reelsWin: (a) => {
      for (let i = 0; i < 9; i++) a.bell({ f: a.chord(i, 1), gain: 0.1, dur: 0.7, t: a.step(i, 0.075), ratios: [1, 2.01, 3.98] });
      for (let i = 0; i < 3; i++) a.tone({ type: 'triangle', f: a.chord(i, 0), dur: 1.4, gain: 0.12, t: 0.68, a: 0.01 });
      for (let i = 0; i < 10; i++) a.ring({ f: a.chord(6 + (i % 3), 1), gain: 0.03, dur: 0.4, t: 0.7 + i * 0.09 });
    },
    // two notes down: next time
    reelsMiss: (a) => [2, 0].forEach((n, i) => a.tone({ type: 'triangle', f: a.note(n), f2: a.note(n) * 0.97, dur: 0.22, gain: 0.16, t: i * 0.16 })),
  },
};

// ---- parts that hear others, also used by races.js -----------------------------------

const PLAIN = new Set(['bumper', 'sling', 'standup', 'drop', 'rollover', 'spinner', 'kicker', 'hole', 'bash', 'ramp', 'tunnel', 'magnet']);
const PHASE = { ramp: 'exit', tunnel: 'exit', magnet: 'grab' };
/** Is this event a shot that was made? Not a bounce, not a ball on its way in or thrown out again. */
export const counts = (name, e) => (PLAIN.has(name) ? !PHASE[name] || e.phase === PHASE[name] : !!e.item?.el.score?.[name] && !/^(enter|fail|off|release|leave)$/.test(e.phase));
/** Has this part been hit just now already? One hit can send several events. */
export function again(ph, it, id) {
  const was = it.heard.get(id) ?? -9;
  if (ph.time - was < 0.12) return true;
  it.heard.set(id, ph.time);
  return false;
}
