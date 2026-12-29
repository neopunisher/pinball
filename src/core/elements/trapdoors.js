// Trapdoor: a wide door in the playfield. Shut it is part of the floor. When the rules open it, it falls down, its short end
// comes up behind it as a lip that stops what rolls over it, and every ball that drops in is counted and comes back at once.
//   { id, x, y, w: 10, d: 4, sec: 12, count: 10, out: { x: 26, y: 70, angleDeg: 270, speed: 70 }, points: 800, text: 'FEVER' }
//     x, y: the middle of the opening, w across the table and d up it. The lip needs another 1.1 cm on the player's side
//     sec, count: it shuts after so many seconds or balls, whichever comes first
//     out: the hole where the balls come up again, one every `gap` 0.4 s. Without it, just below the door. to: 'ramp id' instead
//     sends them into a tunnel that begins under the door
//     lamps: false leaves out the row of lamps and the counter below it. text: printed on the door
// Open it with { "part": "door", "on": true, "sec": 8, "count": 5 } (sec and count only if this time is different), shut it with "on": false.
// It never shuts on a ball: it waits until none is over it. A ball that comes at more than about 500 cm/s can hop over the lip.
// Events: 'trapdoor:open'     'trapdoor' { ball, got, count }: ball number `got` is in     'trapdoor:full' { got }     'trapdoor:shut' { got }
//         'eject' { ball }: it comes up again
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { bump, edge, gapTo, inBowl, inPlace, within } from './bowls.js';
import { located } from './shared.js';

export const LIP = 1.1; // cm: the short end of the door, and how high it stands when it is open
export const STRIP = 1.6; // the strip with the lamps and the counter, below the lip
export const THICK = 0.16; // half the thickness of the door
const EDGE = { e: 0.3, fade: 0.3, mu: 0.2 }; // it has a strip of rubber along it
const WAY = 90; // cm/s: how fast a ball travels under the table
const DEEP = 5; // cm: how far under it
const OPEN = Math.PI / 2;

// ---- the way back, also for roulettes ----------------------------------------

