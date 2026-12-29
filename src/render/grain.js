// What surfaces look like, worked out pixel by pixel: grain, noise, the heights and colours of every finish, and the slopes a
// light sees on them. Only sums are in here, no page and no graphics card, because a table needs millions of such pixels: while
// it is built, workers make them beside it (see crew.js). Whoever makes them, the same numbers come out.
export const TILE = 10; // cm per UV unit

const TAU = Math.PI * 2;
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (i, n) => ((i % n) + n) % n;

function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Making a picture asks for the same random values a few hundred thousand times, so they are worked out once per net:
// `slots` finds a net fast, `nets` has them all.
const nets = new Map();
const slots = new Array(2048);
function net(px, py, s, make) {
  const at = (px * 131 + py * 31 + s * 7) & 2047;
  const N = slots[at];
  if (N !== undefined && N.px === px && N.py === py && N.s === s && N.make === make) return N;
  const key = [px, py, s, make.name].join();
  if (!nets.has(key)) nets.set(key, make(px, py, s));
  return (slots[at] = nets.get(key));
}
const corners = (px, py, s) => {
  const v = new Float32Array(px * py);
  for (let y = 0; y < py; y++) for (let x = 0; x < px; x++) v[y * px + x] = hash(x, y, s);
  return { px, py, s, make: corners, v, row: new Float32Array(px), y: NaN, next: NaN }; // row: the values along height y
};
// tileable value noise: lattice of period (px, py)
function vnoise(x, y, px, py, s) {
  const N = net(px, py, s, corners);
  const xi = Math.floor(x);
  const fx = x - xi;
  const u = fx * fx * (3 - 2 * fx);
  const X0 = xi >= 0 && xi < px ? xi : wrap(xi, px);
  const X1 = X0 + 1 === px ? 0 : X0 + 1;
  const { row } = N;
  if (y !== N.y) {
    const yi = Math.floor(y);
    const fy = y - yi;
    const v = fy * fy * (3 - 2 * fy);
    const Y0 = wrap(yi, py) * px;
    const Y1 = wrap(yi + 1, py) * px;
    const c = N.v;
    if (y !== N.next) { // the first point at this height
      N.next = y;
      const a = c[Y0 + X0];
      const b = c[Y0 + X1];
      const d = c[Y1 + X0];
      return a + (b - a) * u + (d - a) * v + (a - b - d + c[Y1 + X1]) * u * v;
    }
    for (let i = 0; i < px; i++) row[i] = c[Y0 + i] + (c[Y1 + i] - c[Y0 + i]) * v; // the second: more will follow
    N.y = y;
  }
  return row[X0] + (row[X1] - row[X0]) * u;
}
/** Tileable noise with `oct` layers of ever finer detail, starting at fx × fy lumps per square. */
function fbm(u, v, fx, fy, oct, s) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < oct; o++) {
    const px = fx << o;
    const py = fy << o;
    sum += amp * vnoise(u * px, v * py, px, py, s + o * 17);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Smooth 3-D noise, 0..1, one lump per unit. Does not tile. */
export function noise3(x, y, z, s = 1) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const ramp = (t) => t * t * (3 - 2 * t);
  const u = ramp(x - xi);
  const v = ramp(y - yi);
  const w = ramp(z - zi);
  const floor = (c) => {
    const k = s + (zi + c) * 131;
    const a = hash(xi, yi, k);
    const b = hash(xi, yi + 1, k);
    const near = a + (hash(xi + 1, yi, k) - a) * u;
    return near + (b + (hash(xi + 1, yi + 1, k) - b) * u - near) * v;
  };
  const low = floor(0);
  return low + (floor(1) - low) * w;
}

