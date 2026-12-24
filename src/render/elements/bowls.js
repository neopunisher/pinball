// Bowls: a glossy dish hung under a round opening, with ribs that wind down into its hole, a steel rim screwed to the
// playfield, a strip of light along the edge of the wood, and in the hole the plate that throws the ball out again.
import * as THREE from 'three';
import { CUP, LIFT, dish } from '../../core/elements/bowls.js';
import { seenFrom, turned } from '../detail.js';
import { spun } from '../parts/holes.js';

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
  const { hole, r } = c;
  const each = (g, wide, from = 0) => { for (let i = 0; i < 6; i++) arm(g, from + (i * TAU) / 6, wide, hole, far); };
  return printed(view, { roughness: 0.25, clearcoat: 0.5, emissive: '#ffffff', emissiveIntensity: 0.08 }, `bowl:${pal.bg1}:${pal.accent}:${pal.accent2}:${hole}:${r}:${far.toFixed(2)}`,
    { w: 2 * far, deep: 0.16, soft: 0.06, level: 0.5, hollow: 0.5, worn: 0.3 }, (g) => {
      g.fillStyle = pal.bg1;
      g.fillRect(-far, -far, 2 * far, 2 * far);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? pal.accent : pal.accent2; arm(g, (i * TAU) / 6, 0.5, hole, far); }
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

export default {
  build(view, it, root) {
    const { x, y, r, hole, depth, to } = it.cfg;
    const chrome = view.stock('rail', 'chrome');
    const level = (q) => dish(it, q, 0);
    const under = (z, gap) => Math.min(z, PLY - gap); // it hangs under the wood, however deep it is
    const foot = under(level(r), 0.25); // where the wall meets the dish
    const far = r + PLY - foot;
    const deep = to ? 4 : CUP + 0.4;

    // wall, dish and shaft in one piece, its rings closer together where it is steep
    const N = 6;
    const dip = Array.from({ length: N }, (_, i) => hole * ((r - 0.4) / hole) ** (1 - i / N)).map((q) => [q, under(level(q), 0.25)]);
    const bowl = new THREE.LatheGeometry([[r, PLY], [r, under(foot + 0.6, 0.08)], [r - 0.1, under(foot + 0.17, 0.18)], ...dip, [hole, -depth], [hole, -depth - deep], [0, -depth - deep]].map((q) => new THREE.Vector2(...q)), 48);
    const { position: p, normal: n, uv } = bowl.attributes;
    for (let i = 0; i < p.count; i++) {
      const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
      const q = Math.hypot(px, pz) || 1;
      const out = (q > r - 0.03 ? q + py - foot : q) / q / (2 * far);
      uv.setXY(i, 0.5 + px * out, 0.5 - pz * out);
      // the table slopes and the dish hangs level in it
      p.setY(i, py + it.lean * pz * Math.min(1, (PLY - py) / (PLY - foot)));
      n.setZ(i, n.getZ(i) - it.lean * n.getY(i));
    }
    bowl.normalizeNormals();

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
    n.lamp.copy(n.glow).multiplyScalar(it.inside.length || it.held ? 1.6 + 0.6 * Math.sin(t * 24) : 0.55 + 0.25 * Math.sin(t * 2.5));
    if (n.plate) {
      const up = it.held ? (it.timer - it.extra - hold) / LIFT : 1 - (view.physics.time - it.fireT) / 0.25;
      n.plate.position.y = -depth - 0.3 - CUP * (1 - Math.max(0, Math.min(1, up)));
    }
    // a ball so far below the playfield is out of sight for the view, but not down in the bowl
    for (const m of view.ballMeshes.values()) m.visible ||= Math.hypot(m.position.x + view.W / 2 - x, view.L / 2 - m.position.z - y) < r;
  },
};
