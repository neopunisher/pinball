// What happened there? Plays the tape of a glitch again (src/glitch.js: the R key, or the Glitch button) and says what went on
// in the last seconds before the player pressed it.
//   npm run glitch                      the newest *-glitch-*.tape.json in the Downloads folder
//   npm run glitch -- file.tape.json    this one, or any other tape: then the end of its game
//   --secs 12      how many seconds of it to tell      --all    every event, also the small ones
// Exit code 1 if it does not come out as the same game here; it says so, and which engine it was played on.
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Playback, flaws } from '../src/core/tape.js';
import { gamePrint } from './game-print.mjs';
import { headlessGame } from './sim-lib.mjs';
import { readTape } from './tape-lib.mjs';

const SMALL = /^(frame|score|lamp|impact|flipper|flipper:stop|rollover|gate|ball:change|power|plunger|stats|display|hud|audio|fx)/;

/** Play it again. → { same, why, notes: [{ t: seconds before the end, step, name, text }], balls, off } */
export async function lookAt(tape, { secs = 12, all = false } = {}) {
  const bad = flaws(tape);
  if (bad.length) return { same: false, why: bad.join('; '), notes: [], balls: [] };
  const sim = await headlessGame(tape.machine, { tape: true });
  const { bus, game, physics: ph } = sim;
  const end = tape.result?.steps ?? tape.glitch?.step ?? Infinity;
  const from = end - secs / ph.h;
  const notes = [];
  const near = (b) => (b ? `ball ${b.id} at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${Math.hypot(b.vx, b.vy).toFixed(0)} cm/s${b.vol < 1 ? `, ${b.vol} of a ball` : ''}` : '');
  const emit = bus.emit;
  bus.emit = function told(name, e) {
    if (ph.steps >= from && (all || !SMALL.test(name))) {
      const what = [e?.phase, e?.id, e?.why, e?.kind].filter((x) => typeof x === 'string').join(' ');
      notes.push({ step: ph.steps, t: (end - ph.steps) * ph.h, name, text: [what, near(e?.ball?.x != null ? e.ball : e?.ball?.ball)].filter(Boolean).join('  '), balls: ph.balls.length });
    }
    return emit.call(this, name, e);
  };
  const play = new Playback(sim, tape);
  let v;
  try { v = play.run(); } finally { bus.emit = emit; }
  // the score is right, and every ball is to the last digit where the player's page had it
  const was = tape.glitch?.balls || [];
  const off = tape.end === 'glitch' ? was.filter((b, i) => { const o = ph.balls[i]; return !o || o.x !== b.x || o.y !== b.y || o.vx !== b.vx || o.vy !== b.vy; }).length + Math.max(0, ph.balls.length - was.length) : 0;
  return { same: v.ok && !off, why: v.why || (off ? `${off} of the balls are not where they were` : null), sameTable: game.taped.table === tape.table, score: v.score, notes, balls: ph.balls.map((b) => near(b)) };
}

if (process.argv[1]?.endsWith('glitch.mjs')) {
  const args = process.argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
  const flag = (name) => { const i = args.indexOf('--' + name); return i >= 0 && !!args.splice(i, 1); };
  const [secs, all] = [+opt('secs', 12), flag('all')];
  let [file] = args;
  if (!file) {
    const dir = join(homedir(), 'Downloads');
    const found = await Promise.all((await readdir(dir)).filter((f) => /-glitch-.*\.tape( ?\(\d+\))?\.json$/.test(f)).map(async (f) => ({ f: join(dir, f), at: (await stat(join(dir, f))).mtimeMs })));
    file = found.sort((a, b) => b.at - a.at)[0]?.f;
    if (!file) { console.log('no *-glitch-*.tape.json in the Downloads folder: press R in the game, or name a file'); process.exit(1); }
  }
  const tape = await readTape(file);
  const r = await lookAt(tape, { secs, all });
  const here = await gamePrint();
  console.log(`${file}\n${tape.machine}, ball ${tape.glitch?.ball ?? '?'}, ${tape.result?.score?.toLocaleString() ?? '?'} points, ${tape.result?.secs ?? '?'} s into the game`);
  console.log(r.same ? 'It is the same game here, to the last digit.' : `NOT THE SAME GAME HERE: ${r.why}`);
  if (tape.glitch?.build && tape.glitch.build !== here) console.log(`It was played on engine ${tape.glitch.build}, and this one is ${here}${r.same ? '' : ': look for the commit whose tools/game-print.mjs says that word'}.`);
  if (r.sameTable === false) console.log(`The table has changed since${r.same ? '' : ': to see it as it was, play the tape in a checkout from the day it was made'}.`);
  console.log(`\nThe last ${secs} seconds:`);
  for (const n of r.notes) console.log(`  -${n.t.toFixed(2).padStart(5)} s  ${String(n.balls)} on the table  ${n.name.padEnd(12)} ${n.text}`);
  console.log(`\nThen: ${r.balls.join(' | ') || 'no ball on the table'}`);
  process.exit(r.same ? 0 : 1);
}