// irregular cells: C.mid = distance to the nearest cell's middle, C.edge = to its border (in cells), C.id = a random 0..1
const C = { mid: 0, edge: 0, id: 0 };
// where the middle of each cell is, with a border of 2 cells from the other side all around
const middles = (px, py, s) => {
  const at = new Float32Array((px + 4) * (py + 4) * 2);
  for (let y = 0; y < py + 4; y++) for (let x = 0; x < px + 4; x++) for (const k of [0, 1]) at[(y * (px + 4) + x) * 2 + k] = hash(wrap(x - 2, px), wrap(y - 2, py), s + k * 5) - 0.5;
  return { px, py, s, make: middles, at };
};
function cells(u, v, px, py, s, jit = 0.85, edges = true) {
  const { at } = net(px, py, s, middles);
  const x = u * px;
  const y = v * py;
  const X = wrap(Math.floor(x), px);
  const Y = wrap(Math.floor(y), py);
  const fx = x - Math.floor(x) - 0.5;
  const fy = y - Math.floor(y) - 0.5;
  const wide = px + 4;
  let best = 99;
  let bx = 0;
  let by = 0;
  let bi = 0;
  let bj = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const k = ((Y + 2 + j) * wide + X + 2 + i) * 2;
      const dx = i + jit * at[k] - fx;
      const dy = j + jit * at[k + 1] - fy;
      const d = dx * dx + dy * dy;
      if (d < best) { best = d; bx = dx; by = dy; bi = i; bj = j; }
    }
  }
  C.mid = Math.sqrt(best);
  C.id = hash(wrap(X + bi, px), wrap(Y + bj, py), s + 9);
  if (!edges) return C;
  let edge = 9;
  for (let j = Math.max(-2, bj - 1); j <= Math.min(2, bj + 1); j++) {
    for (let i = Math.max(-2, bi - 1); i <= Math.min(2, bi + 1); i++) {
      if (i === bi && j === bj) continue;
      const k = ((Y + 2 + j) * wide + X + 2 + i) * 2;
      const dx = i + jit * at[k] - fx;
      const dy = j + jit * at[k + 1] - fy;
      const ex = dx - bx;
      const ey = dy - by;
      edge = Math.min(edge, ((dx + bx) * ex + (dy + by) * ey) / (2 * Math.sqrt(ex * ex + ey * ey) || 1));
    }
  }
  C.edge = edge;
  return C;
}

// one round pit in every cell: where in it (x, y) and how wide (r), with a border of 1 cell from the other side
const pits = (n, m, s) => {
  const at = new Float32Array((n + 2) * (m + 2) * 3);
  for (let y = 0; y < m + 2; y++) {
    for (let x = 0; x < n + 2; x++) {
      const [X, Y] = [wrap(x - 1, n), wrap(y - 1, m)];
      at.set([0.2 + 0.6 * hash(X, Y, s + 1), 0.2 + 0.6 * hash(X, Y, s + 2), 0.13 + 0.3 * hash(X, Y, s) ** 2], (y * (n + 2) + x) * 3);
    }
  }
  return { px: n, py: m, s, make: pits, at };
};

// dressed stones of mixed sizes, laid in pairs of rows: B.edge = distance to the joint in row heights, B.id = random 0..1
const B = { edge: 0, id: 0 };
function blocks(u, v, cols, rows, s) {
  // hand-cut: the joints wander
  const uu = u + (fbm(u, v, 5, 5, 2, s + 3) - 0.5) * 0.045;
  const vv = v + (fbm(u, v, 5, 5, 2, s + 8) - 0.5) * 0.045;
  const pairs = rows / 2;
  const m = wrap(Math.floor(vv * pairs), pairs);
  const y = (vv * pairs - Math.floor(vv * pairs)) * 2;
  const x = uu * cols + hash(m, 1, s) * 0.9;
  const joint = (i) => i + 0.6 * (hash(wrap(i, cols), m, s + 1) - 0.5);
  let i = Math.floor(x);
  if (x < joint(i)) i--;
  else if (x >= joint(i + 1)) i++;
  const c = wrap(i, cols);
  let x0 = joint(i);
  let x1 = joint(i + 1);
  let y0 = 0;
  let y1 = 2;
  let id = hash(c, m, s + 2);
  if (hash(c, m, s + 4) > 0.3) { // two courses instead of one big stone, and sometimes one of them in two
    const cut = 1 + 0.5 * (hash(c, m, s + 5) - 0.5);
    const top = y > cut;
    if (top) y0 = cut;
    else y1 = cut;
    id = hash(c * 2 + (top ? 1 : 0), m, s + 6);
    if (hash(c * 2 + (top ? 1 : 0), m, s + 7) > 0.62) {
      const mid = mix(x0, x1, 0.35 + 0.3 * id);
      if (x > mid) { x0 = mid; id = 1 - id; } else x1 = mid;
    }
  }
  const wide = rows / cols; // row heights per column
  const hx = ((x1 - x0) / 2) * wide;
  const hy = (y1 - y0) / 2;
  const round = 0.3;
  const qx = Math.abs((x - (x0 + x1) / 2) * wide) - hx + round;
  const qy = Math.abs(y - (y0 + y1) / 2) - hy + round;
  B.edge = round - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
  B.id = id;
  return B;
}

