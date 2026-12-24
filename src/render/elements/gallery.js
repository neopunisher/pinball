// Shooting gallery: a row of figures on a carrier that runs in a steel slot, between two strips of embossed tin: waves for the
// animals, a shelf for bottles and targets.
// The figures stand on y = 0 and look along +x (a duck swims that way); z is how thick they are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEPTH, HIGH } from '../../core/elements/gallery.js';
import { disc, outline, plate, seenFrom, turned } from '../detail.js';
import { band, disk, emblem } from '../draw.js';
import { black, frame, printed, steel } from './captives.js';

const STRIP = 1.15; // how wide a strip of tin is
const LIP = 0.42; // half the width of the slot's steel trim
const TALL = 3.6; // the drawing over a figure

/** One colour of a figure whose material says vertexColors. */
function tint(g, color) {
  const c = new THREE.Color(color);
  const a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
const egg = (x, y, z, rx, ry, rz, color, lean = 0, seg = 12) => tint(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.65)).scale(rx, ry, rz).rotateZ(lean).translate(x, y, z), color);
/** The hinge it falls over on: a folded steel foot with a pin through it. */
const hinge = (h) => [
  tint(turned([[0.46, 0], [0.46, 0.12], [0.24, 0.24], [0.22, h], [0, h]], { round: 0.05, seg: 10, steps: 1 }), '#9aa0a8'),
  tint(disc(0.1, 1, 0.04, 0.1, { seg: 6, steps: 1 }).rotateX(Math.PI / 2).translate(0, 0.2, -0.5), '#6d737c'),
];

