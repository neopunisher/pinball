// Every part in src/core/elements/ on a bare table. Each has its own checks in elements/<list>.mjs:
//   export const example = { discs: [...] }                 what `npm run shoot -- bench --part discs` takes a picture of
//   export default async function (check, { bench, run }) { ... }
// bench({ discs: [...] }, { seed }) gives { ph, log, count } for a table with just those parts.
import { access } from 'node:fs/promises';
import { ELEMENTS } from '../../src/core/elements/index.js';
import { benchLayout, run, world } from '../sim-lib.mjs';

export default async function elements(check, only) {
  const bench = (parts, opts) => world(benchLayout(parts), opts);
  for (const el of ELEMENTS) {
    if (only && el.list !== only) continue;
    const file = new URL(`./elements/${el.list}.mjs`, import.meta.url);
    if (!(await access(file).then(() => true, () => false))) { check(`${el.list}: has checks`, false, `write tools/checks/elements/${el.list}.mjs`); continue; }
    const tag = (name, ok, info) => check(`${el.list}: ${name}`, ok, info);
    const mod = await import(file);
    tag('has an example that a table accepts', !!mod.example?.[el.list]?.length && !!benchLayout(mod.example));
    await mod.default(tag, { bench, run });
  }
}
