// Bowl: a dish the ball runs round and round in, down its wall, into the hole in the middle.
//   { id, x, y, r: 8, depth: 4, hole: 1.9, to: 'ramp id', eject: { angleDeg: 270, speed: 110 }, hold: 0.8, colors: ['#f33', '#fc3'], points: 1500 }
//     to: the tunnel (or ramp) it feeds, which begins under it. Without it the ball waits `hold` s, then a coil throws it out
//     over the rim by `eject`: at 70 cm/s it just clears the rim, at 110 it lands some 8 cm beyond it, at 150 some 20 cm
//     colors: of its swirl, else the machine's own
// It is open on all sides and hangs level in the sloping table: under the rim a straight wall, then a funnel. The deeper it
// is, the livelier the ball. Aimed 2 cm or more beside the middle a ball goes round 4 to 7 times, aimed straight at the
// middle it drops at once. What has dropped below the rim stays in, but a very fast ball skips across to the other side.
// A ball that comes straight back from its own eject, without having met a flipper, is thrown out a little elsewhere each time.
// It needs its place for itself: nothing else may stand in it or lie over it. What passes above it is fine: a basket, a
// pendulum, a wind.
//   holes: [{ id: 'win', angleDeg: 270, r: 1.75, points: 10000, to or eject, color: '#fc3' }, { id: 'left', angleDeg: 150 }, ...], ring: 3.6, ridge: 0.4
//     2 to 5 holes on a ring around the middle instead of the one in it, and between them a ridge, `ridge` cm high: the ball goes
//     round, slows down, and drops into one of them, sooner or later. r is the bowl's `hole` if a hole does not say, `ring` 0.32 of
//     the bowl's r. Without `to` or `eject` a hole takes the bowl's.
//     How often one of three gets a ball that comes from anywhere is set by its size (r 9, depth 3.4, 60 to 200 cm/s, 400 balls each):
//     r 1.65 beside 2.2: 1 in 8; beside 1.9: 1 in 6; all alike: 1 in 3; 2.1 beside 1.75: 1 in 2. The shallower the bowl, the longer it
//     takes: 3 s here, 7 s and 5 rounds for a ball that comes in along the rim. From one and the same lane at much the same speed
//     the holes are not alike: try it there, and turn the holes
// Events: 'bowl' { phase: 'enter' | 'drop', ball, turns: how often it went round, hole: its id, if it has several }
//         'eject' { ball }: thrown out again
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { bounceOf } from '../physics-config.js';
import { located } from './shared.js';

const BELOW = 0.2; // cm: even at the lowest side of the wall the middle of the ball stays this far below the rim
const YIELD = 0.6; // the dish is thin and sits on rubber: it swallows this much of a fall
export const DRAG = 0.5; // 1/s: what a ball loses on its way round
const POLISHED = 0.15; // the same in a dish with several holes, or it would hardly go round before it meets the first one
export const CUP = 1.1; // cm: how deep a ball sits in the hole before it is thrown out
export const LIFT = 0.07; // s: the stroke of the kicker
const CAUGHT = 0.1; // s below the rim: by then it can no longer bounce out
const TAU = 2 * Math.PI;
export const BOSS = 1.2; // cm: how high the middle of a dish with several holes is above these
const RIDGE = 0.4;
const HAIR = 0.03; // cm: where a ball just about squeezes through, the next one sticks
const RIM = 0.3; // cm: what stands at its rim may reach over it by this much
const BODIES = { bumpers: 2, kickers: 2, holes: 2, captives: 1.4, varis: 1.7, popups: 0.9, rotos: 2.3, cannons: 2.4, locks: 1.4, diverters: 0.6 }; // stand at x, y, this wide if they do not say r
const USUAL = { r: 8, depth: 4, hole: 1.9, hold: 0.8 };
const EJECT = { angle: -Math.PI / 2, speed: 110 };
const AGAIN = 0.4; // rad to either side, more with every time that a ball comes straight back

