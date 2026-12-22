// Keyboard + touch input. Keys:
//  Z / ←  left flipper     / . → right flipper    Space ↓ hold & release: plunger
//  A D W  nudge            C camera               M mute      Tab/Esc menu     Enter start
export function bindControls({ game, view, audio, ui, prefs = {}, savePrefs = () => {} }) {
  const down = new Set();
  // any play button skips a drain replay
  const skipReplay = () => (view.replay ? (view.stopReplay(), true) : false);
  const start = () => {
    audio.resume();
    if (game.state.mode === 'attract' || game.state.mode === 'over') game.start();
  };
  const map = {
    KeyZ: 'left', ArrowLeft: 'left', ShiftLeft: 'left',
    Slash: 'right', Period: 'right', ArrowRight: 'right', ShiftRight: 'right',
  };
  const plungerKeys = new Set(['Space', 'ArrowDown']);
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    audio.resume();
    if (e.repeat) { if (map[e.code] || plungerKeys.has(e.code)) e.preventDefault(); return; }
    if ((map[e.code] || plungerKeys.has(e.code) || e.code === 'Enter') && skipReplay()) { e.preventDefault(); return; }
    if (game.entry) {
      // entering initials: flippers change the letter, launch (or Enter) sets it
      if (map[e.code]) game.flipper(map[e.code], true);
      else if (plungerKeys.has(e.code) || e.code === 'Enter') game.plunger(true);
      else return;
      e.preventDefault();
      return;
    }
    if (map[e.code]) { game.flipper(map[e.code], true); e.preventDefault(); return; }
    if (plungerKeys.has(e.code)) {
      e.preventDefault();
      if (game.state.mode === 'attract' || game.state.mode === 'over') start();
      else game.plunger(true);
      return;
    }
    switch (e.code) {
      case 'Enter': start(); break;
      case 'KeyA': game.nudge(-1, 0); break;
      case 'KeyD': game.nudge(1, 0); break;
      case 'KeyW': game.nudge(0, 1); break;
      case 'KeyC': ui.toast('Camera: ' + view.cycleCamera()); prefs.camera = view.camMode; savePrefs(); break;
      case 'KeyB': view.setCameraMode(view.camMode === 'ball' ? 'player' : 'ball'); ui.toast('Camera: ' + view.camMode); prefs.camera = view.camMode; savePrefs(); break;
      case 'KeyM': audio.setMuted(!audio.muted); ui.toast(audio.muted ? 'Sound off' : 'Sound on'); break;
      case 'Tab': case 'Escape': e.preventDefault(); ui.toggle(); break;
      default:
    }
  });
  window.addEventListener('keyup', (e) => {
    if (map[e.code]) game.flipper(map[e.code], false);
    if (plungerKeys.has(e.code)) game.plunger(false);
  });
  window.addEventListener('blur', () => { game.flipper('left', false); game.flipper('right', false); game.plunger(false); });

  // touch: left/right halves are flippers, the LAUNCH button is the plunger
  const surface = view.el;
  const touches = new Map();
  const upd = (ev) => {
    for (const t of ev.changedTouches) {
      if (ev.type === 'touchend' || ev.type === 'touchcancel') {
        const k = touches.get(t.identifier);
        if (k) game.flipper(k, false);
        touches.delete(t.identifier);
      } else if (ev.type === 'touchstart') {
        audio.resume();
        if (skipReplay()) continue;
        if (!game.entry && (game.state.mode === 'attract' || game.state.mode === 'over')) { start(); continue; }
        const k = t.clientX < window.innerWidth / 2 ? 'left' : 'right';
        touches.set(t.identifier, k);
        game.flipper(k, true);
      }
    }
    ev.preventDefault();
  };
  for (const n of ['touchstart', 'touchend', 'touchcancel']) surface.addEventListener(n, upd, { passive: false });
  const lb = document.getElementById('launch');
  if (lb) {
    const press = (v) => (e) => { e.preventDefault(); audio.resume(); if (!game.entry && (game.state.mode === 'attract' || game.state.mode === 'over')) start(); else game.plunger(v); };
    lb.addEventListener('pointerdown', press(true));
    lb.addEventListener('pointerup', press(false));
    lb.addEventListener('pointerleave', press(false));
  }
}
