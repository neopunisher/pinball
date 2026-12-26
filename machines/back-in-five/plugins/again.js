// What happens again. This counts the echoes that are on their way ("3 OF YOU"), makes every shot pay more while there are
// any, hangs the spare keys back on their hooks for an echo to take, makes a show of a paradox, lets the cat make an echo,
// fills the cupboard with lost property, winds the mainspring, puts the doorstop back and moves the hands of the shop clock.
const MORE = 0.5; // each echo on its way adds this much to what a shot pays
const STROKES = 3; // so many strokes, and the cat makes an echo
const RIPE = 6000; // a paradox: for every round the echo had already been. One that is met at once is worth little
const FACE = {"x":26,"y":102.6,"z":8.8,"lean":1.02,"r":3.9};
export default {
  id: 'again',
  name: 'Again',
  kind: 'feature',
  description: 'Counts your echoes, pays more while they run, puts the spare keys back for them, and makes a show of meeting yourself.',
  setup(api) {
    const { game, lamps } = api;
    const PAID = new Set(['bumper', 'standup', 'drop', 'bank', 'ramp', 'spinner', 'saucer', 'bash', 'lane', 'lanes']);
    const HUES = ['#9fe8ff', '#ff9ad0', '#ffd76a'];
    const own = () => api.own(() => ({ strokes: 0, banks: 0, parties: 0, met: 0 }));
    const watch = () => api.part('watch').state;
    const echoes = () => { const it = watch(); return it && it.echoes ? it.echoes.length : 0; };
    let both = false; // the balls out of the cupboard are in play
    let open = false; // it is opening time
    let wedged = false; // the price tags have put the doorstop back with this ball
    const tags = new Set(); // the price tags hit with this ball
    api.fx.smoke({ amount: 0 }); // so that nothing halts at the first paradox

    api.audio.define('ding', (a) => { a.bell({ f: a.note(4, 2), gain: 0.16, dur: 1.3 }); a.noise({ f: 5200, q: 3, dur: 0.02, gain: 0.25 }); });
    api.audio.define('meow', (a) => {
      a.tone({ type: 'sawtooth', f: 560, f2: 900, dur: 0.16, gain: 0.06, a: 0.03 });
      a.tone({ type: 'sawtooth', f: 900, f2: 470, dur: 0.34, gain: 0.06, t: 0.15 });
    });
    api.audio.define('again', (a, p) => { for (let i = 0; i <= (p.n || 1); i++) for (const [k, n] of [0, 2, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + 2 * i, 1), dur: 0.5, gain: 0.07 / (1 + i), t: 0.5 + i * 0.22 + k * 0.05 }); });
    api.audio.define('paradox', (a, p) => {
      for (const [i, n] of [7, 4, 2, 0, 2, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), f2: a.note(n, 1) * 1.03, dur: 0.3, gain: 0.09, t: i * 0.07 });
      for (const [i, n] of [0, 2, 4, 7, 4, 2, 0].entries()) a.tone({ type: 'sine', f: a.note(n, 2), dur: 0.3, gain: 0.07, t: i * 0.07 });
      if (p.n) a.noise({ f: 300, f2: 6000, q: 2, dur: 0.6, a: 0.4, gain: 0.2 });
    });
    api.audio.define('cuckoo', (a) => { for (const [i, n] of [4, 2, 4, 2].entries()) a.tone({ type: 'sine', f: a.note(n, 1), dur: 0.2, gain: 0.12, t: i * 0.26, a: 0.02 }); });
    api.audio.define('keys', (a) => { for (let i = 0; i < 5; i++) a.ring({ f: 2400 + i * 310, gain: 0.05, dur: 0.25, t: i * 0.045 }); });
    api.audio.define('wind', (a) => { for (let i = 0; i < 9; i++) a.noise({ f: 1700 + i * 140, q: 6, dur: 0.02, gain: 0.16, t: i * 0.06 }); a.bell({ f: a.note(0, 2), gain: 0.1, dur: 0.9, t: 0.56 }); });
    api.audio.define('found', (a) => { for (const [i, n] of [0, 2, 4, 7, 9].entries()) a.bell({ f: a.note(n, 1), gain: 0.12, dur: 1.2, t: i * 0.11 }); });

    const scene = () => api.audio.scene(both || open ? 'multi' : null);
    /** The lamps over the watch: one for every echo that is on its way. */
    const paint = () => {
      const n = echoes();
      for (let i = 1; i <= 3; i++) { if (i <= n) lamps.pulse('you' + i, 1.5); else lamps.set('you' + i, false); }
    };

    /** The keys an echo took are hung back on their hooks, so that it can take them again. */
    const rehang = (echo) => {
      if (!echo || !echo.events) return;
      let up = 0;
      for (const v of echo.events) {
        if (v.name !== 'drop') continue;
        const d = api.physics.drops.find((o) => o.def.id === v.id);
        if (!d || !d.down) continue;
        api.physics.raise(d);
        if (!d.down) up++;
      }
      if (!up) return;
      api.physics.drops.forEach((d, i) => lamps.set('dropA' + (i + 1), d.down));
      api.audio.play('keys');
    };

    /** The ball has met its own echo, which ends the echo. The longer that one had been about, the more this is worth. */
    const paradox = (e) => {
      const me = own();
      const it = watch();
      const rounds = e.echo && it ? Math.max(0, it.cfg.loops - e.echo.left) : 0; // the rounds it had made
      me.met++;
      api.fx.ring(e.x, e.y, { color: '#ffffff', radius: 9 + 6 * rounds, dur: 0.9 });
      api.fx.burst(e.x, e.y, { color: HUES[0], count: 16 + 14 * rounds, speed: 80, up: 70 });
      api.fx.popup(e.x, e.y, 'PARADOX', { color: HUES[2], size: 3 + rounds, dur: 1.2 });
      api.audio.play('paradox', { n: rounds });
      if (!rounds) { api.hud.message('PARADOX  TOO SOON', 1100, 2); return; }
      api.score.add(RIPE * rounds, 'paradox', { x: e.x, y: e.y });
      api.hud.message('PARADOX  YOU MET YOURSELF', 1700, 5);
      api.slow(0.35, 0.9);
      api.fx.flash('#f3ecff', 240);
      api.fx.shake(0.6 * rounds);
      api.fx.burst(e.x, e.y, { color: HUES[1], count: 30, speed: 60, up: 110 });
      lamps.show('radial', { x: e.x, y: e.y, dur: 1.2 });
      api.lights.flash('all', 0.8);
      if (rounds > 1) { // in its last round: that winds the mainspring
        api.part('spring').on();
        api.after(1.5, () => api.hud.message('THE MAINSPRING IS WOUND', 1500, 3));
      }
      if (game.story) return; // a minute has its own light
      api.room({ color: '#b48bff', level: 0.35, strobe: 2.5, haze: 0.5 }, 0.2);
      api.after(1.6, () => { if (!game.story) api.room(null, 1.5); });
    };

    api.on('echo', (e) => {
      if (api.state.tilted) return;
      const n = echoes();
      if (e.phase === 'start') {
        rehang(e.echo);
        api.hud.message(n > 1 ? (n + 1) + ' OF YOU' : 'THERE YOU GO AGAIN', 1500, 3);
        api.audio.play('again', { n });
        api.fx.ring(e.x, e.y, { color: HUES[(n + 2) % 3], radius: 12, dur: 0.9 });
        if (both) api.score.add(10000, 'found', { x: e.x, y: e.y });
      } else if (e.phase === 'loop') rehang(e.echo);
      else if (e.phase === 'meet') paradox(e);
      else if (e.phase === 'end' && !n && !game.story) api.hud.message('ONLY ONE OF YOU NOW', 1100, 1);
      paint();
    });
    // while there is more than one of you, everything is worth more
    api.on('score:before', (ev) => {
      const n = echoes();
      if (n && PAID.has(ev.source)) ev.points = Math.round((ev.points * (1 + MORE * n)) / 10) * 10;
    });

    // the cat: stroke her three times and, meanwhile, you did it all again. The bell just rings
    api.on('bash', (e) => {
      if (api.state.tilted) return;
      if (e.id === 'bell') { api.audio.play('ding'); return; }
      if (e.id !== 'cat' || e.echo) return; // the echo of a stroke is no stroke
      const me = own();
      api.audio.play('meow');
      me.strokes++;
      if (me.strokes < STROKES) { api.hud.message('MEANWHILE  ' + me.strokes + ' OF ' + STROKES, 1000, 2); return; }
      me.strokes = 0;
      const it = watch();
      const lit = !it || it.on;
      api.part('watch').on({ echo: true });
      if (!lit) api.part('watch').off(); // a stopped watch stays stopped: she knows another way
      api.hud.message('MEANWHILE  YOU DID IT AGAIN', 1700, 3);
    });
    api.on('kicker', (e) => {
      if (e.id !== 'counter') return;
      api.audio.play('ding');
      api.part('clock').on({ pose: 'ring', sec: 1.2 });
    });

    // two sets of the spare keys unlock the cupboard; when it is full, everything that was lost comes back at once
    api.on('bank:complete', () => {
      const it = api.part('cupboard').state;
      if (api.state.tilted || !it || it.on || both) return;
      const me = own();
      me.banks++;
      if (me.banks < me.parties + 2) { api.hud.message('ONE MORE SET OF KEYS', 1500, 2); return; } // two sets the first time, and one more every time after
      me.banks = 0;
      api.part('cupboard').on();
      api.audio.play('wind');
      api.hud.message('THE CUPBOARD IS UNLOCKED', 1800, 3);
    });
    api.on('lock', (e) => {
      if (e.phase !== 'keep') return;
      const it = api.part('cupboard').state;
      api.part('cupboard').off();
      if (!it || e.n < it.cfg.size) { api.hud.message('LOST PROPERTY  ' + e.n + ' OF ' + (it ? it.cfg.size : 2), 1800, 3); return; }
      own().parties++;
      both = true;
      api.part('cupboard').off({ release: true });
      api.part('watch').on();
      api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 6);
      api.hud.message('LOST AND FOUND  ' + it.cfg.size + ' BALLS', 2400, 5);
      api.audio.play('found');
      api.lights.flash('all', 0.9);
      api.fx.shake(1.2);
      scene();
    });
    api.on('ball:lost', (e) => { if (both && e.remaining <= 1) { both = false; scene(); } });
    api.on('ball:end', () => { both = false; scene(); });

    // both price tags put the doorstop back, once a ball
    api.on('ball:ready', (e) => { if (!e.relaunch) { tags.clear(); wedged = false; } paint(); });
    api.on('standup', (e) => {
      if (api.state.tilted || e.echo || wedged || !e.id) return;
      tags.add(e.id);
      const stop = api.part('doorstop').state;
      if (tags.size < 2 || !stop || stop.on) return;
      wedged = true;
      api.part('doorstop').on();
      api.hud.message('THE DOORSTOP IS BACK', 1500, 3);
    });
    api.on('clock', (e) => { if (e.phase === 'back') api.hud.message('NOT SO FAST  BACK YOU COME', 1600, 4); });
    api.on('chapter', (e) => {
      if (e.id !== 'open') return;
      open = e.phase === 'start';
      scene();
    });
    api.on('game:start', () => { both = open = false; paint(); });

    // ---- the hands of the shop clock. A minute runs backwards on it, from five to nothing, and nothing is five again
    const T = api.THREE;
    const flatMat = (color) => new T.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.5 });
    /** A group on the table in which x goes to the right, y up the table and z up in the air. */
    const flat = (x, y, z) => {
      const g = api.addObject(new T.Group());
      g.position.copy(api.pos(x, y, z));
      g.rotation.x = -Math.PI / 2;
      return g;
    };
    const face = new T.Group();
    face.rotation.x = FACE.lean;
    flat(FACE.x, FACE.y, FACE.z).add(face);
    const hand = (len, wide, z, color) => {
      const s = new T.Shape();
      s.moveTo(-wide * 0.5, -0.5); s.lineTo(wide * 0.5, -0.5); s.lineTo(wide, len * 0.6); s.lineTo(0, len); s.lineTo(-wide, len * 0.6); s.closePath();
      const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), flatMat(color));
      m.position.z = z;
      face.add(m);
      return m;
    };
    const long = hand(FACE.r * 0.84, 0.17, 0.2, '#15122a');
    const short = hand(FACE.r * 0.5, 0.2, 0.28, '#a5142c');
    const cap = new T.Mesh(new T.SphereGeometry(0.24, 14, 8), flatMat('#e2ac4c'));
    cap.position.z = 0.34;
    face.add(cap);
    let turn = 0; // of the long hand, backwards
    api.onFrame(({ dt, t }) => {
      const { story } = game;
      const run = story && story.timeTotal ? 1 - story.timeLeft / story.timeTotal : 0.04 * Math.sin(t * 0.8);
      turn += (run - turn) * Math.min(1, dt * 5);
      long.rotation.z = turn * Math.PI * 2;
      short.rotation.z = -t * (open ? 6 : 0.9); // the short one keeps another time altogether
    });
  },
};
