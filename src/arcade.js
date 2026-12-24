// The arcade room: every machine stands in a row. Walk along it, step up to one, press Enter to play.
// Cabinets are dressed with the machine's own playfield and backglass art, straight from its zip.
//
// A dozen of them may stand here. What all cabinets have in common (steel, coin door, buttons, glass) is made once and drawn
// once for the whole row; a machine's own are only its painted wood, its playfield and its backglass. The number of lamps
// that shine does not grow either: the ones that belong to a machine come along with you.
// Sizes are in cm: x to the right, y up from the floor, z from the machines towards you.
import * as THREE from 'three';
import { recall } from './core/store.js';
import { catalog, loadMachine } from './machine/load.js';
import { paintPlayfield } from './skins/_paint.js';
import { drawBackbox } from './render/scoreboard.js';
import { box, merge, outline, place, plate, relief, rod, sweep, turned } from './render/detail.js';
import { band, disk, emblem, label, rays } from './render/draw.js';
import { TILE, pbrSet, texture } from './render/pbr.js';
import { addMachineFile, CAN_ADD, credit, machineUrl, TRUST_NOTE } from './ui.js';
import { byline } from './machine/machine.js';

const SPACING = 128; // between machines
const EYE = 162;
const WALL = -140; // the wall behind the machines
const DEPTH = 760; // from there to the wall behind you
const HIGH = 340; // the ceiling
const LAMPS = -106; // the first row of ceiling lamps hangs here, one over each machine; the others follow every SPACING

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) e.append(k);
  return e;
};
const sat = (x) => Math.max(0, Math.min(1, x));
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

function scoresFor(id) {
  const key = id === 'classic' ? 'pinball' : `pinball.${id}`;
  const list = recall(`${key}.scores`, []);
  if (Array.isArray(list) && list.length) return list;
  const high = +recall(`${key}.high`, 0) || 0; // from before there was a list
  return high ? [{ name: '---', score: high }] : [];
}

// ---- shapes ------------------------------------------------------------------

/** plate() and sweep() leave a drawing lying flat. This stands it up, facing you or turned to a side. */
const facing = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
const block = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** The corners of an outline as a path for sweep(). */
const path = (shape) => shape.getPoints(3).slice(0, -1).map((p) => vec(p.x, 0, -p.y));

/** Several pieces → one shape that brings its own colours: [[geometry, place, colour], ...] */
function tinted(pieces) {
  const tone = new THREE.Color();
  const color = [];
  for (const [g, , c] of pieces) {
    tone.set(c);
    for (let i = 0; i < g.attributes.position.count; i++) color.push(tone.r, tone.g, tone.b);
  }
  const g = merge(pieces);
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

/** One shape in many places, drawn at once. Single things go through it too: they then need no shader of their own, and the room opens sooner. */
const WHITE = new THREE.Color(1, 1, 1);
const DIM = new THREE.Color(0.65, 0.65, 0.65);
const HERE = new THREE.Matrix4();
function lot(g, mat, places = [HERE], colors = null) {
  const mesh = new THREE.InstancedMesh(g, mat, places.length);
  places.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colors ? colors[i] : WHITE); });
  mesh.receiveShadow = true;
  return mesh;
}

/** Lay parts of a sheet w × h cm over a shape. pick(n, p) says for a face that looks in direction n which part it shows: [[x, y, w, h], u, v]. */
function dress(g, w, h, pick) {
  const { position, normal, uv } = g.attributes;
  const p = vec();
  const n = vec();
  for (let i = 0; i < position.count; i += 3) {
    n.set(0, 0, 0);
    for (let k = 0; k < 3; k++) n.add(p.fromBufferAttribute(normal, i + k));
    n.normalize();
    for (let k = i; k < i + 3; k++) {
      const [[x, y, pw, ph], u = 0.5, v = 0.5] = pick(n, p.fromBufferAttribute(position, k));
      uv.setXY(k, (x + sat(u) * pw) / w, 1 - (y + (1 - sat(v)) * ph) / h);
    }
  }
  return g;
}

// ---- the cabinet: what they all have in common ---------------------------------

const TW = 66; // how wide a playfield is in a cabinet
const WIDE = TW + 8;
const LOW = 41; // the underside of the cabinet
const SHELF = 101; // where the backbox stands on it
const RIM = 83; // the side's upper edge at the front
const BOX = [80, 67.4, 22]; // the backbox
const GLASS = [75.4, 48.6]; // its picture
const SLOPE = new THREE.Matrix4().makeRotationX(0.115).setPosition(0, 86, 0); // the playfield's middle

// a machine's paint, all on one sheet: x, y, wide, high in cm (see artwork())
const SHEET = 1024 / 7;
const SIDE = [0, 0, 140, 62];
const FRONT = [0, 64, 74, 44];
const FLANK = [76, 64, 22, 68];
const PANEL = [0, 110, 74, 13];
const WOOD = [104, 68, 12, 12];
const BLACK = [124, 68, 12, 12];
// the black steel and plastic of all of them, on another
const IRON = [48, 32];
const DOOR = [0, 0, 32, 32];
const GRILLE = [32, 0, 16, 16];
const PLAIN = [38, 22, 4, 4];

