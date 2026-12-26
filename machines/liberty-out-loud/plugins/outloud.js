// Liberty Out Loud's own plugin: what a voice is worth. A shout pays more the more it reaches, and more again when several
// balls shout at once. Every black bar that breaks is counted. The bell tolls, the press stamps and prints, the lanterns stay
// lit in the colour you chose, the petition counts its signatures, and Chief Muffle of the Bureau of Hush has his say.
const LANTERNS = new Map([["lantern1",{"lamp":"lan1","color":"#ff6a55","name":"ROSE"}],["lantern2",{"lamp":"lan2","color":"#ffb347","name":"AMBER"}],["lantern3",{"lamp":"lan3","color":"#7be08a","name":"GREEN"}],["lantern4",{"lamp":"lan4","color":"#5ab8ff","name":"BLUE"}],["lantern5",{"lamp":"lan5","color":"#c58bff","name":"VIOLET"}]]);
const HEARD = 300; // a shout pays this for the first thing it reaches, twice as much for the second...
const CHORUS = 6000; // for every voice more than one
const HUSH = ['CHIEF MUFFLE SAYS HUSH', 'NOT SO LOUD PLEASE', 'PERMIT DENIED', 'THE BUREAU OBJECTS', 'KINDLY WHISPER'];
export default {
  id: 'outloud',
  name: 'Out Loud',
  kind: 'feature',
  description: 'A shout pays for everything it reaches, and a chorus pays more. Bars, bell, press, lanterns and signatures are counted.',
  setup(api) {
    const { lamps, game } = api;
    const own = () => api.own(() => ({ bars: 0, rings: 0, copies: 0, names: 0, lit: [], hints: 0, sets: 0 }));
    const playing = () => api.state.mode === 'play' && !api.state.tilted;
    const bell = api.layout.toys.find((t) => t.id === 'bell');
    const box = api.layout.shouts[0];
    const press = api.layout.kickers[0];
    let hush = 0;
    api.fx.smoke({ amount: 0 });

    // the cracked bell: a deep note, a second one that is not quite in tune with it, and the buzz of the crack
    api.audio.define('toll', (a, p) => {
      const f = a.note(0, -1);
      const g = 0.16 + 0.14 * (p.k || 0.5);
      a.bell({ f, gain: g, dur: 2.6, ratios: [1, 2.02, 2.76, 4.1] });
      a.bell({ f: f * 1.503, gain: g * 0.45, dur: 1.8, t: 0.01 });
      a.tone({ type: 'sawtooth', f: f * 2.02, f2: f * 1.98, dur: 0.35, gain: g * 0.2, t: 0.005 });
      a.noise({ f: 2400, q: 2, dur: 0.04, gain: g });
    });
    // the press: the bar is pulled, the platen lands, the sheet flies
    api.audio.define('print', (a) => {
      a.noise({ f: 900, f2: 300, q: 1.2, dur: 0.1, gain: 0.3 });
      a.tone({ type: 'sine', f: 120, f2: 60, dur: 0.18, gain: 0.5, t: 0.1 });
      a.noise({ f: 300, f2: 140, q: 0.8, dur: 0.12, gain: 0.6, t: 0.1 });
      a.noise({ f: 3200, f2: 5200, q: 2, dur: 0.22, a: 0.03, gain: 0.16, t: 0.26 });
    });
    api.audio.define('lantern', (a, p) => { for (const [i, n] of [0, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + (p.n || 0), 1), dur: 0.5, gain: 0.09, t: i * 0.07 }); });
    api.audio.define('quill', (a, p) => a.noise({ f: 2600 + 300 * ((p.n || 0) % 4), f2: 4200, q: 3, dur: 0.07, a: 0.01, gain: 0.12 }));
    api.audio.define('cheer', (a, p) => {
      for (let i = 0; i < 5; i++) a.noise({ f: 700 + i * 320, f2: 1100 + i * 380, q: 1.4, dur: 0.7, a: 0.12, gain: 0.07 + 0.02 * (p.n || 1), t: i * 0.04 });
      for (const [i, n] of [0, 2, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.4, gain: 0.1, t: 0.05 + i * 0.07 });
    });

    // ---- the voice ----
    api.on('shout', (e) => {
      if (!playing()) return;
      const me = own();
      if (e.phase === 'ready') {
        me.hints += 1;
        api.hud.message(me.hints <= 3 ? 'YOUR VOICE IS READY  PRESS LAUNCH' : 'SPEAK!', me.hints <= 3 ? 1800 : 1000, 2);
        lamps.flash('shotBell', 0.5, 6);
      }
      if (e.phase === 'speak') {
        if (e.count > 1) {
          api.score.add(CHORUS * (e.count - 1), 'chorus', { x: e.x, y: e.y });
          api.hud.message('A CHORUS OF ' + e.count + '  ' + (CHORUS * (e.count - 1)).toLocaleString(), 1600, 4);
          api.audio.play('cheer', { n: e.count });
        }
        api.lights.flash('all', 0.35);
        if (!game.story) { api.room({ color: '#ffd76a', level: 1.5 }, 0.2); api.after(0.7, () => { if (!game.story) api.room(null, 1); }); }
      }
      if (e.phase === 'done' && e.hits > 0) {
        const pay = HEARD * e.hits * (e.hits + 1) / 2;
        api.score.add(pay, 'heard', { x: e.x, y: e.y });
        api.hud.message('HEARD BY ' + e.hits + '  ' + pay.toLocaleString(), 1500, 3);
      }
      if (e.phase === 'laid') {
        hush += 1;
        if (hush % 2) api.hud.message(HUSH[+(hush >> 1) % HUSH.length], 1300, 1);
      }
      if (e.phase === 'bar') api.hud.message(e.left === 1 ? 'ONE MORE AND IT BREAKS' : 'THE BAR CRACKS', 900, 1);
      if (e.phase === 'break') {
        me.bars += 1;
        const pay = 1000 * Math.min(me.bars, 10);
        api.score.add(pay, 'bars', { x: e.x, y: e.y });
        api.hud.message((e.by === 'shout' ? 'SHOUTED DOWN' : 'WORN DOWN') + '  BAR ' + me.bars, 1300, 2);
        api.part('muffle').on({ pose: 'beaten', sec: 1.6 });
        if (me.bars % 5 === 0) { api.score.add(10000, 'bars', { x: e.x, y: e.y }); api.hud.message(me.bars + ' BARS BROKEN  10,000', 1800, 3); }
      }
    });

    // ---- the bell ----
    api.on('bash', (e) => {
      if (e.id !== 'bell') return;
      api.audio.play('toll', { k: Math.min(1, (e.speed || 160) / 300) });
      api.fx.ring(bell.x, bell.y, { color: '#ffd98a', radius: 11, dur: 0.8 });
      if (!playing()) return;
      const me = own();
      me.rings += 1;
      if (me.rings % 6 === 0) { api.score.add(6000, 'bell', { x: bell.x, y: bell.y }); api.hud.message('LET IT RING  6,000', 1400, 2); }
    });

    // ---- the press ----
    api.on('kicker', (e) => {
      if (e.id !== 'press') return;
      api.part('platen').on({ pose: 'stamp', sec: 0.9 });
      api.audio.play('print');
      api.fx.burst(press.x, press.y, { color: '#f6ecd0', count: 14, speed: 50, up: 60 });
      if (!playing()) return;
      const me = own();
      me.copies += 1;
      const pay = 1000 * Math.min(me.copies, 8);
      api.score.add(pay, 'press', { x: press.x, y: press.y });
      if (!game.story) api.hud.message('EDITION ' + me.copies + '  ' + pay.toLocaleString(), 1500, 2);
    });

    // ---- the lanterns: whichever you like ----
    const show = () => { const { lit } = own(); for (const [id, l] of LANTERNS) lamps.set(l.lamp, lit.includes(id)); };
    api.on('standup', (e) => {
      const l = LANTERNS.get(e.id);
      if (!l || !playing()) return;
      const me = own();
      api.audio.play('lantern', { n: me.lit.length });
      api.fx.ring(e.x, e.y, { color: l.color, radius: 6, dur: 0.6 });
      if (!game.story) { api.room({ color: l.color, level: 1.1 }, 0.4); api.after(1.6, () => { if (!game.story) api.room(null, 1.5); }); }
      if (me.lit.includes(e.id)) return;
      me.lit.push(e.id);
      if (me.lit.length < LANTERNS.size) { show(); if (!game.story) api.hud.message(l.name + ' LANTERN LIT', 1100, 1); return; }
      me.lit.length = 0;
      me.sets += 1;
      api.score.add(20000, 'lanterns', { x: e.x, y: e.y });
      api.hud.message('ALL FIVE LANTERNS  20,000', 2000, 3);
      for (const [, o] of LANTERNS) lamps.flash(o.lamp, 1.4, 8);
      api.after(1.5, show);
    });

    // ---- stamps: knock the whole set off the desk and your appeal is granted ----
    api.on('bank:complete', () => { if (!playing()) return; api.part('kickL').on(); api.hud.message('APPEAL GRANTED  KICKBACK LIT', 1600, 2); });

    // ---- the petition ----
    api.on('spinner', () => {
      if (!playing()) return;
      const me = own();
      me.names += 1;
      api.audio.play('quill', { n: me.names });
      if (me.names % 10) return;
      api.score.add(2500, 'petition');
      if (!game.story) api.hud.message(me.names + ' SIGNATURES  2,500', 1400, 2);
    });

    // ---- the square ----
    api.on('lock', (e) => {
      if (!playing()) return;
      if (e.phase === 'keep') { api.hud.message((e.n || 1) + ' IN THE SQUARE', 1600, 3); api.audio.play('cheer', { n: e.n || 1 }); }
      if (e.phase === 'pass' && !game.story) api.score.add(1500, 'square', { x: e.x, y: e.y });
    });
    api.on('chapter', (e) => {
      if (e.id === 'gathering' && e.phase === 'complete') api.after(2.9, () => api.hud.message('ALL TOGETHER NOW  PRESS LAUNCH', 2200, 4));
      if (e.id === 'loud' && e.phase === 'start') api.audio.play('cheer', { n: 3 });
    });

    api.on('ball:ready', show);
    api.on('game:start', () => { hush = 0; show(); });
    show();
    return () => { for (const [, l] of LANTERNS) lamps.set(l.lamp, false); };
  },
};
