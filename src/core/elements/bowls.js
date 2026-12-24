// Bowl: a dish the ball runs round and round in, down its wall, into the hole in the middle.
//   { id, x, y, r: 8, depth: 4, hole: 1.9, to: 'ramp id', eject: { angleDeg: 270, speed: 110 }, hold: 0.8, points: 1500 }
//     to: the tunnel (or ramp) it feeds, which begins under it. Without it the ball waits `hold` s, then a coil throws it out
//     over the rim by `eject`: at 70 cm/s it just clears the rim, at 110 it lands some 8 cm beyond it, at 150 some 20 cm
// It is open on all sides and hangs level in the sloping table: under the rim a straight wall, then a funnel. The deeper it
// is, the livelier the ball. Aimed 2 cm or more beside the middle a ball goes round 4 to 7 times, aimed straight at the
// middle it drops at once. What has dropped below the rim stays in, but a very fast ball skips across to the other side.
// A ball that comes straight back from its own eject, without having met a flipper, is thrown out a little elsewhere each time.
// Events: 'bowl' { phase: 'enter' | 'drop', ball, turns: how often it went round }     'eject' { ball }: thrown out again
import { bounceOf } from '../physics-config.js';

const BELOW = 0.2; // cm: even at the lowest side of the wall the middle of the ball stays this far below the rim
const YIELD = 0.6; // the dish is thin and sits on rubber: it swallows this much of a fall
export const DRAG = 0.5; // 1/s: what a ball loses on its way round
export const CUP = 1.1; // cm: how deep a ball sits in the hole before it is thrown out
export const LIFT = 0.07; // s: the stroke of the kicker
const CAUGHT = 0.1; // s below the rim: by then it can no longer bounce out
const HAIR = 0.03; // cm: where a ball just about squeezes through, the next one sticks
const EJECT = { angle: -Math.PI / 2, speed: 110 };
const AGAIN = 0.4; // rad to either side, more with every time that a ball comes straight back

/** The funnel: how much wall it takes to keep the ball in, and how steep (k / q at q cm from the middle) the rest can be. */
function funnel(c, r, tilt) {
  const lean = Math.tan(tilt); // against the playfield, a level dish drops by this much per cm up the table
  const q = c.r - r; // where the middle of the ball is when it runs along the wall
  return { lean, k: (c.depth - r - BELOW - lean * q) / Math.log(q / c.hole) };
}
/** Height of the dish at q cm from the middle, dy of it up the table. */
export const dish = (it, q, dy) => it.k * Math.log(q / it.cfg.hole) - it.cfg.depth - it.lean * dy;

// ---- also used by the other parts that change a ball's way -------------------

/** A limit as a complaint names it, rounded so that whoever takes it at its word gets it right. */
export const least = (v, digits = 1) => (Math.ceil(v * 10 ** digits - 1e-6) / 10 ** digits).toFixed(digits);
export const most = (v, digits = 1) => (Math.floor(v * 10 ** digits + 1e-6) / 10 ** digits).toFixed(digits);
/** What is wrong with the numbers of a part. ranges: { name: [least, most] } */
export const within = (c, ranges) => Object.entries(ranges).filter(([k, [lo, hi]]) => !(typeof c[k] === 'number' && c[k] >= lo && c[k] <= hi)).map(([k, [lo, hi]]) => `${k} must be between ${lo} and ${hi}`);
/** Is it a list of at least n points [x, y]? */
export const points = (list, n) => Array.isArray(list) && list.length >= n && list.every((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]));

/** The ball is `deep` cm into something that faces (nx, ny, nz): it is pushed out and bounces off. */
export function bump(ph, it, b, nx, ny, nz, deep, m = ph.mats.metal) {
  b.x += nx * deep;
  b.y += ny * deep;
  b.z += nz * deep;
  let sp = -(b.vx * nx + b.vy * ny + b.vz * nz);
  if (sp <= 0) return;
  if (!nz) sp = ph.contact(b, nx, ny, 0, 0, m);
  else { // off an edge below its middle it also goes up
    const j = sp * (1 + (sp < ph.cfg.deadSpeed ? 0 : bounceOf(m, sp)));
    b.vx += j * nx;
    b.vy += j * ny;
    b.vz += j * nz;
  }
  ph.impact(b, 'wall', 'metal', sp, b.x - nx * b.r, b.y - ny * b.r, { id: it.def.id });
}
/** The ball against a wall that ends at height `top` in a sharp edge. (ex, ey) points from the ball to the wall, `gap` cm away. */
export function edge(ph, it, b, ex, ey, gap, top, m) {
  const up = Math.max(0, b.z - top);
  const d = Math.hypot(gap, up);
  if (d < b.r) bump(ph, it, b, up ? (-ex * gap) / d : -ex, up ? (-ey * gap) / d : -ey, up / (d || 1), b.r - d, m);
}

