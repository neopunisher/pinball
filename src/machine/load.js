// Browser side of machine loading: fetch a zip that came with the arcade (or take one the player added, kept in
// IndexedDB), read it, then turn its art into images and its plugins into modules.
import { askList, askZip, once } from './ask.js';
import { unzip } from './zip.js';
import { ID, isImage, machineFromFiles, mimeOf, tidy } from './machine.js';
import { normalizeLayout } from './normalize.js';
import { layout as classicLayout } from '../table/layout.js';
import { bench } from '../table/bench.js';
import { skins as classicSkins } from '../skins/index.js';

const CLASSIC = { id: 'classic', name: 'Silver Ball', description: 'The house table: three bumpers, a ramp, a saucer and four skins.', theme: 'classic', order: 0, builtin: true, authors: [{ name: 'Carter Cole', github: 'neopunisher' }] };
const HOSTED = import.meta.env.VITE_HOSTED; // a public copy plays only the machines it came with

// ---- player-added zips ------------------------------------------------------
// A page that was left while it was making the database can keep it shut for good: nobody waits longer than a moment for it.
const soon = (p) => Promise.race([p, new Promise((_, fail) => setTimeout(() => fail(new Error('This browser did not open its storage. Close other pages of the arcade and try again')), 1500))]);
const db = once(() => soon(new Promise((ok, fail) => {
  const r = indexedDB.open('pinball', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('machines');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
})));
async function idb(mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const tx = d.transaction('machines', mode);
    const rq = fn(tx.objectStore('machines'));
    tx.oncomplete = () => ok(rq.result);
    tx.onabort = () => fail(tx.error); // also what a full storage does
  });
}
/** Reads from the database, or gives `none` if there is no such thing: only adding a machine makes one. */
async function stored(fn, none) {
  try {
    const all = HOSTED ? [] : await soon(indexedDB.databases?.() ?? [{ name: 'pinball' }]); // an older Firefox does not say
    return all.some((d) => d.name === 'pinball') ? await idb('readonly', fn) : none;
  } catch {
    return none;
  }
}
const zipOf = (id) => stored((s) => s.get(id));
/** What a stored machine says about itself, without unpacking the rest. */
async function labelOf(id) {
  const files = tidy(await unzip(await zipOf(id), /(^|\/)machine\.json$/));
  return JSON.parse(new TextDecoder().decode(files.get('machine.json')));
}
export const removeUserMachine = (id) => idb('readwrite', (s) => s.delete(id));

/** Add a machine from a .zip the player picked. Returns its manifest, or throws what is wrong with it. */
export async function addUserMachine(bytes) {
  const m = machineFromFiles(await unzip(bytes));
  if (m.errors.length) throw new Error(m.errors.slice(0, 3).join('\n'));
  if ([CLASSIC, ...(await bundled())].some((b) => b.id === m.id)) throw new Error(`This arcade already has a machine with the id "${m.id}". Give this one another "id" in its machine.json`);
  await idb('readwrite', (s) => s.put(bytes, m.id)).catch((e) => { throw e?.name === 'QuotaExceededError' ? new Error('There is no room left in this browser for it') : e; });
  return m.manifest;
}

// ---- catalogue ----------------------------------------------------------------
async function bundled() {
  try {
    const r = await askList();
    if (!r.ok) throw new Error(`the server said ${r.status}`);
    return await r.json();
  } catch (e) {
    console.error('[arcade] the list of machines did not arrive', e);
    return [];
  }
}

export async function catalog() {
  const [list, ids] = await Promise.all([bundled(), stored((s) => s.getAllKeys(), [])]);
  const own = await Promise.all(ids.filter((id) => id !== CLASSIC.id).map(async (id) => {
    const { name = id, description = '' } = await labelOf(id).catch(() => ({}));
    return { id, name, description, theme: 'yours', order: 90, user: true };
  }));
  return [CLASSIC, ...list.filter((m) => !ids.includes(m.id)), ...own].sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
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

/** The zip of a machine: the player's own, or the one that came with the arcade. */
async function bytesOf(id) {
  const came = askZip(id).catch(() => { throw new Error('The machine did not arrive. Check your connection and reload the page'); });
  came.catch(() => {}); // looked at below, if it is needed
  const mine = await zipOf(id);
  if (mine) return mine;
  const r = await came;
  const type = r.headers.get('Content-Type') || '';
  if (!r.ok && type.startsWith('text/plain') && r.status >= 500) throw new Error(await r.text()); // the dev server says what is wrong with the folder
  if (r.status === 404 || type.startsWith('text/html')) throw new Error('There is no machine with that name');
  if (!r.ok) throw new Error(`The machine did not arrive: the server said ${r.status}. Try again in a moment`);
  return new Uint8Array(await r.arrayBuffer());
}

/** Load a machine by id and get its art ready. */
export const loadMachine = once(async (id) => {
  const house = { plugins: [], rules: null, files: new Map(), images: new Map(), image: () => null, errors: [], skins: classicSkins };
  if (import.meta.env.DEV && id === 'bench') {
    const parts = JSON.parse(new URLSearchParams(location.search).get('parts') || '{}');
    return { ...house, id, manifest: { ...CLASSIC, id, name: 'Bench' }, layout: normalizeLayout(bench(parts)) };
  }
  if (id === CLASSIC.id) return { ...house, id, manifest: { ...CLASSIC }, layout: normalizeLayout(classicLayout) };
  if (!ID.test(id)) throw new Error('There is no machine with that name');
  const m = machineFromFiles(await unzip(await bytesOf(id)));
  if (m.errors.length) throw new Error(m.errors.join('\n'));
  m.images = new Map();
  await Promise.all([...m.files].filter(([p]) => isImage(p)).map(async ([p, data]) => m.images.set(p, await loadImage(data, mimeOf(p)))));
  m.image = (p) => m.images.get(p) || null;
  for (const s of m.skins) {
    if (s.playfield?.art) s.playfield.image = m.image(s.playfield.art);
    if (s.backbox?.art) s.backbox.image = m.image(s.backbox.art);
  }
  return m;
});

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
