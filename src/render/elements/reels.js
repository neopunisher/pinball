// Reels: a console between two moulded cheeks, with a printed face that slopes towards the player, a window over three
// enamelled drums, and lamps round it. Or the same face as a round lid, flush with the playfield.
// The frame of a house: x to the right for someone who stands in front of it, y up, z towards them; the front edge is z = 0.
import * as THREE from 'three';
import { DEEP, LIP, ROOF, ROUND, TOP, WAIT } from '../../core/elements/reels.js';
import { box, disc, merge, outline, place, plate, rod, seenFrom } from '../detail.js';
import { EMBLEMS, disk, emblem, label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { black, bow, frame, printed, steel } from './captives.js';
import { font } from './kickbacks.js';

const TAU = Math.PI * 2;
const TILT = Math.atan2(TOP - LIP, ROOF[2][0] - ROOF[1][0]); // how the face leans back
const FACE = 5.2; // its length up the slope
const PANE = [-1.7, 1.1]; // where the window begins and ends on it
const GAP = 0.2; // between two drums
const UNDER = 0.28; // from the pane to the drums
const BLUR = 6.5; // pictures a second: faster than that nobody can read them

// ---- a house, also used by races.js -------------------------------------------------

/** Cut a plate from a side view ([how far behind the front edge, how high]) and lay it across the house, from x on. */
export const across = (at, x) => at([x, 0, 0]).multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
/** The skirt it stands on: as wide as what the ball meets, its sides a little bowed. */
export function skirt(view, H, high) {
  const own = ({ ax, ay, cx, cy, ...s }) => {
    const turn = (x, y) => [-(x - H.x) * H.ty + (y - H.y) * H.tx, (x - H.x) * H.tx + (y - H.y) * H.ty].map((v, i) => (i ? v : -v));
    const [[px, py], [qx, qy]] = [turn(ax, ay), turn(cx, cy)];
    return { ...s, ax: px, ay: py, cx: qx, cy: qy };
  };
  return plate(new THREE.Shape(H.sides.slice(1).flatMap((s) => bow(own(s), 8).slice(0, -1))), high, { round: 0.14, steps: 2 });
}

/** Clear acrylic: seen by its edges, without a glare of its own that would hide what is behind it. */
export function clear(view, opacity) {
  const m = view.mat({ color: '#e6f1ff', roughness: 0.3, opacity }, { transparent: true, depthWrite: false });
  m.clearcoat = 0;
  m.specularIntensity = 0.25;
  return m;
}
/** A small lens that is amber while its lamp is out. */
export const bulb = (view) => view.mat({ color: '#7a4e22', roughness: 0.18, clearcoat: 0.8 });

// ---- the drums -----------------------------------------------------------------------

const INKS = ['#c8202f', '#1f57b8', '#d98a00', '#1d8a4c', '#7a3bb0', '#d24a86', '#0d8a93', '#b4521c', '#33405c', '#8a7a10'];
/** One picture, in the middle of 0, 0. */
function picture(view, c, face, ink, r) {
  const name = String(face);
  c.fillStyle = ink;
  if (EMBLEMS[name]) emblem(c, name, 0, 0, r);
  else label(c, name, 0, 0.02, r * (name.length > 2 ? 1.5 : 2.5), { ...font(view), fit: 2.1 });
}
/** The strip that goes round a drum, sharp or as it looks when it spins. */
function strip(view, faces, w, pitch, blurred) {
  const n = faces.length;
  const h = n * pitch;
  const all = (c, white = null) => faces.forEach((f, i) => {
    const y = h / 2 - (i + 0.5) * pitch;
    const times = blurred ? 9 : 1;
    c.globalAlpha = blurred ? 0.16 : 1;
    for (let k = 0; k < times; k++) for (const round of blurred ? [-h, 0, h] : [0]) {
      c.save();
      c.translate(0, y + round + (times > 1 ? (k / (times - 1) - 0.5) * pitch * 1.2 : 0));
      picture(view, c, f, white || INKS[i % INKS.length], pitch * 0.42);
      c.restore();
    }
    c.globalAlpha = 1;
  });
  const rims = (c, color) => { c.fillStyle = color; for (const k of [-1, 1]) c.fillRect(k * (w / 2 - 0.09) - 0.09, -h, 0.18, 2 * h); };
  return printed(view, { color: '#ffffff', roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.16 }, `reel:${faces}:${w}:${pitch}:${view.skin.playfield.font}:${blurred}`, {
    w, h, deep: 0.05, soft: 0.02, level: 0.55, hollow: 0.35, px: Math.min(80, 1024 / h), tiled: true,
    colour(c) {
      c.fillStyle = '#f7f1e0';
      c.fillRect(-w, -h, 2 * w, 2 * h);
      all(c);
      c.fillStyle = '#b9ad8f';
      if (!blurred) for (let i = 0; i < n; i++) c.fillRect(-w / 2, h / 2 - i * pitch - 0.02, w, 0.04);
      rims(c, '#a9872f');
    },
  }, (c) => { if (!blurred) all(c, '#fff'); rims(c, '#fff'); });
}
/** A drum along x: picture i is on top when it has turned by i steps. */
function drum(r, w) {
  const g = new THREE.CylinderGeometry(r, r, w, 48, 1, true);
  const { position: p, normal: q, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [uv.getX(i), uv.getY(i)];
    const a = -u * TAU; // up the drawing is up the slope
    p.setXYZ(i, (0.5 - v) * w, r * Math.cos(a), r * Math.sin(a));
    q.setXYZ(i, 0, Math.cos(a), Math.sin(a));
    uv.setXY(i, 1 - v, u);
  }
  return g;
}

// ---- its face -------------------------------------------------------------------------

/** What is printed round the window: lines, two pointers, the title and rays behind it. w × h cm, round or not. */
function art(view, it, w, h, wide) {
  const { palette: P } = view.skin;
  const title = it.cfg.title ?? 'LUCKY THREE';
  const [y0, y1] = [-PANE[1], -PANE[0]];
  const marks = (c, line) => {
    c.strokeStyle = c.fillStyle = line;
    c.lineWidth = 0.1;
    c.beginPath();
    c.roundRect(-wide / 2 - 0.2, y0 - 0.2, wide + 0.4, y1 - y0 + 0.4, 0.3);
    c.stroke();
    for (const k of [-1, 1]) { // the line that counts
      c.beginPath();
      c.moveTo(k * (wide / 2 + 0.12), (y0 + y1) / 2); c.lineTo(k * (wide / 2 + 0.62), (y0 + y1) / 2 - 0.3); c.lineTo(k * (wide / 2 + 0.62), (y0 + y1) / 2 + 0.3);
      c.fill();
    }
    label(c, title, 0, y0 - (it.cfg.lie ? 0.9 : 0.66), it.cfg.lie ? 1 : 0.8, { ...font(view), fit: wide * 0.72 });
    for (const k of [-1, 1]) emblem(c, view.emblem, k * wide * 0.44, y0 - (it.cfg.lie ? 0.9 : 0.66), 0.32);
    c.beginPath();
    if (it.cfg.lie) c.arc(0, 0, w / 2 - 0.22, 0, TAU); else c.roundRect(0.14 - w / 2, 0.14 - h / 2, w - 0.28, h - 0.28, 0.2);
    c.stroke();
  };
  return printed(view, { color: '#ffffff', roughness: 0.32, metalness: 0.1 }, `reelsFace:${title}:${w}:${wide}:${view.emblem}:${P.bg2}:${P.accent}:${P.accent2}:${view.skin.playfield.font}`, {
    w, h, deep: 0.07, soft: 0.02, level: 0.4, hollow: 0.5, px: Math.min(90, 1024 / Math.max(w, h)),
    colour(c) {
      c.fillStyle = P.bg2;
      c.fillRect(-w, -h, 2 * w, 2 * h);
      c.save();
      c.globalAlpha = 0.5;
      c.fillStyle = P.accent2;
      c.translate(0, (y0 + y1) / 2);
      for (let i = 0; i < 24; i++) { c.rotate(TAU / 24); c.beginPath(); c.moveTo(0, 0); c.lineTo(-0.075 * w, w); c.lineTo(0.075 * w, w); c.fill(); }
      c.restore();
      marks(c, P.accent);
    },
  }, (c) => marks(c, '#fff'));
}

export default {
  build(view, it, root) {
    const { w, lie, faces } = it.cfg;
    const { palette: P } = view.skin;
    const { grp, at } = frame(view, it.def, it.cfg.angle + Math.PI / 2);
    const mid = lie ? place([0, 0.012, 0]) : place([0, (LIP + TOP) / 2, -(ROOF[1][0] + ROOF[2][0]) / 2], [TILT, 0, 0]);
    const on = (p, turn) => at([0, 0, 0]).multiply(mid).multiply(place(p, turn)); // on the face: x, out of it, down it
    const wide = lie ? 0.86 * w : w - 2.1; // of the window
    const dw = (wide - 2 * GAP - 0.1) / 3;
    const r = Math.min(2.4, (1.95 * faces.length) / TAU);
    const pitch = (TAU * r) / faces.length;
    const middle = -(PANE[0] + PANE[1]) / 2; // the window's, down the face
    const moulded = view.stock('plastic');

    // the face with its window
    const [fw, fh] = lie ? [2 * ROUND * w, 2 * ROUND * w] : [w - 0.5, FACE];
    const sheet = lie ? new THREE.Shape().absarc(0, 0, fw / 2, 0, TAU) : outline([[-fw / 2, -fh / 2], [fw / 2, -fh / 2], [fw / 2, fh / 2], [-fw / 2, fh / 2]], 0.2);
    sheet.holes.push(outline([[-wide / 2, PANE[0]], [wide / 2, PANE[0]], [wide / 2, PANE[1]], [-wide / 2, PANE[1]]], 0.2));
    view.still(seenFrom(plate(sheet, lie ? 0.03 : 0.16, { round: lie ? 0.01 : 0.05, steps: 1, seg: lie ? 40 : 6 }), 'top', [fw, fh]), art(view, it, fw, fh, wide), on([0, lie ? 0 : -0.16, 0]));
    // a chromed frame round the window, and the dark behind it
    const [x, z0, z1] = [wide / 2, -PANE[1], -PANE[0]];
    const v = (...p) => new THREE.Vector3(...p);
    view.still(rod([v(-x, 0, z0), v(x, 0, z0), v(x, 0, z1), v(-x, 0, z1)], lie ? 0.05 : 0.11, { closed: true, bend: 0.2, seg: 8 }), view.stock('rail', 'chrome'), on([0, lie ? -0.02 : 0, 0]));
    const depth = UNDER + r * 0.75;
    const well = merge([
      [new THREE.PlaneGeometry(wide + 0.4, 3.4).rotateX(-Math.PI / 2), place([0, -depth, middle])],
      ...[-1, 1].flatMap((k) => [[new THREE.PlaneGeometry(depth, 3.4).rotateX(-Math.PI / 2).rotateZ((k * Math.PI) / 2), place([k * (x + 0.02), -depth / 2, middle])], [new THREE.PlaneGeometry(wide + 0.1, depth).rotateX(k < 0 ? 0 : Math.PI), place([0, -depth / 2, k < 0 ? z0 - 0.02 : z1 + 0.02])]]),
    ]);
    view.still(well, black(view), on([0, lie ? 0 : -0.1, 0]), null, false);

    if (!lie) {
      view.still(skirt(view, it.house, 0.9), moulded, at());
      const cheek = outline([[0.12, 0], [0.12, LIP + 0.1], [0.5, LIP + 0.36], [4.5, TOP + 0.34], [DEEP - 0.15, TOP + 0.34], [DEEP - 0.15, 0]], 0.35);
      for (const k of [-1, 1]) view.still(plate(cheek, 0.4, { round: 0.12, steps: 2, seg: 4 }), view.stock('wall'), across(at, k * (w / 2 - 0.29) - 0.2));
      view.still(box(w - 0.6, LIP, 0.34, 0.12, 1), moulded, at([0, LIP / 2, -0.36]));
      view.still(box(w - 0.6, 0.4, DEEP - 4.6, 0.16, 2), moulded, at([0, TOP - 0.2, -(4.4 + DEEP - 0.2) / 2]));
      view.still(box(w - 0.6, TOP - 0.1, 0.2, 0.08, 1), moulded, at([0, TOP / 2, -DEEP + 0.3]));
      view.still(rod([v(-w / 2 + 0.4, 0, 0), v(w / 2 - 0.4, 0, 0)], 0.1, { seg: 8 }), view.stock('rail', 'chrome'), at([0, LIP + 0.02, -0.3]));
      view.still(box(w - 1.6, 0.12, 0.8, 0.05, 1), steel(view), at([0, TOP + 0.03, -5.7]));
      for (const k of [-1, 1]) {
        view.fasten('screw', v(k * (w / 2 - 1.3), TOP + 0.08, -5.7).applyMatrix4(at()), 0.24);
        for (const z of [-1.1, -5.9]) view.fasten('acorn', v(k * (w / 2 - 0.29), z < -4 ? TOP + 0.33 : LIP + 0.8, z).applyMatrix4(at()), 0.2);
      }
    } else for (let i = 0; i < 6; i++) view.fasten('screw', v((ROUND * w - 0.45) * Math.cos((i * TAU) / 6), 0, (ROUND * w - 0.45) * Math.sin((i * TAU) / 6)).applyMatrix4(on([0, 0.02, 0])), 0.2);

    // the drums
    const tilted = new THREE.Group();
    mid.decompose(tilted.position, tilted.quaternion, tilted.scale);
    const looks = [strip(view, faces, dw, pitch, false), strip(view, faces, dw, pitch, true)];
    const round = drum(r, dw);
    const { uv } = round.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + 0.5 / faces.length); // picture 0 on top
    const drums = [-1, 0, 1].map((k) => {
      const m = new THREE.Mesh(round, looks[0]);
      m.position.set(k * (dw + GAP), -UNDER - r, middle - (lie ? 0.7 : 0)); // under a lid that lies flat the player looks at its near side
      m.receiveShadow = true;
      tilted.add(m);
      return m;
    });

    const spare = new THREE.Mesh(round, looks[1]); // so that the look no drum wears just now is disposed of with the rest
    spare.visible = false;
    tilted.add(spare);

    // four lamps for the spins that wait, below the window, and a chain of small ones round the title
    const spots = [];
    for (let i = 0; i < WAIT; i++) spots.push(on([(i - (WAIT - 1) / 2) * 1.15, 0, -PANE[0] + 0.5]));
    const chain = lie ? 16 : 14;
    for (let i = 0; i < chain; i++) {
      const u = i / (chain - 1);
      if (lie) { const a = Math.PI * (0.5 + (i + 0.5) / (chain / 2)); spots.push(on([(fw / 2 - 0.45) * Math.cos(a), 0, (fw / 2 - 0.45) * Math.sin(a)]).multiply(place([0, 0, 0], null, 0.7))); } else spots.push(on([(u - 0.5) * (fw - 0.7), 0, -fh / 2 + 0.22]).multiply(place([0, 0, 0], null, 0.62)));
    }
    const lens = lie ? disc(0.27, 0.045, 0.02, 0.24, { seg: 10, steps: 1 }) : disc(0.27, 0.16, 0.12, 0.2, { seg: 10, steps: 1 });
    const lamps = lit(view, lens, bulb(view), spots, 'outgoingLight += glow;');
    root.add(lamps);

    // the pane
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(wide, PANE[1] - PANE[0]).rotateX(-Math.PI / 2), clear(view, 0.07));
    glass.position.set(0, lie ? 0.012 : 0.04, middle);
    tilted.add(glass);
    grp.add(tilted);
    root.add(grp);
    return { drums, looks, from: lie ? 0.7 / r : 0, step: TAU / faces.length, lamps, chain, warm: new THREE.Color('#ffd27a'), hot: new THREE.Color(P.accent), was: '' };
  },
  update(view, it, n) {
    const now = view.physics.time;
    for (let k = 0; k < 3; k++) {
      const d = it.drums[k];
      const m = n.drums[k];
      m.rotation.x = n.from + d.a * n.step + (d.held ? 0.012 * Math.sin(now * 40) : 0); // it hangs there and trembles
      m.material = n.looks[Math.abs(d.v) > BLUR ? 1 : 0];
    }
    const won = now - it.wonT;
    const party = won < 2.4;
    const reach = it.run?.reach && it.run.stopped === 2;
    n.looks[0].emissiveIntensity = party ? 0.2 + 0.35 * Math.sin(won * TAU * 1.25) ** 2 : reach ? 0.24 : 0.16; // 2.5 times a second
    // the lamps are only set when something about them has changed
    const beat = party ? Math.floor(won * 5) : reach ? Math.floor(now * 14) : it.run ? Math.floor(now * 5) : 0;
    const key = `${it.on}${it.queue}${party}${reach}${!!it.run}${beat}`;
    if (key === n.was) return;
    n.was = key;
    for (let i = 0; i < WAIT; i++) shine(n.lamps, i, n.warm, i < it.queue ? 1.7 : 0.04);
    for (let i = 0; i < n.chain; i++) {
      const lit = party ? beat % 2 : reach ? (i - beat) % 7 === 0 || (i - beat) % 7 === -1 : it.run && (i - beat) % 4 === 0;
      shine(n.lamps, WAIT + i, n.hot, !it.on ? 0 : lit ? 1.6 : it.run ? 0.12 : 0.35);
    }
  },
};
