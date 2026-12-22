// Browser side of machine loading: fetch a bundled zip (or one the player added, kept in
// IndexedDB), parse it, then turn its art into images and its plugins into modules.
import { unzip } from './zip.js';
import { machineFromFiles, mimeOf, isImage } from './machine.js';
import { normalizeLayout } from './normalize.js';
import { layout as classicLayout } from '../table/layout.js';
import { skins as classicSkins } from '../skins/index.js';

const CLASSIC = { id: 'classic', name: 'Silver Ball', description: 'The house table: three bumpers, a ramp, a saucer and four skins.', theme: 'classic', order: 0, builtin: true, authors: [{ name: 'Carter Cole', github: 'neopunisher' }] };

// ---- player-added zips ------------------------------------------------------
function db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open('pinball', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('machines');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const tx = d.transaction('machines', mode);
    const rq = fn(tx.objectStore('machines'));
    tx.oncomplete = () => ok(rq?.result);
    tx.onerror = () => fail(tx.error);
  });
}
export const userMachineIds = () => idb('readonly', (s) => s.getAllKeys()).catch(() => []);
export const removeUserMachine = (id) => idb('readwrite', (s) => s.delete(id));

/** Add a machine from a .zip the player picked. Returns its manifest (throws if the package is broken). */
export async function addUserMachine(bytes) {
  const m = machineFromFiles(await unzip(bytes));
  if (m.errors.length) throw new Error(m.errors.slice(0, 4).join('; '));
  await idb('readwrite', (s) => s.put(bytes, m.id));
  return m.manifest;
}

// ---- catalogue ----------------------------------------------------------------
export async function catalog() {
  let bundled = [];
  try {
    bundled = await (await fetch('machines/index.json', { cache: 'no-store' })).json();
  } catch { /* no bundled machines */ }
  const list = [CLASSIC, ...bundled];
  for (const id of import.meta.env.VITE_HOSTED ? [] : await userMachineIds()) if (!list.some((m) => m.id === id)) list.push({ id, name: id, description: 'Added from a zip', theme: 'yours', order: 90, user: true });
  return list.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
}

function loadImage(bytes, mime) {
  return new Promise((ok) => {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => { console.warn('[machine] could not decode an image'); ok(null); };
    img.src = url;
  });
}

/** Load a machine by id and get its art ready. */
export async function loadMachine(id) {
  if (id === 'classic') {
    return { id, manifest: { ...CLASSIC }, layout: normalizeLayout(classicLayout), skins: classicSkins, rules: null, files: new Map(), plugins: [], images: new Map(), image: () => null, errors: [] };
  }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('there is no machine with that name');
  let bytes = import.meta.env.VITE_HOSTED ? null : await idb('readonly', (s) => s.get(id)).catch(() => null);
  if (!bytes) {
    const r = await fetch(`machines/${id}.pinball.zip`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`machine "${id}": ${(await r.text()).slice(0, 400) || r.status}`);
    bytes = new Uint8Array(await r.arrayBuffer());
  }
  const m = machineFromFiles(await unzip(bytes));
  if (m.errors.length) throw new Error(`machine "${id}": ${m.errors.join('; ')}`);
  m.images = new Map();
  await Promise.all([...m.files].filter(([p]) => isImage(p)).map(async ([p, data]) => m.images.set(p, await loadImage(data, mimeOf(p)))));
  m.image = (p) => m.images.get(p) || null;
  for (const s of m.skins) {
    if (s.playfield?.art) s.playfield.image = m.image(s.playfield.art);
    if (s.backbox?.art) s.backbox.image = m.image(s.backbox.art);
  }
  return m;
}

/** Import the machine's own plugins (ES modules inside the zip). */
export async function machinePlugins(m) {
  const out = [];
  for (const p of m.plugins) {
    const url = URL.createObjectURL(new Blob([p.code], { type: 'text/javascript' }));
    try {
      const mod = await import(/* @vite-ignore */ url);
      if (mod.default) out.push(mod.default);
    } catch (e) {
      console.error(`[machine] plugin ${p.path} failed to load`, e);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return out;
}
