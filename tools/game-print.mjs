// What the game itself is, as one short word: every file that decides how a game goes: the engine, how a machine is read,
// the house table and the built-in plugins. A table's print (src/machine/print.js) covers its layout, rules and plugins and
// not these, so a page and a score server tell by this one whether they are of the same make (scores-lib.mjs). The build
// puts it into the page (vite.config.js). Nothing of the game is loaded here, only read.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const GAME_DIRS = ['src/core', 'src/machine', 'src/table', 'src/plugins'];

/** The same files, the same word, on every computer: by their names and their text, whatever its line ends are. */
export async function gamePrint() {
  const hash = createHash('sha256');
  for (const dir of GAME_DIRS) {
    const files = (await readdir(ROOT + dir, { recursive: true })).filter((f) => f.endsWith('.js')).map((f) => f.split(sep).join('/')).sort();
    for (const f of files) hash.update(`${dir}/${f}\0${(await readFile(`${ROOT}${dir}/${f}`, 'utf8')).replaceAll('\r\n', '\n')}\0`);
  }
  return hash.digest('hex').slice(0, 16);
}
