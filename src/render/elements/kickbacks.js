// Kickback: a steel hammer with a ribbed rubber face, in a slotted plate at the foot of a lane, and a lit arrow before it.
import * as THREE from 'three';
import { HEAD } from '../../core/elements/kickbacks.js';
import { HARDWARE, box, merge, outline, place, plate, seenFrom } from '../detail.js';
import { emblem, label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';

export const WHITE = new THREE.Color('#ffffff');
export const INK = '#0c0c12';

/** The black in slots and holes that only look deep. */
export function pit(view) {
  if (!view.stocks.has('pit')) view.stocks.set('pit', new THREE.MeshBasicMaterial({ color: '#050507', side: THREE.DoubleSide }));
  return view.stocks.get('pit');
}

/**
 * A material with a picture on it, moulded as well as printed: colour(c) and heights(c) draw it as for view.relief(), `size`
 * takes its options. With surface detail off the picture stays, so that what it says can still be read.
 */
export function printed(view, spec, key, size, colour, heights) {
  const relief = view.relief(key, { ...size, colour }, heights);
  if (relief) return view.mat(spec, { relief });
  const { w, h = w, px = 56 } = size;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px);
  cv.height = Math.round(h * px);
  const c = cv.getContext('2d');
  c.translate(cv.width / 2, cv.height / 2);
  c.scale(px, px);
  colour(c, w, h);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = view.anisotropy;
  const mat = view.mat(spec, { map });
  mat.userData.ownMap = true;
  return mat;
}
/** What the plastic of a sign is like. */
export const PLASTIC = { color: '#ffffff', roughness: 0.28, clearcoat: 0.5 };
/** A sign let into the playfield and lit from below, in the colours printed on it: shine(sign, 0, WHITE, how bright). Without that light it is dull. */
export function sign(view, geometry, material, at, turn = null) {
  const m = lit(view, geometry, material, [place(at, turn)], 'outgoingLight = 0.45 * outgoingLight + glow * sampledDiffuseColor.rgb;');
  m.receiveShadow = true;
  return m;
}
/** Letters of the machine's own font. */
export const font = (view) => ({ font: view.skin.playfield.font, weight: view.skin.playfield.fontWeight });
/** What to print on a colour so that it can be read from afar: black, or white on a deep red or violet. */
export function inkOn(colour) {
  const { r, g, b } = new THREE.Color(colour);
  return 0.21 * r + 0.72 * g + 0.07 * b > 0.35 ? INK : '#ffffff';
}

const FRONT = 0.1; // where the steel ends and the rubber begins
const NUT = 0.15;
const SINK = HEAD.tall + 1.35 * NUT - 0.05; // down, nothing of it stands above its plate

/** The plunger from above is a bar with round ends: the part of it before the line x = FRONT, or the part behind that. */
function slice(half, front) {
  const h = half - HEAD.half;
  const a = Math.acos(FRONT / HEAD.half);
  const s = new THREE.Shape();
  if (front) {
    s.absarc(0, -h, HEAD.half, -a, 0);
    s.absarc(0, h, HEAD.half, 0, a);
  } else {
    s.absarc(0, h, HEAD.half, a, Math.PI);
    s.absarc(0, -h, HEAD.half, Math.PI, 2 * Math.PI - a);
  }
  s.closePath();
  return s;
}

/** The back of the hammer, which is what the player sees: a hollow in the casting, the machine's emblem and two ribs. */
const back = (view, w, h) => view.relief(`hammer:${w}:${view.emblem}`, { w, h, deep: 0.16, soft: 0.045, level: 0.8, hollow: 0.55, worn: 0.5, finish: 'cast', px: Math.min(100, 512 / w) }, (c) => {
  c.fillStyle = '#000';
  c.beginPath();
  c.roundRect(0.42 - w / 2, 0.32 - h / 2, w - 0.84, h - 0.64, 0.2);
  c.fill();
  c.fillStyle = '#fff';
  emblem(c, view.emblem, 0, 0, Math.min(0.42, w * 0.2));
  if (w > 2) for (const x of [-1, 1]) c.fillRect(x * (w / 2 - 0.68) - 0.05, -h / 2 + 0.3, 0.1, h - 0.6);
});

