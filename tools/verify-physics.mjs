// Headless physics checks. Run: npm run verify
// Part 1 checks the engine on the house table; part 2 runs every machine in machines/ through
// its own features (ramps, holes, tunnels, magnets, toys, story) and a soak; part 3 checks the zip format.
import { Physics } from '../src/core/physics.js';
import { MATERIALS } from '../src/core/physics.js';
import { loadLayout, world } from './sim-lib.mjs';
import { listMachineIds, packMachine, readMachineDir } from './machines-lib.mjs';
import { unzip } from '../src/machine/zip.js';
import { machineFromFiles } from '../src/machine/machine.js';
import { Bus } from '../src/core/events.js';
import { Lamps } from '../src/core/lamps.js';
import { Game } from '../src/core/game.js';
import { PluginManager } from '../src/core/plugins.js';
import { storyPlugin } from '../src/core/story.js';
import ballSave from '../src/plugins/ball-save.js';

const layout = await loadLayout('classic');

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); };
const run = (ph, secs, fn) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { ph.step(1 / 60); fn && fn(i); } };

// 1. gravity: free fall down the slope matches 5/7 g sin(tilt)
{
  const ph = new Physics({ ...layout, bumpers: [], posts: [], slings: [], standups: [], drops: [], rollovers: [], spinners: [], kickers: [], ramps: [], flippers: [], walls: [] });
  const b = ph.spawnBall(26, 70, 0, 0);
  run(ph, 0.5, null);
  const dist = 70 - b.y;
  const expected = 0.5 * ph.g * 0.25;
  check('rolling acceleration', Math.abs(dist - expected) / expected < 0.06, `fell ${dist.toFixed(2)}cm expected ${expected.toFixed(2)}cm (g_eff=${ph.g.toFixed(1)})`);
}

// 2. restitution: ball bounced off a wall rebounds at e * v
{
  const ph = new Physics({ ...layout, tiltDeg: 0.001, bumpers: [], posts: [], slings: [], standups: [], drops: [], rollovers: [], spinners: [], kickers: [], ramps: [], walls: [{ id: 'w', mat: 'wood', pts: [[0, 0], [0, 100]] }], flippers: [] });
  const b = ph.spawnBall(5, 50, -200, 0);
  let vOut = null;
  run(ph, 0.5, () => { if (vOut === null && b.vx > 0) vOut = b.vx; });
  const eExp = MATERIALS.wood.e * (1 - 0.35 * (200 / 500));
  check('wood restitution (speed-dependent)', Math.abs(vOut / 200 - eExp) < 0.03, `e=${(vOut / 200).toFixed(3)} expected ${eExp.toFixed(3)}`);
}

// 3. flipper throws a ball up-table
{
  const ph = new Physics(layout);
  const f = ph.flippers[0];
  const b = ph.spawnBall(f.def.x + 5.5, f.def.y + 5, 0, 0);
  let peak = 0, pressed = false, hit = 0;
  run(ph, 1.2, (i) => {
    if (!pressed && b.y < f.def.y + 5.5 && b.y > f.def.y + 1.5 && b.vy < 0 && b.x > f.def.x + 3) { ph.setFlipper('left', true); pressed = true; hit = ph.time; }
    if (pressed) peak = Math.max(peak, b.vy);
  });
  check('flipper shot', pressed && peak > 150, `peak upward speed ${peak.toFixed(0)} cm/s after flip`);
}

// 4. plunger launches a ball around the top arc into the playfield (full pull)
async function plunger(power, ms) {
  const ph = new Physics(layout);
  const b = ph.serve();
  run(ph, 0.5, null);
  ph.plungerPull(true);
  run(ph, ms, null);
  ph.plungerPull(false);
  let maxY = 0;
  run(ph, 4, () => { maxY = Math.max(maxY, b.y); });
  return { maxY, x: b.x, y: b.y, drained: !b.alive };
}
{
  const full = await plunger(1, 1.2);
  check('full plunger clears lane', full.maxY > 90 && full.x < 52, `peak y=${full.maxY.toFixed(1)} ends x=${full.x.toFixed(1)} y=${full.y.toFixed(1)}`);
  const soft = await plunger(0.2, 0.12);
  check('soft plunger falls back', soft.maxY < 85, `peak y=${soft.maxY.toFixed(1)}`);
}

