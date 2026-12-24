import { bounceOf } from '../../../src/core/physics-config.js';
import { landings, refused, report, soak, toSeg } from './kickbacks.mjs';

// one on the playfield, and one up where a ramp forks: it hands over to one of two others, and the flap closes the other
const fork = (o = {}) => ({
  diverters: [{ id: 'up', x: 26, y: 72.6, len: 4.3, a0Deg: 302, a1Deg: 238, z: 5, every: 1, ...o }],
  ramps: [
    { id: 'in', entry: { x: 26, y: 40, r: 2.3 }, path: [[26, 40, 0.3], [26, 48, 2], [26, 58, 4.6], [26, 65, 5]], next: 'left', switch: { by: 'up', to: 'right' } },
    { id: 'left', path: [[26, 65, 5], [25, 71, 5], [18, 77, 4.6], [9, 72, 3], [7, 60, 1]], points: 0 }, // the one shot is worth points once
    { id: 'right', path: [[26, 65, 5], [27, 71, 5], [34, 77, 4.6], [43, 72, 3], [45, 60, 1]], points: 0 },
  ],
});
export const example = { ...fork(), diverters: [...fork().diverters, { id: 'flap', x: 14, y: 46, len: 5, a0Deg: 60, a1Deg: 120 }] };

export default async function diverters(check, { bench, run }) {
  const flap = (o = {}, more = {}) => ({ diverters: [{ id: 'd', x: 26, y: 50, ...o }], ...more });
  const at = (w, id = 'd') => w.ph.parts.get(id);
  const fine = (w, secs, fn) => { for (let i = 0; i < secs * 600; i++) { w.ph.substep(w.ph.h); if (fn && fn(i) === false) return; } };
  const deg = (a) => (a * 180) / Math.PI;
  const level = { physics: { tiltDeg: 0.0001, rollingDrag: 0 } };

  {
    const w = bench(flap());
    const start = deg(at(w).a);
    w.ph.setPart('d', true);
    w.ph.setPart('d', true);
    let t = 0;
    fine(w, 0.5, () => { t = w.ph.time; return at(w).a !== at(w).cfg.a1; });
    const said = w.log.filter((e) => e.n === 'diverter');
    check('the coil swings it from a0 to a1 in some hundredths of a second', Math.abs(start - 60) < 1e-6 && Math.abs(deg(at(w).a) - 120) < 1e-6 && t > 0.03 && t < 0.12, `${start.toFixed(0)}° to ${deg(at(w).a).toFixed(0)}° in ${(t * 1000).toFixed(0)} ms`);
    check('it says once that it was switched', said.length === 1 && said[0].on === true && said[0].id === 'd', `${said.length} events`);
    // hammered on and off, it stays between its two ends and finishes where it was told last
    let out = 0;
    let n = 0;
    fine(w, 1, (i) => { if (i % 13 === 0) w.ph.setPart('d', ++n % 2); out = Math.max(out, deg(at(w).a) - 120, 60 - deg(at(w).a)); });
    w.ph.setPart('d', false);
    run(w.ph, 0.3);
    check('switched back and forth in mid-swing, it stays between its ends', out < 1e-6 && Math.abs(deg(at(w).a) - 60) < 1e-6, `${out.toFixed(2)}° past them`);
  }
  {
    const side = (on) => { const w = bench(flap({ on, len: 5 })); const b = w.ph.spawnBall(26, 60, 0, -30); run(w.ph, 3, () => b.y > 46); return b.x - 26; };
    const [off, on] = [side(false), side(true)];
    check('it sends the ball to one side when off, to the other when on', off < -1.4 && Math.abs(on + off) < 0.05, `${off.toFixed(2)} and ${on.toFixed(2)} cm`);
    // straight against its middle, it is a steel wall
    const w = bench(flap({ len: 8, a0Deg: 90 }, level));
    const b = w.ph.spawnBall(20, 54, 100, 0);
    b.ux = 0;
    fine(w, 0.2, () => b.vx > 0);
    const e = -b.vx / 100;
    const want = bounceOf({ e: 0.45, fade: 0.3 }, 100);
    check('a ball bounces off it as off steel', Math.abs(e - want) < 0.03, `keeps ${e.toFixed(2)} of its speed, expected ${want.toFixed(2)}`);
  }
  {
    // a ball lying still in its way: on a level table it leaves with the speed of the flap there, and a bounce on top
    const w = bench(flap({ len: 6, a0Deg: 60, a1Deg: 120 }, level));
    const c = Math.cos(Math.PI / 2 + 0.1);
    const s = Math.sin(Math.PI / 2 + 0.1);
    const b = w.ph.spawnBall(26 + 5 * c, 50 + 5 * s);
    w.ph.setPart('d', true);
    let deep = 0;
    let fast = 0;
    fine(w, 0.12, () => {
      const it = at(w);
      const t = Math.max(0, Math.min(1, ((b.x - 26) * Math.cos(it.a) + (b.y - 50) * Math.sin(it.a)) / 6));
      deep = Math.max(deep, b.r + 0.55 - 0.27 * t - Math.hypot(b.x - 26 - 6 * t * Math.cos(it.a), b.y - 50 - 6 * t * Math.sin(it.a)));
      fast = Math.max(fast, Math.hypot(b.vx, b.vy));
    });
    const surface = (110 / 6) * 5;
    const want = surface * (1 + bounceOf({ e: 0.45, fade: 0.3 }, surface));
    check('it shoves a ball that stands in its way, and never cuts into it', b.vx < 0 && Math.abs(fast - want) / want < 0.12 && deep < 0.05, `ball leaves at ${fast.toFixed(0)} cm/s, expected ${want.toFixed(0)}; ${deep.toFixed(3)} cm deep at most`);
  }
  {
    // a ball in a corner that the flap presses it into: there is no room for both
    const w = bench(flap({ len: 8, a0Deg: 20, a1Deg: 80 }, { walls: [{ id: 'corner', mat: 'wood', pts: [[24.5, 55], [24.5, 57.5], [27, 57.5]] }] }));
    const b = w.ph.spawnBall(25.9, 56.1);
    w.ph.setPart('d', true);
    let over = 0;
    let moved = 0;
    let shut = 0;
    let taps = 0;
    const { emit } = w.ph;
    w.ph.emit = (n, e) => { if (n === 'impact' && e.kind === 'wall' && e.id === 'd') taps++; emit(n, e); };
    let last = { x: b.x, y: b.y };
    fine(w, 8, () => {
      for (const [ax, ay, bx, by] of [[24.5, 55, 24.5, 57.5], [24.5, 57.5, 27, 57.5]]) over = Math.max(over, b.r - toSeg(b.x, b.y, { ax, ay, bx, by }));
      moved = Math.max(moved, Math.hypot(b.x - last.x, b.y - last.y));
      last = { x: b.x, y: b.y };
      if (b.y > 55) shut = w.ph.time;
      return b.alive;
    });
    run(w.ph, 0.5);
    check('a ball caught in a corner is not squeezed: the flap gives', shut > 0.4 && over < 0.1 && moved < 0.3, `held for ${shut.toFixed(2)} s, pressed ${over.toFixed(2)} cm into the walls at most, moved ${moved.toFixed(2)} cm at most in 1/600 s`);
    check('then it eases off until the ball has rolled away, and swings home', !b.alive && at(w).a === at(w).cfg.a1);
    check('it knocks when it hits the ball, it does not rattle on it', taps > 0 && taps < 40, `${taps} knocks in ${w.ph.time.toFixed(1)} s`);
  }

  // up on a ramp
  {
    const shoot = (o, balls = 1, act = () => {}) => {
      const w = bench(fork(o));
      const went = [];
      let near = 99;
      for (let i = 0; i < balls; i++) {
        act(w.ph, i);
        const b = w.ph.spawnBall(26, 39.5, 0, 260);
        const seen = w.log.length;
        fine(w, 4, () => {
          const flip = w.log.slice(seen).find((e) => e.n === 'diverter');
          if (flip && Math.abs(flip.t - w.ph.time) < 0.001) near = Math.min(near, Math.abs(b.x - 26));
          return !w.log.slice(seen).some((e) => e.n === 'ramp' && e.phase === 'exit' && e.id !== 'in');
        });
        went.push(w.log.slice(seen).find((e) => e.n === 'ramp' && e.phase === 'exit' && e.id !== 'in')?.id);
        w.ph.removeBall(b);
        run(w.ph, 0.3);
      }
      return { went: went.join(' '), flips: w.count('diverter'), near, w };
    };
    const off = shoot({ every: 0 }, 2);
    const on = shoot({ every: 0, on: true }, 2);
    check('on a ramp it steers: off goes on to `next`, on to the other ramp', off.went === 'left left' && on.went === 'right right' && !off.flips && !on.flips, `off: ${off.went}, on: ${on.went}`);
    const each = shoot({ every: 1 }, 4);
    const two = shoot({ every: 2 }, 5);
    check('`every` flips it by itself after so many balls', each.went === 'left right left right' && each.flips === 4 && two.went === 'left left right right left' && two.flips === 2, `1: ${each.went}; 2: ${two.went}`);
    check('it waits until that ball is past the flap', each.near > 4.3 && each.near < 8, `ball ${each.near.toFixed(1)} cm to the side of the hinge when it flipped`);
    const w = bench(fork());
    const b = w.ph.spawnBall(24.8, 80, 0, -120);
    const v = bench(fork({ x: 5, y: 95 }));
    const c = v.ph.spawnBall(24.8, 80, 0, -120);
    run(w.ph, 0.3);
    run(v.ph, 0.3);
    check('up there it does not touch a ball on the playfield', b.x === c.x && b.y === c.y && b.y < 60);
    const back = bench(fork());
    const slow = back.ph.spawnBall(26, 39.5, 0, 80);
    fine(back, 3, () => !back.log.some((e) => e.phase === 'fail'));
    check('a ball too slow for the ramp rolls back out of it and leaves the flap alone', back.log.some((e) => e.phase === 'fail') && !back.count('diverter') && slow.y < 41);
  }

  // what a table may not ask of it
  const wrong = (d) => refused({ diverters: [{ id: 'd', x: 26, y: 50, ...d }] });
  check('a level flap is refused, a ball would lie on it for ever', /slope it/.test(wrong({ a0Deg: 0 })) && /slope it/.test(wrong({ a1Deg: 180 })) && !wrong({}), wrong({ a0Deg: 0 }));
  check('one on a ramp that nothing leads past is refused', /steers no ramp/.test(wrong({ z: 4 })) && /steers no ramp/.test(wrong({ every: 2 })), wrong({ z: 4 }));

  check('one without length is refused, and one that closes a pocket with a wall', /len must/.test(wrong({ len: 0 })) && /a1Deg: .* rest .* "wallL"/.test(wrong({ x: 4, y: 45, a0Deg: 90, a1Deg: 215 })) && !wrong({ x: 4, y: 45, a0Deg: 95, a1Deg: 145 }), wrong({ x: 4, y: 45, a0Deg: 90, a1Deg: 215 }));

  const jump = landings(bench({ diverters: [{ id: 'd', x: 26, y: 50, len: 6 }] }), { x: 27, y: 52.5, rx: 4, ry: 5 });
  check('a ball that comes down on top of it rolls off, it does not jump to the side', jump < 0.3, `at most ${jump.toFixed(2)} cm in 1/600 s`);

  const many = soak(bench, flap({ x: 26, y: 40, len: 6 }, { diverters: [{ id: 'd', x: 26, y: 40, len: 6 }, { id: 'e', x: 4.4, y: 42, len: 5, a0Deg: 95, a1Deg: 140 }] }), { x: 15, y: 40, poke: (ph, r) => ph.setPart(r() < 0.5 ? 'd' : 'e', r() < 0.5) });
  check('soak: balls thrown at flapping diverters stay on the table, none stick', !many.bad.length && !many.stuck.length, report(many));
}
