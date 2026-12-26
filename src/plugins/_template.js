// Copy this file (rename it without the leading underscore) to add a plugin.
// Every module in src/plugins that default-exports an object like this is loaded
// automatically; it then appears in the menu, where it can be switched
// on and off live. Everything registered through `api` is removed when it's disabled.
export default {
  id: 'my-plugin',
  name: 'My Plugin',
  kind: 'feature', // 'feature' | 'animation'
  description: 'What it does, in one line.',
  default: false, // start disabled
  settings: [{ key: 'bonus', label: 'Bonus points', type: 'range', min: 0, max: 5000, step: 100, default: 1000 }],
  setup(api) {
    // react to anything the game emits: bumper, sling, standup, drop, rollover, spinner, kicker,
    // ramp, drain, flipper, plunger, impact, score, bank:complete, lanes:complete, game:start, ...
    api.on('spinner', () => api.score.add(api.settings.bonus, 'my-plugin'));

    // draw something: ripples, sparks, floating text, camera shake
    api.on('bumper', (e) => api.fx.ring(e.x, e.y, { color: '#ff0', radius: 10 }));

    // drive the lamps and the backbox
    api.lamps.blink('spinLamp', 3);
    api.hud.message('MY PLUGIN ON', 1500);

    // add your own sound (a function that receives the synth helpers)
    api.audio.define('zap', (a) => a.tone({ type: 'sawtooth', f: 1800, f2: 200, dur: 0.2, gain: 0.2 }));
    api.on('standup', () => api.audio.play('zap'));

    // add 3D things to the table and per-frame logic
    // const m = api.addObject(new api.THREE.Mesh(...)); m.position.copy(api.pos(26, 50, 3));
    // api.onFrame(({ dt, t }) => { ... });

    // Every game is written down and can be played again from its tape (src/core/tape.js): roll with api.rand(), never
    // with Math.random(), and keep what a game changes in here, inside setup(), which runs anew before every game. What
    // should be another in every game counts from api.game.nth, the games this machine had begun before this one.
    // if (api.rand() < 0.1) api.score.add(5000, 'my-plugin');

    // return a function to undo anything not tracked by `api`
    return () => api.lamps.set('spinLamp', false);
  },
};
