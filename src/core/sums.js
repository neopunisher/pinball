// Sums that come out the same wherever they are done.
//
// A game that is written down (core/tape.js) is played again somewhere else: on a server that checks a score, in another
// browser, on a phone. It is the same game only if every sum in it comes out the same there, to the last bit, and a
// browser's own Math.sin, cos, atan2, exp, log and their kind do not: each makes them its own way, and two builds of the
// same engine already differ (Chrome and Node on one computer, in a few of every hundred values). Adding, taking away,
// multiplying, dividing and the square root are the same everywhere; the language says so. So these are made here from
// nothing but those, after fdlibm, the library most engines began with, and to its accuracy: under one unit in the last
// place for all that a table uses (the hyperbolic ones and log1p, which none does, are made from those and are a little
// less sharp).
//
// Loading this file puts them in the place of Math's own, for everything on the page or in the program: the table, its
// rules and every plugin, also one whose writer never heard of this. `native` keeps the ones that were there.
// What stays as it is, because it is exact everywhere: + - * / %, Math.sqrt, abs, floor, ceil, round, trunc, sign, min,
// max, fround, imul, clz32. What this cannot reach is the ** operator: a plugin writes Math.pow(a, b), or multiplies. The
// game's own files, which the build minifies, take pow from here by name: see `sums` below.

const F = new Float64Array(1);
const I = new Int32Array(F.buffer);
const U = new Uint32Array(F.buffer);
F[0] = 1;
const HI = I[1] === 0x3ff00000 ? 1 : 0; // which half holds the sign and the exponent
const LO = 1 - HI;
/** The high word of a double, as a signed whole number, and the low one, unsigned. */
const hw = (x) => { F[0] = x; return I[HI]; };
const lw = (x) => { F[0] = x; return U[LO]; };
const setHi = (x, h) => { F[0] = x; I[HI] = h; return F[0]; };
const setLo = (x, l) => { F[0] = x; U[LO] = l; return F[0]; };
const make = (h, l) => { I[HI] = h; U[LO] = l; return F[0]; };
const { abs, sqrt, floor } = Math;

const TWO24 = 16777216;
const TWON24 = 5.9604644775390625e-8;
const TWO53 = 9007199254740992;
const TWO54 = 18014398509481984;
const TWO1023 = make(0x7fe00000, 0);
const TWOM1000 = make((0x3ff - 1000) << 20, 0);

/** x · 2ⁿ, rounded once. */
function scalbn(x, n) {
  if (n > 1023) {
    x *= TWO1023; n -= 1023;
    if (n > 1023) { x *= TWO1023; n -= 1023; if (n > 1023) n = 1023; }
  } else if (n < -1022) {
    const small = make(0x00100000, 0) * TWO53; // 2^-969
    x *= small; n += 969;
    if (n < -1022) { x *= small; n += 969; if (n < -1022) n = -1022; }
  }
  return x * make((0x3ff + n) << 20, 0);
}

// ---- sine, cosine, tangent ---------------------------------------------------
const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04;
const S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
/** The sine of x + y for |x| under π/4; y is the tail of x (iy: there is one). */
function kSin(x, y, iy) {
  const ix = hw(x) & 0x7fffffff;
  if (ix < 0x3e400000) return x; // under 2⁻²⁷
  const z = x * x;
  const v = z * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  if (iy === 0) return x + v * (S1 + z * r);
  return x - ((z * (0.5 * y - v * r) - y) - v * S1);
}
const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05;
const C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
function kCos(x, y) {
  const ix = hw(x) & 0x7fffffff;
  if (ix < 0x3e400000) return 1;
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  if (ix < 0x3FD33333) return 1 - (0.5 * z - (z * r - x * y));
  const qx = ix > 0x3fe90000 ? 0.28125 : make(ix - 0x00200000, 0);
  const iz = 0.5 * z - qx;
  const a = 1 - qx;
  return a - (iz - (z * r - x * y));
}
const T = [
  3.33333333333334091986e-01, 1.33333333333201242699e-01, 5.39682539762260521377e-02, 2.18694882948595424599e-02,
  8.86323982359930005737e-03, 3.59207910759131235356e-03, 1.45620945432529025516e-03, 5.88041240820264096874e-04,
  2.46463134818469906812e-04, 7.81794442939557092300e-05, 7.14072491382608190305e-05, -1.85586374855275456654e-05,
  2.59073051863633712884e-05,
];
const PIO4 = 7.85398163397448278999e-01, PIO4LO = 3.06161699786838301793e-17;
/** The tangent of x + y for |x| under π/4 (iy 1), or minus one over it (iy -1). */
function kTan(x, y, iy) {
  const hx = hw(x);
  const ix = hx & 0x7fffffff;
  if (ix < 0x3e300000) { // under 2⁻²⁸
    if (((ix | lw(x)) | (iy + 1)) === 0) return 1 / abs(x);
    if (iy === 1) return x;
    const w0 = x + y;
    const z0 = setLo(w0, 0);
    const v0 = y - (z0 - x);
    const a0 = -1 / w0;
    const t0 = setLo(a0, 0);
    return t0 + a0 * ((1 + t0 * z0) + t0 * v0);
  }
  const big = ix >= 0x3FE59428; // 0.6744 and more
  if (big) {
    if (hx < 0) { x = -x; y = -y; }
    const z0 = PIO4 - x;
    const w0 = PIO4LO - y;
    x = z0 + w0;
    y = 0;
  }
  let z = x * x;
  let w = z * z;
  let r = T[1] + w * (T[3] + w * (T[5] + w * (T[7] + w * (T[9] + w * T[11]))));
  let v = z * (T[2] + w * (T[4] + w * (T[6] + w * (T[8] + w * (T[10] + w * T[12])))));
  let s = z * x;
  r = y + z * (s * (r + v) + y);
  r += T[0] * s;
  w = x + r;
  if (big) {
    v = iy;
    return (1 - ((hx >> 30) & 2)) * (v - 2.0 * (x - (w * w / (w + v) - r)));
  }
  if (iy === 1) return w;
  z = setLo(w, 0);
  v = r - (z - x);
  const a = -1 / w;
  const t = setLo(a, 0);
  s = 1 + t * z;
  return t + a * (s + t * v);
}

