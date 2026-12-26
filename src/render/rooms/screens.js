// Big screens that stand in a room (see ../room.js) and show how the game is going, as television does on a long evening. The room
// says where they stand: screen({ at: Matrix4, w, h, show: 'map' or 'list' }). What is on them the game sends, always all of it:
//
//   bus.emit('screens', { ... })      a plugin: api.emit('screens', { ... })
//     title     what the programme is called
//     colors    { left, right, third }: each side has its colour. Everything below names a side by these words
//     sides     [{ name, side, n }, ...] the count, two or three of them
//     list      [{ who, what, side }, ...] what has come in, the newest first
//     map       { cells: { TX: [column, row], ... }, won: [['TX', 'left'], ...], now: 'TX', text: '12 OF 50', name, picture }: a field of tiles,
//               each in the colours of whoever has it; the one that is open now, its name and its outline (as in seesaws)
//     pot       { name, text, note } a prize that grows, on a strip at the foot
//     news      { who, what, side, note } takes both screens for as long as it is sent: this has just happened
//     cheer     'left' | 'right' | 'third' | 'all': who in the room is glad about it
//
// Until something comes they show the machine's name. They are painted only when something is sent, and mirrored in a polished floor.
import * as THREE from 'three';
import { outlines } from '../../core/elements/seesaws.js';
import { label } from '../draw.js';
import { GROUND } from './shell.js';

const [W, H] = [1024, 576]; // what the painting below counts in
const FONT = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const [NIGHT, INK, PAPER, FAINT] = ['#0a1330', '#050a18', '#fff6e4', '#8fa3c8'];
const USUAL = { left: '#2f7bff', right: '#ff3b45', third: '#ffd34a' };

const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const word = (c, text, x, y, size, fill, { fit = Infinity, from = 'center' } = {}) => {
  c.fillStyle = fill;
  if (from === 'center') { label(c, String(text), x, y, size, { font: FONT, fit }); return; }
  c.font = `900 ${size}px ${FONT}`;
  label(c, String(text), from === 'left' ? x + Math.min(fit, c.measureText(text).width) / 2 : x - Math.min(fit, c.measureText(text).width) / 2, y, size, { font: FONT, fit });
};
/** The colour of a side, and the ink that can be read on it. */
const on = (side) => (side === 'third' ? INK : '#ffffff');

