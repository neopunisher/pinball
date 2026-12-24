// What players do at the worst possible moment: tilting between two balls, New game in the middle of everything, switching
// plugins while they are busy. And what the display says to whom. Each of these once went wrong.
import { playing } from './rules.mjs';

/** The game with its display running along, as it does on a screen. shown(sec): every message with the seconds it could be read. */
async function table(id = 'classic', opts = {}) {
  const g = await playing(id, opts);
  const { game, physics } = g;
  const tick = g.tick;
  g.tick = (sec, fn) => tick(sec, (i) => { game.display.current(game.t); return fn ? fn(i) : true; });
  g.tick(2); // until it has said whose ball it is
  /** A ball that stays up there, so that nothing ends before its time. */
  g.hover = () => {
    g.play();
    const b = physics.spawnBall(26, 85);
    physics.forces = [(o) => { if (o === b) Object.assign(o, { x: 26, y: 85, vx: 0, vy: 0, ux: 0, uy: 0 }); }];
  };
  g.fire = (sid) => { const d = g.rules.shots[sid]; g.bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, ball: null, x: 26, y: 50 }); };
  g.start = () => g.fire([].concat(g.rules.story.start)[0]);
  g.shown = (sec, stop = () => false) => {
    const log = [];
    g.tick(sec, () => {
      const m = game.display.current(game.t);
      const text = typeof m === 'string' ? m : m?.text;
      if (text) { if (log.at(-1)?.text === text) log.at(-1).sec += 1 / 60; else log.push({ text, sec: 1 / 60 }); }
      return !stop();
    });
    return log;
  };
  const lose = g.lose;
  g.lose = () => { physics.forces = []; lose(); };
  g.next = () => { g.lose(); return g.until(12, () => game.state.mode === 'ready' || game.state.mode === 'over'); };
  g.pays = [];
  g.bus.on('score', (e) => g.pays.push(e));
  const k = physics.kickers[0];
  /** Classic: a ball into the saucer, and with two of them a multiball. */
  g.saucer = () => physics.spawnBall(k.def.x, k.def.y - 4, 0, 60);
  g.lock = () => { g.play(); g.bus.emit('bank:complete', { bank: 'A' }); g.saucer(); };
  return g;
}
const read = (log, text) => log.filter((m) => m.text.includes(text)).reduce((a, m) => a + m.sec, 0);
const list = (log) => log.map((m) => `${m.text} ${m.sec.toFixed(1)} s`).join(', ');
const STORIES = ['beacon-point', 'hollow-manor', 'moon-bunnies', 'rocket-diner'];

