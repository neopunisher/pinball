import { checkTable } from '../../../src/machine/check.js';
import { benchLayout } from '../../sim-lib.mjs';

export const example = { discs: [{ id: 'd', x: 26, y: 60, r: 8 }] };

/**
 * The last check of every part that changes how a ball travels: balls from everywhere, at any speed, some through the
 * air, some in pairs, while the rules switch the part off and on and take a ball away now and then. On this table a
 * ball drains within 6 s if nothing holds it, so whatever is left at the end is stuck.
 */
export function soak(check, { bench, run }, parts, { secs = 15, runs = 32, extra = 20 } = {}) {
  const lost = [];
  const stuck = [];
  let balls = 0;
  let longest = 0;
  for (let i = 0; i < runs; i++) {
    const { ph } = bench(parts, { seed: i + 1 });
    const rnd = ph.rand;
    const at = (b) => `run ${i}: ${b.x?.toFixed(1)}, ${b.y?.toFixed(1)}, height ${b.z?.toFixed(1)} at ${ph.time.toFixed(1)} s`;
    run(ph, 1.5 * rnd());
    for (let n = i % 3 ? 1 : 2; n > 0; n--) {
      const a = 2 * Math.PI * rnd();
      const v = 700 * rnd() ** 2;
      const b = ph.spawnBall(4 + 44 * rnd(), 25 + 70 * rnd(), v * Math.cos(a), v * Math.sin(a));
      if (rnd() < 0.3) { b.z += 7 * rnd(); b.vz = 80 * rnd(); }
      balls++;
    }
    const takeAway = i % 8 === 7 ? 1 + rnd() : 99;
    run(ph, secs + extra, () => {
      if (ph.time > takeAway && ph.balls.length) ph.removeBall(ph.balls[0]);
      if (ph.time < secs && rnd() < 0.01) for (const id of ph.parts.keys()) ph.setPart(id, rnd() < 0.5);
      else if (ph.time > secs) for (const it of ph.parts.values()) if (!it.on && it.def.on !== false) ph.setPart(it.def.id, true);
      for (const b of ph.balls) {
        const arch = b.y > 80 ? Math.hypot(b.x - 28, b.y - 80) < 27 : b.x > 1 && b.x < 55;
        const fine = b.ride || (arch && b.z > -8 && b.z < 11 && [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.ux, b.uy, b.wz].every(Number.isFinite));
        if (!fine) { lost.push(at(b)); return false; }
      }
      return ph.balls.length > 0;
    });
    longest = Math.max(longest, ph.time);
    for (const b of ph.balls) if (b.x < 52) stuck.push(at(b));
  }
  check(`${balls} balls thrown at it from everywhere: none leaves the table`, !lost.length, lost[0]);
  check('and none gets stuck', !stuck.length, stuck.length ? `${stuck.length}, ${stuck[0]}` : `the last one was gone after ${longest.toFixed(0)} s`);
}

/**
 * What only shapes the floor gives a ball no energy: rolled at the part from all sides, it never has more than it had before.
 * `r`: how far the part reaches. The energy is given as the height that it would lift the ball to.
 */
export function honest(check, { bench }, parts, { x, y, r, runs = 60 }) {
  let most = 0;
  for (let i = 0; i < runs; i++) {
    const { ph } = bench(parts, { seed: i + 1 });
    const a = 2 * Math.PI * ph.rand();
    const v = 40 + 460 * ph.rand();
    const way = a + Math.asin(1) + (ph.rand() - 0.5);
    const b = ph.spawnBall(x + (r + 2) * Math.sin(a), y - (r + 2) * Math.cos(a), v * Math.cos(way), v * Math.sin(way));
    let least = Infinity;
    for (let n = 0; n < 900 && !b.held && Math.hypot(b.x - x, b.y - y) < r + 6; n++) {
      ph.substep(ph.h);
      const energy = 0.5 * (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) + 0.2 * (b.ux ** 2 + b.uy ** 2) + ph.down * b.z + ph.slope * b.y;
      least = Math.min(least, energy);
      most = Math.max(most, (energy - least) / ph.down);
    }
  }
  check('a ball gets no energy from it', most < 0.6, `at most what lifts it by ${most.toFixed(2)} cm`);
}

