// Fire: a burner in the playfield. The flame does not push a ball, it heats it: one that rolls through often enough begins
// to glow, and then it burns for a while, whatever it meets.
//   { id, x, y, r: 2, tall: 12, hot: 0.35, burn: 10, on: true, points: 100 }
//     hot: how much one pass heats the ball; at 1 it catches fire. burn: for so many seconds. tall: of the flame, in cm
// b.heat: 0 cold … 1 on fire, b.burn: seconds left that it burns (both for plugins and for the renderer, on every ball).
// Events: 'fire' { phase: 'touch' | 'light' | 'out', ball }  it rolls into the flame, it catches fire, it has gone out
import { within } from './bowls.js';
import { located } from './shared.js';

const COOL = 0.04; // 1/s: how fast a ball cools down

export default {
  list: 'fires',
  defaults: { r: 2, tall: 12, hot: 0.35, burn: 10, on: true },
  check(d) {
    const c = { ...this.defaults, ...d };
    return located(c) ? within(c, { r: [0.5, 8], tall: [1, 60], hot: [0, 1], burn: [0, 60] }) : ['needs x and y'];
  },
  build: () => ({ k: 0, inside: new Set() }), // k: how high it burns just now, 0..1
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  step(ph, it, h) {
    it.k = Math.max(0, Math.min(1, it.k + (it.on ? 3 : -2) * h));
    for (const b of it.inside) if (!b.alive || b.ride || b.held) it.inside.delete(b);
    if (it !== ph.el.fires[0]) return; // one of them minds the balls
    for (const b of ph.balls) {
      if (b.burn > 0) {
        if ((b.burn -= h) > 0) continue;
        b.burn = 0;
        b.heat = 0.6;
        ph.tell(it, 'fire', { phase: 'out', ball: b, x: b.x, y: b.y });
      } else if (b.heat > 0) b.heat = Math.max(0, b.heat - COOL * h);
    }
  },
  sense(ph, it, b) {
    const inside = it.k > 0.5 && Math.hypot(b.x - it.cfg.x, b.y - it.cfg.y) < it.cfg.r + 0.5 * b.r && b.z - b.r < it.cfg.tall;
    if (!inside) { it.inside.delete(b); return false; }
    if (it.inside.has(b)) return false;
    it.inside.add(b);
    ph.tell(it, 'fire', { phase: 'touch', ball: b, x: b.x, y: b.y });
    b.heat = Math.min(1, (b.heat || 0) + it.cfg.hot);
    if (b.heat < 0.999) return false;
    const was = b.burn > 0;
    b.burn = it.cfg.burn;
    if (!was) ph.tell(it, 'fire', { phase: 'light', ball: b, x: b.x, y: b.y });
    return false;
  },
  cut: (it) => ({ x: it.cfg.x, y: it.cfg.y, r: it.cfg.r + 0.25 }), // the wood is open there
  hum: (it) => 0.25 * it.k,
  score: { fire: (e) => (e.phase === 'touch' ? e.def.points ?? 100 : e.phase === 'light' ? 10 * (e.def.points ?? 100) : 0) },
  sound: { fire: (e, play, pan) => play('fire', { phase: e.phase, pan: pan(e.x) }) },
  voices: {
    fire: (a, p) => {
      if (p.phase === 'out') { a.noise({ f: 5000, f2: 900, q: 0.8, dur: 0.5, gain: 0.16 }); return; }
      const k = p.phase === 'light' ? 1 : 0.5; // it catches fire, or was only singed
      a.noise({ f: 400, f2: 700 + 1300 * k, q: 0.7, dur: 0.75 * k, a: 0.03, gain: 0.3 + 0.3 * k });
      for (let i = 0; i < 4; i++) a.noise({ f: 2500 + 700 * (i % 3), q: 3, dur: 0.012, gain: 0.4 * k, t: 0.04 + 0.12 * i * k });
    },
  },
};
