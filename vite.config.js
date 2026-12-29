// Machines live as folders in machines/<id>/ and are always served to the game as zips, so the
// game has exactly one way of loading a table: dev zips the folder on every request (edit a JSON
// file, reload, done); the production build writes the zips into dist/machines/.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { gamePrint } from './tools/game-print.mjs';
import { normalizeLayout } from './src/machine/normalize.js';
import { needsOf } from './src/render/needs.js';
import { layout as classic } from './src/table/layout.js';
import { listMachineIds, machineIndex, packMachine } from './tools/machines-lib.mjs';

function machines() {
  return {
    name: 'pinball-machines',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith('/machines/')) return next();
        try {
          if (url === '/machines/index.json') {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            return res.end(JSON.stringify(await machineIndex()));
          }
          const m = url.match(/^\/machines\/([a-z0-9-]+)\.pinball\.zip$/);
          if (!m) return next();
          const { bytes } = await packMachine(m[1]);
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader('Cache-Control', 'no-store');
          res.end(Buffer.from(bytes));
        } catch (e) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(String(e.message));
        }
      });
    },
    async generateBundle() {
      // every copy of the game carries its terms and the credits it owes
      for (const f of ['LICENSE.txt', 'THIRD-PARTY.txt']) this.emitFile({ type: 'asset', fileName: f, source: await readFile(new URL(f, import.meta.url)) });
      for (const id of await listMachineIds()) {
        const { bytes } = await packMachine(id);
        this.emitFile({ type: 'asset', fileName: `machines/${id}.pinball.zip`, source: bytes });
      }
      this.emitFile({ type: 'asset', fileName: 'machines/index.json', source: JSON.stringify(await machineIndex()) });
    },
  };
}

/**
 * 'virtual:needs': for every machine that comes with the site, which models of parts and which room it needs. So a page can ask
 * for them at once, and not only when it has read the machine. The dev server says nothing: there a folder may change any time.
 */
function needs() {
  let built = false;
  return {
    name: 'pinball-needs',
    configResolved(config) { built = config.command === 'build'; },
    resolveId: (id) => (id === 'virtual:needs' ? '\0virtual:needs' : null),
    async load(id) {
      if (id !== '\0virtual:needs') return null;
      if (!built) return 'export default {}';
      const all = await Promise.all((await listMachineIds()).map(async (m) => [m, needsOf((await packMachine(m)).machine)]));
      all.push(['classic', needsOf({ layout: normalizeLayout(classic), skins: [] })]); // it has no zip, and its skins no room
      return `export default ${JSON.stringify(Object.fromEntries(all))}`;
    },
  };
}

// A score server at another address than the site's own (VITE_SCORES=https://scores.example.com): the one the page may call.
const scores = /^https?:\/\//.test(process.env.VITE_SCORES || '') ? new URL(process.env.VITE_SCORES).origin : '';

/**
 * What the built page may load: its own files, and what a machine brings in its zip. So even a machine that gets past the scan
 * cannot make a player's browser call another server. Only a copy where people add plugins by their address may load those,
 * and only a copy with a score server elsewhere may call that one.
 */
const policy = (hosted) => Object.entries({
  default: "'none'",
  script: `'self' blob:${hosted ? '' : ' https:'}`,
  style: "'self' 'unsafe-inline'",
  img: "'self' blob: data:",
  media: 'blob:',
  connect: `'self' blob:${scores ? ` ${scores}` : ''}`,
}).map(([what, from]) => `${what}-src ${from}`).concat("base-uri 'none'", "form-action 'none'").join('; ');

function page() {
  return {
    name: 'pinball-page',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        // what the arcade and the table both need, three.js above all: fetch it along with the page, not after its first script has run
        const pages = Object.values(bundle).filter((c) => c.isDynamicEntry && /src\/(play|arcade)\.js$/.test(c.facadeModuleId));
        const shared = new Set(pages[0].imports.filter((f) => !bundle[f].isEntry && pages.every((c) => c.imports.includes(f))));
        for (const f of shared) for (const to of bundle[f].imports) if (!bundle[to].isEntry) shared.add(to);
        return [
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy(process.env.VITE_HOSTED) }, injectTo: 'head-prepend' },
          ...[...shared].map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${f}` }, injectTo: 'head' })),
        ];
      },
    },
  };
}

const HEX = { hashCharacters: 'hex' }; // so a site's publisher can tell a hashed name

/**
 * Which file of the built site a source file goes into. What every table needs is one file, and what the arcade needs as well
 * another: left to itself the bundler would cut both to pieces, wherever a model that few tables have shares something with them.
 */
function chunkOf() {
  let has = null;
  return (id, graph) => {
    if (!has) {
      const closure = (file) => {
        const all = new Set([fileURLToPath(new URL(file, import.meta.url))]);
        for (const m of all) for (const to of graph.getModuleInfo(m)?.importedIds ?? []) all.add(to);
        return all;
      };
      has = { page: closure('src/main.js'), table: closure('src/play.js'), arcade: closure('src/arcade.js') };
    }
    if (has.page.has(id) || !has.table.has(id) || id.endsWith('/src/play.js')) return null;
    return has.arcade.has(id) ? 'both' : 'table';
  };
}

export default defineConfig(async () => ({
  base: './',
  // what the game is made of, as one word: a score server counts only games of its own make (src/scores.js)
  define: { 'import.meta.env.VITE_GAME': JSON.stringify(await gamePrint()) },
  plugins: [machines(), needs(), page()],
  build: { rolldownOptions: { output: { ...HEX, codeSplitting: { includeDependenciesRecursively: false, groups: [{ name: chunkOf(), debugName: 'both, table' }] } } } },
  worker: { rolldownOptions: { output: HEX } },
}));