const PAGES = {
  /** What has just come in: nobody in the room can miss it. */
  news(c, { colors, news }) {
    const hue = colors[news.side] || NIGHT;
    c.fillStyle = hue;
    c.fillRect(0, 0, W, H);
    c.fillStyle = INK;
    c.globalAlpha = 0.16;
    for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(W / 2, H / 2); c.arc(W / 2, H / 2, W, (i * Math.PI) / 6, ((i + 0.5) * Math.PI) / 6); c.fill(); }
    c.globalAlpha = 1;
    box(c, 0, 176, W, 224, 0, news.side === 'third' ? '#fff3b0' : INK);
    const ink = news.side === 'third' ? INK : PAPER;
    word(c, news.note || 'JUST IN', W / 2, 98, 86, on(news.side), { fit: 960 });
    word(c, news.who, W / 2, 288, 156, ink, { fit: 960 });
    word(c, news.what, W / 2, 488, 92, on(news.side), { fit: 960 });
  },
  map(c, { title, colors, map, pot }) {
    head(c, title, map.text);
    const s = 52;
    const has = (id) => [...new Set((map.won || []).filter((o) => o[0] === id).map((o) => o[1]))]; // who has won something there
    for (const [id, [x, y]] of Object.entries(map.cells)) {
      const [px, py] = [22 + x * s, 90 + y * s];
      const won = has(id);
      box(c, px, py, s - 5, s - 5, 6, won.length ? colors[won[0]] : '#1c2a54');
      if (won.length > 1) { c.save(); c.beginPath(); c.roundRect(px, py, s - 5, s - 5, 6); c.clip(); c.fillStyle = colors[won[1]]; c.beginPath(); c.moveTo(px + s, py); c.lineTo(px + s, py + s); c.lineTo(px, py + s); c.fill(); c.restore(); }
      if (id === map.now) { c.strokeStyle = PAPER; c.lineWidth = 6; c.beginPath(); c.roundRect(px + 1, py + 1, s - 7, s - 7, 6); c.stroke(); }
      word(c, id, px + (s - 5) / 2, py + (s - 5) / 2, 25, won.length ? on(won[0]) : FAINT);
    }
    // the one that is open now
    box(c, 612, 90, 390, 411, 14, '#12234d');
    if (map.picture) {
      c.beginPath();
      for (const o of outlines(map.picture)) { o.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](807 + x * 138, 252 - y * 138)); c.closePath(); }
      const won = has(map.now);
      c.fillStyle = won.length ? colors[won[won.length - 1]] : '#3a4d80';
      c.fill();
      Object.assign(c, { strokeStyle: PAPER, lineWidth: 6, lineJoin: 'round' });
      c.stroke();
    }
    if (map.name) word(c, map.name, 807, 452, 58, PAPER, { fit: 360 });
    foot(c, pot, colors);
  },
  list(c, { title, colors, sides = [], list = [], pot }) {
    head(c, title, 'LIVE');
    const all = sides.reduce((sum, o) => sum + o.n, 0);
    const wide = (W - 44 - 16 * (sides.length - 1)) / Math.max(1, sides.length);
    sides.forEach((o, i) => { // the count
      const x = 22 + i * (wide + 16);
      box(c, x, 90, wide, 138, 14, colors[o.side]);
      word(c, o.n, x + wide / 2, 143, 104, on(o.side));
      word(c, o.name, x + wide / 2, 205, 36, on(o.side), { fit: wide - 24 });
    });
    if (all) for (let i = 0, x = 22; i < sides.length; i++) { const w = ((W - 44) * sides[i].n) / all; c.fillStyle = colors[sides[i].side]; c.fillRect(x, 240, w, 16); x += w; }
    else { c.fillStyle = '#1c2a54'; c.fillRect(22, 240, W - 44, 16); }
    list.slice(0, 3).forEach((o, i) => {
      const y = 268 + i * 78;
      box(c, 22, y, W - 44, 70, 8, '#12234d');
      box(c, 22, y, 18, 70, 4, colors[o.side]);
      word(c, o.who, 58, y + 36, 50, PAPER, { from: 'left', fit: 560 });
      word(c, o.what, W - 40, y + 36, 34, FAINT, { from: 'right', fit: 350 });
    });
    if (!list.length) word(c, 'WAITING FOR THE FIRST RESULT', W / 2, 382, 52, FAINT, { fit: 900 });
    foot(c, pot, colors);
  },
  idle(c, { title }) {
    ['#2f7bff', '#fff6e4', '#ff3b45'].forEach((hue, i) => box(c, 0, 230 + i * 40, W, 40, 0, hue));
    box(c, 90, 178, W - 180, 224, 18, INK);
    word(c, title, W / 2, 290, 110, '#ffd34a', { fit: W - 260 });
  },
};
function head(c, title, right) {
  c.fillStyle = '#17366f';
  c.fillRect(0, 0, W, 74);
  word(c, title, 24, 38, 50, PAPER, { from: 'left', fit: 620 });
  if (right) word(c, right, W - 24, 38, 50, '#ffd34a', { from: 'right', fit: 340 });
}
function foot(c, pot, colors) {
  if (!pot) return;
  box(c, 0, 512, W, 64, 0, colors.third);
  word(c, pot.name, 24, 545, 40, INK, { from: 'left', fit: 440 });
  word(c, pot.text, 640, 545, 56, INK, { fit: 300 });
  word(c, pot.note, W - 24, 545, 34, INK, { from: 'right', fit: 220 });
}

export class Screen {
  constructor(view, group, { at, w, h, show = 'list' }) {
    const k = view.quality.texRes >= 1024 ? 1 : 0.625;
    this.show = show;
    this.cv = Object.assign(document.createElement('canvas'), { width: W * k, height: H * k });
    this.c = this.cv.getContext('2d');
    this.c.scale(k, k);
    const map = new THREE.CanvasTexture(this.cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, view.anisotropy || 1);
    const g = new THREE.PlaneGeometry(w, h);
    g.computeBoundingBox();
    const put = (under) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, toneMapped: false, side: under ? THREE.DoubleSide : THREE.FrontSide }));
      m.matrixAutoUpdate = false;
      m.matrix.copy(at);
      if (under) m.matrix.premultiply(new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * GROUND, 0));
      m.frustumCulled = false;
      m.renderOrder = under ? 4 : 3; // before the floor, that lets it shine through: see shell.js
      if (under) m.layers.set(2);
      group.add(m);
      return m;
    };
    this.mesh = put(false);
    this.under = put(true);
    this.set({ title: view.skin.backbox?.title || view.skin.name });
  }
  set(data = this.data) {
    this.data = data;
    const { c } = this;
    const d = { ...data, colors: { ...USUAL, ...data.colors } };
    this.page = d.news ? 'news' : d[this.show] ? this.show : 'idle';
    c.fillStyle = NIGHT;
    c.fillRect(0, 0, W, H);
    PAGES[this.page](c, d);
    this.mesh.material.map.needsUpdate = true;
  }
  /** How bright the room is; whether its floor is a mirror just now. */
  shine(level, mirror) {
    this.mesh.material.color.setScalar(0.35 + 0.6 * Math.min(1.1, level));
    this.under.material.color.copy(this.mesh.material.color).multiplyScalar(0.75);
    this.under.visible = mirror;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map.dispose();
    this.mesh.material.dispose();
    this.under.material.dispose();
  }
}
