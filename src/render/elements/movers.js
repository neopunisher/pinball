// Moving obstacles: a striped post with a rubber ring and a lamp in its cap. It rides in a slot with steel edges, or hangs
// from an arm that swings about a post, high enough for a ball to roll through under it.
import * as THREE from 'three';
import { HUB, POST, TALL } from '../../core/elements/movers.js';
import { HARDWARE, disc, merge, place, plate, seenFrom, sweep, turned } from '../detail.js';
import { band, emblem, rays } from '../draw.js';
import { mesh, printed } from './bowls.js';

const TAU = Math.PI * 2;
const ARM = HUB - 0.28; // cm: the underside of the arm. A ball on the playfield is 2.7 cm high
const DECK = TALL - 0.6; // the cap sits on this
const GAP = 0.28; // half as wide as the slot

/** Points all round a line of [x, y] points, w cm away from it, anticlockwise. */
function around(line, w) {
  const n = line.length - 1;
  const way = line.map((_, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n, i + 1)]]; return Math.atan2(b[1] - a[1], b[0] - a[0]); });
  const at = (i, turn) => [line[i][0] + w * Math.cos(way[i] + turn), line[i][1] + w * Math.sin(way[i] + turn)];
  const end = [-2, -1, 0, 1, 2].map((k) => (k * Math.PI) / 6);
  return [...line.map((_, i) => at(i, -Math.PI / 2)), ...end.map((t) => at(n, t)), ...line.map((_, i) => at(n - i, Math.PI / 2)), ...end.map((t) => at(0, Math.PI + t))];
}

