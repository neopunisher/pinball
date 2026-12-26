# Reading the play test

`scripts/ready.mjs <id>` writes `workshop/<id>/playtest.md`. This says what each line in it means and what to change.

Contents: [The three kinds of trouble](#the-three-kinds-of-trouble) · [Lines with `!`](#lines-with-) ·
[Broken things](#broken-things) · [Trying a change](#trying-a-change) · [What the bots cannot tell you](#what-the-bots-cannot-tell-you)

## The three kinds of trouble

| In the report | It means | Do |
| --- | --- | --- |
| `blocked` from the scan, `FAIL` from a check, `PROBLEM` from the bots | the machine is broken | fix it before anything else: see [Broken things](#broken-things) |
| a line that begins with `!` | it plays, but misses a mark for a table that is fun for somebody who is not an expert | tune it: see below |
| "a beginner's ball", "an expert's ball" | how the table treats the two ends | no mark; read them as a warning |

The marks themselves are `MARKS` at the top of `tools/playtest.mjs`. Do not change them: they are the same for every
machine, which is what makes a pass mean something.

## Lines with `!`

Change one thing, run it again, keep it if the line is better and no other line is worse. Bots scatter: with 24 games
believe a clear difference, and ask for `--games 40` before you believe a small one.

| The line | Wanted | What usually helps |
| --- | --- | --- |
| `a ball lasts N s` | 22 to 60 s for the middle ball | **Too short:** lower `tiltDeg` by 0.3; weaker `sling.kick`; a `{ "ballSave": 10 }` cue when a chapter starts; a small wall above each outlane that sends a ball from the side wall to the inlane (`{ "id": "outGuideL", "mat": "metal", "pts": [[0, 43.5], [1.2, 41.6]] }` and its mirror image at x 52 and 50.8; on the starter, first move the two standups on the right wall up 3.4 cm, and check that a good player's ball still ends); `kickbacks`. **Too long:** raise `tiltDeg`, livelier slings and bumpers, a shorter ball save, fewer places where a ball rests safely |
| `over within 10 s` | at most 20% of balls | Something throws the fresh ball away. Look where the plunge lands and where the top lanes drop it: move the bumper that feeds an outlane, or save the ball for its first seconds |
| `lost on the left …, in the middle …, on the right …` | at most 55% in one place | **One side:** something feeds that outlane. A ramp or a rail should end over an inlane (x about 5.2 or 46.8, y 36 to 38), not over the slingshot's top. **The middle:** a target that faces straight down the table sends the ball between the flippers: turn it a little, or move it off the centre line |
| `score: … from X nn%` | no single source above 45% | Lower the `points` of the part that pays too much (a spinner turns thirty times a ball), or raise the chapters' `award` |
| `story: N chapters started a ball, M finished` | 0.5 started and 0.15 finished for each ball | **Not started:** the start shot is too hard or `qualify.count` too high. Lower the count, give `start` a list of shots, or `"autoLight": true`. **Not finished:** fewer hits in the `goals`, more `time`, or goals on shots that the bots do make (see "hits per ball"). Two goes at one hard shot is often too much: ask for one, and add something the ball does anyway (bumpers) |
| `story shots hit less than once in 4 balls` | none | The story asks for a shot that is hardly ever made. `npm run playtest -- <id> --shots` says which flipper reaches it and how many timings in a row do (`ramp×3`). Widen the mouth (`entry.r`), lower `entry.minSpeed`, move the post that is in the way, or build the story on another shot |
| `the finale pays …` | 0.8 to 6 times a middle ball, and at most 60% of its jackpots on one shot | Turn `jackpot.value` and `step` (the step adds up with every jackpot, so it counts for more than it looks), the finale's `time` and `multiball`. A shot that has paid goes dark until another one does, so a part the ball crosses all the time, such as a turntable, collects half of them: take it out of `jackpot.shots` |
| `never hit:` | nothing | The part cannot be reached, or it is switched off and nothing switches it on. Move it into a lane the shot map shows, give the rules a cue that opens it, or take it out |
| `about one game in eight gets to N` | (printed from 16 games on) | Set `game.replay` to about that, rounded |

Few games get as far as the finale (it is offered once every chapter has been played, finished or not), so the report
plays it on its own. A spinner never shows in `--shots`, because a turning spinner does not say which ball turned it:
look for it under "hits per ball". The beginner's and the expert's ball come from fewer games, so a few seconds between
two runs or between the two of them means nothing.

Two helpers for finding the spot:

```bash
npm run playtest -- <id> --games 24 --heat     # where the balls spend their time, % for each 4 cm square
npm run playtest -- <id> --trace flipL         # every shot from that flipper: angle, speed, path, what it meets first
npm run heatmap -- <id>                        # heatmaps/<id>.svg: the same as a picture over the playfield
```

## Broken things

| It says | Cause | Do |
| --- | --- | --- |
| `PROBLEM ball stuck at x,y` | a gap of 2.4 to 3.4 cm between two things, something level across the slope, or a wall that ends without a post | Look at the spot: `npm run shoot -- <id> --at x,y,25 --out workshop/<id>/stuck.png`. Close the gap or open it past 3.4 cm, tilt the ledge, put a post on the wall's end |
| `PROBLEM ball left the table` | a hole in the outer walls, or something that kicks through a wall | Keep the starter's outer walls whole; move the kicker, bumper or magnet away from the wall |
| `PROBLEM game not over after N minutes` | a ball is kept somewhere for ever, or a save never ends | Find where it rests (`--heat`), and what the rules do there |
| `FAIL ramp "…": a hard shot rides it to the end` | the path climbs too steeply, or turns too sharply at speed | Lower the highest point, lengthen the climb, widen the curve |
| `FAIL ramp "…": a soft shot rolls back` | the ramp carries anything, which makes it a free shot | Make the first part of the path steeper, or raise `entry.minSpeed` |
| `FAIL soak: no ball rolls through a ramp` | loose balls pass under a low part of the ramp | End it 3.2 cm or more above the playfield, and lead balls around a low mouth with a wall |
| `FAIL soak: 30 balls stay on the table, none stick` | as for `stuck` and `left the table` | the line names the place |
| `FAIL story: …` | a chapter cannot be started, finished or timed out by playing | The message names the chapter. A goal on a shot that does not exist, a lamp id that is not in `table.json`, a part that the story never switches on |
| `FAIL music: … nothing to play for "wait"` | the song lacks a scene | `play` needs `wait`, `play`, `chapter`, `multi` and `over` |
| `FAIL music: … the main part has less than two sections of 8 bars` | the song is too short to listen to for a whole ball | Two parts of eight bars in `play.play` |
| `FAIL music: … only N% of its bars begin with a note of their chord` | the melody fights the chords | Start most bars on a note of that bar's chord. `lead` counts steps of the scale, not of the chord: over `I` that is 1, 3, 5; over `IV` 4, 6, 8; over `V` 5, 7, 2 |
| `FAIL music: … its melody never rests` | the tune sounds on almost every beat | Put rests (`.`) in the `lead` |
| `blocked` in the scan | a file that does not belong, a mistake in the data, or plugin code that the scan does not allow | It names the file, the line and the reason. In a plugin, write it the plain way the scan asks for; never hide what the code does to get past it |

## Trying a change

`--try` plays the table a second time with a change made in memory, so you can compare before you edit a file:

```bash
npm run playtest -- <id> --games 40 --try "m.layout.physics.tiltDeg = 6.2; m.rules.story.qualify.count = 1"
```

`m.layout` is `table.json` with the physics in `m.layout.physics`; `m.rules` is `rules.json`. The numbers of a trial are
not the machine's: write the change into the files, run `ready.mjs` again, and report those numbers.

## What the bots cannot tell you

They do not see. A table can meet every mark and have its title under the display, a label under a bumper, a toy
nobody recognises and a song that grates. That is what the pictures from `npm run shoot` and the person's own game are
for. And they do not get bored: if every chapter is "hit the same shot three times", the marks will not say so.