// at(u, v) → [height, colour, roughness], each 0..1, at one spot of the square. Colour and roughness multiply the skin's.
// cm: the size of the square. deep: cm between its lowest and highest point.
const FINISH = {
  // ---- what tables are made of. The grain runs along u.
  wood: { cm: 24, deep: 0.02, at(u, v) {
    const ring = 0.5 + 0.5 * Math.sin((v * 7 + fbm(u, v, 1, 4, 3, 3) * 3) * TAU);
    const fibre = fbm(u, v, 5, 170, 2, 9);
    const pore = vnoise(u * 36, v * 240, 36, 240, 21) ** 5;
    return [sat(0.3 + 0.5 * fibre + 0.2 * ring - 0.7 * pore), (1 - 0.34 * ring ** 3) * (0.78 + 0.22 * fibre) * (1 - 0.5 * pore), 0.62 + 0.38 * (0.5 * fibre + 0.5 * pore)];
  } },
  planks: { cm: 12, deep: 0.09, at(u, v) {
    const n = 5;
    const row = wrap(Math.floor(v * n), n);
    const y = v * n - Math.floor(v * n);
    const x = (u + hash(row, 0, 5)) % 1;
    const end = Math.abs(((x * 2) % 1) - 0.5) * 2; // boards end twice per square
    const gap = Math.min(ease(0, 0.07, Math.min(y, 1 - y)), ease(0, 0.03, 1 - end));
    const nail = ease(0.05, 0.035, Math.hypot((0.9 - end) * 1.2, Math.min(Math.abs(y - 0.25), Math.abs(y - 0.75))));
    const fibre = fbm(x + hash(row, 1, 5), v, 4, 90, 3, 9 + row);
    const tone = 0.72 + 0.28 * hash(row, Math.floor(x * 2), 6);
    return [sat(gap * (0.7 + 0.3 * fibre) - 0.3 * nail), (0.3 + 0.7 * gap) * tone * (0.7 + 0.3 * fibre) * (1 - 0.6 * nail), 1 - 0.3 * gap * fibre];
  } },
  brushed: { cm: 6, deep: 0.004, at(u, v) {
    const streak = fbm(u, v, 2, 150, 2, 5);
    const fine = vnoise(u * 5, v * 290, 5, 290, 13);
    return [0.55 * streak + 0.45 * fine, 0.92 + 0.08 * streak, 0.55 + 0.45 * fine];
  } },
  chrome: { cm: 12, deep: 0.0015, at(u, v) {
    const smear = fbm(u, v, 5, 5, 4, 51);
    const scratch = ease(0.93, 1, vnoise(u * 9, v * 260, 9, 260, 53));
    return [smear * 0.6 + 0.4 * (1 - scratch), 0.97 + 0.03 * smear, 0.6 + 0.4 * sat(smear * 0.8 + scratch)];
  } },
  plastic: { cm: 5, deep: 0.004, at(u, v) {
    const peel = fbm(u, v, 14, 14, 3, 7);
    return [peel, 0.97 + 0.03 * peel, 0.75 + 0.25 * peel];
  } },
  rubber: { cm: 4, deep: 0.012, at(u, v) {
    const g = vnoise(u * 110, v * 110, 110, 110, 31);
    const g2 = fbm(u, v, 24, 24, 3, 33);
    return [0.55 * g + 0.45 * g2, 0.88 + 0.12 * g2, 0.85 + 0.15 * g];
  } },
  playfield: { cm: 26, deep: 0.02, at(u, v) {
    const scuff = fbm(u, v, 6, 10, 4, 41);
    const grain = vnoise(u * 220, v * 240, 220, 240, 43);
    return [0.4 * scuff + 0.6 * grain, 1, 0.65 + 0.18 * scuff + 0.17 * grain];
  } },
  // ---- worked metal
  cast: { cm: 6, deep: 0.03, at(u, v) {
    const lump = fbm(u, v, 10, 10, 4, 61);
    const { mid, id } = cells(u, v, 22, 22, 63, 0.9, false);
    const pit = id > 0.55 ? ease(0.12 + 0.2 * (id - 0.55), 0.04, mid) : 0;
    return [sat(lump - 0.5 * pit), 0.8 + 0.2 * lump - 0.25 * pit, 0.8 + 0.2 * lump];
  } },
  hammered: { cm: 6, deep: 0.05, at(u, v) {
    const { mid, id } = cells(u, v, 9, 9, 71, 0.85, false);
    const h = sat(mid * mid * 1.7);
    return [h, 0.88 + 0.12 * h, 0.7 + 0.3 * id];
  } },
  tread: { cm: 6, deep: 0.07, at(u, v) {
    const n = 6;
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const x = u * n - i - 0.5;
    const y = v * n - j - 0.5;
    const s = (i + j) & 1 ? 1 : -1;
    const a = (x + s * y) * 0.707;
    const b = (x - s * y) * 0.707;
    const h = ease(1, 0.55, Math.hypot(a / 0.46, b / 0.15));
    return [sat(h + 0.06 * fbm(u, v, 40, 40, 2, 73)), 0.8 + 0.2 * h, 1 - 0.35 * h];
  } },
  knurl: { cm: 2, deep: 0.05, at(u, v) {
    const a = Math.abs((((u + v) * 9) % 1) - 0.5) * 2;
    const b = Math.abs((((u - v + 1) * 9) % 1) - 0.5) * 2;
    const h = Math.min(ease(0, 0.6, a), ease(0, 0.6, b));
    return [h, 0.65 + 0.35 * h, 1 - 0.3 * h];
  } },
  ribbed: { cm: 4, deep: 0.1, at(u, v) {
    const h = Math.sqrt(Math.abs(Math.sin(v * 8 * Math.PI)));
    return [h, 0.65 + 0.35 * h, 1 - 0.2 * h];
  } },
  quilt: { cm: 6, deep: 0.16, at(u, v) { // the padded stainless steel behind a diner's counter
    const a = Math.abs(Math.sin((u + v) * 3 * Math.PI));
    const b = Math.abs(Math.sin((u - v) * 3 * Math.PI));
    const puff = Math.sqrt(a * b);
    return [puff, 0.7 + 0.3 * ease(0, 0.4, puff), 0.8 + 0.2 * (1 - puff)];
  } },
  // ---- what the little worlds on them are made of
  stone: { cm: 7, deep: 0.22, at(u, v) {
    const { edge, id } = blocks(u, v, 4, 8, 81);
    const up = ease(0, 0.24, edge);
    const rough = fbm(u, v, 14, 14, 4, 83);
    const chip = Math.abs(fbm(u, v, 6, 6, 3, 85) * 2 - 1); // a ridge line now and then, like a split face
    const h = up * (0.62 + 0.2 * id + 0.24 * (rough - 0.5) - 0.12 * ease(0.08, 0, chip));
    return [sat(h), (0.38 + 0.62 * up) * (0.74 + 0.26 * id) * (0.78 + 0.22 * rough), 0.9 + 0.1 * rough];
  } },
  brick: { cm: 5, deep: 0.12, at(u, v) {
    const rows = 10;
    const j = Math.floor(v * rows);
    const x = u * 5 + (j & 1) * 0.5;
    const i = Math.floor(x);
    const fx = x - i;
    const fy = v * rows - j;
    const id = hash(wrap(i, 5), wrap(j, rows), 91);
    const up = ease(0.02, 0.14, Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy)) + 0.05 * (fbm(u, v, 30, 30, 2, 95) - 0.5));
    const rough = fbm(u, v, 24, 24, 3, 93);
    return [sat(up * (0.72 + 0.16 * id + 0.2 * (rough - 0.5))), (0.5 + 0.5 * up) * (0.7 + 0.3 * id) * (0.85 + 0.15 * rough), 0.9 + 0.1 * rough];
  } },
  shingle: { cm: 6, deep: 0.12, at(u, v) { // round-ended roof tiles, or fish scales: each row lies over the one below it
    const rows = 8;
    const n = 7;
    const y = v * rows;
    const j = Math.floor(y);
    const R = 0.56;
    const tile = (row) => {
      const x = u * n + (row & 1) * 0.5;
      const dx = (x - Math.floor(x) - 0.5) * 1.12;
      const from = y - row; // above the middle of the tile's round end
      const in_ = from < 0 ? R - Math.hypot(dx, from) : R - Math.abs(dx);
      return in_ <= 0 ? null : [ease(0, 0.07, in_) * (1 - 0.55 * ((from + R) / (1 + R))), hash(wrap(Math.floor(x), n), wrap(row, rows), 101)];
    };
    const [h, id] = tile(j + 1) || tile(j) || [0, 0.5];
    const rough = fbm(u, v, 20, 40, 3, 103);
    return [sat(h + 0.05 * rough), (0.35 + 0.65 * ease(0, 0.5, h)) * (0.75 + 0.25 * id), 0.85 + 0.15 * rough];
  } },
  crater: { cm: 14, deep: 0.4, at(u, v) {
    let h = 0.5 + 0.25 * (fbm(u, v, 4, 4, 5, 111) - 0.5);
    let shade = 1;
    for (const [n, depth, s] of [[3, 0.26, 113], [6, 0.15, 115], [13, 0.07, 117]]) {
      const x = u * n;
      const y = v * n;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const { at } = net(n, n, s, pits);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const k = ((yi + j) * (n + 2) + xi + i) * 3;
          const r = at[k + 2];
          const dx = xi + i - 1 + at[k] - x;
          const dy = yi + j - 1 + at[k + 1] - y;
          const far = dx * dx + dy * dy;
          if (far > 4 * r * r) continue;
          const q = Math.sqrt(far) / r;
          if (q < 1) { h += (q * q - 1) * depth * (0.4 + r); shade *= 1 - 0.28 * ease(1, 0.3, q); }
          h += depth * (0.4 + r) * 0.4 * Math.exp(-(((q - 1.02) / 0.2) ** 2));
        }
      }
    }
    return [sat(h), shade * (0.85 + 0.15 * fbm(u, v, 20, 20, 3, 119)), 1];
  } },
  ice: { cm: 14, deep: 0.05, at(u, v) {
    const soft = fbm(u, v, 5, 5, 3, 121);
    const crack = ease(0.035, 0, cells(u + 0.03 * soft, v, 5, 5, 123, 0.95).edge) * ease(0.35, 0.65, fbm(u, v, 3, 3, 2, 125));
    const frost = fbm(u, v, 30, 30, 3, 127);
    return [sat(0.5 + 0.4 * (soft - 0.5) - 0.4 * crack), 0.88 + 0.12 * soft, 0.35 + 0.65 * sat(frost * 0.7 + crack)];
  } },
  fur: { cm: 5, deep: 0.05, at(u, v) { // strands run along v
    const lay = fbm(u, v, 6, 5, 2, 131) * 0.12;
    const strand = fbm(u + lay, v, 130, 9, 2, 133);
    const tuft = fbm(u + lay, v, 22, 6, 2, 135);
    return [0.6 * strand + 0.4 * tuft, 0.62 + 0.38 * (0.6 * strand + 0.4 * tuft), 1];
  } },
  bark: { cm: 8, deep: 0.16, at(u, v) { // furrows run along v
    const lay = fbm(u, v, 4, 4, 3, 141) * 0.16;
    const furrow = Math.abs(fbm(u + lay, v, 9, 2, 3, 143) * 2 - 1);
    const h = ease(0, 0.4, furrow) * (0.75 + 0.25 * fbm(u, v, 30, 12, 3, 145));
    return [h, 0.4 + 0.6 * h, 1];
  } },
  leather: { cm: 5, deep: 0.025, at(u, v) {
    const { edge, id } = cells(u, v, 26, 26, 151, 0.9);
    const h = ease(0, 0.22, edge);
    return [h * (0.8 + 0.2 * id), 0.72 + 0.28 * h, 1 - 0.3 * h];
  } },
};
export const FINISHES = Object.keys(FINISH);
/** How many cm the square of a finish covers. */
export const sizeOf = (finish) => FINISH[finish]?.cm;

