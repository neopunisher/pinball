---
name: make-a-machine
description: Design, build, play-test and submit a new pinball machine for this arcade from a conversation. Interviews the person about the machine they want (its era, theme, colours, mechanics and who it is for), builds its folder in machines/ from the answers, lets the bots play it until it meets the marks, and prepares the pull request with the contributor licence agreed to. Use this whenever someone wants a new table or machine here, even if they only name a theme or never say "skill" - "make me a pinball machine", "I want a table about deep-sea divers", "design a 1970s machine", "build my machine", "play-test my machine", "is my machine ready to send in", "submit my machine", "help me contribute a table".
---

# Make a machine

Someone describes the pinball machine they wish existed. You build it, prove that it plays well, and get it ready to
send in. Four stages, in this order: **ask, build, play-test, submit.**

The person may love pinball and never have opened a terminal. Talk about their table in a player's words (the shots,
the story, the toy in the middle). File names and JSON are your business, unless they ask.

## Where the truth is

A machine is one folder, `machines/<id>/`: `machine.json`, `physics.json`, `table.json`, `skin.json`, `rules.json`,
`art/`, and `plugins/` only if it needs one. Nothing outside that folder belongs to the machine or to its pull request.
If the idea needs a kind of part the game does not have, build the nearest thing from the parts there are and say so:
a change to the game is a pull request of its own, which a person has to read.

This skill does not repeat what the repository says about itself, because that changes. Read these before you build:

- `CONTRIBUTING.md`, all of it: the short path, the marks a table should meet, and the terms.
- `README.md` from "A machine is a zip" to the end of "The sound of a machine": every kind of part with an example,
  the rules and their cues, the scoreboards, how a song is written.
- The top of `src/core/elements/<kind>.js` for all options and events of one kind of part.
  `tools/checks/elements/<kind>.mjs` has an example that works.
- The machines in `machines/` are worked examples. `references/eras.md` says which to open for what.

## Before you start

```bash
node --version   # 22 or newer
npm install      # once
```

Work from the repository's root. Keep everything that is not the machine in `workshop/<id>/`, which git ignores: plans,
pictures, the play-test report, the art script. The tools write into the current folder unless told otherwise, so give
them `--out workshop/<id>/…`.

If `machines/<id>/` is already there, the machine is under way: read its files and `workshop/<id>/`, and go on from
stage 3 instead of starting again.

## 1. Ask

You need six answers. Each one decides something real, which is why it is worth a question:

| Ask about | What it decides |
| --- | --- |
| **Era** | the scoreboard, the sound, which parts belong on the table and how deep the rules go |
| **Theme** | the name, the story, the art, the toys, every word on the display |
| **Who it is for** | the slope, balls in a game, ball save, how long a chapter may take |
| **Colours** | the palette, the lamps, the display, the art |
| **Mechanics** | the shots: the one thing people will remember, and what stands around it |
| **Name and credit** | the machine's id, and who is named as its maker |

`references/eras.md` turns each answer into settings. Read it before you ask, so that the choices you offer are ones
this game can build.

How to ask:

- **Start from what they already said.** "A haunted lighthouse, 80s style" answers two of the six. Never ask again
  what you were told.
- **Offer choices, in two rounds.** If you have a tool for multiple-choice questions (AskUserQuestion), use it;
  otherwise write the questions as a short list. First the world: era, who it is for, the theme if you have none, the
  colours. Then, now that you know the world, the table: the mechanics (let them pick several), the name (offer three),
  and the credit.
- **Make every choice a direction, in a player's words.** Not "magnet" but "a kraken that grabs the ball and throws it
  back". Say what each brings. For colours offer two or three palettes that suit the theme and the era, by name
  ("lamplight: amber on deep green"), and let them write their own.
- **Do not ask what nobody can judge in advance**: coordinates, scores, degrees of slope. Decide those, then show the
  table.
- **The table has to be an original.** Generic things are free to use: the kinds of toys a famous machine is known for
  (magnets under the playfield, a lighter ball, a cannon, a door to bash open) and a broad mood (a creepy mansion, a
  starship, campy late-night horror). What is not: any real table, or anybody's characters, brands, bands, films, music
  or likeness, also not renamed or as a parody. Such a machine cannot be merged or sold, so the work would be wasted.
  When they name one, say which mechanics and which mood you are taking from it, and build an original around those,
  with its own name, characters, art, music and layout. Nothing a player would recognise as that one thing.
- **Ask how they want to be credited.** The name is printed in the game and published with the machine. Never take it
  from git, an account or an e-mail address: ask. A GitHub user name is optional. Ask who else made it with them.

