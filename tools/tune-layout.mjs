// Plays many balls with a simple flipper bot and reports how the table plays:
// which elements get hit, where balls drain, ball time, and dead zones (heatmap).
// Run: node tools/tune-layout.mjs [balls=150]
import { Physics } from '../src/core/physics.js';
import { layout } from '../src/table/layout.js';

const N = +process.argv[2] || 150;
const hits = {};
const drains = { outL: 0, outR: 0, center: 0, stuck: 0 };
const times = [];
const grid = {};
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

for (let g = 0; g < N; g++) {
  const ph = new Physics(layout, (n, e) => {
    const k = n === 'impact' ? null : n + ':' + (e.id || e.def?.id || '');
    if (k && ['bumper', 'sling', 'standup', 'drop', 'rollover', 'kicker', 'ramp', 'spinner'].includes(n)) hits[k] = (hits[k] || 0) + 1;
  });
  const b = ph.serve();
  for (let i = 0; i < 60; i++) ph.step(1 / 60);
  ph.plungerPull(true);
  const pull = 0.85 + rnd() * 0.15;
  for (let i = 0; i < Math.round(pull * 0.9 * 60); i++) ph.step(1 / 60);
  ph.plungerPull(false);
  let t = 0;
  let nearL = 0, nearR = 0, lastSaucer = -9;
  while (b.alive && t < 90) {
    ph.step(1 / 60);
    t += 1 / 60;
    // bot: flip when a falling ball is over the flipper and close
    for (const f of ph.flippers) {
      const d = f.def;
      const dx = (b.x - d.x) * d.dir;
      const near = b.y < d.y + 7 && b.y > d.y - 1 && dx > 0 && dx < d.len + 1.5 && b.vy < 20;
      if (near && !f.pressed && rnd() < 0.5) { ph.setFlipper(d.key, true); f.hold = t + 0.25; }
      if (f.pressed && t > f.hold) ph.setFlipper(d.key, false);
    }
    if (b.held) continue;
    if (Math.round(t * 60) % 6 === 0) { const k = Math.floor(b.x / 4) + ',' + Math.floor(b.y / 4); grid[k] = (grid[k] || 0) + 1; }
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 0.3 && !b.ride && t > 3 && b.y > 5) { nearL++; if (nearL > 120) break; } else nearL = 0;
  }
  if (b.alive) { drains.stuck++; console.log('alive at', b.x.toFixed(1), b.y.toFixed(1), 'speed', Math.hypot(b.vx, b.vy).toFixed(1), 'ride', !!b.ride, 'held', !!b.held); }
  else if (b.x < 3.2) drains.outL++;
  else if (b.x > 48.8) drains.outR++;
  else drains.center++;
  times.push(t);
}
times.sort((a, b) => a - b);
const med = times[Math.floor(times.length / 2)];
console.log(`balls=${N}  median life ${med.toFixed(1)}s  mean ${(times.reduce((a, b) => a + b, 0) / N).toFixed(1)}s  p10 ${times[Math.floor(N * 0.1)].toFixed(1)}s`);
console.log('drains', JSON.stringify(drains));
const keys = Object.keys(hits).sort();
console.log('hits per ball:'); for (const k of keys) console.log('  ' + k.padEnd(18) + (hits[k] / N).toFixed(2));
const never = [...layout.bumpers, ...layout.standups, ...layout.drops, ...layout.rollovers, ...layout.kickers, ...layout.ramps, ...layout.spinners, ...layout.slings].map((e) => e.id).filter((id) => !keys.some((k) => k.endsWith(':' + id)));
console.log('never hit:', never.join(', ') || 'none');
console.log('heatmap (rows = top→bottom, 4cm cells, time share %):');
const tot = Object.values(grid).reduce((a, b) => a + b, 0);
for (let gy = 26; gy >= 0; gy--) {
  let row = '';
  for (let gx = 0; gx < 14; gx++) { const v = (grid[gx + ',' + gy] || 0) / tot * 100; row += v < 0.05 ? ' .  ' : v.toFixed(1).padStart(3) + ' '; }
  console.log(String(gy * 4).padStart(3) + ' ' + row);
}
