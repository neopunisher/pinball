// Zone: a patch of the playfield where something else pulls, pushes or slides the ball.
//   { id, kind, x, y, r } round, or { id, kind, pts: [[x, y], ...] } any convex shape, going anticlockwise
//     kind 'ice'   no grip: shots keep their speed and a spinning ball does not bite   { mu: 0.01 }   (wood has 0.16)
//     kind 'belt'  a conveyor: its ribs bring the ball to the belt's own speed          { angleDeg, speed: 60, colors: ['#333', '#fc3'] }
//                    colors: of the band and of the arrows on it, else black and the machine's own
//     kind 'wind'  a fan that blows along a line of arrows                              { angleDeg, force: 260, gust: 0 }
//                    force: cm/s² (the slope pulls with 120). gust: 0 steady, 1 it dies away to nothing between blows.
//                    The fan is sunk into the wood where the air comes from, with its rim up to 5.8 cm wide: no lamps there
//     kind 'mud'   slows the ball down                                                  { drag: 2.5 }
//     kind 'hill'  a round bump (h above 0) or dip (below 0), round zones only          { h: 1 }
//                    a dip has to be so shallow that the ball still rolls out of it: about 0.07 × r. Above two hills that
//                    run into each other a ball would come to rest: keep them clear of each other
//     on: true     with every new ball it is again as the table says
// A belt or a wind that has pushed at balls for some 4 s takes a short rest, or one that blows uphill could keep a ball for good.
// Events: 'zone' { phase: 'enter' | 'leave', kind, ball }
import { inBowl, least, most, points, rests, solid, within } from './bowls.js';

const KINDS = ['ice', 'belt', 'wind', 'mud', 'hill'];
const RIBS = 3; // 1/s: how fast the ribs of a belt bring the ball to its speed
const HIGH = 5; // cm: how far up the wind is felt
export const SOFT = 1.5; // cm: the wind dies away over this much at the rim of its patch
const SLACK = 0.6; // cm: a ball has left once it is this far outside, so that one on the line does not come and go
const RISE = 0.4; // s: to come on, and to die down
const BUSY = 4; // s: a belt or a wind rests after so long
const REST = 1.5;

/** How far inside the outline a point is. Below 0: outside. */
export function depth(it, x, y) {
  if (!it.edges) return it.cfg.r - Math.hypot(x - it.cx, y - it.cy);
  let deep = Infinity;
  for (const e of it.edges) deep = Math.min(deep, (x - e.x) * e.nx + (y - e.y) * e.ny);
  return deep;
}

/** The fan of a wind: sunk into the table on the side the air comes from. */
export function fan(it) {
  const deep = (back) => depth(it, it.cx - it.tx * back, it.cy - it.ty * back);
  const r = Math.min(2.2, 0.6 * deep(0));
  let back = 0;
  while (deep(back) > r + 1) back += 0.1;
  return { x: it.cx - it.tx * back, y: it.cy - it.ty * back, r };
}

function visit(ph, it, b, phase) {
  if (phase === 'enter') it.visits.push(b);
  else it.visits.splice(it.visits.indexOf(b), 1);
  ph.tell(it, 'zone', { phase, kind: it.cfg.kind, ball: b, x: b.x, y: b.y });
}

