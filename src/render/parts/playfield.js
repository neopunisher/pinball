// The playfield: a sheet of painted plywood under lacquer, sawn open where something is sunk into it. In the lanes the wires
// of the rollover switches stick out of it.
import * as THREE from 'three';
import { outlinePath, paintPlayfield } from '../../skins/_paint.js';
import { outline, rod } from '../detail.js';
import { Ground, ROOM } from '../ground.js';
import { cached, made } from '../pbr.js';
import { pits } from './holes.js';
import { saw, sawnKey } from './lamps.js';
import { reach } from './magnets.js';

const VENEER = 12; // cm: the grain repeats after this much
const WIRE = { r: 0.075, high: 0.45, flat: 0.9, slot: 1.45 }; // a rollover's wire, how far it sticks out, and half the length of its straight top and of its slot

const _m = new THREE.Matrix4();
const luminance = (color) => { const c = new THREE.Color(color); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
/** How bright white paint would be in this skin's room (measured on the table; 1 is paper white in the picture). */
const daylight = ({ exposure, skin: { lighting: { key, ambient, env = 0.8 } } }) => exposure * (0.3 * key.intensity * luminance(key.color) + 1.72 * env + 0.32 * ambient.intensity * luminance(ambient.color));

/** Every hole to saw, [{ x, y, r }], or a rectangle [{ x, y, r, w, d }]. Parts that are sunk into the table, such as a bowl, say so themselves. */
function openings(view) {
  const { magnets, parts } = view.physics;
  return [...pits(view), ...magnets.map((m) => ({ x: m.def.x, y: m.def.y, r: reach(view, m) - 0.05 })), ...[...parts.values()].flatMap((it) => it.el.cut?.(it) ?? [])];
}

/** The art on a canvas, 38 pixels per cm at the usual texture detail, and nothing outside the table. A phone takes no canvas above 16 million pixels. */
function paint(view) {
  const { W, L } = view;
  const S = Math.min(view.quality.texRes * 4, view.tier.art, view.renderer.capabilities.maxTextureSize) / L; // pixels per cm
  const old = view.art;
  if (old?.skin === view.skin && old.S === S && view.renderer.properties.has(old.tex)) return old.tex; // the card has it already, and it is the largest picture there is
  if (old) view.gone.push(() => old.tex.dispose());
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * S);
  cv.height = Math.round(L * S);
  const c = cv.getContext('2d');
  paintPlayfield(c, view.skin, view.layout, S);
  c.globalCompositeOperation = 'destination-in';
  outlinePath(c, view.layout, S);
  c.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = view.anisotropy;
  view.art = { skin: view.skin, S, tex };
  return tex;
}

/** The wood under the paint: fine fibres up the table, as a normal map with their tone in its alpha. Sharp across them; along them there is little to see. */
const veneer = (view) => cached(`veneer@${view.quality.texRes}`, () => {
  const w = view.quality.texRes;
  return made('veneer', { w, h: w / 4, cm: VENEER }, w, w / 4, { normalMap: { anisotropy: view.anisotropy } });
}).normalMap;

/** Where the wires go: in the lane before or behind the lamp of the rollover, on the side where all of its kind have room. */
function lanes(view) {
  const { rollovers, lamps, labels, bumpers, posts, toys } = view.layout;
  const things = [
    ...[...view.dyn.sawn, ...bumpers, ...posts, ...toys, ...[...view.physics.parts.values()].map((it) => it.cfg)].map(({ x, y, r = 1.5 }) => ({ x, y, r, w: 0, h: 0 })),
    ...lamps.map(({ x, y, size }) => ({ x, y, r: size, w: 0, h: 0 })),
    ...labels.map(({ x, y, rot, size, text }) => ({ x, y, r: 0, w: size * (rot ? 0.4 : 0.35 * text.length), h: size * (rot ? 0.35 * text.length : 0.4) })),
  ];
  const free = (at) => !things.some((o) => Math.hypot(Math.max(0, Math.abs(o.x - at.x) - o.w), Math.max(0, Math.abs(o.y - at.y) - o.h - WIRE.slot)) < o.r + 0.3);
  const beside = (side) => ({ x, y }) => {
    const lamp = lamps.find((l) => Math.hypot(l.x - x, l.y - y) < l.size);
    return { x, y: lamp ? lamp.y + side * (lamp.size + 0.35 + WIRE.slot) : y };
  };
  return [...new Set(rollovers.map((d) => d.kind))].flatMap((kind) => {
    const list = rollovers.filter((d) => d.kind === kind);
    return [-1, 1].map((side) => list.map(beside(side))).find((spots) => spots.every(free)) || [];
  });
}

