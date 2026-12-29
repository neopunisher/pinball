// Captive ball: a steel ball on a short track of its own, behind two pins. The player's ball cannot get in: it hands its
// speed to the captive one, which runs up the track and rolls back (on a track that does not climb, a weak spring brings
// it back). A hit at 50 cm/s sends it to the target at the end, 7 cm away; a ball that only brushes past hardly moves it.
//   { id, x, y, angleDeg: 90, len: 7, points: 100, target: 1000 }
//     x, y: where the captive ball rests. angleDeg: which way its track runs (90 = up the table, never down it).
//     len: how far it can run, 2 or more. points: for a knock. target: for reaching the end
// The housing is 5 cm wide and ends 2.4 cm beyond len. A ball must get past it, or it lies down between housing and wall:
// leave 2.8 cm there, or lay a wall over the gap. Switched off, the captive ball rolls but counts for nothing.
// Events: 'captive' { ball, speed }  it was knocked, and sets off at this speed       'captive:target' { ball, speed }  it reached the end
import { bounceOf } from '../physics-config.js';
import { solid, stands } from './bowls.js';
import { knock, located } from './shared.js';

export const HIGH = 2.95; // cm: the wires over the track
export const PIN = 0.35; // radius of the pins in front
export const AHEAD = 0.5; // how far they stand ahead of the captive ball's centre
export const HALF = 1.95; // half the width of the housing at its corners
export const BEHIND = 0.8; // from the face of the target to the back of the housing
const BOW = 0.045; // how far a side bows outwards, as a share of its length
const BEND = 2 * Math.atan(2 * BOW); // the angle by which it is turned at either end
const KNOCK = 15; // cm/s: less than this does not count
const SPRING = 70; // cm/s²: brings it back on a track that does not climb

// ---- a closed block on the playfield, also used by other parts -------------

