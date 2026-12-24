// Vari-target: a sprung arm at the mouth of a short lane, which the ball pushes back. The harder the hit, the further it
// goes. A ratchet holds it at the last notch it reached; after a moment it lets go and the arm springs back to the front.
//   { id, x, y, angleDeg: 90, w: 3.4, len: 6, notches: [200, 500, 1000, 2500, 10000], reset: 1.2, full: 280 }
//     x, y: the middle of its face at rest. angleDeg: the way it is pushed (90 = up the table, never down it).
//     w: width of the face, 2 or more. len: how far it goes, 3 or more. notches: what each one
//     pays, from the front, one for every half centimetre at most. reset: seconds it waits at a notch.
//     full: cm/s, about the straight hit that sends it all the way (50 to 600; a good shot arrives with 250 to 380)
// The housing is 4 cm wider than the face and ends 1.6 cm beyond len. A ball must get past it, or it lies down between
// housing and wall: leave 2.8 cm there, or lay a wall over the gap.
// A second hit pushes it on from the notch where it stands, and pays if it gets further. Switched off, it moves but pays nothing.
// Events: 'vari' { ball, notch: 1.., of: how many }  it has come to rest there       'vari:full' { ball }  pushed all the way
//         'vari:click' { notch }  the ratchet passes a notch       'vari:reset' {}  back at the front
import { above, blockSides, blocks, hitBlock, pocket, roof } from './captives.js';

export const HIGH = 3.4; // cm: the plastic over the lane
export const SIDE = 1.2; // room beside the face, less than a ball needs to get past it
export const WALL = 0.35;
export const MOUTH = -0.3; // where the side walls begin, seen from the face
export const BEHIND = 1.2; // from the face, pushed all the way, to the back of the housing
const HOP = 0.6; // how high a ball can hop under the plastic
const SETTLE = 0.12; // s: at rest for so long, it counts
const BACK = 45; // cm/s: a damper keeps it from flying back faster than this
const MASS = 0.5; // of the arm, in balls

const USUAL = { angle: Math.PI / 2, w: 3.4, len: 6, notches: [200, 500, 1000, 2500, 10000], reset: 1.2, full: 280 };
const housing = ({ x, y, angle, w, len }) => blockSides(x, y, Math.cos(angle), Math.sin(angle), MOUTH, len + BEHIND, w / 2 + SIDE + WALL);
blocks('varis', USUAL, housing);

