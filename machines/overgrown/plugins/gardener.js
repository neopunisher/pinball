// The gardener. It tells cuts from rustles, pays for the rose and for a bouquet of all three flowers, lets an ivy go once it has
// saved a ball and the honeysuckle once it has led one into the flytrap, hands out frosts for the top lanes, and works the jaws.
const ROSE = 5000; // every rose is worth so much more than the one before
const BOUQUET = 40000; // one flower of each: the rose, the creeper and the bramble
const LED = 7500; // the honeysuckle led a ball into the flytrap
const HELD = 2500; // an ivy kept a ball out of the outlane
const SEEDS = new Map([['rose', 'seed1'], ['creeper', 'seed2'], ['bramble', 'seed3']]); // the lamp of each flower of the bouquet
const SHUT = new Map([['creeper', 'GUTTER OVERGROWN'], ['bramble', 'TRELLIS OVERGROWN']]);
const LIT = new Map([['ivyL', 'guardL'], ['ivyR', 'guardR'], ['honeysuckle', 'rail']]); // the lamp that says that it has grown all the way
const CAPS = ["toad1","toad2","puff"];
const LEAF = '#3fae5a';
const BLOOM = '#ff4fa3';
const MOON = '#cfe8ff';
const FIREFLY = '#ffe36a';
export default {
  id: 'gardener',
  name: 'The Gardener',
  kind: 'feature',
  description: 'Pays for cuts, flowers and a whole bouquet, lets a vine go when it has done its work, and brings a frost for the top lanes.',
  setup(api) {
    const own = () => api.own(() => ({ roses: 0, picked: [], hints: 0 }));
    const vine = (id) => api.part(id).state;
    const ivy = new Map(); // id: it has held a ball, and is about to let go
    const tired = new Map(); // id: how many balls it has held since this ball was served. It grows back half as fast each time
    const wobble = new Map(CAPS.map((id) => [id, 9])); // how long ago a toadstool was hit
    let bite = 0; // 0 open, 1 shut: the flytrap
    let want = 0;
    let t = 0;
    api.fx.smoke({ amount: 0 }); // so that the first puff does not halt the game

    api.audio.define('trapShut', (a) => { a.noise({ f: 900, f2: 300, q: 1.2, dur: 0.1, gain: 0.35 }); a.tone({ type: 'triangle', f: 330, f2: 196, dur: 0.14, gain: 0.2 }); a.noise({ f: 3200, q: 4, dur: 0.03, gain: 0.25, t: 0.05 }); });
    api.audio.define('trapOpen', (a) => { a.tone({ type: 'triangle', f: 262, f2: 392, dur: 0.12, gain: 0.14 }); a.noise({ f: 1800, f2: 3400, q: 2, dur: 0.08, gain: 0.14 }); });
    api.audio.define('bouquet', (a) => { for (let i = 0; i < 7; i++) a.tone({ type: 'sine', f: a.note(i % 2 ? i + 2 : i, 1), dur: 0.5, gain: 0.09, t: i * 0.07 }); });
    api.audio.define('held', (a) => { a.tone({ type: 'triangle', f: a.note(0, 1), dur: 0.12, gain: 0.12 }); a.tone({ type: 'triangle', f: a.note(4, 1), dur: 0.2, gain: 0.12, t: 0.09 }); });

    let frosts = 1; // in hand
    const frostLamp = () => api.lamps.set('frost', frosts > 0);

    api.on('vine', (e) => {
      const at = { x: e.x, y: e.y };
      if (e.phase === 'cut' || e.phase === 'break') {
        api.emit('cut', { id: e.id, ball: e.ball, x: e.x, y: e.y });
        const me = own();
        if (LIT.get(e.id)) api.lamps.set(LIT.get(e.id), false);
        if (e.phase === 'cut' && me.hints < 3 && !SEEDS.get(e.id)) { me.hints += 1; api.hud.message('THAT ONE WAS ON YOUR SIDE', 1300, 1); }
        else if (e.phase === 'cut' && e.cut > 4) api.hud.message('SNIP  ' + Math.round(e.cut) + ' CM', 800, 1);
        if (e.phase === 'break') api.fx.ring(e.x, e.y, { color: MOON, radius: 5, dur: 0.4 });
      }
      if (e.phase === 'shut' && SHUT.get(e.id)) api.hud.message(SHUT.get(e.id), 1400, 2);
      if (e.phase === 'bloom') {
        api.lights.flash('mid', 0.4);
        api.hud.message(e.id === 'rose' ? 'THE MIDNIGHT ROSE IS OPEN' : 'IN FLOWER. HIT IT', 1600, 3);
        if (e.id === 'rose') {
          api.lamps.flash('shotRose', 3, 6);
          if (!api.game.story) { api.room({ color: '#a04a80', level: 0.75, haze: 0.15 }, 0.8); api.after(2.5, () => { if (!api.game.story) api.room(null, 2); }); }
        }
      }
      if (e.phase === 'grown' && LIT.get(e.id)) {
        api.lamps.set(LIT.get(e.id), true);
        if (own().hints < 3) api.hud.message(e.id === 'honeysuckle' ? 'A RAIL INTO THE FLYTRAP' : 'THE IVY GUARDS AN OUTLANE', 1300, 1);
      }
      if (e.phase === 'wither' && LIT.get(e.id)) { api.lamps.set(LIT.get(e.id), false); ivy.delete(e.id); }
      if (e.phase === 'flower') pick(e, at);
      if (e.phase === 'touch' && (e.id === 'ivyL' || e.id === 'ivyR') && !ivy.has(e.id) && vine(e.id).full) {
        // it has kept a ball out of the outlane: that was its work
        ivy.set(e.id, true);
        api.score.add(HELD, 'ivy', at);
        api.hud.message('THE IVY HELD', 1300, 2);
        api.audio.play('held');
        const id = e.id;
        api.after(1.4, () => { 
          if (!ivy.delete(id)) return;
          tired.set(id, (tired.get(id) || 0) + 1);
          api.part(id).on({ wither: true, rate: Math.pow(0.5, tired.get(id)) });
        });
      }
      if (e.phase === 'frost') {
        frosts = e.left;
        frostLamp();
        if (!api.game.story) { api.hud.message('FROST. EVERYTHING BREAKS', 1700, 3); api.room({ color: '#a8d0ff', level: 0.95, haze: 0.5 }, 0.6); }
        api.fx.smoke({ amount: 0.35, color: '#dcecff', sec: 1.2 });
      }
      if (e.phase === 'thaw' && !api.game.story) api.room(null, 2);
    });

    const pick = (e, at) => {
      const me = own();
      if (e.id === 'rose') {
        me.roses += 1;
        const pay = ROSE * Math.min(8, me.roses);
        api.score.add(pay, 'rose', at);
        api.hud.message('MIDNIGHT ROSE  ' + (pay + e.def.bloom).toLocaleString(), 2000, 4);
        api.fx.ring(e.x, e.y, { color: BLOOM, radius: 16, dur: 0.9 });
        api.fx.burst(e.x, e.y, { color: FIREFLY, count: 30, speed: 110 });
        api.lamps.show('radial', { x: e.x, y: e.y, dur: 1 });
      } else if (SHUT.get(e.id)) api.hud.message('THE WAY IS OPEN AGAIN', 1500, 3);
      if (!api.game.story) api.room(null, 2);
      const lamp = SEEDS.get(e.id);
      if (!lamp) return;
      if (!me.picked.includes(lamp)) me.picked.push(lamp);
      paint();
      if (['seed1', 'seed2', 'seed3'].some((s) => !has(s))) return;
      me.picked = [];
      api.score.add(BOUQUET, 'bouquet', at);
      api.hud.message('A WHOLE BOUQUET  ' + BOUQUET.toLocaleString(), 2400, 4);
      api.audio.play('bouquet');
      for (const s of ['seed1', 'seed2', 'seed3']) api.lamps.flash(s, 2, 8);
      api.after(2, paint);
    };
    const has = (s) => own().picked.includes(s);
    const paint = () => { for (const s of ['seed1', 'seed2', 'seed3']) api.lamps.set(s, has(s)); };

    // the flytrap
    api.on('kicker', (e) => {
      if (e.id !== 'trap') return;
      want = 1;
      api.audio.play('trapShut');
      if (!vine('honeysuckle').full) return;
      api.score.add(LED, 'honeysuckle', { x: e.x, y: e.y });
      api.hud.message('SWEET SCENT  ' + LED.toLocaleString(), 1500, 2);
      api.part('honeysuckle').on({ wither: true });
    });
    api.on('eject', (e) => { if (e.id === 'trap') { want = 0; api.audio.play('trapOpen'); } });

    api.on('bumper', (e) => {
      if (wobble.has(e.id)) wobble.set(e.id, 0);
      if (e.id === 'puff') api.fx.burst(e.x, e.y, { color: '#e8d8a8', count: 10, speed: 40 });
    });
    api.on('hole', (e) => { if (e.id === 'hatch') api.lamps.show('chase', { group: 'tunnel', dur: 0.9, hz: 14 }); });

    // the top lanes: another frost
    api.on('lanes:complete', () => {
      if (frosts >= 3) return;
      frosts += 1;
      api.part('creeper').on({ frosts: 1 });
      frostLamp();
      api.after(1.9, () => api.hud.message('ANOTHER FROST IN HAND', 1400, 2));
    });
    const fresh = () => {
      frosts = 1;
      ivy.clear();
      tired.clear();
      for (const id of LIT.values()) api.lamps.set(id, false);
      frostLamp();
      paint();
    };
    api.on('ball:ready', (e) => { if (!e.relaunch) fresh(); });
    api.on('game:start', fresh);

    api.onFrame(({ dt }) => {
      t += dt;
      bite += Math.max(-dt / 0.35, Math.min(dt / 0.07, want - bite));
      const open = 0.95 - 1.75 * bite + (want ? 0 : 0.05 * Math.sin(t * 1.3)); // it breathes while it waits
      api.fx.toy('jawL', (c) => { c.rotation.z = -open; });
      api.fx.toy('jawR', (c) => { c.rotation.z = open; });
      for (const id of CAPS) {
        const s = wobble.get(id);
        if (s > 1) continue;
        wobble.set(id, s + dt);
        const k = s + dt > 1 ? 0 : 0.26 * Math.exp(-5 * s) * Math.cos(s * 34);
        api.fx.toy('cap_' + id, (c) => { c.scale.set(1 + 0.5 * k, 1 - k, 1 + 0.5 * k); });
      }
    });
    return () => {
      for (const id of CAPS) api.fx.toy('cap_' + id, (c) => { c.scale.set(1, 1, 1); });
      for (const id of [...LIT.values(), ...SEEDS.values(), 'frost']) api.lamps.set(id, false);
    };
  },
};
