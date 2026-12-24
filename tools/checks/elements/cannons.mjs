import { bounceOf } from '../../../src/core/physics-config.js';
import { landings, playing, refused, report, soak, toSeg } from './kickbacks.mjs';

export const example = { cannons: [{ id: 'c', x: 26, y: 56 }] };

export default async function cannons(check, { bench, run }) {
  const gun = (o = {}, more = {}) => ({ cannons: [{ id: 'c', x: 26, y: 56, ...o }], ...more });
  const at = (w) => w.ph.parts.get('c');
  const deg = (a) => (a * 180) / Math.PI;
  const events = (w, phase) => w.log.filter((e) => e.n === 'cannon' && (!phase || e.phase === phase));
  const fine = (w, secs, fn) => { for (let i = 0; i < secs * 600; i++) { w.ph.substep(w.ph.h); if (fn && fn(i) === false) return; } };
  const load = (o, seed) => { // one ball shot into the breech from below
    const w = bench(gun(o), { seed });
    w.ball = w.ph.spawnBall(26, 48, 0, 180);
    run(w.ph, 2, () => !events(w, 'load').length);
    return w;
  };

  {
    const hit = [];
    for (const v of [60, 150, 300, 500, 700]) for (const off of [-0.9, 0, 0.9]) {
      const w = bench(gun());
      w.ph.spawnBall(26 + off, 50, 0, v);
      run(w.ph, 1.5);
      if (events(w, 'load').length === 1 && at(w).held) hit.push(v);
    }
    check('it catches a ball shot in from behind, at any speed', hit.length === 15, `${hit.length} of 15, 60 to 700 cm/s, up to 0.9 cm off the middle`);
  }
  {
    const w = load({ wait: 20 });
    const t0 = w.ph.time;
    let lo = 999;
    let hi = -999;
    const turns = [];
    let was = 0;
    let off = 0;
    fine(w, 10, () => {
      const it = at(w);
      lo = Math.min(lo, deg(it.a));
      hi = Math.max(hi, deg(it.a));
      if (it.w * was < 0) turns.push(w.ph.time - t0);
      if (it.w) was = it.w;
      if (w.ph.time - t0 > 0.5) off = Math.max(off, Math.hypot(w.ball.x - 26, w.ball.y - 56));
    });
    const period = turns[3] - turns[1];
    check('loaded, it swings from fromDeg to toDeg, there and back in `secs`', Math.abs(lo - 55) < 0.1 && Math.abs(hi - 125) < 0.1 && Math.abs(period - 2.4) < 0.01, `${lo.toFixed(1)}° to ${hi.toFixed(1)}° in ${period.toFixed(2)} s`);
    check('the ball lies still in the breech meanwhile', off < 0.02 && w.ball.held === at(w), `${off.toFixed(3)} cm from it`);
  }
  {
    // LAUNCH, at different moments of the swing
    const dirs = [];
    const speeds = [];
    const lost = [];
    let ok = true;
    for (let i = 0; i < 12; i++) {
      const w = load({}, i + 1);
      run(w.ph, 0.4 + i * 0.21);
      w.ph.action(true);
      w.ph.action(false);
      const [e] = events(w, 'fire');
      speeds.push(Math.hypot(w.ball.vx, w.ball.vy));
      fine(w, 0.5, () => Math.hypot(w.ball.x - 26, w.ball.y - 56) < 8);
      const way = deg(Math.atan2(w.ball.y - 56, w.ball.x - 26));
      dirs.push(Math.abs(way - deg(e.angle)));
      lost.push(1 - Math.hypot(w.ball.vx, w.ball.vy) / speeds.at(-1));
      if (events(w, 'fire').length !== 1 || e.ball !== w.ball || Math.abs(e.angle - at(w).a) > 0.02) ok = false;
    }
    check('LAUNCH fires it where the barrel points', ok && Math.max(...dirs) < 1, `at most ${Math.max(...dirs).toFixed(2)}° off`);
    check('as fast as the table says, as exactly as a coil can', speeds.every((v) => Math.abs(v / 430 - 1) < 0.0501), `${Math.min(...speeds).toFixed(0)} to ${Math.max(...speeds).toFixed(0)} cm/s`);
    check('and it does not rub off its speed in the barrel', Math.max(...lost) < 0.02, `${(Math.max(...lost) * 100).toFixed(1)} % slower at the muzzle`);
    const w = bench(gun());
    w.ph.action(true);
    run(w.ph, 1);
    check('LAUNCH does nothing while it is empty', !events(w).length && at(w).a === at(w).mid);
  }
  {
    const w = load();
    run(w.ph, 9);
    const wait = (v) => events(v, 'fire')[0].t - events(v, 'load')[0].t;
    const v = load({ wait: 2 });
    v.ph.holdKicker('c', 1.5); // a scene holds the ball a little longer
    run(v.ph, 5);
    check('it fires by itself after `wait` seconds, later when a scene holds it', Math.abs(wait(w) - 7) < 0.02 && Math.abs(wait(v) - 3.5) < 0.02, `${wait(w).toFixed(2)} s, ${wait(v).toFixed(2)} s`);
    check('empty, it comes back to rest pointing half way', at(w).a === at(w).mid && at(w).w === 0 && at(w).phi === 0);
  }
  {
    // a second ball while it is loaded: from behind, and down the barrel
    for (const [name, x, y, vy] of [['from behind', 26, 46, 260], ['into the muzzle', 26, 66, -120]]) {
      const w = bench(gun({ wait: 3, fromDeg: 90, toDeg: 90 }));
      const a = w.ph.spawnBall(26, 50, 0, 200);
      run(w.ph, 0.5);
      const b = w.ph.spawnBall(x, y, 0, vy);
      let near = 9;
      fine(w, 1.5, () => { near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)); });
      check(`a second ball ${name} does not get in and does not push the first one out`, a.held === at(w) && !b.held && events(w, 'load').length === 1 && near > 2 * a.r - 0.1, `${near.toFixed(2)} cm apart at the nearest`);
      run(w.ph, 14);
      check('and both are back in play in the end', !a.held && !b.held, events(w).map((e) => e.phase).join(' '));
    }
    const w = bench(gun());
    const c = w.ph.spawnBall(26, 68, 0, -60);
    run(w.ph, 2);
    check('a ball that drops into the muzzle rolls down the barrel and loads it', c.held === at(w));
  }
  {
    // off: an empty barrel
    const w = bench(gun({ on: false }));
    const b = w.ph.spawnBall(26, 48, 0, 220);
    let top = 0;
    run(w.ph, 1, () => { top = Math.max(top, b.y); });
    const slow = w.ph.spawnBall(26, 50, 0, 60);
    run(w.ph, 6);
    check('switched off, a ball rolls through it, or back out', top > 66 && !b.alive && !slow.alive && !events(w).length, `up to y=${top.toFixed(0)}`);
    const v = load();
    run(v.ph, 0.6);
    v.ph.setPart('c', false);
    run(v.ph, 0.1);
    check('switched off while it is loaded, it fires at once', events(v, 'fire').length === 1 && !at(v).held);
    v.ph.setPart('c', true);
    run(v.ph, 1.5);
    v.ph.removeBall(v.ball);
    const again = v.ph.spawnBall(26, 48, 0, 180);
    run(v.ph, 1);
    check('switched on again, it catches the next ball', again.held === at(v));
    v.ph.removeBall(again);
    run(v.ph, 3);
    check('when its ball is taken away, it goes back to rest', !at(v).held && at(v).a === at(v).mid && events(v, 'fire').length === 1);
    // a ball that has come to rest in a barrel that is off, on a level table
    const u = bench(gun({ on: false }, { physics: { tiltDeg: 0.0001 } }));
    const c = u.ph.spawnBall(26, 59, 0, 0);
    let up = 0;
    run(u.ph, 2, () => { up = Math.max(up, c.y); });
    check('a ball that comes to rest in the barrel is thrown out, even when it is off', events(u, 'fire').length === 1 && up > 90, `up to y=${up.toFixed(0)}`);
  }
  {
    // the barrel is iron, and hollow; it lies level only while it swings
    const level = { physics: { tiltDeg: 0.0001, rollingDrag: 0 } };
    const w = bench(gun({}, level));
    const b = w.ph.spawnBall(20, 60, 100, 0);
    b.ux = 0;
    fine(w, 0.2, () => b.vx > 0);
    const want = bounceOf(w.ph.mats.metal, 100);
    check('a ball bounces off the barrel as off metal', Math.abs(-b.vx / 100 - want) < 0.03 && Math.abs(b.x - (26 - 1.75 - 0.3 - 1.35)) < 0.3, `keeps ${(-b.vx / 100).toFixed(2)} of its speed, expected ${want.toFixed(2)}, at x=${b.x.toFixed(2)}`);
    let sunk = 0;
    for (const size of [1, 2.2]) { // down on the corner of its muzzle, a ball like any other and a giant
      const v = bench(gun());
      const e = v.ph.spawnBall(26 + 1.75 + size, 76, 0, -40);
      v.ph.change(e, { size }, 0.01);
      fine(v, 1.2, () => { sunk = Math.max(sunk, e.r + 0.3 - toSeg(e.x, e.y, { ax: 27.75, ay: 56.3, bx: 27.75, by: 62.3 })); });
    }
    check('no ball sinks into the corner of its muzzle, however big it is', sunk > -0.1 && sunk < 0.05, `at most ${sunk.toFixed(2)} cm deep`);
    const air = bench(gun());
    const c = air.ph.spawnBall(26.3, 60, 0, 0);
    c.z = 8;
    let low = 99;
    let far = 0;
    let last = c.x;
    fine(air, 1.2, () => { if (Math.abs(c.x - 26) < 1.7) low = Math.min(low, c.z - c.r); far = Math.max(far, Math.abs(c.x - last)); last = c.x; });
    check('a ball that comes down on top of it rolls off to the side', low > 2.5 && Math.abs(c.x - 26) > 3 && !c.held, `never below ${low.toFixed(1)} cm over the barrel`);
    const jump = landings(bench(gun({ on: false })), { x: 28, y: 57, rx: 3, ry: 7 });
    check('wherever a ball comes down on it, it does not jump to the side', jump < 0.3, `at most ${jump.toFixed(2)} cm in 1/600 s`);
    const over = bench(gun());
    const d = over.ph.spawnBall(19, 60, 300, 0);
    d.z = 6.5;
    run(over.ph, 0.05);
    check('one that flies higher passes over it', d.x > 32 && Math.abs(d.vx - 300) < 10, `x=${d.x.toFixed(0)}`);
  }
  {
    // the swinging barrel meets a ball that lies in a corner and cannot get away
    const w = bench(gun({ wait: 30 }, { walls: [{ id: 'corner', mat: 'wood', pts: [[19.5, 66], [19.5, 57], [21.1, 57.14]] }] }));
    w.ph.spawnBall(26, 48, 0, 180);
    run(w.ph, 0.3);
    const b = w.ph.spawnBall(20.86, 58.48);
    let over = 0;
    let hi = 0;
    fine(w, 12, () => { for (const [ax, ay, bx, by] of [[19.5, 66, 19.5, 57], [19.5, 57, 21.1, 57.14]]) over = Math.max(over, b.r - toSeg(b.x, b.y, { ax, ay, bx, by })); hi = Math.max(hi, deg(at(w).a)); });
    // the barrel touches the ball when their middles are a barrel's half width and a ball apart
    const dx = 20.85 - 26;
    const dy = 58.47 - 56;
    const touch = deg(Math.atan2(dy, dx) - Math.asin((1.75 + 0.3 + b.r) / Math.hypot(dx, dy)));
    check('it does not squeeze a ball in a corner: it turns round', over < 0.1 && Math.abs(hi - touch) < 1 && at(w).held, `pressed ${over.toFixed(3)} cm into the walls at most, turned round at ${hi.toFixed(0)}°, the ball is at ${touch.toFixed(0)}°`);
  }
  {
    const w = bench(gun({ wait: 30 }));
    const b = w.ph.spawnBall(26, 48, 0, 180);
    run(w.ph, 0.3);
    w.ph.change(b, { size: 0.6 });
    run(w.ph, 1);
    check('a ball that shrinks in the breech still lies on the floor', at(w).held === b && b.r < 0.9 && Math.abs(b.z - b.r) < 1e-9, `${(b.z - b.r).toFixed(2)} cm above it`);
  }
  {
    const g = playing(gun());
    g.game.start();
    g.launch();
    for (const b of [...g.ph.balls]) { b.x = 26; b.y = 48; b.vx = 0; b.vy = 180; }
    const before = g.game.state.score;
    g.tick(1);
    const loaded = g.game.state.score - before;
    g.game.plunger(true);
    g.tick(0.1);
    check('in a game: loading it scores, and the launch button fires it', loaded === 1000 && g.log.some((e) => e.name === 'cannon' && e.phase === 'fire') && g.game.state.score - before === 1000, `${loaded} points`);
    const h = playing(gun({}, { physics: { cannons: { points: 300 } } }));
    h.game.start();
    h.launch();
    Object.assign(h.ph.balls[0], { x: 26, y: 48, vx: 0, vy: 180 });
    const was = h.game.state.score;
    h.tick(1);
    check('`points` can also be set for all of them in physics.json', h.game.state.score - was === 300, `${h.game.state.score - was} points`);
  }
  const wrong = (d) => refused(gun(d));
  check('one that rests level is refused, a ball would lie on it for ever', /level/.test(wrong({ fromDeg: -30, toDeg: 40 })) && !wrong({}) && !wrong({ fromDeg: 235, toDeg: 305 }), wrong({ fromDeg: -30, toDeg: 40 }));

  check('so is one that is too narrow for a ball, that turns in no time, or that swings into a wall', /r must/.test(wrong({ r: 1.4 })) && /secs/.test(wrong({ secs: 0 })) && /swing into wall "wallL"/.test(wrong({ x: 4 })) && !wrong({ x: 9 }), wrong({ x: 4 }));
  check('and a wide one that points so low that its carriage makes a pocket', /too level/.test(wrong({ r: 5, fromDeg: 20, toDeg: 70 })) && !wrong({ r: 5 }));

  const many = soak(bench, { cannons: [{ id: 'c', x: 26, y: 50, wait: 1.5, secs: 1.2 }, { id: 'down', x: 12, y: 72, fromDeg: 250, toDeg: 320, wait: 1 }] }, { x: 26, y: 46, poke: (ph, r) => { if (r() < 0.5) ph.action(true); else ph.setPart(r() < 0.5 ? 'c' : 'down', r() < 0.7); }, may: (b) => b.held });
  check('soak: balls thrown at two busy cannons stay on the table, none stick', !many.bad.length && !many.stuck.length, report(many));
}
