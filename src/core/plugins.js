// Plugin host. A plugin is a plain object:
//
//   export default {
//     id: 'my-plugin', name: 'My Plugin', description: '...', kind: 'feature' | 'animation',
//     default: true,                       // enabled on first run
//     settings: [{ key, label, type: 'range'|'bool'|'select', min, max, step, default, options }],
//     setup(api) { ...; return () => teardown(); },
//   }
//
// Everything a plugin registers through `api` (event handlers, sounds, meshes,
// per-frame callbacks, timers) is tracked and removed again when it is disabled.

import './sums.js'; // sums that come out the same everywhere: before anything here is worked out
import * as THREE from 'three';

export class PluginManager {
  constructor(ctx, storage, key = 'pinball.plugins') {
    this.ctx = ctx; // { bus, game, physics, lamps, audio, layout, getView }
    this.storage = storage;
    this.key = key; // where the on/off switches and settings are remembered
    this.defs = new Map();
    this.live = new Map();
    this.cfg = this.load();
    this.listeners = new Set();
    this.off = []; // the plugins that ran when the machine was switched off
    this.own = null; // the player's own switches, while those of a tape are in use: { cfg, on }
    this.waste = null; // while the machine is off: what is to be thrown away once it is on again, see powerOff
    ctx.bus.on('power', (e) => (e.on ? this.powerOn(e) : this.powerOff()), 'plugins');
  }

  // ---- a game that is written down (core/tape.js) ---------------------------
  // Before each such game the machine is switched off and on: every plugin takes down what it has set up and sets it up
  // anew, so that none of them knows anything from the game before. A plugin keeps what it knows inside setup().
  powerOff() {
    // What the plugins have made for the picture is thrown away only when what they make anew has its shaders (powerOn):
    // those are the same ones, and the graphics card would make them again in the middle of the first picture of the game.
    this.waste = [];
    this.off = [...this.live.keys()];
    for (const id of this.off) {
      const rec = this.live.get(id);
      this.live.delete(id);
      this.disposeRec(id, rec);
    }
  }
  /**
   * e.plugins: { id: { on, settings } } from a tape that is played again. Then those run, set as they were then, and the
   * player's own switches come back with the next game. e.plugins is filled in with what runs now, e.missing with what the
   * tape asks for and this machine does not have, e.unfit with settings that no player could have made.
   */
  powerOn(e) {
    let on = new Set(this.off);
    if (this.own) { ({ cfg: this.cfg, on } = this.own); this.own = null; }
    if (e.plugins) {
      this.own = { cfg: this.cfg, on };
      const cfg = Object.create(null);
      for (const [id, def] of this.defs) {
        const given = Object.hasOwn(e.plugins, id) ? e.plugins[id] : null;
        const settings = Object.fromEntries((def.settings || []).map((s) => [s.key, s.default]));
        for (const [key, value] of Object.entries(given?.on && given.settings ? given.settings : {})) {
          if (this.fits(id, key, value)) settings[key] = value; else (e.unfit ||= []).push(`${id} ${key} ${JSON.stringify(value)}`);
        }
        cfg[id] = { enabled: !!given?.on, settings };
      }
      this.cfg = cfg;
      on = new Set(Object.keys(cfg).filter((id) => cfg[id].enabled));
      e.missing = Object.keys(e.plugins).filter((id) => e.plugins[id]?.on && !this.defs.has(id) && !id.startsWith('fx-')); // what only draws changes no game
    }
    for (const id of this.defs.keys()) if (on.has(id)) this.turnOn(id);
    const waste = this.waste;
    this.waste = null;
    if (waste?.length) {
      this.ctx.getView?.()?.warm?.();
      for (const fn of waste) fn();
    }
    e.plugins = Object.fromEntries([...this.defs.keys()].map((id) => [id, { on: this.live.has(id), settings: { ...this.cfg[id]?.settings } }]));
    this.changed();
  }
  /** The tape is over: the player's own switches again, at once. */
  mine() {
    if (!this.own) return;
    this.powerOff();
    this.powerOn({});
  }
  /** Can this setting of this plugin be that? What a tape says is not taken on trust. */
  fits(id, key, value) {
    const s = this.defs.get(id)?.settings?.find((x) => x.key === key);
    if (!s) return false;
    if (s.type === 'bool') return typeof value === 'boolean';
    if (s.type === 'select') return s.options.includes(value);
    return typeof value === 'number' && value >= (s.min ?? 0) && value <= (s.max ?? 1);
  }
  /** What the player does with a plugin in the middle of a game changes the game: it goes on the tape like any other input. */
  hand(op, args, act) {
    return this.ctx.game?.hand ? this.ctx.game.hand(op, args, act) : act();
  }

