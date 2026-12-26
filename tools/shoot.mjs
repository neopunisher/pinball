// Pictures and checks from the real game in a browser of its own (see browser-lib.mjs).
//
//   npm run shoot -- beacon-point                       the table, from the player's view
//   npm run shoot -- beacon-point --cam top --out x.png  from above
//   npm run shoot -- beacon-point --at 26,49,30          close up on a spot: x, y, how far away (cm); a 4th number looks
//                                                       from the side (degrees). Several --at: x-1.png, x-2.png ...
//   npm run shoot -- beacon-point --play 12              start a game and let it run 12 s first
//   npm run shoot -- beacon-point --js "__pinball.physics.setMagnet('magnet', true)"
//   npm run shoot -- beacon-point --cam player --cost   and what it costs to draw
//   npm run shoot -- arcade                              the arcade room
//   npm run shoot -- bench --part discs                  one kind of part on a bare table (its example)
//   npm run shoot -- bench --parts '{"discs":[{"id":"d","x":26,"y":60,"r":8}]}'   any parts
//   npm run shoot -- beacon-point --verify               run the in-browser checks instead
//   npm run shoot -- --studio                            keep a browser open: until it is stopped (or idle for 20 minutes),
//                                                       every other `npm run shoot` in this folder uses it and is much faster
import { createHash } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from './browser-lib.mjs';

const USAGE = 'usage: npm run shoot -- <machine|arcade|bench> [--part list | --parts json] [--skin id] [--cam top|low|ball|player] [--at x,y,dist[,side]] [--play sec] [--js code] [--size 900x1100] [--out file.png] [--dark] [--cost] [--verify]   or   npm run shoot -- --studio';
const DOOR = join(tmpdir(), `pinball-studio-${createHash('sha1').update(fileURLToPath(new URL('..', import.meta.url))).digest('hex').slice(0, 10)}`);

