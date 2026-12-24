// The soundtracks of the four themed machines. tools/make-machines.mjs copies each into the skin of its machine, as sound.music.
// How a song is written down is explained at the top of src/core/music.js. All tunes are our own, apart from "Shave and a
// Haircut" (1899) at the end of the diner's.

// A storm at sea and a lighthouse: a jig in A minor, twelve quick notes to the bar. At the plunger the swell and a bell buoy.
const beaconPoint = {
  bpm: 92,
  beats: 4,
  band: { lead: 'whistle', second: ['concertina', 0.75], arp: ['harp', 0.8], pad: ['strings', 0.6], bass: 'contrabass', drums: 'hands' },
  parts: {
    swell: {
      chords: 'i | i | VI | VII | i | III | VI | v',
      arp: '1 3 5 8 5 3 1 3 5 8 5 3 | 1 3 5 8 5 3 1 - - - - -',
      pad: 'o - - -',
      second: '. . . . | . . 5, - | . . . . | . . 2, - | . . . . | . . 3, - | . . . . | . . 5, -',
      band: { second: ['bell', 0.4], pad: ['strings', 0.6] },
      drums: { surf: 'x . . . | . . . .' },
    },
    tune: {
      chords: 'i | VII | VI | VII | i | VII | VI VII | i',
      lead: `5 - 5 5 4 3 3 - 2 1 - -     | 2 - 2 2 3 4 4 - 2 7, - - | 1 - 1 1 2 3 3 - 4 5 - 6 | 5 - - 4 - - 2 - - - - .
           | 5 - 5 5 4 3 3 - 2 1 - -     | 2 - 2 2 3 4 4 - 5 7 - -  | 1' - 7 6 - 5 4 - 3 2 - 4 | 3 - 2 1 - - 1 - - - . .`,
      bass: '1 - - 5 - - 1 - - 5 - 1',
      arp: ". . . . . . . . . . . . | . . . . . . 5 8 3' 8 5 3",
      drums: { kick: 'x . . . . . x . . . . o', snare: '. . . x . . . . o x . .', shake: 'x o o x o o x o o x o o' },
    },
    answer: {
      chords: 'VI | VII | i | i | VI | VII | VI VII | i',
      lead: `1' - - 1' - 7 6 - - - - - | 7 - - 7 - 6 5 - 4 2 - - | 5 - - 5 - 4 3 - 2 1 - - | 1 - 2 3 - 4 5 - - - - .
           | 6 - - 6 - 5 4 - 3 1 - -   | 7 - - 7 - 1' 2' - - 7 - - | 1' - 7 6 - 5 4 - 5 7 - 2' | 1' - - - - - - - - . . .`,
      second: `. . . . . . 3 - - - - - | . . . . . . 2 - - 7, - - | . . . . . . 1 - - 5, - - | . . . . . . 3 - 2 1 - -
             | . . . . . . 1 - - 6, - - | . . . . . . 4 - - 2 - - | 3 - - - - - 2 - - - - - | 3 - - 5 - - 3 - - 1 - -`,
      bass: '1 - - 5 - - 1 - 1 5 - 1',
      pad: 'x - - -',
      drums: { kick: 'x . . . . x x . . . . o', snare: '. . . x . . . . o x . o', shake: 'x o o x o o x o o x o o', jingle: '. . . x . . . . . x . .' },
    },
    calm: {
      chords: 'iv | VII | III | VI | iv | i | VII | v',
      second: `4, - - 6, - - 1 - - 7, - 6, | 7, - - 2 - - 4 - - - - . | 3 - - 5 - - 7 - - 5 - 3 | 1 - - 3 - - 6 - - - - .
             | 6 - 5 4 - 3 1 - - 4 - -     | 5 - 4 3 - 2 1 - - 3 - -  | 2 - 1 7, - 1 2 - 3 4 - - | 5 - - 2 - - 7, - - - - .`,
      arp: '1 3 5 8 5 3 1 3 5 8 5 3',
      pad: 'o - - -',
      bass: '1 - - - - - 5 - - - - -',
      band: { second: 'concertina', arp: ['harp', 0.55] },
      drums: { kick: 'x . . . . . o . . . . .', shake: 'o . . o . . o . . o . .', surf: 'o . . . | . . . . | . . . . | . . . .' },
    },
    storm: {
      chords: 'i | i | iv | iv | VI | VI | VII | v',
      lead: `1 2 3 1 2 3 5 - - - - - | . . . . . . 4 3 2 1 - - | 4 5 6 4 5 6 1' - - - - - | . . . . . . 7 6 5 4 - -
           | 6 - 5 6 - 1' 3' - - 1' - - | 6 - - - - - 3 - 4 6 - - | 7 - 6 7 - 2' 4' - - 2' - - | 5' - - 2' - - 7 - - 5 - -`,
      second: '. | 1 - - - - - - - - - - - | . | 4 - - - - - - - - - - - | . | . | . | .',
      bass: '1 1 1 1 1 1 5 1 1 1 1 1',
      pad: 'x . x x . . x . x x . .',
      drums: { kick: 'X . o x . o X . o x . o', low: '. o . . o . . o . . o x', snare: '. . . X . . . . . X . o', shake: 'x x x x x x x x x x x x', surf: 'x . . . | . . . . | . . . . | . . . .' },
      band: { lead: ['fiddle', 1.2], second: ['choir', 0.7] },
    },
    gale: {
      chords: 'i | VII | VI | VII | i | VII | VI VII | i',
      lead: `5 - 5 5 4 3 3 - 2 1 - -     | 2 - 2 2 3 4 4 - 2 7, - - | 1 - 1 1 2 3 3 - 4 5 - 6 | 5 - - 4 - - 2 - - - - .
           | 5 - 5 5 4 3 3 - 2 1 - -     | 2 - 2 2 3 4 4 - 5 7 - -  | 1' - 7 6 - 5 4 - 3 2 - 4 | 3 - 2 1 - - 1 - - - . .`,
      second: `3 - 3 3 2 1 1 - 7, 5, - -   | 7, - 7, 7, 1 2 2 - 7, 4, - - | 6, - 6, 6, 7, 1 1 - 2 3 - 4 | 2 - - 2 - - 7, - - - - .
             | 3 - 3 3 2 1 1 - 7, 5, - -   | 7, - 7, 7, 1 2 2 - 3 4 - -   | 6 - 5 4 - 3 2 - 1 7, - 2   | 1 - 7, 5, - - 5, - - - . .`,
      arp: "1 3 5 8 5 3 1 3 5 8 5 3'",
      bass: '1 . 1 5 . 1 1 . 1 5 1 5',
      pad: 'x - - -',
      band: { lead: ['fiddle', 1.4], second: ['whistle', 0.6], arp: ['harp', 0.6] },
      drums: { kick: 'X . . x . . X . . x . o', snare: '. o . X . o . o . X o o', shake: 'x o x x o x x o x x o x', jingle: 'o . . x . . o . . x . .', crash: 'x . . . | . | . | .' },
    },
    harbour: {
      chords: 'VI | VII | i | i',
      lead: "1' - - 1' - 7 6 - - 6 - - | 7 - - 7 - 1' 2' - - 2' - - | 1' - - - - - - - - - - - | - - - - - - - - - - - .",
      second: '3 - - 3 - - 1 - - 1 - - | 4 - - 4 - - 4 - - 4 - - | 3 - - - - - - - - - - - | - - - - - - - - - - - .',
      arp: '. | . | 1 3 5 8 5 3 1 - - - - - | .',
      bass: '1 - - 1 - - 1 - - 1 - - | 1 - - 1 - - 1 - - 1 - - | 1 - - - - - - - - - - - | - - - - . . . . . . . .',
      pad: 'x - - - | x - - - | x - - - | - - - -',
      drums: { kick: 'x . . . . . x . . . . . | x . . x . . x . . x . . | X . . . . . . . . . . . | .', surf: '. | . | x . . . | .' },
    },
  },
  fill: { kick: 'x . . . . . x . . . . .', snare: '. . . x . . o x x X x X', low: '. . . . . . x . . x . .' },
  play: { wait: 'swell', play: 'tune answer tune calm answer', chapter: 'storm', multi: 'gale answer', over: 'harbour' },
};

