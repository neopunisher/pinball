// Entry point. With ?machine=<id> you are standing at that machine and playing it;
// without it you are in the arcade room, walking along the row to pick one.
import { askList, askZip, NO_ZIP } from './machine/ask.js';

const id = new URLSearchParams(location.search).get('machine');

// Browsers keep the pages you left ready for the Back button, each with all it had on the graphics card. So a page gives that
// back when you leave it, and starts afresh if you do come back.
window.addEventListener('pagehide', () => { for (const c of document.querySelectorAll('#stage canvas')) c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); });
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

function fail(e) {
  console.error(e);
  const said = String(e?.message || e);
  const box = document.createElement('div');
  box.id = 'fatal';
  const h = document.createElement('b');
  h.textContent = id ? `Could not start "${id}"` : 'Could not open the arcade';
  const p = document.createElement('pre');
  p.textContent = /WebGL/i.test(said) ? 'This browser cannot draw in 3D right now. Switch on hardware acceleration in its settings, or try another browser'
    : /imported module|module script/i.test(said) ? 'A part of the game did not arrive. Check your connection and reload the page' : said;
  const a = document.createElement('a');
  a.href = location.pathname;
  a.textContent = 'Back to the arcade';
  box.append(h, p, a);
  document.body.append(box);
}

// The machines are fetched while the game itself is still on its way. What goes wrong with one is told by whoever plays it.
const early = !id ? askList().then((r) => r.json()).then((list) => Promise.all(list.map((m) => askZip(m.id)))) : !NO_ZIP.includes(id) && askZip(id);
if (early) early.catch(() => {});

if (id) import('./play.js').then((m) => m.boot(id)).catch(fail);
else import('./arcade.js').then((m) => m.startArcade()).then(() => setTimeout(() => import('./play.js').catch(() => {}), 1000), fail); // it is needed next