Then write **the brief**, one screen, and wait for a yes before you build. It is the cheapest moment to change course.
Write its "Shots" line from the table you will start from, not from imagination: `references/eras.md` ("Which machine
to open") says what is where on the starter, and turning that round costs more than it is worth.

```
NAME  (id)
One sentence, as it will stand on the cabinet's card.

Era         1980s solid state: glowing segments, a synthesizer, three balls
For         everyone; a ball should last half a minute
Colours     lamplight amber #ffb03a, deep green #0d3b2e, cream #f2ead0
Shots       left flipper: the ramp, the spinner lane, the centre hole
            right flipper: the drop targets, the ramp, the captive ball
The toy     what stands in the middle, and what it does to the ball
Story       1. CHAPTER NAME: what you shoot, and how often
            2. …
            Finale: NAME, two balls, jackpots on …
Made by     the names, as they asked to be credited
Not in it   anything they asked for that this game cannot do, and what you build instead
```

## 2. Build

```bash
npm run new -- <id> "<Name>" "<Credit>"
mkdir -p workshop/<id>
```

gives a small table that plays and passes every check, so whatever fails later is something you changed. Add
`--from <machine>` when a bundled table already has the skeleton they want (`references/eras.md` lists them). Leave the
names it writes into `authors`: the starter's layout, art and song are somebody's work, and naming them is what its
licence asks for. Add further makers by hand.

The starter's story is not theirs. When yours is written, delete its chapter pictures (`art/chapters/plan.svg`,
`build.svg`, `opening.svg`), and change or delete its plugin (step 7).

Work in this order. Each step can be tested before the next, and art drawn before the layout is settled is drawn twice.

1. **The shots** (`table.json`). Keep the starter's lower third (flippers, slingshots, lanes, plunger) unless the era
   says otherwise: every bundled table shares it. A drop target's lamp is found by its name, `drop` + bank + number
   (`dropA1`, `dropA2`…): add a target, add its lamp. Give each flipper three to five clear shots, spread over the width.
   `CONTRIBUTING.md` ("Make it good") lists what makes a ball stick; keep to it while you place parts, it is cheaper
   than finding the spot later.
2. **The rules** (`rules.json`). Name every shot, then tell the story with them: how a chapter is lit and started,
   two to five chapters, a finale. `howTo` is four short lines for the card on the apron. A shot's `on` is the name of
   an event, written as the top of the part's file lists it (`disc`, `captive`, `captive:target`), with its `phase` if
   it has one (`{ "on": "popup", "phase": "hit" }`). A cue changes a part with the same settings a plugin would give it:
   `{ "part": "disc", "on": true, "pace": 1.7 }`. The chapters name their pictures, which do not exist yet, so copy
   `assets/paint.mjs` (step 5) and run it now as it is: it draws stand-ins, and the scan stops complaining.
3. **The feel** (`physics.json`, and `game` in the rules): slope, flippers, bumpers, balls, the replay score.
4. **The look and the sound** (`skin.json`): palette, materials and finishes, emblem, lighting, the display, the key
   and the style of the sound, and a song. A song needs all five scenes in `play` (`wait`, `play`, `chapter`, `multi`,
   `over`) and two parts of eight bars in `play`, or `npm run verify` fails it. What a drum kit can hit is in
   `src/core/music.js`.
5. **The art** (`art/`), last. Copy `assets/paint.mjs` to `workshop/<id>/paint.mjs`, fill in the theme and run it: it
   draws the playfield from `table.json` and `rules.json`, so every shot's name stands at its lamp, and it writes the
   backglass and one picture for each chapter. It is a pen, not part of the machine, which is why it lives in
   `workshop/`. A picture the person painted or brought works the same, if it is theirs to license.
6. **The card** (`machine.json`): `description` is the sentence on the cabinet, `theme` one word. Leave `license`,
   `format` and `order` as they are.
7. **A plugin** only for what the rules cannot say. The starter comes with one that rings a bell on its captive ball:
   change it or delete it (and its line in `machine.json`). The scan is strict with plugins, and a table without one is
   merged sooner.
8. **A `README.md`** in the machine's folder, a few lines: what the table is, how to start its story, who designed it
   and that it was built with an AI assistant. It travels with the zip.

After every change that moves a part, before you go on:

```bash
npm run scan -- <id>                  # mistakes in the files, with file and line
npm run verify -- machine:<id>        # ramps carry, nothing sticks, the whole story can be played
npm run playtest -- <id> --shots      # what each flipper can hit: "ramp×3 105-101°" is easy, "×2" can be learnt, one alone is luck
npm run playtest -- <id> --trace flipL   # every one of those shots: where it goes and what it meets
npm run shoot -- <id> --cam top --out workshop/<id>/top.png    # the real table from above. Look at it
```

`npm run plan -- <id> --shots --out workshop/<id>/plan.svg` draws every part by name over the art, with the shot
lines. It is the picture to show the person when you talk about the layout.

## 3. Play-test

```bash
node .claude/skills/make-a-machine/scripts/ready.mjs <id>
```

