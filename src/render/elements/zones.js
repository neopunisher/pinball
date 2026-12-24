// Floor zones, each as the thing it feels like: a sheet of ice, a puddle of mud, a ribbed belt in a steel frame, a fan under a
// guard that blows along lit arrows, and a hill or a dip with lines of equal height on it.
import * as THREE from 'three';
import { SOFT, depth, fan } from '../../core/elements/zones.js';
import { merge, outline, place, plate, rod, turned } from '../detail.js';
import { lit, shine } from '../parts/lamps.js';
import { PLY, bezel, mesh, painted, printed, sawn } from './bowls.js';

const TAU = Math.PI * 2;
/** See-through, laid flat on the wood: nothing flickers, and lamps and balls show in front of it. */
const FILM = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, transparent: true, depthWrite: false };

/** Numbers that look like chance and are the same every time. */
function dice(n) {
  return (from = 0, to = 1) => from + (to - from) * (((n = (n * 16807) % 2147483647) - 1) / 2147483646);
}
/** Its outline around its middle, w cm further out, the corners of a polygon rounded. */
function border(it, w = 0, corner = 1) {
  if (!it.edges) return new THREE.Shape().absarc(0, 0, it.cfg.r + w, 0, TAU);
  return outline(it.edges.map((e, i) => {
    const o = it.edges.at(i - 1);
    const k = w / (1 + e.nx * o.nx + e.ny * o.ny);
    return [e.x - it.cx - (e.nx + o.nx) * k, e.y - it.cy - (e.ny + o.ny) * k];
  }), corner + w);
}
/** A point every `step` cm along it: [x, y, and the way out nx, ny]. */
function rim(it, step) {
  const s = border(it);
  const p = s.getSpacedPoints(Math.round(s.getLength() / step)).slice(0, -1);
  return p.map((a, i) => {
    const [b, c] = [p.at(i - 1), p[(i + 1) % p.length]];
    const l = Math.hypot(c.x - b.x, c.y - b.y);
    return [a.x, a.y, (c.y - b.y) / l, (b.x - c.x) / l];
  });
}
const trace = (g, pts) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); };
/** How far a picture of it has to reach from its middle. */
const reach = (it) => 1 + (it.cfg.r ?? Math.max(...it.edges.map((e) => Math.hypot(e.x - it.cx, e.y - it.cy))));

/** A flat piece in its shape at height z. uv(x, y) says where in its picture to look; without it the picture is 2 × reach() wide. */
function sheet(view, it, z, mat, uv = (x, y) => [0.5 + x / (2 * reach(it)), 0.5 + y / (2 * reach(it))]) {
  const g = new THREE.ShapeGeometry(border(it), it.edges ? 6 : 32);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, ...uv(p.getX(i), p.getY(i)));
  const m = mesh(g.rotateX(-Math.PI / 2), mat, false);
  m.position.copy(view.P(it.cx, it.cy, z));
  return m;
}
/** Something that lies on the wood: from its edge it climbs through `steps`, [[how far in, how high], ...], and is flat from there. */
function slab(view, it, pts, steps, mat) {
  const far = reach(it);
  const g = new THREE.BufferGeometry();
  const rings = steps.map(([w, z]) => pts.map(([x, y, nx, ny]) => [x - nx * w, y - ny * w, z]));
  const n = pts.length;
  const all = [...rings, rings.at(-1)].flat();
  g.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap(([x, y, z]) => [x, z, -y]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(all.flatMap(([x, y]) => [0.5 + x / (2 * far), 0.5 + y / (2 * far)]), 2));
  const idx = [];
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const [a, b] = [k * n + i, k * n + ((i + 1) % n)]; idx.push(a, b, b + n, a, b + n, a + n); }
  for (const t of THREE.ShapeUtils.triangulateShape(rings.at(-1).map(([x, y]) => new THREE.Vector2(x, y)), [])) idx.push(...t.map((i) => rings.length * n + i));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = mesh(g, mat, false);
  m.position.copy(view.P(it.cx, it.cy, 0.01));
  return m;
}
/** What a slab is made of: colour(g) with see-through places over heights(g), both drawn in table coordinates around its middle. */
function film(view, it, name, spec, opts, colour, heights) {
  const w = 2 * reach(it);
  const up = (fn) => (g) => { g.scale(1, -1); fn(g); };
  const map = painted(w, w, up(colour));
  const relief = view.relief(`${name}:${it.cfg.r ?? JSON.stringify(it.cfg.pts)}`, { w, px: 512 / w, ...opts }, up(heights));
  const mat = view.mat({ color: '#ffffff', ...spec }, { ...(relief && { relief }), ...FILM, map });
  mat.userData.ownMap = true;
  return mat;
}

