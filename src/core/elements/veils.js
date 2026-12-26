// Veil: a wall, a post, a bumper or a target that is there in one of two worlds only. The table is in one world at a time: what
// belongs to it is solid, what belongs to the other is a faint picture of itself that balls go straight through. The player's
// launch button changes the world while a ball is in play, and so can the rules. The change spreads over the table from where
// the ball is, and nothing turns solid on top of a ball: it waits until the ball has left.
//   { id, world: 'b', a: [x, y], b: [x, y], mat: 'rubber', color }     a wall. kind: 'target': it tells when it is hit, and pays
//   { id, world: 'b', path: [[x, y], [x, y], ...] }                    a wall through several points
//   { id, world: 'a', x, y, r: 1.3, kick: 0 }                          a post. With kick (cm/s) it is a bumper, and pays as well
//   world: 'a' or 'b'. points: what a target or a bumper pays, 500 if nothing is said
//   For all of them, in physics.json: "veils": { "start": "a", "wait": 0.5, "spread": 320, "button": true }
//     start: the world every ball begins in. wait: s between two changes. spread: cm/s, how fast a change crosses the table
//     button: false leaves the change to the rules
//   ph.setPart(id, true)   brings the world this veil is in, ph.setPart(id, false) the other one.
//   ph.setPart(id, true, { world: 'b', at: [x, y] })   brings that world, from there
// worldOf(ph): { world, t (when it came), x, y (from where), n (how often it has changed), spread }
// it.k: 0..1, how far it is there. From the middle on it stops a ball. it.hits: [{ x, y, t }], for the ripples
// Events: 'veil' { phase: 'shift', world, was, count } | { phase: 'hit', ball, speed, world, kind: 'target' | 'bumper' }
import { within, points } from './bowls.js';
import { above } from './captives.js';

const RISE = 0.14; // s: so long a veil takes to come or go
const HIGH = 3; // cm: a ball in the air passes over it
const ENDS = 0.25; // cm: how round the end of a wall is
const WORLDS = new WeakMap();
const other = (w) => (w === 'a' ? 'b' : 'a');

/** Which world a table is in, and since when. */
export const worldOf = (ph) => WORLDS.get(ph);