/** Take one picture (or run the checks) as `argv` asks, in an open browser `s`. Returns { lines, bad }. */
async function shoot(s, argv) {
  const args = [...argv];
  const opt = (name, d = null) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
  const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
  const verify = flag('verify');
  const lit = !flag('dark');
  const cost = flag('cost');
  const [width, height] = opt('size', '900x1100').split('x').map(Number);
  const o = Object.fromEntries(['cam', 'play', 'js', 'out', 'part', 'parts', 'skin'].map((k) => [k, opt(k)]));
  const spots = [];
  for (let a; (a = opt('at')); ) spots.push(a);
  const id = args[0];
  if (!id) return { lines: [USAGE], bad: 1 };
  const parts = o.part ? JSON.stringify((await import(`./checks/elements/${o.part}.mjs?${Date.now()}`)).example) : o.parts;
  const lines = [];
  let bad = 0;
  let own = 0; // one of the checks takes the graphics card away on purpose
  await s.size(width, height);
  await s.goto(id === 'arcade' ? '' : id, parts ? 'parts=' + encodeURIComponent(parts) : '');
  if (verify) {
    const res = await s.eval(id === 'arcade' ? "const { run } = await import('/src/dev/room.js'); return await run(__arcade)" : 'return await __pinball.verify()');
    if (id !== 'arcade' && id !== 'bench') {
      // The game that the checks played in the browser, with keys, once more here where there is none: what a server does
      // with a score that is sent to it. The same game has to come out, or no score of this machine could be checked.
      const tape = await s.eval('return __pinball.checkedTape || null');
      const { verify: again } = await import('./tape-lib.mjs');
      const v = tape ? await again(tape) : { ok: false, why: 'the checks left no tape' };
      res.push({ name: 'the game that was written down in this browser is the same game without one, as a server plays it to check a score', ok: v.ok && JSON.stringify(v.scores ?? [v.score]) === JSON.stringify(tape.result.scores), info: v.ok ? `${v.scores ?? v.score} on step ${v.steps}, played again in ${v.ms} ms` : v.why });
    }
    for (const r of res) lines.push(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  ${r.info}`);
    bad = res.filter((r) => !r.ok).length;
    own = res.filter((r) => r.name.includes('graphics card is taken away')).length;
    lines.push(bad ? `\n${bad} FAILED` : `\nall ${res.length} passed`);
  } else {
    if (id === 'arcade') await s.eval('__arcade.advance(3); return 1'); // the last machines have only just been loaded, and are still on their way down
    else {
      if (o.skin) await s.eval(`__pinball.applySkin('${o.skin}'); return 1`);
      if (+o.play) {
        await s.eval(`const P = __pinball; P.plugins.disable('fx-replay', false); P.game.start(); P.advance(0.6); P.game.plunger(true); P.advance(0.95); P.game.plunger(false); P.advance(${+o.play}); return 1`);
      } else if (lit) await s.eval("const P = __pinball; P.plugins.disable('fx-lightshow', false); P.lamps.allOff(); P.lamps.shows = []; return 1");
      if (o.cam) await s.eval(`__pinball.view.setCameraMode('${o.cam}'); __pinball.view.camSmooth = 100; return 1`);
      if (o.js) await s.eval(o.js + '; return 1');
    }
    const out = o.out || `${id}.png`;
    for (const [i, at] of (spots.length ? spots : [null]).entries()) {
      if (at) {
        const [x, y, d, side = 0] = at.split(',').map(Number);
        const a = (side * Math.PI) / 180;
        await s.eval(`const v = __pinball.view; v.cameraModes.set('spot', (w) => { w.camTarget.copy(w.toWorld(w.P(${x} + ${d * 0.62 * Math.sin(a)}, ${y} - ${d * 0.62 * Math.cos(a)}, ${d * 0.78}))); w.camLookTarget.copy(w.toWorld(w.P(${x}, ${y}, 0))); w.camSmooth = 100; }); v.camMode = 'spot'; return 1`);
      }
      if (id !== 'arcade') await s.eval('__pinball.advance(0.12); return 1');
      await s.sleep(150);
      lines.push('wrote ' + (await s.shot(spots.length > 1 ? out.replace(/(\.\w+)$/, `-${i + 1}$1`) : out)));
    }
  }
  if (cost && id !== 'arcade') {
    const c = await s.eval(`const v = __pinball.view; const r = v.renderer; const info = r.info; const shadow = r.shadowMap.autoUpdate; const auto = info.autoReset; info.autoReset = r.shadowMap.autoUpdate = false; info.reset(); r.render(v.scene, v.camera);
      const out = { calls: info.render.calls, tris: info.render.triangles }; info.reset(); info.autoReset = auto; r.shadowMap.autoUpdate = shadow; let n = 0; v.tableRoot.traverse((o) => { if (o.isMesh) n++; }); return { ...out, n, textures: info.memory.textures }`);
    lines.push(`cost of this view, without shadows: ${c.calls} draw calls, ${c.tris} triangles; ${c.n} meshes on the table, ${c.textures} textures`);
  }
  for (const e of s.errors().filter((e) => !(verify && e.includes('broken-one')))) { lines.push('page error: ' + e); bad++; } // that one is broken on purpose: see src/dev/room.js
  if ((await s.lost()) > own) { lines.push(LOST); bad++; }
  return { lines, bad };
}

const LOST = 'page error: the page lost the graphics card meanwhile';
const SPOILED = /graphics card|WebGL context|context loss|navigated or closed/i; // the last: a page starts afresh when the card stays away
/** The same, but when the graphics card fails under the browser `b.s`, which Chrome then shuts out, go on in a new one. */
async function insist(b, argv) {
  for (let left = argv.includes('--verify') ? 1 : 2; ; left--) {
    const r = await shoot(b.s, argv).catch(async (e) => ({ lines: [String(e.message || e), ...((await b.s.lost().catch(() => 1)) ? [LOST] : [])], bad: 1 }));
    if (!r.bad || !left || !r.lines.some((l) => !/^(PASS|FAIL)/.test(l) && SPOILED.test(l))) return r;
    await b.s.close();
    b.s = await open('classic');
  }
}

/** Keep one browser open and take the pictures that other runs of this tool send to our door. */
async function studio() {
  const b = { s: await open('classic') };
  let queue = Promise.resolve();
  let idle;
  const close = async () => { clearTimeout(idle); await rm(DOOR, { force: true }); await b.s.close(); process.exit(0); };
  const rest = () => b.s.send('Page.navigate', { url: 'about:blank' }).catch(() => {}); // an open game would keep drawing for nobody
  const wait = () => { clearTimeout(idle); idle = setTimeout(close, 20 * 60e3); };
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d)).on('end', () => {
      wait();
      queue = queue.then(() => insist(b, JSON.parse(body))).catch((e) => ({ lines: [String(e.message || e)], bad: 1 })).then((r) => { res.end(JSON.stringify(r)); return rest(); });
    });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  await writeFile(DOOR, String(server.address().port));
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, close);
  wait();
  await rest();
  console.log('the studio is open');
}

const argv = process.argv.slice(2);
if (argv.includes('--studio')) await studio();
else {
  const out = argv.indexOf('--out');
  if (out >= 0) argv[out + 1] = resolve(argv[out + 1]);
  const port = await readFile(DOOR, 'utf8').catch(() => null);
  let r = port && (await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(argv) }).then((x) => x.json(), () => null));
  if (!r) {
    const b = { s: await open(argv.includes('arcade') ? '' : 'classic') };
    try { r = await insist(b, argv); } finally { await b.s.close(); }
  }
  console.log(r.lines.join('\n'));
  process.exit(r.bad ? 1 : 0);
}
