// Special feature: BALL SAVE. A ball that drains within a few seconds of launch
// is given back (and auto-plunged) instead of costing a ball.
export default {
  id: 'ball-save',
  name: 'Ball Save',
  kind: 'feature',
  description: 'Drains shortly after launch are forgiven and the ball is replunged.',
  settings: [{ key: 'seconds', label: 'Save time (s)', type: 'range', min: 0, max: 30, step: 1, default: 10 }],
  setup(api) {
    const { game, lamps } = api;
    api.on('ball:launch', () => {
      if (api.settings.seconds > 0) api.state.saveUntil = Math.max(api.state.saveUntil || 0, game.t + api.settings.seconds);
    });
    api.on('before:drain', (ev) => {
      if (game.t < (api.state.saveUntil || 0) && !game.state.tilted) {
        ev.saved = true;
        api.hud.message('BALL SAVED', 1800, 3);
        api.audio.play('ballSave');
        api.fx.flash('#5aff8c', 300);
      }
    });
    api.on('ball:saved', () => {
      // auto-plunge so the player doesn't have to wait
      api.after(0.9, () => {
        const p = api.physics.plunger;
        if (game.state.mode === 'ready' && !p.pulling) {
          api.physics.plungerPull(true);
          api.after(0.75, () => api.physics.plungerPull(false));
        }
      });
    });
    api.onFrame(() => {
      const left = (api.state.saveUntil || 0) - game.t;
      if (left > 0) lamps.blink('save', left < 3 ? 8 : 2.5);
      else if (lamps.isOn('save')) lamps.set('save', false);
    });
    api.on('ball:end', () => { api.state.saveUntil = 0; });
    return () => lamps.set('save', false);
  },
};
