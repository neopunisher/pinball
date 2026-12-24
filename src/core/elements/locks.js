// Ball lock: a lane that keeps the balls shot into it, in plain sight, until the rules let them all go. A multiball with
// real balls. A lock that is off or full hands the ball straight back: it runs through, or takes its place at the end of
// the queue and the front one goes.
//   { id, x, y, r: 2, path: [[x, y], ...], size: 3, on: false, exit: { angleDeg: 270, speed: 120 }, every: 0.7, points: 1000 }
//     x, y, r: its mouth, r: 1 to 4. A ball faster than 260 cm/s gets in only if it goes the lane's way. Its lamp lies
//     before it: keep 4.4 cm clear of other lamps. path: two points or more, where kept balls roll to, down the table all
//     the way and long enough for `size` balls (1 to 6, 2.7 cm each); the last one is the front of the queue, where they
//     come out again.
//     The lane is 3.8 cm wide: beside a wall put its middle 1.9 to 2 cm from it, or 4.7 and more, so that no ball is caught
//     there. every: seconds between two balls let go. on: lit, it keeps the next ball
// ph.setPart(id, true) lights it. ph.setPart(id, false, { release: true }) lets them all go, { release: 1 } just one.
// Events: 'lock' { phase: 'keep' | 'pass' | 'release', ball, n: how many it holds now }
import { samplePath } from '../path.js';
import { between, nook, over, roof } from './kickbacks.js';

export const LANE = { rail: 1.72, wire: 0.17, tall: 2.9, cup: 1.6 }; // cm: from the middle to its rails, half as thick as these, the clear cover over it, and how far before the front the cup begins that sinks to let a ball go
const WIDE = LANE.rail + LANE.wire; // from the middle to the outside, and to the edge of the cover
const FAST = 260; // cm/s
const DRAG = 0.4; // per second, along the rails
const REST = 0.15; // s a ball lies in the cup before that opens
const N = { d: 0, x: 0, y: 0, at: 0, end: 0 };
const A = {};
const B = {};

/** The point of the lane nearest to (x, y), up to its piece `to`. N.at: in which piece. N.end: -1 before it starts, 1 past the end. */
function nearest(it, x, y, to) {
  const P = it.line;
  let best = Infinity;
  for (let i = 0; i < to; i++) {
    const ax = P[2 * i];
    const ay = P[2 * i + 1];
    const dx = P[2 * i + 2] - ax;
    const dy = P[2 * i + 3] - ay;
    const u = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
    const t = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = ax + dx * t;
    const py = ay + dy * t;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py);
    if (d2 >= best) continue;
    best = d2;
    N.x = px;
    N.y = py;
    N.at = i + t;
    N.end = i === 0 && u < 0 ? -1 : i === to - 1 && u > 1 ? 1 : 0;
  }
  N.d = Math.sqrt(best);
}
const far = (it, b) => b.x + b.r < it.box[0] || b.x - b.r > it.box[2] || b.y + b.r < it.box[1] || b.y - b.r > it.box[3];
const kept = (it) => { let n = 0; for (const b of it.queue) if (b.held === it) n++; return n; };
/** The front balls are to go: from now on they count as in play again. */
function letOut(it, n) {
  for (const b of it.queue) if (b.held === it && n-- > 0) b.held = it.through;
}
/** A loose ball where the cup comes up, or in the lane behind it, has to roll away first. */
function covered(ph, it) {
  for (const b of ph.balls) {
    if (b.held || b.ride || far(it, b)) continue;
    if (Math.hypot(b.x - it.end.x, b.y - it.end.y) < WIDE + b.r) return true;
    nearest(it, b.x, b.y, it.fixed);
    if (!N.end && N.d < LANE.rail) return true;
  }
  return false;
}
/** The lane takes a ball in at arc length s, `off` cm beside its middle. */
function take(ph, it, b, s, off, v) {
  const keep = it.on && kept(it) < it.cfg.size;
  const { x, y } = b;
  ph.grab(it, b, x, y);
  it.held = null; // it holds more than one
  b.lane = { s, was: s, v: Math.max(0, Math.min(160, v)), off, rest: 0, pass: false };
  let i = it.queue.length;
  while (i && it.queue[i - 1].lane.s < s) i--;
  it.queue.splice(i, 0, b);
  if (!keep) {
    letOut(it, 1);
    it.queue.find((o) => o.held === it.through && !o.lane.pass).lane.pass = true;
  }
  ph.tell(it, 'lock', { phase: keep ? 'keep' : 'pass', ball: b, n: kept(it) });
  return true;
}
/** The two rails, where they begin or end. */
function tips(ph, b, p, mat) {
  let sp = -1;
  for (let side = -1; side <= 1; side += 2) sp = Math.max(sp, ph.round(b, p.x - side * p.ty * LANE.rail, p.y + side * p.tx * LANE.rail, LANE.wire, mat));
  return sp;
}

