import { benchLayout } from '../../sim-lib.mjs';
import part, { worldOf } from '../../../src/core/elements/veils.js';
import { goodAdvice, heard, soak } from './discs.mjs';

export const example = { veils: [
  { id: 'gate', world: 'a', a: [12, 68], b: [24, 62] },
  { id: 'lane', world: 'b', path: [[30, 58], [36, 66], [44, 62]] },
  { id: 'post', world: 'a', x: 38, y: 48 },
  { id: 'pop', world: 'b', x: 16, y: 50, r: 2, kick: 150 },
  { id: 'mark', world: 'b', kind: 'target', a: [22, 78], b: [28, 80] },
] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const aim = (b, more) => Object.assign(b, { ux: more.vx ?? 0, uy: more.vy ?? 0, vx: 0, vy: 0 }, more);
const shifts = (log) => log.filter((e) => e.n === 'veil' && e.phase === 'shift').map((e) => e.world).join();

export default async function veils(check, { bench, run }) {
  const two = (more = {}) => bench({ veils: [{ id: 'va', world: 'a', a: [10, 60], b: [42, 60] }, { id: 'vb', world: 'b', a: [10, 75], b: [42, 75] }], physics: { ...LEVEL, ...more } });
  {
    const { ph, log } = two();
    const b = ph.spawnBall(26, 50, 0, 150);
    run(ph, 0.15);
    const stopped = b.vy < 0 && b.y < 59;
    aim(b, { x: 26, y: 66, vy: 150 });
    run(ph, 0.15);
    check('what is in this world stops a ball, and what is in the other lets it through', stopped && b.y > 80 && worldOf(ph).world === 'a', `${b.y.toFixed(1)}`);
    aim(b, { x: 26, y: 50 });
    ph.action(true);
    run(ph, 0.4);
    aim(b, { x: 26, y: 50, vy: 150 });
    run(ph, 0.25);
    const through = b.vy < 0 && b.y > 61 && b.y < 74; // through the first, and thrown back by the second
    check('the launch button brings the other world, and says so', through && shifts(log) === 'b' && worldOf(ph).world === 'b' && log.find((e) => e.n === 'veil').was === 'a', `${b.y.toFixed(1)}, ${shifts(log)}`);
    ph.action(true);
    ph.action(false);
    run(ph, 0.1);
    ph.action(true);
    check('but not twice within `wait`', shifts(log) === 'b,a', shifts(log));
  }
  {
    const { ph } = bench({ veils: [{ id: 'near', world: 'b', a: [20, 30], b: [30, 32] }, { id: 'far', world: 'b', a: [20, 100], b: [30, 102] }], physics: { ...LEVEL, veils: { spread: 100 } } });
    const b = ph.spawnBall(40, 28);
    b.vx = b.vy = 0;
    ph.action(true);
    run(ph, 0.35);
    const [near, far] = [ph.parts.get('near').k, ph.parts.get('far').k];
    run(ph, 0.8);
    check('the change spreads from the ball: what is near comes first', near === 1 && far === 0 && ph.parts.get('far').k === 1, `near ${near.toFixed(2)}, far ${far.toFixed(2)} after 0.35 s`);
  }
  {
    const { ph } = two();
    const b = ph.spawnBall(26, 50);
    ph.action(true);
    run(ph, 0.6);
    aim(b, { x: 26, y: 60.4 }); // right where the wall of world a will be
    ph.action(true);
    run(ph, 0.5);
    const waits = ph.parts.get('va').k < 0.5 && Math.abs(b.y - 60.4) < 0.05 && Math.abs(b.x - 26) < 0.05;
    aim(b, { x: 26, y: 50 });
    run(ph, 0.3);
    check('nothing turns solid on top of a ball: it waits until the ball has left', waits && ph.parts.get('va').k === 1, `${ph.parts.get('va').k.toFixed(2)}`);
  }
  {
    const { ph, log } = two();
    ph.spawnBall(40, 90);
    ph.setPart('vb', true);
    run(ph, 0.6);
    const b1 = shifts(log);
    ph.setPart('vb', false);
    run(ph, 0.6);
    ph.setPart('va', true, { world: 'b', at: [5, 5] });
    run(ph, 0.6);
    const e = log.filter((x) => x.n === 'veil').at(-1);
    check('the rules can bring the world a veil is in, the other one, or the one they name', b1 === 'b' && shifts(log) === 'b,a,b' && e.x === 5 && e.y === 5 && e.count === 3, shifts(log));
    ph.fresh();
    check('every new ball begins in the world the table starts in', worldOf(ph).world === 'a' && ph.parts.get('va').k === 1 && ph.parts.get('vb').k === 0);
  }
  {
    const { ph, log } = two({ veils: { button: false, start: 'b' } });
    const b = ph.spawnBall(26, 50, 0, 150);
    ph.action(true);
    run(ph, 0.25);
    check('`start` says which world that is, and with `button` false the launch button does nothing', !shifts(log) && b.vy < 0 && b.y > 61, `${b.y.toFixed(1)}`);
  }
  {
    const { ph, log } = bench({ veils: [{ id: 'pop', world: 'a', x: 26, y: 60, r: 2, kick: 180 }, { id: 'mark', world: 'a', kind: 'target', a: [36, 60], b: [42, 60], points: 750 }, { id: 'pin', world: 'a', x: 14, y: 60 }], physics: LEVEL });
    const b = ph.spawnBall(26, 52, 0, 60);
    run(ph, 0.2);
    const kicked = b.vy < -150;
    aim(b, { x: 39, y: 52, vy: 120 });
    run(ph, 0.2);
    aim(b, { x: 14, y: 52, vy: 120 });
    run(ph, 0.2);
    const hits = log.filter((e) => e.n === 'veil' && e.phase === 'hit');
    const pays = hits.map((e) => part.score.veil(e)).join();
    check('a bumper kicks and a target tells, and both pay; a post does neither', kicked && hits.map((e) => `${e.id} ${e.kind}`).join() === 'pop bumper,mark target' && pays === '500,750', `${hits.map((e) => e.id)}: ${pays}`);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', ...d }, L).length;
    check('it tells its author what would not work', !wrong({ a: [1, 2], b: [9, 4] }) && !wrong({ x: 20, y: 30 }) && !wrong({ path: [[1, 2], [4, 5], [8, 3]] }) && wrong({}) && wrong({ a: [1, 2] }) && wrong({ x: 20, y: 30, world: 'c' }) && wrong({ x: 20, y: 30, kind: 'door' }) && wrong({ x: 20, y: 30, r: 9 }) && wrong({ a: [1, 2], b: [1.2, 2] }));
    goodAdvice(check, 'veils', [[{ r: 9 }, 'r', 'r must be between 0.6 and'], [{ kick: 900 }, 'kick', 'kick must be between 0 and'], [{ wait: 0 }, 'wait', 'wait must be between']]);
  }
  heard(check, part, [['veil', { phase: 'shift', world: 'b' }], ['veil', { phase: 'shift', world: 'a' }], ['veil', { phase: 'hit', kind: 'target', world: 'b', speed: 200 }], ['veil', { phase: 'hit', kind: 'bumper', world: 'a', speed: 200 }]]);
  soak(check, { bench, run }, example);
}
