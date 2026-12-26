// The glass of the backbox: the machine's picture, and in it a display of the kind its skin chooses.
//   backbox.display: { type: 'alpha' | 'led' | 'dmd' | 'reels' | 'plain', color }
//     alpha  two rows of 16 slanted segment characters over a row of 24 small ones, the amber glow of the late 80s
//     led    the same, upright
//     dmd    128 x 32 glowing dots, pictures included
//     reels  a drum of digits for every place of every player's score, and words that light up on the glass
//     plain  painted letters in the skin's font
// page() decides what there is to say, for all of them alike. The rest of the file is how each of them says it.
// The player sees the glass from far above, so everything on it is tall and narrow, and no letter is lower than SMALL:
// that is 11 pixels on a screen of 1024 x 700.

export const SMALL = 54;
const nf = new Intl.NumberFormat('en-US');
const fmt = (n) => nf.format(Math.round(n || 0));
const sum = (list) => list.reduce((a, b) => a + b, 0);
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
const clean = (s) => String(s ?? '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // É has no segments, E has
// what it asks for between games, and when a ball waits, by what the player has in hand: as HANDS in ui.js
const ASKS = { keys: ['PRESS ENTER', 'HOLD SPACE'], mouse: ['CLICK TO START', 'HOLD LAUNCH'], touch: ['TAP TO START', 'HOLD LAUNCH'], pad: ['PRESS START', 'HOLD A'] };
const OWN = globalThis.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keys';
const MATCH_RUN = 2.2; // seconds until the numbers of the match stand still

// ---- what to say ------------------------------------------------------------------------------------------------

/** A message in one to three lines: what stands apart in it, or a number at its end, has a line to itself. */
function lines(text) {
  const [, a, b] = text.match(/^(.+?)\s{2,}(.+)$/) || text.match(/^(\D+?)\s+([\d,]+)$/) || [];
  if (a) return [...(a.length > 16 ? lines(a) : [a]), b];
  const words = text.split(' ');
  if (text.length < 13 || words.length < 2) return [text];
  const half = (i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')];
  const longer = (i) => Math.max(...half(i).map((s) => s.length));
  let best = 1;
  for (let i = 2; i < words.length; i++) if (longer(i) < longer(best)) best = i;
  return half(best);
}

/** What the machine has to say at the moment. The important things take the whole display. */
function message(game) {
  const text = game.display.current(game.t);
  if (!text) return {};
  const { pri } = game.display.queue.find((m) => m.text === text);
  return pri >= 4 || /^PLAYER \d/.test(text) ? { big: text } : { small: text };
}

/**
 * What the display says at time t. One of
 *   { kind: 'play', scores: [{ text, up, off }], ... }   up: the player at the table, off: blinking, and dark just now
 *   { kind: 'text', a, b, c }                            two large lines and a small one: a string, or [left, right]
 *   { kind: 'match', n, run, a, b, c }                   the same, with the ten numbers of the match
 * `match`: { n, won, t }, when the machine drew its number. `calm`: nothing blinks. `hand`: one of ASKS.
 */
export function page(game, t, { match = null, calm = false, hand = OWN } = {}) {
  const [start, hold] = ASKS[hand];
  const st = game.state;
  const up = game.up || 0;
  const players = game.players || [st];
  const many = players.length > 1;
  const on = (hz) => calm || (t * hz) % 1 < 0.6;
  const mine = fmt(st.score);
  const scores = players.map((p, i) => ({ text: i === up ? mine : fmt(p.score), up: i === up }));

  if (game.entry) {
    const { letters, pos, top, player, score } = game.entry;
    const say = [many ? `PLAYER ${player + 1}` : 'INITIALS', top ? 'NEW HIGH SCORE' : 'GREAT SCORE', fmt(score)];
    const how = ['FLIPPERS PICK A LETTER', 'LAUNCH TAKES IT', ...(hand === 'keys' ? ['OR JUST TYPE THEM'] : [])];
    return {
      kind: 'text',
      a: letters.map((n, i) => (i > pos || (i === pos && !on(2)) ? '_' : n === 26 ? ' ' : String.fromCharCode(65 + n))).join(' '),
      b: say[Math.floor(t / 1.6) % 3],
      c: how[Math.floor(t / 2.4) % how.length],
    };
  }

  if (st.mode === 'over' && match) {
    const u = Math.min(1, (t - match.t) / MATCH_RUN);
    const n = (Math.round((40 + match.n / 10) * (1 - (1 - u) ** 3)) % 10) * 10; // quick at first, then slower and slower
    const win = (i) => u === 1 && match.won.includes(i);
    const last = players.map((p, i) => (win(i) && !on(2) ? '  ' : String(p.score % 100).padStart(2, '0')));
    return {
      kind: 'match', n, run: u, // run: 0 to 1, then the numbers stand still
      a: ['MATCH', String(n).padStart(2, '0')],
      b: many ? last.join('  ') : win(0) && !on(2) ? '' : mine,
      c: u < 1 ? '' : match.won.length ? 'EXTRA BALL NEXT GAME' : 'GAME OVER',
    };
  }

  if (st.mode === 'attract') {
    const table = game.scores.map((s, i) => [`${i + 1} ${s.name}`, fmt(s.score)]);
    const all = [{ kind: 'text', a: 'FREE PLAY', b: on(1) ? start : '', c: '1 TO 4 PLAYERS' }];
    for (let i = 0; i < table.length; i += 2) all.push({ kind: 'text', a: table[i], b: table[i + 1] || '', c: 'HIGH SCORES' });
    if (players.some((p) => p.score)) all.push({ kind: 'play', past: true, scores, msg: 'LAST GAME' });
    if (game.config?.replay) all.push({ kind: 'text', a: 'EXTRA BALL AT', b: fmt(game.config.replay), c: 'BEAT IT' });
    return all[Math.floor(t / 3.5) % all.length];
  }

  if (st.tilted) return { kind: 'text', a: 'TILT', b: mine, c: 'THE BONUS IS GONE' };
  const { big, small } = message(game);
  if (big === 'DANGER') return { kind: 'text', a: on(4) ? big : '', b: mine, c: st.warnings >= (game.physics?.cfg.nudge.warnings ?? 1) ? 'ONE MORE IS A TILT' : '' };
  if (big) {
    const [a, b, c] = lines(big);
    return { kind: 'text', a, b: b || mine, c, mine: b && !c ? mine : '' }; // mine: the score, where there is still room for it
  }

  const { story, count } = game;
  const waits = st.mode === 'ready' && !st.relaunch;
  const ball = `BALL ${Math.min(st.ball, st.balls)}`;
  return {
    kind: 'play',
    scores: scores.map((s) => ({ ...s, off: s.up && waits && !on(1) })), // the score of the player who is to shoot blinks
    ball,
    who: many ? `PLAYER ${up + 1}` : '',
    msg: count?.left ? `BONUS ${fmt(count.left)}` : small === ball ? '' : small || '', // that is up there already
    hint: waits ? (Math.floor(t / 2) % 2 ? 'LET GO TO SHOOT' : hold) : '',
    mult: st.bonusMult > 1 && !/BONUS/i.test(small) ? `BONUS X${st.bonusMult}` : '',
    extra: st.extraBalls ? 'SHOOT AGAIN' + (st.extraBalls > 1 ? ` X${st.extraBalls}` : '') : '',
    high: many || st.score >= st.high ? '' : `HI ${fmt(st.high)}`,
    ...(story && { name: story.name, goal: story.goal, time: `TIME ${Math.ceil(story.timeLeft)}`, left: story.timeLeft / (story.timeTotal || 1), image: story.image }),
  };
}

// ---- segment displays ---------------------------------------------------------------------------------------------
// 14 segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g/G middle left/right,
// h \ upper left, i | upper, j / upper right, k / lower left, l | lower, m \ lower right
const SEG = {
  0: 'abcdef', 1: 'bc', 2: 'abgGed', 3: 'abcdG', 4: 'fgGbc', 5: 'afgGcd', 6: 'afedcgG', 7: 'abc', 8: 'abcdefgG', 9: 'abcdfgG',
  A: 'abcefgG', B: 'abcdilG', C: 'adef', D: 'abcdil', E: 'adefgG', F: 'aefg', G: 'acdefG', H: 'bcefgG', I: 'adil', J: 'bcde',
  K: 'efgjm', L: 'def', M: 'bcefhj', N: 'bcefhm', O: 'abcdef', P: 'abefgG', Q: 'abcdefm', R: 'abefgGm', S: 'acdfgG', T: 'ail',
  U: 'bcdef', V: 'efkj', W: 'bcefkm', X: 'hjkm', Y: 'hjl', Z: 'adjk', '-': 'gG', '/': 'jk', '*': 'hijklmgG', '+': 'ilgG',
  '>': 'hk', '<': 'jm', '=': 'gGd', _: 'd', "'": 'i', '(': 'jm', ')': 'hk', '?': 'abGl', '&': 'ahjgdem', $: 'afgGcdil', '%': 'jkfc',
};
// their end points in a cell (x 0..1, y 0..1 downwards)
const LINES = {
  a: [0.1, 0, 0.9, 0], b: [1, 0.06, 1, 0.46], c: [1, 0.54, 1, 0.94], d: [0.1, 1, 0.9, 1], e: [0, 0.54, 0, 0.94], f: [0, 0.06, 0, 0.46],
  g: [0.08, 0.5, 0.46, 0.5], G: [0.54, 0.5, 0.92, 0.5], h: [0.1, 0.08, 0.44, 0.43], i: [0.5, 0.07, 0.5, 0.43], j: [0.9, 0.08, 0.56, 0.43],
  k: [0.44, 0.57, 0.1, 0.92], l: [0.5, 0.57, 0.5, 0.93], m: [0.56, 0.57, 0.9, 0.92],
};
const DOTS = ',.:!';

const tubes = new Map();
/** One character with its glow, drawn once and then only copied. ' ' is a dark tube. */
function tube(ch, w, h, slant, color) {
  const key = [ch, w, h, slant, color].join();
  if (tubes.has(key)) return tubes.get(key);
  const m = Math.ceil(h * 0.24);
  const g = canvas(w + h * slant + m * 2, h + m * 2);
  const c = g.getContext('2d');
  c.lineCap = 'round';
  c.lineWidth = Math.max(3, h * 0.085);
  c.strokeStyle = c.fillStyle = c.shadowColor = color;
  const at = (x, y) => [m + x * w + (1 - y) * h * slant, m + y * h];
  const line = (s) => { const [x1, y1, x2, y2] = LINES[s]; c.moveTo(...at(x1, y1)); c.lineTo(...at(x2, y2)); };
  if (ch === ' ') {
    c.globalAlpha = 0.075;
    for (const s in LINES) { c.beginPath(); line(s); c.stroke(); }
  } else {
    c.shadowBlur = h * 0.3;
    c.beginPath();
    if (DOTS.includes(ch)) {
      for (const y of ch === ':' ? [0.3, 0.72] : [1]) { const [x, yy] = at(ch === ':' ? 0.5 : 1.26, y); c.moveTo(x, yy); c.arc(x, yy, h * 0.055, 0, 7); }
      c.fill();
      if (ch === ',') { c.moveTo(...at(1.26, 1)); c.lineTo(...at(1.16, 1.12)); }
    } else for (const s of SEG[ch] || '') line(s);
    c.stroke();
    c.shadowBlur = 0; // the middle of the light is paler
    c.globalAlpha = 0.45;
    c.strokeStyle = '#fff';
    c.lineWidth *= 0.4;
    c.stroke();
  }
  const out = { g, m };
  tubes.set(key, out);
  return out;
}

/** A row of `n` tubes from x0 on, `pitch` apart. */
class Tubes {
  constructor(c, { x, w, color, slant, t }) { Object.assign(this, { c, x, w, color, slant, t }); }
  row(y, h, n) { const pitch = (this.w - 36) / n; return { y, h, n, pitch, w: Math.min(pitch * 0.6, h * 0.5) }; }
  dark(r) { for (let i = 0; i < r.n; i++) this.put(r, i, ' '); }
  put(r, i, ch) {
    const { g, m } = tube(ch, Math.round(r.w), r.h, this.slant, this.color);
    this.c.drawImage(g, Math.round(this.x + 18 + (i + 0.5) * r.pitch - r.w / 2 - (r.h * this.slant) / 2) - m, r.y - m);
  }
  /** Text into cells `from` .. `to` of a row. A dot or a comma shares the cell of the character before it. */
  say(r, str, align = 'center', from = 0, to = r.n, lit = 1) {
    const cells = [];
    for (const ch of clean(str)) if (DOTS.includes(ch) && cells.length) cells[cells.length - 1] += ch; else cells.push(ch);
    const n = to - from;
    const shown = cells.length > n ? roll(cells, n, this.t) : cells;
    const at = from + (align === 'left' ? 0 : align === 'right' ? n - shown.length : Math.floor((n - shown.length) / 2));
    this.c.globalAlpha = lit;
    shown.forEach((cell, i) => { for (const ch of cell) if (ch !== ' ') this.put(r, at + i, ch); });
    this.c.globalAlpha = 1;
  }
  /** A string in the middle, or [left, right]. */
  line(r, s) {
    if (!Array.isArray(s)) return this.say(r, s);
    this.say(r, s[0], 'left');
    this.say(r, s[1], 'right');
  }
}
/** What is too long for its place runs through it. */
const roll = (list, n, t) => { const long = [...list, ' ', ' ', ' ']; const at = Math.floor(t * 6) % long.length; return [...long.slice(at), ...long.slice(0, at)].slice(0, n); };

const segRows = (T, y) => [T.row(y + 14, 82, 16), T.row(y + 112, 82, 16), T.row(y + 210, SMALL, 24)];

const DIM = 0.45; // how bright the scores of those who are not at the table are
function drawSegments(c, o, win, env) {
  const T = new Tubes(c, { ...win, ...env });
  const [A, B, C] = segRows(T, win.y);
  if (o.kind !== 'play') { T.line(A, o.a); T.line(B, o.b); T.line(C, o.c || o.mine); return; }
  const n = o.scores.length;
  if (n === 1) {
    T.line(A, [o.time || o.ball, o.scores[0].off ? '' : o.scores[0].text]);
    T.line(B, o.msg || o.name || o.hint);
    T.line(C, o.goal || [o.mult, o.extra || o.high]);
    return;
  }
  o.scores.forEach((s, i) => { if (!s.off) T.say(i < 2 ? A : B, s.text, 'right', i % 2 ? 8 : 0, i % 2 ? 16 : 8, s.up || o.past ? 1 : DIM); });
  const turn = `${o.who}  ${o.ball}`;
  if (n === 2) {
    const [goal, count] = (o.goal || '').split('  ');
    T.line(B, o.msg || goal || o.hint);
    if (!o.past) T.line(C, goal ? [count || o.name, o.time] : [turn, o.extra ? 'AGAIN' : o.mult.slice(6)]);
  } else T.line(C, o.msg || (o.goal ? [o.goal, o.time.slice(5)] : o.hint || turn));
}

// ---- dot matrix -----------------------------------------------------------------------------------------------------
const DW = 128;
const DH = 32;
// 5 x 7 letters, a row a number, the leftmost dot the highest bit
const FONT = Object.fromEntries(Object.entries({
  A: '0e11111f111111', B: '1e11111e11111e', C: '0e11101010110e', D: '1e11111111111e', E: '1f10101e10101f', F: '1f10101e101010', G: '0e11101711110f',
  H: '1111111f111111', I: '0e04040404040e', J: '0702020202120c', K: '11121418141211', L: '1010101010101f', M: '111b1515111111', N: '11111915131111',
  O: '0e11111111110e', P: '1e11111e101010', Q: '0e11111115120d', R: '1e11111e141211', S: '0f10100e01011e', T: '1f040404040404', U: '1111111111110e',
  V: '11111111110a04', W: '1111111515150a', X: '11110a040a1111', Y: '11110a04040404', Z: '1f01020408101f', 0: '0e11111111110e', 1: '040c040404040e',
  2: '0e11010204081f', 3: '0e11010601110e', 4: '02060a121f0202', 5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e',
  9: '0e11110f01020c', ',': '000000000c0408', '.': '00000000000c0c', ':': '000c0c000c0c00', '!': '04040404040004', '-': '0000001f000000', '/': '00010204081000',
  "'": '0c040800000000', '?': '0e110102040004', '&': '0c12140815120d', '+': '0004041f040400', '>': '08040201020408', '<': '02040810080402', _: '0000000000001f',
  '(': '02040808080402', ')': '08040202020408', '%': '18190204081303', '*': '0004150e150400', '=': '00001f001f0000',
}).map(([ch, hex]) => [ch, hex.match(/../g).map((h) => parseInt(h, 16))]));

const letters = new Map();
/** The dots of a character, `sx` times as wide and `sy` times as high. Two by two its corners are rounded off (Scale2x). */
export function letter(ch, sx, sy) {
  const key = ch + sx + sy;
  if (letters.has(key)) return letters.get(key);
  const rows = FONT[ch] || FONT._.map(() => 0);
  let bit = (x, y) => (x >= 0 && x < 5 && y >= 0 && y < 7 ? (rows[y] >> (4 - x)) & 1 : 0);
  let x0 = 0;
  let w = 5;
  if (!/[0-9]/.test(ch)) { // letters are as wide as they need to be, digits stand still
    const used = rows.reduce((a, b) => a | b, 0);
    while (w > 1 && x0 < 4 && !((used >> (4 - x0)) & 1)) { x0++; w--; }
    while (w > 1 && !((used >> (5 - x0 - w)) & 1)) w--;
    if (ch === ' ') [x0, w] = [0, 3];
  }
  const g = { w: w * sx, h: 7 * sy, on: [] };
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const [i, j] = [x0 + Math.floor(x / sx), Math.floor(y / sy)];
      let v = bit(i, j);
      if (sx === 2 && sy === 2) {
        const [dx, dy] = [x % 2 ? 1 : -1, y % 2 ? 1 : -1];
        const [side, over] = [bit(i + dx, j), bit(i, j + dy)];
        if (side === over && side !== bit(i - dx, j) && over !== bit(i, j - dy)) v = side;
      }
      if (v) g.on.push([x, y]);
    }
  }
  letters.set(key, g);
  return g;
}

