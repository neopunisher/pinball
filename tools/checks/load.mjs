// What makes a table start fast: it loads only the models it needs (src/render/needs.js), workers make its surfaces (crew.js),
// and lamps that are off cost nothing (lights.js).
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';
import { ShaderChunk } from 'three';
import { ELEMENT_LISTS } from '../../src/core/elements/index.js';
import { layout as classic } from '../../src/table/layout.js';
import { normalizeLayout } from '../../src/machine/normalize.js';
import { give, hire, settled } from '../../src/render/crew.js';
import { JOBS } from '../../src/render/grain.js';
import { RENDER, partsOf } from '../../src/render/elements/index.js';
import { KINDS, kindOf } from '../../src/render/rooms/index.js';
import { fetchNeeds, needsOf } from '../../src/render/needs.js';
import { sparing } from '../../src/render/lights.js';
import { listMachineIds, packMachine } from '../machines-lib.mjs';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

/** Every file that comes with this one, whether it is needed or not. */
async function comesWith(file, all = new Set()) {
  if (all.has(file)) return all;
  all.add(file);
  for (const node of parseAst(await readFile(file, 'utf8')).body) {
    const from = node.source?.value;
    if (from?.startsWith('.') && from.endsWith('.js')) await comesWith(fileURLToPath(new URL(from, `file://${file}`)), all);
  }
  return all;
}

const RELIEF = () => {
  const [w, h] = [40, 24];
  return { ink: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => ((i >> 4) % 7) * 36), col: null, w, h, k: 28, deep: 0.12, soft: 0.04, hollow: 0.6, worn: 0.25, finish: 'cast', tiled: false };
};
const WORK = [['finish', { finish: 'stone', n: 32 }], ['relief', RELIEF()], ['veneer', { w: 64, h: 16, cm: 12 }], ['haze', { n: 16 }], ['finish', { finish: 'wood', n: 32 }], ['relief', { ...RELIEF(), tiled: true }]];

/** Hands that are good, of which one is slow, that fail at their third piece of work, or that never come. */
function hands(kind) {
  const said = { work: 0, gone: 0 };
  let nth = 0;
  return [said, class {
    constructor() { if (kind === 'none') throw new Error('no workers here'); this.late = 0; this.slow = kind === 'uneven' && nth++ === 0; if (kind !== 'never') setTimeout(() => this.onmessage?.({ data: null })); }
    postMessage([job, spec]) {
      if (kind === 'never' || this.dead) return;
      setTimeout(() => {
        if (this.dead) return;
        if (kind === 'clumsy' && ++said.work > 2) { this.dead = true; this.onerror?.({}); return; }
        said.work += kind === 'good' || kind === 'uneven';
        this.onmessage?.({ data: JOBS[job](structuredClone(spec)) });
      }, (this.late += kind !== 'uneven' ? 4 : this.slow ? 200 : 25));
    }
    terminate() { this.dead = true; said.gone++; }
  }];
}