// 5. soak: 30 balls launched randomly; none escape the table or get NaN, all eventually drain or are held
{
  let bad = 0, drained = 0, stuck = 0;
  for (let k = 0; k < 30; k++) {
    const ph = new Physics(layout);
    const b = ph.serve();
    run(ph, 0.3, null);
    ph.plungerPull(true);
    run(ph, 0.9 + Math.random() * 0.4, null);
    ph.plungerPull(false);
    run(ph, 0.5, null);
    let t = 0;
    run(ph, 45, (i) => {
      if (ph.flippers[0] && i % 40 === 0) { ph.setFlipper('left', (i / 40) % 3 === 0); ph.setFlipper('right', (i / 40) % 3 === 1); }
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x < -3 || b.x > 59 || b.y > 111) bad++;
      if (b.alive) t = i / 60;
    });
    if (!b.alive) drained++; else if (Math.hypot(b.vx, b.vy) < 1) stuck++;
  }
  check('soak: ball stays on the table, no NaN', bad === 0, `${bad} violations, ${drained}/30 drained in 45s, ${stuck} stuck`);
  check('soak: no stuck balls', stuck === 0, `${stuck} stuck`);
}


// 6. spin: a glancing hit on rubber spins the ball up (friction torque), and a spinning ball kicks off sideways
{
  const empty = { ...layout, tiltDeg: 0.001, bumpers: [], posts: [], slings: [], standups: [], drops: [], rollovers: [], spinners: [], kickers: [], ramps: [], flippers: [], gates: [], walls: [{ id: 'w', mat: 'rubber', pts: [[0, 0], [0, 100]] }] };
  const ph = new Physics(empty);
  const b = ph.spawnBall(5, 50, -150, 90);
  run(ph, 0.2, null);
  check('glancing rubber hit spins the ball', Math.abs(b.wz) > 20, `wz=${b.wz.toFixed(1)} rad/s`);
  const ph2 = new Physics(empty);
  const c = ph2.spawnBall(5, 50, -150, 0);
  const d = ph2.spawnBall(5, 20, -150, 0); d.wz = 90; // same hit but with topspin-style sidespin
  run(ph2, 0.2, null);
  check('sidespin changes the rebound angle', Math.abs(d.vy - c.vy) > 15, `no spin vy=${c.vy.toFixed(1)}, spin vy=${d.vy.toFixed(1)}`);
  // energy: friction never adds energy
  const e0 = 0.5 * (150 * 150 + 90 * 90);
  const e1 = 0.5 * (b.vx * b.vx + b.vy * b.vy) + 0.2 * (b.wz * b.r) ** 2;
  check('contact conserves or loses energy', e1 <= e0 * 1.001, `E ${e0.toFixed(0)} → ${e1.toFixed(0)}`);
}

// 7. flipper coil ramps up instead of snapping, and a hard hit slows the swing
{
  const ph = new Physics(layout);
  const f = ph.flippers[0];
  ph.setFlipper('left', true);
  const ws = [];
  for (let i = 0; i < 30; i++) { ph.substep(ph.h); ws.push(f.w); }
  check('flipper accelerates over several ms (no instant snap)', ws[0] < 10 && Math.max(...ws) > 30, `w after 1.7ms ${ws[0].toFixed(1)}, peak ${Math.max(...ws).toFixed(1)} rad/s`);
}

