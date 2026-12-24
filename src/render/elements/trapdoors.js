// Trapdoor: a printed door in a screwed steel frame, over a lit box lined with ribs, and below it a strip of lamps that run
// while it is open, with a little counter in their middle. And the lid under which balls come up again, also for roulettes.
import * as THREE from 'three';
import { LID, LIP, STRIP, THICK } from '../../core/elements/trapdoors.js';
import { box, disc, merge, place, plate, rod, seenFrom, turned } from '../detail.js';
import { emblem, label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { PLY, bezel, mesh, printed, sawn } from './bowls.js';
import { INK, pit } from './kickbacks.js';

const PIT = 3.6; // cm: how deep the box is
const FRAME = 0.42; // how wide the steel around the opening
const LAMP = 0.34;

/** A rectangle with round corners around 0, 0 as a THREE.Shape or, to cut out of one, a THREE.Path. */
function round(w, d, r, Kind = THREE.Shape) {
  const s = new Kind();
  const [x, y] = [w / 2 - r, d / 2 - r];
  for (const [cx, cy, a] of [[x, -y, -1], [x, y, 0], [-x, y, 1], [-x, -y, 2]]) s.absarc(cx, cy, r, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2);
  s.closePath();
  return s;
}

// ---- where balls come up -----------------------------------------------------

/** The hole at `out` with its sprung lid. swing() moves it. */
export function exit(view, out, root) {
  const { x, y, angle } = out;
  const pal = view.skin.palette;
  sawn(view, x, y, LID);
  bezel(view, x, y, LID, 4);
  view.still(new THREE.CylinderGeometry(LID - 0.02, LID - 0.02, 4, 24, 1, true).translate(0, PLY - 2, 0), pit(view), view.P(x, y), null, false);
  const R = LID - 0.07;
  const g = seenFrom(merge([[disc(R, 0.16, 0.05, R, { seg: 32, steps: 1 })], [rod([new THREE.Vector3(-R, 0.1, -0.5), new THREE.Vector3(-R, 0.1, 0.5)], 0.13, { seg: 8, bend: 0 })]]), 'top', [2 * LID, 2 * LID]).translate(R, -0.16, 0);
  const lid = mesh(g, printed(view, { roughness: 0.35, metalness: 0.75 }, `lid:${pal.accent}`, { w: 2 * LID, deep: 0.07, soft: 0.03, worn: 0.5, finish: 'brushed' }, (c) => {
    c.fillStyle = '#c9ced6';
    c.fillRect(-2, -2, 4, 4);
    c.fillStyle = pal.accent;
    for (const s of [-0.65, 0, 0.65]) { c.beginPath(); c.moveTo(s - 0.05, -0.62); c.lineTo(s + 0.5, 0); c.lineTo(s - 0.05, 0.62); c.lineTo(s - 0.35, 0.62); c.lineTo(s + 0.2, 0); c.lineTo(s - 0.35, -0.62); c.fill(); }
  }, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 0.1;
    c.beginPath();
    c.arc(0, 0, R - 0.22, 0, 7);
    c.stroke();
    c.fillStyle = '#000';
    for (const s of [-0.65, 0, 0.65]) { c.beginPath(); c.moveTo(s - 0.05, -0.62); c.lineTo(s + 0.5, 0); c.lineTo(s - 0.05, 0.62); c.lineTo(s - 0.35, 0.62); c.lineTo(s + 0.2, 0); c.lineTo(s - 0.35, -0.62); c.fill(); }
  }));
  const turn = new THREE.Group(); // it opens away from where the ball goes, hinged behind it
  turn.position.copy(view.P(x - R * Math.cos(angle), y - R * Math.sin(angle), 0.02));
  turn.rotation.y = angle;
  turn.add(lid);
  root.add(turn);
  return lid;
}
/** Up as a ball comes, then it falls back and claps once more. */
export function swing(lid, since) {
  const t = since - 0.24;
  lid.rotation.z = 1.25 * (since < 0 || since > 1 ? 0 : since < 0.05 ? since / 0.05 : t < 0 ? 1 : t < 0.16 ? 1 - (t / 0.16) ** 2 : Math.max(0, 0.12 * Math.sin(((t - 0.16) / 0.14) * Math.PI)) * (t < 0.3 ? 1 : 0));
}

