// Start a machine of your own:
//
//   npm run new -- my-machine "My Machine" "Your Name"
//   npm run new -- my-machine "My Machine" "Your Name" --from moon-bunnies
//
// Makes machines/my-machine/ out of the starter (tools/starter.mjs), or as a copy of another machine, with your name first in
// its credits. The original author stays listed after you for as long as the machine still uses any of their work.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { NO_ZIP } from '../src/machine/ask.js';
import { ID } from '../src/machine/machine.js';
import { listMachineIds, MACHINES_DIR } from './machines-lib.mjs';
import { starter } from './starter.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--from');
const from = at < 0 ? null : args.splice(at, 2)[1];
const [id, name, author] = args.map((a) => a.trim());
const stop = (m) => { console.error(m); process.exit(1); };
if (!id || !name || !author || args.length > 3) stop('usage: npm run new -- <id> "<Name>" "<Your Name>" [--from <machine>]\n   e.g. npm run new -- my-machine "My Machine" "Your Name"');
if (!ID.test(id)) stop('the id is lowercase letters, digits and dashes, e.g. my-machine');
if (NO_ZIP.includes(id)) stop(`"${id}" is taken by the game itself: pick another id`);
const have = await listMachineIds();
if (from && !have.includes(from)) stop(`there is no machine "${from}" to copy (there is: ${have.join(', ')})`);
const dir = join(MACHINES_DIR, id);
await mkdir(dir).catch((e) => stop(e.code === 'EEXIST' ? `machines/${id} already exists` : e.message));

if (from) {
  await cp(join(MACHINES_DIR, from), dir, { recursive: true });
  const file = join(dir, 'machine.json');
  const man = JSON.parse(await readFile(file, 'utf8'));
  const authors = [{ name: author }, ...man.authors.filter((a) => a.name !== author)];
  await writeFile(file, JSON.stringify({ ...man, id, name, version: '1.0.0', order: 50, authors, description: `${name}, started from ${man.name}.` }, null, 2) + '\n');
} else {
  for (const [path, text] of starter(id, name, author)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
}
const next = {
  dev: `then open http://localhost:5173/?machine=${id} (edit a file, reload, and there it is)`,
  [`plan -- ${id}`]: 'its parts by name, drawn over its art',
  [`playtest -- ${id}`]: 'bots play it: how long a ball lasts, which shots they make',
  [`verify -- machine:${id}`]: 'every ramp, hole and magnet, 30 balls, the whole story',
  [`scan -- ${id}`]: 'what a pull request will be checked for',
};
const wide = Math.max(...Object.keys(next).map((k) => k.length));
console.log(`machines/${id}/ is ${from ? `a copy of ${from}` : 'a small table that works'}, ready to change.

${Object.entries(next).map(([k, v]) => `  npm run ${k.padEnd(wide)}   ${v}`).join('\n')}

CONTRIBUTING.md says what to change first, and how to send it in.`);
