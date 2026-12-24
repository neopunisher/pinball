// What no real table can do: balls that change size and matter, gravity that bends, ground that shakes by itself.
import { benchLayout, headlessGame, loadLayout, run, world } from '../sim-lib.mjs';

export default async function impossible(check) {
  const level = (o = {}) => ({ ...benchLayout({}), walls: [], flippers: [], gates: [], physics: { tiltDeg: 0.0001 }, ...o });
  const sloped = (o = {}) => level({ physics: { tiltDeg: 7 }, ...o });
  const bar = (id, a, b, mat = 'wood') => ({ id, mat, pts: [a, b] });
  const say = (o) => Object.entries(o).map(([k, v]) => `${k} ${typeof v === 'number' ? +v.toFixed(2) : v}`).join(', ');

  // ---- size
  {
    const { ph } = world(sloped({ walls: [bar('floor', [0, 40], [52, 40])] }));
    const b = ph.spawnBall(26, 60);
    ph.change(b, { size: 1.6 }, 0.5);
    run(ph, 0.25);
    const half = b.r;
    run(ph, 1.9);
    const big = { r: b.r, lies: b.y - 40, high: b.z, mass: b.m };
    ph.change(b, { size: 0.6 }, 0.5);
    run(ph, 1.5);
    check('a ball grows and shrinks, and lies on what it touches with its new size', half > 1.5 && half < 2 && Math.abs(big.r - 2.16) < 1e-9 && Math.abs(big.lies - 2.16) < 0.02 && Math.abs(big.high - 2.16) < 0.02 && Math.abs(big.mass - 4.1) < 0.05 && Math.abs(b.y - 40 - 0.81) < 0.02, say({ half, ...big, small: b.y - 40 }));
    ph.change(b);
    run(ph, 1);
    check('undone, it is exactly the ball it was', b.r === ph.r && b.m === 1 && !b.odd && b.of === 'steel');
  }
  {
    // a funnel that ends in a gap of 3.4 cm: an ordinary ball falls through, one of 4.6 cm has to squeeze
    const walls = [bar('l', [10, 70], [24.3, 45]), bar('r', [42, 70], [27.7, 45]), bar('l2', [24.3, 45], [24.3, 30]), bar('r2', [27.7, 45], [27.7, 30])];
    let slowest = 0;
    let through = 0;
    for (let k = 0; k < 12; k++) {
      const { ph } = world(sloped({ walls }), { seed: k + 1 });
      const b = ph.spawnBall(16 + k * 1.8, 66);
      ph.change(b, { size: 1.7 }, 0.3);
      let t = 0;
      run(ph, 20, () => { t += 1 / 60; return b.y > 28; });
      if (b.y <= 28) through++;
      slowest = Math.max(slowest, t);
    }
    check('a ball too big for a gap squeezes through and never sticks', through === 12 && slowest < 12, say({ through, slowest }));
  }
  {
    // between two walls 1.7 cm apart, where a small ball fits in
    const { ph } = world(sloped({ walls: [bar('l', [25.15, 70], [25.15, 30]), bar('r', [26.85, 70], [26.85, 30]), bar('floor', [24, 30], [28, 30])] }));
    const b = ph.spawnBall(26, 50);
    ph.change(b, { size: 0.5 }, 0);
    run(ph, 1);
    ph.change(b, { size: 1.5 }, 0.05);
    run(ph, 4);
    const kept = Math.abs(b.x - 26) < 0.5 && b.r < 0.95;
    Object.assign(b, { x: 40, y: 60 });
    run(ph, 0.8);
    check('a small ball that grows where there is no room waits until there is', kept && Math.abs(b.r - 1.5 * ph.r) < 1e-9, say({ r: b.r }));
  }
  {
    // on the tips of the flippers there is no way through for a giant
    const lie = (hold) => {
      const { ph } = world(benchLayout({}));
      const b = ph.spawnBall(26, 30);
      ph.change(b, { size: 1.7 }, 0.2);
      run(ph, 1.6);
      const on = b.y > 6 && b.r > 2;
      if (hold) ph.setFlipper('left', true);
      run(ph, 4, () => b.alive && !(hold && Math.hypot(b.vx, b.vy) > 60 && b.y > 25 && (ph.setFlipper('left', false), false)));
      return { on, gone: !b.alive };
    };
    const [left, flipped] = [lie(false), lie(true)];
    check('a giant that lies on the flippers can be flipped up again, and slips through after a while if nobody does', left.on && left.gone && flipped.on && !flipped.gone, JSON.stringify([left, flipped]));
  }
  {
    // a small ball rolls down a wall, and a target stands 1 cm in front of it: an ordinary ball rolls over its upper edge
    const nook = (size) => {
      const { ph } = world(sloped({ walls: [bar('w', [30, 40], [30, 80])], standups: [{ id: 't', a: [29, 45], b: [29, 50] }] }));
      const b = ph.spawnBall(29.2, 56);
      ph.change(b, { size }, 0);
      let most = 0;
      let still = 0;
      run(ph, 6, () => { still = Math.hypot(b.vx, b.vy) < 2 ? still + 1 / 60 : 0; most = Math.max(most, still); return b.y > 40; });
      return { size, lies: +most.toFixed(1), gone: b.y <= 40 };
    };
    const all = [0.5, 0.68, 1].map(nook);
    check('a small ball that comes to lie in a nook too narrow for an ordinary one is on its way again soon', all.every((n) => n.gone && n.lies < 2.2) && all[0].lies > 1, JSON.stringify(all));
  }
  {
    const L = sloped({ holes: [{ id: 'h', x: 26, y: 50, r: 2, delay: 0.1 }] });
    const fall = (size) => {
      const { ph, count } = world(L);
      const b = ph.spawnBall(26, 60);
      if (size) { ph.change(b, { size }, 0.05); run(ph, 0.1); }
      run(ph, 1.5);
      return count('hole');
    };
    check('a giant ball rolls right over a hole that takes an ordinary one', fall(0) === 1 && fall(2) === 0, say({ ordinary: fall(0), giant: fall(2) }));
  }
  {
    // small balls shot hard into a corner of thin walls: none may jump over
    const box = [bar('a', [10, 10], [40, 10]), bar('b', [40, 10], [40, 40]), bar('c', [40, 40], [10, 40]), bar('d', [10, 40], [10, 10])];
    let out = 0;
    for (let k = 0; k < 40; k++) {
      const { ph } = world(level({ walls: box }), { seed: k + 1 });
      const b = ph.spawnBall(25, 25);
      ph.change(b, { size: 0.5, of: k % 2 ? 'rubber' : 'steel' }, 0.01);
      run(ph, 0.1);
      for (let i = 0; i < 12; i++) { const a = ph.rand() * 6.283; b.vx = 900 * Math.cos(a); b.vy = 900 * Math.sin(a); run(ph, 0.25); }
      if (b.x < 10 || b.x > 40 || b.y < 10 || b.y > 40) out++;
    }
    check('however hard it is hit, the smallest ball stays between the walls', out === 0, `${out} of 40 got out`);
  }

  // ---- matter
  {
    const shot = (of) => {
      const { ph } = world({ ...sloped(), flippers: (benchLayout({})).flippers });
      const f = ph.flippers.find((x) => x.def.key === 'left');
      const at = 6.5;
      const b = ph.spawnBall(f.def.x + at, f.def.y + 0.2);
      if (of) ph.change(b, { of }, 0.01);
      run(ph, 0.02);
      Object.assign(b, { x: f.def.x + at, y: f.def.y + at * Math.tan(f.def.rest) + 3.2, vx: 0, vy: -20 });
      run(ph, 0.05);
      ph.setFlipper('left', true);
      let top = 0;
      run(ph, 0.25, () => { top = Math.max(top, Math.hypot(b.vx, b.vy)); });
      return top;
    };
    const v = { steel: shot(), gold: shot('gold'), star: shot('star'), rubber: shot('rubber'), bubble: shot('bubble') };
    check('the heavier the ball, the less a flipper gets it going, and a star it hardly lifts', v.gold < 0.9 * v.steel && v.star < 0.5 * v.steel && Math.min(v.rubber, v.bubble) > 0.93 * v.steel, say(v));
  }
  {
    const { ph } = world(level());
    const a = ph.spawnBall(15, 50);
    const c = ph.spawnBall(26, 50);
    ph.change(a, { of: 'star' }, 0.01);
    run(ph, 0.05);
    a.vx = a.ux = 200;
    c.vx = c.ux = 0;
    const before = a.m * 200;
    let after = 0;
    run(ph, 0.2, () => { if (!after && c.vx > 1) after = a.m * a.vx + c.m * c.vx; return !after; });
    check('a heavy ball sweeps a light one away, and no momentum is lost', a.vx > 100 && c.vx > 200 && Math.abs(after - before) / before < 0.03, say({ heavy: a.vx, light: c.vx, before, after }));
  }
  {
    const L = sloped({ magnets: [{ id: 'm', x: 26, y: 50, on: true }] });
    const caught = (of) => {
      const { ph, count } = world(L);
      const b = ph.spawnBall(27, 58);
      if (of) ph.change(b, { of }, 0.01);
      run(ph, 1.5);
      return count('magnet', (e) => e.phase === 'grab');
    };
    check('a magnet holds steel, but no glass', caught() === 1 && caught('glass') === 0);
  }
  {
    const { ph } = world(sloped());
    const b = ph.spawnBall(26, 20);
    ph.change(b, { of: 'bubble' }, 0.01);
    run(ph, 0.05);
    b.vy = b.uy = 500;
    run(ph, 0.4);
    const soon = b.vy;
    run(ph, 4);
    check('a bubble loses its speed to the air and drifts down slowly', soon < 220 && b.vy < 0 && b.vy > -80, say({ after04: soon, drift: b.vy }));
  }

  // ---- gravity
  {
    const { ph, log } = world(sloped());
    const plain = [ph.slope, ph.cross, ph.down, ph.g, ph.drag];
    const go = (field, sec = 1) => {
      const b = ph.spawnBall(26, 50);
      ph.gravity(field, 0);
      run(ph, sec);
      const r = { dx: b.x - 26, dy: b.y - 50, up: b.z - b.r };
      ph.removeBall(b);
      ph.gravity({}, 0.1);
      run(ph, 0.2);
      return r;
    };
    const down = go({});
    const up = go({ pull: -1 });
    const right = go({ turn: 90 });
    check('gravity can pull up the table, and to the side', down.dy < -30 && up.dy > 25 && right.dx > 25 && Math.abs(right.dy) < 4, say({ down: down.dy, up: up.dy, right: right.dx }));
    const float = go({ pull: 0, weight: 0 }, 2);
    const roof = go({ pull: 0.3, weight: -0.5 }, 2);
    check('without weight a ball floats, with less than none it rises to the glass', float.up > 1 && Math.abs(float.dy) < 3 && Math.abs(roof.up - (12 - 2 * 1.35)) < 0.05, say({ floats: float.up, roof: roof.up }));
    check('put right, gravity is exactly what it was', plain.every((v, i) => v === [ph.slope, ph.cross, ph.down, ph.g, ph.drag][i]) && !ph.bent && log.some((e) => e.n === 'gravity'));
    ph.gravity({ pull: -1, weight: -1 }, 0.1);
    run(ph, 0.3);
    ph.fresh();
    run(ph, 1.5);
    check('every new ball finds gravity as the table was built', plain[0] === ph.slope && plain[2] === ph.down);
  }
  {
    const path = [[26, 30, 0], [26, 40, 2], [26, 50, 6], [26, 60, 8], [26, 70, 8]];
    const climb = (field, def = {}) => {
      const { ph, count } = world(sloped({ ramps: [{ id: 'r', path, entry: { x: 26, y: 30, r: 2.4 }, ...def }] }));
      if (field) { ph.gravity(field, 0.01); run(ph, 0.1); }
      const b = ph.spawnBall(26, 28, 0, 70);
      run(ph, 1.6);
      return { through: count('ramp', (e) => e.phase === 'exit'), b };
    };
    check('a shot too weak for the ramp falls up it when gravity is upside down', climb().through === 0 && climb({ pull: -1, weight: -1 }).through === 1);
    check('a beam carries any ball to its end', climb(null, { float: true }).through === 1);
  }

  {
    // the same shots at both ends of the table: a flipper that hangs from the top, for balls that fall up, is the mirror image
    const flip = (over) => {
      const y = (v) => (over ? 108 - v : v);
      const f = { ...benchLayout({}).flippers.find((d) => d.dir > 0), id: 'f', over, x: 15, y: y(20) };
      return Array.from({ length: 12 }, (_, i) => {
        const { ph } = world(sloped({ flippers: [f] }));
        if (over) ph.gravity({ pull: -1 }, 0);
        const b = ph.spawnBall(18, y(23));
        run(ph, 0.1 + i / 20);
        ph.setFlipper(f.key, true);
        run(ph, 0.2);
        return [(Math.atan2(over ? -b.vy : b.vy, b.vx) * 180) / Math.PI, Math.hypot(b.vx, b.vy)];
      });
    };
    const [low, high] = [flip(false), flip(true)];
    const off = (k) => low.reduce((sum, s, i) => sum + high[i][k] - s[k], 0) / low.length; // one by one they differ by a degree or two, as shots do
    const fan = Math.max(...low.map((s) => s[0])) - Math.min(...low.map((s) => s[0]));
    check('a flipper at the top end shoots balls that fall up just as the ones below shoot the others', fan > 15 && Math.min(...high.map((s) => s[1])) > 100 && Math.abs(off(0)) < 1.5 && Math.abs(off(1)) < 8, `fanned over ${fan.toFixed(0)}°, on average ${off(0).toFixed(1)}° and ${off(1).toFixed(0)} cm/s apart`);
  }

  // ---- the ground shakes
  {
    const { ph, count } = world(level());
    const b = ph.spawnBall(26, 50);
    let far = 0;
    let sway = 0;
    ph.quake(1, 1.5);
    run(ph, 1.5, () => { far = Math.max(far, Math.hypot(b.x - 26, b.y - 50)); sway = Math.max(sway, Math.hypot(ph.cab.x, ph.cab.y)); });
    run(ph, 2);
    check('an earthquake throws the table and its balls about, without a tilt, and is over', far > 0.5 && sway > 0.1 && sway < 3 && !count('bob') && !ph.shock && ph.cab.x === 0 && ph.cab.vx === 0, say({ ball: far, table: sway }));
  }

  // ---- the rules use it
  {
    const bend = [{ ball: { size: 1.5, of: 'gold' }, sec: 0.2 }, { gravity: { pull: 0.4, weight: 0.3 }, sec: 0.2 }, { room: { color: '#ff2a10', haze: 0.5 } }, { quake: 1, sec: 0.5 }, { smoke: 1 }];
    const g = await headlessGame('beacon-point', { change: (m) => { for (const c of m.rules.story.chapters) c.onStart = bend; } });
    const { game, physics: ph, bus, rules } = g;
    const seen = [];
    for (const n of ['room', 'smoke', 'quake']) bus.on(n, (e) => seen.push(n === 'room' ? `room ${e.color || 'as it was'}` : n));
    game.start();
    game.state.mode = 'play';
    ph.balls.length = 0;
    const b = ph.spawnBall(26, 80);
    const d = rules.shots[[].concat(rules.story.start)[0]];
    bus.emit(d.on, { id: d.id, phase: d.phase, def: { kind: d.kind }, x: 26, y: 50 });
    g.tick(0.4);
    const late = ph.spawnBall(20, 85);
    g.tick(1);
    const on = [b.of, late.of, +late.r.toFixed(3), ph.field.pull, seen.join()];
    g.tick((rules.story.chapters[0].time || 45) + 2, () => { for (const x of ph.balls) if (x.y < 60) Object.assign(x, { y: 85, vx: 0, vy: 0 }); return !!game.story; }); // the clock runs out
    g.tick(1.2);
    check('a chapter can change its balls, bend gravity and light the room, and leaves everything as it was', on.join('|') === 'gold|gold|2.025|0.4|room #ff2a10,quake,smoke' && ph.balls.every((x) => !x.odd) && !ph.bent && !ph.bending && seen.at(-1) === 'room as it was', `${on.join(' | ')}, then ${seen.at(-1)}, ${ph.balls.map((x) => `${x.of} ${x.r.toFixed(2)}`)}`);
  }

  // ---- everything at once, on a real table
  for (const id of ['classic', 'hollow-manor']) {
    const L = await loadLayout(id);
    const matters = Object.keys(world(L).ph.cfg.matter);
    let bad = 0;
    const stuck = [];
    for (let k = 0; k < 16; k++) {
      const { ph } = world(L, { seed: k + 1 });
      const any = (l) => l[Math.floor(ph.rand() * l.length)];
      ph.spawnBall(26 + k * 0.7, 80, 100, 100);
      let still = 0;
      run(ph, 40, (i) => {
        const wild = i < 60 * 24; // then all is put right, and every ball has to find its way out
        if (i === 60 * 24) { ph.gravity(); for (const b of ph.balls) ph.change(b); }
        if (wild && i % 90 === 0) {
          for (const b of ph.balls) ph.change(b, { size: 0.5 + ph.rand() * 1.4, of: any(matters) });
          if (i % 270 === 0) ph.gravity({ pull: ph.rand() * 2.5 - 1, turn: any([0, 0, 90, -90, 180]), weight: any([1, 1, 0.4, 0, -0.6]) });
          if (i % 360 === 0) ph.quake(1.5);
        }
        if (i % 6 === 0) for (const f of ph.flippers) ph.setFlipper(f.def.key, ph.rand() < 0.3);
        const b = ph.balls[0];
        if (!b) return false;
        if (![b.x, b.y, b.z, b.vx, b.vy, b.vz, b.wz, b.r, b.m].every(Number.isFinite) || b.x < -3 || b.x > L.width + 3 || b.y > L.length + 3 || b.z > 60) { bad++; return false; }
        if (!wild && !b.held && !b.ride && !(b.x > L.laneX && b.y < 12) && Math.hypot(b.vx, b.vy) < 2) still++; else still = 0;
        return still < 60 * 8;
      });
      if (still >= 60 * 8) stuck.push(`(${ph.balls[0].x.toFixed(1)},${ph.balls[0].y.toFixed(1)}) seed ${k + 1}`);
    }
    check(`${id}: balls of every size and matter, gravity from everywhere and earthquakes: none escapes, none sticks`, bad === 0 && !stuck.length, `${bad} escaped, ${stuck.length} stuck ${stuck.join(' ')}`);
  }
}