// A haunted house at midnight, on tiptoe: a swinging walk in D minor, with finger snaps, a theremin and dancing bones.
const hollowManor = {
  bpm: 116,
  swing: 1,
  band: { lead: ['vibes', 1.2], second: ['choir', 0.6], arp: ['musicbox', 0.55], pad: ['organ', 0.4], bass: 'contrabass', drums: 'drums' },
  parts: {
    tiptoe: {
      chords: 'i | i | iv | V7',
      bass: '1 . 3 . 4 b5 4 3 | 1 . 3 . 4 b5 4 3 | 1 . 3 . 4 b5 4 3 | 1 . 3 . 5 . 3 .',
      drums: { snap: '. x . x', tick: 'o . . . o . . .' },
      second: '. | . | . | . . . . 5, - - -',
      band: { second: ['bell', 0.4] },
    },
    prowl: {
      chords: 'i | i | iv | iv | V7 | V7 | i | i V7',
      lead: `5 . b5 5 . 3 . .     | . . b5 5 . 3 2 1 | 6 . 5 6 . 4 . . | . . 5 6 . 4 3 1
           | #7 . 6 #7 . 5 . .   | . . 6 5 . 4 3 2 | 1 . 3 5 . b5 4 3 | 1 . . . . 5, #7, .`,
      bass: '1 . 3 . 4 b5 4 3',
      drums: { snap: '. x . x', ride: 'x . x o x . x o', kick: 'o . . . o . . .', brush: '. . o . . . o .' },
    },
    phantom: {
      chords: 'VI | VI | III | III | iv | iv | V7 | V7',
      lead: `3' - - - - - 2' 1' | 6 - - - . . . . | 7 - - - - - 6 5 | 3 - - - . . . .
           | 6 - - - - - 5 4   | 1' - - - - - 6 - | 5 - #7 - 2' - 4' - | 5' - - - b5' - 4' -`,
      bass: '1 . 3 . 5 . 3 .',
      pad: '. . x . . . x .',
      arp: "5 3 1 3 5 8 5 3",
      band: { lead: 'theremin' },
      drums: { brush: '. . x . . . x .', ride: 'x . o . x . o .', kick: 'x . . . x . . .' },
    },
    bones: {
      chords: 'i VII | VI V7 | i VII | VI V7 | iv | i | V7 | i',
      lead: `1' . 5 3 7 . 4 2      | 6 . 3 1 5 . 2 #7, | 1' 1' 5 3 7 7 4 2 | 6 6 3 1 5 5 2 #7,
           | 4 . 6 . 1' . 6 4      | 3 . 5 . 1' . 5 3  | 2 . #7, . 5 . 4 2 | 1 . . . 1' . . .`,
      bass: '1 . . 1 1 . 5 .',
      band: { lead: 'xylophone' },
      drums: { snap: '. x . x', rim: 'x . o x . o x .', kick: 'x . . . x . . .' },
    },
    seance: {
      chords: 'i | bII | i | bII | iv | V7 | i | V7',
      lead: `1 - - - 3 - 5 -  | 6 - - - 4 - b2 - | 1 - - - 5 - 1' - | b2' - - - 6 - 4 -
           | 4 - 6 - 1' - 6 - | 5 - #7 - 2' - 4' - | 3' - 1' - 5 - 3 - | 2 - - - #7, - 5, -`,
      second: '5 - - - | 4 - - - | 5 - - - | 4 - - - | 4 - - - | 5 - - - | 5 - - - | 4 - - -',
      bass: '1 1 1 1 1 1 5 1',
      pad: 'x . x . x . x .',
      band: { lead: ['organ', 1.1], pad: ['strings', 0.5] },
      drums: { tick: 'x x x x', kick: 'x . . . x . . .', tom: '. . . . . o x x', snap: '. x . x' },
    },
    dance: {
      chords: 'i | i | iv | iv | V7 | V7 | i | i V7',
      lead: `5 5 b5 5 3 3 5 3      | 1' 5 b5 5 3 3 2 1 | 6 6 5 6 4 4 6 4 | 2' 6 5 6 4 4 3 1
           | #7 #7 6 #7 5 5 #7 5   | 2' #7 6 5 4 4 3 2 | 1 1 3 5 1' b5 4 3 | 1 1 1 . 5 5 #7 .`,
      second: `. | 3' - - - - - - - | . | 4' - - - - - - - | . | 2' - - - - - - - | . | 3' - - - 2' - - -`,
      bass: '1 . 3 3 4 b5 4 3',
      pad: '. . x . . . x .',
      arp: '8 5 3 5 8 5 3 1',
      band: { lead: ['xylophone', 1.4], second: ['theremin', 0.7], arp: ['musicbox', 0.7], bass: ['contrabass', 1.2], drums: ['drums', 1.3] },
      drums: { kick: 'x . . . x . . .', snare: '. . X . . o X .', ride: 'x . x o x . x o', rim: '. o . . o . . o' },
    },
    dawn: {
      chords: 'iv | V7 | i | i',
      lead: '4 . 6 4 . 1 . . | 5 . #7, 2 . 5 . . | 1 . . . . 5, #7, . | 1 - - - . . . .',
      bass: '1 . 3 . 4 b5 4 3 | 1 . 3 . 5 . 3 . | 1 . . . . . . . | 1 - - - . . . .',
      second: '. | . | . | 1, - - - - - - -',
      pad: '. | . | . | x - - - - - - -',
      band: { second: ['bell', 0.6] },
      drums: { snap: '. x . x | . x . x | . . . . | X . . .' },
    },
  },
  fill: { rim: 'x . x . x x x x', snap: '. . x . . . x .', tom: '. . . . x . x .' },
  play: { wait: 'tiptoe', play: 'prowl phantom prowl bones', chapter: 'seance', multi: 'dance bones', over: 'dawn' },
};

