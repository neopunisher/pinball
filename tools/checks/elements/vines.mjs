import { checkTable } from '../../../src/machine/check.js';
import { benchLayout } from '../../sim-lib.mjs';
import part, { course, frostOf, half, spot } from '../../../src/core/elements/vines.js';
import { anew, anySize, goodAdvice, heard, soak } from './discs.mjs';

export const example = { vines: [
  { id: 'rose', path: [[8, 74], [16, 68], [26, 66], [34, 60]], start: 99 },
  { id: 'bramble', path: [[44, 80], [38, 72], [36, 62], [30, 54]], start: 14, rate: 2 },
  { id: 'ivy', path: [[1, 52], [6, 46]], flower: 0, start: 3 },
] };

const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const WAY = [[10, 50], [30, 60]]; // 22.4 cm, rising to the right
const LONG = Math.hypot(20, 10);
const aim = (b, more) => Object.assign(b, { ux: more.vx ?? 0, uy: more.vy ?? 0, vx: 0, vy: 0, wz: 0 }, more);
const phases = (log, id) => log.filter((e) => e.n === 'vine' && (!id || e.id === id)).map((e) => e.phase).join();
/** A point beside the vine: s cm from its root, `off` cm to the side that is down the table. */
const beside = (s, off) => [10 + (s * 20 + off * 10) / LONG, 50 + (s * 10 - off * 20) / LONG];
/** Straight at it from there, at `speed`. */
const at = (b, s, speed, off = 3) => { const [x, y] = beside(s, off); return aim(b, { x, y, vx: (-speed * 10) / LONG, vy: (speed * 20) / LONG }); };
/** A ball that is in play, but far from everything. */
const bystander = (ph) => aim(ph.spawnBall(44, 30, 0, 0), {});

