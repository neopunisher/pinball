// Special feature: MULTIBALL. While LOCK is lit, the saucer keeps the ball and a fresh one is served. The first lock is
// lit from the start, the drop-target bank lights the next. The last one brings all the balls back at once, and then
// every ramp shot is a growing JACKPOT.
export default {
  id: 'multiball',
  name: 'Multiball',
  kind: 'feature',
  description: 'Lock balls in the saucer (the drop-target bank lights the lock), then play them all at once with jackpots on the ramp.',
  settings: [
    { key: 'jackpot', label: 'Jackpot value', type: 'range', min: 5000, max: 100000, step: 5000, default: 25000 },
    { key: 'balls', label: 'Balls', type: 'range', min: 2, max: 3, step: 1, default: 2 },
  ],
  setup(api) {
    const { game, lamps, physics } = api;
    const LOCKS = ['lock1', 'lock2', 'lock3'];
    let mine; // of the player at the table: balls locked, and whether the lock is lit for the next
    let jackpots = -1; // jackpots made in the multiball that is running, -1 while none is
    const show = () => {
      LOCKS.forEach((id, i) => {
        if (jackpots < 0 && mine.ready && mine.locked === i) lamps.blink(id, 4);
        else lamps.set(id, mine.locked > i);
      });
    };
    const over = () => {
      jackpots = -1;
      mine.locked = 0;
      for (const id of ['jackpot', 'rampLamp']) lamps.set(id, false);
      show();
    };
    const seat = () => {
      mine = api.own(() => ({ locked: 0, ready: true }));
      show();
    };
    api.on('game:start', () => { jackpots = -1; seat(); }); // also in the middle of a multiball
    api.on('player', seat);
    api.on('bank:complete', () => {
      if (mine.ready) return;
      mine.ready = true; // in a multiball: for the time after it
      api.hud.message(jackpots < 0 ? 'LOCK IS LIT' : 'NEXT LOCK IS LIT', 2000, 3);
      api.audio.play('lock');
      show();
    });
    api.on('kicker', (ev) => {
      if (!mine.ready || jackpots >= 0 || ev.handled || game.state.tilted) return;
      ev.handled = true;
      ev.kicker.held = null;
      ev.ball.held = null;
      ev.kicker.cool = 0.4;
      physics.removeBall(ev.ball, 'locked');
      mine.locked++;
      mine.ready = false;
      show();
      api.audio.play('lock');
      api.fx.ring(ev.x, ev.y, { color: '#ff3b3b', radius: 12 });
      const n = api.settings.balls;
      if (mine.locked < n) {
        api.hud.message(`BALL ${mine.locked} LOCKED`, 2000, 3);
        api.ball.serve();
        api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 12); // 2 s until it is shot, then as long as any new ball
        return;
      }
      jackpots = 0;
      api.hud.message('MULTIBALL!', 3000, 4);
      api.audio.play('multiball');
      api.fx.flash('#ff3b3b', 400);
      api.fx.shake(1.2);
      lamps.pulse('jackpot', 2);
      lamps.blink('rampLamp', 4); // the ramp is the jackpot shot
      for (let i = 0; i < n; i++) {
        api.after(0.6 + i * 0.7, () => {
          if (jackpots < 0 || game.state.tilted) return;
          const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.25;
          api.ball.spawn(ev.x, ev.y + 1.2, Math.cos(a) * 220, Math.sin(a) * 220);
          api.fx.burst(ev.x, ev.y, { color: '#ff7a5a', count: 30, speed: 90 });
        });
      }
      api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 18); // grace period while they spread out
    });
    api.on('ramp', (ev) => {
      if (ev.phase !== 'exit' || jackpots < 0 || game.state.tilted) return;
      const pts = api.score.add(api.settings.jackpot * ++jackpots, 'jackpot', { x: ev.x, y: ev.y });
      api.hud.message('JACKPOT ' + pts.toLocaleString(), 2500, 4);
      api.audio.play('jackpot');
      api.fx.flash('#ffe14a', 300);
      api.fx.burst(ev.x, ev.y, { color: '#ffe14a', count: 60, speed: 120, up: 60 });
      api.emit('jackpot', { n: jackpots, points: pts });
    });
    api.on('ball:end', () => { if (jackpots >= 0) over(); }); // tilted before the balls were back
    api.on('ball:lost', (ev) => {
      if (jackpots < 0 || ev.remaining > 1) return;
      over();
      api.hud.message('MULTIBALL OVER', 1800, 3);
    });
    seat();
    return () => {
      if (jackpots >= 0) mine.locked = 0; // those balls are out already
      for (const id of [...LOCKS, 'jackpot', 'rampLamp']) lamps.set(id, false);
    };
  },
};
