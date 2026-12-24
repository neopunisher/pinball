// Special feature: BALL SAVE. A ball that drains within a few seconds of launch is given back instead of costing a
// ball, once per ball. The game puts it on the plunger and shoots it out by itself.
export default {
  id: 'ball-save',
  name: 'Ball Save',
  kind: 'feature',
  description: 'A ball that drains shortly after launch is given back, once.',
  settings: [{ key: 'seconds', label: 'Save time (s)', type: 'range', min: 0, max: 30, step: 1, default: 10 }],
  setup(api) {
    const { game, lamps } = api;
    // Only a fresh ball starts the clock. If a saved ball restarted it, quick drains would be saved forever.
    api.on('ball:launch', (e) => {
      if (!e.relaunch && api.settings.seconds > 0) api.state.saveUntil = Math.max(api.state.saveUntil, game.t + api.settings.seconds);
    });
    api.on('before:drain', (ev) => {
      if (game.t < api.state.saveUntil && !game.state.tilted) {
        ev.saved = true;
        if (ev.remaining === 0) api.state.saveUntil = 0; // one save each time it is lit; multiball keeps its grace period
        api.hud.message('BALL SAVED', 1800, 3);
        api.audio.play('ballSave');
        api.fx.flash('#5aff8c', 300);
      }
    });
    api.onFrame(() => {
      const left = api.state.saveUntil - game.t;
      if (left > 0) lamps.blink('save', left < 3 ? 8 : 2.5);
      else if (lamps.isOn('save')) lamps.set('save', false);
    });
    for (const n of ['ball:end', 'tilt']) api.on(n, () => { api.state.saveUntil = 0; });
    return () => lamps.set('save', false);
  },
};