/** A round ball whose middle is q cm from that of the funnel touches it a little further out: the steeper it is, the further. */
const touch = (k, q, r) => q + (r * k) / Math.hypot(q + 0.4, k);
/** How deep a bowl has to be for a funnel that is as steep as k / q, q cm from its middle, and enough wall to keep the ball in. */
function needs(k, c, r, lean) {
  if (c.holes) return needsRing(k, c, r, lean);
  const q = c.r - r; // where the middle of the ball is when it runs along the wall
  const at = touch(k, q, r);
  return k * Math.log(at / c.hole) + (r * at) / Math.hypot(at, k) + BELOW + lean * q;
}
/** With several holes the dish has its lowest circle where they are: outside it rises to the wall, inside to a boss in the middle. */
export const ringOf = (c) => c.ring ?? 0.32 * c.r;
const rises = (q, R) => Math.log((q * q + R * R) / (2 * R * q));
const slopes = (q, R) => (q * q - R * R) / (q * (q * q + R * R));
function needsRing(k, c, r, lean) {
  const q = c.r - r;
  const R = ringOf(c);
  let at = q;
  let s = 0;
  for (let i = 0; i < 4; i++) { s = k * slopes(at, R); at = q + (r * s) / Math.hypot(1, s); }
  return k * rises(at, R) + r / Math.hypot(1, s) + BELOW + lean * q;
}
/** Its height at (dx, dy) from the middle, the ridges between the holes included. */
export function ringDish(it, dx, dy) {
  const { ring: R, holes, cfg: c } = it;
  const q = Math.hypot(dx, dy) || 1e-6;
  const x = q / R;
  let a = Math.atan2(dy, dx) - holes[0].angle;
  let i = 0;
  for (a -= TAU * Math.floor(a / TAU); i < holes.length - 1 && a > holes[i + 1].from; i++);
  const crest = Math.sin((Math.PI * (a - holes[i].from)) / holes[i].wide);
  const near = Math.exp(-(((q - R) / 1.7) * ((q - R) / 1.7))) * Math.min(1, x * x);
  return (x < 1 ? BOSS * ((1 - x * x) * (1 - x * x)) : it.k * rises(q, R)) + (c.ridge ?? RIDGE) * crest * crest * near - c.depth - it.lean * dy;
}
/** Its holes in the order in which they come round, each with its place and how far it is to the next one. */
function placed(c) {
  const R = ringOf(c);
  const from = (h) => { const a = h.angle - c.holes[0].angle; return a - TAU * Math.floor(a / TAU + 1e-9); };
  const list = c.holes.map((h) => ({ r: c.hole, to: c.to, eject: c.eject, ...h, from: from(h), x: c.x + R * Math.cos(h.angle), y: c.y + R * Math.sin(h.angle), held: null })).sort((a, b) => a.from - b.from);
  list.forEach((h, i) => { h.wide = (list[i + 1]?.from ?? TAU) - h.from; });
  return list;
}
/** The funnel: it is as steep as its depth allows. */
function funnel(c, r, tilt) {
  const lean = Math.tan(tilt); // against the playfield, a level dish drops by this much per cm up the table
  let k = 0;
  for (let step = 32; step > 1e-4; step /= 2) if (needs(k + step, c, r, lean) < c.depth) k += step;
  return { lean, k };
}
/** Height of the dish at q cm from the middle, dy of it up the table. */
export const dish = (it, q, dy) => it.k * Math.log(q / it.cfg.hole) - it.cfg.depth - it.lean * dy;

// ---- also used by the other parts that change a ball's way -------------------

/** A limit as a complaint names it, rounded so that whoever takes it at its word gets it right. */
export const least = (v, digits = 1) => (Math.ceil(v * pow(10, digits) - 1e-6) / pow(10, digits)).toFixed(digits);
export const most = (v, digits = 1) => (Math.floor(v * pow(10, digits) + 1e-6) / pow(10, digits)).toFixed(digits);
/** What is wrong with the numbers of a part. ranges: { name: [least, most] } */
export const within = (c, ranges) => Object.entries(ranges).filter(([k, [lo, hi]]) => !(typeof c[k] === 'number' && c[k] >= lo && c[k] <= hi)).map(([k, [lo, hi]]) => `${k} must be between ${lo} and ${hi}`);
/** Is it a list of at least n points [x, y]? */
export const points = (list, n) => Array.isArray(list) && list.length >= n && list.every((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]));

