// Ballots: loose sheets of paper that lie about on the playfield, and the box they belong in. A ball that rolls through them
// whirls them up, the faster the more, and each flutters into the box by itself. The box keeps count; a ball that hits the box
// hands the count in, and the more there are in it the more each of them is worth. Paper is slippery: over a sheet a ball has less grip.
//   { id, x, y, w: 24, h: 8, count: 24, box: [x, y], r: 2.1, pack: 10, again: 6, points: 100 }
//     x, y, w, h: the patch they are strewn over, around its middle. No sheet lies under a wall, a post or a lamp
//     count: how many there are, 4 to 60. box: where the box stands. r: how wide it is, 1.6 to 3
//     pack: every so many counted, it says so. again: seconds after the last one until new ones rain down, 0: only if the rules ask
//     points: for a sheet in a count that is handed in, and as much again for every `pack` that came before it
//     colors: [the box, its trim]
// ph.setPart(id, true, { pour: 12 }) lets so many more rain down, as far as there are any. Off, they are swept off the table.
// A ball that is lost takes the count in the box with it.
// it.sheets: [{ at: 'lie' | 'fall' | 'fly' | 'gone', x, y, z, a (which way it lies), tip (how far it is rolled over), ... }]
// it.inBox: how many are in the box now. it.counted: in all, since this ball came up. it.lying: how many can be had
// Events: 'ballot' { phase: 'sweep', ball, count } so many at once are in the air | { phase: 'count', count: in the box now }
//   | { phase: 'pack', count: full packs since this ball came up } | { phase: 'all' } none is left on the table
//   | { phase: 'pour', count } new ones rain down | { phase: 'cast', ball, count } the box is hit with so many in it | { phase: 'box', ball } it is hit empty
import { least, solid, stands, within } from './bowls.js';
import { away, neighbours, onTable, reach } from './mills.js';

export const BOX = 4.4; // cm: how high the box is
export const SHEET = [1.7, 1.15]; // cm
const TALL = 60;
const RAIN = 26; // cm/s: paper falls as fast as this and no faster
const ROOM = 0.35; // cm more than a ball between the box and whatever stands beside it
const KEEP = 1.1; // cm: a sheet lies this far away from what stands there

const USUAL = { w: 24, h: 8, count: 24, r: 2.1, pack: 10, again: 6, points: 100 };
stands.push((L) => (L.ballots || []).filter((d) => d.box).map((d) => solid(d.box, undefined, d.r ?? USUAL.r, d.id)));

