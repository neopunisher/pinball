// Chimes: bars, bells or strings that play a note when the ball strikes them, and a tune that the player can play on them.
//   { id, style: 'bars', a: [14, 74], b: [30, 78], notes: ['C5', 'E5', 'G5'], tune: [[0, 1, 2], [2, 1, 0]], points: 50, prize: 15000 }
//     a, b: the ends of the row; notes run from a to b: names with their octave ('F#5'), or numbers, steps of the machine's own scale (0 = its root)
//     bars     steel bars that hang in a frame, a wall to the ball: 1.5 cm or more for each
//     bells    on posts, the outer two on a and b: they stand 6 cm or more apart, so that a ball gets through
//     strings  a harp set into the playfield, for a lane: the ball rolls from a to b across strings w: 5 cm long and plays a run
//     tune: lines of chimes, 0 = the first one. The one to be struck next is lit. A right one carries the line on, with a soft chord;
//          a wrong one plays too, but counts for nothing. A line that is complete is played back, then comes the next one, after
//          the last one the first again. Without a tune the chimes just play
//     points: for a note, ten times as much for a right one and fifty times for a line. prize: for the whole tune
// Switched off, they still ring, but nothing is lit and nothing counts. ph.setPart(id, true) begins the tune anew.
// Events: 'chime' { n, right, left: notes to go in this line, ball, speed }   'chime:line' { line: 0.., left: lines to go }
//   'chime:tune' {}: all of it   'chime:echo' { n, last }: a note that the machine plays back, the last one of the tune
import { above, blockSides, blocks, hitBlock, pocket, roof, unbalance } from './captives.js';

export const STYLES = ['bars', 'bells', 'strings'];
export const HIGH = 3.3; // cm: bars and bells
export const THICK = 0.9; // a row of bars, frame included
export const BELL = 1.25; // a bell's radius at its rim
export const BRASS = { e: 0.55, fade: 0.25, mu: 0.12 };
const SOFT = 12; // cm/s: slower than that it only leans
const AGAIN = 0.12; // s before the same one can sound again
const GAP = 0.27; // s from note to note when the machine plays

