import * as THREE from 'three';
import model from '../../../src/render/elements/captives.js';
import skin from '../../../src/skins/classic.js';
import { world } from '../../sim-lib.mjs';

export const example = { captives: [{ id: 'c', x: 26, y: 58 }, { id: 'side', x: 12, y: 78, angleDeg: 180, len: 5 }] };

/**
 * Forty runs of 15 s, for any part: balls from everywhere, in every direction and at every speed, half of them started
 * close to the part at `near` [x, y, how far around], some in the air, some two or three at a time, and a player who flips at random.
 * poke(ph, i): what happens to the part meanwhile, once a frame.
 */
export function soak(check, { bench, run }, parts, near, poke = () => {}) {
  const bad = new Set();
  const stuck = [];
  let n = 0;
  let secs = 0;
  for (let k = 0; k < 40; k++) {
    const { ph } = bench(parts, { seed: 500 + k });
    const { width: W, length: L, laneX } = ph.layout;
    const R = W / 2;
    const onTable = (x, y) => x > -0.1 && x < W + 0.1 && (y < L - R || Math.hypot(x - R, y - L + R) < R + 0.1);
    const dice = (a, b) => a + (b - a) * ph.rand();
    const balls = [];
    for (let j = 0; j < (k % 4 === 3 ? 3 : k % 4 === 2 ? 2 : 1); j++) {
      const [cx, cy, r] = k % 2 ? near : [25, 55, 40];
      let x = -1;
      let y = 0;
      while (!(x > 2 && x < laneX - 2 && y > 14 && onTable(x, y + 3))) { x = cx + dice(-r, r); y = cy + dice(-r, r); }
      const a = dice(0, 7);
      const v = 700 * ph.rand() ** 2;
      const b = ph.spawnBall(x, y, v * Math.cos(a), v * Math.sin(a));
      if (ph.rand() < 0.35) { b.z = ph.r + dice(0.2, 8); b.vz = dice(-150, 150); }
      balls.push({ b, x, y, still: 0 });
      n++;
    }
    run(ph, 15, (i) => {
      poke(ph, i);
      if (i % 8 === 0) for (const f of ph.flippers) ph.setFlipper(f.def.key, ph.balls.some((b) => Math.abs(b.y - f.def.y) < 6 && Math.abs(b.x - f.def.x) < 11) && ph.rand() < 0.4);
      for (const q of balls) {
        const { b } = q;
        if (!b.alive) continue;
        if (![b.x, b.y, b.z, b.vx, b.vy, b.vz, b.ux, b.uy, b.wz].every(Number.isFinite)) bad.add(`NaN in run ${k}`);
        else if (!onTable(b.x, b.y) || b.z < ph.r - 0.1 || b.z > ph.cfg.glass || (b.x > laneX && b.y < 84)) bad.add(`off the table in run ${k} at ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`);
        if (Math.hypot(b.x - q.x, b.y - q.y) > 1 || b.held) { q.x = b.x; q.y = b.y; q.still = 0; }
        else if (++q.still === 60 * 5) stuck.push(`run ${k} at ${b.x.toFixed(1)},${b.y.toFixed(1)}`);
      }
      return ph.balls.length > 0;
    });
    secs += ph.time;
  }
  check(`soak: ${n} balls from everywhere stay on the table and none gets stuck`, !bad.size && !stuck.length, `${secs.toFixed(0)} s played. ${[...bad, ...stuck.map((s) => 'stuck in ' + s)].slice(0, 6).join('; ')}`);
}

/** Balls put down at rest everywhere in, on and around the part: up to nx and ny steps of 1.3 cm from its middle (x, y). */
export function rest(check, { bench, run }, parts, [x, y, nx, ny]) {
  const bad = [];
  let n = 0;
  let longest = 0;
  for (let i = -nx; i <= nx; i++) {
    for (let j = -ny; j <= ny; j++) {
      const { ph } = bench(parts);
      const b = ph.spawnBall(x + 1.3 * i, y + 1.3 * j);
      run(ph, 8, () => b.alive && b.y > y - 1.3 * ny - 3);
      n++;
      longest = Math.max(longest, ph.time);
      const finite = [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.ux, b.uy, b.wz].every(Number.isFinite);
      if (!finite || ph.time > 5) bad.push(`${finite ? 'it stays' : 'NaN'} at ${(x + 1.3 * i).toFixed(1)},${(y + 1.3 * j).toFixed(1)}`);
    }
  }
  check('a ball put down anywhere in it, on it or around it comes away', !bad.length, `${n} places, ${longest.toFixed(1)} s at most. ${bad.slice(0, 5).join('; ')}`);
}

