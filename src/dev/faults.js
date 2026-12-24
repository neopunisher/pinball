// Finds faults in a 3D shape. Used by the checks in tools/ and, on the finished table, by verify.js.
import * as THREE from 'three';

/** What is wrong with a shape that should fit in [x0, x1, y0, y1, z0, z1]; '' if nothing. */
export function faults(g, room, { closed = true, lit = true } = {}) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  const at = (i) => (g.index ? g.index.getX(i) : i);
  const count = g.index ? g.index.count : p.count;
  const out = [];
  for (const [name, a] of Object.entries({ position: p, ...(lit && { normal: n, uv }) })) if (!a || a.array.some((v) => !Number.isFinite(v))) return `${name} is missing or not a number`;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const over = Math.max(room[0] - min.x, max.x - room[1], room[2] - min.y, max.y - room[3], room[4] - min.z, max.z - room[5]);
  if (over > 1e-3) out.push(`sticks out ${over.toFixed(3)} cm`);
  const [a, b, c, fn, vn] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const edges = new Map();
  const ids = new Map();
  const id = (i) => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2e3)).join(); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); };
  let inside = 0;
  let faces = 0;
  for (let i = 0; i < count; i += 3) {
    const t = [at(i), at(i + 1), at(i + 2)];
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, t[k]));
    fn.subVectors(b, a).cross(vn.subVectors(c, a));
    const area = fn.length() / 2;
    const [e, f, h] = t.map(id);
    if (e === f || f === h || h === e) continue; // collapsed at a pole
    for (const [x, y] of [[e, f], [f, h], [h, e]]) { const k = x < y ? `${x},${y}` : `${y},${x}`; edges.set(k, (edges.get(k) || 0) + (x < y ? 1 : -1)); }
    if (area < 1e-7) continue;
    faces++;
    if (lit && t.some((v) => vn.fromBufferAttribute(n, v).dot(fn) < 0)) inside++;
  }
  const open = [...edges.values()].filter((v) => v !== 0).length;
  if (inside) out.push(`${inside} of ${faces} faces are lit from the wrong side`);
  if (closed && open) out.push(`${open} open edges`);
  return out.join(', ');
}
