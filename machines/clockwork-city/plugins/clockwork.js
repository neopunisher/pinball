// Clockwork City's own plugin: the dial, the wheels and the tower. Every shot moves the dial on by an hour. At twelve the
// clock strikes: the wheels are wound up a step, run faster and pay more. In the thirteenth hour they run backwards.
const GEARS = ['gearA', 'gearB', 'gearC'];
const MOST = 3; // steps the wheels can be wound up
export default {
  id: 'clockwork',
  name: 'Clockwork',
  kind: 'feature',
  description: 'Shots light the twelve hours of the dial. At twelve the gears are wound up: they run faster and pay more.',
  setup(api) {
    const own = () => api.own(() => ({ hour: 0, wound: 0, side: false }));
    const { lamps, game } = api;
    const finale = () => game.story?.name === 'THE THIRTEENTH HOUR';
    api.fx.smoke({ amount: 0 }); // so that all is ready when it strikes twelve
    api.audio.define('tock', (a, p) => {
      const hi = p.n % 2 ? 1 : 0.8;
      a.noise({ f: 2600 * hi, q: 3, dur: 0.03, gain: 0.3 });
      a.tone({ f: 900 * hi, f2: 500 * hi, dur: 0.05, gain: 0.14 });
    });
    api.audio.define('strike', (a) => {
      for (const i of [0, 1, 2, 3]) a.bell({ f: a.chord(i === 3 ? 0 : 2 - i, i === 3 ? -2 : -1, a.step(i, 0.36)), gain: 0.2, dur: 1.8, t: a.step(i, 0.36) });
      for (let i = 0; i < 14; i++) a.noise({ f: 1500 + i * 130, q: 5, dur: 0.02, gain: 0.12, t: i * 0.045 }); // the ratchet of the winding key
    });
    api.audio.define('bong', (a, p) => a.bell({ f: a.chord(0, -1), gain: 0.12 + 0.12 * (p.k || 0), dur: 1.4 }));
    let jolt = 0; // a hit on the tower makes its hands tremble
    api.on('bash', (e) => {
      if (e.id !== 'tower') return;
      jolt = Math.min(1, 0.3 + e.speed / 300);
      api.audio.play('bong', { k: jolt });
    });
    const show = () => {
      const { hour } = own();
      for (let i = 1; i <= 12; i++) {
        if (i === hour + 1) lamps.pulse('h' + i, 1.6);
        else lamps.set('h' + i, i <= hour);
      }
    };
    const tick = (e) => {
      if (api.state.tilted) return;
      const me = own();
      me.hour++;
      api.audio.play('tock', { n: me.hour, pan: 0 });
      if (me.hour === 12) {
        me.hour = 0;
        const step = me.wound < MOST;
        if (step) me.wound++;
        const pay = 5000 + 5000 * me.wound;
        api.score.add(pay, 'clockwork', { x: 26, y: 41 });
        api.hud.message('TWELVE! GEARS X' + (1 + me.wound), 2200, 2);
        api.audio.play('strike');
        if (step) { // one steam piston for each, left and right by turns
          me.side = !me.side;
          api.part(me.side ? 'kickL' : 'kickR').on();
        }
        api.fx.smoke({ at: 'tower', color: '#f3e4c8', amount: 0.7, sec: 1.5 });
        lamps.show('radial', { x: 26, y: 41, dur: 1.4 });
        api.lights.flash('all', 0.6);
      }
      show();
    };
    api.on('roto', tick);
    api.on('hole', tick);
    api.on('vari', tick);
    api.on('ramp', (e) => { if (e.id === 'ramp' && e.phase === 'exit') tick(e); });
    api.on('popup', (e) => { if (e.phase === 'hit') tick(e); });
    api.on('disc', (e) => { const n = own().wound; if (n && e.speed > 1) api.score.add(100 * n, 'clockwork'); });
    api.on('ball:ready', show);

    // ---- what turns: teeth on the wheels, hands on the tower
    const T = api.THREE;
    const metal = (color, rough) => new T.MeshStandardMaterial({ color, metalness: 0.95, roughness: rough });
    const cut = (shape, depth) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2, curveSegments: 20 });
    const toothed = (r, n) => {
      const wheel = new T.Shape();
      for (let i = 0; i < n * 4; i++) {
        const a = ((i - 0.5) * Math.PI) / (n * 2);
        const q = i % 4 < 2 ? r + 0.3 : r - 0.42;
        if (!i) wheel.moveTo(q * Math.cos(a), q * Math.sin(a)); else wheel.lineTo(q * Math.cos(a), q * Math.sin(a));
      }
      const spokes = n > 20 ? 6 : 4;
      for (let i = 0; i < spokes; i++) {
        const [from, to] = [((i + 0.1) * Math.PI * 2) / spokes, ((i + 0.9) * Math.PI * 2) / spokes];
        const gap = new T.Path();
        gap.absarc(0, 0, r - 1.15, from, to, false);
        gap.absarc(0, 0, 1.6, to - 0.1, from + 0.1, true);
        gap.closePath();
        wheel.holes.push(gap);
      }
      return cut(wheel, 0.04);
    };
    /** A group on the table in which x goes to the right, y up the table and z up in the air. */
    const flat = (x, y, z) => {
      const g = api.addObject(new T.Group());
      g.position.copy(api.pos(x, y, z));
      g.rotation.x = -Math.PI / 2;
      return g;
    };
    const A = api.part('gearA').state?.def;
    const wheels = GEARS.map((id) => {
      const it = api.part(id).state;
      if (!it) return null;
      const { x, y, r } = it.def;
      const n = id === 'gearA' ? 24 : 16;
      const mesh = new T.Mesh(toothed(r, n), metal(id === 'gearA' ? '#d9a24a' : '#c4713f', 0.36));
      mesh.receiveShadow = true;
      flat(x, y, 0.03).add(mesh);
      // a tooth of the great wheel falls into a gap of the small one, wherever they stand
      const way = Math.atan2(y - A.y, x - A.x);
      const at = (way * 24) / (Math.PI * 2);
      const off = id === 'gearA' ? 0 : way + Math.PI - ((0.5 - at) * Math.PI * 2) / 16;
      return { it, mesh, off };
    });
    const FACE = {"x":24.3,"y":66.45,"z":7.2,"lean":1.07};
    const face = new T.Group();
    face.rotation.x = FACE.lean;
    flat(FACE.x, FACE.y, FACE.z).add(face);
    const hand = (len, wide, z, color) => {
      const s = new T.Shape();
      s.moveTo(-wide * 0.5, -0.4); s.lineTo(wide * 0.5, -0.4); s.lineTo(wide, len * 0.62); s.lineTo(0, len); s.lineTo(-wide, len * 0.62); s.closePath();
      const m = new T.Mesh(cut(s, 0.05), metal(color, 0.45));
      m.position.z = z;
      face.add(m);
      return m;
    };
    const hands = [hand(1.15, 0.2, 0.42, '#8a2f1c'), hand(1.85, 0.13, 0.52, '#2a1a10')];
    const cap = new T.Mesh(new T.SphereGeometry(0.2, 16, 10), metal('#e2ac4c', 0.3));
    cap.position.z = 0.6;
    face.add(cap);
    let was = false; // was it the thirteenth hour a moment ago?
    let hour = 0; // what the hands show, in hours
    api.onFrame(({ dt, t }) => {
      for (const w of wheels) if (w) w.mesh.rotation.z = w.it.angle + w.off;
      // in a chapter the minute hand runs from full to nothing with its time; in the thirteenth hour everything races backwards
      const { story } = game;
      const now = finale();
      if (now) {
        hour -= dt * 1.1;
        const at = ((Math.floor(hour) % 12) + 12) % 12;
        for (let i = 1; i <= 12; i++) lamps.set('h' + i, (i - at + 12) % 12 < 4);
      } else {
        const left = story && story.timeTotal ? story.timeLeft / story.timeTotal : 0;
        const goal = own().hour + left;
        hour += (goal - (((hour % 12) + 12) % 12)) * Math.min(1, dt * 5);
      }
      jolt *= Math.exp(-3 * dt);
      const shiver = jolt * 0.5 * Math.sin(t * 45);
      hands[0].rotation.z = -(hour * Math.PI) / 6 + shiver * 0.4;
      hands[1].rotation.z = -hour * Math.PI * 2 + shiver;
      if (was && !now) show();
      was = now;
      const pace = now ? -1.7 : (story?.name === 'RUNAWAY GEARS' ? 1.6 : 1) * (1 + 0.35 * own().wound);
      for (const id of GEARS) if (api.part(id).state.pace !== pace) api.part(id).on({ pace });
    });
  },
};
