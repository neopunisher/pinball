// Scores that count. Where the site has a score server (it is built with VITE_SCORES, see the README), every game is played
// with dice the server hands out (a ticket), and when it is over its tape goes there (core/tape.js): the server plays it again
// and counts the score that comes out (tools/scores-lib.mjs). On a site without one nothing here is ever called.
//
// The dice have to be there the moment a player presses start, and nobody waits for a server then. So one ticket is always
// kept ready: asked for when the page opens, again when a game has taken it, and again before it gets old. A game that
// begins without one is played as ever, and is not counted.
const SERVER = (import.meta.env.VITE_SCORES || '').replace(/\/+$/, ''); // 'https://scores.example.com', or '/scores' on the site itself
const GAME = import.meta.env.VITE_GAME || ''; // what this page is made of, as the build saw it (tools/game-print.mjs)

/** Whether this copy of the game has a score server. */
export const COUNTS = !!SERVER;

/** The tape as it is sent: zipped where the browser can, a seventh of its size. */
async function pack(tape) {
  const text = JSON.stringify(tape);
  try {
    return { body: await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob(), type: 'application/gzip' };
  } catch {
    return { body: text, type: 'application/json' };
  }
}

/**
 * id, table: the machine and the print of its table (machine/print.js).   say(text, ms): a word to the player.
 * → { ready, counting, stale, said, auto, verdict(tape), send(tape), ask() }
 *   said: what the server said of the last tape it was sent: { ok, why, score, scores, seed }, also the event `counted`
 */
export function scoreDesk({ id, table, game, bus, say = () => {} }) {
  let spare = null; // the ticket for the next game: { ticket, seed, ttl, got }
  let mine = null; // the one of the game that is being played
  let last = null; // the last game that was played to its end on a ticket: { ticket, tape }
  let asking = false;
  let stale = null; // the server has another make of the game than this page: nothing is counted until it is loaded again
  const age = (t) => (Date.now() - t.got) / 1000;
  /** The dice for a game that begins now: of a ticket that has not run out. */
  const dice = () => (spare && age(spare) < spare.ttl - 60 ? { seed: spare.seed } : null);

  /** See that a ticket is ready, and not an old one. Not for a page that nobody looks at. */
  async function ask() {
    if (asking || stale || document.hidden || (spare && age(spare) < spare.ttl / 4)) return;
    asking = true;
    try {
      const r = await (await fetch(`${SERVER}/ticket`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ machine: id, game: GAME, table }), credentials: 'omit', cache: 'no-store' })).json();
      if (r.ok) spare = { ticket: r.ticket, seed: r.seed, ttl: r.ttl, got: Date.now() };
      else if (r.stale) stale = r.why;
    } catch { /* no line, no server: it is asked again in a minute, and a game that begins before is not counted */ }
    asking = false;
  }

  /** Send a tape for a ticket, and hear what the server makes of it. A line that drops or a server that is busy is tried again; a tape that is refused is not. */
  async function send(tape = last?.tape, ticket = last?.ticket) {
    if (!tape || !ticket) return null;
    const { body, type } = await pack(tape);
    let r = null;
    for (const wait of [0, 3, 10, 30]) {
      if (wait) await new Promise((ok) => setTimeout(ok, wait * 1000));
      try {
        r = await (await fetch(`${SERVER}/tape`, { method: 'POST', headers: { 'Content-Type': type, 'Pinball-Ticket': ticket.ticket }, body, credentials: 'omit', cache: 'no-store' })).json();
        if (!r.again) break;
      } catch { r = null; }
    }
    r ||= { ok: false, why: 'the score server could not be reached' };
    desk.said = { ok: !!r.ok, why: r.why || null, score: r.score ?? null, scores: r.scores ?? null, seed: tape.seed };
    bus.emit('counted', desk.said);
    say(r.ok ? `Score counted: ${(r.scores || [r.score]).map((n) => n.toLocaleString()).join(' · ')}` : `This score was not counted: ${desk.said.why}`, r.ok ? 3500 : 8000);
    return desk.said;
  }

  // Every way a game begins ends in game.start(): there it is given the dice of the ticket, unless it is given others
  // (a tape that is played again brings its own).
  const start = game.start;
  game.start = function (players = 1, from = null) { return start.call(this, players, from ?? dice()); };
  bus.on('game:start', () => {
    if (game.deaf) return; // a game from a tape is nobody's game
    const counted = !!spare && game.tape?.game.seed === spare.seed;
    mine = counted ? spare : null;
    if (counted || !dice()) spare = null; // taken, or run out
    if (!counted) say(stale ? 'This game is not counted. Load the page again: there is a newer game' : 'This game is not counted: the score server could not be reached', 6000);
    ask();
  }, 'scores');
  bus.on('taped', (e) => {
    if (game.deaf || !mine || e.game.seed !== mine.seed) return;
    const ticket = mine;
    mine = null;
    if (e.game.end !== 'over') return; // given up: there is nothing to count
    last = { ticket, tape: e.game };
    if (desk.auto) send();
  }, 'scores');

  const desk = {
    auto: true, // every game that is over is sent by itself. A check may want to send it by hand
    said: null,
    get ready() { return !!dice(); },
    get counting() { return !!mine; },
    get stale() { return stale; },
    /** What the server said of this game, if it was asked. */
    verdict: (tape) => (tape && desk.said?.seed === tape.seed ? desk.said : null),
    send, ask,
  };
  setInterval(ask, 60e3);
  document.addEventListener('visibilitychange', ask);
  ask();
  return desk;
}
