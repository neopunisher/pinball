// Lamps: inserts of clear coloured plastic set flush into the wood, moulded into facets underneath, with a bulb below each.
import * as THREE from 'three';
import { INSERTS } from '../../skins/_paint.js';
import { outline, place, plate, turned } from '../detail.js';
import { disk, rays } from '../draw.js';

const TAU = Math.PI * 2;
const DRAWN = 2.7; // the facets are drawn on a square this wide, around a lamp of size 1
const HEIGHT = { circle: 0.012, rect: 0.017, tri: 0.022, arrow: 0.027, star: 0.032 }; // where two overlap, one lies on the other

/**
 * Leave a material that lies on the wood out over the openings in it, [{ x, y, r }] or [{ x, y, w, d }]. For onBeforeCompile; `spot` is the GLSL of a
 * vertex's place on the table. (Cut into the shape itself, round openings leave long thin triangles that tear what is painted on them.)
 */
export function saw(view, sawn, s, spot) {
  const [round, square] = [sawn.filter((o) => !o.w), sawn.filter((o) => o.w)];
  if (!sawn.length) return;
  s.uniforms.sawn = { value: round.map((o) => { const p = view.P(o.x, o.y); return new THREE.Vector3(p.x, p.z, o.r); }) };
  s.vertexShader = `varying vec2 vSpot;\n${s.vertexShader}`.replace('#include <project_vertex>', `vSpot = ${spot};\n#include <project_vertex>`);
  if (square.length) s.uniforms.square = { value: square.map((o) => { const p = view.P(o.x, o.y); return new THREE.Vector4(p.x, p.z, o.w / 2, o.d / 2); }) };
  const each = (list, name, type, inside) => (list.length ? [`uniform ${type} ${name}[${list.length}];\n`, `\nfor (int i = 0; i < ${list.length}; i++) if (${inside}) discard;`] : ['', '']);
  const [has, cuts] = each(round, 'sawn', 'vec3', 'distance(vSpot, sawn[i].xy) < sawn[i].z');
  const [has2, cuts2] = each(square, 'square', 'vec4', 'all(lessThan(abs(vSpot - square[i].xy), square[i].zw))');
  s.fragmentShader = `varying vec2 vSpot;\n${has}${has2}${s.fragmentShader}`.replace('void main() {', `void main() {${cuts}${cuts2}`);
}

/** What is different in the shader of something that is sawn like this. */
export const sawnKey = (sawn) => { const n = sawn.filter((o) => o.w).length; return n ? `${sawn.length - n}+${n}` : `${sawn.length}`; };

/**
 * Copies of one shape, each with a light of its own, drawn in one go. `glsl` says how that light comes out: it changes
 * outgoingLight, and knows `glow` (the copy's light, set it with shine(): 1 is as bright as white paper, whatever the skin's
 * exposure), `at` (the spot, in the shape's own coordinates) and `shade` (how bright the relief or finish is there).
 * `sawn`: holes in the wood, where a copy ends.
 */
