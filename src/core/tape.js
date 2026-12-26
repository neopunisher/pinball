// A game written down, so that it can be played again: here, to watch it, or somewhere else, to see whether its score is true.
//
// Nothing of what happened is written down, only what came from outside: the dice (one seed), how long the table ran between
// one picture and the next, and what the player's hands did, each at the physics step on which it arrived. Played again
// from the same beginning that gives the same game, ball for ball (see Game.power for the beginning, and Playback here).
//
//   {
//     format: 'pinball-game', version: 1,
//     machine: 'classic',  table: '9f31c2…',  the machine, and a print of its layout, rules and plugins (machine/print.js)
//     math: '5e0b7a…',     a print of the arithmetic it was played with: where that differs, the same tape plays another game
//     seed: 2891336453,    the dice
//     origin: 51840,       physics steps the machine had run when the game began: its clocks start from there
//     players: 1, gift: false,                               gift: the match of the game before gave an extra ball
//     nth: 0,              games the machine had begun before this one: a rule may begin every game with another chapter
//     plugins: { 'ball-save': { on: true, settings: { seconds: 12 } }, … },
//     tape: [16667, 16666, [5210], [1284, 'flipper', 'left', 1], 11457, …],
//     marks: [[step, score], …],      the score after every ball: where a second playing first goes another way
//     end: 'over' | 'restart' | 'quit',
//     result: { score, scores: [one for each player], steps, secs }
//   }
//
// The tape is read from left to right:
//   16667                         the table runs for so long, and then a picture is made of it (the event `frame`)
//   [5210]                        it runs for so long, and no picture yet: something comes before the next one
//   [1284, 'flipper', 'left', 1]  that something: an input, and the physics step the game is on when it arrives
// Times are whole microseconds. A number with a fraction is seconds instead: for a table that is driven in other steps
// (the checks use 1/60 s), so that every time is on the tape exactly as it was given.
//
// The inputs:  flipper key 1|0    plunger 1|0    pull k (a hand holds the plunger so far back, 0 to 1)    ease (it is put back
// without a shot)    nudge dx dy    player (one more joins)    plugin id 1|0    setting id key value
import { sumsPrint } from './sums.js';

export const FORMAT = 'pinball-game';
export const VERSION = 1;

const code = (dt) => { const us = Math.round(dt * 1e6); return us / 1e6 === dt ? us : dt; };
const secs = (n) => (Number.isInteger(n) ? n / 1e6 : n);

/** A short print of a text: the same text, the same print (cyrb53). Not a lock: it tells two things apart, no more. */
export function print(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}

let math = null;
/**
 * A print of how the sums come out here (core/sums.js). With the sums of that file in Math's place it is the same word in
 * every browser and on every server, and then the same tape is the same game there. Where it differs, something else does
 * the sums, and one digit is enough to send a ball another way.
 */
export const mathPrint = () => (math ||= sumsPrint());

/** The tape of one game while it is being written. */
export class Tape {
  constructor(head) {
    this.game = { format: FORMAT, version: VERSION, ...head, tape: [], marks: [], end: null, result: null };
    this.open = null; // a time the table has run, of which it is not yet known what comes after it
  }
  /** The table ran for dt seconds. */
  ran(dt) {
    if (this.open != null) this.game.tape.push([this.open]);
    this.open = code(dt);
  }
  /** A picture was made. */
  frame() {
    this.game.tape.push(this.open ?? 0);
    this.open = null;
  }
  /** A hand did something, on this step. */
  input(step, op, args) {
    if (this.open != null) this.game.tape.push([this.open]);
    this.open = null;
    this.game.tape.push([step, op, ...args]);
  }
  mark(step, score) {
    this.game.marks.push([step, score]);
  }
  /** It is over: how, and with what. The table goes on running the time it was last given, and so does whoever plays the tape. */
  done(end, result) {
    if (this.open != null) this.game.tape.push([this.open]);
    this.open = null;
    Object.assign(this.game, { end, result });
    return this.game;
  }
}

// ---- reading one --------------------------------------------------------------
const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const bit = (v) => v === 0 || v === 1;
/** What each input must look like. Whatever a hand cannot do is not played. */
const INPUTS = {
  flipper: ([key, on]) => (key === 'left' || key === 'right') && bit(on),
  plunger: ([on]) => bit(on),
  pull: ([k]) => typeof k === 'number' && k >= 0 && k <= 1,
  ease: (a) => !a.length,
  nudge: ([dx, dy]) => [dx, dy].every((v) => v === -1 || v === 0 || v === 1) && (dx !== 0) !== (dy !== 0),
  player: (a) => !a.length,
  plugin: ([id, on]) => typeof id === 'string' && bit(on),
  setting: ([id, key]) => typeof id === 'string' && typeof key === 'string',
};
export const LIMITS = { items: 4e6, secs: 4 * 3600, origin: 6e8 }; // the longest game that is played again, and how long a machine may have stood before it

