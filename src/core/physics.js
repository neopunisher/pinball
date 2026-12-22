// 2D rigid-body pinball physics on a tilted plane. No DOM, no rendering: runs in
// Node for tests and in the browser for the game.
//
// Model: a steel ball (radius 1.35 cm) rolls on a plane tilted by `tiltDeg`.
// Rolling without slipping makes the down-slope acceleration 5/7 · g · sin(tilt).
// Everything else is swept by fixed 1/600 s sub-steps with impulse collisions:
//   - static walls / posts / rails with per-material restitution and Coulomb friction
//   - flippers as tapered capsules with a real angular velocity (surface velocity
//     is added to the contact so a swinging flipper "throws" the ball)
//   - pop bumpers and slingshots that add a kick impulse
//   - a kinematic plunger, drop targets, spinners, saucers and ball-ball contacts

//   - ramps, wire rails and tunnels as 1-D rides along a 3-D path (real gravity: a weak shot rolls back)
//   - sink holes / scoops that feed a tunnel or kick the ball back out, and electromagnets
//
// Every tunable number comes from physics-config.js, overridden per machine by its physics.json.
import { samplePath } from './path.js';
import { DEFAULT_PHYSICS, resolvePhysics } from './physics-config.js';

export const MATERIALS = DEFAULT_PHYSICS.materials;

export class Physics {
  constructor(layout, emit = () => {}) {
    this.layout = layout;
    this.emit = emit;
    const cfg = (this.cfg = resolvePhysics(layout));
    this.mats = cfg.materials;
    this.r = cfg.ballRadius;
    this.tilt = (cfg.tiltDeg * Math.PI) / 180;
    this.G = cfg.gravity * cfg.rollingFactor; // rolling acceleration per unit of slope
    this.g = this.G * Math.sin(this.tilt);
    this.drag = cfg.rollingDrag; // rolling resistance, 1/s
    this.maxSpeed = cfg.maxSpeed;
    this.h = 1 / cfg.substepHz;
    this.acc = 0;
    this.time = 0;
    this.nextId = 1;
    this.balls = [];
    this.forces = []; // plugin hook: (ball, h, physics) => void
    this.flippersEnabled = true;
    this.build();
  }

  build() {
    const L = this.layout;
    this.segs = [];
    const addSeg = (a, b, mat, extra = {}) => {
      const s = { ax: a[0], ay: a[1], bx: b[0], by: b[1], mat, ...extra };
      const pad = this.r + 0.5;
      s.minx = Math.min(a[0], b[0]) - pad;
      s.maxx = Math.max(a[0], b[0]) + pad;
      s.miny = Math.min(a[1], b[1]) - pad;
      s.maxy = Math.max(a[1], b[1]) + pad;
      this.segs.push(s);
      return s;
    };
    this.addSeg = addSeg;
    for (const w of L.walls) {
      for (let i = 0; i < w.pts.length - 1; i++) {
        addSeg(w.pts[i], w.pts[i + 1], w.mat || 'wood', {
          id: w.id,
          front: w.oneWay ? w.front : null,
        });
      }
    }
    this.posts = L.posts.map((p) => ({ ...p }));
    this.bumpers = L.bumpers.map((def) => ({ def, hitT: -9, ring: 0 }));
    this.slings = L.slings.map((def) => {
      const [t1, t2, t3] = def.tri;
      addSeg(t1, t2, 'rubber', { id: def.id + ':a' });
      addSeg(t2, t3, 'rubber', { id: def.id + ':b' });
      const face = addSeg(t1, t3, 'rubber', { id: def.id, sling: true });
      return { def, face, hitT: -9, cool: 0 };
    });
    this.standups = L.standups.map((def) => {
      const seg = addSeg(def.a, def.b, def.mat || 'plastic', { id: def.id, standup: true });
      return { def, seg, hitT: -9, cool: 0 };
    });
    this.drops = L.drops.map((def) => {
      const seg = addSeg(def.a, def.b, 'plastic', { id: def.id, drop: true });
      return { def, seg, down: false, anim: 0, hitT: -9 };
    });
    this.flippers = L.flippers.map((def) => ({
      def,
      pressed: false,
      a: def.rest,
      w: 0,
      omega: 0,
      theta: this.flipTheta(def, def.rest),
    }));
    this.rollovers = L.rollovers.map((def) => ({ def, inside: new Set(), hitT: -9 }));
    this.spinners = L.spinners.map((def) => ({ def, angle: 0, omega: 0, inside: new Set(), turns: 0 }));
    this.kickers = L.kickers.map((def) => ({ type: 'kicker', def, held: null, timer: 0, cool: 0, hitT: -9 }));
    this.holes = (L.holes || []).map((def) => ({ type: 'hole', def, held: null, timer: 0, cool: 0, hitT: -9 }));
    this.magnets = (L.magnets || []).map((def) => ({ type: 'magnet', def, on: !!def.on, held: null, timer: 0, cool: 0, hitT: -9 }));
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
    this.plunger = { ...pl, y: pl.rest, vy: 0, pulling: false, pull: 0 };
  }

