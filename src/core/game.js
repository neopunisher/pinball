// Core rules: players and their turns, score, serving, drains, the end-of-ball bonus, extra balls, tilt, high scores
// and the match. Everything "special" (multiball, ball save, mystery awards...) lives in plugins that listen to the
// events emitted here.
//
// Events emitted on the bus (besides the physics ones: impact, bumper, sling, standup, drop, rollover, spinner, kicker,
// eject, ramp, drain, flipper, plunger, nudge, and those of src/core/elements):
//   game:start   game:over {score, scores}   player {player, players}: the next one's turn   player:joined {players}
//   ball:ready {ball, relaunch, others}      ball:launch {power, relaunch}
//   before:drain {ball, saved, remaining}    ball:saved   ball:lost {remaining}   ball:end {bonus, mult}   bonus {left}
//      relaunch: a ball given back or added, not the player's next one.  others, remaining: balls still in play
//   score:before {points, source}   score {points, source, pos}   extra   replay {score}   match {n, won}
//   bank:complete {bank}   lanes:complete   tilt:warning   tilt   search {tries, x, y}   frame {dt, t}
//   power {on}: a machine that writes its games down is switched off and on before each one   taped {game}: one is written
//
// Whoever runs the game moves it with step(dt) and frame(), and the player's hands reach it through flipper(), plunger(),
// pull(), ease(), nudge() and addPlayer(). Those are all there is from outside, and so all that a tape holds (tape.js).

import './sums.js'; // sums that come out the same everywhere: before anything here is worked out
import { ELEMENTS } from './elements/index.js';
import { keep } from './keep.js';
import { seeded } from './physics.js';
import { Tape, mathPrint } from './tape.js';

export class Display {
  constructor() {
    this.queue = [];
    this.t = 0;
  }
  /** Show a message on the backbox. Higher `pri` interrupts lower. */
  show(text, ms = 2000, pri = 1) {
    this.queue = this.queue.filter((m) => m.pri >= pri || m.until < this.t);
    this.queue.push({ text, until: this.t + ms / 1000, pri });
  }
  current(t) {
    this.t = t;
    this.queue = this.queue.filter((m) => m.until > t);
    let best = null;
    for (const m of this.queue) if (!best || m.pri >= best.pri) best = m;
    return best ? best.text : null;
  }
  clear() {
    this.queue = [];
  }
}

const MAX_PLAYERS = 4;
/** What each player has to themselves. `lanes`: the top lanes they have made. `own`: what plugins keep with api.own(). */
const seat = () => ({ score: 0, extraBalls: 0, given: 0, replayed: false, lanes: new Set(), lamps: null, parts: null, own: {} });
const initials = (letters) => letters.map((n) => (n === 26 ? ' ' : String.fromCharCode(65 + n))).join('');

