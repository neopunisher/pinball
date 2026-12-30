// In-browser end-to-end checks against the real running game, whichever machine is loaded.
// Run in the page console:  await __pinball.verify()
// Each check drives the real physics/game/plugins/renderer and reports PASS/FAIL with evidence.
import { PRINT, exact } from '../core/sums.js';
import * as THREE from 'three';
import { store } from '../core/store.js';
import { faults } from './faults.js';
import { verifyPicture } from './picture.js';

export async function run(P) {
  const { game, physics, bus, lamps, plugins, view, layout, machine, ui, controls } = P;
  const out = [];
  const check = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info) });
  const $ = (id) => document.getElementById(id);
  const kd = (code, o) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...o }));
  const ku = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  const tap = (code) => { kd(code); ku(code); };
  // where a ball is to lie loose it lies at 26, 30: on every machine that is well clear of anything it could hit or fall into
  /** Wait for n pictures of the real main loop (but not for ever: a hidden tab draws none). */
  const pictures = (n) => Promise.race([new Promise((ok) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok()); f(); }), new Promise((ok) => setTimeout(ok, 15e3))]);
  const raised = (side) => physics.flippers.filter((f) => f.def.key === side).every((f) => f.pressed);
  const seen = {};
  const events = [];
  bus.on('*', (e) => { seen[e.event] = (seen[e.event] || 0) + 1; events.push(e); }, 'verify');
  const savedScores = store.getItem(game.key + '.scores');
  const count = (name) => events.filter((e) => e.event === name).length;
  const hadReplay = plugins.isEnabled('fx-replay');
  const using = ui.using;
  if (ui.card) $('card').close();
  if (ui.over) ui.goOn();
  /** A new game with an empty table, in play. */
  const fresh = () => {
    view.stopReplay();
    game.entry = null;
    game.state.mode = 'attract';
    physics.cab.swing = 0; // the tilt bob still swings from the bumps of the check before
    game.start();
    P.advance(0.2);
    for (const b of [...physics.balls]) physics.removeBall(b);
    for (const m of physics.magnets) physics.setMagnet(m.def.id, false);
    game.state.mode = 'play';
    game.state.launched = true; // or a ball that a check puts down would count as just shot, and be saved
    game.state.saveUntil = 0;
    game.state.score = 0;
    events.length = 0;
  };
  plugins.disable('fx-replay', false); // replays hold the game still; checked on their own below

  // launch
  const { renderer } = view;
  const { compileAsync } = renderer;
  const made = new Set(renderer.info.programs);
  renderer.compileAsync = (...a) => { // what is made in the background later on, for the first smoke or a table built again, holds up no picture either
    const before = new Set(renderer.info.programs);
    const done = compileAsync.apply(renderer, a);
    for (const p of renderer.info.programs) if (!before.has(p)) made.add(p);
    return done;
  };
  game.state.mode = 'attract';
  kd('Enter'); ku('Enter'); P.advance(0.5);
  check('start game → ball on plunger', game.state.mode === 'ready' && physics.balls.length === 1, `mode=${game.state.mode}`);
  const b0 = physics.balls[0];
  kd('Space'); P.advance(1.2); ku('Space');
  let inField = 0; // watched as it happens: left alone, the ball may be back on the plunger (ball save) soon after
  for (let i = 1; i <= 150 && !inField; i++) { P.tick(1 / 60); if (b0.alive && b0.x < layout.laneX - 2) inField = i / 60; }
  check('plunger launches ball into playfield', inField > 0 && game.state.mode === 'play', `mode=${game.state.mode}, on the playfield ${inField.toFixed(1)} s after the plunge, at ${b0.x.toFixed(1)},${b0.y.toFixed(1)}`);

  // pop bumper
  if (layout.bumpers.length) {
    fresh();
    const bp = layout.bumpers[0];
    physics.spawnBall(bp.x, bp.y - bp.r - 4, 0, 160);
    P.advance(0.6);
    check('pop bumper hit scores', seen.bumper > 0 && game.state.score >= 100, `score +${game.state.score}, bumper events=${seen.bumper}`);
  }

  // ramps and wire rails: the ball really leaves the playfield and comes back down at the far end
  for (const rd of physics.rides.filter((r) => r.kind !== 'tunnel' && r.def.entry)) {
    fresh();
    const t = rd.path.at(0);
    const rb = physics.spawnBall(rd.def.entry.x - t.tx * 0.5, rd.def.entry.y - t.ty * 0.5, t.tx * 330, t.ty * 330);
    let top = 0;
    const styles = new Set();
    for (let i = 0; i < 300 && !events.some((e) => e.event === 'ramp' && e.phase === 'exit'); i++) { P.tick(1 / 60); if (rb.ride) { top = Math.max(top, rb.z); styles.add(rb.ride.style); } }
    check(`ramp "${rd.def.id}": ball rides up (${[...styles].join(' → ')}) and exits for 2,500+`, events.some((e) => e.event === 'ramp' && e.phase === 'exit') && top > 4 && game.state.score >= 2500, `peak height ${top.toFixed(1)} cm, score ${game.state.score}`);
  }

  // holes and tunnels
  for (const h of layout.holes) {
    fresh();
    for (const d of physics.drops) d.down = true; // a hole can stand behind drop targets
    const from = layout.holes.some((o) => o !== h && Math.hypot(h.x + 0.3 - o.x, h.y - h.r - 1 - o.y) < o.r + 1) ? h.r / 2 : h.r + 1; // from its rim, if another one would swallow the ball on the way
    const hb = physics.spawnBall(h.x + 0.3, h.y - from, 0, 90);
    let low = 9;
    for (let i = 0; i < 300 && !events.some((e) => (e.event === 'tunnel' && e.phase === 'exit') || e.event === 'eject'); i++) { P.tick(1 / 60); low = Math.min(low, hb.z); }
    P.advance(0.2);
    const far = Math.hypot(hb.x - h.x, hb.y - h.y);
    check(`hole "${h.id}": ball drops below the playfield and comes back${h.to ? ' somewhere else' : ''}`, events.some((e) => e.event === 'hole' && e.id === h.id) && low < -1 && hb.z > 0 && (!h.to || far > 10), `lowest z=${low.toFixed(1)}, reappeared ${far.toFixed(0)} cm away`);
  }

  // magnets
  for (const m of physics.magnets) {
    fresh();
    physics.setMagnet(m.def.id, true);
    const mb = physics.spawnBall(m.def.x + 3, m.def.y + 2, -20, 0);
    let held = 0;
    for (let i = 0; i < 240; i++) { P.tick(1 / 60); if (mb.held) held += 1 / 60; }
    check(`magnet "${m.def.id}": grabs the ball, holds it, throws it`, events.some((e) => e.event === 'magnet' && e.phase === 'grab') && events.some((e) => e.event === 'magnet' && e.phase === 'release') && held > 0.4, `held ${held.toFixed(2)} s`);
  }

  // every flipper answers its key
  fresh();
  kd('KeyZ'); kd('Slash'); P.advance(0.25);
  const up = physics.flippers.filter((f) => Math.abs(f.a - f.def.up) < 1e-3).length;
  ku('KeyZ'); ku('Slash'); P.advance(0.3);
  check(`all ${physics.flippers.length} flippers swing on Z and /`, up === physics.flippers.length, `${up} up of ${physics.flippers.length}`);
  fresh();
  const f = physics.flippers[0].def;
  const fb = physics.spawnBall(f.x + 5.6, f.y + 6, 0, -40);
  let peak = 0;
  for (let i = 0; i < 90; i++) {
    if (i === 12) kd('KeyZ');
    P.tick(1 / 60);
    peak = Math.max(peak, fb.vy);
  }
  ku('KeyZ');
  check('left flipper (Z) launches ball', peak > 150, `peak vy=${peak.toFixed(0)} cm/s`);

  // ball save + drain
  if (plugins.isEnabled('ball-save')) {
    fresh();
    game.state.saveUntil = game.t + 10;
    const ball = game.state.ball;
    physics.spawnBall(26, 1.5, 0, -50);
    let back = 0;
    for (let i = 1; i <= 120 && !back; i++) { P.tick(1 / 60); if (physics.waiting) back = i / 60; }
    const { mode } = game.state;
    const balls = physics.balls.length;
    let shot = 0;
    for (let i = 1; i <= 180 && !shot; i++) { P.tick(1 / 60); if (events.some((e) => e.event === 'ball:launch' && e.relaunch)) shot = i / 60; }
    check('ball save: a drained ball is back on the plunger in about a second without costing a ball, and the machine shoots it out', game.state.ball === ball && mode === 'ready' && balls === 1 && back > 0.3 && back < 1.2 && shot > 0, `ball ${ball} → ${game.state.ball}, back after ${back.toFixed(1)} s, shot out ${shot.toFixed(1)} s later`);
  }
  fresh();
  const n0 = game.state.ball;
  physics.spawnBall(26, 1.5, 0, -50);
  P.advance(4.5);
  check('drain advances to next ball', game.state.ball === n0 + 1, `ball ${n0} → ${game.state.ball}`);

  // drain replay: the table holds still while the last moments play back from the drain camera
  fresh();
  plugins.enable('fx-replay', false);
  const camBefore = view.camMode;
  physics.spawnBall(22, 40, 12, -30);
  for (let i = 0; i < 600 && !view.replay; i++) P.tick(1 / 60);
  const started = !!view.replay;
  const frames = view.replay?.frames.length || 0;
  const tFrozen = game.t;
  const camDuring = view.camMode;
  P.advance(0.5);
  const frozen = game.t === tFrozen;
  for (let i = 0; i < 1500 && view.replay; i++) P.tick(1 / 60);
  check('losing a ball plays a slow-motion replay from the drain, then the game carries on', started && frames > 20 && frozen && camDuring === 'drain' && !view.replay && view.camMode === camBefore, `started=${started} frames=${frames} game held=${frozen} camera ${camDuring} → ${view.camMode}`);
  let told = 0;
  const skipped = ['KeyZ', 'Space', 'Enter'].filter((code) => {
    fresh();
    physics.spawnBall(22, 40, 12, -30);
    for (let i = 0; i < 600 && !view.replay; i++) P.tick(1 / 60);
    if (!view.replay) return false;
    ui.paint();
    if (/SKIP/.test($('hud-msg').textContent)) told++;
    tap(code);
    return !view.replay;
  });
  check('a flipper, the plunger and the start button skip the replay, and the page says so', skipped.length === 3 && told === 3, `skipped by ${skipped.join(', ')}, said ${told} times`);
  plugins.disable('fx-replay', false);

  // ball camera
  fresh();
  physics.spawnBall(26, 30, 0, 0);
  kd('KeyB'); ku('KeyB');
  P.advance(0.4);
  const ballCam = view.camMode;
  const camLow = view.camera.position.y;
  kd('KeyB'); ku('KeyB');
  P.advance(0.2);
  check('B switches to the ball camera and back', ballCam === 'ball' && view.camMode === 'player', `B → ${ballCam} (camera height ${camLow.toFixed(0)}) → ${view.camMode}`);

  // turn, tilt and zoom with the mouse; the drain replay keeps its own fixed shot; 0 puts it all back
  const mouse = (type, x, y, button = 0) => (type === 'mousedown' ? view.el : window).dispatchEvent(new MouseEvent(type, { button, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  {
    fresh();
    game.state.mode = 'attract'; // or the machine would soon bring a ball to the empty table
    const stage = view.el;
    const orbit0 = { ...view.orbit };
    view.resetOrbit();
    P.advance(1.5);
    const where = () => { const o = view.camera.position.clone().sub(view.camLook); return { yaw: Math.atan2(o.x, o.z), elev: Math.asin(o.y / o.length()), dist: o.length() }; };
    const home = where();
    mouse('mousedown', 300, 300); mouse('mousemove', 200, 250); mouse('mouseup', 200, 250);
    mouse('mousemove', 600, 600); // released: must not move it
    P.advance(1.5);
    const turned = where();
    stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, bubbles: true, cancelable: true }));
    P.advance(1.5);
    const near = where();
    view.orbitBy(0, -9);
    P.advance(1.5);
    const floor = where();
    view.camMode = 'drain';
    P.advance(1); // it glides in over about half a second
    const drainOff = view.camera.position.distanceTo(view.camTarget);
    view.camMode = 'player';
    P.advance(1.5);
    const kept = where();
    kd('Digit0'); ku('Digit0');
    P.advance(1.5);
    const back = where();
    const same = (a, b) => Math.abs(a.yaw - b.yaw) < 0.01 && Math.abs(a.elev - b.elev) < 0.01 && Math.abs(a.dist - b.dist) < 0.5;
    const say = (w) => `${((w.yaw * 180) / Math.PI).toFixed(0)}°/${((w.elev * 180) / Math.PI).toFixed(0)}°/${w.dist.toFixed(0)}cm`;
    check('dragging turns and tilts the camera and starts no game, the wheel zooms, it stays above the table, the drain shot ignores it and gives it back, 0 resets', game.state.mode === 'attract' && turned.yaw > home.yaw + 0.1 && turned.elev < home.elev - 0.05 && Math.abs(turned.dist - home.dist) < 0.5 && near.dist < turned.dist * 0.75 && floor.elev > 0.15 && drainOff < 0.5 && same(floor, kept) && same(home, back), `${say(home)} → drag ${say(turned)} → wheel ${say(near)} → lowest ${say(floor)} → drain shot off by ${drainOff.toFixed(1)}cm, then ${say(kept)} → 0 ${say(back)}`);
    Object.assign(view.orbit, orbit0);
  }

  // follow camera: F puts it behind the ball, and it turns round when the ball comes back down
  {
    fresh();
    const facing = () => view.camLook.z - view.camera.position.z; // below 0: up the table; above 0: towards the player
    kd('KeyF'); ku('KeyF');
    const mode = view.camMode;
    const b = physics.spawnBall(26, 45, 0, 0);
    const roll = (vy, n) => { for (let i = 0; i < n; i++) { b.x = 26; b.y += vy / 60; b.vx = b.vy = 0; view.update(1 / 60); } };
    roll(30, 60);
    const up = facing();
    roll(-30, 90);
    const downward = facing();
    view.camera.updateMatrixWorld(true);
    const seenAt = view.toWorld(view.P(b.x, b.y, 1)).project(view.camera);
    kd('KeyF'); ku('KeyF');
    check('F follows the ball and turns to face where it is heading', mode === 'follow' && up < -10 && downward > 10 && Math.abs(seenAt.x) < 0.8 && Math.abs(seenAt.y) < 0.8 && view.camMode === 'player', `ball going up: looks ${up.toFixed(0)}cm, coming down: ${downward.toFixed(0)}cm, ball at ${seenAt.x.toFixed(2)},${seenAt.y.toFixed(2)} of the picture`);
    P.advance(1);
  }

  // the glass shine switch in the drawer
  {
    const flip = async () => {
      if (document.getElementById('drawer').classList.contains('closed')) P.ui.toggle();
      const { playfield } = view.dyn;
      [...document.querySelectorAll('#drawer label')].find((l) => l.textContent === 'Glass shine')?.querySelector('input').click();
      for (let i = 0; i < 300 && (view.dyn.playfield === playfield || P.ui.waits); i++) await pictures(1); // the game waits for the new shaders
      await pictures(2); // it has been drawn
      return view.dyn.playfield.clearcoat;
    };
    const was = view.quality.glass;
    const one = await flip();
    const two = await flip();
    P.ui.toggle();
    const [on, off] = was ? [two, one] : [one, two];
    check('the Glass shine switch takes the shine off the playfield and puts it back', off === 0 && (on > 0 || !view.pbrOn) && view.quality.glass === was, `shine ${on} on, ${off} off`);
  }

  // ---- how it is played ----
  // a press counts from the moment it was made
  {
    const f = physics.flippers[0];
    const swung = (ms) => { // the key goes down `ms` into a picture that takes 1/60 s
      fresh();
      const from = performance.now();
      const a = f.a;
      const e = new KeyboardEvent('keydown', { code: 'KeyZ', bubbles: true });
      Object.defineProperty(e, 'timeStamp', { value: from + ms });
      window.dispatchEvent(e);
      P.tick(1 / 60, from);
      const far = Math.abs(f.a - a);
      ku('KeyZ');
      return (far * 180) / Math.PI;
    };
    const [early, middle, late] = [1, 8, 15].map(swung);
    check('a press counts from the moment it was made, not from the next picture', early > middle * 1.5 && middle > late * 1.5, `pressed 1, 8 and 15 ms into a picture, the flipper is ${early.toFixed(1)}°, ${middle.toFixed(1)}° and ${late.toFixed(1)}° up at its end`);
  }

  // buttons that several fingers or keys hold, and the browser's own shortcuts
  {
    fresh();
    kd('KeyZ'); kd('ArrowLeft'); ku('KeyZ'); P.advance(0.02);
    const one = raised('left');
    ku('ArrowLeft'); P.advance(0.02);
    const none = !raised('left');
    const { camMode } = view;
    kd('KeyZ'); P.advance(0.02); kd('KeyC', { metaKey: true }); kd('KeyA', { ctrlKey: true }); P.advance(0.02);
    check('two keys on one flipper: it stays up until both are let go. With Cmd or Ctrl a key belongs to the browser, and nothing stays held', one && none && !raised('left') && view.camMode === camMode && !count('nudge'), `one of two let go: ${one ? 'up' : 'down'}, both: ${none ? 'down' : 'up'}; Cmd+C: camera ${view.camMode}, ${count('nudge')} bumps, flipper ${raised('left') ? 'up' : 'down'}`);
    ku('KeyZ');
    // the Z of a German keyboard is where an English one has the Y, and that place has no use of its own
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyY', key: 'z', bubbles: true, cancelable: true })); P.advance(0.02);
    const there = raised('left');
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyY', key: 'z', bubbles: true })); P.advance(0.02);
    check('a letter that is elsewhere on this keyboard works there too', there && !raised('left'), `Z in the place of Y: flipper ${there ? 'up' : 'down'}, let go: ${raised('left') ? 'up' : 'down'}`);
  }

  // several players
  {
    fresh();
    game.state.mode = 'attract';
    tap('Digit2'); P.advance(0.1);
    const two = game.players.length;
    tap('Enter'); tap('Digit1'); tap('Enter'); P.advance(0.1); // the fifth has to wait
    const four = game.players.length;
    for (const b of [...physics.balls]) physics.removeBall(b);
    Object.assign(game.state, { mode: 'play', launched: true, score: 12340, saveUntil: 0 });
    physics.spawnBall(26, 1.5, 0, -50);
    for (let i = 0; i < 600 && game.up === 0; i++) P.tick(1 / 60);
    P.advance(0);
    const seats = [...$('hud-players').children].map((e) => e.lastChild.textContent);
    const strip = `${$('hud-who').textContent} ${$('hud-score').textContent}, all: ${seats.join(' ')}`;
    const turn = game.up;
    fresh();
    game.state.ball = 2;
    tap('Enter'); P.advance(0.02);
    check('2 starts a game for two, Enter and 1 let more in on ball 1, up to four; the strip shows whose turn it is and every score', two === 2 && four === 4 && turn === 1 && strip.startsWith('PLAYER 2 0,') && seats.length === 4 && seats[0] === (12340).toLocaleString() && game.players.length === 1 && game.state.mode === 'play' && !$('hud-players').childElementCount, `${two}, then ${four} players; ${strip}; Enter on ball 2: ${game.players.length} player`);
  }

  // pause
  {
    const { audio } = P;
    const told = [];
    audio.setPaused = (on, ...a) => { told.push(on); return Object.getPrototypeOf(audio).setPaused.call(audio, on, ...a); };
    fresh();
    const b = physics.spawnBall(26, 60, 0, 0);
    kd('KeyZ'); P.advance(0.1);
    const was = [game.t, b.y];
    tap('KeyP');
    await pictures(6);
    const stood = ui.still && !$('paused').hidden && game.t === was[0] && b.y === was[1] && raised('left');
    const silent = told.at(-1) === true;
    ku('KeyZ'); kd('Slash'); // the player changes hands meanwhile
    P.advance(0.1);
    const ahead = game.t > was[0];
    tap('KeyP');
    await pictures(6);
    const hands = !raised('left') && raised('right');
    ku('Slash');
    check('P stops the table, the clock and the sound and says so, and P again goes on with the flippers as they are held by then', stood && silent && ahead && hands && !ui.still && $('paused').hidden && told.at(-1) === false && game.t > was[0] + 0.1, `stood still: ${stood}, sound stopped: ${silent}, advance() still works: ${ahead}, hands right afterwards: ${hands}`);

    const shots = [true, false].map((letGo) => {
      fresh();
      game.state.mode = 'attract';
      game.start();
      P.advance(0.3);
      kd('Space'); P.advance(0.5); tap('KeyP');
      if (letGo) ku('Space');
      tap('Enter'); P.advance(0.3);
      const before = count('ball:launch');
      ku('Space'); P.advance(0.1);
      return `${before} then ${count('ball:launch')}`;
    });
    check('a plunger that is let go during a pause does not shoot; one that is still held does, once it is let go', shots[0] === '0 then 0' && shots[1] === '0 then 1' && physics.plunger.pull < 0.01, `balls shot: ${shots.join('; ')}`);

    fresh();
    physics.spawnBall(26, 60, 0, 0);
    kd('KeyZ'); P.advance(0.02);
    window.dispatchEvent(new Event('blur')); // Cmd+Tab: the key goes up in another window
    const away = ui.still;
    tap('KeyP'); P.advance(0.02);
    const down = !raised('left');
    game.state.mode = 'attract';
    tap('KeyP'); window.dispatchEvent(new Event('blur'));
    check('going to another window pauses a game and lets go of the buttons; there is no pause when nobody plays', away && down && !ui.over, `paused ${away}, flipper down afterwards ${down}, paused in attract mode ${ui.over}`);
    delete audio.setPaused;
  }

  // the menu
  {
    fresh();
    physics.spawnBall(26, 60, 0, 0);
    tap('Tab');
    const drawer = $('drawer');
    const all = () => [...drawer.querySelectorAll('button, input, select')];
    const inside = ui.menu && ui.still && drawer.contains(document.activeElement);
    const nameless = all().filter((e) => !/\w/.test(e.ariaLabel || e.labels?.[0]?.textContent || e.textContent));
    const box = () => drawer.querySelector('.plugin input');
    box().focus(); box().click();
    const stays = document.activeElement === box();
    box().click();
    const n = all().length;
    tap('Escape');
    const shut = !ui.menu && !ui.still && drawer.inert && !drawer.contains(document.activeElement);
    kd('KeyZ'); P.advance(0.02);
    check(`the menu stops the game and takes the keyboard, all ${n} controls in it have a name, a switch keeps the focus, and Esc gives everything back`, inside && !nameless.length && stays && shut && raised('left'), `focus inside ${inside}, ${nameless.length} without a name, focus kept ${stays}, closed ${shut}, flipper works ${raised('left')}`);
    ku('KeyZ');
  }

  // with the mouse alone
  {
    const launch = $('launch');
    launch.setPointerCapture = () => {}; // a made-up pointer cannot be captured
    const point = (type) => launch.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', button: 0, bubbles: true, cancelable: true }));
    const [w, h] = [window.innerWidth, window.innerHeight];
    fresh();
    game.state.mode = 'attract';
    mouse('mousedown', w * 0.7, h / 2); mouse('mouseup', w * 0.7, h / 2); P.advance(0.3);
    const began = game.state.mode;
    point('pointerdown'); P.advance(0.6); point('pointerup'); P.advance(0.05);
    const shot = events.find((e) => e.event === 'ball:launch')?.power || 0;
    const sides = [[w * 0.2, 0], [w * 0.8, 0], [w * 0.2, 2]].map(([x, button]) => {
      mouse('mousedown', x, h / 2, button); P.advance(0.02);
      const s = ['left', 'right'].filter(raised).join();
      mouse('mouseup', x, h / 2, button); P.advance(0.02);
      return s;
    });
    const down = !raised('left') && !raised('right');
    const used = bus.heard('action') || [...physics.parts.values()].some((it) => it.el.action);
    const seldom = !launch.hidden; // while a ball is in play
    const heard = [];
    const off = bus.on('action', (e) => heard.push(e.pressed));
    P.advance(0.05);
    const there = !launch.hidden;
    point('pointerdown'); P.advance(0.05); point('pointerup'); P.advance(0.05);
    off();
    check('LAUNCH stays there while a ball is in play if the table has something for it to do, and only then', seldom === used && there && heard.join() === 'true,false', `used ${used}, there ${seldom}; with a plugin that listens ${there}, heard ${heard}`);
    delete launch.setPointerCapture;
    check('with the mouse alone: a click starts, LAUNCH shoots, each half is a flipper and the right button the right one', began === 'ready' && shot > 0.3 && sides.join(' ') === 'left right right' && down, `click → ${began}, shot with ${shot.toFixed(2)}, flippers ${sides.join(' ')}, down afterwards ${down}`);
  }

  // with fingers alone
  {
    const [x, y, right] = [window.innerWidth * 0.25, window.innerHeight * 0.5, window.innerWidth * 0.75];
    const finger = (type, at, id, px = x, py = y) => {
      const e = new Event('touch' + type, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'timeStamp', { value: at });
      e.changedTouches = [{ identifier: id, clientX: px, clientY: py }];
      view.renderer.domElement.dispatchEvent(e);
    };
    fresh();
    game.state.mode = 'attract';
    finger('start', 0, 1);
    const wait = game.state.mode;
    finger('end', 60, 1);
    const began = game.state.mode;
    game.state.mode = 'over';
    bus.emit('game:over', { score: 0, scores: [0] });
    finger('start', 0, 1); finger('end', 60, 1);
    const seenOff = game.state.mode;
    P.advance(2.1);
    finger('start', 0, 1); finger('end', 60, 1);
    check('a tap starts a game when the finger is lifted, but not in the moment when the last ball is lost', wait === 'attract' && began === 'ready' && seenOff === 'over' && game.state.mode === 'ready', `finger down: ${wait}, up: ${began}; right after a game: ${seenOff}, 2 s later: ${game.state.mode}`);

    fresh();
    finger('start', 0, 1); finger('start', 5, 2, x + 30); finger('start', 10, 3, right); finger('end', 20, 1); P.advance(0.02);
    const held = raised('left') && raised('right');
    finger('end', 30, 2); P.advance(0.02);
    const off = !raised('left') && raised('right');
    finger('end', 40, 3); P.advance(0.02);
    const b = physics.spawnBall(26, 30, 0, 0);
    const calm = () => { physics.cab.swing = 0; game.state.warnings = 0; };
    const swipe = (dx, dy, ms) => {
      events.length = 0;
      Object.assign(b, { x: 26, y: 30, vx: 0, vy: 0 });
      finger('start', 1000, 4);
      for (const k of [0.5, 1, 1.5]) finger('move', 1000 + ms * k, 4, x + dx * k, y + dy * k);
      P.advance(0.02);
      const up = raised('left');
      finger('end', 1000 + ms * 2, 4); P.advance(0.1);
      return events.filter((e) => e.event === 'nudge').map((e) => `${e.dx},${e.dy}`).join(' ') + (up ? ' and still flips' : '');
    };
    const ways = [[80, 9, 100], [-80, 9, 100], [9, -80, 100], [9, 80, 100], [80, 0, 700]].map((w) => { calm(); return swipe(...w); });
    let bumps = 0;
    calm();
    for (let i = 0; i < 20; i++) if (swipe(80, 0, 60)) bumps++;
    check('two fingers on one flipper: it stays up until both are lifted. A quick swipe is one bump that way, a slow one none, and swiping never tilts', held && off && ways.join(' | ') === '1,0 | -1,0 | 0,1 | 0,-1 |  and still flips' && bumps > physics.cfg.nudge.gap && !game.state.tilted, `swipes: ${ways.join(' | ')}; 20 as fast as can be: ${bumps} bumps, tilted ${game.state.tilted}`);
  }

  // the plunger in the hand: taken with the mouse or a finger, it goes as far as it is pulled (see core/controls.js)
  {
    const run = (sec = 0.05) => { for (let i = 0; i < Math.round(sec * 60); i++) { P.controls.poll(1 / 60); P.tick(1 / 60); } };
    const q = physics.plunger;
    const full = (room) => (room < 30 ? 0 : Math.min(0.2 * window.innerHeight, Math.max(40, room))); // px down for a full pull
    let at; // where the ball on the plunger is on the page
    let range;
    const ready = () => {
      fresh();
      game.state.mode = 'attract';
      game.start();
      view.setCameraMode('player');
      view.resetOrbit();
      view.camSmooth = 100;
      P.advance(1.5);
      at = view.onScreen((q.x0 + q.x1) / 2, physics.waiting.y, physics.waiting.r);
      range = full(window.innerHeight - at.y - 12);
      events.length = 0;
    };
    const finger = (type, y = at.y) => {
      const e = new Event('touch' + type, { bubbles: true, cancelable: true });
      e.changedTouches = [{ identifier: 9, clientX: at.x, clientY: y }];
      view.renderer.domElement.dispatchEvent(e);
    };
    /** A hand does not jump: from one place to the next in small steps. */
    const glide = (move, from, to) => { for (let y = from; y !== to;) move((y += Math.sign(to - y) * Math.min(3, Math.abs(to - y)))); };
    const shot = () => events.find((e) => e.event === 'ball:launch')?.power ?? 0;
    const down = (k) => at.y + k * range;

    ready();
    const { yaw, pitch } = view.orbit;
    const drag = (y) => mouse('mousemove', at.x, y);
    mouse('mousedown', at.x, at.y); run(0.3); // taken and not yet pulled: it stays where it is
    const waits = q.pull;
    glide(drag, at.y, down(0.5)); run(0.1);
    const half = q.pull;
    const flips = raised('left') || raised('right');
    glide(drag, down(0.5), down(2)); run(0.1);
    const whole = q.pull;
    glide(drag, down(2), down(0.3)); run(0.1); // it stops at the end of its way: the hand that holds it has to come back all of its own
    const eased = q.pull;
    const turned = view.orbit.yaw !== yaw || view.orbit.pitch !== pitch;
    mouse('mouseup', at.x, down(0.3)); run(0.3);
    const byMouse = shot();

    ready();
    const touch = (y) => finger('move', y);
    finger('start');
    glide(touch, at.y, down(0.7));
    P.controls.poll(0.25); P.tick(0.25); // one long picture, as a slow phone draws them: it goes no further by itself
    const pulled = q.pull;
    finger('end'); run(0.3);
    const byFinger = shot();

    ready();
    finger('start');
    glide(touch, at.y, down(1)); run(0.1);
    finger('cancel'); run(0.3); // the phone rings
    const taken = events.some((e) => e.event === 'ball:launch') || q.pull > 0.02;

    // LAUNCH pulls by itself while it is held, and a hand that moves down from there takes the plunger along. Not where the
    // button lies at the lower edge of a phone: there it only holds
    ready();
    const launch = $('launch');
    const room = full(window.innerHeight - launch.getBoundingClientRect().bottom);
    launch.setPointerCapture = () => {};
    const point = (type, y = 100) => launch.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', button: 0, clientY: y, bubbles: true, cancelable: true }));
    point('pointerdown'); run(0.2);
    const alone = q.pull;
    glide((y) => point('pointermove', y), 100, 106 + 0.4 * (room || 50)); run(0.2);
    const more = q.pull;
    point('pointerup'); run(0.3);
    const byButton = shot();
    delete launch.setPointerCapture;
    const near = (a, b) => Math.abs(a - b) < 0.05;
    const button = room ? near(more, alone + 0.4) && near(byButton, more) : more > alone + 0.15 && near(byButton, more + 0.02);

    fresh(); // a ball is in play: there the same place is a flipper again
    mouse('mousedown', at.x, at.y); run(0.05);
    const side = ['left', 'right'].filter(raised).join();
    mouse('mouseup', at.x, at.y); run(0.05);
    check('the plunger can be taken with the mouse or a finger and pulled as far as one likes, and shoots as hard as it was pulled',
      waits === 0 && near(half, 0.5) && whole === 1 && near(eased, 0.3) && near(byMouse, 0.3) && !flips && !turned && near(pulled, 0.7) && near(byFinger, 0.7) && !taken && alone > 0.1 && button && side === (at.x < window.innerWidth / 2 ? 'left' : 'right'),
      `mouse: taken ${waits.toFixed(2)}, pulled to ${half.toFixed(2)}, ${whole.toFixed(2)} and back to ${eased.toFixed(2)}, shot with ${byMouse.toFixed(2)}, flippers ${flips ? 'up' : 'down'}, table turned ${turned}; finger: ${pulled.toFixed(2)}, shot with ${byFinger.toFixed(2)}; taken away: ${taken ? 'shot' : 'eased back'}; LAUNCH held: ${alone.toFixed(2)}, then ${room ? 'pulled down' : 'no room to pull, held on'}: ${more.toFixed(2)}, shot with ${byButton.toFixed(2)}; with a ball in play that place is the ${side || 'no'} flipper`);
  }

  // Full screen (src/full.js): G and the menu ask for it, and there the mouse pointer goes while the keys play. A browser
  // gives it only in answer to a real key, so its side is played here; `npm run full` goes the whole way with real ones.
  {
    const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const { full } = ui;
    const root = document.documentElement;
    const WISH = 'pinball.full';
    let [el, asked] = [null, 0];
    const tell = () => document.dispatchEvent(new Event('fullscreenchange'));
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => true });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el });
    root.requestFullscreen = () => { asked++; el = root; tell(); return Promise.resolve(); };
    document.exitFullscreen = () => { el = null; tell(); return Promise.resolve(); };
    const moves = (x) => window.dispatchEvent(new MouseEvent('mousemove', { screenX: x, screenY: 300, clientX: x, clientY: 300, bubbles: true }));
    const gone = () => getComputedStyle(view.el).cursor === 'none';
    const rest = full.rest;
    full.rest = 0.06;
    fresh();
    if (ui.over) ui.goOn();
    sessionStorage.removeItem(WISH);
    moves(200);
    const before = !full.on && !gone();
    kd('KeyG'); ku('KeyG');
    await nap(20);
    const filled = full.on && asked === 1 && sessionStorage.getItem(WISH) === '1';
    const byKey = gone(); // asked for with a key: the pointer has gone with it
    moves(260);
    const back = !gone();
    await nap(160);
    const rested = gone();
    kd('KeyZ'); ku('KeyZ'); moves(320); kd('Tab');
    await nap(20);
    const says = [...document.querySelectorAll('#drawer button')].map((b) => b.textContent).filter((t) => /full screen/i.test(t)).join();
    const menu = ui.menu && !gone();
    await nap(160);
    const stays = !gone();
    kd('Escape');
    await nap(20);
    const closed = !ui.menu && gone();
    document.exitFullscreen(); // as Esc does it in a browser
    const left = !full.on && !gone();
    await nap(320);
    const forgot = sessionStorage.getItem(WISH) === null;
    // the page before this one was in full screen: the first key or click has it again
    sessionStorage.setItem(WISH, '1');
    asked = 0;
    window.dispatchEvent(new Event('touchend'));
    const again = asked === 1 && full.on;
    kd('KeyG'); ku('KeyG');
    await nap(320);
    const out = !full.on && sessionStorage.getItem(WISH) === null;
    // a browser inside another program, which neither gives it nor refuses: no answer is a no, and it is not asked for again
    const [patience, toast] = [full.patience, ui.toast];
    const said = [];
    full.patience = 0.05;
    ui.toast = (text) => said.push(text);
    root.requestFullscreen = () => { asked++; return new Promise(() => {}); };
    asked = 0;
    kd('KeyG'); ku('KeyG');
    const hoped = asked === 1 && sessionStorage.getItem(WISH) === '1';
    await nap(120);
    window.dispatchEvent(new Event('touchend'));
    const silent = hoped && asked === 1 && !full.on && sessionStorage.getItem(WISH) === null && said.length === 1 && /does not allow/.test(said[0]);
    Object.assign(full, { patience, rest });
    ui.toast = toast;
    for (const [of, name] of [[document, 'fullscreenEnabled'], [document, 'fullscreenElement'], [root, 'requestFullscreen'], [document, 'exitFullscreen']]) delete of[name];
    fresh();
    check('full screen: G asks for it and the menu says which way it goes; there the mouse pointer goes with a key and when the mouse lies still, is back when it moves, and stays while the menu is open; a wish from the page before is granted with the first key or click, and leaving it is one too; a browser that never answers is told of once and not asked again',
      before && filled && byKey && back && rested && menu && says === 'Leave full screen' && stays && closed && left && forgot && again && out && silent,
      `before ${before}, G: ${filled}, pointer gone ${byKey}, moved: back ${back}, rested: gone ${rested}, menu "${says}" with a pointer ${menu}, which stays ${stays}, closed: gone ${closed}, left: pointer back ${left} and forgotten ${forgot}, wished: asked again ${again}, G out ${out}, no answer: ${silent ? 'said once' : `asked ${asked} times, said ${JSON.stringify(said)}`}`);
  }

  // with a gamepad alone (a made-up one)
  {
    const felt = [];
    const pad = { index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: async (kind, o) => { felt.push(o); } } };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad, null] });
    const push = (i, value = 1) => { pad.buttons[i] = { pressed: value > 0.5, value }; pad.timestamp = performance.now(); };
    const run = (sec = 0.02) => { for (let i = 0; i < sec * 60; i++) { controls.poll(1 / 60); P.tick(1 / 60); } };
    fresh();
    game.state.mode = 'attract';
    push(9); await pictures(3); push(9, 0); await pictures(2);
    const began = game.state.mode;
    push(6, 0.6); push(5); run();
    const up = raised('left') && raised('right');
    push(6, 0); push(5, 0); run();
    const down = !raised('left') && !raised('right');
    const buzzed = felt.length;
    events.length = 0;
    pad.axes[0] = -1; run(0.3); pad.axes[0] = 0; run(0.05); push(12); run(0.1); push(12, 0); run();
    const bumps = events.filter((e) => e.event === 'nudge').map((e) => `${e.dx},${e.dy}`).join(' ');
    pad.axes[3] = 0.6; run(0.3);
    const { pull } = physics.plunger;
    pad.axes[3] = 0; run(0.1);
    const shot = events.find((e) => e.event === 'ball:launch')?.power || 0;
    push(9); run(); push(9, 0); run();
    const paused = ui.still;
    push(0); run(); push(0, 0); run();
    const on = !ui.still;
    game.entry = { letters: [0, 0, 0], pos: 0, player: 0, score: 1 };
    push(7); run(); push(7, 0); push(0); run(); push(0, 0); run();
    const letter = `${game.entry.letters[0]}/${game.entry.pos}`;
    game.entry = null;
    const { leave, sound } = ui;
    const calls = [];
    ui.leave = () => calls.push('arcade');
    ui.sound = () => calls.push('sound');
    const push1 = (i) => { push(i); run(); push(i, 0); run(); };
    push1(2); push1(8); push1(9); push1(8); push1(0); game.state.mode = 'attract'; push1(8);
    Object.assign(ui, { leave, sound });
    check('with a gamepad: X switches the sound, and Back leads to the arcade, but only in a pause and between games', calls.join() === 'sound,arcade,arcade', calls.join(', '));
    fresh();
    check('with a gamepad alone: Start, flippers on triggers and shoulders, bumps with stick and cross, the plunger as far as the stick is pulled, pause and initials', began === 'ready' && up && down && bumps === '-1,0 0,1' && Math.abs(pull - 0.6) < 0.03 && Math.abs(shot - 0.6) < 0.06 && paused && on && letter === '1/1', `Start → ${began}, flippers up ${up} and down ${down}, bumps ${bumps}, stick at 0.60: plunger at ${pull.toFixed(2)}, shot with ${shot.toFixed(2)}, paused ${paused} and on ${on}, initials ${letter}`);

    const rumble = () => { ui.toggle(); [...document.querySelectorAll('#drawer label')].find((l) => l.textContent.startsWith('Rumble')).querySelector('input').click(); ui.toggle(); };
    fresh();
    rumble();
    felt.length = 0;
    push(6); run(); push(6, 0); run();
    const quiet = felt.length;
    rumble();
    push(6); run(); push(6, 0); run();
    check('a flipper can be felt in the gamepad, and the switch in the menu turns that off', buzzed > 0 && quiet === 0 && felt.length > 0, `felt ${buzzed} times, switched off ${quiet}, on again ${felt.length}`);

    fresh();
    push(6); run();
    pad.connected = false; run();
    const waits = ui.still && !/Start/.test($('paused').textContent + $('help').textContent);
    ui.goOn(); run();
    check('when the gamepad is gone the table waits and names other buttons, and nothing is held any more', waits && !raised('left'), `paused with ${ui.using} ${waits}, then the flipper is ${raised('left') ? 'up' : 'down'}`);
    delete navigator.getGamepads;
    await pictures(2);
  }

  // the card that tells how to play
  {
    fresh();
    game.state.mode = 'attract';
    const { rules } = machine;
    const { howTo } = layout;
    layout.howTo = ['<img src=x> FEED THE CAT'];
    tap('KeyH');
    const open = ui.card && $('card').contains(document.activeElement);
    tap('KeyH');
    const shut = !ui.card;
    const [keys, touch, padded] = ['keys', 'touch', 'pad'].map((u) => {
      ui.using = u;
      ui.howTo();
      const text = $('card').querySelector('img') ? '' : $('card').textContent;
      ui.howTo();
      return text;
    });
    layout.howTo = howTo;
    const T = plugins.isEnabled('story') && rules.story;
    const must = ['<img src=x> FEED THE CAT', ...(T ? [T.finale?.name, ...Object.values(rules.shots).map((d) => d.name)] : []), game.config.replay && game.config.replay.toLocaleString(), plugins.isEnabled('multiball') && 'Multiball', plugins.isEnabled('skill-shot') && game.topLanes.length && 'Skill shot'].filter(Boolean);
    const missing = must.filter((t) => ![keys, touch, padded].every((c) => c.includes(t)));
    const twice = [...document.querySelectorAll('.shots b')].map((e) => e.textContent).filter((t, i, all) => all.indexOf(t) !== i || [...document.querySelectorAll('#card dd')].some((e) => new RegExp(`${t.replace(/\W/g, '.')}( or|,.*) ${t.replace(/\W/g, '.')}`).test(e.textContent)));
    check('H opens and closes a card with the controls for what is in the hands and the rules of this machine, all of it as plain text', open && shut && !missing.length && !twice.length && keys.includes('Space') && touch.includes('swipe') && padded.includes('left stick') && !touch.includes('Space'), missing.length ? 'missing: ' + missing.join(', ') : twice.length ? 'said twice: ' + twice.join(', ') : `opened ${open}, closed ${shut}, ${must.length} things looked for`);
  }

  {
    fresh();
    game.state.mode = 'attract';
    game.start();
    const help = $('help');
    help.style.maxWidth = '150px'; // no room for all of it in one line
    const torn = [];
    const told = ['keys', 'mouse', 'touch', 'pad'].map((u) => {
      ui.using = u;
      torn.push(...[...help.children].filter((e) => !/^\S+ .*[a-z]$/.test(e.textContent) || e.getClientRects().length > 1).map((e) => e.textContent));
      const said = [new Set(), new Set()];
      for (let i = 0; i < 45; i++) { P.advance(0.1); ui.paint(); said[0].add($('hud-msg').textContent.split(',')[0]); said[1].add(view.board.say.hint); }
      return said.map((words) => [...words].find((w) => /^HOLD/.test(w)));
    });
    ui.using = using;
    help.style.maxWidth = '';
    check('the line of keys never comes between a key and what it does', !torn.length, torn.join(', '));
    check('the display of the machine asks for what the player has in hand, as the line in the corner does', told.every(([line, display]) => line && line === display), told.map((w) => w.join(' / ')).join(', '));
  }

  // what lies over the table leaves free what has to be seen. As the player's camera shows it: any other may be turned or closer
  {
    ui.using = 'touch';
    const { camMode } = view;
    const orbit = { ...view.orbit };
    view.setCameraMode('player');
    view.camSmooth = 100;
    fresh();
    game.state.mode = 'attract';
    game.start();
    P.advance(1.5);
    view.camera.updateMatrixWorld(true);
    const r = view.el.getBoundingClientRect();
    const at = (x, y) => { const p = view.toWorld(view.P(x, y, 1)).project(view.camera); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; };
    const pl = physics.plunger;
    const spots = { ball: at(physics.balls[0].x, physics.balls[0].y), plunger: at((pl.x0 + pl.x1) / 2, pl.rest - 1), ...Object.fromEntries(layout.flippers.flatMap((f) => [[`${f.id} pivot`, at(f.x, f.y)], [`${f.id} tip`, at(f.x + (f.key === 'left' ? 8 : -8), f.y - 4)]])) };
    if (!view.short) { // and the display in the backbox
      const { min, max } = (view.screen.geometry.computeBoundingBox(), view.screen.geometry.boundingBox);
      const p = view.screen.localToWorld(view._w.set((min.x + max.x) / 2, min.y + (max.y - min.y) * 0.3, 0)).project(view.camera);
      spots.display = [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
    }
    game.display.show('SHIP IN DISTRESS COMPLETE  60,000', 3000, 9);
    P.advance(0.05);
    ui.toast('Gamepad ready. The triggers are the flippers, A is the plunger', 50);
    const over = [...document.querySelectorAll('#keys > *, #hud > *, #toast')].flatMap((e) => {
      const b = e.getBoundingClientRect();
      return b.width ? Object.entries(spots).filter(([, [x, y]]) => x > b.left - 10 && x < b.right + 10 && y > b.top - 10 && y < b.bottom + 10).map(([name]) => `${e.id || e.className} over the ${name}`) : [];
    });
    check(`no button and no line lies over the ball, the plunger, a flipper or the display (${window.innerWidth}x${window.innerHeight})`, !$('launch').hidden && !over.length, over.join(', '));

    // a table may stand in a bright room: the words over it bring a dark ground of their own
    const dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const light = (colors) => { // of all of them painted over something white
      for (const c of ['#fff', ...colors]) { dot.fillStyle = c; dot.fillRect(0, 0, 1, 1); }
      const [red, green, blue] = [...dot.getImageData(0, 0, 1, 1).data].map((v) => (v / 255) ** 2.2);
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
    };
    const ground = (e) => { if (e === document.body) return []; const s = getComputedStyle(e); return [...ground(e.parentElement), s.backgroundColor, ...(s.backgroundImage.match(/rgba?\(.*?\)/) || [])]; };
    const words = [...document.querySelectorAll('#hud-who, #hud-score, #hud-ball, #hud-msg, #keys button, #help')].filter((e) => e.offsetWidth).map((e) => [e.id, light([...ground(e), getComputedStyle(e).color]) / light(ground(e))]);
    const pale = words.filter(([, k]) => k < 4.5);
    check('all words over the table can be read, even in front of something white', words.length > 6 && !pale.length, (pale.length ? pale : words).map(([id, k]) => `${id} ${k.toFixed(1)}`).join(', '));
    view.setCameraMode(camMode);
    Object.assign(view.orbit, orbit);
    ui.using = using;
  }

  // bump and tilt, with this machine's own tilt bob
  {
    fresh();
    const { gap, warnings } = physics.cfg.nudge;
    const b = physics.spawnBall(26, 30, 0, 0);
    const { vx } = b;
    game.nudge(1, 0);
    P.advance(0.02);
    const kick = Math.abs(b.vx - vx);
    P.advance(0.5);
    const free = !count('tilt:warning') && !game.state.tilted;
    let bumps = 0;
    for (; bumps < 40 && !game.state.tilted; bumps++) { Object.assign(b, { x: 26, y: 30, vx: 0, vy: 0 }); game.nudge(1, 0); P.advance(0.1); }
    const warned = count('tilt:warning');
    kd('KeyZ'); P.advance(0.05);
    const dead = game.state.tilted && !physics.flippersEnabled && !raised('left');
    ku('KeyZ');
    const { score, ball } = game.state;
    for (let i = 0; i < 900 && game.state.ball === ball; i++) P.tick(1 / 60);
    check(`a bump moves the ball and is free; go on bumping and there ${warnings === 1 ? 'is 1 warning' : `are ${warnings} warnings`}, then TILT: dead flippers, no bonus, and the next ball is as new`, kick > 1 && free && bumps > gap && warned === warnings && dead && game.state.score === score && game.state.ball === ball + 1 && !game.state.tilted && physics.flippersEnabled, `bump Δvx=${kick.toFixed(1)}, warnings=${warned}, tilt after ${bumps} more in a row, then ball ${game.state.ball}`);
  }

  renderer.compileAsync = compileAsync;
  const late = renderer.info.programs.filter((p) => !made.has(p));
  check('no picture of a game has to wait for a shader: all are made before the first one, or in the background', !late.length, late.map((p) => p.name || p.type).join(', '));

  // what was built in front of the player, a few parts between two pictures, is the table that a build in one go makes
  const sum = () => { let [models, points] = [0, 0]; view.tableRoot.traverse((o) => { if (o.isMesh) { models++; points += o.geometry.attributes.position.count * (o.count ?? 1); } }); return `${models} models with ${points} points`; };
  const watchedIt = view.drafts; // the whole table in any case, and before that one now and then: a fast computer has no time for many
  const took = [...(window.cl?.q ?? [])].find((c) => c[1] === 'game_load')?.[2].build_ms ?? Infinity;
  for (const steps = view.skinSteps(view.skin, true); !steps.next().done;) view.draft();
  const bit = sum();
  view.setSkin(view.skin);
  const whole = sum();
  P.applySkin(view.skin.id); // and everybody else hears of the new one
  check('a table is built in front of you, a few parts between two pictures, and it is the same table as one built in one go', watchedIt > Math.min(2, Math.floor(took / 400)) && !view.ghost && bit === whole, `${watchedIt} pictures in the ${took} ms while it loaded; ${bit}, in one go ${whole}`);

  // skins hot-swap + plugin disable/enable leaves no leaked handlers
  const skins = machine.skins.map((s) => s.id);
  const skin0 = view.skin.id;
  let skinErr = null;
  try { for (const s of skins) { P.applySkin(s); P.advance(0.1); } } catch (e) { skinErr = e.message; }
  const { palette } = view.skin;
  const accent = palette.ui;
  palette.ui = 'var(--none, url(//example.com/a))'; // CSS takes this for a colour, and where it is a background the browser would call that server
  P.applySkin(view.skin.id);
  const passed = document.documentElement.style.getPropertyValue('--ui');
  palette.ui = accent;
  P.applySkin(skin0);
  const { pbrOn } = view;
  view.pbrOn = false;
  const plain = view.mat({ color: '#fff' }, { relief: view.relief('verify', { w: 1, px: 8, colour() {} }, () => {}) });
  view.pbrOn = pbrOn;
  check('what is printed on a thing can still be read when the surface detail is off', plain.map && !plain.normalMap && !plain.roughnessMap, `picture ${!!plain.map}, relief ${!!plain.normalMap}`);
  check('only a colour gets from a skin into the styles of the page', /^#[\da-f]{6}$/.test(passed), passed);
  check(`${skins.length === 1 ? 'the skin applies' : `all ${skins.length} skins apply`} and render`, !skinErr, skinErr || skins.join(', '));

  P.advance(0.1);
  const { memory } = view.renderer.info;
  const had = memory.textures;
  for (let i = 0; i < 3; i++) { P.applySkin(skin0); P.advance(0.05); }
  check('building the table again frees what was there before', memory.textures <= had, `${had} textures, ${memory.textures} after three more builds`);

  // the models: whole shapes whose faces are lit from the side you see
  const wrong = [];
  let meshes = 0;
  view.tableRoot.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const lit = !o.material.isShaderMaterial || /\bnormal\b/.test(o.material.vertexShader); // what shines by itself needs no normals
    const f = faults(o.geometry, [-1e3, 1e3, -1e3, 1e3, -1e3, 1e3], { closed: false, lit });
    if (f && (o.material.side !== THREE.DoubleSide || !f.includes('wrong side'))) wrong.push(`${f} (at ${o.localToWorld(o.geometry.boundingBox.getCenter(new THREE.Vector3())).toArray().map(Math.round)})`);
  });
  check(`all ${meshes} models on the table are sound`, !wrong.length, wrong.slice(0, 4).join('; '));
  fresh();
  const handlers = () => [...bus.m.values()].reduce((a, l) => a + l.length, 0);
  const ids = [...plugins.live.keys()];
  const c0 = handlers();
  ids.forEach((id) => plugins.disable(id, false));
  const c1 = handlers();
  ids.forEach((id) => plugins.enable(id, false));
  const c2 = handlers();
  check(`all ${ids.length} plugins unload cleanly and reload`, c1 < c0 && c2 === c0, `handlers ${c0} → ${c1} (all off) → ${c2} (all on)`);
  plugins.disable('fx-replay', false);

  // swing gate
  fresh();
  const gate = physics.gates[0];
  if (gate) {
    let open = 0;
    physics.serve();
    game.state.mode = 'ready';
    kd('Space'); P.advance(1.2); ku('Space');
    for (let i = 0; i < 300; i++) { P.tick(1 / 60); open = Math.max(open, gate.a - gate.def.a0); }
    for (const b of [...physics.balls]) physics.removeBall(b); // a ball bouncing back against the gate would hold it ajar
    P.advance(0.6);
    check('swing gate opens for the plunged ball and closes again', open > 0.2 && Math.abs(gate.a - gate.def.a0) < 0.05, `opened ${open.toFixed(2)} rad`);
  }

  // multiball: as many real balls into the saucer as the plugin wants locked, and they all come back at once
  if (plugins.isEnabled('multiball') && layout.kickers.length) {
    fresh();
    const { balls: locks, jackpot } = plugins.getSettings('multiball');
    const k = layout.kickers[0];
    let early = 0;
    let most = 0;
    for (let i = 0; i < locks; i++) {
      early = Math.max(early, game.left - 1); // only the ball that was served in place of the locked one
      for (const b of [...physics.balls]) physics.removeBall(b);
      game.feeds = [];
      game.state.mode = 'play';
      if (i) bus.emit('bank:complete', { bank: 'A' }); // the drop targets light the lock again
      physics.spawnBall(k.x + 0.3, k.y - k.r - 1, 0, 90);
      P.advance(1);
    }
    for (let i = 0; i < 60 * (locks + 1) && most < locks; i++) { P.tick(1 / 60); most = physics.inPlay; }
    const ramp = layout.ramps.find((r) => r.points !== 0) || { id: 'ramp' };
    for (let i = 0; i < 2; i++) bus.emit('ramp', { id: ramp.id, phase: 'exit', def: ramp, x: 26, y: 60 });
    const paid = events.filter((e) => e.event === 'jackpot').map((e) => e.points);
    check(`multiball: ${locks} locked balls come back together, and every ramp is a bigger jackpot`, early <= 0 && most === locks && paid[0] === jackpot && paid[1] === 2 * jackpot, `${most} balls at once, jackpots ${paid.join(', ')}`);
  }

  // story: a real ball into the start shot begins the chapter that is lit, with its lamp, goal and picture
  const S = plugins.isEnabled('story') && machine.rules.story;
  if (S) {
    const { shots } = machine.rules;
    const hit = (sid) => {
      const d = shots[sid];
      const item = physics.parts.get(d.id) || [...physics.parts.values()].find((it) => it.el.score?.[d.on]);
      bus.emit(d.on, { id: d.id, phase: d.phase, kind: d.kind, item, def: item?.def || { kind: d.kind }, ball: { x: 26, y: 50, z: 1.35, r: 1.35, vx: 0, vy: 0, nx: 0, ny: 1, of: 'steel', matter: physics.cfg.matter.steel }, x: 26, y: 50 }); // made of steel, as a ball is: a rule may ask how heavy it is
    };
    const lit = () => S.chapters.find((c) => c.lamp && lamps.get(c.lamp)?.mode === 'blink');
    fresh();
    const other = lit();
    fresh();
    if (!lit()) for (let i = 0; i < (S.qualify?.count || 1); i++) hit([].concat(S.qualify.shot)[0]);
    const ch = lit();
    check('story: a chapter is lit, and not the same one in every game', ch && (S.firstLit === false || S.chapters.length < 2 || other !== ch), `${other?.name}, then ${ch?.name}`);
    const start = [].concat(S.start)[0];
    const tgt = [...layout.holes, ...layout.kickers].find((x) => x.id === shots[start].id);
    for (const d of physics.drops) d.down = true;
    if (tgt) physics.spawnBall(tgt.x + 0.3, tgt.y - tgt.r - 1, 0, 90); else hit(start);
    for (let i = 0; i < 240 && !game.story; i++) P.tick(1 / 60);
    const st = game.story;
    const lamp = lamps.get(ch?.lamp);
    const pic = st?.image && machine.image(st.image);
    check(`story: shooting "${shots[start].name || start}" starts it`, st && st.name === ch?.name && st.timeLeft > 0 && !!st.goal && lamp?.mode === 'pulse' && (!ch.image || (pic && pic.naturalWidth > 0)), st ? `${st.name}: goal "${st.goal}", ${Math.ceil(st.timeLeft)} s, lamp ${ch?.lamp}=${lamp?.mode}, picture ${pic ? pic.naturalWidth + 'px' : 'none'}` : 'no chapter started');
    const before = st?.goal;
    if (ch) hit([].concat(ch.goals[0].shot)[0]);
    P.advance(0.1);
    check('story: making the lit shot advances the goal', game.story ? game.story.goal !== before : seen.chapter >= 2, `"${before}" → "${game.story?.goal ?? 'chapter complete'}"`);
  }

  // scoreboard: the display is lit, and a good score asks for initials and lands on the table
  fresh();
  P.advance(0.5);
  const lit = (() => {
    const c = view.bbCanvas.getContext('2d').getImageData(...[60, 400, 900, 230].map((v) => Math.round((v * view.bbCanvas.width) / 1024))).data; // a phone's glass has fewer pixels
    let n = 0;
    for (let i = 0; i < c.length; i += 16) if (c[i] + c[i + 1] + c[i + 2] > 380) n++;
    return n;
  })();
  check(`scoreboard (${view.skin.backbox?.display?.type || 'plain'}) is drawing lit digits`, lit > 150, `${lit} bright samples in the display window`);

  // ---- a game that is written down, and played again (core/tape.js) ----
  // Nothing moves this game but the keys and the plunger, as a player's hands would: then its tape holds all of it.
  {
    view.stopReplay();
    game.entry = null;
    game.state.mode = 'attract';
    game.start();
    const started = !!game.tape && physics.steps === game.tape.game.origin && game.tape.game.tape.length === 0;
    for (let i = 0; i < 1500 && game.state.mode !== 'over'; i++) {
      if (game.state.mode === 'ready' && physics.waiting && !physics.plunger.pulling && !physics.plunger.vy) { kd('Space'); P.advance(0.9); ku('Space'); }
      if (i % 7 === 3) { kd(i % 2 ? 'KeyZ' : 'Slash'); P.advance(0.1); ku(i % 2 ? 'KeyZ' : 'Slash'); }
      P.advance(0.25);
    }
    const tape = P.tape;
    P.checkedTape = tape; // tools/shoot.mjs plays it once more without a browser, as a server would
    const ins = (tape?.tape || []).filter((it) => Array.isArray(it) && it.length > 1);
    game.entry = null; // nobody enters initials for it
    const mine = [...plugins.live.keys()].join();
    let said = null;
    bus.on('watch', (e) => { if (!e.on) said = e; }, 'verify');
    let heard = false;
    try { P.watch(JSON.parse(JSON.stringify(tape))); } catch (e) { said = { ok: false, why: e.message }; }
    for (let i = 0; i < 6000 && P.watching; i++) {
      if (i === 8) { const n = game.tape.game.tape.length; kd('KeyZ'); kd('KeyA'); ui.pause(); ui.goOn(); P.advance(0.05); ku('KeyZ'); ku('KeyA'); heard = game.tape.game.tape.slice(n).some((it) => Array.isArray(it) && it.length > 1 && !ins.some((x) => x[0] === it[0])); }
      P.advance(0.25);
    }
    check('every game is written down while it is played: the dice, the time between pictures, and what the keys did', started && tape?.end === 'over' && tape.machine === game.taped.machine && tape.table === game.taped.table && ins.some((it) => it[1] === 'plunger') && ins.some((it) => it[1] === 'flipper') && tape.marks.length >= game.config.balls, `${tape?.tape.length} entries, ${ins.length} inputs, ${tape?.result?.scores} in ${tape?.result?.secs} s, ${tape?.end}`);
    check('the sums of this browser come out as they do everywhere (core/sums.js): so its tape is the same game on a server, and in any other browser', exact() && tape?.math === PRINT, `${tape?.math}, and everywhere it is ${PRINT}${exact() ? '' : ': something has put other sums in Math\'s place'}`);
    check('and played again from its tape it is the same game, score for score', said?.ok && JSON.stringify(said.scores) === JSON.stringify(tape.result.scores) && said.steps === tape.result.steps, `${said?.scores} on step ${said?.steps}, the tape says ${tape?.result?.scores} on ${tape?.result?.steps}. ${said?.why || ''}`);
    check('while a tape is played the keys do nothing to it, and afterwards the machine is the player\'s again', !heard && !P.watching && !game.deaf && P.tape === tape && [...plugins.live.keys()].join() === mine && /over|attract/.test(game.state.mode), `heard=${heard} deaf=${game.deaf} mode=${game.state.mode}`);
    // and the menu has it: the last game with its score, to watch again or to keep as a file
    {
      const drawer = document.getElementById('drawer');
      const named = (text) => [...drawer.querySelectorAll('button')].find((b) => b.textContent === text);
      if (!ui.menu) ui.toggle();
      const offered = !!named('Watch it again') && !!named('Keep its tape') && drawer.textContent.includes(Math.round(tape.result.scores[0]).toLocaleString());
      let file = null;
      const link = window.HTMLAnchorElement.prototype;
      const { click } = link;
      link.click = function () { file = { name: this.download, href: this.href }; }; // no file is written here
      named('Keep its tape')?.click();
      const kept = file ? await fetch(file.href).then((r) => r.text()).catch((e) => e.message) : '';
      let drawn = null;
      link.click = function () { drawn = { name: this.download, href: this.href }; };
      named('Keep a picture of where its balls went')?.click();
      link.click = click;
      const svg = drawn ? await fetch(drawn.href).then((r) => r.text()).catch((e) => e.message) : '';
      const track = P.track;
      const sum = (track?.scores || []).reduce((a, sc) => a + sc[1], 0);
      view.flasher('all', 0.3);
      const before = physics.time;
      named('Watch it again')?.click();
      const [plays, shut] = [!!P.watching, !ui.menu];
      P.advance(0.5);
      // the tape begins at the time its game began: the clock goes back, and a flasher that was lit must not burn on until its old time comes again
      const [back, burning] = [physics.time < before, (view.dyn.flashers || []).filter((f) => f.until > physics.time).length];
      if (!ui.menu) ui.toggle();
      const stop = named('Stop the tape');
      stop?.click();
      const stopped = !P.watching && !named('Stop the tape') && !!named('Watch it again');
      if (ui.menu) ui.toggle();
      check('the menu has the last game: its score, a button that plays it again and can be stopped, and one that keeps its tape as a file', offered && plays && shut && !!stop && stopped && kept === JSON.stringify(tape) && file.name === `${tape.machine}-${Math.max(...tape.result.scores)}.tape.json` && P.tape === tape, `offered=${offered} plays=${plays} shut=${shut} stop=${!!stop} stopped=${stopped} file=${file?.name}, ${kept.length} bytes${kept === JSON.stringify(tape) ? '' : ', not the tape'}${P.tape === tape ? '' : ', and the last game is now another'}`);
      check('and where its balls went: every ball of the game from where it came to where it was lost, its scores adding up, and a picture of it to keep', track?.machine === tape.machine && track.seed === tape.seed && track.balls.length >= tape.marks.length && track.balls.every((b) => b.way.length >= 8 && b.to > b.from) && sum === tape.result.scores[0] && svg.startsWith('<svg') && (svg.match(/<polyline/g) || []).length >= track.balls.length && !/NaN|undefined/.test(svg) && drawn?.name === `${tape.machine}-${Math.max(...tape.result.scores)}.track.svg`, `${track?.balls.length} balls, ${track?.scores.length} scores that make ${sum} of ${tape.result.scores[0]}, ${drawn?.name}, ${(svg.length / 1024).toFixed(0)} KB`);
      check('a tape sets the clock of the machine back to when its game began, and no flasher burns on until its old time comes again', back && !burning, `the clock went from ${before.toFixed(1)} to ${physics.time.toFixed(1)} s, ${burning} of ${(view.dyn.flashers || []).length} flashers still lit`);
    }
    // "I just saw a glitch": R saves the game up to this moment, while it goes on
    {
      const key = document.getElementById('glitch-btn');
      let file = null;
      const link = window.HTMLAnchorElement.prototype;
      const { click } = link;
      link.click = function () { file = { name: this.download, href: this.href }; }; // no file is written here
      game.start(); P.advance(1);
      const at = physics.steps;
      tap('KeyR');
      const saved = file ? await fetch(file.href).then((r) => r.json()).catch(() => null) : null;
      const on = game.state.mode !== 'over' && !ui.still && !!game.tape;
      const shown = !key.hidden && key.getBoundingClientRect().width > 30;
      file = null;
      key.click(); // the button is the same, but not twice within a second
      const twice = !!file;
      link.click = click;
      P.advance(0.2);
      check('R saves the game up to this moment as a file, for a glitch, and the game goes on', saved?.end === 'glitch' && saved.glitch.step === at && saved.result.steps === at && saved.glitch.balls.length === 1 && on && shown && !twice && physics.steps > at, `${saved ? `step ${saved.glitch?.step} of ${at}, ${saved.glitch?.balls.length} ball` : 'no file'}, on=${on} shown=${shown} twice=${twice}`);
      game.cut('quit');
      for (const b of [...physics.balls]) physics.removeBall(b);
      game.state.mode = 'attract';
    }
    fresh();
  }
  game.state.score = 987654;
  game.state.ball = game.state.balls;
  physics.spawnBall(26, 1.5, 0, -50);
  for (let i = 0; i < 900 && !game.entry; i++) P.tick(1 / 60);
  const asked = !!game.entry;
  const instead = asked ? '' : ` (${game.state.mode}, score ${game.state.score}, extra balls ${game.state.extraBalls}, balls ${game.left}, replay ${!!view.replay})`;
  kd('Slash'); ku('Slash'); kd('Space'); ku('Space'); // B
  kd('KeyZ'); ku('KeyZ'); kd('Space'); ku('Space'); // a blank: one back from A
  const { toast } = ui;
  const said = [];
  ui.toast = (text) => said.push(text);
  if (asked) for (const [code, key] of [['KeyQ', 'й'], ['KeyE', 'e']]) { kd(code, { key }); ku(code); } // typed. The first is no letter of ours, and in a game both ask whether you want to go to another machine
  ui.toast = toast;
  P.advance(0.5);
  const top = game.scores[0];
  const stored = JSON.parse(store.getItem(game.key + '.scores') || '[]')[0];
  check('high score: flippers pick initials, launch sets them, or they are typed, and no key leads away meanwhile; the table is saved for this machine', asked && !game.entry && top?.score === 987654 && stored?.score === 987654 && top.name === 'B E' && !said.length, `asked=${asked}${instead} top=${top?.name} ${top?.score} key=${game.key}.scores ${said.join(' ')}`);
  // put the player's real table back
  if (savedScores === null) store.removeItem(game.key + '.scores');
  else store.setItem(game.key + '.scores', savedScores);
  game.scores = game.loadScores();
  game.state.high = game.scores[0]?.score || 0;

  await verifyPicture(P, check, fresh);

  // how well the device keeps up: the pictures of the real loop are counted, and the site is told of them and of the device
  {
    fresh();
    P.meter.clear();
    await pictures(40);
    const queue = window.cl?.q; // what waits for the site's own script, where that is not on the page
    const before = queue?.length;
    const said = P.tell(0);
    const sent = queue?.[before];
    const canvas = view.renderer.domElement;
    const whole = said && said.game === 'pinball' && said.level === machine.id && said.non_interaction === true && said.fps > 0 && said.ms > 0 && said.calls > 0 && said.tris > 0
      && said.tier === view.tier.name && said.px === `${canvas.width}x${canvas.height}` && said.screen.startsWith(`${window.innerWidth}x${window.innerHeight}@`) && typeof said.card === 'string' && said.cores >= 0;
    const fits = said && Object.keys(said).length <= 30 && JSON.stringify(said).length < 2000; // more than that the site drops
    check('the pictures are counted as they come, and the site is told what they took and on what device', whole && fits && (!queue || (sent?.[1] === 'game_perf' && sent[2] === said)) && P.meter.gaps.n === 0,
      said ? `${Object.keys(said).length} values, ${JSON.stringify(said).length} bytes: ${JSON.stringify(said)}` : `nothing to tell after ${P.meter.gaps.n} pictures (a page that is out of sight draws none)`);

    // it is told by itself when a game is over and when the player goes away, once there are ten seconds to tell of
    if (queue) {
      const at = queue.filter((a) => a[1] === 'game_perf').length; // how many there were
      const told = () => queue.filter((a) => a[1] === 'game_perf').length - at;
      const feed = (sec) => { P.meter.skip(); P.meter.frame(0); for (let i = 0; i < sec * 60; i++) P.meter.frame(1 / 60, 1, 2, 100, 1000); };
      const over = () => { game.state.mode = 'over'; bus.emit('game:over', { score: 0, scores: [0] }); };
      feed(5); over();
      const early = told();
      feed(6); over();
      const ended = told();
      const secs = queue.findLast((a) => a[1] === 'game_perf')[2].secs;
      feed(11);
      const site = window.carterlitics;
      let sent = 0;
      window.carterlitics = { flush: () => sent++ };
      const sight = (hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); };
      sight(true);
      const gone = told();
      sight(true); // and nothing twice
      const twice = told();
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
      if (site) window.carterlitics = site; else delete window.carterlitics;
      if (ui.over) ui.goOn();
      check('the site hears of the pictures after a game and when the player goes away, and of ten seconds or more only', early === 0 && ended === 1 && secs === 11 && gone === 2 && twice === 2 && sent === 2,
        `after 5 s and a game over: ${early}; after 11 s: ${ended}, of ${secs} s; gone after 11 s more: ${gone}, and gone again: ${twice}; sent at once ${sent} times`);
    }
  }

  // audio: every voice can be heard on speakers as small as a laptop's, and what a player steers by is loud there
  const r = await P.selfTest();
  const steer = /^(flipperUp|bumper|sling|standup|dropHit|kicker|eject|vuk|magnetOn)$/;
  const soft = Object.entries(r).filter(([k, v]) => v.peak > 1 || !(v.laptop > (steer.test(k) ? -34 : -46))).map(([k, v]) => `${k} ${v.laptop} dB, peak ${v.peak}`);
  check(`audio: all ${Object.keys(r).length} voices are heard, also on a laptop`, !soft.length, soft.length ? soft.join('; ') : 'ok');
  // the recordings: every one this table fetches is there, and as loud as the synthesised voice it stands in for
  const { takes } = P.audio;
  await takes.load(new OfflineAudioContext(1, 1, 44100));
  const missing = [...takes.book.keys()].filter((name) => !takes.ready.has(name));
  const heard = await P.selfTest(takes);
  const off = [...Object.entries(heard)].filter(([k, v]) => v.peak > 1 || Math.abs(v.laptop - r[k].laptop) > 7 && v.laptop < (steer.test(k) ? -34 : -46)).map(([k, v]) => `${k} ${v.laptop} dB, synthesised ${r[k].laptop}, peak ${v.peak}`);
  check(`audio: ${takes.ready.size} recorded sounds are there, and all voices are heard with them`, takes.ready.size > 30 && !missing.length && !off.length, [...missing.map((m) => `${m} is missing`), ...off].join('; ') || 'ok');

  bus.offOwner('verify');
  ui.using = using;
  view.stopReplay();
  if (hadReplay) plugins.enable('fx-replay', false);
  for (const b of [...physics.balls]) physics.removeBall(b);
  game.entry = null;
  game.story = null;
  game.state.mode = 'attract';
  game.state.score = 0;
  return out;
}
