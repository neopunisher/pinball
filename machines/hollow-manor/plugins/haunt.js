// Hollow Manor's own plugin: flickering house lights, a pipe organ, and a ghost that gets angrier.
export default {
  id: 'haunt',
  name: 'Haunting',
  kind: 'animation',
  description: 'House lights flicker now and then, the ghost shrieks when hit, and a pipe organ plays the stings.',
  settings: [{ key: 'flicker', label: 'Flicker every (s)', type: 'range', min: 4, max: 40, step: 1, default: 14 }],
  setup(api) {
    let next = api.game.t + 8; // the first one, eight seconds into a game: this is set up anew before every game, and the clock runs on
    const own = () => api.own(() => ({ hits: 0 })); // every player angers their own ghost
    // a chapter brings its own light, also one that begins in the middle of a flicker
    const house = (level) => { if (!api.game.story) api.lights.gi(level); };
    api.onFrame(({ t }) => {
      if (t < next || api.state.mode !== 'play' || api.game.story) return;
      next = t + api.settings.flicker * (0.6 + api.rand() * 0.8);
      house(0.15);
      api.lights.flash('top', 0.25);
      api.after(0.12, () => house(0.8));
      api.after(0.22, () => house(0.2));
      api.after(0.45, () => house(1));
    });
    api.audio.define('organ', (a) => {
      for (let i = 0; i < 4; i++) for (const oct of [0, 1]) a.tone({ f: a.chord(i, oct), type: 'square', dur: 1.8, gain: 0.05, t: i * 0.02, a: 0.04, curve: 'lin' });
    });
    api.audio.define('shriek', (a, p) => {
      a.tone({ f: 500 + (p.n || 0) * 90, f2: 1500 + (p.n || 0) * 160, dur: 0.35, gain: 0.12, type: 'sawtooth' });
      a.noise({ dur: 0.3, gain: 0.3, type: 'bandpass', f: 2600, q: 6 });
    });
    api.on('mover', (e) => {
      if (e.id !== 'ghost' || api.state.tilted) return;
      const hits = ++own().hits;
      api.audio.play('shriek', { n: hits % 5 });
      api.fx.burst(e.x, e.y, { color: '#b6ff5a', count: 26, speed: 80, up: 50 });
      if (hits % 5 === 0) {
        api.score.add(10000, 'ghost', { x: e.x, y: e.y });
        api.hud.message('GHOST BUSTED  10,000', 1800, 3);
        api.lights.flash('all', 0.5);
      }
    });
    return () => house(1); // switched off in the middle of a flicker
  },
};