export class Game {
  /** tape: { machine, table }, for a machine that writes its games down. It is asked for here because the physics must still be as it was built. */
  constructor({ bus, physics, lamps, layout, storage = null, tape = null }) {
    this.bus = bus;
    this.physics = physics;
    this.lamps = lamps;
    this.layout = layout;
    this.storage = storage;
    this.taped = tape;
    this.asBuilt = tape ? keep(physics, { leave: [layout], skip: ['layout', 'emit', 'beat', 'rand'] }) : null;
    this.tape = null; // the game that is being written down
    this.last = null; // the last one that was, see tape.js
    this.busy = 0; // the game is at work: what is done to it meanwhile, it does to itself
    // How many games this machine had begun before the one it plays now. It is all that a game knows of the games before it
    // (with `gift`), so a rule that begins every game with another chapter counts from it, and it stands on the tape.
    this.nth = 0;
    this.begun = 0; // and how many it has begun for players: a game from a tape is not one of them
    this.deaf = false; // a tape is being played: the player's hands are not heard
    this.ran = 0; // seconds the table has run since the last picture
    this.display = new Display();
    this.t = 0;
    // extraBalls: how many one player can win in a game.  replay: the score that wins one, if any
    this.config = { balls: 3, extraBalls: 3, replay: 0, laneChange: true, ...(layout.game || {}) };
    this.key = layout.storageKey || 'pinball'; // per-machine prefix for saved scores
    this.story = null; // { name, goal, progress, timeLeft, timeTotal, image } set by the story engine, drawn on the backbox
    this.players = [seat()];
    this.up = 0; // whose turn it is
    this.state = this.freshState(); // score and extraBalls in it belong to the player whose turn it is
    this.scores = this.loadScores();
    this.state.high = this.scores[0]?.score || 0;
    this.timers = [];
    this.feeds = []; // when the balls on their way to the plunger get there
    this.idle = 0; // how long a ball has lain on the plunger that the machine is to shoot out
    this.gone = 0; // how long there has been no ball at all
    this.count = null; // the bonus while it is being counted
    this.topLanes = layout.rollovers.filter((r) => r.kind === 'toplane').sort((a, b) => a.x - b.x);
    this.wire();
    physics.beat = () => this.tick(1 / 60);
  }

  freshState() {
    return {
      mode: 'attract', // attract | ready | play | bonus | over
      score: 0,
      ball: 0,
      balls: this.config.balls,
      bonus: 0,
      bonusMult: 1,
      extraBalls: 0,
      saveUntil: 0, // a ball that drains before this is given back (src/plugins/ball-save.js)
      warnings: 0,
      tilted: false,
      launched: false,
      relaunch: false,
      high: this.state?.high || 0,
    };
  }

  /** High-score table: [{ name, score }] best first, five rows, saved per machine. */
  loadScores() {
    let list = null;
    try { list = JSON.parse(this.storage?.getItem?.(this.key + '.scores') || 'null'); } catch { /* ignore */ }
    if (!Array.isArray(list)) {
      const old = Number(this.storage?.getItem?.(this.key + '.high') || 0);
      list = old ? [{ name: 'YOU', score: old }] : [];
    }
    return list.filter((e) => e && Number.isFinite(e.score)).slice(0, 5);
  }
  qualifies(score) {
    return !this.deaf && score > 0 && (this.scores.length < 5 || score > this.scores[this.scores.length - 1].score);
  }
  addScore(name, score) {
    this.scores.push({ name: String(name || 'AAA').toUpperCase().slice(0, 3), score });
    this.scores.sort((a, b) => b.score - a.score);
    this.scores = this.scores.slice(0, 5);
    this.storage?.setItem?.(this.key + '.scores', JSON.stringify(this.scores));
    this.state.high = this.scores[0].score;
    this.bus.emit('scores', { scores: this.scores });
  }

  after(sec, fn) {
    this.timers.push({ at: this.t + sec, fn });
  }

  tick(dt) {
    this.t += dt;
    if (this.timers.some((x) => x.at <= this.t)) {
      const due = this.timers.filter((x) => x.at <= this.t).sort((a, b) => a.at - b.at);
      this.timers = this.timers.filter((x) => x.at > this.t);
      for (const x of due) x.fn();
    }
    const { mode } = this.state;
    if (mode === 'play' || mode === 'ready') this.watch(dt);
    else if (mode === 'bonus') this.countBonus();
  }

  // ---- the balls ----------------------------------------------------------
  /** Balls the player still has: on the table, or on their way to the plunger. Not those in a lock. */
  get left() {
    return this.physics.inPlay + this.feeds.length;
  }