export default {
  list: 'veils',
  defaults: { world: 'b', r: 1.3, kick: 0, start: 'a', wait: 0.5, spread: 320, button: true },
  types: { text: 'world start', yes: 'button' },
  check(d) {
    const c = { ...this.defaults, ...d };
    const err = [];
    if (!['a', 'b'].includes(c.world)) err.push('`world` must be "a" or "b"');
    if (!['a', 'b'].includes(c.start)) err.push('`start` must be "a" or "b"');
    if (d.kind !== undefined && !['wall', 'target', 'post', 'bumper'].includes(d.kind)) err.push('`kind` must be wall, target, post or bumper');
    const wall = d.path ? points(d.path, 2) : [d.a, d.b].every((p) => p?.length === 2 && p.every(Number.isFinite));
    const post = Number.isFinite(d.x) && Number.isFinite(d.y);
    if (!wall && !post) return [...err, 'needs its two ends, a: [x, y] and b: [x, y], or a `path`, or x and y for a post'];
    if (wall && !d.path && Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) < 1) err.push('is shorter than 1 cm');
    if (!wall) err.push(...within(c, { r: [0.6, 6], kick: [0, 400] }));
    return [...err, ...within(c, { wait: [0.1, 10], spread: [60, 2000] })];
  },
  build(ph, { cfg, def }) {
    if (!WORLDS.has(ph)) WORLDS.set(ph, { world: cfg.start, t: -9, x: ph.layout.width / 2, y: ph.layout.length / 2, n: 0, spread: cfg.spread, cool: 0 });
    const pts = def.path || (def.a ? [def.a, def.b] : null);
    const segs = pts ? pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0], p[1]]) : null;
    const [x, y] = pts ? [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2] : [def.x, def.y];
    const kind = segs ? (def.kind === 'target' ? 'target' : 'wall') : cfg.kick > 0 ? 'bumper' : 'post';
    return { segs, pts, x, y, kind, world: cfg.world, k: cfg.world === cfg.start ? 1 : 0, at: -9, hits: [], mat: ph.mats[def.mat] || ph.mats.rubber };
  },
  fresh(ph, it) {
    const W = worldOf(ph);
    if (it === ph.el.veils[0] && W.world !== it.cfg.start) Object.assign(W, { world: it.cfg.start, t: -9, n: W.n + 1 }); // without a wave: nobody is there to see it
    it.at = -9;
    it.k = it.world === it.cfg.start ? 1 : 0;
  },
  /** The other world comes, or the one that is named, spreading from x, y. */
  shift(ph, to, x, y) {
    const W = worldOf(ph);
    const first = ph.el.veils[0];
    to ||= other(W.world);
    if (to === W.world || !first) return false;
    const was = W.world;
    Object.assign(W, { world: to, t: ph.time, x, y, n: W.n + 1 });
    first.cool = first.cfg.wait;
    for (const it of ph.el.veils) it.at = ph.time + Math.hypot(it.x - x, it.y - y) / W.spread;
    ph.emit('veil', { phase: 'shift', world: to, name: to, was, count: W.n, x, y, id: first.def.id, def: first.def, item: first });
    return true;
  },
  /** From where a change spreads if nobody says: the ball that is furthest up the table and loose. */
  from(ph) {
    const b = ph.balls.filter((o) => !o.held && !(o.shooter && o.x > ph.plunger.x0)).sort((p, q) => q.y - p.y)[0];
    return b ? [b.x, b.y] : [ph.layout.width / 2, ph.layout.length / 2];
  },
  set(ph, it, on, opts = {}) {
    const to = ['a', 'b'].includes(opts.world) ? opts.world : on ? it.world : other(it.world);
    const [x, y] = Array.isArray(opts.at) ? opts.at : this.from(ph);
    this.shift(ph, to, x, y);
  },
  action(ph, it, pressed) {
    const first = ph.el.veils[0];
    if (!pressed || it !== first || !it.cfg.button || first.cool > 0) return;
    this.shift(ph, null, ...this.from(ph));
  },
  /** Is a ball where this veil would be? */
  taken(ph, it) {
    for (const b of ph.balls) {
      if (b.held || above(b, HIGH)) continue;
      if (!it.segs) { if (Math.hypot(b.x - it.x, b.y - it.y) < b.r + it.cfg.r) return true; continue; }
      for (const [ax, ay, bx, by] of it.segs) {
        const l2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay) || 1;
        const t = Math.max(0, Math.min(1, ((b.x - ax) * (bx - ax) + (b.y - ay) * (by - ay)) / l2));
        if (Math.hypot(b.x - ax - (bx - ax) * t, b.y - ay - (by - ay) * t) < b.r + 0.05) return true;
      }
    }
    return false;
  },
  step(ph, it, h) {
    const there = worldOf(ph).world === it.world;
    if (ph.time < it.at || it.k === (there ? 1 : 0)) return;
    if (there && it.k < 0.5 && it.k + h / RISE >= 0.5 && this.taken(ph, it)) return; // not on top of a ball
    it.k = Math.max(0, Math.min(1, it.k + ((there ? 1 : -1) * h) / RISE));
  },
  collide(ph, it, b) {
    if (it.k < 0.5 || above(b, HIGH)) return;
    let sp = -1;
    if (it.segs) {
      if (Math.abs(b.x - it.x) > 60 || Math.abs(b.y - it.y) > 60) return;
      for (const [ax, ay, bx, by] of it.segs) sp = Math.max(sp, ph.seg(b, ax, ay, bx, by, it.mat));
    } else sp = ph.round(b, it.x, it.y, it.cfg.r, it.mat);
    if (sp <= 0) return;
    const [x, y] = [b.x - b.nx * b.r, b.y - b.ny * b.r];
    if (it.kind === 'wall' || it.kind === 'post') { ph.impact(b, it.segs ? 'wall' : 'post', it.def.mat || 'rubber', sp, x, y, { id: it.def.id }); return; }
    if (it.cool > 0 || sp < 20) return;
    it.cool = it.kind === 'bumper' ? 0.06 : 0.15;
    it.hitT = ph.time;
    it.hits.push({ x, y, t: ph.time });
    if (it.hits.length > 4) it.hits.shift();
    if (it.kind === 'bumper') ph.kick(b, it.cfg.kick);
    ph.tell(it, 'veil', { phase: 'hit', ball: b, speed: sp, world: it.world, name: it.world, kind: it.kind, x, y });
  },
  score: { veil: (e) => (e.phase === 'hit' ? e.def.points ?? 500 : 0) },
  sound: {
    veil: (e, play, pan) => (e.phase === 'shift' ? play('veilShift', { up: e.world === 'b', pan: pan(e.x) }) : play('veilHit', { kind: e.kind, low: e.world === 'a', pan: pan(e.x), gain: Math.min(1, e.speed / 220) })),
  },
  voices: {
    // the whole room is turned inside out: a breath in or out, and a glass note that slides with it
    veilShift: (a, { up = true } = {}) => {
      const [f, f2] = up ? [220, 1320] : [1320, 220];
      a.noise({ f: up ? 500 : 6000, f2: up ? 6000 : 500, q: 1.5, dur: 0.42, a: 0.12, gain: 0.26 });
      a.tone({ type: 'sine', f, f2, dur: 0.38, a: 0.05, gain: 0.2 });
      a.tone({ type: 'triangle', f: f * 1.5, f2: f2 * 1.5, dur: 0.38, a: 0.05, gain: 0.09 });
      a.tone({ type: 'sine', f: up ? 1760 : 440, dur: 0.5, gain: 0.12, t: 0.3 });
    },
    veilHit: (a, { kind = 'target', low = false, gain = 1 } = {}) => {
      const f = (kind === 'bumper' ? 520 : 880) * (low ? 0.75 : 1);
      a.tone({ type: 'triangle', f, f2: f * 1.5, dur: 0.18, gain: 0.3 * Math.max(0.4, gain) });
      a.tone({ type: 'sine', f: f * 2.01, dur: 0.3, gain: 0.14 * Math.max(0.4, gain), t: 0.02 });
      a.noise({ f: 4200, f2: 1800, q: 3, dur: 0.07, gain: 0.3 * Math.max(0.4, gain) });
    },
  },
};
