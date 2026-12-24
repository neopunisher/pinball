// Things and surfaces that more than one kind of room uses (see ../room.js and shell.js).
//
// A surface is a few lines of GLSL: void make(vec2 p, out Stuff s) says for a spot p (cm) its colour, how high it is (cm), how
// rough, and how much of it is metal. It repeats every `tile` cm. tones[0..3] are its colours. The helpers are in shell.js.
import * as THREE from 'three';
import * as kit from '../detail.js';
import { GROUND, sheet } from './shell.js';

const { outline, place } = kit;
export const at = (x, y, z, turn = null, scale = 1) => place([x, y, z], turn, scale);
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** Random numbers that are the same every time. */
export const dice = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const surface = (tile, tones, body) => ({ tile, tones, glsl: `void make(vec2 p, out Stuff s) { const float size = ${tile.toFixed(1)}; ${body} }` });

export const SURFACES = {
  /** A cut or grown rock face. */
  rock: (tones = ['#1d1a19', '#5d544c', '#2a2320', '#77695a']) => surface(180, tones, `
    vec2 q = p / 30.0;
    vec2 per = vec2(6.0);
    q += (vec2(rough5(q, per), rough5(q + 3.7, per)) - 0.48) * 1.1;
    vec3 c = pebbles(q, per);
    float face = smoothstep(0.0, 0.3, c.y);
    float r = ridges(p / 45.0, vec2(4.0));
    float fine = rough5(p / 7.5, vec2(24.0));
    s.high = 4.0 * face + 3.0 * (c.z - 0.5) * face + 2.6 * r + 1.3 * fine;
    float dirt = rough5(p / 22.5 + 2.0, vec2(8.0));
    s.col = mix(tones[0], tones[1], clamp(0.25 + 0.5 * face * (0.4 + c.z) + 0.7 * (fine - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.5 * smoothstep(0.55, 0.8, r) * face);
    s.col = mix(s.col, tones[2], smoothstep(0.45, 0.75, dirt) * 0.7);
    s.rough = 0.92 - 0.25 * smoothstep(0.6, 0.3, dirt) * r;
    s.metal = 0.0;`),
  /** Squared blocks of stone, laid in rows. */
  ashlar: (tones = ['#2b2623', '#6b6157', '#1a1715', '#8a7c6c']) => surface(120, tones, `
    vec2 w = p + (vec2(rough5(p / 15.0, vec2(8.0)), rough5(p / 15.0 + 9.1, vec2(8.0))) - 0.48) * 2.2;
    vec3 c = blocks(w, vec2(40.0, 24.0), vec2(3.0, 5.0), 0.35, 2.4);
    float fine = rough5(p / 5.0, vec2(24.0));
    float up = smoothstep(0.2, 2.2, c.x);
    s.high = 1.7 * up + 0.7 * (c.y - 0.5) * up + 0.9 * fine;
    s.col = mix(tones[0], tones[1], clamp(0.3 + 0.55 * c.z + 0.8 * (fine - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.35 * smoothstep(0.6, 1.0, c.y));
    s.col = mix(tones[2], s.col, 0.15 + 0.85 * up);
    s.rough = 0.9 - 0.2 * up * c.y;
    s.metal = 0.0;`),
  /** Old oak: long grain, knots, cracks. The grain runs along x. */
  oak: (tones = ['#2a1a10', '#6e4c2f', '#140c07', '#8d6840']) => surface(60, tones, `
    vec2 per = vec2(2.0, 12.0);
    vec2 q = vec2(p.x / 30.0, p.y / 5.0);
    q.y += 0.9 * (hills(vec2(p.x / 15.0, p.y / 15.0), vec2(4.0)) - 0.5);
    vec3 k = pebbles(p / 30.0, vec2(2.0));
    float knot = smoothstep(0.32, 0.0, k.x) * step(0.45, k.z);
    q.y += knot * 1.6 * sign(fract(k.z * 7.0) - 0.5);
    float ring = 0.5 + 0.5 * sin(6.2831 * (q.y * 1.0 + 1.3 * hills(vec2(p.x / 20.0, p.y / 10.0), vec2(3.0, 6.0))) * 2.0);
    float fibre = rough5(vec2(p.x / 6.0, p.y / 0.6), vec2(10.0, 100.0));
    float crack = smoothstep(0.64, 0.7, rough5(vec2(p.x / 15.0, p.y / 1.5), vec2(4.0, 40.0)));
    s.high = 0.10 * ring + 0.22 * fibre - 0.35 * crack - 0.2 * knot;
    s.col = mix(tones[0], tones[1], clamp(0.25 + 0.4 * ring + 0.8 * (fibre - 0.5) + 0.3 * hills(p / 30.0, vec2(2.0)), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.25 * ring * fibre);
    s.col = mix(s.col, tones[2], max(crack, knot * 0.75));
    s.rough = 0.68 + 0.25 * fibre;
    s.metal = 0.0;`),
  /** Wrought iron: dents of a hammer, scale, a little rust. */
  iron: (tones = ['#17181b', '#3b3d42', '#4a2a1a', '#8b8d92']) => surface(30, tones, `
    vec2 per = vec2(12.0);
    vec3 c = pebbles(p / 2.5, per);
    float fine = rough5(p / 1.5, vec2(20.0));
    float rust = smoothstep(0.52, 0.72, rough5(p / 7.5, vec2(4.0)));
    float dent = c.x * c.x;
    s.high = 0.16 * dent + 0.05 * fine;
    s.col = mix(tones[0], tones[1], clamp(0.3 + 0.8 * dent + 0.5 * (fine - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.35 * smoothstep(0.3, 0.7, c.x));
    s.col = mix(s.col, tones[2], rust * 0.75);
    s.rough = 0.42 + 0.25 * fine + 0.3 * rust;
    s.metal = 0.85 * (1.0 - rust * 0.8);`),
  /** Lumps: coal, gravel, rubble. */
  lumps: (tones = ['#060606', '#1d1c1c', '#000000', '#39383a']) => surface(40, tones, `
    vec2 per = vec2(10.0);
    vec3 c = pebbles(p / 4.0, per);
    float fine = rough5(p / 2.0, vec2(20.0));
    float up = smoothstep(0.0, 0.5, c.y);
    s.high = 1.5 * up + 0.8 * c.z * up + 0.3 * fine;
    s.col = mix(tones[0], tones[1], clamp(c.z * up + fine - 0.4, 0.0, 1.0));
    s.col = mix(s.col, tones[3], smoothstep(0.6, 0.8, fine) * up * 0.5);
    s.rough = 0.35 + 0.5 * fine;
    s.metal = 0.0;`),
  /** Smooth stone or plaster: a face without joints, for columns and mouldings. */
  smooth: (tones = ['#3a3a44', '#6a6a78', '#22222a', '#8a8a9a']) => surface(90, tones, `
    float cloudy = rough5(p / 22.5, vec2(4.0));
    float fine = rough5(p / 3.0, vec2(30.0));
    float vein = smoothstep(0.80, 0.97, ridges(p / 30.0 + 0.6 * vec2(rough5(p / 45.0, vec2(2.0))), vec2(3.0)) * 1.15);
    s.high = 0.14 * fine + 0.1 * cloudy;
    s.col = mix(tones[0], tones[1], clamp(cloudy * 1.5 - 0.25 + 0.4 * (fine - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], vein * 0.5);
    s.rough = 0.5 + 0.3 * fine;
    s.metal = 0.0;`),
  /** Clear stone: nearly black and very smooth, what one sees in it comes from `shining`. */
  crystal: (tones = ['#0a0a0a', '#1c1c1c', '#000000', '#303030']) => surface(40, tones, `
    float cloudy = rough5(p / 10.0, vec2(4.0));
    float vein = smoothstep(0.86, 0.98, ridges(p / 20.0, vec2(2.0)) * 1.15);
    s.high = 0.03 * cloudy;
    s.col = mix(mix(tones[0], tones[1], cloudy), tones[3], vein);
    s.rough = 0.04 + 0.10 * cloudy + 0.3 * vein;
    s.metal = 0.0;`),
  /** Raised panels of polished wood in a frame, one every 60 cm. */
  panel: (tones = ['#1c0f09', '#52301c', '#0d0604', '#7c4f2c']) => surface(60, tones, `
    vec2 q = abs(p - 30.0);
    float d = 26.0 - max(q.x, q.y);
    float field = smoothstep(4.5, 9.0, d);
    float bead = smoothstep(1.4, 0.4, abs(d - 1.2)) + 0.7 * smoothstep(1.0, 0.2, abs(d - 3.4));
    bool upright = d < 0.0 && q.x > q.y;
    vec2 g = upright ? p.yx : p;
    float fibre = rough5(vec2(g.x / 6.0, g.y / 0.75), vec2(10.0, 80.0));
    float wave1 = 0.5 + 0.5 * sin(6.2831 * (g.y / 5.0 + 1.5 * hills(vec2(g.x / 20.0, g.y / 10.0), vec2(3.0, 6.0))));
    s.high = 1.5 * field + 0.55 * bead - 0.5 * smoothstep(0.6, 0.0, abs(d)) + 0.06 * fibre;
    s.col = mix(tones[0], tones[1], clamp(0.25 + 0.5 * wave1 + 0.6 * (fibre - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], 0.3 * field * wave1);
    s.col = mix(s.col, tones[2], 0.8 * smoothstep(0.8, 0.0, abs(d)));
    s.rough = 0.32 + 0.22 * fibre;
    s.metal = 0.0;`),
  /** Painted plaster with stars of leaf metal. tones[3] is the metal. */
  starry: (tones = ['#0a1330', '#13265a', '#060a1c', '#e8bd62']) => surface(120, tones, `
    vec3 c = pebbles(p / 20.0, vec2(6.0));
    vec2 i = floor(p / 20.0);
    float cloudy = rough5(p / 40.0, vec2(3.0));
    float fine = rough5(p / 3.0, vec2(40.0));
    float star = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 k = i + vec2(float(x), float(y));
      vec2 m = mod(k, 6.0);
      vec2 d = (k + 0.2 + 0.6 * h22(m)) * 20.0 - p;
      float big = 0.8 + 2.6 * pow(h2(m + 2.0), 3.0);
      star = max(star, smoothstep(0.12, -0.12, star5(spin(d, h2(m) * 6.0), big)));
    }
    s.high = 0.10 * fine + 0.08 * star;
    s.col = mix(tones[0], tones[1], clamp(cloudy * 1.4 - 0.2 + 0.3 * (fine - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[3], star);
    s.rough = mix(0.8, 0.3, star);
    s.metal = star;`),
  /** Leather: fine wrinkles, darker in them. */
  leather: (tones = ['#2a0d0a', '#7a2a1c', '#120504', '#a8503a']) => surface(24, tones, `
    vec3 c = pebbles(p / 0.8, vec2(30.0));
    float folds = ridges(p / 6.0, vec2(4.0));
    s.high = 0.05 * smoothstep(0.0, 0.35, c.y) - 0.10 * smoothstep(0.62, 0.85, folds);
    s.col = mix(tones[0], tones[1], clamp(0.35 + 0.5 * smoothstep(0.0, 0.4, c.y) + 0.5 * (rough5(p / 8.0, vec2(3.0)) - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[2], 0.6 * smoothstep(0.62, 0.85, folds));
    s.rough = 0.42 + 0.25 * c.x;
    s.metal = 0.0;`),
  /** Woven cloth. */
  cloth: (tones = ['#5a5148', '#a89a86', '#3c352e', '#d8ccb8']) => surface(12, tones, `
    vec2 t = p / 0.5;
    vec2 f = fract(t) - 0.5;
    float over = mod(floor(t.x) + floor(t.y), 2.0);
    float warp = over > 0.5 ? cos(f.x * 3.1416) * (0.6 + 0.4 * cos(f.y * 6.2831)) : cos(f.y * 3.1416) * (0.6 + 0.4 * cos(f.x * 6.2831));
    float fine = rough5(p / 1.5, vec2(8.0));
    s.high = 0.09 * warp + 0.04 * fine;
    s.col = mix(tones[0], tones[1], clamp(0.2 + 0.6 * warp + 0.4 * (fine - 0.5), 0.0, 1.0));
    s.rough = 0.95;
    s.metal = 0.0;`),
  /** Short soft fur. */
  plush: (tones = ['#4a2c16', '#a06a3a', '#2a180c', '#d09a62']) => surface(20, tones, `
    float tufts = rough5(p / 2.0, vec2(10.0));
    float hair = rough5(vec2(p.x / 0.25, p.y / 1.0) + tufts * 2.0, vec2(80.0, 20.0));
    s.high = 0.35 * tufts + 0.16 * hair;
    s.col = mix(tones[0], tones[1], clamp(0.1 + 0.6 * hair + 0.6 * (tufts - 0.3), 0.0, 1.0));
    s.col = mix(s.col, tones[3], smoothstep(0.55, 0.8, hair) * 0.6);
    s.rough = 1.0;
    s.metal = 0.0;`),
  /** Painted sheet steel in riveted panels. */
  plates: (tones = ['#39434a', '#5f6e76', '#20272c', '#8e9ca4']) => surface(120, tones, `
    vec2 q = abs(mod(p, 60.0) - 30.0);
    float edge = 30.0 - max(q.x, q.y);
    vec2 r = vec2(edge - 3.0, abs(mod((q.x > q.y ? p.y : p.x) + 5.0, 10.0) - 5.0));
    float rivet = smoothstep(1.1, 0.4, length(r));
    float fine = rough5(p / 4.0, vec2(30.0));
    float worn = smoothstep(0.58, 0.75, rough5(p / 20.0, vec2(6.0)) + 0.18 * smoothstep(5.0, 0.0, edge));
    float runs = smoothstep(0.5, 0.85, rough5(vec2(p.x / 3.0, p.y / 40.0), vec2(40.0, 3.0)));
    s.high = 0.35 * smoothstep(0.1, 0.7, edge) + 0.45 * rivet + 0.03 * fine;
    s.col = mix(tones[0], tones[1], clamp(0.45 + 0.4 * (fine - 0.5) + 0.25 * h2(floor(mod(p, 120.0) / 60.0)), 0.0, 1.0));
    s.col = mix(s.col, tones[2], 0.5 * runs);
    s.col = mix(s.col, tones[3], worn * 0.7);
    s.rough = 0.42 + 0.2 * fine - 0.1 * worn;
    s.metal = worn * 0.8;`),
  /** Polished metal with the marks of a cloth, and what time leaves in the corners. */
  brass: (tones = ['#7a5320', '#d6a550', '#2d2414', '#ffe0a0']) => surface(30, tones, `
    float brush = rough5(vec2(p.x / 3.0, p.y / 0.15), vec2(10.0, 200.0));
    float stain = rough5(p / 7.5, vec2(4.0));
    s.high = 0.012 * brush;
    s.col = mix(tones[0], tones[1], clamp(0.55 + 0.5 * (brush - 0.5) + 0.8 * (stain - 0.4), 0.0, 1.0));
    s.col = mix(s.col, tones[2], 0.5 * smoothstep(0.6, 0.8, stain));
    s.rough = 0.22 + 0.2 * brush + 0.35 * smoothstep(0.5, 0.8, stain);
    s.metal = 1.0;`),
};

