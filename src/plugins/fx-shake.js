// The picture shakes with the machine: a little when a coil fires, a lot when the cabinet is shoved.
export default {
  id: 'fx-shake',
  name: 'Table Shake',
  kind: 'animation',
  description: 'The camera shakes with slings, bumpers, hard hits, bumps and tilts.',
  settings: [{ key: 'strength', label: 'Strength', type: 'range', min: 0.2, max: 3, step: 0.1, default: 1 }],
  setup(api) {
    const shake = (name, amount) => api.on(name, (e) => { const n = typeof amount === 'number' ? amount : amount(e); if (n) api.fx.shake(n * api.settings.strength); });
    shake('impact', (e) => (e.speed > 280 ? 0.15 * Math.min(2, e.speed / 280) : 0));
    shake('bumper', 0.1);
    shake('sling', 0.18);
    shake('nudge', 0.7);
    shake('tilt', 2);
    shake('plunger', (e) => (e.phase === 'fire' ? 0.5 * e.power : 0));
    shake('drain', 0.3);
  },
};
