// Customize drawer: machine, skins, plugins (with their settings), audio/graphics, load-a-plugin.
import { catalog, addUserMachine, removeUserMachine } from './machine/load.js';
import { byline } from './machine/machine.js';

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) e.append(k);
  return e;
};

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
  return addUserMachine(new Uint8Array(await file.arrayBuffer()));
}

export function createUI({ view, audio, plugins, game, prefs, savePrefs, applySkin, skins, machine }) {
  let machines = null;
  catalog().then((l) => { machines = l; });
  const drawer = document.getElementById('drawer');
  const toastEl = document.getElementById('toast');
  const api = {
    toggle() {
      drawer.classList.toggle('closed');
      if (!drawer.classList.contains('closed')) render();
    },
    toast(t, ms) { view.toast(t, ms); },
  };
  document.getElementById('menu-btn').addEventListener('click', () => api.toggle());
  void toastEl;

  function render() {
    drawer.textContent = '';
    drawer.append(el('h2', {}, 'Customize', el('button', { textContent: '✕', onclick: () => api.toggle() })));

    // which machine you are at, and the others in the arcade
    drawer.append(el('h3', { textContent: 'Machine' }));
    const mm = machine.manifest;
    drawer.append(el('div', { className: 'machine-now' }, el('b', { textContent: mm.name }), el('small', { className: 'by', textContent: byline(mm) }), el('small', { textContent: mm.description || '' })));
    drawer.append(el('div', { className: 'row' }, el('button', { textContent: '← Back to the arcade', onclick: () => { location.href = location.pathname; } })));
    if (machines) {
      const list = el('div', { className: 'machines' });
      for (const m of machines) {
        if (m.id === machine.id) continue;
        const a = el('a', { href: machineUrl(m.id), className: 'machine' }, el('b', { textContent: m.name }), el('small', { textContent: m.theme || '' }));
        if (m.user) a.append(el('button', { textContent: 'remove', title: 'Remove this added machine', onclick: async (e) => { e.preventDefault(); await removeUserMachine(m.id); machines = await catalog(); render(); } }));
        list.append(a);
      }
      drawer.append(list);
    }
    const zf = el('input', { type: 'file', accept: '.zip', onchange: async () => {
      const f = zf.files[0];
      if (!f) return;
      try {
        const man = await addMachineFile(f);
        api.toast('Added ' + man.name);
        machines = await catalog();
        render();
      } catch (e) { api.toast('Not a machine: ' + e.message, 5000); }
    } });
    if (CAN_ADD) {
      drawer.append(el('label', { className: 'row' }, el('span', { textContent: 'Add a machine (.zip)' }), zf));
      drawer.append(el('small', { textContent: TRUST_NOTE, style: 'opacity:.6' }));
    }

    drawer.append(el('h3', { textContent: skins.length > 1 ? 'Skin' : 'Look' }));
    const grid = el('div', { className: 'skins' });
    for (const s of skins) {
      const p = s.palette;
      const b = el('button', { className: 'skin' + (view.skin?.id === s.id ? ' on' : '') });
      b.append(el('div', { className: 'sw' }, ...[p.bg1, p.accent, p.accent2, p.text].map((c) => Object.assign(el('i'), { style: `background:${c}` }))));
      b.append(el('b', { textContent: s.name }), el('small', { textContent: s.description }));
      b.onclick = () => { applySkin(s.id); render(); };
      grid.append(b);
    }
    drawer.append(grid);

    for (const [kind, title] of [['feature', 'Special features'], ['animation', 'Animations'], ['other', 'Other plugins']]) {
      const list = [...plugins.defs.values()].filter((d) => (d.kind || 'other') === kind);
      if (!list.length) continue;
      drawer.append(el('h3', { textContent: title }));
      for (const d of list) drawer.append(pluginRow(d));
    }

    if (CAN_ADD) addPlugin();

    drawer.append(el('h3', { textContent: 'Sound & graphics' }));
    const vol = el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: audio.volume, oninput: () => { audio.setVolume(+vol.value); prefs.volume = +vol.value; savePrefs(); } });
    drawer.append(el('div', { className: 'row' }, el('span', { textContent: 'Volume' }), vol));
    const snd = el('input', { type: 'checkbox', id: 'sound-toggle', checked: !audio.muted, onchange: () => audio.setMuted(!snd.checked) });
    drawer.append(el('label', { className: 'row' }, el('span', { textContent: 'Sound (starts off)' }), snd));
    const cam = el('select', { onchange: () => { view.setCameraMode(cam.value); prefs.camera = cam.value; savePrefs(); } });
    for (const n of view.cameraList()) cam.append(new Option(n, n, false, n === view.camMode));
    drawer.append(el('div', { className: 'row' }, el('span', { textContent: 'Camera (C)' }), cam, el('button', { textContent: 'Reset angle', onclick: () => { view.resetOrbit(); savePrefs(); } })));
    const tog = (label, key) => {
      const c = el('input', { type: 'checkbox', checked: view.quality[key], onchange: () => { view.quality[key] = c.checked; prefs[key] = c.checked; savePrefs(); applySkin(view.skin.id); } });
      drawer.append(el('label', { className: 'row' }, el('span', { textContent: label }), c));
    };
    tog('Bloom glow', 'bloom');
    tog('Shadows', 'shadows');
    tog('Chrome reflections', 'reflections');
    tog('Glass shine', 'glass');
    tog('PBR materials', 'pbr');
    const tr = el('select', { onchange: () => { view.quality.texRes = +tr.value; prefs.texRes = +tr.value; savePrefs(); applySkin(view.skin.id); } });
    for (const v of [512, 1024, 2048]) tr.append(new Option(v + ' px', v, false, v === view.quality.texRes));
    drawer.append(el('label', { className: 'row' }, el('span', { textContent: 'Texture detail' }), tr));
    const dpr = el('select', { onchange: () => { view.quality.dpr = +dpr.value; prefs.dpr = +dpr.value; savePrefs(); view.resize(); } });
    for (const v of [0.75, 1, 1.5, 2]) dpr.append(new Option(v + '×', v, false, v === view.quality.dpr));
    drawer.append(el('div', { className: 'row' }, el('span', { textContent: 'Resolution' }), dpr));

    drawer.append(el('h3', { textContent: 'Game' }));
    drawer.append(el('div', { className: 'row' }, el('button', { textContent: 'New game', onclick: () => { audio.resume(); game.state.mode = 'attract'; game.start(); api.toggle(); } })));

    drawer.append(el('h3', { textContent: 'Controls' }));
    const h = el('div', { style: 'font-size:12px;line-height:1.9;opacity:.85' });
    h.innerHTML = '<kbd>Z</kbd> <kbd>←</kbd> left flipper &nbsp; <kbd>/</kbd> <kbd>→</kbd> right flipper<br><kbd>Space</kbd> hold to pull the plunger, release to launch<br><kbd>A</kbd> <kbd>D</kbd> <kbd>W</kbd> bump the table left / right / up (too much = TILT)<br><kbd>C</kbd> camera &nbsp; <kbd>B</kbd> ball camera &nbsp; <kbd>F</kbd> follow the ball<br>Drag the table to turn and tilt the camera, wheel or pinch to zoom (or <kbd>Q</kbd> <kbd>E</kbd> turn, <kbd>-</kbd> <kbd>=</kbd> zoom), <kbd>0</kbd> resets it<br><kbd>M</kbd> mute &nbsp; <kbd>Tab</kbd> this menu &nbsp; <kbd>Enter</kbd> start';
    drawer.append(h);
    drawer.append(credit());
  }

  function addPlugin() {
    drawer.append(el('h3', { textContent: 'Add a plugin' }));
    const url = el('input', { type: 'text', placeholder: 'https://…/plugin.js', style: 'flex:1' });
    drawer.append(el('div', { className: 'row' }, url, el('button', { textContent: 'Load', onclick: async () => {
      try { const d = await plugins.loadFromUrl(url.value.trim()); api.toast('Loaded ' + d.name); render(); } catch (e) { api.toast('Failed: ' + e.message); }
    } })));
    const file = el('input', { type: 'file', accept: '.js,.mjs', onchange: async () => {
      const f = file.files[0];
      if (!f) return;
      const blob = URL.createObjectURL(new Blob([await f.text()], { type: 'text/javascript' }));
      try { const d = await plugins.loadFromUrl(blob); api.toast('Loaded ' + d.name); render(); } catch (e) { api.toast('Failed: ' + e.message); }
    } });
    drawer.append(el('div', { className: 'row' }, file));
    drawer.append(el('small', { textContent: 'A plugin is a JS module that default-exports { id, name, setup(api) }. See README.md.', style: 'opacity:.6' }));
  }

  function pluginRow(d) {
    const on = plugins.isEnabled(d.id);
    const row = el('div', { className: 'plugin' });
    const cb = el('input', { type: 'checkbox', checked: on, onchange: () => { cb.checked ? plugins.enable(d.id) : plugins.disable(d.id); render(); } });
    row.append(el('label', { className: 'top' }, cb, el('span', {}, el('b', { textContent: d.name }), el('small', { textContent: d.description || '' }))));
    if (on && d.settings?.length) {
      const set = el('div', { className: 'set' });
      const cur = plugins.getSettings(d.id);
      for (const s of d.settings) {
        set.append(el('span', { textContent: s.label }));
        let inp;
        if (s.type === 'bool') inp = el('input', { type: 'checkbox', checked: !!cur[s.key], onchange: () => plugins.setSetting(d.id, s.key, inp.checked) });
        else if (s.type === 'select') {
          inp = el('select', { onchange: () => plugins.setSetting(d.id, s.key, inp.value) });
          for (const o of s.options) inp.append(new Option(o, o, false, o === cur[s.key]));
        } else inp = el('input', { type: 'range', min: s.min, max: s.max, step: s.step ?? 1, value: cur[s.key], oninput: () => plugins.setSetting(d.id, s.key, +inp.value) });
        set.append(inp);
      }
      row.append(set);
    }
    return row;
  }

  return api;
}
