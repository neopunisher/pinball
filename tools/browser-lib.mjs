// Drives a throwaway headless Chrome over its debugging protocol, with nothing to install: Node has a
// WebSocket client, and Chrome is already on the machine. Every caller gets its own browser, its own
// profile and its own copy of the dev server on a free port, so checks can run side by side.
//
//   const s = await open('beacon-point', { width: 900, height: 1100 });
//   await s.eval('__pinball.advance(2)');
//   await s.shot('out.png');
//   await s.close();
import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createServer, preview } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROMES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function findChrome() {
  for (const p of CHROMES) if (p && (await access(p).then(() => true, () => false))) return p;
  throw new Error('Chrome was not found. Install it, or set CHROME_PATH to the program.');
}

const CACHE = 'pinball-vite-'; // and the number of the process
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
/** Throw away the caches (5 MB each) of runs that are over, also of those that were killed. */
async function sweep() {
  const over = (await readdir(tmpdir())).filter((name) => name.startsWith(CACHE) && !alive(+name.slice(CACHE.length)));
  await Promise.all(over.map((name) => rm(join(tmpdir(), name), { recursive: true, force: true }).catch(() => {})));
}

/** A dev server of our own on a free port (never the one on 5173 that a person may be playing on). */
export async function serve() {
  await sweep();
  const cacheDir = join(tmpdir(), `${CACHE}${process.pid}`);
  const server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.js'), logLevel: 'error', cacheDir, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
  await server.listen();
  return {
    url: `http://127.0.0.1:${server.httpServer.address().port}/`,
    /** Notice files that changed since the last page (nothing is watched). */
    fresh: () => server.moduleGraph.invalidateAll(),
    close: async () => { await server.close(); await rm(cacheDir, { recursive: true, force: true }).catch(() => {}); },
  };
}

/**
 * The game as it is built for a site (minified, in chunks, its machines as zips), served from a folder of its own: what
 * players really get. Pass its `url` to open(). The build may do to the code what the dev server does not.
 */
export async function serveBuilt() {
  const outDir = await mkdtemp(join(tmpdir(), 'pinball-built-'));
  const common = { root: ROOT, configFile: join(ROOT, 'vite.config.js'), logLevel: 'error' };
  await build({ ...common, build: { outDir, emptyOutDir: true } });
  const server = await preview({ ...common, build: { outDir }, preview: { port: 0, host: '127.0.0.1', open: false } });
  const { port } = server.httpServer.address();
  return { url: `http://127.0.0.1:${port}/`, close: async () => { await server.close(); await rm(outDir, { recursive: true, force: true }).catch(() => {}); } };
}

// Chrome lives on when the script that started it is killed, and goes on drawing. This shell starts it, and stops it as soon
// as the pipe to the script breaks, for whatever reason. Then it throws away the profile (60 MB, often in memory).
const LEASH = 'dir=$1; shift; exec 3<&0; "$@" 3<&- & pid=$!; (cat <&3 >/dev/null; kill $pid 2>/dev/null) & wait $pid; for i in 1 2 3 4 5; do rm -rf "$dir" 2>/dev/null && break; sleep 0.3; done';

