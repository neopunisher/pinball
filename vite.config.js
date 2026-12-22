// Machines live as folders in machines/<id>/ and are always served to the game as zips, so the
// game has exactly one way of loading a table: dev zips the folder on every request (edit a JSON
// file, reload, done); the production build writes the zips into dist/machines/.
import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';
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
          res.setHeader('Content-Type', 'text/plain');
          res.end(String(e.message));
        }
      });
    },
    async generateBundle() {
      // every copy of the game carries its terms and the credits it owes
      for (const f of ['LICENSE.txt', 'THIRD-PARTY.txt']) this.emitFile({ type: 'asset', fileName: f, source: await readFile(new URL(f, import.meta.url)) });
      this.emitFile({ type: 'asset', fileName: 'machines/index.json', source: JSON.stringify(await machineIndex()) });
      for (const id of await listMachineIds()) {
        const { bytes } = await packMachine(id);
        this.emitFile({ type: 'asset', fileName: `machines/${id}.pinball.zip`, source: bytes });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [machines()],
  build: { rolldownOptions: { output: { hashCharacters: 'hex' } } }, // hex, so a site's publisher can tell a hashed name
});
