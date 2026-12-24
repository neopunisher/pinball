// The switch: a ball in it turns gravity over. Upside down every hit fills the pot, which is paid at the switch and lost at the ceiling.
// Each time gravity comes back it is a little stronger, and in a long ball it grows by itself: nobody plays for ever.
// MASS spelled below opens two gates: one makes the ball small, for the mouse holes, the other makes it big, for double points.
const LONG = 13; // s upside down
const FIRST = 5000;
const HIT = 2000;
const HEAVIER = 0.08; // more pull with every return
const CALM = 25; // s, from then on it grows by itself
const EVERY = 5; // s
const GROWS = 0.06;
const MOST = 2.4;
const CHEESE = 8000;
const GATES = ['tiny', 'big'];
const DRAUGHT = 3500; // cm/s², what draws a small ball into a mouse hole
const SKILL = 15000;
export default {
  id: 'switch',
  name: 'The Switch',
  kind: 'feature',
  description: 'Turns gravity over, and back again.',
  setup(api) {
    let up = false;
    let pot = 0;
    let left = 0;
    let said = 0;
    let returns = 0; // of this ball
    let age = 0; // of this ball, s
    let grown = 0;
    let pull = 1;
    let bent = false; // sideways, by an experiment
    const weight = () => Math.min(MOST, 1 + HEAVIER * returns + GROWS * grown);
    let borrowed = false; // time, once a ball
    const own = () => api.own(() => ({ mass: [], cheese: 0 }));
    const nests = api.layout.holes;
    api.table.addForce((b, h) => {
      if (b.r > 1 || b.y > 52 || b.x < 7.4 || b.x > 44.6) return; // only from in front, or it would cling to the wall behind
      for (const n of nests) {
        const dx = n.x - b.x;
        const dy = n.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d > 9 || d < 0.1) continue;
        b.vx += (dx / d) * DRAUGHT * h;
        b.vy += (dy / d) * DRAUGHT * h;
      }
    });
    const furnish = (over) => {
      for (const id of ['piano', 'chandelier', 'plumb', 'clutter']) api.part(id).on({ pose: over ? 'over' : 'rest' });
      api.lights.gi(1, over ? '#d4fff0' : null);
      api.room(over ? { color: '#a4ecd6', level: 1.15 } : null, 1);
      api.audio.scene(over ? 'multi' : null); // its waltz backwards, for as long as the world is upside down
    };
    api.fx.smoke({ amount: 0 }); // so that the first cloud does not halt the game
    api.audio.define('gravity-off', (a) => { for (const [i, n] of [0, 2, 4, 7, 9].entries()) a.tone({ f: a.note(n), f2: a.note(n, 1), dur: 1, gain: 0.07, type: 'triangle', a: 0.25, t: i * 0.09 }); a.noise({ dur: 0.9, gain: 0.1, type: 'bandpass', f: 300, f2: 2600, q: 1.4, a: 0.5 }); });
    api.audio.define('gravity-on', (a) => { a.tone({ f: 420, f2: 46, dur: 0.75, gain: 0.2, type: 'triangle' }); a.noise({ dur: 0.35, gain: 0.35, type: 'lowpass', f: 220, t: 0.6 }); for (const n of [0, 4, 9]) a.tone({ f: a.note(n, -1), dur: 1.3, gain: 0.08, type: 'triangle', t: 0.66 }); });
    api.audio.define('squeak', (a) => { for (const t of [0, 0.13, 0.22]) a.tone({ f: 1500 + 900 * t, f2: 2500, dur: 0.08, gain: 0.08, t }); });
    const turn = (to, say) => {
      if (!to) returns++;
      api.audio.play(to ? 'gravity-off' : 'gravity-on');
      api.slow(0.5, 0.7);
      if (to) api.fx.smoke({ at: 'switch', amount: 0.22, color: '#eef8f2', sec: 1 });
      api.gravity({ pull: to ? -1 : weight() }, 0.8);
      if (!to) api.quake(0.8, 0.9);
      api.hud.message(say, 1600, 3);
    };
    api.on('gravity', (e) => {
      if (e.pull < 0 && !up) { pot = FIRST; left = LONG; said = LONG; }
      if (up !== e.pull < 0) furnish(!up);
      up = e.pull < 0;
      bent = !!e.turn;
      pull = e.pull;
    });
    api.on('kicker', (e) => {
      if (e.id !== 'switch' || api.state.tilted) return;
      if (!up) { turn(true, 'GRAVITY IS OFF'); return; }
      api.score.add(pot, 'collect', { x: e.x, y: e.y });
      turn(false, 'COLLECTED ' + pot.toLocaleString());
      api.after(1.4, () => api.part('piano').on({ pose: 'play', sec: 3 }));
    });
    api.on('rollover', (e) => { if (e.id === 'ceiling' && up) turn(false, 'OUCH! THE CEILING'); });
    api.on('standup', (e) => {
      const { mass } = own();
      if (!mass.includes(e.id)) mass.push(e.id);
      if (mass.length < 4) return;
      mass.length = 0;
      for (const id of GATES) api.part(id).on();
      api.hud.message('LEFT GATE SMALL  RIGHT GATE BIG', 2200, 3);
    });
    api.on('morph', (e) => {
      if (e.phase !== 'change') return;
      for (const id of GATES) api.part(id).off();
      if (e.size < 1) { api.hud.message('SMALL BALL  FIND A MOUSE HOLE', 2000, 3); return; }
      api.state.doubleUntil = Math.max(api.state.doubleUntil || 0, api.game.t + 8);
      api.hud.message('BIG BALL  DOUBLE POINTS', 1600, 3);
    });
    api.on('hole', (e) => {
      const me = own();
      const won = CHEESE + 2000 * me.cheese++;
      api.score.add(won, 'cheese', { x: e.x, y: e.y });
      api.audio.play('squeak');
      api.hud.message('CHEESE! ' + won.toLocaleString(), 1800, 3);
    });
    api.on('portal', (e) => {
      if (e.id !== 'launch' || e.phase !== 'in' || e.to !== 'doorM') return;
      api.score.add(SKILL, 'skill', { x: 26, y: 62 });
      api.hud.message('SKILL SHOT! THE GREEN DOOR', 1800, 3);
    });
    api.on('ball:ready', (e) => { if (!e.relaunch) { borrowed = false; returns = 0; age = 0; grown = 0; } });
    api.on('bank:complete', () => {
      if (borrowed) return;
      borrowed = true;
      api.part('clock').on();
      api.hud.message('BORROWED TIME', 1600, 3);
    });
    for (const n of ['standup', 'drop', 'bumper']) api.on(n, () => { if (up) pot += n === 'bumper' ? 200 : HIT; });
    api.onFrame((e) => {
      if (!up) {
        if (api.physics.balls.some((b) => b.y > 5 && b.x < api.layout.laneX)) age += e.dt;
        if (bent) return;
        const more = weight() < MOST && age > CALM + EVERY * grown;
        if (more) grown++;
        if (Math.abs(pull - weight()) > 0.01) api.gravity({ pull: weight() }, 1); // an experiment that ends puts it back to normal
        if (!more || grown % 4 !== 1) return;
        api.hud.message('GRAVITY GROWS  +' + Math.round(100 * (weight() - 1)) + '%', 1500, 1);
        return;
      }
      left -= e.dt;
      if (left <= 0) { turn(false, 'BACK TO EARTH'); return; }
      if (Math.ceil(left) >= said) return;
      said = Math.ceil(left);
      api.hud.message('POT ' + pot.toLocaleString() + '   ' + said + ' S', 1000, 1);
      if (said <= 3) api.audio.play('tick');
    });
  },
};
