// The physics engine by itself: rolling, bounce, spin, flippers, plunger, gate, ball against ball.
import { MATERIALS, Physics } from '../../src/core/physics.js';
import { samplePath } from '../../src/core/path.js';
import { bounceOf } from '../../src/core/physics-config.js';
import { shotMap } from '../bots.mjs';
import { benchLayout, loadLayout, run, world } from '../sim-lib.mjs';

export default async function engine(check) {
  const layout = await loadLayout('classic');
  const flat = (o = {}) => ({ ...benchLayout({}), walls: [], flippers: [], gates: [], ...o });
  const level = (o = {}) => flat({ physics: { tiltDeg: 0.0001 }, ...o });
  const wall = (mat) => [{ id: 'w', mat, pts: [[0, 0], [0, 100]] }];

  // rolling: a ball that starts at rest rolls down the slope at 5/7 g sin(tilt), and its spin keeps up with it
  {
    const { ph } = world(flat());
    const b = ph.spawnBall(26, 90);
    run(ph, 0.5);
    const want = 0.5 * ph.g * 0.25;
    check('a ball rolls down the slope at 5/7 g sin(tilt)', Math.abs(90 - b.y - want) / want < 0.06, `fell ${(90 - b.y).toFixed(2)} cm, expected ${want.toFixed(2)}`);
    check('a rolling ball spins as fast as it moves', Math.abs(b.uy - b.vy) < 0.5, `v=${b.vy.toFixed(1)} spin=${b.uy.toFixed(1)} cm/s`);
  }

  // sliding: a shot without spin gives up two sevenths of its speed while friction spins it up
  {
    const { ph } = world(level({ physics: { tiltDeg: 0.0001, rollingDrag: 0 } }));
    const b = ph.spawnBall(26, 5, 0, 200);
    b.ux = b.uy = 0;
    run(ph, 0.1);
    const early = b.uy;
    run(ph, 0.6);
    check('a hard shot slides first and ends up rolling at 5/7 of its speed', early < 150 && Math.abs(b.vy - (200 * 5) / 7) < 2 && Math.abs(b.uy - b.vy) < 0.5, `spin after 0.1 s ${early.toFixed(0)}, then v=${b.vy.toFixed(1)} spin=${b.uy.toFixed(1)}`);
  }

  // bounce: every material gives back what its curve says, and less of a hard hit than of a soft one
  for (const mat of ['wood', 'rubber', 'metal']) {
    const back = (v) => {
      const { ph } = world(level({ walls: wall(mat) }));
      const b = ph.spawnBall(1.36, 50, -v, 0);
      b.ux = 0; // sliding, so nothing but the bounce is measured
      ph.substep(ph.h);
      return b.vx / v;
    };
    const soft = back(60);
    const hard = back(300);
    check(`${mat} bounces by its own curve, deader when hit harder`, Math.abs(soft - bounceOf(MATERIALS[mat], 60)) < 0.03 && Math.abs(hard - bounceOf(MATERIALS[mat], 300)) < 0.03 && hard < soft, `e(60)=${soft.toFixed(3)} e(300)=${hard.toFixed(3)}`);
  }

  // hop: a fast rolling ball climbs the rubber it hits, comes down again, and never leaves through the glass
  {
    const { ph } = world(level({ walls: wall('rubber') }));
    const b = ph.spawnBall(10, 50, -350, 0);
    let top = 0;
    run(ph, 1.5, () => { top = Math.max(top, b.z - b.r); });
    check('a fast rolling ball hops off rubber and lands again', top > 0.2 && top < 5 && b.z === b.r, `highest ${top.toFixed(2)} cm`);
  }

  // side spin: a glancing hit spins the ball up, and a spinning ball rebounds at another angle
  {
    const shoot = (vy, wz) => {
      const { ph } = world(level({ walls: wall('rubber') }));
      const b = ph.spawnBall(5, 50, -150, vy);
      b.wz = wz;
      const e0 = 0.5 * (b.vx ** 2 + b.vy ** 2) + 0.2 * (b.ux ** 2 + b.uy ** 2 + (b.wz * b.r) ** 2);
      run(ph, 0.1);
      return { b, e0, e1: 0.5 * (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) + 0.2 * (b.ux ** 2 + b.uy ** 2 + (b.wz * b.r) ** 2) };
    };
    const glance = shoot(90, 0);
    check('a glancing rubber hit spins the ball', Math.abs(glance.b.wz) > 20, `wz=${glance.b.wz.toFixed(1)} rad/s`);
    check('a bounce never adds energy', glance.e1 <= glance.e0 * 1.001, `E ${glance.e0.toFixed(0)} → ${glance.e1.toFixed(0)}`);
    const straight = shoot(0, 0).b.vy;
    const spun = shoot(0, 90).b.vy;
    check('side spin changes the rebound angle', Math.abs(spun - straight) > 15, `vy ${straight.toFixed(1)} without, ${spun.toFixed(1)} with spin`);
  }

  // flipper: the coil takes some milliseconds to get going, and the shot goes up the table
  {
    const { ph } = world(layout);
    const f = ph.flippers[0];
    ph.setFlipper('left', true);
    const ws = [];
    let t = 0;
    while (f.a < f.def.up && t < 0.2) { ph.substep(ph.h); ws.push(f.w); t += ph.h; }
    check('a flipper swings up in 20 to 45 ms, without an instant snap', ws[0] < 12 && t > 0.02 && t < 0.045, `${(t * 1000).toFixed(0)} ms, fastest ${Math.max(...ws).toFixed(0)} rad/s`);
    const w = world(layout);
    const d = w.ph.flippers[0].def;
    const b = w.ph.spawnBall(d.x + 5.5, d.y + 5);
    let peak = 0;
    let pressed = false;
    run(w.ph, 1.2, () => {
      if (!pressed && b.y < d.y + 5.5 && b.y > d.y + 1.5 && b.vy < 0) { w.ph.setFlipper('left', true); pressed = true; }
      if (pressed) peak = Math.max(peak, b.vy);
    });
    check('a flipper shoots a ball up the table', pressed && peak > 200, `${peak.toFixed(0)} cm/s`);
    // what a player learns first. Close to the pivot the bat is slow and the ball rattles on it, as on a real one
    const shots = shotMap(layout, 'flipL').filter((s) => s.deg && s.along > 3.5);
    const back = Math.max(...shots.slice(1).map((s, i) => s.deg - shots[i].deg));
    check('the later the flip, the further out the shot goes, give or take the width of a ball', back <= 3 && shots[0].deg - shots.at(-1).deg > 40, `${shots.length} moments from ${shots[0].deg}° to ${shots.at(-1).deg}°, at most ${back}° the wrong way`);
  }

  // plunger and the one-way gate at the top of its lane
  {
    const plunge = (sec) => {
      const { ph } = world(layout);
      const b = ph.serve();
      run(ph, 0.4);
      ph.plungerPull(true);
      run(ph, sec);
      ph.plungerPull(false);
      const g = ph.gates[0];
      let top = 0;
      let open = 0;
      run(ph, 3.5, () => { top = Math.max(top, b.y); open = Math.max(open, g.a - g.def.a0); });
      return { top, open, left: g.a - g.def.a0, b };
    };
    const full = plunge(1.2);
    check('a full plunge sends the ball round the arch into play', full.top > 90 && full.b.x < 52, `peak y=${full.top.toFixed(1)}, ends at x=${full.b.x.toFixed(1)}`);
    check('the plunged ball swings the lane gate open, and it shuts again', full.open > 0.2 && Math.abs(full.left) < 0.02, `opened ${full.open.toFixed(2)} rad`);
    check('a soft plunge falls back', plunge(0.12).top < 85);
    const { ph } = world(layout);
    const c = ph.spawnBall(48, 96, 40, 0);
    let crossed = false;
    run(ph, 2, () => { if (c.x > 53.3 && c.y > 85) crossed = true; });
    check('the gate stops a ball coming back from the playfield', !crossed);
  }

  // balls meet: a rolling ball stops dead against a resting one, then rolls on after it
  {
    const { ph } = world(level());
    const a = ph.spawnBall(10, 50, 200, 0);
    const c = ph.spawnBall(20, 50);
    let slowest = 999;
    run(ph, 0.4, () => { if (c.vx > 50) slowest = Math.min(slowest, a.vx); });
    check('a ball hands its speed to the one it hits, then its own spin carries it on', slowest < 40 && a.vx > slowest + 20 && c.vx > a.vx, `first ball down to ${slowest.toFixed(0)}, then ${a.vx.toFixed(0)}; second ${c.vx.toFixed(0)} cm/s`);
  }
  {
    const { ph } = world(layout);
    const a = ph.serve();
    const b = ph.serve();
    run(ph, 1);
    check('two balls on the plunger queue up instead of sharing a place', Math.hypot(a.x - b.x, a.y - b.y) > 2 * ph.r - 0.05, `${Math.hypot(a.x - b.x, a.y - b.y).toFixed(2)} cm apart`);
    const w = world(level());
    const c = w.ph.spawnBall(26, 50);
    const d = w.ph.spawnBall(26, 50);
    run(w.ph, 0.2);
    check('two balls in the very same place come apart', Math.hypot(c.x - d.x, c.y - d.y) >= 2 * w.ph.r - 0.05);
  }
  {
    const { ph } = world(level({ kickers: [{ id: 'k', x: 26, y: 50, r: 2.5, hold: 5, eject: { angle: 1.57, speed: 200 } }] }));
    const held = ph.spawnBall(26, 50);
    run(ph, 0.4);
    const b = ph.spawnBall(26, 30, 0, 150);
    let through = false;
    run(ph, 1, () => { if (b.y > 52) through = true; });
    check('a ball bounces off one that sits in a saucer', !!held.held && !through && b.vy < 0, `vy=${b.vy.toFixed(0)}`);
  }
  {
    const ramp = { id: 'r', entry: { x: 26, y: 20, r: 2 }, width: 4.2, path: [[26, 20, 0], [26, 45, 5], [26, 70, 5], [26, 90, 5]] };
    const { ph } = world(flat({ ramps: [ramp] }));
    const a = ph.spawnBall(26, 20, 0, 170);
    run(ph, 0.15);
    const c = ph.spawnBall(26, 20, 0, 330);
    let closest = 99;
    run(ph, 1.2, () => { if (a.ride && c.ride) closest = Math.min(closest, a.ride.s - c.ride.s); });
    check('two balls on one ramp knock together instead of passing through', closest > 2 * ph.r - 0.3 && closest < 10, `closest ${closest.toFixed(2)} cm`);
  }

  // a ball that comes down on a slingshot lies on its plastic and rolls off, it does not drop in behind the rubber
  {
    const left = [];
    for (const s of layout.slings) for (const of of ['steel', 'rubber', 'glass']) {
      const { ph } = world(layout);
      const [x, y] = [0, 1].map((i) => (s.tri[0][i] + s.tri[1][i] + s.tri[2][i]) / 3);
      const b = ph.spawnBall(x, y);
      ph.change(b, { size: 0.6, of }, 0);
      b.z = 9;
      let low = 99;
      run(ph, 4, () => { if (Math.hypot(b.x - x, b.y - y) < 0.5) low = Math.min(low, b.z); return ph.balls.includes(b) && !(b.y < y - 6); });
      if (low < 2 || (ph.balls.includes(b) && b.y > y - 6)) left.push(`${s.id} ${of} (${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)})`);
    }
    check('a ball that comes down on a slingshot rolls off its roof', !left.length, left.join('; '));
  }

  // a target that comes up again does not catch a small ball that lies where it stood
  {
    const { ph } = world({ ...layout, walls: [...layout.walls, { id: 'back', mat: 'metal', pts: [[20, 62], [27, 52]] }], drops: [{ id: 't1', bank: 'T', a: [24, 57.2], b: [21.6, 60.6] }, { id: 't2', bank: 'T', a: [26.7, 53.3], b: [24.4, 56.6] }], bumpers: [], ramps: [] });
    const b = ph.spawnBall(24.75, 57.1);
    ph.change(b, { size: 0.5 }, 0);
    for (const d of ph.drops) d.down = true;
    run(ph, 0.02);
    ph.resetDrops('T');
    const at = ph.drops.map((d) => (d.down ? 'down' : 'up')).join(' ');
    const [x, y] = [b.x, b.y];
    run(ph, 1.5);
    const gone = !ph.balls.includes(b) || Math.hypot(b.x - x, b.y - y) > 5;
    check('a drop target comes up as soon as no ball lies over it, and does not catch a small one', at.includes('down') && gone && ph.drops.every((d) => !d.down), `at first ${at}; the ball ${gone ? 'rolls away' : `is caught at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}`}, then ${ph.drops.map((d) => (d.down ? 'down' : 'up')).join(' ')}`);
  }

  // the flippers: what a player has to be able to rely on
  {
    const f = layout.flippers[0];
    const raised = (parts = {}) => {
      const { ph } = world({ ...layout, bumpers: [], standups: [], drops: [], kickers: [], ramps: [], spinners: [], rollovers: [], ...parts });
      const bat = ph.flippers.find((x) => x.def.id === f.id);
      ph.setFlipper(f.key, true);
      run(ph, 0.2);
      return { ph, bat, d: bat.def };
    };
    const angles = [];
    for (let ms = 300; ms <= 760; ms += 5) {
      const { ph, bat, d } = raised();
      const b = ph.spawnBall(d.x + d.dir * 2.5, d.y + 7);
      run(ph, 2.5);
      ph.setFlipper(f.key, false);
      for (let i = 0; i < Math.round(ms / 1000 / ph.h); i++) ph.substep(ph.h);
      ph.setFlipper(f.key, true);
      for (let i = 0; i < 60 && bat.a < d.up; i++) ph.substep(ph.h);
      ph.substep(ph.h);
      ph.substep(ph.h);
      if (b.vy > 60) angles.push((Math.atan2(b.vy, b.vx * d.dir) * 180) / Math.PI);
    }
    const wrong = angles.slice(1).map((a, i) => a - angles[i]).filter((d) => d > 0.5);
    check('the later a flip, the further round goes the ball', angles.length > 60 && wrong.length <= 5 && Math.max(0, ...wrong) < 4, `${wrong.length} of ${angles.length - 1} go the wrong way, by ${Math.max(0, ...wrong).toFixed(1)}° at most`);

    /** What is left of the speed of a ball that comes down on the raised bat, pressed so many seconds before (0: long ago). */
    const back = (v, before) => {
      const { ph, bat, d } = raised();
      if (before) { ph.setFlipper(f.key, false); run(ph, 0.2); }
      const th = ph.flipTheta(d, d.up);
      const n = [-Math.sin(th) * d.dir, Math.cos(th) * d.dir];
      const far = 4 + v * 0.06;
      const b = ph.spawnBall(d.x + 0.6 * d.len * Math.cos(th) + n[0] * far, d.y + 0.6 * d.len * Math.sin(th) + n[1] * far, -n[0] * v, -n[1] * v);
      const meets = (far - ph.r - d.rTip) / v;
      for (let i = 0; i < Math.round((meets + 0.12) / ph.h); i++) {
        if (before && !bat.pressed && i * ph.h >= meets - before) ph.setFlipper(f.key, true);
        ph.substep(ph.h);
      }
      return (b.vx * n[0] + b.vy * n[1]) / v;
    };
    const held = [100, 200, 300].map((v) => back(v, 0));
    const caught = [100, 200, 300].map((v) => back(v, 0.04));
    check('a raised flipper throws a ball back a little, and stops it dead when it comes up just in time: a live catch', held.every((k) => k > 0.06 && k < 0.5) && caught.every((k) => k < 0.04), `held ${held.map((k) => k.toFixed(2))}, caught ${caught.map((k) => k.toFixed(2))}`);
  }

  // a heavy ball must not drive a light one through a wall
  {
    let through = 0;
    for (const [one, other] of [[{ of: 'rubber' }, { of: 'star' }], [{ of: 'bubble' }, { of: 'gold', size: 1.5 }], [{ of: 'steel' }, { of: 'star', size: 1.5 }]]) for (const v of [200, 300, 450, 700]) for (let k = 0; k < 8; k++) {
      const { ph } = world(level({ walls: [{ id: 'w', mat: 'wood', pts: [[10, 60], [42, 60]] }] }), { seed: k + 1 });
      const a = ph.spawnBall(26, 50);
      const c = ph.spawnBall(25 + k / 4, 40);
      ph.change(a, one, 0.001);
      ph.change(c, other, 0.001);
      run(ph, 0.05);
      Object.assign(a, { x: 26, y: 60 - a.r - 0.01, vx: 0, vy: 0, ux: 0, uy: 0 });
      Object.assign(c, { y: 60 - 2 * a.r - c.r - 1, vx: 0, vy: v, ux: 0, uy: v });
      run(ph, 0.4);
      if (a.y > 60 || c.y > 60) through++;
    }
    check('a heavy ball does not drive a light one through a wall', through === 0, `${through} of 96`);
  }

  // the light flap of a gate takes its share of a blow only
  {
    const { ph } = world(level({ gates: layout.gates }));
    const g = ph.gates[0];
    const d = g.def;
    const [tx, ty] = [Math.cos(g.a), Math.sin(g.a)];
    const side = d.open > 0 ? 1 : -1; // the way it opens
    const at = 0.7 * d.len;
    const b = ph.spawnBall(d.hx + at * tx + side * 2.2 * ty, d.hy + at * ty - side * 2.2 * tx, -side * 100 * ty, side * 100 * tx);
    b.ux = b.uy = 0;
    let most = 0;
    run(ph, 0.1, () => { most = Math.max(most, 0.5 * (b.vx ** 2 + b.vy ** 2) + 0.5 * d.inertia * g.w * g.w); });
    check('a gate gives no energy away', most > 1000 && most < 5100, `${(most / 50).toFixed(0)}% of what the ball brought`);
  }

  // height counts: magnets, saucers and switches see the ball where it is
  {
    const flies = world(benchLayout({ magnets: [{ id: 'm', x: 26, y: 55 }] }));
    flies.ph.setMagnet('m', true);
    const b = flies.ph.spawnBall(26, 47, 0, 160);
    Object.assign(b, { z: b.r + 4, vz: 60 });
    run(flies.ph, 0.6);
    const missed = [];
    for (const [what, part] of [['rollovers', { r: 1.6 }], ['kickers', { r: 2, hold: 0.5 }], ['holes', { r: 2 }]]) {
      const hill = world(benchLayout({ zones: [{ id: 'hill', kind: 'hill', x: 26, y: 60, r: 8, h: 1.2 }], [what]: [{ id: 's', x: 26, y: 60, ...part }] }));
      hill.ph.spawnBall(26, 66, 0, -40);
      run(hill.ph, 1.5);
      if (!hill.log.some((e) => e.id === 's')) missed.push(what);
    }
    check('a magnet does not grab a ball out of the air, and a switch on a hill notices one that rolls over it', flies.count('magnet', (e) => e.phase === 'grab') === 0 && !missed.length, missed.join());
  }

  // what is caught is drawn in: it does not flash onto the middle and back
  {
    const { ph } = world(benchLayout({ kickers: [{ id: 'k', x: 26, y: 50, r: 2 }] }));
    const b = ph.spawnBall(26, 53, 0, -60);
    let jump = 0;
    let was = [b.x, b.y];
    let t = null;
    for (let i = 0; i < 1800; i++) {
      ph.substep(ph.h);
      if (b.held) { t ??= ph.time; jump = Math.max(jump, Math.hypot(b.x - was[0], b.y - was[1])); }
      was = [b.x, b.y];
      if (t && !b.held) { t = ph.time - t; break; }
    }
    check('a saucer draws the ball in, and lets it go again also when nobody says when', jump < 0.6 && t > 0.3 && t < 2, `biggest step ${jump.toFixed(2)} cm, held for ${(t ?? 0).toFixed(2)} s`);
  }

  // a shove moves the cabinet and it swings back
  {
    const { ph } = world(flat());
    const b = ph.spawnBall(26, 60);
    ph.nudge(1, 0);
    const first = b.vx;
    let far = 0;
    run(ph, 1.5, () => { far = Math.max(far, ph.cab.x); });
    check('a nudge pushes the ball, and the cabinet sways and comes to rest', first < -20 && b.vx > first && far > 0.2 && far < 2 && ph.cab.x === 0, `ball ${first.toFixed(0)} cm/s, cabinet moved ${far.toFixed(2)} cm`);
  }

  // a track with the same point twice in it: no step backwards there, and as long as without
  {
    const [once, twice] = [[[0, 0], [10, 20], [30, 20]], [[0, 0], [10, 20], [10, 20], [30, 20]]].map((p) => samplePath(p));
    const back = twice.pts.slice(1).filter((p, i) => Math.hypot(p[0] - twice.pts[i][0], p[1] - twice.pts[i][1]) < 1e-9).length;
    check('a point that is named twice does not stop a ball on its track', !back && twice.ctrlIndex.length === 4 && Math.abs(twice.length - once.length) < 1, `${twice.length.toFixed(1)} cm, ${once.length.toFixed(1)} with the point once; ${back} steps on the spot`);
  }

  // the same seed plays the same game
  {
    const play = (seed, fps) => {
      const { ph } = world(layout, { seed });
      const b = ph.spawnBall(20, 85); // straight down onto a pop bumper, whose kick is never quite the same
      for (let i = 0; i < 1.5 * fps; i++) ph.step(1 / fps);
      return `${b.x.toFixed(6)},${b.y.toFixed(6)}`;
    };
    check('the same seed gives the same run', play(7, 60) === play(7, 60));
    check('another seed gives another run', play(7, 60) !== play(8, 60));
    const { ph } = world(layout);
    check('every wall is found through the grid', ph.segs.every((s) => [...ph.grid.values()].some((l) => l.includes(s))), `${ph.segs.length} segments in ${ph.grid.size} squares`);
  }
}
