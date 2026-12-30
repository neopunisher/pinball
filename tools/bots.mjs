// Players that need no hands: used by the play tests, and by the checks that ask whether a shot can be made.
import { ELEMENTS } from '../src/core/elements/index.js';
import { Physics, seeded } from '../src/core/physics.js';

const SLOPE = (d) => Math.tan(d.rest); // of a resting flipper, seen from its hinge
const UP = (d) => (d.over ? -1 : 1); // one that hangs from the top sees the table upside down
/** Where a ball is as a flipper sees it: how far along from the hinge, how high above the resting bat, and how it moves. */
const seen = (b, d) => {
  const along = (b.x - d.x) * d.dir;
  return { along, over: (b.y - d.y) * UP(d) - along * SLOPE(d), toward: b.vx * d.dir, vy: b.vy * UP(d) };
};

/** The places on a bat worth aiming from, by the part they hit: { part id: how far along the bat }. */
const aims = (map) => {
  const by = {};
  for (const s of map) if (s.hit) (by[s.hit] ||= []).push(s.along);
  return Object.fromEntries(Object.entries(by).map(([id, l]) => [id, l[Math.floor(l.length / 2)]]));
};

const LISTS = { drop: 'drops', standup: 'standups', spinner: 'spinners', bumper: 'bumpers', kicker: 'kickers', hole: 'holes', ramp: 'ramps', bash: 'toys' }; // event: list in table.json
for (const el of ELEMENTS) for (const event of Object.keys(el.score || {})) LISTS[event] = el.list;
/** The parts a shot of rules.json can be made on: its own, or all that report the same event. */
export const partsOf = (shot, layout) => (shot.id ? [shot.id] : (layout[LISTS[shot.on]] || []).map((d) => d.id));

/**
 * How somebody sees the balls who needs `react` seconds to take something in. A ball that goes on as it was going is seen
 * where it is, since one sees that coming. One that is thrown back, kicked or let go is a surprise: until `react` seconds
 * later it seems to go on as before, and if a part was holding it, it still seems to be in there.
 * Returns { look: to call once a frame, see(ball) → the ball as it seems to be, or null }.
 */
export function eyes(ph, react) {
  if (!(react > 0)) return { look() {}, see: (b) => b };
  const known = new Map(); // ball id → what it did, frame by frame, and when it last did something new
  let t = 0;
  const bats = (b) => ph.flippers.some((f) => { const s = seen(b, f.def); return s.along > -1 && s.along < f.def.len + 1 && s.over > -2 && s.over < f.def.rBase + b.r + 1.5; });
  return {
    look() {
      t += 1 / 60;
      for (const id of known.keys()) if (!ph.balls.some((b) => b.id === id)) known.delete(id);
      for (const b of ph.balls) {
        const away = !!(b.held || b.ride);
        let k = known.get(b.id);
        if (!k) known.set(b.id, k = { past: [], news: t });
        const was = k.past[k.past.length - 1];
        // rolling and falling change its speed by a few cm/s in a frame, and what your own bat does to it is no surprise
        if (was && (was.away !== away || (!away && Math.hypot(b.vx - was.vx, b.vy - was.vy) > 25 && !bats(b)))) k.news = t;
        k.past.push({ t, away, x: b.x, y: b.y, vx: b.vx, vy: b.vy });
        while (k.past.length > 1 && k.past[1].t <= t - react) k.past.shift();
      }
    },
    see(b) {
      const k = known.get(b.id);
      if (!k || t - k.news >= react) return b;
      const p = k.past[0];
      if (p.away || t - p.t > react + 0.05) return null;
      const s = t - p.t;
      return { id: b.id, r: b.r, x: p.x + p.vx * s, y: p.y + p.vy * s - (ph.g * s * s) / 2, vx: p.vx, vy: p.vy - ph.g * s };
    },
  };
}

/**
 * Plays a whole game. skill 0 flips at anything that comes near, 1 traps the ball and picks a shot.
 * maps: { flipper id: shotMap() }, so that it knows where to hit. react: seconds it takes to notice something new (eyes).
 * nudge: it shoves the table when a ball is about to fall between the bats or into an outlane, but not into a tilt.
 * Returns a function to call once a frame.
 */
