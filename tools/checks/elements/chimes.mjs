import { keyOf } from '../../../src/core/elements/chimes.js';
import { rest, soak } from './captives.mjs';

export const example = {
  chimes: [
    { id: 'bars', a: [9, 72], b: [25, 77], notes: ['C5', 'D5', 'E5', 'G5', 'A5'], tune: [[0, 2, 4], [4, 2, 0]] },
    { id: 'bells', style: 'bells', a: [33, 74], b: [45, 70], notes: ['C5', 'E5', 'G5'] },
    { id: 'harp', style: 'strings', a: [26, 44], b: [26, 60], notes: [0, 1, 2, 3, 4, 5, 6, 7], w: 6 },
  ],
};

export default async function chimes(check, { bench, run }) {
  const table = (o = {}, opts) => { const w = bench({ chimes: [{ id: 'c', a: [16, 70], b: [36, 70], notes: ['C5', 'D5', 'E5', 'G5', 'A5'], tune: [[0, 2], [4, 2, 0]], ...o }] }, opts); return { ...w, it: w.ph.parts.get('c') }; };
  const heard = (w) => w.log.filter((l) => l.left !== undefined && l.speed !== undefined);
  /** Strike chime n once. */
  const play = (w, n) => { const c = w.it.all[n]; const b = w.ph.spawnBall(c.x, c.y - 4, 0, 200); run(w.ph, 0.08); w.ph.removeBall(b); run(w.ph, 0.1); };
  check('a note has its place on the keyboard', keyOf('A4') === 69 && keyOf('C5') === 72 && keyOf('F#5') === 78 && keyOf('Bb3') === 58);
  for (const style of ['bars', 'bells']) {
    const w = table({ style, a: [14, 70], b: [38, 70] });
    for (let n = 0; n < 5; n++) play(w, n);
    const h = heard(w);
    check(`${style}: each one struck is told once, with its number`, h.length === 5 && h.every((e) => w.it.all.findIndex((c) => Math.abs(c.x - e.x) < 0.1) === h.indexOf(e)), `${h.length} notes`);
    const b = w.ph.spawnBall(w.it.all[2].x + 0.05, 74, 0, 0);
    run(w.ph, 6, () => b.y > 60);
    check(`${style}: a ball that rolls down onto the row does not stay there`, b.y <= 60);
  }
  {
    const w = table({ style: 'strings', a: [26, 44], b: [26, 64], notes: [0, 1, 2, 3, 4, 5], tune: undefined });
    const free = bench({});
    const [p, q] = [w.ph, free.ph].map((ph) => { const b = ph.spawnBall(25, 40, 10, 260); run(ph, 0.16); return b; });
    const up = heard(w).length;
    check('strings: a ball plays the run and is not slowed by it', p.y > 65 && p.x === q.x && p.y === q.y && up === 6);
    w.ph.removeBall(p);
    const b = w.ph.spawnBall(26, 40, 0, 80);
    run(w.ph, 3, () => b.y > 38);
    const h = heard(w).slice(6).map((e) => Math.round(e.y));
    check('and back again on its way down', h.join(' ') === '44 48 52 56 60 64 64 60 56 52 48 44', h.join(' '));
    w.ph.removeBall(b);
    const beside = w.ph.spawnBall(32, 40, 0, 300);
    const over = w.ph.spawnBall(26, 40, 0, 300);
    over.z = 5;
    over.vz = 60;
    run(w.ph, 0.1);
    check('a ball beside them or over them plays nothing', heard(w).length === 18 && beside.y > 55);
  }
  {
    const w = table();
    play(w, 0);
    play(w, 3);
    play(w, 2);
    const right = heard(w).map((e) => `${e.right}:${e.left}`).join(' ');
    run(w.ph, 1.5);
    const echo = w.log.filter((l) => l.n === 'chime:echo' || (l.n === 0 || l.n === 2) && l.speed === undefined && l.left === undefined).length;
    check('right notes carry the line on, a wrong one counts for nothing', right === 'true:1 false:1 true:0', right);
    check('a line that is complete is told and played back', w.count('chime:line') === 1 && echo === 2 && !w.it.play && w.it.line === 1, `${echo} notes`);
    for (const n of [4, 2, 0]) play(w, n);
    run(w.ph, 2);
    check('the machine plays it to its end, and says so once', w.log.filter((l) => l.last).length === 1);
    check('the last line completes the tune, and it can be played again', w.count('chime:tune') === 1 && w.it.line === 0 && w.it.at === 0);
    const { score } = w.it.el;
    check('right notes, lines and the tune pay', score.chime({ item: w.it, right: true }) === 500 && score.chime({ item: w.it, right: false }) === 50 && score['chime:line']({ item: w.it, left: 1 }).points === 2500 && score['chime:tune']({ item: w.it }).points === 15000);
    w.ph.setPart('c', false);
    play(w, 0);
    const off = heard(w).at(-1);
    w.ph.setPart('c', true);
    play(w, 0);
    check('switched off they ring but do not count', off.right === false && heard(w).at(-1).right === true);
  }
  {
    const w = table();
    const c = w.it.all[1];
    const b = w.ph.spawnBall(c.x, c.y - 1.75, 0, 0);
    run(w.ph, 0.4);
    check('a ball that only leans on one plays nothing', !heard(w).length && b.y < c.y - 3);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const good = { id: 'z', a: [16, 70], b: [36, 70], notes: ['C5', 'D5', 'E5'] };
  const wrong = [{ a: undefined }, { style: 'drums' }, { notes: [] }, { notes: ['H5'] }, { tune: [[0, 3]] }, { tune: [] }, { b: [18, 70] }, { style: 'bells', b: [24, 70] }, { style: 'strings', b: [17, 70] }, { b: [60, 70] }];
  check('what cannot work is refused', wrong.every((d) => it.el.check({ ...good, ...d }, L).length >= 1) && !it.el.check(good, L).length, wrong.map((d) => it.el.check({ ...good, ...d }, L).length).join(' '));
  rest(check, { bench, run }, { chimes: [{ id: 'c', a: [16, 60], b: [36, 60], notes: [0, 1, 2, 3, 4] }] }, [26, 60, 11, 2]);
  rest(check, { bench, run }, { chimes: [{ id: 'c', style: 'bells', a: [18, 60], b: [30, 60], notes: [0, 1, 2] }] }, [24, 60, 7, 3]);
  soak(check, { bench, run }, example, [26, 66, 18], (p, i) => { if (i % 200 === 0) p.setPart(['bars', 'bells', 'harp'][Math.floor(3 * p.rand())], p.rand() < 0.7); });
}
