// Mill: a paddle wheel on a pin, standing in the ball's way. The ball turns it and it turns the ball: a hard hit at the end of
// a blade leaves it whirring for seconds, a slow ball is handed on from blade to blade, and one that runs into a mill that
// turns is thrown off by it.
//   { id, x, y, blades: 4, len: 3.6, inertia: 14, drag: 0.55, motor: 0, on: true, points: 50 }
//     x, y: its pin. blades: 3 to 6. len: from the pin to the end of a blade, 2.6 to 5.5
//     inertia: how heavy it is, in ball masses x cm²: 6 a light toy that flies round, 14 as usual, 40 a mill wheel that throws the ball about
//     drag: how soon it runs down, 1/s. motor: rad/s it turns by itself (anticlockwise, below 0 clockwise), -12 to 12
//     points: for a quarter turn. While the motor turns it, only what a ball adds counts
// ph.setPart(id, true, { motor: 4 }) sets the motor, { turn: -1 } the other way round. Off, the motor stops, it swings loosely and counts nothing.
// Leave 3.4 cm between the ends of its blades and whatever stands there, or two balls could jam it.
// Events: 'mill' { turns: quarter turns since the last one, speed: rad/s }       'mill:hit' { ball, speed }  a ball has struck it, 100 points
import { least, solid, stands, within } from './bowls.js';
import { unbalance } from './captives.js';

export const TALL = 2.5; // cm: the top of the blades
export const THICK = 0.24; // half as thick as this
export const HUB = 0.62;
const FASTEST = 42; // rad/s
const PULL = 30; // rad/s²: how strong the motor is
const ROOM = 0.7; // cm more than a ball at the ends of the blades
const HIT = 100; // points for striking it
const TELL = 0.07; // s: quarter turns nearer together than that are told as one

// ---- also used by the other parts that take up room --------------------------
/** All that stands on a table around `me`: as solids, see bowls.js. */
export function neighbours(L, me) {
  const line = (id, a, b, thick = 0) => solid(a, b, thick, id);
  const dot = (list, r) => (L[list] || []).filter((p) => p !== me && (p.r ?? r)).map((p) => solid([p.x, p.y], undefined, p.r ?? r, p.id));
  return [
    ...L.walls.flatMap((w) => w.pts.slice(1).map((p, i) => line(w.id, w.pts[i], p))),
    ...L.slings.flatMap(({ id, tri: [a, b, c] }) => [line(id, a, b), line(id, b, c), line(id, c, a)]),
    ...[...L.standups, ...L.drops].map((t) => line(t.id, t.a, t.b)),
    ...L.gates.map((g) => line(g.id, [g.hx, g.hy], [g.hx + g.len * Math.cos(g.a0), g.hy + g.len * Math.sin(g.a0)], 0.3)),
    ...L.flippers.flatMap((f) => [f.rest, (f.rest + f.up) / 2, f.up].map((a) => line(f.id, [f.x, f.y], [f.x + f.len * Math.cos(a), f.y + f.len * Math.sin(a)], 1))),
    ...dot('posts'), ...dot('bumpers', 2), ...dot('toys'), ...dot('kickers', 2), ...dot('holes', 2),
    ...stands.flatMap((of) => of(L)),
  ].filter((s) => s.id !== me.id);
}
/** How far the point is from a solid. */
export function away({ ax, ay, bx, by, thick }, x, y) {
  const [lx, ly] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((x - ax) * lx + (y - ay) * ly) / (lx * lx + ly * ly || 1)));
  return Math.hypot(x - ax - k * lx, y - ay - k * ly) - thick;
}
/** How much of the ball is left at the height where something ends: one that is higher up touches it later. */
export const reach = (b, top) => (b.z <= top ? b.r : b.z >= top + b.r ? 0 : Math.sqrt(b.r * b.r - ((b.z - top) * (b.z - top))));
/** Is the point on the table? */
export function onTable(L, x, y, room = 0) {
  const R = L.width / 2;
  return x >= room && x <= L.width - room && y >= room && (y <= L.length - R || Math.hypot(x - R, y - L.length + R) <= R - room);
}

const USUAL = { blades: 4, len: 3.6, inertia: 14, drag: 0.55, motor: 0, points: 50 };
stands.push((L) => (L.mills || []).map((d) => solid([d.x, d.y], undefined, d.len ?? USUAL.len, d.id)));

