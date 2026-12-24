import { corners, pocket, rest, soak } from './captives.mjs';

export const example = { varis: [{ id: 'v', x: 26, y: 58 }] };

export default async function varis(check, { bench, run }) {
  const table = (o = {}) => bench({ varis: [{ id: 'v', x: 26, y: 60, ...o }] });
  /** A straight hit on the face, and where the arm got to. */
  const hit = (speed, o = {}, off = 0) => {
    const w = table(o);
    const it = w.ph.parts.get('v');
    const b = w.ph.spawnBall(it.def.x - it.tx * (1.34 + speed / 600) + off, it.def.y - it.ty * (1.34 + speed / 600), it.tx * speed, it.ty * speed);
    let far = 0;
    let first = 0;
    for (let i = 0; i < 600; i++) {
      w.ph.substep(w.ph.h);
      far = Math.max(far, it.p);
      if (!first) first = it.v;
    }
    return { ...w, it, b, far, first };
  };

  const fair = hit(200);
  const e = 0.55 / (1 + 0.3 * 2);
  check('the arm has mass: it takes its share of the blow', Math.abs(fair.first - (200 * (1 + e)) / 1.5) < 6, `${fair.first.toFixed(0)} cm/s, expected ${((200 * (1 + e)) / 1.5).toFixed(0)}`);
  const all = hit(280);
  const short = hit(262);
  check('a straight hit at 280 cm/s goes all the way, a little less does not', all.it.p === 6 && all.count('vari:full') === 1 && short.it.n === 4 && !short.count('vari:full'), `262 cm/s: ${short.far.toFixed(2)} of 6 cm`);
  // the slowest hit that reaches each notch: the harder, the further, by about the same step each time
  const need = [];
  for (let v = 40; v <= 300; v += 4) { const { n } = hit(v).it; while (need.length < n) need.push(v); }
  const steps = need.map((v, i) => v - (need[i - 1] ?? 0));
  check('the harder the hit, the further it goes, one notch after another', need.length === 5 && Math.min(...steps) > 35 && Math.max(...steps) < 85, `notches from ${need.join(', ')} cm/s`);

  const told = fair.log.filter((l) => l.n === 'vari');
  check('it stops at the last notch it reached and stays there', fair.far > fair.it.p && fair.it.p === fair.it.n * 1.2 && fair.it.v === 0 && fair.it.n === 3, `pushed to ${fair.far.toFixed(2)}, held at ${fair.it.p.toFixed(2)} cm`);
  check('one hit is told once, with its notch and its ball', told.length === 1 && told[0].notch === 3 && told[0].of === 5 && told[0].ball === fair.b && fair.count('vari:click') === 3);
  check('it pays what the notch says', fair.it.el.score.vari({ ...told[0], item: fair.it }) === 1000 && fair.it.el.score.vari({ notch: 5, item: fair.it }) === 10000);
  {
    let fastest = 0;
    let t = 0;
    run(fair.ph, 1.5, () => { fastest = Math.max(fastest, -fair.it.v); if (!t && !fair.it.n && !fair.it.p) t = fair.ph.time; });
    check('after a moment it goes back to the front, damped', t > 1.25 && t < 1.55 && fair.count('vari:reset') === 1 && fastest <= 45, `after ${t.toFixed(2)} s`);
  }
  {
    const { ph, it, count, log } = hit(100);
    const from = it.n;
    ph.spawnBall(26, 55, 0, 100);
    run(ph, 0.4);
    const same = count('vari');
    for (const b of [...ph.balls]) ph.removeBall(b);
    ph.spawnBall(26, 55, 0, 330);
    run(ph, 0.4);
    check('the next hit pushes it on from there, and pays only for getting further', from === 1 && it.n === 5 && count('vari') === same + 1 && log.filter((l) => l.n === 'vari').every((l, i, a) => !i || l.notch > a[i - 1].notch), log.filter((l) => l.n === 'vari').map((l) => l.notch).join(' then '));
  }
  {
    // level: a ball that lies in the lane stays there until the arm comes back
    const { ph, it, b: first } = hit(290, { angleDeg: 0 });
    ph.removeBall(first);
    const b = ph.spawnBall(29, 60);
    run(ph, 0.3);
    const lay = it.n === 5 && b.x > 28 && Math.hypot(b.vx, b.vy) < 10;
    let fastest = 0;
    run(ph, 1.5, () => { if (b.y > 56) fastest = Math.max(fastest, Math.hypot(b.vx, b.vy)); });
    check('on its way back it sweeps a ball out of the lane, gently', lay && b.x < 25 && it.p === 0 && fastest < 110, `left at up to ${fastest.toFixed(0)} cm/s`);
  }
  {
    // released from the last notch, and hit again somewhere on its way back
    const again = (speed, wait) => {
      const w = hit(290);
      for (const b of [...w.ph.balls]) w.ph.removeBall(b);
      run(w.ph, 2, () => !w.it.back);
      run(w.ph, wait);
      w.ph.spawnBall(26, 60 + w.it.p - 1.8, 0, speed);
      for (let i = 0; i < 60 && w.it.back; i++) w.ph.substep(w.ph.h);
      const caught = w.it.n;
      run(w.ph, 0.3);
      return { caught, held: w.it.n, rests: !w.it.back && w.it.p === w.it.n * w.it.gap, more: w.count('vari') - 1 };
    };
    const all = [60, 300].flatMap((v) => [0.02, 0.035, 0.05, 0.065].map((t) => again(v, t)));
    check('hit on its way back, it is caught where it is, and pays only if it gets further from there', all.every((a) => a.rests && a.held > 0 && a.more === (a.held > a.caught ? 1 : 0)) && all.some((a) => !a.more) && all.at(-1).held === 5, all.map((a) => `${a.caught} to ${a.held}`).join(', '));
    // caught in front of the first notch there is nothing to hold it, but it still says that it is back
    const w = hit(100);
    for (const b of [...w.ph.balls]) w.ph.removeBall(b);
    for (let i = 0; i < 1200 && !(w.it.back && w.it.p < 0.8); i++) w.ph.substep(w.ph.h);
    w.ph.spawnBall(26, 60 + w.it.p - 1.4, 0, 60);
    for (let i = 0; i < 6; i++) w.ph.substep(w.ph.h);
    const stopped = !w.it.back && w.it.p > 0;
    for (const b of [...w.ph.balls]) w.ph.removeBall(b);
    run(w.ph, 0.5);
    check('it says so whenever it is back at the front', stopped && w.it.p === 0 && w.count('vari:reset') === 1);
  }
  {
    const w = hit(500, { notches: Array.from({ length: 12 }, (_, i) => i + 1) });
    check('a hard hit clicks past every notch, in order', w.log.filter((l) => l.n === 'vari:click').map((l) => l.notch).join(' ') === '1 2 3 4 5 6 7 8 9 10 11 12');
  }
  {
    // a lane that runs a little down the table: the ball that pushed the arm rolls after it and leans on it
    let longest = 0;
    for (const angleDeg of [-11, -4, 184, 191]) {
      const w = hit(230, { angleDeg });
      const deep = w.it.n > 0 && Math.hypot(w.b.x - 26, w.b.y - 60) < 6;
      run(w.ph, 6, () => w.b.y > 50);
      longest = Math.max(longest, deep ? w.ph.time : Infinity);
    }
    check('a ball that leans on it does not keep it from going back', longest < 4, `the ball is out after ${longest.toFixed(1)} s at most`);
  }
  {
    const reach = (of) => {
      const { ph } = table();
      const b = ph.spawnBall(26, 50);
      ph.change(b, { of }, 0);
      run(ph, 0.02);
      Object.assign(b, { y: 58.3, vy: 200, uy: 200 });
      run(ph, 0.3);
      return ph.parts.get('v').n;
    };
    const n = ['gold', 'steel', 'bubble'].map(reach);
    check('the heavier the ball, the further it goes', n.join() === '5,3,0', `gold to notch ${n[0]}, steel to ${n[1]}, a bubble to ${n[2]}, all at 200 cm/s`);
  }
  {
    let deep = 0;
    for (const off of [-1.5, -0.8, 0, 0.5, 1.5]) {
      const { ph } = table();
      const it = ph.parts.get('v');
      const b = ph.spawnBall(26 + off, 57, 0, 700);
      const c = ph.spawnBall(26 - off, 53, 0, 700);
      for (let i = 0; i < 240; i++) {
        ph.substep(ph.h);
        for (const q of [b, c]) if (Math.abs(q.x - 26) < it.lane && q.y < 68) deep = Math.max(deep, q.y + ph.r - 60 - it.p);
      }
    }
    check('two of the hardest shots at once do not get past the face', deep < 0.1, `${deep.toFixed(3)} cm into it`);
  }
  {
    const { ph } = table();
    const b = ph.spawnBall(26, 65);
    b.z = ph.r + 6;
    let on = false;
    run(ph, 3, () => { if (Math.abs(b.z - ph.r - 3.4) < 0.02) on = true; });
    const w = table();
    const c = w.ph.spawnBall(26, 64);
    run(w.ph, 3);
    check('a ball on top of the lane, or put down behind the arm, comes away', on && b.y < 40 && c.y < 40);
  }
  {
    const { ph, count } = table();
    ph.setPart('v', false);
    ph.spawnBall(26, 55, 0, 350);
    run(ph, 1);
    check('switched off it moves but pays nothing', ph.parts.get('v').p === 6 && !count('vari') && !count('vari:full'));
  }
  const { el } = fair.it;
  const L = fair.ph.layout;
  const wrong = [{ y: 3 }, { x: 26, y: 60, angle: -1.5 }, { x: 26, y: 103 }, { x: 26, y: 60, notches: [] }, { x: 26, y: 60, len: 2 }, { x: 26, y: 60, w: 1 }, { x: 26, y: 60, reset: -1 }, { x: 26, y: 60, full: 900 }];
  check('a lane that would hold a ball, leave the table or has no notches is refused', wrong.every((d) => el.check(d, L).length === 1) && !el.check({ x: 26, y: 60 }, L).length);

  pocket(check, { bench, run }, 'varis', { id: 'v', x: 7, y: 58 }, 5);
  corners(check, { bench, run }, 'varis', { id: 'v', x: 26, y: 58 });

  const lanes = [[14, 50, 90], [39, 56, 60], [22, 74, 0], [27, 88, 180]].map(([x, y, angleDeg], i) => ({ id: 'v' + i, x, y, angleDeg, w: 3 + i * 0.4, reset: i * 0.6 }));
  for (const angleDeg of [90, 0]) rest(check, { bench, run }, { varis: [{ id: 'v', x: 26, y: 58, angleDeg }] }, angleDeg ? [26, 61.5, 4, 6] : [29.5, 58, 6, 4]);
  soak(check, { bench, run }, { varis: lanes }, [26, 68, 18]);
}