/** Beside the left wall: where a ball would lie down between the two it is refused, a little further away it is not. part.x: far enough. */
export function pocket(check, { bench, run }, list, part, narrow) {
  const wide = bench({ [list]: [part] }).ph;
  const tight = { ...wide.layout, [list]: [{ ...wide.layout[list][0], x: narrow }] };
  const holds = (layout) => {
    const { ph } = world(layout);
    const b = ph.spawnBall(1.5, part.y + 20, 0, -20);
    run(ph, 6, () => b.y > part.y - 10);
    return b.y > part.y - 10;
  };
  const err = wide.parts.get(part.id).el.check(tight[list][0], tight);
  check('a place where a ball would lie down between it and a wall is refused', holds(tight) && !holds(wide.layout) && err.length === 1 && err[0].includes('wallL'), err[0]);
}

/** A giant ball at the corners of the housing, where it has to be noticed from furthest away. */
export function corners(check, { bench, run }, list, part) {
  let deep = 0;
  for (let i = 0; i < 4; i++) {
    const { ph } = bench({ [list]: [part] });
    const it = ph.parts.get(part.id);
    const { ax, ay } = it.sides[i];
    const l = Math.hypot(ax - it.mid.x, ay - it.mid.y);
    const [dx, dy] = [(ax - it.mid.x) / l, (ay - it.mid.y) / l];
    const b = ph.spawnBall(ax + 4 * dx, ay + 4 * dy);
    ph.change(b, { size: 2.2 }, 0);
    run(ph, 0.02);
    Object.assign(b, { x: ax + 3.2 * dx, y: ay + 3.2 * dy, vx: -300 * dx, vy: -300 * dy });
    for (let k = 0; k < 6; k++) { ph.substep(ph.h); deep = Math.max(deep, b.r - Math.hypot(b.x - ax, b.y - ay)); }
  }
  check('a giant ball stops at its corners like any other', deep < 0.05, `${deep.toFixed(2)} cm into it at most`);
}

