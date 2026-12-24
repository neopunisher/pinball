import { soak } from './captives.mjs';

export const example = { nails: [{ id: 'n', x: 26, y: 74, w: 32, h: 20, leave: [[26, 74, 4]] }, { id: 'fence', pts: [[8, 58], [9.6, 57], [11.2, 56], [12.8, 55]] }] };

/** Lets n balls trickle down a field from `x`, with a little scatter, and says where they come out. */
export function trickle({ bench, run }, field, x, n, seed = 1) {
  const out = [];
  const ways = [];
  const secs = [];
  let nails = 0;
  for (let k = 0; k < n; k++) {
    const w = bench({ nails: [{ id: 'n', ...field }] }, { seed: seed + k });
    const b = w.ph.spawnBall(x + 0.6 * (w.ph.rand() - 0.5), field.y + field.h / 2 + 4, 20 * (w.ph.rand() - 0.5), -30);
    run(w.ph, 20, () => b.y > field.y - field.h / 2 - 2);
    out.push(b.x);
    secs.push(w.ph.time);
    nails += w.ph.parts.get('n').hits;
    ways.push(b.y > field.y - field.h / 2 - 2);
  }
  const mean = out.reduce((s, v) => s + v, 0) / n;
  return { mean, wide: Math.sqrt(out.reduce((s, v) => s + (v - mean) ** 2, 0) / n), secs: secs.reduce((s, v) => s + v, 0) / n, longest: Math.max(...secs), nails: nails / n, stuck: ways.filter(Boolean).length };
}

export default async function nails(check, { bench, run }) {
  const FIELD = { x: 26, y: 70, w: 34, h: 22 };
  const table = (o = {}, seed = 1) => { const w = bench({ nails: [{ id: 'n', ...FIELD, ...o }] }, { seed }); return { ...w, it: w.ph.parts.get('n') }; };
  const told = (w) => w.log.filter((l) => l.n === 'nail');
  {
    const { it } = table();
    const all = it.at;
    const gap = Math.min(...all.flatMap((p, i) => all.slice(0, i).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))));
    check('every nail is as far from the next as asked, and the rows are staggered', gap > 3.89 && all.length > 40 && new Set(all.map((p) => p[0].toFixed(1))).size > 12, `${all.length} nails, ${gap.toFixed(2)} cm`);
    const left = table({ leave: [[26, 70, 6]] }).it.at;
    check('circles are left out', left.length < all.length && left.every(([x, y]) => Math.hypot(x - 26, y - 70) >= 6));
    const w = bench({ nails: [{ id: 'n', x: 26, y: 70, w: 52, h: 30 }], bumpers: [{ id: 'b', x: 20, y: 70, r: 3 }], mills: [{ id: 'm', x: 36, y: 72 }] });
    const near = w.ph.parts.get('n').at;
    check('nails that would hold a ball against a wall or another part are left out', near.length > 40 && near.every(([x, y]) => x > 3.4 && Math.hypot(x - 20, y - 70) > 6.4 && Math.hypot(x - 36, y - 72) > 7), `${near.length} nails`);
  }
  {
    const from = [14, 20, 26, 32, 38].map((x, i) => trickle({ bench, run }, FIELD, x, 60, 1 + 100 * i));
    const say = from.map((f) => `${f.mean.toFixed(1)} ± ${f.wide.toFixed(1)}`).join(', ');
    check('a ball that comes in on one side mostly comes out there, but nobody knows where', from.every((f, i) => f.wide > 1.5 && f.wide < 10 && (!i || f.mean > from[i - 1].mean)) && from[4].mean - from[0].mean > 12, `in at 14, 20, 26, 32, 38: out at ${say}`);
    check('it trickles: it meets many nails, takes its time and always gets through', from.every((f) => f.nails > 4 && f.secs > 1 && f.longest < 9 && !f.stuck), `${from[2].nails.toFixed(0)} nails, ${from[2].secs.toFixed(1)} s, ${Math.max(...from.map((f) => f.longest)).toFixed(1)} s at most`);
    const a = trickle({ bench, run }, FIELD, 26, 5, 7);
    const b = trickle({ bench, run }, FIELD, 26, 5, 7);
    check('the same seed gives the same way', a.mean === b.mean && a.nails === b.nails);
  }
  {
    const w = bench({ nails: [{ id: 'n', pts: [[26, 60]] }] });
    const b = w.ph.spawnBall(26.5, 55, 0, 200);
    let v = 0;
    run(w.ph, 0.1, () => { v = Math.hypot(b.vx, b.vy); });
    const it = w.ph.parts.get('n');
    check('a nail takes a good part of the speed, quivers and pays', v > 40 && v < 120 && it.struck[0] > 0 && told(w).length === 1 && it.el.score.nail(told(w)[0]) === 10, `200 → ${v.toFixed(0)} cm/s`);
    const top = bench({ nails: [{ id: 'n', pts: [[26, 60]] }] });
    const c = top.ph.spawnBall(26, 62);
    run(top.ph, 6);
    check('no ball balances on one', !c.alive || c.y < 50);
  }
  {
    let worst = 9;
    for (let k = 0; k < 20; k++) {
      const w = table({}, k);
      for (let j = 0; j < 3; j++) w.ph.spawnBall(16 + 9 * j, 84, 0, -200);
      run(w.ph, 6);
      const t = told(w).map((e) => e.t);
      for (let i = 1; i < t.length; i++) worst = Math.min(worst, t[i] - t[i - 1]);
    }
    check('it never sounds like a machine gun', worst > 0.075, `${(1000 * worst).toFixed(0)} ms from one to the next at least`);
    const w = table();
    w.ph.setPart('n', false);
    w.ph.spawnBall(26, 84);
    run(w.ph, 5);
    check('switched off the nails stand there but count for nothing', w.it.hits > 3 && !told(w).length);
  }
  const { ph, it } = table();
  const L = ph.layout;
  const bad = [{ y: 3 }, { ...FIELD, gap: 3 }, { ...FIELD, leave: [[1, 2]] }, { ...FIELD, x: 0, w: 1, h: 1 }, { pts: [[3]] }, { pts: [[20, 60], [23, 60]] }, { pts: [[2.4, 60]] }, { pts: [[20, 60], [22, 60], [24, 60], [26, 60]].map(([x, y], i) => [x, y + Math.abs(1.5 - i)]) }];
  const said = bad.map((d) => it.el.check({ id: 'n', ...d }, L));
  check('nails that would hold a ball, or have no place, are refused', said.every((e) => e.length === 1) && !it.el.check({ id: 'n', ...FIELD }, L).length, said.map((e) => e.length).join(' '));
  soak(check, { bench, run }, { nails: [{ id: 'n', x: 26, y: 72, w: 50, h: 34, gap: 3.8 }, { id: 'f', pts: [[14, 46], [15.6, 45], [17.2, 44]] }] }, [26, 72, 18]);
}