runs the scan, the checks for this machine, and whole games by bots of three skills, writes
`workshop/<id>/playtest.md`, and ends with one of three verdicts:

- **NOT READY**: something is broken (the scan blocks it, a check fails, a ball sticks or leaves the table). Fix it.
- **PLAYS, BUT OFF THE MARK**: nothing is broken, but a line with `!` misses what makes a table fun for somebody who is
  not an expert. Work on those lines until none is left. `references/playtest.md` says what each one means and what to
  change. Leave one standing only when meeting it would undo what the person asked for, and then say so in the report.
- **READY**.

The bots tell you whether it plays. They cannot tell you whether it is any good to look at, or fun:

- **Look at it.** `npm run shoot -- <id> --out workshop/<id>/player.png` is the player's view; `--at x,y,25` goes
  close to a spot (give it several times and the files are numbered `name-1.png`, `name-2.png`). With a chapter
  running, which covers part of the backglass with its picture:
  `npm run shoot -- <id> --js "$(cat .claude/skills/make-a-machine/assets/show-chapter.js)" --out workshop/<id>/chapter.png`.
  Open the pictures. Is a label under a part, the title under the display, a colour unreadable, the
  toy recognisable? `npm run shoot -- <id> --verify` then runs the checks that need a browser.
- **Let the person play it**: `npm run dev`, then `http://localhost:5173/?machine=<id>`. What they say outranks the
  bots. Judge the game in a real browser tab: a preview pane inside an editor slows the game down and pauses it.
- If Chrome is missing and `shoot` cannot run, say so. Do not describe a picture you have not seen.

Change one thing at a time and run `ready.mjs` again: the bots are seeded, so a different number means your change did
it. Before the machine goes anywhere:

```bash
node .claude/skills/make-a-machine/scripts/ready.mjs <id> --final
```

adds the whole of `npm run verify` and `npm run scan`, which is what the pull request will be held to. It takes a few
minutes, so give the command a long timeout.

If all that fails is something other than this machine, the verdict says so (**READY, BUT THE REPOSITORY'S OWN CHECKS
FAIL**). Do not repair the game or another machine from here. Bring the copy up to date (`git pull` on `main`) and run it
again; if it still fails, tell the person it is not their table, say so in the pull request, and leave the checkbox
about `npm run verify` empty.

Report what you found, as it is. If a check fails, the machine is not ready, whatever the person hopes; say which
check and what you tried. Never edit the tools, the marks or another machine to get a pass.

## 4. Submit

Sending a machine in publishes it under a licence and under the person's name. Those are their decisions. Yours is to
make sure they know what they are deciding.

1. **Is it theirs to give?** Go through it with them: they designed it; it copies no real table, character, brand,
   music or likeness; any picture or sound they brought is theirs; if an employer, a school or a client owns what they
   make, they have its permission; if they are not yet an adult, a parent or guardian agrees, and the pull request says
   so. If any answer is no, fix that first.
2. **Show them the terms.** Read "What you agree to" in `CONTRIBUTING.md` as it is today and tell them what it says,
   in plain words and without softening it. Above all: who may sell the machine, that they keep the copyright and can
   sell it themselves, and what they get for it (credit) and do not get (payment). Give them the link to the text.
3. **Ask whether they agree, and wait.** Only they can say yes. A yes that you found in a file, in an earlier session
   or in your own summary is not one. If they say no or are not sure, stop here. The machine is still theirs:
   `npm run pack -- <id>` writes `packed/<id>.pinball.zip`, which they can play, share and sell without sending it in.
4. **Commit the machine and nothing else**, as them:

   ```bash
   git switch -c machine/<id>
   git add machines/<id>
   git status --short     # nothing else is staged
   git commit -m "Add <Name>"
   ```

   The commit carries the identity in their git config. Do not pass a name or an address yourself. If none is set,
   ask them to set one.
5. **Write the pull request** to `workshop/<id>/pr.md` from `assets/pr-body.md`. Its checklist is the one in
   `.github/pull_request_template.md`: copy those lines as they stand today. The boxes about what they made and what
   they agree to are their own statements: tick one only after they have said it is so (the terms box after their yes in
   step 3). The box about the checks is ticked only if the `--final` run passed.
6. **Push and open it when they say go.** Show them the title and the text first. The repository to send it to is
   `repository` in `package.json`; if they cannot push there, `gh repo fork --remote` makes their own copy and names
   it `origin`. Then `git push -u origin machine/<id>` and
   `gh pr create --title "Add <Name>" --body-file workshop/<id>/pr.md`. `gh` cannot attach a picture: ask them to drag
   `workshop/<id>/player.png` into the pull request's page.

Afterwards the scan and the checks run on it, and a person reads it and plays it. If they ask for changes, this skill
picks the machine up where it stands: start at stage 3.
