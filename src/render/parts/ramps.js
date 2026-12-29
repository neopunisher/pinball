// Ramps of clear vacuum-formed plastic and rails of bent wire, drawn along the very path the physics rolls the ball on.
import * as THREE from 'three';
import { TILE } from '../grain.js';
import { merge, rod, sweep, turned } from '../detail.js';
import { room, satin, seat } from './walls.js';

const WALL = 1.36; // how high the plastic stands up beside the ball
const SHEET = 0.16; // how thick it is
const GUARD = 0.2; // the guard wires' distance from the ball
const { smoothstep: ease, lerp } = THREE.MathUtils;

/** The track at arc length s: where it is, which way is right, and its height. */
function frame(view, path, s) {
  const [a, p, b] = [path.at(s - 0.6), path.at(s), path.at(s + 0.6)];
  return { s, z: p.z, p: view.P(p.x, p.y, p.z), side: new THREE.Vector3(b.y - a.y, 0, b.x - a.x).normalize() };
}
const on = (f, across, up) => f.p.clone().addScaledVector(f.side, across).setY(f.z + up);
const frames = (view, path, from, to, step) => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => frame(view, path, lerp(from, to, i / n)));
};
/** The points of a line that it needs to look round: close together in a bend, far apart where it runs straight. */
function thin(points) {
  let from = 0;
  return points.filter((p, i, all) => {
    if (i && i < all.length - 1) {
      const [a, b] = [p.clone().sub(all[from]), all[i + 1].clone().sub(p)];
      if (a.angleTo(b) < 0.035 && a.length() < 9) return false;
    }
    from = i;
    return true;
  });
}
/** Runs of one style: [{ style, from, to }], in cm along the ride. */
function runs(rd) {
  const marks = [[0, 'ramp'], ...(rd.def.styles || [])].map(([i, style], k) => ({ style, from: k ? rd.path.ctrlS[i] : 0 }));
  const cut = marks.filter((m, i) => m.from < (marks[i + 1]?.from ?? rd.path.length) - 0.01).filter((m, i, all) => !i || m.style !== all[i - 1].style);
  return cut.map((m, i) => ({ ...m, to: cut[i + 1]?.from ?? rd.path.length }));
}

/** Push the skin of a sweep along `line` about: fn(across, up, i) → the same, i: how far along the line, in frames. */
function reshape(g, line, fn) {
  const { position: p, normal, uv } = g.attributes;
  const ends = [[0, 0], [line.length - 2, 1]].map(([j, t]) => ({ j, t, at: line[j + t].p, way: line[j + 1].p.clone().sub(line[j].p).normalize() }));
  const along = [0];
  line.forEach((f, i) => { if (i) along.push(along[i - 1] + f.p.distanceTo(line[i - 1].p)); });
  const v = new THREE.Vector3();
  const [base, side, facing] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let i = 0;
  for (let n = 0; n < p.count; n++) {
    v.fromBufferAttribute(p, n);
    const end = ends[v.distanceTo(ends[0].at) < v.distanceTo(ends[1].at) ? 0 : 1];
    const s = uv.getX(n) * TILE;
    while (i > 0 && along[i] > s) i--;
    while (i < line.length - 2 && along[i + 1] < s) i++;
    let t = THREE.MathUtils.clamp((s - along[i]) / (along[i + 1] - along[i]), 0, 1);
    if (v.distanceTo(end.at) < 5 && Math.abs(end.way.dot(facing.fromBufferAttribute(normal, n))) > 0.99) ({ j: i, t } = end); // the flat faces at both ends have UVs of their own
    base.lerpVectors(line[i].p, line[i + 1].p, t);
    side.lerpVectors(line[i].side, line[i + 1].side, t).normalize();
    const up = v.y - base.y;
    const across = v.clone().sub(base).dot(side);
    const [x, y] = fn(across, up, i + t);
    v.addScaledVector(side, x - across).y += y - up;
    p.setXYZ(n, v.x, v.y, v.z);
  }
  return g;
}
const sample = (list, i) => lerp(list[Math.floor(i)], list[Math.min(list.length - 1, Math.floor(i) + 1)], i % 1);