/** The ball is `deep` cm into something that faces (nx, ny, nz) and moves at (svx, svy): it is pushed out and bounces off. */
export function bump(ph, it, b, nx, ny, nz, deep, m = ph.mats.metal, svx = 0, svy = 0) {
  b.x += nx * deep;
  b.y += ny * deep;
  b.z += nz * deep;
  let sp = -((b.vx - svx) * nx + (b.vy - svy) * ny + b.vz * nz);
  if (sp <= 0) return;
  if (!nz) sp = ph.contact(b, nx, ny, svx, svy, m);
  else { // off an edge below its middle it also goes up
    const j = sp * (1 + (sp < ph.cfg.deadSpeed ? 0 : bounceOf(m, sp)));
    b.vx += j * nx;
    b.vy += j * ny;
    b.vz += j * nz;
  }
  ph.impact(b, 'wall', 'metal', sp, b.x - nx * b.r, b.y - ny * b.r, { id: it.def.id });
}
/** The ball against a wall that ends at height `top` in a sharp edge. (ex, ey) points from the ball to the wall, `gap` cm away. */
export function edge(ph, it, b, ex, ey, gap, top, m, svx, svy) {
  const up = Math.max(0, b.z - top);
  const d = Math.hypot(gap, up);
  if (d < b.r) bump(ph, it, b, up ? (-ex * gap) / d : -ex, up ? (-ey * gap) / d : -ey, up / (d || 1), b.r - d, m, svx, svy);
}

/** Something that stands on the table, from a to b and `thick` to either side. */
export const solid = (a, b = a, thick = 0, id = '', front = null) => ({ ax: a[0], ay: a[1], bx: b[0], by: b[1], thick, id, front });
/** What else stands there for good: a part that has a pole or a post says so here. Each: (layout) => solids */
export const stands = [];
const standing = (L) => [
  ...L.walls.flatMap((w) => w.pts.slice(1).map((p, i) => solid(w.pts[i], p, 0, w.id, w.oneWay && w.front))),
  ...L.slings.flatMap(({ id, tri: [a, b, c] }) => [solid(a, b, 0, id), solid(b, c, 0, id), solid(c, a, 0, id)]),
  ...[...L.standups, ...L.drops].map((t) => solid(t.a, t.b, 0, t.id)),
  ...[...L.posts, ...L.toys.filter((t) => t.r)].map((p) => solid([p.x, p.y], undefined, p.r, p.id)),
  ...stands.flatMap((of) => of(L)),
];
/** How far the point p is from it; p.nx, p.ny: which way. Behind a one-way wall it is not there. */
export function gapTo(s, p) {
  const lx = s.bx - s.ax;
  const ly = s.by - s.ay;
  const k = Math.max(0, Math.min(1, ((p.x - s.ax) * lx + (p.y - s.ay) * ly) / (lx * lx + ly * ly || 1)));
  const dx = p.x - s.ax - k * lx;
  const dy = p.y - s.ay - k * ly;
  if (s.front && dx * s.front[0] + dy * s.front[1] < 0) return 99;
  const d = Math.hypot(dx, dy) || 1e-9;
  p.nx = dx / d;
  p.ny = dy / d;
  return d - s.thick;
}
/** What stands on the table where a part needs the place for itself: the first thing that is(solid) true for. not: the part itself. */
export function inPlace(L, is, not = null) {
  const more = Object.entries(BODIES).flatMap(([k, wide]) => (L[k] || []).map((p) => solid([p.x, p.y], undefined, p.r ?? wide, p.id)));
  const bats = L.flippers.flatMap((f) => [f.rest, f.up].map((a) => solid([f.x, f.y], [f.x + f.len * Math.cos(a), f.y + f.len * Math.sin(a)], 1, f.id)));
  return [...standing(L), ...more, ...bats].find((s) => s.id !== not && is({ ...s, front: null }));
}
/** What lies over a bowl or stands in it would hold the ball there. own: what the part takes up. Returns the complaint, if there is one. */
export function inBowl(L, own, not = null) {
  const w = L.bowls?.find((d) => d !== not && own.some((s) => gapTo(s, { x: d.x, y: d.y }) < (d.r ?? USUAL.r) - RIM));
  return w ? [`it takes up the place of the bowl "${w.id}": keep them clear of each other`] : [];
}
/** Points all around these things, where a ball just touches them. */
function around(own, r) {
  const at = [];
  for (const { ax, ay, bx, by, thick } of own) {
    const l = Math.hypot(bx - ax, by - ay);
    const far = r + thick + 0.01;
    for (let t = 0.2; t < l; t += 0.4) for (const k of [far, -far]) at.push([ax + ((bx - ax) * t - (by - ay) * k) / l, ay + ((by - ay) * t + (bx - ax) * k) / l]);
    for (let a = 0.1; a < 2 * Math.PI; a += 0.4 / far) at.push([ax + far * Math.cos(a), ay + far * Math.sin(a)], [bx + far * Math.cos(a), by + far * Math.sin(a)]);
  }
  return at;
}
/**
 * Could a ball come to rest at a part? From many places at it one is let roll down, slowly, among all that stands around it.
 * own: what the part itself has standing there. A part that shapes the floor instead says where to `start`, and which way is
 * down(p) there. Returns the name of the wall that holds the ball there, or null.
 */
