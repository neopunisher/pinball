// Shared by the packer, the dev server and the verifier: read a machine folder, zip it, list machines.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { zip } from '../src/machine/zip.js';
import { machineFromFiles } from '../src/machine/machine.js';

export const MACHINES_DIR = new URL('../machines/', import.meta.url).pathname;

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
  for (const name of (await readdir(MACHINES_DIR).catch(() => [])).sort()) {
    if (name.startsWith('.') || name.startsWith('_')) continue;
    if (await stat(join(MACHINES_DIR, name, 'machine.json')).then(() => true, () => false)) ids.push(name);
  }
  return ids;
}

/** Validate and zip one machine. Throws with a readable list if the package is broken. */
export async function packMachine(id) {
  const files = await readMachineDir(id);
  const m = machineFromFiles(files);
  if (m.id !== id) throw new Error(`machines/${id}/machine.json has id "${m.id}" (must match the folder name)`);
  if (m.errors.length) throw new Error(`machine "${id}" has problems:\n  - ${m.errors.join('\n  - ')}`);
  return { machine: m, files, bytes: await zip(files) };
}

/** What the arcade needs to line the machines up, without opening every zip. */
export async function machineIndex() {
  const out = [];
  for (const id of await listMachineIds()) {
    const { manifest } = machineFromFiles(await readMachineDir(id));
    out.push({ id, name: manifest.name, description: manifest.description || '', theme: manifest.theme || '', order: manifest.order ?? 50, file: `${id}.pinball.zip` });
  }
  return out.sort((a, b) => a.order - b.order);
}
