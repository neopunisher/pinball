// Pack machine folders into self-contained zips.   npm run pack [id ...]   →  packed/<id>.pinball.zip
import { mkdir, writeFile } from 'node:fs/promises';
import { listMachineIds, packMachine } from './machines-lib.mjs';

const out = new URL('../packed/', import.meta.url).pathname;
await mkdir(out, { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : await listMachineIds();
let failed = 0;
for (const id of ids) {
  try {
    const { bytes, files, machine } = await packMachine(id);
    await writeFile(`${out}${id}.pinball.zip`, bytes);
    console.log(`packed  ${id.padEnd(16)} ${String(files.size).padStart(3)} files  ${(bytes.length / 1024).toFixed(0).padStart(5)} kB  "${machine.manifest.name}"`);
  } catch (e) {
    failed++;
    console.error(`FAILED  ${id}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