export const LID = 1.75; // cm: the radius of the hole where balls come up
const OUT = { angle: -Math.PI / 2, speed: 70 };
/** Where the balls of a part come up: what its `out` says, or a place just below it. */
export const outOf = (c, below) => ({ ...OUT, x: c.x, y: c.y - below, ...c.out });
/** What is wrong with it. clear(x, y): how far a place is from the part itself. */
export function checkOut(c, L, below, clear, id) {
  if (c.to) {
    const from = L.ramps.find((w) => w.id === c.to)?.path?.[0];
    if (!from) return [`leads to unknown ramp "${c.to}"`];
    return clear(from[0], from[1]) > 0 ? [`"${c.to}" must begin under it`] : [];
  }
  const o = outOf(c, below);
  if (![o.x, o.y, o.angle, o.speed].every(Number.isFinite)) return ['out must be like { "x": 26, "y": 50, "angleDeg": 270, "speed": 70 }'];
  const err = within({ 'out.speed': o.speed }, { 'out.speed': [20, 250] });
  if (o.x < 3 || o.x > L.width - 3 || o.y < 8 || o.y > L.length - 6) err.push('its out is off the table');
  else if (clear(o.x, o.y) < LID + 0.6) err.push('its out is too near to it: leave 2.4 cm between them');
  const by = inPlace(L, (s) => gapTo(s, o) < 1.8, id);
  if (by) err.push(`a ball that comes up at its out would hit "${by.id}": leave 1.8 cm there`);
  return err;
}
/** The part takes a ball that has fallen in. It goes on falling. */
export function swallow(ph, it, b) {
  const { z, vz } = b;
  ph.grab(it, b, b.x, b.y);
  it.held = null; // there may be several, see it.queue
  it.queue.push(b);
  b.z = z;
  b.vz = vz;
  b.due = 0;
}
/** Under the table to where it comes up, and out as soon as it is its turn. */
export function carry(ph, it, b, h) {
  const { to } = it.cfg;
  const { out } = it;
  if (it.extra) { it.nextT = Math.max(it.nextT, ph.time) + it.extra; it.extra = 0; }
  if (b.z > -DEEP) {
    b.vz -= Math.abs(ph.down) * h;
    b.z = Math.max(-DEEP, b.z + b.vz * h);
    return;
  }
  const rd = to && ph.rides.find((r) => r.def.id === to);
  const goal = rd ? rd.path.pts[0] : [out.x, out.y];
  const [dx, dy] = [goal[0] - b.x, goal[1] - b.y];
  const d = Math.hypot(dx, dy);
  if (d > WAY * h) {
    b.x += (dx / d) * WAY * h;
    b.y += (dy / d) * WAY * h;
    return;
  }
  [b.x, b.y] = goal;
  if (ph.time < it.nextT) return;
  if (rd) {
    it.nextT = ph.time + 0.15;
    ph.letGo(b);
    ph.enterRide(b, rd, 0, rd.def.speed || 80);
    return;
  }
  b.due += h; // someone else may be on the lid: it waits for that one, but not for ever
  if (b.due < 1.5 && ph.balls.some((o) => !o.held && !o.ride && o.z < 4 && Math.hypot(o.x - out.x, o.y - out.y) < 2.2 * ph.r)) return;
  it.nextT = ph.time + (it.cfg.gap ?? 0.4);
  it.outT = ph.time;
  const v = ph.coil(out.speed);
  b.again = b.outOf === it && b.batT < b.outT ? b.again + 1 : 0; // no flipper has seen it since the last time: another way, or it would go round for ever
  const a = out.angle + (0.06 + 0.8 * Math.min(3, b.again)) * (ph.rand() - 0.5);
  b.outOf = it;
  b.outT = ph.time;
  ph.letGo(b, Math.cos(a) * v, Math.sin(a) * v);
  b.pop = 0.12;
  b.z = b.r - 3.2;
  b.vz = 0;
  ph.tell(it, 'eject', { ball: b, x: out.x, y: out.y });
}

// ---- the door ----------------------------------------------------------------

const USUAL = { w: 10, d: 4, sec: 12, count: 10, gap: 0.4 };
const BELOW = (c) => c.d / 2 + LIP + STRIP + LID + 0.95;
/** How far a place is from the opening and the lip. */
const beside = (c, x, y) => Math.hypot(Math.max(0, Math.abs(x - c.x) - c.w / 2), Math.max(0, y - c.y - c.d / 2, c.y - c.d / 2 - LIP - y));

