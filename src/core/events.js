// Tiny event bus. Handlers can be tagged with an owner (a plugin id) so they can all be removed when that plugin is
// disabled, and with an order: lower ones hear an event first, equal ones in the order they signed up.
export class Bus {
  constructor() {
    this.m = new Map();
  }
  on(name, fn, owner = null, order = 0) {
    let l = this.m.get(name);
    if (!l) this.m.set(name, (l = []));
    let i = l.length;
    while (i && l[i - 1].order > order) i--;
    l.splice(i, 0, { fn, owner, order });
    return () => this.off(name, fn);
  }
  off(name, fn) {
    const l = this.m.get(name);
    if (l) this.m.set(name, l.filter((h) => h.fn !== fn));
  }
  offOwner(owner) {
    for (const [k, l] of this.m) this.m.set(k, l.filter((h) => h.owner !== owner));
  }
  /** Whether anybody listens to it. */
  heard(name) { return !!this.m.get(name)?.length; }
  emit(name, ev = {}) {
    const l = this.m.get(name);
    if (l) {
      for (const h of l.slice()) {
        try {
          h.fn(ev);
        } catch (e) {
          console.error(`[bus] handler for "${name}" threw`, e);
        }
      }
    }
    const any = this.m.get('*');
    if (any) for (const h of any.slice()) try { h.fn({ event: name, ...ev }); } catch (e) { console.error(e); }
    return ev;
  }
}
