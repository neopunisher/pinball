// Ink: on this table the ball is a brush. A ball that rolls over an ink stone takes ink for so many centimetres of line, and
// from then on it draws a stroke wherever it rolls on the playfield (not in the air, not on a ramp, not while something holds
// it), until the ink is used up. Where the stroke crosses itself, a ring is closed: whatever lies inside it is ringed. Seals,
// red stamps let into the floor, are there to be ringed and pay well; targets, drop targets, bumpers, toys and lanes inside
// it are hit as if by a ball. The ring is then cut out of the stroke and dries; what was drawn before it goes on from where
// the two met, so one load of ink can close several rings. A ring around nothing is only pretty.
//   { id, x, y, r: 2.6, line: 180 }                           an ink stone: a slab 2 r wide and 2.6 r long, its well at the upper
//     end, let into the playfield. line: cm of line a ball takes from it. A ball that has more than that keeps what it has.
//     Off, the stone is dry. (The word `ink` is a colour everywhere in a table, so the amount is called `line`.)
//   { id, kind: 'seal', x, y, r: 1.5, mark: 'moon', points: 2500 }   a seal: a square stamp, r from its middle to its edge.
//     mark: what is carved into it, one of MARKS; without it, each gets another. Off, it is pale and cannot be ringed. z: cm that it stands higher, for the eye only
//   For all of them, in physics.json: "inks": { "ring": 500, "clear": 1, "least": 10, "keep": 12, "button": true }
//     ring: a ring pays this times the square of what it holds (at most 6), besides what the things in it pay themselves
//     clear: cm that the middle of a thing has to be away from the line to count as inside it
//     least: cm², a loop smaller than this (or as thin as a hair) is no ring: it is snipped out of the stroke without a word
//     keep: s, so long a stroke that is finished stays on the paper. wide, thin: cm, the stroke of a slow and of a fast ball
//     button: false leaves the brush down for good. plays: what a ring hits, ['standup', 'drop', 'bumper', 'bash', 'rollover']
//   The launch button lifts the brush, and sets it down again: a lifted brush draws nothing and uses no ink. Lifting ends
//   the stroke; so does the air, a ramp, a tunnel. Fresh ink sets the brush down.
//   ph.setPart(stone, true, { line: 300 })   it gives so much from now on, until the next ball
//   ph.setPart(stone, true, { dip: true })   every ball in play takes ink from it at once
// A new ball begins clean, with the brush down and every stone as the table says. What a ring sets off says so: its event
// has `ring: true`.
// inkOf(ph): { brushes: Map(ball → { ink, of, stroke }), strokes: [...], rings: [...], up, made }
//   a stroke: { n, ball, x[], y[], w[] (its width there), t[] (when it was drawn), d[] (how dry the brush was, 0..1), from (what
//     lies before this point is too old to close a ring), len (cm), rev (goes up whenever points were taken out), endT (-1: the
//     ball is still drawing it), why: 'dry' | 'lift' | 'air' | 'lost' | 'ring' | 'snip' | 'tail', ring: the ring it is the line of }
//   a ring: { n, t, x, y (its middle), area, len, held, seals: [id], parts: [id], pts: [x, y, x, y, ...], ball }
// Seals: it.seal, it.rings (how often it was ringed since this ball came up), it.hitT. Stones: it.line, it.dipT
// Events: 'ink' { phase: 'load', ball, line } | { phase: 'hit', ball, ring: true, nth } a seal is ringed, told by the seal
//   | { phase: 'ring', ball, held, seals, parts, area, nth } a ring with something in it, told by the stone the ink came from
//   | { phase: 'loop', ball, area } a ring around nothing | { phase: 'dry', ball } the ink is used up
//   | { phase: 'lift' } | { phase: 'down' } the brush, by the button
import { within } from './bowls.js';
import { onTable } from './mills.js';
import { located } from './shared.js';