// each: its shape in colours, and what is stamped into it, drawn as seen from either side (cm, from the middle of its foot, y down)
const FIGURES = {
  duck: {
    shape() {
      const yellow = '#ffc400';
      const s = [
        ...hinge(0.6),
        egg(-0.08, 1.22, 0, 1.2, 0.8, 0.7, yellow, 0.1, 16), // body
        egg(0.62, 1.3, 0, 0.6, 0.78, 0.62, yellow, 0, 10), // breast
        egg(-1.02, 1.72, 0, 0.42, 0.24, 0.32, yellow, -0.75, 6), // tail
        egg(0.66, 2.1, 0, 0.42, 0.6, 0.42, yellow, 0, 8), // neck
        egg(0.7, 2.86, 0, 0.62, 0.6, 0.55, yellow, 0, 12), // head
        egg(1.33, 2.76, 0, 0.42, 0.11, 0.3, '#ff6a13', 0.12, 8), // bill, above and below
        egg(1.24, 2.62, 0, 0.32, 0.08, 0.24, '#e2520a', 0.05, 6),
      ];
      for (const z of [1, -1]) {
        s.push(egg(-0.22, 1.42, 0.53 * z, 0.72, 0.42, 0.18, '#f0a300', -0.22, 8)); // wings
        s.push(egg(0.92, 3, 0.45 * z, 0.16, 0.18, 0.08, '#fbf7ea', 0, 6), egg(0.95, 3, 0.49 * z, 0.1, 0.12, 0.09, '#141414', 0, 6)); // eyes
      }
      return s;
    },
    stamp(c) { // feathers
      c.lineWidth = 0.075;
      const feather = (x, y, r, a0, a1) => { c.beginPath(); c.arc(x, -y, r, a0, a1); c.stroke(); };
      for (const [x, y] of [[-0.62, 1.32], [-0.34, 1.28], [-0.06, 1.26], [0.2, 1.3], [-0.5, 1.56], [-0.22, 1.54]]) feather(x, y, 0.19, 0.1, 2.9);
      for (const y of [0.78, 0.98]) for (let x = -0.9; x < 1; x += 0.34) feather(x + (y > 0.9 ? 0.17 : 0), y, 0.17, 0.3, 2.84);
    },
  },
  chick: { // a young penguin in grey down, that waddles sideways
    shape() {
      const [down, belly, coat, beak] = ['#a9b7c6', '#f7f9fb', '#27303b', '#f4a01c'];
      const s = [
        ...hinge(0.5),
        egg(0, 1.35, 0, 1, 1.1, 0.72, down, 0, 16), // body
        egg(0.16, 1.28, 0, 0.92, 0.94, 0.69, belly, 0, 14), // belly
        egg(0.04, 2.7, 0, 0.76, 0.7, 0.62, coat, 0, 14), // head
        egg(-0.96, 0.72, 0, 0.3, 0.14, 0.2, coat, -0.5, 6), // tail
        egg(0.98, 2.58, 0, 0.32, 0.12, 0.17, beak, -0.08, 8),
      ];
      for (const z of [1, -1]) {
        s.push(egg(0.3, 2.68, 0.21 * z, 0.52, 0.5, 0.46, belly, 0, 10)); // cheeks
        s.push(egg(0.42, 2.78, 0.59 * z, 0.12, 0.14, 0.08, '#10151b', 0, 6), egg(0.46, 2.83, 0.65 * z, 0.04, 0.05, 0.03, '#ffffff', 0, 5)); // eyes
        s.push(egg(-0.16, 1.45, 0.62 * z, 0.24, 0.74, 0.12, coat, -0.24, 8)); // flippers
        s.push(egg(0.3, 0.2, 0.36 * z, 0.5, 0.14, 0.26, beak, 0, 8)); // feet
      }
      return s;
    },
    stamp(c) { // down, in short strokes
      c.lineWidth = 0.06;
      for (let y = 0.5; y < 2.2; y += 0.2) for (let x = -0.95 + (Math.round(y * 5) % 2) * 0.13; x < -0.3; x += 0.26) { c.beginPath(); c.moveTo(x, -y); c.lineTo(x - 0.05, -y + 0.15); c.stroke(); }
    },
  },
  fish: { // leaping, on its foot
    shape() {
      const [back, belly, fin] = ['#1f8fd6', '#eaf6ff', '#ff8a2b'];
      const s = [
        ...hinge(1),
        egg(0.16, 1.9, 0, 1.12, 0.8, 0.5, back, 0.08, 18), // body
        egg(0.22, 1.72, 0, 1, 0.64, 0.49, belly, 0.08, 16),
        egg(1.2, 1.94, 0, 0.13, 0.1, 0.24, fin, 0.1, 8), // lips
        egg(1.18, 1.82, 0, 0.11, 0.08, 0.2, fin, 0.1, 8),
        egg(-0.05, 2.78, 0, 0.56, 0.32, 0.11, fin, 0.24, 10), // its back fin
        egg(-1.02, 2.2, 0, 0.42, 0.2, 0.12, fin, -0.75, 10), // tail
        egg(-1.02, 1.5, 0, 0.42, 0.2, 0.12, fin, 0.75, 10),
      ];
      for (const z of [1, -1]) {
        s.push(egg(0.3, 1.6, 0.47 * z, 0.34, 0.18, 0.1, fin, 0.5, 8));
        s.push(egg(0.78, 2.14, 0.36 * z, 0.2, 0.2, 0.12, '#ffffff', 0, 8), egg(0.82, 2.14, 0.45 * z, 0.11, 0.12, 0.07, '#10151b', 0, 6));
      }
      return s;
    },
    stamp(c) { // scales
      c.lineWidth = 0.055;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        const [x, y] = [-0.72 + 0.24 * i, 1.4 + 0.19 * j + (i % 2) * 0.095];
        c.beginPath();
        c.arc(x, -y, 0.13, -1.45, 1.45);
        c.stroke();
      }
      c.lineWidth = 0.08;
      c.beginPath(); // the edge of its gill
      c.arc(0.28, -1.9, 0.42, -0.95, 0.95);
      c.stroke();
    },
  },
  bottle: { // as many slim ones side by side as fit
    shape(k) {
      const n = Math.max(1, Math.round(2 * k));
      const r = 1.3 / n;
      const [glass, paper, red, cap] = ['#1f9d57', '#f4ead0', '#d8262c', '#f0b429'];
      const upTo = [[0.5, glass], [0.6, paper], [0.72, red], [1.2, paper], [1.32, red], [1.42, paper], [3.1, glass], [HIGH, cap]]; // its colour, from the bottom up
      const one = turned([[r * 0.92, 0], [r, 0.1], ...upTo.slice(0, 6).map(([y]) => [r, y]), [r, 1.7, 0.3], [r * 0.46, 2.4, 0.3], [r * 0.4, 3.08], [r * 0.54, 3.1], [r * 0.54, HIGH - 0.02], [0, HIGH]], { round: 0.05, seg: 16, steps: 1 });
      const { position } = one.attributes;
      const colors = new Float32Array(position.count * 3);
      const row = 2 * 17; // the corners of one ring of faces lie together
      for (let i = 0; i < position.count; i++) {
        const y = (position.getY(i - (i % row)) + position.getY(i - (i % row) + 17)) / 2;
        new THREE.Color(upTo.find(([to]) => y < to)[1]).toArray(colors, i * 3);
      }
      one.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return Array.from({ length: n }, (_, i) => one.clone().translate((2 * i + 1 - n) * r, 0, 0));
    },
    stamp(c, k, name) {
      const n = Math.max(1, Math.round(2 * k));
      c.lineWidth = 0.05;
      for (const y of [0.5, 1.42]) { c.beginPath(); c.moveTo(-2, -y); c.lineTo(2, -y); c.stroke(); } // the edges of the label
      for (let i = 0; i < n; i++) emblem(c, name, ((2 * i + 1 - n) * 1.3) / n, -0.96, 0.2);
    },
  },
  target: { // a pressed bullseye, thick in the middle, on a foot. It sits low, so that a ball meets it near its widest
    shape() {
      const [r, mid] = [1.3, 1.8];
      const s = hinge(mid - r + 0.3);
      for (const z of [1, -1]) {
        [['#f4f0e6', 1], ['#d8262c', 0.82], ['#f4f0e6', 0.6], ['#d8262c', 0.38]].forEach(([color, q], i, all) => {
          const to = Math.asin(q);
          const from = i < 3 ? Math.asin(all[i + 1][1]) : 0;
          s.push(tint(new THREE.SphereGeometry(1, 28, i < 3 ? 2 : 3, 0, 2 * Math.PI, from, to - from).rotateX((z * Math.PI) / 2).scale(r, r, DEPTH / 2 + 0.03).translate(0, mid, 0), color));
        });
      }
      return s;
    },
    stamp(c, k, name) {
      for (const q of [0.82, 0.6, 0.38]) band(c, 0, -1.8, 1.3 * q - 0.035, 1.3 * q + 0.035);
      emblem(c, name, 0, -1.8, 0.3);
    },
  },
};

