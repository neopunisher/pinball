// Core rules: score, balls, plunger serve, drain handling, end-of-ball bonus,
// tilt. Everything "special" (multiball, ball save, mystery awards...) lives in
// plugins that listen to the events emitted here.
//
// Events emitted on the bus (besides the physics ones: impact, bumper, sling,
// standup, drop, rollover, spinner, kicker, eject, ramp, drain, flipper, plunger, nudge):
//   game:start  game:over  ball:ready  ball:launch  ball:end  ball:lost
//   before:drain {ball, saved}   score:before {points, source}   score {points, source}
//   ball:launch {power, relaunch}   (relaunch: a saved ball going back out, not a fresh one)
//   bank:complete {bank}   lanes:complete   tilt   frame {dt, t}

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

export class Game {
  constructor({ bus, physics, lamps, layout, storage = null }) {
    this.bus = bus;
    this.physics = physics;
    this.lamps = lamps;
    this.layout = layout;
    this.storage = storage;
    this.display = new Display();
    this.t = 0;
    this.config = { balls: 3, ...(layout.game || {}) };
    this.key = layout.storageKey || 'pinball'; // per-machine prefix for saved scores
    this.story = null; // { name, goal, progress, timeLeft, timeTotal, image } set by the story engine, drawn on the backbox
    this.state = this.freshState();
    this.scores = this.loadScores();
    this.state.high = this.scores[0]?.score || 0;
    this.nudges = [];
    this.timers = [];
    this.wire();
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
      tilted: false,
      launched: false,
      high: this.state?.high || 0,
      shots: 0,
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
    return score > 0 && (this.scores.length < 5 || score > this.scores[this.scores.length - 1].score);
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

  update(dt) {
    this.t += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.timers[i].at <= this.t) {
        const [x] = this.timers.splice(i, 1);
        x.fn();
      }
    }
    this.nudges = this.nudges.filter((n) => this.t - n < this.physics.cfg.nudge.window);
  }

  // ---- flow ---------------------------------------------------------------
  start() {
    if (this.state.mode !== 'attract' && this.state.mode !== 'over') return;
    if (this.entry) return;
    for (const b of [...this.physics.balls]) this.physics.removeBall(b);
    this.timers.length = 0;
    this.state = this.freshState();
    this.state.mode = 'ready';
    this.state.ball = 1;
    this.lamps.allOff();
    this.physics.resetDrops();
    this.physics.flippersEnabled = true;
    this.display.clear();
    this.story = null;
    this.entry = null;
    this.bus.emit('game:start', {});
    this.display.show('BALL 1', 1500, 2);
    this.serve();
  }

  /** Put a new ball on the plunger (does not consume a ball). `relaunch`: ball save gave this one back. */
  serve(relaunch = false) {
    this.state.mode = 'ready';
    this.state.launched = false;
    this.state.relaunch = relaunch;
    this.physics.serve();
    this.bus.emit('ball:ready', { ball: this.state.ball });
  }

  endBall() {
    const s = this.state;
    s.mode = 'bonus';
    this.physics.flippersEnabled = true;
    const bonus = s.bonus * s.bonusMult;
    this.bus.emit('ball:end', { bonus, mult: s.bonusMult });
    const finish = () => {
      s.bonus = 0;
      s.bonusMult = 1;
      s.tilted = false;
      if (s.extraBalls > 0) {
        s.extraBalls--;
        this.display.show('SHOOT AGAIN', 1800, 3);
        this.serve();
      } else if (s.ball >= s.balls) this.gameOver();
      else {
        s.ball++;
        this.display.show('BALL ' + s.ball, 1500, 2);
        this.serve();
      }
    };
    if (bonus > 0 && !s.tilted) {
      this.display.show('BONUS ' + bonus.toLocaleString() + (s.bonusMult > 1 ? ' (x' + s.bonusMult + ')' : ''), 2200, 3);
      this.after(0.6, () => this.award(bonus, 'bonus', null, true));
      this.after(2.4, finish);
    } else this.after(1.2, finish);
  }

  gameOver() {
    const s = this.state;
    s.mode = 'over';
    this.story = null;
    this.bus.emit('game:over', { score: s.score });
    if (this.qualifies(s.score)) {
      // initials entry, arcade style: flippers change the letter, launch locks it in
      this.entry = { letters: [0, 0, 0], pos: 0, score: s.score, top: s.score > s.high };
      this.display.show(this.entry.top ? 'NEW HIGH SCORE' : 'GREAT SCORE', 2500, 4);
      this.bus.emit('entry:start', {});
      return;
    }
    this.display.show('GAME OVER', 5000, 3);
    this.after(6, () => {
      if (this.state.mode === 'over') this.state.mode = 'attract';
    });
  }

  /** Initials entry input: dir -1/+1 changes the letter, 0 confirms it. */
  entryInput(dir) {
    const e = this.entry;
    if (!e) return false;
    if (dir) e.letters[e.pos] = (e.letters[e.pos] + dir + 27) % 27;
    else if (++e.pos >= 3) {
      const name = e.letters.map((n) => (n === 26 ? ' ' : String.fromCharCode(65 + n))).join('');
      this.entry = null;
      this.addScore(name, e.score);
      this.display.show('GAME OVER', 3000, 3);
      this.bus.emit('entry:done', { name });
      this.after(3, () => {
        if (this.state.mode === 'over') this.state.mode = 'attract';
      });
    }
    this.bus.emit('entry', { dir });
    return true;
  }

  award(points, source = 'misc', pos = null, silent = false) {
    if (this.state.mode === 'attract') return 0;
    const ev = { points, source, pos, silent };
    this.bus.emit('score:before', ev);
    this.state.score += ev.points;
    this.bus.emit('score', ev);
    return ev.points;
  }
  addBonus(n) {
    this.state.bonus += n;
  }

  // ---- input --------------------------------------------------------------
  flipper(key, pressed) {
    if (this.entry) { if (pressed) this.entryInput(key === 'left' ? -1 : 1); return; }
    if (this.state.tilted && pressed) return;
    this.physics.setFlipper(key, pressed);
  }
  plunger(on) {
    if (this.entry) { if (on) this.entryInput(0); return; }
    this.physics.plungerPull(on);
  }
  nudge(dx, dy = 0) {
    if (this.state.mode !== 'play' && this.state.mode !== 'ready') return;
    this.physics.nudge(dx, dy);
    this.nudges.push(this.t);
    if (this.state.mode !== 'play') return;
    const nc = this.physics.cfg.nudge;
    if (this.nudges.length > nc.limit) this.tilt();
    else if (this.nudges.length > nc.limit - nc.warnings) {
      this.display.show('DANGER', 1200, 4);
      this.bus.emit('tilt:warning', {});
    }
  }
  tilt() {
    if (this.state.tilted) return;
    this.state.tilted = true;
    this.physics.flippersEnabled = false;
    for (const f of this.physics.flippers) f.pressed = false;
    this.display.show('TILT', 4000, 5);
    this.bus.emit('tilt', {});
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
      for (const d of bank) {
        const l = this.lamps.get('drop' + e.bank + (bank.indexOf(d) + 1));
        if (l) this.lamps.set(l.def.id, d.down);
      }
      if (bank.every((d) => d.down)) {
        this.bus.emit('bank:complete', { bank: e.bank });
        this.award(2500, 'bank', where(e));
        this.addBonus(500);
        this.display.show('BANK COMPLETE', 1600, 2);
        this.after(1.4, () => {
          this.physics.resetDrops(e.bank);
          for (const d of bank) this.lamps.set('drop' + e.bank + (bank.indexOf(d) + 1), false);
        });
      }
    });
    on('rollover', (e) => {
      const k = e.def.kind;
      if (k === 'toplane') {
        const lit = this.lamps.isOn(e.def.lamp);
        this.lamps.set(e.def.lamp, true);
        this.award(lit ? 100 : 500, 'lane', where(e));
        this.addBonus(50);
        const ids = this.layout.rollovers.filter((r) => r.kind === 'toplane').map((r) => r.lamp);
        if (ids.every((id) => this.lamps.isOn(id))) {
          this.bus.emit('lanes:complete', {});
          this.award(5000, 'lanes', where(e));
          this.display.show('LANES COMPLETE', 1600, 2);
          this.after(0.8, () => ids.forEach((id) => this.lamps.set(id, false)));
        }
      } else if (k === 'inlane') this.award(100, 'inlane', where(e));
      else if (k === 'outlane') this.award(1000, 'outlane', where(e));
    });
    on('spinner', () => {
      if (this.state.mode === 'play') this.award(100, 'spinner');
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
        this.award(2500, 'ramp', where(e));
        this.addBonus(250);
        this.display.show('RAMP 2,500', 1200, 1);
      }
    });
    on('plunger', (e) => {
      if (e.phase === 'fire' && this.state.mode === 'ready') {
        this.state.mode = 'play';
        this.state.launched = true;
        this.bus.emit('ball:launch', { power: e.power, relaunch: this.state.relaunch });
      }
    });
    on('drain', (ball) => {
      const s = this.state;
      if (s.mode !== 'play' && s.mode !== 'ready') return;
      const ev = { ball: ball.ball, saved: false, remaining: this.physics.balls.length };
      this.bus.emit('before:drain', ev);
      if (ev.saved) {
        this.serve(true);
        this.bus.emit('ball:saved', ev);
        return;
      }
      this.bus.emit('ball:lost', ev);
      if (this.physics.balls.length === 0 && !this.pendingServe) this.endBall();
    });
  }
}