  flipTheta(def, a) {
    return def.dir > 0 ? a : Math.PI - a;
  }

  // ---- public API ----------------------------------------------------------

  spawnBall(x, y, vx = 0, vy = 0) {
    const b = { id: this.nextId++, x, y, vx, vy, wz: 0, r: this.r, z: this.r, ride: null, held: null, alive: true, t: 0 };
    this.balls.push(b);
    this.emit('ball:spawn', { ball: b });
    return b;
  }

  /** Put a fresh ball at rest on the plunger. */
  serve() {
    const p = this.plunger;
    return this.spawnBall((p.x0 + p.x1) / 2, p.y + this.r + 0.05);
  }

  removeBall(b, why = 'removed') {
    const i = this.balls.indexOf(b);
    if (i < 0) return;
    this.balls.splice(i, 1);
    b.alive = false;
    if (b.held) { b.held.held = null; b.held = null; } // free the saucer if it was holding this ball
    if (b.ride) { const i = b.ride.ride.riding.indexOf(b); if (i >= 0) b.ride.ride.riding.splice(i, 1); b.ride = null; }
    this.emit('ball:remove', { ball: b, why });
  }

  setFlipper(key, pressed) {
    for (const f of this.flippers) {
      if (f.def.key === key && f.pressed !== pressed) {
        f.pressed = pressed && this.flippersEnabled;
        this.emit('flipper', { id: f.def.id, key, dir: pressed ? 'up' : 'down', flipper: f });
      }
    }
  }

  plungerPull(on) {
    const p = this.plunger;
    if (on && !p.pulling && p.vy === 0) {
      p.pulling = true;
      this.emit('plunger', { phase: 'pull' });
    } else if (!on && p.pulling) {
      p.pulling = false;
      const power = p.pull;
      if (power > 0.03) {
        const pc = this.cfg.plunger;
        p.vy = pc.minSpeed + (pc.maxSpeed - pc.minSpeed) * power;
        p.firePower = power;
        this.emit('plunger', { phase: 'fire', power });
      }
    }
  }

  nudge(dx, dy = 0, strength = this.cfg.nudge.strength) {
    for (const b of this.balls) {
      if (b.ride || b.held) continue;
      b.vx -= dx * strength;
      b.vy -= dy * strength;
    }
    this.emit('nudge', { dx, dy });
  }

  resetDrops(bank) {
    for (const d of this.drops) if (!bank || d.def.bank === bank) d.down = false;
    this.emit('drops:reset', { bank });
  }

