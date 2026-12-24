// Special feature: LIT SPINNER. An inlane hands the ball to a flipper and lights the spinner for a few seconds, so there
// is something to aim at right away. A lit spinner pays five times as much for every turn.
export default {
  id: 'lit-spinner',
  name: 'Lit spinner',
  kind: 'feature',
  description: 'A ball in an inlane lights the spinner for a few seconds. Lit, it pays five times as much for every turn.',
  settings: [{ key: 'time', label: 'Stays lit (s)', type: 'range', min: 4, max: 20, step: 1, default: 9 }],
  setup(api) {
    const lamps = api.layout.spinners.map((s) => s.lamp).filter(Boolean);
    let until = -1; // when it goes out; -1: it is not lit
    const out = () => {
      if (until < 0) return;
      until = -1;
      for (const id of lamps) api.lamps.set(id, false);
    };
    api.on('rollover', (e) => {
      if (e.def.kind !== 'inlane' || api.state.mode !== 'play' || api.state.tilted || !api.layout.spinners.length) return;
      until = api.game.t + api.settings.time;
      for (const id of lamps) api.lamps.blink(id, 4);
    });
    api.on('spinner', (e) => {
      if (until < 0) return;
      until = Math.max(until, api.game.t + 0.6); // it does not go out while it turns
      api.score.add(4 * (e.def.points ?? 20), 'spinner');
      api.audio.play('bell', { note: 4, oct: 1, gain: 0.07, minGap: 0.05 });
    });
    api.onFrame(() => { if (until >= 0 && api.game.t > until) out(); });
    api.on('ball:end', out);
    api.on('game:start', out);
    api.on('tilt', out);
    return out;
  },
};
