// Story engine: reads a machine's rules.json and runs its chapters as a plugin, so it can be
// switched off in the menu like any other feature.
//
//   shots:   name → which event counts ({ on: 'ramp', id: 'stairs', phase: 'exit', lamp: 'shotRamp' })
//            of: only with this name, face or number: { on: 'race:win', of: 'Clover' }, { on: 'reels:win', of: '7' }, { on: 'chime', of: 2 }
//   story:   { start: the shot (or a list of them) that begins a lit chapter, qualify: { shot (or a list), count } to light the next one,
//              chapters: [{ id, name, lamp, image, intro[], time, goals[{ shot (or a list), count, say }], ordered,
//                           shotScore, award, onStart[], onComplete[], onFail[], onEnd[], every{sec, do[]} }],     every.do can also be a list of lists that take turns
//              finale: a chapter with { multiball, jackpot: { shots[], value, step } }, lit once all the others are played }
//   actions: { say } { score } { bonus } { magnet, on } { part, on } { gi, color } { flash } { show } { sound }
//            { ballSave } { multiball } { extraBall } { shake } { lamp, mode }
//            for tables that could not exist, each over `sec` seconds, and all put right when the chapter ends:
//            { ball: { size, of } } turns every ball into something else (Physics.change)
//            { gravity: { pull, turn, weight } } bends gravity (Physics.gravity)
//            { slow: 0.4, sec } slows time down;
//            { quake, sec } shakes the ground; { room: { color, level, strobe, sweep, haze } } the light and the air in the room;
//            { smoke, at: [x, y], the id of a part or "all" (from all sides), color, sec } lets out smoke; r, z, hot, dir, speed: see src/render/smoke.js
//
// Which chapter is lit moves on with every hit on a slingshot, and every game begins with another one, so that nobody has to
// finish the first to see the rest. A chapter that is running when the ball is lost goes on with the player's next ball; only
// a tilt or the clock ends it. Finished chapters are worth something in the finale: each makes the jackpots 20% bigger.
// A shot that has paid a jackpot goes dark until another one pays, so the finale has to be played all over the table.
const ONCE = new Set(['say', 'score', 'bonus', 'ballSave', 'multiball', 'extraBall', 'ball']); // not given again when a chapter goes on with the next ball

