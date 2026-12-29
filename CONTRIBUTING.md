# Adding a machine

A machine is a folder in `machines/`. It holds everything about one table, and the game packs it into a single zip:
the layout, the physics, the art, the rules and story, and a short script if it needs one. You can make one without
touching the game's code.

## Make it

Have [Claude Code](https://claude.com/claude-code)? Open it in this folder and type `/make-a-machine`. It asks what you
want (the era, the theme, the colours, what the ball should meet), builds the table, lets bots play it until it meets
the marks below, and gets the pull request ready. The steps are the same as by hand:

1. Fork this repository, clone your fork, and run `npm install`. You need Node 22 or newer.
2. Start from a small table that works and passes every check, so whatever fails later is something you changed:

   ```bash
   npm run new -- my-machine "My Machine" "Your Name"
   ```

   Add `--from moon-bunnies` to start from a copy of that table instead. Its makers stay in the credits, after you.
3. Run `npm run dev` and open `http://localhost:5173/?machine=my-machine`. Edit a file, reload, and the change is there.

| File | What to change first |
| --- | --- |
| `machine.json` | `description`, and `theme` (one word shown on its card). Everyone who made it goes in `authors`: `{ "name": "…", "github": "…" }`, where `github` is optional |
| `physics.json` | the feel: slope, bounce, flipper power, how much bumping it takes. Only list what differs from `src/core/physics-config.js` |
| `table.json` | where everything is, in centimetres, with y going up the table |
| `skin.json` | colours, materials, lights and the type of scoreboard |
| `rules.json` | the shots, and the story: chapters, goals, timers and the finale |
| `art/` | playfield, backglass and chapter pictures: SVG, PNG, JPG or WebP. The display covers the lower half of the backglass |
| `plugins/` | optional: a small script for anything the rules cannot say. Start from `src/plugins/_template.js` |

The [README](README.md#a-machine-is-a-zip) describes each file in full.

The art has to be yours, along with the names and the idea. Please do not send copies of real pinball tables, or
anyone's characters, brands, music or likeness.

## Make it good

```bash
npm run plan -- my-machine --shots        # every part's outline and name, and what each flipper can hit, over your art
npm run playtest -- my-machine --games 24 # bots play whole games: ball times, drains, scores, chapters, parts nobody hits
npm run shoot -- my-machine --at 26,49,30 # a picture from the game, close up; --cam player for the player's view
```

* **Shots first, art last.** Give each flipper three to five clear shots, spread over the whole width. Move a post when it stands
  in the way of a shot that the story needs, and try it with `--try "<js>"` before you keep it.
* **Nowhere to rest.** No gap between 2.4 and 3.4 cm where a ball could wedge, nothing level across the slope, a post or a round
  end on every wall. A ramp ends 3.2 cm or more above the playfield, and a wall leads loose balls around its low mouth.
* **Marks to aim for** with bots of average skill: a ball lasts 25 to 60 seconds, no more than half of all balls are lost in one
  place, one chapter is started every other ball, and one game in eight reaches the `replay` score. The finale pays between one
  and six balls' worth, and not mostly on one shot: a toy that is hit again and again soon outweighs everything else.
* **Rich surfaces cost little.** `skin.json` chooses an `emblem` (it is embossed on flippers, caps and the apron) and a finish
  for each material: `"finishes": { "wall": "stone" }`. `src/render/grain.js` lists them. Toys take edges, grooves and reliefs from
  a few words in `table.json` (see the top of `src/render/parts/toys.js`).
* **Painted labels** should stand where no part, lamp or ball hides them. The bundled machines' art scripts (`tools/art/`) do
  that by themselves, and `marks` in them moves or hides a label.

## Check it

```bash
npm run verify    # plays it: every ramp, hole and magnet, 30 balls, and the whole story
npm run heatmap -- my-machine   # a picture of where the ball goes, in heatmaps/my-machine.svg
npm run scan      # the safety check your pull request has to pass
```

Every game is written down as it is played, so that it can be watched again and its score checked on a server (see *A
game on tape* in the README). `npm run verify` plays a game on your machine again from its tape, and it has to come out the
same. For a plugin that means three things: roll with `api.rand()`, never with `Math.random()`; keep what a game changes
inside `setup()`, not in the file around it; and write `Math.pow(a, b)` or `a * a`, not `a ** b`. Time comes from
`api.after` and `api.onFrame`, not from a clock. `setup()` runs anew before every game, so nothing in it lasts from one
game to the next: what should differ from game to game (the chapter a story begins with, say) counts from `api.game.nth`,
the number of games the machine had begun before this one.

If you use `plugins/`, the scan is strict: no web page, network or saved data, no imports, no code hidden in text,
nothing minified, and after a dot only names that JavaScript, three.js, the game or your machine defines. It tells the
file and line of anything it refuses, and also what the game itself would say to your data files.

## Send it

Commit your `machines/my-machine/` folder and nothing else, push it to your fork, and open a pull request with a
screenshot. Ticking its boxes is how you agree to the terms below. The scan and the checks run on it, then a person reads the script and plays the table. Changes to the game
itself are welcome too, in a pull request of their own; the scan marks those as blocked until a person has read them.

Changing a machine that is already here? Add your name to `authors`. The original names stay, and the scan checks that
they do.

## What you agree to

This is the contributor licence. By opening a pull request you agree to it for everything in that pull request, and the
boxes you tick there say so: a pull request without them is not merged. You keep the copyright, and you can go on
using, licensing and selling your work yourself.

**It is yours to give.** You made what is in it, or have the right to contribute it on these terms. It copies no real
table and nobody's characters, brands, music or likeness. If an employer, a school or a client owns what you make, you
have their permission. If you are not yet an adult where you live, a parent or guardian agrees for you, and the pull
request says so. If a tool such as an AI model made part of it, you chose what went in and checked it, the tool's terms
let you license the result, and the pull request says which tool.

**Everyone gets a licence.** A machine is licensed to everyone under [CC BY 4.0](machines/LICENSE.txt): anyone may
share, change and sell it as long as the people in `authors` are credited. Anything else (the game's code, tools and
documents) is licensed to everyone under this project's [licence](LICENSE.txt).

**Carter Cole gets one of his own**, for machines and for everything else, so that the game can be sold with your work
in it and a machine can be sold by itself. You grant him, and whoever he passes the game on to, a perpetual, worldwide,
non-exclusive, royalty-free, irrevocable licence, including under any patents you hold that cover your contribution:

* to use, copy, change, publish, perform and sell it, alone or as part of the game and its successors, in any form and
  through any shop or service, also one that adds copy protection or terms of its own;
* to license it to others on other terms;
* to show its name, pictures of it and your credit when presenting and advertising the game.

This licence stands beside CC BY 4.0 and is not limited by it. Where the law gives an author rights beyond copyright,
you will not use them against what these terms allow.

**You get credit, not payment.** The names in `authors` stay in the machine and are shown with it in the game. For
anything else, your authorship stays on record in the commit history. Nothing is owed to you for your contribution,
whatever is earned with it.

**No promises beyond that.** Apart from what you confirm above, your work comes as it is, without warranty. Nobody has
to merge it, ship it or keep it.
