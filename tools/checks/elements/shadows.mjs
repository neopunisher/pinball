import { benchLayout } from '../../sim-lib.mjs';
import part, { sunOf } from '../../../src/core/elements/shadows.js';
import { anew, heard, soak } from './discs.mjs';

export const example = { shadows: [
  { id: 'sun', kind: 'sun', secs: 40, start: 0.3 },
  { id: 'great', x: 26, y: 52, h: 9, r: 1.3, most: 20, great: true },
  { id: 'east', x: 39, y: 72, h: 5, style: 'fin' },
  { id: 'west', x: 13, y: 72, h: 5, style: 'ring' },
  { id: 'six', kind: 'stone', x: 8.3, y: 62.2 },
  { id: 'noon', kind: 'stone', x: 26, y: 74.5 },
  { id: 'three', kind: 'stone', x: 43.7, y: 62.2 },
  { id: 'lamp', kind: 'lantern', x: 26, y: 40 },
] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const deg = (r) => (r * 180) / Math.PI;
const still = (start, more = {}) => ({ id: 'sun', kind: 'sun', secs: 60, start, on: false, ...more }); // a sun that stands where it is
const G = { id: 'g', x: 26, y: 50, h: 5 };
const told = (log) => log.filter((e) => e.n === 'shadow').map((e) => e.phase).join();

export default async function shadows(check, { bench, run }) {
  {
    const w = bench({ shadows: [{ id: 'sun', kind: 'sun', secs: 20, start: 0.1 }, G] });
    const g = w.ph.parts.get('g');
    const seen = [];
    let flattest = 90;
    run(w.ph, 20.5, () => {
      const sun = sunOf(w.ph);
      if (g.solid) flattest = Math.min(flattest, deg(Math.asin(Math.abs(g.dy))));
      for (const u of [0.15, 0.5, 0.85]) if (sun.u !== null && Math.abs(sun.u - u) < 0.002 && !seen.some((s) => s.u === u)) seen.push({ u, a: deg(Math.atan2(g.dy, g.dx)), len: g.len });
    });
    const [dawn, noon, dusk] = seen;
    const times = w.log.filter((e) => e.n === 'shadow').map((e) => `${e.phase} ${e.t.toFixed(1)}`).join(', ');
    check('the sun crosses the sky in `secs`, a quarter of them night, and says what time it is', times === 'noon 6.0, dusk 10.8, night 13.5, dawn 18.5', times);
    check('the shadows point up and to the left in the morning, straight up the table at noon, to the right in the evening', seen.length === 3 && dawn.a > 120 && Math.abs(noon.a - 90) < 0.5 && dusk.a < 60, seen.map((s) => `${s.a.toFixed(0)}°`).join(', '));
    check('they are long while the sun is low and short at noon, as long as the height of the thing makes them', Math.abs(noon.len - 5 / Math.tan((38 * Math.PI) / 180)) < 0.02 && dawn.len > 1.5 * noon.len && Math.abs(dawn.len - dusk.len) < 0.3, seen.map((s) => `${s.len.toFixed(1)} cm`).join(', '));
    check('and none ever lies level across the table', flattest > 13.5, `${flattest.toFixed(1)}° at the least`);
    const tall = bench({ shadows: [still(0.03), { ...G, h: 10, most: 17 }, { id: 'edge', x: 8, y: 60, h: 10, most: 40 }] });
    run(tall.ph, 0.1);
    const [a, b] = ['g', 'edge'].map((id) => tall.ph.parts.get(id));
    check('a shadow is never longer than `most`, and ends at the side of the table', Math.abs(a.len - 17) < 1e-9 && Math.abs(b.bx - 0.9) < 0.1, `${a.len.toFixed(1)} cm, and one that ends at x ${b.bx.toFixed(2)}`);
  }
  {
    // at noon the shadow of g lies from 26, 50 to 26, 56.4, and 0.9 cm to either side
    let through = 0;
    let fastest = 0;
    for (let i = 0; i < 60; i++) {
      const w = bench({ shadows: [still(0.5), G], physics: LEVEL }, { seed: i + 1 });
      run(w.ph, 0.05);
      const v = 40 + 13 * i;
      const side = i % 2 ? 1 : -1;
      const b = w.ph.spawnBall(26 - side * 9, 52.4 + (i % 5) * 0.8, side * v, (i % 3) - 1);
      run(w.ph, 0.4, () => b.vx * side > 0);
      run(w.ph, 0.05);
      if ((b.x - 26) * side > -2) through++;
      fastest = Math.max(fastest, Math.hypot(b.vx, b.vy) / v);
    }
    check('a shadow is solid: it stops a ball of any speed, from either side, and gives little back', !through && fastest < 0.45, `${through} of 60 got through, and none came back with more than ${(100 * fastest).toFixed(0)}% of its speed`);
    const w = bench({ shadows: [still(0.5), G], physics: LEVEL });
    run(w.ph, 0.05);
    const hit = (more) => { w.ph.balls = []; const b = Object.assign(w.ph.spawnBall(16, 54, 200, 0), more); run(w.ph, 0.15); return b.x > 28; };
    const solid = !hit({});
    const over = hit({ z: 4.5, vz: 30 });
    w.ph.setPart('g', false);
    run(w.ph, 0.05);
    const off = hit({});
    check('a ball in the air flies over it, and a gnomon that is switched off casts none', solid && over && off && w.count('shadow', (e) => e.phase === 'wall') === 1, told(w.log));
    const body = bench({ shadows: [still(0.5), G], physics: LEVEL });
    run(body.ph, 0.05);
    const b = body.ph.spawnBall(26, 40, 0, 200);
    run(body.ph, 0.2);
    check('the thing that casts it is solid itself', b.y < 48 && b.vy < 0 && told(body.log) === 'gnomon', told(body.log));
  }
  {
    // the shadow sweeps to the right, and a ball that lies in its way is taken along
    const w = bench({ shadows: [{ id: 'sun', kind: 'sun', secs: 20, start: 0.45 }, { ...G, h: 9, most: 16 }], physics: LEVEL });
    run(w.ph, 0.1);
    const g = w.ph.parts.get('g');
    const b = w.ph.spawnBall(g.def.x + 8 * g.dx + 2.8 * g.dy, g.def.y + 8 * g.dy - 2.8 * g.dx);
    const x0 = b.x;
    let fastest = 0;
    run(w.ph, 3, () => { fastest = Math.max(fastest, Math.hypot(b.vx, b.vy)); });
    const edge = 0.177 * 8; // how fast the shadow moves where the ball lies: 152° in 15 s, 8 cm from the foot
    check('a shadow that swings takes a ball along, as fast as it moves itself', b.x - x0 > 2 && fastest < 2 * edge && fastest > 0.7 * edge && !w.count('shadow', (e) => e.phase === 'dark'), `${(b.x - x0).toFixed(1)} cm in 3 s, at most ${fastest.toFixed(1)} cm/s, the shadow ${edge.toFixed(1)}`);
  }
  {
    // the same, but there is a wall with a corner: the ball cannot go on, and the shadow lets it through
    const w = bench({ walls: [{ id: 'w', mat: 'wood', pts: [[32, 70], [32, 55], [29.5, 56.5]] }], shadows: [{ id: 'sun', kind: 'sun', secs: 20, start: 0.45 }, { ...G, h: 9, most: 16 }], physics: LEVEL });
    run(w.ph, 0.1);
    const g = w.ph.parts.get('g');
    const b = w.ph.spawnBall(29, 58);
    const side = () => Math.sign((b.x - 26) * g.dy - (b.y - 50) * g.dx);
    const before = side();
    let fastest = 0;
    let deepest = 0;
    run(w.ph, 6, () => { fastest = Math.max(fastest, Math.hypot(b.vx, b.vy)); deepest = Math.max(deepest, b.x + b.r - 32); });
    check('it never squeezes a ball against anything: then the ball is in the dark, and the shadow goes through it', before === 1 && side() === -1 && g.solid && w.count('shadow', (e) => e.phase === 'dark') === 1 && fastest < 8 && deepest < 0.05 && Math.abs(b.x - 30.65) < 0.3, `${w.count('shadow', (e) => e.phase === 'dark')} times dark, at most ${fastest.toFixed(1)} cm/s and ${deepest.toFixed(3)} cm into the wall`);
    Object.assign(b, { x: 34, y: 49, vx: 0, vy: 150 });
    run(w.ph, 0.1);
    check('once it is out of it, the shadow is solid for that ball again', side() === 1 && b.vy < 40 && w.count('shadow', (e) => e.phase === 'wall') === 1, `${told(w.log)}: ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.vy.toFixed(0)} cm/s up`);
  }
  {
    // on a table that slopes, a post closes the way down along a shadow: the ball lies in the corner, and then sinks through
    const w = bench({ walls: [{ id: 'w', mat: 'wood', pts: [[29.4, 70], [29.4, 52]] }], shadows: [still(0.7), { ...G, h: 9, most: 16 }] });
    run(w.ph, 0.1);
    const b = w.ph.spawnBall(30.9, 63.4);
    let lay = 0;
    let out = null;
    run(w.ph, 6, () => { if (Math.hypot(b.vx, b.vy) < 8) lay += 1; if (b.y < 50) out ??= w.ph.time; });
    check('a shadow is no shelf: a ball caught on it sinks through after a while', out > 1.6 && out < 5 && w.count('shadow', (e) => e.phase === 'dark') === 1, `${told(w.log)}, out after ${out?.toFixed(1)} s`);
  }
  {
    const w = bench({ shadows: [still(0.5), { ...G, on: false }], physics: LEVEL });
    run(w.ph, 0.05);
    const b = w.ph.spawnBall(26.4, 54);
    w.ph.setPart('g', true);
    run(w.ph, 0.5);
    check('and it is never laid on top of a ball: the ball stays where it is, in the dark', w.ph.parts.get('g').solid && Math.abs(b.x - 26.4) < 0.01 && Math.abs(b.y - 54) < 0.01 && told(w.log) === 'dark', told(w.log));
  }
  {
    const w = bench({ shadows: [{ id: 'sun', kind: 'sun', secs: 60, start: 0.3 }, G] });
    const sun = sunOf(w.ph);
    run(w.ph, 0.5);
    const press = () => { w.ph.action(true); w.ph.action(false); };
    press();
    run(w.ph, 0.5);
    const from = sun.phi;
    run(w.ph, 3);
    const stood = Math.abs(sun.phi - from) < 1e-9 && sun.heldT > 0;
    press(); // while it is held, another press is not spent
    run(w.ph, 1.5);
    const moves = sun.rate === 1;
    for (let i = 0; i < 3; i++) { press(); run(w.ph, 4.5); }
    check('the launch button holds the sun still for `hold` seconds, `holds` times', stood && moves && sun.holds === 0 && told(w.log) === 'hold,go,hold,go,hold,go', `${told(w.log)}, ${sun.holds} left`);
    w.ph.fresh();
    const again = sun.holds;
    w.ph.setPart('sun', true, { time: 'night', sec: 0 });
    run(w.ph, 0.2);
    press();
    check('with a new ball it can be held again, but not at night', again === 3 && sun.holds === 3 && sun.u === null && !(sun.heldT > 0));
  }
  {
    const w = bench({ shadows: [{ id: 'sun', kind: 'sun', secs: 60, start: 0.2 }, G] });
    const sun = sunOf(w.ph);
    const g = w.ph.parts.get('g');
    run(w.ph, 0.1);
    w.ph.setPart('sun', true, { time: 'noon' });
    run(w.ph, 0.75);
    const half = sun.u;
    run(w.ph, 0.8);
    const noon = sun.u;
    w.ph.setPart('sun', true, { pace: 4 });
    run(w.ph, 1);
    const u1 = sun.u;
    run(w.ph, 1);
    const fast = (sun.u - u1) * 45;
    w.ph.setPart('sun', false);
    run(w.ph, 1);
    const u2 = sun.u;
    run(w.ph, 2);
    const stopped = sun.u === u2;
    check('the rules set the time of day, the pace, and stop the sun', Math.abs(half - 0.35) < 0.01 && Math.abs(noon - 0.5) < 0.002 && Math.abs(fast - 4) < 0.01 && stopped, `${half.toFixed(2)} on its way to noon, ${noon.toFixed(3)} there, ${fast.toFixed(2)} times as fast, ${stopped ? 'stopped' : 'not stopped'}`);
    w.ph.setPart('sun', true, { time: 'morning' }); // that is past: on through the night to tomorrow's
    let night = false;
    run(w.ph, 1.6, () => { night ||= sun.u === null; });
    check('the sun never goes back: an hour that is past is tomorrow\'s', night && Math.abs(sun.u - 0.25) < 0.012 && sun.at > 1, `u ${sun.u?.toFixed(3)}`);
    w.ph.setPart('sun', true, { eclipse: true });
    run(w.ph, 1);
    const dark = !g.solid && sun.k === 0;
    w.ph.setPart('sun', true, { eclipse: false });
    run(w.ph, 1);
    w.ph.setPart('sun', true, { eclipse: true, pace: 3, hold: 5 });
    w.ph.fresh();
    run(w.ph, 1);
    check('an eclipse takes the shadows away, and a new ball finds the sun as it was', dark && g.solid && sun.k === 1 && sun.pace === 1 && !sun.eclipse && !(sun.heldT > 0), told(w.log));
  }
  {
    const stones = [{ id: 'up', kind: 'stone', x: 26, y: 66, points: 700 }, { id: 'side', kind: 'stone', x: 40, y: 58 }];
    const w = bench({ shadows: [{ id: 'sun', kind: 'sun', secs: 60, start: 0.5, on: false }, { ...G, h: 9 }, ...stones], physics: LEVEL });
    run(w.ph, 0.1);
    const [up, side] = ['up', 'side'].map((id) => w.ph.parts.get(id));
    const lit = up.lit && !side.lit && told(w.log) === 'hour';
    const hit = (x, y, from = -1) => { w.ph.balls = []; w.ph.spawnBall(x + 6 * from, y + 0.2, -200 * from, 0); run(w.ph, 0.4); };
    hit(26, 66);
    hit(26, 66);
    hit(40, 58, 1);
    const said = w.log.filter((e) => e.n === 'shadow').map((e) => `${e.phase} ${e.id}`).join(', ');
    const pays = w.log.filter((e) => e.n === 'shadow').map((e) => part.score.shadow(e)).join();
    check('an hour stone strikes while the shadow of the great gnomon points at it', lit, told(w.log));
    check('a hit on it then pays, once; after that, and on any other stone, it is a knock', said === 'hour up, strike up, knock up, knock side' && pays === '0,700,100,100', `${said}: ${pays}`);
    w.ph.setPart('sun', true, { time: 0.7 });
    run(w.ph, 2);
    const past = !up.aim && !up.lit;
    w.ph.setPart('sun', true, { time: 0.5 });
    run(w.ph, 2);
    w.ph.setPart('sun', false);
    check('when the shadow has been away and comes back, it strikes again', past && up.lit && !up.rung);
    w.ph.setPart('side', true, { lit: 3 });
    run(w.ph, 0.1);
    const forced = side.lit;
    hit(40, 58, 1);
    run(w.ph, 3);
    check('the rules can light a stone for a while, whatever the hour', forced && w.log.at(-2).phase === 'strike' && w.log.at(-1).phase === 'past' && !side.lit, told(w.log.slice(-3)));
  }
  {
    const w = bench({ shadows: [{ id: 'sun', kind: 'sun', secs: 60, start: 0.5 }, { id: 'a', x: 16, y: 52 }, { id: 'b', x: 36, y: 52 }, { id: 'lamp', kind: 'lantern', x: 26, y: 42, on: true }], physics: LEVEL });
    const [a, b] = ['a', 'b'].map((id) => w.ph.parts.get(id));
    run(w.ph, 0.5);
    const day = Math.abs(a.dx - b.dx) < 1e-9 && a.dy > 0.99;
    w.ph.setPart('sun', true, { time: 'night', sec: 0 });
    run(w.ph, 1);
    const fan = a.solid && b.solid && Math.abs(a.dx + Math.SQRT1_2) < 1e-9 && Math.abs(b.dx - Math.SQRT1_2) < 1e-9 && a.dy > 0;
    const ball = w.ph.spawnBall(11, 64, 0, -150);
    run(w.ph, 0.2);
    const held = ball.vx > 20 && w.count('shadow', (e) => e.phase === 'wall' && e.id === 'a') === 1; // it runs down along the shadow of a, towards its foot
    w.ph.setPart('lamp', false);
    run(w.ph, 1);
    check('in the sun all shadows point the same way; at night a lit lantern throws them apart, and they are as solid', day && fan && held && !a.solid, `${deg(Math.atan2(a.dy, a.dx)).toFixed(0)}° and ${deg(Math.atan2(b.dy, b.dx)).toFixed(0)}°`);
  }
  {
    const L = (more = []) => benchLayout({ shadows: [{ id: 'sun', kind: 'sun' }, ...more] });
    const wrong = (d, more) => part.check({ id: 'p', x: 26, y: 50, ...d }, L(more)).join('; ');
    const sun = (d) => { const all = [{ id: 'sun', kind: 'sun', ...d }]; try { const made = benchLayout({ shadows: all }); return part.check(made.shadows[0], made).join('; '); } catch (e) { return e.message; } };
    const says = (parts) => { try { benchLayout({ shadows: parts }); return ''; } catch (e) { return e.message; } };
    check('it tells its author what would not work', !wrong({}) && /h must be/.test(wrong({ h: 20 })) && /most must be/.test(wrong({ most: 1 })) && /style must be/.test(wrong({ style: 'tree' })) && /needs x and y/.test(wrong({ x: undefined }))
      && /kind can only be/.test(wrong({ kind: 'moon' })) && /the table has none/.test(wrong({ kind: 'stone' })) && !wrong({ kind: 'stone' }, [{ ...G, x: 40 }]) && /must name a gnomon/.test(wrong({ kind: 'stone', of: 'nobody' }, [{ ...G, x: 40 }]))
      && /flatDeg must be/.test(sun({ flatDeg: 2 })) && /secs must be/.test(sun({ secs: 2 })) && /highDeg/.test(sun({ lowDeg: 30, highDeg: 20 })) && !sun({})
      && /casts no shadow without a light/.test(says([G])) && /has one sun/.test(says([{ id: 'sun', kind: 'sun' }, { id: 'sun2', kind: 'sun' }])) && /come to rest between it and/.test(says([{ id: 'sun', kind: 'sun' }, { id: 'g', x: 3.1, y: 50 }])),
    [wrong({ h: 20 }), sun({ flatDeg: 2 }), says([{ id: 'sun', kind: 'sun' }, { id: 'g', x: 3.1, y: 50 }])].join(' | '));
  }
  heard(check, part, [
    ['shadow', { phase: 'wall', speed: 200 }], ['shadow', { phase: 'gnomon', speed: 200 }], ['shadow', { phase: 'knock', speed: 200 }], ['shadow', { phase: 'strike', hour: 2 }], ['shadow', { phase: 'hour', hour: 2 }],
    ['shadow', { phase: 'dark' }], ['shadow', { phase: 'hold' }], ['shadow', { phase: 'go' }], ['shadow', { phase: 'eclipse', on: true }], ['shadow', { phase: 'eclipse', on: false }], ['shadow', { phase: 'lantern', on: true }],
    ['shadow', { phase: 'dawn' }], ['shadow', { phase: 'noon' }], ['shadow', { phase: 'dusk' }], ['shadow', { phase: 'night' }],
  ]);
  anew(check, { bench }, 'shadows', { kind: 'sun' });
  soak(check, { bench, run }, example);
}
