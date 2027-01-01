// The room around the machine in play, for machines whose skin has `room`. It is built once with the table, answers to what the
// game does, and costs nothing on a machine that has none.
//
//   "room": "forge"      or, with whatever is to be different:
//   "room": { "kind": "forge", "floor": "#8a7a66", "walls": "#6a5c50", "light": "#ffb46a", "accent": "#ff5a1a", "level": 1, "haze": 0.3 }
//
//     kind      forge        a smithy in a mountain: a hearth, a runnel of molten metal, an anvil, chains
//               hall         a palace of black polished stone, tall windows of coloured glass, crystals. For light shows
//               observatory  brass and dark blue: a telescope, planets that hang in the room, a floor with the paths of the stars
//               parlour      a professor's study: books, an armchair, a tall clock, tea
//               bedroom      a child's room at night: moonlight through the window, a night-light that throws stars
//               laboratory   tiles, coils that spark, glass vessels that glow
//               watchparty   an evening before two big screens with the results of the game on them: sofas, guests, balloons, confetti
//               courtyard    a sundial garden open to the sky: arches, a dial in the floor, water. Its sun goes where the colour
//                            and level say: day, dawn and dusk (red), night (blue), an eclipse (below 0.62 without a colour)
//               greenhouse   an old glasshouse at night: white iron ribs, moonlight through the panes, ferns, palms and a vine, fireflies
//               teahouse     an ink painter's room at night: straw mats, paper screens, lanterns, the moon in a round window
//               seabed       the floor of the deep sea: black smokers, tube worms, the bones of a whale, lights that live in black water
//               (anything else is taken for the hall)
//     floor, walls    tint what they are made of ('#ffffff' leaves them as they are)
//     light     colour of the lamps            accent   of what glows by itself (molten metal, windows, crystals, liquids)
//     level     how bright an ordinary evening is, 0.3 to 1.6
//     haze      0..1, how much there is in the air for beams to show in
//
// The game changes it with 'room' events: rules { room: { ... }, sec }, plugins api.room({ ... }, sec). What is left out is as on
// an ordinary evening, and it goes back to that by itself with the ball, the chapter and the game.
//     color     the lamps take on this colour
//     level     0 dark .. 1 as usual .. 2
//     sweep     beams that glide over floor, walls and machine, so many times a second (0.05 .. 0.5)
//     strobe    the lamps pulse, so many times a second (never more than 3, and softly)
//     haze      0..1
//     lasers    a light show in the haze (give it haze 0.4 or more): a number of beams, or { n, form, color, spread, turn }
//               form 'fan'     two fans that break out from behind the backbox, left and right: n 10 .. 24, spread 50 .. 110 degrees
//                    'tunnel'  a cone of beams from above the backbox over the player's head: n 12 .. 30, spread 50 .. 100
//                    'sheet'   a sea of light at knee height, that draws a line on whatever it meets: n 1 or 2, spread 90
//                    'cage'    bars of light that walk around the machine: n 16 .. 30, spread 60 .. 170 is how far to the sides
//               turn how fast it moves, turns a second (0.08)            color without one: that of the room, or the accent
//
// 'screens' is what stands on the big screens of a room that has them, sent by a plugin: see rooms/screens.js.
//
// 'quake' shakes room and camera against each other, lamps swing on, dust falls, loose things hop. When gravity is bent (physics.field)
// whatever is loose falls that way, dust and lamps with it, and the camera leans a little to that side. When time runs slowly
// (physics.pace) it does so in the whole room: sparks, dust and swinging lamps crawl.
//
// view.js calls: roomFor(view)  on(event)  update(dt)  look(camera). The kinds are in rooms/, and rooms/index.js loads this file and them.
import * as THREE from 'three';
import { Beams } from './beam.js';
import { assemble } from './detail.js';
import { BLOBS, CUTS, GROUND, HEADS, LAMPS, MACHINE, Shell } from './rooms/shell.js';
import { Screen } from './rooms/screens.js';
import { Arcs, Cords, Dust, Hanging, Loose } from './rooms/things.js';
import { KINDS, kindOf } from './rooms/index.js';

const STEP = 1 / 120; // s, at most
const BAR = 4.08; // cm: the top of the steel bar in front of the player
const SKY = 95; // cm: how far away the light is that the ball mirrors overhead, around the machine and inside every room
const FALL = 420; // cm/s²: how fast things fall here
const LEAN = 9; // degrees: how far the camera leans over
const SHOW = 40; // beams of a light show
const NARROW = 0.998; // the cosine of half the angle of a beam that sweeps
const MOST = 3; // pulses a second: faster flashing can harm people
const TAU = 2 * Math.PI;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const soft = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const number = (x, or, a, b) => (Number.isFinite(+x) && x !== null && x !== '' ? clamp(+x, a, b) : or);

