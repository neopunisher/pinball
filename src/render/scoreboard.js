// Backbox scoreboard. One layout, several display technologies chosen by the skin:
//   backbox.display: { type: 'alpha' | 'led' | 'dmd' | 'reels' | 'plain', color }
//     alpha  slanted 14-segment alphanumeric tubes (the amber glow of late-80s machines)
//     led    upright 7-segment LED digits
//     dmd    dot-matrix panel: everything, pictures included, is drawn in glowing dots
//     reels  electro-mechanical score reels
//     plain  painted text in the skin's font
// It shows the score, ball, messages, the story chapter with its picture and clock, the
// high-score table in attract mode and the initials entry after a good game.

// 14-segment patterns. Segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left,
// g/G middle left/right, h \ upper left, i | upper, j / upper right, k / lower left, l | lower, m \ lower right
const SEG = {
  0: 'abcdefjk', 1: 'bc', 2: 'abgGed', 3: 'abcdG', 4: 'fgGbc', 5: 'afgGcd', 6: 'afedcgG', 7: 'abc', 8: 'abcdefgG', 9: 'abcdfgG',
  A: 'abcefgG', B: 'abcdilG', C: 'adef', D: 'abcdil', E: 'adefgG', F: 'aefg', G: 'acdefG', H: 'bcefgG', I: 'adil', J: 'bcde',
  K: 'efgjm', L: 'def', M: 'bcefhj', N: 'bcefhm', O: 'abcdef', P: 'abefgG', Q: 'abcdefm', R: 'abefgGm', S: 'acdfgG', T: 'ail',
  U: 'bcdef', V: 'efkj', W: 'bcefkm', X: 'hjkm', Y: 'hjl', Z: 'adjk', '-': 'gG', '/': 'jk', '*': 'hijklmgG', '+': 'ilgG',
  '>': 'hk', '<': 'jm', '=': 'gGd', _: 'd', "'": 'i', '(': 'jm', ')': 'hk', '?': 'abGl', '&': 'ahjgdem', $: 'afgGcdil', '%': 'jkfc',
};
// segment end points in a unit cell (x 0..1, y 0..1 top→bottom)
const LINES = {
  a: [0.1, 0, 0.9, 0], b: [1, 0.06, 1, 0.46], c: [1, 0.54, 1, 0.94], d: [0.1, 1, 0.9, 1], e: [0, 0.54, 0, 0.94], f: [0, 0.06, 0, 0.46],
  g: [0.08, 0.5, 0.46, 0.5], G: [0.54, 0.5, 0.92, 0.5], h: [0.1, 0.08, 0.44, 0.43], i: [0.5, 0.07, 0.5, 0.43], j: [0.9, 0.08, 0.56, 0.43],
  k: [0.44, 0.57, 0.1, 0.92], l: [0.5, 0.57, 0.5, 0.93], m: [0.56, 0.57, 0.9, 0.92],
};
const ALL = Object.keys(LINES).join('');
const SEVEN = 'abcdefgG';