class Dots {
  constructor(t) { this.t = t; this.px = new Uint8ClampedArray(DW * DH); }
  set(x, y, v = 255) { if (x >= 0 && x < DW && y >= 0 && y < DH) this.px[y * DW + x] = v; }
  /** Text between x0 and x1, in the largest of `sizes` ([wide, high]) that fits. What never fits runs through. */
  say(str, y, { sizes = [[1, 1]], align = 'center', x0 = 0, x1 = DW, v = 255 } = {}) {
    let chars = [...clean(str)];
    const wide = ([sx, sy]) => sum(chars.map((ch) => letter(ch, sx, sy).w + sx)) - sx;
    const size = sizes.find((s) => wide(s) <= x1 - x0) || sizes.at(-1);
    if (wide(size) > x1 - x0) { chars = roll(chars, chars.length + 3, this.t); while (wide(size) > x1 - x0) chars.pop(); align = 'left'; }
    let x = align === 'left' ? x0 : align === 'right' ? x1 - wide(size) : x0 + Math.floor((x1 - x0 - wide(size)) / 2);
    for (const ch of chars) {
      const g = letter(ch, ...size);
      for (const [i, j] of g.on) this.set(x + i, y + j, v);
      x += g.w + size[0];
    }
  }
  line(s, y, opts) {
    if (!Array.isArray(s)) return this.say(s, y, opts);
    this.say(s[0], y, { ...opts, align: 'left' });
    this.say(s[1], y, { ...opts, align: 'right' });
  }
  /** A picture in shades of light, `size` dots square. */
  picture(img, size) {
    const g = canvas(size, size).getContext('2d', { willReadFrequently: true });
    g.fillRect(0, 0, size, size);
    cover(g, img, 0, 0, size, size);
    const { data } = g.getImageData(0, 0, size, size);
    const lum = Array.from({ length: size * size }, (_, i) => 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]);
    const top = Math.max(60, ...lum);
    lum.forEach((l, i) => this.set(i % size, Math.floor(i / size), 255 * (l / top) ** 1.4));
  }
}

