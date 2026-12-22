// Special feature: MYSTERY saucer. When the saucer isn't locking a ball, it spins a
// little prize wheel on the backbox and awards one of several things.
const AWARDS = [
  { name: '50,000 POINTS', w: 4, run: (api) => api.score.add(50000, 'mystery') },
  { name: 'BONUS +10,000', w: 3, run: (api) => api.score.bonus(10000) },
  { name: 'BALL SAVE 20s', w: 3, run: (api) => { api.state.saveUntil = Math.max(api.state.saveUntil || 0, api.game.t + 20); } },
  { name: '2x SCORING 20s', w: 2, run: (api) => { api.state.doubleUntil = api.game.t + 20; } },
  { name: 'LIGHT LOCK', w: 2, run: (api) => api.emit('bank:complete', { bank: 'mystery' }) },
  { name: 'EXTRA BALL', w: 1, run: (api) => { api.state.extraBalls++; api.lamps.set('extra', true); api.audio.play('extraBall'); } },
];
export default {
  id: 'mystery-award',
  name: 'Mystery Awards',
  kind: 'feature',
  description: 'The saucer spins a prize wheel: points, bonus, ball save, 2x scoring, light lock, extra ball.',
  setup(api) {
    const { game, lamps } = api;
    const pick = () => {
      const total = AWARDS.reduce((a, b) => a + b.w, 0);
      let r = Math.random() * total;
      for (const a of AWARDS) if ((r -= a.w) < 0) return a;
      return AWARDS[0];
    };
    api.on('kicker', (ev) => {
      if (ev.handled) return;
      ev.handled = true;
      const prize = pick();
      api.physics.holdKicker(ev.id, 1.6); // keep the ball in the saucer while the wheel spins
      lamps.flash('mystery', 1.6, 10);
      for (let i = 0; i < 12; i++) {
        api.after(i * 0.12, () => {
          api.hud.message(AWARDS[(i + 3) % AWARDS.length].name, 200, 4);
          api.audio.play('rollover', { note: i % 6 });
        });
      }
      api.after(1.5, () => {
        api.hud.message(prize.name, 2200, 4);
        api.audio.play('arp', { steps: 4 });
        api.fx.burst(ev.x, ev.y, { color: '#c77dff', count: 50, speed: 100 });
        prize.run(api);
      });
    });
    // x2 scoring window
    api.on('score:before', (e) => {
      if (game.t < (api.state.doubleUntil || 0) && e.source !== 'bonus') e.points *= 2;
    });
    api.on('ball:end', () => { api.state.doubleUntil = 0; });
    api.on('ball:ready', () => { if (api.state.extraBalls === 0) lamps.set('extra', false); });
    return () => lamps.set('extra', false);
  },
};
