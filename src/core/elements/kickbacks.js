// Kickback: a coil at the foot of an outlane. While it is lit its plunger stands up in the lane: a ball that has gone
// down there lands on it and is shot back into play. It stays live for half a second more, in case the ball drops
// straight back, and then it is spent: the plunger sinks into the playfield, and the next ball rolls away over it.
//   { id, x, y, w: 2.8, angleDeg: 90, speed: 330, on: true, each: true }
//     x, y: the middle of its plunger. w: how wide it is, 0.8 to 12: as wide as the lane. speed: cm/s
//     angleDeg: the way it kicks (90 = up the table). What stands there within 25 cm throws the ball back: lean 2 degrees
//     to the middle to pass the targets at the side of a table. Its lamp, an arrow, lies 6.5 to 13 cm on: keep that clear of
//     other lamps (there is room for a rollover before it)
//     each: lit again with every new ball. Left out, only a kickback that starts lit is
// Events: 'kickback' { ball }  fired       'kickback:lit' { on }
import { located } from './shared.js';
export const HEAD = { half: 0.4, tall: 2.1, stroke: 2.4 }; // cm: half as thick as this, how high it stands, how far it strikes
const FACE = { e: 0, fade: 0, mu: 0.1 }; // the spring behind the plunger takes up the blow: a ball stops dead on it
const DELAY = 0.05; // s from the ball landing on the plunger to the coil pulling in
const PULSE = 0.06; // s: the longest the coil is on, when something holds the plunger back
const AGAIN = 0.5; // s it stays live after it has fired
const RETURN = 26; // cm/s: the spring draws the plunger back
const SOLID = 0.3; // risen this far, it stops a ball
const CLEAR = 25; // cm: what stands in the ball's way nearer than this costs the shot

// ---- the tops of low things, also used by the other parts with a coil ------
const EASE = 0.4; // how steeply a top falls off towards its edges
/** Has the ball come down out of the air on something `tall` cm high, d cm beyond the middle of its top? */
export const over = (b, tall, d) => b.z - b.r > Math.max(0.5, tall - EASE * d - 0.5);
/** Then it rolls off over the edge, (dx, dy) being the way there. Without this it would be pushed out sideways at once. */
export function roof(b, g, tall, d, dx, dy) {
  if (g.z > tall - EASE * d || !over(b, tall, d)) return;
  const l = Math.hypot(dx, dy) || 1;
  g.z = tall - EASE * d;
  g.sx = (-EASE * dx) / l;
  g.sy = (-EASE * dy) / l;
}

// ---- what the walls beside a part do to it: for check() ---------------------
/** The point nearest to (x, y) on a line of points, and how far it is. */
function near(line, x, y) {
  let best = { d: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const [px, py] = [a[0] + t * dx, a[1] + t * dy];
    const d = Math.hypot(x - px, y - py);
    if (d < best.d) best = { d, x: px, y: py, half: (a[2] ?? 0) + t * ((b[2] ?? 0) - (a[2] ?? 0)) };
  }
  return best;
}
/**
 * Would a ball come to rest between a wall and something solid? lines: the middle lines of its pieces, [[x, y, half as thick], ...].
 * taken(x, y): places where the part takes care of the ball. Returns the problem in words, or null.
 */
export function nook(L, lines, taken = () => false) {
  const r = L.ballRadius;
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25);
      for (let j = 0; j <= n; j++) {
        const [x, y, half] = a.map((v, k) => v + ((b[k] - v) * j) / n);
        const walls = L.walls.filter((w) => near(w.pts, x, y).d < half + 2 * r + 0.2);
        for (let k = 0; walls.length && k < 72; k++) { // a ball that touches it here, all the way round
          const [nx, ny] = [Math.cos((k * Math.PI) / 36), Math.sin((k * Math.PI) / 36)];
          const [px, py] = [x + nx * (half + r), y + ny * (half + r)];
          if (lines.some((o) => { const q = near(o, px, py); return q.d < q.half + r - 0.03; }) || taken(px, py)) continue;
          for (const w of walls) {
            const q = near(w.pts, px, py);
            if (Math.abs(q.d - r) > 0.13) continue;
            // held from both sides, and gravity presses it down between them
            const [mx, my] = [(px - q.x) / q.d, (py - q.y) / q.d];
            const det = nx * my - ny * mx;
            if (-mx / det > 0.02 && nx / det > 0.02 && !walls.some((o) => near(o.pts, px, py).d < r - 0.2)) return `a ball would come to rest between it and wall "${w.id}", at ${px.toFixed(1)}, ${py.toFixed(1)}: leave it ${(2 * r + 0.1).toFixed(1)} cm there, or none`;
          }
        }
      }
    }
  }
  return null;
}
/** The first wall that lies between two points. */
export function between(L, [ax, ay], [bx, by]) {
  const side = (x, y, x0, y0, x1, y1) => Math.sign((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0));
  return L.walls.find((w) => w.pts.some(([dx, dy], i) => {
    if (!i) return false;
    const [cx, cy] = w.pts[i - 1];
    return side(cx, cy, ax, ay, bx, by) * side(dx, dy, ax, ay, bx, by) < 0 && side(ax, ay, cx, cy, dx, dy) * side(bx, by, cx, cy, dx, dy) < 0;
  }));
}

