import { Bus } from '../../../src/core/events.js';
import { Game } from '../../../src/core/game.js';
import { Lamps } from '../../../src/core/lamps.js';
import { Physics, seeded } from '../../../src/core/physics.js';
import { normalizeLayout, validateLayout } from '../../../src/machine/normalize.js';
import { bench as table } from '../../../src/table/bench.js';
import { benchLayout } from '../../sim-lib.mjs';

export const example = { kickbacks: [{ id: 'k', x: 1.5, y: 24 }, { id: 'k2', x: 50.5, y: 24 }] };

const crosses = (p, q, s) => { // did the ball's middle go from one side of a wall to the other?
  if (s.front && (p.x - s.ax) * s.front[0] + (p.y - s.ay) * s.front[1] < 0) return false; // from behind, a one-way wall lets it pass
  const side = (x, y) => (s.bx - s.ax) * (y - s.ay) - (s.by - s.ay) * (x - s.ax);
  const along = (x, y) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
  return side(p.x, p.y) * side(q.x, q.y) < 0 && along(s.ax, s.ay) * along(s.bx, s.by) < 0;
};

export const toSeg = (x, y, s) => { // from a point to a stretch of wall
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - s.ax - dx * t, y - s.ay - dy * t);
};

/**
 * Plays `n` tables for `secs` each and throws new balls at them all the time: from anywhere, half of them close to
 * (x, y), in any direction, up to 700 cm/s, some in the air, some two at a time, some taken away again. poke(ph, rnd)
 * is called now and then, to switch the part at a bad moment. Every sub-step looks whether each ball is still a number,
 * on the table and on its own side of every wall. No ball may stand still for `rest` seconds, unless may(b).
 */
export function soak(world, layout, { x, y, poke = () => {}, may = () => false, n = 40, secs = 15, rest = 5 }) {
  const out = { bad: [], stuck: [], thrown: 0 };
  for (let k = 0; k < n; k++) {
    const { ph } = world(layout, { seed: k + 1 });
    const rnd = seeded(k * 101 + 9);
    const seen = new Map(); // ball → where it was, and since when it stands still
    const lost = (b, why) => { out.bad.push(`${why} at (${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}) seed ${k + 1} t=${ph.time.toFixed(2)}`); ph.removeBall(b); };
    const free = (px, py) => px > 1.4 && px < 50.6 && !ph.segs.some((s) => px > s.minx && px < s.maxx && py > s.miny && py < s.maxy && toSeg(px, py, s) < ph.r) && !ph.balls.some((b) => Math.hypot(b.x - px, b.y - py) < 2 * ph.r);
    const toss = () => {
      let px;
      let py;
      do [px, py] = rnd() < 0.5 ? [x + (rnd() - 0.5) * 16, y + 3 + rnd() * 14] : [3 + rnd() * 46, 14 + rnd() * 78]; while (!free(px, py));
      const v = rnd() < 0.3 ? rnd() * 60 : rnd() * 700;
      const a = rnd() * Math.PI * 2;
      const b = ph.spawnBall(px, py, v * Math.cos(a), v * Math.sin(a));
      if (rnd() < 0.3) { b.z = 2 + rnd() * 7; b.vz = (rnd() - 0.5) * 300; }
      out.thrown++;
    };
    for (let i = 0; i < secs * 600; i++) {
      if (i % 60 === 0) {
        const loose = ph.balls.filter((b) => !may(b)).length;
        for (let j = loose; j < (k % 3 ? 1 : 2); j++) toss();
        if (rnd() < 0.15) poke(ph, rnd);
        if (rnd() < 0.01 && ph.balls.length) ph.removeBall(ph.balls[Math.floor(rnd() * ph.balls.length)]);
      }
      for (const b of ph.balls) {
        if (!seen.has(b)) seen.set(b, { x: b.x, y: b.y, since: ph.time, held: b.held });
        const o = seen.get(b);
        o.x = b.x;
        o.y = b.y;
        o.held = b.held;
      }
      ph.substep(ph.h);
      for (const b of [...ph.balls]) {
        const o = seen.get(b);
        if (!Number.isFinite(b.x + b.y + b.z + b.vx + b.vy + b.vz + b.ux + b.uy + b.wz)) { lost(b, 'not a number'); continue; }
        if (b.x < 0 || b.x > 56 || b.y > (b.y > 80 ? 80 + Math.sqrt(Math.max(0, 28 * 28 - (b.x - 28) ** 2)) : 80) || b.z > ph.cfg.glass || b.z < -6) { lost(b, 'outside'); continue; }
        if (!b.ride && !b.held && !o.held && ph.segs.some((s) => b.x > s.minx && b.x < s.maxx && b.y > s.miny && b.y < s.maxy && crosses(o, b, s))) { lost(b, 'through a wall'); continue; }
        if (Math.hypot(b.vx, b.vy) > 2 || may(b) || (b.x > 52 && b.y < 9)) o.since = ph.time;
        if (ph.time - o.since > rest) { out.stuck.push(`(${b.x.toFixed(1)}, ${b.y.toFixed(1)}) seed ${k + 1}`); ph.removeBall(b); }
      }
    }
  }
  return out;
}
/**
 * Balls dropped out of the air, one on every half centimetre around (x, y). Returns the furthest one of them was moved
 * sideways in 1/600 s, beyond what its own speed did.
 */
