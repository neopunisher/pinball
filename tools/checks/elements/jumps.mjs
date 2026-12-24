import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/jumps.js';
import { anew, anySize, heard, honest, soak } from './discs.mjs';

export const example = { jumps: [{ id: 'j', x: 26, y: 38, basket: { x: 26, y: 72 } }] };

const DOWN = 981 * Math.cos((7 * Math.PI) / 180);
const SLOPE = 981 * Math.sin((7 * Math.PI) / 180);
const f1 = (n) => n.toFixed(1);

export default async function jumps(check, { bench, run }) {
  const X = 26;
  const Y = 30;
  const LIP = Y + 6 + 0.9;
  const one = (more = {}, rest = {}, seed) => bench({ jumps: [{ id: 'j', x: X, y: Y, ...more }], ...rest }, { seed });
  const basket = { basket: { x: X, y: LIP + 25 } };

  // --- up the wedge the ball pays for its height out of what it rolls with, v² = v0² - 10/7 g h, and from the lip on it is
  // a thrown stone: up at the wedge's slope and down at g
  const steep = (h, len) => ({ cos: len / Math.hypot(h, len), sin: h / Math.hypot(h, len) });
  for (const [v, more] of [[120, {}], [200, {}], [280, {}], [200, { h: 1.5, len: 7 }]]) {
    const w = one(more);
    const { h, len } = w.ph.parts.get('j').cfg;
    const b = w.ph.spawnBall(X + 0.3, Y - 1, 0, v);
    let up = null;
    for (let i = 0; i < 900 && !w.count('jump'); i++) { w.ph.substep(w.ph.h); if (b.y > Y + len) up ??= { v: b.vy, z: b.vz }; }
    const j = w.log.find((e) => e.n === 'jump');
    const { cos, sin } = steep(h, len);
    // at the foot it runs into the wedge and keeps only the part of its speed that goes up along it; its spin keeps all
    const along = Math.sqrt(((v * (5 * cos + 2)) / 7) ** 2 - (10 / 7) * (DOWN * h + SLOPE * (len + 1)));
    const vh = along * cos;
    const vz = along * sin;
    const secs = (vz + Math.sqrt(vz * vz + 2 * DOWN * h)) / DOWN;
    const ahead = (1.35 * h) / Math.hypot(h, len); // it takes off when the point where it touches, this far ahead of it, is at the lip
    const dist = vh * secs - (SLOPE * secs * secs) / 2 - ahead;
    check(`from ${v} cm/s over ${h} cm it leaves the lip as fast as its energy says`, Math.abs(up.v - vh) < 0.03 * vh && Math.abs(up.z - vz) < 0.05 * vz, `${f1(up.v)} along and ${f1(up.z)} up, expected ${f1(vh)} and ${f1(vz)}`);
    check('and lands where a thrown stone would', j && Math.abs(j.dist - dist) < 0.05 * dist && Math.abs(j.secs - secs) < 0.05 * secs && Math.abs(Math.hypot(j.x - b.x, j.y - b.y)) < 1 && j.ball === b, `${f1(j?.dist ?? 0)} cm in ${j?.secs.toFixed(2)} s, expected ${f1(dist)} in ${secs.toFixed(2)}`);
    run(w.ph, 1);
    check('and tells so once', w.count('jump') === 1);
  }
  {
    const need = (7 / (5 * steep(2.2, 6).cos + 2)) * Math.sqrt((10 / 7) * (DOWN * 2.2 + SLOPE * 7));
    const over = (v) => { const w = one(); const b = w.ph.spawnBall(X + 0.4, Y - 1, 0, v); let top = 0; run(w.ph, 1.5, () => { top = Math.max(top, b.y); return b.y > 20; }); return { top, told: w.count('jump') }; };
    const [slow, fast] = [over(need * 0.93), over(need * 1.12)];
    check(`below ${f1(need)} cm/s it rolls back down`, slow.top < LIP && fast.top > LIP, `at ${f1(need * 0.93)} it gets ${f1(slow.top - Y)} cm far`);
    check('a ball that only just tumbles over the lip has not jumped', fast.told === 0 && slow.told === 0);
    const lost = [];
    for (const h of [1, 2.2]) for (let v = 180; v <= 420; v += 8) { const w = one({ h }); w.ph.spawnBall(X + 0.2, Y - 1, 0, v); run(w.ph, 0.7); if (w.count('jump') !== 1) lost.push(`${w.count('jump')} times from ${v} cm/s over ${h} cm`); }
    check('and at any speed above that a jump counts, once', !lost.length, lost.slice(0, 3).join(', '));
    anySize(check, { bench, run }, { jumps: [{ id: 'j', x: X, y: Y }] }, [X + 0.2, Y - 2.5, 0, 260], 0.7, (w) => w.count('jump') === 1);
  }

  // --- its sides and its back are walls, and nothing comes to rest against them
  {
    const into = (x, y, vx, vy, secs = 0.25) => { const w = one(); const b = w.ph.spawnBall(x, y, vx, vy); const r = { most: 0, b }; for (let i = 0; i < secs * 600; i++) { w.ph.substep(w.ph.h); r.most = Math.max(r.most, b.z); } return r; };
    const side = into(X + 6, Y + 5.6, -100, 0);
    const back = into(X + 1, LIP + 4, 0, -100);
    check('at its high end the side is a wall', side.b.vx > 0 && side.b.x > X + 3.8 && side.most < 1.5, `it comes back at ${f1(side.b.vx)} cm/s`);
    check('and so is its back', back.b.y > LIP + 0.5 && back.most < 1.5, `y ${f1(back.b.y - LIP)} cm behind the lip`);
    let through = '';
    for (const angleDeg of [90, 60, 110, 160, 200]) {
      for (const v of [-2, -1, 1, 2]) {
        const w = one({ angleDeg });
        const a = (angleDeg * Math.PI) / 180;
        const [cos, sin] = [Math.cos(a), Math.sin(a)];
        const b = w.ph.spawnBall(X + 10 * cos - v * sin, Y + 10 * sin + v * cos, -150 * cos, -150 * sin);
        for (let i = 0; i < 60; i++) { w.ph.substep(w.ph.h); if (b.z > 1.5 || (b.x - X) * cos + (b.y - Y) * sin < 6) through ||= `at ${angleDeg}°, ${v} cm beside the middle`; }
      }
    }
    check('whichever way it points', !through, through);
    honest(check, { bench }, { jumps: [{ id: 'j', x: X, y: 56, h: 3.4 }] }, { x: X, y: 59, r: 5 });
    const left = [];
    for (const [x, y] of [[0, 1.6], [0.02, 1.6], [1, 1.5], [-1.5, 1.4], [2.5, 1.2], [3.9, -2], [-3.9, -5], [0, -3], [1, -7.6]]) {
      const w = one();
      const b = w.ph.spawnBall(X + x, LIP + y);
      run(w.ph, 8, () => b.alive && b.y > 14);
      if (b.y > 14) left.push(`${x}, ${y}`);
    }
    check('a ball set down against it rolls off', !left.length, left.join(' '));
  }

  {
    const left = [];
    for (const from of [[43, 24.2, 0, 0], [42.9, 28.55, 30, -160]]) { // the second comes in over its edge
      const { ph } = bench({ slings: [{ id: 's', mat: 'rubber', tri: [[44.8, 32], [44.8, 24], [39.4, 18.93]], points: 10 }] });
      const b = ph.spawnBall(...from);
      b.z = b.r + 7;
      run(ph, 4, () => b.y > 14);
      if (b.y > 14) left.push(`${f1(b.x)}, ${f1(b.y)}`);
    }
    check('and one that comes down on a sling rolls off that', !left.length, `at ${left.join(' and ')} after 4 s`);
  }

  // --- the basket
  {
    const shoot = (v, more = {}, rest = {}, side = 0) => { const w = one({ ...basket, ...more }, rest); w.b = w.ph.spawnBall(X + 0.2 + side, Y - 1, 0, v); run(w.ph, 1.5, () => w.b.alive); return w; };
    const hits = [];
    for (let v = 140; v <= 380; v += 10) if (shoot(v).count('basket')) hits.push(v);
    check('it takes what comes at some 210 to 340 cm/s', hits.length >= 12 && Math.abs(hits[0] - 210) <= 10 && Math.abs(hits.at(-1) - 340) <= 10, `scores at ${hits.join(' ')}`);
    const w = shoot(240);
    const [b, j] = ['basket', 'jump'].map((n) => w.log.find((e) => e.n === n));
    check('the ball falls through it, once, and lands below', w.count('basket') === 1 && b?.ball === w.b && b.id === 'j' && b.x === X && Math.abs(j?.y - b.y) < 6 && j.t > b.t && j.t - b.t < 0.3, `on the playfield ${(j.t - b.t).toFixed(2)} s after the hoop`);
    check('beside it or too weak: no basket', !shoot(240, {}, {}, 2.4).count('basket') && !shoot(150).count('basket'));
    const roll = one(basket);
    const r = roll.ph.spawnBall(X - 7, basket.basket.y, 150, 0);
    run(roll.ph, 0.1);
    check('a ball on the playfield rolls through under the hoop', r.x > X + 7 && Math.abs(r.vx - 150) < 2 && !roll.count('basket'), `${f1(r.vx)} of 150 cm/s`);
    // the hoop is a ring of wire: nothing wider than its opening goes through, not even from right above
    const drop = (off) => { const d = one(basket); const q = d.ph.spawnBall(X + off, basket.basket.y); q.z = 7; run(d.ph, 0.4); return { in: d.count('basket') === 1, x: q.x - X }; };
    const [mid, near, far] = [drop(0), drop(1.2), drop(4)];
    check('only what falls into it counts', mid.in && near.in && !far.in && far.x > 4, `beside it a ball bounces off to ${f1(far.x)} cm`);

    const to = { to: 't' };
    const ramps = [{ id: 't', kind: 'tunnel', speed: 95, path: [[X, basket.basket.y, -4.4], [38, 50, -5], [44, 38, -4.4]], exit: { pop: true, vx: 0, vy: -25 } }];
    const t = shoot(240, to, { ramps });
    const [hit, enter] = [t.log.find((e) => e.n === 'basket'), t.log.find((e) => e.n === 'tunnel')];
    check('or it leads on, down a tube into its ride', !!hit && enter?.phase === 'enter' && enter.ball === t.b && enter.t - hit.t < 0.3 && !t.count('jump') && t.count('tunnel', (e) => e.phase === 'exit') === 1, `${(enter?.t - hit?.t).toFixed(2)} s after the hoop`);
    const tube = one({ ...basket, ...to }, { ramps });
    const q = tube.ph.spawnBall(X + 0.5, basket.basket.y - 8, 0, 150);
    run(tube.ph, 0.1);
    check('and that tube is solid', q.vy < 0);
    const two = one({ ...basket, ...to }, { ramps });
    for (const z of [4.5, 10]) Object.assign(two.ph.spawnBall(X + 0.3, basket.basket.y), { z });
    run(two.ph, 8, () => two.ph.balls.length > 0);
    check('two balls that fall in one right after the other both get through', two.count('basket') === 2 && two.ph.balls.length === 0);
  }

  // --- off and on
  {
    const w = one();
    w.ph.setPart('j', false);
    run(w.ph, 0.5);
    const b = w.ph.spawnBall(X + 0.4, Y - 2, 0, 200);
    const free = bench({}).ph.spawnBall(X + 0.4, Y - 2, 0, 200);
    let high = 0;
    run(w.ph, 0.12, () => { high = Math.max(high, b.z); });
    check('switched off, it lies flat and a ball rolls over it', high === 1.35 && b.y > LIP + 5 && b.x === free.x && !w.count('jump'));
    w.ph.setPart('j', true);
    run(w.ph, 0.5);
    w.ph.spawnBall(X + 0.4, Y - 2, 0, 200);
    run(w.ph, 0.6);
    check('switched on, it comes up again', w.count('jump') === 1);
    const { score } = w.ph.parts.get('j').el;
    check('it scores', score.jump({ def: {} }).points === 500 && score.jump({ def: { points: 70 } }).points === 70 && score.basket({ def: { basket: {} } }).points === 5000 && score.basket({ def: { basket: { points: 9 } } }).points === 9);
  }

  const says = (more, re, ramps = []) => { try { benchLayout({ jumps: [{ id: 'j', x: X, y: Y, ...more }], ramps }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  const at = (x, y, z) => ({ basket: { x, y, z } });
  const ride = (x, y, z) => [{ id: 't', kind: 'tunnel', speed: 95, path: [[x, y, z], [38, 50, -5], [44, 38, -4.4]] }];
  const to = { basket: { x: X, y: 62 }, to: 't' };
  check('it names what is wrong with a jump', says({}, null) && says({ x: undefined }, /needs x and y/) && says({ w: 2.5 }, /w must be between 3\.2/) && says({ w: '5' }, /w must be/) && says({ h: 4 }, /too steep/)
    && says({ angleDeg: 0 }, /come to rest/) && says({ angleDeg: 270 }, /come to rest/) && says({ angleDeg: 12 }, null) && says({ angleDeg: 100 }, null) && says({ x: 4, y: 46 }, /between it and "wallL"/) && says({ x: 5.6, y: 46 }, null)
    && says(at(30, 62), /in line/) && says(at(X, 40), /in line/) && says({ basket: { x: X, y: 62, r: 1.5 } }, /does not fit/) && says({ basket: { x: X, y: 62, points: '5000' } }, /points must be numbers/) && says(at(X, 62, 2), /run into its basket/) && !says(at(X, 62, 0.5), /undefined/) && says(at(X, 62, 7), /too high/)
    && says(to, /unknown ramp "t"/) && says({ to: 't' }, /needs a basket/, ride(X, 62, -4)) && says(to, /right under/, ride(30, 62, -4)) && says(to, null, ride(X, 62, -4)));

  // the ball that lies between it and the tube of another one's basket
  const next = { id: 'k', x: X, y: 53.5, w: 6.6, h: 2.1, basket: { x: X, y: 82, r: 3.7, z: 3.2 } };
  const beside = (other) => { try { benchLayout({ jumps: [{ id: 'j', x: 20.4, y: 84.2, angleDeg: 114, w: 6.4, len: 5.2, h: 2.6 }, other], ramps: ride(X, 82, -4) }); return ''; } catch (e) { return e.message; } };
  check('and that a ball comes to rest between it and the basket of another one', /jumps "j": .*between it and "k"/.test(beside({ ...next, to: 't' })) && !/come to rest/.test(beside({ ...next, y: 40, basket: { ...next.basket, y: 70 } })), beside({ ...next, to: 't' }));
  anew(check, { bench }, 'jumps', { x: X, y: Y });
  heard(check, part, [['jump', { dist: 40, secs: 0.2 }], ['basket', {}]]);
  soak(check, { bench, run }, {
    jumps: [{ id: 'a', x: 20, y: 34, angleDeg: 80, basket: { x: 26.5, y: 71 } }, { id: 'b', x: 44, y: 62, angleDeg: 160, h: 1.6, basket: { x: 17.7, y: 71.6 }, to: 't' }, { id: 'c', x: 38, y: 88, angleDeg: 250, w: 4, len: 5, h: 2.6 }],
    ramps: [{ id: 't', kind: 'tunnel', speed: 95, path: [[17.7, 71.6, -4.4], [8, 60, -5], [8, 50, -4.4]], exit: { pop: true, vx: 15, vy: 20 } }],
  });
}
