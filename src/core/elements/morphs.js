// Morph gate: a ring of light over the playfield. What rolls through it comes out bigger, smaller, heavier or lighter.
//   { id, x, y, w: 6, angleDeg: 90, size: 1.5, of: 'steel', sec: 0, back: false, on: true, points: 250 }
//     w: how wide it is. angleDeg: the way through it, 90 is up the table. size, of: see Physics.change
//     sec: the change wears off after so long; 0, it stays until the ball is lost
//     back: true  only balls that go this way are changed, and those that come back through it are ordinary balls again
// Events: 'morph' { phase: 'change' | 'undo' | 'worn', ball, size, of }
import { pow } from '../sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { resolvePhysics } from '../physics-config.js';
import { within } from './bowls.js';
import { located } from './shared.js';

export default {
  list: 'morphs',
  defaults: { w: 6, angle: Math.PI / 2, size: 1, of: 'steel', sec: 0, back: false, on: true },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!located(c)) return ['needs x and y'];
    const err = within(c, { w: [3, 20], size: [0.5, 2.2], sec: [0, 120] });
    const known = Object.keys(resolvePhysics(L).matter);
    if (!known.includes(c.of)) err.push(`\`of\` must be one of ${known.join(', ')}`);
    if (c.size === 1 && c.of === 'steel') err.push('changes nothing: give it a `size` or an `of`');
    return err;
  },
  build: (ph, { cfg }) => ({ tx: Math.cos(cfg.angle), ty: Math.sin(cfg.angle), worn: [] }), // worn: [{ b, t }], what will wear off
  fresh(ph, it) {
    it.on = it.cfg.on;
  },
  step(ph, it, h) {
    for (let i = it.worn.length - 1; i >= 0; i--) {
      const w = it.worn[i];
      if (w.b.alive && w.b.gate === it && (w.t -= h) > 0) continue;
      it.worn.splice(i, 1);
      if (!w.b.alive || w.b.gate !== it) continue;
      w.b.gate = null;
      ph.change(w.b);
      ph.tell(it, 'morph', { phase: 'worn', ball: w.b, size: 1, of: 'steel', x: w.b.x, y: w.b.y });
    }
  },
  sense(ph, it, b, h) {
    if (!it.on) return false;
    const c = it.cfg;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const v = b.vx * it.tx + b.vy * it.ty;
    const d = dx * it.tx + dy * it.ty;
    if (d * (d - v * h) > 0 || !v || Math.abs(dy * it.tx - dx * it.ty) > c.w / 2) return false; // it has not crossed the line just now
    if (c.back && v < 0) {
      if (b.gate !== it) return false;
      b.gate = null;
      ph.change(b);
      ph.tell(it, 'morph', { phase: 'undo', ball: b, size: 1, of: 'steel', x: b.x, y: b.y });
      return false;
    }
    const again = it.worn.find((w) => w.b === b);
    if (again) again.t = c.sec;
    if (b.gate === it) return false;
    b.gate = it;
    if (c.sec && !again) it.worn.push({ b, t: c.sec });
    ph.change(b, { size: c.size, of: c.of }, 0.35);
    ph.tell(it, 'morph', { phase: 'change', ball: b, size: c.size, of: c.of, x: b.x, y: b.y });
    return false;
  },
  hum: (it) => (it.on ? 0.1 : 0),
  score: { morph: (e) => (e.phase === 'change' ? e.def.points ?? 250 : 0) },
  sound: { morph: (e, play, pan) => play('morph', { size: e.size, pan: pan(e.x) }) },
  voices: {
    // a big ball gets a falling voice, a small one a rising one
    morph: (a, p) => {
      const k = Math.max(0.5, Math.min(2.2, p.size ?? 1));
      for (let i = 0; i < 4; i++) a.tone({ type: 'triangle', f: 520 / pow(k, i / 2), f2: 560 / pow(k, (i + 1) / 2), t: i * 0.05, dur: 0.12, gain: 0.17 });
    },
  },
};