/** The next wall on one side of the track, and how far it is from the middle. */
function beside(view, f, s) {
  const cross = (a, b) => a.x * b.z - a.z * b.x;
  const dir = f.side.clone().multiplyScalar(s);
  let next = { far: Infinity };
  for (const w of view.layout.walls) {
    for (let i = 1; i < w.pts.length; i++) {
      const from = view.P(...w.pts[i - 1], 0).sub(f.p);
      const d = view.P(...w.pts[i], 0).sub(f.p).sub(from);
      const [t, u] = [cross(from, d) / cross(dir, d), cross(from, dir) / cross(dir, d)];
      if (t > 0 && t < next.far && u >= 0 && u <= 1) next = { far: t, wall: w };
    }
  }
  return next;
}

/** A moulded trough: walls that rise behind the mouth, a folded flange along their tops, arrows printed on the floor. */
function plastic(view, rd, run, out) {
  const hw = rd.def.width / 2;
  const mouth = rd.def.entry && run.from === 0;
  const line = frames(view, rd.path, run.from, run.to, 1.5);
  // low down it squeezes in between the ball guides, then it goes over them
  const wide = [-1, 1].map((s) => {
    const free = line.map((f) => (f.z > 2.7 ? hw : Math.min(hw, beside(view, f, s).far - 0.26)));
    const least = free.map((_, i) => Math.min(...free.slice(Math.max(0, i - 2), i + 3)));
    return least.map((_, i) => { const near = least.slice(Math.max(0, i - 2), i + 3); return near.reduce((a, b) => a + b) / near.length; });
  });
  const fit = (x, y, i) => {
    const f = sample(line.map((l) => l.z), i);
    const s = Math.sign(x);
    const fold = Math.max(0, Math.abs(x) - hw - SHEET);
    const rise = mouth ? lerp(0.25, 1, ease(i, 0, 4)) : 1;
    return [s * (Math.abs(x) - fold + fold * lerp(0.2, 1, ease(f, 0.8, 1.7)) + sample(wide[s > 0 ? 1 : 0], i) - hw), y > 0 ? y * rise : y];
  };
  const o = hw + SHEET;
  const trough = [[-o, -SHEET, 0.55], [o, -SHEET, 0.55], [o, WALL], [hw, WALL], [hw, 0, 0.42], [-hw, 0, 0.42], [-hw, WALL], [-o, WALL]];
  out.clear.push([reshape(sweep(trough, line.map((f) => f.p), { round: 0.04, steps: 2 }), line, fit)]);
  for (const s of [-1, 1]) {
    const flange = [[hw - 0.03, WALL - 0.05], [o + 0.4, WALL - 0.05], [o + 0.4, WALL + 0.1], [hw - 0.03, WALL + 0.1]].map(([x, y]) => [s * x, y]);
    out.edge.push([reshape(sweep(flange, line.map((f) => f.p), { round: 0.06, steps: 2 }), line, fit)]);
  }
  for (let s = run.from + 4; s < run.to - 2; s += 5.4) out.ink.push([rd.path, s]);
  // screws and posts hold it by the flange
  let last = -4;
  let turn = 1;
  line.forEach((f, i) => {
    if (f.z < 1.9 || f.s - last < 5 || f.s > run.to - 1) return;
    last = f.s;
    turn = -turn;
    const x = turn * (wide[turn > 0 ? 1 : 0][i] + SHEET + 0.2);
    view.fasten('screw', on(f, x, WALL + 0.09), 0.17);
  });
}

