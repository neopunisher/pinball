// What the display in the backbox says (page() in src/render/scoreboard.js) while bots play a whole game for three.
import { player } from '../bots.mjs';
import { headlessGame } from '../sim-lib.mjs';
import { Scoreboard, page } from '../../src/render/scoreboard.js';

const words = (say) => [say.a, say.b, say.c, say.mine, say.ball, say.who, say.msg, say.hint, say.mult, say.extra, say.high, say.goal, say.time, ...(say.scores || []).map((s) => s.text)].flat().filter(Boolean);
const digits = (s) => +String(s).replace(/\D/g, '');

export default async function scoreboard(check) {
  const g = await headlessGame('beacon-point', { seed: 4 });
  const { game, bus, tick } = g;
  const board = new Scoreboard(game);
  const skin = { id: 'x', backbox: { display: { type: 'reels' } } };
  const play = player(g, { skill: 0.2, seed: 4 });
  let match = null;
  bus.on('*', (e) => { board.on(e, game.t); if (e.event === 'match') match = e; });
  const seen = []; // everything that was said, and what was true at that moment
  const watch = () => {
    if (board.look(game.t, { skin, bbKey: 'painted' }) != null) seen.push({ say: board.say, t: game.t, up: game.up, mode: game.state.mode, ball: game.state.ball, tilted: game.state.tilted, left: game.count?.left, entry: game.entry && { ...game.entry }, scores: game.players.map((p, i) => (i === game.up ? game.state.score : p.score)) });
  };
  game.start(3);
  tick(900, () => { if (!game.entry || seen.filter((s) => s.entry?.player === game.entry.player).length > 200) play(); watch(); return game.state.mode !== 'attract'; });
  const ended = game.state.mode === 'attract';
  tick(1.5, watch); // the drums run on to the final scores
  const wrong = (list, ok) => list.find((s) => !ok(s));

  const plays = seen.filter((s) => s.say.kind === 'play' && s.mode !== 'attract');
  const bad = wrong(plays, ({ say, up, ball, scores }) => say.scores.length === 3 && say.scores.every((s, i) => s.up === (i === up) && digits(s.text) === scores[i]) && say.who === `PLAYER ${up + 1}` && say.ball === `BALL ${ball}`);
  check('display: three players see all their scores, whose turn it is and which ball', ended && plays.length > 200 && !bad && new Set(plays.map((s) => s.up)).size === 3, bad ? JSON.stringify(bad) : `${plays.length} pages of a game that ended ${game.players.map((p) => p.score).join(' / ')}`);
  const junk = wrong(seen, ({ say }) => words(say).every((w) => !/undefined|NaN|null|object/.test(w)));
  check('display: nothing senseless in a whole game', !junk, junk ? JSON.stringify(junk.say) : `${new Set(seen.map((s) => JSON.stringify(s.say))).size} different pages`);

  const twice = wrong(plays, ({ say }) => say.msg !== say.ball);
  check('display: the ball is said once', !twice, twice ? JSON.stringify(twice.say) : '');

  const count = plays.filter((s) => s.left > 0);
  check('display: the bonus counts down', count.length > 20 && !wrong(count, (s) => digits(s.say.msg) === s.left && s.say.msg.startsWith('BONUS')), `${count.slice(0, 3).map((s) => s.say.msg).join(', ')} ...`);

  const asked = seen.filter((s) => s.entry);
  const who = [...new Set(asked.map((s) => s.entry.player))];
  check('display: initials are asked of the right player, and it says which keys to use', who.length > 1 && who.every((p) => { const said = asked.filter((s) => s.entry.player === p).flatMap((s) => words(s.say)); return said.includes(`PLAYER ${p + 1}`) && said.includes('FLIPPERS PICK A LETTER') && said.includes('LAUNCH TAKES IT') && who.every((q) => q === p || !said.includes(`PLAYER ${q + 1}`)); }), `asked players ${who.map((p) => p + 1).join(', ')}`);

  const show = seen.filter((s) => s.say.kind === 'match');
  const run = show.filter((s) => s.say.run < 1);
  const still = show.filter((s) => s.say.run === 1);
  const steps = run.filter((s, i) => i && s.say.n !== run[i - 1].say.n).map((s) => s.t);
  check('display: the match runs through its numbers, slower and slower, and stops on the one that was drawn', steps.length > 12 && steps.at(-1) - steps.at(-2) > 2 * (steps[1] - steps[0]) && still.length > 10 && !wrong(still, (s) => s.say.n === match.n) && still.some((s) => s.say.c === (match.won.length ? 'EXTRA BALL NEXT GAME' : 'GAME OVER')), `${steps.length} numbers, then ${still[0]?.say.n}; drawn ${match?.n}`);

  check('display: the score reels end on the scores', board.reels.map((r) => +r.join('')).join() === game.players.map((p) => p.score % 1e7).join(), board.reels.map((r) => r.join('')).join(' / '));

  const idle = Array.from({ length: 40 }, (_, i) => page(game, i * 3.5 + 0.1));
  const said = idle.flatMap(words);
  check('display: between games it shows how to start, the high scores and the last game', ['FREE PLAY', 'HIGH SCORES', 'LAST GAME'].every((w) => said.includes(w)) && idle.some((s) => s.past && s.scores.length === 3), [...new Set(idle.map((s) => s.a || s.msg))].join(', '));

  game.state.mode = 'play';
  game.story = { name: 'THE LONG NIGHT', goal: 'HIT THE BUMPERS  12 TO GO', timeLeft: 46.2, timeTotal: 60 };
  const told = words(page(game, 1));
  check('display: the time left does not look like another digit', told.includes('TIME 47') && !told.some((w) => /\d+S$/.test(w)), told.filter((w) => /TIME|47/.test(w)).join(', ')); // on segments S and 5 are the same
  game.state.tilted = true;
  check('display: a tilt takes it over', page(game, 1).a === 'TILT');
}
