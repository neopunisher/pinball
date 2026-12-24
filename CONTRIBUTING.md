# Adding a machine

A machine is a folder in `machines/`. It holds everything about one table, and the game packs it into a single zip:
the layout, the physics, the art, the rules and story, and a short script if it needs one. You can make one without
touching the game's code.

## Make it

1. Fork this repository, clone your fork, and run `npm install`. You need Node 22 or newer.
2. Start from a machine that works. Your name goes first in its credits:

   ```bash
   npm run new -- my-machine "My Machine" "Your Name"
   ```

   Add `--from moon-bunnies` to start from another table.
3. Run `npm run dev` and open `http://localhost:5173/?machine=my-machine`. Edit a file, reload, and the change is there.

| File | What to change first |
| --- | --- |
| `machine.json` | `description`, and `theme` (one word shown on its card). Everyone who made it goes in `authors`: `{ "name": "…", "github": "…" }`, where `github` is optional |
| `physics.json` | the feel: slope, bounce, flipper power, how much bumping it takes. Only list what differs from `src/core/physics-config.js` |
| `table.json` | where everything is, in centimetres, with y going up the table |
| `skin.json` | colours, materials, lights and the type of scoreboard |
| `rules.json` | the shots, and the story: chapters, goals, timers and the finale |
| `art/` | playfield, backglass and chapter pictures: SVG, PNG, JPG or WebP |
| `plugins/` | optional: a small script for anything the rules cannot say. Start from `src/plugins/_template.js` |

The [README](README.md#a-machine-is-a-zip) describes each file in full.

The art has to be yours, along with the names and the idea. Please do not send copies of real pinball tables, or
anyone's characters, brands, music or likeness.

## Check it

```bash
npm run verify    # plays it: every ramp, hole and magnet, the whole story, and a bot playing 150 balls
npm run heatmap -- my-machine   # just the bot, with a picture of where the ball goes in heatmaps/my-machine.svg
npm run scan      # the safety check your pull request has to pass
```

If you use `plugins/`, the scan is strict: no web page, network or saved data, no imports, no code hidden in text, and
nothing minified. It names the file and line of anything it refuses.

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
