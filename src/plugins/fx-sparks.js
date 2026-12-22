// Animation: sparks fly off wherever the ball hits something. Count and speed come
// from the impact speed reported by the physics, colour from the surface material.
const COLORS = { metal: '#bfe8ff', wood: '#ffb15a', rubber: '#ff6a9a', plastic: '#ffffff', glass: '#aaf' };
export default {
  id: 'fx-sparks',
  name: 'Impact Sparks',
  kind: 'animation',
  description: 'Physics-driven sparks: harder hits throw more, faster particles.',
  settings: [{ key: 'amount', label: 'Amount', type: 'range', min: 0.2, max: 3, step: 0.1, default: 1 }],
  setup(api) {
    const amt = () => api.settings.amount;
    api.on('impact', (e) => {
      if (e.speed < 70) return;
      const n = Math.min(40, Math.floor((e.speed / 30) * amt()));
      const ang = Math.atan2(e.ball.vy, e.ball.vx) + Math.PI;
      api.fx.burst(e.x, e.y, { color: COLORS[e.mat] || '#fff', count: n, speed: 25 + e.speed * 0.25, up: 20, life: 0.45, size: 0.35, spread: 2.4, dir: ang });
    });
    api.on('bumper', (e) => api.fx.burst(e.x, e.y, { color: api.view().skin.palette.accent, count: Math.floor(26 * amt()), speed: 80, up: 40 }));
    api.on('sling', (e) => api.fx.burst(e.x, e.y, { color: '#ffffff', count: Math.floor(18 * amt()), speed: 90, up: 30, dir: Math.atan2(e.ball.vy, e.ball.vx), spread: 1.6 }));
    api.on('flipper', (e) => {
      if (e.dir !== 'up') return;
      const d = e.flipper.def;
      api.fx.burst(d.x + Math.cos(e.flipper.theta) * d.len, d.y + Math.sin(e.flipper.theta) * d.len, { color: '#ffd9a0', count: Math.floor(6 * amt()), speed: 30, life: 0.3, size: 0.3 });
    });
  },
};
