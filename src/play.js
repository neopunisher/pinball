// One machine, loaded from its package and played. main.js picks between this and the arcade room.
import { Bus } from './core/events.js';
import { Lamps } from './core/lamps.js';
import { Physics } from './core/physics.js';
import { Game } from './core/game.js';
import { AudioEngine, selfTest } from './core/audio.js';
import { Takes, wanted } from './core/takes.js';
import sounds from './sounds/index.js';
import { bindSfx } from './core/sfx.js';
import { PluginManager } from './core/plugins.js';
import { storyPlugin } from './core/story.js';
import { bindControls } from './core/controls.js';
import { store, recall } from './core/store.js';
import { hire, settled } from './render/crew.js';
import { fetchNeeds, needsOf } from './render/needs.js';
import { View } from './render/view.js';
import { createUI } from './ui.js';
import { loadMachine, machinePlugins } from './machine/load.js';
import { tablePrint } from './machine/print.js';
import { Playback, flaws } from './core/tape.js';
import { scoreDesk } from './scores.js';
import { follow, trackSvg } from './core/track.js';
import { glitchTape } from './glitch.js';
import { letDraw, reach } from './loading.js';
import { Meter } from './render/meter.js';
import { flush, stat } from './stats.js';

const DRAFT_EVERY = 120; // ms of building between two pictures of the table as far as it is: each takes about 10 ms to draw, and then up to one picture's time until the screen has it

