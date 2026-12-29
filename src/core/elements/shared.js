// What several parts do in the very same way, written once. Not a part itself: index.js does not list it.
// Sums in here are done in one fixed order, because a game on tape has to come out the same to the last digit.

/** Whether a part says where it is. */
export const located = ({ x, y }) => Number.isFinite(x) && Number.isFinite(y);

/** The sound and sparks of a ball that has struck a part, at the spot where they touch. what: 'wall' or 'post'; stuff: 'metal', 'wood' ... */
export const knock = (ph, it, b, speed, what, stuff) => ph.impact(b, what, stuff, speed, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });

/** The same for a wheel or a needle, which chatters against a ball: false if that was too soft or too soon after the last one to count. */
export function rap(ph, it, b, speed) {
  if (speed < 25 || it.cool > 0) return false;
  it.cool = 0.1;
  it.hitT = ph.time;
  it.hitK = Math.min(1, speed / 300);
  knock(ph, it, b, speed, 'post', 'plastic');
  return true;
}

/**
 * A ball against one arm of something that turns about a pin at x, y: a rounded bar `len` cm long and 2 * thick wide that points
 * to `a` and turns at w rad/s. It gives way as it is heavy: `inertia`, in ball masses x cm² (Infinity: it is held fast).
 * null if the two do not meet, else { speed: of the blow, below 0 if they part, lever: the arm it has on the pin, w: how the
 * thing turns now, because what the ball has gained it has lost, friction and all }.
 */
export function strike(ph, b, { x, y, a, len, thick, w, inertia }, r) {
  const ex = Math.cos(a);
  const ey = Math.sin(a);
  const t = Math.min(len - thick, (b.x - x) * ex + (b.y - y) * ey);
  if (t <= 0) return null;
  let nx = b.x - x - t * ex;
  let ny = b.y - y - t * ey;
  const d = Math.hypot(nx, ny);
  if (d >= r + thick) return null;
  if (d < 1e-6) [nx, ny] = [-ey, ex];
  else [nx, ny] = [nx / d, ny / d];
  const qx = t * ex + thick * nx; // from the pin to where they touch
  const qy = t * ey + thick * ny;
  const lever = qx * ny - qy * nx;
  const { vx, vy } = b;
  const speed = ph.round(b, x + t * ex, y + t * ey, thick, ph.mats.plastic, -w * qy, w * qx, 1 / (1 + (b.m * lever * lever) / inertia), r);
  return { speed, lever, w: w - (b.m * (qx * (b.vy - vy) - qy * (b.vx - vx))) / inertia };
}
