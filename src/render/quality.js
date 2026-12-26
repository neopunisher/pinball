// How much a device is asked to draw. Nothing here needs a page or a graphics card, so tools/checks/quality.mjs can try it.
//
//   TIERS      what a computer, a phone and a slow phone are given from the start
//   detect()   which of them this device is, from what its browser tells
//   samples()  how many samples smooth the edges of a picture of that size
//   ladder()   the steps down from there, for a device that cannot keep up
//   Pace       watches how long the pictures take, and says when to take a step down or up again
//
// A tier decides what is built with the table and would halt the game if it changed (its materials, the size of its pictures).
// A step of the ladder only changes what can change between two pictures.

/**
 * dpr      pixels drawn for one of the page, at most
 * smooth   edges without stair steps (see samples())
 * texRes   pixels of a texture that tiles
 * art      the playfield's painting, pixels along the table, at most
 * shadow   pixels of the shadow map, along one side
 * mirror   pixels of what a steel ball mirrors, along one side of each of its six pictures
 * sides    how many of those six are drawn anew for one picture of the table, with the ordinary cameras and with those close to the ball
 * glow     the size of the pictures on which light is spread: see render/glow.js
 * coat     clear lacquer, which shines with every lamp once more: 2 on plastics and on the playfield's paint, 1 on the plastics
 *          only (the playfield fills a phone's whole screen, and there its lacquer alone is a third of all the work), 0 nowhere
 * ball     how finely a ball is made: [around, from pole to pole]
 * board    the scoreboard's glass, as a share of its 1024 x 660 pixels. It is painted anew and brought to the graphics card
 *          whenever it changes, and a phone's browser is slow at that
 */
export const TIERS = {
  high: { name: 'high', dpr: 2, smooth: true, texRes: 1024, art: 6144, shadow: 2048, mirror: 256, sides: [1, 2], glow: 1, coat: 2, ball: [96, 64], board: 1 },
  mid: { name: 'mid', dpr: 2, smooth: false, texRes: 512, art: 3072, shadow: 1024, mirror: 256, sides: [1, 1], glow: 0.5, coat: 1, ball: [64, 40], board: 0.75 },
  low: { name: 'low', dpr: 1.5, smooth: false, texRes: 512, art: 2048, shadow: 1024, mirror: 128, sides: [1, 1], glow: 0.5, coat: 0, ball: [48, 32], board: 0.5 },
};

const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;
// graphics chips of phones that were slow when they were new, or are old by now
const WEAK = /Mali-(4|T|G3|G5[12]\b)|Adreno \(TM\) [2-5]\d\d|PowerVR|Apple A([789]|10)\b|Intel.*HD Graphics [2-5]\d{3}\b/i;

/**
 * 'high', 'mid' or 'low'. coarse: it is held in the hand (no mouse). memory: GB, where the browser tells. cores: of its
 * processor. card: what the graphics card calls itself. An iPhone tells nothing about itself (every one is an "Apple GPU" with
 * four cores, whatever it has): it is 'mid', and Pace finds out the rest.
 */
export function detect({ coarse = false, memory = 0, cores = 0, card = '' } = {}) {
  if (SOFTWARE.test(card)) return 'low';
  if (!coarse) return WEAK.test(card) ? 'mid' : 'high';
  const few = cores && cores <= 4 && !/apple/i.test(card);
  return (memory && memory <= 3) || few || WEAK.test(card) ? 'low' : 'mid';
}

const LARGE = 6e6; // pixels: a window of 2000 x 1500 on a screen with two pixels to a point has twice that
/**
 * Samples a pixel, for smooth edges. In a very large picture the pixels are small, and two do what four do in an ordinary one;
 * they are also what such a picture costs most: with four, half of all the work was theirs.
 * px: the pixels of the picture at its finest. Not of the step it is on, or a step down would bring more samples and be no help.
 */
export const samples = (px) => (px > LARGE ? 2 : 4);

const FINE = [1.5, 1.25, 1, 0.75]; // the resolutions a slow device goes through
/**
 * The steps down from a picture drawn at `dpr`: each one coarser, and from the second on `lean`, without what a small picture
 * shows least: the ball's mirror and the shadows are drawn anew for every other picture only. `least`: as coarse as it may get.
 */
export function ladder(dpr, least = 1) {
  return [{ dpr, lean: false }, ...FINE.filter((v) => v < dpr && v >= least).map((v, i) => ({ dpr: v, lean: i > 0 }))];
}

export const SLOW = 1 / 45; // seconds a picture may take: at 60 a second that is one that came too late
const LOOK = 2; // s: so long it watches before it decides
export const MANY = 0.2; // this share of late pictures is too jerky to play
export const FEW = 0.03; // and this is as good as none
const CALM = 20; // s without late pictures before it tries a step up
const HELP = 0.9; // a step down has helped if a picture takes this much of the time it took, or less
const TRY = 2; // steps down it takes before it believes that none is a help
const WARM = 1.5; // s after a table is built that do not count: it still loads what it shows for the first time

/**
 * A device that is too slow gets a coarser picture instead of a jerky one. frame(dt) is told how long every picture took
 * and returns the step to go to, or null.
 *
 * Steps down that were no help are taken back, and then the device is left alone: it is slow for another reason (it saves its
 * battery, or the page is busy). It takes two of them to know, because a screen shows a picture at its next refresh only:
 * one that is drawn in 19 ms instead of 30 comes just as late, and the step after it is the one that shows.
 * After a calm while it tries a step up, for half as long as it watches otherwise; if that was too much, it waits twice as
 * long before it tries again.
 *   steps: how many there are (0 is the best). at: where it begins, for a device that has been here before.
 *   warm: s it waits before it begins to watch.
 */
export class Pace {
  constructor(steps, at = 0, warm = WARM) {
    this.steps = steps;
    this.warm = warm;
    this.at = Math.min(steps - 1, Math.max(0, at));
    this.n = this.late = this.sum = 0;
    this.from = null; // going down: the last step that was a help, or where it began, and how long a picture took there: { at, took }
    this.up = null; // it has just gone up, from this step, to try
    this.done = false; // it takes no more steps
    this.calm = 0; // s without late pictures
    this.wait = CALM;
  }
  frame(dt) {
    if (dt > 0.5 || dt <= 0) return null; // so long: nobody was looking
    if (this.warm > 0) { this.warm -= dt; return null; }
    this.n++;
    this.late += dt > SLOW;
    this.sum += dt;
    if (this.sum < (this.up == null ? LOOK : LOOK / 2)) return null;
    const took = this.sum / this.n;
    const share = this.late / this.n; // a few long ones are nothing: something was loading
    const span = this.sum;
    this.n = this.late = this.sum = 0;
    const slow = share > MANY;
    if (this.up != null) { // was the step up too much?
      const back = this.up;
      this.up = null;
      this.calm = 0;
      if (!slow) return null;
      this.wait = Math.min(600, this.wait * 2);
      return (this.at = back);
    }
    if (!slow) {
      this.from = null;
      this.calm = share <= FEW ? this.calm + span : 0;
      if (this.calm < this.wait || !this.at || this.done) return null;
      this.calm = 0;
      this.up = this.at;
      return --this.at;
    }
    this.calm = 0;
    if (this.done) return null;
    const f = this.from;
    const last = this.at === this.steps - 1;
    if (f && took > f.took * HELP && (this.at - f.at >= TRY || last)) { // no help
      this.done = true;
      this.from = null;
      return (this.at = f.at);
    }
    if (last) return null;
    if (!f || took <= f.took * HELP) this.from = { at: this.at, took };
    return ++this.at;
  }
}
