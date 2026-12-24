// Captive ball: a steel ball behind two pins, on a steel runway between moulded rails that wear a printed plastic, under a
// cage of two wires. Chevrons in the runway light up as far as the ball has run, and at its end stands a target.
// Built in the frame of the part: x along its track, y up, -z to the left of it.
import * as THREE from 'three';
import { AHEAD, BEHIND, HALF, HIGH, PIN, blockSides } from '../../core/elements/captives.js';
import { merge, outline, place, plate, rod, seenFrom, turned } from '../detail.js';
import { band, disk, emblem } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';

const RAIL = 2; // the height of the rails
const STEP = 1.5; // from one chevron to the next
const OVER = HIGH - 0.09; // the wires

// ---- also used by other parts ------------------------------------------------

export const UP = [Math.PI / 2, 0, 0]; // stands a plate on its edge, its top to +z
export const AHEAD_OF = [0, -Math.PI / 2, 0]; // turns what looks to +z to the front of the part, -x

/** Where a part stands: at(position, turn) is a place in its frame, grp an empty group there for what moves. */
export function frame(view, { x, y }, angle) {
  const m = place(view.P(x, y), [0, angle, 0]);
  const grp = new THREE.Group();
  m.decompose(grp.position, grp.quaternion, grp.scale);
  return { grp, at: (p, turn) => m.clone().multiply(place(p, turn)) };
}
/** The bowed side of a housing, as the physics has it, in points [x, y] as seen from above. */
export function bow(s, n = 10) {
  const a = Math.atan2(s.ay - s.cy, s.ax - s.cx);
  const turn = 2 * Math.asin(s.l / 2 / s.R);
  return Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(s.cx + s.R * Math.cos(a + (turn * i) / n), s.cy + s.R * Math.sin(a + (turn * i) / n)));
}
/** A housing that is open to the front, seen from above: walls up to the bowed sides, round a room `inner` wide to either side and `deep` long. */
export function horseshoe(sides, inner, deep) {
  const { ax, ay } = sides[0];
  const l = Math.sign(ay) * inner;
  return new THREE.Shape([...bow(sides[1]), ...bow(sides[2]), ...bow(sides[3]), ...[[ax, l], [deep, l], [deep, -l], [ax, -l]].map((p) => new THREE.Vector2(...p))]);
}
/** A plate w wide that stands on the playfield from height `from` to `to`, its face at z = 0 and looking to +z. */
export const slab = (w, from, to, r, thick, opts) => merge([[plate(outline([[-w / 2, from], [w / 2, from], [w / 2, to], [-w / 2, to]], r), thick, opts), place([0, 0, -thick], UP)]]);
/** Print and relief of a face w × h: a raised rim, and in it a ring round the machine's emblem and a bar or two beside it, in ink. */
export function bullseye(view, w, h) {
  const ink = view.skin.palette.bg2;
  const marks = (c) => {
    c.fillStyle = c.strokeStyle;
    const r = Math.min(0.92, h / 2 - 0.36);
    band(c, 0, 0, r - 0.14, r);
    emblem(c, view.emblem, 0, 0, r - 0.34);
    for (const k of [-1, 1]) for (let x = r + 0.22; x < w / 2 - 0.36; x += 0.27) { c.beginPath(); c.roundRect(k * x - 0.055, -0.75, 0.11, 1.5, 0.055); c.fill(); }
  };
  return view.relief(`bullseye:${view.emblem}:${w}:${h}:${ink}`, { w, h, deep: 0.12, soft: 0.03, level: 0.4, hollow: 0.6, px: 80, colour(c) { c.strokeStyle = ink; marks(c); } }, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 0.17;
    c.beginPath();
    c.roundRect(0.16 - w / 2, 0.16 - h / 2, w - 0.32, h - 0.32, 0.26);
    c.stroke();
    marks(c);
  });
}
/** A material with writing on it, drawn like a relief. The writing stays when surface detail is off, as a flat print. */
export function printed(view, spec, key, opts, paint) {
  const drawn = view.relief(key, opts, paint);
  if (drawn) return view.mat(spec, { relief: drawn });
  const { w, h, px, colour } = opts;
  const cv = document.createElement('canvas');
  [cv.width, cv.height] = [Math.round(w * px), Math.round(h * px)];
  const c = cv.getContext('2d');
  c.translate(cv.width / 2, cv.height / 2);
  c.scale(px, px);
  colour(c);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = view.anisotropy;
  if (opts.tiled) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const mat = view.mat(spec, { map, ...(spec.emissive ? { emissiveMap: map } : {}) });
  mat.userData.ownMap = true;
  return mat;
}
/** The colour to print with on the skin's plastic, which is light on most machines and dark on some. */
export function ink(view) {
  const { r, g, b } = new THREE.Color(view.skin.materials.plastic.color);
  return 0.2 * r + 0.7 * g + 0.1 * b > 0.15 ? view.skin.palette.bg2 : view.skin.palette.text;
}
/** Bare steel, for whole plates: on some skins the rails are tubes of light. */
export const steel = (view) => (view.dyn.steel ||= view.mat({ color: '#8b9099', roughness: 0.48, metalness: 1 }, {}, 'brushed'));
/** What you see in a gap or a hole. */
export const black = (view) => (view.dyn.black ||= new THREE.MeshBasicMaterial({ color: '#050507' }));
/** What a target's lamp gives, `since` seconds after a hit. */
export const flash = (since) => 2.5 * Math.max(0, 1 - since / 0.25);
/** How far something on a spring leans, so long after it was hit. */
export const rock = (since) => (since < 0.6 ? Math.exp(-since * 9) * Math.sin(since * 48) : 0);

