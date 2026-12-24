// Vari-target: a moulded face on a steel arm that runs back along a slot, between two walls and under clear plastic on four
// posts. The bars beside the slot say what each notch pays and light up as far as the arm has been pushed; the teeth of a
// steel strip hold it there.
import * as THREE from 'three';
import { blockSides } from '../../core/elements/captives.js';
import { BEHIND, HIGH, MOUTH, SIDE, WALL } from '../../core/elements/varis.js';
import { merge, outline, place, plate, seenFrom, turned } from '../detail.js';
import { emblem, label } from '../draw.js';
import { AHEAD_OF, UP, bow, bullseye, flash, frame, horseshoe, printed, slab } from './captives.js';

const SLOT = 0.17; // half its width, between the teeth
const TOOTH = 0.14; // how far one reaches into it
const PAWL = 0.34; // where the arm comes up, behind the face: the teeth hold it there

/** The scale on the floor: a raised bar for each notch, from cool to hot, with its points sunk into it and an arrow on the other side of the slot. */
function scale(view, { notches, len }, w, deep) {
  const { palette: P, playfield } = view.skin;
  const dark = '#14141a';
  const gap = len / notches.length;
  const [from, to] = [new THREE.Color(P.accent), new THREE.Color(P.accent2)];
  const each = (c, fn) => notches.forEach((n, i) => { // each bar from its own middle, upright for someone who looks along the lane
    c.save();
    c.translate(MOUTH * -1 + (i + 0.5) * gap - deep / 2, 0);
    c.rotate(Math.PI / 2);
    fn(n, i);
    c.restore();
  });
  const bar = (c, k) => { c.beginPath(); c.roundRect(k < 0 ? 0.12 - w / 2 : 0.56, 0.06 - gap / 2, w / 2 - 0.68, gap - 0.12, 0.09); c.fill(); };
  const words = (c, n) => {
    label(c, n >= 10000 && n % 1000 === 0 ? n / 1000 + 'K' : String(n), -w / 4 - 0.22, 0, Math.min(0.92, gap * 0.8), { font: playfield.font, fit: w / 2 - 1 });
    c.beginPath();
    for (const [x, y] of [[-0.42, 0.26], [0, -0.3], [0.42, 0.26]]) c.lineTo(w / 4 + 0.22 + x, y * Math.min(1, gap));
    c.fill();
  };
  return [`vari:${notches}:${len}:${w}:${P.accent}:${P.accent2}:${playfield.font}`, {
    w: deep, h: w, deep: 0.1, soft: 0.025, level: 0, hollow: 0.6, px: Math.min(90, 512 / Math.max(w, deep)),
    colour(c) {
      c.fillStyle = dark;
      c.fillRect(-deep, -w, 2 * deep, 2 * w);
      each(c, (n, i) => {
        c.fillStyle = '#' + from.clone().lerp(to, notches.length > 1 ? i / (notches.length - 1) : 0).getHexString();
        for (const k of [-1, 1]) bar(c, k);
        c.fillStyle = dark;
        words(c, n);
      });
    },
  }, (c) => each(c, (n) => {
    c.fillStyle = '#fff';
    for (const k of [-1, 1]) bar(c, k);
    c.fillStyle = '#777';
    words(c, n);
  })];
}

/** The strip round the slot, with a tooth for every notch. The arm slides past their slope and cannot get back past their steep side. */
function rack({ notches, len }) {
  const gap = len / notches.length;
  const s = outline([[-0.2, -0.5], [len + 0.85, -0.5], [len + 0.85, 0.5], [-0.2, 0.5]], 0.18);
  const teeth = notches.flatMap((_, i) => [[PAWL + i * gap, SLOT + TOOTH], [PAWL + (i + 1) * gap - 0.02, SLOT]]);
  s.holes.push(outline([[0.1, -SLOT], [len + 0.66, -SLOT], [len + 0.66, SLOT + TOOTH], [PAWL + len, SLOT + TOOTH], ...teeth.reverse(), [0.1, SLOT + TOOTH]]));
  return s;
}

