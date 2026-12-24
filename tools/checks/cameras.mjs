// The cameras (src/render/cameras.js), tried on every machine with a bot at the flippers: the ball has to stay in the picture,
// on a large screen, a small one, and a phone held upright or sideways.
import * as THREE from 'three';
import { player } from '../bots.mjs';
import { listMachineIds } from '../machines-lib.mjs';
import { headlessGame } from '../sim-lib.mjs';
import { Cameras } from '../../src/render/cameras.js';
import flights from '../../src/render/parts/flights.js';

const SCREENS = { '1440x900': [1440, 900], '1024x700': [1024, 700], '390x844': [390, 844], '844x390': [844, 390] };
const FIXED = ['player', 'top', 'low'];
const MOVING = ['ball', 'chase', 'follow'];

/** As a page has them: they draw back for a ball that flies out of the picture (src/render/parts/flights.js). */
function camerasOf(g) {
  const plain = { skin: { palette: {}, materials: { rail: { color: '#fff' } }, lighting: { key: { pos: [0, 1, 0], color: '#fff' } } }, mat: () => new THREE.MeshBasicMaterial(), relief: () => null, quality: {}, dyn: {} };
  const cam = Object.assign(new Cameras(g), plain);
  flights.build(cam, new THREE.Group());
  return cam;
}

const spot = new THREE.Vector3();
/** One picture further. How far away (cm) the ball is then, or 0 if it is not in the picture. */
function look(cam, ball) {
  cam.t += 1 / 60;
  cam.updateCamera(1 / 60);
  cam.camera.updateMatrixWorld();
  if (!ball) return 0;
  const far = -cam.put(spot, ball.x, ball.y, ball.z).applyMatrix4(cam.camera.matrixWorldInverse).z;
  spot.applyMatrix4(cam.camera.projectionMatrix);
  return far < 1 || Math.abs(spot.x) > 1 || Math.abs(spot.y) > 1 ? 0 : far;
}

/** In what share of the cinema camera's tour the backbox (head() in src/render/parts/cabinet.js) hides most of the table. */
function hiddenByBackbox(g) {
  const cam = new Cameras(g);
  cam.frame(1440, 900);
  const { W, L, tilt, camTarget: eye } = cam;
  const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, (L / 2) * Math.sin(tilt) + 20.5, -(L / 2) * Math.cos(tilt) - 8.25), new THREE.Vector3(W + 16.4, 49, 13.5));
  const spots = [10, 28, 46].flatMap((x) => [15, 35, 55, 75, 92].map((y) => cam.toWorld(cam.P(x, y))));
  const [ray, hit] = [new THREE.Ray(), new THREE.Vector3()];
  let hidden = 0;
  for (cam.t = 0; cam.t < 200; cam.t++) {
    cam.cameraModes.get('cinema')(cam);
    if (spots.filter((p) => ray.set(eye, p.clone().sub(eye).normalize()).intersectBox(box, hit) && hit.distanceTo(eye) < p.distanceTo(eye)).length > spots.length * 0.4) hidden++;
  }
  return hidden / 200;
}

/** How many degrees the follow camera looks aside at a ball on the plunger, after the last one went into a lock on its way to the right. */
async function lookAside() {
  const g = await headlessGame('classic');
  const cam = new Cameras(g);
  cam.setCameraMode('follow');
  cam.frame(1440, 900);
  const go = (sec) => g.tick(sec, () => { cam.t += 1 / 60; cam.updateCamera(1 / 60); });
  const ball = g.physics.spawnBall(20, 50, 80, 0);
  go(0.3);
  g.physics.removeBall(ball);
  g.physics.serve();
  go(3);
  const { camPos: from, camLook: to } = cam;
  return (Math.abs(Math.atan2(to.x - from.x, from.z - to.z)) * 180) / Math.PI;
}

