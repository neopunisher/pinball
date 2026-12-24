// The playfield: a sheet of painted plywood under lacquer, sawn open where something is sunk into it.
import * as THREE from 'three';
import { outlinePath, paintPlayfield } from '../../skins/_paint.js';
import { cached, fbm, normalBytes, texture } from '../pbr.js';
import { pits } from './holes.js';
import { saw } from './lamps.js';
import { reach } from './magnets.js';

const VENEER = 12; // cm: the grain repeats after this much

const luminance = (color) => { const c = new THREE.Color(color); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
/** How bright white paint would be in this skin's room (measured on the table; 1 is paper white in the picture). */
const daylight = ({ exposure, skin: { lighting: { key, ambient, env = 0.8 } } }) => exposure * (0.3 * key.intensity * luminance(key.color) + 1.72 * env + 0.32 * ambient.intensity * luminance(ambient.color));

/** Every round hole to saw, [{ x, y, r }]. Parts that are sunk into the table, such as a bowl, say so themselves. */
function openings(view) {
  const { magnets, parts } = view.physics;
  return [...pits(view), ...magnets.map((m) => ({ x: m.def.x, y: m.def.y, r: reach(view, m) - 0.05 })), ...[...parts.values()].map((it) => it.el.cut?.(it)).filter(Boolean)];
}

/** The art on a canvas, 38 pixels per cm at the usual texture detail, and nothing outside the table. A phone takes no canvas above 16 million pixels. */
function paint(view) {
  const { W, L } = view;
  const most = matchMedia('(pointer: coarse)').matches ? 3072 : 6144;
  const S = Math.min(view.quality.texRes * 4, most, view.renderer.capabilities.maxTextureSize) / L; // pixels per cm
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
  return tex;
}

/** The wood under the paint: fine fibres up the table, as a normal map with their tone in its alpha. From afar it averages out to nothing. */
const veneer = (view) => cached(`veneer@${view.quality.texRes}`, () => {
  const w = view.quality.texRes; // sharp across the fibres; along them there is little to see
  const h = w / 4;
  const H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = fbm(y / h, x / w, 5, 150, 2, 47);
  const out = normalBytes(H.map((k) => k * 0.004), w, h, VENEER / w);
  for (let i = 0; i < H.length; i++) out[i * 4 + 3] = 255 * H[i];
  return { normalMap: texture(out, w, h, { anisotropy: view.anisotropy }) };
}).normalMap;

export default {
  build(view, root) {
    const { W, L } = view;
    const sawn = (view.dyn.sawn = openings(view));
    // Paint hardly shines by itself: all the gloss (Customize: Glass shine) comes from the clear lacquer on top. A shiny
    // base would spread the light of the whole room over the art as a grey haze.
    const { glass } = view.quality;
    const mat = new THREE.MeshPhysicalMaterial({ map: paint(view), alphaTest: 0.5, roughness: glass ? 0.7 : 0.9, specularIntensity: 0.05 });
    mat.color.setScalar(Math.min(1.5, Math.max(0.6, 1.3 / daylight(view)))); // bright paint is bright in a dim room too, and in none does it glow like a lamp
    mat.userData.ownMap = true;
    if (view.pbrOn) {
      mat.clearcoat = glass ? 0.3 : 0;
      mat.clearcoatRoughness = 0.06;
      mat.normalMap = veneer(view);
      mat.normalMap.repeat.set(W / VENEER, L / VENEER);
      mat.normalScale.set(0.4, 0.4);
    }
    mat.onBeforeCompile = (s) => {
      saw(view, sawn, s, 'position.xz');
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_NORMALMAP\ndiffuseColor.rgb *= 0.93 + 0.14 * texture2D(normalMap, vNormalMapUv).a;\n#endif');
    };
    mat.customProgramCacheKey = () => `playfield ${sawn.length}`;
    view.dyn.playfield = mat;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), mat);
    mesh.receiveShadow = true;
    root.add(mesh);
  },
};
