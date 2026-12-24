import { soak } from './captives.mjs';

export const example = { tippers: [{ id: 't', x: 18, y: 66 }, { id: 'skip', x: 38, y: 64, angleDeg: 255, count: 2, style: 'skip' }] };

export default async function tippers(check, { bench, run }) {
  const table = (o = {}, seed = 1) => { const w = bench({ tippers: [{ id: 't', x: 26, y: 66, ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('t') }; };
  const told = (w, phase) => w.log.filter((l) => l.n === 'tipper' && l.phase === phase);
  const shoot = (w, v = 260, secs = 2, x = 26) => { const b = w.ph.spawnBall(x, 48, 0, v); run(w.ph, secs); return b; };
  {
    const w = table();
    const stood = w.it.a;
    const one = shoot(w);
    const sunk = w.it.a;
    const out = w.ph.inPlay;
    shoot(w);
    const two = w.ph.inPlay;
    check('it keeps a ball out of play, and sinks a little under it', told(w, 'in').length === 2 && one.held === w.it && out === 0 && two === 0 && sunk < stood - 0.01 && w.it.a < sunk - 0.01 && !told(w, 'tip').length);
    const b = w.ph.spawnBall(26, 48, 0, 260);
    run(w.ph, 0.4);
    const stays = w.ph.inPlay;
    let jump = 0;
    let most = 0;
    for (let i = 0; i < 600 * 3; i++) {
      const was = w.ph.balls.map((o) => [o, o.x, o.y, o.z]);
      w.ph.substep(w.ph.h);
      for (const [o, x, y, z] of was) jump = Math.max(jump, Math.hypot(o.x - x, o.y - y, o.z - z));
      if (!w.it.queue.length) most = Math.max(most, w.ph.balls.filter((o) => !o.held && o.vy < 0).length);
    }
    const outs = told(w, 'out');
    check('the ball that fills it stays in play, and its weight tips it: all three come out down the table', stays === 1 && told(w, 'tip').length === 1 && outs.length === 3 && most === 3 && b.held === null, `${(outs[2]?.t - told(w, 'tip')[0]?.t).toFixed(2)} s from the first creak to the last ball`);
    check('nothing jumps on the way', jump < 0.6, `${jump.toFixed(2)} cm in a step at most`);
    run(w.ph, 3);
    check('it swings back by itself, with a knock, and takes balls again', told(w, 'back').length === 1 && w.it.state === 'fill' && Math.abs(w.it.a - stood) < 1e-6 && !!shoot(w).held);
    check('every ball that is caught pays', w.it.el.score.tipper(told(w, 'in')[0]).points === 1500 && !w.it.el.score.tipper(told(w, 'tip')[0]));
  }
  {
    const got = [40, 70, 90, 110, 140, 200, 300, 450, 600].filter((v) => { const w = table(); w.ph.spawnBall(26, 56, 0, v); run(w.ph, 2); return told(w, 'in').length; });
    check('a slow ball does not make it over the lip and rolls back, a fast one does', got[0] >= 90 && got[0] <= 140 && got.length >= 5, `from ${got[0]} cm/s at its tongue on, up to ${got.at(-1)}`);
  }
  {
    const w = table();
    shoot(w);
    w.ph.setPart('t', true, { tip: true });
    const out = w.ph.inPlay;
    run(w.ph, 2);
    check('the rules can tip it early', out === 1 && told(w, 'out').length === 1);
    const h = table();
    h.ph.setPart('t', true, { hold: true });
    for (let i = 0; i < 3; i++) shoot(h);
    const full = h.it.queue.length;
    const late = shoot(h);
    const kept = !told(h, 'tip').length && h.ph.inPlay === (late.alive ? 1 : 0) && !late.held;
    h.ph.setPart('t', true, { hold: false });
    run(h.ph, 2);
    check('or hold it shut although it is full: one more does not fit in and rolls back', full === 3 && kept && told(h, 'out').length === 3);
    const o = table();
    shoot(o, 260, 0.8);
    o.ph.setPart('t', false);
    run(o.ph, 2);
    const emptied = told(o, 'out').length;
    const b = o.ph.spawnBall(26, 48, 0, 260);
    let away = 0;
    run(o.ph, 3, () => { if (b.held?.el?.keeps) away++; });
    check('switched off it pours out what it has, and hands back whoever comes in without taking them out of play', emptied === 1 && told(o, 'out').length === 2 && !away);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const say = (d, more = {}) => it.el.check({ id: 't', x: 26, y: 66, ...d }, { ...L, ...more });
  const wall = (...pts) => ({ walls: [...L.walls, { id: 'w', pts }] });
  const said = [say({ x: null }), say({ count: 9 }), say({ style: 'gold' }), say({ angle: Math.PI / 2 }), say({ x: 1 }), say({}, wall([26, 60], [26, 70])), say({}, wall([20, 52], [32, 53])), say({ x: 4.2 })];
  check('one that pours upwards, has no room or would wedge a ball is refused', said.every((e) => e.length === 1) && !say({}).length, said.map((e) => e.length).join(' ') + ': ' + said.at(-1)[0]);
  const many = [[12, 60, 270, 2], [26, 74, 290, 3], [40, 62, 250, 4]].map(([x, y, angleDeg, count], i) => ({ id: 't' + i, x, y, angleDeg, count }));
  soak(check, { bench, run }, { tippers: many }, [26, 62, 16], (ph, i) => {
    if (i % 60 === 30) for (const it of ph.parts.values()) if (it.queue.length) ph.setPart(it.def.id, true, { tip: true }); // kept balls count as stuck otherwise
    if (i % 400 === 200) ph.setPart('t1', i % 800 > 400);
  });
}