/** The parts of a cabinet around a playfield `long` cm long, one shape per material. */
function cabinet(long) {
  const front = long / 2 + 4;
  const back = -front;
  const face = back + BOX[2] - 1; // of the backbox
  const D = front - back;
  const rim = (z) => RIM + (SHELF - RIM) * sat((front - z) / (front - face - 2));
  const wood = [];
  const steel = [];
  const iron = [];
  const trim = [];
  const paint = (g, m, pick) => wood.push([dress(g.applyMatrix4(m), SHEET, SHEET, pick)]);
  const black = (g, m, part) => iron.push([dress(g.applyMatrix4(m), ...IRON, (n, p) => (part && n.z > 0.5 ? part(p) : [PLAIN]))]);
  const round = { steps: 1, seg: 6 };

  const ring = turned([[1.3, 0], [2, 0], [2, 0.4], [1.3, 0.55]], { round: 0.15, seg: 18, steps: 1 });
  const knob = turned([[1.3, 0.2], [1.3, 1.1], [0, 1.2]], { round: 0.3, seg: 16, steps: 2 });
  const cone = turned([[6.4, 0], [6.4, 0.6], [5.7, 0.9], [5.4, 0.5], [0, 0.8]], { round: 0.2, seg: 24, steps: 1 }).toNonIndexed();
  for (const s of [1, -1]) {
    // a side, its picture the right way round on both; and its mouldings, between the legs and above them
    const on = (pts) => pts.map(([a, y]) => [s * (a - front), y]); // a: cm from the front
    const side = facing(s * (WIDE / 2 - 2.2), 0, 0, (s * Math.PI) / 2);
    paint(plate(outline(on([[0, LOW], [D, LOW], [D, SHELF], [D - BOX[2] - 1, SHELF], [0, RIM]]), 1), 2.2, { round: 0.5, steps: 2, seg: 3 }), side,
      (n, p) => (n.x * s > 0.5 ? [SIDE, s > 0 ? (front - p.z) / D : (p.z - back) / D, (p.y - LOW) / SIDE[3]] : [n.x * s < -0.5 ? BLACK : WOOD]));
    for (const run of [[[0, RIM - 3], [0, 62.5]], [[8, LOW], [D - 8, LOW]]]) {
      const way = on(run).map(([a, y]) => vec(a, 0, -y));
      trim.push([sweep([[-0.1, -0.3], [0.7, -0.3, 0.6], [0.7, 2.6, 0.6], [-0.1, 2.6]], s > 0 ? way : way.reverse(), { round: 0, steps: 2 }), side]);
    }
    // the steel rail that holds the glass, over the edge of the side
    const rail = [vec((s * WIDE) / 2, RIM, front - 1), vec((s * WIDE) / 2, SHELF, face + 1)];
    steel.push([sweep([[-3, 0], [-3, 0.6, 0.3], [0.6, 0.6, 0.6], [0.6, -2.8, 0.3], [0, -2.8], [0, 0]], s > 0 ? rail : rail.reverse(), { round: 0, steps: 2 })]);
    // flipper buttons
    const button = place([(s * WIDE) / 2, rim(front - 9) - 9, front - 9], [0, 0, (-s * Math.PI) / 2]);
    steel.push([ring.clone(), button]);
    trim.push([knob.clone(), button]);
    // speakers
    black(cone.clone(), facing(s * 28.5, SHELF + 9.2, face - 1.2),
      (p) => [GRILLE, (p.x - s * 28.5) / 16 + 0.5, (p.y - SHELF - 9.2) / 16 + 0.5]);
  }

  // the front, a little behind the edges of the sides
  paint(plate(outline(block(2.2 - WIDE / 2, LOW, WIDE / 2 - 2.2, RIM - 1)), 2, { round: 0.3, steps: 1 }), facing(0, 0, front - 2.4), (n, p) => (n.z > 0.5 ? [FRONT, p.x / WIDE + 0.5, (p.y - LOW) / FRONT[3]] : [WOOD]));
  steel.push([sweep([[-3, 0.9], [2.2, 0.5, 1.6], [3.4, -3.6, 0.3], [2.8, -3.6, 0.1], [2, -0.6, 0.6], [-3, 0.1]], [vec(-WIDE / 2 - 1.2, RIM, front), vec(WIDE / 2 + 1.2, RIM, front)], { round: 0.1, steps: 4 })]); // the lockdown bar
  const door = [0, 59.5, front - 0.4];
  const leaf = (p) => [DOOR, p.x / 32 + 0.5, (p.y - door[1]) / 32 + 0.5];
  black(plate(outline(block(-16, -15, 16, 15), 2), 1.3, { round: 0.5, steps: 2, seg: 3 }), facing(...door), leaf);
  black(plate(outline(block(-13, -12, 13, 12), 1), 0.8, { round: 0.3, steps: 1, seg: 3 }), facing(door[0], door[1], door[2] + 1.2), leaf);
  steel.push([turned([[1, 0], [1, 0.4], [0.5, 0.5], [0, 0.4]], { round: 0.1, ...round, seg: 12 }), facing(0, 58, front + 1.5)]); // its lock
  // the plunger, and the start button's ring
  steel.push([turned([[2.8, 0], [2.8, 0.7], [1.7, 1.3], [1.3, 3.6], [0.5, 3.7], [0.5, 9], [1.1, 9.2, 0.5], [1.9, 10.6, 0.7], [1.5, 12, 0.6], [0, 12.2]], { round: 0.15, seg: 14, steps: 1 }), facing(27, 71, front - 0.4)]);
  steel.push([turned([[1.6, 0.4], [1.7, 0.9], [2.4, 0.6], [2.4, 0]], { round: 0.2, seg: 18, steps: 1 }), facing(-27, 71, front - 0.4)]);

  // a leg at each corner: an angle of steel, wide at the top, with two bolts and a levelling foot
  const angle = new THREE.Shape();
  angle.moveTo(-6.5, -0.8).lineTo(-1.2, -0.8).quadraticCurveTo(0.8, -0.8, 0.8, 1.2).lineTo(0.8, 6.5).lineTo(0, 6.5).lineTo(0, 0).lineTo(-6.5, 0);
  const leg = plate(angle, 58, { round: 0.1, ...round });
  const { position: p, normal: q } = leg.attributes;
  for (let k = 0; k < p.count; k++) {
    const up = p.getY(k) / 58;
    p.setXYZ(k, p.getX(k) * (0.5 + 0.5 * up), p.getY(k), p.getZ(k) * (0.5 + 0.5 * up));
    if (Math.abs(q.getY(k)) < 0.1) q.setY(k, up - 0.45); // shaded as if it bulged a little: flat steel would mirror one colour from top to bottom
  }
  const foot = turned([[0, -4], [2.4, -4], [2.4, -3.4], [1.2, -2.8], [0.55, -2.4], [0.55, 1]], { round: 0.15, ...round, seg: 10 });
  const bolt = turned([[0.95, 0], [0.95, 0.35], [0, 0.85]], { round: 0.4, seg: 8, steps: 1 }).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(1, 0, 1).normalize()));
  for (const [i, [x, z]] of [[WIDE / 2, front], [WIDE / 2, back], [-WIDE / 2, back], [-WIDE / 2, front]].entries()) {
    const at = place([x, 4, z], [0, (i * Math.PI) / 2, 0]);
    steel.push([leg.clone(), at], [foot.clone(), at], ...[45, 53].map((y) => [bolt.clone(), at.clone().multiply(place([0.15, y, 0.15]))]));
  }

  // the backbox: a frame as deep as itself, in it the picture and below that the panel with the speakers
  const [bw, bh, bd] = BOX;
  const frame = outline(block(-bw / 2, 0, bw / 2, bh), 1.6);
  frame.holes.push(outline(block(-37, 3, 37, bh - 3), 1));
  paint(plate(frame, bd, { round: 0.7, steps: 2, seg: 3 }), facing(0, SHELF, face - bd), (n, p) => (Math.abs(n.x) > 0.7 && Math.abs(p.x) > 38 ? [FLANK, (n.x > 0 ? face - p.z : p.z - face + bd) / bd, (p.y - SHELF) / bh] : [n.z > 0.5 ? WOOD : BLACK]));
  paint(plate(outline(block(-37, 3, 37, 15.6)), 1, { round: 0.3, steps: 1 }), facing(0, SHELF, face - 2.2), (n, p) => (n.z > 0.5 ? [PANEL, p.x / 74 + 0.5, (p.y - SHELF - 3) / 12.6] : [BLACK]));
  steel.push([box(74, 0.9, 1, 0.3, 1), place([0, SHELF + 15.7, face - 1])]);
  trim.push([sweep([[-1, 0], [1, 0], [0.8, 0.8], [-0.8, 0.8]], path(outline(block(-bw / 2 + 1.5, 1.5, bw / 2 - 1.5, bh - 1.5), 2)), { round: 0.4, steps: 2, closed: true }), facing(0, SHELF, face - 0.1)]);
  // under the glass behind the playfield it is dark
  paint(new THREE.PlaneGeometry(WIDE - 4, 24).toNonIndexed(), place([0, SHELF - 11, back + 3]), () => [BLACK]);

  const pane = new THREE.PlaneGeometry(WIDE - 3, Math.hypot(front - face, SHELF - RIM)).rotateX(-Math.PI / 2 + Math.atan2(SHELF - RIM, front - face)).translate(0, (RIM + SHELF) / 2 + 0.2, (front + face) / 2);
  return {
    front, back, face,
    wood: merge(wood), steel: merge(steel), iron: merge(iron),
    trim: tinted(trim.map(([g, m]) => [g, m, '#ffffff'])),
    glass: merge([[pane], [new THREE.PlaneGeometry(...GLASS), place([0, SHELF + 40, face - 0.8])]]),
    // the lit coin slots and the start button
    lit: tinted([...[-5.5, 5.5].map((x) => [box(3, 3.4, 1, 0.3, 1), place([x, 64.5, front + 1.9]), '#ff2a2a']), [turned([[1.5, 0], [1.5, 0.9], [0, 1.2]], { round: 0.3, seg: 16, steps: 1 }), facing(-27, 71, front - 0.4), '#ffe9a0']]),
  };
}

