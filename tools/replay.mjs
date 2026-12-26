// Play games again from their tapes (src/core/tape.js), without a picture, and say whether each score is true.
//   npm run replay -- game.tape.json [more …]     also .json.gz. Exit code 1 if one of them is not what it says
//   --track        also write each game's history beside its tape: <name>.track.json, and <name>.track.svg to look at
//   --strict       a game counts only on the machine as it comes: no plugin switched off or set otherwise
//   --json         one line of JSON for each tape, for another program
//   --elsewhere    also play each in JavaScriptCore, the engine of Safari, where there is one (every Mac): the same game
//                  has to come out of it, although it makes its sines and powers another way (src/core/sums.js)
//   npm run replay -- --bot classic [--seed 3] [--skill 0.6] [--players 2] [--out file]
//                  no tape at hand: a bot plays a game and writes one, to tapes/<machine>-<seed>.tape.json
//   npm run replay -- --browser classic [--out file]
//                  the whole way a score takes: a game is played in a real browser, at its own speed and with real keys, and
//                  the tape it writes there is played again here. Takes as long as the game does, a minute or two.
//                  --built plays it on the game as it is built for a site (minified), not as the dev server hands it out
//   VITE_SCORES=http://127.0.0.1:8787 npm run replay -- --browser classic [--lie]
//                  with a score server (npm run scores): the page gets its dice from it and sends it the tape, and what the
//                  server says of it is said here. --lie: first it is sent a copy that claims a million more
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { botGame, elsewhere, JSC, picture, readTape, verify } from './tape-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); return i >= 0 && !!args.splice(i, 1); };
const bot = opt('bot');
const browser = opt('browser');
const [seed, skill, players, out] = [+opt('seed', 1), +opt('skill', 0.6), +opt('players', 1), opt('out')];
const [track, strict, json, there, built, lie] = [flag('track'), flag('strict'), flag('json'), flag('elsewhere'), flag('built'), flag('lie')];

if (bot) {
  const tape = await botGame(bot, { seed, skill, players });
  const file = out || `tapes/${bot}-${seed}.tape.json`;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(tape));
  console.log(`${file}: ${tape.result.scores.join(', ')} in ${tape.result.secs} s, ${tape.tape.filter((it) => Array.isArray(it) && it.length > 1).length} inputs, ${(JSON.stringify(tape).length / 1024).toFixed(0)} KB`);
  args.push(file);
}
if (browser) {
  const { open, serveBuilt } = await import('./browser-lib.mjs');
  const site = built ? await serveBuilt() : null;
  const s = await open(browser, site ? { url: site.url } : {}).catch(async (e) => { await site?.close(); throw e; });
  try {
    await s.eval("const P = __pinball; if (P.ui.card) document.getElementById('card').close(); if (P.ui.over) P.ui.goOn(); return 1");
    // a page with a score server (src/scores.js) plays with the dice of a ticket: it has one a moment after it opens
    const counts = await s.eval('return !!__pinball.scores');
    if (counts) {
      await s.until('__pinball.scores.ready || __pinball.scores.stale', 15).catch(() => {});
      const has = await s.eval(`const S = __pinball.scores; S.auto = ${!lie}; return { ready: S.ready, stale: S.stale }`);
      console.log(has.ready ? `  the page has a ticket of the score server at ${process.env.VITE_SCORES}` : `  the page has no ticket of the score server at ${process.env.VITE_SCORES}: ${has.stale || 'it did not answer'}`);
    } else if (lie) console.log('  --lie is for a page with a score server: VITE_SCORES=http://127.0.0.1:8787 npm run replay -- --browser classic --lie');
    await s.tap('Enter');
    let rnd = 12345;
    const roll = () => ((rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0) / 4294967296);
    const t0 = Date.now();
    let [was, since] = [-1, Date.now()];
    for (let said = 0; Date.now() - t0 < 240e3; ) {
      const now = await s.eval("const P = __pinball; return { mode: P.game.state.mode, waits: !!P.physics.waiting && !P.physics.plunger.pulling && !P.physics.plunger.vy, score: P.game.state.score, ball: P.game.state.ball, steps: P.physics.steps }");
      if (now.mode === 'over' || now.mode === 'attract') break;
      if (now.steps !== was) [was, since] = [now.steps, Date.now()];
      else if (Date.now() - since > 15e3) { // a replay of a lost ball holds the table for four seconds at most: this is something else
        const why = await s.eval("const P = __pinball; return { paused: !!P.ui.still, card: !!P.ui.card, waitsForThePicture: !!P.ui.waits, replay: !!P.view.replay, page: document.visibilityState, open: [...document.querySelectorAll('dialog[open]')].map((d) => d.id) }");
        console.log(`  the page has stood still for 15 s, so the game ends here: ${JSON.stringify(why)}`);
        break;
      }
      if (Date.now() - said > 10e3) { said = Date.now(); console.log(`  in the browser: ball ${now.ball}, ${now.score.toLocaleString('en-US')}`); }
      if (now.mode === 'ready' && now.waits) await s.tap('Space', 500 + roll() * 500);
      else await s.tap(roll() < 0.5 ? 'ShiftLeft' : 'ShiftRight', 50 + roll() * 120);
      if (roll() < 0.03) await s.tap('KeyA', 30); // a shove now and then
      await s.sleep(60 + roll() * 260);
    }
    const tape = await s.eval('return __pinball.tape || __pinball.game.cut("quit")');
    if (counts) {
      const told = (what, v) => console.log(`  the score server, of ${what}: ${!v ? 'nothing, it was not asked' : v.ok ? `COUNTED  ${v.scores.map((n) => n.toLocaleString('en-US')).join(' · ')}` : `NOT COUNTED  ${v.why}`}`);
      if (lie) {
        const [high, real] = await s.eval('const S = __pinball.scores; const t = JSON.parse(JSON.stringify(__pinball.tape)); t.result.score += 1e6; t.result.scores[0] += 1e6; return [await S.send(t), await S.send()]');
        told('a copy of the tape that says a million more', high);
        told('the tape as it was played', real);
      } else {
        await s.until('__pinball.scores.said', 60).catch(() => {});
        told('the tape', await s.eval('return __pinball.scores.said'));
      }
    }
    const errors = s.errors().filter((t) => !/list of machines/.test(t) && !(lie && /\/tape\b/.test(t))); // the browser notes every refusal of the score server, and one was asked for
    if (errors.length) console.log(`  the page complained: ${errors.slice(0, 3).join(' | ')}`);
    const file = out || `tapes/${browser}-${built ? 'built' : 'browser'}.tape.json`;
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(tape));
    const sizes = tape.tape.filter((it) => typeof it === 'number');
    console.log(`${file}: played in the browser${built ? ', on the game as it is built,' : ''} in ${Math.round((Date.now() - t0) / 1000)} s: ${tape.result.scores.join(', ')}, ${tape.tape.filter((it) => Array.isArray(it) && it.length > 1).length} inputs, ${sizes.length} pictures of ${Math.min(...sizes)} to ${Math.max(...sizes)} µs, ${(JSON.stringify(tape).length / 1024).toFixed(0)} KB`);
    args.push(file);
  } finally {
    await s.close();
    await site?.close();
  }
}
if (!args.length) { console.error('which tape? npm run replay -- game.tape.json   (or --bot classic, to have one made)'); process.exit(2); }

