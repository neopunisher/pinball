// Bowls: a glossy dish hung under a round opening, with ribs that wind down into its hole, a steel rim screwed to the
// playfield, a strip of light along the edge of the wood, and in the hole the plate that throws the ball out again.
import * as THREE from 'three';
import { CUP, LIFT, dish, ringDish } from '../../core/elements/bowls.js';
import { seenFrom, turned } from '../detail.js';
import { emblem } from '../draw.js';
import { spun } from '../parts/holes.js';
import { saw } from '../parts/lamps.js';

const TAU = Math.PI * 2;
export const PLY = -1.25; // cm: the underside of the playfield

/** A canvas w × h cm as a texture, 512 pixels at most. paint(c) draws in cm as on a relief: the origin in the middle, y down. */
export function painted(w, h, paint, tiled = false) {
  const px = Math.min(56, 512 / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px);
  cv.height = Math.round(h * px);
  const c = cv.getContext('2d');
  c.translate(cv.width / 2, cv.height / 2);
  c.scale(cv.width / w, cv.height / h);
  c.lineCap = c.lineJoin = 'round';
  paint(c);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  if (tiled) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}
/**
 * A material with a picture on it that is moulded as well as printed: colour(c) and heights(c) draw it as for view.relief(),
 * `size` takes its options. Without surface detail the picture stays, so that what it says can still be read.
 */
export function printed(view, spec, key, size, colour, heights, extra = {}) {
  const { w, h = w, tiled } = size;
  const relief = view.relief(key, { px: Math.min(56, 512 / Math.max(w, h)), ...size, colour }, heights);
  const mat = view.mat({ color: '#ffffff', ...spec }, { ...(relief ? { relief } : { map: painted(w, h, colour, tiled) }), ...extra });
  mat.userData.ownMap = !relief;
  return mat;
}
export function mesh(geometry, material, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
/** A steel ring around something round in the playfield, r cm in radius, held by n screws. */
export function bezel(view, x, y, r, n = 6) {
  view.still(turned([[r + 0.7, 0], [r + 0.62, 0.07, 0.06], [r + 0.1, 0.08, 0.06], [r - 0.02, 0.02, 0.03], [r - 0.02, -0.05]], { seg: 48, steps: 1 }), view.stock('rail', 'chrome'), view.P(x, y));
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * TAU) / n;
    view.fasten('screw', view.P(x + (r + 0.36) * Math.cos(a), y + (r + 0.36) * Math.sin(a), 0.05), 0.16);
  }
}

/** What you see of the plywood around an opening of radius r (see cut() in src/core/elements): six layers, light and dark. */
export function sawn(view, x, y, r) {
  const wood = -PLY;
  const ply = (light, dark) => (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? dark : light; c.fillRect(-wood, (i / 6 - 0.5) * wood, 2 * wood, wood / 6); } };
  if (!view.stocks.has('sawn')) view.stocks.set('sawn', printed(view, { roughness: 0.75 }, 'sawn', { w: 2 * wood, h: wood, tiled: true, deep: 0.02, soft: 0.02, hollow: 0.2, finish: 'wood' }, ply('#e8c795', '#a97b48'), ply('#fff', '#000')));
  const g = turned([[r - 0.01, 0], [r - 0.01, PLY]], { round: 0, seg: 48 });
  const { position: p, uv } = g.attributes;
  const around = Math.round((TAU * r) / (2 * wood));
  for (let i = 0; i < p.count; i++) uv.setXY(i, ((i % 49) / 48) * around, 1 - p.getY(i) / PLY);
  view.still(g, view.stocks.get('sawn'), view.P(x, y), null, false);
}

