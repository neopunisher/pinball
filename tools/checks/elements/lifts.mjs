import { soak } from './captives.mjs';

export const example = { lifts: [{ id: 'l', x: 18, y: 58, angleDeg: 90 }, { id: 'mill', x: 38, y: 64, angleDeg: 100, style: 'mill', seats: 7, r: 5.6 }] };

export default async function lifts(check, { bench, run }) {
  const table = (o = {}, more = {}, seed = 1) => { const w = bench({ lifts: [{ id: 'l', x: 26, y: 60, ...o }], ...more }, { seed }); return { ...w, it: w.ph.parts.get('l') }; };
  const told = (w, phase) => w.log.filter((l) => l.n === 'lift' && l.phase === phase);
  {
    const w = table();
    const b = w.ph.spawnBall(26.4, 49, 0, 180);
    let top = 0;
    let jump = 0;
    let late = 0;
    let last = { ...b };
    let highest = 0;
    run(w.ph, 0.05);
    for (let i = 0; i < 600 * 6; i++) {
      last = { x: b.x, y: b.y, z: b.z };
      w.ph.substep(w.ph.h);
      jump = Math.max(jump, Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z));
      highest = Math.max(highest, b.z);
      if (b.held && !late) late = w.ph.time;
      if (Math.abs(b.y - 60) < 0.2 && b.z > 8) top = b.z;
    }
    check('it takes the ball up, over the top and down on the other side', told(w, 'in').length === 1 && told(w, 'top').length === 1 && told(w, 'out').length === 1 && top > 8.3 && highest + b.r < 11, `${highest.toFixed(1)} cm at the top, ${(told(w, 'out')[0]?.t - late).toFixed(1)} s from mouth to chute`);
    check('nothing jumps: the ball never moves further in a step than it would by rolling', jump < 0.45, `${(jump * 600).toFixed(0)} cm/s at most`);
    check('it leaves the lift behind', Math.hypot(b.x - 26, b.y - 60) > 6 || !b.alive);
    check('it pays when it lets a ball go', w.it.el.score.lift(told(w, 'out')[0]).points === 1000 && !w.it.el.score.lift(told(w, 'in')[0]));
  }
  {
    // from everywhere in front of it, at every speed
    let taken = 0;
    let n = 0;
    for (const v of [60, 150, 300, 500]) for (const lean of [-0.25, -0.1, 0, 0.1, 0.25]) {
      const w = table({}, {}, n + 1);
      w.ph.spawnBall(26 - 10 * Math.tan(lean), 43.4, v * Math.sin(lean) , v * Math.cos(lean));
      run(w.ph, 3);
      n++;
      if (told(w, 'in').length) taken++;
    }
    check('it takes balls slow and fast, a little from the side too', taken >= 15, `${taken} of ${n}`);
  }
  {
    const w = table({ waits: true });
    run(w.ph, 4);
    const still = w.it.w;
    for (const k of [0, 1, 2]) { w.ph.spawnBall(26, 49, 0, 200); run(w.ph, 1.1); }
    const most = Math.max(...w.log.filter((l) => l.n === 'lift').map((l) => l.count));
    run(w.ph, 8);
    check('told to wait it turns only while a ball is in, and it takes several at once, one in each gondola', still === 0 && most >= 2 && told(w, 'out').length === 3 && w.it.w === 0 && !w.it.queue.length, `${most} at once`);
  }
  {
    const w = table();
    w.ph.setPart('l', false);
    run(w.ph, 3);
    const stopped = w.it.w;
    const b = w.ph.spawnBall(26, 50, 0, 200);
    run(w.ph, 3);
    const shut = !w.log.some((l) => l.n === 'lift') && (!b.alive || b.y < 50);
    w.ph.setPart('l', true);
    run(w.ph, 0.3);
    w.ph.spawnBall(26, 50, 0, 200);
    run(w.ph, 1.2);
    w.ph.setPart('l', false);
    run(w.ph, 6);
    check('off, its mouth is closed, but whoever is in it is still taken over', stopped === 0 && shut && told(w, 'out').length === 1 && !w.it.queue.length && w.it.w === 0);
  }
  {
    const w = table({ to: 'rail' }, { ramps: [{ id: 'rail', path: [[26, 64.7, 4], [26, 70, 3.8], [40, 74, 3.6], [44, 60, 3.4]], styles: [[0, 'wire']] }] });
    const b = w.ph.spawnBall(26, 49, 0, 180);
    let jump = 0;
    let rode = false;
    run(w.ph, 0.02);
    for (let i = 0; i < 600 * 8 && b.alive; i++) { const { x, y, z } = b; w.ph.substep(w.ph.h); jump = Math.max(jump, Math.hypot(b.x - x, b.y - y, b.z - z)); rode ||= !!b.ride; }
    check('it can put the ball onto a ramp, without a jump', rode && jump < 0.6 && w.log.some((l) => l.n === 'ramp' && l.phase === 'exit'), `${jump.toFixed(2)} cm in a step at most`);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const say = (d, more = {}) => it.el.check({ id: 'l', x: 26, y: 60, ...d }, { ...L, ...more });
  const wall = (...pts) => ({ walls: [...L.walls, { id: 'w', pts }] });
  const said = [say({ x: 'a' }), say({ r: 9 }), say({ seats: 7, r: 4.6 }), say({ style: 'tower' }), say({ x: 2 }), say({}, wall([26, 55], [26, 65])), say({}, wall([20, 49], [32, 50])), say({}, wall([20, 70], [32, 71])), say({ to: 'nowhere' }), say({ x: 4.6 })];
  check('one that has no room, no way in or out, or would wedge a ball is refused', said.every((e) => e.length === 1) && !say({}).length, said.map((e) => e.length).join(' ') + ': ' + said.at(-1)[0]);
  const fork = { ramps: [{ id: 'r', path: [[26, 60, 4], [26, 80, 3]] }] };
  const [, x, y, z] = /\[([\d.]+), ([\d.]+), ([\d.]+)\]/.exec(say({ to: 'r' }, fork)[0]) || [];
  check('it says where a ramp has to begin, and is right', z === '4' && !say({ to: 'r' }, { ramps: [{ id: 'r', path: [[+x, +y, 4], [26, 80, 3]] }] }).length, `${x}, ${y}, ${z}`);
  const many = [[13, 56, 90], [28, 66, 60], [40, 56, 270], [16, 80, 0]].map(([x, y, angleDeg], i) => ({ id: 'l' + i, x, y, angleDeg, waits: i === 1, seats: 4 + i, r: 5.6, speed: 0.8 + 0.7 * i }));
  soak(check, { bench, run }, { lifts: many }, [26, 66, 18], (ph, i) => { if (i % 200 === 100) ph.setPart('l' + ((i / 100) % 4 | 0), i % 400 > 200); });
}
