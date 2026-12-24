import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/morphs.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { morphs: [{ id: 'giant', x: 16, y: 62, w: 8, size: 1.7, of: 'star' }, { id: 'tiny', x: 38, y: 66, w: 7, angleDeg: 60, size: 0.6, of: 'glass', back: true }] };

export default async function morphs(check, { bench, run }) {
  const at = (more = {}, physics = { tiltDeg: 0.0001, rollingDrag: 0 }) => bench({ morphs: [{ id: 'm', x: 26, y: 60, size: 1.6, of: 'gold', ...more }], physics });
  const is = (b, size, of) => Math.abs(b.r - 1.35 * size) < 1e-6 && b.of === of;
  {
    const { ph, count } = at();
    const b = ph.spawnBall(26, 55, 0, 60);
    const past = ph.spawnBall(31.5, 55, 0, 60);
    run(ph, 1);
    check('what goes through it is changed, and what goes past it is not', is(b, 1.6, 'gold') && is(past, 1, 'steel') && count('morph') === 1, `${b.of} ${b.r.toFixed(2)}, ${past.of}`);
    b.vy = b.uy = -80;
    run(ph, 1);
    check('it stays so when it comes back', b.y < 55 && is(b, 1.6, 'gold') && count('morph') === 1);
  }
  {
    const { ph, log } = at({ back: true });
    const b = ph.spawnBall(26, 55, 0, 60);
    run(ph, 1);
    const big = is(b, 1.6, 'gold');
    Object.assign(b, { x: 26, y: 66, vx: 0, ux: 0, vy: -80, uy: -80 });
    run(ph, 0.8);
    const other = ph.spawnBall(26, 66, 0, -60);
    run(ph, 1);
    check('with `back` the way back undoes it, and does nothing to an ordinary ball', big && is(b, 1, 'steel') && is(other, 1, 'steel') && log.filter((e) => e.n === 'morph').map((e) => e.phase).join() === 'change,undo');
  }
  {
    const { ph, log } = at({ sec: 2 });
    const b = ph.spawnBall(26, 58, 0, 40);
    run(ph, 1.5);
    const big = is(b, 1.6, 'gold');
    run(ph, 1.5);
    check('with `sec` it wears off', big && is(b, 1, 'steel') && log.filter((e) => e.n === 'morph').map((e) => e.phase).join() === 'change,worn');
  }
  {
    const { ph } = bench({ morphs: [{ id: 'a', x: 26, y: 60, size: 1.6, of: 'gold', sec: 2 }, { id: 'b', x: 26, y: 70, size: 0.6, of: 'ice' }], physics: { tiltDeg: 0.0001, rollingDrag: 0 } });
    const b = ph.spawnBall(26, 56, 0, 40);
    run(ph, 4);
    check('the last one it went through counts, whatever the first one still had in mind', is(b, 0.6, 'ice'), `${b.of} ${b.r.toFixed(2)}`);
  }
  {
    const { ph, count } = at();
    for (let i = 0; i < 40; i++) { const b = ph.spawnBall(24 + (i % 5), 54.3 + 0.13 * i, 0, 900); run(ph, 0.02); ph.removeBall(b); }
    check('it misses none, however fast', count('morph') === 40, `${count('morph')} of 40`);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, size: 1.5, ...d }, L).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ of: 'cheese' }) && wrong({ size: 1 }) && !wrong({ size: 1, of: 'ice' }) && wrong({ size: 3 }) && wrong({ y: undefined }));
  }
  heard(check, part, [['morph', { phase: 'change', size: 1.7 }], ['morph', { phase: 'change', size: 0.6 }], ['morph', { phase: 'undo', size: 1 }]]);
  anew(check, { bench }, 'morphs', { x: 26, y: 60, size: 1.5 });
  soak(check, { bench, run }, example);
}
