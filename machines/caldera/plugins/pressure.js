// Caldera's own plugin: the pressure under the mountain. Bumpers raise it, the crater lets it out and pays for it, and
// whoever waits too long gets nothing: the mountain vents by itself, and lava runs down in front of the crater for a while.
const COLD = [0.35, 0.06, 0.02];
const HOT = [3.2, 1.1, 0.25];
export default {
  id: 'pressure',
  name: 'Pressure',
  kind: 'feature',
  description: 'Bumpers raise the pressure, the crater vents it for points and loads the cannon. At 100 the mountain blows by itself.',
  settings: [{ key: 'smoke', label: 'Smoke and embers', type: 'bool', default: true }],
  setup(api) {
    const { crater, cone } = { crater: api.layout.bowls[0], cone: 10.55 };
    const own = () => api.own(() => ({ level: 20 })); // every player has a mountain of their own
    let shown = 0;
    let next = 0;
    let shot = -99; // when the cannon last fired
    let lava = 0; // counts the floods, so that an old one does not end a new one
    let flooded = false;

    // a ring of fire on the rim, as bright as the pressure is high
    const glow = new api.THREE.MeshBasicMaterial({ color: '#ff5a1e' });
    const ring = new api.THREE.Mesh(new api.THREE.TorusGeometry(cone, 0.17, 10, 72, (230 * Math.PI) / 180), glow);
    ring.position.copy(api.pos(crater.x, crater.y, 5.75));
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = (-25 * Math.PI) / 180;
    api.addObject(ring);

    // the flood: a sheet of melt that creeps over the belt, with a crust that breaks up and closes again
    const zone = api.layout.zones[0].pts;
    const [left, foot] = zone[0];
    const [right, top] = zone[2];
    const sheet = new api.THREE.PlaneGeometry(right - left + 1.4, top - foot + 1.6, 34, 40);
    const spots = sheet.attributes.position;
    const tint = new api.THREE.BufferAttribute(new Float32Array(spots.count * 4), 4);
    sheet.setAttribute('color', tint);
    const melt = new api.THREE.Mesh(sheet, new api.THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    melt.position.copy(api.pos((left + right) / 2, (foot + top) / 2, 0.16));
    melt.rotation.x = -Math.PI / 2;
    melt.visible = false;
    api.addObject(melt);
    let flow = 0; // how much of it has come: 0..1
    const pour = (t) => {
      const [w, l] = [(right - left) / 2 + 0.7, (top - foot) / 2 + 0.8];
      for (let i = 0; i < spots.count; i++) {
        const [x, y] = [spots.getX(i), spots.getY(i)];
        const u = y + t * 4.5; // it runs down the table
        const n = Math.sin(x * 1.3 + Math.sin(u * 0.7) * 1.6) + Math.sin(u * 1.1 - x * 0.6) + 0.6 * Math.sin(x * 2.9 + u * 1.9);
        const k = Math.max(0, Math.min(1, 0.45 + n * 0.32));
        const edge = Math.min((w - Math.abs(x) + 0.3 * Math.sin(u)) / 1.1, (l - Math.abs(y)) / 1.2, (y - l + flow * 2.3 * l) / 1.5);
        tint.setXYZW(i, 0.12 + 1.9 * k * k, 0.02 + 0.75 * k * k * k, 0.01 + 0.12 * Math.pow(k, 5), Math.max(0, Math.min(1, edge)) * 0.95);
      }
      tint.needsUpdate = true;
    };

    const lamps = () => {
      const { level } = own();
      for (let i = 1; i <= 6; i++) {
        const full = level >= i * 16;
        if (level >= 84 && full) api.lamps.blink('p' + i, 6);
        else api.lamps.set('p' + i, full);
      }
    };
    const spew = (count, up) => api.fx.burst(crater.x, crater.y, { color: '#ff7a24', count, speed: 60, up });
    const calm = () => {
      if (!flooded) return;
      flooded = false;
      lava++;
      if (api.game.story?.name === 'THE LAVA FLOOD') return; // the chapter wants them where they are
      for (const id of ['lava', 'leap']) api.part(id).off();
    };
    const blow = () => {
      own().level = 0;
      lamps();
      api.quake(1, 1.6);
      api.audio.play('blast');
      api.lights.flash('all', 0.8);
      spew(60, 130);
      api.hud.message('TOO LATE  SHE BLOWS', 2000, 3);
      if (api.game.story) return;
      for (const id of ['lava', 'leap']) api.part(id).on();
      flooded = true;
      const mine = ++lava;
      api.after(14, () => { if (mine === lava) calm(); });
    };
    const raise = (by) => {
      if (api.state.tilted || api.state.mode !== 'play') return;
      const o = own();
      const was = o.level;
      o.level = Math.min(100, was + by);
      if (o.level >= 100) return blow();
      if (was < 84 && o.level >= 84) {
        api.hud.message('PRESSURE CRITICAL', 1500, 2);
        api.audio.play('rumble', { n: 2 });
      }
      lamps();
    };

    api.audio.define('rumble', (a, p) => {
      const n = p.n || 0;
      a.noise({ dur: 1.5 + n * 0.3, gain: 0.5, type: 'lowpass', f: 95 + n * 25, q: 1 });
      a.tone({ f: 38, f2: 27, dur: 1.4, gain: 0.24, type: 'sine', a: 0.2 });
    });
    api.audio.define('blast', (a) => {
      a.noise({ dur: 0.5, gain: 0.5, type: 'lowpass', f: 900, q: 0.7 });
      a.noise({ dur: 2.4, gain: 0.5, type: 'lowpass', f: 140, q: 0.8, t: 0.06 });
      a.tone({ f: 90, f2: 24, dur: 1.6, gain: 0.34, type: 'sine' });
    });
    api.audio.define('steam', (a, p) => a.noise({ dur: 0.5 + (p.n || 0) * 0.9, gain: 0.3, type: 'highpass', f: 2600, q: 0.8 }));
    api.audio.define('conch', (a) => {
      for (const [f, gain] of [[1, 0.2], [2, 0.09], [3, 0.03]]) a.tone({ f: a.note(0, 0) * f * 0.94, f2: a.note(0, 0) * f, dur: 1.1, gain, type: 'triangle', a: 0.14 });
    });

    api.on('bumper', () => raise(10));
    api.on('captive', () => raise(9));
    api.on('spinner', () => raise(2));
    api.on('standup', (e) => {
      const o = own();
      if (api.state.tilted) return;
      o.last = o.last && o.last !== e.id ? 'both' : e.id;
      if (o.last === 'both') {
        o.last = '';
        api.part('saveR').on();
        api.score.add(5000, 'vents', { x: e.x, y: e.y });
        api.hud.message('BOTH VENTS OPEN  RIGHT MAGNET LIT', 1800, 2);
      }
      o.level = Math.max(0, o.level - 10);
      lamps();
      api.audio.play('steam', { n: 0 });
      api.fx.smoke({ at: [e.x, e.y], amount: 0.5, color: '#e8f4f8', sec: 0.5 });
    });
    api.on('cannon', (e) => {
      if (e.phase !== 'fire') return;
      shot = api.physics.time;
      api.part('gun').off();
    });
    api.on('bowl', (e) => {
      if (e.phase !== 'drop' || api.state.tilted) return;
      const o = own();
      const hit = api.physics.time - shot < 7;
      const pays = Math.round(o.level) * 200 * (hit ? 2 : 1) + (hit ? 10000 : 0);
      shot = -99;
      api.score.add(pays, 'vent', { x: crater.x, y: crater.y - 10 });
      if (hit) api.hud.message('STRAIGHT BACK IN  ' + pays.toLocaleString('en-US'), 2000, 3);
      else if (o.level >= 20) api.hud.message('PRESSURE VENTED  ' + pays.toLocaleString('en-US'), 1800, 2);
      if (o.level >= 30) {
        api.part('gun').on();
        api.lights.flash('crater', 0.8);
        spew(40, 110);
      }
      api.audio.play('steam', { n: o.level / 100 });
      o.level = 0;
      lamps();
      calm();
    });
    api.on('ball:ready', () => { calm(); lamps(); });
    api.onFrame(({ t, dt }) => {
      const wild = api.game.story?.id === 'eruption' || api.game.story?.name === 'ERUPTION';
      const want = wild ? 100 : own().level;
      shown += (want - shown) * Math.min(1, (dt || 0.016) * 2);
      const k = (shown / 100) * (0.86 + 0.14 * Math.sin(t * (3 + shown * 0.09)));
      flow = Math.max(0, Math.min(1, flow + (api.part('lava').state.on ? 1.1 : -0.8) * (dt || 0.016)));
      melt.visible = flow > 0.01;
      if (melt.visible) pour(t);
      glow.color.setRGB(...COLD.map((c, i) => c + (HOT[+i] - c) * k));
      if (t < next || !api.settings.smoke || shown < 30) return;
      next = t + 1.5 + (100 - shown) * 0.05;
      if (shown > 60) spew(wild ? 34 : 8, 60 + shown * 0.6);
      api.fx.smoke({ at: [crater.x, crater.y], amount: shown / 320, color: wild ? '#b9a196' : '#aaa39f', hot: 1, r: 1.8, z: 5, sec: 1 });
    });
    return calm;
  },
};