/** Something that stands on the table, from a to b and `thick` to either side. */
export const solid = (a, b = a, thick = 0, id = '', front = null) => ({ ax: a[0], ay: a[1], bx: b[0], by: b[1], thick, id, front });
const standing = (L) => [
  ...L.walls.flatMap((w) => w.pts.slice(1).map((p, i) => solid(w.pts[i], p, 0, w.id, w.oneWay && w.front))),
  ...L.slings.flatMap(({ id, tri: [a, b, c] }) => [solid(a, b, 0, id), solid(b, c, 0, id), solid(c, a, 0, id)]),
  ...[...L.standups, ...L.drops].map((t) => solid(t.a, t.b, 0, t.id)),
  ...[...L.posts, ...L.toys.filter((t) => t.r)].map((p) => solid([p.x, p.y], undefined, p.r, p.id)),
];
/** How far the point p is from it; p.nx, p.ny: which way. Behind a one-way wall it is not there. */
function gapTo(s, p) {
  const lx = s.bx - s.ax;
  const ly = s.by - s.ay;
  const k = Math.max(0, Math.min(1, ((p.x - s.ax) * lx + (p.y - s.ay) * ly) / (lx * lx + ly * ly || 1)));
  const dx = p.x - s.ax - k * lx;
  const dy = p.y - s.ay - k * ly;
  if (s.front && dx * s.front[0] + dy * s.front[1] < 0) return 99;
  const d = Math.hypot(dx, dy) || 1e-9;
  p.nx = dx / d;
  p.ny = dy / d;
  return d - s.thick;
}
/** Points all around these things, where a ball just touches them. */
function around(own, r) {
  const at = [];
  for (const { ax, ay, bx, by, thick } of own) {
    const l = Math.hypot(bx - ax, by - ay);
    const far = r + thick + 0.01;
    for (let t = 0.2; t < l; t += 0.4) for (const k of [far, -far]) at.push([ax + ((bx - ax) * t - (by - ay) * k) / l, ay + ((by - ay) * t + (bx - ax) * k) / l]);
    for (let a = 0.1; a < 2 * Math.PI; a += 0.4 / far) at.push([ax + far * Math.cos(a), ay + far * Math.sin(a)], [bx + far * Math.cos(a), by + far * Math.sin(a)]);
  }
  return at;
}
/**
 * Could a ball come to rest at a part? From many places at it one is let roll down, slowly, among all that stands around it.
 * own: what the part itself has standing there. A part that shapes the floor instead says where to `start`, and which way is
 * down(p) there. Returns the name of the wall that holds the ball there, or null.
 */
export function rests(L, own, start = around(own, L.ballRadius + HAIR), down = () => [0, -1]) {
  const r = L.ballRadius + HAIR;
  const all = standing(L);
  const p = { x: 0, y: 0, nx: 0, ny: 0 };
  let near;
  let wall;
  let part;
  /** Out of everything it touches. How deep was it in there? */
  const free = () => {
    let deep = 0;
    for (const list of [near, own]) {
      for (const s of list) {
        const gap = gapTo(s, p);
        if (gap >= r) continue;
        p.x += p.nx * (r - gap);
        p.y += p.ny * (r - gap);
        deep = Math.max(deep, r - gap);
        if (list === own) part = true; else wall = s.id;
      }
    }
    return deep;
  };
  for (const [x, y] of start) {
    Object.assign(p, { x, y });
    if (own.some((s) => gapTo(s, p) < r)) continue; // inside the part
    near = all.filter((s) => gapTo(s, p) < 8);
    if (!near.length) continue;
    for (let i = 0; i < 6; i++) free();
    if (free() > 0.02) continue; // no room for a ball
    for (let n = 0; n < 4; n++) { // 2 cm at a time
      const from = { ...p };
      wall = null;
      part = !own.length;
      for (let i = 0; i < 40; i++) {
        const { x: x0, y: y0 } = p;
        const [dx, dy] = down(p);
        p.x += 0.05 * dx;
        p.y += 0.05 * dy;
        free();
        free();
        if (free() > 0.01) Object.assign(p, { x: x0, y: y0 }); // it would have to squeeze through
      }
      if (!wall && !part) break;
      if (wall && part && Math.hypot(p.x - from.x, p.y - from.y) < 0.1) return wall;
    }
  }
  return null;
}

