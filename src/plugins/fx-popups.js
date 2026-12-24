// Points float up from where they were scored. What scores again and again in one place adds up in one number.
export default {
  id: 'fx-popups',
  name: 'Score Popups',
  kind: 'animation',
  description: 'Points float up from the spot where they were scored.',
  settings: [{ key: 'min', label: 'Minimum points', type: 'range', min: 10, max: 5000, step: 10, default: 100 }],
  setup(api) {
    let sums = [];
    api.on('score', ({ pos, points, silent }) => {
      if (!pos || silent) return;
      const t = api.game.t;
      sums = sums.filter((s) => t - s.t < 0.8);
      let sum = sums.find((s) => Math.hypot(s.x - pos.x, s.y - pos.y) < 6);
      if (!sum) sums.push((sum = { x: pos.x, y: pos.y, points: 0 }));
      sum.points += points;
      sum.t = t;
      if (sum.points < api.settings.min) return;
      const big = sum.points >= 5000;
      api.fx.popup(sum.x, sum.y + 3, '+' + sum.points.toLocaleString('en-US'), { key: sum, color: big ? '#ffe14a' : api.view().skin.palette.accent, size: big ? 6 : 4, dur: big ? 1.6 : 1 });
    });
  },
};
