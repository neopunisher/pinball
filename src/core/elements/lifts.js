// Lift: a big wheel that takes balls up, over the top in full view, and lets them go on the other side. A ball that rolls into
// its mouth waits there, half a second or so, for the next gondola, and swings in it all the way.
//   { id, x, y, angleDeg: 90, r: 5.2, seats: 6, speed: 1.4, waits: false, out: { z: 4, speed: 60 }, to: 'ramp id', style: 'ferris', on: true, points: 1000 }
//     x, y: under its axle. angleDeg: the way it carries the ball over; the mouth is on the other side (90: from below, up the table)
//     r: 4.6 to 5.8. seats: 4 to 7, one ball in each. speed: rad/s, 0.4 to 3. waits: it turns only while a ball is in
//     out: how high the ball hangs above the playfield when it is let go (3 to 6 cm), and how fast it is pushed off. It comes
//     down a chute, straight on in the direction of angleDeg.   to: instead, a ramp that begins where the ball gets off: check() says where
//     style: 'ferris', a big wheel at the fair, or 'mill', a water wheel with buckets
// It takes up 2.9 cm to either side and 5.5 to 7.4 cm (6.5 at r 5.2) to the front and back, and is closed all round but for its mouth, 4.4 cm wide.
// Off, a flap closes the mouth. Whoever is in it is still taken over.
// Events: 'lift' { phase: 'in' | 'top' | 'out', ball, count: how many are in it now }
import { within } from './bowls.js';
import { above, blockSides, blocks, hitBlock, pocket, roof } from './captives.js';
import { away, neighbours, onTable } from './mills.js';

export const LIFT = { half: 2.9, post: 0.35, hang: 1.55, low: 2.8, top: 10.1 }; // cm: half as wide as this; posts beside the mouth; a ball hangs so far below its pivot; height of the housing; of the highest pivot
const WIDE = 1.75; // cm: a bigger ball does not get in
const RUN = 3; // rad/s²: how the motor starts and stops
const EASE = 16; // 1/s: how soon a ball lies in the middle of the mouth
const SWAY = 1.6; // 1/s: how soon a gondola stops swinging
const CHUTE = 0.45; // how steep the chute is
const USUAL = { angle: Math.PI / 2, r: 5.2, seats: 6, speed: 1.4, waits: false, style: 'ferris', points: 1000 };
const OUT = { z: 4, speed: 60 };
const TURN = 2 * Math.PI;

/** What follows from r. axle: how high that is. q: angle of a gondola from the mouth side, up over the top. from, to: where it takes a ball and lets it go. */
export function wheel({ r, angle, ...c }, ball, z = { ...OUT, ...c.out }.z) {
  const axle = LIFT.top - r;
  const from = Math.asin((ball + LIFT.hang - axle) / r);
  const to = Math.PI - Math.asin(Math.min(0.97, (z + ball + LIFT.hang - axle) / r));
  const mouth = r * Math.cos(from);
  return { axle, from, to, mouth, end: mouth + 1.7, tx: Math.cos(angle), ty: Math.sin(angle), off: -r * Math.cos(to) };
}
const housing = (c, ball) => { const m = wheel(c, ball); return blockSides(c.x, c.y, m.tx, m.ty, -m.end, m.end, LIFT.half); };
blocks('lifts', USUAL, housing);

/** Where a gondola hangs, and a ball in it. */
export function seat(it, i, o) {
  const q = it.a + i * it.step;
  const phi = it.phi[i];
  o.a = -it.cfg.r * Math.cos(q); // along the way it carries balls
  o.z = it.m.axle + it.cfg.r * Math.sin(q);
  o.ba = o.a + LIFT.hang * Math.sin(phi);
  o.bz = o.z - LIFT.hang * Math.cos(phi);
  return o;
}
const S = {};
const inside = (it) => it.queue.length;
const along = (it, b) => (b.x - it.def.x) * it.m.tx + (b.y - it.def.y) * it.m.ty;
const across = (it, b) => (b.y - it.def.y) * it.m.tx - (b.x - it.def.x) * it.m.ty;

