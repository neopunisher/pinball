![PINBALL](.github/banner.png)

# Pinball

An arcade of 3D pinball machines that runs in the browser (Three.js + a custom physics engine + sound that follows it).
You walk along a row of cabinets, step up to one and play it. Every machine is **one zip file**: table layout,
a small physics config, art, rules (shots and a story told in chapters) and its own plugins.

**Play it: [cartercole.net/pinball/app](https://cartercole.net/pinball/app)**

**Make a machine and send it in**: [CONTRIBUTING.md](CONTRIBUTING.md) takes you from a copy of a working table to a
pull request, and in [Claude Code](https://claude.com/claude-code) `/make-a-machine` asks what you want and builds it.
The machines are free to share, change and sell with credit; the game that runs them is free to play, embed and
change, but not to sell ([Licence](#licence)).

```bash
npm install
npm run dev          # http://localhost:5173  (the arcade room; ?machine=<id> goes straight to a table)
npm run new -- my-machine "My Machine" "Your Name"   # a small table that works, to make your own from
npm run verify       # headless checks: engine, rules, every part, every machine and its story, the zip format
npm run playtest     # bots play whole games: how long a ball lasts, where it drains, which shots they make
npm run heatmap      # a picture of where the ball goes on every machine (heatmaps/)
npm run shoot        # pictures of a machine from the game itself, or its in-browser checks (needs Chrome)
npm run perf         # what a picture of a machine costs to draw on a phone (needs Chrome)
npm run meter        # how well every machine keeps up, by the game's own count of its pictures (needs Chrome)
npm run full         # full screen from the arcade to a table and out again, with real keys and a real mouse (needs Chrome)
npm run plan         # the outline and name of every part, and the shots, drawn over a machine's playfield art
npm run scan         # look for anything hostile in machines/, a zip, or a pull request (see below)
npm run pack         # machines/<id>/ -> packed/<id>.pinball.zip
npm run sounds       # make the engine's recorded sounds anew (needs ComfyUI and ffmpeg, see "How the sound works")
npm run machines     # regenerate the bundled machines' data and art from tools/make-machines.mjs
npm run build        # static site in dist/ (machines are zipped into dist/machines/)
```

## The arcade

Open the page and you are standing in the arcade, in front of the machine you played last. The machines stand in rows, one row
behind the other. The room opens empty: every machine falls from the ceiling into its place as soon as it is loaded, the nearest
first, and is switched on when it has landed, while a bar in the corner counts how many stand. You can walk about and play
while the others are still on their way. Whoever has asked their device for less motion finds them standing there.

The machine you choose is built in front of you. While it loads you see it in outline, in its own colour: the playfield
first, then walls, bumpers, flippers, ramps and the cabinet as each is made, with its name and a bar in the corner. When all
of it stands, its lights come on.

| | Keys | Mouse | Fingers | Gamepad |
| --- | --- | --- | --- | --- |
| Along the row, and on into the next | `←` `→`, `A` `D` or `Q` `E` | click a machine, or turn the wheel | swipe, or tap a machine | left stick or cross |
| To another row | `↑` `↓` or `W` `S` | ▲ ▼ on the right | swipe up or down | stick or cross, up and down |
| Play the machine you stand at | `Enter` or `Space` | Play, or click it again | Play, or tap it again | A or Start |
| Step back | `Esc` | click the room | tap the room | B |

At a table the arrows are the flippers, so there `Q` and `E` go straight to the machine before and after it. While a game is
on you are asked first.

Each cabinet shows that machine's own playfield art, a small copy of everything that stands on it, and a live scoreboard with
its high scores. Its card tells you what it is about, who made it, the best three scores and what is special on the table, such
as "2 planets" or "shooting gallery". The stand at the end of the last row takes a `.pinball.zip`, or a zip of a machine's
folder (pick a file or drop it on the page) and adds it to the arcade; it is kept in the browser (IndexedDB), and you can take
it out again. A zip that is damaged, no machine, made for a newer version or named like a machine that is already there is
turned away, and the card says what to do about it. If one machine is broken, the others still stand in their places.

| Machine | For | What is on it |
| --- | --- | --- |
| **Silver Ball** | the house table | three bumpers, ramp, a saucer that locks balls for multiball, a drop-target bank, a captive ball to ring, four skins |
| **Beacon Point** | grown-ups, moody | three flippers, ramp that hands over to a wire rail, cave scoop with a tunnel, kraken magnet, a buoy that comes up out of the sea, 5 chapters + storm finale, amber 14-segment display |
| **Hollow Manor** | scary | Beacon's layout mirrored, a ghost that wanders and can be hit, poltergeist magnet, crypt tunnel, dot-matrix display |
| **Moon Bunnies** | kids | gentle slope, five balls, long ball save, four big bumpers, carrots that pop up, rabbit hole that pops you out at the top, blue LED display |
| **Rocket Diner** | fun, fast | jukebox saucer, burger to bash, a mixer that spins the ball about, wire-rail ramp, score reels |
| **Mood Swings** | emoji | the table is a face: eyes that follow the ball, five teeth to knock out, a mouth that swallows the ball and a poop it comes out by; it changes mood with each chapter, and the balls are emoji too |
| **County Fair** | a dusk in 1964 | five balls, bells, score reels and an organ waltz, no ramps: ducks to shoot in front of a turning carousel, a high striker, a wheel of fortune, ring tosses and moles that pop up |
| **Night Train** | a film-noir heist | two ramps that cross above a locomotive; knock out the couplings, and the points turn before your eyes and send the next ball into a mail car that keeps three of them |
| **Clockwork City** | brass and steam | three gears in the floor that turn against each other, a pendulum across the street, and a tower whose hands show the time you have left, until it strikes thirteen |
| **Caldera** | nerves | a crater the ball circles in, a lava tube, and a cannon that shoots it straight back up. Every hit raises the pressure: let it off for points, before she blows and floods the road |
| **Penguin Pond** | small children, tired grown-ups | five balls, slippery ice, a ski jump over a row of chicks into a fishing hole, an igloo, a snowman that grows, and a penguin whose family does too |
| **Lucky Tulip** | half pachinko | brass nails, three tulips that open one another, a bowl with three holes, a Ferris wheel, a bamboo tipper, and reels: three alike open the trapdoor for the Tulip Rush |
| **Too Close to Call** | election night, November 2026 | knock the forecast needle blue or red and the desk calls a race of the US midterms for whoever really won it, from James Talarico to Byron Donalds; sweep the ballots into the box, tip Texas over, 5 chapters of close races, then the last call with three balls |

The last fourteen could not be built, or only with a trick. The first five of them and the last four stand in rooms of their own, which play along:

| Machine | For | What is on it |
| --- | --- | --- |
| **Gravity's Day Off** | playing on the ceiling | a switch that turns gravity over, a second pair of flippers that hangs from the upper end, portals, and balls as heavy as a star or small enough for a mouse hole |
| **Dragon's Anvil** | fire | the ball is the work piece: heat it until it glows, and a hammer that nothing holds beats it into iron, gold, glass, and at last a star. A dragon guards the hoard |
| **Prism Palace** | light | five lasers and the mirrors that turn them to their crystals, walls of light, a ball of glass that bends the beams and splits them into colours, and a harp whose strings you win |
| **The Runaway Orrery** | travellers | planets that catch the ball in orbit, a sun that sends it round the room to worlds where it weighs more or next to nothing, and a pinball table inside a keyhole for a ball the size of a pea |
| **What's Under the Quilt?** | bedtime | something friendly crawls about under the patchwork: stroke it awake, and it carries the ball to the moon. Balls like oranges and like soap bubbles, and a pillow fight |
| **Ghost Pepper** | spicy, spooky | a monitor hangs upside down over tilted glass, and its picture lands on the playfield: see-through peppers that the ball really hits. Some are only reflections. 5 chapters + the Scoville Showdown |
| **Quicksilver** | jugglers | a starship's engine room: a blade cuts the ball into halves, quarters and eighths of quicksilver that flow back together, pipes carry the halves to two cannons, and only a whole ball trips the breakers |
| **Back in Five Minutes** | second chances | a shop outside time: a pocket watch in the floor makes an echo of your ball that goes the same way again and hits it all again, and meeting yourself is a paradox |
| **The Creature in Row G** | midnight movies | a 3-D monster picture whose creature has got out: the launch button changes the lens from red to cyan, and walls, bumpers and targets come and go with it |
| **Liberty Out Loud** | speaking up | a town square and the five freedoms of the First Amendment: the ball has a voice that shouts down the black bars of the Bureau of Hush, a cracked bell, a printing press and five lanterns |
| **Long Shadows** | patience | a garden under a sun that crosses the sky in a minute and a half, where every shadow is a solid wall: an obelisk's points at the stone that is worth hitting, those of two brass blades open one lane and shut another, and the launch button holds the sun still |
| **Overgrown** | gardeners, by night | six vines that grow while you play: cut the green ends off before they close the lanes, let the ivy guard your outlanes and the rose come into bloom. A flytrap, toadstools, something in the compost, and one frost a ball that makes everything brittle |
| **Full Circle** | a quiet evening | the ball is a brush: it rolls through ink, draws a line wherever it goes, and whatever a closed ring has inside it is hit. A turning moon, a carp pond, a bridge, and a button that lifts the brush |
| **The Midnight Zone** | divers | the bed of the deep sea: vents breathe bubbles that carry the ball over everything, past jellyfish that nothing else reaches, until the launch button pops them. An anglerfish with its mouth open, and a ramp through the ribs of a whale |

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

`npm run new -- my-machine "My Machine" "Your Name"` makes a small table that is ready to play: a playfield on graph paper
with a line every 10 cm, numbered like the coordinates in `table.json`, three bumpers, a captive ball, drop targets, a ramp
with a wire rail home, a spinner, two chapters and a finale, a song, and a short plugin. It passes the scan and every check,
so whatever fails later is something you changed. Add `--from moon-bunnies` to start from a copy of another table.

When something is wrong with it, the page, the packer, the build and the scan all say the same thing: which file, which line,
and what to do.

```
table.json, line 45: a comma is missing after "flipL"
table.json, line 426: flippers "flipL": "x" must be a number, without quotes
physics.json, line 8: "flipper.upSped" is not a setting. Did you mean "upSpeed"?
rules.json, line 75: chapter "lamp": goals: there is no shot "rampp". Did you mean "ramp"?
```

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
an index, use a `Map` for a lookup), no `var`, no obvious endless loops, no minified source, and after a dot only
names that JavaScript, three.js, the game or the machine itself defines. Pictures must be what their name says, SVGs
may not contain scripts, outside links or styles that fetch something, a colour has to be a colour (`url(…)` and
`var(…)` could call another server), JSON may not contain web addresses, `__proto__` or absurd numbers, and links or
unexpected files are refused. Last, the scan says whatever the game itself would say to the machine. Changes outside
`machines/` are listed separately because the scan cannot judge them.

Every built page also carries a policy (Content-Security-Policy, set in `vite.config.js`) that lets it load its own files
only, so even a machine that got past the scan could not fetch from another server. The one exception: a copy built without
`VITE_HOSTED=1` may load scripts from `https:` addresses, because people can add plugins by address there. The dev server
has no such policy.

`.github/workflows/scan.yml` runs the same scan on every pull request. A pull request can edit that file, so
trust the run from your own copy. The scan is a tripwire, not a sandbox: it catches known tricks, and a merged
plugin has the run of the page, so read plugin code too.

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
| also | posts, bumpers, slings, standups, drops, rollovers (`w`: width of the lane they cover), spinners, kickers (saucers), gates, lamps, flashers, labels. `points` says what a hit on one pays: without it 5,000 for a ramp, 20 for each turn of a spinner |

A ball on a ramp, rail or tunnel is simulated along the path with real gravity from its height profile, so a weak
shot runs out of speed and rolls back out of the mouth. Loose balls do not collide with the ramp itself, so keep them away
from its low parts: end it 3.2 cm or more above the playfield (the ball falls the rest), and close the back and the side of a
low mouth with a wall that leads balls around it. `npm run verify` counts the balls that roll through.

Many more kinds of parts have a list of their own in `table.json`. Each is one file in `src/core/elements/`, which begins
with all its options and events, one model in `src/render/elements/` and one check:

| Part | Example | What it does |
| --- | --- | --- |
| `discs` | `{ "id": "disc", "x": 26, "y": 60, "r": 7, "speed": 26 }` | a turntable in the playfield: carries slow balls round and flings them off. A plugin can change its `pace`, also to turn it the other way |
| `captives` | `{ "id": "cap", "x": 40, "y": 70, "angleDeg": 90, "len": 7 }` | a captive ball: knock it up its track, all the way for the target |
| `varis` | `{ "id": "vari", "x": 12, "y": 70, "notches": [200, 500, 1000, 2500] }` | a sprung target that pays by how far you push it |
| `rotos` | `{ "id": "wheel", "x": 26, "y": 88, "faces": [100, 500, 200, 1000] }` | a wheel of numbers: a hit pays the one that shows, and spins it |
| `popups` | `{ "id": "post", "x": 26, "y": 8, "kind": "post" }` | a post or a target that comes up when the rules ask for it |
| `gallery` | `{ "id": "ducks", "a": [14, 80], "b": [40, 80], "count": 4, "figure": "duck" }` | a shooting gallery: figures (`duck`, `chick`, `fish`, `bottle` or `target`) travel along a slot and fall over |
| `movers` | `{ "id": "bob", "x": 26, "y": 90, "len": 12, "swingDeg": 40, "secs": 3 }` | something that swings like a pendulum or goes to and fro along a path. With `parts` it is a figure, whose `gait` is to `walk` or to `drift` |
| `kickbacks` | `{ "id": "kickL", "x": 3.2, "y": 12 }` | a coil in an outlane that shoots the ball back, while it is lit |
| `magnasaves` | `{ "id": "saveR", "x": 45, "y": 24, "r": 8 }` | a magnet the player switches on with the launch button to save a ball |
| `cannons` | `{ "id": "gun", "x": 26, "y": 60, "fromDeg": 55, "toDeg": 125 }` | takes the ball, swings, and fires it when the player says so |
| `locks` | `{ "id": "lock", "x": 40, "y": 84, "path": [[44, 78], [44, 68]], "size": 3 }` | keeps balls in plain sight until the rules let them all go |
| `diverters` | `{ "id": "flap", "x": 30, "y": 86, "a0Deg": 60, "a1Deg": 120 }` | a flap that sends the ball one way or the other, also at a fork of a ramp |
| `jumps` | `{ "id": "jump", "x": 26, "y": 50, "h": 2.2, "basket": { "x": 26, "y": 82 } }` | a ski jump, with a basket to land in |
| `bowls` | `{ "id": "bowl", "x": 26, "y": 80, "r": 8, "depth": 4, "to": "tunnel" }` | a dish the ball circles in until it drops through the hole; with `holes`, into one of 2 to 5, each with its own points and way out |
| `tulips` | `{ "id": "lucky", "x": 18, "y": 66, "opens": ["other"], "text": "LUCKY" }` | a cup with two petals: closed only a lucky ball gets in, which opens them, and then they lead the next one in |
| `trapdoors` | `{ "id": "door", "x": 26, "y": 60, "w": 10, "sec": 12, "count": 10, "out": { "x": 40, "y": 60 } }` | a wide door that the rules open: it swallows ball after ball, counts them and gives them back at once |
| `roulettes` | `{ "id": "wheel", "x": 26, "y": 80, "r": 10, "slots": [{ "points": 500 }, { "points": 5000, "text": "STAR" }, ...] }` | a bowl with a turning wheel, 6 to 12 notches: the ball jumps over the frets and rests in one of them |
| `zones` | `{ "id": "ice", "kind": "ice", "x": 26, "y": 60, "r": 9 }` | ice, mud, a conveyor belt (in `colors` of your own), wind, or a hill |
| `mills` | `{ "id": "mill", "x": 26, "y": 60, "blades": 4, "len": 3.6 }` | a paddle wheel on a pin: the ball turns it and it turns the ball. With a `motor` it turns by itself |
| `lifts` | `{ "id": "wheel", "x": 14, "y": 60, "angleDeg": 90, "style": "ferris" }` | a Ferris wheel (or water wheel, `mill`) that takes balls over the top in its gondolas, down a chute or onto a ramp (`to`) |
| `tippers` | `{ "id": "pipe", "x": 26, "y": 66, "count": 3, "style": "bamboo" }` | a trough that keeps balls until their weight tips it over: a multiball. Also a coal `skip` |
| `nails` | `{ "id": "field", "x": 26, "y": 84, "w": 36, "h": 14, "gap": 3.9 }` | a field of brass nails that a ball trickles through, or a fence of single ones (`pts`) |
| `phantoms` | `{ "id": "ghost", "x": 26, "y": 62, "r": 3, "roam": 10, "gait": "drift", "hits": 1 }` | a see-through figure mirrored in a glass over the table, from a monitor that hangs upside down (Pepper's ghost). A ball that rolls through it hits it; with `fake` it is only a reflection |
| `reels` | `{ "id": "reels", "x": 26, "y": 74, "spunBy": ["target"], "win": 0.12 }` | three drums of pictures behind a window: a hit spins them, two alike keep everybody waiting, three alike win. `"lie": true` sinks them into the playfield |
| `races` | `{ "id": "derby", "x": 26, "y": 80, "runners": [{ "name": "Clover", "figure": "horse", "by": ["rampL"] }, { "name": "Rusty", "figure": "snail", "pace": 6 }] }` | a derby: every hit on a shot of theirs moves a figure one step on towards the flag, and a rival trots along by itself |
| `chimes` | `{ "id": "bells", "style": "bells", "a": [14, 74], "b": [30, 78], "notes": ["C5", "E5", "G5"], "tune": [[0, 1, 2]] }` | bars, bells or the strings of a harp that play a note when a ball strikes them, and a tune to play on them |
| `needles` | `{ "id": "forecast", "x": 26, "y": 62, "spanDeg": 28, "sure": 0.8, "colors": ["#2f7bff", "#ff3b45"] }` | the needle of a gauge, with two paddles: a ball that hits one swings it to the other side, where it stays for a moment and says so, before it trembles its way home |
| `ballots` | `{ "id": "votes", "x": 23, "y": 58, "w": 28, "h": 8, "count": 26, "box": [13.5, 65], "pack": 10 }` | sheets of paper lying about: a ball that rolls over them sweeps them into a glass box, which counts them, and a hit on the box hands the count in |
| `seesaws` | `{ "id": "texas", "x": 26, "y": 46, "r": 8, "leanDeg": 5, "side": "right", "picture": [[-1, 0.2], [0.4, 1], ...] }` | a round plate on a ridge, let into the floor, that is never level: a ball that crosses to the high half tips it over |

Any part may have numbers of its own that differ from the defaults, and `physics.json` can set them for all of a kind
(`"discs": { "grip": 0.6 }`). `{ "part": "disc", "on": false }` in the rules switches one. To add a kind to the game itself, write
those three files and list the first two in the `index.js` beside them. A page loads the models and the room that its table
has and no others, so what two models share belongs in a file of its own. The arcade wants a word for its card (`SPECIAL` in
`src/arcade.js`) and a few plain shapes for the small copy on the cabinet (`src/render/miniature.js`); the checks tell you if you
forget.

**Parts that nobody can build.** Seventeen more kinds, made the same way, are for tables that need not obey the laws of nature:

| Part | Example | What it does |
| --- | --- | --- |
| `portals` | `{ "id": "doorL", "x": 4, "y": 60, "r": 3, "faceDeg": -90, "to": "doorR" }` | two rings that are one hole: a ball leaves the other as fast as it came. `to` may be a list that takes turns |
| `morphs` | `{ "id": "gate", "x": 26, "y": 60, "w": 6, "size": 1.5, "of": "rubber", "sec": 8 }` | a gate that makes the ball bigger, smaller, or of something else |
| `wells` | `{ "id": "planet", "x": 26, "y": 70, "r": 16, "force": 6000 }` | a planet that bends shots and holds slow balls in orbit; below 0 it pushes them away |
| `lasers` | `{ "id": "beam", "x": 2, "y": 70, "angleDeg": 0, "aims": [{ "id": "ruby", "x": 40, "y": 82 }] }` | a beam that balls and walls of mat `mirror` throw back, and that a ball of glass, ice or soap bends like a lens; crystals pay when it finds them. Rules turn it with `angle`, `turn` or `to` |
| `fires` | `{ "id": "forge", "x": 26, "y": 50, "hot": 0.35, "burn": 10 }` | a flame that heats balls until they glow, and then burn |
| `clocks` | `{ "id": "clock", "x": 26, "y": 42, "back": 2.5 }` | while it is lit, a lost ball goes back in time to where it was still in play |
| `lurkers` | `{ "id": "lump", "x": 26, "y": 60, "roam": 14, "r": 7, "h": 1.3 }` | something that crawls about under the floor, and lifts and pushes whatever rolls there |
| `shields` | `{ "id": "field", "a": [8, 4], "b": [44, 4], "floor": true }` | a force field; with `floor` it closes the drain by itself while gravity is upside down |
| `splitters` | `{ "id": "blade", "x": 26, "y": 64, "angleDeg": 270, "most": 8 }` | a blade that cuts a ball in two: halves of quicksilver, then quarters, then eighths. Pieces that touch flow together again, and a piece that drains while others are in play costs no ball |
| `echoes` | `{ "id": "ring", "x": 26, "y": 62, "sec": 8, "loops": 3 }` | a ring that makes an echo of the ball that rolls through it: the last seconds of its way are played again, and whatever it hit then is hit again now, and pays. A ball that meets its own echo makes a paradox |
| `veils` | `{ "id": "gate", "world": "b", "a": [12, 68], "b": [24, 62] }` | a wall, post, bumper (`kick`) or target (`"kind": "target"`) that is there in one of two worlds only. The launch button changes the world; in the other one it is a drawing in the air that balls go through |
| `shouts` | `{ "id": "box", "x": 26, "y": 44 }`, `{ "id": "bar1", "kind": "bar", "a": [8, 70], "b": [18, 75], "hits": 3 }` | the ball has a voice: it grows with every hit and is full at once on a soapbox, and then the launch button makes every ball shout: a ring of sound that hits whatever it reaches, and breaks the black bars that the rules lay over the table |
| `bubbles` | `{ "id": "vent", "x": 20, "y": 46, "path": [[22, 56], [27, 68]] }` | a vent that breathes bubbles: one takes the ball inside and carries it over everything along its path, until LAUNCH pops it or the path ends. `"kind": "jelly"` is a jellyfish that only a ball in a bubble can sting, `"kind": "spike"` an urchin that pops what touches it |
| `inks` | `{ "id": "stone", "x": 26, "y": 40, "r": 2.6, "line": 180 }` | an ink stone: a ball that rolls over it draws a line wherever it goes, until the ink is used up. Where the line crosses itself a ring closes, and everything inside it is hit. `"kind": "seal"` is a stamp made to be ringed, with a `mark` (`moon`, `carp`, `peak`, `crane`, `pine`, `wave`, `reed`, `cloud`). The launch button lifts the brush and sets it down |
| `shadows` | `{ "id": "sun", "kind": "sun", "secs": 90 }`, `{ "id": "great", "x": 26, "y": 50, "h": 9, "great": true }` | a sun crosses the sky, and the shadow of every gnomon is a solid wall that swings with it, long in the morning and short at noon. `"kind": "stone"` is an hour stone that is worth hitting while the great shadow points at it; `"kind": "lantern"` throws shadows at night. The launch button holds the sun still |
| `vines` | `{ "id": "ivy", "path": [[6, 50], [14, 56], [20, 52]], "rate": 1.5 }` | a wall that is alive: it grows from its root along its path. A ball cuts it off where it is still green and bounces off the wood further back; at the end of its path it blooms, and a ball that hits the flower makes it wither and start again. The launch button brings a frost, in which nothing grows and everything breaks |
| `contraptions` | `{ "id": "clock", "x": 80, "y": 70, "z": 24, "nodes": [...], "poses": { ... } }` | a mechanism that hangs in the air: gears that mesh, chains, eyes, hands, a swarm of tiles that writes. `tools/machines/wonders.mjs` has six whole ones, a dragon among them |

Cues in the rules bend the rest, for a while: `{ "ball": { "size": 0.55, "of": "bubble" } }` (0.5 to 2.2 times as big, made of
`steel`, `star`, `gold`, `rubber`, `glass`, `ice`, `bubble`, `molten` or `mercury`, each with a weight, bounce and grip of its own in
`physics-config.js`), `{ "gravity": { "pull": -1, "turn": 30, "weight": 0.3 }, "sec": 1 }`, `{ "slow": 0.4, "sec": 2 }`, `{
"quake": 1, "sec": 2 }`, `{ "room": { "color": "#ff5a2a", "sweep": 0.2 }, "sec": 4 }` for the light around the machine, `{
"room": { "haze": 0.5, "lasers": { "form": "tunnel", "n": 20 } }, "sec": 6 }` for a light show in it, and `{ "smoke": 1, "at":
"forge" }`. Flippers with `"over": true` hang from the upper end, for when everything falls that way, and ramps with `"float":
true` carry a ball anywhere, also out of the machine and back. Everything is as usual again with the next ball, after a tilt,
and when a plugin or a chapter puts it right (`{ "gravity": null }`).

A toy's `parts` (which sway or spin) and `base` (which stand still) are simple pieces: `box`, `cyl`, `cone`, `sphere`, `torus`,
`turned`, `plate`, `rod`, `spring`, `rock`, `screw` and `flame` (a torch, a candle, a jet, steam), with rounded edges, grooves,
a finish such as stone or brass, and emblems or letters raised on them or cut into them. The top of `src/render/parts/toys.js`
lists it all.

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

`"howTo"` is four short lines for the card on the apron. They also open "This table" on the help card, which writes the rest
from your rules (how a chapter is lit and started, the finale, multiball, the skill shot, the replay score, what each plugin
adds), so give every shot a `name`. The launch button is free while a ball is in play: a plugin hears it as `action`, and
`"action": "makes a planet let go of the ball"` says on the card what it does. `"game"` sets the frame:
`{ "balls": 3, "extraBalls": 3, "replay": 450000, "laneChange": true, "skill": { "top1": 5000, "top2": 25000 } }` is balls in a
game, extra balls a player can win, the score that wins one, whether the flipper buttons move the lit top lanes, and what the
skill shot pays for each of them.

**Scoreboards** are chosen in `skin.json`: `"backbox": { "art": "art/backglass.svg", "display": { "type": "alpha", "color": "#ff9a2e" } }`
with `alpha` (14 segments, slanted), `led` (the same, upright), `dmd` (dots, with the chapter's picture), `reels` (a drum for every
digit of every player) or `plain` (painted in the skin's font). A message breaks into large lines by itself; two spaces, or a number
at its end, start a new line (`"JACKPOT  50,000"`), and what is too long runs through the display.
Each machine keeps its own five-row high-score table; a qualifying score asks for initials (flippers change the
letter, launch sets it).

**Art** is whatever files you put in `art/`. The bundled machines' art is drawn by small scripts in `tools/art/`
(`lib.mjs` is the drawing kit, one painter per machine), but a painted PNG works the same.

## Play

Press `Enter`, click or tap, and play. `H` opens a card with the controls for what you have in your hands and with what to do
at this machine. It opens by itself on your first visit.

| | Keys | Mouse | Fingers | Gamepad |
| --- | --- | --- | --- | --- |
| Start | `Enter` or `Space` | click the table | tap the table | Start |
| Flippers | `Z` `←` left `Shift`, and `/` `.` `→` right `Shift` | left and right half of the table; the right button is always the right flipper | left and right half of the screen | triggers or shoulder buttons |
| Plunger: hold, let go | `Space` `↓` | LAUNCH, or take the plunger itself and pull it back as far as you like | LAUNCH, or a finger on the plunger that pulls it back as far as you like | A, or pull the right stick as far as you like and let it snap back |
| Bump the table | `A` `D` `W` | a flick with the right button down | a quick swipe | left stick or cross |
| 2 to 4 players | `2` to `4` to start; `Enter` or `1` during ball 1 to join | + player | + player | Back, during ball 1 |
| Pause, go on | `P` | Pause, then click the table | Pause, then tap the table | Start |
| Camera | `C` next, `B` behind the ball, `F` follow it | menu | menu | B or Y |
| Turn, zoom, put back | `[` `]`, `-` `=`, `0` | drag, wheel, menu | | |
| The machine before, after | `Q`, `E` (twice while a game is on) | menu | menu | cross left, right, between games |
| Sound, menu, help | `M`, `Tab` or `Esc`, `H` | buttons, menu | buttons, menu | |
| I just saw a glitch | `R` | Glitch, menu | Glitch, menu | |
| Full screen, and back | `G`, in the arcade too | menu | menu, where the browser has it (not on an iPhone) | |

* A soft pull of the plunger falls back, a full one goes round the top.
* In full screen (`src/full.js`) the mouse pointer goes away when a key is played and when the mouse has lain still for a
  moment, and is back as soon as the mouse moves or the menu is open. Every machine is a page of its own, and a browser
  drops full screen with the page: so the game remembers that you asked for it, and the first key or click at the machine
  you walk up to fills the screen again. Leaving it with `Esc`, `G` or the menu is remembered the same way.
* Bump the table too often and it warns you, then it is a TILT. Each machine has its own tolerance. A swipe can bring a warning, never the tilt.
* The game also waits while the menu or the card is open, and when you go to another window or tab. Going on never shoots a ball by itself.
* The menu has new games for one to four, sound and music, the camera, the other machines, the look, plugins and graphics, and one switch for rumble and vibration.
* It also has the last game: watch it again, keep its tape as a file, keep a picture of where every ball went, or play a tape somebody gave you (see *A game on tape*).
* Sound starts **off**. `M` or the Sound button turns it on, and it is remembered.

Lose a ball and the last moments replay in slow motion from a camera down at the drain (any flipper skips it;
switch it off under Animations → Drain replay).

Rendering is PBR: glossy clear-coated playfield, and procedurally generated (tileable, no image files) albedo,
normal and roughness maps for wood grain, brushed metal, rubber and plastic (`src/render/grain.js`, per-skin
overrides via `skin.finishes`, `render: { pbr: false }` to opt out like the 8-bit skin). One tile is 10 cm of the real thing,
so a screw and a side rail are made of the same metal. Detail comes in three layers (`src/render/detail.js`): edges are rounded
in the geometry; screws' slots, seams, emblems and lettering are painted as heights, from which a normal, a colour and a
roughness map are made; and where it is big enough to see from the side (rock, carved wood, embossing) the same heights move
the surface itself. Workers make all those pictures while the page builds the table (`src/render/crew.js`); where a browser
has none, the page does it. The menu has surface detail and glass shine on or off, and texture detail from 512 to 2048.
An `exposure` of 1 is normal. White parts are held just below the brightness from which light spreads (`GLOW` in
`src/render/view.js`), so only what shines by itself glows, however bright a skin is. A skin's `bloom.strength` is taken at 0.6.
An outer wall whose finish is stone, brick, planks, shingle, bark or crater is really built that way; quilt and tread are only
drawn. A material's `grain` makes its pattern coarser. An inner wall with `"outer": true` becomes thick displaced rock behind its
line; the ball rolls on the right of the way it is drawn.

The wood is darker where little light gets in, around a post, along a wall, under a ramp and under each ball, and it has warm
pools of light around the bumpers, slingshots, top lanes and targets, as from the bulbs of a real machine. Both are worked out
once, while the table is built (`src/render/ground.js`), into one small texture, so they cost a picture next to nothing. The
sheet of glass over the table mirrors the lit scoreboard (Glass shine in the menu), and the corners of the picture are a little
darker than its middle. A skin that wants less says so in `render`: `bulbs: 0.5` (0: none), `contact: false` (neither shade nor
bulbs), `pane: false`, `vignette: false`.

The playfield is a sheet of painted plywood; its grain shows only close up. Openings are sawn out per pixel: a part that is
sunk into the table says where with `cut(it)`, which returns `[{ x, y, r }]`, with `w` and `d` for a rectangle. Rollover wires
put themselves in the lane before or behind the rollover's lamp, where all of a kind have room, and a ball presses them down.
`lit()` and `shine()` in `src/render/parts/lamps.js` draw many copies of one shape in one go, each with a light of its own; 1
is as bright as white paper on every skin.

Polished steel balls (Mood Swings' are not) are mirrors: such a ball reflects the actual table through a live cube camera that follows it (plus
studio softboxes only the reflection sees), with micro-scratches so you can see it spin.

A skin can give its balls faces instead: `"ball": { "color": "#ffc91f", "metalness": 0, "faces": ["art/balls/grin.svg", …] }`
paints each picture on the front and back of a ball of that colour, so you see it roll. Every new ball takes the next face,
and `glow` (default 0.4) lights it from inside.

Silver Ball: three pop bumpers, slingshots, a drop-target bank (lights LOCK), a saucer (lock, or a mystery award), a spinner
lane (an inlane lights it for nine seconds), a ramp, three top lanes (bonus multiplier), standups, in and out lanes, a skill
shot. The first lock is lit from the start, and two locked balls start multiball.

### Sound and music

* Every themed machine has a soundtrack of its own: a jig in a storm on Beacon Point, a tiptoe swing in Hollow Manor, a hopping chip tune on Moon Bunnies, twelve bars of rock and roll in the Rocket Diner. The Neon, Deep Space and 8-Bit Pixel skins have one too. Arcade Classic has none: machines of that age had chimes.
* The music follows the game. It waits quietly while the ball lies on the plunger, plays while the ball does, grows in a chapter, gives everything in multiball, runs faster and ticks in the last ten seconds of a chapter, is silent for the bonus count and ends properly when the game is over. It changes on the beat, with a fill.
* It stays below the machine and steps back for fanfares. **Music** in the menu sets how loud it is; at 0 it is off.
* A knock on the wood of the cabinet means an extra ball, a free game or a high score. After the last ball the digits of the match tick past, slower and slower.
* You hear each flipper, what was hit, how hard and where on the table, what the ball rolls on, the spring of the plunger, a ball that comes and one that is lost, also on the small speakers of a laptop or a phone. The replay of a drain sounds as slow as it looks.

### The picture

* The backglass has a real display, of the kind the machine is made with: turning score reels, glowing segments, a 128 x 32 dot matrix or painted letters. It shows every player's score and whose turn it is, the ball, extra balls (SHOOT AGAIN), the bonus as it counts down, combos, the chapter with its picture and the time left, DANGER and TILT, and after the game the match, whose numbers run and stop. Between games it goes through the high scores, the last game and the score that wins an extra ball.
* Whoever makes the high-score table gets a close look at the display while entering initials. The camera goes up there by itself.
* The cameras that move with the ball (`ball`, `chase`, `follow`) no longer lose it, on a phone neither. `cinema` goes to and fro in front of the machine.
* The machine stands in a dark room, or in one of its own: a forge, a palace of crystal, an observatory, a study, a child's bedroom, a laboratory, a sundial courtyard, a greenhouse, an ink painter's teahouse or the sea bed. Those take part in the game: they shake, change their light, fill with smoke and laser beams, and what lies about in them falls when gravity turns over.
* White is white, and only lamps and flashes glow. The ball stays bright steel on the dark tables too.
* Sparks, rings and score numbers are drawn around the ball, never over it, and numbers do not lie on top of each other.
* If your system asks for less motion, nothing shakes, flashes are weak, and lamps fade instead of blinking.
* A phone is asked to draw less than a computer, and a slow phone less than that (`src/render/quality.js`): smaller shadows
  and textures, a smaller mirror in the ball and a smaller picture on the scoreboard, light that spreads on half-size
  pictures, no clear lacquer where it costs most.
  Nothing is left out: every part, lamp, shadow, reflection and effect is there on all of them. The menu's Graphics page has
  it as Detail (Automatic, High, Medium, Low), and `?tier=low` in the address tries one without saving it.
* On a device that cannot keep up, the picture gets a little coarser instead of jerky, step by step, and finer again when
  there is time to spare; where that is no help (the phone saves its battery), it is left as it was. The game remembers the
  step for the next visit. A resolution you pick in the menu stays.
* When a phone takes the graphics card away for a moment, the game waits, and the table comes back as it was. If it never comes back, the page starts afresh.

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
  the further out the shot goes. A bat that comes up just as the ball arrives gives way with it and catches it dead.
* Mechanical parts: a hinged swing gate on a spring at the top of the plunger lane (opens for the shot, blocks
  a return), a kickout saucer where the ball sinks into the hole and a solenoid piston fires it, targets that
  rock on their springs, drop targets that knock down and pop back up, and sling blades that are driven in.
* Bumpers and slings add a kick impulse, no two quite alike; the plunger is a kinematic surface; a ramp carries the ball along
  its path, where balls queue and knock together; the saucer draws a slow ball in and holds it.
* A bump shoves the whole cabinet, which springs back and drags the ball along, and swings the tilt bob.
* The same seed plays the same game, which is how the bots of `npm run playtest` compare two versions of a table.

## How the sound works (`src/core/audio.js`, `sfx.js`, `music.js`)

Every voice is a small Web Audio synth, `(a, p) => …`. How loud and bright it is and where it comes from follows
from the physics: how fast the ball was, what it hit and where. A rolling ball is a loop of noise that runs as fast as the
ball, with a sound of its own on wood, ramps, wire rails and in tunnels. `sfx.js` says which event makes which sound, and gives
the drain replay its sound. `music.js` plays the soundtrack: it plans a quarter of a second ahead on the audio clock, so a late
picture is not heard, and makes its instruments once, in small slices between the pictures. Laptops and phones play next to
nothing below 250 Hz, so what a player steers by lies above that; the in-browser checks measure every voice that way.

What is mechanical (coils, targets, rails, a ball on wood, metal, rubber, plastic or glass) is recorded as well: 70 sounds in
`src/sounds/`, three to eight takes of each, so no two hits are the same. `src/core/takes.js` says which voice has a recording
and how a take follows the event: a soft hit is quieter and duller, a big ball deeper, slow motion slower. They are fetched
when the sound goes on, and only those the table can make; until then, or if one is missing, the synth is heard. What has a
tune stays with the synth, because it has to fit the machine's key. *Recorded sounds* in the menu turns them off. The
recordings a machine brings along and the voices of a skin or plugin go before them, and a plugin can use them:
`a.take('bumper', { gain, rate, hard })` is false if there is none.

`npm run sounds` makes them, from the descriptions in `tools/sounds.json`, with Stable Audio 3 in a ComfyUI on your own
computer: `make` draws ten takes of each, `pack` cuts them and makes each as loud as the synth it stands in for, `page` writes
a page to listen to them all. To swap a take, name the good ones, `"use": ["first-2", "first-7"]`, or the bad ones,
`"not": ["first-3"]`, and pack it again.

### The sound of a machine

`sound` in `skin.json`, all of it optional:

| Key | What it is |
| --- | --- |
| `style` | `em` bells and coils, `synth` a synthesizer, `chip` a games console |
| `root`, `scale` | the key of every chime, fanfare and song: a MIDI note from 24 to 96 (60 is middle C), and `major`, `minor`, `pent` or `chroma` |
| `bright`, `reverb`, `bumperPitch` | 0 to 3, 0 to 1, 0.25 to 4 |
| `music` | the soundtrack |

A song is text you write by hand; nothing in it is code. Notes are steps of the machine's scale, so they always fit its chimes:

```json
"sound": {
  "style": "em", "root": 62, "scale": "minor",
  "music": {
    "bpm": 104,
    "echo": 0.75,
    "band": { "lead": "whistle", "arp": "harp", "pad": "strings", "bass": "contrabass", "drums": "drums" },
    "parts": {
      "vamp": { "chords": "i | VII", "arp": "1 3 5 8 5 3 5 3", "pad": "x - - -" },
      "verse": {
        "chords": "i | VII | VI | V | i | VII | iv V | i",
        "lead": "5 - 3 5 | 4 - 2 . | 3 4 5 6 | 5 - - . | 8 - 5 8 | 7 - 4 . | 6 4 2 5 | 1 - - .",
        "bass": "1 . 5 .",
        "drums": { "kick": "x . . .", "snare": ". . x .", "hat": "x o x o x o x o" }
      },
      "end": { "chords": "iv V | i", "lead": "6 4 2 5 | 1 - - -", "pad": "x - - -", "bass": "1 - 1 - | 1 - - -" }
    },
    "fill": { "snare": ". . . . x x X X" },
    "play": { "wait": "vamp", "play": "verse verse vamp", "over": "end" }
  }
}
```

* `|` ends a bar, and the signs of a bar share it evenly: four are quarters, eight are eighths. `.` is a rest, `-` holds the note. A line that is shorter than its part starts again.
* `lead` and `second` are melodies: `1` to `9` are steps of the scale, `5'` is an octave higher, `5,` lower, `#5` and `b5` are the notes between. `arp` and `bass` count from the root of the chord, so `1 3 5` fits every chord. `pad` holds the whole chord. Drums are `x`, hard `X` and soft `o`.
* `chords` are numerals, `I` major and `i` minor, and say how long the part is.
* `play` lists the parts that go round while the ball waits (`wait`), is in play (`play`), in a chapter (`chapter`), with several balls (`multi`), and once at the end (`over`). The last seconds of a chapter play faster, and slow motion drags the music with it.
* Players: whistle, concertina, strings, fiddle, choir, harp, guitar, piano, contrabass, horn, organ, theremin, vibes, xylophone, musicbox, glass, bell, lead, pluck, synthpad, synthbass, square, pulse, triangle. Drum kits: drums, hands, machine, chip.

The rest is at the top of `src/core/music.js`, and `tools/machines/songs.mjs` has four whole songs to learn from. A mistake
never stops a game: it is left out, and the package check says where it is, for example `skin.json, line 135: verse "lead", bar
2: "h" means nothing here`.

A plugin's own voices, `api.audio.define(name, (a, p) => …)`, can ask for notes that fit: `a.note(n, oct)` is the n-th step of
the scale, `a.chord(n, oct, t)` the n-th note of the chord the music plays `t` seconds from now, and `a.step(i, gap)` the
moment for the i-th note of a run, in step with the music. The music steps back for a voice of your own that lasts longer than
0.6 s.

## Skins

Put a file in `src/skins/` that default-exports a skin and it appears in the menu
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
  room: { kind: 'forge'|'hall'|'observatory'|'parlour'|'bedroom'|'laboratory'|'watchparty'|'courtyard'|'greenhouse'|'teahouse'|'seabed',
          floor, walls, light, accent, level: 1, haze: 0.3 },   // optional: a real room around the machine, see src/render/room.js
  backbox: { title, bg, fg, font, frame },
  sound: { style: 'em'|'synth'|'chip', root: 60, scale: 'major'|'minor'|'pent', bright, reverb, bumperPitch,
           music: { bpm, band, parts, play },                // a soundtrack, see "The sound of a machine"
           voices: { bumper: (a, p) => {} } },                // override any voice
  decorate({ THREE, world, view }) {},                        // optional extra 3D scenery
};
```

Four are included: Arcade Classic, Neon Synthwave, Deep Space, 8-Bit Pixel.

## Plugins

Put a file in `src/plugins/` that default-exports a plugin and it is loaded automatically, listed in the
menu with an on/off switch and generated settings controls (see `src/plugins/_template.js`). You can also
load one at runtime from a URL or a local `.js` file in the menu. Everything registered through `api` is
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
`audio.scene(name)` (another scene of the soundtrack while a ball is played, such as `'multi'`; `null`: the one that fits the game),
`fx.burst / ring / popup / shake / flash`, `fx.toy(id, (piece) => { piece.rotation.y = … })` (moves the pieces of a toy),
`addObject(three.js object)` + `pos(x, y, z)`, `flat(x, y, z)` (a group on the table with the axes of `table.json`: z is up),
`ball.spawn / serve / remove`, `table.addForce(fn)` (magnets, wind…), `camera.addMode(name, fn)`,
`store` (persistent), `settings` (live values), `rand()` (the game's dice, 0 to 1: roll with these and never with
`Math.random`, or a game cannot be played again from its tape), `part(id).on / off` (any part of the table), `own(() => ({ … }))` (what the
plugin remembers for the player at the table; in a game for several each has their own), `THREE`. `ball.serve(n)` sends n more
balls to the plunger, where the machine shoots them out one by one, and `ball.extra()` gives an extra ball.

Events: `bumper sling standup drop rollover spinner kicker eject ramp hole tunnel magnet bash drain flipper plunger action
impact nudge bob` and those of the new parts (from physics), `chapter jackpot` (from the story) and `score score:before
before:drain ball:ready ball:launch ball:saved ball:lost ball:end bonus extra replay match player player:joined game:start
game:over pause bank:complete lanes:complete tilt:warning tilt search frame` (from the game; the top of `src/core/game.js` says
what each carries). Handlers on `before:drain` and `score:before` may modify the event (`ev.saved = true`, `ev.points *= 2`).
The whole table waits after `pause { on: true }`, so use `api.after` and `api.onFrame`, which wait as well, not `setTimeout`.
After `skin` the table has been built again, for another look or because the graphics card was away: paint the pictures on
canvases of your own again. A camera of your own (`camera.addMode(name, (view, dt) => …)`) says where it wants to be in
`view.camTarget`, `view.camLookTarget` and `view.camSmooth`; when it asks `view.watched()` for the ball to go with, that one
never leaves the picture. `fx.popup(x, y, text, { key })` takes the place of the last number with that `key`, and `fx.flash()`
lights the whole table, at most three times a second.

Included **special features**: Ball Save, Multiball (two or three locked balls, jackpots on the ramp), Bonus Multiplier,
Mystery Awards, Skill Shot, Combos (two big shots within five seconds, and every further one pays more), Lit Spinner. Included
**animations**: Impact Sparks, Shockwave Ripples, Table Shake, Lamp Light Show, Score Popups, Ball Trail, Drain Replay.

## The house table's layout

`src/table/layout.js` is plain data (walls, posts, bumpers, slings, flippers, targets, ramps, lamps, labels).
Change it and both the physics and the 3D model follow.

## A game on tape

Every game is written down while it is played (`src/core/tape.js`). Not what happened, only what came from outside: the
dice (one seed), how long the table ran between one picture and the next, and what the player's hands did, each on the
physics step on which it arrived: flippers, the plunger, a shove, one more player, a plugin switched in mid-game. Played
again from the same beginning that is the same game, ball for ball, so a tape is both a recording to watch and the proof of
a score. A minute of play is about 35 KB of JSON, 5 KB zipped.

* **In the game**, the menu's *The last game* has *Watch it again*, *Keep its tape* (`<machine>-<score>.tape.json`), *Keep a
  picture of where its balls went* (`.track.svg`, see below) and *Play a tape*. While a tape plays the keys do nothing to
  it, and starting a game of your own ends it; a tape that is stopped halfway does not become the last game. In the
  console, `__pinball.tape` is the last game, `__pinball.track` its history, and `__pinball.watch(tape)` plays one.
* **I just saw a glitch** (`R`, the Glitch button, or the menu) saves the game as it stands at that moment, while it goes on:
  `<machine>-glitch-<day>-<time>.tape.json` (`src/glitch.js`). It is an ordinary tape that ends there and also says where
  every ball was and which engine it was. `npm run glitch` plays the newest one in the Downloads folder again (or
  `npm run glitch -- file`), says whether it is the same game here to the last digit, and lists what happened in the last
  12 seconds (`--secs`, `--all`). Press it soon after: what was wrong should be the last thing on the tape.
* **On a server**, `verify(tape)` from `tools/tape-lib.mjs` plays it again without a picture, a two-minute game in a few
  tenths of a second, and returns `{ ok, why, machine, score, scores, steps, secs, end, changed, gift, sameTable, sameMath }`.
  `ok` means: every input arrived on the step the tape says, every ball ended on its step with its score, and the game
  ended as the tape claims. Believe `score`, which is what came out here, not what was sent along. `why` says in words what is
  wrong with a tape that is not ok. `{ strict: true }` refuses a game with a plugin switched off or set otherwise
  (`changed` lists those either way), `{ track: true }` also returns the game's history, and `{ limits }` says how long a
  game it is willing to play (four hours as it comes). It runs the machine's rules from this folder, never code from a tape.
* **By hand**, `npm run replay -- game.tape.json` says `TRUE` or `FALSE` for each tape (also `.json.gz`; exit code 1 if one
  is false). `--track` writes the history beside the tape, `--strict` and `--json` as above, `--bot classic --seed 3` has a
  bot play a game so that there is a tape, `--browser classic` plays one in a real browser at its own speed with real keys
  and checks that tape here (`--built`: on the game as it is built for a site, minified, which is what players get), and
  `--elsewhere` plays each again in JavaScriptCore, the engine of Safari.

What is on a tape, and how to read it, is at the top of `src/core/tape.js`. Three things make the second playing the same
as the first:

* **The same beginning.** A machine that writes its games down is switched off and on before each (`Game.power`): the
  table goes back to how it was built, every plugin is set up anew, and the dice are seeded from the tape. So a plugin keeps
  what a game changes inside `setup()`, not in the file around it. A game has two things of the games before it, and both
  stand on the tape: how many the machine had begun (`nth`, for a plugin `api.game.nth`: a story begins every game with
  another chapter by it) and whether the match gave an extra ball (`gift`).
* **The same dice.** Rules roll with `api.rand()` (in the engine, `physics.rand()`), which the seed decides.
* **The same sums.** A browser's own `Math.sin`, `cos`, `atan2`, `exp`, `log` and their kind are not the same to the last
  digit from one browser to the next, not even between Chrome and Node on one computer, and one digit sends a ball another
  way. So the game does those sums itself (`src/core/sums.js`, from nothing but adding, multiplying, dividing and the
  square root, which are the same everywhere) and puts them in `Math`'s place for the whole page, plugins included. The one
  power it cannot reach is the `**` operator, which stays each browser's own: a machine's plugin writes `Math.pow(a, b)`, or
  multiplies. The game's own files go one step further and take `pow` by name (`import { pow } from './sums.js'`), because
  the build turns every `Math.pow` it can see into a `**`. A tape carries a print of its sums (`math`) and of its table
  (`table`: layout, rules and plugins), and `verify` says which of the two differs when a game comes out otherwise.

What a true tape does not say: that a person played it (a program can press the keys as well), or that an extra ball
carried over from the match of the game before was earned (`gift`, which `verify` reports), or that it was the machine's
third game and not its first (`nth`). The seed is the player's machine's own unless a server hands one out:
`game.start(players, { seed })` takes it, and *Scores that count* below is the server that does. It has to run the same
version of the game as the page the tape came from, since the print covers the table, not the engine.

**The history of a game** (`src/core/track.js`) is made from a game while it is played, `follow({ game, physics, bus })`,
or from its tape afterwards, which gives the same: every ball from where it came up to where it was lost (`balls[].way`,
its place sixty times a second and at every hard hit, in hundredths of a centimetre), every score with what paid it and where
(`scores`), and everything that was hit, on its step (`events`). `npm run replay -- game.tape.json --track` writes it as
`.track.json`, and as `.track.svg`: the table from above with every ball's way over its own playfield. The page follows
every game the same way, and the menu keeps that picture of the last one.

## Scores that count

A true tape proves its score to anybody who plays it again. A score *counts* when a server has done that itself, for a game
whose dice it handed out: then nobody can try seeds at home and send the best one, or send a number that was never played.
`tools/scores-lib.mjs` is that server. It has two operations:

1. **A ticket.** Before a game the page asks for one: `POST …/ticket` with `{ machine, game, table }`, the machine and
   the prints the page has of its game and its table. The answer is `{ ticket, seed, ttl }`: a seed of the server's own
   choosing, and a ticket that holds it with a number of its own, the machine, the two prints and the time it runs out (an
   hour as it comes), signed with the server's key. The server keeps nothing for a ticket. A page of another make than the
   server gets none and is told to load anew, before anybody plays and not after their best game.
2. **The tape.** When the game is over the page sends its tape: `POST …/tape`, the ticket in the header `Pinball-Ticket`,
   the body the tape's JSON or the same zipped (gzip). First the server looks at what costs nothing: the ticket is its own,
   has not run out and has no score yet; the tape is no larger than it reads; `flaws()` finds nothing; machine, seed and the
   table's print are the ticket's and the sums' print is the server's; the game was played to its end, begins without an
   extra ball from the game before (`gift`), and is not longer than the time since its ticket was given out, because nobody
   plays faster than the clock. Then it plays the tape, `verify(tape, { strict: true })`. If that is `ok`, with `sameTable`
   and `sameMath`, the score that came out *on the server* is written down under the ticket's number. Every refusal says
   why, in `{ ok: false, why }`; a tape that was looked at and is not counted is still answered with 200, since it was
   asked properly, and only a ticket that is none, has run out or has been counted gets a 4xx.

`GET …/top?machine=classic&n=10` gives the best scores that were counted. Only the last word of the address is looked at,
so the server can stand behind any path.

* **A ticket counts once.** The ticket's number is the key under which the score is kept, so a second score for it is
  refused, also when two servers get it at the same moment. A tape that is refused does not use its ticket up: whoever sends
  false tapes learns nothing they could not find out at home, where the same game runs, and a player whose line dropped can
  send again.
* **What a hostile tape can cost.** No more than 8 MB are taken off the line, zipped or unzipped. A game is no longer than a
  ticket lasts and no longer than its ticket is old, and it is played again about a thousand times as fast as it was played:
  so a tape cannot ask for more of the server's time than a thousandth of the time its sender waited. Tapes are unpacked,
  read and played on other threads (`tools/scores-worker.mjs`), two at a time with eight waiting, and whoever comes then is
  told to come back; one that takes more than 20 s or 512 MB is stopped. One address gets 30 tickets and 12 tapes a minute.
* **What counts.** A whole game on the machine as it comes. `--allow changed,gift` also counts games with plugins switched
  or set otherwise and games that begin with the match's extra ball; the row then says so (`changed`, `gift`).
* **The same make.** The page carries a print of the files that decide how a game goes (`import.meta.env.VITE_GAME`, made
  by `tools/game-print.mjs` from `src/core`, `src/machine`, `src/table` and `src/plugins` when the site is built), and the
  server makes the same print of its own files. So the server has to be put up from the same commit as the site, and
  together with it: after a change to the game, pages that are still open get no tickets until they are loaded again.

**The page** takes part only when it is built or served with `VITE_SCORES`, the address of the server
(`VITE_SCORES=/scores npx vite build` on the site's own address, or `https://scores.example.com`; only then may the built
page call that one address, see *Scanning a contributed machine*). Without it nothing changes: no request is made and the
dice are the page's own. With it (`src/scores.js`) the page keeps one ticket ready, asked for when it opens, when a game has
taken it and before it gets old, because nobody waits for a server when they press start. A game that begins without a
ticket is played as ever, and the player is told that it is not counted. When a game is over its tape goes to the server;
the player reads *Score counted* or *This score was not counted* with the server's reason, and the menu's *The last game*
says it too. In the console `__pinball.scores` has `ready`, `counting`, `said` and `send(tape)`, and the bus has the event
`counted`.

**Running it.** `npm run scores` is the server in plain Node, on `http://127.0.0.1:8787`:

```bash
npm run scores -- --site '*'                                              # any page may ask: for trying it out
VITE_SCORES=http://127.0.0.1:8787 npm run dev                             # the game, with that server
VITE_SCORES=http://127.0.0.1:8787 npm run replay -- --browser classic --lie
```

The last line plays a game in a real browser with the server's dice, sends a copy of its tape that claims a million more
(`NOT COUNTED`, with the two scores) and then the tape as it was played (`COUNTED`). The options are at the top of
`tools/scores.mjs`: `--store` says where scores are written down (`memory`, a file with one score to a line, or
`postgres://user@db.example.com/arcade`, for which `npm install pg` and once `npm run scores -- --store … --setup`),
`--site` which other sites' pages may ask, `--ttl`, `--allow`, `--rate`, `--proxy`, and `SCORES_SECRET` is the key tickets are
signed with. `tools/scores-lambda.mjs` is the same server as an AWS Lambda behind the site's own address, set by the same names
in its surroundings. It needs this folder as it stands (`src/`, `machines/`, `tools/`), since it plays every tape on the
game as it is here, never on code from a tape. Each copy of a function counts askers for itself, so there the platform has to
hold them back.

What a counted score still does not say: that a person played it, for a program can press the keys of a game it was given
the dice for; and which of the machine's games it was (`nth`), which the page says and a story begins its chapters by.

## Verification

* `npm run verify`: headless, in parts that run side by side (`npm run verify -- engine rules machine:beacon-point` picks some).
  **engine**: acceleration against theory, bounce, spin, hops, flipper stroke and aim, plunger, gate, two balls everywhere.
  **sums**: the game's own sines, powers and logarithms against the computer's, the print they have to give everywhere, and
  a whole game played again on the engine as the build minifies it and, where there is one, in JavaScriptCore. **tape**: a game played again from its tape, on another
  machine of the same make, three in a row, for two players; tapes with a higher score, an input moved by one step, another
  seed or half their length are found out; the history of a game. **scores**: the score server counts a true tape once, and
  refuses an edited score, a ticket sent again or rewritten, other dice, another machine or make of the table, too large or
  too long a tape, and a game with plugins switched; over HTTP and as a Lambda is asked.
  **rules**: turns for several players, ball save, multiball, tilt, bonus, extra balls, the match, high scores, plugins that
  come and go. **elements**: each of the new parts on a bench. **detail**: the geometry and the height maps. **load**: a table
  loads only the models it needs, its surfaces are the same whoever makes them, and lamps that are off cost nothing. **quality**: which
  device is given which picture, and when a slow one takes a step down or up again. For every
  **machine**: each ramp carries a hard shot to its end and rolls a soft one back, each hole and its tunnel, each magnet, toy
  and extra flipper works, 30 balls play it (nothing escapes, sticks or rolls through a ramp), the whole story is played
  through (every chapter starts, completes and lights its lamp, the finale pays jackpots and ends, an unfinished chapter times
  out), its plugins can be switched off in mid-game, and a game on it plays again from its tape to the same score. Last, each machine is zipped, unzipped byte for byte and loaded, and
  the scanner is tried on hostile examples.
* `npm run playtest`: bots of any skill play whole games with the rules on. It says how long a ball lasts, where balls drain,
  which shots are made, how each chapter fares and which parts are never hit, and marks what is out of range. `--try "<js>"`
  plays the table a second time with a change made in memory, to compare.
* `npm run heatmap`: a simple bot plays 150 balls on every machine (up to 600 while something has not been reached) and
  `heatmaps/<id>.svg` shows the time spent in each spot over the machine's own playfield, with the hits per ball. Add
  `-- moon-bunnies` for one machine, `--balls=600` for more balls, `--grid` for the numbers. It is seeded, so a change in
  the result comes from the table or the physics. Rules and plugins are not running, so on a machine that needs them to
  open a part, or that lets the ball fly out of the table, it says so without anything being wrong: `npm run playtest`
  plays with them.
* `npm run shoot -- beacon-point --at 26,49,30`: a picture from the real game, from any distance and side;
  `npm run shoot -- beacon-point --verify` runs the in-browser checks below without anybody at the screen and then plays
  the game they wrote down once more in Node, as a server would to check its score, and
  `npm run shoot -- arcade --verify` walks through the arcade with keys, wheel, mouse, fingers and a gamepad.
* `npm run perf -- beacon-point`: what a picture costs as a phone draws it (390 x 844, a processor four times slower), from
  the cameras `player`, `ball` and `follow`: milliseconds of script, draw calls, triangles, passes over the screen, garbage,
  and how long the graphics card takes when every picture has nine times its pixels, which is about what a phone's card
  has to do. `--tier low|mid|high` picks the detail, `--desktop` a computer's screen, `--json` one line to keep and compare.
* `npm run meter`: every machine and the room, played for 12 seconds each in real time as a phone, and what the game's own
  meter (below) makes of it, the one that keeps up worst first: pictures a second, how long the slow ones took, how many
  came late, what the page needed for a picture to move the game on and to draw it, draw calls and triangles.
  `-- caldera row-g` for some of them, `--desktop`, `--cpu 6`, `--secs 20`, `--tier low`, `--json`. The graphics card
  stays the computer's own, so for what a picture costs a phone's card it is `npm run perf`.
* `npm run opening -- arcade`: how a page opens, as a player sees it: a line for every step of its loading bar and of the
  count of machines, and the pictures of the browser's own screen in `opening/`, also from the moments when the page is
  busy building. `-- beacon-point` for a table, `--last <machine>` as somebody who comes back to one, `--from <name>` as
  somebody who comes from the arcade (and `--side` from the machine beside it, which slides in when it is done and is not
  shown before), `--phone --cpu 4` for a slow phone, `--calm` for less motion.
* `npm run full`: full screen as a player gets it, with real keys and a real mouse: `G` in the arcade, up to a machine (a
  new page, on which the first key has it again), the pointer that goes and comes back, and out with `G`. Chrome without
  a window gives full screen to nobody, so the browser's side is played by a stand-in that is as strict: only in answer to
  a key or click, and gone with the page. `-- night-train` for another machine, `--built` on the built site.
* With the dev server running, open a machine (`?machine=beacon-point`) and run `await __pinball.verify()` in the
  console: drives the real game with real key events (launch, bumpers, ramps, holes, magnets, every flipper, ball
  save, drain, drain replay and skipping it, the plunger pulled by mouse and by finger, full screen and its mouse pointer, ball camera, turning and zooming the camera, follow camera, glass switch, bump and tilt, skins, plugin unload/reload, story start,
  scoreboard pixels, a game written down and watched again from its tape, the menu's last game with its tape and its picture, the clock that a
  tape sets back, the sums of this browser, initials entry and the
  saved high-score table, and renders every sound voice offline to check it is audible). `__pinball.advance(seconds)` steps the simulation deterministically; in the arcade,
  `__arcade.walkTo(id)`, `__arcade.advance(s)` and `__arcade.selected` do the same for the room.

## What the game counts

On a site with carterlitics (`/_c/c.js`) the game tells it what is played, in names and numbers (`src/stats.js`); on any
other site nothing is sent. Besides the games themselves (`game_start`, `game_fail`, `game_reset`, `game_over`) that is how
each table does on the devices that play it:

* `game_load`, once a table can be played: milliseconds until the game itself had arrived (`page_ms`), for the machine's
  package (`fetch_ms`), to build the table (`build_ms`), until its first picture (`start_ms`), and in all (`ms`).
* `game_perf`, after every game and when the player goes away, for the time since the one before; the arcade sends its own
  as `level: 'arcade'`. The game counts every picture of a table that moves (`src/render/meter.js`): `fps`, what a picture
  usually took (`ms`) and what 95 and 99 of a hundred stayed under (`p95`, `p99`), the longest (`worst`), how many of a
  hundred came late (`late`, later than 1/45 s) and how many took over 100 ms (`hitches`), and one word for it, `grade`:
  `smooth`, `uneven` or `jerky`. `step_ms` and `draw_ms` are what the page itself needed for a picture, to move the game
  on and to tell the graphics card what to draw: where they are small and the pictures slow, it is the card that cannot
  keep up. `calls` and `tris` are what it drew. With them goes what the device is: its graphics card as it calls itself
  (`card`), `cores`, `mem` (GB, where the browser tells), `touch`, the window and the screen's pixels for one of the page's
  (`screen`: `390x844@3`), the screen's pictures a second as a guess (`hz`), and what it was asked to draw: `tier`, the
  picture's size (`px`) and resolution (`dpr`), whether the player picked those (`own`), and whether a coarser picture
  was no help (`held`: it is slow for another reason, like a phone that saves its battery).

A table that is too much shows as `jerky` or `uneven` on devices where the others are `smooth`. In the page's console,
`__pinball.meter.report(0)` is the count so far, and `__pinball.tell(0)` sends it now.

## Embedding it

`npm run build` writes a folder of static files (`dist/`) that works from any path on any web server. Put it on your
site, or show one table in a page:

```html
<iframe src="/pinball/index.html?machine=beacon-point" width="800" height="900" allow="fullscreen; gamepad" title="Beacon Point pinball"></iframe>
```

Or embed the live copy, with no files of your own:

```html
<iframe src="https://cartercole.net/pinball/app?machine=beacon-point" width="800" height="900" allow="fullscreen; gamepad" title="Beacon Point pinball"></iframe>
```

Without `allow`, full screen and gamepads do not work inside the page. One click into it starts a game.

Embedding is allowed for anyone, businesses included, as long as playing is free and the credits stay visible.

## Licence

| | Machines (`machines/`, and their zips) | The game (everything else) |
| --- | --- | --- |
| Licence | [CC BY 4.0](machines/LICENSE.txt) | [PolyForm Noncommercial 1.0.0](LICENSE.txt), plus permission to embed it and to make machines with it |
| Play, copy, change, share | yes | yes, for noncommercial purposes |
| Put it on a website to play free | yes | yes, anyone, unmodified and with its credits |
| Sell | yes, with credit | no: only Carter Cole |
| Credit | the names in `machine.json` stay, yours is added | the credit line and the licence link stay |

A machine you make is yours: you can sell it, here or anywhere else. The buyer plays it in their own free copy of the
game. To send a machine or a change in, you agree to the [contributor licence](CONTRIBUTING.md#what-you-agree-to): you
keep your copyright and your credit, and Carter Cole may sell what you sent, alone or in the game, without owing you
payment. The table above is a summary; the licence files are what counts. For a commercial licence to the game, write to
carter@cartercole.com.

Pinball and its machines so far are by Carter Cole. three.js is under the MIT License ([THIRD-PARTY.txt](THIRD-PARTY.txt)).
