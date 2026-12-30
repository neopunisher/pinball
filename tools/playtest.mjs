// Bots play whole games on every machine, rules and all, and report how it plays. A line starting with ! misses
// the mark for a table that is fun for somebody who is not an expert (see MARKS).
//   npm run playtest                                 every machine
//   npm run playtest -- beacon-point hollow-manor    just these
//   --games 8       games per machine                --skill 0.7   0 = flails, 1 = traps the ball and aims
//   --react 0.25    seconds until a bot takes in that a ball was thrown back or let go (0: at once)
//   --nudge         bots shove the table to save a ball, as far as they can without a tilt
//   --shots         only the shot map: what each flipper can hit from a trapped ball. A×3 77–72° = three timings in a
//                   row, 20 ms apart, reach A, leaving the bat at those angles (90 = straight up the table)
//   --trace flipL   every one of those shots in detail: how it is hit, where it goes, what it touches first
//   --heat          also a map of where the balls spend their time (% per 4 cm square)
//   --try "m.layout.physics.tiltDeg = 6.9; m.rules.story.qualify.count = 2"
//                   play it a second time with this change, made in memory only. Bots scatter: believe a difference
//                   only after 40 games or more
import { fileURLToPath } from 'node:url';
import { player, shotMap } from './bots.mjs';
import { listMachineIds } from './machines-lib.mjs';
import { runParts } from './run-parts.mjs';
import { headlessGame } from './sim-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); return i >= 0 && !!args.splice(i, 1); };
const one = opt('one');
const games = +opt('games', 6);
const skill = +opt('skill', 0.6);
const react = +opt('react', 0);
const nudge = flag('nudge');
const shotsOnly = flag('shots');
const trace = opt('trace');
const heat = flag('heat');
const tried = opt('try');
const change = tried ? new Function('m', tried) : null;

const MARKS = {
  ball: [22, 60], // seconds: the middle ball. Shorter is frustrating, much longer is dull
  short: 0.2, // at most this share of balls may be over within 10 s
  drain: 0.55, // at most this share lost in one place (left, middle, right)
  shot: 0.25, // hits per ball on every shot the story needs
  started: 0.5, // story chapters started per ball
  finished: 0.15, // ... and finished
  source: 0.45, // at most this share of all points from one kind of thing
  finale: [0.8, 6], // the finale pays this many times the points of a middle ball
  long: 200, // seconds a ball, over a whole game: it has to end some time
  jackpots: 0.6, // at most this share of them on one shot
};

if (!one) {
  const ids = args.length ? args : ['classic', ...(await listMachineIds())];
  const run = (id, more = []) => ({ name: id + (more.length ? ', with the change' : ''), args: [fileURLToPath(import.meta.url), '--one', id, '--games', games, '--skill', skill, '--react', react, ...(nudge ? ['--nudge'] : []), ...(shotsOnly ? ['--shots'] : []), ...(trace ? ['--trace', trace] : []), ...(heat ? ['--heat'] : []), ...more].map(String) });
  const done = await runParts(ids.flatMap((id) => [run(id), ...(tried ? [run(id, ['--try', tried])] : [])]));
  process.exit(done.some((d) => d.code) ? 1 : 0);
}

const pick = (list, q) => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] : NaN);
const probe = await headlessGame(one, { change });
const L = probe.layout;

if (trace) {
  for (const s of shotMap(L, trace)) console.log(`  ${s.along.toFixed(1).padStart(4)} cm along  ${String(s.deg).padStart(3)}°  ${s.speed} cm/s  ${s.path.slice(0, 12).map(([x, y]) => `${x.toFixed(0)},${y.toFixed(0)}`).join(' ')}   ${s.met.slice(1, 5).join(' > ')}`);
  process.exit(0);
}

