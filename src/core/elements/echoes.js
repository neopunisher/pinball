// Echo: the table remembers where every ball has been for the last few seconds. A ball that rolls through this ring while it is
// lit leaves an echo behind: the ball it was a moment ago goes the same way once more, and again, and whatever it hit then is
// hit again now: bumpers kick, targets fall, lanes and ramps count and pay. Nothing can stop an echo, and it stops nothing.
// At the end of a round it runs back to where it began. The ball that meets its own echo makes a paradox, which ends the echo.
// Echoes belong to a turn: they are gone when the last ball in play drains, and a new ball begins with none.
//   { id, x, y, r: 2.6, sec: 8, loops: 3, most: 3, wait: 2, on: true, points: 1000, meet: 5000, color: '#7fe9ff',
//     plays: ['bumper', 'sling', 'standup', 'drop', 'rollover', 'bash', 'ramp', 'spinner'] }
//     sec: how much of the past an echo is. loops: so often it goes round. most: so many echoes at a time; one more ends the oldest
//     wait: s before the ring makes another one. plays: what an echo does again. 'kicker' and 'hole' may be added: then it also
//     starts what a saucer or a hole starts, but takes no ball there.
//     Off, the ring is dark and makes nothing; the echoes that are on their way go on.
//   ph.setPart(id, true, { echo: true })   lights it, and makes an echo of the ball that came last at once
// it.echoes: [{ n, frames, t, p, sec, left, back, x, y, z, r, ball }]   t: where in its round it is (p: in frames), back: 0..1 while it
//   runs back. it.gone: { x, y, z, t, phase, n }, the one that ended last.
//   frames: x, y, z, r for every 1/60 s. ball: what the events of an echo name as their ball: { echo: true, alive: false, x, y, ... }
// Whatever an echo sets off says so: its event has `echo: true`.
// Events: 'echo' { phase: 'start' | 'loop' | 'end' | 'meet', count, ball, echo, loops }      count: how many echoes there are now
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { within } from './bowls.js';
import { located } from './shared.js';

const HZ = 60; // how often a ball's place is written down
const BACK = 0.55; // s: an echo takes so long to run back to its beginning
const YOUNG = 0.8; // s: so long the ball that made an echo cannot meet it
const PLAYS = ['bumper', 'sling', 'standup', 'drop', 'rollover', 'bash', 'ramp', 'spinner'];
const CAN = [...PLAYS, 'kicker', 'hole'];

/** What an echo does to the part it hit before, so that it looks and counts as hit: returns the event to tell, or null. */
function again(ph, name, e, ball) {
  const is = (o) => o.def.id === e.id;
  const at = { id: e.id, ball, x: ball.x, y: ball.y, echo: true };
  const now = ph.time;
  if (name === 'bumper') { const m = ph.bumpers.find(is); if (!m) return null; m.hitT = now; return { ...at, def: m.def, speed: e.speed }; }
  if (name === 'sling') { const m = ph.slings.find(is); if (!m) return null; m.hitT = now; return { ...at, def: m.def, speed: e.speed }; }
  if (name === 'standup') { const m = ph.standups.find(is); if (!m) return null; m.hitT = now; return { ...at, def: m.def, speed: e.speed }; }
  if (name === 'drop') {
    const m = ph.drops.find(is);
    if (!m || m.down) return null; // it is down already: there is nothing to hit
    m.down = true;
    m.hitT = now;
    return { ...at, def: m.def, bank: m.def.bank, speed: e.speed };
  }
  if (name === 'rollover') { const m = ph.rollovers.find(is); if (!m) return null; m.hitT = now; return { ...at, def: m.def, x: m.def.x, y: m.def.y }; }
  if (name === 'bash') {
    const m = ph.toys.find(is);
    if (!m) return null;
    Object.assign(m, { hitT: now, nx: e.nx ?? 0, ny: e.ny ?? 1, power: e.power ?? 0.5 });
    return { ...at, def: m.def, speed: e.speed, toy: m, x: m.def.x, y: m.def.y };
  }
  if (name === 'spinner') { const m = ph.spinners.find(is); if (!m) return null; m.omega = e.omega; return null; } // it turns, and tells of every turn itself
  if (name === 'ramp') { const m = ph.rides.find(is); return m ? { ...at, def: m.def, phase: 'exit', kind: m.kind } : null; }
  const m = (name === 'kicker' ? ph.kickers : ph.holes).find(is);
  return m ? { ...at, def: m.def, [name]: m, x: m.def.x, y: m.def.y } : null;
}