  load() {
    const cfg = Object.create(null); // nothing in it but plugins, whatever they call themselves
    try {
      return Object.assign(cfg, JSON.parse(this.storage?.getItem(this.key) || '{}'));
    } catch {
      return cfg;
    }
  }
  save() {
    if (!this.own) this.storage?.setItem(this.key, JSON.stringify(this.cfg));
  }
  onChange(fn) {
    this.listeners.add(fn);
  }
  changed() {
    for (const f of this.listeners) f();
  }

  register(def) {
    if (!def?.id || typeof def.setup !== 'function') {
      console.warn('[plugins] ignoring invalid plugin', def);
      return;
    }
    if (this.live.has(def.id)) this.disable(def.id, false); // a newer copy takes the place of the running one
    this.defs.set(def.id, def);
    const c = (this.cfg[def.id] ||= {});
    if (c.enabled === undefined) c.enabled = def.default !== false;
    c.settings ||= {};
    for (const s of def.settings || []) if (c.settings[s.key] === undefined) c.settings[s.key] = s.default;
    if (c.enabled) this.enable(def.id, false);
  }

  isEnabled(id) {
    return this.live.has(id);
  }

  /** Set it up. → whether that worked */
  turnOn(id) {
    const def = this.defs.get(id);
    if (!def || this.live.has(id)) return false;
    const rec = { cleanups: [], def };
    const api = this.makeApi(def, rec);
    try {
      const teardown = def.setup(api);
      if (typeof teardown === 'function') rec.cleanups.push(teardown);
      this.live.set(id, rec);
    } catch (e) {
      console.error(`[plugin ${id}] setup failed`, e);
      this.disposeRec(id, rec);
      return false;
    }
    return true;
  }

  enable(id, persist = true) {
    if (!this.defs.has(id) || this.live.has(id)) return;
    this.hand('plugin', [id, 1], () => {
      if (!this.turnOn(id)) return;
      if (persist) {
        this.cfg[id].enabled = true;
        this.save();
      }
      this.changed();
    });
  }

  disable(id, persist = true) {
    if (!this.live.has(id)) return;
    this.hand('plugin', [id, 0], () => {
      const rec = this.live.get(id);
      this.live.delete(id);
      this.disposeRec(id, rec);
      if (persist) {
        this.cfg[id].enabled = false;
        this.save();
      }
      this.changed();
    });
  }

  disposeRec(id, rec) {
    const { bus, audio, physics } = this.ctx;
    rec.dead = true; // timers it has set no longer do anything
    if (rec.bent) physics.gravity();
    if (rec.room) bus.emit('room', { sec: 1 });
    if (rec.gi) this.ctx.getView?.()?.setGI?.(1, null); // the house lights as they come: the timer that would have put them back is dead
    if (rec.scene) audio.music.want(null);
    bus.offOwner(id);
    audio.removeOwner(id);
    for (const fn of rec.cleanups.reverse()) {
      try {
        fn();
      } catch (e) {
        console.error(`[plugin ${id}] cleanup failed`, e);
      }
    }
  }

  setSetting(id, key, value) {
    this.hand('setting', [id, key, value], () => {
      this.cfg[id].settings[key] = value;
      this.save();
      this.live.get(id)?.settingsListeners?.forEach((f) => f(key, value));
    });
  }
  getSettings(id) {
    return this.cfg[id]?.settings || {};
  }

