// What lies over the table: the score strip and the buttons, the pause sign, the card that tells how to play, and the menu.
// While a ball is played and one of the last three is open, the table stands still (api.still, and the event pause {on}). So it
// does while nothing can be drawn.
import { fullScreen } from './full.js';
import { catalog, addUserMachine, removeUserMachine } from './machine/load.js';
import { glitchName } from './glitch.js';
import { byline } from './machine/machine.js';
import { brought, goes } from './way.js';
import { el } from './dom.js';

let printed = new Map(); // what is printed on the keys, by where they are. HANDS has them as on an English keyboard: on a German one Z and / are Y and -
const kbd = (keys) => keys.flatMap((k) => [el('kbd', { textContent: printed.get(k === '/' ? 'Slash' : `Key${k}`)?.toUpperCase() ?? k }), ' ']);
/** Change something on the page only if it is different: this is asked sixty times a second. */
const put = (e, key, v) => { if (e[key] !== v) e[key] = v; };
const num = (n) => Math.round(n).toLocaleString();
const list = (l, word = 'and') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${word} ${l.at(-1)}`);

export const machineUrl = (id) => `${location.pathname}?machine=${encodeURIComponent(id)}`;
// A build for a site that has other things on it (sign-ins, an admin page) is made with VITE_HOSTED=1:
// it plays the bundled machines and has no way to add a zip or a plugin, because their code would run
// with that site's access. See README.md, "Hosting it on a site".
export const CAN_ADD = !import.meta.env.VITE_HOSTED;
export const TRUST_NOTE = 'A machine zip can contain plugin code that runs in this page. Only add machines from people you trust.';

/** Who made the game and on what terms. The licence asks that copies keep this where players can see it. */
export function credit() {
  const c = el('div', { className: 'credit' }, 'Pinball © 2026 Carter Cole · ');
  c.append(el('a', { href: 'LICENSE.txt', target: '_blank', rel: 'noopener', textContent: 'licence' }), ' · ', el('a', { href: 'THIRD-PARTY.txt', target: '_blank', rel: 'noopener', textContent: 'libraries' }));
  return c;
}

/** Read a .pinball.zip the player picked, store it, and return its manifest. */
export async function addMachineFile(file) {
  const bytes = await file.arrayBuffer().catch(() => { throw new Error('This cannot be read. A machine is one .pinball.zip, not a folder'); });
  return addUserMachine(new Uint8Array(bytes));
}

/**
 * What the player can have in hand. start, launch, on: how to begin, to shoot, and to go on after a pause.
 * how: [[what is pressed], what it does], for the card. hint: the same in a few words, for the corner of the screen
 */
const HANDS = {
  keys: {
    start: 'PRESS ENTER OR CLICK', launch: 'HOLD SPACE, LET GO', on: 'Press P to go on',
    hint: [['Z', '/'], 'flippers', ['Space'], 'plunger', ['Q', 'E'], 'machines', ['H'], 'help'],
    how: [
      [['Z', '/'], 'The flippers. The arrow keys and both Shift keys work them too'],
      [['Space'], 'Hold it to pull the plunger, let go to shoot'],
      [['A', 'D', 'W'], 'Bump the table left, right or up. Too much is a TILT'],
      [['Enter'], 'Start. While ball 1 is played: one more player'],
      [['1', '2', '3', '4'], 'Start a game for that many players'],
      [['P'], 'Pause'],
      [['Q', 'E'], 'To the machine before this one, and to the one after it'],
      [['C', 'B', 'F'], 'The next camera, behind the ball, following the ball'],
      [['click'], 'A mouse will do, too: each half of the table is a flipper, and the plunger can be taken and pulled back'],
      [['drag', 'wheel'], 'Turn the table and come closer. The keys for it: [ ] - = and 0, which puts it back'],
      [['M', 'Tab'], 'Sound, menu'],
      [['R'], 'I just saw a glitch: saves the game up to now as a file that plays it again'],
      [['G'], 'Full screen, and back. There the mouse pointer goes away while you play, and comes back when the mouse moves'],
    ],
  },
  mouse: {
    start: 'CLICK TO START', launch: 'HOLD LAUNCH, LET GO', on: 'Click the table to go on',
    hint: [['click'], 'flippers', ['LAUNCH'], 'plunger', ['H'], 'help'],
    how: [
      [['click'], 'The left and the right half of the table are the flippers. The right button is always the right one'],
      [['LAUNCH'], 'Hold it to pull the plunger, let go to shoot'],
      [['pull'], 'Or take the plunger itself, pull it back as far as you like, and let go. LAUNCH can be pulled down like that, too'],
      [['flick'], 'Bump the table: a quick move with the right button down'],
      [['drag', 'wheel'], 'Turn the table and come closer'],
      [['Z', '/', 'Space'], 'With keys it is easier: two flippers and the plunger'],
    ],
  },
  touch: {
    start: 'TAP TO START', launch: 'HOLD LAUNCH, LET GO', on: 'Tap the table to go on',
    hint: [],
    how: [
      [['tap'], 'The left and the right half of the screen are the flippers'],
      [['LAUNCH'], 'Hold it to pull the plunger, let go to shoot'],
      [['pull'], 'Or put a finger on the plunger, pull it back as far as you like, and let go'],
      [['swipe'], 'A quick swipe bumps the table that way'],
      [['+ player'], 'One more player, while ball 1 is played'],
    ],
  },
  pad: {
    start: 'PRESS START', launch: 'HOLD A, LET GO', on: 'Press Start to go on, Back for the arcade',
    hint: [['LT', 'RT'], 'flippers', ['A'], 'plunger', ['Start'], 'pause'],
    how: [
      [['LT', 'RT'], 'The flippers. LB and RB work them too'],
      [['A'], 'Hold it to pull the plunger, let go to shoot. Or pull the right stick, as far as you like, and let it snap back'],
      [['left stick'], 'Bump the table. The cross does it too. Too much is a TILT'],
      [['Start'], 'Start, and pause'],
      [['Back'], 'One more player, while ball 1 is played. In a pause and between games: back to the arcade'],
      [['cross'], 'Between games, left and right: to the machine before this one, and to the one after it'],
      [['B', 'Y'], 'The next camera'],
      [['X'], 'Sound'],
    ],
  },
};
// what a shot is on the table, by the event that counts it
const PLACES = {
  ramp: 'ramp', hole: 'hole', kicker: 'saucer', spinner: 'spinner', drop: 'drop targets', standup: 'targets', bumper: 'bumpers', magnet: 'magnet',
  rollover: 'lane', captive: 'captive ball', 'captive:target': 'captive ball', popup: 'pop-up target', roto: 'number wheel', gallery: 'shooting gallery',
  'gallery:clear': 'shooting gallery', disc: 'spinning disc', bowl: 'bowl', jump: 'ski jump', basket: 'basket', mover: 'moving target', cannon: 'cannon',
  lock: 'ball lock', vari: 'sprung target', 'vari:full': 'sprung target', bash: 'toy', portal: 'portal', morph: 'ring of light', well: 'planet', laser: 'laser',
  fire: 'fire', clock: 'time machine', lurker: 'monster under the floor', shield: 'force field',
};
const DETAIL = { high: 'High', mid: 'Medium', low: 'Low' }; // the tiers of render/quality.js
// what the launch button does while a ball is in play, by the kind of part
const ACTIONS = { cannons: 'fires the cannon', magnasaves: 'switches on the magnet that saves the ball' };
// the features that the card explains itself. Any other says what its author wrote about it
const TOLD = new Set(['story', 'multiball', 'mystery-award', 'skill-shot', 'bonus-multiplier', 'ball-save']);

/** A file for the player to keep. */
function keepFile(name, text, type) {
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** tapes: { last: the last game the player played here, as its tape; playing: one is being played; watch(tape), stop(); counted(tape): what a score server said of it, if the site has one }, see play.js */
export function createUI({ view, audio, plugins, game, prefs, savePrefs, applySkin, skins, machine, tapes = null }) {
  const { bus } = game;
  const [drawer, card, sign, menuKey, soundKey, pauseKey, playerKey, glitchKey, launch, help, who, score, seats, ball, line] = ['drawer', 'card', 'paused', 'menu-btn', 'sound-btn', 'pause-btn', 'player-btn', 'glitch-btn', 'launch', 'help', 'hud-who', 'hud-score', 'hud-players', 'hud-ball', 'hud-msg'].map((id) => document.getElementById(id));
  const own = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; // what the visitor's device has by itself
  let using = view.hand = brought || own;
  let paused = false; // the player asked for it, or has gone away
  let dark = false; // nothing can be drawn just now
  let still = false;
  let machines = [];
  catalog().then((l) => { machines = l; if (api.menu) render(); });
  /** The machine before (-1) or after this one (1), in the order in which they stand in the arcade. */
  const next = (way) => machines.at((machines.findIndex((m) => m.id === machine.id) + way) % machines.length);
  let noted = -9e9; // when a glitch was last saved
  let sure = {}; // which way the player has asked to go, and when
  const playing = () => /ready|play|bonus/.test(game.state.mode);
  const idle = () => !playing() && !game.entry;
  const acts = () => bus.heard('action') || [...game.physics.parts.values()].some((it) => it.el.action); // the launch button does something in play, too

  const api = {
    /** What the player has in hand: keys, mouse, touch or pad. null: what the device has by itself. */
    get using() { return using; },
    set using(u) {
      u ||= own;
      if (u === using) return;
      view.hand = using = u; // the display of the machine asks for the same buttons
      words();
      if (card.open) writeCard();
    },
    get menu() { return !drawer.classList.contains('closed'); },
    get card() { return card.open; },
    /** Something is open over the table. */
    get over() { return paused || api.menu || card.open; },
    get still() { return dark || (api.over && playing()); },
    /** Nothing can be drawn just now, and the table stands still until it can. */
    get waits() { return dark; },
    set waits(on) { dark = on; settle(); },
    toggle() {
      const open = !drawer.classList.toggle('closed');
      drawer.inert = !open;
      if (open) { render(); drawer.querySelector('button').focus({ preventScroll: true }); } else document.activeElement?.blur();
      settle();
    },
    pause() { if (playing() && !api.over) { paused = true; settle(); } },
    /** Close whatever is open, and play. */
    goOn() {
      const begin = card.open && idle();
      paused = false;
      if (card.open) card.close();
      if (api.menu) api.toggle(); else settle();
      if (begin) { audio.resume(); game.start(); }
    },
    howTo() {
      if (card.open) { card.close(); return; }
      met();
      writeCard();
      card.showModal();
      settle();
    },
    sound(on = audio.muted) {
      audio.setMuted(!on);
      if (on) { audio.resume(); hush(); audio.play('ui'); }
      if (!api.menu) api.toast(on ? 'Sound on' : 'Sound off');
    },
    /** "I just saw a glitch": the game up to this moment, as a file that plays it again (src/glitch.js). It goes on meanwhile. */
    glitch() {
      if (performance.now() < noted + 1000) return; // a key that was hit twice
      noted = performance.now();
      const tape = tapes?.glitch?.();
      if (!tape) { api.toast('Nothing has been played yet'); return; }
      if (using === 'touch') api.pause(); // a phone asks where the file should go, right over the table
      const name = glitchName(tape);
      keepFile(name, JSON.stringify(tape), 'application/json');
      api.toast(`Glitch saved: ${name}`, 5000);
    },
    toast(t, ms) { view.toast(t, ms); },
    leave() { location.href = location.pathname; },
    /**
     * To the machine beside this one. by: the key for it. While a game is on it is asked for twice, so that one slip of a finger does
     * not throw the game away; and never while initials are asked for, when somebody types whatever their keyboard has.
     */
    beside(way, by) {
      const to = next(way);
      if (!to || to.id === machine.id || sure.gone || (by && game.entry)) return;
      if (by && !idle() && !(sure.way === way && performance.now() < sure.until)) {
        sure = { way, until: performance.now() + 3000 };
        api.toast(`${by} once more leaves this game for ${to.name}`, 3000);
        return;
      }
      sure = { gone: true };
      goes(to.name, way, using);
      setTimeout(() => location.replace(machineUrl(to.id)), 260); // the Back button still leads to the arcade
    },
    /**
     * The table can be seen. Somebody who has never played finds the card open a moment later. Not a robot, which is there to test
     * or to take pictures; and not somebody who is reading a page around the game, whose keys and place on that page the card would take away.
     */
    greet() {
      if (game.scores.length || navigator.webdriver || window.top !== window) return;
      const show = () => { if (!prefs.met && !api.over) api.howTo(); };
      setTimeout(() => { if (document.hidden) document.addEventListener('visibilitychange', show, { once: true }); else show(); }, 1000);
    },
    paint,
  };

  // ---- standing still -------------------------------------------------------
  /** After every change of what is open. */
  function settle() {
    if (still !== api.still) { still = api.still; bus.emit('pause', { on: still }); }
    sign.hidden = card.open || !still || (api.menu && !playing());
    words();
    hush();
  }
  const hush = () => audio.setPaused(document.hidden || api.still); // nobody looks, or nothing moves: then nothing sounds either
  document.addEventListener('visibilitychange', () => { if (document.hidden) api.pause(); hush(); });
  view.renderer.domElement.addEventListener('webglcontextlost', () => { api.pause(); api.waits = true; }); // the ball waits for the picture, and then for the player
  view.renderer.domElement.addEventListener('webglcontextrestored', () => { api.waits = false; });
  card.addEventListener('close', settle);
  card.addEventListener('click', (e) => { if (e.target === card) card.close(); }); // beside it

  const met = () => { if (!prefs.met) { prefs.met = true; savePrefs(); } };
  bus.on('game:start', met, 'ui');

  // ---- the strip and the buttons --------------------------------------------
  const click = (b, act) => b.addEventListener('click', () => { b.blur(); act(); }); // or Space would press it again
  click(menuKey, () => api.toggle());
  click(soundKey, () => api.sound());
  click(pauseKey, () => api.pause());
  click(playerKey, () => game.addPlayer());
  click(glitchKey, () => api.glitch());
  // here and not with the keys of the game (core/controls.js): it plays nothing, and what is in core is part of the engine's print
  window.addEventListener('keydown', (e) => {
    const letter = e.key || e.code?.slice(3); // what is printed on it counts, wherever this keyboard has it
    if (letter?.toLowerCase() === 'r' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !game.entry && !card.open && !api.menu) api.glitch();
  });
  const [goOn, tellMe] = sign.querySelectorAll('button');
  click(goOn, () => api.goOn());
  click(tellMe, () => api.howTo());
  audio.onMute = (m) => {
    prefs.muted = m;
    savePrefs();
    soundKey.classList.toggle('on', !m);
    soundKey.ariaPressed = String(!m);
    const c = document.getElementById('sound-toggle');
    if (c) c.checked = !m;
  };
  audio.onMute(audio.muted);

  /** The words that depend on what the player has in hand. */
  function words() {
    const { hint } = HANDS[using];
    help.replaceChildren(...hint.flatMap((keys, i) => (i % 2 ? [] : [el('span', {}, ...kbd(keys), hint[i + 1]), ' '])));
    const [what, how] = api.menu ? ['PAUSED', 'Close the menu to go on'] : dark ? ['ONE MOMENT', 'The picture is on its way'] : ['PAUSED', HANDS[using].on];
    sign.querySelector('b').textContent = what;
    sign.querySelector('p').textContent = how;
  }

  /** Once for every picture. */
  function paint() {
    const s = game.state;
    const { players, up } = game;
    const on = playing();
    const byHand = using === 'touch' || using === 'mouse';
    const waits = s.mode === 'ready' && !s.relaunch;
    const turn = game.entry?.player ?? up; // who enters their initials need not be who played last
    const points = (i) => num(i === up ? s.score : players[i].score);
    put(who, 'textContent', players.length > 1 ? `PLAYER ${turn + 1}` : 'SCORE');
    put(score, 'textContent', points(turn));
    put(ball, 'textContent', s.mode === 'attract' ? '–' : `${Math.min(s.ball, s.balls)}/${s.balls}`);
    // everybody's score, when there are several
    if (seats.childElementCount !== (players.length > 1 ? players.length : 0)) seats.replaceChildren(...(players.length > 1 ? players.map((p, i) => el('span', {}, el('i', { textContent: i + 1 }), el('b'))) : []));
    [...seats.children].forEach((e, i) => {
      put(e, 'className', i === turn ? 'up' : '');
      put(e.lastChild, 'textContent', points(i));
    });
    const now = game.display.current(game.t) || game.story?.goal;
    // before the first click a page that embeds the game has the keyboard
    const start = using === 'keys' && !document.hasFocus() ? HANDS.mouse.start : HANDS[using].start;
    put(line, 'textContent', view.replay ? 'FLIP TO SKIP' : now || (tapes?.playing ? 'A GAME FROM ITS TAPE' : s.mode === 'attract' ? start : waits ? HANDS[using].launch : ''));
    put(pauseKey, 'hidden', !on || api.over);
    put(playerKey, 'hidden', !byHand || !on || api.over || s.ball !== 1 || players.length > 3);
    put(glitchKey, 'hidden', !tapes || (!game.tape && !tapes.last));
    put(launch, 'hidden', !byHand || api.over || !(!on || s.mode === 'ready' || acts()));
    put(launch, 'textContent', idle() ? 'START' : 'LAUNCH');
  }

  // ---- how to play ------------------------------------------------------------
  /** What to do at this machine, told from its rules and the plugins that are on, so that it is right for any machine. */
  function rules() {
    const R = machine.rules || {};
    const { config, topLanes, layout } = game;
    const is = (id) => plugins.isEnabled(id);
    const out = [];
    const S = is('story') && R.story;
    const shot = (id) => (R.shots?.[id]?.name || id).replace(/ (?=\S(?: |$))/g, '\u00a0'); // S O S stays in one piece
    const names = (ids) => [...new Set([].concat(ids || []).map(shot))]; // two shots can have one name: the sides of an orbit
    const any = (ids) => list(names(ids), 'or');
    if (S) {
      out.push([S.name || 'The story', `Shoot ${any(S.start)} to start the chapter that is lit. Then make the shots that blink, before the clock runs out.`]);
      const n = S.qualify?.count || 1;
      out.push(['Light a chapter', (S.autoLight || !S.qualify ? 'There is always one lit.' : `${S.firstLit === false ? '' : 'The first one is lit. '}${n > 1 ? n + ' hits' : 'A hit'} on ${any(S.qualify.shot)} light${n > 1 ? '' : 's'} the next.`) + (layout.slings.length && S.chapters.length > 1 ? ' The slingshots move the light to another one.' : '')]);
      const F = S.finale;
      if (F) out.push([F.name, `Lit when all ${S.chapters.length} chapters have been played.${F.multiball ? ` ${F.multiball} balls at once` : ''}${F.jackpot ? `${F.multiball ? ', and' : ' There is'} a jackpot at ${list(names(F.jackpot.shots))}` : ''}.`]);
    }
    if (is('multiball') && layout.kickers.length) {
      const n = plugins.getSettings('multiball').balls;
      out.push(['Multiball', `Lock ${n} balls in the saucer while LOCK is lit, and they all come back at once. The drop targets light it again. Then every ramp is a jackpot.`]);
    }
    if (is('mystery-award') && layout.kickers.length) out.push(['Mystery', 'The saucer draws a prize whenever no lock is lit.']);
    const worth = is('skill-shot') ? topLanes.map((r) => (config.skill ? config.skill[r.id] : 25000)).filter(Boolean) : [];
    if (worth.length) out.push(['Skill shot', `Plunge the ball into the top lane that blinks: ${new Set(worth).size > 1 ? 'up to ' : ''}${num(Math.max(...worth))}.`]);
    const gives = S ? S.chapters.filter((c) => [c.onStart, c.onComplete, c.onEnd].flat().some((a) => a?.extraBall)).map((c) => c.name) : [];
    if (gives.length) out.push(['Extra ball', `Finish ${list(gives, 'or')}.`]);
    if (config.replay) out.push(['Replay', `${num(config.replay)} points win an extra ball.`]);
    if (is('bonus-multiplier') && topLanes.length) out.push(['Bonus', `Make all ${topLanes.length} top lanes to double it, then triple it.${config.laneChange ? ' The flippers move the lights.' : ''}`]);
    const does = [...new Set([...[...game.physics.parts.values()].map((it) => ACTIONS[it.el.list]), machine.rules?.action].filter(Boolean))];
    if (does.length) out.push([using === 'keys' ? 'Space' : using === 'pad' ? 'A' : 'LAUNCH', `Also ${list(does)}.`]);
    const save = is('ball-save') && plugins.getSettings('ball-save').seconds;
    if (save) out.push(['Ball save', `A ball lost in the first ${save} seconds comes back, once.`]);
    for (const d of plugins.defs.values()) if (d.kind === 'feature' && is(d.id) && !TOLD.has(d.id)) out.push([d.name, d.description || '']);
    return out;
  }

  /** Names and rules of a machine come from strangers: they are shown as text, never as HTML. */
  function writeCard() {
    const lines = (rows) => el('dl', {}, ...rows.map(([a, b]) => el('div', {}, el('dt', {}, ...(Array.isArray(a) ? kbd(a) : [a])), el('dd', { textContent: b }))));
    const own = [].concat(game.layout.howTo || []).map(String); // what its maker says about it, which is also printed on the table
    const shots = new Map(); // name → what it is on the table, which can be two things
    if (plugins.isEnabled('story')) for (const { name, on } of Object.values(machine.rules?.shots || {})) if (name) shots.set(name, new Set(shots.get(name)).add(PLACES[on] || ''));
    const go = el('button', { className: 'main', textContent: idle() ? 'Play' : 'Go on', onclick: () => api.goOn() });
    const loud = idle() && audio.muted ? [el('button', { textContent: 'Play with sound', onclick: () => { api.sound(true); api.goOn(); } })] : [];
    card.replaceChildren(
      el('h2', {}, machine.manifest.name, el('button', { textContent: '✕', ariaLabel: 'Close', onclick: () => card.close() })),
      el('div', { className: 'cols' },
        el('section', {}, el('h3', { textContent: 'Your hands' }), lines(HANDS[using].how)),
        el('section', {}, el('h3', { textContent: 'This table' }), ...own.map((textContent) => el('p', { textContent })), lines(rules()), ...(shots.size ? [el('h3', { textContent: 'Its shots' }), el('p', { className: 'shots' }, ...[...shots].map(([name, is]) => el('span', {}, el('b', { textContent: name }), ' ' + list([...is]))))] : []))),
      el('footer', {}, go, ...loud),
    );
    if (card.open) go.focus({ preventScroll: true }); else go.autofocus = true;
  }

  // ---- the menu -----------------------------------------------------------------
  // Full screen (src/full.js): G and the button here. With something open over the table the mouse pointer stays
  const full = api.full = fullScreen({ busy: () => api.over, say: (text) => api.toast(text) });
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { if (api.menu) render(); });

  const button = (textContent, onclick, className = '') => el('button', { textContent, onclick, className });
  const row = (text, control) => el('label', { className: 'row' }, el('span', { textContent: text }), control);
  const slider = (value, set, { min = 0, max = 1, step = 0.01 } = {}) => {
    const i = el('input', { type: 'range', min, max, step, value });
    i.oninput = () => set(+i.value);
    return i;
  };
  const box = (checked, set) => {
    const i = el('input', { type: 'checkbox', checked });
    i.onchange = () => set(i.checked);
    return i;
  };
  const choice = (options, value, set) => {
    const s = el('select', {}, ...options.map(([v, text]) => new Option(text, v, false, v === value)));
    s.onchange = () => set(s.value);
    return s;
  };
  const keep = (key, v) => { prefs[key] = v; savePrefs(); };
  let painting = 0;
  /** The whole table is made and painted again, which can take a second or two: say so, and let that be seen first. */
  function again(skin = view.skin.id) {
    api.toast('Painting the table again');
    clearTimeout(painting);
    painting = setTimeout(async () => {
      applySkin(skin);
      render();
      api.waits = true; // for its shaders. The last picture stays until they are made, and the menu can be used meanwhile
      await view.warm();
      api.waits = false;
    }, 60);
  }

  function render() {
    const focusable = () => [...drawer.querySelectorAll('button, input, select, a')];
    const at = focusable().indexOf(document.activeElement); // what is built again keeps its place, and the focus
    const top = drawer.scrollTop;
    drawer.replaceChildren(el('h2', {}, 'Menu', el('button', { textContent: '✕', ariaLabel: 'Close the menu', onclick: () => api.toggle() })));
    const add = (...e) => drawer.append(...e);
    const title = (textContent) => add(el('h3', { textContent }));

    if (api.still) add(button('Go on', () => api.goOn(), 'main'));
    const fresh = [1, 2, 3, 4].map((n) => Object.assign(button(n, () => { api.goOn(); audio.resume(); view.stopReplay(); game.restart(n); }), { ariaLabel: `New game for ${n}` }));
    add(el('div', { className: 'row' }, el('span', { textContent: 'New game for' }), ...fresh));
    add(el('div', { className: 'row wide' }, button('How to play', () => api.howTo()), ...(full.can ? [button(full.on ? 'Leave full screen' : 'Full screen', () => full.toggle())] : [])));

    // Every game is written down as it is played (core/tape.js): the last one can be watched again, and kept as a file
    if (tapes) {
      if (game.tape || tapes.last) add(el('div', { className: 'row wide' }, button('I just saw a glitch', () => api.glitch())));
      title('The last game');
      const last = tapes.last;
      const show = (tape) => {
        try {
          tapes.watch(tape);
          api.goOn();
          audio.resume();
        } catch (e) { api.toast('This tape cannot be played: ' + e.message, 6000); }
      };
      if (tapes.playing) add(el('div', { className: 'row wide' }, button('Stop the tape', () => { tapes.stop(); render(); }, 'main')));
      else if (last) {
        const told = tapes.counted?.(last);
        add(el('small', { className: 'note', textContent: `${last.result.scores.map(num).join(' · ')} in ${Math.floor(last.result.secs / 60)}:${String(last.result.secs % 60).padStart(2, '0')}${last.end === 'over' ? '' : ', not played to its end'}${told ? (told.ok ? ', counted' : `, not counted: ${told.why}`) : ''}` }));
        add(el('div', { className: 'row wide' }, button('Watch it again', () => show(last)), button('Keep its tape', () => keepFile(`${last.machine}-${Math.max(...last.result.scores)}.tape.json`, JSON.stringify(last), 'application/json'))));
        // where every ball of it went, drawn on the playfield (core/track.js)
        add(el('div', { className: 'row wide' }, button('Keep a picture of where its balls went', () => {
          const svg = tapes.picture?.();
          if (!svg) api.toast('There is no picture of this game');
          else keepFile(`${last.machine}-${Math.max(...last.result.scores)}.track.svg`, svg, 'image/svg+xml');
        })));
      } else add(el('small', { className: 'note', textContent: 'Play a game, and it can be watched again here.' }));
      const file = el('input', { type: 'file', accept: '.json,application/json' });
      file.onchange = async () => { if (file.files[0]) try { show(JSON.parse(await file.files[0].text())); } catch (e) { api.toast('This tape cannot be played: ' + e.message, 6000); } };
      add(row('Play a tape (.json)', file));
    }

    title('Sound');
    const snd = box(!audio.muted, (on) => api.sound(on));
    snd.id = 'sound-toggle';
    add(row('Sound', snd));
    add(row('Volume', slider(audio.volume, (v) => { audio.setVolume(v); keep('volume', v); })));
    add(row('Music', slider(audio.musicVolume, (v) => { audio.setMusic(v); keep('music', v); })));
    add(row('Recorded sounds', box(audio.recorded, (on) => { audio.setRecorded(on); keep('recorded', on); })));
    add(row('Rumble in the gamepad or phone', box(prefs.rumble !== false, (on) => keep('rumble', on))));

    title('Camera');
    add(row('View', choice(view.cameraList().map((n) => [n, n]), view.camMode, (n) => { view.setCameraMode(n); keep('camera', n); })));
    add(el('div', { className: 'row wide' }, button('Reset the view', () => { view.resetOrbit(); savePrefs(); })));

    title('Machine');
    const mm = machine.manifest;
    add(el('div', { className: 'machine-now' }, el('b', { textContent: mm.name }), el('small', { className: 'by', textContent: byline(mm) }), el('small', { textContent: mm.description || '' })));
    add(el('div', { className: 'row wide' }, button('← Back to the arcade', () => api.leave())));
    const others = machines.filter((m) => m.id !== machine.id);
    if (others.length > 1) add(el('div', { className: 'row wide' }, button(`◀ ${next(-1).name}`, () => api.beside(-1)), button(`${next(1).name} ▶`, () => api.beside(1))));
    if (others.length) {
      add(el('div', { className: 'machines' }, ...others.map((m) => el('div', { className: 'machine' },
        el('a', { href: machineUrl(m.id) }, el('b', { textContent: m.name }), el('small', { textContent: m.theme || '' })),
        ...(m.user ? [Object.assign(button('remove', async () => { await removeUserMachine(m.id); machines = await catalog(); render(); }), { ariaLabel: `Remove ${m.name}` })] : [])))));
    }
    if (CAN_ADD) {
      add(row('Add a machine (.zip)', fileInput('.zip', async (f) => {
        const man = await addMachineFile(f);
        machines = await catalog();
        return man.name;
      }, 'Could not add it: ')), el('small', { className: 'note', textContent: TRUST_NOTE }));
    }

    title(skins.length > 1 ? 'Skin' : 'Look');
    // a machine's colours are set as colours only: a whole background could make the browser load something from elsewhere
    add(el('div', { className: 'skins' }, ...skins.map((s) => {
      const p = s.palette;
      const b = button('', () => again(s.id), 'skin' + (view.skin?.id === s.id ? ' on' : ''));
      b.ariaPressed = String(view.skin?.id === s.id);
      b.append(el('div', { className: 'sw' }, ...[p.bg1, p.accent, p.accent2, p.text].map((c) => { const i = el('i'); i.style.backgroundColor = c; return i; })), el('b', { textContent: s.name }), el('small', { textContent: s.description }));
      return b;
    })));

    for (const [kind, name] of [['feature', 'Special features'], ['animation', 'Animations'], ['other', 'Other plugins']]) {
      const defs = [...plugins.defs.values()].filter((d) => (d.kind || 'other') === kind);
      if (defs.length) title(name);
      add(...defs.map(pluginRow));
    }

    title('Graphics');
    // how much the device is asked to draw: what it is by itself, or what the player says it is
    add(row('Detail', choice([['', `Automatic (${DETAIL[view.device]})`], ...Object.entries(DETAIL)], view.chosen || '', (v) => {
      keep('detail', v || undefined);
      view.setTier(v);
      view.own();
      again();
    })));
    const look = (text, key, change = again) => add(row(text, box(view.quality[key], (on) => { view.quality[key] = on; keep(key, on); change(); })));
    look('Bloom glow', 'bloom', () => view.glow());
    look('Shadows', 'shadows');
    look('Chrome reflections', 'reflections');
    look('Glass shine', 'glass');
    look('Smooth edges', 'smooth');
    look('Surface detail', 'pbr');
    add(row('Texture detail', choice([512, 1024, 2048].map((v) => [v, v + ' px']), view.quality.texRes, (v) => {
      view.quality.texRes = +v;
      keep('texRes', +v);
      again();
    })));
    // left to the game, it gets coarser when the pictures come too late; a resolution that the player picks stays
    const fine = (v) => `${+v.toFixed(2)}×`;
    add(row('Resolution', choice([['', `Automatic (${fine(view.quality.dpr)})`], ...[...new Set([0.75, 1, 1.5, 2, ...(prefs.dpr ? [prefs.dpr] : [])])].sort().map((v) => [v, fine(v)])], prefs.dpr || '', (v) => {
      keep('dpr', +v || undefined);
      view.own();
      view.resize();
      render();
    })));

    if (CAN_ADD) {
      title('Add a plugin');
      const load = async (url) => (await plugins.loadFromUrl(url)).name;
      const url = el('input', { type: 'text', placeholder: 'https://…/plugin.js', ariaLabel: 'Address of a plugin' });
      add(el('div', { className: 'row' }, url, button('Load', () => attempt(() => load(url.value.trim()), 'Failed: '))));
      add(row('or a file (.js)', fileInput('.js,.mjs', async (f) => load(URL.createObjectURL(new Blob([await f.text()], { type: 'text/javascript' }))), 'Failed: ')));
      add(el('small', { className: 'note', textContent: 'A plugin is a JS module that default-exports { id, name, setup(api) }. See README.md.' }));
    }
    add(credit());
    drawer.scrollTop = top;
    focusable()[at]?.focus({ preventScroll: true });
  }

  /** Add something: say what it was called, or what is wrong with it. */
  async function attempt(act, sorry) {
    try { api.toast('Added ' + (await act())); render(); } catch (e) { api.toast(sorry + e.message, 5000); }
  }
  function fileInput(accept, act, sorry) {
    const i = el('input', { type: 'file', accept });
    i.onchange = () => { if (i.files[0]) attempt(() => act(i.files[0]), sorry); };
    return i;
  }

  function pluginRow(d) {
    const on = plugins.isEnabled(d.id);
    const e = el('div', { className: 'plugin' });
    e.append(el('label', { className: 'top' }, box(on, (yes) => { if (yes) plugins.enable(d.id); else plugins.disable(d.id); render(); }), el('span', {}, el('b', { textContent: d.name }), el('small', { textContent: d.description || '' }))));
    if (!on || !d.settings?.length) return e;
    const now = plugins.getSettings(d.id);
    e.append(el('div', { className: 'set' }, ...d.settings.map((s) => {
      const set = (v) => plugins.setSetting(d.id, s.key, v);
      return row(s.label, s.type === 'bool' ? box(!!now[s.key], set) : s.type === 'select' ? choice(s.options.map((o) => [o, o]), now[s.key], set) : slider(now[s.key], set, { step: 1, ...s }));
    })));
    return e;
  }

  words();
  navigator.keyboard?.getLayoutMap?.().then((m) => { printed = m; words(); }, () => {}); // Chrome and Edge know it, but not inside another page
  return api;
}
