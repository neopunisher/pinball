// The soundtrack: a small sequencer, and the band that plays it. A song is data, in the skin under `sound.music`, written by
// hand: no code and no recordings. It is in the key of the skin (`sound.root` and `sound.scale`, like all chimes).
//
//   music: {
//     bpm: 92, beats: 4,        beats a minute and in a bar
//     swing: 0,                 0 straight … 1 every second eighth as late as in a shuffle
//     echo: 0.75,               repeat the melody this many beats later (leave it out: no echo)
//     gain: 1,                  louder or softer than other songs
//     band: { lead: 'whistle', second: 'strings', arp: 'harp', pad: 'strings', bass: 'contrabass', drums: 'hands' },
//     parts: {
//       verse: {
//         chords: 'i | VII | VI VII | i',               as many bars as the part has
//         lead:   '5 - 5 5 4 3 | 2 - . 2 3 4 | …',      a melody; `second` is another one beside it
//         arp:    '1 3 5 8 5 3',                        chords taken apart
//         bass:   '1 . 5 .',
//         pad:    'x - - -',                            only when it sounds: which notes follows from the chord
//         drums:  { kick: 'x . . .', snare: '. . x .', hat: 'x o x o' },
//         band:   { lead: 'theremin' },                 other players in this part; ['theremin', 0.7] makes one softer
//       },
//     },
//     fill: { snare: '. . . . x x X X' },               one bar of drums that leads over to something new
//     play: { wait: 'vamp', play: 'verse verse chorus', chapter: 'storm', multi: 'all', over: 'end' },
//   }
//
// Lines. A `|` ends a bar, and the signs of a bar share it evenly: 4 signs in a bar of 4 are quarters, 8 are eighths, 12 are
// triplets. A line shorter than the part starts again. `.` is a rest and `-` holds the note.
//   lead, second   1 to 9 are steps of the scale. 5' is an octave higher, 5'' two, and 5, lower; #5 and b5 are the notes between.
//   arp, bass      the same, but counted from the root of the chord: 1 3 5 7 are its own notes, whatever chord it is.
//   chords         numerals: VI a major chord on the 6th step, vi a minor one, viio a diminished one, bII on a lowered step,
//                  and behind them 7 maj7 6 9 add9 sus2 sus4 5 dim7 m7b5 +. In minor, III VI VII are the low ones.
//   drums, pad     x hit, X hard, o soft.
// Scenes in `play`, each a list of parts that goes round: wait (a ball lies on the plunger), play, chapter (of the story), multi
// (several balls), over (the end of a game, played once). Without chapter or multi the song goes on as before. The last ten
// seconds of a chapter play faster and tick. A change waits for the bar line, and the fill leads up to it.
//
// problems(song, sound) lists what is wrong with a song, for its author. In a game, what is wrong is only left out.

import { pow } from './sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
export const midi = (n) => 440 * pow(2, (n - 69) / 12);

// One octave each. note() adds the octaves.
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pent: [0, 2, 4, 7, 9],
  chroma: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

const LOOK = 0.25; // seconds that are planned ahead: a frame may be this late before the music stumbles
const LEVEL = 0.35; // how loud the band is at full volume, next to the machine
const LIVING = 48; // notes that sound at the same time, at most
const HURRY = 1.12; // how much faster it goes when the clock runs out
const SCENES = ['wait', 'play', 'chapter', 'multi', 'over'];
const LINES = { lead: 0, second: 0.35, arp: -0.4, pad: 0, bass: 0, drums: 0 }; // the players, and where they stand
const SONG = ['bpm', 'beats', 'swing', 'echo', 'gain', 'band', 'parts', 'fill', 'play'];
const PART = ['chords', ...Object.keys(LINES), 'band'];

