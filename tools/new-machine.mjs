// Start a machine of your own from one that works:
//
//   npm run new -- my-machine "My Machine" "Your Name"
//   npm run new -- my-machine "My Machine" "Your Name" --from moon-bunnies
//
// Copies the machine's folder to machines/my-machine/ and puts your name first in its credits. The
// original author stays listed after you for as long as the machine still uses any of their work.
import { cp, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { listMachineIds, MACHINES_DIR } from './machines-lib.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--from');
const from = at < 0 ? 'beacon-point' : args.splice(at, 2)[1];
const [id, name, author] = args;
const stop = (m) => { console.error(m); process.exit(1); };
if (!id || !name || !author) stop('usage: npm run new -- <id> "<Name>" "<Your Name>" [--from <machine>]');
if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) stop('the id is lowercase letters, digits and dashes, e.g. my-machine');
const have = await listMachineIds();
if (!have.includes(from)) stop(`there is no machine "${from}" to copy (there is: ${have.join(', ')})`);
const dir = join(MACHINES_DIR, id);
if (await stat(dir).then(() => true, () => false)) stop(`machines/${id} already exists`);

await cp(join(MACHINES_DIR, from), dir, { recursive: true });
const file = join(dir, 'machine.json');
const man = JSON.parse(await readFile(file, 'utf8'));
const authors = [{ name: author }, ...man.authors.filter((a) => a.name !== author)];
await writeFile(file, JSON.stringify({ ...man, id, name, version: '1.0.0', order: 50, authors, description: `${name}, started from ${man.name}.` }, null, 2) + '\n');
console.log(`machines/${id}/ is a copy of ${from}, ready to change.

  npm run dev      then open http://localhost:5173/?machine=${id}   (edit a file, reload, see it)
  npm run verify   plays it: every ramp, hole and magnet, the whole story, 150 balls
  npm run scan     what a pull request will be checked for`);