async function chrome({ width, height, dpr }) {
  const bin = await findChrome();
  const dir = await mkdtemp(join(tmpdir(), 'pinball-chrome-'));
  // away from a Mac: drawn by the processor, unless CHROME_GL names what the graphics card speaks ('vulkan', 'gl-egl')
  const card = process.env.CHROME_GL || (process.platform === 'darwin' ? 'metal' : 'swiftshader');
  const gl = [`--use-angle=${card}`, ...(process.platform === 'darwin' ? [] : ['--no-sandbox']), ...(card === 'swiftshader' ? ['--enable-unsafe-swiftshader'] : [])];
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${width},${height}`, `--force-device-scale-factor=${dpr}`, '--ignore-gpu-blocklist', ...gl, '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-extensions', 'about:blank'];
  const proc = process.platform === 'win32' ? spawn(bin, args, { stdio: 'ignore' }) : spawn('/bin/sh', ['-c', LEASH, 'sh', dir, bin, ...args], { stdio: ['pipe', 'ignore', 'ignore'] });
  const kill = async () => {
    const gone = new Promise((ok) => { if (proc.exitCode !== null || proc.signalCode) ok(); else proc.once('exit', ok); });
    if (proc.stdin) proc.stdin.end(); else proc.kill('SIGTERM');
    await Promise.race([gone, sleep(3000).then(() => proc.kill('SIGKILL'))]);
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
  };
  // Chrome writes the port it picked into its profile
  for (let i = 0; i < 200; i++) {
    const text = await readFile(join(dir, 'DevToolsActivePort'), 'utf8').catch(() => '');
    if (text.includes('\n')) return { port: +text.split('\n')[0], kill };
    if (proc.exitCode !== null) break;
    await sleep(50);
  }
  await kill();
  throw new Error('Chrome did not start');
}

/** Open a machine ("beacon-point", "classic") or the arcade ('') and wait until it is running. */
export async function open(machine = '', { width = 900, height = 1100, dpr = 1, url = null, query = '', mobile = false, wait = true } = {}) {
  const server = url ? null : await serve();
  const br = await chrome({ width, height, dpr }).catch(async (e) => { await server?.close(); throw e; });
  const targets = await (await fetch(`http://127.0.0.1:${br.port}/json/list`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = () => fail(new Error('could not attach to Chrome')); });
  let n = 0;
  const waiting = new Map();
  const logs = [];
  const told = new Map(); // what a caller wants to hear of: see on()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); if (d.error) w?.fail(new Error(d.error.message)); else w?.ok(d.result); return; }
    told.get(d.method)?.(d.params);
    if (d.method === 'Runtime.consoleAPICalled') logs.push({ level: d.params.type, text: d.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ') });
    if (d.method === 'Runtime.exceptionThrown') logs.push({ level: 'error', text: d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text });
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push({ level: 'error', text: `${d.params.entry.text} ${d.params.entry.url || ''}` });
  };
  const send = (method, params = {}) => new Promise((ok, fail) => { const id = ++n; waiting.set(id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); });
  await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable'].map((m) => send(m)));
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__lost = 0; addEventListener('webglcontextlost', () => window.__lost++, true);" });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const base = url || server.url;
  const s = {
    logs,
    url: base,
    send,
    errors: () => logs.filter((l) => l.level === 'error').map((l) => l.text),
    /** Hear what the browser tells by itself, e.g. 'Page.screencastFrame'. One listener for each kind. */
    on: (method, fn) => told.set(method, fn),
    /** How often this page has lost the graphics card, because its driver started anew. */
    lost: () => s.eval('return window.__lost'),
    /** Run JavaScript in the page and return its (JSON) value. `await` works. */
    async eval(code) {
      const r = await send('Runtime.evaluate', { expression: `(async () => { ${/\breturn\b|;/.test(code) ? code : `return (${code})`} })()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(id, q = '') {
      const p = new URLSearchParams(q);
      if (id) p.set('machine', id);
      server?.fresh();
      logs.length = 0;
      await send('Page.navigate', { url: base + (p.size ? '?' + p : '') });
      if (wait) await s.until(id ? 'window.__pinball' : 'window.__arcade', 60);
      return s;
    },
    async until(expr, sec = 20) {
      for (let i = 0; i < sec * 20; i++) {
        if (await s.eval(`return !!(${expr})`).catch(() => false)) return;
        const crash = s.errors().find((t) => /\b[A-Z]\w*Error\b/.test(t));
        if (crash) throw new Error(`the page crashed: ${crash}`);
        await sleep(50);
      }
      throw new Error(`timed out waiting for ${expr}\n${s.errors().join('\n')}`);
    },
    size: (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }),
    async shot(path, clip = null) {
      const r = await send('Page.captureScreenshot', { format: path.endsWith('.jpg') ? 'jpeg' : 'png', ...(path.endsWith('.jpg') ? { quality: 88 } : {}), ...(clip ? { clip: { ...clip, scale: clip.scale || 1 } } : {}) });
      await writeFile(path, Buffer.from(r.data, 'base64'));
      return path;
    },
    key: (code, down = true) => send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code }),
    async tap(code, ms = 60) { await s.key(code, true); await sleep(ms); await s.key(code, false); },
    async click(x, y) { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
    sleep,
    async close() { ws.close(); await br.kill(); await server?.close(); },
  };
  try {
    await s.goto(machine, query);
  } catch (e) {
    await s.close();
    throw e;
  }
  return s;
}