export function storyPlugin(rules) {
  const S = rules.story;
  return {
    id: 'story',
    name: 'Story: ' + (S.name || 'Chapters'),
    kind: 'feature',
    description: S.description || 'Light a chapter, start it, finish its goals before the clock runs out. Play them all for the finale.',
    default: true,
    setup(api) {
      const { game, lamps, physics } = api;
      const shots = rules.shots || {};
      const chapters = S.chapters || [];
      const all = [...chapters, ...(S.finale ? [S.finale] : [])];
      const starts = [].concat(S.start || []);
      if (JSON.stringify(all).includes('"smoke"')) api.fx.smoke({ amount: 0 }); // get everything ready, so that the first cloud comes at once
      const qualifies = [].concat(S.qualify?.shot || []);
      const byEvent = {};
      for (const [id, d] of Object.entries(shots)) (byEvent[d.on] ||= []).push(id);
      const shotLamps = [...new Set(Object.values(shots).map((d) => d.lamp).filter(Boolean))];
      let st; // how far the player at the table has got
      let run = null;
      let first = 0; // the chapter this game begins with: the next one in every game (game.nth, which a tape has too)

      const say = (t, ms = 2200, pri = 4) => api.hud.message(t, ms, pri);
      const act = (list, ev) => {
        for (const a of list || []) {
          if (a.say) say(a.say, a.ms);
          if (a.score) api.score.add(a.score * st.loop, 'story', ev && ev.x != null ? { x: ev.x, y: ev.y } : null);
          if (a.bonus) api.score.bonus(a.bonus);
          if (a.magnet) physics.setMagnet(a.magnet === 'all' ? null : a.magnet, a.on !== false);
          if (a.part) physics.setPart(a.part, a.on !== false, a);
          if (a.gi != null) api.lights.gi(a.gi, a.color || null);
          if (a.flash) api.lights.flash(a.flash, a.dur);
          if (a.show) lamps.show(a.show, a);
          if (a.sound) api.audio.play(a.sound, a);
          if (a.ballSave) api.state.saveUntil = Math.max(api.state.saveUntil, game.t + a.ballSave);
          if (a.multiball) addBalls(a.multiball);
          if (a.extraBall) api.ball.extra();
          if (a.shake) api.fx.shake(a.shake);
          if (a.ball !== undefined) dress(a.ball, a.sec);
          if (a.gravity !== undefined) api.gravity(a.gravity, a.sec);
          if (a.quake) api.quake(a.quake, a.sec);
          if (a.slow) api.slow(a.slow, a.sec);
          if (a.room !== undefined) api.room(a.room, a.sec);
          if (a.smoke) api.fx.smoke({ ...a, amount: a.smoke, at: a.at || (ev?.x != null ? [ev.x, ev.y] : null) });
          if (a.lamp) (lamps[a.mode || 'set'] || lamps.set).call(lamps, a.lamp, a.value ?? true);
        }
      };
      // what the chapter has made of the balls, those that are still to come included
      let costume = null;
      const dress = (as, sec) => {
        if (!as && !costume) return;
        costume = as || null;
        for (const b of physics.balls) physics.change(b, as || {}, sec);
      };
      api.on('ball:spawn', (e) => { if (costume) physics.change(e.ball, costume); });
      const addBalls = (n) => {
        api.ball.serve(Math.max(0, n - game.left)); // n in all, also when others are still up
        api.state.saveUntil = Math.max(api.state.saveUntil, game.t + 10 + 2 * n);
      };

      /** The chapter that is lit, or would be: the first one from st.at on that has not been played, in the end the finale. */
      const next = () => {
        for (let i = 0; i < chapters.length; i++) {
          const c = chapters[(st.at + i) % chapters.length];
          if (!st.played[c.id]) return c;
        }
        return S.finale && !st.played[S.finale.id] ? S.finale : null;
      };
      const current = () => (run ? (run.ordered ? run.goals.find((g) => g.n < g.count) : null) : null);
      const goalText = (hit) => {
        if (!run) return '';
        if (run.ch.jackpot) return `JACKPOT ${(run.jackpot * st.loop).toLocaleString()}`;
        const g = hit?.n < hit?.count ? hit : current() || run.goals.find((x) => x.n < x.count); // the one just hit, or the next
        const sid = [].concat(g?.shot)[0];
        return g ? `${g.say || shots[sid]?.name || sid.toUpperCase()}${g.count > 1 ? `  ${g.n}/${g.count}` : ''}` : '';
      };

      const paint = () => {
        if (!st) return;
        for (const id of shotLamps) lamps.set(id, false);
        if (run?.ch.jackpot) lamps.pulse('jackpot', 2); else if (S.finale?.jackpot) lamps.set('jackpot', false);
        for (const c of all) {
          if (!c.lamp) continue;
          if (run?.ch === c) lamps.pulse(c.lamp, 3);
          else if (st.done[c.id]) lamps.set(c.lamp, true);
          else if (st.played[c.id]) lamps.set(c.lamp, true, 0.3);
          else if (st.lit && next() === c) lamps.blink(c.lamp, 2);
          else lamps.set(c.lamp, false);
        }
        if (run) {
          const want = run.ch.jackpot ? run.ch.jackpot.shots.filter((s) => s !== run.paid) : (run.ordered ? [current()] : run.goals.filter((g) => g.n < g.count)).flatMap((g) => g?.shot);
          for (const sid of want) if (shots[sid]?.lamp) lamps.blink(shots[sid].lamp, 5);
        } else if (st.lit && next()) {
          for (const sid of starts) if (shots[sid]?.lamp) lamps.blink(shots[sid].lamp, 3);
        } else if (next()) {
          for (const sid of qualifies) if (shots[sid]?.lamp) lamps.pulse(shots[sid].lamp, 1.2);
        }
      };

      const panel = () => {
        if (!run) return null;
        const done = run.goals.reduce((a, g) => a + Math.min(g.n, g.count), 0);
        const total = run.goals.reduce((a, g) => a + g.count, 0);
        return { name: run.ch.name, goal: goalText(), timeLeft: Math.max(0, run.t), timeTotal: run.total, image: run.ch.image || null, done, total };
      };

      const begin = (ch, ev) => {
        run = { ch, goals: (ch.goals || []).map((g) => ({ ...g, count: g.count || 1, n: 0 })), ordered: !!ch.ordered, t: ch.time || 45, total: ch.time || 45, every: 0, beat: 0, jackpot: Math.round(((ch.jackpot?.value || 0) * (1 + 0.2 * Object.keys(st.done).length)) / 500) * 500 };
        st.lit = false;
        st.qual = 0;
        if (ev?.id && ev.ball?.held) physics.holdKicker(ev.id, 1.6); // keep the ball while the chapter is introduced
        say(ch.name, 1400, 5); // then its first line
        (ch.intro || []).forEach((line, i) => api.after(1.4 + i * 1.5, () => run?.ch === ch && say(line, 1500, 4)));
        api.audio.play('modeStart');
        lamps.show('radial', { dur: 1.1, x: ev?.x, y: ev?.y });
        api.lights.flash('all', 0.6);
        act(ch.onStart, ev);
        if (ch.multiball) addBalls(ch.multiball);
        api.story(panel());
        api.emit('chapter', { id: ch.id, phase: 'start', chapter: ch });
        paint();
      };

      /** The table as it is between chapters. */
      const rest = () => {
        physics.setMagnet(null, false);
        dress(null);
        api.gravity(null);
        api.room(null);
        api.lights.gi(1, null);
        api.story(null);
      };
      const pause = () => {
        st.kept = run;
        run = null;
        rest();
        paint();
      };
      const resume = () => {
        run = st.kept;
        st.kept = null;
        run.t = Math.max(run.t, 20);
        const r = run;
        api.after(1.6, () => run === r && say(`${r.ch.name} GOES ON`, 2200, 4)); // first of all: whose ball it is
        act((run.ch.onStart || []).map((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !ONCE.has(k))))); // its light, its magnet, its sound
        api.story(panel());
        paint();
      };

      const end = (result, ev) => {
        const ch = run.ch;
        run = null;
        st.played[ch.id] = true;
        if (result === 'complete') {
          st.done[ch.id] = true;
          const pts = (ch.award || 0) * st.loop;
          if (pts) api.score.add(pts, 'chapter', ev && ev.x != null ? { x: ev.x, y: ev.y } : null);
          const extra = (ch.onComplete || []).some((a) => a.extraBall) ? 2500 : 0; // that is announced first
          say(`${ch.name} COMPLETE${pts ? '  ' + pts.toLocaleString() : ''}`, 2800 + extra, 5);
          api.audio.play('modeComplete');
          lamps.show('sweepUp', { dur: 1.3 });
          api.lights.flash('all', 0.9);
          api.fx.flash('#ffffff', 350);
          act(ch.onComplete, ev);
        } else {
          say(`${ch.name} OVER`, 2000, 3);
          api.audio.play('modeFail');
          act(ch.onFail, ev);
        }
        act(ch.onEnd, ev);
        rest();
        if (!next()) {
          // every chapter and the finale played: the story starts over, worth more
          st.played = {};
          st.done = {};
          st.loop++;
          const mine = st;
          api.after(3, () => st === mine && say(`THE STORY BEGINS AGAIN  x${st.loop}`, 2500, 3)); // unless it is another player's turn by then
        }
        if (S.autoLight) st.lit = true;
        api.emit('chapter', { id: ch.id, phase: result, chapter: ch });
        paint();
      };

      const onShot = (sid, ev) => {
        if (game.state.mode !== 'play' || game.state.tilted) return;
        if (run) {
          const ch = run.ch;
          if (ch.jackpot?.shots.includes(sid) && sid === run.paid) {
            say('NOW ANOTHER SHOT', 1200, 3);
          } else if (ch.jackpot?.shots.includes(sid)) {
            const pts = run.jackpot * st.loop;
            api.score.add(pts, 'jackpot', ev.x != null ? { x: ev.x, y: ev.y } : null);
            say('JACKPOT ' + pts.toLocaleString(), 2000, 5);
            api.audio.play('jackpot');
            api.emit('jackpot', { points: pts, shot: sid });
            api.lights.flash('all', 0.5);
            lamps.show('sparkle', { dur: 0.9 });
            run.jackpot += ch.jackpot.step || 0;
            run.paid = ch.jackpot.shots.length > 1 ? sid : null;
            paint();
          }
          const g = run.ordered ? current() : run.goals.find((x) => [].concat(x.shot).includes(sid) && x.n < x.count);
          if (g && [].concat(g.shot).includes(sid)) {
            g.n++;
            if (ch.shotScore) api.score.add(ch.shotScore * st.loop, 'story', ev.x != null ? { x: ev.x, y: ev.y } : null);
            api.audio.play('shotMade', { note: g.n });
            lamps.show('radial', { dur: 0.7, x: ev.x, y: ev.y });
            if (ev.x != null) api.fx.ring(ev.x, ev.y, { color: '#ffffff', radius: 9 });
            if (run.goals.every((x) => x.n >= x.count)) { if (run.goals.length) end('complete', ev); }
            else { say(goalText(g), 1600, 3); paint(); }
          }
          if (run) act(ch.onShot?.[sid], ev);
          return;
        }
        if (starts.includes(sid) && st.lit && next()) { begin(next(), ev); return; }
        if (!st.lit && next() && qualifies.includes(sid) && ++st.qual >= (S.qualify.count || 1)) {
          st.lit = true;
          say(S.qualify.say || 'CHAPTER IS LIT', 2000, 3);
          api.audio.play('chapterLit');
          lamps.show('sweepDown', { dur: 0.9 });
          paint();
        }
      };

      for (const [name, ids] of Object.entries(byEvent)) {
        api.on(name, (ev) => {
          for (const sid of ids) {
            const d = shots[sid];
            if (d.id && ev.id !== d.id) continue;
            if (d.phase && ev.phase !== d.phase) continue;
            if (d.kind && ev.def?.kind !== d.kind) continue;
            if (d.of !== undefined && ![ev.name, ev.face, ev.n].includes(d.of)) continue;
            onShot(sid, ev);
          }
        });
      }

      api.onFrame(({ dt }) => {
        if (!run || game.state.mode !== 'play' || game.state.tilted) return;
        run.t -= dt;
        const ev = run.ch.every;
        if (ev && (run.every += dt) >= ev.sec) { run.every = 0; act(Array.isArray(ev.do[0]) ? ev.do[run.beat++ % ev.do.length] : ev.do); }
        api.story(panel());
        if (run.t <= 0) end(run.ch.jackpot ? 'complete' : 'fail');
      });
      // what a chapter made of the ball ends with it: the next one is an ordinary ball, also one that is given back
      for (const name of ['ball:lost', 'ball:saved']) api.on(name, (ev) => { if (!ev.remaining) dress(null); });
      api.on('ball:lost', (ev) => { if (run?.ch.multiball && ev.remaining <= 1) end(game.state.tilted ? 'fail' : 'complete'); });
      api.on('ball:end', () => {
        if (run && game.state.tilted) end('fail');
        else if (run?.ch.jackpot) end('complete');
        else if (run) pause();
      });
      api.on('ball:ready', (e) => { if (st.kept && !e.relaunch) resume(); });
      api.on('sling', () => {
        const c = !run && next();
        if (!c || c === S.finale) return;
        st.at = (chapters.indexOf(c) + 1) % chapters.length;
        if (st.lit && next() !== c) paint();
      });
      const seat = () => {
        run = null;
        st = api.own(() => ({ played: {}, done: {}, at: Math.max(0, first), lit: S.firstLit !== false, qual: 0, loop: 1, kept: null }));
        rest();
        paint();
      };
      api.on('game:start', () => { first = chapters.length ? game.nth % chapters.length : 0; seat(); });
      api.on('player', seat);
      api.on('game:over', () => { run = null; rest(); });
      // attract mode: slow light shows roll over the table while nobody is playing
      let idle = 0;
      api.onFrame(({ dt }) => {
        if (game.state.mode !== 'attract') return;
        if ((idle += dt) > 2.6) { idle = 0; lamps.show(['sweepUp', 'radial', 'sparkle', 'sweepDown', 'chase'][Math.floor(game.t / 2.6) % 5], { dur: 2.2, hz: 6 }); }
      });
      seat();
      api.storyState = () => ({ ...st, running: run?.ch.id || null, goal: goalText() });
      return () => {
        if (run) st.lit = true; // switched off in the middle of a chapter: it can be started again
        for (const id of shotLamps) lamps.set(id, false);
        for (const c of all) if (c.lamp) lamps.set(c.lamp, false);
        rest();
      };
    },
  };
}