export default {
  list: 'lifts',
  defaults: USUAL,
  types: { yes: 'waits', object: 'out', text: 'to style' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (![c.x, c.y, c.angle].every(Number.isFinite)) return ['needs x, y and angleDeg'];
    const out = { ...OUT, ...c.out };
    const err = within({ ...c, 'out.z': out.z, 'out.speed': out.speed }, { r: [4.6, 5.8], seats: [4, 7], speed: [0.4, 3], 'out.z': [3, 6], 'out.speed': [40, 200] });
    if (!Number.isInteger(c.seats)) err.push('seats must be a whole number');
    if (!['ferris', 'mill'].includes(c.style)) err.push('style must be ferris or mill');
    if (err.length) return err;
    if (2 * c.r * Math.sin(Math.PI / c.seats) < 4) return ['its gondolas would knock into each other: fewer seats, or a bigger r'];
    const m = wheel(c, L.ballRadius);
    const at = (a, l = 0) => [c.x + a * m.tx - l * m.ty, c.y + a * m.ty + l * m.tx];
    for (const a of [-m.end, m.end]) for (const l of [-LIFT.half, LIFT.half]) if (!onTable(L, ...at(a, l))) return [`it reaches off the table: it needs ${m.end.toFixed(1)} cm to the front and back of its axle and ${LIFT.half} to the sides`];
    const all = neighbours(L, d);
    const inIt = all.find((s) => [-1, -0.6, -0.2, 0.2, 0.6, 1].some((k) => [-1, 0, 1].some((l) => away(s, ...at(k * (m.end - 0.4), l * (LIFT.half - 0.4))) < 0.4)));
    if (inIt) return [`"${inIt.id}" stands in it`];
    const wedge = pocket(L, housing(c, L.ballRadius));
    if (wedge) err.push(wedge);
    const free = (a, far, what) => { // the ball's way in or out
      for (let s = L.ballRadius + 0.3; s < far; s += 0.5) {
        const p = at(Math.sign(a) * (Math.abs(a) + s));
        const s1 = all.find((o) => away(o, ...p) < L.ballRadius + 0.1);
        if (s1 || !onTable(L, ...p, L.ballRadius)) return err.push(`${s1 ? `"${s1.id}" stands` : 'the edge of the table is'} in front of its ${what}: keep ${far} cm free there`);
      }
    };
    free(-m.end, 6, 'mouth');
    if (!c.to) free(m.end, 4, 'chute');
    else {
      const way = L.ramps.find((w) => w.id === c.to);
      const p = way?.path?.[0];
      const [x, y] = at(wheel(c, L.ballRadius, p?.[2] ?? 4).off);
      if (!way) err.push(`leads to unknown ramp "${c.to}"`);
      else if (!((p[2] ?? 0) >= 3 && p[2] <= 6)) err.push(`"${c.to}" must begin 3 to 6 cm above the playfield`);
      else if (Math.hypot(p[0] - x, p[1] - y) > 1) err.push(`"${c.to}" must begin where the ball gets off, at [${x.toFixed(1)}, ${y.toFixed(1)}, ${p[2]}]`);
      else if ((way.path[1][0] - p[0]) * m.tx + (way.path[1][1] - p[1]) * m.ty <= 0) err.push(`"${c.to}" must lead away from it`);
    }
    return err;
  },
  build(ph, it) {
    const ramp = it.cfg.to && ph.layout.ramps.find((r) => r.id === it.cfg.to);
    const m = wheel(it.cfg, ph.r, ramp ? ramp.path[0][2] : undefined);
    const n = it.cfg.seats;
    return {
      m, out: { ...OUT, ...it.cfg.out }, sides: housing(it.cfg, ph.r), reach: Math.hypot(m.end, LIFT.half) + 1,
      a: m.from + 0.5, w: it.cfg.waits ? 0 : it.cfg.speed, step: TURN / n, // of the first gondola; the others follow
      phi: new Float64Array(n), dphi: new Float64Array(n), seats: new Array(n).fill(null), // how they swing, and who sits there
      queue: [], waiting: null, gone: [], flap: 0,
    };
  },
  step(ph, it, h) {
    const { m, cfg: c } = it;
    if (it.waiting?.held !== it) it.waiting = null;
    const closed = !it.on && !it.waiting ? 1 : 0;
    it.flap += Math.max(-8 * h, Math.min(8 * h, closed - it.flap));
    const goal = inside(it) || (it.on && !c.waits) ? c.speed : 0;
    const w0 = it.w;
    it.w += Math.max(-RUN * h, Math.min(RUN * h, goal - it.w));
    const dw = (it.w - w0) / h;
    it.a += it.w * h;
    if (it.a > TURN) it.a -= TURN;
    if (!it.w && !goal && Math.abs(it.dphi[0]) + Math.abs(it.phi[0]) < 1e-3) return;
    // gondolas are pendulums whose pivots go round. World's down leans against the table's: they hang a little down the slope
    const gz = Math.abs(ph.down);
    const ga = ph.cross * m.tx - ph.slope * m.ty;
    for (let i = 0; i < c.seats; i++) {
      const q = it.a + i * it.step;
      const aa = c.r * (Math.cos(q) * it.w * it.w + Math.sin(q) * dw); // how the pivot is accelerated: along, and up
      const az = c.r * (Math.cos(q) * dw - Math.sin(q) * it.w * it.w);
      const p = it.phi[i];
      it.dphi[i] += (((ga - aa) * Math.cos(p) - (gz + az) * Math.sin(p)) / LIFT.hang - SWAY * it.dphi[i]) * h;
      it.phi[i] = Math.max(-0.7, Math.min(0.7, p + it.dphi[i] * h));
      const past = (at) => { const d = (((q - at) % TURN) + TURN) % TURN; return d < it.w * h; }; // has it just come by there?
      if (it.seats[i]?.held !== it) it.seats[i] = null; // somebody has taken it out
      const b = it.seats[i];
      if (!b) {
        if (it.waiting && it.timer > 0.12 && past(m.from)) {
          it.seats[i] = it.waiting;
          it.waiting = null;
          it.dphi[i] += 2.2; // it is scooped up, and swings
          ph.tell(it, 'lift', { phase: 'in', ball: it.seats[i], count: inside(it) });
        }
      } else if (past(Math.PI / 2)) ph.tell(it, 'lift', { phase: 'top', ball: b, count: inside(it) });
      else if (past(m.to)) this.drop(ph, it, i);
    }
    for (let i = it.gone.length - 1; i >= 0; i--) {
      const b = it.gone[i];
      if (!b.alive || b.held || b.ride || ph.time - b.liftT > 2 || along(it, b) > m.end + b.r || Math.abs(across(it, b)) > LIFT.half + b.r) it.gone.splice(i, 1);
    }
  },
  /** Gondola i has come to where its ball gets off. */
  drop(ph, it, i) {
    const b = it.seats[i];
    const { m, cfg: c } = it;
    it.seats[i] = null;
    it.dphi[i] -= 5; // relieved of its ball it swings back
    const q = it.a + i * it.step;
    const v = c.r * Math.sin(q) * it.w + it.out.speed;
    const rd = c.to && ph.rides.find((r) => r.def.id === c.to);
    ph.letGo(b, m.tx * v, m.ty * v);
    if (rd) ph.enterRide(b, rd, 0, rd.def.speed || Math.max(60, v));
    else {
      b.vz = c.r * Math.cos(q) * it.w;
      b.liftT = ph.time;
      it.gone.push(b);
    }
    ph.tell(it, 'lift', { phase: 'out', ball: b, count: inside(it) });
  },
  held(ph, it, b, h) {
    const { m } = it;
    let a = -m.mouth;
    let z = b.r;
    const i = it.seats.indexOf(b);
    if (i >= 0) { seat(it, i, S); a = S.ba; z = S.bz + b.r - ph.r; }
    else { // it rolls to the middle of the mouth and waits
      const k = EASE * h;
      a = along(it, b) + (a - along(it, b)) * k;
      z = b.z + (z - b.z) * k;
    }
    const l = across(it, b) * (1 - EASE * h);
    const x = it.def.x + a * m.tx - l * m.ty;
    const y = it.def.y + a * m.ty + l * m.tx;
    b.vx = b.ux = (x - b.x) / h;
    b.vy = b.uy = (y - b.y) / h;
    b.x = x;
    b.y = y;
    b.z = z;
  },
  ground(ph, it, b, g) {
    const a = along(it, b);
    if (Math.abs(a) > it.m.end || Math.abs(across(it, b)) > LIFT.half) return;
    if (!it.gone.includes(b)) return roof(b, g, it.sides, LIFT.low);
    // down the chute
    g.z = Math.max(0, CHUTE * (it.m.end - a));
    g.sx = -CHUTE * it.m.tx;
    g.sy = -CHUTE * it.m.ty;
  },
  collide(ph, it, b) {
    if (Math.hypot(b.x - it.def.x, b.y - it.def.y) > it.reach + b.r) return;
    const { m } = it;
    const { plastic, metal } = ph.mats;
    if (it.gone.includes(b)) { // the sides of the chute hold it, until it is out
      const l = across(it, b);
      const over = Math.abs(l) - 0.5;
      if (over > 0) {
        b.x += Math.sign(l) * over * m.ty;
        b.y -= Math.sign(l) * over * m.tx;
        ph.contact(b, Math.sign(l) * m.ty, -Math.sign(l) * m.tx, 0, 0, plastic);
      }
      return;
    }
    const front = it.sides[0];
    const open = it.flap <= 0.5 && b.r <= WIDE;
    if (open && along(it, b) < 0 && Math.abs(across(it, b)) < LIFT.half - 2 * LIFT.post && Math.abs(along(it, b)) < m.end) return; // in the mouth: it is taken in this very step
    let sp = hitBlock(ph, b, it.sides, plastic);
    if (!open) { if (along(it, b) < -m.end + 0.5) sp = Math.max(sp, ph.round(b, front.cx, front.cy, front.R, metal)); }
    else {
      for (const k of [-1, 1]) {
        const l = k * (LIFT.half - LIFT.post);
        const a = LIFT.post - m.end;
        sp = Math.max(sp, ph.round(b, it.def.x + a * m.tx - l * m.ty, it.def.y + a * m.ty + l * m.tx, LIFT.post, plastic));
      }
    }
    if (sp > 0) ph.impact(b, 'wall', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  sense(ph, it, b) {
    if (it.waiting || it.flap > 0.5 || b.r > WIDE || it.gone.includes(b) || above(b, LIFT.low)) return false;
    const a = along(it, b);
    if (a < -it.m.end - 0.1 || a > -it.m.mouth + 1 || Math.abs(across(it, b)) > LIFT.half - 2 * LIFT.post) return false;
    const v = b.vx * it.m.tx + b.vy * it.m.ty;
    const { z } = b;
    ph.grab(it, b, b.x, b.y);
    b.z = z;
    it.held = null; // it holds more than one
    it.waiting = b;
    it.queue.push(b);
    ph.impact(b, 'wall', 'rubber', v, b.x, b.y, { id: it.def.id });
    return true;
  },
  hum: (it) => 0.12 * it.w,
  score: { lift: (e) => (e.phase === 'out' ? { points: e.def.points ?? USUAL.points, bonus: 100 } : 0) },
  sound: { lift: (e, play, pan) => play({ in: 'liftIn', top: 'liftTop', out: 'liftOut' }[e.phase], { wood: e.item.cfg.style === 'mill', pan: pan(e.x) }) },
  voices: {
    // the seat takes the weight, its latch falls and its hinges creak once
    liftIn: (a, p) => {
      a.tone({ type: 'triangle', f: p.wood ? 190 : 260, f2: 130, dur: 0.12, gain: 0.3, body: 0.7 });
      a.noise({ f: p.wood ? 900 : 1900, q: 3, dur: 0.02, gain: 0.35, t: 0.05 });
      a.tone({ type: 'sawtooth', f: 410, f2: 520, dur: 0.16, a: 0.05, gain: 0.025, t: 0.12 });
    },
    // over the top: a little bell for whoever has the view
    liftTop: (a) => {
      a.bell({ f: a.chord(4, 1), gain: 0.07, dur: 0.8 });
      a.bell({ f: a.chord(6, 1), gain: 0.05, dur: 0.9, t: 0.12 });
    },
    // the floor of the seat tips, and the ball knocks down the chute
    liftOut: (a, p) => {
      a.noise({ f: 1500, q: 2, dur: 0.025, gain: 0.35 });
      for (const [t, g] of [[0.05, 0.22], [0.11, 0.14], [0.15, 0.09]]) a.tone({ type: 'triangle', f: p.wood ? 210 : 320, f2: 150, dur: 0.06, gain: g, t, body: 0.6 });
    },
  },
};
