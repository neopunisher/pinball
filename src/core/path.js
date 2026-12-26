// Smooth 3D path through control points (uniform Catmull-Rom), sampled to a polyline with
// cumulative arc length. Shared by the physics (1-D motion along ramps, wire rails and
// tunnels) and the renderer, so the ball is exactly where the model is.
// Points are [x, y, z]: table x/y in cm, z = height of the running surface above the playfield.
import './sums.js'; // sums that come out the same everywhere: before anything here is worked out
export function samplePath(ctrl, perSeg = 16) {
  const P = ctrl.map((p) => [p[0], p[1], p[2] ?? 0]);
  const n = P.length;
  const get = (i) => P[Math.max(0, Math.min(n - 1, i))];
  const pts = [];
  const ctrlIndex = []; // sample index of every control point (for per-section styles)
  for (let i = 0; i < n - 1; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    ctrlIndex.push(pts.length);
    if (p1.every((v, c) => v === p2[c])) continue; // the same point twice: there is no way from here to here
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const q = [0, 0, 0];
      for (let c = 0; c < 3; c++) {
        q[c] = 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      }
      pts.push(q);
    }
  }
  ctrlIndex.push(pts.length);
  pts.push(P[n - 1].slice());
  const s = [0];
  for (let i = 1; i < pts.length; i++) {
    s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  }
  const length = s[s.length - 1];
  const last = pts.length - 2;

  /** index of the segment that contains arc length d */
  const seg = (d) => {
    let lo = 0;
    let hi = last;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (s[mid] <= d) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  /** position + unit tangent at arc length d (clamped to the path) */
  const at = (d, out = {}) => {
    const dd = d < 0 ? 0 : d > length ? length : d;
    const i = seg(dd);
    const a = pts[i];
    const b = pts[i + 1];
    const l = s[i + 1] - s[i] || 1e-9;
    const u = (dd - s[i]) / l;
    out.x = a[0] + (b[0] - a[0]) * u;
    out.y = a[1] + (b[1] - a[1]) * u;
    out.z = a[2] + (b[2] - a[2]) * u;
    out.tx = (b[0] - a[0]) / l;
    out.ty = (b[1] - a[1]) / l;
    out.tz = (b[2] - a[2]) / l;
    out.i = i;
    return out;
  };

  return { pts, s, length, at, seg, ctrlIndex, ctrlS: ctrlIndex.map((i) => s[i]) };
}
