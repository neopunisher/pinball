// Bubbles: a table under water. Vents on the sea bed breathe bubbles that rise up the table, against the slope. A ball that
// touches one is taken inside, lifted clear of everything that stands on the playfield and carried along, over walls, posts
// and targets, until the bubble bursts: by the player's launch button, at the end of its way, after its time, or on something
// spiny. Then the ball falls where it is, with the bubble's drift, lands and rolls on. Jellyfish hang in the water above the
// table, where a ball on the floor rolls under them: only one in a bubble stings them.
//   { id, x, y, r: 1.5, every: 4, rise: 14, most: 3, size: 2.5, lift: 4.2, life: 12, sway: 1.2, reach: 30, path: [[x, y], ...], on: true, points: 500 }
//     a vent: a chimney of rock, r cm wide at its foot and 3.4 cm high, that a ball bounces off. While it is on it lets a bubble
//     go every `every` seconds, but never more than `most` (1 to 6) at once.
//     path: the way its bubbles take from the mouth, point by point; without it, `reach` cm straight up the table. They float
//       along it at `rise` cm/s and sway `sway` cm to either side. An empty one skims the floor and bobs up over what stands in
//       its way; there no ball reaches it.
//     size: how big a bubble is (its radius). lift: how many cm of water are under a ball that one carries.
//     life: seconds a bubble keeps a ball at most. points: for a ball that is taken
//     Off, it lets no more go. Those that are under way go on to their end.
//   { id, kind: 'jelly', x, y, z: 6.6, r: 2, on: true, points: 2500 }
//     a jellyfish: its bell hangs z cm above the playfield and is r cm wide. A bubble with a ball in it that touches it stings
//     it, once for every ride, and so does a ball that flies that high by itself. Off, it is dark and feels nothing.
//   { id, kind: 'spike', x, y, r: 1.5, tall: 5, on: true }
//     an urchin: a ball bounces off its shell (r), and a bubble that comes over it lower than `tall` bursts on its spines:
//     its longest stand that high. A bubble with a ball in it has lift - size + 1.65 cm of water under it.
//     Off, it has laid them flat and bursts nothing.
//   ph.setPart(vent, true, { every: 2, rise: 20 })   another pace, until the next ball.   { breathe: true }: a bubble at once
//   ph.setPart(vent, on, { pop: true })              all its bubbles burst now
// it.list: the bubbles of a vent, each { x, y, z, vx, vy, k (0..1: how far it has grown at the mouth), s, ball, heldT, n }.
// it.pops: the last few that burst, { x, y, z, t, full, by }, for whoever draws them. A jelly: it.hitT, it.stings
// Events: 'bubble' { phase: 'blow' }                                          a vent has let one go
//                  { phase: 'take', ball, speed }                             a ball is inside
//                  { phase: 'pop', by: 'button' | 'end' | 'time' | 'spike' | 'rules', ball (or null: it was empty), full, z, spike }
//                  { phase: 'sting', ball, by: the vent's id or null, count }   from the jellyfish. count: how many this ride has stung
//                  { phase: 'land', ball, secs, from: [x, y], into }          the ball is down again. into: the id of the saucer, hole or
//                                                                             ramp that caught it as it fell, if one did
import { samplePath } from '../path.js';
import { inBowl, least, points, rests, solid, stands, within } from './bowls.js';
import { over, roof } from './kickbacks.js';
import { onTable, reach } from './mills.js';
import { knock, located } from './shared.js';

