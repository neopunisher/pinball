// Ski jump: a wedge that the ball runs up and flies off. A basket behind it catches a ball that comes in at the right height.
//   { id, x, y, angleDeg: 90, w: 5, len: 6, h: 2.2, points: 500, basket: { x, y, r: 2.8, z: 3, points: 5000 }, to: 'ramp id' }
//     x, y: the middle of its low edge. angleDeg: the way it is taken. h: the height of its lip
//     basket (optional): a hoop at height z, and behind it a board that stops the ball so that it drops into the hoop
//     to: the ride that the basket feeds, which begins right under it. Without it, the ball falls through onto the playfield
//     on: true   with every new ball it is again as the table says
// Off, it lies flat in the playfield. Straight up the table a ball needs some 70 cm/s to get over the usual 2.2 cm (55 over
// 1 cm, 85 over 3 cm). From 200 cm/s it flies 25 cm, from 280 some 48: a basket 25 cm behind the lip takes 210 to 340.
// Events: 'jump' { ball, dist, secs }  it has landed       'basket' { ball }
import { bump, inBowl, least, rests, solid, stands, within } from './bowls.js';

const POINT = 0.18; // a lip that lies level across the table comes to a blunt point, this much of its width long, or balls would come to rest behind it
const HAIR = 0.01; // cm: the point is this far off the middle, where a ball could balance
const RISE = 0.3; // s: to come up or go down
const FAR = 4; // cm: less is falling off, not a jump
export const WIRE = 0.15; // cm: the hoop is made of wire this thick (its radius)
const BOARD = { e: 0.05, fade: 0, mu: 0.05 }; // it hangs in soft springs that swallow the blow, or every ball would bounce back over the hoop
export const HIGH = 6; // cm: how far the board reaches up above the hoop
export const POLE = 0.4; // cm: radius of the pole that carries it

/** The basket: its hoop, the board behind it from a to b, and the pole p that carries both. */
function hoop(c) {
  if (!c.basket) return null;
  const k = { ...c.basket, r: c.basket.r ?? 2.8, z: c.basket.z ?? 3 };
  const [cos, sin, back, half] = [Math.cos(c.angle), Math.sin(c.angle), k.r + 0.4, k.r + 1];
  return {
    ...k,
    ax: k.x + cos * back - sin * half, ay: k.y + sin * back + cos * half,
    bx: k.x + cos * back + sin * half, by: k.y + sin * back - cos * half,
    px: k.x + cos * (back + 0.6), py: k.y + sin * (back + 0.6),
  };
}
/** Its outline seen from above, in cm along the way it is taken and to the left of that. The first side is the low one. */
export const outline = ({ w, len, angle }) => [[0, w / 2], [0, -w / 2], [len, -w / 2], [len + (Math.sin(angle) > 0.985 ? POINT * w : 0), HAIR], [len, w / 2]];

const USUAL = { angle: Math.PI / 2, w: 5, len: 6, h: 2.2, on: true };
/** What stands under its basket: the pole, and the tube if it leads on. */
const legs = (c, k) => [solid([k.px, k.py], undefined, POLE, c.id), ...(c.to ? [solid([k.x, k.y], undefined, k.r + WIRE, c.id)] : [])];
stands.push((L) => (L.jumps || []).filter((d) => d.basket).flatMap((d) => legs(d, hoop({ ...USUAL, ...d }))));

