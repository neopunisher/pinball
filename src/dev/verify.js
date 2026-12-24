// In-browser end-to-end checks against the real running game, whichever machine is loaded.
// Run in the page console:  await __pinball.verify()
// Each check drives the real physics/game/plugins/renderer and reports PASS/FAIL with evidence.
import * as THREE from 'three';
import { store } from '../core/store.js';
import { faults } from './faults.js';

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
    game.start();
    P.advance(0.2);
    for (const b of [...physics.balls]) physics.removeBall(b);
    for (const m of physics.magnets) physics.setMagnet(m.def.id, false);
    game.state.mode = 'play';
    game.state.saveUntil = 0;
    game.state.score = 0;
    events.length = 0;
  };
  plugins.disable('fx-replay', false); // replays hold the game still; checked on their own below

  // launch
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
    const hb = physics.spawnBall(h.x + 0.3, h.y - h.r - 1, 0, 90);
    let low = 9;
    for (let i = 0; i < 300 && !events.some((e) => (e.event === 'tunnel' && e.phase === 'exit') || e.event === 'eject'); i++) { P.tick(1 / 60); low = Math.min(low, hb.z); }
    P.advance(0.2);
    const far = Math.hypot(hb.x - h.x, hb.y - h.y);
    check(`hole "${h.id}": ball drops below the playfield and comes back${h.to ? ' somewhere else' : ''}`, seen.hole > 0 && low < -1 && hb.z > 0 && (!h.to || far > 10), `lowest z=${low.toFixed(1)}, reappeared ${far.toFixed(0)} cm away`);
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
  const skipped = ['KeyZ', 'Space', 'Enter'].filter((code) => {
    fresh();
    physics.spawnBall(22, 40, 12, -30);
    for (let i = 0; i < 600 && !view.replay; i++) P.tick(1 / 60);
    if (!view.replay) return false;
    tap(code);
    return !view.replay;
  });
  check('a flipper, the plunger and the start button skip the replay', skipped.length === 3, `skipped by ${skipped.join(', ')}`);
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
    const flip = () => {
      if (document.getElementById('drawer').classList.contains('closed')) P.ui.toggle();
      [...document.querySelectorAll('#drawer label')].find((l) => l.textContent === 'Glass shine')?.querySelector('input').click();
      return view.dyn.playfield.clearcoat;
    };
    const was = view.quality.glass;
    const one = flip();
    const two = flip();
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
    Object.assign(game.state, { mode: 'play', score: 12340, saveUntil: 0 });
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
    launch.setPointerCapture = Element.prototype.setPointerCapture;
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
    delete navigator.getGamepads;
    await pictures(2);
  }

  // the card that tells how to play
  {
    fresh();
    game.state.mode = 'attract';
    const { rules } = machine;
    machine.rules = { ...rules, howTo: ['<img src=x> FEED THE CAT'] };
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
    machine.rules = rules;
    const T = plugins.isEnabled('story') && rules.story;
    const must = ['<img src=x> FEED THE CAT', ...(T ? [T.finale?.name, ...Object.values(rules.shots).map((d) => d.name)] : []), game.config.replay && game.config.replay.toLocaleString(), plugins.isEnabled('multiball') && 'Multiball', plugins.isEnabled('skill-shot') && game.topLanes.length && 'Skill shot'].filter(Boolean);
    const missing = must.filter((t) => ![keys, touch, padded].every((c) => c.includes(t)));
    check('H opens and closes a card with the controls for what is in the hands and the rules of this machine, all of it as plain text', open && shut && !missing.length && keys.includes('Space') && touch.includes('swipe') && padded.includes('left stick') && !touch.includes('Space'), missing.length ? 'missing: ' + missing.join(', ') : `opened ${open}, closed ${shut}, ${must.length} things looked for`);
  }

  // what lies over the table leaves free what has to be seen
  {
    ui.using = 'touch';
    fresh();
    game.state.mode = 'attract';
    game.start();
    P.advance(1.5);
    view.camera.updateMatrixWorld(true);
    const r = view.el.getBoundingClientRect();
    const at = (x, y) => { const p = view.toWorld(view.P(x, y, 1)).project(view.camera); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; };
    const pl = physics.plunger;
    const spots = { ball: at(physics.balls[0].x, physics.balls[0].y), plunger: at((pl.x0 + pl.x1) / 2, pl.rest - 1), ...Object.fromEntries(layout.flippers.flatMap((f) => [[`${f.id} pivot`, at(f.x, f.y)], [`${f.id} tip`, at(f.x + (f.key === 'left' ? 8 : -8), f.y - 4)]])) };
    game.display.show('SHIP IN DISTRESS COMPLETE  60,000', 3000, 9);
    P.advance(0.05);
    const over = [...document.querySelectorAll('#keys > *, #hud > *')].flatMap((e) => {
      const b = e.getBoundingClientRect();
      return b.width ? Object.entries(spots).filter(([, [x, y]]) => x > b.left - 10 && x < b.right + 10 && y > b.top - 10 && y < b.bottom + 10).map(([name]) => `${e.id || e.className} over the ${name}`) : [];
    });
    check(`no button and no line lies over the ball, the plunger or a flipper (${window.innerWidth}x${window.innerHeight})`, !$('launch').hidden && !over.length, over.join(', '));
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

  // skins hot-swap + plugin disable/enable leaves no leaked handlers
  const skins = machine.skins.map((s) => s.id);
  const skin0 = view.skin.id;
  let skinErr = null;
  try { for (const s of skins) { P.applySkin(s); P.advance(0.1); } } catch (e) { skinErr = e.message; }
  P.applySkin(skin0);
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
    const f = faults(o.geometry, [-1e3, 1e3, -1e3, 1e3, -1e3, 1e3], { closed: false });
    if (f && (o.material.side !== THREE.DoubleSide || !f.includes('wrong side'))) wrong.push(`${f} (at ${new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).toArray().map(Math.round)})`);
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
    const hit = (sid) => { const d = shots[sid]; bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, x: 26, y: 50 }); };
    const lit = () => S.chapters.find((c) => c.lamp && lamps.get(c.lamp)?.mode === 'blink');
    fresh();
    const other = lit();
    fresh();
    if (!lit()) for (let i = 0; i < (S.qualify?.count || 1); i++) hit([].concat(S.qualify.shot)[0]);
    const ch = lit();
    check('story: a chapter is lit, and not the same one in every game', ch && (S.firstLit === false || S.chapters.length < 2 || other !== ch), `${other?.name}, then ${ch?.name}`);
    const start = [].concat(S.start)[0];
    const tgt = [...layout.holes, ...layout.kickers].find((x) => x.id === shots[start].id);
    if (tgt) physics.spawnBall(tgt.x + 0.3, tgt.y - tgt.r - 1, 0, 90); else hit(start);
    for (let i = 0; i < 240 && !game.story; i++) P.tick(1 / 60);
    const st = game.story;
    const lamp = lamps.get(ch?.lamp);
    const pic = st?.image && machine.image(st.image);
    check(`story: shooting "${shots[start].name || start}" starts it`, st && st.name === ch?.name && st.timeLeft > 0 && !!st.goal && lamp?.mode === 'pulse' && (!ch.image || (pic && pic.naturalWidth > 0)), st ? `${st.name}: goal "${st.goal}", ${Math.ceil(st.timeLeft)} s, lamp ${ch?.lamp}=${lamp?.mode}, picture ${pic ? pic.naturalWidth + 'px' : 'none'}` : 'no chapter started');
    const before = st?.goal;
    if (ch) hit(ch.goals[0].shot);
    P.advance(0.1);
    check('story: making the lit shot advances the goal', game.story ? game.story.goal !== before : seen.chapter >= 2, `"${before}" → "${game.story?.goal ?? 'chapter complete'}"`);
  }

  // scoreboard: the display is lit, and a good score asks for initials and lands on the table
  fresh();
  P.advance(0.5);
  const lit = (() => {
    const c = view.bbCanvas.getContext('2d').getImageData(60, 400, 900, 230).data;
    let n = 0;
    for (let i = 0; i < c.length; i += 16) if (c[i] + c[i + 1] + c[i + 2] > 380) n++;
    return n;
  })();
  check(`scoreboard (${view.skin.backbox?.display?.type || 'plain'}) is drawing lit digits`, lit > 150, `${lit} bright samples in the display window`);
  game.state.score = 987654;
  game.state.ball = game.state.balls;
  physics.spawnBall(26, 1.5, 0, -50);
  for (let i = 0; i < 900 && !game.entry; i++) P.tick(1 / 60);
  const asked = !!game.entry;
  kd('Slash'); ku('Slash'); kd('Space'); ku('Space'); // B
  kd('KeyZ'); ku('KeyZ'); kd('Space'); ku('Space'); // Z (one back from A wraps)
  kd('Space'); ku('Space'); // A
  P.advance(0.5);
  const top = game.scores[0];
  const stored = JSON.parse(store.getItem(game.key + '.scores') || '[]')[0];
  check('high score: flippers pick initials, launch sets them, the table is saved for this machine', asked && !game.entry && top?.score === 987654 && stored?.score === 987654 && /^[A-Z ]{3}$/.test(top.name), `asked=${asked} top=${top?.name} ${top?.score} key=${game.key}.scores`);
  // put the player's real table back
  if (savedScores === null) store.removeItem(game.key + '.scores');
  else store.setItem(game.key + '.scores', savedScores);
  game.scores = game.loadScores();
  game.state.high = game.scores[0]?.score || 0;

  // audio: every voice renders audible output offline
  const r = await P.selfTest();
  const silent = Object.entries(r).filter(([, v]) => v.peak < 0.01).map(([k]) => k);
  check(`audio: all ${Object.keys(r).length} voices render sound`, silent.length === 0, silent.length ? 'silent: ' + silent : 'ok');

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
