import { benchLayout } from '../../sim-lib.mjs';
import part, { FRET, floorAt } from '../../../src/core/elements/roulettes.js';
import { anySize, heard, soak } from './discs.mjs';

export const example = { roulettes: [{ id: 'r', x: 26, y: 62, r: 10, slots: [{ points: 5000, text: 'STAR', color: '#e8b23a' }, { points: 100, color: '#b3202a' }, { points: 1000, color: '#1c1d26' }, { points: 250, color: '#b3202a' }, { points: 2500, color: '#1c1d26' }, { points: 100, color: '#b3202a' }, { points: 750, color: '#1c1d26' }, { points: 250, color: '#b3202a' }] }] };

const X = 26;
const Y = 62;

export default async function roulettes(check, { bench, run }) {
  const one = (more = {}, opts) => bench({ roulettes: [{ id: 'r', x: X, y: Y, ...more }] }, opts);
  const throwIn = (w, v = 60 + 120 * w.ph.rand()) => {
    const a = 2 * Math.PI * w.ph.rand();
    const s = 4 + 3 * w.ph.rand();
    return w.ph.spawnBall(X - 11.5 * Math.cos(a) - s * Math.sin(a), Y - 11.5 * Math.sin(a) + s * Math.cos(a), v * Math.cos(a), v * Math.sin(a));
  };
  {
    const n = Array(8).fill(0);
    const secs = [];
    let knocks = 0;
    let lost = 0;
    let wrong = '';
    for (let i = 0; i < 240; i++) {
      const w = one({}, { seed: i + 1 });
      run(w.ph, 3 * w.ph.rand());
      const b = throwIn(w);
      const emit = w.ph.emit;
      w.ph.emit = (name, e) => { if (name === 'impact' && e.id === 'r') knocks++; emit(name, e); };
      let rest;
      run(w.ph, 25, () => { rest = w.log.find((e) => e.n === 'roulette' && e.phase === 'rest'); return !rest && (w.count('roulette') || Math.hypot(b.x - X, b.y - Y) < 13); });
      if (!rest) { if (w.count('roulette')) wrong ||= `run ${i}: it never came to rest`; else lost++; continue; }
      n[rest.slot]++;
      secs.push(rest.t - w.log.find((e) => e.n === 'roulette').t);
      const it = w.ph.parts.get('r');
      const seen = Math.floor(((((Math.atan2(b.y - Y, b.x - X) - it.a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / it.m.step);
      if (seen !== rest.slot || rest.points !== it.cfg.slots[seen].points) wrong ||= `run ${i}: slot ${rest.slot} reported, ${seen} seen`;
    }
    const got = n.reduce((a, b) => a + b, 0);
    const chi = n.reduce((a, k) => a + (k - got / 8) ** 2 / (got / 8), 0);
    secs.sort((a, b) => a - b);
    check('every ball that goes round in it comes to rest in a notch, and that one is reported', !wrong && got > 205, wrong || `${got} of 240, ${lost} skipped across`);
    check('it takes its time', secs[got >> 1] > 1.8 && secs[got >> 1] < 8, `half of them ${secs[got >> 1].toFixed(1)} s or more, at most ${secs.at(-1).toFixed(1)} s`);
    check('and knocks against the frets on its way', knocks / got > 3, `${(knocks / got).toFixed(1)} times`);
    check('no notch is luckier than another', chi < 20.3, `${n.join(', ')}: chi² ${chi.toFixed(1)}, 20.3 would be a chance of 1 in 200`); // 7 degrees of freedom
  }
  {
    const w = one({ out: { x: 45, y: 50, angleDeg: 200, speed: 90 } }, { seed: 5 });
    const b = throwIn(w, 90);
    const it = w.ph.parts.get('r');
    run(w.ph, 20, () => !w.count('roulette', (e) => e.phase === 'rest'));
    const rest = w.log.find((e) => e.phase === 'rest');
    run(w.ph, 0.8);
    const place = () => (Math.atan2(b.y - Y, b.x - X) - it.a - (rest.slot + 0.5) * it.m.step) / it.m.step;
    const off = place() - (2 * Math.PI / it.m.step) * Math.round((place() * it.m.step) / (2 * Math.PI));
    check('it rides along in the middle of its notch', Math.abs(off) < 0.05 && Math.abs(b.z - b.r - floorAt(it, it.m.mid, b.y - Y)) < 0.05);
    run(w.ph, 5, () => !w.count('eject'));
    check('then sinks and comes up where its out says', w.count('eject') === 1 && Math.hypot(b.x - 45, b.y - 50) < 2.5 && !it.queue.length);
    const still = one({ on: false }, { seed: 9 });
    throwIn(still, 90);
    run(still.ph, 20, () => !still.count('eject'));
    check('it works with the wheel standing still', still.count('eject') === 1 && still.ph.parts.get('r').w === 0);
  }
  // --- no ball goes through the floor, the wall or a fret, even in a crowd
  {
    let deep = 0;
    let through = 0;
    for (let i = 0; i < 40; i++) {
      const w = one({}, { seed: 300 + i });
      const it = w.ph.parts.get('r');
      for (let n = 0; n < 3; n++) throwIn(w, 40 + 250 * w.ph.rand());
      const was = new Map();
      run(w.ph, 6, () => {
        for (const b of w.ph.balls) {
          const [dx, dy] = [b.x - X, b.y - Y];
          const q = Math.hypot(dx, dy);
          if (b.held || b.z > 0.3 || q > 9.5) { was.delete(b); continue; }
          deep = Math.max(deep, floorAt(it, q, dy) + b.r - b.z, q + b.r - 10.02);
          if (b.z - b.r > floorAt(it, it.m.mid, dy) + 0.3 || q > it.m.rim - 0.3 || q < it.m.hub) { was.delete(b); continue; }
          const s = Math.floor((Math.atan2(dy, dx) - it.a) / it.m.step + 100 * it.m.n) % it.m.n;
          if (was.has(b) && was.get(b) !== s) through++;
          was.set(b, s);
        }
        return true;
      });
    }
    check('nothing goes through its floor or its wall', deep < 0.35, `at most ${deep.toFixed(2)} cm`);
    check(`and nothing through a fret, ${FRET.high} cm high: balls go over them`, through < 3, `${through} times`);
  }
  const says = (more, re, rest = {}) => { try { benchLayout({ roulettes: [{ id: 'r', x: X, y: Y, ...more }], ...rest }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  const slots = (n) => Array.from({ length: n }, (_, i) => ({ points: 100 * i }));
  check('it names what is wrong with a roulette', says({}, null) && says({ r: 11, slots: slots(12) }, null) && says({ slots: slots(12) }, /too narrow for 12 slots: r at least 10.9/) && says({ slots: slots(3) }, /6 to 12/) && says({ out: { x: X, y: Y - 11 } }, /too near/)
    && says({}, /"p" stands in it/, { posts: [{ id: 'p', x: X, y: Y, r: 0.5 }] }) && says({}, /bowl/, { bowls: [{ id: 'b', x: X, y: Y + 14 }] }));
  anySize(check, { bench, run }, { roulettes: [{ id: 'r', x: X, y: Y }] }, [X - 11, Y + 5, 90, 0], 25, (w) => w.count('roulette', (e) => e.phase === 'rest') === 1 && w.count('eject') === 1, [0.6, 1.25, 1.6]);
  heard(check, part, [['roulette', { phase: 'enter' }], ['roulette', { phase: 'rest', points: 1000 }]]);
  soak(check, { bench, run }, { roulettes: [{ id: 'a', x: 37, y: 62 }, { id: 'b', x: 14, y: 76, r: 8, speed: -3, slots: slots(6), out: { x: 10, y: 50, angleDeg: 0, speed: 90 } }] }, { runs: 90, secs: 20 });
}
