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
  sound: { style: 'synth', root: 62, scale: 'pent', bright: 0.85, reverb: 0.42, bumperPitch: 1.15 },
};
