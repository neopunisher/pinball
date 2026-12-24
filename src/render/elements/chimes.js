// Chimes: a row of steel bars on both sides of a bowed wooden body under a rail, cast bells on turned posts, or a harp let into
// the playfield. A struck one swings and glows, and a lens beside each shows which one the tune wants next.
import * as THREE from 'three';
import { BELL, HIGH, THICK } from '../../core/elements/chimes.js';
import { box, disc, merge, outline, place, plate, rod, turned } from '../detail.js';
import { band, emblem, rays } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { black, frame, printed } from './captives.js';
import { bulb } from './reels.js';

const X = new THREE.Vector3(1, 0, 0);
const BOW = 0.045; // as the physics has it
const TONES = ['#e8434a', '#f08a2c', '#f2c832', '#55b84e', '#2fa9b8', '#3d6fd6', '#7d52c4', '#d855a0']; // as on a child's glockenspiel, low to high
const metal = (view, color, roughness) => view.mat({ color, roughness, metalness: 1 }, {}, 'brushed');

/** How far the bowed side of the row stands out, so far from its middle, and which way it looks there. */
function bulge(len, x) {
  const h = BOW * len;
  const R = (len * len * 0.25 + h * h) / (2 * h);
  return [Math.sqrt(R * R - x * x) - (R - h), Math.asin(x / R)];
}
/** The row seen from above, `less` smaller all round. */
function lens(len, less) {
  const n = 12;
  const side = (k) => Array.from({ length: n + 1 }, (_, i) => { const x = k * (i / n - 0.5) * len; return [x * (1 - (2 * less) / len), -k * (THICK / 2 + bulge(len, x)[0] - less)]; });
  return new THREE.Shape([...side(1), ...side(-1)].map(([x, y]) => new THREE.Vector2(x, y)));
}

const BUILD = {
  bars(view, it, at) {
    const { len, all } = it;
    const n = all.length;
    const chrome = view.stock('rail', 'chrome');
    const wood = view.stock('wall');
    view.still(plate(lens(len, 0), 0.5, { round: 0.12, steps: 2 }), wood, at());
    view.still(plate(lens(len, 0.32), HIGH - 0.8, { round: 0 }), black(view), at([0, 0.4, 0]));
    view.still(plate(lens(len, 0.02), 0.4, { round: 0.14, steps: 2 }), wood, at([0, HIGH - 0.4, 0]));
    for (const y of [0.5, HIGH - 0.42]) for (const k of [-1, 1]) view.still(rod(Array.from({ length: 13 }, (_, i) => { const x = (i / 12 - 0.5) * (len - 0.2); return new THREE.Vector3(x, 0, k * (THICK / 2 + bulge(len, x)[0] - 0.03)); }), 0.05, { seg: 5, smooth: true, per: 1 }), chrome, at([0, y, 0]));
    const w = len / n - 0.3;
    const shape = merge([[box(w, 1, 0.2, 0.06, 1)]]).translate(0, -0.5, 0);
    const bars = [];
    for (const k of [-1, 1]) all.forEach((c, i) => {
      const x = c.s - len / 2;
      const [out, turn] = bulge(len, x);
      const tall = 2.3 - (n > 1 ? (0.95 * i) / (n - 1) : 0); // the higher the note, the shorter the bar
      bars.push({ i, k, at: new THREE.Vector3(x, HIGH - 0.5, k * (THICK / 2 + out - 0.12)), turn: k > 0 ? turn : Math.PI - turn, size: new THREE.Vector3(1, tall, 1) });
    });
    const mesh = lit(view, shape, view.mat({ color: '#ffffff', roughness: 0.3, metalness: 0.55 }, {}, 'brushed'), bars.map(() => at()), 'outgoingLight += glow * (0.35 + 0.65 * smoothstep(-1.0, 0.0, at.y));');
    bars.forEach((b, j) => mesh.setColorAt(j, new THREE.Color(TONES[b.i % TONES.length])));
    const pins = rod([new THREE.Vector3(0, 0, -0.07), new THREE.Vector3(0, 0, 0.07)], 0.11, { seg: 6 });
    for (const b of bars) view.still(pins.clone(), chrome, at([b.at.x, b.at.y - 0.25, b.at.z + b.k * 0.1], [0, b.turn, 0]));
    for (const k of [-1, 1]) view.fasten('acorn', new THREE.Vector3(k * (len / 2 - 0.35), HIGH, 0).applyMatrix4(at()), 0.18);
    return { mesh, moves: bars, axis: X, lamps: all.map((c) => at([c.s - len / 2, HIGH - 0.02, 0])), root: at(), swing: 0.22, hz: 21 };
  },
  bells(view, it, at) {
    const { len, all } = it;
    const chrome = view.stock('rail', 'chrome');
    const shape = turned([[0, 2], [0.42, 1.96, 0.12], [0.6, 1.62, 0.3], [0.68, 0.9, 0.4], [0.86, 0.36, 0.3], [BELL, 0.05, 0.05], [BELL - 0.02, -0.05, 0.03], [BELL - 0.16, 0, 0.03], [0.72, 0.4, 0.3], [0.5, 1.5, 0.3], [0, 1.7]], { seg: 24, steps: 1 }).translate(0, -1.7, 0);
    const spots = all.map((c) => new THREE.Vector3(c.s - len / 2, 0, 0));
    for (const p of spots) {
      view.still(turned([[0, 0], [0.95, 0], [0.95, 0.16], [0.45, 0.3, 0.12], [0.2, 0.62, 0.15], [0.17, 2.6], [0, 2.6]], { round: 0.05, seg: 14, steps: 1 }), chrome, at(p.toArray()));
      for (const k of [-1, 1]) view.fasten('screw', p.clone().add(new THREE.Vector3(0, 0.15, 0.72 * k)).applyMatrix4(at()), 0.13);
    }
    const mesh = lit(view, shape, metal(view, '#d8a441', 0.27), spots.map(() => at()), 'outgoingLight += glow * (0.3 + 0.7 * smoothstep(-0.9, -1.75, at.y));');
    return {
      mesh, moves: spots.map((p, i) => ({ i, k: 1, at: p.clone().setY(2.75), turn: 0, size: new THREE.Vector3(1, 1, 1) })),
      axis: X, lamps: spots.map((p) => at([p.x, HIGH - 0.26, 0])), root: at(), swing: 0.2, hz: 15,
    };
  },
  strings(view, it, at) {
    const { len, all } = it;
    const { w } = it.cfg;
    const { palette: P } = view.skin;
    const long = len + 1.6;
    const ground = (c, a, b) => { c.fillStyle = a; c.fillRect(-long, -w, 2 * long, 2 * w); c.fillStyle = b; const r = Math.min(w, long) / 2 - 0.35; rays(c, 24, r * 0.62, r * 0.92, 0.09); band(c, 0, 0, r * 0.5, r * 0.56); emblem(c, view.emblem, 0, 0, r * 0.4); };
    const board = plate(outline([[-long / 2, -w / 2], [long / 2, -w / 2], [long / 2, w / 2], [-long / 2, w / 2]], 0.5), 0.02, { round: 0.005, steps: 1 });
    const { uv } = board.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) * 10) / long, 0.5 + (uv.getY(i) * 10) / w);
    view.still(board, printed(view, { color: '#ffffff', roughness: 0.4 }, `harp:${long}:${w}:${view.emblem}:${P.bg2}:${P.accent}`, { w: long, h: w, deep: 0.07, soft: 0.02, level: 0.5, px: 60, colour: (c) => ground(c, P.bg2, P.accent) }, (c) => ground(c, '#888', '#fff')), at([0, 0.004, 0]));
    const brass = metal(view, '#c9973a', 0.3);
    for (const k of [-1, 1]) {
      view.still(box(long, 0.16, 0.42, 0.07, 1), brass, at([0, 0.08, k * (w / 2 + 0.05)]));
      for (const c of all) view.fasten('rivet', new THREE.Vector3(c.s - len / 2, 0.15, k * (w / 2 + 0.05)).applyMatrix4(at()), 0.12);
    }
    const mesh = lit(view, rod([new THREE.Vector3(0, 0, -w / 2), new THREE.Vector3(0, 0, w / 2)], 0.045, { seg: 6 }), metal(view, '#eef2f6', 0.2), all.map(() => at()), 'outgoingLight += glow;');
    return {
      mesh, moves: all.map((c, i) => ({ i, k: 1, at: new THREE.Vector3(c.s - len / 2, 0.16, 0), turn: 0, size: new THREE.Vector3(1, 1, 1) })),
      axis: null, lamps: all.map((c) => at([c.s - len / 2, 0.02, w / 2 + 0.62])), root: at(), swing: 5, hz: 60,
    };
  },
};

