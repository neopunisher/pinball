// Pinball physics on a tilted plane. No DOM, no rendering: runs in Node for tests and in the
// browser for the game.
//
// Model: steel balls (radius 1.35 cm) on a plane tilted by `tiltDeg`, in fixed 1/600 s sub-steps.
//   - a ball has real spin. It slides until the playfield's friction has spun it up, then it rolls:
//     hard shots lose speed early, and a ball that stops dead against another one rolls on after it
//   - a rolling ball climbs what it hits, so hard hits make it hop off the playfield for a moment
//   - static walls / posts / rails with per-material bounce and Coulomb friction
//   - flippers as tapered capsules with a real angular velocity (surface velocity
//     is added to the contact so a swinging flipper "throws" the ball)
//   - pop bumpers and slingshots that add a kick impulse
//   - a kinematic plunger, drop targets, spinners, saucers and ball-ball contacts
//   - a cabinet that sways when it is shoved
//   - ramps, wire rails and tunnels as 1-D rides along a 3-D path (real gravity: a weak shot rolls back)
//   - sink holes / scoops that feed a tunnel or kick the ball back out, and electromagnets
// and, for tables that could not exist: balls that change size and matter (change), gravity that bends (gravity) and the
// ground shaking by itself (quake).
// Every other kind of part (captive balls, discs, cannons, ...) is one file in elements/.
//
// Every tunable number comes from physics-config.js, overridden per machine by its physics.json.
import { pow } from './sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { samplePath } from './path.js';
import { DEFAULT_PHYSICS, bounceOf, resolvePhysics } from './physics-config.js';
import { ELEMENTS } from './elements/index.js';

export const MATERIALS = DEFAULT_PHYSICS.materials;
const ROLL = 5 / 7; // share of the slope's pull a solid ball keeps once it rolls
const CELL = 6; // cm: the walls are indexed by squares of this size
const GATE = { e: 0.35, fade: 0.2, mu: 0.2 };
const PLUNGER = { e: 0.2, fade: 0, mu: 0.1 };
const BUMPER = { e: 0.2, fade: 0, mu: 0.2 };
/** What is left, t seconds after a ball was caught, of the distance it was off centre: it is drawn in, it does not jump. */
const drawnIn = (t) => (t < 0.25 ? Math.exp(-t / 0.035) : 0);
const FIT = 1.75; // cm: the biggest ball a ramp, a saucer or a hole takes; a bigger one squeezes in
const LOW = 4; // cm: targets, posts and slings end here, and a ball in the air passes over them. Walls reach the glass.

