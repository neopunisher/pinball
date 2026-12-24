// Penguin Pond's own plugin: a snowman that grows with the snowballs, chicks that follow the penguin about (one more for
// every game that is finished), and the voices of the pond.
export default {
  id: 'pond',
  name: 'Life on the Pond',
  kind: 'feature',
  description: 'Snowballs build a snowman piece by piece. For every game you finish a chick comes to walk behind the penguin. A floe between the flippers guards every new ball, and comes up again when all the chicks are fed.',
  settings: [{ key: 'rolls', label: 'Snowballs for each piece of the snowman', type: 'range', min: 1, max: 10, step: 1, default: 6 }],
  setup(api) {
    const T = api.THREE;
    const paint = (color, roughness = 0.75) => new T.MeshStandardMaterial({ color, roughness });
    const snow = paint('#fbfdff', 0.95);
    const coal = paint('#1b2238', 0.3);
    const coral = paint('#ff7a66', 0.85);
    const carrot = paint('#ff9a2e', 0.5);
    const wood = paint('#8a5a35', 0.9);
    const down = paint('#93a6bf', 1);
    const mask = paint('#ffffff', 0.8);
    const ball = new T.SphereGeometry(1, 24, 18);
    /** A piece in table directions: x to the right, y up the table, z up. */
    const put = (group, geometry, material, [x, y, z], [w, d, h]) => {
      const m = new T.Mesh(geometry, material);
      m.position.set(x, z, -y);
      m.scale.set(w, h, d);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };
    const stand = (x, y, z) => {
      const g = new T.Group();
      g.position.copy(api.pos(x, y, z));
      api.addObject(g);
      return g;
    };

    // ---- the snowman: five pieces, each a group that grows out of the one below
    const [SX, SY] = [9.7, 79.4];
    const pieces = [1.5, 3.6, 5.6, 6.2, 6.9].map((z) => stand(SX, SY, z));
    put(pieces[0], ball, snow, [0, 0, 1.2], [1.8, 1.8, 1.6]);
    put(pieces[1], ball, snow, [0, 0, 0.9], [1.4, 1.4, 1.25]);
    for (const z of [0.5, 1.05, 1.55]) put(pieces[1], ball, coal, [0, -1.36 + Math.abs(z - 0.95) * 0.16, z], [0.15, 0.1, 0.15]);
    put(pieces[2], ball, snow, [0, 0, 0.75], [1.05, 1.05, 1]);
    for (const x of [-0.36, 0.36]) put(pieces[3], ball, coal, [x, -0.93, 0.42], [0.14, 0.09, 0.17]);
    const nose = put(pieces[3], new T.ConeGeometry(0.2, 1.15, 14), carrot, [0, -1.45, 0.12], [1, 1, 1]);
    nose.rotation.x = Math.PI / 2;
    for (const x of [-0.42, -0.22, 0, 0.22, 0.42]) put(pieces[3], ball, coal, [x, -0.9, -0.42 + x * x * 0.9], [0.075, 0.06, 0.075]);
    const scarf = put(pieces[4], new T.TorusGeometry(0.98, 0.24, 12, 32), coral, [0, 0, -1.45], [1, 1, 1]);
    scarf.rotation.x = Math.PI / 2;
    put(pieces[4], new T.BoxGeometry(0.55, 1.5, 0.22), coral, [0.62, -1.4, -2.1], [1, 1, 1]).rotation.z = 0.2;
    put(pieces[4], new T.CylinderGeometry(1.15, 1.15, 0.14, 28), coal, [0, 0, 0.18], [1, 1, 1]);
    put(pieces[4], new T.CylinderGeometry(0.78, 0.7, 1.1, 28), coal, [0, 0, 0.75], [1, 1, 1]);
    put(pieces[4], new T.CylinderGeometry(0.76, 0.75, 0.24, 28), coral, [0, 0, 0.36], [1, 1, 1]);
    for (const s of [-1, 1]) put(pieces[4], new T.CylinderGeometry(0.07, 0.1, 1.9, 8), wood, [1.75 * s, 0, -2.2], [1, 1, 1]).rotation.z = -1 * s;
    const size = pieces.map(() => 1);
    let mine = { hits: 0, built: 5, chicks: 2 }; // on show, before anybody plays
    let building = false; // the chapter about the snowman is running: three snowballs a piece
    let proud = 0;

    // ---- the chicks that walk behind the penguin
    const chicks = [0, 1, 2, 3, 4].map(() => {
      const g = stand(26, 43, 0);
      put(g, ball, down, [0, 0, 0.95], [0.82, 0.78, 0.92]);
      put(g, ball, mask, [0, -0.26, 0.85], [0.6, 0.6, 0.7]);
      put(g, ball, down, [0, 0, 1.95], [0.66, 0.62, 0.6]);
      for (const s of [-1, 1]) {
        put(g, ball, mask, [0.24 * s, -0.36, 1.95], [0.33, 0.28, 0.36]);
        put(g, ball, coal, [0.23 * s, -0.62, 2.03], [0.09, 0.06, 0.12]);
        put(g, ball, carrot, [0.34 * s, -0.4, 0.12], [0.32, 0.46, 0.12]);
        put(g, ball, down, [0.84 * s, 0, 1.05], [0.14, 0.32, 0.6]);
      }
      const beak = put(g, new T.ConeGeometry(0.16, 0.42, 10), carrot, [0, -0.78, 1.88], [1, 1, 1]);
      beak.rotation.x = Math.PI / 2;
      g.scale.setScalar(0.001);
      return { g, jump: 0, x: 26, y: 43 };
    });
    const trail = [];

    const seat = () => { mine = api.own(() => ({ hits: 0, built: 1, chicks: 1 })); };
    api.on('game:start', () => { building = false; proud = 0; seat(); });
    api.on('player', seat);
    api.on('bumper', () => {
      if (api.state.tilted || proud > 0) return;
      if (mine.built >= 5) { mine.built = 0; mine.hits = 0; }
      mine.hits++;
      if (mine.hits < (building ? 3 : api.settings.rolls)) return;
      mine.hits = 0;
      mine.built++;
      api.audio.play('plop', { n: mine.built });
      api.fx.burst(SX, SY, { color: '#ffffff', count: 16, z: 6 });
      if (mine.built < 5) return;
      proud = 12;
      api.score.add(10000, 'snowman', { x: SX, y: SY });
      api.hud.message('HELLO SNOWMAN', 1800, 3);
      api.audio.play('bells');
      api.part('kickR').on();
    });
    api.on('chapter', (e) => {
      if (e.id === 'snowman') {
        building = e.phase === 'start';
        if (building) { mine.built = 0; mine.hits = 0; proud = 0; }
      }
      if (e.phase !== 'complete') return;
      if (e.id === 'party') mine.chicks = Math.min(mine.chicks, 1); // the others go to bed
      else mine.chicks = Math.min(5, mine.chicks + 1);
      api.audio.play('cheep');
    });
    api.on('ball:launch', (e) => { if (!e.relaunch) api.part('floe').on(); }); // small hands need a moment to find the buttons
    api.on('gallery:clear', () => {
      if (api.state.tilted) return;
      api.part('floe').on();
      api.hud.message('ICE FLOE IS UP', 1500, 2);
    });
    api.on('mover', () => api.audio.play('squeak'));
    api.on('basket', () => api.audio.play('splash'));

    api.onFrame(({ dt, t }) => {
      proud = Math.max(0, proud - dt);
      pieces.forEach((g, i) => {
        const want = i < mine.built ? 1 : 0.001;
        size[+i] += (want - size[+i]) * Math.min(1, dt * 7);
        g.scale.setScalar(size[+i] + (want === 1 ? 0.35 * size[+i] * (1 - size[+i]) : 0));
        g.visible = size[+i] > 0.02;
        g.rotation.z = proud > 0 ? Math.sin(t * 7) * 0.05 * (i + 1) * 0.5 : 0; // he dances when he is finished
      });
      const p = api.part('penguin').state;
      if (!p) return;
      trail.unshift({ x: p.x, y: p.y, t });
      while (trail.length > 2 && t - trail[trail.length - 1].t > 6) trail.pop();
      chicks.forEach((c, i) => {
        const at = trail.find((s) => t - s.t > (i + 1) * 0.95) || trail[trail.length - 1];
        const step = at.x - c.x;
        c.x += step * Math.min(1, dt * 6);
        c.y += (at.y + 2.9 - c.y) * Math.min(1, dt * 6); // a little behind, so that nobody walks through anybody
        const near = api.ball.all().some((b) => Math.hypot(b.x - c.x, b.y - c.y) < 4.2); // they hop over the ball
        c.jump += ((near ? 1 : 0) - c.jump) * Math.min(1, dt * 16);
        const walk = t * 9 + i * 1.7;
        c.g.position.copy(api.pos(c.x, c.y, c.jump * 3.4 + Math.abs(Math.sin(walk)) * 0.16));
        c.g.rotation.set(0, Math.max(-0.7, Math.min(0.7, step * 0.8)), Math.sin(walk) * 0.09);
        const s = c.g.scale.x + ((i < mine.chicks ? 1 : 0.001) - c.g.scale.x) * Math.min(1, dt * 4);
        c.g.scale.setScalar(s);
        c.g.visible = s > 0.02;
      });
    });

    // ---- voices
    api.audio.define('squeak', (a) => {
      a.tone({ type: 'triangle', f: 760, f2: 1320, dur: 0.09, gain: 0.26, a: 0.01 });
      a.tone({ type: 'triangle', f: 1240, f2: 820, dur: 0.13, gain: 0.24, a: 0.01, t: 0.1 });
    });
    api.audio.define('cheep', (a) => {
      for (const [i, f] of [2300, 2700, 2450, 2900].entries()) a.tone({ f, f2: f * 1.28, dur: 0.07, gain: 0.1, a: 0.01, t: i * 0.13 });
    });
    api.audio.define('splash', (a) => {
      a.noise({ dur: 0.5, gain: 0.3, f: 1500, f2: 420, q: 0.7, a: 0.01 });
      for (let i = 0; i < 4; i++) a.tone({ f: 480 + i * 130, f2: 900 + i * 160, dur: 0.07, gain: 0.13, a: 0.01, t: 0.16 + i * 0.09 });
    });
    api.audio.define('plop', (a, p) => {
      a.noise({ dur: 0.12, gain: 0.3, type: 'lowpass', f: 900, f2: 240 });
      a.bell({ f: a.note((p && p.n) || 1, 1), gain: 0.2, dur: 0.5, t: 0.05 });
    });
    api.audio.define('bells', (a) => {
      for (let i = 0; i < 8; i++) a.bell({ f: a.note(5 + (i % 2) * 2, 1), gain: 0.1 + 0.05 * (i % 2), dur: 0.35, t: a.step ? i * 0.12 : 0, ratios: [1, 2.4, 3.9, 5.6] });
    });
  },
};
