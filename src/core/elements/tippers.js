// Tipper: a trough on a pivot, like the bamboo water pipe in a Japanese garden. Its mouth stands up and faces the player, a
// tongue leads up to it. Every ball that makes it over the lip rolls to the back and stays there, out of play, while the
// machine serves the next one. When enough are in, their weight tips it over: the mouth comes down and pours them all out.
// Then it swings back by itself, with a knock.
//   { id, x, y, angleDeg: 270, count: 3, style: 'bamboo', on: true, points: 1500 }
//     x, y: its pivot. angleDeg: the way its mouth looks and pours, down the table (200 to 340)
//     count: 2 to 4 balls tip it. style: 'bamboo', or 'skip', a riveted coal skip
// It is 4.6 cm wide, from the pivot 4.3 to 7.5 cm long to the back and 6.9 to 9.1 to the front, tongue and all. A ball needs
// some 90 cm/s to get up its tongue. A slower one rolls back down.
// Off, it keeps nobody: it pours out at once whoever comes in, and those that it has.
// ph.setPart(id, true, { tip: true }) tips it before its time, { hold: true } holds it shut although it is full, { hold: false } lets it go
// Events: 'tipper' { phase: 'in' | 'tip' | 'out' | 'back', ball, count: how many it has now }
import { within } from './bowls.js';
import { blockSides, blocks, hitBlock, pocket } from './captives.js';
import { away, neighbours, onTable, reach } from './mills.js';

export const TIP = { inner: 1.95, wall: 0.18, rim: 1.5, tongue: 4.3, floor: 0.25 }; // cm: from the middle to its sides, half as thick as these, how far they stand up over the floor of the trough; how long the tongue is; the floor's lowest point
export const HALF = TIP.inner + 2 * TIP.wall;
const REST = 0.26; // rad: how steeply it stands
const SAG = 0.02; // rad: how much it sinks with every ball
const PIVOT = 0.6; // how far from the back the pivot is, as a share of its length
const WIDE = 1.75; // cm: a bigger ball does not fit in
const OVER = 13; // rad/s²: how it falls over, and how it swings back
const BACK = 11;
const KNOCK = 0.28; // how much of its speed it keeps when it hits its stop
const WAIT = 0.45; // s from the last ball coming to rest until it tips
const DRAG = 0.5; // 1/s
const RIDGE = 60; // cm/s
const USUAL = { angle: -Math.PI / 2, count: 3, style: 'bamboo', points: 1500 };

/** Its shape. len: of the trough, from the back to the lip. back: from the pivot to the back. high: the pivot. down: the angle at which it pours. foot: how far the tongue reaches when it stands. */
export function trough({ count, angle }) {
  const len = 2.7 * count + 1.2;
  const back = PIVOT * len;
  const high = TIP.floor + back * Math.sin(REST);
  const lip = high + (len - back) * Math.sin(REST);
  const foot = (z) => Math.sqrt(TIP.tongue * TIP.tongue - z * z);
  return { len, back, high, down: -Math.asin((high - 0.12) / (len - back)), lip, foot, front: len - back + TIP.tongue, tx: Math.cos(angle), ty: Math.sin(angle) };
}
const housing = (c) => { const m = trough(c); return blockSides(c.x, c.y, -m.tx, -m.ty, -m.front, m.back + 0.3, HALF); };
blocks('tippers', USUAL, housing);

/** From the pivot towards the mouth, and to the left of that. */
const along = (it, b) => (b.x - it.def.x) * it.m.tx + (b.y - it.def.y) * it.m.ty;
const across = (it, b) => (b.y - it.def.y) * it.m.tx - (b.x - it.def.x) * it.m.ty;
/** The height of the floor, `a` cm before the pivot: trough, then tongue. */
export function floor(it, a) {
  const { m } = it;
  const end = m.len - m.back;
  if (a <= end) return m.high + a * Math.sin(it.a);
  const lip = Math.max(0, m.high + end * Math.sin(it.a));
  return Math.max(0, lip * (1 - (a - end) / m.foot(lip)));
}
const waiting = (it) => { let n = 0; for (const b of it.queue) if (b.held === it) n++; return n; };
/** From now on its balls count as in play again. */
function pour(ph, it) {
  if (it.state === 'pour' || !it.queue.length) return;
  for (const b of it.queue) b.held = it.through;
  it.state = 'pour';
  it.since = ph.time;
  ph.tell(it, 'tipper', { phase: 'tip', ball: it.queue[0], count: it.queue.length });
}

