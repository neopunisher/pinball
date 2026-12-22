// Drain replay: when a ball is lost, watch its last moments again in slow motion from down at the flippers.
export default {
  id: 'fx-replay',
  name: 'Drain replay',
  kind: 'animation',
  description: 'After losing a ball, replays the last moments in slow motion from the drain. Any flipper skips it.',
  settings: [
    { key: 'seconds', label: 'Length (s)', type: 'range', min: 1, max: 4, step: 0.5, default: 2.5 },
    { key: 'speed', label: 'Speed', type: 'range', min: 0.2, max: 1, step: 0.05, default: 0.45 },
  ],
  setup(api) {
    api.on('ball:end', () => {
      if (api.state.tilted) return; // nothing to admire after a tilt
      api.view()?.startReplay(api.settings.seconds, api.settings.speed);
    });
  },
};