export default async function cameras(check) {
  const calm = Object.assign(new Cameras(await headlessGame('classic')), { calm: true });
  calm.shake(2);
  check('cameras: nothing shakes for a player who asked for less motion', calm.shakeAmt === 0);
  const aside = await lookAside();
  check('cameras: the one that follows the ball looks up the lane when a ball lies on the plunger', aside < 3, `${aside.toFixed(0)} degrees aside`);
  const hidden = hiddenByBackbox(await headlessGame('classic'));
  check('cameras: the cinema camera does not show the back of the backbox', hidden === 0, `it hides the table in ${(100 * hidden).toFixed(0)} % of the tour`);
  for (const id of ['classic', ...(await listMachineIds())]) {
    const g = await headlessGame(id, { seed: 5, change: ({ layout }) => { for (const r of layout.ramps || []) r.guide = 'none'; } }); // hoops and threads are not looked at
    const { physics, game, layout } = g;
    const play = player(g, { skill: 0.7, seed: 5 });
    const rigs = Object.entries(SCREENS).flatMap(([screen, [w, h]]) => [...FIXED, ...MOVING].map((mode) => {
      const cam = camerasOf(g);
      cam.setCameraMode(mode);
      cam.frame(w, h);
      return { cam, mode, screen, high: h, out: 0, run: 0, worst: 0, air: 0, px: Infinity };
    }));
    game.start();
    let n = 0;
    g.tick(40, () => {
      play();
      const ball = rigs[0].cam.watched();
      const flies = ball?.ride?.ride.def.float;
      for (const r of rigs) {
        const far = look(r.cam, ball);
        if (!ball || ball.held || ball.z < -1 || flies) continue;
        r.run = far ? 0 : r.run + 1;
        r.worst = Math.max(r.worst, r.run);
        if (far) r.px = Math.min(r.px, (layout.ballRadius * r.cam.camera.projectionMatrix.elements[5] * r.high) / far);
        else r.out++;
      }
      if (ball && !ball.held && ball.z >= -1) n++;
      return game.state.mode !== 'over';
    });
    const share = (r) => (100 * r.out) / n;
    const say = (r) => `${r.mode} at ${r.screen}: gone ${share(r).toFixed(1)} % of the time, up to ${(r.worst / 60).toFixed(2)} s`;
    const worst = (modes) => rigs.filter((r) => modes.includes(r.mode)).sort((a, b) => share(b) - share(a))[0];
    check(`cameras: ${id}: those that stand still always show the ball`, n > 600 && !worst(FIXED).out, n > 600 ? say(worst(FIXED)) : `only ${n} pictures with a ball`);
    check(`cameras: ${id}: those that move with the ball hardly ever lose it`, rigs.every((r) => FIXED.includes(r.mode) || (share(r) < 1 && r.worst < 20)), say(worst(MOVING)));
    const flights = physics.rides.filter((rd) => rd.def.float);
    for (const rd of flights) {
      for (const b of [...physics.balls]) physics.removeBall(b);
      const { x, y } = rd.path.at(0);
      const ball = physics.spawnBall(x, y);
      physics.enterRide(ball, rd, 0, rd.def.speed);
      for (const r of rigs) r.run = 0;
      for (let i = 0; i < 1200 && ball.ride; i++) {
        physics.step(1 / 60);
        for (const r of rigs) { r.run = look(r.cam, ball) ? 0 : r.run + 1; r.air = Math.max(r.air, r.run); }
      }
    }
    const [lost] = [...rigs].sort((a, b) => b.air - a.air);
    if (flights.length) check(`cameras: ${id}: a ball that flies through the air is out of the picture for a moment at most`, lost.air < 45, `${lost.mode} at ${lost.screen}: up to ${(lost.air / 60).toFixed(2)} s`);
    const phone = rigs.find((r) => r.mode === 'player' && r.screen === '844x390');
    check(`cameras: ${id}: on a phone held sideways the ball is not a speck`, phone.px > 8, `at least ${phone.px.toFixed(1)} px wide from the player's place`);
  }
}
