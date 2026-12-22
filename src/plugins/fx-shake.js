// Animation: the camera shakes with the machine. Strength follows impact energy;
// nudges and tilts shove the whole table.
export default {
  id: 'fx-shake',
  name: 'Table Shake',
  kind: 'animation',
  description: 'Camera shake on slings, bumpers, big impacts, nudges and tilts.',
  settings: [{ key: 'strength', label: 'Strength', type: 'range', min: 0.2, max: 3, step: 0.1, default: 1 }],
  setup(api) {
    const s = () => api.settings.strength;
    api.on('impact', (e) => { if (e.speed > 280) api.fx.shake(0.15 * s() * Math.min(2, e.speed / 280)); });
    api.on('bumper', () => api.fx.shake(0.1 * s()));
    api.on('sling', () => api.fx.shake(0.18 * s()));
    api.on('nudge', () => api.fx.shake(0.9 * s()));
    api.on('tilt', () => api.fx.shake(2.4 * s()));
    api.on('plunger', (e) => { if (e.phase === 'fire') api.fx.shake(0.6 * s() * e.power); });
    api.on('drain', () => api.fx.shake(0.3 * s()));
  },
};