const TALL = [[2, 2], [1, 2]];
function drawDots(c, o, win, { color, t, getImage }) {
  const D = new Dots(t);
  const img = o.image && getImage?.(o.image);
  if (o.kind === 'match') {
    // a ball hops along ten pockets and drops into the one that wins
    const pocket = (i) => 1 + Math.round(i * 12.7);
    for (let i = 0; i < 10; i++) D.say(String(i * 10).padStart(2, '0'), 25, { x0: pocket(i), x1: pocket(i) + 11, v: o.n === i * 10 ? 255 : i % 2 ? 50 : 110 });
    D.say(o.c || o.a[0], 0, { sizes: TALL });
    if (o.run === 1) D.say(o.b, 16);
    else {
      const hop = Math.round(Math.abs(Math.sin(o.run * 40)) * 6 * (1 - o.run));
      for (let i = 0; i < 16; i++) if ((i % 4) % 3 || (i >> 2) % 3) D.set(pocket(o.n / 10) + 4 + (i % 4), 20 - hop + (i >> 2));
    }
  } else if (o.kind === 'text') {
    if (Array.isArray(o.a)) { // the high-score table
      D.say(o.c, 0, { v: 175 });
      D.line(o.a, 11);
      D.line(o.b, 22);
    } else {
      D.say(o.a, o.c ? 0 : 1, { sizes: TALL });
      D.say(o.b, o.c ? 16 : 17, { sizes: o.c ? [[1, 1]] : TALL });
      D.say(o.c, 25, { v: 175 });
    }
  } else if (o.scores.length === 1) {
    const x0 = img ? DH + 3 : 0;
    if (img) D.picture(img, DH);
    if (!o.scores[0].off) D.say(o.scores[0].text, 0, { sizes: TALL, x0 });
    const [goal, n = ''] = (o.goal || '').split('  ');
    D.say(o.msg || goal || o.hint || o.mult, 16, { x0 });
    if (!o.past) D.line(goal ? [n, o.time] : [o.ball, o.extra || o.high], 25, { x0, v: 175 });
  } else {
    // everybody's score in a corner, that of the player at the table larger
    const up = o.past ? -1 : o.scores.findIndex((s) => s.up);
    const top = [0, up >= 0 && up < 2 ? 16 : 8];
    o.scores.forEach((s, i) => {
      if (s.off) return;
      const beside = up >= 0 && up !== i && up >> 1 === i >> 1; // next to the large one: on the same line as its feet
      D.say(s.text, top[i >> 1] + (beside ? 7 : 0), { sizes: i === up ? [[1, 2]] : [[1, 1]], align: i % 2 ? 'right' : 'left', v: i === up || o.past ? 255 : 110 });
    });
    const turn = `${o.who}  ${o.ball}`;
    if (o.scores.length === 2) {
      const [goal, n] = (o.goal || '').split('  ');
      D.say(o.msg || goal || o.hint, 16);
      if (!o.past) D.line(goal ? [n || o.name, o.time] : [turn, o.extra ? 'AGAIN' : ''], 25, { v: 175 });
    } else D.line(o.msg || (o.goal ? [o.goal, o.time.slice(5)] : o.hint || turn), 25);
  }
  paintDots(c, D.px, win, color);
}

