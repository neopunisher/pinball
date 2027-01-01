// Solid shadows: a small sun crosses the sky over the table, and the shadow of whatever stands in its light is solid. A shadow
// is a wall that lies on the playfield from the foot of its gnomon away from the light: long while the sun is low, short at noon.
// It swings as the sun moves, slowly, like a door, and takes a ball it touches along. It never squeezes a ball against
// anything and is never laid on top of one: such a ball is "in the dark", and the shadow lets it through until it is out. Nor is
// it a shelf: a ball that comes to rest on one, caught between it and something else, sinks through after REST seconds.
//   { id, kind: 'sun', secs: 90, night: 0.25, start: 0.1, lowDeg: 12, highDeg: 38, flatDeg: 14, holds: 3, hold: 4, button: true }
//     one for each table. secs: a day and a night. night: the share of that which is night (0: none). start: the time of day
//     the table wakes up with, as a share of the daylight. lowDeg, highDeg: how high the sun stands at dawn and at noon.
//     flatDeg: no shadow lies flatter across the table than this, so that no ball comes to rest on one: the sun rises with the
//     shadows pointing up and to the left, at noon they point straight up the table, at dusk up and to the right.
//     holds, hold: the player's launch button holds the sun still for `hold` seconds, `holds` times with every ball.
//     button: false leaves that to the rules. x, y, far: only for its model, see render/elements/shadows.js
//   { id, x, y, h: 5, r: 0.9, most: 14, style: 'obelisk' }       a gnomon: it is solid itself, r wide at its foot and h high,
//     and so is its shadow: 2 r wide, h / tan(height of the sun) long, but never longer than `most`, and it ends at the side
//     walls. on: false: it stands there and casts none. style: 'obelisk', 'fin' or 'ring', what it looks like. great: true
//     marks the one whose shadow the hour stones go by (else the first)
//   { id, kind: 'stone', x, y, r: 1.3, spanDeg: 9, points: 2500, of: 'great' }   an hour stone. It strikes (it is lit and
//     worth hitting, once) while the shadow of the great gnomon points at it, to within spanDeg
//   { id, kind: 'lantern', x, y, h: 3, on: false }                a lamp post. Lit, in the dark (at night, or while the sun is
//     eclipsed) it throws shadows of its own, which fan out from it and stand still
// Rules: { "part": sun, "time": 0.5 } lets the sun race on to that time of day (0 dawn, 0.5 noon, 1 nightfall, or 'dawn',
//   'morning', 'noon', 'afternoon', 'dusk', 'night') within `sec` 1.5; "pace": 2 makes the days twice as short; "on": false
//   stops it where it is; "hold": 6 holds it for so long; "holds": 3 gives the player so many again; "eclipse": true covers it
//   (no shadows but the lantern's), false uncovers it. { "part": stone, "lit": 20 } lights a stone for so long, whatever the hour.
//   With a new ball the sun runs at its own pace again and is uncovered; the time of day stays.
// sunOf(ph): the sun, with at (days since the table woke up), u (0 to 1 from dawn to nightfall, null at night), k (how much
//   light, 0 to 1), phi (which way the shadows point), alt (how high it stands), heldT, holds, rate.
//   A gnomon: it.solid, it.k (how dark, 0 to 1), it.bx, it.by (the tip of its shadow), it.len. A stone: it.lit, it.aim.
// Events: 'shadow' { phase: 'dawn' | 'noon' | 'dusk' | 'night' } from the sun | { phase: 'hold', holds (left) } | { phase: 'go' }
//   | { phase: 'eclipse', on } | { phase: 'lantern', on } | { phase: 'wall', ball, speed } a ball against a shadow
//   | { phase: 'dark', ball } a shadow lets a ball through | { phase: 'gnomon', ball, speed } a ball against the thing itself
//   | { phase: 'hour', hour } a stone begins to strike (hour: which, from 0) | { phase: 'past', hour } | { phase: 'strike', ball, hour } a hit on a stone that
//   strikes | { phase: 'knock', ball } and on one that does not
import { least, rests, solid, stands, within } from './bowls.js';
import { above } from './captives.js';
import { reach } from './mills.js';
import { knock, located } from './shared.js';

