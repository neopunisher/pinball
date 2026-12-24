// Rings of light that run outwards on the playfield from what was just hit.
export default {
  id: 'fx-ripples',
  name: 'Shockwave Ripples',
  kind: 'animation',
  description: 'A ring of light runs out from bumpers, slings, targets, lanes and holes when the ball hits them.',
  setup(api) {
    const ring = (name, color, radius, dur) => api.on(name, (e) => api.fx.ring(e.def.x ?? e.x, e.def.y ?? e.y, { color: color[0] === '#' ? color : api.view().skin.palette[color], radius, dur }));
    ring('bumper', 'accent', 7.5, 0.4);
    ring('sling', 'accent2', 5, 0.3);
    ring('standup', '#ffee66', 4, 0.35);
    ring('drop', 'accent2', 4.5, 0.35);
    ring('rollover', 'accent', 3.5, 0.35);
    ring('kicker', 'accent2', 9, 0.6);
    ring('ramp', '#ffb347', 6, 0.45);
    api.on('jackpot', () => { for (const i of [0, 1, 2]) api.after(i * 0.2, () => api.fx.ring(api.layout.width / 2, api.layout.length * 0.6, { color: '#ffe14a', radius: 30, dur: 0.9, width: 0.05 })); });
  },
};
