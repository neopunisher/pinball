import { headlessGame } from '../../sim-lib.mjs';
import { pocket, rest, soak } from './captives.mjs';

export const example = {
  standups: [{ id: 'go', a: [23, 48], b: [29, 48] }],
  reels: [{ id: 'reels', x: 26, y: 62, spunBy: ['go'] }],
};

/** A ball that stays where it is, so that somebody is playing. */
export function sitter(ph) {
  const b = ph.spawnBall(5, 100);
  b.held = { def: { id: 'nobody' }, el: {} };
  return b;
}

export default async function reels(check, { bench, run }) {
  const table = (o = {}, opts) => { const w = bench({ standups: example.standups, reels: [{ id: 'r', x: 26, y: 70, spunBy: ['go'], ...o }] }, opts); return { ...w, it: w.ph.parts.get('r') }; };
  const hit = (w) => w.ph.emit('standup', { id: 'go', x: 26, y: 48 });
  const names = (w) => w.log.filter((l) => l.n.startsWith?.('reels') || /^reels/.test(l.n)).map((l) => l.n.slice(6));
  const until = (w, name, sec = 12) => { const n = w.count(name); run(w.ph, sec, () => w.count(name) === n); return w.count(name) > n; };
  const shows = (w) => w.it.drums.map((d) => w.it.cfg.faces[Math.round(d.a) % w.it.cfg.faces.length]);

  {
    const w = table({ win: 0, reach: 0 });
    sitter(w.ph);
    const b = w.ph.spawnBall(26, 40, 0, 200);
    run(w.ph, 0.3);
    const spun = w.count('reels:spin') === 1;
    w.ph.removeBall(b);
    run(w.ph, 4);
    const stops = w.log.filter((l) => l.n === 'reels:stop');
    check('a ball that hits its target spins it, and the drums stop one after the other', spun && stops.map((s) => s.reel).join('') === '012' && stops[1].t - stops[0].t > 0.3 && stops[2].t - stops[1].t > 0.3, stops.map((s) => s.t.toFixed(2)).join(', '));
    check('they lie still on the pictures they told', w.it.drums.every((d) => d.still && d.v === 0 && Number.isInteger(d.a)) && shows(w).join() === stops.map((s) => s.face).join() && new Set(shows(w).slice(0, 2)).size === 2, shows(w).join(' '));
  }
  {
    const w = table({ win: 0, reach: 0 });
    sitter(w.ph);
    let most = 0;
    let past = 0;
    let first = 0;
    hit(w);
    run(w.ph, 3, () => {
      const [d] = w.it.drums;
      if (!first && d.v) first = d.v;
      most = Math.max(most, d.v);
      if (d.caught) past = Math.max(past, d.a - d.legs[0].to);
    });
    check('a drum has weight: it goes back a little, runs up, and rocks when the detent catches it', first < 0 && most > 12 && past > 0.03 && past < 0.3, `${most.toFixed(1)} pictures/s, ${past.toFixed(2)} of one too far`);
  }
  {
    // the odds, over many spins, each seed the same again
    const spin = (o, seed, n) => {
      const w = table(o, { seed });
      sitter(w.ph);
      for (let i = 0; i < n; i++) { hit(w); run(w.ph, 14, () => !w.it.run && !w.it.queue ? i < 0 : true); w.it.rest = 0; }
      return w;
    };
    const w = spin({ win: 0.12, reach: 0.25, mercy: 1000 }, 3, 1200);
    const [wins, misses, reach] = ['reels:win', 'reels:miss', 'reels:reach'].map((n) => w.count(n));
    const [p, q] = [wins / 1200, (reach - wins) / misses];
    check('it wins and keeps you waiting as often as it says', wins + misses === 1200 && Math.abs(p - 0.12) < 0.03 && Math.abs(q - 0.25) < 0.04, `${(100 * p).toFixed(1)}% wins, a reach in ${(100 * q).toFixed(1)}% of the others`);
    let wrong = 0;
    let three = [];
    let two = [];
    for (const l of w.log) {
      if (l.n === 'reels:stop') three.push(l.face);
      if (l.n === 'reels:reach') two = [l.face];
      if (l.n !== 'reels:win' && l.n !== 'reels:miss') continue;
      const alike = new Set(three).size === 1;
      if (three.length !== 3 || alike !== (l.n === 'reels:win') || (alike && l.face !== three[0]) || (three[0] === three[1]) !== (two[0] === three[0]) || (l.n === 'reels:miss' && l.reach !== (three[0] === three[1]))) wrong++;
      three = [];
      two = [];
    }
    check('what the drums show is what it says, every time', !wrong, `${wrong} wrong`);
    const line = (v) => v.log.filter((l) => l.n === 'reels:stop').map((l) => l.face).join();
    check('the same seed gives the same game', line(spin({}, 7, 30)) === line(spin({}, 7, 30)) && line(spin({}, 7, 30)) !== line(spin({}, 8, 30)));
    const m = spin({ win: 0, reach: 0, mercy: 4 }, 5, 15);
    check('after so many misses the next one wins', m.log.filter((l) => /win|miss/.test(l.n)).map((l) => (l.n === 'reels:win' ? 'W' : '.')).join('') === '....W....W....W');
    const f = table({ win: 0 });
    sitter(f.ph);
    f.ph.setPart('r', true, { win: 1, spin: 1 });
    const fever = until(f, 'reels:win');
    f.ph.setPart('r', true);
    run(f.ph, 3);
    f.ph.setPart('r', true, { spin: 1 });
    run(f.ph, 7);
    check('the rules can spin it and raise its odds, and put them back', fever && f.count('reels:win') === 1 && f.count('reels:miss') === 1);
  }
  {
    // the four ways a third drum can end a reach
    const ways = {};
    for (let seed = 1; seed < 60 && Object.keys(ways).length < 4; seed++) {
      const w = table({ win: 0.5, reach: 1 }, { seed });
      sitter(w.ph);
      hit(w);
      const d = w.it.drums[2];
      const path = [];
      run(w.ph, 14, () => { if (w.it.run?.stopped === 2 && d.legs) path.push([w.ph.time, d.a, Math.abs(d.v)]); return !w.it.run || !!w.it.run && w.count('reels:win') + w.count('reels:miss') === 0; });
      const end = d.a;
      const win = w.count('reels:win') === 1;
      const top = Math.max(...path.map((q) => q[1]));
      const slow = path.filter((q) => q[2] < 3.1);
      ways[`${win ? 'wins' : 'misses'} ${top - end > 0.4 ? 'falling back' : 'going on'}`] = { sec: slow.at(-1)[0] - slow[0][0], face: Number.isInteger(end) };
    }
    const all = Object.entries(ways);
    check('with two alike the third creeps: it stops there, falls back onto it, slips past or falls short', all.length === 4 && all.every(([, v]) => v.sec > 1.5 && v.sec < 6 && v.face), all.map(([k, v]) => `${k} ${v.sec.toFixed(1)} s`).join(', '));
  }
  {
    const w = table({ win: 0, reach: 0 });
    sitter(w.ph);
    for (let i = 0; i < 9; i++) { hit(w); run(w.ph, 0.15); }
    const waiting = w.it.queue;
    run(w.ph, 30);
    // spins 2 and 3 have others behind them; how long a drum looks for its picture is chance, so over many games
    const long = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 20; seed++) {
      const v = table({ win: 0, reach: 0 }, { seed });
      sitter(v.ph);
      for (let i = 0; i < 9; i++) { hit(v); run(v.ph, 0.15); }
      run(v.ph, 25);
      const at = (n) => v.log.filter((l) => l.n === n).map((l) => l.t);
      at('reels:miss').forEach((t, i) => { long[i] += (t - at('reels:spin')[i]) / 20; });
    }
    check('four spins can wait, and those before them are shorter', waiting === 4 && w.count('reels:miss') === 5 && Math.max(long[1], long[2]) < 0.75 * Math.min(long[3], long[4]), long.map((s) => `${s.toFixed(1)} s`).join(', '));
    const e = table({ win: 0 });
    sitter(e.ph);
    hit(e); hit(e);
    e.ph.emit('impact', { id: 'go' }); e.ph.emit('ramp', { id: 'go', phase: 'enter' });
    check('one hit is one spin, a mere bounce or a ball on its way in is none', e.it.queue === 1);
  }
  {
    const w = table({ win: 1 });
    const b = sitter(w.ph);
    hit(w);
    run(w.ph, 1);
    w.ph.removeBall(b);
    run(w.ph, 10);
    const waits = w.count('reels:win') === 0 && w.it.drums.every((d) => d.still);
    sitter(w.ph);
    run(w.ph, 0.1);
    check('a win that comes too late is paid with the next ball', waits && w.count('reels:win') === 1);
    const o = table({ win: 1 });
    sitter(o.ph);
    hit(o);
    run(o.ph, 1);
    o.ph.setPart('r', false);
    hit(o);
    run(o.ph, 6);
    check('switched off, the drums come to rest and nothing counts', o.it.drums.every((d) => d.still && Number.isInteger(d.a)) && !o.count('reels:win') && !o.it.queue);
  }
  {
    // a win of the reels as the goal of a chapter, in a real game
    const g = await headlessGame('classic', { change: (m) => {
      m.layout.reels = [{ id: 'r', x: 26, y: 62, angle: 4.712, win: 1, prizes: Object.fromEntries(['7', 'star', 'moon', 'heart', 'bolt', 'crown', 'sun', 'flake'].map((k) => [k, 12345])) }];
      m.rules = { shots: { go: { on: 'bumper' }, three: { on: 'reels:win', id: 'r' } }, story: { start: 'go', chapters: [{ id: 'luck', name: 'LUCK', time: 60, goals: [{ shot: 'three' }], onStart: [{ part: 'r', spin: 1 }] }] } };
    } });
    const seen = [];
    g.bus.on('chapter', (e) => seen.push(e.phase));
    g.bus.on('score', (e) => { if (e.points === 12345) seen.push('paid'); });
    g.game.start();
    g.tick(0.5);
    for (const b of [...g.physics.balls]) g.physics.removeBall(b);
    sitter(g.physics);
    Object.assign(g.game.state, { mode: 'play', launched: true });
    g.bus.emit('bumper', { id: 'x', def: {} });
    g.tick(9);
    check('a chapter can spin it, and ask for a win', seen.join(' ') === 'start paid complete', seen.join(' '));
  }
  {
    const w = table();
    const { x, y } = w.it.def;
    const drop = (z, vx, vy) => { const b = w.ph.spawnBall(x, y + 5, vx, vy); b.z = z; run(w.ph, 3, () => b.y > y - 6); return b; };
    const over = drop(9, 0, 0);
    check('a ball that lands on it rolls off', over.y < y - 5 || !over.alive);
    const flat = table({ lie: true });
    const free = bench({ standups: example.standups });
    const [p, q] = [flat.ph, free.ph].map((ph) => { const c = ph.spawnBall(24, 84, 20, -120); run(ph, 0.6); return c; });
    check('sunk into the playfield it is no obstacle at all', p.x === q.x && p.y === q.y && p.y < 60);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const good = { id: 'z', x: 26, y: 70, angle: 4.712 };
  const wrong = [{ x: undefined }, { w: 5 }, { faces: ['7', '7', 'star', 'moon', 'sun'] }, { faces: ['a'] }, { win: 2 }, { spunBy: ['nobody'] }, { spunBy: ['z'] }, { y: 105, angle: 4.712 }, { lie: true, x: 4 }, { mercy: 0 }];
  check('what cannot work is refused', wrong.every((d) => it.el.check({ ...good, ...d }, L).length >= 1) && !it.el.check(good, L).length, wrong.map((d) => it.el.check({ ...good, ...d }, L).length).join(' '));
  pocket(check, { bench, run }, 'reels', { id: 'r', x: 26, y: 60 }, 7.6);
  rest(check, { bench, run }, { reels: [{ id: 'r', x: 26, y: 60 }] }, [26, 63.4, 6, 5]);
  soak(check, { bench, run }, { reels: [{ id: 'r', x: 26, y: 55, win: 0.4 }, { id: 's', x: 12, y: 74, w: 9, angleDeg: 300 }, { id: 't', x: 40, y: 76, lie: true }] }, [26, 60, 14], (p, i) => { if (i % 100 === 0) p.setPart('rst'[Math.floor(3 * p.rand())], p.rand() < 0.8, { spin: 1 }); });
}
