// Hands that make a table's surfaces while the page builds the table itself. A table has some eighty pictures of grain and of
// moulded relief, half a second's work for a phone; the page only draws what is on them and hands that over.
//
//   hire()               before a table is built: workers come, and give() is done by them
//   give(job, spec, to)  one of the JOBS in grain.js. to(pictures) is called when they are made: at once if nobody is hired
//   settled()            when everything is made; then the hands go again. The page helps with what nobody has begun
//
// The page that builds a table has no time to listen, so every hand is told at once all it is to do. Whatever goes wrong with
// one (a browser without workers, a script that does not arrive), the page does its work: that takes longer and is otherwise
// the same. Two may even make the same pictures: they are the same, and the first ones count.
import { JOBS } from './grain.js';

const MOST = 3; // more would wait for each other: the page itself cannot draw on its canvases any faster
let crew = null; // while a table is built: { hands: [{ worker, here, list: [order] }], hear() }

/** How long a job takes, in pixels of a finish. */
const size = ({ job, spec }) => ({ relief: 1.6 * spec.w * spec.h, finish: spec.n ** 2, veneer: spec.w * spec.h, haze: spec.n ** 3 })[job];
const load = (hand) => hand.list.reduce((n, order) => n + size(order), 0);

function finish(order, pictures) {
  if (order.done) return;
  order.done = true;
  order.to(pictures);
}

/** cores: how many the device says it has. One is for the page and one for the browser, which makes the shaders. */
export function hire(cores = globalThis.navigator?.hardwareConcurrency || 2) {
  if (crew || typeof Worker === 'undefined') return;
  const mine = (crew = { hands: [], left: [], hear: null });
  for (let i = 0; i < Math.max(1, Math.min(MOST, cores - 2)); i++) {
    let worker;
    try { worker = new Worker(new URL('./grain-worker.js', import.meta.url), { type: 'module' }); } catch { break; }
    const hand = { worker, here: false, list: [] };
    worker.onmessage = ({ data }) => { // it does them in the order in which they were given; its first word is only that it is here
      if (hand.here) finish(hand.list.shift(), data);
      hand.here = true;
      mine.hear?.();
    };
    worker.onerror = (e) => { // it is gone, and leaves its work to the page
      e.preventDefault?.();
      worker.terminate();
      mine.hands.splice(mine.hands.indexOf(hand), 1);
      mine.left.push(...hand.list);
      mine.hear?.();
    };
    mine.hands.push(hand);
  }
}

export function give(job, spec, to) {
  const order = { job, spec, to, done: false };
  if (!crew?.hands.length) return finish(order, JOBS[job](spec));
  const hand = crew.hands.reduce((a, b) => (load(b) < load(a) ? b : a));
  hand.list.push(order);
  hand.worker.postMessage([job, spec]);
}

/** Time for the page to hear what the hands have done. Not a timer: those are slow in a page that is out of sight. */
const moment = () => new Promise((ok) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.close(); ok(); };
  port2.postMessage(0);
});

export async function settled() {
  const mine = crew;
  if (!mine) return;
  const open = (hand) => hand.list.filter((order) => !order.done);
  for (;;) {
    await moment(); // first what is done by now
    // the last thing of whoever has the most left, but not what a hand is at just now
    const busiest = mine.hands.filter((hand) => open(hand).length > +hand.here).sort((a, b) => load(b) - load(a))[0];
    const order = mine.left.find((o) => !o.done) || (busiest && open(busiest).at(-1));
    if (order) finish(order, JOBS[order.job](order.spec));
    else if (mine.hands.some((hand) => open(hand).length)) await new Promise((ok) => { mine.hear = ok; });
    else break;
  }
  for (const { worker } of mine.hands) worker.terminate();
  crew = null;
}
