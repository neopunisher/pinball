// Monte Carlo playtest: a flipper bot plays 150 balls on every machine and reports how each one plays:
// where the ball spends its time, what it reaches, how long it lives and where it drains.
// Run: npm run heatmap [-- machine ...] [--balls=150] [--grid]     (no machine named = all of them and the house table)
// If something has not been reached by then it plays on, up to four times as many, before calling it unreachable.
// A machine that opens parts by its rules or plugins, or lets the ball fly out, fails here without being wrong: see playtest.mjs.
// Pictures go to heatmaps/<id>.svg. Random numbers are seeded, so the same table always gives the same answer.
// Only the table is played: no story, plugins or ball save, and magnets stay off (a pass over one counts as reaching it).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Physics } from '../src/core/physics.js';
import { loadLayout } from './sim-lib.mjs';
import { listMachineIds, MACHINES_DIR } from './machines-lib.mjs';

const CELL = 2; // cm
const LIFE = 120; // s: a ball still in play after this is counted as alive, not stuck
const OUT = new URL('../heatmaps/', import.meta.url).pathname;
const DT = 1 / 60;

/** Everything a ball should be able to reach, with where to write its count on the picture. */
function targets(L) {
  const mid = (o) => ({ x: (o.a[0] + o.b[0]) / 2, y: (o.a[1] + o.b[1]) / 2 });
  const at = (o) => (o.a ? mid(o) : o.tri ? { x: (o.tri[0][0] + o.tri[2][0]) / 2, y: (o.tri[0][1] + o.tri[2][1]) / 2 } : o.entry || { x: o.path?.[0][0] ?? o.x, y: o.path?.[0][1] ?? o.y });
  const of = (kind, list) => list.map((o) => ({ kind, id: o.id, x: at(o).x, y: at(o).y }));
  return [
    ...of('bumper', L.bumpers), ...of('sling', L.slings), ...of('standup', L.standups), ...of('drop', L.drops), ...of('rollover', L.rollovers),
    ...of('spinner', L.spinners), ...of('kicker', L.kickers), ...of('hole', L.holes), ...of('bash', L.toys.filter((t) => t.r > 0)),
    ...of('ramp', L.ramps.filter((r) => r.kind !== 'tunnel')), ...of('tunnel', L.ramps.filter((r) => r.kind === 'tunnel')), ...of('magnet', L.magnets),
  ];
}