const NOTE = /^([A-G])([#b]?)(\d)$/;
/** 'C5' → its number on a keyboard. */
export function keyOf(name) {
  const [, l, s, o] = NOTE.exec(name);
  return 12 * (+o + 1) + [9, 11, 0, 2, 4, 5, 7]['ABCDEFG'.indexOf(l)] + (s === '#' ? 1 : s ? -1 : 0);
}
const USUAL = { style: 'bars', w: 5, points: 50, prize: 15000 };
const row = ({ a, b }) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { len, tx: (b[0] - a[0]) / len, ty: (b[1] - a[1]) / len };
};
/** Where each one is: so far from a. */
const spots = ({ style, notes }, len) => notes.map((_, i) => (style === 'bars' ? ((i + 0.5) * len) / notes.length : notes.length > 1 ? (i * len) / (notes.length - 1) : len / 2));
const frame = (d) => {
  const { len, tx, ty } = row(d);
  return blockSides((d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2, -ty, tx, -THICK / 2, THICK / 2, len / 2);
};
blocks('chimes', USUAL, (d) => (d.style === 'bars' ? frame(d) : []));

function strike(ph, it, n, speed, ball) {
  const c = it.all[n];
  if (ph.time - c.hitT < AGAIN) return;
  c.hitT = ph.time;
  c.hard = Math.min(1, 0.3 + speed / 250);
  const { tune } = it.cfg;
  const right = !!tune && it.on && n === tune[it.line][it.at];
  if (right) it.at++;
  const left = tune ? tune[it.line].length - it.at : 0;
  ph.tell(it, 'chime', { ball, n, right, left, speed, x: c.x, y: c.y });
  if (!right || left) return;
  it.play = { notes: tune[it.line], i: 0, t: 0.45 };
  const { line } = it;
  it.at = 0;
  it.line = (line + 1) % tune.length;
  ph.tell(it, 'chime:line', { line, left: tune.length - 1 - line });
  if (it.line) return;
  it.play.last = true;
  ph.tell(it, 'chime:tune');
}

export default {
  list: 'chimes',
  defaults: USUAL,
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (![c.a, c.b].every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return ['needs a and b, the ends of its row, like "a": [14, 74], "b": [30, 78]'];
    const err = [];
    if (!STYLES.includes(c.style)) return [`style "${c.style}" is not known: use ${STYLES.map((s) => `"${s}"`).join(', ')}`];
    if (!Array.isArray(c.notes) || !c.notes.length || c.notes.length > 12) return ['notes must be a list of 1 to 12, like ["C5", "E5", "G5"] or [0, 2, 4]'];
    for (const n of c.notes) if (!(Number.isInteger(n) || NOTE.test(n))) err.push(`"${n}" is not a note: write "C5", "F#4" or "Bb4", or a whole number for a step of the machine's scale`);
    if (c.tune !== undefined && !(Array.isArray(c.tune) && c.tune.length && c.tune.every((l) => Array.isArray(l) && l.length && l.every((n) => c.notes[n] !== undefined)))) err.push(`tune must be a list of lines like [[0, 2, 1]], each a list of numbers from 0 to ${c.notes.length - 1}`);
    if ([c.a, c.b].some(([x, y]) => x < 0 || x > L.width || y < 0 || y > L.length)) err.push('its row ends off the table');
    const { len } = row(c);
    const n = c.notes.length;
    if (c.style === 'bars' && len < 1.5 * n) err.push(`its row is ${len.toFixed(1)} cm long, ${n} bars need ${(1.5 * n).toFixed(1)}`);
    if (c.style === 'bells' && n > 1 && len / (n - 1) < 6) err.push(`its bells stand ${(len / (n - 1)).toFixed(1)} cm apart: 6 or more, or a ball gets stuck between them`);
    if (c.style === 'strings' && (len < 1.2 * (n - 1) || !(c.w >= 3 && c.w <= 14))) err.push('its strings must be 1.2 cm or more apart and w 3 to 14 long');
    if (err.length) return err;
    return c.style === 'bars' ? [pocket(L, frame(c))].filter(Boolean) : [];
  },
  build(ph, it) {
    const { a, style } = it.cfg;
    const { len, tx, ty } = row(it.cfg);
    const sides = style === 'bars' ? frame(it.cfg) : null;
    return {
      len, tx, ty,
      sides: sides && [{ ...sides[0] }, ...sides], // hitBlock() leaves the first one out
      all: spots(it.cfg, len).map((s) => ({ s, x: a[0] + s * tx, y: a[1] + s * ty, hitT: -9, hard: 0 })), // hard: how hard it was struck, 0..1
      line: 0, at: 0, play: null,
      last: new Map(), // ball → how far along the strings it was
    };
  },
  set(ph, it, on) {
    it.on = !!on;
    Object.assign(it, { line: 0, at: 0, play: null });
  },
  step(ph, it, h) {
    const p = it.play;
    if (!p || (p.t -= h) > 0) return;
    const n = p.notes[p.i++];
    Object.assign(it.all[n], { hitT: ph.time, hard: 0.5 });
    p.t = GAP;
    const end = p.i === p.notes.length;
    if (end) it.play = null;
    ph.tell(it, 'chime:echo', { n, last: end && !!p.last, x: it.all[n].x, y: it.all[n].y });
  },
  ground(ph, it, b, g) { // one that comes down on it rolls off
    if (!above(b, HIGH)) return;
    if (it.sides) roof(b, g, it.sides.slice(1), HIGH);
    else if (it.cfg.style === 'bells' && it.all.some((c) => Math.hypot(b.x - c.x, b.y - c.y) < BELL)) g.z = HIGH;
  },
  collide(ph, it, b) {
    const { style } = it.cfg;
    if (style === 'strings' || above(b, HIGH)) return;
    if (style === 'bells') {
      it.all.forEach((c, n) => {
        const sp = ph.round(b, c.x, c.y, BELL, BRASS, 0, 0, 0.9);
        if (sp < 0) return;
        unbalance(ph, b);
        if (sp > SOFT) strike(ph, it, n, sp, b);
      });
      return;
    }
    const s = (b.x - it.cfg.a[0]) * it.tx + (b.y - it.cfg.a[1]) * it.ty;
    if (s < -b.r - 1 || s > it.len + b.r + 1) return;
    const sp = hitBlock(ph, b, it.sides, BRASS);
    if (sp <= SOFT) return;
    const n = it.all.length;
    strike(ph, it, Math.max(0, Math.min(n - 1, Math.floor((s / it.len) * n))), sp, b);
  },
  sense(ph, it, b) { // strings: they give way at once, so the ball does not notice
    if (it.cfg.style !== 'strings') return false;
    const dx = b.x - it.cfg.a[0];
    const dy = b.y - it.cfg.a[1];
    const s = dx * it.tx + dy * it.ty;
    if (Math.abs(dy * it.tx - dx * it.ty) > it.cfg.w / 2 || s < -3 || s > it.len + 3 || b.z - b.r > 0.4) { it.last.delete(b.id); return false; }
    const was = it.last.get(b.id) ?? s;
    it.last.set(b.id, s);
    it.all.forEach((c, n) => { if ((was < c.s) !== (s < c.s)) strike(ph, it, n, Math.hypot(b.vx, b.vy), b); });
    return false;
  },
  score: {
    chime: (e) => (e.right ? 10 : 1) * e.item.cfg.points,
    'chime:line': (e) => ({ points: 50 * e.item.cfg.points, say: e.left ? `${e.left} ${e.left > 1 ? 'LINES' : 'LINE'} TO GO` : null }),
    'chime:tune': (e) => ({ points: e.item.cfg.prize, say: 'THE WHOLE TUNE' }),
  },
  sound: {
    chime: (e, play, pan) => {
      play('chime', { style: e.item.cfg.style, note: e.item.cfg.notes[e.n], hard: e.item.all[e.n].hard, slot: `${e.id}${e.n}`, pan: pan(e.x) });
      if (e.right) play('chimeRight', { pan: pan(e.x) });
    },
    'chime:echo': (e, play, pan) => {
      play('chime', { style: e.item.cfg.style, note: e.item.cfg.notes[e.n], hard: 0.5, slot: `${e.id}${e.n}`, pan: pan(e.x) });
      if (e.last) play('chimeTune', {});
    },
  },
  voices: {
    // a steel bar over its tube, a cast bell with its hum and its minor third, a plucked string: each rings as long as its kind does
    chime: (a, p) => {
      const f = typeof p.note === 'string' ? a.midi(keyOf(p.note)) : a.note(p.note ?? 0, 1);
      const g = p.hard ?? 0.6;
      if (p.style === 'strings') {
        [1, 2, 3, 4, 5.02, 6.04].forEach((k, i) => a.tone({ type: i ? 'sine' : 'triangle', f: f * k, dur: 1.7 / (1 + 0.55 * i), gain: (0.2 * g) / (1 + 1.1 * i), a: 0.002 }));
        a.tone({ f: f * 1.003, dur: 1.9, gain: 0.07 * g, a: 0.02 });
        a.noise({ f: f * 4, q: 3, dur: 0.012, gain: 0.25 * g });
      } else if (p.style === 'bells') {
        a.bell({ f, gain: 0.2 * g, dur: 3.4, ratios: [0.5, 1, 1.19, 1.5, 2, 2.66, 4.1], bright: 0.5 + 0.6 * g });
        a.noise({ f: 3200, q: 2, dur: 0.01, gain: 0.4 * g });
      } else {
        a.bell({ f, gain: 0.24 * g, dur: 2.4, ratios: [1, 2.76, 5.4, 8.93], bright: 0.4 + 0.6 * g });
        a.tone({ f: f * 1.002, dur: 2.6, gain: 0.08 * g, a: 0.015 });
        a.noise({ f: 2600, q: 1.5, dur: 0.012, gain: 0.35 * g, body: 0.3 });
      }
    },
    chimeRight: (a) => { for (let i = 0; i < 3; i++) a.tone({ type: 'triangle', f: a.chord(i, 0), dur: 0.9, a: 0.07, gain: 0.05, t: 0.02 }); },
    chimeTune: (a) => {
      for (let i = 0; i < 10; i++) a.bell({ f: a.chord(i, 1), gain: 0.06, dur: 1.1, t: 0.15 + i * 0.06 });
      for (let i = 0; i < 4; i++) a.tone({ type: 'triangle', f: a.chord(i, 0), dur: 2, a: 0.2, gain: 0.08 });
    },
  },
};