export default {
  build(view, it, root) {
    const { materials: M, palette: P } = view.skin;
    const { w, len, angle, notches } = it.cfg;
    const lane = w / 2 + SIDE;
    const end = len + BEHIND;
    const deep = end - MOUTH;
    const { grp, at } = frame(view, it.def, angle);
    const chrome = view.stock('rail', 'chrome');
    const steel = view.stock('rail');
    const sides = blockSides(0, 0, 1, 0, MOUTH, end, lane + WALL);

    // the walls, and on top of them the posts that carry the plastic
    view.still(plate(horseshoe(sides, lane, end - 0.35), 2.2, { round: 0.1, steps: 2 }), view.stock('wall'), at());
    for (const a of [MOUTH, end - 0.3]) for (const k of [1, -1]) {
      const z = k * (lane + WALL / 2);
      view.still(turned([[0.36, 0], [0.36, 0.08, 0.04], [WALL / 2, 0.16, 0.03], [WALL / 2, HIGH - 0.2], [0.3, HIGH - 0.16, 0.02], [0.3, HIGH - 0.11], [0, HIGH - 0.11]], { round: 0, seg: 14, steps: 1 }), chrome, at([a, 0, z]));
      view.fasten('screw', new THREE.Vector3().applyMatrix4(at([a, HIGH, z])), 0.24);
    }

    // the floor: the scale and the slot
    const [key, opts, paint] = scale(view, it.cfg, 2 * lane, deep);
    const floor = printed(view, { color: '#ffffff', roughness: 0.4 }, key, opts, paint);
    view.still(seenFrom(plate(outline([[MOUTH, -lane], [end, -lane], [end, lane], [MOUTH, lane]]), 0.03, { round: 0 }), 'top'), floor, at());
    view.still(plate(rack(it.cfg), 0.05, { round: 0.018, steps: 1, seg: 3 }), steel, at([0, 0.03, 0]));
    // the notches it has passed light up: the same picture once more, one piece for each, of which update() shows so many
    const glow = merge(notches.map((_, i) => [new THREE.PlaneGeometry(it.gap, 2 * lane), place([(i + 0.5) * it.gap, 0.04, 0], [-Math.PI / 2, 0, 0])]));
    const { uv, position } = glow.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) - MOUTH) / deep, 0.5 - position.getZ(i) / (2 * lane));
    const lit = new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ map: floor.map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));

    // the arm: a moulded face, riveted to a steel angle that comes up through the slot
    const face = view.mat({ ...M.target, emissiveIntensity: 0.4 * (M.target.emissiveIntensity ?? 0.5) }, { relief: bullseye(view, w, 2.6) }, 'target');
    const arm = new THREE.Group();
    const front = place([0, 0, 0], AHEAD_OF);
    arm.add(new THREE.Mesh(seenFrom(slab(w, 0.14, 2.74, 0.45, 0.28, { round: 0.1, steps: 2, seg: 5 }), 'front').applyMatrix4(front), face));
    arm.add(new THREE.Mesh(merge([
      [slab(Math.min(1.7, w - 0.5), 0.5, 2.5, 0.2, 0.08, { round: 0.02, steps: 1, seg: 3 }), place([0.28, 0, 0], AHEAD_OF)],
      [plate(outline([[0.34, -0.4], [0.62, -0.4], [0.62, 0.25], [0.84, 0.5], [0.52, 2.3], [0.34, 2.3]], 0.08), 2 * SLOT - 0.08, { round: 0.04, steps: 1, seg: 3 }), place([0, 0, 0.04 - SLOT], UP)],
      ...[-1, 1].map((k) => [turned([[0, 0], [0.13, 0], [0.1, 0.07, 0.05], [0, 0.09]], { seg: 10, steps: 1 }), place([0.36, 2.2, 0.45 * k], [0, 0, -Math.PI / 2])]),
    ]), steel));
    for (const o of arm.children) o.castShadow = o.receiveShadow = true;

    // clear plastic over it all, so that no ball hops over the arm: nothing of it shows but its shine. At its back a printed strip lies under it
    const top = new THREE.Shape(sides.flatMap((s) => bow(s, s === sides[0] ? 1 : 10)));
    const clear = view.mat({ color: '#000000', roughness: 0.06, opacity: 0.6, clearcoat: 1 }, { depthWrite: false, blending: THREE.AdditiveBlending });
    view.still(plate(top, 0.1, { round: 0.03, steps: 1 }), clear, at([0, HIGH - 0.1, 0]), null, false);
    const wide = 2 * (lane + WALL) - 0.1;
    const art = view.relief(`variStrip:${view.emblem}:${wide}:${P.accent2}:${P.bg2}`, {
      w: wide, h: 0.86, deep: 0.05, soft: 0.02, level: 0.35, hollow: 0.5, px: 512 / wide,
      colour(c) { c.fillStyle = P.bg2; c.fillRect(-wide, -1, 2 * wide, 2); c.fillStyle = P.accent2; strip(c, view.emblem, wide); },
    }, (c) => { c.fillStyle = '#fff'; strip(c, view.emblem, wide); });
    view.still(seenFrom(plate(outline([[-wide / 2, -0.43], [wide / 2, -0.43], [wide / 2, 0.43], [-wide / 2, 0.43]], 0.2), 0.07, { round: 0.02, steps: 1, seg: 3 }), 'top'), view.mat(art ? { ...M.plastic, color: '#ffffff' } : M.plastic, { relief: art }, 'plastic'), at([end - 0.5, HIGH - 0.18, 0], [0, -Math.PI / 2, 0]));

    grp.add(lit, arm);
    root.add(grp);
    return { arm, face, lit, glow: face.emissiveIntensity };
  },
  update(view, it, n) {
    const { time } = view.physics;
    n.arm.position.x = it.p;
    n.lit.visible = it.n > 0;
    n.lit.geometry.setDrawRange(0, 6 * it.n); // the front ones come first
    n.lit.material.opacity = it.rest < 0.5 ? 0.6 + 0.4 * Math.sin(time * 50) : 0.6;
    n.face.emissiveIntensity = n.glow + (it.v > 0 ? 1.2 : 0);
  },
};

/** The emblem between bars that get shorter towards the ends. */
function strip(c, name, wide) {
  emblem(c, name, 0, 0, 0.34);
  for (const k of [-1, 1]) for (let x = 0.62, h = 0.6; x < wide / 2 - 0.5; x += 0.24, h = Math.max(0.14, h - 0.05)) { c.beginPath(); c.roundRect(k * x - 0.05, -h / 2, 0.1, h, 0.05); c.fill(); }
}
