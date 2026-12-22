// A small SVG drawing kit for machine art. Painters in tools/art/<machine-id>.mjs use it to
// write art/playfield.svg, art/backglass.svg and the chapter pictures. Nothing here is needed at
// run time: the game only sees the finished files, which could just as well be painted by hand.
//
//   const k = kit(108)   playfield kit: you draw in table centimetres, y pointing UP the table
//   const p = kit()      picture kit: ordinary SVG pixels, y pointing down
const r2 = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const attr = (a = {}) =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${v}"`)
    .join('');

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom through the points, sampled: used for smooth outlines and tapered ribbons
function sample(pts, per = 10, closed = false) {
  const n = pts.length;
  const at = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export function kit(flip = 0) {
  const Y = flip ? (y) => r2(flip - y) : (y) => r2(y);
  const up = flip ? 1 : -1; // which way "up the page" is in the caller's coordinates
  const pt = ([x, y]) => `${r2(x)},${Y(y)}`;
  const d = (pts, close) => 'M' + pts.map(pt).join('L') + (close ? 'Z' : '');
  const k = {
    Y,
    el: (tag, a, inner) => (inner === undefined ? `<${tag}${attr(a)}/>` : `<${tag}${attr(a)}>${inner}</${tag}>`),
    g: (a, ...kids) => `<g${attr(a)}>${kids.flat(9).join('')}</g>`,
    rect: (x, y, w, h, a) => `<rect x="${r2(x)}" y="${flip ? Y(y + h) : r2(y)}" width="${r2(w)}" height="${r2(h)}"${attr(a)}/>`,
    circle: (x, y, r, a) => `<circle cx="${r2(x)}" cy="${Y(y)}" r="${r2(r)}"${attr(a)}/>`,
    ellipse: (x, y, rx, ry, a, rot = 0) => `<ellipse cx="${r2(x)}" cy="${Y(y)}" rx="${r2(rx)}" ry="${r2(ry)}"${rot ? ` transform="rotate(${-rot} ${r2(x)} ${Y(y)})"` : ''}${attr(a)}/>`,
    poly: (pts, a) => `<path d="${d(pts, true)}"${attr(a)}/>`,
    line: (pts, a) => `<path d="${d(pts, false)}"${attr({ fill: 'none', ...a })}/>`,
    // smooth closed shape / open curve through points
    blob: (pts, a) => `<path d="${d(sample(pts, 8, true), true)}"${attr(a)}/>`,
    curve: (pts, a) => `<path d="${d(sample(pts, 10), false)}"${attr({ fill: 'none', strokeLinecap: 'round', ...a })}/>`,
    // a tapered band along a curve: tentacles, roads, beams, ribbons
    ribbon: (pts, w0, w1, a) => {
      const s = sample(pts, 10);
      const L = [];
      const R = [];
      s.forEach((p, i) => {
        const q = s[Math.min(s.length - 1, i + 1)];
        const o = s[Math.max(0, i - 1)];
        const dx = q[0] - o[0];
        const dy = q[1] - o[1];
        const len = Math.hypot(dx, dy) || 1;
        const w = (w0 + ((w1 - w0) * i) / (s.length - 1)) / 2;
        L.push([p[0] - (dy / len) * w, p[1] + (dx / len) * w]);
        R.push([p[0] + (dy / len) * w, p[1] - (dx / len) * w]);
      });
      return `<path d="${d([...L, ...R.reverse()], true)}"${attr(a)}/>`;
    },
    // points along a curve (for suckers, lights on a string, footprints…)
    along: (pts, n) => {
      const s = sample(pts, 10);
      return Array.from({ length: n }, (_, i) => s[Math.round(((i + 0.5) / n) * (s.length - 1))]);
    },
    // a pie wedge; angles in degrees, counter-clockwise from +x as seen on the page
    wedge: (x, y, r, a0, a1, a) => {
      const P = (ang) => [x + r * Math.cos((ang * Math.PI) / 180), y + up * r * Math.sin((ang * Math.PI) / 180)];
      const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 6));
      const pts = [[x, y]];
      for (let i = 0; i <= n; i++) pts.push(P(a0 + ((a1 - a0) * i) / n));
      return `<path d="${d(pts, true)}"${attr(a)}/>`;
    },
    rays: (x, y, r, n, a, spin = 0, duty = 0.5) => Array.from({ length: n }, (_, i) => k.wedge(x, y, r, spin + (i * 360) / n, spin + ((i + duty) * 360) / n, a)).join(''),
    star: (x, y, r, a, n = 5, inner = 0.45, spin = 90) => {
      const pts = [];
      for (let i = 0; i < n * 2; i++) {
        const ang = ((spin + (i * 180) / n) * Math.PI) / 180;
        const rr = i % 2 ? r * inner : r;
        pts.push([x + rr * Math.cos(ang), y + up * rr * Math.sin(ang)]);
      }
      return k.poly(pts, a);
    },
    // rot: degrees counter-clockwise on the page
    text: (x, y, str, { size = 2, rot = 0, anchor = 'middle', font, weight = 800, spacing, ...a } = {}) =>
      `<text x="${r2(x)}" y="${Y(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="central" font-weight="${weight}"${font ? ` font-family='${font}'` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}${rot ? ` transform="rotate(${-rot} ${r2(x)} ${Y(y)})"` : ''}${attr(a)}>${esc(str)}</text>`,
    // text along the top of a circle (centre x,y radius r), centred on angle `mid` (90 = straight up)
    arcText: (id, x, y, r, str, { size = 2, mid = 90, font, weight = 800, spacing, under = false, ...a } = {}) => {
      const P = (ang) => `${r2(x + r * Math.cos((ang * Math.PI) / 180))},${Y(y + up * r * Math.sin((ang * Math.PI) / 180))}`;
      const path = under ? `M${P(mid + 90 + 180)}A${r2(r)},${r2(r)} 0 0 0 ${P(mid - 90 + 180)}` : `M${P(mid + 90)}A${r2(r)},${r2(r)} 0 0 1 ${P(mid - 90)}`;
      return `<path id="${id}" d="${path}" fill="none"/><text font-size="${r2(size)}" text-anchor="middle" font-weight="${weight}"${font ? ` font-family='${font}'` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}${attr(a)}><textPath href="#${id}" xlink:href="#${id}" startOffset="50%">${esc(str)}</textPath></text>`;
    },
    stars: (rand, n, [x0, y0, x1, y1], { color = '#fff', min = 0.08, max = 0.28, twinkle = 0.25 } = {}) =>
      Array.from({ length: n }, () => {
        const x = x0 + rand() * (x1 - x0);
        const y = y0 + rand() * (y1 - y0);
        const r = min + rand() * rand() * (max - min);
        return rand() < twinkle ? k.star(x, y, r * 2.6, { fill: color, opacity: r2(0.5 + rand() * 0.5) }, 4, 0.28, 0) : k.circle(x, y, r, { fill: color, opacity: r2(0.35 + rand() * 0.65) });
      }).join(''),
    // a puffy cloud about 6*s wide
    cloud: (x, y, s, a) => k.g(a, [[-2, 0, 1.3], [-0.6, 0.7, 1.7], [1.1, 0.5, 1.5], [2.3, -0.1, 1.1], [0.2, -0.3, 1.6]].map(([dx, dy, r]) => k.circle(x + dx * s, y + dy * s, r * s)), k.rect(x - 2.2 * s, y - 1.2 * s, 4.6 * s, 1.3 * s, { rx: r2(0.6 * s) })),
    // a filled band whose top edge is a wave, from x0 to x1, top at y, reaching down to yb
    waves: (y, yb, amp, len, a, { x0 = 0, x1 = 56, phase = 0, sharp = false } = {}) => {
      const pts = [];
      const n = Math.ceil(((x1 - x0) / len) * 12);
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const u = ((x - x0) / len + phase) * Math.PI * 2;
        pts.push([x, y + amp * (sharp ? 1 - 2 * Math.abs(Math.sin(u / 2)) : Math.sin(u))]);
      }
      return k.poly([...pts, [x1, yb], [x0, yb]], a);
    },
    // jagged skyline / mountain range between x0 and x1; heights from the list, base at yb
    range: (x0, x1, yb, hs, a) => k.poly([[x0, yb], ...hs.map((h, i) => [x0 + ((x1 - x0) * i) / (hs.length - 1), yb + up * h]), [x1, yb]], a),
    lin: (id, stops, { x1 = 0, y1 = 0, x2 = 0, y2 = 1 } = {}) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op !== undefined ? ` stop-opacity="${op}"` : ''}/>`).join('')}</linearGradient>`,
    rad: (id, stops, { cx = 0.5, cy = 0.5, r = 0.5 } = {}) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op !== undefined ? ` stop-opacity="${op}"` : ''}/>`).join('')}</radialGradient>`,
    blur: (id, sd) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`,
  };
  return k;
}

export const doc = (w, h, viewBox, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="${viewBox}"><defs>${[defs].flat(9).join('')}</defs>${[body].flat(9).join('')}</svg>\n`;

