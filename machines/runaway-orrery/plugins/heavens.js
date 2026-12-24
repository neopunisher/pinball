// How the heavens work. Laps round a planet are counted and pay more and more; LAUNCH lets go of a ball in orbit, and whoever
// waits is thrown at the sun by the planet itself. The sun sends the ball round the room. Behind the keyhole it is a pea,
// and whoever hits all three plates in there twice gets a second ball, once a game: one for each planet.
const LAP = 300; // points for the first lap, twice as much for the second...
const ORBIT = 2; // so many laps count as an orbit
const FLING = 270; // cm/s at least, when the player lets go
const THROW = 190; // when the planet does
const HELP = 0.6; // radians: a ball let go in about the right direction flies to the sun
const PEA = 0.5;
export default {
  id: 'heavens',
  name: 'The Heavens',
  kind: 'feature',
  description: 'Counts laps round the planets, lets go with LAUNCH, and shrinks the ball behind the keyhole.',
  setup(api) {
    const [bollo, frostel] = api.layout.wells;
    const sun = api.layout.kickers[0];
    const ring = { x: 37, y: 58.5, r: 7.4 };
    const glow = new Map([['bollo', '#ffb066'], ['frostel', '#a9dcf2']]);
    const laps = new Map(); // ball: { id, a: where it was last, sum: how far round, n }
    const flung = new Map(); // ball: until when it is on its way from a planet to the sun
    const homing = new Map(); // ball: { v, until }, on a beam that ends in the sun
    const own = () => api.own(() => ({ tiny: [], sets: 0, hints: 0 }));
    const inside = (b) => Math.hypot(b.x - ring.x, b.y - ring.y) < ring.r - 0.4;
    api.fx.smoke({ amount: 0 }); // so that the first stardust does not halt the game

    // a note for every sixth of a round, higher the faster the ball goes, and a bell for the whole
    api.audio.define('sphere', (a, p) => a.tone({ type: 'triangle', f: a.note(p.n, 1), dur: 0.5, gain: 0.07, a: 0.004 }));
    api.audio.define('lapped', (a, p) => { for (const [i, n] of [0, 2, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + Math.min(p.n, 5), 1), dur: 0.7, gain: 0.08, t: i * 0.06 }); });
    api.audio.define('depart', (a) => { for (const n of [0, 2, 4, 7]) a.tone({ f: a.note(n, 0), f2: a.note(n, 1), dur: 2.2, gain: 0.05, a: 0.7, type: 'triangle', curve: 'lin' }); });

    const orbit = (b) => {
      if (!b.alive || b.ride || b.held) { laps.delete(b); return; }
      const d = [bollo, frostel].find((w) => api.part(w.id).state.guests.has(b));
      if (!d) { laps.delete(b); return; }
      const a = Math.atan2(b.y - d.y, b.x - d.x);
      let g = laps.get(b);
      if (!g || g.id !== d.id) laps.set(b, (g = { id: d.id, a, sum: 0, n: 0, sixth: 0 }));
      g.sum += Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a));
      g.a = a;
      const round = Math.abs(g.sum) / (Math.PI * 2);
      if (Math.floor(round * 6) > g.sixth) {
        g.sixth = Math.floor(round * 6);
        api.audio.play('sphere', { n: Math.min(14, Math.floor(Math.hypot(b.vx, b.vy) / 22)) });
      }
      if (round < g.n + 1) return;
      g.n += 1;
      api.score.add(LAP * g.n, 'lap', { x: d.x, y: d.y });
      api.audio.play('lapped', { n: g.n });
      api.fx.ring(d.x, d.y, { color: glow.get(d.id), radius: d.r * 0.8, dur: 0.7 });
      if (g.n !== ORBIT) return;
      api.emit('revolution', { id: d.id, ball: b, x: d.x, y: d.y });
      const me = own();
      if (me.hints < 3) api.hud.message('IN ORBIT  LAUNCH LETS GO', 1200, 2);
      me.hints += 1;
    };

    // both planets hold their breath, so that the ball flies straight
    const send = (b, a, v) => {
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      for (const w of [bollo, frostel]) api.part(w.id).off();
      api.after(0.6, () => { for (const w of [bollo, frostel]) api.part(w.id).on(); });
    };

    // LAUNCH: the planet lets go, and the ball flies on the way it was going
    const letGo = () => {
      for (const [b, g] of laps) {
        const v = Math.max(FLING, 1.25 * Math.hypot(b.vx, b.vy));
        const way = Math.atan2(b.vy, b.vx);
        const to = Math.atan2(sun.y - b.y, sun.x - b.x);
        const off = Math.abs(Math.atan2(Math.sin(to - way), Math.cos(to - way)));
        send(b, way, v);
        if (off < HELP) homing.set(b, { v, until: api.game.t + 0.6 }); // nearly right is right enough
        flung.set(b, api.game.t + 2);
        api.fx.burst(b.x, b.y, { color: glow.get(g.id), count: 16, speed: 70 });
        api.hud.message('LET GO!', 900, 3);
      }
      laps.clear();
    };
    api.on('action', (e) => { if (e.pressed) letGo(); });
    api.on('well', (e) => {
      if (e.phase !== 'go') return;
      const b = e.ball;
      const a = Math.atan2(sun.y - b.y, sun.x - b.x) + (Math.random() - 0.5) * 0.4;
      send(b, a, THROW);
      api.fx.burst(b.x, b.y, { color: glow.get(e.id), count: 10, speed: 50 });
    });

    // the sun, and the voyage
    api.on('kicker', (e) => {
      if (e.id !== 'sun') return;
      api.part('gimbal').on({ pose: 'open', sec: 2.4 });
      if (!(flung.get(e.ball) > api.game.t)) return;
      flung.delete(e.ball);
      api.score.add(15000, 'slingshot', { x: e.x, y: e.y });
      api.hud.message('SLINGSHOT 15,000', 1500, 3);
    });
    api.on('ramp', (e) => {
      if (e.id === 'voyage' && e.phase === 'enter') {
        api.audio.play('depart');
        api.fx.smoke({ at: [sun.x, sun.y], amount: 0.18, color: '#fff0d0', sec: 0.6 });
        if (!api.game.story) api.room({ level: 1.5 }, 1);
        api.after(4.5, () => { if (!api.game.story) api.room(null); });
      }
      if (e.id === 'shrink' && e.phase === 'enter') api.ball.change(e.ball, { size: PEA }, 0.3);
      if (e.id === 'shrink' && e.phase === 'exit') arrived = api.game.t;
      if (e.id === 'shrink' && e.phase === 'exit' && api.ball.all().length === 1) api.slow(0.6, 2.5); // time to get used to it
      if (e.id === 'grow' && e.phase === 'exit') api.ball.change(e.ball, {}, 0.5);
    });

    // Thimble: hit all three plates in there and it is yours
    let arrived = -9;
    api.on('standup', (e) => {
      if (!e.id.startsWith('tiny') || api.game.t < arrived + 0.7) return; // the way in throws it at the first one
      const me = own();
      const { tiny } = me;
      if (!tiny.includes(e.id)) tiny.push(e.id);
      if (tiny.length < 3) return;
      tiny.length = 0;
      api.score.add(25000, 'thimble', { x: ring.x, y: ring.y });
      api.fx.burst(ring.x, ring.y, { color: '#ff9ac2', count: 30, speed: 80 });
      me.sets += 1;
      if (me.sets !== 2 || api.ball.all().length > 1) { api.hud.message('THIMBLE IS YOURS 25,000', 1800, 3); return; }
      api.ball.serve(1); // a second ball: one for each planet
      api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + 8);
      api.hud.message('THIMBLE SENDS A SECOND BALL', 2000, 4);
    });

    // both moons light the clock, three stars the kickback: each once a ball
    const moons = new Set();
    let late = false;
    let kicked = false;
    api.on('ball:ready', (e) => { if (!e.relaunch) { late = kicked = false; moons.clear(); } });
    api.on('standup', (e) => {
      if (!e.id.startsWith('st') || late) return;
      moons.add(e.id);
      if (moons.size < 2) return;
      late = true;
      api.part('clock').on();
      api.hud.message('THE CLOCK CAN TURN BACK', 1400, 3);
    });
    api.on('bank:complete', () => { if (kicked) return; kicked = true; api.part('kickL').on(); api.hud.message('KICKBACK IS LIT', 1200, 2); });

    // a ball round either planet at the same time
    let paired = false;
    const conjunction = () => {
      const pair = new Set([...laps.values()].filter((g) => g.n > 0).map((g) => g.id)).size === 2;
      if (pair && !paired) {
        api.score.add(30000, 'conjunction', { x: sun.x, y: sun.y });
        api.hud.message('CONJUNCTION 30,000', 1800, 4);
        api.audio.play('depart');
        for (const w of [bollo, frostel]) api.fx.ring(w.x, w.y, { color: glow.get(w.id), radius: w.r, dur: 1 });
      }
      paired = pair;
    };

    api.onFrame(() => {
      conjunction();
      for (const b of api.ball.all()) {
        orbit(b);
        const h = homing.get(b);
        if (h && (h.until < api.game.t || !b.alive || b.ride || b.held)) homing.delete(b);
        if (!b.alive || b.ride || b.held) continue;
        if (h) {
          const [dx, dy] = [sun.x - b.x, sun.y - b.y];
          const q = Math.hypot(dx, dy) || 1;
          b.vx = (dx / q) * h.v;
          b.vy = (dy / q) * h.v;
        }
        const small = (b.goal || b.r) < 0.9;
        if (inside(b) !== small) api.ball.change(b, small ? {} : { size: PEA }, 0.3); // whatever a chapter made of it
      }
    });
  },
};
