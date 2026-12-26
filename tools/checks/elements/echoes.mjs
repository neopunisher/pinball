import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/echoes.js';
import { anew, goodAdvice, heard, soak } from './discs.mjs';

export const example = { echoes: [{ id: 'ring', x: 26, y: 62 }] };

const phases = (log) => log.filter((e) => e.n === 'echo').map((e) => e.phase).join();
const aim = (b, more) => Object.assign(b, { ux: more.vx ?? 0, uy: more.vy ?? 0, vx: 0, vy: 0 }, more);
/** A ring and a bumper below it: the ball is shot at the bumper, and then put through the ring. */
function shot(bench, run, more = {}, parts = {}) {
  const w = bench({ echoes: [{ id: 'e', x: 26, y: 70, sec: 4, ...more }], bumpers: [{ id: 'bm', x: 20, y: 50, r: 2.2 }], ...parts });
  run(w.ph, 0.5);
  const b = w.ph.spawnBall(20.5, 40, 0, 150);
  const way = []; // where it was, every 1/60 s
  const go = (secs) => run(w.ph, secs, () => { way.push([b.x, b.y]); });
  go(1.2);
  aim(b, { x: 26, y: 64, vy: 80 });
  go(0.2);
  return { ...w, b, way, it: w.ph.parts.get('e') };
}

