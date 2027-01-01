// Vines: walls that are alive. A vine grows from its root along its path, a few centimetres a second, and as far as it has
// grown it is a soft, rounded wall. Its tip is a bud, and the last stretch behind the tip is green: a ball that hits it there
// cuts it off at that spot and rolls on, a little slower. Further back it is wood, which only throws the ball off. At the end
// of its path it blooms: a flower opens there, and a ball that hits the flower scatters its seeds; then the vine withers back
// to its root and starts again. So no vine closes a way for good: the green is cut, the flower is hit.
//   { id, path: [[x, y], [x, y], ...], rate: 1.5, w: 1.2, tender: 7, flower: 1.7, start: 0, points: 50, bloom: 5000, on: true }
//     path      from the root to where it blooms. It grows along a smooth curve through these points
//     rate      cm/s. w: how thick the wood is; the tip is half as thick
//     tender    cm behind the tip that are green. A vine in bloom is wood all the way
//     snip      cm/s: a ball that hits the green at least this hard cuts it. slow: how much of its speed that costs the ball (0..1)
//     flower    its radius. 0: it never blooms, but stays as it is once it has grown all the way, wood to its tip (ivy)
//     start     cm it has when a ball comes up, at most its whole length. keep: cm at the root that no ball cuts
//     thorny    true: it is drawn as a bramble, with thorns. So a player can tell those that are to be cut from those that may grow
//     pause     s it waits after a cut. rest: s before it sprouts again after it has withered
//     door, room: [[x, y], ...]   a vine that closes a place says which: while a ball is in `room` it grows no further than
//               `door` cm, and if it is longer it draws back that far, so that the ball gets out. Without a room, door only
//               says from where on it counts as shut (the events 'shut' and 'open'); without a door that is its whole length
//     points    for each centimetre cut off, twice that from a frozen one. bloom: for the flower
//   For all of them, in physics.json: "vines": { "frost": 6, "frosts": 1, "button": true, "wither": 70 }
//     frost     s: the launch button brings a frost, while a ball is in play. Nothing grows, and frozen vines are brittle: a
//               ball breaks them off wherever it hits them, wood and all. 0: there is none. frosts: so many for each ball
//     button    false leaves the frost to the rules. wither: cm/s
//   Off, a vine stops growing and stays as it is. The rules and plugins can do more:
//     ph.setPart(id, true, { rate: 3 })      it grows so many times as fast, until the next ball
//     ph.setPart(id, true, { len: 12 })      it shoots up to 12 cm at once (waiting for balls as always), or withers down to that
//     ph.setPart(id, true, { bloom: true })  it shoots up all the way.   { wither: true }  it withers to its root
//     ph.setPart(id, true, { frost: 6 })     a frost for all of them, for so many seconds.   { frosts: 1 }  one more for the button
// It never grows onto a ball or opens its flower on one: it waits. A ball that comes to lie against it is let go: the vine
// gives way there. A new ball finds every vine as the table has it.
// it.len: cm it has grown. it.state: 'grow' | 'bloom' | 'wither' | 'rest'. it.k: 0..1, how far its flower is open
// it.way: { pts, at, total }: its course, see course(). it.shut. it.hitT, it.hitS: when and where it was last struck
// it.cutT, it.cutS, it.cutLen: when it was last cut, where, and how long it had been. frostOf(ph): { until, t, left, n, cold }
// Events: 'vine' { phase, len }, with phase
//   'cut' | 'break' { ball, cut: cm, speed }     'touch' { ball, speed }: on wood     'flower' { ball, speed }
//   'bloom': its flower is open     'grown': one without a flower has grown all the way     'shut' | 'open'
//   'wither' { by: 'flower' | 'rules' }     'sprout'     'yield' { ball }: it gave way to a ball that lay against it
//   'frost' { sec, left } | 'thaw': said by the first vine of the table
import { samplePath } from '../path.js';
import { points, within } from './bowls.js';
import { above } from './captives.js';

