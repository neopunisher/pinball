// Special feature: MULTIBALL. Complete the drop-target bank to light LOCK, shoot the
// saucer to lock a ball (a fresh one is served). Lock three and all three are released.
// During multiball every ramp shot is a growing JACKPOT.
export default {
  id: 'multiball',
  name: 'Multiball',
  kind: 'feature',
  description: 'Complete the drop-target bank, lock three balls in the saucer, then go multiball with jackpots on the ramp.',
  settings: [{ key: 'jackpot', label: 'Jackpot value', type: 'range', min: 5000, max: 100000, step: 5000, default: 25000 }],
  setup(api) {
    const { game, lamps, physics } = api;
    const st = { locked: 0, ready: false, active: false, jackpots: 0 };
    const showLocks = () => {
      for (let i = 1; i <= 3; i++) {
        if (st.locked >= i) lamps.set('lock' + i, true);
        else if (st.ready && st.locked + 1 === i) lamps.blink('lock' + i, 4);
        else lamps.set('lock' + i, false);
      }
    };
    api.on('bank:complete', () => {
      if (st.active || st.ready) return;
      st.ready = true;
      api.hud.message('LOCK IS LIT', 2000, 3);
      api.audio.play('lock');
      showLocks();
    });
    api.on('kicker', (ev) => {
      if (!st.ready || st.active || ev.handled) return;
      ev.handled = true;
      const ball = ev.ball;
      const k = ev.kicker;
      k.held = null;
      ball.held = null;
      k.cool = 0.4;
      physics.removeBall(ball, 'locked');
      st.locked++;
      st.ready = false;
      showLocks();
      api.audio.play('lock');
      api.fx.ring(ev.x, ev.y, { color: '#ff3b3b', radius: 12 });
      if (st.locked >= 3) {
        startMultiball(ev);
      } else {
        api.hud.message(`BALL ${st.locked} LOCKED`, 2000, 3);
        api.after(0.8, () => api.ball.serve());
      }
    });
    function startMultiball(ev) {
      st.active = true;
      st.jackpots = 0;
      api.hud.message('MULTIBALL!', 3000, 4);
      api.audio.play('multiball');
      api.fx.flash('#ff3b3b', 400);
      api.fx.shake(1.2);
      lamps.pulse('jackpot', 2);
      game.state.mode = 'play';
      for (let i = 0; i < 3; i++) {
        api.after(0.6 + i * 0.7, () => {
          const a = Math.PI / 2 + (i - 1) * 0.25;
          const b = api.ball.spawn(ev.x, ev.y + 1.2, Math.cos(a) * 220, Math.sin(a) * 220);
          api.fx.burst(ev.x, ev.y, { color: '#ff7a5a', count: 30, speed: 90 });
          void b;
        });
      }
      api.state.saveUntil = Math.max(api.state.saveUntil || 0, game.t + 18); // grace period while they spread out
    }
    api.on('ramp', (ev) => {
      if (ev.phase !== 'exit' || !st.active) return;
      st.jackpots++;
      const pts = api.settings.jackpot * st.jackpots;
      api.score.add(pts, 'jackpot', { x: ev.x, y: ev.y });
      api.hud.message('JACKPOT ' + pts.toLocaleString(), 2500, 4);
      api.audio.play('jackpot');
      api.fx.flash('#ffe14a', 300);
      api.fx.burst(ev.x, ev.y, { color: '#ffe14a', count: 60, speed: 120, up: 60 });
      api.emit('jackpot', { n: st.jackpots, points: pts });
    });
    api.on('ball:lost', (ev) => {
      if (st.active && ev.remaining <= 1) {
        st.active = false;
        st.locked = 0;
        lamps.set('jackpot', false);
        showLocks();
        api.hud.message('MULTIBALL OVER', 1800, 3);
      }
    });
    api.on('ball:end', () => {
      st.active = false;
      st.ready = false;
      lamps.set('jackpot', false);
      showLocks();
    });
    api.on('game:start', () => { st.locked = 0; st.ready = false; st.active = false; showLocks(); });
    return () => { for (const id of ['lock1', 'lock2', 'lock3', 'jackpot']) lamps.set(id, false); };
  },
};
