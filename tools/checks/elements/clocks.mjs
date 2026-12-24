import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/clocks.js';
import { heard, soak } from './discs.mjs';

export const example = { clocks: [{ id: 'clock', x: 26, y: 26, r: 3.6, on: true }] };

export default async function clocks(check, { bench, run }) {
  const at = (more = {}) => bench({ clocks: [{ id: 'c', x: 26, y: 30, on: true, ...more }] });
  /** Down the middle, between the flippers. Notes where it was, 60 times a second. */
  const drop = (w, secs = 9, stop = () => false) => {
    const b = w.ph.spawnBall(26, 88, 30, 120);
    const way = [];
    run(w.ph, secs, () => { way.push([b.x, b.y, w.ph.time]); return b.alive && !stop(b); });
    return { b, way };
  };
  {
    const w = at();
    const { b, way } = drop(w, 9, () => w.count('clock', (e) => e.phase === 'go'));
    const [back, go] = ['back', 'go'].map((p) => w.log.find((e) => e.n === 'clock' && e.phase === p));
    const t = go.t - back.t;
    check('a lost ball goes back in time until it is up the table again', b.alive && !w.count('drain') && b.y > 0.3 * 108 && t < 2.5 && w.ph.balls.length === 1, `back up at ${b.y.toFixed(0)} cm after ${t.toFixed(1)} s`);
    // backwards it takes the way it came
    const came = way.filter((p) => p[2] < back.t);
    let off = 0;
    for (const p of way.filter((q) => q[2] > back.t + 0.02 && q[2] < go.t - 0.02)) off = Math.max(off, Math.min(...came.slice(1).map((q, i) => { const o = came[i]; const [dx, dy] = [q[0] - o[0], q[1] - o[1]]; const k = Math.max(0, Math.min(1, ((p[0] - o[0]) * dx + (p[1] - o[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - o[0] - k * dx, p[1] - o[1] - k * dy); })));
    check('along the way it came', off < 0.2, `at most ${off.toFixed(2)} cm beside it`);
    run(w.ph, 0.4);
    const slow = w.ph.pace;
    run(w.ph, 3);
    check('then time runs slowly for a moment, and as ever after that', slow < 0.4 && w.ph.pace === 1 && !w.ph.slowed, `pace ${slow.toFixed(2)}`);
    check('it works once, until the rules light it again', !w.ph.parts.get('c').on && w.count('clock:lit', (e) => !e.on) === 1);
    run(w.ph, 12);
    check('the next time the ball is lost', !b.alive && w.count('drain') === 1);
  }
  {
    const w = at({ on: false });
    const { b } = drop(w);
    check('when it is not lit, a lost ball is lost', !b.alive && w.count('drain') === 1 && !w.count('clock'));
    const each = at({ on: false, each: true });
    each.ph.fresh();
    check('with `each` it is lit with every new ball, without it stays as it was', each.ph.parts.get('c').on && (w.ph.fresh(), !w.ph.parts.get('c').on));
  }
  {
    const w = at();
    const b = w.ph.spawnBall(26, 14);
    run(w.ph, 3, () => b.alive);
    check('a ball that has never been up there is lost, and the clock stays lit', !b.alive && w.ph.parts.get('c').on);
  }
  {
    // it goes right through whatever is in its way back, and the others do not feel it
    const w = at();
    const other = w.ph.spawnBall(40, 60);
    Object.assign(w.ph, { forces: [(o) => { if (o === other) Object.assign(o, { x: 26, y: 40, vx: 0, vy: 0, ux: 0, uy: 0 }); }] });
    const { b } = drop(w, 9, () => w.count('clock', (e) => e.phase === 'back'));
    run(w.ph, 3, () => !w.count('clock', (e) => e.phase === 'go'));
    check('other balls are not in its way', b.y > 32 && w.count('clock', (e) => e.phase === 'go') === 1 && Math.hypot(other.x - 26, other.y - 40) < 0.5);
  }
  {
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, ...d }, benchLayout({})).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ back: 20 }) && wrong({ r: 0 }) && wrong({ x: null }));
  }
  {
    // what it was made of and how big it was have changed since
    const wrong = [];
    for (const [then, now] of [[1.5, 1], [0.6, 1], [1, 1.5]]) {
      const w = bench({ clocks: [{ id: 'c', x: 26, y: 40, on: true }] });
      const b = w.ph.spawnBall(26, 80);
      let hover = true; // up there for a while, so that it has a past
      w.ph.forces.push((o) => { if (hover) Object.assign(o, { x: 26, y: 80, vx: 0, vy: 0, ux: 0, uy: 0 }); });
      w.ph.change(b, { size: then }, 0);
      run(w.ph, 3);
      w.ph.change(b, { size: now }, 0);
      run(w.ph, 0.2);
      hover = false;
      Object.assign(b, { y: 1.2, x: 26, vy: -60, vx: 0 });
      run(w.ph, 8, () => !w.count('clock', (e) => e.phase === 'go'));
      run(w.ph, 1);
      if (!w.count('clock', (e) => e.phase === 'go') || Math.abs(b.r - now * w.ph.r) > 0.01) wrong.push(`${then} then, ${now} now: ${(b.r / w.ph.r).toFixed(2)}`);
    }
    check('a ball that comes back from the past is as big as it was when it was lost', !wrong.length, wrong.join('; '));
  }
  heard(check, part, [['clock', { phase: 'back' }], ['clock', { phase: 'go' }], ['clock:lit', { on: true }]]);
  soak(check, { bench, run }, { clocks: [{ id: 'c', x: 26, y: 30, on: false }], bumpers: [{ id: 'b', x: 26, y: 70, r: 3 }] });
}
