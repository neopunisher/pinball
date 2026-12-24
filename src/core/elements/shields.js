// Force field: a curtain of light that stands across the way, or does not.
//   { id, a: [x, y], b: [x, y], on: false, floor: false, points: 50, color: '#5ad7ff' }
//     floor: true   it is the floor under a table that is upside down: it is there by itself for as long as gravity pulls up the table,
//                and a moment longer, so that no ball falls out at the bottom end
// it.k: 0..1, how far it is there. From the middle on it holds a ball. it.hits: where it was struck, [{ x, y, t, power }], for the ripples.
// Events: 'shield' { phase: 'on' | 'off' | 'hit', ball, speed }
const RISE = 0.12; // s
const STAY = 1.2; // s
const FACE = { e: 0.88, fade: 0.0004, mu: 0.04 }; // it throws a ball back nearly as fast as it came
const RIPPLES = 6;

export default {
  list: 'shields',
  defaults: { on: false, floor: false },
  check(d) {
    if (![d.a, d.b].every((p) => p?.length === 2 && p.every(Number.isFinite))) return ['needs its two ends: a: [x, y] and b: [x, y]'];
    return Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) < 3 ? ['is shorter than 3 cm'] : [];
  },
  build: (ph, { cfg }) => ({ k: cfg.on ? 1 : 0, wait: 0, there: cfg.on, hits: [], x: (cfg.a[0] + cfg.b[0]) / 2, y: (cfg.a[1] + cfg.b[1]) / 2 }),
  fresh(ph, it) {
    it.on = it.cfg.on;
    it.wait = 0;
  },
  step(ph, it, h) {
    if (it.cfg.floor && ph.slope < 0) it.wait = STAY;
    else if (it.wait > 0) it.wait -= h;
    const there = it.on || it.wait > 0;
    it.k = Math.max(0, Math.min(1, it.k + ((there ? 1 : -1) * h) / RISE));
    if (there === it.there) return;
    it.there = there;
    ph.tell(it, 'shield', { phase: there ? 'on' : 'off', x: it.x, y: it.y });
  },
  collide(ph, it, b) {
    if (it.k < 0.5) return;
    const { a: [ax, ay], b: [bx, by] } = it.cfg;
    const sp = ph.seg(b, ax, ay, bx, by, FACE);
    if (sp < 25 || ph.time - it.hitT < 0.05) return;
    it.hitT = ph.time;
    const [x, y] = [b.x - b.nx * b.r, b.y - b.ny * b.r];
    it.hits.push({ x, y, t: ph.time, power: Math.min(1, sp / 300) });
    if (it.hits.length > RIPPLES) it.hits.shift();
    ph.tell(it, 'shield', { phase: 'hit', ball: b, speed: sp, x, y });
  },
  hum: (it) => 0.12 * it.k,
  score: { shield: (e) => (e.phase === 'hit' ? e.def.points ?? 50 : 0) },
  sound: { shield: (e, play, pan) => play({ on: 'shieldOn', off: 'shieldOff', hit: 'shieldHit' }[e.phase], { pan: pan(e.x), gain: e.phase === 'hit' ? Math.min(1, e.speed / 250) : 0.7 }) },
  voices: {
    shieldOn: (a) => {
      a.tone({ type: 'sawtooth', f: 160, f2: 640, dur: 0.22, gain: 0.13 });
      a.noise({ f: 900, f2: 4200, q: 3, dur: 0.2, gain: 0.35 });
    },
    shieldOff: (a) => {
      a.tone({ type: 'sawtooth', f: 560, f2: 120, dur: 0.3, gain: 0.12 });
      a.noise({ f: 3600, f2: 500, q: 3, dur: 0.26, gain: 0.25 });
    },
    shieldHit: (a, { gain = 1 } = {}) => {
      a.tone({ type: 'triangle', f: 740, f2: 290, dur: 0.2, gain: 0.45 * gain });
      a.noise({ f: 5200, f2: 1500, q: 3, dur: 0.16, gain: 0.55 * gain });
    },
  },
};