export function lit(view, geometry, material, places, glsl, sawn = []) {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
  places.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.glow = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('glow', mesh.glow);
  material.onBeforeCompile = (s) => {
    saw(view, sawn, s, '(instanceMatrix * vec4(position, 1.0)).xz');
    s.uniforms.dim = { value: 1 / view.exposure };
    s.vertexShader = `attribute vec3 glow;\nuniform float dim;\nvarying vec3 vGlow;\nvarying vec3 vAt;\n${s.vertexShader}`
      .replace('#include <project_vertex>', 'vGlow = glow * dim;\nvAt = position;\n#include <project_vertex>');
    s.fragmentShader = `varying vec3 vGlow;\nvarying vec3 vAt;\n${s.fragmentShader}`
      // where the surface turns a lot within one pixel, its highlight would break up into sparkling dots: spread it out instead
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 bend = fwidth(normal);\nroughnessFactor = pow(pow(roughnessFactor, 4.0) + min(0.18, 0.5 * dot(bend, bend)), 0.25);')
      .replace('#include <opaque_fragment>', `{
      vec3 glow = vGlow;
      vec3 at = vAt;
      float shade = 1.0;
      #ifdef USE_MAP
        shade = sampledDiffuseColor.g;
      #endif
      ${glsl}
    }
    #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => glsl + sawnKey(sawn);
  return mesh;
}
/** Set the light of copy `i`: `color` times `k`. */
export function shine(mesh, i, color, k) {
  mesh.glow.setXYZ(i, color.r * k, color.g * k, color.b * k);
  mesh.glow.needsUpdate = true;
}

/** The facets under an insert: a lens and rays, the ridges of a star, or ribs that point the way of an arrow. */
const facets = (view, shape) => view.relief(`insert:${shape}`, { w: DRAWN, deep: 0.2, soft: 0.05, level: 0.45, hollow: 0.7, worn: 0.6, finish: null, px: 96 }, (c) => {
  const edge = INSERTS[shape];
  const line = (color, ...pts) => { c.strokeStyle = color; c.beginPath(); for (const [x, y] of pts) c.lineTo(x, -y); c.stroke(); };
  c.fillStyle = '#fff';
  c.lineWidth = 0.13;
  if (!edge) {
    rays(c, 18, 0.36, 0.88, 0.1);
    disk(c, 0, 0, 0.22);
  } else if (shape === 'star') edge.forEach(([x, y], i) => line(i % 2 ? '#000' : '#fff', [0, 0], [x * 0.92, y * 0.92]));
  else for (let x = -2.2; x < 1.2; x += 0.3) line('#fff', [x, 1.1], [x + 1.1, 0], [x, -1.1]);
});

/** An insert of size 1, its bottom on height 0. */
function insert(shape) {
  const g = INSERTS[shape] ? plate(outline(INSERTS[shape], 0.06), 0.04, { round: 0.019, steps: 1, seg: 3 }) : turned([[1, 0], [0.96, 0.04], [0, 0.04]], { round: 0, seg: 28 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, 0.5 + p.getX(i) / DRAWN, 0.5 - p.getZ(i) / DRAWN);
  return g;
}

/** A lamp's plastic takes on its colour, which a mode may change. */
function tint(l) {
  l.was = l.lamp.color;
  l.color.set(l.was);
  l.mesh.setColorAt(l.i, l.color);
  l.mesh.instanceColor.needsUpdate = true;
}

export default {
  build(view, root) {
    const kinds = new Map();
    for (const lamp of view.lamps.map.values()) {
      const shape = INSERTS[lamp.def.shape] ? lamp.def.shape : 'circle';
      kinds.set(shape, [...(kinds.get(shape) || []), lamp]);
    }
    const lamps = [...kinds.values()].flat();
    if (!lamps.length) return;
    const { sawn } = view.dyn;
    const flat = (m, s) => m.scale(new THREE.Vector3(s, 1, s));
    // the light that spills onto the wood around a lit lamp
    const spill = lit(view, new THREE.CircleGeometry(1, 16).rotateX(-TAU / 4), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      lamps.map(({ def }) => flat(place(view.P(def.x, def.y, 0.1)), def.size * 3.4)),
      'float far = min(1.0, length(at.xz)); outgoingLight += glow * 1.2 * pow(1.0 - far, 3.0);', sawn);
    spill.renderOrder = -1; // under everything else you can see through
    root.add(spill);
    let n = 0;
    for (const [shape, list] of kinds) {
      const mesh = lit(view, insert(shape), view.mat({ color: '#ffffff', roughness: 0.25, clearcoat: 0.5 }, { relief: facets(view, shape) }),
        list.map(({ def }) => flat(place(view.P(def.x, def.y, HEIGHT[shape]), [0, def.rot || 0, 0]), def.size)),
        'outgoingLight += glow * mix(0.4, 1.0, shade) * (0.35 + 1.5 * exp(-3.2 * dot(at.xz, at.xz)));', sawn);
      mesh.receiveShadow = true;
      root.add(mesh);
      list.forEach((lamp, i) => { const l = { lamp, mesh, i, spill, n: n++, v: 0, color: new THREE.Color() }; tint(l); view.dyn.lamps.push(l); });
    }
  },
  update(view, { dt }) {
    view.lamps.update(view.game.t);
    const k = view.calm ? 1 - Math.exp(-4 * dt) : 1; // for a player who asked for less motion no lamp blinks: it swells and fades
    for (const l of view.dyn.lamps) {
      if (l.was !== l.lamp.color) tint(l);
      l.v += (view.lamps.value(l.lamp.def.id) - l.v) * k;
      shine(l.mesh, l.i, l.color, 1.8 * l.v);
      shine(l.spill, l.n, l.color, 0.45 * l.v);
    }
  },
};
