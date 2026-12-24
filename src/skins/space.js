// Deep Space: starfield, titanium hardware, airy sounds with long reverb.
export default {
  id: 'space',
  name: 'Deep Space',
  description: 'Starfield, ringed planet, titanium rails and spacious sound.',
  palette: { bg1: '#06183a', bg2: '#01040f', line: '#7df9ff', accent: '#7df9ff', accent2: '#ffb14a', text: '#dff6ff', ui: '#7df9ff' },
  playfield: {
    pattern: 'stars',
    font: '"Futura", "Trebuchet MS", sans-serif',
    fontWeight: '700',
    glow: 6,
    paint(ctx, h, layout, P) {
      // nebula
      for (const [x, y, r, c] of [[16, 60, 22, 'rgba(120,60,255,0.28)'], [42, 35, 20, 'rgba(0,200,255,0.2)'], [26, 90, 14, 'rgba(255,90,160,0.18)']]) {
        const g = ctx.createRadialGradient(h.X(x), h.Y(y), 0, h.X(x), h.Y(y), h.s(r));
        g.addColorStop(0, c);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, h.W * h.S, h.L * h.S);
      }
      // ringed planet behind the bumpers
      const px = h.X(26);
      const py = h.Y(71);
      const pr = h.s(7.2);
      const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
      g.addColorStop(0, '#ffd9a0');
      g.addColorStop(1, '#6b3a1d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,249,255,0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.9, pr * 0.5, -0.3, 0, 7);
      ctx.stroke();
      ctx.strokeStyle = P.accent;
      ctx.lineWidth = 3;
      for (const r of [4.3, 5.7]) { ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(h.X(26), h.Y(47), h.s(r), 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
    },
  },
  materials: {
    wall: { color: '#8a97ab', roughness: 0.3, metalness: 0.9 },
    rail: { color: '#c9d4e6', roughness: 0.15, metalness: 1.0 },
    plastic: { color: '#9ef2ff', roughness: 0.15, metalness: 0.0, emissive: '#2ad8ff', emissiveIntensity: 0.5 },
    rubber: { color: '#1b2a4a', roughness: 0.85, metalness: 0.0 },
    post: { color: '#ffb14a', roughness: 0.5, metalness: 0.2, emissive: '#ff8a00', emissiveIntensity: 0.35 },
    bumperBody: { color: '#2b3347', roughness: 0.3, metalness: 0.9 },
    bumperCap: { color: '#cfefff', roughness: 0.15, metalness: 0.3, emissive: '#2ad8ff', emissiveIntensity: 0.8 },
    bumperRing: { color: '#ffb14a' },
    flipper: { color: '#e6edf7', roughness: 0.25, metalness: 0.4 },
    flipperRubber: { color: '#ffb14a' },
    sling: { color: '#ff7a3c', roughness: 0.7, metalness: 0.0, emissive: '#ff5a00', emissiveIntensity: 0.25 },
    target: { color: '#ffb14a', roughness: 0.3, metalness: 0.0, emissive: '#ff8a00', emissiveIntensity: 1.0 },
    dropTarget: { color: '#7df9ff', roughness: 0.3, metalness: 0.0, emissive: '#2ad8ff', emissiveIntensity: 0.9 },
    cabinet: { color: '#141b2b', roughness: 0.35, metalness: 0.8 },
    ramp: { color: '#a8e9ff', roughness: 0.05, metalness: 0.1, opacity: 0.45, emissive: '#2ad8ff', emissiveIntensity: 0.25 },
    ball: { color: '#c9ced6', roughness: 0.03, metalness: 1.0 },
    plunger: { color: '#c9d4e6', roughness: 0.2, metalness: 1.0 },
  },
  lighting: {
    background: ['#000208', '#0b1230'],
    exposure: 0.9,
    env: 0.6,
    ambient: { color: '#8ab4ff', intensity: 0.45 },
    key: { color: '#dff0ff', intensity: 1.4, pos: [-25, 90, 25] },
    lights: [{ color: '#ffb14a', intensity: 140, pos: [26, 71, 14], distance: 65 }],
    bloom: { strength: 0.35, radius: 0.55, threshold: 0.9 },
  },
  backbox: { title: 'DEEP SPACE', bg: '#020716', fg: '#7df9ff', font: '"Futura", sans-serif', frame: '#8a97ab' },
  sound: {
    style: 'synth', root: 62, scale: 'pent', bright: 0.85, reverb: 0.42, bumperPitch: 1.15,
    // weightless, somewhere above D major, see src/core/music.js
    music: {
      bpm: 84,
      echo: 0.75,
      band: { lead: ['glass', 1.3], second: 'choir', arp: ['pluck', 0.6], pad: ['synthpad', 0.65], bass: ['synthbass', 1.2], drums: ['machine', 0.9] },
      parts: {
        drift: {
          chords: 'Iadd9 | II | Iadd9 | II',
          lead: "5 - - - | . . #4 - | 2' - - - | . . 7 -",
          pad: 'x - - -',
          bass: '1 - - - - - . .',
        },
        orbit: {
          chords: 'Iadd9 | II | Iadd9 | II | vi7 | iii7 | IVmaj7 | V',
          lead: `5 . . 3' . . 2' . | 7 . . #4' . . 2' . | 1' . . 5 . . 3 . | 2 . #4 . 7 . . .
               | 6 . . 1' . . 3' . | 5' . . 3' . . 7 . | 4' . . 1' . . 6 . | 5 . 7 . 2' . . .`,
          pad: 'x - - -',
          bass: '1 - - 1 - - 5 -',
          drums: { kick: 'x . . . . . o .', hat: '. o . o . o . o', rim: '. . . . o . . .' },
        },
        sail: {
          chords: 'IVmaj7 | I | IVmaj7 | I | ii7 | vi7 | IVmaj7 | Vsus4 V',
          second: `3' - - - 2' - 1' - | 5 - - - - - 3 - | 6 - - - 1' - 3' - | 2' - - - - - 1' -
                 | 2' - - - 4' - 2' - | 1' - - - 6 - 5 - | 4 - - - 6 - 1' -  | 1' - - - 7 - - -`,
          arp: '1 5 8 5 3 5 8 5 1 5 8 5 3 5 8 5',
          pad: 'x - - -',
          bass: '1 - - 1 - - 5 -',
          drums: { kick: 'x . . x . . x .', snare: '. . . . o . . .', hat: 'o x o x o x o x' },
        },
        alert: {
          chords: 'vi | vi | IV | IV | ii | ii | V | V',
          lead: `6 . 6 . 1' . 6 . | 3' . 1' . 6 . . . | 6 . 6 . 1' . 6 . | 4' . 1' . 6 . . .
               | 2' . 2' . 4' . 2' . | 6 . 4' . 2' . . . | 2' . 2' . 5 . 7 . | 2' . 7 . 5 . 7 .`,
          arp: '1 5 8 1 5 8 1 5 8 1 5 8 1 5 8 5',
          pad: 'x . x . x . x .',
          bass: '1 1 1 1 1 1 1 1',
          drums: { kick: 'x . x . x . x .', snare: '. . x . . . x .', hat: 'o x o x o x o x', tom: '. | . . . . . x . x' },
        },
        nova: {
          chords: 'IVmaj7 | V | vi7 | iii7 | IVmaj7 | V | I | II',
          lead: `6 . 1' . 3' . 1' . | 5 . 7 . 2' . 7 .  | 6 . 1' . 3' . 5' . | 3' . 7 . 5 . 7 .
               | 1' . 3' . 4' . 1' . | 7 . 2' . 5' . 2' . | 1' . 3' . 5' . 3' . | 2' . #4' . 2' . 7 .`,
          second: "3' - - - | 2' - - - | 1' - - - | 7 - - - | 6 - - - | 7 - - - | 1' - - - | 7 - - -",
          arp: '1 3 5 8 5 3 5 8 1 3 5 8 5 3 5 8',
          pad: 'x - - -',
          bass: '1 1 8 1 1 1 8 5',
          drums: { kick: 'X x X x', snare: '. x . x', hat: 'x o x o x o x o', open: '. o . o . o . o', crash: 'x . . . | . | . | .' },
        },
        home: {
          chords: 'IVmaj7 | Vsus4 V | Iadd9 | Iadd9',
          lead: "1' . . 6 . . 4 . | 1' . . . 7 . . . | 1' . 2' . 3' . 5' . | 8' - - - - - - -",
          second: "3' - - - | 1' - 7 - | 1' - - - | - - - -",
          pad: 'x - - - | x - x - | x - - - | - - - -',
          bass: '1 - - - | 1 - - - | 1 - - - | - - - -',
          drums: { kick: 'x . . . | x . . . | x . . . | .' },
        },
      },
      fill: { kick: 'x . . .', tom: '. . . x . x x x', hat: 'x x x x x x x x' },
      play: { wait: 'drift', play: 'orbit sail', chapter: 'alert', multi: 'nova', over: 'home' },
    },
  },
};
