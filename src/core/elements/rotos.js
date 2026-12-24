// Roto-target: a wheel with numbers on its faces, half sunk into the playfield, in a housing that is open to the front.
// One number shows. A hit pays that number, and a coil spins the wheel, which runs down and stops at another one.
//   { id, x, y, angleDeg: 270, w: 4.6, faces: [100, 500, 200, 1000, 300, 2500] }
//     x, y: the middle of the face that shows. angleDeg: the way it looks (270 = at the player, never straight up the table).
//     w: its width. faces: what each one pays, 3 to 12 of them, in the order they come round
// The housing is 1.4 cm wider and 4 to 6.6 cm deep, the more faces the deeper. A ball must get past it, or it lies down
// between housing and wall: leave 2.8 cm there, or lay a wall over the gap.
// While the wheel turns no number shows, and a hit pays nothing. Switched off, it neither pays nor turns.
// Events: 'roto' { ball, value }  hit while this number showed       'roto:stop' { value }  it has stopped at this one
import { above, blockSides, blocks, hitBlock, pocket, roof } from './captives.js';

export const HIGH = 3.6; // cm: the top of the housing
export const CHEEK = 0.4; // thickness of its sides
export const NOSE = 0.22; // radius of the rubber on the edges between the faces
const TOP = 3.2; // the highest an edge gets
const BRAKE = 20; // rad/s²: friction stops the wheel

/** The wheel, by the number of its faces and the radius of a ball: how far its edges are from its axis, the height of the
 *  axis, and the angle at which the lower edge of the face that shows stands: just as high as the middle of a ball. */
export function wheel(n, ball) {
  const R = Math.min(2.9, 1.3 / Math.sin(Math.PI / n));
  const axis = TOP - R;
  const low = Math.asin((ball - axis) / R);
  return { n, R, axis, low, step: (2 * Math.PI) / n, front: R * Math.cos(low) + NOSE, back: R };
}

const DEEP = 0.35; // cm: from the wheel to the back of the housing
/** The outline of the housing, see blockSides(). */
const housing = ({ x, y, angle, w, faces }, ball) => {
  const m = wheel(faces?.length, ball);
  return blockSides(x, y, -Math.cos(angle), -Math.sin(angle), 0, m.front + m.back + DEEP, w / 2 + CHEEK);
};
const USUAL = { angle: -Math.PI / 2, w: 4.6, faces: [100, 500, 200, 1000, 300, 2500] };
blocks('rotos', USUAL, housing);

/** Pays the number that shows and sets the wheel going, to any of the other ones, but once round first. */
function spin(ph, it, b) {
  const { faces } = it.cfg;
  const { n, step } = it.wheel;
  const value = faces[it.i];
  const on = 1 + Math.floor(ph.rand() * (n - 1));
  it.cool = 0.15;
  it.hitT = ph.time;
  it.goal = it.a + (n + on) * step;
  it.w = Math.sqrt(2 * BRAKE * (it.goal - it.a));
  it.i = (it.i + on) % n;
  ph.tell(it, 'roto', { ball: b, value });
}

