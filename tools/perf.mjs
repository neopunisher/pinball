// What a picture costs on a phone: opens a table (or the arcade) in a browser of its own, the size of a phone, with fingers
// instead of a mouse and a processor made slower, plays it from several cameras and says what each picture took.
//
//   npm run perf -- beacon-point                        a phone: 390x844 at 3 pixels a point, the processor four times slower
//   npm run perf -- beacon-point --cams player,ball     only these cameras (default: player, ball, follow)
//   npm run perf -- beacon-point --desktop              a 1440x900 window with a mouse and the processor as it is
//   npm run perf -- beacon-point --cpu 6 --frames 300   slower still, and more pictures for each camera
//   npm run perf -- beacon-point --tier low             as a phone that the game takes for a slow one (see render/quality.js)
//   npm run perf -- arcade                              the room
//   npm run perf -- beacon-point --json                 the numbers, for a script
//
// cpu: what the page itself needs for a picture, in milliseconds: the game's step and what it tells the graphics card.
// calls, tris: draw calls and triangles, over every pass of one picture. passes: how often it changes what it draws into.
// kB: what one picture leaves behind for the garbage collector.
// gpu: what the graphics card needs for a picture, with the ball parked in the middle of the table. A computer's card is many
//      times faster than a phone's and idles through one phone picture, which cannot be timed. So every picture it draws into
//      (the screen, the shadows, the ball's mirror) gets --load times as many pixels (default 9), with the processor as it is,
//      and the pictures are drawn one right after the other. On a fast laptop that comes out near a phone's own time.
import { open } from './browser-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, d = null) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const desktop = flag('desktop');
const json = flag('json');
const [width, height] = opt('size', desktop ? '1440x900' : '390x844').split('x').map(Number);
const dpr = +opt('dpr', desktop ? 2 : 3);
const cpu = +opt('cpu', desktop ? 1 : 4);
const frames = +opt('frames', 180);
const load = Math.sqrt(+opt('load', 9)); // along one side
const cams = opt('cams', 'player,ball,follow').split(',');
const tier = opt('tier');
const id = args[0];
if (!id) { console.log('usage: npm run perf -- <machine|arcade> [--cams player,ball,follow] [--desktop] [--size 390x844] [--dpr 3] [--cpu 4] [--frames 180] [--load 9] [--tier low|mid|high] [--json]'); process.exit(1); }

// in the page: count what the renderer does
const PROBE = `
  const probe = (renderer) => {
    const gl = renderer.getContext();
    const p = { passes: 0, last: undefined };
    const set = renderer.setRenderTarget.bind(renderer);
    renderer.setRenderTarget = (t, ...more) => { if (t !== p.last) { p.passes++; p.last = t; } return set(t, ...more); };
    /** Draw n pictures with one() and say what they took. */
    p.run = (n, one) => {
      const info = renderer.info;
      const auto = info.autoReset;
      info.autoReset = false;
      const out = { cpu: 0, worst: 0, calls: 0, tris: 0, passes: 0 };
      for (let i = 0; i < n; i++) {
        info.reset();
        p.passes = 0;
        p.last = undefined;
        const t0 = performance.now();
        one();
        const took = performance.now() - t0;
        out.cpu += took / n;
        out.worst = Math.max(out.worst, took);
        out.calls += info.render.calls / n;
        out.tris += info.render.triangles / n;
        out.passes += p.passes / n;
      }
      info.autoReset = auto;
      return out;
    };
    /** Draw n pictures as fast as the card can, and wait for the last: milliseconds for each. */
    p.card = (n, one) => {
      const px = new Uint8Array(4);
      const done = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      for (let i = 0; i < 8; i++) one();
      done();
      const t0 = performance.now();
      for (let i = 0; i < n; i++) one();
      done();
      return (performance.now() - t0) / n;
    };
    return p;
  };`;

