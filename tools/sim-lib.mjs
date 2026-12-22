// Helpers for headless checks: load a machine folder into a Physics instance and run it.
import { readFile } from 'node:fs/promises';
import { Physics } from '../src/core/physics.js';
import { normalizeLayout, validateLayout } from '../src/machine/normalize.js';
import { MACHINES_DIR } from './machines-lib.mjs';
import { layout as classic } from '../src/table/layout.js';

const json = async (p) => JSON.parse(await readFile(p, 'utf8'));
export async function loadLayout(id) {
  if (id === 'classic') return normalizeLayout(classic);
  const L = normalizeLayout({ ...(await json(`${MACHINES_DIR}${id}/table.json`)), physics: await json(`${MACHINES_DIR}${id}/physics.json`).catch(() => ({})) });
  const err = validateLayout(L);
  if (err.length) throw new Error(`${id}: ${err.join('; ')}`);
  return L;
}
export const run = (ph, secs, fn) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { ph.step(1 / 60); if (fn && fn(i) === false) break; } };
export function world(layout) {
  const log = [];
  let ph = null;
  ph = new Physics(layout, (n, e) => { if (n !== 'impact') log.push({ n, ...e, t: ph?.time }); });
  return { ph, log, count: (n, f = () => true) => log.filter((e) => e.n === n && f(e)).length };
}