/** One arm that winds down into the hole, as a path: `wide` radians at the rim, narrower and narrower towards the hole. */
function arm(c, from, wide, hole, far) {
  c.beginPath();
  for (const [a, b, on] of [[hole, far, 0], [far, hole, wide]]) {
    for (let k = 0; k <= 30; k++) {
      const q = a + ((b - a) * k) / 30;
      const t = from + 1.7 * Math.log(far / q) + on * (0.35 + (0.65 * q) / far);
      c.lineTo(q * Math.cos(t), q * Math.sin(t));
    }
  }
  c.fill();
}
/** The printing on the dish. Its wall is folded out flat around it. */
function skin(view, c, far) {
  const pal = view.skin.palette;
  const { hole, r, colors: [one = pal.accent, two = pal.accent2] = [] } = c;
  const each = (g, wide, from = 0) => { for (let i = 0; i < 6; i++) arm(g, from + (i * TAU) / 6, wide, hole, far); };
  return printed(view, { roughness: 0.25, clearcoat: 0.5, emissive: '#ffffff', emissiveIntensity: 0.08 }, `bowl:${pal.bg1}:${one}:${two}:${hole}:${r}:${far.toFixed(2)}`,
    { w: 2 * far, deep: 0.16, soft: 0.06, level: 0.5, hollow: 0.5, worn: 0.3 }, (g) => {
      g.fillStyle = pal.bg1;
      g.fillRect(-far, -far, 2 * far, 2 * far);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? one : two; arm(g, (i * TAU) / 6, 0.5, hole, far); }
      g.fillStyle = pal.text;
      each(g, 0.055, 0.5);
      // it gets darker towards the hole, and in the corner under the wall
      const dark = g.createRadialGradient(0, 0, 0, 0, 0, far);
      for (const [q, a] of [[0, 1], [hole - 0.05, 1], [hole + 0.05, 0.8], [hole + 1.2, 0.5], [r * 0.6, 0.12], [r - 1, 0.05], [r - 0.1, 0.4], [r + 0.4, 0.2], [far, 0]]) dark.addColorStop(Math.min(1, q / far), `rgba(0,0,0,${a})`);
      g.fillStyle = dark;
      g.fillRect(-far, -far, 2 * far, 2 * far);
    }, (g) => {
      g.fillStyle = '#fff';
      each(g, 0.07, 0.49);
      g.fillStyle = '#6a6a6a';
      each(g, 0.5);
    });
}

/** Wall, dish and shaft in one piece, its rings closer together where it is steep. far: how far it reaches with its wall folded out flat. */
export function hollow(it) {
  const { r, hole, depth, to } = it.cfg;
  const level = (q) => dish(it, q, 0);
  const under = (z, gap) => Math.min(z, PLY - gap); // it hangs under the wood, however deep it is
  const foot = under(level(r), 0.25); // where the wall meets the dish
  const far = r + PLY - foot;
  const end = -depth - (to ? 4 : CUP + 0.4);
  const N = 6;
  const wall = [[r, PLY], [r, under(foot + 0.6, 0.08)], [r - 0.1, under(foot + 0.17, 0.18)]];
  const dip = Array.from({ length: N }, (_, i) => hole * ((r - 0.4) / hole) ** (1 - i / N)).map((q) => [q, under(level(q), 0.25)]);
  const line = [...wall, ...dip, [hole, -depth], [hole, end], [0, end]];
  const bowl = new THREE.LatheGeometry(line.map((q) => new THREE.Vector2(...q)), 48);
  const { position: p, normal: n, uv } = bowl.attributes;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const q = Math.hypot(px, pz) || 1;
    const out = (q > r - 0.03 ? q + py - foot : q) / q / (2 * far);
    uv.setXY(i, 0.5 + px * out, 0.5 - pz * out);
    // the table slopes and the dish hangs level in it: on the player's side it comes up to the wood, and stays under that
    const k = i % line.length;
    const z = k < 3 ? py + (it.lean * pz * (PLY - py)) / (PLY - foot) : (k < 3 + N ? level(q) : py) + it.lean * pz;
    p.setY(i, under(z, 0.03 * k));
    n.setZ(i, n.getZ(i) - it.lean * n.getY(i));
  }
  bowl.normalizeNormals();
  return { bowl, far };
}

// ---- a dish with several holes -----------------------------------------------

