import { bounceOf } from '../../../src/core/physics-config.js';
import { corners, pocket, rest, soak } from './captives.mjs';

export const example = { rotos: [{ id: 'r', x: 26, y: 60 }] };

export default async function rotos(check, { bench, run }) {
  const FACES = [100, 500, 200, 1000, 300, 2500];
  const table = (o = {}, seed = 1) => { const w = bench({ rotos: [{ id: 'r', x: 26, y: 60, ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('r') }; };
  const shoot = (w, x, y, vx, vy, secs) => { const b = w.ph.spawnBall(x, y, vx, vy); run(w.ph, secs); if (b.alive) w.ph.removeBall(b); return b; };
  const told = (w, n) => w.log.filter((l) => l.n === n);
  /** The face that is turned to the player, as the model draws it. */
  const shown = (it) => FACES[Math.round(it.a / it.wheel.step) % FACES.length];

  {
    const w = table();
    const { it } = w;
    let right = 0;
    let other = 0;
    let time = 0;
    const came = new Set();
    for (let k = 0; k < 90; k++) {
      const was = shown(it);
      shoot(w, 26 + (k % 5) - 2, 55, 0, 200, 1.3);
      const hit = told(w, 'roto').at(-1);
      const stop = told(w, 'roto:stop').at(-1);
      const now = shown(it);
      if (hit.value === was && stop.value === now) right++;
      if (now !== was) other++;
      came.add(now);
      // friction alone stops it, so it needs sqrt(2 · angle / braking) for a whole turn and the way to the new face
      const angle = 2 * Math.PI + (((FACES.indexOf(now) - FACES.indexOf(was) + 6) % 6) * Math.PI) / 3;
      time = Math.max(time, Math.abs(stop.t - hit.t - Math.sqrt((2 * angle) / 20)));
    }
    check('every hit pays the number that shows, and it says where it stops', right === 90 && told(w, 'roto').length === 90 && told(w, 'roto:stop').length === 90, `${right} of 90`);
    check('it always stops at another number, and every number comes up', other === 90 && came.size === 6);
    check('the wheel runs down by friction', time < 0.03, `${time.toFixed(3)} s off the theory at most`);
    check('the score is the number', it.el.score.roto(told(w, 'roto')[3]) === told(w, 'roto')[3].value);
  }
  {
    const w = table();
    const b = w.ph.spawnBall(26.8, 57.6, 0, 180);
    let hit = 0;
    let back = 0;
    for (let i = 0; i < 60 && !back; i++) { const v = b.vy; w.ph.substep(w.ph.h); if (b.vy < 0) { hit = v; back = -b.vy; } }
    const want = hit * bounceOf(w.ph.mats.rubber, hit);
    check('the ball bounces off the rubber between the numbers, just where the face is', Math.abs(back - want) < 4 && Math.abs(b.y - 58.65) < 0.3, `back at ${back.toFixed(0)} cm/s, expected ${want.toFixed(0)}`);
    const turning = w.it.w > 5;
    shoot(w, 26, 56.5, 0, 200, 0.2);
    check('a hit while it turns pays nothing', turning && w.it.w > 0 && told(w, 'roto').length === 1 && told(w, 'roto')[0].ball === b);
  }
  {
    const w = table();
    shoot(w, 18, 63, 250, 0, 0.3);
    shoot(w, 34, 62, -250, 0, 0.3);
    shoot(w, 26, 74, 0, -250, 0.4);
    shoot(w, 23.1, 55, 0, 200, 0.3); // the edge of the housing
    shoot(w, 26, 58, 0, 21, 1); // hardly touches it
    check('only a hit on the open side counts, and not a mere touch', !told(w, 'roto').length && !w.it.w);
    shoot(w, 23.9, 55, 0, 200, 0.3);
    check('the whole width of the face counts', told(w, 'roto').length === 1);
  }
  {
    const w = table({ faces: [10, 20, 30], w: 8, angleDeg: 200 });
    const [nx, ny] = [Math.cos((200 * Math.PI) / 180), Math.sin((200 * Math.PI) / 180)];
    shoot(w, 26 + 5 * nx + 3.4 * ny, 60 + 5 * ny - 3.4 * nx, -200 * nx, -200 * ny, 1.5);
    const [hit] = told(w, 'roto');
    check('it can look another way, be wider and have other numbers', hit?.value === 10 && [20, 30].includes(told(w, 'roto:stop')[0]?.value));
  }
  {
    const w = table();
    w.ph.setPart('r', false);
    shoot(w, 26, 55, 0, 200, 0.5);
    const still = !told(w, 'roto').length && !w.it.w;
    w.ph.setPart('r', true);
    shoot(w, 26, 55, 0, 200, 0.2);
    w.ph.setPart('r', false);
    run(w.ph, 1.5);
    check('switched off it neither pays nor starts, but comes to rest at a number', still && told(w, 'roto').length === 1 && told(w, 'roto:stop')[0].value === shown(w.it));
  }
  {
    const { ph } = table();
    const b = ph.spawnBall(26, 63);
    b.z = ph.r + 7;
    let on = false;
    run(ph, 3, () => { if (Math.abs(b.z - ph.r - 3.6) < 0.02) on = true; });
    check('a ball that comes down on top rolls off again', on && b.y < 40);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const wrong = [{ y: 3 }, { x: 26, y: 60, angle: Math.PI / 2 }, { x: 26, y: 104 }, { x: 26, y: 60, faces: [1, 2] }, { x: 26, y: 60, faces: 'many' }, { x: 26, y: 60, w: 1 }];
  check('one that would hold a ball, has no place or no numbers is refused', wrong.every((d) => it.el.check(d, L).length === 1) && !it.el.check({ x: 26, y: 60 }, L).length);

  pocket(check, { bench, run }, 'rotos', { id: 'r', x: 6.5, y: 62 }, 4.5);
  corners(check, { bench, run }, 'rotos', { id: 'r', x: 26, y: 60 });

  const many = [[16, 50, 270], [38, 54, 225], [24, 74, 0], [34, 80, 180], [27, 62, 80]].map(([x, y, angleDeg], i) => ({ id: 'r' + i, x, y, angleDeg, w: 3 + i, faces: [1, 2, 3, 4, 5, 6, 7, 8].slice(0, 3 + i) }));
  for (const angleDeg of [270, 0]) rest(check, { bench, run }, { rotos: [{ id: 'r', x: 26, y: 58, angleDeg }] }, angleDeg ? [26, 60.6, 4, 4] : [23.4, 58, 4, 4]);
  soak(check, { bench, run }, { rotos: many }, [27, 64, 18]);
}
