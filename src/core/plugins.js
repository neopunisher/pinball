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
  }

  load() {
    try {
      return JSON.parse(this.storage?.getItem(this.key) || '{}');
    } catch {
      return {};
    }
  }
  save() {
    this.storage?.setItem(this.key, JSON.stringify(this.cfg));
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

  enable(id, persist = true) {
    const def = this.defs.get(id);
    if (!def || this.live.has(id)) return;
    const rec = { cleanups: [], def };
    const api = this.makeApi(def, rec);
    try {
      const teardown = def.setup(api);
      if (typeof teardown === 'function') rec.cleanups.push(teardown);
      this.live.set(id, rec);
    } catch (e) {
      console.error(`[plugin ${id}] setup failed`, e);
      this.disposeRec(id, rec);
      return;
    }
    if (persist) {
      this.cfg[id].enabled = true;
      this.save();
    }
    this.changed();
  }

  disable(id, persist = true) {
    const rec = this.live.get(id);
    if (!rec) return;
    this.live.delete(id);
    this.disposeRec(id, rec);
    if (persist) {
      this.cfg[id].enabled = false;
      this.save();
    }
    this.changed();
  }

  disposeRec(id, rec) {
    const { bus, audio } = this.ctx;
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
    this.cfg[id].settings[key] = value;
    this.save();
    this.live.get(id)?.settingsListeners?.forEach((f) => f(key, value));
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
      on: (name, fn) => bus.on(name, fn, id),
      emit: (n, e) => bus.emit(n, e),
      onFrame: (fn) => bus.on('frame', fn, id),
      after: (sec, fn) => game.after(sec, fn),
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
        serve: () => game.serve(),
        all: () => physics.balls,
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
      /** general illumination and flashers (no-ops without a renderer) */
      lights: {
        gi: (level = 1, color = null) => view()?.setGI?.(level, color),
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
      },
      /** Add a Three.js object to the table (table-local coordinates, y up the playfield). Removed on disable. */
      addObject: (obj) => {
        view()?.field.add(obj);
        track(() => {
          obj.parent?.remove(obj);
          obj.traverse?.((o) => {
            o.geometry?.dispose?.();
            if (o.material) [].concat(o.material).forEach((m) => m.dispose?.());
          });
        });
        return obj;
      },
      /** helper: table (x,y,height) → local Vector3 */
      pos: (x, y, z = 0) => view()?.P(x, y, z) || new THREE.Vector3(),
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