// ---- the band ---------------------------------------------------------------
// Every instrument is a sum of overtones. wave: how loud the k-th is. fade: how long it rings [s]; without it the note lasts
// as long as it is written. beside: players a little out of tune with each other [cents]. vib: vibrato [Hz, cents].
// body: where the instrument resonates [Hz, level]. knock: noise as it is struck or blown [filter, Hz, Q, dies away in s, level].
// a, r: seconds to swell and to die away. ring: rings on after the written end. glide: slides from note to note [s].
const saw = (k) => 1 / k;
const reed = (k) => 1 / pow(k, 0.85);
const soft = (k) => 1 / pow(k, 1.6);
const pulse = (width) => (k) => Math.sin(k * Math.PI * width) / k;
const string = (at, dull = 1) => (k) => Math.sin(k * Math.PI * at) / pow(k, dull); // plucked at this part of its length
const bars = (...levels) => (k) => levels[k - 1] || 0;
export const BAND = {
  whistle: { wave: bars(1, 0.34, 0.14, 0.05, 0.02), vib: [5.4, 13], knock: ['band', 2600, 2, 0.03, 0.25], a: 0.04, r: 0.07 },
  concertina: { wave: reed, beside: [-8, 7], body: [[900, 1], [2300, 0.6]], a: 0.045, r: 0.08 },
  strings: { wave: (k) => 1 / pow(k, 1.15), beside: [-11, -4, 5, 12], wide: true, body: [[500, 1], [1300, 0.7]], a: 0.28, r: 0.4 },
  fiddle: { wave: saw, beside: [-3, 3], vib: [5.6, 14], body: [[480, 1], [1200, 0.9], [2900, 0.6]], a: 0.06, r: 0.09 },
  choir: { wave: reed, beside: [-13, -5, 6, 14], wide: true, vib: [5.1, 9], body: [[420, 1], [820, 0.6], [2700, 0.1]], a: 0.3, r: 0.45 },
  harp: { wave: string(0.38), fade: (k) => 1.5 / pow(k, 0.8), ring: true },
  guitar: { wave: string(0.13, 0.75), fade: (k) => 1.3 / (1 + 0.16 * k), knock: ['band', 3200, 1.5, 0.004, 0.3], r: 0.06 },
  piano: { wave: string(0.13, 1.1), beside: [-1.4, 1.6], fade: (k) => 1.5 / (1 + 0.3 * k), knock: ['low', 900, 1, 0.012, 0.35], r: 0.07 },
  contrabass: { wave: string(0.21, 0.9), fade: (k) => 0.75 / (1 + 0.16 * k), body: [[150, 0.6], [430, 1], [980, 0.8]], knock: ['band', 1100, 1, 0.012, 0.5], r: 0.05 },
  horn: { wave: reed, vib: [5, 10], body: [[520, 1], [1150, 1], [2500, 0.35]], knock: ['band', 1500, 1, 0.05, 0.2], a: 0.03, r: 0.06 },
  organ: { wave: bars(1, 0.9, 0.7, 0.55, 0, 0.35, 0, 0.3), beside: [-3, 3], vib: [6.3, 9], a: 0.012, r: 0.06 },
  theremin: { wave: bars(1, 0.24, 0.09, 0.03), vib: [5.8, 26], a: 0.09, r: 0.14, glide: 0.1 },
  vibes: { ratios: [[1, 1, 1.6], [4, 0.22, 0.4], [10, 0.05, 0.06]], beside: [-2, 2], ring: true },
  xylophone: { ratios: [[1, 1, 0.13], [3, 0.4, 0.06], [6.2, 0.15, 0.03]], knock: ['band', 2400, 1.5, 0.004, 0.4], ring: true },
  musicbox: { ratios: [[1, 1, 0.9], [2.01, 0.2, 0.5], [5.2, 0.16, 0.16], [8.4, 0.06, 0.07]], ring: true },
  glass: { ratios: [[1, 1, 1.8], [2.32, 0.3, 0.9], [4.25, 0.2, 0.45], [6.63, 0.08, 0.25]], beside: [-3, 3], ring: true },
  bell: { ratios: [[0.5, 0.5, 2.6], [1, 1, 1.9], [1.2, 0.5, 1.3], [1.5, 0.25, 0.9], [2, 0.7, 1.1], [2.67, 0.25, 0.5], [4.1, 0.15, 0.3]], ring: true },
  lead: { wave: saw, beside: [-7, 8], vib: [5, 7], body: [[900, 1], [2600, 0.8]], a: 0.012, r: 0.12, glide: 0.05 },
  pluck: { wave: saw, beside: [-6, 6], fade: (k) => 0.7 / (1 + 0.45 * k), r: 0.08 },
  synthpad: { wave: (k) => 1 / pow(k, 1.25), beside: [-14, -6, 5, 13], wide: true, body: [[350, 1], [1100, 0.5]], a: 0.35, r: 0.6 },
  synthbass: { wave: saw, fade: (k) => 0.9 / (1 + 0.22 * k), body: [[130, 0.5], [420, 1], [1100, 0.8]], a: 0.003, r: 0.04 },
  square: { wave: pulse(0.5), a: 0.002, r: 0.012 },
  pulse: { wave: pulse(0.25), a: 0.002, r: 0.012 },
  triangle: { wave: pulse(0.5), body: [[110, 0.35], [460, 1], [950, 0.8]], a: 0.002, r: 0.012 },
};

