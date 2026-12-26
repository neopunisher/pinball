// Helpers for headless checks and play tests: load a table into a Physics instance and run it.
import '../src/core/sums.js'; // sums that come out the same everywhere: before anything here is worked out
import { readFile, readdir } from 'node:fs/promises';
import { Physics, seeded } from '../src/core/physics.js';
import { normalizeLayout, validateLayout } from '../src/machine/normalize.js';
import { machineFromFiles } from '../src/machine/machine.js';
import { wire } from './headless.mjs';
import { MACHINES_DIR, readMachineDir } from './machines-lib.mjs';
import { layout as classic } from '../src/table/layout.js';
import { bench } from '../src/table/bench.js';

const json = async (p) => JSON.parse(await readFile(p, 'utf8'));
const good = (id, L) => {
  const err = validateLayout(L);
  if (err.length) throw new Error(`${id}: ${err.join('; ')}`);
  return L;
};
export async function loadLayout(id) {
  if (id === 'classic') return good(id, normalizeLayout(classic));
  return good(id, normalizeLayout({ ...(await json(`${MACHINES_DIR}${id}/table.json`)), physics: await json(`${MACHINES_DIR}${id}/physics.json`).catch(() => ({})) }));
}
/** The bare table with the parts under test on it, e.g. benchLayout({ discs: [{ id: 'd', x: 26, y: 60, r: 8 }] }). */
export const benchLayout = (parts) => good('bench', normalizeLayout(bench(parts)));

export const run = (ph, secs, fn) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { ph.step(1 / 60); if (fn && fn(i) === false) break; } };
/** A running table and a log of everything that happens on it. The same `seed` gives the same run. */
export function world(layout, { seed = 1 } = {}) {
  const log = [];
  let ph = null;
  ph = new Physics(layout, (n, e) => { if (n !== 'impact') log.push({ n, ...e, t: ph?.time }); }, { seed });
  return { ph, log, count: (n, f = () => true) => log.filter((e) => e.n === n && f(e)).length };
}

/** Every module in src/plugins, as the browser would load them. */
async function builtinPlugins() {
  const dir = new URL('../src/plugins/', import.meta.url);
  const names = (await readdir(dir)).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort();
  return Promise.all(names.map(async (f) => (await import(new URL(f, dir))).default));
}

/**
 * A whole machine without a picture or sound: physics, lamps, rules, story and plugins, wired as in play.js.
 * tick(sec) runs it. The fx-* plugins, which only draw, are left out. The same seed plays the same game.
 * change(machine) can alter its layout and rules before it is built, to try something out.
 * tape: it writes its games down and can play one again (src/core/tape.js): then run it with frame(), not with tick().
 */
export async function headlessGame(id, { seed = 1, storage = null, change = null, tape = false } = {}) {
  Math.random = seeded(seed * 31 + 7); // what still rolls with it is the same from run to run
  const files = id === 'classic' ? null : await readMachineDir(id);
  const m = files ? machineFromFiles(files) : { layout: await loadLayout('classic'), manifest: {}, rules: null };
  change?.(m);
  const own = [];
  if (files) for (const p of files.keys()) if (/^plugins\/.*\.js$/.test(p)) own.push((await import(new URL(`../machines/${id}/${p}`, import.meta.url))).default);
  return wire(id, m, { seed, storage, tape, builtins: await builtinPlugins(), own });
}