const KINDS = {
  ice(view, it, root) {
    const far = reach(it);
    const roll = dice(7);
    const edge = rim(it, 0.5).map(([x, y, nx, ny]) => { const w = roll(-0.14, 0.04); return [x + nx * w, y + ny * w, nx, ny]; });
    const inside = () => { for (;;) { const p = [roll(-far, far), roll(-far, far)]; if (depth(it, it.cx + p[0], it.cy + p[1]) > 1) return p; } };
    const cracks = []; // [points, width]
    const crack = (x, y, a, n, w) => {
      const pts = [[x, y]];
      for (let i = 0; i < n; i++) {
        a += roll(-0.5, 0.5);
        pts.push([(x += roll(0.5, 1.3) * Math.cos(a)), (y += roll(0.5, 1.3) * Math.sin(a))]);
        if (n > 3 && roll() < 0.35) crack(x, y, a + roll(0.6, 1.1) * (roll() < 0.5 ? 1 : -1), 3, w * 0.6);
      }
      cracks.push([pts, w]);
    };
    for (let i = 0; i < 5; i++) crack(...inside(), roll(0, TAU), 9, 0.1);
    const frost = []; // needles, straight in from the rim or grown together to a star
    const needle = (x, y, a, l) => {
      const at = (q, b, d) => [x + q * l * Math.cos(a) + d * Math.cos(a + b), y + q * l * Math.sin(a) + d * Math.sin(a + b)];
      frost.push([[[x, y], at(1, 0, 0)], 0.09]);
      for (let s = 0.25; s < 0.9; s += 0.2) for (const k of [-1, 1]) frost.push([[at(s, 0, 0), at(s, k, 0.4 * (1 - s) * l)], 0.06]);
    };
    for (const [x, y, nx, ny] of edge) needle(x, y, Math.atan2(-ny, -nx) + roll(-0.5, 0.5), roll(0.7, 2.1));
    for (let i = 0; i < 3; i++) { const [x, y] = inside(); const [a, l] = [roll(0, 1), roll(0.9, 1.5)]; for (let k = 0; k < 6; k++) needle(x, y, a + (k * TAU) / 6, l); }
    const clouds = Array.from({ length: 30 }, () => [...inside(), roll(1, 3.4), roll(0.08, 0.3)]);
    const draw = (g, lines, color) => { g.strokeStyle = color; for (const [pts, w] of lines) { g.lineWidth = w; g.beginPath(); for (const p of pts) g.lineTo(...p); g.stroke(); } };
    const rime = (g, list) => { for (const [w, color] of list) { trace(g, edge); g.lineWidth = w; g.strokeStyle = color; g.stroke(); } };

    const mat = film(view, it, 'ice', { roughness: 0.1, clearcoat: 1, emissive: '#cfeaff', emissiveIntensity: 0.1 }, { deep: 0.09, soft: 0.03, level: 0.5, hollow: 0.3, worn: 0.3, finish: 'ice' }, (g) => {
      g.fillStyle = 'rgba(140,204,250,0.66)';
      g.fillRect(-far, -far, 2 * far, 2 * far);
      for (const [x, y, r, a] of clouds) {
        const cloud = g.createRadialGradient(x, y, 0, x, y, r);
        cloud.addColorStop(0, `rgba(255,255,255,${a})`);
        cloud.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = cloud;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      draw(g, cracks, 'rgba(255,255,255,0.8)');
      draw(g, frost, 'rgba(255,255,255,0.9)');
      rime(g, [[1.8, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0.35)'], [0.4, 'rgba(255,255,255,0.9)']]);
    }, (g) => {
      rime(g, [[1.2, '#9a9a9a'], [0.5, '#d0d0d0']]);
      draw(g, cracks, '#000');
      draw(g, frost, '#fff');
    });
    root.add(slab(view, it, edge, [[0, 0], [0.05, 0.045], [0.14, 0.06]], mat));
    return () => { mat.opacity = 0.12 + 0.88 * it.level; };
  },

  mud(view, it, root) {
    const far = reach(it);
    const roll = dice(23);
    const edge = rim(it, 0.5).map(([x, y, nx, ny]) => { // a puddle has no straight edge
      const a = Math.atan2(ny, nx);
      const w = 0.28 * Math.sin(2 * a + 1) + 0.26 * Math.sin(3 * a + 4) + 0.14 * Math.sin(7 * a);
      return [x + nx * w, y + ny * w, nx, ny];
    });
    const on = (a, q = 1) => [q * far * Math.cos(a), q * far * Math.sin(a)];
    const ruts = [ // balls have been through it before, and one got stuck
      [on(-2.2), [...on(-2.7, 0.5), ...on(0.6, 0.3), ...on(1.35)]],
      [on(-0.3), [...on(-1.1, 0.6), ...on(2, 0.55), ...on(2.6)]],
      [on(0.6), [...on(0.7, 0.8), ...on(0.2, 0.7), ...on(0.1, 0.45)]],
    ];
    const lumps = Array.from({ length: Math.min(1800, 20 * far * far) }, (_, i) => [roll(-far, far), roll(-far, far), i % 20 ? 0.07 + 0.26 * roll() ** 2 : roll(0.6, 1.3), roll(0, 3.1), i % 3]);
    const cracks = []; // its rim has dried
    for (let i = 0, last; i < edge.length; i += Math.round(roll(1.5, 5))) {
      const [x, y, nx, ny] = edge[i];
      const l = roll(0.6, 2.2);
      const at = (q, by) => [x - nx * l * q + roll(-by, by), y - ny * l * q + roll(-by, by)];
      const [mid, end] = [at(0.5, 0.25), at(1, 0.4)];
      cracks.push([[x, y], mid, end], ...(last && roll() < 0.7 ? [[last, mid]] : []));
      last = end;
    }
    const draw = (g, w, color) => { g.lineWidth = w; g.strokeStyle = color; g.beginPath(); for (const [from, to] of ruts) { g.moveTo(...from); g.bezierCurveTo(...to); } g.stroke(); };
    const clods = (g, light, dark) => { for (const [x, y, r, a, k] of lumps) { g.fillStyle = k ? light : dark; g.beginPath(); g.ellipse(x, y, r, 0.65 * r, a, 0, TAU); g.fill(); } };
    const split = (g, w, color) => { g.lineWidth = w; g.strokeStyle = color; for (const pts of cracks) { g.beginPath(); for (const p of pts) g.lineTo(...p); g.stroke(); } };
    const mat = film(view, it, 'mud', { roughness: 0.5, clearcoat: 0.15 }, { deep: 0.24, soft: 0.05, level: 0.45, hollow: 0.75, worn: 1, finish: null }, (g) => {
      const wet = g.createRadialGradient(0, 0, 0.3 * far, 0, 0, far);
      wet.addColorStop(0, '#46331f');
      wet.addColorStop(1, '#6f5535');
      g.fillStyle = wet;
      g.fillRect(-far, -far, 2 * far, 2 * far);
      trace(g, edge);
      for (let w = 4.4; w > 0; w -= 0.4) { g.lineWidth = w; g.strokeStyle = 'rgba(178,150,104,0.1)'; g.stroke(); }
      clods(g, 'rgba(160,126,82,0.16)', 'rgba(24,15,7,0.3)');
      split(g, 0.09, '#2b1e11');
      for (const w of [2.3, 2, 1.7]) draw(g, w, 'rgba(146,116,76,0.18)');
      for (const w of [1.4, 1.2, 1, 0.8, 0.6]) draw(g, w, 'rgba(34,23,12,0.24)');
    }, (g) => {
      clods(g, 'rgba(255,255,255,0.3)', 'rgba(0,0,0,0.35)');
      split(g, 0.12, '#000');
      draw(g, 2, 'rgba(255,255,255,0.5)');
      draw(g, 1.2, 'rgba(0,0,0,0.75)');
    });
    root.add(slab(view, it, edge, [[0, 0], [0.12, 0.09], [0.3, 0.12], [0.8, 0.04]], mat));
    return () => { mat.opacity = 0.1 + 0.9 * it.level; };
  },

  belt(view, it, root) {
    const LONG = 4.5; // cm from one arrow to the next, three slats
    const { accent } = view.skin.palette;
    const pts = rim(it, 0.5);
    const wide = 2 * Math.max(...pts.map(([x, y]) => Math.abs(x * it.ty - y * it.tx)));
    const tile = wide / Math.max(1, Math.round(wide / 9));
    const chevron = (g) => {
      const w = tile / 2;
      for (const y of [-LONG, 0, LONG]) { // cut off at one end, it goes on at the other
        g.beginPath();
        for (const [a, b] of [[0.7, 1.35], [0, -0.25], [-0.7, 1.35], [-0.7, 0.05], [0, -1.55], [0.7, 0.05]]) g.lineTo(a * w, y + b);
        g.fill();
      }
    };
    const slats = (g, w, fn) => { for (let i = -2; i <= 2; i++) fn(-tile / 2, (i * LONG) / 3 - w / 2, tile, w); };
    const mat = printed(view, { roughness: 0.55, clearcoat: 0 }, `belt:${accent}:${tile.toFixed(2)}`, { w: tile, h: LONG, deep: 0.16, soft: 0.035, level: 0.55, hollow: 0.8, worn: 0.35, finish: 'rubber', tiled: true }, (g) => {
      g.fillStyle = '#3a3d45';
      g.fillRect(-tile / 2, -LONG / 2, tile, LONG);
      g.fillStyle = accent;
      chevron(g);
      g.fillStyle = '#0b0c0f'; // the gaps between the slats
      slats(g, 0.09, (...r) => g.fillRect(...r));
    }, (g) => {
      g.fillStyle = '#d8d8d8';
      chevron(g);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      for (let y = -LONG / 2 + 0.15; y < LONG / 2; y += 0.3) g.fillRect(-tile / 2, y - 0.05, tile, 0.1);
      g.fillStyle = '#000';
      slats(g, 0.12, (...r) => g.fillRect(...r));
    });
    // its pictures run on with the belt, and only with this one
    const maps = ['map', 'normalMap', 'roughnessMap'].filter((k) => mat[k]).map((k) => (mat.userData.ownMap ? mat[k] : (mat[k] = mat[k].clone())));
    mat.addEventListener('dispose', () => maps.forEach((m) => m.dispose()));
    const shade = painted(2 * reach(it), 2 * reach(it), (g) => { // it comes up from under the frame
      g.scale(1, -1);
      for (let w = 1.8; w > 0.2; w -= 0.2) { trace(g, pts); g.lineWidth = w; g.strokeStyle = 'rgba(0,0,0,0.13)'; g.stroke(); }
    });
    const dark = new THREE.MeshBasicMaterial({ ...FILM, map: shade });
    dark.userData.ownMap = true;
    root.add(sheet(view, it, 0.02, mat, (x, y) => [(x * it.ty - y * it.tx) / tile + 0.5, (x * it.tx + y * it.ty) / LONG]), sheet(view, it, 0.03, dark));
    const frame = border(it, 0.62);
    frame.holes = [border(it, -0.02)];
    view.still(plate(frame, 0.08, { round: 0.05, steps: 1, seg: it.edges ? 6 : 28 }), view.stock('rail', 'chrome'), view.P(it.cx, it.cy));
    const n = Math.max(4, Math.round(pts.length / 28));
    for (let i = 0; i < n; i++) { const [x, y, nx, ny] = pts[Math.floor(((i + 0.5) * pts.length) / n)]; view.fasten('screw', view.P(it.cx + x + 0.3 * nx, it.cy + y + 0.3 * ny, 0.06), 0.15); }
    return () => { const y = -(it.run / LONG) % 1; for (const m of maps) m.offset.y = y; };
  },

  wind(view, it, root) {
    const { x: fx, y: fy, r } = fan(it);
    const pal = view.skin.palette;
    // the fan, down in its housing
    const wall = mesh(turned([[r, PLY], [r, -2.1, 0.3], [0, -2.1]], { seg: 32, steps: 1 }), view.mat({ color: '#1b1e25', roughness: 0.7 }, {}, 'plastic'));
    const blade = outline([[0.42, -0.2], [1.45, -0.62], [2.04, -0.2], [1.9, 0.75], [0.42, 0.2]], 0.35);
    const blades = merge([
      ...Array.from({ length: 5 }, (_, i) => {
        const g = plate(blade, 0.07, { round: 0.025, steps: 1, seg: 4 });
        const p = g.attributes.position;
        for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - 0.75 * p.getZ(k)); // set at an angle, to cut the air
        g.computeVertexNormals();
        return [g, place([0, 0, 0], [0, (i * TAU) / 5, 0])];
      }),
      [turned([[0.55, -0.3], [0.55, 0.1, 0.1], [0.3, 0.26, 0.2], [0, 0.28]], { seg: 20, steps: 2 })],
    ]);
    const wheel = mesh(blades, view.mat(view.skin.materials.rail, {}, 'brushed'));
    wall.position.copy(view.P(fx, fy));
    wheel.position.copy(view.P(fx, fy, -0.95));
    wheel.scale.setScalar(r / 2.2);
    root.add(wall, wheel);
    // the guard over it lies flush with the wood, so that the ball rolls across
    const wire = (q) => [rod(Array.from({ length: 24 }, (_, i) => new THREE.Vector3(q * Math.cos((i * TAU) / 24), 0, q * Math.sin((i * TAU) / 24))), 0.07, { closed: true, bend: 0, seg: 5 })];
    view.still(merge([
      ...[0.3, 0.55, 0.8].map((k) => wire(k * r)),
      ...[0, 1].map((i) => [new THREE.CylinderGeometry(0.07, 0.07, 2 * r, 5).rotateX(Math.PI / 2), place(null, [0, (i * TAU) / 4 + TAU / 8, 0])]),
    ]), view.stock('rail', 'chrome'), view.P(fx, fy, -0.03));
    sawn(view, fx, fy, r);
    bezel(view, fx, fy, r, 4);

    // arrows of clear plastic in the wood, lit one after the other the way it blows
    const spots = [];
    for (let s = r + 2.1; depth(it, fx + it.tx * s, fy + it.ty * s) > 1.4 || !spots.length; s += 2.7) spots.push(s);
    const ribs = view.relief('gust', { w: 2.6, deep: 0.2, soft: 0.05, level: 0.45, hollow: 0.7, worn: 0.6, finish: null }, (g) => {
      g.strokeStyle = '#fff';
      g.lineWidth = 0.14;
      for (let x = -2.4; x < 1.4; x += 0.32) { g.beginPath(); for (const [a, b] of [[x, 1.3], [x + 1, 0], [x, -1.3]]) g.lineTo(a, b); g.stroke(); }
    });
    const dart = plate(outline([[1.15, 0], [-0.1, 1.15], [-1, 1.15], [0.1, 0], [-1, -1.15], [-0.1, -1.15]], 0.12), 0.05, { round: 0.02, steps: 1, seg: 3 });
    const { position: p, uv } = dart.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 2.6, 0.5 - p.getZ(i) / 2.6);
    const arrows = lit(view, dart, view.mat({ color: pal.accent2, roughness: 0.25, clearcoat: 0.5 }, { relief: ribs }), spots.map((s) => place(view.P(fx + it.tx * s, fy + it.ty * s, 0.01), [0, it.cfg.angle, 0])), 'outgoingLight += glow * mix(0.45, 1.0, shade);');
    root.add(arrows);

    // dust in the air, as thick as the physics has the wind: it dies away towards the rim
    const SIZE = 12; // cm: the picture repeats
    const far = reach(it);
    const dust = painted(SIZE, SIZE, (g) => {
      const roll = dice(17);
      for (let i = 0; i < 11; i++) {
        const [x, y, l] = [roll(-SIZE / 2, SIZE / 2), ((i + roll(0.2, 0.8)) / 11 - 0.5) * SIZE, roll(2.5, 6)];
        for (const o of [-SIZE, 0, SIZE]) {
          const tail = g.createLinearGradient(x + o - l, 0, x + o, 0);
          tail.addColorStop(0, 'rgba(255,255,255,0)');
          tail.addColorStop(1, 'rgba(255,255,255,1)');
          g.strokeStyle = tail;
          g.lineWidth = 0.07;
          g.beginPath();
          g.moveTo(x + o - l, y);
          g.lineTo(x + o, y);
          g.stroke();
        }
      }
    }, true);
    const N = 64;
    const data = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      const at = (k) => ((k + 0.5) / N) * 2 * far - far;
      data.fill(255 * Math.max(0, Math.min(1, depth(it, it.cx + at(i % N), it.cy + at(Math.floor(i / N))) / SOFT)), i * 4, i * 4 + 4);
    }
    const mask = new THREE.DataTexture(data, N, N);
    mask.magFilter = mask.minFilter = THREE.LinearFilter;
    mask.channel = 1;
    mask.needsUpdate = true;
    const air = new THREE.MeshBasicMaterial({ ...FILM, color: pal.text, map: dust, alphaMap: mask });
    air.userData.ownMap = true;
    air.addEventListener('dispose', () => mask.dispose());
    const m = sheet(view, it, 0.12, air, (x, y) => [(x * it.tx + y * it.ty) / SIZE, (y * it.tx - x * it.ty) / SIZE]);
    const q = m.geometry.attributes.position;
    m.geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: q.count }, (_, i) => [0.5 + q.getX(i) / (2 * far), 0.5 - q.getZ(i) / (2 * far)]).flat(), 2));
    root.add(m);
    const glow = new THREE.Color(pal.accent2);
    return () => {
      const k = it.level * it.blow;
      air.opacity = 0.55 * k;
      dust.offset.x = -(it.run / SIZE) % 1;
      wheel.rotation.y = it.run / 8;
      for (let i = 0; i < spots.length; i++) shine(arrows, i, glow, 0.12 + 1.5 * k * Math.max(0, Math.cos((it.run - spots[i]) / 6)) ** 3);
    };
  },

  hill(view, it, root) {
    const { r, h } = it.cfg;
    const N = 56;
    const up = (q) => (q < r ? (h * (1 + Math.cos((Math.PI * q) / r))) / 2 : 0);
    const lean = (q) => (q < r ? (-h * Math.PI * Math.sin((Math.PI * q) / r)) / (2 * r) : 0);
    const level = (k) => (r * Math.acos(2 * k - 1)) / Math.PI; // where the hill is k of its height
    // Rings of points from the rim to the top. Nobody would see so low a hill, so it takes the light as if it were twice as high,
    // and it is painted like one on a map: lighter with every step up (in a dip: darker), light on one side and shade on the
    // other, lines of equal height, and chevrons that point the way a ball rolls off
    const BANDS = 5;
    const down = Math.sign(h);
    const mat = view.dyn.playfield.clone(); // the picture on the playfield goes on over it, under this paint
    if (mat.map.matrixAutoUpdate) mat.map.updateMatrix();
    const back = mat.map.matrix.clone().invert(); // from a place on the picture, 0 to 1, to the playfield's own uv
    const spot = new THREE.Vector3();
    const ink = [...new THREE.Color(view.skin.palette.line).toArray(), 0.85];
    const [pos, nor, uv, col, idx] = [[], [], [], [], []];
    const put = (x, y, lift, band) => {
      const q = Math.hypot(x, y);
      const [c, s] = q ? [x / q, y / q] : [0, 0];
      const steep = 2 * lean(q);
      const l = Math.hypot(1, steep);
      const light = (lean(q) / lean(r / 2)) * down * (s - c) * 0.7; // it comes from the top left
      const white = Math.max(0, light) * 0.3 + (down > 0 ? 0.03 + 0.07 * band : 0);
      const black = Math.max(0, -light) * 0.4 + (down < 0 ? 0.12 + 0.12 * band : 0);
      const cover = 1 - (1 - white) * (1 - black);
      const grey = (white * (1 - black)) / cover;
      pos.push(x, up(q) + lift, -y);
      nor.push((-steep * c) / l, 1 / l, (steep * s) / l);
      spot.set((it.cx + x) / view.W, (it.cy + y) / view.L, 1).applyMatrix3(back);
      uv.push(spot.x, spot.y);
      col.push(...(band == null ? ink : [grey, grey, grey, cover]));
      return pos.length / 3 - 1;
    };
    const rings = [[r + 0.1, 0]];
    for (let i = 0; i < BANDS; i++) {
      const [q0, q1] = [level(i / BANDS), level((i + 1) / BANDS)];
      const w = i ? 0.07 : 0.14;
      rings.push([q0 + (i ? w : 0), null], [q0 - w, null]);
      for (const k of [0, 0.5, 1]) rings.push([q0 - w + ((q1 ? q1 + 0.07 : 0) - q0 + w) * k, i]);
    }
    rings.forEach(([q, band], j) => {
      for (let i = 0; i <= N; i++) put(q * Math.cos((i * TAU) / N), q * Math.sin((i * TAU) / N), 0, band);
      if (j) for (let i = 0; i < N; i++) { const [a, b] = [(j - 1) * (N + 1) + i, j * (N + 1) + i]; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    });
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos(((i + 0.5) * TAU) / 8), Math.sin(((i + 0.5) * TAU) / 8)];
      const mid = (level(0.2) + level(0.4)) / 2;
      const at = (out, side) => put((mid + out * down) * c - side * s, (mid + out * down) * s + side * c, 0.01);
      for (const k of [-1, 1]) {
        const [a, b, d, e] = [at(-0.4, 0.6 * k), at(-0.1, 0.6 * k), at(0.35, 0), at(0.05, 0)];
        idx.push(...(k * down > 0 ? [a, e, d, a, d, b] : [a, d, e, a, b, d]));
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(idx);
    mat.vertexColors = true;
    mat.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb, vColor.a);'); };
    const m = mesh(g, mat, false);
    m.position.copy(view.P(it.cx, it.cy, 0.012));
    root.add(m);
    return () => { m.scale.y = Math.max(0.001, it.level); };
  },
};

export default {
  build: (view, it, root) => KINDS[it.cfg.kind](view, it, root),
  update: (view, it, frame) => frame(),
};
