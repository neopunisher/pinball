// Animation: insert-lamp light shows. A chase runs in attract mode; big events
// (bank, lanes, jackpot, multiball) trigger a flourish across every lamp.
export default {
  id: 'fx-lightshow',
  name: 'Lamp Light Show',
  kind: 'animation',
  description: 'Attract-mode chase and event flourishes across all playfield inserts.',
  setup(api) {
    const { lamps, game } = api;
    const ids = [...lamps.map.values()].sort((a, b) => b.def.y - a.def.y).map((l) => l.def.id);
    let wasAttract = false;
    api.onFrame(({ t }) => {
      const attract = game.state.mode === 'attract';
      if (attract) {
        wasAttract = true;
        ids.forEach((id, i) => lamps.set(id, Math.sin(t * 4 - i * 0.55) > 0.2));
      } else if (wasAttract) {
        wasAttract = false;
        lamps.allOff();
      }
    });
    const flourish = (dur = 1.2, hz = 10) => ids.forEach((id, i) => api.after(i * 0.03, () => lamps.flash(id, dur, hz)));
    api.on('bank:complete', () => flourish(0.8));
    api.on('lanes:complete', () => flourish(0.8));
    api.on('jackpot', () => flourish(2, 14));
    api.on('game:start', () => flourish(1.2, 8));
    api.on('rollover', (e) => lamps.flash(e.def.lamp || e.def.id, 0.35));
    return () => { if (wasAttract) lamps.allOff(); };
  },
};
