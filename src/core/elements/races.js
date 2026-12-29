// Derby: a stand with a track for each of 2 to 5 little figures, one step above the other, under a clear cover. Every hit on a
// shot of theirs moves a figure on by one step, at a gallop. The first at the flag wins the race, then all are wound back.
//   { id, x, y, angleDeg: 270, w: 24, steps: 8, points: 100, prize: 10000,
//     runners: [{ name: 'Clover', color: '#2faa5a', figure: 'horse', by: ['ids of parts'], prize: 20000 },
//               { name: 'Rusty', color: '#8a8f98', figure: 'snail', pace: 6 }] }
//     x, y: the middle of its front edge; angle: the way it looks (270 = to the player). It is w wide and 1.6 cm deep for every
//          runner and 1.2 more. Whatever rolls behind it cannot be seen: stand it against the back or a side
//     by: hits on these parts move it on. The rules do it with ph.setPart(id, true, { step: 'Clover' })
//     pace: instead of `by`, a rival: it makes a step every so many seconds, about, from the first step of another one on and
//          while a ball is in play. At steps: 8 and pace: 6 it needs 48 s
//     figure: 'horse' | 'tortoise' | 'rocket' | 'snail' | 'duck' | 'car', or pieces as for a toy (src/render/parts/toys.js), 2 cm long,
//          1.8 high and looking to the right
//     points: for a step. prize: for a win of the player's, of one runner or of all of them; a rival that wins pays nothing
// Switched off, nobody moves and the lamps are dark. ph.setPart(id, true) brings everybody back to the start.
// Events: 'race:step' { runner: 0.., name, left }: so many steps to go   'race:lead' { runner, name }: another one is in front
//   'race:finish' { runner, name, mine, places: [names, the first one first] }, and with it 'race:win' (a runner with `by`) or 'race:lost' (a rival)
import { again, counts, house, live, placed, roofOf, strangers, wallsOf } from './reels.js';
import { blocks } from './captives.js';
import { located } from './shared.js';

export const FIGURES = ['horse', 'tortoise', 'rocket', 'snail', 'duck', 'car'];
export const TIER = 1.6; // cm: how deep the track of one runner is,
export const RISE = 0.8; // and how much higher than the one in front of it
export const BASE = 1.5; // the height of the first
export const COVER = 2.2; // the clear cover over the tracks
export const EDGE = 0.6; // before the first track and behind the last
export const START = 3; // cm from the left end of its tracks to the middle of a figure that waits
export const INNER = 0.7; // so much shorter than the stand are the tracks

export const deepOf = (n) => n * TIER + 2 * EDGE;
export const roofFor = (n) => [[0, BASE + 0.9], [0.9, BASE + COVER], [n * TIER, BASE + COVER + (n - 1) * RISE], [deepOf(n), BASE + COVER + (n - 1) * RISE]];

const FAST = 3.4; // steps a second
const PUSH = 16; // steps/s²
const CROUCH = 0.09; // s before it jumps off
const PARTY = 2.6; // s that the winner is cheered
const WIND = 7; // steps a second, on the way back

const USUAL = { angle: (3 * Math.PI) / 2, w: 24, steps: 8, points: 100, prize: 10000, runners: [] };
blocks('races', USUAL, (d) => house(d, d.w, deepOf(d.runners.length), roofFor(d.runners.length)).sides.slice(1));

/** Where on the table a runner is. */
function spot(it, i) {
  const H = it.house;
  const [u, a] = [START - (H.hw - INNER / 2) + it.field[i].s * it.pitch, EDGE + (i + 0.5) * TIER];
  return { x: H.x + u * H.ty + a * H.tx, y: H.y - u * H.tx + a * H.ty };
}
/** One step for runner i. */
function move(ph, it, i) {
  const r = it.field[i];
  if (!r || it.phase === 'done' || it.phase === 'back' || r.at >= it.cfg.steps) return;
  if (it.phase === 'wait') {
    it.phase = 'run';
    for (const q of it.field) if (q.pace) q.next = q.pace * (0.6 + 0.4 * ph.rand());
  }
  r.at++;
  if (!r.crouch && r.v < 0.5) r.crouch = CROUCH;
  ph.tell(it, 'race:step', { runner: i, name: r.name, left: it.cfg.steps - r.at, ...spot(it, i) });
  const first = it.lead === null;
  if (first || r.at > it.field[it.lead].at) {
    const other = it.lead !== i;
    it.lead = i;
    if (!first && other) ph.tell(it, 'race:lead', { runner: i, name: r.name, ...spot(it, i) });
  }
}
function finish(ph, it, i) {
  const r = it.field[i];
  it.phase = 'done';
  it.t = PARTY;
  it.lead = i;
  it.winner = i;
  const places = it.field.map((q, k) => ({ q, k })).sort((a, b) => (b.k === i) - (a.k === i) || b.q.s - a.q.s).map(({ q }) => q.name);
  const news = { runner: i, name: r.name, mine: !r.pace, places, ...spot(it, i) };
  ph.tell(it, 'race:finish', news);
  ph.tell(it, r.pace ? 'race:lost' : 'race:win', news);
}
function reset(it) {
  it.phase = it.field.some((r) => r.s > 0) ? 'back' : 'wait';
  it.lead = it.winner = null;
  for (const r of it.field) Object.assign(r, { at: 0, v: 0, crouch: 0 });
}

