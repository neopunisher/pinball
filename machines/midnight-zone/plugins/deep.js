// Life on the sea bed: what a ride in a bubble is worth when the ball falls where it was meant to, the pearls in the clam, the
// urchin that a hit sends to sleep, and everything that moves by itself: the stalk of the anglerfish, the arms of the
// anemones, the plumes of the tube worms, and the shadow of something large.
const FALL = 6000; // popped over the clam, and in: times what the ride had stung, and one
const STRING = 50000; // five pearls
const NAP = 25; // seconds that an urchin sleeps
const CYAN = '#35f0e0';
const AMBER = '#ffb84a';
const PALE = '#c8f6ff';
export default {
  id: 'deep',
  name: 'Life On The Sea Bed',
  kind: 'feature',
  description: 'Pays for a fall into the clam, strings the pearls, lets the urchin sleep, and moves what lives down here.',
  setup(api) {
    const THREE = api.THREE;
    const own = () => api.own(() => ({ hints: 0, pearls: 0, naps: 0, knocks: 0 }));
    const rides = new Map(); // ball: what its ride has stung, and until when a fall into the clam is the player's doing
    let nap = 0; // until when the urchin sleeps
    let chapter = '';
    const string = () => { for (let i = 1; i <= 5; i++) api.lamps.set('pearl' + i, i <= own().pearls); };
    const pays = (n) => n.toLocaleString();

    api.audio.define('pearl', (a, p) => { for (let i = 0; i < 3; i++) a.bell({ f: a.note((p.n || 1) + 2 * i, 2), gain: 0.14, dur: 1, t: i * 0.08 }); });
    api.audio.define('asleep', (a) => { for (let i = 0; i < 3; i++) a.tone({ type: 'triangle', f: a.note(5 - 2 * i, 1), dur: 0.28, a: 0.03, gain: 0.12, t: i * 0.12 }); });
    api.audio.define('whale', (a) => { a.tone({ f: a.note(1, 0), f2: a.note(5, 0), dur: 0.55, a: 0.12, gain: 0.16 }); a.tone({ f: a.note(5, 0), f2: a.note(3, 0), dur: 0.55, a: 0.1, gain: 0.14, t: 0.5 }); });

    // ---- rides
    api.on('bubble', (e) => {
      if (e.phase === 'take') {
        rides.set(e.ball, { stung: 0, until: -1 });
        const me = own();
        if (me.hints < 3) api.hud.message('LAUNCH POPS THE BUBBLE', 1500, 2);
        me.hints += 1;
        api.lamps.flash(e.id === 'ventL' ? 'shotRide' : 'shotRideR', 0.8, 10);
      }
      const r = e.ball && rides.get(e.ball);
      if (!r) return;
      if (e.phase === 'sting') {
        r.stung = e.count;
        api.lamps.flash('shotSting', 0.5, 12);
        if (e.count > 1) api.hud.message(e.count + ' IN ONE RIDE', 1000, 2);
      }
      if (e.phase === 'pop') {
        if (e.by === 'button') r.until = api.game.t + 2.5;
        if (e.by === 'spike') api.hud.message('THE URCHIN POPPED IT  HIT IT AND IT SLEEPS', 2200, 2);
      }
    });
    api.on('ball:end', () => rides.clear());

    // ---- pearls: one for every ball the clam takes, five make a string
    api.on('kicker', (e) => {
      if (e.id !== 'clam') return;
      const me = own();
      me.pearls += 1;
      string();
      const r = rides.get(e.ball);
      if (r && r.until > api.game.t) {
        rides.delete(e.ball);
        const pay = FALL * (1 + Math.min(4, r.stung));
        api.score.add(pay, 'fall', { x: 13.4, y: 69.6 });
        api.hud.message('INTO THE CLAM  ' + pays(pay), 1700, 4);
        api.emit('deep', { phase: 'fall', stung: r.stung, x: 13.4, y: 69.6 });
        api.fx.ring(13.4, 69.6, { color: PALE, radius: 11, dur: 0.8 });
      }
      api.audio.play('pearl', { n: me.pearls });
      api.fx.burst(13.4, 69.6, { color: '#ffffff', count: 12, speed: 40 });
      if (me.pearls < 5) { api.lamps.flash('pearl' + me.pearls, 1, 9); return; }
      me.pearls = 0;
      api.score.add(STRING, 'pearls', { x: 13.4, y: 69.6 });
      api.hud.message('A STRING OF PEARLS  ' + pays(STRING), 2200, 4);
      api.lamps.show('sparkle', { dur: 1.6, group: 'pearls' });
      if (!api.game.story) api.room({ color: PALE, level: 1.15, sweep: 0.2 }, 2);
      api.after(1.7, string);
    });
    api.on('ball:ready', string);
    api.on('game:start', () => { rides.clear(); nap = 0; chapter = ''; string(); });

    // ---- the urchin sleeps for a while when a ball hits it, and then the way to the crown is open
    api.on('impact', (e) => {
      if (e.id !== 'urchin' || !(e.speed > 25) || nap > api.game.t || !api.part('urchin').state.on) return;
      nap = api.game.t + NAP;
      api.part('urchin').off();
      api.audio.play('asleep');
      api.lamps.flash('shotUrchin', NAP, 2);
      api.score.add(2500, 'urchin', { x: e.x, y: e.y });
      api.emit('deep', { phase: 'asleep', x: e.x, y: e.y });
      const me = own();
      if (me.naps < 2) api.hud.message('THE URCHIN SLEEPS  THE WAY UP IS OPEN', 1900, 2);
      me.naps += 1;
    });
    const wake = () => { nap = 0; if (chapter !== 'bloom' && chapter !== 'glow') api.part('urchin').on(); };

    // ---- all the worms are in: the vents are busy for a while
    api.on('bank:complete', () => {
      if (chapter) return;
      api.hud.message('THE VENTS ARE BUSY', 1500, 2);
      for (const v of ['ventL', 'ventR']) api.part(v).on({ every: 1.8, breathe: true });
      api.after(14, () => { if (!chapter) { api.part('ventL').on({ every: 4.6 }); api.part('ventR').on({ every: 5.4 }); } });
    });

    // ---- a knock on the shell of the clam, or on the whelks, and the vent on that side breathes
    api.on('standup', (e) => {
      const v = e.id === 'knock' ? 'ventL' : e.id === 'whelk1' || e.id === 'whelk2' ? 'ventR' : null;
      if (!v || !api.part(v).state.on) return;
      api.part(v).on({ breathe: true });
      api.lamps.flash(v === 'ventL' ? 'shotRide' : 'shotRideR', 1, 8);
      const me = own();
      if (me.knocks < 2) api.hud.message('A KNOCK, AND THE VENT BREATHES', 1400, 1);
      me.knocks += 1;
    });

    // ---- the stalk of the anglerfish: it bows from the fish's forehead to the lure, wherever that is
    const joints = [];
    const skin = new THREE.MeshStandardMaterial({ color: '#5a3358', roughness: 0.6 });
    const shape = new THREE.CylinderGeometry(0.16, 0.2, 1, 8);
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(shape, skin); m.castShadow = true; joints.push(api.addObject(m)); }
    const root = api.pos(27.5, 68.5, 7.4);
    const up = new THREE.Vector3(0, 1, 0);
    const [p, q, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const along = (u, end, sway, out) => {
      const v = 1 - u;
      const midX = (root.x + end.x) / 2 + sway;
      out.set(v * v * root.x + 2 * u * v * midX + u * u * end.x, v * v * root.y + 2 * u * v * 13.4 + u * u * end.y, v * v * root.z + 2 * u * v * (0.35 * root.z + 0.65 * end.z) + u * u * end.z);
      return out;
    };
    const stalk = (t) => {
      const l = api.part('lure').state;
      if (!l) return;
      const end = api.pos(l.x, l.y, 4.05);
      const sway = 0.5 * Math.sin(t * 1.3);
      along(0, end, sway, p);
      joints.forEach((m, i) => {
        along((i + 1) / joints.length, end, sway, q);
        d.copy(q).sub(p);
        const long = d.length();
        m.position.copy(p).addScaledVector(d, 0.5);
        m.scale.set(1.25 - 0.05 * i, long * 1.06, 1.25 - 0.05 * i);
        m.quaternion.setFromUnitVectors(up, d.divideScalar(long));
        p.copy(q);
      });
    };

    // ---- something large: its shadow goes over the table while its chapter runs
    const half = [[0, 30], [3.2, 27], [5, 21], [5.4, 14], [12.5, 8.5], [13.5, 5], [5.6, 8.5], [4.4, -2], [2.6, -13], [1.5, -21], [7.5, -26.5], [6.8, -28.5], [0, -25.5]];
    const outline = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
    const body = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const shade = new THREE.Mesh(new THREE.ShapeGeometry(body), new THREE.MeshBasicMaterial({ color: '#00060d', transparent: true, opacity: 0, depthWrite: false }));
    shade.renderOrder = 2;
    shade.visible = false;
    const sea = api.flat(0, 0, 0.055);
    sea.add(shade);
    let since = -1; // seconds since it came
    const passes = (dt) => {
      if (since < 0) return;
      since += dt;
      const u = (since % 14) / 14;
      if (chapter !== 'passing' && (u < 0.02 || u > 0.98 || since > 28)) { since = -1; shade.visible = false; return; }
      shade.visible = true;
      shade.position.set(26 + 9 * Math.sin(u * 3.1 - 1), -45 + 200 * u, 0);
      shade.rotation.z = -0.16 * Math.cos(u * 3.1 - 1);
      shade.scale.set(1.25 + 0.04 * Math.sin(since * 1.1), 1.25, 1);
      shade.material.opacity = 0.62 * Math.min(1, 6 * u, 6 * (1 - u));
    };
    api.on('chapter', (e) => {
      chapter = e.phase === 'start' ? e.id : '';
      if (e.phase !== 'start') { if (nap > api.game.t) api.part('urchin').off(); return; }
      if (e.id === 'passing') { since = 0; api.audio.play('whale'); }
    });

    // ---- arms and plumes
    const felt = { ane1: -9, ane2: -9, ane3: -9 };
    api.on('bumper', (e) => {
      if (e.id === 'ane1') felt.ane1 = api.game.t;
      if (e.id === 'ane2') felt.ane2 = api.game.t;
      if (e.id === 'ane3') felt.ane3 = api.game.t;
    });
    const arms = (id, hit, t, turn) => {
      const shut = Math.max(0, 1 - (t - hit) / 0.7);
      const k = 1 - 0.34 * shut * shut;
      api.fx.toy(id, (piece) => { piece.scale.set(k, 1 + 0.12 * (1 - k), k); piece.rotation.y = turn + 0.16 * Math.sin(t * 0.9 + turn * 5); });
    };
    const out = [1, 1, 1];
    const plumes = (dt) => {
      out.forEach((o, i) => {
        const gone = !!api.physics.drops.find((x) => x.def.id === 'plume' + (i + 1))?.down;
        const now = o + ((gone ? 0 : 1) - o) * Math.min(1, dt * (gone ? 16 : 2.5));
        out[+i] = now;
        api.fx.toy('worm' + (i + 1), (piece) => { piece.position.y = -2.4 * (1 - now); piece.scale.set(0.45 + 0.55 * now, 1, 0.45 + 0.55 * now); });
      });
    };
    let beat = 0;
    api.onFrame((f) => {
      const t = api.game.t;
      beat += f.dt;
      if (nap && t > nap) wake();
      stalk(beat);
      passes(f.dt);
      arms('arms1', felt.ane1, t, 0);
      arms('arms2', felt.ane2, t, 1);
      arms('arms3', felt.ane3, t, 2);
      plumes(f.dt);
    });
    return () => { for (let i = 1; i <= 5; i++) api.lamps.set('pearl' + i, false); if (nap) api.part('urchin').on(); };
  },
};
