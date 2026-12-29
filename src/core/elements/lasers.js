// Laser: a beam across the playfield, as high as the middle of the ball. It ends on the first thing in its way, and a ball
// throws it back like the mirror that it is, wherever it happens to roll. So the player can steer it, with the ball. A ball that
// can be seen through, of glass, ice or a bubble, lets it in, bends it like a lens and lets it out on the other side.
//   { id, x, y, angleDeg, range: 130, sweepDeg: 0, sec: 4, on: true, color, points: 50, aims: [{ id, x, y, r: 1.1, points: 1000 }] }
//     sweepDeg: it swings this far to either side, once to and fro in `sec` seconds
//     aims: crystals that stand on the table and wait for the beam. They are solid, and they shine when it finds them
//   A wall of mat 'mirror' throws it back as well.
// Rules: { "part": id, "angle": 120 } turns it there, { "part": id, "turn": -30 } on by so much, { "part": id, "to": "ruby" } to one of
//        its crystals or to a spot [x, y]. Degrees, anticlockwise from the right, in `sec` 0.6. With a new ball it is as the table says.
// it.path: [[x, y], ...] is where the beam runs just now, for the renderer; it.lit: Map(aim id → when the beam last touched it).
// Events: 'laser' { phase: 'cut' | 'clear', ball }  a ball rolls into the beam, and out of it again
//         'laser' { phase: 'hit', aim, ball }       the beam finds a crystal. ball: the last one that threw it there, if one did
import { within } from './bowls.js';
import { located } from './shared.js';

const RATE = 1 / 60; // s: how often its way is worked out
const TURNS = 5; // how often it is thrown back at most
const AGAIN = 0.6; // s a crystal has to be in the dark before it can be found again
const DEG = Math.PI / 180;
const CLEAR = { __proto__: null, glass: 1.5, ice: 1.31, bubble: 1 }; // what light goes through, and how much it is bent there
const still = ({ angle }) => ({ from: angle, to: angle, t: 0, sec: 0 });

/** The nearest thing a ray from (x, y) along (dx, dy) runs into: { t, nx, ny, ball, aim, mirror, r }. */
function meet(ph, it, x, y, dx, dy, from) {
  let best = { t: it.cfg.range };
  const round = (cx, cy, r, extra) => {
    const [ox, oy] = [x - cx, y - cy];
    const b = ox * dx + oy * dy;
    const q = b * b - ox * ox - oy * oy + r * r;
    if (q <= 0) return;
    const t = -b - Math.sqrt(q);
    if (t > 1e-4 && t < best.t) best = { t, r, nx: (ox + dx * t) / r, ny: (oy + dy * t) / r, ...extra };
  };
  for (const b of ph.balls) {
    const up = b.z - ph.r; // how far off its middle the beam goes through the ball
    if (b !== from && Math.abs(up) < b.r) round(b.x, b.y, Math.sqrt(b.r * b.r - up * up), { ball: b });
  }
  for (const a of it.cfg.aims || []) round(a.x, a.y, a.r ?? 1.1, { aim: a });
  for (const p of ph.posts) round(p.x, p.y, p.r, {});
  for (const p of ph.bumpers) round(p.def.x, p.def.y, p.def.r, {});
  for (const p of ph.toys) round(p.def.x, p.def.y, p.def.r, {});
  const bats = ph.flippers.map((f) => ({ ax: f.def.x, ay: f.def.y, bx: f.def.x + f.def.len * Math.cos(f.theta), by: f.def.y + f.def.len * Math.sin(f.theta) }));
  for (const s of [...ph.segs, ...bats]) {
    if (s.drop?.down) continue;
    const [ex, ey] = [s.bx - s.ax, s.by - s.ay];
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-9) continue;
    const t = ((s.ax - x) * ey - (s.ay - y) * ex) / det;
    const u = ((s.ax - x) * dy - (s.ay - y) * dx) / det;
    if (t < 1e-4 || t >= best.t || u < 0 || u > 1) continue;
    if (s.front && dx * s.front[0] + dy * s.front[1] > 0) continue; // through a one-way wall from behind
    const l = Math.hypot(ex, ey);
    best = { t, nx: -ey / l, ny: ex / l, mirror: s.mat === 'mirror' };
  }
  return best;
}

