// Saving magnet: a magnet beside an outlane that the player switches on with LAUNCH while the ball is in reach. It pulls
// the ball in, holds it on its core and throws it back up the table. One without iron in it (glass, gold) it leaves alone.
//   { id, x, y, r: 8, strength: 3800, secs: 1.4, on: true, each: true }
//     x, y: its core, with a ring 7 cm across. r: how far it reaches, 3 to 20. strength: its pull at the core, cm/s².
//     secs: how long it stays on, from the press to the throw, 0.1 or more
//     on: charged. One use empties it, and the rules can charge it again.
//     each: charged again with every new ball. Left out, only a magnet that starts charged is
// Events: 'magnasave' { phase: 'on' | 'off' | 'lit', ball }
import { located } from './shared.js';
export const CORE = 1.6; // cm, its steel core
const BRAKE = 30; // per second at the core: a steel ball is slowed in a strong field, not only pulled
const THROW = 104; // cm/s, which leaves 74 when the ball has started to roll
const LEAN = 0.23; // radians off straight up: over the middle of the table and down to the far flipper
const EARLY = 0.25; // s a press counts for, if the ball is not in reach yet

/** How far away a ball is that the magnet can pull: not one in the air, on a ramp, in the plunger lane or without iron in it. */
const away = (ph, it, b) => (b.held || b.ride || b.z - b.r > 1.5 || b.x > ph.layout.laneX || b.matter.iron < 0.3 ? Infinity : Math.hypot(b.x - it.def.x, b.y - it.def.y));

function pull(ph, it) {
  if (!it.on || it.left > 0) return;
  let ball = null;
  let near = it.cfg.r;
  for (const b of ph.balls) {
    const d = away(ph, it, b);
    if (d < near) { near = d; ball = b; }
  }
  if (!ball) return;
  it.on = false;
  it.left = it.cfg.secs;
  it.armed = 0;
  ph.tell(it, 'magnasave', { phase: 'on', ball });
}
function letGo(ph, it) {
  it.left = 0;
  let ball = null;
  for (const b of ph.balls) {
    if (away(ph, it, b) > CORE + ph.r) continue;
    ball = b;
    const v = ph.coil(THROW);
    b.vx += Math.sin(LEAN) * v * Math.sign(ph.layout.width / 2 - it.def.x);
    b.vy += Math.cos(LEAN) * v;
  }
  ph.tell(it, 'magnasave', { phase: 'off', ball });
}

export default {
  list: 'magnasaves',
  defaults: { r: 8, strength: 3800, secs: 1.4, on: true },
  check(d) {
    if (!located(d)) return ['needs x and y'];
    const { r, strength, secs } = { ...this.defaults, ...d };
    const err = [];
    if (!(r >= 3 && r <= 20)) err.push('r must be between 3 and 20');
    if (!(strength > 0)) err.push('strength must be more than 0');
    if (!(secs >= 0.1)) err.push('secs must be 0.1 or more');
    return err;
  },
  build: (ph, it) => ({
    each: it.cfg.each ?? it.on,
    left: 0, // s it is still pulling
    armed: 0, // until when a press counts
  }),
  step(ph, it, h) {
    if (it.left > 0) {
      it.left -= h;
      if (it.left <= 0) letGo(ph, it);
    } else if (ph.time < it.armed) pull(ph, it);
  },
  ground(ph, it, b, g) {
    if (it.left <= 0) return;
    const { r, strength } = it.cfg;
    const d = away(ph, it, b);
    if (d >= r) return;
    const k = (1 - d / r) * (1 - d / r);
    const a = (strength * k * b.matter.iron) / Math.max(1, d); // over the core it eases to nothing, so the ball lies still there
    g.ax += (it.def.x - b.x) * a;
    g.ay += (it.def.y - b.y) * a;
    g.drag += BRAKE * k * b.matter.iron;
  },
  action(ph, it, pressed) {
    if (!pressed) return;
    it.armed = ph.time + EARLY;
    pull(ph, it);
  },
  set(ph, it, on) {
    if (!on && it.left > 0) letGo(ph, it);
    if (it.on === !!on) return;
    it.on = !!on;
    if (it.on) ph.tell(it, 'magnasave', { phase: 'lit' });
  },
  fresh(ph, it) {
    if (it.each) it.el.set(ph, it, true);
  },
  hum: (it) => (it.left > 0 ? 1.2 : 0),
  score: { magnasave: (e) => (e.phase === 'on' ? { say: 'MAGNA-SAVE' } : 0) },
  sound: { magnasave: (e, play, pan) => play({ on: 'magnasaveOn', off: 'magnasaveOff', lit: 'magnasaveLit' }[e.phase], { ball: !!e.ball, pan: pan(e.x) }) },
  voices: {
    // a big relay closes and the winding swells up to its full growl
    magnasaveOn: (a) => {
      a.noise({ dur: 0.02, gain: 0.5, f: 1500, q: 1.6, body: 0.6 });
      a.tone({ type: 'sawtooth', f: 50, f2: 118, dur: 0.5, gain: 0.12, a: 0.06, body: 0.4 });
      a.tone({ type: 'sawtooth', f: 200, f2: 472, dur: 0.45, gain: 0.1, a: 0.05 });
    },
    // the field breaks down; a ball that lay on the core rings off it and hisses away
    magnasaveOff: (a, p) => {
      a.tone({ type: 'sawtooth', f: 118, f2: 42, dur: 0.24, gain: 0.26, body: 0.7 });
      a.noise({ dur: 0.02, gain: 0.5, f: 1900, q: 1.6 });
      if (!p.ball) return;
      a.ring({ f: 1480, gain: 0.12, dur: 0.3 });
      a.noise({ dur: 0.22, gain: 0.7, f: 700, f2: 3600, q: 1.4, a: 0.03 });
    },
    // charged: a condenser whines up and the lamps click on
    magnasaveLit: (a) => {
      a.tone({ f: 420, f2: 1500, dur: 0.34, gain: 0.13, a: 0.04 });
      a.noise({ dur: 0.014, gain: 0.45, f: 3400, q: 2.5, t: 0.33 });
    },
  },
};