// ---- the door ----------------------------------------------------------------

/** What is printed on the door: stripes at its ends, a border, and the text or emblems. */
function printing(view, c, w, d) {
  const pal = view.skin.palette;
  const text = c.text ? String(c.text).toUpperCase() : null;
  const signs = (g) => { if (text) label(g, text, 0, 0, Math.min(2.2, d * 0.5), { fit: w - 4.6 }); else for (const k of [-1, 0, 1]) emblem(g, view.emblem, k * w * 0.2, 0, d * (k ? 0.22 : 0.32)); };
  const stripes = (g) => {
    g.save();
    g.beginPath();
    for (const k of [-1, 1]) g.rect(k > 0 ? w / 2 - 1.85 : -w / 2 + 0.35, -d / 2 + 0.35, 1.5, d - 0.7);
    g.clip();
    g.beginPath();
    for (let s = -w; s < w; s += 1.1) { g.moveTo(s, d); g.lineTo(s + 0.55, d); g.lineTo(s + 0.55 + 2 * d, -d); g.lineTo(s + 2 * d, -d); }
    g.fill();
    g.restore();
  };
  const frame = (g, x, wide) => { g.lineWidth = wide; g.strokeRect(-w / 2 + x, -d / 2 + x, w - 2 * x, d - 2 * x); };
  return printed(view, { roughness: 0.3, clearcoat: 0.6 }, `door:${text}:${view.emblem}:${pal.accent}:${pal.accent2}:${w}:${d}`, { w, h: d, deep: 0.09, soft: 0.03, hollow: 0.5, worn: 0.35, finish: 'plastic' }, (g) => {
    g.fillStyle = pal.accent;
    g.fillRect(-w / 2, -d / 2, w, d);
    g.fillStyle = INK;
    stripes(g);
    g.strokeStyle = '#fff6dc';
    frame(g, 0.24, 0.12);
    g.fillStyle = INK;
    g.save();
    g.translate(0.07, 0.07);
    signs(g);
    g.restore();
    g.fillStyle = '#fff6dc';
    signs(g);
  }, (g) => {
    g.fillStyle = g.strokeStyle = '#fff';
    signs(g);
    frame(g, 0.24, 0.12);
    g.fillStyle = '#5a5a5a';
    stripes(g);
  });
}

/** Four walls and a floor, seen from inside. */
function inside(w, d, deep) {
  const wall = (len, x, z, turn) => [new THREE.PlaneGeometry(len, deep), place([x, -deep / 2, z], [0, turn, 0])];
  return merge([wall(w, 0, -d / 2, 0), wall(w, 0, d / 2, Math.PI), wall(d, -w / 2, 0, Math.PI / 2), wall(d, w / 2, 0, -Math.PI / 2), [new THREE.PlaneGeometry(w, d), place([0, -deep, 0], [-Math.PI / 2, 0, 0])]]);
}

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
/** The counter: seven bars a digit, drawn anew only when it counts. */
function count(n) {
  const { c, it } = n;
  const [w, h] = [c.canvas.width, c.canvas.height];
  c.fillStyle = '#120806';
  c.fillRect(0, 0, w, h);
  const digit = (ch, x) => {
    const [a, b] = [h * 0.3, h * 0.34];
    const bars = { a: [0, 0, a, 0], b: [a, 0, a, b], c: [a, b, a, 2 * b], d: [0, 2 * b, a, 2 * b], e: [0, b, 0, 2 * b], f: [0, 0, 0, b], g: [0, b, a, b] };
    c.lineWidth = h * 0.09;
    c.lineCap = 'round';
    for (const [k, [x0, y0, x1, y1]] of Object.entries(bars)) {
      c.strokeStyle = SEG[ch]?.includes(k) ? n.ink : 'rgba(255,255,255,0.06)';
      c.beginPath();
      c.moveTo(x + x0 + (x1 - x0) * 0.12, h * 0.16 + y0 + (y1 - y0) * 0.12);
      c.lineTo(x + x1 - (x1 - x0) * 0.12, h * 0.16 + y1 - (y1 - y0) * 0.12);
      c.stroke();
    }
  };
  const two = (v) => String(Math.min(99, v)).padStart(2, ' ');
  [...two(it.n)].forEach((ch, i) => digit(ch, w * 0.07 + i * h * 0.48));
  [...two(it.count)].forEach((ch, i) => digit(ch, w * 0.6 + i * h * 0.48));
  c.strokeStyle = n.ink;
  c.lineWidth = h * 0.07;
  c.beginPath();
  c.moveTo(w * 0.465, h * 0.84);
  c.lineTo(w * 0.545, h * 0.16);
  c.stroke();
  n.screen.map.needsUpdate = true;
}