/** How far it is from p along d to a box [middle, half its size], or `far` if that is nearer. */
function meets(p, d, box, far) {
  const at = box[0];
  const half = box[1];
  let into = 0;
  let out = far;
  for (let i = 0; i < 3; i++) { // in and out again between each pair of its sides
    const v = d.getComponent(i) || 1e-9;
    const to = (at[i] - p.getComponent(i)) / v;
    const wide = Math.abs(half[i] / v);
    into = Math.max(into, to - wide);
    out = Math.min(out, to + wide);
  }
  return into > 0 && into < out ? into : far;
}

/** To the eye pale light is several times as bright as red or blue. As haze and beams it would drown the picture: how much is enough. */
const enough = (c) => 0.36 / Math.max(0.36, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b);

/** skin.room as it is meant: whatever is missing or misspelt gets what the kind has. */
export function read(spec) {
  const s = typeof spec === 'string' ? { kind: spec } : spec || {};
  const tint = (c) => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : null);
  return { kind: kindOf(s), floor: tint(s.floor), walls: tint(s.walls), light: tint(s.light), accent: tint(s.accent), level: number(s.level, 1, 0.1, 2), haze: number(s.haze, null, 0, 1) };
}

/** The room for the skin that the machine wears now, or null: the one that is there already, if it is to be the same. */
export function roomFor(view) {
  const { room, skin, quality } = view;
  const key = skin.room ? JSON.stringify([skin.room, quality.texRes]) : '';
  if (key && room?.key === key) {
    room.dress();
    return room;
  }
  room?.dispose();
  return key ? new Room(view, key) : null;
}

class Room {
  constructor(view, key) {
    this.view = view;
    this.key = key;
    this.spec = read(view.skin.room);
    const kind = (this.kind = KINDS[this.spec.kind]);
    this.t = 0;
    this.group = new THREE.Group();
    view.scene.add(this.group);
    this.usual = { level: 1, tint: 0, sweep: 0, strobe: 0, haze: this.spec.haze ?? kind.haze ?? 0.25, show: 0 };
    this.now = { ...this.usual }; // how the evening is just now
    this.was = { ...this.usual }; // and what it is on its way from and to
    this.goal = { ...this.usual };
    this.color = new THREE.Color('#ffffff');
    this.way = { t: 1, sec: 1 };
    this.shock = { power: 0, sec: 1, t: 9 };
    this.lean = { roll: 0, pitch: 0 };
    this.gravity = new THREE.Vector3(0, -FALL, 0);
    this.jolt = new THREE.Vector3();
    this.offset = new THREE.Vector3();
    this.rest = 0;
    this.phase = { sweep: 0, strobe: 0, show: 0 };
    this.show = this.next = null; // the light show, and the one that waits for it to fade
    this.dim = 1;
    this.environment = view.scene.environment;
    this.build();
    this.dress();
    this.again = () => {
      this.environment = view.scene.environment; // the view has just made a new one
      for (const o of this.screens) o.set(); // and a browser may have wiped what was painted
      this.shell.bake();
      this.mirror();
      view.update(0);
    };
    view.renderer.domElement.addEventListener('webglcontextrestored', this.again); // a phone takes the graphics card away now and then
  }

