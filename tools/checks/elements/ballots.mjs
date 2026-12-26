import { rest } from './captives.mjs';
import { anew, anySize, goodAdvice, heard, soak } from './discs.mjs';

export const example = { ballots: [{ id: 'b', x: 26, y: 56, w: 26, h: 10, box: [12, 72] }] };

export default async function ballots(check, { bench, run }) {
  const table = (o = {}, seed = 1) => { const w = bench({ ballots: [{ ...example.ballots[0], ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('b') }; };
  const told = (w, phase) => w.log.filter((l) => l.n === 'ballot' && l.phase === phase);
  const all = (it) => it.sheets.filter((s) => s.at === 'lie').length === it.lying && it.sheets.filter((s) => s.at === 'fly').length === it.flying && it.sheets.filter((s) => s.at === 'fall').length === it.falling;
  {
    const w = table();
    const apart = w.it.sheets.every((a, i) => w.it.sheets.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 0.7));
    check('they lie spread over their patch, none on another', w.it.lying === 24 && apart && w.it.sheets.every((s) => Math.abs(s.x - 26) <= 13 && Math.abs(s.y - 56) <= 5));
    const b = w.ph.spawnBall(26, 48, 0, 250);
    run(w.ph, 0.08);
    const swept = told(w, 'sweep').reduce((n, e) => n + e.count, 0);
    w.ph.removeBall(b);
    run(w.ph, 3);
    check('a ball that rolls through them whirls some up, and each flies into the box', swept >= 1 && swept < 12 && w.it.inBox === swept && told(w, 'count').length === swept && w.it.lying === 24 - swept && all(w.it), `${swept} of 24`);
    const n = w.it.inBox;
    w.ph.spawnBall(12, 62, 0, 200);
    run(w.ph, 0.3);
    const cast = told(w, 'cast')[0];
    check('the ball that hits the box hands the count in, and the box begins again', cast?.count === n && w.it.inBox < n && w.it.el.score.ballot({ ...cast, def: {} }) === 100 * n);
    run(w.ph, 0.5);
  }
  {
    const w = table({ pack: 10 });
    const score = (n) => w.it.el.score.ballot({ phase: 'cast', count: n, def: { pack: 10, points: 100 } });
    check('the longer you wait, the more each is worth', score(10) === 1000 && score(20) === 3000 && score(25) === 4500);
    const slow = table();
    slow.ph.spawnBall(26, 56, 0, 0).vy = -8;
    slow.ph.cfg.tiltDeg = 0;
    run(slow.ph, 0.03);
    check('a ball that hardly moves lifts none', !told(slow, 'sweep').length);
    const air = table();
    const b = air.ph.spawnBall(26, 48, 0, 250);
    b.z = 5; b.vz = 40;
    run(air.ph, 0.08);
    check('nor does one that flies over them', b.y > 62 && !told(air, 'sweep').length);
  }
  {
    // sweep the whole table clean
    const w = table({ again: 4 });
    for (let k = 0; k < 40 && w.it.lying; k++) { const b = w.ph.spawnBall(13 + (k % 27), 48, 0, 260); run(w.ph, 0.12); w.ph.removeBall(b); }
    run(w.ph, 3);
    const done = told(w, 'all').length;
    const packs = told(w, 'pack').map((e) => e.count);
    const counted = w.it.counted;
    run(w.ph, 6);
    check('when the last is in they say so, once, and after a while new ones rain down', done === 1 && counted === 24 && packs.join() === '1,2' && told(w, 'pour').length === 1 && told(w, 'pour')[0].count === 24 && w.it.lying === 24 && all(w.it), `${counted} counted, packs ${packs}`);
    check('none is lost and none too many', w.it.sheets.length === 24);
    w.ph.fresh();
    check('a new ball begins with an empty box', w.it.inBox === 0 && w.it.counted === 0);
  }
  {
    const w = table({ on: false });
    check('switched off there are none', w.it.lying === 0);
    w.ph.setPart('b', true, { pour: 9 });
    run(w.ph, 3);
    const nine = w.it.lying;
    w.ph.setPart('b', true, { pour: 99 });
    run(w.ph, 3);
    check('the rules let so many rain down, and no more than there are', nine === 9 && w.it.lying === 24 && told(w, 'pour').map((e) => e.count).join() === '9,15');
    w.ph.setPart('b', false);
    const b = w.ph.spawnBall(26, 48, 0, 250);
    run(w.ph, 0.1);
    check('and sweep them away', w.it.lying === 0 && all(w.it) && !told(w, 'sweep').length && !!b);
  }
  {
    const L = { lamps: [{ id: 'l', x: 26, y: 56, size: 1 }], posts: [{ id: 'p', x: 20, y: 57, r: 0.5, mat: 'rubber' }] };
    const w = bench({ ...example, ...L });
    const { sheets } = w.ph.parts.get('b');
    check('none lies on a lamp or under a post', sheets.length === 24 && sheets.every((s) => Math.hypot(s.x - 26, s.y - 56) > 1.5 && Math.hypot(s.x - 20, s.y - 57) > 1.5));
    const two = [bench(example, { seed: 3 }), bench(example, { seed: 3 })].map((q) => { q.ph.spawnBall(26, 48, 20, 250); run(q.ph, 1); return JSON.stringify(q.ph.parts.get('b').sheets); });
    check('the same shot whirls them up the same way', two[0] === two[1]);
  }
  anySize(check, { bench, run }, example, [26, 48, 0, 250], 0.1, (w) => w.log.some((l) => l.n === 'ballot' && l.phase === 'sweep'));
  const { it, ph } = table();
  const bad = [{ x: undefined }, { box: undefined }, { count: 500 }, { count: 7.5 }, { box: [80, 70] }, { box: [3.5, 70] }];
  const said = bad.map((d) => it.el.check({ ...example.ballots[0], ...d }, ph.layout));
  check('a box that would jam a ball, stands off the table, or odd numbers are refused', said.every((e) => e.length === 1) && !it.el.check(it.def, ph.layout).length, said.at(-1)[0]);
  const m = Number(/leave ([\d.]+) cm/.exec(said.at(-1)[0])?.[1]);
  check('and at the distance it asks for it is accepted', !it.el.check({ ...example.ballots[0], box: [m, 60] }, ph.layout).length, `${m} cm`);
  goodAdvice(check, 'ballots', [[{ box: [12, 70], count: 99 }, 'count', 'count must be between'], [{ box: [12, 70], r: 9 }, 'r', 'r must be between']]);
  anew(check, { bench }, 'ballots', example.ballots[0]);
  heard(check, it.el, [['ballot', { phase: 'sweep', count: 3 }], ['ballot', { phase: 'count', count: 5 }], ['ballot', { phase: 'pack', count: 2 }], ['ballot', { phase: 'pour', count: 20 }], ['ballot', { phase: 'cast', count: 20 }], ['ballot', { phase: 'box' }]]);
  rest(check, { bench, run }, example, [12, 72, 5, 5]);
  soak(check, { bench, run }, { ballots: [{ ...example.ballots[0], again: 2 }] });
}