export default {
  list: 'trapdoors',
  defaults: { ...USUAL, on: false },
  types: { text: 'text', object: 'out', yes: 'lamps' },
  ghost: true,
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { w: [6, 14], d: [3.6, 6], sec: [1, 120], count: [1, 99], gap: [0.25, 5] });
    if (err.length) return err;
    if (c.x - c.w / 2 < 1 || c.x + c.w / 2 > L.width - 1 || c.y - c.d / 2 < 4 || c.y + c.d / 2 > L.length - 4) return ['it reaches over the edge of the table'];
    const spots = [];
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 6; j++) spots.push({ x: c.x + c.w * (i / 14 - 0.5), y: c.y - c.d / 2 - LIP + (c.d + LIP) * (j / 6) });
    const by = inPlace(L, (s) => spots.some((p) => gapTo(s, p) < 0.35), c.id);
    if (by) err.push(`"${by.id}" stands on it: leave 0.4 cm between that and the opening, which reaches ${LIP} cm further on the player's side`);
    err.push(...inBowl(L, [{ ax: c.x - c.w / 2, ay: c.y, bx: c.x + c.w / 2, by: c.y, thick: c.d / 2 + 0.6 }]));
    return [...err, ...checkOut(c, L, BELOW(c), (x, y) => beside(c, x, y), c.id)];
  },
  build: (ph, { cfg: c }) => ({
    a: 0, w: 0, n: 0, sec: c.sec, count: c.count, openT: ph.time, inT: -9, outT: -9, nextT: 0, queue: [], // a: how far it is open, 0 to 90 degrees
    x0: c.x, y0: c.y - c.d / 2, out: outOf(c, BELOW(c)), // x0, y0: the middle of its hinge
  }),
  cut: (it) => [
    { x: it.cfg.x, y: it.cfg.y - LIP / 2, r: it.cfg.d / 2, w: it.cfg.w, d: it.cfg.d + LIP },
    ...(it.cfg.to ? [] : [{ x: it.out.x, y: it.out.y, r: LID }]),
  ],
  set(ph, it, on, opts = {}) {
    if (!!on === it.on) {
      if (on && it.def.on !== true) it.openT = ph.time; // once more: the time starts again
      return;
    }
    it.on = !!on;
    if (!on) {
      ph.tell(it, 'trapdoor:shut', { got: it.n });
      return;
    }
    it.n = 0;
    it.sec = opts.sec ?? it.cfg.sec;
    it.count = opts.count ?? it.cfg.count;
    it.openT = ph.time;
    ph.tell(it, 'trapdoor:open');
  },
  step(ph, it, h) {
    if (it.on && ph.time - it.openT > it.sec) this.set(ph, it, false);
    if (!it.on && !it.a) return;
    const c = it.cfg;
    const over = (b) => !b.held && !b.ride && b.z < 3 && Math.abs(b.x - it.x0) < c.w / 2 + 0.4 && b.y > it.y0 - LIP - 0.3 && b.y < it.y0 + c.d + 0.4;
    const open = it.on || ph.balls.some(over);
    // it is thrown open by a spring, faster than a ball falls, and closed by a weaker one
    it.w = open ? Math.min(16, it.w + 420 * h) : Math.max(-9, it.w - 160 * h);
    it.a += it.w * h;
    if (it.a > OPEN) { it.a = OPEN; it.w = it.w > 2 ? -0.28 * it.w : 0; }
    if (it.a < 0) { it.a = 0; it.w = 0; }
  },
  ground(ph, it, b, g) {
    if (!it.a) return;
    const c = it.cfg;
    const v = b.y - it.y0;
    if (Math.abs(b.x - it.x0) >= c.w / 2 || v <= 0 || v >= c.d) return;
    g.z = -9;
    if (it.a > 1.1) return;
    const s = Math.tan(it.a); // it still lies on the door that falls away under it
    g.z = Math.max(g.z, b.r * (Math.hypot(1, s) - 1) - v * s);
    g.sy = -s;
    if (it.w < 0) g.rise = (-it.w * v) / pow(Math.cos(it.a), 2);
  },
  collide(ph, it, b) {
    if (!it.a) return;
    const c = it.cfg;
    const dx = b.x - it.x0;
    const v = b.y - it.y0;
    if (Math.abs(dx) > c.w / 2 + b.r || v < -LIP - b.r - THICK || v > c.d + b.r || b.z > LIP + b.r + THICK) return;
    if (b.z < b.r && Math.abs(dx) < c.w / 2 && v > 0 && v < c.d) { // in the opening: its four sides
      edge(ph, it, b, Math.sign(dx) || 1, 0, c.w / 2 - Math.abs(dx), 0);
      edge(ph, it, b, 0, 1, c.d - v, 0);
      edge(ph, it, b, 0, -1, Math.max(0, b.y - it.y0), 0);
    }
    // the lip, a bar that turns up about the hinge
    const [ey, ez] = [-Math.cos(it.a), Math.sin(it.a)];
    const z0 = -THICK;
    const t = Math.max(0, Math.min(LIP, (b.y - it.y0) * ey + (b.z - z0) * ez));
    const nx = b.x - it.x0 - Math.max(-c.w / 2, Math.min(c.w / 2, b.x - it.x0));
    const ny = b.y - it.y0 - t * ey;
    const nz = b.z - z0 - t * ez;
    const d = Math.hypot(nx, ny, nz);
    if (it.a > 0.02 && d < b.r + THICK && d > 1e-6) bump(ph, it, b, nx / d, ny / d, nz / d, b.r + THICK - d, EDGE);
  },
  sense(ph, it, b) {
    if (!it.a || b.z + b.r > -0.1 || Math.abs(b.x - it.x0) > it.cfg.w / 2 || b.y < it.y0 || b.y > it.y0 + it.cfg.d) return false;
    swallow(ph, it, b);
    it.inT = ph.time;
    it.n++;
    ph.tell(it, 'trapdoor', { ball: b, got: it.n, count: it.count });
    if (it.on && it.n >= it.count) {
      ph.tell(it, 'trapdoor:full', { got: it.n });
      this.set(ph, it, false);
    }
    return true;
  },
  held: carry,
  score: {
    trapdoor: (e) => ({ points: e.def.points ?? 800, bonus: 100 }),
    'trapdoor:full': (e) => ({ points: 10 * (e.def.points ?? 800), bonus: 1000 }),
  },
  sound: {
    'trapdoor:open': (e, play, pan) => play('trapOpen', { pan: pan(e.x) }),
    trapdoor: (e, play, pan) => play('trapIn', { n: e.got, pan: pan(e.x) }),
    'trapdoor:full': (e, play, pan) => play('trapFull', { pan: pan(e.x) }),
    'trapdoor:shut': (e, play, pan) => play('trapShut', { pan: pan(e.x) }),
  },
  voices: {
    // the latch lets go, the door swings down against its stop and drums there
    trapOpen: (a) => {
      a.coil({ gain: 0.3, f: 170, dur: 0.06, clack: 1500, buzz: 0.02 });
      for (const [t, gain] of [[0.11, 0.5], [0.17, 0.22], [0.21, 0.1]]) {
        a.tone({ f: 128, f2: 84, dur: 0.14, gain, t, body: 0.8 });
        a.noise({ f: 700, q: 1.2, dur: 0.04, gain: gain * 0.7, t, body: 0.4 });
      }
      a.tone({ type: 'triangle', f: 392, f2: 784, dur: 0.22, gain: 0.14, t: 0.1 });
    },
    // into the box, and a bell one step higher with every ball
    trapIn: (a, { n = 1 }) => {
      const f = 392 * pow(2, [0, 2, 4, 7, 9][(n - 1) % 5] / 12 + Math.min(2, Math.floor((n - 1) / 5)));
      a.tone({ f: 210, f2: 120, dur: 0.09, gain: 0.32, body: 0.8 });
      a.noise({ f: 1100, q: 1.4, dur: 0.03, gain: 0.3 });
      a.tone({ type: 'triangle', f, dur: 0.3, gain: 0.26, t: 0.04 });
      a.tone({ f: 2 * f, dur: 0.16, gain: 0.09, t: 0.04 });
    },
    trapFull: (a) => {
      for (const [i, k] of [1, 1.25, 1.5, 2, 2.5].entries()) a.tone({ type: 'triangle', f: 523 * k, dur: 0.24, gain: 0.2, t: 0.1 + 0.07 * i });
    },
    // up it comes, and falls into its frame
    trapShut: (a) => {
      a.noise({ f: 480, f2: 800, q: 2, dur: 0.14, a: 0.05, gain: 0.09 });
      a.tone({ f: 180, f2: 120, dur: 0.1, gain: 0.42, t: 0.15, body: 0.9 });
      a.noise({ f: 1700, q: 2, dur: 0.02, gain: 0.4, t: 0.15 });
    },
  },
};