  // ---- building --------------------------------------------------------------
  build() {
    const { view, kind, spec, group } = this;
    const look = { light: new THREE.Color(spec.light || kind.light), accent: new THREE.Color(spec.accent || kind.accent), floor: spec.floor, walls: spec.walls };
    this.look3 = look;
    const S = (this.shell = new Shell(view, kind));
    this.hanging = [];
    this.loose = [];
    this.lamps = []; // the lamps of the room: { at, hue, k, cone, on: Hanging or null, low: how far under its cord it shines }
    this.sides = [{ color: look.light, k: 1 }, { color: look.light, k: 1 }];
    this.moves = [];
    this.ordinary = null; // see ordinary() below
    this.screens = [];
    this.joy = { left: 0, right: 0, third: 0 }; // how glad the guests of either side are, 0 to 1
    const arcs = [];
    kind.build({
      S,
      look,
      size: kind.size,
      hang: (o) => { const h = new Hanging({ ...o, part: o.pieces ? S.part(o.pieces) : null }); this.hanging.push(h); return h; },
      loose: ({ pieces, ...o }) => {
        const down = new THREE.Matrix4().makeTranslation(0, -o.high, 0); // they turn about their middle
        const part = S.part(pieces.map(([g, paint, m]) => [g, paint, m ? down.clone().multiply(m) : down]));
        this.loose.push(new Loose({ ...o, part }));
      },
      lamp: (o) => { this.lamps.push({ k: 1, cone: -2, size: 6, low: 0, on: null, ...o, color: o.color ? new THREE.Color(o.color) : null, at: new THREE.Vector3(...(o.at || [0, 0, 0])) }); },
      onMachine: (...sides) => { this.sides = sides.map((o) => ({ ...o, color: new THREE.Color(o.color) })); }, // what falls on the machine from the left, and from the right
      move: (pieces, fn) => { this.moves.push({ part: S.part(pieces), fn }); },
      ordinary: (fn) => { this.ordinary = fn; }, // a kind that works out its light by itself: fn(room, true) makes it that of an ordinary evening, fn(room, false) what it was
      arc: (o) => { arcs.push(o); },
      screen: (o) => { this.screens.push(new Screen(view, group, o)); },
    });
    this.blobs = this.loose.map((o) => ({ o, r: Math.min(o.r, Math.sqrt(o.r * o.high)) })).sort((a, b) => b.r - a.r).slice(0, BLOBS);
    S.build(group, spec.floor || '#ffffff');
    const { uniforms: u } = S;
    u.accent.value.copy(look.accent);
    const least = Math.min(look.accent.r, look.accent.g, look.accent.b);
    for (const c of ['r', 'g', 'b']) { // what glows in this colour gets paler with heat, and the weakest part of the colour comes last
      const p = look.accent[c] > least ? 1 : 2;
      u.hot.value[c] = look.accent[c] ** (0.42 * p);
      u.hottest.value[c] = 1.55 * look.accent[c] ** (0.19 * p);
    }
    this.tones = Object.fromEntries([['above', kind.above], ['below', kind.below], ['mist', kind.mist], ['sun', kind.sun?.color || '#ffffff']].map(([name, c]) => [name, new THREE.Color(c)]));
    this.cords = this.hanging.length ? new Cords(this.hanging, kind.cord || '#2a2622', u) : null;
    this.dust = new Dust(kind.size, u, kind.dust || '#ffffff');
    this.beams = new Beams(view, 2 * HEADS + LAMPS + SHOW * 2 + 2, { low: S.low, high: S.high, boxes: MACHINE });
    this.beams.mesh.renderOrder = 8;
    this.arcs = arcs.length ? new Arcs(arcs, u) : null;
    this.small = [this.cords, this.dust, this.arcs, this.beams].filter(Boolean);
    for (const { mesh } of this.small) {
      group.add(mesh);
      if (mesh !== this.beams.mesh) mesh.layers.set(2); // small things that the ball need not mirror
    }
    view.camera.layers.enable(2);

    // two lamps that shine on the machine itself: the ordinary lights of the room, or two of the beams
    this.rig = [0, 1].map(() => {
      const l = new THREE.SpotLight('#ffffff', 0, 0, 0.5, 0.75, 2);
      group.add(l, l.target);
      return l;
    });
    this.heads = Array.from({ length: HEADS }, (_, i) => ({ from: new THREE.Vector3((i % 2 ? 1 : -1) * (kind.size.x - 45), kind.size.top - 12, i < 2 ? 70 : kind.size.back + 40), to: new THREE.Vector3(), dir: new THREE.Vector3(), i }));
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._d = new THREE.Vector3();
    this._e = new THREE.Vector3();
    this._f = new THREE.Vector3();
    this._c = new THREE.Color();
    this._w = new THREE.Color();

    this.probe = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const { renderer } = view;
    renderer.setRenderTarget(this.probe);
    renderer.compile(group, view.camera); // all shaders side by side, while the surfaces are drawn
    renderer.setRenderTarget(null);
    S.bake();
  }
  /** A skin has been put on the machine: what belongs to it. */
  dress() {
    const { view, kind } = this;
    this.key3 = view.keyLight.color.clone();
    // the wide light that the view hangs over the ball is outside, behind the walls. Without it the ball would be a dark one: here it
    // is a shine over whatever the ball mirrors of the room, and the same however dark the evening gets
    const sky = view.reflectors.children.find((o) => o.geometry.parameters.radius > SKY);
    if (sky) {
      sky.scale.setScalar(SKY / sky.geometry.parameters.radius);
      sky.material.color.multiplyScalar(0.55); // or it would lie over the picture of the room like milk
      Object.assign(sky.material, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    }
    this.panels = view.reflectors.children.filter((o) => o !== sky).map((o) => [o.material.color, o.material.color.clone()]);
    this.clear();
    // small things on the steel bar in front of the player
    this.onBar = (kind.bar?.(view, this.look3) ?? []).map(({ pieces, x, ...o }) => {
      const mesh = assemble(pieces);
      view.field.add(mesh);
      return Object.assign(new Loose({ ...o, at: [x, BAR, view.L / 2 + 1.7], shelf: { x: view.W / 2, y: BAR } }), { mesh });
    });
    this.step(0);
    if (this.surroundings) this.shine(0);
    else this.mirror();
  }
  clear() {
    for (const { mesh } of this.onBar || []) {
      this.view.field.remove(mesh);
      this.view.disposeGroup(mesh);
    }
    this.onBar = [];
  }

  /** The room seen from its middle, once: the floor and all brass and glass in the room mirror it, and so does the machine. */
  mirror() {
    const { view, group, shell, kind, now, way } = this;
    const { renderer, scene } = view;
    const { uniforms: u } = shell;
    Object.assign(this, { now: { ...this.usual }, way: { t: 1, sec: 1 } }); // on an ordinary evening, whatever goes on just then
    this.ordinary?.(this, true);
    this.shine(0);
    if (kind.sun) shell.shadow();
    const hidden = [...this.small.map((o) => o.mesh), ...(shell.below ? [shell.below] : []), ...this.screens.flatMap((o) => [o.mesh, o.under])]; // what is on the screens changes, and this is drawn once
    const polish = u.polish.value.clone();
    u.polish.value.set(0, 0);
    const alone = new THREE.Scene();
    alone.add(group);
    const seen = hidden.map((o) => o.visible);
    for (const o of hidden) o.visible = false;
    const air = u.haze.value;
    u.haze.value = 0;
    u.echo.value = null;
    u.echoHue.value.setRGB(0, 0, 0);
    const eye = new THREE.Vector3(0, -10, 20); // see ground() in shell.js
    shell.look(eye);
    const cam = new THREE.CubeCamera(1, 900, this.probe);
    cam.position.copy(eye);
    cam.update(renderer, alone);
    // the machine mirrors the same room, with a light overhead so that chrome and lacquer keep their highlights
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(190, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(kind.light).lerp(new THREE.Color('#ffffff'), 0.6).multiplyScalar(kind.sky ?? 5), side: THREE.DoubleSide }));
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, kind.size.top - 20, 10);
    alone.add(lamp);
    const maker = new THREE.PMREMGenerator(renderer);
    this.surroundings?.dispose();
    this.surroundings = maker.fromScene(alone, 0.03, 1, 900, { position: new THREE.Vector3(0, 30, 10) });
    maker.dispose();
    lamp.geometry.dispose();
    lamp.material.dispose();
    scene.environment = this.surroundings.texture;
    scene.add(group);
    hidden.forEach((o, i) => { o.visible = seen[i]; });
    u.polish.value.copy(polish);
    u.echo.value = this.probe.texture;
    u.haze.value = air;
    Object.assign(this, { now, way });
    this.ordinary?.(this, false);
  }

  // ---- what happens ----------------------------------------------------------
  on(e) {
    if (e.event === 'room') this.ask(e);
    else if (e.event === 'quake') {
      Object.assign(this.shock, { power: number(e.power, 1, 0, 3), sec: number(e.sec, 1.5, 0.2, 8), t: 0 });
    } else if (e.event === 'screens') {
      for (const o of this.screens) o.set(e);
      for (const side in this.joy) if (e.cheer === side || e.cheer === 'all') this.joy[side] = 1;
    }
  }
  ask({ color, level, sweep, strobe, haze, lasers, sec }) {
    const { usual, goal } = this;
    Object.assign(this.was, this.now);
    goal.level = number(level, usual.level, 0, 2);
    goal.haze = number(haze, usual.haze, 0, 1);
    goal.sweep = number(sweep, 0, 0, 1);
    goal.strobe = number(strobe, 0, 0, 20) > 0 ? 1 : 0;
    if (goal.strobe) this.beat = Math.min(MOST, strobe) * (this.view.calm ? 0.35 : 1);
    if (goal.sweep) this.pace = goal.sweep * (this.view.calm ? 0.4 : 1);
    const hue = typeof color === 'string' ? color : null;
    goal.tint = hue ? 1 : 0;
    if (hue) {
      if (this.now.tint < 0.02) this.color.set(hue);
      this.hue = this._w.set(hue).clone();
    }
    const show = typeof lasers === 'number' ? { n: lasers } : lasers;
    goal.show = show && show.n !== 0 ? 1 : 0;
    if (goal.show) this.next = { n: Math.round(number(show.n, 12, 1, SHOW)), form: show.form || 'fan', spread: number(show.spread, 70, 5, 170), turn: number(show.turn, 0.08, 0, 1), color: new THREE.Color(show.color || hue || this.look3.accent) };
    this.way.t = 0;
    this.way.sec = number(sec, 1, 0.05, 30);
  }

  // ---- every picture ---------------------------------------------------------
  update(dt) {
    const { physics, replay, renderer } = this.view;
    if (renderer.getContext().isContextLost()) dt = 0; // nobody can see anything just now: the evening waits
    const slow = dt * physics.pace * (replay?.speed ?? 1);
    this.t += slow;
    this.step(slow);
    this.shine(dt, slow);
  }

  /** Everything that moves. */
  step(dt) {
    const { view, shock, gravity, jolt, offset, kind: { size } } = this;
    const { pull, turn, weight } = view.physics.field;
    const a = (turn * Math.PI) / 180;
    const down = Math.min(pull * Math.cos(a), weight);
    const side = pull * Math.sin(a);
    gravity.set(side * FALL, -down * FALL, 0);
    const usual = down > 0.12 && Math.abs(side) < 0.6 * down; // things still lie where they are

    // the ground: a low rumble with a rattle on top, that comes and goes
    shock.t += dt;
    const on = shock.t < shock.sec ? shock.power * soft(shock.t / 0.18) * soft((shock.sec - shock.t) / 0.6) : 0;
    const t = this.t;
    const sway = on * (view.calm ? 0.15 : 1);
    offset.set(1.1 * Math.sin(t * 21) + 0.5 * Math.sin(t * 47 + 1), 0.55 * Math.sin(t * 27 + 2) + 0.3 * Math.sin(t * 61), 0.8 * Math.sin(t * 24 + 4) + 0.4 * Math.sin(t * 53)).multiplyScalar(0.55 * sway);
    const { cab } = view.physics;
    if (!view.calm) offset.set(offset.x - cab.x, offset.y, offset.z + cab.y); // a push moves the machine across the floor
    this.group.position.copy(offset);
    this.shaking = sway;
    if (on > 0.05 && (this.rest -= dt) < 0) {
      this.rest = 0.16 + 0.12 * Math.sin(t * 9) ** 2;
      for (const o of this.loose) o.hop(on);
      for (const o of this.onBar) o.hop(on * 0.35);
    }

    const steps = Math.min(8, Math.ceil(dt / STEP - 0.01)); // after a long pause it goes on from where it was
    const h = Math.min(STEP, dt / steps);
    for (let n = 0; n < steps; n++) {
      const s = t + n * h;
      jolt.set(Math.sin(s * 5.1) + Math.sin(s * 21), 0.6 * Math.sin(s * 27), 0.8 * Math.sin(s * 4.3 + 1) + Math.sin(s * 24)).multiplyScalar(130 * on);
      for (const o of this.hanging) o.step(h, gravity, jolt, size);
      for (const o of this.loose) o.step(h, gravity, usual, size);
      for (const o of this.onBar) o.step(h, gravity, usual, size);
    }
    const { where, turn: turns, blob, blobPart } = this.shell.uniforms;
    for (const o of this.hanging) o.pose(where.value, turns.value);
    for (const o of this.loose) o.pose(where.value, turns.value);
    for (const o of this.onBar) { o.mesh.position.copy(o.p); o.mesh.quaternion.copy(o.q); }
    for (const side in this.joy) this.joy[side] = Math.max(0, this.joy[side] - dt / 2.6);
    for (const o of this.moves) o.fn(where.value[o.part], turns.value[o.part], t, dt, this);
    for (let i = 0; i < this.blobs.length; i++) {
      const { o, r } = this.blobs[i];
      blob.value[i].set(o.p.x, o.p.y, o.p.z, r);
      blobPart.value[i] = o.part;
    }
    if (this.kind.sun && !this.slow) { // shadows move with what throws them
      let stir = false;
      for (const o of this.loose) stir ||= o.state !== 'rest';
      for (const o of this.hanging) stir ||= o.vb.lengthSq() > 4;
      if (stir || this.stirred) this.shell.shadow();
      this.stirred = stir;
    }
    this.cords?.update(gravity, t);
    this.dust.update(dt, t, gravity, on);
    this.arcs?.update(dt, t, 0.35 + 0.65 * Math.min(1, this.now.level));

    // the camera leans towards where things fall
    const k = 1 - Math.exp(-dt * 1.6);
    const far = view.calm ? 0.35 : 1;
    this.lean.roll += ((LEAN * clamp(side, -1, 1) + (down < 0.3 && Math.abs(side) < 0.3 ? 1.6 * Math.sin(t * 0.5) : 0)) * far - this.lean.roll) * k;
    this.lean.pitch += (clamp(0.6 - down, 0, 1.6) * 1.7 * far - this.lean.pitch) * k;
  }

  /** How bright everything is, and in which colour. dt: the player's time, slow: that of the room. */
  shine(dt, slow = dt) {
    const { view, now, was, goal, way, phase, shell, kind, spec, tones, look3: look, _c: c } = this;
    if (way.t < 1) {
      way.t = Math.min(1, way.t + dt / way.sec);
      const k = soft(way.t);
      for (const n in goal) now[n] = was[n] + (goal[n] - was[n]) * k;
    }
    if (this.hue) this.color.lerp(this.hue, 1 - Math.exp(-dt * 4));
    phase.sweep += slow * (this.pace || 0.1);
    phase.strobe += slow * (this.beat || 0);
    phase.show += slow;
    const pulse = (0.5 + 0.5 * Math.cos(TAU * phase.strobe)) ** 3;
    const beat = 1 + now.strobe * (view.calm ? 0.12 : 1) * (0.4 + 1.1 * pulse - 1);
    const level = now.level * spec.level * beat;
    const tint = now.tint;
    const u = shell.uniforms;
    u.time.value = this.t % 1000;
    u.haze.value = now.haze;
    u.level.value = level;
    u.plain.value = this.slow ? 1 : 0;
    shell.spare(this.slow);
    for (const o of this.screens) o.shine(level, !!shell.below?.visible);
    this.wash(u.above.value.copy(tones.above), 0.06).multiplyScalar(0.25 + 0.75 * level);
    this.wash(u.below.value.copy(tones.below), 0.03).multiplyScalar(0.25 + 0.75 * level);
    u.airy.value = 1 + tint * (enough(this.color) - 1);
    this.wash(u.mist.value.copy(tones.mist), 0.05).multiplyScalar(0.2 + 0.8 * level);
    this.wash(u.echoHue.value.setRGB(1, 1, 1), 1.2).multiplyScalar(level);
    if (kind.sun) this.wash(u.sunHue.value.copy(tones.sun), 1).multiplyScalar(kind.sun.k * level);

    // the lamps of the room
    for (let i = 0; i < LAMPS; i++) {
      const l = this.lamps[i];
      const hue = u.lampHue.value[i];
      if (!l) continue;
      const at = u.lampAt.value[i];
      const to = u.lampTo.value[i];
      if (l.on) {
        this._a.copy(l.on.up);
        at.set(l.on.a.x - this._a.x * l.low, l.on.a.y - this._a.y * l.low, l.on.a.z - this._a.z * l.low, l.size);
        to.set(-this._a.x, -this._a.y, -this._a.z, l.cone);
      } else {
        at.set(l.at.x, l.at.y, l.at.z, l.size);
        if (l.to) to.set(l.to[0], l.to[1], l.to[2], l.cone);
      }
      this.wash(hue.copy(l.color || look.light), 1).multiplyScalar(l.k * (l.own ? 1 : level) * this.flicker(l, i) * (l.arc === undefined ? 1 : this.arcs.power[l.arc]));
      const slot = HEADS + i;
      if (l.beam && l.on) {
        this._b.set(to.x, to.y, to.z).multiplyScalar(l.beam).add(this._a.set(at.x, at.y, at.z));
        const s = Math.sqrt(1 - l.cone * l.cone) / l.cone;
        this.beams.cone(slot, this._a, this._b, hue, 0.5, l.size * 0.9, l.size + l.beam * s * 0.8);
      }
    }

    // two of them also light the machine; when beams sweep, those do
    const swept = soft(now.sweep > 0.001 ? 1 : 0) * Math.min(1, now.sweep / Math.max(0.02, Math.max(goal.sweep, was.sweep)));
    for (const h of this.heads) {
      const p = TAU * (phase.sweep + h.i * 0.25);
      const s = h.i % 2 ? 1 : -1;
      const j = h.i < 2 ? 1 : -1;
      h.to.set(s * (26 + 62 * Math.sin(p)), GROUND, -20 + 75 * Math.cos(p * 0.71 + h.i) * j);
      if (h.i < 2) h.to.y = 0;
      h.dir.copy(h.to).sub(h.from).normalize();
      const at = u.lampAt.value[LAMPS + h.i];
      const to = u.lampTo.value[LAMPS + h.i];
      const hue = u.lampHue.value[LAMPS + h.i];
      at.set(h.from.x, h.from.y, h.from.z, 3);
      to.set(h.dir.x, h.dir.y, h.dir.z, NARROW);
      c.copy(tint > 0.3 ? this.color : look.accent);
      if (h.i % 2) c.offsetHSL(tint > 0.3 ? 0.025 : 0.07, 0, 0.03);
      c.multiplyScalar(enough(c));
      hue.copy(c).multiplyScalar(swept * 40 * beat);
      const len = this.reach(h.from, h.dir);
      const lens = 2 * SHOW + LAMPS + HEADS + 2 + h.i;
      if (swept > 0.01) {
        this.beams.cone(h.i, h.from, this._a.copy(h.dir).multiplyScalar(len).add(h.from), c, 2.6 * swept * beat, 3, 3 + len * Math.tan(Math.acos(NARROW)), 0.95);
        this.beams.dot(lens, this._a.copy(h.dir).multiplyScalar(4).add(h.from), c, swept * beat * (0.3 + 0.7 * Math.max(0, h.dir.dot(this._b.copy(view.camera.position).sub(h.from).normalize()))), 2.4, 16);
      } else {
        this.beams.hide(h.i);
        this.beams.hide(lens);
      }
      if (h.i > 1) continue;
      const l = this.rig[h.i];
      if (swept > 0.5) {
        l.position.copy(h.from);
        l.target.position.copy(h.to);
        l.angle = 0.075;
        l.color.copy(c);
        l.intensity = 190000 * (swept - 0.5) * 2 * beat;
      } else {
        const o = this.sides[h.i];
        l.position.set(s * 112, 108, 24);
        l.target.position.set(s * 6, 0, 0);
        l.angle = 0.62;
        this.wash(l.color.copy(o.color), 1);
        l.intensity = 20000 * o.k * (1 + 0.8 * tint) * level * this.flicker(o, h.i) * (o.arc === undefined ? 1 : 0.3 + 0.7 * this.arcs.power[o.arc]) * (1 - swept * 2);
      }
    }
    this.dim = clamp(this.dim + (this.next ? -4 : 2) * dt, 0, 1); // one light show fades before the next begins
    if (this.next && Math.min(this.dim, now.show) < 0.02) {
      this.show = this.next;
      this.next = null;
    }
    this.lights(now.show * soft(this.dim), beat);
    this.beams.update(this.t, now.haze);

    // the light in which the machine stands
    const k = 0.45 + 0.55 * Math.min(1.4, level);
    view.ambient.intensity *= k;
    view.ambient.color.lerp(this.color, tint * 0.6);
    view.keyLight.intensity *= 0.72 + 0.28 * Math.min(1.3, level);
    view.keyLight.color.copy(this.key3).lerp(this.color, tint * 0.4);
    view.scene.environmentIntensity *= k * (1 - 0.45 * tint); // the chrome still mirrors an ordinary evening
    for (const [color, own] of this.panels) color.copy(own).lerp(this._w.copy(this.color).multiplyScalar(own.r + own.g + own.b), tint * 0.3).multiplyScalar(0.6 + 0.4 * Math.min(1, level));
  }
  /** A flame is never quite still. */
  flicker({ flicker = 0 }, i) {
    return 1 + flicker * (Math.sin(this.t * 7.3 + i) * 0.5 + Math.sin(this.t * 13.1 + i * 2) * 0.3 + Math.sin(this.t * 23.7) * 0.2);
  }
  /** Mix the colour that the game has asked for into c, k as bright. */
  wash(c, k) {
    return c.lerp(this._w.copy(this.color).multiplyScalar(k), this.now.tint * 0.85);
  }
  /** How far a beam from p along d gets: to the machine, the floor or a wall. */
  reach(p, d) {
    const { x, back, front, top } = this.kind.size;
    let t = 900;
    if (d.y < 0) t = Math.min(t, (GROUND - p.y) / d.y);
    if (d.y > 0) t = Math.min(t, (top - p.y) / d.y);
    if (d.x) t = Math.min(t, ((d.x > 0 ? x : -x) - p.x) / d.x);
    if (d.z) t = Math.min(t, ((d.z > 0 ? front : back) - p.z) / d.z);
    for (const box of MACHINE) t = meets(p, d, box, t);
    return Math.max(1, t);
  }

  /** The light show. Whatever its form, the beams stay beside and behind the machine or high above it, and sheets of light below it: the ball can be seen. */
  lights(k, beat) {
    const { show, beams, kind: { size }, shell: { uniforms: u }, _a: a, _b: b, _d: d } = this;
    const first = HEADS + LAMPS;
    const on = k >= 0.01 && !!show;
    u.cuts.value = on && show.form === 'sheet' ? 1 : 0;
    for (let i = 0; i < CUTS; i++) u.cutHue.value[i].setRGB(0, 0, 0);
    for (let s = 0; s < 2; s++) { // where they come from
      const slot = first + 2 * SHOW + s;
      const { form, color, n } = show ?? this;
      if (!on || form === 'cage' || s >= n || (form === 'tunnel' && s)) beams.hide(slot);
      else beams.dot(slot, form === 'tunnel' ? a.set(0, 58, -70) : form === 'fan' ? a.set(s ? -38 : 38, 16, -80) : a.set((s ? -1 : 1) * (size.x - 25), GROUND + 32, size.back + 20), color, k * beat * 1.6, 1.2, 14);
    }
    for (let i = 0; i < SHOW; i++) {
      if (!on || i >= show.n) {
        beams.hide(first + i);
        beams.hide(first + SHOW + i);
        continue;
      }
      const { n, color } = show;
      const wide = (show.spread * Math.PI) / 180;
      const p = this.phase.show * TAU * show.turn;
      const s = i % 2 ? 1 : -1;
      let bright = k * beat;
      if (show.form === 'sheet') { // planes of light at knee height, that rise and fall like a slow sea
        const j = i >> 1;
        a.set(s * (size.x - 25), GROUND + 32 - 9 * j, size.back + 20);
        const swell = 0.055 * Math.sin(p * 2.1 + i * 1.7);
        d.set(-s * 0.42, 0.03 * Math.sin(p * 1.3 + i * 2.3), 0.9).normalize();
        const len = 330;
        b.copy(a).addScaledVector(d, len);
        const half = Math.min(1.3, wide / 2);
        const out = this._e.set(d.z, swell, -d.x).normalize();
        const reach = len * Math.tan(half);
        beams.sheet(first + i, a, b, this._f.copy(out).multiplyScalar(reach), color, bright * 1.4);
        beams.hide(first + SHOW + i);
        if (i < CUTS) {
          const n = this._f.copy(d).cross(out).normalize();
          u.cut.value[i].set(n.x, n.y, n.z, n.dot(a));
          u.cutFrom.value[i].set(a.x, a.y, a.z, Math.cos(half));
          u.cutTo.value[i].copy(d);
          u.cutHue.value[i].copy(color).multiplyScalar(bright * 1.6);
        }
        continue;
      }
      if (show.form === 'tunnel') { // a cone of beams from above the backbox, towards the player
        const w = (i / n) * TAU + p;
        const r = Math.tan(wide / 2);
        a.set(0, 58, -70);
        b.set(Math.sin(w) * r, 0.55 + Math.cos(w) * r, 1);
      } else if (show.form === 'cage') { // bars of light that wander around the machine, from one side behind it to the other
        const f = (((i + p) / n) % 1 + 1) % 1;
        const x = 62 + (size.x - 85) * Math.min(1, wide / 3);
        const z = 70;
        const len = 2 * (z - size.back - 14) + 2 * x;
        const u = f * len;
        const deep = z - size.back - 14;
        if (u < deep) a.set(-x, GROUND, z - u);
        else if (u < deep + 2 * x) a.set(u - deep - x, GROUND, z - deep);
        else a.set(x, GROUND, z - deep + (u - deep - 2 * x));
        bright *= soft(Math.min(f, 1 - f) * 12); // they come up out of the dark and go back into it
        b.set(0.05 * Math.sin(p + i), 1, 0.05 * Math.cos(p * 1.3 + i));
      } else { // two fans from behind the backbox: those that go sideways rise, those towards the player sink to the floor
        const f = n > 2 ? Math.floor(i / 2) / (Math.ceil(n / 2) - 1) - 0.5 : 0;
        const w = Math.min(0.62 + f * wide + 0.2 * Math.sin(p), 1.5);
        a.set(s * 38, 16, -80);
        b.set(s * Math.cos(w), 0.4 - 0.62 * w + 0.12 * Math.sin(p * 1.3 + f * 5), Math.sin(w));
      }
      b.normalize();
      b.multiplyScalar(this.reach(a, b)).add(a);
      beams.laser(first + i, a, b, color, bright * 0.8, 0.13, 3.2);
      beams.dot(first + SHOW + i, show.form === 'cage' ? a : b, color, bright, 0.5, 5);
    }
  }

  /** Where the camera has got to, it leans over and shakes. Called after every move of it, also while the game waits. */
  look(camera) {
    const { roll, pitch } = this.lean;
    const k = this.shaking || 0;
    const t = this.t;
    camera.rotateZ((roll + 0.3 * k * Math.sin(t * 17 + 1)) * (Math.PI / 180));
    camera.rotateX((pitch + 0.22 * k * Math.sin(t * 23)) * (Math.PI / 180));
    camera.position.x += k * (0.5 * Math.sin(t * 19 + 2) + 0.2 * Math.sin(t * 43));
    camera.position.y += k * (0.45 * Math.sin(t * 25) + 0.2 * Math.sin(t * 57 + 1));
    this.lofty = camera.position.y > this.kind.size.top - 18; // it looks into the room from above, as into a doll's house
    this.shell.look(this._a.copy(camera.position).sub(this.group.position), -this._b.set(0, 0, -1).applyQuaternion(camera.quaternion).y);
  }

  /** The game has lowered its resolution, or it runs on a phone. */
  get slow() {
    const { quality } = this.view;
    return !quality.smooth || quality.dpr < Math.min(window.devicePixelRatio || 1, 2);
  }

  dispose() {
    const { view } = this;
    view.renderer.domElement.removeEventListener('webglcontextrestored', this.again);
    view.scene.remove(this.group);
    view.scene.environment = this.environment;
    this.clear();
    this.surroundings.dispose();
    this.probe.dispose();
    this.shell.dispose();
    for (const o of [...this.small, ...this.screens]) o.dispose();
    for (const l of this.rig) l.dispose();
  }
}
