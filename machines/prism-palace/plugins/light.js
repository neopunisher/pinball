// The light of the palace. It turns the beams, opens and closes the door before the heart, plays the harp when the ball
// crosses a beam, and splits the light that falls through a ball of glass.
const STEP = 21; // degrees that a mirror turns a beam
const STEPS = 2; // so many of them, and it is on its crystal
const DEG = 180 / Math.PI;
// chapter, how far round it is turned with every step, its colour, its note on the harp
const RAYS = [
  { id: 'red', chapter: 'ruby', dir: -1, color: '#ff3048', note: 0, name: 'RUBY' },
  { id: 'amber', chapter: 'topaz', dir: 1, color: '#ffa31a', note: 2, name: 'AMBER' },
  { id: 'green', chapter: 'emerald', dir: 1, color: '#2dff8a', note: 4, name: 'EMERALD' },
  { id: 'blue', chapter: 'sapphire', dir: -1, color: '#2f8bff', note: 6, name: 'SAPPHIRE' },
  { id: 'violet', chapter: 'amethyst', dir: -1, color: '#b04dff', note: 8, name: 'AMETHYST' },
];
// where the amber beam points for each goal of its chapter
const WAY = [['WEST HALL', [4, 62]], ['GLASS STAIRS', [13, 60]], ['THE HEART', [26, 57]]];

