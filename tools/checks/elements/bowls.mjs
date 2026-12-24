import { benchLayout } from '../../sim-lib.mjs';
import part, { DRAG, dish } from '../../../src/core/elements/bowls.js';
import { faults } from '../../../src/dev/faults.js';
import { hollow } from '../../../src/render/elements/bowls.js';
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
    const high = [{}, { r: 6, depth: 5, hole: 2.5 }, { r: 7.5, depth: 5, hole: 4 }].map((more) => { // fast round along the wall
      const { ph } = one(more);
      const { cfg } = ph.parts.get('b');
      const b = ph.spawnBall(X + cfg.r - 1.36, Y, 0, 0);
      Object.assign(b, { z: -1, vy: 200, uy: 200 });
      let top = -9;
      run(ph, 0.6, () => { if (ph.time > 0.1) top = Math.max(top, b.z); return true; });
      return top;
    });
    check('and at the wall it stays below the rim, however steep the dish is', high.every((z) => z < -0.1), `its middle comes up to ${high.map((z) => z.toFixed(2)).join(', ')} cm`);
    for (const more of [{ r: 8 }, { r: 6, depth: 5 }]) honest(check, { bench }, { bowls: [{ id: 'b', x: X, y: Y, ...more }] }, { x: X, y: Y, r: more.r });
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

  // --- it has its place for itself: whatever reaches 1 cm into it is refused, by name, and 1 cm away from it is fine
  {
    const L = (parts) => { try { benchLayout({ bowls: [{ id: 'b', x: X, y: Y }, ...(parts.bowls || [])], ...Object.fromEntries(Object.entries(parts).filter(([k]) => k !== 'bowls')) }); return ''; } catch (e) { return e.message; } };
    const things = {
      'a wall': (d) => ({ walls: [{ id: 'x', pts: [[14, Y], [X - d, Y]] }] }),
      'a one-way wall': (d) => ({ walls: [{ id: 'x', pts: [[X - d, Y - 3], [X - d, Y + 3]], oneWay: true, front: [-1, 0] }] }),
      'a post': (d) => ({ posts: [{ id: 'x', x: X + d + 0.5, y: Y, r: 0.5 }] }),
      'a sling': (d) => ({ slings: [{ id: 'x', mat: 'rubber', tri: [[X + d, Y], [X + d + 4, Y + 4], [X + d + 4, Y - 4]] }] }),
      'a bumper': (d) => ({ bumpers: [{ id: 'x', x: X, y: Y + d + 3, r: 3 }] }),
      'a saucer': (d) => ({ kickers: [{ id: 'x', x: X, y: Y - d - 2, r: 2 }] }),
      'a cannon': (d) => ({ cannons: [{ id: 'x', x: X, y: Y - d - 2.4 }] }),
      'an upper flipper': (d) => ({ flippers: [{ id: 'x', key: 'left', x: X - d - 8, y: Y, len: 7, restDeg: 0, upDeg: 50 }] }),
      'another bowl': (d) => ({ bowls: [{ id: 'x', x: X, y: Y - d - 6, r: 6 }] }),
      'a disc': (d) => ({ discs: [{ id: 'x', x: X, y: Y - d - 7 }] }),
      'a belt': (d) => ({ zones: [{ id: 'x', kind: 'belt', angleDeg: 90, pts: [[X - 5, Y - d - 9], [X + 5, Y - d - 9], [X + 5, Y - d], [X - 5, Y - d]] }] }),
      'ice': (d) => ({ zones: [{ id: 'x', kind: 'ice', x: X + d + 6, y: Y, r: 6 }] }),
      'the fan of a wind': (d) => ({ zones: [{ id: 'x', kind: 'wind', angleDeg: 90, x: X, y: Y - d + 3.6, r: 9 }] }),
      'a jump': (d) => ({ jumps: [{ id: 'x', x: X, y: Y - d - 6.9 }] }),
      'the pole of a basket': (d) => ({ jumps: [{ id: 'x', x: X, y: Y - 30, basket: { x: X, y: Y + d - 3.4 } }] }),
      'the post of a pendulum': (d) => ({ movers: [{ id: 'x', x: X, y: Y + d + 0.45 }] }),
    };
    const bad = Object.entries(things).filter(([, at]) => { const [near, far] = [L(at(7)), L(at(9))]; return !(/bowls "b": "x" stands in it|takes up the place of the bowl "(b|x)"/.test(near) && !/stands in it|place of the bowl/.test(far)); });
    check('nothing else may stand in it or lie over it', !bad.length, bad.map(([what, at]) => `${what}: ${L(at(7)) || 'accepted'}`).join('; '));
  }
  // --- and what blows above it does not reach the ball in it
  {
    const secs = (parts) => { const { ph } = bench({ bowls: [{ id: 'b', x: X, y: Y }], ...parts }); const b = ph.spawnBall(X + 5, Y); b.z = -1; run(ph, 9, () => !b.held); return ph.time; };
    const [still, windy] = [secs({}), secs({ zones: [{ id: 'z', kind: 'wind', x: X, y: Y, r: 14, angleDeg: 0, force: 700 }] })];
    check('in it a ball is out of the wind', windy === still, `it drops after ${f1(windy)} s, and after ${f1(still)} s without a wind`);
  }
  // --- several holes on a ring: which one it drops into is up to the ball, how often the winner gets it is up to their sizes
  {
    const three = (win, rest) => ({ r: 9, depth: 3.4, holes: [{ id: 'win', angleDeg: 270, r: win, points: 9000 }, { id: 'l', angleDeg: 150, r: rest }, { id: 'r', angleDeg: 30, r: rest, eject: { angleDeg: 330, speed: 100 } }] });
    /** 240 balls from everywhere, at 60 to 200 cm/s, up to 7 cm beside the middle. */
    const odds = (more) => {
      const n = {};
      const secs = [];
      let left = '';
      for (let i = 0; i < 240; i++) {
        const w = one(more, {}, i + 1);
        const s = shoot(w, 2 * Math.PI * w.ph.rand(), 60 + 140 * w.ph.rand(), 14 * (w.ph.rand() - 0.5));
        if (s.drop) { n[s.drop.hole] = (n[s.drop.hole] || 0) + 1; secs.push(s.drop.t - s.enter.t); } else if (s.enter) left ||= `run ${i}: it went in and never dropped`;
      }
      return { win: n.win / secs.length, n, left, secs: secs.sort((a, b) => a - b)[secs.length >> 1] };
    };
    const [seldom, even, often] = [[1.65, 2.2], [1.8, 1.8], [2.1, 1.75]].map((k) => odds(three(...k)));
    check('with several holes every ball drops into one of them', !(seldom.left || even.left || often.left) && Object.keys(even.n).length === 3, seldom.left || even.left || often.left || `it takes half of them ${f1(even.secs)} s or more`);
    check('the winner gets one ball in 7 or 8, one in 3, or every second one, as the holes are cut', seldom.win > 0.08 && seldom.win < 0.2 && even.win > 0.22 && even.win < 0.42 && often.win > 0.42 && often.win < 0.62, [seldom, even, often].map((o) => `${Math.round(100 * o.win)} %`).join(', '));
    const w = one(three(1.8, 1.8));
    const hole = w.ph.parts.get('b').holes.find((o) => o.id === 'r');
    const [p, q] = [w.ph.spawnBall(hole.x, hole.y), w.ph.spawnBall(X, Y - 3)];
    p.z = q.z = -1.5;
    let both = false;
    run(w.ph, 6, () => { both ||= !!p.held && !!q.held; return w.count('eject') < 2; });
    const drops = w.log.filter((e) => e.phase === 'drop');
    const outs = w.log.filter((e) => e.n === 'eject');
    check('each hole holds a ball of its own, pays its own points and has its own way out', both && drops.length === 2 && drops.some((e) => e.hole === 'r') && part.score.bowl({ phase: 'drop', points: 9000, def: {} }).points === 9000 && outs.length === 2 && !w.ph.parts.get('b').queue.length, drops.map((e) => e.hole).join());
    const bad = (holes, re, more = {}) => says({ r: 9, holes, ...more }, re);
    check('it names what is wrong with its holes', says(three(1.8, 1.8), null) && bad([{ id: 'a', angleDeg: 0 }], /list of 2 to 5/) && bad([{ id: 'a', angleDeg: 0 }, { id: 'b', angleDeg: 40 }], /too near to/) && bad([{ id: 'a', angleDeg: 0, r: 1.4 }, { id: 'b', angleDeg: 180 }], /r must be between/)
      && bad([{ id: 'a', angleDeg: 0, to: 'x' }, { id: 'b', angleDeg: 180 }], /unknown ramp "x"/) && bad([{ id: 'a', angleDeg: 0 }, { id: 'b', angleDeg: 180 }], /no room for a ball/, { ring: 6 }));
    honest(check, { bench }, { bowls: [{ id: 'b', x: X, y: Y, ...three(1.8, 1.8) }] }, { x: X, y: Y, r: 9 });
    soak(check, { bench, run }, { bowls: [{ id: 'a', x: 34, y: 60, ...three(1.7, 2) }, { id: 'b', x: 13, y: 78, r: 10, ridge: 0.6, holes: [0, 72, 144, 216, 288].map((angleDeg, i) => ({ id: `h${i}`, angleDeg, r: 1.7 })), ring: 4, eject: { angleDeg: 280, speed: 110 } }] }, { runs: 60 });
  }
  goodAdvice(check, 'bowls', [[{ hole: 1.5 }, 'hole', 'at least'], [{ r: 5, hole: 1.93 }, 'r', 'r at least'], ...[6, 7.7, 9, 11].map((r) => [{ r, depth: 1 }, 'depth', 'depth at least'])]);

  // --- the model of every bowl that is allowed is a whole shape, lit from the side you see, and lies where a ball rolls on it
  {
    const wrong = [];
    for (let r = 5; r <= 14; r += 0.5) for (const depth of [2.5, 3, 4, 5]) for (const hole of [1.7, 2.5, 4]) {
      if (!says({ r, depth, hole })) continue;
      const it = one({ r, depth, hole }).ph.parts.get('b');
      const { bowl } = hollow(it);
      const bad = faults(bowl, [-r, r, -9, -1.25, -r, r], { closed: false });
      const at = bowl.attributes.position;
      let off = 0;
      for (let i = 0; i < at.count; i++) {
        const q = Math.hypot(at.getX(i), at.getZ(i));
        if (q > hole + 0.01 && q < r - 1.35 + (1.35 * it.k) / Math.hypot(r - 1.35, it.k)) off = Math.max(off, Math.abs(at.getY(i) - dish(it, q, -at.getZ(i))));
      }
      if (bad || off > 0.16) wrong.push(`r ${r}, depth ${depth}, hole ${hole}: ${bad || `${off.toFixed(2)} cm beside it`}`);
    }
    check('its model is a whole shape, however small or deep it is, and lies where the ball rolls', !wrong.length, wrong.length ? `${wrong.length} are not, as ${wrong[0]}` : '');
  }

  const tunnel = [{ id: 't', kind: 'tunnel', speed: 95, path: [[13, 78, -5.6], [13, 60, -5], [9, 48, -4.4]], exit: { pop: true, vx: 20, vy: 40 } }];
  heard(check, part, [['bowl', { phase: 'enter', turns: 0 }], ['bowl', { phase: 'drop', turns: 4 }]]);
  soak(check, { bench, run }, { bowls: [{ id: 'a', x: 32, y: 58, r: 9 }, { id: 'b', x: 13, y: 78, r: 7.5, depth: 3.2, to: 't' }, { id: 'c', x: 38, y: 82, r: 6, eject: { angleDeg: 200, speed: 90 } }], ramps: tunnel });
}
