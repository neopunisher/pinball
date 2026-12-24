// County Fair's own plugin: the moles, the ribbons, the brass ring, and everything that turns.
const MOLES = ['mole1', 'mole2', 'mole3'];
export default {
  id: 'fair',
  name: 'The Fairground',
  kind: 'feature',
  description: 'Moles pop up all evening. Three ribbons double the end bonus, all five are worth an extra ball. Every fifth ride on the carousel catches the brass ring.',
  setup(api) {
    const own = () => api.own(() => ({ ribbons: 0, rides: 0, ring: 2000, due: 0 }));
    const rnd = () => api.physics.rand();
    let whack = false;
    let wait = 3;
    let last = -1;
    // ---- rules
    const double = () => {
      if (own().ribbons < 3 || api.state.bonusMult > 1) return;
      api.state.bonusMult = 2;
      api.lamps.set('mult2', true);
    };
    const brass = () => { if (own().rides % 5 === 4) api.lamps.blink('brass', 4); else api.lamps.set('brass', false); };
    api.on('chapter', (e) => {
      whack = e.id === 'moles' && e.phase === 'start';
      if (whack) wait = 0;
      if (e.phase !== 'complete' || e.id === 'best') return;
      const n = ++own().ribbons;
      api.audio.play('ribbon');
      if (n === 3) {
        double();
        api.after(2.9, () => api.hud.message('THREE RIBBONS  DOUBLE BONUS', 2200, 4));
      }
      if (n === 5) api.after(2.9, () => api.ball.extra());
    });
    api.on('ball:ready', () => { double(); brass(); });
    api.on('player', () => { whack = false; });
    api.on('disc', (e) => {
      push = 5;
      const me = own();
      if (api.state.tilted || api.game.t < me.due) return; // a ball that dances round the bumper is on one ride
      me.due = api.game.t + 2;
      api.score.bonus(100);
      if (++me.rides % 5 === 0) {
        api.score.add(me.ring, 'brass ring', { x: e.x, y: e.y });
        api.hud.message('BRASS RING  ' + me.ring.toLocaleString(), 1800, 3);
        api.audio.play('ribbon');
        api.lamps.show('sparkle', { dur: 0.9 });
        me.ring = Math.min(5000, me.ring + 500);
      }
      brass();
    });
    // the moles come up one at a time, and in the chapter as fast as they can
    api.onFrame(({ dt }) => {
      if (api.state.mode !== 'play' || api.state.tilted || (wait -= dt) > 0) return;
      const down = MOLES.filter((id, i) => i !== last && !api.part(id).state.up);
      wait = whack ? 0.9 : 5 + 4 * rnd();
      if (down.length < (whack ? 1 : 2)) return;
      const id = down[Math.floor(rnd() * down.length)];
      last = MOLES.indexOf(id);
      api.part(id).on({ secs: whack ? 7 : 5 });
    });
    // ---- what turns and moves
    let push = 0;
    let ride = 0;
    let wheel = 0;
    let luck = 0;
    let puck = 0;
    let up = 0;
    api.on('roto', () => { luck = 16; });
    api.on('captive', (e) => { up = Math.max(up, Math.min(17, e.speed * 0.1)); });
    api.on('captive:target', () => { up = 28; api.audio.play('gong'); });
    api.on('gallery', () => api.audio.play('quack'));
    api.on('popup', (e) => { if (e.phase === 'hit') api.audio.play('squeak'); });
    api.onFrame(({ dt, t }) => {
      ride += push * dt;
      push *= Math.exp(-0.7 * dt);
      api.fx.toy('carousel', (c) => { c.rotation.y = ride; });
      const a = t * 0.22;
      api.fx.toy('ferris', (c) => { c.rotation.z = a; });
      for (let i = 0; i < 8; i++) {
        const w = a + (i * Math.PI) / 4;
        api.fx.toy('cabin' + (i + 1), (c) => { c.position.set(3.7 * Math.cos(w), 3.7 * Math.sin(w), 0); c.rotation.z = 0.12 * Math.sin(t * 1.7 + i); });
      }
      wheel -= luck * dt;
      luck *= Math.exp(-1.1 * dt);
      api.fx.toy('fortune', (c) => { c.rotation.x = -0.6; c.rotation.z = wheel; });
      puck = Math.max(0, Math.min(4.3, puck + up * dt));
      up = puck > 0 || up > 0 ? up - 42 * dt : 0;
      if (puck === 0 && up < 0) up = 0;
      api.fx.toy('puck', (c) => { c.position.y = puck; });
      MOLES.forEach((id, i) => {
        const z = api.part(id).state?.z || 0;
        api.fx.toy('digger' + (i + 1), (c) => { c.position.y = z > 0.02 ? 7 - 3.4 + 6 * z : 0; c.rotation.y = 0.25 * Math.sin(t * 5 + i); });
      });
    });
    // ---- voices
    api.audio.define('gong', (a) => {
      a.bell({ f: 1180, dur: 1.6, gain: 0.22 });
      a.tone({ f: a.note(9, 1), dur: 0.9, gain: 0.12, type: 'sine' });
    });
    api.audio.define('quack', (a) => {
      a.tone({ f: 480, f2: 330, dur: 0.11, gain: 0.1, type: 'sawtooth' });
      a.ring({ f: 2300, dur: 0.18, gain: 0.12 });
    });
    api.audio.define('squeak', (a) => a.tone({ f: 620, f2: 1250, dur: 0.12, gain: 0.14, type: 'triangle' }));
    api.audio.define('ribbon', (a) => [1, 3, 5, 8, 5, 8].forEach((n, i) => a.tone({ f: a.note(n - 1, 1), dur: 0.3, gain: 0.13, type: 'triangle', t: i * 0.1 })));
    api.audio.define('rocket', (a) => {
      a.tone({ f: 420, f2: 1500, dur: 0.5, gain: 0.05, type: 'sine' });
      a.noise({ dur: 0.5, gain: 0.3, type: 'lowpass', f: 900, f2: 120, t: 0.5 });
      a.noise({ dur: 0.7, gain: 0.08, type: 'highpass', f: 4000, t: 0.55 });
    });
    return () => {
      for (const id of MOLES) api.part(id).off();
      api.lamps.set('brass', false);
      ['digger1', 'digger2', 'digger3'].forEach((id) => api.fx.toy(id, (c) => { c.position.y = 0; }));
    };
  },
};
