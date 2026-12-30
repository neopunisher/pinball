// "I just saw a glitch": the game as it has been played up to this moment, as a tape (core/tape.js) that says where to look.
// Played again it is the same game, ball for ball, and it ends on the step on which the player pressed the button: whatever
// was wrong has just happened there. `npm run glitch` does that and says what went on in the last seconds.
//   tape.glitch: { step, ball, mode, build, balls: [{ id, x, y, vx, vy, r }] }
//     build: which engine it was (tools/game-print.mjs), since another one may play another game from the same tape
//     balls: where they were, so that whoever plays it again can tell that it is the same moment
const state = (b) => Object.fromEntries(['id', 'x', 'y', 'vx', 'vy', 'r'].map((k) => [k, b[k]]));

/** kept: the last whole game, for when the glitch was the end of it. → the tape, or null where nothing has been played yet. */
export function glitchTape({ game, physics }, { kept = null, build = '' } = {}) {
  const s = game.state;
  const live = game.tape;
  const from = live ? live.game : kept;
  if (!from) return null;
  const mark = { step: physics.steps, ball: s.ball, mode: s.mode, build, balls: physics.balls.map(state) };
  // the game was over before anybody could press anything: its tape has all of it. What moves since then is not on it
  if (!live) return { ...from, glitch: { ...mark, step: from.result?.steps ?? physics.steps, balls: [] } };
  const scores = game.players.map((p, i) => (i === game.up ? s.score : p.score));
  return {
    ...from,
    tape: live.open == null ? from.tape.slice() : [...from.tape, [live.open]],
    marks: from.marks.slice(),
    end: 'glitch',
    result: { score: s.score, scores, steps: physics.steps, secs: Math.round((physics.steps - from.origin) * physics.h) },
    glitch: mark,
  };
}

/** quicksilver-glitch-2026-12-29-181204.tape.json */
export function glitchName(tape, now = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
  return `${tape.machine}-glitch-${day}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.tape.json`;
}