/** What is behind the point: 0 up to, but never, 1. */
const part = (x) => { const p = x - Math.floor(x); return p < 1 ? p : 0; }; // a hair below a whole number the difference comes out as 1
/** The height (cm above its lowest point) of a finish at a UV of the shapes in detail.js. */
export function heightAt(finish, u, v, scale = 1) {
  const f = FINISH[finish];
  const k = TILE / (f.cm * scale);
  return f.at(part(u * k), part(v * k))[0] * f.deep * scale;
}

/** Four bytes at once: r, g, b from 0 to 255 and no transparency. */
const pixel = (r, g, b) => (255 << 24) | (b << 16) | (g << 8) | r;

/** Heights (in cm, row 0 at v = 0) → the bytes of a tangent-space normal map. `cm`: the size of one texel. */
function normalBytes(H, w, h, cm, tiled = true) {
  const out = new Uint32Array(w * h); // a pixel at a time
  const k = 1 / (2 * cm);
  for (let y = 0; y < h; y++) {
    const up = (tiled ? (y + 1) % h : Math.min(h - 1, y + 1)) * w;
    const dn = (tiled ? (y + h - 1) % h : Math.max(0, y - 1)) * w;
    for (let x = 0; x < w; x++) {
      const r = tiled ? (x + 1) % w : Math.min(w - 1, x + 1);
      const l = tiled ? (x + w - 1) % w : Math.max(0, x - 1);
      const nx = (H[y * w + l] - H[y * w + r]) * k;
      const ny = (H[dn + x] - H[up + x]) * k;
      const s = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
      out[y * w + x] = pixel(nx * s + 128, ny * s + 128, s + 127.5);
    }
  }
  return new Uint8Array(out.buffer);
}

