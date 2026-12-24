// What guides the ball: the wall around the table, folded steel and bent wire guides, moulded lane guides, posts, swing gates.
import * as THREE from 'three';
import { disc, displace, merge, outline, place, plate, rod, spring, sweep, turned } from '../detail.js';
import { mirror } from '../elements/lasers.js';

const TALL = 3.6; // the outer wall: as high as the cabinet's edge and the toys that stand on it
const OUTER = new Set(['wallL', 'arc', 'wallR']); // for layouts that do not mark their outer walls
const KIND = { wood: 'wood', plastic: 'plastic', rubber: 'rubber', mirror: 'mirror' };
// Finishes so deep that the outer wall is really built that way, and how fine they need it cut (along, across) in cm: just
// enough for its outline, the rest is up to the normal map.
const DEEP = { stone: [0.55, 0.36], brick: [0.45, 0.25], planks: [3, 0.36], shingle: [0.45, 0.3], bark: [0.5, 0.3], crater: [0.6, 0.45] };
const BOLD = new Set([...Object.keys(DEEP), 'quilt', 'tread']); // patterns too big for a guide one cm wide
// Half the cross-section of a wooden or moulded guide. The layout's line has no thickness, so the body is hollowed out like
// the ball: thin where the ball touches it, wide below and above that.
const COVE = [[0.46, 0, 0.04], [0.46, 0.2, 0.06], [0.1, 0.8, 0.5], [0.1, 1.86, 0.4], [0.37, 2.32, 0.05], [0.37, 2.64, 0.2]];

const asked = (view, name) => view.skin.materials[name].finish ?? view.skin.finishes?.[name];
/** Steel for big pieces: satin, hardly aglow and, in this machine's light, no brighter than a mid grey, or they would outshine the table. */
export function satin(view, name = 'rail') {
  const key = name + '/satin';
  if (!view.stocks.has(key)) {
    const s = view.skin.materials[name];
    const own = asked(view, name);
    const color = new THREE.Color(s.color);
    color.multiplyScalar(Math.min(1, 0.4 / ((view.skin.lighting.key.intensity || 1) * view.exposure * Math.max(color.r, color.g, color.b))));
    view.stocks.set(key, view.mat({ ...s, color, finish: own === undefined || BOLD.has(own) ? 'brushed' : own, roughness: Math.max(0.6, s.roughness ?? 0), emissiveIntensity: (s.emissiveIntensity ?? 0.5) * 0.08 }));
  }
  return view.stocks.get(key);
}
/** What a wall or a board is made of: what the skin says, if that pattern fits on it. Else steel if it is metal, plastic if it glows, or wood. */
export function board(view, name, narrow = false) {
  const s = view.skin.materials[name];
  const own = asked(view, name);
  if (own !== undefined && !(narrow && BOLD.has(own))) return view.stock(name);
  if (s.metalness > 0.5) return satin(view, name);
  const finish = s.emissive ? 'plastic' : 'wood';
  return own === undefined ? view.stock(name, finish) : view.mat({ ...s, finish });
}

const kindOf = (w) => (w.style === 'wire' ? 'wire' : w.outer ?? OUTER.has(w.id) ? 'outer' : KIND[w.mat] || 'sheet');
/** Where a wall is wide enough to stand something on it: [how far behind its line, how high]. */
export const seat = (w) => ({ outer: [0.65, TALL], wood: [0, 2.64], plastic: [0, 2.64] })[kindOf(w)];

/** Walls of a kind that meet end to end become one line, so that they run through the corner in one piece. */
function lines(view) {
  const out = [];
  for (const w of view.layout.walls) {
    const kind = kindOf(w);
    const pts = w.pts.map(([x, y]) => view.P(x, y, 0)).filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.02);
    if (pts.length < 2 || pts[0].distanceTo(pts.at(-1)) < 0.2) continue;
    const mate = out.find((l) => l.kind === kind && l.pts.at(-1).distanceTo(pts[0]) < 0.05 && pts[1].clone().sub(pts[0]).dot(pts[0].clone().sub(l.pts.at(-2))) > 0);
    if (mate) mate.pts.push(...pts.slice(1));
    else out.push({ kind, pts });
  }
  return out;
}