  /** Load a plugin module from a URL (or a blob: URL of a local file). */
  async loadFromUrl(url) {
    const mod = await import(/* @vite-ignore */ url);
    const def = mod.default || mod.plugin;
    this.register(def);
    return def;
  }

  makeApi(def, rec) {
    const { bus, game, physics, lamps, audio, layout } = this.ctx;
    const id = def.id;
    const order = 1 + [...this.defs.keys()].indexOf(id); // switched off and on again, a plugin keeps its place in the queue
    const mgr = this;
    const view = () => this.ctx.getView?.();
    const track = (fn) => rec.cleanups.push(fn);
    rec.settingsListeners = [];
    const settings = new Proxy({}, {
      get: (_, k) => mgr.cfg[id]?.settings?.[k],
    });
    const api = {
      id,
      THREE,
      bus,
      game,
      physics,
      lamps,
      layout,
      audio: {
        play: (n, p) => audio.play(n, p),
        define: (n, fn) => audio.define(n, fn, id),
        /** while a ball is played the soundtrack plays this scene of its song: 'play', 'chapter', 'multi', 'wait' or 'over'. null: the one that fits the game again */
        scene: (name = null) => { rec.scene = !!name; audio.music.want(name); },
        engine: audio,
      },
      settings,
      onSetting: (fn) => rec.settingsListeners.push(fn),
      get state() {
        return game.state;
      },
      /** persistent per-plugin storage (JSON) */
      store: {
        get: (k, d) => {
          try { return JSON.parse(mgr.storage?.getItem(`pinball.plugin.${id}.${k}`)) ?? d; } catch { return d; }
        },
        set: (k, v) => mgr.storage?.setItem(`pinball.plugin.${id}.${k}`, JSON.stringify(v)),
      },
      /** What this plugin remembers for the player at the table: in a game for several, each has their own. Starts as fresh(). */
      own: (fresh = () => ({})) => (game.players[game.up].own[id] ??= fresh()),
      on: (name, fn) => bus.on(name, fn, id, order),
      emit: (n, e) => bus.emit(n, e),
      /** the machine's dice, 0 to 1: roll with these and not with Math.random, or a game that is written down cannot be played again */
      rand: () => physics.rand(),
      onFrame: (fn) => bus.on('frame', fn, id, order),
      after: (sec, fn) => game.after(sec, () => { if (!rec.dead) fn(); }),
      cleanup: track,
      score: {
        add: (n, source = id, pos = null) => game.award(n, source, pos),
        bonus: (n) => game.addBonus(n),
      },
      hud: {
        message: (text, ms = 2000, pri = 2) => game.display.show(text, ms, pri),
        toast: (text, ms = 1800) => view()?.toast(text, ms),
      },
      ball: {
        spawn: (x, y, vx, vy) => physics.spawnBall(x, y, vx, vy),
        remove: (b) => physics.removeBall(b),
        /** another ball for the player, or n: they roll to the plunger and the machine shoots them out */
        serve: (n = 1) => game.feed(n),
        extra: (say) => game.extraBall(say),
        all: () => physics.balls,
        /** make it something else: { size: 1.6, of: 'glass' }, see `matter` in physics-config.js. null: an ordinary ball again */
        change: (b, as, sec) => physics.change(b, as || {}, sec),
      },
      /** bend gravity: { pull: -1, turn: 90, weight: 0.3 }, see Physics.gravity. null puts it right, as a tilt and every new ball do */
      gravity: (as, sec) => {
        if (as && game.state.tilted) return; // the ball could not fall out
        if (as || physics.bent) physics.gravity(as || {}, sec);
        rec.bent = !!as;
      },
      /** time on the table runs at `pace` for `sec` seconds: 0.4, slow motion */
      slow: (pace = 0.4, sec = 3) => physics.slow(pace, sec),
      /** the ground shakes, and the table and its balls with it. Nobody can tilt by it */
      quake: (power = 1, sec = 1.5) => physics.quake(power, sec),
      /** light and air outside the machine: { color, level: 1, strobe: 0, sweep: 0 (both per second), haze: 0..1 }. null: an ordinary evening */
      room: (as, sec = 1) => {
        if (!as && !rec.room) return;
        rec.room = as || null;
        bus.emit('room', { ...as, sec });
      },
      table: {
        layout,
        flippers: physics.flippers,
        bumpers: physics.bumpers,
        kicker: (kid) => physics.kickers.find((k) => k.def.id === kid),
        /** extra per-substep force on every free ball: fn(ball, h) */
        addForce: (fn) => {
          physics.forces.push(fn);
          track(() => {
            const i = physics.forces.indexOf(fn);
            if (i >= 0) physics.forces.splice(i, 1);
          });
        },
      },
      /** magnets by id: api.magnet('kraken').on() / .off() / .state */
      magnet: (mid) => ({
        on: () => physics.setMagnet(mid, true),
        off: () => physics.setMagnet(mid, false),
        get state() { return physics.magnets.find((m) => m.def.id === mid); },
      }),
      /** any part by id, e.g. api.part('kickL').on() / .off() / .state */
      part: (pid) => ({
        on: (opts) => physics.setPart(pid, true, opts),
        off: (opts) => physics.setPart(pid, false, opts),
        get state() { return physics.holder(pid); },
      }),
      /** general illumination and flashers (no-ops without a renderer) */
      lights: {
        gi: (level = 1, color = null) => { rec.gi = level !== 1 || color != null; view()?.setGI?.(level, color); },
        flash: (fid = 'all', dur = 0.5) => view()?.flasher?.(fid, dur),
      },
      /** story panel on the backbox: { name, goal, timeLeft, timeTotal, image } or null */
      story: (v) => { game.story = v; },
      fx: {
        burst: (...a) => view()?.fx.burst(...a),
        ring: (...a) => view()?.fx.ring(...a),
        popup: (...a) => view()?.fx.popup(...a),
        shake: (amt = 1) => view()?.shake(amt),
        flash: (color, ms) => view()?.flash(color, ms),
        trail: (on) => view()?.fx.setTrails(on),
        /** move the toy with this id: fn gets each of its pieces, to set `position` (cm from where the toy stands) and `rotation`. Call it in onFrame */
        toy: (tid, fn) => view()?.dyn?.toys?.find((t) => t.def.id === tid)?.g.children.forEach((piece) => fn(piece)),
        /** smoke: { at: [x, y] on the table or the id of a part, amount: 1, color, sec: 1 }. Without `at` it rolls in from all sides */
        smoke: (o = {}) => bus.emit('smoke', { amount: 1, sec: 1, ...o }),
      },
      /** Add a Three.js object to the table (table-local coordinates, y up the playfield). Removed on disable. */
      addObject: (obj) => {
        view()?.field.add(obj);
        track(() => {
          obj.parent?.remove(obj);
          const waste = () => obj.traverse?.((o) => {
            o.geometry?.dispose?.();
            if (o.material) [].concat(o.material).forEach((m) => m.dispose?.());
          });
          if (mgr.waste) mgr.waste.push(waste); else waste(); // switched off and on, it goes a moment later: see powerOff
        });
        return obj;
      },
      /** helper: table (x,y,height) → local Vector3 */
      pos: (x, y, z = 0) => view()?.P(x, y, z) || new THREE.Vector3(),
      /** a group on the table at x, y, z, inside of which x goes to the right, y up the table and z up in the air, as in table.json. add() things to it */
      flat: (x, y, z = 0) => {
        const g = api.addObject(new THREE.Group());
        g.position.copy(api.pos(x, y, z));
        g.rotation.x = -Math.PI / 2;
        return g;
      },
      camera: {
        addMode: (name, fn) => {
          const v = view();
          v?.cameraModes.set(name, fn);
          track(() => v?.cameraModes.delete(name));
        },
        set: (name) => view()?.setCameraMode(name),
      },
      view: () => view(),
    };
    return api;
  }
}