export default async function echoes(check, { bench, run }) {
  {
    const { ph, log, count, b, way, it } = shot(bench, run);
    const [e] = it.echoes;
    check('a ball that rolls through the lit ring leaves an echo behind', phases(log) === 'start' && it.echoes.length === 1 && b.alive, phases(log));
    const before = count('bumper');
    ph.removeBall(b);
    const made = way.length - 1 - Math.round((ph.time - log.find((x) => x.n === 'echo').t) * 60); // the frame in which it was made
    let off = 0;
    let seen = 0;
    run(ph, 1.2, () => {
      if (e.back > 0 || !it.echoes.length) return;
      const then = way[made - Math.round((e.sec - e.t) * 60)];
      if (then) { off = Math.max(off, Math.hypot(e.x - then[0], e.y - then[1])); seen++; }
    });
    check('the echo goes the way the ball went', seen > 30 && off < 2.5, `${seen} places, at most ${off.toFixed(2)} cm off`);
    run(ph, 13);
    const again = log.filter((x) => x.n === 'bumper' && x.echo);
    check('what the ball hit is hit again, once in every round', before === 1 && again.length === 3 && again.every((x) => x.id === 'bm' && x.ball.echo) && ph.bumpers[0].hitT === again[2].t, `${again.length} times`);
    check('after its rounds it is gone', phases(log) === 'start,loop,loop,end' && !it.echoes.length, phases(log));
  }
  {
    const { ph, log, it, b } = shot(bench, run, { most: 2, wait: 0.5 });
    for (let i = 0; i < 3; i++) {
      aim(b, { x: 44, y: 90 });
      run(ph, 0.6);
      aim(b, { x: 26, y: 64, vy: 80 });
      run(ph, 0.2);
    }
    check('there are never more of them than `most`: one more ends the oldest', it.echoes.length === 2 && phases(log).startsWith('start,start,end,start') && it.echoes.every((e) => e.n > 2), `${it.echoes.length}: ${phases(log)}`);
  }
  {
    const { ph, log, it, b } = shot(bench, run, { wait: 3 });
    aim(b, { x: 40, y: 80 });
    run(ph, 0.3);
    aim(b, { x: 26, y: 64, vy: 80 });
    run(ph, 0.2);
    check('it makes no other one before `wait` is over', it.echoes.length === 1, `${it.echoes.length}`);
    // the ball is put where its echo is
    run(ph, 1);
    const [e] = it.echoes;
    aim(b, { x: e.x, y: e.y });
    run(ph, 1 / 60);
    const met = log.at(-1);
    check('a ball that meets its own echo makes a paradox, which ends the echo', met.n === 'echo' && met.phase === 'meet' && met.ball === b && !it.echoes.length, `${met.n} ${met.phase}`);
  }
  {
    const { ph, log, it, b } = shot(bench, run, { on: false });
    const dark = !it.echoes.length;
    ph.setPart('e', true, { echo: true });
    check('switched off it makes nothing, and the rules can have one made at once', dark && it.echoes.length === 1 && it.on && phases(log) === 'start', phases(log));
    const other = ph.spawnBall(44, 90, 0, 0);
    aim(b, { x: 26, y: 3, vy: -60 });
    run(ph, 0.5);
    check('what a ball has left behind goes on when the ball is lost, and its tape is thrown away', !b.alive && other.alive && it.echoes.length === 1 && !it.tapes.has(b));
    aim(other, { x: 26, y: 3, vy: -60 });
    run(ph, 0.5);
    check('but not past the turn: with the last ball they are gone', !other.alive && !it.echoes.length && phases(log) === 'start,end', `${it.echoes.length} left: ${phases(log)}`);
    ph.setPart('e', true, { echo: true });
    const next = shot(bench, run);
    next.ph.fresh();
    check('and a new ball begins with none', !next.it.echoes.length && !next.it.tapes.size);
  }
  {
    // an echo's own hits are not written down again: a second echo of the same ball does no more than the ball did
    const { ph, log, it, b } = shot(bench, run, { sec: 6, wait: 0.5, loops: 1 });
    for (let i = 0; i < 4; i++) { aim(b, { x: 44, y: 90 }); run(ph, 0.8); } // the first echo has hit the bumper by now, and is gone
    const first = log.filter((x) => x.n === 'bumper' && x.echo).length;
    aim(b, { x: 26, y: 64, vy: 80 });
    run(ph, 0.2);
    const second = it.echoes.at(-1);
    check('an echo only does what its ball did, not what other echoes did', first === 1 && second.events.filter((v) => v.name === 'bumper').length === 1, `${second.events.length} events in the second`);
  }
  {
    const w = bench({ echoes: [{ id: 'e', x: 26, y: 70, sec: 4, loops: 2 }], drops: [{ id: 'd1', a: [18, 52], b: [22, 52], bank: 'x' }], standups: [{ id: 's1', a: [30, 52], b: [34, 52] }], rollovers: [{ id: 'r1', x: 40, y: 45, r: 1.2 }] });
    run(w.ph, 0.5);
    const b = w.ph.spawnBall(20, 44, 0, 150);
    run(w.ph, 0.5);
    aim(b, { x: 32, y: 44, vy: 150 });
    run(w.ph, 0.3);
    aim(b, { x: 40, y: 40, vy: 60 });
    run(w.ph, 0.3);
    aim(b, { x: 26, y: 64, vy: 80 });
    run(w.ph, 0.2);
    w.ph.removeBall(b);
    const [drop] = w.ph.drops;
    const real = ['drop', 'standup', 'rollover'].map((n) => w.count(n)).join();
    drop.down = false; // the rules put it up again
    const [e] = w.ph.parts.get('e').echoes;
    run(w.ph, 0.5 + e.sec);
    const echoed = ['drop', 'standup', 'rollover'].map((n) => w.count(n, (x) => x.echo)).join();
    check('targets, drop targets and lanes count again, and a drop target falls again', real === '1,1,1' && echoed === '1,1,1' && drop.down, `${real} by the ball, ${echoed} by its echo`);
    run(w.ph, 0.6 + e.sec);
    const then = ['drop', 'standup'].map((n) => w.count(n, (x) => x.echo)).join();
    check('but one that is down already is not hit', then === '1,2', then);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, ...d }, L).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ plays: ['bumper', 'flipper'] }) && !wrong({ plays: ['bumper', 'kicker'] }) && wrong({ sec: 60 }) && wrong({ most: 9 }) && wrong({ y: undefined }));
    goodAdvice(check, 'echoes', [[{ sec: 60 }, 'sec', 'sec must be between 2 and'], [{ r: 0.5 }, 'r', 'r must be between'], [{ loops: 0 }, 'loops', 'loops must be between']]);
  }
  heard(check, part, [['echo', { phase: 'start', count: 1 }], ['echo', { phase: 'start', count: 2 }], ['echo', { phase: 'loop', count: 1 }], ['echo', { phase: 'end' }], ['echo', { phase: 'meet' }]]);
  anew(check, { bench }, 'echoes', { x: 26, y: 60 });
  soak(check, { bench, run }, { ...example, bumpers: [{ id: 'bm', x: 18, y: 46, r: 2.2 }] });
}