// box blurs, twice each way: close to a gaussian. r in texels
function blur(src, w, h, r, tiled) {
  const n = Math.round(r * 0.9);
  if (n < 1) return src;
  const k = 1 / (2 * n + 1);
  /** Which texel is at -n .. len + n of a line: beyond its end comes its other end, or its last one again. */
  const line = (len) => Int32Array.from({ length: len + 2 * n + 1 }, (_, i) => (tiled ? wrap(i - n, len) : Math.max(0, Math.min(len - 1, i - n))));
  const [X, Y] = [line(w), line(h)];
  const along = (from) => {
    const to = new Float32Array(from.length);
    for (let o = 0; o < from.length; o += w) {
      let sum = 0;
      for (let i = 0; i <= 2 * n; i++) sum += from[o + X[i]];
      for (let i = 0; i < w; i++) {
        to[o + i] = sum * k;
        sum += from[o + X[i + 2 * n + 1]] - from[o + X[i]];
      }
    }
    return to;
  };
  // the other way, all columns side by side: down one after the other, every texel would have to be fetched from far away
  const across = (from) => {
    const to = new Float32Array(from.length);
    const sum = new Float64Array(w);
    for (let i = 0; i <= 2 * n; i++) for (let x = 0, o = Y[i] * w; x < w; x++) sum[x] += from[o + x];
    for (let i = 0; i < h; i++) {
      const [o, comes, goes] = [i * w, Y[i + 2 * n + 1] * w, Y[i] * w];
      for (let x = 0; x < w; x++) {
        to[o + x] = sum[x] * k;
        sum[x] += from[comes + x] - from[goes + x];
      }
    }
    return to;
  };
  return across(along(across(along(src))));
}

