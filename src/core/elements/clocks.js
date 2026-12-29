// Time machine: a clock in the playfield. While it is lit, a ball that is lost is not lost: for that ball time runs
// backwards, along the way it came, until it is up the table again. Then it goes on from there, for a moment in slow motion.
//   { id, x, y, r: 3, back: 2.5, each: false, on: false }
//     back: how many seconds it is taken back, or more, until it is a loose ball in the upper part of the table
//     each: true: lit again with every new ball. It works once, then the rules have to light it again ({ part: id, on: true })
// Events: 'clock:lit' { on }     'clock' { phase: 'back' | 'go', ball }
import { within } from './bowls.js';
import { located } from './shared.js';

const RATE = 1 / 60; // s: how often it notes where every ball is
const MEMORY = 9; // s
const FAST = 3.2; // how much faster than it came the ball goes back
const HIGH = 0.3; // of the table's length: from below there it would be lost again before anyone could help it
const SLOW = [0.35, 1.1]; // how slow time runs when it lets go of the ball, and for how long
const SWERVE = 0.12; // rad: nobody steps into the same river twice
const tick = (a, t, f, gain) => a.noise({ f, q: 7, dur: 0.014, gain, t });
const FIELDS = ['x', 'y', 'z', 'r', 'vx', 'vy', 'vz', 'ux', 'uy', 'wz'];

export default {
  list: 'clocks',
  defaults: { r: 3, back: 2.5, each: false, on: false },
  ghost: true,
  cut: ({ cfg: c }) => ({ x: c.x, y: c.y, r: c.r }),
  check(d) {
    const c = { ...this.defaults, ...d };
    return located(c) ? within(c, { r: [1, 10], back: [0.5, MEMORY - 1] }) : ['needs x and y'];
  },
  build: () => ({ past: new Map(), tick: 0, angle: 0, trips: new Map() }), // past: ball → what it did; trips: ball → { from, to, sec }
  fresh(ph, it) {
    if (it.cfg.each) it.el.set(ph, it, true);
  },
  set(ph, it, on) {
    if (it.on === !!on) return;
    it.on = !!on;
    ph.tell(it, 'clock:lit', { on: it.on });
  },
  step(ph, it, h) {
    it.angle += h * (it.trips.size ? -12 : it.on ? 1 : 0.05); // its hand, for the renderer
    if ((it.tick += h) < RATE) return;
    it.tick -= RATE;
    for (const b of it.past.keys()) if (!b.alive) { it.past.delete(b); it.trips.delete(b); }
    for (const b of ph.balls) {
      if (b.held === it) continue;
      let l = it.past.get(b);
      if (!l) it.past.set(b, (l = []));
      if (l.length > MEMORY / RATE) l.shift();
      const s = { free: !b.ride && !b.held };
      for (const k of FIELDS) s[k] = b[k];
      l.push(s);
    }
  },
  lost(ph, it, b) {
    const l = it.past.get(b);
    if (!it.on || !l) return false;
    let to = l.length - 1 - Math.round(it.cfg.back / RATE);
    while (to >= 0 && !(l[to].free && l[to].y > HIGH * ph.layout.length && l[to].x < ph.layout.laneX)) to--;
    if (to < 0) return false; // it has only just come, and has not been up there yet
    it.el.set(ph, it, false);
    it.trips.set(b, { from: l.length - 1, to, sec: ((l.length - 1 - to) * RATE) / FAST });
    ph.grab(it, b, b.x, b.y);
    it.held = null; // it can take several at the same time
    ph.tell(it, 'clock', { phase: 'back', ball: b, x: b.x, y: b.y });
    return true;
  },
  held(ph, it, b, h) {
    const trip = it.trips.get(b);
    const l = it.past.get(b);
    b.trip = (b.trip || 0) + h;
    const u = Math.min(1, b.trip / trip.sec);
    const at = trip.from + (trip.to - trip.from) * u * u * (3 - 2 * u);
    const i = Math.min(l.length - 2, Math.floor(at));
    const f = at - i;
    const [x, y] = [b.x, b.y];
    for (const k of ['x', 'y', 'z', 'r']) b[k] = l[i][k] + (l[i + 1][k] - l[i][k]) * f;
    b.vx = b.ux = (b.x - x) / h;
    b.vy = b.uy = (b.y - y) / h;
    if (u < 1) return;
    const s = l[trip.to];
    l.length = trip.to; // that has not happened now
    it.trips.delete(b);
    b.trip = 0;
    ph.letGo(b);
    for (const k of FIELDS) b[k] = s[k];
    b.odd = true; // it may have had another size then: from there it goes on to the one it has now
    const a = (ph.rand() - 0.5) * 2 * SWERVE;
    [b.vx, b.vy] = [b.vx * Math.cos(a) - b.vy * Math.sin(a), b.vx * Math.sin(a) + b.vy * Math.cos(a)];
    ph.slow(...SLOW);
    ph.tell(it, 'clock', { phase: 'go', ball: b, x: b.x, y: b.y });
  },
  hum: (it) => (it.trips.size ? 1 : 0),
  score: { clock: (e) => (e.phase === 'back' ? { say: 'TIME RUNS BACK' } : 0) },
  sound: {
    clock: (e, play, pan) => play(e.phase === 'back' ? 'timeBack' : 'timeGo', { pan: pan(e.x) }),
    'clock:lit': (e, play, pan) => { if (e.on) play('timeLit', { pan: pan(e.x) }); },
  },
  voices: {
    timeBack: (a) => {
      for (let i = 0; i < 9; i++) tick(a, 0.02 + i * 0.085, i % 2 ? 2100 : 2600, 0.4);
      a.tone({ type: 'sawtooth', f: 90, f2: 720, dur: 0.85, a: 0.5, gain: 0.05 });
      a.noise({ f: 400, f2: 5200, q: 1.5, dur: 0.85, a: 0.7, gain: 0.12 });
    },
    timeGo: (a) => { a.tone({ type: 'sine', f: 1320, f2: 110, dur: 0.6, gain: 0.14 }); },
    timeLit: (a) => {
      for (const i of [0, 1]) {
        tick(a, i * 0.16, i ? 2100 : 2600, 0.6);
        a.tone({ type: 'triangle', f: i ? 1050 : 1300, dur: 0.06, gain: 0.32, t: i * 0.16 });
      }
    },
  },
};
