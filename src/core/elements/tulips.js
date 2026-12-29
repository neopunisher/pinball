// Tulip: a cup in the playfield with two petals on hinges. Closed they stand upright and leave only a narrow mouth: a well
// aimed ball, or a lucky one. That pays, and pops them open. Open they are two slopes that lead every ball around into the
// cup, which pays more, and closes them again.
//   { id, x, y, angleDeg: 90, len: 4.6, openDeg: 52, stays: 1, sec: 0, opens: ['other tulip'], eject: { angleDeg: 270, speed: 110 },
//     hold: 0.7, points: 1000, openPoints: 3000, text: 'LUCKY', color: '#e8345a' }
//     angleDeg: where its mouth looks, 70 to 110 (90 = straight up the table)
//     len, openDeg: of the petals. Closed the mouth is 3.6 cm wide, open 11.4 with these
//     stays: how many balls it takes before it closes. sec: it also closes after so many seconds (0 = it does not)
//     opens: other tulips or trapdoors that a ball in this one opens as well
//     eject: the little shield below the cup swings up like a visor and the ball goes out under it, at most 30 degrees to either side.
//     to: 'ramp id' sends it into a tunnel that begins under the cup instead
//     text: on the shield, else the machine's emblem. color: of the petals
// The rules open and close it like any part: { "part": "lucky", "on": true }. Petals give way: a ball between one of them and
// something else stops it. Leave 2.9 cm around the tips.
// Events: 'tulip' { ball, open: was it open }     'tulip:open'     'tulip:close'     'eject' { ball }
import { CUP, LIFT, edge, gapTo, inBowl, inPlace, rests, solid, stands, within } from './bowls.js';
import { located } from './shared.js';

export const HINGE = 2.2; // cm: the hinges are this far to either side of the cup
export const PETAL = { base: 0.48, tip: 0.36, high: 2.6 }; // half their thickness, and their height
export const SHIELD = 0.3; // half the thickness of the wall around the back of the cup
export const HOLE = 1.75;
const INERTIA = 7; // of a petal about its hinge, in balls × cm²
const PULL = 480; // rad/s²: the spring that opens and closes it
const FAST = 15; // rad/s
const GIVE = 0.7; // where a ball and a petal overlap, the petal takes this share of the way
const ENAMEL = { e: 0.45, fade: 0.3, mu: 0.14 };
const SOFT = { e: 0.25, fade: 0.3, mu: 0.2 }; // the back of the cup is lined
const USUAL = { angle: Math.PI / 2, len: 4.6, open: (52 * Math.PI) / 180, stays: 1, sec: 0, hold: 0.7 };
const EJECT = { angle: -Math.PI / 2, speed: 110 };

/** Hinge and tip of petal k (1: right, -1: left) when it is `a` open. */
function petal(c, k, a) {
  const [ex, ey] = [Math.cos(c.angle), Math.sin(c.angle)];
  const x = c.x + k * HINGE * ey;
  const y = c.y - k * HINGE * ex;
  const [s, o] = [Math.cos(a), k * Math.sin(a)];
  return [[x, y], [x + c.len * (ex * s + ey * o), y + c.len * (ey * s - ex * o)]];
}
/** What stands there: the petals `a` open, and the wall behind the cup. */
const body = (c, a) => {
  const back = Array.from({ length: 7 }, (_, i) => { const t = c.angle + Math.PI / 2 + (i * Math.PI) / 6; return [c.x + HINGE * Math.cos(t), c.y + HINGE * Math.sin(t)]; });
  return [...[1, -1].map((k) => solid(...petal(c, k, a), PETAL.tip, c.id)), ...back.slice(1).map((p, i) => solid(back[i], p, SHIELD, c.id))];
};
stands.push((L) => (L.tulips || []).flatMap((d) => body({ ...USUAL, ...d }, 0)));
const turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

