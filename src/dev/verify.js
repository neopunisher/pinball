// In-browser end-to-end checks against the real running game, whichever machine is loaded.
// Run in the page console:  await __pinball.verify()
// Each check drives the real physics/game/plugins/renderer and reports PASS/FAIL with evidence.
export async function run(P) {
  const { game, physics, bus, lamps, plugins, view, layout, machine } = P;
  const out = [];
  const check = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info) });
  const kd = (c) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true }));
  const ku = (c) => window.dispatchEvent(new KeyboardEvent('keyup', { code: c, bubbles: true }));
  const seen = {};
  const events = [];
  bus.on('*', (e) => { seen[e.event] = (seen[e.event] || 0) + 1; events.push(e); }, 'verify');
  const savedScores = localStorage.getItem(game.key + '.scores');
  const hadReplay = plugins.isEnabled('fx-replay');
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
  kd('Space'); P.advance(1.2); ku('Space'); P.advance(2.5);
  const b0 = physics.balls[0];
  check('plunger launches ball into playfield', game.state.mode === 'play' && (!b0 || b0.x < layout.laneX || b0.y > 60), `mode=${game.state.mode} ball=${b0 && [b0.x.toFixed(1), b0.y.toFixed(1)]}`);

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
    for (let i = 0; i < 300 && !events.some((e) => e.event === 'ramp' && e.phase === 'exit'); i++) { P.advance(1 / 60); if (rb.ride) { top = Math.max(top, rb.z); styles.add(rb.ride.style); } }
    const mesh = view.dyn.balls?.get?.(rb) || null;
    void mesh;
    check(`ramp "${rd.def.id}": ball rides up (${[...styles].join(' → ')}) and exits for 2,500+`, events.some((e) => e.event === 'ramp' && e.phase === 'exit') && top > 4 && game.state.score >= 2500, `peak height ${top.toFixed(1)} cm, score ${game.state.score}`);
  }

  // holes and tunnels
  for (const h of layout.holes) {
    fresh();
    for (const d of physics.drops) d.down = true; // a hole can stand behind drop targets
    const hb = physics.spawnBall(h.x + 0.3, h.y - h.r - 1, 0, 90);
    let low = 9;
    for (let i = 0; i < 300 && !events.some((e) => (e.event === 'tunnel' && e.phase === 'exit') || e.event === 'eject'); i++) { P.advance(1 / 60); low = Math.min(low, hb.z); }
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
    for (let i = 0; i < 240; i++) { P.advance(1 / 60); if (mb.held) held += 1 / 60; }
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
    P.advance(1 / 60);
    peak = Math.max(peak, fb.vy);
  }
  ku('KeyZ');
  check('left flipper (Z) launches ball', peak > 150, `peak vy=${peak.toFixed(0)} cm/s`);

  // ball save + drain
  if (plugins.isEnabled('ball-save')) {
    fresh();
    game.state.saveUntil = game.t + 10;
    const sc0 = game.state.ball;
    physics.spawnBall(26, 1.5, 0, -50);
    P.advance(0.3);
    check('ball save returns a drained ball without losing a ball', game.state.ball === sc0 && game.state.mode === 'ready' && physics.balls.length === 1, `ball#=${game.state.ball} mode=${game.state.mode}`);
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
  const rb2 = physics.spawnBall(22, 40, 12, -30);
  void rb2;
  for (let i = 0; i < 600 && !view.replay; i++) P.advance(1 / 60);
  const started = !!view.replay;
  const frames = view.replay?.frames.length || 0;
  const tFrozen = game.t;
  const camDuring = view.camMode;
  P.advance(0.5);
  const frozen = game.t === tFrozen;
  for (let i = 0; i < 1500 && view.replay; i++) P.advance(1 / 60);
  check('losing a ball plays a slow-motion replay from the drain, then the game carries on', started && frames > 20 && frozen && camDuring === 'drain' && !view.replay && view.camMode === camBefore, `started=${started} frames=${frames} game held=${frozen} camera ${camDuring} → ${view.camMode}`);
  fresh();
  physics.spawnBall(22, 40, 12, -30);
  for (let i = 0; i < 600 && !view.replay; i++) P.advance(1 / 60);
  kd('KeyZ'); ku('KeyZ');
  check('a flipper press skips the replay', !view.replay, `replay=${!!view.replay}`);
  if (!hadReplay) plugins.disable('fx-replay', false);

  // ball camera
  fresh();
  physics.spawnBall(26, 50, 0, 0);
  kd('KeyB'); ku('KeyB');
  P.advance(0.4);
  const ballCam = view.camMode;
  const camLow = view.camera.position.y;
  kd('KeyB'); ku('KeyB');
  P.advance(0.2);
  check('B switches to the ball camera and back', ballCam === 'ball' && view.camMode === 'player', `B → ${ballCam} (camera height ${camLow.toFixed(0)}) → ${view.camMode}`);

  // turn, tilt and zoom with the mouse; the drain replay keeps its own fixed shot; 0 puts it all back
  {
    fresh(); // an empty table: a ball draining would start a replay and take the camera
    const stage = view.el;
    const orbit0 = { ...view.orbit };
    view.resetOrbit();
    P.advance(1.5);
    const where = () => { const o = view.camera.position.clone().sub(view.camLook); return { yaw: Math.atan2(o.x, o.z), elev: Math.asin(o.y / o.length()), dist: o.length() }; };
    const home = where();
    const capture = stage.setPointerCapture;
    stage.setPointerCapture = () => {}; // a made-up pointer cannot be captured
    const ptr = (type, x, y) => stage.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', pointerId: 1, button: 0, clientX: x, clientY: y, bubbles: true }));
    ptr('pointerdown', 300, 300); ptr('pointermove', 200, 250); ptr('lostpointercapture', 200, 250);
    ptr('pointermove', 600, 600); // released: must not move it
    stage.setPointerCapture = capture;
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
    check('dragging turns and tilts the camera, the wheel zooms, it stays above the table, the drain shot ignores it and gives it back, 0 resets', turned.yaw > home.yaw + 0.1 && turned.elev < home.elev - 0.05 && Math.abs(turned.dist - home.dist) < 0.5 && near.dist < turned.dist * 0.75 && floor.elev > 0.15 && drainOff < 0.5 && same(floor, kept) && same(home, back), `${say(home)} → drag ${say(turned)} → wheel ${say(near)} → lowest ${say(floor)} → drain shot off by ${drainOff.toFixed(1)}cm, then ${say(kept)} → 0 ${say(back)}`);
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

  // bump and tilt, with this machine's own sensitivity
  fresh();
  physics.spawnBall(26, 50, 0, 0);
  const nb = physics.balls[0];
  const vx0 = nb.vx;
  game.nudge(1, 0);
  P.advance(0.02);
  const kick = Math.abs(nb.vx - vx0);
  const lim = physics.cfg.nudge.limit;
  for (let i = 0; i < lim + 3 && !game.state.tilted; i++) { game.nudge(1, 0); P.advance(0.05); }
  check(`bumping moves the ball; ${lim}+ bumps in a row = TILT, flippers dead`, kick > 1 && seen['tilt:warning'] > 0 && game.state.tilted && !physics.flippersEnabled, `bump Δvx=${kick.toFixed(1)}, warnings=${seen['tilt:warning'] || 0}, tilted=${game.state.tilted}`);

  // skins hot-swap + plugin disable/enable leaves no leaked handlers
  const skins = machine.skins.map((s) => s.id);
  const skin0 = view.skin.id;
  let skinErr = null;
  try { for (const s of skins) { P.applySkin(s); P.advance(0.1); } } catch (e) { skinErr = e.message; }
  P.applySkin(skin0);
  check(`${skins.length === 1 ? 'the skin applies' : `all ${skins.length} skins apply`} and render`, !skinErr, skinErr || skins.join(', '));
  fresh();
  const count = () => [...bus.m.values()].reduce((a, l) => a + l.length, 0);
  const ids = [...plugins.live.keys()];
  const c0 = count();
  ids.forEach((id) => plugins.disable(id, false));
  const c1 = count();
  ids.forEach((id) => plugins.enable(id, false));
  const c2 = count();
  check(`all ${ids.length} plugins unload cleanly and reload`, c1 < c0 && c2 === c0, `handlers ${c0} → ${c1} (all off) → ${c2} (all on)`);
  if (!hadReplay) plugins.disable('fx-replay', false);
  else plugins.disable('fx-replay', false);

  // swing gate
  fresh();
  const gate = physics.gates[0];
  if (gate) {
    let open = 0;
    physics.serve();
    game.state.mode = 'ready';
    kd('Space'); P.advance(1.2); ku('Space');
    for (let i = 0; i < 150; i++) { P.advance(1 / 30); open = Math.max(open, gate.a - gate.def.a0); }
    for (const b of [...physics.balls]) physics.removeBall(b); // a ball bouncing back against the gate would hold it ajar
    P.advance(0.6);
    check('swing gate opens for the plunged ball and closes again', open > 0.2 && Math.abs(gate.a - gate.def.a0) < 0.05, `opened ${open.toFixed(2)} rad`);
  }

  // story: a real ball into the start shot begins chapter one, with its lamp, goal and picture
  const S = machine.rules?.story;
  if (S) {
    fresh();
    const shot = machine.rules.shots[S.start];
    if (S.qualify && !S.autoLight) bus.emit(machine.rules.shots[S.qualify.shot].on, { bank: 'A' });
    const tgt = [...layout.holes, ...layout.kickers].find((x) => x.id === shot.id);
    for (const d of physics.drops) d.down = true;
    if (tgt) physics.spawnBall(tgt.x + 0.3, tgt.y - tgt.r - 1, 0, 90);
    for (let i = 0; i < 240 && !game.story; i++) P.advance(1 / 60);
    const ch = S.chapters[0];
    const st = game.story;
    const lamp = ch.lamp && lamps.get(ch.lamp);
    const pic = st?.image && machine.image(st.image);
    check(`story: shooting "${shot.name || S.start}" starts chapter "${ch.name}"`, st && st.name === ch.name && st.timeLeft > 0 && !!st.goal && (!lamp || lamp.mode !== 'off') && (!ch.image || (pic && pic.naturalWidth > 0)), st ? `goal "${st.goal}", ${Math.ceil(st.timeLeft)} s, lamp ${ch.lamp}=${lamp?.mode}, picture ${pic ? pic.naturalWidth + 'px' : 'none'}` : 'no chapter started');
    const before = st?.goal;
    const g0 = ch.goals[0];
    bus.emit(machine.rules.shots[g0.shot].on, { id: machine.rules.shots[g0.shot].id, phase: machine.rules.shots[g0.shot].phase, def: {}, x: 26, y: 50 });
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
  for (let i = 0; i < 900 && !game.entry; i++) P.advance(1 / 60);
  const asked = !!game.entry;
  kd('Slash'); ku('Slash'); kd('Space'); ku('Space'); // B
  kd('KeyZ'); ku('KeyZ'); kd('Space'); ku('Space'); // Z (one back from A wraps)
  kd('Space'); ku('Space'); // A
  P.advance(0.5);
  const top = game.scores[0];
  const stored = JSON.parse(localStorage.getItem(game.key + '.scores') || '[]')[0];
  check('high score: flippers pick initials, launch sets them, the table is saved for this machine', asked && !game.entry && top?.score === 987654 && stored?.score === 987654 && /^[A-Z ]{3}$/.test(top.name), `asked=${asked} top=${top?.name} ${top?.score} key=${game.key}.scores`);
  // put the player's real table back
  if (savedScores === null) localStorage.removeItem(game.key + '.scores');
  else localStorage.setItem(game.key + '.scores', savedScores);
  game.scores = game.loadScores();
  game.state.high = game.scores[0]?.score || 0;

  // audio: every voice renders audible output offline
  const r = await P.selfTest();
  const silent = Object.entries(r).filter(([, v]) => v.peak < 0.01).map(([k]) => k);
  check(`audio: all ${Object.keys(r).length} voices render sound`, silent.length === 0, silent.length ? 'silent: ' + silent : 'ok');

  bus.offOwner('verify');
  view.stopReplay();
  if (hadReplay) plugins.enable('fx-replay', false);
  for (const b of [...physics.balls]) physics.removeBall(b);
  game.entry = null;
  game.story = null;
  game.state.mode = 'attract';
  game.state.score = 0;
  return out;
}
