import { benchLayout } from '../../sim-lib.mjs';
import part, { inkOf, STEP } from '../../../src/core/elements/inks.js';
import { anew, goodAdvice, heard, soak } from './discs.mjs';

export const example = { inks: [
  { id: 'stone', x: 26, y: 44, r: 3 },
  { id: 'moon', kind: 'seal', x: 15, y: 66, mark: 'moon' },
  { id: 'carp', kind: 'seal', x: 26, y: 72, mark: 'carp' },
  { id: 'peak', kind: 'seal', x: 37, y: 66, mark: 'peak' },
] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const STONE = { id: 'stone', x: 26, y: 40 };
const MOON = { id: 'moon', kind: 'seal', x: 26, y: 60 };
const phases = (log, but = []) => log.filter((e) => e.n === 'ink' && !but.includes(e.phase)).map((e) => e.phase).join();

/** A hand leads the ball along a line, at `speed`. It goes on at its end. */
function lead(ph, b, pts, speed = 80) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const far = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(far / 0.2));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const at = { x: ax + ((bx - ax) * k) / n, y: ay + ((by - ay) * k) / n, z: b.r, vz: 0, vx: (speed * (bx - ax)) / far, vy: (speed * (by - ay)) / far };
      Object.assign(b, at, { ux: at.vx, uy: at.vy });
      ph.substep(ph.h);
      Object.assign(b, at);
    }
  }
}
/** Once round x, y and a little further, from its lowest point and slowly outwards: coming from below, the stroke crosses itself. */
const round = (x, y, r, turns = 1.12, n = 60) => Array.from({ length: Math.ceil(n * turns) + 1 }, (_, i) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; const far = r * (1 + (0.1 * i) / n); return [x + far * Math.cos(a), y + far * Math.sin(a)]; });
/** A table with a ball that has just taken ink from the stone. */
function inked(bench, parts, opts) {
  const w = bench({ ...parts, inks: [STONE, ...(parts.inks || [])], physics: { ...LEVEL, ...parts.physics } }, opts);
  const b = w.ph.spawnBall(26, 40, 0, 0);
  for (let i = 0; i < 3; i++) w.ph.substep(w.ph.h);
  return { ...w, b, ink: () => inkOf(w.ph).brushes.get(b)?.ink ?? 0 };
}
const drawn = (ph) => inkOf(ph).strokes.reduce((n, s) => n + s.x.reduce((far, x, i) => far + (i ? Math.hypot(x - s.x[i - 1], s.y[i] - s.y[i - 1]) : 0), 0), 0);
const pay = (log) => log.filter((e) => e.n === 'ink').reduce((n, e) => n + part.score.ink(e), 0);