  /** Put a ball on the plunger (does not consume one). `relaunch`: it is given back or added, not the player's next ball. */
  serve(relaunch = false) {
    const s = this.state;
    const others = this.physics.inPlay;
    if (!others || s.mode !== 'play') s.mode = 'ready'; // with other balls still in play, the game goes on around it
    s.launched = false;
    s.relaunch = relaunch;
    if (!relaunch) this.physics.fresh();
    this.physics.serve();
    this.bus.emit('ball:ready', { ball: s.ball, relaunch, others });
  }
  /** The ball is on its way up the lane, or out of it. */
  away(power) {
    const s = this.state;
    if (s.launched || (s.mode !== 'ready' && s.mode !== 'play')) return;
    s.mode = 'play';
    s.launched = true;
    this.bus.emit('ball:launch', { power, relaunch: s.relaunch });
  }
  /** Another ball, or n, for the player at the table: one by one they roll to the plunger and the machine shoots them out. */
  feed(n = 1, sec = 0.8) {
    for (let i = 0; i < n; i++) this.feeds.push(this.t + sec + i * 0.8);
  }

  /** Look after the balls: shoot out those that wait, bring back those that are stuck or lost. */
  watch(dt) {
    const s = this.state;
    const ph = this.physics;
    const p = ph.plunger;
    const ball = ph.waiting;
    const still = !p.pulling && !p.vy;
    if (this.feeds.length && this.t >= this.feeds[0] && !ball && still) {
      this.feeds.shift();
      this.serve(true);
      return;
    }
    if (ball && still && s.launched && s.mode === 'play' && ph.inPlay === 1 && !s.tilted) {
      // the plunge was too soft and the ball has rolled back: it has not been launched yet
      s.mode = 'ready';
      s.launched = false;
      if (!s.relaunch) s.saveUntil = 0;
    }
    if (!s.launched && ph.inPlay && !ph.balls.some((b) => b.x > p.x0)) this.away(0); // it left by itself: everything falls up just now
    this.idle = ball && still && (s.relaunch || s.tilted || ph.inPlay > 1) ? this.idle + dt : 0;
    if (this.idle > 0.5) {
      this.idle = 0;
      ph.plungerPull(true);
      this.after(0.75, () => ph.plungerPull(false));
    }
    if (s.mode !== 'play') return;
    this.gone = this.left ? 0 : this.gone + dt;
    if (this.gone > 3) { // a plugin took the ball and never gave it back
      this.gone = 0;
      if (s.tilted) this.endBall(); else this.serve(true);
      return;
    }
    const up = ph.flippers.some((f) => f.pressed);
    for (const b of [...ph.balls]) {
      if (b.bat?.pressed && ph.time - b.batT < 0.1) b.at = null; // the player holds it there
      else if (!up && b !== ball) this.search(b);
    }
  }
  /** A ball that lies where nothing can reach it is kicked loose, harder each time. If that fails, a new one comes. */
  search(b) {
    const at = (b.at ||= { x: b.x, y: b.y, t: this.t, tries: 0 });
    if (b.held || Math.hypot(b.x - at.x, b.y - at.y) > 2) {
      Object.assign(at, { x: b.x, y: b.y, t: this.t, tries: 0 });
    } else if (this.t - at.t > (at.tries ? 1.5 : 6)) {
      at.t = this.t;
      if (++at.tries > 4) { this.physics.removeBall(b, 'lost'); this.feed(); return; }
      const a = Math.PI * (0.2 + 0.6 * this.physics.rand());
      b.vx += Math.cos(a) * 40 * at.tries;
      b.vy += Math.sin(a) * 40 * at.tries;
      this.display.show('BALL SEARCH', 1200, 2);
      this.bus.emit('search', { tries: at.tries, x: b.x, y: b.y });
    }
  }

