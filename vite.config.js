// Machines live as folders in machines/<id>/ and are always served to the game as zips, so the
// game has exactly one way of loading a table: dev zips the folder on every request (edit a JSON
// file, reload, done); the production build writes the zips into dist/machines/.
import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';
import { gamePrint } from './tools/game-print.mjs';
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
        const shared = pages[0].imports.filter((f) => !bundle[f].isEntry && pages.every((c) => c.imports.includes(f)));
        return [
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy(process.env.VITE_HOSTED) }, injectTo: 'head-prepend' },
          ...shared.map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${f}` }, injectTo: 'head' })),
        ];
      },
    },
  };
}

export default defineConfig(async () => ({
  base: './',
  // what the game is made of, as one word: a score server counts only games of its own make (src/scores.js)
  define: { 'import.meta.env.VITE_GAME': JSON.stringify(await gamePrint()) },
  plugins: [machines(), page()],
  build: { rolldownOptions: { output: { hashCharacters: 'hex' } } }, // hex, so a site's publisher can tell a hashed name
}));