export default {
  list: 'jumps',
  defaults: USUAL,
  check(d, L) {
    const c = { ...this.defaults, ...d };
    const r = L.ballRadius;
    if (![c.x, c.y, c.angle].every(Number.isFinite)) return ['needs x and y, and angleDeg must be a number'];
    const err = within(c, { w: [2 * r + 0.5, 14], len: [1.5, 14] });
    if (!(c.h > 0 && c.h <= 0.6 * c.len)) err.push('too steep, a ball would bounce off it: h at most 0.6 × len');
    const k = hoop(c);
    const way = L.ramps.find((w) => w.id === c.to);
    if (c.to && !way) err.push(`its basket leads to unknown ramp "${c.to}"`);
    if (c.to && !k) err.push('"to" is where its basket leads: it needs a basket');
    if (k && ![k.x, k.y, k.r, k.z, k.points ?? 0].every(Number.isFinite)) err.push('its basket needs x and y, and r, z and points must be numbers');
    if (err.length) return err;
    const [cos, sin] = [Math.cos(c.angle), Math.sin(c.angle)];
    const at = (u, v) => [c.x + u * cos - v * sin, c.y + u * sin + v * cos];
    // a side that faces straight up the table is a shelf: what rolls down against it stays there
    if (outline(c).some(([u, v], i, p) => {
      const [u1, v1] = p[(i + 1) % p.length];
      return ((v1 - v) * sin + (u - u1) * cos) / Math.hypot(u1 - u, v1 - v) > 0.997;
    })) err.push('one of its sides lies level across the table and a ball would come to rest on it: turn angleDeg by 5 or more');
    // and between it and a wall one can come to rest as well. Its sides rise from nothing: the lower they are, the less they stick out for a ball
    const reach = (h) => (h < r ? Math.sqrt(r * r - ((r - h) * (r - h))) - r : 0);
    const own = [];
    for (let i = 0; i < 6; i++) for (const v of [-c.w / 2, c.w / 2]) own.push(solid(at((c.len * i) / 6, v), at((c.len * (i + 1)) / 6, v), reach((c.h * (i + 0.5)) / 6)));
    for (const v of [-c.w / 2, c.w / 2]) own.push(solid(at(c.len, v), at(outline(c)[3][0], 0), reach(c.h)));
    if (sin < 0) own.push(solid(at(0, -c.w / 2), at(0, c.w / 2), 0.1 - r)); // taken down the table, its slope stops a slow ball
    if (k) {
      const u = (k.x - c.x) * cos + (k.y - c.y) * sin;
      const v = (k.y - c.y) * cos - (k.x - c.x) * sin;
      if (Math.abs(v) > c.w / 2 - 1 || u < c.len + k.r + 5) err.push(`its basket must be in line with the jump, ${least(k.r + 5, 0)} cm or more behind the lip`);
      if (!(k.r > r + WIRE + 0.299)) err.push(`the ball does not fit through its basket: r at least ${least(r + WIRE + 0.3)}`);
      if (!(k.z > 2 * r + WIRE + 0.049)) err.push(`a ball on the playfield would run into its basket: z at least ${least(2 * r + WIRE + 0.05)}`);
      if (!(k.z <= 5)) err.push('its basket is too high to be reached under the glass: z at most 5');
      const [x, y, z = 0] = way?.path?.[0] || [k.x, k.y];
      if (way && (Math.hypot(x - k.x, y - k.y) > 1 || z > k.z - 1)) err.push(`"${c.to}" must begin right under its basket`);
      own.push(...legs(c, k));
    }
    err.push(...inBowl(L, [...outline(c).map(([u, v], i, p) => solid(at(u, v), at(...p[(i + 1) % p.length]))), ...(k ? legs(c, k) : [])]));
    const wall = rests(L, own);
    if (wall) err.push(`a ball could come to rest between it and "${wall}": leave ${least(2 * r + 0.1)} cm or more between them`);
    return err;
  },
  cut: ({ cfg, basket: k }) => (cfg.to ? { x: k.x, y: k.y, r: k.r } : null),
  build(ph, { cfg: c, on }) {
    const p = outline(c);
    const sides = p.map(([u, v], i) => {
      const [u1, v1] = p[(i + 1) % p.length];
      const l = Math.hypot(u1 - u, v1 - v);
      return { u, v, l, tu: (u1 - u) / l, tv: (v1 - v) / l, nu: (v1 - v) / l, nv: (u - u1) / l }; // n points out
    });
    const cos = Math.cos(c.angle);
    const sin = Math.sin(c.angle);
    return { sides, cos, sin, basket: hoop(c), tip: p[3][0], level: on ? 1 : 0, climbing: [], flying: [], above: [], scoredT: -9 };
  },
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  step(ph, it, h) {
    it.level += Math.max(-h / RISE, Math.min(h / RISE, (it.on ? 1 : 0) - it.level));
    for (const list of [it.climbing, it.above]) for (let i = list.length - 1; i >= 0; i--) if (!list[i].alive || list[i].ride || list[i].held) list.splice(i, 1);
    for (let i = it.flying.length - 1; i >= 0; i--) if (!it.flying[i].b.alive || it.flying[i].b.ride || it.flying[i].b.held) it.flying.splice(i, 1);
  },
  ground(ph, it, b, g) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const u = dx * it.cos + dy * it.sin;
    const v = dy * it.cos - dx * it.sin;
    if (u < -1 || u > it.tip || Math.abs(v) > c.w / 2 || !it.level) return;
    const s = (it.level * c.h) / c.len;
    const lean = Math.sqrt(1 + s * s);
    const ahead = (b.r * s) / lean; // the ball touches the slope this much ahead of its middle
    let over = null;
    let deep = 0;
    for (let i = 2; i < 4; i++) { // the two halves of the lip
      const e = it.sides[i];
      const d = (e.u - u) * e.nu + (e.v - v) * e.nv;
      if (d < 0) return;
      if (d < ahead * e.nu && (!over || d < deep)) { over = e; deep = d; }
    }
    let z = s * u + b.r * (lean - 1);
    let su = s;
    let sv = 0;
    if (over) { // it pivots over the edge
      const w = Math.sqrt(b.r * b.r - deep * deep);
      z = s * (u + deep * over.nu) + w - b.r;
      su = s * (1 - over.nu * over.nu) + (deep / w) * over.nu;
      sv = -s * over.nu * over.nv + (deep / w) * over.nv;
    }
    if (z <= 0) return;
    g.z = z;
    g.sx = su * it.cos - sv * it.sin;
    g.sy = su * it.sin + sv * it.cos;
  },
  collide(ph, it, b) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const u = dx * it.cos + dy * it.sin;
    const v = dy * it.cos - dx * it.sin;
    const k = it.basket;
    if (k) hitBasket(ph, it, k, b);
    if (u < 0 || u > it.tip + b.r || Math.abs(v) > c.w / 2 + b.r || b.z - b.r > c.h) return;
    const s = (it.level * c.h) / c.len;
    let outside = false;
    let d = b.r;
    let nu = 0;
    let nv = 0;
    let nz = 0;
    for (let i = 1; i < 5; i++) {
      const e = it.sides[i];
      const du = u - e.u;
      const dv = v - e.v;
      if (du * e.nu + dv * e.nv > 0) outside = true;
      // the nearest point of this side: in the wall, or, for a ball that is higher, on its upper edge, which rises with the wedge
      const rise = s * e.tu;
      const high = b.z - s * e.u;
      const along = du * e.tu + dv * e.tv;
      let t = Math.max(0, Math.min(e.l, along));
      if (high > rise * t) t = Math.max(0, Math.min(e.l, (along + high * rise) / (1 + rise * rise)));
      const up = Math.max(0, high - rise * t);
      const q = Math.hypot(du - e.tu * t, dv - e.tv * t, up);
      if (q < d) { d = q; nu = du - e.tu * t; nv = dv - e.tv * t; nz = up; }
    }
    if (outside && d < b.r && d > 1e-9) bump(ph, it, b, (nu * it.cos - nv * it.sin) / d, (nu * it.sin + nv * it.cos) / d, nz / d, b.r - d);
  },
  sense(ph, it, b) {
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const u = dx * it.cos + dy * it.sin;
    const v = dy * it.cos - dx * it.sin;
    const up = b.z - b.r - ph.gnd.z;
    for (let i = it.flying.length - 1; i >= 0; i--) { // before one that takes off is added: it still counts as touching the lip
      const f = it.flying[i];
      if (f.b !== b || up > 1e-6) continue;
      it.flying.splice(i, 1);
      const dist = Math.hypot(b.x - f.x, b.y - f.y);
      if (dist > FAR) ph.tell(it, 'jump', { ball: b, dist, secs: ph.time - f.t, x: b.x, y: b.y });
    }
    const was = it.climbing.indexOf(b);
    const on = u > 0 && u < it.tip && Math.abs(v) < c.w / 2 && ph.gnd.z > 0;
    if (was < 0 && on && up < 0.05) it.climbing.push(b);
    else if (was >= 0 && !on) {
      it.climbing.splice(was, 1);
      if (u > c.len) it.flying.push({ b, x: b.x, y: b.y, t: ph.time });
    }
    const k = it.basket;
    if (!k) return false;
    const off = (b.x - k.x) * (b.x - k.x) + (b.y - k.y) * (b.y - k.y) < k.r * k.r;
    const over = it.above.indexOf(b);
    if (off && b.z > k.z) { if (over < 0) it.above.push(b); return false; }
    if (over < 0) return false;
    it.above.splice(over, 1);
    if (!off) return false;
    it.scoredT = ph.time;
    ph.tell(it, 'basket', { ball: b, x: k.x, y: k.y });
    if (!c.to) return false;
    const { z, vz } = b;
    ph.grab(it, b, b.x, b.y);
    b.z = z;
    b.vz = vz;
    return true;
  },
  // down the tube under the hoop, into the ride
  held(ph, it, b, h) {
    const k = it.basket;
    const rd = ph.rides.find((r) => r.def.id === it.cfg.to);
    b.x += (k.x - b.x) * 20 * h;
    b.y += (k.y - b.y) * 20 * h;
    b.vz -= Math.abs(ph.down) * h; // even when gravity is upside down
    b.z += b.vz * h;
    if (b.z > rd.path.pts[0][2] + b.r) return;
    ph.letGo(b);
    ph.enterRide(b, rd, 0, rd.def.speed || 80);
  },
  score: {
    jump: (e) => ({ points: e.def.points ?? 500, bonus: 50 }),
    basket: (e) => ({ points: e.def.basket.points ?? 5000, bonus: 250, say: 'BASKET' }),
  },
  sound: {
    jump: (e, play, pan) => play('jump', { secs: e.secs, pan: pan(e.x) }),
    basket: (e, play, pan) => play('basket', { pan: pan(e.x) }),
  },
  voices: {
    // it comes down hard on the wood, and behind it the plate of the jump still rattles
    jump: (a, p) => {
      const k = Math.min(1, 0.4 + 3 * (p.secs ?? 0.15));
      a.tone({ f: 128, f2: 58, dur: 0.18, gain: 0.2 * k, body: 0.5 });
      a.tone({ type: 'triangle', f: 350, f2: 200, dur: 0.09, gain: 0.55 * k, body: 0.8 });
      a.noise({ f: 900, q: 0.6, dur: 0.05, gain: 0.6 * k, body: 0.5 });
      for (const t of [0.04, 0.09, 0.13]) {
        a.noise({ f: 1900, q: 6, dur: 0.035, gain: 0.25 * k * (1 - 4 * t), t });
        a.ring({ f: 1150, dur: 0.12, gain: 0.05 * k * (1 - 4 * t), t });
      }
    },
    // swish through the net, and the hoop hums
    basket: (a) => {
      a.noise({ f: 4300, f2: 1700, q: 0.9, dur: 0.26, a: 0.04, gain: 0.22 });
      a.noise({ f: 2600, q: 2, dur: 0.06, gain: 0.1, t: 0.17 });
      a.ring({ f: 640, gain: 0.07, dur: 0.6, ratios: [1, 1.61, 2.32, 3.1] });
    },
  },
};