export const LONG = 1.3; // a stone is so many times as long as it is wide
export const MARKS = ['moon', 'carp', 'peak', 'crane', 'pine', 'wave', 'reed', 'cloud'];
export const STEP = 0.6; // cm from one point of a stroke to the next
const MOST = 600; // cm: no ball carries more
const TAIL = 400; // points: so many that are too old to close a ring are taken off a stroke at a time
const JUMP = 4; // cm between two sub-steps: no ball rolls that fast, it was taken there
const LOW = 0.35; // cm over the playfield: higher than that, the brush is off the paper
const RAG = 0.16; // the last so much of a load is drawn with a dry brush
const THIN = 0.01; // area / (length of the line)²: less is a hair, not a ring. A circle has 0.08
const HELD = 6; // a ring pays for so many things at most
const PLAYS = ['standup', 'drop', 'bumper', 'bash', 'rollover'];
const INKS = new WeakMap();

/** The ink of a table: who carries how much, the strokes on the paper and the rings that were closed. */
export const inkOf = (ph) => INKS.get(ph);

const middle = (d) => (d.a ? [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2] : [d.x, d.y]);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const USUAL = { r: 2.6, line: 180, points: 2500, ring: 500, clear: 1, least: 10, keep: 12, wide: 1.25, thin: 0.34, button: true, on: true };
const SEAL = 1.5; // cm: a seal's r, if it does not say

/** Is the point inside the loop x[], y[] (which closes itself), and at least `clear` away from its line? */
function inside(x, y, px, py, clear) {
  let odd = false;
  let near = Infinity;
  const n = x.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [ax, ay, bx, by] = [x[j], y[j], x[i], y[i]];
    if ((ay > py) !== (by > py) && px < ax + ((bx - ax) * (py - ay)) / (by - ay)) odd = !odd;
    const [lx, ly] = [bx - ax, by - ay];
    const k = clamp(((px - ax) * lx + (py - ay) * ly) / (lx * lx + ly * ly || 1), 0, 1);
    const [dx, dy] = [px - ax - k * lx, py - ay - k * ly];
    near = Math.min(near, dx * dx + dy * dy);
  }
  return odd && near >= clear * clear;
}

