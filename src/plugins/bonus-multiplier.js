// Special feature: complete the three top lanes to step the end-of-ball bonus
// multiplier through 2x, 3x, 5x.
const STEPS = [1, 2, 3, 5];
export default {
  id: 'bonus-multiplier',
  name: 'Bonus Multiplier',
  kind: 'feature',
  description: 'Complete the top lanes to raise the end-of-ball bonus multiplier (2x/3x/5x).',
  setup(api) {
    const show = () => {
      const m = api.state.bonusMult;
      api.lamps.set('mult2', m >= 2);
      api.lamps.set('mult3', m >= 3);
      api.lamps.set('mult5', m >= 5);
    };
    api.on('lanes:complete', () => {
      const i = STEPS.indexOf(api.state.bonusMult);
      api.state.bonusMult = STEPS[Math.min(STEPS.length - 1, i + 1)];
      api.hud.message(`BONUS x${api.state.bonusMult}`, 1800, 3);
      api.audio.play('arp', { steps: 5 });
      api.fx.flash('#4af0ff', 220);
      show();
    });
    api.on('ball:end', () => api.after(2.6, show));
    api.on('game:start', show);
    return () => { for (const id of ['mult2', 'mult3', 'mult5']) api.lamps.set(id, false); };
  },
};