// ---- what each flipper can hit
const maps = Object.fromEntries(L.flippers.map((f) => [f.id, shotMap(L, f.id)]));
for (const f of L.flippers) {
  const spans = [];
  for (const s of maps[f.id]) {
    const last = spans[spans.length - 1];
    const hit = s.hit || '-';
    if (last && last.hit === hit) { last.b = s; last.n++; } else spans.push({ hit, a: s, b: s, n: 1 });
  }
  console.log(`  ${f.id.padEnd(6)} ${spans.map((s) => `${s.hit}${s.n > 1 ? '×' + s.n : ''} ${s.a.deg}${s.n > 1 ? '–' + s.b.deg : ''}°`).join('  ')}`);
}
if (shotsOnly) process.exit(0);

// ---- whole games
const hits = {};
const balls = [];
const scores = [];
const drains = { left: 0, right: 0, middle: 0 };
const chapters = { start: 0, complete: 0 };
const each = new Map(); // chapter → how often it was started and finished
let outlanes = 0;
const points = {};
const problems = new Map();
const bad = (what) => problems.set(what, (problems.get(what) || 0) + 1);
let saves = 0;
let multi = 0;
let total = 0;
const squares = new Map();
for (let k = 0; k < games; k++) {
  const g = await headlessGame(one, { seed: k + 1, change });
  const { bus, physics: ph, game, tick } = g;
  const play = player(g, { skill, react, nudge, seed: k + 1, maps });
  let launched = null;
  for (const n of new Set(['bumper', 'standup', 'drop', 'kicker', 'hole', 'spinner', 'bash', 'ramp', ...Object.values(ph.el).flat().flatMap((it) => Object.keys(it.el.score || {}))])) {
    bus.on(n, (e) => { if (!e.phase || /^(exit|grab|in|change|touch|hit|enter|back|load|keep|pass|pop|fake|tip|cast|box|cut|bar|break)$/.test(e.phase)) hits[e.id] = (hits[e.id] || 0) + 1; });
  }
  for (const [n, phase] of [['magnet', 'grab'], ['magnasave', 'on'], ['echo', 'start']]) bus.on(n, (e) => { if (e.phase === phase) hits[e.id] = (hits[e.id] || 0) + 1; });
  bus.on('score', (e) => { points[e.source] = (points[e.source] || 0) + e.points; });
  bus.on('ball:launch', () => { launched ??= game.t; });
  bus.on('ball:saved', () => saves++);
  bus.on('ball:end', () => { balls.push(game.t - (launched ?? game.t)); launched = null; });
  bus.on('drain', (e) => { drains[e.x < 8 ? 'left' : e.x > L.laneX - 8 ? 'right' : 'middle']++; });
  bus.on('chapter', (e) => {
    chapters[e.phase] = (chapters[e.phase] || 0) + 1;
    const c = each.get(e.id) || { start: 0, complete: 0 };
    each.set(e.id, { ...c, [e.phase]: (c[e.phase] || 0) + 1 });
  });
  bus.on('rollover', (e) => { if (e.def.kind === 'outlane') outlanes++; hits[e.id] = (hits[e.id] || 0) + 1; });
  const still = new Map();
  game.start();
  const limit = MARKS.long * game.config.balls;
  tick(limit, () => {
    play();
    total++;
    if (ph.balls.length > 1) multi++;
    for (const b of ph.balls) {
      if (heat && !b.ride && !b.held && b.x < L.laneX) { const q = Math.floor(b.x / 4) + ',' + Math.floor(b.y / 4); squares.set(q, (squares.get(q) || 0) + 1); }
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy)) { bad(`ball turned NaN (seed ${k + 1})`); ph.removeBall(b); continue; }
      if (!b.ride && !b.held && (b.x < -3 || b.x > L.width + 3 || b.y > L.length + 3)) { bad(`ball left the table at ${b.x.toFixed(0)},${b.y.toFixed(0)} (seed ${k + 1})`); ph.removeBall(b); continue; }
      const waits = b.held || b.ride || (b.x > L.laneX && b.y < 12) || Math.hypot(b.vx, b.vy) > 2 || ph.flippers.some((f) => f.pressed && Math.hypot(b.x - f.def.x, b.y - f.def.y) < 12);
      still.set(b.id, waits ? 0 : (still.get(b.id) || 0) + 1);
      if (still.get(b.id) === 300) bad(`ball stuck at ${b.x.toFixed(1)},${b.y.toFixed(1)} (seed ${k + 1})`);
      if (still.get(b.id) > 300) ph.removeBall(b, 'stuck') || ph.serve();
    }
    return game.state.mode !== 'over' && game.state.mode !== 'attract';
  });
  scores.push(game.state.score);
  if (!['over', 'attract'].includes(game.state.mode)) bad(`game not over after ${Math.round(limit / 60)} minutes, still "${game.state.mode}" with ${ph.balls.length} balls (seed ${k + 1})`);
}
const lost = drains.left + drains.right + drains.middle;
const share = (n, of) => `${Math.round((100 * n) / Math.max(1, of))}%`;
const say = (ok, text) => console.log(`${ok ? ' ' : '!'} ${text}`);
const inside = (v, [a, b]) => v >= a && v <= b;
const worst = Math.max(drains.left, drains.middle, drains.right) / Math.max(1, lost);
const quick = balls.filter((b) => b < 10).length;
say(inside(pick(balls, 0.5), MARKS.ball), `a ball lasts ${pick(balls, 0.5).toFixed(0)} s (10% over ${pick(balls, 0.9).toFixed(0)}); ${balls.length} balls in ${games} games, ${saves} saved, more than one in play ${share(multi, total)} of the time`);
say(quick / balls.length <= MARKS.short, `over within 10 s: ${share(quick, balls.length)}`);
say(worst <= MARKS.drain, `lost on the left ${share(drains.left, lost)}, in the middle ${share(drains.middle, lost)}, on the right ${share(drains.right, lost)}; down an outlane ${(outlanes / balls.length).toFixed(1)} times a ball`);
const all = Object.values(points).reduce((a, b) => a + b, 0);
const from = Object.entries(points).sort((a, b) => b[1] - a[1]);
say(from[0][1] / all <= MARKS.source, `score: middle game ${pick(scores, 0.5).toLocaleString()}, best ${Math.max(...scores).toLocaleString()}, worst ${Math.min(...scores).toLocaleString()}; from ${from.slice(0, 6).map(([k, n]) => `${k} ${share(n, all)}`).join(', ')}`);
if (games >= 16) say(true, `about one game in eight gets to ${pick(scores, 0.87).toLocaleString()}: a fair score for the replay${probe.game.config.replay ? ` (now ${probe.game.config.replay.toLocaleString()})` : ''}`);
const per = (id) => (hits[id] || 0) / balls.length;
if (probe.rules?.story) {
  say(chapters.start / balls.length >= MARKS.started && chapters.complete / balls.length >= MARKS.finished, `story: ${(chapters.start / balls.length).toFixed(2)} chapters started a ball, ${(chapters.complete / balls.length).toFixed(2)} finished: ${probe.rules.story.chapters.concat(probe.rules.story.finale || []).map((c) => `${c.id} ${each.get(c.id)?.complete || 0} of ${each.get(c.id)?.start || 0}`).join(', ')}`);
  const S = probe.rules.story;
  const need = new Set([S.start, S.qualify?.shot, ...S.chapters.flatMap((c) => c.goals.map((g) => g.shot)), ...(S.finale?.jackpot?.shots || [])].flat().filter(Boolean));
  const rare = [...need].filter((sid) => { const id = probe.rules.shots[sid].id; return id && !probe.physics.magnets.some((m) => m.def.id === id) && per(id) < MARKS.shot; });
  say(!rare.length, `story shots hit less than once in ${1 / MARKS.shot} balls: ${rare.map((sid) => `${sid} (${per(probe.rules.shots[sid].id).toFixed(2)})`).join(', ') || 'none'}`);
}
if (probe.rules?.story?.finale?.jackpot) {
  // few games get that far, so it is played on its own: all chapters over, none of them finished, and the start shot made
  const pays = [];
  const lasts = [];
  const made = {};
  for (let k = 0; k < games; k++) {
    const g = await headlessGame(one, { seed: k + 1, change });
    const { game, rules, tick } = g;
    const play = player(g, { skill, react, nudge, seed: k + 1, maps });
    const S = rules.story;
    game.start();
    tick(30, () => { play(); return game.state.mode !== 'play'; });
    for (const c of S.chapters) game.players[0].own.story.played[c.id] = true;
    game.players[0].own.story.lit = true;
    const shot = rules.shots[[].concat(S.start)[0]];
    const item = g.physics.parts.get(shot.id) || [...g.physics.parts.values()].find((it) => it.el.score?.[shot.on]);
    const [t0, s0] = [game.t, game.state.score];
    g.bus.on('jackpot', (e) => { if (e.shot) made[e.shot] = (made[e.shot] || 0) + 1; });
    g.bus.emit(shot.on, { id: shot.id, phase: shot.phase, kind: shot.kind, item, def: item?.def || { kind: shot.kind }, x: 26, y: 50 });
    tick((S.finale.time || 45) + 5, () => { play(); return game.story?.name === S.finale.name; });
    pays.push(game.state.score - s0);
    lasts.push(game.t - t0);
  }
  const ball = pick(scores, 0.5) / probe.game.config.balls;
  const n = Object.values(made).reduce((a, b) => a + b, 0);
  const most = Math.max(0, ...Object.values(made)) / Math.max(1, n);
  say(inside(pick(pays, 0.5) / ball, MARKS.finale) && most <= MARKS.jackpots, `the finale pays ${pick(pays, 0.5).toLocaleString()} (${pick(pays, 0.1).toLocaleString()} to ${pick(pays, 0.9).toLocaleString()}), ${(pick(pays, 0.5) / ball).toFixed(1)} times a middle ball, in ${pick(lasts, 0.5).toFixed(0)} s; ${(n / games).toFixed(1)} jackpots: ${Object.entries(made).sort((a, b) => b[1] - a[1]).map(([id, c]) => `${id} ${share(c, n)}`).join(', ')}`);
}
say(true, `hits per ball: ${Object.keys(hits).sort((a, b) => hits[b] - hits[a]).map((id) => `${id} ${per(id).toFixed(1)}`).join(', ')}`);
// most of what floats can only be looked at, and so can a flame that pays nothing
const solid = (d) => (L.contraptions || []).includes(d) ? d.r > 0 : !(L.fires || []).includes(d) || d.points !== 0;
const parts = ['bumpers', 'standups', 'drops', 'kickers', 'holes', 'spinners', ...Object.keys(probe.physics.el).filter((k) => probe.physics.el[k].some((it) => it.el.score))].flatMap((k) => (L[k] || []).filter(solid).map((d) => d.id)).concat(L.toys.filter((t) => t.r > 0).map((t) => t.id), L.ramps.filter((r) => r.entry).map((r) => r.id));
const never = parts.filter((id) => !hits[id]);
say(!never.length, `never hit: ${never.join(', ') || 'nothing'}`);
for (const [p, n] of problems) say(false, `PROBLEM  ${p}${n > 1 ? ` ×${n}` : ''}`);
if (heat) {
  const sum = [...squares.values()].reduce((a, b) => a + b, 0);
  for (let j = Math.ceil(L.length / 4) - 1; j >= 0; j--) console.log(`  y ${String(j * 4).padStart(3)} ${Array.from({ length: Math.ceil(L.laneX / 4) }, (_, i) => { const v = (100 * (squares.get(i + ',' + j) || 0)) / sum; return (v ? v.toFixed(1) : '.').padStart(5); }).join('')}`);
}
const cpu = process.cpuUsage();
console.log(`  (${(total / 60).toFixed(0)} s of play in ${((cpu.user + cpu.system) / 1e6).toFixed(1)} s of processor time)`);
process.exit(problems.size ? 1 : 0);