export default {
  id: 'light',
  name: 'Beams and harp',
  kind: 'feature',
  description: 'Mirrors turn the beams on to their crystals. Each colour that is won stays on the table as the string of a harp: three of them crossed in a row play a chord, and a floor of light closes the drain.',
  settings: [{ key: 'fans', label: 'Light in the room', type: 'bool', default: true }],
  setup(api) {
    const { THREE } = api;
    let first = 0; // the colour this game begins with, as the story counts it: the next one in every game
    const fresh = () => ({ at: Math.max(0, first), lit: true, turns: 0, played: [], won: [], sides: [], guard: 0 });
    const own = () => api.own(fresh);
    let run = null; // the chapter that is running
    let glow = 0; // counts the changes of the room, so that an old one does not end a new one
    let last = ''; // what the beams were last told
    let doorOpen = null;
    let quiet = 0; // no chord before this moment
    const crossed = new Map(); // when the ball last crossed a beam

    const home = (i) => {
      const { x, y, aims } = api.layout.lasers[+i];
      return Math.atan2(aims[0].y - y, aims[0].x - x) * DEG;
    };
    /** The colour that comes next, or 5: all of them are played. */
    const next = () => {
      const o = own();
      for (let k = 0; k < 5; k++) if (!o.played.includes((o.at + k) % 5)) return (o.at + k) % 5;
      return 5;
    };

    // ---- the beams and the door ----
    const beams = (sec = 0.7) => {
      const o = own();
      const n = next();
      const idle = api.state.mode !== 'play';
      const all = idle || run === 'white';
      const off = o.lit ? 0 : STEPS - Math.min(STEPS, o.turns);
      const want = RAYS.map((r, i) => {
        if (all || run === r.chapter) return 0;
        if (!run && (n === i || n === 5)) return off;
        return o.won.includes(i) ? 0 : -1; // -1: dark
      });
      const now = want.join() + run;
      if (now === last) return;
      last = now;
      RAYS.forEach((r, i) => {
        const w = want[+i];
        if (w < 0) api.part(r.id).off();
        else api.part(r.id).on({ angle: home(i) + r.dir * STEP * w, sec });
      });
    };
    const inside = (b) => Math.hypot(b.x - 26, b.y - 64.5) < 7.6 && b.y > 56.2;
    const door = () => {
      const goal = api.game.story?.goal || '';
      const open = api.state.mode === 'play' && (run ? run === 'white' || goal.includes('HEART') : own().lit) || api.ball.all().some(inside); // closed while nobody plays
      if (open === doorOpen) return;
      doorOpen = open;
      if (open) api.part('door').off();
      else api.part('door').on();
    };
    const room = (color, sec, more) => {
      if (!api.settings.fans || run) return;
      const mine = ++glow;
      api.room({ color, level: 0.9, haze: 0.6, sweep: 0.1, ...more }, 0.5);
      api.after(sec, () => { if (mine === glow && !run) api.room(null); });
    };
    const again = () => { last = ''; doorOpen = null; beams(); };

    const turned = () => {
      const o = own();
      if (run || o.lit || api.state.tilted) return;
      o.turns++;
      api.audio.play('turn', { n: o.turns });
      const n = next();
      const ray = RAYS.at(Math.min(n, 4));
      if (o.turns >= STEPS) {
        o.lit = true;
        api.lights.flash('heart', 0.8);
        api.after(0.7, () => api.audio.play('voice', { note: ray.note }));
        room(n === 5 ? '#ffffff' : ray.color, 3);
      } else api.hud.message('ONE MORE TURN', 1300, 2);
      beams();
    };

    // ---- sounds: a glass harmonica, struck glass, a deep machine ----
    const glass = (a, f, gain, dur, t = 0) => {
      a.tone({ f, dur, gain, type: 'sine', a: 0.05, t });
      a.tone({ f: f * 2.003, dur: dur * 0.7, gain: gain * 0.35, type: 'sine', a: 0.08, t });
      a.tone({ f: f * 5.1, dur: 0.12, gain: gain * 0.15, type: 'sine', t });
    };
    api.audio.define('harp', (a, p) => glass(a, a.note(p.note || 0, 1), 0.2, 1.5));
    api.audio.define('voice', (a, p) => {
      glass(a, a.note(p.note || 0, 0), 0.24, 3);
      glass(a, a.note((p.note || 0) + 4, 1), 0.12, 2.6, 0.12);
      a.tone({ f: a.note(0, -2), dur: 2.4, gain: 0.16, type: 'sawtooth', a: 0.4 });
    });
    api.audio.define('chordAll', (a, p) => {
      for (let i = 0; i < (p.n || 5); i++) glass(a, a.note(i * 2, 1), 0.15, 3.2, i * 0.07);
      a.tone({ f: a.note(0, -2), f2: a.note(0, -1), dur: 2, gain: 0.2, type: 'sawtooth', a: 0.3 });
    });
    api.audio.define('turn', (a, p) => {
      a.noise({ dur: 0.35, gain: 0.16, type: 'bandpass', f: 900, f2: 2600, q: 4 });
      glass(a, a.note(2 * (p.n || 1), 1), 0.14, 0.8, 0.18);
    });
    api.audio.define('shatter', (a) => {
      for (let i = 0; i < 9; i++) a.tone({ f: 1800 + ((i * 977) % 2600), dur: 0.25 + (i % 4) * 0.12, gain: 0.07, type: 'sine', t: i * 0.028 });
      a.noise({ dur: 0.4, gain: 0.3, type: 'highpass', f: 4200, q: 0.8 });
    });
    api.audio.define('laserCut', () => {}); // the harp takes the place of the usual sizzle
    api.audio.define('laserHit', (a) => a.tone({ f: a.note(4, 2), dur: 0.5, gain: 0.05, type: 'sine', a: 0.03 }));

    // ---- a ball of glass in a beam: the colours that come out of it ----
    const spread = 7;
    const fanShape = new THREE.BufferGeometry();
    const [at, tint] = [[], []];
    for (let i = 0; i < spread; i++) {
      const c = new THREE.Color().setHSL(i / (spread + 1.2), 1, 0.55);
      const [a0, a1] = [i, i + 1].map((k) => ((k / spread) * 2 - 1) * 0.5);
      at.push(0, 0, 0, Math.cos(a0) * 26, 0, -Math.sin(a0) * 26, Math.cos(a1) * 26, 0, -Math.sin(a1) * 26);
      tint.push(c.r, c.g, c.b, 0.9, c.r, c.g, c.b, 0, c.r, c.g, c.b, 0);
    }
    fanShape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    fanShape.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    fanShape.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4));
    const fan = new THREE.Mesh(fanShape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    fan.visible = false;
    api.addObject(fan);
    const split = { ball: null, from: null, k: 0 };

    // glass is hard to see on a black floor: it gathers what light there is into a bright spot under itself
    const spots = [0, 1, 2].map(() => {
      const spot = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.5, 40, 1), new THREE.MeshBasicMaterial({ color: '#7fb4e8', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      spot.rotation.x = -Math.PI / 2;
      spot.visible = false;
      return api.addObject(spot);
    });

    // ---- the great prism: white light falls into the cube, and what is won comes out on the other side ----
    const shafts = [{ color: '#eaf2ff', a: [-70, 92, 34], b: [22, 67, 9.4] }, ...RAYS.map((r, i) => ({ color: r.color, a: [30, 64, 9.4], b: [118, 84 - i * 15, 15 + i * 1.5] }))].map((s) => {
      const [a, b] = [api.pos(...s.a), api.pos(...s.b)];
      const stuff = new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, a.distanceTo(b), 8, 1, true), stuff);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      api.addObject(mesh);
      return stuff;
    });

    // ---- the light bridge: two threads of light beside the way of the ball, brighter while it is under way ----
    const way3 = api.layout.ramps.find((r) => r.id === 'bridge').path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const line = new THREE.CatmullRomCurve3(way3);
    const silk = new THREE.MeshBasicMaterial({ color: '#8fcaff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const side of [-1.7, 1.7]) {
      const thread = line.getSpacedPoints(70).map((p, i) => {
        const to = line.getTangentAt(i / 70);
        const l = Math.hypot(to.x, to.y) || 1;
        return api.pos(p.x - (to.y / l) * side, p.y + (to.x / l) * side, p.z);
      });
      api.addObject(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(thread), 140, 0.06, 6), silk));
    }
    let crossing = 0; // how brightly the bridge shines
    api.on('ramp', (e) => {
      if (e.id === 'bridge' && e.phase === 'enter') crossing = 1;
    });

    // ---- what happens ----
    api.on('standup', (e) => {
      if (api.state.tilted) return;
      turned();
      const o = own();
      if (!o.sides.includes(e.id)) o.sides.push(e.id);
      if (o.sides.length < 2) return;
      o.sides = [];
      for (const id of ['guardL', 'guardR']) api.part(id).on();
      api.score.add(5000, 'mirrors', { x: e.x, y: e.y });
      api.hud.message('OUTLANES CLOSED', 1800, 2);
      const mine = (o.guard = o.guard + 1);
      api.after(25, () => {
        if (o.guard === mine) for (const id of ['guardL', 'guardR']) api.part(id).off();
      });
    });
    api.on('kicker', (e) => {
      if (e.id === 'heart') api.part('cube').on({ pose: 'angry', sec: 2 });
    });
    api.on('shield', (e) => {
      if (e.id === 'door' && e.phase === 'hit') turned();
    });
    const chord = (n, e) => {
      quiet = api.physics.time + 20;
      crossed.clear();
      const pays = n * 2000;
      api.score.add(pays, 'chord', { x: e.x, y: e.y });
      api.hud.message(`CHORD OF ${n}`, 1300, 3);
      api.after(1.4, () => api.hud.message('DRAIN CLOSED', 1500, 2));
      api.audio.play('chordAll', { n });
      api.lights.flash('all', 0.6);
      api.part('floor').on();
      api.after(8, () => api.part('floor').off());
      if (!run) room('#ffffff', 3, { lasers: { n: 16, form: 'fan', color: '#cfe0ff', spread: 80 } });
    };
    api.on('laser', (e) => {
      const i = RAYS.findIndex((r) => r.id === e.id);
      if (i < 0 || api.state.mode !== 'play' || api.state.tilted) return;
      if (e.phase !== 'cut') return;
      const { x, y } = api.layout.lasers[+i];
      api.audio.play('harp', { note: RAYS.at(i).note });
      if (e.ball?.of === 'glass') {
        split.ball = e.ball;
        split.from = [x, y];
        split.k = 1;
        api.score.add(150, 'spectrum');
      }
      const t = api.physics.time;
      crossed.set(i, t);
      const n = [...crossed.values()].filter((s) => t - s < 3.5).length;
      if (n >= 3 && t > quiet && run !== 'white') chord(n, e);
    });
    api.on('chapter', (e) => {
      const o = own();
      const i = RAYS.findIndex((r) => r.chapter === e.id);
      if (e.phase === 'start') {
        run = e.id;
        o.lit = false;
        o.turns = 0;
      } else {
        run = null;
        if (i >= 0) o.played.push(i);
        if (i >= 0 && e.phase === 'complete') {
          o.won.push(i);
          api.audio.play('voice', { note: RAYS.at(i).note });
          room(RAYS.at(i).color, 4, { lasers: { n: 16, form: 'fan', color: RAYS.at(i).color, spread: 80 } });
        }
        if (e.id === 'white') { // the story begins again
          o.played = [];
          o.won = [];
        }
      }
      beams();
    });
    api.on('sling', () => {
      const n = next();
      if (run || n === 5) return;
      own().at = (n + 1) % 5;
      beams(0.4);
    });
    api.on('game:start', () => { first = api.game.nth % 5; run = null; own().at = first; again(); });
    api.on('player', () => { run = null; again(); });
    api.on('ball:end', () => { run = null; crossed.clear(); quiet = 0; });
    api.on('ball:ready', () => {
      // a chapter that goes on with this ball says so on the backglass, no event does
      run = RAYS.find((r) => r.name === api.game.story?.name)?.chapter || (api.game.story ? 'white' : null);
      again();
    });
    api.on('game:over', () => { run = null; again(); });

    let swing = 0;
    let way = '';
    api.onFrame(({ t, dt = 0.016 }) => {
      beams();
      door();
      if (run === 'ruby' && t > swing) { // a searchlight, to and fro
        swing = t + 2.2;
        const side = Math.floor(t / 2.2) % 2 ? 1 : -1;
        api.part('red').on({ angle: home(0) + side * 17 - 8, sec: 2.1 });
      }
      if (run === 'topaz') {
        const goal = api.game.story?.goal || '';
        const to = WAY.find(([say]) => goal.includes(say));
        if (to && goal !== way) api.part('amber').on({ to: to[1], sec: 0.6 });
        way = goal;
      } else way = '';
      if (split.ball && api.part('red').state) {
        const cut = RAYS.some((r) => api.part(r.id).state.cutBy === split.ball);
        split.k = Math.max(0, Math.min(1, split.k + (cut ? 8 : -5) * dt));
        fan.visible = split.k > 0.01;
        const { x, y, z } = split.ball;
        if (cut) fan.rotation.y = Math.atan2(y - split.from[1], x - split.from[0]);
        fan.position.copy(api.pos(x, y, z));
        fan.material.opacity = split.k * 0.75;
        if (!fan.visible) split.ball = null;
      }
      const clear = api.ball.all().filter((b) => b.of === 'glass');
      spots.forEach((s, i) => {
        const b = clear.at(i);
        s.visible = i < clear.length;
        if (s.visible) s.position.copy(api.pos(b.x, b.y, Math.max(0.05, b.z - b.r + 0.05)));
      });
      crossing = Math.max(0, crossing - dt * 0.4);
      silk.opacity = 0.2 + 0.6 * crossing;
      const o = own();
      const all = run === 'white' || api.state.mode !== 'play';
      shafts.forEach((s, i) => {
        const on = api.settings.fans && (i === 0 ? 0.12 : all || o.won.includes(i - 1) ? 0.26 : 0);
        s.opacity += (on * (0.92 + 0.08 * Math.sin(t * 1.7 + i)) - s.opacity) * Math.min(1, dt * 2);
      });
    });
    beams();
  },
};