const OWN = ['#ffd23d', '#ff4d5e', '#3fb8ff', '#5fdc7a', '#c77dff']; // the rings of holes that do not say a colour
/** Wall and dish in one piece, high ridges and all. The holes are cut out of it by its material. */
function ringBowl(it) {
  const { r } = it.cfg;
  const N = 26;
  const SEG = 72;
  const foot = Math.min(it.k * Math.log(((r * r) / it.ring + it.ring) / (2 * r)) - it.cfg.depth, PLY - 0.25);
  const far = r + PLY - foot + it.lean * r;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= N + 2; j++) {
    const q = j < 3 ? r - [0, 0, 0.1][j] : (r - 0.4) * (1 - (j - 3) / (N - 1));
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * TAU;
      const [dx, dy] = [q * Math.cos(a), q * Math.sin(a)];
      const level = Math.min(ringDish(it, dx, dy), PLY - 0.02 * j);
      const z = j === 0 ? PLY : j === 1 ? Math.min(level + 0.5, PLY - 0.02) : j === 2 ? Math.min(level + 0.12, PLY - 0.04) : level;
      pos.push(dx, z, -dy);
      const out = (j < 2 ? q + Math.max(0, z - level) : q) / (q || 1) / (2 * far);
      uv.push(0.5 + dx * out, 0.5 + dy * out);
      if (i < SEG && j < N + 2) { const b = j * (SEG + 1) + i; idx.push(b, b + 1, b + SEG + 1, b + 1, b + SEG + 2, b + SEG + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { bowl: g, far };
}
/** Lanes that wind inwards, a halo in its colour round every hole, and the machine's emblem on the boss in the middle. */
function ringSkin(view, it, far, hues) {
  const pal = view.skin.palette;
  const { r, colors: [one = pal.accent, two = pal.accent2] = [] } = it.cfg;
  const { ring: R, holes } = it;
  const spin = (g, wide, from = 0) => { for (let i = 0; i < 8; i++) arm(g, from + (i * TAU) / 8, wide, R * 0.75, far); };
  const spots = (g, draw) => holes.forEach((o, i) => draw(o.x - it.cfg.x, it.cfg.y - o.y, o.r, hues[i]));
  const ringAt = (g, x, y, a, b) => { g.beginPath(); g.arc(x, y, b, 0, 7); g.arc(x, y, a, 0, 7, true); g.fill(); };
  return printed(view, { roughness: 0.2, clearcoat: 0.8, emissive: '#ffffff', emissiveIntensity: 0.06 }, `bowls:${pal.bg1}:${one}:${two}:${r}:${far.toFixed(2)}:${view.emblem}:${holes.map((o, i) => [o.angle.toFixed(2), o.r, hues[i]])}`,
    { w: 2 * far, deep: 0.14, soft: 0.05, hollow: 0.45, worn: 0.2 }, (g) => {
      g.fillStyle = pal.bg1;
      g.fillRect(-far, -far, 2 * far, 2 * far);
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? one : two; arm(g, (i * TAU) / 8, 0.38, R * 0.75, far); }
      g.fillStyle = pal.text;
      spin(g, 0.05, 0.38);
      const dark = g.createRadialGradient(0, 0, 0, 0, 0, far);
      for (const [q, a] of [[0, 0.1], [R, 0.42], [R + 2.4, 0.2], [r - 1, 0.05], [r - 0.1, 0.45], [r + 0.4, 0.2], [far, 0]]) dark.addColorStop(Math.min(1, q / far), `rgba(0,0,0,${a})`);
      g.fillStyle = dark;
      g.fillRect(-far, -far, 2 * far, 2 * far);
      spots(g, (x, y, h, hue) => { g.fillStyle = '#0c0c12'; ringAt(g, x, y, h, h + 0.78); g.fillStyle = hue; ringAt(g, x, y, h, h + 0.62); });
      const boss = R - Math.max(...holes.map((o) => o.r)) - 0.15;
      g.fillStyle = '#0c0c12';
      g.beginPath(); g.arc(0, 0, boss, 0, 7); g.fill();
      g.fillStyle = pal.text;
      emblem(g, view.emblem, 0, 0, boss * 0.75);
    }, (g) => {
      g.fillStyle = '#fff';
      spin(g, 0.06, 0.37);
      spots(g, (x, y, h) => ringAt(g, x, y, h + 0.6, h + 0.78));
      emblem(g, view.emblem, 0, 0, (R - 2) * 0.6);
    });
}
function buildRing(view, it, root) {
  const { x, y, r, depth } = it.cfg;
  const at = view.P(x, y);
  const hues = it.holes.map((o, i) => o.color || OWN[i % OWN.length]);
  const { bowl, far } = ringBowl(it);
  const skin = ringSkin(view, it, far, hues);
  skin.onBeforeCompile = (s) => saw(view, it.holes, s, '(modelMatrix * vec4(position, 1.0)).xz');
  skin.customProgramCacheKey = () => `bowl ${it.holes.length}`;
  const dish = mesh(bowl, skin);
  dish.position.copy(at);
  root.add(dish);
  // every hole: an enamelled collar in its colour, a shaft that glows with it, and a plate that throws the ball out
  const lamps = [];
  const plates = [];
  for (const [i, o] of it.holes.entries()) {
    const low = view.P(o.x, o.y, -depth - it.lean * (o.y - y));
    const lean = [Math.atan(it.lean), 0, 0];
    view.still(turned([[o.r + 0.3, -0.1], [o.r + 0.26, 0.1, 0.06], [o.r, 0.08, 0.06], [o.r - 0.04, -0.35]], { seg: 32, steps: 2 }), view.mat({ color: hues[i], roughness: 0.16, clearcoat: 1 }), low, lean);
    const end = -(o.to ? 4 : CUP + 0.5);
    view.still(turned([[o.r - 0.03, 0], [o.r - 0.03, end, 0.3], [0, end]], { seg: 24, steps: 1 }), view.stock('bumperBody', 'brushed'), low, null, false);
    const lamp = new THREE.Mesh(turned([[o.r - 0.05, -0.36], [o.r - 0.1, -0.42], [o.r - 0.1, -0.62], [o.r - 0.05, -0.68]], { round: 0, seg: 28 }), new THREE.MeshBasicMaterial());
    lamp.position.copy(low);
    lamps.push(lamp);
    root.add(lamp);
    if (o.to) { plates.push(null); continue; }
    const p = mesh(seenFrom(turned([[o.r - 0.16, 0], [o.r - 0.16, 0.26, 0.05], [0, 0.26]], { seg: 24, steps: 1 }), 'top', [5.2, 5.2]), view.stocks.get('spun plate') || view.stocks.set('spun plate', view.mat(view.skin.materials.rail, { relief: spun(view) }, 'brushed')).get('spun plate'));
    p.position.copy(low);
    plates.push(p);
    root.add(p);
  }
  sawn(view, x, y, r);
  bezel(view, x, y, r, 8);
  return { lamps, plates, hues: hues.map((h) => new THREE.Color(h)), low: it.holes.map((o) => -depth - it.lean * (o.y - y) - 0.26) };
}
function updateRing(view, it, n, t) {
  const { time } = view.physics;
  for (const [i, o] of it.holes.entries()) {
    const chase = Math.floor(t * 7) % it.holes.length === i;
    n.lamps[i].material.color.copy(n.hues[i]).multiplyScalar(o.held ? 1.6 + Math.sin(t * 30) : it.inside.length ? (chase ? 1.8 : 0.5) : 0.7 + 0.2 * Math.sin(t * 2.5 + i));
    if (!n.plates[i]) continue;
    const up = o.held ? (time - o.since - it.extra - it.cfg.hold) / LIFT : 1 - (time - (o.fireT ?? -9)) / 0.25;
    n.plates[i].position.y = n.low[i] - CUP * (1 - Math.max(0, Math.min(1, up)));
  }
}

export default {
  build(view, it, root) {
    if (it.holes) return buildRing(view, it, root);
    const { x, y, r, hole, depth, to } = it.cfg;
    const chrome = view.stock('rail', 'chrome');
    const { bowl, far } = hollow(it);
    const collar = turned([[hole + 0.34, 0], [hole + 0.28, 0.08, 0.05], [hole - 0.02, 0.05, 0.05], [hole - 0.05, -0.5]], { seg: 28, steps: 1 });
    collar.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, it.lean, -depth, 0, 0, 1, 0, 0, 0, 0, 1));
    const lamp = new THREE.Mesh(turned([[r - 0.02, PLY + 0.26], [r - 0.06, PLY + 0.22], [r - 0.06, PLY + 0.04], [r - 0.02, PLY]], { round: 0, seg: 48 }), new THREE.MeshBasicMaterial());
    const plate = to ? null : mesh(seenFrom(turned([[hole - 0.14, 0], [hole - 0.14, 0.3, 0.05], [0, 0.3]], { seg: 28, steps: 1 }), 'top', [5.2, 5.2]), view.mat(view.skin.materials.rail, { relief: spun(view) }, 'brushed'));
    const pieces = [mesh(bowl, skin(view, it.cfg, far)), mesh(collar, chrome), lamp, ...(plate ? [plate] : [])];
    for (const o of pieces) o.position.copy(view.P(x, y));
    root.add(...pieces);
    sawn(view, x, y, r);
    bezel(view, x, y, r);
    return { lamp: lamp.material.color, glow: new THREE.Color(view.skin.palette.accent2), plate };
  },
  update(view, it, n, dt, t) {
    const { x, y, r, depth, hold } = it.cfg;
    if (it.holes) updateRing(view, it, n, t);
    else n.lamp.copy(n.glow).multiplyScalar(it.inside.length || it.held ? 1.6 + 0.6 * Math.sin(t * 18) : 0.55 + 0.25 * Math.sin(t * 2.5));
    if (n.plate) {
      const up = it.held ? (it.timer - it.extra - hold) / LIFT : 1 - (view.physics.time - it.fireT) / 0.25;
      n.plate.position.y = -depth - 0.3 - CUP * (1 - Math.max(0, Math.min(1, up)));
    }
    // a ball so far below the playfield is out of sight for the view, but not down in the bowl
    for (const m of view.ballMeshes.values()) m.visible ||= Math.hypot(m.position.x + view.W / 2 - x, view.L / 2 - m.position.z - y) < r;
  },
};
