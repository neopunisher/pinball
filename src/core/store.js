// What the arcade remembers between visits: settings and scores in the browser's own storage. When the browser blocks
// that or it is full, everything still works and is kept for as long as the page is open.
const real = (() => { try { return window.localStorage; } catch { return null; } })();
const mem = new Map();

export const store = {
  getItem(k) {
    if (mem.has(k)) return mem.get(k);
    try { return real.getItem(k); } catch { return null; }
  },
  setItem(k, v) {
    try { real.setItem(k, v); mem.delete(k); } catch { mem.set(k, String(v)); }
  },
  removeItem(k) {
    mem.delete(k);
    try { real.removeItem(k); } catch { /* it was never there */ }
  },
};

/** A stored value, or `otherwise` when there is none or it is damaged. */
export function recall(key, otherwise) {
  try { return JSON.parse(store.getItem(key)) ?? otherwise; } catch { return otherwise; }
}