/**
 * What a table asks for while it is built. Each gives the bytes of its pictures, r, g, b, a and row 0 at the bottom, in the order
 * in which pbr.js names them, and takes nothing but numbers and lists of them: so it can be sent to a worker and back.
 */
export const JOBS = {
  /** One square of a finish, n × n: colour, slopes, roughness. */
  finish({ finish, n }) {
    const f = FINISH[finish];
    const H = new Float32Array(n * n);
    const A = new Uint32Array(n * n);
    const R = new Uint32Array(n * n);
    const grey = (v) => { const k = sat(v) * 255 + 0.5; return pixel(k, k, k); };
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const [h, a, r] = f.at(x / n, y / n);
        const i = y * n + x;
        H[i] = h * f.deep;
        A[i] = grey(a);
        R[i] = grey(r);
      }
    }
    return [new Uint8Array(A.buffer), normalBytes(H, n, n, f.cm / n), new Uint8Array(R.buffer)];
  },

  /** A drawing of heights, see relief() in detail.js. ink, col: w × h pixels off a canvas, row 0 at the top. k: texels per cm. */
  relief({ ink, col, w: W, h: Hh, k, deep, soft, hollow, worn, finish, tiled }) {
    const flat = new Float32Array(W * Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) flat[(Hh - 1 - y) * W + x] = (ink[(y * W + x) * 4] / 255) * deep;
    const H = blur(flat, W, Hh, soft * k, tiled);
    const wide = blur(H, W, Hh, Math.max(3, Math.min(0.3, soft * 4) * k), tiled);
    const map = new Uint8ClampedArray(W * Hh * 4);
    const rough = new Uint8ClampedArray(W * Hh * 4);
    for (let y = 0; y < Hh; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const d = (H[i] - wide[i]) / (deep * 0.25); // > 0 on an edge that stands out, < 0 in a hollow
        const dark = 1 - hollow * sat(-d);
        const shine = worn * sat(d);
        const from = ((Hh - 1 - y) * W + x) * 4;
        for (let c = 0; c < 3; c++) map[i * 4 + c] = (col ? col[from + c] : 255 * (1 - 0.12 * worn)) * dark * (1 + 0.35 * shine);
        rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = 255 * sat(0.85 + 0.15 * (1 - dark) - 0.35 * shine);
        map[i * 4 + 3] = rough[i * 4 + 3] = 255;
        if (finish) H[i] += heightAt(finish, x / k / TILE, y / k / TILE);
      }
    }
    return [map, normalBytes(H, W, Hh, 1 / k, tiled), rough];
  },

  /** The wood under the playfield's paint, cm wide: slopes, and the tone of its fibres in the alpha. They run along v, and from afar average out to nothing. */
  veneer({ w, h, cm }) {
    const H = new Float32Array(w * h);
    const n = Math.round((0.125 / cm) * w);
    for (let y = 0; y < h; y++) {
      const row = Float32Array.from({ length: w }, (_, x) => fbm(y / h, x / w, 5, 150, 2, 47));
      let sum = 0;
      for (let x = -n; x <= n; x++) sum += row[(x + w) % w];
      for (let x = 0; x < w; x++) {
        H[y * w + x] = 0.5 + row[x] - sum / (2 * n + 1); // less its mean over a quarter of a cm: anything wider would be a streak in the paint
        sum += row[(x + n + 1) % w] - row[(x - n + w) % w];
      }
    }
    const out = normalBytes(H.map((k) => k * 0.004), w, h, cm / w);
    for (let i = 0; i < H.length; i++) out[i * 4 + 3] = 255 * Math.min(1, Math.max(0, H[i]));
    return [out];
  },

  /** Haze for beams of light: a block of clouds, n cells along each side, that repeats in every direction. One byte a cell. */
  haze({ n }) {
    const data = new Uint8Array(n ** 3);
    const sum = new Float32Array(n ** 3);
    let seed = 7;
    const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (const [cells, k] of [[4, 0.5], [8, 0.3], [16, 0.2]]) {
      const dots = Float32Array.from({ length: cells ** 3 }, random);
      const at = (x, y, z) => dots[(x % cells) + cells * ((y % cells) + cells * (z % cells))];
      const step = n / cells;
      const ramp = Float64Array.from({ length: n }, (_, i) => { const t = i / step - Math.floor(i / step); return t * t * (3 - 2 * t); });
      for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
        const [X, Y, Z] = [Math.floor(x / step), Math.floor(y / step), Math.floor(z / step)];
        const u = ramp[x];
        const v = ramp[y];
        const w = ramp[z];
        const row = (dy, dz) => at(X, Y + dy, Z + dz) * (1 - u) + at(X + 1, Y + dy, Z + dz) * u;
        sum[i] += k * ((row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w);
      }
    }
    for (let i = 0; i < data.length; i++) data[i] = 255 * Math.min(1, Math.max(0, (sum[i] - 0.2) / 0.6));
    return [data];
  },
};
