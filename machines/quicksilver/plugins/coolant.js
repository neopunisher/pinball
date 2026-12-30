// The coolant loop. It counts the beads of quicksilver on the table and shows them on the gauge over the coil, pays a reunion
// when they have all flowed back into one ball (the more beads there were, the more), pays a bead that an injector fires
// straight back into the Shear, and lights the way through the subway.
const REUNION = [0, 0, 3000, 8000, 15000, 25000, 40000, 60000, 100000]; // all back in one ball, by how many beads there were at most
const EIGHT = 50000; // eight beads at once
const INJECT = 2500; // a bead from an injector that is cut again: times the beads there are then
const GRACE = 3; // s: beads that have just flowed together and are lost before anybody could play the ball come back, once a ball
const NAMES = ['NO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'];
const ICE = '#bfe9ff';
const TEAL = '#3ff0d8';
const AMBER = '#ffb23a';
export default {
  id: 'coolant',
  name: 'Coolant Loop',
  kind: 'feature',
  description: 'Counts the beads of quicksilver, pays when they flow back into one ball, gives that ball back (once) if it is lost at once, and runs the injectors.',
  setup(api) {
    const shear = { x: 26, y: 70.5 };
    const fired = new Map(); // ball: until when a cut of it is an injection
    const own = () => api.own(() => ({ hints: 0, reunions: 0 }));
    let most = 0; // beads at once since the ball was last whole
    let shown = -1;
    let eight = false;
    let nag = -9;
    let met = -9; // when the last two beads became one ball
    let given = false; // that ball has been given back already
    const beads = () => api.ball.all().filter((b) => b.alive && b.vol < 1).length;
    const gauge = (n) => { for (let i = 1; i <= 8; i++) api.lamps.set('bead' + i, i <= n); };
    const fresh = () => { most = 0; eight = false; fired.clear(); };
    api.fx.smoke({ amount: 0 }); // so that the first puff does not halt the game

    api.audio.define('reunion', (a, p) => { for (let i = 0; i < Math.min(8, (p.n || 2) + 1); i++) a.tone({ type: 'triangle', f: a.note(i * 2, 1), dur: 0.5, gain: 0.07, t: i * 0.05 }); });
    api.audio.define('octet', (a) => { for (let i = 0; i < 8; i++) a.tone({ type: 'sine', f: a.note(7 - i, 2), f2: a.note(7 - i, 1), dur: 0.3, gain: 0.08, t: i * 0.06 }); });
    api.audio.define('primed', (a) => { a.tone({ type: 'square', f: a.note(4, 0), dur: 0.09, gain: 0.05 }); a.tone({ type: 'square', f: a.note(7, 0), dur: 0.14, gain: 0.05, t: 0.1 }); });

    api.on('splitter', (e) => {
      const n = Math.min(8, e.parts ?? beads());
      const at = { x: e.x ?? shear.x, y: e.y ?? shear.y };
      if (e.phase === 'cut') {
        most = Math.max(most, n);
        api.lamps.flash('shotShear', 0.3, 10);
        api.fx.burst(shear.x, shear.y, { color: ICE, count: 8 + 2 * n, speed: 70 });
        if (e.ball && fired.get(e.ball) > api.game.t) {
          fired.delete(e.ball);
          const pay = INJECT * Math.max(2, n);
          api.score.add(pay, 'injection', at);
          api.hud.message('INJECTION  ' + pay.toLocaleString(), 1500, 3);
        } else if (n >= 2) api.hud.message(NAMES[+n] + ' BEADS', 900, 2);
        if (n >= 3) api.emit('beads', { phase: 'three', of: n, x: at.x, y: at.y });
        if (n >= 8 && !eight) {
          eight = true;
          api.score.add(EIGHT, 'eight', at);
          api.emit('beads', { phase: 'eight', of: n, x: at.x, y: at.y });
          api.hud.message('A FULL SET OF EIGHT  ' + EIGHT.toLocaleString(), 2200, 4);
          api.audio.play('octet');
          api.lamps.show('sparkle', { dur: 1.6, group: 'beads' });
          api.fx.ring(shear.x, shear.y, { color: '#ffffff', radius: 16, dur: 0.9 });
          if (!api.game.story) api.room({ color: ICE, level: 1.4, sweep: 0.3 }, 2.5);
        }
      }
      if (e.phase === 'whole') {
        const was = most;
        fresh();
        met = api.game.t;
        if (was < 2) return;
        const pay = REUNION[+was];
        api.score.add(pay, 'reunion', at);
        api.emit('beads', { phase: 'reunion', of: was, x: at.x, y: at.y });
        api.hud.message(NAMES[+was] + ' BEADS, ONE BALL  ' + pay.toLocaleString(), 1900, 3);
        api.audio.play('reunion', { n: was });
        api.fx.ring(at.x, at.y, { color: TEAL, radius: 5 + 2 * was, dur: 0.8 });
        api.fx.burst(at.x, at.y, { color: '#ffffff', count: 6 * was, speed: 60 });
        api.lamps.show('radial', { x: at.x, y: at.y, dur: 1 });
        api.lamps.flash('shotWhole', 1.2, 8);
        own().reunions += 1;
      }
      if (e.phase === 'refill') {
        fresh();
        api.hud.message('TOPPED UP', 900, 1);
      }
      if (e.phase === 'spill' && n === 1) api.hud.message('ONE BEAD LEFT: KEEP IT', 1200, 2);
    });

    // the gauge shows what is on the table, whatever became of it
    api.onFrame(() => {
      const n = Math.min(8, beads());
      if (n === shown) return;
      shown = n;
      gauge(n);
    });
    api.on('ball:ready', (e) => { if (!e.relaunch) { fresh(); given = false; met = -9; } });
    api.on('game:start', fresh);
    // Two beads that meet over an outlane go down it as one: two balls gone in a second, and no flipper was near them
    api.on('before:drain', (e) => {
      if (e.saved || e.remaining || given || api.game.state.tilted || api.game.t > met + GRACE) return;
      e.saved = given = true;
      api.hud.message('BEADS SAVED', 1800, 3);
      api.audio.play('ballSave');
      api.fx.flash(ICE, 300);
    });

    // the pipes and the subway
    api.on('hole', (e) => {
      if (e.id === 'sumpL' || e.id === 'sumpR') { api.lamps.flash(e.id === 'sumpL' ? 'injL' : 'injR', 0.8, 10); return; }
      if (e.id !== 'capL' && e.id !== 'capR') return;
      const port = e.id === 'capL';
      api.lamps.show('chase', { group: port ? 'subL' : 'subR', dur: 0.9, hz: 14 });
      api.lamps.flash(port ? 'shotCapL' : 'shotCapR', 0.6, 10);
    });

    // the injectors
    api.on('cannon', (e) => {
      const port = e.id === 'gunL';
      if (e.phase === 'load') {
        api.lamps.flash(port ? 'injL' : 'injR', 7, 3);
        api.audio.play('primed');
        const me = own();
        if (me.hints < 4) api.hud.message((port ? 'PORT' : 'STARBOARD') + ' INJECTOR LOADED  LAUNCH', 1400, 2);
        me.hints += 1;
      }
      if (e.phase === 'fire') {
        api.lamps.flash(port ? 'injL' : 'injR', 0.25, 12);
        api.lights.flash(port ? 'flL' : 'flR', 0.3);
        if (e.ball) {
          fired.set(e.ball, api.game.t + 2.5);
          api.fx.burst(e.ball.x, e.ball.y, { color: AMBER, count: 8, speed: 60 });
        }
      }
    });

    // a breaker that a bead knocks at stays where it is
    api.on('impact', (e) => {
      if (!e.id || !e.ball || !e.id.startsWith('brk') || !(e.ball.vol < 1) || e.speed < 60 || api.game.t < nag + 6) return;
      if (api.physics.drops.some((d) => d.def.id === e.id && d.hitT === api.physics.time)) return;
      nag = api.game.t;
      api.hud.message('A BREAKER WANTS A WHOLE BALL', 1400, 1);
    });
    api.on('magnet', (e) => {
      if (e.id !== 'coil') return;
      if (e.phase === 'grab') api.fx.ring(e.x, e.y, { color: TEAL, radius: 7, dur: 0.5 });
      if (e.phase === 'release') api.fx.burst(e.x, e.y, { color: TEAL, count: 14, speed: 90 });
    });
    return () => { gauge(0); };
  },
};