/** Chevrons on the floor, a hair above it, each on a dark rim so that it shows on any art. */
function arrows(view, spots) {
  const { accent, bg2 } = view.skin.palette;
  const pos = [];
  const tone = [];
  for (const [path, s] of spots) for (const [colour, rim] of [[bg2, 0.15], [accent, 0]]) {
    const [r, g, b] = new THREE.Color(colour).toArray();
    const [wide, low, high] = [0.85 + rim, 0.3 - 1.4 * rim, 0.95 + 1.4 * rim];
    const at = (x, y) => on(frame(view, path, s + y), x, rim ? 0.02 : 0.04);
    for (const k of [-1, 1]) {
      const [A, B, C, D] = [at(k * wide, low - 0.94 * wide), at(0, low), at(0, high), at(k * wide, high - 0.94 * wide)];
      for (const p of k > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D]) { pos.push(p.x, p.y, p.z); tone.push(r, g, b); }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', pos, 3], ['color', tone, 3], ['uv', new Float32Array((pos.length / 3) * 2), 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.computeVertexNormals();
  return g;
}

/** The flap of spring steel the ball rolls on over: it lies on the playfield and is riveted to the floor of the ramp. */
function flap(view, rd) {
  const hw = rd.def.width / 2 - 0.25;
  const start = frame(view, rd.path, 0);
  const out = Math.max(1.5, start.z * 3.5);
  const ahead = new THREE.Vector3(-start.side.z, 0, start.side.x).multiplyScalar(-1); // up the ramp
  const line = [0, 0.12, 0.3, 0.55, out * 0.6, out].map((d) => ({ ...start, p: start.p.clone().addScaledVector(ahead, d - out).setY(0.02 + (start.z + 0.02) * ease(d, -out * 0.2, out)) }));
  for (const s of [0.8, 1.6, 2.4]) { const f = frame(view, rd.path, s); line.push({ ...f, p: on(f, 0, 0.04) }); }
  const g = sweep([[-hw, 0], [hw, 0], [hw, 0.06], [-hw, 0.06]], line.map((f) => f.p), { round: 0.02, steps: 1 });
  const corner = (i) => { const d = Math.min(0.55, i < 3 ? [0, 0.12, 0.3, 0.55][Math.floor(i)] + (i % 1) * 0.2 : 0.55); return 0.55 - Math.sqrt(0.55 ** 2 - (0.55 - d) ** 2); };
  view.still(reshape(g, line, (x, y, i) => [Math.sign(x) * (Math.abs(x) - corner(i)), y]), satin(view));
  const f = frame(view, rd.path, 1.7);
  for (const x of [-hw * 0.7, 0, hw * 0.7]) view.fasten('rivet', on(f, x, 0.09), 0.17);
}

/** Two rails to roll on, two to keep the ball in, and hoops welded around them. */
function wire(view, rd, run) {
  const steel = view.stock('rail', 'chrome');
  const r = view.layout.ballRadius;
  const start = run.from > 0 ? run.from - 1.2 : run.from; // it lies in the end of the plastic
  const line = frames(view, rd.path, start, run.to, 1);
  const free = !rd.def.next && !rd.def.switch;
  const g = r + GUARD;
  for (const s of [-1, 1]) {
    view.still(rod(thin(line.map((f) => on(f, s * 0.8, 0.1))), 0.13, { seg: 6, bend: 0 }), steel);
    const guard = thin(line.map((f) => on(f, s * g, r * 0.95)));
    if (free) { // it ends as a foot in the wood
      const end = guard.at(-1);
      const dir = end.clone().sub(guard.at(-2)).setY(0).normalize();
      const down = Math.min(0.6, end.y / 2);
      for (const a of [0.5, 1, Math.PI / 2]) guard.push(end.clone().addScaledVector(dir, down * Math.sin(a)).setY(end.y - down * (1 - Math.cos(a))));
      const foot = guard.at(-1).clone().setY(-0.2);
      guard.push(foot);
      view.still(turned([[0.32, 0], [0.26, 0.12, 0.05], [0, 0.12]], { seg: 12, steps: 1 }), steel, foot.clone().setY(0));
    }
    view.still(rod(guard, 0.13, { seg: 6, bend: 0 }), steel);
  }
  const n = Math.max(1, Math.round((run.to - run.from - 1.4) / 5.6));
  const hoops = Array.from({ length: n + 1 }, (_, i) => frame(view, rd.path, run.from + 0.4 + ((run.to - run.from - 1.4) * i) / n));
  const [w, low, bend] = [g + 0.22, -0.13, 0.85];
  const turn = [0, 1, 2, 3, 4].map((k) => (k * Math.PI) / 8);
  const bow = [[-w, r * 0.95], ...turn.map((a) => [bend - w - bend * Math.cos(a), low + bend - bend * Math.sin(a)]), ...turn.map((a) => [w - bend + bend * Math.sin(a), low + bend - bend * Math.cos(a)]), [w, r * 0.95]];
  for (const f of hoops) view.still(rod(bow.map(([across, up]) => on(f, across, up)), 0.1, { seg: 5, bend: 0 }), steel);
  return hoops;
}

/**
 * Hold up a track at some of its frames: on the wall or a post beside it if there is one, else on the wood where nothing is in
 * the way. `last` is where on its way it was held up last; the new last place is returned.
 */
function supports(view, spots, reach, height, last) {
  const steel = view.stock('rail', 'chrome');
  const seats = view.layout.posts.map((p) => ({ x: p.x, y: p.y, z: 2.34 }));
  for (const f of spots) {
    if (f.z < 2.2 || f.s - last < 9) continue;
    const table = (p) => [p.x + view.W / 2, view.L / 2 - p.z];
    const options = [];
    for (const s of [-1, 1]) {
      const edge = on(f, s * reach, height);
      const [x, y] = table(edge);
      const { far, wall } = beside(view, f, s);
      const [back, top] = (wall && seat(wall)) || [0, Infinity];
      if (far > reach && f.z > top) options.push({ cost: far - reach, edge, foot: on(f, s * (far + back), 0).setY(top) });
      for (const q of seats) options.push({ cost: Math.hypot(q.x - x, q.y - y), edge, foot: view.P(q.x, q.y, q.z) });
      if (room(view, x, y) > 0.35) options.push({ cost: 1.6, edge, foot: edge.clone().setY(0) });
    }
    const best = options.filter((o) => o.cost < 2.6).sort((a, b) => a.cost - b.cost)[0];
    if (!best) continue;
    last = f.s;
    const { edge, foot } = best;
    const knee = foot.clone().setY(edge.y);
    view.still(rod(knee.distanceTo(edge) < 0.3 ? [foot, edge] : [foot, knee, edge], 0.17, { seg: 7, bend: 0.6 }), steel);
    view.fasten('nut', foot, 0.25);
  }
  return last;
}

export default {
  build(view, root) {
    const M = view.skin.materials;
    const out = { clear: [], edge: [], ink: [] };
    for (const rd of view.physics.rides) {
      if (rd.kind === 'tunnel' || rd.def.float) continue; // nothing to see, or a flight: flights.js
      let held = -Infinity;
      for (const run of runs(rd)) {
        if (run.style === 'wire') held = supports(view, wire(view, rd, run), view.layout.ballRadius + GUARD + 0.2, 0.3, held);
        else {
          plastic(view, rd, run, out);
          held = supports(view, frames(view, rd.path, run.from, run.to, 1), rd.def.width / 2 + SHEET + 0.2, WALL, held);
        }
      }
      if (rd.def.entry && runs(rd)[0].style !== 'wire') flap(view, rd);
    }
    if (!out.clear.length) return;
    // Clear plastic hardly hides what is under it, but its gloss shows in full: the colour is thinned out, the reflections are not.
    const clear = (opacity) => {
      const s = M.ramp;
      return view.mat({ ...s, color: new THREE.Color(s.color).multiplyScalar(opacity), metalness: 0, opacity, emissiveIntensity: (s.emissiveIntensity ?? 0.5) * opacity }, { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, 'ramp');
    };
    const layers = [[merge(out.clear), clear((M.ramp.opacity ?? 0.45) * 0.3)], [merge(out.edge), clear(0.42)]];
    if (out.ink.length) layers.push([arrows(view, out.ink), view.mat({ color: '#ffffff', roughness: 0.5 }, { vertexColors: true })]);
    for (const [g, mat] of layers) {
      const m = new THREE.Mesh(g, mat);
      m.renderOrder = 2;
      root.add(m);
    }
  },
};