/** Would a ball thrown out of it bounce off something and come straight back? A rough guess at its way. */
function comesBack(c, L, angle, speed) {
  const h = 1 / 200;
  const all = standing(L);
  const p = { x: c.x, y: c.y };
  let [vx, vy, ux, uy] = [speed * Math.cos(angle), speed * Math.sin(angle), 0, 0];
  for (let t = 0; t < 2; t += h) {
    const slip = Math.hypot(vx - ux, vy - uy);
    if (t > 0.15 && slip > 1) { // it has landed without spin, and slides until it rolls
      const f = (155 * h) / slip;
      const [sx, sy] = [(vx - ux) * f, (vy - uy) * f];
      [vx, vy, ux, uy] = [vx - sx, vy - sy, ux + 2.5 * sx, uy + 2.5 * sy];
    }
    vy -= 981 * Math.sin((L.tiltDeg * Math.PI) / 180) * h;
    p.x += vx * h;
    p.y += vy * h;
    for (const s of all) {
      if (gapTo(s, p) >= L.ballRadius) continue;
      const into = vx * p.nx + vy * p.ny;
      if (into < 0) [vx, vy] = [vx - 1.5 * into * p.nx, vy - 1.5 * into * p.ny];
    }
    if (t > 0.2 && Math.hypot(p.x - c.x, p.y - c.y) < c.r) return true;
  }
  return false;
}