function play(L, least) {
  let seed = 12345;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  Math.random = rnd; // the engine rolls its own dice for kick-outs; this is a worker, so nobody else is affected
  const list = targets(L);
  const hits = Object.fromEntries(list.map((t) => [`${t.kind}:${t.id}`, 0]));
  const cols = Math.ceil(L.width / CELL);
  const rows = Math.ceil(L.length / CELL);
  const grid = new Array(cols * rows).fill(0);
  const drains = { left: 0, middle: 0, right: 0 };
  const lives = [];
  const stuck = [];
  let alive = 0;
  let escaped = 0;
  const [flipL, flipR] = ['left', 'right'].map((key) => L.flippers.find((f) => f.key === key));

  let balls = 0;
  while (balls < least || (balls < least * 4 && Object.values(hits).includes(0))) {
    balls++;
    const resets = []; // the game stands a finished drop bank up again after 1.4 s
    const ph = new Physics(L, (n, e) => {
      if ((n === 'ramp' || n === 'tunnel') && e.phase !== 'exit') return; // a ramp counts when the ball makes it over
      const key = `${n}:${e.id}`;
      if (n !== 'magnet' && key in hits) hits[key]++;
      if (n === 'drop' && ph.drops.every((d) => d.def.bank !== e.bank || d.down)) resets.push([ph.time + 1.4, e.bank]);
    });
    const b = ph.serve();
    const over = new Set();
    const release = {};
    let pull = 0.3; // seconds until the plunger is let go; the ball settles first
    let life = 0;
    let still = 0;
    let gone = false;
    const plunge = () => { ph.plungerPull(true); pull = 0.45 + rnd() * 0.65; };
    for (let i = 0; i < 18; i++) ph.step(DT);
    plunge();
    while (b.alive && life < LIFE) {
      ph.step(DT);
      if (!b.alive) break;
      if (pull > 0 && (pull -= DT) <= 0) ph.plungerPull(false);
      const inLane = b.x > L.laneX && !b.ride && !b.held;
      const speed = Math.hypot(b.vx, b.vy);
      if (inLane && pull <= 0 && b.y < 9 && speed < 2 && ph.plunger.vy === 0) plunge(); // a soft plunge came back
      if (!inLane) life += DT;
      if (!Number.isFinite(b.x + b.y) || b.x < -3 || b.x > L.width + 3 || b.y > L.length + 3) { gone = true; break; }
      while (resets.length && resets[0][0] <= ph.time) ph.resetDrops(resets.shift()[1]);

      // the bot: when a ball comes down onto a flipper it usually presses the button, and lets go a quarter second later
      for (const key of ['left', 'right']) if (release[key] && ph.time > release[key]) { ph.setFlipper(key, false); release[key] = 0; }
      if (!b.ride && !b.held) {
        for (const { def: d } of ph.flippers) {
          const dx = (b.x - d.x) * d.dir;
          const near = b.y < d.y + 7 && b.y > d.y - 1 && dx > 0 && dx < d.len + 1.5 && b.vy < 20;
          if (near && !release[d.key] && rnd() < 0.5) { ph.setFlipper(d.key, true); release[d.key] = ph.time + 0.25; }
        }
        for (const m of L.magnets) {
          const inside = Math.hypot(b.x - m.x, b.y - m.y) < m.r;
          if (inside && !over.has(m.id)) hits[`magnet:${m.id}`]++;
          if (inside) over.add(m.id); else over.delete(m.id);
        }
        if (!inLane) {
          const c = Math.floor(b.x / CELL);
          const r = Math.floor(b.y / CELL);
          if (c >= 0 && c < cols && r >= 0 && r < rows) grid[r * cols + c]++;
        }
      }
      still = !b.ride && !b.held && pull <= 0 && speed < 2 && !(inLane && b.y < 9) ? still + DT : 0;
      if (still > 8) break;
    }
    if (gone) escaped++;
    else if (still > 8) stuck.push([+b.x.toFixed(1), +b.y.toFixed(1)]);
    else if (b.alive) alive++;
    else drains[b.x < flipL.x ? 'left' : b.x > flipR.x ? 'right' : 'middle']++;
    lives.push(life);
  }
  lives.sort((a, b) => a - b);
  const pct = (p) => lives[Math.floor((lives.length - 1) * p)];
  return { balls, cols, rows, grid, drains, alive, escaped, stuck, life: { p10: pct(0.1), median: pct(0.5), p90: pct(0.9) }, targets: list.map((t) => ({ ...t, perBall: hits[`${t.kind}:${t.id}`] / balls })) };
}

/** The playfield art, dimmed, with the heat on top and hits per ball beside each target. */
async function picture(id, L, r) {
  const skin = id === 'classic' ? null : JSON.parse(await readFile(`${MACHINES_DIR}${id}/skin.json`, 'utf8').catch(() => '{}'));
  const file = skin?.playfield?.art;
  const art = file && (await readFile(`${MACHINES_DIR}${id}/${file}`).catch(() => null));
  const type = file && { svg: 'svg+xml', jpg: 'jpeg' }[file.split('.').pop()] || file?.split('.').pop();
  const top = [...r.grid].sort((a, b) => b - a)[Math.floor(r.grid.length * 0.01)] || 1; // 99th percentile, so one hot corner does not flatten the rest
  const cells = r.grid.map((v, i) => {
    if (!v) return '';
    const h = Math.min(1, v / top) ** 0.6;
    const light = 24 + h * 62;
    return `<rect x="${(i % r.cols) * CELL}" y="${L.length - (Math.floor(i / r.cols) + 1) * CELL}" width="${CELL}" height="${CELL}" fill="hsl(${(8 + h * 44).toFixed(0)} 100% ${light.toFixed(0)}%)" opacity="${(0.12 + h * 0.75).toFixed(2)}"/>`;
  }).join('');
  const walls = L.walls.map((w) => `<polyline points="${w.pts.map(([x, y]) => `${x.toFixed(2)},${(L.length - y).toFixed(2)}`).join(' ')}"/>`).join('');
  const placed = [];
  const labels = r.targets.filter((t) => t.kind !== 'tunnel').map((t) => {
    const x = Math.min(L.width - 2.5, Math.max(2.5, t.x));
    let y = L.length - t.y;
    while (placed.some(([px, py]) => Math.abs(px - x) < 4.3 && Math.abs(py - y) < 2.3)) y += 0.5; // neighbours step down instead of overlapping
    placed.push([x, y]);
    return `<g><title>${t.kind} ${t.id}</title><rect x="${x - 2.1}" y="${y - 1.1}" width="4.2" height="2.2" rx="0.5" fill="${t.perBall ? '#0b1020' : '#c4123a'}" opacity="0.85"/><text x="${x}" y="${y + 0.6}" text-anchor="middle">${t.perBall >= 10 ? t.perBall.toFixed(0) : t.perBall.toFixed(2)}</text></g>`;
  }).join('');
  const n = r.balls / 100;
  const head = [`${id}: ${r.balls} balls, half last over ${r.life.median.toFixed(0)} s`, `drains: left ${(r.drains.left / n).toFixed(0)}%, middle ${(r.drains.middle / n).toFixed(0)}%, right ${(r.drains.right / n).toFixed(0)}%`, 'brighter = more time; numbers = hits per ball'];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L.width * 12}" height="${(L.length + 10) * 12}" viewBox="0 -10 ${L.width} ${L.length + 10}" font-family="Helvetica, Arial, sans-serif" font-size="1.7" fill="#fff">