// Bunnies on the moon, for small children: a hopping chip tune in G major, with a music box in the middle.
const moonBunnies = {
  bpm: 138,
  band: { lead: 'pulse', second: ['square', 0.5], arp: ['pulse', 0.55], pad: ['musicbox', 0.6], bass: 'triangle', drums: ['chip', 0.8] },
  parts: {
    burrow: {
      chords: 'I | IV | I | V',
      arp: "1 . 5 . 3 . 5 . | 1 . 5 . 3 . 5 . | 1 . 5 . 3 . 8 . | 1 . 5 . 3 . 5 .",
      bass: '1 . . . 5 . . .',
      band: { arp: ['musicbox', 0.9] },
      drums: { hat: '. o . o' },
    },
    hop: {
      chords: 'I | vi | IV | V | I | vi | IV V | I',
      lead: `1 . 3 . 5 . 3 . | 6 . 5 . 3 . . . | 4 . 6 . 1' . 6 . | 5 . . 5 5 . . .
           | 1 . 3 . 5 . 3 . | 6 . 5 . 6 . 1' . | 6 . 4 . 7 . 5 . | 1' . . 5 1' . . .`,
      bass: '1 . 5 . 1 . 5 .',
      arp: '. 3 . 5 . 3 . 5',
      drums: { kick: 'x . . . x . . .', snare: '. . x . . . x .', hat: '. x . x . x . x' },
    },
    skip: {
      chords: 'IV | I | IV | I | ii | V | IV V | I',
      lead: `6 - . 5 4 . 6 . | 5 - - - 3 . . . | 6 - . 5 4 . 6 . | 5 - - - . . . .
           | 4 - . 3 2 . 4 . | 5 - . 4 2 . 5 . | 6 . 1' . 7 . 2' . | 1' . 5 . 3 . 1 .`,
      second: '1 - - - 6, - - - | 3 - - - 1 . . . | 1 - - - 6, - - - | 3 - - - . . . . | 6, - - - 4, - - - | 7, - - - 5, - - - | 1 - - - 2 - - - | 3 . 3 . 1 . . .',
      bass: '1 . 5 . 1 . 5 .',
      drums: { kick: 'x . . . x . . x', snare: '. . x . . . x .', hat: 'x x x x x x x x' },
    },
    stars: {
      chords: 'vi | iii | IV | I | vi | iii | IV | V',
      lead: `3' - - - 1' - - - | 7 - - - 5 - - - | 1' - - - 6 - - - | 5 - - - - - . .
           | 6 - 1' - 3' - 1' - | 2' - - - 7 - - - | 1' - 2' - 1' - 6 - | 5 - - - 2' - - -`,
      arp: '1 3 5 8 5 3 5 3',
      bass: '1 - - - 5 - - -',
      band: { lead: ['musicbox', 1.2], arp: ['pulse', 0.4] },
      drums: { hat: 'o . o . o . o .' },
    },
    chase: {
      chords: 'vi | IV | I | V | vi | IV | V | V',
      lead: `1' . 1' 7 1' . 3' . | 1' . 6 . 4 . 6 . | 5 . 5 3 5 . 1' . | 2' . 7 . 5 . . .
           | 3' . 3' 2' 3' . 1' . | 1' . 6 . 1' . 4' . | 5' . 4' . 2' . 7 . | 5 . 6 . 7 . . .`,
      arp: '1 3 5 8 5 3 5 8 1 3 5 8 5 3 5 8',
      bass: '1 1 1 1 1 1 5 1',
      drums: { kick: 'x . . x x . . x', snare: '. . x . . . x .', hat: 'x x x x x x x x' },
    },
    party: {
      chords: 'I | vi | IV | V | I | vi | IV V | I',
      lead: `1 . 3 . 5 . 3 . | 6 . 5 . 3 . . . | 4 . 6 . 1' . 6 . | 5 . . 5 5 . . .
           | 1 . 3 . 5 . 3 . | 6 . 5 . 6 . 1' . | 6 . 4 . 7 . 5 . | 1' . . 5 1' . . .`,
      second: `5, . 1 . 3 . 1 . | 1 . 3 . 1 . . . | 1 . 4 . 6 . 4 . | 2 . . 2 2 . . .
             | 5, . 1 . 3 . 1 . | 1 . 3 . 1 . 6 . | 4 . 1 . 2 . 2 . | 3 . . 3 3 . . .`,
      arp: '1 3 5 8 1 3 5 8 1 3 5 8 1 3 5 8',
      bass: '1 1 5 1 1 1 5 1',
      band: { lead: ['pulse', 1.2], second: ['square', 0.8], bass: ['triangle', 1.15], drums: 'chip' },
      drums: { kick: 'x . x . x . x .', snare: '. . X . . . X x', hat: 'x x x x x x x x', open: '. . . x . . . x' },
    },
    goodnight: {
      chords: 'IV V | I | IV V | I',
      lead: "6 5 4 6 7 . 5 . | 1' . 5 . 3 . . . | 4 - - - 2 - - - | 1 - - - - - - -",
      bass: '1 . 5 . 1 . 5 . | 1 . 5 . 1 . . . | 1 - - - 1 - - - | 1 - - - - - . .',
      pad: '. | . | x - - - x - - - | x - - - - - - -',
      arp: "1 3 5 8 1 3 5 8 | 1 3 5 8 5 3 1 . | . | . . . . 1' 5' 8' .",
      drums: { kick: 'x . . . x . . . | x . . . x . . . | . | x . . .', snare: '. . x . . . x . | . . x . . . . . | . | .' },
    },
  },
  fill: { kick: 'x . . . x . . .', snare: '. . x . x x x x' },
  play: { wait: 'burrow', play: 'hop skip hop stars', chapter: 'chase', multi: 'party skip', over: 'goodnight' },
};

