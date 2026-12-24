// Roto-target: a wheel with a number on every face and rubber on the edges between them, in a moulded housing with a steel
// apron, a printed hood and a window that shows one number.
// Built in its own frame: x points the way it looks, y up and z along the axle.
import * as THREE from 'three';
import { blockSides } from '../../core/elements/captives.js';
import { CHEEK, HIGH, NOSE } from '../../core/elements/rotos.js';
import { disc, merge, place, plate, rod, seenFrom } from '../detail.js';
import { emblem, label } from '../draw.js';
import { UP, black, frame, horseshoe, ink, printed, steel } from './captives.js';

const COLS = 2; // the numbers are drawn on one sheet, two in a row
const HOOD = 0.16; // how thick it is
const Y = new THREE.Vector3(0, 1, 0);

/** The faces: a number in a raised frame. They stand upright for the player, whichever way the wheel looks. */
function numbers(view, { faces, w, angle }, high) {
  const { palette: P, playfield } = view.skin;
  const quarter = Math.round((angle + Math.PI / 2) / (Math.PI / 2));
  const [tw, th] = quarter % 2 ? [high, w] : [w, high];
  const rows = Math.ceil(faces.length / COLS);
  const each = (c, fn) => faces.forEach((f, i) => {
    c.save();
    c.translate(((i % COLS) + 0.5 - COLS / 2) * w, (Math.floor(i / COLS) + 0.5 - rows / 2) * high);
    fn(i);
    c.lineWidth = 0.07;
    c.beginPath();
    c.roundRect(0.3 - w / 2, 0.34 - high / 2, w - 0.6, high - 0.68, 0.12);
    c.stroke();
    c.rotate((quarter * Math.PI) / 2);
    label(c, String(f), 0, 0, Math.min(2.1, th * 0.7), { font: playfield.font, fit: tw - 1.1 });
    c.restore();
  });
  return [`roto:${faces}:${w}:${quarter}:${P.accent}:${playfield.font}`, {
    w: COLS * w, h: rows * high, deep: 0.07, soft: 0.022, level: 0.35, hollow: 0.45, px: Math.min(80, 512 / Math.max(COLS * w, rows * high)),
    colour: (c) => each(c, (i) => {
      c.fillStyle = i % 2 ? P.accent : '#f6f0de';
      c.fillRect(-w / 2, -high / 2, w, high);
      c.fillStyle = c.strokeStyle = '#17171d';
    }),
  }, (c) => each(c, () => { c.fillStyle = c.strokeStyle = '#fff'; })];
}

/** What is moulded into the hood, seen from above: a frame, and in it the emblem between bars. */
function crest(view, w, h, ground) {
  const { accent2 } = view.skin.palette;
  const dark = ink(view);
  const marks = (c, line, fill) => {
    c.rotate(-Math.PI / 2); // upright for someone who stands in front of it
    c.lineWidth = 0.1;
    c.strokeStyle = line;
    c.beginPath();
    c.roundRect(0.42 - h / 2, -w / 2 + 0.7, h - 0.84, w - 1, 0.25);
    c.stroke();
    c.fillStyle = fill;
    emblem(c, view.emblem, 0, 0.55, 0.62);
    for (const k of [-1, 1]) for (let x = 0.98; x < h / 2 - 0.72; x += 0.26) { c.beginPath(); c.roundRect(k * x - 0.055, 0.05, 0.11, 1, 0.055); c.fill(); }
  };
  return view.relief(`rotoHood:${view.emblem}:${h}:${accent2}:${dark}:${ground}`, {
    w, h, deep: 0.07, soft: 0.025, level: 0.35, hollow: 0.5, px: 512 / Math.max(w, h),
    colour(c) { c.fillStyle = ground; c.fillRect(-w, -h, 2 * w, 2 * h); marks(c, accent2, dark); },
  }, (c) => marks(c, '#fff', '#fff'));
}

