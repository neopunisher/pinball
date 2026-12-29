// Phantoms: pictures that seem to stand on the playfield, and that the ball can hit. A monitor hangs upside down over the
// table and a tilted pane of half-silvered glass mirrors it to the player: Pepper's ghost, as Pinball 2000 did it in 1999.
//   { id, x, y, r: 2.6, roam: 9, speed: 12, gait: 'drift', hits: 1, back: 0, on: true, points: 1000, parts: [piece, ...] }
//     parts: what it looks like, pieces as in a toy (src/render/parts/toys.js). Light can only add, so black pieces are holes
//     r: a ball that comes this near hits it. A reflection has no body: the ball goes right through it
//     gait 'drift'  wanders about, up to `roam` cm from (x, y)      'dart'   stands still, then rushes on
//          'blink'  fades away and comes back somewhere else        'stay'   keeps its place
//     hits: how many it takes. back: seconds until it returns, 0: when the rules call it ({ "part": id, "on": true })
//     fake: true   there is nothing where it seems to be: it bursts for no points, and says so
//     post: id     a pop-up target that comes up inside it, for something solid to hit. That counts, and nothing else does
// it.px, it.py: where it is; it.k: 0..1, how much of it there is. The way it is drawn: src/render/elements/phantoms.js
// Events: 'phantom' { phase: 'hit' | 'pop' (the last hit) | 'fake', left, ball }, 'apparition' { phase: 'in' | 'out' }
import { within } from './bowls.js';
import { located } from './shared.js';

const FADE = 0.45; // s: to appear, and to fade away
const THERE = 0.6; // from this much of it on, it can be hit
const HIGH = 5; // cm: a ball that flies higher passes over it
const KEEP = 20; // cm: it stays this far away from the flippers
const GAITS = ['drift', 'dart', 'blink', 'stay'];
const [SEEN, AWAY] = [3.2, 0.7]; // s: how long one that blinks can be seen, and cannot

const place = (ph, c) => {
  if (c.gait === 'stay' || c.post) return [c.x, c.y];
  const a = 2 * Math.PI * ph.rand();
  const q = c.roam * Math.sqrt(ph.rand());
  return [c.x + q * Math.cos(a), c.y + q * Math.sin(a)];
};
/** It comes into being, somewhere on its ground. One that only blinked keeps the hits it has taken. */
function rise(ph, it, anew = it.left <= 0) {
  [it.px, it.py] = place(ph, it.cfg);
  it.goal = place(ph, it.cfg);
  if (anew) it.left = it.cfg.hits;
  it.vx = it.vy = 0;
  it.gone = 0;
  it.wait = it.cfg.gait === 'blink' ? SEEN * (0.7 + 0.6 * ph.rand()) : 0;
  it.guests.clear();
  if (it.cfg.post) ph.setPart(it.cfg.post, true);
  ph.tell(it, 'apparition', { phase: 'in', x: it.px, y: it.py });
}
/** It fades away. `secs`: until it is back, Infinity: not before it is called. */
function vanish(ph, it, secs) {
  if (!it.gone) ph.tell(it, 'apparition', { phase: 'out', x: it.px, y: it.py });
  it.gone = secs;
  if (it.cfg.post) ph.setPart(it.cfg.post, false);
}
function hurt(ph, it, ball) {
  const c = it.cfg;
  it.hitT = ph.time;
  if (!c.fake) it.left--;
  const phase = c.fake ? 'fake' : it.left > 0 ? 'hit' : 'pop';
  if (phase !== 'hit') vanish(ph, it, c.back || Infinity);
  ph.tell(it, 'phantom', { phase, left: Math.max(0, it.left), ball, x: it.px, y: it.py });
}