  // ---- flow ---------------------------------------------------------------
  /** from: the head of a tape that is played again, or { seed } to give the game its dice. */
  start(players = 1, from = null) {
    if (this.state.mode !== 'attract' && this.state.mode !== 'over') return;
    if (this.entry) return;
    for (const b of [...this.physics.balls]) this.physics.removeBall(b);
    if (this.asBuilt) this.power(Math.max(1, Math.min(players, MAX_PLAYERS)), from);
    else this.nth = this.begun++;
    const p = this.physics.plunger;
    Object.assign(p, { y: p.rest, vy: 0, pulling: false, pull: 0 }); // the machine may have been drawing it
    this.idle = 0;
    this.timers = [];
    this.feeds = [];
    this.count = null;
    this.gone = 0;
    this.players = Array.from({ length: Math.min(players, MAX_PLAYERS) }, seat);
    this.up = 0;
    this.state = this.freshState();
    this.state.mode = 'ready';
    this.state.ball = 1;
    this.lamps.allOff();
    this.physics.resetDrops();
    this.physics.loadParts();
    this.physics.flippersEnabled = true;
    this.display.clear();
    this.story = null;
    this.bus.emit('game:start', {});
    this.announce();
    this.serve();
    if (this.gift) this.after(1.6, () => this.extraBall('THE MATCH  EXTRA BALL'));
    this.gift = false;
  }

  /**
   * The machine is switched off and on again, and a new tape is put in. Every part is as it was built, every plugin is set up
   * anew and the dice are known, so the game that begins now is the same one wherever the tape is played from here.
   * Only the clocks go on from where they are (origin), because the picture and the sound keep time by them.
   */
  power(players, from) {
    const ph = this.physics;
    const head = {
      ...this.taped,
      math: mathPrint(),
      seed: from?.seed ?? Math.floor(ph.rand() * 4294967296),
      origin: from?.origin ?? ph.steps,
      players,
      gift: !!(from?.gift ?? this.gift),
      nth: from?.tape ? from.nth ?? 0 : this.begun++, // a tape made before games were counted is of a first game
    };
    this.cut('restart');
    this.busy++;
    this.bus.emit('power', { on: false });
    this.asBuilt();
    Object.assign(ph, { steps: head.origin, time: head.origin * ph.h, rand: seeded(head.seed) });
    this.lamps.reset();
    this.t = Math.floor(head.origin / ph.perBeat) / 60;
    this.config = { balls: 3, extraBalls: 3, replay: 0, laneChange: true, ...(this.layout.game || {}) };
    // and the game itself is as it is when the page opens: a plugin that looks around while it is set up sees nobody at
    // the table and nothing of the game before, here as on a server that has never played
    Object.assign(this, { players: [seat()], up: 0, timers: [], feeds: [], count: null, gone: 0, idle: 0, story: null });
    this.state = this.freshState();
    this.display.clear();
    this.gift = head.gift;
    this.nth = head.nth;
    this.ran = 0;
    head.plugins = this.bus.emit('power', { on: true, plugins: from?.plugins ?? null }).plugins;
    this.busy--;
    this.tape = new Tape(head);
  }
  /** The tape ends here: 'over', 'restart' (a new game was asked for) or 'quit'. → the game on it, which is also `last`. */
  cut(end) {
    if (!this.tape) return null;
    const s = this.state;
    this.keep();
    this.last = this.tape.done(end, { score: s.score, scores: this.players.map((p) => p.score), steps: this.physics.steps, secs: Math.round((this.physics.steps - this.tape.game.origin) * this.physics.h) });
    this.tape = null;
    this.bus.emit('taped', { game: this.last });
    return this.last;
  }

  // ---- what moves the game ------------------------------------------------
  /** The table runs for dt seconds. */
  step(dt) {
    this.tape?.ran(dt);
    this.ran += dt;
    this.busy++;
    try { this.physics.step(dt); } finally { this.busy--; }
  }
  /** A picture is about to be made: whatever moves by itself from one to the next, does. */
  frame() {
    const dt = this.ran;
    this.ran = 0;
    this.tape?.frame();
    this.busy++;
    try {
      this.lamps.update(this.t);
      this.bus.emit('frame', { dt, t: this.t });
    } finally { this.busy--; }
  }
  /** Something a hand does. It goes on the tape, unless the game does it to itself; and while a tape is played, hands are not heard. */
  hand(op, args, act) {
    if (this.busy) return act();
    if (this.deaf) return undefined;
    this.tape?.input(this.physics.steps, op, args);
    this.busy++;
    try { return act(); } finally { this.busy--; }
  }