const s = await open(id === 'arcade' ? '' : id, { width, height, dpr, mobile: !desktop, query: tier ? 'tier=' + tier : '' });
const rows = [];
let about = {};
try {
  const heap = async () => (await s.send('Runtime.getHeapUsage')).usedSize;
  /** Run `code` (which returns what p.run() did) and add what the card and the garbage collector say. */
  const measure = async (name, code) => {
    await s.send('HeapProfiler.collectGarbage');
    const before = await heap();
    const r = await s.eval(code);
    const kB = (await heap() - before) / 1024 / frames;
    rows.push({ name, ...r, gpu: null, kB });
  };
  await s.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (id === 'arcade') {
    await s.until('window.__arcade && __arcade.came.length >= __arcade.spots.filter((m) => !m.add).length', 120);
    about = await s.eval(`${PROBE} const A = __arcade; window.__probe = probe(A.renderer); const r = A.renderer; return { px: [r.domElement.width, r.domElement.height], fine: r.getPixelRatio(), machines: A.came.length, textures: r.info.memory.textures, geometries: r.info.memory.geometries }`);
    await s.eval('__arcade.advance(3); return 1'); // the last machines are still on their way down from the ceiling: that is not what is measured
    await measure('at the door', `const A = __arcade; return __probe.run(${frames}, () => A.advance(1 / 60))`);
    await measure('walking', `const A = __arcade; const ids = A.spots.map((m) => m.id); let i = 0; return __probe.run(${frames}, () => { if (i++ % 45 === 0) A.walkTo(ids[(i / 45 * 3 | 0) % ids.length]); A.advance(1 / 60); })`);
  } else {
    about = await s.eval(`${PROBE}
      const P = __pinball; const v = P.view; const r = v.renderer;
      window.requestAnimationFrame = () => 0; // from here on the game moves only when it is told to: every run sees the same
      window.__probe = probe(r);
      P.plugins.disable('fx-replay', false);
      P.game.start();
      // somebody who keeps a ball on the table: plunges when one waits, and flips when one comes down to the flippers
      window.__play = (dt) => {
        const ph = P.physics;
        const waits = !!ph.waiting;
        if (waits !== !!window.__pulls && (!waits || ph.plunger.pull === 0 || ph.plunger.pull > 0.9)) P.game.plunger((window.__pulls = waits && ph.plunger.pull === 0));
        for (const f of ph.flippers) {
          const d = f.def;
          const near = ph.balls.some((b) => !b.held && !b.ride && Math.abs(b.x - (d.x + d.dir * d.len * 0.55)) < d.len * 0.6 && b.y > d.y - 2 && b.y < d.y + 7 && b.vy < 20);
          if (near !== f.pressed) P.game.flipper(d.key, near);
        }
        P.tick(dt);
      };
      for (let i = 0; i < 240; i++) __play(1 / 60);
      const q = v.quality;
      return { px: [r.domElement.width, r.domElement.height], tier: v.tier?.name ?? null, quality: Object.fromEntries(Object.entries(q).filter(([, x]) => typeof x !== 'object')), textures: r.info.memory.textures, geometries: r.info.memory.geometries, programs: r.info.programs.length, lights: v.pointLights.length, parts: P.physics.parts.size }`);
    for (const cam of cams) {
      await s.eval(`const v = __pinball.view; v.setCameraMode('${cam}'); v.camSmooth = 100; for (let i = 0; i < 30; i++) { __play(1 / 60); v.render(); } return 1`);
      await measure(cam, `const v = __pinball.view; return __probe.run(${frames}, () => { __play(1 / 60); v.render(); })`);
    }
    about.pxAfter = await s.eval('const r = __pinball.view.renderer; return [r.domElement.width, r.domElement.height]');
    about.heapMB = Math.round((await heap()) / 1048576);
    // the card's turn: the processor as it is, the ball parked, and every picture `load` times as large along each side
    await s.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await s.eval(`const P = __pinball; const v = P.view; const ph = P.physics;
      for (const f of ph.flippers) P.game.flipper(f.def.key, false);
      for (const b of [...ph.balls]) ph.removeBall(b);
      ph.spawnBall(P.layout.width * 0.5, P.layout.length * 0.45);
      v.stopReplay();
      const k = ${load};
      v.quality.dpr *= k;
      v.resize();
      const sh = v.keyLight.shadow;
      sh.mapSize.multiplyScalar(k);
      sh.map?.dispose();
      sh.map = null;
      v.cubeRT.setSize(v.cubeRT.width * k, v.cubeRT.height * k);
      v.mirrored = null;
      return 1`);
    for (const r of rows) {
      await s.eval(`const v = __pinball.view; v.setCameraMode('${r.name}'); v.camSmooth = 100; v.update(0); v.update(0); v.render(); return 1`);
      r.gpu = await s.eval(`const v = __pinball.view; return __probe.card(${Math.min(frames, 60)}, () => { v.update(0); v.render(); })`);
    }
  }
  const errors = s.errors();
  if (errors.length) about.errors = errors;
} finally {
  await s.close();
}

if (json) console.log(JSON.stringify({ id, width, height, dpr, cpu, frames, about, rows }));
else {
  console.log(`${id}: ${width}x${height} at ${dpr}, ${desktop ? 'a mouse' : 'fingers'}, processor ${cpu} times slower; ${frames} pictures each; for the card ${Math.round(load * load)} times the pixels`);
  console.log(Object.entries(about).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('   '));
  const f = (x, n = 2) => (x == null ? '   –' : x.toFixed(n)).padStart(8);
  console.log(`${'camera'.padEnd(12)}${['cpu ms', 'worst', 'calls', 'tris k', 'passes', 'kB', 'gpu ms'].map((h) => h.padStart(8)).join('')}`);
  for (const r of rows) console.log(`${r.name.padEnd(12)}${f(r.cpu)}${f(r.worst)}${f(r.calls, 0)}${f(r.tris / 1000, 0)}${f(r.passes, 1)}${f(r.kB, 1)}${f(r.gpu)}`);
}
