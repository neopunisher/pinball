// Gravity well: a planet that draws every ball near it. Fast balls bend their way around it, slower ones go into orbit.
//   { id, x, y, r: 16, core: 2.4, force: 6000, hold: 4, on: true, points: 100 }
//     r: how far it reaches. core: how big the planet itself is, 0: nothing to run into. hold: s, then it lets a ball go
//     force: cm/s², in its middle. It takes 4000 or more to bend a shot, the slope pulls with 120. Below 0 it pushes balls away
// Events: 'well' { phase: 'enter' | 'leave' | 'hit' | 'go', ball }   'go': it has held the ball for long enough
import { within } from './bowls.js';

const RISE = 0.4; // s: to come on, and to die down
const REST = 2; // s: a ball that has been let go feels nothing for so long, and until it has left

export default {
  list: 'wells',
  defaults: { r: 16, core: 2.4, force: 6000, hold: 4, on: true },
  check(d) {
    const c = { ...this.defaults, ...d };
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y'];
    const err = within(c, { r: [5, 60], core: [0, 8], force: [-12000, 12000], hold: [0.5, 20] });
    if (c.core > c.r / 2) err.push('its core is too big: at most half of r');
    return err;
  },
  build: () => ({ k: 0, guests: new Map() }), // guests: ball → { t: how long it has been here, free: when it may be caught again }
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  step(ph, it, h) {
    it.k = Math.max(0, Math.min(1, it.k + ((it.on ? 1 : -1) * h) / RISE));
    for (const [b, g] of it.guests) if (!b.alive || b.ride || b.held || (g.free < ph.time && Math.hypot(b.x - it.cfg.x, b.y - it.cfg.y) > it.cfg.r + 1)) {
      it.guests.delete(b);
      if (b.alive) ph.tell(it, 'well', { phase: 'leave', ball: b, x: b.x, y: b.y });
    }
  },
  ground(ph, it, b, G, h) {
    const c = it.cfg;
    const dx = c.x - b.x;
    const dy = c.y - b.y;
    const q = Math.hypot(dx, dy);
    if (q >= c.r || !it.k) return;
    let g = it.guests.get(b);
    if (!g) {
      it.guests.set(b, (g = { t: 0, free: 0 }));
      ph.tell(it, 'well', { phase: 'enter', ball: b, x: b.x, y: b.y });
    }
    if (g.free) return;
    if ((g.t += h) > c.hold && c.force > 0) {
      g.t = 0;
      g.free = ph.time + REST;
      ph.tell(it, 'well', { phase: 'go', ball: b, x: b.x, y: b.y });
      return;
    }
    const near = 1 - q / c.r;
    const a = (c.force * near * near * it.k) / (q || 1);
    G.ax += dx * a;
    G.ay += dy * a;
    // it draws every bit of the ball alike, so the ball rolls along with it. Slipping would cost it its speed, and no orbit would last
    b.ux += dx * a * h;
    b.uy += dy * a * h;
  },
  collide(ph, it, b) {
    if (!it.cfg.core) return;
    const sp = ph.round(b, it.cfg.x, it.cfg.y, it.cfg.core, ph.mats.rubber);
    if (sp <= 0) return;
    ph.impact(b, 'post', 'rubber', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (sp < 40 || it.cool > 0) return;
    it.cool = 0.2;
    it.hitT = ph.time;
    ph.tell(it, 'well', { phase: 'hit', ball: b, speed: sp });
  },
  hum: (it) => 0.12 * it.k + (it.guests.size ? 0.15 : 0),
  score: { well: (e) => (e.phase === 'hit' ? e.def.points ?? 100 : 0) },
  sound: { well: (e, play, pan) => { if (e.phase !== 'leave') play('well', { phase: e.phase, pan: pan(e.x) }); } },
  voices: {
    // it draws the ball down with a sigh, and lets it go with one that rises
    well: (a, p) => {
      if (p.phase === 'hit') {
        a.tone({ type: 'triangle', f: 420, f2: 140, dur: 0.3, gain: 0.24, body: 0.5 });
        a.noise({ f: 900, f2: 300, q: 1, dur: 0.12, gain: 0.3 });
        return;
      }
      const go = p.phase === 'go';
      a.tone({ type: 'triangle', f: go ? 180 : 560, f2: go ? 700 : 170, dur: 0.5, a: go ? 0.3 : 0.06, gain: go ? 0.1 : 0.13 });
      a.noise({ f: go ? 400 : 1800, f2: go ? 2400 : 400, q: 1.2, dur: 0.5, a: go ? 0.3 : 0.06, gain: go ? 0.12 : 0.16 });
    },
  },
};
