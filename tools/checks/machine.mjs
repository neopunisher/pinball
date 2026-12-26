// One machine, end to end without a picture: every part works from where it sits on this table, thirty balls
// play it without escaping or getting stuck, its story runs from the first chapter to the finale, and the ball
// save gives one ball back.
import { readMachineDir } from '../machines-lib.mjs';
import { headlessGame, loadLayout, run, world } from '../sim-lib.mjs';
import { botGame, verify } from '../tape-lib.mjs';
import { powers } from './sums.mjs';

const info = (o) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(2) : v}`).join(' ');

/** Where a ramp or rail is too low for a ball to pass under it, and too high to be its mouth: no loose ball belongs there. */
function lowRamps(L) {
  const out = [];
  for (const R of world(L).ph.rides) {
    if (R.kind === 'tunnel' || R.def.float) continue; // a flight has nothing that a ball could roll through
    for (let s = 0; s <= R.path.length; s += 0.4) {
      const { x, y, z, tx, ty } = R.path.at(s);
      const flat = Math.hypot(tx, ty); // next to nothing where it goes straight up: there is no way through it there
      if (z > 1.3 && z < 2.6 && flat > 0.2) out.push({ id: R.def.id, x, y, tx: tx / flat, ty: ty / flat, r: (R.def.width || 4.2) / 2 - 0.3 });
    }
  }
  return out;
}

export default async function machine(check, id) {
  const L = await loadLayout(id);
  const tell = check;
  check = (name, ok, i) => tell(`[${id}] ${name}`, ok, i);

  // ramps and wire rails: a hard shot makes it, a soft one rolls back out of the mouth
  for (const rd of L.ramps.filter((r) => r.kind !== 'tunnel' && r.entry)) {
    const shoot = (speed) => {
      const { ph, log } = world(L);
      const t = ph.rides.find((r) => r.def.id === rd.id).path.at(0);
      const b = ph.spawnBall(rd.entry.x - t.tx * 0.5, rd.entry.y - t.ty * 0.5, t.tx * speed, t.ty * speed);
      let top = 0;
      const styles = new Set();
      const over = () => log.find((e) => e.n === 'ramp' && e.phase !== 'enter');
      run(ph, 6, () => { if (b.ride) { top = Math.max(top, b.z); styles.add(b.ride.style); } return !over(); });
      return { phase: over()?.phase, top, styles: [...styles].join('+'), t: ph.time, x: b.x, y: b.y };
    };
    const hard = shoot(330);
    const soft = shoot(75);
    check(`ramp "${rd.id}": a hard shot rides it to the end`, hard.phase === 'exit' && hard.top > 4, info(hard));
    if (rd.speed) check(`ramp "${rd.id}": it carries a soft shot to the end as well`, soft.phase === 'exit', info({ phase: soft.phase, top: soft.top }));
    else check(`ramp "${rd.id}": a soft shot rolls back`, soft.phase === 'fail', info({ phase: soft.phase, top: soft.top }));
    const [ex, ey] = rd.path.at(-1);
    const lane = !rd.next && L.rollovers.find((r) => r.kind === 'inlane' && Math.abs(r.x - ex) < r.r + 1 && ey > r.y && ey - r.y < 14);
    if (lane) {
      let seen = 0;
      for (let k = 0; k < 10; k++) {
        const { ph, count } = world(L, { seed: k + 1 });
        ph.enterRide(ph.spawnBall(26, 60), ph.rides.find((r) => r.def.id === rd.id), 0, 220 + k * 18);
        run(ph, 4, () => !count('rollover', (e) => e.id === lane.id));
        seen += count('rollover', (e) => e.id === lane.id) > 0;
      }
      check(`ramp "${rd.id}": its ball works the switch "${lane.id}" it comes down in front of (let it end lower, or further up)`, seen >= 9, `${seen} of 10`);
    }
    if ((rd.styles || []).some(([, s]) => s === 'wire')) check(`ramp "${rd.id}": hands over to the wire rail`, hard.styles.includes('wire'), hard.styles);
  }

  // holes: the ball drops in, and either rides the tunnel to its exit or is kicked back out
  for (const h of L.holes) {
    const { ph, log } = world(L);
    for (const d of ph.drops) d.down = true; // a hole can stand behind drop targets: this shot comes after they are down
    const from = L.holes.some((o) => o !== h && Math.hypot(h.x + 0.4 - o.x, h.y - h.r - 1 - o.y) < o.r + 1) ? h.r / 2 : h.r + 1; // from its rim, if another one would swallow the ball on the way
    const b = ph.spawnBall(h.x + 0.4, h.y - from, 0, 90);
    const out = () => log.find((e) => (e.n === 'tunnel' && e.phase === 'exit') || e.n === 'eject');
    let low = 9;
    run(ph, 5, () => { low = Math.min(low, b.z); return !out(); });
    run(ph, 0.3);
    const moved = Math.hypot(b.x - h.x, b.y - h.y);
    check(`hole "${h.id}" swallows the ball${h.to ? ' and the tunnel returns it elsewhere' : ' and kicks it out'}`, log.some((e) => e.n === 'hole' && e.id === h.id) && !!out() && low < -1 && b.z > 0 && (!h.to || moved > 10), info({ lowest: low, moved, t: out()?.t ?? -1 }));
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
    const phase = (p) => on.log.some((e) => e.n === 'magnet' && e.phase === p);
    check(`magnet "${m.id}" grabs, holds and throws`, !off.count('magnet') && phase('grab') && phase('release') && held > 0.5, info({ heldFor: held, offEvents: off.count('magnet') }));
  }

  for (const ty of L.toys.filter((t) => t.r > 0)) {
    const { ph, log } = world(L);
    ph.spawnBall(ty.x, ty.y - ty.r - 3, 0, 200);
    run(ph, 0.5);
    check(`toy "${ty.id}" takes a hit`, log.some((e) => e.n === 'bash' && e.id === ty.id), `${log.filter((e) => e.n === 'bash').length} hits`);
  }

  for (const f of L.flippers.slice(2)) {
    const { ph } = world(L);
    const fl = ph.flippers.find((x) => x.def.id === f.id);
    ph.setFlipper(f.key, true);
    run(ph, 0.2);
    check(`extra flipper "${f.id}" swings on the ${f.key} button`, Math.abs(fl.a - f.up) < 1e-6, `angle ${fl.a.toFixed(2)} of ${f.up.toFixed(2)}`);
  }

  // soak: plunges of every strength and a flipper bot. Nothing may leave the table, turn NaN, or come to rest in play.
  {
    let bad = 0;
    let drained = 0;
    let replunged = 0;
    const stuck = [];
    const seen = {};
    const low = lowRamps(L);
    const through = [];
    for (let k = 0; k < 30; k++) {
      const { ph, log } = world(L, { seed: k + 1 });
      const b = ph.serve();
      run(ph, 0.3);
      ph.plungerPull(true);
      run(ph, 0.3 + ((k * 37) % 90) / 100); // soft plunges that drop into the top lanes through to full ones round the arch
      ph.plungerPull(false);
      let still = 0;
      let pullUntil = -1;
      let inside = null;
      run(ph, 50, (i) => {
        const now = !b.ride && !b.held && b.z < ph.r + 0.5 && low.find((p) => Math.abs((b.x - p.x) * p.tx + (b.y - p.y) * p.ty) < 0.25 && Math.abs((b.x - p.x) * p.ty - (b.y - p.y) * p.tx) < p.r);
        if (now && !inside) through.push(`${now.id} at (${b.x.toFixed(0)},${b.y.toFixed(0)})`);
        inside = now;
        // half the balls get a player who aims, which sends them to places blind flipping does not
        if (k % 2) {
          if (i % 6 === 0) for (const f of ph.flippers.slice(0, 2)) ph.setFlipper(f.def.key, !b.ride && !b.held && b.vy < 0 && Math.abs(b.y - f.def.y - 1.5) < 4.5 && Math.abs(b.x - f.def.x) < 11 && ph.rand() < 0.6);
        } else if (i % 40 === 0) { ph.setFlipper('left', (i / 40) % 3 === 0); ph.setFlipper('right', (i / 40) % 3 === 1); }
        if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || (!b.ride && (b.x < -3 || b.x > L.width + 3 || b.y > L.length + 3))) bad++; // a flight may leave the machine
        // a plunge too soft to leave the lane rolls back onto the plunger: pull again, as a player would
        const onPlunger = b.x > L.laneX && b.y < 9 && Math.hypot(b.vx, b.vy) < 2;
        if (onPlunger && pullUntil < 0) { ph.plungerPull(true); pullUntil = i + 70; replunged++; }
        if (i === pullUntil) { ph.plungerPull(false); pullUntil = -1; }
        if (b.alive && !b.held && !b.ride && !onPlunger && pullUntil < 0 && Math.hypot(b.vx, b.vy) < 2 && b.y > 4) still++; else still = 0;
        return b.alive && still < 60 * 8;
      });
      if (!b.alive) drained++;
      else if (still >= 60 * 8) stuck.push(`(${b.x.toFixed(1)},${b.y.toFixed(1)}) seed ${k + 1}`);
      for (const e of log) if (!/^(ball|flipper|rollover|plunger|sling|drops|drain|eject|tunnel)/.test(e.n)) seen[e.n] = (seen[e.n] || 0) + 1;
    }
    check('soak: 30 balls stay on the table, none stick', bad === 0 && stuck.length === 0, `${bad} violations, ${stuck.length} stuck ${stuck.join(' ')}, ${drained}/30 drained, ${replunged} soft plunges came back; ${Object.entries(seen).map(([k, v]) => k + ':' + v).join(' ')}`);
    check('soak: no ball rolls through a ramp (raise an end that hangs over a lane above 3 cm, lead balls around a low one with a wall)', through.length <= 3, `${through.length} times ${through.slice(0, 6).join(' ')}`);
  }

  // the story, driven by the events its shots listen for
  const probe = await headlessGame(id);
  if (probe.rules?.story) {
    const { game, lamps, physics, bus, rules } = probe;
    const S = rules.story;
    const fire = (shot) => {
      const d = rules.shots[[].concat(shot)[0]];
      const item = physics.parts.get(d.id) || [...physics.parts.values()].find((it) => it.el.score?.[d.on]);
      bus.emit(d.on, { id: d.id, phase: d.phase, kind: d.kind, name: d.of, item, def: item?.def || { kind: d.kind }, x: 26, y: 50 }); // name: what a shot's `of` asks for
    };
    const tick = (sec) => { for (let i = 0; i < sec * 60; i++) { game.tick(1 / 60); lamps.update(game.t); bus.emit('frame', { dt: 1 / 60, t: game.t }); } };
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
      if (game.story?.name !== ch.name) done.push('!' + ch.id + ' never started');
      for (const g of ch.goals) for (let i = 0; i < (g.count || 1); i++) if (game.story) fire(g.shot);
      tick(0.2);
    }
    check(`story: all ${S.chapters.length} chapters start, complete and light their lamps`, S.chapters.every((c) => done.includes(c.id) && (!c.lamp || lamps.isOn(c.lamp))) && game.state.score > 0, `completed: ${done.join(', ')}; score ${game.state.score.toLocaleString()}`);
    if (S.chapters.some((c) => (c.onStart || []).some((a) => a.magnet))) check('story: a chapter switches the magnet on, and it is off again afterwards', magnetSeen && physics.magnets.every((x) => !x.on), `seen on=${magnetSeen}`);
    if (S.finale) {
      if (!S.autoLight && S.qualify) for (let i = 0; i < (S.qualify.count || 1); i++) fire(S.qualify.shot);
      fire(S.start);
      tick(0.5);
      const s0 = game.state.score;
      const fin = game.story?.name === S.finale.name;
      fire(S.finale.jackpot.shots[0]);
      check('story: finale starts after the chapters and pays jackpots', fin && game.state.score - s0 >= S.finale.jackpot.value, `finale=${fin} jackpot +${(game.state.score - s0).toLocaleString()}`);
      tick((S.finale.time || 45) + 1); // let the clock run out: the story must hand the table back and start over
      check('story: finale ends on its clock', game.story === null, `story panel=${game.story && game.story.name}`);
    }
    game.state.mode = 'attract';
    game.start();
    game.state.mode = 'play';
    fire(S.start);
    tick(0.3);
    const started = !!game.story;
    const [name, left] = [game.story?.name, game.story?.timeLeft]; // each game begins with another chapter
    tick(left + 1);
    check('story: an unfinished chapter times out', started && game.story === null, `${name} after ${left?.toFixed(0)} s, then ${game.story && game.story.name}`);
  }

  if (probe.bus.heard('action')) check('the rules say in "action" what the launch button does while a ball is in play', !!probe.rules?.action);
  // the machine's own plugins: switched off at the worst moment, they leave the house lights on and nothing running
  const own = probe.manifest.plugins || [];
  for (const pid of [...probe.plugins.defs.keys()].slice(probe.plugins.defs.size - own.length)) {
    const { game, plugins, physics, tick } = await headlessGame(id, { seed: 5 });
    let gi = 1;
    const quiet = () => {};
    const fx = new Proxy({}, { get: () => quiet });
    plugins.ctx.getView = () => ({ fx, field: { add: quiet }, setGI: (level) => { gi = level; }, flasher: quiet, flash: quiet, shake: quiet, toast: quiet, P: quiet, cameraModes: new Map(), setCameraMode: quiet });
    const faults = [];
    const { error } = console;
    console.error = (...a) => faults.push(a.map((x) => x?.message || x).join(' '));
    game.start();
    game.state.mode = 'play';
    tick(60, () => gi === 1); // until it has dimmed the lights, if it ever does
    const dimmed = gi;
    plugins.disable(pid);
    tick(2);
    const after = gi;
    plugins.enable(pid);
    tick(2);
    console.error = error;
    check(`plugin "${pid}" can be switched off and on in the middle of a game`, !faults.length && (after === 1 || !!game.story) && plugins.isEnabled(pid) && physics.balls.length > 0, `lights ${dimmed}, then ${after}${faults.length ? '; ' + faults[0] : ''}`);
  }

  // ball save: a ball that drains right away is given back once; if it drains again it is lost
  {
    const { game, physics, bus, plugins, tick, layout } = await headlessGame(id);
    plugins.disable('mystery-award'); // it can hand out another save, fairly
    let saves = 0;
    let endedAt = null;
    let firstLaunch = null;
    bus.on('ball:saved', () => saves++);
    bus.on('ball:end', () => { endedAt ??= game.t; });
    bus.on('ball:launch', () => { firstLaunch ??= game.t; });
    game.start();
    physics.plungerPull(true);
    let out = 0;
    tick(90, (i) => {
      if (i === 40) physics.plungerPull(false);
      // a second after every launch the ball goes straight down the middle
      out = game.state.mode === 'play' ? out + 1 : 0;
      if (out === 60) for (const b of [...physics.balls]) { physics.removeBall(b); physics.spawnBall(layout.width / 2, 1.5, 0, -50); }
      return endedAt === null;
    });
    const allowed = Math.max(...[...plugins.defs.values()].flatMap((d) => d.settings || []).filter((s) => ['seconds', 'save'].includes(s.key)).map((s) => s.default));
    const lasted = endedAt === null ? Infinity : endedAt - firstLaunch;
    check('ball save: gives a quick drain back once, then the ball is lost', saves === 1 && lasted < allowed, `${saves} saves, ball lost ${lasted.toFixed(1)}s after launch (save lasts ${allowed}s)`);
  }

  // A game on it is written down, and played again from the tape on a machine that knows nothing of the first: the same
  // score on the same step. What breaks this is a rule that rolls with Math.random instead of api.rand(), or keeps something
  // outside setup() (in the file itself, in the layout) that a game changes.
  {
    const first = await botGame(id, { seed: 11, us: (n) => 12000 + ((n * 7919) % 9000), longest: 600 });
    const v = await verify(JSON.parse(JSON.stringify(first)));
    check('a game written down plays again from its tape to the same score (roll with api.rand(), keep what a game changes inside setup())', v.ok && v.score === Math.max(...first.result.scores), `${first.result.scores} in ${first.result.secs} s, ${first.end}; again ${v.score}. ${v.why || ''}`);
  }
  // Its sines and powers come out the same in every browser, because the game does those sums itself (src/core/sums.js).
  // The one power that cannot be reached is the ** operator: each browser's own, and not the same in all of them.
  if (id !== 'classic') {
    const found = [];
    for (const [p, bytes] of await readMachineDir(id)) if (/^plugins\/.*\.js$/.test(p)) Buffer.from(bytes).toString('utf8').split('\n').forEach((line, i) => { if (powers(line)) found.push(`${p}:${i + 1}`); });
    check('its plugins leave powers to Math.pow(a, b), or multiply: a ** b is not the same sum in every browser, and then a score cannot be checked', !found.length, found.slice(0, 5).join(', '));
  }
}
