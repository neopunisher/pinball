// Special feature: COMBOS. Ramps, holes, saucers and spinner lanes made one after the other, without losing the
// flow, pay more each time.
export default {
  id: 'combos',
  name: 'Combos',
  kind: 'feature',
  description: 'Two big shots within a few seconds are a combo. Every further one pays more.',
  settings: [{ key: 'window', label: 'Time for the next shot (s)', type: 'range', min: 2, max: 10, step: 1, default: 5 }],
  setup(api) {
    let n = 0;
    let last = -99; // when the last big shot was made
    let spun = -99;
    const shot = (e) => {
      if (api.state.mode !== 'play' || api.state.tilted) return;
      n = api.game.t - last < api.settings.window ? n + 1 : 1;
      last = api.game.t;
      if (n < 2) return;
      const pts = api.score.add(1500 * Math.min(n - 1, 8), 'combo', { x: e.x, y: e.y });
      api.hud.message(`COMBO x${n}  ${pts.toLocaleString()}`, 1600, 2);
      api.audio.play('arp', { steps: Math.min(n + 2, 8) });
      api.fx.ring(e.x, e.y, { color: '#ffe14a', radius: 8 + n * 2 });
      api.emit('combo', { n, points: pts, x: e.x, y: e.y });
    };
    api.on('ramp', (e) => { if (e.phase === 'exit' && e.def.points !== 0) shot(e); });
    api.on('hole', shot);
    api.on('kicker', shot);
    api.on('spinner', (e) => { // one shot, however long it spins
      if (api.game.t - spun > 1.5) shot(e);
      spun = api.game.t;
    });
    api.on('ball:end', () => { last = -99; });
  },
};
