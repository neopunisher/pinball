import { rest } from './captives.mjs';
import { anew, anySize, goodAdvice, heard, honest, soak } from './discs.mjs';
import { floorAt } from '../../../src/core/elements/seesaws.js';

export const example = { seesaws: [{ id: 's', x: 26, y: 58, r: 8 }] };

export default async function seesaws(check, { bench, run }) {
  const table = (o = {}, seed = 1) => { const w = bench({ seesaws: [{ id: 's', x: 26, y: 58, r: 8, ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('s') }; };
  const told = (w) => w.log.filter((l) => l.n === 'seesaw');
  {
    const w = table();
    const from = w.it.side;
    const b = w.ph.spawnBall(30, 63, 0, -20);
    run(w.ph, 0.6);
    check('a ball that rolls onto its raised half tips it over, once', from === 'left' && w.it.side === 'right' && w.it.k > 0.9 && told(w).length === 1 && told(w)[0].ball === b, `${told(w).length} times`);
    run(w.ph, 2);
    w.ph.spawnBall(30, 63, 0, -20);
    run(w.ph, 1.5);
    check('one on the half that is down leaves it as it is', told(w).length === 1);
  }
  {
    const w = table();
    w.ph.spawnBall(30, 46, 0, 420);
    run(w.ph, 0.25);
    const shot = told(w).length;
    const m = table();
    m.ph.spawnBall(25.8, 46, 0, 420);
    run(m.ph, 0.1);
    check('a hard shot over the raised half tips it as well, one along the ridge does not', shot === 1 && !told(m).length);
    const over = table();
    const b = over.ph.spawnBall(30, 46, 0, 300);
    b.z = 6; b.vz = 40;
    run(over.ph, 0.1);
    check('and one in the air does not touch it', b.y > 66 && !told(over).length);
  }
  {
    // the slope it tells the ball is the slope it has, also while it goes over
    const { it } = table({ r: 9, angle: 1.2 });
    let worst = 0;
    let edge = 0;
    for (let i = 0; i < 400; i++) {
      const [dx, dy, k] = [9.4 * Math.sin(i * 1.7), 9.4 * Math.cos(i * 2.3), Math.sin(i)];
      const f = floorAt(it, dx, dy, k);
      const e = 1e-4;
      worst = Math.max(worst, Math.abs((floorAt(it, dx + e, dy, k).z - floorAt(it, dx - e, dy, k).z) / (2 * e) - f.sx), Math.abs((floorAt(it, dx, dy + e, k).z - floorAt(it, dx, dy - e, k).z) / (2 * e) - f.sy));
      edge = Math.max(edge, Math.abs(floorAt(it, 9 * Math.cos(i), 9 * Math.sin(i), 1).z));
    }
    check('its floor has the slope that it says, and no step at its rim', worst < 0.002 && edge < 1e-9, worst.toFixed(4));
  }
  {
    const w = table();
    w.ph.setPart('s', true, { side: 'right' });
    run(w.ph, 0.6);
    check('the rules tip it, which pays nothing', w.it.k > 0.9 && told(w).length === 1 && w.it.el.score.seesaw({ ...told(w)[0], def: {} }) === 0 && w.it.el.score.seesaw({ ball: {}, def: { points: 700 } }) === 700);
    w.ph.setPart('s', false);
    run(w.ph, 1.5);
    w.ph.spawnBall(30, 63, 0, -20);
    run(w.ph, 1);
    check('switched off it lies level and stays so', Math.abs(w.it.k) < 0.02 && told(w).length === 1, w.it.k.toFixed(3));
  }
  {
    // which way a slow ball leaves depends on the side that is down
    const out = (side) => { const w = table({ side }); const b = w.ph.spawnBall(26, 65, 0, -30); run(w.ph, 3, () => b.y > 48); return b.x - 26; };
    const [l, r] = [out('left'), out('right')];
    check('a slow ball down its middle is led to the side that is down', l < -0.8 && Math.abs(l + r) < 0.3, `${l.toFixed(1)} and ${r.toFixed(1)} cm`);
  }
  honest(check, { bench }, { seesaws: [{ id: 's', x: 26, y: 58, r: 8, weight: 5, side: 'left' }] }, { x: 26, y: 58, r: 8 });
  anySize(check, { bench, run }, example, [30, 63, 0, -20], 0.6, (w) => w.count('seesaw') === 1);
  const { it, ph } = table();
  const L = { ...ph.layout, lamps: [{ id: 'lit', x: 30, y: 60, size: 1 }] };
  const bad = [{ x: undefined }, { r: 20 }, { side: 'up' }, { x: 5 }, { lean: 0.1 }, { picture: [[1, 2]] }];
  const said = bad.map((d) => it.el.check({ id: 's', x: 26, y: 58, r: 8, ...d }, ph.layout));
  const lamp = it.el.check({ id: 's', x: 26, y: 58, r: 8 }, L);
  const post = it.el.check({ id: 's', x: 26, y: 58, r: 8 }, { ...ph.layout, posts: [{ id: 'pin', x: 24, y: 60, r: 0.4 }] });
  check('one that is off the table, too steep, has something on it or odd words is refused', said.every((e) => e.length === 1) && lamp.length === 1 && post.length === 1 && !it.el.check(it.def, ph.layout).length, [said.map((e) => e.length), lamp[0], post[0]].join(' / '));
  goodAdvice(check, 'seesaws', [[{ leanDeg: 5.9 }, 'leanDeg', 'leanDeg at most'], [{ r: 30 }, 'r', 'r must be between']]);
  anew(check, { bench }, 'seesaws', { x: 26, y: 58 });
  heard(check, it.el, [['seesaw', { side: 'left' }], ['seesaw', { side: 'right' }]]);
  for (const side of ['left', 'right']) rest(check, { bench, run }, { seesaws: [{ id: 's', x: 26, y: 58, r: 9, leanDeg: 4.5, side }] }, [26, 58, 7, 7]);
  rest(check, { bench, run }, { seesaws: [{ id: 's', x: 26, y: 58, r: 9, leanDeg: 4.5, angleDeg: 0 }] }, [26, 58, 7, 7]);
  soak(check, { bench, run }, { seesaws: [{ id: 's', x: 26, y: 58, r: 9 }, { id: 'o', x: 12, y: 78, r: 6, angleDeg: 40, weight: 0.4 }] });
  {
    const faces = [{ text: 'ONE', picture: [[0, 1], [1, -1], [-1, -1]] }, { text: 'TWO', picture: [[[0, 1], [1, 0], [0, 0]], [[0, -1], [-1, 0], [0, 0]]] }];
    const w = table({ faces });
    w.ph.setPart('s', true, { face: 1, side: 'right', won: 'left' });
    w.ph.setPart('s', true, { face: 7 });
    run(w.ph, 1);
    check('the rules turn it round to another face and tip it: that is no tip of a ball', w.it.face === 1 && w.it.won === 'left' && w.it.side === 'right' && told(w).map((l) => l.phase).join() === 'face,lean', told(w).map((l) => l.phase).join());
    const t = table({ third: 1 });
    t.ph.spawnBall(30, 63, 0, -20);
    run(t.ph, 1.5);
    const level = Math.abs(t.it.k);
    run(t.ph, 4);
    check('when the third side wins it rests dead level, and goes on after that', told(t)[0]?.phase === 'third' && level < 0.1 && Math.abs(t.it.k) > 0.9, `${level.toFixed(2)}, then ${t.it.k.toFixed(2)}`);
  }
}
