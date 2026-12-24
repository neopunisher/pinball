// Writes the bundled machines into machines/<id>/: machine.json, physics.json, table.json, skin.json, rules.json
// and plugins from tools/machines/<id>.mjs, art from tools/art/<id>.mjs. The folders are what the game loads; this
// is just a faster pen than typing a table's coordinates by hand.
//   npm run machines                          all of them
//   npm run machines -- beacon-point          one of them     (--no-art: leave its art alone)
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MACHINES_DIR } from './machines-lib.mjs';
import songs from './machines/songs.mjs';

const line = (v) => JSON.stringify(v).replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '"$1": ').replace(/,(?=\S)/g, ', ');
function pretty(obj) {
  // one table element per line: readable, diffable, and still plain JSON
  const out = ['{'];
  const keys = Object.keys(obj);
  keys.forEach((k, i) => {
    const v = obj[k];
    const tail = i === keys.length - 1 ? '' : ',';
    if (Array.isArray(v) && v.length && typeof v[0] === 'object') {
      out.push(`  "${k}": [`);
      v.forEach((e, j) => out.push(`    ${line(e)}${j === v.length - 1 ? '' : ','}`));
      out.push(`  ]${tail}`);
    } else if (v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length > 100) {
      out.push(`  "${k}": ${JSON.stringify(v, null, 2).replace(/\n/g, '\n  ')}${tail}`);
    } else out.push(`  "${k}": ${line(v)}${tail}`);
  });
  out.push('}');
  return out.join('\n') + '\n';
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const all = (await readdir(new URL('./machines/', import.meta.url))).filter((f) => f.endsWith('.mjs') && !['lib.mjs', 'toys.mjs', 'songs.mjs', 'wonders.mjs'].includes(f)).sort().map((f) => f.slice(0, -4));
for (const id of only) if (!all.includes(id)) throw new Error(`there is no tools/machines/${id}.mjs (there is: ${all.join(', ')})`);
for (const id of only.length ? only : all) {
  const m = (await import(`./machines/${id}.mjs`)).default;
  const dir = join(MACHINES_DIR, m.manifest.id);
  await mkdir(join(dir, 'plugins'), { recursive: true });
  await mkdir(join(dir, 'art', 'chapters'), { recursive: true });
  await writeFile(join(dir, 'machine.json'), JSON.stringify(m.manifest, null, 2) + '\n');
  await writeFile(join(dir, 'physics.json'), JSON.stringify(m.physics, null, 2) + '\n');
  await writeFile(join(dir, 'table.json'), pretty(m.table));
  if (songs[id]) m.skin.sound = { ...m.skin.sound, music: songs[id] };
  await writeFile(join(dir, 'skin.json'), JSON.stringify(m.skin, null, 2) + '\n');
  await writeFile(join(dir, 'rules.json'), JSON.stringify(m.rules, null, 2) + '\n');
  for (const [p, src] of Object.entries(m.files || {})) await writeFile(join(dir, p), src);
  // art: each theme has a painter in tools/art/<id>.mjs that reads the table it is decorating
  if (!process.argv.includes('--no-art')) {
    const art = await import(`./art/${m.manifest.id}.mjs`).catch((e) => (e.code === 'ERR_MODULE_NOT_FOUND' ? null : Promise.reject(e)));
    if (art) for (const [p, svg] of Object.entries(art.paint({ table: m.table, skin: m.skin, rules: m.rules, manifest: m.manifest }))) await writeFile(join(dir, p), svg);
    else console.warn(`  (no painter for ${m.manifest.id} yet)`);
  }
  console.log('wrote machines/' + m.manifest.id);
}