// ---- the captive ball ----------------------------------------------------------

/** What is printed and moulded on the plastic: lines along its edges, and the emblem on either rail. `mid`: the middle of the drawing. */
function print(view, len, w, h, sides, mid) {
  const { accent2 } = view.skin.palette;
  const [ground, dark] = [view.skin.materials.plastic.color, ink(view)];
  const spot = [(sides[1].ax + sides[1].bx) / 2, 1.96]; // where a rail is widest
  const lines = (c, line, marks) => {
    c.translate(-mid, 0);
    for (const k of [-1, 1]) {
      c.lineWidth = 0.1;
      c.strokeStyle = line;
      c.fillStyle = marks;
      c.beginPath();
      bow(sides[k < 0 ? 1 : 3], 16).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, -p.y + 0.14 * Math.sign(p.y)));
      c.stroke();
      for (let x = spot[0] - 0.62; x > 0.2; x -= 0.34) for (const q of [x, 2 * spot[0] - x]) disk(c, q, k * 1.78, 0.07);
      c.save();
      c.translate(spot[0], k * spot[1]);
      c.rotate(Math.PI / 2); // upright for someone who looks along the track
      emblem(c, view.emblem, 0, 0, 0.27);
      c.restore();
    }
  };
  return view.relief(`captive:${view.emblem}:${len}:${accent2}:${dark}:${ground}`, {
    w, h, deep: 0.05, soft: 0.02, level: 0.3, hollow: 0.5, px: 512 / w,
    colour(c) { c.fillStyle = ground; c.fillRect(-w, -h, 2 * w, 2 * h); lines(c, accent2, dark); },
  }, (c) => lines(c, '#fff', '#fff'));
}

/** Ribs in an insert that point the way. */
const ribs = (view) => view.relief('chevron', { w: 2, deep: 0.16, soft: 0.04, level: 0.45, hollow: 0.7, worn: 0.6, finish: null, px: 96 }, (c) => {
  c.strokeStyle = '#fff';
  c.lineWidth = 0.09;
  for (let x = -2; x < 1.2; x += 0.24) { c.beginPath(); c.moveTo(x, 1); c.lineTo(x + 1, 0); c.lineTo(x, -1); c.stroke(); }
});

