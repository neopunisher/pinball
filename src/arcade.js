// The arcade room: the machines stand in rows, one row behind the other. Walk along one, go on to the next, step up to a
// machine, press Enter to play.
// Cabinets are dressed with the machine's own playfield and backglass art, straight from its zip.
//
// The room opens with all of them in the dark. Then they are switched on one after the other, the nearest one first, in steps
// short enough for the picture to keep moving. Twenty may stand here as well as five: what cabinets have in common (steel, coin
// door, buttons, glass) is made once and drawn at once for the ones you can see, and three lamps come along with you.
// Sizes are in cm: x to the right, y up from the floor, z from the machines towards you.
import * as THREE from 'three';
import { AudioEngine } from './core/audio.js';
import { recall } from './core/store.js';
import { catalog, loadMachine } from './machine/load.js';
import { layout as house } from './table/layout.js';
import { paintPlayfield } from './skins/_paint.js';
import { drawBackbox, page } from './render/scoreboard.js';
import { box, merge, outline, place, plate, relief, rod, sweep, turned } from './render/detail.js';
import { band, disk, emblem, label, rays } from './render/draw.js';
import { described, host } from './render/host.js';
import { whenLost } from './render/lost.js';
import { Meter } from './render/meter.js';
import { Takes } from './core/takes.js';
import sounds from './sounds/index.js';
import { furniture } from './render/miniature.js';
import { TILE } from './render/grain.js';
import { pbrSet, texture } from './render/pbr.js';
import { addMachineFile, CAN_ADD, credit, machineUrl, TRUST_NOTE } from './ui.js';
import { fullScreen } from './full.js';
import { byline } from './machine/machine.js';
import { letDraw, reach } from './loading.js';
import { flush, stat } from './stats.js';
import { goes } from './way.js';
import { el } from './dom.js';

const SPACING = 128; // between machines
const EYE = 162;
const WALL = -140; // the wall behind the last row, and as far behind each of the others a low one
const DEPTH = 760; // from there to the wall behind you, if there is one row
const AISLE = 5 * SPACING; // from one row to the next
const SIX = 6; // so many machines in a row, or nearly
const LOW_WALL = 92; // you look over it to the rows behind
const HIGH = 340; // the ceiling
const LAMPS = -106; // the first row of ceiling lamps hangs here, one over each machine; the others follow every SPACING
const NEAR = 222; // where you stand to play, from the middle of the row
const FAR = 400; // and to look at the whole row
const OVER = 78; // so much higher you go on your way over a row to the next one
const DROP = 250; // from so high a machine comes down into its place when it is loaded
const FALL = 2600; // cm/s², faster than in a real room: nobody wants to wait for it
const HOP = 0.2; // so much of its speed it keeps for one small hop
const APART = 0.07; // s between two of them, so that those that are loaded together come down like rain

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

/** The paint on the wood, in the machine's colours: its emblem, its name and stripes that run all around. In cm, on the sheet's canvas. */
function artwork(c, m) {
  const { palette: P, materials = {}, emblem: mark, backbox = {} } = m.skins[0];
  const wood = materials.cabinet?.color || '#3b2413';
  const font = backbox.font || 'Georgia, serif';
  const name = (m.manifest?.name || m.id).toUpperCase();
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
}

/** A canvas as a texture. It lets go of its pixels as soon as the graphics card has them. */
function picture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.onUpdate = () => { canvas.width = 0; };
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

/** A ring that fades to both sides: what runs over the floor from where something heavy has landed. */
function ripple() {
  const cv = el('canvas', { width: 128, height: 128 });
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgba(255,255,255,${(sat(6 - 6 * (i / 16)) * (Math.exp(-(((i / 16 - 0.78) / 0.09) ** 2)) + 0.12 * (1 - i / 16))).toFixed(3)})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return picture(cv);
}

// the signs over the rows, as glass tubes: how wide a letter is, then its strokes as [bend, points], all for a height of 1
const LETTERS = {
  A: [0.78, [0.06, [[0, 0], [0.39, 1], [0.78, 0]]], [0, [[0.15, 0.34], [0.63, 0.34]]]],
  R: [0.72, [0, [[0, 0], [0, 1]]], [0.27, [[0, 1], [0.7, 1], [0.7, 0.46], [0, 0.46]]], [0, [[0.34, 0.46], [0.72, 0]]]],
  C: [0.74, [0.34, [[0.74, 0.7], [0.74, 1], [0, 1], [0, 0], [0.74, 0], [0.74, 0.3]]]],
  D: [0.74, [0, [[0, 0], [0, 1]]], [0.4, [[0, 1], [0.74, 1], [0.74, 0], [0, 0]]]],
  E: [0.62, [0.05, [[0.62, 1], [0, 1], [0, 0], [0.62, 0]]], [0, [[0, 0.52], [0.5, 0.52]]]],
  P: [0.7, [0, [[0, 0], [0, 1]]], [0.27, [[0, 1], [0.7, 1], [0.7, 0.46], [0, 0.46]]]],
  I: [0.06, [0, [[0.03, 0], [0.03, 1]]]],
  N: [0.72, [0.05, [[0, 0], [0, 1], [0.72, 0], [0.72, 1]]]],
  B: [0.7, [0, [[0, 0], [0, 1]]], [0.23, [[0, 1], [0.62, 1], [0.62, 0.54], [0, 0.54]]], [0.26, [[0, 0.54], [0.7, 0.54], [0.7, 0], [0, 0]]]],
  L: [0.56, [0.05, [[0, 1], [0, 0], [0.56, 0]]]],
  J: [0.58, [0.28, [[0.58, 1], [0.58, 0], [0, 0], [0, 0.3]]]],
  K: [0.68, [0, [[0, 0], [0, 1]]], [0, [[0.64, 1], [0.03, 0.42]]], [0, [[0.2, 0.58], [0.68, 0]]]],
  O: [0.8, [0.38, [[0, 0.5], [0, 1], [0.8, 1], [0.8, 0], [0, 0], [0, 0.5]]]],
  T: [0.7, [0, [[0, 1], [0.7, 1]]], [0, [[0.35, 1], [0.35, 0]]]],
};
const SIGNS = [['ARCADE', '#ff3d9a'], ['PINBALL', '#2ee6d6'], ['JACKPOT', '#ffc53d']]; // over the rows, from the door on
/**
 * A cabinet coming down on a wooden floor: the boom, the split of the wood, glass and steel shaking in it, and the small
 * second landing after its hop. `near`: 0 to 1, how close to you it is.
 */
function crashDown(a, { near = 1 }) {
  a.tone({ f: 120, f2: 34, dur: 0.5, gain: 0.7 * near, body: 0.8 });
  a.tone({ type: 'triangle', f: 310, f2: 80, dur: 0.22, gain: 0.55 * near, body: 0.9 }); // what small speakers can play of it
  a.noise({ type: 'lowpass', f: 2600, f2: 180, q: 0.7, dur: 0.32, gain: 0.9 * near, body: 0.7 });
  a.noise({ type: 'highpass', f: 3200, dur: 0.09, gain: 0.3 * near });
  a.take('nudge', { rate: 0.72, gain: 1.3 * near, body: 0.8 });
  a.take('impactGlass', { rate: 0.8, gain: 0.7 * near, t: 0.03 });
  a.take('impactMetal', { rate: 0.7, gain: 0.6 * near, t: 0.07 });
  a.tone({ type: 'triangle', f: 210, f2: 70, dur: 0.12, gain: 0.25 * near, t: 0.175, body: 0.8 });
  a.take('impactWood', { rate: 0.7, gain: 0.6 * near, t: 0.175, body: 0.6 });
}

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