/** The black sheet: coin door, speaker grille, and a plain corner. */
const ironwork = () => relief('arcade:iron', {
  w: IRON[0], h: IRON[1], px: 8, deep: 0.7, soft: 0.14, finish: null, worn: 0.6,
  colour(c) {
    c.fillStyle = '#17181e';
    c.fillRect(-24, -16, 48, 32);
    c.fillStyle = '#0a0a0d';
    c.fillRect(8, -16, 16, 16);
    c.fillStyle = '#8f959f';
    for (const x of [-13.5, -2.5]) { c.beginPath(); c.roundRect(x - 3.4, -9.6, 6.8, 11.4, 0.6); c.fill(); }
    c.fillStyle = '#c8202c';
    for (const x of [-13.5, -2.5]) label(c, '25¢', x, 0.3, 1.9, { font: 'Arial, sans-serif' });
  },
}, (c) => {
  const slab = (tone, x, y, w, h, r) => { c.fillStyle = tone; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); c.fill(); };
  slab('#444', -8, 0, 27, 25, 1.2); // the gap around the door
  slab('#777', -8, 0, 25.4, 23.4, 1);
  for (const x of [-13.5, -2.5]) {
    slab('#a5a5a5', x, -3.9, 6.8, 11.4, 0.6); // a coin slot in its plate
    slab('#000', x + 2.4, -5, 0.5, 4.4, 0.2);
    slab('#aaa', x, 7.4, 6.6, 6, 0.6); // and where the coins come back
    slab('#111', x, 7.6, 5, 4.2, 0.4);
  }
  c.fillStyle = '#eee';
  for (const [x, y] of [[-22.8, -13.8], [6.8, -13.8], [-22.8, 13.8], [6.8, 13.8]]) disk(c, x, y, 0.6);
  c.fillStyle = '#000';
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) if (Math.hypot(i + (j & 1) / 2, j * 0.87) < 5.7) disk(c, 16 + (i + (j & 1) / 2) * 0.9, -8 + j * 0.78, 0.3);
});

// ---- the cabinet: a machine's own ----------------------------------------------

/** The paint on the wood, in the machine's colours: its emblem, its name and stripes that run all around. */
function artwork(m) {
  const { palette: P, materials = {}, emblem: mark, backbox = {} } = m.skins[0];
  const wood = materials.cabinet?.color || '#3b2413';
  const font = backbox.font || 'Georgia, serif';
  const name = (m.manifest?.name || m.id).toUpperCase();
  const cv = el('canvas', { width: 1024, height: 1024 });
  const c = cv.getContext('2d');
  c.scale(1024 / SHEET, 1024 / SHEET);
  c.fillStyle = wood;
  c.fillRect(0, 0, SHEET, SHEET);
  const on = ([x, y, w, h], paint) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x + w / 2, y + h / 2);
    paint(w, h);
    c.restore();
  };
  const badge = (y, r) => {
    c.save();
    c.translate(0, y);
    c.fillStyle = P.bg1;
    c.globalAlpha = 0.5;
    rays(c, 16, r, r * 6, r * 0.34);
    c.globalAlpha = 1;
    c.fillStyle = wood;
    disk(c, 0, 0, r * 1.1);
    c.fillStyle = P.bg2;
    disk(c, 0, 0, r);
    c.fillStyle = P.accent;
    band(c, 0, 0, r * 0.9, r);
    emblem(c, mark, 0, 0, r * 0.62);
    c.restore();
  };
  /** Three stripes from x = a to b, slanting at their inner end. */
  const stripes = (y, a, b) => [P.accent, P.line, P.accent2 || P.accent].forEach((color, i) => {
    const s = Math.sign(a);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(a + s * i * 3.2, y + i * 5);
    c.lineTo(b, y + i * 5);
    c.lineTo(b, y + i * 5 + 3.4);
    c.lineTo(a + s * (i * 3.2 + 2.2), y + i * 5 + 3.4);
    c.fill();
  });
  on(SIDE, (w) => {
    badge(5, 15);
    for (const s of [-1, 1]) stripes(-5, s * 19, (s * w) / 2);
    c.fillStyle = P.text || '#fff';
    label(c, name, 0, 25.5, 7.5, { font, fit: w * 0.8 });
  });
  on(FRONT, (w) => {
    for (const s of [-1, 1]) {
      stripes(-14, s * 17.6, (s * w) / 2);
      c.fillStyle = P.accent;
      emblem(c, mark, s * 26.5, 10, 5);
    }
  });
  on(FLANK, (w, h) => {
    badge(-12, 8.4);
    stripes(12, -w / 2, w / 2);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(-w / 2, h / 2 - 6, w, 6);
  });
  on(PANEL, (w, h) => {
    c.fillStyle = '#08080c';
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = P.accent2 || P.accent;
    for (const y of [-4.6, 4.2]) c.fillRect(-19, y, 38, 0.4);
    c.fillStyle = P.accent;
    label(c, name, 0, 0, 5, { font, fit: 38 });
  });
  on(BLACK, (w, h) => { c.fillStyle = '#0b0b10'; c.fillRect(-w / 2, -h / 2, w, h); });
  return picture(cv);
}

function picture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** From a table's own centimetres to where its playfield lies in the cabinet. */
function onTable(L) {
  const k = TW / L.width;
  return SLOPE.clone().multiply(place([-TW / 2, -0.7, (L.length / 2) * k], null, k));
}

/** A shape that most machines have in common is made once, and copied for the others. */
const common = new Map();
const again = (key, make) => { if (!common.has(key)) common.set(key, make()); return common.get(key).clone(); };

/** What stands on a playfield, in simple shapes and the machine's colours: solid and clear pieces for tinted(). And where the bumper caps go. */
function furniture({ layout: L, skins: [{ materials = {}, palette: P }] }) {
  const table = onTable(L);
  const solid = [];
  const clear = [];
  const tone = (color) => new THREE.Color(color).multiplyScalar(0.55); // the lamps shine on it from close by
  const put = (g, name, at = place([0, 0, 0]), list = solid) => list.push([g, table.clone().multiply(at), tone(materials[name]?.color || P.line || '#ffffff')]);
  const simple = { round: 0.1, steps: 1, seg: 5 };
  const P3 = (x, y, h) => vec(x, h, -y);
  for (const w of L.walls) {
    if (w.mat === 'metal') put(rod(w.pts.map(([x, y]) => P3(x, y, 1.4)), 0.22, { seg: 5, bend: 0.6 }), 'rail');
    else if (!w.outer || w.pts.length > 2) put(sweep([[-0.3, 0], [0.3, 0], [0.3, 2.6], [-0.3, 2.6]], w.pts.filter((_, i, l) => i % 3 === 0 || i === l.length - 1).map(([x, y]) => P3(x, y, 0)), { round: 0.12, steps: 1 }), w.mat === 'plastic' ? 'plastic' : 'wall');
  }
  for (const s of L.slings) {
    put(plate(outline(s.tri, 0.8), 1, simple), 'rubber', place([0, 0.8, 0]));
    put(plate(outline(s.tri, 1), 0.3, simple), 'sling', place([0, 2.3, 0]));
  }
  for (const [list, name] of [[L.standups, 'target'], [L.drops, 'dropTarget']]) for (const { a, b } of list) {
    const wide = (Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.3).toFixed(1);
    put(again(`target ${wide}`, () => box(+wide, 2.4, 0.5, 0.15, 1)), name, place([(a[0] + b[0]) / 2, 1.2, -(a[1] + b[1]) / 2], [0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0]));
  }
  for (const r of L.ramps) {
    if (r.kind === 'tunnel') continue;
    const line = new THREE.CatmullRomCurve3(r.path.map(([x, y, h]) => P3(x, y, h)), false, 'centripetal');
    const w = (r.width || 4) / 2;
    put(sweep([[-w, 0], [w, 0], [w, 1.5], [w - 0.25, 1.5], [w - 0.25, 0.3], [0.25 - w, 0.3], [0.25 - w, 1.5], [-w, 1.5]], line.getSpacedPoints(24), { round: 0, steps: 1 }), 'ramp', undefined, clear);
  }
  for (const { len, rBase, rTip, x, y, dir, rest } of L.flippers) {
    const bat = (inset, high, round) => again(`bat ${[len, rBase, rTip, inset]}`, () => { // the hull of two circles
      const a = Math.acos((rBase - rTip) / len);
      const s = new THREE.Shape();
      s.absarc(len, 0, rTip - inset, -a, a, false);
      s.absarc(0, 0, rBase - inset, a, 2 * Math.PI - a, false);
      return plate(s, high, { ...simple, round });
    });
    const at = (h) => place([x, h, -y], [0, dir > 0 ? rest : Math.PI - rest, 0]);
    put(bat(0, 1.2, 0.1), 'flipperRubber', at(0.5));
    put(bat(0.25, 2, 0.2), 'flipper', at(0.2));
  }
  const caps = [];
  for (const { x, y, r } of L.bumpers) {
    put(again(`skirt ${r}`, () => turned([[r * 1.25, 0], [r * 1.25, 0.3], [r * 0.8, 0.45], [r * 0.75, 2]], { round: 0.1, seg: 18, steps: 1 })), 'bumperBody', place([x, 0, -y]));
    put(again(`ring ${r}`, () => turned([[r * 0.75, 2], [r * 1.05, 2.1], [r * 1.05, 2.6], [r * 0.7, 2.7]], { round: 0.1, seg: 18, steps: 1 })), 'bumperRing', place([x, 0, -y]));
    caps.push(table.clone().multiply(place([x, 2.65, -y], null, r)));
  }
  return { solid, clear, caps };
}