export default {
  list: 'lasers',
  defaults: { range: 130, angle: 0, sweep: 0, sec: 4, on: true },
  check(d) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { range: [5, 300], sec: [0.3, 60] });
    for (const a of c.aims || []) if (!a.id || !Number.isFinite(a.x) || !Number.isFinite(a.y)) err.push('every one of its aims needs id, x and y');
    return err;
  },
  build: (ph, { cfg }) => ({ a: cfg.angle, way: still(cfg), tick: 0, path: [], lit: new Map(), cutBy: null }), // way: how it turns
  fresh(ph, it) {
    it.on = it.cfg.on;
    it.way = still(it.cfg);
  },
  set(ph, it, on, { angle, turn, to, sec = 0.6 } = {}) {
    it.on = !!on;
    const { x, y, aims = [] } = it.cfg;
    const spot = typeof to === 'string' ? aims.find((a) => a.id === to) : to && { x: to[0], y: to[1] };
    const from = this.heading(ph, it);
    const want = spot ? Math.atan2(spot.y - y, spot.x - x) : angle * DEG;
    if (Number.isFinite(want)) it.way = { from, to: from + Math.atan2(Math.sin(want - from), Math.cos(want - from)), t: ph.time, sec }; // the shorter way round
    else if (turn) it.way = { from, to: it.way.to + turn * DEG, t: ph.time, sec }; // two in a row add up
  },
  /** Where it points, apart from its sweep. */
  heading(ph, { way }) {
    const k = way.sec > 0 ? Math.min(1, (ph.time - way.t) / way.sec) : 1;
    return way.from + (way.to - way.from) * k * k * (3 - 2 * k);
  },
  step(ph, it, h) {
    if ((it.tick += h) < RATE) return;
    it.tick -= RATE;
    const c = it.cfg;
    it.a = this.heading(ph, it) + (c.sweep ? c.sweep * Math.sin((2 * Math.PI * ph.time) / c.sec) : 0);
    it.path = [[c.x, c.y]];
    let cut = null;
    if (it.on) {
      let [x, y, dx, dy] = [c.x, c.y, Math.cos(it.a), Math.sin(it.a)];
      let from = null;
      let left = c.range;
      for (let n = 0; n <= TURNS && left > 0.5; n++) {
        const m = meet(ph, it, x, y, dx, dy, from);
        const t = Math.min(m.t, left);
        x += dx * t;
        y += dy * t;
        left -= t;
        it.path.push([x, y]);
        if (n === 0) cut = m.ball || null;
        if (m.aim) {
          const last = it.lit.get(m.aim.id) ?? -9;
          it.lit.set(m.aim.id, ph.time);
          if (ph.time - last > AGAIN) ph.tell(it, 'laser', { phase: 'hit', aim: m.aim.id, ball: from, x: m.aim.x, y: m.aim.y, points: m.aim.points });
        }
        if (!m.ball && !m.mirror) break;
        const straight = -(dx * m.nx + dy * m.ny); // how squarely it comes in: 1, or 0 when it only brushes by
        const bend = CLEAR[m.ball?.of];
        from = m.ball || null;
        if (!bend) {
          dx += 2 * straight * m.nx;
          dy += 2 * straight * m.ny;
          continue;
        }
        const inner = Math.sqrt(1 - (1 - straight * straight) / (bend * bend));
        dx = dx / bend + (straight / bend - inner) * m.nx;
        dy = dy / bend + (straight / bend - inner) * m.ny;
        const deep = 2 * m.r * inner;
        const [ox, oy] = [m.nx + dx * 2 * inner, m.ny + dy * 2 * inner]; // the way out of the ball on its far side
        x += dx * deep;
        y += dy * deep;
        left -= deep;
        n++;
        it.path.push([x, y]);
        dx = dx * bend + (straight - bend * inner) * ox;
        dy = dy * bend + (straight - bend * inner) * oy;
      }
    }
    if (cut === it.cutBy) return;
    if (it.cutBy) ph.tell(it, 'laser', { phase: 'clear', ball: it.cutBy, x: it.cutBy.x, y: it.cutBy.y });
    it.cutBy = cut;
    if (cut) ph.tell(it, 'laser', { phase: 'cut', ball: cut, x: cut.x, y: cut.y });
  },
  collide(ph, it, b) {
    for (const a of it.cfg.aims || []) {
      const sp = ph.round(b, a.x, a.y, a.r ?? 1.1, ph.mats.plastic);
      if (sp > 0) ph.impact(b, 'post', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: a.id });
    }
  },
  hum: (it) => (it.on ? (it.cutBy ? 0.3 : 0.12) : 0),
  score: { laser: (e) => (e.phase === 'hit' ? e.points ?? 1000 : e.phase === 'cut' ? e.def.points ?? 50 : 0) },
  sound: { laser: (e, play, pan) => { if (e.phase !== 'clear') play(e.phase === 'hit' ? 'laserHit' : 'laserCut', { pan: pan(e.x) }); } },
  voices: {
    laserCut: (a) => {
      a.tone({ type: 'sawtooth', f: 1900, f2: 420, dur: 0.14, gain: 0.14 });
      a.noise({ f: 5200, q: 3, dur: 0.06, gain: 0.3 });
    },
    laserHit: (a) => {
      for (let i = 0; i < 4; i++) a.tone({ f: a.chord(i + 1, 1), t: i * 0.035, dur: 0.5, gain: 0.09 });
    },
  },
};
