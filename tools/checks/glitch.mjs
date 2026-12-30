// "I just saw a glitch" (src/glitch.js): the file it saves has to bring back the very moment, to the last digit, and
// `npm run glitch` has to notice when it does not. Also what the first such report found.
import { glitchName, glitchTape } from '../../src/glitch.js';
import { sizeOf } from '../../src/core/elements/splitters.js';
import { player } from '../bots.mjs';
import { lookAt } from '../glitch.mjs';
import { headlessGame } from '../sim-lib.mjs';
import { verify } from '../tape-lib.mjs';

const copy = (o) => JSON.parse(JSON.stringify(o));

export default async function glitch(check) {
  {
    const g = await headlessGame('quicksilver', { seed: 5, tape: true });
    const none = glitchTape(g);
    const play = player(g, { skill: 0.6, seed: 5 });
    g.game.start(2);
    const run = (sec) => { for (let n = 0; n < sec * 60 && g.game.tape; n++) { play(); g.frame(12000 + ((n * 7919) % 9000)); } };
    const seen = [];
    for (const sec of [0.4, 9, 23, 31]) { run(sec); if (g.game.tape) seen.push(copy(glitchTape(g, { build: 'here' }))); }
    g.game.flipper('left', true); // a hand between two pictures
    seen.push(copy(glitchTape(g)));
    const told = [];
    for (const t of seen) told.push(await lookAt(t));
    check('glitch: the game up to now, played again from the file, comes to the same step, score and place of every ball', seen.length === 5 && told.every((r) => r.same) && seen.some((t) => t.glitch.balls.length), told.map((r, i) => `${seen[i].result.secs} s: ${r.same ? seen[i].glitch.balls.length + ' balls' : r.why}`).join(', '));
    check('glitch: it says what went on just before', told.slice(1).every((r) => r.notes.length) && told.every((r) => r.notes.every((n) => n.t <= 12.01 && n.t >= 0)), told.map((r) => r.notes.length).join(', ') + ' events');
    const moved = copy(seen[2]);
    if (moved.glitch.balls[0]) moved.glitch.balls[0].x += 1e-9; else moved.glitch.balls.push({ id: 9, x: 1, y: 1, vx: 0, vy: 0 });
    const more = copy(seen[2]);
    more.result.score += 10;
    const [a, b] = [await lookAt(moved), await lookAt(more)];
    check('glitch: a file that is another game than the one here is found out, be it by a hair', !a.same && !b.same, `${a.why}; ${b.why}`);

    for (let n = 0; n < 60 * 900 && g.game.tape; n++) { play(); g.frame(); }
    const whole = await verify(copy(g.game.last));
    check('glitch: the game goes on as if nothing had been saved, and its own tape is whole', whole.ok && g.game.last.end === 'over' && !g.game.last.glitch, whole.why || `${whole.scores} on step ${whole.steps}`);
    const after = glitchTape(g, { kept: g.game.last });
    const last = await lookAt(copy(after));
    check('glitch: seen as the game ended, it is the whole game; before any game there is nothing to save', none === null && last.same && after.tape.length === g.game.last.tape.length && after.glitch.step === g.game.last.result.steps, last.why || `${last.score}`);
    const name = glitchName(after, new Date(2026, 0, 5, 7, 8, 9));
    check('glitch: the file says which machine and when', name === 'quicksilver-glitch-2026-01-05-070809.tape.json', name);
  }

  // 2026-12-29, a player: "i just shot 2 balls in quicksilver and they merged and both were lost". Two beads from the injectors
  // met over the right outlane and went down it as one ball, a second later, and no flipper was near them.
  {
    const g = await headlessGame('quicksilver', { seed: 1 });
    const { physics: ph, game, bus, tick } = g;
    game.start();
    tick(0.2);
    Object.assign(game.state, { mode: 'play', launched: true, saveUntil: 0 });
    const log = [];
    for (const n of ['ball:saved', 'ball:end']) bus.on(n, () => log.push(n));
    bus.on('splitter', (e) => { if (e.phase === 'whole') log.push('whole'); });
    const meet = () => {
      for (const b of [...ph.balls]) ph.removeBall(b);
      for (const [x, y, vx, vy] of [[49.2, 43.7, -5, -44], [48.1, 41.8, 7, -6]]) {
        const b = ph.spawnBall(x, y, vx, vy);
        b.vol = 0.5;
        ph.change(b, { size: sizeOf(0.5), of: 'mercury' }, 0);
        b.r = b.goal;
        b.m = b.matter.density * 0.5;
      }
      const from = log.length;
      tick(2.5, () => log.length < from + 2);
      return log.slice(from).join(' ');
    };
    const first = meet();
    tick(4, () => !(ph.waiting && game.feeds.length === 0)); // the ball that comes for it
    Object.assign(game.state, { mode: 'play', launched: true });
    const second = meet();
    check('quicksilver: beads that flow together over an outlane and go down it at once are given back, but only once a ball', first === 'whole ball:saved' && second === 'whole ball:end', `first: ${first}; again: ${second}`);
  }
}
