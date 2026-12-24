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
npm run verify       # headless checks: engine, every machine's features and story, the zip format, a playtest
npm run heatmap      # just the playtest: a bot plays every machine and draws where the ball goes (heatmaps/)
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
| **Silver Ball** | the house table | three bumpers, ramp, saucer multiball, four skins |
| **Beacon Point** | grown-ups, moody | three flippers, ramp that hands over to a wire rail, cave scoop with a tunnel, kraken magnet, 5 chapters + storm finale, amber 14-segment display |
| **Hollow Manor** | scary | Beacon's layout mirrored, a ghost you can hit, poltergeist magnet, crypt tunnel, dot-matrix display |
| **Moon Bunnies** | kids | gentle slope, five balls, long ball save, four big bumpers, rabbit hole that pops you out at the top, blue LED display |
| **Rocket Diner** | fun, fast | jukebox saucer, burger to bash, mixer magnet, wire-rail ramp, score reels |
| **Mood Swings** | emoji | the table is a face: eyes that follow the ball, five teeth to knock out, a mouth that swallows the ball and a poop it comes out by; it changes mood with each chapter, and the balls are emoji too |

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
  "nudge": { "strength": 26, "limit": 3, "window": 4, "warnings": 1 },
  "magnet": { "strength": 2900, "hold": 1.3, "fling": 190 }
}
```

`nudge` is how hard a bump shoves the ball, and how many bumps inside `window` seconds tilt the machine (after
`warnings` DANGER warnings). Moon Bunnies allows six; Beacon Point three.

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
| also | posts, bumpers, slings, standups, drops, rollovers, spinners, kickers (saucers), gates, lamps, flashers, labels |

A ball on a ramp, rail or tunnel is simulated along the path with real gravity from its height profile, so a weak
shot runs out of speed and rolls back out of the mouth.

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

The start shot begins the next chapter; its goals light their shot lamps, the clock runs on the scoreboard with the
chapter's picture, and cues (`say`, `score`, `magnet`, `gi` dimming and tint, `flash`, `show` lamp sweeps, `sound`,
`shake`, `ballSave`, `multiball`) fire on start, on each shot, on a timer, on completion or failure. Chapter lamps
pulse while running, stay lit when done. After the last chapter the start shot begins the finale.

**Scoreboards** are chosen in `skin.json`: `"backbox": { "art": "art/backglass.svg", "display": { "type": "alpha", "color": "#ff9a2e" } }`
with `alpha` (14-segment), `led` (7-segment), `dmd` (dot matrix, shows chapter pictures as dots), `reels` or `plain`.
Each machine keeps its own five-row high-score table; a qualifying score asks for initials (flippers change the
letter, launch sets it).

**Balls** are polished steel unless the skin gives them faces: `"ball": { "color": "#ffc91f", "metalness": 0, "faces":
["art/balls/grin.svg", …] }` paints each picture on the front and back of a ball of that colour, so you see it roll.
Every new ball takes the next face, and `glow` (default 0.4) lights it from inside.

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
overrides via `skin.finishes`, `render: { pbr: false }` to opt out like the 8-bit skin). Geometry is high-poly
(64-96 segment bumpers/rims, 5-segment bevels, 160-segment arc). Drawer: PBR on/off, glass shine on/off, texture detail 512-2048.
White and polished parts are held just under clipping, and a skin's `bloom.strength` is halved, so lights glow without
washing out the art.
Sound starts **off**; toggle it in the drawer or with M (remembered).

A steel ball (every table's but Mood Swings') is polished: it reflects the actual table through a live cube camera that follows it (plus
studio softboxes only the reflection sees), with micro-scratches so you can see it spin.

Table: three pop bumpers, slingshots, drop-target bank (lights LOCK), saucer (lock / mystery award),
spinner lane, 3D ramp, three top lanes (bonus multiplier), standups, in/out lanes, skill shot.

## How the physics works (`src/core/physics.js`)

* A steel ball (27 mm) rolls on a plane tilted 7°; rolling gives a down-slope acceleration of
  5/7·g·sin(tilt) ≈ 85 cm/s². Fixed 1/600 s sub-steps; speed is capped so the ball can't tunnel.
* Impulse contacts with per-material restitution that fades with impact speed (hard hits are deader) and
  Coulomb friction on the *contact point velocity*, which includes the ball's real spin: glancing hits spin
  the ball up, a spinning ball kicks off walls and rubbers sideways, and rolling contact doesn't grip.
  Slow hits are inelastic so the ball settles instead of jittering.
* Flippers are tapered capsules driven by a coil (finite acceleration, ~10 ms to full swing); the contact
  uses the surface velocity of the swinging flipper, and hard hits push back on it, so timing and where the
  ball meets the flipper decide the shot.
* Mechanical parts: a hinged swing gate on a spring at the top of the plunger lane (opens for the shot, blocks
  a return), a kickout saucer where the ball sinks into the hole and a solenoid piston fires it, targets that
  rock on their springs, drop targets that knock down and pop back up, and sling blades that are driven in.
* Bumpers and slings add a kick impulse; the plunger is a kinematic surface; the ramp lifts the ball off
  the playfield for a timed ride; the saucer pulls a slow ball to its centre and holds it.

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
`store` (persistent), `settings` (live values), `THREE`.

Events: `bumper sling standup drop rollover spinner kicker eject ramp drain flipper plunger impact nudge tilt`
(from physics) and `score score:before before:drain ball:ready ball:launch ball:saved ball:lost ball:end
game:start game:over bank:complete lanes:complete frame` (from the game). Handlers on `before:drain` and
`score:before` may modify the event (`ev.saved = true`, `ev.points *= 2`).

Included **special features**: Ball Save, Multiball (lock three balls, jackpots on the ramp), Bonus
Multiplier, Mystery Awards, Skill Shot. Included **animations**: Impact Sparks, Shockwave Ripples, Table
Shake, Lamp Light Show, Score Popups, Ball Trail.

## The house table's layout

`src/table/layout.js` is plain data (walls, posts, bumpers, slings, flippers, targets, ramps, lamps, labels).
Change it and both the physics and the 3D model follow.

## Verification

* `npm run verify`: headless. Engine physics on the house table (acceleration vs theory, restitution, flipper
  shot, plunger power, gate), then for every machine in `machines/`: each ramp carries a hard shot to its end and
  rolls a soft one back, each hole swallows the ball and its tunnel returns it elsewhere, each magnet grabs, holds
  and throws, toys take hits, extra flippers answer their button, a 30-ball soak (nothing escapes or sticks), and
  the whole story is played through (every chapter starts, completes and lights its lamp, the finale pays jackpots
  and ends, an unfinished chapter times out). Each machine is zipped, unzipped byte-for-byte and loaded. Last comes
  the playtest below.
* `npm run heatmap`: a Monte Carlo playtest of every machine and the house table. A flipper bot plays 150 balls on
  each (up to 600 while something has not been reached) and it fails if a ball sticks or leaves the table, or if any
  target, lane, ramp, hole or magnet is never reached. It prints ball life, drains and hits per ball, and draws
  `heatmaps/<id>.svg`: time spent in each spot, over the machine's own playfield. Add `-- moon-bunnies` for one
  machine, `--balls=600` for more balls, `--grid` for the numbers. It is seeded, so a change in the result comes from a
  change in the table or the physics. The bot does not aim, so expect a person to make more ramps than it does; the
  story, plugins and ball save are not running, and magnets are off (rolling over one counts).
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
