![PINBALL](.github/banner.png)

# Pinball

An arcade of 3D pinball machines that runs in the browser (Three.js + a custom physics engine + synthesised sound).
You walk along a row of cabinets, step up to one and play it. Every machine is **one zip file**: table layout,
a small physics config, art, rules (shots and a story told in chapters) and its own plugins.

**Play it: [cartercole.net/pinball/app](https://cartercole.net/pinball/app)**

**Make a machine and send it in**: [CONTRIBUTING.md](CONTRIBUTING.md) takes you from a copy of a working table to a
pull request. The machines are free to share, change and sell with credit; the game that runs them is free to play,
embed and change, but not to sell ([Licence](#licence)).

```bash
npm install
npm run dev          # http://localhost:5173  (the arcade room; ?machine=<id> goes straight to a table)
npm run new -- my-machine "My Machine" "Your Name"   # start a machine from a working one
npm run verify       # headless checks: engine, rules, every part, every machine and its story, the zip format
npm run playtest     # bots play whole games: how long a ball lasts, where it drains, which shots they make
npm run shoot        # pictures of a machine from the game itself, or its in-browser checks (needs Chrome)
npm run plan         # the outline and name of every part, and the shots, drawn over a machine's playfield art
npm run scan         # look for anything hostile in machines/, a zip, or a pull request (see below)
npm run pack         # machines/<id>/ -> packed/<id>.pinball.zip
npm run machines     # regenerate the bundled machines' data and art from tools/make-machines.mjs
npm run build        # static site in dist/ (machines are zipped into dist/machines/)
```

## The arcade

Open the page and you are standing in the arcade. `←` `→` `↑` `↓` (or WASD, or click a cabinet) to walk; step up to
a machine and its card appears; `Enter` plays it. Each cabinet shows that machine's own playfield art and a live
scoreboard with its high scores. The stand at the end of the row takes a `.pinball.zip` (pick a file or drop it on
the page) and adds it to the row; it is kept in the browser (IndexedDB).

| Machine | For | What is on it |
| --- | --- | --- |
| **Silver Ball** | the house table | three bumpers, ramp, a saucer that locks balls for multiball, a drop-target bank, four skins |
| **Beacon Point** | grown-ups, moody | three flippers, ramp that hands over to a wire rail, cave scoop with a tunnel, kraken magnet, 5 chapters + storm finale, amber 14-segment display |
| **Hollow Manor** | scary | Beacon's layout mirrored, a ghost you can hit, poltergeist magnet, crypt tunnel, dot-matrix display |
| **Moon Bunnies** | kids | gentle slope, five balls, long ball save, four big bumpers, rabbit hole that pops you out at the top, blue LED display |
| **Rocket Diner** | fun, fast | jukebox saucer, burger to bash, mixer magnet, wire-rail ramp, score reels |

## A machine is a zip

```
beacon-point.pinball.zip
├── machine.json     name, id, description, its authors and licence, which plugins to load, which built-in plugins to switch off
├── physics.json     the feel: only the numbers that differ from the defaults
├── table.json       where everything is
├── skin.json        colours, materials, lighting, scoreboard type, sound style
├── rules.json       shots, and the story: chapters with goals, timers, light and magnet cues
├── art/             playfield.svg, backglass.svg, chapters/*.svg   (svg, png, jpg or webp)
├── plugins/         *.js ES modules, same API as the built-in plugins
└── sounds/          optional recordings that replace synthesised voices (machine.json "sounds": { "bumper": "sounds/pop.wav" })
```

Bundled machines live unpacked in `machines/<id>/`; the dev server zips them on request and the game always loads
the zip, so what you edit is what ships. `npm run pack beacon-point` writes the zip to hand to someone else.
A zip can contain plugin code that runs in the page, so only add machines from people you trust.

### Hosting it on a site

```bash
VITE_HOSTED=1 npx vite build --outDir <folder>
```

leaves out "add a machine" and "add a plugin", because their code would run with whatever access the site's
own pages have. Use it on any site that has sign-ins or an admin page.

### Scanning a contributed machine

```bash
npm run scan -- --pr 12             # pull request 12, from your own up-to-date main, before you merge it
npm run scan -- some.pinball.zip    # a zip somebody sent you
npm run scan                        # everything in machines/
```

Nothing in the machine is run. Plugin code is parsed and held to an allowlist: no page, network or saved
data, no turning text into code, no imports, no property names worked out at run time (write `list[+i]` for
an index, use a `Map` for a lookup), no `var`, no obvious endless loops, no minified source. Pictures must
be what their name says, SVGs may not contain scripts or outside links, JSON may not contain web addresses,
`__proto__` or absurd numbers, and links or unexpected files are refused. Changes outside `machines/` are
listed separately because the scan cannot judge them.

`.github/workflows/scan.yml` runs the same scan on every pull request. A pull request can edit that file, so
trust the run from your own copy. The scan is a tripwire, not a sandbox: it catches known tricks, and a merged
plugin has the run of the page, so read plugin code too (the bundled ones are 23 to 45 lines).

**`physics.json`** is merged over `src/core/physics-config.js`. Everything is optional:

```json
{
  "tiltDeg": 6.8,
  "flipper": { "upSpeed": 37 },
  "bumper": { "kick": 245 },
  "nudge": { "strength": 26, "gap": 2.6, "calm": 2.5, "warnings": 1 },
  "magnet": { "strength": 2900, "hold": 1.3, "fling": 190 }
}
```

`nudge` is how hard a bump shoves the ball, and how the tilt bob takes it: every bump makes it swing wider by one, it
calms down over `calm` seconds, and beyond `gap` it touches its ring. That gives `warnings` DANGER warnings, then a tilt.
Two quick bumps are fine on Beacon Point, five on Moon Bunnies.

**`table.json`** lists parts in centimetres, origin bottom-left, y up the table. Any key ending in `Deg` is degrees.

| Part | Example |
| --- | --- |
| walls | `{ "id": "railL", "mat": "metal", "style": "wire", "pts": [[3,38],[3,22.5],[14.8,13.1]] }` (`{ "arc": [cx,cy,r,a0,a1,n] }` inside `pts` draws an arc; `style: "wire"` renders a metal rail) |
| flippers | `{ "id": "flipU", "x": 1.6, "y": 60, "len": 6.6, "restDeg": -29.8, "upDeg": 29.8, "dir": 1, "key": "left", "power": 0.92 }` (any number; `key` says which button) |
| ramps | `{ "id": "ramp", "entry": { "x": 36.8, "y": 56.5, "r": 2, "minSpeed": 30 }, "path": [[x,y,height], ...], "styles": [[0,"ramp"],[5,"wire"]], "exit": { "maxSpeed": 85 } }` |
| tunnels | a ramp with `"kind": "tunnel"`, negative heights and a `"speed"`; `"exit": { "pop": true }` lifts the ball back up through the playfield |
| holes | `{ "id": "scoop", "x": 42.25, "y": 62, "r": 2.3, "to": "tunnel" }` (without `to` it kicks the ball back out) |
| magnets | `{ "id": "magnet", "x": 26, "y": 49, "r": 9, "core": 1.5 }` (off until a rule or plugin switches it on) |
| toys | `{ "id": "ghost", "x": 28.5, "y": 74.5, "r": 1.7, "points": 1500, "parts": [{ "shape": "sphere", "size": [1.7,1.6,2.3], "at": [0,0,3.6], "color": "#eafff2" }] }` (with `r` it can be hit) |
| also | posts, bumpers, slings, standups, drops, rollovers (`w`: width of the lane they cover), spinners, kickers (saucers), gates, lamps, flashers, labels |

A ball on a ramp, rail or tunnel is simulated along the path with real gravity from its height profile, so a weak
shot runs out of speed and rolls back out of the mouth. Loose balls do not collide with the ramp itself, so keep them away
from its low parts: end it 3.2 cm or more above the playfield (the ball falls the rest), and close the back and the side of a
low mouth with a wall that leads balls around it. `npm run verify` counts the balls that roll through.

Fifteen more kinds of parts have a list of their own in `table.json`. Each is one file in `src/core/elements/`, which begins
with all its options and events, one model in `src/render/elements/` and one check:

| Part | Example | What it does |
| --- | --- | --- |
| `discs` | `{ "id": "disc", "x": 26, "y": 60, "r": 7, "speed": 26 }` | a turntable in the playfield: carries slow balls round and flings them off |
| `captives` | `{ "id": "cap", "x": 40, "y": 70, "angleDeg": 90, "len": 7 }` | a captive ball: knock it up its track, all the way for the target |
| `varis` | `{ "id": "vari", "x": 12, "y": 70, "notches": [200, 500, 1000, 2500] }` | a sprung target that pays by how far you push it |
| `rotos` | `{ "id": "wheel", "x": 26, "y": 88, "faces": [100, 500, 200, 1000] }` | a wheel of numbers: a hit pays the one that shows, and spins it |
| `popups` | `{ "id": "post", "x": 26, "y": 8, "kind": "post" }` | a post or a target that comes up when the rules ask for it |
| `gallery` | `{ "id": "ducks", "a": [14, 80], "b": [40, 80], "count": 4, "figure": "duck" }` | a shooting gallery: figures travel along a slot and fall over |
| `movers` | `{ "id": "bob", "x": 26, "y": 90, "len": 12, "swingDeg": 40, "secs": 3 }` | something that swings like a pendulum or goes to and fro along a path |
| `kickbacks` | `{ "id": "kickL", "x": 3.2, "y": 12 }` | a coil in an outlane that shoots the ball back, while it is lit |
| `magnasaves` | `{ "id": "saveR", "x": 45, "y": 24, "r": 8 }` | a magnet the player switches on with the launch button to save a ball |
| `cannons` | `{ "id": "gun", "x": 26, "y": 60, "fromDeg": 55, "toDeg": 125 }` | takes the ball, swings, and fires it when the player says so |
| `locks` | `{ "id": "lock", "x": 40, "y": 84, "path": [[44, 78], [44, 68]], "size": 3 }` | keeps balls in plain sight until the rules let them all go |
| `diverters` | `{ "id": "flap", "x": 30, "y": 86, "a0Deg": 60, "a1Deg": 120 }` | a flap that sends the ball one way or the other, also at a fork of a ramp |
| `jumps` | `{ "id": "jump", "x": 26, "y": 50, "h": 2.2, "basket": { "x": 26, "y": 82 } }` | a ski jump, with a basket to land in |
| `bowls` | `{ "id": "bowl", "x": 26, "y": 80, "r": 8, "depth": 4, "to": "tunnel" }` | a dish the ball circles in until it drops through the hole |
| `zones` | `{ "id": "ice", "kind": "ice", "x": 26, "y": 60, "r": 9 }` | ice, mud, a conveyor belt, wind, or a hill |

Any part may have numbers of its own that differ from the defaults, and `physics.json` can set them for all of a kind
(`"discs": { "grip": 0.6 }`). `{ "part": "disc", "on": false }` in the rules switches one.

**Parts that nobody can build.** Eight more kinds, made the same way, are for tables that need not obey the laws of nature:

| Part | Example | What it does |
| --- | --- | --- |
| `portals` | `{ "id": "doorL", "x": 4, "y": 60, "r": 3, "faceDeg": -90, "to": "doorR" }` | two rings that are one hole: a ball leaves the other as fast as it came. `to` may be a list that takes turns |
| `morphs` | `{ "id": "gate", "x": 26, "y": 60, "w": 6, "size": 1.5, "of": "rubber", "sec": 8 }` | a gate that makes the ball bigger, smaller, or of something else |
| `wells` | `{ "id": "planet", "x": 26, "y": 70, "r": 16, "force": 6000 }` | a planet that bends shots and holds slow balls in orbit; below 0 it pushes them away |
| `lasers` | `{ "id": "beam", "x": 2, "y": 70, "angleDeg": 0, "aims": [{ "id": "ruby", "x": 40, "y": 82 }] }` | a beam that balls and walls of mat `mirror` throw back; crystals pay when it finds them |
| `fires` | `{ "id": "forge", "x": 26, "y": 50, "hot": 0.35, "burn": 10 }` | a flame that heats balls until they glow, and then burn |
| `clocks` | `{ "id": "clock", "x": 26, "y": 42, "back": 2.5 }` | while it is lit, a lost ball goes back in time to where it was still in play |
| `lurkers` | `{ "id": "lump", "x": 26, "y": 60, "roam": 14, "r": 7, "h": 1.3 }` | something that crawls about under the floor, and lifts and pushes whatever rolls there |
| `shields` | `{ "id": "field", "a": [8, 4], "b": [44, 4], "floor": true }` | a force field; with `floor` it closes the drain by itself while gravity is upside down |

Cues in the rules bend the rest, for a while: `{ "ball": { "size": 0.55, "of": "bubble" } }` (0.5 to 2.2 times as big, made of `steel`,
`star`, `gold`, `rubber`, `glass`, `ice`, `bubble` or `molten`, each with a weight, bounce and grip of its own in
`physics-config.js`), `{ "gravity": { "pull": -1, "turn": 30, "weight": 0.3 }, "sec": 1 }`, `{ "slow": 0.4, "sec": 2 }`,
`{ "quake": 1, "sec": 2 }`, `{ "room": { "color": "#ff5a2a", "sweep": 1 } }` for the light around the machine, and
`{ "smoke": 1, "at": "forge" }`. Flippers with `"over": true` hang from the upper end, for when everything falls that way, and
ramps with `"float": true` carry a ball anywhere, also out of the machine and back. Everything is as usual again with the next
ball, after a tilt, and when a plugin or a chapter puts it right (`{ "gravity": null }`).

A toy's `parts` (which sway or spin) and `base` (which stand still) are simple pieces: `box`, `cyl`, `cone`, `sphere`, `torus`,
`turned`, `plate`, `rod`, `spring` and `rock`, with rounded edges, grooves, a finish such as stone or brass, and emblems or
letters raised on them or cut into them. The top of `src/render/parts/toys.js` lists it all.

**`rules.json`** names the shots, then tells the story with them:

```json
{
  "shots": {
    "ramp":  { "on": "ramp", "id": "ramp", "phase": "exit", "lamp": "shotRamp", "name": "CLIMB THE STAIRS" },
    "scoop": { "on": "hole", "id": "scoop", "lamp": "shotScoop", "name": "THE CAVE" },
    "grab":  { "on": "magnet", "phase": "grab" }
  },
  "story": {
    "start": "scoop",
    "qualify": { "shot": "bank", "count": 1, "say": "THE CAVE IS LIT" },
    "chapters": [{
      "id": "kraken", "name": "THE KRAKEN", "lamp": "ch4", "image": "art/chapters/kraken.svg",
      "intro": ["SOMETHING HAS THE BALL", "BREAK FREE"], "time": 50, "award": 75000,
      "goals": [{ "shot": "grab", "count": 2, "say": "FEED THE KRAKEN" }, { "shot": "ramp", "count": 1, "say": "ESCAPE UP THE STAIRS" }],
      "onStart": [{ "magnet": "magnet", "on": true }, { "gi": 0.35, "color": "#1fd6b8" }],
      "onShot": { "grab": [{ "shake": 1.2 }, { "flash": "slings", "dur": 0.8 }] }
    }],
    "finale": { "name": "THE GREAT STORM", "multiball": 3, "jackpot": { "shots": ["ramp", "scoop"], "value": 25000, "step": 5000 } }
  }
}
```

The start shot begins the lit chapter; its goals light their shot lamps, the clock runs on the scoreboard with the
chapter's picture, and cues (`say`, `score`, `magnet`, `part`, `gi` dimming and tint, `flash`, `show` lamp sweeps, `sound`,
`shake`, `ballSave`, `multiball`, `extraBall`) fire on start, on each shot, on a timer, on completion or failure. Chapter
lamps pulse while running, stay lit when done. `start` and `qualify.shot` may be lists of shots. Which chapter is lit moves on
with every hit on a slingshot, and every game begins with another one, so nobody has to finish the first to see the rest.
Lose the ball, and the chapter goes on with your next one. Once all chapters are played, the start shot begins the finale;
each chapter you finished makes its jackpots 20% bigger. A shot that has paid a jackpot goes dark until another one pays, so a
finale is played all over the table.

`"howTo"` is four short lines for the card on the apron, and `"game"` sets the frame:
`{ "balls": 3, "extraBalls": 3, "replay": 450000, "laneChange": true, "skill": { "top1": 5000, "top2": 25000 } }` is balls in a
game, extra balls a player can win, the score that wins one, whether the flipper buttons move the lit top lanes, and what the
skill shot pays for each of them.

**Scoreboards** are chosen in `skin.json`: `"backbox": { "art": "art/backglass.svg", "display": { "type": "alpha", "color": "#ff9a2e" } }`
with `alpha` (14-segment), `led` (7-segment), `dmd` (dot matrix, shows chapter pictures as dots), `reels` or `plain`.
Each machine keeps its own five-row high-score table; a qualifying score asks for initials (flippers change the
letter, launch sets it).

**Art** is whatever files you put in `art/`. The bundled machines' art is drawn by small scripts in `tools/art/`
(`lib.mjs` is the drawing kit, one painter per machine), but a painted PNG works the same.

## Play

| Key | Action |
| --- | --- |
| `Enter` / `Space` | start |
| `Z` `←` / `/` `→` | left / right flipper (touch: left/right half of the screen) |
| `Space` `↓` | hold to pull the plunger, release to launch (a soft pull falls back; a full pull goes round the top) |
| `A` `D` `W` | bump the table left / right / up (too much = DANGER, then TILT; each machine has its own tolerance) |
| `C` | cycle camera (player, top, low, ball, chase, follow, cinema) |
| `B` | ball camera: down on the playfield just behind the ball. Harder, and it looks great |
| `F` | follow camera: rides behind the ball and turns to face the way it is heading |
| Drag the table, `Q` / `E` | turn the camera around the table (dragging up and down tilts it) |
| Mouse wheel, trackpad pinch, `-` / `=` | zoom out / in |
| `0` | put the camera back. Your angle works in every camera mode and is remembered; picking another camera resets it |
| `M` / `Tab` | mute / Customize drawer (machine list, back to the arcade, plugins, graphics) |

Lose a ball and the last moments replay in slow motion from a camera down at the drain (any flipper skips it;
switch it off under Animations → Drain replay).

Rendering is PBR: glossy clear-coated playfield, and procedurally generated (tileable, no image files) albedo,
normal and roughness maps for wood grain, brushed metal, rubber and plastic (`src/render/pbr.js`, per-skin
overrides via `skin.finishes`, `render: { pbr: false }` to opt out like the 8-bit skin). One tile is 10 cm of the real thing,
so a screw and a side rail are made of the same metal. Detail comes in three layers (`src/render/detail.js`): edges are rounded
in the geometry; screws' slots, seams, emblems and lettering are painted as heights, from which a normal, a colour and a
roughness map are made; and where it is big enough to see from the side (rock, carved wood, embossing) the same heights move
the surface itself. Drawer: PBR on/off, glass shine on/off, texture detail 512-2048.
White and polished parts are held just under clipping, and a skin's `bloom.strength` is halved, so lights glow without
washing out the art.
Sound starts **off**; toggle it in the drawer or with M (remembered).

The ball is polished steel: it reflects the actual table through a live cube camera that follows it (plus
studio softboxes only the reflection sees), with micro-scratches so you can see it spin.

Silver Ball: three pop bumpers, slingshots, a drop-target bank (lights LOCK), a saucer (lock, or a mystery award), a spinner
lane (an inlane lights it for nine seconds), a ramp, three top lanes (bonus multiplier), standups, in and out lanes, a skill
shot. The first lock is lit from the start, and two locked balls start multiball.

## How the physics works (`src/core/physics.js`)

* A steel ball (27 mm) rolls on a plane tilted 7°; rolling gives a down-slope acceleration of
  5/7·g·sin(tilt) ≈ 85 cm/s². Fixed 1/600 s sub-steps; speed is capped so the ball can't tunnel.
* The ball spins about all three axes. A hard shot leaves the flipper sliding and gives up two sevenths of its speed until
  it rolls; a ball that hits another one stops, then its own spin carries it on. A rolling ball climbs what it hits, so hard
  hits on rubber make it hop, and in the air it passes over targets and posts, up to the glass.
* Impulse contacts with per-material restitution that fades with impact speed (hard hits are deader) and
  Coulomb friction on the *contact point velocity*, which includes the ball's real spin: glancing hits spin
  the ball up, a spinning ball kicks off walls and rubbers sideways, and rolling contact doesn't grip.
  Slow hits are inelastic so the ball settles instead of jittering.
* Flippers are tapered capsules driven by a coil (finite acceleration, 20 to 45 ms for the stroke). Ball and bat share the
  impulse by their masses, so a heavy hit slows the bat, and a ball that lies on it is pushed, not struck: the later you flip,
  the further out the shot goes.
* Mechanical parts: a hinged swing gate on a spring at the top of the plunger lane (opens for the shot, blocks
  a return), a kickout saucer where the ball sinks into the hole and a solenoid piston fires it, targets that
  rock on their springs, drop targets that knock down and pop back up, and sling blades that are driven in.
* Bumpers and slings add a kick impulse, no two quite alike; the plunger is a kinematic surface; a ramp carries the ball along
  its path, where balls queue and knock together; the saucer draws a slow ball in and holds it.
* A bump shoves the whole cabinet, which springs back and drags the ball along, and swings the tilt bob.
* The same seed plays the same game, which is how the bots of `npm run playtest` compare two versions of a table.

## How the sound works (`src/core/audio.js`)

No samples. Every voice is a small Web Audio synth (`(a, p) => ...`). Impact loudness, brightness and
material (wood thud, metal ping, rubber thump, plastic tick) come from the impact speed the physics reports;
rolling is band-passed noise whose level and pitch follow ball speed (and gets a metallic ring on the ramp);
flippers are a solenoid punch + coil buzz; the plunger ratchets and "boings". The skin chooses the chime
style (electro-mechanical bells, synth plucks, chip squares), scale, root note, brightness and reverb.

## Skins

Put a file in `src/skins/` that default-exports a skin and it appears in the Customize drawer
(files starting with `_` are ignored). A skin owns *everything* visual and aural:

```js
export default {
  id: 'mine', name: 'Mine', description: '…',
  palette: { bg1, bg2, line, accent, accent2, text, ui },
  playfield: { pattern: 'grid'|'stars'|'rays'|'checker'|'waves'|'circuit'|'plain', font, glow,
               paint(ctx, h, layout, palette) {} },          // optional: paint your own art
  materials: { wall, rail, plastic, rubber, post, bumperBody, bumperCap, bumperRing, flipper,
               flipperRubber, sling, target, dropTarget, cabinet, ramp, ball, plunger },
  lighting: { background: [top, bottom], exposure, env, ambient, key, lights: [], bloom: {strength,radius,threshold} },
  render: { pixelScale: 0.4, bloom: false, shadows: false },  // optional
  backbox: { title, bg, fg, font, frame },
  sound: { style: 'em'|'synth'|'chip', root: 60, scale: 'major'|'minor'|'pent', bright, reverb, bumperPitch,
           voices: { bumper: (a, p) => {} } },                // override any voice
  decorate({ THREE, world, view }) {},                        // optional extra 3D scenery
};
```

Four are included: Arcade Classic, Neon Synthwave, Deep Space, 8-Bit Pixel.

## Plugins

Put a file in `src/plugins/` that default-exports a plugin and it is loaded automatically, listed in the
drawer with an on/off switch and generated settings controls (see `src/plugins/_template.js`). You can also
load one at runtime from a URL or a local `.js` file in the drawer. Everything registered through `api` is
removed when the plugin is switched off.

```js
export default {
  id, name, kind: 'feature' | 'animation', description, default: true,
  settings: [{ key, label, type: 'range'|'bool'|'select', min, max, step, default, options }],
  setup(api) { /* … */ return () => { /* extra teardown */ }; },
};
```

`api` highlights: `on(event, fn)`, `onFrame(fn)`, `after(sec, fn)`, `state` (shared game state),
`score.add / score.bonus`, `hud.message`, `lamps.set / blink / pulse / flash`, `audio.define / play`,
`fx.burst / ring / popup / shake / flash`, `addObject(three.js object)` + `pos(x, y, z)`,
`ball.spawn / serve / remove`, `table.addForce(fn)` (magnets, wind…), `camera.addMode(name, fn)`,
`store` (persistent), `settings` (live values), `part(id).on / off` (any part of the table), `own(() => ({ … }))` (what the
plugin remembers for the player at the table; in a game for several each has their own), `THREE`. `ball.serve(n)` sends n more
balls to the plunger, where the machine shoots them out one by one, and `ball.extra()` gives an extra ball.

Events: `bumper sling standup drop rollover spinner kicker eject ramp hole tunnel magnet bash drain flipper plunger impact
nudge bob` and those of the new parts (from physics), `chapter jackpot` (from the story) and `score score:before before:drain
ball:ready ball:launch ball:saved ball:lost ball:end bonus extra replay match player player:joined game:start game:over
bank:complete lanes:complete tilt:warning tilt search frame` (from the game; the top of `src/core/game.js` says what each
carries). Handlers on `before:drain` and `score:before` may modify the event (`ev.saved = true`, `ev.points *= 2`).

Included **special features**: Ball Save, Multiball (two or three locked balls, jackpots on the ramp), Bonus Multiplier,
Mystery Awards, Skill Shot, Combos (two big shots within five seconds, and every further one pays more), Lit Spinner. Included
**animations**: Impact Sparks, Shockwave Ripples, Table Shake, Lamp Light Show, Score Popups, Ball Trail, Drain Replay.

## The house table's layout

`src/table/layout.js` is plain data (walls, posts, bumpers, slings, flippers, targets, ramps, lamps, labels).
Change it and both the physics and the 3D model follow.

## Verification

* `npm run verify`: headless, in parts that run side by side (`npm run verify -- engine rules machine:beacon-point` picks some).
  **engine**: acceleration against theory, bounce, spin, hops, flipper stroke and aim, plunger, gate, two balls everywhere.
  **rules**: turns for several players, ball save, multiball, tilt, bonus, extra balls, the match, high scores, plugins that
  come and go. **elements**: each of the new parts on a bench. **detail**: the geometry and the height maps. For every
  **machine**: each ramp carries a hard shot to its end and rolls a soft one back, each hole and its tunnel, each magnet, toy
  and extra flipper works, 30 balls play it (nothing escapes, sticks or rolls through a ramp), the whole story is played
  through (every chapter starts, completes and lights its lamp, the finale pays jackpots and ends, an unfinished chapter times
  out), and its plugins can be switched off in mid-game. Last, each machine is zipped, unzipped byte for byte and loaded, and
  the scanner is tried on hostile examples.
* `npm run playtest`: bots of any skill play whole games with the rules on. It says how long a ball lasts, where balls drain,
  which shots are made, how each chapter fares and which parts are never hit, and marks what is out of range. `--try "<js>"`
  plays the table a second time with a change made in memory, to compare.
* `npm run shoot -- beacon-point --at 26,49,30`: a picture from the real game, from any distance and side;
  `npm run shoot -- beacon-point --verify` runs the in-browser checks below without anybody at the screen.
* With the dev server running, open a machine (`?machine=beacon-point`) and run `await __pinball.verify()` in the
  console: drives the real game with real key events (launch, bumpers, ramps, holes, magnets, every flipper, ball
  save, drain, drain replay and skipping it, ball camera, turning and zooming the camera, follow camera, glass switch, bump and tilt, skins, plugin unload/reload, story start,
  scoreboard pixels, initials entry and the saved high-score table, and renders every sound voice offline to check
  it is audible). `__pinball.advance(seconds)` steps the simulation deterministically; in the arcade,
  `__arcade.walkTo(id)`, `__arcade.advance(s)` and `__arcade.selected` do the same for the room.

## Embedding it

`npm run build` writes a folder of static files (`dist/`) that works from any path on any web server. Put it on your
site, or show one table in a page:

```html
<iframe src="/pinball/index.html?machine=beacon-point" width="800" height="900" title="Beacon Point pinball"></iframe>
```

Or embed the live copy, with no files of your own:

```html
<iframe src="https://cartercole.net/pinball/app?machine=beacon-point" width="800" height="900" title="Beacon Point pinball"></iframe>
```

That is allowed for anyone, businesses included, as long as playing is free and the credits stay visible.

## Licence

| | Machines (`machines/`, and their zips) | The game (everything else) |
| --- | --- | --- |
| Licence | [CC BY 4.0](machines/LICENSE.txt) | [PolyForm Noncommercial 1.0.0](LICENSE.txt), plus permission to embed it and to make machines with it |
| Play, copy, change, share | yes | yes, for noncommercial purposes |
| Put it on a website to play free | yes | yes, anyone, unmodified and with its credits |
| Sell | yes, with credit | no: only Carter Cole |
| Credit | the names in `machine.json` stay, yours is added | the credit line and the licence link stay |

A machine you make is yours: you can sell it, here or anywhere else. The buyer plays it in their own free copy of the
game. The table above is a summary; the licence files are what counts. For a commercial licence to the game, write to
carter@cartercole.com.

Pinball and its machines so far are by Carter Cole. three.js is under the MIT License ([THIRD-PARTY.txt](THIRD-PARTY.txt)).