/** Floor, walls, ceiling and their lamps, `width` cm from side to side, around the rows of machines, each { z, x0, x1 }. */
function room(scene, M, width, x0, rows) {
  const depth = DEPTH + (rows.length - 1) * AISLE;
  const middle = WALL + depth / 2;
  const low = rows.filter((r) => r.z); // the last row stands at the wall of the room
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
  const floor = lay(merge([sheet(width, depth, place([0, 0, middle], [-Math.PI / 2, 0, 0]))]), under);
  const ground = new THREE.Mesh(floor, new THREE.MeshLambertMaterial({ color: new THREE.Color(1.8, 1.8, 1.8), map: carpet(), normalMap: pbrSet('rubber', 256, 8, 3).normalMap, lightMap: pools, lightMapIntensity: 3 }));

  // brick walls, washed by the lamps and by the two neon tubes that run around them
  const bricks = lay(merge([
    sheet(width, HIGH, place([0, HIGH / 2, WALL])),
    ...low.map((r) => sheet(r.x1 - r.x0 + SPACING, LOW_WALL, place([(r.x0 + r.x1) / 2, LOW_WALL / 2, r.z + WALL]))),
    ...[-1, 1].map((s) => sheet(depth, HIGH, place([(s * width) / 2, HIGH / 2, middle], [0, (-s * Math.PI) / 2, 0]))),
  ]), (x, y, z, i) => [(i < 4 * (1 + low.length) ? x - x0 : z - LAMPS) / SPACING + 0.5, y / HIGH]);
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
  ground.renderOrder = wall.renderOrder = 1; // after the cabinets, which hide much of them

  // the ceiling: tiles in a grid, with a round lamp in every other one that shines on it a little
  const tile = SPACING / 2;
  const top = lay(merge([sheet(width, depth, place([0, HIGH, middle], [Math.PI / 2, 0, 0]), tile)]), under);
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
  for (let x = x0 - SPACING * Math.floor((width / 2 + x0) / SPACING); x < width / 2; x += SPACING) for (let z = LAMPS; z < WALL + depth; z += SPACING) lamps.push(new THREE.Matrix4().makeRotationX(Math.PI).setPosition(x, HIGH, z));
  const bulb = tinted([[new THREE.CircleGeometry(12.8, 20).rotateX(-Math.PI / 2).translate(0, 0.7, 0), null, '#ffb978']]);
  bulb.attributes.color.setXYZ(0, 2.6, 2, 1.3); // brightest in the middle, where the filament is
  scene.add(
    ground, wall,
    new THREE.Mesh(top, new THREE.MeshLambertMaterial({ map: tiles.map, normalMap: tiles.normalMap, lightMap: pools, lightMapIntensity: 2 })),
    lot(turned([[12.5, 0.4], [13.4, 1.6], [16, 1.2], [16.4, 0]], { round: 0.5, seg: 20, steps: 1 }), M.steel, lamps),
    lot(bulb, M.glow, lamps),
  );

  // along the walls: a skirting board, and the tubes in their clips
  const around = (y, off = 0) => [vec(off - width / 2, y, WALL + depth), vec(off - width / 2, y, WALL + off), vec(width / 2 - off, y, WALL + off), vec(width / 2 - off, y, WALL + depth)];
  const solid = [
    [sweep([[0, 0], [2.4, 0], [2.4, 11], [1.2, 13, 0.6], [0, 13.5]], around(0), { round: 0.4, steps: 2 }), null, '#120e22'],
  ];
  const lit = [];
  for (const [y, color] of TUBES) {
    lit.push([rod(around(y, 4), 1.25, { seg: 8, bend: 14 }), null, color.clone().multiplyScalar(1.6)]);
    for (let x = 48 - width / 2; x < width / 2; x += 96) solid.push([box(1.6, 4.4, 3.4, 0.5, 1), place([x, y, WALL + 3.6]), '#0c0a14']);
  }
  // the low walls: a skirting board, a post at either end, and a rounded top with a tube along it
  low.forEach(({ z, x0: a, x1: b }, i) => {
    const [mid, wide] = [(a + b) / 2, b - a + SPACING];
    solid.push(
      [box(wide, 11, 2.4, 0.5, 1), place([mid, 5.5, z + WALL + 1.2]), '#120e22'],
      [box(wide + 22, 7, 17, 2, 3), place([mid, LOW_WALL + 3, z + WALL - 3]), '#2a2140'],
      ...[-1, 1].map((s) => [box(12, LOW_WALL, 15, 2, 3), place([mid + (s * wide) / 2, LOW_WALL / 2, z + WALL - 3]), '#2a2140']),
    );
    const [, color] = TUBES[(i + 1) % 2];
    lit.push([rod([vec(mid - wide / 2, LOW_WALL + 9.5, z + WALL - 3), vec(mid + wide / 2, LOW_WALL + 9.5, z + WALL - 3)], 1.25, { seg: 8 }), null, color.clone().multiplyScalar(1.6)]);
    for (let x = mid - wide / 2 + 32; x < mid + wide / 2; x += 64) solid.push([box(1.6, 4, 4.4, 0.5, 1), place([x, LOW_WALL + 8, z + WALL - 3]), '#0c0a14']);
  });
  return { solid, lit };
}

// What is special on a table, in a player's words, the rarest first. A | marks where the s goes when there are several of them
const SPECIAL = {
  shadows: { gnomon: 'solid shadow', sun: 'sun| that crosses the sky', stone: 'hour stone', lantern: 'lantern' },
  vines: 'growing vine',
  inks: { stone: 'inkwell', seal: 'seal| to ring' },
  bubbles: 'bubble vent',
  splitters: 'ball splitter', echoes: 'time echo', veils: 'wall| from another world', shouts: { box: 'crate| to shout from', bar: 'black bar| to break' },
  needles: 'swinging needle', seesaws: 'tipping floor', ballots: 'ballot box| to fill',
  reels: 'set| of lucky reels', races: 'derby', chimes: { bars: 'glockenspiel', bells: 'set| of bells', strings: 'harp' },
  lifts: { ferris: 'Ferris wheel', mill: 'water wheel' }, tippers: { bamboo: 'bamboo tipper', skip: 'coal skip' },
  contraptions: 'contraption', phantoms: 'ghost| in the glass', lurkers: 'monster| under the floor', clocks: 'time machine', portals: 'portal', wells: 'planet', lasers: 'laser', fires: 'fire',
  morphs: 'ring| of light', shields: 'force field', cannons: 'cannon', locks: 'ball lock', bowls: 'bowl', roulettes: 'roulette wheel', trapdoors: 'trapdoor', tulips: 'tulip', jumps: 'ski jump', gallery: 'shooting gallery', rotos: 'number wheel',
  mills: 'windmill', nails: 'field| of brass nails',
  varis: 'sprung target', diverters: 'diverter', discs: 'spinning disc', zones: { ice: 'sheet| of ice', belt: 'conveyor belt', wind: 'fan' }, captives: 'captive ball', movers: 'moving target',
  popups: { post: 'pop-up post', target: 'pop-up target' }, magnasaves: 'saving magnet', magnets: 'magnet', kickbacks: 'kickback', ramps: { ramp: 'ramp', tunnel: 'tunnel' },
  holes: 'hole', kickers: 'saucer', drops: 'drop target', spinners: 'spinner',
};
export function special(layout) {
  const n = new Map();
  for (const [list, words] of Object.entries(SPECIAL)) for (const { kind, style, float } of layout[list] || []) {
    const word = typeof words === 'string' ? words : words[kind ?? style] || Object.values(words)[0];
    if (!float) n.set(word, (n.get(word) || 0) + 1); // a ramp in the air that nobody can see
  }
  return [...n].map(([w, k]) => (k < 2 ? w.replace('|', '') : `${k} ${w.includes('|') ? w.replace('|', 's') : w.replace(/y$/, 'ie') + 's'}`));
}

const easel = el('canvas');
/** Paint a picture w × h and give it to the graphics card. All are painted on one canvas, one after the other. */
function print(renderer, w, h, paint, t = picture(easel)) {
  easel.width = w; // this wipes it, too
  easel.height = h;
  const c = easel.getContext('2d');
  c.imageSmoothingQuality = 'high';
  paint(c);
  t.needsUpdate = true;
  renderer.initTexture(t);
  return t;
}

