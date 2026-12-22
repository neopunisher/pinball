// Every tunable number in the physics lives here. A machine overrides any subset in its
// physics.json (deep-merged over these defaults), so a table's "feel" is a small data file.
// Units: cm, seconds, radians (tiltDeg in degrees).
export const DEFAULT_PHYSICS = {
  tiltDeg: 7, // playfield slope
  gravity: 981, // cm/s²
  ballRadius: 1.35,
  rollingFactor: 5 / 7, // solid sphere rolling without slipping
  rollingDrag: 0.04, // 1/s
  spinDecay: 1.4, // 1/s, spin about the vertical axis
  maxSpeed: 700, // cm/s, hard cap (also what keeps the ball from tunnelling)
  substepHz: 600,
  // e: restitution at low speed, mu: Coulomb friction against a spinning ball
  materials: {
    wood: { e: 0.38, mu: 0.14 },
    metal: { e: 0.5, mu: 0.08 },
    rubber: { e: 0.62, mu: 0.45 },
    plastic: { e: 0.45, mu: 0.14 },
    flipper: { e: 0.3, mu: 0.6 },
    ball: { e: 0.93, mu: 0.04 },
  },
  restitutionFade: 0.35, // how much deader a 500 cm/s hit is than a soft one
  deadSpeed: 15, // slower hits don't bounce at all (lets the ball settle)
  flipper: { upSpeed: 36, downSpeed: 22, upAccel: 3800, downAccel: 1800, recoil: 45 }, // rad/s, rad/s², inertia
  bumper: { kick: 230, bounce: 1.2 },
  sling: { kick: 205, threshold: 30, cooldown: 0.12 },
  drop: { threshold: 28 },
  plunger: { minSpeed: 60, maxSpeed: 330, pullRate: 2.9 },
  // bumping the cabinet: shove strength, and how many bumps inside `window` seconds the tilt bob forgives
  nudge: { strength: 28, limit: 3, window: 4, warnings: 1 },
  saucer: { pull: 600, captureSpeed: 170 },
  hole: { pull: 900, captureSpeed: 330, delay: 0.3 }, // sink holes / scoops
  ride: { drag: 0.12, minEntry: 30 }, // ramps, wire rails
  magnet: { strength: 2600, range: 9, core: 1.5, captureSpeed: 220, hold: 1.2, fling: 170, cooldown: 0.7 },
};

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
