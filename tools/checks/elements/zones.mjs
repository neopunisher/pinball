import { benchLayout } from '../../sim-lib.mjs';
import part from '../../../src/core/elements/zones.js';
import { anew, anySize, goodAdvice, heard, honest, soak } from './discs.mjs';

export const example = {
  zones: [
    { id: 'ice', kind: 'ice', x: 14, y: 84, r: 7.5 },
    { id: 'wind', kind: 'wind', pts: [[25, 74], [45, 74], [45, 90], [25, 90]], angleDeg: 0, gust: 0.6 },
    { id: 'belt', kind: 'belt', pts: [[7, 58], [23, 58], [23, 67], [7, 67]], angleDeg: 0, speed: 60 },
    { id: 'hill', kind: 'hill', x: 35, y: 60, r: 8, h: 1.2 },
    { id: 'mud', kind: 'mud', x: 26, y: 42, r: 7 },
  ],
};

// what the hand calculations below need
const DOWN = 981 * Math.cos((7 * Math.PI) / 180); // the ball's weight on the playfield, cm/s²
const SLOPE = 981 * Math.sin((7 * Math.PI) / 180); // the slope's pull
const ROLL = 5 / 7; // a rolling ball keeps this share of a pull, the rest goes into its spin
const LEVEL = { tiltDeg: 0.0001, rollingDrag: 0 };
const near = (got, want, by) => Math.abs(got - want) <= by * Math.abs(want);
const f1 = (n) => n.toFixed(1);

