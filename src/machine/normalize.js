// Turns a raw table description (table.json, or the built-in layout object) into the layout the
// engine reads: arcs expanded to points, "*Deg" keys converted to radians, defaults filled in.
import '../core/sums.js'; // sums that come out the same everywhere: before anything here is worked out
import { resolvePhysics } from '../core/physics-config.js';
import { ELEMENTS, ELEMENT_LISTS } from '../core/elements/index.js';

const RAD = Math.PI / 180;
export const LISTS = ['walls', 'posts', 'bumpers', 'slings', 'flippers', 'standups', 'drops', 'rollovers', 'spinners', 'kickers', 'holes', 'magnets', 'ramps', 'gates', 'lamps', 'labels', 'flashers', 'toys', ...ELEMENT_LISTS];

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
  for (const f of L.flippers) {
    f.rBase ??= 1.7;
    f.rTip ??= 0.95;
    f.dir ??= f.key === 'right' ? -1 : 1;
  }
  L.plunger ||= { x0: L.laneX, x1: L.width, rest: 3.0, min: 0.4 };
  return L;
}

/** Problems between the parts of a table, in words its author can act on. Empty array = good. (check.js has looked at each part by itself.) */
export function validateLayout(L) {
  const err = [];
  const ids = new Set();
  for (const k of LISTS) {
    for (const o of L[k]) {
      if (k === 'labels') continue;
      const key = k === 'lamps' ? 'lamp:' + o.id : o.id;
      if (ids.has(key)) err.push(`${k} "${o.id}": something else has that id already, give one of them another`);
      ids.add(key);
    }
  }
  if (!L.flippers.length) err.push('there are no flippers: add two under "flippers", with "key": "left" and "key": "right"');
  for (const f of L.flippers) if (!['left', 'right'].includes(f.key)) err.push(`flipper "${f.id}": "key" must be "left" or "right"`);
  for (const r of L.ramps) {
    const fed = [...L.holes, ...ELEMENT_LISTS.flatMap((k) => L[k])].some((h) => h.to === r.id || (Array.isArray(h.holes) && h.holes.some((o) => o?.to === r.id))) || L.ramps.some((x) => x.next === r.id || x.switch?.to === r.id);
    if (!fed && (r.kind === 'tunnel' || !r.entry)) err.push(`ramp "${r.id}" has no way in (entry, or a hole with "to")`);
  }
  for (const h of L.holes) if (h.to && !L.ramps.some((r) => r.id === h.to)) err.push(`hole "${h.id}" leads to unknown tunnel "${h.to}"`);
  for (const el of ELEMENTS) {
    const list = L[el.list].map((d) => ({ ...L.physics[el.list], ...d })); // as the game will build them: physics.json may set something for all of a kind
    for (const d of list) for (const e of el.check?.(d, { ...L, [el.list]: list }) || []) err.push(`${el.list} "${d.id}": ${e}`);
  }
  // a ramp can run straight on into another one, or let a diverter choose
  for (const r of L.ramps) {
    for (const to of [r.next, r.switch?.to]) if (to && !L.ramps.some((x) => x.id === to)) err.push(`ramp "${r.id}" goes on to unknown ramp "${to}"`);
    if (r.switch && !L.diverters?.some((d) => d.id === r.switch.by)) err.push(`ramp "${r.id}" is switched by unknown diverter "${r.switch.by}"`);
  }
  const lamp = new Set(L.lamps.map((l) => l.id));
  for (const r of L.rollovers) if (r.lamp && !lamp.has(r.lamp)) err.push(`rollover "${r.id}" lights unknown lamp "${r.lamp}"`);
  return err;
}
