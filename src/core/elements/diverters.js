// Diverter: a flap on a coil. It turns between two angles and sends the ball one way or the other. On the playfield it is
// a wall; where a ramp has switch: { by: 'this id', to: 'other ramp' }, a ball leaving that ramp takes the other one
// while the diverter is on.
//   { id, x, y, len: 4, a0Deg: 60, a1Deg: 120, z: 0, on: false, every: 0 }
//     x, y: its hinge; on a ramp put it where the two ways part, and let the flap close one of them. len: 1 to 20. It is
//     1.1 cm thick at the hinge and 0.6 at the tip: either way it lies, leave a ball 2.8 cm to pass a wall, or no gap
//     a0Deg off, a1Deg on; it turns straight from one to the other (350 to 370, not 350 to 10)
//     z: above 0 it sits up on a ramp, and does not touch balls on the playfield.
//     every: flips by itself after so many balls through the ramp it switches (0 = only the rules move it)
// Events: 'diverter' { on }
import { nook, over, roof } from './kickbacks.js';

export const FLAP = { base: 0.55, tip: 0.28, tall: 2.2 }; // cm: half its thickness at the hinge and at the tip, and its height
const STEEL = { e: 0.45, fade: 0.3, mu: 0.1 };
const QUICK = 24; // rad/s the coil gets it up to, but never the tip above TIP cm/s
const TIP = 110;
const PULL = 3000; // rad/s²
const LATE = 0.5; // s: a swing takes a tenth of this. Later than that a ball is jammed behind the flap, so it goes back
const EASE = 0.4; // for this long, lets the ball roll away and tries again. Each time in a row it waits twice as long

const C = { x: 0, y: 0, t: 0, rad: 0, d: 0 };
/** The point of the flap's middle line that is nearest to the ball, seen from the hinge: at t, 0..1 along it, where it is 2 × rad thick. */
function nearest(it, b) {
  const { len } = it.cfg;
  const dx = b.x - it.def.x;
  const dy = b.y - it.def.y;
  const c = Math.cos(it.a);
  const s = Math.sin(it.a);
  C.t = Math.max(0, Math.min(1, (dx * c + dy * s) / len));
  C.rad = FLAP.base + (FLAP.tip - FLAP.base) * C.t;
  C.x = c * len * C.t;
  C.y = s * len * C.t;
  C.d = Math.hypot(dx - C.x, dy - C.y);
}

export default {
  list: 'diverters',
  defaults: { len: 4, a0: Math.PI / 3, a1: (2 * Math.PI) / 3, z: 0, on: false, every: 0 },
  check(d, L) {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) return ['needs x and y'];
    const c = { ...this.defaults, ...d };
    if (!(c.len >= 1 && c.len <= 20)) return ['len must be between 1 and 20'];
    const err = [];
    for (const k of c.z > 0 ? [] : ['a0', 'a1']) {
      if (Math.abs(Math.sin(c[k])) < 0.05) err.push(`${k}Deg: a ball comes to rest on a flap that lies level, so slope it by 3 degrees or more`);
      const trap = nook(L, [[[c.x, c.y, FLAP.base], [c.x + c.len * Math.cos(c[k]), c.y + c.len * Math.sin(c[k]), FLAP.tip]]]);
      if (trap) err.push(`${k}Deg: ${trap}`);
    }
    if ((d.z > 0 || d.every) && !L.ramps.some((r) => r.switch?.by === d.id)) err.push(`steers no ramp: one of them needs "switch": { "by": "${d.id}", "to": "the other ramp" }`);
    return err;
  },
  build: (ph, it) => ({ a: it.on ? it.cfg.a1 : it.cfg.a0, w: 0, late: 0, ease: 0, rest: EASE, count: 0, last: null, gap: 0, pushed: null, pushT: -1 }),
  step(ph, it, h) {
    const { x, y } = it.def;
    const { len, a0, a1 } = it.cfg;
    // the ball that makes it flip has to be past the flap first: out of its reach, and going away from it
    const b = it.last;
    if (b) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (!b.alive || (d > len + b.r && d > it.gap)) it.el.set(ph, it, !it.on);
      it.gap = d;
    }
    if (it.ease > 0) it.ease -= h;
    const to = it.on === (it.ease > 0) ? a0 : a1;
    if (it.a === to) {
      it.late = 0;
      if (it.ease <= 0) it.rest = EASE;
      return;
    }
    const way = Math.sign(to - it.a);
    const dw = way * Math.min(QUICK, TIP / len) - it.w;
    it.w += Math.max(-PULL * h, Math.min(PULL * h, dw));
    it.a += it.w * h;
    if ((to - it.a) * way <= 0) {
      it.a = to;
      it.w = 0;
    }
    it.late += h;
    if (it.late > LATE) {
      it.late = 0;
      it.ease = it.rest;
      it.rest = Math.min(8, it.rest * 2);
    }
  },
  ground(ph, it, b, g) {
    if (it.cfg.z > 0 || b.z - b.r < 0.5) return;
    nearest(it, b);
    if (C.d < C.rad + b.r) roof(b, g, FLAP.tall, C.d, b.x - it.def.x - C.x, b.y - it.def.y - C.y);
  },
  collide(ph, it, b) {
    if (it.cfg.z > 0) return;
    nearest(it, b);
    const deep = b.r + C.rad - C.d;
    if (deep <= 0 || over(b, FLAP.tall, C.d)) return;
    const { x, y } = it.def;
    if (it.pushed === b && it.pushT === ph.time && it.w * (C.x * (b.y - y) - C.y * (b.x - x)) > 0) {
      // pushed clear a moment ago: if it is back, it is up against something, and the flap has to give
      if (deep < 0.01) return;
      const { a0, a1, len } = it.cfg;
      const back = it.a - (Math.sign(it.w) * deep) / Math.max(0.1, len * C.t);
      it.a = Math.max(Math.min(a0, a1), Math.min(Math.max(a0, a1), back));
      it.w = 0;
      return;
    }
    const pressed = ph.time - it.pushT < 0.04;
    it.pushed = b;
    it.pushT = ph.time;
    const sp = ph.round(b, x + C.x, y + C.y, C.rad, STEEL, -it.w * C.y, it.w * C.x);
    if (sp > 0 && !pressed) ph.impact(b, 'wall', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  passed(ph, it, b) {
    if (!it.cfg.every || ++it.count < it.cfg.every) return;
    it.last = b;
    it.gap = Infinity;
  },
  set(ph, it, on) {
    it.last = null;
    if (it.on === !!on) return;
    it.on = !!on;
    it.count = it.late = it.ease = 0;
    ph.tell(it, 'diverter', { on: it.on });
  },
  sound: { diverter: (e, play, pan) => play('diverter', { on: e.on, pan: pan(e.x) }) },
  voices: {
    // a light coil, and the steel flap slaps against its stop at the end of the swing; the way back is the duller one
    diverter: (a, p) => {
      const back = p.on === false ? 0.7 : 1;
      a.coil({ gain: 0.32, f: 150 * back, dur: 0.07, clack: 2300 * back, buzz: 0.015 });
      a.noise({ dur: 0.018, gain: 0.55, f: 2100 * back, q: 3, t: 0.048, body: 0.5 });
      a.ring({ f: 1450 * back, gain: 0.07, dur: 0.16, t: 0.048, ratios: [1, 1.83, 2.71] });
    },
  },
};
