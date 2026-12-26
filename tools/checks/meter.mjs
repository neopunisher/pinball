// How well a device keeps up (src/render/meter.js): what the meter makes of pictures that come on time, late, or not at all.
import { Meter, grade } from '../../src/render/meter.js';
import { FEW, MANY } from '../../src/render/quality.js';

/** A meter that has seen `sec` seconds of pictures. ms: how long each took, or a function of its number that says so. */
function watch(ms, sec = 20, work = () => [0, 0, 0, 0]) {
  const m = new Meter();
  m.frame(0); // the first one has none before it
  for (let i = 0, t = 0; t < sec; i++) {
    const took = typeof ms === 'function' ? ms(i) : ms;
    t += took / 1000;
    m.frame(took / 1000, ...work(i));
  }
  return m;
}
const near = (a, b, by) => Math.abs(a - b) <= by;

export default function meter(check) {
  // ---- pictures that come as they should, and those that do not -------------------------------------------------------------
  const fine = watch(1000 / 60).report();
  check('a device that keeps up: 60 pictures a second, none late, smooth', near(fine.fps, 60, 0.1) && near(fine.ms, 16.7, 0.3) && near(fine.p99, 16.7, 0.3) && fine.late === 0 && fine.hitches === 0 && fine.grade === 'smooth' && fine.secs === 20, JSON.stringify(fine));

  const half = watch(1000 / 30).report();
  check('a device that draws every other picture: 30 a second, all late, jerky', near(half.fps, 30, 0.1) && half.late === 100 && half.grade === 'jerky' && half.hitches === 0, JSON.stringify(half));

  const tenth = watch((i) => (i % 10 === 9 ? 33.3 : 16.7)).report();
  check('one picture in ten late: uneven, and the slow ones tell what a late one takes', tenth.grade === 'uneven' && near(tenth.late, 10, 0.2) && near(tenth.ms, 16.7, 0.3) && near(tenth.p95, 33.3, 0.3) && near(tenth.fps, 54.5, 0.5), JSON.stringify(tenth));

  const jolt = watch((i) => (i === 300 ? 250 : 16.7)).report();
  check('one long halt is counted and is the worst, and the rest stays smooth', jolt.hitches === 1 && jolt.worst === 250 && jolt.grade === 'smooth' && near(jolt.ms, 16.7, 0.3) && jolt.p99 < 20, JSON.stringify(jolt));

  check('the word goes by the marks the game itself steps down by', grade(0) === 'smooth' && grade(FEW) === 'smooth' && grade(FEW + 0.001) === 'uneven' && grade(MANY) === 'uneven' && grade(MANY + 0.001) === 'jerky', `${FEW} ${MANY}`);

  // ---- what does not count ---------------------------------------------------------------------------------------------------
  {
    const m = watch(1000 / 60, 12);
    const { n } = m.gaps;
    m.frame(30); // the tab was somewhere else for half a minute
    m.skip(); // the table stood still
    m.frame(0.4);
    const after = m.gaps.n;
    m.frame(1 / 60);
    const r = m.report();
    check('a picture after a pause, or after nobody was looking, is no slow picture', after === n && m.gaps.n === n + 1 && r.hitches === 0 && r.worst < 20, `${n} pictures, ${after} after the pause, then ${m.gaps.n}; worst ${r.worst} ms`);
  }
  {
    const m = watch(1000 / 60, 9);
    const early = m.report();
    const all = m.report(0);
    m.clear();
    const none = m.report(0);
    m.frame(1 / 60); // it goes on from the picture before: nothing stood still
    check('it says nothing before it has seen ten seconds, and begins anew once it has told', early === null && all?.secs === 9 && none === null && m.gaps.n === 1, `after 9 s: ${JSON.stringify(early)}; asked for all: ${all?.secs} s; after clear(): ${JSON.stringify(none)}, then ${m.gaps.n} picture`);
  }

  // ---- what a picture cost -----------------------------------------------------------------------------------------------------
  const busy = watch(1000 / 60, 20, (i) => (i % 20 === 19 ? [9, 6, 300, 90000] : [2, 3, 200, 50000])).report();
  check('what the page needed for a picture, and what it told the graphics card', near(busy.step_ms, 2.35, 0.01) && near(busy.draw_ms, 3.15, 0.01) && near(busy.cpu_p95, 5.25, 0.3) && busy.calls === 205 && busy.tris === 52000, JSON.stringify(busy));

  const screens = [30, 60, 75, 90, 120, 144, 240].map((hz) => [hz, watch(1000 / hz, 11).report().hz]);
  const slowed = watch((i) => (i % 3 ? 25 : 1000 / 120), 11).report().hz; // it keeps up with a fast screen only now and then
  check('the screen is guessed from the quickest pictures', screens.every(([hz, got]) => hz === got) && slowed === 120, `${screens.map(([hz, got]) => `${hz}: ${got}`).join(', ')}; one in three on time at 120: ${slowed}`);

  const r = watch(1000 / 60).report();
  const odd = Object.entries(r).filter(([k, v]) => (k === 'grade' ? typeof v !== 'string' : !Number.isFinite(v)));
  check('every value is a number or a word, and there are few enough to leave room for the device', !odd.length && Object.keys(r).length <= 16, `${Object.keys(r).length} values${odd.length ? ', not so: ' + odd.map(([k]) => k).join(', ') : ''}`);
}
