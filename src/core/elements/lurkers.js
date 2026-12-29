// Something lives under the floor: a swelling that crawls about beneath the playfield, and lifts and pushes whatever rolls there.
//   { id, x, y, roam: 14, r: 7, h: 1.3, speed: 16, hunt: 0.6, on: true, points: 200 }
//     It wanders about up to `roam` cm from (x, y). r: how wide it is, h: how high. speed: cm/s
//     hunt: 0 it does not care, 1 it goes for every ball that comes near
// it.px, it.py: where it is; it.k: 0..1, how far it has risen. Off, it sinks away and stays where it is.
// Events: 'lurker' { phase: 'touch' | 'leave', ball }
import { within } from './bowls.js';
import { located } from './shared.js';

const RISE = 0.9; // s: to come up, and to sink away
const TURN = 3; // rad/s: how fast it can change its mind
const KEEP = 18; // cm: it stays this far away from the flippers

export default {
  list: 'lurkers',
  defaults: { roam: 14, r: 7, h: 1.3, speed: 16, hunt: 0.6, on: true },
  check(d) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { roam: [0, 50], r: [3, 20], h: [0.2, 4], speed: [0, 80], hunt: [0, 1] });
    if (c.h > 0.3 * c.r) err.push('is too steep: h at most 0.3 of r');
    if (c.y - c.roam - c.r < KEEP) err.push(`comes too close to the flippers: y - roam - r must be ${KEEP} or more`);
    return err;
  },
  build: (ph, { cfg }) => ({ px: cfg.x, py: cfg.y, way: 0, go: 0, goal: [cfg.x, cfg.y], k: 0, guests: new Set() }),
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  step(ph, it, h) {
    const c = it.cfg;
    it.k = Math.max(0, Math.min(1, it.k + ((it.on ? 1 : -1) * h) / RISE));
    for (const b of it.guests) if (!b.alive || b.ride || b.held) it.guests.delete(b);
    if (!it.k) { it.go = 0; return; }
    if (Math.hypot(it.goal[0] - it.px, it.goal[1] - it.py) < 2) { // on to the next place
      const a = 2 * Math.PI * ph.rand();
      const q = c.roam * Math.sqrt(ph.rand());
      it.goal = [c.x + q * Math.cos(a), c.y + q * Math.sin(a)];
    }
    let [tx, ty] = [it.goal[0] - it.px, it.goal[1] - it.py];
    let near = c.roam + c.r;
    for (const b of ph.balls) {
      const d = Math.hypot(b.x - c.x, b.y - c.y);
      if (c.hunt && !b.ride && !b.held && d < near) {
        near = d;
        const l = Math.hypot(tx, ty) || 1;
        const m = Math.hypot(b.x - it.px, b.y - it.py) || 1;
        tx = ((1 - c.hunt) * tx) / l + (c.hunt * (b.x - it.px)) / m;
        ty = ((1 - c.hunt) * ty) / l + (c.hunt * (b.y - it.py)) / m;
      }
    }
    let off = Math.atan2(ty, tx) - it.way;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    it.way += Math.max(-TURN * h, Math.min(TURN * h, off));
    // it slows down for a sharp turn, and at the edge of its ground
    const want = c.speed * (it.on ? Math.max(0.25, Math.cos(off)) : 0);
    it.go += Math.max(-40 * h, Math.min(40 * h, want - it.go));
    it.px += it.go * Math.cos(it.way) * h;
    it.py += it.go * Math.sin(it.way) * h;
    const d = Math.hypot(it.px - c.x, it.py - c.y);
    if (d > c.roam) { it.px = c.x + ((it.px - c.x) * c.roam) / d; it.py = c.y + ((it.py - c.y) * c.roam) / d; }
  },
  ground(ph, it, b, G) {
    const c = it.cfg;
    const dx = b.x - it.px;
    const dy = b.y - it.py;
    const q = Math.hypot(dx, dy);
    if (!it.k || q >= c.r) {
      if (it.guests.delete(b)) ph.tell(it, 'lurker', { phase: 'leave', ball: b, x: b.x, y: b.y });
      return;
    }
    const tall = c.h * it.k * it.k * (3 - 2 * it.k);
    const s = q > 1e-6 ? (-0.5 * tall * Math.PI * Math.sin((Math.PI * q) / c.r)) / (c.r * q) : 0;
    G.z += 0.5 * tall * (1 + Math.cos((Math.PI * q) / c.r));
    G.sx += s * dx;
    G.sy += s * dy;
    G.rise -= it.go * (s * dx * Math.cos(it.way) + s * dy * Math.sin(it.way)); // the floor comes up in front of it
    if (it.guests.has(b) || b.z - b.r > G.z + 0.3) return;
    it.guests.add(b);
    ph.tell(it, 'lurker', { phase: 'touch', ball: b, x: b.x, y: b.y });
  },
  hum: (it) => 0.2 * it.k,
  score: { lurker: (e) => (e.phase === 'touch' ? e.def.points ?? 200 : 0) },
  sound: { lurker: (e, play, pan) => { if (e.phase === 'touch') play('lurker', { pan: pan(e.x) }); } },
  voices: {
    lurker: (a) => {
      a.tone({ type: 'sawtooth', f: 62, f2: 44, dur: 0.5, a: 0.06, gain: 0.14 });
      a.tone({ type: 'sawtooth', f: 311, f2: 208, dur: 0.45, a: 0.06, gain: 0.07 });
      a.noise({ f: 260, f2: 120, q: 1.2, dur: 0.45, a: 0.08, gain: 0.2 });
    },
  },
};