/** How far a ball sticks out at the height of a part's upper edge: its radius, and less once its middle is above that. */
const reach = (b, top) => (b.z <= top ? b.r : b.z >= top + b.r ? 0 : Math.sqrt(b.r * b.r - ((b.z - top) * (b.z - top))));
/** Does the ball touch this wall, or lie across it? */
const touches = (b, s) => {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const t = Math.max(0, Math.min(1, ((b.x - s.ax) * dx + (b.y - s.ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(b.x - s.ax - dx * t, b.y - s.ay - dy * t) < b.r;
};
/** Is the ball over this triangle, or on its edge? One whose middle is still just outside would be inside it a step later, and stay there. */
const within = (b, tri) => {
  const [[ax, ay], [bx, by], [cx, cy]] = tri;
  const turn = Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  return tri.every(([x, y], i) => {
    const [x1, y1] = tri[(i + 1) % 3];
    return turn * ((x1 - x) * (b.y - y) - (y1 - y) * (b.x - x)) > -b.r * Math.hypot(x1 - x, y1 - y);
  });
};

/** A repeatable stream of random numbers (mulberry32), for play tests that must come out the same twice. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Physics {
  constructor(layout, emit = () => {}, { seed = null } = {}) {
    this.layout = layout;
    this.emit = emit;
    this.rand = seed == null ? Math.random : seeded(seed);
    const cfg = (this.cfg = resolvePhysics(layout));
    this.mats = Object.assign(Object.create(null), cfg.materials); // a table asks for them by name: nothing else may answer
    this.push = { ...this.mats.flipper, e: 0 };
    this.r = cfg.ballRadius;
    this.tilt = (cfg.tiltDeg * Math.PI) / 180;
    this.field = { pull: 1, turn: 0, weight: 1 }; // how gravity is bent, see gravity()
    this.bending = null; // on its way there
    this.weigh();
    this.big = this.r; // the biggest ball so far: walls are looked up this far around it
    this.maxSpeed = cfg.maxSpeed;
    this.h = 1 / cfg.substepHz;
    this.acc = 0;
    this.time = 0;
    this.steps = 0;
    this.beat = null; // called 60 times in every second of play, whatever the screen does: the game's clock
    this.perBeat = Math.round(cfg.substepHz / 60);
    this.nextId = 1;
    this.balls = [];
    this.forces = []; // plugin hook: (ball, h, physics) => void
    // how far the cabinet has been shoved, how fast it is moving, and how wide its tilt bob swings
    this.cab = { x: 0, y: 0, vx: 0, vy: 0, swing: 0 };
    this.shock = null; // an earthquake: { power, sec, t, a, b }
    this.pace = 1; // how fast time runs on the table, see slow()
    this.slowed = null;
    this.gnd = { mu: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, z: 0, sx: 0, sy: 0, rise: 0 }; // what the ball being stepped is rolling on
    this.flippersEnabled = true;
    this.build();
  }

  build() {
    const L = this.layout;
    this.segs = [];
    this.grid = new Map(); // square → segments near it
    for (const w of L.walls) {
      for (let i = 0; i < w.pts.length - 1; i++) {
        this.addSeg(w.pts[i], w.pts[i + 1], w.mat || 'wood', { id: w.id, front: w.oneWay ? w.front : null, h: w.h });
      }
    }
    this.posts = L.posts.map((p) => ({ ...p }));
    this.bumpers = L.bumpers.map((def) => ({ def, hitT: -9, ring: 0 }));
    this.slings = L.slings.map((def) => {
      const [t1, t2, t3] = def.tri;
      this.addSeg(t1, t2, 'rubber', { id: def.id + ':a', h: LOW });
      this.addSeg(t2, t3, 'rubber', { id: def.id + ':b', h: LOW });
      const face = this.addSeg(t1, t3, 'rubber', { id: def.id, h: LOW });
      return (face.sling = { def, face, hitT: -9, cool: 0 });
    });
    this.standups = L.standups.map((def) => {
      const seg = this.addSeg(def.a, def.b, def.mat || 'plastic', { id: def.id, h: LOW });
      return (seg.standup = { def, seg, hitT: -9, cool: 0 });
    });
    this.drops = L.drops.map((def) => {
      const seg = this.addSeg(def.a, def.b, 'plastic', { id: def.id, h: LOW });
      return (seg.drop = { def, seg, down: false, anim: 0, hitT: -9 });
    });
    this.flippers = L.flippers.map((def) => ({
      def,
      pressed: false,
      a: def.rest,
      w: 0,
      upT: -9, // when it last came up
      rising: false,
      soft: false, // it gives way to a ball it met just after it came up
      omega: 0,
      theta: this.flipTheta(def, def.rest),
      sign: def.over ? -def.dir : def.dir, // which way it swings on the table
    }));
    this.rollovers = L.rollovers.map((def) => ({ def, inside: new Set(), hitT: -9 }));
    this.spinners = L.spinners.map((def) => ({ def, angle: 0, omega: 0, inside: new Set(), turns: 0 }));
    const holder = (type) => (def) => ({ type, def, held: null, timer: 0, extra: 0, cool: 0, hitT: -9 });
    this.kickers = L.kickers.map(holder('kicker'));
    this.holes = (L.holes || []).map(holder('hole'));
    this.magnets = (L.magnets || []).map((def) => ({ ...holder('magnet')(def), on: !!def.on }));
    this.toys = (L.toys || []).filter((t) => t.r > 0).map((def) => ({ def, hitT: -9, cool: 0 }));
    // rides: ramps, wire rails and tunnels. The ball moves in 1-D along the sampled path.
    const sinT = Math.sin(this.tilt);
    const cosT = Math.cos(this.tilt);
    this.rides = (L.ramps || []).map((def) => {
      const path = samplePath(def.path, def.perSeg || 16);
      const hgt = path.pts.map((p) => p[1] * sinT + p[2] * cosT); // true height of every sample
      return { def, path, hgt, kind: def.kind || 'ramp', riding: [] };
    });
    this.ramps = this.rides;
    this.gates = (L.gates || []).map((def) => ({ def, a: def.a0, w: 0, moving: false }));
    const pl = L.plunger;
    this.plunger = { ...pl, y: pl.rest, vy: 0, pulling: false, pull: 0, held: null }; // held: how far a hand has pulled it (0 to 1), where one has

    // parts from elements/. Each kind has its own list in the layout (layout.captives, layout.discs, ...);
    // an item's cfg is the kind's defaults ← physics.json ← what the part itself says.
    this.parts = new Map(); // id → item
    this.el = {}; // list name → items
    this.hooks = { step: [], ground: [], collide: [], sense: [], lost: [] };
    for (const el of ELEMENTS) {
      this.el[el.list] = (L[el.list] || []).map((def) => {
        const it = { ...holder(el.list)(def), el, cfg: { ...el.defaults, ...this.cfg[el.list], ...def }, on: def.on ?? el.defaults?.on ?? true };
        it.first = it.on;
        Object.assign(it, el.build?.(this, it));
        this.parts.set(def.id, it);
        for (const h of Object.keys(this.hooks)) if (el[h]) this.hooks[h].push(it);
        return it;
      });
    }
    // parts that wait for something to happen to others
    const ears = [...this.parts.values()].filter((it) => it.el.hear);
    const { emit } = this;
    if (ears.length) this.emit = (name, e) => { emit(name, e); for (const it of ears) it.el.hear(this, it, name, e); };
    this.cooling = [...this.slings, ...this.standups, ...this.toys, ...this.kickers, ...this.holes, ...this.magnets, ...this.parts.values()];
  }

  /** A piece of wall from a to b. extra: { id, front: the one side it stops, h: how high it reaches }. */
  addSeg(a, b, mat, extra = {}) {
    const s = { ax: a[0], ay: a[1], bx: b[0], by: b[1], mat, ...extra };
    this.segs.push(s);
    this.index(s);
    return s;
  }
  index(s) {
    const pad = this.big + 0.5;
    s.minx = Math.min(s.ax, s.bx) - pad;
    s.maxx = Math.max(s.ax, s.bx) + pad;
    s.miny = Math.min(s.ay, s.by) - pad;
    s.maxy = Math.max(s.ay, s.by) + pad;
    for (let i = Math.floor(s.minx / CELL); i <= Math.floor(s.maxx / CELL); i++) {
      for (let j = Math.floor(s.miny / CELL); j <= Math.floor(s.maxy / CELL); j++) {
        const k = i * 1000 + j;
        if (this.grid.has(k)) this.grid.get(k).push(s);
        else this.grid.set(k, [s]);
      }
    }
  }

  /** A flipper's angle on the table. `over`: it hangs from the top end, for balls that fall up, and does everything the other way round. */
  flipTheta(def, a) {
    const t = def.dir > 0 ? a : Math.PI - a;
    return def.over ? -t : t;
  }

  // ---- public API ----------------------------------------------------------

  /** A ball arrives already rolling the way it moves. */
  spawnBall(x, y, vx = 0, vy = 0) {
    const b = {
      id: this.nextId++, x, y, vx, vy, vz: 0, r: this.r, z: this.r, ride: null, held: null, alive: true, t: 0, pop: 0, rideCool: 0, bat: null, batT: 0,
      ux: vx, uy: vy, wz: 0, // ux, uy: how fast its spin would carry it over the playfield. Equal to vx, vy when it rolls
      // odd: it is not an ordinary ball just now (see change). m: its mass, a steel ball has 1. goal: the radius it is on its way to
      odd: false, m: 1, of: 'steel', was: 'steel', matter: this.cfg.matter.steel, goal: this.r, rate: 0, wait: 0, still: 0, plain: false, pinch: false, tx: 0, ty: 0, changeT: -9,
      gate: null, heat: 0, burn: 0, // the morph gate that has changed it; how hot it is (elements/fires.js)
    };
    this.balls.push(b);
    this.emit('ball:spawn', { ball: b });
    return b;
  }

  /** Put a fresh ball at rest on the plunger, behind any ball already waiting there. */
  serve() {
    const p = this.plunger;
    const x = (p.x0 + p.x1) / 2;
    let y = p.y + this.r + 0.05;
    while (this.balls.some((b) => Math.hypot(b.x - x, b.y - y) < 2 * this.r)) y += 2 * this.r + 0.05;
    const b = this.spawnBall(x, y);
    b.shooter = true; // until it has left the lane it grows no bigger than steel: a big ball cannot be launched
    return b;
  }

  /** The ball that lies on the plunger, if one does. */
  get waiting() {
    const p = this.plunger;
    return this.balls.find((b) => !b.held && !b.ride && b.x > p.x0 && b.x < p.x1 && b.y < p.y + b.r + 0.4 && Math.abs(b.vy) < 5);
  }
  /** Balls the player still has to look after: all of them, except those that a lock keeps. */
  get inPlay() {
    let n = 0;
    for (const b of this.balls) if (!b.held?.el?.keeps) n++;
    return n;
  }
  /** A new ball comes up: kickbacks, saving magnets and the like are ready again, and gravity is what it was. */
  fresh() {
    for (const it of this.parts.values()) it.el.fresh?.(this, it);
    this.shock = null;
    this.pace = 1;
    this.slowed = null;
    this.cab.swing = 0; // nobody pays for what was done to the table before
    if (this.bent) this.gravity();
  }

  // ---- what no real table can do ---------------------------------------------

  /**
   * Turn a ball into something else: `size` times as big, `of` one of cfg.matter. change(b) makes it an ordinary ball again.
   * It takes `sec` seconds. Where there is no room to grow, the ball waits until there is.
   */
  change(b, { size = 1, of = 'steel' } = {}, sec = 0.6) {
    const matter = this.cfg.matter[of];
    if (!matter) return console.warn(`a ball cannot be made of "${of}": ${Object.keys(this.cfg.matter).join(', ')}`);
    const goal = size === 1 ? this.r : this.r * Math.max(0.5, Math.min(2.2, size));
    if (goal === b.goal && of === b.of) return;
    if (goal > this.big) { // walls have to be found from further away
      this.big = goal;
      this.grid.clear();
      for (const s of this.segs) this.index(s);
    }
    Object.assign(b, { goal, rate: Math.abs(goal - b.r) / Math.max(sec, this.h), was: b.of, of, matter, odd: true, changeT: this.time });
    this.emit('ball:change', { ball: b, size, of, was: b.was, sec, x: b.x, y: b.y });
  }
  /**
   * An odd ball on its way to its new size. Wedged between two walls it gives way, and tries again a moment later. One that
   * lies where an ordinary ball would not, a big one on the tips of the flippers, a small one in the nook between a target and
   * the wall behind it, is an ordinary ball for a second, and so on its way again.
   */
  grow(b, h) {
    if (b.shooter && b.x < this.plunger.x0) b.shooter = false;
    const goal = b.ride || b.held ? Math.min(b.goal, b.ride?.ride.def.fit ?? FIT) : b.shooter ? Math.min(b.goal, this.r) : b.goal;
    const lies = b.r !== this.r && !b.ride && !b.held && b.vx * b.vx + b.vy * b.vy < 9 && !this.flippers.some((f) => f.pressed) && this.waiting !== b;
    b.still = lies ? b.still + h : 0;
    if (b.still > 1.5) b.plain = true;
    if (b.pinch || b.plain) {
      if (b.pinch && b.r <= this.r) { b.plain = false; b.still = 0; } // no room for that either
      b.r = b.plain && b.r < this.r ? Math.min(this.r, b.r + 12 * h) : Math.max(b.r > this.r ? this.r : this.r / 2, b.r - 12 * h);
      b.wait = b.plain ? 1 : 0.25; // time to fall through
      b.pinch = false;
      if (b.r === this.r) b.plain = false;
    } else if (b.wait > 0) b.wait -= h;
    else if (b.r !== goal) {
      const d = Math.max(b.rate, 1) * h;
      b.r = Math.abs(goal - b.r) <= d ? goal : b.r + Math.sign(goal - b.r) * d;
    }
    b.odd = b.r !== this.r || b.goal !== this.r || b.of !== 'steel';
    b.m = b.matter.density * pow(b.r / this.r, 3);
  }

  /**
   * Bend gravity, over `sec` seconds. pull: how strongly balls fall down the table, -1 is up the table. turn: which way down is,
   * 90 to the right, 180 up. weight: how hard they are pulled onto the playfield; at 0 they float, below 0 they rise to the
   * glass and glide along under it. gravity() puts it right again, as every new ball does.
   */
  gravity({ pull = 1, turn = 0, weight = 1 } = {}, sec = 1) {
    this.bending = { from: { ...this.field }, to: { pull, turn, weight }, t: 0, sec: Math.max(sec, this.h) };
    this.emit('gravity', { pull, turn, weight, sec });
  }
  get bent() {
    const f = this.bending?.to || this.field;
    return f.pull !== 1 || f.turn !== 0 || f.weight !== 1;
  }
  /** What gravity does to a ball, as it is bent now. */
  weigh() {
    const { pull, turn, weight } = this.field;
    const a = (turn * Math.PI) / 180;
    const slope = this.cfg.gravity * Math.sin(this.tilt) * pull;
    this.slope = turn ? slope * Math.cos(a) : slope; // pull down the table on a sliding ball, cm/s²
    this.cross = turn ? slope * Math.sin(a) : 0; // and to the right
    this.down = this.cfg.gravity * Math.cos(this.tilt) * weight; // pull onto the playfield
    this.g = this.slope * ROLL; // what is left of the slope once the ball rolls
    this.drag = this.cfg.rollingDrag * Math.max(0, Math.min(1, weight)); // rolling resistance, 1/s
  }
  bendOn(h) {
    const B = this.bending;
    B.t += h;
    const k = Math.min(1, B.t / B.sec);
    const f = k * k * (3 - 2 * k);
    const was = this.down;
    for (const n of ['pull', 'turn', 'weight']) this.field[n] = k === 1 ? B.to[n] : B.from[n] + (B.to[n] - B.from[n]) * f;
    this.weigh();
    if (k === 1) this.bending = null;
    if (was > 40 && this.down <= 40) for (const b of this.balls) if (!b.ride && !b.held && b.vz < 14) b.vz = 14; // the moment they lift off
  }

  /** The ground shakes for `sec` seconds and throws the table about, balls and all. Not the player's doing, so it cannot tilt. */
  quake(power = 1, sec = 1.5) {
    this.shock = { power, sec, t: 0, a: this.rand() * 6.3, b: this.rand() * 6.3 };
    this.emit('quake', { power, sec });
  }

  removeBall(b, why = 'removed') {
    const i = this.balls.indexOf(b);
    if (i < 0) return;
    this.balls.splice(i, 1);
    b.alive = false;
    this.letGo(b);
    if (b.ride) this.offRide(b);
    this.emit('ball:remove', { ball: b, why });
  }

  setFlipper(key, pressed) {
    for (const f of this.flippers) {
      if (f.def.key === key && f.pressed !== pressed) {
        f.pressed = f.rising = pressed && this.flippersEnabled;
        this.emit('flipper', { id: f.def.id, key, dir: pressed ? 'up' : 'down', flipper: f });
      }
    }
  }

  plungerPull(on) {
    const p = this.plunger;
    if (on && !p.pulling && p.vy === 0) {
      p.pulling = true;
      p.held = null;
      this.emit('plunger', { phase: 'pull' });
    } else if (!on && p.pulling) {
      p.pulling = false;
      p.held = null;
      const power = p.pull;
      if (power > 0.03) {
        const pc = this.cfg.plunger;
        p.vy = (pc.minSpeed + (pc.maxSpeed - pc.minSpeed) * power) * (1 + (this.rand() - 0.5) * 2 * pc.spread); // no two plunges are quite the same
        p.firePower = power;
        this.emit('plunger', { phase: 'fire', power });
      }
    }
  }
  /** A pulled plunger stays where a hand puts it, instead of going further back by itself. k: 0 at rest, 1 pulled all the way. */
  plungerHold(k) {
    const p = this.plunger;
    if (!p.pulling) return;
    p.held = p.pull = Math.min(1, Math.max(0, k));
    p.y = p.rest - p.held * (p.rest - p.min);
  }

  /**
   * Shove the cabinet. It springs back over the next moments, and the balls feel both (see sway). The tilt bob, a weight
   * on a wire inside a ring, swings wider with every shove; once it touches the ring the game hears about it.
   */
  nudge(dx, dy = 0, strength = this.cfg.nudge.strength) {
    const c = this.cab;
    c.vx += dx * strength;
    c.vy += dy * strength;
    this.shift(-dx * strength, -dy * strength);
    this.emit('nudge', { dx, dy });
    c.swing += Math.hypot(dx, dy);
    if (c.swing > this.cfg.nudge.gap) this.emit('bob', { swing: c.swing });
  }
  /** Change the speed of every ball that is loose on the playfield. */
  shift(dvx, dvy) {
    for (const b of this.balls) {
      if (b.ride || b.held) continue;
      b.vx += dvx;
      b.vy += dvy;
    }
  }

  /** The drop targets of a bank come up again, each as soon as no ball lies over it: a small one would be caught behind it. */
  resetDrops(bank) {
    for (const d of this.drops) if (d.down && (!bank || d.def.bank === bank)) this.raise(d);
    this.emit('drops:reset', { bank });
  }
  raise(d) {
    d.waits = this.balls.some((b) => !b.ride && touches(b, d.seg));
    if (!d.waits) d.down = false;
  }

  /** Keep a captured ball in a saucer / hole / magnet a little longer (award shows, mode intros). */
  holdKicker(id, seconds) {
    const k = this.holder(id);
    if (k) k.extra += seconds;
  }
  holder(id) {
    const is = (k) => k.def.id === id;
    return this.kickers.find(is) || this.holes.find(is) || this.magnets.find(is) || this.parts.get(id);
  }

  /** Switch any part on or off by its id: a magnet, a kickback, a diverter, a pop-up target... */
  setPart(id, on = true, opts = {}) {
    if (this.magnets.some((m) => m.def.id === id)) return this.setMagnet(id, on);
    const it = this.parts.get(id);
    if (!it) return;
    if (it.el.set) it.el.set(this, it, on, opts);
    else it.on = !!on;
  }
  /** The player's launch button, while a ball is in play: fires a loaded cannon, switches on a saving magnet... Plugins hear it, too. */
  action(pressed) {
    this.emit('action', { pressed });
    for (const it of this.parts.values()) it.el.action?.(this, it, pressed);
  }
  /** How every part is switched, to put it back later: in a game for several, each player finds the parts as they left them. */
  saveParts() { return new Map([...this.parts].map(([id, it]) => [id, it.on])); }
  /** Without `kept`, the way the table has it: a new game, or a player's first ball. */
  loadParts(kept) { for (const [id, it] of this.parts) this.setPart(id, kept?.get(id) ?? it.first); }
  /** Tell the rules, the sounds and the renderer that something happened to a part. */
  tell(it, name, extra = {}) {
    this.emit(name, { id: it.def.id, def: it.def, item: it, x: it.def.x, y: it.def.y, ...extra });
  }

  /** Switch an electromagnet on or off. Switching off drops a ball it is holding. */
  setMagnet(id, on) {
    for (const m of this.magnets) {
      if (id && m.def.id !== id) continue;
      if (m.on === !!on) continue;
      m.on = !!on;
      if (!on && m.held) this.releaseMagnet(m, 0.25);
      this.emit('magnet', { id: m.def.id, phase: on ? 'on' : 'off', magnet: m, x: m.def.x, y: m.def.y });
    }
  }
  releaseMagnet(m, power = 1) {
    const b = m.held;
    if (!b) return;
    const mc = this.cfg.magnet;
    const f = m.def.fling ?? mc.fling;
    const a = m.def.flingAngle != null ? m.def.flingAngle + (this.rand() - 0.5) * (m.def.flingSpread ?? 0.6) : this.rand() * Math.PI * 2;
    this.letGo(b, Math.cos(a) * f * power, Math.sin(a) * f * power);
    m.cool = m.def.cooldown ?? mc.cooldown;
    this.emit('magnet', { id: m.def.id, phase: 'release', ball: b, magnet: m, x: m.def.x, y: m.def.y });
  }

  ejectKicker(k, opts = {}) {
    const b = k.held;
    if (!b) return;
    const e = { angle: -Math.PI / 2, speed: 120, ...k.def.eject, ...opts };
    const a = (this.slope < 0 ? -e.angle : e.angle) + (this.rand() - 0.5) * 2 * (e.spread || 0); // upside down, it throws the ball to the flippers up there
    const v = this.coil(e.speed);
    this.letGo(b, Math.cos(a) * v, Math.sin(a) * v);
    b.x = k.def.x + Math.cos(a) * k.def.r * 0.4;
    b.y = k.def.y + Math.sin(a) * k.def.r * 0.4;
    k.cool = 0.25;
    k.fireT = this.time; // piston stroke (renderer)
    b.z = b.r;
    this.emit('eject', { id: k.def.id, ball: b });
  }

  /** A part takes hold of a ball: it sits still until letGo(). */
  grab(k, b, x = k.def.x, y = k.def.y) {
    k.held = b;
    b.held = k;
    b.ox = b.x - x;
    b.oy = b.y - y;
    if (k.el) { b.x = x; b.y = y; } // a saucer, hole or magnet draws the ball in from where it is (stepHeld)
    b.vx = b.vy = b.vz = b.ux = b.uy = b.wz = 0;
    b.z = b.r;
    k.timer = 0;
    k.extra = 0;
    k.hitT = this.time;
  }
  letGo(b, vx = 0, vy = 0) {
    const k = b.held;
    if (!k) return;
    b.held = null;
    if (k.held === b) k.held = null;
    if (k.queue?.includes(b)) k.queue.splice(k.queue.indexOf(b), 1); // parts that hold several balls
    b.vx = vx;
    b.vy = vy;
  }

  /** The speed a coil really gives: no two kicks are quite alike. */
  coil(speed) {
    return speed * (1 + (this.rand() - 0.5) * 2 * this.cfg.coilSpread);
  }

  /** Time on the table runs at `pace` for `sec` seconds of the player's own time: 0.4, slow motion. */
  slow(pace = 0.4, sec = 3) {
    this.slowed = { pace: Math.max(0.1, Math.min(2, pace)), left: sec };
    this.emit('pace', { pace: this.slowed.pace, sec });
  }

  /** Called every frame with real elapsed time. */
  step(dt) {
    if (this.slowed) {
      const s = this.slowed;
      s.left -= dt;
      const want = s.left > 0 ? s.pace : 1;
      this.pace += (want - this.pace) * Math.min(1, dt * (want < this.pace ? 20 : 5)); // slow at once, and gently back
      if (s.left <= 0 && Math.abs(this.pace - 1) < 0.01) { this.pace = 1; this.slowed = null; }
      dt *= this.pace;
    }
    this.acc += Math.min(dt, 0.3);
    let n = 0;
    const cap = Math.ceil(0.3 / this.h) + 10;
    while (this.acc >= this.h && n < cap) {
      this.substep(this.h);
      this.acc -= this.h;
      n++;
    }
  }

  // ---- core ---------------------------------------------------------------

  substep(h) {
    this.time += h;
    if (this.bending) this.bendOn(h);

    // flippers: a coil drives the angular velocity toward +/-vmax with a finite acceleration,
    // so the swing ramps up over ~10 ms, and hard ball hits push back on it (see collideFlippers)
    const fc = this.cfg.flipper;
    for (const f of this.flippers) {
      const d = f.def;
      const target = f.pressed && this.flippersEnabled ? d.up : d.rest;
      const vmax = (f.pressed ? (f.soft ? fc.catchSpeed : fc.upSpeed) : fc.downSpeed) * (d.power ?? 1);
      const accel = (f.pressed ? fc.upAccel : fc.downAccel) * (d.power ?? 1);
      const way = target === d.up ? 1 : -1;
      const w0 = f.w;
      const a0 = f.a;
      // against its stop it lies still: what a resting ball does to it there, the coil makes good within the step
      if (a0 === target && w0 * way > -accel * h) {
        f.w = 0;
        f.soft = false;
      }
      else {
        f.w += Math.max(-accel * h, Math.min(accel * h, way * vmax - w0));
        f.a += ((w0 + f.w) / 2) * h;
        const stop = f.a >= d.up ? d.up : f.a <= d.rest ? d.rest : null;
        if (stop !== null) { // it gets there within the step, and with the speed it then has it meets a ball that lies there
          f.w = Math.sign(f.w) * Math.min(Math.abs(f.w), Math.sqrt(w0 * w0 + 2 * accel * Math.abs(stop - a0)));
          f.a = stop;
          if (stop === d.up && f.rising) { f.upT = this.time; f.rising = false; }
        }
      }
      f.omega = f.w * f.sign; // world angular velocity (right flipper mirrored)
      f.theta = this.flipTheta(d, f.a);
      const moving = Math.abs(f.w) > 0.5;
      if (f.moving && !moving) this.emit('flipper:stop', { id: d.id, at: f.a >= d.up - 1e-6 ? 'up' : 'rest' });
      f.moving = moving;
    }

    // swing gates: hinged flaps held closed by a light spring
    for (const g of this.gates) {
      g.w += (-70 * (g.a - g.def.a0) - 6 * g.w) * h;
      g.a += g.w * h;
      if (g.a <= g.def.a0) { g.a = g.def.a0; if (g.w < 0) g.w = 0; }
      if (g.a >= g.def.a0 + g.def.open) { g.a = g.def.a0 + g.def.open; if (g.w > 0) g.w = 0; }
      const open = g.a - g.def.a0 > 0.15;
      if (open !== !!g.open) this.emit('gate', { id: g.def.id, open: (g.open = open), x: g.def.hx, y: g.def.hy });
    }

    // plunger
    const p = this.plunger;
    if (p.pulling) {
      if (p.held == null) p.y = Math.max(p.min, p.y - this.cfg.plunger.pullRate * h);
      p.vy = 0;
    } else if (p.vy > 0) {
      p.y += p.vy * h;
      if (p.y >= p.rest) {
        p.y = p.rest;
        p.vy = 0;
        this.emit('plunger', { phase: 'stop', power: p.firePower });
      }
    }
    p.pull = (p.rest - p.y) / (p.rest - p.min);

    for (const s of this.spinners) {
      if (s.omega === 0) continue;
      const before = Math.floor(s.angle / Math.PI);
      s.angle += s.omega * h;
      s.omega *= 1 - this.cfg.spinner.drag * h;
      if (Math.abs(s.omega) < 1.2) s.omega = 0;
      if (Math.floor(s.angle / Math.PI) !== before) {
        s.turns++;
        this.emit('spinner', { id: s.def.id, def: s.def, omega: s.omega, spinner: s, x: s.def.x, y: s.def.y });
      }
    }

    // drop-target animation
    for (const d of this.drops) {
      if (d.waits) this.raise(d);
      const goal = d.down ? 1 : 0;
      d.anim += Math.sign(goal - d.anim) * Math.min(Math.abs(goal - d.anim), 14 * h);
    }

    for (const k of this.cooling) if (k.cool > 0) k.cool -= h;
    for (const it of this.hooks.step) it.el.step(this, it, h);
    this.sway(h);

    for (const b of this.balls) {
      if (b.odd) this.grow(b, h);
      if (b.ride) this.stepRide(b, h);
      else if (b.held) this.stepHeld(b, h);
      else this.stepBall(b, h);
    }

    // balls meet each other: loose ones, a loose one and one sitting in a saucer, two on the same ramp
    const bs = this.balls;
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) if (!((bs[i].ride || bs[i].held) && (bs[j].ride || bs[j].held))) this.ballBall(bs[i], bs[j]);
    }
    for (const R of this.rides) if (R.riding.length > 1) this.queueRide(R);

    // drain
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (!b.ride && !b.held && b.y < this.layout.drainY && !this.hooks.lost.some((it) => it.el.lost(this, it, b))) {
        this.balls.splice(i, 1);
        b.alive = false;
        this.emit('drain', { ball: b, x: b.x });
      }
    }
    if (++this.steps % this.perBeat === 0) this.beat?.();
  }

  /** The shoved cabinet swings back on its legs. The balls don't come along, so to the table they seem pushed. */
  sway(h) {
    const c = this.cab;
    const n = this.cfg.nudge;
    if (this.shock) this.shudder(h);
    if (c.swing) c.swing = c.swing < 0.01 ? 0 : c.swing * (1 - h / n.calm);
    if (!c.x && !c.y && !c.vx && !c.vy) return;
    const w = 2 * Math.PI * n.hz;
    const ax = -w * w * c.x - 2 * n.damping * w * c.vx;
    const ay = -w * w * c.y - 2 * n.damping * w * c.vy;
    c.vx += ax * h;
    c.vy += ay * h;
    c.x += c.vx * h;
    c.y += c.vy * h;
    this.shift(-ax * h * n.back, -ay * h * n.back);
    if (Math.hypot(c.vx, c.vy) < 0.05 && Math.hypot(c.x, c.y) < 0.002) c.x = c.y = c.vx = c.vy = 0;
  }

  shudder(h) {
    const q = this.shock;
    q.t += h;
    if (q.t >= q.sec) { this.shock = null; return; }
    const a = q.power * 900 * Math.min(1, q.t / 0.15) * Math.min(1, (q.sec - q.t) / 0.5) * h;
    this.cab.vx += a * (Math.sin(41 * q.t + q.a) + Math.sin(67 * q.t + q.b));
    this.cab.vy += a * 0.6 * (Math.sin(53 * q.t + q.b) + Math.sin(83 * q.t + q.a));
  }

  stepBall(b, h) {
    b.t += h;
    const G = this.gnd;
    G.mu = this.cfg.playfield.mu;
    G.vx = G.vy = G.z = G.sx = G.sy = G.rise = 0;
    G.ax = this.cross;
    G.ay = -this.slope;
    G.drag = this.drag;
    if (b.odd) {
      G.mu *= b.matter.grip;
      G.ax *= b.matter.weight;
      G.ay *= b.matter.weight;
      b.tx = b.ty = 0; // which way it was pushed in this step
    }
    for (const it of this.hooks.ground) it.el.ground(this, it, b, G, h);
    if (b.z - b.r > LOW) this.cover(b, G);
    if (b.z - b.r - G.z < 1.5) for (const m of this.magnets) if (m.on && m.cool <= 0 && !m.held) this.pullMagnet(m, b, h);
    for (const f of this.forces) f(b, h, this);
    b.vx += G.ax * h;
    b.vy += G.ay * h;
    const load = this.lift(b, G, h);
    b.vx -= G.sx * load; // on a slope the floor pushes back at an angle
    b.vy -= G.sy * load;
    this.rub(b, G, load);
    const k = 1 - G.drag * h;
    b.vx *= k;
    b.vy *= k;
    b.ux *= k;
    b.uy *= k;
    b.wz *= 1 - this.cfg.spinDecay * h; // spin about the vertical axis bleeds off against the playfield
    if (b.odd && b.matter.air) {
      const f = 1 / (1 + b.matter.air * Math.hypot(b.vx, b.vy, b.vz) * h);
      b.vx *= f;
      b.vy *= f;
      b.vz *= f;
    }
    const sp2 = b.vx * b.vx + b.vy * b.vy;
    const top = b.r < this.r ? Math.min(this.maxSpeed, (0.8 * b.r) / h) : this.maxSpeed; // a small ball must not jump over a wall
    if (sp2 > top * top) {
      const s = top / Math.sqrt(sp2);
      b.vx *= s;
      b.vy *= s;
    }
    b.x += b.vx * h;
    b.y += b.vy * h;

    for (let pass = 0; pass < 2; pass++) {
      this.collideStatics(b);
      this.collideFlippers(b);
      this.collideGates(b);
      this.collideRound(b);
      for (const it of this.hooks.collide) it.el.collide(this, it, b);
    }
    this.collidePlunger(b);
    this.sensors(b, h);
  }

  /**
   * Up and down. The floor is flat unless a part shapes it: G.z is its height under the ball, G.sx and G.sy how
   * steeply it rises, G.rise how fast it comes up by itself. Returns how hard it pressed on the ball in this step (0 while the ball is in the air).
   */
  lift(b, G, h) {
    const down = b.odd ? this.down * b.matter.weight : this.down;
    if (b.pop > 0) { // coming up out of a tunnel: rises to the playfield over a few ms
      b.pop -= h;
      b.z = b.r - 3.2 * Math.max(0, b.pop / 0.12);
      return down * h;
    }
    const floor = b.r + G.z;
    if (down < 0) return this.rise(b, floor, -down, h);
    const climb = G.sx * b.vx + G.sy * b.vy + G.rise; // how fast the floor rises under the moving ball
    if (b.z <= floor && b.vz <= climb) {
      b.z = floor;
      const g = down * h;
      const load = (climb - b.vz + g) / (1 + G.sx * G.sx + G.sy * G.sy); // what lifts it is taken from its way forward
      b.vz += load - g;
      return load;
    }
    b.vz -= down * h;
    b.z += b.vz * h;
    const roof = this.cfg.glass - b.r;
    if (b.z > roof) {
      this.impact(b, 'glass', 'glass', b.vz, b.x, b.y);
      b.z = roof;
      b.vz = -0.4 * Math.abs(b.vz);
    }
    if (b.z > floor) return 0;
    const v = climb - b.vz;
    const back = v * this.cfg.playfield.bounce;
    const up = back < this.cfg.hop.min ? 0 : back;
    const load = (v + up) / (1 + G.sx * G.sx + G.sy * G.sy);
    b.z = floor;
    b.vz += load;
    this.impact(b, 'floor', 'wood', v, b.x, b.y);
    return load;
  }

  /** Gravity the other way up: the ball rises to the glass and glides along under it. */
  rise(b, floor, up, h) {
    const roof = this.cfg.glass - b.r;
    b.vz += up * h;
    b.z = Math.max(floor, b.z + b.vz * h);
    if (b.z < roof) return 0;
    this.impact(b, 'glass', 'glass', b.vz, b.x, b.y);
    b.z = roof;
    b.vz = b.vz > 40 ? -0.3 * b.vz : 0;
    return 0;
  }

  /** Slingshots, bumpers and toys are closed on top: a ball that comes down on one of them rolls off it. */
  cover(b, G) {
    const over = (p) => Math.hypot(b.x - p.x, b.y - p.y) < p.r;
    if (this.slings.some((s) => within(b, s.def.tri)) || this.bumpers.some((m) => over(m.def)) || this.toys.some((m) => over(m.def))) G.z = Math.max(G.z, LOW + 0.02);
  }

  /** Playfield friction turns sliding into rolling. A solid ball stops slipping after 1/3.5 of the slip speed. */
  rub(b, G, load) {
    const sx = b.vx - G.vx - b.ux;
    const sy = b.vy - G.vy - b.uy;
    const s = Math.hypot(sx, sy);
    if (s < 1e-9 || load <= 0) return;
    const j = Math.min(G.mu * load, s / 3.5) / s;
    b.vx -= j * sx;
    b.vy -= j * sy;
    b.ux += 2.5 * j * sx;
    b.uy += 2.5 * j * sy;
  }

  impact(b, kind, mat, speed, x, y, extra) {
    if (speed < 10) return;
    this.emit('impact', { ball: b, kind, mat, speed, x, y, ...extra });
  }

  /** Ball against a wall from a to b, which may be moving. Returns the impact speed, 0 if it only rests there, -1 if apart. */
  seg(b, ax, ay, bx, by, m, svx = 0, svy = 0, front = null, give = 1, r = b.r) {
    const abx = bx - ax;
    const aby = by - ay;
    const l2 = abx * abx + aby * aby;
    let t = l2 > 0 ? ((b.x - ax) * abx + (b.y - ay) * aby) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = b.x - ax - abx * t;
    const dy = b.y - ay - aby * t;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return -1;
    if (front && (b.x - ax) * front[0] + (b.y - ay) * front[1] < 0) return -1;
    const d = Math.sqrt(d2);
    if (b.odd && (r > this.r || b.r < b.goal)) this.squeeze(b, dx / (d || 1), dy / (d || 1));
    let nx;
    let ny;
    if (d < 1e-6) {
      const len = Math.sqrt(l2) || 1;
      nx = front ? front[0] : -aby / len;
      ny = front ? front[1] : abx / len;
    } else {
      nx = dx / d;
      ny = dy / d;
    }
    b.x += nx * (r - d);
    b.y += ny * (r - d);
    return Math.max(0, this.contact(b, nx, ny, svx, svy, m, give));
  }

  /** Pushed from two sides at once, a ball that is big or still growing is wedged. */
  squeeze(b, nx, ny) {
    if (nx * b.tx + ny * b.ty < -0.35) b.pinch = true;
    b.tx = nx;
    b.ty = ny;
  }

  /** Ball against something round. Same return value as seg(). */
  round(b, x, y, r, m, svx = 0, svy = 0, give = 1, rb = b.r) {
    const dx = b.x - x;
    const dy = b.y - y;
    const rr = rb + r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return -1;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 0;
    const ny = d > 1e-6 ? dy / d : 1;
    if (b.odd && (b.r > this.r || b.r < b.goal)) this.squeeze(b, nx, ny);
    b.x += nx * (rr - d);
    b.y += ny * (rr - d);
    return Math.max(0, this.contact(b, nx, ny, svx, svy, m, give));
  }

  /**
   * Impulse contact between the ball and a surface with outward normal (nx, ny) moving at (svx, svy).
   * Normal: bounce that fades with impact speed (hard hits are deader, like real rubber and wood).
   * Friction: acts on the ball's skin where it touches, against both its sideways spin and its roll. The
   * roll is what makes a ball climb a post it runs into, and part of that climb becomes a hop.
   * give: how much of the blow the ball takes, less than 1 when the other side is light enough to yield.
   * Returns the impact speed, or -1 if the surfaces were already separating.
   */
  contact(b, nx, ny, svx, svy, m, give = 1) {
    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return -1;
    const sp = -vn;
    const bounce = sp < this.cfg.deadSpeed ? 0 : b.odd ? Math.min(0.96, bounceOf(m, sp) * b.matter.bounce) : bounceOf(m, sp);
    const jn = give * (1 + bounce) * sp;
    b.vx += jn * nx;
    b.vy += jn * ny;
    const side = rvy * nx - rvx * ny - b.wz * b.r;
    const up = b.vz + b.ux * nx + b.uy * ny;
    const slip = Math.hypot(side, up);
    if (slip > 1e-9) {
      const j = Math.min((b.odd ? m.mu * b.matter.grip : m.mu) * jn, slip / 3.5) / slip; // a solid sphere stops slipping after 1/3.5 of the slip
      b.vx += j * side * ny;
      b.vy -= j * side * nx;
      b.wz += (2.5 * j * side) / b.r;
      b.ux -= 2.5 * j * up * nx;
      b.uy -= 2.5 * j * up * ny;
      const hop = -j * up * this.cfg.hop.share;
      if (hop > this.cfg.hop.min) b.vz += hop;
    }
    b.nx = nx;
    b.ny = ny;
    b.jn = jn;
    return sp;
  }
  /** How hard a ball strikes, when it takes some force to set a part off: a bubble tickles, a star breaks things. */
  blow(b, sp) {
    return b.odd ? sp * Math.sqrt(b.m) : sp;
  }

  collideStatics(b) {
    const px = b.x;
    const py = b.y;
    const near = this.grid.get(Math.floor(px / CELL) * 1000 + Math.floor(py / CELL));
    if (!near) return;
    const up = b.z - b.r;
    for (const s of near) {
      if (px < s.minx || px > s.maxx || py < s.miny || py > s.maxy) continue;
      if (s.drop?.down || up > s.h || (s.front && this.passes(b, s))) continue;
      const sp = this.seg(b, s.ax, s.ay, s.bx, s.by, this.mats[s.mat] || this.mats.wood, 0, 0, s.front, 1, s.h ? reach(b, s.h) : b.r);
      if (sp <= 0) continue;
      if (s.sling) this.hitSling(b, s.sling, sp);
      else if (s.standup) this.hitStandup(b, s.standup, sp);
      else if (s.drop) this.hitDrop(b, s.drop, sp);
      else this.impact(b, 'wall', s.mat, sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: s.id });
    }
  }

  /** Is the ball on its way through a one-way wall from behind? Until it is clear of it, the wall is not there for it. */
  passes(b, s) {
    if (!touches(b, s)) { if (b.through === s) b.through = null; }
    else if ((b.x - s.ax) * s.front[0] + (b.y - s.ay) * s.front[1] < 0) b.through = s;
    return b.through === s;
  }

  /** A coil throws the ball off the surface it just touched: `speed` straight out, whatever it did before. */
  kick(b, speed) {
    const v = b.odd ? this.coil(speed) * Math.min(1.8, 1 / Math.sqrt(b.m)) : this.coil(speed);
    const add = Math.max(0, v - (b.vx * b.nx + b.vy * b.ny));
    b.vx += b.nx * add;
    b.vy += b.ny * add;
  }

  hitSling(b, sl, sp) {
    if (this.blow(b, sp) < this.cfg.sling.threshold || sl.cool > 0) {
      this.impact(b, 'wall', 'rubber', sp, b.x, b.y, { id: sl.def.id });
      return;
    }
    sl.cool = this.cfg.sling.cooldown;
    sl.hitT = this.time;
    this.kick(b, sl.def.kick ?? this.cfg.sling.kick);
    this.emit('sling', { id: sl.def.id, def: sl.def, ball: b, speed: sp, x: b.x, y: b.y });
  }

  hitStandup(b, st, sp) {
    this.impact(b, 'wall', 'plastic', sp, b.x, b.y, { id: st.def.id });
    if (this.blow(b, sp) > 20 && st.cool <= 0) {
      st.cool = 0.15;
      st.hitT = this.time;
      this.emit('standup', { id: st.def.id, def: st.def, ball: b, speed: sp, x: b.x, y: b.y });
    }
  }

  hitDrop(b, d, sp) {
    this.impact(b, 'wall', 'plastic', sp, b.x, b.y, { id: d.def.id });
    if (this.blow(b, sp) > this.cfg.drop.threshold) {
      d.down = true;
      d.hitT = this.time;
      this.emit('drop', { id: d.def.id, def: d.def, bank: d.def.bank, ball: b, speed: sp, x: b.x, y: b.y });
    }
  }

  collideRound(b) {
    if (b.z - b.r > LOW) return;
    const rb = reach(b, LOW);
    for (const p of this.posts) {
      const sp = this.round(b, p.x, p.y, p.r, this.mats[p.mat] || this.mats.rubber, 0, 0, 1, rb);
      if (sp > 0) this.impact(b, 'post', p.mat, sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: p.id });
    }
    // bash toys: a sprung figure on a round rubber base. It wobbles and scores when hit.
    for (const ty of this.toys) {
      const p = ty.def;
      const sp = this.round(b, p.x, p.y, p.r, this.mats.rubber, 0, 0, 1, rb);
      if (sp <= 0) continue;
      this.impact(b, 'post', 'rubber', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: p.id });
      if (this.blow(b, sp) > 40 && ty.cool <= 0) {
        ty.cool = 0.2;
        ty.hitT = this.time;
        ty.nx = -b.nx;
        ty.ny = -b.ny;
        ty.power = Math.min(1, sp / 300);
        this.emit('bash', { id: p.id, def: p, ball: b, speed: sp, x: p.x, y: p.y, toy: ty });
      }
    }
    for (const bm of this.bumpers) {
      const p = bm.def;
      const kick = p.kick ?? this.cfg.bumper.kick;
      const sp = this.round(b, p.x, p.y, p.r, kick > 0 ? BUMPER : this.mats.rubber, 0, 0, 1, rb); // kick 0: a dead "mushroom" bumper
      if (sp <= 0 || this.time - bm.hitT <= 0.06) continue; // the coil is still coming back from the last hit
      bm.hitT = this.time;
      if (kick > 0) this.kick(b, kick);
      this.emit('bumper', { id: p.id, def: p, ball: b, speed: sp, x: b.x, y: b.y });
    }
  }

  collideFlippers(b) {
    if (b.z - b.r > LOW) return;
    const rb = reach(b, LOW);
    for (const f of this.flippers) {
      const d = f.def;
      const ax = d.x;
      const ay = d.y;
      const bx = ax + d.len * Math.cos(f.theta);
      const by = ay + d.len * Math.sin(f.theta);
      // quick reject
      if (b.x < Math.min(ax, bx) - d.rBase - rb - 0.2 || b.x > Math.max(ax, bx) + d.rBase + rb + 0.2) continue;
      if (b.y < Math.min(ay, by) - d.rBase - rb - 0.2 || b.y > Math.max(ay, by) + d.rBase + rb + 0.2) continue;
      const abx = bx - ax;
      const aby = by - ay;
      let t = ((b.x - ax) * abx + (b.y - ay) * aby) / (d.len * d.len);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const rad = d.rBase + (d.rTip - d.rBase) * t;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d2 = dx * dx + dy * dy;
      const rr = rb + rad;
      if (d2 >= rr * rr) continue;
      const dist = Math.sqrt(d2) || 1e-6;
      const nx = dx / dist;
      const ny = dy / dist;
      b.x += nx * (rr - dist);
      b.y += ny * (rr - dist);
      // surface velocity of the flipper at the contact point
      const qx = cx + nx * rad - ax;
      const qy = cy + ny * rad - ay;
      // the ball's impulse twists the flipper back, unless that presses it against its stop
      const lever = (qx * ny - qy * nx) * f.sign;
      const free = lever > 0 ? f.a > d.rest : f.a < d.up;
      // the coil holds a raised bat against its stop, so it gives less than a swinging one. In the moment it arrives there the
      // coil is only beginning to hold, and the bat gives way: a live catch
      const fresh = this.time - f.upT < this.cfg.flipper.catch;
      const inertia = this.cfg.flipper.inertia * (f.pressed && f.a >= d.up && !fresh ? this.cfg.flipper.hold : 1);
      const give = free ? 1 / (1 + (lever * lever * b.m) / inertia) : 1;
      // a ball that lies on the bat is pushed, not struck: without this it would patter along the swinging
      // bat, and leave it in a direction nobody could aim
      const lying = b.bat === f && this.time - b.batT < 0.006;
      const sp = this.contact(b, nx, ny, -f.omega * qy, f.omega * qx, lying ? this.push : this.mats.flipper, give);
      b.bat = f;
      b.batT = this.time;
      if (sp <= 0) continue;
      if (free) {
        f.w -= (b.jn * lever * b.m) / inertia;
        f.omega = f.w * f.sign; // the second look within this step must meet the bat as it now moves, or the ball leaves it in a direction nobody aimed at
      }
      if (fresh) f.soft = true;
      if (!lying) this.impact(b, 'flipper', 'rubber', sp, b.x - nx * rb, b.y - ny * rb, { id: d.id, swing: Math.abs(f.omega) > 5 });
    }
  }

  /** Hinged swing gates: a capsule that rotates about its hinge; the ball can open it from one side only. */
  collideGates(b) {
    for (const g of this.gates) {
      const d = g.def;
      const tx = d.hx + d.len * Math.cos(g.a);
      const ty = d.hy + d.len * Math.sin(g.a);
      if (b.x < Math.min(d.hx, tx) - 2.5 || b.x > Math.max(d.hx, tx) + 2.5 || b.y < Math.min(d.hy, ty) - 2.5 || b.y > Math.max(d.hy, ty) + 2.5) continue;
      const abx = tx - d.hx;
      const aby = ty - d.hy;
      let t = ((b.x - d.hx) * abx + (b.y - d.hy) * aby) / (d.len * d.len);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = abx * t;
      const qy = aby * t;
      const ex = b.x - d.hx - qx;
      const ey = b.y - d.hy - qy;
      const lever = (qx * ey - qy * ex) / (Math.hypot(ex, ey) || 1);
      const free = lever > 0 ? g.a > d.a0 : g.a < d.a0 + d.open;
      const give = free ? 1 / (1 + (lever * lever) / d.inertia) : 1; // the flap is light and takes its share only
      const sp = this.round(b, d.hx + qx, d.hy + qy, 0.3, GATE, -g.w * qy, g.w * qx, give);
      if (sp <= 0) continue;
      if (free) g.w += (-b.jn * lever) / d.inertia;
      this.impact(b, 'wall', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: d.id });
    }
  }

  collidePlunger(b) {
    const p = this.plunger;
    if (b.x < p.x0 - 1 || b.x > p.x1 + 1 || b.y > p.y + 4) return;
    const sp = this.seg(b, p.x0, p.y, p.x1, p.y, PLUNGER, 0, p.vy);
    if (sp > 0) this.impact(b, 'plunger', 'metal', sp, b.x, b.y, { fire: p.vy > 0 });
  }

  /** A ball has been pushed by another one: look at once whether that brought it into a wall or a flipper. */
  pressed(b) {
    if (b.held || b.ride) return;
    this.collideStatics(b);
    this.collideFlippers(b);
  }

  /** Two balls touch. One that sits in a saucer or on a magnet stays put, and the other bounces off it. */
  ballBall(a, c) {
    if (a.held?.el?.ghost || c.held?.el?.ghost) return;
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const rr2 = (a.r + c.r) * (a.r + c.r) - ((a.z - c.z) * (a.z - c.z)); // the higher one lies above the other, the nearer they get to each other on the table
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr2) return;
    const rr = Math.sqrt(rr2);
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 0; // exactly on top of each other: part them up and down the table
    const ny = d > 1e-6 ? dy / d : 1;
    const wa = a.held || a.ride ? 0 : c.held || c.ride ? 1 : c.m / (a.m + c.m);
    const wc = 1 - wa;
    const most = (x, w) => w * Math.min(1, (0.8 * x.r) / ((rr - d) * w || 1)); // no further in one step than a wall can still hold it
    const pa = most(a, wa);
    const pc = most(c, wc);
    a.x -= nx * (rr - d) * pa;
    a.y -= ny * (rr - d) * pa;
    c.x += nx * (rr - d) * pc;
    c.y += ny * (rr - d) * pc;
    this.pressed(a);
    this.pressed(c);
    const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
    if (vn >= 0) return;
    const j = -(1 + bounceOf(this.mats.ball, -vn)) * vn;
    a.vx -= j * nx * wa;
    a.vy -= j * ny * wa;
    c.vx += j * nx * wc;
    c.vy += j * ny * wc;
    this.impact(a, 'ball', 'metal', -vn, (a.x + c.x) / 2, (a.y + c.y) / 2, { other: c });
  }

  // ---- sensors, saucers, ramps --------------------------------------------

  sensors(b, h) {
    const up = b.z - b.r - this.gnd.z; // a ball in mid-hop passes over switches and saucers
    for (const r of this.rollovers) {
      const d = r.def;
      const dx = b.x - d.x;
      const dy = b.y - d.y;
      const inside = d.w ? Math.abs(dx) < d.w / 2 && Math.abs(dy) < d.r : dx * dx + dy * dy < d.r * d.r; // w: a wire right across a lane
      const had = r.inside.has(b.id);
      if (inside && !had && up < 0.8) {
        r.inside.add(b.id);
        r.hitT = this.time;
        this.emit('rollover', { id: d.id, def: d, ball: b, x: d.x, y: d.y });
      } else if (!inside && had) r.inside.delete(b.id);
    }
    for (const s of this.spinners) {
      const d = s.def;
      const inside = Math.abs(b.x - d.x) < d.w / 2 && Math.abs(b.y - d.y) < d.h / 2 + 0.8;
      const had = s.inside.has(b.id);
      if (inside && !had) {
        s.inside.add(b.id);
        const dir = Math.sign(b.vy) || 1;
        const sp = Math.abs(b.vy);
        if (sp > 20) {
          s.omega = dir * Math.min(this.cfg.spinner.max, Math.max(s.omega * dir, 8 + this.blow(b, sp) * this.cfg.spinner.gain));
          b.vx *= 0.96;
          b.vy *= 0.9;
        }
      } else if (!inside && had) s.inside.delete(b.id);
    }
    for (const it of this.hooks.sense) if (it.el.sense(this, it, b, h)) return;
    if (up < 0.8) {
      const sc = this.cfg.saucer;
      for (const k of this.kickers) {
        if (this.capture(b, k, h, k.def.r + 0.6, 0.9, sc.pull, k.def.captureSpeed ?? sc.captureSpeed)) {
          this.emit('kicker', { id: k.def.id, def: k.def, ball: b, kicker: k, x: k.def.x, y: k.def.y });
          return;
        }
      }
      const hc = this.cfg.hole;
      for (const k of this.holes) {
        if (this.capture(b, k, h, k.def.r, k.def.r * 0.7, hc.pull, k.def.captureSpeed ?? hc.captureSpeed)) {
          this.emit('hole', { id: k.def.id, def: k.def, ball: b, hole: k, x: k.def.x, y: k.def.y });
          return;
        }
      }
    }
    for (const m of this.magnets) {
      if (!m.on || m.held || m.cool > 0 || up > 0.8 || b.matter.iron < 0.3) continue;
      const d = m.def;
      const mc = this.cfg.magnet;
      if (Math.hypot(d.x - b.x, d.y - b.y) < (d.core ?? mc.core) && Math.hypot(b.vx, b.vy) < (d.captureSpeed ?? mc.captureSpeed)) {
        this.grab(m, b);
        this.emit('magnet', { id: d.id, phase: 'grab', ball: b, magnet: m, x: d.x, y: d.y });
        return;
      }
    }
    if (b.rideCool > 0) { b.rideCool -= h; return; }
    for (const rd of this.rides) {
      const e = rd.def.entry;
      if (!e) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      if (dx * dx + dy * dy >= e.r * e.r) continue;
      const p0 = rd.path.pts[0];
      const t = rd.path.at(0);
      const tl = Math.hypot(t.tx, t.ty) || 1;
      const v = (b.vx * t.tx + b.vy * t.ty) / tl; // speed along the ramp mouth
      if (v < (e.minSpeed ?? this.cfg.ride.minEntry)) continue;
      const s0 = Math.max(0, Math.min(rd.path.length * 0.2, ((b.x - p0[0]) * t.tx + (b.y - p0[1]) * t.ty) / tl));
      this.enterRide(b, rd, s0, v * tl, b.ux * t.tx + b.uy * t.ty);
      break;
    }
  }

  /** Shared saucer / hole capture: pull a nearby ball toward the centre, take it when slow and central. */
  capture(b, k, h, reach, capR, pull, capSpeed) {
    if (k.held || k.cool > 0) return false;
    const d = k.def;
    if (b.r > this.r && b.r > d.r + 0.2) return false; // too big: it rolls right over
    const dx = d.x - b.x;
    const dy = d.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= reach) return false;
    b.vx += (dx / (dist + 0.1)) * pull * h;
    b.vy += (dy / (dist + 0.1)) * pull * h;
    if (dist >= capR || Math.hypot(b.vx, b.vy) >= capSpeed) return false;
    this.grab(k, b);
    return true;
  }

  /** Electromagnet: pull grows toward the core, with eddy-current drag close in so a slow ball is caught. */
  pullMagnet(m, b, h) {
    const d = m.def;
    const mc = this.cfg.magnet;
    const range = d.r ?? mc.range;
    const dx = d.x - b.x;
    const dy = d.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= range) return;
    const k = 1 - dist / range;
    const a = (d.strength ?? mc.strength) * k * k * b.matter.iron;
    b.vx += (dx / (dist + 0.2)) * a * h;
    b.vy += (dy / (dist + 0.2)) * a * h;
    if (dist < (d.core ?? mc.core) * 2.2) {
      const damp = 1 - 7 * h;
      b.vx *= damp;
      b.vy *= damp;
    }
  }

  /** Put a ball on a ramp, rail or tunnel at arc length s, moving at v along it. u: the speed its spin is worth. */
  enterRide(b, rd, s = 0, v = 0, u = v) {
    const p = rd.path.at(s);
    b.ride = { ramp: rd, ride: rd, s, v, u, t: 0, ox: b.x - p.x, oy: b.y - p.y, oz: b.z - p.z - b.r };
    rd.riding.push(b);
    this.emit(rd.kind === 'tunnel' ? 'tunnel' : 'ramp', { id: rd.def.id, phase: 'enter', kind: rd.kind, ball: b, def: rd.def, x: b.x, y: b.y });
    this.placeOnRide(b);
  }
  offRide(b) {
    const q = b.ride.ride.riding;
    q.splice(q.indexOf(b), 1);
    b.ride = null;
  }
  placeOnRide(b) {
    const rd = b.ride;
    const p = rd.ride.path.at(rd.s);
    const f = drawnIn(rd.t);
    b.x = p.x + rd.ox * f;
    b.y = p.y + rd.oy * f;
    b.z = p.z + b.r + rd.oz * f;
    b.vx = p.tx * rd.v;
    b.vy = p.ty * rd.v;
    b.ux = p.tx * rd.u;
    b.uy = p.ty * rd.u;
    rd.style = this.rideStyle(rd.ride, rd.s);
  }
  /** 'ramp' | 'wire' | 'tunnel' for the section of a ride at arc length s */
  rideStyle(rd, s) {
    if (rd.kind === 'tunnel') return 'tunnel';
    let st = 'ramp';
    for (const [idx, name] of rd.def.styles || []) if (s >= rd.path.ctrlS[idx]) st = name;
    return st;
  }

  stepHeld(b, h) {
    const k = b.held;
    k.timer += h;
    if (k.el) return k.el.held?.(this, k, b, h);
    const wait = k.timer - k.extra;
    const f = drawnIn(k.timer);
    b.x = k.def.x + b.ox * f;
    b.y = k.def.y + b.oy * f;
    if (k.type === 'magnet') {
      if (wait >= (k.def.hold ?? this.cfg.magnet.hold)) this.releaseMagnet(k);
      return;
    }
    if (k.type === 'hole') {
      b.z = b.r - 4.2 * Math.min(1, k.timer / 0.16); // drops clean through the playfield
      if (wait < (k.def.delay ?? this.cfg.hole.delay)) return;
      const rd = k.def.to && this.rides.find((r) => r.def.id === k.def.to);
      if (rd) {
        this.letGo(b);
        k.cool = 0.3;
        this.enterRide(b, rd, 0, rd.def.speed || 80);
      } else {
        this.ejectKicker(k);
        b.pop = 0.12;
      }
      return;
    }
    b.z = b.r - 0.9 * Math.min(1, k.timer / 0.2); // the ball settles down into the saucer
    if (wait >= (k.def.hold ?? this.cfg.saucer.hold)) this.ejectKicker(k);
  }

  /** 1-D motion along a ramp / wire rail / tunnel: gravity from the real height profile, so a weak shot rolls back. */
  stepRide(b, h) {
    const rd = b.ride;
    const R = rd.ride;
    const def = R.def;
    const P = R.path;
    rd.t += h;
    if (def.speed) rd.v = rd.u = def.speed; // powered (subway kicker): constant speed
    else {
      const i = P.seg(rd.s < 0 ? 0 : rd.s > P.length ? P.length : rd.s);
      const slope = (R.hgt[i + 1] - R.hgt[i]) / (P.s[i + 1] - P.s[i] || 1e-9);
      if (def.float || b.odd || this.bent || this.bending) rd.v += this.along(b, R, i) * h;
      else rd.v -= this.cfg.gravity * slope * h;
      // a ball that came in sliding spins up here, as it does on the playfield
      const slip = rd.v - rd.u;
      const j = Math.sign(slip) * Math.min(this.cfg.ride.mu * this.down * h, Math.abs(slip) / 3.5);
      const k = 1 - (def.drag ?? this.cfg.ride.drag) * h;
      rd.v = (rd.v - j) * k;
      rd.u = (rd.u + 2.5 * j) * k;
      if (Math.abs(rd.v) < 4 && Math.abs(slope) < 0.015) rd.v += 20 * h; // never balance on a crest
    }
    rd.s += rd.v * h;
    if (rd.s <= 0 && rd.v < 0) {
      if (def.oneWay || R.kind === 'tunnel') { rd.s = 0; rd.v = 0; return; }
      this.leaveRide(b, 0, 'fail'); // not enough speed: rolls back out of the mouth
      return;
    }
    if (rd.s >= P.length) {
      this.leaveRide(b, P.length, 'exit');
      return;
    }
    this.placeOnRide(b);
  }

  /** What bent gravity does to a ball on piece i of a ride, along it. A beam (float) carries whatever is in it. */
  along(b, R, i) {
    if (R.def.float) return 0;
    const { pts, s } = R.path;
    const d = (c) => pts[i + 1][c] - pts[i][c];
    return ((this.cross * d(0) - this.slope * d(1) - this.down * d(2)) / (s[i + 1] - s[i] || 1e-9)) * b.matter.weight;
  }

  /** Balls on the same ramp or in the same tunnel knock into each other instead of passing through. */
  queueRide(R) {
    const q = R.riding.sort((a, b) => a.ride.s - b.ride.s);
    for (let i = 1; i < q.length; i++) {
      const a = q[i - 1].ride;
      const c = q[i].ride;
      const gap = q[i - 1].r + q[i].r - (c.s - a.s);
      if (gap <= 0) continue;
      if (R.def.speed) { a.s = Math.max(0, a.s - gap); continue; } // a tunnel's conveyor: the one behind waits
      a.s = Math.max(0, a.s - gap / 2);
      c.s += gap / 2;
      const vn = a.v - c.v;
      if (vn <= 0) continue;
      const j = ((1 + bounceOf(this.mats.ball, vn)) * vn) / 2;
      a.v -= j;
      c.v += j;
      this.impact(q[i], 'ball', 'metal', vn, q[i].x, q[i].y, { other: q[i - 1] });
    }
  }

  leaveRide(b, s, phase) {
    const rd = b.ride;
    const R = rd.ride;
    const def = R.def;
    const p = R.path.at(s);
    const f = drawnIn(rd.t);
    this.offRide(b);
    b.x = p.x + rd.ox * f;
    b.y = p.y + rd.oy * f;
    const say = () => this.emit(R.kind === 'tunnel' ? 'tunnel' : 'ramp', { id: def.id, phase, kind: R.kind, ball: b, def, x: b.x, y: b.y });
    // the track goes on: straight into another ride, or wherever its diverter points
    const flap = phase === 'exit' ? this.parts.get(def.switch?.by) : null;
    const next = phase === 'exit' && ((flap?.on && def.switch.to) || def.next);
    flap?.el.passed?.(this, flap, b);
    if (next) {
      say();
      this.enterRide(b, this.rides.find((r) => r.def.id === next), 0, rd.v, rd.u);
      return;
    }
    const tl = Math.hypot(p.tx, p.ty) || 1;
    const ex = phase === 'exit' ? def.exit || {} : {};
    let sp = Math.abs(rd.v);
    if (phase === 'exit') sp = Math.max(ex.minSpeed ?? 25, Math.min(ex.maxSpeed ?? 140, sp));
    const dir = rd.v < 0 ? -1 : 1;
    b.vx = (ex.vx ?? (p.tx / tl) * sp * dir) + (this.rand() - 0.5) * (ex.spread ?? 0);
    b.vy = ex.vy ?? (p.ty / tl) * sp * dir;
    b.ux = b.vx;
    b.uy = b.vy;
    b.vz = 0;
    if (ex.pop) b.pop = 0.12; // up through a hole in the playfield
    else b.z = b.r + Math.max(0, p.z); // off the end of the track: it drops the rest of the way
    b.rideCool = 0.15;
    say();
  }
}
