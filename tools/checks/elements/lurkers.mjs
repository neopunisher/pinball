import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/lurkers.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { lurkers: [{ id: 'mole', x: 26, y: 62, roam: 14, r: 7.5, h: 1.6 }] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
export default async function lurkers(check, { bench, run }) {
  const at = (more = {}, physics = LEVEL) => bench({ lurkers: [{ id: 'l', x: 26, y: 60, ...more }], physics });
  {
    // a ball that lies where it passes: it is lifted, rolls off, and always lies on the floor as it is just then
    const w = at({ roam: 0, hunt: 0, speed: 0 });
    const b = w.ph.spawnBall(26.1, 60); // all but in the middle: it goes up with it before it rolls off
    let [high, air] = [0, 0];
    const floor = () => { const it = w.ph.parts.get('l'); const q = Math.min(it.cfg.r, Math.hypot(b.x - it.px, b.y - it.py)); const k = it.k * it.k * (3 - 2 * it.k); return 0.5 * it.cfg.h * k * (1 + Math.cos((Math.PI * q) / it.cfg.r)); };
    run(w.ph, 3, () => { high = Math.max(high, b.z - b.r); air = Math.max(air, Math.abs(b.z - b.r - floor())); });
    check('it comes up under a ball, lifts it, and the ball rolls off', high > 0.5 && high <= 1.3 && Math.hypot(b.x - 26, b.y - 60) > 7 && air < 0.05, `lifted by ${high.toFixed(2)} cm, at most ${air.toFixed(3)} cm off the floor`);
    check('it tells once when a ball comes onto it, and once when it leaves', w.count('lurker', (e) => e.phase === 'touch') === 1 && w.count('lurker', (e) => e.phase === 'leave') === 1);
  }
  {
    // it catches up with a ball and pushes it along
    const w = at({ x: 14, y: 60, roam: 30, hunt: 1, speed: 40 });
    const b = w.ph.spawnBall(26, 60);
    let fast = 0;
    run(w.ph, 2.5, () => { fast = Math.max(fast, b.vx); });
    check('hunting, it goes for the ball and drives it before it', b.x > 40 && fast > 15, `from x 26 to ${b.x.toFixed(0)} with up to ${fast.toFixed(0)} cm/s`);
  }
  {
    let far = 0;
    let way = 0;
    const places = new Set();
    const w = at({ roam: 12, hunt: 0 });
    const it = w.ph.parts.get('l');
    let last = [it.px, it.py];
    let jump = 0;
    run(w.ph, 40, () => {
      far = Math.max(far, Math.hypot(it.px - 26, it.py - 60));
      const s = Math.hypot(it.px - last[0], it.py - last[1]);
      way += s;
      jump = Math.max(jump, s);
      last = [it.px, it.py];
      places.add(`${Math.round(it.px / 5)},${Math.round(it.py / 5)}`);
    });
    check('it wanders about on its own ground, without a jump', far <= 12.01 && way > 250 && places.size > 12 && jump < 0.4, `${way.toFixed(0)} cm in 40 s, ${places.size} places, never more than ${far.toFixed(1)} cm away`);
    w.ph.setPart('l', false);
    run(w.ph, 1.2);
    const b = w.ph.spawnBall(it.px, it.py);
    run(w.ph, 1);
    check('off, the floor is flat again', it.k === 0 && Math.abs(b.z - b.r) < 1e-9);
  }
  {
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 60, ...d }, benchLayout({})).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ y: 30 }) && wrong({ h: 3 }) && wrong({ r: 1 }) && wrong({ hunt: 2 }) && wrong({ x: null }));
  }
  heard(check, part, [['lurker', { phase: 'touch' }]]);
  anew(check, { bench }, 'lurkers', { x: 26, y: 60 });
  soak(check, { bench, run }, example);
}
