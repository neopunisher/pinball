// In-browser checks of the arcade room: the real one, walked through with keys, wheel, mouse, fingers and a gamepad.
//   npm run shoot -- arcade --verify
import { special } from '../arcade.js';
import { ELEMENT_LISTS } from '../core/elements/index.js';
import { recall, store } from '../core/store.js';

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function run(A) {
  const out = [];
  const check = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info) });
  const { spots, lanes, me, renderer } = A;
  const canvas = renderer.domElement;
  const $ = (css) => document.querySelector(css);
  const text = (css) => $(`.arcade-card ${css}`).innerText.replace(/\s+/g, ' ').trim();
  const place = () => spots.findIndex((s) => s.id === A.selected); // of the machine you stand at, or -1
  const there = () => Math.abs(me.x - spots[place()]?.x) < 1;
  const go = (i) => { A.walkTo(spots[i].id); A.advance(4); };
  const send = (type, Kind, o, to = canvas) => { const e = new Kind(type, { bubbles: true, cancelable: true, ...o }); to.dispatchEvent(e); return e.defaultPrevented; };
  const kd = (code, o, to) => send('keydown', KeyboardEvent, { code, ...o }, to);
  const ku = (code) => send('keyup', KeyboardEvent, { code });
  const press = (code) => { kd(code); A.advance(0.05); ku(code); A.advance(2.5); };
  const last = spots.length - 1;

  // ---- keys ----
  go(2);
  const walked = [['ArrowRight', 3], ['KeyD', 4], ['ArrowLeft', 3], ['KeyA', 2]].map(([code, to]) => { press(code); return place() === to && there(); });
  check('one press of a key takes you to the next machine', walked.every(Boolean), walked);
  go(0);
  kd('ArrowRight');
  A.advance(3);
  ku('ArrowRight');
  const far = place();
  A.advance(2);
  check('a key that is held takes you along the row, and you stop in front of a machine', far > 2 && place() - far < 2 && there(), `${far}, then ${place()}`);
  go(3);
  const taken = [['KeyD', { metaKey: true }], ['ArrowLeft', { metaKey: true }], ['ArrowLeft', { altKey: true }], ['KeyS', { ctrlKey: true }]].map(([code, o]) => kd(code, o));
  A.advance(2);
  check('shortcuts of the browser stay with the browser', !taken.some(Boolean) && place() === 3, `${taken}, at ${place()}`);
  kd('KeyA');
  kd('KeyC', { metaKey: true }); // a Mac never tells that A goes up now
  A.advance(3);
  check('and let go of what was held', place() === 2, place());
  ku('KeyA');
  press('ArrowDown');
  const back = [place(), $('.arcade-card').matches('.hidden'), $('.arcade-hint').matches(':not(.hidden)'), me.z > 390];
  press('Enter');
  check('down steps back from the machines, Enter steps up to one', back.join() === '-1,true,true,true' && place() === 2 && !me.leaving, `${back}, then ${place()}`);
  check('Enter on a link follows the link', !kd('Enter', {}, $('.credit a')) && !me.leaving);

  // ---- the wheel, the mouse and fingers ----
  go(1);
  const wheel = (o) => send('wheel', WheelEvent, o);
  wheel({ deltaY: 100 });
  A.advance(2);
  const notch = place();
  await wait(300);
  for (let i = 0; i < 60; i++) wheel({ deltaX: 60 - i }); // a swipe on a touchpad runs out slowly
  A.advance(2);
  check('a notch of the wheel is one machine, and a touchpad that sends sixty at once does not run away with you', notch === 2 && place() === 3, `${notch}, ${place()}`);
  /** Where a machine is on the screen. */
  const on = (i) => {
    const p = spots[i].boxes[0].getCenter(A.camera.position.clone()).project(A.camera);
    const r = canvas.getBoundingClientRect();
    return { clientX: r.left + ((p.x + 1) / 2) * r.width, clientY: r.top + ((1 - p.y) / 2) * r.height };
  };
  press('ArrowDown');
  send('click', MouseEvent, on(4));
  A.advance(3);
  check('a click on a machine takes you to it', place() === 4 && there() && !me.leaving, place());
  send('click', MouseEvent, { clientX: canvas.clientWidth / 2, clientY: 2 });
  A.advance(3);
  const [beside, a, b] = [place(), on(4), on(5)];
  send('click', MouseEvent, { clientX: a.clientX + (b.clientX - a.clientX) * 0.55, clientY: canvas.clientHeight - 2 });
  A.advance(3);
  check('a click beside them steps back, and from back there it takes you to the nearest', beside === -1 && place() === 5, `${beside}, ${place()}`);
  const words = [];
  const say = () => words.push([$('.arcade-hint').textContent, text('.go')].join(' | ').replace(/\s+/g, ' ')); // the one that is hidden, too
  const finger = (type, x, buttons = +(type !== 'up'), y = 300) => send(`pointer${type}`, PointerEvent, { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, buttons });
  const swipe = (...xs) => { finger('down', 500); for (const x of xs) { finger('move', 500 + x); A.advance(0.03); } finger('up', 500 + xs.at(-1)); A.advance(2.5); };
  go(3);
  say();
  swipe(-15, -30, -45, -60);
  const flick = place();
  swipe(20, 40, 60);
  check('a swipe takes you to the next machine', flick === 4 && place() === 3, `${flick}, ${place()}`);
  finger('down', 500);
  finger('move', 503);
  finger('up', 503);
  A.advance(1);
  check('a finger that only taps leaves the row where it is', place() === 3 && there(), place());
  finger('down', 500);
  finger('move', 450);
  finger('move', 440, 0); // let go outside the window, and back again
  finger('move', 100, 0);
  A.advance(2);
  check('what is let go outside the window is let go', place() === 4 && there(), place());
  go(3);
  say();

  // ---- a gamepad ----
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  navigator.getGamepads = () => [pad];
  A.advance(0.1);
  pad.axes[0] = 1;
  A.advance(0.1);
  pad.axes[0] = 0;
  A.advance(2);
  const stick = place();
  pad.buttons[14].pressed = true;
  A.advance(0.1);
  pad.buttons[14].pressed = false;
  A.advance(2);
  const cross = place();
  say();
  pad.axes[1] = 1;
  A.advance(1);
  pad.axes[1] = 0;
  A.advance(0.1);
  const away = place();
  pad.buttons[0].pressed = true;
  A.advance(1);
  pad.buttons[0].pressed = false;
  delete navigator.getGamepads;
  check('the stick and the cross of a gamepad walk, and A steps up', stick === 4 && cross === 3 && away === -1 && place() === 3 && !me.leaving, `${stick}, ${cross}, ${away}, ${place()}`);
  check('the screen names what you have in hand', /←.*Enter/.test(words[0]) && !/←|Enter|click/.test(words[1] + words[2]) && /swipe/.test(words[1]) && /stick.*\(A\)/.test(words[2]), words.join(' / '));

  // ---- the rows ----
  /** Which row you are in, and how many machines to the side of machine 2. */
  const row = () => `${me.lane.n}:${Math.round((spots[place()].x - spots[2].x) / 128)}`;
  const sign = [...document.querySelectorAll('.arcade-rows button')];
  const pull = (by) => { finger('down', 500); for (const k of [0.3, 0.6, 1]) finger('move', 500 + 4 * k, 1, 300 + by * k); finger('up', 504, 0, 300 + by); A.advance(3); };
  const tilt = (y) => { navigator.getGamepads = () => [pad]; pad.axes[1] = y; A.advance(0.1); pad.axes[1] = 0; A.advance(3); delete navigator.getGamepads; };
  const ways = { keys: [() => press('ArrowUp'), () => press('ArrowDown')], finger: [() => pull(80), () => pull(-80)], gamepad: [() => tilt(-1), () => tilt(1)], sign: [() => { sign[0].click(); A.advance(3); }, () => { sign[1].click(); A.advance(3); }] };
  const crossed = Object.entries(ways).map(([what, [on, back]]) => { go(2); on(); const there = row(); back(); return `${what} ${there} ${row()}`; });
  check('to the next row and back: with the keys, a finger, a gamepad and the sign, always to the machine in line with you', crossed.every((c) => c.endsWith(' 1:0 0:0')), crossed.join(', '));
  const named = [0, lanes.length - 1].map((n) => { go(lanes[n].from); return `${$('.arcade-rows span').textContent} ${sign.map((b) => b.disabled)}`; });
  check('the sign names the row, and ends where the rows end', named.join() === `Row 1 of ${lanes.length} false,true,Row ${lanes.length} of ${lanes.length} true,false`, named.join(' | '));
  go(lanes[0].to);
  press('ArrowRight');
  check('after the last machine in a row comes the first one of the next', place() === lanes[1].from && there(), place());
  go(lanes[0].to - 1);
  swipe(-200, -400, -600, -800);
  const flung = place();
  swipe(-15, -30, -45, -60);
  check('a swipe however quick ends with the row, and one from its end goes on to the next', flung === lanes[0].to && place() === lanes[1].from, `${flung}, ${place()}`);

  // ---- the card ----
  const { id } = spots[1];
  const key = `${id === 'classic' ? 'pinball' : `pinball.${id}`}.scores`;
  const kept = store.getItem(key);
  store.setItem(key, JSON.stringify([400000, 300000, 20000, 1000].map((score, i) => ({ name: 'ABCD'[i].repeat(3), score }))));
  go(1);
  const card = Object.fromEntries(['.name', '.by', '.about', '.best', '.parts'].map((k) => [k, text(k)]));
  check('the card tells what it is, who made it, the best three and what is special on it', Object.values(card).every(Boolean) && (400000).toLocaleString() === card['.best'].split(' ')[2] && !card['.best'].includes('DDD'), JSON.stringify(card));
  if (kept === null) store.removeItem(key); else store.setItem(key, kept);
  const dumb = ELEMENT_LISTS.filter((list) => { const [one, two] = [[{}], [{}, {}]].map((l) => special({ [list]: l }).join()); return !one || !/^2 .*s/.test(two); });
  check('there are words for every kind of part', !dumb.length, dumb.join(', ') || special(Object.fromEntries(ELEMENT_LISTS.map((l) => [l, [{}, {}]]))).join(', '));
  const buttons = [...document.querySelectorAll('.arcade-card button')];
  go(0);
  const ends = [buttons.map((b) => b.disabled).join()];
  go(last);
  ends.push(buttons.map((b) => b.disabled).join());
  buttons[0].click();
  A.advance(2);
  check('the arrows on the card walk, as far as the row goes', ends.join(' ') === 'true,false,false false,false,true' && place() === last - 1, `${ends.join(' ')}, ${place()}`);

  const other = new DataTransfer();
  other.items.add(new File(['a cat'], 'cat.png'));
  send('drop', DragEvent, { dataTransfer: other }, window);
  await wait(200);
  A.advance(3);
  check('whoever drops something that is no machine is told so', place() === last && text('.wrong') === 'this file is not a zip', `${place()}: ${text('.wrong')}`);

  // ---- how a machine comes ----
  go(2);
  const one = spots[3];
  const state = () => ({ y: Math.round(one.body.position.y), on: one.on, shadow: one.own.wood.castShadow, upright: one.body.rotation.z === 0 && one.body.scale.y === 1, still: A.still });
  A.again(one.id);
  A.advance(0.1);
  const up = state();
  A.advance(0.42); // it has just touched the floor, and hops
  const hit = state();
  A.advance(2);
  const stands = state();
  check('a machine comes down from the ceiling, and is switched on when it has landed', up.y > 150 && !up.on && !up.shadow && !up.still && hit.y < 15 && hit.on > 0 && hit.on < 1 && !hit.upright && !stands.y && stands.on === 1 && stands.shadow && stands.upright, JSON.stringify([up, hit, stands]));
  check('and when it stands the room is still again: half the pictures will do', stands.still && !up.still && !hit.still);

  // ---- what it costs ----
  let painted = 0;
  const { initTexture } = renderer;
  renderer.initTexture = (t) => { painted++; initTexture.call(renderer, t); };
  go(0);
  painted = 0;
  kd('ArrowRight');
  A.advance(2);
  ku('ArrowRight');
  const walking = painted;
  A.advance(5);
  renderer.initTexture = initTexture;
  check('no picture is painted while you walk', !walking && painted > walking, `${walking} while walking, ${painted} standing`);
  const cost = () => { const { calls, triangles } = renderer.info.render; return { calls, triangles }; };
  go(2);
  press('ArrowDown');
  const door = cost();
  go(last);
  const end = cost(); // with nobody behind it
  check('what you do not see costs nothing', end.triangles < door.triangles * 0.75 && door.calls < 100, `${spots.length - 1} machines; from the door ${door.calls} calls, ${door.triangles} triangles, at the end of the last row ${end.calls}, ${end.triangles}`);
  const lights = (R) => { let n = 0; R.scene.traverse((o) => { if (o.isLight) n++; }); return n; };

  // ---- how it opens: once more, in a frame, for somebody who was here before, and with a machine that is broken ----
  const prefs = store.getItem('pinball.prefs');
  const mine = spots[spots.length - 3].id;
  store.setItem('pinball.prefs', JSON.stringify({ ...recall('pinball.prefs', {}), lastMachine: mine }));
  const db = await new Promise((ok, fail) => {
    const r = indexedDB.open('pinball', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('machines');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
  const shelf = () => db.transaction('machines', 'readwrite').objectStore('machines');
  shelf().put(new Uint8Array([1, 2, 3]), 'broken-one');
  const frame = Object.assign(document.createElement('iframe'), { src: location.pathname, style: 'position: fixed; left: 0; top: 0; width: 640px; height: 400px; border: 0; z-index: 9' });
  document.body.append(frame);
  let B = null;
  let early = null;
  const bar = []; // what the bar said while the room was built, and then how many machines stood
  const stood = [];
  const note = (list, v) => { if (v != null && !Number.isNaN(+v) && list.at(-1) !== +v) list.push(+v); };
  const meter = () => frame.contentDocument?.querySelector('.arcade-meter span')?.textContent.match(/(\d+) of (\d+)/);
  for (let i = 0; i < 2400 && !(B = frame.contentWindow?.__arcade); i++) {
    const c = frame.contentDocument?.querySelector('.arcade-card:not(.hidden) .name');
    if (c && !early) early = c.textContent;
    if (!frame.contentDocument?.body.matches('.open')) note(bar, frame.contentDocument?.querySelector('#loading .bar')?.getAttribute('aria-valuenow'));
    note(stood, meter()?.[1]);
    await wait(25);
  }
  if (B) {
    B.advance(3);
    const all = B.spots.filter((s) => !s.add);
    note(stood, meter()?.[1] ?? all.length); // when all stand it has nothing more to say, and goes
    const rising = (list) => list.every((v, i) => !i || v > list[i - 1]);
    check('while the room opens a bar says how far it is, and then how many machines stand', bar.length > 1 && rising(bar) && stood.length > 2 && rising(stood) && stood.at(-1) === all.length && all.every((s) => s.down && !s.fall && s.body.visible && !s.body.position.y), `the bar ${bar}; machines ${stood}`);
    const spot = (id) => B.spots.find((s) => s.id === id);
    const middle = (id) => spot(id).boxes[0].getCenter(B.camera.position.clone());
    const order = B.came.map((id) => Math.round(middle(id).distanceTo(middle(mine)) / 128)); // how many machines away
    check('whoever comes back stands at the machine played last, and can read about it before all are on', B.selected === mine && early === spot(mine).info.name, `${B.selected}, ${early}`);
    check('the machines come nearest first', order[0] < 2 && order.every((d, i) => i < 2 || d >= order[i - 2] - 1), order);
    const zips = frame.contentWindow.performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.zip')).sort((a, b) => a.startTime - b.startTime);
    check('the machine you will stand at is asked for first, and alone: the others would hold up the game itself', zips[0].name.includes(`/${mine}.`) && zips[1].startTime > zips[0].startTime + 20, zips.slice(0, 3).map((r) => `${r.name.split('/').pop()} ${Math.round(r.startTime)} ms`).join(', '));
    const broken = spot('broken-one');
    B.walkTo('broken-one');
    B.advance(3);
    const c = frame.contentDocument.querySelector('.arcade-card');
    check('a machine that will not load keeps its place and says why, and the others play', broken?.wrong && B.came.length === A.came.length && c.innerText.includes(broken.wrong) && c.querySelector('.go').hidden, `${broken?.wrong} | ${c.innerText.replace(/\s+/g, ' ')}`);
    check('one more machine is no lamp more', lights(B) === lights(A), `${lights(A)}, ${lights(B)}`);
    B.walkTo(mine);
    B.advance(3);
    frame.contentWindow.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', button: 1 }));
    B.play();
    const built = [];
    const table = () => frame.contentDocument?.querySelector('body:not(.arcade) #loading');
    for (let i = 0; i < 2400 && !frame.contentWindow.__pinball; i++) {
      note(built, table()?.querySelector('.bar')?.getAttribute('aria-valuenow'));
      await wait(25);
    }
    note(built, table()?.querySelector('.bar')?.getAttribute('aria-valuenow'));
    check('a table says how far it is while it is built, and then the bar goes', built.length > 1 && rising(built) && built.at(-1) === 100 && frame.contentWindow.getComputedStyle(table()).display === 'none', built);
    const drafts = frame.contentWindow.__pinball?.view.drafts;
    // the whole table in any case, and before that one now and then: a fast computer has no time for many
    const took = [...(frame.contentWindow.cl?.q ?? [])].find((c) => c[1] === 'game_load')?.[2].build_ms ?? Infinity;
    check('and meanwhile you see the table itself, as far as it is built', drafts > Math.min(2, Math.floor(took / 400)) && frame.contentDocument.body.classList.contains('watched'), `${drafts} pictures of it in ${took} ms`);
    const [to, using] = [new URLSearchParams(frame.contentWindow.location.search).get('machine'), frame.contentWindow.__pinball?.view.hand];
    check('Play opens the machine you stand at, and it asks for the buttons of what you have in hand', to === mine && using === 'touch', `${to}, ${using}`);
  } else check('the room opens a second time', false);
  frame.remove();
  shelf().delete('broken-one');
  db.close();
  if (prefs === null) store.removeItem('pinball.prefs'); else store.setItem('pinball.prefs', prefs);
  // full screen (src/full.js): G asks for it here too, and the hint says so. The browser's side is played, as at a table
  {
    const root = document.documentElement;
    let [el, asked] = [null, 0];
    const tell = () => document.dispatchEvent(new Event('fullscreenchange'));
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el });
    root.requestFullscreen = () => { asked++; el = root; tell(); return Promise.resolve(); };
    document.exitFullscreen = () => { el = null; tell(); return Promise.resolve(); };
    sessionStorage.removeItem('pinball.full');
    kd('KeyG'); ku('KeyG');
    const on = A.full.on && asked === 1 && sessionStorage.getItem('pinball.full') === '1';
    const hint = $('.arcade-hint').textContent.replace(/\s+/g, ' ');
    kd('KeyG'); ku('KeyG');
    await wait(320);
    const off = !A.full.on && sessionStorage.getItem('pinball.full') === null;
    for (const [of, name] of [[document, 'fullscreenElement'], [root, 'requestFullscreen'], [document, 'exitFullscreen']]) delete of[name];
    check('G fills the screen and gives it back, a table that is walked up to will have it too, and the hint names the key', on && off && /G\s+full screen/.test(hint), `on ${on}, off ${off}, hint "${hint}"`);
  }

  return out;
}
