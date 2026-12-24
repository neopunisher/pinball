import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/phantoms.js';
import { EYE, optics } from '../../../src/render/hologram.js';
import { Cameras } from '../../../src/render/cameras.js';
import { heard, soak } from './discs.mjs';

export const example = { phantoms: [{ id: 'spook', x: 18, y: 62, roam: 6 }, { id: 'liar', x: 35, y: 62, roam: 6, fake: true, back: 2 }, { id: 'boss', x: 26, y: 76, r: 2.4, hits: 3, post: 'under', back: 3 }], popups: [{ id: 'under', x: 26, y: 76, r: 1.5, kind: 'target', once: false }] };

export default async function phantoms(check, { bench, run }) {
  const at = (more = {}, popups = []) => { const w = bench({ phantoms: [{ id: 'p', x: 26, y: 60, gait: 'stay', ...more }], popups }); return { ...w, it: w.ph.parts.get('p') }; };
  const phases = (w) => w.log.filter((l) => l.n === 'phantom').map((l) => l.phase).join(' ');
  const shoot = (w, x = 26) => { w.ph.spawnBall(x, 50, 0, 200); run(w.ph, 0.15); };
  {
    const path = (w) => { run(w.ph, 1); const b = w.ph.spawnBall(26, 50, 0, 200); const p = []; run(w.ph, 1.5, () => { p.push(b.x, b.y); }); return p; };
    const w = at();
    const [through, free] = [path(w), path(bench({}))];
    check('the ball goes right through it, exactly as if it were not there', through.every((v, i) => v === free[i]) && phases(w) === 'pop');
  }
  {
    const w = at({ hits: 3, points: 700 });
    run(w.ph, 1);
    shoot(w); shoot(w); shoot(w);
    const hits = w.log.filter((l) => l.n === 'phantom');
    check('it takes as many hits as it says, one for each pass, and pays for each', phases(w) === 'hit hit pop' && hits.map((l) => l.left).join() === '2,1,0' && hits.every((l) => l.ball && part.score.phantom(l) === 700), phases(w));
    run(w.ph, 1);
    shoot(w);
    check('then it is gone until the rules call it', phases(w) === 'hit hit pop' && w.it.k === 0);
    w.ph.setPart('p', true);
    run(w.ph, 1);
    shoot(w);
    check('called again, it is there with all its hits', phases(w) === 'hit hit pop hit' && w.it.left === 2);
  }
  {
    const w = at({ back: 2 });
    run(w.ph, 1);
    shoot(w);
    run(w.ph, 1.7);
    const away = w.it.k;
    run(w.ph, 1);
    check('with "back" it returns by itself', phases(w) === 'pop' && away === 0 && w.it.k === 1);
    w.ph.setPart('p', false);
    run(w.ph, 5);
    shoot(w);
    check('switched off it fades, cannot be hit, and stays away', phases(w) === 'pop' && w.it.k === 0);
  }
  {
    const w = at({ fake: true, back: 1 });
    run(w.ph, 1);
    shoot(w);
    const e = w.log.find((l) => l.n === 'phantom');
    check('a false one pays nothing and says why', e?.phase === 'fake' && part.score.phantom(e).points === 0 && !!part.score.phantom(e).say);
  }
  {
    const w = at();
    run(w.ph, 1);
    const b = w.ph.spawnBall(26, 50, 0, 200);
    b.z += 8;
    b.vz = 60;
    run(w.ph, 0.15);
    const miss = at();
    run(miss.ph, 1);
    shoot(miss, 31);
    check('a ball that flies over it or rolls past it is no hit', phases(w) === '' && phases(miss) === '');
  }
  {
    const w = at({ post: 'under', hits: 2 }, [{ id: 'under', x: 26, y: 60, r: 1.5, kind: 'target', once: false }]);
    run(w.ph, 1);
    const up = w.ph.parts.get('under').up;
    const b = w.ph.spawnBall(26, 50, 0, 250);
    run(w.ph, 0.2);
    const bounced = b.vy < 0;
    run(w.ph, 1.5);
    shoot(w);
    run(w.ph, 0.5);
    check('with a post there is something solid in it: the ball bounces off, and the post goes down with it', up && bounced && phases(w) === 'hit pop' && !w.ph.parts.get('under').up, phases(w));
  }
  for (const gait of ['drift', 'dart', 'blink']) {
    const w = at({ gait, roam: 9, speed: 20 });
    let [far, jump, dark, was] = [0, 0, false, null];
    const places = new Set();
    run(w.ph, 1);
    run(w.ph, 40, () => {
      far = Math.max(far, Math.hypot(w.it.px - 26, w.it.py - 60));
      if (was && w.it.k > 0.1) jump = Math.max(jump, Math.hypot(w.it.px - was[0], w.it.py - was[1]));
      if (w.it.k === 0) dark = true;
      was = [w.it.px, w.it.py];
      places.add(`${Math.round(w.it.px / 3)},${Math.round(w.it.py / 3)}`);
    });
    check(`gait "${gait}": it gets about, and stays on its ground`, far < 11 && places.size > 6 && jump < 0.6 && dark === (gait === 'blink'), `${places.size} places, at most ${far.toFixed(1)} cm away, ${jump.toFixed(2)} cm in one picture`);
  }
  {
    const wrong = (d) => part.check({ id: 'p', x: 26, y: 60, ...d }, benchLayout({})).length;
    check('it tells its author what would not work', !wrong({}) && [{ x: null }, { y: 25 }, { r: 0 }, { gait: 'hop' }, { post: 'nobody' }, { hits: 0 }, { x: 48 }].every(wrong));
  }
  {
    // the monitor, the glass and the picture: mirror images of each other, and none in the way
    const { glass, monitor, picture, mirror, n, d } = optics();
    const off = Math.max(...monitor.map((m, i) => Math.hypot(...mirror(m).map((v, j) => v - picture[i][j]))));
    const angle = ([y, z]) => Math.atan2(z - EYE.z, y - EYE.y);
    const thick = Math.abs(angle(monitor[0]) - angle(monitor[1])) * 180 / Math.PI;
    const over = glass.every(([y, z]) => z > 14 && Math.abs(n[0] * y + n[1] * z - d) < 1e-9);
    const seen = picture.every((p) => { const k = (d - n[0] * EYE.y - n[1] * EYE.z) / (n[0] * (p[0] - EYE.y) + n[1] * (p[1] - EYE.z)); const y = EYE.y + k * (p[0] - EYE.y); return k < 1 && y >= glass[0][0] - 1 && y <= glass[1][0]; });
    check('the glass mirrors the monitor onto the playfield, for the player to see all of it', off < 1e-9 && over && seen, `off by ${off.toExponential(1)} cm, the glass is ${glass.map((g) => g[1].toFixed(1)).join(' to ')} cm up`);
    check('the monitor is edge-on to the player', thick < 0.01, `it covers ${thick.toFixed(4)} degrees of the view`);
    const cam = new Cameras({ game: { state: {} }, physics: { balls: [] }, layout: benchLayout({}) });
    cam.frame(1000, 1100);
    cam.cameraModes.get('player')(cam, 0);
    const eye = cam.tiltGroup.worldToLocal(cam.camTarget.clone());
    check('and the eye it is made for is where the player\'s camera stands', Math.hypot(cam.L / 2 - eye.z - EYE.y, eye.y - EYE.z) < 2, `${(cam.L / 2 - eye.z).toFixed(1)}, ${eye.y.toFixed(1)}`);
  }
  heard(check, part, [['phantom', { phase: 'hit' }], ['phantom', { phase: 'pop' }], ['phantom', { phase: 'fake' }], ['apparition', { phase: 'in' }]]);
  soak(check, { bench, run }, example);
}