/** Another shape for something that is there already. */
function reshape(mesh, g) {
  mesh.geometry = g;
  mesh.boundingSphere = null;
}

/**
 * Put a machine into its cabinet: the paint on the wood, the playfield and what stands on it, the backglass. That takes a
 * moment, so it comes in steps. fine: how sharp the pictures have to be on this screen, 1 at most.
 */
function* dressUp(s, m, renderer, fine) {
  const { own } = s;
  const { layout: L, skins: [skin] } = m;
  const N = Math.round(1024 * fine);
  const wood = print(renderer, N, N, (c) => { c.scale(N / SHEET, N / SHEET); artwork(c, m); });
  yield;
  const table = playfield(L);
  const px = Math.round(12 * fine * L.width) / L.width; // for each cm of the real table
  const field = print(renderer, L.width * px, Math.round(L.length * px), (c) => {
    paintPlayfield(c, skin, L, px);
    c.setTransform(px, 0, 0, px, 0, L.length * px);
    paintApron(c, m, table.edge);
  });
  yield;
  const scores = scoresFor(m.id);
  const game = { state: { score: 0, ball: 0, balls: m.rules?.game?.balls || 3, mode: 'attract', bonusMult: 1, high: scores[0]?.score || 0 }, scores };
  /** Paint the backglass anew, if it has something else to say than before. */
  s.repaint = (t, calm) => {
    const say = page(game, t + s.phase, { calm });
    const key = JSON.stringify(say);
    if (key === s.said) return;
    s.said = key;
    s.skin ||= { ...skin }; // the scoreboard keeps what never changes on a glass for as long as this object lives: see show()
    const k = 0.7 * fine; // it hangs further away than the rest
    s.glass = print(renderer, Math.round(1024 * k), Math.round(660 * k), (c) => { c.scale(k, k); drawBackbox(c, 1024, 660, { skin: s.skin, t: t + s.phase, getImage: m.image, say }); }, s.glass);
  };
  s.repaint(0, true);
  yield;
  const { solid, clear, caps } = furniture(m, onTable(L));
  reshape(own.solid, tinted(solid));
  if (clear.length) reshape(own.clear, tinted(clear));
  yield;
  s.panes = clear.length > 0;
  reshape(own.field, table.g);
  own.wood.material.map = wood;
  own.field.material.map = field;
  own.screen.material.map = s.glass;
  s.accent.set(skin.palette.accent);
  s.trim.copy(s.accent).multiplyScalar(0.6);
  const { bumperCap: cap = {} } = skin.materials || {};
  s.lamp = [new THREE.Color(cap.color || '#ffffff').multiplyScalar(0.55), new THREE.Color(cap.emissive || s.accent).multiplyScalar(1.5)]; // a bumper cap: off, on
  s.caps = caps.map((at) => ({ at, on: 0 })); // where on the machine: it may be on its way down, see show()
}

/** The stand for a machine of your own: pieces for tinted(), and its board. */
function kiosk({ x, z }) {
  const at = (...p) => place([x + p[0], p[1], z + p[2] - 40]);
  const pieces = [
    [turned([[0, 0], [24, 0], [24, 1.4], [6, 3.6], [3.4, 6], [3.4, 112], [0, 112]], { round: 0.8, seg: 32, steps: 2 }), at(0, 0, 0), '#1a1a2a'],
    [box(75, 75, 5, 2, 3), at(0, 140, 2.6), '#101020'],
    [sweep([[-1.2, 0], [1.2, 0], [0.9, 1], [-0.9, 1]], path(outline(block(-36, -36, 36, 36), 2.5)), { round: 0.45, steps: 2, closed: true }), facing(x, 140, z - 35), '#1c9187'],
  ];
  const sign = lot(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: board() }), [place([x, 140, z - 34.7])]);
  return { pieces, sign };
}

// ---- walking around it -----------------------------------------------------------

/** What the screen says, by what the player has in hand. */
const HANDS = {
  keys: { hint: 'Walk along the row &nbsp; <kbd>←</kbd> <kbd>→</kbd> &nbsp; or click a machine', rows: '<kbd>↑</kbd> <kbd>↓</kbd> &nbsp; another row', full: '<kbd>G</kbd> &nbsp; full screen', play: 'Play  (Enter)', add: 'Choose a zip…  (Enter)' },
  touch: { hint: 'Tap a machine, or swipe along the row', rows: 'swipe up or down for another row', play: 'Play', add: 'Choose a zip…' },
  pad: { hint: 'Walk along the row with the left stick', rows: 'up and down to another row', play: 'Play  (A)', add: 'Choose a zip…' },
};
const WAYS = { ArrowLeft: -1, KeyA: -1, KeyQ: -1, ArrowRight: 1, KeyD: 1, KeyE: 1 }; // Q and E are for those who come from a table, where the arrows belong to the flippers
const FINE = [2, 1.5, 1, 0.75]; // pixels drawn for one of the page: see keepPace()

/**
 * The room, and you in it. It opens empty: every machine falls into its place when it is loaded, and is switched on when it
 * stands. Done when all of them are loaded; you can walk about and play long before that.
 */
