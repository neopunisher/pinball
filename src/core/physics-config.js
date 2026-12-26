// Every tunable number in the physics lives here. A machine overrides any subset in its
// physics.json (deep-merged over these defaults), so a table's "feel" is a small data file.
// Units: cm, seconds, radians (tiltDeg in degrees).
export const DEFAULT_PHYSICS = {
  tiltDeg: 7, // playfield slope
  gravity: 981, // cm/s²
  ballRadius: 1.35,
  // the ball slides until the playfield's friction has spun it up to rolling: a flipper shot leaves
  // sliding, and gives up two sevenths of its speed as it starts to roll
  playfield: { mu: 0.16, bounce: 0.42 },
  rollingDrag: 0.04, // 1/s
  spinDecay: 1.4, // 1/s, spin about the vertical axis
  maxSpeed: 700, // cm/s, hard cap (also what keeps the ball from tunnelling)
  substepHz: 600,
  // e: bounce of a very soft hit, fade: how fast harder hits get deader, mu: friction against the ball.
  // Bounce at speed v (in m/s) is e / (1 + fade · v), which is how real rubber and wood measure.
  materials: {
    wood: { e: 0.5, fade: 0.35, mu: 0.14 },
    metal: { e: 0.6, fade: 0.3, mu: 0.08 },
    rubber: { e: 0.99, fade: 0.18, mu: 0.45 },
    plastic: { e: 0.55, fade: 0.3, mu: 0.14 },
    flipper: { e: 0.62, fade: 0.34, mu: 0.6 },
    ball: { e: 0.94, fade: 0.02, mu: 0.05 },
  },
  // What a ball can be made of (Physics.change). All of it is told against steel. density: at the same size. weight: how strongly
  // gravity takes it, 0 hovers, below 0 rises like a balloon. iron: how much magnets do. bounce, grip: on whatever it touches.
  // air: how soon the air stops it, 1/cm
  matter: {
    steel: { density: 1, weight: 1, iron: 1, bounce: 1, grip: 1, air: 0 },
    star: { density: 25, weight: 1.15, iron: 0, bounce: 0.35, grip: 1.3, air: 0 }, // the heart of a dead star: nothing stops it, flippers hardly lift it
    gold: { density: 4, weight: 1, iron: 0, bounce: 0.7, grip: 1, air: 0 },
    rubber: { density: 0.2, weight: 1, iron: 0, bounce: 1.35, grip: 2.5, air: 0.0004 },
    glass: { density: 0.32, weight: 1, iron: 0, bounce: 1.1, grip: 0.5, air: 0.0002 },
    ice: { density: 0.12, weight: 1, iron: 0, bounce: 0.8, grip: 0.06, air: 0.0005 },
    bubble: { density: 0.05, weight: 0.3, iron: 0, bounce: 1.15, grip: 0.3, air: 0.008 },
    molten: { density: 0.9, weight: 1, iron: 0, bounce: 0.45, grip: 1.2, air: 0 },
    mercury: { density: 1, weight: 1, iron: 0, bounce: 0.72, grip: 0.6, air: 0 }, // quicksilver: as heavy as steel, and two drops of it flow into one (elements/splitters.js)
  },
  deadSpeed: 12, // slower hits don't bounce at all (lets the ball settle)
  hop: { share: 0.5, min: 16 }, // a rolling ball climbs what it hits: how much of that becomes a hop
  glass: 12, // height of the glass above the playfield
  coilSpread: 0.05, // no two coil kicks are quite alike
  flipper: { upSpeed: 42, downSpeed: 22, upAccel: 4600, downAccel: 1800, inertia: 90, hold: 6, catch: 0.014, catchSpeed: 2 },
  // ^ rad/s, rad/s², inertia ÷ ball mass in cm². hold: how many times that a bat counts for while the coil holds it up. catch:
  // for so long after it came up it still gives way (s), and then comes back at catchSpeed: a live catch
  bumper: { kick: 190 },
  sling: { kick: 225, threshold: 30, cooldown: 0.12 },
  drop: { threshold: 28 },
  spinner: { gain: 0.2, max: 62, drag: 1 },
  plunger: { minSpeed: 60, maxSpeed: 390, pullRate: 2.9, spread: 0.006 },
  // bumping the cabinet: how hard the shove is, and how the cabinet springs back (Hz, damping, and how much of the return
  // stroke the ball feels). The tilt bob swings by one more with every full shove and calms down over `calm` seconds.
  // Beyond `gap` it touches its ring: that is a warning, or a tilt once the `warnings` of this ball are used up.
  nudge: { strength: 28, hz: 4.2, damping: 0.4, back: 0.85, gap: 2.6, calm: 3.2, warnings: 1 },
  saucer: { hold: 0.9, pull: 600, captureSpeed: 170 },
  hole: { pull: 900, captureSpeed: 330, delay: 0.3 }, // sink holes / scoops
  ride: { drag: 0.12, minEntry: 30, mu: 0.2 }, // ramps, wire rails
  magnet: { strength: 2600, range: 9, core: 1.5, captureSpeed: 220, hold: 1.2, fling: 170, cooldown: 0.7 },
};

/** How much of its speed the ball keeps when it hits a material at `speed` cm/s. */
export const bounceOf = (m, speed) => m.e / (1 + ((m.fade ?? 0.3) * speed) / 100);

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function mergeDeep(base, over) {
  if (!isObj(over)) return over === undefined ? base : over;
  const out = isObj(base) ? { ...base } : {};
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) ? mergeDeep(out[k], v) : v;
  return out;
}

/** Physics settings for a layout: defaults ← layout.physics (← legacy layout.tiltDeg / ballRadius). */
export function resolvePhysics(layout) {
  const legacy = {};
  if (layout.tiltDeg != null) legacy.tiltDeg = layout.tiltDeg;
  if (layout.ballRadius != null) legacy.ballRadius = layout.ballRadius;
  return mergeDeep(mergeDeep(DEFAULT_PHYSICS, legacy), layout.physics || {});
}