export default {
  build(view, it, root) {
    const M = view.skin.materials;
    const { len, angle } = it.cfg;
    const r = view.layout.ballRadius;
    const face = len + r; // of the target
    const back = face + BEHIND;
    const { grp, at } = frame(view, it.def, angle);
    const chrome = view.stock('rail', 'chrome');

    // the rails, and the plastic that is screwed on top of them
    view.still(plate(horseshoe(blockSides(0, 0, 1, 0, -AHEAD, back, HALF), r + 0.12, face + 0.32), RAIL, { round: 0.1, steps: 2 }), view.stock('bumperBody'), at());
    const edge = blockSides(0, 0, 1, 0, 0.02 - AHEAD, back - 0.05, HALF - 0.05);
    const cover = plate(horseshoe(edge, r + 0.17, face + 0.36), 0.14, { round: 0.05, steps: 1 });
    cover.computeBoundingBox();
    const { min, max } = cover.boundingBox;
    const [w, h] = [max.x - min.x, max.z - min.z];
    const art = print(view, len, w, h, edge, (min.x + max.x) / 2);
    view.still(seenFrom(cover, 'top'), view.mat(art ? { ...M.plastic, color: '#ffffff' } : M.plastic, { relief: art }, 'plastic'), at([0, RAIL + 0.01, 0]));
    for (const k of [-1, 1]) view.fasten('screw', new THREE.Vector3().applyMatrix4(at([face + 0.58, RAIL + 0.15, k * 1.62])), 0.17);

    // the pins, and a wire from each that runs over the ball to the back; a bar holds the two apart
    const gap = Math.sqrt((r + PIN) ** 2 - AHEAD ** 2);
    const v = (...p) => new THREE.Vector3(...p);
    for (const k of [-1, 1]) {
      view.still(turned([[0.53, 0], [0.53, 0.1, 0.05], [PIN, 0.2, 0.04], [PIN, 2.24], [0.28, 2.3], [0.28, 2.38], [PIN, 2.44], [PIN, 2.72, 0.2], [0, 2.9]], { round: 0.03, seg: 16, steps: 1 }), chrome, at([-AHEAD, 0, k * gap]));
      view.still(rod([v(-AHEAD, 2.56, k * gap), v(0.35, OVER, k * 0.85), v(face - 0.5, OVER, k * 0.85), v(face + 0.62, RAIL + 0.05, k * 0.85)], 0.09, { seg: 6, bend: 0.6 }), chrome, at());
    }
    view.still(rod([v(len / 2, OVER + 0.05, -0.85), v(len / 2, OVER + 0.05, 0.85)], 0.07, { seg: 6 }), chrome, at());

    // the runway, and the inserts in it
    view.still(plate(outline([[-0.9, -1.4], [face + 0.3, -1.4], [face + 0.3, 1.4], [-0.9, 1.4]], 0.5), 0.03, { round: 0.012, steps: 1, seg: 4 }), steel(view), at());
    const places = [];
    for (let x = 1.9; x < face - 1.2; x += STEP) places.push(at([x, 0.015, 0]));
    const chevron = seenFrom(plate(outline([[0, 0.95], [0.9, 0], [0, -0.95], [-0.6, -0.95], [0.3, 0], [-0.6, 0.95]], 0.08), 0.05, { round: 0.02, steps: 1, seg: 2 }), 'top', [2, 2]);
    const color = new THREE.Color(view.skin.palette.accent);
    const lights = lit(view, chevron, view.mat({ color, roughness: 0.25, clearcoat: 0.5 }, { relief: ribs(view) }), places, 'outgoingLight += glow * mix(0.35, 1.0, shade);');
    lights.receiveShadow = true;

    // the target rocks on a blade of spring steel
    const target = new THREE.Group();
    target.position.x = face;
    target.rotation.set(...AHEAD_OF, 'YXZ');
    const paint = view.mat({ ...M.target, emissiveIntensity: 0.4 * (M.target.emissiveIntensity ?? 0.5) }, { relief: bullseye(view, 2.6, 2.44) }, 'target');
    target.add(new THREE.Mesh(seenFrom(slab(2.6, 0.16, 2.6, 0.4, 0.22, { round: 0.08, steps: 2, seg: 5 }), 'front'), paint));
    target.add(new THREE.Mesh(merge([[slab(2.3, 0.02, 2.5, 0.3, 0.05, { round: 0.015, steps: 1, seg: 3 }), place([0, 0, -0.22])]]), chrome));

    // its own sphere: view.ballGeo() is made to be looked at from close by. It stands on the table and not in the housing's frame, because
    // the effects take all balls from view.ballMeshes and draw a streak of light behind a fast one
    const calm = view.mat({ ...M.ball, roughness: 0.09 }, { envMapIntensity: 1.7 }, 'chrome');
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), calm);
    grp.add(target);
    let spring = null;
    if (it.spring) { // a cone of wire, which folds up flat against the target
      const coil = Array.from({ length: 41 }, (_, i) => { const a = (i * Math.PI) / 4; const q = 1.05 - (0.5 * i) / 40; return v((-len * i) / 40, r + q * Math.sin(a), q * Math.cos(a)); });
      spring = new THREE.Mesh(rod(coil, 0.07, { seg: 4, bend: 0 }), chrome);
      spring.position.x = face;
      grp.add(spring);
    }
    grp.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    ball.castShadow = ball.receiveShadow = true;
    root.add(grp, ball, lights);
    return { ball, calm, stands: at(), target, paint, spring, lights, color, places, glow: paint.emissiveIntensity };
  },
  update(view, it, n) {
    const { physics } = view;
    const { len } = it.cfg;
    const r = view.layout.ballRadius;
    const s = Math.max(0, Math.min(len, it.s + it.v * physics.acc)); // like the other balls, drawn as far on as the clock is
    n.ball.position.set(s, r, 0).applyMatrix4(n.stands);
    n.ball.rotation.set(0, it.cfg.angle, -it.turn);
    // All balls mirror what the first one sees. As long as that is nothing yet, or the dark lane of the plunger, this one has a shine of its own
    const live = physics.balls.length > 0 && !physics.waiting;
    n.ball.material = live ? view.ballMat() : n.calm;
    if (live) view.ballMeshes.set(it.def.id, n.ball); // so that it does not see itself in its own mirror
    if (n.spring) n.spring.scale.x = Math.max(0.02, 1 - s / len);
    const since = physics.time - it.hitT;
    n.target.rotation.x = -0.16 * rock(since);
    n.paint.emissiveIntensity = n.glow + flash(since);
    for (let i = 0; i < n.places.length; i++) shine(n.lights, i, n.color, 2.4 * Math.max(Math.min(1, Math.max(0, (s - 1.3 - STEP * i) / 0.5)), 0.4 * flash(since)));
  },
};
