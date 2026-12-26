// What the game's own meter (src/render/meter.js) says of every table. Each is opened in a browser and played for a while in
// real time, as a visitor's browser plays it, and what it would tell the site (the count 'game_perf', see src/stats.js) is
// printed, the table that keeps up worst first.
//
//   npm run meter                             every table and the room, as a phone: 390x844 at 3 pixels a point, the processor four times slower
//   npm run meter -- caldera row-g arcade     just these (arcade: the room, walked through)
//   npm run meter -- --desktop                a 1440x900 window with a mouse and the processor as it is
//   npm run meter -- --secs 20 --cpu 6        for longer, and slower still
//   npm run meter -- --tier low               as a phone that the game takes for a slow one (see render/quality.js)
//   npm run meter -- --json                   the numbers, for a script
//
// The graphics card stays this computer's, and it idles through a phone's picture: what a picture costs a phone's card is
// measured by npm run perf. What this tells is what each table asks of the processor (step, draw), how much it has drawn
// (calls, tris), and whether its pictures came in time here. Keep other work off the computer while it runs: the times move
// with what else it does, by as much as a factor of two from one run to the next, so compare tables within one run.
import { open } from './browser-lib.mjs';
import { listMachineIds } from './machines-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, d = null) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const desktop = flag('desktop');
const json = flag('json');
const [width, height] = opt('size', desktop ? '1440x900' : '390x844').split('x').map(Number);
const dpr = +opt('dpr', desktop ? 2 : 3);
const cpu = +opt('cpu', desktop ? 1 : 4);
const secs = +opt('secs', 12);
const tier = opt('tier');
const ids = args.length ? args : ['classic', ...(await listMachineIds()), 'arcade'];

// in the page: somebody who keeps a ball on the table, and begins anew when the game is over. The site is told nothing while
// the tool plays, so every picture is kept for the end.
const PLAY = `
  const P = __pinball;
  P.plugins.disable('fx-replay', false); // a replay holds the table still
  P.bus.offOwner('stats');
  let pulls = false;
  P.bus.on('frame', () => {
    const ph = P.physics;
    if (P.game.entry) { P.game.entry = null; P.game.state.mode = 'attract'; }
    if (!/ready|play|bonus/.test(P.game.state.mode)) return P.game.start();
    const waits = !!ph.waiting;
    if (waits !== pulls && (!waits || ph.plunger.pull === 0 || ph.plunger.pull > 0.9)) P.game.plunger((pulls = waits && ph.plunger.pull === 0));
    for (const f of ph.flippers) {
      const d = f.def;
      const near = ph.balls.some((b) => !b.held && !b.ride && Math.abs(b.x - (d.x + d.dir * d.len * 0.55)) < d.len * 0.6 && b.y > d.y - 2 && b.y < d.y + 7 && b.vy < 20);
      if (near !== f.pressed) P.game.flipper(d.key, near);
    }
  }, 'meter');
  P.game.start();
  return 1`;
// in the room: somebody who walks from machine to machine without a rest
const WALK = `
  const A = __arcade;
  const to = A.spots.filter((m) => !m.add).map((m) => m.id);
  let i = 0;
  setInterval(() => A.walkTo(to[(i += 3) % to.length]), 700);
  return 1`;

const rows = [];
const failed = [];
const query = tier ? 'tier=' + tier : '';
const s = await open(ids[0] === 'arcade' ? '' : ids[0], { width, height, dpr, mobile: !desktop, query, wait: false }); // the first of them is on its way
try {
  for (const id of ids) {
    const room = id === 'arcade';
    try {
      await s.send('Emulation.setCPUThrottlingRate', { rate: 1 }); // it loads as fast as it can: that is not what is looked at
      if (id !== ids[0]) await s.goto(room ? '' : id, query);
      await s.until(room ? 'window.__arcade && __arcade.came.length >= __arcade.spots.filter((m) => !m.add).length' : 'window.__pinball', 120);
      await s.eval(room ? WALK : PLAY);
      await s.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      await s.sleep(2000); // the first ball is on its way, or the first steps are taken
      await s.eval(`${room ? '__arcade' : '__pinball'}.meter.clear(); return 1`);
      await s.sleep(secs * 1000);
      const said = await s.eval(`return ${room ? '__arcade' : '__pinball'}.tell(0)`);
      if (!said) throw new Error('no pictures were counted: the page stood still, or was out of sight');
      const errors = s.errors();
      rows.push({ id, ...said, ...(errors.length ? { errors } : {}) });
      if (!json) process.stderr.write(`${id}: ${said.grade}, ${said.fps} pictures a second\n`);
    } catch (e) {
      failed.push(`${id}: ${e.message.split('\n')[0]}`);
    }
  }
} finally {
  await s.close();
}

// the worst first: by the word, then by the late pictures in whole hundredths, then by what the page needed for a picture
const RANK = { jerky: 2, uneven: 1, smooth: 0 };
rows.sort((a, b) => RANK[b.grade] - RANK[a.grade] || Math.round(b.late) - Math.round(a.late) || b.step_ms + b.draw_ms - (a.step_ms + a.draw_ms));
if (json) console.log(JSON.stringify({ width, height, dpr, cpu, secs, tier, rows, failed }));
else if (rows.length) {
  const r0 = rows[0];
  console.log(`\n${width}x${height} at ${dpr}, ${desktop ? 'a mouse' : 'fingers'}, processor ${cpu} times slower; ${secs} s of play each`);
  console.log(`${r0.card}, ${r0.cores} cores${r0.mem ? `, ${r0.mem} GB` : ''}, a screen of ${r0.hz} pictures a second`);
  const cols = [['fps', 'fps', 1], ['ms', 'ms', 1], ['p95', 'p95', 1], ['p99', 'p99', 1], ['worst', 'worst', 0], ['late %', 'late', 1], ['halts', 'hitches', 0], ['step ms', 'step_ms', 2], ['draw ms', 'draw_ms', 2], ['cpu p95', 'cpu_p95', 1], ['calls', 'calls', 0], ['tris k', (r) => r.tris / 1000, 0]];
  const wide = Math.max(...rows.map((r) => r.id.length), 5) + 2;
  console.log(`${'table'.padEnd(wide)}${'grade'.padEnd(8)}${cols.map(([h]) => h.padStart(9)).join('')}  drawn at`);
  for (const r of rows) console.log(`${r.id.padEnd(wide)}${r.grade.padEnd(8)}${cols.map(([, k, n]) => (typeof k === 'function' ? k(r) : r[k]).toFixed(n).padStart(9)).join('')}  ${r.px}${r.tier ? ` ${r.tier}` : ''}${r.held ? ', held back' : ''}`);
  for (const r of rows) if (r.errors) console.log(`${r.id}: page errors: ${r.errors.join(' | ')}`);
}
for (const f of failed) console.log(`FAILED  ${f}`);
process.exit(failed.length ? 1 : 0);