/**
 * What is wrong with a tape that came from somewhere else, before any of it is played: [] if nothing.
 * Only its shape is looked at here. Whether the game on it is the one it says, playing it tells (Playback).
 */
export function flaws(g, limits = LIMITS) {
  const bad = [];
  if (!g || typeof g !== 'object' || Array.isArray(g)) return ['it is not a game'];
  if (g.format !== FORMAT) bad.push(`"format" is not "${FORMAT}"`);
  if (g.version !== VERSION) bad.push(`"version" ${g.version} is not one this game reads (${VERSION})`);
  if (typeof g.machine !== 'string') bad.push('"machine" must name the machine');
  if (!whole(g.seed, 0, 0xffffffff)) bad.push('"seed" must be a whole number from 0 to 4294967295');
  if (!whole(g.origin, 0, limits.origin)) bad.push(`"origin" must be a whole number from 0 to ${limits.origin}`);
  if (!whole(g.players, 1, 4)) bad.push('"players" must be 1 to 4');
  if (g.nth !== undefined && !whole(g.nth, 0, 0xffffffff)) bad.push('"nth" must be a whole number: the games the machine had begun before this one');
  if (g.plugins != null && (typeof g.plugins !== 'object' || Array.isArray(g.plugins))) bad.push('"plugins" must be { id: { on, settings } }');
  if (!Array.isArray(g.tape)) return [...bad, '"tape" must be a list'];
  if (g.tape.length > limits.items) return [...bad, `the tape has ${g.tape.length} entries, more than the ${limits.items} that are played`];
  let total = 0;
  let last = g.origin || 0;
  for (let i = 0; i < g.tape.length && bad.length < 8; i++) {
    const it = g.tape[i];
    const time = typeof it === 'number' ? it : Array.isArray(it) && it.length === 1 ? it[0] : null;
    if (time != null) {
      if (!(typeof time === 'number' && time >= 0 && secs(time) <= 0.3)) bad.push(`tape[${i}]: a time must be from 0 to 0.3 s`);
      total += secs(time) || 0;
      continue;
    }
    if (!Array.isArray(it) || typeof it[1] !== 'string') { bad.push(`tape[${i}]: neither a time nor an input`); continue; }
    const [step, op, ...args] = it;
    if (!Object.hasOwn(INPUTS, op) || !INPUTS[op](args)) bad.push(`tape[${i}]: no input like ${JSON.stringify(it.slice(1))}`);
    if (!Number.isInteger(step) || step < last) bad.push(`tape[${i}]: its step ${step} is before the one before it`);
    else last = step;
  }
  if (total > limits.secs) bad.push(`the game on it is ${Math.round(total / 60)} minutes long, more than the ${limits.secs / 60} that are played`);
  return bad;
}

/**
 * Plays a tape on a machine: { game, physics, plugins }, built with `tape` (see Game), so that it begins as the first one did.
 *   const p = new Playback(sim, tape);  p.begin();  while (p.frame()) draw();  p.verdict()
 * Nothing but the tape moves the game meanwhile: the player's own hands are not heard (game.deaf).
 */
export class Playback {
  constructor(sim, tape) {
    this.sim = sim;
    this.tape = tape;
    this.at = 0;
    this.off = null; // where the game first left the tape: { at, why }
    this.mark = 0;
    this.result = null;
    this.un = [];
  }
  get done() { return this.at >= this.tape.tape.length; }
  miss(why) { this.off ||= { at: this.at, step: this.sim.physics.steps, why }; }

