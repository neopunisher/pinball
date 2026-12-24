// Night Train's own plugin: the mail car and its robbery, the points, and the sounds of a train at night.
export default {
  id: 'express',
  name: 'Night Express',
  kind: 'feature',
  description: 'All three couplings set the points for the mail car. Three balls in it start the Great Robbery: the ramps pay jackpots in turn.',
  setup(api) {
    const { game, lamps } = api;
    const SHOTS = new Map([['west', 'shotBoard'], ['east', 'shotRoofs']]);
    let clear = false; // the arms of the signal are down: the points are set for the mail car
    const own = () => api.own(() => ({ banks: 0, robberies: 0, signal: null }));
    let turn = null; // the ramp that pays next while the robbery runs
    let worth = 0;
    const set = (on) => { clear = on; for (const id of ['mail', 'points']) if (on) api.part(id).on(); else api.part(id).off(); };
    const paint = () => { if (turn) SHOTS.forEach((lamp, id) => { if (id === turn) lamps.blink(lamp, 6); else lamps.set(lamp, false); }); };
    const stop = () => { if (!turn) return; turn = null; SHOTS.forEach((lamp) => lamps.set(lamp, false)); lamps.set('jackpot', false); };
    api.fx.smoke({ amount: 0 }); // so that all is ready for the first hit
    api.on('game:start', () => { turn = null; set(false); });
    api.on('bank:complete', () => {
      const me = own();
      if (api.state.tilted || turn || api.part('mail').state.on) return;
      if (++me.banks <= me.robberies) { api.hud.message('ONCE MORE FOR THE MAIL CAR', 1800, 3); return; } // the guards are awake now
      me.banks = 0;
      set(true);
      api.audio.play('clank');
      api.hud.message('POINTS SET: MAIL CAR OPEN', 2200, 3);
    });
    api.on('lock', (e) => {
      if (e.phase !== 'keep') return;
      set(false);
      if (e.n < api.part('mail').state.cfg.size) { api.hud.message('BALL ' + e.n + ' IN THE MAIL CAR', 2000, 3); return; }
      own().robberies++;
      turn = 'west';
      worth = 10000;
      api.part('mail').off({ release: true });
      api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 8);
      api.hud.message('THE GREAT ROBBERY', 2600, 5);
      api.audio.play('whistle');
      api.lights.flash('all', 0.9);
      api.fx.shake(1.5);
      lamps.pulse('jackpot', 2);
      paint();
    });
    api.on('ramp', (e) => {
      if (!turn || e.id !== turn || e.phase !== 'exit') return;
      api.score.add(worth, 'jackpot', { x: e.x, y: e.y });
      api.hud.message('LOOT  ' + worth.toLocaleString(), 1800, 4);
      api.audio.play('jackpot');
      api.lights.flash('all', 0.4);
      worth += 2500;
      turn = turn === 'west' ? 'east' : 'west';
      paint();
    });
    // a chapter begins, or both signals are hit: a buffer stop comes up between the flippers for a while. The signals light the kickback too
    api.on('chapter', (e) => { if (e.phase === 'start') api.part('buffer').on(); });
    api.on('standup', (e) => {
      const me = own();
      if (api.state.tilted || me.signal === e.id) return;
      if (me.signal) { api.part('buffer').on(); api.part('kickL').on(); api.hud.message('BUFFER STOP AND KICKBACK', 1600, 2); }
      me.signal = me.signal ? null : e.id;
    });
    api.on('ball:lost', (e) => { if (e.remaining <= 1) stop(); });
    api.on('ball:end', stop);
    api.on('bash', (e) => {
      if (e.id !== 'engine' || api.state.tilted) return;
      api.fx.smoke({ amount: 1, at: [22.7, 60], color: '#e8f0ea', sec: 1.2 });
      api.fx.burst(22.7, 60, { color: '#f5ead0', count: 18, speed: 16, up: 46, gravity: 0.1 }); // and a little where smoke is switched off
      api.audio.play('steam');
      lit = 2.4;
    });
    // the engine's lamp shines down the line to the player
    const T = api.THREE;
    const lamp = new T.SpotLight('#ffe2a0', 0, 75, 0.34, 0.7, 1.1);
    const target = new T.Object3D();
    lamp.position.copy(api.pos(22.7, 57, 6));
    target.position.copy(api.pos(24, 26, 0));
    lamp.target = target;
    api.addObject(lamp);
    api.addObject(target);
    // the arms of the signal: red with a cream stripe, and a lamp behind coloured glass
    const arms = [8.05, 5.65].map((h, i) => {
      const arm = new T.Group();
      const w = i ? 3 : 3.6;
      const cut = (pts, deep) => new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: deep, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
      const red = new T.MeshStandardMaterial({ color: '#d92f27', roughness: 0.35 });
      const cream = new T.MeshStandardMaterial({ color: '#f5ead0', roughness: 0.4 });
      const glass = new T.MeshStandardMaterial({ color: '#301010', emissive: '#ff3a22', emissiveIntensity: 2.4, roughness: 0.2 });
      const lens = new T.Mesh(new T.SphereGeometry(0.44, 18, 12), glass);
      lens.scale.z = 0.4;
      lens.position.set(-0.75, 0, 0.1);
      const rim = new T.Mesh(new T.TorusGeometry(0.5, 0.1, 8, 22), new T.MeshStandardMaterial({ color: '#20272a', roughness: 0.5 }));
      rim.position.copy(lens.position);
      arm.add(new T.Mesh(cut([[-0.3, -0.38], [w, -0.46], [w - 0.4, 0], [w, 0.46], [-0.3, 0.38]], 0.12), red), new T.Mesh(cut([[w - 1.4, -0.4], [w - 1, -0.42], [w - 1, 0.42], [w - 1.4, 0.4]], 0.18), cream), lens, rim);
      arm.position.copy(api.pos(4.7, 102.3, h));
      api.addObject(arm);
      return { arm, glass, at: 0, v: 0 };
    });
    let lit = 1;
    let joint = 0; // seconds to the next rail joint
    api.onFrame(({ dt }) => {
      for (const a of arms) { // heavy arms: they swing past and settle
        const step = Math.min(dt, 0.03);
        a.v += ((clear ? -0.8 : 0) - a.at) * 90 * step - a.v * 7 * step;
        a.at += a.v * step;
        a.arm.rotation.z = a.at;
        a.glass.emissive.set(a.at < -0.4 ? '#22ff8a' : '#ff3a22');
      }
      lit += (1 - lit) * Math.min(1, dt * 2.5);
      lamp.intensity = 260 * lit * (turn || api.game.story ? 1.5 : 1);
      if (api.state.mode !== 'play' || api.state.tilted) return;
      if ((joint -= dt) > 0) return;
      // wheels over the joints: faster with the score, and faster still as a chapter runs out of time
      const story = api.game.story;
      const haste = Math.min(1, api.state.score / 400000) * 0.5 + (story ? 0.5 * (1 - story.timeLeft / story.timeTotal) : 0) + (turn ? 0.3 : 0);
      joint = 1.5 - Math.min(1, haste) * 0.85;
      api.audio.play('joint', { n: haste });
      const way = haste > 0.5 ? 'fast' : 'rest';
      if (api.part('wheels').state.pose !== way) api.part('wheels').on({ pose: way });
      if (turn) api.fx.smoke({ amount: 0.35, at: [22.7, 60], color: '#dfeae2', sec: 0.8 });
    });
    api.audio.define('joint', (a, p) => {
      for (const [t, g] of [[0, 1], [0.09, 0.7]]) {
        a.noise({ dur: 0.05, gain: 0.05 * g * (1 + (p.n || 0)), type: 'bandpass', f: 420, q: 2, t });
        a.tone({ f: 88, f2: 60, dur: 0.07, gain: 0.045 * g, t });
      }
    });
    api.audio.define('whistle', (a) => { for (const n of [0, 2, 4]) a.tone({ f: a.note(n, 1), dur: 1.1, gain: 0.06, type: 'triangle', a: 0.06, curve: 'lin' }); });
    api.audio.define('steam', (a) => a.noise({ dur: 0.7, gain: 0.16, type: 'highpass', f: 2600, a: 0.02 }));
    api.audio.define('clank', (a) => { a.tone({ f: 310, dur: 0.25, gain: 0.12, type: 'square' }); a.noise({ dur: 0.08, gain: 0.3, type: 'bandpass', f: 1700, q: 3 }); });
  },
};