  /** "New game" from the menu, whatever is going on. Initials that were being entered are kept as they stand. */
  restart(players = 1) {
    this.endEntry();
    this.state.mode = 'attract';
    this.start(players);
  }
  /** Nobody enters initials any more: what stands there is taken. */
  endEntry() {
    if (!this.entry) return;
    const { letters, score } = this.entry;
    this.entry = null;
    this.addScore(initials(letters), score);
    for (const e of this.toEnter.splice(0)) if (this.qualifies(e.score)) this.addScore('AAA', e.score); // of the players still to come
    this.bus.emit('entry:done', {});
  }

  /** The start button during a game: one more player joins, as long as everyone is on their first ball. */
  addPlayer() {
    if (this.players.length >= MAX_PLAYERS || this.state.ball !== 1 || !/ready|play|bonus/.test(this.state.mode)) return false;
    return this.hand('player', [], () => {
      this.players.push(seat());
      this.display.show(this.players.length + ' PLAYERS', 1500, 4);
      this.bus.emit('player:joined', { players: this.players.length });
      return true;
    }) || false;
  }
  announce() {
    this.display.show((this.players.length > 1 ? `PLAYER ${this.up + 1}  ` : '') + 'BALL ' + this.state.ball, 1600, 4); // over what is left of the bonus
  }

  /** Write down what the player at the table has. */
  keep() {
    Object.assign(this.players[this.up], { score: this.state.score, extraBalls: this.state.extraBalls, lamps: this.lamps.save(), parts: this.physics.saveParts() });
  }
  /** The next player's turn. They find the table as they left it, with all targets standing. */
  handTo(i) {
    if (i === this.up) return;
    this.keep();
    this.up = i;
    const p = this.players[i];
    this.state.score = p.score;
    this.state.extraBalls = p.extraBalls;
    this.lamps.load(p.lamps);
    this.physics.loadParts(p.parts);
    this.physics.resetDrops();
    for (const d of this.physics.drops) this.lamps.set(this.dropLamp(d), false);
    this.bus.emit('player', { player: i, players: this.players.length });
  }

  endBall() {
    const s = this.state;
    s.mode = 'bonus';
    this.physics.flippersEnabled = true;
    const bonus = s.tilted ? 0 : s.bonus * s.bonusMult;
    this.bus.emit('ball:end', { bonus, mult: s.bonusMult });
    this.tape?.mark(this.physics.steps, s.score);
    if (bonus) this.display.show('BONUS ' + bonus.toLocaleString() + (s.bonusMult > 1 ? ' (x' + s.bonusMult + ')' : ''), 3000, 3);
    this.count = { left: bonus, step: Math.ceil(bonus / 160) * 10, at: this.t + (bonus ? 0.6 : 1.2) };
  }
  /** The bonus is counted onto the score step by step, or at once for a player who holds both flippers. */
  countBonus() {
    const c = this.count;
    if (!c || this.t < c.at) return;
    if (!c.left) { this.count = null; this.nextBall(); return; }
    const hurry = ['left', 'right'].every((key) => this.physics.flippers.some((f) => f.def.key === key && f.pressed));
    const n = hurry ? c.left : Math.min(c.left, c.step);
    c.left -= n;
    this.award(n, 'bonus', null, true);
    this.bus.emit('bonus', { left: c.left });
    c.at = this.t + (c.left ? 0.08 : hurry ? 0.2 : 0.7);
  }
  nextBall() {
    const s = this.state;
    s.bonus = 0;
    s.bonusMult = 1;
    s.tilted = false;
    s.warnings = 0;
    if (s.extraBalls > 0) {
      s.extraBalls--;
      this.lamps.set('extra', s.extraBalls > 0);
      this.display.show('SHOOT AGAIN', 1600, 4);
    } else {
      const next = (this.up + 1) % this.players.length;
      if (next === 0 && s.ball >= s.balls) { this.gameOver(); return; }
      if (next === 0) s.ball++;
      this.handTo(next);
      this.announce();
    }
    this.serve();
  }

