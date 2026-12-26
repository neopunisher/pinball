import { benchLayout } from '../../sim-lib.mjs';
import part, { sizeOf, vol } from '../../../src/core/elements/splitters.js';
import { anew, goodAdvice, heard, soak } from './discs.mjs';

export const example = { splitters: [{ id: 'blade', x: 26, y: 64 }, { id: 'side', x: 12, y: 52, angleDeg: 300 }] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const HALF = 1.35 * Math.cbrt(0.5);
const phases = (log) => log.filter((e) => e.n === 'splitter').map((e) => e.phase).join();
const aim = (b, more) => Object.assign(b, { vx: 0, vy: 0, ux: 0, uy: 0, apart: 0, ...more }, more.vy !== undefined && { uy: more.vy }, more.vx !== undefined && { ux: more.vx });

export default async function splitters(check, { bench, run }) {
  const at = (more = {}, physics = LEVEL) => bench({ splitters: [{ id: 's', x: 26, y: 60, ...more }], physics });
  {
    const { ph } = at();
    const b = ph.spawnBall(26, 50, 0, 200);
    b.shooter = true; // as a served ball still says when it is out in the field
    run(ph, 0.12);
    check('a ball that came from the plunger is cut like any other', ph.balls.length === 2, `${ph.balls.length} balls`);
  }
  {
    const { ph, log } = at();
    const b = ph.spawnBall(26, 50, 0, 200);
    run(ph, 0.12);
    const [p, q] = ph.balls;
    const halves = ph.balls.length === 2 && ph.balls.every((o) => vol(o) === 0.5 && o.of === 'mercury' && Math.abs(o.r - HALF) < 1e-6 && o.vy > 80);
    const mass = ph.balls.reduce((s, o) => s + o.m, 0);
    check('a ball that runs onto the edge is cut into two halves, which go on to either side of it', halves && p.vx * q.vx < 0 && p === b && phases(log) === 'cut', `${ph.balls.length} balls, ${ph.balls.map((o) => `${o.of} ${o.r.toFixed(2)}`)}`);
    check('together they weigh what the one weighed', Math.abs(mass - 1) < 1e-6, `${mass.toFixed(4)}`);
    aim(p, { x: 20, y: 80, vx: 90 });
    aim(q, { x: 32, y: 80, vx: -30 });
    run(ph, 0.6);
    const [w] = ph.balls;
    check('two halves that touch flow into one ball of steel, which goes on as the two would have together', ph.balls.length === 1 && w.of === 'steel' && vol(w) === 1 && Math.abs(w.goal - 1.35) < 1e-6 && Math.abs(w.vx - 30) < 6 && phases(log) === 'cut,whole', `${ph.balls.length} balls, ${w.of}, ${w.vx.toFixed(0)} cm/s`);
    run(ph, 0.6);
    check('and is as big as a ball should be', w.r === 1.35 && !w.odd, `${w.r}`);
  }
  {
    const { ph, count } = at();
    const slow = ph.spawnBall(26, 55, 0, 40);
    run(ph, 0.4);
    const bounced = slow.vy < 0 && slow.y < 59;
    ph.removeBall(slow);
    const behind = ph.spawnBall(26, 75, 0, -200);
    run(ph, 0.25);
    ph.removeBall(behind);
    const beside = ph.spawnBall(27.4, 50, 0, 200);
    run(ph, 0.2);
    check('a slow ball bounces off the edge, and one from behind or past the middle is not cut', bounced && !count('splitter') && ph.balls.length === 1, `${count('splitter')} cuts`);
    ph.removeBall(beside);
    ph.setPart('s', false);
    const b = ph.spawnBall(26, 50, 0, 200);
    run(ph, 0.2);
    check('switched off it is a wedge of steel', !count('splitter') && ph.balls.length === 1 && b.of === 'steel');
  }
  {
    const { ph, count } = at();
    ph.spawnBall(26, 50, 0, 200);
    for (let i = 0; i < 14; i++) {
      run(ph, 0.1);
      ph.balls.forEach((o, j) => aim(o, { x: 6 + 5 * j, y: 92, apart: 1e9 }));
      aim(ph.balls[i % ph.balls.length], { x: 26, y: 50, vy: 200 });
    }
    run(ph, 0.1);
    const sizes = ph.balls.map((o) => +(o.r / 1.35).toFixed(3));
    check('halves are cut into quarters and those into eighths, and nothing smaller', ph.balls.length === 8 && sizes.every((s) => s === 0.5) && count('splitter', (e) => e.phase === 'cut') === 7, `${ph.balls.length} balls, ${sizes[0]} of a ball across`);
    const one = at({ most: 3 });
    one.ph.spawnBall(26, 50, 0, 200);
    for (let i = 0; i < 8; i++) {
      run(one.ph, 0.1);
      one.ph.balls.forEach((o, j) => aim(o, { x: 6 + 5 * j, y: 92, apart: 1e9 }));
      aim(one.ph.balls[i % one.ph.balls.length], { x: 26, y: 50, vy: 200 });
    }
    check('there are never more balls than `most`', one.ph.balls.length === 3, `${one.ph.balls.length}`);
    const coarse = at({ least: 0.75 });
    coarse.ph.spawnBall(26, 50, 0, 200);
    run(coarse.ph, 0.1);
    aim(coarse.ph.balls[0], { x: 26, y: 50, vy: 200 });
    aim(coarse.ph.balls[1], { x: 8, y: 92, apart: 1e9 });
    run(coarse.ph, 0.1);
    check('and none that would come out smaller than `least`', coarse.ph.balls.length === 2, `${coarse.ph.balls.length} balls`);
  }
  {
    // three pieces: a half and two quarters. The quarters join to a half, the halves to a whole
    const { ph, log } = at();
    ph.spawnBall(26, 50, 0, 200);
    run(ph, 0.1);
    ph.balls.forEach((o, j) => aim(o, { x: 8 + 6 * j, y: 92, apart: 1e9 }));
    aim(ph.balls[0], { x: 26, y: 50, vy: 200 });
    run(ph, 0.1);
    const [a, b, c] = [...ph.balls].sort((p, q) => vol(q) - vol(p));
    aim(a, { x: 10, y: 92, apart: 1e9 });
    aim(b, { x: 22, y: 80, vx: 50 });
    aim(c, { x: 30, y: 80, vx: -50 });
    run(ph, 0.4);
    const half = ph.balls.length === 2 && ph.balls.every((o) => vol(o) === 0.5) && log.at(-1).phase === 'join' && Math.abs(sizeOf(0.5) - log.at(-1).size) < 1e-6;
    check('pieces of any size flow together, and say how big they are now', half, `${ph.balls.map(vol)}, ${log.at(-1).phase}`);
  }
  {
    const { ph, count, log } = at({}, {});
    ph.spawnBall(26, 50, 0, 200);
    run(ph, 0.1);
    const [p, q] = ph.balls;
    aim(q, { x: 10, y: 92, apart: 1e9 });
    aim(p, { x: 26, y: 3, vy: -80 });
    run(ph, 0.5);
    const spilt = !p.alive && !count('drain') && log.some((e) => e.n === 'splitter' && e.phase === 'spill') && ph.balls.length === 1;
    check('a piece that goes down the drain while another is in play is spilt: no ball is lost by it', spilt, `${count('drain')} drains, ${phases(log)}`);
    aim(q, { x: 26, y: 3, vy: -80 });
    run(ph, 0.5);
    check('the last piece is the ball, and drains as one', !q.alive && count('drain') === 1 && !ph.balls.length, `${count('drain')} drains`);
  }
  {
    const { ph, log } = at({ refill: 2 });
    ph.spawnBall(26, 50, 0, 200);
    run(ph, 0.1);
    ph.removeBall(ph.balls[1]);
    const b = ph.balls[0];
    aim(b, { x: 40, y: 80 });
    run(ph, 1.5);
    const small = vol(b) === 0.5 && b.of === 'mercury';
    run(ph, 1.5);
    check('a piece that is left alone is topped up to a whole ball after `refill` seconds', small && b.alive && vol(b) === 1 && b.of === 'steel' && b.r === 1.35 && phases(log).endsWith('refill'), `${b.of} ${b.r.toFixed(2)}, ${phases(log)}`);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, ...d }, L).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ of: 'cheese' }) && wrong({ of: 'steel' }) && wrong({ most: 20 }) && wrong({ least: 0.2 }) && wrong({ y: undefined }) && !wrong({ of: 'glass', most: 4, least: 0.75 }));
    goodAdvice(check, 'splitters', [[{ len: 1 }, 'len', 'len must be between'], [{ most: 40 }, 'most', 'most must be between 2 and'], [{ speed: 5 }, 'speed', 'speed must be between']]);
  }
  heard(check, part, [['splitter', { phase: 'cut', size: 0.79 }], ['splitter', { phase: 'cut', size: 0.5 }], ['splitter', { phase: 'join', size: 0.79 }], ['splitter', { phase: 'whole', size: 1 }], ['splitter', { phase: 'spill', size: 0.5 }], ['splitter', { phase: 'refill' }]]);
  anew(check, { bench }, 'splitters', { x: 26, y: 60 });
  soak(check, { bench, run }, example);
}
