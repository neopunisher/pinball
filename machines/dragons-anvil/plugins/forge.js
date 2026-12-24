// The forge: fires heat the ball, the hammer strikes when it glows. Braziers want a glowing ball, the wind a light one, and the
// hoard gives way to a heavy one. Who steals gold three times gets the dragon's breath, which makes every ball glow at once.
const GRUMBLES = ['WHO TOUCHED MY GOLD?', 'THAT COIN HAD A NAME', 'I COUNTED THEM, YOU KNOW'];
const LIGHT = 0.5; // of steel: what the bellows can lift
export default {
  id: 'forge',
  name: 'The Forge',
  kind: 'feature',
  description: 'The ball glows after two fires, and the hammer forges it. The dragon guards its gold, and its young one takes the ball for a flight.',
  setup(api) {
    const ph = api.physics;
    const own = () => api.own(() => ({ theft: 0, pumped: 0, braziers: [], flight: true, glow: true }));
    const ride = (id) => ph.rides.find((r) => r.def.id === id);
    const say = (text, ms = 1700, pri = 3) => api.hud.message(text, ms, pri);
    const glowing = (b) => b.burn > 0 || b.heat > 0.99;
    let launched = -99;
    let clean = false; // nothing touched since the plunge
    api.fx.smoke({ amount: 0 }); // get it ready, so that the first cloud does not halt the game

    const lamps = () => {
      const o = own();
      const heat = Math.max(0, ...api.ball.all().map((b) => (glowing(b) ? 1 : b.heat || 0)));
      api.lamps.set('heat1', heat > 0.3);
      api.lamps.set('heat2', heat > 0.94);
      for (const id of ['brazL', 'brazR']) api.lamps.set(id, o.braziers.includes(id));
      api.lamps.set('flight', o.flight);
    };
    /** From now on the ball glows, until the hammer has made something of it: that lights the anvil. */
    const kindle = (b) => {
      if (api.game.story || own().glow) return;
      own().glow = true;
      api.emit('glow', { ball: b, x: b.x, y: b.y });
    };
    /** A chapter is over: one that was finished leaves the ball warm, so that a single fire is enough. */
    const cool = (heat) => { for (const b of api.ball.all()) { b.heat = heat; b.burn = 0; } lamps(); };

    api.audio.define('anvil', (a, p) => {
      const k = p.n || 0; // 0 a cold ring, 1 the great blow
      for (const [f, gain, dur] of [[523, 0.2, 1.5], [1408, 0.13, 1.1], [2210, 0.08, 0.7], [3340, 0.05, 0.4]]) a.tone({ f: f * (1 - 0.12 * k), dur: dur * (0.6 + k * 0.7), gain: gain * (0.45 + 0.55 * k), type: 'sine' });
      a.noise({ dur: 0.03, gain: 0.5, type: 'highpass', f: 3000, q: 0.7 });
      if (!k) return;
      a.tone({ f: 88, f2: 34, dur: 0.7, gain: 0.45, type: 'sine' });
      a.noise({ dur: 1.1, gain: 0.35, type: 'lowpass', f: 160, q: 0.8 });
    });
    api.audio.define('bellows', (a) => {
      a.noise({ dur: 0.75, gain: 0.32, type: 'bandpass', f: 320, f2: 900, q: 0.8, a: 0.16 });
      a.noise({ dur: 0.9, gain: 0.16, type: 'bandpass', f: 700, f2: 240, q: 0.9, a: 0.2, t: 0.8 });
    });
    api.audio.define('growl', (a, p) => {
      const k = p.n || 0;
      for (const f of [58, 61.5, 87]) a.tone({ f: f * (1 + 0.15 * k), f2: f * 0.7, dur: 0.9 + k * 0.7, gain: 0.13, type: 'sawtooth', a: 0.12 });
      a.noise({ dur: 0.9 + k, gain: 0.22 + 0.25 * k, type: 'lowpass', f: 260 + 900 * k, q: 1, a: 0.15 });
    });
    api.audio.define('chirp', (a) => { for (const i of [0, 1, 2]) a.tone({ f: 900 + 260 * i, f2: 1500 + 200 * i, dur: 0.11, gain: 0.12, type: 'triangle', t: i * 0.13 }); });
    api.audio.define('wings', (a) => { for (const i of [0, 1, 2, 3]) a.noise({ dur: 0.2, gain: 0.26, type: 'bandpass', f: 420, f2: 160, q: 0.8, t: i * 0.3, a: 0.05 }); });

    api.on('score:before', (e) => { if (e.source !== 'bonus' && api.ball.all().some((b) => b.of === 'gold')) e.points *= 2; }); // gold pays double

    // ---- the fires
    api.on('fire', (e) => {
      if (e.phase === 'touch') {
        api.score.add(500, 'fire', { x: e.x, y: e.y });
        clean = false;
      }
      if (e.phase === 'light' && e.ball) {
        kindle(e.ball);
      }
      api.after(0.05, lamps);
    });

    // ---- the anvil: the hammer falls at once, and the story makes the new metal of it
    api.on('kicker', (e) => {
      if (e.id !== 'anvil' || api.state.tilted) return;
      clean = false;
      const b = e.ball || {};
      const was = api.game.story;
      api.after(0.02, () => {
        const works = glowing(b) || (api.game.story && !was);
        if (api.game.story) own().glow = false;
        api.part('hammer').on({ pose: works ? 'lift' : 'tap', sec: works ? 0.5 : 0.35 });
        api.after(works ? 0.5 : 0.18, () => {
          api.audio.play('anvil', { n: works ? 1 : 0 });
          api.fx.burst(26, 59.6, { color: works ? '#ffc060' : '#c8d4e8', count: works ? 70 : 8, speed: works ? 120 : 50, up: works ? 110 : 40 });
          if (!works) {
            api.score.add(500, 'anvil', { x: 26, y: 61 });
            if (!api.game.story) say('COLD IRON ONLY RINGS  FIRES FIRST', 1500, 2);
            return;
          }
          api.part('hammer').on({ pose: 'strike', sec: 0.45 });
          api.quake(0.9, 0.9);
          api.room({ color: '#ffb060', level: 1.6 }, 0.8);
          api.lights.flash('flAnvil', 0.6);
          api.fx.smoke({ at: [26, 60], amount: 0.2, color: '#e8f0ea', sec: 0.3 });
          api.score.add(5000, 'forge', { x: 26, y: 61 });
        });
      });
    });

    // ---- the dragon and its gold
    const breath = () => {
      api.part('dragon').on({ pose: 'angry', sec: 4 });
      api.audio.play('growl', { n: 1 });
      api.room({ color: '#35d6a4', level: 0.7 }, 4);
      say("DRAGON'S BREATH  EVERYTHING GLOWS", 2200, 4);
      api.after(0.9, () => {
        for (const id of ['fireL', 'fireR']) api.part(id).on();
        for (const b of api.ball.all()) if (!b.held && !b.ride && b.x < 52) { b.heat = 1; b.burn = 16; kindle(b); }
        api.fx.smoke({ at: 'all', amount: 0.5, color: '#c8f0e0', sec: 1 });
        lamps();
      });
    };
    api.on('vari', (e) => {
      if (api.state.tilted) return;
      const o = own();
      o.theft++;
      clean = false;
      api.fx.burst(6, 52, { color: '#ffc23a', count: 6 + (e.notch || 1) * 6, speed: 60, up: 60 + 12 * (e.notch || 1) });
      if (o.theft % 3 === 0) return breath();
      api.part('dragon').on({ pose: 'open', sec: 2 });
      api.audio.play('growl', { n: 0 });
      if (!api.game.story) say(GRUMBLES[o.theft % GRUMBLES.length], 1700, 2);
    });
    api.on('vari:full', () => {
      api.score.add(15000, 'hoard', { x: 7, y: 50 });
      api.quake(0.5, 0.6);
      say('THE HOARD SPILLS OVER');
    });

    // ---- bellows and braziers
    api.on('standup', (e) => {
      const b = e.ball || { matter: {} };
      clean = false;
      if (e.id === 'pedal') {
        api.part('bellows').on({ pose: 'squeeze', sec: 0.7 });
        api.audio.play('bellows');
        api.fx.smoke({ at: [44, 47], dir: 3.9, speed: 90, r: 1.4, z: 1, amount: 0.4, color: '#e8f0ea', sec: 0.7 });
        if (!glowing(b)) b.heat = Math.min(0.9, (b.heat || 0) + 0.45);
        api.score.add(1000, 'bellows', { x: e.x, y: e.y });
        lamps();
        const strong = ++own().pumped % 3 === 0; // the third blow lifts anything
        if (strong && !api.game.story) say('A MIGHTY WIND');
        if (strong || b.matter.density < LIGHT) api.after(0.02, () => { if (b.alive && !b.ride && !b.held) ph.enterRide(b, ride('draught'), 0, 62); }); // otherwise the wind takes only what is light
        return;
      }
      const o = own();
      if (!glowing(b) && b.of !== 'molten' && b.of !== 'star') {
        api.fx.smoke({ at: [e.x, e.y], amount: 0.2, color: '#9fb0c8', sec: 0.3 });
        return;
      }
      if (o.braziers.includes(e.id)) return;
      o.braziers.push(e.id);
      api.part(e.id === 'brazL' ? 'coalL' : 'coalR').on();
      api.score.add(4000, 'brazier', { x: e.x, y: e.y });
      if (o.braziers.length > 1) {
        api.score.add(10000, 'braziers', { x: 26, y: 50 });
        o.flight = true;
        say('BOTH BRAZIERS LIT  FLIGHT READY');
        api.audio.play('chirp');
        api.after(6, () => {
          o.braziers.length = 0;
          for (const id of ['coalL', 'coalR']) api.part(id).off();
          lamps();
        });
      }
      lamps();
    });

    // ---- the nest and the flight
    api.on('kicker', (e) => {
      if (e.id !== 'nest' || api.state.tilted) return;
      const o = own();
      if (clean && api.game.t - launched < 9) {
        api.score.add(20000, 'skillshot', { x: e.x, y: e.y });
        say('SKILL SHOT  INTO THE NEST', 1800, 4);
      }
      clean = false;
      if (!o.flight) { api.score.add(3000, 'nest', { x: e.x, y: e.y }); return; }
      api.audio.play('chirp');
      say('HOLD A FLIPPER', 1500, 3);
      api.after(1.5, () => say('IT DROPS THERE', 1500, 3));
    });
    api.on('eject', (e) => {
      const o = own();
      if (e.id !== 'nest' || !o.flight || api.state.tilted) return;
      o.flight = false;
      lamps();
      if (e.ball) ph.enterRide(e.ball, ride('claws'), 0, 150);
      api.audio.play('wings');
    });
    api.on('ramp', (e) => {
      if (e.phase !== 'exit' || !e.ball) return;
      if (e.id === 'draught') { api.score.add(12000, 'draught', { x: 12, y: 84 }); return; }
      if (e.id !== 'claws') return;
      const held = ph.flippers.find((f) => f.pressed);
      const side = held ? -held.def.dir : Math.random() < 0.5 ? -1 : 1;
      e.ball.vx = side * 62;
      e.ball.vy = -40;
      api.score.add(15000, 'flight', { x: e.x, y: e.y });
      api.audio.play('wings');
    });

    // ---- what goes on by itself
    api.on('chapter', (e) => { if (e.phase !== 'start') cool(e.phase === 'complete' ? 0.55 : 0); });
    api.on('bumper', () => { clean = false; });
    api.on('plunger', (e) => { if (e.phase === 'fire') { launched = api.game.t; clean = true; } });
    api.on('ball:ready', (e) => {
      if (!e.relaunch) own().flight = true;
      api.after(0.1, () => {
        for (const id of own().braziers) api.part(id === 'brazL' ? 'coalL' : 'coalR').on();
        lamps();
      });
    });
    let next = 0;
    api.onFrame(({ t }) => {
      if (own().glow && !api.game.story && api.state.mode === 'play') for (const b of api.ball.all()) b.heat = 1;
      // a big star does not fit into the lanes along the sides: it rolls back to the middle, instead of lying down on their rails
      for (const b of api.ball.all()) if (b.r > 1.6 && !b.held && !b.ride && b.y > 31 && b.y < 47 && Math.abs(b.x - 26) > 18 && b.x < 52 && Math.hypot(b.vx, b.vy) < 9) { b.vx = b.x < 26 ? 48 : -48; b.vy = 50; }
      if (t > next) { next = t + 0.5; lamps(); }
    });
  },
};
