// Shout: on this table the ball has a voice. It grows with everything a ball hits, and a ball that rolls over a soapbox has
// all of it at once. When it is full the player's launch button lets every ball in play shout: a ring of sound that grows
// around it, and whatever it reaches is hit as if by a ball: targets, drop targets, bumpers, bash toys, rollovers. And it
// breaks the censor's black bars: walls that the rules lay over the table, which a ball can only wear down hit by hit.
//   { id, x, y, r: 2.2 }                                   a soapbox, let into the playfield. Off, it is dark and gives no voice
//   { id, kind: 'bar', a: [x, y], b: [x, y], hits: 3 }     a black bar: nothing until the rules lay it, then a wall from a to b.
//     hits: so many hits of a ball break it; 0: no ball does. w: 1.4, how thick it is. on: true: it lies there from the beginning.
//     It is never laid on top of a ball: it waits until the ball has left.
//   For all of them, in physics.json: "shouts": { "reach": 24, "spread": 110, "gain": 0.05, "button": true }
//     reach: cm, how far a shout carries. spread: cm/s, how fast. gain: what every hit of a ball adds to the voice (0..1)
//     button: false leaves shouting to the rules. plays: what a shout hits, ['standup', 'drop', 'bumper', 'bash', 'rollover']
//   ph.setPart(bar, true) lays a bar, ph.setPart(bar, false) lifts it.
//   ph.setPart(box, true, { voice: 0.5 })   adds to the voice.   ph.setPart(box, true, { shout: true })   every ball shouts now
// A new ball begins with no voice. Whatever a shout sets off says so: its event has `shout: true`.
// voiceOf(ph): { voice (0..1), rings: [{ x, y, t, r, reach, hits, ball }], n (shouts so far), readyT, spokeT }
// it.bar. A bar: it.on (it lies there), it.left (hits it still takes), it.laidT, it.goneT, it.how ('shout' | 'ball' | null: lifted)
// Events: 'shout', all with `voice`: { phase: 'gain' } | { phase: 'box', ball } | { phase: 'ready' } | { phase: 'speak', count, ball }
//   | { phase: 'done', hits } (a ring has reached its end: so many things it hit) | { phase: 'laid' } | { phase: 'bar', ball, left }
//   | { phase: 'break', by: 'shout' | 'ball' } | { phase: 'lift' }
import { within } from './bowls.js';
import { above } from './captives.js';
import { located } from './shared.js';

const HIGH = 3; // cm: a ball in the air passes over a bar
const AFTER = 0.8; // s: so long a ring that has reached its end is kept, for whoever draws it
const GAINS = ['bumper', 'sling', 'standup', 'drop', 'bash'];
const PLAYS = ['standup', 'drop', 'bumper', 'bash', 'rollover'];
const VOICES = new WeakMap();

/** The voice of a table, and the shouts that are in the air. */
export const voiceOf = (ph) => VOICES.get(ph);

