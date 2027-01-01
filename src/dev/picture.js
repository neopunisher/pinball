// The checks of the picture as a whole, for verify.js: effects, light, the ball, the display, less motion, the replay, slow computers.
import * as THREE from 'three';
import { Pace, ladder } from '../render/quality.js';
import { SMALL } from '../render/scoreboard.js';
import { worldOf } from '../core/elements/veils.js';

export async function verifyPicture(P, check, fresh) {
  const { view, physics, game, layout, lamps, ui } = P;
  fresh();
  const gl = view.renderer.getContext();
  const { width: w, height: h } = view.renderer.domElement;
  const ball = physics.spawnBall(26, 45, 0, 0);
  /** Let out the smoke that is in the air: it drifts on from picture to picture, and does not come back with a graphics card that was lost. */
  const clear = () => {
    if (!view.air.air) return;
    Object.assign(view.air, { much: 0.001, edge: null, from: [] });
    view.air.bank.much = view.air.bank.fall = 0;
  };
  view.setCameraMode('player');
  view.camSmooth = 100;
  clear();
  P.advance(1 / 60);
  const spot = (x, y, z) => { const p = view.toWorld(view.P(x, y, z)).project(view.camera); return [(p.x / 2 + 0.5) * w, (p.y / 2 + 0.5) * h]; };
  const pixels = (x, y, n = 4) => { const p = new Uint8Array(n * n * 4); gl.readPixels(Math.round(x - n / 2), Math.round(y - n / 2), n, n, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const off = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

  // sparks, rings and numbers: seen, but never over the ball, however large a machine lets it grow
  const [mirror, glow] = [view.useReflections, view.bloom.enabled];
  view.useReflections = view.bloom.enabled = false; // nothing but the effects may change between the two pictures
  const effects = [1, 2].map((size) => {
    ball.r = layout.ballRadius * size;
    view.update(1 / 60);
    const take = () => { view.render(); return [0, -0.7, 0.7, -2, -1.5, 1.5, 2].map((d) => (d * d < 1 ? pixels(...spot(ball.x + d * ball.r, ball.y, ball.z)) : pixels(...spot(ball.x + d * ball.r, ball.y, 0.1), 12))); };
    const before = take();
    for (let i = 0; i < 6; i++) view.fx.burst(ball.x, ball.y, { count: 60, speed: 25, up: 40 });
    view.fx.ring(ball.x, ball.y, { radius: 5 * size });
    view.fx.popup(ball.x, ball.y - 1.5, '+88,888', { size: 5 * size });
    view.fx.update(0.1);
    const after = take();
    view.fx.update(9); // and gone again
    const by = before.map((p, i) => off(p, after[i]));
    return [Math.max(...by.slice(0, 3)), Math.max(...by.slice(3))];
  });
  ball.r = layout.ballRadius;
  view.useReflections = mirror;
  view.bloom.enabled = glow;
  check('sparks and numbers are drawn around a ball, never over it, whatever its size', effects.every(([on, around]) => on <= 2 && around > 60), effects.map(([on, around], i) => `${i ? 'twice as large' : 'an ordinary one'}: pixels change by up to ${on} on the ball, ${around} beside it`).join('; '));

  // the light that a fast ball draws behind it: seen from above, and nowhere a pixel that is no number, which the glow would spread around it
  const { trails, trail } = view.fx;
  view.fx.setTrails(1);
  const path = [];
  for (let i = 0; i < 60; i++) { path.unshift([26 + 14 * Math.cos(i / 2), 50 + 14 * Math.sin(i / 2)]); [ball.x, ball.y] = path[0]; view.update(1 / 60); }
  const streak = () => { view.render(); return path.slice(0, 12).map(([x, y], i) => pixels(...spot((x + path[i + 1][0]) / 2, (y + path[i + 1][1]) / 2, 0.1), 6)); };
  const lit = streak();
  const sharp = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); // with smooth edges: some of the samples there lie beside the shape
  const raw = new Uint16Array(w * h * 4);
  view.renderer.setRenderTarget(sharp);
  view.renderer.render(view.scene, view.camera);
  view.renderer.setRenderTarget(null);
  view.renderer.readRenderTargetPixels(sharp, 0, 0, w, h, raw);
  sharp.dispose();
  const none = raw.reduce((n, v) => n + ((v & 0x7c00) === 0x7c00), 0);
  trails.visible = false;
  const brighter = Math.max(...streak().map((p, i) => off(p, lit[i])));
  view.fx.setTrails(trail);
  view.fx.update(9);
  Object.assign(ball, { x: 26, y: 45 });
  check('a fast ball draws light behind it, and every pixel of that is a number', brighter > 20 && !none, `pixels change by up to ${brighter}; ${none} values are no number`);

  const pass = view.composer.passes.find((p) => p.scene === view.scene);
  const { render } = pass;
  const smooth = [];
  pass.render = (renderer, write, read, ...more) => { smooth.push(read.samples); render.call(pass, renderer, write, read, ...more); }; // it draws into the one that is read next
  for (let i = 0; i < 3; i++) view.render();
  pass.render = render;
  check('every picture has smooth edges', smooth.every((n) => (view.quality.smooth && view.pixelScale === 1 ? n === 4 || n === 2 : n === 0)), // two in a very large one: see samples() in render/quality.js
    `samples in three pictures: ${smooth.join(', ')}`);

  // the ball mirrors the light overhead. Without that it is a black hole on a dark table
  const steel = [[26, 14], [18, 20], [34, 22], [26, 34], [26, 76], [20, 90]].map(([x, y]) => {
    Object.assign(ball, { x, y, z: ball.r, vx: 0, vy: 0 });
    view.update(1 / 60);
    for (let i = 0; i < 6; i++) view.render(); // one side of what it mirrors is drawn at a time
    const [cx, cy] = spot(x, y, ball.z);
    const p = pixels(cx, cy, Math.round((spot(x + ball.r, y, ball.z)[0] - cx) * 1.4));
    return Array.from({ length: p.length / 4 }, (_, i) => 0.2126 * p[i * 4] + 0.7152 * p[i * 4 + 1] + 0.0722 * p[i * 4 + 2]).sort((a, b) => a - b)[p.length >> 3];
  });
  check('the ball is bright steel wherever it is', Math.min(...steel) > 80, `half of it is lighter than ${steel.map((l) => l.toFixed(0)).join(', ')} of 255 at six places`);
  for (let i = 0; i < 6; i++) { view.renderer.setRenderTarget(view.cubeRT, i); view.renderer.clear(); }
  view.renderer.setRenderTarget(null);
  view.mirrored = null;
  Object.assign(ball, { x: 26, y: 45, z: ball.r, vx: 0, vy: 0 });
  view.update(1 / 60);
  const [mx, my] = spot(26, 45, ball.z);
  const [first, second] = [1, 2].map(() => { view.render(); return pixels(mx, my, Math.round((spot(26 + ball.r, 45, ball.z)[0] - mx) * 1.4)); });
  const apart = first.reduce((sum, v, i) => sum + Math.abs(v - second[i]), 0) / (first.length * 0.75);
  check('a ball mirrors the table in its very first picture', apart < 3, `it differs from the second by ${apart.toFixed(2)} of 255`);

  // with all lamps out nothing is so bright that light spreads from it: white parts are white, not glowing
  physics.removeBall(ball); // it would set off bumpers and slings, which light up
  lamps.value = () => 0;
  P.advance(1);
  const [sw, sh] = [360, 240];
  const film = new THREE.WebGLRenderTarget(sw, sh, { type: THREE.FloatType });
  const light = new Float32Array(sw * sh * 4);
  view.renderer.setRenderTarget(film);
  view.renderer.render(view.scene, view.camera);
  view.renderer.setRenderTarget(null);
  view.renderer.readRenderTargetPixels(film, 0, 0, sw, sh, light);
  film.dispose();
  delete lamps.value;
  const top = Math.floor((spot(26, layout.length, 0)[1] / h) * sh);
  const edge = (x) => { const [[x0, y0], [x1, y1]] = [spot(x, 0, 0), spot(x, layout.length, 0)]; return (row) => ((x0 + (((row * h) / sh - y0) * (x1 - x0)) / (y1 - y0)) / w) * sw; };
  const [left, right] = [edge(-4), edge(layout.width + 4)]; // of the cabinet: the room around it may shine as it likes
  let glare = 0;
  const places = Array.from({ length: 13 * 27 }, (_, i) => { // the table in squares of 4 cm: where each is in the picture, and how much of it is too bright
    const [x, y] = [2 + 4 * (i % 13), 2 + 4 * Math.floor(i / 13)];
    const [px, py] = spot(x, y, 0);
    return { x, y, px: (px / w) * sw, py: (py / h) * sh, n: 0 };
  });
  for (let i = 0; i < sw * top; i++) {
    const [col, row] = [i % sw, Math.floor(i / sw)];
    if (col < left(row) || col > right(row) || Math.max(light[i * 4], light[i * 4 + 1], light[i * 4 + 2]) <= view.bloom.threshold) continue;
    glare++;
    const far = (p) => Math.hypot(p.px - col, p.py - row);
    places.reduce((a, b) => (far(b) < far(a) ? b : a)).n++;
  }
  const worst = places.filter((p) => p.n).sort((a, b) => b.n - a.n).slice(0, 4).map((p) => `${p.x}, ${p.y}`);
  const share = (100 * glare) / (sw * top);
  check('with the lamps out nothing on the table glows', share < 0.4, `${share.toFixed(2)} % of the picture is brighter than ${view.bloom.threshold.toFixed(2)}${worst.length ? `, most of it near ${worst.join(' and ')}` : ''}`);

  // building the table again compiles no shader anew, which is what takes longest, and frees what was there before
  const shaders = async () => { await view.warm(); return view.renderer.info.programs.map((p) => p.id); }; // those of what is out of sight as well
  const had = new Set(await shaders());
  const card = Object.getPrototypeOf(gl);
  let buffers = 0; // that were made, less those that were given back
  gl.createBuffer = () => { buffers++; return card.createBuffer.call(gl); };
  gl.deleteBuffer = (b) => { buffers -= b ? 1 : 0; card.deleteBuffer.call(gl, b); };
  P.applySkin(view.skin.id);
  P.advance(1 / 60);
  delete gl.createBuffer;
  delete gl.deleteBuffer;
  const anew = (await shaders()).filter((id) => !had.has(id)).length;
  check('building the table again compiles no shader again and leaves nothing behind', anew === 0 && buffers <= 0, `${anew} of ${had.size} shaders; ${buffers} more buffers`);

  // the display can be read on a small laptop
  view.frame(1024, 700);
  view.updateCamera(0);
  view.camera.updateMatrixWorld();
  const { width: wide, height: tall } = view.screen.geometry.parameters;
  const on = (x, y) => view.screen.localToWorld(new THREE.Vector3((x * wide) / 2, (y * tall) / 2, 0)).project(view.camera);
  const small = ((on(0, 0.5).y - on(0, -0.5).y) * 700 * SMALL) / 660; // of the 660 that the glass is high
  check('the smallest letters on the display are 11 pixels high on a screen of 1024 x 700', small >= 11, `${small.toFixed(1)} px`);

  // whoever enters initials has the whole display before them, in every window
  game.entry = { letters: [0, 0, 0], pos: 0, player: 0, score: 12340, top: true };
  const cut = [[1440, 900], [1024, 700], [390, 844], [844, 390]].filter(([x, y]) => {
    view.frame(x, y);
    view.updateCamera(0);
    view.camera.updateMatrixWorld();
    return on(0, 1).y > 1 - 100 / y || [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([a, b]) => { const p = on(a, b); return Math.abs(p.x) > 1 || Math.abs(p.y) > 1; });
  });
  game.entry = null;
  view.resize();
  P.advance(0.1);
  check('initials: the camera goes up to the display and shows all of it, in every window, with 50 pixels free above it', !cut.length && view.shot !== 'glass', cut.length ? 'not at ' + cut.map((c) => c.join('x')).join(', ') : `and then back to ${view.shot}`);

  // less motion for those who ask for it, and never more than three flashes a second for anybody
  const { calm } = view;
  const flash = (on) => { view.calm = on; P.advance(1); Object.assign(view.flashing, { at: -9, left: 0 }); view.update(1 / 60); const dark = view.ambient.intensity; view.flash('#fff', 500); view.update(1 / 60); return view.ambient.intensity - dark; };
  const [full, less] = [flash(false), flash(true)];
  view.shakeAmt = 0;
  view.shake(2);
  const still = view.shakeAmt === 0;
  const [lamp] = view.dyn.lamps;
  const blink = (on) => {
    view.calm = on;
    lamps.flash(lamp.lamp.def.id, 2, 10);
    const seen = [];
    for (let i = 0; i < 90; i++) { P.tick(1 / 60); if (i > 45) seen.push(lamp.v); }
    return Math.max(...seen) - Math.min(...seen);
  };
  const [fast, slow] = [blink(false), blink(true)];
  view.calm = false;
  P.advance(1);
  let flashes = 0;
  for (let i = 0; i < 60; i++) { const { at: last } = view.flashing; view.flash(); if (view.flashing.at !== last) flashes++; view.update(1 / 60); }
  view.calm = calm;
  check('at most three flashes a second; less motion: a weak flash, no lamp blinks, nothing shakes', full > 0.5 && less < full / 3 && slow < fast / 3 && still && flashes <= 3, `a flash adds ${full.toFixed(2)} light, or ${less.toFixed(2)}; a lamp that flashes goes up and down by ${fast.toFixed(2)}, or ${slow.toFixed(2)}; ${flashes} flashes of 60 in a second`);

  // the replay: every picture of it moves on, and it is as long at 144 pictures a second as at 60
  for (const b of [...physics.balls]) physics.removeBall(b);
  const lap = physics.spawnBall(26, 50, 0, 0);
  for (let i = 0; i < 144 * 5; i++) { Object.assign(lap, { x: 26 + 15 * Math.sin(i / 40), y: 50 + 15 * Math.cos(i / 40), vx: 0, vy: 0 }); view.update(1 / 144); }
  view.startReplay(4, 0.45);
  const long = view.replay?.frames.reduce((a, f) => a + f.dt, 0) ?? 0;
  const spots = new Set();
  for (let i = 0; i < 60; i++) { view.update(1 / 60); spots.add([...view.ballMeshes.values()][0].position.toArray().join()); }
  view.stopReplay();
  check('a replay is as long as it was set to be on a fast screen, and moves in every picture', long > 3.9 && spots.size === 60, `${long.toFixed(1)} of 4 s; ${spots.size} places in 60 pictures`);

  // a lost ball that was on fire burns in the replay as it did on the table: its flames stand up, though the ball rolls
  if (physics.el.fires?.length) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const hot = physics.spawnBall(26, 50, 0, 0);
    for (let i = 0; i < 180; i++) { const go = 22 * Math.cos(i / 40); Object.assign(hot, { x: 26 + 15 * Math.sin(i / 40), y: 50, vx: go, vy: 0, ux: go, uy: 0, heat: 1, burn: 9 }); view.update(1 / 60); }
    physics.removeBall(hot);
    view.startReplay(2.5, 0.45);
    let [least, seen] = [1, 0];
    const turned = new THREE.Quaternion();
    for (let i = 0; i < 120 && view.replay; i++) {
      view.update(1 / 60);
      view.scene.traverse((o) => { if (o.own === hot.id && o.visible) { seen++; least = Math.min(least, new THREE.Vector3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(turned)).y); } });
    }
    view.stopReplay();
    check('in a replay the flames of a burning ball stand up, though the ball rolls', seen > 100 && least > 0.8, `seen in ${seen} of 120 pictures; at its worst it points up by ${least.toFixed(2)}, where 1 is straight up`);
  }

  // whatever a ball is made of, it is as large after pictures that took long as it was before: it gives way when it is hit, and must not swing out of all bounds
  const sizes = Object.keys(physics.cfg.matter).map((of) => {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const b = physics.spawnBall(26, 60, 0, 0);
    const seen = (dt, vx) => {
      Object.assign(b, { x: 26, y: 60, z: b.r, vx, vy: 0, vz: 0 });
      view.update(dt);
      const e = view.ballMeshes.get(b.id).matrix.elements;
      return (Math.max(...[0, 4, 8].map((i) => Math.hypot(e[i], e[i + 1], e[i + 2]))) * layout.ballRadius) / b.r;
    };
    physics.change(b, { of, size: 1.5 }, 0.01);
    physics.step(0.05);
    seen(1 / 60, 150);
    const hit = [1, 2, 3, 4, 5, 6].map(() => seen(0.3, -150));
    physics.change(b, { of, size: 0.8 }, 0.5);
    const shrinks = [1, 2, 3, 4].map(() => { physics.step(0.1); return seen(0.3, -150); });
    physics.removeBall(b);
    return [of, Math.max(...hit, ...shrinks)];
  });
  check('a ball of any matter keeps its size after pictures that took long', sizes.every(([, k]) => k < 1.5), sizes.map(([of, k]) => `${of} ${k.toPrecision(3)}`).join(', '));

  // a slow computer gets a coarser picture; not if that is no help, and not against the player's choice (see render/quality.js)
  {
    const { quality } = view;
    const was = { steps: view.steps, pacing: view.pacing, dpr: quality.dpr, lean: view.lean };
    const anew = () => { view.steps = ladder(2, 0.75); view.pacing = new Pace(view.steps.length, 0, 0); view.step(0, false); };
    const run = (...ms) => { anew(); return ms.map((t) => { for (let i = 0; i < 2100 / t; i++) view.pace(t / 1000); return quality.dpr; }).join(' '); };
    const helped = run(16, 40, 28, 18, 18);
    const twice = run(34, 34, 17, 17); // the first step down is drawn faster, but misses the screen's next refresh all the same
    const useless = run(40, 40, 40, 40, 40);
    anew();
    quality.dpr = 1;
    for (let i = 0; i < 100; i++) view.pace(0.05);
    check('a computer that is too slow draws a coarser picture, unless that is no help or the player has chosen',
      helped === '2 1.5 1.25 1.25 1.25' && twice === '1.5 1.25 1.25 1.25' && useless === '1.5 1.25 2 2 2' && quality.dpr === 1,
      `resolution at 16, 40, 28, 18, 18 ms a picture: ${helped}; at 34, 34, 17, 17: ${twice}; always 40 ms: ${useless}; chosen: ${quality.dpr}`);
    // and from its second step down it draws the shadows for one picture and a side of the ball's mirror for the next
    if (view.useReflections) {
      const b = physics.spawnBall(26, 45, 0, 0);
      view.update(1 / 60);
      const turns = (lean) => { view.lean = lean; view.render(); const { side } = view; for (let i = 0; i < 4; i++) view.render(); return (view.side - side + 600) % 6; };
      const cam = view.camMode;
      view.camMode = 'ball'; // close to the ball, where its mirror is large in the picture
      const each = view.tier.sides[1];
      const [full, half] = [turns(false), turns(true)];
      check('a slow device draws a side of the ball\'s mirror for every other picture only', full === (4 * each) % 6 && half === (2 * each) % 6, `sides drawn in four pictures: ${4 * each}, and ${half} when it is slow (on from ${full} to ${half} of six)`);
      // from the player's place the ball is small, and its mirror is drawn less often, but never left as it was
      view.camMode = 'player';
      const capture = view.captureReflections;
      const count = (lean) => { let n = 0; view.captureReflections = (k = 1) => { n += k; capture.call(view, k); }; view.lean = lean; for (let i = 0; i < 24; i++) view.render(); delete view.captureReflections; return n; };
      const most = 24 * view.tier.sides[0];
      const [quick, slow] = [count(false), count(true)];
      check('from far away the ball\'s mirror is drawn less often, at least for every fourth picture, and on a slow device no more often than on a quick one', quick >= 6 && quick <= most && slow >= 6 && slow <= quick + 1, `sides drawn in 24 pictures: ${quick}, and ${slow} when it is slow`);
      view.camMode = cam;
      physics.removeBall(b);
    }
    view.steps = was.steps;
    view.pacing = was.pacing;
    if (was.pacing) view.step(was.pacing.at);
    else { Object.assign(quality, { dpr: was.dpr }); view.lean = was.lean; view.resize(); }
    P.advance(0.1);
  }

  // ---- balls that are cut in two, a past that comes back, a table that is two tables: what happens is also seen ----
  const nodeOf = (it) => view.dyn.parts.find((p) => p.it === it).node;
  const [blade] = physics.el.splitters;
  if (blade) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const { x, y, speed } = blade.cfg;
    const was = blade.on;
    blade.on = true;
    blade.cool = 0;
    const b = physics.spawnBall(x + 4 * blade.dx, y + 4 * blade.dy, -(speed + 80) * blade.dx, -(speed + 80) * blade.dy);
    for (let i = 0; i < 60 && physics.balls.length < 2; i++) physics.substep(physics.h);
    for (let i = 0; i < 6; i++) physics.substep(physics.h);
    view.update(1 / 60);
    const halves = physics.balls.filter((o) => o.of === blade.cfg.of && view.ballMeshes.has(o.id));
    const small = halves.every((o) => view.ballMeshes.get(o.id).matrix.elements[0] !== 0 && o.r < layout.ballRadius);
    check('a ball that is cut is seen as two smaller ones, with a thread between them', halves.length === 2 && small && nodeOf(blade).thread.visible, `${physics.balls.length} balls, ${halves.length} of ${blade.cfg.of}${b.alive ? '' : ', the first is gone'}`);
    for (const o of [...physics.balls]) physics.removeBall(o);
    blade.on = was;
    blade.pair = null;
    P.advance(0.1);
  }
  const [ring] = physics.el.echoes;
  if (ring) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const b = physics.spawnBall(26, 60, 0, 0);
    const tape = ring.el.tape(ring, b);
    for (let i = 0; i < 90; i++) { tape.f.set([12 + 0.3 * i, 58 + 0.1 * i, b.r, b.r], 4 * i); } // a way it never went: straight across, in a second and a half
    Object.assign(tape, { n: 90, i: 90 % (tape.f.length / 4) });
    const e = ring.el.make(physics, ring, b);
    physics.removeBall(b);
    P.advance(0.9);
    const slot = nodeOf(ring).slots.find((o) => o.id === e?.n);
    const on = !!e && ring.echoes.includes(e) && e.back === 0 && Math.abs(e.y - (58 + 0.1 * (e.x - 12) / 0.3)) < 0.2;
    check('an echo goes along its ribbon of light', on && !!slot?.mesh.visible && slot.u.k.value > 0.9 && slot.u.head.value > 1, e ? `at ${e.x.toFixed(1)}, ${e.y.toFixed(1)}; ribbon ${slot ? slot.u.k.value.toFixed(2) : 'none'}` : 'no echo was made');
    if (e) ring.el.end(physics, ring, e, 'end');
    P.advance(0.6);
    check('and its ribbon goes out with it', !ring.echoes.length && !!slot && !slot.mesh.visible);
  }
  const all = physics.el.veils;
  if (all.length) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const world = () => all.map((it) => (it.k === 1 ? it.world : it.k === 0 ? '-' : '?')).join('');
    const drawn = () => all.slice(0, 48).every((it, i) => view.dyn.veils.u.ks.value[i] === it.k);
    const before = world();
    const from = worldOf(physics).world;
    all[0].cool = 0;
    physics.setPart(all[0].def.id, true, { world: from === 'a' ? 'b' : 'a', at: [26, 40] }); // the other one, whichever veil comes first
    P.advance(0.1);
    const ring = view.dyn.veils.wave.visible;
    P.advance(1.2);
    const after = world();
    const swapped = [...before].every((c, i) => c !== '?' && after[i] !== '?' && (c === '-') !== (after[i] === '-'));
    check('when the worlds change a ring runs over the playfield, and every veil is drawn as what it is now', ring && swapped && drawn() && !view.dyn.veils.wave.visible, `${before} → ${after}`);
    all[0].cool = 0;
    physics.setPart(all[0].def.id, true, { world: from, at: [26, 40] });
    P.advance(1.2);
    check('and back again', world() === before && drawn(), world());
  }

  const [box] = physics.el.shouts;
  if (box) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const rig = view.dyn.shouts;
    const bar = physics.el.shouts.find((it) => it.bar);
    const b = physics.spawnBall(bar ? bar.x : box.x, (bar ? bar.y : box.y) - 6, 0, 0);
    physics.setPart(box.def.id, true, { voice: 1 });
    view.update(1 / 60);
    const glows = rig.halos[0].visible && !rig.rings[0].floor.visible;
    if (bar) physics.setPart(bar.def.id, true);
    for (let i = 0; i < 4; i++) physics.substep(physics.h);
    view.update(1 / 60);
    const laid = !bar || (bar.on && nodeOf(bar).group.visible && nodeOf(bar).group.position.y > 4);
    physics.setPart(box.def.id, true, { shout: true });
    for (let i = 0; i < 60; i++) physics.substep(physics.h);
    view.update(1 / 60);
    const [slot] = rig.rings;
    const rings = slot.floor.visible && slot.u.r.value > 5 && slot.u.fade.value > 0.1 && !rig.halos[0].visible;
    check('a ball that has its voice glows, and its shout is a ring that runs over the playfield', glows && rings, `glow ${glows}, ring ${slot.u.r.value.toFixed(1)} cm`);
    if (bar) check('a bar comes down from above, and a shout that reaches it leaves nothing of it', laid && !bar.on && !nodeOf(bar).group.visible, `laid ${laid}, still there ${bar.on}`);
    physics.removeBall(b);
    P.advance(2);
    check('and then the ring is gone', !slot.floor.visible && !slot.wall.visible);
  }

  // ---- a needle, a plate that tips, sheets that are counted ----
  const [hand] = physics.el.needles;
  if (hand) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    const shown = (to) => {
      physics.setPart(hand.def.id, true, { to });
      P.advance(1.2);
      const { group, u } = nodeOf(hand);
      return { side: hand.side, turned: Math.abs(group.rotation.y - hand.cfg.angle - hand.a) < 0.02, lean: u.lean.value, beat: u.called.value };
    };
    const [l, r] = [shown('left'), shown('right')];
    check('a needle points to where it leans, and its scale shows for whom', l.turned && r.turned && l.side === 'left' && r.side === 'right' && l.lean < -0.5 && r.lean > 0.5 && l.beat < 0 && r.beat > 0, `left ${l.lean.toFixed(2)}, right ${r.lean.toFixed(2)}`);
    physics.setPart(hand.def.id, true, { free: true });
    P.advance(1.5);
    check('and is dark again when it is free', !hand.side && nodeOf(hand).u.called.value === 0);
  }
  const [plank] = physics.el.seesaws;
  if (plank) {
    const was = plank.side;
    const { r } = plank.cfg;
    const edge = (side) => { // how high the sheet is drawn at the middle of either edge
      physics.setPart(plank.def.id, true, { side });
      P.advance(1.2);
      const { array } = nodeOf(plank).net.g.attributes.position;
      const high = (k) => { for (let i = 0; i < array.length; i += 3) if (Math.hypot(array[i] - k * r * 0.5 * plank.vx, -array[i + 2] - k * r * 0.5 * plank.vy) < 0.4) return array[i + 1]; return NaN; };
      return [high(-1), high(1), ...nodeOf(plank).glows.map((m) => m.opacity)];
    };
    const [l, r1] = [edge('left'), edge('right')];
    check('a plate that tips is drawn with the half down that is down, and that half shines', l[0] < l[1] && r1[1] < r1[0] && l[2] > 0.4 && l[3] < 0.1 && r1[3] > 0.4 && r1[2] < 0.1, `left ${l.map((v) => v.toFixed(2)).join(' ')}, right ${r1.map((v) => v.toFixed(2)).join(' ')}`);
    physics.setPart(plank.def.id, true, { side: was });
    P.advance(0.5);
  }
  const [urn] = physics.el.ballots;
  if (urn) {
    for (const b of [...physics.balls]) physics.removeBall(b);
    physics.setPart(urn.def.id, true, { pour: urn.cfg.count });
    P.advance(2.5);
    const before = urn.inBox;
    const lying = urn.sheets.filter((o) => o.at === 'lie');
    const goal = lying[0];
    const b = physics.spawnBall(goal.x, goal.y - 3, 0, 60);
    P.advance(0.25);
    physics.removeBall(b);
    P.advance(2);
    const n = nodeOf(urn);
    check('sheets that the ball sweeps up land in the box, and the number on its lid is how many', lying.length > 4 && urn.inBox > before && n.shown === urn.inBox && n.heap.visible, `${lying.length} on the floor, ${before} → ${urn.inBox}, the lid says ${n.shown}`);
  }

  if (blade || ring || all.length || box) { // let their glows and sparks die: what follows compares two pictures of the table
    for (const b of [...physics.balls]) physics.removeBall(b);
    P.advance(2);
    view.fx.update(9);
  }

  const refused = []; // one of each kind is kept until somebody asks
  for (let e; (e = gl.getError());) refused.push(`0x${e.toString(16)}`);
  check('the graphics card has refused nothing that it was told to draw', !refused.length, refused.join(', '));

  // see render/lost.js
  clear();
  view.camSmooth = 100;
  // A light that is on its way somewhere is let arrive first (a house that flickers, a flasher that dies away): the picture
  // afterwards is of the same moment, but what mirrors the table is taken anew, and would show the light where it is by then.
  const moving = () => view.room?.way.t < 1 || Math.abs(view.gi.level - view.gi.target) > 0.002 || (view.dyn.flashers || []).some((f) => physics.time - f.until < 0.3);
  for (let i = 0; i < 200 && moving(); i++) P.advance(1 / 20);
  P.advance(1 / 60);
  const whole = () => { for (let i = 0; i < 8; i++) view.render(); const p = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const lose = gl.getExtension('WEBGL_lose_context');
  const heard = (name) => new Promise((ok) => view.renderer.domElement.addEventListener(name, ok, { once: true }));
  const seen0 = whole();
  let clear0 = 0;
  for (let i = 3; i < seen0.length; i += 4) if (seen0[i] < 255) clear0++;
  check('nowhere does the page, which is black, show through the picture', !clear0, `${clear0} of ${w * h} pixels let it through`);
  const gone = heard('webglcontextlost');
  lose.loseContext();
  await gone;
  const word = () => document.querySelector('#paused:not([hidden]) b')?.textContent;
  const waits = ui.still && getComputedStyle(view.renderer.domElement).visibility === 'hidden' && word();
  view.scene.traverse((o) => { for (const m of [o.material].flat()) for (const t of Object.values(m || {})) if (t?.isTexture && t.image?.getContext) t.image.width *= 1; }); // which wipes it
  const back = heard('webglcontextrestored');
  setTimeout(() => lose.restoreContext(), 100);
  await back;
  const seen1 = whole();
  const by = seen0.reduce((a, v, i) => a + Math.abs(v - seen1[i]), 0) / (w * h * 3);
  const then = word();
  ui.goOn();
  check('when the graphics card is taken away the table says that it waits, looks the same when it is back, and then waits for the player', waits === 'ONE MOMENT' && by < 1 && then === 'PAUSED', `it says "${waits}", then "${then}"; a pixel differs by ${by.toFixed(2)} of 255`);
}