  begin() {
    const { game, physics, plugins } = this.sim;
    const { tape } = this;
    if (!game.asBuilt) throw new Error('this machine was not built to play tapes: new Game({ …, tape: { machine, table } })');
    if (game.entry || !/attract|over/.test(game.state.mode)) throw new Error('a game is being played on this machine');
    const { bus } = game;
    const hear = (name, fn) => this.un.push(bus.on(name, fn, 'playback', 1e9)); // after everybody else
    hear('power', (e) => {
      if (e.on && e.missing?.length) this.miss(`it was played with ${e.missing.map((id) => `"${id}"`).join(', ')}, which this machine does not have`);
      if (e.on && e.unfit?.length) this.miss(`it has a plugin set as nobody can set it: ${e.unfit.join(', ')}`);
    });
    hear('ball:end', () => {
      const m = tape.marks?.[this.mark++];
      if (m && (m[0] !== physics.steps || m[1] !== game.state.score)) this.miss(`ball ${this.mark} ended on step ${physics.steps} with ${game.state.score}, on the tape it is step ${m[0]} with ${m[1]}`);
    });
    hear('game:over', (e) => { this.result = { score: e.score, scores: e.scores, steps: physics.steps }; });
    game.deaf = true;
    game.start(tape.players, tape);
    if (!game.tape) this.miss('the game did not begin');
    this.plugins = plugins;
    return this;
  }

  /** One input from the tape. */
  input([step, op, ...a]) {
    const { game, physics } = this.sim;
    if (step !== physics.steps) this.miss(`"${op}" was at step ${step}, and the game is at ${physics.steps}`);
    game.deaf = false;
    try {
      if (op === 'flipper') game.flipper(a[0], !!a[1]);
      else if (op === 'plunger') game.plunger(!!a[0]);
      else if (op === 'pull') game.pull(a[0]);
      else if (op === 'ease') game.ease();
      else if (op === 'nudge') game.nudge(a[0], a[1]);
      else if (op === 'player') game.addPlayer();
      else if (op === 'plugin') { if (!this.plugins?.defs.has(a[0])) this.miss(`this machine has no plugin "${a[0]}"`); else if (a[1]) this.plugins.enable(a[0], false); else this.plugins.disable(a[0], false); }
      else if (op === 'setting') { if (!this.plugins?.fits(a[0], a[1], a[2])) this.miss(`"${a[0]}" cannot be set to ${a[1]}: ${JSON.stringify(a[2])}`); else this.plugins.setSetting(a[0], a[1], a[2]); }
      else this.miss(`no input like "${op}"`);
    } finally { game.deaf = true; }
  }

  /** Play on until the next picture is made. → how long the table ran for it in seconds, or null: the tape is at its end. */
  frame() {
    const { game } = this.sim;
    const { tape } = this.tape;
    let ran = 0;
    while (this.at < tape.length) {
      const it = tape[this.at++];
      if (typeof it !== 'number' && it.length > 1) { this.input(it); continue; }
      const dt = secs(typeof it === 'number' ? it : it[0]);
      game.step(dt);
      ran += dt;
      if (typeof it === 'number') { game.frame(); return ran; }
    }
    this.end();
    return null;
  }

  /** The tape is at its end, or nobody wants to see the rest: the player has the machine again. */
  end() {
    if (!this.un.length) return;
    for (const un of this.un.splice(0)) un();
    this.sim.game.deaf = false;
    this.at = this.tape.tape.length;
  }

  /** The whole tape at once. */
  run() {
    this.begin();
    while (this.frame() != null);
    return this.verdict();
  }

  /**
   * How the game on the tape came out here, and whether that is what the tape says: { ok, why, score, scores, steps, end }.
   * ok: it was played to its end, input for input on the step where the tape has it, and ended with the score the tape claims.
   */
  verdict() {
    const { game, physics } = this.sim;
    const { tape } = this;
    const over = this.result;
    const now = { score: game.players.length > 1 && over ? Math.max(...over.scores) : over ? over.score : game.state.score, scores: over ? over.scores : null, steps: over ? over.steps : physics.steps };
    let why = this.off?.why || null;
    const said = tape.result;
    if (!why && !this.done) why = 'the tape was not played to its end';
    if (!why && tape.end === 'over' && !over) why = `the tape says the game was over, and here it is still "${game.state.mode}"`;
    if (!why && tape.end !== 'over' && over) why = 'the game was over before the tape was';
    if (!why && said && over && (said.steps !== over.steps || JSON.stringify(said.scores) !== JSON.stringify(over.scores))) why = `it ended with ${over.scores.join(', ')} on step ${over.steps}, and the tape says ${said.scores?.join(', ')} on step ${said.steps}`;
    if (!why && said && !over && said.score !== game.state.score) why = `it stands at ${game.state.score}, and the tape says ${said.score}`;
    return { ok: !why, why, end: over ? 'over' : tape.end === 'over' ? null : tape.end, ...now, played: this.at, off: this.off };
  }
}