/**
 * A whole playfield: your background, then the standard table markings (shot names, bumper rings,
 * lane guides, story ring, apron cards) drawn from table.json and rules.json, then your foreground.
 *   style: { ink, accent, accent2, text, plate, font }
 */
export function playfield({ table: T, rules, manifest, style: S, defs = [], back = [], front = [], marks = {} }) {
  const k = kit(T.length);
  const font = S.font || 'Arial, Helvetica, sans-serif';
  const lamp = (id) => {
    const l = T.lamps.find((x) => x.id === id);
    return l && { ...l, rot: l.rot ?? ((l.rotDeg || 0) * Math.PI) / 180 };
  };
  const out = [];
  const plate = (x, y, w, h, rot = 0) => `<rect x="${r2(x - w / 2)}" y="${r2(k.Y(y) - h / 2)}" width="${r2(w)}" height="${r2(h)}" rx="${r2(h / 2)}" fill="${S.plate}" opacity="0.78"${rot ? ` transform="rotate(${-rot} ${r2(x)} ${k.Y(y)})"` : ''}/>`;
  const tag = (x, y, str, size, rot = 0, color = S.text) => {
    const w = str.length * size * 0.66 + size * 1.2;
    return plate(x, y, w, size * 1.65, rot) + k.text(x, y, str, { size, rot, fill: color, font, spacing: r2(size * 0.06) });
  };

  // bumpers: target rings
  for (const b of T.bumpers) {
    out.push(k.circle(b.x, b.y, b.r + 3.2, { fill: S.plate, opacity: 0.35 }));
    out.push(k.circle(b.x, b.y, b.r + 2.6, { fill: 'none', stroke: S.accent, strokeWidth: 0.5, opacity: 0.9 }));
    out.push(k.circle(b.x, b.y, b.r + 1.4, { fill: 'none', stroke: S.accent2, strokeWidth: 0.35, strokeDasharray: '0.9 0.7', opacity: 0.9 }));
    out.push(k.rays(b.x, b.y, b.r + 2.4, 12, { fill: S.accent, opacity: 0.16 }));
  }
  // slings and inlanes
  for (const s of T.slings) out.push(k.poly(s.tri, { fill: S.accent2, opacity: 0.55, stroke: S.ink, strokeWidth: 0.25, strokeLinejoin: 'round' }));
  // plunger lane chevrons
  for (let y = 8; y < 80; y += 6) out.push(k.line([[T.laneX + 0.9, y], [(T.laneX + T.width) / 2, y + 1.6], [T.width - 0.9, y]], { stroke: S.accent, strokeWidth: 0.35, opacity: 0.25 + 0.5 * (y / 80) }));
  // holes, saucers and tunnel mouths: a painted rim so the eye finds them
  for (const h of [...T.holes, ...T.kickers]) {
    out.push(k.circle(h.x, h.y, h.r + 1.5, { fill: S.plate, opacity: 0.8 }));
    out.push(k.circle(h.x, h.y, h.r + 1.1, { fill: 'none', stroke: S.accent, strokeWidth: 0.45 }));
    out.push(k.rays(h.x, h.y, h.r + 1.1, 16, { fill: S.accent, opacity: 0.35 }, 0, 0.35));
  }
  for (const rd of T.ramps) {
    const e = rd.path[rd.path.length - 1];
    if (rd.kind === 'tunnel') {
      out.push(k.circle(e[0], e[1], 2.9, { fill: S.plate, opacity: 0.85 }), k.circle(e[0], e[1], 2.5, { fill: 'none', stroke: S.accent2, strokeWidth: 0.4, strokeDasharray: '1 0.6' }));
      // dotted line of the hidden route
      out.push(k.curve(rd.path.map(([x, y]) => [x, y]), { stroke: S.accent2, strokeWidth: 0.3, strokeDasharray: '0.2 1.1', opacity: 0.55 }));
    } else if (rd.entry) {
      // a fan of paint leading into the ramp mouth
      const a = rd.path[0];
      const b = rd.path[1];
      const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      out.push(k.wedge(rd.entry.x, rd.entry.y + 1, 9, ang + 180 - 16, ang + 180 + 16, { fill: S.accent, opacity: 0.22 }));
    }
  }
  // drop targets / standups: a painted backing strip
  for (const dt of [...T.drops, ...T.standups]) {
    const inward = dt.a[0] < T.laneX / 2 ? 1 : -1;
    out.push(k.poly([dt.a, dt.b, [dt.b[0] + inward * 1.6, dt.b[1]], [dt.a[0] + inward * 1.6, dt.a[1]]], { fill: S.accent, opacity: 0.4 }));
  }
  // top lanes
  for (const ro of T.rollovers.filter((r) => r.kind === 'toplane')) out.push(k.rect(ro.x - 2.6, ro.y - 5, 5.2, 9, { rx: 2.6, fill: S.plate, opacity: 0.45 }), k.rect(ro.x - 2.6, ro.y - 5, 5.2, 9, { rx: 2.6, fill: 'none', stroke: S.accent, strokeWidth: 0.25, opacity: 0.8 }));
  // story ring
  const ch = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'].map(lamp).filter(Boolean);
  const fin = lamp('finale');
  if (ch.length && fin && rules?.story) {
    const cx = fin.x;
    const rad = Math.max(...ch.map((l) => Math.hypot(l.x - cx, 0))) / Math.cos((18 * Math.PI) / 180);
    const cy = fin.y + rad;
    out.push(k.circle(cx, cy, rad + 2.1, { fill: S.plate, opacity: 0.5 }), k.circle(cx, cy, rad + 2.1, { fill: 'none', stroke: S.accent, strokeWidth: 0.3 }), k.circle(cx, cy, rad - 2.2, { fill: 'none', stroke: S.accent2, strokeWidth: 0.2, strokeDasharray: '0.5 0.5' }));
    out.push(k.arcText('storyArc', cx, cy, rad + 2.9, rules.story.name.toUpperCase(), { size: 1.35, fill: S.text, font, spacing: 0.12, stroke: S.plate, strokeWidth: 0.5, paintOrder: 'stroke' }));
    ch.forEach((l, i) => {
      const a = Math.atan2(l.y - cy, l.x - cx);
      out.push(k.text(l.x - Math.cos(a) * 2.5, l.y - Math.sin(a) * 2.5, String(i + 1), { size: 1.25, fill: S.text, font }));
    });
  }
  // shot names, from rules.json
  for (const s of Object.values(rules?.shots || {})) {
    const l = s.lamp && lamp(s.lamp);
    if (!l || !s.name) continue;
    const size = 1.05;
    const w = s.name.length * size * 0.66 + size * 1.2;
    const m = marks[s.lamp] || {};
    if (m.hide) continue;
    if (l.shape === 'arrow' && Math.abs(Math.sin(l.rot || 0)) > 0.7) out.push(tag(l.x + (m.dx || 0), l.y - l.size * 1.5 - w / 2 + (m.dy || 0), s.name, size, 90));
    else if (l.shape === 'arrow') {
      const dir = Math.cos(l.rot || 0) < 0 ? 1 : -1;
      out.push(tag(l.x + dir * (l.size * 1.5 + w / 2) + (m.dx || 0), l.y + (m.dy || 0), s.name, size));
    } else out.push(tag(l.x + (m.dx || 0), l.y - l.size * 1.5 - size + (m.dy || 0), s.name, size));
  }
  for (const [id, str] of [['mult2', '2X'], ['mult3', '3X'], ['mult5', '5X'], ['extra', 'EXTRA BALL'], ['save', 'BALL SAVE'], ['jackpot', 'JACKPOT']]) {
    const l = lamp(id);
    if (l && !marks[id]?.hide) out.push(k.text(l.x, l.y - l.size * 1.3 - 0.75, str, { size: 0.85, fill: S.text, font, stroke: S.plate, strokeWidth: 0.35, paintOrder: 'stroke' }));
  }
  // apron cards either side of the drain
  const card = (x0, x1, lines) => {
    const flipX = x0 > x1;
    out.push(k.poly([[x0, 0], [x1, 0], [x1, 2.2], [x0, 9.6]], { fill: S.plate, opacity: 0.92, stroke: S.accent, strokeWidth: 0.3 }));
    lines.forEach(([str, size, color], i) => out.push(k.text(flipX ? x0 - 1.2 : x0 + 1.2, 6.6 - i * 1.75 - (i ? 0.5 : 0), str, { size, anchor: flipX ? 'end' : 'start', fill: color || S.text, font })));
  };
  const balls = rules?.game?.balls || 3;
  card(0, 21, [[manifest.name.toUpperCase(), 1.5, S.accent], [`${balls} BALLS PER GAME`, 0.95], [marks.motto || '', 0.95]]);
  card(T.laneX, T.laneX - 21, [['HOW TO PLAY', 1.3, S.accent], [marks.how?.[0] || '', 0.95], [marks.how?.[1] || '', 0.95]]);

  return doc(T.width * 16, T.length * 16, `0 0 ${T.width} ${T.length}`, defs, [back, out, front]);
}

/** Backglass, 1024×660. The score display covers the bottom 285 px between x=46 and x=978, so keep the picture and the title above y≈370. */
export const backglass = (defs, body) => doc(1024, 660, '0 0 1024 660', defs, body);
/** Chapter picture, 256×256. Shown small on the backglass (and as dots on a dot-matrix display), so keep it bold. */
export const picture = (defs, body) => doc(256, 256, '0 0 256 256', defs, body);

/** A big outlined title for a backglass. */
export function title(p, str, x, y, size, { fill = '#fff', stroke = '#000', font = 'Georgia, serif', glow, spacing = 2, tilt = 0, weight = 900 } = {}) {
  return [
    glow ? p.text(x, y, str, { size, font, weight, fill: glow, stroke: glow, strokeWidth: size * 0.16, spacing, rot: tilt, opacity: 0.5, filter: 'url(#titleGlow)' }) : '',
    p.text(x, y + size * 0.05, str, { size, font, weight, fill: stroke, stroke, strokeWidth: size * 0.14, strokeLinejoin: 'round', spacing, rot: tilt }),
    p.text(x, y, str, { size, font, weight, fill, spacing, rot: tilt }),
  ].join('');
}
