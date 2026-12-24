// Sparks where steel meets something hard, more of them the harder the hit. Rubber gives none.
const COLORS = { metal: '#cfeaff', wood: '#ffb15a', plastic: '#ffffff', glass: '#b8b8ff' };
export default {
  id: 'fx-sparks',
  name: 'Impact Sparks',
  kind: 'animation',
  description: 'Sparks fly where the ball hits something hard. Harder hits throw more.',
  settings: [{ key: 'amount', label: 'Amount', type: 'range', min: 0.2, max: 3, step: 0.1, default: 1 }],
  setup(api) {
    /** From where the ball touches, away from what it touched. */
    const spray = ({ ball: b }, count, o) => api.fx.burst(b.x - b.nx * b.r, b.y - b.ny * b.r, { count: count * api.settings.amount, dir: Math.atan2(b.ny, b.nx), spread: 2.8, z: b.z, ...o });
    api.on('impact', (e) => {
      if (COLORS[e.mat] && e.speed > 120) spray(e, Math.min(10, e.speed / 40), { color: COLORS[e.mat], speed: 20 + e.speed * 0.2, up: 25, life: 0.22, size: 0.28 });
    });
    api.on('bumper', (e) => spray(e, 12, { color: api.view().skin.palette.accent, speed: 90, up: 50, life: 0.35 }));
    api.on('sling', (e) => spray(e, 8, { color: '#ffffff', speed: 90, up: 30, life: 0.25, size: 0.3 }));
  },
};