export default async function trouble(check) {
  // ---- classic: the multiball
  {
    const ends = [];
    for (const [players, when] of [[2, 0.1], [2, 0.5], [1, 0.2]]) {
      const g = await table('classic', { players });
      g.lock();
      g.tick(3);
      let locked = false;
      g.bus.on('ball:remove', (e) => { if (e.why === 'locked') locked = true; });
      g.lock();
      g.until(3, () => locked);
      g.tick(when);
      g.game.tilt();
      g.tick(12);
      ends.push(`${g.game.state.mode} ${g.physics.balls.length} ball, player ${g.game.up + 1} ball ${g.game.state.ball}`);
    }
    check('a tilt while the locked balls are on their way back does not stop the game', ends.join('; ') === 'ready 1 ball, player 2 ball 1; ready 1 ball, player 2 ball 1; ready 1 ball, player 1 ball 2', ends.join('; '));
  }
  {
    const g = await table();
    const { game, lamps } = g;
    const ramp = () => { g.play(); g.bus.emit('ramp', { id: 'ramp', phase: 'exit', def: g.physics.rides[0].def, x: 40, y: 80 }); };
    g.lock(); g.tick(3); g.lock(); g.tick(3);
    const running = lamps.get('jackpot').mode;
    game.restart();
    g.tick(0.5);
    g.pays.length = 0;
    for (let i = 0; i < 3; i++) ramp();
    const paid = g.pays.filter((e) => e.source === 'jackpot').length;
    g.lock();
    g.tick(1);
    check('New game in the middle of a multiball ends it: no jackpots, and the lock works', running !== 'off' && !paid && lamps.get('lock1').mode === 'on', `${paid} jackpots, first lock ${lamps.get('lock1').mode}`);
  }
  {
    const g = await table();
    g.lock(); g.tick(3); g.lock(); g.tick(3);
    g.bus.emit('bank:complete', { bank: 'A' });
    const during = g.lamps.get('lock1').mode;
    g.play();
    g.bus.emit('ball:lost', { remaining: 1 });
    g.tick(0.5);
    check('a lock that is lit during a multiball can be used after it', during !== 'blink' && g.lamps.get('lock1').mode === 'blink', `during ${during}, after ${g.lamps.get('lock1').mode}`);
  }
  {
    const g = await table();
    g.lock();
    g.until(9, () => g.game.state.mode === 'play' && g.physics.balls.some((b) => b.x > 52 && b.vy > 100));
    g.tick(5);
    check('the ball that comes after a lock is saved like any other', g.game.state.saveUntil > g.game.t + 1, `${(g.game.state.saveUntil - g.game.t).toFixed(1)} s left, 5 s after its launch`);
  }
  {
    const g = await table();
    const roll = Math.random;
    Math.random = () => 14.5 / 15; // EXTRA BALL
    g.game.players[0].own.multiball.ready = false; // or the saucer would lock it
    g.play();
    g.saucer();
    g.until(2, () => g.physics.kickers[0].held);
    g.tick(0.5);
    g.game.tilt();
    g.tick(2);
    Math.random = roll;
    check('a tilt while the mystery wheel spins costs what it would have given', g.game.state.extraBalls === 0, `${g.game.state.extraBalls} extra balls`);
  }

  // ---- New game
  {
    const g = await table('classic', { players: 3 });
    const { game } = g;
    game.scores = [];
    for (let i = 0; i < 9; i++) { game.state.score = [111110, 222220, 333330][game.up]; g.next(); }
    const asked = !!game.entry;
    game.restart();
    check('New game while initials are entered keeps the scores of all players', asked && [333330, 222220, 111110].every((n) => JSON.stringify(game.scores).includes(n)), JSON.stringify(game.scores));
  }
  {
    const g = await table('beacon-point');
    const { game, physics } = g;
    game.plunger(true); g.tick(1); game.plunger(false); g.tick(1);
    for (const b of physics.balls) Object.assign(b, { x: 26, y: 1.5, vx: 0, vy: -50, ride: null, held: null });
    const drawn = g.until(5, () => physics.plunger.pulling);
    g.tick(0.3);
    game.restart();
    const p = physics.plunger;
    check('New game while the machine draws the plunger lets go of it', drawn < 5 && !p.pulling && p.pull === 0 && p.y === p.rest);
  }
  {
    const g = await table('beacon-point');
    const lane = g.layout.rollovers.find((r) => r.kind === 'inlane');
    const sp = g.layout.spinners[0];
    const turn = () => { g.pays.length = 0; g.bus.emit('spinner', { id: sp.id, def: sp, x: sp.x, y: sp.y }); return g.pays.reduce((a, e) => a + e.points, 0); };
    g.hover();
    g.bus.emit('rollover', { id: lane.id, def: lane, x: lane.x, y: lane.y });
    g.tick(0.2);
    const lit = turn();
    g.game.restart();
    g.tick(0.5);
    g.hover();
    const next = turn();
    check('a spinner that was lit in the last game is not lit in the next', next > 0 && lit === 5 * next, `${lit}, then ${next} a turn`);
  }

  // ---- the story
  {
    const wrong = [];
    for (const id of STORIES) {
      const g = await table(id);
      g.hover();
      g.start();
      g.tick(2);
      const was = g.game.story?.name;
      g.plugins.disable('story', false);
      g.tick(0.5);
      g.plugins.enable('story', false);
      g.tick(0.5);
      g.start();
      g.tick(0.5);
      if (!was || !g.game.story) wrong.push(id);
    }
    check('a chapter that is cut short by switching the story off can be started again', !wrong.length, wrong.join(', '));
  }
  {
    const wrong = [];
    for (const id of STORIES) {
      const g = await table(id);
      g.hover();
      g.start();
      const c = g.rules.story.chapters.find((x) => x.name === g.game.story.name) || g.rules.story.chapters[0];
      const log = g.shown(6);
      for (const line of [c.name, ...(c.intro || [])]) if (read(log, line) < 1.2) wrong.push(`${id}: ${line} ${read(log, line).toFixed(1)} s`);
    }
    check('every line that a chapter begins with can be read', !wrong.length, wrong.join(', '));
  }
  {
    const g = await table('beacon-point', { change: (m) => { for (const c of m.rules.story.chapters) c.onStart = [...(c.onStart || []), { score: 20000 }, { bonus: 1000 }, { multiball: 2 }, { extraBall: true }]; } });
    const { game } = g;
    g.hover();
    g.start();
    g.tick(0.2);
    const [given, once] = [game.players[0].given, g.pays.filter((e) => e.points === 20000).length];
    game.feeds = [];
    g.next();
    g.tick(0.5);
    const twice = g.pays.filter((e) => e.points === 20000).length;
    check('a chapter that goes on with the next ball gives nothing a second time', once === 1 && twice === 1 && given === 1 && game.players[0].given === 1 && !game.feeds.length && !!game.story, `paid ${twice} times, ${game.players[0].given} extra balls, ${game.feeds.length} more balls`);
  }
  const finale = async (id) => {
    const g = await table(id);
    const st = g.game.players[0].own.story;
    for (const c of g.rules.story.chapters) st.played[c.id] = st.done[c.id] = true;
    st.lit = true;
    g.play();
    g.physics.spawnBall(26, 80);
    return g;
  };
  {
    const wrong = [];
    for (const id of STORIES) {
      const g = await finale(id);
      g.physics.spawnBall(20, 85); // one more than usual is still in play
      g.start();
      const want = g.rules.story.finale.multiball || 1;
      let most = 0;
      g.tick(14, () => { for (const b of g.physics.balls) if (b.y < 30 && b.x < 50) Object.assign(b, { x: 26, y: 95, vx: 0, vy: 0 }); most = Math.max(most, g.physics.inPlay); });
      if (most !== Math.max(2, want)) wrong.push(`${id}: ${most} of ${want}`);
    }
    check('a finale never has more balls than it says', !wrong.length, wrong.join(', '));
  }
  {
    const g = await finale('beacon-point');
    const phases = [];
    g.bus.on('chapter', (e) => phases.push(e.phase));
    g.start();
    g.tick(2);
    g.game.tilt();
    for (const b of g.physics.balls) Object.assign(b, { x: 26, y: 1.5, vx: 0, vy: -50, ride: null, held: null });
    const log = g.shown(9, () => g.game.state.mode === 'ready');
    check('a finale that ends with a tilt is not celebrated', phases.at(-1) === 'fail' && !read(log, 'COMPLETE'), `${phases.join()}, ${list(log)}`);
  }

  {
    const g = await table('beacon-point', { change: (m) => { for (const c of m.rules.story.chapters) { c.goals = [{ shot: ['ramp', 'orbit'], count: 2 }]; c.ordered = false; } } });
    g.hover();
    g.start();
    g.tick(0.5);
    const phases = [];
    g.bus.on('chapter', (e) => phases.push(e.phase));
    g.fire('ramp');
    g.fire('orbit');
    check('a goal can be reached with one shot or another', phases.join() === 'complete', phases.join());
  }

  // ---- while everything falls up
  {
    const g = await table();
    const starts = [];
    g.bus.on('ball:launch', (e) => starts.push(e.relaunch));
    g.physics.gravity({ pull: -1 }, 0.2);
    g.until(4, () => g.game.state.mode === 'play');
    g.tick(1);
    check('a ball that falls up out of the plunger lane has been launched', g.game.state.mode === 'play' && g.game.state.launched && starts.length === 1, `${g.game.state.mode}, launched ${starts.length} times`);
  }
  {
    const ends = [];
    for (const id of ['classic', 'beacon-point']) {
      const g = await table(id, { change: (m) => { for (const c of m.rules?.story?.chapters || []) c.every = { sec: 1, do: [{ gravity: { pull: -1 } }] }; } });
      g.play();
      g.physics.gravity({ pull: -1 }, 0.2);
      if (g.rules?.story) g.start();
      g.physics.spawnBall(26, 60);
      g.tick(3);
      const lost = g.until(1, () => !g.physics.inPlay) < 1;
      g.game.tilt();
      const t = g.until(25, () => g.game.state.mode === 'ready');
      ends.push(`${lost ? 'lost before' : 'in play'}, ${g.game.state.mode} after ${t.toFixed(0)} s, ${g.physics.bent ? 'bent' : 'right'}`);
    }
    check('after a tilt everything falls down again, and the game goes on', ends.every((e) => /^in play, ready.*right$/.test(e)), ends.join('; '));
  }

  // ---- what belongs to whom
  {
    const g = await table('hollow-manor', { players: 2 });
    const { r: big, path: [[x, y]] } = g.layout.movers.find((m) => m.id === 'ghost'); // at home, in its door
    const hit = () => { g.play(); g.physics.spawnBall(x, y - big - 4, 0, 200); g.tick(0.4); return g.pays.filter((e) => e.source === 'ghost').length; };
    let four = 0;
    for (let i = 0; i < 4; i++) four = hit();
    g.next();
    const theirs = hit() - four;
    const r = await table('rocket-diner', { players: 2 });
    const k = r.physics.kickers[0].def;
    const tip = () => { r.game.players[r.game.up].own.story.lit = false; r.play(); r.physics.spawnBall(k.x, k.y - 4, 0, 60); r.tick(0.6); return r.pays.filter((e) => e.source === 'jukebox').at(-1)?.points; };
    const mine = [tip(), tip(), tip()];
    r.next();
    const first = tip();
    check('the ghost and the jukebox count for every player by themselves', theirs === 0 && mine[2] > mine[0] && first === mine[0], `ghost pays the second player ${theirs} times; tips ${mine}, then ${first}`);
  }

  // ---- what the display says
  {
    const g = await table('beacon-point', { players: 2 });
    const { game } = g;
    g.hover();
    g.start();
    g.tick(5);
    g.lose();
    g.until(9, () => game.up === 1);
    const theirs = g.shown(4);
    g.lose();
    g.until(9, () => game.up === 0);
    const mine = g.shown(5);
    game.state.extraBalls = 1;
    g.lose();
    g.until(9, () => game.state.mode === 'bonus');
    game.flipper('left', true); game.flipper('right', true); // in a hurry
    const again = g.shown(5);
    check('it always says whose turn it is, then that the chapter goes on', read(theirs, 'PLAYER 2') > 1.2 && read(mine, 'PLAYER 1') > 1.2 && read(mine, 'GOES ON') > 1.2 && read(again, 'SHOOT AGAIN') > 1.2, `${list(theirs)} | ${list(mine)} | ${list(again)}`);
  }
  {
    const g = await table('beacon-point');
    g.game.plunger(true); g.tick(1); g.game.plunger(false); g.tick(1);
    const before = g.lamps.get('save').mode;
    g.game.tilt();
    g.tick(0.2);
    check('after a tilt the ball save is off, and its lamp too', before === 'blink' && g.lamps.get('save').mode === 'off', `${before}, then ${g.lamps.get('save').mode}`);
  }
  {
    const g = await table();
    g.hover();
    g.game.state.doubleUntil = g.game.t + 20;
    g.pays.length = 0;
    g.bus.emit('ramp', { id: 'ramp', phase: 'exit', def: g.physics.rides[0].def, x: 40, y: 80 });
    g.tick(0.5);
    g.bus.emit('ramp', { id: 'ramp', phase: 'exit', def: g.physics.rides[0].def, x: 40, y: 80 });
    const log = g.shown(2);
    const combo = g.pays.find((e) => e.source === 'combo')?.points;
    check('what it promises is what is paid, also while everything counts twice', combo === 3000 && read(log, combo.toLocaleString()) > 0.3, `paid ${combo}: ${list(log)}`);
  }
}