let small = null;
let grid = null;
const PX = 7; // canvas pixels a dot is wide and high: seen from above they come out round
const PY = 8;
function paintDots(c, px, win, color) {
  small ||= canvas(DW, DH);
  const s = small.getContext('2d', { willReadFrequently: true });
  const img = s.createImageData(DW, DH);
  s.fillStyle = color;
  s.fillRect(0, 0, 1, 1);
  const [r, g, b] = s.getImageData(0, 0, 1, 1).data;
  for (let i = 0; i < px.length; i++) {
    const v = 0.03 + 0.97 * (px[i] / 255);
    const hot = 0.25 * Math.max(0, v - 0.6);
    img.data[i * 4] = r * v + 255 * hot;
    img.data[i * 4 + 1] = g * v + 255 * hot;
    img.data[i * 4 + 2] = b * v + 255 * hot;
    img.data[i * 4 + 3] = 255;
  }
  s.putImageData(img, 0, 0);
  if (!grid) {
    grid = canvas(PX, PY);
    const m = grid.getContext('2d');
    m.fillRect(0, 0, PX, PY);
    m.globalCompositeOperation = 'destination-out';
    m.beginPath();
    m.ellipse(PX / 2, PY / 2, PX * 0.46, PY * 0.46, 0, 0, 7);
    m.fill();
  }
  const [w, h] = [DW * PX, DH * PY];
  c.save();
  c.translate(win.x + (win.w - w) / 2, win.y + (win.h - h) / 2);
  c.imageSmoothingEnabled = false;
  c.drawImage(small, 0, 0, w, h);
  c.fillStyle = c.createPattern(grid, 'repeat');
  c.fillRect(0, 0, w, h);
  c.imageSmoothingEnabled = true; // the light around the dots
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.4;
  c.drawImage(small, 0, 0, w, h);
  c.restore();
}