export default async function zones(check, { bench, run }) {
  const on = (kind, more = {}, physics) => bench({ zones: [{ id: 'z', kind, x: 26, y: 60, r: 10, ...more }], ...(physics && { physics }) });
  /** A ball without spin: it slides, like a shot that has just left a flipper. */
  const slide = (ph, x, y, vx, vy) => Object.assign(ph.spawnBall(x, y, vx, vy), { ux: 0, uy: 0 });

  // --- ice
  {
    const drop = (w) => { const b = w.ph.spawnBall(26, 66); run(w.ph, 0.3); return 66 - b.y; };
    const got = drop(on('ice'));
    const want = 0.5 * (SLOPE - 0.01 * DOWN) * 0.09;
    const wood = drop(bench({}));
    check('ice: the ball slides down instead of rolling', near(got, want, 0.03) && near(wood, 0.5 * SLOPE * ROLL * 0.09, 0.03), `${got.toFixed(2)} cm in 0.3 s, expected ${want.toFixed(2)}, on wood ${wood.toFixed(2)}`);
    const shot = (w) => { const b = slide(w.ph, 26, 52, 0, 160); run(w.ph, 0.1); return 160 - b.vy; };
    const lost = [shot(on('ice', {}, LEVEL)), shot(bench({ physics: LEVEL }))];
    check('ice: a shot keeps its speed', near(lost[0], 0.01 * DOWN * 0.1, 0.1) && near(lost[1], 0.16 * DOWN * 0.1, 0.1), `it loses ${lost[0].toFixed(2)} cm/s in 0.1 s, on wood ${f1(lost[1])}`);
  }

  // --- mud: what holds a ball back grows with its speed, until it matches the slope
  for (const drag of [2.5, 5]) {
    const { ph } = on('mud', { drag, r: 14 });
    const b = ph.spawnBall(26, 73, 0, -60);
    run(ph, 0.5);
    const end = (SLOPE * ROLL) / (drag + 0.04);
    const want = end + (60 - end) * Math.exp(-(drag + 0.04) * 0.5);
    check(`mud with drag ${drag}: it brings a ball down to ${f1(end)} cm/s`, near(-b.vy, want, 0.03), `${f1(-b.vy)} cm/s after 0.5 s, expected ${f1(want)}`);
  }

  // --- belt
  {
    const { ph } = on('belt', { angleDeg: 30, speed: 60, r: 26 }, LEVEL);
    const b = ph.spawnBall(18, 50);
    let most = 0;
    run(ph, 0.6, () => { most = Math.max(most, Math.hypot(b.vx, b.vy)); });
    const early = Math.hypot(b.vx, b.vy);
    const way = (Math.atan2(b.vy, b.vx) * 180) / Math.PI;
    // ribs that close the gap at 3 a second: 5/7 of it is left once the ball has begun to roll, then e^-3t of that
    check('belt: it takes a resting ball along, the way it points', near(early, 60 * (1 - (5 / 7) * Math.exp(-1.8)), 0.08) && Math.abs(way - 30) < 1, `${f1(early)} of 60 cm/s after 0.6 s at ${f1(way)}°`);
    check('belt: and never faster than it runs', most <= 60.5);
    const up = on('belt', { angleDeg: 90, speed: 90 });
    const c = up.ph.spawnBall(26, 52);
    run(up.ph, 0.5);
    check('belt: it carries a ball up the table', c.y > 60, `${f1(c.y - 52)} cm in 0.5 s`);
  }

  // --- wind
  {
    const blow = (z) => { const { ph } = on('wind', { angleDeg: 0, force: 260, r: 20 }, LEVEL); const b = ph.spawnBall(20, 60); b.z += z; b.vz = z ? 60 : 0; run(ph, 0.1); return b.vx; };
    const want = ROLL * 260 * 0.1;
    check('wind: it pushes a rolling ball with 5/7 of its force', near(blow(0), want, 0.03), `${f1(blow(0))} cm/s after 0.1 s, expected ${f1(want)}`);
    check('wind: and does not reach a ball high in the air', blow(8) === 0);
    const { ph } = on('wind', { angleDeg: 0, gust: 0.7 });
    const it = ph.parts.get('z');
    const seen = [];
    run(ph, 30, () => { seen.push(it.blow); });
    const [lo, hi] = [Math.min(...seen), Math.max(...seen)];
    check('wind: gusts come and go between 1 - gust and full force', lo >= 0.3 && lo < 0.45 && hi <= 1 && hi > 0.85, `${lo.toFixed(2)} to ${hi.toFixed(2)}`);
  }

  // --- hill: energy. A rolling ball that climbs by h, on the hill or on the table, has v² = v0² - 10/7 g h left
  {
    const pass = (v, h, physics) => {
      const { ph } = on('hill', { h }, physics);
      const b = ph.spawnBall(26.02, 49, 0, v);
      const left = (up) => Math.sqrt(v * v - (10 / 7) * (DOWN * up + (physics ? 0 : SLOPE) * (b.y - 49)));
      const at = [];
      for (const [y, up] of [[60, h], [72, 0]]) {
        run(ph, 2, () => b.y < y && b.y > 47);
        at.push({ got: Math.hypot(b.vx, b.vy), want: left(up) });
      }
      return { at, over: b.y > 60 };
    };
    for (const [what, v, h, physics] of [['a bump of 1.2 cm', 90, 1.2, LEVEL], ['a bump of 1.2 cm', 150, 1.2, LEVEL], ['a dip of 0.7 cm', 150, -0.7]]) {
      const [mid, end] = pass(v, h, physics).at;
      check(`hill: ${v} cm/s into ${what}: energy decides how fast it is in the middle and behind it`, near(mid.got, mid.want, 0.025) && near(end.got, end.want, 0.025), `${f1(mid.got)} and ${f1(end.got)}, expected ${f1(mid.want)} and ${f1(end.want)}`);
    }
    const need = Math.sqrt((10 / 7) * DOWN * 1.2);
    check(`hill: it takes ${f1(need)} cm/s to get over 1.2 cm`, !pass(need * 0.93, 1.2, LEVEL).over && pass(need * 1.1, 1.2, LEVEL).over);
    // the top falls away by v² · h π² / 2r² under a ball: more than its weight, and it flies
    const hop = (v) => {
      const { ph } = on('hill', { h: 1.2 }, LEVEL);
      const b = ph.spawnBall(26, 49, 0, v);
      let up = 0;
      run(ph, 1, () => { up = Math.max(up, b.z - ph.r - ph.gnd.z); return b.y < 72; });
      return up;
    };
    const fly = Math.sqrt((2 * DOWN * 100) / (Math.PI ** 2 * 1.2));
    check(`hill: faster than ${f1(fly)} cm/s a ball takes off from it`, hop(fly * 0.9) < 0.01 && hop(fly * 1.8) > 0.4, `${hop(fly * 1.8).toFixed(1)} cm at ${f1(fly * 1.8)} cm/s`);
    honest(check, { bench }, { zones: [{ id: 'z', kind: 'hill', x: 26, y: 60, r: 8, h: 2.8 }] }, { x: 26, y: 60, r: 8 });
    {
      const { ph } = on('hill', { h: 3.6 }, { ...LEVEL, playfield: { mu: 0 } });
      const steep = (Math.PI * 3.6) / 20;
      const b = ph.spawnBall(31, 60);
      Object.assign(b, { z: b.r + 1.81, vz: -100 });
      while (!b.vx) ph.substep(ph.h);
      const want = (100 * (1 + ph.cfg.playfield.bounce) * steep) / (1 + steep * steep);
      check('hill: a ball that drops on its flank goes off as fast as the slope can turn it', near(b.vx, want, 0.04), `${f1(b.vx)} cm/s, expected ${f1(want)}`);
    }
    const crest = on('hill', { h: 1.2 });
    const b = crest.ph.spawnBall(26, 60);
    run(crest.ph, 1.2);
    check('hill: no ball stays on top', b.y < 52, `y ${f1(b.y)} after 1.2 s`);
    const dip = on('hill', { h: -0.7 });
    const c = dip.ph.spawnBall(26, 60);
    run(dip.ph, 3, () => c.y > 45);
    check('hill: and none stays in the deepest dip that is allowed', c.y <= 45, `out after ${f1(dip.ph.time)} s`);
  }

  // --- comings and goings
  for (const kind of ['ice', 'belt', 'wind', 'mud', 'hill']) {
    const w = on(kind, { angleDeg: 270 });
    w.ph.spawnBall(26, 72, 0, -60);
    run(w.ph, 1.6);
    const said = w.log.filter((e) => e.n === 'zone');
    check(`${kind}: a ball that rolls through enters once and leaves once`, said.map((e) => e.phase).join() === 'enter,leave' && said.every((e) => e.kind === kind && e.ball && e.id === 'z' && e.def.id === 'z'), said.map((e) => e.phase).join());
  }
  {
    const w = on('mud', {}, LEVEL);
    const b = w.ph.spawnBall(26, 48, 0, 330);
    b.z = 6;
    run(w.ph, 0.08);
    check('a ball that flies over a zone has not entered it', b.y > 70 && w.count('zone') === 0);
    w.ph.spawnBall(26, 60);
    run(w.ph, 0.2);
    w.ph.setPart('z', false);
    run(w.ph, 0.5);
    const off = w.log.at(-1);
    check('switched off, it lets go of the ball in it', off.n === 'zone' && off.phase === 'leave' && w.ph.parts.get('z').level === 0);
    w.ph.setPart('z', true);
    run(w.ph, 0.1);
    check('switched on again, it has it again', w.log.at(-1).phase === 'enter');
    w.ph.removeBall(w.ph.balls[1]);
    run(w.ph, 0.05);
    check('a ball that is taken away leaves too', w.log.filter((e) => e.n === 'zone').map((e) => e.phase).join() === 'enter,leave,enter,leave');
    const plain = bench({});
    const [p, q] = [plain, on('ice', { on: false })].map(({ ph }) => { const s = ph.spawnBall(24, 72, 10, -60); run(ph, 0.8); return s; });
    check('one that is off from the start does nothing', p.x === q.x && p.y === q.y);
  }
  // mud takes 2.5 × 20 cm/s off it
  anySize(check, { bench, run }, { zones: [{ id: 'z', kind: 'mud', x: 26, y: 60, r: 10 }] }, [26, 48, 0, 260], 0.2, (w, b) => w.count('zone') === 2 && b.vy < 215);
  {
    const pts = [[20, 50], [34, 50], [27, 66]];
    const w = bench({ zones: [{ id: 'z', kind: 'mud', pts }] });
    const has = (x, y) => { w.log.length = 0; const b = w.ph.spawnBall(x, y); run(w.ph, 1 / 60); w.ph.removeBall(b); return w.count('zone', (e) => e.phase === 'enter') > 0; };
    check('a patch with corners ends at its edges', has(27, 55) && has(21.5, 50.5) && has(27, 64.5) && !has(21.5, 58) && !has(32.5, 58) && !has(27, 48.5));
  }

  // --- a belt or a wind that blows straight up the table holds a ball at its upper edge. It must not do so for good
  for (const [kind, more] of [['belt', { speed: 60 }], ['wind', { force: 260 }], ['wind', { force: 180, r: 7 }]]) {
    const { ph } = on(kind, { angleDeg: 90, ...more });
    ph.spawnBall(26.3, 60);
    run(ph, 40, () => ph.balls.length > 0);
    check(`${kind}${more.r ? ' (small, weak)' : ''} straight up the table lets a ball go again`, ph.time < 25, `after ${f1(ph.time)} s`);
  }

  // --- what a table is told about a zone that cannot work
  const says = (z, re, beside = []) => { try { benchLayout({ zones: [{ id: 'z', ...z }, ...beside] }); return !re; } catch (e) { return !!re && re.test(e.message); } };
  const round = { x: 26, y: 60, r: 10 };
  check('it names what is wrong with a zone', [
    [{ kind: 'lava', ...round }, /kind must be one of/],
    [{ kind: 'ice' }, /needs either x, y and r/],
    [{ kind: 'ice', ...round, pts: [[20, 50], [34, 50], [27, 66]] }, /needs either x, y and r/],
    [{ kind: 'mud', pts: { x: 20, y: 50 } }, /needs either x, y and r/],
    [{ kind: 'mud', pts: [[20, 50], [900, 50], [27, 66]] }, /must lie on the table/],
    [{ kind: 'mud', ...round, r: 400 }, /r must be between 1 and 28/],
    [{ kind: 'wind', ...round, angleDeg: 0, gust: 2 }, /gust must be between 0 and 1/],
    [{ kind: 'wind', ...round }, /needs angleDeg/],
    [{ kind: 'mud', pts: [[20, 50], [27, 66], [34, 50]] }, /anticlockwise/],
    [{ kind: 'mud', pts: [[20, 50], [34, 50], [27, 54], [27, 66]] }, /convex/],
    [{ kind: 'hill', pts: [[20, 50], [34, 50], [27, 66]] }, /round/],
    [{ kind: 'hill', ...round, h: 4 }, /too steep: at most h = 3\.8/],
    [{ kind: 'hill', ...round, h: -0.8 }, /at least h = -0\.70/],
    [{ kind: 'hill', x: 5, y: 60, r: 8, h: 1.5 }, /between it and "wallL"/],
    [{ kind: 'hill', ...round, h: 3.8 }, null],
    [{ kind: 'hill', ...round, h: -0.7 }, null],
  ].every(([z, re]) => says(z, re)));
  const hill = (x, r) => ({ kind: 'hill', x, y: 60, r, h: 2 });
  const two = (x) => [{ id: 'b', ...hill(x, 7) }];
  check('and that a ball comes to rest above two hills that run into each other', says(hill(20, 8), /come to rest above it and "b": .*at least 15\.0 cm/, two(30)) && says(hill(20, 8), null, two(35)));
  goodAdvice(check, 'zones', [6, 7.3, 8.1, 9.6, 11].flatMap((r) => [[{ kind: 'hill', r, h: 5 }, 'h', 'at most h ='], [{ kind: 'hill', r, h: -2 }, 'h', 'at least h =']]));
  anew(check, { bench }, 'zones', { kind: 'ice', ...round });
  heard(check, part, ['ice', 'belt', 'wind', 'mud', 'hill'].flatMap((kind) => ['enter', 'leave'].map((phase) => ['zone', { kind, phase }])));
  soak(check, { bench, run }, { zones: [...example.zones, { id: 'up', kind: 'wind', x: 12, y: 40, r: 7, angleDeg: 100, force: 320, gust: 0.5 }] });
}
