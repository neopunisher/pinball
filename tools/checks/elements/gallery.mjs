import { bounceOf } from '../../../src/core/physics-config.js';
import { rest, soak } from './captives.mjs';

export const example = { gallery: [{ id: 'ducks', a: [12, 62], b: [40, 62] }] };

export default async function gallery(check, { bench, run }) {
  const table = (o = {}, extra = {}) => { const w = bench({ gallery: [{ id: 'g', a: [12, 70], b: [40, 70], ...o }], ...extra }); return { ...w, it: w.ph.parts.get('g') }; };
  const hits = (w) => w.log.filter((l) => l.left != null); // (its field n, the number of the figure, hides the name of the event here)
  const LEVEL = { physics: { tiltDeg: 0.0001, rollingDrag: 0 } };

  {
    const w = table();
    const { it } = w;
    let lo = 99;
    let hi = -99;
    let fast = 0;
    let turns = 0;
    let last = 1;
    run(w.ph, 12, () => {
      lo = Math.min(lo, it.figs[0].x);
      hi = Math.max(hi, it.figs[3].x);
      fast = Math.max(fast, Math.abs(it.v));
      const way = Math.sign(it.v);
      if (way && way !== last) { turns++; last = way; }
      // they look where they are going
      if (Math.abs(it.v) > 7.9 && (it.v > 0) !== (it.yaw < 0.3)) turns = NaN;
    });
    check('the row travels from one end of the slot to the other and back, at its speed', Math.abs(lo - 13.3) < 0.1 && Math.abs(hi - 38.7) < 0.1 && Math.abs(fast - 8) < 0.01 && turns > 7, `from ${lo.toFixed(2)} to ${hi.toFixed(2)}, ${turns} turns`);
    const gap = it.figs[1].x - it.figs[0].x - 2.6;
    check('a ball fits between two of them', gap > 2 * w.ph.r && Math.abs(it.figs[3].x - it.figs[2].x - 2.6 - gap) < 1e-9, `${gap.toFixed(2)} cm`);
  }
  {
    const w = table({ points: 250 });
    const f = w.it.figs[1];
    run(w.ph, 0.5);
    const b = w.ph.spawnBall(f.x + 0.1, 67, 0, 250);
    let was = 0;
    let now = 0;
    for (let i = 0; i < 60 && !now; i++) { const v = b.vy; w.ph.substep(w.ph.h); if (f.down) { was = v; now = b.vy; } }
    const want = was * (1 - 0.25 * (1 + bounceOf(w.ph.mats.plastic, was)));
    check('a figure is light: it falls, and the ball goes on with most of its speed', f.down && Math.abs(now - want) < 4, `${was.toFixed(0)} before, ${now.toFixed(0)} cm/s after, expected ${want.toFixed(0)}`);
    let past = 0;
    for (let i = 0; i < 60 && f.up; i++) { w.ph.substep(w.ph.h); past = b.y - 70; }
    check('it lies flat by the time the ball is over it', !f.up && past < 0.5, `flat when the ball's middle was ${past.toFixed(2)} cm past the slot`);
    run(w.ph, 0.3);
    const [e] = hits(w);
    check('it is told once: which one, how many still stand, and it pays', hits(w).length === 1 && e.n === 2 && e.left === 3 && e.ball === b && e.id === 'g' && Math.abs(e.x - f.x) < 3 && w.it.el.score.gallery(e) === 250 && f.up === 0);
    // the next ball rolls through the place where it stood
    w.ph.removeBall(b);
    const { x } = f;
    const [p, q] = [w.ph, bench({}).ph].map((ph) => { const c = ph.spawnBall(x, 66, 0, 200); for (let i = 0; i < 90; i++) ph.substep(ph.h); return c; });
    check('one that lies down is out of the way', p.y > 74 && p.x === q.x && p.y === q.y);
  }
  {
    // on a level table the end of the row runs into a ball at rest
    const w = table({ count: 1, speed: 40 }, LEVEL);
    const b = w.ph.spawnBall(26, 70);
    for (let i = 0; i < 400 && !b.vx; i++) w.ph.substep(w.ph.h);
    const want = 0.25 * (1 + bounceOf(w.ph.mats.plastic, 40)) * 40;
    check('a moving figure pushes a ball the way it goes', w.it.v === 40 && Math.abs(b.vx - want) < 1 && w.it.figs[0].down, `${b.vx.toFixed(1)} cm/s, expected ${want.toFixed(1)}`);
  }
  {
    const w = table({ back: 2 });
    const f = w.it.figs[2];
    w.ph.spawnBall(f.x, 66, 0, 300);
    run(w.ph, 0.1);
    const t = hits(w)[0].t;
    let up = 0;
    run(w.ph, 3, () => { if (!up && !f.down) up = w.ph.time - t; });
    check('it stands up again after "back" seconds', Math.abs(up - 2) < 0.03 && f.up === 1, `after ${up.toFixed(2)} s`);
  }
  {
    // on a level table a ball lies in the slot where the figure wants to stand up
    const w = table({ count: 1, speed: 0.001, back: 0.5 }, LEVEL);
    const f = w.it.figs[0];
    w.ph.spawnBall(f.x, 66, 0, 300);
    run(w.ph, 0.2);
    for (const b of [...w.ph.balls]) w.ph.removeBall(b);
    const b = w.ph.spawnBall(f.x + 0.3, 70.5);
    run(w.ph, 2);
    const waits = f.down && b.vx === 0 && Math.abs(b.x - f.x - 0.3) < 0.1;
    w.ph.removeBall(b);
    run(w.ph, 0.4);
    check('but not under a ball', waits && !f.down && f.up === 1);
  }
  {
    const w = table({ points: 100 });
    for (let k = 0; k < 4; k++) {
      const f = w.it.figs[3 - k];
      w.ph.spawnBall(f.x, 66, 0, 300);
      run(w.ph, 0.12);
    }
    const all = hits(w).map((l) => `${l.n}/${l.left}`).join(' ');
    const clear = w.count('gallery:clear');
    const pay = w.it.el.score['gallery:clear'](w.log.find((l) => l.n === 'gallery:clear')).points;
    run(w.ph, 1.7);
    check('the last one clears the gallery, once, and pays for the whole row', all === '4/3 3/2 2/1 1/0' && clear === 1 && pay === 400, all);
    check('then they all stand up again together', w.it.figs.every((f) => !f.down && f.up === 1) && w.count('gallery:clear') === 1);
  }
  {
    const w = table({ back: 60 });
    w.ph.spawnBall(w.it.figs[1].x, 66, 0, 300);
    run(w.ph, 0.5);
    const { left } = hits(w)[0];
    for (const b of [...w.ph.balls]) w.ph.removeBall(b);
    w.ph.fresh();
    run(w.ph, 0.5);
    check('a new ball finds the whole row standing', left === 3 && w.it.figs.every((f) => !f.down && f.up === 1));
  }
  {
    const w = table();
    const f = w.it.figs[1];
    run(w.ph, 0.5);
    const b = w.ph.spawnBall(f.x + 0.4, 72.2, w.it.v, 0);
    run(w.ph, 2);
    check('a ball that lies down on a figure topples it instead of riding along', hits(w).length > 0 && b.y < 50);
  }
  {
    // a ball of every matter lies down on a figure that stands still, or is shot at it
    const times = {};
    const keeps = {};
    for (const of of ['star', 'steel', 'ice', 'bubble']) {
      const w = table({ count: 1, speed: 0 });
      const b = w.ph.spawnBall(26, 72.06);
      w.ph.change(b, { of }, 0);
      run(w.ph, 3, () => !hits(w).length);
      times[of] = w.ph.time;
      const s = table({ count: 1, speed: 0 });
      const c = s.ph.spawnBall(26, 60);
      s.ph.change(c, { of }, 0);
      run(s.ph, 0.02);
      Object.assign(c, { y: 67.9, vy: 150, uy: 150 });
      run(s.ph, 0.02);
      keeps[of] = c.vy / 150;
    }
    const say = (o, d) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(d)}`).join(', ');
    check('it does so for any ball, however light', Object.values(times).every((t) => t < 0.3), say(times, 2) + ' s');
    check('a heavy ball goes on as if nothing had been there, a light one is stopped', keeps.star > 0.96 && keeps.steel > 0.6 && keeps.steel < 0.75 && keeps.bubble < 0, 'left of 150 cm/s: ' + say(keeps, 2));
  }
  {
    const w = table();
    const b = w.ph.spawnBall(w.it.figs[1].x, 70);
    b.z = w.ph.r + 8;
    run(w.ph, 0.5);
    check('one that comes down on top of it does too', hits(w).length === 1 && w.it.figs[1].down);
  }
  {
    const w = table();
    run(w.ph, 1);
    w.ph.setPart('g', false);
    run(w.ph, 0.5);
    const { p } = w.it;
    const flat = w.it.figs.every((f) => f.down && f.up === 0);
    const b = w.ph.spawnBall(w.it.figs[0].x, 66, 0, 200);
    run(w.ph, 0.2);
    const past = b.y > 74;
    run(w.ph, 3);
    check('switched off they lie down, the motor rests, and nothing counts', flat && past && w.it.p === p && !w.log.some((l) => l.left != null || l.n === 'gallery:clear'));
    w.ph.setPart('g', true);
    run(w.ph, 0.5);
    const up = w.it.figs.every((f) => f.up === 1) && w.it.p !== p;
    const asleep = table({ on: false });
    run(asleep.ph, 0.5);
    check('switched on they stand up and go on; on: false starts them lying down', up && asleep.it.figs.every((f) => f.up === 0) && asleep.it.v === 0);
  }
  {
    const moving = table();
    const still = table({ speed: 0 });
    for (const w of [moving, still]) run(w.ph, 1);
    const { figs, el } = still.it;
    const mid = (figs[0].x + figs[3].x) / 2;
    check('at speed 0 they stand still in the middle of the slot, and no motor hums', Math.abs(mid - 26) < 1e-9 && still.it.v === 0 && el.hum(still.it) === 0 && el.hum(moving.it) > 0.05, `middle at ${mid.toFixed(2)}`);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const ab = { a: [12, 70], b: [40, 70] };
  const wrong = [{ x: 3 }, { ...ab, b: [20, 70] }, { ...ab, count: 0 }, { ...ab, figure: 'rabbit' }, { a: [12, 40], b: [30, 70] }, { a: [12, 70], b: [60, 70] }, { ...ab, w: 0.5 }, { ...ab, speed: -8 }, { ...ab, back: -1 }];
  check('a slot that is too short, too steep or off the table is refused', wrong.every((d) => it.el.check(d, L).length === 1) && !it.el.check(ab, L).length, wrong.map((d) => it.el.check(d, L).length).join(' '));

  const rows = [{ a: [10, 50], b: [34, 50] }, { a: [42, 64], b: [22, 72], count: 3, figure: 'bottle', w: 2, back: 3 }, { a: [12, 84], b: [34, 84], count: 1, speed: 45, figure: 'target', back: 1 }].map((d, i) => ({ id: 'g' + i, ...d }));
  rest(check, { bench, run }, { gallery: [{ id: 'g', a: [12, 60], b: [40, 60] }] }, [26, 60, 11, 2]);
  soak(check, { bench, run }, { gallery: rows }, [26, 66, 18], (ph, i) => { if (i % 90 === 0) ph.setPart('g' + Math.floor(3 * ph.rand()), ph.rand() < 0.7); });
}
