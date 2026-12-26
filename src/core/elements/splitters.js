// Splitter: a blade that stands in the way, its edge towards where the balls come from. A ball that runs onto the edge is cut in
// two: two balls of quicksilver, each with half of what the one was made of, that leave to either side. Cut again they are
// quarters, then eighths. Two pieces that touch flow together again, and once a whole ball is together it is steel as before.
//   { id, x, y, angleDeg: 270, len: 3.2, w: 1.4, least: 0.5, most: 8, of: 'mercury', speed: 70, fan: 0.6, refill: 5, on: true, points: 500 }
//     x, y: the point of its edge. angleDeg: where the edge looks, 270 is down the table, at the flippers
//     len: from the edge to its back. w: how wide the back is
//     least: nothing is cut that would come out smaller than this, in ordinary balls across (0.5: eighths are the smallest)
//     most: so many balls at a time, and no more. of: what the pieces are made of, see `matter` in physics-config.js
//     speed: cm/s, a slower ball bounces off the edge. fan: how far apart the halves leave, in radians to either side
//     refill: after so many seconds alone, the last piece is topped up to a whole ball. 0: never
//     Off, it is a wedge of steel and cuts nothing; what is in pieces still flows together.
// A piece that goes down the drain while others are in play is just gone: no ball is lost by it, and none is given back.
// ball.vol says how much of a whole ball a piece is: 0.5, 0.25, 0.125. vol(ball) is 1 for every other ball.
// Events: 'splitter' { phase: 'cut', ball, other, size, parts } | { phase: 'join', ball, size, parts } | { phase: 'whole', ball, parts }
//                    | { phase: 'spill', ball, size, parts } | { phase: 'refill', ball }       parts: how many pieces there are now
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { resolvePhysics } from '../physics-config.js';
import { within } from './bowls.js';
import { above } from './captives.js';

const HIGH = 3.4; // cm: a ball in the air passes over it
const EDGE = 0.2; // cm: how round the edge is
const APART = 0.45; // s: for so long two fresh halves keep to themselves
const AIM = 0.8; // of the ball's radius: further off the middle it is a glancing blow, and nothing is cut

/** How much of a whole ball this one is. */
export const vol = (b) => b.vol ?? 1;
/** How many times as big as an ordinary ball one of that volume is. */
export const sizeOf = (v) => Math.max(0.5, Math.min(2.2, Math.cbrt(v)));
const loose = (b) => !b.ride && !b.held;

