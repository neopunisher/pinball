// The arcade room: every machine stands in a row. Walk along it, step up to one, press Enter to play.
// Cabinets are dressed with the machine's own playfield and backglass art, straight from its zip.
import * as THREE from 'three';
import { catalog, loadMachine } from './machine/load.js';
import { paintPlayfield, PX } from './skins/_paint.js';
import { drawBackbox } from './render/scoreboard.js';
import { addMachineFile, CAN_ADD, credit, machineUrl, TRUST_NOTE } from './ui.js';
import { byline } from './machine/machine.js';

const SPACING = 128; // cm between machines
const EYE = 162;
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) e.append(k);
  return e;
};

function scoresFor(id) {
  const key = id === 'classic' ? 'pinball' : `pinball.${id}`;
  try {
    const l = JSON.parse(localStorage.getItem(`${key}.scores`) || '[]');
    if (Array.isArray(l) && l.length) return l;
    const h = +localStorage.getItem(`${key}.high`) || 0;
    return h ? [{ name: '---', score: h }] : [];
  } catch {
    return [];
  }
}

function carpet() {
  const c = el('canvas', { width: 512, height: 512 });
  const g = c.getContext('2d');
  g.fillStyle = '#0d0b1e';
  g.fillRect(0, 0, 512, 512);
  let s = 12345;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cols = ['#ff3d9a', '#2ee6d6', '#ffd23f', '#7c5cff', '#ff7a2e'];
  for (let i = 0; i < 90; i++) {
    const x = r() * 512;
    const y = r() * 512;
    g.save();
    // draw each shape nine times so the pattern tiles without seams
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      g.save();
      g.translate(x + ox, y + oy);
      g.rotate(r() * 0 + i);
      g.strokeStyle = g.fillStyle = cols[i % cols.length];
      g.globalAlpha = 0.75;
      g.lineWidth = 3;
      const k = i % 4;
      if (k === 0) { g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(-4, -12, 4, 0); g.quadraticCurveTo(12, 12, 20, 0); g.stroke(); }
      else if (k === 1) { g.beginPath(); g.moveTo(0, -8); g.lineTo(8, 7); g.lineTo(-8, 7); g.closePath(); g.stroke(); }
      else if (k === 2) g.fillRect(-3, -3, 6, 6);
      else { g.beginPath(); g.arc(0, 0, 6, 0, 7); g.stroke(); }
      g.restore();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function sign(text, color, w = 1024, h = 256) {
  const c = el('canvas', { width: w, height: h });
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${h * 0.62}px "Arial Black", Impact, system-ui, sans-serif`;
  g.shadowColor = color;
  for (const b of [40, 22, 10]) { g.shadowBlur = b; g.fillStyle = color; g.fillText(text, w / 2, h / 2); }
  g.shadowBlur = 0;
  g.fillStyle = '#fff';
  g.globalAlpha = 0.85;
  g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Build one cabinet. Returns { group, tick(t), light, bb } */
function cabinet(m) {
  const skin = m.skins[0];
  const P = skin.palette;
  const mat = skin.materials || {};
  const group = new THREE.Group();
  const side = new THREE.MeshStandardMaterial({ color: mat.cabinet?.color || '#3b2413', roughness: 0.55 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#d0d4da', metalness: 1, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.7 });
  const accent = new THREE.MeshBasicMaterial({ color: P.accent });
  const TW = 66;
  const TL = (TW * m.layout.length) / m.layout.width;
  const tilt = 0.115;

  // lower cabinet, tilted like the real thing
  const body = new THREE.Group();
  body.position.set(0, 86, 0);
  body.rotation.x = tilt;
  const box = new THREE.Mesh(new THREE.BoxGeometry(TW + 8, 40, TL + 8), side);
  box.position.y = -21;
  body.add(box);
  // playfield under glass
  const pc = el('canvas', { width: m.layout.width * PX, height: m.layout.length * PX });
  paintPlayfield(pc.getContext('2d'), skin, m.layout);
  const pt = new THREE.CanvasTexture(pc);
  pt.colorSpace = THREE.SRGBColorSpace;
  pt.anisotropy = 8;
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(TW, TL).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pt, color: '#8a8a8a' })); // unlit: the art is the light source here, like a lit playfield in a dark room
  pf.position.y = -0.7; // just proud of the box top
  body.add(pf);
  // a few things standing on the playfield so it does not read as a flat picture
  const sx = TW / m.layout.width;
  const at = (x, y, h = 0) => new THREE.Vector3((x - m.layout.width / 2) * sx, -0.7 + h, -(y - m.layout.length / 2) * sx);
  const cap = new THREE.MeshStandardMaterial({ color: mat.bumperCap?.color || '#fff', emissive: mat.bumperCap?.emissive || P.accent, emissiveIntensity: 1.2, roughness: 0.3 });
  const caps = [];
  for (const b of m.layout.bumpers) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(b.r * sx, b.r * sx * 0.9, 2.6, 20), cap.clone());
    c.position.copy(at(b.x, b.y, 1.3));
    body.add(c);
    caps.push(c);
  }
  const flipMat = new THREE.MeshStandardMaterial({ color: mat.flipper?.color || '#eee', roughness: 0.4 });
  for (const f of m.layout.flippers) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(f.len * sx, 1.2, 2.2), flipMat);
    const a = f.dir > 0 ? f.rest : Math.PI - f.rest;
    fl.position.copy(at(f.x + (Math.cos(a) * f.len) / 2, f.y + (Math.sin(a) * f.len) / 2, 0.7));
    fl.rotation.y = a;
    body.add(fl);
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(TW, TL).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.05, roughness: 0.05, depthWrite: false }));
  glass.position.y = 4.2;
  body.add(glass);
  for (const sgn of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.5, TL + 8), chrome);
    rail.position.set(sgn * (TW / 2 + 2.8), 1.2, 0);
    body.add(rail);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 1.2, 16).rotateZ(Math.PI / 2), accent);
    btn.position.set(sgn * (TW / 2 + 4.4), -8, TL / 2 - 8);
    body.add(btn);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(TW + 8, 4.5, 7), chrome);
  bar.position.set(0, 2.2, TL / 2 + 1.5);
  body.add(bar);
  const door = new THREE.Mesh(new THREE.BoxGeometry(26, 22, 1), dark);
  door.position.set(0, -24, TL / 2 + 4.3);
  body.add(door);
  for (const dx of [-5, 5]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 0.6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }));
    slot.position.set(dx, -20, TL / 2 + 4.9);
    body.add(slot);
  }
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 12).rotateX(Math.PI / 2), chrome);
  knob.position.set(TW / 2 - 5, -12, TL / 2 + 8);
  body.add(knob);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(TW + 8.6, 3, TL + 8.6), accent);
  stripe.position.y = -30;
  body.add(stripe);
  group.add(body);
  // legs
  for (const sgn of [-1, 1]) for (const fz of [-1, 1]) {
    const z = (fz * (TL - 6)) / 2;
    const top = 86 - 30 - Math.sin(tilt) * z;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(4, top, 4), chrome);
    leg.position.set(sgn * (TW / 2 + 2.5), top / 2, z * Math.cos(tilt));
    group.add(leg);
  }
  // backbox with the live scoreboard
  const bbW = TW + 14;
  const bbH = (bbW - 6) * (660 / 1024) + 6;
  const bz = -TL / 2 + 6;
  const by = 86 + Math.sin(tilt) * (TL / 2) + 10 + bbH / 2;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(TW - 6, 16, 14), side);
  neck.position.set(0, by - bbH / 2 - 6, bz - 2);
  group.add(neck);
  const back = new THREE.Mesh(new THREE.BoxGeometry(bbW, bbH, 22), side);
  back.position.set(0, by, bz);
  group.add(back);
  const bc = el('canvas', { width: 1024, height: 660 });
  const bt = new THREE.CanvasTexture(bc);
  bt.colorSpace = THREE.SRGBColorSpace;
  const glassBB = new THREE.Mesh(new THREE.PlaneGeometry(bbW - 6, bbH - 6), new THREE.MeshBasicMaterial({ map: bt }));
  glassBB.position.set(0, by, bz + 11.2);
  group.add(glassBB);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(bbW + 1, 2, 23), accent);
  trim.position.set(0, by + bbH / 2 + 1, bz);
  group.add(trim);

  // its own pool of coloured light
  const light = new THREE.PointLight(P.accent, 0, 260, 1.6);
  light.position.set(0, 190, TL / 2 - 20);
  group.add(light);
  const glow = new THREE.PointLight(P.accent2 || P.accent, 0, 160, 1.8);
  glow.position.set(0, 120, 10);
  group.add(glow);

  const scores = scoresFor(m.id);
  const game = { t: 0, state: { score: 0, ball: 0, balls: m.rules?.game?.balls || 3, mode: 'attract', bonusMult: 1, high: scores[0]?.score || 0 }, display: { current: () => '' }, story: null, entry: null, scores };
  let lastDraw = -1;
  const phase = Math.random() * 10;
  return {
    group,
    width: TW + 14,
    best: scores[0],
    tick(t, near) {
      game.t = t + phase;
      const step = Math.floor((t + phase) * 2);
      if (step !== lastDraw) {
        lastDraw = step;
        drawBackbox(bc.getContext('2d'), 1024, 660, { skin, game, t: t + phase, getImage: m.image });
        bt.needsUpdate = true;
      }
      const k = near ? 1 : 0.4;
      light.intensity = 9000 * k * (0.85 + 0.15 * Math.sin(t * 2 + phase));
      glow.intensity = 2500 * k;
      caps.forEach((c, i) => { c.material.emissiveIntensity = 0.5 + (Math.sin(t * 5 + i * 2.1 + phase) > 0.3 ? 1.6 : 0); });
      pf.material.color.setScalar(near ? 1 : 0.5);
    },
  };
}

function kiosk() {
  const group = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(10, 120, 10), new THREE.MeshStandardMaterial({ color: '#1a1a2a', roughness: 0.6 }));
  post.position.y = 60;
  group.add(post);
  const c = el('canvas', { width: 512, height: 512 });
  const g = c.getContext('2d');
  g.fillStyle = '#0c0c18';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#2ee6d6';
  g.lineWidth = 10;
  g.setLineDash([26, 16]);
  g.strokeRect(24, 24, 464, 464);
  g.fillStyle = '#2ee6d6';
  g.textAlign = 'center';
  g.font = '900 220px system-ui, sans-serif';
  g.fillText('+', 256, 250);
  g.font = '800 44px system-ui, sans-serif';
  g.fillText('YOUR MACHINE', 256, 340);
  g.font = '600 30px system-ui, sans-serif';
  g.fillStyle = '#cfeff0';
  g.fillText('drop a .pinball.zip here', 256, 394);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: t }));
  board.position.set(0, 140, 6);
  group.add(board);
  const backing = new THREE.Mesh(new THREE.BoxGeometry(74, 74, 4), new THREE.MeshStandardMaterial({ color: '#101020' }));
  backing.position.set(0, 140, 3.5);
  group.add(backing);
  const light = new THREE.PointLight('#2ee6d6', 3000, 220, 1.7);
  light.position.set(0, 170, 60);
  group.add(light);
  return { group, tick() {} };
}

export async function startArcade() {
  document.body.classList.add('arcade');
  document.title = 'The Arcade · Pinball 3D';
  const stage = document.getElementById('stage');
  const uiEl = document.getElementById('arcade-ui');
  const status = el('div', { className: 'arcade-status', textContent: 'Switching the machines on…' });
  uiEl.append(status);

  const list = await catalog();
  const loaded = (await Promise.all(list.map((info) => loadMachine(info.id).then((m) => ({ info, m })).catch((e) => { console.error(`[arcade] ${info.id} would not load`, e); return null; })))).filter(Boolean);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05040c');
  scene.fog = new THREE.Fog('#05040c', 500, 1500);
  const camera = new THREE.PerspectiveCamera(58, 1, 5, 3000);

  const n = loaded.length + 1; // + the "add yours" stand
  const rowW = n * SPACING;
  const roomW = Math.max(900, rowW + 360);
  const roomD = 760;
  const x0 = -rowW / 2 + SPACING / 2;

  // room
  const ct = carpet();
  ct.repeat.set(roomW / 220, roomD / 220);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95 }));
  floor.position.z = roomD / 2 - 140;
  scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#17122b', roughness: 0.9 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(roomW, 340), wallMat);
  wall.position.set(0, 170, -140);
  scene.add(wall);
  for (const sgn of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(roomD, 340), wallMat);
    w.rotation.y = -sgn * Math.PI / 2;
    w.position.set((sgn * roomW) / 2, 170, roomD / 2 - 140);
    scene.add(w);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#07060f', roughness: 1 }));
  ceil.position.set(0, 340, roomD / 2 - 140);
  scene.add(ceil);
  // neon: two tubes along the back wall and the sign
  for (const [y, col] of [[262, '#ff3d9a'], [250, '#2ee6d6']]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(roomW - 120, 2.4, 2.4), new THREE.MeshBasicMaterial({ color: col }));
    tube.position.set(0, y, -137);
    scene.add(tube);
  }
  const st = sign('ARCADE', '#ff3d9a');
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(300, 75), new THREE.MeshBasicMaterial({ map: st, transparent: true }));
  sg.position.set(0, 300, -136);
  scene.add(sg);
  scene.add(new THREE.HemisphereLight('#8a7cff', '#1a1026', 0.55));
  const washA = new THREE.PointLight('#ff3d9a', 60000, 900, 1.5);
  washA.position.set(-roomW / 4, 300, 200);
  const washB = new THREE.PointLight('#2ee6d6', 60000, 900, 1.5);
  washB.position.set(roomW / 4, 300, 200);
  scene.add(washA, washB);

  // the row
  const spots = [];
  loaded.forEach(({ info, m }, i) => {
    const cab = cabinet(m);
    cab.group.position.set(x0 + i * SPACING, 0, 0);
    scene.add(cab.group);
    spots.push({ id: m.id, x: x0 + i * SPACING, info: { ...info, ...m.manifest }, cab, m });
  });
  if (CAN_ADD) {
    const ks = kiosk();
    ks.group.position.set(x0 + loaded.length * SPACING, 0, -40);
    scene.add(ks.group);
    spots.push({ id: '+', x: x0 + loaded.length * SPACING, info: { name: 'Add a machine', description: 'Load a .pinball.zip: a whole table (layout, physics, art, rules, plugins) in one file.', theme: 'yours' }, cab: ks, add: true });
  }

  // ---- you ----
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem('pinball.prefs') || '{}'); } catch { /* ignore */ }
  const startAt = spots.find((s) => s.id === prefs.lastMachine);
  const me = { x: startAt ? startAt.x : 0, z: startAt ? 300 : 400, bob: 0, target: null, leaving: null };
  const look = new THREE.Vector3(me.x, 110, 0);
  let sel = null;
  const keys = new Set();

  // prompt card
  const card = el('div', { className: 'arcade-card hidden' });
  const hint = el('div', { className: 'arcade-hint', innerHTML: 'Walk up to a machine &nbsp; <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> &nbsp; or click one' });
  const fade = el('div', { className: 'arcade-fade' });
  const file = el('input', { type: 'file', accept: '.zip', style: 'display:none' });
  const pad = el('div', { className: 'arcade-pad' });
  for (const [label, code] of [['◀', 'ArrowLeft'], ['▲', 'ArrowUp'], ['▼', 'ArrowDown'], ['▶', 'ArrowRight']]) {
    const b = el('button', { textContent: label });
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(code); me.target = null; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => keys.delete(code));
    pad.append(b);
  }
  status.remove();
  uiEl.append(hint, card, pad, ...(CAN_ADD ? [file] : []), credit(), fade);

  async function addZip(f) {
    try {
      const man = await addMachineFile(f);
      location.href = `${location.pathname}?added=${encodeURIComponent(man.id)}`;
    } catch (e) {
      showCard({ name: 'That zip is not a machine', description: String(e.message || e), theme: 'error' }, null);
    }
  }
  file.addEventListener('change', () => file.files[0] && addZip(file.files[0]));
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => { e.preventDefault(); const f = [...(e.dataTransfer?.files || [])].find((x) => /\.zip$/i.test(x.name)); if (f && CAN_ADD) addZip(f); });

  function showCard(info, spot) {
    card.textContent = '';
    card.classList.remove('hidden');
    card.append(el('small', { className: 'theme', textContent: (info.theme || '').toUpperCase() }), el('b', { textContent: info.name }));
    if (byline(info)) card.append(el('small', { className: 'by', textContent: byline(info) }));
    card.append(el('p', { textContent: info.description || '' }));
    if (!spot) return;
    if (spot.add) {
      card.append(el('p', { className: 'warn', textContent: TRUST_NOTE }));
      card.append(el('button', { textContent: 'Choose a zip…  (Enter)', onclick: () => file.click() }));
    } else {
      const best = spot.cab.best;
      card.append(el('p', { className: 'best', textContent: best ? `High score  ${best.name}  ${Math.round(best.score).toLocaleString()}` : 'No high score yet' }));
      card.append(el('button', { textContent: 'Play  (Enter)', onclick: () => play() }));
    }
  }
  function play() {
    if (!sel || me.leaving) return;
    if (sel.add) { file.click(); return; }
    me.leaving = { t: 0, spot: sel };
    fade.classList.add('on');
    setTimeout(() => { location.href = machineUrl(sel.id); }, 650);
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); play(); return; }
    if (/^(Arrow|Key[WASD])/.test(e.code)) { keys.add(e.code); me.target = null; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  const ray = new THREE.Raycaster();
  renderer.domElement.addEventListener('click', (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    let hit = null;
    let best = Infinity;
    for (const s of spots) {
      const h = ray.intersectObject(s.cab.group, true)[0];
      if (h && h.distance < best) { best = h.distance; hit = s; }
    }
    if (!hit) return;
    if (hit === sel && Math.abs(me.x - hit.x) < 12) play();
    else me.target = { x: hit.x, z: 222 };
  });

  function resize() {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 74 : 58;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  let t = 0;
  function step(dt) {
    t += dt;
    if (me.leaving) {
      // step right up to the glass
      me.leaving.t += dt;
      me.x += (me.leaving.spot.x - me.x) * Math.min(1, dt * 8);
      me.z += (150 - me.z) * Math.min(1, dt * 5);
    } else {
      let dx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      let dz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      if (me.target) {
        const tx = me.target.x - me.x;
        const tz = me.target.z - me.z;
        const d = Math.hypot(tx, tz);
        if (d < 4) me.target = null;
        else { dx = tx / d; dz = tz / d; }
      }
      const len = Math.hypot(dx, dz);
      if (len > 0) {
        const sp = 260 * dt / len;
        me.x = Math.max(-roomW / 2 + 60, Math.min(roomW / 2 - 60, me.x + dx * sp));
        me.z = Math.max(205, Math.min(roomD - 200, me.z + dz * sp));
        me.bob += dt * 9;
      }
    }
    // who are you standing at?
    let near = null;
    for (const s of spots) if (Math.abs(me.x - s.x) < SPACING * 0.42 && me.z < 330) near = s;
    if (near !== sel) {
      sel = near;
      if (sel) showCard(sel.info, sel);
      else card.classList.add('hidden');
      hint.classList.toggle('hidden', !!sel);
    }
    for (const s of spots) s.cab.tick(t, s === sel);
    const leaving = me.leaving ? Math.min(1, me.leaving.t / 0.6) : 0;
    camera.position.set(me.x, EYE + Math.sin(me.bob) * 1.6 + leaving * 6, me.z);
    const lx = sel ? sel.x : me.x;
    look.x += (lx - look.x) * Math.min(1, dt * 5);
    look.y += ((sel ? 78 : 120) - look.y) * Math.min(1, dt * 4);
    look.z += ((sel ? 30 : -60) - look.z) * Math.min(1, dt * 4);
    camera.lookAt(look);
  }
  function frame() {
    step(Math.min(0.05, clock.getDelta()));
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();

  const added = new URLSearchParams(location.search).get('added');
  if (added) {
    const s = spots.find((x) => x.id === added);
    if (s) { me.x = s.x; me.z = 300; }
    history.replaceState(null, '', location.pathname);
  }

  // for automated checks: walk without a keyboard, read what is selected
  window.__arcade = {
    spots, me, scene, camera, renderer,
    get selected() { return sel?.id || null; },
    walkTo(id) { const s = spots.find((x) => x.id === id); if (s) me.target = { x: s.x, z: 222 }; return !!s; },
    advance(sec) { for (let i = 0; i < Math.round(sec * 60); i++) step(1 / 60); renderer.render(scene, camera); },
    play,
  };
}
