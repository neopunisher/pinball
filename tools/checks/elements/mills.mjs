import { rest, soak } from './captives.mjs';

export const example = { mills: [{ id: 'm', x: 26, y: 58, len: 3.8 }, { id: 'six', x: 14, y: 76, blades: 6, len: 3.4 }, { id: 'three', x: 38, y: 76, blades: 3, len: 4.2, motor: 3 }] };

export default async function mills(check, { bench, run }) {
  const table = (o = {}, seed = 1) => { const w = bench({ mills: [{ id: 'm', x: 26, y: 60, ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('m') }; };
  const told = (w, n) => w.log.filter((l) => l.n === n);
  {
    const w = table();
    const b = w.ph.spawnBall(29, 54, 0, 250); // at the end of the blade that points right
    run(w.ph, 0.1);
    const fast = Math.abs(w.it.w);
    w.ph.removeBall(b);
    run(w.ph, 2);
    const later = Math.abs(w.it.w);
    run(w.ph, 12);
    const hits = told(w, 'mill:hit');
    check('a hard hit at the end of a blade leaves it whirring for seconds, and it does stop', fast > 12 && later > 4 && w.it.w === 0 && hits.length === 1 && w.it.a > Math.PI, `${fast.toFixed(0)} rad/s at once, ${later.toFixed(0)} after 2 s`);
    const turns = told(w, 'mill').reduce((n, e) => n + e.turns, 0);
    const real = (w.it.a - Math.PI / 2) / (Math.PI / 2);
    check('every quarter turn counts once, however fast', Math.abs(turns - real) < 1.01, `${turns} told, ${real.toFixed(1)} turned`);
    check('no more than fifteen of them are told in a second', told(w, 'mill').every((e, i, l) => !i || e.t - l[i - 1].t > 0.065));
    check('the score is by the quarter turn', w.it.el.score.mill({ turns: 3, def: w.it.def }) === 150);
  }
  {
    // angular momentum about the pin, with gravity, friction with the wood and the bearing left aside
    let worst = 0;
    for (let k = 0; k < 40; k++) {
      const w = table({ drag: 0.05 }, k);
      const b = w.ph.spawnBall(26 + 4 - 0.2 * k, 53.2, 0, 260);
      const spin = () => w.it.w * 14 + (b.x - 26) * b.vy - (b.y - 60) * b.vx;
      let before = 0;
      for (let i = 0; i < 40; i++) {
        before = spin();
        const w0 = w.it.w;
        w.ph.substep(w.ph.h);
        const off = Math.hypot(b.x - 26, b.y - 60);
        if (Math.abs(w.it.w - w0) > 1 && off > 2.4) worst = Math.max(worst, Math.abs(spin() - before) / 1000);
      }
    }
    check('what turning the ball gives the wheel it loses itself', worst < 0.12, `${(100 * worst).toFixed(0)}% of a hit off at most`);
  }
  {
    const w = table({ motor: 6 });
    run(w.ph, 1);
    const speed = w.it.w;
    const b = w.ph.spawnBall(26 + 2.2, 65.5);
    let fast = 0;
    run(w.ph, 1.5, () => { fast = Math.max(fast, Math.hypot(b.vx, b.vy)); });
    check('with a motor it turns by itself, counts nothing for that and throws balls about', Math.abs(speed - 6) < 0.1 && !told(w, 'mill').length && fast > 35, `${fast.toFixed(0)} cm/s`);
    w.ph.setPart('m', true, { turn: -1 });
    run(w.ph, 1);
    const back = w.it.w;
    w.ph.setPart('m', true, { motor: 2 });
    run(w.ph, 6);
    const slow = w.it.w;
    w.ph.setPart('m', false);
    run(w.ph, 10);
    check('the rules turn it round, set its speed and stop it', Math.abs(back + 6) < 0.3 && Math.abs(slow - 2) < 0.1 && w.it.w === 0, `${back.toFixed(1)}, ${slow.toFixed(1)}`);
  }
  {
    // a slow ball from above comes through, left and right about as often, and turns it on its way
    let left = 0;
    let turned = 0;
    let longest = 0;
    for (let k = 0; k < 200; k++) {
      const w = table({}, k + 1);
      w.it.a = k * 0.031;
      const from = w.it.a;
      const b = w.ph.spawnBall(26 + 3 * (w.ph.rand() - 0.5), 70, 0, -30);
      run(w.ph, 6, () => b.y > 54);
      longest = Math.max(longest, w.ph.time);
      if (b.x < 26) left++;
      if (Math.abs(w.it.a - from) > 0.3) turned++;
    }
    check('a slow ball from above is handed on, to either side, and never stays', longest < 4 && left > 60 && left < 140 && turned > 150, `${left} of 200 left, ${turned} turned it, ${longest.toFixed(1)} s at most`);
  }
  {
    const w = table();
    w.ph.setPart('m', false);
    w.ph.spawnBall(29, 54, 0, 250);
    run(w.ph, 1);
    check('switched off it swings loosely and counts nothing', Math.abs(w.it.w) > 2 && !told(w, 'mill').length && !told(w, 'mill:hit').length);
    const over = table();
    const b = over.ph.spawnBall(26, 50, 0, 300);
    b.z = 5.5; b.vz = 60;
    run(over.ph, 0.12);
    check('a ball in the air flies over it', b.y > 66 && !over.it.w);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const bad = [{ y: 3 }, { x: 26, y: 60, blades: 9 }, { x: 26, y: 60, len: 1 }, { x: 26, y: 60, motor: 90 }, { x: 2, y: 60 }, { x: 26, y: 106 }, { x: 5.5, y: 60 }];
  const said = bad.map((d) => it.el.check({ id: 'm', ...d }, L));
  check('one that would jam a ball at a wall, has no room or odd numbers is refused', said.every((e) => e.length === 1) && !it.el.check({ id: 'm', x: 26, y: 60 }, L).length, said.at(-1)[0]);
  const m = Number(/([\d.]+) cm or more/.exec(said.at(-1)[0])?.[1]);
  check('and at the distance it asks for it is accepted', !it.el.check({ id: 'm', x: m, y: 60 }, L).length && it.el.check({ id: 'm', x: m - 0.2, y: 60 }, L).length === 1, `${m} cm`);
  {
    // two balls at the narrowest place that is allowed, on both sides
    let longest = 0;
    for (let k = 0; k < 40; k++) {
      const w = bench({ mills: [{ id: 'm', x: 12, y: 60, blades: 3 + (k % 4) }], walls: [{ id: 'a', mat: 'wood', pts: [[5, 50], [5, 72]] }, { id: 'b', mat: 'wood', pts: [[19, 50], [19, 72]] }] }, { seed: k });
      w.ph.parts.get('m').a = k * 0.05;
      for (const x of [7, 17, 12]) w.ph.spawnBall(x, 67 + x / 10, 0, -20);
      run(w.ph, 12, () => w.ph.balls.some((b) => b.y > 53));
      longest = Math.max(longest, w.ph.time);
    }
    check('three balls in the narrowest channel that is allowed all come through', longest < 10, `${longest.toFixed(1)} s at most`);
  }
  rest(check, { bench, run }, { mills: [{ id: 'm', x: 26, y: 60 }] }, [26, 60.3, 4, 4]);
  rest(check, { bench, run }, { mills: [{ id: 'm', x: 26, y: 60, blades: 6, len: 5, motor: -3 }] }, [26, 60.3, 5, 5]);
  const many = [[12, 52, 4, 3.6, 0], [26, 62, 6, 4.8, 0], [40, 54, 3, 4.4, 7], [16, 76, 5, 3.2, -4], [36, 78, 4, 4, 0]].map(([x, y, blades, len, motor], i) => ({ id: 'm' + i, x, y, blades, len, motor }));
  soak(check, { bench, run }, { mills: many }, [26, 64, 18], (ph, i) => { if (i % 300 === 150) { ph.setPart('m2', i % 600 > 300, { turn: i % 900 > 400 ? 1 : -1 }); ph.setPart('m1', i % 600 < 300); } });
}