export const STACK = 3.4; // cm: how high a chimney stands
export const SHELL = 1.9; // cm: and the shell of an urchin, under its spines
export const SIT = 0.3; // cm: a ball hangs this far below the middle of its bubble
const SWELL = 0.7; // s: a bubble grows at the mouth before it lets go
const SKIM = 0.25; // cm: an empty one floats this far above the floor
const WALL = 3.2; // cm: what it bobs over: a wall,
const LOW = 4.2; // and a post, a bumper, a target, a toy
const EASE = 6; // 1/s: how soon it is at the height it wants
const REST = 2.5; // s: a ball that has fallen out of a bubble is not taken again for so long
const SOON = 0.25; // s: the button does not burst a bubble that has only just taken the ball
const PERIOD = 2.6; // s: once to either side
const PUSH = 0.28; // how much of the ball's speed a bubble takes on when it takes the ball,
const LURCH = 2.4; // cm: and how far that carries it off its way at most, before it swings back
const SPRING = 30; // 1/s²
const DAMP = 7; // 1/s
const EDGE = 2.5; // cm: no bubble comes nearer to the edge of the table
const KEPT = 6; // so many bursts are remembered
const KINDS = ['vent', 'jelly', 'spike'];
const USUAL = { vent: { r: 1.5, points: 500 }, jelly: { r: 2, z: 6.6, points: 2500 }, spike: { r: 1.5 } };

const kindOf = (d) => d.kind ?? 'vent';
/** The way of a vent's bubbles, from its mouth. */
const wayOf = (c) => [[c.x, c.y], ...(points(c.path, 1) ? c.path : [[c.x, c.y + c.reach]])];
/** Is a bubble still over the playfield there? Beside the plunger lane the lane's wall is the edge. */
const inside = (L, x, y, room) => onTable(L, x, y, room) && (y > 86 || x <= (L.laneX ?? L.width) - room);
const body = (c) => solid([c.x, c.y], undefined, c.r, c.id);
stands.push((L) => (L.bubbles || []).filter((d) => kindOf(d) !== 'jelly' && located(d)).map((d) => body({ ...USUAL[kindOf(d)], ...d })));

/** Where a bubble is on its way, and how high it wants to be there. */
function float(ph, it, q, h) {
  const c = it.cfg;
  const P = it.way.at(q.s, it.at);
  const swing = c.sway * Math.min(1, q.s / 6) * Math.sin(q.phase + (2 * Math.PI * q.t) / PERIOD);
  // what the ball gave it carries it off its way, and it swings back
  q.ovx += (-SPRING * q.ox - DAMP * q.ovx) * h;
  q.ovy += (-SPRING * q.oy - DAMP * q.ovy) * h;
  q.ox += q.ovx * h;
  q.oy += q.ovy * h;
  const far = Math.hypot(q.ox, q.oy);
  if (far > LURCH) { q.ox *= LURCH / far; q.oy *= LURCH / far; }
  let x = P.x - P.ty * swing + q.ox;
  let y = P.y + P.tx * swing + q.oy;
  if (!inside(ph.layout, x, y, EDGE)) { x = P.x; y = P.y; } // its way itself is on the table: check() has seen to that
  q.vx = (x - q.x) / h;
  q.vy = (y - q.y) / h;
  q.x = x;
  q.y = y;
  // over what stands in its way it bobs up in time
  const i = Math.round(q.s / it.pace);
  const span = Math.ceil((c.size + 1) / it.pace);
  let top = 0;
  for (let j = Math.max(0, i - span); j <= i + span && j < it.over.length; j++) if (it.over[j] > top) top = it.over[j];
  top = Math.max(top, STACK * Math.min(1, 1 - (Math.hypot(x - c.x, y - c.y) - 0.5) / (c.r + 1))); // it slides down the side of its own chimney
  let goal = c.size + SKIM + top;
  if (q.ball) goal = Math.max(goal, c.lift + q.ball.r + SIT);
  const z = q.z + (goal - q.z) * Math.min(1, EASE * h);
  q.vz = (z - q.z) / h;
  q.z = z;
}

/** It bursts. A ball that was in it falls from where it is. */
function pop(ph, it, q, by, spike = null) {
  const b = q.ball;
  it.list.splice(it.list.indexOf(q), 1);
  it.pops.push({ x: q.x, y: q.y, z: q.z, t: ph.time, full: !!b, by });
  if (it.pops.length > KEPT) it.pops.shift();
  if (b) {
    q.ball = null;
    ph.letGo(b, q.vx, q.vy);
    b.vz = Math.min(0, q.vz);
    b.ux = b.uy = b.wz = 0;
    b.bubbleT = ph.time;
    it.falling.push({ b, t: ph.time, x: b.x, y: b.y });
  }
  ph.tell(it, 'bubble', { phase: 'pop', by, ball: b, full: !!b, x: q.x, y: q.y, z: q.z, ...(spike && { spike: spike.def.id }) });
}

