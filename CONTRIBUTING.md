# Adding a machine

A machine is a folder in `machines/`. It holds everything about one table, and the game packs it into a single zip:
the layout, the physics, the art, the rules and story, and a short script if it needs one. You can make one without
touching the game's code.

## Make it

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
  for each material: `"finishes": { "wall": "stone" }`. `src/render/pbr.js` lists them. Toys take edges, grooves and reliefs from
  a few words in `table.json` (see the top of `src/render/parts/toys.js`).
* **Painted labels** should stand where no part, lamp or ball hides them. The bundled machines' art scripts (`tools/art/`) do
  that by themselves, and `marks` in them moves or hides a label.

## Check it

```bash
npm run verify    # plays it: every ramp, hole and magnet, 30 balls, and the whole story
npm run heatmap -- my-machine   # a picture of where the ball goes, in heatmaps/my-machine.svg
npm run scan      # the safety check your pull request has to pass
```

If you use `plugins/`, the scan is strict: no web page, network or saved data, no imports, no code hidden in text,
nothing minified, and after a dot only names that JavaScript, three.js, the game or your machine defines. It tells the
file and line of anything it refuses, and also what the game itself would say to your data files.

## Send it

Commit your `machines/my-machine/` folder and nothing else, push it to your fork, and open a pull request with a
screenshot. The scan and the checks run on it, then a person reads the script and plays the table. Changes to the game
itself are welcome too, in a pull request of their own; the scan marks those as blocked until a person has read them.

Changing a machine that is already here? Add your name to `authors`. The original names stay, and the scan checks that
they do.

## What you agree to

By opening a pull request you confirm that you made what is in it, or have the right to contribute it on these terms.
You keep the copyright.

**For a machine**, you license it to everyone under [CC BY 4.0](machines/LICENSE.txt). Anyone may share, change and sell
it as long as the people in `authors` are credited. That includes Carter Cole shipping it, with your credit, in versions
of the game that are sold. You can go on selling it yourself.

**For anything else** (the game's code, tools and documents), you license it to everyone under this project's
[licence](LICENSE.txt), and you also grant Carter Cole a perpetual, worldwide, non-exclusive, royalty-free, irrevocable
licence, including under any patents you hold that cover it, to use, change, distribute and sell it as part of the game
and its successors, and to license it to others on other terms. Your authorship stays on record in the commit history.
