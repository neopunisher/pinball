// From one page to the next. The machine you leave slides out to one side, and the one you go to comes in from the other, as if
// you went along the row. Every machine is a page of its own, so the page you leave writes down where you are going, and the next
// one can say it while it loads. It also learns what you have in hand, and asks for the right buttons from the start.
import { leaves } from './full.js';

const KEY = 'pinball.way';
export let brought = null; // keys, mouse, touch or pad. null: nobody has said
const slide = (kind, way) => { document.body.classList.add(kind); document.body.style.setProperty('--way', way); };

/** You are leaving for a machine. way: -1 to the left, 1 to the right, 0 straight ahead (the page sees to that itself). hand: see `brought`. */
export function goes(name, way, hand) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ name, way, hand })); } catch { /* the browser keeps nothing: then it comes without a name */ }
  leaves(); // full screen that the browser drops with this page is to come back on the next
  if (way) slide('goes', way);
}

/** You have arrived: name what is coming. */
export function comes() {
  let said = null;
  try { said = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch { /* as above */ }
  if (!said?.name) return;
  brought = said.hand;
  const box = document.getElementById('loading');
  const name = document.createElement('b');
  name.textContent = said.name;
  box.prepend(name); // over what it is doing and how far it is
  box.classList.add('named');
  if (said.way) slide('comes', said.way);
}
