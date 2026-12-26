// Full screen, as a way to play and not for one page only. G and the menu fill the screen. Walking up to a machine opens a
// new page, and a browser drops full screen with the old one; so a player who asked for it is remembered for as long as the
// tab lives, and has it again with the first key or click on the next page (a browser gives it only in answer to one).
// Leaving it by Esc, G or the menu is a wish too, and is kept the same way.
//
// In full screen the mouse pointer lies in the way of the table. It goes when a key is played and when the mouse has lain
// still for a moment, and it is back as soon as the mouse moves, or something to click is open.
const WISH = 'pinball.full';
const root = document.documentElement;

/** What fills the screen just now, or null. */
const filled = () => document.fullscreenElement || document.webkitFullscreenElement || null;
/** Whether this browser fills the screen with a page at all (an iPhone does it only with a video). */
export const canFill = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

const wish = {
  get on() { try { return sessionStorage.getItem(WISH) === '1'; } catch { return false; } },
  set on(yes) { try { if (yes) sessionStorage.setItem(WISH, '1'); else sessionStorage.removeItem(WISH); } catch { /* a browser that keeps nothing: then it is for this page only */ } },
};

// A page that sends the player on to a machine says so (src/way.js): what the browser then does to full screen is not the
// player's wish. Some browsers drop it before the old page has gone, and then it looks the same as Esc.
let going = false;
export function leaves() { going = true; }

/** Ask the browser. An old Safari has other names for it and gives no promise. */
function ask(on) {
  try {
    return Promise.resolve(on ? (root.requestFullscreen || root.webkitRequestFullscreen).call(root) : (document.exitFullscreen || document.webkitExitFullscreen).call(document));
  } catch (e) {
    return Promise.reject(e);
  }
}

/**
 * busy(): something to click is open (the menu, a card), so the pointer stays.   say(text): a word to the player.
 * → { on, can, hidden, rest: seconds the mouse lies still before its pointer goes, patience: seconds a browser has to
 *     answer, toggle(), wake() }
 */
export function fullScreen({ busy = () => false, say = () => {} } = {}) {
  const api = {
    rest: 2.5,
    patience: 4,
    get on() { return !!filled(); },
    get can() { return canFill(); },
    /** Whether the pointer is hidden just now. */
    get hidden() { return root.classList.contains('pointerless'); },
    toggle() {
      if (!canFill()) return;
      const on = !filled();
      wish.on = on;
      request(on, () => say('The browser does not allow full screen here'));
    },
    /** Show the pointer, as a mouse that moves does. */
    wake() { show(); rests(); },
  };

  // A browser inside another program may neither give full screen nor refuse it. No answer in time is a no: the wish is
  // forgotten, or every key after it would ask again. If full screen comes after all, it is wished for again (below).
  let asking = false;
  function request(on, refused = () => {}) {
    const no = () => {
      if (!asking) return;
      asking = false;
      if (on && !filled()) { wish.on = false; refused(); }
    };
    asking = true;
    const late = setTimeout(no, api.patience * 1000);
    ask(on).then(() => { asking = false; clearTimeout(late); }, () => { clearTimeout(late); no(); });
  }

  // ---- the pointer ----------------------------------------------------------
  let timer = 0;
  let last = null; // where the mouse was when it last moved
  let [keyed, moved] = [0, 0]; // when a key was last pressed, and when the mouse last moved
  function show() {
    clearTimeout(timer);
    root.classList.remove('pointerless');
  }
  function hide() {
    clearTimeout(timer);
    if (!filled()) return;
    if (busy()) rests(); else root.classList.add('pointerless'); // once what is open has been closed, it goes
  }
  function rests() {
    clearTimeout(timer);
    if (filled()) timer = setTimeout(hide, api.rest * 1000);
  }
  window.addEventListener('mousemove', (e) => {
    // a page that changes under a mouse that lies still tells of a move as well
    if (last && last.x === e.screenX && last.y === e.screenY) return;
    last = { x: e.screenX, y: e.screenY };
    moved = performance.now();
    api.wake();
  }, true);
  // a key that is played: after the game has heard it, for it may have opened the menu
  window.addEventListener('keydown', () => {
    keyed = performance.now();
    setTimeout(() => { if (filled()) { if (busy()) api.wake(); else hide(); } });
  }, true);

  // ---- leaving, and coming back to it on the next page ----------------------------
  let left = 0;
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(n, () => {
      clearTimeout(left);
      if (filled()) {
        wish.on = true; // also when it comes later than it was waited for
        if (keyed > moved) hide(); else rests(); // asked for with a key: the hands are not on the mouse
        return;
      }
      show();
      // Left by Esc, or by the browser for a page that goes away? A page that is still here a moment later was left by hand.
      if (!going) left = setTimeout(() => { wish.on = false; }, 250);
    });
  }
  window.addEventListener('pagehide', () => clearTimeout(left));
  window.addEventListener('pageshow', () => { going = false; }); // back on a page that was kept: it is the player's again
  const again = (e) => {
    if (!wish.on || filled() || !canFill() || asking) return;
    // not with a shortcut of the browser, and not with Esc, which a browser never takes for an answer. G asks by itself
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key === 'Escape' || e.code === 'KeyG' || /^g$/i.test(e.key || '')) return;
    request(true);
  };
  for (const n of ['keydown', 'mousedown', 'touchend']) window.addEventListener(n, again, true);

  return api;
}