// ---- painted letters and score reels ------------------------------------------------------------------------------
const caps = new Map();
/** The size of a font whose capitals are 1 pixel high. */
function capSize(c, face) {
  if (!caps.has(face)) {
    c.font = face.replace('SIZE', '100px');
    caps.set(face, 100 / (c.measureText('H').actualBoundingBoxAscent || 72));
  }
  return caps.get(face);
}
const WIDE = 0.74; // seen from above, letters this wide look right
const NARROW = 0.5;
/** Text with capitals `h` high, their feet at y + h. Where `w` is short it gets narrower, then lower. */
function paint(c, str, x, y, h, { align = 'center', color, face, w, lit = 1, glow = 0.25 }) {
  const s = clean(str);
  if (!s) return;
  c.save();
  c.font = face.replace('SIZE', `${h * capSize(c, face)}px`);
  const k = Math.min(WIDE, w / c.measureText(s).width);
  const low = Math.max(Math.min(1, k / NARROW), Math.min(1, SMALL / h));
  c.translate(x, y + h - (h * (1 - low)) / 2);
  c.scale(k, low);
  c.textAlign = align;
  c.fillStyle = c.shadowColor = color;
  c.globalAlpha = lit;
  if (glow && lit > 0.3) c.shadowBlur = h * glow;
  c.fillText(s, 0, 0);
  c.restore();
}
/** Two texts at the ends of a line, which share it as they need it. */
function paintPair(c, [a, b], x, y, h, { w, ...opts }) {
  c.font = opts.face.replace('SIZE', '100px');
  const [la, lb] = [a, b].map((s) => c.measureText(clean(s)).width);
  const room = w - 40;
  paint(c, a, x, y, h, { ...opts, w: (room * la) / (la + lb || 1), align: 'left' });
  paint(c, b, x + w, y, h, { ...opts, w: (room * lb) / (la + lb || 1), align: 'right' });
}

