// The Lump: something friendly under the quilt. Asleep it lies in the middle and purrs. Stroked three times it wakes up and
// comes for the ball; when it has it on its back it walks round behind the chest of drawers and hands it up to the moon.
// Also here: the night-light, which goes out in every dream, the feathers of the pillow fight, and all the voices.
const HOME = [18, 50];
const WAY = [[18.6, 58], [18.4, 71], [10.2, 77.2]]; // to the pool of moonlight, between the drawers and the night-light
const HIDING = [[13.5, 49.5], [36.5, 50.5], [26, 66], [24, 49]];
const FAST = 190; // cm/s: a ball that goes faster rolls off its back again
const FEATHERS = 64;

export default {
  id: 'lump',
  name: 'The Lump',
  kind: 'feature',
  description: 'Something friendly lives under the quilt. Stroke it until it wakes, and it carries the ball to the moon.',
  settings: [{ key: 'strokes', label: 'Strokes until it wakes', type: 'range', min: 1, max: 8, step: 1, default: 5 }],
  setup(api) {
    const T = api.THREE;
    const own = () => api.own(() => ({ strokes: 0, awake: false, rides: 0 }));
    let mode = 'sleep'; // awake: it follows the ball. carry, hide and play: what it says
    let since = 0;
    let carried = null;
    let leg = 0;
    let rest = 0; // s until it takes another ball
    let snore = 2;
    let spot = api.game.nth % 4; // where it hides first: another place in every game (this is set up anew before each)
    let still = 0;
    let turning = 0;
    let side = 1;
    let dream = null; // the chapter that is running
    const need = () => Math.min(14, api.settings.strokes + 3 * own().rides); // the more it has carried, the sounder it sleeps
    const lump = () => api.part('lump').state;
    const face = (pose, sec) => api.part('face').on({ pose, sec });

    const lamps = () => {
      const o = own();
      for (let i = 1; i <= 3; i++) {
        if (mode === 'sleep') api.lamps.set('zed' + i, o.strokes * 3 >= i * need());
        else api.lamps.pulse('zed' + i, 1.2);
      }
      if (mode === 'awake' || mode === 'carry') api.lamps.blink('shotMoon', 1.5);
      else api.lamps.set('shotMoon', false);
    };
    const be = (to) => {
      if (to !== mode) since = 0;
      mode = to;
      if (to !== 'carry') carried = null;
      const l = lump();
      if (l && to !== 'hide') l.on = true;
      if (to === 'sleep') face('sleep');
      else if (to === 'awake' || to === 'hide') face('rest');
      else face('open');
      lamps();
    };
    const usual = () => be(dream === 'hide' ? 'hide' : dream === 'fight' ? 'play' : own().awake ? 'awake' : 'sleep');

    /** Where it is to crawl, and how fast. */
    const go = (l, x, y, speed) => {
      l.goal = [x, y];
      const d = Math.hypot(x - l.px, y - l.py);
      l.cfg.speed = d < 2.2 ? 0.5 : Math.min(speed, 4 + d * 4);
    };
    const moves = new Map([
      ['sleep', (l) => {
        // a ball that comes to rest against it tickles: it turns over, and the ball rolls on
        const near = api.ball.all().some((b) => b.alive && !b.ride && !b.held && Math.hypot(b.vx, b.vy) < 9 && Math.hypot(b.x - l.px, b.y - l.py) < 9.5);
        still = near ? still + 1 / 60 : 0;
        if (still > 1.1 || turning > 0) {
          if (still > 1.1) { still = 0; turning = 1.6; side = -side; }
          l.goal = [HOME[0] + 9 * side, HOME[1] + 3];
          l.cfg.speed = 26;
        } else go(l, HOME[0], HOME[1], 14);
      }],
      ['awake', (l, b) => {
        if (!b) { go(l, HOME[0], HOME[1], 14); return; }
        go(l, b.x, b.y, 24);
        if (rest > 0 || Math.hypot(b.x - l.px, b.y - l.py) > 4.2 || Math.hypot(b.vx, b.vy) > FAST || b.z > b.r + 3) return;
        be('carry');
        carried = b;
        leg = l.py > 68 && l.px < 22 ? 2 : l.py > 60 && l.px < 22 ? 1 : 0;
        api.audio.play('giggle', { n: 3 });
        api.hud.message('UP WE GO', 1600, 3);
      }],
      ['carry', (l) => {
        const b = carried;
        if (!b || !b.alive || b.ride || b.held || since > 9 || Math.hypot(b.x - l.px, b.y - l.py) > 6.5) { rest = 2.5; usual(); return; }
        const [x, y] = WAY[+leg];
        l.goal = [x, y];
        l.cfg.speed = 30;
        if (leg < 2 && Math.hypot(x - l.px, y - l.py) < 3) leg++;
      }],
      ['hide', (l, b) => {
        const [x, y] = HIDING[+spot];
        go(l, x, y, 20);
        if (l.on && since > 7) { l.on = false; since = 0; }
        if (l.on || l.k > 0 || since < 0.8) return;
        spot = (spot + 1 + Math.floor(api.rand() * 3)) % 4;
        const [u, v] = HIDING[+spot];
        if (b && Math.hypot(b.x - u, b.y - v) < 9) return; // never right under the ball: that would throw it
        l.px = u; l.py = v; l.goal = [u, v];
        l.on = true;
        since = 0;
        api.audio.play('peep');
      }],
      ['play', (l, b) => { if (b) go(l, b.x, b.y, 32); else go(l, HOME[0], HOME[1], 20); }],
    ]);

    // a ball on its back is held there, as if by two soft arms
    api.table.addForce((b, h) => {
      if (b !== carried) return;
      const l = lump();
      b.vx += ((l.px - b.x) * 420 - (b.vx - l.go * Math.cos(l.way)) * 34) * h;
      b.vy += ((l.py - b.y) * 420 - (b.vy - l.go * Math.sin(l.way)) * 34) * h;
    });

    api.on('lurker', (e) => {
      if (e.phase !== 'touch' || api.state.tilted) return;
      const o = own();
      if (mode === 'sleep') {
        o.strokes++;
        api.audio.play('giggle', { n: o.strokes });
        api.fx.popup(e.x, e.y + 3, o.strokes < need() ? 'HEE HEE' : 'HELLO', { color: '#ffe9a8', size: 3 });
        if (o.strokes >= need()) {
          o.awake = true;
          be('awake');
          api.hud.message('THE LUMP IS AWAKE', 1800, 3);
          api.score.add(3000, 'lump', { x: e.x, y: e.y });
          rest = 0.6;
        }
        lamps();
      } else if (mode === 'hide') {
        api.audio.play('giggle', { n: 4 });
        api.fx.popup(e.x, e.y + 3, 'FOUND', { color: '#ffe9a8', size: 3 });
        since = 7;
      } else if (mode === 'play') {
        if (rest > 0) return;
        rest = 1.4;
        api.audio.play('boing');
        const b = e.ball;
        b.vy = Math.max(b.vy, 110 + 60 * api.rand()); // it is on your side: it throws them back up
        fluff(e.x, e.y, 8);
      }
    });
    api.on('hole', (e) => {
      if (e.id !== 'pad' || api.state.tilted) return;
      const o = own();
      const brought = mode === 'carry';
      if (brought) { o.awake = false; o.strokes = 0; o.rides++; }
      api.score.add(brought ? 10000 + 5000 * Math.min(o.rides, 5) : 5000, 'moon', { x: e.x, y: e.y });
      api.hud.message(brought ? 'A RIDE ON THE MOON' : 'THE MOON SAW YOU', 2200, 3);
      api.audio.play('stars');
      if (brought) { usual(); face('open', 4); }
    });
    api.on('portal', (e) => {
      if (e.phase !== 'out' || dream !== 'closet') return; // every time through, small or very large
      const small = !(e.ball.r < 1.2);
      api.ball.change(e.ball, small ? { size: 0.68 } : { size: 1.5, of: 'rubber' }, 0.35);
      api.audio.play(small ? 'peep' : 'boing');
    });
    api.on('chapter', (e) => {
      if (e.phase === 'start') {
        dream = e.id;
        api.audio.play('yawn');
      } else {
        if (e.phase === 'complete') { face('open', 4); api.audio.play('giggle', { n: 5 }); if (e.id === 'fight') fluff(26, 60, 30); }
        if (dream === 'closet') for (const b of api.ball.all()) api.ball.change(b, null, 0.4);
        dream = null;
      }
      const l = lump();
      if (l) l.on = true;
      if (mode !== 'carry') usual();
    });
    api.on('bank:complete', () => {
      if (api.state.tilted) return;
      api.part('kickR').on(); // a clean pair of socks for the right side
      api.hud.message('ALL SOCKS FOUND  KICKBACK LIT', 1800, 3);
    });
    api.on('jackpot', (e) => fluff(e.x ?? 26, e.y ?? 60, 24));
    for (const n of ['bumper', 'sling']) api.on(n, (e) => { if (dream === 'fight') fluff(e.x ?? 26, e.y ?? 40, 3); });
    api.on('game:start', () => { dream = null; });
    api.on('ball:ready', (e) => { if (!e.relaunch) { rest = 0; usual(); } });
    api.on('ball:launch', (e) => { if (!e.relaunch) api.part('pillow').on(); });

    // ---- the night-light: a moon of milky glass on its foot
    const glass = new T.MeshStandardMaterial({ color: '#fff0cc', emissive: '#ffbe5c', emissiveIntensity: 1, roughness: 0.35 });
    const lamp = new T.Mesh(new T.SphereGeometry(2.35, 40, 28), glass);
    lamp.position.copy(api.pos(26, 70.6, 5.9));
    lamp.castShadow = true;
    api.addObject(lamp);
    let glow = 1;

    // ---- feathers
    const shape = new T.Shape();
    shape.moveTo(0, -1.1);
    shape.quadraticCurveTo(0.55, -0.2, 0.1, 1.1);
    shape.quadraticCurveTo(-0.6, 0.1, 0, -1.1);
    const down = new T.InstancedMesh(new T.ShapeGeometry(shape, 6), new T.MeshStandardMaterial({ color: '#fff4e0', roughness: 1, side: T.DoubleSide }), FEATHERS);
    down.frustumCulled = false;
    down.visible = false;
    api.addObject(down);
    const flying = Array.from({ length: FEATHERS }, () => ({ x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, life: 0, a: 0 }));
    let next = 0;
    const fluff = (x, y, n) => {
      for (let i = 0; i < n; i++) {
        const f = flying[+(next++ % FEATHERS)];
        const a = api.rand() * 6.28;
        const v = 6 + 16 * api.rand();
        f.x = x; f.y = y; f.z = 2; f.a = a;
        f.u = v * Math.cos(a); f.v = v * Math.sin(a); f.w = 14 + 12 * api.rand();
        f.life = 4 + 2 * api.rand();
      }
    };
    const one = new T.Object3D();
    const float = (dt) => {
      let any = false;
      flying.forEach((f, i) => {
        if (f.life > 0) {
          any = true;
          f.life -= dt;
          const k = Math.exp(-1.6 * dt);
          f.u *= k; f.v *= k;
          f.w = f.w * k - 6 * dt; // so light that it soon sinks no faster than this
          f.a += dt;
          f.x += (f.u + 5 * Math.sin(f.a * 2.1 + i)) * dt;
          f.y += f.v * dt;
          f.z = Math.max(0.15, f.z + f.w * dt);
        }
        one.position.copy(api.pos(f.x, f.y, f.z));
        one.rotation.set(-1.2 + 0.6 * Math.sin(f.a * 2.1 + i), i, 0.7 * Math.cos(f.a * 1.7 + i));
        one.scale.setScalar(f.life > 0 ? Math.min(1, f.life) : 0.0001);
        one.updateMatrix();
        down.setMatrixAt(i, one.matrix);
      });
      down.visible = any;
      down.instanceMatrix.needsUpdate = true;
    };

    api.onFrame(({ dt }) => {
      since += dt;
      rest = Math.max(0, rest - dt);
      turning = Math.max(0, turning - dt);
      const l = lump();
      if (l) {
        let b = null; // the lowest ball that is out on the quilt
        for (const o of api.ball.all()) if (o.alive && !o.ride && !o.held && o.y > 41 && o.y < 80 && o.x < 44 && (!b || o.y < b.y)) b = o;
        moves.get(mode)(l, b);
        if (mode === 'sleep' && api.state.mode === 'play' && (snore -= dt) < 0) {
          snore = 3.6;
          api.audio.play('purr');
          api.fx.popup(l.px + 4, l.py + 5, 'Z', { color: '#c9b8ff', size: 2.6, dur: 1.8 });
        }
      }
      if (dream === 'fight' && api.rand() < dt * 5) fluff(4 + 44 * api.rand(), 45 + 45 * api.rand(), 1);
      glow += ((dream && dream !== 'fight' ? 0.05 : 1) - glow) * Math.min(1, dt * 3);
      glass.emissiveIntensity = glow;
      float(dt);
    });

    // ---- voices
    api.audio.define('giggle', (a, p) => {
      const up = 1 + 0.08 * Math.min(6, p.n || 0);
      for (let i = 0; i < 4; i++) a.tone({ type: 'triangle', f: (520 + (i % 2) * 90 + i * 35) * up, f2: (640 + i * 30) * up, dur: 0.09, gain: 0.16, t: i * 0.105, a: 0.012 });
    });
    api.audio.define('purr', (a) => { for (let i = 0; i < 12; i++) a.tone({ type: 'triangle', f: 64 + 5 * Math.sin(i / 3.5), f2: 56, dur: 0.07, gain: 0.05 + 0.05 * Math.sin((Math.PI * i) / 12), t: i * 0.075, a: 0.02 }); });
    api.audio.define('yawn', (a) => { a.tone({ type: 'triangle', f: 230, f2: 420, dur: 0.6, gain: 0.12, a: 0.2 }); a.tone({ type: 'triangle', f: 420, f2: 170, dur: 0.9, gain: 0.12, t: 0.55, a: 0.05 }); });
    api.audio.define('peep', (a) => { a.tone({ f: 700, f2: 1250, dur: 0.14, gain: 0.14, a: 0.01 }); a.tone({ f: 1250, f2: 900, dur: 0.12, gain: 0.1, t: 0.13, a: 0.01 }); });
    api.audio.define('boing', (a) => { a.tone({ type: 'triangle', f: 130, f2: 330, dur: 0.24, gain: 0.26, a: 0.005 }); a.noise({ dur: 0.12, gain: 0.16, type: 'lowpass', f: 700, q: 0.7 }); });
    api.audio.define('baa', (a) => { for (let i = 0; i < 7; i++) a.tone({ type: 'sawtooth', f: 330 + (i % 2) * 26, f2: 310, dur: 0.075, gain: 0.05, t: i * 0.07, a: 0.01 }); });
    api.audio.define('stars', (a) => { for (let i = 0; i < 9; i++) a.tone({ f: a.chord(i % 4, 1 + Math.floor(i / 4)), dur: 0.7, gain: 0.08, t: i * 0.11, a: 0.004 }); });
    usual();
    return () => { const l = lump(); if (l) l.on = l.cfg.on; };
  },
};