export default {
  list: 'locks',
  keeps: true,
  defaults: { r: 2, size: 3, on: false, every: 0.7, points: 1000 },
  check(d, L) {
    if (![d.x, d.y].every(Number.isFinite) || !d.path?.length) return ['needs x, y and a path'];
    const err = [];
    const { r, size, every } = { ...this.defaults, ...d };
    if (!(r >= 1 && r <= 4)) err.push('r must be between 1 and 4');
    if (!(size >= 1 && size <= 6 && Number.isInteger(size))) err.push('size must be 1 to 6');
    if (!(every >= 0)) err.push('every must be 0 or more');
    const path = samplePath([[d.x, d.y], ...d.path]);
    const need = Math.max(size * 2.7, r + 0.3 + LANE.cup + 1);
    if (path.length < need) err.push(`the path is ${path.length.toFixed(1)} cm long, ${size} balls and its mouth need ${need.toFixed(1)}`);
    if (path.pts.some((p, i) => i && path.pts[i - 1][1] - p[1] < 0.1 * (path.s[i] - path.s[i - 1]))) err.push('the path has to go down the table all the way, 6 degrees or steeper, or a ball stops half way');
    const end = path.at(path.length);
    const out = d.exit?.angle ?? -Math.PI / 2;
    if (Math.cos(out) * end.tx + Math.sin(out) * end.ty < 0) err.push('exit.angleDeg points back into the lane');
    if (err.length) return err;
    const lane = Array.from({ length: 25 }, (_, i) => path.at(r + 0.3 + ((path.length - r - 0.3) * i) / 24, {}));
    const edges = [-WIDE, WIDE].map((off) => lane.map((p) => [p.x - p.ty * off, p.y + p.tx * off]));
    const w = edges.flatMap((e) => e.map((p, i) => i && between(L, e[i - 1], p))).find(Boolean) || between(L, [d.x, d.y], [end.x, end.y]);
    if (w) err.push(`its lane runs into wall "${w.id}": it is ${(2 * WIDE).toFixed(1)} cm wide`);
    const trap = nook(L, [lane.map((p) => [p.x, p.y, WIDE])], (x, y) => Math.hypot(x - d.x, y - d.y) < r);
    if (trap) err.push(trap);
    return err;
  },
  build(ph, it) {
    const { x, y } = it.def;
    const path = samplePath([[x, y], ...it.def.path]);
    const from = it.cfg.r + 0.3; // the rails begin clear of the mouth
    const to = path.length - LANE.cup;
    const line = [];
    const n = Math.ceil((to - from) / 0.6);
    for (let i = 0; i <= n; i++) { const p = path.at(from + ((to - from) * i) / n); line.push(p.x, p.y); }
    for (let i = 1; i <= 3; i++) { const p = path.at(to + (LANE.cup * i) / 3); line.push(p.x, p.y); }
    const wide = WIDE + 0.1;
    const xs = line.filter((v, i) => i % 2 === 0);
    const ys = line.filter((v, i) => i % 2);
    const queue = []; // the balls in the lane, front one first
    const it2 = {
      path,
      line, // the middle of the lane: `fixed` pieces between rails, then the cup
      fixed: n,
      all: n + 3,
      box: [Math.min(...xs) - wide, Math.min(...ys) - wide, Math.max(...xs) + wide, Math.max(...ys) + wide],
      way: path.at(0),
      start: path.at(from),
      stop: path.at(to),
      end: path.at(path.length),
      exit: { angle: -Math.PI / 2, speed: 120, ...it.cfg.exit },
      queue,
      g: ph.g, // the lane runs down to its front, however gravity is bent
      cup: 1, // how far the cup stands up, 0..1
      open: false,
      next: 0, // when the next ball may go
    };
    // the lane keeps some balls out of play and has others on their way out: these are held by this stand-in
    it2.through = { def: it.def, queue, timer: 0, el: { held: (p, k, b, h) => it.el.held(p, it, b, h) } };
    return it2;
  },
  step(ph, it, h) {
    const q = it.queue;
    const S = it.path.length;
    for (let i = 0; i < q.length; i++) {
      const c = q[i].lane;
      it.path.at(c.s, A);
      c.v += (-it.g * A.ty - DRAG * c.v) * h;
      c.s += c.v * h;
      if (!i) {
        if (c.s < S) continue;
        ph.impact(q[i], 'wall', 'rubber', c.v, it.end.x, it.end.y, { id: it.def.id });
        c.s = S;
        c.v = 0;
        c.rest += h;
        continue;
      }
      const c0 = q[i - 1].lane;
      it.path.at(c.s, A);
      it.path.at(c0.s, B);
      const deep = q[i].r + q[i - 1].r - Math.hypot(B.x - A.x, B.y - A.y) + Math.min(0, c.s); // one that does not fit in stands before the mouth
      if (deep <= 0) continue;
      c.s -= deep;
      const dv = c.v - c0.v;
      if (dv <= 0) continue;
      ph.impact(q[i], 'ball', 'metal', dv, (A.x + B.x) / 2, (A.y + B.y) / 2, { other: q[i - 1] });
      const j = 0.5 * (dv < ph.cfg.deadSpeed ? 1 : 1.7) * dv;
      c.v -= j;
      c0.v += j;
    }
    const b = q[0];
    if (it.extra > 0) it.extra -= h; // a scene on the display holds them a little longer
    else if (b && b.held === it.through && b.lane.rest > REST && ph.time >= it.next) it.open = true;
    if (it.open && it.cup === 1) it.next = ph.time + it.cfg.every;
    if (it.open) it.cup = Math.max(0, it.cup - 20 * h);
    else if (it.cup < 1 && (it.cup > 0.3 || !covered(ph, it))) it.cup = Math.min(1, it.cup + 12 * h);
    if (!it.open || it.cup > 0) return;
    it.open = false;
    if (b?.held !== it.through) return; // taken away in the last moment
    const v = ph.coil(it.exit.speed);
    const passed = b.lane.pass;
    b.lane = null;
    ph.letGo(b, Math.cos(it.exit.angle) * v, Math.sin(it.exit.angle) * v);
    if (!passed) ph.tell(it, 'lock', { phase: 'release', ball: b, n: q.length });
  },
  held(ph, it, b, h) {
    const c = b.lane;
    // it came in a little beside the middle: that evens out before the rails begin
    const left = it.cfg.r + 0.3 - c.s;
    const gone = left > 0 ? Math.max(0, c.s - c.was) / left : 20 * h; // pushed back up by the others, it stays as far beside it
    c.off *= Math.max(0, 1 - gone);
    c.was = c.s;
    const p = it.path.at(c.s, A);
    const back = Math.min(0, c.s);
    b.x = p.x + p.tx * back - p.ty * c.off;
    b.y = p.y + p.ty * back + p.tx * c.off;
    b.z = b.r; // it may be on its way to another size
    b.vx = b.ux = p.tx * c.v;
    b.vy = b.uy = p.ty * c.v;
  },
  ground(ph, it, b, g) { // a ball in the air comes down on the clear cover and rolls off
    if (b.z - b.r < 0.5 || far(it, b)) return;
    nearest(it, b.x, b.y, it.all);
    if (N.d < WIDE + b.r) roof(b, g, LANE.tall, Math.max(0, N.d - WIDE), N.d > WIDE ? b.x - N.x : 0, N.d > WIDE ? b.y - N.y : 0);
  },
  collide(ph, it, b) {
    if (far(it, b)) return;
    const up = it.cup > 0.3;
    nearest(it, b.x, b.y, up ? it.all : it.fixed);
    if (N.d > WIDE + b.r || over(b, LANE.tall, Math.max(0, N.d - WIDE))) return;
    const steel = ph.mats.metal;
    let sp;
    if (N.end < 0) sp = tips(ph, b, it.start, steel);
    else if (N.end && !up) sp = tips(ph, b, it.stop, steel);
    else {
      const k = N.d > 1e-6 ? LANE.rail / N.d : 0;
      sp = ph.round(b, N.x + (b.x - N.x) * k, N.y + (b.y - N.y) * k, LANE.wire, steel);
    }
    if (sp > 0) ph.impact(b, 'wall', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  sense(ph, it, b) {
    if (b.z - b.r > 0.6) return false;
    const dx = b.x - it.def.x;
    const dy = b.y - it.def.y;
    const { tx, ty } = it.way;
    const v = b.vx * tx + b.vy * ty;
    if (dx * dx + dy * dy < it.cfg.r * it.cfg.r) {
      const sp = Math.hypot(b.vx, b.vy);
      const s = dx * tx + dy * ty;
      if (sp > FAST && v < 0.7 * sp) return false; // too fast across the mouth: it skips over
      if (it.queue.length && it.queue.at(-1).lane.s < s + 1.8 * ph.r) return false; // no room yet, it bounces off the last one
      return take(ph, it, b, s, dy * tx - dx * ty, v);
    }
    // one that has slipped in between the rails some other way would never get out of the closed lane
    if (it.cup < 1 || far(it, b)) return false;
    nearest(it, b.x, b.y, it.all);
    if (N.end || N.d > LANE.rail - 1) return false;
    const n = it.fixed;
    const to = it.path.length - LANE.cup;
    const from = it.cfg.r + 0.3;
    const p = it.path.at(N.at < n ? from + ((to - from) * N.at) / n : to + (LANE.cup * (N.at - n)) / 3, A);
    return take(ph, it, b, it.path.s[p.i] + Math.hypot(p.x - it.path.pts[p.i][0], p.y - it.path.pts[p.i][1]), (b.y - p.y) * p.tx - (b.x - p.x) * p.ty, b.vx * p.tx + b.vy * p.ty);
  },
  set(ph, it, on, { release } = {}) {
    it.on = !!on;
    if (release) letOut(it, release === true ? Infinity : release);
  },
  score: { lock: (e) => (e.phase === 'keep' ? { points: e.item.cfg.points, say: `BALL ${e.n} LOCKED` } : 0) },
  sound: { lock: (e, play, pan) => play({ keep: 'lockKeep', pass: 'lockPass', release: 'lockRelease' }[e.phase], { n: e.n, pan: pan(e.x) }) },
  voices: {
    // the ball chatters down between the rails, a latch falls, and a bell counts it, higher for every one
    lockKeep: (a, p) => {
      for (let i = 0; i < 4; i++) a.noise({ dur: 0.016, gain: 0.4 - i * 0.05, f: 2900 - i * 240, q: 3, t: i * 0.055 });
      a.noise({ dur: 0.03, gain: 0.35, f: 1300, q: 2, t: 0.25, body: 0.7 });
      a.bell({ f: a.note(2 * (p.n ?? 1), 1), gain: 0.13, dur: 0.9, t: 0.27 });
    },
    // it only runs through: the chatter, and nothing falls shut behind it
    lockPass: (a) => {
      for (let i = 0; i < 5; i++) a.noise({ dur: 0.02, gain: 0.5 - i * 0.06, f: 2500 + i * 170, q: 2.5, t: i * 0.05, body: 0.3 });
      a.ring({ f: 2350, gain: 0.07, dur: 0.3 });
    },
    // the cup drops out of the way and the ball is pushed off
    lockRelease: (a) => {
      a.coil({ gain: 0.42, f: 128, dur: 0.09, clack: 1650, buzz: 0.02 });
      a.noise({ dur: 0.05, gain: 0.3, type: 'lowpass', f: 800, t: 0.035, body: 0.8 });
      a.ring({ f: 1750, gain: 0.06, dur: 0.3, t: 0.05 });
    },
  },
};
