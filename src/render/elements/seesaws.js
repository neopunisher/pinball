// Seesaw: a round of enamelled sheet let into the playfield, with a brass rim that is level with the wood. The sheet itself bends:
// every point of it is where the physics has its floor. Inlaid in it are its two halves in their colours, a picture and a name;
// the half that is down shines. One with several faces is a turntable as well: it spins once, and comes up with the next picture.
import * as THREE from 'three';
import { floorAt, outlines } from '../../core/elements/seesaws.js';
import { turned } from '../detail.js';
import { emblem, label } from '../draw.js';
import { painted, printed } from './bowls.js';

const TAU = Math.PI * 2;
const RINGS = 14;
const SEG = 48;
const SPIN = 0.55; // s: once round

/**
 * What is printed on it, r in radius: c is in cm, y down, and turned so that its ridge runs upright. `won`: the picture in the
 * colour of one side. `low`: the name stands on a ribbon under the picture instead of on it, so that it can be read whatever the picture is.
 */
function print(view, c, r, { colors: [left, right, third = '#ffd34a'], picture, text, won = null, low = false }, heights = false) {
  const pal = view.skin.palette;
  const half = (k, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(0, 0, r + 0.1, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? 1.5 * Math.PI : Math.PI / 2); c.fill(); };
  const shape = () => {
    c.beginPath();
    const [k, up] = low ? [0.6 * r, 0.16 * r] : [0.7 * r, 0];
    for (const o of outlines(picture)) { o.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * k, -y * k - up)); c.closePath(); }
    if (!picture) c.arc(0, 0, r * 0.55, 0, TAU);
  };
  if (heights) {
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 0.22;
    shape();
    c.stroke();
    return;
  }
  const dark = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
  const [l, d] = won ? Array(2).fill({ left, right, third }[won] || left) : [left, right];
  half(-1, dark(l, 0.2));
  half(1, dark(d, 0.2));
  // rays that run in from the rim, like a flag
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * TAU;
    c.fillStyle = Math.cos(a) < 0 ? dark(l, 0.32) : dark(d, 0.32);
    c.beginPath();
    c.moveTo(r * 0.55 * Math.cos(a), r * 0.55 * Math.sin(a));
    c.arc(0, 0, r, a - 0.062, a + 0.062);
    c.fill();
  }
  c.save();
  shape();
  c.clip();
  half(-1, l);
  half(1, d);
  c.restore();
  c.strokeStyle = pal.text;
  c.lineWidth = 0.2;
  c.lineJoin = 'round';
  shape();
  c.stroke();
  c.setLineDash([0.5, 0.36]); // the ridge
  c.lineWidth = 0.1;
  c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
  c.setLineDash([]);
  c.fillStyle = pal.text;
  if (text && low) {
    c.fillStyle = 'rgba(5, 10, 24, 0.86)';
    c.fillRect(-r, r * 0.53, 2 * r, r * 0.27);
    c.fillStyle = pal.text;
    label(c, text, 0, r * 0.665, r * 0.21, { font: view.skin.playfield.font, fit: r * 1.36 });
  } else if (text) label(c, text, 0, 0, r * 0.2, { font: view.skin.playfield.font, fit: r * 1.05 });
  else emblem(c, view.emblem, 0, 0, r * 0.2);
}

/** The sheet, a net of rings: the index lists the left half first, then the right one. */
function sheet(r) {
  const n = 1 + RINGS * SEG;
  const g = new THREE.BufferGeometry();
  const at = [[0, 0]];
  for (let j = 1; j <= RINGS; j++) for (let i = 0; i < SEG; i++) { const q = (r * j) / RINGS; const a = (i / SEG) * TAU; at.push([q * Math.cos(a), q * Math.sin(a)]); }
  const halves = [[], []];
  const add = (a, b, c) => halves[(at[a][0] + at[b][0] + at[c][0]) / 3 < 0 ? 0 : 1].push(a, b, c);
  for (let i = 0; i < SEG; i++) {
    const k = (i + 1) % SEG;
    add(0, 1 + i, 1 + k);
    for (let j = 1; j < RINGS; j++) { const [a, b] = [1 + (j - 1) * SEG, 1 + j * SEG]; add(a + i, b + i, b + k); add(a + i, b + k, a + k); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * n), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap(([x, y]) => [0.5 + x / (2 * r + 0.2), 0.5 + y / (2 * r + 0.2)]), 2));
  g.setIndex([...halves[0], ...halves[1]]);
  g.computeBoundingBox();
  return { g, at, halves };
}
/** Every point of it to where the floor is. The net's x is `out`, its y runs along the ridge. */
function bend(it, { g, at }, k) {
  const { position: p, normal: n } = g.attributes;
  const { vx, vy } = it;
  at.forEach(([x, y], i) => {
    const [dx, dy] = [x * vx - y * vy, x * vy + y * vx]; // on the table
    const f = floorAt(it, dx, dy, k);
    const l = Math.hypot(f.sx, f.sy, 1);
    p.setXYZ(i, dx, f.z, -dy);
    n.setXYZ(i, -f.sx / l, 1 / l, f.sy / l);
  });
  p.needsUpdate = n.needsUpdate = true;
}

