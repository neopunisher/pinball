import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/fires.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { fires: [{ id: 'left', x: 15, y: 60, r: 2.4 }, { id: 'right', x: 37, y: 60, r: 2.4 }, { id: 'big', x: 26, y: 78, r: 4, tall: 18, hot: 0.6 }] };

export default async function fires(check, { bench, run }) {
  const at = (more = {}) => bench({ fires: [{ id: 'f', x: 26, y: 60, ...more }], physics: { tiltDeg: 0.0001, rollingDrag: 0 } });
  const phases = (w) => w.log.filter((e) => e.n === 'fire').map((e) => e.phase).join();
  const through = (w, b) => { Object.assign(b, { x: 26, y: 54, vx: 0, ux: 0, vy: 150, uy: 150 }); run(w.ph, 0.1); };
  {
    const w = at({ burn: 3 });
    run(w.ph, 0.5);
    const b = w.ph.spawnBall(26, 54);
    const heat = [];
    for (let i = 0; i < 3; i++) { through(w, b); heat.push(b.heat); }
    check('every pass heats the ball, and at the third it burns', phases(w) === 'touch,touch,touch,light' && heat[0] > 0.3 && heat[0] < 0.36 && b.burn > 2.8 && b.heat === 1, `${phases(w)}, heat ${heat.map((v) => v.toFixed(2))}`);
    check('the flame does not slow it down', Math.abs(b.vy - 150) < 1, `${b.vy.toFixed(1)} cm/s`);
    Object.assign(b, { x: 40, y: 30, vx: 0, vy: 0, ux: 0, uy: 0 });
    run(w.ph, 3.2);
    const out = phases(w).endsWith('light,out') && b.burn === 0 && b.heat > 0.5;
    run(w.ph, 16);
    check('it burns out, still glows, and then is cold', out && b.heat === 0, `${phases(w)}, heat ${b.heat}`);
  }
  {
    const w = at({ tall: 5 });
    run(w.ph, 0.5);
    const b = w.ph.spawnBall(26, 54);
    Object.assign(b, { vy: 150, z: 8, vz: 60 });
    run(w.ph, 0.1);
    const over = b.y > 65 && !w.count('fire');
    w.ph.setPart('f', false);
    run(w.ph, 1);
    b.vz = 0;
    b.z = b.r;
    through(w, b);
    check('a ball that flies over the flame, or crosses it when it is out, stays cold', over && !w.count('fire') && !b.heat);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, ...d }, L).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ r: 0 }) && wrong({ hot: 2 }) && wrong({ tall: 100 }) && wrong({ y: 'high' }));
  }
  heard(check, part, ['touch', 'light', 'out'].map((phase) => ['fire', { phase }]));
  anew(check, { bench }, 'fires', { x: 26, y: 60 });
  soak(check, { bench, run }, example);
}