/** The slot it rides in: black, between two steel rails. */
function slot(view, it) {
  const n = it.cfg.path.length === 2 ? 2 : Math.ceil(it.path.length / 1.2);
  const line = Array.from({ length: n + 1 }, (_, i) => { const p = it.path.at((it.path.length * i) / n); return [p.x, p.y]; });
  const wide = 0.27;
  const steel = view.stock('rail', 'chrome');
  view.still(sweep([[-wide, 0], [wide, 0], [wide, 0.07], [-wide, 0.07]], around(line, GAP + wide).map(([x, y]) => view.P(x, y)), { round: 0.05, steps: 1, closed: true }), steel, null, null, false);
  view.still(new THREE.ShapeGeometry(new THREE.Shape(around(line, GAP + 0.05).map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#050507' }), view.P(0, 0, 0.02), null, false);
  const rail = around(line, GAP + wide);
  for (const i of [0, Math.floor(n / 2), n]) for (const k of [i, 2 * n + 6 - i]) view.fasten('screw', view.P(...rail[k], 0.05), 0.14);
}

/** What rides or hangs: stripes on the post, the machine's emblem on the lamp. */
function bob(view, c) {
  const { r } = c;
  const pal = view.skin.palette;
  const M = view.skin.materials;
  const round = TAU * r;
  const column = turned([[0, 0.1], [r - 0.12, 0.1], [r - 0.08, 0.22, 0.05], [r - 0.22, 0.5, 0.1], [r - 0.22, DECK - 0.3, 0.08], [r - 0.06, DECK - 0.16, 0.05], [r - 0.06, DECK], [0, DECK]], { round: 0.04, seg: 36, steps: 1 });
  const { position: p, normal: n, uv } = column.attributes;
  const turns = Math.max(...Array.from({ length: uv.count }, (_, i) => (Math.abs(n.getY(i)) < 0.7 ? uv.getX(i) : 0)));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.abs(n.getY(i)) < 0.7 ? uv.getX(i) / turns : 0.5, p.getY(i) / DECK);
  const stripes = (g) => { for (let i = -7; i < 8; i++) { g.beginPath(); for (const [a, b] of [[i, 0.5], [i + 0.5, 0.5], [i + 1.7, -0.5], [i + 1.2, -0.5]]) g.lineTo((a * round) / 6, b * DECK); g.fill(); } };
  const body = printed(view, { roughness: 0.35, clearcoat: 0.5 }, `mover:${pal.text}:${pal.accent2}:${r}`, { w: round, h: DECK, deep: 0.08, soft: 0.03, level: 0.5, hollow: 0.5, tiled: true }, (g) => {
    g.fillStyle = pal.text;
    g.fillRect(-round / 2, -DECK / 2, round, DECK);
    g.fillStyle = pal.accent2;
    stripes(g);
    g.fillStyle = '#17181d';
    g.fillRect(-round / 2, DECK / 2 - 0.4, round, 0.4);
    g.fillRect(-round / 2, -DECK / 2, round, 0.26);
  }, (g) => { g.fillStyle = '#d8d8d8'; stripes(g); });

  const t = Math.min(0.42, r * 0.3);
  const ring = turned([[r - 2 * t, 1.35 - t, 0], [r, 1.35 - t, t * 0.9], [r, 1.35 + t, t * 0.9], [r - 2 * t, 1.35 + t, 0]], { seg: 40, steps: 3 });
  const q = r - 0.04;
  const lamp = printed(view, { ...M.target, emissive: M.target.emissive || M.target.color }, `moverCap:${view.emblem}:${r}`, { w: 2 * q, deep: 0.12, soft: 0.03, level: 0.45, hollow: 0.6, worn: 0.2 }, (g) => {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, q); // the bulb sits under the middle
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(1, '#a0a0a0');
    g.fillStyle = glow;
    g.fillRect(-q, -q, 2 * q, 2 * q);
    g.fillStyle = '#1a1a20';
    emblem(g, view.emblem, 0, 0, q * 0.42);
  }, (g) => {
    g.fillStyle = '#fff';
    rays(g, 16, q * 0.72, q * 0.95, q * 0.07);
    band(g, 0, 0, q * 0.56, q * 0.64);
    emblem(g, view.emblem, 0, 0, q * 0.42);
  });
  const cap = seenFrom(turned([[0, DECK], [q, DECK], [q, DECK + 0.18, 0.08], [q * 0.7, TALL - 0.06, 0.3], [0, TALL + 0.04]], { round: 0.04, seg: 36, steps: 2 }));
  const g = new THREE.Group();
  g.add(mesh(column, body), mesh(ring, c.kick > 0 ? view.stock('rail', 'chrome') : view.stock('rubber')), mesh(cap, lamp)); // a kick comes from a steel ring, as on a bumper
  return { body: g, lamp, glow: lamp.emissiveIntensity };
}

/** A pendulum's arm of painted steel, with holes to make it lighter, a hub on the post and a stem down to what hangs from it. */
function arm(view, len) {
  const [R, r] = [0.95, 0.6];
  const f = Math.acos((R - r) / len); // where a straight edge meets the round ends
  const s = new THREE.Shape();
  s.absarc(0, 0, R, f, TAU - f);
  s.absarc(len, 0, r, -f, f);
  s.closePath();
  for (const k of [0.22, 0.42, 0.62, 0.8]) s.holes.push(new THREE.Path().absarc(k * len, 0, 0.55 * (R + (r - R) * k), 0, TAU, true));
  return mesh(merge([
    [plate(s, 0.24, { round: 0.06, steps: 1, seg: 10 }), place([0, ARM, 0])],
    [turned([[0.8, 0], [0.74, 0.16, 0.06], [0, 0.18]], { seg: 24, steps: 1 }), place([0, ARM + 0.24, 0])],
    [disc(0.26, ARM - TALL + 0.1, 0, 0.26, { seg: 14 }), place([len, TALL - 0.05, 0])],
    [HARDWARE.acorn.shape(), place([len, ARM + 0.24, 0], null, 0.24)],
  ]), view.mat({ color: view.skin.palette.accent2, roughness: 0.42, clearcoat: 0.4 }, {}, 'plastic'));
}

export default {
  build(view, it, root) {
    const c = it.cfg;
    const n = bob(view, c);
    n.group = new THREE.Group();
    n.group.add(n.body);
    root.add(n.group);
    if (it.path) { slot(view, it); return n; }

    const at = view.P(c.x, c.y);
    n.group.position.copy(at);
    n.body.position.x = c.len;
    n.group.add(arm(view, c.len));
    view.still(turned([[0, 0], [POST + 0.55, 0], [POST + 0.47, 0.16, 0.06], [POST, 0.28, 0.12], [POST, ARM + 0.3], [0, ARM + 0.3]], { seg: 20, steps: 1 }), view.stock('rail', 'chrome'), at);
    view.fasten('acorn', view.P(c.x, c.y, ARM + 0.42), 0.32);
    // how far it swings, painted on the wood
    const dashes = Math.max(3, Math.round(c.swing * c.len));
    const step = (2 * c.swing) / dashes;
    const paint = view.mat({ color: view.skin.palette.line, roughness: 0.6, opacity: 0.85 }, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    for (let i = 0; i < dashes; i++) view.still(new THREE.RingGeometry(c.len - 0.09, c.len + 0.09, 3, 1, c.at - c.swing + (i + 0.2) * step, 0.6 * step).rotateX(-Math.PI / 2), paint, view.P(c.x, c.y, 0.02), null, false);
    return n;
  },
  update(view, it, n) {
    if (it.path) n.group.position.set(it.x - view.W / 2, 0, view.L / 2 - it.y);
    else n.group.rotation.y = it.angle;
    const since = view.physics.time - it.hitT;
    const k = since < 0.6 ? Math.exp(-since * 7) * it.power : 0;
    n.lamp.emissiveIntensity = n.glow * (it.on ? 1 : 0.3) + 2.2 * k;
    n.body.scale.y = 1 - 0.07 * k * Math.cos(since * 45); // a hard hit goes through it
  },
};
