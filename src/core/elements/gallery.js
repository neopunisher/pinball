// Shooting gallery: a row of figures that a motor carries to and fro along a slot in the playfield. They are light and stand
// on hinges: a ball knocks one over and loses little speed, and one that lies down is out of the way.
//   { id, a: [x, y], b: [x, y], count: 4, w: 2.6, speed: 8, figure: 'duck' | 'chick' | 'fish' | 'bottle' | 'target', points: 300, back: 15 }
//     a, b: the ends of the slot. The figures stand along it and look down the table, so it has to run more or less across.
//     w: width of a figure. speed: cm/s (0 = they stand still, in the middle of the slot). points: for each; the last one of the row pays as much again as all of them together.
//     back: seconds until one stands up again, but not under a ball. When all are down they stand up together after a moment,
//     and also when a new ball comes
// A ball that leans on a figure for a moment topples it too. Switched off, they all lie down and the motor rests;
// ph.setPart(id, true) stands them all up.
// Events: 'gallery' { ball, n, left }  figure n (1.. from a) was knocked over, and so many still stand       'gallery:clear' {}  the last one fell
import { above } from './captives.js';

export const HIGH = 3.5; // cm: how tall they are
export const DEPTH = 1.4; // and how thick
const MASS = 1 / 3; // of a figure, in balls
export const FIGURES = ['duck', 'chick', 'fish', 'bottle', 'target'];
const FALL = 0.12; // s to fall over by itself: a ball lays it flat as fast as it goes,
const RISE = 0.25; // to stand up,
const TURN = 0.4; // and to turn round at the end of the slot
const HARD = 20; // cm/s: a hit that topples one,
const LEAN = 0.15; // s: or a ball that leans on it for about so long
const AGAIN = 1.2; // s until they stand up again when all are down

/** How the row fits between a and b: gaps wide enough for a ball if there is room, and a good way to travel. */
function row({ a, b, count, w, speed }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const turn = (speed * TURN) / Math.PI; // how far they go on while they turn round
  const spare = len - count * w;
  const gap = count > 1 ? Math.max(0.6, Math.min(3.2, (spare - 6) / (count - 1))) : 0;
  const travel = spare - gap * (count - 1);
  return { len, turn, gap, travel, need: count * w + 0.6 * (count - 1) + Math.max(3, 3 * turn) };
}
const clear = (ph, it, f) => ph.balls.every((b) => b.ride || Math.hypot(b.x - f.x, b.y - f.y) > it.cfg.w / 2 + b.r + 0.1);

function topple(ph, it, f, b) {
  f.down = true;
  f.push = 0;
  f.t = it.cfg.back;
  f.way = (b.y - f.y) * it.tx - (b.x - f.x) * it.ty > 0 ? -1 : 1; // away from the ball
  f.rate = Math.max(1 / FALL, Math.abs(b.vy * it.tx - b.vx * it.ty) / (0.5 * Math.PI * b.r)); // it is hit that high above its hinge
  let left = 0;
  for (const q of it.figs) if (!q.down) left++;
  ph.tell(it, 'gallery', { ball: b, n: f.n, left, x: f.x, y: f.y });
  if (left) return;
  for (const q of it.figs) q.t = AGAIN;
  ph.tell(it, 'gallery:clear', { x: f.x, y: f.y });
}