const middle = (d) => (d.a ? [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2] : [d.x, d.y]);
/** How far x, y is from a bar. */
function away(it, x, y) {
  const [dx, dy] = [it.bx - it.ax, it.by - it.ay];
  const t = Math.max(0, Math.min(1, ((x - it.ax) * dx + (y - it.ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - it.ax - dx * t, y - it.ay - dy * t);
}

export default {
  list: 'shouts',
  defaults: { r: 2.2, w: 1.4, hits: 3, reach: 24, spread: 110, gain: 0.05, button: true, points: 1000 },
  types: { yes: 'button', texts: 'plays' },
  check(d) {
    const c = { ...this.defaults, ...d };
    const err = within(c, { reach: [6, 60], spread: [30, 400], gain: [0, 1] });
    const odd = (c.plays || []).filter((n) => !PLAYS.includes(n));
    if (odd.length) err.push(`\`plays\` knows ${PLAYS.join(', ')}, but not ${odd.join(', ')}`);
    if (d.kind !== undefined && d.kind !== 'bar') return [...err, 'kind can only be "bar": without it, this is a soapbox'];
    if (d.kind !== 'bar') return [...err, ...(located(c) ? [] : ['a soapbox needs x and y']), ...within(c, { r: [1.5, 5] })];
    if (![c.a, c.b].every((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]))) return [...err, 'a bar needs a: [x, y] and b: [x, y]'];
    err.push(...within(c, { w: [0.6, 3], hits: [0, 12] }));
    const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
    if (len < 3 || len > 40) err.push('a bar must be between 3 and 40 cm long');
    else if (Math.abs(c.b[1] - c.a[1]) < 0.12 * len) err.push('a ball could come to rest on a bar that lies level: let it slant, one end at least 12 cm in 100 higher than the other');
    return err;
  },
  build(ph, { def, cfg }) {
    if (!VOICES.has(ph)) VOICES.set(ph, { voice: 0, rings: [], n: 0, readyT: -9, spokeT: -9, plays: new Set(cfg.plays || PLAYS) });
    if (def.kind !== 'bar') return { bar: false, x: def.x, y: def.y, inside: new Set(), boxT: -9 };
    const on = def.on === true;
    const [x, y] = middle(def);
    return { bar: true, ax: def.a[0], ay: def.a[1], bx: def.b[0], by: def.b[1], x, y, on, first: on, want: on, left: cfg.hits, laidT: -9, goneT: -9, how: null, mat: ph.mats.rubber };
  },
  fresh(ph, it) {
    const V = voiceOf(ph);
    if (it !== ph.el.shouts[0] || !V.voice) return;
    V.voice = 0;
    ph.tell(it, 'shout', { phase: 'gain', voice: 0 });
  },
  /** The voice grows by `by`. Whoever fills it hears that it is ready. */
  gain(ph, by) {
    const V = voiceOf(ph);
    const first = ph.el.shouts[0];
    if (!(by > 0) || V.voice >= 1) return;
    V.voice = Math.min(1, V.voice + by);
    ph.tell(first, 'shout', { phase: 'gain', voice: V.voice });
    if (V.voice < 1) return;
    V.readyT = ph.time;
    ph.tell(first, 'shout', { phase: 'ready', voice: 1 });
  },
  /** Who can shout: every ball that is loose and in play. */
  loud: (ph) => ph.balls.filter((b) => !b.held && !(b.shooter && b.x > ph.plunger.x0)),
  /** Every ball in play shouts. Returns how many did. */
  speak(ph) {
    const V = voiceOf(ph);
    const first = ph.el.shouts[0];
    const balls = this.loud(ph);
    if (!balls.length) return 0;
    for (const b of balls) V.rings.push({ x: b.x, y: b.y, t: ph.time, r: 0, reach: first.cfg.reach, hits: 0, ball: b, end: 0 });
    Object.assign(V, { voice: 0, n: V.n + 1, spokeT: ph.time });
    const [b] = balls;
    ph.tell(first, 'shout', { phase: 'speak', count: balls.length, ball: b, x: b.x, y: b.y, voice: 0 });
    return balls.length;
  },
  set(ph, it, on, opts = {}) {
    if (it.bar) {
      it.want = !!on;
      if (on || !it.on) return;
      Object.assign(it, { on: false, goneT: ph.time, how: null });
      ph.tell(it, 'shout', { phase: 'lift', voice: voiceOf(ph).voice });
      return;
    }
    it.on = !!on;
    if (!on) return;
    if (Number.isFinite(opts.voice)) this.gain(ph, opts.voice);
    if (opts.shout) this.speak(ph);
  },
  action(ph, it, pressed) {
    if (!pressed || it !== ph.el.shouts[0] || !it.cfg.button || voiceOf(ph).voice < 1) return;
    this.speak(ph);
  },
  hear(ph, it, name, e) {
    if (it !== ph.el.shouts[0] || !GAINS.includes(name) || e.shout || e.echo || !e.ball?.alive) return;
    this.gain(ph, it.cfg.gain);
  },
  /** A bar is broken: by a shout, or by the ball that hit it once too often. */
  shatter(ph, it, by, ball) {
    Object.assign(it, { on: false, want: false, goneT: ph.time, how: by });
    ph.tell(it, 'shout', { phase: 'break', by, ball, voice: voiceOf(ph).voice });
  },
  /** What the ring of a shout does to something it has reached: it looks hit, and tells so. */
  strike(ph, ring, name, m, x, y) {
    const d = m.def;
    const e = { id: d.id, def: d, ball: ring.ball, speed: 160, x, y, shout: true };
    if (name === 'drop') {
      if (m.down) return;
      m.down = true;
      e.bank = d.bank;
    }
    if (name === 'bash') {
      const far = Math.hypot(x - ring.x, y - ring.y) || 1;
      Object.assign(m, { nx: (x - ring.x) / far, ny: (y - ring.y) / far, power: 0.6 });
      e.toy = m;
    }
    m.hitT = ph.time;
    ring.hits++;
    ph.emit(name, e);
  },
  /** Is a ball where this bar would lie? */
  taken(ph, it) {
    return ph.balls.some((b) => !b.held && !above(b, HIGH) && away(it, b.x, b.y) < b.r + it.cfg.w / 2 + 0.3);
  },
  step(ph, it, h) {
    if (it.bar) {
      if (!it.want || it.on || this.taken(ph, it)) return;
      Object.assign(it, { on: true, left: it.cfg.hits, laidT: ph.time, how: null });
      ph.tell(it, 'shout', { phase: 'laid', voice: voiceOf(ph).voice });
      return;
    }
    // a ball on the soapbox
    for (const b of ph.balls) {
      const there = it.on && !b.held && !above(b, 1.2) && Math.hypot(b.x - it.x, b.y - it.y) < it.cfg.r;
      if (!there) { it.inside.delete(b.id); continue; }
      if (it.inside.has(b.id)) continue;
      it.inside.add(b.id);
      it.boxT = ph.time;
      ph.tell(it, 'shout', { phase: 'box', ball: b, voice: voiceOf(ph).voice });
      this.gain(ph, 1);
    }
    if (it !== ph.el.shouts[0]) return;
    // the rings grow, and hit what they reach
    const V = voiceOf(ph);
    for (const ring of V.rings) {
      if (ring.end) continue;
      const from = ring.r;
      ring.r = Math.min(ring.reach, from + it.cfg.spread * h);
      const reached = (x, y) => { const far = Math.hypot(x - ring.x, y - ring.y); return far > from && far <= ring.r; };
      for (const [name, list] of [['standup', ph.standups], ['drop', ph.drops], ['bumper', ph.bumpers], ['bash', ph.toys], ['rollover', ph.rollovers]]) {
        if (!V.plays.has(name)) continue;
        for (const m of list) { const [x, y] = middle(m.def); if (reached(x, y)) this.strike(ph, ring, name, m, x, y); }
      }
      for (const bar of ph.el.shouts) {
        if (!bar.bar || !bar.on || away(bar, ring.x, ring.y) > ring.r) continue;
        ring.hits++;
        this.shatter(ph, bar, 'shout', ring.ball);
      }
      if (ring.r < ring.reach) continue;
      ring.end = ph.time;
      ph.tell(it, 'shout', { phase: 'done', hits: ring.hits, ball: ring.ball, x: ring.x, y: ring.y, voice: V.voice });
    }
    if (V.rings.length && V.rings[0].end && ph.time - V.rings[0].end > AFTER) V.rings.shift();
  },
  collide(ph, it, b) {
    if (!it.bar || !it.on || above(b, HIGH)) return;
    const sp = ph.seg(b, it.ax, it.ay, it.bx, it.by, it.mat, 0, 0, null, 1, b.r + it.cfg.w / 2);
    if (sp <= 0) return;
    const [x, y] = [b.x - b.nx * b.r, b.y - b.ny * b.r];
    ph.impact(b, 'wall', 'rubber', sp, x, y, { id: it.def.id });
    if (it.cool > 0 || sp < 25) return;
    it.cool = 0.12;
    it.hitT = ph.time;
    if (it.cfg.hits > 0 && --it.left <= 0) { this.shatter(ph, it, 'ball', b); return; }
    ph.tell(it, 'shout', { phase: 'bar', ball: b, speed: sp, left: Math.max(0, it.left), x, y, voice: voiceOf(ph).voice });
  },
  score: {
    shout: (e) => (e.phase === 'speak' ? e.def.points ?? 1000 : e.phase === 'break' ? e.def.points ?? 2500 : e.phase === 'box' ? 250 : e.phase === 'bar' ? 100 : 0),
  },
  sound: {
    shout: (e, play, pan) => {
      if (e.phase === 'speak') play('shoutSpeak', { many: e.count > 1, pan: pan(e.x) });
      else if (e.phase === 'ready') play('shoutReady', {});
      else if (e.phase === 'box') play('shoutBox', { pan: pan(e.x) });
      else if (e.phase === 'laid') play('shoutLaid', { pan: pan(e.x) });
      else if (e.phase === 'bar') play('shoutBar', { pan: pan(e.x), gain: Math.min(1, e.speed / 220), left: e.left });
      else if (e.phase === 'break') play('shoutBreak', { pan: pan(e.x), loud: e.by === 'shout' });
    },
  },
  voices: {
    // a voice that carries: a throat (a saw that jumps up and falls), two mouths that open (band noise), and the square answering
    shoutSpeak: (a, { many = false } = {}) => {
      for (const [k, t] of many ? [[1, 0], [1.26, 0.03], [0.84, 0.06]] : [[1, 0]]) {
        a.tone({ type: 'sawtooth', f: 300 * k, f2: 190 * k, dur: 0.34, a: 0.02, gain: many ? 0.14 : 0.22, t });
        a.tone({ type: 'square', f: 600 * k, f2: 380 * k, dur: 0.3, a: 0.02, gain: 0.05, t });
      }
      a.noise({ f: 900, f2: 1500, q: 4, dur: 0.3, a: 0.02, gain: 0.3 });
      a.noise({ f: 2600, f2: 2100, q: 6, dur: 0.26, a: 0.03, gain: 0.16 });
      a.noise({ f: 500, f2: 200, q: 0.8, dur: 0.7, a: 0.1, gain: 0.12, t: 0.12 }); // and it rolls on over the roofs
      a.tone({ type: 'sine', f: 110, f2: 60, dur: 0.3, gain: 0.3 });
    },
    // a throat is cleared, and a bright fifth says: now
    shoutReady: (a) => {
      a.tone({ type: 'triangle', f: 523, dur: 0.14, gain: 0.2 });
      a.tone({ type: 'triangle', f: 784, dur: 0.14, gain: 0.2, t: 0.1 });
      a.tone({ type: 'triangle', f: 1047, dur: 0.4, gain: 0.22, t: 0.2 });
      a.tone({ type: 'sine', f: 2093, dur: 0.5, gain: 0.07, t: 0.2 });
    },
    // boots on a wooden crate
    shoutBox: (a) => {
      a.noise({ f: 300, f2: 160, q: 1.2, dur: 0.09, gain: 0.5 });
      a.tone({ type: 'sine', f: 150, f2: 90, dur: 0.12, gain: 0.4 });
      a.noise({ f: 260, f2: 150, q: 1.2, dur: 0.08, gain: 0.35, t: 0.11 });
      a.tone({ type: 'sine', f: 130, f2: 80, dur: 0.1, gain: 0.3, t: 0.11 });
    },
    // tape is pulled off a roll and slapped down
    shoutLaid: (a) => {
      a.noise({ f: 1800, f2: 5200, q: 2.5, dur: 0.16, a: 0.02, gain: 0.3 });
      a.noise({ f: 400, f2: 120, q: 0.9, dur: 0.12, gain: 0.55, t: 0.15 });
      a.tone({ type: 'square', f: 70, f2: 45, dur: 0.16, gain: 0.3, t: 0.15 });
    },
    // a dead thud: it gives nothing back, but it has felt it
    shoutBar: (a, { gain = 1, left = 1 } = {}) => {
      const g = Math.max(0.4, gain);
      a.noise({ f: 220, f2: 110, q: 0.8, dur: 0.1, gain: 0.5 * g });
      a.tone({ type: 'sine', f: 95, f2: 60, dur: 0.14, gain: 0.4 * g });
      a.noise({ f: 3000 + 900 * Math.max(0, 3 - left), q: 5, dur: 0.05, gain: 0.14 * g, t: 0.01 }); // and it cracks a little more each time
    },
    // it tears, and the pieces are paper after all
    shoutBreak: (a, { loud = false } = {}) => {
      a.noise({ f: 5200, f2: 900, q: 1.2, dur: 0.24, gain: loud ? 0.5 : 0.4 });
      a.noise({ f: 1400, f2: 300, q: 0.7, dur: 0.4, a: 0.02, gain: 0.3, t: 0.04 });
      a.tone({ type: 'triangle', f: 660, f2: 990, dur: 0.2, gain: 0.16, t: 0.05 });
      a.tone({ type: 'triangle', f: 990, f2: 1320, dur: 0.3, gain: 0.14, t: 0.16 });
    },
  },
};