/** The two strips of tin in one drawing, with the slot along its middle: a piece `long` that repeats. */
function tin(view, figure) {
  const { palette: P } = view.skin;
  const duck = ['duck', 'chick', 'fish'].includes(figure); // they swim
  const [long, wide] = [duck ? 3 : 2.6, 2 * (LIP + STRIP)];
  const [ground, dark, light, dot] = duck ? ['#2d8fd0', '#1c6da8', '#e8f6ff'] : [P.bg2, P.accent2, P.accent, P.bg2];
  const art = (c, deep, crest, hole, nail) => {
    c.lineWidth = 0.1;
    for (const k of [-1, 1]) {
      for (let i = 0; duck && i < 3; i++) { // waves, each row half a wave further on
        const [from, y] = [i % 2 ? 0.5 : 0, k * (LIP + 0.24 + 0.32 * i)];
        c.strokeStyle = i % 2 ? deep : crest;
        c.beginPath();
        c.moveTo(from - 3, y);
        for (let x = from - 2; x < 4; x++) c.quadraticCurveTo(x - 0.5, y + 0.36, x, y);
        c.stroke();
      }
      for (let i = 0; !duck && i < 2; i++) { // or a shelf of coloured tiles
        c.fillStyle = i ? deep : crest;
        c.beginPath();
        c.roundRect(1.3 * i - 1.2, k * (LIP + 0.52) - 0.35, 1.1, 0.7, 0.12);
        c.fill();
        c.fillStyle = hole;
        disk(c, 1.3 * i - 0.65, k * (LIP + 0.52), 0.14);
      }
      c.fillStyle = nail;
      disk(c, 0, k * (LIP + STRIP - 0.14), 0.07);
    }
  };
  return [`tin:${duck || [P.accent, P.accent2, P.bg2]}`, {
    w: long, h: wide, deep: 0.12, soft: 0.025, level: 0.3, hollow: 0.6, worn: 0.4, px: 120, tiled: true,
    colour(c) { c.fillStyle = ground; c.fillRect(-long, -wide, 2 * long, 2 * wide); art(c, dark, light, dot, '#c8ccd2'); },
  }, (c) => art(c, '#666', '#ccc', '#222', '#fff')];
}

