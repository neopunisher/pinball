// Beacon Point's own plugin: the lighthouse beam that sweeps the table, and the sounds of the place.
export default {
  id: 'beacon',
  name: 'Lighthouse Beam',
  kind: 'animation',
  description: 'A beam sweeps the table from the lighthouse; it burns brighter once the lamp chapter is done. S O S brings up a lifebuoy between the flippers. Adds the foghorn and thunder.',
  settings: [{ key: 'speed', label: 'Sweep speed', type: 'range', min: 0.1, max: 2, step: 0.1, default: 0.6 }],
  setup(api) {
    const T = api.THREE;
    const beam = new T.SpotLight('#ffe6a8', 0, 150, 0.2, 0.6, 1.2);
    const target = new T.Object3D();
    beam.position.copy(api.pos(4.6, 103.6, 15));
    beam.target = target;
    api.addObject(beam);
    api.addObject(target);
    let lit = 0.35;
    api.on('chapter', (e) => { if (e.id === 'lamp' && e.phase === 'complete') lit = 1; });
    api.on('game:start', () => { lit = 0.35; });
    api.on('bank:complete', () => {
      if (api.state.tilted) return;
      api.part('buoy').on();
      api.hud.message('LIFEBUOY  15 SECONDS', 1600, 2);
    });
    api.onFrame(({ t }) => {
      const a = -0.25 - (0.5 + 0.5 * Math.sin(t * api.settings.speed)) * 1.25;
      target.position.copy(api.pos(4.6 + Math.cos(a) * 70, 103.6 + Math.sin(a) * 70, 0));
      beam.intensity = 1100 * lit;
    });
    api.audio.define('foghorn', (a) => {
      a.tone({ f: a.note(5, -2), dur: 1.5, gain: 0.2, type: 'sawtooth', a: 0.15, curve: 'lin' });
      a.tone({ f: a.note(2, -1), dur: 1.5, gain: 0.16, type: 'sawtooth', a: 0.15, curve: 'lin' });
      a.tone({ f: a.note(3, -2), dur: 1.2, gain: 0.2, type: 'sawtooth', a: 0.1, t: 1.3, curve: 'lin' });
    });
    api.audio.define('thunder', (a) => {
      a.noise({ dur: 0.06, gain: 0.5, type: 'highpass', f: 1800 });
      a.noise({ dur: 1.8, gain: 0.35, type: 'lowpass', f: 320, f2: 60, a: 0.03, body: 0.6 });
      a.noise({ dur: 0.9, gain: 0.55, f: 800, f2: 260, q: 0.6, a: 0.03 });
      a.noise({ dur: 1.1, gain: 0.4, f: 420, f2: 240, q: 0.7, a: 0.15, t: 0.5 });
    });
  },
};
