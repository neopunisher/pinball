// The cabinet: a plywood body with the machine's art on its sides, steel rails and a lockdown bar around the playfield, a coin
// door, buttons, legs, and the backbox.
import * as THREE from 'three';
import { box, merge, outline, place, plate, seenFrom, sweep, turned } from '../detail.js';
import { disk, emblem, label } from '../draw.js';
import { TILE } from '../grain.js';
import { board, satin } from './walls.js';

const UP = Math.PI / 2; // stands a flat piece up, facing the player
const PLY = 1.8; // how thick the boards are
const OUT = 3.05; // their outside, from the playfield's edge
const TOP = 3.4; // their upper edge, under the steel
const DECK = -0.5; // the wood in the top corners that the toys stand on
const SEAT = 2.6; // plunger.js screws its housing on this far in front of the playfield
const UNDER = -33; // the underside of the body, and the floor: from here on in the room, which is level
const GROUND = -80;
const GLASS = 27; // the middle of the scoreboard, in the backbox

const at = (x, y, z) => new THREE.Vector3(x, y, z);
/** A rectangle with round corners as points for sweep(), its outside to the right: corners front right, back right, back left, front left. */
const loop = (x, z0, z1, r, n = 4) => [0, 1, 2, 3].flatMap((q) => Array.from({ length: n + 1 }, (_, k) => {
  const a = (1 - q - k / n) * UP;
  return at((q < 2 ? x - r : r - x) + r * Math.cos(a), 0, (q % 3 ? z0 + r : z1 - r) + r * Math.sin(a));
}));
/** The same standing up around 0, 0: a frame w × h, seen from the front. */
const frame = (profile, w, h, r, opts) => sweep(profile, loop(w / 2, -h / 2, h / 2, r, opts?.n), { closed: true, steps: 2, ...opts }).rotateX(UP);
const slab = (w, h, thick, r, opts) => plate(outline([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r), thick, { seg: 3, steps: 2, ...opts });

/** Where things are in the room. `to` turns a place there into one on the sloping table. */
function room({ L, tilt }) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return {
    to: new THREE.Matrix4().makeRotationX(-tilt),
    front: (L / 2 + SEAT) * c + 1.35 * s - 0.35,
    head: at(0, (L / 2) * s - 6, -(L / 2) * c - 6), // the backbox
    high: (z, h) => (h - z * s) / c, // how high something h above the playfield is there
  };
}