/** Draw `str` in segment characters. Returns the width used. `x` is the left, centre or right edge per `align`. */
function segText(c, str, x, y, hgt, color, { align = 'left', slant = 0.12, seven = false, ghost = 0.07 } = {}) {
  const cw = hgt * 0.56;
  const gap = hgt * 0.24;
  const chars = String(str).toUpperCase().split('');
  let width = 0;
  for (const ch of chars) width += ch === '.' || ch === ',' || ch === ':' || ch === '!' ? gap * 0.9 : cw + gap;
  width -= gap;
  let cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const lit = new Path2D();
  const dim = new Path2D();
  const dots = [];
  const lw = Math.max(1.5, hgt * 0.085);
  for (const ch of chars) {
    if (ch === '.' || ch === ',' || ch === ':' || ch === '!') {
      const bx = cx - gap * 0.45;
      if (ch === ':') dots.push([bx, y + hgt * 0.3], [bx, y + hgt * 0.72]);
      else dots.push([bx, y + hgt * 1.0]);
      if (ch === ',') dots.push([bx - lw * 0.5, y + hgt * 1.12]);
      cx += gap * 0.9;
      continue;
    }
    const on = SEG[ch] || '';
    for (const s of seven ? SEVEN : ALL) {
      const [x1, y1, x2, y2] = LINES[s];
      const p = on.includes(s) ? lit : dim;
      p.moveTo(cx + x1 * cw + (1 - y1) * hgt * slant, y + y1 * hgt);
      p.lineTo(cx + x2 * cw + (1 - y2) * hgt * slant, y + y2 * hgt);
    }
    cx += cw + gap;
  }
  c.save();
  c.lineCap = 'round';
  c.lineWidth = lw;
  c.strokeStyle = color;
  c.globalAlpha = ghost;
  c.stroke(dim);
  c.globalAlpha = 1;
  c.shadowColor = color;
  c.shadowBlur = hgt * 0.28;
  c.stroke(lit);
  c.fillStyle = color;
  for (const [dx, dy] of dots) { c.beginPath(); c.arc(dx, dy, lw * 0.75, 0, 7); c.fill(); }
  c.restore();
  return width;
}

function fontText(c, str, x, y, hgt, color, { align = 'left', font = 'system-ui, sans-serif', weight = 800, glow = 0.3, maxW } = {}) {
  c.save();
  c.font = `${weight} ${hgt * 1.12}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'top';
  c.fillStyle = color;
  if (glow) { c.shadowColor = color; c.shadowBlur = hgt * glow; }
  c.fillText(str, x, y - hgt * 0.06, maxW);
  c.restore();
}

function reels(c, str, cx, y, hgt, { font }) {
  const digits = String(str).replace(/\D/g, '').padStart(7, '0').split('');
  const w = hgt * 0.74;
  const gap = hgt * 0.1;
  let x = cx - (digits.length * (w + gap) - gap) / 2;
  for (const d of digits) {
    const g = c.createLinearGradient(0, y, 0, y + hgt);
    g.addColorStop(0, '#8d8a80');
    g.addColorStop(0.18, '#f6f2e4');
    g.addColorStop(0.82, '#f6f2e4');
    g.addColorStop(1, '#8d8a80');
    c.fillStyle = '#0a0a0a';
    c.fillRect(x - 3, y - 3, w + 6, hgt + 6);
    c.fillStyle = g;
    c.fillRect(x, y, w, hgt);
    c.fillStyle = '#16130f';
    c.font = `900 ${hgt * 0.86}px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(d, x + w / 2, y + hgt * 0.54);
    x += w + gap;
  }
}

function cover(c, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  c.drawImage(img, (iw - w / s) / 2, (ih - h / s) / 2, w / s, h / s, x, y, w, h);
}

let dmdMask = null;
let dmdBuf = null;

const fmt = (n) => Math.round(n).toLocaleString('en-US');

/** What the panel says right now, independent of how it is drawn. */
function content(game, t) {
  const st = game.state;
  const msg = game.display.current(game.t);
  const story = game.story;
  if (game.entry) {
    const e = game.entry;
    const ltr = e.letters.map((n, i) => (i === e.pos && Math.floor(t * 3) % 2 ? '_' : n === 26 ? ' ' : String.fromCharCode(65 + n))).join('');
    return { kind: 'entry', big: ltr, left: 'ENTER INITIALS', right: fmt(e.score), line: 'FLIPPERS CHANGE - LAUNCH SETS' };
  }
  if (st.mode === 'attract') {
    const page = Math.floor(t / 4) % 3;
    if (page === 1 && game.scores.length) return { kind: 'table', rows: game.scores.map((s, i) => [`${i + 1}> ${s.name}`, fmt(s.score)]) };
    return { kind: 'score', big: page === 2 && st.score ? fmt(st.score) : fmt(st.high), left: page === 2 && st.score ? 'LAST GAME' : 'HIGH SCORE', right: 'FREE PLAY', line: Math.floor(t * 1.5) % 2 ? 'PRESS ENTER' : '' };
  }
  const o = { kind: 'score', big: fmt(st.score), left: `BALL ${Math.min(st.ball, st.balls)}/${st.balls}`, right: st.bonusMult > 1 ? `BONUS X${st.bonusMult}` : `HI ${fmt(st.high)}` };
  if (story) {
    o.story = story;
    o.left = story.name;
    o.right = `${Math.ceil(story.timeLeft)}S`;
    o.line = msg || story.goal;
  } else o.line = msg || (st.mode === 'ready' ? 'HOLD SPACE - RELEASE TO LAUNCH' : st.mode === 'over' ? 'GAME OVER' : '');
  return o;
}

