// How much a device is asked to draw (src/render/quality.js): which device gets what, and the steps a slow one takes.
import { Pace, TIERS, detect, ladder, samples } from '../../src/render/quality.js';

/**
 * A device that needs ms[step] for a picture at each step, watched for `sec` seconds. Where it went: the steps, in order.
 * when: is given the second of each step it took.
 */
function watch(pace, ms, sec, when = []) {
  const went = [pace.at];
  for (let t = 0; t < sec;) {
    const dt = (typeof ms === 'function' ? ms(pace.at, t) : ms[pace.at]) / 1000;
    t += dt;
    const to = pace.frame(dt);
    if (to == null) continue;
    went.push(to);
    when.push(t);
  }
  return went;
}

export default function quality(check) {
  // ---- which device gets what -----------------------------------------------------------------------------------------------
  const devices = [
    ['a computer', { card: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)' }, 'high'],
    ['a computer that tells nothing', {}, 'high'],
    ['an old laptop', { cores: 4, card: 'ANGLE (Intel, Intel(R) HD Graphics 4000, OpenGL 4.1)' }, 'mid'],
    ['an iPhone', { coarse: true, cores: 4, card: 'Apple GPU' }, 'mid'],
    ['an iPad', { coarse: true, cores: 8, card: 'Apple GPU' }, 'mid'],
    ['a new Android phone', { coarse: true, memory: 8, cores: 8, card: 'Adreno (TM) 740' }, 'mid'],
    ['an Android phone with little memory', { coarse: true, memory: 2, cores: 8, card: 'Mali-G78' }, 'low'],
    ['an Android phone with four cores', { coarse: true, memory: 4, cores: 4, card: 'Mali-G78' }, 'low'],
    ['an old Android phone', { coarse: true, memory: 4, cores: 8, card: 'Adreno (TM) 506' }, 'low'],
    ['a browser that draws without a graphics card', { card: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)' }, 'low'],
  ];
  const wrong = devices.filter(([, d, tier]) => detect(d) !== tier).map(([name, d, tier]) => `${name}: ${detect(d)}, not ${tier}`);
  check('every kind of device is given the picture it can draw', !wrong.length && detect() === 'high', wrong.join('; ') || devices.map(([name, , tier]) => `${name} ${tier}`).join(', '));

  const windows = [[1440, 900, 2, 4], [1920, 1080, 1, 4], [2560, 1440, 1, 4], [2000, 1053, 2, 2], [2560, 1440, 2, 2]]; // width, height, pixels to a point, samples
  const drawn = windows.map(([w, h, dpr]) => samples(w * h * dpr * dpr));
  check('the edges of a very large picture are smoothed with fewer samples', drawn.every((n, i) => n === windows[i][3]), windows.map(([w, h, dpr], i) => `${w}x${h}@${dpr} ${drawn[i]}`).join(', '));

  const size = (t) => [t.dpr, +t.smooth, t.texRes, t.art, t.shadow, t.mirror, t.sides[0], t.sides[1], t.glow, t.coat, t.ball[0], t.ball[1], t.board];
  const [high, mid, low] = [TIERS.high, TIERS.mid, TIERS.low].map(size);
  const more = high.map((v, i) => (v >= mid[i] && mid[i] >= low[i] ? null : i)).filter((i) => i != null);
  const named = Object.entries(TIERS).every(([k, t]) => t.name === k);
  check('a lower tier asks for less of everything, and for less memory', !more.length && named && high.some((v, i) => v > mid[i]) && mid.some((v, i) => v > low[i]),
    more.length ? `not so for value ${more.join(', ')} of [dpr, smooth, texRes, art, shadow, mirror, sides, sides, glow, coat, ball, ball, board]` : `high ${high.join(' ')}; mid ${mid.join(' ')}; low ${low.join(' ')}`);

  // ---- the steps down --------------------------------------------------------------------------------------------------------
  const steps = (l) => l.map((s) => s.dpr + (s.lean ? '*' : '')).join(' ');
  const [fine, coarse, laptop, half] = [ladder(2, 0.75), ladder(1.5, 0.75), ladder(1, 1), ladder(1.25, 1)].map(steps);
  check('the steps down get coarser one by one, and lean from the second on', fine === '2 1.5 1.25* 1* 0.75*' && coarse === '1.5 1.25 1* 0.75*' && laptop === '1' && half === '1.25 1',
    `from 2: ${fine}; from 1.5: ${coarse}; a screen of 1: ${laptop}; from 1.25, no coarser than 1: ${half} (* lean)`);

  // ---- when to take them -----------------------------------------------------------------------------------------------------
  const quick = watch(new Pace(5, 0, 0), [16, 16, 16, 16, 16], 120).join(' ');
  check('a device that keeps up is left alone', quick === '0', `steps in two minutes: ${quick}`);

  const p = new Pace(5, 0, 0);
  const helped = watch(p, [40, 28, 18, 12, 8], 15).join(' ');
  check('a slow device goes down until its pictures come in time, and no further', helped === '0 1 2' && !p.done, `40, 28, 18 ms at steps 0, 1, 2: ${helped}`);

  // a picture is shown at the screen's next refresh: one drawn in 19 ms comes as late as one drawn in 30
  const late = watch(new Pace(5, 0, 0), [33.3, 33.3, 16.7, 16.7, 16.7], 15).join(' ');
  check('it takes a second step down before it believes that the first was no help', late === '0 1 2', `33, 33, 17 ms at steps 0, 1, 2: ${late}`);

  const u = new Pace(5, 0, 0);
  const useless = watch(u, [40, 40, 40, 40, 40], 120).join(' ');
  check('steps down that are no help are taken back, and then it stays', useless === '0 1 2 0' && u.done, `always 40 ms: ${useless}`);

  const b = new Pace(3, 1, 0);
  const bottom = watch(b, [40, 40, 30], 60).join(' ');
  const b2 = new Pace(3, 1, 0);
  const stuck = watch(b2, [40, 40, 39], 60).join(' ');
  check('at the last step it stays if that was a help, and goes back if not', bottom === '1 2' && stuck === '1 2 1' && b2.done, `40, 40, 30 ms from step 1: ${bottom}; 40, 40, 39 ms: ${stuck}`);

  // something loads, and a few pictures take long: that is no slow device
  const hitch = watch(new Pace(5, 0, 0), (at, t) => (Math.round(t * 60) % 40 === 0 ? 120 : 16), 60).join(' ');
  const away = new Pace(5, 0, 0);
  for (let i = 0; i < 50; i++) away.frame(0.6); // the tab was hidden
  check('a few long pictures, or a page nobody looks at, cost no step', hitch === '0' && away.at === 0 && away.n === 0, `one long picture in forty: ${hitch}; pictures 0.6 s apart: ${away.at}`);

  // it was slow while the table was built, or the phone was hot: later it may be able to do more
  const up = new Pace(5, 3, 0);
  const rose = watch(up, [40, 28, 16, 16, 16], 80).join(' ');
  const when = [];
  const tries = watch(new Pace(5, 2, 0), [40, 28, 16], 400, when); // 2 1 2 1 2 ...: up, and back a second later
  const gaps = when.filter((_, i) => i % 2 === 0).map((t, i, all) => Math.round(t - (i ? all[i - 1] + 1 : 0)));
  check('after a calm while it tries a step up, keeps it if it holds, and waits twice as long each time it does not',
    rose === '3 2 1 2' && tries.length >= 9 && gaps.every((g, i) => Math.abs(g - 20 * 2 ** i) <= 3 * (i + 1)),
    `from step 3, where 2 is quick enough and 1 is not: ${rose}; calm seconds before each of its tries: ${gaps.join(', ')}`);

  // while a table is built and shown for the first time, pictures take long: that says nothing about the device
  const loading = (at, t) => (t < 1.4 ? 60 : 16);
  const cold = watch(new Pace(5, 0, 0), loading, 30).join(' ');
  const warm = watch(new Pace(5), loading, 30).join(' ');
  check('the first moments after a table is built do not count', warm === '0' && cold.startsWith('0 1'), `1.4 s of slow pictures at the start: ${warm}; if they counted: ${cold}`);

  check('it begins where it is told to, within the steps there are', new Pace(3, 7).at === 2 && new Pace(3, -1).at === 0 && new Pace(1).at === 0 && watch(new Pace(1, 0, 0), [40], 20).join(' ') === '0', '');
}