// Drums. tones: [Hz, falls to Hz, within s, dies away in s, level]. noise: [filter, Hz, Q, dies away in s, level, starts at s,
// shape: 1 dies away, 8 stands and is cut off, below 0 swells first]. A kit without some drum borrows it from `drums`.
export const KITS = {
  drums: {
    kick: { tones: [[125, 52, 0.02, 0.11, 1], [430, 130, 0.012, 0.035, 0.9]], noise: [['band', 1900, 0.8, 0.007, 1.4]] },
    snare: { tones: [[196, 180, 0.03, 0.06, 0.5], [335, 310, 0.03, 0.04, 0.4]], noise: [['band', 2300, 0.8, 0.07, 1.2], ['band', 5600, 1, 0.045, 0.5]] },
    brush: { noise: [['band', 3000, 1.1, 0.09, 0.8, 0.01]] },
    rim: { tones: [[1650, 1600, 0.01, 0.012, 0.8], [520, 480, 0.01, 0.02, 0.6]], noise: [['band', 2600, 2, 0.006, 0.6]] },
    snap: { noise: [['band', 1900, 2.4, 0.014, 1], ['band', 2500, 1.6, 0.03, 0.7, 0.012]] },
    hat: { noise: [['band', 7400, 1.6, 0.022, 1]] },
    open: { noise: [['band', 7000, 1.6, 0.13, 1]] },
    ride: { tones: [[3150, 3150, 1, 0.12, 0.12], [4620, 4620, 1, 0.1, 0.1]], noise: [['band', 6800, 1.8, 0.09, 0.4], ['band', 5200, 3, 0.012, 0.9]] },
    crash: { noise: [['band', 5600, 0.9, 0.4, 1], ['band', 3400, 0.9, 0.2, 0.6]] },
    tom: { tones: [[170, 98, 0.05, 0.16, 1], [390, 215, 0.04, 0.06, 0.6]], noise: [['band', 1500, 0.8, 0.012, 0.9]] },
    low: { tones: [[112, 66, 0.05, 0.2, 1], [260, 150, 0.04, 0.07, 0.7]], noise: [['band', 1200, 0.8, 0.012, 0.9]] },
    shake: { noise: [['band', 6400, 1.6, 0.03, 1, 0, -1]] },
    jingle: { noise: [['band', 7200, 3, 0.08, 1]], tones: [[6100, 6100, 1, 0.05, 0.12]] },
    tick: { tones: [[2100, 2050, 0.01, 0.018, 1], [1050, 1000, 0.01, 0.03, 0.5]] },
    surf: { noise: [['band', 620, 0.7, 1, 1, 0, -1]] },
  },
  hands: { // a frame drum, struck in the middle and at the rim
    kick: { tones: [[98, 66, 0.03, 0.15, 1], [250, 150, 0.03, 0.06, 0.8]], noise: [['band', 1000, 0.8, 0.012, 1]] },
    snare: { tones: [[232, 190, 0.02, 0.07, 0.8], [470, 420, 0.02, 0.04, 0.6]], noise: [['band', 1900, 0.8, 0.02, 0.9]] },
  },
  machine: {
    kick: { tones: [[190, 47, 0.028, 0.17, 1], [520, 110, 0.012, 0.03, 0.8]], noise: [['band', 2600, 1, 0.005, 1.4]] },
    snare: { tones: [[210, 170, 0.03, 0.09, 0.5]], noise: [['band', 2100, 0.7, 0.17, 1, 0, 8]] },
    tom: { tones: [[230, 92, 0.09, 0.2, 1], [500, 210, 0.06, 0.08, 0.6]], noise: [['band', 1800, 0.8, 0.14, 0.25, 0, 8]] },
    hat: { noise: [['band', 7400, 2, 0.018, 1]] },
  },
  chip: {
    kick: { tones: [[520, 60, 0.022, 0.06, 1]] },
    snare: { noise: [['steps', 9000, 0, 0.05, 1]] },
    hat: { noise: [['steps', 24000, 0, 0.012, 1]] },
    open: { noise: [['steps', 20000, 0, 0.06, 1]] },
    crash: { noise: [['steps', 12000, 0, 0.22, 1]] },
    tom: { tones: [[620, 120, 0.05, 0.07, 1]] },
  },
};
// Heard next to each other these are equally loud: the ear hardly hears what is low, and notices what is high.
const TRIM = { harp: 0.7, bell: 0.7, vibes: 0.85, glass: 0.9, musicbox: 0.8, xylophone: 1.5, contrabass: 1.2, synthbass: 1.2, triangle: 1.1, kick: 1.3, low: 1.3, tom: 1.2, snare: 1.1, hat: 0.6, open: 0.6, ride: 0.6, shake: 0.6, jingle: 0.6, surf: 0.5 };

/**
 * The recording of one note of `f` Hz: its channels, and the second from which it goes round, if it lasts. It pauses after
 * every overtone, so that no frame has to wait for it.
 */
function* voice(sr, f, inst) {
  const lasts = !inst.fade && !inst.ratios;
  const partials = [];
  const add = (hz, level, fade) => {
    level *= resonance(hz, inst.body);
    if (hz < Math.min(7500, sr / 2.2) && Math.abs(level) > 0.01) partials.push([hz, level, fade]);
  };
  if (inst.ratios) for (const [r, level, fade] of inst.ratios) add(f * r, level, fade);
  else for (let k = 1; k <= 40; k++) add(f * k, inst.wave(k), inst.fade?.(k));
  // What lasts is a loop of about two seconds that holds a whole number of waves of every overtone, so it has no seam.
  const loop = lasts ? Math.round((Math.round(2 * f) * sr) / f) : 0;
  const intro = lasts && inst.knock ? Math.round(inst.knock[3] * 6 * sr) : 0;
  const n = lasts ? loop + intro : Math.round(sr * Math.min(2.5, 4.5 * Math.max(...partials.map((p) => p[2]))));
  const beside = inst.beside || [0];
  const d = new Float32Array(lasts ? loop : n);
  for (const [hz, level, fade] of partials) for (const cents of beside) {
    const off = hz * (pow(2, cents / 1200) - 1);
    const w = lasts ? ((Math.round((hz * loop) / sr) + Math.sign(cents) * Math.max(1, Math.round((Math.abs(off) * loop) / sr))) * sr) / loop : hz + off;
    swing(d, (2 * Math.PI * w) / sr, level, fade && fade * sr, lasts && beside.length > 1 ? Math.random() * 6.28 : 0);
    yield;
  }
  const level = 0.1 / loudness(d, sr);
  // vibrato: the loop is read a little ahead and a little behind
  const [rate, cents] = inst.vib || [0, 0];
  const turns = rate ? Math.max(1, Math.round((rate * loop) / sr)) : 0;
  const reach = turns ? ((pow(2, cents / 1200) - 1) * loop) / (2 * Math.PI * turns) : 0;
  // a wide sound has another place of the loop on its right, where the same players are out of step in another way
  const channels = [];
  for (const side of inst.wide ? [0, 0.37] : [0]) {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!lasts) { out[i] = level * d[i] * Math.min(1, (n - i) / (0.4 * n)); continue; } // it ends in silence, however long it would ring
      const x = i + (side + 1) * loop + reach * Math.sin((2 * Math.PI * turns * i) / loop);
      const at = Math.floor(x);
      out[i] = level * (d[at % loop] + (d[(at + 1) % loop] - d[at % loop]) * (x - at));
    }
    if (inst.knock) hiss(out, sr, inst.knock, 0.3);
    channels.push(out);
    yield;
  }
  return { sr, channels, loop: lasts ? intro / sr : null };
}
const resonance = (hz, body) => (body ? body.reduce((s, [f, level]) => s + level / (1 + pow((hz - f) / (0.45 * f), 2)), 0.08) : 1);
/** Add a sine wave that dies away over `fade` samples, or lasts: each sample follows from the two before it. */
function swing(d, w, level, fade, phase) {
  const keep = fade ? Math.exp(-1 / fade) : 1;
  const c = 2 * keep * Math.cos(w);
  const kk = keep * keep;
  let a = (level * Math.sin(phase - w)) / keep;
  let b = (level * Math.sin(phase - 2 * w)) / kk;
  for (let i = 0, n = fade ? Math.min(d.length, fade * 8) : d.length; i < n; i++) {
    const y = c * a - kk * b;
    d[i] += y;
    b = a;
    a = y;
  }
}
/** Effective level of its loudest tenth of a second. */
function loudness(d, sr) {
  const w = Math.round(sr / 10);
  let top = 1e-9;
  for (let from = 0; from < d.length; from += w) {
    let e = 0;
    for (let i = from; i < Math.min(from + w, d.length); i++) e += d[i] * d[i];
    top = Math.max(top, e / w);
  }
  return Math.sqrt(top);
}
/** Add noise through a filter. */
function hiss(d, sr, [kind, f, q, fade, level, from = 0, shape = 1], scale = 1) {
  const k = 2 * Math.sin((Math.PI * Math.min(f, sr / 6.5)) / sr);
  let low = 0;
  let band = 0;
  let held = 0;
  for (let i = Math.round(from * sr); i < d.length; i++) {
    const t = i / sr - from;
    if (t > fade * 7) break;
    let x = Math.random() * 2 - 1;
    if (kind === 'steps') { // the noise of an old sound chip: it stands still between its few steps
      if (i % Math.max(1, Math.round(sr / f)) === 0) held = x > 0 ? 1 : -1;
      x = held;
    } else {
      low += k * band;
      const high = x - low - band / q;
      band += k * high;
      x = kind === 'low' ? low : kind === 'band' ? band : high;
    }
    const env = shape < 0 ? (t / fade) * Math.exp(1 - t / fade) : Math.exp(-pow(t / fade, shape));
    d[i] += x * env * level * scale;
  }
}
function* drum(sr, { tones = [], noise = [] }) {
  if (noise.every((n) => n[1] < 2000)) sr /= 2;
  const d = new Float32Array(Math.round(sr * Math.max(...tones.map((t) => t[3] * 6), ...noise.map((n) => (n[5] || 0) + n[3] * (n[6] > 1 ? 1.4 : n[6] < 0 ? 7 : 6)))));
  for (const [f, f2, fall, fade, level] of tones) {
    let turn = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      d[i] += level * Math.sin(2 * Math.PI * turn) * Math.exp(-t / fade);
      turn += (f2 + (f - f2) * Math.exp(-t / fall)) / sr;
    }
    yield;
  }
  for (const n of noise) yield hiss(d, sr, n);
  const level = 0.1 / loudness(d, sr);
  for (let i = 0; i < d.length; i++) d[i] *= level * Math.min(1, (d.length - i) / 200);
  return { sr, channels: [d], loop: null };
}