// x as a whole number of quarter turns and what is left over, y0 + y1, under π/4
const INVPIO2 = 6.36619772367581382433e-01;
const PIO2_1 = 1.57079632673412561417e+00, PIO2_1T = 6.07710050650619224932e-11;
const PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21;
const PIO2_3 = 2.02226624871116645580e-21, PIO2_3T = 8.47842766036889956997e-32;
const NPIO2_HW = Int32Array.from([
  0x3FF921FB, 0x400921FB, 0x4012D97C, 0x401921FB, 0x401F6A7A, 0x4022D97C, 0x4025FDBB, 0x402921FB,
  0x402C463A, 0x402F6A7A, 0x4031475C, 0x4032D97C, 0x40346B9C, 0x4035FDBB, 0x40378FDB, 0x403921FB,
  0x403AB41B, 0x403C463A, 0x403DD85A, 0x403F6A7A, 0x40407E4C, 0x4041475C, 0x4042106C, 0x4042D97C,
  0x4043A28C, 0x40446B9C, 0x404534AC, 0x4045FDBB, 0x4046C6CB, 0x40478FDB, 0x404858EB, 0x404921FB,
]);
// 2/π, twenty-four bits at a time: for angles so large that π to 150 bits is not enough
const TWO_OVER_PI = Int32Array.from([
  0xA2F983, 0x6E4E44, 0x1529FC, 0x2757D1, 0xF534DD, 0xC0DB62, 0x95993C, 0x439041, 0xFE5163, 0xABDEBB, 0xC561B7,
  0x246E3A, 0x424DD2, 0xE00649, 0x2EEA09, 0xD1921C, 0xFE1DEB, 0x1CB129, 0xA73EE8, 0x8235F5, 0x2EBB44, 0x84E99C,
  0x7026B4, 0x5F7E41, 0x3991D6, 0x398353, 0x39F49C, 0x845F8B, 0xBDF928, 0x3B1FF8, 0x97FFDE, 0x05980F, 0xEF2F11,
  0x8B5A0A, 0x6D1F6D, 0x367ECF, 0x27CB09, 0xB74F46, 0x3F669E, 0x5FEA2D, 0x7527BA, 0xC7EBE5, 0xF17B3D, 0x0739F7,
  0x8A5292, 0xEA6BFB, 0x5FB11F, 0x8D5D08, 0x560330, 0x46FC7B, 0x6BABF0, 0xCFBC20, 0x9AF436, 0x1DA9E3, 0x91615E,
  0xE61B08, 0x659985, 0x5F14A0, 0x68408D, 0xFFD880, 0x4D7327, 0x310606, 0x1556CA, 0x73A8C9, 0x60E27B, 0xC08C6B,
]);
const PIO2 = [
  1.57079625129699707031e+00, 7.54978941586159635335e-08, 5.39030252995776476554e-15, 3.28200341580791294123e-22,
  1.27065575308067607349e-28, 1.22933308981111328932e-36, 2.73370053816464559624e-44, 2.16741683877804819444e-51,
];
let y0 = 0;
let y1 = 0;
const TX = new Float64Array(3);
const KF = new Float64Array(24);
const KFQ = new Float64Array(24);
const KQ = new Float64Array(24);
const KIQ = new Int32Array(24);
/** The large angles: TX[0..nx-1] · 2^e0 in quarter turns. → the quarter (0 to 7), and y0 + y1. */
function kRemPio2(e0, nx) {
  const jk = 4;
  const jp = jk;
  const jx = nx - 1;
  let jv = ((e0 - 3) / 24) | 0;
  if (jv < 0) jv = 0;
  let q0 = e0 - 24 * (jv + 1);
  let j = jv - jx;
  const m = jx + jk;
  for (let i = 0; i <= m; i++, j++) KF[i] = j < 0 ? 0 : TWO_OVER_PI[j];
  for (let i = 0; i <= jk; i++) {
    let fw = 0;
    for (j = 0; j <= jx; j++) fw += TX[j] * KF[jx + i - j];
    KQ[i] = fw;
  }
  let jz = jk;
  let z = 0;
  let n = 0;
  let ih = 0;
  let fw = 0;
  for (;;) {
    let i = 0;
    z = KQ[jz];
    for (j = jz; j > 0; i++, j--) {
      fw = (TWON24 * z) | 0;
      KIQ[i] = (z - TWO24 * fw) | 0;
      z = KQ[j - 1] + fw;
    }
    z = scalbn(z, q0);
    z -= 8.0 * floor(z * 0.125);
    n = z | 0;
    z -= n;
    ih = 0;
    if (q0 > 0) {
      i = KIQ[jz - 1] >> (24 - q0);
      n += i;
      KIQ[jz - 1] -= i << (24 - q0);
      ih = KIQ[jz - 1] >> (23 - q0);
    } else if (q0 === 0) ih = KIQ[jz - 1] >> 23;
    else if (z >= 0.5) ih = 2;
    if (ih > 0) {
      n += 1;
      let carry = 0;
      for (i = 0; i < jz; i++) {
        j = KIQ[i];
        if (carry === 0) {
          if (j !== 0) { carry = 1; KIQ[i] = 0x1000000 - j; }
        } else KIQ[i] = 0xffffff - j;
      }
      if (q0 === 1) KIQ[jz - 1] &= 0x7fffff;
      else if (q0 === 2) KIQ[jz - 1] &= 0x3fffff;
      if (ih === 2) {
        z = 1 - z;
        if (carry !== 0) z -= scalbn(1, q0);
      }
    }
    if (z !== 0) break;
    j = 0;
    for (i = jz - 1; i >= jk; i--) j |= KIQ[i];
    if (j !== 0) break;
    let k = 1;
    while (jk - k > 0 && KIQ[jk - k] === 0) k++; // how many more terms it takes
    for (i = jz + 1; i <= jz + k; i++) {
      KF[jx + i] = TWO_OVER_PI[jv + i];
      fw = 0;
      for (j = 0; j <= jx; j++) fw += TX[j] * KF[jx + i - j];
      KQ[i] = fw;
    }
    jz += k;
  }
  if (z === 0) {
    jz -= 1;
    q0 -= 24;
    while (KIQ[jz] === 0) { jz--; q0 -= 24; }
  } else {
    z = scalbn(z, -q0);
    if (z >= TWO24) {
      fw = (TWON24 * z) | 0;
      KIQ[jz] = (z - TWO24 * fw) | 0;
      jz += 1;
      q0 += 24;
      KIQ[jz] = fw | 0;
    } else KIQ[jz] = z | 0;
  }
  fw = scalbn(1, q0);
  for (let i = jz; i >= 0; i--) { KQ[i] = fw * KIQ[i]; fw *= TWON24; }
  for (let i = jz; i >= 0; i--) {
    fw = 0;
    for (let k = 0; k <= jp && k <= jz - i; k++) fw += PIO2[k] * KQ[i + k];
    KFQ[jz - i] = fw;
  }
  fw = 0;
  for (let i = jz; i >= 0; i--) fw += KFQ[i];
  y0 = ih === 0 ? fw : -fw;
  fw = KFQ[0] - fw;
  for (let i = 1; i <= jz; i++) fw += KFQ[i];
  y1 = ih === 0 ? fw : -fw;
  return n & 7;
}
function remPio2(x) {
  const hx = hw(x);
  const ix = hx & 0x7fffffff;
  if (ix < 0x4002d97c) { // under 3π/4: one quarter turn
    if (hx > 0) {
      let z = x - PIO2_1;
      if (ix !== 0x3ff921fb) { y0 = z - PIO2_1T; y1 = (z - y0) - PIO2_1T; } else { z -= PIO2_2; y0 = z - PIO2_2T; y1 = (z - y0) - PIO2_2T; }
      return 1;
    }
    let z = x + PIO2_1;
    if (ix !== 0x3ff921fb) { y0 = z + PIO2_1T; y1 = (z - y0) + PIO2_1T; } else { z += PIO2_2; y0 = z + PIO2_2T; y1 = (z - y0) + PIO2_2T; }
    return -1;
  }
  if (ix <= 0x413921fb) { // up to 2¹⁹ quarter turns
    const t0 = abs(x);
    const n = (t0 * INVPIO2 + 0.5) | 0;
    let r = t0 - n * PIO2_1;
    let w = n * PIO2_1T;
    y0 = r - w;
    if (!(n < 32 && ix !== NPIO2_HW[n - 1])) {
      const j = ix >> 20;
      let i = j - ((hw(y0) >> 20) & 0x7ff);
      if (i > 16) { // too much was lost: once more, with more of π
        let t = r;
        w = n * PIO2_2;
        r = t - w;
        w = n * PIO2_2T - ((t - r) - w);
        y0 = r - w;
        i = j - ((hw(y0) >> 20) & 0x7ff);
        if (i > 49) {
          t = r;
          w = n * PIO2_3;
          r = t - w;
          w = n * PIO2_3T - ((t - r) - w);
          y0 = r - w;
        }
      }
    }
    y1 = (r - y0) - w;
    if (hx < 0) { y0 = -y0; y1 = -y1; return -n; }
    return n;
  }
  const e0 = (ix >> 20) - 1046;
  let z = make(ix - (e0 << 20), lw(x));
  TX[0] = z | 0;
  z = (z - TX[0]) * TWO24;
  TX[1] = z | 0;
  z = (z - TX[1]) * TWO24;
  TX[2] = z;
  let nx = 3;
  while (TX[nx - 1] === 0) nx--;
  const n = kRemPio2(e0, nx);
  if (hx < 0) { y0 = -y0; y1 = -y1; return -n; }
  return n;
}

