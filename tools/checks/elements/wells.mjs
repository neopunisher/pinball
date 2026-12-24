import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/wells.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { wells: [{ id: 'saturn', x: 20, y: 66, r: 16 }, { id: 'comet', x: 42, y: 84, r: 10, core: 1.6, force: -5000 }] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
export default async function wells(check, { bench, run }) {
  const at = (more = {}, physics = LEVEL) => bench({ wells: [{ id: 'w', x: 26, y: 60, ...more }], physics });
  const angle = (b) => (Math.atan2(-b.vx, b.vy) * 180) / Math.PI;
  const pass = (more) => { // a shot that flies past it on the right
    const w = at(more);
    run(w.ph, 0.6);
    const b = w.ph.spawnBall(34, 44, 0, 260);
    run(w.ph, 0.22);
    return angle(b);
  };
  const sum = (force) => { // the same worked out by hand
    const p = { x: 34, y: 44, vx: 0, vy: 260 };
    for (let i = 0; i < 2200; i++) {
      const q = Math.hypot(p.x - 26, p.y - 60);
      const a = q < 16 ? (force * (1 - q / 16) ** 2) / q : 0;
      p.vx -= a * (p.x - 26) * 1e-4;
      p.vy -= a * (p.y - 60) * 1e-4;
      p.x += p.vx * 1e-4;
      p.y += p.vy * 1e-4;
    }
    return angle(p);
  };
  {
    const [draw, push, off] = [pass({}), pass({ force: -6000 }), pass({ on: false })];
    const want = [sum(6000), sum(-6000)];
    check('a planet bends the way of a shot towards it, and one that repels bends it away', Math.abs(draw - want[0]) < 1 && Math.abs(push - want[1]) < 1 && want[0] > 10 && Math.abs(off) < 0.01, `${draw.toFixed(1)}°, expected ${want[0].toFixed(1)}°, and ${push.toFixed(1)}°, expected ${want[1].toFixed(1)}°`);
  }
  {
    // it goes round at a steady speed where v² = a q
    const { ph } = at({ hold: 20, core: 1, r: 20 });
    run(ph, 0.6);
    const q = 9;
    const v = Math.sqrt(6000 * (1 - q / 20) ** 2 * q);
    const b = ph.spawnBall(26 + q, 60, 0, v);
    let [near, far, round, last] = [99, 0, 0, 0];
    run(ph, 3, () => { const d = Math.hypot(b.x - 26, b.y - 60); near = Math.min(near, d); far = Math.max(far, d); const a = Math.atan2(b.y - 60, b.x - 26); let e = a - last; if (e < -3) e += 2 * Math.PI; round += e; last = a; });
    check('a ball with the right speed goes into orbit', round > 4 * Math.PI && near > 0.9 * q && far < 1.1 * q, `${(round / 2 / Math.PI).toFixed(1)} times round in 3 s, between ${near.toFixed(1)} and ${far.toFixed(1)} cm`);
  }
  {
    const { ph, log, count } = at({ hold: 1.5 }, {});
    run(ph, 0.6);
    const b = ph.spawnBall(33, 66);
    let t = 0;
    run(ph, 15, () => { t += 1 / 60; return b.alive && b.y > 25; });
    const free = log.find((e) => e.n === 'well' && e.phase === 'go');
    check('it lets a ball go after a while, which then finds its way down', b.y <= 25 && !!free && t < 9 && count('well', (e) => e.phase === 'enter') < 5, `${t.toFixed(1)} s, let go after ${free ? free.t.toFixed(1) : 'never'}`);
  }
  {
    const { ph, count } = at({}, LEVEL);
    run(ph, 0.6);
    let inside = 99;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const b = ph.spawnBall(26 + 9 * Math.cos(a), 60 + 9 * Math.sin(a), -700 * Math.cos(a), -700 * Math.sin(a));
      run(ph, 0.1, () => { inside = Math.min(inside, Math.hypot(b.x - 26, b.y - 60)); });
      ph.removeBall(b);
      run(ph, 0.3);
    }
    check('its core is solid, and pays when it is hit', inside > 2.4 + 1.35 - 0.05 && count('well', (e) => e.phase === 'hit') === 24, `nearest ${inside.toFixed(2)} cm, ${count('well', (e) => e.phase === 'hit')} of 24`);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, ...d }, L).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ r: 2 }) && wrong({ core: 8, r: 10 }) && wrong({ force: 1e6 }) && wrong({ x: 'a' }));
  }
  heard(check, part, ['enter', 'hit', 'go'].map((phase) => ['well', { phase }]));
  anew(check, { bench }, 'wells', { x: 26, y: 60 });
  soak(check, { bench, run }, example);
}