export default async function captives(check, { bench, run }) {
  const table = (o = {}) => bench({ captives: [{ id: 'c', x: 26, y: 60, ...o }] });
  /** A sliding ball hits it at `speed`, `off` cm beside its middle; or it crosses in front of it, that far ahead of it. */
  const hit = (speed, off = 0, o = {}, crosses = 0) => {
    const w = table(o);
    const it = w.ph.parts.get('c');
    const ahead = crosses || Math.sqrt(7.29 - off * off) + speed / 600 - 0.01; // so that it touches in the first step
    const at = [it.def.x - ahead * it.tx - off * it.ty, it.def.y - ahead * it.ty + off * it.tx];
    const b = w.ph.spawnBall(...at, ...(crosses ? [it.ty * speed, -it.tx * speed] : [it.tx * speed, it.ty * speed]));
    b.ux = b.uy = 0;
    const r = { ...w, it, b, gave: 0, left: 0, top: 0 };
    for (let i = 0; i < 600 * 2.5; i++) {
      w.ph.substep(w.ph.h);
      if (!r.gave && it.v > 0) { r.gave = it.v; r.left = Math.hypot(b.vx, b.vy); }
      r.top = Math.max(r.top, it.s);
    }
    return r;
  };

  // two equal balls: head on, the one that was hit leaves with (1 + e) / 2 of the speed
  const e = 0.94 / (1 + 0.02 * 2);
  const full = hit(200);
  check('a dead-centre hit hands over nearly all the speed', Math.abs(full.gave - (200 * (1 + e)) / 2) < 3 && full.left < 15, `${full.gave.toFixed(0)} of 200 cm/s, expected ${((200 * (1 + e)) / 2).toFixed(0)}; the ball keeps ${full.left.toFixed(0)}`);
  // off the line only the push along the track counts, and the ball glances off
  const glance = hit(200, 1.3);
  const c2 = 1 - (1.3 / 2.7) ** 2;
  const want = (200 * (1 + e) * c2) / (1 + c2);
  check('a hit beside its middle hands over what the angle leaves', Math.abs(glance.gave - want) < 6, `${glance.gave.toFixed(0)} cm/s, expected ${want.toFixed(0)}`);
  const brush = hit(200, 3, {}, 2.62);
  check('a ball that only brushes past hardly moves it', brush.gave > 0 && brush.gave < 60 && !brush.count('captive:target'), `${brush.gave.toFixed(0)} of 200 cm/s`);

  // up the slope: it slides until friction has spun it up, then rolls out at 5/7 of the slope's pull
  const soft = hit(38);
  {
    const { ph } = soft;
    const mu = ph.cfg.playfield.mu * ph.down;
    const t = soft.gave / (ph.slope + 3.5 * mu);
    const v = soft.gave - (ph.slope + mu) * t;
    const far = (soft.gave + v) * 0.5 * t + (v * v) / (2 * ph.g);
    check('it runs up its track as far as its speed carries it, and rolls back to its place', Math.abs(soft.top - far) < 0.15 && soft.it.s === 0 && soft.it.v === 0, `${soft.top.toFixed(2)} cm, expected ${far.toFixed(2)}`);
  }
  check('a soft hit is a knock but does not reach the target, a clean one does, and each is reported once', soft.count('captive') === 1 && !soft.count('captive:target') && full.count('captive') === 1 && full.count('captive:target') === 1);
  const told = full.log.find((l) => l.n === 'captive');
  check('the events name the ball and its speed', told.ball === full.b && Math.abs(told.speed - full.gave) < 1 && told.id === 'c' && full.log.find((l) => l.n === 'captive:target').ball === full.b);
  const slow = hit(120, 0, { angleDeg: 180 });
  check('on a level track the spring brings it back', slow.top > 6.9 && slow.it.s === 0 && slow.it.spring > 0 && !full.it.spring, `ran ${slow.top.toFixed(1)} cm`);

  // nothing else gets in: the hardest shots into the mouth while the captive ball is away
  let deep = 0;
  for (const off of [-1.4, -0.7, 0, 0.6, 1.2]) {
    const { ph } = table();
    const it = ph.parts.get('c');
    it.s = 6;
    const b = ph.spawnBall(26 + off, 54, 0, 700);
    for (let i = 0; i < 300; i++) {
      ph.substep(ph.h);
      if (Math.abs(b.x - 26) < 1.6 && b.y < it.def.y + it.cfg.len + 2) deep = Math.max(deep, 2.7 + b.y - it.def.y);
    }
  }
  check('no other ball gets in past the pins', deep > 0.5 && deep < 1.75, `at most ${deep.toFixed(2)} cm beyond where it touches the captive ball at rest`);
  {
    const { ph } = table();
    const b = ph.spawnBall(26, 64, 0, 0);
    b.z = ph.r + 7;
    let on = false;
    run(ph, 3, () => { if (Math.abs(b.z - ph.r - 2.95) < 0.02) on = true; });
    check('a ball that comes down on top rolls off again', on && !b.alive);
  }
  {
    const { ph, count } = table();
    ph.setPart('c', false);
    ph.spawnBall(26, 50, 0, 200);
    run(ph, 1);
    check('switched off it counts for nothing', !count('captive') && !count('captive:target') && ph.parts.get('c').by === null);
  }
  {
    // on the shortest track the two rattle to and fro in a few milliseconds
    const { count, it, ph } = hit(500, 0, { len: 2 });
    let ends = 0;
    const w = table({ len: 2 });
    w.ph.spawnBall(26, 57.3 - 500 / 600, 0, 500);
    let way = 0;
    for (let i = 0; i < 600; i++) { w.ph.substep(w.ph.h); const { v } = w.ph.parts.get('c'); if (way > 0 && v < 0) ends++; way = v; }
    check('while the two rattle against each other it is one knock, and the target pays for it once', ends > 1 && count('captive') === 1 && count('captive:target') === 1 && ph.time > 2 && it.v === 0, `the captive ball ran up ${ends} times`);
  }
  {
    const { ph, count } = table();
    ph.setPart('c', false);
    ph.spawnBall(26, 57.2, 0, 200);
    run(ph, 0.02);
    const { s } = ph.parts.get('c');
    const off = s > 1 && s < 6;
    ph.setPart('c', true);
    run(ph, 1);
    check('a knock while it was switched off is not paid for afterwards', off && !count('captive:target'));
  }
  {
    // a giant ball of gold: both lie on the floor, so it touches the captive one higher up than its middle
    const { ph } = bench({ captives: [{ id: 'c', x: 26, y: 60 }], physics: { tiltDeg: 0.0001 } });
    const it = ph.parts.get('c');
    const b = ph.spawnBall(26, 50);
    ph.change(b, { size: 2.2, of: 'gold' }, 0);
    run(ph, 0.02);
    Object.assign(b, { vy: 200, uy: 200 });
    let far = 0;
    for (let i = 0; i < 60 && !it.v; i++) { far = it.def.y - b.y; ph.substep(ph.h); }
    const want = (b.m / (1 + b.m)) * (1 + e * b.matter.bounce) * 200;
    check('a heavy ball hands over more, by its mass, and is hardly slowed', Math.abs(it.v - want) < 6 && b.vy > 190, `${it.v.toFixed(0)} of 200 cm/s, expected ${want.toFixed(0)}; the ball keeps ${b.vy.toFixed(0)}`);
    check('a giant one touches it where the two spheres meet', Math.abs(far - 2 * Math.sqrt(b.r * ph.r) - 0.17) < 0.18, `${far.toFixed(2)} cm from middle to middle, a step before`);
  }
  {
    const { ph, it, count } = hit(38);
    ph.gravity({ pull: -1, weight: -1 }, 0.2);
    run(ph, 4);
    const there = [it.s, it.v, count('captive'), count('captive:target')].join();
    ph.gravity({}, 0.2);
    run(ph, 3);
    check('gravity upside down takes it to the target, where it pays for no old knock, and brings it back', there === '7,0,1,0' && it.s === 0 && it.v === 0, there);
  }
  {
    // the model, with a view that has no screen
    const { ph } = table({ angleDeg: 60 });
    const it = ph.parts.get('c');
    const mat = () => new THREE.MeshStandardMaterial();
    const P = (x, y, z = 0) => new THREE.Vector3(x - 28, z, 48 - y);
    const view = { P, mat, skin, physics: ph, layout: ph.layout, stock: mat, ballMat: mat, relief: () => null, still() {}, fasten() {}, dyn: {}, ballMeshes: new Map() };
    const node = model.build(view, it, new THREE.Group());
    ph.spawnBall(10, 20);
    it.s = 4;
    model.update(view, it, node);
    const off = view.ballMeshes.get('c').position.distanceTo(P(it.def.x + 4 * it.tx, it.def.y + 4 * it.ty, ph.r));
    check('its streak of light is drawn where the ball is on the table', off < 0.01, `${off.toFixed(2)} cm away from it`);
  }
  const el = full.it.el;
  check('it pays for the knock and for the target', el.score.captive({ item: full.it }) === 100 && el.score['captive:target']({ item: table({ target: 5000 }).ph.parts.get('c') }) === 5000);
  const L = full.ph.layout;
  check('a track that would hold a ball or leave the table is refused', el.check({ x: 26, y: 60, angle: -1 }, L).length === 1 && el.check({ x: 26, y: 104 }, L).length === 1 && el.check({ y: 4 }, L).length === 1 && !el.check({ x: 26, y: 60 }, L).length);

  pocket(check, { bench, run }, 'captives', { id: 'c', x: 6, y: 58, len: 6 }, 4);
  const [beside] = el.check({ x: 47.5, y: 82, len: 5 }, L);
  check('the closed gate of the shooter lane counts as a wall', !!beside?.includes('laneGate'), beside);
  corners(check, { bench, run }, 'captives', { id: 'c', x: 26, y: 58 });

  const tracks = [[14, 50, 90], [38, 52, 60], [24, 70, 0], [30, 84, 180], [40, 72, 135]].map(([x, y, angleDeg], i) => ({ id: 'c' + i, x, y, angleDeg, len: 4 + i }));
  for (const angleDeg of [90, 0]) rest(check, { bench, run }, { captives: [{ id: 'c', x: 26, y: 58, angleDeg }] }, angleDeg ? [26, 62.4, 3, 7] : [30.4, 58, 7, 3]);
  soak(check, { bench, run }, { captives: tracks }, [27, 66, 18]);
}