export function rests(L, own, start = around(own, L.ballRadius + HAIR), down = () => [0, -1]) {
  const r = L.ballRadius + HAIR;
  const all = standing(L).filter((s) => !own.some((o) => Math.hypot(o.ax - s.ax, o.ay - s.ay) < 1e-6)); // its own pole stands there as well
  const p = { x: 0, y: 0, nx: 0, ny: 0 };
  let near;
  let wall;
  let part;
  /** Out of everything it touches. How deep was it in there? */
  const free = () => {
    let deep = 0;
    for (const list of [near, own]) {
      for (const s of list) {
        const gap = gapTo(s, p);
        if (gap >= r) continue;
        p.x += p.nx * (r - gap);
        p.y += p.ny * (r - gap);
        deep = Math.max(deep, r - gap);
        if (list === own) part = true; else wall = s.id;
      }
    }
    return deep;
  };
  for (const [x, y] of start) {
    Object.assign(p, { x, y });
    if (own.some((s) => gapTo(s, p) < r)) continue; // inside the part
    near = all.filter((s) => gapTo(s, p) < 8);
    if (!near.length) continue;
    for (let i = 0; i < 6; i++) free();
    if (free() > 0.02) continue; // no room for a ball
    for (let n = 0; n < 4; n++) { // 2 cm at a time
      const from = { ...p };
      wall = null;
      part = !own.length;
      for (let i = 0; i < 40; i++) {
        const { x: x0, y: y0 } = p;
        const [dx, dy] = down(p);
        p.x += 0.05 * dx;
        p.y += 0.05 * dy;
        free();
        free();
        if (free() > 0.01) Object.assign(p, { x: x0, y: y0 }); // it would have to squeeze through
      }
      if (!wall && !part) break;
      if (wall && part && Math.hypot(p.x - from.x, p.y - from.y) < 0.1) return wall;
    }
  }
  return null;
}

