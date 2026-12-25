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
import { store, recall } from './core/store.js';
import { View } from './render/view.js';
import { createUI } from './ui.js';
import { loadMachine, machinePlugins } from './machine/load.js';
import { stat } from './stats.js';

export async function boot(id) {
  const prefs = recall('pinball.prefs', {});
  const savePrefs = () => store.setItem('pinball.prefs', JSON.stringify(prefs));
  prefs.skins ||= {};
  prefs.lastMachine = id;
  savePrefs();

  const machine = await loadMachine(id);
  const { layout, manifest, rules } = machine;
  const skins = machine.skins;
  const skinById = (sid) => skins.find((s) => s.id === sid) || skins[0];
  document.title = `${manifest.name} · Pinball 3D`;

  const bus = new Bus();
  const lamps = new Lamps(layout.lamps);
  const physics = new Physics(layout, (n, e) => bus.emit(n, e));
  const game = new Game({ bus, physics, lamps, layout, storage: store });
  // What the site counts: games, balls lost, restarts, and how each game ended
  const facts = { game: 'pinball', level: id, mode: rules?.story ? 'story' : 'classic' };
  let run = null; // the game being played: { at, players, ball, score, lost }
  const over = (end) => {
    if (!run) return;
    const { at, players, score, lost } = run;
    run = null;
    stat('game_over', { ...facts, end, players, score, balls_lost: lost, secs: Math.round((Date.now() - at) / 1000) });
  };
  bus.on('game:start', () => {
    if (run) { stat('game_reset', { ...facts, ball: run.ball }); over('restart'); } // "new game" from the menu in the middle of one
    run = { at: Date.now(), players: game.players.length, ball: 1, score: 0, lost: 0 };
    stat('game_start', { ...facts, players: run.players });
  }, 'stats');
  bus.on('player:joined', ({ players }) => { if (run) run.players = players; }, 'stats');
  bus.on('score', () => { if (run) run.score = game.state.score; }, 'stats');
  bus.on('ball:ready', () => { if (run) run.ball = game.state.ball; }, 'stats');
  bus.on('ball:end', () => { if (run) { run.lost++; stat('game_fail', { ...facts, ball: game.state.ball }); } }, 'stats');
  bus.on('game:over', ({ score }) => { if (run) run.score = score; over('over'); }, 'stats');
  addEventListener('pagehide', () => over('quit'));

  const audio = new AudioEngine();
  if (prefs.volume != null) audio.volume = prefs.volume;
  if (prefs.music != null) audio.musicVolume = prefs.music;
  audio.muted = prefs.muted ?? true; // starts silent until the player turns sound on
  // the machine's own recorded sounds, if it ships any: manifest.sounds = { voiceName: 'sounds/file.wav' }
  for (const [voice, path] of Object.entries(manifest.sounds || {})) if (machine.files.get(path)) audio.loadSample(voice, machine.files.get(path));

  const view = new View(document.getElementById('stage'), { game, physics, lamps, layout, bus });
  view.getImage = machine.image;
  view.rules = rules; // what they turn balls into, see render/ball.js
  for (const k of ['bloom', 'shadows', 'reflections', 'glass', 'smooth', 'pbr']) if (prefs[k] != null) view.quality[k] = prefs[k];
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
    if (ui.still) view.update(0); // put the new parts where the game has them, because nothing else will while it stands still
  }

  const ui = createUI({ view, audio, plugins, game, prefs, savePrefs, applySkin, skins, machine });
  bindSfx({ bus, audio, physics, game, layout });
  // What the player presses counts from the moment it was pressed, not from the next picture: at 60 Hz that would be up to
  // 17 ms off, which is a lane or two at the far end of a flipper shot.
  const presses = [];
  const controls = bindControls({ game, view, audio, ui, prefs, savePrefs, press: (e, act) => presses.push({ t: e?.timeStamp || performance.now(), act }) });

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

  /** One picture's worth of play. `from`: when it begins, on the clock of the browser's events. */
  function tick(dt, from = 0) {
    let done = 0;
    for (const p of presses.splice(0)) {
      const at = Math.max(done, Math.min(dt, (p.t - from) / 1000));
      if (!view.replay) physics.step(at - done);
      done = at;
      p.act();
    }
    // while a drain replay runs the table holds still: only the picture moves
    if (!view.replay) {
      physics.step(dt - done);
      bus.emit('frame', { dt, t: game.t });
    }
    view.update(dt);
  }
  function draw() {
    ui.paint();
    if (!ui.waits) view.render();
  }

  let last = 0;
  function frame(now) {
    const dt = last ? Math.min(0.3, (now - last) / 1000) : 0;
    last = now;
    controls.poll(dt);
    if (ui.still) view.updateCamera(dt); else tick(dt, now - dt * 1000);
    draw();
    requestAnimationFrame(frame);
  }

  /** Run the simulation `sec` seconds ahead in 1/60 s ticks, also while it stands still for the player (used by automated checks; the tab may be throttled). */
  function advance(sec) {
    for (let i = 0; i < Math.round(sec * 60); i++) tick(1 / 60);
    draw();
  }

  // the first picture takes a moment: only then is there something to play with
  tick(1 / 60);
  await view.warm();
  draw();
  document.body.classList.add('playing');
  requestAnimationFrame(frame);
  ui.greet();

  // handy for debugging / automated checks
  window.__pinball = { advance, tick, bus, game, physics, view, audio, plugins, lamps, layout, machine, ui, controls, applySkin, selfTest: () => selfTest(AudioEngine), verify: () => import('./dev/verify.js').then((m) => m.run(window.__pinball)) };
}