export const HIGH = 2.6; // cm: a ball in the air passes over a vine
const STEP = 1; // cm between the points of its course
const LOOK = 1; // cm: so much room it wants ahead of its tip
const OPEN = 0.9; // s: a flower takes to open
const SHOOT = 90; // cm/s when the rules let it shoot up
const BACK = 45; // cm/s when it draws back from its door
const LEAN = 1.2; // s a ball may lie against it before it gives way
const LEVEL = 0.1; // a stretch that rises less than this in 1 is level
const WOOD = { e: 0.42, fade: 0.3, mu: 0.3 };
const PETAL = { e: 0.3, fade: 0.3, mu: 0.3 };
const FROSTS = new WeakMap();
const N = { d2: 0, s: 0, x: 0, y: 0, i: 0 }; // the nearest spot of a vine to a ball
const P = [0, 0, 0, 0];
const Q = [0, 0, 0, 0];

/** The frost of a table: until when it lasts, when it came, how many the button has left, how many there were. */
export const frostOf = (ph) => FROSTS.get(ph);

/** The way a vine grows: points about a centimetre apart on a smooth curve through `path`, and how far along each of them is. */
export function course(path) {
  const c = samplePath(path.map(([x, y]) => [x, y, 0]), 10);
  const n = Math.max(2, Math.round(c.length / STEP));
  const o = {};
  const pts = [];
  for (let i = 0; i <= n; i++) { c.at((i * c.length) / n, o); pts.push([o.x, o.y]); }
  const at = [0];
  for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, total: at[n] };
}
/** Where a vine is s cm from its root, and which way it grows there: [x, y, tx, ty]. */
export function spot(way, s, out = [0, 0, 0, 0]) {
  const { pts, at } = way;
  const d = Math.max(0, Math.min(way.total, s));
  let i = Math.min(pts.length - 2, Math.floor((d / way.total) * (pts.length - 1)));
  while (i > 0 && at[i] > d) i--;
  while (i < pts.length - 2 && at[i + 1] < d) i++;
  const l = at[i + 1] - at[i] || 1e-9;
  const u = (d - at[i]) / l;
  out[2] = (pts[i + 1][0] - pts[i][0]) / l;
  out[3] = (pts[i + 1][1] - pts[i][1]) / l;
  out[0] = pts[i][0] + out[2] * l * u;
  out[1] = pts[i][1] + out[3] * l * u;
  return out;
}
/** Half as thick as a vine is `age` cm behind its tip. */
export const half = (cfg, age) => 0.5 * cfg.w * (0.5 + 0.5 * Math.min(1, Math.max(0, age) / cfg.tender));