export default {
  build(view, it, root) {
    const { a, b, style } = it.cfg;
    const { at } = frame(view, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }, Math.atan2(it.ty, it.tx));
    const made = BUILD[style](view, it, at);
    made.mesh.castShadow = made.mesh.receiveShadow = true;
    made.mesh.frustumCulled = false;
    const eye = lit(view, disc(0.3, style === 'strings' ? 0.06 : 0.2, 0.05, 0.2, { seg: 10, steps: 1 }), bulb(view), made.lamps, 'outgoingLight += glow;');
    root.add(made.mesh, eye);
    const n = { ...made, eye, m: new THREE.Matrix4(), q: new THREE.Quaternion(), lean: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), glow: new THREE.Color(view.skin.palette.accent).lerp(new THREE.Color('#ffffff'), 0.35), busy: true, was: '' };
    return n;
  },
  update(view, it, n) {
    const now = view.physics.time;
    let busy = false;
    for (let i = 0; i < it.all.length; i++) if (now - it.all[i].hitT < 2.2) busy = true;
    if (busy || n.busy) {
      n.moves.forEach((o, j) => {
        const c = it.all[o.i];
        const since = now - c.hitT;
        const rings = since < 2.2 ? c.hard * Math.exp(-since * 2.6) : 0;
        n.p.copy(o.at);
        n.s.copy(o.size);
        n.q.setFromAxisAngle(n.up, o.turn);
        if (n.axis) n.q.multiply(n.lean.setFromAxisAngle(n.axis, -o.k * n.swing * rings * Math.sin(since * n.hz)));
        else n.s.x = 1 + n.swing * rings * (0.75 + 0.25 * Math.sin(since * n.hz)); // too fast to see: the string looks wide
        n.mesh.setMatrixAt(j, n.m.compose(n.p, n.q, n.s).premultiply(n.root));
        shine(n.mesh, j, n.glow, since < 0.9 ? 1.1 * (0.4 + 0.6 * c.hard) * (1 - since / 0.9) ** 2 : 0);
      });
      n.mesh.instanceMatrix.needsUpdate = true;
      n.busy = busy;
    }
    const { tune } = it.cfg;
    const next = tune && it.on && !it.play ? tune[it.line][it.at] : -1;
    const level = next >= 0 ? 0.35 + 1.25 * (0.5 + 0.5 * Math.cos(now * 7.5)) : 0;
    const key = next >= 0 ? null : 'dark';
    if (key && key === n.was) return;
    n.was = key;
    for (let i = 0; i < it.all.length; i++) shine(n.eye, i, n.glow, i === next ? level : 0.03);
  },
};