/** Points along a line, `step` apart at most. */
function cut(pts, step) {
  return pts.flatMap((p, i) => {
    const n = i ? Math.ceil(p.distanceTo(pts[i - 1]) / step) : 1;
    return Array.from({ length: n }, (_, k) => (i ? pts[i - 1].clone().lerp(p, (k + 1) / n) : p));
  });
}

/** Everything on the playfield as rounded lines [ax, ay, bx, by, r]: see room(). */
function things(layout) {
  const out = [];
  for (const [kind, list] of Object.entries(layout)) {
    if (!Array.isArray(list) || kind === 'labels' || kind === 'outline') continue;
    for (const it of list) {
      const low = it.kind === 'tunnel' ? [it.path.at(-1), it.path.at(-1)] : it.path?.filter((p) => p[2] < 3);
      const line = it.pts || it.tri || (it.a && [it.a, it.b]) || low;
      for (let i = 1; i < (line?.length || 0); i++) out.push([line[i - 1][0], line[i - 1][1], line[i][0], line[i][1], low ? 2.3 : 0.4]);
      if (it.x !== undefined) out.push([it.x, it.y, it.x, it.y, it.len ?? it.core ?? it.r ?? (it.w ?? it.size ?? 1) / 2]);
      if (it.hx !== undefined) out.push([it.hx, it.hy, it.hx + it.len * Math.cos(it.a0), it.hy + it.len * Math.sin(it.a0), 1.5]);
    }
  }
  return out;
}
const known = new WeakMap();
/** How far (x, y) on the table is from the nearest thing: is there room for a foot, a support? */
export function room({ layout }, x, y) {
  if (!known.has(layout)) known.set(layout, things(layout));
  let least = Infinity;
  for (const [ax, ay, bx, by, r] of known.get(layout)) {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(ax + dx * t - x, ay + dy * t - y) - r);
  }
  return least;
}

/** The wall around the table stands outside its line. Wood gets a routed edge; masonry, planks and the like their real depth. */
function outer(view, pts) {
  const finish = asked(view, 'wall');
  const deep = view.pbrOn && DEEP[finish];
  const turn = pts.slice(1).reduce((sum, p, i) => sum + pts[i].x * p.z - pts[i].z * p.x, 0); // which way it runs around the table
  const s = turn > 0 ? -1 : 1;
  for (const [i, j] of [[0, 1], [pts.length - 1, pts.length - 2]]) pts[i] = pts[i].clone().add(pts[i].clone().sub(pts[j]).setLength(0.5)); // its ends go into the cabinet's front
  if (!deep) {
    const routed = [[0, -0.1], [0, 2.72, 0.05], [0.13, 2.86, 0.05], [0.13, 3.02, 0.03], [0.36, TALL, 0.34], [1.35, TALL, 0.08], [1.35, -0.1]];
    view.still(sweep(routed.map(([x, y, f]) => [s * x, y, f]), pts, { round: 0.02, steps: 2 }), board(view, 'wall'));
    return;
  }
  const grain = view.skin.materials.wall.grain ?? 1;
  const [along, across] = deep.map((x) => x * grain);
  const rows = (n, from, to) => Array.from({ length: n }, (_, k) => from + ((to - from) * (k + 1)) / (n + 1));
  const face = rows(Math.round(TALL / across), -0.1, TALL).map((y) => [0, y, 0]);
  const top = rows(Math.round(1.35 / across), 0, 1.35).map((x) => [s * x, TALL, 0]);
  const g = sweep([[0, -0.1, 0], ...face, [0, TALL, 0.25], ...top, [s * 1.35, TALL, 0], [s * 1.35, -0.1, 0]], cut(pts, along), { steps: 2 });
  const { index, attributes: { normal } } = g;
  g.setIndex(Array.from(index.array).filter((_, i, all) => normal.getY(all[i - (i % 3)]) > -0.5)); // nobody sees its underside
  view.still(displace(g, finish, { scale: grain }), view.stock('wall'));
}

/** A guide stops where a post or a hinge stands at its end, `off` cm from it. */
function meet(view, pts, off) {
  const posts = view.layout.posts.map((p) => [view.P(p.x, p.y, 0), p.r]).concat(view.physics.gates.map((g) => [view.P(g.def.hx, g.def.hy, 0), 0.5]));
  for (const [i, j] of [[0, 1], [pts.length - 1, pts.length - 2]]) {
    const r = posts.find(([p]) => p.distanceTo(pts[i]) < 0.3)?.[1];
    if (r) pts[i] = pts[i].clone().add(pts[j].clone().sub(pts[i]).setLength(r + off));
  }
}

