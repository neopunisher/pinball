import { rest } from './captives.mjs';
import { anew, anySize, goodAdvice, heard, soak } from './discs.mjs';

export const example = { needles: [{ id: 'n', x: 26, y: 62 }] };

export default async function needles(check, { bench, run }) {
  const table = (o = {}, seed = 1) => { const w = bench({ needles: [{ id: 'n', x: 26, y: 62, ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('n') }; };
  const told = (w, phase) => w.log.filter((l) => l.n === 'needle' && l.phase === phase);
  const left = [22.6, 52, 0, 230]; // from below at the left paddle
  const right = [29.4, 52, 0, 230];
  {
    const w = table({ jitter: 0 });
    run(w.ph, 1);
    const b = w.ph.spawnBall(...left);
    run(w.ph, 0.3);
    const there = w.it.lean;
    w.ph.removeBall(b);
    run(w.ph, 6);
    check('a hit on the left paddle sends the needle to the right, and it creeps back', there > 0.2 && Math.abs(w.it.lean) < 0.1 && told(w, 'hit').length === 1 && told(w, 'hit')[0].paddle === 'left', `to ${there.toFixed(2)}, then ${w.it.lean.toFixed(2)}`);
    const m = table({ jitter: 0 });
    run(m.ph, 1);
    m.ph.spawnBall(...right);
    run(m.ph, 0.3);
    check('and one on the right paddle as far to the left', Math.abs(m.it.lean + there) < 0.03, m.it.lean.toFixed(2));
  }
  {
    const w = table();
    let n = 0;
    for (; n < 8 && !w.it.side; n++) { const b = w.ph.spawnBall(...left); run(w.ph, 0.35); w.ph.removeBall(b); }
    const at = w.ph.time;
    check('two to four hits in a row decide it, for that side', w.it.side === 'right' && n >= 2 && n <= 4 && told(w, 'call').length === 1 && told(w, 'call')[0].side === 'right' && !!told(w, 'call')[0].ball, `${n} hits`);
    w.ph.spawnBall(...right);
    run(w.ph, 0.3);
    check('decided it stands fast, whatever hits it', w.it.side === 'right' && w.it.lean === 1);
    run(w.ph, 12);
    const free = told(w, 'free')[0];
    check('and after its rest it is let go and swings back', !!free && Math.abs(free.t - at - 2.5) < 0.5 && Math.abs(w.it.lean) < 0.35 && told(w, 'call').length === 1, `after ${(free?.t - at).toFixed(1)} s`);
  }
  {
    const w = table({ jitter: 3 });
    let far = 0;
    let moved = 0;
    let was = 0;
    run(w.ph, 60, () => { far = Math.max(far, Math.abs(w.it.lean)); moved += Math.abs(w.it.lean - was); was = w.it.lean; });
    check('left alone it trembles, but decides nothing and tells nothing', far < 0.6 && moved > 1 && !w.log.some((l) => l.n === 'needle'), `up to ${far.toFixed(2)}`);
  }
  {
    const w = table({ jitter: 0 });
    w.ph.setPart('n', true, { home: -0.6 });
    run(w.ph, 12);
    const lean = w.it.lean;
    w.ph.setPart('n', true, { to: 'left' });
    run(w.ph, 0.1);
    const called = told(w, 'call');
    w.ph.setPart('n', true, { free: true });
    run(w.ph, 0.1);
    check('the rules let it lean, decide it and let it go, which pays nothing', lean < -0.35 && lean > -0.65 && called.length === 1 && !called[0].ball && told(w, 'free').length === 1 && w.it.el.score.needle({ ...called[0], def: {} }) === 0, lean.toFixed(2));
    w.ph.fresh();
    run(w.ph, 20);
    check('with a new ball it stands in the middle again', Math.abs(w.it.lean) < 0.05, w.it.lean.toFixed(2));
    w.ph.setPart('n', false);
    w.ph.spawnBall(...left);
    run(w.ph, 0.3);
    check('switched off it swings loosely and counts nothing', Math.abs(w.it.lean) > 0.1 && !told(w, 'hit').length);
  }
  {
    // angular momentum about the pin
    let worst = 0;
    let most = 0;
    for (let k = 0; k < 60; k++) {
      const w = table({ drag: 2, jitter: 0, pull: 0 }, k + 1);
      const b = w.ph.spawnBall(20.5 + 0.18 * k, 52, 0, 260);
      const spin = () => w.it.w * 150 + (b.x - 26) * b.vy - (b.y - 62) * b.vx;
      const energy = () => 0.5 * 150 * w.it.w ** 2 + 0.5 * (b.vx ** 2 + b.vy ** 2) + 0.2 * (b.ux ** 2 + b.uy ** 2);
      for (let i = 0; i < 60; i++) {
        const [s0, w0, e0] = [spin(), w.it.w, energy()];
        w.ph.substep(w.ph.h);
        if (Math.abs(w.it.w - w0) < 0.2 || Math.abs(w.it.a) > w.it.cfg.span - 0.01) continue;
        worst = Math.max(worst, Math.abs(spin() - s0) / 1500);
        most = Math.max(most, energy() / e0);
      }
    }
    check('what turning a ball gives the needle it loses itself', worst < 0.12, `${(100 * worst).toFixed(0)}% of a hit off at most`);
    check('and nobody gains anything by it', most < 1.03, most.toFixed(3));
  }
  {
    const w = table();
    const b = w.ph.spawnBall(22.6, 52, 0, 300);
    b.z = 5.4; b.vz = 60;
    run(w.ph, 0.12);
    check('a ball in the air flies over it', b.y > 66 && !told(w, 'hit').length);
  }
  anySize(check, { bench, run }, example, left, 0.3, (w) => w.log.some((l) => l.n === 'needle' && l.phase === 'hit'));
  const { it, ph } = table();
  const L = ph.layout;
  const bad = [{ y: undefined }, { len: 20 }, { home: 3 }, { span: 0.1 }, { y: 104 }, { angle: 0.4 }, { x: 8 }];
  const said = bad.map((d) => it.el.check({ id: 'n', x: 26, y: 62, ...d }, L));
  check('one that reaches off the table, lies level, would jam a ball or has odd numbers is refused', said.every((e) => e.length === 1) && !it.el.check({ id: 'n', x: 26, y: 62 }, L).length, said.at(-1)[0]);
  goodAdvice(check, 'needles', [[{ len: 20 }, 'len', 'len must be between'], [{ rest: 60 }, 'rest', 'rest must be between']]);
  const m = Number(/leave ([\d.]+) cm/.exec(said.at(-1)[0])?.[1]);
  check('and it says how much room it needs', m > 3.3 && m < 3.6, `${m} cm`);
  anew(check, { bench }, 'needles', { x: 26, y: 62 });
  heard(check, it.el, [['needle', { phase: 'hit', speed: 200, lean: 0.2 }], ['needle', { phase: 'cross', side: 'left' }], ['needle', { phase: 'cross', side: 'right' }], ['needle', { phase: 'call', side: 'left' }], ['needle', { phase: 'call', side: 'right' }], ['needle', { phase: 'free', side: 'left' }]]);
  {
    // three balls at once at the narrowest place that is allowed
    let longest = 0;
    for (let k = 0; k < 40; k++) {
      const room = 5.5 + 0.13 + 2.7 + 0.72;
      const w = bench({ needles: [{ id: 'n', x: 26, y: 60 }], walls: [{ id: 'a', mat: 'wood', pts: [[26 - room, 48], [26 - room, 74]] }, { id: 'b', mat: 'wood', pts: [[26 + room, 48], [26 + room, 74]] }] }, { seed: k + 1 });
      for (const x of [20, 24.5, 30]) w.ph.spawnBall(x + 0.02 * k, 71 + x / 20, 0, -20);
      if (k % 2) w.ph.setPart('n', true, { to: k % 4 === 1 ? 'left' : 'right' });
      run(w.ph, 14, () => w.ph.balls.some((b) => b.y > 50));
      longest = Math.max(longest, w.ph.time);
    }
    check('three balls in the narrowest channel that is allowed all come through', longest < 10, `${longest.toFixed(1)} s at most`);
  }
  rest(check, { bench, run }, example, [26, 62, 6, 8]);
  soak(check, { bench, run }, { needles: [{ id: 'n', x: 26, y: 66 }, { id: 'o', x: 13, y: 46, len: 5, arm: 3.8 }] });
  {
    // a hit that decides it, many times over: how often the third side wins
    const calls = (third, n) => {
      const w = table({ third, jitter: 0, rest: 0.5 }, 11);
      const el = w.it;
      for (let i = 0; i < n; i++) { Object.assign(el, { side: null, a: (i % 2 ? 1 : -1) * el.cfg.span, w: 0, by: { m: 1 }, homing: false, touchT: w.ph.time }); run(w.ph, 1 / 60); el.side = null; }
      return told(w, 'call').map((l) => l.side);
    };
    const [none, all, few] = [calls(0, 60), calls(1, 60), calls(0.01, 6000)];
    const share = few.filter((s) => s === 'middle').length / few.length;
    check('the third side wins as often as it says: never, always, one time in a hundred', none.length > 50 && !none.includes('middle') && all.length > 50 && all.every((s) => s === 'middle') && few.length > 5000 && share > 0.006 && share < 0.014, `${none.length}, ${all.length}, ${(100 * share).toFixed(2)}% of ${few.length}`);
  }
}