// Friday night at the drive-in, with a rocket on the sign: twelve bars of rock and roll in C, and a slow dance with a theremin.
const rocketDiner = {
  bpm: 168,
  swing: 0.8,
  echo: 0.33,
  band: { lead: 'guitar', second: ['horn', 0.55], arp: ['piano', 0.75], pad: ['piano', 0.6], bass: 'contrabass', drums: ['drums', 0.85] },
  parts: {
    parking: {
      chords: 'I6 | vi7 | IV6 | V7',
      bass: '1 . 5 . 6 . 5 .',
      pad: '. . o . . . o .',
      drums: { brush: '. . x . . . x .', ride: 'o . o o o . o o' },
    },
    rock: {
      chords: 'I7 | I7 | I7 | I7 | IV7 | IV7 | I7 | I7 | V7 | IV7 | I7 | V7',
      lead: `. . b3 3 5 . 6 .   | 5 . 3 . 1 . . .    | . . b3 3 5 . 6 . | b7 . 6 . 5 . . .
           | . . 1' 1' 1' . 6 . | 1' . 6 . 4 . . .   | . . b3 3 5 . 6 . | 1' . 6 . 5 . . .
           | 2' . . 7 2' . 7 .  | 1' . . 6 1' . 6 .  | 1' . 5 . b3 3 1 . | . . 5, . 6, . 7, .`,
      arp: '1 . 5 . 6 . 5 . | 1 . 5 . 7 . 6 .',
      bass: '1 . 3 . 5 . 6 . | 8 . 6 . 5 . 3 .',
      drums: { kick: 'x . . . x . . .', snare: '. . X . . . X .', ride: 'x . x o x . x o' },
    },
    dream: {
      chords: 'I | vi | IV | V7 | I | vi | IV V7 | I',
      lead: `5 - - - 3 - 5 -  | 1' - - - 6 - - - | 1' - 6 - 4 - 6 - | 5 - - - 2 - 5 -
           | 1' - - - 5 - 3 - | 6 - - - 3 - 6 -  | 6 - 1' - 7 - 2' - | 1' - - - - - . .`,
      arp: '1 3 5 1 3 5 1 3 5 1 3 5',
      second: '. | . . . . 3 - 2 - | 1 - - - . . . . | . . . . 7, - 2 - | . | . . . . 1 - 7, - | 6, - - - 7, - - - | 1 - - - - - . .',
      bass: '1 - . 1 5 - 3 -',
      band: { lead: 'theremin' },
      drums: { kick: 'x . . x x . . .', rim: '. . x . . . x .', hat: 'x x x x x x x x x x x x' },
    },
    stop: {
      chords: 'I7 | I7 | I7 | I7 | IV7 | IV7 | V7 | V7',
      lead: `. . . . 5 6 b7 6 | . . . . 5 b3 3 1 | . . . . 5 6 b7 6 | . . . . 1' b7 6 5
           | . . . . 6 1' 6 4 | . . . . 1' 6 4 6 | 7 . 2' . 7 . 5 . | 2' . 4' . 2' . 7 .`,
      second: "1' . . . . . . . | b7 . . . . . . . | 1' . . . . . . . | b7 . . . . . . . | 6 . . . . . . . | 1' . . . . . . . | 2 - - - 4 - - - | 5 - - - 7 - - -",
      pad: 'X . . . . . . . | X . . . . . . . | X . . . . . . . | X . . . . . . . | X . . . . . . . | X . . . . . . . | x . x . x . x . | x x x x x x x x',
      bass: '1 . . . 1 . 5 . | 1 . . . 1 . 5 . | 1 . . . 1 . 5 . | 1 . . . 1 . 5 . | 1 . . . 1 . 5 . | 1 . . . 1 . 5 . | 1 . 3 . 5 . 3 . | 1 . 3 . 5 . 6 .',
      drums: { kick: 'X . . . . . . . | X . . . . . . . | X . . . . . . . | X . . . . . . . | X . . . . . . . | X . . . . . . . | x . x . x . x . | x . x . x . x .', snare: 'X . . . . . o o | X . . . . . o o | X . . . . . o o | X . . . . . o o | X . . . . . o o | X . . . . . o o | . . X . . . X . | o o x x X X X X', snap: '. x . x' },
    },
    orbit: {
      chords: 'I7 | I7 | I7 | I7 | IV7 | IV7 | I7 | I7 | V7 | IV7 | I7 | V7',
      lead: `1' . 1' 1' 5 . 6 . | b7 . 6 . 5 . 3 .  | 1' . 1' 1' 5 . 6 . | b7 . 6 5 3 . 1 .
           | 1' . 1' 1' 6 . 4 . | 1' . 6 . b3' . 1' . | 5 . b3 3 5 . 6 .   | 1' . 6 . 5 . 3 .
           | 2' . 2' 2' 7 . 5 . | 1' . 1' 1' 6 . 4 . | 5 . b3 3 1 . 5 .   | 7 . 2' . 4' . 2' .`,
      second: '3 - - - 5 - - - | 5 - - - 3 - - - | 3 - - - 5 - - - | b7 - - - 5 - - - | 6 - - - 4 - - - | 6 - - - 1 - - - | 3 - - - 5 - - - | 3 - - - 5 - - - | 7 - - - 5 - - - | 6 - - - 4 - - - | 3 - - - 5 - - - | 2 - 4 - 5 - 7 -',
      arp: "1 5 8 1 5 8 1 5 8 1 5 8",
      bass: '1 . 3 . 5 . 6 . | 8 . 7 . 6 . 5 .',
      band: { arp: ['piano', 0.6] },
      drums: { kick: 'x . . x x . . .', snare: '. o X . . o X o', ride: 'x . x x x . x x', crash: 'x . . . | . | . | . | x . . . | . | . | . | x . . . | . | . | .' },
    },
    checkout: {
      chords: 'I | V7 I | I | I',
      lead: "1' . 5 5 6 . 5 . | . . 7 . 1' . . . | . . . . . . . . | . . . . . . . .",
      pad: 'X . x x x . x . | . . X . X . . . | . | .',
      bass: '1 . 5 5 6 . 5 . | . . . . . . . . | 1 . . . . . . . | .',
      drums: { kick: 'X . . . . . . . | . . X . X . . . | . | .', snare: '. . x x x . x . | . . X . X . . . | . | .', crash: '. | . . . . x . . . | . | .' },
    },
  },
  fill: { kick: 'x . . . x . . .', snare: 'o . x . x x x X', tom: '. . . . x . x .' },
  play: { wait: 'parking', play: 'rock rock dream', chapter: 'stop', multi: 'orbit', over: 'checkout' },
};

export default { 'beacon-point': beaconPoint, 'hollow-manor': hollowManor, 'moon-bunnies': moonBunnies, 'rocket-diner': rocketDiner };