/** Folded sheet steel: a flange along the top, feet screwed to the wood on its back. */
function sheet(view, pts) {
  const steel = view.stock('rail');
  // its back is the side where no ball fits in, else the one away from the player
  const at = (p, q, k, d) => { const dir = q.clone().sub(p).normalize(); return p.clone().lerp(q, k).add(new THREE.Vector3(-dir.z * d, 0, dir.x * d)); };
  const shut = [1, -1].filter((s) => pts.slice(1).every((q, i) => {
    const m = at(pts[i], q, 0.6, s * 1.45);
    return view.layout.walls.some((w) => w.pts.slice(1).some((b, j) => new THREE.Line3(view.P(...w.pts[j], 0), view.P(...b, 0)).closestPointToPoint(m, true, new THREE.Vector3()).distanceTo(m) < 1.3));
  }));
  const s = shut.length === 1 ? shut[0] : pts.at(-1).x < pts[0].x ? 1 : -1;
  meet(view, pts, -0.05);
  const bent = pts.flatMap((p, i) => {
    if (!i || i === pts.length - 1) return [p];
    const [to, on] = [pts[i - 1], pts[i + 1]].map((q) => q.clone().sub(p));
    if (to.angleTo(on) < Math.PI / 3) return [p]; // it turns back: no fold is that sharp, two sheets meet there
    const wide = to.angleTo(on) < 1.9 && s * (on.x * to.z - on.z * to.x) > 0 ? 0.75 : 0.4; // the flange has to go round inside a sharp fold
    const [a, b] = [to, on].map((d) => p.clone().add(d.setLength(Math.min(wide, d.length() / 2))));
    return new THREE.QuadraticBezierCurve3(a, p, b).getPoints(3);
  });
  view.still(sweep([[-0.06, 0], [0.06, 0], [0.06, 2.3, 0.04], [0.42, 2.3], [0.42, 2.42], [-0.06, 2.42, 0.14]].map(([x, y, f]) => [s * x, y, f]), bent, { round: 0.05, steps: 2 }), steel);
  for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1], pts[i]];
    const long = p.distanceTo(q);
    if (long < 2.4) continue;
    const n = Math.max(1, Math.round(long / 6));
    for (let k = 0; k < n; k++) {
      const m = at(p, q, (k + 0.5) / n, s * 0.45);
      view.still(plate(outline([[-0.45, -0.55], [0.45, -0.55], [0.45, 0.55], [-0.45, 0.55]]), 0.1, { round: 0.03, steps: 1 }), steel, m, [0, Math.atan2(p.x - q.x, p.z - q.z), 0]);
      view.fasten('screw', m.setY(0.09), 0.2);
    }
  }
}

/** A guide of bent wire (or a stretched rubber): it ends in the wood, and stands on a leg wherever it needs one. */
function wire(view, pts, mat) {
  const steel = view.stock('rail', 'chrome');
  const at = (p, y) => p.clone().setY(y);
  view.still(rod([at(pts[0], -0.2), ...pts.map((p) => at(p, 1.45)), at(pts.at(-1), -0.2)], 0.16, { seg: 8, bend: 0.45 }), mat);
  const legs = cut(pts, 10);
  legs.forEach((p, i) => {
    if (i && i < legs.length - 1) view.still(rod([at(p, -0.2), at(p, 1.45)], 0.14, { seg: 7 }), steel);
    view.still(turned([[0.34, 0], [0.28, 0.12, 0.05], [0, 0.12]], { seg: 12, steps: 1 }), steel, p);
  });
}

/** A wooden or moulded guide, hollowed out for the ball, with round ends and a screw at each. */
function coved(view, pts, mat) {
  meet(view, pts, 0.3);
  view.still(sweep([...COVE, ...COVE.map(([x, ...p]) => [-x, ...p]).reverse()], pts, { round: 0.001, steps: 2 }), mat);
  for (const [p, q] of [[pts[0], pts[1]], [pts.at(-1), pts.at(-2)]]) {
    const end = turned([[0, 0], ...COVE, [0, 2.64]], { seg: 20, steps: 2 });
    const { index, attributes: { position: at } } = end;
    end.setIndex(Array.from(index.array).filter((_, i, all) => [0, 1, 2].every((k) => at.getZ(all[i - (i % 3) + k]) > -1e-4))); // half of it lies inside the guide
    view.still(end, mat, p, [0, Math.atan2(p.x - q.x, p.z - q.z), 0]);
    view.fasten('screw', p.clone().lerp(q, 0.3 / p.distanceTo(q)).setY(2.62), 0.2);
  }
}

