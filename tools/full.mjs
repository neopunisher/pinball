// Full screen as a player gets it: with real keys and a real mouse, from the arcade to a table and out again.
// A browser gives full screen only in answer to a key or a click, and drops it with the page. Chrome without a window gives
// it to nobody ("not granted"), so here its side is played by a stand-in that is just as strict: nothing without a key
// or click that the browser itself counts, and gone with the page. The keys, the pages, what is kept from one page to
// the next and the pointer are Chrome's own.
//   npm run full                     from the arcade to a table and back out of full screen
//   npm run full -- night-train      at that table (the house table if none is named)
//   npm run full -- --built          on the built site
import { open, serveBuilt } from './browser-lib.mjs';

const args = process.argv.slice(2);
const built = args.includes('--built');
const id = args.find((a) => !a.startsWith('--')) || 'classic';

let bad = 0;
const check = (label, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${info}`); };

const BROWSER = `(() => {
  let el = null;
  const tell = () => document.dispatchEvent(new Event('fullscreenchange'));
  Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get: () => true });
  Object.defineProperty(Document.prototype, 'fullscreenElement', { configurable: true, get: () => el });
  Element.prototype.requestFullscreen = function () {
    if (!navigator.userActivation.isActive) return Promise.reject(new TypeError('not in answer to a key or click'));
    el = this; tell(); return Promise.resolve();
  };
  Document.prototype.exitFullscreen = function () { el = null; tell(); return Promise.resolve(); };
})()`;

const site = built ? await serveBuilt() : null;
const s = await open('', { width: 1280, height: 800, url: site?.url, wait: false });
try {
  await s.send('Page.addScriptToEvaluateOnNewDocument', { source: BROWSER });
  await s.goto('');
  await s.until('window.__arcade', 60);
  const full = () => s.eval('return !!document.fullscreenElement');
  const wish = () => s.eval("return sessionStorage.getItem('pinball.full')");
  const pointer = (css) => s.eval(`return getComputedStyle(document.querySelector('${css}')).cursor`);
  const move = (x, y) => s.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const settle = (ms = 400) => s.sleep(ms);

  // ---- in the arcade ----
  const hint = await s.eval("return document.querySelector('.arcade-hint').innerText");
  await s.tap('KeyG');
  await settle();
  check('arcade: G fills the screen, and the hint says so', (await full()) && /G\s+full screen/.test(hint), `full ${await full()}, wish ${await wish()}, hint "${hint.replace(/\s+/g, ' ')}"`);
  await s.sleep(2800);
  const gone = await pointer('#stage');
  await move(300, 300);
  await settle(100);
  const back = await pointer('#stage');
  check('arcade: the pointer goes when the mouse lies still, and is back when it moves', gone === 'none' && back !== 'none', `${gone}, then ${back}`);

  // ---- walk up to a machine and play it: a new page ----
  await s.eval(`__arcade.walkTo('${id}'); __arcade.advance(4); return 1;`);
  await s.until(`__arcade.selected === '${id}'`, 20);
  await s.tap('Enter');
  await s.until(`window.__pinball && new URLSearchParams(location.search).get('machine') === '${id}'`, 60);
  await settle();
  const dropped = !(await full());
  const kept = await wish();
  const card = await s.eval('return __pinball.ui.card');
  await s.tap('Enter'); // the first key on the new page: it closes the card or starts a game, and it fills the screen again
  await settle();
  check('at the table: the browser dropped full screen with the old page, and the first key has it again', dropped && kept === '1' && (await full()), `dropped ${dropped}, wish ${kept}, the card was ${card ? 'open' : 'closed'}, full after Enter ${await full()}`);

  // ---- the pointer at the table ----
  await s.eval('if (__pinball.ui.over) __pinball.ui.goOn(); return 1;');
  await move(640, 400);
  await settle(100);
  const shown = await pointer('#stage');
  await s.tap('KeyZ');
  await settle(150);
  const played = await pointer('#stage');
  await move(660, 420);
  await settle(100);
  const moved = await pointer('#stage');
  await s.sleep(2800);
  const rested = await pointer('#stage');
  await s.tap('Tab');
  await settle(150);
  const menu = await s.eval('return __pinball.ui.menu');
  const open_ = await pointer('#drawer');
  await s.sleep(2800);
  const stays = await pointer('#drawer');
  const says = await s.eval("return [...document.querySelectorAll('#drawer button')].map((b) => b.textContent).filter((t) => /full screen/i.test(t)).join()");
  await s.eval('__pinball.ui.toggle(); return 1;');
  await s.tap('KeyZ');
  await settle(150);
  const closed = await pointer('#stage');
  check('at the table: the pointer is there after a move, goes with a key and after a rest, and stays while the menu is open',
    shown !== 'none' && played === 'none' && moved !== 'none' && rested === 'none' && menu && open_ !== 'none' && stays !== 'none' && closed === 'none' && says === 'Leave full screen',
    `moved: ${shown}, a flipper: ${played}, moved: ${moved}, rested: ${rested}, menu ${menu ? 'open' : 'closed'}: ${open_} and ${stays}, its button "${says}", closed and a flipper: ${closed}`);

  // ---- and out of it ----
  await s.tap('KeyG');
  await settle(600);
  const out = !(await full());
  const forgot = await wish();
  const seen = await pointer('#stage');
  await s.tap('KeyZ');
  await settle();
  check('G leaves it, the pointer is back, and no later key fills the screen again', out && forgot === null && seen !== 'none' && !(await full()), `full ${!out}, wish ${forgot}, pointer ${seen}, full after a flipper ${await full()}`);

  const errors = s.errors().filter((t) => !/list of machines/.test(t));
  check('no errors on the page', !errors.length, errors.join(' | '));
} finally {
  await s.close();
  await site?.close();
}
console.log(bad ? `\n${bad} FAILED` : '\nfull screen works');
process.exit(bad ? 1 : 0);
