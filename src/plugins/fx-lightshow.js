// The lamps under the playfield: waves of light while nobody plays, and a flourish for the big moments.
export default {
  id: 'fx-lightshow',
  name: 'Lamp Light Show',
  kind: 'animation',
  description: 'Waves of light run over the playfield between games, and big moments set all of its lamps flashing.',
  setup(api) {
    const { lamps, game, layout } = api;
    const all = [...lamps.map.values()].map((l) => l.def).sort((a, b) => b.y - a.y);
    const calm = () => api.view()?.calm; // for whom flashing is too much: slow waves, and lamps that light up and stay lit
    // what each wave runs along, in turns: up the table, out from its middle, across it
    const waves = [(d) => -d.y * 0.1, (d) => -Math.hypot(d.x - layout.width / 2, d.y - layout.length / 2) * 0.13, (d) => -d.x * 0.13];
    let waving = false;
    api.onFrame(({ t }) => {
      if (game.state.mode === 'attract') {
        waving = true;
        const wave = waves[Math.floor(t / 6) % waves.length];
        for (const d of all) lamps.set(d.id, Math.sin(t * (calm() ? 1 : 4) + wave(d)) > 0.2);
      } else if (waving) {
        waving = false;
        lamps.allOff();
      }
    });
    // bands of light run down the table. All lamps at once, many times a second, could harm people
    const flourish = (dur) => all.forEach((d, i) => api.after(i * 0.02, () => lamps.flash(d.id, dur, calm() ? 1e-6 : 3, calm() ? 0 : d.y / 40)));
    api.on('bank:complete', () => flourish(0.8));
    api.on('lanes:complete', () => flourish(0.8));
    api.on('jackpot', () => flourish(1.6));
    api.on('game:start', () => { waving = false; flourish(1.2); }); // the game has switched the waves off already
    api.on('rollover', (e) => lamps.flash(e.def.lamp || e.def.id, 0.35));
    return () => { if (waving) lamps.allOff(); };
  },
};
