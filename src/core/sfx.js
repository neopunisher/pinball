// Maps physics and game events onto audio voices. Loudness, timbre and place come from the event (impact speed, spinner
// rate, where on the table), so the sound is the physics, not a canned sample per event. It also tells the music what
// is going on, and gives a drain replay its sound.
import { ELEMENTS } from './elements/index.js';

const FILM = 6; // seconds of sounds that are kept for a drain replay
// What is heard of a table part that is always at work, if it is not a motor.
const HUMS = { magnasaves: 'mains', portals: 'mains', morphs: 'mains', wells: 'mains', lasers: 'mains', shields: 'mains', fires: 'fire', lurkers: 'wind' };
const humOf = (it) => (it.cfg.kind === 'wind' ? 'wind' : HUMS[it.el.list] || 'motor');

export function bindSfx({ bus, audio, physics, game, layout }) {
  const pan = (x) => Math.max(-1, Math.min(1, ((x ?? layout.width / 2) / layout.width - 0.5) * 1.6));
  const on = (n, f, order = 0) => bus.on(n, f, 'sfx', order);
  const lane = pan((physics.plunger.x0 + physics.plunger.x1) / 2); // where the balls wait
  const lastStyle = new Map(); // ball id → last ride surface, to tell a wire-rail exit from a plastic one

  // What the table does is heard, and remembered for a while: a replay plays it again as slowly as its picture moves.
  // From the moment a replay is on, new sounds (the ball falls into the trough) wait for their place in the film.
  let tape = [];
  let film = null;
  const odd = (b) => (b?.odd ? { of: b.of, big: b.r / physics.r } : null); // a ball that is not what it was
  const say = (name, p) => {
    if (physics.pace !== 1) p = { ...p, slow: physics.pace };
    tape.push({ at: physics.time, name, p });
    while (tape[0].at < physics.time - FILM) tape.shift();
    if (!film) audio.play(name, p);
  };
  const hush = () => {
    for (const id of audio.rolls.keys()) audio.rollStop(id);
    for (const id of audio.hums.keys()) audio.hum(id, 0);
  };
  on('replay:start', () => { film = { i: 0 }; hush(); });
  on('replay:frame', (e) => {
    film.from ??= e.t;
    for (; film.i < tape.length && tape[film.i].at <= e.t; film.i++) {
      const s = tape[film.i];
      if (s.at >= film.from) audio.play(s.name, { ...s.p, slow: e.speed });
    }
    for (const b of e.balls) audio.rollUpdate('film' + b.id, Math.hypot(b.ux, b.uy) * e.speed, { surface: b.ride ? 'ramp' : 'wood', pan: pan(b.x), big: (b.r ?? physics.r) / physics.r });
  });
  on('replay:end', () => { film = null; tape = []; hush(); });

  on('impact', (e) => {
    const mat = e.kind === 'ball' || e.kind === 'plunger' ? 'metal' : e.kind === 'flipper' ? 'rubber' : e.mat;
    say('impact', { mat, speed: e.speed, pan: pan(e.x), ...odd(e.ball) });
  });
  on('ball:change', (e) => {
    say('morph', { size: e.size, pan: pan(e.x) });
    if (e.of !== e.was) game.after(e.sec, () => say('impact', { mat: 'wood', speed: 160, pan: pan(e.x), of: e.of, big: e.size })); // so that is what it is now
  });
  on('gravity', (e) => say('swoosh', { up: e.pull < 1 || e.weight < 1 || !!e.turn }));
  on('pace', (e) => (e.pace < 1 ? say('timeGo', {}) : say('swoosh', { up: true })));
  on('quake', (e) => say('quake', { power: e.power, sec: e.sec }));
  on('smoke', (e) => say('smoke', { amount: e.amount, pan: e.at?.[0] == null ? 0 : pan(e.at[0]) }));
  const bats = new Map(physics.flippers.map((f) => [f.def.id, pan(f.def.x)]));
  on('flipper', (e) => { if (e.dir === 'up') say('flipperUp', { slot: e.id, pan: bats.get(e.id), minGap: 0.03 }); });
  on('flipper:stop', (e) => say('flipperStop', { at: e.at, slot: e.id, pan: bats.get(e.id) }));
  let hits = 0;
  on('bumper', (e) => {
    say('bumper', { slot: e.id, pan: pan(e.x), minGap: 0.03 });
    audio.play('bell', { chord: [0, 1, 2, 1, 2][hits++ % 5], gain: 0.06, slot: 'bumper', pan: pan(e.x), minGap: 0.04 });
  });
  on('sling', (e) => say('sling', { slot: e.id, pan: pan(e.x) }));
  on('standup', (e) => say('standup', { slot: e.id, pan: pan(e.x) }));
  on('drop', (e) => say('dropHit', { slot: e.id, pan: pan(e.x) }));
  on('drops:reset', (e) => {
    const bank = physics.drops.filter((d) => !e.bank || d.def.bank === e.bank);
    if (bank.length) say('dropReset', { n: bank.length, slot: e.bank, pan: pan(bank.reduce((x, d) => x + (d.def.a[0] + d.def.b[0]) / 2, 0) / bank.length) });
  });
  on('spinner', (e) => say('spinner', { omega: Math.abs(e.omega), slot: e.id, pan: pan(e.x) }));
  // the top lanes climb from left to right
  on('rollover', (e) => {
    const i = game.topLanes.findIndex((r) => r.id === e.id);
    say('rollover', { chord: i < 0 ? 1 : i, slot: e.id, pan: pan(e.x) });
  });
  on('gate', (e) => say('gate', { open: e.open, slot: e.id, pan: pan(e.x) }));
  on('kicker', (e) => say('kicker', { slot: e.id, pan: pan(e.x) }));
  on('eject', (e) => say('eject', { slot: e.id, pan: pan(e.ball?.x) }));
  on('ball:spawn', ({ ball }) => { if (ball.vx || ball.vy) say('eject', { slot: 'spawn', pan: pan(ball.x) }); }); // a locked ball is thrown back
  on('ramp', (e) => say(e.phase === 'enter' ? 'rampEnter' : e.phase === 'fail' ? 'rampFail' : e.ball && lastStyle.get(e.ball.id) === 'wire' ? 'wireExit' : 'rampExit', { pan: pan(e.x) }));
  on('hole', (e) => say('holeDrop', { slot: e.id, pan: pan(e.x) }));
  on('tunnel', (e) => say(e.phase === 'enter' ? 'tunnelEnter' : 'vuk', { slot: e.id, pan: pan(e.x) }));
  on('bash', (e) => say('bash', { pan: pan(e.x), speed: e.speed }));
  const MAGNET = { on: 'magnetOn', grab: 'magnetGrab', release: 'magnetRelease' };
  on('magnet', (e) => { if (MAGNET[e.phase]) say(MAGNET[e.phase], { slot: e.id, pan: pan(e.x) }); });
  for (const el of ELEMENTS) for (const [name, fn] of Object.entries(el.sound || {})) on(name, (e) => fn(e, say, pan));

  // --- a ball comes, a ball goes
  on('ball:ready', () => say('serve', { pan: lane }));
  on('plunger', (e) => { if (e.phase !== 'pull') say(e.phase === 'fire' ? 'plungerFire' : 'plungerStop', { power: e.power, pan: lane }); });
  on('drain', (e) => say('trough', { pan: pan(e.x) }));
  let steps = 0;
  on('ball:end', () => { steps = 0; say('drain'); }, 1000); // after the plugins, one of which may have started a replay
  on('bonus', (e) => audio.play('bonusStep', { i: steps++, last: !e.left }));
  on('search', (e) => say('search', { tries: e.tries }));
  on('nudge', () => say('nudge'));
  on('tilt:warning', () => audio.play('danger'));
  on('tilt', () => audio.play('tilt'));

  // --- the game
  let over = false; // the match has been drawn
  on('game:start', () => { over = false; audio.play('start'); });
  on('player', (e) => audio.play('player', { n: e.player + 1 }));
  on('player:joined', (e) => audio.play('player', { n: e.players }));
  on('combo', (e) => audio.play('combo', { n: e.n }));
  on('replay', () => audio.play('knocker'));
  on('extra', () => { audio.play('knocker'); audio.play('extraBall'); });
  on('entry:start', () => audio.play('knocker'));
  on('entry', (e) => audio.play('initial', { dir: e.dir, slot: e.dir }));
  // The digits of the match race past, slower and slower, until the display shows the result. A knock, if it is a good one.
  on('match', (e) => {
    for (let t = 0, gap = 0.035, i = 0; t < 2.4; t += gap, gap *= 1.16, i++) game.after(t, () => audio.play('matchTick', { i }));
    game.after(2.6, () => {
      over = true;
      if (e.won.length) audio.play('knocker');
      else if (!audio.music.has('over')) audio.play('gameOver');
    });
  });
  // the bigger the award, the higher its chime
  on('score', (e) => {
    const i = [500, 2000, 10000].findLastIndex((least) => e.points >= least);
    if (i >= 0 && !e.silent) audio.play('bell', { chord: i + 1, gain: 0.08 + 0.035 * i, slot: i });
  });

  audio.music.watch(() => {
    const s = game.state;
    if (game.entry || (s.mode === 'ready' && !s.relaunch)) return 'wait';
    if (s.mode === 'over') return over ? 'over' : null;
    if (!/play|ready/.test(s.mode) || s.tilted) return null;
    if (game.story?.timeLeft < 10 && game.left < 2) return 'hurry';
    const { wish } = audio.music;
    return audio.music.has(wish) ? wish : game.left > 1 ? 'multi' : game.story ? 'chapter' : 'play';
  });

  // per-frame: rolling noise per ball, what hums, the plunger spring while it is pulled
  let lastPull = 0;
  on('frame', () => {
    audio.music.pace = physics.pace;
    for (const b of physics.balls) {
      if (b.held) { audio.rollStop(b.id); continue; }
      const style = b.ride ? b.ride.style || 'ramp' : 'wood';
      if (b.ride && style === 'wire' && lastStyle.get(b.id) !== 'wire') say('wireEnter', { pan: pan(b.x) }); // plastic ramp hands the ball to the wire rail
      if (b.ride) lastStyle.set(b.id, style);
      else if (!b.rideCool || b.rideCool <= 0) lastStyle.delete(b.id);
      audio.rollUpdate(b.id, (b.ride ? Math.abs(b.ride.v) : Math.hypot(b.vx, b.vy)) * physics.pace, { surface: style, pan: pan(b.x), ...odd(b) });
    }
    for (const id of audio.rolls.keys()) if (!physics.balls.some((b) => b.id === id)) audio.rollStop(id);
    for (const m of physics.magnets) audio.hum(m.def.id, m.on ? (m.held ? 1.6 : 1) : 0);
    for (const f of physics.flippers) audio.hum('bat ' + f.def.id, f.pressed && !f.moving ? 0.15 : 0); // the winding that holds it up
    for (const it of physics.parts.values()) if (it.el.hum) audio.hum(it.def.id, it.el.hum(it), humOf(it));
    const burning = physics.balls.filter((b) => b.burn > 0).map((b) => `flame ${b.id}`);
    for (const id of burning) audio.hum(id, 0.6, 'fire');
    for (const id of audio.hums.keys()) if (String(id).startsWith('flame ') && !burning.includes(id)) audio.hum(id, 0);
    const p = physics.plunger;
    if (p.pulling && p.pull - lastPull > 0.06) {
      say('plungerPull', { pull: p.pull, pan: lane });
      lastPull = p.pull;
    }
    if (!p.pulling) lastPull = 0;
  });
}
