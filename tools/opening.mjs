// How a page opens: the pictures a player gets to see from the moment the page is asked for, and what its bar says. The
// pictures come from the browser's own screen, so there are some also while the page is busy building and answers no question.
//
//   npm run opening -- arcade                     the room, for somebody who is new
//   npm run opening -- arcade --last beacon-point  for somebody who played that machine last, and comes back to it
//   npm run opening -- beacon-point                a table
//   npm run opening -- beacon-point --from "Beacon Point"   as you come to it from the arcade, which says its name
//   npm run opening -- beacon-point --from "Beacon Point" --side   as you come to it from the machine beside it: it slides in when it is done
//   npm run opening -- arcade --phone --cpu 4      390x844 with fingers, the processor four times slower
//   npm run opening -- arcade --calm               for somebody who has asked for less motion
//   npm run opening -- arcade --for 8 --out dir    watch for 8 seconds (default 5), pictures into dir (default: opening/)
//
// A line for each change: when (ms), what the bar says (per cent, and how long it really is on the screen), its words, how
// many machines stand, and how many pictures the screen was given since the line before. Pictures while the bar's number
// does not change are the proof that the bar moves while the page is busy.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { open } from './browser-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, d = null) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const phone = flag('phone');
const calm = flag('calm');
const [width, height] = opt('size', phone ? '390x844' : '1280x800').split('x').map(Number);
const cpu = +opt('cpu', 1);
const secs = +opt('for', 5);
const last = opt('last');
const from = opt('from');
const side = flag('side');
const out = resolve(opt('out', 'opening'));
const id = args[0];
if (!id) { console.log('usage: npm run opening -- <machine|arcade> [--last machine] [--from name] [--side] [--phone] [--size 1280x800] [--cpu 4] [--calm] [--for 5] [--out dir]'); process.exit(1); }

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const s = await open('classic', { width, height, mobile: phone });
let bad = 0;
try {
  // what the page before left behind: where the player has been, and where they say they are going
  await s.eval(`localStorage.clear(); sessionStorage.clear();
    ${last ? `localStorage.setItem('pinball.prefs', JSON.stringify({ lastMachine: ${JSON.stringify(last)} }));` : ''}
    ${from ? `sessionStorage.setItem('pinball.way', JSON.stringify({ name: ${JSON.stringify(from)}, way: ${side ? 1 : 0}, hand: 'keys' }));` : ''}
    return 1`);
  if (calm) await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await s.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  let t0 = 0;
  let shots = 0;
  const saved = [];
  s.on('Page.screencastFrame', ({ data, sessionId }) => {
    s.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!t0) return;
    shots++;
    saved.push(writeFile(`${out}/${String(Date.now() - t0).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')));
  });
  await s.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
  t0 = Date.now();
  await s.send('Page.navigate', { url: s.url + (id === 'arcade' ? '' : '?machine=' + encodeURIComponent(id)) });
  const ASK = `const $ = (css) => document.querySelector(css); const fill = $('#loading .bar i');
    return { bar: getComputedStyle($('#loading')).display === 'none' ? null : +$('#loading .bar').getAttribute('aria-valuenow'), long: fill ? Math.round(100 * new DOMMatrixReadOnly(getComputedStyle(fill).transform).a) : null,
      says: $('#loading span')?.textContent, stand: $('.arcade-meter span')?.textContent.match(/\\d+ of \\d+/)?.[0] ?? null, ready: !!(window.__arcade || window.__pinball) }`;
  let was = '';
  let ready = 0;
  while (Date.now() - t0 < secs * 1000) {
    const asked = Date.now() - t0;
    const r = await s.eval(ASK).catch(() => null); // the page before, or one that is on its way
    const at = Date.now() - t0;
    if (r) {
      const { long, ...rest } = r;
      const now = JSON.stringify(rest);
      if (now !== was) {
        was = now;
        console.log(`${String(at).padStart(5)} ms  ${r.bar == null ? 'no bar ' : `bar ${String(r.bar).padStart(3)}% (${String(long).padStart(3)}% long)  ${r.says}`}${r.stand ? `  ${r.stand} stand` : ''}${r.ready ? '  ready' : ''}  ${at - asked > 100 ? `[busy for ${at - asked} ms] ` : ''}[${shots} pictures]`);
        shots = 0;
      }
      if (r.ready && !ready) ready = at;
    }
    await s.sleep(30);
  }
  await s.send('Page.stopScreencast');
  await Promise.all(saved);
  console.log(`\n${ready ? `ready after ${ready} ms` : 'not ready in time'}; ${saved.length} pictures in ${out}`);
  for (const e of s.errors()) { console.log('page error: ' + e); bad++; }
  if (!ready) bad++;
} finally {
  await s.close();
}
process.exit(bad ? 1 : 0);