// 8. swing gate: opens for a plunged ball, blocks a ball coming back from the playfield
{
  const ph = new Physics(layout);
  const g = ph.gates[0];
  const b = ph.serve();
  run(ph, 0.4, null);
  ph.plungerPull(true); run(ph, 1.1, null); ph.plungerPull(false);
  let opened = 0;
  run(ph, 3, () => { opened = Math.max(opened, g.a - g.def.a0); });
  check('plunged ball swings the gate open', opened > 0.2, `max opening ${opened.toFixed(2)} rad`);
  check('gate springs shut again', Math.abs(g.a - g.def.a0) < 0.02, `a-a0=${(g.a - g.def.a0).toFixed(3)}`);
  const ph2 = new Physics(layout);
  const c = ph2.spawnBall(48, 96, 40, 0); // on the playfield side, moving toward the lane
  let crossed = false;
  run(ph2, 2, () => { if (c.x > 53.3 && c.y > 85) crossed = true; });
  check('gate blocks a ball coming back from the playfield', !crossed, `crossed=${crossed}`);
}


// ---- part 2: every packaged machine -------------------------------------------------------------
const ids = await listMachineIds();
for (const id of ids) {
  const L = await loadLayout(id);
  const tag = `[${id}]`;
  const info = (o) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(2) : v}`).join(' ');

  // ramps and wire rails: a hard shot makes it, a soft one rolls back out of the mouth
  for (const rd of L.ramps.filter((r) => r.kind !== 'tunnel')) {
    const shoot = (speed) => {
      const { ph, log } = world(L);
      const ride = ph.rides.find((r) => r.def.id === rd.id);
      const t = ride.path.at(0);
      const b = ph.spawnBall(rd.entry.x - t.tx * 0.5, rd.entry.y - t.ty * 0.5, t.tx * speed, t.ty * speed);
      let top = 0;
      let styles = new Set();
      run(ph, 6, () => { if (b.ride) { top = Math.max(top, b.z); styles.add(b.ride.style); } return !log.some((e) => e.n === 'ramp' && e.phase !== 'enter'); });
      return { phase: log.find((e) => e.n === 'ramp' && e.phase !== 'enter')?.phase, top, styles: [...styles].join('+'), t: ph.time, x: b.x, y: b.y, z: b.z };
    };
    const hard = shoot(330);
    const soft = shoot(75);
    check(`${tag} ramp "${rd.id}": hard shot rides it to the end`, hard.phase === 'exit' && hard.top > 4 && Math.abs(hard.z - L.ballRadius) < 1e-6, info({ ...hard }));
    check(`${tag} ramp "${rd.id}": soft shot rolls back`, soft.phase === 'fail', info({ phase: soft.phase, top: soft.top }));
    if ((rd.styles || []).some(([, s]) => s === 'wire')) check(`${tag} ramp "${rd.id}": hands over to the wire rail`, hard.styles.includes('wire'), hard.styles);
  }

  // holes: the ball drops in, and either rides the tunnel to its exit or is kicked back out
  for (const h of L.holes) {
    const { ph, log } = world(L);
    for (const d of ph.drops) d.down = true; // a hole can stand behind drop targets: this shot comes after they are down
    const b = ph.spawnBall(h.x + 0.4, h.y - h.r - 1, 0, 90);
    let low = 9;
    run(ph, 5, () => { low = Math.min(low, b.z); return !log.some((e) => (e.n === 'tunnel' && e.phase === 'exit') || e.n === 'eject'); });
    run(ph, 0.3);
    const out = log.find((e) => (e.n === 'tunnel' && e.phase === 'exit') || e.n === 'eject');
    const moved = Math.hypot(b.x - h.x, b.y - h.y);
    check(`${tag} hole "${h.id}" swallows the ball${h.to ? ' and the tunnel returns it elsewhere' : ' and kicks it out'}`, log.some((e) => e.n === 'hole') && !!out && low < -1 && b.z > 0 && (!h.to || moved > 10), info({ lowest: low, moved, t: out?.t ?? -1 }));
  }

  // magnets: off = nothing, on = grabs a slow ball, holds it, throws it
  for (const m of L.magnets) {
    const off = world(L);
    off.ph.spawnBall(m.x + 3, m.y + 2, -20, 0);
    run(off.ph, 1.5);
    const on = world(L);
    on.ph.setMagnet(m.id, true);
    const b = on.ph.spawnBall(m.x + 3, m.y + 2, -20, 0);
    let held = 0;
    run(on.ph, 4, () => { if (b.held) held += 1 / 60; });
    const grab = on.log.find((e) => e.n === 'magnet' && e.phase === 'grab');
    const rel = on.log.find((e) => e.n === 'magnet' && e.phase === 'release');
    check(`${tag} magnet "${m.id}" grabs, holds and throws`, !off.count('magnet') && !!grab && !!rel && held > 0.5, info({ grabAt: grab?.t ?? -1, heldFor: held, offEvents: off.count('magnet') }));
  }

  // bash toys
  for (const ty of L.toys.filter((t) => t.r > 0)) {
    const { ph, log } = world(L);
    ph.spawnBall(ty.x, ty.y - ty.r - 3, 0, 200);
    run(ph, 0.5);
    check(`${tag} toy "${ty.id}" takes a hit`, log.some((e) => e.n === 'bash' && e.id === ty.id), `bash events=${log.filter((e) => e.n === 'bash').length}`);
  }

  // extra flippers answer their button
  for (const f of L.flippers.slice(2)) {
    const { ph } = world(L);
    const fl = ph.flippers.find((x) => x.def.id === f.id);
    ph.setFlipper(f.key, true);
    run(ph, 0.2);
    check(`${tag} third flipper "${f.id}" swings on the ${f.key} button`, Math.abs(fl.a - f.up) < 1e-6, `angle ${fl.a.toFixed(2)} of ${f.up.toFixed(2)}`);
  }

  // soak: random plunges and a flipper bot. Nothing may leave the table, turn NaN, or come to rest in play.
  {
    let bad = 0, drained = 0, stuck = 0, replunged = 0;
    const where = [];
    const seen = {};
    for (let k = 0; k < 30; k++) {
      const { ph, log } = world(L);
      const b = ph.serve();
      run(ph, 0.3);
      ph.plungerPull(true);
      run(ph, 0.3 + ((k * 37) % 90) / 100); // soft plunges that drop into the top lanes through to full ones round the arch
      ph.plungerPull(false);
      let still = 0;
      let pullUntil = -1;
      run(ph, 50, (i) => {
        // half the balls get a player who aims, which sends them to places blind flipping does not
        if (k % 2) {
          if (i % 6 === 0) for (const f of ph.flippers.slice(0, 2)) ph.setFlipper(f.def.key, !b.ride && !b.held && b.vy < 0 && Math.abs(b.y - f.def.y - 1.5) < 4.5 && Math.abs(b.x - f.def.x) < 11 && Math.random() < 0.6);
        } else if (i % 40 === 0) { ph.setFlipper('left', (i / 40) % 3 === 0); ph.setFlipper('right', (i / 40) % 3 === 1); }
        if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x < -3 || b.x > L.width + 3 || b.y > L.length + 3) bad++;
        // a plunge too soft to leave the lane rolls back onto the plunger: pull again, as a player would
        const onPlunger = b.x > L.laneX && b.y < 9 && Math.hypot(b.vx, b.vy) < 2;
        if (onPlunger && pullUntil < 0) { ph.plungerPull(true); pullUntil = i + 70; replunged++; }
        if (i === pullUntil) { ph.plungerPull(false); pullUntil = -1; }
        if (b.alive && !b.held && !b.ride && !onPlunger && pullUntil < 0 && Math.hypot(b.vx, b.vy) < 2 && b.y > 4) still++; else still = 0;
        return b.alive && still < 60 * 8;
      });
      if (!b.alive) drained++;
      else if (still >= 60 * 8) { stuck++; where.push(`(${b.x.toFixed(1)},${b.y.toFixed(1)})`); }
      for (const e of log) if (['bumper', 'ramp', 'hole', 'kicker', 'spinner', 'drop', 'standup', 'bash'].includes(e.n)) seen[e.n] = (seen[e.n] || 0) + 1;
    }
    check(`${tag} soak: 30 balls stay on the table, none stick`, bad === 0 && stuck === 0, `${bad} violations, ${stuck} stuck ${where.join(' ')}, ${drained}/30 drained, ${replunged} soft plunges came back; ${Object.entries(seen).map(([k, v]) => k + ':' + v).join(' ')}`);
  }

  // story: drive the chapters with the events their shots listen for
  {
    const m = machineFromFiles(await readMachineDir(id));
    if (m.rules?.story) {
      const bus = new Bus();
      const lamps = new Lamps(m.layout.lamps);
      const physics = new Physics(m.layout, (n, e) => bus.emit(n, e));
      const game = new Game({ bus, physics, lamps, layout: m.layout });
      const audio = { play() {}, define() {}, removeOwner() {} };
      const plugins = new PluginManager({ bus, game, physics, lamps, audio, layout: m.layout, getView: () => null }, null);
      plugins.register(storyPlugin(m.rules));
      const S = m.rules.story;
      const shots = m.rules.shots;
      const fire = (sid) => { const d = shots[sid]; bus.emit(d.on, { id: d.id, phase: d.phase, def: {}, x: 26, y: 50 }); };
      const tick = (sec) => { for (let i = 0; i < sec * 60; i++) { game.update(1 / 60); lamps.update(game.t); bus.emit('frame', { dt: 1 / 60, t: game.t }); } };
      game.start();
      game.state.mode = 'play';
      const done = [];
      bus.on('chapter', (e) => { if (e.phase === 'complete') done.push(e.id); });
      let magnetSeen = false;
      for (const ch of S.chapters) {
        if (!S.autoLight && !game.story && S.qualify && ch !== S.chapters[0]) for (let i = 0; i < (S.qualify.count || 1); i++) fire(S.qualify.shot);
        fire(S.start);
        tick(0.5);
        if (physics.magnets.some((x) => x.on)) magnetSeen = true;
        const running = game.story?.name === ch.name;
        for (const g of ch.goals) for (let i = 0; i < (g.count || 1); i++) { if (game.story) fire(g.shot); }
        tick(0.2);
        if (!running) done.push('!' + ch.id + ' never started');
      }
      const all = S.chapters.every((c) => done.includes(c.id));
      const lit = S.chapters.every((c) => !c.lamp || lamps.isOn(c.lamp));
      check(`${tag} story: all ${S.chapters.length} chapters start, complete and light their lamps`, all && lit && game.state.score > 0, `completed: ${done.join(', ')}; score ${game.state.score.toLocaleString()}`);
      const usesMagnet = S.chapters.some((c) => (c.onStart || []).some((a) => a.magnet));
      if (usesMagnet) check(`${tag} story: a chapter switches the magnet on, and it is off again afterwards`, magnetSeen && physics.magnets.every((x) => !x.on), `seen on=${magnetSeen}`);
      if (S.finale) {
        if (!S.autoLight && S.qualify) fire(S.qualify.shot);
        fire(S.start);
        tick(0.5);
        const s0 = game.state.score;
        const fin = game.story?.name === S.finale.name;
        fire(S.finale.jackpot.shots[0]);
        check(`${tag} story: finale starts after the chapters and pays jackpots`, fin && game.state.score - s0 >= S.finale.jackpot.value, `finale=${fin} jackpot +${(game.state.score - s0).toLocaleString()}`);
        // let the clock run out: the story must hand the table back and start over
        tick((S.finale.time || 45) + 1);
        check(`${tag} story: finale ends on its clock`, game.story === null, `story panel=${game.story && game.story.name}`);
      }
      // a chapter that is not finished in time fails cleanly
      game.state.mode = 'attract';
      game.start();
      game.state.mode = 'play';
      fire(S.start);
      tick(0.3);
      const started = !!game.story;
      tick((S.chapters[0].time || 45) + 1);
      check(`${tag} story: an unfinished chapter times out`, started && game.story === null, `started=${started} panel after=${game.story && game.story.name}`);
    }
  }
}

// ball save: a ball that drains right away is given back once; if it drains again it is lost
for (const id of ['classic', ...ids]) {
  const files = id === 'classic' ? null : await readMachineDir(id);
  const m = files ? machineFromFiles(files) : { layout: await loadLayout('classic') };
  const own = [];
  for (const p of files ? files.keys() : []) if (/^plugins\/.*\.js$/.test(p)) own.push((await import(new URL(`../machines/${id}/${p}`, import.meta.url))).default);
  const bus = new Bus();
  const lamps = new Lamps(m.layout.lamps);
  const physics = new Physics(m.layout, (n, e) => bus.emit(n, e));
  const game = new Game({ bus, physics, lamps, layout: m.layout });
  const plugins = new PluginManager({ bus, game, physics, lamps, audio: { play() {}, define() {}, removeOwner() {} }, layout: m.layout, getView: () => null }, null);
  for (const def of [ballSave, ...own]) plugins.register(def);
  let saves = 0;
  let endedAt = null;
  let firstLaunch = null;
  bus.on('ball:saved', () => saves++);
  bus.on('ball:end', () => { endedAt ??= game.t; });
  bus.on('ball:launch', () => { firstLaunch ??= game.t; });
  game.start();
  physics.plungerPull(true);
  let out = 0;
  for (let i = 0; i < 90 * 60 && endedAt === null; i++) {
    if (i === 40) physics.plungerPull(false);
    physics.step(1 / 60);
    game.update(1 / 60);
    bus.emit('frame', { dt: 1 / 60, t: game.t });
    // two seconds after every launch the ball goes straight down the middle
    out = game.state.mode === 'play' ? out + 1 : 0;
    if (out === 120) for (const b of [...physics.balls]) { physics.removeBall(b); physics.spawnBall(m.layout.width / 2, 1.5, 0, -50); }
  }
  const allowed = Math.max(...[ballSave, ...own].flatMap((d) => d.settings || []).filter((s) => ['seconds', 'save'].includes(s.key)).map((s) => s.default));
  const lasted = endedAt === null ? Infinity : endedAt - firstLaunch;
  check(`[${id}] ball save: gives a quick drain back once, then the ball is lost`, saves === 1 && lasted < allowed, `${saves} saves, ball lost ${lasted.toFixed(1)}s after launch (save lasts ${allowed}s)`);
}

// physics.json really changes the feel: each machine's slope comes from its own file
{
  const gs = {};
  for (const id of ['classic', ...ids]) gs[id] = new Physics(await loadLayout(id)).g;
  const distinct = new Set(Object.values(gs).map((g) => g.toFixed(1))).size;
  check('physics.json: machines have their own slope', distinct >= Math.min(3, ids.length), Object.entries(gs).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') + ' cm/s²');
}

// ---- part 3: the zip container -------------------------------------------------------------------
for (const id of ids) {
  try {
    const { bytes, files } = await packMachine(id);
    const back = await unzip(bytes);
    let same = back.size === files.size;
    for (const [p, data] of files) {
      const b = back.get(p);
      if (!b || b.length !== data.length || b.some((v, i) => v !== data[i])) same = false;
    }
    const m = machineFromFiles(back);
    const again = await packMachine(id);
    const stable = again.bytes.length === bytes.length && again.bytes.every((v, i) => v === bytes[i]);
    check(`[${id}] zip: packs, unpacks byte-for-byte and loads`, same && m.errors.length === 0 && stable, `${files.size} files, ${(bytes.length / 1024).toFixed(0)} kB, reproducible=${stable}`);
  } catch (e) {
    check(`[${id}] zip: packs, unpacks byte-for-byte and loads`, false, e.message.split('\n').slice(0, 4).join(' | '));
  }
}
{
  // a broken package is refused with a reason, not loaded
  const files = await readMachineDir(ids[0]);
  files.delete('table.json');
  let msg = '';
  try { machineFromFiles(files); } catch (e) { msg = e.message; }
  check('zip: a package without table.json is refused', /table\.json/.test(msg), msg);
  let msg2 = '';
  try { await unzip(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23])); } catch (e) { msg2 = e.message; }
  check('zip: garbage bytes are refused', msg2 === 'not a zip file', msg2);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