/** A playfield and the apron over its drain, which shows the same picture seen from above. */
function playfield(L) {
  const lane = L.laneX || L.width;
  const edge = [[0, 14], [20, 3], [lane - 20, 3], [lane, 14]];
  const g = merge([
    [new THREE.PlaneGeometry(L.width, L.length), place([L.width / 2, 0, -L.length / 2], [-Math.PI / 2, 0, 0])],
    [plate(outline([[0, 0], [lane, 0], ...edge.toReversed()], 0.4), 0.2, { round: 0.09, steps: 1, seg: 5 }), place([0, 2.8, 0])],
  ]);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L.width, -p.getZ(i) / L.length);
  return { edge, g: g.applyMatrix4(onTable(L)) };
}

/** Paint the apron into that picture: the machine's colours, its emblem, and the two cards that say what it is and how to play it. */
function paintApron(c, { layout: L, skins: [{ palette: P, emblem: mark, playfield: art = {} }], rules, id }, edge) {
  const lane = edge.at(-1)[0];
  const line = () => edge.forEach(([x, y]) => c.lineTo(x, -y));
  c.fillStyle = P.bg2 || '#101018';
  c.beginPath();
  c.moveTo(0, 0);
  line();
  c.lineTo(lane, 0);
  c.fill();
  c.strokeStyle = P.accent;
  c.lineWidth = 0.7;
  c.beginPath();
  line();
  c.stroke();
  c.fillStyle = P.accent;
  for (const x of [2.7, lane - 2.7]) emblem(c, mark, x, -9.2, 1.5);
  const font = art.font || 'Georgia, serif';
  const cards = [[(L.name || id).toUpperCase(), `1 to 4 players, ${rules?.game?.balls || 3} balls each`], ['HOW TO PLAY', ...(L.howTo || [])]];
  cards.forEach((lines, i) => {
    const x = i ? lane - 6.2 : 6.2;
    c.fillStyle = '#d9d0ba';
    c.fillRect(x - 5, -6.4, 10, 5.6);
    lines.forEach((text, k) => {
      c.fillStyle = k ? '#23201c' : '#7a1420';
      label(c, text, x, -5.5 + k * 0.95 + (k ? 0.25 : 0), k ? 0.6 : 1, { font, weight: k ? 600 : 900, fit: 9.2 });
    });
  });
}

// ---- the room ------------------------------------------------------------------

/** The carpet every arcade had: planets, squiggles and confetti that glow in the dark. 240 cm, then it repeats. */
function carpet() {
  const N = 1024;
  const cv = el('canvas', { width: N, height: N });
  const c = cv.getContext('2d');
  c.fillStyle = '#0a0819';
  c.fillRect(0, 0, N, N);
  let seed = 12345;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const colors = ['#c22a76', '#1c9d93', '#bd952a', '#5a41c9', '#bf551f', '#3570be'];
  const shapes = [
    (a, b) => { // a planet
      c.fillStyle = a; disk(c, 0, 0, 34);
      c.strokeStyle = b; c.lineWidth = 8;
      c.beginPath(); c.ellipse(0, 0, 58, 15, 0, 0.35, Math.PI - 0.35); c.stroke();
      c.beginPath(); c.moveTo(-26, -16); c.quadraticCurveTo(0, -8, 27, -16); c.stroke();
    },
    (a) => { c.strokeStyle = a; c.lineWidth = 11; c.beginPath(); c.moveTo(-62, 0); for (let i = 0; i < 4; i++) c.quadraticCurveTo(-46.5 + i * 31, i % 2 ? 34 : -34, -31 + i * 31, 0); c.stroke(); },
    (a, b) => { c.lineWidth = 9; for (const [color, k] of [[a, 1], [b, 0.42]]) { c.strokeStyle = color; c.beginPath(); c.moveTo(0, -46 * k); c.lineTo(42 * k, 30 * k); c.lineTo(-42 * k, 30 * k); c.closePath(); c.stroke(); } },
    (a) => { c.strokeStyle = a; c.lineWidth = 9; c.beginPath(); for (let t = 0; t < 14; t += 0.3) c.lineTo(3.2 * t * Math.cos(t), 3.2 * t * Math.sin(t)); c.stroke(); },
    (a, b) => { c.fillStyle = b; emblem(c, 'star', 5, 6, 40); c.fillStyle = a; emblem(c, 'star', 0, 0, 40); },
    (a, b) => { c.lineWidth = 10; [a, b].forEach((color, i) => { c.strokeStyle = color; c.beginPath(); for (let x = -50; x <= 50; x += 20) c.lineTo(x, (((x + 50) / 20) % 2 ? 14 : -14) + i * 24 - 12); c.stroke(); }); },
  ];
  /** Draw something at x, y, and again where it would hang over an edge, so that the carpet has no seams. */
  const strew = (x, y, turn, draw) => {
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      if (Math.abs(x + dx - N / 2) > N / 2 + 70 || Math.abs(y + dy - N / 2) > N / 2 + 70) continue;
      c.save();
      c.translate(x + dx, y + dy);
      c.rotate(turn);
      draw();
      c.restore();
    }
  };
  const cells = 10;
  for (let i = 0; i < 520; i++) {
    const color = colors[Math.floor(r() * colors.length)];
    const round = r() > 0.5;
    strew(r() * N, r() * N, r() * 6, () => { c.fillStyle = color; if (round) disk(c, 0, 0, 3.6); else c.fillRect(-6, -2, 12, 4); });
  }
  for (let i = 0; i < cells * cells; i++) {
    const [x, y] = [(i % cells) + 0.25 + 0.5 * r(), Math.floor(i / cells) + 0.25 + 0.5 * r()];
    const n = Math.floor(r() * colors.length);
    const draw = shapes[(i * 5 + Math.floor(i / cells) * 2) % shapes.length];
    strew((x * N) / cells, (y * N) / cells, r() * 6, () => { c.scale(0.72, 0.72); draw(colors[n], colors[(n + 1 + (i % 4)) % colors.length]); });
  }
  // every tuft of yarn catches the light a little differently
  const yarn = el('canvas', { width: 256, height: 256 });
  const tufts = new ImageData(256, 256);
  new Uint32Array(tufts.data.buffer).forEach((_, i, px) => { px[i] = 0xff000000 | (Math.floor(115 + 140 * r()) * 0x010101); });
  yarn.getContext('2d').putImageData(tufts, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = c.createPattern(yarn, 'repeat');
  c.fillRect(0, 0, N, N);
  const t = picture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(TILE / 240);
  return t;
}

/** A soft round spot, white and see-through towards its rim. */
function spot() {
  const cv = el('canvas', { width: 128, height: 128 });
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(0.5 + 0.5 * Math.cos((i / 8) * Math.PI)).toFixed(3)})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return picture(cv);
}