/** Four boards. Their underside is level, their upper edge follows the table as far as the backbox, which stands on a lower piece. */
function body(view, R, put) {
  const x = view.W / 2 + OUT;
  const [step, back] = [R.head.z + 4, R.head.z - 9.5];
  const top = (z) => (z > step ? R.high(z, TOP) : R.head.y + 2.5);
  const ring = loop(x, back, R.front, 2);
  const cut = (side) => [at(side * x, 0, step + 0.1 * side), at(side * x, 0, step - 0.1 * side)];
  ring.splice(15, 0, ...cut(-1));
  ring.splice(5, 0, ...cut(1));
  const g = sweep([[-PLY, UNDER], [0, UNDER, 0.6], [0, top(R.front), 0.2], [-PLY, top(R.front)]], ring, { closed: true, round: 0, steps: 2 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, UNDER + ((p.getY(i) - UNDER) * (top(p.getZ(i)) - UNDER)) / (top(R.front) - UNDER));
  put(g, board(view, 'cabinet'));
  put(box(2 * x - 2, 1, R.front - back - 2, 0.1, 1), board(view, 'cabinet'), [0, UNDER + 1, (R.front + back) / 2]);
}

/** The wood outside the outline of the playfield, with a moulding where it meets the boards and the backbox. */
function deck(view) {
  const { W, L, layout } = view;
  const wood = board(view, 'cabinet');
  const [x, y] = [W / 2 + OUT - PLY, L / 2 + 1.4];
  const shape = new THREE.Shape([[-x, -L / 2 - 0.6], [x, -L / 2 - 0.6], [x, y], [-x, y]].map(([a, b]) => new THREE.Vector2(a, b)));
  shape.holes.push(new THREE.Path(layout.outline.map(([a, b]) => new THREE.Vector2(a - W / 2, b - L / 2))));
  const g = new THREE.ShapeGeometry(shape);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  view.still(g.rotateX(-UP), wood, [0, DECK, 0]);
  view.still(sweep([[0, DECK - 0.1], [0.7, DECK - 0.1], [0.7, DECK + 0.12, 0.1], [0.3, DECK + 0.5, 0.4], [0, DECK + 0.8, 0.1]], [at(-x, 0, 0), at(-x, 0, -y), at(x, 0, -y), at(x, 0, 0)], { steps: 2 }), wood);
}

/** The steel around the glass: a rail bent over each side, and the lockdown bar the player's hands rest on. */
function rails(view, steel) {
  const [x, z] = [view.W / 2, view.L / 2];
  const ear = z - 4.3; // how far the bar's ends reach back
  for (const s of [-1, 1]) {
    const way = [at(s * x, 0, ear), at(s * x, 0, -z - 2)];
    view.still(sweep([[1, 3.1], [1, 3.78, 0.12], [2.2, 4, 2], [3.4, 3.76, 0.5], [3.4, 1.7, 0.06], [3.12, 1.7, 0.06], [3.12, 3.1]], s > 0 ? way : way.reverse()), steel);
    for (const d of [ear - 2, 0, 3.5 - z]) view.fasten('screw', at(s * (x + 3.38), 2.45, d), 0.3, [0, 0, -s * UP]);
  }
  const ring = loop(x + 0.2, 0, z + 0.2, 0.5, 8);
  view.still(sweep([[0, 2.9], [0, 3.78, 0.12], [1.5, 4.1, 1.6], [3.25, 3.8, 0.55], [3.25, 3.18, 0.1], [2.5, 3.18, 0.1], [2.5, 2.9]], [at(-x - 0.2, 0, ear), ...ring.slice(27), ...ring.slice(0, 9), at(x + 0.2, 0, ear)], { round: 0.08 }), steel);
}

/** Legs of angle iron, bolted on over the corners, on feet that screw in and out. */
function legs(view, R, put, steel) {
  const chrome = view.stock('rail', 'chrome');
  const x = view.W / 2 + OUT;
  const lap = 13; // this much of a leg lies on the body
  const long = UNDER + lap - GROUND - 3;
  const g = sweep([[-5, 0.4], [-0.9, 0.4], [0.4, -0.9], [0.4, -5], [0, -5], [0, -1.06], [-1.06, 0], [-5, 0]], [0, 1.6, lap, long].map((d) => at(d, 0, 0)), { round: 0.06, steps: 1 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // its upper corners are cut off, and it tapers towards the foot
    const d = p.getX(i);
    const k = d < 1.6 ? 0.7 + (0.3 * d) / 1.6 : 1 - 0.4 * Math.max(0, (d - lap) / (long - lap));
    p.setXYZ(i, p.getX(i), 0.4 + (p.getY(i) - 0.4) * k, 0.4 + (p.getZ(i) - 0.4) * k);
  }
  g.rotateZ(-UP);
  const bolt = turned([[0, 0], [1, 0], [1, 0.14, 0.05], [0.62, 0.14], [0.62, 0.52, 0.12], [0, 0.56]], { round: 0, seg: 12, steps: 1 });
  const foot = merge([[turned([[0, 0], [1.7, 0], [1.7, 0.4, 0.2], [0.6, 1, 0.2], [0.45, 1.1], [0.45, 3.4], [0, 3.4]], { round: 0, seg: 16, steps: 2 })], [turned([[0.3, 0], [0.95, 0], [0.95, 0.6, 0.1], [0.3, 0.6]], { round: 0, seg: 6, steps: 1 }), place([0, 2.3, 0])]]);
  [[x, R.front], [x, R.head.z - 9.5], [-x, R.head.z - 9.5], [-x, R.front]].forEach(([a, b], i) => {
    const m = place([a, UNDER + lap, b], [0, i * UP, 0]);
    const on = (piece, mat, spot, turn) => put(piece.clone(), mat, m.clone().multiply(place(spot, turn)));
    on(g, steel);
    for (const y of [-3.4, -9.6]) on(bolt, chrome, [-0.25, y, -0.25], [UP, 0, -UP / 2]);
    on(foot, chrome, [-0.9, -long - 3, -0.9]);
  });
}

/** The coin door: two slots, each with a lit button that gives the coin back, two flaps where it comes out, and a lock. */
function door(view, R, put, steel) {
  const chrome = view.stock('rail', 'chrome');
  const y = -17;
  const on = (g, mat, x, h, out = 0, turn = null) => put(g, mat, place([x, y + h, R.front + out], turn));
  const [w, h] = [21, 16];
  const words = (c) => ['INSERT', 'COINS'].forEach((t, i) => label(c, t, 0, 1.5 * i - 3.9, 1.2, { font: 'Arial, sans-serif', fit: 4.2 }));
  const drawn = view.relief(`coinDoor:${view.skin.palette.accent}`, {
    w, h, deep: 0.25, soft: 0.04, level: 0.5, hollow: 0.7, finish: 'cast', px: 24,
    colour(c) {
      c.fillStyle = '#34363c';
      c.fillRect(-w / 2, -h / 2, w, h);
      c.fillStyle = '#050506';
      for (const x of [-4.6, 4.6]) { c.fillRect(x - 0.2, -5.6, 0.4, 2.6); c.fillRect(x - 1.7, 2.6, 3.4, 3); }
      c.fillStyle = view.skin.palette.accent;
      words(c);
    },
  }, (c) => {
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 0.35;
    c.strokeRect(-w / 2 + 0.7, -h / 2 + 0.7, w - 1.4, h - 1.4);
    words(c);
    c.fillStyle = '#000';
    for (const x of [-4.6, 4.6]) { c.fillRect(x - 0.2, -5.6, 0.4, 2.6); c.fillRect(x - 1.7, 2.6, 3.4, 3); }
  });
  on(frame([[0, 0], [0, 0.55, 0.2], [-0.7, 0.8, 0.2], [-1.6, 0.45, 0.1], [-1.6, 0]], w + 3, h + 3, 1.8, { n: 6 }), steel, 0, 0);
  on(seenFrom(slab(w, h, 0.35, 0.5)).rotateX(UP), view.mat({ color: drawn ? '#ffffff' : '#34363c', roughness: 0.7 }, { relief: drawn }), 0, 0);
  const price = view.relief('price', { w: 2.4, deep: 0.1, soft: 0.03, hollow: 0.5, px: 48, colour(c) { c.fillStyle = '#fff'; c.fillRect(-2, -2, 4, 4); c.fillStyle = '#5a0d06'; label(c, '25¢', 0, 0, 0.9, { font: 'Arial, sans-serif', fit: 1.8 }); } }, () => {});
  const lit = view.mat({ color: '#ff5a36', roughness: 0.3, emissive: '#ff4a22', emissiveIntensity: 0.45 }, { relief: price });
  for (const x of [-4.6, 4.6]) {
    on(frame([[0, 0], [0, 0.45, 0.15], [-0.45, 0.45, 0.15], [-0.45, 0]], 4, 6.4, 0.5, { n: 2 }), chrome, x, 3.1, 0.3);
    on(seenFrom(slab(2.5, 2.3, 0.35, 0.3, { round: 0.12 })).rotateX(UP), lit, x, 1.6, 0.3);
    on(box(3.2, 2.7, 0.22, 0.08, 1), steel, x, -4.1, 0.55, [-0.12, 0, 0]);
  }
  on(merge([[turned([[0, 0], [0.95, 0], [0.95, 0.3, 0.12], [0.6, 0.4, 0.1], [0.55, 0.3], [0, 0.3]], { round: 0, seg: 20, steps: 1 })], [box(0.16, 0.05, 0.7, 0.02, 1), place([0, 0.31, 0])]]).rotateX(UP), chrome, 8.4, -4, 0.35);
}

/** A button in the wood: a steel ring, and a cap that is dished for a finger. It points up. */
const ring = (r) => turned([[r + 0.75, 0], [r + 0.75, 0.16, 0.08], [r + 0.3, 0.36, 0.15], [r + 0.06, 0.3, 0.05], [r + 0.06, 0]], { round: 0, seg: 28, steps: 2 });
const cap = (r) => turned([[r, 0], [r, 0.62, 0.16], [r * 0.7, 0.62, 0.4], [0, 0.5]], { round: 0, seg: 24, steps: 2 });

/** The start button on the front, and a flipper button on each side. */
function buttons(view, root, R, put) {
  const chrome = view.stock('rail', 'chrome');
  const M = view.skin.materials;
  const front = R.to.clone().multiply(place([-21, -11.5, R.front], [UP, 0, 0]));
  view.still(ring(1.35), chrome, front);
  const word = view.relief('start', { w: 2.7, deep: 0.08, soft: 0.02, hollow: 0.5, px: 72, colour(c) { c.fillStyle = '#fff'; c.fillRect(-2, -2, 4, 4); c.fillStyle = '#0a2408'; label(c, 'START', 0, 0, 0.8, { font: 'Arial, sans-serif', fit: 2.2 }); } }, () => {});
  const start = new THREE.Mesh(seenFrom(cap(1.35)), view.mat({ color: '#c9ffb0', roughness: 0.3, emissive: '#8dff5a' }, { relief: word }));
  start.applyMatrix4(front);

  const spot = at(view.W / 2 + OUT, -1.3, view.L / 2 - 9);
  const press = at(0.42, 0, 0);
  const sides = [-1, 1].map((s) => place([s * spot.x, spot.y, spot.z], [0, 0, -s * UP]));
  for (const m of sides) view.still(ring(1.25), chrome, m);
  const g = merge(sides.map((m) => [cap(1.25), m]));
  g.morphAttributes.position = [-1, 1].map((s) => { // left pressed, right pressed
    const p = g.attributes.position.clone();
    for (let i = 0; i < p.count; i++) if (p.getX(i) * s > 0) p.setX(i, p.getX(i) - s * press.x);
    return p;
  });
  const flip = new THREE.Mesh(g, view.mat({ color: M.flipperRubber?.color || M.sling.color, roughness: 0.3 }, {}, 'plastic'));
  root.add(start, flip);
  view.dyn.cabinet = { start, flip };
}

/** What is printed on the sides: the emblem before rays, and the machine's name in two halves around it. */
function art(view, R, put) {
  const { palette: P, backbox: B, name } = view.skin;
  const [w, h] = [106, 28];
  const words = (B.title || name || '').toUpperCase().split(' ');
  const half = Math.ceil(words.length / 2);
  const text = [words.slice(0, half).join(' '), words.slice(half).join(' ') || words[0]];
  const drawn = view.relief(`side:${[view.emblem, ...text, B.font, P.bg1, P.bg2, P.accent, P.accent2]}`, {
    w, h, deep: 0.05, soft: 0.1, hollow: 0.2, finish: null, px: 4.8,
    colour(c) {
      const sky = c.createLinearGradient(0, -h / 2, 0, h / 2);
      sky.addColorStop(0, P.bg1);
      sky.addColorStop(1, P.bg2);
      c.fillStyle = sky;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.globalAlpha = 0.3;
      c.fillStyle = P.accent2;
      for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; c.beginPath(); c.moveTo(0, 0); c.lineTo(90 * Math.cos(a), 90 * Math.sin(a)); c.lineTo(90 * Math.cos(a + 0.13), 90 * Math.sin(a + 0.13)); c.fill(); }
      c.globalAlpha = 1;
      c.fillStyle = P.accent2;
      c.fillRect(-w / 2, h / 2 - 3.4, w, 1.2);
      c.fillStyle = P.accent;
      c.fillRect(-w / 2, h / 2 - 1.8, w, 0.8);
      for (const [r, tone] of [[12.4, P.accent], [11.4, P.bg2]]) { c.fillStyle = tone; disk(c, 0, 0, r); }
      c.fillStyle = P.accent;
      emblem(c, view.emblem, 0, 0, 8.6);
      text.forEach((t, i) => {
        for (const [d, tone] of [[0.5, P.bg2], [0, P.accent]]) { c.fillStyle = tone; label(c, t, (i ? 1 : -1) * 32.5 + d, d - 1, 9.5, { font: B.font, fit: 36 }); }
      });
    },
  }, () => {});
  if (!drawn) return;
  const mat = view.mat({ color: '#ffffff', roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.1 }, { relief: drawn });
  const x = view.W / 2 + OUT + 0.03;
  const [z0, z1] = [R.head.z + 6.5, R.front - 6.5];
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 10, 1); // it widens with the board
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const z = z0 + (z1 - z0) * (p.getX(i) * -s + 0.5);
      p.setXYZ(i, s * x, uv.getY(i) > 0.5 ? R.high(z, 1) : UNDER + 1.6, z);
    }
    g.computeVertexNormals();
    put(g, mat);
  }
}

