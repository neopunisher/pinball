// Roulette: a bowl with a turning wheel in it. The ball circles, comes down on the wheel, jumps over its frets and comes to
// rest in one of the notches. It rides along while the lamp of that notch blinks, then the notch sinks with it.
//   { id, x, y, r: 10, speed: 2.6, hold: 1.4, out: { x: 26, y: 40, angleDeg: 270, speed: 70 },
//     slots: [{ points: 500, color: '#d8262c' }, { points: 2500, text: 'STAR', color: '#1b1b22' }, ...] }
//     slots: 6 to 12 of them, anticlockwise. text: what is painted there instead of the points. The more, the wider the wheel:
//     6 need r 7.8, 8 need 8.9, 10 need 9.9, 12 need 10.9
//     speed: of the wheel, in radians a second, anticlockwise; less than 0 the other way round
//     out, to: where the ball comes up again, as for a trapdoor. Without them just below the bowl
// Every slot is as likely as any other: the one that a ball meets first depends on when it comes. Several balls may be in it at
// the same time, each in a notch of its own. Switched off, the wheel runs down and stands, and all else goes on.
// Like a bowl it needs its place for itself, and a ball at more than about 350 cm/s skips across.
// Events: 'roulette' { phase: 'enter', ball }     'roulette' { phase: 'rest', ball, slot: its number, points, text }     'eject' { ball }
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { bump, edge, gapTo, inBowl, inPlace, least, within } from './bowls.js';
import { LID, carry, checkOut, outOf, swallow } from './trapdoors.js';
import { located } from './shared.js';

const TAU = 2 * Math.PI;
const PITCH = 3.3; // cm: from fret to fret, where a ball lies
export const FRET = { high: 0.75, half: 0.09 };
export const STEP = 0.35; // the wheel lies this much deeper than the track around it
const K = 2; // how steep the track is
const DISH = 0.12; // how hollow the wheel is, 1/cm
export const POST = { r: 0.95, top: 0.9 }; // the spindle
const DRAG = 0.1; // 1/s
const SETTLED = 5; // cm/s: slower than this against the wheel, for a while, a ball has found its notch
const RUBBER = { e: 0.85, fade: 0.3, mu: 0.12 }; // frets of spring brass

/** The measures of a wheel with n notches: where a ball lies, and where the wheel begins and ends. */
export function wheel(n) {
  const mid = Math.max(3.1, PITCH / 2 / Math.sin(Math.PI / n));
  return { n, mid, rim: mid + 1.55, hub: mid - 1.5, step: TAU / n };
}
const needs = (n) => wheel(n).rim + 2.95; // a ball has to get round on the track
/** Height of the floor q cm from the middle, and of a level dish dy up the table. */
export function floorAt(it, q, dy) {
  const { m, deep, lean } = it;
  const u = Math.max(-1.6, Math.min(1.55, q - m.mid));
  const z = q >= m.rim ? K * Math.log(q / m.rim) - deep : DISH * (u * u - 1.55 * 1.55) - STEP - deep + (q < m.mid - 1.6 ? 0.38 * (m.mid - 1.6 - q) : 0);
  return z - lean * dy;
}
const EIGHT = [500, 100, 1000, 250, 5000, 100, 750, 250].map((points) => ({ points }));
const USUAL = { r: 10, speed: 2.6, hold: 1.4, gap: 0.4 };
const BELOW = (c) => c.r + LID + 1.5;

