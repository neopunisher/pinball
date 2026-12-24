// Holes sawn through the playfield: saucers that hold a ball and kick it out, sink holes, and the mouths where tunnels
// come back up. Each has a steel collar around it and a light inside.
import * as THREE from 'three';
import { place, seenFrom, spring, turned } from '../detail.js';
import { band } from '../draw.js';
import { lit, shine } from './lamps.js';

const WOOD = 1.27; // cm: the plywood, in six layers
const FLOOR = 4.25; // a ball that has dropped in lies this deep
const SEAT = 0.95; // a ball in a saucer rests on an edge of this radius, 0.53 cm down
const REST = -0.8; // the tip of a saucer's plunger; a ball that lies on it pushes it down to -0.93
const KICK = 0.5;
const DIP = 0.5; // a ball that only rolls across a hole sinks in this far at most

// outlines for turned(), from the outside inwards
const collar = (r) => [[r + 0.55, 0], [r + 0.55, 0.06, 0.05], [r + 0.12, 0.1, 0.08], [r - 0.06, 0.05, 0.08], [r - 0.06, -0.24]];
const dish = (r) => [[r - 0.05, 0], [r - 0.1, -0.1, 0.06], [1.7, -0.36, 0.5], [SEAT, -0.54, 0.05], [SEAT - 0.06, -0.62, 0.05], [SEAT - 0.08, -1.9], [0, -1.9]];
const cup = (r) => [[r, 0], [r, -WOOD, 0], [r * 0.93, -WOOD, 0], [r * 0.9, -FLOOR, 0.15], [0, -FLOOR]];

/** Every hole of this table: { x, y, r, color } and what is in it, `k` (a saucer or a sink hole) or `ride` (a tunnel). */
export function pits(view) {
  const { accent, accent2 } = view.skin.palette;
  const { kickers, holes, rides } = view.physics;
  return [
    ...kickers.map((k) => ({ x: k.def.x, y: k.def.y, r: k.def.r, color: accent2, k, saucer: true })),
    ...holes.map((k) => ({ x: k.def.x, y: k.def.y, r: k.def.r, color: k.def.color || accent2, k })),
    ...rides.filter((rd) => rd.kind === 'tunnel').map((ride) => {
      const [x, y] = ride.path.pts.at(-1);
      return { x, y, r: ride.def.exit?.r ?? 1.9, color: ride.def.color || accent, ride };
    }),
  ];
}

/** The marks a lathe leaves on steel. */
export const spun = (view) => view.relief('spun', { w: 5.2, deep: 0.012, soft: 0.02, hollow: 0.25, worn: 0.3, finish: 'brushed', px: 72 }, (c) => {
  c.fillStyle = '#fff';
  for (let r = 0.05; r < 2.6; r += 0.13) band(c, 0, 0, r, r + 0.06);
});

