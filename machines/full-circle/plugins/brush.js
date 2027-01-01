// The painter's eye: it tells a ring around a carp from the others, keeps the gallery of seals that were ringed with this ball,
// pays a second and a third ring that are drawn with one load of ink, moves the paper lanterns and the crane, and says what
// there is to do with the ink the first few times.
const SEALS = ['moon', 'carp1', 'carp2', 'carp3', 'cloud', 'peak'];
const GALLERY = 50000; // every seal of the table ringed with one ball
const AGAIN = 2500; // the second ring of one load, and as much more for each one after it, up to five
const COUNT = ['', '', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
const RED = '#d8402b';
const GOLD = '#c9a24a';
export default {
  id: 'brush',
  name: 'The Painter',
  kind: 'feature',
  description: 'Keeps a gallery of the seals ringed with one ball, pays several rings drawn with one load of ink, and moves the lanterns and the crane.',
  setup(api) {
    const own = () => api.own(() => ({ dips: 0, hung: [] }));
    const swing = [0, 0, 0]; // how much each lantern swings
    let rings = 0; // with this load of ink
    let fly = 0; // the crane: 0 on its stone, 1 in the air
    let up = false;
    const gallery = () => { const { hung } = own(); for (const id of SEALS) api.lamps.set('g:' + id, hung.includes(id)); };

    api.audio.define('hung', (a) => { for (let i = 0; i < 6; i++) a.tone({ type: 'sine', f: a.note(i * 2, 1), dur: 0.5, a: 0.005, gain: 0.08, t: i * 0.08 }); });
    api.audio.define('knot', (a, p) => { for (let i = 0; i < Math.min(5, p.n || 2); i++) a.tone({ type: 'triangle', f: a.note(4 + i, 1), dur: 0.22, gain: 0.07, t: 0.25 + i * 0.07 }); });

    api.on('ink', (e) => {
      if (e.phase === 'load') {
        rings = 0;
        const me = own();
        me.dips += 1;
        if (me.dips <= 3) api.hud.message(me.dips === 1 ? 'THE BALL IS A BRUSH' : 'CROSS YOUR OWN LINE', 1500, 2);
      }
      if (e.phase === 'hit') {
        api.lamps.flash('g:' + e.id, 0.8, 10);
        if (e.id.startsWith('carp')) api.emit('brush', { phase: 'carp', id: e.id, ball: e.ball, x: e.x, y: e.y });
        const me = own();
        if (me.hung.includes(e.id)) return;
        me.hung.push(e.id);
        if (me.hung.length >= SEALS.length) {
          me.hung = [];
          api.score.add(GALLERY, 'gallery', { x: e.x, y: e.y });
          api.hud.message('EVERY SEAL IS YOURS  ' + GALLERY.toLocaleString(), 2400, 4);
          api.audio.play('hung');
          api.lamps.show('sparkle', { dur: 1.6, group: 'gallery' });
          if (!api.game.story) api.room({ color: GOLD, level: 1.3 }, 3);
        }
        gallery();
      }
      if (e.phase === 'ring') {
        rings += 1;
        if (rings > 1) {
          const n = Math.min(6, rings);
          const pay = AGAIN * (n - 1);
          api.score.add(pay, 'one brush', { x: e.x, y: e.y });
          api.hud.message(COUNT[+n] + ' RINGS, ONE BRUSH  ' + pay.toLocaleString(), 1500, 3);
          api.audio.play('knot', { n });
        } else if (!api.game.story) api.hud.message(e.held > 1 ? 'A RING AROUND ' + e.held : 'A RING', 1000, 2);
        if (e.held >= 3) api.room({ color: RED, level: 1.25 }, 1);
      }
      if (e.phase === 'lift') api.hud.message('BRUSH UP', 700, 1);
      if (e.phase === 'down') api.hud.message('BRUSH DOWN', 700, 1);
    });
    api.on('ball:ready', (e) => {
      if (e.relaunch) return;
      rings = 0;
      own().hung = [];
      gallery();
    });

    // the lanterns swing when they are knocked, and the crane rises while its picture is painted
    api.on('bumper', (e) => { const i = ['lampA', 'lampB', 'lampC'].indexOf(e.id); if (i >= 0) swing[+i] = 1; });
    api.on('chapter', (e) => { up = e.phase === 'start' && (e.id === 'crane' || e.id === 'circle'); });
    api.onFrame(({ dt, t }) => {
      for (let i = 0; i < 3; i++) {
        swing[+i] *= Math.exp(-2.6 * dt);
        const lean = 0.22 * swing[+i] * Math.sin(t * 15);
        api.fx.toy('paper' + (i + 1), (piece) => { piece.rotation.z = lean; piece.rotation.x = 0.6 * lean; });
      }
      fly += ((up ? 1 : 0) - fly) * Math.min(1, dt * 0.9);
      const lift = fly * (5.5 + 0.6 * Math.sin(t * 1.7));
      api.fx.toy('crane', (piece) => { piece.position.y = lift; piece.rotation.z = fly * 0.14 * Math.sin(t * 1.7 + 1); });
    });
    return () => { for (const id of SEALS) api.lamps.set('g:' + id, false); };
  },
};