// ---- from the page to the band ------------------------------------------------
const CHORD = /^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(o|\+)?(maj7|m7b5|dim7|7|6|9|add9|sus2|sus4|5)?$/;
const TAIL = { 7: [10], maj7: [11], 6: [9], 9: [10, 14], add9: [14] };
const plain = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const split = (text) => text.slice(0, 6000).trim().split('|').map((bar) => bar.trim().split(/\s+/).filter(Boolean));

/** 'VI7' in semitones above the key, lowest note first. */
function chordOf(sign, scale) {
  const m = CHORD.exec(sign);
  if (!m) return null;
  const [, shift, numeral, third, tail] = m;
  const root = scale[['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(numeral.toUpperCase())] + (shift === 'b' ? -1 : shift === '#' ? 1 : 0);
  const major = numeral === numeral.toUpperCase();
  let notes = [0, major ? 4 : 3, 7];
  if (third === 'o' || tail === 'm7b5' || tail === 'dim7') notes = [0, 3, 6];
  if (third === '+') notes = [0, 4, 8];
  if (tail === 'sus2') notes = [0, 2, 7];
  if (tail === 'sus4') notes = [0, 5, 7];
  if (tail === '5') notes = [0, 7];
  if (tail === 'm7b5') notes.push(10);
  if (tail === 'dim7') notes.push(9);
  if (Object.hasOwn(TAIL, tail)) notes.push(...TAIL[tail]);
  return { sign, root, notes };
}

/**
 * Turn a song into what is played on every beat of its parts. Whatever is wrong is left out, and `report` hears about it in
 * words that begin with the place: verse "lead", bar 3.
 */
export function compile(song, sound, report = () => {}) {
  song = plain(song);
  const strange = (o, words, where) => { for (const k of Object.keys(o)) if (!words.includes(k)) report(`${where} ${JSON.stringify(k)}: means nothing here. There are: ${words.join(', ')}`); };
  strange(song, SONG, 'music');
  const scale = sound.scale === 'minor' ? SCALES.minor : SCALES.major;
  const root = Number.isFinite(sound.root) ? sound.root : 60;
  const number = (key, lo, hi, normal) => {
    if (song[key] === undefined) return normal;
    if (Number.isFinite(song[key]) && song[key] >= lo && song[key] <= hi) return song[key];
    report(`music "${key}": has to be a number from ${lo} to ${hi}`);
    return normal;
  };
  const beats = Math.round(number('beats', 2, 12, 4));
  const late = 0.5 + number('swing', 0, 1, 0) / 6; // where in the beat its second half begins
  const known = (table, name, where, normal) => {
    if (typeof name === 'string' && Object.hasOwn(table, name)) return name;
    report(`${where}: nobody called ${JSON.stringify(name)} plays here. There are: ${Object.keys(table).join(', ')}`);
    return normal;
  };

  /** The signs of a line with the beat each begins and ends on: { sign, at, end, loud }. A held note is one sign. */
  const read = (text, length, where, good) => {
    if (typeof text !== 'string') { report(`${where}: has to be a line of text`); return []; }
    const lines = split(text);
    if (lines.length * beats > length) report(`${where}: has ${lines.length} bars, and only ${length / beats} are played`);
    const out = [];
    let on = false;
    for (let bar = 0; bar * beats < length; bar++) {
      const signs = lines[bar % lines.length];
      const wrong = (what) => { if (bar < lines.length) report(`${where}, bar ${bar + 1}: ${what}`); };
      if (!signs.length) wrong('is empty. A rest is a dot');
      if (signs.length > 64) wrong('has more than 64 signs');
      const each = beats / Math.max(1, signs.length);
      const swung = [0.5, 0.25, 0.125].includes(each);
      const time = (i) => {
        const t = i * each;
        const x = t % 1;
        return bar * beats + t + (swung ? (x < 0.5 ? x * 2 * late : late + (x - 0.5) * 2 * (1 - late)) - x : 0);
      };
      signs.slice(0, 64).forEach((sign, i) => {
        if (sign === '-') { if (on) out.at(-1).end = time(i + 1); return; }
        on = sign !== '.' && good(sign);
        if (on) out.push({ sign, at: time(i), end: time(i + 1), loud: time(i) % beats === 0 ? 1 : time(i) % 1 === 0 ? 0.92 : 0.82 });
        else if (sign !== '.') wrong(`${JSON.stringify(sign)} means nothing here`);
      });
    }
    return out;
  };

  const NOTE = /^([#b]?)([1-9])('{0,2}|,{0,2})$/;
  const pitch = (sign, steps) => { // semitones above the root that `steps` are counted from
    const [, shift, n, octave] = NOTE.exec(sign);
    return steps(+n - 1) + (shift === '#' ? 1 : shift === 'b' ? -1 : 0) + 12 * (octave[0] === ',' ? -octave.length : octave.length);
  };
  const inKey = (n) => scale[n % 7] + 12 * Math.floor(n / 7);
  const fold = (note, from) => from + ((((root + note - from) % 12) + 12) % 12);

  /** The same chord nearest to where the hands are: every finger moves as little as it can. */
  let hands = [55, 60, 64];
  const voicing = (chord) => {
    let best = null;
    const pcs = chord.notes.slice(0, 4);
    for (let turn = 0; turn < pcs.length; turn++) {
      const notes = [];
      let low = 51;
      for (let i = 0; i < pcs.length; i++) notes.push((low = fold(chord.root + pcs[(turn + i) % pcs.length], low + 1)));
      const cost = notes.reduce((s, n) => s + Math.min(...hands.map((h) => Math.abs(h - n))), 0) + Math.max(0, notes.at(-1) - 71) * 2;
      if (!best || cost < best.cost) best = { notes, cost };
    }
    return (hands = best.notes);
  };

  const parts = new Map();
  const compilePart = (name, part, band) => {
    strange(part, PART, name);
    const spans = [];
    const lines = typeof part.chords === 'string' ? split(part.chords).slice(0, 64) : [];
    if (!lines.length) report(`parts "${name}": needs "chords". They say how long it is`);
    lines.forEach((signs, bar) => signs.forEach((sign, i) => {
      const chord = chordOf(sign, scale);
      if (!chord) report(`${name} "chords", bar ${bar + 1}: ${JSON.stringify(sign)} is no chord`);
      const at = bar * beats + (i * beats) / signs.length;
      const last = spans.at(-1);
      if (last && (!chord || last.chord.sign === chord.sign)) last.end = at + beats / signs.length;
      else if (chord) spans.push({ chord, at, end: at + beats / signs.length });
    }));
    const length = lines.length * beats;
    if (!spans.length) return null;
    spans[0].at = 0;
    spans.at(-1).end = length;
    const chordAt = (t) => (spans.find((s) => t < s.end - 1e-6) || spans.at(-1)).chord;
    const on = Array.from({ length }, () => []);
    const put = (at, event) => {
      const beat = Math.floor(at + 1e-6);
      event.at = at - beat;
      on[beat].push(event);
      return event;
    };
    for (const line of ['lead', 'second', 'arp', 'bass']) {
      if (part[line] === undefined) continue;
      const { inst, gain } = band[line];
      const { glide } = BAND[inst];
      let last = null;
      for (const s of read(part[line], length, `${name} "${line}"`, (x) => NOTE.test(x))) {
        let note;
        if (line === 'lead' || line === 'second') note = 60 + (root % 12) + pitch(s.sign, inKey);
        else {
          const chord = chordAt(s.at);
          const own = [0, 0, chord.notes.find((n) => n > 1 && n < 6) ?? 4, 0, chord.notes.find((n) => n > 5 && n < 9) ?? 7, 0, chord.notes.find((n) => n > 8 && n < 12)];
          const base = scale.includes(chord.root) ? scale.indexOf(chord.root) : 0;
          note = fold(chord.root, line === 'bass' ? 33 : 55) + pitch(s.sign, (n) => (n % 7 && own[n % 7]) || inKey(base + (n % 7)) - inKey(base)) + (s.sign.match(/[89]/) ? 12 : 0);
        }
        if (glide && last && last.note !== note && Math.abs(last.to - s.at) < 1e-6) { // tied to the note before: slide there
          last.event.slides.push([s.at - last.at, note]);
          last.event.len = s.end - last.at;
          Object.assign(last, { note, to: s.end });
          continue;
        }
        const event = put(s.at, { line, inst, note, len: s.end - s.at, gain: gain * s.loud, slides: [] });
        last = { event, note, at: s.at, to: s.end };
      }
    }
    if (part.pad !== undefined) for (const s of read(part.pad, length, `${name} "pad"`, (x) => /^[xXo]$/.test(x))) {
      for (const span of spans) {
        const from = Math.max(s.at, span.at);
        const to = Math.min(s.end, span.end);
        if (to - from > 0.01) for (const note of voicing(span.chord)) put(from, { line: 'pad', inst: band.pad.inst, note, len: to - from, gain: band.pad.gain * HIT[s.sign] * 0.8, slides: [] });
      }
    }
    for (const [name2, line] of Object.entries(plain(part.drums))) for (const e of drums(line, length, `${name} ${JSON.stringify(name2)}`, name2, band.drums)) put(e.at, e);
    return { length, on, chords: Array.from({ length }, (_, i) => chordAt(i)), sounds: [...new Set(on.flat().map(soundOf))] };
  };
  const HIT = { o: 0.45, x: 0.8, X: 1.1 };
  const drums = (line, length, where, name, { inst, gain }) => {
    const drum = known({ ...KITS.drums, ...KITS[inst] }, name, where, null);
    return drum ? read(line, length, where, (x) => /^[xXo]$/.test(x)).map((s) => ({ line: 'drums', inst, drum, at: s.at, gain: gain * HIT[s.sign] })) : [];
  };
  const players = (from, where, normal) => {
    const band = { ...normal };
    strange(plain(from), Object.keys(LINES), where);
    for (const [line, who] of Object.entries(plain(from))) {
      if (!Object.hasOwn(LINES, line)) continue;
      const [name, gain = 1] = Array.isArray(who) ? who : [who];
      const fine = Number.isFinite(gain) && gain >= 0 && gain <= 3;
      if (!fine) report(`${where} "${line}": the volume has to be a number from 0 to 3`);
      band[line] = { inst: known(line === 'drums' ? KITS : BAND, name, `${where} "${line}"`, normal[line].inst), gain: fine ? gain : 1 };
    }
    return band;
  };
  const player = (inst) => ({ inst, gain: 1 });
  const band = players(song.band, 'band', { lead: player('pluck'), second: player('strings'), arp: player('harp'), pad: player('strings'), bass: player('contrabass'), drums: player('drums') });
  for (const [name, part] of Object.entries(plain(song.parts)).slice(0, 32)) {
    const made = compilePart(name, plain(part), players(plain(part).band, name, band));
    if (made) parts.set(name, made);
  }
  const fill = Array.from({ length: beats }, () => []);
  for (const [name, line] of Object.entries(plain(song.fill))) for (const e of drums(line, beats, `fill ${JSON.stringify(name)}`, name, band.drums)) fill[Math.floor(e.at + 1e-6)].push({ ...e, at: e.at % 1 });

  const play = {};
  strange(plain(song.play), SCENES, 'play');
  for (const [scene, list] of Object.entries(plain(song.play))) {
    if (!SCENES.includes(scene)) continue;
    const names = typeof list === 'string' ? list.trim().split(/\s+/) : [];
    if (!names.length) report(`play "${scene}": has to be a line of parts, like "verse verse chorus"`);
    for (const n of names) if (!parts.has(n)) report(`play "${scene}": there is no part ${JSON.stringify(n)}`);
    const good = names.filter((n) => parts.has(n)).slice(0, 64);
    if (good.length) play[scene] = good;
  }
  if (plain(song.play).play === undefined) report('music "play": needs "play", the parts that are heard while a ball is in play');
  play.chapter ??= play.play;
  play.multi ??= play.chapter;
  // every recording the band needs, the first ones first: its parts, and what tick(), next() and close() add to them
  const sounds = new Set([...SCENES.flatMap((s) => play[s] || []).flatMap((n) => parts.get(n).sounds), ...fill.flat().map(soundOf), `${band.drums.inst} tick`, `${band.drums.inst} kick`, `${band.bass.inst} 36`, `${band.bass.inst} 48`]);
  return { bpm: number('bpm', 40, 220, 110), beats, echo: number('echo', 0.1, 2, 0), gain: number('gain', 0, 2, 1), parts, fill, play, band, sounds };
}

/** What is wrong with a song, in words for its author. */
export function problems(song, sound = {}) {
  if (plain(song) !== song) return ['"sound.music": has to be { … }'];
  const out = [];
  try {
    compile(song, sound, (what) => out.push(what));
  } catch (e) {
    out.push(`"sound.music": ${e.message}`);
  }
  return out;
}

// ---- the sequencer --------------------------------------------------------------
export class Music {
  constructor(engine) {
    this.e = engine;
    this.look = () => null;
    this.wish = null; // the scene that a plugin wants
    this.pace = 1; // how fast time runs on the table
    this.made = new Map(); // sounds of the band that are ready to be played
    this.quiet = 0; // when the last fanfare is over
    this.set(null);
  }

  /** Another machine, another song. */
  set(song) {
    const { root, scale } = this.e.skin || {};
    const id = song && JSON.stringify([song, root, scale]);
    if (id && id === this.id) return;
    this.halt();
    this.id = id;
    this.song = null;
    this.gone = {}; // how far through its list each scene is
    try {
      if (song) this.song = compile(song, this.e.skin);
    } catch (e) {
      console.warn('[music]', e);
    }
    if (this.song) {
      this.job = null;
      for (const key of this.made.keys()) if (!this.song.sounds.has(key)) this.made.delete(key);
      this.toMake = [...this.song.sounds].filter((key) => !this.made.has(key));
      this.level();
    }
  }
  /** `look` says what the game is up to: one of the scenes, 'hurry' for a chapter that is about to end, or null for silence. */
  watch(look) {
    this.look = look;
    if (this.timer) return;
    this.timer = setInterval(() => {
      try {
        this.tick();
      } catch (e) {
        console.error('[music]', e);
        this.set(null);
      }
    }, 60);
    this.timer.unref?.();
  }
  /** The scene to play while a ball is played, whatever the game is up to. null: the one that fits it again. */
  want(scene) {
    this.wish = SCENES.includes(scene) ? scene : null;
  }
  has(scene) {
    return !!this.song?.play[scene] && !!this.e.musicVolume;
  }
  level() {
    if (!this.vol) return;
    this.vol.gain.setTargetAtTime(this.e.musicVolume * LEVEL * (this.song?.gain ?? 1), this.e.ctx.currentTime, 0.05);
  }
  /** Step back while something else has to be heard. */
  duck(from, until) {
    this.quiet = Math.max(this.quiet, until);
    if (!this.low) return;
    this.low.gain.cancelScheduledValues(from);
    this.low.gain.setTargetAtTime(0.35, from, 0.04);
    this.low.gain.setTargetAtTime(1, this.quiet, 0.3);
  }

  /** Notes of the chord that sounds at `t`, as semitones above the key, or of the home chord while there is no music. */
  chord(t) {
    const now = this.part && t >= this.at ? this.part.chords[Math.min(this.part.length - 1, Math.floor(this.pos + (t - this.at) / this.beat + 0.05))] : this.heard?.findLast((h) => h.at <= t + 0.02)?.chord;
    if (!now) return this.e.skin.scale === 'minor' ? [0, 3, 7] : [0, 4, 7];
    return now.notes.slice(0, 3).map((n) => (((now.root + n) % 12) + 12) % 12).sort((a, b) => a - b);
  }
  /** When the i-th note of a run sounds, seconds after its first at `t0`: the first at once, the others in step with the music. */
  step(i, gap, t0) {
    if (!this.part || !i) return i * gap;
    const unit = [1, 1 / 2, 1 / 3, 1 / 4, 1 / 6, 1 / 8].map((n) => n * this.beat).reduce((a, b) => (Math.abs(b - gap) < Math.abs(a - gap) ? b : a));
    let first = (((this.at - t0) % unit) + unit) % unit;
    if (first < unit / 2) first += unit;
    return first + (i - 1) * unit;
  }

  // The band: → place → a little less where flippers and bumpers speak → steps back → volume → the same room as the machine.
  wire() {
    const { e } = this;
    const c = e.ctx;
    this.vol = e.gain(0);
    this.low = e.gain(1);
    const eq = c.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 1400;
    eq.Q.value = 0.6;
    eq.gain.value = -4;
    eq.connect(this.low).connect(this.vol).connect(e.bus);
    this.strips = {};
    for (const [line, pan] of Object.entries(LINES)) {
      const s = pan && c.createStereoPanner ? c.createStereoPanner() : e.gain(1);
      if (s.pan) s.pan.value = pan;
      s.connect(eq);
      this.strips[line] = s;
    }
    this.delay = c.createDelay(2);
    this.back = e.gain(0);
    this.strips.lead.connect(this.delay).connect(this.back).connect(this.strips.second);
    this.back.connect(this.delay);
    this.level();
  }

  /** Make a recording. Half the detail of the sound card will do for all but the brightest drums. */
  *record(key) {
    const [inst, what] = key.split(' ');
    const { ctx } = this.e;
    const made = Number(what) ? yield* voice(ctx.sampleRate / 2, midi(+what), BAND[inst]) : yield* drum(ctx.sampleRate, KITS[inst][what] || KITS.drums[what]);
    const buffer = ctx.createBuffer(made.channels.length, made.channels[0].length, made.sr);
    made.channels.forEach((d, i) => buffer.getChannelData(i).set(d));
    this.made.set(key, { buffer, loop: made.loop });
  }
  /** Go on with the recordings the song is going to need, for a few thousandths of a second. */
  prepare(ms) {
    for (const end = performance.now() + ms; (this.job || this.toMake.length) && performance.now() < end;) {
      this.job ??= this.record(this.toMake.shift());
      if (this.job.next().done) this.job = null;
    }
  }
  sound(key) {
    if (!this.made.has(key)) for (const step of this.record(key)) void step;
    return this.made.get(key);
  }

  /** One note or one stroke of a drum, `t` seconds on the clock of the sound card. */
  strike(ev, t) {
    if (this.living.length >= LIVING) return;
    const c = this.e.ctx;
    const { buffer, loop } = this.sound(soundOf(ev));
    const string = !ev.drum && BAND[ev.inst].ring && `${ev.line} ${ev.note}`;
    if (string) for (const n of this.living) if (n.string === string && n.end > t) this.damp(n, t, 0.01); // struck again, it no longer sounds as before
    const src = c.createBufferSource();
    src.buffer = buffer;
    const g = this.e.gain(0);
    const peak = ev.gain * (TRIM[ev.drum || ev.inst] ?? 1);
    let end = t + buffer.duration;
    if (ev.drum) g.gain.setValueAtTime(peak, t);
    else {
      const { a = 0, r = 0.1, ring, glide = 0 } = BAND[ev.inst];
      const rate = (note) => pow(2, (note - base(ev.note)) / 12);
      src.playbackRate.setValueAtTime(rate(ev.note), t);
      for (const [at, note] of ev.slides) src.playbackRate.setTargetAtTime(rate(note), t + at * this.beat, glide / 3);
      if (loop != null) {
        src.loop = true;
        src.loopStart = loop;
        src.loopEnd = buffer.duration;
      }
      if (a) g.gain.setTargetAtTime(peak, t, a / 3); else g.gain.setValueAtTime(peak, t);
      if (ring) end = t + buffer.duration / rate(ev.note);
      else {
        end = t + ev.len * this.beat;
        g.gain.setTargetAtTime(0, end, r / 3);
        end += r * 2.5;
      }
    }
    src.connect(g).connect(this.strips[ev.line]);
    src.start(t);
    src.stop(end);
    this.living.push({ src, g, at: t, end, string });
  }
  /** A note dies away at `t`; one that was only planned never begins. */
  damp(n, t, fade) {
    n.g.gain.setTargetAtTime(0, t, fade);
    n.src.stop((n.end = n.at < t ? t + fade * 6 : n.at));
  }
  cut(t, fade = 0.05) {
    for (const n of this.living) if (n.end > t) this.damp(n, t, fade);
  }
  halt() {
    if (this.part) {
      this.cut(this.e.ctx.currentTime, 0.02);
      this.back.gain.setTargetAtTime(0, this.e.ctx.currentTime, 0.02);
    }
    this.part = null;
    this.scene = null;
    this.turn = null;
    this.living ??= [];
    this.heard = [];
  }

  // Everything is planned a quarter of a second ahead on the clock of the sound card, so a late frame is not heard.
  tick() {
    const { e, song } = this;
    if (!song?.play.play || !e.ready || e.paused.size) return;
    if (e.muted || !e.musicVolume) { this.halt(); return; }
    if (!this.vol) this.wire();
    const now = e.ctx.currentTime;
    this.prepare(this.part ? 3 : 8);
    this.living = this.living.filter((n) => n.end > now);
    this.heard = this.heard.filter((h, i, all) => !all[i + 1] || all[i + 1].at > now - 1);
    const what = this.look();
    this.hurry = what === 'hurry';
    const scene = this.hurry ? 'chapter' : song.play[what] ? what : null;
    if (!this.part) {
      if (!scene || scene === this.scene) { if (!scene && this.scene !== 'over') this.scene = null; return; }
      if (song.parts.get(song.play[scene][this.gone[scene] ?? 0])?.sounds.some((key) => !this.made.has(key))) return; // the band is still tuning
      this.at = Math.max(now + 0.06, this.quiet); // after the fanfare
      if (song.echo) this.delay.delayTime.value = Math.min(2, (song.echo * 60) / song.bpm);
      this.back.gain.setTargetAtTime(song.echo ? 0.3 : 0, this.at, 0.01);
      this.begin(scene);
    }
    while (this.part && this.at < now + LOOK) this.next(scene, this.at >= now - 0.02);
  }
  /** The next part of the scene's list. */
  begin(scene) {
    const list = this.song.play[scene];
    if (scene !== this.scene && scene === 'over') this.gone.over = 0;
    const i = this.gone[scene] ?? 0;
    this.scene = scene;
    this.turn = null;
    this.pos = 0;
    this.part = i < list.length ? this.song.parts.get(list[i]) : null; // only the ending ever ends
    this.gone[scene] = scene === 'over' ? i + 1 : (i + 1) % list.length;
  }
  /** Plan the beat at `this.at`; one that is already over is only counted. */
  next(scene, audible) {
    const { song } = this;
    const bar = this.pos % song.beats;
    this.beat = 60 / song.bpm / (this.hurry ? HURRY : 1) / Math.max(0.5, Math.min(1.5, this.pace)); // in slow motion it drags as well
    if (scene !== this.scene && this.turn == null && (scene || this.scene !== 'over')) {
      if (!scene) { this.close(audible); return; }
      this.turn = bar ? song.beats - bar : song.beats % 2 ? song.beats : song.beats / 2; // to the bar line; if that has just been passed, half a bar, or in a waltz a whole one
    }
    if (this.turn === 0) {
      this.turn = null;
      if (!scene) { this.close(audible); return; }
      if (scene !== this.scene) this.cut(this.at);
      if (scene !== this.scene || this.pos >= this.part.length) this.begin(scene);
    }
    if (audible) {
      const filled = this.turn && song.fill.some((b) => b.length);
      for (const ev of this.part.on[this.pos]) if (!(filled && ev.drum)) this.strike(ev, this.at + ev.at * this.beat);
      if (filled) for (const ev of song.fill[song.beats - this.turn]) this.strike(ev, this.at + ev.at * this.beat);
      if (this.hurry) for (const at of [0, 0.5]) this.strike({ line: 'drums', inst: song.band.drums.inst, drum: 'tick', gain: at ? 0.5 : 0.8 }, this.at + at * this.beat);
    }
    this.heard.push({ at: this.at, chord: this.part.chords[this.pos] });
    this.at += this.beat;
    if (this.turn) this.turn--;
    if (++this.pos >= this.part.length && this.turn !== 0) this.begin(this.scene);
  }
  /** The ball is gone: one last note, and silence. */
  close(audible) {
    this.cut(this.at);
    const { bass, drums } = this.song.band;
    const root = this.e.skin.root + this.part.chords[Math.min(this.pos, this.part.length - 1)].root;
    if (audible) {
      this.strike({ line: 'bass', inst: bass.inst, note: 33 + ((((root - 33) % 12) + 12) % 12), len: 1.5, gain: bass.gain, slides: [] }, this.at);
      this.strike({ line: 'drums', inst: drums.inst, drum: 'kick', gain: drums.gain }, this.at);
    }
    this.heard.push({ at: this.at, chord: null });
    this.part = null;
    this.scene = null;
  }
}
const base = (note) => 12 * Math.round(note / 12); // recordings are made of every C and bent to the notes around it
const soundOf = (ev) => `${ev.inst} ${ev.drum || base(ev.note)}`;
