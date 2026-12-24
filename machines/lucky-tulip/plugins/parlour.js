// Lucky Tulip's own plugin: the skill shot, the reach, the Tulip Rush, the counter for balls won, and what moves.
const TULIPS = new Map([['tulL', 'aimL'], ['tulC', 'aimC'], ['tulR', 'aimR']]); // and the lamp below each
const USUAL = 0.11;
const COUNT = 3;
const FULL = 400; // so many balls won fill the glass pipe
export default {
  id: 'parlour',
  name: 'The Parlour',
  kind: 'feature',
  description: 'Land the plunge in the lit tulip. Three alike opens the trapdoor for the Tulip Rush, and every ball won counts at the end.',
  setup(api) {
    const { lamps, hud, audio } = api;
    const own = () => api.own(() => ({ won: 0, paid: 0, skill: 0 }));
    const bamboo = () => api.part('bamboo').state;
    const money = (n) => n.toLocaleString();
    const say = (text, ms = 2000, pri = 4) => hud.message(text, ms, pri);
    const save = (sec) => { api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + sec); };
    // ---- balls won: three from a shut tulip, ten from an open one, and so on. At the end of the ball they are changed for points
    let shine = 0;
    const win = (n, why) => {
      const me = own();
      const before = me.won;
      me.won += n;
      shine = 1;
      api.score.bonus(n * 50);
      if (why) say(why + '  BALLS WON  ' + me.won, 1500, 2);
      if (Math.floor(me.won / 100) > Math.floor(before / 100)) {
        audio.play('pour');
        api.score.add(10000, 'hundred balls');
        say(Math.floor(me.won / 100) * 100 + ' BALLS WON  10,000', 2200, 4);
      }
    };
    // ---- the skill shot: one of the three tulips is lit and open, and how far the plunger is pulled decides where the ball comes down
    let aim = null;
    let until = 0;
    const noAim = () => {
      if (!aim) return;
      lamps.set(TULIPS.get(aim), false);
      if (own().shut) api.part(aim).off();
      aim = null;
    };
    api.on('ball:ready', (e) => {
      noAim();
      if (api.state.mode === 'attract' || e.relaunch || e.others) return;
      aim = [...TULIPS.keys()].at(Math.floor(api.physics.rand() * 3));
      until = Infinity;
      lamps.blink(TULIPS.get(aim), 3);
      own().shut = !api.part(aim).state.on; // it stands open for this shot, and shuts again if nobody comes
      if (own().shut) api.part(aim).on();
    });
    api.on('ball:launch', () => { if (aim) until = api.game.t + 9; });
    api.on('tulip', (e) => {
      if (aim && e.id === aim) own().shut = false;
      if (aim && e.id === aim && api.game.t < until) {
        const pts = 10000 + 5000 * Math.min(3, own().skill++);
        api.score.add(pts, 'skillshot', { x: e.x, y: e.y });
        say('SKILL SHOT  ' + money(pts), 2200, 5);
        audio.play('jackpot');
        api.fx.burst(e.x, e.y, { color: '#ffb0c0', count: 40, speed: 80 });
        api.part('reels').on({ spin: 1 });
      }
      noAim();
      win(e.open ? 10 : 3, e.open ? 'OPEN TULIP' : null);
    });
    // ---- the start hole and the cruun outside of a rush
    let rush = 0; // which round is on
    let rounds = 0;
    let last = 0; // until when the cruun can save the rush
    let quiet = false;
    const usual = () => api.part('reels').on({ win: USUAL });
    api.on('kicker', (e) => { if (e.id === 'start') win(3); });
    api.on('bowl', (e) => {
      if (e.phase !== 'drop') return;
      if (e.hole !== 'win') { win(1); return; }
      win(20);
      audio.play('jackpot');
      if (last) { more(); return; }
      for (const id of TULIPS.keys()) api.part(id).on();
      api.part('reels').on({ win: 0.22, spin: 1 });
      say('THE GOLDEN HOLE  TULIPS OPEN, A LUCKY SPIN', 2600, 4);
    });
    // two alike: the parlour holds its breath
    const hush = (on) => {
      if (quiet === on) return;
      quiet = on;
      api.lights.gi(on ? 0.4 : 1, on ? '#ff8aa0' : null);
    };
    let beat = 0;
    api.on('reels:reach', () => { hush(true); beat = 0; say('REACH!', 2600, 4); });
    api.on('reels:miss', () => { hush(false); usual(); });
    // ---- the Tulip Rush
    const open = () => {
      say('ROUND ' + rush + ' OF ' + rounds + '  FILL THE TRAPDOOR', 2200, 4);
      api.part('door').on({ sec: 18, count: COUNT });
    };
    const over = () => {
      rush = 0;
      last = 0;
      rest(false);
      lamps.set('golden', false);
      audio.scene(null);
      api.room(null);
    };
    const more = () => {
      last = 0;
      lamps.set('golden', false);
      rounds = Math.min(9, Math.max(rounds, rush) + 1);
      rush++;
      say('THE RUSH GOES ON', 1600, 5);
      save(6);
      api.after(1.4, () => { if (rush) open(); });
    };
    api.on('reels:win', (e) => {
      hush(false);
      usual();
      win(15);
      api.fx.flash('#ffd0a0', 500);
      if (rush) { rounds = Math.min(9, rounds + 1); say('ONE MORE ROUND', 1800, 5); return; }
      rush = 1;
      rounds = e.face === '7' ? 5 : 3;
      say('TULIP RUSH  ' + rounds + ' ROUNDS', 2600, 5);
      audio.play('fanfare');
      audio.scene('multi');
      api.room({ color: '#ff5a78', level: 0.85, sweep: 0.3 });
      lamps.show('sparkle', { dur: 1.6 });
      save(8);
      // the bamboo pours out what it has collected, or there is one more
      if (bamboo().queue.length) api.part('bamboo').on({ tip: true }); else api.ball.serve(1);
      api.after(1.6, () => { if (rush) open(); });
    });
    api.on('trapdoor', (e) => {
      const pts = 3000 * rush;
      if (pts) api.score.add(pts, 'rush', { x: 26, y: 32 });
      win(5);
      audio.play('count', { n: e.got });
    });
    api.on('trapdoor:shut', (e) => {
      if (!rush) return;
      if (e.got >= COUNT && rush >= rounds) {
        api.score.add(100000, 'grand rush');
        say('ALL ROUNDS FULL  100,000', 3000, 5);
        audio.play('fanfare');
        win(50);
        over();
      } else if (e.got >= COUNT) {
        const pts = 15000 * rush;
        api.score.add(pts, 'rush');
        say('ROUND ' + rush + ' FULL  ' + money(pts), 1300, 5);
        rush++;
        api.after(1.4, () => { if (rush) open(); });
      } else {
        last = api.game.t + 15;
        lamps.blink('golden', 3);
        say('LAST CHANCE  THE GOLDEN HOLE IN THE CRUUN', 2600, 5);
      }
    });
    // ---- the bamboo: three balls, and it tips over by itself
    api.on('tipper', (e) => {
      if (e.phase === 'in') win(5);
      if (e.phase !== 'tip') return;
      rest(true);
      save(5);
      audio.play('pour');
      if (!rush) say('THE BAMBOO TIPS', 2000, 4);
    });
    // after that the gardener lets it rest: it hands balls back until a rush is over or the garden chapter begins. If it kept
    // on collecting while several balls are in play, the machine would go on serving new ones
    const rest = (on) => {
      if (!!own().rest === on) return;
      own().rest = on;
      if (on) api.after(3, () => { if (own().rest) api.part('bamboo').off(); });
      else wake();
    };
    // not while a ball is on its way through it: that one would stay in there, and nobody would miss it
    const wake = () => {
      if (own().rest) return;
      if (bamboo().queue.length && !bamboo().on) api.after(0.5, wake); else api.part('bamboo').on();
    };
    api.on('chapter', (e) => { if (e.id === 'bamboo' && e.phase === 'start') rest(false); });
    const reset = () => {
      noAim();
      hush(false);
      if (rush) { api.part('door').off(); over(); }
    };
    api.on('ball:end', reset);
    api.on('tilt', reset);
    api.on('player', reset);
    api.on('game:start', reset);
    api.onFrame(({ dt }) => {
      if (aim && api.game.t > until) noAim();
      if (last && api.game.t > last) { say('RUSH OVER  BALLS WON  ' + own().won, 2200, 4); over(); }
      if (quiet && (beat -= dt) < 0) { beat = 0.8; audio.play('heart'); }
      shine = Math.max(0, shine - 1.2 * dt);
      paw += dt * (2 + 9 * shine);
      api.fx.toy('paw', (c) => { c.rotation.x = 0.28 + 0.34 * Math.sin(paw); });
      const top = Math.min(1, own().won / FULL) * 7.4;
      heap += (top - heap) * Math.min(1, 2 * dt);
      api.fx.toy('heap', (c) => { c.position.y = heap; });
      if (ride > 0) ride = Math.min(1, ride + dt / 4.5); // over the bridge, and next time back
      const way = ride * ride * (3 - 2 * ride);
      api.fx.toy('railcar', (c) => { c.position.x = 27 * (east ? way : 1 - way); });
      if (ride === 1) { ride = 0; east = !east; }
    });
    // ---- what moves: the cat's paw, the pipe of balls won, the railcar
    let paw = 0;
    let heap = 0;
    let ride = 0;
    let east = true;
    api.on('rollover', (e) => {
      if (e.def?.id !== 'express') return;
      if (!ride) ride = 0.001;
      audio.play('horn');
    });
    // ---- voices
    audio.define('horn', (a) => [3, 1].forEach((n, i) => { for (const k of [0, 2]) a.tone({ f: a.note(n - 1 + k, 0), dur: 0.26, gain: 0.07, type: 'square', t: i * 0.24 }); }));
    audio.define('heart', (a) => { a.tone({ f: 62, f2: 40, dur: 0.16, gain: 0.5, type: 'sine' }); a.tone({ f: 56, f2: 38, dur: 0.18, gain: 0.35, type: 'sine', t: 0.2 }); });
    audio.define('count', (a, p) => { a.tone({ f: a.note((p.n || 1) - 1, 1), dur: 0.22, gain: 0.14, type: 'triangle' }); a.ring({ f: 2600, dur: 0.14, gain: 0.08 }); });
    audio.define('pour', (a) => { for (let i = 0; i < 16; i++) a.ring({ f: 2100 + 190 * ((i * 7) % 9), dur: 0.09, gain: 0.07, t: i * 0.045 }); });
    audio.define('fanfare', (a) => [1, 1, 1, 3, 5, 3, 5, 8].forEach((n, i) => a.tone({ f: a.note(n - 1, 0), dur: i === 7 ? 0.7 : 0.16, gain: 0.13, type: 'sawtooth', t: i * 0.13 })));
    return () => { reset(); };
  },
};