export default {
  build(view, it, root) {
    const M = view.skin.materials;
    const { angle, w, faces } = it.cfg;
    const { R, axis, low, step, front } = it.wheel;
    const { grp, at } = frame(view, it.def, angle);
    const v = (...p) => new THREE.Vector3(...p);
    const moulded = view.stock('plastic');

    // the wheel
    const high = 2 * R * Math.sin(step / 2);
    const paper = printed(view, { color: '#ffffff', roughness: 0.55, emissive: '#ffffff', emissiveIntensity: 0.12 }, ...numbers(view, it.cfg, high));
    const rows = Math.ceil(faces.length / COLS);
    const sheets = merge(faces.map((_, i) => {
      const s = new THREE.PlaneGeometry(w, high);
      const { uv } = s.attributes;
      for (let k = 0; k < 4; k++) uv.setXY(k, ((i % COLS) + uv.getX(k)) / COLS, 1 - (Math.floor(i / COLS) + 1 - uv.getY(k)) / rows);
      return [s.rotateY(Math.PI / 2).translate(R * Math.cos(step / 2), 0, 0).rotateZ(low + (i + 0.5) * step)];
    }));
    const bars = merge(faces.map((_, i) => [disc(NOSE, w, 0.06, NOSE, { seg: 12, steps: 1 }).rotateX(Math.PI / 2).translate(R, 0, -w / 2).rotateZ(low + i * step)]));
    const drum = new THREE.Group();
    drum.position.set(-front, axis, 0);
    drum.add(new THREE.Mesh(sheets, paper), new THREE.Mesh(bars, view.stock('rubber')));
    for (const o of drum.children) o.castShadow = o.receiveShadow = true;

    // the housing: a skirt as wide as what the ball meets, cheeks beside the wheel, a hood that leaves just one number to be
    // seen, and an apron that hides the one below it
    const bend = HIGH - axis;
    const from = low + step - 0.03;
    const arc = (r, a, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const q = a + ((b - a) * i) / n; return new THREE.Vector2(r * Math.cos(q) - front, axis + r * Math.sin(q)); });
    const foot = [[0.62, 0], [0.15, 0.7], [0.03, 1.1]]; // it stays under the belly of a ball that touches the face
    const cheek = new THREE.Shape([...[...foot, [-0.06, 1.7]].map((p) => new THREE.Vector2(...p)), ...arc(bend, 0.8, Math.PI), new THREE.Vector2(-front - bend, 0)]);
    const apron = new THREE.Shape([[0.3, 0], ...foot, [-0.06, 1.12], [0.05, 0.66]].map((p) => new THREE.Vector2(...p)));
    view.still(plate(horseshoe(blockSides(0, 0, -1, 0, 0, it.deep, w / 2 + CHEEK), w / 2 + 0.03, 0.3 - it.deep), 1.9, { round: 0.1, steps: 2 }), moulded, at());
    for (const z of [w / 2 + 0.04, -w / 2 - 0.32]) view.still(plate(cheek, 0.28, { round: 0.08, steps: 2 }), moulded, at([0, 0, z], UP));
    view.still(plate(apron, w + 0.1, { round: 0.02, steps: 1 }), steel(view), at([0, 0, -w / 2 - 0.05], UP));
    const hood = merge([[plate(new THREE.Shape([...arc(bend, from, Math.PI), ...arc(bend - HOOD, Math.PI, from)]), w + 0.24, { round: 0.07, steps: 2 }), place([0, 0, -w / 2 - 0.12], UP)]]);
    hood.computeBoundingBox();
    const { min, max } = hood.boundingBox;
    const art = crest(view, max.x - min.x, max.z - min.z, M.plastic.color);
    view.still(seenFrom(hood, 'top'), view.mat(art ? { ...M.plastic, color: '#ffffff' } : M.plastic, { relief: art }, 'plastic'), at());
    const [lip] = arc(bend - HOOD / 2, from, Math.PI); // a wire is set into the front edge of the hood
    view.still(rod([v(lip.x, lip.y, -w / 2), v(lip.x, lip.y, w / 2)], 0.09, { seg: 8 }), view.stock('rail', 'chrome'), at());
    // the wheel dips into a slot in the playfield
    view.still(new THREE.PlaneGeometry(it.deep, w + 0.1).rotateX(-Math.PI / 2), black(view), at([0.3 - it.deep / 2, 0.015, 0]), null, false);

    const hold = (kind, p, out, r) => view.fasten(kind, v(0, 0, 0).applyMatrix4(at(p)), r, new THREE.Quaternion().setFromUnitVectors(Y, v(...out).normalize().applyAxisAngle(Y, angle)));
    for (const k of [-1, 1]) {
      const q = 1.95; // round the back of the hood
      hold('screw', [-front + bend * Math.cos(q), axis + bend * Math.sin(q), k * (w / 2 - 0.35)], [Math.cos(q), Math.sin(q), 0], 0.2);
      hold('rivet', [0.4, 0.33, k * (w / 2 - 0.4)], [0.7, 0.47, 0], 0.13);
    }
    grp.add(drum);
    root.add(grp);
    return { drum, paper };
  },
  update(view, it, n) {
    n.drum.rotation.z = -it.a;
    const since = view.physics.time - it.stopT; // the new number blinks
    n.paper.emissiveIntensity = since < 0.6 && since % 0.2 < 0.1 ? 0.7 : 0.12;
  },
};