export default {
  list: 'mills',
  defaults: USUAL,
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y'];
    const err = within(c, { blades: [3, 6], len: [2.6, 5.5], inertia: [3, 200], drag: [0.05, 10], motor: [-12, 12] });
    if (!Number.isInteger(c.blades)) err.push('blades must be a whole number');
    if (err.length) return err;
    const room = c.len + 2 * L.ballRadius + ROOM;
    if (!onTable(L, c.x, c.y, c.len)) return ['it reaches off the table'];
    const near = neighbours(L, d).find((s) => away(s, c.x, c.y) < room - 0.001);
    return near ? [`a ball could be jammed between its blades and "${near.id}": put its pin ${least(room)} cm or more away from that`] : [];
  },
  build: (ph, it) => ({ a: Math.PI / 2, w: 0, motor: it.cfg.motor, turned: 0, toldT: -9, touchT: -9, hitK: 0, step: (2 * Math.PI) / it.cfg.blades }),
  step(ph, it, h) {
    const goal = it.on ? it.motor : 0;
    // what is faster than the motor runs down to it: the motor does not brake
    if (goal && it.w * Math.sign(goal) < Math.abs(goal)) it.w += Math.sign(goal) * Math.min(PULL * h, Math.abs(goal - it.w));
    else it.w -= it.w * it.cfg.drag * h;
    if (Math.abs(it.w) < 0.04) it.w = ph.time - it.touchT < 0.01 ? it.w + (ph.rand() - 0.5) * 0.1 : 0; // no two balls hang in balance on it for long
    it.a += it.w * h;
    if (!it.on) return;
    it.turned += Math.max(0, Math.abs(it.w) - 1.15 * Math.abs(goal)) * h;
    const n = Math.floor(it.turned / (Math.PI / 2));
    if (!n || ph.time - it.toldT < TELL) return;
    it.turned -= (n * Math.PI) / 2;
    it.toldT = ph.time;
    ph.tell(it, 'mill', { turns: n, speed: Math.abs(it.w) });
  },
  collide(ph, it, b) {
    const { x, y } = it.def;
    const { len, blades, inertia } = it.cfg;
    const dx = b.x - x;
    const dy = b.y - y;
    const rb = reach(b, TALL);
    if (!rb || b.z < 0 || dx * dx + dy * dy >= (len + rb) * (len + rb)) return;
    let sp = ph.round(b, x, y, HUB, ph.mats.metal, 0, 0, 1, rb);
    if (sp >= 0) unbalance(ph, b);
    for (let i = 0; i < blades; i++) {
      const ex = Math.cos(it.a + i * it.step);
      const ey = Math.sin(it.a + i * it.step);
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
      const { vx, vy } = b;
      const hit = ph.round(b, x + t * ex, y + t * ey, THICK, ph.mats.plastic, -it.w * qy, it.w * qx, 1 / (1 + (b.m * lever * lever) / inertia), rb);
      it.touchT = ph.time;
      if (hit < 0) continue;
      // what the ball has gained the wheel has lost, friction and all
      it.w = Math.max(-FASTEST, Math.min(FASTEST, it.w - (b.m * (qx * (b.vy - vy) - qy * (b.vx - vx))) / inertia));
      sp = Math.max(sp, hit);
    }
    if (sp < 25 || it.cool > 0) return;
    it.cool = 0.1;
    it.hitT = ph.time;
    it.hitK = Math.min(1, sp / 300);
    ph.impact(b, 'post', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (it.on) ph.tell(it, 'mill:hit', { ball: b, speed: sp });
  },
  set(ph, it, on, { motor, turn } = {}) {
    it.on = !!on;
    if (Number.isFinite(motor)) it.motor = Math.max(-12, Math.min(12, motor));
    if (turn) it.motor = Math.abs(it.motor) * Math.sign(turn);
  },
  score: { mill: (e) => e.turns * (e.def.points ?? USUAL.points), 'mill:hit': () => HIT },
  hum: (it) => (it.on && it.motor ? 0.03 * Math.abs(it.w) : 0),
  sound: { mill: (e, play, pan) => play('mill', { speed: e.speed, pan: pan(e.x) }) },
  voices: {
    // a wooden pawl falls into the next notch: slowly a knock, fast a light whirr
    mill: (a, p) => {
      const k = Math.min(1, (p.speed ?? 6) / 30);
      a.tone({ type: 'triangle', f: 520 + 380 * k, f2: 300 + 260 * k, dur: 0.045 - 0.02 * k, gain: 0.4 - 0.22 * k, body: 0.6 });
      a.noise({ f: 1500 + 1300 * k, q: 4, dur: 0.018, gain: 0.6 - 0.32 * k });
    },
  },
};