/** The shapes of the kit (detail.js) with only as many sides as it takes to stay within `off` cm of the true curve. */
function shapes(off) {
  const angle = (r, k = 1) => Math.acos(Math.max(0.5, 1 - (k * off) / Math.max(r, 0.001)));
  const sides = (r, most, least = 8) => Math.max(Math.min(most, least), Math.min(most, Math.ceil(Math.PI / angle(r))));
  const bends = (round, most) => Math.max(1, Math.min(most, Math.ceil(Math.PI / 4 / angle(round, 3))));
  const box = (w, h, d, round = 0.08, steps = 3) => kit.box(w, h, d, round, Math.ceil(bends(round, steps * 2) / 2));
  const plate = (shape, h, { round = 0.08, steps = 3, seg } = {}) => kit.plate(shape, h, { round, steps: bends(round, steps), seg });
  const rod = (points, r, { seg = 10, ...o } = {}) => kit.rod(points, r, { ...o, seg: sides(r, seg, 6) });
  const turned = (line, { seg = 48, steps = 4, round = 0.08, flutes = null } = {}) => {
    const [wide, soft] = [Math.max(...line.map((q) => q[0])), Math.max(...line.map((q) => q[2] ?? round))];
    return kit.turned(line, { seg: flutes ? seg : sides(wide, seg), steps: bends(soft, steps), round, flutes });
  };
  const disc = (r, h, round = 0.08, r2 = r, o = {}) => turned([[0, 0], [r, 0], [r2, h], [0, h]], { round, ...o });
  const ball = (r, seg = 32) => {
    const n = Math.max(6, Math.ceil(sides(r, seg) / 2));
    return turned(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [i % n ? r * Math.sin(a) : 0, -r * Math.cos(a), 0]; }), { seg, round: 0 });
  };
  const ring = (r, thick, seg = 8, most = 48) => {
    const n = sides(r, most, 12);
    return rod(Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return v3(r * Math.cos(a), 0, r * Math.sin(a)); }), thick, { seg, bend: 0.01, closed: true });
  };
  return { box, plate, rod, turned, disc, ball, ring };
}
export const { box, plate, rod, turned, disc, ball, ring } = shapes(0.05); // for the room: a third of a pixel from the player's seat
export const fine = shapes(0.004); // for the small things on the bar right in front of the player

