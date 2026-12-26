# From the answers to the settings

What the person says about era, audience, colours and mechanics, and what that becomes in the machine's files. The
numbers are the ones bundled machines of that kind use: a place to start, to be settled by the play test.

Contents: [Era](#era) · [Who it is for](#who-it-is-for) · [Colours and look](#colours-and-look) ·
[Mechanics](#mechanics) · [Which machine to open](#which-machine-to-open)

## Era

An era is a promise about what the table will not have as much as about what it will. A 1960s table with a dot-matrix
display and three ramps is not a 1960s table, however it is painted. When the person wants a look from one era and a
part from another, do it and say so in the brief ("a 1950s diner, with a ramp that no diner table had"): Rocket Diner
is exactly that.

| Era | The player remembers | Display (`skin.backbox.display.type`) | Sound (`skin.sound.style`) | Game (`rules.game`) |
| --- | --- | --- | --- | --- |
| **Bells and reels**, 1950s to 1970s | wood, bells, numbers on turning drums, five balls, a replay | `reels` | `em`; a waltz, a march or no song at all | 5 balls, small round scores |
| **Glowing segments**, late 1970s and 1980s | orange digits, a synthesizer, the first ramps, multiball, a voice of its own | `alpha` (slanted) or `led` (upright) | `synth`, or `chip` for the earliest bleeps | 3 balls |
| **Dot matrix**, 1990s to today | pictures in orange dots, a story in chapters, a toy that fights back, a last big mode | `dmd`; `plain` for a clean modern board | `synth` with a whole song | 3 balls, extra balls to win |
| **A games console**, any decade | square waves, bright flat colours | `led` or `dmd` | `chip` | 3 to 5 balls |
| **Could never be built** | gravity that turns over, a ball that becomes a bubble, a planet in the playfield | any | any | 3 balls |

What belongs on the table, by kind of part (the README shows each with an example):

| Era | At home | Leave out |
| --- | --- | --- |
| Bells and reels | `bumpers`, `standups`, `rollovers`, `kickers` (saucers), `spinners`, `drops` (from the 1970s), `captives`, `gates`, `rotos`, `varis`, `gallery`, `chimes`, `popups`, `nails`, `discs` | ramps, tunnels, magnets, multiball, a finale with several balls. Two or three short chapters: "light all five", "ring the bell" |
| Glowing segments | all of the above, and one ramp, a bank of `drops`, an upper flipper, `locks` and a two-ball multiball, `kickbacks`, `magnasaves`, a `holes` scoop | more than two ramps, a toy that moves by itself, five chapters. Three chapters and a finale are plenty |
| Dot matrix | two or three ramps with wire rails, a scoop with a tunnel, `magnets`, a toy to hit (`toys` with `r`), `popups`, `movers`, `diverters`, `cannons`, `locks`, three-ball multiball, five chapters and a finale | nothing, but give every part a shot of its own: a crowded table plays worse than a plain one |
| A games console | whatever the theme needs; `zones`, `jumps`, `popups` and `gallery` feel like a game | |
| Could never be built | `portals`, `morphs`, `wells`, `lasers`, `fires`, `clocks`, `lurkers`, `shields`, `phantoms`, `contraptions`; cues for the ball's size and matter, `gravity`, `slow`, `quake`, `room`, `smoke`; flippers with `"over": true`; a room around the machine (`skin.room.kind`: `forge`, `hall`, `observatory`, `parlour`, `bedroom`, `laboratory`) | ordinary parts the idea does not need. One impossible thing, played through, beats five |

The built-in plugins `multiball` and `mystery-award` belong to the house table. Every bundled machine switches them
off (`"builtinPlugins": { "disable": ["multiball", "mystery-award"] }` in `machine.json`, as the starter does) and
gets its multiball from the story's finale. A table without top lanes that matter also switches off `skill-shot`.

## Who it is for

| For | Slope `tiltDeg` | Balls | Flippers, bumpers, slings | Bumping (`nudge`) | Story |
| --- | --- | --- | --- | --- | --- |
| Small children, tired grown-ups | 5.8 | 5 | bumpers 140 to 220, slings 150 to 170 | `gap` 3.6, `warnings` 2 | 3 or 4 chapters of 90 s, `"autoLight": true` so one is always ready, `{ "ballSave": 4 }` or more when each begins |
| Everyone | 6.5 to 7.0 | 3 | the starter's | the starter's | chapters of 50 to 60 s, a ball save at the start of the hard ones |
| People who want a fight | 7.5 to 8.2 | 3 | flipper `upSpeed` 40, `upAccel` 4300 | `warnings` 1 | five chapters, short clocks, the finale earned |

The defaults are in `src/core/physics-config.js`; `physics.json` lists only what differs. The play test settles all of
these: the table in `references/playtest.md` says which way to turn each one.

## Colours and look

Three colours and a mood are enough to start: a ground, an accent, and a second accent that is far from the first. If
their colours give only one bright one, make the second a light relative of the ground (lilac, for a plum ground).

| Where | What to set |
| --- | --- |
| `skin.palette` | `bg1`, `bg2` (the ground), `line`, `accent`, `accent2`, `text`, `ui` |
| `skin.materials` | a colour for each of `wall`, `cabinet`, `plastic`, `rubber`, `sling`, `flipper`, `flipperRubber`, `bumperBody`, `bumperCap`, `bumperRing`, `target`, `dropTarget`, `ramp`, `post` |
| `skin.finishes` | what a material is made of: `wood` `planks` `brushed` `chrome` `plastic` `rubber` `cast` `hammered` `tread` `knurl` `ribbed` `quilt` `stone` `brick` `shingle` `crater` `ice` `fur` `bark` `leather` |
| `skin.emblem` | moulded into bumper caps, flippers and the apron: `star` `compass` `sun` `bolt` `anchor` `moon` `skull` `carrot` `rocket` `atom` `heart` `crown` `gear` `flake` `flame` |
| `skin.lighting` | the room's light: `background`, `ambient`, `key`, and `lights` in the accent colours over the table, each `{ "color": "#7de8ff", "intensity": 30, "pos": [26, 30, 16], "distance": 60 }` with `pos` as x, y and height |
| `skin.backbox` | `bg`, `fg`, `frame`, `font`, and the display's `color` |
| `table.json` | every lamp has a `color` of its own, and `flashers` too |
| `art/` | the art carries most of the colour: paint it last, with the same palette |

By era, as a starting point:

- **Bells and reels**: wooden walls and cabinet (`wood`, `planks`), cream plastics, red rubber; flat paint in few
  colours with dark outlines, sunbursts and stars; a slab or a circus serif (`Rockwell, "Roboto Slab", Georgia, serif`).
- **Glowing segments**: a dark ground with two loud colours; bold shapes, stripes and chevrons; `Impact` or
  `Futura, "Century Gothic", "Trebuchet MS", sans-serif`; chrome and `brushed` metal.
- **Dot matrix**: a painted scene over the whole playfield, saturated, with one toy as its centre; the display in
  amber or in the accent colour.
- **A games console**: flat, bright, big shapes; `"Arial Rounded MT Bold", "Trebuchet MS", sans-serif`.

Fonts are the names of fonts that are on people's computers, with fallbacks: a machine cannot bring a font file. Keep
text light on dark or dark on light, and look at the picture after recolouring: a label that cannot be read from the
player's view is not there.

## Mechanics

Offer mechanics as things that happen to the ball, in the theme's words, and keep the list to what the era allows.
Then give the table a shape:

- **One thing to remember.** The toy or the shot people will describe to a friend. It gets the middle of the table,
  the best lamp and a chapter of its own.
- **Three to five shots for each flipper**, spread over the width, each with a name and a lamp. Two shots that need
  the same aim are one shot.
- **Something for a ball that is not aimed**: bumpers, a spinner, slingshots. A beginner's ball should still score.
- **A way to start the story that a beginner makes by accident now and then**: a wide hole, a captive ball, a bank of
  targets. If only an expert can start a chapter, most players never see one.

The parts with one line each are in the README's two tables ("Many more kinds of parts" and "Parts that nobody can
build"). Before you promise one, read the top of its file in `src/core/elements/` and look at it:

```bash
npm run shoot -- bench --part discs --out workshop/<id>/discs.png
```

## Which machine to open

| For | Open | Why |
| --- | --- | --- |
| a table without ramps, bells, five balls | `county-fair` | reels, a shooting gallery, a wheel of numbers, a waltz |
| an old look with later parts | `rocket-diner` | reels with a ramp, a magnet, a turntable and multiball |
| pins, cups and chance | `lucky-tulip` | nails, tulips, a bowl, reels in the playfield |
| three flippers, a scoop with a tunnel, a magnet | `beacon-point`, and `hollow-manor` (its mirror image) | segments on one, dots on the other |
| a fast table with crossing ramps and a lock | `night-train` | diverters, a lock in plain sight |
| a table for children | `moon-bunnies`, `penguin-pond` | gentle numbers, pop-up targets, a long ball save in a plugin |
| a toy with a will of its own | `caldera`, `clockwork-city` | a cannon and a bowl; gears and a pendulum |
| what cannot be built | `gravitys-day-off`, `dragons-anvil`, `prism-palace`, `runaway-orrery`, `under-the-quilt`, `ghost-pepper` | each is built around one impossible part |

`npm run new -- <id> "<Name>" "<Credit>" --from <machine>` starts from a copy of one of them; its makers stay in the
credits. The starter itself is the plainest, and this is where things are on it:

- **Left side:** the ramp's mouth, with a bank of three drop targets on the wall below it. The ramp goes over the top of
  the table and comes home on a wire rail on the right.
- **Middle:** a captive ball, which starts a chapter.
- **Right side:** a spinner lane, with two standups on the wall below it.
- **Top:** three bumpers, and three lanes above them.

The flippers shoot across: the left one reaches further right, the right one further left.
