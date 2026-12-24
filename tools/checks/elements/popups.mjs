import { bounceOf } from '../../../src/core/physics-config.js';
import { rest, soak } from './captives.mjs';

export const example = { popups: [{ id: 'post', x: 26, y: 58, on: true }, { id: 'target', x: 20, y: 64, kind: 'target', r: 1.5, on: true }, { id: 'down', x: 32, y: 64, kind: 'target', r: 1.5 }] };

export default async function popups(check, { bench, run }) {
  const table = (o = {}) => { const w = bench({ popups: [{ id: 'p', x: 26, y: 60, ...o }] }); return { ...w, it: w.ph.parts.get('p') }; };
  const up = (w, opts) => { w.ph.setPart('p', true, opts); run(w.ph, 0.1); return w; };
  const phases = (w) => w.log.filter((l) => l.n === 'popup').map((l) => l.phase).join(' ');
  /** The path of a ball let go at x, y, sampled every frame. */
  const path = (w, at, secs, each = () => {}) => { const b = w.ph.spawnBall(...at); const p = []; run(w.ph, secs, () => { p.push(b.x, b.y); each(b); }); return p; };
  const same = (p, q) => p.every((v, i) => Math.abs(v - q[i]) < 1e-9);

  const flat = [25.7, 64, 3, -30];
  check('while it is down a ball rolls over it as if it were not there', same(path(table(), flat, 1), path(bench({}), flat, 1)));
  {
    const w = up(table());
    check('a coil throws it up in a moment, and it says so once', w.it.z === 1 && phases(w) === 'up' && w.log.at(-1).id === 'p' && w.log.at(-1).x === 26);
    const b = w.ph.spawnBall(26, 57.5, 0, 150);
    let hit = 0;
    let back = 0;
    for (let i = 0; i < 60 && !back; i++) { const v = b.vy; w.ph.substep(w.ph.h); if (b.vy < 0) { hit = v; back = -b.vy; } }
    const want = hit * bounceOf(w.ph.mats.rubber, hit);
    check('a post is rubber: a ball bounces off it', Math.abs(back - want) < 4, `back at ${back.toFixed(0)} cm/s, expected ${want.toFixed(0)}`);
    check('a post reports the hit but pays only if it has points of its own', phases(w) === 'up hit' && w.log.at(-1).ball === b && w.it.el.score.popup(w.log.at(-1)) === 0 && table({ points: 200 }).it.el.score.popup({ phase: 'hit', def: { points: 200 }, item: { cfg: { kind: 'post', points: 200 } } }) === 200);
  }
  {
    const long = (w) => { run(w.ph, 6); const [a, b] = ['up', 'down'].map((p) => w.log.findLast((l) => l.phase === p)?.t); return b - a; };
    const field = long(up(table({ secs: 1.5 })));
    const said = long(up(table({ secs: 1.5 }), { secs: 3 }));
    const w = up(table({ secs: 1.5 }));
    run(w.ph, 1);
    w.ph.setPart('p', true);
    const again = long(w);
    const stays = up(table());
    run(stays.ph, 20);
    check('it goes down by itself after "secs", which the call can change and a second call starts again', Math.abs(field - 1.5) < 0.02 && Math.abs(said - 3) < 0.02 && Math.abs(again - 2.6) < 0.05 && stays.it.up && phases(w) === 'up down', [field, said, again].map((t) => t.toFixed(2)).join(', ') + ' s');
  }
  {
    // the rules call it up just as a ball rolls over the place
    const w = table({ secs: 1 });
    let near = 99;
    w.ph.setPart('p', true);
    const p = path(w, [26, 60.5, 0, 0], 0.8, (b) => { if (!w.it.up) near = Math.hypot(b.x - 26, b.y - 60); });
    const t = w.log.find((l) => l.phase === 'up').t;
    run(w.ph, 1.5);
    check('it does not come up under a ball but waits until it has gone, and then has all its time', near > 2 && near < 2.4 && same(p, path(bench({}), [26, 60.5, 0, 0], 0.8)) && Math.abs(w.log.find((l) => l.phase === 'down').t - t - 1) < 0.02, `came up after ${t.toFixed(2)} s, the ball ${near.toFixed(2)} cm away`);
  }
  {
    const shoot = (w, v = 200) => { w.ph.spawnBall(26, 55, 0, v); run(w.ph, 0.5); return w; };
    const w = shoot(up(table({ kind: 'target' })));
    const hit = w.log.find((l) => l.phase === 'hit');
    check('a target pays and goes down when it is hit', phases(w) === 'up hit down' && !w.it.z && w.it.el.score.popup(hit) === 500 && w.it.el.score.popup({ ...hit, phase: 'up' }) === 0);
    const s = shoot(shoot(up(table({ kind: 'target', once: false, points: 70 }))));
    check('with once: false it stays up and pays every time', phases(s) === 'up hit hit' && s.it.z === 1 && s.it.el.score.popup(s.log.findLast((l) => l.n === 'popup')) === 70, phases(s));
    const soft = up(table({ kind: 'target' }));
    const b = soft.ph.spawnBall(26.4, 62.6);
    run(soft.ph, 1);
    check('a ball that only leans on a target is not a hit', phases(soft) === 'up' && b.y < 50);
  }
  {
    const w = table({ on: true, kind: 'target' });
    run(w.ph, 0.1);
    const first = w.it.z;
    w.ph.setPart('p', false);
    run(w.ph, 0.2);
    const off = w.it.z;
    w.ph.fresh();
    run(w.ph, 0.1);
    check('on: true has it up from the start and again with every new ball', first === 1 && off === 0 && w.it.z === 1 && phases(w) === 'up down up');
    const post = up(table());
    post.ph.fresh();
    run(post.ph, 0.2);
    check('one that the rules raised is down again when a new ball comes', post.it.z === 0 && phases(post) === 'up down');
  }
  {
    // raised for the first seconds of every ball: the player may take his time with the plunger
    const w = table({ on: true, secs: 2 });
    w.ph.fresh();
    w.ph.serve();
    run(w.ph, 6);
    const waits = w.it.up;
    w.ph.plungerPull(true);
    run(w.ph, 1);
    w.ph.plungerPull(false);
    let gone = 0;
    let t = 0;
    run(w.ph, 6, () => { if (!t && !w.ph.waiting) t = w.ph.time; if (!gone && !w.it.up) gone = w.ph.time; });
    check('its time does not run while the ball waits to be plunged', waits && t > 0 && Math.abs(gone - t - 2) < 0.05, `down ${(gone - t).toFixed(2)} s after the plunge`);
  }
  {
    // between the flippers: every ball that comes down the middle is stopped, and the player can play on
    let drained = 0;
    let kept = 0;
    let away = 0;
    for (let k = 0; k < 24; k++) {
      const x = 26 + ((k % 8) - 3.5) * 0.2;
      const v = -60 - 60 * (k % 3);
      const none = bench({}, { seed: k });
      const lost = none.ph.spawnBall(x, 26, 0, v);
      run(none.ph, 1.5, () => lost.alive);
      if (!lost.alive) drained++;
      const { ph } = bench({ popups: [{ id: 'p', x: 26, y: 8, on: true }] }, { seed: k });
      run(ph, 0.1);
      const b = ph.spawnBall(x, 26, 0, v);
      run(ph, 5, () => b.alive && b.y < 28); // until it lies there, or has bounced back up the table
      if (b.alive) kept++;
      for (let j = 0; j < 10 && b.alive && b.y < 22; j++) {
        const key = b.x < 26 ? 'left' : 'right';
        ph.setFlipper(key, true);
        run(ph, 0.2, () => b.y < 22);
        ph.setFlipper(key, false);
        run(ph, 0.3, () => b.y < 22);
      }
      if (b.y >= 22) away++;
    }
    check('a post between the flippers saves the ball down the middle', drained === 24 && kept === 24, `without it ${drained} of 24 are lost, with it ${24 - kept}`);
    check('and the flippers get it away from there', away === 24, `${away} of 24`);
  }
  {
    // taken away just while a ball leans on it
    const w = up(table());
    const b = w.ph.spawnBall(26, 62.3);
    run(w.ph, 0.05);
    w.ph.setPart('p', false);
    let fast = 0;
    run(w.ph, 0.5, () => { fast = Math.max(fast, Math.hypot(b.vx, b.vy)); });
    const c = w.ph.spawnBall(26, 60);
    c.z += 5;
    w.ph.setPart('p', true);
    run(w.ph, 0.1);
    const waits = !w.it.up;
    run(w.ph, 1);
    check('switched off under a leaning ball it lets it pass, switched on under a flying one it waits', b.y < 58 && fast < 60 && waits && w.it.z === 1);
  }
  const { el } = table().it;
  const wrong = [{ y: 3 }, { x: 26, y: 60, r: 0 }, { x: 26, y: 60, kind: 'gate' }, { x: 26, y: 60, secs: -1 }];
  check('a place, a size or a kind that makes no sense is refused', wrong.every((d) => el.check(d).length === 1) && !el.check({ x: 26, y: 60, kind: 'target', r: 2 }).length);

  const many = [[26, 8], [16, 50], [26, 62], [36, 50], [22, 76]].map(([x, y], i) => ({ id: 'p' + i, x, y, on: i % 2 === 0, kind: i % 2 ? 'target' : 'post', r: 0.9 + 0.3 * i, once: i < 3 }));
  rest(check, { bench, run }, { popups: [{ id: 'p', x: 26, y: 58, on: true }] }, [26, 58, 2, 3]);
  soak(check, { bench, run }, { popups: many }, [26, 58, 16], (ph, i) => { if (i % 15 === 0) ph.setPart('p' + Math.floor(5 * ph.rand()), ph.rand() < 0.6, { secs: ph.rand() < 0.5 ? 0.4 : 0 }); });
}
