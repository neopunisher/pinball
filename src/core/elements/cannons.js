// Cannon: catches the ball in its breech and swings from side to side. LAUNCH fires it (or it goes off by itself).
//   { id, x, y, r: 2.4, fromDeg: 55, toDeg: 125, secs: 2.4, speed: 430, wait: 7, on: true, points: 1000 }
//     x, y: its breech, where the ball comes to lie: the cannon turns about this point, and rests half way in its swing
//     r: half the width of the way in between the cheeks of the carriage, 1.6 to 6. That is behind it: a cannon that points
//        up the table is loaded from below. (The barrel is open too: a ball that drops into the muzzle rolls to the breech.)
//     fromDeg, toDeg: how far it swings (90 = up the table). Keep a circle clear for it: 6.6 cm in front of the breech,
//        and 4.1 behind it (with r: 2.4). secs: there and back, 0.5 or more. wait: seconds before it fires alone
//     on: off, it is an empty barrel that a ball rolls through; a ball in the breech is fired at once
// Events: 'cannon' { phase: 'load' | 'fire', ball, angle }      angle in radians
import { between, nook, over, roof } from './kickbacks.js';

export const GUN = { tail: 2.8, throat: 0.3, muzzle: 6.3, bore: 1.45, wall: 0.3, tall: 3.3, cheek: 2.3 }; // cm: along the barrel from the breech, half its width inside, half as thick as its walls, how high it and its carriage are
const OUT = GUN.bore + 2 * GUN.wall; // half as wide as the barrel is outside
const CATCH = 0.9; // cm: this close to the breech the ball is caught

const C = { x: 0, y: 0, d: 0 };
/**
 * The point nearest to the ball on the middle line of a wall, seen from the breech, and how far it is. side: -1 or 1.
 * k: 0 = the cheek of the carriage, from the way in to the throat, 1 = the wall of the barrel, from there to the muzzle.
 */
function nearest(it, b, side, k) {
  const c = Math.cos(it.a);
  const s = Math.sin(it.a);
  const dx = b.x - it.def.x;
  const dy = b.y - it.def.y;
  const bore = side * (GUN.bore + GUN.wall);
  const u0 = k ? GUN.throat : -GUN.tail;
  const v0 = k ? bore : side * (it.cfg.r + GUN.wall);
  const du = (k ? GUN.muzzle : GUN.throat) - u0;
  const dv = bore - v0;
  const f = Math.max(0, Math.min(1, ((dx * c + dy * s - u0) * du + (dy * c - dx * s - v0) * dv) / (du * du + dv * dv)));
  const u = u0 + du * f;
  const v = v0 + dv * f;
  C.x = c * u - s * v;
  C.y = s * u + c * v;
  C.d = Math.hypot(dx - C.x, dy - C.y);
}
/** How far the ball is from the middle of the barrel's round top, which falls off to all four sides: C.d. The way to the nearest edge: C.x, C.y. */
function onTop(it, b) {
  const c = Math.cos(it.a);
  const s = Math.sin(it.a);
  const u = (b.x - it.def.x) * c + (b.y - it.def.y) * s;
  const v = (b.y - it.def.y) * c - (b.x - it.def.x) * s;
  const front = u - (GUN.muzzle + GUN.wall - OUT);
  const back = GUN.throat + OUT - u;
  C.d = Math.max(Math.abs(v), front, back);
  const way = C.d === front ? 1 : C.d === back ? -1 : 0;
  C.x = way ? way * c : -s * v;
  C.y = way ? way * s : c * v;
}

function fire(ph, it) {
  const b = it.held;
  const v = ph.coil(it.cfg.speed);
  ph.letGo(b, Math.cos(it.a) * v, Math.sin(it.a) * v);
  it.cool = 0.15; // until it is out of the barrel
  it.fireT = ph.time; // recoil and flash (renderer)
  it.rate = 0;
  ph.tell(it, 'cannon', { phase: 'fire', ball: b, angle: it.a });
}

