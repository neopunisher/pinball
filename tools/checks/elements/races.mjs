import { FIGURES } from '../../../src/core/elements/races.js';
import { headlessGame } from '../../sim-lib.mjs';
import { pocket, rest, soak } from './captives.mjs';
import { sitter } from './reels.mjs';

const runners = [
  { name: 'Clover', color: '#2faa5a', figure: 'horse', by: ['a'], prize: 20000 },
  { name: 'Ruby', color: '#d8262c', figure: 'tortoise', by: ['b'] },
  { name: 'Comet', color: '#2f6fd8', figure: 'rocket', by: ['c', 'a'] },
  { name: 'Rusty', color: '#8a5ad0', figure: 'snail', pace: 6 },
];
const standups = [{ id: 'a', a: [6, 46], b: [11, 46] }, { id: 'b', a: [23, 46], b: [28, 46] }, { id: 'c', a: [40, 46], b: [45, 46] }];
export const example = { standups, races: [{ id: 'derby', x: 26, y: 62, runners }] };

export default async function races(check, { bench, run }) {
  const table = (o = {}, opts) => { const w = bench({ standups, races: [{ id: 'd', x: 26, y: 70, runners, ...o }] }, opts); return { ...w, it: w.ph.parts.get('d') }; };
  const hit = (w, id) => { w.ph.emit('standup', { id, x: 0, y: 0 }); run(w.ph, 0.2); };
  const steps = (w) => w.log.filter((l) => l.n === 'race:step').map((l) => l.runner).join('');
  {
    const w = table();
    sitter(w.ph);
    const b = w.ph.spawnBall(25.5, 40, 0, 200);
    let most = 0;
    let back = 0;
    run(w.ph, 0.25);
    w.ph.removeBall(b);
    run(w.ph, 1, () => { most = Math.max(most, w.it.field[1].v); if (w.it.field[1].v < 0) back++; });
    check('a ball that hits its target moves a runner on by one step', steps(w) === '1' && w.it.field[1].s === 1 && w.it.field[1].v === 0 && most > 1.5, `at ${most.toFixed(1)} steps/s`);
    hit(w, 'a');
    check('one target can move two', steps(w) === '102');
    run(w.ph, 1);
    for (let i = 0; i < 5; i++) w.ph.emit('impact', { id: 'b' });
    check('a bounce moves nobody', steps(w) === '102');
  }
  {
    const w = table({ steps: 3 });
    sitter(w.ph);
    hit(w, 'b');
    hit(w, 'c'); hit(w, 'c');
    hit(w, 'b'); hit(w, 'b');
    run(w.ph, 1.5);
    const leads = w.log.filter((l) => l.n === 'race:lead').map((l) => l.name).join(' ');
    const [f] = w.log.filter((l) => l.n === 'race:finish');
    check('it tells who takes the lead, who wins and in which order they came in', leads === 'Comet Ruby' && f?.name === 'Ruby' && f.mine && f.places.join() === 'Ruby,Comet,Clover,Rusty' && w.count('race:win') === 1 && !w.count('race:lost'), `${leads}; ${f?.places}`);
    const pay = w.it.el.score['race:win'];
    check('the winner pays its own prize or the usual one', pay(w.log.find((l) => l.n === 'race:win')).points === 10000 && pay({ item: w.it, runner: 0, name: 'Clover' }).points === 20000);
    const n = steps(w).length;
    hit(w, 'a');
    const late = steps(w).length === n;
    run(w.ph, 4);
    check('then all are wound back, and what is hit meanwhile does not count', late && w.it.phase === 'wait' && w.it.field.every((r) => !r.s && !r.at));
    hit(w, 'a');
    check('and the next race can begin', steps(w).length === n + 2 && w.it.phase === 'run');
  }
  {
    const w = table({ steps: 5 });
    const b = sitter(w.ph);
    run(w.ph, 20);
    const waits = !steps(w);
    hit(w, 'b');
    run(w.ph, 14);
    const some = w.it.field[3].at;
    w.ph.removeBall(b);
    run(w.ph, 15);
    const still = w.it.field[3].at;
    sitter(w.ph);
    run(w.ph, 25);
    check('a rival starts with the others, rests without a ball, and can win', waits && some >= 1 && some <= 3 && still === some && w.count('race:lost') === 1 && !w.count('race:win'), `${some} steps in 14 s`);
  }
  {
    const w = table();
    sitter(w.ph);
    w.ph.setPart('d', true, { step: 'Ruby' });
    w.ph.setPart('d', true, { step: 0 });
    w.ph.setPart('d', true, { step: 'Nobody' });
    run(w.ph, 1);
    const moved = steps(w);
    w.ph.setPart('d', false);
    hit(w, 'a');
    const off = steps(w) === moved;
    w.ph.setPart('d', true);
    run(w.ph, 1);
    check('the rules can move a runner, stop the race and start it anew', moved === '10' && off && w.it.phase === 'wait' && w.it.field.every((r) => !r.s));
  }
  {
    const w = table();
    const same = (seed) => { const q = table({ steps: 6 }, { seed }); sitter(q.ph); hit(q, 'b'); run(q.ph, 30); return q.log.filter((l) => l.n === 'race:step').map((l) => l.t.toFixed(3)).join(); };
    check('the same seed gives the same race', same(4) === same(4) && same(4) !== same(5));
    const b = w.ph.spawnBall(26, 73);
    b.z = 10;
    run(w.ph, 3, () => b.y > 60);
    check('a ball that lands on the cover rolls off', b.y <= 60);
  }
  {
    // in a real game: a chapter that wants one runner to win, and no other
    const g = await headlessGame('classic', { change: (m) => {
      m.layout.races = [{ id: 'd', x: 26, y: 62, angle: 4.712, steps: 3, runners: [{ name: 'Clover', by: ['wallL'] }, { name: 'Ruby', by: ['wallL'] }] }];
      const all = (step) => Array(3).fill({ part: 'd', step });
      m.rules = { shots: { go: { on: 'bumper' }, race: { on: 'race:finish', id: 'd' }, ruby: { on: 'race:win', id: 'd', of: 'Ruby' } }, story: { start: 'go', chapters: [{ id: 'c', name: 'DERBY', time: 60, goals: [{ shot: 'ruby' }], onStart: all('Clover'), onShot: { race: all('Ruby') } }] } };
    } });
    const seen = [];
    g.bus.on('race:finish', (e) => seen.push(e.name));
    g.bus.on('chapter', (e) => seen.push(e.phase));
    g.game.start();
    g.tick(0.5);
    for (const b of [...g.physics.balls]) g.physics.removeBall(b);
    sitter(g.physics);
    Object.assign(g.game.state, { mode: 'play', launched: true });
    g.bus.emit('bumper', { id: 'x', def: {} });
    g.tick(5);
    g.physics.setPart('d', true);
    g.tick(1);
    for (let i = 0; i < 3; i++) g.physics.setPart('d', true, { step: 'Ruby' });
    g.tick(3);
    check('a chapter can ask for one runner to win', seen.join(' ') === 'start Clover Ruby complete', seen.join(' '));
  }
  const { ph, it } = table();
  const L = ph.layout;
  const good = { id: 'z', x: 26, y: 70, angle: 4.712, runners };
  const [r] = runners;
  const wrong = [{ x: undefined }, { runners: [r] }, { runners: [r, { ...r, name: '' }] }, { runners: [r, { ...r, figure: 'cow' }] }, { runners: [r, { name: 'x', by: ['nobody'] }] }, { runners: [r, { ...r, pace: 3 }] }, { runners: [{ name: 'x', pace: 3 }, { name: 'y', pace: 3 }] }, { steps: 2 }, { w: 60 }, { y: 104 }];
  check('what cannot work is refused', wrong.every((d) => it.el.check({ ...good, ...d }, L).length >= 1) && FIGURES.every((figure) => !it.el.check({ ...good, runners: [r, { ...r, figure }] }, L).length), wrong.map((d) => it.el.check({ ...good, ...d }, L).length).join(' '));
  pocket(check, { bench, run }, 'races', { id: 'd', x: 26, y: 60, w: 16, runners: [{ name: 'x', by: ['wallL'] }, { name: 'y', pace: 3 }] }, 9.6);
  rest(check, { bench, run }, { standups, races: [{ id: 'd', x: 26, y: 60, w: 18, runners }] }, [26, 64, 8, 6]);
  soak(check, { bench, run }, { standups, races: [{ id: 'd', x: 27, y: 66, w: 20, runners }, { id: 'e', x: 12, y: 30, w: 14, angleDeg: 330, runners: runners.slice(0, 2) }].slice(0, 1) }, [27, 68, 16], (p, i) => { if (i % 60 === 0) p.setPart('d', p.rand() < 0.95, { step: Math.floor(4 * p.rand()) }); });
}
