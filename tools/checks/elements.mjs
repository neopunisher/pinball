// Every part in src/core/elements/ on a bare table. Each has its own checks in elements/<list>.mjs:
//   export const example = { discs: [...] }                 what `npm run shoot -- bench --part discs` takes a picture of
//   export default async function (check, { bench, run }) { ... }
// bench({ discs: [...] }, { seed }) gives { ph, log, count } for a table with just those parts.
import { access } from 'node:fs/promises';
import { Box3, Matrix4 } from 'three';
import { ELEMENTS } from '../../src/core/elements/index.js';
import { validateLayout } from '../../src/machine/normalize.js';
import { furniture } from '../../src/render/miniature.js';
import classic from '../../src/skins/classic.js';
import { benchLayout, run, world } from '../sim-lib.mjs';

/** What stands on the cabinet of a machine with these parts in the arcade: the box around each piece. */
function small(parts) {
  const { solid, clear } = furniture({ layout: benchLayout(parts), skins: [classic] }, new Matrix4());
  return [...solid, ...clear].map(([g, at]) => new Box3().setFromBufferAttribute(g.applyMatrix4(at).attributes.position));
}
const PAINTED = ['zones']; // nothing stands there, the playfield's painting shows it

export default async function elements(check, only) {
  const bench = (parts, opts) => world(benchLayout(parts), opts);
  const bare = small({}).length;
  for (const el of ELEMENTS) {
    if (only && el.list !== only) continue;
    const file = new URL(`./elements/${el.list}.mjs`, import.meta.url);
    if (!(await access(file).then(() => true, () => false))) { check(`${el.list}: has checks`, false, `write tools/checks/elements/${el.list}.mjs`); continue; }
    const tag = (name, ok, info) => check(`${el.list}: ${name}`, ok, info);
    const mod = await import(file);
    tag('has an example that a table accepts', !!mod.example?.[el.list]?.length && !!benchLayout(mod.example));
    const all = small(mod.example);
    const astray = all.filter(({ min, max }) => !(min.x > -30 && max.x < 90 && min.y > -9 && max.y < 14 && min.z > -140 && max.z < 30));
    tag('has a small copy for the cabinet in the arcade', (all.length > bare || PAINTED.includes(el.list)) && !astray.length, `${all.length - bare} pieces${astray.length ? `, astray: ${astray.slice(0, 2).map((b) => [...b.min, ...b.max].map((v) => v.toFixed(1)))}` : ''}`);
    await mod.default(tag, { bench, run });
  }
  if (only) return;
  const L = benchLayout({ captives: [{ id: 'c', x: 26, y: 60 }] });
  L.physics = { captives: { len: 60 } };
  const said = validateLayout(L);
  check('elements: what physics.json sets for all parts of a kind is checked like their own settings', said.length === 1, said.join('; '));
}
