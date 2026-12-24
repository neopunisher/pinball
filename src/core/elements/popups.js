// Pop-up: a post or a target that comes up out of the playfield when the rules ask for it.
//   { id, x, y, r: 0.9, kind: 'post' | 'target', on: false, secs: 0, points: 500, once: true }
//     post: rubber round a steel pin, to save a ball (between the flippers: x 26, y 8). target: a plastic drum that pays points;
//     a post pays only if points are given for it.
//     on: is it up when a new ball comes? Whatever the rules did with it before, every new ball finds it like this.
//     secs: goes down by itself after so long (0 = stays), not counting the time a ball waits to be plunged.
//     once: a target goes down when it is hit
// Raised close to a wall it holds a ball there until it goes down: leave 2.8 cm between them if that is not wanted.
// ph.setPart(id, true, { secs: 8 }) raises it, but not while a ball lies over it: then it waits until the ball has gone.
// Raising one that is up already starts its time again.
// Events: 'popup' { phase: 'up' | 'down' | 'hit', ball }
import { above, unbalance } from './captives.js';

export const HIGH = 2.6; // cm above the playfield when it is up
const RISE = 0.045; // s: a coil throws it up,
const DROP = 0.09; // a spring draws it down
const SOLID = 0.45; // on its way down it stops a ball until it is this far up

/** No ball over the place where it comes up. */
const clear = (ph, it) => ph.balls.every((b) => b.ride || Math.hypot(b.x - it.def.x, b.y - it.def.y) > b.r + it.cfg.r + 0.05);

export default {
  list: 'popups',
  defaults: { r: 0.9, kind: 'post', on: false, secs: 0, points: 500, once: true },
  check(d) {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) return ['needs x and y'];
    const err = [];
    if (d.r != null && !(d.r >= 0.4 && d.r <= 4)) err.push('r must be between 0.4 and 4');
    if (d.secs != null && !(d.secs >= 0)) err.push('secs must be 0 or more');
    if (d.kind && !['post', 'target'].includes(d.kind)) err.push(`kind "${d.kind}" is not known: use "post" or "target"`);
    return err;
  },
  // on: the rules want it up. up: it is, or on its way. z: how far it stands out, 0..1. left: seconds until it goes down
  build: (ph, it) => ({ up: false, z: 0, left: it.cfg.secs || Infinity }),
  set(ph, it, on, opts) {
    it.on = !!on;
    it.left = (opts.secs ?? it.cfg.secs) || Infinity;
  },
  fresh: (ph, it) => ph.setPart(it.def.id, it.cfg.on),
  step(ph, it, h) {
    if (it.up && it.left < Infinity && !(ph.balls.length === 1 && ph.waiting) && (it.left -= h) <= 0) it.on = false;
    if (it.on !== it.up && (!it.on || it.z > SOLID || clear(ph, it))) {
      it.up = it.on;
      ph.tell(it, 'popup', { phase: it.up ? 'up' : 'down' });
    }
    if (it.up) it.z = Math.min(1, it.z + h / RISE);
    else if (it.z > 0) it.z = Math.max(0, it.z - h / DROP);
  },
  ground(ph, it, b, g) { // a ball that comes down on top of it
    if (it.z > 0 && above(b, HIGH * it.z) && Math.hypot(b.x - it.def.x, b.y - it.def.y) < it.cfg.r + 0.6 * b.r) g.z = HIGH * it.z;
  },
  collide(ph, it, b) {
    if (!it.up && it.z <= SOLID) return;
    const { x, y } = it.def;
    const { r, kind, once } = it.cfg;
    if (Math.abs(b.x - x) > r + b.r || Math.abs(b.y - y) > r + b.r || above(b, HIGH)) return;
    const post = kind === 'post';
    const sp = ph.round(b, x, y, r, post ? ph.mats.rubber : ph.mats.plastic);
    if (sp <= 0) return;
    unbalance(ph, b);
    ph.impact(b, 'post', post ? 'rubber' : 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (ph.blow(b, sp) < 20 || it.cool > 0 || !it.up) return;
    it.cool = 0.15;
    it.hitT = ph.time;
    ph.tell(it, 'popup', { phase: 'hit', ball: b });
    if (!post && once) it.on = false;
  },
  sound: {
    popup: (e, play, pan) => play({ up: 'popupUp', down: 'popupDown', hit: e.item.cfg.kind === 'post' ? 'popupPost' : 'popupTarget' }[e.phase], { pan: pan(e.x) }),
  },
  voices: {
    // a coil under the playfield throws it up against its stop
    popupUp: (a) => {
      a.coil({ gain: 0.4, f: 150, dur: 0.08, clack: 1500, buzz: 0.02 });
      a.tone({ type: 'triangle', f: 260, f2: 620, dur: 0.06, gain: 0.26 });
      a.noise({ f: 2700, q: 3, dur: 0.018, gain: 0.7, t: 0.042 });
    },
    // the latch lets go and it drops into the hole
    popupDown: (a) => {
      a.noise({ f: 3100, q: 4, dur: 0.01, gain: 0.2 });
      a.tone({ type: 'triangle', f: 300, f2: 150, dur: 0.1, gain: 0.3, t: 0.03, body: 0.7 });
      a.noise({ f: 1100, q: 0.9, dur: 0.035, gain: 0.5, t: 0.08, body: 0.5 });
    },
    // the pin inside the rubber hums after a hit
    popupPost: (a) => {
      a.tone({ f: 128, f2: 92, dur: 0.12, gain: 0.18, body: 0.4 });
      a.tone({ type: 'triangle', f: 390, f2: 280, dur: 0.08, gain: 0.35, body: 0.6 });
      a.tone({ f: 1240, dur: 0.22, gain: 0.12 });
    },
    // a hollow plastic drum
    popupTarget: (a) => {
      a.tone({ type: 'triangle', f: 392, f2: 294, dur: 0.17, gain: 0.36, body: 0.5 });
      a.tone({ f: 1176, f2: 990, dur: 0.1, gain: 0.16 });
      a.noise({ f: 2600, q: 1.5, dur: 0.015, gain: 0.4 });
    },
  },
  score: { popup: (e) => (e.phase === 'hit' && (e.item.cfg.kind === 'target' || e.def.points) ? e.item.cfg.points : 0) },
};