export async function boot(id) {
  const began = performance.now(); // since the page was asked for: so long the game itself took to arrive
  const prefs = recall('pinball.prefs', {});
  const savePrefs = () => store.setItem('pinball.prefs', JSON.stringify(prefs));
  prefs.skins ||= {};
  prefs.lastMachine = id;
  savePrefs();

  hire(); // they are here by the time the machine is
  reach(0.4, 0.55);
  const machine = await loadMachine(id);
  await fetchNeeds(needsOf(machine)); // on the site they are on their way since the page began, see main.js
  const fetched = performance.now();
  const { layout, manifest, rules } = machine;
  reach(0.55, 0.85, 'Building the table…');
  await letDraw();
  const skins = machine.skins;
  const skinById = (sid) => skins.find((s) => s.id === sid) || skins[0];
  document.title = `${manifest.name} · Pinball 3D`;

  const bus = new Bus();
  const lamps = new Lamps(layout.lamps);
  const physics = new Physics(layout, (n, e) => bus.emit(n, e));
  // every game is written down as it is played (core/tape.js): game.last is the one before this, to watch again or to keep
  const table = tablePrint(machine);
  const game = new Game({ bus, physics, lamps, layout, storage: store, tape: { machine: id, table } });
  // where the site has a score server, a game gets its dice from there and its tape goes back there (scores.js); asked
  // like this, a site without one is built without any of it
  const desk = import.meta.env.VITE_SCORES ? scoreDesk({ id, table, game, bus, say: (text, ms) => ui.toast(text, ms) }) : null;
  let show = null; // a tape that is being played: { play: the Playback, owed: seconds of it the screen has not had yet }
  let kept = null; // the last game the player played here
  let ways = null; // and where its balls went (core/track.js)
  const hist = follow({ game, physics, bus });
  bus.on('taped', (e) => { if (!game.deaf) { kept = e.game; ways = hist.track(); } }, 'tape');
  /** The last game from above, the way of every ball drawn on the playfield: an SVG, or null if there is none. */
  const waysPicture = () => {
    if (!ways?.balls.length) return null;
    const path = view.skin?.playfield?.art;
    const bytes = path && machine.files.get(path);
    let art = null;
    if (bytes) {
      let text = '';
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const kind = path.split('.').pop().toLowerCase();
      art = `data:image/${{ svg: 'svg+xml', jpg: 'jpeg' }[kind] || kind};base64,${btoa(text)}`;
    }
    return trackSvg(ways, layout, { art });
  };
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
    if (game.deaf) return; // a game from a tape is nobody's game
    if (run) { stat('game_reset', { ...facts, ball: run.ball }); over('restart'); } // "new game" from the menu in the middle of one
    run = { at: Date.now(), players: game.players.length, ball: 1, score: 0, lost: 0 };
    stat('game_start', { ...facts, players: run.players });
  }, 'stats');
  bus.on('player:joined', ({ players }) => { if (run) run.players = players; }, 'stats');
  bus.on('score', () => { if (run) run.score = game.state.score; }, 'stats');
  bus.on('ball:ready', () => { if (run) run.ball = game.state.ball; }, 'stats');
  bus.on('ball:end', () => { if (run) { run.lost++; stat('game_fail', { ...facts, ball: game.state.ball }); } }, 'stats');
  bus.on('game:over', ({ score }) => { if (run) run.score = score; over('over'); }, 'stats');
  window.addEventListener('pagehide', () => over('quit'));

  const audio = new AudioEngine();
  if (prefs.volume != null) audio.volume = prefs.volume;
  if (prefs.music != null) audio.musicVolume = prefs.music;
  audio.muted = prefs.muted ?? true; // starts silent until the player turns sound on
  // the engine's recorded sounds, those this table can make: fetched when the sound is on
  audio.takes = new Takes(Object.fromEntries(Object.entries(sounds).filter(([file]) => wanted(layout)(file))));
  audio.recorded = prefs.recorded ?? true;
  // the machine's own recorded sounds, if it ships any: manifest.sounds = { voiceName: 'sounds/file.wav' }
  for (const [voice, path] of Object.entries(manifest.sounds || {})) if (machine.files.get(path)) audio.loadSample(voice, machine.files.get(path));

  // ?tier=low: as a slow phone would draw it, to try that on a fast computer
  const view = new View(document.getElementById('stage'), { game, physics, lamps, layout, bus, tier: new URLSearchParams(location.search).get('tier') || prefs.detail });
  view.getImage = machine.image;
  view.rules = rules; // what they turn balls into, see render/ball.js
  /** What the player has set in the menu goes over what the device is given by itself. */
  view.own = () => {
    for (const k of ['bloom', 'shadows', 'reflections', 'glass', 'smooth', 'pbr']) if (prefs[k] != null) view.quality[k] = prefs[k];
    if (prefs.texRes) view.quality.texRes = prefs.texRes;
    // a device that could not keep up the last time begins where it ended then
    if (prefs.dpr) { view.quality.dpr = prefs.dpr; view.pacing = null; } else view.govern(prefs.pace?.tier === view.tier.name ? prefs.pace.step : 0);
  };
  view.own();
  bus.on('pace', ({ step }) => { prefs.pace = { tier: view.tier.name, step }; savePrefs(); }, 'prefs');
  if (prefs.camera && view.cameraModes.has(prefs.camera)) view.camMode = prefs.camera;
  prefs.orbit = Object.assign(view.orbit, prefs.orbit); // one object, so every savePrefs() keeps the current angle

  // How well this device keeps up with this table (render/meter.js): frame() counts the pictures of a table that moves, and
  // the site is told after every game and when the player goes away.
  const meter = new Meter();
  /** Tell the site how the pictures came since it was last told. least: seconds of them there must be, or it waits for more. */
  const tell = (least) => {
    const seen = meter.report(least);
    if (!seen) return null;
    meter.clear();
    const said = { ...facts, non_interaction: true, ...seen, ...view.about() }; // nothing the player did: the site counts no click for it
    stat('game_perf', said);
    return said;
  };
  bus.on('game:over', () => tell(), 'stats');
  const away = () => { tell(); meter.skip(); flush(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  window.addEventListener('pagehide', away);

  // plugin switches are remembered per machine (the house table keeps the original key)
  const plugins = new PluginManager({ bus, game, physics, lamps, audio, layout, getView: () => view }, store, id === 'classic' ? 'pinball.plugins' : `pinball.plugins.${id}`);

  // The first time the table is built in front of whoever is looking: every few parts a picture of what there is so far
  // (see view.draft()). Not for a page that is out of sight, or one that slides in when it is done (see way.js). Nothing
  // listens to the player yet: a half-built table has nothing to press.
  const skin = skinById(prefs.skins[id] || (id === 'classic' ? prefs.skin : null) || skins[0].id);
  const watched = !document.hidden && !document.body.classList.contains('comes');
  let drawn = performance.now();
  for (const steps = view.skinSteps(skin, watched); ;) {
    const { value: far, done } = steps.next();
    if (done) break;
    if (!watched || (far < 1 && performance.now() - drawn < DRAFT_EVERY)) continue; // the whole table is always shown: it stands there while its shaders are made
    document.body.classList.add('watched');
    reach(0.55 + 0.3 * far, 0.85);
    view.draft();
    await letDraw();
    drawn = performance.now();
  }
  const built = performance.now();

  /** The table is built in this skin: tell everybody else. */
  function dressed(skin) {
    audio.setSkin(skin);
    prefs.skins[id] = skin.id;
    savePrefs();
    bus.emit('skin', { skin });
    if (ui.still) view.update(0); // put the new parts where the game has them, because nothing else will while it stands still
  }
  function applySkin(sid) {
    const skin = skinById(sid);
    view.setSkin(skin);
    dressed(skin);
  }

  const ui = createUI({ view, audio, plugins, game, prefs, savePrefs, applySkin, skins, machine, tapes: { get last() { return kept; }, get playing() { return !!show; }, watch, stop: stopWatching, picture: waysPicture, glitch: () => glitchTape({ game, physics }, { kept, build: import.meta.env.VITE_GAME }), counted: (tape) => desk?.verdict(tape) ?? null } });
  bindSfx({ bus, audio, physics, game, layout });
  // What the player presses counts from the moment it was pressed, not from the next picture: at 60 Hz that would be up to
  // 17 ms off, which is a lane or two at the far end of a flipper shot.
  const presses = [];
  const controls = bindControls({ game, view, audio, ui, prefs, savePrefs, press: (e, act) => presses.push({ t: e?.timeStamp || performance.now(), act }) });
  dressed(view.skin);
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

  /**
   * One picture's worth of play. `from`: when it begins, on the clock of the browser's events.
   * The table is given its time in whole microseconds, so that a game written down is a row of small whole numbers.
   */
  function tick(dt, from = 0) {
    if (show) { watchOn(dt); return; }
    const all = Math.round(dt * 1e6);
    let done = 0;
    for (const p of presses.splice(0)) {
      const at = Math.max(done, Math.min(all, Math.round((p.t - from) * 1000)));
      if (!view.replay) game.step((at - done) / 1e6);
      done = at;
      p.act();
    }
    // while a drain replay runs the table holds still: only the picture moves
    if (!view.replay) {
      game.step((all - done) / 1e6);
      game.frame();
    }
    view.update(dt);
  }

  // ---- a game from a tape -----------------------------------------------------
  /** Play this game again, here and now, for whoever wants to watch. Throws what is wrong with it. Any other game ends. */
  function watch(tape) {
    const bad = flaws(tape);
    if (!bad.length && tape.machine !== id) bad.push(`it was played on "${tape.machine}", and this is "${id}"`);
    if (bad.length) throw new Error(bad.join('; '));
    stopWatching();
    game.endEntry(); // initials that were being entered are kept as they stand
    if (run) over('restart');
    view.stopReplay();
    presses.length = 0;
    game.state.mode = 'attract';
    const play = new Playback({ game, physics, plugins }, tape);
    show = { play, owed: 0, begun: false };
    play.begin();
    show.begun = true;
    bus.emit('watch', { on: true, tape });
    return play;
  }
  /** → what came of it, if a tape was being played. anew: because another game begins this moment */
  function stopWatching(anew = false) {
    if (!show) return null;
    const { play } = show;
    show = null;
    const said = play.verdict();
    if (!anew && !/over|attract/.test(game.state.mode)) { // the tape ends before its game does: nobody plays on from there
      for (const b of [...physics.balls]) physics.removeBall(b);
      game.cut('quit'); // before the machine listens again: half a game from a tape is not the player's last game
      game.state.mode = 'attract';
    }
    play.end();
    if (!anew) plugins.mine();
    bus.emit('watch', { on: false, ...said });
    ui.toast(said.ok ? `That was the tape: ${said.scores ? said.scores.map((n) => n.toLocaleString()).join(' · ') : said.score.toLocaleString()}` : 'The tape was stopped', 4000);
    return said;
  }
  /** The tape runs at the speed at which it was played, whatever the speed of this screen. */
  function watchOn(dt) {
    presses.length = 0;
    const { play } = show;
    if (!view.replay) {
      show.owed += dt;
      while (show && show.owed > 0 && !view.replay) {
        const ran = play.frame();
        if (ran == null) { stopWatching(); break; }
        show.owed -= ran;
      }
    }
    view.update(dt);
  }
  // a new game by the player's own hand ends a tape that is being played
  bus.on('power', ({ on }) => { if (!on && show?.begun) stopWatching(true); }, 'watch');
  function draw() {
    ui.paint();
    if (!ui.waits) view.render();
  }

  let last = 0;
  function frame(now) {
    const gap = last ? (now - last) / 1000 : 0; // as long as the screen showed the picture before this one
    const dt = Math.min(0.3, gap);
    last = now;
    controls.poll(dt);
    if (ui.still) {
      view.updateCamera(dt);
      draw();
      meter.skip();
    } else {
      const t0 = performance.now();
      tick(dt, now - dt * 1000);
      const t1 = performance.now();
      draw();
      const { calls, triangles } = view.renderer.info.render;
      meter.frame(gap, t1 - t0, performance.now() - t1, calls, triangles);
    }
    requestAnimationFrame(frame);
  }

  /** Run the simulation `sec` seconds ahead in 1/60 s ticks, also while it stands still for the player (used by automated checks; the tab may be throttled). */
  function advance(sec) {
    for (let i = 0; i < Math.round(sec * 60); i++) tick(1 / 60);
    draw();
  }

  // the first picture takes a moment: only then is there something to play with
  reach(0.85, 0.98, 'Switching on…');
  tick(1 / 60);
  const warm = view.warm(); // the graphics card makes the shaders while the page helps with the last surfaces
  await settled();
  await warm;
  reach(1);
  draw();
  document.body.classList.add('playing');
  requestAnimationFrame(frame);
  ui.greet();
  // how long it took until there was a table to play: not for a page that nobody looks at, which is built when the browser gets round to it
  const ready = performance.now();
  if (!document.hidden) stat('game_load', { ...facts, non_interaction: true, ms: Math.round(ready), page_ms: Math.round(began), fetch_ms: Math.round(fetched - began), build_ms: Math.round(built - fetched), start_ms: Math.round(ready - built), tier: view.tier.name, touch: view.host.coarse });

  // handy for debugging / automated checks
  window.__pinball = { advance, tick, watch, stopWatching, get watching() { return show?.play || null; }, get tape() { return kept; }, get track() { return ways; }, scores: desk, bus, game, physics, view, audio, plugins, lamps, layout, machine, ui, controls, applySkin, sounds, meter, tell, selfTest: (takes) => selfTest(AudioEngine, takes), verify: () => import('./dev/verify.js').then((m) => m.run(window.__pinball)) };
}