export const STYLES = ['obelisk', 'fin', 'ring'];
export const STONE = 2.2; // cm: how high an hour stone is
const KINDS = ['sun', 'stone', 'lantern'];
const TIMES = { __proto__: null, dawn: 0.04, morning: 0.25, noon: 0.5, afternoon: 0.75, dusk: 0.93, night: 1.02 };
const MARKS = [['dawn', 0], ['noon', 0.5], ['dusk', 0.82], ['night', 1]]; // when the sun says what time it is, as shares of the daylight
const FADE = 0.03; // of the daylight: so long the light takes to come and to go
const BRAKE = 0.25; // s: the sun stops and starts within this
const COVER = 0.8; // s: an eclipse takes this long
const FLAT = 1.2; // cm: a ball higher up than this flies over a shadow, which lies on the floor
const DEEP = 0.02; // cm: a ball further inside a shadow than its own speed explains is held there by something else
const LEAP = 0.4; // cm in one step: the tip has not moved there, it has jumped
const REST = 1.6; // s: for so long a shadow carries a ball that lies on it and goes nowhere
const VELVET = { e: 0.3, fade: 0, mu: 0.3 }; // a shadow gives little back
const DEG = Math.PI / 180;
const SUNS = new WeakMap();

const kindOf = (d) => d.kind ?? 'gnomon';
const post = (d) => solid([d.x, d.y], undefined, d.r ?? (d.kind === 'stone' ? 1.3 : d.kind === 'lantern' ? 0.6 : 0.9), d.id);
stands.push((L) => (L.shadows || []).filter((d) => d.kind !== 'sun' && located(d)).map(post));

/** The sun of a table, if it has one. */
export function sunOf(ph) {
  if (!SUNS.has(ph)) SUNS.set(ph, ph.el.shadows.find((it) => it.def.kind === 'sun') || null);
  return SUNS.get(ph);
}
const approach = (v, to, by) => v + Math.max(-by, Math.min(by, to - v));

/** How far a shadow can reach from x, y along dx, dy before it meets the side of the table. */
function room(L, x, y, dx, dy) {
  const right = L.laneX ?? L.width;
  const R = L.width / 2;
  let t = dx > 1e-9 ? (right - x) / dx : dx < -1e-9 ? -x / dx : Infinity;
  if (dy < -1e-9) t = Math.min(t, -y / dy);
  if (y + dy * t <= L.length - R) return Math.max(0, t);
  const [ox, oy] = [x - R, y - (L.length - R)];
  const b = ox * dx + oy * dy;
  const q = b * b - ox * ox - oy * oy + R * R;
  return q > 0 ? Math.max(0, Math.min(t, Math.sqrt(q) - b)) : Math.max(0, t);
}

/** The sun moves on. Whoever asks first in a step does it, whatever the order of the parts. */
function tick(ph, h) {
  const sun = sunOf(ph);
  if (!sun || sun.tickT === ph.time) return sun;
  sun.tickT = ph.time;
  const c = sun.cfg;
  const day = 1 - c.night;
  if (sun.heldT > 0 && (sun.heldT -= h) <= 0) {
    sun.heldT = 0;
    ph.tell(sun, 'shadow', { phase: 'go', holds: sun.holds });
  }
  const want = sun.on && !(sun.heldT > 0) ? sun.pace : 0;
  sun.rate = approach(sun.rate, want, (Math.max(1, sun.pace) * h) / BRAKE);
  let next = sun.at + (sun.rate * h) / c.secs;
  if (sun.race) {
    const r = sun.race;
    const k = Math.min(1, (ph.time - r.t) / r.sec);
    next = r.from + r.span * k * k * (3 - 2 * k);
    if (k >= 1) sun.race = null;
  }
  for (const [phase, m] of MARKS) if (Math.floor(next - m * day) > Math.floor(sun.at - m * day) && (c.night > 0 || m < 1)) ph.tell(sun, 'shadow', { phase });
  sun.at = next;
  sun.ecl = approach(sun.ecl, sun.eclipse ? 1 : 0, h / COVER);
  const p = next - Math.floor(next);
  if (p >= day) {
    Object.assign(sun, { u: null, moon: (p - day) / c.night, k: 0 });
    return sun;
  }
  const u = p / day;
  sun.u = u;
  sun.moon = null;
  sun.phi = Math.PI - c.flat - (Math.PI - 2 * c.flat) * u;
  sun.alt = c.low + (c.high - c.low) * Math.sin(Math.PI * u);
  sun.dx = Math.cos(sun.phi);
  sun.dy = Math.sin(sun.phi);
  sun.cot = 1 / Math.tan(sun.alt);
  sun.k = (c.night > 0 ? Math.min(1, u / FADE, (1 - u) / FADE) : 1) * (1 - sun.ecl);
  return sun;
}

