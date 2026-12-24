// Derby: a stand of moulded steps with a printed track on each, a slot in every track and a figure on a pin in it, a chequered
// flag at the end, all under a clear cover in steel edges. Built in the frame of a house, see reels.js.
import * as THREE from 'three';
import { BASE, EDGE, INNER, RISE, START, TIER, deepOf, roofFor } from '../../core/elements/races.js';
import { box, disc, merge, outline, place, plate, rod, seenFrom } from '../detail.js';
import { label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { figure } from '../parts/toys.js';
import { frame, printed } from './captives.js';
import { font } from './kickbacks.js';
import { across, bulb, clear, skirt } from './reels.js';

const TAU = Math.PI * 2;
const DARK = '#1b1d26';

// Ready-made figures, 2 cm long, looking to the right (c: the runner's own colour). All of one gloss, so that each is one mesh.
const ball = (at, size, color, more) => ({ shape: 'sphere', size, at, color, ...more });
const leg = (x, y, lean, color, long = 0.62) => ({ shape: 'cyl', size: [0.09, 0.12, long], at: [x, y, long / 2], rot: [0, lean, 0], color, mirror: false });
const FIGURES = {
  horse: (c) => {
    const [coat, mane] = ['#8a5a34', '#2e1f16'];
    return [
      ball([0, 0, 0.88], [0.66, 0.27, 0.32], coat), ball([-0.5, 0, 0.94], [0.3, 0.27, 0.32], coat), ball([0.44, 0, 0.92], [0.27, 0.24, 0.31], coat),
      { shape: 'cyl', size: [0.21, 0.14, 0.62], at: [0.66, 0, 1.22], rot: [0, 0.6, 0], color: coat },
      ball([0.95, 0, 1.44], [0.3, 0.14, 0.15], coat, { rot: [0, 0.45, 0] }), ball([1.17, 0, 1.33], [0.12, 0.11, 0.11], '#6b4327'),
      ...[-1, 1].flatMap((k) => [ball([0.76, 0.08 * k, 1.63], [0.05, 0.04, 0.11], coat), ball([0.96, 0.13 * k, 1.5], [0.035, 0.03, 0.035], '#101010')]),
      ball([0.55, 0, 1.36], [0.1, 0.05, 0.36], mane, { rot: [0, 0.6, 0] }), ball([-0.88, 0, 0.88], [0.1, 0.08, 0.38], mane, { rot: [0, 0.6, 0] }),
      leg(0.62, 0.14, -0.55, coat, 0.76), leg(0.46, -0.14, 0.35, coat, 0.76), leg(-0.42, 0.14, 0.5, coat, 0.76), leg(-0.68, -0.14, -0.5, coat, 0.76),
      { shape: 'box', size: [0.5, 0.58, 0.09], at: [-0.04, 0, 1.17], round: 0.04, color: c }, // its cloth, and the jockey
      ball([-0.02, 0, 1.44], [0.2, 0.19, 0.26], c, { rot: [0, 0.5, 0] }), ball([0.14, 0, 1.76], [0.15, 0.14, 0.15], c), ball([0.2, 0, 1.7], [0.12, 0.11, 0.1], '#f0c8a0'),
      { shape: 'cyl', size: [0.06, 0.06, 0.36], at: [0.2, 0.17, 1.43], rot: [0, 1.2, 0], color: '#f6f0de' }, { shape: 'cyl', size: [0.06, 0.06, 0.36], at: [0.2, -0.17, 1.43], rot: [0, 1.2, 0], color: '#f6f0de' },
    ];
  },
  tortoise: (c) => [
    ball([-0.08, 0, 0.66], [0.72, 0.5, 0.56], c), { shape: 'cyl', size: [0.76, 0.7, 0.14], at: [-0.08, 0, 0.42], round: 0.06, color: '#e7d9a8' },
    ...[0, 1, 2, 3, 4].map((i) => ball([-0.08 + 0.42 * Math.cos((i * TAU) / 5), 0.3 * Math.sin((i * TAU) / 5), 0.98], [0.16, 0.12, 0.09], '#f0e4b8')), ball([-0.08, 0, 1.18], [0.17, 0.13, 0.07], '#f0e4b8'),
    { shape: 'cyl', size: [0.15, 0.13, 0.5], at: [0.72, 0, 0.72], rot: [0, 0.75, 0], color: '#8fae5c' }, ball([0.95, 0, 1.02], [0.25, 0.2, 0.21], '#9bbd63'),
    ...[-1, 1].flatMap((k) => [ball([1.06, 0.14 * k, 1.12], [0.07, 0.06, 0.08], '#ffffff'), ball([1.11, 0.16 * k, 1.12], [0.035, 0.035, 0.045], '#101010'), ball([0.42, 0.38 * k, 0.2], [0.2, 0.15, 0.22], '#8fae5c'), ball([-0.55, 0.38 * k, 0.2], [0.2, 0.15, 0.22], '#8fae5c')]),
    { shape: 'cone', size: [0.1, 0.32], at: [-0.88, 0, 0.42], rot: [0, -1.5, 0], color: '#8fae5c' },
  ],
  rocket: (c) => [
    { shape: 'turned', outline: [[0, -1.02], [0.3, -0.98], [0.38, -0.4], [0.4, 0.1], [0.3, 0.6], [0, 1.05, 0.02]], at: [0, 0, 0.9], rot: [0, Math.PI / 2, 0], round: 0.2, color: '#eef1f5' },
    { shape: 'turned', outline: [[0, 0.52], [0.33, 0.52, 0.02], [0.3, 0.62], [0, 1.09, 0.02]], at: [0, 0, 0.9], rot: [0, Math.PI / 2, 0], round: 0.2, color: c },
    { shape: 'torus', size: [0.4, 0.06], at: [-0.35, 0, 0.9], rot: [0, 0, Math.PI / 2], color: c },
    ...[0.6, 2.7, 4.71].map((a) => ({ shape: 'plate', size: [0.1], points: [[-1.1, 0.75], [-0.75, 0.75], [-0.3, 0.34], [-0.95, 0.3]], at: [0, 0.05 * Math.sin(a), 0.9], rot: [a, 0, 0], color: c })),
    ...[-1, 1].map((k) => ball([0.2, 0.33 * k, 0.98], [0.17, 0.1, 0.17], '#4fb6ee')), { shape: 'cyl', size: [0.2, 0.28, 0.16], at: [-1.06, 0, 0.9], rot: [0, -Math.PI / 2, 0], color: '#3a3f4a' },
    { shape: 'cyl', size: [0.08, 0.08, 0.6], at: [-0.1, 0, 0.3], color: '#9aa0a8' },
  ],
  snail: (c) => [
    { shape: 'rod', size: [0.2], points: [[-1, 0, 0.17], [-0.3, 0, 0.2], [0.45, 0, 0.22], [0.75, 0, 0.45], [0.86, 0, 0.85]], color: '#e6b98a' }, ball([0.88, 0, 0.95], [0.24, 0.21, 0.24], '#e6b98a'),
    ball([-0.2, 0, 0.86], [0.66, 0.36, 0.66], c), ...[[0.5, 0.13], [0.3, 0.15], [0.12, 0.17]].map(([r, y], i) => [-1, 1].map((k) => ({ shape: 'torus', size: [r, 0.07], at: [-0.2, k * (0.16 + y), 0.86], color: i % 2 ? c : '#fff0cc' }))).flat(),
    ...[-1, 1].flatMap((k) => [{ shape: 'cyl', size: [0.04, 0.035, 0.42], at: [0.98, 0.1 * k, 1.28], rot: [0.12 * k, 0.25, 0], color: '#e6b98a' }, ball([1.03, 0.13 * k, 1.5], [0.09, 0.09, 0.09], '#ffffff'), ball([1.1, 0.13 * k, 1.5], [0.045, 0.045, 0.05], '#101010')]),
  ],
  duck: (c) => [
    ball([-0.1, 0, 0.72], [0.74, 0.46, 0.5], '#ffcf2a'), ball([-0.82, 0, 0.98], [0.26, 0.2, 0.14], '#ffcf2a', { rot: [0, -0.6, 0] }), ball([0.5, 0, 1.36], [0.38, 0.35, 0.38], '#ffcf2a'),
    ball([0.9, 0, 1.3], [0.24, 0.17, 0.08], '#ff7a1a'), { shape: 'torus', size: [0.3, 0.09], at: [0.4, 0, 1.03], rot: [Math.PI / 2, 0, 0], color: c }, { shape: 'cone', size: [0.24, 0.42], at: [0.42, 0, 1.86], color: c },
    ...[-1, 1].flatMap((k) => [ball([0.68, 0.27 * k, 1.46], [0.07, 0.05, 0.08], '#101010'), ball([-0.18, 0.42 * k, 0.8], [0.42, 0.12, 0.24], '#f0ae10'), ball([0.05, 0.2 * k, 0.1], [0.28, 0.17, 0.1], '#ff7a1a')]),
  ],
  car: (c) => [
    { shape: 'box', size: [2, 0.76, 0.42], at: [0, 0, 0.55], round: 0.18, color: c }, { shape: 'box', size: [0.95, 0.66, 0.46], at: [-0.18, 0, 0.92], round: 0.2, color: c },
    { shape: 'box', size: [0.99, 0.5, 0.26], at: [-0.18, 0, 0.96], round: 0.1, color: '#bfe6ff' }, { shape: 'box', size: [0.72, 0.7, 0.26], at: [-0.18, 0, 0.96], round: 0.1, color: '#bfe6ff' },
    ...[-1, 1].flatMap((k) => [...[-0.6, 0.6].flatMap((x) => [{ shape: 'cyl', size: [0.31, 0.31, 0.2], at: [x, 0.36 * k, 0.32], rot: [Math.PI / 2, 0, 0], round: 0.06, color: '#22232a' }, { shape: 'cyl', size: [0.16, 0.16, 0.24], at: [x, 0.36 * k, 0.32], rot: [Math.PI / 2, 0, 0], color: '#e9ecf0' }]), ball([0.98, 0.25 * k, 0.6], [0.07, 0.11, 0.11], '#fff3c0')]),
    { shape: 'box', size: [0.08, 0.7, 0.12], at: [-1, 0, 0.45], round: 0.03, color: '#e9ecf0' },
  ],
};

/** All tracks in one drawing, the first one in front: a number, the name, a mark for each step, the slot, the finish. */
function tracks(view, it, w, deep) {
  const { runners, steps } = it.cfg;
  const { pitch } = it;
  const lanes = (c, fn) => runners.forEach((r, i) => { c.save(); c.translate(0, deep / 2 - (i + 0.5) * TIER); fn(r, i); c.restore(); });
  const x = (s) => START - w / 2 + s * pitch - 0.05;
  const lines = (c, slot, tick) => {
    c.fillStyle = tick;
    for (let s = 0; s <= steps; s++) c.fillRect(x(s) + 1.02, -TIER / 2, s ? 0.07 : 0.14, TIER);
    c.fillStyle = slot;
    c.beginPath();
    c.roundRect(x(0) - 0.4, -0.09, steps * pitch + 0.8, 0.18, 0.09);
    c.fill();
  };
  const finish = (c, dark) => { for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) { c.fillStyle = dark; c.fillRect(x(steps) + 1.02 + 0.27 * i, -TIER / 2 + (k * TIER) / 6, 0.27, TIER / 6); } };
  return printed(view, { color: '#ffffff', roughness: 0.6 }, `race:${JSON.stringify(runners.map((r) => [r.name, r.color]))}:${w}:${steps}:${view.skin.playfield.font}`, {
    w, h: deep, deep: 0.08, soft: 0.02, level: 0.5, hollow: 0.55, px: Math.min(80, 1024 / w),
    colour: (c) => lanes(c, (r, i) => {
      c.fillStyle = i % 2 ? '#5f9e4a' : '#6dae55';
      c.fillRect(-w, -TIER / 2, 2 * w, TIER);
      c.fillStyle = r.color || '#d8262c';
      c.fillRect(-w, -TIER / 2, w / 2 + START - 0.95, TIER);
      c.fillRect(-w, TIER / 2 - 0.26, 2 * w, 0.26); // the edge the player sees
      c.fillStyle = '#ffffff';
      c.fillRect(x(steps) + 1.02, -TIER / 2, 0.54, TIER);
      label(c, String(i + 1), -w / 2 + 1.05, -0.08, 1.35, { ...font(view), fit: 1.3 });
      c.globalAlpha = 0.5;
      label(c, r.name.toUpperCase(), x(steps / 2), -0.44, 0.52, { ...font(view), fit: steps * pitch * 0.8 });
      c.globalAlpha = 1;
      finish(c, DARK);
      lines(c, DARK, 'rgba(255,255,255,0.75)');
    }),
  }, (c) => lanes(c, (r, i) => {
    c.fillStyle = '#fff';
    label(c, String(i + 1), -w / 2 + 1.05, -0.08, 1.35, { ...font(view), fit: 1.3 });
    lines(c, '#000', '#aaa');
  }));
}
const chequers = (view, w, h) => {
  const paint = (c, a, b) => { for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { c.fillStyle = (i + k) % 2 ? a : b; c.fillRect(-w / 2 + (i * w) / 6, -h / 2 + (k * h) / 4, w / 6, h / 4); } };
  return printed(view, { color: '#ffffff', roughness: 0.7 }, 'race:flag', { w, h, deep: 0.02, px: 60, colour: (c) => paint(c, DARK, '#ffffff') }, (c) => paint(c, '#888', '#777'));
};

