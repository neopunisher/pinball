// Animation: floating score numbers where the points were earned.
export default {
  id: 'fx-popups',
  name: 'Score Popups',
  kind: 'animation',
  description: 'Points float up from the spot where they were scored.',
  settings: [{ key: 'min', label: 'Minimum points', type: 'range', min: 10, max: 5000, step: 10, default: 100 }],
  setup(api) {
    api.on('score', (e) => {
      if (!e.pos || e.silent || e.points < api.settings.min) return;
      const big = e.points >= 5000;
      api.fx.popup(e.pos.x, e.pos.y + 2, '+' + e.points.toLocaleString(), {
        color: big ? '#ffe14a' : api.view().skin.palette.accent,
        size: big ? 9 : 5.5,
        dur: big ? 1.6 : 1,
      });
    });
  },
};
