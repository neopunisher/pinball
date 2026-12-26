// How well a device keeps up with what it is asked to draw. It is counted while the game runs, so that the site can say which
// tables are too much for which devices (see stats.js, and play.js for what is sent). Nothing here needs a page or a graphics
// card, so tools/checks/meter.mjs can try it.
//
//   Meter      is told of every picture: how long after the one before it came, and what the page itself needed for it
//   report()   what that comes to: pictures a second, how long the slow ones took, how many came late, and one word for it
//   grade()    that word: 'smooth', 'uneven' or 'jerky'
//
// Counting costs a picture nothing to speak of: a few sums and one of a row of counters, and nothing is left behind for the
// garbage collector.
import { FEW, MANY, SLOW } from './quality.js';

const FINE = 0.5; // ms: so finely the times are told apart, up to
const SHORT = 64; // ms. From there on in steps of
const COARSE = 16; // ms, up to about a second
const SLOTS = SHORT / FINE + 60;
const HITCH = 100; // ms: a picture that took this long is a jolt that everybody sees
const AWAY = 1; // s: so long, and nobody was looking, or the device slept. That was no picture
const LEAST = 10; // s of pictures before there is something to say about them
const RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240]; // pictures a second that screens show

/** How often each length of time came, in milliseconds. */
class Times {
  constructor() {
    this.slots = new Uint32Array(SLOTS);
    this.clear();
  }
  clear() {
    this.slots.fill(0);
    this.n = this.sum = this.worst = 0;
  }
  add(ms) {
    ms = Math.max(0, ms);
    this.slots[ms < SHORT ? (ms / FINE) | 0 : Math.min(SLOTS - 1, SHORT / FINE + (((ms - SHORT) / COARSE) | 0))]++;
    this.n++;
    this.sum += ms;
    if (ms > this.worst) this.worst = ms;
  }
  /** The time that this share of them stayed under, as near as the slots tell: 0.5 is the usual one, 0.95 a slow one. */
  under(share) {
    let left = Math.max(1, Math.ceil(share * this.n));
    for (let i = 0; i < SLOTS; i++) {
      left -= this.slots[i];
      if (left <= 0) return Math.min(this.worst, i < SHORT / FINE ? (i + 0.5) * FINE : SHORT + (i - SHORT / FINE + 0.5) * COARSE);
    }
    return this.worst;
  }
}

/** One word for how it went, from the share of pictures that came late. The marks are those by which Pace decides (quality.js). */
export const grade = (late) => (late <= FEW ? 'smooth' : late > MANY ? 'jerky' : 'uneven');

/**
 * How many pictures a second the screen shows, guessed from the quickest ones it was given. A device that never keeps up
 * with its screen looks like a slower screen: 30 with little work for the page (step_ms, draw_ms) is one that saves its battery.
 */
const rate = (ms) => RATES.reduce((a, b) => (Math.abs(b - 1000 / ms) < Math.abs(a - 1000 / ms) ? b : a));

const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;

export class Meter {
  constructor() {
    this.gaps = new Times(); // from one picture to the next: what the player sees
    this.steps = new Times(); // what the page needed to move the game on
    this.draws = new Times(); // and to tell the graphics card what to draw
    this.work = new Times(); // both together
    this.on = false; // the picture before this one counted, so the time since then is a picture's time
    this.clear();
  }
  /** Begin anew, after what there was has been told. */
  clear() {
    for (const t of [this.gaps, this.steps, this.draws, this.work]) t.clear();
    this.late = this.hitches = this.calls = this.tris = 0;
  }
  /** The time up to the next picture does not count: the table stands still, or nobody is looking. */
  skip() {
    this.on = false;
  }
  /**
   * A picture has been drawn. dt: seconds since the one before, as the screen showed them. step, draw: milliseconds the page
   * needed to move the game on and to tell the graphics card what to draw. calls, tris: what it told it, over every pass.
   */
  frame(dt, step = 0, draw = 0, calls = 0, tris = 0) {
    const on = this.on;
    this.on = true;
    if (!on || !(dt > 0) || dt > AWAY) return;
    const ms = dt * 1000;
    this.gaps.add(ms);
    this.late += dt > SLOW;
    this.hitches += ms > HITCH;
    this.steps.add(step);
    this.draws.add(draw);
    this.work.add(step + draw);
    this.calls += calls;
    this.tris += tris;
  }
  /**
   * What the pictures since the last clear() came to, or null while there are fewer than `least` seconds of them.
   *   secs      seconds of pictures that were counted
   *   fps       pictures a second
   *   ms        what a picture usually took, from one to the next (the median), and
   *   p95, p99  what 95 and 99 of a hundred stayed under, and
   *   worst     the longest one, all in ms
   *   late      of a hundred pictures, so many took longer than 1/45 s: at 60 a second they came too late
   *   hitches   pictures that took more than 100 ms
   *   step_ms   ms the page needed for a picture to move the game on, and
   *   draw_ms   to tell the graphics card what to draw, on average. Where both are small and the pictures are slow all the
   *             same, it is the graphics card that cannot keep up (or the device saves its battery: see hz)
   *   cpu_p95   what both together stayed under for 95 of a hundred pictures, in ms
   *   calls     draw calls for a picture, over every pass, and
   *   tris      triangles
   *   hz        pictures a second that the screen shows, as a guess
   *   grade     'smooth' (hardly one late), 'uneven', or 'jerky' (more than one in five: too many to play)
   */
  report(least = LEAST) {
    const g = this.gaps;
    if (!g.n || g.sum < least * 1000) return null;
    const late = this.late / g.n;
    return {
      secs: Math.round(g.sum / 1000),
      fps: round((g.n / g.sum) * 1000, 1),
      ms: round(g.under(0.5), 1),
      p95: round(g.under(0.95), 1),
      p99: round(g.under(0.99), 1),
      worst: Math.round(g.worst),
      late: round(late * 100, 1),
      hitches: this.hitches,
      step_ms: round(this.steps.sum / g.n, 2),
      draw_ms: round(this.draws.sum / g.n, 2),
      cpu_p95: round(this.work.under(0.95), 1),
      calls: Math.round(this.calls / g.n),
      tris: Math.round(this.tris / g.n),
      hz: rate(g.under(0.05)),
      grade: grade(late),
    };
  }
}