// the sign on the wall, as glass tubes: how wide a letter is, then its strokes as [bend, points], all for a height of 1
const LETTERS = {
  A: [0.78, [0.06, [[0, 0], [0.39, 1], [0.78, 0]]], [0, [[0.15, 0.34], [0.63, 0.34]]]],
  R: [0.72, [0, [[0, 0], [0, 1]]], [0.27, [[0, 1], [0.7, 1], [0.7, 0.46], [0, 0.46]]], [0, [[0.34, 0.46], [0.72, 0]]]],
  C: [0.74, [0.34, [[0.74, 0.7], [0.74, 1], [0, 1], [0, 0], [0.74, 0], [0.74, 0.3]]]],
  D: [0.74, [0, [[0, 0], [0, 1]]], [0.4, [[0, 1], [0.74, 1], [0.74, 0], [0, 0]]]],
  E: [0.62, [0.05, [[0.62, 1], [0, 1], [0, 0], [0.62, 0]]], [0, [[0, 0.52], [0.5, 0.52]]]],
};
/** A word in neon, its middle at 0, 0, `size` cm high → { tubes: pieces for tinted(), halo: a picture w × h of the light around them } */
function neon(word, size, color, w, h) {
  const gap = 0.3;
  let x = -[...word].reduce((sum, l) => sum + LETTERS[l][0] + gap, -gap) / 2;
  const cv = el('canvas', { width: 1024, height: Math.round((1024 * h) / w) });
  const c = cv.getContext('2d');
  c.translate(cv.width / 2, cv.height / 2);
  const px = (1024 / w) * size;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = c.shadowColor = color;
  const tubes = [];
  const bright = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.65).multiplyScalar(1.7);
  const lines = [];
  for (const l of word) {
    const [wide, ...strokes] = LETTERS[l];
    for (const [bend, pts] of strokes) {
      const at = pts.map(([a, b]) => [x + a, b - 0.5]);
      tubes.push([rod(at.map(([a, b]) => vec(a * size, b * size, 0)), 1.15, { seg: 8, bend: bend * size || 1 }), null, bright]);
      lines.push([bend * px, at.map(([a, b]) => [a * px, -b * px])]);
    }
    x += wide + gap;
  }
  for (const [blur, wide, alpha] of [[70, 12, 0.5], [34, 9, 0.6], [14, 7, 0.9]]) {
    c.shadowBlur = blur;
    c.lineWidth = wide;
    c.globalAlpha = alpha;
    for (const [bend, pts] of lines) {
      c.beginPath();
      c.moveTo(...pts[0]);
      for (let i = 1; i < pts.length - 1; i++) c.arcTo(...pts[i], ...pts[i + 1], Math.min(bend, ...[i - 1, i + 1].map((k) => 0.49 * Math.hypot(pts[k][0] - pts[i][0], pts[k][1] - pts[i][1])))); // as rod() does
      c.lineTo(...pts.at(-1));
      c.stroke();
    }
  }
  return { tubes, halo: picture(cv) };
}

/** What steel and glass mirror: a dark room with neon, lamps, and the colours of other machines behind you. */
function surroundings(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#15112a');
  const show = (color, k, size, ...at) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }));
    m.position.set(...at);
    s.add(m);
  };
  show('#ff3d9a', 40, [44, 0.16, 0.16], 0, 8, -13);
  show('#2ee6d6', 40, [44, 0.16, 0.16], 0, 7.2, -13);
  for (const x of [-15, -5, 5, 15]) for (const z of [-4, 6, 16]) show('#ffe6c8', 26, [1.7, 0.2, 1.7], x, 14, z);
  for (const [i, color] of ['#ffb84a', '#7c5cff', '#2ee6d6', '#ff4d6d', '#b6ff5a'].entries()) show(color, 1.6, [4.4, 6, 0.4], (i - 2) * 7, 1.5, 20);
  show('#453d58', 1, [80, 0.2, 80], 0, -9, 0);
  show('#8f8c94', 1.3, [90, 5, 0.4], 0, 1, 26);
  show('#3a3644', 1, [90, 16, 0.4], 0, 11.5, 26);
  for (const x of [-24, 24]) show('#ffffff', 3, [0.4, 16, 3], x, 2, 12);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s).texture;
  pm.dispose();
  s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

function board() {
  const c = el('canvas', { width: 512, height: 512 });
  const g = c.getContext('2d');
  g.fillStyle = '#0c0c18';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#2ee6d6';
  g.lineWidth = 10;
  g.setLineDash([26, 16]);
  g.strokeRect(24, 24, 464, 464);
  g.fillStyle = '#2ee6d6';
  g.textAlign = 'center';
  g.font = '900 220px system-ui, sans-serif';
  g.fillText('+', 256, 250);
  g.font = '800 44px system-ui, sans-serif';
  g.fillText('YOUR MACHINE', 256, 340);
  g.font = '600 30px system-ui, sans-serif';
  g.fillStyle = '#cfeff0';
  g.fillText('drop a .pinball.zip here', 256, 394);
  return picture(c);
}

