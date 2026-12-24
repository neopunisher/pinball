// Moving obstacle: something solid that travels to and fro, or swings like a pendulum, and gets in the way.
//   { id, path: [[x, y], ...], r: 1.6, secs: 6, points: 500 }                it goes along the path and back in `secs`
//   { id, x, y, len: 12, swingDeg: 40, atDeg: 270, r: 1.6, secs: 3, points: 500 }   it swings about x, y, a post on the playfield;
//     its arm is so high up that a ball rolls through under it. swingDeg: to either side of atDeg
//     kick: 0      above 0 it throws the ball off at that speed, like a bumper
//     on: true     with every new ball it is again as the table says
//     on a path only:
//     parts: [...] a figure instead of the striped post: pieces like those of a toy (render/parts/toys.js), standing on 0, 0
//     gait: 'walk' a figure waddles and looks where it goes; 'drift': it floats along, up and down, and looks at the player
//     slot: true   false: no slot in the wood. A magnet below it draws the figure along
// It is driven by a motor and does not yield to a hit, but it turns back when a ball gets caught between it and a wall.
// Off, it goes to where its path begins (a pendulum hangs at `atDeg`) and stands there: leave room for a ball beside it.
// Events: 'mover' { ball, speed }  a ball has hit it, or it a ball, at `speed` cm/s
import { samplePath } from '../path.js';
import { edge, least, points, rests, solid, stands, within } from './bowls.js';

export const TALL = 3.4; // cm: a ball higher up flies over it
export const POST = 0.45; // cm: radius of the post a pendulum hangs on
export const HUB = 4.4; // cm: and how high it stands
const START = 0.4; // s: the motor's run-up
const HIT = 20; // cm/s: a softer touch is not reported
const FAST = 150; // cm/s: no motor should swing it faster than this
const COIL = { e: 0.2, fade: 0, mu: 0.2 };
const TURN = 2 * Math.PI;

/** Where it is at `phase` (one turn = there and back), and how that changes with the phase. */
function place(it) {
  const c = it.cfg;
  if (it.path) {
    const p = it.path.at((it.path.length * (1 - Math.cos(it.phase))) / 2, it.spot);
    const k = (it.path.length * Math.sin(it.phase)) / 2;
    it.x = p.x;
    it.y = p.y;
    it.dx = p.tx * k;
    it.dy = p.ty * k;
    return;
  }
  it.angle = c.at + c.swing * Math.sin(it.phase);
  const cos = c.len * Math.cos(it.angle);
  const sin = c.len * Math.sin(it.angle);
  const k = c.swing * Math.cos(it.phase);
  it.x = c.x + cos;
  it.y = c.y + sin;
  it.dx = -sin * k;
  it.dy = cos * k;
}

const make = (c) => {
  const it = { path: c.path ? samplePath(c.path) : null, spot: {}, angle: 0, phase: 0, rate: 0, dir: 1, x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, last: null, power: 0 };
  return Object.assign(it, { secs: c.secs ?? (c.path ? 6 : 3) });
};

const post = (c) => solid([c.x, c.y], undefined, POST, c.id);
stands.push((L) => (L.movers || []).filter((d) => !d.path).map(post));