export function landings({ ph }, { x, y, rx, ry }) {
  let worst = 0;
  for (let px = x - rx; px <= x + rx; px += 0.5) {
    for (let py = y - ry; py <= y + ry; py += 0.5) {
      const b = ph.spawnBall(px, py);
      b.z = 7;
      for (let i = 0; i < 240 && b.alive && !b.held; i++) {
        const { x: x0, y: y0 } = b;
        const v = Math.hypot(b.vx, b.vy);
        ph.substep(ph.h);
        worst = Math.max(worst, Math.hypot(b.x - x0, b.y - y0) - Math.max(v, Math.hypot(b.vx, b.vy)) * ph.h);
      }
      ph.removeBall(b);
    }
  }
  return worst;
}
/** What a table says to a part like this: its problems in words, or ''. */
export const refused = (parts) => validateLayout(normalizeLayout(table(parts))).join('; ');
/** A game on the bare table: physics, lamps and rules wired as in play.js, no plugins. tick(sec) runs it. */
export function playing(parts, seed = 1) {
  const layout = benchLayout(parts);
  const bus = new Bus();
  const lamps = new Lamps(layout.lamps);
  const log = [];
  const ph = new Physics(layout, (name, e) => { if (name !== 'impact') log.push({ ...e, name, t: ph.time }); bus.emit(name, e); }, { seed });
  const game = new Game({ bus, physics: ph, lamps, layout });
  const tick = (sec, fn) => {
    for (let i = 0; i < Math.round(sec * 60); i++) {
      ph.step(1 / 60);
      game.update(1 / 60);
      lamps.update(game.t);
      if (fn && fn(i) === false) return;
    }
  };
  /** Pull the plunger and let go. */
  const launch = () => {
    tick(0.7);
    game.plunger(true);
    tick(0.6);
    game.plunger(false);
    tick(0.4);
  };
  return { ph, bus, game, log, tick, launch };
}
export const report = (r) => `${r.thrown} balls, ${r.bad.length} lost ${r.bad.slice(0, 4).join('; ')}, ${r.stuck.length} stuck ${r.stuck.slice(0, 4).join('; ')}`;

