// Surface finishes, made on the fly (no image files): a small tiling square of colour, normal and roughness.
//
// They are true to scale. Every finish says how many cm its square covers and how deep it is, and the shapes in
// detail.js carry their UVs in cm (one UV unit = TILE cm), so the grain on a post is as fine as on a cabinet side.
// The same heights can also push a shape's vertices about for real: see displace() in detail.js.
import * as THREE from 'three';
import { give } from './crew.js';
import { TILE, sizeOf } from './grain.js';
import './lights.js';

// Which finish each skin material gets unless the skin overrides it in `skin.finishes`.
export const DEFAULT_FINISH = {
  wall: 'wood', cabinet: 'wood', rail: 'brushed', plunger: 'chrome', bumperBody: 'plastic',
  plastic: 'plastic', post: 'plastic', flipper: 'plastic', target: 'plastic', dropTarget: 'plastic', bumperCap: 'plastic',
  rubber: 'rubber', sling: 'rubber', flipperRubber: 'rubber',
};

/** Bytes → a picture on the graphics card. bytes null: they come later, see made(). */
export function texture(bytes, w, h, { srgb = false, tiled = true, anisotropy = 8 } = {}) {
  const t = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = tiled ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * The pictures of one of the JOBS in grain.js: { map, normalMap, ... }, named and made as `looks` says. While a table is built
 * for the first time a worker fills them in (see crew.js), and they are blank until then: nothing may be drawn with them
 * before settled().
 */
export function made(job, spec, w, h, looks) {
  const set = Object.fromEntries(Object.entries(looks).map(([name, look]) => [name, texture(null, w, h, look)]));
  later(job, spec, Object.values(set));
  return set;
}
/** Fill these textures with what the job makes, one each. */
export function later(job, spec, textures) {
  for (const t of textures) t.source.dataReady = false;
  give(job, spec, (pictures) => textures.forEach((t, i) => {
    t.source.data.data = pictures[i];
    t.source.dataReady = true;
    t.needsUpdate = true;
  }));
}

const cache = new Map();
/** Remember a set of textures ({ map, normalMap, roughnessMap }) under a name, making it the first time. */
export function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

/**
 * { map, normalMap, roughnessMap } of a finish, for shapes whose UVs are in cm. `res` is the "Texture detail" setting;
 * `scale` makes it coarser (2) or finer (0.5).
 */
export function pbrSet(finish, res, anisotropy = 8, scale = 1) {
  const cm = sizeOf(finish);
  if (!cm) return null;
  return cached(`${finish}@${res}x${scale}`, () => {
    if (scale !== 1) { // the same pictures, repeated at another size
      const set = pbrSet(finish, res, anisotropy);
      return Object.fromEntries(Object.entries(set).map(([k, t]) => { const c = t.clone(); c.repeat.multiplyScalar(1 / scale); c.needsUpdate = true; return [k, c]; }));
    }
    const n = Math.max(128, res / 2);
    const set = made('finish', { finish, n }, n, n, { map: { srgb: true, anisotropy }, normalMap: { anisotropy }, roughnessMap: { anisotropy } });
    for (const t of Object.values(set)) t.repeat.setScalar(TILE / cm);
    return set;
  });
}

/** Drop every texture made here: the next material that needs one makes it again. */
export function forgetTextures() {
  for (const set of cache.values()) for (const t of Object.values(set || {})) t.dispose();
  cache.clear();
}
