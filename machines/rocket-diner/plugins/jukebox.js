// Rocket Diner's own plugin: the jukebox. Each saucer shot outside a rush plays a tune and pays a tip.
const TUNES = [[0, 2, 4, 5, 4, 2, 0, 4], [4, 4, 5, 7, 7, 5, 4, 2], [0, 4, 7, 4, 0, 4, 7, 9], [7, 5, 4, 2, 0, 2, 4, 0]];
export default {
  id: 'jukebox',
  name: 'Jukebox',
  kind: 'feature',
  description: 'The saucer plays a tune and pays a growing tip.',
  setup(api) {
    const own = () => api.own(() => ({ plays: 0 })); // every player's tips grow by themselves
    api.audio.define('tune', (a, p) => {
      const notes = TUNES[(p.n || 0) % TUNES.length];
      notes.forEach((d, i) => {
        a.tone({ f: a.note(d, 1), type: 'triangle', dur: 0.2, gain: 0.13, t: i * 0.14 });
        if (i % 2 === 0) a.tone({ f: a.note(d, -1), type: 'sawtooth', dur: 0.26, gain: 0.07, t: i * 0.14 });
      });
    });
    api.on('kicker', (e) => {
      if (api.game.story || e.handled || api.state.tilted) return;
      const plays = own().plays++;
      const tip = 2000 + plays * 1000;
      api.physics.holdKicker(e.id, 1.1);
      api.audio.play('tune', { n: plays });
      api.score.add(tip, 'jukebox', { x: e.x, y: e.y });
      api.hud.message('JUKEBOX TIP ' + tip.toLocaleString(), 1500, 2);
      api.lamps.show('chase', { dur: 1.2, hz: 9 });
    });
  },
};