function sin(x) {
  x = +x;
  const ix = hw(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kSin(x, 0, 0);
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x) & 3;
  return n === 0 ? kSin(y0, y1, 1) : n === 1 ? kCos(y0, y1) : n === 2 ? -kSin(y0, y1, 1) : -kCos(y0, y1);
}
function cos(x) {
  x = +x;
  const ix = hw(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kCos(x, 0);
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x) & 3;
  return n === 0 ? kCos(y0, y1) : n === 1 ? -kSin(y0, y1, 1) : n === 2 ? -kCos(y0, y1) : kSin(y0, y1, 1);
}
function tan(x) {
  x = +x;
  const ix = hw(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kTan(x, 0, 1);
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x);
  return kTan(y0, y1, 1 - ((n & 1) << 1));
}

// ---- the angles back -----------------------------------------------------------
const ATANHI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const ATANLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [
  3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
  9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
  4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02,
];
function atan(x) {
  x = +x;
  const hx = hw(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x44100000) { // 2⁶⁶ and more
    if (x !== x) return NaN;
    return hx > 0 ? ATANHI[3] + ATANLO[3] : -ATANHI[3] - ATANLO[3];
  }
  let id = -1;
  if (ix < 0x3fdc0000) { // under 7/16
    if (ix < 0x3e200000) return x;
  } else {
    x = abs(x);
    if (ix < 0x3ff30000) {
      if (ix < 0x3fe60000) { id = 0; x = (2.0 * x - 1) / (2.0 + x); } else { id = 1; x = (x - 1) / (x + 1); }
    } else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } else { id = 3; x = -1.0 / x; }
  }
  const z = x * x;
  const w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATANHI[id] - ((x * (s1 + s2) - ATANLO[id]) - x);
  return hx < 0 ? -r : r;
}
const PI = 3.1415926535897931160E+00, PI_LO = 1.2246467991473531772E-16, PI_O_2 = 1.5707963267948965580E+00, PI_O_4 = 7.8539816339744827900E-01;
function atan2(y, x) {
  y = +y;
  x = +x;
  if (x !== x || y !== y) return NaN;
  if (x === 1) return atan(y);
  const hx = hw(x);
  const hy = hw(y);
  const ix = hx & 0x7fffffff;
  const iy = hy & 0x7fffffff;
  let m = ((hy >> 31) & 1) | ((hx >> 30) & 2); // 2·(x is negative) + (y is negative)
  if (y === 0) return m === 0 || m === 1 ? y : m === 2 ? PI : -PI;
  if (x === 0) return hy < 0 ? -PI_O_2 : PI_O_2;
  if (ix === 0x7ff00000 && lw(x) === 0) {
    if (iy === 0x7ff00000 && lw(y) === 0) return m === 0 ? PI_O_4 : m === 1 ? -PI_O_4 : m === 2 ? 3.0 * PI_O_4 : -3.0 * PI_O_4;
    return m === 0 ? 0 : m === 1 ? -0 : m === 2 ? PI : -PI;
  }
  if (iy === 0x7ff00000 && lw(y) === 0) return hy < 0 ? -PI_O_2 : PI_O_2;
  const k = (iy - ix) >> 20;
  let z;
  if (k > 60) { z = PI_O_2 + 0.5 * PI_LO; m &= 1; } else if (hx < 0 && k < -60) z = 0; else z = atan(abs(y / x));
  return m === 0 ? z : m === 1 ? -z : m === 2 ? PI - (z - PI_LO) : (z - PI_LO) - PI;
}
const PIO2_HI = 1.57079632679489655800e+00, PIO2_LO = 6.12323399573676603587e-17, PIO4_HI = 7.85398163397448278999e-01;
const PS0 = 1.66666666666666657415e-01, PS1 = -3.25565818622400915405e-01, PS2 = 2.01212532134862925881e-01;
const PS3 = -4.00555345006794114027e-02, PS4 = 7.91534994289814532176e-04, PS5 = 3.47933107596021167570e-05;
const QS1 = -2.40339491173441421878e+00, QS2 = 2.02094576023350569471e+00, QS3 = -6.88283971605453293030e-01, QS4 = 7.70381505559019352791e-02;
const pOf = (t) => t * (PS0 + t * (PS1 + t * (PS2 + t * (PS3 + t * (PS4 + t * PS5)))));
const qOf = (t) => 1 + t * (QS1 + t * (QS2 + t * (QS3 + t * QS4)));
function asin(x) {
  x = +x;
  const hx = hw(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | lw(x)) === 0) return x * PIO2_HI + x * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix < 0x3e400000) return x;
    const t = x * x;
    return x + x * (pOf(t) / qOf(t));
  }
  let w = 1 - abs(x);
  let t = w * 0.5;
  let p = pOf(t);
  let q = qOf(t);
  const s = sqrt(t);
  if (ix >= 0x3FEF3333) {
    w = p / q;
    t = PIO2_HI - (2.0 * (s + s * w) - PIO2_LO);
  } else {
    w = setLo(s, 0);
    const c = (t - w * w) / (s + w);
    const r = p / q;
    p = 2.0 * s * r - (PIO2_LO - 2.0 * c);
    q = PIO4_HI - 2.0 * w;
    t = PIO4_HI - (p - q);
  }
  return hx > 0 ? t : -t;
}
function acos(x) {
  x = +x;
  const hx = hw(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | lw(x)) === 0) return hx > 0 ? 0 : PI + 2.0 * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix <= 0x3c600000) return PIO2_HI + PIO2_LO;
    const z = x * x;
    const r = pOf(z) / qOf(z);
    return PIO2_HI - (x - (PIO2_LO - x * r));
  }
  if (hx < 0) {
    const z = (1 + x) * 0.5;
    const s = sqrt(z);
    const r = pOf(z) / qOf(z);
    const w = r * s - PIO2_LO;
    return PI - 2.0 * (s + w);
  }
  const z = (1 - x) * 0.5;
  const s = sqrt(z);
  const df = setLo(s, 0);
  const c = (z - df * df) / (s + df);
  const r = pOf(z) / qOf(z);
  const w = r * s + c;
  return 2.0 * (df + w);
}

