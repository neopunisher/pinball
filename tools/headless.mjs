// A whole machine without a picture or sound, from parts that are already at hand. Nothing in this file asks the computer
// for a file, so it also runs where there is no Node: in the JavaScript of another browser, to see that a game written
// down is the same game there (tools/elsewhere.mjs). sim-lib.mjs reads the parts from the disk and calls this.
import '../src/core/sums.js'; // sums that come out the same everywhere: before anything here is worked out
import { Physics } from '../src/core/physics.js';
import { Bus } from '../src/core/events.js';
import { Lamps } from '../src/core/lamps.js';
import { Game } from '../src/core/game.js';
import { PluginManager } from '../src/core/plugins.js';
import { storyPlugin } from '../src/core/story.js';
import { tablePrint } from '../src/machine/print.js';

/**
 * m: { layout, manifest, rules, plugins } as machineFromFiles() gives it.
 * builtins: every plugin of src/plugins, in the order of their file names; own: the machine's own, in the order of its files.
 * The fx-* plugins, which only draw, are left out. tape: the machine writes its games down and can play one again.
 */
export function wire(id, m, { seed = 1, storage = null, tape = false, builtins = [], own = [] } = {}) {
  const bus = new Bus();
  const lamps = new Lamps(m.layout.lamps);
  const physics = new Physics(m.layout, (n, e) => bus.emit(n, e), { seed });
  const game = new Game({ bus, physics, lamps, layout: m.layout, storage, tape: tape ? { machine: id, table: tablePrint(m) } : null });
  const sounds = [];
  const voices = new Map(); // what the plugins bring along
  const audio = { play: (name) => { sounds.push(name); }, define: (name, voice) => { voices.set(name, voice); }, removeOwner() {}, music: { want() {} } };
  const plugins = new PluginManager({ bus, game, physics, lamps, audio, layout: m.layout, getView: () => null }, null);
  const off = new Set(m.manifest.builtinPlugins?.disable || []);
  for (const def of builtins) if (!off.has(def.id) && !def.id.startsWith('fx-')) plugins.register(def);
  if (m.rules?.story) plugins.register(storyPlugin(m.rules));
  for (const def of own) plugins.register(def);
  /** Run `sec` seconds in 1/60 s frames; fn(i) can stop it early by returning false. */
  const tick = (sec, fn) => {
    for (let i = 0; i < Math.round(sec * 60); i++) {
      physics.step(1 / 60);
      lamps.update(game.t);
      bus.emit('frame', { dt: 1 / 60, t: game.t });
      if (fn && fn(i) === false) return;
    }
  };
  /** One picture's worth, as the browser runs it: `us` microseconds of play, and then the picture. */
  const frame = (us = 16667) => { game.step(us / 1e6); game.frame(); };
  return { id, layout: m.layout, rules: m.rules, manifest: m.manifest, bus, lamps, physics, game, plugins, sounds, voices, tick, frame };
}