export default {
  list: 'cannons',
  defaults: { r: 2.4, from: (55 * Math.PI) / 180, to: (125 * Math.PI) / 180, secs: 2.4, speed: 430, wait: 7, on: true, points: 1000 },
  check(d, L) {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) return ['needs x and y'];
    const { r, from, to, secs, speed, wait } = { ...this.defaults, ...d };
    const err = [];
    if (!(r >= 1.6 && r <= 6)) err.push('r must be between 1.6 and 6');
    if (!(secs >= 0.5)) err.push('secs must be 0.5 or more');
    if (!(speed > 0)) err.push('speed must be more than 0');
    if (!(wait >= 0)) err.push('wait must be 0 or more');
    // its walls must not lie level while it rests, nor the nook where the wide carriage meets the barrel
    const steep = Math.max(20, (Math.atan((r - GUN.bore) / (GUN.tail + GUN.throat)) * 180) / Math.PI + 4);
    if (Math.abs(Math.sin((from + to) / 2)) < Math.sin((steep * Math.PI) / 180)) err.push(`half way between fromDeg and toDeg it lies too level, and a ball comes to rest on it: point it ${steep.toFixed(0)} degrees or more up or down the table`);
    const at = (a) => (u, v) => [d.x + Math.cos(a) * u - Math.sin(a) * v, d.y + Math.sin(a) * u + Math.cos(a) * v];
    for (let i = 0; i <= 24; i++) {
      const spot = at(from + ((to - from) * i) / 24);
      const w = [[GUN.muzzle + GUN.wall, OUT], [GUN.muzzle + GUN.wall, -OUT], [-GUN.tail, r + 2 * GUN.wall], [-GUN.tail, -r - 2 * GUN.wall]].map(([u, v]) => between(L, [d.x, d.y], spot(u, v))).find(Boolean);
      if (w) { err.push(`it would swing into wall "${w.id}": give it ${(GUN.muzzle + GUN.wall).toFixed(1)} cm of room in front and ${Math.hypot(GUN.tail, r + 2 * GUN.wall).toFixed(1)} behind`); break; }
    }
    const rest = at((from + to) / 2);
    const walls = [-1, 1].map((k) => [[-GUN.tail, k * (r + GUN.wall)], [GUN.throat, k * (GUN.bore + GUN.wall)], [GUN.muzzle, k * (GUN.bore + GUN.wall)]].map(([u, v]) => [...rest(u, v), GUN.wall]));
    const [cos, sin] = [Math.cos((from + to) / 2), Math.sin((from + to) / 2)];
    const trap = nook(L, walls, (x, y) => Math.abs((y - d.y) * cos - (x - d.x) * sin) < GUN.bore); // in line with the barrel it rolls in
    if (trap) err.push(trap);
    return err;
  },
  build(ph, it) {
    const { from, to, r } = it.cfg;
    return {
      reach: Math.max(Math.hypot(GUN.muzzle, GUN.bore + GUN.wall), Math.hypot(GUN.tail, r + GUN.wall)) + GUN.wall, // from the breech to its farthest corner
      mid: (from + to) / 2,
      amp: (to - from) / 2,
      a: (from + to) / 2, // where it points, and how fast it turns
      w: 0,
      phi: 0, // the crank that swings it: 0 = at rest in the middle, a whole turn = there and back
      dir: 1,
      rate: 0, // the motor's speed, 0..1
      s: 0, // where the ball is, along the barrel and across, until it has come to the breech
      t: 0,
      still: null, // a ball that lies still in the barrel, and for how long
      lies: 0,
    };
  },
  step(ph, it, h) {
    it.lies = it.still?.alive ? it.lies + h : 0;
    it.still = null; // sense() finds it again
    const run = it.held || (it.phi && ph.time > (it.fireT ?? 0) + 0.35) ? 1 : 0;
    it.rate += Math.max(-4 * h, Math.min(4 * h, run - it.rate));
    const was = it.phi;
    it.phi += (it.dir * it.rate * 2 * Math.PI * h) / it.cfg.secs;
    if (!it.held && was && Math.floor(was / Math.PI) !== Math.floor(it.phi / Math.PI)) {
      it.phi = it.rate = 0; // empty, and back in the middle: the motor stops
      it.dir = 1;
    }
    const a = it.mid + it.amp * Math.sin(it.phi);
    it.w = (a - it.a) / h;
    it.a = a;
  },
  ground(ph, it, b, g) {
    if (b.z - b.r < 0.5) return;
    onTop(it, b);
    if (C.d < OUT + b.r) roof(b, g, GUN.tall, C.d, C.x, C.y);
    for (let side = -1; side <= 1; side += 2) {
      nearest(it, b, side, 0);
      if (C.d < GUN.wall + b.r) roof(b, g, GUN.cheek, C.d, b.x - it.def.x - C.x, b.y - it.def.y - C.y);
    }
  },
  collide(ph, it, b) {
    const { x, y } = it.def;
    const far = it.reach + b.r;
    if ((b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > far * far) return;
    onTop(it, b);
    const up = over(b, GUN.tall, C.d);
    const back = it.pushed === b && it.pushT === ph.time;
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 2; k++) {
        if (k && up) continue;
        nearest(it, b, side, k);
        const deep = b.r + GUN.wall - C.d;
        if (deep <= 0 || (!k && over(b, GUN.cheek, C.d))) continue;
        if (back && deep > 0.02 && it.w * (C.x * (b.y - y) - C.y * (b.x - x)) > 0) {
          // it was pushed clear a moment ago and is back, up against something: the cannon turns round
          it.phi -= (it.dir * it.rate * 2 * Math.PI * ph.h) / it.cfg.secs;
          it.dir = -it.dir;
          it.rate = it.w = 0;
        }
        it.pushed = b;
        it.pushT = ph.time;
        const mat = k ? 'metal' : 'wood';
        const sp = ph.round(b, x + C.x, y + C.y, GUN.wall, ph.mats[mat], -it.w * C.y, it.w * C.x);
        if (sp > 0) ph.impact(b, 'wall', mat, sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
      }
    }
  },
  sense(ph, it, b) {
    const dx = b.x - it.def.x;
    const dy = b.y - it.def.y;
    if (it.held || it.cool > 0 || dx * dx + dy * dy > GUN.muzzle * GUN.muzzle || b.z - b.r > 0.6) return false;
    const s = dx * Math.cos(it.a) + dy * Math.sin(it.a);
    const t = dy * Math.cos(it.a) - dx * Math.sin(it.a);
    if (Math.abs(t) > 0.5 || s < -CATCH) return false;
    if (b.vx * b.vx + b.vy * b.vy < 9) it.still = b;
    if (!(it.on && s < CATCH) && it.lies < 0.5) return false;
    const { x, y } = b;
    ph.grab(it, b, x, y);
    it.s = s;
    it.t = t;
    ph.tell(it, 'cannon', { phase: 'load', ball: b, angle: it.a });
    return true;
  },
  held(ph, it, b, h) {
    const d = Math.hypot(it.s, it.t);
    const k = d > 0.01 ? 1 - (Math.min(60, d / 0.03) * h) / d : 0;
    it.s *= k;
    it.t *= k;
    b.x = it.def.x + Math.cos(it.a) * it.s - Math.sin(it.a) * it.t;
    b.y = it.def.y + Math.sin(it.a) * it.s + Math.cos(it.a) * it.t;
    b.z = b.r; // it may be on its way to another size
    if (!it.on || it.timer - it.extra > it.cfg.wait) fire(ph, it);
  },
  action(ph, it, pressed) {
    if (pressed && it.held && it.timer > 0.25) fire(ph, it);
  },
  hum: (it) => 0.35 * it.rate, // the motor that swings it
  score: { cannon: (e) => (e.phase === 'load' ? { points: e.item.cfg.points, say: 'LAUNCH TO FIRE' } : 0) },
  sound: { cannon: (e, play, pan) => play(e.phase === 'load' ? 'cannonLoad' : 'cannonFire', { pan: pan(e.x) }) },
  voices: {
    // the ball runs into the hollow iron, and a pawl drops in behind it
    cannonLoad: (a) => {
      a.tone({ f: 205, f2: 188, dur: 0.32, gain: 0.3, body: 0.6 });
      a.ring({ f: 540, gain: 0.12, dur: 0.38, ratios: [1, 1.52, 2.24, 3.1] });
      a.noise({ dur: 0.03, gain: 0.3, f: 1100, q: 1.4 });
      for (const t of [0.13, 0.17]) a.noise({ dur: 0.012, gain: 0.25, f: 2600, q: 5, t });
    },
    // a boom from the bottom of the cabinet: the crack of the coil, the blast, and the rumble that follows it
    cannonFire: (a) => {
      a.coil({ gain: 0.3, f: 90, dur: 0.12, clack: 1200, buzz: 0 });
      a.tone({ f: 92, f2: 34, dur: 0.5, gain: 0.26, body: 0.5 });
      a.tone({ type: 'triangle', f: 330, f2: 90, dur: 0.3, gain: 0.45, body: 0.7 });
      a.noise({ dur: 0.3, gain: 0.6, type: 'lowpass', f: 3000, f2: 400, q: 0.7, body: 0.4 });
      a.noise({ dur: 0.1, gain: 0.6, f: 1300, q: 0.7, body: 0.4 });
      a.noise({ dur: 0.9, gain: 0.35, type: 'lowpass', f: 900, f2: 200, a: 0.05, t: 0.06, body: 0.6 });
    },
  },
};