export default {
  build(view, root) {
    const { W, L } = view;
    const sawn = (view.dyn.sawn = openings(view));
    // Paint hardly shines by itself: all the gloss (menu: Glass shine) comes from the clear lacquer on top. A shiny
    // base would spread the light of the whole room over the art as a grey haze.
    const { glass } = view.quality;
    const mat = new THREE.MeshPhysicalMaterial({ map: paint(view), alphaTest: 0.5, roughness: glass ? 0.7 : 0.9, specularIntensity: 0.05 });
    mat.color.setScalar(Math.min(1.5, Math.max(0.6, 1.3 / daylight(view)))); // bright paint is bright in a dim room too, and in none does it glow like a lamp
    if (view.pbrOn) {
      mat.clearcoat = glass && view.lacquered ? 0.3 : 0;
      mat.clearcoatRoughness = 0.06;
      mat.normalMap = veneer(view);
      mat.normalMap.repeat.set(W / VENEER, L / VENEER);
      mat.normalScale.set(0.4, 0.4);
    }
    // and it is darker where little of the room's light gets in: around what stands on it, and under a ball (see ground.js)
    const old = view.ground;
    if (old) view.gone.push(() => old.dispose());
    const ground = (view.ground = view.pbrOn && view.skin.render?.contact !== false ? new Ground(view) : null);
    if (ground) { mat.aoMap = ground.texture; mat.color.multiplyScalar(ROOM); }
    mat.onBeforeCompile = (s) => {
      ground?.ballShade(s, 'position');
      saw(view, sawn, s, 'position.xz');
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_NORMALMAP\ndiffuseColor.rgb *= 0.93 + 0.14 * texture2D(normalMap, vNormalMapUv).a;\n#endif');
    };
    mat.customProgramCacheKey = () => `playfield ${sawnKey(sawn)} ${!!ground}`;
    view.dyn.playfield = mat;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1; // after everything that stands on it: what they hide of the wood, and that is much, is not worked out at all
    root.add(mesh);

    const wires = (view.dyn.wires = lanes(view).map(({ x, y }, i) => ({ i, at: view.P(x, y), high: 0, was: null })));
    if (!wires.length) return;
    const { r, flat, slot } = WIRE;
    const bent = rod([[-0.6, -flat - 0.4], [0, -flat], [0, flat], [-0.6, flat + 0.4]].map(([h, z]) => new THREE.Vector3(0, h - r, z)), r, { seg: 6 });
    const steel = new THREE.InstancedMesh(bent, view.stock('rail', 'chrome').clone(), wires.length); // its own: a material that copies and single pieces share is set up anew whenever the one follows the other
    steel.castShadow = true;
    root.add(steel);
    const gap = new THREE.ShapeGeometry(outline([[-0.17, -slot], [0.17, -slot], [0.17, slot], [-0.17, slot]], 0.16), 3).rotateX(-Math.PI / 2);
    const dark = view.mat({ color: '#0b0806', roughness: 1 });
    for (const w of wires) {
      w.mesh = steel;
      view.still(gap.clone(), dark, w.at.clone().setY(0.012), null, false);
    }
  },
  update({ dyn: { wires }, ballMeshes, physics, ground, shown }) {
    ground?.follow(shown);
    for (const w of wires) w.high = WIRE.high;
    for (const m of ballMeshes.values()) { // a ball that rolls over a wire presses it down
      const p = m.position;
      const b = physics.r * m.scale.x;
      if (p.y > 0) for (const w of wires) {
        const d = Math.hypot(p.x - w.at.x, Math.max(0, Math.abs(p.z - w.at.z) - WIRE.flat));
        if (d < b) w.high = Math.min(w.high, p.y - Math.sqrt(b * b - d * d));
      }
    }
    for (const w of wires) if (w.high !== w.was) {
      w.mesh.setMatrixAt(w.i, _m.makeTranslation(w.at.x, (w.was = w.high), w.at.z));
      w.mesh.instanceMatrix.needsUpdate = true;
    }
  },
};