  gameOver() {
    this.state.mode = 'over';
    this.story = null;
    this.keep();
    this.bus.emit('game:over', { score: this.state.score, scores: this.players.map((p) => p.score) });
    this.cut('over');
    this.toEnter = this.players.map((p, i) => ({ player: i, score: p.score }));
    this.nextEntry();
  }
  /** Initials, arcade style: flippers change the letter, launch locks it in. One good score after the other. */
  nextEntry() {
    const e = this.toEnter.shift();
    if (!e) { this.match(); return; }
    if (!this.qualifies(e.score)) { this.nextEntry(); return; }
    this.entry = { letters: [0, 0, 0], pos: 0, ...e, top: e.score > this.state.high };
    this.display.show((this.players.length > 1 ? `PLAYER ${e.player + 1}  ` : '') + (this.entry.top ? 'NEW HIGH SCORE' : 'GREAT SCORE'), 2500, 4);
    this.bus.emit('entry:start', {});
  }
  /** Initials entry input: dir -1/+1 changes the letter, 0 confirms it. typed: confirms this one instead. */
  entryInput(dir, typed) {
    const e = this.entry;
    if (!e) return false;
    if (typed) e.letters[e.pos] = typed.toUpperCase().charCodeAt(0) - 65;
    if (dir) e.letters[e.pos] = (e.letters[e.pos] + dir + 27) % 27;
    else if (++e.pos >= 3) {
      const name = initials(e.letters);
      this.entry = null;
      this.addScore(name, e.score);
      this.bus.emit('entry:done', { name });
      this.nextEntry();
    }
    this.bus.emit('entry', { dir });
    return true;
  }
  /** The last thing a machine does: it draws two digits, and if a score ends in them the next game has an extra ball. */
  match() {
    const n = Math.floor(this.physics.rand() * 10) * 10;
    const won = this.players.flatMap((p, i) => (p.score > 0 && p.score % 100 === n ? [i] : []));
    this.gift = won.length > 0;
    this.display.show('MATCH  ' + (n || '00'), 2600, 3);
    this.bus.emit('match', { n, won });
    this.after(2.6, () => this.display.show(won.length ? 'EXTRA BALL NEXT GAME' : 'GAME OVER', 3400, 3));
    this.after(6, () => { if (this.state.mode === 'over') this.state.mode = 'attract'; });
  }

  // ---- score --------------------------------------------------------------
  award(points, source = 'misc', pos = null, silent = false) {
    const s = this.state;
    if (s.mode === 'attract' || s.tilted) return 0;
    const ev = { points, source, pos, silent };
    this.bus.emit('score:before', ev);
    s.score += ev.points;
    this.bus.emit('score', ev);
    const me = this.players[this.up];
    if (this.config.replay && !me.replayed && s.score >= this.config.replay) {
      me.replayed = true;
      this.bus.emit('replay', { score: this.config.replay });
      this.extraBall('REPLAY  EXTRA BALL');
    }
    return ev.points;
  }
  addBonus(n) {
    if (!this.state.tilted) this.state.bonus += n;
  }
  /** Give the player another ball. After a few it is points instead, so that every game ends some day. */
  extraBall(say = 'EXTRA BALL') {
    if (this.state.tilted) return;
    const me = this.players[this.up];
    if (me.given >= this.config.extraBalls) {
      this.display.show('EXTRA BALL  50,000', 2500, 5);
      this.award(50000, 'extra');
      return;
    }
    me.given++;
    this.state.extraBalls++;
    this.lamps.set('extra', true);
    this.display.show(say, 2500, 5);
    this.bus.emit('extra', {});
  }

