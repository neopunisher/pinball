import { benchLayout } from '../../sim-lib.mjs';
import { bounceOf } from '../../../src/core/physics-config.js';
import part from '../../../src/core/elements/movers.js';
import { anew, goodAdvice, heard, soak } from './discs.mjs';

export const example = {
  movers: [
    { id: 'm', path: [[13, 75], [26, 80], [42, 74]] },
    { id: 'p', x: 26, y: 66 },
  ],
};

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const f1 = (n) => n.toFixed(1);

export default async function movers(check, { bench, run }) {
  const one = (def, rest = {}) => { const w = bench({ movers: [{ id: 'm', ...def }], ...rest }); w.it = w.ph.parts.get('m'); return w; };
  const LINE = [[12, 60], [40, 60]];

  // --- the ways it moves
  {
    const w = one({ path: [[12, 60], [26, 70], [40, 60]], secs: 4 });
    const ends = [];
    let was = 0;
    for (let i = 0; i < 600 * 9; i++) {
      const { x, y } = w.it;
      w.ph.substep(w.ph.h);
      if (was > 0 && w.it.vx <= 0) ends.push({ t: w.ph.time, x, y });
      was = w.it.vx;
    }
    check('it goes to the end of its path and back in the given time', ends.length === 2 && Math.abs(ends[1].t - ends[0].t - 4) < 0.02 && Math.hypot(ends[0].x - 40, ends[0].y - 60) < 0.1, `every ${(ends[1]?.t - ends[0]?.t).toFixed(2)} s`);
    // a ball feels the speed it is told: that has to be the speed at which the obstacle really moves
    let slip = 0;
    for (const def of [{ path: LINE, secs: 2 }, { x: 26, y: 72, secs: 2 }]) {
      const m = one(def);
      for (let i = 0; i < 600 * 3; i++) {
        const { x, y } = m.it;
        m.ph.substep(m.ph.h);
        slip = Math.max(slip, Math.hypot((m.it.x - x) / m.ph.h - m.it.vx, (m.it.y - y) / m.ph.h - m.it.vy));
      }
    }
    check('it moves as fast as it tells the ball', slip < 0.3, `at most ${slip.toFixed(2)} cm/s apart`);
    const p = one({ x: 26, y: 72, len: 14, swingDeg: 35, atDeg: 250, secs: 2.5 });
    const seen = { lo: 999, hi: -999, far: 0, zero: [] };
    let before = null;
    for (let i = 0; i < 600 * 6; i++) {
      p.ph.substep(p.ph.h);
      const a = (Math.atan2(p.it.y - 72, p.it.x - 26) * 180) / Math.PI + 360;
      seen.lo = Math.min(seen.lo, a);
      seen.hi = Math.max(seen.hi, a);
      seen.far = Math.max(seen.far, Math.abs(Math.hypot(p.it.x - 26, p.it.y - 72) - 14));
      if (before != null && before < 250 && a >= 250) seen.zero.push(p.ph.time);
      before = a;
    }
    check('a pendulum swings about its post, as wide and as often as asked', Math.abs(seen.lo - 215) < 0.5 && Math.abs(seen.hi - 285) < 0.5 && seen.far < 1e-9 && Math.abs(seen.zero[1] - seen.zero[0] - 2.5) < 0.02, `${f1(seen.lo)}° to ${f1(seen.hi)}°, every ${(seen.zero[1] - seen.zero[0]).toFixed(2)} s`);
  }

  // --- what a heavy moving thing covered in rubber does to a ball: v = V + e (V - u)
  {
    const w = one({ path: LINE, secs: 3 }, { physics: LEVEL });
    const b = w.ph.spawnBall(26, 60);
    let v = 0;
    while (!b.vx && w.ph.time < 3) { v = w.it.vx; w.ph.substep(w.ph.h); }
    const want = v * (1 + bounceOf(w.ph.mats.rubber, v));
    check('it pushes a ball that it runs into', v > 20 && Math.abs(b.vx - want) < 1, `at ${f1(v)} cm/s the ball gets ${f1(b.vx)}, expected ${f1(want)}`);
    check('and tells so', w.count('mover') === 1 && w.log.at(-1).ball === b && Math.abs(w.log.at(-1).speed - v) < 1 && w.log.at(-1).x === w.it.x);

    const hit = (kick, V) => { const h = one({ path: LINE, on: false, kick }, { physics: { ...LEVEL, coilSpread: 0 } }); const q = h.ph.spawnBall(12, 50, 0, V); let out = 0; run(h.ph, 0.4, () => { out = Math.min(out, q.vy); }); return { out: -out, n: h.count('mover'), w: h }; };
    const soft = hit(0, 200);
    check('a ball bounces off it', Math.abs(soft.out - 200 * bounceOf(soft.w.ph.mats.rubber, 200)) < 25 && soft.n === 1, `from 200 cm/s at ${f1(soft.out)} cm/s, told ${soft.n} time`);
    const hard = hit(240, 60);
    check('with a kick it throws the ball off', Math.abs(hard.out - 240) < 8 && hard.n === 1, `from 60 cm/s at ${f1(hard.out)} cm/s`);
    check('a mere touch is not reported', hit(0, 15).n === 0);
  }

  // --- a ball between it and a wall: it has to give way before it pushes the ball into either of them
  for (const [what, def, balls, caught] of [
    ['a ball that lies at the wall', { path: [[26, 60], [3.5, 60]], secs: 3 }, [[1.4, 60]], true],
    ['two balls in a row at the wall', { path: [[26, 60], [4.5, 60]], secs: 2 }, [[1.4, 60], [4.2, 60]], true],
    ['the fastest one that is allowed', { path: [[26, 60], [3.2, 60]], secs: 0.48 }, [[1.4, 60]], true],
    ['one that drives a ball before it to the wall', { path: [[26, 60], [5, 60]], secs: 1.5 }, [[8, 60]], false],
    ['a pendulum that sweeps along the wall', { x: 14, y: 72, len: 12, swingDeg: 70, secs: 2 }, [[1.4, 67.2]], false],
  ]) {
    const w = one(def, { physics: { tiltDeg: 0.0001 } });
    const list = balls.map(([x, y]) => w.ph.spawnBall(x, y));
    let wall = 9;
    let deep = 0;
    let turned = 0;
    let dir = 1;
    for (let i = 0; i < 600 * 6; i++) {
      w.ph.substep(w.ph.h);
      for (const b of list) { wall = Math.min(wall, b.x); deep = Math.max(deep, 1.6 + 1.35 - Math.hypot(b.x - w.it.x, b.y - w.it.y)); }
      if (w.it.dir !== dir) { turned++; dir = w.it.dir; }
    }
    check(`${what}: ${caught ? 'it turns back' : 'the ball slips away'}`, (caught ? turned > 0 : turned === 0) && wall > 1 && deep < 0.35, `pressed ${Math.max(0, 1.35 - wall).toFixed(2)} cm into the wall and ${Math.max(0, deep).toFixed(2)} cm into the obstacle at most, turned ${turned} times`);
  }

  // --- over it and under it
  {
    const w = one({ path: LINE, on: false });
    const b = w.ph.spawnBall(12, 52, 0, 200);
    Object.assign(b, { z: 6, vz: 40 });
    run(w.ph, 0.08);
    check('a ball that is high enough flies over it', b.y > 65 && b.vy > 180 && !w.count('mover'));
    const t = one({ path: LINE, on: false });
    const q = Object.assign(t.ph.spawnBall(12.4, 60), { z: 7 });
    let most = 0;
    for (let i = 0; i < 400; i++) { const { x, y } = q; t.ph.substep(t.ph.h); most = Math.max(most, Math.hypot(q.x - x, q.y - y)); }
    check('one that comes down on top of it rolls off', most < 0.5 && Math.hypot(q.x - 12, q.y - 60) > 2.9, `at most ${most.toFixed(2)} cm in one step`);
    const p = one({ x: 26, y: 66, on: false });
    const c = p.ph.spawnBall(20, 60, 150, 0);
    run(p.ph, 0.08);
    check('a ball rolls through under the arm of a pendulum', Math.abs(c.vx - 150) < 2 && c.x > 31);
    const d = p.ph.spawnBall(26.1, 72, 0, -120);
    run(p.ph, 0.08);
    check('but not through its post', d.vy > 0);
  }

  // --- off and on
  for (const [what, def, home] of [['a path', { path: LINE, secs: 5 }, [12, 60]], ['a pendulum', { x: 26, y: 66 }, [26, 54]]]) {
    const w = one(def);
    run(w.ph, 1.2);
    w.ph.setPart('m', false);
    run(w.ph, 6);
    const [x, y] = [w.it.x, w.it.y];
    run(w.ph, 1);
    check(`${what}: off, it goes to where it begins and stands`, Math.hypot(x - home[0], y - home[1]) < 0.1 && w.it.x === x && w.it.y === y && w.it.vx === 0);
    w.ph.setPart('m', true);
    run(w.ph, 1);
    check(`${what}: on, it goes on`, Math.hypot(w.it.x - x, w.it.y - y) > 3);
  }
  {
    const { score } = one({ path: LINE }).it.el;
    check('a hit scores', score.mover({ def: {} }).points === 500 && score.mover({ def: { points: 0 } }).points === 0);
  }

  {
    const { ph, it } = one({ path: LINE });
    const off = (z) => { const b = ph.spawnBall(it.x + 1, it.y); b.z = z; it.el.collide(ph, it, b); ph.removeBall(b); return Math.hypot(b.x - it.x, b.y - it.y); };
    const at = [off(-1.4), off(-1), off(ph.r)];
    check('it passes over a ball that lies deep in a bowl, and touches what sticks out of it', at[0] === 1 && Math.abs(at[1] - 1.6 - Math.sqrt(ph.r ** 2 - 1)) < 0.01 && Math.abs(at[2] - 1.6 - ph.r) < 0.01, at.map((v) => v.toFixed(2)).join(', '));
  }

  const says = (def, re) => { try { benchLayout({ movers: [{ id: 'm', ...def }] }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  check('it names what is wrong with an obstacle', says({ x: 26 }, /needs a path/) && says({ path: [[20, 60]] }, /needs a path/) && says({ path: LINE, r: 9 }, /r must be/) && says({ path: LINE, r: '2' }, /r must be/)
    && says({ path: LINE, secs: 0.5 }, /176 cm\/s, so secs at least 0\.6/) && says({ path: LINE, secs: -3 }, /secs must be/) && says({ x: 26, y: 66, len: 4 }, /caught between it and its post/) && says({ path: [[3, 60], [40, 60]] }, /while it is off.*between it and "wallL"/)
    && says({ x: 2, y: 66 }, /between its post and "wallL"/) && says({ path: LINE, kick: 900 }, /kick must be/)
    && says({ path: LINE, gait: 'fly' }, /gait must be walk or drift/) && says({ x: 26, y: 66, parts: [{ shape: 'box', size: [2, 2, 3] }] }, /cannot hang from an arm/)
    && says({ path: [[40, 60], [3, 60]] }, null) && says({ x: 26, y: 66 }, null) && says({ path: LINE }, null));
  goodAdvice(check, 'movers', [[{ path: [[10, 60], [31.3, 66]], secs: 0.3 }, 'secs', 'secs at least'], [{ path: [[10, 60], [35, 70]], secs: 0.4 }, 'secs', 'secs at least'], ...[1.03, 1.58, 2.21].map((r) => [{ r, len: 3 }, 'len', 'len at least'])]);

  // the closed housings of other parts are as solid as a wall
  const beside = (list, x) => { try { benchLayout({ [list]: [{ id: 'box', x: 30, y: 60 }], movers: [{ id: 'm', x, y: 64, len: 12 }] }); return 'nothing'; } catch (e) { return e.message; } };
  const taken = ['captives', 'varis', 'rotos'].filter((l) => !/"box"/.test(beside(l, l === 'rotos' ? 25.5 : 25)) || beside(l, 18) !== 'nothing');
  check('its post may not stand where a ball would lie between it and a captive ball, a varitarget or a roto', !taken.length, taken.join(', '));

  anew(check, { bench }, 'movers', { path: LINE });
  heard(check, part, [['mover', { speed: 80 }], ['mover', { speed: 80, def: { kick: 200 } }]]);
  soak(check, { bench, run }, { movers: [...example.movers, { id: 'k', path: [[44, 50], [6, 56]], secs: 3, kick: 200, r: 2.2 }, { id: 'q', x: 12, y: 44, len: 9, atDeg: 0, swingDeg: 60, secs: 2, r: 1.2 }] });
}