/** A wall of w × h cm, its foot in the middle of the origin, facing +z; `bulge(x, y)` pushes it out by so many cm. */
export function wall(w, h, cell, bulge = null) {
  const g = sheet(w, h, cell).translate(0, h / 2, 0);
  if (!bulge) return g;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, bulge(p.getX(i), p.getY(i)));
  g.computeVertexNormals();
  return g;
}
/** The four walls and the ceiling, seen from inside only: from outside one looks through them. put(geometry, matrix, which). */
export function around({ x, back, front, top }, make, put) {
  const h = top - GROUND;
  const deep = front - back;
  const mid = (front + back) / 2;
  put(make(2 * x, h, 'back'), at(0, GROUND, back), 'back');
  put(make(deep, h, 'left'), at(-x, GROUND, mid, [0, Math.PI / 2, 0]), 'left');
  put(make(deep, h, 'right'), at(x, GROUND, mid, [0, -Math.PI / 2, 0]), 'right');
  put(make(2 * x, h, 'front'), at(0, GROUND, front, [0, Math.PI, 0]), 'front');
}
export const ceiling = ({ x, back, front, top }, cell = 24) => sheet(2 * x, front - back, cell).rotateX(Math.PI / 2).translate(0, top, (front + back) / 2);

/** A block that gets narrower to its top: w0 × d0 at the foot, w1 × d1 at the height h. */
export function tapered(w0, d0, w1, d1, h, open = false) {
  const ring = (w, d, y) => [[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]].map((p) => v3(...p));
  const [a, b] = [ring(w0, d0, 0), ring(w1, d1, h)];
  const faces = [0, 1, 2, 3].map((i) => [a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]]);
  if (!open) faces.push([b[0], b[1], b[2], b[3]], [a[3], a[2], a[1], a[0]]);
  const [position, normal, uv] = [[], [], []];
  for (const q of faces) {
    const n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize();
    const [x, y] = [q[1].clone().sub(q[0]).normalize(), q[3].clone().sub(q[0])];
    y.addScaledVector(x, -y.dot(x)).normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) { const d = q[i].clone().sub(q[0]); position.push(...q[i].toArray()); normal.push(...n.toArray()); uv.push(d.dot(x) / 10, d.dot(y) / 10); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/** Something cut, with n flat sides: rings [radius, height] from the bottom up. For crystals and lamp shades. */
export function facets(n, rings, turn = 0) {
  const ring = ([r, y]) => Array.from({ length: n }, (_, i) => { const a = turn + ((i + 0.5) * 2 * Math.PI) / n; return v3(r * Math.cos(a), y, r * Math.sin(a)); });
  const [position, normal, uv] = [[], [], []];
  const face = (...q) => {
    const m = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
    const x = q[q.length - 1].clone().sub(q[0]).normalize();
    const y = m.clone().cross(x);
    for (let i = 2; i < q.length; i++) for (const p of [q[0], q[i - 1], q[i]]) { const d = p.clone().sub(q[0]); position.push(...p.toArray()); normal.push(...m.toArray()); uv.push(d.dot(x) / 10, d.dot(y) / 10); }
  };
  for (let k = 1; k < rings.length; k++) {
    const [a, b] = [ring(rings[k - 1]), ring(rings[k])];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (rings[k][0] < 0.001) face(a[i], b[i], a[j]);
      else if (rings[k - 1][0] < 0.001) face(a[i], b[i], b[j]);
      else face(a[i], b[i], b[j], a[j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/** The way that something along the y axis has to be turned to point from a to b, both [x, y, z]: a matrix that also puts its foot on a. */
export function along(a, b) {
  const way = v3(...b).sub(v3(...a));
  return place(a, new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), way.normalize()));
}
/** Something grown: a round body along a line through the points [x, y, z, how thick]. For animals, handles and spouts. */
export function limb(points, { seg = 20, per = 3 } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => v3(x, y, z)), false, 'centripetal');
  const n = (points.length - 1) * per * 2;
  const thick = (t) => { const k = t * (points.length - 1); const i = Math.min(points.length - 2, Math.floor(k)); const f = k - i; const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((j) => points[Math.max(0, Math.min(points.length - 1, j))][3]); return Math.max(0.01, 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)); };
  const [position, uv, index] = [[], [], []];
  const way = v3(0, 0, 0);
  const side = v3(0.31, 0.9, 0.22);
  const up = v3(0, 0, 0);
  const rows = [];
  for (let i = 0; i <= n; i++) rows.push([i / n, thick(i / n), 0]);
  const cap = (t, r, s) => [1, 2, 3, 4].map((k) => { const a = (k / 4) * Math.PI / 2; return [t, r * Math.cos(a), s * r * Math.sin(a)]; }); // round at both ends
  const all = [...cap(0, rows[0][1], -1).reverse(), ...rows, ...cap(1, rows[n][1], 1)];
  all.forEach(([t, r, out], i) => {
    line.getPoint(t, up);
    line.getTangent(t, way);
    side.addScaledVector(way, -side.dot(way)).normalize();
    const mid = up.clone().addScaledVector(way, out);
    const other = way.clone().cross(side);
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * 2 * Math.PI;
      position.push(...mid.clone().addScaledVector(side, r * Math.cos(a)).addScaledVector(other, r * Math.sin(a)).toArray());
      uv.push((i / all.length) * n * 0.2, ((k / seg) * 2 * Math.PI * rows[Math.floor(n / 2)][1]) / 10);
      if (i && k) { const v = i * (seg + 1) + k; index.push(v - seg - 2, v - seg - 1, v, v - seg - 2, v, v - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const { normal } = g.attributes; // no seam
  for (let i = 0; i < all.length; i++) {
    const [a, b] = [i * (seg + 1), i * (seg + 1) + seg];
    const m = v3(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    for (const j of [a, b]) normal.setXYZ(j, m.x, m.y, m.z);
  }
  return g;
}
/** What one sees of a book that stands on a shelf: its round back (towards +z), the sides and the top. The origin is in its middle. */
export function spine(w, h, d, round) {
  const half = [[w / 2, -d / 2, 1, 0], [w / 2, d / 2 - round, 1, 0], [w / 2 - 0.29 * round, d / 2 - 0.29 * round, 0.707, 0.707], [w / 2 - round, d / 2, 0, 1]];
  const line = [...half.map(([x, z, a, b]) => [-x, z, -a, b]), ...[...half].reverse()];
  const [position, normal, uv, index] = [[], [], [], []];
  let along = 0;
  line.forEach(([x, z, a, b], i) => {
    if (i) along += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
    for (const y of [0, h]) { position.push(x, y - h / 2, z); normal.push(a, 0, b); uv.push(along / 10, y / 10); }
    if (i) index.push(2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i - 1);
  });
  const top = position.length / 3;
  for (const [x, z] of line) { position.push(x, h / 2, z); normal.push(0, 1, 0); uv.push(x / 10, z / 10); }
  for (let i = 2; i < line.length; i++) index.push(top, top + i - 1, top + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
/** A book lying on its back cover, its spine to -x; the origin is under its middle. */
export function book(w, h, thick, cover, paper) {
  return [
    [box(w, 0.35, h, 0.12, 1), cover, at(0, 0.18, 0)], [box(w, 0.35, h, 0.12, 1), cover, at(0, thick - 0.18, 0)],
    [box(0.5, thick, h, 0.2, 1), cover, at(-w / 2 + 0.2, thick / 2, 0)], [tapered(w - 1, h - 0.8, w - 1, h - 0.8, thick - 0.6), paper, at(0.1, 0.3, 0)],
  ];
}
/** A cluster of crystals that grow out of one spot. */
export function cluster(n, r, h, paint, rnd) {
  return Array.from({ length: n }, (_, i) => {
    const k = i ? 0.45 + 0.4 * rnd() : 1;
    const a = (i / n) * 6.28 + rnd();
    const lean = i ? 0.25 + 0.45 * rnd() : 0.05;
    const [R, H] = [r * (0.6 + 0.4 * k), h * k];
    const off = i ? r * (0.7 + 0.7 * rnd()) : 0;
    return [facets(6, [[0, -2], [R * 0.86, 0], [R, H * 0.62], [R * 0.92, H * 0.8], [0, H]], rnd() * 6), paint, at(off * Math.cos(a), 0, off * Math.sin(a), [lean * Math.sin(a), 0, -lean * Math.cos(a)])];
  });
}
export const barrel = (r, h, wood, hoop) => [
  [turned([[0, 0], [r * 0.82, 0, 0.6], [r * 0.95, h * 0.25, 9], [r, h * 0.5, 30], [r * 0.95, h * 0.75, 9], [r * 0.82, h, 0.5], [r * 0.74, h, 0.4], [r * 0.74, h - 3, 0.3], [0, h - 3]], { seg: 40, steps: 5, flutes: { n: 20, deep: 0.35, from: 0, to: h } }), { ...wood, upright: true }],
  ...[0.12, 0.3, 0.7, 0.88].map((k) => { const R = r * (0.835 + 0.165 * Math.sin(Math.PI * k) ** 0.8) + 0.5; return [turned([[R - 1, h * k - 1.6, 0.2], [R, h * k - 1.6, 0.2], [R, h * k + 1.6, 0.2], [R - 1, h * k + 1.6, 0.2]], { seg: 40, steps: 2 }), hoop]; }),
];
/** A lantern: an iron cage around a flame in glass. Its hook is at 0, 0, 0, it hangs 34 cm down. */
export const lantern = (iron, flame) => [
  [rod([v3(-2.4, 0, 0), v3(-2.4, 2.4, 0), v3(2.4, 2.4, 0), v3(2.4, 0, 0), v3(-2.4, 0, 0)], 0.5, { seg: 8, bend: 2, closed: false }), iron, at(0, -4.4, 0)],
  [turned([[0, 0], [9.5, 0, 0.4], [9.8, 1.2, 0.5], [5.5, 5, 1], [3, 9, 1], [1.4, 10.4, 0.6], [0, 10.6]], { seg: 32 }), iron, at(0, -14, 0)],
  [turned([[0, 0], [8.4, 0, 0.6], [8.8, 2, 0.6], [6.6, 3.2, 0.4], [0, 3.2]], { seg: 32 }), iron, at(0, -36, 0)],
  ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3; return [rod([v3(7.6 * Math.cos(a), -34, 7.6 * Math.sin(a)), v3(8.4 * Math.cos(a), -13, 8.4 * Math.sin(a))], 0.45, { seg: 7 }), iron]; }),
  [turned([[0, 0], [5.4, 0, 1], [6, 7, 4], [5, 16, 3], [3.4, 19, 1], [0, 19]], { seg: 28 }), flame, at(0, -33, 0)],
];
export const crate = (w, h, d, wood) => [
  [box(w - 2, h - 2, d - 2, 0.4), wood, at(0, h / 2, 0)],
  ...[-1, 1].flatMap((s) => [
    [box(w, 6, 1.6, 0.4), wood, at(0, 4, s * (d / 2 - 0.6))], [box(w, 6, 1.6, 0.4), wood, at(0, h - 4, s * (d / 2 - 0.6))],
    ...[-1, 1].map((e) => [box(6, h, 1.8, 0.4), { ...wood, upright: true }, at(e * (w / 2 - 3), h / 2, s * (d / 2 - 0.4))]),
  ]),
];
export { outline };