/** Would a ball thrown out of it bounce off something and come straight back? A rough guess at its way. */
function comesBack(c, L, angle, speed, from = c) {
  const h = 1 / 200;
  const all = standing(L);
  const p = { x: from.x, y: from.y };
  let [vx, vy, ux, uy] = [speed * Math.cos(angle), speed * Math.sin(angle), 0, 0];
  for (let t = 0; t < 2; t += h) {
    const slip = Math.hypot(vx - ux, vy - uy);
    if (t > 0.15 && slip > 1) { // it has landed without spin, and slides until it rolls
      const f = (155 * h) / slip;
      const [sx, sy] = [(vx - ux) * f, (vy - uy) * f];
      [vx, vy, ux, uy] = [vx - sx, vy - sy, ux + 2.5 * sx, uy + 2.5 * sy];
    }
    vy -= 981 * Math.sin((L.tiltDeg * Math.PI) / 180) * h;
    p.x += vx * h;
    p.y += vy * h;
    for (const s of all) {
      if (gapTo(s, p) >= L.ballRadius) continue;
      const into = vx * p.nx + vy * p.ny;
      if (into < 0) [vx, vy] = [vx - 1.5 * into * p.nx, vy - 1.5 * into * p.ny];
    }
    if (t > 0.2 && Math.hypot(p.x - c.x, p.y - c.y) < c.r) return true;
  }
  return false;
}

const _s = { x: 0, y: 0 };
function slopeAt(it, dx, dy) {
  _s.x = (ringDish(it, dx + 0.01, dy) - ringDish(it, dx - 0.01, dy)) / 0.02;
  _s.y = (ringDish(it, dx, dy + 0.01) - ringDish(it, dx, dy - 0.01)) / 0.02;
  return Math.hypot(1, _s.x, _s.y);
}
/** The floor under a ball in a dish with several holes. True if there is none: it is over one of them. */
function floorOf(it, b, dx, dy, g) {
  let l = slopeAt(it, dx, dy);
  const x = dx + (b.r * _s.x) / l; // where it touches the slope
  const y = dy + (b.r * _s.y) / l;
  const { cfg: c } = it;
  for (const o of it.holes) {
    if (Math.hypot(c.x + x - o.x, c.y + y - o.y) >= o.r) continue;
    g.z = -c.depth - it.lean * (o.y - c.y) - (o.to ? 9 : CUP);
    return true;
  }
  l = slopeAt(it, x, y);
  g.z = ringDish(it, x, y) - b.r * (1 - 1 / l);
  g.sx = _s.x;
  g.sy = _s.y;
  return false;
}
/** A ball that sits in one of several holes: like in the one in the middle, but each hole has its own time and its own way out. */
function heldInRing(ph, it, b, h) {
  const c = it.cfg;
  const o = b.cup;
  const t = ph.time - o.since - it.extra;
  b.x += (o.x - b.x) * 12 * h;
  b.y += (o.y - b.y) * 12 * h;
  b.vz -= Math.abs(ph.down) * h;
  const low = b.r - c.depth - it.lean * (o.y - c.y);
  b.z = Math.max(b.z + b.vz * h, low - (o.to ? 5 : CUP));
  if (t < (o.to ? 0.25 : c.hold)) return;
  if (o.to) {
    const rd = ph.rides.find((r) => r.def.id === o.to);
    o.held = null;
    ph.letGo(b);
    ph.enterRide(b, rd, 0, rd.def.speed || 80);
    return;
  }
  b.vz = 0;
  b.z = low - CUP * Math.max(0, 1 - (t - c.hold) / LIFT);
  if (t < c.hold + LIFT) return;
  const { angle, speed } = { ...EJECT, ...o.eject };
  const a = angle + Math.min(Math.PI, AGAIN * b.again) * (2 * ph.rand() - 1);
  const v = ph.coil(speed);
  const [ux, uy, px, py] = [Math.cos(a), Math.sin(a), o.x - c.x, o.y - c.y];
  const along = px * ux + py * uy;
  const secs = (Math.sqrt(c.r * c.r - px * px - py * py + along * along) - along) / v; // to the rim
  o.held = null;
  o.fireT = ph.time;
  ph.letGo(b, ux * v, uy * v);
  b.vz = (b.r + 0.5 - b.z) / secs + (ph.down * secs) / 2;
  b.outOf = it;
  b.outT = it.fireT = ph.time;
  it.out = b;
  ph.tell(it, 'eject', { ball: b, hole: o.id });
}
/** What is wrong with the holes of a bowl that has several. */
function wrongHoles(c, L) {
  const R = ringOf(c);
  if (!Array.isArray(c.holes) || c.holes.length < 2 || c.holes.length > 5 || !c.holes.every((h) => h?.id && Number.isFinite(h.angle))) return ['holes must be a list of 2 to 5, each with an "id" and an "angleDeg"'];
  const err = within(c, { ridge: [0, 0.6], ring: [2, 7] }).filter((e) => c[e.split(' ')[0]] !== undefined);
  const list = placed(c);
  for (const [i, h] of list.entries()) {
    const next = list[(i + 1) % list.length];
    const say = (e) => err.push(`hole "${h.id}": ${e}`);
    if (!(h.r >= L.ballRadius + 0.299 && h.r <= 2.6)) say(`r must be between ${least(L.ballRadius + 0.3, 2)} and 2.6`);
    if (Math.hypot(h.x - next.x, h.y - next.y) < h.r + next.r + 0.5) say(`too near to "${next.id}": turn them apart or give the bowl a wider ring`);
    if (R + h.r > c.r - 2.2) say(`no room for a ball to go round outside it: ring ${most(c.r - 2.2 - h.r)} or less, or a larger bowl`);
    if (R - h.r < 0.5) say(`it reaches into the middle: ring ${least(h.r + 0.5)} or more`);
    const start = h.to && L.ramps.find((w) => w.id === h.to)?.path?.[0];
    if (h.to && !start) say(`leads to unknown ramp "${h.to}"`);
    if (start && Math.hypot(start[0] - h.x, start[1] - h.y) > 1.5) say(`"${h.to}" must begin under it, at ${h.x.toFixed(1)}, ${h.y.toFixed(1)}`);
    const { angle, speed } = { ...EJECT, ...h.eject };
    if (!err.length && !h.to && [0.95, 1, 1.05].some((k) => comesBack(c, L, angle, speed * k, h))) say('its eject throws the ball where it comes straight back in: turn its angleDeg down the table or away from the wall, or change its speed');
  }
  return err;
}