// ---- e to the x, and the logarithms -------------------------------------------
const LN2_HI = 6.93147180369123816490e-01, LN2_LO = 1.90821492927058770002e-10, INVLN2 = 1.44269504088896338700e+00;
const O_THRESHOLD = 7.09782712893383973096e+02, U_THRESHOLD = -7.45133219101941108420e+02;
const P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05;
const P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
function exp(x) {
  x = +x;
  let hx = hw(x);
  const xsb = (hx >>> 31) & 1;
  hx &= 0x7fffffff;
  if (hx >= 0x40862E42) { // 709.78 and beyond
    if (hx >= 0x7ff00000) {
      if (x !== x) return NaN;
      return xsb === 0 ? x : 0;
    }
    if (x > O_THRESHOLD) return Infinity;
    if (x < U_THRESHOLD) return 0;
  }
  let hi = 0;
  let lo = 0;
  let k = 0;
  if (hx > 0x3fd62e42) { // over half of ln 2
    if (hx < 0x3FF0A2B2) {
      if (x === 1) return 2.718281828459045;
      hi = xsb ? x + LN2_HI : x - LN2_HI;
      lo = xsb ? -LN2_LO : LN2_LO;
      k = 1 - xsb - xsb;
    } else {
      k = (INVLN2 * x + (xsb ? -0.5 : 0.5)) | 0;
      hi = x - k * LN2_HI;
      lo = k * LN2_LO;
    }
    x = hi - lo;
  } else if (hx < 0x3e300000) return 1 + x;
  const t = x * x;
  const c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return 1 - ((x * c) / (c - 2.0) - x);
  const y = 1 - ((lo - (x * c) / (2.0 - c)) - hi);
  if (k >= -1021) {
    if (k === 1024) return y * 2.0 * TWO1023;
    return y * make((0x3ff00000 + (k << 20)) | 0, 0);
  }
  return y * make((0x3ff00000 + ((k + 1000) << 20)) | 0, 0) * TWOM1000;
}
const Q1 = -3.33333333333331316428e-02, Q2 = 1.58730158725481460165e-03, Q3 = -7.93650757867487942473e-05;
const Q4 = 4.00821782732936239552e-06, Q5 = -2.01099218183624371326e-07;
function expm1(x) {
  x = +x;
  let hx = hw(x);
  const neg = hx < 0;
  hx &= 0x7fffffff;
  if (hx >= 0x4043687A) { // 56 · ln 2 and beyond
    if (hx >= 0x40862E42) {
      if (hx >= 0x7ff00000) {
        if (x !== x) return NaN;
        return neg ? -1 : x;
      }
      if (x > O_THRESHOLD) return Infinity;
    }
    if (neg) return -1;
  }
  let hi;
  let lo;
  let c = 0;
  let k = 0;
  if (hx > 0x3fd62e42) {
    if (hx < 0x3FF0A2B2) {
      if (!neg) { hi = x - LN2_HI; lo = LN2_LO; k = 1; } else { hi = x + LN2_HI; lo = -LN2_LO; k = -1; }
    } else {
      k = (INVLN2 * x + (neg ? -0.5 : 0.5)) | 0;
      hi = x - k * LN2_HI;
      lo = k * LN2_LO;
    }
    x = hi - lo;
    c = (hi - x) - lo;
  } else if (hx < 0x3c900000) return x;
  const hfx = 0.5 * x;
  const hxs = x * hfx;
  const r1 = 1 + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
  let t = 3.0 - r1 * hfx;
  let e = hxs * ((r1 - t) / (6.0 - x * t));
  if (k === 0) return x - (x * e - hxs);
  e = x * (e - c) - c;
  e -= hxs;
  if (k === -1) return 0.5 * (x - e) - 0.5;
  if (k === 1) return x < -0.25 ? -2.0 * (e - (x + 0.5)) : 1 + 2.0 * (x - e);
  let y;
  if (k <= -2 || k > 56) {
    y = 1 - (e - x);
    y = k === 1024 ? y * 2.0 * TWO1023 : y * make((0x3ff00000 + (k << 20)) | 0, 0);
    return y - 1;
  }
  const twopk = make((0x3ff00000 + (k << 20)) | 0, 0);
  if (k < 20) {
    t = make(0x3ff00000 - (0x200000 >> k), 0); // 1 - 2⁻ᵏ
    y = t - (e - x);
    return y * twopk;
  }
  t = make((0x3ff - k) << 20, 0); // 2⁻ᵏ
  y = x - (e + t);
  y += 1;
  return y * twopk;
}
const LG1 = 6.666666666666735130e-01, LG2 = 3.999999999940941908e-01, LG3 = 2.857142874366239149e-01, LG4 = 2.222219843214978396e-01;
const LG5 = 1.818357216161805012e-01, LG6 = 1.531383769920937332e-01, LG7 = 1.479819860511658591e-01;
function log(x) {
  x = +x;
  let hx = hw(x);
  let k = 0;
  if (hx < 0x00100000) { // under 2⁻¹⁰²²
    if (x === 0) return -Infinity;
    if (hx < 0) return NaN;
    k -= 54;
    x *= TWO54;
    hx = hw(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  let i = (hx + 0x95f64) & 0x100000;
  x = setHi(x, hx | (i ^ 0x3ff00000)); // x or x/2, between √½ and √2
  k += i >> 20;
  const f = x - 1.0;
  if ((0x000fffff & (2 + hx)) < 3) { // f is under 2⁻²⁰
    if (f === 0) return k === 0 ? 0 : k * LN2_HI + k * LN2_LO;
    const R = f * f * (0.5 - 0.33333333333333333 * f);
    return k === 0 ? f - R : k * LN2_HI - ((R - k * LN2_LO) - f);
  }
  const s = f / (2.0 + f);
  const z = s * s;
  i = hx - 0x6147a;
  const w = z * z;
  const j = 0x6b851 - hx;
  const t1 = w * (LG2 + w * (LG4 + w * LG6));
  const t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
  i |= j;
  const R = t2 + t1;
  if (i > 0) {
    const hfsq = 0.5 * f * f;
    return k === 0 ? f - (hfsq - s * (hfsq + R)) : k * LN2_HI - ((hfsq - (s * (hfsq + R) + k * LN2_LO)) - f);
  }
  return k === 0 ? f - s * (f - R) : k * LN2_HI - ((s * (f - R) - k * LN2_LO) - f);
}
/** log(1 + f) - f + f²/2, for f between √½ - 1 and √2 - 1 */
function kLog1p(f) {
  const s = f / (2.0 + f);
  const z = s * s;
  const w = z * z;
  const t1 = w * (LG2 + w * (LG4 + w * LG6));
  const t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
  return s * (0.5 * f * f + (t2 + t1));
}
const IVLN2HI = 1.44269504072144627571e+00, IVLN2LO = 1.67517131648865118353e-10;
function log2(x) {
  x = +x;
  let hx = hw(x);
  let k = 0;
  if (hx < 0x00100000) {
    if (x === 0) return -Infinity;
    if (hx < 0) return NaN;
    k -= 54;
    x *= TWO54;
    hx = hw(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  if (x === 1) return 0;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  const i = (hx + 0x95f64) & 0x100000;
  x = setHi(x, hx | (i ^ 0x3ff00000));
  k += i >> 20;
  const f = x - 1.0;
  const hfsq = 0.5 * f * f;
  const r = kLog1p(f);
  const hi = setLo(f - hfsq, 0);
  const lo = (f - hi) - hfsq + r;
  let valHi = hi * IVLN2HI;
  let valLo = (lo + hi) * IVLN2LO + lo * IVLN2HI;
  const w = k + valHi;
  valLo += (k - w) + valHi;
  valHi = w;
  return valLo + valHi;
}
const IVLN10 = 4.34294481903251816668e-01, LOG10_2HI = 3.01029995663611771306e-01, LOG10_2LO = 3.69423907715893078616e-13;
function log10(x) {
  x = +x;
  let hx = hw(x);
  let k = 0;
  if (hx < 0x00100000) {
    if (x === 0) return -Infinity;
    if (hx < 0) return NaN;
    k -= 54;
    x *= TWO54;
    hx = hw(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  if (x === 1) return 0;
  k += (hx >> 20) - 1023;
  const i = (k & 0x80000000) >>> 31;
  hx = (hx & 0x000fffff) | ((0x3ff - i) << 20);
  const y = k + i;
  x = setHi(x, hx);
  const z = y * LOG10_2LO + IVLN10 * log(x);
  return z + y * LOG10_2HI;
}
function log1p(x) {
  x = +x;
  if (x !== x || x < -1) return NaN;
  if (x === -1) return -Infinity;
  if (x === Infinity || x === 0) return x;
  if (abs(x) < 1.1102230246251565e-16) return x;
  const u = 1 + x;
  if (u === 1) return x;
  return log(u) * (x / (u - 1)); // what 1 + x lost is put back
}

// ---- powers and roots ------------------------------------------------------------
const DP_H = 5.84962487220764160156e-01, DP_L = 1.35003920212974897128e-08;
const L1 = 5.99999999999994648725e-01, L2 = 4.28571428578550184252e-01, L3 = 3.33333329818377432918e-01;
const L4 = 2.72728123808534006489e-01, L5 = 2.30660745775561754067e-01, L6 = 2.06975017800338417784e-01;
const LG2_ = 6.93147180559945286227e-01, LG2_H = 6.93147182464599609375e-01, LG2_L = -1.90465429995776804525e-09;
const OVT = 8.0085662595372944372e-17;
const CP = 9.61796693925975554329e-01, CP_H = 9.61796700954437255859e-01, CP_L = -7.02846165095275826516e-09;
const IVLN2 = 1.44269504088896338700e+00, IVLN2_H = 1.44269502162933349609e+00, IVLN2_L = 1.92596299112661746302e-08;
function pow(x, y) {
  x = +x;
  y = +y;
  const hx = hw(x);
  const lx = lw(x);
  const hy = hw(y);
  const ly = lw(y);
  let ix = hx & 0x7fffffff;
  const iy = hy & 0x7fffffff;
  if ((iy | ly) === 0) return 1;
  if (x !== x || y !== y) return NaN;
  // is y a whole number? 0: no, 1: an odd one, 2: an even one. It matters only under a negative x
  let yisint = 0;
  let k;
  let j;
  if (hx < 0) {
    if (iy >= 0x43400000) yisint = 2;
    else if (iy >= 0x3ff00000) {
      k = (iy >> 20) - 0x3ff;
      if (k > 20) {
        j = ly >>> (52 - k);
        if (((j << (52 - k)) >>> 0) === ly) yisint = 2 - (j & 1);
      } else if (ly === 0) {
        j = iy >> (20 - k);
        if ((j << (20 - k)) === iy) yisint = 2 - (j & 1);
      }
    }
  }
  if (ly === 0) {
    if (iy === 0x7ff00000) {
      if (((ix - 0x3ff00000) | lx) === 0) return NaN;
      if (ix >= 0x3ff00000) return hy >= 0 ? y : 0;
      return hy < 0 ? -y : 0;
    }
    if (iy === 0x3ff00000) return hy < 0 ? 1 / x : x;
    if (hy === 0x40000000) return x * x;
    if (hy === 0x3fe00000 && hx >= 0) return sqrt(x);
  }
  let ax = abs(x);
  let z;
  if (lx === 0 && (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000)) { // x is 0, 1 or without end
    z = ax;
    if (hy < 0) z = 1 / z;
    if (hx < 0) {
      if (((ix - 0x3ff00000) | yisint) === 0) z = NaN;
      else if (yisint === 1) z = -z;
    }
    return z;
  }
  let n = (hx >> 31) + 1;
  if ((n | yisint) === 0) return NaN; // a negative number to a power that is not whole
  const s = (n | (yisint - 1)) === 0 ? -1 : 1;
  let t;
  let u;
  let v;
  let w;
  let r;
  let t1;
  let t2;
  if (iy > 0x41e00000) { // y beyond 2³¹
    if (iy > 0x43f00000) {
      if (ix <= 0x3fefffff) return hy < 0 ? Infinity : 0;
      if (ix >= 0x3ff00000) return hy > 0 ? Infinity : 0;
    }
    if (ix < 0x3fefffff) return hy < 0 ? s * Infinity : s * 0;
    if (ix > 0x3ff00000) return hy > 0 ? s * Infinity : s * 0;
    t = ax - 1;
    w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
    u = IVLN2_H * t;
    v = t * IVLN2_L - w * IVLN2;
    t1 = setLo(u + v, 0);
    t2 = v - (t1 - u);
  } else {
    n = 0;
    if (ix < 0x00100000) { ax *= TWO53; n -= 53; ix = hw(ax); }
    n += (ix >> 20) - 0x3ff;
    j = ix & 0x000fffff;
    ix = j | 0x3ff00000;
    if (j <= 0x3988E) k = 0;
    else if (j < 0xBB67A) k = 1;
    else { k = 0; n += 1; ix -= 0x00100000; }
    ax = setHi(ax, ix);
    const bp = k ? 1.5 : 1;
    u = ax - bp;
    v = 1 / (ax + bp);
    const ss = u * v;
    const sH = setLo(ss, 0);
    let tH = make(((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18), 0);
    let tL = ax - (tH - bp);
    const sL = v * ((u - sH * tH) - sH * tL);
    let s2 = ss * ss;
    r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
    r += sL * (sH + ss);
    s2 = sH * sH;
    tH = setLo(3.0 + s2 + r, 0);
    tL = r - ((tH - 3.0) - s2);
    u = sH * tH;
    v = sL * tH + tL * ss;
    const pH = setLo(u + v, 0);
    const pL = v - (pH - u);
    const zH = CP_H * pH;
    const zL = CP_L * pH + pL * CP + (k ? DP_L : 0);
    const dpH = k ? DP_H : 0;
    t = n;
    t1 = setLo(((zH + zL) + dpH) + t, 0);
    t2 = zL - (((t1 - t) - dpH) - zH);
  }
  const yA = setLo(y, 0);
  const pL = (y - yA) * t1 + y * t2;
  let pH = yA * t1;
  z = pL + pH;
  j = hw(z);
  let i = lw(z) | 0;
  if (j >= 0x40900000) { // 2¹⁰²⁴ and more
    if (((j - 0x40900000) | i) !== 0) return s * Infinity;
    if (pL + OVT > z - pH) return s * Infinity;
  } else if ((j & 0x7fffffff) >= 0x4090cc00) {
    if (((j - 0xc090cc00) | i) !== 0) return s * 0;
    if (pL <= z - pH) return s * 0;
  }
  i = j & 0x7fffffff;
  k = (i >> 20) - 0x3ff;
  n = 0;
  if (i > 0x3fe00000) {
    n = (j + (0x00100000 >> (k + 1))) | 0;
    k = ((n & 0x7fffffff) >> 20) - 0x3ff;
    t = make(n & ~(0x000fffff >> k), 0);
    n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
    if (j < 0) n = -n;
    pH -= t;
  }
  t = setLo(pL + pH, 0);
  u = t * LG2_H;
  v = (pL - (t - pH)) * LG2_ + t * LG2_L;
  z = u + v;
  w = v - (z - u);
  t = z * z;
  t1 = z - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  r = (z * t1) / (t1 - 2) - (w + z * w);
  z = 1 - (r - z);
  j = (hw(z) + (n << 20)) | 0;
  z = (j >> 20) <= 0 ? scalbn(z, n) : setHi(z, j);
  return s * z;
}
const B1 = 715094163, B2 = 696219795;
const CB0 = 1.87595182427177009643, CB1 = -1.88497979543377169875, CB2 = 1.621429720105354466140, CB3 = -0.758397934778766047437, CB4 = 0.145996192886612446982;
function cbrt(x) {
  x = +x;
  let hx = hw(x);
  const sign = hx & 0x80000000;
  hx ^= sign;
  if (hx >= 0x7ff00000) return x + x;
  let t;
  if (hx < 0x00100000) {
    if (x === 0) return x;
    t = make(0x43500000, 0) * x;
    t = make(sign | ((((hw(t) & 0x7fffffff) / 3) | 0) + B2), 0);
  } else t = make(sign | (((hx / 3) | 0) + B1), 0);
  let r = (t * t) * (t / x);
  t *= (CB0 + r * (CB1 + r * CB2)) + ((r * r) * r) * (CB3 + r * CB4);
  // rounded away from nothing to 23 bits, so that its square is exact
  F[0] = t;
  const l = U[LO] + 0x80000000;
  if (l > 0xffffffff) I[HI] += 1;
  U[LO] = (l >>> 0) & 0xc0000000;
  t = F[0];
  const s = t * t;
  r = x / s;
  const w = t + t;
  r = (r - t) / (w + r);
  return t + t * r;
}
/** The length of what these are the sides of. Each is divided by the longest first, so that nothing overflows. */
function hypot(a, b, c) {
  const n = arguments.length;
  if (n === 2) {
    const x = abs(+a);
    const y = abs(+b);
    if (x === Infinity || y === Infinity) return Infinity;
    if (x !== x || y !== y) return NaN;
    const max = x > y ? x : y;
    if (max === 0) return 0;
    const p = x / max;
    const q = y / max;
    return sqrt(p * p + q * q) * max;
  }
  if (n === 0) return 0;
  let max = 0;
  let nan = false;
  const v = n === 3 ? V3 : new Array(n);
  for (let i = 0; i < n; i++) {
    const x = abs(+(i === 0 ? a : i === 1 ? b : i === 2 ? c : arguments[i]));
    v[i] = x;
    if (x !== x) nan = true; else if (x > max) max = x;
  }
  if (max === Infinity) return Infinity;
  if (nan) return NaN;
  if (max === 0) return 0;
  let sum = 0;
  let lost = 0; // what the sum so far could not hold, added to the next
  for (let i = 0; i < n; i++) {
    const q = v[i] / max;
    const add = q * q - lost;
    const next = sum + add;
    lost = (next - sum) - add;
    sum = next;
  }
  return sqrt(sum) * max;
}
const V3 = [0, 0, 0];

// ---- the hyperbolic ones, which no table uses yet ---------------------------------
function sinh(x) {
  x = +x;
  const a = abs(x);
  if (!(a < Infinity)) return x;
  const h = x < 0 ? -0.5 : 0.5;
  if (a < 22) {
    if (a < 3.725290298461914e-9) return x;
    const t = expm1(a);
    return a < 1 ? h * (2.0 * t - t * t / (t + 1)) : h * (t + t / (t + 1));
  }
  if (a < 709.782712893384) return h * exp(a);
  const w = exp(0.5 * a);
  return (h * w) * w;
}
function cosh(x) {
  const a = abs(+x);
  if (!(a < Infinity)) return a;
  if (a < 0.34657359027997264) {
    const t = expm1(a);
    const w = 1 + t;
    return a < 5.551115123125783e-17 ? w : 1 + (t * t) / (w + w);
  }
  if (a < 22) { const t = exp(a); return 0.5 * t + 0.5 / t; }
  if (a < 709.782712893384) return 0.5 * exp(a);
  const w = exp(0.5 * a);
  return (0.5 * w) * w;
}
function tanh(x) {
  x = +x;
  const jx = hw(x);
  const ix = jx & 0x7fffffff;
  if (ix >= 0x7ff00000) return jx >= 0 ? 1 / x + 1 : 1 / x - 1;
  let z;
  if (ix < 0x40360000) { // under 22
    if (ix < 0x3e300000) return x;
    if (ix >= 0x3ff00000) { const t = expm1(2 * abs(x)); z = 1 - 2 / (t + 2); } else { const t = expm1(-2 * abs(x)); z = -t / (t + 2); }
  } else z = 1;
  return jx >= 0 ? z : -z;
}
const LN2 = 6.93147180559945286227e-01;
function asinh(x) {
  x = +x;
  const a = abs(x);
  if (!(a < Infinity) || a < 3.725290298461914e-9) return x;
  const w = a > 268435456 ? log(a) + LN2 : a > 2 ? log(2.0 * a + 1 / (sqrt(a * a + 1) + a)) : log1p(a + (a * a) / (1 + sqrt(1 + a * a)));
  return x < 0 ? -w : w;
}
function acosh(x) {
  x = +x;
  if (!(x >= 1)) return NaN;
  if (x === 1) return 0;
  if (x > 268435456) return x === Infinity ? x : log(x) + LN2;
  if (x > 2) return log(2.0 * x - 1 / (x + sqrt(x * x - 1)));
  const t = x - 1;
  return log1p(t + sqrt(2.0 * t + t * t));
}
function atanh(x) {
  x = +x;
  const a = abs(x);
  if (!(a <= 1)) return NaN;
  if (a === 1) return x / 0;
  if (a < 3.725290298461914e-9) return x;
  const t = a < 0.5 ? 0.5 * log1p(2 * a + (2 * a) * a / (1 - a)) : 0.5 * log1p((2 * a) / (1 - a));
  return x < 0 ? -t : t;
}

/**
 * The sums of this file, by the names Math has for them. The game's own files take `pow` from here by name and never
 * write Math.pow: the build turns every Math.pow(a, b) it can see into a ** b, which is each browser's own again.
 */
export const sums = { sin, cos, tan, asin, acos, atan, atan2, exp, expm1, log, log1p, log2, log10, pow, cbrt, hypot, sinh, cosh, tanh, asinh, acosh, atanh };
export { sin, cos, tan, asin, acos, atan, atan2, exp, expm1, log, log1p, log2, log10, pow, cbrt, hypot, sinh, cosh, tanh, asinh, acosh, atanh };
/** What was there before: each engine's own, which no two make alike. Only for comparing. */
export const native = Object.fromEntries(Object.keys(sums).map((k) => [k, Math[k]]));
/** Are they in Math's place (still)? */
export const exact = () => Object.keys(sums).every((k) => Math[k] === sums[k]);
for (const [k, fn] of Object.entries(sums)) Object.defineProperty(Math, k, { value: fn, writable: true, configurable: true, enumerable: false });

/**
 * What sumsPrint() gives wherever the sums of this file are in Math's place: in Chrome, in Node, in Safari's JavaScript.
 * Change how one of them rounds and it is another word, and every tape written before is another game: so they stay as
 * they are, and what has to change comes with a new VERSION of the tape (core/tape.js).
 */
export const PRINT = '114c4f7771387875';

/**
 * One short word for how the sums come out here: the same word wherever they come out the same. A tape carries it, so that
 * whoever plays it again and gets another game can tell a false tape from sums that went otherwise.
 * It asks Math, not this file: so it also says when something has put other sums in their place.
 */
export function sumsPrint() {
  let s = 20240229;
  const roll = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const take = (x) => {
    F[0] = x;
    h1 = Math.imul(h1 ^ U[0], 2654435761);
    h2 = Math.imul(h2 ^ U[1], 1597334677);
    h1 = (h1 << 13) | (h1 >>> 19);
    h2 = (h2 << 11) | (h2 >>> 21);
  };
  // each is asked for by its name as a word, so that nothing that rewrites this file can put another sum in its place
  const ask = (name, a, b, c) => take(c === undefined ? (b === undefined ? Math[name](a) : Math[name](a, b)) : Math[name](a, b, c));
  const ONE = ['sin', 'cos', 'tan', 'atan', 'exp', 'cbrt', 'sinh', 'tanh', 'asinh'];
  for (let i = 0; i < 4000; i++) {
    const a = (roll() - 0.5) * 2;
    const b = (roll() - 0.5) * 40;
    const c = roll() * 1e6;
    const d = roll();
    for (const name of ONE) ask(name, b);
    ask('sin', a); ask('sin', c); ask('cos', c * 1e9); ask('asin', a); ask('acos', a); ask('atan2', a, b); ask('atan2', b, -c);
    ask('expm1', a); ask('log', c); ask('log1p', d); ask('log2', c); ask('log10', c);
    ask('pow', d * 30, b / 4); ask('pow', c, d); ask('pow', -3, i % 7); ask('pow', b, 3); ask('hypot', a, b); ask('hypot', a, b, c);
    ask('cosh', b / 4); ask('acosh', 1 + c); ask('atanh', a); ask('sqrt', c);
    take(a * b / (c + 1) - d);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
