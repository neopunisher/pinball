// Moon Bunnies' own plugin: confetti, a squeaky bunny, and a long ball save so nobody goes home sad.
export default {
  id: 'hop',
  name: 'Bunny Helpers',
  kind: 'feature',
  description: 'Every ball gets a long ball save, bumpers throw confetti and the bunny squeaks.',
  settings: [{ key: 'save', label: 'Ball save (s)', type: 'range', min: 0, max: 60, step: 5, default: 25 }],
  setup(api) {
    const colors = ['#ff8fc7', '#7de8ff', '#ffe14a', '#9dff7a', '#c9a2ff'];
    let n = 0;
    api.on('ball:launch', (e) => { if (!e.relaunch) api.state.saveUntil = Math.max(api.state.saveUntil || 0, api.game.t + api.settings.save); });
    api.on('bumper', (e) => api.fx.burst(e.x, e.y, { color: colors[n++ % colors.length], count: 14, speed: 70, up: 60 }));
    api.audio.define('squeak', (a) => {
      a.tone({ f: 900, f2: 1900, dur: 0.09, gain: 0.16, type: 'square' });
      a.tone({ f: 1900, f2: 1100, dur: 0.12, gain: 0.12, type: 'square', t: 0.09 });
    });
    api.on('bash', (e) => {
      api.audio.play('squeak');
      api.fx.popup?.(e.x, e.y, 'BOOP!', { color: '#ff8fc7' });
    });
  },
};