export default {
  list: 'ballots',
  defaults: USUAL,
  types: { list: 'colors', point: 'box' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y, the middle of the patch they lie on'];
    if (!Number.isFinite(c.box?.[0]) || !Number.isFinite(c.box?.[1])) return ['needs box: [x, y], where the box stands'];
    const err = within(c, { w: [4, L.width], h: [3, 60], count: [4, TALL], r: [1.6, 3], pack: [1, 100], again: [0, 60] });
    for (const k of ['count', 'pack']) if (!Number.isInteger(c[k])) err.push(`${k} must be a whole number`);
    if (err.length) return err;
    const [x, y] = c.box;
    if (!onTable(L, x, y, c.r)) return ['its box stands off the table'];
    const near = neighbours(L, d).find((s) => away(s, x, y) < c.r + 2 * L.ballRadius + ROOM - 0.001);
    return near ? [`a ball could be jammed between its box and "${near.id}": leave ${least(c.r + 2 * L.ballRadius + ROOM)} cm between that and the middle of the box`] : [];
  },
  build(ph, it) {
    const { cfg: c, def, on } = it;
    const L = ph.layout;
    const solids = [...neighbours(L, def), solid(c.box, undefined, c.r)];
    const { x, y, w, h } = c;
    // places where a sheet can lie, spread evenly: far from walls, lamps, and a floor that moves
    const spots = [];
    const free = (px, py) => onTable(L, px, py, 1) && px < (L.laneX ?? L.width) - 1 && solids.every((s) => away(s, px, py) > KEEP) && (L.lamps || []).every((l) => Math.hypot(l.x - px, l.y - py) > (l.size || 1) + 0.6)
      && [...(L.seesaws || []), ...(L.discs || []), ...(L.bowls || [])].every((s) => Math.hypot(s.x - px, s.y - py) > (s.r ?? 8) + 0.9);
    for (let i = 0; i < 1500 && spots.length < 160; i++) { // Halton's numbers: scattered, but never in a heap
      const halton = (n, base) => { let [f, r] = [1, 0]; for (let k = n + 1; k > 0; k = Math.floor(k / base)) { f /= base; r += f * (k % base); } return r; };
      const px = x + w * (halton(i, 2) - 0.5);
      const py = y + h * (halton(i, 3) - 0.5);
      if (free(px, py) && spots.every(([a, b]) => Math.hypot(a - px, b - py) > 0.8)) spots.push([px, py]);
    }
    const sheets = Array.from({ length: spots.length ? c.count : 0 }, (_, i) => {
      const [px, py] = spots[i % spots.length];
      return { at: on ? 'lie' : 'gone', x: px, y: py, z: 0.04 + 0.004 * (i % 9), a: i * 2.4, tip: 0, roll: 0, t: 0, T: 1, x0: px, y0: py, z0: 0, vx: 0, vy: 0 };
    });
    return { spots, sheets, inBox: 0, counted: 0, lying: on ? sheets.length : 0, flying: 0, falling: 0, boxT: -9, lidT: -9, goneT: 0, told: !on, next: 0 };
  },
  /** So many more rain down. */
  pour(ph, it, want) {
    let n = 0;
    for (const s of it.sheets) {
      if (n >= want) break;
      if (s.at !== 'gone') continue;
      const [px, py] = it.spots[(it.next += 7) % it.spots.length];
      Object.assign(s, { at: 'fall', x: px, y: py, x0: px + 0.5 * (ph.rand() - 0.5), y0: py + 0.5 * (ph.rand() - 0.5), z: 9 + 8 * ph.rand(), a: 6.28 * ph.rand(), t: 6 * ph.rand(), roll: 3 + 4 * ph.rand() });
      n++;
    }
    it.falling += n;
    it.told = false;
    if (n) ph.tell(it, 'ballot', { phase: 'pour', count: n });
    return n;
  },
  clear(it) {
    for (const s of it.sheets) if (s.at !== 'gone') s.at = 'gone';
    Object.assign(it, { lying: 0, falling: 0, flying: 0, told: true });
  },
  fresh(ph, it) {
    it.inBox = it.counted = 0;
    it.on = it.cfg.on ?? true;
    if (it.on && it.lying + it.falling < it.cfg.count / 2) this.pour(ph, it, it.cfg.count);
  },
  set(ph, it, on, { pour } = {}) {
    const was = it.on;
    it.on = !!on;
    if (!on) this.clear(it);
    else if (pour > 0) this.pour(ph, it, pour);
    else if (!was) this.pour(ph, it, it.cfg.count);
  },
  /** A ball rolls through them. */
  whirl(ph, it, b) {
    const speed = Math.hypot(b.vx, b.vy);
    const wide = b.r + 0.75 + Math.min(1.4, speed / 220);
    let n = 0;
    for (const s of it.sheets) {
      if (s.at !== 'lie') continue;
      const [dx, dy] = [s.x - b.x, s.y - b.y];
      if (dx * dx + dy * dy > wide * wide) continue;
      if (speed < 18) { // too slow to lift one: it is pushed aside, a little
        const d = Math.hypot(dx, dy) || 1;
        if (d < b.r * 0.6) { s.x += (dx / d) * 0.03; s.y += (dy / d) * 0.03; s.a += 0.01; }
        continue;
      }
      const T = 0.55 + 0.35 * ph.rand() + Math.hypot(it.cfg.box[0] - s.x, it.cfg.box[1] - s.y) / 90;
      Object.assign(s, { at: 'fly', t: 0, T, x0: s.x, y0: s.y, z0: s.z, vx: 0.32 * b.vx + 12 * (ph.rand() - 0.5), vy: 0.32 * b.vy + 12 * (ph.rand() - 0.5), roll: (ph.rand() < 0.5 ? -1 : 1) * (7 + 8 * ph.rand()), top: 5 + 5 * ph.rand() });
      n++;
    }
    if (!n) return;
    it.lying -= n;
    it.flying += n;
    const k = Math.max(0.94, 1 - 0.004 * n); // it takes a little of the ball's way
    b.vx *= k;
    b.vy *= k;
    ph.tell(it, 'ballot', { phase: 'sweep', ball: b, count: n, x: b.x, y: b.y });
  },
  step(ph, it, h) {
    const [bx, by] = it.cfg.box;
    if (it.on && it.lying) for (const b of ph.balls) if (!b.ride && !b.held && b.z - b.r < 0.9 && b.y > this.low(it) && b.y < this.high(it)) this.whirl(ph, it, b);
    if (it.flying || it.falling) {
      for (const s of it.sheets) {
        if (s.at === 'fall') {
          s.t += h;
          s.z -= RAIN * (0.75 + 0.25 * Math.sin(5 * s.t)) * h;
          s.a += 1.1 * Math.sin(3 * s.t) * h;
          s.tip = Math.min(1, s.z / 4) * 0.9 * Math.sin(s.roll * s.t);
          s.x = s.x0 + Math.min(1, s.z / 4) * 1.6 * Math.sin(3.1 * s.t);
          s.y = s.y0 + Math.min(1, s.z / 4) * 1.1 * Math.cos(2.3 * s.t);
          if (s.z > 0.05) continue;
          Object.assign(s, { at: 'lie', x: s.x0, y: s.y0, z: 0.04 + 0.004 * (it.sheets.indexOf(s) % 9), tip: 0 });
          it.falling--;
          it.lying++;
        } else if (s.at === 'fly') {
          s.t += h;
          const u = Math.min(1, s.t / s.T);
          const e = u * u * (3 - 2 * u);
          const blown = 0.16 * (1 - u) * s.t; // first the way the ball has blown it, then home
          s.x = s.x0 + (bx - s.x0) * e + s.vx * blown * 4;
          s.y = s.y0 + (by - s.y0) * e + s.vy * blown * 4;
          s.z = s.z0 + (BOX + 0.6 - s.z0) * e + s.top * Math.sin(Math.PI * u) * (1 - 0.4 * u);
          s.a += s.roll * 0.35 * (1 - u) * h;
          s.tip = Math.sin(s.roll * s.t) * (1 - u) + 1.57 * Math.max(0, (u - 0.7) / 0.3); // the last bit on its edge, through the slot
          if (u < 1) continue;
          s.at = 'gone';
          it.flying--;
          it.inBox++;
          it.counted++;
          it.boxT = ph.time;
          ph.tell(it, 'ballot', { phase: 'count', count: it.inBox, x: bx, y: by });
          if (it.counted % it.cfg.pack === 0) ph.tell(it, 'ballot', { phase: 'pack', count: it.counted / it.cfg.pack, x: bx, y: by });
        }
      }
    }
    if (!it.on || it.lying || it.falling || it.flying) return;
    if (!it.told) { it.told = true; it.goneT = ph.time; ph.tell(it, 'ballot', { phase: 'all' }); }
    if (it.cfg.again > 0 && ph.time - it.goneT > it.cfg.again) this.pour(ph, it, it.cfg.count);
  },
  low: (it) => it.cfg.y - it.cfg.h / 2 - 3.5,
  high: (it) => it.cfg.y + it.cfg.h / 2 + 3.5,
  ground(ph, it, b, g) {
    if (!it.lying || b.z - b.r > 0.2 || b.y < this.low(it) || b.y > this.high(it)) return;
    for (const s of it.sheets) if (s.at === 'lie' && Math.abs(s.x - b.x) < 0.7 && Math.abs(s.y - b.y) < 0.6) { g.mu *= 0.45; return; }
  },
  collide(ph, it, b) {
    const [x, y] = it.cfg.box;
    const rb = reach(b, BOX);
    if (!rb || (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) >= (it.cfg.r + rb) * (it.cfg.r + rb)) return;
    const sp = ph.round(b, x, y, it.cfg.r, ph.mats.metal, 0, 0, 1, rb);
    if (sp >= 0 && Math.abs(b.vx) + Math.abs(b.vy) < 0.5) b.vx += ph.rand() - 0.5;
    if (sp <= 0) return;
    ph.impact(b, 'post', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (sp < 25 || it.cool > 0 || !it.on) return;
    it.cool = 0.35;
    it.hitT = ph.time;
    const n = it.inBox;
    if (n) { it.inBox = 0; it.lidT = ph.time; }
    ph.tell(it, 'ballot', { phase: n ? 'cast' : 'box', ball: b, count: n, speed: sp, x, y });
  },
  score: {
    ballot: (e) => {
      if (e.phase === 'box') return 100;
      if (e.phase === 'count') return 20;
      if (e.phase !== 'cast') return 0;
      const each = e.def.points ?? USUAL.points;
      const pack = e.def.pack ?? USUAL.pack;
      let sum = 0;
      for (let i = 0; i < e.count; i++) sum += each * (1 + Math.floor(i / pack));
      return sum;
    },
  },
  sound: {
    ballot: (e, play, pan) => {
      if (e.phase === 'sweep') play('ballotSweep', { n: e.count, pan: pan(e.x), minGap: 0.05 });
      else if (e.phase === 'count') play('ballotCount', { n: e.count, pan: pan(e.x), minGap: 0.03 });
      else if (e.phase === 'pack') play('ballotPack', { n: e.count, pan: pan(e.x) });
      else if (e.phase === 'pour') play('ballotPour', { pan: pan(e.x) });
      else if (e.phase === 'cast') play('ballotCast', { n: e.count, pan: pan(e.x) });
      else if (e.phase === 'box') play('ballotBox', { pan: pan(e.x) });
    },
  },
  voices: {
    // a handful of paper is blown off a desk
    ballotSweep: (a, { n = 1 } = {}) => {
      const k = Math.min(1, 0.45 + 0.12 * n);
      a.noise({ f: 3800, f2: 6200, q: 1.4, dur: 0.13, a: 0.015, gain: 0.3 * k });
      for (let i = 0; i < Math.min(4, 1 + n); i++) a.noise({ f: 4600 + 700 * (i % 3), q: 4, dur: 0.022, gain: 0.24 * k, t: 0.03 + i * 0.041 });
    },
    // a counter clicks on by one, and climbs
    ballotCount: (a, { n = 1 } = {}) => {
      a.noise({ f: 2700, q: 3, dur: 0.014, gain: 0.5 });
      a.tone({ type: 'triangle', f: a.note((n - 1) % 10, 1), dur: 0.07, gain: 0.15 });
    },
    // a bundle is banded
    ballotPack: (a, { n = 1 } = {}) => {
      a.noise({ f: 1400, q: 1.2, dur: 0.05, gain: 0.45 });
      for (const [i, s] of [0, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(s + Math.min(5, n), 1), dur: 0.22, a: 0.005, gain: 0.13, t: 0.04 + i * 0.05 });
    },
    // they come down, for a while
    ballotPour: (a) => {
      a.noise({ f: 5200, f2: 2600, q: 0.9, dur: 0.7, a: 0.12, gain: 0.13 });
      for (let i = 0; i < 6; i++) a.noise({ f: 4200 + 500 * (i % 4), q: 5, dur: 0.02, gain: 0.12, t: 0.1 + i * 0.11 });
    },
    // the box is opened: the lid, a rush of paper, and the bell of an adding machine
    ballotCast: (a, { n = 1 } = {}) => {
      a.tone({ f: 190, f2: 110, dur: 0.12, gain: 0.42, body: 0.8 });
      a.noise({ f: 1900, q: 1, dur: 0.05, gain: 0.45 });
      a.noise({ f: 3400, f2: 5600, q: 1.2, dur: 0.3, a: 0.03, gain: 0.22, t: 0.05 });
      for (let i = 0; i < Math.min(6, 2 + Math.floor(n / 4)); i++) a.tone({ type: 'triangle', f: a.note(i * 2, 1), dur: 0.18, a: 0.005, gain: 0.13, t: 0.08 + i * 0.05 });
      a.ring({ f: 2100, gain: 0.08, dur: 0.5, t: 0.36 });
    },
    // an empty box
    ballotBox: (a) => {
      a.tone({ f: 260, f2: 170, dur: 0.12, gain: 0.35, body: 0.9 });
      a.ring({ f: 760, gain: 0.07, dur: 0.3 });
      a.noise({ f: 1200, q: 1.5, dur: 0.03, gain: 0.35 });
    },
  },
};