/** The rules can switch it off and on, and with the next ball it is again as the table says. */
export function anew(check, { bench }, list, def) {
  const is = (on, then) => { const { ph } = bench({ [list]: [{ ...def, id: 'p', ...(on != null && { on }) }] }); ph.setPart('p', then); ph.fresh(); return ph.parts.get('p').on; };
  check('with a new ball it is again as the table says', is(null, false) === true && is(true, false) === true && is(false, true) === false);
}

/** Whoever takes the number from a complaint gets rid of it. cases: [a part, the field to change, the words before the number] */
export function goodAdvice(check, list, cases) {
  const says = (d) => { try { benchLayout({ [list]: [{ id: 'p', x: 26, y: 60, ...d }] }); return ''; } catch (e) { return e.message; } };
  const wrong = cases.map(([d, field, words]) => {
    const n = says(d).split(words + ' ')[1]?.match(/^-?[\d.]+/)?.[0];
    return n && !says({ ...d, [field]: +n }).includes(words) ? '' : `${JSON.stringify(d)}: ${field} ${n}`;
  }).filter(Boolean);
  check('and the numbers it names instead are good', !wrong.length, wrong[0] || `${cases.length} tried`);
}

/**
 * A ball that has been blown up or shrunk (ph.change) counts like any other. `from`: [x, y, vx, vy], fine(w, ball): is all well
 * after `secs`?
 */
export function anySize(check, { bench, run }, parts, from, secs, fine, sizes = [0.6, 1.6]) {
  const wrong = sizes.filter((size) => {
    const w = bench(parts);
    run(w.ph, 1);
    const b = w.ph.spawnBall(...from);
    w.ph.change(b, { size }, 0);
    run(w.ph, secs);
    return !fine(w, b);
  });
  check('a ball of another size counts like any other', !wrong.length, wrong.length ? `not one ${wrong} times as big` : '');
}

/** Every event of a part is heard, by voices that exist and that ask for sensible sounds. `events`: lists of [name, what it says] */
export function heard(check, el, events) {
  const wrong = [];
  const played = new Set();
  for (const [name, e] of events) {
    const before = played.size;
    el.sound?.[name]?.({ def: {}, x: 26, y: 60, ...e }, (voice, p) => {
      played.add(voice + JSON.stringify(p));
      let notes = 0;
      const note = ({ gain, f = 1000, dur = 0.1, t = 0 }) => { notes++; if (!(gain > 0 && gain <= 0.6 && f > 40 && f < 12000 && dur > 0 && dur + t < 1)) wrong.push(`${voice}: gain ${gain}, ${f} Hz, ${dur} s`); };
      el.voices[voice]?.({ tone: note, noise: note, ring: note, bell: note, coil: note, note: () => 440, chord: () => 440, step: (i, gap) => i * gap }, p);
      if (!notes) wrong.push(`${voice} is silent`);
    }, () => 0);
    if (played.size === before) wrong.push(`nothing new for ${name} ${JSON.stringify(e)}`);
  }
  check('every event has a sound of its own', !wrong.length, wrong[0] || `${played.size} sounds`);
}

