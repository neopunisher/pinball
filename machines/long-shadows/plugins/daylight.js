// The day in the garden. The court around the table and the lights on it follow the sun of the table while no chapter tells them
// otherwise, the lantern is lit every night, and three lamps show how often the sun can still be held with this ball. Hitting a
// stone with a ball that came along a shadow pays more, and so does every new hour: all five of them are a full day.
const HOUR = [0, 2000, 4000, 7000, 12000, 30000]; // by how many of the five hours have been struck
const RAIL = 5000; // the ball came to the stone along the shadow
const SKY = new Map([
  ['dawn', [{ color: '#c2562e', level: 0.62 }, 0.85]],
  ['day', [null, 1]],
  ['noon', [{ color: '#e8b23a', level: 1.5 }, 1.05]],
  ['dusk', [{ color: '#c23a1e', level: 0.6 }, 0.85]],
  ['night', [{ color: '#2a46a8', level: 0.42 }, 0.62]],
]);
export default {
  id: 'daylight',
  name: 'Daylight',
  kind: 'feature',
  description: 'The courtyard follows the sun of the table, the lantern is lit at night, and five different hour stones make a full day.',
  setup(api) {
    const sun = api.physics.parts.get('sun');
    const along = new Map(); // ball: when it last touched the shadow of the great obelisk
    const own = () => api.own(() => ({ hours: new Set(), days: 0, told: 0 }));
    let hour = '';
    let shown = -1;
    let nag = -9;

    api.audio.define('fullDay', (a) => { for (let i = 0; i < 9; i++) a.tone({ type: i % 2 ? 'sine' : 'triangle', f: a.note(i, 1), dur: 0.5, gain: 0.08, t: i * 0.06 }); });
    api.audio.define('alongTheShadow', (a) => { a.tone({ type: 'sine', f: a.note(7, 1), f2: a.note(11, 1), dur: 0.28, gain: 0.1 }); a.noise({ f: 1200, f2: 4200, q: 1.4, dur: 0.24, a: 0.05, gain: 0.1 }); });

    /** What time it is, by the sun of the table. */
    const now = () => (sun.u === null ? 'night' : sun.u < 0.16 ? 'dawn' : sun.u > 0.84 ? 'dusk' : sun.u > 0.38 && sun.u < 0.62 ? 'noon' : 'day');
    const sky = () => {
      const [room, gi] = SKY.get(hour);
      api.room(room, 1.2);
      api.lights.gi(gi, null); // the court has the colour of the hour; the table only grows darker or brighter
    };
    const lantern = (on) => { if (on) api.part('lantern').on(); else api.part('lantern').off(); };
    const stones = () => { const { hours } = own(); for (let i = 1; i <= 5; i++) api.lamps.set('hour' + i, hours.has(i - 1)); };

    api.onFrame(() => {
      const t = now();
      if (t !== hour) {
        hour = t;
        if (!api.game.story) { sky(); lantern(t === 'night'); }
      }
      const left = sun.u === null ? 0 : sun.holds;
      if (left === shown) return;
      shown = left;
      for (let i = 1; i <= 3; i++) api.lamps.set('hold' + i, i <= left);
    });
    // a chapter has its own light. When it is over, the hour of the table counts again
    api.on('chapter', (e) => { if (e.phase !== 'start') hour = ''; });
    api.on('ball:ready', () => { along.clear(); if (!api.game.story) hour = ''; }); // the story has put the light right, and the table the lantern
    api.on('game:start', stones);
    api.on('player', stones);

    api.on('action', (e) => {
      if (!e.pressed || sun.heldT > 0 || api.game.t < nag + 4) return;
      if (sun.u !== null && sun.holds > 0) return;
      nag = api.game.t;
      api.hud.message(sun.u === null ? 'NO SUN TO HOLD AT NIGHT' : 'NO MORE HOLDS WITH THIS BALL', 1200, 1);
    });

    api.on('shadow', (e) => {
      if (e.phase === 'hold') {
        api.hud.message('THE SUN STANDS STILL', 1300, 2);
        api.fx.ring(26, 50, { color: '#ffe9a8', radius: 20, dur: 0.9 });
        api.lamps.show('radial', { x: 26, y: 50, dur: 0.8 });
      }
      if (e.phase === 'hour') {
        api.lamps.blink('hour' + (e.hour + 1), 4);
        const me = own();
        if (api.game.state.mode === 'play' && me.told < 3 && !api.game.story) {
          me.told += 1;
          api.hud.message('HIT THE LIT STONE', 1500, 1);
        }
      }
      if (e.phase === 'past') stones();
      if (e.phase === 'wall') {
        if (e.id === 'great') along.set(e.ball, api.game.t);
        if (e.speed > 60) api.fx.burst(e.x, e.y, { color: '#5470c8', count: 5, speed: 40 });
      }
      if (e.phase !== 'strike') return;
      const me = own();
      const at = { x: e.x, y: e.y };
      api.fx.ring(e.x, e.y, { color: '#5cf2e6', radius: 9, dur: 0.6 });
      api.fx.burst(e.x, e.y, { color: '#e8b23a', count: 16, speed: 80 });
      if (along.get(e.ball) > api.game.t - 1.5) {
        api.score.add(RAIL, 'shadow rail', at);
        api.audio.play('alongTheShadow');
        api.hud.message('ALONG THE SHADOW  ' + RAIL.toLocaleString(), 1400, 3);
      }
      if (!me.hours.has(e.hour)) {
        me.hours.add(e.hour);
        const n = me.hours.size;
        const pay = HOUR[+n];
        api.score.add(pay, 'hours', at);
        if (n >= 5) {
          me.days += 1;
          me.hours.clear();
          api.hud.message('A FULL DAY  ' + pay.toLocaleString(), 2200, 4);
          api.audio.play('fullDay');
          api.lamps.show('sparkle', { dur: 1.6 });
          api.lights.flash('all', 0.6);
        } else api.hud.message(n + ' OF 5 HOURS  ' + pay.toLocaleString(), 1300, 2);
      }
      stones();
    });
    return () => { for (let i = 1; i <= 5; i++) api.lamps.set('hour' + i, false); for (let i = 1; i <= 3; i++) api.lamps.set('hold' + i, false); lantern(false); api.lights.gi(1, null); api.room(null); };
  },
};