/** The gnomon that the hour stones go by. */
function great(ph, it) {
  if (it.dial === undefined) {
    const all = ph.el.shadows.filter((o) => kindOf(o.def) === 'gnomon');
    const g = (it.dial = (it.cfg.of && ph.parts.get(it.cfg.of)) || all.find((o) => o.def.great) || all[0] || null);
    if (g) {
      const far = Math.hypot(it.def.x - g.def.x, it.def.y - g.def.y) || 1;
      it.ux = (it.def.x - g.def.x) / far;
      it.uy = (it.def.y - g.def.y) / far;
    }
  }
  return it.dial;
}

export default {
  list: 'shadows',
  defaults: { h: 5, r: 0.9, most: 14, secs: 90, night: 0.25, start: 0.1, low: 12 * DEG, high: 38 * DEG, flat: 14 * DEG, holds: 3, hold: 4, far: 27, span: 9 * DEG, button: true },
  types: { yes: 'button great', text: 'style of' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    const all = L.shadows || [];
    if (d.kind !== undefined && !KINDS.includes(d.kind)) return [`kind can only be ${KINDS.join(', ')}: without it, this is a gnomon`];
    if (d.kind === 'sun') {
      const err = within({ ...c, lowDeg: c.low / DEG, highDeg: c.high / DEG, flatDeg: c.flat / DEG }, { secs: [10, 600], night: [0, 0.8], start: [0, 1], lowDeg: [4, 40], highDeg: [10, 85], flatDeg: [8, 45], holds: [0, 9], hold: [0.5, 20], far: [10, 60] });
      if (c.high < c.low) err.push('highDeg, how high the sun stands at noon, must not be below lowDeg');
      if (all.find((o) => o.kind === 'sun') !== d) err.push('a table has one sun: take this one out');
      return err;
    }
    if (!located(c)) return ['needs x and y'];
    const err = [];
    const light = all.some((o) => o.kind === 'sun' || o.kind === 'lantern');
    if (d.kind === 'lantern') err.push(...within(c, { h: [1, 11] }));
    else if (d.kind === 'stone') {
      err.push(...within({ ...c, r: d.r ?? 1.3, spanDeg: c.span / DEG }, { r: [0.6, 3], spanDeg: [2, 30] }));
      const gnomons = all.filter((o) => kindOf(o) === 'gnomon');
      if (!gnomons.length) err.push('an hour stone goes by the shadow of a gnomon: the table has none');
      else if (c.of !== undefined && !gnomons.some((o) => o.id === c.of)) err.push(`\`of\` must name a gnomon: ${gnomons.map((o) => o.id).join(', ')}`);
    } else {
      err.push(...within(c, { h: [1, 11], r: [0.5, 2.5], most: [3, 60] }));
      if (c.style !== undefined && !STYLES.includes(c.style)) err.push(`style must be one of ${STYLES.join(', ')}`);
      if (!light) err.push('casts no shadow without a light: give the table a sun, { "id": "sun", "kind": "sun" }');
    }
    if (err.length) return err;
    const wall = rests(L, [post(d)]);
    if (wall) err.push(`a ball could come to rest between it and "${wall}": leave ${least(2 * L.ballRadius + 0.1)} cm or more there, or none`);
    return err;
  },
  build(ph, { def, cfg }) {
    const kind = kindOf(def);
    if (kind === 'sun') {
      const sun = { at: cfg.start * (1 - cfg.night), rate: def.on === false ? 0 : 1, pace: 1, race: null, heldT: 0, holds: cfg.holds, eclipse: false, ecl: 0, u: null, moon: null, k: 0, phi: Math.PI / 2, alt: cfg.low, dx: 0, dy: 1, cot: 1, tickT: -1 };
      return sun;
    }
    if (kind === 'lantern') return { on: def.on === true, first: def.on === true, k: 0, r: def.r ?? 0.6 };
    if (kind === 'stone') return { r: def.r ?? 1.3, lit: false, aim: false, rung: false, litT: 0, n: ph.layout.shadows.filter((o) => o.kind === 'stone').indexOf(def) };
    return { solid: false, k: 0, len: 0, dx: 0, dy: 1, bx: def.x, by: def.y, tvx: 0, tvy: 0, dark: new WeakSet(), lies: new WeakMap(), lamp: undefined, wallT: -9 };
  },
  fresh(ph, it) {
    const kind = kindOf(it.def);
    it.on = it.first;
    if (kind === 'sun') Object.assign(it, { pace: 1, heldT: 0, holds: it.cfg.holds, eclipse: false });
    if (kind === 'stone') Object.assign(it, { litT: 0, rung: false });
  },
  /** The player holds the sun still, or the rules do. */
  hold(ph, it, sec, left = it.holds) {
    it.heldT = sec;
    it.holds = left;
    ph.tell(it, 'shadow', { phase: 'hold', holds: left, sec });
  },
  action(ph, it, pressed) {
    if (!pressed || it.def.kind !== 'sun' || !it.cfg.button || !it.on || it.heldT > 0 || it.holds <= 0 || !(it.k > 0)) return;
    this.hold(ph, it, it.cfg.hold, it.holds - 1);
  },
  set(ph, it, on, { time, sec = 1.5, pace, hold, holds, eclipse, lit } = {}) {
    const kind = kindOf(it.def);
    if (kind === 'lantern') {
      if (it.on !== !!on) ph.tell(it, 'shadow', { phase: 'lantern', on: !!on });
      it.on = !!on;
      return;
    }
    it.on = !!on;
    if (kind === 'stone' && on && lit > 0) Object.assign(it, { litT: lit, rung: false });
    if (kind !== 'sun') return;
    if (Number.isFinite(pace)) it.pace = Math.max(0, Math.min(30, pace));
    if (Number.isFinite(holds)) it.holds = Math.max(0, Math.round(holds));
    if (hold > 0) this.hold(ph, it, hold);
    if (eclipse !== undefined && !!eclipse !== it.eclipse) {
      it.eclipse = !!eclipse;
      ph.tell(it, 'shadow', { phase: 'eclipse', on: it.eclipse });
    }
    const to = typeof time === 'string' ? TIMES[time] : time;
    if (!Number.isFinite(to)) return;
    // on to that hour, never back: what is past is tomorrow's
    const day = 1 - it.cfg.night;
    const goal = Math.min(to, 1) * day + (to > 1 ? Math.min(1, to - 1) * it.cfg.night : 0);
    const now = it.at - Math.floor(it.at);
    const span = goal - now + (goal < now - 1e-9 ? 1 : 0);
    if (sec > 0) it.race = { from: it.at, span, t: ph.time, sec };
    else { it.race = null; it.at += span; }
  },
  step(ph, it, h) {
    const sun = tick(ph, h);
    const kind = kindOf(it.def);
    if (kind === 'sun') return;
    const c = it.cfg;
    if (kind === 'lantern') {
      it.k = approach(it.k, it.on && !(sun?.k > 0.05) ? 1 : 0, h / 0.4);
      return;
    }
    if (kind === 'stone') {
      const g = great(ph, it);
      if (it.litT > 0) it.litT -= h;
      it.aim = !!g?.solid && it.ux * g.dx + it.uy * g.dy > Math.cos(c.span);
      if (!it.aim) it.rung = false;
      const lit = it.on && (it.litT > 0 || (it.aim && !it.rung));
      if (lit === it.lit) return;
      it.lit = lit;
      ph.tell(it, 'shadow', { phase: lit ? 'hour' : 'past', hour: it.n });
      return;
    }
    // a gnomon: where its shadow lies now
    if (it.lamp === undefined) { // what the lantern makes of it never changes
      const lamp = ph.el.shadows.find((o) => o.def.kind === 'lantern');
      it.lamp = null;
      if (lamp) {
        const [lx, ly] = [it.def.x - lamp.def.x, it.def.y - lamp.def.y];
        const far = Math.hypot(lx, ly) || 1;
        const high = lamp.cfg.h > c.h + 0.05 ? (far * c.h) / (lamp.cfg.h - c.h) : Infinity;
        it.lamp = { of: lamp, dx: lx / far, dy: ly / far, len: Math.max(0, Math.min(c.most, high, room(ph.layout, it.def.x, it.def.y, lx / far, ly / far) - c.r)) };
      }
    }
    let [dx, dy, len, k] = [it.dx, it.dy, it.len, 0];
    if (it.on && sun?.k > 0) {
      dx = sun.dx;
      dy = sun.dy;
      len = Math.max(0, Math.min(c.most, c.h * sun.cot, room(ph.layout, it.def.x, it.def.y, dx, dy) - c.r));
      k = sun.k;
    } else if (it.on && it.lamp?.of.k > 0) {
      ({ dx, dy, len } = it.lamp);
      k = it.lamp.of.k;
    }
    const bx = it.def.x + dx * len;
    const by = it.def.y + dy * len;
    const was = it.solid;
    it.solid = k >= 0.5 && len > 0.5;
    const jump = !was || !it.solid || Math.hypot(bx - it.bx, by - it.by) > LEAP;
    it.tvx = jump ? 0 : (bx - it.bx) / h;
    it.tvy = jump ? 0 : (by - it.by) / h;
    Object.assign(it, { dx, dy, len, k, bx, by });
  },
  collide(ph, it, b) {
    const kind = kindOf(it.def);
    if (kind === 'sun') return;
    const { x, y } = it.def;
    const c = it.cfg;
    if (kind !== 'gnomon') {
      const stone = kind === 'stone';
      const rb = reach(b, stone ? STONE : c.h);
      if (!rb || b.z < 0) return;
      const sp = ph.round(b, x, y, it.r, ph.mats.metal, 0, 0, 1, rb);
      if (sp <= 0) return;
      knock(ph, it, b, sp, 'post', stone ? 'wood' : 'metal');
      if (!stone || sp < 25 || it.cool > 0) return;
      it.cool = 0.3;
      it.hitT = ph.time;
      const lit = it.lit;
      if (lit && !(it.litT > 0)) { it.rung = true; it.lit = false; }
      ph.tell(it, 'shadow', { phase: lit ? 'strike' : 'knock', ball: b, speed: sp, hour: it.n });
      return;
    }
    const rb = reach(b, c.h);
    if (rb && b.z >= 0) {
      const sp = ph.round(b, x, y, c.r, ph.mats.metal, 0, 0, 1, rb);
      if (sp > 0) {
        knock(ph, it, b, sp, 'post', 'wood');
        if (sp > 25 && it.cool <= 0) {
          it.cool = 0.15;
          it.hitT = ph.time;
          ph.tell(it, 'shadow', { phase: 'gnomon', ball: b, speed: sp });
        }
      }
    }
    // its shadow: a bar with round ends from the foot to the tip
    if (!it.solid || above(b, FLAT) || b.z < 0) { if (!it.solid) it.dark.delete(b); return; }
    const [lx, ly] = [it.bx - x, it.by - y];
    const t = Math.max(0, Math.min(1, ((b.x - x) * lx + (b.y - y) * ly) / (lx * lx + ly * ly)));
    const [nx, ny] = [b.x - x - lx * t, b.y - y - ly * t];
    const far = b.r + c.r;
    const d = Math.hypot(nx, ny);
    if (d >= far) { it.dark.delete(b); return; }
    if (it.dark.has(b)) return;
    const [svx, svy] = [it.tvx * t, it.tvy * t];
    const closing = d > 1e-6 ? ((svx - b.vx) * nx + (svy - b.vy) * ny) / d : 0;
    if (far - d > DEEP + 1.5 * Math.max(0, closing) * ph.h) { // something else holds it there, or the shadow has fallen on it
      it.dark.add(b);
      ph.tell(it, 'shadow', { phase: 'dark', ball: b, x: b.x, y: b.y });
      return;
    }
    // it lies on it, pressed down by the slope of the table, and goes nowhere
    if (ny * ph.slope - nx * ph.cross > 50 * d && Math.hypot(b.vx, b.vy) < 8) {
      let on = it.lies.get(b);
      if (!on || ph.time - on.last > 0.2) it.lies.set(b, (on = { since: ph.time, last: 0 }));
      on.last = ph.time;
      if (ph.time - on.since > REST) {
        it.lies.delete(b);
        it.dark.add(b);
        ph.tell(it, 'shadow', { phase: 'dark', ball: b, x: b.x, y: b.y });
        return;
      }
    } else it.lies.delete(b);
    const sp = ph.seg(b, x, y, it.bx, it.by, VELVET, svx, svy, null, 1, far);
    if (sp <= 0) return;
    const [hx, hy] = [b.x - b.nx * b.r, b.y - b.ny * b.r];
    ph.impact(b, 'wall', 'rubber', sp, hx, hy, { id: it.def.id });
    if (sp < 25 || it.wallT > ph.time - 0.15) return;
    it.wallT = ph.time;
    ph.tell(it, 'shadow', { phase: 'wall', ball: b, speed: sp, x: hx, y: hy });
  },
  score: {
    shadow: (e) => (e.phase === 'strike' ? e.def.points ?? 2500 : e.phase === 'knock' ? 100 : e.phase === 'gnomon' ? e.def.points ?? 250 : e.phase === 'wall' ? 30 : 0),
  },
  sound: {
    shadow: (e, play, pan) => {
      const at = { pan: pan(e.x ?? 26) };
      if (e.phase === 'wall') play('shadowWall', { ...at, gain: Math.min(1, e.speed / 240) });
      else if (e.phase === 'gnomon') play('shadowStone', { ...at, gain: Math.min(1, e.speed / 240) });
      else if (e.phase === 'knock') play('shadowStone', { ...at, gain: Math.min(1, e.speed / 240), small: true });
      else if (e.phase === 'strike') play('shadowStrike', { ...at, n: e.hour ?? 0 });
      else if (e.phase === 'hour') play('shadowHour', { ...at, n: e.hour ?? 0 });
      else if (e.phase === 'dark') play('shadowDark', at);
      else if (e.phase === 'hold') play('shadowHold', {});
      else if (e.phase === 'go') play('shadowGo', {});
      else if (e.phase === 'eclipse') play('shadowEclipse', { on: !!e.on });
      else if (e.phase === 'lantern') { if (e.on) play('shadowLantern', at); }
      else if (e.phase !== 'past') play('shadowTime', { time: e.phase });
    },
  },
  voices: {
    // a ball into a heavy curtain: it is swallowed, and the dust whispers
    shadowWall: (a, { gain = 1 } = {}) => {
      const g = Math.max(0.35, gain);
      a.noise({ f: 420, f2: 180, q: 0.8, dur: 0.12, gain: 0.5 * g });
      a.tone({ type: 'sine', f: 300, f2: 250, dur: 0.1, gain: 0.25 * g });
      a.noise({ f: 2400, f2: 900, q: 1.4, dur: 0.16, a: 0.02, gain: 0.12 * g, t: 0.02 });
    },
    // sandstone: a dry knock with a short ring in it. An hour stone is smaller and sounds higher
    shadowStone: (a, { gain = 1, small = false } = {}) => {
      const g = Math.max(0.4, gain);
      const k = small ? 1.5 : 1;
      a.noise({ f: 1500 * k, q: 1.5, dur: 0.03, gain: 0.5 * g });
      a.tone({ type: 'triangle', f: 520 * k, f2: 380 * k, dur: 0.09, gain: 0.3 * g });
      a.tone({ type: 'sine', f: 1340 * k, dur: 0.16, gain: 0.07 * g, t: 0.01 });
    },
    // an hour begins: one soft bell for each stone, up the scale from dawn to dusk
    shadowHour: (a, { n = 0 } = {}) => {
      a.tone({ type: 'sine', f: a.note(n * 2, 1), dur: 0.7, a: 0.01, gain: 0.16 });
      a.tone({ type: 'sine', f: 2.76 * a.note(n * 2, 1), dur: 0.35, gain: 0.05 });
    },
    // and is struck: the bell of that stone, hard, with the fifth over it and the brass of the dial under it
    shadowStrike: (a, { n = 0 } = {}) => {
      a.noise({ f: 3200, q: 2, dur: 0.03, gain: 0.4 });
      a.tone({ type: 'triangle', f: a.note(n * 2, 1), dur: 0.8, gain: 0.26 });
      a.tone({ type: 'sine', f: a.note(n * 2 + 4, 1), dur: 0.7, gain: 0.14, t: 0.06 });
      a.tone({ type: 'sine', f: 2.76 * a.note(n * 2, 1), dur: 0.5, gain: 0.08 });
      a.tone({ type: 'sine', f: a.note(n * 2, 0), dur: 0.5, gain: 0.16 });
    },
    // through a shadow: for a moment there is no sound at all, then the air comes back
    shadowDark: (a) => {
      a.noise({ f: 700, f2: 3400, q: 1.2, dur: 0.22, a: 0.08, gain: 0.2 });
      a.tone({ type: 'sine', f: 420, f2: 700, dur: 0.2, a: 0.05, gain: 0.08 });
    },
    // the sun stands still: a glass rim is touched, and the day holds its breath
    shadowHold: (a) => {
      a.tone({ type: 'sine', f: a.note(4, 2), dur: 0.8, a: 0.03, gain: 0.14 });
      a.tone({ type: 'sine', f: a.note(7, 2), dur: 0.7, a: 0.05, gain: 0.1, t: 0.05 });
      a.noise({ f: 6000, q: 4, dur: 0.25, a: 0.05, gain: 0.08 });
    },
    // and moves on: the tick of a great clock taking up again
    shadowGo: (a) => {
      a.noise({ f: 2200, q: 3, dur: 0.02, gain: 0.35 });
      a.tone({ type: 'triangle', f: a.note(4, 1), f2: a.note(2, 1), dur: 0.18, gain: 0.12, t: 0.02 });
      a.noise({ f: 1700, q: 3, dur: 0.02, gain: 0.25, t: 0.22 });
    },
    // the time of day: three notes up at dawn, one bell at noon, three down at dusk, and two low ones for the night
    shadowTime: (a, { time = 'noon' } = {}) => {
      const tune = { dawn: [[0, 1], [2, 1], [4, 1]], noon: [[7, 1]], dusk: [[4, 1], [2, 1], [0, 1]], night: [[0, 0], [4, 0]] }[time] || [[0, 1]];
      tune.forEach(([n, oct], i) => {
        a.tone({ type: time === 'noon' ? 'triangle' : 'sine', f: a.note(n, oct), dur: time === 'noon' ? 0.9 : 0.45, a: 0.02, gain: time === 'night' ? 0.16 : 0.13, t: i * 0.16 });
        if (time === 'noon') a.tone({ type: 'sine', f: 2 * a.note(n, oct), dur: 0.6, gain: 0.05 });
      });
    },
    // the moon slides over the sun: the light drains away downwards. And comes back upwards
    shadowEclipse: (a, { on = true } = {}) => {
      a.tone({ type: 'sawtooth', f: on ? 330 : 110, f2: on ? 82 : 330, dur: 0.85, a: 0.05, gain: 0.1 });
      a.tone({ type: 'sine', f: on ? 660 : 220, f2: on ? 165 : 660, dur: 0.85, a: 0.05, gain: 0.12 });
      a.noise({ f: on ? 5000 : 600, f2: on ? 300 : 5000, q: 1, dur: 0.8, a: 0.1, gain: 0.14 });
    },
    // a match, and the wick takes
    shadowLantern: (a) => {
      a.noise({ f: 4200, f2: 2600, q: 1.2, dur: 0.14, gain: 0.3 });
      a.noise({ f: 900, f2: 500, q: 0.8, dur: 0.3, a: 0.04, gain: 0.16, t: 0.12 });
      a.tone({ type: 'sine', f: a.note(2, 1), dur: 0.3, a: 0.04, gain: 0.08, t: 0.14 });
    },
  },
};