function hitBasket(ph, it, k, b) {
  const dx = b.x - k.x;
  const dy = b.y - k.y;
  const q = Math.hypot(dx, dy);
  if (q > k.r + 6) return;
  const gap = q - k.r;
  const up = b.z - k.z;
  const d = Math.hypot(gap, up);
  if (d < b.r + WIRE && q > 1e-6) bump(ph, it, b, (dx / q) * (gap / d), (dy / q) * (gap / d), up / d, b.r + WIRE - d);
  if (up > HIGH + b.r) return;
  const t = Math.max(0, Math.min(1, ((b.x - k.ax) * (k.bx - k.ax) + (b.y - k.ay) * (k.by - k.ay)) / (4 * ((k.r + 1) * (k.r + 1)))));
  const ex = b.x - k.ax - t * (k.bx - k.ax);
  const ey = b.y - k.ay - t * (k.by - k.ay);
  const ez = up - Math.max(-0.3, Math.min(HIGH, up)); // the board begins just below the hoop
  const e = Math.hypot(ex, ey, ez) || 1;
  if (e < b.r) bump(ph, it, b, ex / e, ey / e, ez / e, b.r - e, BOARD);
  const post = it.cfg.to && up < 0 && gap > 0 ? ph.round(b, k.x, k.y, k.r + WIRE, ph.mats.metal) : -1;
  const sp = Math.max(post, ph.round(b, k.px, k.py, POLE, ph.mats.metal));
  if (sp > 0) ph.impact(b, 'post', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
}
