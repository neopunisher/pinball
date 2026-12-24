import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/shields.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { shields: [{ id: 'field', a: [12, 60], b: [38, 66], on: true }] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
export default async function shields(check, { bench, run }) {
  {
    let through = 0;
    let slow = 1;
    let turned = 0;
    for (let i = 0; i < 60; i++) {
      const w = bench({ shields: [{ id: 's', a: [10, 60], b: [42, 60], on: true }], physics: LEVEL }, { seed: i + 1 });
      const lean = ((i % 7) - 3) * 0.12;
      const v = 60 + 13 * i;
      const b = w.ph.spawnBall(26, 60 - 0.02 * v - 3, v * Math.sin(lean), v * Math.cos(lean));
      run(w.ph, 0.2, () => !w.count('shield', (e) => e.phase === 'hit'));
      if (b.y > 60) through++;
      slow = Math.min(slow, Math.hypot(b.vx, b.vy) / v);
      turned = Math.max(turned, Math.abs(Math.atan2(b.vx, -b.vy) - lean));
    }
    check('it throws back a ball of any speed, nearly as fast as it came and like a mirror', !through && slow > 0.55 && turned < 0.12, `${through} of 60 got through, the slowest kept ${(100 * slow).toFixed(0)}%, at most ${((turned * 180) / Math.PI).toFixed(1)}° off`);
  }
  {
    const w = bench({ shields: [{ id: 's', a: [10, 60], b: [42, 60] }], physics: LEVEL });
    const shoot = () => { w.ph.balls = []; const b = w.ph.spawnBall(26, 50, 0, 200); run(w.ph, 0.2); return b.y > 62; };
    const off = shoot();
    w.ph.setPart('s', true);
    run(w.ph, 0.2);
    const on = shoot();
    w.ph.setPart('s', false);
    run(w.ph, 0.2);
    check('switched off, it is not there', off && !on && shoot());
  }
  {
    // the floor of a table that is upside down
    const w = bench({ shields: [{ id: 's', a: [0, 4], b: [52, 4], floor: true }] });
    const drop = () => { const b = w.ph.spawnBall(26, 20, 0, -150); run(w.ph, 1.5); return b.alive; };
    const usual = drop();
    w.ph.gravity({ pull: -1 }, 0.3);
    run(w.ph, 0.5);
    const kept = drop();
    w.ph.gravity({}, 0.3);
    run(w.ph, 0.6);
    const still = w.ph.parts.get('s').k;
    run(w.ph, 1.5);
    check('as a `floor` it closes the floor while everything falls up, and a moment longer', !usual && kept && still === 1 && w.ph.parts.get('s').k === 0);
  }
  {
    const wrong = (d) => part.check({ id: 'p', a: [10, 50], b: [20, 50], ...d }, benchLayout({})).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ a: null }) && wrong({ b: [11, 50] }) && wrong({ b: [1] }));
  }
  heard(check, part, [['shield', { phase: 'on' }], ['shield', { phase: 'off' }], ['shield', { phase: 'hit', speed: 200 }]]);
  anew(check, { bench }, 'shields', { a: [16, 60], b: [36, 60], on: true });
  soak(check, { bench, run }, example);
}