/** Is x, y inside these corners? */
function inside(room, x, y) {
  let is = false;
  for (let i = 0, j = room.length - 1; i < room.length; j = i++) {
    const [ax, ay] = room[i];
    const [bx, by] = room[j];
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) is = !is;
  }
  return is;
}
/** The spot of a vine, as far as it has grown, that is nearest to x, y: into N. */
function nearest(it, x, y) {
  const { pts, at } = it.way;
  N.d2 = Infinity;
  for (let i = 0; i < pts.length - 1 && at[i] < it.len; i++) {
    const [ax, ay] = pts[i];
    const l = at[i + 1] - at[i];
    const dx = (pts[i + 1][0] - ax) / l;
    const dy = (pts[i + 1][1] - ay) / l;
    const t = Math.max(0, Math.min(l, it.len - at[i], (x - ax) * dx + (y - ay) * dy));
    const ex = x - ax - dx * t;
    const ey = y - ay - dy * t;
    const d2 = ex * ex + ey * ey;
    if (d2 >= N.d2) continue;
    N.d2 = d2;
    N.s = at[i] + t;
    N.x = ax + dx * t;
    N.y = ay + dy * t;
    N.i = i;
  }
}
/** How far x, y is from the piece of a vine between s0 and s1. */
function away(way, s0, s1, x, y) {
  spot(way, s0, P);
  spot(way, s1, Q);
  const [dx, dy] = [Q[0] - P[0], Q[1] - P[1]];
  const t = Math.max(0, Math.min(1, ((x - P[0]) * dx + (y - P[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - P[0] - dx * t, y - P[1] - dy * t);
}
const playing = (ph) => ph.balls.some((b) => !(b.shooter && b.x > ph.plunger.x0));
/** Tells what has happened to a vine: at its tip, if nothing else is said. */
function say(ph, it, phase, more) {
  spot(it.way, it.len, P);
  ph.tell(it, 'vine', { phase, len: it.len, x: P[0], y: P[1], ...more });
}

export default {
  list: 'vines',
  defaults: { rate: 1.5, w: 1.2, tender: 7, snip: 40, slow: 0.22, flower: 1.7, start: 0, keep: 0, pause: 1.2, rest: 2.5, points: 50, bloom: 5000, frost: 6, frosts: 1, button: true, wither: 70, on: true },
  types: { yes: 'button thorny', points: 'room', number: 'door' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!points(c.path, 2)) return ['needs a `path` of two or more points, from its root to where it blooms: "path": [[4, 60], [12, 52]]'];
    const err = within(c, { rate: [0.05, 40], w: [0.6, 2.4], tender: [2, 40], snip: [10, 400], slow: [0, 0.9], flower: [0, 3], start: [0, 200], keep: [0, 30], pause: [0, 30], rest: [0, 60], frost: [0, 30], frosts: [0, 9], wither: [10, 400] });
    if (c.flower > 0 && c.flower < 1) err.push('flower must be 0, for a vine that never blooms, or between 1 and 3');
    if (c.path.some(([x, y]) => x < 0 || x > L.width || y < 0 || y > L.length)) err.push('its path leaves the table');
    const way = course(c.path);
    if (way.total < 3 || way.total > 80) err.push(`is ${way.total.toFixed(1)} cm long: a vine must be between 3 and 80 cm`);
    // nothing level across the slope: a ball would lie on it
    let run = 0;
    for (let i = 1; i < way.pts.length && run < 4; i++) run = Math.abs(way.pts[i][1] - way.pts[i - 1][1]) < LEVEL * (way.at[i] - way.at[i - 1]) ? run + way.at[i] - way.at[i - 1] : 0;
    if (run >= 4) err.push('runs level for 4 cm or more, where a ball could come to rest on it: let it rise or fall there, 10 cm in 100 or more');
    if (c.door !== undefined && !(c.door > 0 && c.door <= way.total)) err.push(`door must be between 0 and its length, ${way.total.toFixed(1)} cm`);
    if (c.room !== undefined && !points(c.room, 3)) err.push('room must be the corners of the place it closes: three points or more');
    else if (c.room && c.door === undefined) err.push('has a `room` but no `door`: say how many cm it may grow while a ball is in there');
    return err;
  },
  build(ph, { cfg, def }) {
    if (!FROSTS.has(ph)) FROSTS.set(ph, { until: -9, t: -9, left: cfg.frosts, n: 0, cold: false });
    const way = course(def.path);
    const [ex, ey] = way.pts[way.pts.length - 1];
    const pad = 2 * ph.r + cfg.flower + cfg.w + 2;
    const xs = way.pts.map((p) => p[0]);
    const ys = way.pts.map((p) => p[1]);
    const it = { way, ex, ey, x: def.x ?? ex, y: def.y ?? ey, box: [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad], door: cfg.door ?? way.total, room: cfg.room || null,
      pace: 1, goal: null, pause: 0, wait: 0, floor: 0, lean: 0, touch: -9, leanS: 0, leanB: null, hitS: 0, cutT: -9, cutS: 0, cutLen: 0, seedT: -9 };
    return Object.assign(it, this.begin(it, cfg));
  },
  /** As the table has it. */
  begin(it, cfg) {
    const len = Math.min(it.way.total, cfg.start);
    const full = len >= it.way.total;
    return { len, state: full && cfg.flower > 0 ? 'bloom' : 'grow', k: full && cfg.flower > 0 ? 1 : 0, full, shut: len >= it.door, pace: 1, goal: null, pause: 0, lean: 0 };
  },
  fresh(ph, it) {
    it.on = it.first;
    Object.assign(it, this.begin(it, it.cfg));
    if (it !== ph.el.vines[0]) return;
    Object.assign(frostOf(ph), { until: -9, left: it.cfg.frosts, cold: false });
  },
  /** A frost: nothing grows for `sec` seconds, and whatever a ball hits breaks off. */
  freeze(ph, sec) {
    const F = frostOf(ph);
    const first = ph.el.vines[0];
    Object.assign(F, { until: ph.time + sec, t: ph.time, n: F.n + 1, cold: true });
    say(ph, first, 'frost', { sec, left: F.left });
  },
  set(ph, it, on, opts = {}) {
    const c = it.cfg;
    it.on = !!on;
    if (Number.isFinite(opts.frosts)) frostOf(ph).left = Math.max(0, frostOf(ph).left + opts.frosts);
    if (opts.frost) this.freeze(ph, Number.isFinite(opts.frost) ? opts.frost : c.frost || 6);
    if (Number.isFinite(opts.rate)) it.pace = Math.max(0, opts.rate);
    if (opts.wither) this.wither(ph, it, 0, 'rules');
    else if (opts.bloom || Number.isFinite(opts.len)) {
      const to = opts.bloom ? it.way.total : Math.max(0, Math.min(it.way.total, opts.len));
      if (to < it.len) this.wither(ph, it, to, 'rules');
      else if (it.state !== 'bloom') Object.assign(it, { goal: to, state: 'grow', pause: 0, wait: 0 });
    }
  },
  action(ph, it, pressed) {
    const F = frostOf(ph);
    if (!pressed || it !== ph.el.vines[0] || !it.cfg.button || !(it.cfg.frost > 0) || F.left <= 0 || ph.time < F.until || !playing(ph)) return;
    F.left--;
    this.freeze(ph, it.cfg.frost);
  },
  /** It dries up, down to `to` cm. */
  wither(ph, it, to, by, ball) {
    if (it.state === 'wither' || it.len <= to) return;
    Object.assign(it, { state: 'wither', floor: to, k: 0, full: false, goal: null, lean: 0 });
    say(ph, it, 'wither', { by, ball });
    this.gate(ph, it, to);
  },
  /** Says so when it closes its way, and when the way is open again. */
  gate(ph, it, len = it.len) {
    const shut = len >= it.door - 1e-9;
    if (shut === it.shut) return;
    it.shut = shut;
    say(ph, it, shut ? 'shut' : 'open', { len });
  },
  /** Cut off, broken off or let go at s cm: it is that long now, less what a ball needs to be clear of it. */
  crop(ph, it, b, s, phase, speed = 0) {
    const c = it.cfg;
    const to = Math.max(phase === 'yield' ? 0 : c.keep, s - (b.r + half(c, it.len - s) + 0.3));
    const cut = it.len - to;
    Object.assign(it, { cutT: ph.time, cutS: to, cutLen: it.len, len: to, state: 'grow', k: 0, full: false, goal: null, lean: 0, pause: c.pause, hitT: ph.time, hitS: to });
    spot(it.way, s, Q);
    say(ph, it, phase, { ball: b, cut, speed, x: Q[0], y: Q[1] });
    this.gate(ph, it);
  },
  /** Would it touch a ball if it grew to `to` cm? */
  taken(ph, it, to) {
    const r = half(it.cfg, 0) + 0.3;
    for (const b of ph.balls) if (!b.ride && !above(b, HIGH) && away(it.way, it.len, Math.min(it.way.total, to + LOOK), b.x, b.y) < b.r + r) return true;
    return false;
  },
  /** How far it may grow now: all the way, or to its door while a ball is in the place that it would close. */
  most(ph, it) {
    if (it.room) for (const b of ph.balls) if (!b.ride && inside(it.room, b.x, b.y)) return it.door;
    return it.way.total;
  },
  step(ph, it, h) {
    const c = it.cfg;
    const F = frostOf(ph);
    if (it === ph.el.vines[0] && F.cold && ph.time >= F.until) {
      F.cold = false;
      say(ph, it, 'thaw');
    }
    if (it.touch < ph.time - 3 * h) it.lean = 0;
    else if (it.lean > LEAN && it.leanB?.alive) this.crop(ph, it, it.leanB, it.leanS, 'yield');
    if (it.state === 'wither') {
      it.len = Math.max(it.floor, it.len - c.wither * h);
      if (it.len > it.floor) return;
      Object.assign(it, it.floor > 0 ? { state: 'grow', pause: c.pause } : { state: 'rest', wait: c.rest });
      return;
    }
    const most = this.most(ph, it);
    if (it.len > most) { // a ball is in the place it closes: it draws back and lets it out
      Object.assign(it, { state: 'grow', k: 0, full: false, goal: null, len: Math.max(most, it.len - BACK * h) });
      this.gate(ph, it);
      return;
    }
    if (it.state === 'bloom') {
      if (it.k >= 1 || (it.k < 0.5 && it.k + h / OPEN >= 0.5 && ph.balls.some((b) => !b.ride && !above(b, HIGH) && Math.hypot(b.x - it.ex, b.y - it.ey) < b.r + c.flower + 0.3))) return;
      it.k = Math.min(1, it.k + h / OPEN);
      if (it.k >= 1) say(ph, it, 'bloom');
      return;
    }
    if (!it.on || ph.time < F.until || !playing(ph)) return;
    if (it.state === 'rest') {
      if ((it.wait -= h) > 0) return;
      it.state = 'grow';
      say(ph, it, 'sprout');
      return;
    }
    if (it.pause > 0) { it.pause -= h; return; }
    const to = Math.min(most, it.goal ?? most, it.len + (it.goal != null ? SHOOT : c.rate * it.pace) * h);
    if (it.goal != null && it.len >= it.goal) it.goal = null;
    if (to <= it.len || this.taken(ph, it, to)) return;
    it.len = to;
    this.gate(ph, it);
    if (it.len < it.way.total) return;
    it.goal = null;
    if (c.flower > 0) Object.assign(it, { state: 'bloom', k: 0 });
    else if (!it.full) { it.full = true; say(ph, it, 'grown'); }
  },
  collide(ph, it, b) {
    const [x0, y0, x1, y1] = it.box;
    if (it.state === 'wither' || b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1 || above(b, HIGH)) return;
    const c = it.cfg;
    const slowly = b.vx * b.vx + b.vy * b.vy < 225;
    if (it.state === 'bloom' && it.k >= 0.5) {
      const sp = ph.round(b, it.ex, it.ey, c.flower * it.k, PETAL);
      if (sp >= 20 && it.k >= 1) { // its seeds fly, and it has done what it grew for
        it.seedT = it.hitT = ph.time;
        it.hitS = it.way.total;
        say(ph, it, 'flower', { ball: b, speed: sp });
        this.wither(ph, it, 0, 'flower', b);
        return;
      }
      if (sp >= 0) Object.assign(it, { touch: ph.time, lean: it.lean + (slowly ? ph.h / 2 : 0), leanS: it.way.total, leanB: b });
    }
    if (it.len <= 0) return;
    nearest(it, b.x, b.y);
    const age = it.len - N.s;
    const r = half(c, age);
    if (N.d2 >= (b.r + r) * (b.r + r)) return;
    const d = Math.sqrt(N.d2);
    const speed = d > 1e-6 ? -(b.vx * (b.x - N.x) + b.vy * (b.y - N.y)) / d : 0;
    const frozen = ph.time < frostOf(ph).until;
    if ((frozen || (it.state === 'grow' && !it.full && age <= c.tender)) && N.s > c.keep && ph.blow(b, speed) >= c.snip) {
      for (const k of ['vx', 'vy', 'ux', 'uy']) b[k] *= 1 - c.slow; // its roll as well, or the floor would give it the speed back
      this.crop(ph, it, b, N.s, frozen ? 'break' : 'cut', speed);
      return;
    }
    // a wall there, as thick as it is at that spot: the ball is thrown off along the line to the nearest point of it
    const sp = ph.round(b, N.x, N.y, r, WOOD);
    const [x, y, s] = [N.x, N.y, N.s];
    if (sp < 0) return;
    Object.assign(it, { touch: ph.time, lean: it.lean + (slowly ? ph.h / 2 : 0), leanS: s, leanB: b });
    if (sp < 25 || it.cool > 0) return;
    it.cool = 0.12;
    it.hitT = ph.time;
    it.hitS = s;
    say(ph, it, 'touch', { ball: b, speed: sp, x, y });
  },
  score: {
    vine: (e) => {
      if (e.phase === 'cut' || e.phase === 'break') return Math.max(10, Math.round(((e.def.points ?? 50) * e.cut * (e.phase === 'break' ? 2 : 1)) / 10) * 10);
      return e.phase === 'flower' ? e.def.bloom ?? 5000 : e.phase === 'touch' ? 10 : 0;
    },
  },
  sound: {
    vine: (e, play, pan) => {
      const voice = { cut: 'vineSnip', break: 'vineShatter', touch: 'vineRustle', flower: 'vineFlower', bloom: 'vineBloom', grown: 'vineShut', shut: 'vineShut', wither: 'vineWither', sprout: 'vineSprout', yield: 'vineRustle', frost: 'vineFrost', thaw: 'vineThaw' }[e.phase];
      if (!voice || (e.phase === 'wither' && e.by === 'flower')) return;
      const hard = e.speed ? Math.min(1, e.speed / 220) : e.phase === 'yield' ? 0.4 : 1;
      play(voice, { pan: pan(e.x), gain: hard, much: Math.min(1, (e.cut ?? 0) / 8), done: e.phase === 'grown' });
    },
  },
  voices: {
    // shears: two blades meet, and a green stalk gives
    vineSnip: (a, { gain = 1, much = 0.5 } = {}) => {
      const g = Math.max(0.45, gain);
      a.noise({ f: 5200, f2: 7400, q: 3, dur: 0.03, gain: 0.5 * g });
      a.tone({ type: 'square', f: 2300, f2: 1500, dur: 0.035, gain: 0.12 * g });
      a.noise({ f: 6400, f2: 3800, q: 2.5, dur: 0.045, gain: 0.55 * g, t: 0.055 });
      a.tone({ type: 'triangle', f: 620 - 180 * much, f2: 330 - 90 * much, dur: 0.09, gain: 0.22 * g, t: 0.055 });
      a.noise({ f: 1500, f2: 700, q: 0.8, dur: 0.16 + 0.12 * much, a: 0.02, gain: 0.16 * g, t: 0.08 }); // what was cut off falls
    },
    // leaves that are shaken, and the wood under them
    vineRustle: (a, { gain = 1 } = {}) => {
      const g = Math.max(0.35, gain);
      a.noise({ f: 3400, f2: 5200, q: 1.1, dur: 0.07, a: 0.01, gain: 0.3 * g });
      a.noise({ f: 4600, f2: 2600, q: 1.4, dur: 0.12, a: 0.02, gain: 0.24 * g, t: 0.05 });
      a.noise({ f: 2800, f2: 3900, q: 1.8, dur: 0.08, a: 0.02, gain: 0.14 * g, t: 0.15 });
      a.tone({ type: 'triangle', f: 210, f2: 150, dur: 0.07, gain: 0.26 * g });
    },
    // a bud opens: four soft notes going up, and a breath
    vineBloom: (a) => {
      [0, 2, 4, 7].forEach((n, i) => {
        a.tone({ type: 'sine', f: a.note(n, 1), dur: 0.55 - i * 0.05, a: 0.02, gain: 0.16, t: i * 0.09 });
        a.tone({ type: 'triangle', f: a.note(n, 2), dur: 0.3, a: 0.01, gain: 0.05, t: i * 0.09 });
      });
      a.noise({ f: 1800, f2: 5200, q: 1.5, dur: 0.4, a: 0.15, gain: 0.1 });
    },
    // the seed head bursts: a puff, and the seeds tick away over the tiles
    vineFlower: (a, { gain = 1 } = {}) => {
      a.noise({ f: 900, f2: 2600, q: 0.8, dur: 0.12, gain: 0.4 * Math.max(0.5, gain) });
      a.tone({ type: 'sine', f: a.note(4, 1), f2: a.note(7, 1), dur: 0.3, gain: 0.2 });
      a.tone({ type: 'sine', f: a.note(7, 2), dur: 0.5, gain: 0.12, t: 0.12 });
      for (let i = 0; i < 7; i++) a.noise({ f: 5200 + 700 * ((i * 5) % 7), q: 9, dur: 0.02, gain: 0.3 - 0.03 * i, t: 0.1 + 0.055 * i + 0.012 * ((i * 3) % 4) });
    },
    // it has got there: wood creaks as it takes hold
    vineShut: (a, { done = false } = {}) => {
      a.tone({ type: 'sawtooth', f: done ? 150 : 120, f2: done ? 210 : 175, dur: 0.16, a: 0.03, gain: 0.12 });
      a.noise({ f: 700, f2: 1300, q: 5, dur: 0.14, a: 0.03, gain: 0.26 });
      a.noise({ f: 2400, q: 6, dur: 0.03, gain: 0.3, t: 0.17 });
      a.tone({ type: 'triangle', f: done ? 392 : 294, dur: 0.18, gain: 0.12, t: 0.17 });
    },
    // dry leaves, all the way down
    vineWither: (a) => {
      a.noise({ f: 5200, f2: 1300, q: 1.2, dur: 0.42, a: 0.03, gain: 0.26 });
      a.noise({ f: 2600, f2: 700, q: 2, dur: 0.3, a: 0.05, gain: 0.16, t: 0.12 });
      a.tone({ type: 'triangle', f: 520, f2: 180, dur: 0.4, a: 0.02, gain: 0.1 });
    },
    // a shoot comes out of the earth
    vineSprout: (a) => {
      a.tone({ type: 'sine', f: 330, f2: 660, dur: 0.1, a: 0.01, gain: 0.14 });
      a.noise({ f: 1700, f2: 3200, q: 2, dur: 0.06, a: 0.01, gain: 0.12, t: 0.03 });
    },
    // frost runs over the glass: it creaks, and a cold fifth hangs in the air
    vineFrost: (a) => {
      a.noise({ f: 7200, f2: 2600, q: 2.2, dur: 0.38, a: 0.04, gain: 0.3 });
      for (let i = 0; i < 6; i++) a.noise({ f: 4200 + 900 * ((i * 3) % 5), q: 12, dur: 0.02, gain: 0.26, t: 0.03 + 0.05 * i });
      a.tone({ type: 'sine', f: 1568, dur: 0.6, a: 0.03, gain: 0.12, t: 0.05 });
      a.tone({ type: 'sine', f: 2349, dur: 0.6, a: 0.03, gain: 0.09, t: 0.11 });
      a.tone({ type: 'triangle', f: 3136, dur: 0.4, gain: 0.05, t: 0.17 });
    },
    // ice breaks, and the pieces ring
    vineShatter: (a, { gain = 1, much = 0.5 } = {}) => {
      const g = Math.max(0.5, gain);
      a.noise({ f: 6800, f2: 2400, q: 1.4, dur: 0.1, gain: 0.55 * g });
      a.noise({ f: 1700, f2: 600, q: 0.8, dur: 0.14 + 0.1 * much, gain: 0.3 * g, t: 0.02 });
      [2637, 3520, 4186, 3136].forEach((f, i) => a.tone({ type: 'sine', f, dur: 0.2 + 0.04 * i, gain: 0.1 * g, t: 0.03 + 0.045 * i }));
    },
    // and it is over: two drops
    vineThaw: (a) => {
      a.tone({ type: 'sine', f: 1320, f2: 880, dur: 0.09, gain: 0.16 });
      a.tone({ type: 'sine', f: 990, f2: 660, dur: 0.12, gain: 0.16, t: 0.16 });
      a.noise({ f: 2200, f2: 900, q: 1.5, dur: 0.25, a: 0.08, gain: 0.08, t: 0.05 });
    },
  },
};
