// Shared playfield painter used by the built-in skins. A skin can use it as-is
// (via `playfield: { pattern, ... }`), wrap it, or ignore it and paint its own
// canvas with `playfield.paint(ctx, helpers)`.
//
// Everything is drawn as if the canvas had PX pixels per cm. A sharper canvas gets the same drawing, only larger.

export const PX = 16;

const TAU = Math.PI * 2;
/** The outlines of the lamp inserts, for a lamp of size 1 and with x where it points. Any other shape is a circle of radius 1. */
export const INSERTS = {
  __proto__: null, // so that only these answer to a name
  star: Array.from({ length: 10 }, (_, i) => [(i % 2 ? 0.5 : 1.25) * Math.cos((i / 10 + 0.25) * TAU), (i % 2 ? 0.5 : 1.25) * Math.sin((i / 10 + 0.25) * TAU)]),
  arrow: [[1.3, 0], [-0.2, 1], [-0.2, 0.4], [-1.2, 0.4], [-1.2, -0.4], [-0.2, -0.4], [-0.2, -1]],
  tri: [[1.25, 0], [-0.9, 1], [-0.9, -1]],
  rect: [[1.2, 0.65], [-1.2, 0.65], [-1.2, -0.65], [1.2, -0.65]],
};

export function outlinePath(ctx, layout, S = PX) {
  const { width: W, length: L } = layout;
  const Y = (y) => (L - y) * S;
  ctx.beginPath();
  if (layout.outline) layout.outline.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * S, Y(y)));
  else {
    ctx.moveTo(0, Y(0));
    ctx.lineTo(0, Y(L - W / 2));
    ctx.arc((W / 2) * S, Y(L - W / 2), (W / 2) * S, Math.PI, 0, false);
    ctx.lineTo(W * S, Y(0));
  }
  ctx.closePath();
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const PATTERNS = {
  plain() {},
  grid(ctx, h, P) {
    ctx.strokeStyle = P.line;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= h.W; x += 4) { ctx.beginPath(); ctx.moveTo(h.X(x), 0); ctx.lineTo(h.X(x), h.Y(0)); ctx.stroke(); }
    for (let y = 0; y <= h.L; y += 4) { ctx.beginPath(); ctx.moveTo(0, h.Y(y)); ctx.lineTo(h.X(h.W), h.Y(y)); ctx.stroke(); }
    ctx.globalAlpha = 1;
  },
  stars(ctx, h, P) {
    const r = rng(7);
    for (let i = 0; i < 520; i++) {
      const x = r() * h.W * h.S;
      const y = r() * h.L * h.S;
      const s = r() * r() * 2.4 + 0.4;
      ctx.globalAlpha = 0.3 + r() * 0.7;
      ctx.fillStyle = r() > 0.85 ? P.accent2 : P.text;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  rays(ctx, h, P) {
    ctx.save();
    ctx.translate(h.X(26), h.Y(70));
    const n = 28;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? P.line : 'transparent';
      ctx.globalAlpha = 0.09;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      ctx.lineTo(Math.cos(a0) * 3000, Math.sin(a0) * 3000);
      ctx.lineTo(Math.cos(a1) * 3000, Math.sin(a1) * 3000);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },
  checker(ctx, h, P) {
    const c = 2 * h.S;
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = P.line;
    for (let y = 0; y < h.L * h.S; y += c) for (let x = 0; x < h.W * h.S; x += c) if (((x / c) ^ (y / c)) & 1) ctx.fillRect(x, y, c, c);
    ctx.globalAlpha = 1;
  },
  waves(ctx, h, P) {
    ctx.strokeStyle = P.line;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    for (let y = 0; y < h.L; y += 3) {
      ctx.beginPath();
      for (let x = 0; x <= h.W; x += 0.5) ctx.lineTo(h.X(x), h.Y(y) + Math.sin(x * 0.7 + y * 0.35) * 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  circuit(ctx, h, P) {
    const r = rng(11);
    ctx.strokeStyle = P.line;
    ctx.fillStyle = P.line;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      let x = Math.round(r() * h.W);
      let y = Math.round(r() * h.L);
      ctx.beginPath();
      ctx.moveTo(h.X(x), h.Y(y));
      for (let k = 0; k < 3; k++) {
        if (r() > 0.5) x += (r() > 0.5 ? 1 : -1) * (2 + Math.floor(r() * 5));
        else y += (r() > 0.5 ? 1 : -1) * (2 + Math.floor(r() * 5));
        ctx.lineTo(h.X(x), h.Y(y));
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(h.X(x), h.Y(y), 3, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
};

export function makeHelpers(layout, S = PX) {
  const { width: W, length: L } = layout;
  return { W, L, S, X: (x) => x * S, Y: (y) => (L - y) * S, s: (cm) => cm * S };
}

function ring(ctx, h, x, y, r, color, w = 3, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(h.X(x), h.Y(y), h.s(r), 0, 7);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Paint the whole playfield on a canvas of S pixels per cm. */
export function paintPlayfield(ctx, skin, layout, S = PX) {
  const h = makeHelpers(layout);
  const P = skin.palette;
  const pf = skin.playfield || {};
  const cw = h.W * h.S;
  const ch = h.L * h.S;
  ctx.save();
  ctx.scale(S / PX, S / PX);
  // base
  const g = ctx.createLinearGradient(0, 0, 0, ch);
  g.addColorStop(0, P.bg2);
  g.addColorStop(1, P.bg1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cw, ch);
  ctx.save();
  outlinePath(ctx, layout);
  ctx.clip();
  if (pf.image) ctx.drawImage(pf.image, 0, 0, cw, ch); // the machine's art file
  else {
    (PATTERNS[pf.pattern] || PATTERNS.plain)(ctx, h, P);
    if (pf.paint) pf.paint(ctx, h, layout, P);
    else defaultArt(ctx, h, layout, P);
  }
  // the lamps sit in holes of their own shape: a black edge around each and a thin light line to set it off from the art.
  // On a table the real insert covers the colour; in the arcade room this is all there is of it
  for (const l of layout.lamps) {
    ctx.save();
    ctx.translate(h.X(l.x), h.Y(l.y));
    ctx.rotate(-(l.rot || 0));
    ctx.beginPath();
    if (INSERTS[l.shape]) for (const [x, y] of INSERTS[l.shape]) ctx.lineTo(h.s(x * l.size), -h.s(y * l.size));
    else ctx.arc(0, 0, h.s(l.size), 0, TAU);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = P.text;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = h.s(0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ctx.fillStyle = '#08080b';
    ctx.lineWidth = h.s(0.36);
    ctx.stroke();
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = l.color;
    ctx.fill();
    ctx.restore();
  }
  // labels
  const font = pf.font || 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const lb of layout.labels) {
    ctx.save();
    ctx.translate(h.X(lb.x), h.Y(lb.y));
    if (lb.rot) ctx.rotate(-lb.rot);
    ctx.font = `${pf.fontWeight || '800'} ${h.s(lb.size)}px ${font}`;
    ctx.fillStyle = P[lb.color] || P.text;
    ctx.shadowColor = P[lb.color] || P.text;
    ctx.shadowBlur = ((pf.glow ?? 0) * S) / PX; // the one size a canvas does not scale by itself
    ctx.fillText(lb.text, 0, 0);
    ctx.restore();
  }
  // edge vignette
  const v = ctx.createRadialGradient(cw / 2, ch * 0.45, ch * 0.2, cw / 2, ch * 0.5, ch * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, pf.image ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();
  ctx.restore();
}

function defaultArt(ctx, h, layout, P) {
  // concentric rings around the pop-bumper cluster
  const cx = 26;
  const cy = 71;
  for (let i = 0; i < 4; i++) ring(ctx, h, cx, cy, 11 + i * 2.3, i % 2 ? P.accent2 : P.accent, 3, 0.55 - i * 0.1);
  // lane arrows & shot lines
  ctx.strokeStyle = P.accent;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([14, 10]);
  for (const [x1, y1, x2, y2] of [[8, 24, 24, 12], [44, 24, 28, 12], [26, 30, 26, 44]]) {
    ctx.beginPath();
    ctx.moveTo(h.X(x1), h.Y(y1));
    ctx.lineTo(h.X(x2), h.Y(y2));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // saucer target
  ring(ctx, h, 26, 47, 4.2, P.accent2, 5, 0.9);
  ring(ctx, h, 26, 47, 5.6, P.accent, 3, 0.6);
  // top-lane chevrons
  ctx.fillStyle = P.accent2;
  ctx.globalAlpha = 0.5;
  for (const x of [16.9, 26, 35.1]) {
    ctx.beginPath();
    ctx.moveTo(h.X(x - 2), h.Y(91.2));
    ctx.lineTo(h.X(x), h.Y(89.4));
    ctx.lineTo(h.X(x + 2), h.Y(91.2));
    ctx.lineTo(h.X(x), h.Y(90.4));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // emblem
  ctx.fillStyle = P.accent;
  ctx.globalAlpha = 0.14;
  ctx.beginPath();
  ctx.arc(h.X(26), h.Y(26), h.s(9), 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;
}
