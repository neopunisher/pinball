// The apron: a sheet of painted steel over the bottom of the playfield, where the ball leaves it. It lies just above the
// ball, so one that is lost rolls away underneath. Two printed cards on it say what the machine is and how to play it.
import { outline, plate, seenFrom, sweep } from '../detail.js';
import { disk, emblem, label, rays } from '../draw.js';

const HIGH = 2.76; // its underside: a ball is 2.7 cm high
const THICK = 0.12;
const FRONT = -0.25; // it ends under the lockdown bar
const BRIDGE = 0.75; // the strip before the drain reaches this far up
const PAPER = 0.04; // how thick a card is
const EDGE = 0.55; // from the edge of the sheet to a card

/**
 * Its upper edge on the left side, [x, y] from the wall to the drain. It slopes down under the flipper and keeps clear of
 * it, also for a player who looks at it from above the front. The right side is the mirror image.
 */
function edge({ layout: { flippers } }) {
  const [f] = flippers.filter((o) => o.dir > 0).sort((a, b) => a.y - b.y);
  if (!f) return [[0.1, 14.5], [21, 3]];
  return [[0.1, f.y + 3], [f.x + f.len * Math.cos(f.rest) - 2.3, Math.max(1.6, f.y + f.len * Math.sin(f.rest) - 3.8)]];
}

/** What the two cards say: [text, size, bold?] lines. The table brings its name and how it is played, the rest is the same everywhere. */
function texts({ layout }) {
  const { balls = 3, replay = 0, extraBalls = 1 } = layout.game || {};
  const small = 0.56;
  return [
    [
      [(layout.name || 'Pinball').toUpperCase(), 1.15, true],
      [`1 to 4 players, ${balls} balls each`, small],
      ...(replay ? [[`Replay at ${replay.toLocaleString('en-US')}`, small]] : []),
      ...(extraBalls ? [['Star lit: you shoot again', small]] : []),
      ['Tilt ends the ball and its bonus', small],
    ],
    [
      ['HOW TO PLAY', 0.8, true],
      ...(layout.howTo?.length ? layout.howTo : ['Light all three top lanes to multiply the bonus.', 'Knock down the targets to light a lock.', 'Lock two balls for multiball.']).map((line) => [line, small]),
    ],
  ];
}

/** Ivory card with dark print, or the other way round on a table whose playfield glows in the dark. */
const inks = ({ skin: { palette: P, playfield } }) => (playfield?.glow > 0 ? { paper: P.bg2, title: P.accent, text: P.text } : { paper: '#f3ecda', title: '#7a1420', text: '#23201c' });

/** Both cards on one sheet of paper, side by side; w × h cm each. */
function print(view, w, h) {
  const P = view.skin.palette;
  const font = view.skin.playfield?.font || 'Georgia, serif';
  const cards = texts(view);
  const ink = inks(view);
  return view.relief(`cards:${JSON.stringify(cards)}:${ink.paper}:${ink.title}:${P.accent2}:${font}:${w}x${h}`, {
    w: 2 * w, h, deep: 0.01, soft: 0.01, level: 1, hollow: 0, worn: 0, finish: 'plastic', px: 92,
    colour(c) {
      cards.forEach((lines, i) => {
        c.save();
        c.translate((i ? 1 : -1) * w / 2, 0);
        c.fillStyle = ink.paper;
        c.fillRect(-w / 2, -h / 2, w, h);
        c.strokeStyle = P.accent2;
        c.lineWidth = 0.1;
        c.strokeRect(-w / 2 + 0.28, -h / 2 + 0.28, w - 0.56, h - 0.56);
        c.lineWidth = 0.035;
        c.strokeRect(-w / 2 + 0.42, -h / 2 + 0.42, w - 0.84, h - 0.84);
        const gap = (h - 1.2 - lines.reduce((sum, [, size]) => sum + size, 0)) / (lines.length + 1);
        let y = -h / 2 + 0.6;
        for (const [text, size, bold] of lines) {
          y += Math.min(gap, 0.5) + size / 2;
          c.fillStyle = bold ? ink.title : ink.text;
          label(c, text, 0, y, size, { font, weight: bold ? 900 : 600, fit: w - 1.5 });
          y += size / 2;
        }
        c.restore();
      });
    },
  }, () => {});
}

