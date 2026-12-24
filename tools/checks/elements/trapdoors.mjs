import { benchLayout } from '../../sim-lib.mjs';
import part, { LIP } from '../../../src/core/elements/trapdoors.js';
import { anySize, heard, soak } from './discs.mjs';

export const example = { trapdoors: [{ id: 'd', x: 26, y: 62, w: 11, on: true, sec: 120, count: 10, text: 'FEVER' }] };

const X = 26;
const Y = 62;

export default async function trapdoors(check, { bench, run }) {
  const one = (more = {}, opts) => bench({ trapdoors: [{ id: 'd', x: X, y: Y, ...more }] }, opts);

  // --- shut it is not there
  {
    const way = (parts) => { const { ph } = bench(parts); const b = ph.spawnBall(X + 1, Y + 14, 20, -30); run(ph, 1); return [b.x, b.y, b.z, b.vx, b.vy].join(); };
    check('shut, a ball rolls over it as if it was not there', way({ trapdoors: [{ id: 'd', x: X, y: Y }] }) === way({}));
  }
  // --- open: what comes from above, from the side and how fast
  {
    const into = (dir, v, n = 40) => {
      let got = 0;
      for (let i = 0; i < n; i++) {
        const w = one({ on: true }, { seed: i + 1 });
        run(w.ph, 0.4);
        const a = (dir * Math.PI) / 180;
        const s = (dir % 180 ? 7 : 2) * (w.ph.rand() - 0.5);
        w.ph.spawnBall(X - 8 * Math.cos(a) + s * Math.sin(a), Y - 8 * Math.sin(a) + s * Math.cos(a), v * Math.cos(a), v * Math.sin(a));
        run(w.ph, 1.5, () => !w.count('trapdoor'));
        got += Math.min(1, w.count('trapdoor'));
      }
      return got / n;
    };
    const rows = [[270, 30], [270, 120], [270, 350], [0, 60]].map(([d, v]) => [d, v, into(d, v)]);
    check('open, it takes what rolls down at it, fast or slow, and what comes from the side', rows.every(([, , k]) => k > 0.95), rows.map(([d, v, k]) => `${d}° at ${v}: ${Math.round(100 * k)} %`).join(', '));
    const up = into(90, 80);
    check('its lip turns away a ball that comes from below', up < 0.1, `${Math.round(100 * up)} % get in`);
  }
  // --- count, order, the way back
  {
    const w = one({ count: 3, out: { x: 40, y: 50, angleDeg: 180, speed: 80 } });
    const it = w.ph.parts.get('d');
    w.ph.setPart('d', true);
    run(w.ph, 0.4);
    for (let i = 0; i < 3; i++) w.ph.spawnBall(X - 3 + 3 * i, Y + 6 + 2 * i, 0, 0);
    const outs = [];
    run(w.ph, 5, () => { for (const e of w.log) if (e.n === 'eject' && !outs.some((o) => o.e === e)) outs.push({ e, x: e.ball.x, y: e.ball.y, t: e.t }); return outs.length < 3; });
    const ins = w.log.filter((e) => e.n === 'trapdoor');
    check('it counts the balls that drop in', ins.map((e) => e.got).join() === '1,2,3' && w.count('trapdoor:open') === 1 && w.count('trapdoor:full') === 1 && w.count('trapdoor:shut') === 1);
    check('they come up one after another where its out says', outs.length === 3 && outs.every((o) => Math.hypot(o.x - 40, o.y - 50) < 2) && outs[1].t - outs[0].t > 0.35 && outs[2].t - outs[1].t > 0.35 && outs[2].t - ins[2].t < 2.5, outs.map((o) => o.t.toFixed(2)).join(', '));
    run(w.ph, 0.5);
    check('and it is shut again', !it.on && it.a === 0 && !it.queue.length);
    const v = one();
    v.ph.setPart('d', true, { sec: 1.5, count: 2 });
    run(v.ph, 1.3);
    const still = v.ph.parts.get('d').on;
    run(v.ph, 0.4);
    check('the rules can say for how long and how many', still && !v.ph.parts.get('d').on && v.ph.parts.get('d').count === 2);
  }
  // --- it never shuts on a ball
  {
    let bad = 0;
    for (let i = 0; i < 80; i++) {
      const w = one({ on: true }, { seed: i + 1 });
      const it = w.ph.parts.get('d');
      run(w.ph, 0.4);
      const b = w.ph.spawnBall(X + 8 * (w.ph.rand() - 0.5), Y + 1 + 3 * w.ph.rand(), 0, -60 * w.ph.rand());
      run(w.ph, 0.09 * w.ph.rand());
      w.ph.setPart('d', false);
      run(w.ph, 1, () => {
        if (!b.held && !(b.pop > 0) && b.z < 1.2 && it.a < 0.02) bad++; // shut, and a ball sticks in it
        return true;
      });
      if (b.alive && !b.held && b.z < 1.2) bad++;
    }
    check('it does not shut on a ball', !bad, `${bad}`);
    const w = one({ on: true });
    run(w.ph, 0.4);
    for (let i = 0; i < 2; i++) w.ph.spawnBall(X - 2 + 4 * i, Y + 4, 0, -40);
    run(w.ph, 2, () => w.count('trapdoor') < 2);
    w.ph.removeBall(w.ph.balls[0]);
    run(w.ph, 2);
    check('a ball that is taken away under the table is forgotten', w.ph.parts.get('d').queue.length === 0 && w.count('eject') === 1, `${w.ph.parts.get('d').queue.length} left, ${w.count('eject')} came up`);
  }

  const says = (more, re, rest = {}) => { try { benchLayout({ trapdoors: [{ id: 'd', x: X, y: Y, ...more }], ...rest }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  check('it names what is wrong with a trapdoor', says({}, null) && says({ w: 20 }, /w must/) && says({ x: 4 }, /over the edge/) && says({ out: { x: X, y: Y - 4 } }, /too near/) && says({ out: { x: 60, y: 40 } }, /off the table/) && says({ to: 'x' }, /unknown ramp/)
    && says({}, /"p" stands on it/, { posts: [{ id: 'p', x: X, y: Y - 2 - LIP, r: 0.5 }] }) && says({}, /would hit "p"/, { posts: [{ id: 'p', x: X + 2, y: Y - 6.4, r: 0.5 }] }));
  {
    const { ph } = one();
    ph.setPart('d', true);
    run(ph, 0.5);
    ph.loadParts();
    run(ph, 0.5);
    check('a new game finds it shut', !ph.parts.get('d').on);
  }
  anySize(check, { bench, run }, { trapdoors: [{ id: 'd', x: X, y: Y, on: true }] }, [X + 1, Y + 10, 0, 0], 12, (w) => w.count('trapdoor') === 1 && w.count('eject') === 1, [0.6, 1.25, 1.6]);
  heard(check, part, [['trapdoor:open', {}], ['trapdoor', { got: 1 }], ['trapdoor', { got: 9 }], ['trapdoor:full', {}], ['trapdoor:shut', {}]]);
  soak(check, { bench, run }, { trapdoors: [{ id: 'a', x: 18, y: 74, w: 12, d: 5 }, { id: 'b', x: 36, y: 58, w: 7, on: true, count: 3, out: { x: 12, y: 50, angleDeg: 60, speed: 120 } }] }, { runs: 90 });
}
