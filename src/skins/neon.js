// Neon Synthwave: dark glass, hot cyan/magenta edges, strong bloom, synth stabs.
export default {
  id: 'neon',
  name: 'Neon Synthwave',
  description: 'Glowing edges, grid floor, analog-synth sounds.',
  palette: { bg1: '#1b0a46', bg2: '#05001a', line: '#00e5ff', accent: '#00f0ff', accent2: '#ff2bd6', text: '#efe0ff', ui: '#00f0ff' },
  playfield: {
    pattern: 'grid',
    font: '"Avenir Next", "Helvetica Neue", Arial, sans-serif',
    fontWeight: '800',
    glow: 14,
    paint(ctx, h, layout, P) {
      // synthwave sun
      const g = ctx.createLinearGradient(0, h.Y(100), 0, h.Y(70));
      g.addColorStop(0, '#ff2bd6');
      g.addColorStop(1, '#ffb347');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(h.X(26), h.Y(80), h.s(13), Math.PI, 0);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = P.bg2;
      for (let i = 0; i < 6; i++) ctx.fillRect(h.X(12), h.Y(80 + 12 - i * 2.2), h.s(28), h.s(0.25 + i * 0.12));
      ctx.strokeStyle = P.accent;
      ctx.lineWidth = 4;
      ctx.shadowColor = P.accent;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(h.X(26), h.Y(47), h.s(4.6), 0, 7);
      ctx.stroke();
      ctx.strokeStyle = P.accent2;
      ctx.shadowColor = P.accent2;
      for (const r of [12, 14.2]) { ctx.beginPath(); ctx.arc(h.X(26), h.Y(71), h.s(r), 0, 7); ctx.stroke(); }
      ctx.shadowBlur = 0;
    },
  },
  materials: {
    wall: { color: '#1b0b3a', roughness: 0.3, metalness: 0.4, emissive: '#00c8ff', emissiveIntensity: 0.45 },
    rail: { color: '#ff2bd6', roughness: 0.3, metalness: 0.2, emissive: '#ff2bd6', emissiveIntensity: 0.8 },
    plastic: { color: '#00f0ff', roughness: 0.2, metalness: 0.0, emissive: '#00f0ff', emissiveIntensity: 0.65 },
    rubber: { color: '#7a1fff', roughness: 0.6, metalness: 0.0, emissive: '#5a00ff', emissiveIntensity: 0.3 },
    post: { color: '#ff2bd6', roughness: 0.4, metalness: 0.0, emissive: '#ff2bd6', emissiveIntensity: 0.45 },
    bumperBody: { color: '#10062a', roughness: 0.3, metalness: 0.8 },
    bumperCap: { color: '#1a0b3d', roughness: 0.2, metalness: 0.2, emissive: '#00f0ff', emissiveIntensity: 0.5 },
    bumperRing: { color: '#ff2bd6' },
    flipper: { color: '#e9f9ff', roughness: 0.2, metalness: 0.0, emissive: '#00f0ff', emissiveIntensity: 0.28 },
    flipperRubber: { color: '#ff2bd6' },
    sling: { color: '#7a1fff', roughness: 0.6, metalness: 0.0, emissive: '#a040ff', emissiveIntensity: 0.45 },
    target: { color: '#ffee33', roughness: 0.3, metalness: 0.0, emissive: '#ffee33', emissiveIntensity: 0.7 },
    dropTarget: { color: '#ff2bd6', roughness: 0.3, metalness: 0.0, emissive: '#ff2bd6', emissiveIntensity: 0.55 },
    cabinet: { color: '#0b0420', roughness: 0.4, metalness: 0.6 },
    ramp: { color: '#6cf4ff', roughness: 0.05, metalness: 0.0, opacity: 0.4, emissive: '#00f0ff', emissiveIntensity: 0.2 },
    ball: { color: '#c9ced6', roughness: 0.03, metalness: 1.0 },
    plunger: { color: '#ff2bd6', roughness: 0.3, metalness: 0.8 },
  },
  lighting: {
    background: ['#02000a', '#16033a'],
    exposure: 0.9,
    env: 0.25,
    ambient: { color: '#6a4bff', intensity: 0.35 },
    key: { color: '#b9a8ff', intensity: 1.4, pos: [-20, 90, 30] },
    lights: [
      { color: '#ff2bd6', intensity: 110, pos: [10, 70, 14], distance: 60 },
      { color: '#00f0ff', intensity: 110, pos: [44, 50, 14], distance: 60 },
    ],
    bloom: { strength: 0.5, radius: 0.55, threshold: 0.9 },
  },
  backbox: { title: 'NEON DRIVE', bg: '#07001a', fg: '#00f0ff', font: '"Avenir Next", Arial, sans-serif', frame: '#ff2bd6' },
  sound: {
    style: 'synth', root: 57, scale: 'minor', bright: 1.3, reverb: 0.3, bumperPitch: 0.8,
    // a drive through the city at night, see src/core/music.js
    music: {
      bpm: 104,
      echo: 0.75,
      band: { lead: 'lead', second: ['pluck', 0.8], arp: ['pluck', 0.55], pad: ['synthpad', 0.65], bass: 'synthbass', drums: ['machine', 0.9] },
      parts: {
        idle: {
          chords: 'i | VI | III | VII',
          pad: 'x - - -',
          arp: '1 . 5 . 8 . 5 . 3 . 5 . 8 . 5 .',
          bass: '1 - - - - - . .',
          drums: { hat: '. o . o . o . o' },
        },
        drive: {
          chords: 'i | i | VI | VI | III | III | VII | VII',
          lead: `5 - . 3 - . 5 - | 4 - 3 - 1 - - . | 3 - . 1 - . 3 - | 2 - 1 - 6, - - .
               | 5 - . 3 - . 5 - | 7 - 5 - 3 - 4 5 | 4 - . 2 - . 4 - | 7 - - - 2' - - .`,
          bass: '1 1 8 1 1 1 8 1',
          pad: 'o - - -',
          drums: { kick: 'x . . . x . . . | x . . . x . x .', snare: '. x . x', hat: 'x x x x x x x x' },
        },
        skyline: {
          chords: 'VI | VII | i | i | VI | VII | III | VII',
          lead: `3' - . 1' - . 6 - | 2' - . 7 - . 2' - | 1' - - - 3' - - . | 3' - 2' - 1' - - .
               | 3' - . 1' - . 6 - | 2' - . 7 - . 4 -  | 5 - . 7 - . 3' -  | 2' - - - 7 - - .`,
          second: '. . . . . . . . 6 . 4 . 3 . 1 . | . . . . . . . . 7 . 4 . 2 . 7, . | . . . . . . . . 5 . 3 . 1 . 5, . | . . . . . . . . 3 . 1 . 5, . 3, .',
          bass: '1 1 8 1 1 1 8 1',
          pad: 'x - - -',
          drums: { kick: 'x x x x', snare: '. X . X', hat: 'x o x o x o x o', open: '. x . x . x . x' },
        },
        tunnel: {
          chords: 'iv | i | iv | i | VI | VII | v | VII',
          arp: "1 3 5 8 5 3 5 8 1 3 5 8 3' 8 5 3",
          pad: 'x - - -',
          bass: '1 - - - 1 - 5 -',
          drums: { kick: 'x . . .', hat: '. o . o . o . o', tom: '. | . | . | . . . . . . x x | . | . | . | . . . . x . x x' },
        },
        chase: {
          chords: 'i | i | iv | iv | VI | VI | V | V',
          lead: `1 . . 1 . . 3 . 2 . 1 . 5, . . . | . . . . . . . . 5 . 4 . 3 . 2 . | 4 . . 4 . . 6 . 5 . 4 . 1 . . . | . . . . . . . . 1' . 7 . 6 . 4 .
               | 3' - - - 1' - - - 6 - - - 1' - - . | 3' - - - 4' - 3' - 1' - - - 6 - - . | 2' - - - #7 - - - 5 - - - #7 - - . | 2' - #7 - 2' - 4' - 5' - - - #7 - - .`,
          bass: '1 1 1 1 1 1 1 1 1 1 1 1 5 1 8 1',
          pad: 'x . . x . . x .',
          drums: { kick: 'X . x . x . x .', snare: '. x . x', hat: 'x o x o x o x o x o x o x o x o', tom: '. . . . . . . . | . . . . . x x x' },
        },
        rush: {
          chords: 'VI | VII | i | i | VI | VII | III | VII',
          lead: `3' - . 1' - . 6 - | 2' - . 7 - . 2' - | 1' - - - 3' - - . | 3' - 2' - 1' - - .
               | 3' - . 1' - . 6 - | 2' - . 7 - . 4 -  | 5 - . 7 - . 3' -  | 2' - - - 7 - - .`,
          second: `1' - . 6 - . 3 - | 7 - . 4 - . 7 - | 5 - - - 1' - - . | 1' - 7 - 5 - - .
                 | 1' - . 6 - . 3 - | 7 - . 4 - . 2 - | 3 - . 5 - . 7 -  | 7 - - - 4 - - .`,
          arp: '1 5 8 5 1 5 8 5 1 5 8 5 1 5 8 5',
          bass: '1 1 1 1 8 1 1 1 1 1 1 1 8 1 5 1',
          pad: 'x - - -',
          drums: { kick: 'X x X x', snare: '. X . X', hat: 'x o x o x o x o x o x o x o x o', open: '. x . x . x . x', crash: 'x . . . | . | . | .' },
          band: { second: ['lead', 0.5] },
        },
        sunrise: {
          chords: 'VI | VII | i | i',
          lead: "3' - . 1' - . 6 - | 2' - . 7 - . 2' - | 1' - - - - - - - | - - - - - - - .",
          bass: '1 1 8 1 1 1 8 1 | 1 1 8 1 1 . 1 . | 1 - - - - - - - | - - - - . . . .',
          pad: 'x - - - | x - - - | x - - - | - - - -',
          arp: '. | . | 1 5 8 5 3 5 8 5 1 5 8 5 3 5 8 . | .',
          drums: { kick: 'x x x x | x . x x | X . . . | .', snare: '. X . X | . X . X | . | .', crash: '. | . | x . . . | .' },
        },
      },
      fill: { kick: 'x . . .', snare: '. . . . x . x . x x x x X X X X', tom: '. . x x . x . x' },
      play: { wait: 'idle', play: 'drive skyline drive tunnel skyline', chapter: 'chase', multi: 'rush', over: 'sunrise' },
    },
  },
};
