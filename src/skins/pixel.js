// 8-Bit Pixel: flat colours, chunky low-res rendering, square-wave chip sounds.
export default {
  id: 'pixel',
  name: '8-Bit Pixel',
  description: 'Low-res chunky render, flat colours, chiptune beeps.',
  palette: { bg1: '#1d2b53', bg2: '#0f1633', line: '#83769c', accent: '#ffec27', accent2: '#ff004d', text: '#fff1e8', ui: '#ffec27' },
  playfield: { pattern: 'checker', font: '"Courier New", monospace', fontWeight: '900', glow: 0 },
  render: { pixelScale: 0.4, bloom: false, shadows: false, reflections: false, pbr: false },
  materials: {
    wall: { color: '#ab5236', roughness: 1, metalness: 0 },
    rail: { color: '#c2c3c7', roughness: 1, metalness: 0 },
    plastic: { color: '#fff1e8', roughness: 1, metalness: 0 },
    rubber: { color: '#ff004d', roughness: 1, metalness: 0 },
    post: { color: '#00e436', roughness: 1, metalness: 0 },
    bumperBody: { color: '#5f574f', roughness: 1, metalness: 0 },
    bumperCap: { color: '#29adff', roughness: 1, metalness: 0, emissive: '#29adff', emissiveIntensity: 0.4 },
    bumperRing: { color: '#ffec27' },
    flipper: { color: '#fff1e8', roughness: 1, metalness: 0 },
    flipperRubber: { color: '#ff004d' },
    sling: { color: '#ff77a8', roughness: 1, metalness: 0 },
    target: { color: '#ffec27', roughness: 1, metalness: 0, emissive: '#ffa300', emissiveIntensity: 0.5 },
    dropTarget: { color: '#ff004d', roughness: 1, metalness: 0 },
    cabinet: { color: '#7e2553', roughness: 1, metalness: 0 },
    ramp: { color: '#29adff', roughness: 1, metalness: 0, opacity: 0.6 },
    ball: { color: '#fff1e8', roughness: 0.2, metalness: 0.2 },
    plunger: { color: '#c2c3c7', roughness: 1, metalness: 0 },
  },
  lighting: {
    background: ['#000000', '#1d2b53'],
    exposure: 1.1,
    env: 0.9,
    ambient: { color: '#ffffff', intensity: 1.0 },
    key: { color: '#ffffff', intensity: 1.8, pos: [-20, 90, 30] },
    lights: [],
    bloom: { strength: 0, radius: 0, threshold: 1 },
  },
  backbox: { title: 'PIXEL BALL', bg: '#000000', fg: '#ffec27', font: '"Courier New", monospace', frame: '#7e2553' },
  sound: {
    style: 'chip', root: 69, scale: 'pent', bright: 1, reverb: 0.05, bumperPitch: 1.2,
    // a hero in four colours sets out in A major, see src/core/music.js
    music: {
      bpm: 150,
      band: { lead: ['pulse', 1.1], second: ['square', 0.6], arp: ['square', 0.45], bass: 'triangle', drums: ['chip', 0.75] },
      parts: {
        title: {
          chords: 'I | V | vi | IV',
          arp: '1 3 5 8 5 3 5 8 1 3 5 8 5 3 5 8',
          bass: '1 . . . 5 . . .',
          drums: { hat: '. o . o' },
        },
        quest: {
          chords: 'I | V | vi | IV | I | V | IV V | I',
          lead: `5, . 1 . 3 . 5 . | 5 . . 4 2 . 7, . | 1 . 3 . 6 . 5 3 | 4 . 4 . 6 . 4 .
               | 5, . 1 . 3 . 5 . | 7 . . 6 5 . 2 .  | 4 . 6 . 5 . 7 . | 1' . 5 5 1' . . .`,
          bass: '1 . 1 1 5 . 1 1 1 . 1 1 5 . 1 1',
          arp: '. . 3 5 . . 3 5 . . 3 5 . . 3 5',
          drums: { kick: 'x . . . x . . .', snare: '. . x . . . x .', hat: 'x . x x x . x x x . x x x . x x' },
        },
        meadow: {
          chords: 'vi | iii | IV | I | vi | iii | IV | V',
          lead: `6 - - 5 3 - - . | 5 - - 3 7, - - . | 4 - - 3 1 - - . | 3 - - - . . 5 5
               | 6 - - 5 3 - 6 . | 7 - - 5 3 - 5 .  | 1' - - 6 4 - 6 . | 7 - - - 2' - - .`,
          second: '. . 1 3 1 3 6 3 | . . 7, 3 7, 3 5 3 | . . 6, 1 6, 1 4 1 | . . 5, 1 5, 1 3 1 | . . 1 3 1 3 6 3 | . . 7, 3 7, 3 5 3 | . . 6, 1 6, 1 4 1 | 2 . 2 . 5 . 7 .',
          bass: '1 . . 1 . . 5 .',
          drums: { kick: 'x . . x . . x .', snare: '. . . . x . . .', hat: 'x x x x x x x x' },
        },
        boss: {
          chords: 'vi | vi | IV | V | vi | vi | iii | V',
          lead: `6 . 6 5 6 . 1' . | 3' . 1' . 6 . . .  | 4 . 4 3 4 . 6 . | 5 . 7 . 2' . . .
               | 6 . 6 5 6 . 1' . | 3' . 4' 3' 1' . 6 . | 7 . 5 . 3 . 5 . | 2' . 7 . 5 . 7 .`,
          second: "1 . 1 . 3 . 3 . | 6 . 3 . 1 . . . | 6, . 6, . 1 . 1 . | 2 . 5 . 7 . . . | 1 . 1 . 3 . 3 . | 6 . 6 . 3 . 1 . | 3 . 3 . 7, . 3 . | 7 . 5 . 2 . 5 .",
          bass: '1 1 1 1 1 1 1 1 1 1 1 1 5 5 8 8',
          drums: { kick: 'x . x x . . x . x . x x . . x .', snare: '. . x . . . x .', hat: 'x x x x x x x x', crash: 'x . . . | . | . | .' },
        },
        bonus: {
          chords: 'I | V | vi | IV | I | V | IV V | I',
          lead: `5, . 1 . 3 . 5 . | 5 . . 4 2 . 7, . | 1 . 3 . 6 . 5 3 | 4 . 4 . 6 . 4 .
               | 5, . 1 . 3 . 5 . | 7 . . 6 5 . 2 .  | 4 . 6 . 5 . 7 . | 1' . 5 5 1' . . .`,
          second: `1 . 3 . 5 . 1' . | 7 . . 7 5 . 2 . | 3 . 6 . 1' . 1' 6 | 6 . 6 . 1' . 6 .
                 | 1 . 3 . 5 . 1' . | 2' . . 2' 7 . 5 . | 6 . 1' . 7 . 2' . | 3' . 1' 1' 3' . . .`,
          arp: '1 3 5 8 1 3 5 8 1 3 5 8 1 3 5 8',
          bass: '1 1 8 1 1 1 8 1 1 1 8 1 1 1 8 1',
          drums: { kick: 'x x x x', snare: '. . X . . . X x', hat: 'x x x x x x x x x x x x x x x x', open: '. x . x . x . x' },
        },
        flag: {
          chords: 'bVI bVII | I | I',
          lead: "1 . b3 . 2 . 4 . | 5 . 5 5 5 . 7 . | 1' - - - - - - .",
          second: '4 . 1 . 5 . 2 . | 3 . 3 3 3 . 5 . | 3 - - - - - - .',
          bass: '1 1 1 1 1 1 1 1 | 1 . 1 1 1 . 5 . | 1 - - - . . . .',
          drums: { kick: 'x . x . x . x . | x . . . x . . . | x . . .', snare: 'x x x x x x x x | . . x . . . x . | X . . .', crash: '. | x . . . | x . . .' },
        },
      },
      fill: { kick: 'x . x .', snare: '. . x . x x x x', tom: '. . . . . . . . x . x . x . x .' },
      play: { wait: 'title', play: 'quest meadow quest', chapter: 'boss', multi: 'bonus', over: 'flag' },
    },
  },
};
