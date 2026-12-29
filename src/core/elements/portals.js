// Portal: two rings that are one hole. A ball that goes into one comes out of the other, as fast as it went in.
//   { id, x, y, r: 3, faceDeg: 90, to: 'the other one', on: true, points: 500 }
//     r: half as wide as its opening. faceDeg: where its open side looks, 90 is up the table. A wall may stand 0.6 cm or more
//     behind it. It lets balls through while it and the other one are on, and both ways if the other one leads back here
//     to: ['one', 'two', 'three'], every: 1.2   a door that leads somewhere else every 1.2 s; with every: 0 after each ball
//     that went through. it.goal is the id of the ring it leads to just now
// Balls that fall round and round through the same pair would never stop: after TURNS in a row the pair shuts for a moment.
// Events: 'portal' { phase: 'in' | 'out', ball, to }: 'in' at the one, and at the same moment 'out' at the other;
// { phase: 'turn', to } when it leads somewhere else
import { within } from './bowls.js';
import { located } from './shared.js';

const TOUCH = 0.75; // of the ball's radius: it is taken when its middle is this close, and comes out as far in front of the other
const RIM = 0.4; // cm on either side that belong to the ring
const TURNS = 8;
const SOON = 1.6; // s: passes no further apart than this are one and the same fall
const BREAK = 1.5; // s
const open = (it) => it?.on && it.shut <= 0;

export default {
  list: 'portals',
  defaults: { r: 3, face: Math.PI / 2, on: true, every: 0 },
  types: { any: 'to' }, // a text or a list of them
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { r: [2, 9] });
    const to = [].concat(c.to ?? []);
    if (!to.length || !to.every((id) => id !== c.id && L.portals.some((p) => p.id === id))) err.push('`to` must be the id of another portal, or a list of them');
    const [nx, ny] = [Math.cos(c.face), Math.sin(c.face)];
    const ahead = TOUCH * L.ballRadius;
    for (const w of L.walls) {
      for (let i = 1; i < w.pts.length; i++) {
        const [[ax, ay], [bx, by]] = [w.pts[i - 1], w.pts[i]];
        const side = Math.abs((bx - ax) * nx + (by - ay) * ny) > 0.8 * Math.hypot(bx - ax, by - ay); // the wall of a lane that leads into it
        const wide = side ? 0 : c.r - RIM - 0.6;
        for (let s = -wide; s <= wide; s += 0.5) {
          const [px, py] = [c.x + ahead * nx - s * ny, c.y + ahead * ny + s * nx];
          const k = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) * (bx - ax) + (by - ay) * (by - ay) || 1)));
          if (Math.hypot(px - ax - k * (bx - ax), py - ay - k * (by - ay)) < L.ballRadius - 0.01) return [...err, `the wall "${w.id || i}" stands in its opening: keep it 0.6 cm behind`];
        }
      }
    }
    return err;
  },
  build: (ph, { cfg }) => ({ nx: Math.cos(cfg.face), ny: Math.sin(cfg.face), shut: 0, turns: 0, last: -9, all: [].concat(cfg.to), n: 0, goal: [].concat(cfg.to)[0], wait: cfg.every }),
  fresh(ph, it) {
    it.on = it.cfg.on;
    it.shut = it.turns = 0;
  },
  /** On to the next place it leads to. */
  turn(ph, it) {
    it.n = (it.n + 1) % it.all.length;
    it.goal = it.all[it.n];
    it.wait = it.cfg.every;
    ph.tell(it, 'portal', { phase: 'turn', to: it.goal });
  },
  step(ph, it, h) {
    if (it.shut > 0) it.shut -= h;
    if (it.cfg.every > 0 && it.all.length > 1 && it.on && (it.wait -= h) <= 0) this.turn(ph, it);
  },
  sense(ph, it, b, h) {
    const dx = b.x - it.cfg.x;
    const dy = b.y - it.cfg.y;
    const near = TOUCH * b.r;
    const d = dx * it.nx + dy * it.ny; // in front of it
    const v = b.vx * it.nx + b.vy * it.ny;
    // where it will be after the next sub-step: a fast ball would hit the wall behind before anyone had seen it here
    if (v >= 0 || d + v * h > near || d < -1.5) return false;
    const s = dy * it.nx - dx * it.ny + (b.vy * it.nx - b.vx * it.ny) * Math.max(0, (d - near) / -v); // along it
    if (Math.abs(s) > it.cfg.r - RIM) return false;
    const to = ph.parts.get(it.goal);
    if (!open(it) || !open(to)) return false;
    it.turns = to.turns = ph.time - Math.max(it.last, to.last) < SOON ? it.turns + 1 : 1;
    it.last = ph.time;
    if (it.turns > TURNS) { it.shut = to.shut = BREAK; it.turns = to.turns = 0; return false; }
    ph.tell(it, 'portal', { phase: 'in', ball: b, to: to.def.id, x: b.x, y: b.y });
    // what points into the one points out of the other
    const c = -(it.nx * to.nx + it.ny * to.ny);
    const e = -(it.nx * to.ny - it.ny * to.nx);
    const turn = (x, y) => [c * x - e * y, e * x + c * y];
    const side = Math.max(b.r * 0.6 + RIM - to.cfg.r, Math.min(to.cfg.r - RIM - b.r * 0.6, -s));
    b.x = to.cfg.x + near * to.nx - side * to.ny;
    b.y = to.cfg.y + near * to.ny + side * to.nx;
    [b.vx, b.vy] = turn(b.vx, b.vy);
    [b.ux, b.uy] = turn(b.ux, b.uy);
    const out = b.vx * to.nx + b.vy * to.ny;
    if (out < 25) { b.vx += (25 - out) * to.nx; b.vy += (25 - out) * to.ny; }
    b.bat = null;
    ph.tell(to, 'portal', { phase: 'out', ball: b, to: it.def.id, x: b.x, y: b.y });
    if (it.all.length > 1 && !it.cfg.every) this.turn(ph, it);
    return true;
  },
  hum: (it) => (open(it) ? 0.15 : 0),
  score: { portal: (e) => (e.phase === 'in' ? e.def.points ?? 500 : 0) },
  sound: { portal: (e, play, pan) => play({ in: 'portalIn', out: 'portalOut', turn: 'portalTurn' }[e.phase], { pan: pan(e.x) }) },
  voices: {
    portalIn: (a) => {
      a.tone({ type: 'sine', f: 880, f2: 110, dur: 0.22, gain: 0.14 });
      a.noise({ f: 2400, f2: 300, q: 3, dur: 0.2, gain: 0.1 });
    },
    portalTurn: (a) => a.tone({ type: 'triangle', f: 1320, f2: 1180, dur: 0.06, gain: 0.16 }),
    portalOut: (a) => {
      a.tone({ type: 'sine', f: 165, f2: 1100, dur: 0.26, a: 0.18, gain: 0.1 });
      a.noise({ f: 300, f2: 2800, q: 2, dur: 0.26, a: 0.16, gain: 0.18 });
    },
  },
};
