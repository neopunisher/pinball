// The streak of light that a fast ball draws behind it.
export default {
  id: 'fx-trail',
  name: 'Ball Trail',
  kind: 'animation',
  description: 'A soft streak of light on the playfield behind a fast ball, to help your eye follow it.',
  settings: [{ key: 'length', label: 'Length', type: 'range', min: 5, max: 40, step: 1, default: 15 }],
  setup(api) {
    const set = () => api.fx.trail(api.settings.length / 100);
    set();
    api.onSetting(set);
    return () => api.fx.trail(false);
  },
};