export default {
  build(view, it, root) {
    const pal = view.skin.palette;
    const { x, y, r, picture, text, faces } = it.cfg;
    const colors = it.cfg.colors || [pal.accent, pal.accent2];
    const at = view.P(x, y);
    const net = sheet(r);
    bend(it, net, it.k);
    const own = { colors, picture, text };
    const shown = () => ({ colors, picture, text, ...faces?.[it.face], won: it.won, low: !!faces });
    // a picture that changes has a canvas of its own, that is painted over
    const mat = faces ? view.mat({ color: '#ffffff', roughness: 0.3, clearcoat: 0.7 }, { map: painted(2 * r + 0.2, 2 * r + 0.2, (c) => print(view, c, r, shown())) }) : printed(view, { roughness: 0.3, clearcoat: 0.7 }, `seesaw:${colors}:${text}:${r}:${pal.text}:${view.emblem}:${JSON.stringify(picture || 0)}`, { w: 2 * r + 0.2, deep: 0.08, soft: 0.04, level: 0.4, hollow: 0.3 }, (c) => print(view, c, r, own), (c) => print(view, c, r, own, true));
    if (faces) {
      mat.userData.ownMap = true;
      mat.map.center.set(0.5, 0.5);
    }
    const body = new THREE.Mesh(net.g, mat);
    body.receiveShadow = true;
    body.frustumCulled = false;
    body.position.copy(at);
    root.add(body);
    // the light in either half: the same net and the same picture once more
    const glows = [0, 1].map((k) => {
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, net.g.attributes[name]);
      g.setIndex(net.halves[k]);
      g.computeBoundingBox();
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: mat.map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.position.copy(at);
      m.position.y += 0.02;
      m.frustumCulled = false;
      root.add(m);
      return m.material;
    });
    view.still(turned([[r + 0.42, 0], [r + 0.38, 0.05, 0.03], [r + 0.02, 0.05, 0.03], [r - 0.02, 0], [r - 0.02, -0.3]], { seg: 64, steps: 1 }), view.dyn.brass ||= view.mat({ color: '#c9a04a', metalness: 1, roughness: 0.28 }), at);
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * TAU) / 12; view.fasten('rivet', view.P(x + (r + 0.21) * Math.cos(a), y + (r + 0.21) * Math.sin(a), 0.045), 0.07); }
    // two pins in the rim say where the ridge is
    for (const s of [-1, 1]) view.fasten('screw', view.P(x - s * (r + 0.2) * it.vy, y + s * (r + 0.2) * it.vx, 0.05), 0.17);
    const paint = () => { print(view, mat.map.image.getContext('2d'), r, shown()); mat.map.needsUpdate = true; };
    return { net, glows, k: it.k, tipT: it.tipT, map: faces && mat.map, paint, face: it.face, won: it.won, spin: 0 };
  },
  update(view, it, n, dt, t) {
    if (n.k !== it.k) { bend(it, n.net, it.k); n.k = it.k; }
    if (n.map) this.turn(view, it, n, dt);
    const since = view.physics.time - it.tipT;
    const even = view.physics.time < it.evenT; // dead level: both halves shine
    n.glows.forEach((m, i) => {
      const down = it.on && (even || it.side === (i ? 'right' : 'left'));
      const want = down ? 0.62 + (view.calm ? 0 : 0.1 * Math.sin(t * 2.2) + 1.2 * Math.max(0, 1 - Math.max(0, since) / 0.5)) : 0;
      m.opacity += (Math.min(1, want) - m.opacity) * Math.min(1, dt * 9);
    });
    if (n.tipT === it.tipT) return;
    n.tipT = it.tipT;
    if (since > 0.2) return;
    const { x, y, r } = it.cfg;
    const s = it.side === 'right' ? 1 : -1;
    const color = (it.cfg.colors || [view.skin.palette.accent, view.skin.palette.accent2])[even ? 2 : s < 0 ? 0 : 1] || '#ffd34a';
    view.fx.ring(x, y, { color, radius: r + 1.5, dur: 0.4, width: 0.18 });
    view.fx.burst(x + s * r * 0.8 * it.vx, y + s * r * 0.8 * it.vy, { count: 14, color, speed: 45, up: 30, life: 0.45, size: 0.22, z: 0.3 });
  },  /** Another face: it spins once, and half-way round, when nobody can read it, the next one is painted. */
  turn(view, it, n, dt) {
    if (it.face !== n.face && !n.spin) n.spin = view.calm ? 1 : 1e-6;
    if (n.spin) {
      const was = n.spin;
      n.spin = Math.min(1, n.spin + dt / SPIN);
      if ((was < 0.5 && n.spin >= 0.5) || view.calm) { n.face = it.face; n.won = it.won; n.paint(); }
      n.map.rotation = n.spin * n.spin * (3 - 2 * n.spin) * TAU;
      if (n.spin === 1) n.spin = n.map.rotation = 0;
    } else if (it.won !== n.won) { n.won = it.won; n.paint(); }
  },
};
