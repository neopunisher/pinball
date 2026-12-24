// Mood Swings' own plugin: the face itself. Its eyes follow the ball and change with the story, the
// things you hit throw out emoji, and the like buttons keep count.
const INK = '#2b1606';
// which eyes and eyebrows go with each mood; brow is [tilt, lift]
const MOODS = new Map([
  ['calm', { eyes: 'pupil' }],
  ['tickled', { eyes: 'happy' }],
  ['lovestruck', { eyes: 'heart' }],
  ['blown', { eyes: 'pupil', size: 0.5, brow: [0.25, 1.1] }],
  ['furious', { eyes: 'pupil', size: 0.85, brow: [-0.45, 0] }],
  ['dizzy', { eyes: 'spiral' }],
  ['party', { eyes: 'star' }],
  ['hurt', { eyes: 'cross' }],
  ['asleep', { eyes: 'shut' }],
]);
const POKED = ['😆', '🤪', '😜', '😝', '🙃'];

export default {
  id: 'moods',
  name: 'Moods',
  kind: 'feature',
  description: 'The face watches the ball and changes mood with the story. Hits throw out emoji, and every ten likes goes viral.',
  settings: [
    { key: 'emoji', label: 'Flying emoji', type: 'bool', default: true },
    { key: 'viral', label: 'Likes to go viral', type: 'range', min: 5, max: 30, step: 1, default: 10 },
  ],
  setup(api) {
    const T = api.THREE;
    const paint = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.35, ...o });
    const flat = (shape, depth = 0.16) => {
      const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
      g.rotateX(-Math.PI / 2); // drawn facing up, with y pointing up the table
      return g;
    };

    // ---- the things an eye can turn into ----
    const heart = new T.Shape();
    heart.moveTo(0, -1.7);
    heart.bezierCurveTo(-2.6, 0.1, -1.7, 2.1, 0, 0.9);
    heart.bezierCurveTo(1.7, 2.1, 2.6, 0.1, 0, -1.7);
    const star = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.9 : 2.0;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const line = (pts) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, 0.1, -y))), 48, 0.24, 8);
    const arc = (up) => line([-1, -0.6, 0, 0.6, 1].map((u) => [u * 1.7, up * (0.8 - 1.5 * u * u)]));
    const coil = line(Array.from({ length: 40 }, (_, i) => [Math.cos(i * 0.4) * i * 0.052, Math.sin(i * 0.4) * i * 0.052]));

    const eyes = [];
    const makeEye = (b, side) => {
      const g = new T.Group();
      g.position.copy(api.pos(b.x, b.y, 2.5));
      const white = new T.Mesh(new T.CylinderGeometry(2.6, 2.75, 0.3, 48), paint('#dfe3ea'));
      g.add(white);
      const looks = new Map();
      const look = (name, ...meshes) => {
        const h = new T.Group();
        h.position.y = 0.16;
        h.add(...meshes);
        h.visible = false;
        looks.set(name, h);
        g.add(h);
      };
      const ink = paint(INK);
      const glint = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.06, 20), paint('#ffffff'));
      glint.position.set(-0.4, 0.17, -0.45);
      look('pupil', new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 0.2, 36), ink), glint);
      look('happy', new T.Mesh(arc(1), ink));
      look('shut', new T.Mesh(arc(-1), ink));
      look('heart', new T.Mesh(flat(heart), paint('#ff2f6d', { emissive: '#ff2f6d', emissiveIntensity: 0.35 })));
      look('star', new T.Mesh(flat(star), paint('#ffb400', { emissive: '#ff9d00', emissiveIntensity: 0.4 })));
      look('spiral', new T.Mesh(coil, ink));
      look('cross', new T.Mesh(line([[-1.3, -1.3], [0, 0], [1.3, 1.3]]), ink), new T.Mesh(line([[-1.3, 1.3], [0, 0], [1.3, -1.3]]), ink));
      const brow = new T.Mesh(new T.CapsuleGeometry(0.36, 3.6, 6, 14), ink);
      brow.geometry.rotateZ(Math.PI / 2);
      g.add(brow);
      api.addObject(g);
      eyes.push({ g, b, side, looks, brow, hit: -9 });
    };
    const bumpers = api.layout.bumpers;
    makeEye(bumpers.find((b) => b.id === 'eyeL'), -1);
    makeEye(bumpers.find((b) => b.id === 'eyeR'), 1);
    const n = bumpers.find((b) => b.id === 'nose');
    const nose = new T.Mesh(new T.SphereGeometry(1.75, 40, 28), paint('#f0283c', { roughness: 0.2 }));
    nose.position.copy(api.pos(n.x, n.y, 2.3));
    api.addObject(nose);
    let noseHit = -9;

    // ---- which mood it is in ----
    let chapter = null;
    let brief = null; // a passing reaction, on top of the chapter's mood
    let briefEnd = 0;
    const react = (mood, sec) => { brief = mood; briefEnd = api.game.t + sec; };
    const mood = () => {
      if (api.state.tilted) return 'hurt';
      if (brief && api.game.t < briefEnd) return brief;
      if (api.state.mode === 'over') return 'asleep';
      return chapter || 'calm';
    };
    api.on('chapter', (e) => {
      chapter = e.phase === 'start' ? e.id : null;
      if (e.phase === 'complete') react('party', 1.6);
      else if (e.phase === 'fail') react('hurt', 1.2);
    });
    api.on('game:start', () => { chapter = null; brief = null; });
    api.on('ball:lost', () => react('hurt', 2));
    api.on('ball:saved', () => react('tickled', 1.4));

    api.onFrame(({ dt, t }) => {
      const name = mood();
      const m = MOODS.get(name) || MOODS.get('calm');
      const ball = api.physics.balls.find((b) => !b.held && b.z > 0);
      const blink = t % 4.3 < 0.13 ? 0.12 : 1;
      for (const e of eyes) {
        for (const [k, h] of e.looks) h.visible = k === m.eyes;
        const pupil = e.looks.get('pupil');
        // look at the ball, or wander about when there is none
        const dx = ball ? ball.x - e.b.x : Math.sin(t * 0.7) * 20;
        const dy = ball ? ball.y - e.b.y : Math.cos(t * 0.45) * 20;
        const far = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, dt * 14);
        const reach = Math.min(1, far / 8) * 1.2;
        pupil.position.x += ((dx / far) * reach - pupil.position.x) * k;
        pupil.position.z += ((-dy / far) * reach - pupil.position.z) * k;
        const size = m.size || 1;
        pupil.scale.set(size, 1, size * blink);
        const beat = 1 + 0.12 * Math.sin(t * 9);
        e.looks.get('heart').scale.set(beat, 1, beat);
        e.looks.get('star').rotation.y = t * 1.5;
        e.looks.get('spiral').rotation.y = -t * 5 * e.side;
        e.brow.visible = !!m.brow;
        if (m.brow) {
          const [tilt, lift] = m.brow;
          e.brow.position.set(0, 0.55, -2.1 - lift);
          e.brow.rotation.y = -tilt * e.side;
        }
        // a poke in the eye squeezes it shut for a moment
        const p = Math.max(0, 1 - (t - e.hit) / 0.22);
        e.g.scale.set(1 + 0.12 * p, 1 + 0.6 * p, 1 - 0.55 * p);
      }
      const q = Math.max(0, 1 - (t - noseHit) / 0.3);
      nose.scale.setScalar(1 + 0.3 * q * Math.abs(Math.cos(q * 9)));
    });

    // ---- reactions ----
    const fly = (e, text, size = 7) => { if (api.settings.emoji && e.x != null) api.fx.popup(e.x, e.y + 4, text, { size: size * 1.6, dur: 1.2 }); };
    let pokes = 0;
    let likes = 0;
    api.on('bumper', (e) => {
      const eye = eyes.find((x) => x.b.id === e.id);
      if (eye) eye.hit = api.game.t;
      else noseHit = api.game.t;
      api.audio.play(eye ? 'boing' : 'honk');
      pokes++;
      if (pokes % 3 === 0) fly(e, POKED[+((pokes / 3) % POKED.length)]);
    });
    api.on('hole', (e) => {
      react('tickled', 1);
      api.audio.play('gulp');
      fly(e, '😋', 9);
    });
    api.on('tunnel', (e) => {
      if (e.phase !== 'exit') return;
      api.audio.play('toot');
      fly(e, '💨', 9);
      api.fx.burst(e.x, e.y, { color: '#c98a5a', count: 22, speed: 45, up: 50 });
    });
    api.on('bash', (e) => {
      if (e.id !== 'poop') return;
      api.audio.play('toot');
      fly(e, '💩', 9);
    });
    api.on('ramp', (e) => { if (e.phase === 'exit') fly(e, '🤯', 9); });
    api.on('magnet', (e) => { if (e.phase === 'grab') fly(e, '😍', 10); });
    api.on('ball:lost', () => fly({ x: api.layout.width / 2, y: 12 }, '😭', 12));
    api.on('standup', (e) => {
      likes++;
      fly(e, '👍', 8);
      if (likes % api.settings.viral === 0) {
        api.score.add(10000, 'likes', { x: e.x, y: e.y });
        api.hud.message('GONE VIRAL  10,000', 2000, 3);
        api.lights.flash('all', 0.6);
        react('party', 2);
      } else api.hud.message(likes === 1 ? '1 LIKE' : likes + ' LIKES', 1100, 1);
    });
    api.on('game:start', () => { likes = 0; pokes = 0; });

    // ---- voices ----
    api.audio.define('boing', (a) => {
      a.tone({ f: 260, f2: 720, dur: 0.12, gain: 0.14, type: 'triangle' });
      a.tone({ f: 720, f2: 380, dur: 0.16, gain: 0.1, type: 'triangle', t: 0.11 });
    });
    api.audio.define('honk', (a) => {
      a.tone({ f: 330, f2: 300, dur: 0.13, gain: 0.1, type: 'sawtooth' });
      a.tone({ f: 233, f2: 215, dur: 0.18, gain: 0.1, type: 'sawtooth', t: 0.14 });
    });
    api.audio.define('gulp', (a) => {
      a.tone({ f: 420, f2: 110, dur: 0.16, gain: 0.26, type: 'sine' });
      a.tone({ f: 160, f2: 330, dur: 0.1, gain: 0.18, type: 'sine', t: 0.19 });
    });
    api.audio.define('toot', (a) => {
      for (let i = 0; i < 7; i++) a.tone({ f: 96 - i * 4, f2: 78 - i * 3, dur: 0.05, gain: 0.16, type: 'sawtooth', t: i * 0.045 });
      a.noise({ dur: 0.3, gain: 0.06, type: 'lowpass', f: 500 });
    });
    api.audio.define('kiss', (a) => {
      a.noise({ dur: 0.05, gain: 0.2, type: 'bandpass', f: 2600, q: 4 });
      a.tone({ f: 900, f2: 1900, dur: 0.09, gain: 0.14, type: 'sine', t: 0.03 });
    });
    api.audio.define('giggle', (a) => {
      [0, 1, 2, 3, 4].forEach((i) => a.tone({ f: 760 - i * 45, f2: 560 - i * 40, dur: 0.08, gain: 0.13, type: 'triangle', t: i * 0.11 }));
    });
  },
};
