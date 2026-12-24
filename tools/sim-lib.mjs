// Helpers for headless checks and play tests: load a table into a Physics instance and run it.
import { readFile, readdir } from 'node:fs/promises';
import { Physics, seeded } from '../src/core/physics.js';
import { Bus } from '../src/core/events.js';
import { Lamps } from '../src/core/lamps.js';
import { Game } from '../src/core/game.js';
import { PluginManager } from '../src/core/plugins.js';
import { storyPlugin } from '../src/core/story.js';
import { normalizeLayout, validateLayout } from '../src/machine/normalize.js';
import { machineFromFiles } from '../src/machine/machine.js';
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
 */
export async function headlessGame(id, { seed = 1, storage = null, change = null } = {}) {
  Math.random = seeded(seed * 31 + 7); // plugins roll their dice with it
  const files = id === 'classic' ? null : await readMachineDir(id);
  const m = files ? machineFromFiles(files) : { layout: await loadLayout('classic'), manifest: {}, rules: null };
  change?.(m);
  const bus = new Bus();
  const lamps = new Lamps(m.layout.lamps);
  const physics = new Physics(m.layout, (n, e) => bus.emit(n, e), { seed });
  const game = new Game({ bus, physics, lamps, layout: m.layout, storage });
  const sounds = [];
  const voices = new Map(); // what the plugins bring along
  const audio = { play: (name) => { sounds.push(name); }, define: (name, voice) => { voices.set(name, voice); }, removeOwner() {}, music: { want() {} } };
  const plugins = new PluginManager({ bus, game, physics, lamps, audio, layout: m.layout, getView: () => null }, null);
  const off = new Set(m.manifest.builtinPlugins?.disable || []);
  for (const def of await builtinPlugins()) if (!off.has(def.id) && !def.id.startsWith('fx-')) plugins.register(def);
  if (m.rules?.story) plugins.register(storyPlugin(m.rules));
  if (files) for (const p of files.keys()) if (/^plugins\/.*\.js$/.test(p)) plugins.register((await import(new URL(`../machines/${id}/${p}`, import.meta.url))).default);
  /** Run `sec` seconds in 1/60 s frames; fn(i) can stop it early by returning false. */
  const tick = (sec, fn) => {
    for (let i = 0; i < Math.round(sec * 60); i++) {
      physics.step(1 / 60);
      lamps.update(game.t);
      bus.emit('frame', { dt: 1 / 60, t: game.t });
      if (fn && fn(i) === false) return;
    }
  };
  return { id, layout: m.layout, rules: m.rules, manifest: m.manifest, bus, lamps, physics, game, plugins, sounds, voices, tick };
}