export default {
  list: 'inks',
  defaults: USUAL,
  types: { yes: 'button', texts: 'plays', text: 'mark' },
  check(d, L) {
    const c = { ...USUAL, ...d };
    const err = within(c, { ring: [0, 100000], clear: [0, 4], least: [1, 400], keep: [2, 60], wide: [0.4, 2.4], thin: [0.1, 1.2] });
    const odd = (c.plays || []).filter((n) => !PLAYS.includes(n));
    if (odd.length) err.push(`\`plays\` knows ${PLAYS.join(', ')}, but not ${odd.join(', ')}`);
    if (d.kind !== undefined && d.kind !== 'seal') return [...err, 'kind can only be "seal": without it, this is an ink stone'];
    if (!located(c)) return [...err, d.kind === 'seal' ? 'a seal needs x and y' : 'an ink stone needs x and y'];
    if (d.kind === 'seal') {
      err.push(...within({ r: d.r ?? SEAL }, { r: [0.8, 3] }));
      if (d.mark !== undefined && !MARKS.includes(d.mark)) err.push(`mark must be one of ${MARKS.join(', ')}`);
      return err;
    }
    err.push(...within(c, { r: [1.2, 5], line: [20, MOST] }));
    if (!err.length && ![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => onTable(L, c.x + sx * c.r, c.y + sy * LONG * c.r))) err.push('the stone does not lie on the table: it is 2 r wide and 2.6 r long');
    return err;
  },
  build(ph, { def, cfg }) {
    if (!INKS.has(ph)) INKS.set(ph, { brushes: new Map(), strokes: [], rings: [], up: false, made: 0, drawn: 0, plays: new Set(cfg.plays || PLAYS) });
    if (def.kind === 'seal') {
      const seals = ph.layout.inks.filter((o) => o.kind === 'seal');
      return { seal: true, x: def.x, y: def.y, r: def.r ?? SEAL, mark: def.mark ?? MARKS[seals.indexOf(def) % MARKS.length], rings: 0 };
    }
    return { seal: false, x: def.x, y: def.y, r: cfg.r, line: cfg.line, over: new Set(), dipT: -9 };
  },
  fresh(ph, it) {
    it.on = it.cfg.on;
    if (it.seal) it.rings = 0;
    else it.line = it.cfg.line;
    if (it !== ph.el.inks[0]) return;
    const S = inkOf(ph);
    for (const m of S.brushes.values()) this.end(ph, m, 'lost');
    S.brushes.clear();
    S.up = false;
  },
  set(ph, it, on, opts = {}) {
    it.on = !!on;
    if (it.seal || !on) return;
    if (Number.isFinite(opts.line)) it.line = clamp(opts.line, 20, MOST);
    if (opts.dip) for (const b of ph.balls) if (this.loose(ph, b)) this.dip(ph, it, b);
  },
  /** A ball that can be given ink: loose, and in play. */
  loose: (ph, b) => b.alive && !b.held && !b.ride && !(b.shooter && b.x > ph.plunger.x0),
  /** The ball takes ink from this stone. */
  dip(ph, it, b) {
    const S = inkOf(ph);
    let m = S.brushes.get(b);
    if (!m) S.brushes.set(b, (m = { ball: b, ink: 0, of: it.line, stroke: null, stone: it, w: 0 }));
    const lifted = S.up;
    S.up = false;
    it.dipT = ph.time;
    if (m.ink >= it.line && !lifted) return; // it has as much already: nothing new
    m.ink = Math.max(m.ink, it.line);
    m.of = m.ink;
    m.stone = it;
    ph.tell(it, 'ink', { phase: 'load', ball: b, line: m.ink, x: b.x, y: b.y });
  },
  action(ph, it, pressed) {
    if (!pressed || it !== ph.el.inks[0] || !it.cfg.button) return;
    const S = inkOf(ph);
    const wet = [...S.brushes.values()].filter((m) => m.ball.alive && m.ink > 0);
    if (!wet.length) return; // nothing to lift
    S.up = !S.up;
    if (S.up) for (const m of wet) this.end(ph, m, 'lift');
    const [m] = wet;
    ph.tell(m.stone, 'ink', { phase: S.up ? 'lift' : 'down', ball: m.ball, x: m.ball.x, y: m.ball.y });
  },
  hear(ph, it, name, e) {
    if (it !== ph.el.inks[0] || (name !== 'drain' && name !== 'ball:remove')) return;
    const S = inkOf(ph);
    const m = S.brushes.get(e.ball);
    if (!m) return;
    this.end(ph, m, 'lost');
    S.brushes.delete(e.ball);
  },
  /** The stroke a ball is drawing ends here. */
  end(ph, m, why) {
    const s = m.stroke;
    if (!s) return;
    m.stroke = null;
    Object.assign(s, { endT: ph.time, why, ball: null });
    if (s.x.length < 2) { const all = inkOf(ph).strokes; all.splice(all.indexOf(s), 1); }
  },
  /** A stroke that is finished from the beginning: a piece cut out of another one. */
  piece(ph, S, from, a, b, why, first = null) {
    const s = { n: ++S.drawn, ball: null, x: from.x.slice(a, b), y: from.y.slice(a, b), w: from.w.slice(a, b), t: from.t.slice(a, b), d: from.d.slice(a, b), from: 0, len: 0, rev: 0, endT: ph.time, why, ring: 0 };
    if (first) for (const k of ['x', 'y', 'w', 't', 'd']) { s[k].unshift(first[k]); s[k].push(first[k]); } // where it closes
    S.strokes.push(s);
    return s;
  },
  /** The ball has rolled on to x, y: the stroke gets another point, and may have crossed itself. */
  draw(ph, it, m, x, y, far) {
    const S = inkOf(ph);
    const b = m.ball;
    const c = it.cfg;
    let s = m.stroke;
    const speed = Math.hypot(b.vx, b.vy);
    const want = c.wide - (c.wide - c.thin) * clamp((speed - 20) / 260, 0, 1);
    if (!s) {
      s = m.stroke = { n: ++S.drawn, ball: b, x: [], y: [], w: [], t: [], d: [], from: 0, len: 0, rev: 0, endT: -1, why: null, ring: 0 };
      S.strokes.push(s);
      m.w = Math.max(want, 0.8 * c.wide); // it is set down: a blot
      far = 0;
    }
    m.w += (want - m.w) * 0.3;
    m.ink = Math.max(0, m.ink - far);
    s.x.push(x);
    s.y.push(y);
    s.w.push(m.w);
    s.t.push(ph.time);
    s.d.push(1 - clamp(m.ink / (RAG * m.of), 0, 1));
    s.len += far;
    // what is further back than a whole load of ink is dry for good, and is taken off now and then
    s.from = Math.max(s.from, s.x.length - 1 - Math.ceil(m.of / STEP));
    if (s.from >= TAIL) {
      this.piece(ph, S, s, 0, s.from + 1, 'tail');
      for (const k of ['x', 'y', 'w', 't', 'd']) s[k].splice(0, s.from);
      s.from = 0;
      s.rev++;
    }
    for (let guard = 0; guard < 8 && this.cross(ph, it, m, s); guard++);
    if (m.ink > 0) return;
    this.end(ph, m, 'dry');
    ph.tell(m.stone, 'ink', { phase: 'dry', ball: b, x, y });
  },
  /** Has the newest piece of the stroke crossed an older one? Then the loop between them is cut out: a ring, if it is one. */
  cross(ph, it, m, s) {
    const n = s.x.length;
    if (n - s.from < 5) return false;
    const [px, py, qx, qy] = [s.x[n - 2], s.y[n - 2], s.x[n - 1], s.y[n - 1]];
    const [ex, ey] = [qx - px, qy - py];
    let at = -1;
    let k = 0;
    for (let i = n - 4; i >= s.from; i--) { // the latest crossing first: that is the ring just closed
      const [rx, ry, sx, sy] = [s.x[i], s.y[i], s.x[i + 1], s.y[i + 1]];
      const [fx, fy] = [sx - rx, sy - ry];
      const d1 = fx * (py - ry) - fy * (px - rx);
      const d2 = fx * (qy - ry) - fy * (qx - rx);
      if ((d1 <= 0) === (d2 <= 0)) continue; // (a point that lies on the other line belongs to one side: it is counted once)
      const d3 = ex * (ry - py) - ey * (rx - px);
      const d4 = ex * (sy - py) - ey * (sx - px);
      if ((d3 <= 0) === (d4 <= 0)) continue;
      at = i;
      k = d1 / (d1 - d2);
      break;
    }
    if (at < 0) return false;
    const S = inkOf(ph);
    const meet = { x: px + ex * k, y: py + ey * k, w: s.w[n - 2], t: ph.time, d: s.d[n - 2] };
    const loop = this.piece(ph, S, s, at + 1, n - 1, 'snip', meet);
    // the stroke goes on from where they met
    const head = { x: qx, y: qy, w: s.w[n - 1], t: s.t[n - 1], d: s.d[n - 1] };
    for (const key of ['x', 'y', 'w', 't', 'd']) { s[key].length = at + 1; s[key].push(meet[key], head[key]); }
    s.rev++;
    let [area, len] = [0, 0];
    for (let i = 0, j = loop.x.length - 1; i < loop.x.length; j = i++) {
      area += loop.x[j] * loop.y[i] - loop.x[i] * loop.y[j];
      len += Math.hypot(loop.x[i] - loop.x[j], loop.y[i] - loop.y[j]);
    }
    area = Math.abs(area) / 2;
    loop.len = len;
    s.len = Math.max(0, s.len - len);
    if (area < it.cfg.least || area < THIN * len * len) return true; // a hair: snipped
    this.ring(ph, it, m, loop, area, len);
    return true;
  },
  /** A ring is closed: whatever is inside it is ringed. */
  ring(ph, it, m, loop, area, len) {
    const S = inkOf(ph);
    const b = m.ball;
    const now = ph.time;
    const { x, y } = loop;
    let [cx, cy, lo, hi, left, right] = [0, 0, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < x.length; i++) {
      cx += x[i];
      cy += y[i];
      lo = Math.min(lo, y[i]);
      hi = Math.max(hi, y[i]);
      left = Math.min(left, x[i]);
      right = Math.max(right, x[i]);
    }
    cx /= x.length;
    cy /= x.length;
    const every = Math.max(1, Math.ceil(x.length / 120));
    const pts = [];
    for (let i = 0; i < x.length - 1; i += every) pts.push(x[i], y[i]);
    const r = { n: ++S.made, t: now, x: cx, y: cy, area, len, held: 0, seals: [], parts: [], pts, ball: b };
    const clear = it.cfg.clear;
    const holds = (px, py) => px > left && px < right && py > lo && py < hi && inside(x, y, px, py, clear);
    const told = [];
    for (const seal of ph.el.inks) {
      if (!seal.seal || !seal.on || !holds(seal.x, seal.y)) continue;
      seal.hitT = now;
      seal.rings++;
      r.seals.push(seal.def.id);
      told.push(() => ph.tell(seal, 'ink', { phase: 'hit', ball: b, ring: true, nth: r.n }));
    }
    for (const [name, list] of [['standup', ph.standups], ['drop', ph.drops], ['bumper', ph.bumpers], ['bash', ph.toys], ['rollover', ph.rollovers]]) {
      if (!S.plays.has(name)) continue;
      for (const o of list) {
        const [px, py] = middle(o.def);
        if (!holds(px, py) || (name === 'drop' && o.down)) continue;
        const d = o.def;
        const e = { id: d.id, def: d, ball: b, speed: 160, x: px, y: py, ring: true };
        if (name === 'drop') { o.down = true; e.bank = d.bank; }
        if (name === 'bash') { const far = Math.hypot(px - cx, py - cy) || 1; Object.assign(o, { nx: (px - cx) / far, ny: (py - cy) / far, power: 0.6 }); e.toy = o; }
        o.hitT = now;
        r.parts.push(d.id);
        told.push(() => ph.emit(name, e));
      }
    }
    r.held = r.seals.length + r.parts.length;
    Object.assign(loop, { why: 'ring', ring: r.n, held: r.held });
    S.rings.push(r);
    if (!r.held) { ph.tell(m.stone, 'ink', { phase: 'loop', ball: b, area, nth: r.n, x: cx, y: cy }); return; }
    for (const tell of told) tell();
    ph.tell(m.stone, 'ink', { phase: 'ring', ball: b, held: r.held, seals: r.seals, parts: r.parts, area, nth: r.n, x: cx, y: cy });
  },
  step(ph, it) {
    if (!it.seal && it.on) { // a ball on the stone
      for (const b of ph.balls) {
        const there = !b.held && !b.ride && b.z - b.r < LOW && Math.abs(b.x - it.x) < it.r && Math.abs(b.y - it.y) < LONG * it.r;
        if (!there) { it.over.delete(b); continue; }
        if (it.over.has(b)) continue;
        it.over.add(b);
        this.dip(ph, it, b);
      }
    } else if (!it.seal && it.over.size) it.over.clear();
    if (it !== ph.el.inks[0]) return;
    const S = inkOf(ph);
    for (const m of S.brushes.values()) {
      const b = m.ball;
      const s = m.stroke;
      const down = !S.up && m.ink > 0 && b.alive && !b.held && !b.ride && b.z - b.r < LOW;
      if (!down) { if (s && !b.held) this.end(ph, m, b.ride || b.z - b.r >= LOW ? 'air' : 'lift'); continue; }
      if (!s) { this.draw(ph, it, m, b.x, b.y, 0); continue; }
      const n = s.x.length - 1;
      const far = Math.hypot(b.x - s.x[n], b.y - s.y[n]);
      if (far < STEP) continue;
      if (far > JUMP) { this.end(ph, m, 'air'); this.draw(ph, it, m, b.x, b.y, 0); continue; } // it was taken somewhere else
      this.draw(ph, it, m, b.x, b.y, far);
    }
    // what has dried long enough is gone from the paper
    const keep = it.cfg.keep;
    for (let i = S.strokes.length - 1; i >= 0; i--) { // (a ball that always finds new ink may still be drawing the oldest one)
      const s = S.strokes[i];
      if (s.endT >= 0 && (ph.time - s.endT > (s.ring ? 1.5 * keep : keep) || s.endT > ph.time)) S.strokes.splice(i, 1); // or it is of a game whose clock was another one
    }
    while (S.rings.length && (ph.time - S.rings[0].t > 1.5 * keep || S.rings[0].t > ph.time)) S.rings.shift();
  },
  cut: (it) => (it.seal ? null : { x: it.x, y: it.y, r: it.r, w: 2 * it.r - 0.9, d: 2 * LONG * it.r - 0.9 }),
  score: {
    ink: (e) => {
      if (e.phase === 'hit') return e.def.points ?? USUAL.points;
      if (e.phase === 'ring') { const n = Math.min(HELD, e.held ?? 1); return (e.item?.cfg.ring ?? USUAL.ring) * n * n; }
      return e.phase === 'load' ? 100 : 0;
    },
  },
  sound: {
    ink: (e, play, pan) => {
      if (e.phase === 'load') play('inkDip', { pan: pan(e.x) });
      else if (e.phase === 'hit') play('inkSeal', { pan: pan(e.x), minGap: 0.04 });
      else if (e.phase === 'ring') play('inkRing', { n: Math.min(HELD, e.held ?? 1), pan: pan(e.x) });
      else if (e.phase === 'loop') play('inkLoop', { pan: pan(e.x) });
      else if (e.phase === 'dry') play('inkDry', { pan: pan(e.x) });
      else if (e.phase === 'lift' || e.phase === 'down') play('inkBrush', { up: e.phase === 'lift', pan: pan(e.x) });
    },
  },
  voices: {
    // the brush goes into the well: a soft plop, and a drop falls back
    inkDip: (a) => {
      a.tone({ type: 'sine', f: 420, f2: 170, dur: 0.09, gain: 0.3 });
      a.noise({ f: 900, f2: 380, q: 1.6, dur: 0.12, a: 0.01, gain: 0.22 });
      a.tone({ type: 'sine', f: 760, f2: 1180, dur: 0.05, gain: 0.12, t: 0.13 });
    },
    // a seal is pressed on paper: the weight of the stone, the paper under it, and it comes off again
    inkSeal: (a) => {
      a.tone({ type: 'sine', f: 150, f2: 82, dur: 0.16, gain: 0.45 });
      a.noise({ f: 520, f2: 240, q: 0.9, dur: 0.08, gain: 0.4 });
      a.noise({ f: 2600, f2: 4200, q: 2.2, dur: 0.05, a: 0.01, gain: 0.12, t: 0.16 });
    },
    // the stroke comes round and meets itself: a sweep of the brush, and a small bell for each thing it holds
    inkRing: (a, { n = 1 } = {}) => {
      a.noise({ f: 1500, f2: 3800, q: 1.1, dur: 0.22, a: 0.05, gain: 0.2 });
      for (let i = 0; i < Math.min(5, n + 1); i++) a.tone({ type: 'sine', f: a.note(i * 2, 1), dur: 0.5, a: 0.004, gain: 0.13, t: 0.1 + i * 0.07 });
      a.tone({ type: 'triangle', f: a.note(0, 0), dur: 0.4, gain: 0.1, t: 0.1 });
    },
    // the same sweep with nothing in it
    inkLoop: (a) => {
      a.noise({ f: 1300, f2: 3000, q: 1.1, dur: 0.2, a: 0.06, gain: 0.13 });
      a.tone({ type: 'sine', f: a.note(4, 1), dur: 0.25, a: 0.01, gain: 0.05, t: 0.12 });
    },
    // the brush runs dry: bristles rasp on the paper
    inkDry: (a) => {
      for (let i = 0; i < 3; i++) a.noise({ f: 1500 + 450 * i, q: 1.8, dur: 0.07, a: 0.008, gain: 0.26 - 0.04 * i, t: i * 0.07 });
    },
    // it is lifted off the paper, or set down
    inkBrush: (a, { up = false } = {}) => {
      a.noise({ f: up ? 1800 : 700, f2: up ? 3600 : 420, q: 1.5, dur: 0.08, a: 0.008, gain: 0.34 });
      a.tone({ type: 'sine', f: up ? 520 : 300, f2: up ? 780 : 210, dur: 0.08, gain: 0.2 });
    },
  },
};
