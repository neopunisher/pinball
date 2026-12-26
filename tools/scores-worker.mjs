// The thread that plays tapes again for the score server (scores-lib.mjs). It is the only place where anything a player
// sent is unpacked, read and played, so that the server can stop it when it takes too long or too much memory.
import { parentPort } from 'node:worker_threads';
import { gunzipSync } from 'node:zlib';
import { LIMITS, flaws, mathPrint } from '../src/core/tape.js';
import { headlessGame } from './sim-lib.mjs';
import { verify } from './tape-lib.mjs';

const span = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const no = (why) => ({ ok: false, why });

/** The print of a table as it stands here (src/machine/print.js), or null if it cannot be built. */
async function table({ machine }) {
  try { return { table: (await headlessGame(machine, { tape: true })).game.taped.table }; } catch (e) { return { table: null, why: e.message }; }
}

/**
 * Is this the game its ticket was given out for, and is its score true? → { ok, why } or { ok, score, scores, steps, secs, … }
 * bytes: the tape as it was sent, JSON or the same zipped (gzip)    ticket: { machine, seed, table, at }    now: the server's clock
 * policy: { changed, gift }    limits: { bytes, secs, slack }
 * Everything that costs nothing is looked at first; the tape is played last.
 */
async function judge({ bytes, ticket, now, policy, limits }) {
  let tape;
  try {
    const zipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
    tape = JSON.parse((zipped ? gunzipSync(bytes, { maxOutputLength: limits.bytes }) : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)).toString('utf8'));
  } catch (e) {
    return no(e.code === 'ERR_BUFFER_TOO_LARGE' ? `the tape is more than ${limits.bytes} bytes when it is unzipped` : 'the tape cannot be read: it is not JSON, zipped or not');
  }
  const lim = { ...LIMITS, secs: Math.min(LIMITS.secs, limits.secs) };
  const bad = flaws(tape, lim);
  if (bad.length) return no(bad.join('; '));
  if (tape.machine !== ticket.machine) return no(`the tape is of "${tape.machine}", and its ticket is for "${ticket.machine}"`);
  if (tape.seed !== ticket.seed) return no('the tape was not played with the dice of its ticket');
  if (tape.end !== 'over') return no('only a game that was played to its end counts');
  if (tape.table !== ticket.table) return no(`the tape is of another make of "${ticket.machine}" than its ticket (${tape.table}, and the ticket is for ${ticket.table})`);
  if (tape.math !== mathPrint()) return no('the tape was played where sums come out otherwise than here, so the same hands give another game');
  if (tape.gift && !policy.gift) return no('it begins with an extra ball from the match of the game before, which nobody can check');
  let long = 0;
  for (const it of tape.tape) {
    const t = typeof it === 'number' ? it : it.length === 1 ? it[0] : null;
    if (t != null) long += Number.isInteger(t) ? t / 1e6 : t;
  }
  const old = (now - ticket.at) / 1000;
  if (long > old + limits.slack) return no(`the game on it is ${span(long)} long, and its ticket was given out ${span(old)} ago: nobody plays faster than the clock`);

  const v = await verify(tape, { strict: !policy.changed, limits: lim });
  if (!v.ok) return no(v.why);
  if (!v.sameTable) return no(`the tape is of another make of "${ticket.machine}" than the one here`);
  if (!v.sameMath) return no('the tape was played where sums come out otherwise than here');
  if (v.end !== 'over') return no('only a game that was played to its end counts');
  return { ok: true, machine: v.machine, score: v.score, scores: v.scores ?? [v.score], steps: v.steps, secs: v.secs, changed: v.changed, gift: v.gift, ms: v.ms };
}

parentPort.on('message', async (job) => {
  let said;
  try { said = await (job.kind === 'table' ? table(job) : judge(job)); } catch (e) { said = no(`it could not be played again: ${e.message}`); }
  parentPort.postMessage(said);
});
