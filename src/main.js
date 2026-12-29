// Entry point. With ?machine=<id> you are standing at that machine and playing it;
// without it you are in the arcade room, walking along the row to pick one.
import './core/sums.js'; // sums that come out the same everywhere: before anything here is worked out
import { recall } from './core/store.js';
import { askList, askZip, NO_ZIP } from './machine/ask.js';
import { reach } from './loading.js';
import { fetchNeeds } from './render/needs.js';
import { comes } from './way.js';
import NEEDS from 'virtual:needs'; // machine → what it needs of the game, as the site was built (vite.config.js)

const id = new URLSearchParams(location.search).get('machine');

// Browsers keep the pages you left ready for the Back button, each with all it had on the graphics card. So a page gives that
// back when you leave it. If you do come back, a game in progress has its picture drawn again (see render/lost.js) and waits
// for you, and anything else starts afresh.
const given = [];
window.addEventListener('pagehide', () => {
  for (const canvas of document.querySelectorAll('#stage canvas')) {
    const gl = canvas.getContext('webgl2');
    const card = gl?.getExtension('WEBGL_lose_context');
    card?.loseContext();
    if (card) given.push({ gl, card });
  }
});
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  if (['attract', 'over'].includes(window.__pinball?.game.state.mode ?? 'over')) return location.reload();
  for (const { gl, card } of given.splice(0)) {
    const timer = setInterval(() => (gl.isContextLost() ? card.restoreContext() : clearInterval(timer)), 100); // it may be asked for only once the page has heard of the loss
  }
});

/** Why the browser lets this page draw nothing in 3D, or null if it does. */
function refused() {
  const canvas = document.createElement('canvas');
  let why = 'no reason given';
  canvas.addEventListener('webglcontextcreationerror', (e) => { why = e.statusMessage || why; });
  const gl = canvas.getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext(); // a page may have only a few of them
  return gl ? null : why;
}

function fail(e) {
  console.error(e);
  const said = String(e?.message || e);
  const box = document.createElement('div');
  box.id = 'fatal';
  const h = document.createElement('b');
  h.textContent = id ? `Could not start "${id}"` : 'Could not open the arcade';
  const p = document.createElement('pre');
  const why = /WebGL/i.test(said) && refused();
  // after an accident with the graphics card Chrome keeps a page away from it for two minutes
  if (why) setInterval(() => { if (!document.hidden && !refused()) location.reload(); }, 3000);
  p.textContent = /context loss|blocked/i.test(why) ? 'The graphics card had to start anew, and the browser gives it a rest. This page goes on by itself in a minute or two'
    : /WebGL/i.test(said) ? 'This browser cannot draw in 3D right now. Switch on hardware acceleration in its settings, or try another browser'
    : /imported module|module script/i.test(said) ? 'A part of the game did not arrive. Check your connection and reload the page' : said.replaceAll('\n', '\n\n');
  const a = document.createElement('a');
  a.href = location.pathname;
  a.textContent = 'Back to the arcade';
  box.append(h, p, a);
  document.body.append(box);
  a.focus(); // Enter brings a player without a mouse back
}

// The machine you will see first is fetched while the game itself is still on its way. In the arcade that is the one you played
// last; all the others would hold up the game on a slow line. What goes wrong with one is told by whoever plays it.
const { lastMachine } = recall('pinball.prefs', {});
const early = !id ? askList().then((r) => r.json()).then((list) => list.some((m) => m.id === lastMachine) && askZip(lastMachine)) : !NO_ZIP.includes(id) && askZip(id);
if (early) early.catch(() => {});

if (id) comes();
reach(0.03, 0.4); // the game itself is on its way: the largest part of what a slow line has to bring
/** The game, and the models that only this machine needs. A machine that did not come with the site names them itself, once it is here. */
const game = (machine) => { if (Object.hasOwn(NEEDS, machine)) fetchNeeds(NEEDS[machine]).catch(() => {}); return import('./play.js'); };
if (id) game(id).then((m) => m.boot(id)).catch(fail);
else import('./arcade.js').then((m) => m.startArcade()).then(() => setTimeout(() => game(lastMachine).catch(() => {}), 1000), fail); // it is needed next