const drums = new Map();
/** The digits 0 to 9 and 0 again, printed under each other on ivory paper. */
function drum(w, h, face) {
  const key = [w, h, face].join();
  if (!drums.has(key)) {
    const g = canvas(w, h * 11);
    const c = g.getContext('2d');
    c.fillStyle = '#f4efdf';
    c.fillRect(0, 0, w, h * 11);
    for (let i = 0; i < 11; i++) paint(c, String(i % 10), w / 2, (i + 0.15) * h, h * 0.7, { color: '#17130e', face, w: w * 0.9, glow: 0 });
    drums.set(key, g);
  }
  return drums.get(key);
}
/** One player's drums. `at`: where each of them has got to, as a digit. */
function drawReels(c, at, x, y, h, w, face, lit) {
  const one = Math.round(Math.min(h * 0.62, w / at.length - 6));
  const g = drum(one, h, face);
  const all = at.length * (one + 6) - 6;
  let left = Math.round(x - all / 2);
  const shade = c.createLinearGradient(0, y, 0, y + h);
  for (const [stop, a] of [[0, 0.72], [0.22, 0.08], [0.45, 0], [0.75, 0.08], [1, 0.72]]) shade.addColorStop(stop, `rgba(12,8,4,${a})`);
  c.fillStyle = '#050403';
  c.fillRect(left - 5, y - 5, all + 10, h + 10);
  for (const p of at) {
    c.drawImage(g, 0, (p % 10) * h, one, h, left, y, one, h);
    c.fillStyle = shade;
    c.fillRect(left, y, one, h);
    c.fillStyle = `rgba(4,4,6,${1 - lit})`; // the lamps behind the players who are not at the table are off
    c.fillRect(left, y, one, h);
    left += one + 6;
  }
}
const digits = (text) => text.replace(/\D/g, '').padStart(7, '0').split('').map(Number);