export default async function inks(check, { bench, run }) {
  {
    const { ph, log } = bench({ inks: [STONE, MOON], physics: LEVEL });
    const b = ph.spawnBall(26, 50, 0, 0);
    lead(ph, b, [[26, 50], [26, 70], [10, 70]]);
    check('a clean ball draws nothing', inkOf(ph).strokes.length === 0 && !phases(log), `${inkOf(ph).strokes.length} strokes`);
    lead(ph, b, [[26, 30], [26, 38]]);
    const m = inkOf(ph).brushes.get(b);
    const dip = log.find((e) => e.n === 'ink');
    check('a ball that rolls over the stone takes ink for so many cm of line, and says so', phases(log) === 'load' && dip.line === 180 && dip.id === 'stone' && dip.ball === b && m.ink > 170, `${phases(log)}, ${m?.ink.toFixed(0)} cm`);
    lead(ph, b, [[26, 38], [26, 50], [40, 50]]);
    const [s] = inkOf(ph).strokes;
    const end = s.x.length - 1;
    const off = Math.max(...s.x.map((x, i) => (s.y[i] < 50 ? Math.abs(x - 26) : Math.abs(s.y[i] - 50))));
    check('and draws a stroke exactly where it rolls', inkOf(ph).strokes.length === 1 && Math.abs(s.x[end] - 40) < STEP && Math.abs(s.y[end] - 50) < 0.01 && off < 0.3 && Math.abs(drawn(ph) - 27.4) < 1, `${drawn(ph).toFixed(1)} cm of 27.4, ${off.toFixed(2)} cm beside the way at most`);
    check('which uses the ink up as it goes', Math.abs(180 - m.ink - drawn(ph)) < 1.5, `${(180 - m.ink).toFixed(1)} cm used for ${drawn(ph).toFixed(1)} cm of line`);
  }
  {
    const slow = inked(bench, {});
    lead(slow.ph, slow.b, [[26, 44], [26, 70]], 25);
    const fast = inked(bench, {});
    lead(fast.ph, fast.b, [[26, 44], [26, 70]], 320);
    const [a, z] = [slow, fast].map((w) => inkOf(w.ph).strokes[0].w.at(-1));
    check('a slow ball draws a wide stroke, a fast one a thin one', a > 1.1 && z < 0.5, `${a.toFixed(2)} and ${z.toFixed(2)} cm`);
  }
  {
    const { ph, log, b, ink } = inked(bench, { inks: [MOON, { id: 'far', kind: 'seal', x: 42, y: 60 }] });
    lead(ph, b, [[26, 44], ...round(26, 60, 8)]);
    const seal = log.find((e) => e.phase === 'hit');
    const ring = log.find((e) => e.phase === 'ring');
    check('a stroke that crosses itself closes a ring, and a seal inside it is ringed', phases(log) === 'load,hit,ring' && seal.id === 'moon' && seal.ring === true && seal.ball === b, phases(log));
    check('the ring says what it holds', ring?.held === 1 && ring.seals.join() === 'moon' && !ring.parts.length && Math.abs(ring.area / (Math.PI * 64) - 1.1) < 0.1 && ring.id === 'stone', `${ring?.held} thing, ${ring?.area.toFixed(0)} cm²`);
    check('a seal outside it is not', ph.parts.get('far').rings === 0 && ph.parts.get('moon').rings === 1);
    check('a seal pays its points, and the ring for what it holds', pay(log) === 100 + 2500 + 500, `${pay(log)}`);
    const S = inkOf(ph);
    const loop = S.strokes.find((s) => s.ring);
    const live = S.strokes.find((s) => s.endT < 0);
    check('the ring is cut out of the stroke, which goes on from where it met itself', loop?.why === 'ring' && loop.endT >= 0 && live && S.rings.length === 1 && S.rings[0].pts.length > 40 && Math.max(...live.y) < 57, `${S.strokes.map((s) => s.why || 'live')}`);
    const left = ink();
    lead(ph, b, [[b.x, b.y], [36, 56], [36, 72], [50, 72], [50, 50], [30, 58]]);
    check('so the same ink closes a second one', phases(log) === 'load,hit,ring,hit,ring' && log.at(-2).id === 'far' && left > 100 && ink() < left, `${phases(log)}, ${ink().toFixed(0)} cm left`);
  }
  {
    const { ph, log, b } = inked(bench, { inks: [MOON] });
    lead(ph, b, [[26, 44], ...round(40, 70, 6)]);
    check('a ring around nothing is only pretty: it says `loop`, and pays nothing', phases(log) === 'load,loop' && pay(log) === 100 && inkOf(ph).rings[0].held === 0, `${phases(log)}, ${pay(log)} points`);
    lead(ph, b, [[b.x, b.y], [26, 50], ...round(26, 60.6, 1.4)]);
    check('a loop as small as a coin is no ring, and a seal on the line itself is not inside it', phases(log) === 'load,loop' && inkOf(ph).strokes.some((s) => s.why === 'snip'), phases(log));
    lead(ph, b, [[b.x, b.y], [25, 54], [25, 66], [25.2, 54]]);
    check('nor is one as thin as a hair', phases(log) === 'load,loop', phases(log));
  }
  {
    const parts = {
      standups: [{ id: 'st', a: [22, 62], b: [26, 62] }],
      drops: [{ id: 'd1', bank: 'A', a: [28, 58], b: [28, 61] }],
      bumpers: [{ id: 'pop', x: 24, y: 56, r: 2 }, { id: 'out', x: 44, y: 60, r: 2 }],
      rollovers: [{ id: 'lane', x: 30, y: 64, r: 1.2 }],
      toys: [{ id: 'toy', x: 21, y: 59, r: 1.5 }],
    };
    const { ph, log, b } = inked(bench, parts);
    lead(ph, b, [[26, 44], ...round(26, 60, 10)]);
    const hit = log.filter((e) => e.ring && e.n !== 'ink');
    const ring = log.find((e) => e.phase === 'ring');
    check('targets, drop targets, bumpers, toys and lanes inside a ring are hit as if by a ball', hit.map((e) => `${e.n} ${e.id}`).sort().join() === 'bash toy,bumper pop,drop d1,rollover lane,standup st' && hit.every((e) => e.ball === b), hit.map((e) => `${e.n} ${e.id}`).join());
    check('a drop target goes down, and says which bank it belongs to', ph.drops[0].down && hit.find((e) => e.n === 'drop').bank === 'A');
    check('and the ring pays for all it holds', ring?.held === 5 && part.score.ink(ring) === 500 * 25 && ring.parts.length === 5, `${ring?.held} things`);
    const few = inked(bench, { ...parts, physics: { inks: { plays: ['bumper'] } } });
    lead(few.ph, few.b, [[26, 44], ...round(26, 60, 10)]);
    check('`plays` says what a ring hits', few.log.filter((e) => e.ring).map((e) => e.id).join() === 'pop', few.log.filter((e) => e.ring).map((e) => e.id).join());
  }
  {
    const { ph, log, b, ink } = inked(bench, { inks: [{ ...STONE, id: 'small', x: 10, y: 30, line: 60 }] });
    lead(ph, b, [[26, 44], [26, 80], [40, 80]]);
    check('with more ink than a stone gives, a ball keeps what it has', ink() > 120 && phases(log) === 'load', `${ink().toFixed(0)} cm`);
    const { ph: p2, log: l2 } = bench({ inks: [{ ...STONE, line: 60 }, MOON], physics: LEVEL });
    const c = p2.spawnBall(26, 40, 0, 0);
    lead(p2, c, [[26, 40], [26, 52], ...round(26, 60, 8, 2)]);
    const S = inkOf(p2);
    check('the ink runs out: the ball says `dry`, and draws no more', phases(l2) === 'load,dry' && Math.abs(drawn(p2) - 60) < 2 && S.strokes.length === 1 && S.strokes[0].why === 'dry', `${phases(l2)}, ${drawn(p2).toFixed(1)} cm`);
    const d = S.strokes[0].d;
    check('the end of the stroke is drawn with a dry brush', d[0] === 0 && d[Math.floor(d.length / 2)] === 0 && d.at(-1) > 0.9 && d.at(-8) > 0.1, `${d.at(-8).toFixed(2)}, ${d.at(-1).toFixed(2)}`);
    run(p2, 13);
    check('a finished stroke stays on the paper for `keep` seconds', S.strokes.length === 0, `${S.strokes.length} left after 13 s`);
  }
  {
    const { ph, log, b, ink } = inked(bench, { inks: [MOON] });
    lead(ph, b, [[26, 44], [26, 52]]);
    ph.action(true);
    ph.action(false);
    const had = ink();
    lead(ph, b, [[26, 52], ...round(26, 60, 8)]);
    check('the launch button lifts the brush: it draws nothing and uses no ink', phases(log) === 'load,lift' && ink() === had && inkOf(ph).strokes.length === 1 && inkOf(ph).strokes[0].why === 'lift', `${phases(log)}, ${had.toFixed(0)} → ${ink().toFixed(0)}`);
    ph.action(true);
    ph.action(false);
    lead(ph, b, [[b.x, b.y], [26, 44], ...round(26, 60, 8, 1.03)]);
    check('and sets it down again', phases(log) === 'load,lift,down,hit,ring', phases(log));
    ph.action(true);
    lead(ph, b, [[26, 34], [26, 44]]);
    check('fresh ink sets it down, too', inkOf(ph).up === false && phases(log).endsWith('lift,load'), phases(log));
    const none = bench({ inks: [STONE], physics: LEVEL });
    none.ph.spawnBall(10, 60, 0, 0);
    none.ph.action(true);
    check('without ink the button does nothing', !phases(none.log));
    const fixed = inked(bench, { physics: { inks: { button: false } } });
    fixed.ph.action(true);
    check('`button: false` leaves the brush down', !inkOf(fixed.ph).up && phases(fixed.log) === 'load');
  }
  {
    const { ph, b } = inked(bench, {});
    lead(ph, b, [[26, 44], [26, 56]]);
    b.z = 4;
    for (let i = 0; i < 60; i++) { Object.assign(b, { z: 4, vz: 0, y: 56 + i * 0.3 }); ph.substep(ph.h); }
    const S = inkOf(ph);
    const flown = S.strokes.length === 1 && S.strokes[0].why === 'air' && Math.abs(S.strokes[0].y.at(-1) - 56) < 1;
    lead(ph, b, [[26, 74], [26, 80]]);
    check('in the air it draws nothing: the stroke ends, and a new one begins where the ball comes down', flown && S.strokes.length === 2 && S.strokes[1].y[0] > 73, `${S.strokes.map((s) => `${s.y[0].toFixed(0)}-${s.y.at(-1).toFixed(0)}`)}`);
    Object.assign(b, { x: 10, y: 40 });
    ph.substep(ph.h);
    lead(ph, b, [[10, 40], [10, 50]]);
    check('a ball that is taken somewhere else leaves no line from here to there', S.strokes.length === 3 && Math.abs(S.strokes[2].x[0] - 10) < 0.01, `${S.strokes.length} strokes`);
  }
  {
    const { ph, log } = bench({ inks: [STONE, MOON], physics: LEVEL });
    ph.setPart('stone', false);
    const b = ph.spawnBall(26, 36, 0, 0);
    lead(ph, b, [[26, 36], [26, 50]]);
    check('switched off, a stone is dry', !phases(log) && !inkOf(ph).brushes.size);
    const c = ph.spawnBall(40, 70, 0, 0);
    ph.setPart('stone', true, { line: 300, dip: true });
    const got = [b, c].map((x) => inkOf(ph).brushes.get(x)?.ink);
    check('the rules can give a stone more ink, and ink every ball in play at once', got.join() === '300,300' && phases(log) === 'load,load' && ph.parts.get('stone').line === 300, got.join());
    ph.setPart('moon', false);
    lead(ph, b, [[26, 50], ...round(26, 60, 8)]);
    check('a seal that is switched off cannot be ringed', phases(log) === 'load,load,loop', phases(log));
    ph.emit('drain', { ball: c });
    ph.fresh();
    const S = inkOf(ph);
    check('a new ball begins clean, and the stone gives what the table says again', S.brushes.size === 0 && ph.parts.get('stone').line === 180 && ph.parts.get('moon').on && S.strokes.every((s) => s.endT >= 0), `${S.brushes.size} brushes`);
  }
  {
    const a = inked(bench, { inks: [MOON] });
    const lost = a.ph.spawnBall(26, 40, 0, 0);
    a.ph.substep(a.ph.h);
    lead(a.ph, lost, [[26, 40], [30, 50]]);
    a.ph.removeBall(lost);
    const S = inkOf(a.ph);
    check('a ball that is taken away takes its brush with it', S.brushes.size === 1 && S.strokes.every((s) => s.ball !== lost) && S.strokes.some((s) => s.why === 'lost'));
    lead(a.ph, a.b, [[26, 44], [18, 52], [34, 52], [34, 60]]);
    lead(a.ph, lost, [[26, 70], [26, 44]]);
    check('only a ball\'s own stroke closes its ring', !phases(a.log).includes('loop') && !phases(a.log).includes('ring'), phases(a.log));
  }
  {
    const says = (d, more = {}) => { try { benchLayout({ inks: [{ id: 'p', x: 26, y: 60, ...d }], ...more }); return ''; } catch (e) { return e.message; } };
    const all = [says({ kind: 'stamp' }), says({ kind: 'seal', mark: 'dragon' }), says({ r: 9 }), says({ line: 5 }), says({ x: 2, y: 60 }), says({ kind: 'seal', r: 5 }), says({}, { physics: { inks: { plays: ['spinner'] } } })];
    check('a stone or seal that cannot be built says why', all.every(Boolean) && all[0].includes('seal') && all[1].includes('moon') && all[4].includes('does not lie on the table') && all[6].includes('spinner'), all.map((s) => s.slice(0, 60)).join(' | '));
    check('a good one is accepted as it is', !says({}) && !says({ kind: 'seal' }) && !says({ kind: 'seal', mark: 'carp', r: 2, points: 5000 }) && !says({ line: 400, r: 2 }));
    goodAdvice(check, 'inks', [[{ r: 9 }, 'r', 'r must be between 1.2 and'], [{ line: 5 }, 'line', 'line must be between'], [{ kind: 'seal', r: 0.2 }, 'r', 'r must be between']]);
    const two = benchLayout({ inks: [{ id: 'a', kind: 'seal', x: 10, y: 60 }, { id: 'b', kind: 'seal', x: 20, y: 60 }, { id: 'c', kind: 'seal', x: 30, y: 60, mark: 'wave' }] });
    const { ph } = bench({ inks: two.inks });
    check('seals without a mark each get another', ph.el.inks.map((it) => it.mark).join() === 'moon,carp,wave', ph.el.inks.map((it) => it.mark).join());
  }
  {
    const runOnce = (seed) => {
      const { ph, log } = bench({ ...example, bumpers: [{ id: 'pop', x: 20, y: 80, r: 2 }, { id: 'pop2', x: 32, y: 82, r: 2 }] }, { seed });
      for (let i = 0; i < 6; i++) { ph.spawnBall(22 + 1.5 * i, 36, 40 * (i - 3), 260 + 30 * i); run(ph, 3); }
      return `${phases(log)} ${inkOf(ph).drawn} ${inkOf(ph).made}`;
    };
    const [a, b] = [runOnce(3), runOnce(3)];
    const { ph: p9 } = bench({ inks: [{ id: 'stone', x: 26, y: 40 }] });
    inkOf(p9).strokes.push({ n: 1, ball: null, x: [20, 30], y: [60, 60], w: [1, 1], t: [90, 90], d: [0, 0], from: 0, len: 10, rev: 0, endT: 90, why: 'dry', ring: 1 });
    inkOf(p9).rings.push({ n: 1, t: 90, pts: [], held: 1 });
    run(p9, 0.1);
    check('a game begins on clean paper, though its clock may stand earlier than in the last one', !inkOf(p9).strokes.length && !inkOf(p9).rings.length);
    check('the same game draws the same strokes', a === b && a.includes('load'), a.slice(0, 80));
  }
  heard(check, part, [
    ['ink', { phase: 'load' }], ['ink', { phase: 'hit' }], ['ink', { phase: 'ring', held: 1 }], ['ink', { phase: 'ring', held: 3 }],
    ['ink', { phase: 'loop' }], ['ink', { phase: 'dry' }], ['ink', { phase: 'lift' }], ['ink', { phase: 'down' }],
  ]);
  anew(check, { bench }, 'inks', { x: 26, y: 60 });
  anew((name, ok) => check(`${name} (a seal)`, ok), { bench }, 'inks', { kind: 'seal', x: 26, y: 60 });
  soak(check, { bench, run }, example);
}