  // ---- input --------------------------------------------------------------
  flipper(key, pressed) {
    this.hand('flipper', [key, pressed ? 1 : 0], () => {
      if (!pressed) { this.physics.setFlipper(key, false); return; } // always let go, whatever is going on
      if (this.entry) { this.entryInput(key === 'left' ? -1 : 1); return; }
      if (this.state.tilted) return;
      this.physics.setFlipper(key, true);
      if (this.state.mode === 'play' && this.config.laneChange) this.laneChange(key === 'left' ? -1 : 1);
    });
  }
  plunger(on) {
    this.hand('plunger', [on ? 1 : 0], () => {
      if (this.entry) {
        if (on) this.entryInput(0); else this.physics.plungerPull(false);
        return;
      }
      this.physics.plungerPull(on);
      if (this.state.mode === 'play' && !this.state.tilted) this.physics.action(on); // no ball to launch: it is the action button
    });
  }
  /** A hand has the pulled plunger: it is k of the way back, 0 to 1, and stays there. */
  pull(k) {
    this.hand('pull', [k], () => this.physics.plungerHold(k));
  }
  /** The plunger is put back without a shot: it was let go while the table stood still. */
  ease() {
    this.hand('ease', [], () => { const p = this.physics.plunger; Object.assign(p, { pulling: false, held: null, y: p.rest, pull: 0 }); });
  }
  nudge(dx, dy = 0) {
    this.hand('nudge', [dx, dy], () => {
      if (this.state.mode === 'play' || this.state.mode === 'ready') this.physics.nudge(dx, dy);
    });
  }
  tilt() {
    if (this.state.tilted) return;
    this.state.tilted = true;
    this.physics.flippersEnabled = false;
    for (const f of this.physics.flippers) f.pressed = false;
    this.display.show('TILT', 4000, 5);
    this.bus.emit('tilt', {});
    this.feeds = []; // no more balls come
    if (this.physics.bent) this.physics.gravity({}, 0.6); // or those that are left would never fall out
    if (!this.left) this.endBall();
  }

  // ---- top lanes and drop targets -----------------------------------------
  /** Every flipper button moves the lit lanes along by one, so a good player steers the dark one under the ball. */
  laneChange(dir) {
    const all = this.topLanes;
    const me = this.players[this.up];
    if (!me.lanes.size) return;
    me.lanes = new Set([...me.lanes].map((id) => all[(all.findIndex((r) => r.id === id) + dir + all.length) % all.length].id));
    this.paintLanes();
  }
  /** Show which lanes are made. One that blinks belongs to the skill shot for now. */
  paintLanes() {
    const { lanes } = this.players[this.up];
    for (const r of this.topLanes) if (this.lamps.get(r.lamp)?.mode !== 'blink') this.lamps.set(r.lamp, lanes.has(r.id));
  }
  dropLamp(d) {
    return 'drop' + d.def.bank + (this.physics.drops.filter((x) => x.def.bank === d.def.bank).indexOf(d) + 1);
  }

