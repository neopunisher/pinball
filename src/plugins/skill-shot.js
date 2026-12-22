// Special feature: SKILL SHOT. One top lane blinks after you serve; plunge the ball
// into exactly that lane for a big bonus.
export default {
  id: 'skill-shot',
  name: 'Skill Shot',
  kind: 'feature',
  description: 'Plunge the ball into the blinking top lane for 25,000.',
  setup(api) {
    const { lamps, layout } = api;
    const lanes = layout.rollovers.filter((r) => r.kind === 'toplane');
    let target = null;
    let until = 0;
    const clear = () => {
      if (target) lamps.set(target.lamp, false);
      target = null;
    };
    api.on('ball:ready', () => {
      if (api.state.mode === 'attract') return;
      clear();
      target = lanes[Math.floor(Math.random() * lanes.length)];
      lamps.blink(target.lamp, 5);
    });
    api.on('ball:launch', () => { until = api.game.t + 7; });
    api.on('rollover', (ev) => {
      if (!target || ev.def.kind !== 'toplane') return;
      if (api.game.t < until && ev.def.id === target.id) {
        api.score.add(25000, 'skillshot', { x: ev.x, y: ev.y });
        api.hud.message('SKILL SHOT!', 2000, 4);
        api.audio.play('jackpot');
        api.fx.burst(ev.x, ev.y, { color: '#ffd24a', count: 50, speed: 90 });
      }
      clear();
    });
    api.on('bumper', () => { if (api.game.t > until) clear(); });
    api.on('ball:end', clear);
    return clear;
  },
};