/** The arrow and its name, w × h cm, pointing along +x. */
function arrow(view, w, h) {
  const { accent } = view.skin.palette;
  const neck = w / 2 - 1.5;
  const edge = [[-w / 2, -0.32 * h], [neck, -0.32 * h], [neck, -0.5 * h], [w / 2, 0], [neck, 0.5 * h], [neck, 0.32 * h], [-w / 2, 0.32 * h]];
  const word = (c) => label(c, 'KICKBACK', -0.62, 0, h * 0.4, { ...font(view), fit: w - 2 });
  const mat = printed(view, PLASTIC, `kickback:${h}:${accent}:${view.skin.playfield.font}`, { w, h, deep: 0.12, soft: 0.04, hollow: 0.5, worn: 0.4, finish: null, px: 76 }, (c) => {
    c.fillStyle = accent;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = inkOn(accent);
    word(c);
  }, (c) => {
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 0.1;
    c.beginPath();
    for (const [x, y] of edge) c.lineTo(x * 0.98, y * 0.93);
    c.closePath();
    c.stroke();
    for (const x of [neck + 0.1, neck + 0.4, neck + 0.7]) { // ribs that point the way
      c.beginPath();
      for (const y of [-0.3, 0, 0.3]) c.lineTo(x + (0.3 - Math.abs(y)) * 1.1, y * h);
      c.stroke();
    }
    word(c);
  });
  return [seenFrom(plate(outline(edge, 0.1), 0.05, { round: 0.02, steps: 1, seg: 3 }), 'top', [w, h]), mat];
}

export default {
  build(view, it, root) {
    const { w, angle } = it.cfg;
    const half = w / 2;
    const steel = view.stock('rail');
    const at = view.P(it.def.x, it.def.y);
    const turn = [0, angle, 0];
    const here = place(at, turn);
    const spot = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(here);

    // the plate in the floor of the lane, with the opening the plunger comes up through and the slots it runs in
    const long = HEAD.stroke + HEAD.half + 0.75;
    const legs = w < 2 ? [0] : [-half / 2, half / 2];
    const sole = outline([[-0.95, -half], [long, -half], [long, half], [-0.95, half]], 0.2);
    const well = HEAD.half + 0.07;
    const slots = legs.flatMap((y) => [[well, y - 0.2], [HEAD.stroke + 0.35, y - 0.2], [HEAD.stroke + 0.35, y + 0.2], [well, y + 0.2]]);
    sole.holes.push(outline([[-well, -half + 0.06], [well, -half + 0.06], ...slots, [well, half - 0.06], [-well, half - 0.06]], 0.08));
    view.still(plate(sole, 0.06, { round: 0.025, steps: 1, seg: 2 }), steel, at, turn);
    view.still(new THREE.PlaneGeometry(HEAD.stroke + 1, w - 0.1).rotateX(-Math.PI / 2).translate(HEAD.stroke / 2, 0.012, 0), pit(view), at, turn, false);
    const side = Math.max(half / 2, half - 0.55); // its edge may lie under the foot of the wall beside the lane, its screws must not
    for (const x of [-0.72, long - 0.26]) for (const z of [-side, side]) view.fasten('screw', spot(x, 0.05, z), 0.13);

    // the plunger. It is bolted together and stands on two legs that go down through the slots
    const head = new THREE.Group();
    const tall = HEAD.tall - 0.3;
    const cast = seenFrom(plate(slice(half, false), tall, { round: 0.1, steps: 2, seg: 5 }).rotateY(Math.PI / 2), 'front'); // from behind
    const iron = new THREE.Mesh(merge([
      [cast.rotateY(-Math.PI / 2), place([0, 0.3, 0])],
      ...legs.map((z) => [box(0.4, 2.2, 0.28, 0.04, 1), place([-0.12, -0.6, z])]),
      ...[-1, 1].map((k) => [HARDWARE.nut.shape(), place([-0.15, HEAD.tall, k * (half - 0.5)], null, NUT)]),
    ]), view.mat({ ...view.skin.materials.rail, roughness: 0.4 }, { relief: back(view, w, tall) }, 'brushed'));
    const face = new THREE.Mesh(merge([0, 1, 2].map((i) => [plate(slice(half - 0.04, true), 0.54, { round: 0.12, steps: 2, seg: 5 }), place([0, 0.36 + i * 0.52, 0])])), view.stock('rubber'));
    for (const m of [iron, face]) m.castShadow = m.receiveShadow = true;
    head.add(iron, face);
    const body = new THREE.Group();
    body.applyMatrix4(here);
    body.add(head);

    const wide = Math.min(2.5, w * 0.72); // leaning a little, it still lies clear of the rail beside the lane
    const lamp = sign(view, ...arrow(view, 6.6, wide), spot(9.8, 0.01, 0), turn); // there is room for a rollover between them
    root.add(body, lamp);
    return { head, lamp };
  },
  update(view, it, { head, lamp }, dt, t) {
    head.position.set(it.s, (it.up - 1) * SINK, 0);
    shine(lamp, 0, WHITE, it.until ? (Math.sin(t * 40) > 0 ? 1.4 : 0) : it.on ? 0.75 : 0); // it blinks for as long as it is live after the shot
  },
};