export default async function kickbacks(check, { bench, run }) {
  const lane = (o = {}) => ({ kickbacks: [{ id: 'k', x: 1.5, y: 24, ...o }] });
  const at = (w) => w.ph.parts.get('k');
  const fine = (w, secs, fn) => { for (let i = 0; i < secs * 600; i++) { w.ph.substep(w.ph.h); if (fn && fn(i) === false) return; } };

  // a ball that has gone down the outlane comes back up at the speed the coil gives
  const speeds = [];
  let jolt = 0;
  let early = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const w = bench(lane(), { seed });
    const b = w.ph.spawnBall(1.5, 36, 0, -40 * seed);
    let last = 0;
    fine(w, 2, () => {
      if (at(w).v > 0) { jolt = Math.max(jolt, b.vy - last); early = Math.max(early, b.y - (24 + at(w).s + 0.4 + b.r)); }
      last = b.vy;
      return !(w.count('kickback') && !at(w).v);
    });
    speeds.push(b.vy);
  }
  check('a ball in the outlane is shot back up at `speed`, as exactly as a coil can', speeds.every((v) => v > 330 * 0.94 && v < 330 * 1.06), speeds.map((v) => v.toFixed(0)).join(' ') + ' cm/s');
  check('the plunger pushes it up to speed by touch, it does not jump', jolt < 330 / 4 && early < 0.12, `at most ${jolt.toFixed(0)} cm/s more in 1/600 s, never more than ${early.toFixed(2)} cm ahead of the plunger`);

  const w = bench(lane());
  const a = w.ph.spawnBall(1.5, 30, 0, -60);
  let top = 0;
  run(w.ph, 1.5, () => { top = Math.max(top, a.y); });
  const fired = w.log.filter((e) => e.n === 'kickback');
  check('it reports the shot once, with its ball', fired.length === 1 && fired[0].ball === a && fired[0].id === 'k' && fired[0].x === 1.5 && top > 80, `${fired.length} events, the ball went up to y=${top.toFixed(0)}`);
  const lit = w.log.filter((e) => e.n === 'kickback:lit');
  check('it is spent half a second later, and says so once', lit.length === 1 && lit[0].on === false && Math.abs(lit[0].t - fired[0].t - 0.5) < 0.02 && !at(w).on, `${(lit[0]?.t - fired[0].t).toFixed(2)} s after the shot`);

  // straight back down inside that half second, and after it
  const again = (after) => {
    const v = bench(lane());
    const one = v.ph.spawnBall(1.5, 26.5, 0, -30);
    run(v.ph, 2, () => !v.count('kickback'));
    v.ph.removeBall(one);
    run(v.ph, after);
    const two = v.ph.spawnBall(1.5, 26.5, 0, -30);
    let up = 0;
    run(v.ph, 2, () => { up = Math.max(up, two.y); });
    return { shots: v.count('kickback'), up, alive: two.alive };
  };
  const soon = again(0.25);
  const late = again(0.6);
  check('a ball that drops straight back is shot out again', soon.shots === 2 && soon.up > 60, `${soon.shots} shots, up to y=${soon.up.toFixed(0)}`);
  check('once it is spent, the next ball is lost', late.shots === 1 && late.up < 27 && !late.alive, `${late.shots} shot`);

  // spent, the plunger lies flush: the ball falls exactly as it does without a kickback
  const fall = (parts) => {
    const v = bench(parts);
    const b = v.ph.spawnBall(1.5, 36, 0, -40);
    fine(v, 5, () => b.y > 12);
    return v.ph.time;
  };
  check('switched off, it is not in the way', Math.abs(fall(lane({ on: false })) - fall({})) < 0.003, `${fall(lane({ on: false })).toFixed(3)} s, without it ${fall({}).toFixed(3)} s`);

  // the rules and the next ball
  const lights = (o, act) => { const v = bench(lane(o)); act(v.ph); run(v.ph, 0.3); return { on: at(v).on, up: at(v).up, said: v.log.filter((e) => e.n === 'kickback:lit').map((e) => e.on) }; };
  const spent = (o) => lights(o, (ph) => { ph.setPart('k', false); ph.fresh(); });
  const off = lights({ on: false }, () => {});
  const byRule = lights({ on: false }, (ph) => { ph.setPart('k', true); ph.setPart('k', true); });
  check('the rules light it and put it out, and it says so once', !off.on && off.up === 0 && byRule.on && byRule.up === 1 && byRule.said.join() === 'true', `said ${byRule.said}`);
  check('a new ball lights it again, unless `each` is false', spent({}).on && spent({}).said.join() === 'false,true' && !spent({ each: false }).on);
  check('one that starts dark stays dark for the rules to light, unless `each` is set', !lights({ on: false }, (ph) => ph.fresh()).on && lights({ on: false, each: true }, (ph) => ph.fresh()).on);
  {
    const v = bench(lane());
    v.ph.spawnBall(1.5, 27, 0, -30);
    run(v.ph, 2, () => !v.count('kickback'));
    v.ph.setPart('k', true); // awarded again while it is still live
    run(v.ph, 1);
    check('lit again while it is still live, it stays lit', at(v).on && !v.count('kickback:lit'));
  }

  // direction, speed and width are the table's to choose
  {
    const v = bench({ kickbacks: [{ id: 'k', x: 26, y: 50, angleDeg: 60, speed: 200 }], physics: { coilSpread: 0 } });
    const b = v.ph.spawnBall(26 + 2 * Math.cos(Math.PI / 3), 50 + 2 * Math.sin(Math.PI / 3));
    fine(v, 1, () => !(v.count('kickback') && !at(v).v));
    const deg = (Math.atan2(b.vy, b.vx) * 180) / Math.PI;
    check('it kicks the way it points, as hard as it is told', Math.abs(deg - 60) < 3 && Math.abs(Math.hypot(b.vx, b.vy) - 200) < 4, `${deg.toFixed(1)}°, ${Math.hypot(b.vx, b.vy).toFixed(0)} cm/s`);
    const drop = (width) => { const u = bench({ kickbacks: [{ id: 'k', x: 26, y: 50, w: width }] }); u.ph.spawnBall(28.6, 54); run(u.ph, 1.5); return u.count('kickback'); };
    check('`w` is how wide a stretch it covers', drop(6) === 1 && drop(1.5) === 0);
  }

  // bad moments
  {
    const v = bench(lane({ on: false }));
    const b = v.ph.spawnBall(1.5, 24.3, 0, -20);
    v.ph.setPart('k', true);
    let push = 0;
    run(v.ph, 1.5, () => { push = Math.max(push, b.y); });
    check('lit while a ball lies over it, it waits for the ball to go before it comes up', push < 24.4 && at(v).up === 1 && !v.count('kickback'), `ball never above y=${push.toFixed(2)}`);
    const u = bench(lane());
    const c = u.ph.spawnBall(1.5, 25.8);
    run(u.ph, 0.03);
    u.ph.removeBall(c);
    run(u.ph, 1);
    check('a ball taken away from it does not set it off', !u.count('kickback') && at(u).on);
    const f = bench(lane());
    const d = f.ph.spawnBall(1.5, 27, 0, -100);
    d.z = 5;
    d.vz = 60;
    run(f.ph, 0.05);
    check('a ball in the air flies over it', d.y < 23 && !f.count('kickback'), `y=${d.y.toFixed(1)}`);
  }
  {
    // something solid right in front of it: the coil gives way instead of squeezing the ball through
    const v = bench({ kickbacks: [{ id: 'k', x: 26, y: 50, w: 4 }], standups: [{ id: 'lid', mat: 'wood', a: [20, 53.5], b: [32, 53.5] }] });
    const b = v.ph.spawnBall(26, 51.9);
    let high = 0;
    fine(v, 3, () => { high = Math.max(high, b.y); });
    check('it does not squeeze a ball through a wall', v.count('kickback') > 0 && high < 53.5 - b.r + 0.25 && !b.alive, `ball got to y=${high.toFixed(2)}, the wall is at 53.5; ${v.count('kickback')} shots, then it let the ball go`);
  }
  {
    // a wall that keeps a ball on the round of the plunger's end, further and further out
    const wedged = [0.5, 0.9, 1.2, 1.5].map((out) => {
      const v = bench({ kickbacks: [{ id: 'k', x: 26, y: 50, w: 4 }], walls: [{ id: 'side', mat: 'wood', pts: [[26 + 1.6 + out + 1.35, 58], [26 + 1.6 + out + 1.35, 46]] }] });
      const b = v.ph.spawnBall(26 + 1.6 + out - 0.02, 53);
      let up = 0;
      run(v.ph, 2, () => { up = Math.max(up, b.y); });
      return up;
    });
    check('a ball caught between the end of the plunger and a wall is kicked out too', wedged.every((y) => y > 60), `up to y=${wedged.map((y) => y.toFixed(0)).join(', ')}`);
    const jump = landings(bench({ kickbacks: [{ id: 'k', x: 26, y: 50, w: 4, each: true }] }), { x: 26, y: 50, rx: 4, ry: 2.5 });
    check('a ball that comes down on top of it rolls off, it does not jump to the side', jump < 0.3, `at most ${jump.toFixed(2)} cm in 1/600 s`);
  }
  {
    // on tables that could not exist: a rubber ball on the plunger, and on top of it the heart of a dead star, which nothing moves
    const v = bench(lane());
    const b = v.ph.spawnBall(1.5, 26.2);
    v.ph.change(b, { of: 'rubber' }, 0.01);
    v.ph.change(v.ph.spawnBall(1.5, 29), { of: 'star' }, 0.01);
    let low = 99;
    fine(v, 0.7, () => { if (at(v).up === 1) low = Math.min(low, b.y); });
    check('a light ball under a heavy one is not pressed through it: the coil gives', v.count('kickback') > 1 && low > 24.4, `${v.count('kickback')} shots, its middle never below y=${low.toFixed(2)}, where the plunger's face is at 24.4`);
    const u = bench({ kickbacks: [{ id: 'k', x: 26, y: 50, w: 6 }] });
    const giant = u.ph.spawnBall(26, 56);
    u.ph.change(giant, { size: 2 }, 0.01);
    let t = 0;
    fine(u, 4, () => { if (!t && giant.y < 50 + 0.4 + giant.r + 0.05) t = u.ph.time; return !u.count('kickback'); });
    check('a ball twice as big is shot out like any other', giant.r > 2.6 && u.ph.time - t < 0.1, `${(u.ph.time - t).toFixed(2)} s after it has landed`);
  }
  check('one that could not work, or that a ball would come to rest on, is refused', /w must/.test(refused(lane({ w: 0.2 }))) && /speed/.test(refused(lane({ speed: 0 }))) && /its back/.test(refused(lane({ angleDeg: 270 }))) && !refused(lane()) && !refused(lane({ angleDeg: 250 })), refused(lane({ angleDeg: 270 })));

  {
    // a guide at the mouth of the outlane, as on Rocket Diner: 7 of 10 balls came straight back and were lost
    const guide = (pts) => refused({ ...lane(), walls: [{ id: 'guide', mat: 'metal', pts }] });
    const said = guide([[0, 43.6], [1.2, 41.8]]);
    check('so is one that throws the ball at a wall across its way, and straight back', /wall "guide", 17 cm/.test(said) && !guide([[0, 43.6], [0.2, 41.8]]) && !guide([[0, 60], [3, 60]]), said);
  }

  const many = soak(bench, lane(), { x: 1.5, y: 24, poke: (ph, r) => ph.setPart('k', r() < 0.6) });
  check('soak: balls thrown at it from everywhere stay on the table, none stick', !many.bad.length && !many.stuck.length, report(many));
}