export default async function vines(check, { bench, run }) {
  const vine = (more, physics) => bench({ vines: [{ id: 'v', path: WAY, ...more }], physics: { ...LEVEL, ...physics } });
  {
    const { ph, log } = vine({ rate: 4 });
    const v = ph.parts.get('v');
    run(ph, 1);
    const alone = v.len;
    const b = bystander(ph);
    run(ph, 2);
    check('it grows along its path at `rate`, while a ball is in play', alone === 0 && Math.abs(v.len - 8) < 0.1 && Math.abs(v.way.total - LONG) < 0.05, `${alone}, then ${v.len.toFixed(2)} cm of ${v.way.total.toFixed(2)}`);
    // as far as it has grown it is a wall
    aim(b, { x: 10 + 16 * 0.894, y: 50 + 16 * 0.447 - 4, vy: 150 });
    run(ph, 0.1);
    const past = b.y > 62;
    at(b, 0.5, 150);
    run(ph, 0.1);
    check('as far as it has grown it is a wall, and no further', past && b.vy < 0 && v.len < 9 && phases(log) === 'touch', `${past}, ${b.vy.toFixed(0)}, ${v.len.toFixed(2)}: ${phases(log)}`);
    const e = log.find((x) => x.phase === 'touch');
    check('wood only throws the ball off, and says where', e.ball === b && e.speed > 140 && Math.abs(e.x - 10.4) < 0.5 && Math.abs(e.y - 50.2) < 0.5, `${e.speed.toFixed(0)} at ${e.x.toFixed(1)}, ${e.y.toFixed(1)}`);
  }
  {
    const { ph, log } = vine({ rate: 4, start: 16, tender: 7 });
    const v = ph.parts.get('v');
    const b = bystander(ph);
    ph.setPart('v', false);
    at(b, 12, 200);
    run(ph, 0.1);
    const e = log.find((x) => x.phase === 'cut');
    const speed = Math.hypot(b.vx, b.vy);
    const [tx, ty] = spot(v.way, v.len);
    check('a ball that hits the green near its tip cuts it back to where it was hit', !!e && v.len < 12 && v.len > 9.5 && Math.abs(e.cut - (16 - v.len)) < 1e-9 && e.len === v.len, `${v.len.toFixed(2)} cm left, ${e?.cut.toFixed(2)} cut`);
    check('and rolls on through the gap, `slow` slower', b.vy > 0 && Math.abs(speed - 200 * 0.78) < 3 && Math.hypot(b.x - tx, b.y - ty) > b.r + half(v.cfg, 0), `${speed.toFixed(0)} cm/s`);
    check('it is paid by the length cut', part.score.vine(e) === Math.round((50 * e.cut) / 10) * 10 && part.score.vine({ ...e, def: { points: 200 } }) === Math.round((200 * e.cut) / 10) * 10 && part.score.vine({ phase: 'touch', def: {} }) === 10 && part.score.vine({ phase: 'bloom', def: {} }) === 0, `${part.score.vine(e)}`);
    const was = v.len;
    at(b, 1.5, 200);
    run(ph, 0.1);
    check('old wood further back is not cut', v.len === was && b.vy < 0);
    at(b, was - 2, 30);
    run(ph, 0.2);
    check('nor the green by a ball slower than `snip`', v.len === was && b.vy <= 0, `${b.vy.toFixed(0)}`);
    aim(b, { x: 44, y: 30 });
    ph.setPart('v', true);
    run(ph, 1);
    check('after a cut it waits for `pause` seconds, then it grows on', v.len === was, `${(v.len - was).toFixed(2)}`);
    run(ph, 1);
    check('and then it grows on', v.len > was + 2, `${(v.len - was).toFixed(2)}`);
    const said = phases(log);
    at(b, 3, 250);
    b.z += 4;
    run(ph, 0.1);
    check('a ball in the air passes over it', b.vy > 200 && phases(log) === said, phases(log));
  }
  {
    const { ph, log } = vine({ rate: 10, start: 20 });
    const v = ph.parts.get('v');
    const b = bystander(ph);
    run(ph, 0.5);
    const opening = v.state === 'bloom' && v.k > 0 && v.k < 1 && !phases(log).includes('bloom');
    run(ph, 1);
    check('at the end of its path it blooms: a flower opens there', opening && v.k === 1 && v.len === v.way.total && phases(log) === 'shut,bloom', `${v.state} ${v.k}: ${phases(log)}`);
    at(b, LONG - 5, 200);
    run(ph, 0.1);
    check('in bloom it is wood all the way', v.len === v.way.total && b.vy < 0 && phases(log) === 'shut,bloom,touch', phases(log));
    aim(b, { x: 30, y: 54, vy: 150 });
    run(ph, 0.05);
    const e = log.find((x) => x.phase === 'flower');
    check('a ball that hits the flower scatters its seeds, and is paid for it', !!e && e.ball === b && e.x === 30 && e.y === 60 && b.vy < 0 && part.score.vine(e) === 5000 && part.score.vine({ ...e, def: { bloom: 800 } }) === 800, phases(log));
    run(ph, 0.6);
    check('then the vine withers back to its root', v.len === 0 && v.state === 'rest' && phases(log) === 'shut,bloom,touch,flower,wither,open', `${v.len.toFixed(1)} ${v.state}: ${phases(log)}`);
    aim(b, { x: 20, y: 50, vy: 200 });
    run(ph, 0.1);
    check('and is no wall while it does', b.y > 62);
    aim(b, { x: 44, y: 30 });
    run(ph, 3);
    check('after `rest` seconds it sprouts again', v.state === 'grow' && v.len > 4 && phases(log).endsWith('open,sprout'), `${v.len.toFixed(1)}: ${phases(log)}`);
  }
  {
    const { ph } = vine({ rate: 5, start: 6 });
    const v = ph.parts.get('v');
    const [x, y] = spot(v.way, 9);
    const b = aim(ph.spawnBall(x, y, 0, 0), {});
    run(ph, 2);
    const gap = Math.hypot(b.x - spot(v.way, v.len)[0], b.y - spot(v.way, v.len)[1]);
    check('it never grows onto a ball: it waits', v.len > 6 && v.len < 7.6 && Math.abs(b.x - x) < 0.01 && gap >= b.r + half(v.cfg, 0), `${v.len.toFixed(2)} cm, ${gap.toFixed(2)} from the ball`);
    aim(b, { x: 44, y: 30 });
    run(ph, 1);
    check('and grows on when the ball has gone', v.len > 10);
    aim(b, { x: 30 - 0.447 * 2.6, y: 60 + 0.894 * 2.6 }); // beside where the flower will be, clear of the stem
    run(ph, 3);
    const shut = v.state === 'bloom' && v.k < 0.5;
    aim(b, { x: 44, y: 30 });
    run(ph, 1.5);
    check('nor does its flower open on one', shut && v.k === 1, `${shut}, ${v.k}`);
  }
  {
    const room = [[4, 52], [14, 58], [30, 66], [30, 90], [4, 90]];
    const { ph, log } = vine({ rate: 10, start: 10, door: 18, room });
    const v = ph.parts.get('v');
    const b = aim(ph.spawnBall(16, 70, 0, 0), {});
    run(ph, 2);
    const waits = v.len === 18 && v.state === 'grow' && v.shut && phases(log) === 'shut';
    aim(b, { x: 44, y: 30 });
    run(ph, 2);
    const closes = v.state === 'bloom' && v.k === 1;
    aim(b, { x: 16, y: 70 });
    run(ph, 0.2);
    check('it never closes the last way out of a place where a ball is: it stops at its `door`', waits && closes, `${waits}, ${closes}`);
    check('and draws back to it when a ball is in there after all', v.len === 18 && v.state === 'grow' && v.k === 0, `${v.len.toFixed(2)} ${v.state}`);
    const open = bench({ vines: [{ id: 'v', path: WAY, rate: 10, start: 10, door: 18 }], physics: LEVEL });
    bystander(open.ph);
    run(open.ph, 0.5);
    const early = phases(open.log);
    run(open.ph, 0.6);
    open.ph.setPart('v', true, { len: 12 });
    run(open.ph, 0.3);
    check('from its `door` on it says that it is shut, and when it is open again', early === '' && phases(open.log) === 'shut,wither,open', `${early}| ${phases(open.log)}`);
  }
  {
    const { ph, log } = vine({ rate: 2 });
    const v = ph.parts.get('v');
    bystander(ph);
    ph.setPart('v', false);
    run(ph, 1);
    const off = v.len;
    ph.setPart('v', true, { rate: 3 });
    run(ph, 1);
    const fast = v.len;
    ph.setPart('v', true, { len: 14 });
    run(ph, 0.2);
    const up = v.len;
    run(ph, 0.5);
    check('off, it stops growing; the rules can make it grow faster', off === 0 && Math.abs(fast - 6) < 0.1, `${off}, ${fast.toFixed(2)}`);
    check('or let it shoot up at once, as far as they say', up >= 14 && up < 14.8 && v.len > 14 && v.len < 18, `${up.toFixed(2)}, then ${v.len.toFixed(2)}`);
    ph.setPart('v', true, { len: 5 });
    run(ph, 0.3);
    const down = v.len;
    ph.setPart('v', true, { bloom: true });
    run(ph, 1.5);
    const bloomed = v.state === 'bloom' && v.k === 1;
    ph.setPart('v', true, { wither: true });
    run(ph, 0.5);
    check('or wither it to a length, let it bloom, and wither it to its root', Math.abs(down - 5) < 0.01 && bloomed && v.len === 0 && v.state === 'rest' && log.filter((e) => e.phase === 'wither').every((e) => e.by === 'rules'), `${down.toFixed(2)}, ${bloomed}, ${v.len} ${v.state}`);
    ph.setPart('v', true, { rate: 3 });
    ph.fresh();
    check('a new ball finds it as the table has it', v.len === 0 && v.pace === 1 && v.state === 'grow');
    const grown = vine({ start: 99 }).ph.parts.get('v');
    const some = vine({ start: 6 }).ph.parts.get('v');
    check('`start` says how long that is', grown.state === 'bloom' && grown.k === 1 && grown.len === grown.way.total && some.len === 6 && some.state === 'grow');
  }
  {
    const { ph, log } = vine({ rate: 4, start: 16 }, { vines: { frost: 2, frosts: 2 } });
    const v = ph.parts.get('v');
    const F = frostOf(ph);
    ph.action(true);
    ph.action(false);
    const idle = F.left === 2 && !phases(log);
    const b = bystander(ph);
    ph.action(true);
    ph.action(false);
    ph.action(true);
    run(ph, 1);
    check('the launch button brings a frost while a ball is in play: nothing grows', idle && F.left === 1 && v.len === 16 && phases(log) === 'frost' && log.find((e) => e.phase === 'frost').sec === 2 && log.find((e) => e.phase === 'frost').left === 1, `${idle}, ${F.left}, ${v.len}: ${phases(log)}`);
    at(b, 3, 200);
    run(ph, 0.1);
    const e = log.find((x) => x.phase === 'break');
    check('frozen, it breaks off wherever a ball hits it, wood and all, for twice the points', !!e && v.len < 3 && b.vy > 0 && part.score.vine(e) === Math.round((100 * e.cut) / 10) * 10, `${v.len.toFixed(2)}: ${phases(log)}`);
    aim(b, { x: 44, y: 30 });
    run(ph, 1.2);
    const thawed = phases(log) === 'frost,break,thaw';
    run(ph, 1.5);
    check('after `frost` seconds it thaws and grows on', thawed && v.len > 3, `${phases(log)}, ${v.len.toFixed(2)}`);
    ph.action(true);
    ph.action(false);
    run(ph, 2.5);
    ph.action(true);
    check('there are `frosts` of them for each ball', F.left === 0 && F.n === 2 && phases(log).endsWith('thaw,frost,thaw'), `${F.left}, ${F.n}`);
    ph.setPart('v', true, { frosts: 1 });
    const more = F.left;
    ph.setPart('v', true, { frost: 3 });
    check('the rules can give another one, or bring a frost themselves', more === 1 && F.left === 1 && F.until > ph.time + 2.9 && F.n === 3);
    ph.fresh();
    check('a new ball begins without frost, and with all of them', F.left === 2 && F.until < ph.time);
    const quiet = vine({ start: 10 }, { vines: { button: false } });
    bystander(quiet.ph);
    quiet.ph.action(true);
    const none = vine({ start: 10 }, { vines: { frost: 0 } });
    bystander(none.ph);
    none.ph.action(true);
    check('with `button` false or `frost` 0 the launch button does nothing', !phases(quiet.log) && !phases(none.log));
  }
  {
    // a vine that comes off the left wall and rises: a ball that rolls down it ends in the corner
    const { ph, log } = bench({ vines: [{ id: 'v', path: [[0.4, 50], [12, 56]], start: 99, flower: 0 }] });
    const v = ph.parts.get('v');
    const b = ph.spawnBall(8, 57, 0, 0);
    run(ph, 1.5);
    const lies = b.x < 3 && b.y > 50 && Math.hypot(b.vx, b.vy) < 5 && v.len === v.way.total;
    run(ph, 4, () => ph.balls.length > 0);
    check('a ball that comes to lie against it is let go: the vine gives way there', lies && phases(log).includes('yield') && !ph.balls.length, `${lies}: ${phases(log)}, ${ph.balls.length} left`);
    const still = vine({ start: 99, flower: 0 });
    const s = still.ph.parts.get('v');
    const r = bystander(still.ph);
    at(r, 10, 150);
    run(still.ph, 0.1);
    check('with `flower` 0 it never blooms, but stays as it is once it has grown all the way', s.state === 'grow' && s.full && s.len === s.way.total && r.vy < 0 && phases(still.log) === 'touch', `${s.state} ${s.full} ${s.len} ${r.vy.toFixed(0)} ${phases(still.log)}`);
    at(r, LONG - 1.5, 200);
    run(still.ph, 0.1);
    check('grown, it is wood to its tip', s.len === s.way.total && r.vy < 0, `${s.len.toFixed(2)} ${r.vy.toFixed(0)}`);
    const ivy = vine({ rate: 20, start: 15, flower: 0 });
    bystander(ivy.ph);
    run(ivy.ph, 1);
    check('and says so when it has', phases(ivy.log) === 'shut,grown', phases(ivy.log));
    const kept = vine({ start: 6, keep: 5, tender: 7 });
    const k = kept.ph.parts.get('v');
    const q = bystander(kept.ph);
    kept.ph.setPart('v', false);
    at(q, 5.6, 200);
    run(kept.ph, 0.1);
    at(q, 2, 200);
    run(kept.ph, 0.1);
    check('no ball cuts the `keep` cm at its root', k.len === 5 && q.vy < 0, `${k.len}`);
  }
  {
    const w = course([[10, 50], [20, 60], [30, 50]]);
    const gaps = w.at.slice(1).map((s, i) => s - w.at[i]);
    const [x, y, tx, ty] = spot(w, w.total / 2);
    check('its course is a smooth curve through the points of its path, in even steps', w.pts[0].join() === '10,50' && w.pts.at(-1).join() === '30,50' && Math.max(...gaps) < 1.1 && Math.min(...gaps) > 0.85 && Math.abs(x - 20) < 0.1 && Math.abs(y - 60) < 0.2 && Math.abs(tx - 1) < 0.01 && Math.abs(ty) < 0.1, `${gaps.length} steps of ${Math.min(...gaps).toFixed(2)} to ${Math.max(...gaps).toFixed(2)} cm, the middle at ${x.toFixed(2)}, ${y.toFixed(2)} going ${tx.toFixed(2)}, ${ty.toFixed(2)}`);
    check('the tip is half as thick as the wood', half({ w: 1.2, tender: 7 }, 0) === 0.3 && half({ w: 1.2, tender: 7 }, 7) === 0.6 && half({ w: 1.2, tender: 7 }, 30) === 0.6);
  }
  {
    const L = benchLayout({});
    const wrong = (d) => part.check({ id: 'p', ...d }, L).join('; ');
    check('it tells its author what would not work', !wrong({ path: WAY }) && /needs a `path`/.test(wrong({})) && /needs a `path`/.test(wrong({ path: [[10, 50]] })) && /leaves the table/.test(wrong({ path: [[10, 50], [70, 60]] })) && /between 3 and 80/.test(wrong({ path: [[10, 50], [11, 51]] }))
      && /runs level/.test(wrong({ path: [[10, 50], [20, 50.4]] })) && /flower must be 0/.test(wrong({ path: WAY, flower: 0.5 })) && /door must be/.test(wrong({ path: WAY, door: 40 })) && /no `door`/.test(wrong({ path: WAY, room: [[0, 0], [9, 0], [9, 9]] })) && /three points/.test(wrong({ path: WAY, door: 9, room: [[0, 0]] })) && !wrong({ path: WAY, door: 9, room: [[0, 0], [9, 0], [9, 9]] }));
    const says = (d) => checkTable({ vines: [{ id: 'p', path: WAY, ...d }] }).join('; ');
    check('and what a slip of the pen is', /"rate" must be a number/.test(says({ rate: '2' })) && /"button" must be true or false/.test(says({ button: 3 })) && /"room" must be a list/.test(says({ room: 7, door: 3 })) && /"door" must be a number/.test(says({ door: 'x' })) && /"tendr" is not known/.test(says({ tendr: 5 })) && !says({ door: 9, room: [[0, 0], [9, 0], [9, 9]], color: '#3fae5a', colors: ['#3fae5a', '#ff4fa3'] }), says({ rate: '2', button: 3, room: 7, door: 'x', tendr: 5 }));
    goodAdvice(check, 'vines', [[{ path: WAY, rate: 90 }, 'rate', 'rate must be between 0.05 and'], [{ path: WAY, w: 5 }, 'w', 'w must be between 0.6 and'], [{ path: WAY, tender: 1 }, 'tender', 'tender must be between']]);
  }
  anySize(check, { bench, run }, { vines: [{ id: 'v', path: WAY, start: 99 }], physics: LEVEL }, [30, 54, 0, 150], 0.1, (w) => w.count('vine', (e) => e.phase === 'flower') === 1);
  anew(check, { bench }, 'vines', { path: WAY });
  heard(check, part, [['vine', { phase: 'cut', speed: 200, cut: 5 }], ['vine', { phase: 'break', speed: 200, cut: 9 }], ['vine', { phase: 'touch', speed: 120 }], ['vine', { phase: 'flower', speed: 150 }], ['vine', { phase: 'bloom' }], ['vine', { phase: 'shut' }], ['vine', { phase: 'grown' }],
    ['vine', { phase: 'wither', by: 'rules' }], ['vine', { phase: 'sprout' }], ['vine', { phase: 'frost' }], ['vine', { phase: 'thaw' }]]);
  {
    const quiet = [];
    part.sound.vine({ phase: 'wither', by: 'flower', x: 26 }, (v) => quiet.push(v), () => 0);
    part.sound.vine({ phase: 'open', x: 26 }, (v) => quiet.push(v), () => 0);
    check('a vine that withers because its flower was hit leaves the sound to the flower', !quiet.length);
  }
  soak(check, { bench, run }, { vines: [...example.vines, { id: 'door', path: [[51.5, 70], [48, 64], [45, 60]], rate: 6, door: 5, room: [[44, 62], [52, 70], [52, 90], [44, 90]] }, { id: 'weed', path: [[20, 40], [30, 46]], rate: 8, start: 4 }] });
}
