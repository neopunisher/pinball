// Shudder-Vision: what the two lenses do. It tints the room by the world the table is in, sends the Snorgle under the
// floor of the house or onto the screen of the picture, pays for whatever has been hit through both lenses, opens the staff
// door to the broom closet, and lets the projector slip when the closet bursts.
const RED = '#ff3b4a';
const CYAN = '#35e6ff';
const OPEN = 9; // seconds the staff door stays open
const PANIC = 26; // seconds the projector slips after the closet has burst
const SLIP = 4; // seconds between two slips
const POT = 12000; // what a feature can be worth at most
export default {
  id: 'shudder',
  name: 'Shudder-Vision',
  kind: 'feature',
  description: 'Tints the house by the lens, pays for things seen through both lenses, opens the staff door and lets the projector slip.',
  setup(api) {
    const { lamps } = api;
    const SPOTS = new Map([['eye', 'THE EYE'], ['clawL', 'LEFT CLAW'], ['clawR', 'RIGHT CLAW']]);
    const HALF = new Map([['eyeA', 'eye'], ['eyeB', 'eye'], ['clawLA', 'clawL'], ['clawLB', 'clawL'], ['clawRA', 'clawR'], ['clawRB', 'clawR']]);
    const own = () => api.own(() => ({ seen: [], pairs: 0, house: 0, picture: 0, hints: 0 }));
    const at = (e) => ({ x: e.x, y: e.y });
    let world = 'a';
    let since = -9; // when the lens was changed last,
    let hand = false; // and whether the player did it
    let pressed = -9;
    let begun = -9; // when a chapter began last
    let open = 0; // until when the staff door stays open,
    let hide = false; // and whether whoever gets up the back stairs in that time may hide in the closet
    let raise = false; // the door is to come up again as soon as nobody is behind it
    let panic = 0; // until when the projector slips
    let slip = 0;
    let shown = '';
    let checked = 0;
    api.fx.smoke({ amount: 0 }); // so that the first fog does not halt the game

    api.audio.define('lensB', (a) => { a.tone({ type: 'sine', f: a.note(0, 1), f2: a.note(4, 2), dur: 0.5, gain: 0.07, a: 0.05 }); a.noise({ f: 3200, q: 6, dur: 0.05, gain: 0.08 }); });
    api.audio.define('lensA', (a) => { a.tone({ type: 'triangle', f: a.note(4, 1), f2: a.note(0, 0), dur: 0.4, gain: 0.08, a: 0.02 }); a.noise({ f: 900, q: 3, dur: 0.06, gain: 0.08 }); });
    api.audio.define('growl', (a) => { a.tone({ type: 'sawtooth', f: 82, f2: 55, dur: 0.6, gain: 0.07, a: 0.05 }); a.tone({ type: 'sawtooth', f: 85, f2: 52, dur: 0.6, gain: 0.05, a: 0.08 }); });
    api.audio.define('shriek', (a) => { a.tone({ type: 'sine', f: a.note(4, 2), f2: a.note(0, 3), dur: 0.22, gain: 0.06, a: 0.02 }); a.tone({ type: 'sine', f: a.note(0, 3), f2: a.note(2, 2), dur: 0.5, gain: 0.05, a: 0.02, t: 0.2 }); });
    api.audio.define('creak', (a) => { for (const [i, f] of [140, 170, 150, 200].entries()) a.tone({ type: 'sawtooth', f, f2: f * 1.25, dur: 0.11, gain: 0.04, t: i * 0.1 }); });
    api.audio.define('both', (a, p) => { for (const [i, n] of [0, 2, 4, 7].entries()) a.tone({ type: 'triangle', f: a.note(n + (p.n || 0), 1), dur: 0.6, gain: 0.08, t: i * 0.07 }); });
    api.audio.define('flicker', (a) => { for (let i = 0; i < 6; i++) a.noise({ f: 2400, q: 4, dur: 0.02, gain: 0.07, t: i * 0.045 }); });

    const loose = () => api.ball.all().filter((b) => b.alive && !b.held);
    const bring = (w) => { if (w === 'b') api.part('bub1').on(); else api.part('rope').on(); };

    // the house in red and the picture in cyan; whoever is not in a world stays out of it
    const look = (sec = 0.8) => {
      const film = world === 'b';
      shown = world;
      api.room(film ? { color: CYAN, level: 0.78, haze: 0.42 } : { color: RED, level: 0.6, haze: 0.14 }, sec);
      api.lights.gi(film ? 0.86 : 1, film ? '#a8f2ff' : '#ffc4b8');
    };
    const cast = () => {
      if (world === 'b') { api.part('lump').off(); api.part('snorgle').on(); } else { api.part('snorgle').off(); api.part('lump').on(); }
    };
    const glasses = () => {
      for (const [id, w] of [['lensRed', 'a'], ['lensCyan', 'b']]) {
        const l = lamps.get(id);
        if (l && l.mode !== 'blink' && l.mode !== 'pulse') lamps.set(id, world === w);
      }
    };
    const halves = () => {
      const { seen } = own();
      for (const id of HALF.keys()) lamps.set(id + 'Lamp', seen.includes(id));
    };

    api.on('action', (e) => { if (e.pressed) pressed = api.game.t; });

    // ---- the two lenses --------------------------------------------------------------------------------------------
    const usher = (e) => {
      if (hand && world === 'a' && api.game.t - since < 1.6) {
        api.score.add(2500, 'usher', at(e));
        api.hud.message('WENDELL SAVES  2,500', 1300, 3);
        api.fx.popup(e.x, e.y + 3, 'SAVED', { color: RED, size: 3 });
      } else if (e.id === 'rope') api.hud.message('BALCONY CLOSED  SAYS WENDELL', 1100, 1);
      api.fx.burst(e.x, e.y, { color: RED, count: 8, speed: 40 });
    };
    const half = (e, spot) => {
      const me = own();
      api.emit('lens', { phase: e.world, x: e.x, y: e.y });
      if (e.world === 'a') me.house = Math.min(POT, me.house + 500); else me.picture = Math.min(POT, me.picture + 500);
      if (!me.seen.includes(e.id)) me.seen.push(e.id);
      const twin = e.id.slice(0, -1) + (e.world === 'a' ? 'B' : 'A');
      if (!me.seen.includes(twin)) {
        halves();
        lamps.flash(e.id + 'Lamp', 0.5);
        api.hud.message(SPOTS.get(spot) + '  NOW THE OTHER LENS', 1300, 2);
        return;
      }
      me.seen = me.seen.filter((id) => id !== e.id && id !== twin);
      me.pairs += 1;
      const pts = 7500 + 2500 * Math.min(me.pairs, 7);
      api.score.add(pts, '3-d', at(e));
      api.emit('pair', { id: spot, x: e.x, y: e.y });
      api.audio.play('both', { n: me.pairs % 4 });
      api.fx.ring(e.x, e.y, { color: RED, radius: 7, dur: 0.6 });
      api.fx.ring(e.x + 0.6, e.y, { color: CYAN, radius: 7, dur: 0.7 });
      api.fx.popup(e.x, e.y + 3, 'IN 3-D', { color: '#ffffff', size: 3.4 });
      for (const id of [e.id, twin]) lamps.flash(id + 'Lamp', 1.2);
      api.after(1.2, halves);
      if (me.pairs % 3) { api.hud.message(SPOTS.get(spot) + ' IN 3-D  ' + pts.toLocaleString(), 1800, 3); return; }
      api.score.add(25000, '3-d', at(e));
      api.part('kickL').on();
      api.lights.flash('all', 0.8);
      api.hud.message('FULL SHUDDER-VISION  25,000', 2400, 4);
    };
    api.on('veil', (e) => {
      if (e.phase === 'shift') {
        world = e.world;
        since = api.game.t;
        hand = since - pressed < 0.05;
        cast();
        look(0.5);
        glasses();
        api.audio.play(world === 'b' ? 'lensB' : 'lensA');
        api.lights.flash(world === 'b' ? 'film' : 'house', 0.5);
        if (api.state.mode === 'play') api.hud.message(world === 'b' ? 'CYAN LENS  IN THE PICTURE' : 'RED LENS  IN THE HOUSE', 1000, 1);
        return;
      }
      if (e.phase !== 'hit') return;
      const me = own();
      if (e.kind === 'bumper') {
        me.picture = Math.min(POT, me.picture + 250);
        if (panic) api.score.add(400, 'panic', at(e));
        return;
      }
      const spot = HALF.get(e.id);
      if (spot) half(e, spot);
      else if (e.id === 'vine') { api.hud.message('THE AISLE ENDS IN THE BOG', 1100, 1); api.fx.burst(e.x, e.y, { color: CYAN, count: 10, speed: 50 }); } else usher(e);
    });

    // what the house and the picture have saved up, the balcony pays out: both at once, or nothing
    api.on('drop', () => { const me = own(); me.house = Math.min(POT, me.house + 500); });
    api.on('lurker', (e) => {
      if (e.phase !== 'touch') return;
      const me = own();
      me.house = Math.min(POT, me.house + 250);
      api.audio.play('growl');
      if (me.hints < 2) { me.hints += 1; api.hud.message('IT IS UNDER THE FLOOR', 1200, 1); }
    });
    api.on('phantom', (e) => {
      if (e.phase === 'fake') return;
      const me = own();
      me.picture = Math.min(POT, me.picture + 750);
      api.audio.play('shriek');
      if (e.phase !== 'pop') return;
      api.score.add(10000, 'snorgle', at(e));
      api.hud.message('RIGHT ON THE ZIPPER  10,000', 1800, 3);
      api.fx.burst(e.x, e.y, { color: CYAN, count: 28, speed: 80 });
    });
    api.on('ramp', (e) => {
      if (e.id !== 'balcony') return;
      if (e.phase === 'enter' && hand && world === 'b' && api.game.t - since < 1.6) {
        api.score.add(5000, 'usher', at(e));
        api.hud.message('PAST THE USHER  5,000', 1500, 3);
        api.audio.play('creak');
      }
      if (e.phase !== 'exit') return;
      const me = own();
      if (!me.house || !me.picture) { if (me.house + me.picture) api.hud.message(me.house ? 'HALF A FEATURE  NOW THE PICTURE' : 'HALF A FEATURE  NOW THE HOUSE', 1500, 2); return; }
      const pts = me.house + me.picture;
      me.house = 0;
      me.picture = 0;
      api.score.add(pts, 'feature', at(e));
      api.hud.message('DOUBLE FEATURE  ' + pts.toLocaleString(), 2000, 4);
      api.audio.play('both', { n: 3 });
      api.lights.flash('all', 0.5);
    });

    // ---- the projector pulls a ball into the picture, unless a reel has its own idea ---------------------------------
    api.on('chapter', (e) => {
      if (e.phase === 'start') begun = api.game.t;
      const l = api.part('lump').state;
      if (l) { l.cfg.hunt = e.id === 'lump' && e.phase === 'start' ? 1 : 0.5; l.cfg.speed = e.id === 'lump' && e.phase === 'start' ? 24 : 14; }
      api.after(0.1, () => { look(0.6); glasses(); });
    });
    api.on('kicker', (e) => {
      if (e.id !== 'booth') return;
      const t = api.game.t;
      api.audio.play('flicker');
      api.after(0.05, () => {
        if (api.game.story || begun >= t - 0.01 || world === 'b' || api.state.mode !== 'play') return;
        bring('b');
        api.hud.message('THE PROJECTOR PULLS YOU IN', 1400, 2);
      });
    });

    // ---- the staff door, the back stairs and the broom closet ------------------------------------------------------
    const behind = () => loose().some((b) => !b.ride && b.x > 44.6 && b.y > 53.5 && b.y < 71.5) || api.ball.all().some((b) => b.ride && b.ride.ride && b.ride.ride.def.id === 'corridor');
    const shut = () => {
      open = 0;
      hide = false;
      raise = true;
      api.part('closet').off();
      lamps.set('shotCloset', false);
    };
    api.on('popup', (e) => {
      if (e.id !== 'door' || e.phase !== 'hit') return;
      api.audio.play('creak');
      api.fx.burst(e.x, e.y, { color: '#ffd9a0', count: 10, speed: 50 });
      if (loose().length > 1 || panic) { open = api.game.t + 3; return; } // with more balls about, nobody hides
      open = api.game.t + OPEN;
      hide = true;
      api.hud.message('STAFF DOOR OPEN  UP THE BACK STAIRS', 1900, 3);
    });
    // only who takes the back stairs finds the closet open: round the aisle one runs past it
    api.on('hole', (e) => {
      if (e.id !== 'stairs' || !hide) return;
      open = Math.max(open, api.game.t + 3);
      api.part('closet').on();
    });
    api.on('lock', (e) => {
      if (e.phase === 'pass') { api.part('closet').off(); return; }
      if (e.phase !== 'keep') return;
      shut();
      api.score.add(5000 * e.n, 'closet', at(e));
      if (e.n < 3) { api.hud.message(e.n === 1 ? 'ONE HIDES IN THE BROOM CLOSET' : 'TWO IN THE BROOM CLOSET', 2000, 3); return; }
      api.part('closet').off({ release: true });
      api.state.saveUntil = Math.max(api.state.saveUntil, api.game.t + 4);
      panic = api.game.t + PANIC;
      slip = api.game.t + SLIP;
      api.hud.message('THE CLOSET BURSTS  PANIC IN THE AISLES', 2600, 5);
      api.audio.play('shriek');
      api.lights.flash('all', 0.9);
      api.fx.shake(1.4);
      api.fx.smoke({ at: [50, 78], amount: 0.5, color: '#ffd0d4', sec: 2 });
    });

    const fresh = () => {
      open = 0;
      hide = false;
      raise = false;
      panic = 0;
      api.after(0.05, () => { cast(); look(0.3); glasses(); halves(); });
    };
    api.on('game:start', () => { world = 'a'; fresh(); });
    api.on('player', () => api.after(0.05, halves));
    api.on('ball:ready', (e) => {
      if (e.relaunch) return;
      if (since !== api.game.t) world = 'a'; // every ball begins in the house, unless a reel that goes on has said otherwise just now
      fresh();
    });
    api.on('ball:end', () => { panic = 0; });
    api.on('game:over', () => { panic = 0; api.room(null); api.lights.gi(1, null); });
    api.cleanup(() => { api.lights.gi(1, null); });

    api.onFrame(() => {
      const t = api.game.t;
      if (open && t > open) shut();
      if (hide) { const l = lamps.get('shotCloset'); if (l && l.mode !== 'blink') lamps.blink('shotCloset', 5); }
      if (raise && !open && !behind()) { raise = false; api.part('door').on(); }
      if (panic) {
        if (t > panic || loose().length < 2) { panic = 0; api.hud.message('THE PROJECTIONIST IS BACK', 1400, 2); }
        else if (t > slip) { slip = t + SLIP; bring(world === 'a' ? 'b' : 'a'); api.audio.play('flicker'); }
      }
      if (t < checked + 0.5) return;
      checked = t;
      // what the table says goes: a lens can change without a word, as with every new ball
      const first = api.part('bub1').state;
      if (first && t > since + 0.9 && t > first.at + 0.4) {
        const w = first.k >= 0.5 ? 'b' : 'a';
        if (w !== world) { world = w; cast(); }
      }
      if (api.state.mode === 'play' || api.state.mode === 'ready') { if (shown !== world) look(0.5); glasses(); }
    });
  },
};