/** The backbox: a rounded box on the back of the body, a moulding around the glass, and loudspeakers beside it. */
function head(view, R, put) {
  const [w, h] = [view.W + 4.8, ((view.W + 4.8) * 660) / 1024]; // the glass
  const on = (g, mat, x, y, z, turn = null) => put(g, mat, place([x, R.head.y + y, R.head.z + z], turn));
  const { frame: tone } = view.skin.backbox;
  on(box(w + 11.6, 49, 13.5, 0.9, 2), board(view, 'cabinet'), 0, 26.5, -2.25);
  on(frame([[-0.3, 0.1], [-0.3, 0.8, 0.12], [0.3, 1.1, 0.2], [0.75, 0.75, 0.1], [1.2, 0.95, 0.2], [1.5, 0]], w, h, 0.4, { n: 2 }), view.mat({ color: tone, roughness: 0.6, metalness: 0.4, emissive: tone, emissiveIntensity: 0.1 }, {}, 'rail'), 0, GLASS, 4.5);
  const holes = view.relief('grille', { w: 1.2, deep: 0.2, soft: 0.02, level: 0.8, hollow: 0.9, finish: null, px: 64, tiled: true, colour(c) { c.fillStyle = '#000'; for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) disk(c, x, y, 0.27); } }, (c) => { c.fillStyle = '#000'; for (const [x, y] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) disk(c, x, y, 0.27); });
  const mesh = view.mat({ color: holes ? '#9aa0a8' : '#2a2b30', roughness: 0.5, metalness: holes ? 1 : 0 }, { relief: holes });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 3.3);
    const g = slab(2.6, 30, 0.2, 1.1, { round: 0.05, steps: 1 });
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * TILE) / 1.2, (uv.getY(i) * TILE) / 1.2);
    on(g.rotateX(UP), mesh, x, GLASS, 4.45);
    on(frame([[0.3, 0], [0.3, 0.3, 0.1], [0, 0.45, 0.12], [-0.2, 0.3, 0.08], [-0.2, 0]], 2.6, 30, 1.1), view.stock('rail', 'chrome'), x, GLASS, 4.5);
  }
}

