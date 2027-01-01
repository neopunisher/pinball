import { benchLayout } from '../../sim-lib.mjs';
import part, { SIT, STACK } from '../../../src/core/elements/bubbles.js';
import { anew, anySize, heard, soak } from './discs.mjs';

export const example = {
  bubbles: [
    { id: 'vent', x: 20, y: 46, every: 2.2, rise: 13, most: 3, path: [[22, 56], [27, 68], [30, 82]] },
    { id: 'jelly', kind: 'jelly', x: 24.5, y: 63, z: 6.8, r: 2.1 },
    { id: 'jelly2', kind: 'jelly', x: 31.5, y: 75, z: 6.4, r: 1.7, color: '#35f0e0' },
    { id: 'urchin', kind: 'spike', x: 30.5, y: 85.5, r: 1.5 },
    { id: 'vent2', x: 38, y: 50, every: 3, rise: 10, most: 2, reach: 24, size: 2.1 },
  ],
};

const R = 1.35;
export default async function bubbles(check, { bench, run }) {
  const vent = (more = {}) => ({ id: 'v', x: 26, y: 40, reach: 40, every: 2, sway: 0, ...more });
  const on = (parts, opts) => { const w = bench(parts, opts); return { ...w, v: w.ph.parts.get('v'), pops: (by) => w.count('bubble', (e) => e.phase === 'pop' && (!by || e.by === by)) }; };
  /** Let the first bubble come up, and roll a ball into it from below. */
  const ride = (parts, wait = 2.6) => {
    const w = on(parts);
    run(w.ph, wait);
    const q = w.v.list[0];
    const b = w.ph.spawnBall(q.x, q.y - 4.6, 0, 70);
    run(w.ph, 0.15);
    return { ...w, q, b };
  };
  {
    const w = on({ bubbles: [vent({ most: 3 })] });
    let most = 0;
    let high = 0;
    run(w.ph, 30, () => { most = Math.max(most, w.v.list.length); for (const q of w.v.list) high = Math.max(high, q.y); });
    const blown = w.count('bubble', (e) => e.phase === 'blow');
    check('a vent lets a bubble go every few seconds, and each rises along its way and bursts at the end', blown >= 12 && blown <= 16 && Math.abs(w.pops('end') - blown) <= 3 && high > 79 && high < 80.5, `${blown} in 30 s, ${w.pops('end')} burst at the end, the highest at y ${high.toFixed(1)}`);
    check('never more at once than it may have', most === 3, `${most} at most`);
    const few = on({ bubbles: [vent({ most: 1, every: 0.5 })] });
    let n = 0;
    run(few.ph, 12, () => { n = Math.max(n, few.v.list.length); });
    check('and with `most: 1` it waits for the last one to burst', n === 1 && few.count('bubble', (e) => e.phase === 'blow') >= 3);
  }
  {
    // a wall right across the way: the ball goes over it in its bubble and comes down behind it
    const w = ride({ bubbles: [vent()], walls: [{ id: 'bar', mat: 'metal', pts: [[16, 61], [36, 63]] }] });
    const { b, ph } = w;
    check('a ball that touches a bubble is taken inside', b.held === w.v && w.q.ball === b && w.count('bubble', (e) => e.phase === 'take' && e.ball === b) === 1);
    let high = 0;
    let far = 0;
    run(ph, 8, () => { if (b.held) { high = Math.max(high, b.z - b.r); far = Math.max(far, Math.hypot(b.x - w.q.x, b.y - w.q.y, b.z - w.q.z + SIT)); } return !!b.held; });
    check('it is lifted clear of the playfield and carried along in the middle of the bubble', high > 4.15 && high < 4.3 && far < 2.6, `${high.toFixed(2)} cm of water under it`);
    const fell = { x: b.x, y: b.y, z: b.z };
    run(ph, 0.5);
    const land = w.log.find((e) => e.n === 'bubble' && e.phase === 'land');
    check('over a wall, to the end of the way, where the bubble bursts and the ball falls and lands', fell.y > 78 && w.pops('end') >= 1 && land && land.ball === b && Math.hypot(land.x - fell.x, land.y - fell.y) < 2 && land.secs > 0.05 && land.secs < 0.3 && Math.abs(b.z - b.r) < 0.5, land ? `from ${(fell.z - R).toFixed(1)} cm up at y ${fell.y.toFixed(1)}, down after ${land.secs.toFixed(2)} s` : 'it never landed');
    const told = w.log.filter((e) => e.n === 'bubble');
    check('it tells all of that in order: blow, take, pop, land', told[0].phase === 'blow' && told.filter((e) => e.ball === b).map((e) => e.phase).join(' ') === 'take pop land');
  }
  {
    const w = ride({ bubbles: [vent()] });
    const { b, ph } = w;
    ph.action(true);
    check('the launch button does not burst a bubble that has only just closed', !!b.held);
    run(ph, 1.2);
    const at = { x: b.x, y: b.y };
    ph.action(true);
    ph.action(false);
    const e = w.log.find((o) => o.n === 'bubble' && o.phase === 'pop' && o.ball === b);
    const speed = Math.hypot(b.vx, b.vy);
    run(ph, 0.3);
    check('then it bursts it, and the ball falls where it is, with the drift of the bubble', !b.held && e?.by === 'button' && e.full && speed > 8 && speed < 20 && Math.hypot(b.x - at.x, b.y - at.y) < 4 && b.z - b.r < 0.3, `${speed.toFixed(0)} cm/s, ${Math.hypot(b.x - at.x, b.y - at.y).toFixed(1)} cm on`);
    // it rolls back down through the bubbles that come up behind it
    run(ph, 1.5);
    check('a ball that has fallen out of one is not taken again at once', w.count('bubble', (o) => o.phase === 'take') === 1 && !b.held);
  }
  {
    const w = ride({ bubbles: [vent({ life: 1.5 })] });
    run(w.ph, 1.3);
    const still = !!w.b.held;
    run(w.ph, 0.4);
    check('a bubble keeps a ball no longer than its `life`', still && !w.b.held && w.pops('time') === 1);
  }
  {
    // a saucer under the way
    const w = ride({ bubbles: [vent()], kickers: [{ id: 'cup', x: 26, y: 66, r: 2.4, hold: 5, eject: { angle: -1.57, speed: 60 } }] });
    const { b, ph } = w;
    let popped = false;
    run(ph, 4, () => { if (!popped && b.held === w.v && b.y > 65.5) { ph.action(true); popped = true; } });
    check('burst over a saucer, the ball drops into it, and the bubble says where it went', popped && w.count('kicker', (e) => e.id === 'cup') === 1 && w.count('bubble', (e) => e.phase === 'land' && e.into === 'cup' && e.ball === b) === 1 && w.count('bubble', (e) => e.phase === 'land') === 1, `${w.count('kicker')} caught`);
  }
  {
    const spike = { id: 's', kind: 'spike', x: 26, y: 70 };
    const w = ride({ bubbles: [vent(), spike] });
    run(w.ph, 3);
    const e = w.log.find((o) => o.n === 'bubble' && o.phase === 'pop' && o.ball === w.b);
    check('a bubble bursts on the spines of an urchin', e?.by === 'spike' && e.spike === 's' && e.y > 64 && e.y < 68, e ? `at y ${e.y.toFixed(1)}` : 'not at all');
    run(w.ph, 6);
    check('an empty one too', w.pops('spike') >= 3 && w.pops('end') === 0);
    const flat = on({ bubbles: [vent(), { ...spike, on: false }] });
    run(flat.ph, 10);
    check('but not while the urchin has laid them flat', flat.pops('spike') === 0 && flat.pops('end') >= 2);
    const low = on({ bubbles: [vent({ sway: 0 }), { ...spike, tall: 3 }] });
    const q = () => low.v.list[0];
    run(low.ph, 2.6);
    const b = low.ph.spawnBall(q().x, q().y - 4.6, 0, 70);
    run(low.ph, 1.6);
    const over = !!b.held && b.y > 72 && low.count('bubble', (e) => e.phase === 'pop' && e.full) === 0;
    run(low.ph, 1.8);
    check('and a short one lets a lifted bubble pass over it, and bursts the empty ones', over && low.pops('spike') >= 1, `the ball at y ${b.y.toFixed(1)}`);
    const shell = bench({ bubbles: [spike] });
    const s = shell.ph.spawnBall(26, 60, 0, 150);
    run(shell.ph, 0.3);
    const drop = shell.ph.spawnBall(26.4, 70.3, 0, 0);
    drop.z = 6;
    run(shell.ph, 1.5);
    check('a ball bounces off its shell, and one that comes down on it rolls off', s.vy < 0 && s.y < 68 && Math.hypot(drop.x - 26, drop.y - 70) > 2.9, `back at ${s.vy.toFixed(0)} cm/s`);
  }
  {
    const jelly = { id: 'j', kind: 'jelly', x: 27, y: 66 };
    const w = ride({ bubbles: [vent(), jelly, { ...jelly, id: 'k', y: 75, x: 25 }] });
    const under = w.ph.spawnBall(27, 58, 0, 90); // a ball on the floor rolls through under them
    run(w.ph, 0.25);
    const none = w.count('bubble', (e) => e.phase === 'sting');
    const passed = under.y > 70;
    w.ph.removeBall(under);
    run(w.ph, 6);
    const stings = w.log.filter((e) => e.n === 'bubble' && e.phase === 'sting');
    check('a ball on the floor rolls under a jellyfish, a ball in a bubble stings it', none === 0 && passed && stings.length === 2 && stings[0].id === 'j' && stings[0].ball === w.b && stings[0].by === 'v', `${stings.length} stings`);
    check('once for every ride, and it says how many this ride has stung', stings.map((e) => e.count).join() === '1,2' && w.ph.parts.get('j').stings === 1);
    const { score } = part;
    check('the second of a ride pays twice, the third three times, and no more', score.bubble({ phase: 'sting', def: {}, count: 1 }).points === 2500 && score.bubble({ phase: 'sting', def: { points: 1000 }, count: 2 }).points === 2000 && score.bubble({ phase: 'sting', def: {}, count: 7 }).points === 7500 && score.bubble({ phase: 'take', def: {} }).points === 500 && !score.bubble({ phase: 'pop', def: {} }));
    const dark = ride({ bubbles: [vent(), { ...jelly, on: false }] });
    run(dark.ph, 5);
    check('one that is off feels nothing', dark.count('bubble', (e) => e.phase === 'sting') === 0 && dark.pops('end') >= 1);
    const fly = bench({ bubbles: [jelly] });
    const b = fly.ph.spawnBall(27, 54, 0, 200);
    b.z = 5.5;
    b.vz = 40;
    run(fly.ph, 0.15);
    check('a ball that flies so high by itself stings it as well, and flies on', fly.count('bubble', (e) => e.phase === 'sting' && e.by === null) === 1 && b.y > 70, `${fly.count('bubble')} stings, the ball at y ${b.y.toFixed(0)}`);
  }
  {
    // a wall across the way: an empty bubble bobs over it, out of reach
    const w = on({ bubbles: [vent({ every: 30 })], walls: [{ id: 'bar', mat: 'metal', pts: [[16, 61], [36, 63]] }] });
    let low = 99;
    let cruise = 99;
    run(w.ph, 6, () => { const q = w.v.list[0]; if (q && Math.abs(q.y - 62) < 1) low = Math.min(low, q.z - w.v.cfg.size); if (q && q.y > 50 && q.y < 54) cruise = Math.min(cruise, q.z - w.v.cfg.size); });
    check('an empty bubble skims the floor, and bobs up over a wall in its way', cruise > 0.1 && cruise < 0.5 && low > 3, `${cruise.toFixed(2)} cm over the floor, ${low.toFixed(1)} over the wall`);
    const two = ride({ bubbles: [vent()] });
    const other = two.ph.spawnBall(two.b.x + 0.2, two.b.y - 12, 0, 260);
    other.z = two.b.z;
    run(two.ph, 0.1);
    check('another ball goes right through one that a bubble carries', !!two.b.held && other.y > two.b.y + 4 && Math.abs(other.x - two.b.x) < 1.5);
  }
  {
    const w = on({ bubbles: [vent({ every: 2, most: 6 })] });
    run(w.ph, 8);
    const slow = w.count('bubble', (e) => e.phase === 'blow');
    w.ph.setPart('v', true, { every: 0.6, rise: 30 });
    run(w.ph, 8);
    const fast = w.count('bubble', (e) => e.phase === 'blow') - slow;
    check('the rules change its pace', slow >= 3 && slow <= 5 && fast >= 10, `${slow} in 8 s, then ${fast}`);
    const had = w.v.list.length;
    w.ph.setPart('v', false, { pop: true });
    check('and burst all its bubbles at once', had >= 2 && w.v.list.length === 0 && w.pops('rules') === had);
    run(w.ph, 6);
    check('off, it lets no more go', w.v.list.length === 0);
    w.ph.fresh();
    run(w.ph, 8.5);
    const again = w.count('bubble', (e) => e.phase === 'blow') - slow - fast;
    check('and with a new ball it is on again, at its own pace', again >= 3 && again <= 5, `${again} in 8 s`);
    w.ph.setPart('v', false);
    const left = w.v.list.length;
    run(w.ph, 0.5);
    check('those that are under way when it is switched off go on to their end', left > 0 && w.v.list.length === left);
    const one = on({ bubbles: [vent({ every: 60 })] });
    run(one.ph, 10);
    one.ph.setPart('v', true, { breathe: true });
    run(one.ph, 1);
    check('the rules can ask for a bubble now', one.count('bubble', (e) => e.phase === 'blow') === 2);
  }
  {
    const w = bench({ bubbles: [vent()] });
    const b = w.ph.spawnBall(26, 30, 0, 200);
    run(w.ph, 0.4);
    const d = w.ph.spawnBall(26.5, 40.4, 0, 0);
    d.z = 7;
    run(w.ph, 1.2);
    check('a ball bounces off the chimney, and one that comes down on it rolls off', b.vy < 0 && b.y < 37.2 && Math.hypot(d.x - 26, d.y - 40) > 2.9, `${b.vy.toFixed(0)} cm/s`);
    check('the chimney is as high as its model', STACK > 3 && STACK < 4);
  }
  anySize(check, { bench, run }, { bubbles: [vent({ every: 0.5, most: 1 })], physics: { tiltDeg: 0.0001 } }, [26, 55, 0, 0], 2.5, (w, b) => (b.r > 1.8 ? w.count('bubble', (e) => e.phase === 'take') === 0 : w.count('bubble', (e) => e.phase === 'take' && e.ball === b) >= 1), [0.6, 1.5]);
  {
    const says = (list) => { try { benchLayout({ bubbles: list }); return 'nothing'; } catch (e) { return e.message; } };
    const v = vent();
    check('it names what is wrong with a vent', /needs x and y/.test(says([vent({ y: undefined })])) && /most must be a whole/.test(says([vent({ most: 2.5 })])) && /every must be/.test(says([vent({ every: 0 })]))
      && /leave the playfield at/.test(says([vent({ path: [[2, 60]] })])) && /leave the playfield at/.test(says([vent({ x: 44, reach: 20, path: [[54, 60]] })])) && /path must be a list/.test(says([vent({ path: 'up' })]))
      && /lift at most 6.4/.test(says([vent({ size: 3.5, lift: 6.5 })])) && /way of 8 cm/.test(says([vent({ path: [[26, 44]] })])) && /come to rest between it and/.test(says([vent({ x: 3.4, reach: 12 })])) && says([v]) === 'nothing', says([vent({ x: 3.4, reach: 12 })]));
    check('with a jellyfish', /z - r at least 3.2/.test(says([v, { id: 'j', kind: 'jelly', x: 26, y: 60, z: 5, r: 2 }])) && /against the glass/.test(says([v, { id: 'j', kind: 'jelly', x: 26, y: 60, z: 9, r: 3 }]))
      && /hangs 6.5 cm too far/.test(says([v, { id: 'j', kind: 'jelly', x: 36, y: 60 }])) && says([v, { id: 'j', kind: 'jelly', x: 29.4, y: 60 }]) === 'nothing' && says([{ id: 'j', kind: 'jelly', x: 36, y: 60 }]) === 'nothing', says([v, { id: 'j', kind: 'jelly', x: 36, y: 60 }]));
    check('and with an urchin, or something else', /tall must be/.test(says([{ id: 's', kind: 'spike', x: 26, y: 60, tall: 20 }])) && /come to rest between/.test(says([{ id: 's', kind: 'spike', x: 3.5, y: 60 }])) && /kind can only be/.test(says([{ id: 's', kind: 'shark', x: 26, y: 60 }])) && says([{ id: 's', kind: 'spike', x: 26, y: 60 }]) === 'nothing');
  }
  heard(check, part, [['bubble', { phase: 'blow' }], ['bubble', { phase: 'take' }], ['bubble', { phase: 'pop', full: true }], ['bubble', { phase: 'pop', full: false }], ['bubble', { phase: 'sting', count: 1 }], ['bubble', { phase: 'sting', count: 3 }], ['bubble', { phase: 'land' }]]);
  anew(check, { bench }, 'bubbles', { x: 26, y: 50 });
  {
    // the same seed, the same bubbles
    const go = () => { const w = on({ bubbles: [vent({ sway: 2 })] }, { seed: 5 }); w.ph.spawnBall(20, 70, 30, -40); run(w.ph, 9); return JSON.stringify([w.log.length, w.v.list.map((q) => [q.x, q.y, q.z]), w.ph.balls.map((b) => [b.x, b.y])]); };
    check('the same dice, the same bubbles', go() === go());
  }
  soak(check, { bench, run }, example);
}
