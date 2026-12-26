// Lamp (insert) model. Pure state so it works headless; the renderer reads value().
// Modes: off, on, blink (hz), pulse (hz). flash() overlays a temporary blink.
export class Lamps {
  constructor(defs) {
    this.map = new Map();
    this.t = 0;
    this.shows = []; // light shows layered over the normal lamp states
    for (const d of defs) this.add(d);
  }
  add(def) {
    this.map.set(def.id, { def, color: def.color, mode: 'off', hz: 4, level: 1, flashUntil: 0, flashHz: 12, flashAt: 0, owner: null });
  }
  get(id) { return this.map.get(id); }
  ids(group) {
    return [...this.map.values()].filter((l) => !group || l.def.group === group).map((l) => l.def.id);
  }
  set(id, on, level = 1) {
    const l = this.map.get(id);
    if (l) { l.mode = on ? 'on' : 'off'; l.level = level; }
  }
  blink(id, hz = 3) { const l = this.map.get(id); if (l) { l.mode = 'blink'; l.hz = hz; l.level = 1; } }
  pulse(id, hz = 1) { const l = this.map.get(id); if (l) { l.mode = 'pulse'; l.hz = hz; l.level = 1; } }
  /** phase: which part of the cycle it starts with, 0..1. Many lamps that flash together may not do so more than three times a second. */
  flash(id, dur = 0.4, hz = 14, phase = 0) { const l = this.map.get(id); if (l) { l.flashUntil = this.t + dur; l.flashHz = hz; l.flashAt = phase; } }
  color(id, c) { const l = this.map.get(id); if (l) l.color = c || l.def.color; }
  isOn(id) { const l = this.map.get(id); return !!l && l.mode !== 'off'; }
  setGroup(group, on) { for (const id of this.ids(group)) this.set(id, on); }
  allOff() { for (const l of this.map.values()) { l.mode = 'off'; l.flashUntil = 0; } }
  /** As they were when the machine was built. */
  reset() {
    for (const l of this.map.values()) Object.assign(l, { color: l.def.color, mode: 'off', hz: 4, level: 1, flashUntil: 0, flashHz: 12, flashAt: 0, owner: null });
    this.shows = [];
  }
  /** What every lamp is doing, to put it back later: in a game for several, each player finds their own lamps lit. */
  save() { return new Map([...this.map].map(([id, { mode, hz, level, color }]) => [id, { mode, hz, level, color }])); }
  load(kept) { for (const [id, l] of this.map) Object.assign(l, kept?.get(id) || { mode: 'off', level: 1, color: l.def.color }); }
  update(t) {
    this.t = t;
    if (this.shows.length) this.shows = this.shows.filter((s) => t < s.t0 + s.dur);
  }
  /**
   * Run a light show over the lamps for `dur` seconds, then hand them back.
   * kind: strobe | sweepUp | sweepDown | radial | sparkle | chase.  opts: { dur, group, x, y, hz }
   */
  show(kind, opts = {}) {
    this.shows.push({ kind, t0: this.t, dur: opts.dur ?? 1.2, group: opts.group || null, x: opts.x ?? 26, y: opts.y ?? 50, hz: kind === 'strobe' ? Math.min(3, opts.hz ?? 3) : opts.hz ?? 10 });
    if (this.shows.length > 6) this.shows.shift();
  }
  showValue(s, l, i) {
    const u = (this.t - s.t0) / s.dur; // 0..1
    const d = l.def;
    const band = (dist) => Math.max(0, 1 - Math.abs(dist) / 9) * 1.5;
    switch (s.kind) {
      case 'strobe': return Math.sin(this.t * s.hz * Math.PI * 2) > 0 ? 1.5 : 0;
      case 'sweepUp': return band(d.y - (-10 + u * 130));
      case 'sweepDown': return band(d.y - (120 - u * 130));
      case 'radial': return band(Math.hypot(d.x - s.x, d.y - s.y) - u * 70);
      case 'chase': return ((i + Math.floor(this.t * s.hz)) % 4) === 0 ? 1.4 : 0.05;
      case 'sparkle': {
        const k = Math.sin((i * 12.9898 + Math.floor(this.t * s.hz) * 78.233)) * 43758.5453;
        return k - Math.floor(k) > 0.7 ? 1.5 : 0.05;
      }
      default: return null;
    }
  }
  /** brightness 0..1 */
  value(id) {
    const l = this.map.get(id);
    if (!l) return 0;
    let v = 0;
    if (l.mode === 'on') v = l.level;
    else if (l.mode === 'blink') v = Math.sin(this.t * l.hz * Math.PI * 2) > 0 ? l.level : 0;
    else if (l.mode === 'pulse') v = l.level * (0.5 + 0.5 * Math.sin(this.t * l.hz * Math.PI * 2));
    if (this.t < l.flashUntil) v = Math.sin((this.t * l.flashHz + l.flashAt) * Math.PI * 2) > 0 ? 1.4 : 0.1;
    if (this.shows.length) {
      l.idx ??= [...this.map.keys()].indexOf(id);
      for (const s of this.shows) {
        if (s.group && l.def.group !== s.group) continue;
        const sv = this.showValue(s, l, l.idx);
        if (sv != null) v = Math.max(v * 0.25, sv);
      }
    }
    return v;
  }
}