export default {
  build(view, it, root) {
    const { a, b, count, w, figure } = it.cfg;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const { grp, at } = frame(view, { x: a[0], y: a[1] }, Math.atan2(it.ty, it.tx));

    // the trim round the slot, and the strips on both sides of it
    const bar = (x0, x1, y, r) => outline([[x0, -y], [x1, -y], [x1, y], [x0, y]], r);
    const trim = bar(-0.45, long + 0.45, LIP, 0.4);
    trim.holes.push(bar(-0.2, long + 0.2, 0.22, 0.2));
    view.still(plate(trim, 0.07, { round: 0.03, steps: 1, seg: 5 }), steel(view), at());
    view.still(plate(bar(-0.25, long + 0.25, 0.25, 0.2), 0.016, { round: 0 }), black(view), at(), null, false);
    const sheet = bar(-0.85, long + 0.85, LIP + STRIP, 0.5);
    sheet.holes.push(bar(-0.4, long + 0.4, LIP - 0.05, 0.36));
    const strips = seenFrom(plate(sheet, 0.035, { round: 0.015, steps: 1, seg: 4 }), 'top');
    const drawing = tin(view, figure);
    const times = Math.round((long + 1.7) / drawing[1].w); // it repeats so often
    for (let i = 0, { uv } = strips.attributes; i < uv.count; i++) uv.setX(i, uv.getX(i) * times);
    view.still(strips, printed(view, { color: '#ffffff', roughness: 0.35, metalness: 0.2 }, ...drawing), at());

    const { shape, stamp } = FIGURES[figure];
    const k = w / 2.6; // how much wider than usual
    const body = mergeGeometries(shape(k).map((g) => (g.index ? g.toNonIndexed() : g)));
    const { uv, position } = body.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / TALL, position.getY(i) / TALL);
    body.scale(k, 1, 1);
    const pressed = view.relief(`figure:${figure}:${k}:${view.emblem}`, { w: TALL, deep: 0.09, soft: 0.022, level: 0.6, hollow: 0.55, px: 512 / TALL }, (c) => {
      c.translate(0, TALL / 2);
      c.fillStyle = c.strokeStyle = '#000';
      stamp(c, k, view.emblem);
    });
    const row = new THREE.InstancedMesh(body, view.mat({ color: '#ffffff', roughness: 0.32 }, { vertexColors: true, relief: pressed }), count);
    row.frustumCulled = false;
    row.castShadow = row.receiveShadow = true;
    grp.add(row);
    root.add(grp);
    return { row, at: new THREE.Object3D() };
  },
  update(view, it, n) {
    for (let i = 0; i < it.figs.length; i++) {
      const f = it.figs[i];
      const flat = 1 - f.up; // it tips over on its hinge and sinks through the slot as it does
      n.at.position.set(f.s + it.p, -0.9 * flat, 0);
      n.at.rotation.set((-f.way * flat * Math.PI) / 2, it.yaw, 0);
      n.at.updateMatrix();
      n.row.setMatrixAt(i, n.at.matrix);
    }
    n.row.instanceMatrix.needsUpdate = true;
  },
};
