// Tipper: a trough on a pivot. 'bamboo': a length of green bamboo, sawn open on top, tied up with rope between two posts, its
// tail over a stone, with a tongue of split canes. 'skip': a riveted iron coal skip between steel rails.
// Built in the frame of the part: x the way it pours, y up, -z to the left of it. What rocks is built round the pivot.
import * as THREE from 'three';
import { HALF, TIP } from '../../core/elements/tippers.js';
import { blockSides } from '../../core/elements/captives.js';
import { box, disc, merge, outline, place, plate, rock, rod, turned } from '../detail.js';
import { TILE } from '../pbr.js';
import { UP, black, bow, frame, printed } from './captives.js';

const IN = 1.74; // cm: the trough inside, and how thick it is. The ball runs in its middle
const SKIN = 0.17;
const RAIL = 0.16; // the canes or rails beside it: their outside is what a ball meets
const Q = Math.PI / 2;
const v = (...p) => new THREE.Vector3(...p);

/** A piece of pipe lying along x, open on top: [[radius, x], ...] turned through the part that is below `rim`. */
function gutter(line, rim, seg = 20, grain = false) {
  const half = Math.PI / 2 + Math.asin((rim - IN) / (IN + SKIN)); // from the lowest point up to the rim
  const pos = [];
  const uv = [];
  const idx = [];
  line.forEach(([r, x], i) => {
    for (let k = 0; k <= seg; k++) {
      const a = -half + (2 * half * k) / seg;
      pos.push(x, IN - r * Math.cos(a), r * Math.sin(a));
      uv.push(...(grain ? [x / TILE, (r * a) / TILE] : [k / seg, i / (line.length - 1)])); // grain: a finish runs along it, true to scale
      if (i && k) { const p = i * (seg + 1) + k; idx.push(p, p - 1, p - seg - 1, p - 1, p - seg - 2, p - seg - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Bamboo, all the way round and along: fibres, a pale bloom, and a dark scar with a white line at every knot. */
function cane(view, long, knots) {
  const w = 5.2;
  const streaks = (c, n, fn) => { for (let i = 0; i < n; i++) { const s = Math.sin(i * 78.233) * 43758.5; const q = s - Math.floor(s); const z = Math.sin(i * 12.99) * 1375.5; fn(q * w - w / 2, z - Math.floor(z)); } };
  const y = (x) => long / 2 - x;
  return view.relief(`cane:${long.toFixed(1)}`, { w, h: long, deep: 0.05, soft: 0.03, level: 0.5, hollow: 0.5, worn: 0, finish: null, px: 60,
    colour(c) {
      const g = c.createLinearGradient(0, -long / 2, 0, long / 2);
      g.addColorStop(0, '#b9b453'); g.addColorStop(0.5, '#8fa043'); g.addColorStop(1, '#a89a4c');
      c.fillStyle = g;
      c.fillRect(-w / 2, -long / 2, w, long);
      streaks(c, 90, (x, k) => { c.fillStyle = k > 0.5 ? 'rgba(226,220,140,0.16)' : 'rgba(52,70,20,0.16)'; c.fillRect(x, (k - 0.5) * long, 0.03 + 0.05 * k, long * (0.2 + k)); });
      for (const x of knots) {
        c.fillStyle = 'rgba(238,234,196,0.75)'; c.fillRect(-w / 2, y(x) - 0.28, w, 0.17);
        c.fillStyle = 'rgba(70,54,22,0.85)'; c.fillRect(-w / 2, y(x) - 0.05, w, 0.1);
      }
    } }, (c) => {
    streaks(c, 60, (x, k) => { c.fillStyle = k > 0.5 ? '#949494' : '#707070'; c.fillRect(x, (k - 0.5) * long, 0.04, long * k); });
    c.fillStyle = '#000';
    for (const x of knots) c.fillRect(-w / 2, y(x) - 0.03, w, 0.06);
  });
}

export default {
  build(view, it, root) {
    const { m } = it;
    const iron = it.cfg.style === 'skip';
    const { grp, at } = frame(view, it.def, it.cfg.angle);
    const steel = view.stock('rail');
    const rope = view.mat({ color: '#a88a56', roughness: 0.95 }, {}, 'rubber');
    const dark = view.mat({ color: '#4a4f57', roughness: 0.55, metalness: 0.75 }, {}, 'hammered');
    const pole = iron ? dark : view.mat({ color: '#7f9440', roughness: 0.42 }, {}, 'wood');
    const [x0, x1] = [-m.back, m.len - m.back]; // the trough, from its tail to its lip

    // ---- the trough
    const rock1 = new THREE.Group();
    rock1.position.set(0, m.high, 0);
    const rim = TIP.rim;
    const add = (g, mat, to = rock1) => { const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; to.add(mesh); return mesh; };
    const half = Math.PI / 2 + Math.asin((rim - IN) / (IN + SKIN));
    const edge = (r, x, k) => v(x, IN - r * Math.cos(half), k * r * Math.sin(half));
    const tail = new THREE.Shape(Array.from({ length: 17 }, (_, i) => -half + (half * i) / 8).map((a) => new THREE.Vector2((IN + SKIN * 0.5) * Math.sin(a), IN - (IN + SKIN * 0.5) * Math.cos(a))));
    if (iron) {
      const body = merge([
        [gutter([[IN + SKIN, x0], [IN + SKIN, x1]], rim, 10, true)], [gutter([[IN, x1], [IN, x0]], rim, 10, true)],
        [plate(tail, 0.16, { round: 0.04, steps: 1 }), place([x0, 0, 0], [0, Q, 0]).multiply(place(null, UP))],
        ...[-1, 1].map((k) => [rod([edge(IN + SKIN / 2, x0, k), edge(IN + SKIN / 2, x1, k)], 0.13, { seg: 6 })]),
      ]);
      add(body, view.mat({ color: '#5d626b', roughness: 0.5, metalness: 0.8, }, { side: THREE.DoubleSide }, 'hammered'));
      const bands = [x0 + 0.5, (x0 + x1) / 2, x1 - 0.3];
      const rivets = bands.flatMap((x) => Array.from({ length: 9 }, (_, i) => -half + 0.2 + ((2 * half - 0.4) * i) / 8).map((a) => [turned([[0, 0], [0.11, 0, 0.02], [0.07, 0.07, 0.03], [0, 0.09]], { seg: 6, steps: 1 }), place([x, IN - (IN + SKIN + 0.05) * Math.cos(a), (IN + SKIN + 0.05) * Math.sin(a)], [0, 0, 0]).multiply(place(null, new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(0, -Math.cos(a), Math.sin(a)))))]));
      const w = 5;
      const hazard = printed(view, { color: '#ffffff', roughness: 0.6, metalness: 0.2 }, 'skip:hazard', { w, h: 0.6, deep: 0.03, soft: 0.02, level: 0.5, finish: 'cast', px: 60, colour(c) {
        c.fillStyle = '#e9b21e'; c.fillRect(-w / 2, -0.3, w, 0.6);
        c.fillStyle = '#191a1e';
        for (let x = -w / 2 - 0.6; x < w / 2; x += 0.8) { c.beginPath(); c.moveTo(x, 0.3); c.lineTo(x + 0.6, -0.3); c.lineTo(x + 1, -0.3); c.lineTo(x + 0.4, 0.3); c.fill(); }
      } }, () => {});
      add(merge([...bands.map((x) => [gutter([[IN + SKIN, x - 0.26], [IN + SKIN + 0.06, x - 0.24], [IN + SKIN + 0.06, x + 0.24], [IN + SKIN, x + 0.26]], rim, 10)])]), hazard);
      add(merge(rivets), steel);
    } else {
      const knots = [];
      for (let x = x0 + 0.9; x < x1 - 0.8; x += 2.9) knots.push(x);
      const R = IN + SKIN;
      const line = [[R, x0], ...knots.flatMap((x) => [[R - 0.02, x - 0.4], [R + 0.05, x - 0.12], [R + 0.11, x - 0.04], [R + 0.01, x + 0.05], [R + 0.06, x + 0.14], [R, x + 0.35]]), [R, x1]];
      const g = merge([[gutter(line, rim, 22)]]);
      const { uv, position } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setY(i, (position.getX(i) - x0) / m.len);
      add(g, view.mat({ color: '#ffffff', roughness: 0.42, clearcoat: 0.25 }, { relief: cane(view, m.len, knots.map((x) => x - x0)) }));
      const flesh = view.mat({ color: '#ddcb8c', roughness: 0.75 }, { side: THREE.DoubleSide }, 'wood');
      add(merge([
        [gutter([[IN, x1], [IN, x0]], rim, 16, true)],
        [plate(tail, 0.2, { round: 0.04, steps: 1 }), place([x0, 0, 0], [0, Q, 0]).multiply(place(null, UP))],
        ...[-1, 1].map((k) => [rod([edge(IN + SKIN / 2, x0, k), edge(IN + SKIN / 2, x1, k)], SKIN / 2 + 0.01, { seg: 6 })]),
        [rod(Array.from({ length: 13 }, (_, i) => -half + (half * i) / 6).map((a) => v(x1, IN - (IN + SKIN / 2) * Math.cos(a), (IN + SKIN / 2) * Math.sin(a))), SKIN / 2 + 0.01, { seg: 6, smooth: true, per: 1 })],
      ]), flesh);
      // the rope that ties it to its axle
      add(merge([-0.36, -0.12, 0.12, 0.36].map((x) => [rod(Array.from({ length: 15 }, (_, i) => -half + (half * i) / 7).map((a) => v(x + 0.03 * Math.sin(a * 3), IN - (IN + SKIN + 0.09) * Math.cos(a), (IN + SKIN + 0.09) * Math.sin(a))), 0.12, { seg: 5, smooth: true, per: 1 })])), rope);
    }

    // ---- its tongue, hinged at the lip
    const hinge = new THREE.Group();
    const T = TIP.tongue;
    const slats = iron
      ? [[box(T, 0.12, 2 * IN, 0.04, 1), place([T / 2, -0.06, 0])], ...Array.from({ length: 6 }, (_, i) => [box(0.12, 0.08, 2 * IN - 0.4, 0.03, 1), place([0.5 + i * 0.62, 0.01, 0])])]
      : Array.from({ length: 9 }, (_, i) => [rod([v(0.05, -0.17, (i - 4) * 0.4), v(T - 0.1 - 0.12 * (i % 2), -0.17, (i - 4) * 0.4)], 0.2, { seg: 6 })]);
    add(merge(slats), iron ? view.mat({ color: '#6b7079', roughness: 0.45, metalness: 0.85 }, {}, 'brushed') : view.mat({ color: '#c8b468', roughness: 0.55 }, {}, 'wood'), hinge);
    grp.add(rock1, hinge);
    root.add(grp);

    // ---- what stands still: canes or rails to either side and round the tail, on stakes; the posts of the pivot; the stone
    const sides = blockSides(0, 0, -1, 0, -m.front, m.back + 0.3, HALF);
    const inward = HALF - RAIL;
    const round = [...bow(sides[1], 4), ...bow(sides[2], 3), ...bow(sides[3], 4)].map((p) => v(p.x, 0, -p.y * (inward / HALF)));
    for (const [y, w] of iron ? [[1.15, 0.16]] : [[0.62, 0.15], [1.35, 0.16]]) view.still(rod(round.map((p) => p.clone().setY(y)), w, { seg: 6, smooth: true, per: 2 }), iron ? steel : pole, at());
    const stakes = [m.front - 0.3, m.front * 0.55, x0 * 0.5, x0 - 0.05];
    for (const k of [-1, 1]) {
      for (const x of stakes) {
        view.still(turned([[0.24, 0], [0.2, 0.1, 0.04], [0.2, 1.62, 0.05], [0.12, 1.72, 0.04], [0, 1.72]], { seg: 8, steps: 1 }), pole, at([x, 0, k * inward]));
        if (!iron) view.still(new THREE.TorusGeometry(0.23, 0.07, 5, 10).rotateX(Q), rope, at([x, 1.36, k * inward], [0.3, 0, 0.3 * k]));
      }
      const tall = m.high + 0.75;
      view.still(turned([[0.36, 0], [0.27, 0.12, 0.05], [0.27, tall - 0.1, 0.06], [0.2, tall, 0.05], [0, tall]], { seg: 12, steps: 1 }), pole, at([0, 0, k * (inward - 0.02)]));
      view.still(disc(0.2, 0.34, 0.06, 0.2, { seg: 10, steps: 1 }), iron ? steel : rope, at([0, m.high + 0.35, k * (inward + 0.12) - 0.17], [Q, 0, 0]));
      if (iron) view.fasten('acorn', v(0, 0, 0).applyMatrix4(at([0, tall, k * (inward - 0.02)])), 0.2);
    }
    view.still(rod([v(0, 0, -inward), v(0, 0, inward)], 0.14, { seg: 8 }), iron ? steel : pole, at([0, m.high - 0.2, 0]));
    const bed = plate(outline([[x0 - 0.1, -1.8], [m.front - 0.6, -1.8], [m.front - 0.6, 1.8], [x0 - 0.1, 1.8]], 0.4), 0.03, { round: 0.01, steps: 1 });
    view.still(bed, iron ? black(view) : view.mat({ color: '#3d4a2c', roughness: 1 }, {}, 'stone'), at([0, 0.005, 0]), null, false);
    const stone = view.mat({ color: '#7d807c', roughness: 0.9 }, {}, 'stone');
    if (!iron) for (const [x, z, w, s] of [[x0 + 0.7, 0, 1.5, 3], [x0 + 0.4, 1.2, 0.9, 5], [x0 + 1.2, -1.15, 1, 8], [x1 - 0.6, 1.1, 1.1, 4], [x1 - 0.5, -1, 1.3, 6], [1, 0.9, 0.8, 9]]) view.still(rock(w, 0.42, w * 0.8, s, { detail: 2 }), stone, at([x, 0.1, z]));
    return { rock1, hinge, x1, a: NaN };
  },
  update(view, it, n) {
    if (n.a === it.a) return;
    n.a = it.a;
    n.rock1.rotation.z = it.a;
    const y = Math.max(0.05, it.m.high + n.x1 * Math.sin(it.a));
    n.hinge.position.set(n.x1 * Math.cos(it.a), y + 0.05, 0);
    n.hinge.rotation.z = -Math.asin(Math.min(1, y / TIP.tongue));
  },
};
