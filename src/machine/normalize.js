// Turns a raw table description (table.json, or the built-in layout object) into the layout the
// engine reads: arcs expanded to points, "*Deg" keys converted to radians, defaults filled in.
import { resolvePhysics } from '../core/physics-config.js';

const RAD = Math.PI / 180;
const LISTS = ['walls', 'posts', 'bumpers', 'slings', 'flippers', 'standups', 'drops', 'rollovers', 'spinners', 'kickers', 'holes', 'magnets', 'ramps', 'gates', 'lamps', 'labels', 'flashers', 'toys'];

function arcPts([cx, cy, r, a0, a1, n = 24]) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * RAD;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

/** { restDeg: -30 } → { rest: -0.52 } everywhere except the physics block (tiltDeg stays in degrees). */
function degKeys(o) {
  if (Array.isArray(o)) return o.forEach(degKeys);
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'number' && k.length > 3 && k.endsWith('Deg') && k !== 'tiltDeg') {
      o[k.slice(0, -3)] = v * RAD;
      delete o[k];
    } else degKeys(v);
  }
}

export function normalizeLayout(raw) {
  const L = structuredClone(raw);
  const physics = L.physics;
  delete L.physics;
  degKeys(L);
  L.physics = physics || {};
  for (const k of LISTS) L[k] ||= [];
  L.width ||= 56;
  L.length ||= 108;
  L.laneX ??= L.width - 4;
  L.drainY ??= 0.9;
  for (const w of L.walls) w.pts = w.pts.flatMap((p) => (Array.isArray(p) ? [p] : arcPts(p.arc)));
  const cfg = resolvePhysics(L);
  L.tiltDeg = cfg.tiltDeg;
  L.ballRadius = cfg.ballRadius;
  // playfield outline: straight sides and a half-round top unless the table brings its own
  if (!L.outline) {
    const W = L.width;
    const r = W / 2;
    L.outline = [[0, 0], [0, L.length - r], ...arcPts([r, L.length - r, r, 180, 0, 96]), [W, 0]];
  }
  for (const r of L.ramps) {
    r.width ||= 4.2;
    r.kind ||= 'ramp';
  }
  L.plunger ||= { x0: L.laneX, x1: L.width, rest: 3.0, min: 0.4 };
  return L;
}

/** Problems that would break the engine or the game. Empty array = good. */
export function validateLayout(L) {
  const err = [];
  const ids = new Set();
  for (const k of LISTS) {
    for (const o of L[k]) {
      if (k === 'labels') continue;
      if (!o.id) { err.push(`${k}: an entry has no id`); continue; }
      const key = k === 'lamps' ? 'lamp:' + o.id : o.id;
      if (ids.has(key)) err.push(`duplicate id "${o.id}" in ${k}`);
      ids.add(key);
    }
  }
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  for (const w of L.walls) if (!w.pts?.length || w.pts.some((p) => !num(p[0]) || !num(p[1]))) err.push(`wall "${w.id}" has bad points`);
  for (const k of ['posts', 'bumpers', 'kickers', 'holes', 'magnets', 'lamps', 'rollovers']) for (const o of L[k]) if (!num(o.x) || !num(o.y)) err.push(`${k} "${o.id}" needs x and y`);
  if (!L.flippers.length) err.push('table has no flippers');
  for (const f of L.flippers) if (!['left', 'right'].includes(f.key)) err.push(`flipper "${f.id}" key must be "left" or "right"`);
  for (const r of L.ramps) {
    if (!(r.path?.length >= 2)) err.push(`ramp "${r.id}" needs a path of at least 2 points`);
    if (r.kind === 'tunnel' ? !L.holes.some((h) => h.to === r.id) : !r.entry) err.push(`ramp "${r.id}" has no way in (entry, or a hole with "to")`);
  }
  for (const h of L.holes) if (h.to && !L.ramps.some((r) => r.id === h.to)) err.push(`hole "${h.id}" leads to unknown tunnel "${h.to}"`);
  const lamp = new Set(L.lamps.map((l) => l.id));
  for (const r of L.rollovers) if (r.lamp && !lamp.has(r.lamp)) err.push(`rollover "${r.id}" lights unknown lamp "${r.lamp}"`);
  return err;
}