  // ---- event wiring -------------------------------------------------------
  wire() {
    const on = (n, f) => this.bus.on(n, f, 'core');
    const where = (ev) => ({ x: ev.x, y: ev.y });
    on('bumper', (e) => {
      this.award(e.def.points ?? 100, 'bumper', where(e));
      this.addBonus(20);
    });
    on('sling', (e) => this.award(e.def.points ?? 10, 'sling', where(e)));
    on('standup', (e) => {
      this.award(e.def.points ?? 500, 'standup', where(e));
      this.addBonus(100);
    });
    on('drop', (e) => {
      this.award(e.def.points ?? 250, 'drop', where(e));
      this.addBonus(100);
      const bank = this.physics.drops.filter((d) => d.def.bank === e.bank);
      for (const d of bank) this.lamps.set(this.dropLamp(d), d.down);
      if (bank.every((d) => d.down)) {
        if (!this.state.tilted) this.bus.emit('bank:complete', { bank: e.bank });
        this.award(2500, 'bank', where(e));
        this.addBonus(500);
        this.display.show('BANK COMPLETE', 1600, 2);
        this.after(1.4, () => {
          this.physics.resetDrops(e.bank);
          for (const d of bank) this.lamps.set(this.dropLamp(d), false);
        });
      }
    });
    on('rollover', (e) => {
      const k = e.def.kind;
      if (k === 'toplane' && !this.state.tilted) {
        const { lanes } = this.players[this.up];
        this.award(lanes.has(e.def.id) ? 100 : 500, 'lane', where(e));
        this.addBonus(50);
        lanes.add(e.def.id);
        const all = this.topLanes.every((r) => lanes.has(r.id));
        if (all) lanes.clear();
        this.paintLanes();
        if (all) {
          for (const r of this.topLanes) this.lamps.flash(r.lamp, 0.9, 8);
          this.bus.emit('lanes:complete', {});
          this.award(5000, 'lanes', where(e));
          this.display.show('LANES COMPLETE', 1600, 2);
        }
      } else if (k === 'inlane') this.award(100, 'inlane', where(e));
      else if (k === 'outlane') this.award(1000, 'outlane', where(e));
    });
    on('spinner', (e) => {
      if (this.state.mode === 'play') this.award(e.def.points ?? 20, 'spinner'); // it turns twenty times and more
    });
    on('kicker', (e) => this.award(e.def.points ?? 1000, 'saucer', where(e)));
    on('hole', (e) => {
      this.award(e.def.points ?? 1000, 'hole', where(e));
      this.addBonus(100);
    });
    on('bash', (e) => {
      this.award(e.def.points ?? 750, 'bash', where(e));
      this.addBonus(50);
    });
    on('ramp', (e) => {
      if (e.phase === 'exit') {
        const pts = e.def.points ?? 5000; // 0 for a piece of track that only leads to another one
        if (!pts) return;
        this.award(pts, 'ramp', where(e));
        this.addBonus(250);
        this.display.show('RAMP ' + pts.toLocaleString(), 1200, 1);
      }
    });
    for (const el of ELEMENTS) {
      for (const [name, worth] of Object.entries(el.score || {})) {
        on(name, (e) => {
          const w = worth(e, this);
          const { points = 0, bonus = 0, say = null, source = name } = typeof w === 'number' ? { points: w } : w || {};
          if (points) this.award(points, source, e.x != null ? where(e) : null);
          if (bonus) this.addBonus(bonus);
          if (say) this.display.show(say, 1400, 1);
        });
      }
    }
    on('plunger', (e) => { if (e.phase === 'fire') this.away(e.power); });
    on('lock', (e) => {
      if (e.phase !== 'keep' || this.left) return;
      if (this.state.tilted) this.endBall();
      else this.after(0, () => { if (!this.left) this.feed(); }); // unless the rules, who hear this next, let the balls go
    });
    // the tilt bob has swung against its ring
    on('bob', () => {
      const s = this.state;
      if (s.mode !== 'play' || s.tilted) return;
      if (++s.warnings > this.physics.cfg.nudge.warnings) { this.tilt(); return; }
      this.display.show('DANGER', 1200, 4);
      this.bus.emit('tilt:warning', {});
    });
    on('drain', (ball) => {
      const s = this.state;
      if (s.mode !== 'play' && s.mode !== 'ready') return;
      const ev = { ball: ball.ball, saved: false, remaining: this.left };
      this.bus.emit('before:drain', ev);
      if (ev.saved) {
        this.feed(1, 0.5);
        this.bus.emit('ball:saved', ev);
        return;
      }
      this.bus.emit('ball:lost', ev);
      if (!this.left) this.endBall();
    });
  }
}
