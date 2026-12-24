// Roulette: a bowl of polished wood with brass studs, a wheel of enamelled notches between brass frets, a lamp in each of
// them, and in the middle a turned spindle with a crown.
import * as THREE from 'three';
import { FRET, POST, STEP, floorAt } from '../../core/elements/roulettes.js';
import { box, merge, place, turned } from '../detail.js';
import { band, disk, label } from '../draw.js';
import { lit, shine } from '../parts/lamps.js';
import { PLY, bezel, mesh, printed, sawn } from './bowls.js';
import { exit, swing } from './trapdoors.js';

const TAU = 2 * Math.PI;
const LID = 1.05; // cm: the plate in each notch that sinks with the ball
const DARK = '#0b0a0d';

/** What a slot shows, and in which colours. */
const says = (s) => String(s.text ?? (s.points >= 10000 ? `${s.points / 1000}K` : s.points)).toUpperCase();
const inkOn = (color) => (new THREE.Color(color).getHSL({}).l > 0.62 ? '#15131a' : '#fff6dc');

/** The still part: its wall and the track, the wall folded out flat in the drawing. */
function track(view, it) {
  const { r } = it.cfg;
  const { m } = it;
  const foot = Math.min(floorAt(it, r, 0), PLY - 0.3);
  const far = r + PLY - foot;
  const line = [[r, PLY], [r, foot + 0.35], [r - 0.12, foot + 0.1], ...Array.from({ length: 7 }, (_, i) => { const q = m.rim + ((r - 0.35 - m.rim) * (6 - i)) / 6; return [q, floorAt(it, q, 0)]; }), [m.rim - 0.02, floorAt(it, m.rim, 0) - 0.1], [m.rim - 0.02, floorAt(it, m.rim, 0) - STEP - 0.5]];
  const g = new THREE.LatheGeometry(line.map((q) => new THREE.Vector2(...q)), 64);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const q = Math.hypot(px, pz);
    const out = (q > r - 0.03 ? q + py - foot : q) / q / (2 * far);
    uv.setXY(i, 0.5 + px * out, 0.5 - pz * out);
    const k = i % line.length;
    if (k) p.setY(i, Math.min(py + it.lean * pz, PLY - 0.03 * k)); // it hangs level in the sloping table
  }
  g.computeVertexNormals();
  const pal = view.skin.palette;
  const wood = new THREE.Color(view.skin.materials.wall?.color || '#7a4a24').lerp(new THREE.Color('#7b3b1c'), 0.55);
  const tone = (k) => `#${wood.clone().multiplyScalar(k).getHexString()}`;
  const studs = (c, size) => { for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * TAU) / 8); c.translate(0, -(m.rim + (r - m.rim) * 0.52)); c.scale(1, i % 2 ? 1.6 : 0.8); c.rotate(Math.PI / 4); c.fillRect(-size, -size, 2 * size, 2 * size); c.restore(); } };
  return mesh(g, printed(view, { roughness: 0.22, clearcoat: 1 }, `track:${tone(1)}:${pal.accent}:${r}:${m.n}`, { w: 2 * far, deep: 0.14, soft: 0.05, hollow: 0.4, worn: 0.1, finish: 'wood' }, (c) => {
    for (let i = 0; i < 16; i++) { // wedges of two woods, their grain running round
      c.fillStyle = tone(i % 2 ? 1.25 : 0.85);
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 2 * far, (i * TAU) / 16, ((i + 1) * TAU) / 16 + 0.01);
      c.fill();
    }
    c.lineWidth = 0.03;
    c.strokeStyle = 'rgba(0,0,0,0.16)';
    for (let q = m.rim; q < far; q += 0.17) { c.beginPath(); c.arc(0.03 * Math.sin(q * 40), 0.02, q, 0, 7); c.stroke(); }
    c.fillStyle = '#e2b456';
    band(c, 0, 0, m.rim, m.rim + 0.16);
    band(c, 0, 0, r - 0.5, r - 0.4);
    studs(c, 0.3);
    const dark = c.createRadialGradient(0, 0, r - 0.9, 0, 0, r + 0.5);
    for (const [k, a] of [[0, 0], [0.6, 0.45], [1, 0.1]]) dark.addColorStop(k, `rgba(0,0,0,${a})`);
    c.fillStyle = dark;
    band(c, 0, 0, r - 0.9, far);
  }, (c) => { c.fillStyle = '#fff'; studs(c, 0.27); band(c, 0, 0, m.rim, m.rim + 0.14); }));
}

