import { benchLayout } from '../../sim-lib.mjs';
import part, { voiceOf } from '../../../src/core/elements/shouts.js';
import { goodAdvice, heard, soak } from './discs.mjs';

export const example = { shouts: [
  { id: 'box', x: 26, y: 46 },
  { id: 'bar', kind: 'bar', a: [10, 66], b: [20, 72] },
  { id: 'tape', kind: 'bar', a: [34, 74], b: [44, 68], hits: 0 },
] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const aim = (b, more) => Object.assign(b, { ux: more.vx ?? 0, uy: more.vy ?? 0, vx: 0, vy: 0 }, more);
const phases = (log) => log.filter((e) => e.n === 'shout' && e.phase !== 'gain').map((e) => e.phase).join();
const BOX = { id: 'box', x: 26, y: 46 };

export default async function shouts(check, { bench, run }) {
  {
    const { ph, log } = bench({ shouts: [BOX], physics: LEVEL });
    const b = ph.spawnBall(26, 40, 0, 60);
    run(ph, 0.04);
    const before = voiceOf(ph).voice;
    run(ph, 0.2);
    check('a ball that rolls over the soapbox has its whole voice, and hears that it is ready', before === 0 && voiceOf(ph).voice === 1 && phases(log) === 'box,ready', `${voiceOf(ph).voice}: ${phases(log)}`);
    aim(b, { x: 26, y: 40, vy: 60 });
    run(ph, 0.25);
    check('once is enough: with a full voice the soapbox only says that somebody is on it', phases(log) === 'box,ready,box', phases(log));
    ph.setPart('box', false);
    Object.assign(voiceOf(ph), { voice: 0 });
    aim(b, { x: 26, y: 40, vy: 60 });
    run(ph, 0.25);
    check('switched off, it gives no voice', voiceOf(ph).voice === 0 && phases(log) === 'box,ready,box', phases(log));
  }
  {
    const { ph, log } = bench({ shouts: [BOX], bumpers: [{ id: 'pop', x: 12, y: 70, r: 2.5 }], standups: [{ id: 'st', a: [36, 70], b: [42, 70] }], physics: { ...LEVEL, shouts: { gain: 0.25 } } });
    const b = ph.spawnBall(12, 62, 0, 150);
    run(ph, 0.1);
    const one = voiceOf(ph).voice;
    aim(b, { x: 39, y: 62, vy: 150 });
    run(ph, 0.1);
    const two = voiceOf(ph).voice;
    ph.action(true);
    ph.action(false);
    const quiet = !phases(log);
    for (let i = 0; i < 2; i++) { run(ph, 0.2); aim(b, { x: 39, y: 62, vy: 150 }); run(ph, 0.1); }
    check('everything a ball hits adds `gain` to the voice, until it is full', one === 0.25 && two === 0.5 && voiceOf(ph).voice === 1 && phases(log) === 'ready', `${one}, ${two}, ${voiceOf(ph).voice}`);
    check('the launch button does nothing before that', quiet);
  }
  {
    const { ph, log } = bench({
      shouts: [BOX],
      standups: [{ id: 'near', a: [30, 52], b: [34, 52] }, { id: 'far', a: [24, 66], b: [28, 66] }, { id: 'away', a: [24, 80], b: [28, 80] }],
      drops: [{ id: 'd1', bank: 'A', a: [14, 50], b: [14, 54] }],
      bumpers: [{ id: 'pop', x: 38, y: 40, r: 2.5 }],
      rollovers: [{ id: 'lane', x: 16, y: 40, r: 1.2 }],
      toys: [{ id: 'toy', x: 26, y: 36, r: 2 }],
      physics: { ...LEVEL, shouts: { reach: 24, spread: 100 } },
    });
    const b = ph.spawnBall(26, 46, 0, 0);
    aim(b, {});
    run(ph, 0.02);
    ph.action(true);
    ph.action(false);
    run(ph, 0.12); // the ring is 12 cm wide
    const told = (n) => log.filter((e) => e.n === n && e.shout).map((e) => e.id).join();
    const first = `${told('standup')}|${told('drop')}|${told('bash')}`;
    run(ph, 0.2);
    const all = ['standup', 'drop', 'bumper', 'rollover', 'bash'].map(told).join('|');
    const e = log.find((x) => x.n === 'standup');
    check('with a full voice it makes the ball shout, and the voice is spent', phases(log).startsWith('box,ready,speak') && voiceOf(ph).voice === 0 && voiceOf(ph).n === 1, phases(log));
    check('the ring grows at `spread`: what is near is hit first', first === 'near||toy', first);
    check('and hits whatever is within `reach` as a ball would: targets, drop targets, bumpers, lanes and toys', all === 'near,far|d1|pop|lane|toy' && ph.drops[0].down && ph.standups[0].hitT > 0, all);
    check('each of them says that a shout did it, and who shouted', e.shout === true && e.ball === b && e.x === 32 && e.y === 52);
    check('none of that feeds the voice', voiceOf(ph).voice === 0);
    run(ph, 0.1);
    const done = log.find((x) => x.n === 'shout' && x.phase === 'done');
    check('at its end the ring says how much it has hit', done?.hits === 6 && voiceOf(ph).rings.length === 1, `${done?.hits}`);
    run(ph, 1);
    check('and then it is gone', !voiceOf(ph).rings.length);
  }
  {
    const { ph, log } = bench({ shouts: [BOX, { id: 'bar', kind: 'bar', a: [16, 60], b: [36, 64] }], physics: LEVEL });
    const b = ph.spawnBall(26, 54, 0, 150);
    run(ph, 0.3);
    const through = b.y > 70 && !ph.parts.get('bar').on;
    aim(b, { x: 26, y: 40, vy: 0 });
    ph.setPart('bar', true);
    run(ph, 0.01);
    const lefts = [];
    for (let i = 0; i < 3; i++) {
      aim(b, { x: 26, y: 54, vy: 150 });
      run(ph, 0.2);
      lefts.push(`${ph.parts.get('bar').on ? ph.parts.get('bar').left : 'broken'}${b.vy < 0 && b.y < 62 ? '' : ' through'}`);
    }
    const said = log.filter((e) => e.n === 'shout' && e.id === 'bar').map((e) => `${e.phase}${e.left ?? ''}${e.by ?? ''}`).join();
    check('a bar is nothing until the rules lay it; then it is a wall', through && lefts[0] === '2', `${through}, ${lefts[0]}`);
    check('every hit of a ball wears it down, and the last of `hits` breaks it', lefts.join() === '2,1,broken' && said === 'laid,bar2,bar1,breakball', `${lefts.join()}: ${said}`);
    aim(b, { x: 26, y: 54, vy: 150 });
    run(ph, 0.3);
    check('broken, it is nothing again', b.y > 70);
    ph.setPart('bar', true);
    run(ph, 0.01);
    check('and laid again, it is whole', ph.parts.get('bar').on && ph.parts.get('bar').left === 3);
    ph.setPart('bar', false);
    check('the rules can lift it', !ph.parts.get('bar').on && log.at(-1).phase === 'lift');
  }
  {
    const { ph, log } = bench({ shouts: [BOX, { id: 'near', kind: 'bar', a: [16, 60], b: [36, 64], hits: 0 }, { id: 'far', kind: 'bar', a: [16, 90], b: [36, 94], on: true }], physics: LEVEL });
    const b = ph.spawnBall(26, 54, 0, 0);
    ph.setPart('near', true);
    run(ph, 0.01);
    for (let i = 0; i < 5; i++) { aim(b, { x: 26, y: 54, vy: 150 }); run(ph, 0.2); }
    const holds = ph.parts.get('near').on && b.y < 62;
    check('with `hits` 0 no ball breaks it', holds, `${b.y.toFixed(1)}`);
    check('with `on` true a bar lies there from the beginning', ph.parts.get('far').first === true && ph.parts.get('far').on && ph.parts.get('near').first === false);
    aim(b, { x: 26, y: 50, vy: 0 });
    ph.setPart('box', true, { shout: true });
    run(ph, 0.4);
    const broke = log.filter((e) => e.n === 'shout' && e.phase === 'break').map((e) => `${e.id} ${e.by}`).join();
    check('a shout breaks every bar it reaches at once, and no other', broke === 'near shout' && !ph.parts.get('near').on && ph.parts.get('far').on, broke);
    check('which the rules can call for without the button or the voice', phases(log).includes('speak'));
  }
  {
    const { ph } = bench({ shouts: [BOX, { id: 'bar', kind: 'bar', a: [16, 60], b: [36, 64] }], physics: LEVEL });
    const b = ph.spawnBall(26, 62, 0, 0);
    aim(b, {});
    ph.setPart('bar', true);
    run(ph, 0.3);
    const waits = !ph.parts.get('bar').on && Math.abs(b.y - 62) < 0.05;
    aim(b, { x: 26, y: 50 });
    run(ph, 0.05);
    check('a bar is never laid on top of a ball: it waits until the ball has left', waits && ph.parts.get('bar').on);
  }
  {
    const { ph, log } = bench({ shouts: [BOX], physics: LEVEL });
    ph.setPart('box', true, { voice: 0.5 });
    const half = voiceOf(ph).voice;
    ph.setPart('box', true, { voice: 0.5 });
    ph.action(true);
    ph.action(false);
    const kept = voiceOf(ph).voice === 1 && !phases(log).includes('speak');
    check('the rules can add to the voice', half === 0.5 && phases(log) === 'ready', `${half}: ${phases(log)}`);
    check('with nobody in play to shout, the voice is kept', kept);
    const p = ph.spawnBall(20, 50, 0, 0);
    const q = ph.spawnBall(32, 60, 0, 0);
    aim(p, {});
    aim(q, {});
    ph.action(true);
    const said = log.find((e) => e.n === 'shout' && e.phase === 'speak');
    check('in a multiball every ball shouts', said?.count === 2 && voiceOf(ph).rings.length === 2, `${said?.count}`);
    ph.setPart('box', true, { voice: 1 });
    ph.fresh();
    check('a new ball begins with no voice', voiceOf(ph).voice === 0);
  }
  {
    const { ph, log } = bench({ shouts: [BOX], physics: { ...LEVEL, shouts: { button: false } } });
    const b = ph.spawnBall(26, 60, 0, 0);
    aim(b, {});
    ph.setPart('box', true, { voice: 1 });
    ph.action(true);
    check('with `button` false the launch button does nothing', !phases(log).includes('speak') && voiceOf(ph).voice === 1);
  }
  {
    const pay = (e) => part.score.shout({ def: {}, ...e });
    check('speaking up pays, breaking a bar pays more', pay({ phase: 'speak' }) === 1000 && pay({ phase: 'break' }) === 2500 && pay({ phase: 'box' }) === 250 && pay({ phase: 'bar' }) === 100 && pay({ phase: 'gain' }) === 0 && part.score.shout({ def: { points: 400 }, phase: 'break' }) === 400);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', ...d }, L).length;
    check('it tells its author what would not work', !wrong({ x: 20, y: 30 }) && !wrong({ kind: 'bar', a: [10, 60], b: [20, 64] }) && wrong({}) && wrong({ kind: 'bar', a: [10, 60] }) && wrong({ kind: 'bar', a: [10, 60], b: [30, 60.5] }) && wrong({ kind: 'bar', a: [10, 60], b: [11, 61] }) && wrong({ x: 20, y: 30, kind: 'box' }) && wrong({ x: 20, y: 30, plays: ['flipper'] }) && wrong({ kind: 'bar', a: [10, 60], b: [20, 64], hits: 99 }));
    goodAdvice(check, 'shouts', [[{ r: 9 }, 'r', 'r must be between 1.5 and'], [{ reach: 99 }, 'reach', 'reach must be between 6 and'], [{ spread: 5 }, 'spread', 'spread must be between']]);
  }
  heard(check, part, [['shout', { phase: 'speak', count: 1 }], ['shout', { phase: 'speak', count: 3 }], ['shout', { phase: 'ready' }], ['shout', { phase: 'box' }], ['shout', { phase: 'laid' }], ['shout', { phase: 'bar', speed: 200, left: 2 }], ['shout', { phase: 'break', by: 'shout' }], ['shout', { phase: 'break', by: 'ball' }]]);
  soak(check, { bench, run }, example);
}