/** Floor, walls, ceiling and their lamps, `width` cm from side to side, around a row of machines that begins at x0. */
function room(scene, M, width, x0) {
  const middle = WALL + DEPTH / 2;
  const sheet = (w, h, m, unit = TILE) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / unit, (uv.getY(i) * h) / unit);
    return [g, m];
  };
  /** Light painted on: a picture w × h from at(u, v) → [red, green, blue], for the material ... */
  const light = (w, h, at) => {
    const bytes = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) bytes.set([...at((i % w) / w, Math.floor(i / w) / h).map((x) => 255 * sat(x) ** (1 / 2.2)), 255], i * 4);
    const t = texture(bytes, w, h, { srgb: true });
    t.channel = 1;
    return t;
  };
  /** ... and where in it each corner of the shape is. */
  const lay = (g, where) => {
    const p = g.attributes.position;
    g.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => where(p.getX(i), p.getY(i), p.getZ(i), i)).flat(), 2));
    return g;
  };

  // the floor, with a pool of light under each lamp
  const pools = light(64, 64, (u, v) => {
    const k = 0.5 * sat(1 - 2.1 * Math.hypot(u - 0.5, v - 0.5)) ** 1.6;
    return [0.05 + k, 0.04 + 0.86 * k, 0.12 + 0.68 * k];
  });
  const under = (x, _y, z) => [(x - x0) / SPACING + 0.5, (z - LAMPS) / SPACING + 0.5];
  const floor = lay(merge([sheet(width, DEPTH, place([0, 0, middle], [-Math.PI / 2, 0, 0]))]), under);
  const ground = new THREE.Mesh(floor, new THREE.MeshLambertMaterial({ color: new THREE.Color(1.8, 1.8, 1.8), map: carpet(), normalMap: pbrSet('rubber', 256, 8, 3).normalMap, lightMap: pools, lightMapIntensity: 3 }));

  // brick walls, washed by the lamps and by the two neon tubes that run around them
  const bricks = lay(merge([
    sheet(width, HIGH, place([0, HIGH / 2, WALL])),
    ...[-1, 1].map((s) => sheet(DEPTH, HIGH, place([(s * width) / 2, HIGH / 2, middle], [0, (-s * Math.PI) / 2, 0]))),
  ]), (x, y, z, i) => [(i < 4 ? x - x0 : z - LAMPS) / SPACING + 0.5, y / HIGH]);
  const TUBES = [[262, '#ff3d9a'], [249, '#2ee6d6']].map(([y, c]) => [y, new THREE.Color(c)]);
  const wash = light(64, 256, (u, v) => {
    const y = v * HIGH;
    const out = [0, 0, 0];
    for (const [h, c] of TUBES) { const k = 0.7 / (1 + (y - h) ** 2 / 700); out[0] += c.r * k; out[1] += c.g * k; out[2] += c.b * k; }
    const [dx, dy, dz] = [(u - 0.5) * SPACING, HIGH - y, LAMPS - WALL]; // and the cone of light of the lamp in front of it
    const far = Math.hypot(dx, dy, dz);
    const k = ((dy / far) ** 9 * dz * 14000) / far ** 3;
    return [out[0] + k, out[1] + 0.82 * k, out[2] + 0.6 * k];
  });
  const { map, normalMap } = pbrSet('brick', 512, 8, 15);
  const wall = new THREE.Mesh(bricks, new THREE.MeshLambertMaterial({ color: '#75679f', map, normalMap, lightMap: wash, lightMapIntensity: 7 }));
  ground.receiveShadow = wall.receiveShadow = true;

  // the ceiling: tiles in a grid, with a round lamp in every other one that shines on it a little
  const tile = SPACING / 2;
  const top = lay(merge([sheet(width, DEPTH, place([0, HIGH, middle], [Math.PI / 2, 0, 0]), tile)]), under);
  const p = top.attributes.position;
  for (let i = 0; i < p.count; i++) top.attributes.uv.setXY(i, (p.getX(i) - x0) / tile + 0.5, (p.getZ(i) - LAMPS) / tile + 0.5);
  const tiles = relief('arcade:ceiling', { w: tile, px: 4, deep: 1.4, soft: 0.5, level: 0.45, finish: null, tiled: true, colour(c) { c.fillStyle = '#4a4660'; c.fillRect(-tile / 2, -tile / 2, tile, tile); } }, (c) => {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * tile;
    c.fillStyle = '#4c4c4c';
    for (let i = 0; i < 260; i++) disk(c, r(), r(), 0.5);
    c.fillStyle = '#fff';
    for (const s of [-1, 1]) { c.fillRect(-tile / 2, (s * tile) / 2 - 1.3, tile, 2.6); c.fillRect((s * tile) / 2 - 1.3, -tile / 2, 2.6, tile); }
  });
  const lamps = [];
  for (let x = x0 - SPACING * Math.floor((width / 2 + x0) / SPACING); x < width / 2; x += SPACING) for (let z = LAMPS; z < WALL + DEPTH; z += SPACING) lamps.push(new THREE.Matrix4().makeRotationX(Math.PI).setPosition(x, HIGH, z));
  const bulb = tinted([[new THREE.CircleGeometry(12.8, 20).rotateX(-Math.PI / 2).translate(0, 0.7, 0), null, '#ffb978']]);
  bulb.attributes.color.setXYZ(0, 2.6, 2, 1.3); // brightest in the middle, where the filament is
  scene.add(
    ground, wall,
    new THREE.Mesh(top, new THREE.MeshLambertMaterial({ map: tiles.map, normalMap: tiles.normalMap, lightMap: pools, lightMapIntensity: 2 })),
    lot(turned([[12.5, 0.4], [13.4, 1.6], [16, 1.2], [16.4, 0]], { round: 0.5, seg: 20, steps: 1 }), M.steel, lamps),
    lot(bulb, M.glow, lamps),
  );

  // along the walls: a skirting board, and the tubes in their clips
  const around = (y, off = 0) => [vec(off - width / 2, y, WALL + DEPTH), vec(off - width / 2, y, WALL + off), vec(width / 2 - off, y, WALL + off), vec(width / 2 - off, y, WALL + DEPTH)];
  const solid = [
    [sweep([[0, 0], [2.4, 0], [2.4, 11], [1.2, 13, 0.6], [0, 13.5]], around(0), { round: 0.4, steps: 2 }), null, '#120e22'],
  ];
  const lit = [];
  for (const [y, color] of TUBES) {
    lit.push([rod(around(y, 4), 1.25, { seg: 8, bend: 14 }), null, color.clone().multiplyScalar(1.6)]);
    for (let x = 48 - width / 2; x < width / 2; x += 96) solid.push([box(1.6, 4.4, 3.4, 0.5, 1), place([x, y, WALL + 3.6]), '#0c0a14']);
  }
  return { solid, lit };
}

/** A machine's own things in the room: its painted wood, its playfield and its backglass. */
function dressUp(m, shape) {
  const skin = m.skins[0];
  const { width: w, length: l } = m.layout;
  const { normalMap, roughnessMap } = pbrSet('wood', 512, 8, (2 * TILE) / SHEET); // its grain shows through the paint
  const wood = lot(shape.wood, new THREE.MeshStandardMaterial({ map: artwork(m), normalMap, roughnessMap, roughness: 0.75 }));
  const PX = 12; // for each cm of the real table
  const pc = el('canvas', { width: w * PX, height: l * PX });
  const c = pc.getContext('2d');
  paintPlayfield(c, skin, m.layout, PX);
  const { g, edge } = playfield(m.layout);
  c.setTransform(PX, 0, 0, PX, 0, l * PX);
  paintApron(c, m, edge);
  // unlit: the art is the light source here, like a lit playfield in a dark room
  const field = lot(g, new THREE.MeshBasicMaterial({ map: picture(pc) }));
  wood.castShadow = field.castShadow = true;
  const bc = el('canvas', { width: 1024, height: 660 });
  const bt = picture(bc);
  const screen = lot(new THREE.PlaneGeometry(...GLASS), new THREE.MeshBasicMaterial({ map: bt }), [place([0, SHELF + 40, shape.face - 1.5])]);
  const group = new THREE.Group();
  group.add(wood, field, screen);

  const scores = scoresFor(m.id);
  const game = { t: 0, state: { score: 0, ball: 0, balls: m.rules?.game?.balls || 3, mode: 'attract', bonusMult: 1, high: scores[0]?.score || 0 }, display: { current: () => '' }, story: null, entry: null, scores };
  const phase = Math.random() * 10;
  const repaint = (t) => {
    game.t = t + phase;
    drawBackbox(bc.getContext('2d'), 1024, 660, { skin, game, t: t + phase, getImage: m.image });
    bt.needsUpdate = true;
  };
  repaint(0);
  return { group, phase, repaint, best: scores[0], glow: field.material.color };
}

/** The stand for a machine of your own: pieces for tinted(), and its board. */
function kiosk(x) {
  const at = (...p) => place([x + p[0], p[1], p[2] - 40]);
  const pieces = [
    [turned([[0, 0], [24, 0], [24, 1.4], [6, 3.6], [3.4, 6], [3.4, 112], [0, 112]], { round: 0.8, seg: 32, steps: 2 }), at(0, 0, 0), '#1a1a2a'],
    [box(75, 75, 5, 2, 3), at(0, 140, 2.6), '#101020'],
    [sweep([[-1.2, 0], [1.2, 0], [0.9, 1], [-0.9, 1]], path(outline(block(-36, -36, 36, 36), 2.5)), { round: 0.45, steps: 2, closed: true }), facing(x, 140, -35), '#1c9187'],
  ];
  const sign = lot(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: board() }), [place([x, 140, -34.7])]);
  return { pieces, sign };
}

// ---- walking around it -----------------------------------------------------------