export default {
  build(view, it, root) {
    const { w, runners } = it.cfg;
    const n = runners.length;
    const deep = deepOf(n);
    const { grp, at } = frame(view, it.def, it.cfg.angle + Math.PI / 2);
    const v = (...p) => new THREE.Vector3(...p);
    const chrome = view.stock('rail', 'chrome');
    const inner = w - INNER;

    // the steps, and a print on each
    view.still(skirt(view, it.house, 0.9), view.stock('plastic'), at());
    const stairs = [[0.15, 0], [0.15, BASE - 0.06]];
    for (let i = 0; i < n; i++) {
      const h = BASE - 0.06 + i * RISE;
      if (i) stairs.push([EDGE + i * TIER, h]);
      stairs.push([i < n - 1 ? EDGE + (i + 1) * TIER : deep - 0.15, h]);
    }
    stairs.push([deep - 0.15, 0]);
    view.still(plate(outline(stairs, 0.1), inner, { round: 0.08, steps: 2, seg: 3 }), view.stock('wall'), across(at, -inner / 2));
    const boards = merge(runners.map((_, i) => [box(inner - 0.1, 0.07, TIER - 0.04, 0.03, 1), place([0, BASE + i * RISE - 0.03, -EDGE - (i + 0.5) * TIER])]));
    view.still(seenFrom(boards, 'top', [inner - 0.1, n * TIER]), tracks(view, it, inner - 0.1, n * TIER), at());

    // the cover: a bent clear sheet between two chromed hoops
    const line = roofFor(n);
    const thick = 0.1;
    const sheet = [[0.14, BASE - 0.1], [0.14, line[0][1]], [line[1][0], line[1][1]], [line[2][0], line[2][1]], [deep - 0.14, line[3][1]], [deep - 0.14, line[3][1] - 0.6]];
    const under = [[deep - 0.14 - thick, line[3][1] - 0.6], [deep - 0.14 - thick, line[3][1] - thick], [line[2][0], line[2][1] - thick], [line[1][0], line[1][1] - thick], [0.14 + thick, line[0][1] - thick], [0.14 + thick, BASE - 0.1]];
    const cover = new THREE.Mesh(plate(outline([...sheet, ...under], 0.04), inner - 0.1, { round: 0.02, steps: 1, seg: 2 }).applyMatrix4(across((p) => place(p), -inner / 2 + 0.05)), clear(view, 0.05));
    grp.add(cover);
    for (const k of [-1, 1]) {
      const X = k * (inner / 2);
      view.still(rod([...sheet.slice(0, 5).map(([a, h]) => v(X, h, -a)), v(X, 0.5, -deep + 0.14)], 0.13, { bend: 0.4, seg: 8 }), chrome, at());
      for (const a of [EDGE + 0.2, deep - EDGE]) view.fasten('acorn', v(k * (w / 2 - 0.5), 0.88, -a).applyMatrix4(at()), 0.18);
    }
    view.still(rod([v(-inner / 2, line[0][1], -0.16), v(inner / 2, line[0][1], -0.16)], 0.07, { seg: 6 }), chrome, at());
    view.still(rod([v(-inner / 2, line[3][1], -deep + 0.16), v(inner / 2, line[3][1], -deep + 0.16)], 0.07, { seg: 6 }), chrome, at());

    // the figures
    const base = START - inner / 2;
    const seen = runners.map((r, i) => {
      const g = new THREE.Group();
      g.add(...figure(view, Array.isArray(r.figure) ? r.figure : (FIGURES[r.figure] || FIGURES.horse)(r.color || '#d8262c')).children);
      g.position.set(base, BASE + i * RISE, -EDGE - (i + 0.5) * TIER);
      grp.add(g);
      return g;
    });

    // the flag beside the finish, and a lamp at the end of every track: who leads
    const [fx, fh] = [inner / 2 - 0.55, BASE + (n - 1) * RISE];
    view.still(rod([v(fx, fh, -deep + 0.5), v(fx, fh + 2, -deep + 0.5)], 0.06, { seg: 6 }), chrome, at());
    const cloth = new THREE.PlaneGeometry(1.7, 0.9, 10, 1).translate(-0.85, 0, 0);
    const flag = new THREE.Mesh(cloth, chequers(view, 1.7, 0.9));
    flag.material.side = THREE.DoubleSide;
    flag.position.set(fx, fh + 1.5, -deep + 0.5);
    flag.castShadow = true;
    grp.add(flag);
    const lamps = lit(view, disc(0.27, 0.16, 0.12, 0.2, { seg: 10, steps: 1 }), bulb(view),
      runners.map((_, i) => at([inner / 2 - 0.55, BASE + i * RISE, -EDGE - (i + 0.5) * TIER])), 'outgoingLight += glow;');
    root.add(grp, lamps);
    return { seen, base, flag, cloth, lamps, colors: runners.map((r) => new THREE.Color(r.color || '#d8262c').lerp(new THREE.Color('#ffffff'), 0.25)), lean: runners.map(() => 0), was: '', wind: false };
  },
  update(view, it, n, dt) {
    const now = view.physics.time;
    const done = it.phase === 'done';
    for (let i = 0; i < n.seen.length; i++) {
      const r = it.field[i];
      const g = n.seen[i];
      const cheer = done && it.winner === i;
      const beat = cheer ? now * 2.2 : r.stride;
      const go = cheer ? 0.8 : Math.min(1, r.v / 1.5);
      n.lean[i] += (((r.crouch > 0 ? -0.2 : 0) + 0.2 * go * Math.cos(beat * TAU)) - n.lean[i]) * Math.min(1, dt * 22);
      g.position.x = n.base + r.s * it.pitch - (r.crouch > 0 ? 0.12 : 0);
      g.position.y = BASE + i * RISE + 0.34 * go * Math.max(0, Math.sin(beat * TAU));
      g.rotation.z = Math.abs(n.lean[i]) < 0.002 ? 0 : n.lean[i];
    }
    if (done || n.wind) { // the flag is waved for the winner, and falls still again
      const p = n.cloth.attributes.position;
      const k = done ? 1 : 0;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.2 * k * Math.sin(now * 9 + p.getX(i) * 4) * Math.min(1, -p.getX(i)));
      p.needsUpdate = true;
      n.flag.rotation.z = 0.14 * k * Math.sin(now * 5);
      n.wind = done;
    }
    const beat = done ? Math.floor(now * 5) % 2 : 0;
    const key = `${it.on}${it.lead}${done}${beat}`;
    if (key === n.was) return;
    n.was = key;
    for (let i = 0; i < n.seen.length; i++) shine(n.lamps, i, n.colors[i], !it.on ? 0 : it.lead === i ? (done && beat ? 0.2 : 1.8) : 0.06);
  },
};
