// Needle: the pointer of a giant gauge, on a pin over its dial, with two paddles below it like the flukes of an anchor. A ball
// that comes up the table strikes a paddle, and the needle swings away over the other side: the left paddle sends it to the
// right, the right one to the left. It is heavy and runs in oil, so a hit moves it so far and no further; it trembles all the
// time and creeps back to where it thinks it belongs. Pushed beyond the mark on either side it is decided: it stays there, and
// after a while it is let go again.
//   { id, x, y, angleDeg: 90, spanDeg: 28, len: 8, arm: 5.5, home: 0, sure: 0.8, rest: 2.5, points: 250 }
//     x, y: its pin. angleDeg: where it points in the middle of the dial. spanDeg: how far it goes to either side, 15 to 32
//     len: of the pointer, 4 to 12. arm: of the paddles, 3.5 to 7
//     home: where it creeps back to, from -1 (all the way left) to 1 (all the way right). sure: how far out it is decided
//     rest: seconds it stays there. points: for a hit on a paddle; a decision pays ten times as much
//     inertia: 150, how heavy it is, in ball masses x cm². drag: 14, 1/s, the oil. pull: 0.35, 1/s, how fast it creeps home
//     jitter: 1, how much it trembles, 0 to 3. colors: [left, right], also of the paddles: each has that of the side it sends the needle to
//     third: 0, the chance (0 to 1) that a hit that would have decided it sends it back to the very middle instead, to a sliver
//     of the scale between the two sides, and decides it for neither. A third color in `colors` is that of the sliver
// ph.setPart(id, true, { home: -0.6 }) makes it lean by itself, { to: 'left' } decides it ('middle': for the third side), { free: true } lets it go at once.
// Off, it swings loosely in the middle and decides nothing. With every new ball it is again as the table says.
// Leave a ball's width and 0.7 cm between whatever stands there and all the places its ends can reach.
// it.lean: -1 (left) to 1 (right). it.side: 'left' | 'right' | 'middle' | null, what it has decided. it.home: where it creeps to
// Events: 'needle' { phase: 'hit', ball, paddle: 'left' | 'right', lean, speed } | { phase: 'cross', side } it goes over the middle after a hit
//   | { phase: 'call', side: 'left' | 'right' | 'middle', ball } it is decided | { phase: 'free', side } and let go again
import { least, solid, stands, within } from './bowls.js';
import { unbalance } from './captives.js';
import { away, neighbours, onTable, reach } from './mills.js';

export const TALL = 2.4; // cm: the top of the pointer and of the paddles
export const THICK = 0.26; // half as thick as this
export const HUB = 0.95;
export const SPREAD = (125 * Math.PI) / 180; // the paddles, from the pointer: both slope down and outwards wherever it points
const ROOM = 0.7; // cm more than a ball at the ends
const FASTEST = 14; // rad/s
const HOMING = 1.1; // rad/s: let go, it swings back this fast
const DRAWN = 3; // rad/s: and so fast to the middle, when that has won
const FLAT = (4 * Math.PI) / 180; // no side of it may lie flatter than this, or a ball would come to rest on it

const USUAL = { angle: Math.PI / 2, span: (28 * Math.PI) / 180, len: 8, arm: 5.5, home: 0, sure: 0.8, rest: 2.5, inertia: 150, drag: 14, pull: 0.35, jitter: 1, points: 250, third: 0 };
stands.push((L) => (L.needles || []).map((d) => solid([d.x, d.y], undefined, HUB, d.id)));

const blades = (c) => [{ off: 0, len: c.len }, { off: SPREAD, len: c.arm, paddle: 'left' }, { off: -SPREAD, len: c.arm, paddle: 'right' }];

