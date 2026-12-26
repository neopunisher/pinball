// Run inside the game, to take a picture with a chapter running: its picture on the backglass, its goal on the
// display and its lamps lit.
//
//   npm run shoot -- <id> --js "$(cat .claude/skills/make-a-machine/assets/show-chapter.js)" --out workshop/<id>/chapter.png
//
// It starts a game, shoots the ball, makes the shot that lights a chapter as often as the rules ask, then the shot that starts it.
const P = __pinball;
const R = P.machine.rules;
const hit = (sid) => {
  const s = R.shots[sid];
  if (!s) return;
  const it = P.physics.parts.get(s.id) || [...P.physics.parts.values()].find((p) => p.el.score?.[s.on]);
  P.bus.emit(s.on, { id: s.id, phase: s.phase, kind: s.kind, item: it, def: it?.def || { kind: s.kind }, ball: P.physics.balls[0], x: 26, y: 50 });
};
P.plugins.disable('fx-replay', false);
P.game.start();
P.advance(0.6);
P.game.plunger(true); // the ball has to be in play, or the display asks for the plunger
P.advance(0.95);
P.game.plunger(false);
P.advance(1);
const light = [].concat(R.story.qualify?.shot || [])[0];
for (let i = 0; i < (R.story.qualify?.count || 1); i++) hit(light);
hit([].concat(R.story.start)[0]);
/* long enough to be past the words of the introduction. No // comment on the last line: shoot adds code after it */
P.advance(6)
