// The rules every machine shares, played without a picture: turns for several players, serving and saving, multiball,
// tilt, lanes, the bonus, extra balls, high scores, the match, and plugins that come and go in the middle of a game.
import { headlessGame } from '../sim-lib.mjs';
import lightshow from '../../src/plugins/fx-lightshow.js';

/** A game that has started, with its ball taken off the table: what happens next is up to the check. */
export async function playing(id = 'classic', opts = {}) {
  const g = await headlessGame(id, opts);
  g.game.start(opts.players);
  g.tick(0.3);
  g.empty = () => { for (const b of [...g.physics.balls]) g.physics.removeBall(b); };
  g.play = () => { g.empty(); g.game.state.mode = 'play'; g.game.state.launched = true; };
  /** A ball straight down the middle. */
  g.lose = () => { g.game.state.saveUntil = 0; g.play(); g.physics.spawnBall(26, 1.5, 0, -50); };
  /** Until something is true, at most `sec` seconds. Returns how long it took, or Infinity. */
  g.until = (sec, fn) => { let t = Infinity; const t0 = g.game.t; g.tick(sec, () => { if (fn()) { t = g.game.t - t0; return false; } return true; }); return t; };
  g.seen = {};
  g.bus.on('*', (e) => { g.seen[e.event] = (g.seen[e.event] || 0) + 1; });
  return g;
}
const lane = (g, i) => { const r = g.game.topLanes[i]; g.bus.emit('rollover', { id: r.id, def: r, x: r.x, y: r.y }); };
const names = (g) => g.game.topLanes.map((r) => (g.game.players[g.game.up].lanes.has(r.id) ? 'x' : '-')).join('');
const say = (o) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(2) : v}`).join(' ');

export default async function rules(check) {
  // ---- several players
  {
    const g = await playing();
    const { game, lamps } = g;
    const joined = [game.addPlayer(), game.addPlayer()];
    const log = [];
    g.bus.on('ball:ready', () => log.push(`${game.up + 1}.${game.state.ball}`));
    game.award(1000);
    lane(g, 0);
    const one = game.state.score;
    g.lose();
    g.until(8, () => game.up === 1);
    const second = { score: game.state.score, lanes: names(g), lamp: lamps.isOn(game.topLanes[0].lamp) && lamps.get(game.topLanes[0].lamp).mode === 'on' };
    game.award(500);
    g.lose();
    g.until(8, () => game.up === 2);
    g.lose();
    g.until(8, () => game.up === 0);
    check('three players take turns, each with their own score, lanes and lamps', joined.every(Boolean) && log.join(' ') === '2.1 3.1 1.2' && second.score === 0 && second.lanes === '---' && !second.lamp && game.state.score >= one && names(g)[0] === 'x', `${log.join(' ')}, player 2 began with ${say(second)}, player 1 came back to ${game.state.score}`);
    check('nobody can join once the second ball is up', game.addPlayer() === false && game.players.length === 3);
    game.state.extraBalls = 1;
    g.lose();
    g.until(8, () => log.length > 3);
    check('an extra ball is shot by the same player', log[3] === '1.2', log.join(' '));
    for (let i = 0; i < 9 && game.state.mode !== 'over'; i++) { g.lose(); const n = log.length; g.until(8, () => log.length > n || game.state.mode === 'over'); }
    check('the game ends after the last ball of the last player', log.join(' ') === '2.1 3.1 1.2 1.2 2.2 3.2 1.3 2.3 3.3' && game.state.mode === 'over', log.join(' '));
    const order = [];
    while (game.entry && order.length < 9) { order.push(game.entry.player + 1); for (let i = 0; i < 3; i++) game.entryInput(0); }
    check('every good score gets its initials, one after the other', game.state.mode === 'over' && order.length === game.players.filter((p) => p.score > 0).length && order.length >= 2 && order.every((p, i) => !i || p > order[i - 1]), `asked players ${order.join(', ')}; ${game.players.map((p) => p.score).join(' / ')}`);
  }
  {
    const g = await playing('beacon-point', { players: 2 });
    const { game, rules } = g;
    const S = rules.story;
    const fire = (sid) => { const d = rules.shots[sid]; g.bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, x: 26, y: 50 }); };
    g.play();
    fire([].concat(S.start)[0]);
    for (const goal of S.chapters[0].goals) for (let i = 0; i < (goal.count || 1); i++) fire(goal.shot);
    const lamp = S.chapters[0].lamp;
    const mine = g.lamps.get(lamp).mode;
    g.lose(); g.until(9, () => game.up === 1);
    const theirs = g.lamps.get(lamp).mode;
    g.lose(); g.until(9, () => game.up === 0);
    check('each player has their own story', mine === 'on' && theirs !== 'on' && g.lamps.get(lamp).mode === 'on', `chapter lamp: player 1 ${mine}, player 2 ${theirs}, player 1 again ${g.lamps.get(lamp).mode}`);
  }
  {
    // what a chapter makes of the ball ends with the ball: a big one could not be launched
    const g = await playing('under-the-quilt');
    const { game, physics: ph, rules } = g;
    const fire = (sid) => { const d = rules.shots[sid]; g.bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, x: 26, y: 50 }); };
    const odd = () => ph.balls.filter((b) => b.r !== ph.r || b.of !== 'steel').length;
    const begin = () => { g.play(); ph.spawnBall(26, 60); fire([].concat(rules.story.start)[0]); g.tick(1); };
    begin();
    const big = ph.balls[0]?.r;
    g.lose();
    g.until(12, () => game.state.mode === 'ready' && ph.waiting);
    g.tick(3);
    const next = { chapter: !!game.story, odd: odd(), r: ph.waiting?.r };
    check('a ball that is lost takes its size and matter with it, and the next one is an ordinary ball', big > ph.r && next.chapter && next.odd === 0 && next.r === ph.r, say({ big, ...next }));
    // something makes a ball big while it waits, as a chapter's timer can
    g.empty();
    game.serve(true);
    ph.change(ph.balls[0], { size: 1.8 });
    g.tick(0.5);
    const held = ph.balls[0].r;
    ph.plungerPull(true); g.tick(1); ph.plungerPull(false);
    const grew = g.until(6, () => ph.balls[0]?.r > ph.r);
    // and one that is given back while the chapter runs
    g.empty();
    begin();
    g.game.state.saveUntil = game.t + 30;
    g.empty(); g.game.state.mode = 'play'; game.state.launched = true;
    ph.spawnBall(26, 1.5, 0, -50);
    g.until(12, () => ph.waiting);
    g.tick(1);
    const back = { odd: odd(), r: ph.waiting?.r };
    check('a ball that the ball save gives back is an ordinary one', back.odd === 0 && back.r === ph.r, say(back));
    check('a ball on the plunger grows only once it has left the lane', held === ph.r && grew < Infinity, say({ held, grew }));
  }
  {
    // which chapter is lit: another one every game, and the next with every hit on a slingshot
    const g = await playing('beacon-point');
    const S = g.rules.story;
    const lit = () => S.chapters.findIndex((c) => g.lamps.get(c.lamp).mode === 'blink');
    const sling = () => g.bus.emit('sling', { id: 'slingL', def: { points: 10 }, x: 9, y: 25 });
    g.play();
    const seen = [lit()];
    for (let i = 0; i < S.chapters.length; i++) { sling(); seen.push(lit()); }
    check('a slingshot moves the lit chapter on, round and round', seen.join() === [...S.chapters.keys(), 0].join(), seen.join(' '));
    const d = g.rules.shots[[].concat(S.start)[0]];
    g.bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, x: 26, y: 50 });
    const run = g.lamps.get(S.chapters[0].lamp).mode;
    sling();
    check('it leaves a running chapter alone', run === 'pulse' && g.lamps.get(S.chapters[0].lamp).mode === 'pulse' && lit() === -1, `${run}, then ${g.lamps.get(S.chapters[0].lamp).mode}`);
    g.game.restart();
    g.play();
    check('the next game begins with the next chapter', lit() === 1, `chapter ${lit() + 1}`);
  }

  // ---- serving
  {
    const g = await playing();
    g.lose();
    g.game.state.saveUntil = g.game.t + 5;
    const back = g.until(3, () => g.physics.waiting);
    const mode = g.game.state.mode;
    const out = g.until(5, () => g.physics.balls.some((b) => b.x < g.layout.laneX));
    check('a saved ball comes back and is shot out by the machine', back < 1 && mode === 'ready' && out < 4 && g.game.state.ball === 1, say({ back, mode, out }));
  }
  {
    const g = await playing();
    g.play();
    g.physics.spawnBall(20, 60, 0, 150);
    g.game.feed(2);
    let modes = 'play';
    let most = 0;
    g.tick(6, () => { modes += modes.endsWith(g.game.state.mode) ? '' : ' ' + g.game.state.mode; most = Math.max(most, g.physics.balls.filter((b) => b.x < g.layout.laneX).length); });
    check('balls added to the game come from the plunger, and play goes on meanwhile', modes === 'play' && most >= 2 && g.seen['ball:launch'] === 2 && !['blink'].includes(g.lamps.get(g.game.topLanes[1].lamp).mode), `${most} on the playfield, modes: ${modes}, launches ${g.seen['ball:launch']}`);
  }
  {
    const g = await playing();
    g.game.plunger(true); g.tick(0.12); g.game.plunger(false); // a tap
    g.tick(0.1);
    const left = g.game.state.mode;
    const back = g.until(5, () => g.game.state.mode === 'ready');
    check('a plunge that is too soft has not launched the ball', left === 'play' && back < 5 && !g.game.state.launched && g.game.state.saveUntil === 0, say({ left, back }));
    g.game.plunger(true); g.tick(1); g.game.plunger(false);
    g.tick(0.2);
    check('the next pull launches it, and starts the ball save', g.game.state.mode === 'play' && g.game.state.saveUntil > g.game.t + 5);
  }
  {
    const g = await playing();
    g.play();
    const gone = g.until(6, () => g.physics.balls.length > 0); // as if a plugin had taken it
    check('a ball that has vanished is replaced', gone > 2.5 && gone < 4 && g.game.state.ball === 1, say({ gone }));
    g.play();
    const b = g.physics.spawnBall(26, 50);
    const pin = () => Object.assign(b, { x: 26, y: 50, vx: 0, vy: 0 });
    g.physics.setFlipper('left', true);
    let early = 0;
    g.tick(12, () => { if (b.alive) pin(); early = g.seen.search || 0; });
    g.physics.setFlipper('left', false);
    const t = g.until(25, () => { if (b.alive) pin(); return !b.alive; });
    const again = g.until(5, () => g.physics.balls.length > 0);
    check('a stuck ball is searched for, then replaced; a player who holds a flipper up is left alone', early === 0 && g.seen.search === 4 && t > 6 && t < 20 && again < 3 && g.game.state.ball === 1, say({ early, tries: g.seen.search, replaced: t }));
  }

  // a ball that a player traps for long, lets go for a moment and catches again is not "stuck"
  {
    let kicked = 0;
    for (const seed of [1, 2, 3, 4]) {
      const g = await playing('beacon-point', { seed });
      g.play();
      const f = g.physics.flippers.find((x) => x.def.key === 'left' && !x.def.over);
      g.game.flipper('left', true);
      g.tick(0.2);
      g.physics.spawnBall(f.def.x + 2, f.def.y + 5);
      g.tick(2);
      for (const [off, on] of [[0.06, 7], [0.1, 7]]) {
        g.game.flipper('left', false);
        g.tick(off);
        g.game.flipper('left', true);
        g.tick(on);
      }
      g.game.flipper('left', false);
      g.tick(0.3);
      kicked += g.seen.search || 0;
    }
    check('letting a trapped ball go to shoot does not set off the ball search', kicked === 0, `${kicked} times in 4 games`);
  }

  // the same presses make the same game on any screen, and a picture that takes long swallows none
  {
    const play = async (hz, hitch = 0) => {
      const g = await playing('beacon-point', { seed: 5 });
      const todo = [];
      for (let i = 0; i < 60; i++) { const key = i % 3 ? 'left' : 'right'; todo.push([0.7307 + i * 0.3101, () => g.game.flipper(key, true)], [0.8203 + i * 0.3101, () => g.game.flipper(key, false)]); }
      todo.push([0.5004, () => g.game.plunger(true)], [1.4011, () => g.game.plunger(false)]);
      todo.sort(([a], [b]) => a - b);
      let clock = 0;
      const way = [];
      while (clock < 20) {
        const next = Math.min(20, clock + (hitch && clock > 6 && clock < 6 + hitch / 2 ? hitch : 1 / hz));
        while (todo.length && todo[0][0] < next) { const [t, act] = todo.shift(); if (t > clock) { g.physics.step(t - clock); clock = t; } act(); }
        g.physics.step(next - clock);
        clock = next;
      }
      for (const b of g.physics.balls) way.push(b.x.toFixed(4), b.y.toFixed(4));
      return `${g.game.state.score} ${way.join(' ')}`;
    };
    const [a, b, c, d] = [await play(60), await play(144), await play(30), await play(60, 0.25)];
    check('the same presses make the same game at 30, 60 and 144 pictures a second, and when one takes a quarter of a second', a === b && a === c && a === d, `${a} | ${b} | ${c} | ${d}`);
  }

  // ---- multiball
  {
    const g = await playing();
    const { game, physics, lamps, plugins } = g;
    const k = physics.kickers[0];
    const shoot = () => { physics.spawnBall(k.def.x, k.def.y - 4, 0, 60); };
    g.play();
    g.bus.emit('bank:complete', { bank: 'A' });
    plugins.disable('multiball', false); // off and on again, it must still be asked before the mystery award
    plugins.enable('multiball', false);
    shoot();
    g.tick(0.8);
    const locked = lamps.get('lock1').mode;
    const next = g.until(3, () => physics.waiting);
    check('the lit saucer locks a ball, also after Multiball was switched off and on', locked === 'on' && next < 3 && game.state.ball === 1, say({ lock1: locked, next }));
    g.play();
    g.bus.emit('bank:complete', { bank: 'A' });
    game.tilt();
    shoot();
    g.tick(1);
    check('a tilted ball is not locked', lamps.get('lock2').mode === 'blink', say({ lock2: lamps.get('lock2').mode }));
    g.until(14, () => game.state.mode === 'ready');
    g.play();
    shoot();
    g.tick(0.8);
    const both = g.until(4, () => physics.balls.length === 2);
    check('the second lock starts a multiball with both balls, and the ramp is lit for the jackpot', both < 4 && lamps.get('rampLamp').mode === 'blink' && lamps.get('jackpot').mode === 'pulse', say({ both, ramp: lamps.get('rampLamp').mode }));
    game.state.saveUntil = 0;
    while (physics.balls.length > 1) { const b = physics.balls[0]; Object.assign(b, { x: 26, y: 1.5, vx: 0, vy: -50, held: null, ride: null }); g.tick(0.1); }
    check('it is over when one ball is left', lamps.get('jackpot').mode === 'off' && lamps.get('rampLamp').mode === 'off' && game.state.mode === 'play');
    plugins.setSetting('multiball', 'balls', 3);
    const kept = [];
    for (const n of [1, 2, 3]) { g.until(3, () => physics.waiting || game.state.mode === 'play'); g.play(); g.bus.emit('bank:complete', { bank: 'A' }); shoot(); g.tick(0.8); kept.push(n < 3 ? lamps.get('lock' + n).mode : ''); }
    const three = g.until(5, () => physics.balls.length === 3);
    check('set to three balls, it takes three locks', kept[0] === 'on' && kept[1] === 'on' && three < 5, say({ kept: kept.join(), three }));
  }
  {
    const g = await playing('beacon-point');
    const { game, physics, rules } = g;
    const S = rules.story;
    const st = game.players[0].own.story;
    for (const c of S.chapters) st.played[c.id] = true;
    st.lit = true;
    g.lose(); // the ball that starts the finale is lost at once
    const d = rules.shots[[].concat(S.start)[0]];
    g.bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, x: 26, y: 50 });
    let most = 0;
    g.tick(9, () => { most = Math.max(most, physics.balls.filter((b) => b.x < g.layout.laneX).length); });
    const paid = [];
    g.bus.on('jackpot', (e) => paid.push(e.shot));
    const [a, b] = S.finale.jackpot.shots;
    const lit = (sid) => g.lamps.get(rules.shots[sid].lamp).mode === 'blink';
    const hit = (sid) => { const s = rules.shots[sid]; g.bus.emit(s.on, { id: s.id, phase: s.phase, def: { kind: s.kind }, x: 26, y: 50 }); };
    const seen = [];
    for (const sid of [a, a, b, a]) { hit(sid); seen.push(lit(a)); }
    check('in the finale a shot that has paid a jackpot goes dark until another one pays', paid.join() === [a, b, a].join() && seen.join() === 'false,false,true,false', say({ paid, seen }));
    check('the finale brings all its balls, even if the first one is lost', most >= S.finale.multiball && game.state.ball === 1, `${most} of ${S.finale.multiball} on the playfield`);
  }

  // ---- tilt
  {
    const g = await playing();
    const { game } = g;
    for (let i = 0; i < 6; i++) game.nudge(1, 0);
    const before = game.state.warnings;
    g.tick(8);
    g.play();
    g.physics.spawnBall(26, 80);
    game.nudge(1, 0); game.nudge(1, 0);
    const two = game.state.warnings;
    game.nudge(1, 0);
    const three = game.state.warnings;
    game.nudge(1, 0);
    check('two nudges are free, the third warns, the fourth tilts; before the launch none count', before === 0 && two === 0 && three === 1 && game.state.tilted, say({ before, two, three, tilted: game.state.tilted }));
    const s0 = game.state.score;
    const bonus = game.state.bonus;
    lane(g, 0);
    g.bus.emit('standup', { def: {}, x: 1, y: 1 });
    game.feed(2);
    g.bus.emit('jackpot', {});
    check('a tilted table pays nothing', game.state.score === s0 && game.state.bonus === bonus);
    const over = g.until(20, () => game.state.ball === 2);
    check('and is alive again with the next ball, which begins with a tilt bob that hangs still', over < 20 && !game.state.tilted && game.state.warnings === 0 && g.physics.flippersEnabled && g.physics.cab.swing === 0, say({ over, swing: g.physics.cab.swing }));
  }

  // ---- lanes, bonus, extra balls
  {
    const g = await playing();
    const { game, lamps } = g;
    g.play();
    g.plugins.disable('skill-shot', false);
    const n = game.topLanes.length;
    lane(g, 0);
    const lit = [names(g)];
    for (const key of ['right', 'left', 'left']) { game.flipper(key, true); game.flipper(key, false); lit.push(names(g)); }
    const wrap = (s, d) => [...s].map((_, i) => s[(i - d + s.length) % s.length]).join('');
    check('the flipper buttons move the lit lanes', lit[1] === wrap(lit[0], 1) && lit[2] === lit[0] && lit[3] === wrap(lit[0], -1) && lamps.isOn(game.topLanes[lit[3].indexOf('x')].lamp), lit.join(' '));
    game.players[0].lanes.clear();
    const paid = [];
    g.bus.on('score', (e) => { if (e.source === 'lanes') paid.push(e.points); });
    for (let i = 0; i < n; i++) lane(g, i);
    lane(g, n - 1);
    lane(g, 0);
    check('a full set of lanes pays once', paid.length === 1 && g.seen['lanes:complete'] === 1 && names(g).split('x').length - 1 === 2, `${paid.length} times, then ${names(g)}`);
  }
  for (const hurry of [false, true]) {
    const g = await playing();
    const { game } = g;
    g.lose();
    Object.assign(game.state, { score: 0, bonus: 12340, bonusMult: 3 });
    if (hurry) { game.flipper('left', true); game.flipper('right', true); }
    let steps = 0;
    g.bus.on('bonus', () => steps++);
    const t = g.until(8, () => game.state.ball === 2);
    const got = game.state.score;
    check(hurry ? 'holding both flippers hurries the bonus along' : 'the bonus is counted in full, step by step', got >= 37020 && got < 39000 && (hurry ? steps === 1 && t < 1.5 : steps > 8 && steps < 20 && t < 4), say({ got, steps, t }));
  }
  {
    const g = await playing();
    const { game } = g;
    g.play();
    game.config.replay = 5000;
    game.award(4000); game.award(4000); game.award(4000);
    const once = game.state.extraBalls;
    for (let i = 0; i < 5; i++) game.extraBall();
    check('the replay score wins one extra ball, and a player can only win a few', once === 1 && game.state.extraBalls === game.config.extraBalls && g.lamps.isOn('extra') && g.seen.replay === 1, say({ once, inAll: game.state.extraBalls }));
  }
  {
    const g = await playing();
    const { game } = g;
    game.state.ball = game.state.balls;
    game.state.score = 12350;
    game.scores = [];
    g.lose();
    g.until(9, () => game.entry);
    game.flipper('left', true);
    const letter = game.entry.letters[0];
    g.physics.setFlipper('right', true);
    game.flipper('right', false);
    const free = g.physics.flippers.every((f) => !f.pressed);
    game.restart();
    check('initials: a flipper picks letters and can always be let go; "New game" keeps the score', letter === 26 && free && game.scores.length === 1 && game.scores[0].score >= 12350 && game.state.mode === 'ready' && !game.entry, say({ letter, free, saved: game.scores.map((s) => s.score).join() }));
    const roll = Math.random;
    Math.random = () => 0.57; // the match draws 50
    game.state.ball = game.state.balls;
    game.state.score = 50;
    game.scores = Array.from({ length: 5 }, () => ({ name: 'AAA', score: 1e9 }));
    g.play();
    game.state.tilted = true;
    g.physics.spawnBall(26, 1.5, 0, -50);
    g.until(9, () => game.state.mode === 'over');
    Math.random = roll;
    g.tick(7);
    const idle = game.state.mode;
    game.start();
    g.tick(2);
    check('the match gives the next game an extra ball', g.seen.match === 1 && idle === 'attract' && game.state.extraBalls === 1, say({ after: idle, extra: game.state.extraBalls }));
  }

  // ---- how the parts of the table are switched
  {
    const g = await playing('classic', { players: 2, change: (m) => { m.layout.kickbacks = [{ id: 'used', x: 1.5, y: 24, each: false }, { id: 'won', x: 50.5, y: 24, on: false }]; } });
    const { game, physics } = g;
    const now = () => ['used', 'won'].map((id) => (physics.parts.get(id).on ? 'on' : 'off')).join('+');
    physics.setPart('used', false);
    physics.setPart('won', true);
    const turns = [now()];
    for (const up of [1, 0]) { g.lose(); g.until(8, () => game.up === up); turns.push(now()); }
    check('each player finds the parts as they have left them', turns.join(' ') === 'off+on on+off off+on', turns.join(' '));
    game.restart();
    check('a new game finds every part switched as the table has it', now() === 'on+off', now());
  }

  // ---- lamps and plugins
  {
    const g = await headlessGame('classic');
    g.plugins.register(lightshow);
    g.tick(3);
    const chase = [...g.lamps.map.values()].filter((l) => l.mode !== 'off').length;
    g.game.start();
    g.tick(2);
    const blinking = g.game.topLanes.filter((r) => g.lamps.get(r.lamp).mode === 'blink').length;
    check('the lamps that a new game lights stay lit after the attract show', chase > 0 && blinking === 1, `${chase} lamps on before, skill shot lit: ${blinking}`);
    const { lamps } = g;
    lamps.set('save', true, 0.3);
    lamps.blink('save');
    check('a dimmed lamp blinks at full strength', lamps.get('save').level === 1);
    // all lamps together: how often in one second does their light go up and down again by a quarter of what they can give?
    const pulses = (start) => {
      g.tick(3);
      start();
      const all = [...lamps.map.keys()];
      let [low, high, up, n] = [Infinity, -Infinity, false, 0];
      g.tick(1, () => {
        const light = all.reduce((sum, id) => sum + Math.min(1, lamps.value(id)), 0) / all.length;
        low = Math.min(low, light);
        high = Math.max(high, light);
        if (!up && light > low + 0.25) { up = true; n++; high = light; }
        if (up && light < high - 0.25) { up = false; low = light; }
        return true;
      });
      return n;
    };
    const shows = Object.fromEntries([['jackpot', () => g.bus.emit('jackpot', { points: 1 })], ['bank', () => g.bus.emit('bank:complete', {})], ...['strobe', 'sparkle', 'chase', 'sweepUp', 'radial'].map((kind) => [kind, () => lamps.show(kind, { dur: 1, hz: 10 })])].map(([name, start]) => [name, pulses(start)]));
    check('the lamps of a table never flash together more than three times a second', Object.values(shows).every((n) => n <= 3), say(shows));
    let ran = '';
    const plugin = (mark) => ({ id: 'probe', name: 'Probe', setup(api) { api.on('spinner', () => { ran += mark; }); api.after(0.5, () => { ran += mark.toUpperCase(); }); } });
    g.plugins.register(plugin('a'));
    g.plugins.register(plugin('b'));
    g.bus.emit('spinner', { def: {} });
    g.plugins.disable('probe', false);
    g.tick(1);
    check('a newer copy of a plugin replaces the old one, and a plugin that is off does nothing more', ran === 'b', `ran "${ran}"`);
    const piece = { position: { x: 0 } };
    const errors = [];
    const { error } = console;
    console.error = (...a) => errors.push(a.join(' '));
    g.plugins.register({ id: 'mover', name: 'Mover', setup(api) { api.on('frame', () => ['wheel', 'nobody'].forEach((id) => api.fx.toy(id, (p) => { p.position.x++; }))); } });
    g.bus.emit('frame', {}); // nothing is drawn here
    g.plugins.ctx.getView = () => ({ dyn: { toys: [{ def: { id: 'cat' }, g: { children: [{}] } }, { def: { id: 'wheel' }, g: { children: [piece] } }] } });
    g.bus.emit('frame', {});
    g.plugins.disable('mover', false);
    g.bus.emit('frame', {});
    g.plugins.ctx.getView = () => null;
    console.error = error;
    check('a plugin can move a toy by its id, and nothing happens where there is none', piece.position.x === 1 && !errors.length, `moved ${piece.position.x} times ${errors[0] || ''}`);
  }
  {
    // an inlane lights the spinner
    const g = await playing('beacon-point');
    g.play();
    const turn = () => { const n = g.game.state.score; g.bus.emit('spinner', { id: 'spin1', def: g.layout.spinners[0], omega: 20, x: 48.6, y: 62 }); return g.game.state.score - n; };
    const lamp = () => g.lamps.get('spin').mode;
    const dark = [turn(), lamp()];
    const inl = g.layout.rollovers.find((r) => r.kind === 'inlane');
    g.bus.emit('rollover', { id: inl.id, def: inl, x: inl.x, y: inl.y });
    const lit = [turn(), lamp()];
    g.empty();
    g.physics.spawnBall(26, 60);
    g.tick(8.5, () => { for (const b of g.physics.balls) { b.x = 26; b.y = 60; b.vx = b.vy = 0; } return true; });
    const still = lamp();
    g.tick(1.5, () => { for (const b of g.physics.balls) { b.x = 26; b.y = 60; b.vx = b.vy = 0; } return true; });
    const after = [turn(), lamp()];
    check('an inlane lights the spinner for nine seconds, and it pays five times as much', dark[0] > 0 && lit[0] === 5 * dark[0] && after[0] === dark[0] && [dark[1], lit[1], still, after[1]].join() === 'off,blink,blink,off', `${dark.join(' ')} → ${lit.join(' ')} → ${after.join(' ')}`);
  }
}