export default {
  list: 'movers',
  defaults: { len: 12, swing: (40 * Math.PI) / 180, at: -Math.PI / 2, r: 1.6, kick: 0, on: true, gait: 'walk', slot: true },
  types: { yes: 'on slot', text: 'gait', list: 'parts' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    const num = Number.isFinite;
    if (c.path == null ? !(num(c.x) && num(c.y)) : !points(c.path, 2)) return ['needs a path of at least 2 points, or x, y and len'];
    const it = { ...make(c), cfg: c };
    const err = within({ ...c, secs: it.secs, swingDeg: (c.swing * 360) / TURN }, { r: [0.5, 5], kick: [0, 500], secs: [0.1, 120], swingDeg: [0, 180], len: [0, 60] });
    if (!num(c.at)) err.push('atDeg must be a number');
    if (!['walk', 'drift'].includes(c.gait)) err.push('gait must be walk or drift');
    if (c.parts && !c.path) err.push('a figure goes along a path, it cannot hang from an arm');
    if (err.length) return err;
    const way = (c.path ? it.path.length / 2 : c.len * c.swing) * TURN;
    if (!(it.secs >= way / FAST)) err.push(`far too fast: it would reach ${(way / it.secs).toFixed(0)} cm/s, so secs at least ${least(way / FAST)}`);
    // what stands still beside a wall can hold a ball there
    place(it);
    const room = 2 * L.ballRadius + 0.1;
    const wall = rests(L, [solid([it.x, it.y], undefined, c.r)]);
    if (wall) err.push(`while it is off, a ball could come to rest between it and "${wall}": ${c.path ? 'begin its path' : 'let it hang'} ${least(room)} cm or more away from that`);
    const beside = !c.path && rests(L, [post(c)]);
    if (beside) err.push(`a ball could come to rest between its post and "${beside}": leave ${least(room)} cm or more there`);
    if (!c.path && c.len < c.r + POST + room - 0.001) err.push(`a ball would get caught between it and its post: len at least ${least(c.r + POST + room)}`);
    return err;
  },
  build(ph, it) {
    const m = { ...make(it.cfg), cfg: it.cfg };
    place(m);
    return m;
  },
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  step(ph, it, h) {
    const full = TURN / it.secs;
    let want = full * it.dir;
    if (!it.on) { // on to where it begins, slower and slower
      const turn = it.phase / TURN;
      const left = (it.dir > 0 ? Math.ceil(turn) - turn : turn - Math.floor(turn)) * TURN;
      want *= Math.min(1, left / 0.4);
      if (left < 0.005) { it.phase = Math.round(turn) * TURN; want = it.rate = 0; }
    }
    const most = (full / START) * h;
    it.rate += Math.max(-most, Math.min(most, want - it.rate));
    it.phase += it.rate * h;
    place(it);
    it.vx = it.dx * it.rate;
    it.vy = it.dy * it.rate;
  },
  collide(ph, it, b) {
    const c = it.cfg;
    if (!it.path && b.z - b.r < HUB) {
      const sp = ph.round(b, c.x, c.y, POST, ph.mats.metal);
      if (sp > 0) ph.impact(b, 'post', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    }
    if (b.z - b.r > TALL || b.z < -b.r) return; // too high, or deep in a bowl that it passes over
    const dx = b.x - it.x;
    const dy = b.y - it.y;
    const far = c.r + (b.z < 0 ? Math.sqrt(b.r * b.r - b.z * b.z) : b.r);
    const d2 = dx * dx + dy * dy;
    if (d2 >= far * far) return;
    const d = Math.sqrt(d2) || 1e-6;
    if (b.z > TALL) { // it comes down on top of it, and rolls off
      edge(ph, it, b, -dx / d, -dy / d, Math.max(0, d - c.r), TALL, ph.mats.plastic);
      return;
    }
    // Deeper into the ball than their speeds explain: something behind the ball pushes back. Turn round
    const closing = ((it.vx - b.vx) * dx + (it.vy - b.vy) * dy) / d;
    if ((it.dx * dx + it.dy * dy) * it.dir > 0 && far - d > 0.02 + 1.5 * Math.max(0, closing) * ph.h) {
      it.dir = -it.dir;
      it.rate = it.vx = it.vy = 0;
    }
    const sp = ph.round(b, it.x, it.y, far - b.r, c.kick > 0 ? COIL : ph.mats.rubber, it.vx, it.vy);
    if (sp <= 0) return;
    const fresh = it.cool <= 0 || it.last !== b;
    if (c.kick > 0 && fresh) ph.kick(b, c.kick);
    if (sp > HIT && fresh) {
      it.cool = 0.15;
      it.last = b;
      it.hitT = ph.time;
      it.power = Math.min(1, sp / 250);
      ph.tell(it, 'mover', { ball: b, speed: sp, x: it.x, y: it.y });
    } else if (sp <= HIT) return;
    ph.impact(b, 'post', 'rubber', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  score: { mover: (e) => ({ points: e.def.points ?? 500, bonus: 20 }) },
  hum: (it) => (0.16 * Math.abs(it.rate) * it.secs) / TURN,
  sound: { mover: (e, play, pan) => play(e.def.kick > 0 ? 'moverKick' : 'mover', { speed: e.speed, pan: pan(e.x) }) },
  voices: {
    // a hollow plastic post on a loose carriage
    mover: (a, p) => {
      const k = Math.min(1, 0.45 + (p.speed ?? 100) / 400);
      a.tone({ type: 'triangle', f: 370, f2: 190, dur: 0.11, gain: 0.3 * k, body: 0.6 });
      a.noise({ f: 900, q: 1.2, dur: 0.03, gain: 0.2 * k, body: 0.4 });
      a.ring({ f: 1250, gain: 0.03 * k, dur: 0.14, t: 0.02 });
    },
    // the same post, but a coil in it snaps its steel ring outwards, and the ring sings
    moverKick: (a) => {
      a.coil({ gain: 0.42, f: 105, clack: 1300 });
      a.tone({ type: 'triangle', f: 370, f2: 190, dur: 0.11, gain: 0.2, body: 0.6 });
      a.ring({ f: 1250, gain: 0.09, dur: 0.35, t: 0.012 });
    },
  },
};
