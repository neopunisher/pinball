import { bounceOf } from '../../../src/core/physics-config.js';
import { landings, playing, refused, report, soak } from './kickbacks.mjs';

const LANE = { x: 16, y: 74, path: [[11, 70], [8, 63], [8, 54]], exit: { angleDeg: 290, speed: 120 } };
export const example = { locks: [{ id: 'l', on: true, ...LANE }] };

export default async function locks(check, { bench, run }) {
  const lane = (o = {}, more = {}) => ({ locks: [{ id: 'l', ...LANE, ...o }], ...more });
  const at = (w) => w.ph.parts.get('l');
  const deg = (a) => (((a * 180) / Math.PI) % 360 + 360) % 360;
  const fine = (w, secs, fn) => { for (let i = 0; i < secs * 600; i++) { w.ph.substep(w.ph.h); if (fn && fn(i) === false) return; } };
  // the events of the lock, with n = how many it holds (in the log of the bench, n is the name of the event)
  const open = (o, more) => {
    const w = bench(lane(o, more));
    const { emit } = w.ph;
    w.got = [];
    w.ph.emit = (name, e) => { if (name === 'lock') w.got.push({ ...e, t: w.ph.time }); emit(name, e); };
    return w;
  };
  const told = (w) => w.got.map((e) => e.phase + e.n).join(' ');
  const shoot = (w, secs = 2, v = 60) => { const b = w.ph.spawnBall(16, 80, 0, -v); run(w.ph, secs); return b; };
  const full = (o) => { const w = open({ on: true, ...o }); w.balls = [shoot(w), shoot(w), shoot(w)]; return w; };

  {
    const w = full();
    const gaps = [1, 2].map((i) => Math.hypot(w.balls[i].x - w.balls[i - 1].x, w.balls[i].y - w.balls[i - 1].y));
    check('lit, it keeps the balls shot into it, and counts them', told(w) === 'keep1 keep2 keep3' && w.got.every((e, i) => e.ball === w.balls[i] && e.id === 'l'), told(w));
    check('they queue: the first at the end of the path, the others against it', Math.hypot(w.balls[0].x - 8, w.balls[0].y - 54) < 0.01 && gaps.every((d) => Math.abs(d - 2.7) < 0.02), `${gaps.map((d) => d.toFixed(2)).join(' and ')} cm apart`);
    check('kept balls are out of play', w.ph.inPlay === 0 && w.ph.balls.length === 3);
    const v = shoot(w, 4);
    check('full, it takes the ball in and hands the front one out', told(w) === 'keep1 keep2 keep3 pass3' && v.held === at(w) && !w.balls[0].held && w.balls[1].held === at(w) && Math.hypot(w.balls[1].x - 8, w.balls[1].y - 54) < 0.01, told(w));
    w.ph.setPart('l', false, { release: 1 });
    run(w.ph, 3);
    check('release: 1 lets just one go', told(w).endsWith('pass3 release2') && at(w).queue.length === 2 && !w.balls[1].held, told(w));
    w.ph.removeBall(w.balls[2]);
    run(w.ph, 1);
    check('when a kept ball is taken away, the others move up', at(w).queue.length === 1 && Math.hypot(v.x - 8, v.y - 54) < 0.01);
    w.ph.setPart('l', true);
    shoot(w);
    check('and it counts on from there', told(w).endsWith('keep2'), told(w));
  }
  {
    // the way down: real balls, rolling
    const w = open({ on: true });
    const b = w.ph.spawnBall(16, 74, 0, 0);
    let jump = 0;
    let last = null;
    let end = 0;
    fine(w, 3, () => {
      if (last) jump = Math.max(jump, Math.hypot(b.x - last.x, b.y - last.y));
      last = { x: b.x, y: b.y };
      if (b.y > 54.1) end = Math.hypot(b.vx, b.vy);
    });
    const want = Math.sqrt(2 * w.ph.g * 20);
    check('a ball rolls down the lane as fast as the slope makes it, without a jump', end < want && end > 0.8 * want && jump < 0.15, `${end.toFixed(0)} cm/s after a drop of 20 cm, ${want.toFixed(0)} without friction; at most ${jump.toFixed(2)} cm in 1/600 s`);
  }
  {
    // all out: every 0.7 s, the way the exit points
    const w = full();
    w.ph.setPart('l', false, { release: true });
    const now = w.ph.inPlay;
    const out = [];
    fine(w, 4, () => {
      const e = w.got.filter((g) => g.phase === 'release')[out.length];
      if (e) out.push({ t: e.t, way: deg(Math.atan2(e.ball.vy, e.ball.vx)), v: Math.hypot(e.ball.vx, e.ball.vy), ball: e.ball, x: e.ball.x, y: e.ball.y });
    });
    check('release: true lets them all go, front one first', told(w).endsWith('release2 release1 release0') && out.every((o, i) => o.ball === w.balls[i]) && !at(w).queue.length && !at(w).on, told(w));
    check('from that moment they count as in play again', now === 3);
    check('`every` seconds apart', Math.abs(out[1].t - out[0].t - 0.7) < 0.02 && Math.abs(out[2].t - out[1].t - 0.7) < 0.02, `${(out[1].t - out[0].t).toFixed(2)} and ${(out[2].t - out[1].t).toFixed(2)} s`);
    check('from the end of the path, the way and as fast as `exit` says', out.every((o) => Math.abs(o.way - 290) < 3 && o.v > 110 && o.v < 130 && Math.hypot(o.x - 8, o.y - 54) < 0.3), out.map((o) => `${o.way.toFixed(0)}° ${o.v.toFixed(0)}`).join(', '));
    const low = bench({ locks: [{ id: 'l', x: 26, y: 74, path: [[26, 60]], on: true }] });
    const b = low.ph.spawnBall(26, 80, 0, -60);
    run(low.ph, 2);
    low.ph.setPart('l', false, { release: true });
    fine(low, 1, () => b.held);
    check('without an `exit` they come out down the table', Math.abs(deg(Math.atan2(b.vy, b.vx)) - 270) < 3 && Math.abs(Math.hypot(b.vx, b.vy) - 120) < 10);
  }
  {
    // off and empty: straight back
    const w = open();
    const secs = [];
    let inPlay = true;
    for (const v of [40, 100, 200]) {
      const b = w.ph.spawnBall(16, 80, 0, -v);
      let took = 0;
      fine(w, 4, () => { if (!w.ph.inPlay) inPlay = false; if (b.held) took += w.ph.h; return !(took && !b.held); });
      secs.push(took);
      run(w.ph, 3);
    }
    check('off, it hands the ball straight back', told(w) === 'pass0 pass0 pass0' && secs.every((s) => s > 0.1 && s < 1.5), `after ${secs.map((s) => s.toFixed(1)).join(', ')} s`);
    check('a ball that only passes through stays in play', inPlay);
    const v = open({ on: true });
    const first = shoot(v);
    v.ph.setPart('l', false);
    const next = shoot(v, 4);
    check('put out with a ball in it, it keeps as many as it had', told(v) === 'keep1 pass1' && !first.held && next.held === at(v), told(v));
    v.ph.setPart('l', true);
    v.ph.setPart('l', true, { release: 5 });
    run(v.ph, 2);
    const again = shoot(v);
    check('lit again it goes on keeping', again.held === at(v) && told(v).endsWith('release0 keep1'), told(v));
  }
  {
    // the mouth
    const into = (x, y, vx, vy, secs = 0.05) => { const w = open({ on: true }); w.ph.spawnBall(x, y, vx, vy); run(w.ph, secs); return w.got.length === 1; };
    const [tx, ty] = [-0.78, -0.62]; // the way the lane goes at its mouth
    check('a slow ball gets in from any side', into(16, 78, 0, -100, 1) && into(20, 74, -100, 0, 1) && into(17.5, 78, 0, -100, 1));
    check('a fast one only if it goes the lane\'s way, or it skips over', into(16 - 6 * tx, 74 - 6 * ty, 650 * tx, 650 * ty) && !into(16, 68, 0, 500) && !into(10, 78, 500, -330));
    const w = open({ on: true });
    const b = w.ph.spawnBall(16, 80, 0, -100);
    b.z = 6;
    b.vz = 40;
    fine(w, 0.06);
    check('and one in the air flies over it', !b.held && !w.got.length);
  }
  {
    // its rails, from outside
    const w = open({}, { physics: { tiltDeg: 0.0001, rollingDrag: 0 } });
    const b = w.ph.spawnBall(14, 57, -100, 0);
    b.ux = 0;
    fine(w, 0.3, () => b.vx < 0);
    const want = bounceOf(w.ph.mats.metal, 100);
    check('a ball bounces off its rails as off steel', Math.abs(b.vx / 100 - want) < 0.03 && Math.abs(b.x - (8 + 1.72 + 0.17 + 1.35)) < 0.3, `keeps ${(b.vx / 100).toFixed(2)} of its speed, expected ${want.toFixed(2)}, at x=${b.x.toFixed(2)}`);
    const air = open();
    const c = air.ph.spawnBall(8, 62, 0, 0);
    c.z = 9;
    let low = 99;
    fine(air, 2, () => { if (Math.abs(c.x - 8) < 1.8 && c.y > 56) low = Math.min(low, c.z - c.r); return c.y > 52; });
    // dropped in between the rails, past the mouth and under the cover
    const odd = open();
    const d = odd.ph.spawnBall(8.1, 60);
    run(odd.ph, 1.5);
    check('a ball that got in between the rails some other way is let out too', told(odd) === 'pass0' && !d.held && d.y < 52, told(odd));
    check('one that comes down on the clear cover rolls off it', low > 2.85 && c.y <= 52, `never below ${low.toFixed(2)} cm over the lane`);
  }
  {
    // no longer than it has to be: with all its balls in it, the next one has to wait in the mouth
    let off = 0;
    for (const x of [24.4, 25.2, 26, 27.1]) {
      const w = bench({ locks: [{ id: 'l', x: 26, y: 74, path: [[26, 65.8]], on: true }] });
      for (let k = 0; k < 6; k++) {
        const b = w.ph.spawnBall(x, 78, 0, -70);
        fine(w, k < 3 ? 1.5 : 0.35, () => { for (const o of at(w).queue) off = Math.max(off, Math.abs(o.x - 26), o.y - 76.8, 65.7 - o.y, Number.isFinite(o.x + o.y) ? 0 : Infinity); return b.alive; });
      }
    }
    check('more balls than it has room for wait in line, none is flung out of it', off < 1.7, `at most ${off.toFixed(2)} cm from the middle of the lane`);
    const jump = landings(bench(lane()), { x: 9, y: 58, rx: 5, ry: 6 });
    check('wherever a ball comes down on its cover, it does not jump to the side', jump < 0.3, `at most ${jump.toFixed(2)} cm in 1/600 s`);
  }
  {
    // on tables that could not exist: gravity turns round, and balls of another size
    const w = open({ on: true });
    const two = [shoot(w), shoot(w)].map((b) => ({ b, x: b.x, y: b.y }));
    w.ph.gravity({ pull: -1 });
    run(w.ph, 3);
    const off = Math.max(...two.map(({ b, x, y }) => Math.hypot(b.x - x, b.y - y)));
    w.ph.setPart('l', false, { release: true });
    run(w.ph, 1.5);
    check('its balls stay in it when gravity turns round, and still come out', off < 0.1 && told(w) === 'keep1 keep2 release1 release0', `${off.toFixed(1)} cm out of place, ${told(w)}`);
    const v = bench({ locks: [{ id: 'l', x: 16, y: 74, path: [[16, 54]] }] });
    const giant = v.ph.spawnBall(28, 62, -150, 0);
    v.ph.change(giant, { size: 2.2 }, 0.01);
    let deep = 0;
    fine(v, 0.5, () => { if (giant.y > 56) deep = Math.max(deep, 16 + 1.89 + giant.r - giant.x); });
    check('a giant ball bounces off its rails too, it does not sink into them', giant.r > 2.9 && deep < 0.3 && giant.vx > 0, `at most ${deep.toFixed(2)} cm deep`);
    const u = open({ on: true });
    const b = u.ph.spawnBall(16, 84);
    u.ph.change(b, { size: 2 }, 0.01);
    let t = 0;
    fine(u, 4, () => { if (!t && b.y < 77) t = u.ph.time; return !b.held; });
    const waited = u.ph.time - t;
    run(u.ph, 2);
    check('it squeezes into the lane at once, and lies on the floor', waited < 0.5 && told(u) === 'keep1' && b.r < 1.8 && Math.abs(b.z - b.r) < 1e-9, `${waited.toFixed(2)} s at the mouth, ${(b.z - b.r).toFixed(2)} cm above the floor`);
  }
  {
    // a whole multiball in a game: three balls locked, another one brought up each time, then all of them let go
    const g = playing(lane({ on: true }));
    let served = 0;
    g.bus.on('ball:ready', () => served++);
    const loose = () => g.ph.balls.find((b) => !b.held);
    g.game.start();
    g.launch();
    const kept = [];
    for (let k = 0; k < 3; k++) {
      const b = loose();
      Object.assign(b, { x: 16, y: 80, vx: 0, vy: -60 }); // a shot at the mouth
      kept.push(b);
      g.tick(4, () => !b.held);
      g.tick(4, () => !loose());
    }
    const s = g.game.state;
    const next = loose();
    check('in a game: three balls locked, and the game brings up another each time', kept.every((b) => b.held === at(g)) && g.ph.balls.length === 4 && next.x > 52 && served === 4 && s.ball === 1 && s.mode !== 'bonus' && s.score === 3000, `${kept.filter((b) => b.held).length} locked, ${served} served, ball ${s.ball}, ${s.score} points`);
    g.ph.setPart('l', false, { release: true });
    g.ph.removeBall(next); // so that only the three are left
    let most = 0;
    let ended = 0;
    g.tick(2.3, () => { most = Math.max(most, g.ph.inPlay); });
    check('let go, all three are in play', most === 3 && kept.every((b) => !b.held), `${most} in play`);
    const drains = () => g.log.filter((e) => e.name === 'drain').length;
    g.tick(20, () => { if (!ended && s.ball > 1) ended = drains(); });
    check('the ball ends when the last of them is lost, not before', ended === 3 && s.ball === 2, `after ${ended} balls`);
  }
  const wrong = (d) => refused(lane(d));
  check('a lane that is too short, that climbs or that opens the wrong way is refused', /8.1/.test(wrong({ path: [[12, 70]] })) && /down the table/.test(wrong({ path: [[11, 70], [2, 71]] })) && /back into/.test(wrong({ exit: { angleDeg: 80 } })) && !wrong({}), wrong({ path: [[12, 70]] }));

  check('so is one whose lane runs into a wall or leaves a pocket beside it', /runs into wall "wallL"/.test(wrong({ x: 4, path: [[1, 60]] })) && /rest .* "wallL"/.test(wrong({ x: 8, path: [[4, 68], [3.4, 60], [3.4, 54]] })) && !wrong({ x: 2, path: [[2, 60]] }), wrong({ x: 8, path: [[4, 68], [3.4, 60], [3.4, 54]] }));
  check('and one for half a ball', /size/.test(wrong({ size: 2.5 })) && /r must/.test(wrong({ r: 0 })) && /every/.test(wrong({ every: -1 })));

  const many = soak(bench, lane({ on: true, every: 0.4 }), {
    x: 16, y: 72, may: (b) => b.held,
    poke: (ph, r) => { const it = ph.parts.get('l'); ph.setPart('l', r() < 0.6, r() < 0.5 ? { release: r() < 0.5 ? 1 : true } : {}); if (it.queue.length > it.cfg.size + 1) throw new Error('too many balls in the lock'); },
  });
  check('soak: balls thrown at a lock that opens and shuts stay on the table, none stick', !many.bad.length && !many.stuck.length, report(many));
}