/** Which way a ball leaves a sink hole or comes into a tunnel's mouth, as an angle on the table. */
function gateway(view, { k, ride }) {
  const rd = ride || view.physics.rides.find((r) => r.def.id === k.def.to);
  if (!rd) return k.def.eject?.angle ?? -Math.PI / 2;
  const [a, b] = ride ? [rd.path.pts.at(-1), rd.path.pts.at(-2)] : rd.path.pts;
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

const linear = (hex) => `vec3(${new THREE.Color(hex).toArray().map((k) => k.toFixed(3))})`;
/** A deep hole seen from above: the layers of the wood, then a steel cup with an arched opening to the tunnel and a lamp across from it. */
const INSIDE = `
  float down = -at.y;
  float wall = smoothstep(0.84, 0.88, length(at.xz)); // 0 on the floor
  float soft = 2.4 * fwidth(down);
  vec3 wood = mix(${linear('#e8c795')}, ${linear('#a97b48')}, smoothstep(0.5 - soft, 0.5 + soft, 2.0 * abs(fract(down / 0.424 + 0.25) - 0.5)));
  float cup = smoothstep(${WOOD} - 0.01, ${WOOD} + 0.01, down);
  outgoingLight *= mix(wood, vec3(0.42 - 0.07 * down), cup);
  vec3 near = vec3(at.x + 0.9, 0.42 * (down - 2.6), at.z);
  float lamp = length(vec2(atan(at.z, -at.x) * 2.2, down - 2.6));
  outgoingLight *= 1.0 - 0.8 * wall * (1.0 - smoothstep(0.42, 0.46, lamp));
  outgoingLight += glow * cup * (0.16 + 0.45 * exp(-1.6 * dot(near, near)) + (0.7 + 2.6 * exp(-22.0 * lamp * lamp)) * wall * (1.0 - smoothstep(0.32, 0.36, lamp)));
  outgoingLight *= 1.0 - wall * (1.0 - smoothstep(1.4, 1.5, length(vec2(atan(at.z, at.x) * 2.2, min(0.0, down - 3.0)))));`;

/** How high the middle of a ball of radius b is that lies on this outline, d cm from the axis. */
function bed(outline, b, d) {
  let y = d < outline[0][0] ? -9 : b;
  for (let j = 1; j < outline.length; j++) for (let k = 0; k <= 20; k++) {
    const off = outline[j - 1][0] + ((outline[j][0] - outline[j - 1][0]) * k) / 20 - d;
    if (Math.abs(off) < b) y = Math.max(y, outline[j - 1][1] + ((outline[j][1] - outline[j - 1][1]) * k) / 20 + Math.sqrt(b * b - off * off));
  }
  return y;
}

/** Let the balls roll over the edge of a hole, and out of it again: the physics only says how far down they are in its middle. */
function settle(view, t) {
  for (const m of view.ballMeshes.values()) {
    const p = m.position;
    const own = m.userData;
    const b = view.physics.r * m.scale.x;
    if (!(p.y <= own.was)) own.lay = t; // it is new here, or on its way up
    own.was = p.y;
    for (const o of view.dyn.pits) {
      const d = Math.hypot(p.x - o.at.x, p.z - o.at.z);
      if (d > o.outline[0][0] + b || p.y > b + 0.01) continue; // elsewhere, or on a ramp above it
      if (p.y < 0 && !o.saucer) m.visible = true; // the view hides what is below the table, but here one can look in
      if (p.y < -2.8) continue; // on the floor, and on its way through the tunnel
      const y = bed(o.outline, b, d);
      if (y > b - 0.005) own.lay = t;
      const fall = 490 * (t - own.lay) ** 2; // since it lay on something
      p.y = Math.max(y, Math.min(p.y, b - (p.y < b ? fall : Math.min(DIP, fall))));
    }
  }
}

export default {
  build(view, root) {
    const chrome = view.stock('rail', 'chrome');
    const all = pits(view);
    for (const o of all) {
      const { r } = o;
      const at = (o.at = view.P(o.x, o.y));
      o.outline = [...collar(r), ...(o.saucer ? dish : cup)(r)];
      o.base = new THREE.Color(o.color);
      view.still(turned(collar(r), { seg: 48, steps: 1 }), chrome, at);
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) * Math.PI) / 2;
        view.fasten('screw', new THREE.Vector3(at.x + (r + 0.34) * Math.cos(a), 0.07, at.z + (r + 0.34) * Math.sin(a)), 0.15);
      }
    }
    view.dyn.pits = all;

    const deep = all.filter((o) => !o.saucer);
    if (deep.length) {
      const mesh = lit(view, turned(cup(1), { seg: 48, steps: 2 }), view.mat({ color: '#ffffff', roughness: 0.55 }, {}, 'brushed'),
        deep.map((o) => place(o.at, [0, gateway(view, o), 0]).scale(new THREE.Vector3(o.r, 1, o.r))), INSIDE);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      deep.forEach((o, i) => view.dyn.holes.push({ ...o, mesh, i }));
    }

    for (const o of all.filter((q) => q.saucer)) {
      const { r, at } = o;
      const steel = view.mat(view.skin.materials.rail, { relief: spun(view) }, 'brushed');
      const mesh = lit(view, seenFrom(turned(dish(r), { seg: 48, steps: 2 }), 'top', [5.2, 5.2]), steel, [place(at)],
        `float near = 1.0 - smoothstep(0.9, ${(r - 0.2).toFixed(2)}, length(at.xz));
        outgoingLight = outgoingLight * (1.0 - 0.88 * smoothstep(0.5, 1.6, -at.y)) + glow * near * near;`);
      mesh.castShadow = mesh.receiveShadow = true;
      const plunger = new THREE.Mesh(turned([[0.4, -1.4], [0.4, 0, 0.16], [0, 0]], { seg: 20, steps: 2 }), chrome);
      const a = o.k.def.eject?.angle ?? -Math.PI / 2;
      const axis = new THREE.Vector3(0.18 * Math.cos(a), 1, -0.18 * Math.sin(a)).normalize(); // it leans the way it kicks
      plunger.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      view.still(spring(0.58, 0.05, 0.75, 3, 5), chrome, view.P(o.x, o.y, -1.88));
      root.add(mesh, plunger);
      view.dyn.kickers.push({ ...o, mesh, plunger, axis });
    }
  },
  update(view, { t, gt }) {
    settle(view, t);
    for (const s of view.dyn.kickers) {
      const since = gt - (s.k.fireT ?? -9);
      // the coil throws the plunger up at once, its spring takes a while to bring it back
      const up = since < 0 || since > 0.25 ? 0 : since < 0.02 ? since / 0.02 : (1 - (since - 0.02) / 0.23) ** 2;
      const rest = s.k.held ? REST - 0.13 : REST;
      s.plunger.position.copy(s.at).addScaledVector(s.axis, rest + (KICK - rest) * up);
      shine(s.mesh, 0, s.base, (s.k.held ? 1.9 + 1.2 * Math.sin(t * 18) : 0.6 + 0.4 * Math.sin(t * 3)) + 2.5 * up);
    }
    for (const h of view.dyn.holes) {
      const busy = h.k ? !!h.k.held : h.ride.riding.length > 0;
      shine(h.mesh, h.i, h.base, busy ? 2 + 1.2 * Math.sin(t * 18) : 0.55 + 0.3 * Math.sin(t * 2.5));
    }
  },
};
