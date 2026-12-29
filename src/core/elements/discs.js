// Spinning disc: a turntable set flush into the playfield. It moves the ball by friction alone: a fast shot
// hardly notices, a slow ball is carried round and flung off the edge. (A rolling ball only picks up two
// sevenths of the speed of what it rolls on, so a disc has to turn fast to be felt.)
//   { id, x, y, r: 7, speed: 26, grip: 0.45, on: true, colors: ['#f33', '#fc3'], points: 100 }
//     speed: rad/s, negative = clockwise. grip: of rubber 0.45, of steel 0.1. colors: of its swirl, else the machine's own
// Off, it runs down and stands still, and pays nothing. api.part(id).on({ pace: 2 }) lets it turn twice as fast, with a minus the
// other way round. With every new ball it is again as the table says.
// Events: 'disc' { ball, speed }  a ball has rolled onto it
import { inBowl, solid, within } from './bowls.js';
import { located } from './shared.js';

const SPIN_UP = 1.6; // 1/s: how quickly the motor brings it up to speed, and how it runs down
const SLACK = 2; // cm: a ball has left once it is this far outside, so that one that bounces off a wall there counts once

export default {
  list: 'discs',
  defaults: { r: 7, speed: 26, grip: 0.45, on: true },
  types: { list: 'colors' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    return [...within(c, { r: [2.5, 14], speed: [-100, 100], grip: [0, 2] }), ...inBowl(L, [solid([c.x, c.y], undefined, c.r)])];
  },
  build: () => ({ angle: 0, w: 0, pace: 1, riders: [] }),
  fresh(ph, it) {
    it.on = it.cfg.on;
    it.pace = 1;
  },
  set(ph, it, on, { pace } = {}) {
    it.on = !!on;
    if (Number.isFinite(pace)) it.pace = pace;
  },
  step(ph, it, h) {
    it.w += ((it.on ? it.cfg.speed * it.pace : 0) - it.w) * SPIN_UP * h;
    it.angle += it.w * h;
    for (let i = it.riders.length - 1; i >= 0; i--) {
      const b = it.riders[i];
      if (!b.alive || b.ride || b.held) it.riders.splice(i, 1);
    }
  },
  ground(ph, it, b, g) {
    const dx = b.x - it.cfg.x;
    const dy = b.y - it.cfg.y;
    const was = it.riders.includes(b);
    const q = Math.hypot(dx, dy);
    if (was && q > it.cfg.r + SLACK) it.riders.splice(it.riders.indexOf(b), 1);
    if (q >= it.cfg.r) return;
    g.mu = it.cfg.grip;
    g.vx = -it.w * dy;
    g.vy = it.w * dx;
    if (was || b.z - b.r > 0.3) return;
    it.riders.push(b);
    ph.tell(it, 'disc', { ball: b, speed: Math.abs(it.w) });
  },
  hum: (it) => Math.min(1, Math.abs(it.w) / 26) * 0.35,
  score: { disc: (e) => (e.speed > 1 ? e.def.points ?? 100 : 0) },
  sound: { disc: (e, play, pan) => { if (e.speed > 1) play('disc', { speed: e.speed, pan: pan(e.x) }); } },
  voices: {
    // the ball catches the moving surface: a short rubbery scuff that rises with the disc's speed
    disc: (a, p) => {
      const k = Math.min(1, (p.speed ?? 20) / 30);
      a.noise({ f: 500 + 900 * k, f2: 1400 + 1600 * k, q: 1.6, dur: 0.16, a: 0.02, gain: 0.12 + 0.18 * k });
      a.tone({ type: 'triangle', f: 90, f2: 150 + 60 * k, dur: 0.14, gain: 0.16 });
    },
  },
};