export default {
  list: 'varis',
  defaults: USUAL,
  check(d, L) {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) return ['needs x and y'];
    const { angle, w, len, notches, reset, full } = { ...this.defaults, ...d };
    const err = [];
    if (!(w >= 2)) err.push('w must be 2 or more');
    if (!(reset >= 0)) err.push('reset must be 0 or more');
    if (!(full >= 50 && full <= 600)) err.push('full must be between 50 and 600: a ball never gets faster than 700');
    if (!Array.isArray(notches) || !notches.length || !notches.every(Number.isFinite)) err.push('notches must be a list of points, like [200, 500, 1000]');
    else if (!(len >= 3 && len / notches.length >= 0.5)) err.push(`len is too short: 3 at least, and half a centimetre for each of its ${notches.length} notches`);
    if (Math.sin(angle) < -0.2) err.push('it is pushed down the table, so a ball would come to rest on its face: point angleDeg up or across');
    const x = d.x + (len + BEHIND) * Math.cos(angle);
    const y = d.y + (len + BEHIND) * Math.sin(angle);
    if (x < 0 || x > L.width || y > L.length) err.push(`its lane ends off the table, at ${x.toFixed(0)}, ${y.toFixed(0)}`);
    return err.length ? err : [pocket(L, housing({ ...d, angle, w, len }))].filter(Boolean);
  },
  build(ph, it) {
    const { x, y } = it.def;
    const { angle, w, len, notches, full } = it.cfg;
    const tx = Math.cos(angle);
    const ty = Math.sin(angle);
    const end = len + BEHIND;
    const lane = w / 2 + SIDE;
    const at = (a, l) => ({ x: x + a * tx - l * ty, y: y + a * ty + l * tx });
    const mid = (MOUTH + end) / 2;
    return {
      p: 0, v: 0, n: 0, paid: 0, rest: 0, out: false, back: false, by: null, // how far it is pushed, its speed, the notch it holds and the one that has been paid, for how long; whether it is out of its place, and on its way back
      tx, ty, end, lane,
      gap: len / notches.length,
      work: 0.283 * full * full, // the whole way takes what a ball that fast has left after it has got the arm moving
      sides: housing(it.cfg),
      rails: [[at(MOUTH, lane), at(end, lane)], [at(end, -lane), at(MOUTH, -lane)]],
      posts: [at(MOUTH, lane + WALL / 2), at(MOUTH, -lane - WALL / 2)],
      front: [-tx, -ty],
      mid: at(mid, 0),
      reach: Math.hypot(end - mid, lane + WALL) + 1,
    };
  },
  step(ph, it, h) {
    const { len, notches, reset } = it.cfg;
    const stop = it.back ? 0 : it.n * it.gap; // the pawl: it cannot fall back past the notch it has reached
    if (it.v || it.p > stop) {
      // the spring gets stiffer as it is pushed, so that every notch takes about as much more speed as the last one
      it.v -= ((it.work / len) * (0.17 + (1.66 * it.p) / len) * h) / MASS;
      it.v = Math.max(it.v, -BACK);
      it.p += it.v * h;
      if (it.p >= len) {
        it.p = len;
        if (it.v > 0) it.v *= -0.2;
      }
      const n = it.back ? 0 : Math.floor(it.p / it.gap + 1e-6);
      while (it.n < n) { // a hard hit takes it past more than one in a single step
        it.out = true;
        ph.tell(it, 'vari:click', { notch: ++it.n });
        if (it.n === notches.length && it.on) ph.tell(it, 'vari:full', { ball: it.by });
      }
      if (it.v <= 0 && it.p <= stop) {
        it.p = stop;
        it.v = 0;
        if (!stop && it.out) {
          it.back = it.out = false;
          ph.tell(it, 'vari:reset');
        }
      }
    }
    it.rest = it.p > stop + 0.02 ? 0 : it.rest + h; // a ball that leans on it makes it tremble, but not move
    if (!it.n) return;
    if (it.n > it.paid && it.rest >= SETTLE) {
      it.paid = it.n;
      if (it.on) ph.tell(it, 'vari', { ball: it.by, notch: it.n, of: notches.length });
    }
    if (it.rest >= reset + SETTLE) {
      it.back = true;
      it.n = it.paid = 0;
    }
  },
  ground: (ph, it, b, g) => roof(b, g, it.sides, HIGH),
  collide(ph, it, b) {
    const dx = b.x - it.mid.x;
    const dy = b.y - it.mid.y;
    if (Math.hypot(dx, dy) > it.reach + b.r || above(b, HIGH)) return;
    const { tx, ty, lane } = it;
    const { x, y } = it.def;
    const a = (b.x - x) * tx + (b.y - y) * ty; // along the lane, and across it
    const l = (b.y - y) * tx - (b.x - x) * ty;
    const before = a <= it.p; // in front of the arm. Nothing belongs behind it: a ball put down there is sent out of the housing
    const { wood, metal, plastic } = ph.mats;
    let sp = -1;
    if (before && a > MOUTH && Math.abs(l) < lane + WALL / 2) {
      for (const [p, q] of it.rails) sp = Math.max(sp, ph.seg(b, p.x, p.y, q.x, q.y, wood));
      if (b.z - b.r > HOP) { // it bumps its head on the plastic
        b.z = b.r + HOP;
        if (b.vz > 0) b.vz *= -0.3;
      }
    } else {
      sp = hitBlock(ph, b, it.sides, wood);
      for (const p of it.posts) sp = Math.max(sp, ph.round(b, p.x, p.y, WALL / 2, metal));
      if (b.z - b.r > HOP) sp = Math.max(sp, ph.seg(b, it.posts[0].x, it.posts[0].y, it.posts[1].x, it.posts[1].y, plastic, 0, 0, it.front));
    }
    if (sp > 0) ph.impact(b, 'wall', 'wood', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (!before) return;

    const w = it.cfg.w / 2;
    const fx = x + it.p * tx;
    const fy = y + it.p * ty;
    const free = it.p < it.cfg.len;
    const hit = ph.seg(b, fx + w * ty, fy - w * tx, fx - w * ty, fy + w * tx, plastic, it.v * tx, it.v * ty, null, free ? MASS / (b.m + MASS) : 1);
    if (hit <= 0) return;
    if (free) it.v -= (b.m * b.jn * (b.nx * tx + b.ny * ty)) / MASS;
    if (hit > 10 || !it.by) it.by = b;
    if (it.back && it.v > 30) { // hit on its way back: the pawl catches it where it is, and pays if it gets further from there
      it.back = false;
      it.n = it.paid = Math.floor(it.p / it.gap);
    }
    ph.impact(b, 'wall', 'plastic', hit, b.x + tx * b.r, b.y + ty * b.r, { id: it.def.id });
  },
  score: { vari: (e) => e.item.cfg.notches[e.notch - 1] },
  sound: {
    'vari:click': (e, play, pan) => play('variClick', { k: e.notch / e.item.cfg.notches.length, pan: pan(e.x), minGap: 0.004 }),
    vari: (e, play, pan) => play('vari', { k: e.notch / e.of, note: e.notch, pan: pan(e.x) }),
    'vari:full': (e, play, pan) => play('variFull', { pan: pan(e.x) }),
    'vari:reset': (e, play, pan) => play('variReset', { pan: pan(e.x) }),
  },
  voices: {
    // the pawl drops behind a tooth: a dry tick, higher the further the arm is pushed
    variClick: (a, p) => {
      const k = p.k ?? 0.5;
      a.noise({ f: 3000 + 2200 * k, q: 6, dur: 0.008, gain: 2.2 });
      a.tone({ type: 'square', f: 900 + 700 * k, dur: 0.012, gain: 0.2 });
    },
    // the arm settles against the pawl, and a chime bar for the notch it holds
    vari: (a, p) => {
      a.tone({ f: 170, f2: 95, dur: 0.09, gain: 0.28, body: 0.7 });
      a.noise({ f: 1300, q: 2, dur: 0.02, gain: 0.25 });
      a.bell({ f: a.chord(p.note ?? 1, 1), gain: 0.06 + 0.05 * (p.k ?? 0.5), dur: 0.7, t: 0.015, ratios: [1, 2.76, 5.4] });
    },
    // the arm slams into the stop at the end
    variFull: (a) => {
      a.tone({ f: 120, f2: 60, dur: 0.18, gain: 0.24, body: 0.6 });
      a.tone({ type: 'triangle', f: 380, f2: 210, dur: 0.12, gain: 0.55, body: 0.9 });
      a.noise({ f: 1300, q: 0.7, dur: 0.06, gain: 0.6, body: 0.6 });
      a.ring({ f: 980, gain: 0.09, dur: 0.6 });
    },
    // the arm is back and knocks against its stop, and its spring sings a little
    variReset: (a) => {
      a.noise({ f: 1700, q: 3, dur: 0.02, gain: 0.55 });
      a.tone({ f: 190, f2: 120, dur: 0.07, gain: 0.32, body: 0.7 });
      a.ring({ f: 700, gain: 0.035, dur: 0.22 });
    },
  },
};