export default {
  list: 'tulips',
  defaults: { ...USUAL, on: false },
  types: { list: 'opens', text: 'text' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (!located(c)) return ['needs x and y'];
    const deg = (a) => (a * 180) / Math.PI;
    const { angle, speed } = { ...EJECT, ...c.eject };
    const err = within({ ...c, angleDeg: deg(c.angle), openDeg: deg(c.open), 'eject.speed': speed }, { angleDeg: [69.99, 110.01], openDeg: [35, 60], len: [3.6, 6], stays: [1, 99], sec: [0, 120], hold: [0, 10], 'eject.speed': [50, 300] });
    if (!c.to && turn(angle - c.angle - Math.PI) > 0.53) err.push('eject: the ball leaves through the shield below the cup, so its angleDeg must be within 30 degrees of straight away from the mouth (270 for a mouth that looks to 90)');
    for (const id of c.opens || []) if (![...(L.tulips || []), ...(L.trapdoors || [])].some((o) => o.id === id)) err.push(`opens unknown part "${id}"`);
    const from = c.to && L.ramps.find((w) => w.id === c.to)?.path?.[0];
    if (c.to && !from) err.push(`leads to unknown ramp "${c.to}"`);
    if (from && Math.hypot(from[0] - c.x, from[1] - c.y) > 1.5) err.push(`"${c.to}" must begin under it`);
    if (err.length) return err;
    // nothing may stand where a petal swings or so near to it that a ball would be caught between them
    const spots = [1, -1].flatMap((k) => [0, 0.34, 0.67, 1].flatMap((o) => { const [a, b] = petal(c, k, o * c.open); return [0, 0.25, 0.5, 0.75, 1].map((t) => [{ x: a[0] + t * (b[0] - a[0]), y: a[1] + t * (b[1] - a[1]) }, t]); }));
    const by = inPlace(L, (s) => gapTo(s, c) < HINGE + SHIELD + 0.1 || spots.some(([p, t]) => gapTo(s, p) < PETAL.tip + (t > 0.3 ? 2.85 : 0.2)), c.id);
    if (by) return [`"${by.id}" is too near: leave 2.9 cm around the open petals, which reach ${(HINGE + c.len * Math.sin(c.open)).toFixed(1)} cm to either side and ${c.len.toFixed(1)} cm up`];
    err.push(...inBowl(L, body(c, c.open)));
    const wall = [0, c.open].map((a) => rests(L, body(c, a))).find(Boolean);
    if (wall) err.push(`a ball would lie between it and "${wall}": move it 1 cm away from there, or right up to it`);
    return err;
  },
  build: (ph, { cfg: c, on }) => ({
    petals: [1, -1].map((k) => ({ k, a: on ? c.open : 0, w: 0, hitT: -9 })), // a: how far it is open, w: how fast it moves
    left: c.stays, openT: ph.time, inT: -9, fireT: -9, out: null,
  }),
  cut: ({ cfg: c }) => ({ x: c.x, y: c.y, r: HOLE }),
  set(ph, it, on) {
    if (!!on) { it.left = it.cfg.stays; it.openT = ph.time; }
    if (!!on === it.on) return;
    it.on = !!on;
    ph.tell(it, on ? 'tulip:open' : 'tulip:close');
  },
  step(ph, it, h) {
    const { open, sec } = it.cfg;
    if (it.on && sec && ph.time - it.openT > sec) this.set(ph, it, false);
    for (const p of it.petals) {
      const goal = it.on ? open : 0;
      if (p.a === goal && !p.w) continue;
      const way = it.on ? 1 : -1;
      p.w = way > 0 ? Math.min(FAST, p.w + PULL * h) : Math.max(-FAST, p.w - PULL * h);
      p.a += p.w * h;
      const stop = p.a >= open ? open : p.a <= 0 ? 0 : null;
      if (stop === null) continue;
      p.a = stop;
      p.w = Math.abs(p.w) > 1.6 ? -0.32 * p.w : 0; // it springs back a little
    }
  },
  ground(ph, it, b, g) {
    const { x, y } = it.def;
    if (it.out !== b && Math.hypot(b.x - x, b.y - y) < HOLE) g.z = it.cfg.to ? -9 : -CUP;
  },
  collide(ph, it, b) {
    const c = it.cfg;
    const { high } = PETAL;
    if (b.z - b.r > high) return;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q = Math.hypot(dx, dy) || 1e-6;
    if (q > HINGE + c.len + b.r + 1) return;
    const r = b.z > high ? Math.sqrt(Math.max(0, b.r * b.r - ((b.z - high) * (b.z - high)))) : b.r;
    const [ex, ey] = [Math.cos(c.angle), Math.sin(c.angle)];
    if (b.z < b.r && q < HOLE) edge(ph, it, b, dx / q, dy / q, HOLE - q, 0);
    if (dx * ex + dy * ey < 0 && it.out !== b) { // the wall around the back
      const deep = r + SHIELD - Math.abs(q - HINGE);
      const side = q < HINGE ? -1 : 1;
      if (deep > 0) {
        b.x += (side * deep * dx) / q;
        b.y += (side * deep * dy) / q;
        const sp = ph.contact(b, (side * dx) / q, (side * dy) / q, 0, 0, side < 0 ? SOFT : ENAMEL);
        if (sp > 0) { ph.impact(b, 'wall', 'metal', sp, b.x, b.y, { id: it.def.id }); it.hitT = ph.time; }
      }
    }
    for (const p of it.petals) {
      const [a, z] = petal(c, p.k, p.a);
      const [lx, ly] = [(z[0] - a[0]) / c.len, (z[1] - a[1]) / c.len];
      const t = Math.max(0, Math.min(c.len, (b.x - a[0]) * lx + (b.y - a[1]) * ly));
      const [px, py] = [b.x - a[0] - t * lx, b.y - a[1] - t * ly];
      const thick = PETAL.base + ((PETAL.tip - PETAL.base) * t) / c.len;
      const dist = Math.hypot(px, py) || 1e-6;
      const deep = r + thick - dist;
      if (deep <= 0) continue;
      const [nx, ny] = [px / dist, py / dist];
      // which way a petal moves as it opens, and whether the ball pushes it off its stop
      const [tx, ty] = [p.k * ly, -p.k * lx];
      const push = -(nx * tx + ny * ty);
      const arm = t + 0.4;
      const free = push > 0.05 ? p.a < c.open : push < -0.05 ? p.a > 0 : false;
      let rest = deep;
      if (free) {
        const was = p.a;
        p.a = Math.max(0, Math.min(c.open, p.a + (GIVE * deep * Math.sign(push)) / arm));
        rest -= Math.min(deep, Math.abs(p.a - was) * arm * Math.abs(push));
      }
      b.x += nx * rest;
      b.y += ny * rest;
      const give = free ? 1 / (1 + (arm * arm * push * push * b.m) / INERTIA) : 1;
      const sp = ph.contact(b, nx, ny, p.w * arm * tx, p.w * arm * ty, ENAMEL, give);
      if (sp <= 0) continue;
      if (free) p.w += (b.jn * push * arm * b.m) / INERTIA;
      if (sp > 25) p.hitT = ph.time;
      ph.impact(b, 'wall', 'plastic', sp, b.x - nx * r, b.y - ny * r, { id: it.def.id });
    }
  },
  sense(ph, it, b) {
    const c = it.cfg;
    const q = Math.hypot(b.x - c.x, b.y - c.y);
    let again = false;
    if (it.out === b) {
      if (q > HINGE + SHIELD + b.r) it.out = null;
      else if (q < 1.2 && ph.time - it.fireT > 0.4) again = true; // something kept it in: once more, but it is no new ball
      return again ? this.take(ph, it, b) : false;
    }
    if (it.held || q > HOLE || b.z > b.r - 0.45) return false;
    const { on: open } = it;
    this.take(ph, it, b);
    it.inT = ph.time;
    ph.tell(it, 'tulip', { ball: b, open });
    if (!open) this.set(ph, it, true);
    else if (--it.left <= 0) this.set(ph, it, false);
    for (const id of c.opens || []) ph.setPart(id, true);
    return true;
  },
  take(ph, it, b) {
    const { z, vz } = b;
    ph.grab(it, b, b.x, b.y);
    Object.assign(b, { z, vz });
    return true;
  },
  held(ph, it, b, h) {
    const c = it.cfg;
    const t = it.timer - it.extra;
    b.x += (c.x - b.x) * 12 * h;
    b.y += (c.y - b.y) * 12 * h;
    b.vz -= Math.abs(ph.down) * h;
    b.z = Math.max(b.z + b.vz * h, b.r - (c.to ? 5 : CUP));
    if (c.to) {
      if (t < 0.25) return;
      const rd = ph.rides.find((r) => r.def.id === c.to);
      ph.letGo(b);
      ph.enterRide(b, rd, 0, rd.def.speed || 80);
      return;
    }
    if (t < c.hold) return;
    b.vz = 0;
    b.z = b.r - CUP * Math.max(0, 1 - (t - c.hold) / LIFT);
    if (t < c.hold + LIFT) return;
    const { angle, speed } = { ...EJECT, ...c.eject };
    const v = ph.coil(speed);
    const a = angle + 0.05 * (ph.rand() - 0.5);
    ph.letGo(b, Math.cos(a) * v, Math.sin(a) * v);
    b.vz = 55;
    it.out = b;
    it.fireT = ph.time;
    ph.tell(it, 'eject', { ball: b });
  },
  score: { tulip: (e) => ({ points: e.open ? e.def.openPoints ?? 3000 : e.def.points ?? 1000, bonus: 100 }) },
  sound: {
    tulip: (e, play, pan) => play(e.open ? 'tulipFull' : 'tulipIn', { pan: pan(e.x) }),
    'tulip:open': (e, play, pan) => play('tulipOpen', { pan: pan(e.x) }),
    'tulip:close': (e, play, pan) => play('tulipClose', { pan: pan(e.x) }),
  },
  voices: {
    // a knock in the cup, and two notes up; from an open one, four
    tulipIn: (a) => {
      a.tone({ f: 260, f2: 150, dur: 0.09, gain: 0.34, body: 0.8 });
      for (const [k, t] of [[1, 0.05], [1.5, 0.13]]) a.tone({ type: 'triangle', f: 659 * k, dur: 0.24, gain: 0.2, t });
    },
    tulipFull: (a) => {
      a.tone({ f: 260, f2: 150, dur: 0.09, gain: 0.34, body: 0.8 });
      for (const [k, t] of [[1, 0.05], [1.25, 0.11], [1.5, 0.17], [2, 0.23]]) a.tone({ type: 'triangle', f: 659 * k, dur: 0.26, gain: 0.19, t });
    },
    // the catch lets go and both petals clap against their stops
    tulipOpen: (a) => {
      a.noise({ f: 2600, q: 3, dur: 0.012, gain: 0.5 });
      for (const [t, gain] of [[0.06, 0.4], [0.1, 0.16]]) { a.tone({ f: 520, f2: 340, dur: 0.06, gain, t }); a.noise({ f: 1800, q: 2, dur: 0.02, gain, t }); }
    },
    tulipClose: (a) => {
      for (const [t, gain] of [[0.05, 0.38], [0.09, 0.14]]) { a.tone({ f: 380, f2: 250, dur: 0.07, gain, t, body: 0.5 }); a.noise({ f: 1300, q: 2, dur: 0.02, gain, t }); }
    },
  },
};