export default async function discs(check, { bench, run }) {
  const at = (speed) => ({ discs: [{ id: 'd', x: 26, y: 60, r: 8, speed }] });
  const { ph, count } = bench(at(26));
  run(ph, 3);
  check('the motor brings it up to speed', Math.abs(ph.parts.get('d').w - 26) < 0.5, `${ph.parts.get('d').w.toFixed(1)} rad/s`);
  // a ball set down at rest on a moving surface ends up rolling at two sevenths of the surface's speed
  const level = bench({ ...at(26), physics: { tiltDeg: 0.0001, rollingDrag: 0 } });
  run(level.ph, 5);
  const b = level.ph.spawnBall(30, 60);
  run(level.ph, 0.05);
  const uphill = b.vy; // right of the centre of a disc turning anticlockwise, the surface moves up the table
  let got = 0;
  run(level.ph, 0.2, () => { got = Math.max(got, Math.hypot(b.vx, b.vy)); });
  const want = (2 / 7) * 26 * 4;
  check('it carries a resting ball round by friction alone', Math.abs(got - want) / want < 0.15 && uphill > 0, `${got.toFixed(1)} cm/s, expected ${want.toFixed(1)}`);
  ph.spawnBall(30, 60);
  run(ph, 0.6);
  check('it reports a ball once per visit', count('disc') === 1, `${count('disc')} events`);
  const over = bench(at(26));
  const high = over.ph.spawnBall(26, 45, 0, 250);
  high.z = 6;
  run(over.ph, 0.1);
  check('and not a ball that flies over it', high.y > 68 && over.count('disc') === 0, `${over.count('disc')} events, ${(high.z - 1.35).toFixed(1)} cm up on the far side`);
  // a slow ball rolling down onto it leaves to the side the disc sends it, mirrored when it turns the other way
  const roll = (speed) => {
    const w = bench(at(speed));
    run(w.ph, 3);
    const s = w.ph.spawnBall(26, 69, 0, -40);
    run(w.ph, 3, () => s.y > 45);
    return s.x - 26;
  };
  const ccw = roll(26);
  const cw = roll(-26);
  check('it throws a slow ball off to one side, the other way when it turns the other way', Math.abs(ccw) > 2 && Math.abs(ccw + cw) < 0.5, `${ccw.toFixed(1)} and ${cw.toFixed(1)} cm`);
  const fast = bench(at(26));
  run(fast.ph, 3);
  const s = fast.ph.spawnBall(26, 45, 0, 330);
  run(fast.ph, 0.12);
  check('a hard shot goes straight over it', Math.abs(s.x - 26) < 1.5 && s.y > 72, `${(s.x - 26).toFixed(2)} cm off line`);
  const { score } = ph.parts.get('d').el;
  const worth = (def, speed) => score.disc({ def, speed });
  check('it scores while it turns', worth({}, 26) === 100 && worth({ points: 250 }, 26) === 250 && worth({}, 0) === 0);
  const beside = bench({ discs: [{ id: 'd', x: 9.7, y: 60, r: 8, speed: 22 }] });
  run(beside.ph, 3);
  beside.ph.spawnBall(3.6, 61.3, -130, 55);
  run(beside.ph, 0.5);
  check('a ball that bounces off a wall at its rim counts once', beside.count('disc') === 1, `${beside.count('disc')} events`);
  anySize(check, { bench, run }, example, [26, 45, 0, 330], 0.2, (w) => w.count('disc') === 1);
  const says = (more) => { try { benchLayout({ discs: [{ id: 'd', x: 26, y: 60, ...more }] }); return 'nothing'; } catch (e) { return e.message; } };
  check('it names what is wrong with a disc', /r must be/.test(says({ r: 30 })) && /r must be/.test(says({ r: '7' })) && /speed must be/.test(says({ speed: 500 })) && /needs x and y/.test(says({ y: undefined })) && says({}) === 'nothing');
  const words = checkTable({ discs: [{ id: 'd', x: 26, y: 60, colors: ['#f33', '#fc3'] }] });
  check('a machine may choose the colours of its swirl', !words.length, words[0]);
  anew(check, { bench }, 'discs', { x: 26, y: 60 });
  heard(check, ph.parts.get('d').el, [['disc', { speed: 26 }]]);
  const turning = (go) => { go(); run(ph, 5); return ph.parts.get('d').w; };
  const [wild, calm] = [turning(() => ph.setPart('d', true, { pace: -2 })), turning(() => ph.fresh())];
  check('the rules change its pace until the next ball', Math.abs(wild + 52) < 0.5 && Math.abs(calm - 26) < 0.5, `${wild.toFixed(1)}, then ${calm.toFixed(1)} rad/s`);
  ph.setPart('d', false);
  run(ph, 4);
  check('it runs down when the rules switch it off', Math.abs(ph.parts.get('d').w) < 0.1);
  soak(check, { bench, run }, { discs: [...example.discs, { id: 'e', x: 14, y: 75, r: 6, speed: -40, grip: 0.8 }] });
}
