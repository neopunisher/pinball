import { benchLayout } from '../../sim-lib.mjs';
import part, { DRAG, dish } from '../../../src/core/elements/bowls.js';
import { anySize, goodAdvice, heard, honest, soak } from './discs.mjs';

export const example = { bowls: [{ id: 'b', x: 26, y: 62, r: 9 }] };

const G = 981;
const DOWN = G * Math.cos((7 * Math.PI) / 180);
const SLOPE = G * Math.sin((7 * Math.PI) / 180);
const f1 = (n) => n.toFixed(1);

export default async function bowls(check, { bench, run }) {
  const X = 26;
  const Y = 60;
  const one = (more = {}, rest = {}, seed) => bench({ bowls: [{ id: 'b', x: X, y: Y, ...more }], ...rest }, { seed });
  const off = (b) => Math.hypot(b.x - X, b.y - Y);
  /** Roll a ball at the bowl from outside, `side` cm beside its middle, and run until it has dropped (or is far away). */
  const shoot = (w, dir, v, side = 0) => {
    w.log.length = 0;
    const [c, s] = [Math.cos(dir), Math.sin(dir)];
    const b = w.ph.spawnBall(X - 9.5 * c - side * s, Y - 9.5 * s + side * c, v * c, v * s);
    const all = { b, turned: 0, enter: null, drop: null };
    let last = null;
    w.ph.forces = [() => { // someone who watches it go round
      const a = b.z < 0 ? Math.atan2(b.y - Y, b.x - X) : null;
      if (a != null && last != null) all.turned += Math.atan2(Math.sin(a - last), Math.cos(a - last)) / (2 * Math.PI);
      last = a;
    }];
    run(w.ph, 14, () => {
      all.enter ??= w.log.find((e) => e.n === 'bowl' && e.phase === 'enter');
      all.drop = w.log.find((e) => e.phase === 'drop');
      return !all.drop && (all.enter || off(b) < 11);
    });
    return all;
  };

  // --- round and round. In a funnel whose slope is k / q, what holds a rolling ball on its circle is 5/7 of the slope's
  // pull, so it circles at the same speed √(5/7 g k) wherever it is, and spirals in only because it loses energy
  {
    const w = one();
    const it = w.ph.parts.get('b');
    const b = w.ph.spawnBall(X + 5, Y, 0, 0);
    const at = 5 + (1.35 * it.k) / Math.hypot(5, it.k); // where it touches
    const want = Math.sqrt((5 / 7) * DOWN * it.k * (5 / at));
    Object.assign(b, { z: 1.35 + dish(it, at, 0), vy: want, uy: want });
    run(w.ph, 1);
    const loss = DRAG + w.ph.drag;
    check('a ball circles in the dish at the speed that its slope can hold', Math.abs(Math.hypot(b.vx, b.vy) - want) < 0.12 * want, `${f1(Math.hypot(b.vx, b.vy))} cm/s after 1 s, expected ${f1(want)}`);
    check('and spirals inwards as it loses speed', Math.abs(off(b) - 5 * Math.exp(-loss)) < 0.6, `${f1(off(b))} cm from the middle after 1 s, expected ${f1(5 * Math.exp(-loss))}`);
  }
  {
    const [turns, secs] = [[], []];
    let caught = 0;
    let wrong = '';
    for (let i = 0; i < 40; i++) {
      const w = one({}, {}, i + 1);
      const rnd = w.ph.rand;
      const s = shoot(w, 2 * Math.PI * rnd(), 60 + 180 * rnd(), 14 * (rnd() - 0.5)); // up to 1 cm short of the rim's side
      if (!s.enter) continue;
      caught++;
      if (!s.drop) { wrong ||= `run ${i}: it went in and never dropped`; continue; }
      if (Math.abs(s.drop.turns + 0.5 - Math.abs(s.turned)) > 0.52) wrong ||= `run ${i}: ${s.drop.turns} turns reported, ${s.turned.toFixed(2)} seen`;
      turns.push(s.drop.turns);
      secs.push(s.drop.t - s.enter.t);
    }
    const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];
    check('of balls that cross it somewhere at 60 to 240 cm/s it catches most', caught >= 32, `${caught} of 40`);
    check('every one it catches ends up in the hole', !wrong, wrong || `${turns.length}`);
    check('most go round several times', mid(turns) >= 3, `half of them ${mid(turns)} times or more, in ${f1(mid(secs))} s, at most ${turns.at(-1)} times in ${f1(secs.at(-1))} s`);
  }

  // --- honest walls: below the rim a ball stays inside, above the dish, and has no more energy than it came with
  {
    let through = 0;
    for (let i = 0; i < 12; i++) {
      const w = one({}, {}, 100 + i);
      const it = w.ph.parts.get('b');
      const b = w.ph.spawnBall(X - 9.5, Y + 6 * (w.ph.rand() - 0.5), 60 + 25 * i, 0);
      for (let n = 0; n < 1200 && !b.held && off(b) < 12; n++) {
        w.ph.substep(w.ph.h);
        const q = off(b);
        if (b.z < 0 && q + b.r > it.cfg.r + 0.02) through++;
        if (b.z < 0 && q > it.cfg.hole && b.z - b.r < dish(it, q, b.y - Y) - 0.1) through++;
      }
    }
    check('a ball never goes through its wall or its dish', through === 0, `${through} times`);
  }

  // --- a fast ball flies across: it falls ½ g t² on the way to the far wall, and is caught there if that is below the rim
  {
    const across = (v) => {
      const w = one();
      const b = w.ph.spawnBall(X, Y - 9.5, 0, v);
      while (b.y < Y + 8 - 1.35 - v * w.ph.h) w.ph.substep(w.ph.h);
      return b.z;
    };
    const rows = [220, 280, 340].map((v) => [v, across(v), 1.35 - 0.5 * DOWN * ((16 - 1.35) / v) ** 2]);
    check('a ball falls freely on its way across', rows.every(([, got, want]) => Math.abs(got - want) < 0.15), rows.map(([v, got, want]) => `${v} cm/s: ${got.toFixed(2)} (${want.toFixed(2)})`).join(', '));
    check('one at 690 cm/s skips it', !shoot(one(), Math.PI / 2, 690).enter);
    check('one at 200 cm/s is caught', !!shoot(one(), Math.PI / 2, 200).enter);
  }

  // --- the way out
  {
    for (const eject of [undefined, { angleDeg: 0, speed: 75 }, { angleDeg: 200, speed: 150 }]) {
      const w = one({ eject }, { physics: { coilSpread: 0 } });
      const s = shoot(w, 0.4, 90, 3);
      const hits = [];
      const emit = w.ph.emit;
      w.ph.emit = (n, e) => { if (n === 'impact' && e.id === 'b') hits.push(e); emit(n, e); };
      const v = eject?.speed ?? 110;
      const angle = eject?.angleDeg ?? 270;
      run(w.ph, 2, () => !w.count('eject'));
      const e = w.log.find((l) => l.n === 'eject');
      let hop = 0;
      while (e && (s.b.z > 1.3501 || off(s.b) < 8) && w.ph.time < e.t + 1) { w.ph.substep(w.ph.h); hop = Math.max(hop, s.b.z - 1.35); }
      // thrown so that its lower side passes the rim 0.5 cm up, it comes down where a thrown stone would
      const up = 4.5 / (8 / v) + (DOWN * (8 / v)) / 2;
      const secs = (up + Math.sqrt(up * up - 8 * DOWN)) / DOWN;
      const a = (angle * Math.PI) / 180;
      const miss = Math.hypot(s.b.x - X - v * secs * Math.cos(a), s.b.y - Y - v * secs * Math.sin(a) + (SLOPE * secs * secs) / 2);
      check(`its coil throws the ball out over the rim at ${angle}° with ${v} cm/s`, !hits.length && e?.id === 'b' && e.ball === s.b && miss < 0.01 * v, `lands ${f1(off(s.b))} cm from the middle, ${f1(miss)} cm from where it should, at most ${f1(hop)} cm up, ${f1(e ? e.t - s.drop.t : 0)} s after it dropped`);
      run(w.ph, 6, () => w.ph.balls.length > 0);
      check('and it does not come back in', w.count('bowl', (l) => l.phase === 'enter') === 1);
    }
    const stuck = bench({ bowls: [{ id: 'b', x: X, y: Y }], movers: [{ id: 'm', path: [[X, Y - 17], [12, 40]], r: 3, on: false }] });
    shoot(stuck, 0.4, 90, 3);
    run(stuck.ph, 60, () => stuck.ph.balls.length > 0);
    check('a ball that something sends straight back in gets out another way', !stuck.ph.balls.length, `thrown out ${stuck.count('eject')} times`);
    const w = one();
    shoot(w, 0.4, 90, 3);
    w.ph.holdKicker('b', 2);
    run(w.ph, 2.5);
    const kept = !w.count('eject');
    run(w.ph, 1);
    check('the rules can hold the ball longer', kept && w.count('eject') === 1);
  }
  {
    const to = { to: 't' };
    const ramps = [{ id: 't', kind: 'tunnel', speed: 95, path: [[X, Y, -5.6], [38, 50, -5], [44, 38, -4.4]], exit: { pop: true, vx: 0, vy: -25 } }];
    const w = one(to, { ramps });
    const s = shoot(w, 0.4, 90, 3);
    run(w.ph, 4, () => w.ph.balls.length > 0 && !w.count('tunnel', (e) => e.phase === 'exit'));
    const [enter, exit] = ['enter', 'exit'].map((p) => w.log.find((e) => e.n === 'tunnel' && e.phase === p));
    check('or it drops into the tunnel it leads to', enter?.ball === s.b && enter.t - s.drop.t < 0.5 && !!exit && !w.count('eject') && Math.hypot(exit.x - 44, exit.y - 38) < 0.5, `${enter ? (enter.t - s.drop.t).toFixed(2) : '-'} s after it dropped`);
  }

  // --- two at once, one taken away, and what is reported
  {
    const w = one();
    const [a, b] = [w.ph.spawnBall(X - 9.5, Y + 3, 100, 0), w.ph.spawnBall(X + 9.5, Y - 3, -100, 0)];
    run(w.ph, 25, () => w.ph.balls.length > 0);
    const per = [a, b].map((x) => w.log.filter((e) => e.ball === x && e.phase === 'drop').length);
    check('two balls go in together, drop one after the other and both come out', w.ph.balls.length === 0 && per.every((n) => n >= 1) && w.count('eject') === w.count('bowl', (e) => e.phase === 'drop') && w.count('bowl', (e) => e.phase === 'enter') === w.count('bowl', (e) => e.phase === 'drop'), `${per} drops, all gone after ${f1(w.ph.time)} s`);
    const v = one();
    const s = shoot(v, 0.4, 90, 3);
    const said = v.log.filter((e) => e.n === 'bowl');
    v.ph.removeBall(s.b);
    const again = shoot(v, 0.4, 90, 3);
    check('a ball that is taken away leaves the hole free', !!again.drop && again.b.held?.def.id === 'b' && !v.count('eject'));
    check('it reports each ball once on the way in and once in the hole', said.map((e) => e.phase).join() === 'enter,drop' && said.every((e) => e.id === 'b' && e.ball === s.b && e.x === X && e.y === Y) && said[0].turns === 0 && Number.isInteger(said[1].turns));
    const parts = { bowls: [{ id: 'b', x: X, y: Y }] };
    anySize(check, { bench, run }, parts, [X - 10, Y + 3, 100, 0], 15, (u) => u.count('bowl', (e) => e.phase === 'enter') === 1 && u.count('bowl', (e) => e.phase === 'drop') === 1 && u.count('eject') === 1, [0.6, 1.25]);
    const { score, cut } = v.ph.parts.get('b').el;
    const worth = (phase, def = {}) => { const got = score.bowl({ phase, def, turns: 3 }); return got.points ?? got; };
    check('it scores when the ball drops', worth('enter') === 0 && worth('drop') === 1500 && worth('drop', { points: 40 }) === 40);
    check('the playfield is open above it', JSON.stringify(cut(v.ph.parts.get('b'))) === JSON.stringify({ x: X, y: Y, r: 8 }));
  }

  const says = (more, re, ramps = []) => { try { benchLayout({ bowls: [{ id: 'b', x: X, y: Y, ...more }], ramps }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  const back = (x, y) => [{ id: 't', kind: 'tunnel', speed: 95, path: [[X, Y, -5.6], [40, 70, -5], [x, y, -4.4]], exit: { pop: true, vx: 0, vy: -25 } }];
  check('it names what is wrong with a bowl', says({ hole: 1.5 }, /does not fit/) && says({ r: 5 }, /too narrow/) && says({ r: 30 }, /r must be/) && says({ depth: 2 }, /too shallow/) && says({ depth: 7 }, /depth must be between 0 and 5/) && says({ r: '8' }, /r must be/) && says({ eject: { angleDeg: 1e999 } }, /angleDeg, a number/)
    && says({ to: 'nowhere' }, /unknown ramp "nowhere"/) && says({ eject: { angleDeg: 85, speed: 150 } }, /straight back in/) && says({ to: 't' }, /straight back in/, back(26, 76)) && says({ to: 't', x: X + 5 }, /must begin under it/, back(40, 40)) && says({ to: 't' }, null, back(40, 60)) && says({}, null));
  goodAdvice(check, 'bowls', [[{ hole: 1.5 }, 'hole', 'at least'], [{ r: 5, hole: 1.93 }, 'r', 'r at least'], ...[6, 7.7, 9, 11].map((r) => [{ r, depth: 1 }, 'depth', 'depth at least'])]);

  const tunnel = [{ id: 't', kind: 'tunnel', speed: 95, path: [[13, 78, -5.6], [13, 60, -5], [9, 48, -4.4]], exit: { pop: true, vx: 20, vy: 40 } }];
  heard(check, part, [['bowl', { phase: 'enter', turns: 0 }], ['bowl', { phase: 'drop', turns: 4 }]]);
  soak(check, { bench, run }, { bowls: [{ id: 'a', x: 32, y: 58, r: 9 }, { id: 'b', x: 13, y: 78, r: 7.5, depth: 3.2, to: 't' }, { id: 'c', x: 38, y: 82, r: 6, eject: { angleDeg: 200, speed: 90 } }], ramps: tunnel });
}