export default {
  build(view, it, root) {
    const { x, y, w, d, to, lamps = true } = it.cfg;
    const pal = view.skin.palette;
    const chrome = view.stock('rail', 'chrome');
    const all = d + LIP;
    const at = view.P(x, y - LIP / 2);

    // the box: ribbed sides in the second colour, lit from within, and the sawn edge of the wood above them
    const lining = view.mat({ color: new THREE.Color(pal.accent2).multiplyScalar(0.55), roughness: 0.45, emissive: pal.accent2, emissiveIntensity: 1 }, { relief: view.relief('lining', { w: 1, deep: 0.12, soft: 0.06, hollow: 0.7, tiled: true, finish: 'plastic' }, (c) => { c.fillStyle = '#fff'; c.fillRect(-0.5, -0.25, 1, 0.5); }) });
    for (const m of [lining.map, lining.normalMap, lining.roughnessMap]) if (m) { m.wrapS = m.wrapT = THREE.RepeatWrapping; }
    const lined = inside(w, d, PIT);
    const { uv, position: p, normal: nn } = lined.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, nn.getY(i) > 0.5 ? p.getX(i) : p.getX(i) + p.getZ(i), nn.getY(i) > 0.5 ? p.getZ(i) : p.getY(i));
    const hollow = mesh(lined, lining, false);
    hollow.position.copy(view.P(x, y));
    root.add(hollow);
    view.still(box(w, 0.06, LIP, 0.02, 1), pit(view), view.P(x, y - d / 2 - LIP / 2, -2 * THICK - 0.09), null, false);

    const shape = round(w + 2 * FRAME, all + 2 * FRAME, 0.4);
    shape.holes.push(round(w, all, 0.06, THREE.Path));
    view.still(plate(shape, 0.09, { round: 0.04, steps: 1, seg: 4 }), chrome, at);
    for (const [k, l] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 1]]) view.fasten('screw', view.P(x + k * (w / 2 + FRAME / 2), y - LIP / 2 + l * (all / 2 + FRAME / 2 - 0.02), 0.07), 0.15);

    // the door turns about its hinge: the long end lies up the table from there, the lip on the player's side
    const door = new THREE.Group();
    door.position.copy(view.P(x, y - d / 2, -THICK));
    const [W, D] = [w - 0.12, d - 0.08];
    const top = mesh(seenFrom(box(W, 2 * THICK, D, 0.06, 2)).translate(0, -THICK, -D / 2), printing(view, it.cfg, W, D));
    const iron = mesh(merge([
      [rod([new THREE.Vector3(-W / 2, 0, 0), new THREE.Vector3(W / 2, 0, 0)], THICK, { seg: 8, bend: 0 })],
      ...[-0.38, -0.13, 0.13, 0.38].map((k) => [box(0.32, 2.2 * THICK, 1.5, 0.05, 1), place([k * W, -0.18 - 1.1 * THICK, -0.9])]), // straps underneath
      [box(W, 0.24, 0.24, 0.05, 1), place([0, -THICK - 0.24, -D + 0.2])],
    ]), chrome);
    const lip = mesh(merge([[box(W, 2 * THICK, LIP - 0.02, 0.12, 2), place([0, -THICK, LIP / 2])]]), view.stock('rubber'));
    door.add(top, iron, lip);
    root.add(door);

    const n = { it, door, lining, lid: to ? null : exit(view, it.out, root), glow: new THREE.Color(pal.accent2), hot: new THREE.Color(pal.accent), ink: `#${new THREE.Color(pal.accent).lerp(new THREE.Color('#ffd9a0'), 0.35).getHexString()}`, shown: '', lit: '' };
    if (!lamps) return n;
    const mid = y - d / 2 - LIP - FRAME - STRIP / 2 + 0.05;
    const long = w + 2 * FRAME;
    view.still(plate(round(long, STRIP - 0.05, 0.3), 0.12, { round: 0.05, steps: 1, seg: 4 }), view.stock('bumperBody', 'brushed'), view.P(x, mid));
    const show = Math.min(3.4, w * 0.42);
    view.still(plate(round(show + 0.3, 1.36, 0.15), 0.2, { round: 0.07, steps: 1, seg: 3 }), chrome, view.P(x, mid, 0.05));
    const side = Math.floor((long / 2 - show / 2 - 0.5) / 0.95);
    const spots = [-1, 1].flatMap((k) => Array.from({ length: side }, (_, i) => k * (show / 2 + 0.65 + i * 0.95))).sort((a, b) => a - b);
    for (const s of spots) view.still(turned([[LAMP + 0.12, 0], [LAMP + 0.1, 0.1, 0.03], [LAMP, 0.1, 0.03], [LAMP, 0]], { seg: 16, steps: 1 }), chrome, view.P(x + s, mid, 0.1));
    n.row = lit(view, turned([[LAMP, 0], [LAMP * 0.8, 0.16, 0.12], [0, 0.24]], { seg: 14, steps: 2 }), view.mat({ color: pal.accent2, roughness: 0.2, clearcoat: 0.8 }), spots.map((s) => place(view.P(x + s, mid, 0.11))), 'outgoingLight = outgoingLight * 0.7 + glow;');
    n.n = spots.length;
    root.add(n.row);
    const cv = document.createElement('canvas');
    [cv.width, cv.height] = [256, 96];
    n.c = cv.getContext('2d');
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    n.screen = new THREE.MeshBasicMaterial({ map });
    n.screen.userData.ownMap = true;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(show, 1.08).rotateX(-Math.PI / 2), n.screen);
    glass.position.copy(view.P(x, mid, 0.26));
    root.add(glass);
    return n;
  },
  update(view, it, n, dt, t) {
    n.door.rotation.x = -it.a;
    n.lining.emissiveIntensity = it.a ? (0.1 + 0.8 * Math.max(0, 1 - (view.physics.time - it.inT) / 0.3)) * Math.min(1, it.a) : 0;
    if (n.lid) swing(n.lid, view.physics.time - it.outT);
    if (!n.row) return;
    const shown = `${it.n}/${it.count}`;
    if (shown !== n.shown) { n.shown = shown; count(n); }
    const step = it.on ? Math.floor(t * 11) : -1;
    if (step !== n.lit) {
      n.lit = step;
      for (let i = 0; i < n.n; i++) { // from both ends to the middle
        const k = Math.min(i, n.n - 1 - i);
        shine(n.row, i, n.glow, step < 0 ? 0.06 : (((k - step) % 3) + 3) % 3 === 0 ? 1.7 : 0.2);
      }
    }
    for (const b of it.on || it.a ? view.physics.balls : []) { // what has only just dropped in can still be seen
      const m = view.ballMeshes.get(b.id);
      if (m && b.z < 0 && b.z > -PIT && Math.abs(b.x - it.x0) < it.cfg.w / 2 && b.y > it.y0 && b.y < it.y0 + it.cfg.d) m.visible = true;
    }
  },
};