export default async function load(check) {
  // ---- a table loads what it needs, and nothing else ---------------------------------------------------------------------------
  const always = [...await comesWith(`${SRC}play.js`)].map((f) => f.slice(SRC.length)).filter((f) => /^render\/(elements|rooms)\/(?!index\.js)|^render\/room\.js|^render\/parts\/flights\.js/.test(f));
  check('load: no table waits for the model of a part or a room that it does not have', !always.length, always.length ? `${always.join(', ')}: something that every table needs imports it. Move what they share to a file of its own` : '');
  const first = [...await comesWith(`${SRC}main.js`)].map((f) => f.slice(SRC.length)).filter((f) => /^(render\/(?!needs|elements\/index|rooms\/index)|core\/elements|play|arcade)/.test(f));
  check('load: the page begins with a few small files', !first.length, first.join(', '));
  const unknown = ELEMENT_LISTS.filter((list) => !partsOf({ [list]: [{}] }).includes(list));
  check('load: every kind of part has a model that can be loaded', !unknown.length, unknown.length ? `src/render/elements/index.js does not name ${unknown.join(', ')}` : `${ELEMENT_LISTS.length} kinds`);
  const all = [{ id: 'classic', layout: normalizeLayout(classic), skins: [] }]; // no skin of its own has a room
  for (const id of await listMachineIds()) all.push({ ...(await packMachine(id)).machine, id });
  const needs = all.map((m) => [m.id, needsOf(m)]);
  await fetchNeeds({ parts: [...ELEMENT_LISTS, 'flights'], rooms: [...new Set(needs.flatMap(([, n]) => n.rooms))] });
  const dumb = [...ELEMENT_LISTS, 'flights'].filter((list) => typeof RENDER[list]?.build !== 'function');
  check('load: and each is one', !dumb.length, dumb.join(', '));
  const missing = needs.flatMap(([id, { parts, rooms }]) => [...parts.filter((p) => !RENDER[p]), ...rooms.filter((r) => !KINDS[r])].map((what) => `${id}: ${what}`));
  const most = needs.reduce((a, b) => (b[1].parts.length > a[1].parts.length ? b : a));
  check('load: every machine gets all it needs', !missing.length, missing.join(', ') || `${needs.length} machines, ${most[1].parts.length} kinds of parts at most (${most[0]})`);
  const meant = [['forge', 'forge'], [{ kind: 'Parlor' }, 'parlour'], ['the bedroom upstairs', 'bedroom'], [{}, 'hall'], ['', 'hall'], ['spaceship', 'hall'], ['constructor', 'hall']].filter(([say, kind]) => kindOf(say) !== kind);
  check('load: a room is found also when it is misspelt', !meant.length, meant.map(([say]) => JSON.stringify(say)).join(', '));

  // ---- surfaces that are made beside the page ----------------------------------------------------------------------------------
  const same = (a, b) => a?.length === b.length && a.every((p, i) => Buffer.compare(Buffer.from(p.buffer), Buffer.from(b[i].buffer)) === 0);
  const right = WORK.map(([job, spec]) => JOBS[job](spec));
  const { Worker } = globalThis;
  const went = [];
  try {
    for (const kind of ['good', 'uneven', 'clumsy', 'never', 'none', 'no such thing']) {
      const [said, Hand] = hands(kind);
      if (kind === 'no such thing') delete globalThis.Worker; else globalThis.Worker = Hand;
      hire(8);
      const got = [];
      let twice = 0;
      WORK.forEach(([job, spec], i) => give(job, spec, (made) => { if (got[i]) twice++; got[i] = made; }));
      await new Promise((ok) => setTimeout(ok, kind === 'good' ? 60 : 2)); // the page builds the table meanwhile
      await Promise.race([settled(), new Promise((_, fail) => setTimeout(() => fail(new Error(`${kind}: it never ends`)), 5000).unref())]);
      const wrong = right.findIndex((r, i) => !same(got[i], r));
      went.push({ kind, ok: wrong < 0 && !twice && (kind !== 'uneven' || said.work > 3) && (kind !== 'good' || (said.work === WORK.length && said.gone === 3)), said, wrong, twice });
      let now = null;
      give('haze', { n: 16 }, (made) => { now = made; });
      if (!now) went.push({ kind: `${kind}: afterwards nobody does the work at once`, ok: false });
    }
  } catch (e) { went.push({ kind: e.message, ok: false }); } finally { if (Worker) globalThis.Worker = Worker; else delete globalThis.Worker; }
  const bad = went.filter((w) => !w.ok);
  check('surfaces: the same whoever makes them, also if a worker fails, never comes or is not to be had', !bad.length, bad.length ? JSON.stringify(bad) : `${WORK.length} pieces of work, 6 kinds of help`);

  // ---- lamps ---------------------------------------------------------------------------------------------------------------------
  const { lights_fragment_begin: begin, lights_pars_begin: pars } = ShaderChunk;
  const calls = begin.match(/RE_Direct\( directLight,/g)?.length ?? 0;
  const kept = begin.match(/if \( reaches\( directLight, geometryNormal, geometryClearcoatNormal \) \) RE_Direct\( directLight,/g)?.length ?? 0;
  let throws = false;
  try { sparing('void main() {}'); } catch { throws = true; }
  check('lights: every lamp is asked whether it reaches a spot before it is worked out there', calls >= 3 && kept === calls && pars.includes('bool reaches(') && /pointLight\.color == vec3\( 0\.0 \)/.test(pars) && throws, `${kept} of ${calls} places in three.js`);
}