/** A post: steel, or a moulded star post, with a rubber ring where the ball hits it and a nut on top. */
function post(view, p) {
  const at = view.P(p.x, p.y, 0);
  const star = p.mat === 'rubber';
  const k = p.r;
  view.still(turned([[0, 0], [k * 0.96, 0], [k * 0.96, 0.24, 0.05], [k * 0.62, 0.44, 0.1], [k * 0.62, 2.06, 0.05], [k * 0.88, 2.12], [k * 0.88, 2.34, 0.08], [0, 2.34]], { round: 0.04, seg: star ? 32 : 16, steps: 1, flutes: star ? { n: 8, deep: k * 0.14, from: 0.3, to: 2.1 } : null }), star ? view.stock('post') : view.stock('rail', 'chrome'), at);
  view.still(turned([[k * 0.5, 0.86], [k, 0.86], [k, 1.86], [k * 0.5, 1.86]], { round: Math.min(0.2, k * 0.4), seg: 18, steps: 2 }), view.stock('rubber'), at);
  view.fasten('acorn', at.setY(2.32), Math.min(0.3, k * 0.42));
}

/** A swing gate: a flap of pressed sheet steel on a pin, with the spring that shuts it. */
function gate(view, root, g) {
  const steel = view.stock('rail');
  const len = g.def.len;
  const side = [[0.2, 0.5], [0.2, 0.86], [0.06, 1], [0.06, 1.08], [0.24, 1.18], [0.24, 1.52], [0.06, 1.62], [0.06, 1.7], [0.2, 1.84], [0.2, 2.2]];
  const knuckle = () => disc(0.3, 0.42, 0.05, 0.3, { seg: 14, steps: 1 });
  const flap = new THREE.Mesh(merge([
    [sweep([...side, ...side.map(([x, y]) => [-x, y]).reverse()], [new THREE.Vector3(0.12, 0, 0), new THREE.Vector3(len, 0, 0)], { round: 0.09, steps: 2 })],
    [rod([new THREE.Vector3(len, 0.62, 0), new THREE.Vector3(len, 2.08, 0)], 0.24, { seg: 8 })],
    [knuckle(), place([0, 0.5, 0])], [knuckle(), place([0, 1.78, 0])],
  ]), steel);
  flap.castShadow = flap.receiveShadow = true;
  const grp = new THREE.Group();
  const at = view.P(g.def.hx, g.def.hy, 0);
  grp.position.copy(at);
  grp.add(flap);
  root.add(grp);
  view.dyn.gates.push({ grp, g });
  view.still(merge([
    [disc(0.46, 0.4, 0.08, 0.36, { seg: 18, steps: 1 })],
    [rod([new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 2.86, 0)], 0.17, { seg: 8 })],
    [spring(0.25, 0.05, 0.82, 6, 4), place([0, 0.94, 0])],
    [disc(0.34, 0.2, 0.05, 0.3, { seg: 16, steps: 1 }), place([0, 2.62, 0])],
  ]), view.stock('rail', 'chrome'), at);
}

export default {
  build(view, root) {
    const wood = board(view, 'wall', true);
    for (const { kind, pts } of lines(view)) {
      if (kind === 'outer') outer(view, pts);
      else if (kind === 'sheet') sheet(view, pts);
      else if (kind === 'wire') wire(view, pts, view.stock('rail', 'chrome'));
      else if (kind === 'rubber') wire(view, pts, view.stock('rubber'));
      else if (kind === 'mirror') mirror(view, pts);
      else coved(view, pts, kind === 'wood' ? wood : view.stock('plastic'));
    }
    for (const p of view.layout.posts) post(view, p);
    for (const g of view.physics.gates) gate(view, root, g);
  },
  update(view) {
    for (const { grp, g } of view.dyn.gates) grp.rotation.y = g.a;
  },
};