function drawPainted(c, o, win, { type, color, accent, face, reels }) {
  const [x, y, w, h] = [win.x + 24, win.y + 14, win.w - 48, win.h - 28];
  const foot = Math.round(Math.max(SMALL, h * 0.17));
  const low = y + h - foot; // the small line at the bottom
  const say = (s, top, size, opts) => (Array.isArray(s) ? paintPair(c, s, x, top, size, { color, face, w, ...opts }) : paint(c, s, x + w / 2, top, size, { color, face, w, ...opts }));
  if (o.kind !== 'play') {
    const large = Math.round((low - y) * 0.38);
    const gap = Math.round((low - y) * 0.13); // commas hang into it
    if (o.kind === 'match') { // ten numbers on the glass: the light runs along them and stays on one
      for (let i = 0; i < 10; i++) paint(c, String(i * 10).padStart(2, '0'), x + ((i + 0.5) * w) / 10, y + (large - foot) / 2, foot, { color, face, w: w / 11, lit: o.n === i * 10 ? 1 : 0.2 });
    } else say(o.a, y, large);
    say(o.b, y + large + gap, large, { color: Array.isArray(o.a) ? color : accent });
    say(o.c || o.mine || (o.kind === 'match' ? 'MATCH' : ''), low, foot);
    return;
  }
  const n = o.scores.length;
  const turn = `${o.who}  ${o.ball}`;
  const crowd = n > 2; // four scores need the room of the top line
  if (!crowd && !o.past) say([o.goal ? o.time : n > 1 ? turn : o.ball, o.extra || o.mult || o.high], y, foot);
  const air = Math.round(h * 0.07);
  const from = crowd ? y : y + foot + air;
  const rows = crowd ? 2 : 1;
  const one = Math.round((low - from) / rows - air);
  o.scores.forEach((s, i) => {
    const mid = n === 1 ? x + w / 2 : x + (w * (1 + 2 * (i % 2))) / 4;
    const top = from + (i >> 1) * (one + air);
    const lit = o.past || (s.up && !s.off) ? 1 : DIM;
    if (type === 'reels') drawReels(c, reels?.[i] || digits(s.text), mid, top, one, n === 1 ? w : w / 2 - 14, face, lit);
    else if (!s.off) paint(c, s.text, mid, top, one * 0.86, { color, face, w: n === 1 ? w * 0.8 : w / 2 - 50, lit });
  });
  const [goal, count] = (o.goal || '').split('  ');
  say(o.msg || (goal ? (crowd ? [goal, o.time] : [goal, count || '']) : o.hint || (crowd ? turn : '')), low, foot, { color: accent });
}

// ---- the glass --------------------------------------------------------------------------------------------------------
function cover(c, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  c.drawImage(img, (iw - w / s) / 2, (ih - h / s) / 2, w / s, h / s, x, y, w, h);
}