export default {
  list: 'rotos',
  defaults: USUAL,
  check(d, L) {
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) return ['needs x and y'];
    const { angle, w, faces } = { ...this.defaults, ...d };
    const err = [];
    if (!(w >= 2)) err.push('w must be 2 or more');
    if (Math.sin(angle) > 0.99) err.push('it looks straight up the table, so a ball would come to rest on it: turn angleDeg by 10 or more');
    if (!Array.isArray(faces) || faces.length < 3 || faces.length > 12 || !faces.every(Number.isFinite)) err.push('faces must be a list of 3 to 12 numbers, like [100, 500, 200, 1000]');
    if (err.length) return err;
    const m = wheel(faces.length, L.ballRadius);
    const back = m.front + m.back;
    const [x, y] = [d.x - back * Math.cos(angle), d.y - back * Math.sin(angle)];
    if (x < 0 || x > L.width || y < 0 || y > L.length) return [`its back is off the table, at ${x.toFixed(0)}, ${y.toFixed(0)}`];
    return [pocket(L, housing({ ...d, angle, w, faces }, L.ballRadius))].filter(Boolean);
  },
  build(ph, it) {
    const { x, y } = it.def;
    const { angle, w, faces } = it.cfg;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const m = wheel(faces.length, ph.r);
    const deep = m.front + m.back + DEEP;
    const at = (a, l) => ({ x: x - a * nx + l * ny, y: y - a * ny - l * nx }); // a: back from the face, l: to its left
    return {
      i: 0, a: 0, w: 0, goal: 0, stopT: -9, // the face that shows, how far the wheel has turned (a = i steps shows face i), its speed, where and when it stops
      wheel: m, deep,
      sides: housing(it.cfg, ph.r),
      face: [at(0, w / 2), at(0, -w / 2)],
      cheeks: [at(CHEEK / 2, w / 2 + CHEEK / 2), at(CHEEK / 2, -w / 2 - CHEEK / 2)],
      front: [nx, ny],
      mid: at(deep / 2, 0),
      reach: Math.hypot(deep / 2, w / 2 + CHEEK) + 1,
    };
  },
  step(ph, it, h) {
    if (!it.w) return;
    const left = it.goal - it.a;
    it.w = Math.sqrt(2 * BRAKE * left);
    it.a += it.w * h;
    if (it.a < it.goal) return;
    it.a = it.i * it.wheel.step;
    it.w = 0;
    it.stopT = ph.time;
    ph.tell(it, 'roto:stop', { value: it.cfg.faces[it.i] });
  },
  ground: (ph, it, b, g) => roof(b, g, it.sides, HIGH),
  collide(ph, it, b) {
    const dx = b.x - it.mid.x;
    const dy = b.y - it.mid.y;
    if (Math.hypot(dx, dy) > it.reach + b.r || above(b, HIGH)) return;
    const { plastic, rubber } = ph.mats;
    let sp = hitBlock(ph, b, it.sides, plastic);
    if (Math.abs((b.x - it.def.x) * it.front[1] - (b.y - it.def.y) * it.front[0]) > it.cfg.w / 2) {
      for (const c of it.cheeks) sp = Math.max(sp, ph.round(b, c.x, c.y, CHEEK / 2, plastic));
    } else {
      const [p, q] = it.face;
      const hit = ph.seg(b, p.x, p.y, q.x, q.y, rubber, 0, 0, it.front);
      if (hit > 0) ph.impact(b, 'wall', 'rubber', hit, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
      if (ph.blow(b, hit) > 20 && it.on && !it.w && it.cool <= 0) spin(ph, it, b);
    }
    if (sp > 0) ph.impact(b, 'wall', 'plastic', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
  },
  score: { roto: (e) => e.value },
  sound: {
    roto: (e, play, pan) => play('roto', { turn: e.item.goal - e.item.a, step: e.item.wheel.step, pan: pan(e.x) }),
    'roto:stop': (e, play, pan) => play('rotoStop', { pan: pan(e.x) }),
  },
  voices: {
    // the coil kicks the wheel, and the detent clicks past every edge, slower and slower, as long as it really turns
    roto: (a, p) => {
      const turn = p.turn ?? 9;
      const step = p.step ?? 1;
      a.coil({ gain: 0.4, f: 190, dur: 0.08, clack: 1100, buzz: 0.02 });
      const whole = Math.sqrt((2 * turn) / BRAKE);
      for (let i = 1; i * step < turn - 0.01; i++) {
        const t = whole - Math.sqrt((2 * (turn - i * step)) / BRAKE);
        a.noise({ f: 1500 + 500 * (i % 2), q: 6, dur: 0.012, gain: 0.55 * (1 - (0.6 * i * step) / turn), t });
        a.tone({ type: 'triangle', f: 640, dur: 0.016, gain: 0.13, t });
      }
    },
    // the detent drops into its place
    rotoStop: (a) => {
      a.tone({ f: 250, f2: 160, dur: 0.07, gain: 0.42, body: 0.7 });
      a.noise({ f: 1150, q: 2.5, dur: 0.022, gain: 0.7 });
      a.noise({ f: 2300, q: 4, dur: 0.01, gain: 0.35, t: 0.05 });
    },
  },
};