export async function startArcade() {
  document.body.classList.add('arcade');
  const full = fullScreen(); // G fills the screen, and a table that is walked up to from here has it too (src/full.js)
  document.title = 'The Arcade · Pinball 3D';
  const stage = document.getElementById('stage');
  const uiEl = document.getElementById('arcade-ui');
  reach(0.4, 0.5);

  // m: the machine, once it is loaded. on: 0 to 1, how far it is switched on. wrong: why it will not.
  // here: it is in the room. fall: on its way down, see arrive(). down: it has touched the floor
  const machines = (await catalog()).map((info) => ({ id: info.id, info, m: null, on: 0, wrong: '', accent: new THREE.Color(), trim: new THREE.Color('#0d0b14'), caps: [], phase: Math.random() * 10, here: false, fall: null, down: false, ring: null }));
  reach(0.5, 0.8, 'Building the room…');
  await letDraw();
  const stand = { id: '+', info: { name: 'Add a machine', description: 'Load a .pinball.zip: a whole table (layout, physics, art, rules, plugins) in one file.', theme: 'yours' }, on: 1, wrong: '', accent: new THREE.Color('#2ee6d6'), add: true };
  const spots = [...machines, ...(CAN_ADD ? [stand] : [])];
  const last = spots.length - 1;
  // The first row is the one at the door. from, to: the places of its first and last machine; x0, x1: where they stand
  const many = Math.max(1, Math.round(spots.length / SIX));
  const most = Math.ceil(spots.length / many);
  const roomW = Math.max(900, most * SPACING + 360);
  const x0 = (-(most - 1) * SPACING) / 2; // the places in all rows are in line, seen from the door
  const lanes = Array.from({ length: many }, (_, n) => {
    const [from, end] = [n, n + 1].map((k) => Math.ceil((k * spots.length) / many));
    const left = x0 + Math.floor((most - end + from) / 2) * SPACING;
    return { n, from, to: end - 1, z: (many - 1 - n) * AISLE, x0: left, x1: left + (end - 1 - from) * SPACING };
  });
  for (const lane of lanes) for (let i = lane.from; i <= lane.to; i++) {
    const s = spots[i];
    Object.assign(s, { lane, x: lane.x0 + (i - lane.from) * SPACING, z: lane.z });
    s.at = new THREE.Matrix4().makeTranslation(s.x, 0, s.z);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, FINE[0]));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // nobody moves but you
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05040c');
  scene.fog = new THREE.Fog('#05040c', 500, many > 1 ? 2300 : 1500);
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(58, 1, 5, 3000 + many * AISLE);

  // what everything is made of
  const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
  plastic.onBeforeCompile = (s) => { // moulded and painted things catch light from the playfield below them and from lamps inside
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.16;');
  };
  const glass = new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.15, envMapIntensity: 0.035, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); // black and added: only what it mirrors shows
  glass.onBeforeCompile = (s) => { // and it mirrors the room, not the lamps: up close half the screen is behind glass
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_\w+_LIGHTS\b/g, '0'));
  };
  const M = {
    steel: new THREE.MeshStandardMaterial({ color: '#e4e8ee', metalness: 1, roughness: 0.26, envMapIntensity: 1.25, ...pbrSet('chrome', 256, 8, 4) }),
    iron: new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.25, ...ironwork() }),
    plastic,
    clear: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.4, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass,
  };
  scene.environment = M.steel.envMap = M.glass.envMap = surroundings(renderer); // drawn once
  whenLost(renderer.domElement, () => location.reload()); // the paint of every cabinet is gone with it

  // ---- the row, switched off ----
  const lots = []; // the shapes that cabinets share: show() puts them where you can see one
  const shared = (g, mat, n = machines.length) => {
    const l = lot(g, mat, Array(n).fill(HERE));
    l.frustumCulled = false;
    lots.push(l);
    scene.add(l);
    return l;
  };
  const rows = new Map();
  /** Give a machine the cabinet for a playfield of this size. */
  function build(s, { width, length }) {
    const long = (TW * length) / width;
    if (!rows.has(long)) {
      const shape = cabinet(long);
      const [iron, pane] = [shared(shape.iron, M.iron), shared(shape.glass, M.glass)];
      iron.castShadow = true;
      pane.renderOrder = 2;
      rows.set(long, { ...shape, alike: [iron, pane, shared(shape.steel, M.steel), shared(shape.lit, M.glow), shared(shape.trim, M.plastic)] });
    }
    const { wood, front, back, face, alike } = rows.get(long);
    s.alike = alike;
    reshape(s.own.wood, wood);
    s.own.screen.position.set(0, SHELF + 40, face - 1.5);
    s.boxes = [new THREE.Box3(vec(-WIDE / 2 - 2, 0, back), vec(WIDE / 2 + 2, SHELF, front + 6)), new THREE.Box3(vec(-BOX[0] / 2, SHELF, back), vec(BOX[0] / 2, SHELF + BOX[1], face))].map((b) => b.applyMatrix4(s.at));
    s.room = s.boxes[0].clone().union(s.boxes[1]);
  }
  const { normalMap, roughnessMap } = pbrSet('wood', 512, 8, (2 * TILE) / SHEET); // the grain shows through the paint
  const map = texture(new Uint8Array([22, 18, 30, 255]), 1, 1, { srgb: true }); // no paint yet
  const bare = new THREE.BufferGeometry();
  const usual = playfield(house).g;
  for (const s of machines) {
    const black = () => new THREE.MeshBasicMaterial({ map, color: '#000000' }); // unlit: the art is the light source here, like a lit playfield in a dark room
    s.own = {
      wood: lot(bare, new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.75 })),
      field: lot(usual, black()),
      screen: lot(new THREE.PlaneGeometry(...GLASS), black()),
      solid: lot(bare, M.plastic),
      clear: lot(bare, M.clear),
    };
    s.own.solid.visible = s.own.clear.visible = false;
    s.body = new THREE.Group().add(...Object.values(s.own));
    s.body.position.set(s.x, 0, s.z);
    s.body.updateMatrix();
    s.body.visible = false; // it is not here yet
    scene.add(s.body);
    build(s, house);
  }
  const dome = tinted([[turned([[1.12, 0], [1.12, 0.14], [0.8, 0.55, 0.4], [0, 0.72]], { round: 0.1, seg: 20, steps: 2 }), null, WHITE]]);
  for (let i = 0; i < dome.attributes.color.count; i++) { const k = 0.35 + 0.65 * sat(dome.attributes.normal.getY(i)); dome.attributes.color.setXYZ(i, k, k, k); }
  const domes = shared(dome, M.glow, 12 * machines.length); // the bumper caps

  // ---- the room around it ----
  const { solid, lit } = room(scene, M, roomW, x0, lanes);
  if (CAN_ADD) {
    const { pieces, sign } = kiosk(stand);
    solid.push(...pieces);
    scene.add(sign);
    stand.boxes = [new THREE.Box3(vec(-38, 0, -44), vec(38, 178, -33)).applyMatrix4(stand.at)];
  }
  // the signs, hanging from the ceiling or on the wall, and light on the floor and the wall around each machine
  const signs = lanes.map((lane, i) => {
    const [text, color] = SIGNS[i % SIGNS.length];
    const word = neon(text, 44, color, 296, 71);
    const [x, y, z] = [(lane.x0 + lane.x1) / 2 + [0, -1, 1][i % 3] * 180, 304, lane.z + WALL + 5]; // beside each other, seen from the door
    lit.push(...word.tubes.map(([g, , tube]) => [g, place([x, y, z]), tube]));
    if (lane.z) {
      solid.push([box(304, 79, 3, 1.2, 1), place([x, y, z - 6]), '#100c1e'], [box(296, 71, 1, 0.4, 1), place([x, y, z - 4.3]), '#07050d']);
      for (const s of [-1, 1]) solid.push([box(1.6, HIGH - y - 38, 1.6, 0.4, 1), place([x + s * 128, (HIGH + y + 38) / 2, z - 6]), '#0c0a14']);
    }
    // no fog on the light, which would add the colour of the fog to the wall
    return lot(new THREE.PlaneGeometry(296, 71), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: word.halo, blending: THREE.AdditiveBlending }), [new THREE.Matrix4().makeTranslation(x, y, z - 3)]);
  });
  const veil = { transparent: true, depthWrite: false };
  const soft = spot();
  const flat = new THREE.PlaneGeometry(1, 1);
  const lying = (s, y, z, w, d) => new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(s.x, y, s.z + z).multiply(new THREE.Matrix4().makeScale(w, d, 1));
  const upright = (s, y, w, h) => new THREE.Matrix4().makeTranslation(s.x, y, s.z + WALL + 1).multiply(new THREE.Matrix4().makeScale(w, h, 1));
  const glows = lot(flat, new THREE.MeshBasicMaterial({ ...veil, map: soft, blending: THREE.AdditiveBlending }), spots.flatMap((s) => [lying(s, 0.6, 20, 250, 330), s.z ? upright(s, LOW_WALL / 2, 210, LOW_WALL) : upright(s, 150, 210, 210)]));
  const tone = new THREE.Color();
  /** The light around a machine, as far as it is switched on. */
  const shine = (s) => {
    [0.07, 0.3].forEach((k, i) => glows.setColorAt(2 * spots.indexOf(s) + i, tone.copy(s.accent).multiplyScalar(k * s.on)));
    glows.instanceColor.needsUpdate = true;
  };
  spots.forEach(shine);
  /** The dark under a machine: as large as it gets (k = 1) when it stands, smaller while it is still up in the air. */
  const dark = (s, k = 1) => (s.add ? lying(s, 0.4, -38, 90, 90) : lying(s, 0.4, 0, 130 * k, 215 * k));
  const darks = lot(flat, new THREE.MeshBasicMaterial({ ...veil, map: soft, color: '#000000', opacity: 0.85 }), spots.map((s) => dark(s, 0)));
  const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
  const rings = lot(flat, new THREE.MeshBasicMaterial({ ...veil, map: ripple(), blending: THREE.AdditiveBlending }), machines.map(() => NOWHERE)); // one for each machine, where it lands
  darks.frustumCulled = rings.frustumCulled = false; // they grow
  scene.add(darks, glows, rings, ...signs);
  const things = lot(tinted(solid), M.plastic);
  things.castShadow = true;
  scene.add(things, lot(tinted(lit), M.glow));

  // lamps: the same few however many machines there are, because each is worked out for every pixel. They come along with you
  scene.add(new THREE.HemisphereLight('#8a7cff', '#5b4688', 0.34));
  const sides = [[-1, '#ff3d9a'], [1, '#2ee6d6']].map(([s, color]) => {
    const k = roomW / 1768; // they meet in the middle of the row, however long it is
    const l = new THREE.PointLight(color, 15000 * k ** 1.5, 900 * k, 1.5);
    l.position.set((s * roomW) / 4, 230, 280);
    scene.add(l);
    return l;
  });
  const key = new THREE.DirectionalLight('#ffe6cc', 1.5);
  const half = lanes[0].z / 2; // it shines on the middle of the room
  key.target.position.z = half;
  key.position.set(150, 460, half + 420);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, many > 1 ? 2048 : 1024);
  Object.assign(key.shadow.camera, { left: -roomW / 2, right: roomW / 2, top: 260 + half * 0.7, bottom: -260 - half * 0.7, near: 50 - half, far: 1300 + half });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.8;
  scene.add(key, key.target);
  const lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffffff', 0, 260, 1.6); scene.add(l); return l; });
  renderer.shadowMap.needsUpdate = true;

  // ---- you ----
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the room is heard by those who have turned sound on at a table
  const prefs = recall('pinball.prefs', {});
  const audio = new AudioEngine();
  audio.muted = prefs.muted ?? true;
  if (prefs.volume != null) audio.volume = prefs.volume;
  audio.recorded = prefs.recorded ?? true;
  audio.takes = new Takes(Object.fromEntries(['nudge', 'impactGlass', 'impactMetal', 'impactWood'].map((n) => [n, sounds[n]])));
  audio.define('crashDown', crashDown);
  if (!audio.muted && !calm) {
    audio.init();
    // a browser may keep a page silent until something on it has been pressed
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => audio.resume(), true);
  }
  const query = new URLSearchParams(location.search);
  const begin = spots.findIndex((s) => s.id === (query.get('added') || recall('pinball.prefs', {}).lastMachine));
  if (query.has('added')) history.replaceState(null, '', location.pathname);
  // to: the place you are on your way to, in the row `lane`. While you drag the row along it is anywhere in between
  const me = begin < 0 ? { to: lanes[0].to / 2, near: false } : { to: begin, near: true };
  me.lane = spots[Math.floor(me.to)].lane;
  /** Where you are going, on the floor. */
  const goal = () => ({ x: me.lane.x0 + (me.to - me.lane.from) * SPACING, z: me.lane.z + (me.leaving ? 150 : me.near ? NEAR : FAR) }); // to play you step right up to the glass
  // hop: where you set off for another row. leaving: for how long you have been on your way into a machine
  Object.assign(me, { ...goal(), y: EYE, vx: 0, vz: 0, bob: 0, hop: null, leaving: 0 });
  for (const l of sides) l.position.z += me.lane.z;
  const LOOK = { near: [78, NEAR - 30], far: [120, FAR + 60] }; // at what height you look, and how far in front of you
  const look = { y: 0, by: 0 };
  [look.y, look.by] = LOOK[me.near ? 'near' : 'far'];
  let here = me.lane; // the row you are in just now
  let sel; // the machine you stand at: what the card tells about, and Enter starts. null when you stand back
  let hand = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  let told = me.lane; // the row that the screen names
  let t = 0;
  let still = false; // nothing moves but the lamps
  let landed = 0; // so many machines stand in their places
  const jolt = { by: 0, t: 0 }; // what the last one to land did to the floor under you: cm, and how long ago

  const card = el('section', { className: 'arcade-card hidden', ariaLive: 'polite' });
  const line = Object.fromEntries([['theme', 'small'], ['name', 'b'], ['by', 'small'], ['about', 'p'], ['wrong', 'p'], ['best', 'p'], ['parts', 'p'], ['note', 'p']].map(([k, tag]) => [k, el(tag, { className: k })]));
  const [prev, next] = [[-1, '◀', 'The machine to the left'], [1, '▶', 'The machine to the right']].map(([way, textContent, ariaLabel]) => el('button', { textContent, ariaLabel, onclick: () => walk(way) }));
  const go = el('button', { className: 'go', onclick: () => play() });
  card.append(...Object.values(line), el('div', {}, prev, go, next));
  const hint = el('div', { className: 'arcade-hint' });
  const which = el('span', { ariaLive: 'polite' });
  const [further, nearer] = [[1, '▲', 'The next row'], [-1, '▼', 'The row before']].map(([way, textContent, ariaLabel]) => el('button', { textContent, ariaLabel, title: ariaLabel, onclick: () => cross(way) }));
  const rowSign = el('nav', { className: 'arcade-rows', ariaLabel: 'Rows', hidden: many < 2 });
  rowSign.append(further, which, nearer);
  for (const box of [card, rowSign]) box.addEventListener('mousedown', (e) => e.preventDefault()); // a button that is clicked does not take Enter from the machine
  const fade = el('div', { className: 'arcade-fade' });
  const meter = el('div', { className: 'arcade-meter', role: 'progressbar', ariaLabel: 'Machines switched on', ariaValueMin: 0, ariaValueMax: machines.length }, el('span'), el('div', { className: 'bar' }, el('i')));
  /** Say how many machines stand. When all do, nothing more is to be said. */
  function count() {
    meter.firstChild.textContent = `Switching on · ${landed} of ${machines.length}`;
    meter.querySelector('i').style.transform = `scaleX(${landed / machines.length})`;
    meter.ariaValueNow = landed;
    if (landed < machines.length || meter.matches('.done')) return;
    meter.classList.add('done');
    setTimeout(() => meter.remove(), 1500);
  }
  count();
  const file = el('input', { type: 'file', accept: '.zip', style: 'display:none' });

  /** Write the card about the machine you stand at, or the hint when you stand back. */
  function tell() {
    card.classList.toggle('hidden', !sel);
    hint.classList.toggle('hidden', !!sel);
    hint.innerHTML = [HANDS[hand].hint, ...(many > 1 ? [HANDS[hand].rows] : []), ...(HANDS[hand].full && full.can ? [HANDS[hand].full] : [])].join(' &nbsp;·&nbsp; ');
    which.textContent = `Row ${me.lane.n + 1} of ${many}`;
    further.disabled = me.lane.n === many - 1;
    nearer.disabled = !me.lane.n;
    if (!sel) return;
    const { id, info, m, wrong, add } = sel;
    const best = add || wrong ? [] : scoresFor(id).slice(0, 3);
    const chips = (list) => list.flatMap((textContent) => [el('span', { textContent }), ' ']);
    line.theme.textContent = wrong ? (add ? 'error' : 'out of order') : info.theme || '';
    line.name.textContent = wrong && add ? 'That one could not be added' : info.name;
    line.by.textContent = byline(info);
    line.about.textContent = wrong ? '' : info.description || '';
    line.wrong.textContent = wrong; // it comes in lines
    line.best.replaceChildren(...(best.length || add || wrong ? chips(best.map(({ name, score }, i) => `${i + 1} ${name} ${Math.round(score).toLocaleString()}`)) : ['No high score yet']));
    line.parts.replaceChildren(...chips(m ? special(m.layout) : [])); // as many show as there is room for
    line.note.textContent = add ? TRUST_NOTE : '';
    go.textContent = HANDS[hand][add ? 'add' : 'play'];
    go.hidden = wrong && !add;
    prev.disabled = sel === spots[0];
    next.disabled = sel === spots[last];
  }
  /** The player has taken something else in hand. */
  function take(what) {
    if (hand === what) return;
    hand = what;
    tell();
  }

  async function addZip(f) {
    try {
      const man = await addMachineFile(f);
      location.href = `${location.pathname}?added=${encodeURIComponent(man.id)}`;
    } catch (e) {
      stand.wrong = String(e.message || e);
      goTo(last);
      if (sel === stand) tell();
    }
  }
  file.addEventListener('change', () => { if (file.files[0]) addZip(file.files[0]); file.value = ''; }); // so that the same file can be tried again
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const files = [...(e.dataTransfer?.files || [])];
    const f = files.find((x) => /\.zip$/i.test(x.name)) || files[0]; // the card says what is wrong with any other
    if (f && CAN_ADD) addZip(f);
  });

  function goTo(i, near = true) {
    if (me.leaving) return;
    me.to = Math.max(0, Math.min(last, i));
    me.near = near;
    const { lane } = spots[Math.round(me.to)];
    if (lane !== me.lane) me.hop = { z: me.z, y: me.y };
    me.lane = lane;
  }
  /** On to the next machine that way. After the last one in a row comes the first one of the next. */
  const walk = (way) => goTo(way > 0 ? Math.floor(me.to) + 1 : Math.ceil(me.to) - 1);
  const stepUp = () => goTo(Math.round(me.to));
  const stepBack = () => goTo(Math.round(me.to), false);
  /** To the machine in line with you in the next row: 1 further in, -1 back towards the door. At the ends you only step up or back. */
  function cross(way) {
    const lane = lanes[me.lane.n + way];
    if (lane) goTo(lane.from + Math.max(0, Math.min(lane.to - lane.from, Math.round((goal().x - lane.x0) / SPACING))), me.near);
    else if (way > 0) stepUp();
    else stepBack();
  }
  function play() {
    if (!sel) stepUp();
    else if (sel.add) file.click();
    else if (!sel.wrong && !me.leaving) {
      const url = machineUrl(sel.id);
      goes(sel.info.name, 0, hand);
      me.leaving = 0.001;
      fade.classList.add('on');
      setTimeout(() => { location.href = url; }, 650);
    }
  }

  // ---- keys ----
  const held = new Set(); // what points left or right, for as long as it is held
  const [on, back] = [() => cross(1), () => cross(-1)];
  const KEYS = { Enter: play, NumpadEnter: play, Space: play, ArrowUp: on, KeyW: on, ArrowDown: back, KeyS: back, Escape: stepBack, Backspace: stepBack, KeyG: () => full.toggle() };
  window.addEventListener('keydown', (e) => {
    // With these it is a shortcut of the browser. A Mac never tells when a key goes up while Cmd is down, so let go of all.
    if (e.metaKey || e.ctrlKey || e.altKey) { held.clear(); return; }
    const way = WAYS[e.code];
    const act = KEYS[e.code];
    if (!way && !act) return;
    if (act === play && e.target.closest?.('a, button')) return; // it presses that
    e.preventDefault();
    take('keys');
    if (e.repeat) return;
    if (act) act();
    else { held.add(e.code); walk(way); }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  // ---- the mouse, the wheel and fingers ----
  const canvas = renderer.domElement;
  const ray = new THREE.Raycaster();
  const spare = vec();
  /** The machine at this point of the screen. */
  function under({ clientX, clientY }) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    let [hit, best] = [null, Infinity];
    for (const s of spots) for (const b of s.boxes) {
      const far = ray.ray.intersectBox(b, spare) ? spare.distanceTo(camera.position) : Infinity;
      if (far < best) [hit, best] = [s, far];
    }
    return hit;
  }
  /** How far apart two machines are on the screen. */
  const apart = () => (SPACING * stage.clientHeight) / 2 / Math.tan((camera.fov * Math.PI) / 360) / (me.z - me.lane.z - 20);
  // The row can be dragged along, and the next one pulled near. id: the pointer. x, y, to: where it and you were. on: it has moved, so it
  // is no click. by, v: how far and how fast (px/s), at: when it last moved. pull: it goes down the screen (above 0) or up, for so many px
  let drag = null;
  let dragged = false;
  window.addEventListener('pointerdown', (e) => {
    take(e.pointerType === 'mouse' ? 'keys' : 'touch');
    if (e.button || drag || e.target.closest?.('a, button')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, to: me.to, on: false, by: 0, v: 0, at: e.timeStamp, pull: 0 };
    dragged = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) {
      if (e.pointerType === 'mouse') canvas.style.cursor = e.target === canvas && under(e) ? 'pointer' : '';
      return;
    }
    if (!e.buttons) { drop(e); return; } // it was let go outside the window
    const [by, pull] = [e.clientX - drag.x, e.clientY - drag.y];
    if (many > 1 && !drag.on && (drag.pull || Math.abs(pull) > Math.max(8, Math.abs(by)))) { drag.pull = pull; dragged = true; return; }
    if (me.leaving || (!drag.on && Math.abs(by) < 8)) return; // a click is never quite still
    const sec = Math.max(1, e.timeStamp - drag.at) / 1000;
    drag.v += ((by - drag.by) / sec - drag.v) * Math.min(1, sec * 20);
    Object.assign(drag, { on: true, by, at: e.timeStamp });
    dragged = true;
    me.to = Math.max(me.lane.from - 0.3, Math.min(me.lane.to + 0.3, drag.to - by / apart()));
  });
  /** Let go: it runs on a little, and whoever swipes gets to another machine. */
  function drop(e) {
    if (e.pointerId !== drag?.id) return;
    const { on, by, v, to, at, pull } = drag;
    drag = null;
    if (Math.abs(pull) > 30) cross(Math.sign(pull));
    if (!on) return;
    // but not into another row, except from the end of this one
    const i = Math.max(me.lane.from, Math.min(me.lane.to, Math.round(me.to - (e.timeStamp - at < 100 ? (v * 0.2) / apart() : 0))));
    goTo(i === Math.round(to) && Math.abs(by) > 30 ? i - Math.sign(by) : i);
  }
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  canvas.addEventListener('click', (e) => {
    if (dragged) return;
    const s = under(e);
    if (s && s === sel) play();
    else if (s) goTo(spots.indexOf(s));
    else if (me.near) stepBack();
    else goTo(Math.max(me.lane.from, Math.min(me.lane.to, me.lane.from + Math.round((me.x - me.lane.x0) / SPACING + (e.offsetX - canvas.clientWidth / 2) / apart())))); // from back there the nearest one will do
  });
  let [spun, went] = [0, 0]; // when the wheel last turned, and when it last took you on
  window.addEventListener('wheel', (e) => {
    // embedded in someone's page, the wheel scrolls that page until the player has clicked into the room
    if (e.ctrlKey || (window.top !== window && !document.hasFocus())) return;
    e.preventDefault();
    // One notch is one machine. While it goes on turning you go on, but not for the last breath of a touchpad
    const by = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 16 : 1);
    const fresh = e.timeStamp - spun > 150;
    spun = e.timeStamp;
    if (Math.abs(by) < (fresh ? 1 : 12) || (!fresh && e.timeStamp - went < 200)) return;
    went = e.timeStamp;
    walk(Math.sign(by));
  }, { passive: false });

  // ---- a gamepad ----
  const PAD = { way: walk, play, on, down: back, back: stepBack };
  let was = null; // what was pressed a moment ago
  /** The stick or the cross walks along the row and to another, A plays, B steps back. Returns the way it points. */
  function pad() {
    let pads = [];
    try { pads = [...(navigator.getGamepads?.() || [])].filter((g) => g?.connected && g.mapping === 'standard'); } catch { /* the page that embeds us does not allow it */ }
    const hit = (...buttons) => pads.some((g) => buttons.some((i) => g.buttons[i]?.pressed));
    const stick = (axis, way) => pads.some((g) => g.axes[axis] * way > 0.6);
    const now = { way: (hit(15) || stick(0, 1)) - (hit(14) || stick(0, -1)), play: hit(0, 9), on: hit(12) || stick(1, -1), down: hit(13) || stick(1, 1), back: hit(1) };
    for (const k in PAD) if (was && now[k] && now[k] !== was[k]) { take('pad'); PAD[k](now[k]); }
    was = now;
    return now.way;
  }

  // ---- what happens all the time ----
  let [painted, turn] = [0, 0]; // when a backglass was last painted, and whose turn it is
  let shown = ''; // the machines that show() has put their shapes to
  let seen = [];
  /** What the machines do by themselves. */
  function attract(dt) {
    const off = (lane) => Math.abs(me.z - lane.z - (NEAR + FAR) / 2); // how far you are from where one stands in a row
    here = lanes.reduce((a, b) => (off(b) < off(a) ? b : a));
    const lit = sat(2.1 - off(here) / 140); // half way between two rows the lamps have faded out, and go on to the other one
    const at = (me.x - here.x0) / SPACING; // which place in the row you are at
    lamps.forEach((l, k) => { // and a lamp's machines are k, k + 3, k + 6 ...
      const i = k + 3 * Math.round((at - k) / 3);
      const s = i >= 0 && i <= here.to - here.from && spots[here.from + i];
      l.intensity = s ? 3000 * lit * s.on * (0.4 + 0.6 * sat(2 - 2.4 * Math.abs(at - i))) * sat(3 - 2 * Math.abs(at - i)) * (calm ? 1 : 0.85 + 0.15 * Math.sin(t * 2 + i)) : 0;
      if (s) { l.position.set(s.x, 200, s.z + 70); l.color.copy(s.accent); }
    });
    for (const l of sides) l.position.z += (me.lane.z + 280 - l.position.z) * Math.min(1, dt * 3);
    for (const s of machines) if (s.m && s.down) {
      s.own.field.material.color.lerp(s === sel ? WHITE : DIM, Math.min(1, dt * 7)); // the one you stand at lights up
      if (s.on < 1) { s.on = Math.min(1, s.on + dt * 2); s.own.screen.material.color.setScalar(s.on); shine(s); }
      if (!calm && s.lane === here && Math.abs(s.x - me.x) < SPACING * 1.5) s.caps.forEach((cap, i) => {
        const on = +(Math.sin(t * 5 + i * 2.1 + s.phase) > 0.3);
        if (on !== cap.on) { cap.on = on; shown = ''; }
      });
    }
    // a backglass takes a moment to paint: only while you stand still, four a second, and every other time it is the one before you
    if (still && t > painted + 0.25) {
      painted = t;
      const turns = sel ? seen.flatMap((s) => [sel, s]) : seen;
      turns[turn++ % turns.length]?.repaint?.(t, calm);
    }
  }

  let long = 0; // for how long something has pointed to the left or the right
  function step(dt) {
    t += dt;
    const way = pad() || Math.sign([...held].reduce((n, code) => n + WAYS[code], 0));
    long = way ? long + dt : 0;
    if (long > 0.35 && Math.hypot(goal().x - me.x, goal().z - me.z) < SPACING * 0.6) walk(way); // it is held: on and on
    const picked = me.near ? spots[Math.round(me.to)] : null;
    if (picked !== sel || me.lane !== told) {
      stand.wrong = picked === stand ? stand.wrong : '';
      [sel, told] = [picked, me.lane];
      tell();
    }
    // you set off and stop softly, and a long way is covered faster
    const to = goal();
    if (calm && Math.hypot(to.x - me.x, to.z - me.z) > SPACING * 2) Object.assign(me, to, { hop: null });
    const far = to.x - me.x;
    const top = Math.max(420, Math.abs(far) * 1.4);
    if (drag?.on) me.vx = far * 20; else me.vx += (Math.max(-top, Math.min(top, far * 6)) - me.vx) * Math.min(1, dt * 24);
    me.x += me.vx * dt;
    me.vz += ((to.z - me.z) * 25 - me.vz * 10) * dt; // like a spring that does not swing
    me.z += me.vz * dt;
    me.leaving &&= me.leaving + dt;
    const busy = settle(dt);
    still = !busy && !drag && !me.leaving && Math.abs(me.vx) < 2 && Math.abs(me.vz) < 2 && Math.abs(to.z - me.z) < 1;
    if (still) me.hop = null;
    attract(dt);
    me.bob += Math.abs(me.vx) * dt * 0.035;
    const stride = calm || me.hop ? 0 : sat(Math.abs(me.vx) / 200);
    // the way to another row leads over the machines in between, in an arc
    const [y, by] = LOOK[me.near ? 'near' : 'far'];
    look.y += (y - look.y) * Math.min(1, dt * 4);
    look.by += (by - look.by) * Math.min(1, dt * 4);
    const part = me.hop ? sat((me.z - me.hop.z) / (to.z - me.hop.z)) : 1;
    const arc = 4 * part * (1 - part);
    me.y = (me.hop ? me.hop.y + (EYE - me.hop.y) * part : EYE) + OVER * arc;
    const thud = calm ? 0 : jolt.by * Math.exp(-10 * jolt.t) * Math.sin(42 * jolt.t); // the floor gives way, and comes back
    camera.position.set(me.x, me.y + Math.sin(me.bob) * 1.6 * stride + Math.min(1, me.leaving / 0.6) * 6 - thud, me.z);
    camera.lookAt(me.x + (calm ? 0 : Math.max(-40, Math.min(40, me.vx * 0.08))), look.y + (LOOK.far[0] - look.y) * arc, me.z - look.by - (LOOK.far[1] - look.by) * arc);
  }

  /** What cabinets have in common is drawn only where you can see one, and what stands on a table only in the row you are in or on your way to.
   *  Its playfield can be seen in the next row too. Further on the cabinets in between hide it, unless you see them `all` from above. */
  function show(all) {
    for (const l of lots) l.count = 0;
    const put = (l, at, color) => { if (l.count < l.instanceMatrix.count) { l.setMatrixAt(l.count, at); l.setColorAt(l.count++, color); } };
    for (const s of seen) {
      const close = s.lane === here || s.lane === me.lane;
      s.own.solid.visible = close && !!s.m;
      s.own.clear.visible = close && s.panes;
      s.own.field.visible = all || close || !!s.fall || s.lane.n < Math.max(here.n, me.lane.n) + 2;
      for (const l of s.alike) put(l, s.body.matrix, l.material === M.plastic ? s.trim : WHITE);
      if (close) for (const cap of s.caps) put(domes, spare4.multiplyMatrices(s.body.matrix, cap.at), s.lamp[cap.on]);
    }
    for (const l of lots) l.instanceMatrix.needsUpdate = l.instanceColor.needsUpdate = true;
    for (const s of machines) if (!seen.includes(s)) s.skin = null; // the scoreboard forgets its glass then: see dressUp()
  }
  const sight = new THREE.Frustum();
  const lens = new THREE.Matrix4();
  const spare4 = new THREE.Matrix4();
  function draw() {
    camera.updateMatrixWorld();
    sight.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    seen = machines.filter((s) => s.here && (renderer.shadowMap.needsUpdate || sight.intersectsBox(s.room))); // the shadows are drawn once, those of all machines
    const all = !!me.hop || renderer.shadowMap.needsUpdate;
    const now = [here.n, me.lane.n, all, ...seen.map((s) => s.id + (s.fall ? '+' : ''))].join();
    if (now !== shown) { shown = now; show(all); }
    renderer.render(scene, camera);
  }
  function resize() {
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 74 : 58;
    camera.updateProjectionMatrix();
  }

  /**
   * A computer that is too slow for this gets a coarser picture instead of a jerky one. That is looked at while you walk, once
   * all machines are on. A step that was no help is taken back, and was the last.
   */
  const pace = { n: 0, sum: 0, before: null, done: false };
  function keepPace(dt) {
    if (pace.done || still || dt > 0.25 || machines.some((s) => !s.m && !s.wrong)) return;
    pace.n++;
    pace.sum += dt;
    if (pace.sum < 1.5) return;
    const [took, fine] = [pace.sum / pace.n, renderer.getPixelRatio()];
    const less = FINE.find((v) => v < fine);
    pace.n = pace.sum = 0;
    if (pace.before && took > pace.before.took * 0.9) {
      pace.done = true;
      renderer.setPixelRatio(pace.before.fine);
    } else if (took > 1 / 54 && less) {
      pace.before = { took, fine };
      renderer.setPixelRatio(less);
    } else pace.before = null;
  }
  // How well this device keeps up with the room (render/meter.js), told to the site when the visitor goes on: to a table, or
  // away. Only the pictures of walking count, once every machine stands: a room that stands still is given half of them.
  const gauge = new Meter();
  const device = host(renderer.getContext());
  /** least: seconds of pictures there must be, or it waits for more. */
  const reckon = (least) => {
    const got = gauge.report(least);
    if (!got) return null;
    gauge.clear();
    const said = { game: 'pinball', level: 'arcade', mode: 'room', non_interaction: true, ...got, dpr: renderer.getPixelRatio(), held: pace.done, ...described(device, renderer.domElement) };
    stat('game_perf', said);
    return said;
  };
  const away = () => { reckon(); gauge.skip(); flush(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  window.addEventListener('pagehide', away);

  let then = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, (now - then) / 1000);
    if (still && dt < 1 / 32) return; // for a few blinking lamps half the pictures will do, and a laptop stays cool
    then = now;
    const counts = !still && !machines.some((s) => !s.m && !s.wrong);
    keepPace(dt);
    const t0 = performance.now();
    step(Math.min(0.05, dt));
    const t1 = performance.now();
    draw();
    if (!counts) return gauge.skip();
    const { calls, triangles } = renderer.info.render;
    gauge.frame(dt, t1 - t0, performance.now() - t1, calls, triangles);
  }

  // ---- the machines come down from the ceiling ----
  /** Put the shapes of a machine that is on its way down where it is just now. */
  function pose(s) {
    const { y, hit, lean } = s.fall;
    const squash = hit ? 0.07 * Math.exp(-14 * hit) * Math.cos(34 * hit) : 0; // it gives, and swings back
    const high = y / DROP;
    s.body.position.y = y;
    s.body.rotation.set(lean[0] * high, 0, lean[1] * high); // askew up there, and upright when it arrives
    s.body.scale.set(1 + squash / 2, 1 - squash, 1 + squash / 2);
    s.body.updateMatrix();
    darks.setMatrixAt(spots.indexOf(s), dark(s, 0.35 + 0.65 * (1 - high)));
    darks.instanceMatrix.needsUpdate = true;
    shown = '';
  }
  /** It touches the floor: from now on it counts, and is switched on if it can be. */
  function touch(s) {
    s.down = true;
    landed++;
    count();
    if (calm) return;
    s.ring = 0;
    const far = Math.hypot(s.x - me.x, s.z - me.z);
    // nothing is put by while the page may not sound: it would all go off at once later
    if (audio.ctx?.state === 'running') audio.play('crashDown', { slot: s.id, near: Math.max(0.2, 1 / (1 + (far / 450) ** 2)), pan: Math.max(-1, Math.min(1, (s.x - me.x) / 400)) });
    Object.assign(jolt, { by: Math.min(4, jolt.by * Math.exp(-10 * jolt.t) + 3.5 / (1 + (far / 300) ** 2)), t: 0 });
  }
  /** It stands still, and casts its shadow. */
  function rest(s) {
    s.fall = null;
    s.body.position.y = 0;
    s.body.rotation.set(0, 0, 0);
    s.body.scale.setScalar(1);
    s.body.updateMatrix();
    darks.setMatrixAt(spots.indexOf(s), dark(s));
    darks.instanceMatrix.needsUpdate = true;
    const { wood, field, solid } = s.own;
    wood.castShadow = field.castShadow = solid.castShadow = true;
    renderer.shadowMap.needsUpdate = true;
    shown = '';
  }
  const due = []; // loaded, and waiting for their turn to come down
  let gap = 0; // s until the next one may
  /** A machine is loaded, or will not load (then it comes bare): it falls into its place. Whoever wants no motion finds it standing there. */
  function arrive(s) {
    if (!calm) { due.push(s); return; }
    s.here = s.body.visible = true;
    touch(s);
    rest(s);
  }
  /** Move what is on its way down or has just landed. Says whether any of that is still going on. */
  function settle(dt) {
    let busy = due.length > 0;
    gap -= dt;
    if (busy && gap <= 0) {
      const s = due.shift();
      gap = APART;
      s.here = s.body.visible = true;
      s.fall = { y: DROP, v: 0, hit: 0, lean: [0.06 * (Math.random() - 0.5), 0.09 * (Math.random() - 0.5)] }; // hit: s since it touched the floor
      pose(s);
    }
    let ringing = false;
    for (let i = 0; i < machines.length; i++) {
      const s = machines[i];
      const f = s.fall;
      if (f) {
        busy = true;
        f.v -= FALL * dt;
        f.y += f.v * dt;
        if (f.y <= 0) {
          f.y = 0;
          if (f.hit) f.v = 0; else { f.v *= -HOP; f.hit = 1e-6; touch(s); }
        }
        if (f.hit) f.hit += dt;
        if (f.hit > 0.45 && !f.y) rest(s); else pose(s);
      }
      if (s.ring == null) continue;
      s.ring += dt / 0.6;
      const k = Math.max(0, 1 - s.ring);
      const size = 120 + 440 * (1 - k * k);
      rings.setMatrixAt(i, k ? lying(s, 0.8, 10, size, size) : NOWHERE);
      rings.setColorAt(i, tone.copy(s.accent).multiplyScalar(0.45 * k * k));
      rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true;
      if (k) ringing = true; else s.ring = null;
    }
    rings.visible = ringing;
    busy ||= ringing;
    jolt.t += dt;
    return busy || jolt.by * Math.exp(-10 * jolt.t) > 0.02;
  }

  const fine = Math.max(0.5, Math.min(1, (Math.sqrt(window.innerWidth * window.innerHeight) * renderer.getPixelRatio()) / 1700));
  let since = performance.now();
  /** Leave time for a picture, if there has been none for a while. */
  const breathe = async () => { if (!document.hidden && performance.now() - since > 8) { await new Promise(requestAnimationFrame); since = performance.now(); } };
  const came = []; // in this order
  /** One after the other, always the nearest to where you have walked meanwhile. */
  async function switchOn() {
    const waiting = [...machines];
    const coming = new Map();
    let few = 2; // at the same time: they share one processor
    while (waiting.length || coming.size) {
      while (waiting.length && coming.size < few) {
        const way = (s) => Math.abs(s.x - me.x) + Math.abs(s.lane.n - me.lane.n) * AISLE;
        const s = waiting.sort((a, b) => way(b) - way(a)).pop();
        coming.set(s, loadMachine(s.id).then((m) => [s, m], (e) => [s, null, e]));
      }
      const [s, m, wrong] = await Promise.race([...coming.values(), new Promise((ok) => setTimeout(ok, 300, []))]);
      if (!s) { few++; continue; } // it is the connection that is slow, then
      coming.delete(s);
      try {
        if (!m) throw wrong;
        for (const steps = dressUp(s, m, renderer, fine); !steps.next().done;) await breathe();
        build(s, m.layout);
        s.m = m;
        s.info = { ...s.info, ...m.manifest };
        came.push(s.id);
      } catch (e) {
        s.wrong = String(e.message || e);
        console.error(`[arcade] ${s.id} would not load`, e);
      }
      arrive(s);
      if (s === sel) tell();
    }
  }

  window.addEventListener('resize', () => { resize(); draw(); });
  resize();
  step(0);
  reach(0.8, 0.98);
  const shaders = renderer.compileAsync(scene, camera); // all of them side by side, not each when it is first needed
  const all = switchOn();
  await shaders;
  reach(1);
  document.body.classList.add('open'); // from here on there is a room to look at
  uiEl.append(hint, card, rowSign, meter, ...(CAN_ADD ? [file] : []), credit(), fade);
  frame(then);
  await all;

  // for automated checks: walk without a keyboard, read what is selected
  window.__arcade = {
    spots, lanes, me, scene, camera, renderer, came, cross, full, audio,
    get selected() { return sel?.id || null; },
    get still() { return still; },
    /** Take a machine away and let it come once more, for the checks. */
    again(id) {
      const s = machines.find((m) => m.id === id);
      if (!s?.down || s.fall) return false;
      landed--;
      Object.assign(s, { down: false, on: 0, ring: null });
      s.own.wood.castShadow = s.own.field.castShadow = s.own.solid.castShadow = false;
      s.own.screen.material.color.setScalar(0);
      s.own.field.material.color.setScalar(0);
      shine(s);
      arrive(s);
      return true;
    },
    walkTo(id) { const i = spots.findIndex((s) => s.id === id); if (i >= 0) goTo(i); return i >= 0; },
    advance(sec) { for (let i = 0; i < Math.round(sec * 60); i++) step(1 / 60); draw(); },
    meter: gauge, tell: reckon,
    play,
  };
}