/** One side of it from a to b, with the block on the left. It bows outwards, so that no ball can come to rest on one that lies level. */
function side([ax, ay], [bx, by]) {
  const l = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / l;
  const uy = (by - ay) / l;
  const h = BOW * l;
  const R = (l * l * 0.25 + h * h) / (2 * h);
  return { ax, ay, bx, by, ux, uy, l, R, cx: (ax + bx) / 2 - uy * (R - h), cy: (ay + by) / 2 + ux * (R - h) };
}
/** Its four sides, the front one first: from a0 to a1 along (tx, ty) and hw to either side, seen from (x, y). */
export function blockSides(x, y, tx, ty, a0, a1, hw) {
  const c = [[a0, hw], [a0, -hw], [a1, -hw], [a1, hw]].map(([a, l]) => [x + a * tx - l * ty, y + a * ty + l * tx]);
  return c.map((p, i) => side(p, c[(i + 1) % 4]));
}
/** It stands there for good, and the search for places where a ball would lie (rests() in bowls.js) has to know. sides: (part, ball radius) => its sides */
export const blocks = (list, usual, sides) => stands.push((L) => (L[list] || []).flatMap((d) => sides({ ...usual, ...d }, L.ballRadius).map((s) => solid([s.ax, s.ay], [s.bx, s.by], 0, d.id))));
/** How far the ball's centre is outside a side (inside: negative). */
const outside = (b, s) => (b.x - s.ax) * s.uy - (b.y - s.ay) * s.ux;
/** For check(): would a ball come to rest between the block and a wall? Then where, in words. */
export function pocket(L, sides) {
  const r = L.ballRadius + 0.05; // a gap that hardly lets a ball through is too narrow as well
  const gate = (g) => [[g.hx, g.hy], [g.hx + g.len * Math.cos(g.a0), g.hy + g.len * Math.sin(g.a0)]]; // closed, it is a wall 0.6 cm thick
  const lines = [...L.walls.map((w) => ({ name: `wall "${w.id}"`, pts: w.pts, r })), ...L.gates.map((g) => ({ name: `gate "${g.id}"`, pts: gate(g), r: r + 0.3 }))];
  for (const s of sides) {
    const out = Math.atan2(-s.ux, s.uy); // the way it looks
    // it rolls along the side and round the corner at its end, a millimetre at a time
    for (const [cx, cy, R, from, to] of [[s.cx, s.cy, s.R, out - BEND, out + BEND], [s.bx, s.by, 0, out + BEND, out + Math.PI / 2 - BEND]]) {
      for (let a = from; a < to; a += 0.1 / (R + r)) {
        const nx = Math.cos(a);
        const ny = Math.sin(a);
        const x = cx + (R + r) * nx;
        const y = cy + (R + r) * ny;
        const near = lines.map((l) => ({ ...l, ...nearest(l.pts, x, y) }));
        if (near.some((w) => w.d < w.r - 0.2)) continue; // no room for it here
        // held from both sides, and gravity presses it down between them
        const w = near.find((w) => {
          const det = nx * (y - w.y) - ny * (x - w.x);
          return Math.abs(w.d - w.r) < 0.08 && (w.x - x) / det > 0.02 && (w.d * nx) / det > 0.02;
        });
        if (w) return `a ball would come to rest between it and ${w.name}, at ${x.toFixed(1)}, ${y.toFixed(1)}: leave ${(2 * r).toFixed(1)} cm or more there, or lay a wall over the gap that slopes away from it`;
      }
    }
  }
  return null;
}
/** The point nearest to (x, y) on a line of points, and how far it is. */
function nearest(line, x, y) {
  let best = { d: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [dx, dy] = [line[i][0] - ax, line[i][1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best.d) best = { d, x: ax + t * dx, y: ay + t * dy };
  }
  return best;
}

/** The ball against the block. The front is left to the part itself. Returns the impact speed, like ph.round(). */
export function hitBlock(ph, b, sides, m) {
  let sp = -1;
  let way = sides[0]; // out of the block by the nearest side, should a ball ever be put down inside it
  let far = -Infinity;
  for (const s of sides) {
    const e = outside(b, s);
    if (e > far) { far = e; way = s; }
    if (e <= 0 || s === sides[0]) continue;
    const t = (b.x - s.ax) * s.ux + (b.y - s.ay) * s.uy;
    sp = Math.max(sp, t <= 0 ? ph.round(b, s.ax, s.ay, 0, m) : t >= s.l ? ph.round(b, s.bx, s.by, 0, m) : ph.round(b, s.cx, s.cy, s.R, m));
  }
  if (far <= 0) sp = ph.round(b, way.cx, way.cy, way.R, m);
  if (sp > 0) unbalance(ph, b);
  return sp;
}
/** No ball balances on the top of a curve: the table trembles. (Only at the very top could it lie still, so sideways is along the curve.) */
export function unbalance(ph, b) {
  if (Math.abs(b.vx) + Math.abs(b.vy) < 0.5) b.vx += ph.rand() - 0.5;
}
/** Is the ball above something this high? */
export const above = (b, high) => b.z - b.r > high - 0.3;
/** Whether a ball is where it could touch a housing, and not on top of it. */
export const beside = (b, it, high) => Math.hypot(b.x - it.mid.x, b.y - it.mid.y) <= it.reach + b.r && !above(b, high);
/** A ball that comes down on top of the block rolls across it and off its edge. */
export function roof(b, g, sides, high) {
  if (!above(b, high)) return;
  for (const s of sides) if (outside(b, s) > 0.6 * b.r) return;
  g.z = high;
}

const USUAL = { angle: Math.PI / 2, len: 7, points: 100, target: 1000 };
const housing = ({ x, y, angle, len }, ball) => blockSides(x, y, Math.cos(angle), Math.sin(angle), -AHEAD, len + ball + BEHIND, HALF);
blocks('captives', USUAL, housing);

export default {
  list: 'captives',
  defaults: USUAL,
  check(d, L) {
    if (!located(d)) return ['needs x and y'];
    const { angle, len } = { ...this.defaults, ...d };
    const err = [];
    if (!(len >= 2)) err.push('len must be 2 or more, or the captive ball has nowhere to run');
    if (Math.sin(angle) < -0.2) err.push('its track runs down the table, so a ball would come to rest in its mouth: point angleDeg up or across');
    const end = len + L.ballRadius + BEHIND;
    const x = d.x + end * Math.cos(angle);
    const y = d.y + end * Math.sin(angle);
    if (x < 0 || x > L.width || y > L.length) err.push(`its track ends off the table, at ${x.toFixed(0)}, ${y.toFixed(0)}`);
    return err.length ? err : [pocket(L, housing({ ...d, angle, len }, L.ballRadius))].filter(Boolean);
  },
  build(ph, it) {
    const { x, y } = it.def;
    const { angle, len } = it.cfg;
    const tx = Math.cos(angle);
    const ty = Math.sin(angle);
    const end = len + ph.r + BEHIND;
    const mid = (end - AHEAD) / 2;
    const gap = Math.sqrt((ph.r + PIN) * (ph.r + PIN) - (AHEAD * AHEAD)); // the captive ball lies against both pins
    const at = (a, l) => ({ x: x + a * tx - l * ty, y: y + a * ty + l * tx });
    return {
      s: 0, v: 0, u: 0, turn: 0, by: null, // where it is on its track, its speed, the speed its spin is worth, and who knocked it
      tx, ty,
      spring: Math.max(0, SPRING - ph.slope * ty), // what the slope alone does not give
      sides: housing(it.cfg, ph.r),
      pins: [at(-AHEAD, gap), at(-AHEAD, -gap)],
      // a ball in the mouth stops against both pins. This bar stops it in the same place, however fast it comes
      bar: [at(ph.r - 2 * AHEAD, gap), at(ph.r - 2 * AHEAD, -gap)],
      front: [-tx, -ty],
      mid: at(mid, 0),
      reach: Math.hypot(mid + AHEAD, HALF) + 1,
    };
  },
  step(ph, it, h) {
    const pull = ph.slope * it.ty - ph.cross * it.tx + it.spring; // back to its place. Bent gravity may take it to the target and keep it there
    if (!it.v && !it.s && pull >= 0) return;
    it.v -= pull * h;
    const slip = it.v - it.u; // it slides first and then rolls, like any ball
    const j = Math.sign(slip) * Math.min(ph.cfg.playfield.mu * Math.max(0, ph.down) * h, Math.abs(slip) / 3.5);
    it.v -= j;
    it.u += 2.5 * j;
    it.s += it.v * h;
    it.turn += (it.u / ph.r) * h;
    const { len } = it.cfg;
    const v = Math.abs(it.v);
    const back = v < ph.cfg.deadSpeed ? 0 : v * bounceOf(it.v > 0 ? ph.mats.plastic : ph.mats.metal, v);
    if (it.s >= len && it.v > 0) {
      it.s = len;
      it.v = -back;
      if (it.by && it.on) {
        it.hitT = ph.time;
        ph.tell(it, 'captive:target', { ball: it.by, speed: v });
      }
      it.by = null;
    } else if (it.s <= 0 && it.v <= 0) {
      it.s = 0;
      it.v = back;
      if (!back) { it.u = 0; it.by = null; }
    }
  },
  ground: (ph, it, b, g) => roof(b, g, it.sides, HIGH),
  collide(ph, it, b) {
    if (!beside(b, it, HIGH)) return;
    // ball against ball, but the captive one can only give way along its track
    const x = it.def.x + it.tx * it.s;
    const y = it.def.y + it.ty * it.s;
    const ox = x - b.x;
    const oy = y - b.y;
    const d = Math.hypot(ox, oy);
    const rr = 2 * Math.sqrt(b.r * ph.r); // both lie on the floor: a bigger or smaller one touches it higher or lower than its middle
    if (d < rr && d > 1e-6) {
      const along = (ox * it.tx + oy * it.ty) / d;
      const free = along > 0 ? it.s < it.cfg.len : it.s > 0;
      const sp = ph.round(b, x, y, rr - b.r, ph.mats.ball, it.v * it.tx, it.v * it.ty, free ? 1 / (1 + b.m * along * along) : 1);
      if (sp > 0) {
        if (free) it.v += b.m * b.jn * along;
        ph.impact(b, 'ball', 'metal', sp, (x + b.x) / 2, (y + b.y) / 2, { id: it.def.id });
        if (along > 0 && it.v > KNOCK && it.on) {
          if (it.cool <= 0) {
            it.by = b;
            ph.tell(it, 'captive', { ball: b, speed: it.v });
          }
          it.cool = 0.15; // while the two rattle against each other it is one knock, and pays for the target once
        }
      }
    }
    const steel = ph.mats.metal;
    let sp = ph.seg(b, it.bar[0].x, it.bar[0].y, it.bar[1].x, it.bar[1].y, steel, 0, 0, it.front);
    for (const p of it.pins) sp = Math.max(sp, ph.round(b, p.x, p.y, PIN, steel));
    sp = Math.max(sp, hitBlock(ph, b, it.sides, steel));
    if (sp > 0) knock(ph, it, b, sp, 'wall', 'metal');
  },
  score: { captive: (e) => e.item.cfg.points, 'captive:target': (e) => e.item.cfg.target },
  sound: {
    captive: (e, play, pan) => play('captive', { speed: e.speed, pan: pan(e.x) }),
    'captive:target': (e, play, pan) => play('captiveTarget', { speed: e.speed, pan: pan(e.x) }),
  },
  voices: {
    // steel on steel, twice in quick succession, and the ball sets off along its track
    captive: (a, p) => {
      const k = Math.min(1, (p.speed ?? 150) / 300);
      for (const [t, q] of [[0, 1], [0.017, 0.5]]) {
        a.noise({ f: 5200, q: 2, dur: 0.012, gain: (0.4 + 0.8 * k) * q, t });
        a.tone({ f: 4150, dur: 0.06, gain: (0.12 + 0.24 * k) * q, t });
        a.tone({ f: 6700, dur: 0.035, gain: (0.07 + 0.14 * k) * q, t });
      }
      a.noise({ type: 'lowpass', f: 300 + 200 * k, f2: 180, q: 2, a: 0.03, dur: 0.34, gain: 0.14 + 0.2 * k, t: 0.02, body: 0.6 });
    },
    // a thick plastic plate on a leaf spring, and the small bell behind it
    captiveTarget: (a, p) => {
      const k = Math.min(1, (p.speed ?? 150) / 250);
      a.tone({ type: 'triangle', f: 560, f2: 390, dur: 0.09, gain: 0.15 + 0.25 * k, body: 0.5 });
      a.noise({ f: 1500, q: 2.5, dur: 0.025, gain: 0.2 + 0.3 * k });
      a.bell({ f: a.chord(5, 1), gain: 0.04 + 0.05 * k, dur: 0.9, t: 0.012 });
    },
  },
};
