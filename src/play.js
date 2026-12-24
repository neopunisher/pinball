// One machine, loaded from its package and played. main.js picks between this and the arcade room.
import { Bus } from './core/events.js';
import { Lamps } from './core/lamps.js';
import { Physics } from './core/physics.js';
import { Game } from './core/game.js';
import { AudioEngine, selfTest } from './core/audio.js';
import { bindSfx } from './core/sfx.js';
import { PluginManager } from './core/plugins.js';
import { storyPlugin } from './core/story.js';
import { bindControls } from './core/controls.js';
import { View } from './render/view.js';
import { createUI } from './ui.js';
import { loadMachine, machinePlugins } from './machine/load.js';

export async function boot(id) {
  const store = window.localStorage;
  let prefs = {};
  try { prefs = JSON.parse(store.getItem('pinball.prefs') || '{}'); } catch { /* ignore */ }
  const savePrefs = () => store.setItem('pinball.prefs', JSON.stringify(prefs));
  prefs.skins ||= {};
  prefs.lastMachine = id;
  savePrefs();

  const machine = await loadMachine(id);
  const { layout, manifest, rules } = machine;
  const skins = machine.skins;
  const skinById = (sid) => skins.find((s) => s.id === sid) || skins[0];
  document.title = `${manifest.name} · Pinball 3D`;
  document.body.classList.add('playing');

  const bus = new Bus();
  const lamps = new Lamps(layout.lamps);
  const physics = new Physics(layout, (n, e) => bus.emit(n, e));
  const game = new Game({ bus, physics, lamps, layout, storage: store });
  const audio = new AudioEngine();
  if (prefs.volume != null) audio.volume = prefs.volume;
  audio.muted = prefs.muted ?? true; // starts silent until the player turns sound on
  audio.onMute = (m) => {
    prefs.muted = m;
    savePrefs();
    const c = document.getElementById('sound-toggle');
    if (c) c.checked = !m;
  };
  // the machine's own recorded sounds, if it ships any: manifest.sounds = { voiceName: 'sounds/file.wav' }
  for (const [voice, path] of Object.entries(manifest.sounds || {})) if (machine.files.get(path)) audio.loadSample(voice, machine.files.get(path));

  const view = new View(document.getElementById('stage'), { game, physics, lamps, layout, bus });
  view.getImage = machine.image;
  for (const k of ['bloom', 'shadows', 'reflections', 'glass', 'pbr']) if (prefs[k] != null) view.quality[k] = prefs[k];
  if (prefs.texRes) view.quality.texRes = prefs.texRes;
  if (prefs.dpr) view.quality.dpr = prefs.dpr;
  if (prefs.camera && view.cameraModes.has(prefs.camera)) view.camMode = prefs.camera;
  prefs.orbit = Object.assign(view.orbit, prefs.orbit); // one object, so every savePrefs() keeps the current angle

  // plugin switches are remembered per machine (the house table keeps the original key)
  const plugins = new PluginManager({ bus, game, physics, lamps, audio, layout, getView: () => view }, store, id === 'classic' ? 'pinball.plugins' : `pinball.plugins.${id}`);

  function applySkin(sid) {
    const skin = skinById(sid);
    view.setSkin(skin);
    audio.setSkin(skin);
    prefs.skins[id] = skin.id;
    savePrefs();
    bus.emit('skin', { skin });
  }

  const ui = createUI({ view, audio, plugins, game, prefs, savePrefs, applySkin, skins, machine });
  bindSfx({ bus, audio, physics, game, layout });
  bindControls({ game, view, audio, ui, prefs, savePrefs });

  applySkin(prefs.skins[id] || (id === 'classic' ? prefs.skin : null) || skins[0].id);
  view.camSmooth = 100;

  // built-in plugins (every module in ./plugins), minus the ones this machine replaces with its own rules
  const off = new Set(manifest.builtinPlugins?.disable || []);
  const mods = import.meta.glob('./plugins/*.js', { eager: true });
  for (const [path, m] of Object.entries(mods).sort(([a], [b]) => a.localeCompare(b))) {
    if (path.split('/').pop().startsWith('_') || off.has(m.default?.id)) continue;
    plugins.register(m.default);
  }
  if (rules?.story) plugins.register(storyPlugin(rules));
  for (const def of await machinePlugins(machine)) plugins.register({ ...def, fromMachine: true });

  // HUD (DOM)
  const hudScore = document.getElementById('hud-score');
  const hudBall = document.getElementById('hud-ball');
  const hudMsg = document.getElementById('hud-msg');

  function tick(dt) {
    // while a drain replay runs the table holds still: only the picture moves
    if (!view.replay) {
      physics.step(dt);
      game.update(dt);
      bus.emit('frame', { dt, t: game.t });
    }
    view.update(dt);
    const s = game.state;
    hudScore.textContent = s.score.toLocaleString();
    hudBall.textContent = s.mode === 'attract' ? '–' : `${Math.min(s.ball, s.balls)}/${s.balls}`;
    hudMsg.textContent = view.replay ? '' : game.display.current(game.t) || (game.story ? game.story.goal : '') || (s.mode === 'attract' ? 'PRESS ENTER' : '');
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick(dt);
    view.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /** Run the simulation `sec` seconds ahead in 1/60 s ticks (used by automated checks; the tab may be throttled). */
  function advance(sec) {
    for (let i = 0; i < Math.round(sec * 60); i++) tick(1 / 60);
    view.render();
  }

  // handy for debugging / automated checks
  window.__pinball = { advance, bus, game, physics, view, audio, plugins, lamps, layout, machine, ui, applySkin, selfTest: () => selfTest(AudioEngine), verify: () => import('./dev/verify.js').then((m) => m.run(window.__pinball)) };
}
