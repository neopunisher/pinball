import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/lasers.js';
import { anew, heard, soak } from './discs.mjs';

export const example = {
  walls: [{ id: 'mirror', mat: 'mirror', pts: [[42, 88], [47, 81]] }],
  lasers: [
    { id: 'red', x: 3, y: 60, angleDeg: 20, sweepDeg: 14, sec: 5, color: '#ff2a3a', aims: [{ id: 'ruby', x: 20, y: 90 }] },
    { id: 'green', x: 49, y: 50, angleDeg: 160, color: '#3aff6a', aims: [{ id: 'emerald', x: 10, y: 40 }] },
  ],
};

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const deg = (r) => (r * 180) / Math.PI;
export default async function lasers(check, { bench, run }) {
  const at = (more = {}, parts = {}) => bench({ lasers: [{ id: 'l', x: 10, y: 60, angleDeg: 0, ...more }], physics: LEVEL, ...parts });
  const beam = (w) => { run(w.ph, 0.05); return w.ph.parts.get('l').path; };
  const box = [{ id: 'right', mat: 'wood', pts: [[45, 30], [45, 95]] }];
  {
    const p = beam(at({}, { walls: box }));
    const far = beam(at({ range: 20 }, { walls: box }));
    check('the beam ends on the first wall, or where it is out of breath', p.length === 2 && Math.abs(p[1][0] - 45) < 1e-9 && Math.abs(p[1][1] - 60) < 1e-9 && Math.abs(far[1][0] - 30) < 1e-9, JSON.stringify(p));
  }
  {
    // the ball is a mirror: hit `off` cm beside its middle, the beam turns by 180° - 2 asin(off / r)
    let worst = 0;
    for (const off of [-1.1, -0.5, 0.3, 0.9]) {
      const w = at({}, { walls: box });
      w.ph.spawnBall(30, 60 - off);
      const p = beam(w);
      const got = deg(Math.atan2(p[2][1] - p[1][1], p[2][0] - p[1][0]));
      const want = Math.sign(off) * (180 - 2 * deg(Math.asin(Math.abs(off) / 1.35)));
      worst = Math.max(worst, Math.abs(((got - want + 540) % 360) - 180));
    }
    check('the ball throws it back like the round mirror that it is', worst < 0.01, `at most ${worst.toFixed(4)}° off`);
  }
  {
    // glass is a lens: `off` cm beside its middle the beam is bent by 2 (asin(off / r) - asin(off / (1.5 r))), towards the middle
    let worst = 0;
    const told = [];
    for (const [of, index] of [['glass', 1.5], ['ice', 1.31], ['bubble', 1]]) {
      for (const off of [-1.1, -0.5, 0, 0.9]) {
        const w = at({}, { walls: box });
        w.ph.spawnBall(30, 60 - off).of = of;
        const p = beam(w);
        const [a, b] = p.slice(-2);
        const s = Math.abs(off) / 1.35;
        const want = -Math.sign(off) * 2 * deg(Math.asin(s) - Math.asin(s / index));
        worst = Math.max(worst, Math.abs(deg(Math.atan2(b[1] - a[1], b[0] - a[0])) - want), Math.abs(b[0] - 45), Math.abs(Math.hypot(p[2][0] - 30, p[2][1] - 60 + off) - 1.35));
        told.push(w.log.filter((e) => e.n === 'laser').map((e) => e.phase).join());
      }
    }
    check('a ball of glass, ice or a bubble bends it like a lens, and lets it through', worst < 0.001 && told.every((t) => t === 'cut'), `at most ${worst.toExponential(0)} off`);
  }
  {
    const w = at({}, { walls: [...box, { id: 'm', mat: 'mirror', pts: [[30, 50], [40, 70]] }] });
    const p = beam(w);
    const got = deg(Math.atan2(p[2][1] - p[1][1], p[2][0] - p[1][0]));
    check('so does a wall that is a mirror', p.length === 3 && Math.abs(got - (2 * deg(Math.atan2(20, 10)))) < 0.01, `${got.toFixed(2)}°`);
    const b = w.ph.spawnBall(20, 60);
    b.z = 8;
    b.vz = 0;
    run(w.ph, 0.02);
    check('a ball that flies over it does not cut it', !w.count('laser'));
  }
  {
    // steered by the ball: at 45° beside its middle it goes straight up, to the crystal
    const w = at({ aims: [{ id: 'gem', x: 30.95, y: 84, points: 700 }] }, { walls: box });
    const b = w.ph.spawnBall(31.9, 60 - 1.35 * Math.SQRT1_2);
    run(w.ph, 1);
    const hits = w.log.filter((e) => e.n === 'laser' && e.phase === 'hit');
    check('with the ball the player can steer it to a crystal, which counts once', hits.length === 1 && hits[0].aim === 'gem' && hits[0].ball === b && w.ph.time - w.ph.parts.get('l').lit.get('gem') < 0.05 && part.score.laser(hits[0]) === 700, `${hits.length} hits`);
    b.y = 40;
    run(w.ph, 1);
    b.y = 60 - 1.35 * Math.SQRT1_2;
    run(w.ph, 0.1);
    check('and again when it has been dark for a while', w.log.filter((e) => e.n === 'laser').map((e) => e.phase).join() === 'hit,cut,clear,hit,cut', w.log.filter((e) => e.n === 'laser').map((e) => e.phase).join());
  }
  {
    const w = at({ angleDeg: 90, sweepDeg: 30, sec: 2 });
    let [lo, hi] = [999, -999];
    run(w.ph, 4, () => { const a = deg(w.ph.parts.get('l').a); lo = Math.min(lo, a); hi = Math.max(hi, a); });
    check('it sweeps as far as it was told', Math.abs(lo - 60) < 0.5 && Math.abs(hi - 120) < 0.5, `${lo.toFixed(1)}° to ${hi.toFixed(1)}°`);
    w.ph.setPart('l', false);
    run(w.ph, 0.05);
    w.ph.spawnBall(10, 70);
    run(w.ph, 0.1);
    check('off, it is dark', w.ph.parts.get('l').path.length === 1 && !w.count('laser'));
  }
  {
    const w = at({ angleDeg: 170, aims: [{ id: 'gem', x: 26, y: 76 }] });
    const l = w.ph.parts.get('l');
    const after = (how, sec = 0.7) => { w.ph.setPart('l', true, how); run(w.ph, sec); return ((deg(l.a) % 360) + 360) % 360; };
    const half = after({ angle: -170 }, 0.3);
    run(w.ph, 0.4);
    const there = after({});
    w.ph.setPart('l', true, { turn: 30 });
    const twice = after({ turn: 30 });
    const gem = after({ to: 'gem' });
    check('it turns where the rules want it, the shorter way round', Math.abs(half - 180) < 1.5 && Math.abs(there - 190) < 0.01 && Math.abs(twice - 250) < 0.01 && Math.abs(gem - 45) < 0.01 && w.count('laser') === 1 && Math.abs(after({ to: [10, 90] }) - 90) < 0.01, [half, there, twice, gem].map((a) => a.toFixed(1)).join('°, ') + '°');
    w.ph.fresh();
    run(w.ph, 0.05);
    check('and with a new ball it points again where the table says', Math.abs(deg(l.a) - 170) < 0.01, `${deg(l.a).toFixed(1)}°`);
  }
  {
    const w = at({ aims: [{ id: 'gem', x: 26, y: 70 }] });
    const b = w.ph.spawnBall(26, 80, 0, -200);
    run(w.ph, 0.1);
    check('a crystal is solid', b.y > 72, `the ball is at ${b.y.toFixed(1)}`);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 50, ...d }, L).length;
    check('it tells its author what would not work', !wrong({}) && wrong({ aims: [{ x: 1, y: 2 }] }) && wrong({ range: 1 }) && wrong({ sec: 0 }) && wrong({ x: null }));
  }
  heard(check, part, [['laser', { phase: 'cut' }], ['laser', { phase: 'hit' }]]);
  anew(check, { bench }, 'lasers', { x: 26, y: 60 });
  soak(check, { bench, run }, example);
}
