// Procedural PBR texture sets (albedo modulation, tangent-space normal, roughness) generated on the fly:
// no image files, fully tileable, resolution scaled by the "Texture detail" setting.
import * as THREE from 'three';

// Which finish each skin material gets unless the skin overrides it in `skin.finishes`.
export const DEFAULT_FINISH = {
  wall: 'wood', cabinet: 'wood', rail: 'brushed', plunger: 'brushed', bumperBody: 'brushed',
  plastic: 'plastic', post: 'plastic', flipper: 'plastic', target: 'plastic', dropTarget: 'plastic', bumperCap: 'plastic',
  rubber: 'rubber', sling: 'rubber', flipperRubber: 'rubber',
};

// Per finish: texture repeat across a UV tile, normal strength, how strongly albedo/roughness vary.
const SPEC = {
  wood: { repeat: [1, 1], normal: 2.2, albedo: 0.35, rough: 0.25 },
  brushed: { repeat: [2, 2], normal: 1.4, albedo: 0.08, rough: 0.5 },
  plastic: { repeat: [3, 3], normal: 0.5, albedo: 0.03, rough: 0.2 },
  rubber: { repeat: [4, 4], normal: 2.6, albedo: 0.06, rough: 0.12 },
  playfield: { repeat: [1, 1], normal: 0.6, albedo: 0, rough: 0.55 },
};

const cache = new Map();

function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// tileable value noise: lattice of period (px, py)
function vnoise(x, y, px, py, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const X0 = ((xi % px) + px) % px;
  const Y0 = ((yi % py) + py) % py;
  const X1 = (X0 + 1) % px;
  const Y1 = (Y0 + 1) % py;
  const a = hash(X0, Y0, s);
  const b = hash(X1, Y0, s);
  const c = hash(X0, Y1, s);
  const d = hash(X1, Y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(u, v, fx, fy, oct, s) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < oct; o++) {
    const px = fx << o;
    const py = fy << o;
    sum += amp * vnoise(u * px, v * py, px, py, s + o * 17);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

// height (0..1), albedo multiplier (0..1), roughness multiplier (0..1) for one texel
const GEN = {
  wood(u, v) {
    const warp = fbm(u, v, 2, 6, 3, 3) * 3.0;
    const ring = 0.5 + 0.5 * Math.sin((u * 14 + warp) * Math.PI * 2);
    const fibre = fbm(u, v, 3, 220, 2, 9); // long fine fibres along v
    const pore = vnoise(u * 160, v * 40, 160, 40, 21);
    const h = 0.45 * fibre + 0.25 * ring + 0.3 * pore * pore;
    return [h, 0.65 + 0.35 * (1 - ring * 0.8) * (0.7 + 0.3 * fibre), 0.45 + 0.55 * (pore * 0.6 + fibre * 0.4)];
  },
  brushed(u, v) {
    const streak = fbm(u, v, 3, 420, 2, 5); // brushing runs along u
    const fine = vnoise(u * 8, v * 700, 8, 700, 13);
    const h = 0.6 * streak + 0.4 * fine;
    return [h, 0.9 + 0.1 * streak, 0.3 + 0.7 * fine];
  },
  plastic(u, v) {
    const peel = fbm(u, v, 24, 24, 3, 7);
    return [peel, 0.97 + 0.03 * peel, 0.5 + 0.5 * peel];
  },
  rubber(u, v) {
    const g = vnoise(u * 180, v * 180, 180, 180, 31);
    const g2 = fbm(u, v, 48, 48, 3, 33);
    return [0.6 * g + 0.4 * g2, 0.9 + 0.1 * g2, 0.8 + 0.2 * g];
  },
  playfield(u, v) {
    const scuff = fbm(u, v, 6, 10, 4, 41);
    const grain = vnoise(u * 300, v * 500, 300, 500, 43);
    return [0.4 * scuff + 0.6 * grain, 1, 0.35 + 0.35 * scuff + 0.3 * grain];
  },
};

/** Returns { map, normalMap, roughnessMap, repeat } for a finish at the given resolution (cached). */
export function pbrSet(finish, res, anisotropy = 8) {
  const key = finish + '@' + res;
  if (cache.has(key)) return cache.get(key);
  const gen = GEN[finish];
  const spec = SPEC[finish];
  if (!gen) return null;
  const N = res;
  const H = new Float32Array(N * N);
  const A = new Uint8ClampedArray(N * N * 4);
  const R = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const [h, a, r] = gen(x / N, y / N);
      const i = y * N + x;
      H[i] = h;
      const av = (1 - spec.albedo * (1 - a) * 3) * 255; // darkens grain/pores, never brighter than the base colour
      A[i * 4] = A[i * 4 + 1] = A[i * 4 + 2] = Math.max(0, Math.min(255, av));
      A[i * 4 + 3] = 255;
      const rv = (1 - spec.rough * (1 - r)) * 255; // roughness multiplier, 1 = the skin's value
      R[i * 4] = R[i * 4 + 1] = R[i * 4 + 2] = Math.max(0, Math.min(255, rv));
      R[i * 4 + 3] = 255;
    }
  }
  const Nm = new Uint8ClampedArray(N * N * 4);
  const k = spec.normal * (N / 256);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const l = H[y * N + ((x + N - 1) % N)];
      const r = H[y * N + ((x + 1) % N)];
      const t = H[((y + N - 1) % N) * N + x];
      const b = H[((y + 1) % N) * N + x];
      let nx = (l - r) * k;
      let ny = (b - t) * k; // +Y up in tangent space; image rows run downward
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * N + x) * 4;
      Nm[i] = (nx * 0.5 + 0.5) * 255;
      Nm[i + 1] = (ny * 0.5 + 0.5) * 255;
      Nm[i + 2] = (nz * 0.5 + 0.5) * 255;
      Nm[i + 3] = 255;
    }
  }
  const tex = (data, srgb) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const set = { map: tex(A, true), normalMap: tex(Nm, false), roughnessMap: tex(R, false), repeat: spec.repeat, normal: spec.normal };
  cache.set(key, set);
  return set;
}

export function disposePbrCache() {
  for (const s of cache.values()) { s.map.dispose(); s.normalMap.dispose(); s.roughnessMap.dispose(); }
  cache.clear();
}
