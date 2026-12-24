import { playing, refused, report, soak } from './kickbacks.mjs';

export const example = { magnasaves: [{ id: 'm', x: 5, y: 42 }, { id: 'm2', x: 47, y: 42 }] };

export default async function magnasaves(check, { bench, run }) {
  const mag = (o = {}, more = {}) => ({ magnasaves: [{ id: 'm', x: 5, y: 42, ...o }], ...more });
  const at = (w) => w.ph.parts.get('m');
  const events = (w, phase) => w.log.filter((e) => e.n === 'magnasave' && (!phase || e.phase === phase));
  const fine = (w, secs, fn) => { for (let i = 0; i < secs * 600; i++) { w.ph.substep(w.ph.h); if (fn && fn(i) === false) return; } };
  const press = (w) => { w.ph.action(true); w.ph.action(false); };
  /** A ball falls along the wall into the outlane, and LAUNCH is pressed when it is `above` cm over the magnet (null: never). */
  const fall = (v, above, o = {}, more = {}) => {
    const w = bench(mag(o, more));
    const x = (o.x ?? 5) < 28 ? 1.5 : 50.5;
    const b = w.ph.spawnBall(x, 56, 0, -v);
    b.uy = -v;
    let t0 = 0;
    let still = 9;
    fine(w, 8, () => {
      if (!t0 && above != null && b.y < 42 + above) { press(w); t0 = w.ph.time; }
      if (t0 && w.ph.time - t0 > 1.2 && w.ph.time - t0 < 1.39) still = Math.min(still, Math.hypot(b.x - at(w).def.x, b.y - 42));
      return !events(w, 'off').length && b.alive;
    });
    let top = 0;
    let x20 = null;
    fine(w, 5, () => { top = Math.max(top, b.y); if (x20 == null && b.y < 20) x20 = b.x; return b.alive && x20 == null; });
    return { w, b, still, top, x20, saved: still < 0.3 && x20 > 3.5 && x20 < 48.5 };
  };

  const speeds = [60, 90, 120, 150];
  check('a ball that falls into the outlane is lost when nobody presses', speeds.every((v) => { const r = fall(v, null); return r.x20 < 3 && !events(r.w).length; }));
  const inTime = speeds.map((v) => [8, 6, 4, 2, 1].map((a) => fall(v, a).saved));
  check('LAUNCH saves it at 60 to 150 cm/s, as long as it is above the magnet', inTime.every((r) => r.every(Boolean)), speeds.map((v, i) => `${v}: ${inTime[i].filter(Boolean).length} of 5`).join(', '));
  check('pressed too late, it is lost', speeds.every((v) => !fall(v, -4).saved));
  {
    const { w, b, still, top, x20 } = fall(100, 5);
    const [on, off] = [events(w, 'on'), events(w, 'off')];
    check('it holds the ball on its core for `secs`, and says so once', on.length === 1 && off.length === 1 && on[0].ball === b && off[0].ball === b && Math.abs(off[0].t - on[0].t - 1.4) < 0.01 && still < 0.1, `on ${(off[0].t - on[0].t).toFixed(2)} s, ball ${still.toFixed(2)} cm from the middle`);
    check('then it throws the ball back up the table, over to the other flipper', top > 65 && x20 > 28 && x20 < 45, `up to y=${top.toFixed(0)}, comes down at x=${x20.toFixed(0)}`);
    const r = fall(100, 5, { x: 47 });
    check('on the right side the same, mirrored', r.saved && r.top > 65 && r.x20 > 7 && r.x20 < 24, `comes down at x=${r.x20.toFixed(0)}`);
  }
  {
    // what it pulls with, on a ball at rest half way out: a rolling ball gets 5/7 of it, a slipping one all of it
    const w = bench(mag({ x: 26, y: 60 }, { physics: { tiltDeg: 0.0001, rollingDrag: 0 } }));
    const b = w.ph.spawnBall(30, 60);
    press(w);
    fine(w, 0.005);
    const a = Math.hypot(b.vx, b.vy) / 0.005;
    check('it pulls with `strength`, less further out', b.vx < 0 && a > (5 / 7) * 950 * 0.95 && a < 950 * 1.02, `${a.toFixed(0)} cm/s² half way out, expected ${(950 * 5 / 7).toFixed(0)} to 950`);
    const out = w.ph.spawnBall(26, 68.5);
    fine(w, 0.2);
    check('and not at all beyond `r`', out.vx === 0 && Math.abs(out.vy) < 0.1);
  }
  {
    const w = bench(mag({ each: false }));
    press(w);
    run(w.ph, 0.5);
    check('pressed with no ball in reach, it keeps its charge', at(w).on && !events(w).length);
    const early = (secs) => { const v = bench(mag()); v.ph.spawnBall(5, 50 + 0.5 + 100 * secs, 0, -100); press(v); run(v.ph, 1); return events(v, 'on').length; };
    check('a press just before the ball is in reach counts, an earlier one does not', early(0.15) === 1 && early(0.45) === 0);
    const b = w.ph.spawnBall(5, 47);
    press(w);
    run(w.ph, 2.5);
    w.ph.removeBall(b);
    w.ph.spawnBall(5, 47);
    press(w);
    run(w.ph, 1);
    check('one use empties it', events(w, 'on').length === 1 && !at(w).on && !events(w, 'lit').length);
    w.ph.fresh();
    const stays = at(w).on;
    w.ph.setPart('m', true);
    w.ph.setPart('m', true);
    check('the rules charge it again, and it says so once', !stays && at(w).on && events(w, 'lit').length === 1);
    const next = (o) => { const v = bench(mag(o)); v.ph.setPart('m', false); v.ph.fresh(); return at(v).on; };
    check('every new ball charges it again, but not one that starts empty, unless `each` says so', next({}) && !next({ on: false }) && next({ on: false, each: true }) && !next({ each: false }));
  }
  {
    const w = bench(mag());
    const b = w.ph.spawnBall(5, 47);
    press(w);
    run(w.ph, 0.6);
    w.ph.setPart('m', false);
    const off = events(w, 'off').length;
    run(w.ph, 0.4);
    check('switched off while it pulls, it lets go at once', off === 1 && events(w, 'off').length === 1 && Math.hypot(b.x - 5, b.y - 42) > 4);
    const v = bench(mag());
    const [c, d] = [v.ph.spawnBall(5, 46), v.ph.spawnBall(5, 38.5)];
    press(v);
    run(v.ph, 1.2);
    const both = [c, d].every((o) => Math.hypot(o.x - 5, o.y - 42) < 2.9);
    v.ph.removeBall(d);
    run(v.ph, 1);
    check('two balls at once: it holds both, and neither sticks', both && Math.hypot(c.x - 5, c.y - 42) > 4 && events(v, 'on').length === 1);
    const u = bench(mag());
    const e = u.ph.spawnBall(5, 45, 0, 0);
    e.z = 9;
    press(u);
    check('it does not reach a ball that flies over it', !events(u).length);
    const g = bench(mag());
    g.ph.change(g.ph.spawnBall(5, 46), { of: 'glass' }, 0.01);
    run(g.ph, 0.05);
    press(g);
    const alone = events(g).length === 0 && at(g).on;
    const steel = g.ph.spawnBall(8, 45);
    press(g);
    check('it leaves a ball without iron alone, and pulls the steel one', alone && events(g, 'on')[0]?.ball === steel);
  }
  {
    const g = playing(mag());
    g.game.start();
    g.launch();
    Object.assign(g.ph.balls[0], { x: 1.5, y: 47, vx: 0, vy: -100 });
    g.game.plunger(true);
    g.game.plunger(false);
    g.tick(1);
    check('in a game: the launch button saves the ball', at(g).left > 0 && Math.hypot(g.ph.balls[0].x - 5, g.ph.balls[0].y - 42) < 0.3 && g.game.state.mode === 'play');
  }
  check('one that could not work is refused', /r must/.test(refused(mag({ r: 1 }))) && /strength/.test(refused(mag({ strength: 0 }))) && /secs/.test(refused(mag({ secs: 0 }))) && !refused(mag()), refused(mag({ r: 1 })));

  const many = soak(bench, { magnasaves: [{ id: 'm', x: 5, y: 42, each: true }, { id: 'n', x: 30, y: 60, r: 12, strength: 6000, secs: 0.8 }] }, { x: 5, y: 42, poke: (ph, r) => { if (r() < 0.6) ph.action(true); else ph.setPart(r() < 0.5 ? 'm' : 'n', r() < 0.8); } });
  check('soak: balls thrown at magnets that pull and let go stay on the table, none stick', !many.bad.length && !many.stuck.length, report(many));
}