  /** Keep a captured ball in a saucer / hole / magnet a little longer (award shows, mode intros). */
  holdKicker(id, seconds) {
    const k = this.holder(id);
    if (k) k.timer -= seconds;
  }
  holder(id) {
    return this.kickers.find((k) => k.def.id === id) || this.holes.find((k) => k.def.id === id) || this.magnets.find((k) => k.def.id === id);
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
    m.held = null;
    b.held = null;
    const mc = this.cfg.magnet;
    const f = m.def.fling ?? mc.fling;
    const a = m.def.flingAngle != null ? m.def.flingAngle + (Math.random() - 0.5) * (m.def.flingSpread ?? 0.6) : Math.random() * Math.PI * 2;
    b.vx = Math.cos(a) * f * power;
    b.vy = Math.sin(a) * f * power;
    m.cool = m.def.cooldown ?? mc.cooldown;
    this.emit('magnet', { id: m.def.id, phase: 'release', ball: b, magnet: m, x: m.def.x, y: m.def.y });
  }

  ejectKicker(k, opts = {}) {
    const b = k.held;
    if (!b) return;
    k.held = null;
    b.held = null;
    const e = { angle: -Math.PI / 2, speed: 120, ...k.def.eject, ...opts };
    const a = e.angle + (Math.random() - 0.5) * 2 * (e.spread || 0);
    b.vx = Math.cos(a) * e.speed;
    b.vy = Math.sin(a) * e.speed;
    b.x = k.def.x + Math.cos(a) * k.def.r * 0.4;
    b.y = k.def.y + Math.sin(a) * k.def.r * 0.4;
    k.cool = 0.25;
    k.fireT = this.time; // piston stroke (renderer)
    b.z = this.r;
    this.emit('eject', { id: k.def.id, ball: b });
  }

  /** Called every frame with real elapsed time. */
  step(dt) {
    this.acc += Math.min(dt, 0.05);
    let n = 0;
    const cap = Math.ceil(0.05 / this.h) + 10;
    while (this.acc >= this.h && n < cap) {
      this.substep(this.h);
      this.acc -= this.h;
      n++;
    }
  }

  // ---- core ---------------------------------------------------------------

  substep(h) {
    this.time += h;
    const t = this.time;

    // flippers: a coil drives the angular velocity toward +/-vmax with a finite acceleration,
    // so the swing ramps up over ~10 ms, and hard ball hits push back on it (see collideFlippers)
    for (const f of this.flippers) {
      const d = f.def;
      const target = f.pressed && this.flippersEnabled ? d.up : d.rest;
      const fc = this.cfg.flipper;
      const vmax = (f.pressed ? fc.upSpeed : fc.downSpeed) * (d.power ?? 1);
      const accel = (f.pressed ? fc.upAccel : fc.downAccel) * (d.power ?? 1);
      const want = f.a === target ? 0 : Math.sign(target - f.a) * vmax;
      const dv = want - f.w;
      f.w += Math.max(-accel * h, Math.min(accel * h, dv));
      f.a += f.w * h;
      if (f.a >= d.up) { f.a = d.up; f.w = 0; }
      if (f.a <= d.rest) { f.a = d.rest; f.w = 0; }
      f.omega = f.w * d.dir; // world angular velocity (right flipper mirrored)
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
    }

    // plunger
    const p = this.plunger;
    if (p.pulling) {
      p.y = Math.max(p.min, p.y - this.cfg.plunger.pullRate * h);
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

    // spinners
    for (const s of this.spinners) {
      if (s.omega !== 0) {
        const before = Math.floor(s.angle / Math.PI);
        s.angle += s.omega * h;
        s.omega *= Math.exp(-0.75 * h);
        if (Math.abs(s.omega) < 1.2) s.omega = 0;
        const after = Math.floor(s.angle / Math.PI);
        if (after !== before) {
          s.turns++;
          this.emit('spinner', { id: s.def.id, omega: s.omega, spinner: s });
        }
      }
    }

    // drop-target animation
    for (const d of this.drops) {
      const goal = d.down ? 1 : 0;
      d.anim += Math.sign(goal - d.anim) * Math.min(Math.abs(goal - d.anim), 14 * h);
    }

    for (const k of this.kickers) if (k.cool > 0) k.cool -= h;
    for (const k of this.holes) if (k.cool > 0) k.cool -= h;
    for (const k of this.magnets) if (k.cool > 0) k.cool -= h;
    for (const k of this.toys) if (k.cool > 0) k.cool -= h;
    for (const sl of this.slings) sl.cool -= h;
    for (const st of this.standups) st.cool -= h;

    for (const b of this.balls) {
      if (b.ride) this.stepRide(b, h);
      else if (b.held) this.stepHeld(b, h);
      else this.stepBall(b, h);
    }

    // ball-ball contacts
    const bs = this.balls;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      if (a.ride || a.held) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const c = bs[j];
        if (c.ride || c.held) continue;
        this.ballBall(a, c);
      }
    }