export default {
  list: 'tippers',
  keeps: true,
  defaults: USUAL,
  types: { text: 'style' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (![c.x, c.y, c.angle].every(Number.isFinite)) return ['needs x, y and angleDeg'];
    const err = within(c, { count: [2, 4] });
    if (!Number.isInteger(c.count)) err.push('count must be a whole number');
    if (!['bamboo', 'skip'].includes(c.style)) err.push('style must be bamboo or skip');
    if (Math.sin(c.angle) > -0.34) err.push('it has to pour down the table: angleDeg between 200 and 340');
    if (err.length) return err;
    const m = trough(c);
    const at = (a, l = 0) => [c.x + a * m.tx - l * m.ty, c.y + a * m.ty + l * m.tx];
    for (const a of [-m.back, m.front]) for (const l of [-HALF, HALF]) if (!onTable(L, ...at(a, l))) return [`it reaches off the table: it needs ${m.front.toFixed(1)} cm in front of its pivot, ${(m.back + 0.3).toFixed(1)} behind it and ${HALF.toFixed(1)} to the sides`];
    const all = neighbours(L, d);
    for (let a = 0.4 - m.back; a < m.front; a += 0.8) {
      const s = [-1, 0, 1].map((l) => all.find((o) => away(o, ...at(a, l * (HALF - 0.4))) < 0.4)).find(Boolean);
      if (s) return [`"${s.id}" stands in it`];
    }
    for (let a = m.front + L.ballRadius; a < m.front + 8; a += 0.5) {
      const s = all.find((o) => away(o, ...at(a)) < L.ballRadius + 0.1);
      if (s) { err.push(`"${s.id}" stands in front of its mouth: keep 8 cm free there`); break; }
    }
    const wedge = pocket(L, housing(c));
    if (wedge) err.push(wedge);
    return err;
  },
  build(ph, it) {
    const m = trough(it.cfg);
    const queue = [];
    const side = (l) => [[-m.back, l], [m.front - 0.2, l]].map(([a, k]) => [it.def.x + a * m.tx - k * m.ty, it.def.y + a * m.ty + k * m.tx]);
    const it2 = {
      m, queue, sides: housing(it.cfg), rails: [-1, 1].map((k) => side(k * (TIP.inner + TIP.wall))), reach: Math.hypot(m.front, HALF) + 0.5,
      a: REST, w: 0, state: 'fill', since: 0, rest: 0, hold: false, sink: 0, rises: 0, // a: how it stands. rises: rad/s, for a ball on the tongue
    };
    it2.through = { def: it.def, queue, timer: 0, el: { held: (p, k, b, h) => it.el.held(p, it, b, h) } }; // holds those that are on their way out: they are in play
    return it2;
  },
  step(ph, it, h) {
    const { m, queue: q } = it;
    // it stands a little lower with every ball, and creaks down to there; pouring, it falls on its stop and bounces
    const stand = REST - SAG * q.length;
    const goal = it.state === 'pour' ? m.down : stand;
    const was = it.a;
    if (it.a !== goal || it.w) {
      const way = Math.sign(goal - it.a) || 1;
      if (it.state === 'fill' && Math.abs(goal - it.a) < 0.1) { it.a += way * Math.min(0.25 * h, Math.abs(goal - it.a)); it.w = 0; }
      else {
        it.w += way * (it.state === 'pour' ? OVER : BACK) * h;
        it.a += it.w * h;
        if ((it.a - goal) * way >= 0 && it.w * way > 0) {
          const v = Math.abs(it.w);
          it.a = goal;
          it.w = v < 0.8 ? 0 : -KNOCK * it.w;
          if (it.state === 'back' && !it.knocked) { it.knocked = true; ph.tell(it, 'tipper', { phase: 'back', count: q.length }); }
          if (!it.w && it.state === 'back') it.state = 'fill';
        }
      }
    }
    it.rises = (it.a - was) / h;
    // the balls roll along the trough and queue up
    const pull = (-ph.down * Math.sin(it.a) + (ph.cross * m.tx - ph.slope * m.ty) * Math.cos(it.a)) * (5 / 7);
    const acc = it.state === 'pour' && it.a < 0 ? Math.max(150, pull) : it.state !== 'pour' && it.a > 0.15 ? Math.min(-40, pull) : pull; // however gravity is bent
    let still = true;
    for (let i = 0; i < q.length; i++) {
      const c = q[i].lane;
      const least = i ? q[i - 1].lane.s + q[i - 1].r + q[i].r : q[i].r;
      c.v += (acc - DRAG * c.v) * h;
      c.s += c.v * h;
      if (c.s < least) {
        const v0 = i ? q[i - 1].lane.v : 0;
        if (v0 - c.v > 12) ph.impact(q[i], i ? 'ball' : 'wall', i ? 'metal' : 'wood', v0 - c.v, q[i].x, q[i].y, { id: it.def.id });
        c.s = least;
        c.v = v0 + 0.12 * Math.max(0, v0 - c.v);
        if (c.v < 8) c.v = Math.max(0, v0);
      } else if (Math.abs(c.v) > 3 || c.s > least + 0.1) still = false;
      if (it.state !== 'pour' && c.s > m.len - 0.05 && c.v < RIDGE) { // a ridge inside the lip keeps a slow one in
        c.s = m.len - 0.05;
        c.v = Math.min(0, -0.2 * c.v);
      }
    }
    it.rest = still ? it.rest + h : 0;
    const full = q.length >= it.cfg.count;
    if (it.state === 'fill' && q.length && it.rest > WAIT && ((full && !it.hold) || !it.on)) pour(ph, it);
    for (let i = q.length - 1; i >= 0 && q[i].lane.s >= m.len; i--) {
      const b = q[i];
      const v = b.lane.v;
      b.lane = null;
      ph.letGo(b, m.tx * v, m.ty * v);
      b.ux = b.vx;
      b.uy = b.vy;
      ph.tell(it, 'tipper', { phase: 'out', ball: b, count: q.length });
    }
    if (it.state === 'pour' && !q.length && !this.busy(ph, it)) { it.state = 'back'; it.knocked = false; it.since = ph.time; }
  },
  /** Is a ball on its tongue? Then it does not swing back yet. */
  busy(ph, it) {
    if (ph.time - it.since > 6) return false;
    const { m } = it;
    for (const b of ph.balls) {
      if (b.held || b.ride || b.z - b.r > 3) continue;
      const a = along(it, b);
      if (a > m.len - m.back - 1 && a < m.front + b.r && Math.abs(across(it, b)) < TIP.inner) return true;
    }
    return false;
  },
  held(ph, it, b, h) {
    const { m } = it;
    const c = b.lane;
    c.off *= Math.max(0, 1 - 9 * h); // the trough is round: it finds the middle
    const a = c.s - m.back;
    const z = floor(it, a) + b.r;
    b.x = it.def.x + a * m.tx - c.off * m.ty;
    b.y = it.def.y + a * m.ty + c.off * m.tx;
    // it drops in from the lip
    c.vz -= Math.abs(ph.down) * h;
    b.z += c.vz * h;
    if (b.z <= z || c.in) { b.z = z; c.in = true; }
    b.vx = b.ux = m.tx * c.v;
    b.vy = b.uy = m.ty * c.v;
  },
  ground(ph, it, b, g) {
    const { m } = it;
    const a = along(it, b);
    if (a > m.front || a < -m.back || Math.abs(across(it, b)) > HALF) return;
    const z = floor(it, a);
    if (z <= 0) return;
    const end = m.len - m.back;
    const lip = Math.max(0, m.high + end * Math.sin(it.a));
    const k = a <= end ? Math.sin(it.a) : -lip / m.foot(lip);
    g.z = z;
    g.sx = k * m.tx;
    g.sy = k * m.ty;
    g.rise = it.rises * (a <= end ? a : Math.max(0, end * (1 - (a - end) / m.foot(lip))));
  },
  collide(ph, it, b) {
    if (Math.hypot(b.x - it.def.x, b.y - it.def.y) > it.reach + b.r) return;
    const { m } = it;
    const a = along(it, b);
    const l = across(it, b);
    const { wood, metal } = ph.mats;
    const mat = it.cfg.style === 'skip' ? metal : wood;
    let sp = -1;
    if (Math.abs(l) < TIP.inner && a > -m.back) { // between its sides
      if (b.r > WIDE) { // too big: the lip stops it
        const s = it.sides[0];
        sp = ph.round(b, s.cx, s.cy, s.R, mat);
      } else {
        const over = Math.abs(l) + b.r - TIP.inner;
        if (over > 0 && b.z - b.r < floor(it, a) + TIP.rim) {
          const k = Math.sign(l);
          b.x += k * over * m.ty;
          b.y -= k * over * m.tx;
          sp = ph.contact(b, k * m.ty, -k * m.tx, 0, 0, mat);
        }
      }
    } else {
      const top = Math.max(1.2, floor(it, Math.min(a, m.len - m.back)) + TIP.rim) + 0.3; // its sides, seen from outside
      const rb = reach(b, top);
      if (!rb) return;
      if (rb === b.r) {
        sp = hitBlock(ph, b, it.sides, mat);
        for (const [p, q] of a > m.front - 1 ? it.rails : []) sp = Math.max(sp, ph.round(b, q[0], q[1], TIP.wall, mat));
      } else for (const [p, q] of it.rails) sp = Math.max(sp, ph.seg(b, p[0], p[1], q[0], q[1], mat, 0, 0, null, 1, rb + TIP.wall)); // it comes down on an edge
    }
    if (sp > 0) ph.impact(b, 'wall', it.cfg.style === 'skip' ? 'metal' : 'wood', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  sense(ph, it, b) {
    const { m, queue: q } = it;
    const a = along(it, b);
    const end = m.len - m.back;
    if (a > end || a < -m.back || b.r > WIDE || Math.abs(across(it, b)) > TIP.inner || b.z - b.r > floor(it, a) + TIP.rim + 0.5) return false;
    const last = q.at(-1);
    const s = Math.max(a + m.back, last ? last.lane.s + last.r + b.r : b.r);
    if (s > m.len) return false; // no room: it lies against the last one, and rolls back
    const keep = it.on && it.state === 'fill' && (waiting(it) < it.cfg.count - 1 || it.hold);
    const v = b.vx * m.tx + b.vy * m.ty;
    const off = across(it, b);
    const { z, vz } = b;
    ph.grab(it, b, b.x, b.y);
    it.held = null; // it holds more than one
    b.z = z;
    b.lane = { s, v: Math.max(-160, Math.min(100, v)), off, vz: Math.min(0, vz), in: false };
    q.push(b);
    it.rest = 0;
    if (!keep) b.held = it.through; // the one that tips it stays in play, and so does one that only passes
    if (it.state !== 'pour') ph.tell(it, 'tipper', { phase: 'in', ball: b, count: q.length });
    return true;
  },
  set(ph, it, on, { tip, hold } = {}) {
    it.on = !!on;
    if (hold !== undefined) it.hold = !!hold;
    if (tip) pour(ph, it);
  },
  score: { tipper: (e) => (e.phase === 'in' ? { points: e.def.points ?? USUAL.points, say: e.count < e.item.cfg.count ? `BALL ${e.count} IN` : '' } : 0) },
  sound: { tipper: (e, play, pan) => play({ in: 'tipperIn', tip: 'tipperTip', out: 'tipperOut', back: 'tipperBack' }[e.phase], { n: e.count, iron: e.def.style === 'skip', pan: pan(e.x) }) },
  voices: {
    // it rumbles down the pipe, higher the fuller that is, and the pivot creaks under the weight
    tipperIn: (a, p) => {
      const f = 170 + 45 * (p.n ?? 1);
      a.noise({ f: p.iron ? 1100 : 520, q: 2, dur: 0.3, a: 0.03, gain: 0.16, body: 0.4 });
      a.tone({ type: 'triangle', f, f2: f * 0.8, dur: 0.16, gain: 0.3, t: 0.24, body: 0.7 });
      a.tone({ type: 'sawtooth', f: 300, f2: 235, dur: 0.24, a: 0.06, gain: 0.03, t: 0.36 });
    },
    // over it goes: a long creak that rises, then the mouth hits the stone
    tipperTip: (a, p) => {
      a.tone({ type: 'sawtooth', f: 210, f2: 460, dur: 0.17, a: 0.04, gain: 0.045 });
      a.tone({ type: 'triangle', f: p.iron ? 240 : 390, f2: p.iron ? 150 : 260, dur: 0.18, gain: 0.5, t: 0.16, body: 0.9 });
      a.noise({ f: 1000, q: 1.4, dur: 0.03, gain: 0.4, t: 0.16 });
      if (p.iron) a.ring({ f: 620, gain: 0.12, dur: 0.5, t: 0.16 });
    },
    tipperOut: (a) => a.noise({ f: 700, f2: 1300, q: 1.5, dur: 0.16, a: 0.02, gain: 0.4, body: 0.6 }),
    // the knock of the empty pipe, hollow and dry, and a second soft one
    tipperBack: (a, p) => {
      for (const [t, g] of [[0, 0.5], [0.13, 0.15]]) {
        a.tone({ type: p.iron ? 'triangle' : 'sine', f: p.iron ? 210 : 590, f2: p.iron ? 140 : 480, dur: p.iron ? 0.16 : 0.1, gain: g, t, body: 0.8 });
        a.noise({ f: p.iron ? 1500 : 1150, q: 5, dur: 0.02, gain: g * 0.8, t });
      }
      if (p.iron) a.ring({ f: 700, gain: 0.08, dur: 0.5 });
    },
  },
};
