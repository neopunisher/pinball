import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/portals.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { portals: [{ id: 'blue', x: 12, y: 58, faceDeg: 0, to: 'orange', color: '#3aa0ff' }, { id: 'orange', x: 40, y: 74, faceDeg: 200, to: 'blue', color: '#ff8a2a' }] };

const pair = (a, b, more = {}) => ({ portals: [{ id: 'a', to: 'b', ...a, ...more }, { id: 'b', to: 'a', ...b, ...more }] });
const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const deg = (r) => (r * 180) / Math.PI;

export default async function portals(check, { bench, run }) {
  // --- what goes in comes out: as fast, as far off the middle, and at the same angle to the ring
  {
    let worst = 0;
    let off = 0;
    for (const [fa, fb] of [[90, 90], [90, 0], [0, 210], [45, 300], [180, 90]]) for (const lean of [-50, 0, 35]) for (const aim of [-1.4, 0, 1.4]) {
      const w = bench({ ...pair({ x: 20, y: 50, faceDeg: fa }, { x: 34, y: 66, faceDeg: fb }), physics: LEVEL });
      const A = (fa * Math.PI) / 180;
      const [nx, ny] = [Math.cos(A), Math.sin(A)];
      const go = A + Math.PI + (lean * Math.PI) / 180;
      const [ux, uy] = [Math.cos(go), Math.sin(go)];
      const at = [20 + nx - aim * ny, 50 + ny + aim * nx];
      const b = w.ph.spawnBall(at[0] - 5 * ux, at[1] - 5 * uy, 200 * ux, 200 * uy);
      const v0 = () => Math.hypot(b.vx, b.vy);
      run(w.ph, 0.2, () => !w.count('portal'));
      const B = (fb * Math.PI) / 180;
      const out = Math.atan2(b.vy, b.vx);
      const want = B + (lean * Math.PI) / 180;
      const miss = Math.abs(deg(Math.atan2(Math.sin(out - want), Math.cos(out - want))));
      worst = Math.max(worst, miss, Math.abs(v0() - 200) / 2, Math.abs(b.ux - b.vx), Math.abs(b.uy - b.vy));
      const e = w.log.find((x) => x.n === 'portal' && x.phase === 'out');
      const side = e ? (e.y - 66) * Math.cos(B) - (e.x - 34) * Math.sin(B) : 99;
      off = Math.max(off, Math.abs(Math.abs(side) - Math.abs(aim)));
    }
    check('a ball comes out of the other ring as fast as it went in, at the same angle and still rolling', worst < 1.5 && off < 0.35, `at most ${worst.toFixed(2)} off, ${off.toFixed(2)} cm to the side`);
  }
  {
    const w = bench({ ...pair({ x: 26, y: 50, faceDeg: 90 }, { x: 40, y: 80, faceDeg: 270 }), physics: LEVEL });
    const b = w.ph.spawnBall(26, 44, 0, 200);
    run(w.ph, 0.15);
    const back = b.y > 60 && !w.count('portal');
    w.ph.setPart('b', false);
    Object.assign(b, { x: 26, y: 58, vx: 0, vy: -200, ux: 0, uy: -200 });
    run(w.ph, 0.1);
    check('from behind, or while one of the two is off, it is not there', back && b.y < 45 && !w.count('portal'));
  }
  // --- in front of a wall, at every speed: none bounces off it, none gets behind it
  {
    let missed = 0;
    let behind = 0;
    for (let i = 0; i < 60; i++) {
      const w = bench({ ...pair({ x: 26, y: 60, faceDeg: 270 }, { x: 12, y: 80, faceDeg: 270 }), walls: [{ id: 'back', mat: 'wood', pts: [[18, 60.6], [34, 60.6]] }] }, { seed: i + 1 });
      const v = 100 + 13 * i;
      w.ph.spawnBall(24.5 + (3 * (i % 7)) / 6, 48 + (i % 5) * 0.37, 0, v);
      run(w.ph, 0.4, () => !w.count('portal') && !(w.ph.balls[0].y > 60.6 && (behind++, true)));
      if (!w.count('portal')) missed++;
    }
    check('it takes a shot of any speed before the wall behind does', !missed && !behind, `${missed} of 60 bounced off, ${behind} got through`);
  }
  // --- a door that leads somewhere else each time
  {
    const three = (every) => bench({ portals: [{ id: 'a', x: 26, y: 50, faceDeg: 270, to: ['b', 'c', 'd'], every }, ...['b', 'c', 'd'].map((id, i) => ({ id, x: 10 + 14 * i, y: 85, faceDeg: 90, to: 'a' }))], physics: LEVEL });
    const outs = (w) => w.log.filter((e) => e.n === 'portal' && e.phase === 'out').map((e) => e.id).join('');
    const shoot = (w) => { w.ph.balls = []; w.ph.spawnBall(26, 44, 0, 200); run(w.ph, 0.1); };
    const w = three(0);
    for (let i = 0; i < 5; i++) shoot(w);
    const v = three(0.5);
    for (let i = 0; i < 4; i++) { shoot(v); run(v.ph, 0.4); }
    check('a door with several places behind it leads to them in turn: one for each ball, or one after the other as time goes by', outs(w) === 'bcdbc' && outs(v) === 'bcdb', `${outs(w)}, ${outs(v)}`);
  }
  // --- in a lane as narrow as the plunger's
  {
    let missed = 0;
    for (let i = 0; i < 24; i++) {
      const w = bench({ portals: [{ id: 'a', x: 30, y: 70, r: 2, faceDeg: 270, to: 'b' }, { id: 'b', x: 10, y: 80, faceDeg: 270, to: 'a' }], walls: [{ id: 'l', mat: 'wood', pts: [[28, 40], [28, 71], [32, 71], [32, 40]] }] }, { seed: i + 1 });
      w.ph.spawnBall(29.4 + (i % 5) * 0.3, 42, 4 * (i % 3) - 4, 90 + 25 * i);
      run(w.ph, 1.2, () => !w.count('portal'));
      if (!w.count('portal')) missed++;
    }
    check('at the end of a lane as narrow as the plunger lane it takes every ball', !missed, `${24 - missed} of 24`);
  }
  // --- falling for ever: one below the other
  {
    const w = bench(pair({ x: 26, y: 40, faceDeg: 90 }, { x: 26, y: 70, faceDeg: 270 }));
    const b = w.ph.spawnBall(26, 60);
    let fast = 0;
    let t = 0;
    run(w.ph, 20, () => { t += 1 / 60; fast = Math.max(fast, Math.hypot(b.vx, b.vy)); return b.alive && b.y > 30; });
    const n = w.count('portal', (e) => e.phase === 'in');
    check('a ball that falls through the same two again and again gets out in the end', b.y <= 30 && n >= 5 && n <= 8 && t < 6 && fast < 650, `${n} times, ${t.toFixed(1)} s, up to ${fast.toFixed(0)} cm/s`);
  }
  {
    const L = benchLayout({ portals: [] });
    const wrong = (d, walls = []) => part.check({ id: 'p', x: 26, y: 50, to: 'q', ...d }, { ...L, walls, portals: [{ id: 'p' }, { id: 'q' }] }).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ to: 'p' }) && wrong({ to: 'x' }) && wrong({ r: 1 }) && wrong({ x: null }) && wrong({}, [{ id: 'w', pts: [[20, 50.8], [32, 50.8]] }]) && !wrong({}, [{ id: 'w', pts: [[20, 49.4], [32, 49.4]] }]));
  }
  heard(check, part, [['portal', { phase: 'in' }], ['portal', { phase: 'out' }], ['portal', { phase: 'turn' }]]);
  anew(check, { bench: (p) => bench({ portals: [...p.portals.map((x) => ({ ...x, to: 'q' })), { id: 'q', x: 40, y: 80, to: 'p' }] }) }, 'portals', { x: 26, y: 60 });
  soak(check, { bench, run }, { portals: [...example.portals, { id: 'low', x: 26, y: 36, faceDeg: 90, to: 'high' }, { id: 'high', x: 26, y: 90, faceDeg: 270, to: 'low' }] });
}