export default {
  list: 'splitters',
  defaults: { angle: -Math.PI / 2, len: 3.2, w: 1.4, least: 0.5, most: 8, of: 'mercury', speed: 70, fan: 0.6, refill: 5, on: true },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y'];
    const err = within(c, { len: [2, 8], w: [0.8, 4], least: [0.5, 1], most: [2, 8], speed: [20, 300], fan: [0.25, 1.2], refill: [0, 60] });
    const known = Object.keys(resolvePhysics(L).matter);
    if (!known.includes(c.of)) err.push(`\`of\` must be one of ${known.join(', ')}`);
    if (c.of === 'steel') err.push('`of` must not be steel: pieces of it would never flow together');
    return err;
  },
  build(ph, { cfg }) {
    const [dx, dy] = [Math.cos(cfg.angle), Math.sin(cfg.angle)];
    const [hx, hy] = [cfg.x - cfg.len * dx, cfg.y - cfg.len * dy];
    return { dx, dy, back: [[hx - (dy * cfg.w) / 2, hy + (dx * cfg.w) / 2], [hx + (dy * cfg.w) / 2, hy - (dx * cfg.w) / 2]], alone: 0, cutT: -9, pair: null, joins: [] }; // joins: [{ x, y, t, r }], for the picture
  },
  fresh(ph, it) {
    it.on = it.cfg.on;
    it.alone = 0;
  },
  /** The pieces on the table: balls made of what this blade makes. */
  pieces: (ph, it) => ph.balls.filter((b) => b.of === it.cfg.of && vol(b) < 1),

  step(ph, it, h) {
    if (it !== ph.el.splitters[0]) return; // one of them looks after all the pieces
    const { of, refill } = it.cfg;
    const bs = ph.balls;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      if (a.of !== of || !loose(a) || a.apart > ph.time) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const c = bs[j];
        if (c.of !== of || !loose(c) || c.apart > ph.time) continue;
        const reach = a.r + c.r + 0.03;
        if (Math.abs(a.x - c.x) > reach || Math.abs(a.y - c.y) > reach || Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) > reach) continue;
        this.join(ph, it, a, c);
        return;
      }
    }
    // the last piece on the table gets what it lacks from the machine
    const last = refill > 0 && bs.length === 1 && bs[0].of === of && vol(bs[0]) < 1 && loose(bs[0]) ? bs[0] : null;
    it.alone = last ? it.alone + h : 0;
    if (!last || it.alone < refill) return;
    it.alone = 0;
    this.heal(ph, last);
    ph.tell(it, 'splitter', { phase: 'refill', ball: last, parts: 0, x: last.x, y: last.y });
  },
  /** A whole ball again, and of steel. */
  heal(ph, b) {
    b.vol = undefined;
    ph.change(b, {}, 0.5);
  },
  /** Two pieces become one: it is where their common weight was, and goes on as that did. */
  join(ph, it, a, c) {
    const [k, g] = vol(a) >= vol(c) ? [a, c] : [c, a];
    const m = k.m + g.m || 1;
    for (const n of ['x', 'y', 'vx', 'vy', 'ux', 'uy']) k[n] = (k[n] * k.m + g[n] * g.m) / m;
    k.vol = vol(k) + vol(g);
    ph.removeBall(g, 'joined');
    const whole = k.vol > 1 - 1e-6;
    if (whole) this.heal(ph, k);
    else ph.change(k, { size: sizeOf(k.vol), of: it.cfg.of }, 0.25);
    it.joins.push({ x: k.x, y: k.y, t: ph.time, r: ph.r * sizeOf(whole ? 1 : k.vol) });
    if (it.joins.length > 6) it.joins.shift();
    ph.tell(it, 'splitter', { phase: whole ? 'whole' : 'join', ball: k, size: sizeOf(whole ? 1 : k.vol), parts: this.pieces(ph, it).length, x: k.x, y: k.y });
  },

  collide(ph, it, b) {
    if (above(b, HIGH)) return;
    const c = it.cfg;
    const [rx, ry] = [b.x - c.x, b.y - c.y];
    if (Math.abs(rx) > c.len + c.w + b.r || Math.abs(ry) > c.len + c.w + b.r) return;
    const ahead = rx * it.dx + ry * it.dy; // in front of the edge
    const side = ry * it.dx - rx * it.dy;
    const v = -(b.vx * it.dx + b.vy * it.dy); // how fast it runs onto it
    const half = vol(b) / 2;
    if (it.on && it.cool <= 0 && ahead > 0 && Math.hypot(rx, ry) < b.r + EDGE && Math.abs(side) < AIM * b.r && v >= c.speed && !(b.shooter && b.x > ph.plunger.x0)
      && sizeOf(half) >= c.least - 1e-6 && Math.cbrt(half) >= 0.5 - 1e-6 && ph.balls.length < c.most) {
      this.halve(ph, it, b, Math.hypot(b.vx, b.vy));
      return;
    }
    const m = ph.mats.metal;
    let sp = ph.round(b, c.x, c.y, EDGE, m);
    for (const [x, y] of it.back) sp = Math.max(sp, ph.seg(b, c.x, c.y, x, y, m));
    sp = Math.max(sp, ph.seg(b, it.back[0][0], it.back[0][1], it.back[1][0], it.back[1][1], m));
    if (sp > 0) ph.impact(b, 'wall', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  /** One ball becomes two, half as heavy each, that go on to the left and to the right of the blade. */
  halve(ph, it, b, sp) {
    const c = it.cfg;
    const v = vol(b) / 2;
    const size = sizeOf(v);
    const r = ph.r * size;
    const out = Math.max(60, 0.85 * sp);
    const [co, si] = [Math.cos(c.fan), Math.sin(c.fan)];
    const other = ph.spawnBall(b.x, b.y);
    other.t = b.t;
    for (const [o, s] of [[b, 1], [other, -1]]) {
      o.vol = v;
      ph.change(o, { size, of: c.of }, 0);
      o.r = o.goal; // at once: where one ball was there is no room for two
      o.m = o.matter.density * pow(size, 3);
      o.x = c.x + s * -it.dy * (r + EDGE + 0.06) + it.dx * 0.1;
      o.y = c.y + s * it.dx * (r + EDGE + 0.06) + it.dy * 0.1;
      o.z = r;
      o.vx = o.ux = out * (-it.dx * co - s * it.dy * si);
      o.vy = o.uy = out * (-it.dy * co + s * it.dx * si);
      o.vz = o.wz = 0;
      o.bat = null;
      o.apart = ph.time + APART;
    }
    it.cool = 0.06;
    it.hitT = it.cutT = ph.time;
    it.pair = [b, other]; // for the picture: quicksilver draws a thread before it parts
    it.alone = 0;
    ph.tell(it, 'splitter', { phase: 'cut', ball: b, other, size, speed: sp, parts: this.pieces(ph, it).length, x: c.x, y: c.y });
  },
  /** A piece is on its way down the drain. While anything else is in play it is only spilt: nobody loses a ball by it. */
  lost(ph, it, b) {
    if (it !== ph.el.splitters[0] || b.of !== it.cfg.of || vol(b) >= 1) return false;
    if (!ph.balls.some((o) => o !== b && !o.held?.el?.keeps)) return false;
    ph.removeBall(b, 'spilt');
    ph.tell(it, 'splitter', { phase: 'spill', ball: b, size: sizeOf(vol(b)), parts: this.pieces(ph, it).length, x: b.x, y: b.y });
    return true;
  },
  score: { splitter: (e) => ({ cut: e.def.points ?? 500, join: 250, whole: 2500 }[e.phase] || 0) },
  sound: {
    splitter: (e, play, pan) => play({ cut: 'splitCut', join: 'splitJoin', whole: 'splitWhole', spill: 'splitSpill', refill: 'splitWhole' }[e.phase], { size: e.size ?? 1, soft: e.phase === 'refill', pan: pan(e.x) }),
  },
  voices: {
    // the blade sings, and two drops fall off it
    splitCut: (a, p = {}) => {
      const k = 1 / Math.max(0.5, p.size ?? 0.8);
      a.tone({ type: 'triangle', f: 2100 * k, f2: 2900 * k, dur: 0.32, gain: 0.16 });
      a.noise({ f: 5200, f2: 2400, q: 4, dur: 0.07, gain: 0.34 });
      a.tone({ type: 'sine', f: 520 * k, f2: 860 * k, dur: 0.09, gain: 0.22, t: 0.03 });
      a.tone({ type: 'sine', f: 610 * k, f2: 980 * k, dur: 0.09, gain: 0.2, t: 0.075 });
    },
    // two drops become one: a gulp, lower the bigger it gets
    splitJoin: (a, p = {}) => {
      const k = 1 / Math.max(0.5, p.size ?? 0.8);
      a.tone({ type: 'sine', f: 760 * k, f2: 300 * k, dur: 0.16, gain: 0.3 });
      a.tone({ type: 'triangle', f: 380 * k, f2: 470 * k, dur: 0.12, gain: 0.16, t: 0.1 });
    },
    // a whole ball again; `soft`: it was only topped up
    splitWhole: (a, { soft = false } = {}) => {
      a.tone({ type: 'sine', f: 640, f2: 210, dur: 0.22, gain: soft ? 0.16 : 0.3 });
      for (let i = 0; i < (soft ? 2 : 3); i++) a.tone({ type: 'triangle', f: 660 * pow(1.26, i), dur: 0.22, gain: 0.15, t: 0.14 + i * 0.07 });
    },
    splitSpill: (a, p = {}) => {
      a.tone({ type: 'sine', f: 900 / Math.max(0.5, p.size ?? 0.6), f2: 240, dur: 0.14, gain: 0.2 });
      a.noise({ f: 1400, f2: 500, q: 1.5, dur: 0.1, gain: 0.16, t: 0.04 });
    },
  },
};