const C = { x: 0, y: 0, d: 0 };
/** The point of the plunger's middle line that is nearest to the ball, and how far it is. */
function nearest(it, b) {
  const dx = b.x - it.def.x;
  const dy = b.y - it.def.y;
  const t = Math.max(-it.half, Math.min(it.half, dy * it.ex - dx * it.ey));
  C.x = it.def.x + it.ex * it.s - it.ey * t;
  C.y = it.def.y + it.ey * it.s + it.ex * t;
  C.d = Math.hypot(b.x - C.x, b.y - C.y);
}
/** Is a loose ball where the plunger comes up? Then it waits. */
function covered(ph, it) {
  const far = it.half + HEAD.half + 0.1;
  for (const b of ph.balls) if (!b.ride && !b.held && Math.hypot(b.x - it.def.x, b.y - it.def.y) < far + b.r) return true;
  return false;
}

export default {
  list: 'kickbacks',
  defaults: { w: 2.8, angle: Math.PI / 2, speed: 330, on: true },
  check(d, L) {
    if (!located(d)) return ['needs x and y'];
    const { w, angle, speed } = { ...this.defaults, ...d };
    const err = [];
    if (!(w >= 0.8 && w <= 12)) err.push('w must be between 0.8 and 12');
    if (!(speed > 0)) err.push('speed must be more than 0');
    if (Math.sin(angle) < 0 && Math.abs(Math.cos(angle)) < 0.05) err.push('it kicks straight down the table, and a ball would come to rest on its back: point angleDeg up, or turn it by 5 or more');
    if (err.length) return err;
    // a wall that stands across its way up throws the ball straight back down the lane
    const [ex, ey, r] = [Math.cos(angle), Math.sin(angle), L.ballRadius];
    for (let s = HEAD.half + r; ey > 0.7 && s < CLEAR; s += 0.25) {
      const [x, y] = [d.x + ex * s, d.y + ey * s];
      const w = L.walls.find((o) => { const q = near(o.pts, x, y); return q.d < r - 0.1 && (x - q.x) * ex + (y - q.y) * ey < -0.9 * q.d; });
      if (w) return [`it throws the ball at wall "${w.id}", ${s.toFixed(0)} cm in front of it, and that throws it straight back: leave its way free for ${CLEAR} cm`];
    }
    return err;
  },
  build: (ph, it) => ({
    ex: Math.cos(it.cfg.angle),
    ey: Math.sin(it.cfg.angle),
    half: Math.max(0, it.cfg.w / 2 - HEAD.half), // its ends are round
    each: it.cfg.each ?? it.on,
    up: it.on ? 1 : 0, // how far the plunger stands out of the playfield, 0..1
    s: 0, // how far it has struck, how fast it is going, the speed it is after, the coil's pull, and until when that pulls
    v: 0,
    top: 0,
    push: 0,
    pulse: 0,
    until: 0, // fired: this is when it is spent
    ball: null, // the ball that lies on it, and for how long it has
    wait: 0,
  }),
  step(ph, it, h) {
    if (it.v > 0 && it.s < HEAD.stroke && ph.time < it.pulse) {
      it.v = Math.min(it.top, it.v + it.push * h);
      it.s += it.v * h;
    } else {
      it.v = 0;
      it.s = Math.max(0, Math.min(it.s, HEAD.stroke) - RETURN * h);
    }

    const b = it.ball?.alive ? it.ball : null;
    it.ball = null; // sense() finds it again if it is still there
    it.wait = b ? it.wait + h : 0;
    if (b && it.wait > DELAY) {
      it.top = ph.coil(it.cfg.speed);
      it.push = (it.top * it.top) / (1.4 * HEAD.stroke); // at full speed before the end of the stroke
      it.v = it.push * h;
      it.pulse = ph.time + PULSE;
      it.wait = 0;
      it.until ||= ph.time + AGAIN;
      ph.tell(it, 'kickback', { ball: b });
    } else if (it.until && ph.time > it.until && !b && !it.v) it.el.set(ph, it, false); // a ball that has just landed is still seen to
    if (!it.on) it.up = Math.max(0, it.up - 16 * h);
    else if (it.up < 1 && (it.up > SOLID || !covered(ph, it))) it.up = Math.min(1, it.up + 12 * h);
  },
  ground(ph, it, b, g) {
    if (it.up < SOLID || b.z - b.r < 0.5) return;
    nearest(it, b);
    if (C.d < HEAD.half + b.r) roof(b, g, HEAD.tall * it.up, C.d, b.x - C.x, b.y - C.y);
  },
  collide(ph, it, b) {
    if (it.up < SOLID) return;
    nearest(it, b);
    const deep = b.r + HEAD.half - C.d;
    if (deep <= 0 || over(b, HEAD.tall * it.up, C.d)) return;
    const since = it.pushed === b ? ph.time - it.pushT : 1; // s ago it has pushed this ball clear
    if (it.v > 0 && (!since || (since < 1.5 * ph.h && deep > 2 * it.v * ph.h + 0.1))) {
      // it is back, and not only because the plunger has come after it: something is in its way, a wall or a heavy ball, and the coil has to give
      if (deep < 0.02) return;
      it.s = Math.max(0, it.s - deep);
      it.v = 1;
      return;
    }
    it.pushed = b;
    it.pushT = ph.time;
    const sp = ph.round(b, C.x, C.y, HEAD.half, FACE, it.ex * it.v, it.ey * it.v);
    if (sp > 0 && !it.v) ph.impact(b, 'post', 'rubber', sp, C.x, C.y, { id: it.def.id });
  },
  sense(ph, it, b) { // a ball that lies on its face, or on the round of an end, against a wall
    if (!it.on || it.up < 1 || it.s > 0 || it.v > 0 || b.z - b.r > 0.5) return;
    if ((b.x - it.def.x) * it.ex + (b.y - it.def.y) * it.ey < 0.5) return;
    nearest(it, b);
    if (C.d < b.r + HEAD.half + 0.12) it.ball = b;
  },
  set(ph, it, on) {
    it.until = 0; // lit again while it was still live: a fresh charge
    if (it.on === !!on) return;
    it.on = !!on;
    ph.tell(it, 'kickback:lit', { on: it.on });
  },
  fresh(ph, it) {
    if (it.each) it.el.set(ph, it, true);
  },
  score: { kickback: () => ({ say: 'KICKBACK' }) },
  sound: {
    kickback: (e, play, pan) => play('kickback', { pan: pan(e.x) }),
    'kickback:lit': (e, play, pan) => play('kickbackLit', { on: e.on, pan: pan(e.x) }),
  },
  voices: {
    // a heavy coil throws the hammer against its stop, and the spring that draws it back twangs
    kickback: (a) => {
      a.coil({ gain: 0.75, f: 98, dur: 0.15, clack: 1500, buzz: 0.03 });
      a.noise({ dur: 0.03, gain: 0.45, f: 900, q: 1.5, t: 0.016, body: 0.8 });
      for (let i = 0; i < 3; i++) a.tone({ f: 236 + i * 173, f2: 222 + i * 160, dur: 0.34 - i * 0.07, gain: 0.07 - i * 0.015, t: 0.03 });
    },
    // the plunger comes up and latches, or its latch lets go and it drops flush into the playfield
    kickbackLit: (a, p) => {
      if (p.on === false) {
        a.noise({ dur: 0.012, gain: 0.6, f: 1900, q: 3 });
        a.noise({ dur: 0.04, gain: 0.5, type: 'lowpass', f: 640, t: 0.06, body: 0.9 });
        a.tone({ f: 170, f2: 90, dur: 0.1, gain: 0.3, t: 0.06, body: 0.7 });
      } else {
        a.coil({ gain: 0.4, f: 165, dur: 0.06, clack: 2100, buzz: 0 });
        a.noise({ dur: 0.016, gain: 0.85, f: 3100, q: 2.5, t: 0.075 });
      }
    },
  },
};