export default {
  list: 'phantoms',
  defaults: { r: 2.6, roam: 9, speed: 12, gait: 'drift', hits: 1, back: 0, on: true, points: 1000 },
  types: { text: 'gait post', yes: 'fake' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { r: [1, 6], roam: [0, 30], speed: [0, 120], hits: [1, 99], back: [0, 60] });
    if (!GAITS.includes(c.gait)) err.push(`gait must be one of ${GAITS.join(', ')}`);
    if (d.post && !L?.popups?.some((p) => p.id === d.post)) err.push(`there is no pop-up "${d.post}" for its post`);
    const far = c.gait === 'stay' || c.post ? 0 : c.roam;
    if (c.y - far - c.r < KEEP) err.push(`comes too close to the flippers: y - roam - r must be ${KEEP} or more`);
    if (L && (c.x - far < 0 || c.x + far > (L.laneX ?? L.width))) err.push('would wander off the table: make roam smaller');
    return err;
  },
  build: (ph, { cfg, on }) => ({ px: cfg.x, py: cfg.y, goal: [cfg.x, cfg.y], vx: 0, vy: 0, k: 0, left: cfg.hits, gone: on ? 0.01 : Infinity, wait: 0, guests: new Set(), struck: -9 }),
  set(ph, it, on) {
    const was = it.on;
    it.on = !!on;
    if (it.on && (!was || it.gone === Infinity)) rise(ph, it, true);
    else if (was && !it.on) vanish(ph, it, Infinity);
  },
  fresh(ph, it) {
    if (it.on !== it.cfg.on) this.set(ph, it, it.cfg.on);
  },
  step(ph, it, h) {
    const c = it.cfg;
    if (it.on && it.gone > 0 && it.gone < Infinity && (it.gone -= h) <= 0) rise(ph, it);
    const here = it.on && it.gone === 0;
    it.k = Math.max(0, Math.min(1, it.k + ((here ? 1 : -1) * h) / FADE));
    for (const b of it.guests) if (!b.alive || b.ride || b.held) it.guests.delete(b);
    if (!here) return;
    if (c.post) {
      const p = ph.parts.get(c.post);
      if (p.hitT > it.struck && it.k > THERE) hurt(ph, it, null);
      it.struck = p.hitT;
      return;
    }
    if (c.gait === 'stay') return;
    if (it.wait > 0) {
      it.wait -= h;
      if (it.wait <= 0 && c.gait === 'blink') { vanish(ph, it, AWAY); return; }
    }
    const [dx, dy] = [it.goal[0] - it.px, it.goal[1] - it.py];
    const far = Math.hypot(dx, dy);
    if (far < 1) {
      it.goal = place(ph, c);
      if (c.gait === 'dart') it.wait = 0.5 + 0.9 * ph.rand();
      return;
    }
    const still = c.gait === 'dart' && it.wait > 0;
    const go = still ? 0 : Math.min(c.speed, 3 * far); // it slows down where it means to turn
    const soft = Math.min(1, (c.gait === 'dart' ? 9 : 2.5) * h);
    it.vx += ((dx / far) * go - it.vx) * soft;
    it.vy += ((dy / far) * go - it.vy) * soft;
    it.px += it.vx * h;
    it.py += it.vy * h;
  },
  sense(ph, it, b) {
    if (it.cfg.post || !it.k) return;
    const near = Math.hypot(b.x - it.px, b.y - it.py) < it.cfg.r + b.r * 0.4 && b.z - b.r < HIGH;
    if (!near) it.guests.delete(b);
    else if (it.on && !it.gone && it.k > THERE && !it.guests.has(b)) {
      it.guests.add(b);
      hurt(ph, it, b);
    }
  },
  score: { phantom: (e) => (e.phase === 'fake' ? { points: 0, say: 'ONLY A REFLECTION' } : e.phase === 'hit' || e.phase === 'pop' ? e.def.points ?? 1000 : 0) },
  sound: {
    phantom: (e, play, pan) => play({ hit: 'phantomHit', pop: 'phantomPop', fake: 'phantomFake' }[e.phase] || 'phantomHit', { pan: pan(e.x), left: e.left }),
    apparition: (e, play, pan) => { if (e.phase === 'in') play('phantomIn', { pan: pan(e.x), gain: 0.5 }); },
  },
  voices: {
    phantomIn: (a) => {
      a.tone({ f: 330, f2: 660, dur: 0.4, a: 0.15, gain: 0.05 });
      a.tone({ f: 334, f2: 668, dur: 0.4, a: 0.15, gain: 0.05 });
    },
    phantomHit: (a, p) => {
      const f = 520 - 25 * Math.min(8, p.left || 0);
      a.tone({ type: 'triangle', f, f2: f * 0.6, dur: 0.16, gain: 0.2 });
      a.noise({ f: 2400, f2: 900, q: 1.5, dur: 0.09, gain: 0.25 });
    },
    phantomPop: (a) => {
      a.tone({ type: 'triangle', f: 380, f2: 1500, dur: 0.13, gain: 0.2 });
      a.tone({ f: 1500, f2: 2300, dur: 0.16, gain: 0.08, t: 0.1 });
      a.noise({ type: 'highpass', f: 3000, f2: 7000, dur: 0.22, gain: 0.12, t: 0.04 });
    },
    phantomFake: (a) => {
      a.ring({ f: 1900, dur: 0.5, gain: 0.05, ratios: [1, 1.41, 2.13, 2.9] });
      a.tone({ f: 420, f2: 140, dur: 0.3, gain: 0.12 });
    },
  },
};