export default {
  build(view, root) {
    const R = room(view);
    const steel = satin(view);
    /** Put a piece down in the room. */
    const put = (g, mat, spot = null, turn = null) => view.still(g, mat, R.to.clone().multiply(spot?.isMatrix4 ? spot : place(spot, turn)));
    body(view, R, put);
    deck(view);
    rails(view, steel);
    legs(view, R, put, steel);
    door(view, R, put, steel);
    buttons(view, root, R, put);
    art(view, R, put);
    head(view, R, put);
    // a block that brings the front board square to the plunger, for its housing
    view.still(box(5, 4.2, 1.2, 0.3, 2), steel, view.P((view.physics.plunger.x0 + view.physics.plunger.x1) / 2, 0.6 - SEAT, 1));
  },
  update(view, { t }) {
    const { start, flip } = view.dyn.cabinet;
    const waiting = view.game.state.mode === 'attract' || view.game.state.mode === 'over';
    start.material.emissiveIntensity = waiting ? 0.55 + 0.4 * Math.sin(t * 5) : 0.2;
    for (const f of view.physics.flippers) flip.morphTargetInfluences[f.def.key === 'left' ? 0 : 1] = f.pressed ? 1 : 0;
  },
};

/** What the machine stands on, and whatever a skin adds to the room. */
export function buildWorld(view) {
  view.world.parent?.remove(view.world);
  view.disposeGroup(view.world);
  const w = (view.world = new THREE.Group());
  view.scene.add(w);
  const fc = document.createElement('canvas');
  fc.width = fc.height = 256;
  const x = fc.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, opacity: 0.2, depthWrite: false })); // a faint pool of light in a dark room
  floor.material.userData.ownMap = true;
  floor.rotation.x = -UP;
  floor.position.y = GROUND + 0.1;
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShadowMaterial({ opacity: 0.35 }));
  shade.rotation.x = -UP;
  shade.position.y = GROUND;
  shade.receiveShadow = true;
  if (!view.skin.room) w.add(floor, shade); // or it has a floor of its own
  view.skin.decorate?.({ THREE, world: w, view });
}