let glasses = new WeakMap();
/** Everything that never changes: the picture or the name, the frame of the display and its dark tubes. */
function glass(W, H, skin, art, win, env) {
  const kept = glasses.get(skin);
  if (kept?.art === art) return kept.g;
  const { bg, frame, panel, title } = skin.backbox || {};
  const g = canvas(W, H);
  const c = g.getContext('2d');
  c.fillStyle = bg || '#101018';
  c.fillRect(0, 0, W, H);
  if (art) cover(c, art, 0, 0, W, H);
  else {
    const sheen = c.createLinearGradient(0, 0, 0, H);
    sheen.addColorStop(0, 'rgba(255,255,255,0.1)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sheen;
    c.fillRect(0, 0, W, H);
    paint(c, title || skin.name, W / 2, 58, 112, { color: env.color, face: env.face, w: W - 90 });
  }
  c.fillStyle = env.type === 'reels' ? panel || 'rgba(8,10,20,0.88)' : '#050506';
  c.strokeStyle = frame || env.accent;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(win.x, win.y, win.w, win.h, 14);
  c.fill();
  c.stroke();
  if (env.type === 'alpha' || env.type === 'led') { const T = new Tubes(c, { ...win, ...env }); for (const r of segRows(T, win.y)) T.dark(r); }
  glasses.set(skin, { art, g });
  return g;
}

/**
 * Paint the whole glass. `say`: what page() returned, if the caller already knows. `reels`: where the drums of each player are.
 */
export function drawBackbox(c, W, H, { skin, game, t, getImage, say = page(game, t), reels = null }) {
  const bb = skin.backbox || {};
  const P = skin.palette;
  const type = bb.display?.type || 'plain';
  const art = bb.image || (bb.art && getImage?.(bb.art)) || null;
  const win = art ? { x: 30, y: 352, w: W - 60, h: 278 } : { x: 40, y: 212, w: W - 80, h: 408 }; // the player sees the lowest 25 pixels of the glass behind the arch of the table
  const env = { type, t, getImage, reels, color: bb.display?.color || bb.fg || P.accent, accent: P.accent2, slant: type === 'alpha' ? 0.1 : 0, face: `${type === 'reels' ? 900 : 800} SIZE ${bb.font || 'system-ui, sans-serif'}` };
  c.drawImage(glass(W, H, skin, art, win, env), 0, 0);
  const pic = type !== 'dmd' && say.image && getImage?.(say.image);
  if (pic) { // the chapter's picture lights up in a frame of its own, clear of the machine's name
    const s = 142;
    const [x, y] = [W - s - 40, win.y - s - 22];
    c.fillStyle = '#000';
    c.strokeStyle = env.color;
    c.lineWidth = 5;
    c.fillRect(x, y, s, s);
    cover(c, pic, x, y, s, s);
    c.strokeRect(x, y, s, s);
  }
  if (type === 'dmd') drawDots(c, say, win, env);
  else if (type === 'alpha' || type === 'led') drawSegments(c, say, win, env);
  else drawPainted(c, say, win, env);
  if (say.left != null && say.goal) { // the time left for the chapter
    c.fillStyle = env.color;
    c.globalAlpha = 0.25;
    c.fillRect(win.x + 20, win.y + win.h - 9, win.w - 40, 6);
    c.globalAlpha = 1;
    c.fillRect(win.x + 20, win.y + win.h - 9, (win.w - 40) * Math.max(0, Math.min(1, say.left)), 6);
  }
}

/** Forget what was painted ahead of time, so that it is painted again: the canvases went blank with the graphics card. */
export function forgetPaint() {
  tubes.clear();
  drums.clear();
  small = grid = null;
  glasses = new WeakMap();
}

/** The display of the table being played: it follows the game, and is painted only when something on it has changed. */
export class Scoreboard {
  constructor(game) {
    this.game = game;
    this.match = null; // the number the machine drew: { n, won, t }
    this.at = -1; // when it was last looked at
    this.reels = []; // where each player's drums have got to
    this.say = null; // what page() returned last
  }
  on(e, t) {
    if (e.event === 'match') this.match = { n: e.n, won: e.won, t };
    else if (e.event === 'game:start') this.match = null;
  }
  /** Decide what to show. Returns a key that changes when the picture does, or null when it is too early to look again. */
  look(t, { skin, calm, bbKey, hand }) {
    if (bbKey && t - this.at < 1 / 31) return null; // a new glass is blank, and has to be painted even while the game holds still
    const dt = Math.min(0.1, t - this.at);
    this.at = t;
    this.say = page(this.game, t, { match: this.match, calm, hand });
    const key = skin.id + JSON.stringify(this.say);
    return skin.backbox?.display?.type === 'reels' ? key + this.turn(dt) : key;
  }
  /** The drums only turn forwards, each at its own pace, until they show the score. */
  turn(dt) {
    const { players, up, state } = this.game;
    this.reels = players.map((p, i) => {
      const goal = digits(String(i === up ? state.score : p.score));
      const old = this.reels[i]?.length === goal.length ? this.reels[i] : goal.map(() => 0);
      return goal.map((d, k) => { const way = (d - old[k] + 10) % 10; return way < 0.01 ? d : (old[k] + Math.min(way, dt * 13)) % 10; });
    });
    return this.reels.flat().map((p) => p.toFixed(2)).join();
  }
  /** The glass is 1024 x 660, whatever the canvas has: a smaller one shows the same picture on fewer pixels. */
  draw(canvas, t, { skin, getImage }) {
    const c = canvas.getContext('2d');
    const k = canvas.width / 1024;
    c.setTransform(k, 0, 0, k, 0, 0);
    drawBackbox(c, 1024, 660, { skin, game: this.game, t, getImage, say: this.say, reels: this.reels });
  }
}
