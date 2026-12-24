// Special feature: SKILL SHOT. One top lane blinks after you serve; plunge the ball into exactly that lane for a big
// bonus. A table can say what each lane is worth, as some are harder to hit, and leave out those a plunge cannot reach:
// "game": { "skill": { "top1": 5000, "top2": 25000 } }
export default {
  id: 'skill-shot',
  name: 'Skill Shot',
  kind: 'feature',
  description: 'Plunge the ball into the blinking top lane for a bonus.',
  setup(api) {
    const { lamps } = api;
    const worth = api.game.config.skill || Object.fromEntries(api.game.topLanes.map((r) => [r.id, 25000]));
    const lanes = api.game.topLanes.filter((r) => worth[r.id]);
    let target = null;
    let until = 0;
    const clear = () => {
      if (!target) return;
      lamps.set(target.lamp, false);
      target = null;
      api.game.paintLanes(); // it may be a lane that is made already
    };
    api.on('ball:ready', (e) => {
      clear();
      if (api.state.mode === 'attract' || e.relaunch || e.others || !lanes.length) return;
      target = lanes[Math.floor(Math.random() * lanes.length)];
      lamps.blink(target.lamp, 5);
    });
    api.on('ball:launch', () => { until = api.game.t + 7; });
    api.on('rollover', (ev) => {
      if (!target || ev.def.kind !== 'toplane') return;
      if (api.game.t < until && ev.def.id === target.id) {
        const pts = api.score.add(worth[target.id], 'skillshot', { x: ev.x, y: ev.y });
        api.hud.message('SKILL SHOT  ' + pts.toLocaleString(), 2000, 4);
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