/** The face of the wheel, drawn in one: a notch each in its colour, its number, and the hole in it. */
function face(view, it) {
  const { m, cfg: { slots } } = it;
  const pal = view.skin.palette;
  const own = [pal.accent, pal.bg1 || '#22222c'];
  const colors = slots.map((s, i) => s.color || own[i % 2]);
  const R = m.rim;
  const each = (c, draw) => slots.forEach((s, i) => { // turned so that the notch is at the top; the canvas has y down
    c.save();
    c.rotate(Math.PI / 2 - (i + 0.5) * m.step);
    draw(s, i);
    c.restore();
  });
  const size = Math.min(0.95, (m.mid * m.step) / 3.6);
  const text = (c, s) => label(c, says(s), 0, -(R - 0.5), size * 0.86, { fit: 2 * (R - 0.4) * Math.tan(m.step / 2) - 0.45 });
  const mat = printed(view, { roughness: 0.14, clearcoat: 1 }, `wheel:${m.n}:${slots.map((s, i) => says(s) + colors[i])}`, { w: 2 * R, deep: 0.1, soft: 0.04, hollow: 0.4, worn: 0, finish: null, px: 60 }, (c) => {
    each(c, (s, i) => {
      c.fillStyle = colors[i];
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, R + 0.1, -Math.PI / 2 - m.step / 2, -Math.PI / 2 + m.step / 2 + 0.01);
      c.fill();
      c.fillStyle = DARK;
      disk(c, 0, -m.mid, LID + 0.05);
      c.fillStyle = inkOn(colors[i]);
      text(c, s);
    });
    c.fillStyle = '#7b1f22';
    disk(c, 0, 0, m.hub - 0.25);
    c.fillStyle = '#e2b456';
    band(c, 0, 0, m.hub - 0.32, m.hub - 0.12);
  }, (c) => {
    each(c, (s) => { c.fillStyle = '#d8d8d8'; text(c, s); c.fillStyle = '#000'; disk(c, 0, -m.mid, LID + 0.05); });
  });
  const line = [[m.rim - 0.03, -0.25], ...Array.from({ length: 9 }, (_, i) => m.rim - 0.03 - ((m.rim - POST.r) * i) / 8).map((q) => [q, floorAt(it, Math.min(q, m.rim - 0.03), 0) + it.deep])];
  const g = new THREE.LatheGeometry(line.map((q) => new THREE.Vector2(...q)), 64);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 - p.getZ(i) / (2 * R));
  g.computeVertexNormals();
  return { wheel: mesh(g, mat), colors };
}

/** Frets, rings, spindle and crown, all of brass. Height 0 is the edge of the track. */
function brass(it) {
  const { m } = it;
  const low = floorAt(it, m.mid, 0) + it.deep;
  const foot = floorAt(it, m.hub, 0) + it.deep;
  const top = POST.top + it.deep;
  const long = m.rim - m.hub;
  return merge([
    ...Array.from({ length: m.n }, (_, i) => [box(long, FRET.high + 0.3, 2 * FRET.half, 0.07, 1).translate(m.hub + long / 2 - 0.02, low + FRET.high / 2 - 0.15, 0), place(null, [0, i * m.step, 0])]),
    [turned([[m.hub, foot - 0.1], [m.hub, low + FRET.high, 0.08], [m.hub - 0.28, low + FRET.high, 0.08], [m.hub - 0.4, foot + 0.2, 0.05]], { seg: 32, steps: 1 })],
    [turned([[POST.r + 0.1, foot + 0.2], [POST.r, foot + 0.7, 0.1], [POST.r * 0.62, foot + 1, 0.12], [POST.r * 0.55, top - 1.7, 0.1], [POST.r * 0.9, top - 1.5, 0.1], [POST.r * 0.9, top - 1.25, 0.1], [POST.r * 0.5, top - 1.1, 0.08], [POST.r * 0.72, top - 0.5, 0.1], [POST.r, top - 0.42, 0.06], [POST.r, top - 0.2, 0.06], [0.5, top - 0.12, 0.05], [0, top - 0.1]], { seg: 24, steps: 1 })],
    ...Array.from({ length: 6 }, (_, i) => [turned([[0.17, 0], [0.17, 0.12, 0.03], [0.08, 0.24, 0.05], [0.13, 0.36, 0.06], [0.1, 0.48, 0.06], [0, 0.52]], { seg: 6, steps: 1 }), place([(POST.r - 0.2) * Math.cos((i * TAU) / 6), top - 0.22, (POST.r - 0.2) * Math.sin((i * TAU) / 6)])]),
    [new THREE.SphereGeometry(0.34, 12, 8), place([0, top + 0.12, 0])],
  ]);
}

