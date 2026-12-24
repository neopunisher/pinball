// Slingshots: a rubber ring stretched around three posts, a coil's arm that kicks it out, and a printed plastic on top with a lamp under it.
import * as THREE from 'three';
import { box, disc, merge, outline, place, plate, rod, seenFrom, turned } from '../detail.js';
import { emblem } from '../draw.js';

const R = 0.22; // radius of the rubber's cross-section
const BALL = 1.35; // it runs at the height of the ball's middle
const TOP = 1.94; // where the plastic lies
const SHY = 0.02; // the rubber keeps this far inside the line the ball bounces off
const KICK = 0.9; // how far the arm drives the rubber out
const PIVOT = 2.4; // it turns this far under the rubber, below the playfield

/** The sides of a triangle [[x, y], ...]: start, direction, length and the way out. Counterclockwise, the kicking face last. */
function sides([a, b, c]) {
  const T = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [c, b, a];
  return T.map(([x, y], i) => {
    const [p, q] = T[(i + 1) % 3];
    const len = Math.hypot(p - x, q - y);
    return { x, y, dx: (p - x) / len, dy: (q - y) / len, len, nx: (q - y) / len, ny: (x - p) / len };
  });
}
/** Its corners once every side has moved in by `gap` cm, the face by `front`. */
function corners(S, gap, front = gap) {
  const by = [gap, gap, front];
  return S.map((s, i) => { // where this side meets the one before it
    const q = S[(i + 2) % 3];
    const c = s.x * s.nx + s.y * s.ny - by[i];
    const d = s.x * q.nx + s.y * q.ny - by[(i + 2) % 3];
    const det = q.nx * s.ny - q.ny * s.nx;
    return [(d * s.ny - c * q.ny) / det, (c * q.nx - d * s.nx) / det];
  });
}

/** The middle of the rubber: around a post in every corner, with points along the face for the arm to push. */
function ring(S) {
  const turn = (i, r) => {
    const [x, y] = corners(S, r + R + SHY)[i];
    const [p, q] = [S[(i + 2) % 3], S[i]];
    const from = Math.atan2(p.ny, p.nx);
    const by = Math.acos(p.nx * q.nx + p.ny * q.ny);
    const n = Math.ceil(by / 0.6);
    return Array.from({ length: n + 1 }, (_, k) => { const a = from + (by * k) / n; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  };
  const F = S[2];
  const face = [-0.9, -0.35, 0.35, 0.9].map((k) => { const at = F.len / 2 + k; const d = R + SHY; return [F.x + F.dx * at - F.nx * d, F.y + F.dy * at - F.ny * d]; });
  return [...turn(0, 0.24), ...turn(1, 0.4), ...turn(2, 0.24), ...face];
}

/** The plastic's art: rays in two tones around the machine's emblem, inside a coloured line. */
function art(view, key, shape, spot) {
  const P = view.skin.palette;
  const { min, max } = new THREE.Box2().setFromPoints(shape.getPoints(6));
  const line = shape.getPoints(6);
  const draw = (c) => { c.translate(-(min.x + max.x) / 2, (min.y + max.y) / 2); c.scale(1, -1); };
  const edge = (c, wide) => { c.beginPath(); line.forEach((p) => c.lineTo(p.x, p.y)); c.closePath(); c.lineWidth = wide; c.stroke(); };
  const plain = view.skin.materials.plastic.color;
  return view.relief(`sling:${key}:${view.emblem}:${P.accent}:${P.accent2}:${P.bg2}:${plain}`, {
    w: max.x - min.x, h: max.y - min.y, deep: 0.05, soft: 0.02, level: 0.4, hollow: 0.4, px: 39,
    colour(c) {
      draw(c);
      c.fillStyle = plain;
      c.fillRect(min.x, min.y, max.x - min.x, max.y - min.y);
      c.fillStyle = P.accent2;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        c.beginPath();
        c.moveTo(spot.x, spot.y);
        c.arc(spot.x, spot.y, 20, a, a + Math.PI / 18);
        c.fill();
      }
      c.strokeStyle = P.bg2;
      edge(c, 0.5);
      c.strokeStyle = P.accent;
      edge(c, 0.34);
      c.translate(spot.x, spot.y);
      c.scale(1, -1);
      for (const [r, tone] of [[1, P.accent], [0.88, P.bg2]]) { c.fillStyle = tone; c.beginPath(); c.arc(0, 0, r * spot.r, 0, 7); c.fill(); }
      c.fillStyle = P.accent;
      emblem(c, view.emblem, 0, 0, spot.r * 0.64);
    },
  }, (c) => {
    draw(c);
    c.strokeStyle = c.fillStyle = '#fff';
    edge(c, 0.34);
    c.translate(spot.x, spot.y);
    c.scale(1, -1);
    c.beginPath();
    c.arc(0, 0, spot.r, 0, 7);
    c.lineWidth = 0.12;
    c.stroke();
    emblem(c, view.emblem, 0, 0, spot.r * 0.64);
  });
}

/** Light: a lit bulb and the pool it throws on the playfield, brightest in the middle. */
function light() {
  const g = merge([[turned([[0, 0.36], [0.2, 0.36], [0.3, 0.62], [0.3, 0.86], [0.13, 1.14], [0, 1.18]], { round: 0.12, seg: 12, steps: 1 })], [turned([[4.4, 0.05], [3, 0.05], [2, 0.05], [1, 0.05], [0, 0.05]], { round: 0, seg: 18 })]]);
  const p = g.attributes.position;
  const shine = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) shine.fill(p.getY(i) > 0.1 ? 1 : 0.4 * (1 - Math.hypot(p.getX(i), p.getZ(i)) / 4.4) ** 2, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(shine, 3));
  return g;
}