/**
 * Paint the whole backbox canvas.  env: { skin, game, t, title, getImage }
 * Returns a key; the caller skips the redraw when it has not changed.
 */
export function backboxKey(game, t) {
  const st = game.state;
  const s = game.story;
  return [st.score, st.ball, st.mode, st.bonusMult, game.display.current(game.t), s && s.name + s.goal + Math.ceil(s.timeLeft * 2), game.entry && game.entry.letters.join() + game.entry.pos, Math.floor(t * 3), game.scores.length].join('|');
}

export function drawBackbox(c, W, H, { skin, game, t, getImage }) {
  const bb = skin.backbox || {};
  const P = skin.palette;
  const disp = { type: 'plain', ...(bb.display || {}) };
  const color = disp.color || bb.fg || P.accent;
  const font = bb.font || 'system-ui, sans-serif';
  const art = bb.image || (bb.art && getImage?.(bb.art));
  c.save();
  c.fillStyle = bb.bg || '#101018';
  c.fillRect(0, 0, W, H);
  const px = 46;
  const pw = W - px * 2;
  const ph = art ? 250 : 380;
  const py = H - ph - 34;
  if (art) cover(c, art, 0, 0, W, H);
  else {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    fontText(c, bb.title || skin.name || '', W / 2, 70, 104, bb.fg || P.accent, { align: 'center', font, weight: 900, glow: 0.25, maxW: W - 80 });
  }
  const o = content(game, t);

  // chapter picture: a lit frame on the backglass while a story chapter is running
  const pic = o.story?.image && getImage?.(o.story.image);
  if (pic && disp.type !== 'dmd') {
    const s = 190;
    const ix = W - px - s - 6;
    const iy = py - s - 26;
    c.fillStyle = '#000';
    c.fillRect(ix - 8, iy - 8, s + 16, s + 16);
    c.strokeStyle = color;
    c.lineWidth = 4;
    c.strokeRect(ix - 8, iy - 8, s + 16, s + 16);
    cover(c, pic, ix, iy, s, s);
  }

  // the display window
  c.fillStyle = disp.type === 'reels' ? bb.panel || 'rgba(8,10,20,0.82)' : '#050506';
  c.strokeStyle = bb.frame || P.accent;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(px, py, pw, ph, 14);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(px + 9, py + 9, pw - 18, ph - 18, 8);
  c.stroke();

  // ---- draw the content into the window with the chosen technology ----------
  const seg = disp.type === 'alpha' || disp.type === 'led';
  const T = (str, x, y, hgt, align = 'left', col = color) => {
    if (!str) return;
    if (seg) {
      // segment cells are fixed width: shrink long lines to fit the window
      const n = String(str).length;
      const fit = Math.min(hgt, (pw - 60) / (n * 0.8));
      segText(c, str, x, y + (hgt - fit) / 2, fit, col, { align, slant: disp.type === 'alpha' ? 0.12 : 0, seven: false });
    } else fontText(c, str, x, y, hgt, col, { align, font, maxW: pw - 60 });
  };
  const body = (c2, ox, oy, w, h, k) => {
    // k scales heights (the dot-matrix buffer is drawn small and blown up)
    const L = ox + 26 * k;
    const R = ox + w - 26 * k;
    const M = ox + w / 2;
    const big = h * (o.story ? 0.36 : 0.42);
    const sm = h * 0.115;
    const tt = (str, x, y, hgt, align, col) => (c2 === c ? T(str, x, y, hgt, align, col) : str && fontText(c2, str, x, y, hgt, col || color, { align, font: 'ui-monospace, Menlo, monospace', weight: 900, glow: 0, maxW: w - 20 * k }));
    if (o.kind === 'table') {
      const rh = (h - 30 * k) / 5.6;
      tt('HIGH SCORES', M, oy + 10 * k, rh * 0.62, 'center');
      o.rows.forEach(([a, b], i) => {
        tt(a, L, oy + 14 * k + (i + 0.75) * rh, rh * 0.62, 'left');
        tt(b, R, oy + 14 * k + (i + 0.75) * rh, rh * 0.62, 'right');
      });
      return;
    }
    tt(o.left, L, oy + 16 * k, sm, 'left');
    tt(o.right, R, oy + 16 * k, sm, 'right');
    const by = oy + 16 * k + sm + h * 0.07;
    if (c2 === c && disp.type === 'reels' && o.kind === 'score') reels(c2, o.big, M, by, big, { font });
    else if (c2 === c && disp.type === 'led' && o.kind === 'score') segText(c2, o.big, M, by, big, color, { align: 'center', slant: 0, seven: true });
    else tt(o.big, M, by, big, 'center');
    const ly = oy + h - sm * 1.25 - 16 * k - (o.story ? 12 * k : 0);
    tt(o.line, M, ly, sm * 1.25, 'center', disp.type === 'reels' || disp.type === 'plain' ? P.accent2 : color);
    if (o.story) {
      const f = Math.max(0, Math.min(1, o.story.timeLeft / (o.story.timeTotal || 1)));
      c2.fillStyle = color;
      c2.globalAlpha = 0.25;
      c2.fillRect(L, oy + h - 16 * k, R - L, 7 * k);
      c2.globalAlpha = 1;
      c2.fillRect(L, oy + h - 16 * k, (R - L) * f, 7 * k);
    }
  };

  if (disp.type === 'dmd') {
    // draw small, tint, blow up without smoothing, then lay the dot grid over it
    const pitch = 5;
    const bw = Math.floor((pw - 24) / pitch);
    const bh = Math.floor((ph - 24) / pitch);
    dmdBuf ||= document.createElement('canvas');
    if (dmdBuf.width !== bw || dmdBuf.height !== bh) { dmdBuf.width = bw; dmdBuf.height = bh; }
    const d = dmdBuf.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.fillStyle = '#000';
    d.fillRect(0, 0, bw, bh);
    let tw = bw;
    if (pic) {
      // the chapter picture, in dots, on the left third
      const s = bh - 6;
      d.filter = 'grayscale(1) contrast(1.5) brightness(1.25)';
      cover(d, pic, 3, 3, s, s);
      d.filter = 'none';
      d.globalCompositeOperation = 'multiply';
      d.fillStyle = color;
      d.fillRect(3, 3, s, s);
      d.globalCompositeOperation = 'source-over';
      tw = bw - s - 4;
    }
    body(d, bw - tw, 0, tw, bh, 1 / pitch);
    c.imageSmoothingEnabled = false;
    c.drawImage(dmdBuf, px + 12, py + 12, bw * pitch, bh * pitch);
    c.imageSmoothingEnabled = true;
    if (!dmdMask) {
      const m = document.createElement('canvas');
      m.width = m.height = pitch;
      const x = m.getContext('2d');
      x.fillStyle = '#050506';
      x.fillRect(0, 0, pitch, pitch);
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.arc(pitch / 2, pitch / 2, pitch * 0.4, 0, 7);
      x.fill();
      dmdMask = m;
    }
    c.save();
    c.translate(px + 12, py + 12);
    c.fillStyle = c.createPattern(dmdMask, 'repeat');
    c.fillRect(0, 0, bw * pitch, bh * pitch);
    c.restore();
    // soft bloom of the lit dots
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.35;
    c.filter = 'blur(6px)';
    c.drawImage(dmdBuf, px + 12, py + 12, bw * pitch, bh * pitch);
    c.filter = 'none';
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  } else body(c, px, py, pw, ph, 1);
  c.restore();
}
