// Shared by the packer, the dev server and the verifier: read a machine folder, zip it, list machines.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zip } from '../src/machine/zip.js';
import { machineFromFiles } from '../src/machine/machine.js';

export const MACHINES_DIR = fileURLToPath(new URL('../machines/', import.meta.url)); // ends in a slash

async function walk(dir, root, out) {
  for (const name of (await readdir(dir)).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    if ((await stat(full)).isDirectory()) await walk(full, root, out);
    else out.set(relative(root, full).split(sep).join('/'), new Uint8Array(await readFile(full)));
  }
  return out;
}

/** folder → Map(path → bytes) */
export const readMachineDir = (id) => walk(join(MACHINES_DIR, id), join(MACHINES_DIR, id), new Map());

export async function listMachineIds() {
  const ids = [];
  for (const name of (await readdir(MACHINES_DIR)).sort()) {
    if (name.startsWith('.') || name.startsWith('_')) continue;
    if (await stat(join(MACHINES_DIR, name, 'machine.json')).then(() => true, () => false)) ids.push(name);
  }
  return ids;
}

/** Validate and zip one machine. Throws with a readable list if the package is broken. */
export async function packMachine(id) {
  const have = await listMachineIds();
  if (!have.includes(id)) throw new Error(`there is no machine "${id}" (there is: ${have.join(', ')})`);
  const files = await readMachineDir(id);
  let m;
  try { m = machineFromFiles(files); } catch (e) { m = { errors: e.message.split('\n') }; }
  if (m.id && m.id !== id) m.errors.push(`machine.json: the id is "${m.id}", and must be the name of its folder`);
  if (m.errors.length) throw new Error(`machines/${id} has something to fix:\n  - ${m.errors.join('\n  - ')}`);
  return { machine: m, files, bytes: await zip(files) };
}

/** What the arcade needs to line the machines up, without opening every zip. A broken one keeps its place: it says itself what is wrong with it. */
export async function machineIndex(read = readMachineDir) {
  const out = [];
  for (const id of await listMachineIds()) {
    let man = { name: id };
    try { man = machineFromFiles(await read(id)).manifest; } catch (e) { console.error(`machines/${id}: ${e.message}`); }
    out.push({ id, name: man.name, description: man.description || '', theme: man.theme || '', order: man.order ?? 50, file: `${id}.pinball.zip` });
  }
  return out.sort((a, b) => a.order - b.order);
}
