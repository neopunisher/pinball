import { benchLayout } from '../../sim-lib.mjs';
import part, { HINGE, PETAL } from '../../../src/core/elements/tulips.js';
import { anySize, heard, soak } from './discs.mjs';

export const example = { tulips: [{ id: 't', x: 18, y: 62, text: 'LUCKY' }, { id: 'u', x: 38, y: 62, on: true }] };

const X = 26;
const Y = 60;
const f2 = (n) => n.toFixed(2);

export default async function tulips(check, { bench, run }) {
  const one = (more = {}, opts) => bench({ tulips: [{ id: 't', x: X, y: Y, ...more }] }, opts);
  /** Balls that roll down at it from above, each somewhere `wide` cm around its middle. How many go in? */
  const caught = (more, wide, n = 120) => {
    let got = 0;
    for (let i = 0; i < n; i++) {
      const w = one(more, { seed: i + 1 });
      const b = w.ph.spawnBall(X + 2 * wide * (w.ph.rand() - 0.5), Y + 10, 6 * (w.ph.rand() - 0.5), -40 * w.ph.rand());
      run(w.ph, 3, () => !w.count('tulip') && b.y > Y - 6);
      if (w.count('tulip')) got++;
    }
    return got / n;
  };
  const shut = caught({}, 5.7);
  const open = caught({ on: true }, 5.7);
  check('closed, only a lucky ball gets in; open, nearly every one that comes within its reach', shut > 0.12 && shut < 0.5 && open > 0.9, `${Math.round(100 * shut)} % and ${Math.round(100 * open)} %`);
  check('a ball straight above the mouth gets in', caught({}, 0.6, 40) > 0.95);

  {
    const w = one();
    const it = w.ph.parts.get('t');
    const b = w.ph.spawnBall(X, Y + 9, 0, -30);
    run(w.ph, 2, () => !w.count('eject'));
    const [first] = w.log.filter((e) => e.n === 'tulip');
    check('the ball that gets in pops it open', first?.open === false && w.count('tulip:open') === 1 && it.on && it.petals.every((p) => p.a > it.cfg.open - 0.05));
    run(w.ph, 0.25);
    const way = Math.atan2(b.vy, b.vx);
    check('and comes out again through the shield, straight down the table', b.y < Y - HINGE - 1.5 && Math.abs(way + Math.PI / 2) < 0.12 && !b.held, `at ${f2(b.x - X)}, ${f2(b.y - Y)}`);
    run(w.ph, 0.3);
    w.ph.removeBall(b);
    w.ph.spawnBall(X + 4.5, Y + 10, 0, 0);
    run(w.ph, 3, () => w.count('eject') < 2);
    const second = w.log.filter((e) => e.n === 'tulip')[1];
    run(w.ph, 0.3);
    check('open, it takes one from the side as well, and closes', second?.open === true && !it.on && w.count('tulip:close') === 1 && it.petals.every((p) => p.a < 0.05));
    const worth = (e, def = {}) => part.score.tulip({ ...e, def }).points;
    check('an open one pays more', worth({ open: false }) === 1000 && worth({ open: true }) === 3000 && worth({ open: true }, { openPoints: 70 }) === 70);
  }
  {
    const w = one({ stays: 3, on: true });
    let n = 0;
    for (; n < 5 && w.ph.parts.get('t').on; n++) { const b = w.ph.spawnBall(X + 2, Y + 9, 0, 0); run(w.ph, 3, () => b.y > Y - 8); if (b.alive) w.ph.removeBall(b); }
    check('it can stay open for several balls', n === 3, `${n}`);
    const s = one({ sec: 2 });
    s.ph.setPart('t', true);
    run(s.ph, 1.8);
    const still = s.ph.parts.get('t').on;
    run(s.ph, 0.4);
    check('or for some seconds, and the rules open it', still && !s.ph.parts.get('t').on);
    const two = bench({ tulips: [{ id: 't', x: 14, y: Y, opens: ['v'] }, { id: 'v', x: 38, y: Y }] });
    two.ph.spawnBall(14, Y + 8, 0, 0);
    run(two.ph, 2);
    check('one opens another', two.ph.parts.get('v').on);
  }

  // --- petals: a hard blow from outside does not open them, one from inside does, and they give way instead of pinching
  {
    const blow = (x, vx) => { const w = one(); const b = w.ph.spawnBall(x, Y + 3.2, vx, 0); let most = 0; run(w.ph, 0.15, () => { most = Math.max(most, ...w.ph.parts.get('t').petals.map((p) => p.a)); return true; }); return [most, b]; };
    const [out, b] = blow(X + 9, -500);
    check('a closed petal stands firm against a blow from outside', out < 0.03 && b.x > X + HINGE + 1.3, `it opens by ${f2(out)}`);
    check('and springs aside when struck from within', blow(X, 200)[0] > 0.1, f2(blow(X, 200)[0]));
    const w = one();
    const c = w.ph.spawnBall(X + HINGE + 1.9, Y + 3.5, 0, 0);
    let fast = 0;
    run(w.ph, 0.05);
    w.ph.setPart('t', true);
    run(w.ph, 0.3, () => { fast = Math.max(fast, Math.hypot(c.vx, c.vy)); return true; });
    check('one that opens pushes a ball aside like a gentle flipper', fast > 40 && fast < 260, `${fast.toFixed(0)} cm/s`);
    let deep = 0;
    for (let i = 0; i < 60; i++) {
      const v = one({}, { seed: i + 1 });
      const r = v.ph.rand;
      for (let n = 0; n < 3; n++) v.ph.spawnBall(X + 14 * (r() - 0.5), Y + 14 * (r() - 0.3), 1200 * (r() - 0.5), 1200 * (r() - 0.5));
      let next = 0;
      run(v.ph, 1.2, () => {
        if (v.ph.time > next) { v.ph.setPart('t', r() < 0.5); next = v.ph.time + 0.1 * r(); }
        for (const o of v.ph.balls) {
          if (o.held || o.z > 1.4) continue;
          for (const p of v.ph.parts.get('t').petals) {
            const [px, py] = [Math.sin(p.a) * p.k, Math.cos(p.a)];
            const [dx, dy] = [o.x - X - p.k * HINGE, o.y - Y];
            const t = Math.max(0, Math.min(4.6, dx * px + dy * py));
            deep = Math.max(deep, o.r + PETAL.tip - Math.hypot(dx - t * px, dy - t * py));
          }
        }
        return true;
      });
    }
    check('three fast balls at once while it opens and closes: none goes through a petal', deep < 0.5, `at most ${f2(deep)} cm into one`);
  }

  const says = (more, re, rest = {}) => { try { benchLayout({ tulips: [{ id: 't', x: X, y: Y, ...more }], ...rest }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  check('it names what is wrong with a tulip', says({}, null) && says({ angleDeg: 0 }, /angleDeg must/) && says({ openDeg: 80 }, /openDeg must/) && says({ eject: { angleDeg: 90 } }, /within 30 degrees/) && says({ opens: ['x'] }, /unknown part "x"/)
    && says({ to: 'x' }, /unknown ramp/) && says({}, /"p" is too near/, { posts: [{ id: 'p', x: X + 7, y: Y + 3, r: 0.5 }] }) && says({}, /bowl/, { bowls: [{ id: 'b', x: X, y: Y - 10 }] }));
  {
    const { ph } = one();
    ph.setPart('t', true);
    run(ph, 0.5);
    ph.loadParts();
    run(ph, 0.5);
    check('a new game finds it shut', !ph.parts.get('t').on);
  }
  anySize(check, { bench, run }, { tulips: [{ id: 't', x: X, y: Y, on: true }] }, [X + 1, Y + 10, 0, 0], 12, (w) => w.count('tulip') === 1 && w.count('eject') === 1 && !w.ph.balls.some((b) => b.y > 40), [0.6, 1.25, 1.6]);
  heard(check, part, [['tulip', { open: false }], ['tulip', { open: true }], ['tulip:open', {}], ['tulip:close', {}]]);
  soak(check, { bench, run }, { tulips: [{ id: 'a', x: 15, y: 70, opens: ['b'] }, { id: 'b', x: 36, y: 72, angleDeg: 80, stays: 3, sec: 4, eject: { angleDeg: 250, speed: 140 } }, { id: 'c', x: 26, y: 50, on: true, len: 6, openDeg: 60 }] }, { runs: 90 });
}
