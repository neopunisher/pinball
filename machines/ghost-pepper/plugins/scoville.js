// Ghost Pepper's own plugin: every ghost makes it hotter, big words float in the glass, and the ghosts parade when nobody plays.
const HEAT = new Map([['jala', 5000], ['haba', 100000], ['truth', 150000], ['pale', 400000], ['reaper', 200000]]); // Scoville units
const STEPS = [[25000, 'TINGLY', 5000], [250000, 'SPICY', 15000], [1000000, 'SCORCHING', 40000], [2500000, 'VOLCANIC', 100000]];
const CAST = ['pale', 'haba2', 'truth', 'reaper'];

export default {
  id: 'scoville',
  name: 'Scoville Scale',
  kind: 'feature',
  description: 'Every ghost you hit adds to the heat, and every step on the scale pays. The glass shows it in big letters.',
  settings: [
    { key: 'view', label: 'Show', type: 'select', options: ['Glass and ghosts', 'Ghosts only', 'Bare table'], default: 'Glass and ghosts' },
    { key: 'words', label: 'Words in the glass', type: 'bool', default: true },
  ],
  setup(api) {
    const own = () => api.own(() => ({ heat: 0, step: 0 }));
    const glass = (text, color, sec = 1.8) => { if (api.settings.words) api.emit('hologram', { text, color, sec }); };
    // the glass, the monitor and the ghosts can be taken away, to look at the table under them
    let seen = null;
    const look = () => {
      if (seen === api.settings.view) return;
      seen = api.settings.view;
      api.emit('hologram', { show: seen === 'Bare table' ? 'none' : seen === 'Ghosts only' ? 'ghosts' : 'all' });
    };
    api.cleanup(() => api.emit('hologram', { show: 'all' }));
    api.audio.define('cackle', (a) => {
      for (let i = 0; i < 6; i++) {
        a.tone({ type: 'sawtooth', f: 330 - i * 26, f2: 200 - i * 14, dur: 0.11, gain: 0.1, t: i * 0.13 });
        a.noise({ f: 1500 - i * 120, q: 3, dur: 0.09, gain: 0.14, t: i * 0.13 });
      }
    });
    api.audio.define('sizzle', (a) => {
      a.noise({ type: 'highpass', f: 5200, f2: 3000, dur: 0.9, a: 0.05, gain: 0.16 });
      a.tone({ type: 'triangle', f: 220, f2: 880, dur: 0.5, gain: 0.14 });
    });
    api.on('phantom', (e) => {
      if (api.state.mode !== 'play' || api.state.tilted || e.phase === 'fake') return;
      const me = own();
      me.heat += HEAT.get(String(e.id).replace(/[0-9]/g, '')) || 0;
      const next = STEPS.at(me.step);
      if (me.step >= STEPS.length || me.heat < next[0]) return;
      me.step++;
      api.score.add(next[2], 'heat', { x: e.x, y: e.y });
      api.hud.message(next[1] + '  ' + next[0].toLocaleString() + ' SCOVILLE', 2400, 3);
      api.audio.play('sizzle');
      api.fx.smoke({ at: [26, 74], amount: 0.7, color: '#ffb080', sec: 1.2 });
      if (!api.game.story) glass(next[1] + '!', '#ffb02e');
    });
    api.on('chapter', (e) => { if (e.phase === 'start') glass(e.chapter.name, '#7df0ff', 2.4); else if (e.phase === 'complete') glass('DELICIOUS!', '#5cff52'); });
    api.on('jackpot', () => glass('JACKPOT!', '#ffc94a', 1.4));
    // nobody plays: one after the other they come out to be looked at
    let wait = 2;
    let n = 0;
    let out = null;
    const back = () => { if (out) api.part(out).off(); out = null; };
    api.onFrame(({ dt }) => {
      look();
      if (api.state.mode !== 'attract') { out = null; return; }
      if ((wait -= dt) > 0) return;
      wait = 6;
      back();
      if (n % 3 === 0) glass('GHOST PEPPER', '#ff6a2a', 3.4);
      out = CAST.at(n++ % CAST.length);
      api.part(out).on();
    });
    return back;
  },
};
