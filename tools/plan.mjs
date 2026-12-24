// The plan of a table: its painted playfield with the outline and the name of every part on top, to see where there is room
// for art, for a label or for another part, and what is in the way of a shot.
//
//   npm run plan -- beacon-point                 writes plan-beacon-point.svg
//   npm run plan -- beacon-point --shots         also where a trapped ball goes from each flipper, 20 ms apart
//   npm run plan -- beacon-point --out x.svg --no-art --no-names
import { readFile, writeFile } from 'node:fs/promises';
import { ELEMENT_LISTS } from '../src/core/elements/index.js';
import { shotMap } from './bots.mjs';
import { loadLayout } from './sim-lib.mjs';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf('--' + name); return i >= 0 && !!args.splice(i, 1); };
const at = args.indexOf('--out');
const out = at < 0 ? null : args.splice(at, 2)[1];
const [shots, plain, quiet] = [flag('shots'), flag('no-art'), flag('no-names')];
const id = args[0];
if (!id) { console.error('usage: npm run plan -- <machine> [--shots] [--out file.svg] [--no-art] [--no-names]'); process.exit(1); }

const L = await loadLayout(id);
const names = [];
const n2 = (v) => Math.round(v * 100) / 100;
const xy = (pts) => pts.map(([x, y]) => `${n2(x)},${n2(L.length - y)}`).join(' ');
const line = (pts, color, w, more = '') => `<polyline points="${xy(pts)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const ring = (x, y, r, color, fill = 'none', more = '') => `<circle cx="${n2(x)}" cy="${n2(L.length - y)}" r="${n2(r)}" fill="${fill}" stroke="${color}" stroke-width="0.25" ${more}/>`;
const dash = 'stroke-dasharray="1 0.8"';
const polar = (x, y, a, r) => [x + r * Math.cos(a), y + r * Math.sin(a)];
const name = (d, x, y) => { if (d.id) names.push(`<text x="${n2(x)}" y="${n2(L.length - y + 0.5)}">${d.id}</text>`); };
const middle = (pts) => pts[pts.length >> 1];

/** Parts of the newer kinds describe themselves with the same few words: a place, a radius, a path, an angle and a length. */
function outline(d, color) {
  const o = [];
  if (d.pts) o.push(line([...d.pts, d.pts[0]], color, 0.4, dash));
  if (d.path) o.push(line(d.x != null ? [[d.x, d.y], ...d.path] : d.path, color, 0.5, dash));
  if (d.a && d.b) o.push(line([d.a, d.b], color, 1));
  if (d.x != null && d.r) o.push(ring(d.x, d.y, d.r, color, color + '33'));
  if (d.x != null && d.swing) o.push(line([-1, 0, 1].map((s) => polar(d.x, d.y, (d.at ?? -Math.PI / 2) + s * d.swing, d.len ?? 12)), color, 0.4, dash));
  if (d.x != null && d.a0 != null) for (const a of [d.a0, d.a1]) o.push(line([[d.x, d.y], polar(d.x, d.y, a, d.len ?? 4)], color, 0.5, a === d.a0 ? '' : dash));
  if (d.x != null && d.angle != null) {
    const w = (d.w ?? 3) / 2;
    const side = d.angle + Math.PI / 2;
    o.push(line([polar(d.x, d.y, side, w), polar(d.x, d.y, side, -w)], color, 0.6), line([[d.x, d.y], polar(d.x, d.y, d.angle, d.len ?? 3)], color, 0.4, dash));
  }
  if (d.basket) o.push(ring(d.basket.x, d.basket.y, d.basket.r ?? 2.8, color, 'none', dash));
  const p = d.x != null ? [d.x, d.y] : d.a && d.b ? [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2] : middle(d.path || d.pts || [[0, 0]]);
  name(d, ...p);
  return o.join('');
}

const o = [];
for (const r of L.ramps) { o.push(line(r.path, r.kind === 'tunnel' ? '#a88bff' : '#78c8ff', r.kind === 'tunnel' ? 0.5 : r.width, r.kind === 'tunnel' ? dash : 'opacity="0.4"')); name(r, ...middle(r.path)); }
for (const m of L.magnets) { o.push(ring(m.x, m.y, m.r ?? 9, '#ff9a2e', 'none', dash)); name(m, m.x, m.y); }
for (const w of L.walls) if (!w.outer) o.push(line(w.pts, '#ffffff', 0.7));
for (const s of L.slings) o.push(line([...s.tri, s.tri[0]], '#ff4040', 0.5));
for (const b of L.bumpers) { o.push(ring(b.x, b.y, b.r, '#ff4040', '#ff404055')); name(b, b.x, b.y); }
for (const k of [...L.kickers, ...L.holes]) { o.push(ring(k.x, k.y, k.r, '#ffffff', '#000000aa')); name(k, k.x, k.y); }
for (const p of L.posts) o.push(ring(p.x, p.y, p.r, '#ffffff', '#ffffff'));
for (const t of L.toys) if (t.r) { o.push(ring(t.x, t.y, t.r, '#40ffff', '#40ffff66')); name(t, t.x, t.y); }
for (const f of L.flippers) { o.push(line([[f.x, f.y], polar(f.x, f.y, (f.dir > 0 ? f.rest : Math.PI - f.rest) * (f.over ? -1 : 1), f.len)], '#ffdc3c', 2.2, 'opacity="0.9"')); name(f, f.x, f.y); }
for (const t of [...L.standups, ...L.drops]) { o.push(line([t.a, t.b], '#ff40ff', 1)); name(t, (t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2); }
for (const s of L.spinners) { o.push(line([[s.x - s.w / 2, s.y], [s.x + s.w / 2, s.y]], '#40ff40', 0.6)); name(s, s.x, s.y); }
for (const r of L.rollovers) o.push(line([[r.x, r.y - 1.4], [r.x, r.y + 1.4]], '#40ff40', 0.5));
for (const l of L.lamps) o.push(ring(l.x, l.y, l.size, '#ffff40', '#ffff4044'));
for (const list of ELEMENT_LISTS) for (const d of L[list]) o.push(outline(d, '#40ffa0'));
if (shots) {
  const hue = ['#ffd23c', '#3cc8ff', '#ff6cd0', '#8cff5a'];
  const up = (path) => path.slice(0, path.reduce((best, p, i) => (p[1] > path[best][1] ? i : best), 0) + 1); // not the way back
  L.flippers.forEach((f, i) => { for (const s of shotMap(L, f.id)) if (s.path.length > 2) o.push(line(up(s.path), hue[i % 4], 0.25, 'opacity="0.7"')); });
}

const art = plain ? null : await readFile(new URL(`../machines/${id}/art/playfield.svg`, import.meta.url), 'utf8').catch(() => null);
const under = art ? art.slice(art.indexOf('<svg')).replace(/<svg([^>]*)>/, (_, a) => `<svg${a.replace(/ (width|height)="[^"]*"/g, '')} width="${L.width}" height="${L.length}">`) : `<rect width="${L.width}" height="${L.length}" fill="#1c2430"/>`;
const file = out || `plan-${id}.svg`;
await writeFile(file, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${L.width} ${L.length}" width="${L.width * 14}" height="${L.length * 14}">${under}${o.join('')}${quiet ? '' : `<g font-family="sans-serif" font-size="1.5" fill="#fff" stroke="#000" stroke-width="0.35" paint-order="stroke" text-anchor="middle">${names.join('')}</g>`}</svg>\n`);
console.log(`wrote ${file}: ${names.length} parts with a name`);