<rect y="-10" width="${L.width}" height="${L.length + 10}" fill="#0b1020"/>${head.map((s, i) => `<text x="1.5" y="${-7.2 + i * 2.7}" font-size="${i ? 1.8 : 2.2}">${s}</text>`).join('')}
${art ? `<image width="${L.width}" height="${L.length}" opacity="0.4" href="data:image/${type};base64,${art.toString('base64')}"/>` : ''}
<g shape-rendering="crispEdges">${cells}</g><g fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="0.25">${walls}</g>${labels}</svg>\n`;
}

/** What is wrong with how a machine plays. Empty = nothing. */
export function problems(r) {
  const out = [];
  if (r.escaped) out.push(`${r.escaped} balls left the table`);
  if (r.stuck.length) out.push(`${r.stuck.length} balls got stuck at ${r.stuck.slice(0, 5).map((p) => `(${p})`).join(' ')}`);
  const never = r.targets.filter((t) => !t.perBall).map((t) => `${t.kind} ${t.id}`);
  if (never.length) out.push(`never reached: ${never.join(', ')}`);
  return out;
}

if (!isMainThread) {
  parentPort.postMessage(play(await loadLayout(workerData.id), workerData.balls));
} else {
  const args = process.argv.slice(2);
  const balls = +(args.find((a) => a.startsWith('--balls='))?.slice(8) ?? 150);
  const all = ['classic', ...(await listMachineIds())];
  const named = args.filter((a) => !a.startsWith('--'));
  const unknown = named.filter((id) => !all.includes(id));
  if (unknown.length || !Number.isInteger(balls) || balls < 1) {
    console.error(unknown.length ? `no machine called ${unknown.join(', ')}. Pick from: ${all.join(', ')}` : '--balls needs a whole number above 0');
    process.exit(2);
  }
  await mkdir(OUT, { recursive: true });
  let failed = 0;
  await Promise.all((named.length ? named : all).map(async (id) => {
    const r = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { id, balls } }).once('message', ok).once('error', no));
    await writeFile(`${OUT}${id}.svg`, await picture(id, await loadLayout(id), r));
    const bad = problems(r);
    if (bad.length) failed++;
    const { p10, median, p90 } = r.life;
    const lines = [
      `${bad.length ? 'FAIL' : 'PASS'}  [${id}] playtest: ${r.balls} balls, everything reached, none stuck  ${bad.join('; ')}`,
      `      ball life ${p10.toFixed(1)} / ${median.toFixed(1)} / ${p90.toFixed(1)} s (p10 / median / p90), drains left ${r.drains.left} middle ${r.drains.middle} right ${r.drains.right}, still in play after ${LIFE} s: ${r.alive}`,
      `      hits per ball: ${[...r.targets].sort((a, b) => a.perBall - b.perBall).map((t) => `${t.id} ${t.perBall.toFixed(2)}`).join(', ')}`,
    ];
    if (args.includes('--grid')) {
      const total = r.grid.reduce((a, b) => a + b, 0) || 1;
      lines.push(`      share of time, % per ${CELL} cm cell, top of the table first`);
      for (let y = r.rows - 1; y >= 0; y--) lines.push(String(y * CELL).padStart(5) + ' ' + r.grid.slice(y * r.cols, (y + 1) * r.cols).map((v) => (v / total < 0.0005 ? '  . ' : ((v / total) * 100).toFixed(1).padStart(4))).join(''));
    }
    console.log(lines.join('\n'));
  }));
  console.log(failed ? `\n${failed} FAILED` : '\nall passed', ` pictures in heatmaps/`);
  process.exit(failed ? 1 : 0);
}
