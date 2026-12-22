// Animation: expanding light rings on the playfield when things get hit.
export default {
  id: 'fx-ripples',
  name: 'Shockwave Ripples',
  kind: 'animation',
  description: 'Rings of light ripple across the playfield from bumpers, slings, targets and the saucer.',
  setup(api) {
    const pal = () => api.view().skin.palette;
    api.on('bumper', (e) => api.fx.ring(e.def.x, e.def.y, { color: pal().accent, radius: 11, dur: 0.6 }));
    api.on('sling', (e) => api.fx.ring(e.x, e.y, { color: pal().accent2, radius: 6, dur: 0.45 }));
    api.on('standup', (e) => api.fx.ring(e.x, e.y, { color: '#ffee66', radius: 5, dur: 0.5 }));
    api.on('drop', (e) => api.fx.ring(e.x, e.y, { color: pal().accent2, radius: 6, dur: 0.5 }));
    api.on('rollover', (e) => api.fx.ring(e.x, e.y, { color: pal().accent, radius: 4, dur: 0.5 }));
    api.on('kicker', (e) => { api.fx.ring(e.x, e.y, { color: pal().accent2, radius: 14, dur: 0.9 }); api.fx.ring(e.x, e.y, { color: pal().accent, radius: 8, dur: 0.6 }); });
    api.on('ramp', (e) => api.fx.ring(e.x, e.y, { color: '#ffb347', radius: 8, dur: 0.6 }));
    api.on('jackpot', () => { for (let i = 0; i < 4; i++) api.after(i * 0.15, () => api.fx.ring(26, 60, { color: '#ffe14a', radius: 40, dur: 1.1 })); });
  },
};