export default {
  list: 'roulettes',
  defaults: { ...USUAL, slots: EIGHT, on: true },
  types: { list: 'slots', object: 'out' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { r: [7, 14], speed: [-5, 5], hold: [0.3, 10], gap: [0.25, 5] });
    if (!Array.isArray(c.slots) || c.slots.length < 6 || c.slots.length > 12 || !c.slots.every((s) => Number.isFinite(s?.points) || typeof s?.text === 'string')) err.push('slots must be a list of 6 to 12 like { "points": 500, "color": "#c33" }');
    if (err.length) return err;
    const wide = needs(c.slots.length);
    if (c.r < wide - 0.001) return [`too narrow for ${c.slots.length} slots: r at least ${least(wide)}`];
    const by = inPlace(L, (s) => gapTo(s, { x: c.x, y: c.y }) < c.r - 0.3, c.id);
    if (by) err.push(`"${by.id}" stands in it: leave ${least(c.r)} cm between that and its middle`);
    err.push(...inBowl(L, [{ ax: c.x, ay: c.y, bx: c.x, by: c.y, thick: c.r }]));
    return [...err, ...checkOut(c, L, BELOW(c), (x, y) => Math.max(0, Math.hypot(x - c.x, y - c.y) - c.r), c.id)];
  },
  build(ph, { cfg: c, on }) {
    const m = wheel(c.slots.length);
    const lean = Math.tan(ph.tilt);
    const q = c.r - ph.r;
    return {
      m, lean, a: 0, w: on ? c.speed : 0, queue: [], inside: new Map(), outT: -9, nextT: 0, out: outOf(c, BELOW(c)),
      deep: K * Math.log(q / m.rim) + ph.r + 0.25 + lean * q, // even at the lowest side the middle of a ball that runs along the wall is below the rim
      lamp: c.slots.map(() => -9), // when a ball came to rest there
      sunk: c.slots.map(() => -9), // and when it went down with it
    };
  },
  cut: (it) => [{ x: it.cfg.x, y: it.cfg.y, r: it.cfg.r }, ...(it.cfg.to ? [] : [{ x: it.out.x, y: it.out.y, r: LID }])],
  step(ph, it, h) {
    it.w += Math.max(-1.5 * h, Math.min(1.5 * h, (it.on ? it.cfg.speed : 0) - it.w));
    it.a = (it.a + it.w * h) % TAU;
    for (const b of it.inside.keys()) if (!b.alive || b.held || b.ride) it.inside.delete(b);
  },
  ground(ph, it, b, g, h) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q = Math.hypot(dx, dy) || 1e-6;
    if (q >= c.r) return;
    const slope = (at) => (floorAt(it, at + 0.02, 0) - floorAt(it, at - 0.02, 0)) / 0.04;
    let s = slope(q);
    const at = q + (b.r * s) / Math.hypot(1, s);
    s = slope(at);
    g.z = floorAt(it, at, dy) - b.r * (1 - 1 / Math.hypot(1, s));
    g.sx = (s * dx) / q;
    g.sy = (s * dy) / q - it.lean;
    const up = b.z - b.r - g.z;
    if (at < it.m.rim) {
      g.vx = -it.w * dy;
      g.vy = it.w * dx;
    }
    const fall = g.sx * b.vx + g.sy * b.vy - b.vz;
    if (fall > 20 && up + b.vz * h < 0.05) { // the wheel gives a little
      const give = (0.25 * fall) / (1 + g.sx * g.sx + g.sy * g.sy);
      b.vx -= g.sx * give;
      b.vy -= g.sy * give;
      b.vz += give;
    }
    if (up < 0.05 && at >= it.m.rim) g.drag += DRAG;
  },
  collide(ph, it, b) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q = Math.hypot(dx, dy) || 1e-6;
    if (q >= c.r + b.r || b.z > POST.top + b.r) return;
    if (b.z < b.r) edge(ph, it, b, dx / q, dy / q, Math.max(0, c.r - q), 0);
    if (q < POST.r + b.r) edge(ph, it, b, -dx / q, -dy / q, Math.max(0, q - POST.r), POST.top);
    const { m } = it;
    if (q > m.rim + b.r || q < m.hub - b.r || b.z > b.r - it.deep + 1.2 + it.lean * q) return;
    // the two frets beside it, which move with the wheel
    const t = (Math.atan2(dy, dx) - it.a) / m.step;
    const i = Math.floor(t);
    for (const k of [i, i + 1]) {
      const a = it.a + k * m.step;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      const along = Math.max(m.hub, Math.min(m.rim, dx * ux + dy * uy));
      const [px, py] = [along * ux, along * uy];
      const gap = Math.hypot(dx - px, dy - py);
      const top = floorAt(it, m.mid, py) + FRET.high;
      const up = Math.max(0, b.z - top);
      const d = Math.hypot(gap, up);
      if (gap < 1e-6 || d >= b.r + FRET.half) continue;
      bump(ph, it, b, (dx - px) / d, (dy - py) / d, up / d, b.r + FRET.half - d, RUBBER, -it.w * py, it.w * px);
    }
  },
  sense(ph, it, b, h) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q = Math.hypot(dx, dy);
    let v = it.inside.get(b);
    if (q > c.r || b.z > 0.6) {
      if (v && (q > c.r + 1 || ph.time - v.since < 0.1)) it.inside.delete(b);
      return false;
    }
    if (!v) it.inside.set(b, (v = { since: ph.time, calm: 0, told: false }));
    if (!v.told && ph.time - v.since > 0.25 && b.z < -0.3) {
      v.told = true;
      ph.tell(it, 'roulette', { phase: 'enter', ball: b });
    }
    if (b.r > ph.r && ph.time - v.since > 4) b.plain = true; // too big for a notch: for a moment it is an ordinary ball, see grow() in physics.js
    const { m } = it;
    const slow = Math.hypot(b.vx + it.w * dy, b.vy - it.w * dx);
    const calm = q > m.hub - 0.4 && q < m.rim && b.z - b.r < floorAt(it, m.mid, dy) + 0.4 && slow < SETTLED * (1 + Math.max(0, ph.time - v.since - 8)); // it has all evening, but not all night
    v.calm = calm ? v.calm + h : 0;
    if (v.calm < 0.12) return false;
    const slot = ((Math.floor((Math.atan2(dy, dx) - it.a) / m.step) % m.n) + m.n) % m.n;
    if (it.queue.some((o) => o.slot === slot && o.sits)) return false;
    swallow(ph, it, b);
    Object.assign(b, { slot, sits: true, since: ph.time, offA: Math.atan2(dy, dx) - it.a - (slot + 0.5) * m.step, offQ: q - m.mid });
    b.offA -= TAU * Math.round(b.offA / TAU);
    it.lamp[slot] = ph.time;
    const s = c.slots[slot];
    ph.tell(it, 'roulette', { phase: 'rest', ball: b, slot, points: s.points ?? 0, text: s.text });
    return true;
  },
  held(ph, it, b, h) {
    if (!b.sits) return carry(ph, it, b, h);
    const { m, cfg: c } = it;
    const t = ph.time - b.since;
    const near = Math.exp(-6 * t); // it rolls to the middle of its notch
    const a = it.a + (b.slot + 0.5) * m.step + b.offA * near;
    const q = m.mid + b.offQ * near;
    b.x = c.x + q * Math.cos(a);
    b.y = c.y + q * Math.sin(a);
    const floor = floorAt(it, q, b.y - c.y);
    if (t < c.hold) {
      b.vz -= Math.abs(ph.down) * h;
      b.z = Math.max(floor + b.r, b.z + b.vz * h);
      if (b.z === floor + b.r) b.vz = 0;
      return;
    }
    if (it.sunk[b.slot] < b.since) it.sunk[b.slot] = ph.time;
    b.z = floor + b.r - 3 * (((t - c.hold) / 0.3) * ((t - c.hold) / 0.3));
    if (t > c.hold + 0.3) { b.sits = false; b.vz = -20; }
  },
  score: { roulette: (e) => (e.phase === 'rest' ? { points: e.points, bonus: 100 } : 0) },
  sound: { roulette: (e, play, pan) => play(e.phase === 'rest' ? 'rouletteRest' : 'rouletteEnter', { pan: pan(e.x), points: e.points }) },
  voices: {
    // over the rim and round on polished wood
    rouletteEnter: (a) => {
      a.ring({ f: 1250, gain: 0.05, dur: 0.22 });
      a.noise({ f: 380, f2: 760, q: 3, dur: 0.5, a: 0.1, gain: 0.12, t: 0.02 });
      a.tone({ type: 'triangle', f: 170, f2: 130, dur: 0.2, gain: 0.2, t: 0.02, body: 0.5 });
    },
    // the last little knocks, then a chime: the richer the notch, the higher
    rouletteRest: (a, { points = 500 }) => {
      const f = 440 * pow(2, Math.min(12, Math.max(0, Math.round(3 * Math.log2(1 + points / 250)))) / 12);
      for (const [t, gain] of [[0, 0.32], [0.06, 0.18]]) a.tone({ f: 900, f2: 620, dur: 0.03, gain, t });
      for (const [k, t] of [[1, 0.12], [1.5, 0.22], [2, 0.32]]) a.tone({ type: 'triangle', f: f * k, dur: 0.32, gain: 0.2, t });
    },
  },
};