export async function startArcade() {
  document.body.classList.add('arcade');
  document.title = 'The Arcade · Pinball 3D';
  const stage = document.getElementById('stage');
  const uiEl = document.getElementById('arcade-ui');
  const status = el('div', { className: 'arcade-status', textContent: 'Switching the machines on…' });
  uiEl.append(status);

  const broken = [];
  /** One machine that is broken does not keep the others from standing here: it is named on the card. */
  const trouble = (info, e) => {
    console.error(`[arcade] ${info.id} would not load`, e);
    broken.push([info.name || info.id, e]);
    return null;
  };
  const loaded = (await Promise.all((await catalog()).map((info) => loadMachine(info.id).then((m) => ({ info, m })).catch((e) => trouble(info, e))))).filter(Boolean);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // nobody moves but you: shadows are drawn once
  renderer.shadowMap.needsUpdate = true;
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05040c');
  scene.fog = new THREE.Fog('#05040c', 500, 1500);
  const mirrored = (scene.environment = surroundings(renderer));
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(58, 1, 5, 3000);

  const shapes = new Map(); // cabinets of one length share everything but their paint
  const machines = loaded.map(({ info, m }) => {
    try {
      const long = (TW * m.layout.length) / m.layout.width;
      if (!shapes.has(long)) shapes.set(long, cabinet(long));
      const shape = shapes.get(long);
      return Object.assign(dressUp(m, shape), { id: m.id, info: { ...info, ...m.manifest }, m, shape, accent: new THREE.Color(m.skins[0].palette.accent), things: furniture(m) });
    } catch (e) {
      return trouble(info, e);
    }
  }).filter(Boolean);
  const stand = { id: '+', info: { name: 'Add a machine', description: 'Load a .pinball.zip: a whole table (layout, physics, art, rules, plugins) in one file.', theme: 'yours' }, accent: new THREE.Color('#2ee6d6'), add: true };
  const spots = [...machines, ...(CAN_ADD ? [stand] : [])];
  const rowW = spots.length * SPACING;
  const roomW = Math.max(900, rowW + 360);
  const x0 = -rowW / 2 + SPACING / 2;
  spots.forEach((s, i) => { s.x = x0 + i * SPACING; });

  // what everything is made of
  const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
  plastic.onBeforeCompile = (s) => { // moulded and painted things catch light from the playfield below them and from lamps inside
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.16;');
  };
  const M = {
    steel: new THREE.MeshStandardMaterial({ color: '#e4e8ee', metalness: 1, roughness: 0.26, envMap: mirrored, envMapIntensity: 1.25, ...pbrSet('chrome', 256, 8, 4) }),
    iron: new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.25, ...ironwork() }),
    plastic,
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.15, envMap: mirrored, envMapIntensity: 0.035, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), // black and added: only what it mirrors shows
  };
  const { solid, lit } = room(scene, M, roomW, x0);

  // the row
  const clear = []; // all ramps
  const caps = []; // of all bumpers: [where, colour]
  for (const shape of shapes.values()) {
    const row = machines.filter((s) => s.shape === shape);
    if (!row.length) continue;
    const places = row.map((s) => new THREE.Matrix4().makeTranslation(s.x, 0, 0));
    const iron = lot(shape.iron, M.iron, places);
    const glass = lot(shape.glass, M.glass, places);
    iron.castShadow = true;
    glass.renderOrder = 2;
    scene.add(iron, glass, lot(shape.steel, M.steel, places), lot(shape.lit, M.glow, places), lot(shape.trim, M.plastic, places, row.map((s) => s.accent.clone().multiplyScalar(0.6))));
  }
  for (const s of machines) {
    const here = new THREE.Matrix4().makeTranslation(s.x, 0, 0);
    const { front, back, face } = s.shape;
    s.group.position.x = s.x;
    scene.add(s.group);
    for (const [to, from] of [[solid, s.things.solid], [clear, s.things.clear]]) for (const [g, at, color] of from) to.push([g, at.premultiply(here), color]);
    const { bumperCap: cap = {} } = s.m.skins[0].materials || {};
    s.caps = { first: caps.length, n: s.things.caps.length, on: new THREE.Color(cap.emissive || s.accent).multiplyScalar(1.5), off: new THREE.Color(cap.color || '#ffffff').multiplyScalar(0.55) };
    caps.push(...s.things.caps.map((at) => [at.premultiply(here), s.caps.off]));
    s.boxes = [new THREE.Box3(vec(s.x - WIDE / 2 - 2, 0, back), vec(s.x + WIDE / 2 + 2, SHELF, front + 6)), new THREE.Box3(vec(s.x - BOX[0] / 2, SHELF, back), vec(s.x + BOX[0] / 2, SHELF + BOX[1], face))];
  }
  if (CAN_ADD) {
    const { pieces, sign } = kiosk(stand.x);
    solid.push(...pieces);
    scene.add(sign);
    stand.boxes = [new THREE.Box3(vec(stand.x - 38, 0, -44), vec(stand.x + 38, 178, -33))];
  }

  // the sign, and light on the floor and the wall around each machine
  const word = neon('ARCADE', 44, '#ff3d9a', 300, 75);
  lit.push(...word.tubes.map(([g, , color]) => [g, place([0, 304, WALL + 5]), color]));
  const veil = { transparent: true, depthWrite: false };
  const soft = spot();
  const flat = new THREE.PlaneGeometry(1, 1);
  const lying = (s, y, z, w, d) => new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(s.x, y, z).multiply(new THREE.Matrix4().makeScale(w, d, 1));
  const glows = spots.flatMap((s) => [[lying(s, 0.6, 20, 250, 330), 0.07], [new THREE.Matrix4().makeTranslation(s.x, 150, WALL + 1).multiply(new THREE.Matrix4().makeScale(210, 210, 1)), 0.3]].map(([at, k]) => [at, s.accent.clone().multiplyScalar(k)]));
  scene.add(
    lot(flat, new THREE.MeshBasicMaterial({ ...veil, map: soft, color: '#000000', opacity: 0.85 }), spots.map((s) => (s.add ? lying(s, 0.4, -38, 90, 90) : lying(s, 0.4, 0, 130, 215)))),
    lot(flat, new THREE.MeshBasicMaterial({ ...veil, map: soft, blending: THREE.AdditiveBlending }), glows.map(([at]) => at), glows.map(([, color]) => color)),
    lot(new THREE.PlaneGeometry(300, 75), new THREE.MeshBasicMaterial({ ...veil, map: word.halo, blending: THREE.AdditiveBlending }), [new THREE.Matrix4().makeTranslation(0, 304, WALL + 2)]),
  );
  const things = lot(tinted(solid), plastic);
  things.castShadow = true;
  scene.add(things, lot(tinted(lit), M.glow));
  if (clear.length) scene.add(lot(tinted(clear), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.4, depthWrite: false })));
  const dome = tinted([[turned([[1.12, 0], [1.12, 0.14], [0.8, 0.55, 0.4], [0, 0.72]], { round: 0.1, seg: 20, steps: 2 }), null, WHITE]]);
  for (let i = 0; i < dome.attributes.color.count; i++) { const k = 0.35 + 0.65 * sat(dome.attributes.normal.getY(i)); dome.attributes.color.setXYZ(i, k, k, k); }
  const domes = lot(dome, M.glow, caps.map(([at]) => at), caps.map(([, color]) => color));
  scene.add(domes);

  // lamps: the same few however long the row is. Three of them belong to machines and come along with you
  scene.add(new THREE.HemisphereLight('#8a7cff', '#5b4688', 0.34));
  for (const [s, color] of [[-1, '#ff3d9a'], [1, '#2ee6d6']]) {
    const l = new THREE.PointLight(color, 15000, 900, 1.5);
    l.position.set((s * roomW) / 4, 230, 280);
    scene.add(l);
  }
  const key = new THREE.DirectionalLight('#ffe6cc', 1.5);
  key.position.set(150, 460, 420);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  Object.assign(key.shadow.camera, { left: -roomW / 2, right: roomW / 2, top: 260, bottom: -260, near: 50, far: 1300 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.8;
  scene.add(key);
  const own = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffffff', 0, 260, 1.6); scene.add(l); return l; });

  await renderer.compileAsync(scene, camera); // all shaders side by side, not each when it is first needed

  // ---- you ----
  const { lastMachine } = recall('pinball.prefs', {});
  const startAt = spots.find((s) => s.id === lastMachine);
  const me = { x: startAt ? startAt.x : 0, z: startAt ? 300 : 400, bob: 0, target: null, leaving: null };
  const look = vec(me.x, 110, 0);
  let sel = null; // the machine you stand at
  let offer = null; // what the card on the screen is about, and Enter starts
  const keys = new Set();

  // prompt card
  const card = el('div', { className: 'arcade-card hidden' });
  const hint = el('div', { className: 'arcade-hint', innerHTML: 'Walk up to a machine &nbsp; <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> &nbsp; or click one' });
  const fade = el('div', { className: 'arcade-fade' });
  const file = el('input', { type: 'file', accept: '.zip', style: 'display:none' });
  const pad = el('div', { className: 'arcade-pad' });
  for (const [text, code] of [['◀', 'ArrowLeft'], ['▲', 'ArrowUp'], ['▼', 'ArrowDown'], ['▶', 'ArrowRight']]) {
    const b = el('button', { textContent: text });
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(code); me.target = null; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => keys.delete(code));
    pad.append(b);
  }
  status.remove();
  uiEl.append(hint, card, pad, ...(CAN_ADD ? [file] : []), credit(), fade);

  async function addZip(f) {
    try {
      const man = await addMachineFile(f);
      location.href = `${location.pathname}?added=${encodeURIComponent(man.id)}`;
    } catch (e) {
      showCard({ name: 'That zip is not a machine', description: String(e.message || e), theme: 'error' }, spots.find((s) => s.add));
    }
  }
  file.addEventListener('change', () => { if (file.files[0]) addZip(file.files[0]); file.value = ''; }); // so that the same file can be tried again
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => { e.preventDefault(); const f = [...(e.dataTransfer?.files || [])].find((x) => /\.zip$/i.test(x.name)); if (f && CAN_ADD) addZip(f); });

  function showCard(info, about) {
    offer = about;
    card.textContent = '';
    card.classList.remove('hidden');
    hint.classList.add('hidden');
    card.append(el('small', { className: 'theme', textContent: (info.theme || '').toUpperCase() }), el('b', { textContent: info.name }));
    if (byline(info)) card.append(el('small', { className: 'by', textContent: byline(info) }));
    card.append(el('p', { textContent: info.description || '', style: 'white-space: pre-line' })); // what is wrong with a zip comes in lines
    if (!about) return;
    if (about.add) {
      card.append(el('p', { className: 'warn', textContent: TRUST_NOTE }));
      card.append(el('button', { textContent: 'Choose a zip…  (Enter)', onclick: () => file.click() }));
    } else {
      const { best } = about;
      card.append(el('p', { className: 'best', textContent: best ? `High score  ${best.name}  ${Math.round(best.score).toLocaleString()}` : 'No high score yet' }));
      card.append(el('button', { textContent: 'Play  (Enter)', onclick: () => play() }));
    }
  }
  function play() {
    if (!offer || me.leaving) return;
    if (offer.add) { file.click(); return; }
    const { id, x } = offer;
    me.leaving = { t: 0, x };
    fade.classList.add('on');
    setTimeout(() => { location.href = machineUrl(id); }, 650);
  }
  if (broken.length) showCard({ name: `${broken.map(([name]) => name).join(', ')} would not load`, description: String(broken[0][1].message || broken[0][1]), theme: 'error' }, null);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') {
      if (e.target.closest?.('a, button')) return; // it presses that
      e.preventDefault();
      play();
      return;
    }
    if (/^(Arrow|Key[WASD])/.test(e.code)) { keys.add(e.code); me.target = null; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  const ray = new THREE.Raycaster();
  renderer.domElement.addEventListener('click', (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    let hit = null;
    let best = Infinity;
    const p = vec();
    for (const s of spots) for (const b of s.boxes) {
      const far = ray.ray.intersectBox(b, p) ? p.distanceTo(camera.position) : Infinity;
      if (far < best) { best = far; hit = s; }
    }
    if (!hit) return;
    if (hit === sel && Math.abs(me.x - hit.x) < 12) play();
    else me.target = { x: hit.x, z: 222 };
  });

  function resize() {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 74 : 58;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let t = 0;
  let turn = 0;

  /** What the machines do by themselves. The work stays the same however many there are: only those next to you do all of it. */
  function attract(dt) {
    const at = (me.x - x0) / SPACING; // which place in the row you are at
    own.forEach((l, k) => { // a lamp's machines are k, k + 3, k + 6 ...: it has faded out when it moves on to another
      const i = k + 3 * Math.round((at - k) / 3);
      const s = spots[i];
      l.intensity = s ? 3000 * (0.4 + 0.6 * sat(2 - 2.4 * Math.abs(at - i))) * sat(3 - 2 * Math.abs(at - i)) * (0.85 + 0.15 * Math.sin(t * 2 + i)) : 0;
      if (s) { l.position.set(s.x, 200, 70); l.color.copy(s.accent); }
    });
    for (const s of machines) s.glow.lerp(s === sel ? WHITE : DIM, Math.min(1, dt * 7)); // the one you stand at lights up
    for (const s of machines.slice(Math.max(0, Math.round(at) - 1), Math.max(0, Math.round(at) + 2))) {
      for (let i = 0; i < s.caps.n; i++) domes.setColorAt(s.caps.first + i, Math.sin(t * 5 + i * 2.1 + s.phase) > 0.3 ? s.caps.on : s.caps.off);
    }
    if (caps.length) domes.instanceColor.needsUpdate = true;
    // every quarter of a second one backglass is painted anew: every other time the one you look at, else whose turn it is
    const now = Math.floor(t * 4);
    if (now !== turn && machines.length) {
      turn = now;
      (turn % 2 ? machines[(turn >> 1) % machines.length] : machines[Math.round(Math.max(0, Math.min(machines.length - 1, at)))]).repaint(t);
    }
  }

  function step(dt) {
    t += dt;
    if (me.leaving) {
      // step right up to the glass
      me.leaving.t += dt;
      me.x += (me.leaving.x - me.x) * Math.min(1, dt * 8);
      me.z += (150 - me.z) * Math.min(1, dt * 5);
    } else {
      let dx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      let dz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      if (me.target) {
        const tx = me.target.x - me.x;
        const tz = me.target.z - me.z;
        const d = Math.hypot(tx, tz);
        if (d < 4) me.target = null;
        else { dx = tx / d; dz = tz / d; }
      }
      const len = Math.hypot(dx, dz);
      if (len > 0) {
        const sp = 260 * dt / len;
        me.x = Math.max(-roomW / 2 + 60, Math.min(roomW / 2 - 60, me.x + dx * sp));
        me.z = Math.max(205, Math.min(DEPTH - 200, me.z + dz * sp));
        me.bob += dt * 9;
      }
    }
    // who are you standing at?
    let near = null;
    for (const s of spots) if (Math.abs(me.x - s.x) < SPACING * 0.42 && me.z < 330) near = s;
    if (near !== sel) {
      sel = near;
      if (sel) showCard(sel.info, sel);
      else {
        offer = null;
        card.classList.add('hidden');
        hint.classList.remove('hidden');
      }
    }
    attract(dt);
    const leaving = me.leaving ? Math.min(1, me.leaving.t / 0.6) : 0;
    camera.position.set(me.x, EYE + Math.sin(me.bob) * 1.6 + leaving * 6, me.z);
    const lx = sel ? sel.x : me.x;
    look.x += (lx - look.x) * Math.min(1, dt * 5);
    look.y += ((sel ? 78 : 120) - look.y) * Math.min(1, dt * 4);
    look.z += ((sel ? 30 : -60) - look.z) * Math.min(1, dt * 4);
    camera.lookAt(look);
  }
  let last = performance.now();
  function frame(now) {
    step(Math.max(0, Math.min(0.05, (now - last) / 1000)));
    last = now;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame(last);

  const added = new URLSearchParams(location.search).get('added');
  if (added) {
    const s = spots.find((x) => x.id === added);
    if (s) { me.x = s.x; me.z = 300; }
    history.replaceState(null, '', location.pathname);
  }

  // for automated checks: walk without a keyboard, read what is selected
  window.__arcade = {
    spots, me, scene, camera, renderer,
    get selected() { return sel?.id || null; },
    walkTo(id) { const s = spots.find((x) => x.id === id); if (s) me.target = { x: s.x, z: 222 }; return !!s; },
    advance(sec) { for (let i = 0; i < Math.round(sec * 60); i++) step(1 / 60); renderer.render(scene, camera); },
    play,
  };
}
