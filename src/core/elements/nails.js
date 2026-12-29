// Nails: a field of brass nails that a ball trickles down through, one nail to the next, or single ones that make a fence.
//   { id, x, y, w: 30, h: 16, gap: 3.9, leave: [[x, y, r], ...], points: 10 }      a field w wide and h high around x, y
//   { id, pts: [[x, y], ...], points: 10 }                                         just these nails
//     gap: from nail to nail, 3.8 or more, so that a ball always passes. The rows are staggered.
//     leave: circles to be left out. Nails that would hold a ball against a wall, a post or another part are left out by themselves.
//     pts: nails 0.8 to 2.3 cm apart are a fence that no ball gets through (let it slope), else 3.8 or more
// Every nail takes a good part of the ball's speed and sends it left or right. Which way it goes in the end is chance, but a
// ball that comes in on one side mostly comes out there: down a field 34 wide and 22 high it meets 9 nails, takes 2.4 s, and
// two out of three come out within 9 cm of where they went in. From below a hard shot climbs only a few rows.
// Off, they stand there as before but count for nothing.
// Events: 'nail' { ball, speed, i: which one, x, y }, no more than twelve a second
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { unbalance } from './captives.js';
import { least, points, rests, solid, stands, within } from './bowls.js';
import { away, neighbours, onTable, reach } from './mills.js';
import { located } from './shared.js';

export const NAIL = { r: 0.17, tall: 3.1, head: 0.36 }; // cm
export const BRASS = { e: 0.42, fade: 0.3, mu: 0.1 }; // thin and springy: it swallows some of every blow
const CELL = 4.5; // cm: the nails are indexed by squares of this size
const LEAST = 3.8;
const TELL = 0.08; // s
const USUAL = { w: 30, h: 16, gap: 3.9, points: 10 };

const near = new WeakMap(); // a field → its nails on this table: check() and the parts around it all ask for them
/** Where its nails stand. */
export function places(d, L) {
  if (d.pts) return d.pts;
  const known = near.get(d);
  if (known?.L === L.walls) return known.at;
  const c = { ...USUAL, ...d };
  const row = c.gap * Math.sin(Math.PI / 3);
  const [rows, cols] = [Math.floor(c.h / row + 0.001), Math.floor(c.w / c.gap + 0.001)];
  const at = [];
  near.set(d, { L: L.walls, at }); // empty for now, because the other parts are asked where they stand as well
  const all = neighbours(L, d);
  const room = 2 * L.ballRadius + 0.7 + NAIL.r;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols - (j % 2); i++) {
      const x = c.x + (i - (cols - (j % 2)) / 2) * c.gap;
      const y = c.y + (j - rows / 2) * row;
      if (!onTable(L, x, y, room) || c.leave?.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) continue;
      if (!all.some((s) => away(s, x, y) < room)) at.push([x, y]);
    }
  }
  return at;
}
stands.push((L) => (L.nails || []).flatMap((d) => (d.pts || Number.isFinite(d.x + d.y) ? places(d, L) : []).map((p) => solid(p, undefined, NAIL.r, d.id))));

export default {
  list: 'nails',
  defaults: USUAL,
  types: { list: 'leave', points: 'pts' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    if (d.pts) {
      if (!points(d.pts, 1)) return ['pts must be a list of points: [[x, y], ...]'];
      const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      // a gap between two nails counts only if no other nail stands in it
      const gaps = d.pts.flatMap((p, i) => d.pts.slice(0, i).filter((q) => !d.pts.some((o) => o !== p && o !== q && pow(apart(o, p), 2) + pow(apart(o, q), 2) < pow(apart(p, q), 2))).map((q) => apart(p, q)));
      const wrong = gaps.find((k) => k < 0.8 || (k > 2.3 && k < LEAST - 0.001));
      if (wrong !== undefined) return [`two nails are ${wrong.toFixed(1)} cm apart, and a ball would stick there: 0.8 to 2.3 for a fence, else ${LEAST} or more`];
      const wall = rests(L, d.pts.map((p) => solid(p, undefined, NAIL.r)));
      return wall ? [`a ball could come to rest between its nails and "${wall}": leave ${least(2 * L.ballRadius + 0.4)} cm there, or set the nails on a slope`] : [];
    }
    if (!located(c)) return ['needs x and y, or pts'];
    const err = within(c, { gap: [LEAST, 12], w: [0, 60], h: [0, 100] });
    if (c.leave && !(Array.isArray(c.leave) && c.leave.every((o) => o?.length === 3 && o.every(Number.isFinite)))) err.push('leave must be a list of circles: [[x, y, r], ...]');
    if (!err.length && !places(d, L).length) err.push('there is no room for a single nail');
    return err;
  },
  build(ph, it) {
    const at = places(it.def, ph.layout);
    const cells = new Map();
    at.forEach(([x, y], i) => {
      const key = Math.floor(x / CELL) + 1000 * Math.floor(y / CELL);
      cells.set(key, [...(cells.get(key) || []), i]);
    });
    const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
    const n = () => new Float32Array(at.length).fill(-9);
    // hits: how many so far. struck: when each nail was struck, dir and hard: which way and how hard
    return { at, cells, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], struck: n(), dir: n(), hard: n(), last: -1, toldT: -9, hits: 0 };
  },
  collide(ph, it, b) {
    const far = b.r + NAIL.r;
    const [x0, y0, x1, y1] = it.box;
    if (b.x < x0 - far || b.x > x1 + far || b.y < y0 - far || b.y > y1 + far || b.z < 0) return;
    const rb = reach(b, NAIL.tall);
    if (!rb) return;
    for (let i = Math.floor((b.x - far) / CELL); i <= Math.floor((b.x + far) / CELL); i++) {
      for (let j = Math.floor((b.y - far) / CELL); j <= Math.floor((b.y + far) / CELL); j++) {
        const cell = it.cells.get(i + 1000 * j);
        if (!cell) continue;
        for (const k of cell) {
          const [x, y] = it.at[k];
          const sp = ph.round(b, x, y, NAIL.r, BRASS, 0, 0, 1, rb);
          if (sp < 0) continue;
          unbalance(ph, b);
          if (sp < 14) continue;
          it.last = k;
          it.hits++;
          it.struck[k] = ph.time;
          it.dir[k] = Math.atan2(-b.ny, -b.nx);
          it.hard[k] = Math.min(1, sp / 160);
          if (!it.on || ph.time - it.toldT < TELL) continue;
          it.toldT = ph.time;
          ph.tell(it, 'nail', { ball: b, speed: sp, i: k, x, y });
        }
      }
    }
  },
  score: { nail: (e) => e.def.points ?? USUAL.points },
  sound: {
    // higher up the table and further out it sings higher, along the chord of the machine
    nail: (e, play, pan) => play('nail', { i: Math.round(e.y / 4 + Math.abs(e.x - 26) / 9), speed: e.speed, pan: pan(e.x) }),
  },
  voices: {
    nail: (a, p) => {
      const k = Math.min(1, 0.25 + (p.speed ?? 60) / 170);
      a.ring({ f: a.chord((p.i ?? 0) % 7, 2), gain: 0.05 * k, dur: 0.28, ratios: [1, 2.76, 5.4] });
      a.noise({ f: 4200, q: 3, dur: 0.008, gain: 0.12 * k });
    },
  },
};