export function player({ physics: ph, game, lamps, rules, layout }, { skill = 0.6, seed = 1, maps = {}, react = 0, nudge = false } = {}) {
  const { look, see } = eyes(ph, react);
  const rnd = seeded(seed * 7919 + 13);
  const spots = Object.fromEntries(Object.entries(maps).map(([id, m]) => [id, aims(m)]));
  // shots whose lamp is flashing: what the table is asking for
  const wanted = () => Object.values(rules?.shots || {}).filter((s) => s.lamp && /blink|pulse/.test(lamps.get(s.lamp)?.mode)).flatMap((s) => partsOf(s, layout));
  const any = (l) => l[Math.floor(rnd() * l.length)];
  // a ball rolls along the bat at some 60 cm/s and a hand is off by 10 to 30 ms, so it is hit up to a centimetre or two out
  const aim = (d) => {
    const l = spots[d.id] || {};
    const lit = wanted().filter((id) => l[id] != null);
    let at = 2.2 + rnd() * (d.len - 2.4);
    if (rnd() < 0.3 + skill * 0.6) at = (lit.length && rnd() < skill ? l[any(lit)] : any(Object.values(l))) ?? at;
    return at + (rnd() + rnd() + rnd() - 1.5) * 2.2 * (1.1 - skill);
  };
  // one hand for each button, which may swing more than one flipper
  const hands = [...new Set(ph.flippers.map((f) => f.def.key))].map((key) => ({ key, bats: ph.flippers.filter((f) => f.def.key === key), want: null, on: null, until: 0, trap: false, rests: 0 }));
  let pull = 0;
  let t = 0;
  let button = 0; // when to let go of it
  const { cannons = [], magnasaves = [] } = ph.el;
  const falls = (m) => (b) => !b.held && !b.ride && b.vy < -20 && Math.hypot(b.x - m.def.x, b.y - m.def.y) < m.cfg.r * 0.8;
  const useful = () => cannons.some((c) => c.held) || magnasaves.some((m) => m.on && ph.balls.some(falls(m)));
  // where balls are lost: between the tips of the two lowest bats that face each other, and down the outlanes
  const low = (dir) => ph.flippers.map((f) => f.def).filter((d) => d.dir === dir && !d.over).sort((a, b) => a.y - b.y)[0];
  const tip = (d) => ({ x: d.x + d.dir * d.len * Math.cos(d.rest), y: d.y + d.len * Math.sin(d.rest) });
  const [L, R] = [low(1), low(-1)].map((d) => d && tip(d));
  const outs = (layout.rollovers || []).filter((o) => o.kind === 'outlane');
  const shoved = new Set(); // balls that have had their shove on the way down: one each, until they go up again
  /** Which way to shove for a ball that is about to be lost: 0 for not at all. A shove to the right sends the ball to the left. */
  const save = (b) => {
    if (b.held || b.ride || b.vy > -30) return 0;
    if (L && R && b.y > Math.min(L.y, R.y) && b.y < Math.max(L.y, R.y) + 12) {
      const x = b.x + (b.vx * (b.y - L.y)) / -b.vy; // where it comes through
      if (x > L.x + 0.3 && x < R.x - 0.3) return x < (L.x + R.x) / 2 ? 1 : -1;
    }
    for (const o of outs) if (Math.abs(b.x - o.x) < 1.8 && b.y > o.y + 1 && b.y < o.y + 14) return o.x < layout.width / 2 ? -1 : 1;
    return 0;
  };
  return () => {
    t += 1 / 60;
    look();
    if (game.entry) { game.entryInput(0); return; }
    // the plunger: a pull of some strength, again if the ball rolls back
    if (pull > 0) {
      pull -= 1 / 60;
      if (pull <= 0) game.plunger(false);
    } else if (game.state.mode === 'ready' && ph.balls.some((b) => b.x > ph.plunger.x0 && b.y < 9 && Math.abs(b.vy) < 2)) {
      pull = 0.35 + rnd() * 0.75;
      game.plunger(true);
    }
    // the same button fires a loaded cannon, and a saving magnet when a ball falls past it. It takes a moment to react
    if (button && t > button) {
      game.plunger(false);
      button = 0;
    } else if (!button && game.state.mode === 'play' && useful() && rnd() < 0.02 + skill * 0.1) {
      game.plunger(true);
      button = t + 0.15;
    }
    if (nudge && game.state.mode === 'play' && !game.state.tilted) {
      for (const real of ph.balls) {
        const b = see(real);
        if (!b || b.vy > 0) { shoved.delete(real.id); continue; }
        const way = shoved.has(b.id) || ph.cab.swing + 1 > ph.cfg.nudge.gap ? 0 : save(b);
        if (way) { game.nudge(way, 0); shoved.add(b.id); }
      }
    }
    for (const h of hands) {
      const pressed = h.bats[0].pressed;
      let near = null;
      for (const f of h.bats) {
        for (const real of ph.balls) {
          const b = see(real);
          if (!b || b.ride || b.held) continue;
          const s = seen(b, f.def);
          if (s.along < -1.5 || s.along > f.def.len + 2.5 || s.over < -3 || s.over > 9) continue;
          if (!near || s.over < near.s.over) near = { b, s, d: f.def };
        }
      }
      if (!near) {
        h.want = null;
        if (pressed && t > h.until) { game.flipper(h.key, false); h.trap = false; }
        continue;
      }
      const { b, s, d } = near;
      const speed = Math.hypot(b.vx, b.vy);
      if (h.on !== d.id) { h.on = d.id; h.want = null; h.trap = false; }
      if (h.want == null) {
        h.want = aim(d);
        h.trap = !pressed && rnd() < skill * 0.8 && speed < 140;
        if (h.trap) { game.flipper(h.key, true); h.until = t + 3; }
      }
      if (h.trap) { // the ball rolls into the crook of the raised flipper and settles
        if (speed < 6 || t > h.until) { game.flipper(h.key, false); h.trap = false; h.want = aim(d); }
        continue;
      }
      if (pressed) { if (t > h.until) { game.flipper(h.key, false); h.want = null; } continue; }
      const touching = s.over < d.rBase + b.r + 1.2;
      const falling = s.vy < -60 && s.over + s.vy * 0.035 < d.rBase + b.r;
      h.rests = touching && speed < 4 && s.along > 1 ? h.rests + 1 : 0; // something holds it there: a raised post, another ball
      if ((touching && s.along + s.toward * 0.02 >= h.want) || h.rests > 30 || (falling && s.along > 1 && rnd() < 0.25 + skill * 0.4)) {
        game.flipper(h.key, true);
        h.until = t + 0.16 + rnd() * 0.12;
      }
    }
  };
}

