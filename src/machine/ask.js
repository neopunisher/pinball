// What a page asks the server for. Small and on its own, so that the entry page can ask before the game itself has arrived:
// whoever wants the same thing later gets the same answer.

/** The same promise for the same thing, for as long as the page lives. One that failed is tried again. */
export function once(make) {
  const have = new Map();
  return (key) => {
    if (!have.has(key)) { const p = make(key); have.set(key, p); p.catch(() => have.delete(key)); }
    return have.get(key);
  };
}
const ask = once((path) => fetch(path, { cache: 'no-cache' })); // no-cache: ask whether there is a newer one, else take ours

/** The tables that are made in code and have no zip. */
export const NO_ZIP = ['classic', 'bench'];
export const askList = () => ask('machines/index.json').then((r) => r.clone());
export const askZip = (id) => ask(`machines/${id}.pinball.zip`).then((r) => r.clone());