/** The middle of the scoreboard's glass. */
export const glassAt = (view) => room(view).head.add(at(0, GLASS, 4.95));

/** The scoreboard's glass. view.drawBackbox() paints it. */
export function buildBackbox(view) {
  const wide = view.W + 4.8;
  view.bbCanvas = document.createElement('canvas');
  view.bbCanvas.width = Math.round(1024 * view.tier.board); // a phone has fewer pixels to show it on: see Board.draw() in scoreboard.js
  view.bbCanvas.height = Math.round(660 * view.tier.board);
  view.bbTex = new THREE.CanvasTexture(view.bbCanvas);
  view.bbTex.colorSpace = THREE.SRGBColorSpace;
  view.bbTex.anisotropy = 4;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(wide, (wide * 660) / 1024), new THREE.MeshBasicMaterial({ map: view.bbTex, toneMapped: false }));
  glass.material.userData.ownMap = true;
  glass.position.copy(glassAt(view));
  view.world.add(glass);
  view.bbKey = '';
}

/**
 * The sheet of glass over the table. All there is to see of it is what it mirrors: the lit scoreboard, upside down and faint
 * over the far end of the playfield, as strong as real glass shows it from where the camera stands. Only the player's camera
 * sees it (layer 2), and only from above.
 */
export function buildPane(view) {
  view.pane = null;
  if (!view.quality.glass || !view.pbrOn || view.skin.render?.pane === false) return;
  const { geometry: { parameters: { width, height } } } = view.screen;
  const into = { value: new THREE.Matrix4() };
  const pane = (view.pane = new THREE.Mesh(new THREE.PlaneGeometry(view.W + 1, view.L).rotateX(-UP), new THREE.ShaderMaterial({
    name: 'Pane',
    uniforms: { tBoard: { value: view.bbTex }, uInto: into, uSize: { value: new THREE.Vector2(width, height) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vAt;
      varying vec3 vUp;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        vUp = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0);
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `uniform sampler2D tBoard;
      uniform mat4 uInto; // from the room to the board's own glass
      uniform vec2 uSize;
      varying vec3 vAt;
      varying vec3 vUp;
      void main() {
        vec3 up = normalize(vUp);
        vec3 see = normalize(vAt - cameraPosition);
        vec3 from = (uInto * vec4(vAt, 1.0)).xyz;
        vec3 way = mat3(uInto) * reflect(see, up);
        if (way.z > -0.001) discard;
        vec2 uv = (from.xy - way.xy * from.z / way.z) / uSize + 0.5;
        vec2 in2 = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - uv);
        float much = in2.x * in2.y;
        if (much <= 0.0) discard;
        float mirrors = 0.08 + 0.92 * pow(1.0 - clamp(-dot(see, up), 0.0, 1.0), 5.0); // both faces of the glass
        gl_FragColor = vec4(texture2D(tBoard, uv, 1.0).rgb * min(0.3, mirrors) * much, 1.0);
      }`,
  })));
  pane.position.y = TOP + 0.3;
  pane.renderOrder = 4;
  pane.layers.set(2);
  view.camera.layers.enable(2);
  pane.onBeforeRender = () => into.value.copy(view.screen.matrixWorld).invert();
  view.tableRoot.add(pane);
}
