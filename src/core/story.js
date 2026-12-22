// Story engine: reads a machine's rules.json and runs its chapters as a plugin, so it can be
// switched off in the drawer like any other feature.
//
//   shots:   name → which event counts ({ on: 'ramp', id: 'stairs', phase: 'exit', lamp: 'shotRamp' })
//   story:   { start: shot that begins a lit chapter, qualify: { shot, count } to light the next one,
//              chapters: [{ id, name, lamp, image, intro[], time, goals[{ shot, count, say }], ordered,
//                           shotScore, award, onStart[], onComplete[], onFail[], onEnd[], every{sec, do[]} }],
//              finale: a chapter with { multiball, jackpot: { shots[], value, step } } }
//   actions: { say } { score } { bonus } { magnet, on } { gi, color } { flash } { show } { sound }
//            { ballSave } { multiball } { extraBall } { shake } { lamp, mode }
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
      const byEvent = {};
      for (const [id, d] of Object.entries(shots)) (byEvent[d.on] ||= []).push(id);
      const shotLamps = [...new Set(Object.values(shots).map((d) => d.lamp).filter(Boolean))];
      let st;
      let run = null;

      const say = (t, ms = 2200, pri = 4) => api.hud.message(t, ms, pri);
      const act = (list, ev) => {
        for (const a of list || []) {
          if (a.say) say(a.say, a.ms);
          if (a.score) api.score.add(a.score * st.loop, 'story', ev && ev.x != null ? { x: ev.x, y: ev.y } : null);
          if (a.bonus) api.score.bonus(a.bonus);
          if (a.magnet) physics.setMagnet(a.magnet === 'all' ? null : a.magnet, a.on !== false);
          if (a.gi != null) api.lights.gi(a.gi, a.color || null);
          if (a.flash) api.lights.flash(a.flash, a.dur);
          if (a.show) lamps.show(a.show, a);
          if (a.sound) api.audio.play(a.sound, a);
          if (a.ballSave) api.state.saveUntil = Math.max(api.state.saveUntil || 0, game.t + a.ballSave);
          if (a.multiball) addBalls(a.multiball);
          if (a.extraBall) api.state.extraBalls++;
          if (a.shake) api.fx.shake(a.shake);
          if (a.lamp) (lamps[a.mode || 'set'] || lamps.set).call(lamps, a.lamp, a.value ?? true);
        }
      };
      const addBalls = (n) => {
        const L = api.layout;
        for (let i = 1; i < n; i++) {
          api.after(1.2 + i * 0.9, () => {
            if (game.state.mode !== 'play') return;
            api.ball.spawn(L.width * 0.3 + Math.random() * L.width * 0.3, L.length - 14, (Math.random() - 0.5) * 80, -40);
            api.audio.play('eject');
          });
        }
        api.state.saveUntil = Math.max(api.state.saveUntil || 0, game.t + 14);
      };

      const next = () => chapters.find((c) => !st.played[c.id]) || (S.finale && !st.played[S.finale.id] ? S.finale : null);
      const current = () => (run ? (run.ordered ? run.goals.find((g) => g.n < g.count) : null) : null);
      const goalText = () => {
        if (!run) return '';
        if (run.ch.jackpot) return `JACKPOT ${(run.jackpot * st.loop).toLocaleString()}`;
        const g = current() || run.goals.find((x) => x.n < x.count);
        return g ? `${g.say || shots[g.shot]?.name || g.shot.toUpperCase()}${g.count > 1 ? `  ${g.n}/${g.count}` : ''}` : '';
      };

      const paint = () => {
        if (!st) return;
        for (const id of shotLamps) lamps.set(id, false);
        for (const c of all) {
          if (!c.lamp) continue;
          if (run?.ch === c) lamps.pulse(c.lamp, 3);
          else if (st.done[c.id]) lamps.set(c.lamp, true);
          else if (st.played[c.id]) lamps.set(c.lamp, true, 0.3);
          else if (st.lit && next() === c) lamps.blink(c.lamp, 2);
          else lamps.set(c.lamp, false);
        }
        if (run) {
          const want = run.ch.jackpot ? run.ch.jackpot.shots : run.ordered ? [current()?.shot] : run.goals.filter((g) => g.n < g.count).map((g) => g.shot);
          for (const sid of want) if (shots[sid]?.lamp) lamps.blink(shots[sid].lamp, 5);
        } else if (st.lit && next()) {
          if (shots[S.start]?.lamp) lamps.blink(shots[S.start].lamp, 3);
        } else if (next() && S.qualify && shots[S.qualify.shot]?.lamp) lamps.pulse(shots[S.qualify.shot].lamp, 1.2);
      };

      const panel = () => {
        if (!run) return null;
        const done = run.goals.reduce((a, g) => a + Math.min(g.n, g.count), 0);
        const total = run.goals.reduce((a, g) => a + g.count, 0);
        return { name: run.ch.name, goal: goalText(), timeLeft: Math.max(0, run.t), timeTotal: run.total, image: run.ch.image || null, done, total };
      };

      const begin = (ch, ev) => {
        run = { ch, goals: (ch.goals || []).map((g) => ({ ...g, count: g.count || 1, n: 0 })), ordered: !!ch.ordered, t: ch.time || 45, total: ch.time || 45, every: 0, jackpot: ch.jackpot?.value || 0, balls: false };
        st.lit = false;
        st.qual = 0;
        if (ev?.id && ev.ball?.held) physics.holdKicker(ev.id, 1.6); // keep the ball while the chapter is introduced
        say(ch.name, 2600, 5);
        (ch.intro || []).forEach((line, i) => api.after(1.4 + i * 1.5, () => run?.ch === ch && say(line, 1500, 4)));
        api.audio.play('modeStart');
        lamps.show('radial', { dur: 1.1, x: ev?.x, y: ev?.y });
        api.lights.flash('all', 0.6);
        act(ch.onStart, ev);
        if (ch.multiball) { addBalls(ch.multiball); api.after(3, () => run && (run.balls = true)); }
        api.story(panel());
        api.emit('chapter', { id: ch.id, phase: 'start', chapter: ch });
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
          say(`${ch.name} COMPLETE${pts ? '  ' + pts.toLocaleString() : ''}`, 2800, 5);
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
        physics.setMagnet(null, false);
        api.lights.gi(1, null);
        api.story(null);
        if (!next()) {
          // every chapter and the finale played: the story starts over, worth more
          st.played = {};
          st.done = {};
          st.loop++;
          api.after(3, () => say(`THE STORY BEGINS AGAIN  x${st.loop}`, 2500, 3));
        }
        if (S.autoLight) st.lit = true;
        api.emit('chapter', { id: ch.id, phase: result, chapter: ch });
        paint();
      };

      const onShot = (sid, ev) => {
        if (game.state.mode !== 'play' || game.state.tilted) return;
        if (run) {
          const ch = run.ch;
          if (ch.jackpot?.shots.includes(sid)) {
            const pts = run.jackpot * st.loop;
            api.score.add(pts, 'jackpot', ev.x != null ? { x: ev.x, y: ev.y } : null);
            say('JACKPOT ' + pts.toLocaleString(), 2000, 5);
            api.audio.play('jackpot');
            api.lights.flash('all', 0.5);
            lamps.show('sparkle', { dur: 0.9 });
            run.jackpot += ch.jackpot.step || 0;
          }
          const g = run.ordered ? current() : run.goals.find((x) => x.shot === sid && x.n < x.count);
          if (g && g.shot === sid) {
            g.n++;
            if (ch.shotScore) api.score.add(ch.shotScore * st.loop, 'story', ev.x != null ? { x: ev.x, y: ev.y } : null);
            api.audio.play('shotMade', { note: g.n });
            lamps.show('radial', { dur: 0.7, x: ev.x, y: ev.y });
            if (ev.x != null) api.fx.ring(ev.x, ev.y, { color: '#ffffff', radius: 9 });
            if (run.goals.every((x) => x.n >= x.count)) { if (run.goals.length) end('complete', ev); }
            else { say(goalText(), 1600, 3); paint(); }
          }
          if (run) act(ch.onShot?.[sid], ev);
          return;
        }
        if (sid === S.start && st.lit && next()) { begin(next(), ev); return; }
        if (!st.lit && next() && S.qualify?.shot === sid && ++st.qual >= (S.qualify.count || 1)) {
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
            onShot(sid, ev);
          }
        });
      }

      api.onFrame(({ dt }) => {
        if (!run || game.state.mode !== 'play') return;
        run.t -= dt;
        const ev = run.ch.every;
        if (ev && (run.every += dt) >= ev.sec) { run.every = 0; act(ev.do); }
        api.story(panel());
        if (run.t <= 0) end(run.ch.jackpot ? 'complete' : 'fail');
      });
      api.on('ball:lost', (ev) => { if (run?.balls && ev.remaining <= 1) end('complete'); });
      api.on('ball:end', () => { if (run) end(run.ch.jackpot ? 'complete' : 'fail'); });
      const reset = () => {
        run = null;
        st = { played: {}, done: {}, lit: S.firstLit !== false, qual: 0, loop: 1 };
        api.story(null);
        physics.setMagnet(null, false);
        api.lights.gi(1, null);
        paint();
      };
      api.on('game:start', reset);
      api.on('game:over', () => { run = null; api.story(null); physics.setMagnet(null, false); api.lights.gi(1, null); });
      // attract mode: slow light shows roll over the table while nobody is playing
      let idle = 0;
      api.onFrame(({ dt }) => {
        if (game.state.mode !== 'attract') return;
        if ((idle += dt) > 2.6) { idle = 0; lamps.show(['sweepUp', 'radial', 'sparkle', 'sweepDown', 'chase'][Math.floor(game.t / 2.6) % 5], { dur: 2.2, hz: 6 }); }
      });
      reset();
      api.storyState = () => ({ ...st, running: run?.ch.id || null, goal: goalText() });
      return () => {
        for (const id of shotLamps) lamps.set(id, false);
        for (const c of all) if (c.lamp) lamps.set(c.lamp, false);
        api.story(null);
        physics.setMagnet(null, false);
        api.lights.gi(1, null);
      };
    },
  };
}