export default {
  list: 'bowls',
  defaults: { r: 8, depth: 4, hole: 1.9, hold: 0.8 },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    const r = L.ballRadius;
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y'];
    const { angle, speed } = { ...EJECT, ...c.eject };
    const err = within({ ...c, 'eject.speed': speed }, { r: [5, 14], depth: [0, 5], hole: [0, 10], hold: [0, 10], 'eject.speed': [50, 300] });
    if (!Number.isFinite(angle)) err.push('eject needs angleDeg, a number');
    if (err.length) return err;
    if (!(c.hole > r + 0.299)) return [`the ball does not fit into its hole: at least ${least(r + 0.3, 2)}`];
    if (c.r < c.hole + 3.499) err.push(`too narrow for a ball to run round in: r at least ${least(c.hole + 3.5)}`);
    const steep = 0.4 * Math.log((c.r - r) / c.hole);
    const { k, lean } = funnel(c, r, (L.tiltDeg * Math.PI) / 180);
    if (!(k >= 0.4)) err.push(`too shallow, a ball would climb out: depth at least ${least(r + BELOW + lean * (c.r - r) + steep)} for this r`);
    const way = L.ramps.find((w) => w.id === c.to);
    if (c.to && !way) err.push(`leads to unknown ramp "${c.to}"`);
    const [from, end] = [way?.path?.[0], way?.path?.at(-1)];
    if (from && Math.hypot(from[0] - c.x, from[1] - c.y) > 1.5) err.push(`"${c.to}" must begin under it`);
    if (end && Math.abs(end[0] - c.x) < c.r && end[1] > c.y - c.r && end[1] < c.y + c.r + 12) err.push(`"${c.to}" ends in it or just above it, and the ball would roll straight back in`);
    if (!err.length && !c.to && [0.95, 1, 1.05].some((k) => comesBack(c, L, angle, speed * k))) err.push('its eject throws the ball where it comes straight back in: turn its angleDeg down the table or away from the wall, or change its speed');
    return err;
  },
  build: (ph, { cfg }) => ({ ...funnel(cfg, ph.r, ph.tilt), inside: [], out: null, fireT: -9 }),
  cut: ({ cfg: c }) => ({ x: c.x, y: c.y, r: c.r }),
  step(ph, it) {
    for (let i = it.inside.length - 1; i >= 0; i--) {
      const { b } = it.inside[i];
      if (!b.alive || b.ride || b.held) it.inside.splice(i, 1);
    }
  },
  ground(ph, it, b, g, h) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q2 = dx * dx + dy * dy;
    if (q2 >= c.r * c.r) return;
    // the round ball touches the funnel a little further out than its middle is
    const q = Math.sqrt(q2);
    const s0 = it.k / (q + 0.4);
    const at = q + (b.r * s0) / Math.sqrt(1 + s0 * s0);
    if (at < c.hole) {
      g.z = -c.depth - (c.to ? 9 : CUP);
      return;
    }
    const s = it.k / at;
    g.z = dish(it, at, dy) - b.r * (1 - 1 / Math.sqrt(1 + s * s));
    g.sx = (s * dx) / q;
    g.sy = (s * dy) / q - it.lean;
    const up = b.z - b.r - g.z;
    const fall = g.sx * b.vx + g.sy * b.vy - b.vz;
    if (fall > 20 && up + b.vz * h < 0.05) {
      const give = (YIELD * fall) / (1 + g.sx * g.sx + g.sy * g.sy);
      b.vx -= g.sx * give;
      b.vy -= g.sy * give;
      b.vz += give;
    }
    if (up < 0.05) g.drag += DRAG;
  },
  collide(ph, it, b) {
    if (b.z >= b.r) return;
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q2 = dx * dx + dy * dy;
    if (q2 >= (c.r + b.r) * (c.r + b.r)) return;
    const q = Math.sqrt(q2) || 1e-6;
    edge(ph, it, b, dx / q, dy / q, c.r - q, 0);
    if (q < c.hole) edge(ph, it, b, dx / q, dy / q, c.hole - q, dish(it, c.hole, (c.hole * dy) / q));
  },
  sense(ph, it, b) {
    const out = b.z - b.r > -ph.r; // not yet half an ordinary ball below the rim
    if (out && !it.inside.length) return false;
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q2 = dx * dx + dy * dy;
    if (it.out === b) { // it has just been thrown out
      if (b.z < b.r && ph.time - it.fireT < 0.3) return false;
      it.out = null;
    }
    let v = null;
    for (const w of it.inside) if (w.b === b) v = w;
    if (q2 > c.r * c.r || (out && !v?.told)) {
      if (v) it.inside.splice(it.inside.indexOf(v), 1);
      return false;
    }
    if (!v) it.inside.push((v = { b, since: ph.time, a: 0, dx, dy, told: false }));
    v.a += Math.atan2(v.dx * dy - v.dy * dx, v.dx * dx + v.dy * dy);
    v.dx = dx;
    v.dy = dy;
    const falls = !it.held && q2 < c.hole * c.hole && b.z < 0.4 - c.depth;
    if (!v.told && (falls || ph.time - v.since > CAUGHT)) {
      v.told = true;
      ph.tell(it, 'bowl', { phase: 'enter', ball: b, turns: 0 });
    }
    if (!falls) return false;
    const { z, vz } = b;
    ph.grab(it, b, b.x, b.y);
    b.z = z;
    b.vz = vz;
    b.again = b.outOf === it && b.batT < b.outT ? b.again + 1 : 0; // thrown out, and here it is again: no flipper has seen it
    ph.tell(it, 'bowl', { phase: 'drop', ball: b, turns: Math.floor(Math.abs(v.a) / (2 * Math.PI)) });
    return true;
  },
  held(ph, it, b, h) {
    const c = it.cfg;
    const t = it.timer - it.extra;
    b.x += (c.x - b.x) * 12 * h;
    b.y += (c.y - b.y) * 12 * h;
    b.vz -= Math.abs(ph.down) * h; // even when gravity is upside down
    b.z = Math.max(b.z + b.vz * h, b.r - c.depth - (c.to ? 5 : CUP));
    if (c.to) {
      if (t < 0.25) return;
      const rd = ph.rides.find((r) => r.def.id === c.to);
      ph.letGo(b);
      ph.enterRide(b, rd, 0, rd.def.speed || 80);
      return;
    }
    if (t < c.hold) return;
    b.vz = 0;
    b.z = b.r - c.depth - CUP * Math.max(0, 1 - (t - c.hold) / LIFT);
    if (t < c.hold + LIFT) return;
    const { angle, speed } = { ...EJECT, ...c.eject };
    const a = angle + Math.min(Math.PI, AGAIN * b.again) * (2 * ph.rand() - 1);
    const v = ph.coil(speed);
    const secs = c.r / v; // up and out in one arc that just clears the rim
    ph.letGo(b, Math.cos(a) * v, Math.sin(a) * v);
    b.vz = (c.depth + 0.5) / secs + (ph.down * secs) / 2;
    b.outOf = it;
    b.outT = it.fireT = ph.time;
    it.out = b;
    ph.tell(it, 'eject', { ball: b });
  },
  score: { bowl: (e) => (e.phase === 'drop' ? { points: e.def.points ?? 1500, bonus: 100 } : 0) },
  // eject: the coil in audio.js
  sound: { bowl: (e, play, pan) => play(e.phase === 'drop' ? 'bowlDrop' : 'bowlEnter', { pan: pan(e.x) }) },
  voices: {
    // over the steel rim into a hollow dish, and off it goes round
    bowlEnter: (a) => {
      a.ring({ f: 1500, gain: 0.05, dur: 0.25 });
      a.tone({ type: 'triangle', f: 210, f2: 150, dur: 0.22, gain: 0.2, t: 0.03, body: 0.5 });
      a.noise({ f: 520, f2: 900, q: 2.5, dur: 0.35, a: 0.08, gain: 0.08, t: 0.04 });
    },
    // down into the cup: a gulp and three knocks, one after the other faster
    bowlDrop: (a) => {
      a.tone({ f: 330, f2: 110, dur: 0.17, gain: 0.12 });
      for (const [t, f, gain] of [[0.02, 230, 0.4], [0.1, 190, 0.26], [0.15, 165, 0.14]]) {
        a.tone({ f, f2: f / 2, dur: 0.1, gain, t, body: 0.9 });
        a.noise({ f: 1300, q: 1.5, dur: 0.02, gain: gain * 0.6, t, body: 0.5 });
      }
    },
  },
};