export default {
  list: 'gallery',
  defaults: { count: 4, w: 2.6, speed: 8, figure: 'duck', points: 300, back: 15 },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (![c.a, c.b].every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return ['needs a and b, the ends of its slot, like "a": [14, 80], "b": [40, 80]'];
    const err = [];
    if (!(c.count >= 1 && c.count <= 8 && Number.isInteger(c.count))) err.push('count must be 1 to 8');
    if (!(c.w >= 1.6 && c.w <= 6)) err.push('w must be between 1.6 and 6');
    if (!(c.speed >= 0)) err.push('speed must be 0 or more');
    if (!(c.back >= 0)) err.push('back must be 0 or more');
    if (!FIGURES.includes(c.figure)) err.push(`figure "${c.figure}" is not known: use ${FIGURES.map((f) => `"${f}"`).join(', ')}`);
    if (Math.abs(c.b[1] - c.a[1]) > Math.abs(c.b[0] - c.a[0])) err.push('its slot is too steep, the figures would stand one behind the other: let it run across the table');
    if ([c.a, c.b].some(([x, y]) => x < 0 || x > L.width || y < 0 || y > L.length)) err.push('its slot ends off the table');
    const { len, need } = row(c);
    if (len < need) err.push(`its slot is ${len.toFixed(0)} cm long, but ${c.count} figures that wide need ${Math.ceil(need)}`);
    return err;
  },
  build(ph, it) {
    const { a, b, count, w, speed } = it.cfg;
    const { len, turn, gap, travel } = row(it.cfg);
    const tx = (b[0] - a[0]) / len;
    const ty = (b[1] - a[1]) / len;
    const place = (i) => { const s = w / 2 + i * (w + gap); return { s, x: a[0] + s * tx, y: a[1] + s * ty }; };
    // p: how far the row has moved along the slot, v: its speed, yaw: the way they look along it, 0 = to b, pi = to a
    return {
      tx, ty, turn, travel, p: speed ? 0 : travel / 2, v: 0, yaw: 0, dir: 1, run: 0,
      half: Math.max(0, w / 2 - DEPTH / 2), // of the line round which a figure is DEPTH thick
      figs: Array.from({ length: count }, (_, i) => ({ n: i + 1, ...place(i), up: it.on ? 1 : 0, down: !it.on, t: it.on ? 0 : Infinity, push: 0, way: 1, rate: 1 / FALL })),
    };
  },
  set(ph, it, on) {
    it.on = !!on;
    for (const f of it.figs) {
      if (on) f.t = 0;
      else { f.down = true; f.t = Infinity; f.rate = 1 / FALL; }
    }
  },
  fresh(ph, it) {
    if (it.on) for (const f of it.figs) f.t = 0;
  },
  step(ph, it, h) {
    const { a, speed } = it.cfg;
    // near an end they turn round, and with that the row slows down, stops and goes back
    if (it.dir > 0 ? it.p > it.travel - it.turn : it.p < it.turn) it.dir = -it.dir;
    it.run += Math.max(-h / 0.3, Math.min(h / 0.3, (it.on ? 1 : 0) - it.run));
    const spin = (it.dir > 0 ? -1 : 1) * (Math.PI / TURN) * it.run;
    it.yaw = Math.max(0, Math.min(Math.PI, it.yaw + spin * h));
    it.v = speed * it.run * Math.cos(it.yaw);
    it.p += it.v * h;
    for (const f of it.figs) {
      f.x = a[0] + (f.s + it.p) * it.tx;
      f.y = a[1] + (f.s + it.p) * it.ty;
      f.push *= 1 - h / LEAN;
      if (f.down) {
        f.up = Math.max(0, f.up - h * f.rate);
        f.t -= h;
        if (f.t <= 0 && clear(ph, it, f)) f.down = false;
      } else f.up = Math.min(1, f.up + h / RISE);
    }
  },
  ground(ph, it, b) { // one that comes down on a figure topples it
    if (!above(b, HIGH) || b.z - b.r > HIGH + 0.3 || b.vz > 0) return;
    for (const f of it.figs) if (!f.down && Math.hypot(b.x - f.x, b.y - f.y) < it.cfg.w / 2 + 0.5 * b.r) topple(ph, it, f, b);
  },
  collide(ph, it, b) {
    const dx = b.x - it.cfg.a[0];
    const dy = b.y - it.cfg.a[1];
    const across = dy * it.tx - dx * it.ty;
    if (Math.abs(across) > it.cfg.w / 2 + b.r || above(b, HIGH)) return;
    const s = dx * it.tx + dy * it.ty - it.p;
    const c = Math.cos(it.yaw);
    const sn = Math.sin(it.yaw);
    for (const f of it.figs) {
      if (f.down || Math.abs(s - f.s) > it.cfg.w / 2 + b.r) continue;
      const q = Math.max(-it.half, Math.min(it.half, (s - f.s) * c + across * sn));
      const sp = ph.round(b, f.x + q * (c * it.tx - sn * it.ty), f.y + q * (c * it.ty + sn * it.tx), DEPTH / 2, ph.mats.plastic, it.v * it.tx, it.v * it.ty, MASS / (b.m + MASS));
      if (sp <= 0) continue;
      ph.impact(b, 'wall', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
      f.push += Math.max(ph.blow(b, sp), (2 * HARD * ph.h) / LEAN);
      if (f.push > HARD) topple(ph, it, f, b);
    }
  },
  hum: (it) => (it.v ? it.run * 0.12 : 0),
  sound: {
    gallery: (e, play, pan) => play('gallery', { figure: e.item.cfg.figure, note: e.item.cfg.count - e.left, pan: pan(e.x) }),
    'gallery:clear': (e, play, pan) => play('galleryClear', { pan: pan(e.x) }),
  },
  voices: {
    // struck tin (glass, for a bottle), one note higher for each that has fallen, and the figure slaps down flat
    gallery: (a, p) => {
      const f = a.note((p.note ?? 1) + 2, 2);
      if (p.figure === 'bottle') a.bell({ f: f * 1.5, gain: 0.1, dur: 0.35, ratios: [1, 2.32, 4.25, 6.63] });
      else a.ring({ f, gain: 0.1, dur: 0.3, ratios: [1, 1.59, 2.65, 3.9] });
      a.noise({ f: 3800, q: 1.5, dur: 0.014, gain: 0.35 });
      a.noise({ type: 'lowpass', f: 850, dur: 0.05, gain: 0.35, t: 0.07, body: 0.8 });
      a.tone({ f: 140, f2: 85, dur: 0.08, gain: 0.25, t: 0.07, body: 0.8 });
    },
    // the fairground bell for a full row
    galleryClear: (a) => {
      for (let i = 0; i < 6; i++) a.bell({ f: a.chord(4, 1), gain: 0.08, dur: 0.5, t: 0.14 + i * 0.085, ratios: [1, 2.4, 3.9, 5.6] });
      a.ring({ f: a.chord(6, 1), gain: 0.05, dur: 0.9, t: 0.68 });
    },
  },
  score: {
    gallery: (e) => e.item.cfg.points,
    'gallery:clear': (e) => ({ points: e.item.cfg.points * e.item.cfg.count, say: 'ALL DOWN' }),
  },
};