function sting(ph, j, ball, vent, count) {
  j.hitT = ph.time;
  j.cool = 0.3;
  j.stings++;
  ph.tell(j, 'bubble', { phase: 'sting', ball, by: vent ? vent.def.id : null, count });
}

export default {
  list: 'bubbles',
  defaults: { every: 4, rise: 14, most: 3, size: 2.5, lift: 4.2, life: 12, sway: 1.2, reach: 30, tall: 5, on: true },
  check(d, L) {
    const kind = kindOf(d);
    if (!KINDS.includes(kind)) return ['kind can only be "jelly" (a jellyfish) or "spike" (an urchin): without it, this is a vent'];
    const c = { ...this.defaults, ...USUAL[kind], ...d };
    if (!located(c)) return ['needs x and y'];
    if (!onTable(L, c.x, c.y, c.r)) return ['it reaches off the table'];
    if (kind === 'jelly') {
      const err = within(c, { r: [1, 4], z: [4.5, 10] });
      if (err.length) return err;
      const ball = 2 * L.ballRadius;
      if (c.z - c.r < ball + 0.499) err.push(`a ball on the playfield would touch it: z - r at least ${least(ball + 0.5)}`);
      if (c.z + c.r > 11.601) err.push('it would press against the glass: z + r at most 11.6');
      const vents = (L.bubbles || []).filter((v) => kindOf(v) === 'vent' && located(v)).map((v) => ({ ...this.defaults, ...USUAL.vent, ...v }));
      const near = Math.min(...vents.map((v) => {
        const way = samplePath(wayOf(v), 12);
        return Math.min(...way.pts.map(([x, y]) => Math.hypot(x - c.x, y - c.y))) - 0.6 * v.size - c.r;
      }));
      if (vents.length && near > 0) err.push(`no bubble comes near it: it hangs ${least(near)} cm too far from the way of the nearest vent`);
      return err;
    }
    if (kind === 'spike') {
      const err = within(c, { r: [0.8, 3], tall: [2.5, 9] });
      if (err.length) return err;
      const wall = rests(L, [body(c)]);
      if (wall) err.push(`a ball could come to rest between it and "${wall}": leave ${least(2 * L.ballRadius + 0.8)} cm or more between them, or none`);
      return [...err, ...inBowl(L, [body(c)])];
    }
    const err = within(c, { r: [1, 3], every: [0.5, 120], rise: [3, 60], most: [1, 6], size: [1.8, 3.6], lift: [2.5, 6.5], life: [1, 60], sway: [0, 4], reach: [8, 90] });
    if (!Number.isInteger(c.most)) err.push('most must be a whole number');
    if (d.path !== undefined && !points(d.path, 1)) err.push('path must be a list of points [x, y]: the way its bubbles take from the vent');
    if (err.length) return err;
    if (c.lift + c.size > 9.901) err.push(`a bubble with a ball in it would press against the glass: lift + size at most 9.9, so lift at most ${(9.9 - c.size).toFixed(1)}`);
    const pts = wayOf(c);
    if (pts.some((p, i) => i && Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) < 0.5)) return [...err, 'two points of its path lie on each other'];
    const way = samplePath(pts, 12);
    if (way.length < 8) err.push('its bubbles need a way of 8 cm or more');
    const out = way.pts.find(([x, y]) => !inside(L, x, y, EDGE));
    if (out) err.push(`its bubbles would leave the playfield at [${out[0].toFixed(1)}, ${out[1].toFixed(1)}]: keep their way ${EDGE} cm inside it`);
    const wall = rests(L, [body(c)]);
    if (wall) err.push(`a ball could come to rest between it and "${wall}": leave ${least(2 * L.ballRadius + 0.8)} cm or more between them, or none`);
    return [...err, ...inBowl(L, [body(c)])];
  },
  build(ph, it) {
    const kind = kindOf(it.def);
    const c = (it.cfg = { ...it.cfg, ...USUAL[kind], ...it.def });
    if (kind === 'jelly') return { kind, stings: 0, guests: new Set() };
    if (kind === 'spike') return { kind };
    const way = samplePath(wayOf(c), 12);
    // what stands along the way, and how high: an empty bubble floats over it
    const pace = 0.5;
    const high = new Float64Array(Math.ceil(way.length / pace) + 1);
    const P = {};
    const near = c.size * 0.8;
    const away = (s, x, y) => {
      const [lx, ly] = [s.bx - s.ax, s.by - s.ay];
      const k = Math.max(0, Math.min(1, ((x - s.ax) * lx + (y - s.ay) * ly) / (lx * lx + ly * ly || 1)));
      return Math.hypot(x - s.ax - k * lx, y - s.ay - k * ly);
    };
    const round = [
      ...ph.posts.map((p) => [p.x, p.y, p.r, LOW]), ...ph.bumpers.map((p) => [p.def.x, p.def.y, p.def.r, LOW]), ...ph.toys.map((p) => [p.def.x, p.def.y, p.def.r, LOW]),
      ...(ph.layout.bubbles || []).filter((d) => d !== it.def && d.id !== c.id && kindOf(d) === 'vent' && located(d)).map((d) => [d.x, d.y, d.r ?? USUAL.vent.r, STACK]),
    ];
    for (let i = 0; i < high.length; i++) {
      way.at(i * pace, P);
      for (const s of ph.segs) if (away(s, P.x, P.y) < near) high[i] = Math.max(high[i], s.h ? LOW : WALL);
      for (const [x, y, r, top] of round) if (Math.hypot(P.x - x, P.y - y) < near + r) high[i] = Math.max(high[i], top);
    }
    return { kind, way, at: {}, pace, over: high, list: [], pops: [], falling: [], queue: [], wait: 0.6, every: c.every, rise: c.rise, made: 0 };
  },
  fresh(ph, it) {
    it.on = it.cfg.on;
    if (it.kind !== 'vent') return;
    it.every = it.cfg.every;
    it.rise = it.cfg.rise;
  },
  set(ph, it, on, opts = {}) {
    it.on = !!on;
    if (it.kind !== 'vent') return;
    if (opts.every > 0) it.every = Math.max(0.5, opts.every);
    if (opts.rise > 0) it.rise = Math.max(3, Math.min(60, opts.rise));
    if (opts.breathe) it.wait = 0;
    if (opts.pop) for (const q of [...it.list]) pop(ph, it, q, 'rules');
  },
  step(ph, it, h) {
    if (it.kind === 'jelly') { for (const b of it.guests) if (!b.alive || b.ride || b.held) it.guests.delete(b); return; }
    if (it.kind !== 'vent') return;
    const c = it.cfg;
    it.wait -= h;
    if (it.on && it.wait <= 0 && it.list.length < c.most) {
      it.wait = it.every * (0.85 + 0.3 * ph.rand());
      it.list.push({ n: ++it.made, x: c.x, y: c.y, z: STACK, vx: 0, vy: 0, vz: 0, k: 0, s: 0, v: 0, t: 0, phase: 2 * Math.PI * ph.rand(), ox: 0, oy: 0, ovx: 0, ovy: 0, ball: null, heldT: 0, bx: 0, by: 0, bz: 0, stung: new Set() });
    }
    for (let i = it.falling.length - 1; i >= 0; i--) {
      const f = it.falling[i];
      const b = f.b;
      const into = b.held || b.ride?.ride;
      if (b.alive && !into && ph.time - f.t < 3) continue;
      it.falling.splice(i, 1);
      // a saucer, a hole or a basket has caught it before it touched the floor
      if (b.alive && into) ph.tell(it, 'bubble', { phase: 'land', ball: b, secs: ph.time - f.t, from: [f.x, f.y], into: into.def.id, x: b.x, y: b.y });
    }
    const others = ph.el.bubbles;
    for (let i = it.list.length - 1; i >= 0; i--) {
      const q = it.list[i];
      if (q.k < 1) { // it grows at the mouth, sitting on it
        q.k = Math.min(1, q.k + h / SWELL);
        q.z = STACK + 0.75 * c.size * q.k;
        if (q.k >= 1) ph.tell(it, 'bubble', { phase: 'blow' });
        continue;
      }
      q.t += h;
      q.v += (it.rise - q.v) * Math.min(1, 2.5 * h);
      q.s += q.v * h;
      float(ph, it, q, h);
      if (q.ball && !q.ball.alive) q.ball = null; // somebody took it away
      if (q.ball) q.heldT += h;
      if (q.s >= it.way.length) { pop(ph, it, q, 'end'); continue; }
      if (q.ball && q.heldT > c.life) { pop(ph, it, q, 'time'); continue; }
      let burst = null;
      for (const o of others) {
        if (o.kind === 'vent' || !o.on) continue;
        const far = Math.hypot(q.x - o.cfg.x, q.y - o.cfg.y);
        if (o.kind === 'spike') { if (far < c.size + o.cfg.r - 0.3 && q.z - c.size < o.cfg.tall) burst = o; continue; }
        if (!q.ball || q.stung.has(o) || far > o.cfg.r + 0.6 * c.size || Math.abs(q.z - o.cfg.z) > o.cfg.r + c.size) continue;
        q.stung.add(o);
        sting(ph, o, q.ball, it, q.stung.size);
      }
      if (burst) pop(ph, it, q, 'spike', burst);
    }
  },
  ground(ph, it, b, g) {
    if (it.kind === 'jelly') return;
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d >= c.r + b.r) return;
    // what comes down on top of it rolls off, and from the very middle down the table
    if (d < 0.05) roof(b, g, it.kind === 'vent' ? STACK : SHELL, d, 0, -1);
    else roof(b, g, it.kind === 'vent' ? STACK : SHELL, d, dx, dy);
  },
  collide(ph, it, b) {
    if (it.kind === 'jelly') return;
    const c = it.cfg;
    const top = it.kind === 'vent' ? STACK : SHELL;
    const d = Math.hypot(b.x - c.x, b.y - c.y);
    if (d >= c.r + b.r || over(b, top, d)) return;
    const sp = ph.round(b, c.x, c.y, c.r, it.kind === 'vent' ? ph.mats.wood : ph.mats.rubber, 0, 0, 1, reach(b, top));
    if (sp <= 0) return;
    it.hitT = ph.time;
    knock(ph, it, b, sp, 'post', it.kind === 'vent' ? 'wood' : 'rubber');
  },
  sense(ph, it, b) {
    if (it.kind === 'spike') return false;
    if (it.kind === 'jelly') { // a ball that flies so high by itself
      const c = it.cfg;
      const near = Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) < c.r + b.r;
      if (!near) it.guests.delete(b);
      else if (it.on && !it.guests.has(b)) { it.guests.add(b); sting(ph, it, b, null, 1); }
      return false;
    }
    for (let i = it.falling.length - 1; i >= 0; i--) {
      const f = it.falling[i];
      if (f.b !== b || b.z - b.r - ph.gnd.z > 1e-6) continue;
      it.falling.splice(i, 1);
      ph.tell(it, 'bubble', { phase: 'land', ball: b, secs: ph.time - f.t, from: [f.x, f.y], x: b.x, y: b.y });
    }
    const c = it.cfg;
    if (b.r > c.size - 0.6 || ph.time < (b.bubbleT ?? -9) + REST) return false;
    const touch = c.size + 0.35 * b.r;
    for (const q of it.list) {
      if (q.ball || q.k < 1 || Math.abs(b.x - q.x) > touch || Math.abs(b.y - q.y) > touch) continue;
      if (Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z) > touch) continue;
      const { x, y, z, vx, vy } = b;
      const speed = Math.hypot(vx, vy);
      ph.grab(it, b, x, y);
      it.held = null; // it holds more than one
      it.queue.push(b);
      b.z = z;
      q.ball = b;
      q.heldT = 0;
      q.bx = x - q.x;
      q.by = y - q.y;
      q.bz = z - q.z;
      const k = speed > 0 ? Math.min(1, 45 / (PUSH * speed)) * PUSH : 0;
      q.ovx += vx * k;
      q.ovy += vy * k;
      it.hitT = ph.time;
      ph.tell(it, 'bubble', { phase: 'take', ball: b, speed, x: q.x, y: q.y });
      return true;
    }
    return false;
  },
  held(ph, it, b, h) {
    const q = it.list.find((o) => o.ball === b);
    if (!q) { ph.letGo(b); return; }
    // it drifts to its place inside, a little below the middle
    const k = Math.max(0, 1 - 9 * h);
    q.bx *= k;
    q.by *= k;
    q.bz = -SIT + (q.bz + SIT) * k;
    const x = q.x + q.bx;
    const y = q.y + q.by;
    b.vx = (x - b.x) / h;
    b.vy = (y - b.y) / h;
    b.x = x;
    b.y = y;
    b.z = Math.max(b.r, q.z + q.bz);
  },
  action(ph, it, pressed) {
    if (!pressed || it.kind !== 'vent') return;
    for (const q of [...it.list]) if (q.ball && q.heldT > SOON) pop(ph, it, q, 'button');
  },
  ghost: true,
  score: {
    bubble: (e) => (e.phase === 'take' ? { points: e.def.points ?? USUAL.vent.points, say: 'LAUNCH POPS THE BUBBLE' } : e.phase === 'sting' ? { points: (e.def.points ?? USUAL.jelly.points) * Math.min(3, e.count || 1), bonus: 250 } : 0),
  },
  sound: {
    bubble: (e, play, pan) => {
      const at = { pan: pan(e.x) };
      if (e.phase === 'blow') play('bubbleBlow', { ...at, gain: 0.5 });
      else if (e.phase === 'take') play('bubbleTake', at);
      else if (e.phase === 'pop') play('bubblePop', { ...at, full: !!e.full, gain: e.full ? 1 : 0.25 });
      else if (e.phase === 'sting') play('bubbleSting', { ...at, count: e.count || 1 });
      else if (e.phase === 'land') play('bubbleLand', at);
    },
  },
  voices: {
    // a glug from the chimney: two drops of air, the second one higher
    bubbleBlow: (a) => {
      a.tone({ f: 250, f2: 420, dur: 0.07, a: 0.012, gain: 0.1 });
      a.tone({ f: 330, f2: 640, dur: 0.09, a: 0.012, gain: 0.08, t: 0.09 });
    },
    // the skin closes around the ball: a wet note that climbs, as the ball does
    bubbleTake: (a) => {
      a.tone({ f: 290, f2: 880, dur: 0.2, a: 0.02, gain: 0.26 });
      a.tone({ type: 'triangle', f: 580, f2: 1320, dur: 0.16, a: 0.03, gain: 0.08, t: 0.05 });
      a.noise({ type: 'lowpass', f: 900, f2: 2600, q: 0.8, dur: 0.16, a: 0.03, gain: 0.12 });
    },
    // it bursts: the snap of the skin, and the drop of water that is left of it
    bubblePop: (a, p) => {
      a.noise({ type: 'highpass', f: 2600, q: 0.7, dur: 0.035, gain: 0.5 });
      a.tone({ f: 1250, f2: 420, dur: 0.06, gain: 0.3 });
      if (p.full) a.tone({ f: 520, f2: 760, dur: 0.05, a: 0.01, gain: 0.12, t: 0.07 });
    },
    // a jellyfish lights up: glass, struck softly, higher with every one of the ride
    bubbleSting: (a, p) => {
      const n = Math.min(4, p.count || 1);
      a.bell({ f: a.chord(n, 1), gain: 0.16, dur: 0.8 });
      a.bell({ f: a.chord(n + 2, 1), gain: 0.09, dur: 0.7, t: 0.09 });
      a.tone({ f: a.chord(n, 2), dur: 0.3, a: 0.04, gain: 0.04, t: 0.02 });
    },
    // the ball sinks to the floor: a dull knock, and the water closes over it
    bubbleLand: (a) => {
      a.tone({ type: 'triangle', f: 300, f2: 150, dur: 0.11, gain: 0.3, body: 0.6 });
      a.noise({ type: 'lowpass', f: 1400, f2: 500, q: 0.7, dur: 0.14, a: 0.01, gain: 0.16 });
    },
  },
};