export default {
  list: 'zones',
  defaults: { mu: 0.01, speed: 60, force: 260, gust: 0, drag: 2.5, h: 1, on: true },
  types: { list: 'colors' },
  check(d, L) {
    const err = within({ ...this.defaults, ...d }, { mu: [0, 1], speed: [0, 300], force: [0, 1000], gust: [0, 1], drag: [0, 20] });
    const num = Number.isFinite;
    const round = num(d.x) && num(d.y) && num(d.r);
    if (!KINDS.includes(d.kind)) err.push(`kind must be one of ${KINDS.join(', ')}`);
    if (d.pts == null ? !round : !points(d.pts, 3) || d.r != null) return [...err, 'needs either x, y and r, or at least three pts'];
    if (round && !(d.r >= 1 && d.r <= L.width / 2)) return [...err, `r must be between 1 and ${L.width / 2}`];
    if (d.pts?.some(([x, y]) => !(x >= -2 && x <= L.width + 2 && y >= -2 && y <= L.length + 2))) return [...err, 'its pts must lie on the table'];
    if (d.pts?.some(([x, y], i, p) => {
      const [x1, y1] = p[(i + 1) % p.length];
      const [x2, y2] = p[(i + 2) % p.length];
      return !((x1 - x) * (y2 - y1) - (y1 - y) * (x2 - x1) > 0);
    })) err.push('its pts must go round anticlockwise and never turn right: a convex shape');
    if ((d.kind === 'belt' || d.kind === 'wind') && !num(d.angle)) err.push('needs angleDeg, the way it pushes');
    const all = round ? [solid([d.x, d.y], undefined, d.r)] : d.pts.flatMap((p) => d.pts.map((q) => solid(p, q)));
    const f = d.kind === 'wind' && fan({ ...this.build(null, { cfg: d }), cfg: d }); // a wind blows over a bowl, but its fan needs wood around it
    err.push(...inBowl(L, f ? [solid([f.x, f.y], undefined, f.r)] : all));
    if (d.kind === 'hill') {
      if (!round) return [...err, 'a hill is round: it needs x, y and r'];
      const h = d.h ?? 1;
      if (!num(h)) return [...err, 'h must be a number'];
      const steep = (Math.PI * h) / (2 * d.r); // where it is steepest, halfway up
      const slope = Math.tan((L.tiltDeg * Math.PI) / 180);
      if (!(steep <= 0.6)) err.push(`too steep: at most h = ${most((1.2 * d.r) / Math.PI)} for this r`);
      if (-steep > 0.9 * slope) err.push(`a ball would come to rest in a dip this deep: at least h = ${least((-1.8 * d.r * slope) / Math.PI, 2)} for this r`);
      const next = L.zones?.find((z) => z !== d && z.kind === 'hill' && Math.hypot(z.x - d.x, z.y - d.y) < z.r + d.r - 0.001);
      if (next) err.push(`a ball would come to rest above it and "${next.id}": keep their middles at least ${least(next.r + d.r)} cm apart`);
      if (err.length) return err;
      const start = [];
      for (let q = d.r / 6; q < d.r; q += d.r / 6) for (let a = 0.1; a < 6.2; a += 0.4) start.push([d.x + q * Math.cos(a), d.y + q * Math.sin(a)]);
      const wall = rests(L, [], start, (p) => {
        const q = Math.hypot(p.x - d.x, p.y - d.y);
        const s = q < d.r && q > 0 ? (steep * Math.sin((Math.PI * q) / d.r)) / q : 0;
        const [gx, gy] = [s * (p.x - d.x), s * (p.y - d.y) - slope];
        const l = Math.hypot(gx, gy) || 1;
        return [gx / l, gy / l];
      });
      if (wall) err.push(`a ball would come to rest between it and "${wall}": keep it away from what stands in the ball's way there`);
    }
    return err;
  },
  build(ph, { cfg: c, on }) {
    const n = c.pts?.length;
    const cx = n ? c.pts.reduce((s, p) => s + p[0], 0) / n : c.x;
    const cy = n ? c.pts.reduce((s, p) => s + p[1], 0) / n : c.y;
    const edges = c.pts?.map(([x, y], i) => {
      const [x1, y1] = c.pts[(i + 1) % n];
      const l = Math.hypot(x1 - x, y1 - y);
      return { x, y, nx: (y - y1) / l, ny: (x1 - x) / l }; // the normal points into the patch
    });
    const far = SLACK + (n ? Math.max(...c.pts.map(([x, y]) => Math.hypot(x - cx, y - cy))) : c.r);
    // level: how much of it is there, 0..1. run: how far the belt or the air has moved on (cm)
    return { cx, cy, edges, far2: far * far, tx: Math.cos(c.angle ?? 0), ty: Math.sin(c.angle ?? 0), level: on ? 1 : 0, run: 0, blow: 1, aim: 1, gustT: 0, visits: [], busy: 0, rest: 0 };
  },
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  cut: (it) => (it.cfg.kind === 'wind' ? fan(it) : it.cfg.kind === 'hill' && it.cfg.h < 0 ? { x: it.cx, y: it.cy, r: it.cfg.r } : null),
  step(ph, it, h) {
    const c = it.cfg;
    for (let i = it.visits.length - 1; i >= 0; i--) {
      const b = it.visits[i];
      if (!b.alive || b.ride || b.held) visit(ph, it, b, 'leave');
    }
    if (c.kind === 'belt' || c.kind === 'wind') {
      it.busy = Math.max(0, it.busy + (it.visits.length ? h : -h / 4));
      if (it.busy > BUSY) { it.rest = ph.time + REST; it.busy = 0; }
    }
    const want = it.on && ph.time >= it.rest ? 1 : 0;
    it.level += Math.max(-h / RISE, Math.min(h / RISE, want - it.level));
    if (c.gust > 0) {
      if (ph.time >= it.gustT) { it.aim = 1 - c.gust * ph.rand(); it.gustT = ph.time + 0.3 + 1.2 * ph.rand(); }
      it.blow += (it.aim - it.blow) * 5 * h;
    }
    it.run += (c.kind === 'belt' ? c.speed : 0.25 * c.force * it.blow) * it.level * h;
  },
  ground(ph, it, b, g) {
    const dx = b.x - it.cx;
    const dy = b.y - it.cy;
    const was = it.visits.includes(b);
    const deep = dx * dx + dy * dy < it.far2 ? depth(it, b.x, b.y) : -99;
    if (deep < -SLACK && !was) return;
    const { kind, r, h, mu, drag, speed, force } = it.cfg;
    const k = it.level;
    if (kind === 'hill' && deep > 0) {
      const off = dx + 1e-4; // a hair out of the true middle, where a ball could balance
      const q = Math.hypot(off, dy);
      const a = (Math.PI * q) / r;
      const s = (-k * h * Math.PI * Math.sin(a)) / (2 * r * q);
      g.z += (k * h * (1 + Math.cos(a))) / 2; // something else may lift the wood here as well
      g.sx += s * off;
      g.sy += s * dy;
    }
    const up = b.z - b.r - g.z;
    if (was ? deep < -SLACK || !it.on : it.on && deep > 0 && up < (kind === 'wind' ? HIGH : 0.3)) visit(ph, it, b, was ? 'leave' : 'enter');
    if (deep <= 0 || k <= 0) return;
    if (kind === 'ice') g.mu += (mu - g.mu) * k;
    else if (kind === 'mud') { if (up < 0.1) g.drag += drag * k; }
    else if (kind === 'belt') {
      g.vx = it.tx * speed * k;
      g.vy = it.ty * speed * k;
      g.mu += (ph.mats.rubber.mu - g.mu) * k;
      if (up < 0.1) { // rolling resistance, against the belt and not against the table
        g.drag += RIBS * k;
        g.ax += RIBS * k * g.vx;
        g.ay += RIBS * k * g.vy;
      }
    } else if (kind === 'wind' && up < HIGH && b.z > 0) { // in a bowl it is out of the wind
      const f = force * it.blow * k * Math.min(1, deep / SOFT);
      g.ax += it.tx * f;
      g.ay += it.ty * f;
    }
  },
  hum: (it) => (it.cfg.kind === 'belt' ? 0.2 : it.cfg.kind === 'wind' ? 0.3 * it.blow : 0) * it.level,
  sound: { zone: (e, play, pan) => play(`zone${e.kind[0].toUpperCase()}${e.kind.slice(1)}`, { out: e.phase === 'leave', pan: pan(e.x) }) },
  voices: {
    // thin ice: a glassy shimmer over a hiss
    zoneIce: (a, p) => {
      const k = p.out ? 0.5 : 1;
      a.noise({ type: 'highpass', f: 5200, f2: 7500, dur: 0.24, a: 0.03, gain: 0.06 * k });
      a.ring({ f: p.out ? 2800 : 3500, dur: 0.5, gain: 0.04 * k, ratios: [1, 1.5, 2.24, 2.9] });
    },
    // rubber on steel, then it rattles over the slats
    zoneBelt: (a, p) => {
      const k = p.out ? 0.6 : 1;
      a.noise({ f: 650, f2: p.out ? 400 : 1100, q: 1.4, dur: 0.14, a: 0.015, gain: 0.3 * k });
      for (let i = 0; i < 4; i++) a.noise({ f: 1700, q: 3, dur: 0.014, gain: 0.45 * k, t: 0.03 + i * 0.035, body: 0.4 });
    },
    // it blows in the ball's face, or dies away behind it
    zoneWind: (a, p) => a.noise({ f: p.out ? 900 : 350, f2: p.out ? 260 : 1100, q: 0.7, dur: 0.55, a: 0.14, gain: p.out ? 0.09 : 0.17 }),
    // squelch, a bubble comes up, and a pop when the ball comes free
    zoneMud: (a, p) => {
      const k = p.out ? 0.6 : 1;
      a.noise({ f: 1500, f2: 240, q: 2.5, dur: 0.22, a: 0.02, gain: 0.45 * k, body: 0.3 });
      a.tone({ f: p.out ? 190 : 110, f2: p.out ? 420 : 330, dur: 0.1, gain: 0.2 * k, t: 0.09 });
      if (p.out) a.tone({ f: 380, f2: 900, dur: 0.04, gain: 0.1, t: 0.17 });
    },
    // hollow wood
    zoneHill: (a, p) => {
      const k = p.out ? 0.6 : 1;
      a.tone({ f: 118, f2: 84, dur: 0.13, gain: 0.1 * k, body: 0.6 });
      a.tone({ type: 'triangle', f: 290, f2: 230, dur: 0.1, gain: 0.22 * k, body: 0.7 });
      a.noise({ f: 700, q: 0.8, dur: 0.05, gain: 0.25 * k });
    },
  },
};