export default {
  build(view, it, root) {
    const { x, y, r, to } = it.cfg;
    const { m } = it;
    const pal = view.skin.palette;
    sawn(view, x, y, r);
    bezel(view, x, y, r, 8);
    const bowl = track(view, it);
    bowl.position.copy(view.P(x, y));
    const level = new THREE.Group();
    level.position.copy(view.P(x, y, -it.deep));
    level.rotation.x = -Math.atan(it.lean);
    const turn = new THREE.Group();
    level.add(turn);
    const { wheel, colors } = face(view, it);
    const metal = mesh(brass(it), view.mat({ color: '#e0ab48', roughness: 0.2, metalness: 1 }, {}, 'brushed'));
    const low = floorAt(it, m.mid, 0) + it.deep;
    const around = (i, q, h) => place([q * Math.cos((i + 0.5) * m.step), h, -q * Math.sin((i + 0.5) * m.step)]);
    // the plates that sink, enamelled like their notch, with a brass rim
    const lids = new THREE.InstancedMesh(turned([[LID, 0], [LID, 0.18, 0], [LID - 0.12, 0.17, 0], [LID - 0.22, 0.09, 0], [0, 0.03]], { seg: 18, steps: 1 }), view.mat({ color: '#ffffff', roughness: 0.2, clearcoat: 0.9 }), m.n);
    colors.forEach((c, i) => { lids.setMatrixAt(i, around(i, m.mid, low)); lids.setColorAt(i, new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.06)); });
    lids.receiveShadow = true;
    const lamps = lit(view, turned([[0.26, 0], [0.2, 0.13, 0.08], [0, 0.17]], { seg: 8, steps: 1 }), view.mat({ color: pal.accent2, roughness: 0.2, clearcoat: 0.8 }), Array.from({ length: m.n }, (_, i) => around(i, m.hub + 0.22, floorAt(it, m.hub + 0.22, 0) + it.deep)), 'outgoingLight = 0.6 * outgoingLight + glow;');
    turn.add(wheel, metal, lids, lamps);
    root.add(bowl, level);
    return { turn, lids, lamps, lid: to ? null : exit(view, it.out, root), glow: new THREE.Color(pal.accent2), was: new Float32Array(m.n).fill(-1), down: new Float32Array(m.n), around, low, m: new THREE.Matrix4() };
  },
  update(view, it, n, dt, t) {
    const { time } = view.physics;
    n.turn.rotation.y = it.a;
    if (n.lid) swing(n.lid, time - it.outT);
    const busy = it.inside.size > 0;
    let moved = false;
    for (let i = 0; i < it.m.n; i++) {
      const since = time - it.lamp[i];
      const k = since < it.cfg.hold + 0.4 ? (Math.floor(since * 9) % 2 ? 0.2 : 2.4) : busy ? ((Math.floor(t * 9) + i) % 3 ? 0.15 : 1) : 0.3;
      if (k !== n.was[i]) shine(n.lamps, i, n.glow, (n.was[i] = k));
      const s = time - it.sunk[i];
      const down = s < 0.35 ? 2.6 * (s / 0.35) ** 2 : Math.max(0, 2.6 * (1 - (s - 0.35) / 0.25));
      if (down === n.down[i]) continue;
      n.down[i] = down;
      n.lids.getMatrixAt(i, n.m);
      n.m.elements[13] = n.low - down;
      n.lids.setMatrixAt(i, n.m);
      moved = true;
    }
    if (moved) n.lids.instanceMatrix.needsUpdate = true;
    for (const m of view.ballMeshes.values()) m.visible ||= m.position.y > -it.deep - 2 && Math.hypot(m.position.x + view.W / 2 - it.cfg.x, view.L / 2 - m.position.z - it.cfg.y) < it.cfg.r;
  },
};