    // drain
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (!b.ride && !b.held && b.y < this.layout.drainY) {
        this.balls.splice(i, 1);
        b.alive = false;
        this.emit('drain', { ball: b, x: b.x });
      }
    }
  }

  stepBall(b, h) {
    b.t += h;
    b.vy -= this.g * h;
    const k = 1 - this.drag * h;
    b.vx *= k;
    b.vy *= k;
    b.wz *= 1 - this.cfg.spinDecay * h; // spin about the vertical axis bleeds off against the playfield
    for (const m of this.magnets) if (m.on && m.cool <= 0 && !m.held) this.pullMagnet(m, b, h);
    for (const f of this.forces) f(b, h, this);
    const sp2 = b.vx * b.vx + b.vy * b.vy;
    if (sp2 > this.maxSpeed * this.maxSpeed) {
      const s = this.maxSpeed / Math.sqrt(sp2);
      b.vx *= s;
      b.vy *= s;
    }
    b.x += b.vx * h;
    b.y += b.vy * h;
    // a ball popping up out of a tunnel exit rises to the playfield over a few ms
    if (b.pop > 0) { b.pop -= h; b.z = this.r - 3.2 * Math.max(0, b.pop / 0.12); } else b.z = this.r;

    for (let pass = 0; pass < 2; pass++) {
      this.collideStatics(b);
      this.collideFlippers(b);
      this.collideGates(b);
      this.collideRound(b);
    }
    this.collidePlunger(b);
    this.sensors(b, h);
  }

  impact(b, kind, mat, speed, x, y, extra) {
    if (speed < 10) return;
    this.emit('impact', { ball: b, kind, mat, speed, x, y, ...extra });
  }

  // generic circle-vs-segment with optional moving surface; returns impact speed or -1
  seg(b, ax, ay, bx, by, e, mu, svx = 0, svy = 0, front = null) {
    const abx = bx - ax;
    const aby = by - ay;
    const l2 = abx * abx + aby * aby;
    let t = l2 > 0 ? ((b.x - ax) * abx + (b.y - ay) * aby) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    let dx = b.x - cx;
    let dy = b.y - cy;
    const d2 = dx * dx + dy * dy;
    const r = b.r;
    if (d2 >= r * r) return -1;
    if (front) {
      const side = (b.x - ax) * front[0] + (b.y - ay) * front[1];
      if (side < 0) return -1;
    }
    const d = Math.sqrt(d2);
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
    const pen = r - d;
    b.x += nx * pen;
    b.y += ny * pen;
    return Math.max(0, this.contact(b, nx, ny, svx, svy, e, mu));
  }

  /**
   * Impulse contact between the ball and a surface with outward normal (nx, ny) moving at (svx, svy).
   * Normal: restitution that fades with impact speed (hard hits are deader, like real rubber/wood).
   * Tangent: Coulomb friction on the contact point velocity, which includes the ball's spin, and the
   * friction torque spins the ball up (solid sphere: slip stops after 1/3.5 of the slip velocity).
   * Returns the impact speed, or -1 if the surfaces were already separating.
   */
  contact(b, nx, ny, svx, svy, e, mu) {
    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return -1;
    const sp = -vn;
    const ee = sp < this.cfg.deadSpeed ? 0 : e * (1 - this.cfg.restitutionFade * Math.min(1, sp / 500));
    const jn = (1 + ee) * sp;
    b.vx += jn * nx;
    b.vy += jn * ny;
    const tx = -ny;
    const ty = nx;
    const vtc = rvx * tx + rvy * ty - b.wz * b.r;
    const maxJ = mu * jn;
    const jt = Math.max(-maxJ, Math.min(maxJ, -vtc / 3.5));
    b.vx += jt * tx;
    b.vy += jt * ty;
    b.wz -= (2.5 * jt) / b.r;
    b.nx = nx;
    b.ny = ny;
    b.jn = jn;
    return sp;
  }

  collideStatics(b) {
    const px = b.x;
    const py = b.y;
    for (const s of this.segs) {
      if (px < s.minx || px > s.maxx || py < s.miny || py > s.maxy) continue;
      if (s.drop) {
        const dt = this.drops.find((d) => d.seg === s);
        if (dt.down) continue;
      }
      const m = this.mats[s.mat] || this.mats.wood;
      const sp = this.seg(b, s.ax, s.ay, s.bx, s.by, m.e, m.mu, 0, 0, s.front);
      if (sp > 0) {
        if (s.sling) this.hitSling(b, s, sp);
        else if (s.standup) this.hitStandup(b, s, sp);
        else if (s.drop) this.hitDrop(b, s, sp);
        else this.impact(b, 'wall', s.mat, sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: s.id });
      }
    }
  }

  hitSling(b, s, sp) {
    const sl = this.slings.find((x) => x.face === s);
    if (sp < this.cfg.sling.threshold || sl.cool > 0) {
      this.impact(b, 'wall', 'rubber', sp, b.x, b.y, { id: s.id });
      return;
    }
    sl.cool = this.cfg.sling.cooldown;
    sl.hitT = this.time;
    const out = b.vx * b.nx + b.vy * b.ny;
    const add = Math.max(0, (sl.def.kick ?? this.cfg.sling.kick) - out);
    b.vx += b.nx * add;
    b.vy += b.ny * add;
    this.emit('sling', { id: sl.def.id, def: sl.def, ball: b, speed: sp, x: b.x, y: b.y });
  }

  hitStandup(b, s, sp) {
    const st = this.standups.find((x) => x.seg === s);
    this.impact(b, 'wall', 'plastic', sp, b.x, b.y, { id: s.id });
    if (sp > 20 && st.cool <= 0) {
      st.cool = 0.15;
      st.hitT = this.time;
      this.emit('standup', { id: st.def.id, def: st.def, ball: b, speed: sp, x: b.x, y: b.y });
    }
  }

  hitDrop(b, s, sp) {
    const d = this.drops.find((x) => x.seg === s);
    this.impact(b, 'wall', 'plastic', sp, b.x, b.y, { id: s.id });
    if (sp > this.cfg.drop.threshold) {
      d.down = true;
      d.hitT = this.time;
      this.emit('drop', { id: d.def.id, def: d.def, bank: d.def.bank, ball: b, speed: sp, x: b.x, y: b.y });
    }
  }

  collideRound(b) {
    for (const p of this.posts) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const rr = b.r + p.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-6;
      const nx = dx / d;
      const ny = dy / d;
      b.x += nx * (rr - d);
      b.y += ny * (rr - d);
      const m = this.mats[p.mat] || this.mats.rubber;
      const sp = this.contact(b, nx, ny, 0, 0, m.e, m.mu);
      if (sp <= 0) continue;
      this.impact(b, 'post', p.mat, sp, b.x - nx * b.r, b.y - ny * b.r, { id: p.id });
    }
    // bash toys: a sprung figure on a round rubber base. It wobbles and scores when hit.
    for (const ty of this.toys) {
      const p = ty.def;
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const rr = b.r + p.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-6;
      const nx = dx / d;
      const ny = dy / d;
      b.x += nx * (rr - d);
      b.y += ny * (rr - d);
      const m = this.mats.rubber;
      const sp = this.contact(b, nx, ny, 0, 0, m.e, m.mu);
      if (sp <= 0) continue;
      this.impact(b, 'post', 'rubber', sp, b.x - nx * b.r, b.y - ny * b.r, { id: p.id });
      if (sp > 40 && ty.cool <= 0) {
        ty.cool = 0.2;
        ty.hitT = this.time;
        ty.nx = -nx;
        ty.ny = -ny;
        ty.power = Math.min(1, sp / 300);
        this.emit('bash', { id: p.id, def: p, ball: b, speed: sp, x: p.x, y: p.y, toy: ty });
      }
    }
    for (const bm of this.bumpers) {
      const p = bm.def;
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const rr = b.r + p.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-6;
      const nx = dx / d;
      const ny = dy / d;
      b.x += nx * (rr - d);
      b.y += ny * (rr - d);
      const vn = b.vx * nx + b.vy * ny;
      if (vn >= 0) continue;
      const bc = this.cfg.bumper;
      b.vx -= bc.bounce * vn * nx;
      b.vy -= bc.bounce * vn * ny;
      const out = b.vx * nx + b.vy * ny;
      const add = Math.max(0, (p.kick ?? bc.kick) - out);
      b.vx += nx * add;
      b.vy += ny * add;
      if (this.time - bm.hitT > 0.06) {
        bm.hitT = this.time;
        this.emit('bumper', { id: p.id, def: p, ball: b, speed: -vn, x: b.x, y: b.y });
      }
    }
  }

  collideFlippers(b) {
    const rb = b.r;
    for (const f of this.flippers) {
      const d = f.def;
      const c = Math.cos(f.theta);
      const s = Math.sin(f.theta);
      const ax = d.x;
      const ay = d.y;
      const bx = ax + d.len * c;
      const by = ay + d.len * s;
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
      let dx = b.x - cx;
      let dy = b.y - cy;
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
      const svx = -f.omega * qy;
      const svy = f.omega * qx;
      const m = this.mats.flipper;
      const sp = this.contact(b, nx, ny, svx, svy, m.e, m.mu);
      if (sp <= 0) continue;
      // reaction: the ball's impulse twists the flipper back against its coil
      const lever = qx * ny - qy * nx;
      f.w += d.dir * ((-b.jn * lever) / this.cfg.flipper.recoil);
      this.impact(b, 'flipper', 'rubber', sp, b.x - nx * rb, b.y - ny * rb, { id: d.id, swing: Math.abs(f.omega) > 5 });
    }
  }

  /** Hinged swing gates: a capsule that rotates about its hinge; the ball can open it from one side only. */
  collideGates(b) {
    for (const g of this.gates) {
      const d = g.def;
      const c = Math.cos(g.a);
      const s = Math.sin(g.a);
      const tx = d.hx + d.len * c;
      const ty = d.hy + d.len * s;
      if (b.x < Math.min(d.hx, tx) - 2.5 || b.x > Math.max(d.hx, tx) + 2.5 || b.y < Math.min(d.hy, ty) - 2.5 || b.y > Math.max(d.hy, ty) + 2.5) continue;
      const abx = tx - d.hx;
      const aby = ty - d.hy;
      let t = ((b.x - d.hx) * abx + (b.y - d.hy) * aby) / (d.len * d.len);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = d.hx + abx * t;
      const cy = d.hy + aby * t;
      const rr = b.r + 0.3;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const dist = Math.sqrt(d2) || 1e-6;
      const nx = dx / dist;
      const ny = dy / dist;
      b.x += nx * (rr - dist);
      b.y += ny * (rr - dist);
      const qx = cx - d.hx;
      const qy = cy - d.hy;
      const sp = this.contact(b, nx, ny, -g.w * qy, g.w * qx, 0.35, 0.2);
      if (sp <= 0) continue;
      g.w += (-b.jn * (qx * ny - qy * nx)) / d.inertia;
      this.impact(b, 'wall', 'metal', sp, b.x - nx * b.r, b.y - ny * b.r, { id: d.id });
    }
  }

  collidePlunger(b) {
    const p = this.plunger;
    if (b.x < p.x0 - 1 || b.x > p.x1 + 1 || b.y > p.y + 4) return;
    const sp = this.seg(b, p.x0, p.y, p.x1, p.y, 0.2, 0.1, 0, p.vy);
    if (sp > 0) this.impact(b, 'plunger', 'metal', sp, b.x, b.y, { fire: p.vy > 0 });
  }

  ballBall(a, c) {
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const rr = a.r + c.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return;
    const d = Math.sqrt(d2) || 1e-6;
    const nx = dx / d;
    const ny = dy / d;
    const pen = (rr - d) / 2;
    a.x -= nx * pen;
    a.y -= ny * pen;
    c.x += nx * pen;
    c.y += ny * pen;
    const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
    if (vn >= 0) return;
    const j = (-(1 + this.mats.ball.e) * vn) / 2;
    a.vx -= j * nx;
    a.vy -= j * ny;
    c.vx += j * nx;
    c.vy += j * ny;
    this.impact(a, 'ball', 'metal', -vn, (a.x + c.x) / 2, (a.y + c.y) / 2, { other: c });
  }

  // ---- sensors, saucers, ramps --------------------------------------------

  sensors(b, h) {
    for (const r of this.rollovers) {
      const d = r.def;
      const dx = b.x - d.x;
      const dy = b.y - d.y;
      const inside = dx * dx + dy * dy < d.r * d.r;
      const had = r.inside.has(b.id);
      if (inside && !had) {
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
          s.omega = dir * Math.min(46, Math.max(s.omega * dir, 8 + sp * 0.16)) ;
          b.vx *= 0.96;
          b.vy *= 0.88;
        }
      } else if (!inside && had) s.inside.delete(b.id);
    }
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
    for (const m of this.magnets) {
      if (!m.on || m.held || m.cool > 0) continue;
      const d = m.def;
      const mc = this.cfg.magnet;
      if (Math.hypot(d.x - b.x, d.y - b.y) < (d.core ?? mc.core) && Math.hypot(b.vx, b.vy) < (d.captureSpeed ?? mc.captureSpeed)) {
        m.held = b;
        b.held = m;
        b.x = d.x;
        b.y = d.y;
        b.vx = b.vy = 0;
        m.timer = 0;
        m.hitT = this.time;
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
      this.enterRide(b, rd, s0, v * tl);
      break;
    }
  }

  /** Shared saucer / hole capture: pull a nearby ball toward the centre, take it when slow and central. */
  capture(b, k, h, reach, capR, pull, capSpeed) {
    if (k.held || k.cool > 0) return false;
    const d = k.def;
    const dx = d.x - b.x;
    const dy = d.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= reach) return false;
    b.vx += (dx / (dist + 0.1)) * pull * h;
    b.vy += (dy / (dist + 0.1)) * pull * h;
    if (dist >= capR || Math.hypot(b.vx, b.vy) >= capSpeed) return false;
    k.held = b;
    b.held = k;
    b.x = d.x;
    b.y = d.y;
    b.vx = 0;
    b.vy = 0;
    k.timer = 0;
    k.hitT = this.time;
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
    const a = (d.strength ?? mc.strength) * k * k;
    b.vx += (dx / (dist + 0.2)) * a * h;
    b.vy += (dy / (dist + 0.2)) * a * h;
    if (dist < (d.core ?? mc.core) * 2.2) {
      const damp = 1 - 7 * h;
      b.vx *= damp;
      b.vy *= damp;
    }
  }

  enterRide(b, rd, s = 0, v = 0) {
    b.ride = { ramp: rd, ride: rd, s, v, t: 0 };
    rd.riding.push(b);
    this.emit(rd.kind === 'tunnel' ? 'tunnel' : 'ramp', { id: rd.def.id, phase: 'enter', kind: rd.kind, ball: b, def: rd.def, x: b.x, y: b.y });
    this.placeOnRide(b);
  }
  placeOnRide(b) {
    const rd = b.ride;
    const p = rd.ride.path.at(rd.s);
    b.x = p.x;
    b.y = p.y;
    b.z = p.z + b.r;
    b.vx = p.tx * rd.v;
    b.vy = p.ty * rd.v;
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
    if (k.type === 'magnet') {
      b.z = this.r;
      b.x = k.def.x;
      b.y = k.def.y;
      if (k.timer >= (k.def.hold ?? this.cfg.magnet.hold)) this.releaseMagnet(k);
      return;
    }
    if (k.type === 'hole') {
      b.z = this.r - 4.2 * Math.min(1, Math.max(0, k.timer) / 0.16); // drops clean through the playfield
      if (k.timer < (k.def.delay ?? this.cfg.hole.delay)) return;
      const rd = k.def.to && this.rides.find((r) => r.def.id === k.def.to);
      if (rd) {
        k.held = null;
        b.held = null;
        k.cool = 0.3;
        this.enterRide(b, rd, 0, rd.def.speed || 80);
      } else {
        this.ejectKicker(k);
        b.pop = 0.12;
      }
      return;
    }
    b.z = this.r - 0.9 * Math.min(1, Math.max(0, k.timer) / 0.2); // the ball settles down into the saucer
    if (k.timer >= k.def.hold) this.ejectKicker(k);
  }

  /** 1-D motion along a ramp / wire rail / tunnel: gravity from the real height profile, so a weak shot rolls back. */
  stepRide(b, h) {
    const rd = b.ride;
    const R = rd.ride;
    const def = R.def;
    const P = R.path;
    rd.t += h;
    if (def.speed) rd.v = def.speed; // powered (subway kicker): constant speed
    else {
      const i = P.seg(rd.s < 0 ? 0 : rd.s > P.length ? P.length : rd.s);
      const slope = (R.hgt[i + 1] - R.hgt[i]) / (P.s[i + 1] - P.s[i] || 1e-9);
      const a = -this.G * slope;
      rd.v += a * h;
      rd.v *= 1 - (def.drag ?? this.cfg.ride.drag) * h;
      if (Math.abs(rd.v) < 4 && Math.abs(a) < 10) rd.v += 20 * h; // never balance on a crest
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

  leaveRide(b, s, phase) {
    const rd = b.ride;
    const R = rd.ride;
    const def = R.def;
    const p = R.path.at(s);
    b.ride = null;
    const i = R.riding.indexOf(b);
    if (i >= 0) R.riding.splice(i, 1);
    b.x = p.x;
    b.y = p.y;
    b.z = this.r;
    const tl = Math.hypot(p.tx, p.ty) || 1;
    const ex = phase === 'exit' ? def.exit || {} : {};
    let sp = Math.abs(rd.v);
    if (phase === 'exit') sp = Math.max(ex.minSpeed ?? 25, Math.min(ex.maxSpeed ?? 140, sp));
    const dir = rd.v < 0 ? -1 : 1;
    b.vx = ex.vx ?? (p.tx / tl) * sp * dir + (Math.random() - 0.5) * (ex.spread ?? 0);
    b.vy = ex.vy ?? (p.ty / tl) * sp * dir;
    if (ex.pop) b.pop = 0.12;
    b.rideCool = 0.15;
    this.emit(R.kind === 'tunnel' ? 'tunnel' : 'ramp', { id: def.id, phase, kind: R.kind, ball: b, def, x: b.x, y: b.y });
  }
}