/** The paint on one half of the sheet: the machine's colours, a line along the upper edge, and its emblem in the free corner. The other half is its mirror image. */
function paint(view, w, h, mid, [[x0, y0], [x1, y1]], badge) {
  const P = view.skin.palette;
  const line = (c, by) => {
    c.beginPath();
    c.moveTo(x0 - mid.x, mid.y - y0 + by);
    c.lineTo(x1 - mid.x, mid.y - y1 + by);
    c.stroke();
  };
  const [x, y, r] = badge;
  return view.relief(`apron:${view.emblem}:${P.accent}:${P.accent2}:${P.bg1}:${P.bg2}:${[w, h, x0, y0, x1, y1, badge]}`, {
    w, h, deep: 0.1, soft: 0.035, level: 0.5, hollow: 0.5, worn: 0.3, finish: 'cast', px: 46,
    colour(c) {
      const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, P.bg2);
      g.addColorStop(1, P.bg1);
      c.fillStyle = g;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.save();
      c.translate(x - mid.x, mid.y - y);
      c.globalAlpha = 0.16;
      c.fillStyle = P.accent;
      rays(c, 24, r * 1.3, 40, 0.5);
      c.globalAlpha = 1;
      disk(c, 0, 0, r);
      c.fillStyle = P.bg1;
      disk(c, 0, 0, r * 0.86);
      c.fillStyle = P.accent;
      emblem(c, view.emblem, 0, 0, r * 0.62);
      c.restore();
      c.strokeStyle = P.accent;
      c.lineWidth = 0.22;
      line(c, 0.7);
      c.strokeStyle = P.accent2;
      c.lineWidth = 0.08;
      line(c, 0.98);
    },
  }, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 0.22;
    line(c, 0.7);
    c.translate(x - mid.x, mid.y - y);
    c.fillStyle = '#c8c8c8';
    disk(c, 0, 0, r);
    c.fillStyle = '#505050';
    disk(c, 0, 0, r * 0.86);
    c.fillStyle = '#fff';
    emblem(c, view.emblem, 0, 0, r * 0.62);
  });
}

export default {
  build(view) {
    const [[x0, y0], [x1, y1]] = edge(view);
    const { laneX } = view.layout;
    const mirror = (x, side) => (side > 0 ? x : laneX - x);
    const middle = laneX / 2;
    const slope = (y0 - y1) / (x1 - x0);

    // the largest card that fits under the slope, 1.7 times as wide as high, and the badge between it and the drain
    const low = FRONT + EDGE + 0.35;
    const wide = (y0 - 1.25 - EDGE - low - slope * EDGE) / (1 / 1.7 + slope);
    const tall = wide / 1.7;
    const end = x0 + EDGE + wide;
    const bx = end + (x1 - end) * 0.42;
    const r = Math.min(1.7, (y0 - slope * (bx - x0) - 1.6 - FRONT) / 2, bx - end - 0.35);

    const [w, h] = [middle - x0, y0 - FRONT];
    const drawn = paint(view, w, h, { x: x0 + w / 2, y: FRONT + h / 2 }, [[x0, y0], [x1, y1]], [bx, low + r - 0.1, r]);
    const steel = view.mat({ color: drawn ? '#ffffff' : view.skin.palette.bg2, roughness: 0.42, metalness: 0.1 }, { relief: drawn }, 'cast');
    const paper = view.mat({ color: inks(view).paper, roughness: 0.75 }, { relief: print(view, wide, tall) }, null);
    if (paper.map) paper.color.set('#ffffff').multiplyScalar(0.8);
    const top = HIGH + THICK;
    const bead = [[-0.13, 0], [-0.13, 0.05, 0.03], [0, 0.13, 0.12], [0.13, 0.05, 0.03], [0.13, 0]];

    for (const side of [1, -1]) {
      // half of the sheet: the two meet in the strip before the drain
      const seam = middle - 0.01; // a point right beside it keeps a corner sharp
      const shape = [[x0, FRONT], [seam, FRONT], [middle, FRONT], [middle, BRIDGE], [seam, BRIDGE], [x1 + 0.5, BRIDGE], [x1, y1], [x0, y0]].map(([x, y]) => [mirror(x, side), y]);
      const sheet = plate(outline(side > 0 ? shape : shape.reverse(), 0.35), THICK, { round: 0.045, steps: 2, seg: 5 });
      if (drawn) {
        const { position: p, uv } = sheet.attributes;
        for (let i = 0; i < p.count; i++) uv.setXY(i, (mirror(p.getX(i), side) - x0) / w, (-p.getZ(i) - FRONT) / h);
      }
      view.still(sheet, steel, view.P(0, 0, HIGH));

      // a chrome bead along the upper edge, and a screw where it ends
      const way = [[x0, y0 - 0.24], [x1, y1 - 0.24]].map(([x, y]) => view.P(mirror(x, side), y, top - 0.01));
      view.still(sweep(bead, side > 0 ? way : way.reverse(), { round: 0.02, steps: 2 }), view.stock('rail'));
      view.fasten('screw', view.P(mirror(x1 - 0.75, side), y1 - 1.15, top), 0.26);

      // the card, held by a rivet at each corner
      const [cx, cy] = [mirror(x0 + EDGE + wide / 2, side), low + tall / 2];
      const card = seenFrom(plate(outline([[-wide / 2, -tall / 2], [wide / 2, -tall / 2], [wide / 2, tall / 2], [-wide / 2, tall / 2]], 0.18), PAPER, { round: 0.015, steps: 1, seg: 3 }));
      const { uv } = card.attributes;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + (side > 0 ? 0 : 1)) / 2); // its half of the print
      view.still(card, paper, view.P(cx, cy, top + 0.004));
      for (const a of [-1, 1]) for (const b of [-1, 1]) view.fasten('rivet', view.P(cx + a * (wide / 2 - 0.02), cy + b * (tall / 2 - 0.02), top + 0.02), 0.2);
    }
  },
  update() {},
};
