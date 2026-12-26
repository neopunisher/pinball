// The bar under "Switching on…", from a page's first moment to its first picture. Nobody can tell how much of a script has
// arrived or how far a shader is, so every stretch of the way has its share of the bar: reach() says where the page is and
// where the stretch ends, and in between the bar creeps on, slower and slower, and never gets there by itself.
const box = document.getElementById('loading');
const bar = box?.querySelector('.bar');
const fill = bar?.firstElementChild;
const words = box?.querySelector('span');
const CATCH = 250; // ms in which it catches up with a mark
const SLOWS = 2500; // ms in which it then does most of what is left of the stretch, again and again
// When (ms after it set out) the bar is told where to be: often at first, where it is fast, and between two of them it goes
// evenly. So the page can work out how long the bar is at any moment, without asking the browser: that only knows how long
// it was in the last picture, and a page that builds a table has few of those.
const TIMES = [0, 50, 100, 150, 200, 250, 500, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 12000, 16000, 20000];
let now = 0; // the last mark it has passed
let run = null;
let way = null; // what the bar is doing: { began, from, mark, next }

const size = (x) => ({ transform: `scaleX(${x.toFixed(4)})` });
/** Where the bar is told to be, `ms` after it set out. */
const told = ({ from, mark, next }, ms) => (ms < CATCH ? from + (mark - from) * (1 - (1 - ms / CATCH) ** 2) : mark + (next - mark) * (1 - Math.exp((CATCH - ms) / SLOWS)));
/** How long the bar is just now, somewhere between two marks. */
function shows() {
  if (!way) return 0;
  const ms = Math.max(0, Math.min(TIMES.at(-1), performance.now() - way.began));
  const i = Math.max(1, TIMES.findIndex((t) => t >= ms));
  const [a, b] = [told(way, TIMES[i - 1]), told(way, TIMES[i])];
  return a + ((b - a) * (ms - TIMES[i - 1])) / (TIMES[i] - TIMES[i - 1]);
}

/** The page has come this far, 0 to 1, and is on its way to `next`. say: what it is doing now. The bar never goes back. */
export function reach(at, next = at, say = '') {
  if (say && words) words.textContent = say;
  if (!fill) return;
  const from = shows();
  now = Math.max(now, at);
  bar.setAttribute('aria-valuenow', Math.round(now * 100));
  run?.cancel();
  fill.style.transform = size(now).transform; // for a browser that cannot do the rest
  const mark = Math.max(from, now);
  const mine = (way = { began: performance.now(), from, mark, next: Math.max(mark, next) });
  // The browser moves it by itself, also while the page is busy building a table and cannot draw: that is why it is an
  // animation of its shape, and not a width that a timer sets.
  run = fill.animate?.(TIMES.map((t) => ({ ...size(told(mine, t)), offset: t / TIMES.at(-1) })), { duration: TIMES.at(-1), fill: 'forwards' });
  const set = run;
  set?.ready.then(() => { if (set.startTime != null) mine.began = set.startTime; }, () => {}); // it sets out with the next picture, not now. Or never, if the page is further by then
}

/** Time for the browser to draw the bar, before something that keeps the page busy. A page that nobody looks at does not wait. */
export const letDraw = () => new Promise((ok) => {
  if (document.hidden) return ok();
  requestAnimationFrame(() => setTimeout(ok)); // after the picture, not before it
  setTimeout(ok, 100); // a window behind another is given a picture only now and then
});
