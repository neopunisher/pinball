// What the player does with keys, fingers, a mouse or a gamepad. They all work the same buttons: a flipper stays up, and
// the plunger stays pulled, for as long as one of them holds it. The card that H opens (src/ui.js) lists them all.
//   press(event, act): the main loop calls act() at the moment in the game when the event happened
const FLIPPERS = { KeyZ: 'left', ArrowLeft: 'left', ShiftLeft: 'left', Slash: 'right', Period: 'right', ArrowRight: 'right', ShiftRight: 'right' };
const PLUNGER = new Set(['Space', 'ArrowDown']);
const BUMPS = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1] };
// the buttons of a standard gamepad: shoulders and triggers, and the cross
const PAD_FLIPPERS = { 4: 'left', 6: 'left', 5: 'right', 7: 'right' };
const PAD_BUMPS = { 12: [0, 1], 13: [0, -1], 14: [-1, 0], 15: [1, 0] };
const SWIPE = { far: 56, ms: 250 }; // a finger that goes this far this soon is not flipping but bumping the table

export function bindControls({ game, view, audio, ui, prefs = {}, savePrefs = () => {}, press = (e, act) => act() }) {
  const { bus, physics } = game;
  const idle = () => !game.entry && /attract|over/.test(game.state.mode); // nobody is playing

  // ---- the buttons, and who holds them ------------------------------------
  const held = { left: new Set(), right: new Set(), plunger: new Set() };
  const told = { left: false, right: false, plunger: false }; // what the game knows of it
  function tell(what, on) {
    if (told[what] === on) return;
    told[what] = on;
    if (what === 'plunger') game.plunger(on); else game.flipper(what, on);
  }
  /** `by`: the key, finger or pad button. While the table stands still it is only written down. */
  function hold(e, what, by, on) {
    const before = held[what].size;
    if (on) held[what].add(by); else held[what].delete(by);
    if (!before !== !held[what].size && !ui.still) press(e, () => tell(what, on));
  }
  const letGo = (e) => { for (const what in held) for (const by of held[what]) hold(e, what, by, false); };
  bus.on('pause', ({ on }) => {
    if (on) return;
    press(null, () => {
      // a plunger that was let go meanwhile is eased back: going on never shoots a ball
      if (told.plunger && !held.plunger.size) Object.assign(physics.plunger, { pulling: false, y: physics.plunger.rest, pull: 0 });
      for (const what in held) tell(what, held[what].size > 0);
    });
  }, 'controls');

  /** Any button skips the replay of a lost ball. */
  const skip = () => (view.replay && !ui.still ? (view.stopReplay(), true) : false);
  let ended = -9; // when the last game was over
  for (const n of ['game:over', 'entry:done']) bus.on(n, () => { ended = game.t; }, 'controls');
  /** `careful`: with a button that is also used for playing, so not before the final score has been seen. */
  function start(players = 1, careful = false) {
    if (!idle() || (careful && game.state.mode === 'over' && game.t - ended < 2)) return;
    audio.resume();
    game.start(players);
  }
  /** The start button, or a number: a game for n, or one more player while everyone is on their first ball. */
  const startFor = (n) => { if (idle()) start(n); else if (n === 1 && !ui.still) game.addPlayer(); };
  function launch(e, by, on) {
    if (on && skip()) return;
    if (on && idle()) start(1, true); else hold(e, 'plunger', by, on);
  }
  const bump = (e, dx, dy) => { if (!ui.still) press(e, () => game.nudge(dx, dy)); };
  function camera(mode) {
    if (mode) view.setCameraMode(view.camMode === mode ? 'player' : mode); else view.cycleCamera();
    ui.toast('Camera: ' + view.camMode);
    prefs.camera = view.camMode;
    savePrefs();
  }
  // a browser lets sound begin only in answer to one of these, and a finger counts when it is lifted
  for (const n of ['keydown', 'click', 'touchend']) window.addEventListener(n, () => { if (!ui.still) audio.resume(); }, true);

  // ---- keys -----------------------------------------------------------------
  const LOOK = {
    BracketLeft: () => view.orbitBy(-0.15), BracketRight: () => view.orbitBy(0.15),
    Equal: () => view.zoomBy(0.9), NumpadAdd: () => view.zoomBy(0.9),
    Minus: () => view.zoomBy(1 / 0.9), NumpadSubtract: () => view.zoomBy(1 / 0.9),
    Digit0: () => view.resetOrbit(), Numpad0: () => view.resetOrbit(),
  };
  const enter = (e) => {
    if (ui.over) ui.goOn();
    else if (game.entry && !ui.still) press(e, () => game.entryInput(0));
    else if (!skip()) startFor(1);
  };
  const KEYS = {
    Enter: enter, NumpadEnter: enter,
    KeyP: () => (ui.over ? ui.goOn() : ui.pause()),
    KeyQ: () => ui.beside(-1, 'Q'), KeyE: () => ui.beside(1, 'E'), // the arrows are flippers
    KeyC: () => camera(), KeyB: () => camera('ball'), KeyF: () => camera('follow'),
    KeyM: () => ui.sound(), KeyH: () => ui.howTo(), Tab: () => ui.toggle(), Escape: () => ui.toggle(),
  };
  for (const n of [1, 2, 3, 4]) KEYS['Digit' + n] = KEYS['Numpad' + n] = () => startFor(n);
  for (const [code, way] of Object.entries(BUMPS)) KEYS[code] = (e) => bump(e, ...way);

  // What counts is where a key is, because the flippers need two that are far apart. A letter that is elsewhere on this
  // keyboard than on an English one (the Z on a German one) works there too, unless that place has a use of its own.
  const uses = (code) => FLIPPERS[code] || PLUNGER.has(code) || LOOK[code] || KEYS[code];
  const codeOf = (e) => (uses(e.code) ? e.code : `Key${e.key?.toUpperCase()}`);

  window.addEventListener('keydown', (e) => {
    const code = codeOf(e);
    // With these it is a shortcut of the browser. A Mac never tells when a key goes up while Cmd is down, so let go of all.
    if (e.metaKey || e.ctrlKey || e.altKey) { letGo(e); return; }
    // The card and the menu have the keyboard to themselves. Esc closes both (the card does that on its own)
    if (ui.card) { if (!e.repeat && (code === 'KeyH' || e.key === '?')) ui.howTo(); return; }
    if (ui.menu) { if (!e.repeat && code === 'Escape') { e.preventDefault(); ui.toggle(); } return; }
    // Initials can be typed. A Z picks a letter, as every flipper does
    if (game.entry && !ui.still && !FLIPPERS[code] && /^[a-z]$/i.test(e.key)) {
      e.preventDefault();
      ui.using = 'keys';
      if (!e.repeat) press(e, () => game.entryInput(0, e.key));
      return;
    }
    // ? is made of two flipper buttons, so it asks for help only when no ball is on the table
    const help = e.key === '?' && (idle() || ui.still);
    const side = FLIPPERS[code];
    if (!help && !uses(code)) return;
    e.preventDefault();
    ui.using = 'keys';
    if (help) { if (!e.repeat) ui.howTo(); }
    else if (LOOK[code]) { LOOK[code](); savePrefs(); } // held down, these go on
    else if (e.repeat) return;
    else if (side) { if (!skip()) hold(e, side, code, true); }
    else if (PLUNGER.has(code)) launch(e, code, true);
    else KEYS[code](e);
  });
  window.addEventListener('keyup', (e) => {
    const code = codeOf(e);
    const what = PLUNGER.has(code) ? 'plunger' : FLIPPERS[code];
    if (what) hold(e, what, code, false);
  });

  // ---- fingers and the mouse on the table ---------------------------------
  // Each half is a flipper, and a quick swipe bumps the table. The right mouse button is the right flipper wherever it is
  // pressed, and swipes too; with the left one held, the mouse turns the camera.
  const stage = view.el;
  const touches = new Map();
  function down(e, id, x, y, side = x < window.innerWidth / 2 ? 'left' : 'right') {
    const t = { x, y, at: e.timeStamp, side: null, tap: ui.over || idle() };
    touches.set(id, t);
    if (t.tap || skip()) return;
    t.side = side;
    hold(e, side, id, true);
  }
  function move(e, id, x, y) {
    const t = touches.get(id);
    const [dx, dy] = t ? [x - t.x, y - t.y] : [0, 0];
    if (!t?.side || e.timeStamp - t.at > SWIPE.ms || Math.hypot(dx, dy) < SWIPE.far) return;
    hold(e, t.side, id, false);
    t.side = null;
    if (ui.still) return;
    press(e, () => {
      const { gap, warnings } = physics.cfg.nudge;
      if (physics.cab.swing + 1 > gap && game.state.warnings >= warnings) return; // thumbs slip: they get a warning, never a tilt
      if (Math.abs(dx) > Math.abs(dy)) game.nudge(Math.sign(dx), 0); else game.nudge(0, -Math.sign(dy));
    });
  }
  function up(e, id, counts = true) {
    const t = touches.get(id);
    touches.delete(id);
    if (t?.side) hold(e, t.side, id, false);
    else if (!t?.tap || !counts) return;
    else if (ui.over) ui.goOn();
    else start(1, true);
  }

  const act = { touchstart: down, touchmove: move, touchend: up, touchcancel: (e, id) => up(e, id, false) };
  for (const n in act) {
    document.body.addEventListener(n, (e) => {
      if (e.target.closest?.('button, a, dialog, #drawer')) return;
      e.preventDefault();
      ui.using = 'touch';
      for (const t of e.changedTouches) act[n](e, t.identifier, ...(n === 'touchend' ? [] : [t.clientX, t.clientY]));
    }, { passive: false });
  }

  let drag = null;
  function dragEnd() {
    if (drag?.on) { stage.classList.remove('dragging'); savePrefs(); }
    drag = null;
  }
  stage.addEventListener('mousedown', (e) => {
    if (e.button === 1) return;
    ui.using = 'mouse';
    if (!e.button) drag = { x: e.clientX, y: e.clientY, on: false };
    down(e, 'mouse' + e.button, e.clientX, e.clientY, e.button ? 'right' : undefined);
  });
  window.addEventListener('mousemove', (e) => {
    move(e, 'mouse2', e.clientX, e.clientY);
    if (!drag) return;
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!drag.on) {
      if (Math.hypot(dx, dy) < 6) return; // a click is never quite still
      up(e, 'mouse0', false);
      stage.classList.add('dragging');
    }
    const k = Math.PI / stage.clientHeight; // the height of the table is half a turn
    view.orbitBy(-dx * k, dy * k);
    drag = { x: e.clientX, y: e.clientY, on: true };
  });
  window.addEventListener('mouseup', (e) => { if (!e.button) dragEnd(); up(e, 'mouse' + e.button); });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('wheel', (e) => {
    // embedded in someone's page, the wheel scrolls that page until the player has clicked into the game
    if (window.top !== window && !document.hasFocus()) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    view.zoomBy(Math.exp(px * (e.ctrlKey ? 0.01 : 0.0015))); // a pinch arrives as a wheel with ctrlKey and small steps
    savePrefs();
  }, { passive: false });

  // the LAUNCH button on the screen, which says START between games
  const button = document.getElementById('launch');
  let armed = false; // pressed between games: that starts one, once the finger is lifted
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button) return;
    button.setPointerCapture(e.pointerId);
    ui.using = e.pointerType === 'mouse' ? 'mouse' : 'touch';
    if (skip()) return;
    armed = idle();
    if (!armed) hold(e, 'plunger', 'button', true);
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(n, (e) => {
      if (armed && n === 'pointerup') start(1, true);
      armed = false;
      hold(e, 'plunger', 'button', false);
    });
  }

  // the player has gone to another window: the table waits, and nobody holds anything any more
  window.addEventListener('blur', (e) => { ui.pause(); letGo(e); touches.clear(); dragEnd(); });

  // ---- gamepad --------------------------------------------------------------
  const pads = new Map(); // by index: { by, down: its buttons, bumped, pull: how far the plunger is pulled with the stick }
  let greeted = false;
  let locked = false;
  function padButton(e, by, i, on) {
    const side = PAD_FLIPPERS[i];
    if (side) { if (!on || !skip()) hold(e, side, by, on); }
    else if (!on) { if (i === 0) hold(e, 'plunger', by, false); }
    else if (ui.over) { if (i === 0 || i === 9) ui.goOn(); else if (i === 8) ui.leave(); }
    else if (i === 0) launch(e, by, true);
    else if (i === 9) { if (idle() || game.entry) enter(e); else ui.pause(); }
    else if (i === 8) { if (idle()) ui.leave(); else startFor(1); }
    else if (i === 2) ui.sound();
    else if (i === 1 || i === 3) camera();
    else if (idle() && (i === 14 || i === 15)) ui.beside(i === 14 ? -1 : 1, 'The cross');
    else if (PAD_BUMPS[i]) bump(e, ...PAD_BUMPS[i]);
  }
  function padSticks(e, p, [x = 0, y = 0, , back = 0], dt) {
    // the left stick bumps the table, once each time it is pushed
    const far = Math.hypot(x, y);
    if (far > 0.7 && !p.bumped) {
      p.bumped = true;
      if (Math.abs(x) > Math.abs(y)) bump(e, Math.sign(x), 0); else bump(e, 0, -Math.sign(y));
    } else if (far < 0.35) p.bumped = false;
    // The right stick is the plunger, which goes as far as the stick is pulled, and back with it when that is eased back.
    // A stick that snaps back has been let go: then it shoots as hard as it was pulled.
    const now = Math.min(1, Math.max(0, (back - 0.15) / 0.75));
    const reach = (k) => { const q = physics.plunger; if (told.plunger && q.pulling && !ui.still) Object.assign(q, { pull: k, y: q.rest - k * (q.rest - q.min) }); };
    if (!p.pull) {
      if (now && !skip()) { p.pull = now; hold(e, 'plunger', p.by, true); }
      return;
    }
    p.pull = Math.max(now, p.pull - 0.9 * dt);
    if (now > p.pull - 0.3 && now) { reach(p.pull); return; }
    reach(p.pull < 0.15 ? 0 : p.pull);
    p.pull = 0;
    hold(e, 'plunger', p.by, false);
  }
  /** Look at the gamepads, once for every picture. */
  function poll(dt) {
    if (locked) return;
    let list = [];
    try { list = [...(navigator.getGamepads?.() || [])].filter((g) => g?.connected); } catch { locked = true; } // the page that embeds the game does not allow it
    if (!list.length) greeted = false;
    else if (!greeted && !ui.card) {
      greeted = true;
      ui.toast(list.some((g) => g.mapping === 'standard') ? 'Gamepad ready. The triggers are the flippers, A is the plunger' : 'The browser does not know which button is which on this gamepad', 4000);
    }
    list = list.filter((g) => g.mapping === 'standard');
    for (const [i, p] of pads) {
      if (list.some((g) => g.index === i)) continue;
      pads.delete(i); // unplugged, or its battery is empty: the table waits, and nothing is held any more
      if (ui.using === 'pad') { ui.using = null; ui.pause(); ui.toast('The gamepad is gone'); }
      for (const what in held) for (const by of held[what]) if (String(by).startsWith(p.by)) hold(null, what, by, false);
    }
    for (const g of list) {
      if (!pads.has(g.index)) pads.set(g.index, { by: `pad${g.index}:`, down: [], bumped: false, pull: 0 });
      const p = pads.get(g.index);
      const e = { timeStamp: g.timestamp };
      const was = p.down;
      p.down = g.buttons.map((b) => b.pressed || b.value > 0.3);
      if (p.down.some((on, i) => on && !was[i]) || g.axes.some((v) => Math.abs(v) > 0.6)) ui.using = 'pad';
      p.down.forEach((on, i) => { if (on !== !!was[i]) padButton(e, p.by + i, i, on); });
      padSticks(e, p, g.axes, dt);
    }
  }

  // ---- what the player feels ------------------------------------------------
  /** A light and a heavy motor (0 to 1) for `ms` on a gamepad, or a buzz of `buzz` ms from a phone in the hand. */
  function feel(light, heavy, ms, buzz) {
    if (prefs.rumble === false) return;
    if (ui.using === 'touch') { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(buzz); } // without a first touch the browser complains
    else if (ui.using === 'pad') {
      for (const g of navigator.getGamepads()) g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, weakMagnitude: light, strongMagnitude: heavy }).catch(() => {});
    }
  }
  const FEEL = { flipper: [0.25, 0, 25, 8], bumper: [0.5, 0.25, 45, 12], sling: [0.4, 0.3, 45, 12], drain: [0.3, 0.8, 260, 70], tilt: [1, 1, 500, [90, 40, 220]] };
  for (const n in FEEL) bus.on(n, (e) => { if (n !== 'flipper' || e.dir === 'up') feel(...FEEL[n]); }, 'controls');

  return { poll };
}