let bad = 0;
for (const file of args) {
  let v;
  let other; // what another browser's JavaScript makes of it: undefined if it was not asked, null if there is none here
  try {
    const tape = await readTape(file);
    v = await verify(tape, { strict, track });
    if (there && v.ok) other = await elsewhere(tape).catch((e) => ({ ok: false, why: e.message }));
  } catch (e) { v = { ok: false, why: `it cannot be read: ${e.message}` }; }
  const { track: hist, ...said } = v;
  const agrees = !other || (other.ok && other.steps === v.steps && JSON.stringify(other.scores ?? [other.score]) === JSON.stringify(v.scores ?? [v.score]));
  if (other !== undefined) said.elsewhere = other;
  if (!v.ok || !agrees) bad++;
  if (hist) {
    const base = file.replace(/(\.tape)?\.json(\.gz)?$/, '');
    await writeFile(`${base}.track.json`, JSON.stringify(hist));
    await writeFile(`${base}.track.svg`, await picture(hist));
    said.files = [`${base}.track.json`, `${base}.track.svg`];
  }
  if (json) { console.log(JSON.stringify({ file, ...said })); continue; }
  const score = v.scores ? v.scores.map((s) => s.toLocaleString('en-US')).join(' · ') : v.score?.toLocaleString('en-US') ?? '';
  console.log(`${v.ok ? 'TRUE ' : 'FALSE'}  ${file}  ${v.machine || ''}  ${score}${v.secs != null ? `  ${Math.floor(v.secs / 60)}:${String(v.secs % 60).padStart(2, '0')}` : ''}${v.end && v.end !== 'over' ? `  (not played to its end: ${v.end})` : ''}  played again in ${v.ms} ms`);
  if (v.why) console.log(`       ${v.why}`);
  if (v.changed?.length) console.log(`       not as the machine comes: ${v.changed.join(', ')}`);
  if (v.gift) console.log('       it claims an extra ball from the match of the game before');
  if (hist) console.log(`       ${hist.balls.length} balls, ${hist.scores.length} scores, ${hist.events.length} events: ${said.files.join(', ')}`);
  if (other === null) console.log(`       not played in another JavaScript: there is no ${JSC} here`);
  else if (other) console.log(agrees ? `       and in JavaScriptCore, the engine of Safari, it is the same game: ${(other.scores ?? [other.score]).join(' · ')} on step ${other.steps}, in ${other.ms} ms` : `       NOT the same game in JavaScriptCore: ${other.why || `${(other.scores ?? [other.score]).join(' · ')} on step ${other.steps}`}`);
}
process.exit(bad ? 1 : 0);