export default {
  list: 'races',
  defaults: USUAL,
  check(d, L) {
    if (!located(d)) return ['needs x and y'];
    const c = { ...this.defaults, ...d };
    const err = [];
    if (!Array.isArray(c.runners) || c.runners.length < 2 || c.runners.length > 5) return ['runners must be a list of 2 to 5, like { "name": "Clover", "color": "#2faa5a", "figure": "horse", "by": ["rampL"] }'];
    if (!(c.w >= 14 && c.w <= 40)) err.push('w must be between 14 and 40');
    if (!(Number.isInteger(c.steps) && c.steps >= 3 && c.steps <= 20)) err.push('steps must be a whole number from 3 to 20');
    c.runners.forEach((r, i) => {
      const who = `runner ${i + 1}${r?.name ? ` "${r.name}"` : ''}`;
      if (!r?.name) err.push(`${who} needs a name`);
      if (typeof r?.figure === 'string' && !FIGURES.includes(r.figure)) err.push(`${who}: figure "${r.figure}" is not known: use ${FIGURES.map((f) => `"${f}"`).join(', ')}, or a list of pieces`);
      if (r?.pace !== undefined && !(r.pace >= 0.5)) err.push(`${who}: pace must be 0.5 seconds or more`);
      if (r?.pace && r.by) err.push(`${who}: either it runs by itself (pace) or by hits (by), not both`);
      err.push(...strangers(L, r?.by).map((e) => `${who}: ${e}`));
    });
    if (c.runners.every((r) => r?.pace)) err.push('somebody has to run for the player: give one of the runners "by"');
    if (err.length) return err;
    return placed(L, c, c.w, deepOf(c.runners.length));
  },
  build(ph, it) {
    const { w, runners, steps } = it.cfg;
    return {
      // at: the steps it has made, s: where it is by now, v: steps a second, stride: how far through its gallop, crouch: s until it jumps off
      field: runners.map((r) => ({ name: r.name, pace: r.pace || 0, by: new Set([].concat(r.by ?? [])), at: 0, s: 0, v: 0, stride: 0, crouch: 0, next: 0 })),
      heard: new Map(),
      phase: 'wait', // → 'run' → 'done' → 'back' → 'wait'
      t: 0, lead: null, winner: null,
      house: house(it.cfg, w, deepOf(runners.length), roofFor(runners.length)),
      pitch: (w - 5.4) / steps, // cm: how long a step is
    };
  },
  set(ph, it, on, { step = null } = {}) {
    it.on = !!on;
    if (step === null) { if (on) reset(it); return; }
    move(ph, it, typeof step === 'number' ? step : it.field.findIndex((r) => r.name === step));
  },
  hear(ph, it, name, e) {
    if (!it.on || !it.field.some((r) => r.by.has(e.id)) || !counts(name, e) || again(ph, it, e.id)) return;
    it.field.forEach((r, i) => { if (r.by.has(e.id)) move(ph, it, i); });
  },
  step(ph, it, h) {
    if (it.phase === 'wait' || !it.on) return;
    if (it.phase === 'back') {
      let far = 0;
      for (const r of it.field) far = Math.max(far, (r.s = Math.max(0, r.s - WIND * h)));
      if (!far) it.phase = 'wait';
      return;
    }
    if (it.phase === 'done' && (it.t -= h) <= 0) { reset(it); return; }
    const racing = it.phase === 'run' && live(ph);
    for (let i = 0; i < it.field.length; i++) {
      const r = it.field[i];
      if (racing && r.pace && (r.next -= h) <= 0) { r.next = r.pace * (0.85 + 0.3 * ph.rand()); move(ph, it, i); }
      if (r.crouch > 0) { r.crouch = Math.max(0, r.crouch - h); continue; }
      const left = r.at - r.s;
      if (left <= 0) { r.v = 0; continue; }
      r.v += Math.max(-PUSH * h, Math.min(PUSH * h, Math.min(FAST, Math.sqrt(2 * PUSH * left) + 0.05) - r.v));
      r.s = Math.min(r.at, r.s + r.v * h);
      r.stride = (r.stride + 2 * r.v * h) % 1; // two bounds to a step
      if (it.phase === 'run' && r.s >= it.cfg.steps) finish(ph, it, i);
    }
  },
  ground: (ph, it, b, g) => roofOf(ph, it.house, b, g),
  collide: (ph, it, b) => wallsOf(ph, it, it.house, b),
  hum: (it) => (it.phase === 'back' ? 0.5 : 0),
  score: {
    'race:step': (e) => ({ points: e.item.field[e.runner].pace ? 0 : e.item.cfg.points }),
    'race:lead': (e) => ({ say: `${e.name.toUpperCase()} LEADS` }),
    'race:win': (e) => ({ points: e.item.cfg.runners[e.runner].prize ?? e.item.cfg.prize, say: `${e.name.toUpperCase()} WINS` }),
    'race:lost': (e) => ({ say: `${e.name.toUpperCase()} WAS FASTER` }),
  },
  sound: {
    'race:step': (e, play, pan) => play('raceStep', { figure: e.item.cfg.runners[e.runner].figure, rival: !!e.item.field[e.runner].pace, left: e.left, slot: `lane${e.runner}`, pan: pan(e.x) }),
    'race:lead': (e, play, pan) => play('raceLead', { pan: pan(e.x) }),
    'race:win': (e, play, pan) => play('raceWin', { pan: pan(e.x) }),
    'race:lost': (e, play, pan) => play('raceLost', { pan: pan(e.x) }),
  },
  voices: {
    // two bounds: hoofs on tin, a rocket's puff, something soft that crawls, a motor
    raceStep: (a, p) => {
      const g = p.rival ? 0.4 : 1;
      if (p.figure === 'rocket') a.noise({ type: 'lowpass', f: 2600, f2: 500, dur: 0.3, gain: 0.35 * g, body: 0.4 });
      else if (p.figure === 'car') a.tone({ type: 'sawtooth', f: 90, f2: 210, dur: 0.3, gain: 0.12 * g, a: 0.03, body: 0.5 });
      else if (p.figure === 'snail' || p.figure === 'tortoise') for (let i = 0; i < 2; i++) a.tone({ f: 210, f2: 330, dur: 0.12, gain: 0.2 * g, a: 0.03, t: i * 0.17 });
      else for (let i = 0; i < 2; i++) for (const [t, f] of [[0, 760], [0.06, 940], [0.11, 640]]) {
        a.tone({ type: 'triangle', f, f2: f * 0.7, dur: 0.035, gain: 0.34 * g, t: i * 0.18 + t, body: 0.4 });
        a.noise({ f: 1500, q: 2, dur: 0.012, gain: 0.35 * g, t: i * 0.18 + t });
      }
      if (!p.rival) a.bell({ f: a.note(8 - Math.min(8, p.left ?? 0), 1), gain: 0.07, dur: 0.35, t: 0.05 }); // it climbs towards the flag
    },
    raceLead: (a) => [2, 4].forEach((n, i) => a.tone({ type: 'square', f: a.chord(n), dur: 0.1, gain: 0.05, t: 0.12 + i * 0.09 })),
    // the call of the track, and the crowd
    raceWin: (a) => {
      [0, 1, 2, 3, 2, 3, 4].forEach((n, i) => {
        const [t, f] = [a.step(i, 0.1), a.chord(n, 1)];
        a.tone({ type: 'sawtooth', f, dur: i === 6 ? 0.7 : 0.11, gain: 0.06, t, a: 0.008 });
        a.tone({ type: 'triangle', f, dur: i === 6 ? 0.8 : 0.12, gain: 0.14, t, a: 0.005 });
      });
      a.noise({ f: 1100, q: 0.6, dur: 2.2, a: 0.5, gain: 0.12, t: 0.2 });
      a.noise({ f: 2300, q: 0.9, dur: 1.7, a: 0.4, gain: 0.06, t: 0.4 });
    },
    raceLost: (a) => [4, 2, 1, 0].forEach((n, i) => a.tone({ type: 'triangle', f: a.note(n), dur: 0.2, gain: 0.16, t: i * 0.13 })),
  },
};