export default {
  build(view, root) {
    const M = view.skin.materials;
    const { layout, W, L } = view;
    const steel = view.stock('rail', 'chrome');
    const white = view.stock('post', 'plastic');
    const rubberMat = view.stock('sling', 'plastic');
    // clear acrylic adds nothing but its reflections to what is under it
    const clear = view.mat({ color: '#07080a', roughness: 0.05 }, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const dark = new THREE.MeshBasicMaterial({ color: '#030306' });
    for (const s of layout.slings) {
      const S = sides(s.tri);
      const F = S[2];
      const flat = view.P(0, 0, 0); // shapes are drawn in table x / y
      const [mx, my] = [F.x + (F.dx * F.len) / 2, F.y + (F.dy * F.len) / 2]; // where the arm strikes

      // the rubber, and the same rubber driven out: straight from the posts to the arm
      const g = rod(ring(S).map(([x, y]) => view.P(x, y, BALL)), R, { closed: true, bend: 0, seg: 10 });
      const out = g.attributes.position.clone();
      for (let i = 0; i < out.count; i++) {
        const [x, y] = [out.getX(i) + W / 2 - mx, L / 2 - out.getZ(i) - my];
        if (-(x * F.nx + y * F.ny) > 2.2 * R) continue; // not on the face
        const k = KICK * Math.max(0, 1 - Math.max(0, Math.abs(x * F.dx + y * F.dy) - 0.3) / (F.len / 2 - 2.6));
        out.setXYZ(i, out.getX(i) + F.nx * k, out.getY(i), out.getZ(i) - F.ny * k);
      }
      g.morphAttributes.position = [out];
      const rubber = new THREE.Mesh(g, rubberMat);

      // the arm comes up through a slot and stands just behind the rubber
      const arm = new THREE.Mesh(merge([[box(0.5, 1.7, 0.12, 0.04, 1), place([0, PIVOT - 0.6, -0.74])], [disc(0.15, 0.84, 0.05, 0.15, { seg: 12, steps: 1 }), place([-0.42, PIVOT, -0.61], [0, 0, -Math.PI / 2])]]), steel);
      arm.position.copy(view.P(mx, my, BALL - PIVOT));
      arm.rotation.y = Math.atan2(F.nx, -F.ny);
      arm.rotation.order = 'YXZ';
      view.still(plate(outline([[-0.4, 0], [0.4, 0], [0.4, 1.1], [-0.4, 1.1]], 0.2), 0.03, { round: 0, seg: 3 }), dark, view.P(mx, my, 0), [0, arm.rotation.y, 0], false);

      // The ends of the face are too narrow for a round post: tapered ones stand there, and a wedge of rubber takes the
      // ring's line on to the tip.
      const wedge = (i, gap, long) => {
        const [x, y] = corners(S, gap)[i];
        const [p, q] = [S[(i + 2) % 3], S[i]];
        return [[x, y], [x + q.dx * long, y + q.dy * long], [x - p.dx * long, y - p.dy * long]];
      };
      for (const i of [0, 2]) {
        view.still(plate(outline(wedge(i, 0.05, 2.4), 0.16), 0.16, { round: 0.05, steps: 1, seg: 4 }), white, flat);
        view.still(plate(outline(wedge(i, 0.14, 2.1), 0.12), BALL, { round: 0.05, steps: 1, seg: 4 }), white, flat);
        view.still(plate(outline(wedge(i, SHY, 2.45)), 2 * R, { round: 0.2, steps: 3 }), rubberMat, view.P(0, 0, BALL - R));
      }
      const nuts = corners(S, 0.65, 0.79); // what holds the plastic: a steel spacer behind each tapered post, and the round one
      nuts[1] = corners(S, 0.62)[1];
      for (const i of [0, 2]) view.still(turned([[0.16, 0], [0.16, TOP]], { seg: 10 }), steel, view.P(nuts[i][0], nuts[i][1], 0));
      view.still(turned([[0.54, 0], [0.54, 0.16, 0.04], [0.4, 0.3], [0.4, 0.9], [0.52, 1.0], [0.52, 1.1], [0.2, 1.16, 0], [0.2, 1.54, 0], [0.52, 1.6], [0.52, 1.7], [0.4, 1.8], [0.4, TOP]], { round: 0.03, seg: 18, steps: 1 }), white, view.P(nuts[1][0], nuts[1][1], 0));

      // the plastic: a print under a clear plate that reaches to the rubber's outside, cut away over the arm
      const [side, front] = [0.32, 0.46];
      const open = 1;
      const from = Math.asin(0.46 / open);
      const cut = Array.from({ length: 7 }, (_, k) => { const a = Math.PI - from - ((Math.PI - 2 * from) * k) / 6; return [mx + open * (Math.cos(a) * F.dx - Math.sin(a) * F.nx), my + open * (Math.cos(a) * F.dy - Math.sin(a) * F.ny)]; });
      const shape = outline([...corners(S, side, front), ...cut], 0.22);
      const spot = { r: 0 };
      const { min, max } = new THREE.Box2().setFromPoints(shape.getPoints(4));
      for (let x = min.x; x < max.x; x += 0.12) {
        for (let y = min.y; y < max.y; y += 0.12) { // the emblem goes where there is most room, beside a flasher if one sits on top
          const r = Math.min(...S.map((q, i) => (q.x - x) * q.nx + (q.y - y) * q.ny - (i < 2 ? side : front)), Math.hypot(x - mx, y - my) - open, ...layout.flashers.map((f) => Math.hypot(f.x - x, f.y - y) - 1.2 * (f.r ?? 1.15))) - 0.16;
          if (r > spot.r) Object.assign(spot, { x, y, r });
        }
      }
      const print = art(view, `${s.tri}:${spot.x.toFixed(2)}:${spot.y.toFixed(2)}`, shape, spot);
      const mat = view.mat({ ...M.plastic, color: print ? '#ffffff' : M.plastic.color, emissive: '#ffffff', emissiveIntensity: 0.12 }, { relief: print }, 'plastic');
      const top = new THREE.Mesh(seenFrom(plate(shape, 0.06, { round: 0.02, steps: 1, seg: 4 })), mat);
      top.position.copy(flat).setY(TOP);
      view.still(plate(outline(corners(S, 0.03), 0.08), 0.17, { round: 0.05, steps: 1, seg: 4 }), clear, view.P(0, 0, TOP + 0.05), null, false);
      for (const [x, y] of nuts) view.fasten('acorn', view.P(x, y, TOP + 0.22), 0.24);

      const glow = new THREE.MeshBasicMaterial({ color: '#ffd9a0', vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
      const lamp = new THREE.Mesh(light(), glow);
      lamp.position.copy(view.P(spot.x, spot.y, 0));
      view.still(turned([[0.34, 0], [0.3, 0.4], [0, 0.4]], { round: 0.05, seg: 14, steps: 1 }), white, lamp.position);

      for (const o of [rubber, arm, top]) o.castShadow = o.receiveShadow = true;
      root.add(rubber, arm, top, lamp);
      view.dyn.slings.push({ rubber, arm, mat, base: mat.emissiveIntensity, glow, warm: glow.color.clone(), phys: view.physics.slings.find((x) => x.def.id === s.id) });
    }
  },
  update(view, { gt }) {
    for (const s of view.dyn.slings) {
      const t = gt - s.phys.hitT;
      // the arm strikes in a few milliseconds and drops back; the rubber follows it and trembles a little longer
      const out = t < 0 || t > 0.2 ? 0 : t < 0.03 ? 1 : (1 - (t - 0.03) / 0.17) ** 2;
      const flash = t < 0 ? 0 : Math.max(0, 1 - t / 0.25);
      s.arm.rotation.x = Math.atan((KICK + 0.02) / PIVOT) * out;
      s.rubber.morphTargetInfluences[0] = out + (t > 0.1 && t < 0.7 ? 0.14 * Math.exp(-7 * (t - 0.1)) * Math.sin(95 * t) : 0);
      s.mat.emissiveIntensity = s.base * view.gi.level + flash * 1.3;
      s.glow.color.copy(s.warm).multiplyScalar(0.35 * view.gi.level + flash * 2.6);
    }
  },
};