export default {
  list: 'needles',
  defaults: USUAL,
  types: { list: 'colors' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y'];
    const deg = Math.PI / 180;
    const err = within({ ...c, spanDeg: c.span / deg }, { spanDeg: [15, 32], len: [4, 12], arm: [3.5, 7], home: [-1, 1], sure: [0.4, 0.95], rest: [0.2, 20], inertia: [20, 1000], drag: [2, 60], pull: [0, 5], jitter: [0, 3], third: [0, 1] });
    if (!Number.isFinite(c.angle)) err.push('angleDeg must be a number');
    if (err.length) return err;
    // everywhere its three ends can be
    const ends = blades(c).flatMap(({ off, len }) => [-1, -0.5, 0, 0.5, 1].map((k) => ({ a: c.angle + off + k * c.span, len })));
    if (blades(c).some(({ off }) => Math.asin(Math.abs(Math.sin(c.angle + off))) < c.span + FLAT - 1e-9)) return ['a ball could come to rest on it where it lies level: point it up the table (angleDeg 90, a few degrees either way) or give it a smaller spanDeg'];
    const at = ends.map(({ a, len }) => [c.x + len * Math.cos(a), c.y + len * Math.sin(a)]);
    if (!at.every(([x, y]) => onTable(L, x, y))) return ['it reaches off the table'];
    const room = 2 * L.ballRadius + ROOM;
    const near = neighbours(L, d).find((s) => at.some(([x, y]) => away(s, x, y) < room - 0.001) || away(s, c.x, c.y) < HUB + room - 0.001);
    return near ? [`a ball could be jammed between it and "${near.id}": leave ${least(room)} cm between that and wherever its ends can reach`] : [];
  },
  build: (ph, it) => ({ a: -it.cfg.home * it.cfg.span * 0.9, w: 0, lean: it.cfg.home, home: it.cfg.home, side: null, freeT: 0, homing: false, by: null, touchT: -9, shiver: 0, shiverT: 0, was: 0, callT: -9, hitK: 0, blades: blades(it.cfg) }),
  fresh(ph, it) {
    Object.assign(it, { on: it.cfg.on ?? true, home: it.cfg.home, by: null });
    if (it.side) this.release(ph, it);
  },
  /** Decided, one way or the other. */
  call(ph, it, side, ball) {
    Object.assign(it, { side, w: 0, freeT: ph.time + it.cfg.rest, callT: ph.time, homing: false });
    it.lean = side === 'left' ? -1 : side === 'right' ? 1 : 0;
    if (it.lean) it.a = -it.lean * it.cfg.span; // to the middle it has some way to go: see step()
    it.was = it.lean;
    ph.tell(it, 'needle', { phase: 'call', side, ball, lean: it.lean });
  },
  release(ph, it) {
    const { side } = it;
    Object.assign(it, { side: null, homing: true });
    ph.tell(it, 'needle', { phase: 'free', side, lean: it.lean });
  },
  step(ph, it, h) {
    const c = it.cfg;
    if (it.side) {
      if (ph.time < it.freeT) {
        if (it.side !== 'middle') return;
        it.w = -Math.sign(it.a) * Math.min(DRAWN, 14 * Math.abs(it.a));
        it.a += it.w * h;
        return;
      }
      this.release(ph, it);
    }
    const goal = -(it.on ? it.home : 0) * 0.9 * c.span * Math.min(1, c.sure); // its own opinion never decides anything
    if (it.homing) {
      const d = goal - it.a;
      it.w = Math.sign(d) * Math.min(HOMING, 6 * Math.abs(d));
      if (Math.abs(d) < 0.02) it.homing = false;
    } else {
      if (ph.time >= it.shiverT) { it.shiver = 2 * ph.rand() - 1; it.shiverT = ph.time + 0.05 + 0.14 * ph.rand(); }
      const force = c.drag * c.pull * (goal - it.a) + (it.on ? c.drag * 0.22 * c.jitter * it.shiver * (1 - Math.min(0.8, Math.abs(it.a) / c.span)) : 0);
      it.w += (force - c.drag * it.w) * h;
    }
    it.a += it.w * h;
    if (Math.abs(it.a) > c.span) { it.a = Math.sign(it.a) * c.span; it.w *= -0.2; }
    it.lean = -it.a / c.span;
    if (!it.on) return;
    const lately = ph.time - it.touchT < 1.5;
    if (Math.abs(it.lean) >= c.sure && lately && !it.homing) { this.call(ph, it, c.third > 0 && ph.rand() < c.third ? 'middle' : it.lean < 0 ? 'left' : 'right', it.by); return; }
    if (Math.abs(it.lean) > 0.12 && Math.sign(it.lean) !== Math.sign(it.was)) {
      const first = !it.was;
      it.was = it.lean;
      if (!first && lately && !it.homing) ph.tell(it, 'needle', { phase: 'cross', side: it.lean < 0 ? 'left' : 'right', lean: it.lean, ball: it.by });
    }
  },
  collide(ph, it, b) {
    const { x, y } = it.def;
    const c = it.cfg;
    const rb = reach(b, TALL);
    const far = Math.max(c.len, c.arm) + rb;
    if (!rb || b.z < 0 || (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) >= far * far) return;
    let sp = ph.round(b, x, y, HUB, ph.mats.metal, 0, 0, 1, rb);
    if (sp >= 0) unbalance(ph, b);
    let paddle = null;
    for (const { off, len, paddle: name } of it.blades) {
      const ex = Math.cos(c.angle + it.a + off);
      const ey = Math.sin(c.angle + it.a + off);
      const t = Math.min(len - THICK, (b.x - x) * ex + (b.y - y) * ey);
      if (t <= 0) continue;
      let nx = b.x - x - t * ex;
      let ny = b.y - y - t * ey;
      const d = Math.hypot(nx, ny);
      if (d >= rb + THICK) continue;
      if (d < 1e-6) [nx, ny] = [-ey, ex];
      else [nx, ny] = [nx / d, ny / d];
      const qx = t * ex + THICK * nx; // from the pin to where they touch
      const qy = t * ey + THICK * ny;
      const lever = qx * ny - qy * nx;
      const fixed = !!it.side && it.side !== 'middle';
      const { vx, vy } = b;
      const hit = ph.round(b, x + t * ex, y + t * ey, THICK, ph.mats.plastic, fixed ? 0 : -it.w * qy, fixed ? 0 : it.w * qx, fixed ? 1 : 1 / (1 + (b.m * lever * lever) / c.inertia), rb);
      if (hit < 0) continue;
      if (!fixed) {
        // what the ball has gained the needle has lost, friction and all
        it.w = Math.max(-FASTEST, Math.min(FASTEST, it.w - (b.m * (qx * (b.vy - vy) - qy * (b.vx - vx))) / c.inertia));
        if (hit > 12) { it.touchT = ph.time; it.by = b; it.homing = false; }
      }
      if (hit > sp) paddle = name || (lever > 0 ? 'right' : 'left'); // on the pointer itself it counts as the paddle that would have moved it that way
      sp = Math.max(sp, hit);
    }
    if (sp < 25 || it.cool > 0) return;
    it.cool = 0.1;
    it.hitT = ph.time;
    it.hitK = Math.min(1, sp / 300);
    ph.impact(b, 'post', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (it.on && paddle) ph.tell(it, 'needle', { phase: 'hit', ball: b, paddle, lean: it.lean, speed: sp });
  },
  set(ph, it, on, { home, to, free } = {}) {
    it.on = !!on;
    if (Number.isFinite(home)) it.home = Math.max(-1, Math.min(1, home));
    if (free && it.side) this.release(ph, it);
    if (on && (to === 'left' || to === 'right' || to === 'middle')) this.call(ph, it, to, null);
  },
  score: { needle: (e) => (e.phase === 'hit' ? e.def.points ?? USUAL.points : e.phase === 'call' && e.ball ? 10 * (e.def.points ?? USUAL.points) : 0) },
  hum: (it) => (it.on && !it.side ? 0.05 * Math.min(2, Math.abs(it.w)) : 0),
  sound: {
    needle: (e, play, pan) => {
      if (e.phase === 'hit') play('needleHit', { gain: Math.min(1, e.speed / 260), lean: e.lean, pan: pan(e.x) });
      else if (e.phase === 'cross') play('needleCross', { side: e.side, pan: pan(e.x) });
      else if (e.phase === 'call' && e.side === 'middle') play('needleThird', { pan: pan(e.x) });
      else if (e.phase === 'call') play('needleCall', { side: e.side, pan: pan(e.x) });
      else if (e.phase === 'free') play('needleFree', { side: e.side, pan: pan(e.x) });
    },
  },
  voices: {
    // a heavy lever in oil: a thud, and a ratchet that runs on for a moment, higher the further it leans
    needleHit: (a, { gain = 1, lean = 0 } = {}) => {
      const g = Math.max(0.35, gain);
      a.tone({ type: 'triangle', f: 240, f2: 130, dur: 0.11, gain: 0.42 * g, body: 0.8 });
      a.noise({ f: 1100, q: 1.2, dur: 0.03, gain: 0.45 * g, body: 0.5 });
      for (let i = 0; i < 5; i++) a.noise({ f: 2300 + 900 * Math.abs(lean), q: 7, dur: 0.012, gain: (0.34 - 0.05 * i) * g, t: 0.035 + i * (0.02 + 0.006 * i) });
    },
    // over the middle: two notes, up to the right and down to the left
    needleCross: (a, { side = 'right' } = {}) => {
      const [p, q] = side === 'right' ? [2, 4] : [4, 2];
      a.tone({ type: 'triangle', f: a.note(p, 1), dur: 0.09, gain: 0.16 });
      a.tone({ type: 'triangle', f: a.note(q, 1), dur: 0.16, gain: 0.18, t: 0.075 });
    },
    // decided: a magnet takes it, a gavel falls, and a chord that has made up its mind
    needleCall: (a, { side = 'right' } = {}) => {
      a.tone({ f: 170, f2: 70, dur: 0.16, gain: 0.45, body: 0.9 });
      a.noise({ f: 1700, q: 1, dur: 0.045, gain: 0.55, body: 0.6 });
      for (const [i, n] of (side === 'right' ? [0, 2, 4, 7] : [0, 4, 7, 9]).entries()) {
        a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.42, a: 0.01, gain: 0.13, t: 0.07 + i * 0.055 });
        a.tone({ type: 'square', f: a.note(n, 0), dur: 0.2, a: 0.01, gain: 0.03, t: 0.07 + i * 0.055 });
      }
    },
    // neither: it swings back to the middle and locks, and the scale rings from its two ends inwards
    needleThird: (a) => {
      a.noise({ f: 2000, q: 1.5, dur: 0.035, gain: 0.5 });
      a.tone({ f: 200, f2: 90, dur: 0.14, gain: 0.4, body: 0.9 });
      for (const [i, n] of [0, 9, 2, 7, 4].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.5, a: 0.01, gain: 0.15, t: 0.05 + i * 0.07 });
    },
    // the magnet lets go
    needleFree: (a, { side = 'right' } = {}) => {
      a.noise({ f: 900, q: 2, dur: 0.03, gain: 0.35 });
      a.tone({ type: 'triangle', f: side === 'right' ? 520 : 440, f2: 300, dur: 0.2, a: 0.02, gain: 0.12 });
    },
  },
};