export default {
  list: 'echoes',
  defaults: { r: 2.6, sec: 8, loops: 3, most: 3, wait: 2, on: true, points: 1000, meet: 5000 },
  types: { texts: 'plays' },
  check(d) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { r: [1.5, 8], sec: [2, 20], loops: [1, 12], most: [1, 4], wait: [0.5, 30] });
    const odd = (c.plays || []).filter((n) => !CAN.includes(n));
    if (odd.length) err.push(`\`plays\` knows ${CAN.join(', ')}, but not ${odd.join(', ')}`);
    return err;
  },
  build: (ph, { cfg }) => ({ echoes: [], gone: null, tapes: new Map(), tick: 0, made: 0, plays: new Set(cfg.plays || PLAYS), lastT: -9, last: null, inside: new Set(), busy: false }),
  fresh(ph, it) {
    it.on = it.cfg.on;
    this.clear(ph, it);
  },
  /** The turn is over, or a new one begins: every echo ends, and the past is forgotten. */
  clear(ph, it) {
    while (it.echoes.length) this.end(ph, it, it.echoes[0], 'end');
    it.tapes.clear();
    it.inside.clear();
    it.last = null;
  },
  set(ph, it, on, opts = {}) {
    it.on = !!on;
    if (on && opts.echo) {
      const b = it.last?.alive ? it.last : ph.balls.find((o) => it.tapes.has(o));
      if (b) this.make(ph, it, b);
    }
  },
  /** The tape of a ball: where it was, as a ring of the last `sec` seconds, and what it hit. */
  tape(it, b) {
    let t = it.tapes.get(b);
    if (!t) it.tapes.set(b, (t = { f: new Float32Array(4 * Math.round(it.cfg.sec * HZ)), n: 0, i: 0, events: [] }));
    return t;
  },
  hear(ph, it, name, e) {
    if (name === 'drain' || name === 'ball:remove') {
      it.tapes.delete(e.ball);
      if (name === 'drain' && !ph.inPlay) this.clear(ph, it); // or they would go on scoring after the turn is over
      return;
    }
    if (it.busy || !it.plays.has(name) || e.echo) return;
    if (name === 'spinner') { // nobody says who turned it: the ball that is in it
      const b = ph.balls.find((o) => e.spinner?.inside.has(o.id));
      if (b && !e.spinner.told?.has(b.id)) { (e.spinner.told ||= new Set()).add(b.id); this.tape(it, b).events.push({ t: ph.time, name, id: e.id, omega: e.omega }); }
      if (e.spinner && !e.spinner.inside.size) e.spinner.told = null;
      return;
    }
    if (!e.ball?.alive || (name === 'ramp' && e.phase !== 'exit')) return;
    this.tape(it, e.ball).events.push({ t: ph.time, name, id: e.id, speed: e.speed, nx: e.toy?.nx, ny: e.toy?.ny, power: e.toy?.power });
  },
  step(ph, it, h) {
    if (++it.tick >= Math.round(1 / (HZ * h))) {
      it.tick = 0;
      for (const b of ph.balls) {
        if (b.shooter && b.x > ph.plunger.x0) continue; // what waits on the plunger has no past yet
        const t = this.tape(it, b);
        t.f.set([b.x, b.y, b.z, b.r], 4 * t.i);
        t.i = (t.i + 1) % (t.f.length / 4);
        t.n = Math.min(t.n + 1, t.f.length / 4);
        while (t.events.length && t.events[0].t < ph.time - it.cfg.sec) t.events.shift();
      }
    }
    for (let i = it.echoes.length - 1; i >= 0; i--) this.run(ph, it, it.echoes[i], h);
  },
  /** The last seconds of ball b go round from now on. */
  make(ph, it, b) {
    const t = it.tapes.get(b);
    if (!t || t.n < HZ) return null; // less than a second of it: not worth an echo
    const c = it.cfg;
    const size = t.f.length / 4;
    const frames = new Float32Array(4 * t.n);
    for (let k = 0; k < t.n; k++) frames.set(t.f.subarray(4 * ((t.i - t.n + k + size) % size), 4 * ((t.i - t.n + k + size) % size) + 4), 4 * k);
    const sec = t.n / HZ;
    const from = ph.time - sec;
    if (it.echoes.length >= c.most) this.end(ph, it, it.echoes[0], 'end');
    const e = {
      n: ++it.made, frames, sec, t: 0, p: t.n - 1, left: c.loops, back: 1, at: 0, age: 0, by: b, x: b.x, y: b.y, z: b.z, r: frames[3],
      events: t.events.filter((v) => v.t >= from).map((v) => ({ ...v, t: v.t - from })),
    };
    e.ball = { id: -e.n, echo: true, alive: false, ride: null, held: null, x: e.x, y: e.y, z: e.z, r: e.r, vx: 0, vy: 0, vz: 0, ux: 0, uy: 0, wz: 0, m: 1, odd: false, of: 'steel', was: 'steel', matter: ph.cfg.matter.steel };
    it.echoes.push(e);
    it.cool = c.wait;
    it.hitT = ph.time;
    ph.tell(it, 'echo', { phase: 'start', count: it.echoes.length, ball: b, echo: e, loops: e.left, x: b.x, y: b.y });
    return e;
  },
  end(ph, it, e, phase, ball = e.ball) {
    const i = it.echoes.indexOf(e);
    if (i < 0) return;
    it.echoes.splice(i, 1);
    it.gone = { x: e.x, y: e.y, z: e.z, t: ph.time, phase, n: e.n };
    ph.tell(it, 'echo', { phase, count: it.echoes.length, ball, echo: e, x: e.x, y: e.y });
  },
  /** An echo goes on by h: back to its beginning first, then along its way, doing again what was done. */
  run(ph, it, e, h) {
    const f = e.frames;
    const last = f.length / 4 - 1;
    e.age += h;
    let p;
    if (e.back > 0) { // backwards, quickly at first
      e.back = Math.max(0, e.back - h / BACK);
      p = last * e.back * e.back;
      if (!e.back) { e.t = 0; e.at = 0; }
    } else {
      e.t += h;
      for (; e.at < e.events.length && e.events[e.at].t <= e.t; e.at++) {
        const v = e.events[e.at];
        it.busy = true;
        const told = again(ph, v.name, v, e.ball);
        if (told) ph.emit(v.name, told);
        it.busy = false;
      }
      p = Math.min(last, e.t * HZ);
      if (e.t >= e.sec) {
        if (--e.left <= 0) { this.end(ph, it, e, 'end'); return; }
        e.back = 1;
        ph.tell(it, 'echo', { phase: 'loop', count: it.echoes.length, ball: e.ball, echo: e, loops: e.left, x: e.x, y: e.y });
      }
    }
    e.p = p;
    const i = Math.min(last - 1, Math.floor(p));
    const k = Math.max(0, p - i);
    const g = e.ball;
    const [x, y] = [e.x, e.y];
    for (const [n, o] of [['x', 0], ['y', 1], ['z', 2], ['r', 3]]) e[n] = g[n] = last ? f[4 * i + o] + (f[4 * i + 4 + o] - f[4 * i + o]) * k : f[o];
    g.vx = g.ux = (e.x - x) / h;
    g.vy = g.uy = (e.y - y) / h;
  },
  sense(ph, it, b, h) {
    // its own past: a paradox
    for (const e of it.echoes) {
      if (e.back > 0 || (e.by === b && e.age < YOUNG + BACK) || Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z) > b.r + e.r) continue;
      this.end(ph, it, e, 'meet', b);
      break;
    }
    const c = it.cfg;
    const inside = Math.hypot(b.x - c.x, b.y - c.y) < c.r && b.z - b.r < 1;
    const was = it.inside.has(b);
    if (inside && !was) {
      it.inside.add(b);
      it.last = b;
      if (it.on && it.cool <= 0) this.make(ph, it, b);
    } else if (!inside && was) it.inside.delete(b);
    return false;
  },
  hum: (it) => (it.on ? 0.1 : 0) + 0.08 * it.echoes.length,
  score: { echo: (e) => (e.phase === 'start' ? e.item.cfg.points : e.phase === 'meet' ? e.item.cfg.meet : 0) },
  sound: { echo: (e, play, pan) => play({ start: 'echoStart', loop: 'echoLoop', end: 'echoEnd', meet: 'echoMeet' }[e.phase], { n: e.count ?? 1, pan: pan(e.x) }) },
  voices: {
    // a tape that is wound back, and a bell where it begins again
    echoStart: (a, p = {}) => {
      a.noise({ f: 700, f2: 5200, q: 2.5, dur: 0.5, a: 0.3, gain: 0.2 });
      a.tone({ type: 'sawtooth', f: 180, f2: 1400, dur: 0.5, a: 0.3, gain: 0.07 });
      a.tone({ type: 'sine', f: 880 * pow(1.19, (p.n ?? 1) - 1), dur: 0.42, gain: 0.2, t: 0.5 });
    },
    echoLoop: (a, p = {}) => {
      a.noise({ f: 900, f2: 4200, q: 3, dur: 0.38, a: 0.2, gain: 0.12 });
      a.tone({ type: 'sine', f: 660 * pow(1.19, (p.n ?? 1) - 1), dur: 0.25, gain: 0.12, t: 0.36 });
    },
    echoEnd: (a) => {
      a.tone({ type: 'sine', f: 990, f2: 330, dur: 0.4, gain: 0.14 });
      a.noise({ f: 3000, f2: 500, q: 2, dur: 0.3, gain: 0.1 });
    },
    // both at once, a little apart: it should not be possible
    echoMeet: (a) => {
      for (const [f, t] of [[523, 0], [527, 0], [784, 0.07], [790, 0.07], [1046, 0.14], [1054, 0.14]]) a.tone({ type: 'triangle', f, f2: f * 1.5, dur: 0.5, gain: 0.11, t });
      a.noise({ f: 6000, f2: 900, q: 2, dur: 0.3, gain: 0.3 });
    },
  },
};