export default {
  list: 'bowls',
  defaults: USUAL,
  types: { list: 'colors holes' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    const r = L.ballRadius;
    if (!located(c)) return ['needs x and y'];
    const { angle, speed } = { ...EJECT, ...c.eject };
    const err = within({ ...c, 'eject.speed': speed }, { r: [5, 14], depth: [0, 5], hole: [0, 10], hold: [0, 10], 'eject.speed': [50, 300] });
    if (!Number.isFinite(angle)) err.push('eject needs angleDeg, a number');
    if (err.length) return err;
    if (!(c.hole > r + 0.299)) return [`the ball does not fit into its hole: at least ${least(r + 0.3, 2)}`];
    if (c.r < c.hole + 3.499) return [`too narrow for a ball to run round in: r at least ${least(c.hole + 3.5)}`];
    const deep = needs(0.4, c, r, Math.tan((L.tiltDeg * Math.PI) / 180));
    if (!(c.depth > deep - 0.001)) err.push(`too shallow, a ball would climb out: depth at least ${least(deep)} for this r`);
    const inside = inPlace(L, (s) => gapTo(s, { x: c.x, y: c.y }) < c.r - RIM);
    if (inside) err.push(`"${inside.id}" stands in it and would hold the ball: leave ${least(c.r)} cm between that and its middle`);
    err.push(...inBowl(L, [solid([c.x, c.y], undefined, c.r)], d));
    if (c.holes) return [...err, ...(err.length ? [] : wrongHoles(c, L))];
    const way = L.ramps.find((w) => w.id === c.to);
    if (c.to && !way) err.push(`leads to unknown ramp "${c.to}"`);
    const [from, end] = [way?.path?.[0], way?.path?.at(-1)];
    if (from && Math.hypot(from[0] - c.x, from[1] - c.y) > 1.5) err.push(`"${c.to}" must begin under it`);
    if (end && Math.abs(end[0] - c.x) < c.r && end[1] > c.y - c.r && end[1] < c.y + c.r + 12) err.push(`"${c.to}" ends in it or just above it, and the ball would roll straight back in`);
    if (!err.length && !c.to && [0.95, 1, 1.05].some((k) => comesBack(c, L, angle, speed * k))) err.push('its eject throws the ball where it comes straight back in: turn its angleDeg down the table or away from the wall, or change its speed');
    return err;
  },
  build: (ph, { cfg }) => ({ ...funnel(cfg, ph.r, ph.tilt), inside: [], out: null, fireT: -9, ...(cfg.holes && { ring: ringOf(cfg), holes: placed(cfg), queue: [] }) }),
  cut: ({ cfg: c }) => ({ x: c.x, y: c.y, r: c.r }),
  step(ph, it) {
    if (it.holes) for (const o of it.holes) if (o.held && o.held.held !== it) o.held = null; // taken away
    for (let i = it.inside.length - 1; i >= 0; i--) {
      const { b } = it.inside[i];
      if (!b.alive || b.ride || b.held) it.inside.splice(i, 1);
    }
  },
  ground(ph, it, b, g, h) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q2 = dx * dx + dy * dy;
    if (q2 >= c.r * c.r) return;
    if (it.holes) {
      if (floorOf(it, b, dx, dy, g)) return;
    } else {
      const q = Math.sqrt(q2);
      const at = touch(it.k, q, b.r);
      if (at < c.hole) {
        g.z = -c.depth - (c.to ? 9 : CUP);
        return;
      }
      const s = it.k / at;
      g.z = dish(it, at, dy) - b.r * (1 - 1 / Math.sqrt(1 + s * s));
      g.sx = (s * dx) / q;
      g.sy = (s * dy) / q - it.lean;
    }
    const up = b.z - b.r - g.z;
    const fall = g.sx * b.vx + g.sy * b.vy - b.vz;
    if (fall > 20 && up + b.vz * h < 0.05) {
      const give = (YIELD * fall) / (1 + g.sx * g.sx + g.sy * g.sy);
      b.vx -= g.sx * give;
      b.vy -= g.sy * give;
      b.vz += give;
    }
    if (up < 0.05) g.drag += it.holes ? POLISHED : DRAG;
  },
  collide(ph, it, b) {
    if (b.z >= b.r) return;
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q2 = dx * dx + dy * dy;
    if (q2 >= (c.r + b.r) * (c.r + b.r)) return;
    const q = Math.sqrt(q2) || 1e-6;
    edge(ph, it, b, dx / q, dy / q, c.r - q, 0);
    if (it.holes) {
      for (const o of it.holes) {
        const [ox, oy] = [b.x - o.x, b.y - o.y];
        const p = Math.hypot(ox, oy) || 1e-6;
        if (p < o.r) edge(ph, it, b, ox / p, oy / p, o.r - p, ringDish(it, o.x + (ox * o.r) / p - c.x, o.y + (oy * o.r) / p - c.y));
      }
    } else if (q < c.hole) edge(ph, it, b, dx / q, dy / q, c.hole - q, dish(it, c.hole, (c.hole * dy) / q));
  },
  sense(ph, it, b) {
    const out = b.z - b.r > -ph.r; // not yet half an ordinary ball below the rim
    if (out && !it.inside.length) return false;
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const q2 = dx * dx + dy * dy;
    if (it.out === b) { // it has just been thrown out
      if (b.z < b.r && ph.time - it.fireT < 0.3) return false;
      it.out = null;
    }
    let v = null;
    for (const w of it.inside) if (w.b === b) v = w;
    if (q2 > c.r * c.r || (out && !v?.told)) {
      if (v) it.inside.splice(it.inside.indexOf(v), 1);
      return false;
    }
    if (!v) it.inside.push((v = { b, since: ph.time, a: 0, dx, dy, told: false }));
    v.a += Math.atan2(v.dx * dy - v.dy * dx, v.dx * dx + v.dy * dy);
    v.dx = dx;
    v.dy = dy;
    const cup = it.holes?.find((o) => !o.held && Math.hypot(b.x - o.x, b.y - o.y) < o.r && b.z < 0.4 - c.depth - it.lean * (o.y - c.y));
    const falls = it.holes ? !!cup : !it.held && q2 < c.hole * c.hole && b.z < 0.4 - c.depth;
    if (!v.told && (falls || ph.time - v.since > CAUGHT)) {
      v.told = true;
      ph.tell(it, 'bowl', { phase: 'enter', ball: b, turns: 0 });
    }
    if (!falls) return false;
    const { z, vz } = b;
    ph.grab(it, b, b.x, b.y);
    b.z = z;
    b.vz = vz;
    b.again = b.outOf === it && b.batT < b.outT ? b.again + 1 : 0; // thrown out, and here it is again: no flipper has seen it
    if (cup) { // every hole holds a ball of its own
      it.held = null;
      it.queue.push(b);
      cup.held = b;
      cup.since = ph.time;
      b.cup = cup;
    }
    ph.tell(it, 'bowl', { phase: 'drop', ball: b, turns: Math.floor(Math.abs(v.a) / (2 * Math.PI)), ...(cup && { hole: cup.id, points: cup.points }) });
    return true;
  },
  held(ph, it, b, h) {
    if (it.holes) {
      heldInRing(ph, it, b, h);
      return;
    }
    const c = it.cfg;
    const t = it.timer - it.extra;
    b.x += (c.x - b.x) * 12 * h;
    b.y += (c.y - b.y) * 12 * h;
    b.vz -= Math.abs(ph.down) * h; // even when gravity is upside down
    b.z = Math.max(b.z + b.vz * h, b.r - c.depth - (c.to ? 5 : CUP));
    if (c.to) {
      if (t < 0.25) return;
      const rd = ph.rides.find((r) => r.def.id === c.to);
      ph.letGo(b);
      ph.enterRide(b, rd, 0, rd.def.speed || 80);
      return;
    }
    if (t < c.hold) return;
    b.vz = 0;
    b.z = b.r - c.depth - CUP * Math.max(0, 1 - (t - c.hold) / LIFT);
    if (t < c.hold + LIFT) return;
    const { angle, speed } = { ...EJECT, ...c.eject };
    const a = angle + Math.min(Math.PI, AGAIN * b.again) * (2 * ph.rand() - 1);
    const v = ph.coil(speed);
    const secs = c.r / v; // up and out in one arc that just clears the rim
    ph.letGo(b, Math.cos(a) * v, Math.sin(a) * v);
    b.vz = (c.depth + 0.5) / secs + (ph.down * secs) / 2;
    b.outOf = it;
    b.outT = it.fireT = ph.time;
    it.out = b;
    ph.tell(it, 'eject', { ball: b });
  },
  score: { bowl: (e) => (e.phase === 'drop' ? { points: e.points ?? e.def.points ?? 1500, bonus: 100 } : 0) },
  // eject: the coil in audio.js
  sound: { bowl: (e, play, pan) => play(e.phase === 'drop' ? 'bowlDrop' : 'bowlEnter', { pan: pan(e.x) }) },
  voices: {
    // over the steel rim into a hollow dish, and off it goes round
    bowlEnter: (a) => {
      a.ring({ f: 1500, gain: 0.05, dur: 0.25 });
      a.tone({ type: 'triangle', f: 210, f2: 150, dur: 0.22, gain: 0.2, t: 0.03, body: 0.5 });
      a.noise({ f: 520, f2: 900, q: 2.5, dur: 0.35, a: 0.08, gain: 0.08, t: 0.04 });
    },
    // down into the cup: a gulp and three knocks, one after the other faster
    bowlDrop: (a) => {
      a.tone({ f: 330, f2: 110, dur: 0.17, gain: 0.12 });
      for (const [t, f, gain] of [[0.02, 230, 0.4], [0.1, 190, 0.26], [0.15, 165, 0.14]]) {
        a.tone({ f, f2: f / 2, dur: 0.1, gain, t, body: 0.9 });
        a.noise({ f: 1300, q: 1.5, dur: 0.02, gain: gain * 0.6, t, body: 0.5 });
      }
    },
  },
};