const QUIET = /^(impact|flipper|ball:|plunger|rollover|sling|drain|drops|nudge)/;
/**
 * What a flipper can hit: a ball trapped on it is released, and the flipper fires a little later each time.
 * Returns [{ after, along, deg, speed, hit, path, met }]: how far along the bat it was hit, its direction (90 =
 * straight up the table), its speed, the first part it reached, where it went, and everything it touched.
 */
export function shotMap(layout, id, { from = 0.15, to = 1.2, by = 0.02, seed = 1 } = {}) {
  const out = [];
  for (let after = from; after <= to; after += by) {
    let hit = null;
    let armed = false;
    const met = [];
    const path = [];
    const ph = new Physics(layout, (n, e) => {
      if (!armed || e?.ball !== b) return;
      if (n !== 'impact' || e.kind !== 'floor') met.push(`${e.id || e.kind || n} ${b.x.toFixed(0)},${b.y.toFixed(0)}`);
      if (!hit && !QUIET.test(n)) hit = e.id || n;
    }, { seed });
    const f = ph.flippers.find((x) => x.def.id === id);
    const d = f.def;
    const step = (sec, fn) => { for (let i = 0; i < Math.round(sec * 120); i++) { ph.step(1 / 120); if (fn && fn() === false) return; } };
    if (d.over) ph.gravity({ pull: -1 }, 0);
    ph.setFlipper(d.key, true);
    step(0.1);
    const b = ph.spawnBall(d.x + d.dir * 1.2, d.y + UP(d) * d.rBase + UP(d) * ph.r + UP(d) * 1.2);
    step(2.5, () => ph.time < 0.5 || Math.hypot(b.vx, b.vy) > 1);
    ph.setFlipper(d.key, false);
    step(after);
    const { along } = seen(b, d);
    if (!b.alive || along > d.len + 1) break; // it has rolled off the end
    ph.setFlipper(d.key, true);
    armed = true;
    let deg = null;
    let speed = 0;
    step(0.07, () => { const v = Math.hypot(b.vx, b.vy); if (v > speed && b.vy * UP(d) > 0) { speed = v; deg = (Math.atan2(b.vy, b.vx) * 180) / Math.PI; } });
    let i = 0;
    step(2.2, () => { if (i++ % 8 === 0) path.push([b.x, b.y]); return b.alive && !hit; });
    out.push({ after: +after.toFixed(3), along: +along.toFixed(1), deg: deg && Math.round(deg), speed: Math.round(speed), hit, path, met });
  }
  return out;
}
