// The score server (tools/scores-lib.mjs): it hands out the dice for a game, and counts a score only when it has played the
// game's tape again itself. A true tape has to be counted, once; everything else has to be refused, in words that say why.
import { appendFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { player } from '../bots.mjs';
import { gamePrint } from '../game-print.mjs';
import { fileStore, front, lambda, listen, memoryStore, postgresStore, replayer, scoreService } from '../scores-lib.mjs';
import { headlessGame } from '../sim-lib.mjs';

const copy = (o) => JSON.parse(JSON.stringify(o));

/**
 * A bot plays one game with the dice of a ticket, as a page does: → its tape.
 * change(machine): the table is another before it is built. before(sim): something is done to the machine before the game.
 * until: it is given up after so many pictures.
 */
async function play(id, seed, { change = null, before = null, until = -1 } = {}) {
  const g = await headlessGame(id, { seed: 5, tape: true, change });
  before?.(g);
  const bot = player(g, { skill: 0.6, seed: 5 });
  g.game.start(1, { seed });
  for (let n = 0; n < 1200 * 60 && n !== until && !/over|attract/.test(g.game.state.mode); n++) { bot(); g.frame(16667); }
  return g.game.last || g.game.cut('quit');
}

export default async function scores(check) {
  const pool = replayer({ size: 2, waiting: 8 });
  let clock = Date.parse('2026-01-01T12:00:00Z'); // the server's clock, moved by hand: a bot plays two minutes in a moment
  const now = () => clock;
  const later = (secs) => { clock += secs * 1000; };
  const secret = 'the key of the checks';
  const game = await gamePrint();
  const table = (await headlessGame('classic', { tape: true })).game.taped.table;
  let rolls = 0; // here the dice are the same every time, so that the games are: a check that fails can be looked at again
  const service = (more = {}) => scoreService({ secret, store: memoryStore(), replay: pool, now, dice: () => 2026 + 7919 * rolls++, ...more });
  const s = service();
  const ticket = (svc = s) => svc.issue({ machine: 'classic', game, table });
  /** A ticket, the game a bot plays with its dice, and the clock moved on by as long as that game took. */
  const game1 = async (svc = s) => {
    const t = await ticket(svc);
    const played = await play('classic', t.seed);
    later(played.result.secs + 30);
    return [t.ticket, played];
  };

  // a ticket, a game with its dice, and the tape that comes back
  {
    const chance = scoreService({ secret, replay: pool });
    const [a, b] = [await ticket(chance), await ticket(chance)];
    check('scores: a ticket is dice of the server\'s own choosing for one game on one machine', a.ok && b.ok && Number.isInteger(a.seed) && a.seed >= 0 && a.seed <= 0xffffffff && a.seed !== b.seed && a.ticket !== b.ticket && a.machine === 'classic' && a.ttl === 3600 && !a.ticket.includes(secret), `the dice ${a.seed} and ${b.seed}, good for ${a.ttl} s`);
  }
  const t1 = await ticket();
  const t2 = await ticket();
  const tape = await play('classic', t1.seed);
  later(tape.result.secs + 30);
  {
    const lie = copy(tape);
    lie.result.score += 1e6;
    lie.result.scores[0] += 1e6;
    const high = await s.submit(t1.ticket, lie);
    const none = (await s.top('classic')).length;
    const good = await s.submit(t1.ticket, tape);
    const top = await s.top('classic');
    const twice = await s.submit(t1.ticket, tape);
    check('scores: a tape with a higher score than was played is refused, and nothing is written down', !high.ok && high.status === 422 && /the tape says/.test(high.why) && none === 0, high.why);
    check('scores: the true tape is counted, with the score that came out on the server; that the lie was refused has not used the ticket up', good.ok && good.status === 200 && good.score === tape.result.score && top.length === 1 && top[0].score === tape.result.score && top[0].machine === 'classic' && top[0].secs === tape.result.secs && !('ticket' in top[0]), `${good.score} in ${good.ms} ms. ${good.why || ''}`);
    check('scores: a ticket counts once: the same tape sent again is refused', !twice.ok && twice.status === 409 && /counted already/.test(twice.why) && (await s.top('classic')).length === 1, twice.why);
  }

  // dice of the player's own, and a tape for another machine
  const tape2 = await play('classic', t2.seed);
  {
    const bunnies = (await headlessGame('moon-bunnies', { tape: true })).game.taped.table;
    const tb = await s.issue({ machine: 'moon-bunnies', game, table: bunnies });
    later(Math.max(tape.result.secs, tape2.result.secs) + 30);
    const other = await s.submit(t2.ticket, tape); // played with the dice of another ticket
    const claimed = await s.submit(t2.ticket, { ...copy(tape), seed: t2.seed }); // and it says it had these
    const elsewhere = await s.submit(tb.ticket, tape);
    const renamed = await s.submit(tb.ticket, { ...copy(tape), machine: 'moon-bunnies', seed: tb.seed, table: bunnies });
    check('scores: a tape that was played with other dice than its ticket\'s is refused, and so is one that only says it had them', !other.ok && /dice of its ticket/.test(other.why) && !claimed.ok && claimed.status === 422, `${other.why} | ${claimed.why}`);
    check('scores: a tape of another machine than the ticket\'s is refused, and so is one that only says it is of that machine', tb.ok && !elsewhere.ok && /its ticket is for "moon-bunnies"/.test(elsewhere.why) && !renamed.ok, `${elsewhere.why} | ${renamed.why}`);
    const [a, b] = await Promise.all([s.submit(t2.ticket, tape2), s.submit(t2.ticket, tape2)]);
    check('scores: the same ticket sent twice at the same moment is counted once', [a, b].filter((r) => r.ok).length === 1 && [a, b].some((r) => r.status === 409) && (await s.top('classic')).length === 2, [a, b].map((r) => r.why || 'counted').join(' | '));
  }

  // more than the server is willing to read or to play
  {
    const size = JSON.stringify(tape2).length;
    const tight = await service({ bounds: { bytes: size - 1 } }).submit(t2.ticket, tape2);
    const roomy = service({ bounds: { bytes: size + 1000 } });
    const bomb = await roomy.submit(t2.ticket, gzipSync(JSON.stringify(tape2) + ' '.repeat(size + 2000)));
    const zipped = await roomy.submit(t2.ticket, gzipSync(JSON.stringify(tape2)));
    check('scores: a tape that is larger than the server reads is refused unread, and so is a small one that is large when it is unzipped', !tight.ok && tight.status === 413 && /more than the \d+ that are read/.test(tight.why) && !bomb.ok && /when it is unzipped/.test(bomb.why), `${tight.why} | ${bomb.why}`);
    check('scores: a tape may come zipped', zipped.ok && zipped.score === tape2.result.score, zipped.why || `${gzipSync(JSON.stringify(tape2)).length} bytes for ${size}`);
    const brief = service({ ttl: 60 });
    const tb = await ticket(brief);
    const long = await play('classic', tb.seed);
    later(50);
    const over = await brief.submit(tb.ticket, long);
    later(20);
    const late = await brief.submit(tb.ticket, long);
    check('scores: a game that is longer than a ticket lasts is not played, and a ticket that has run out is refused', !over.ok && /minutes long/.test(over.why) && !late.ok && late.status === 410 && /ran out/.test(late.why), `${over.why} | ${late.why}`);
  }
  {
    const t3 = await ticket();
    const tape3 = await play('classic', t3.seed);
    later(20);
    const fast = await s.submit(t3.ticket, tape3);
    later(tape3.result.secs);
    const then = await s.submit(t3.ticket, tape3);
    check('scores: a game cannot be longer than the time since its ticket was given out; when that time has passed, it counts', !fast.ok && /faster than the clock/.test(fast.why) && then.ok, fast.why);
  }

  // another make of the table, or of the game
  {
    const t = await ticket();
    const rich = (m) => { m.layout = { ...m.layout, bumpers: m.layout.bumpers.map((b) => ({ ...b, points: 5000 })) }; }; // every bumper pays fifty times as much
    const made = await play('classic', t.seed, { change: rich });
    later(made.result.secs + 30);
    const other = await s.submit(t.ticket, made);
    const disguised = await s.submit(t.ticket, { ...copy(made), table });
    check('scores: a tape from another make of the table is refused, and one that says it is of this make is found out when it is played', made.table !== table && !other.ok && /another make of "classic"/.test(other.why) && !disguised.ok && disguised.status === 422, `${other.why} | ${disguised.why}`);
    const [oldTable, oldGame, gone] = [await s.issue({ machine: 'classic', game, table: made.table }), await s.issue({ machine: 'classic', game: '0123456789abcdef', table }), await s.issue({ machine: 'no-such-machine', game, table })];
    check('scores: a page with another make of the table or of the game gets no ticket and is told to load anew, before anybody plays', !oldTable.ok && oldTable.stale && oldTable.status === 409 && !oldGame.ok && oldGame.stale && !gone.ok && gone.status === 404, `${oldTable.why} | ${oldGame.why} | ${gone.why}`);
  }

  // only a whole game on the machine as it comes, unless the server is set otherwise
  {
    const [t5, t6, t7] = [await ticket(), await ticket(), await ticket()];
    const off = await play('classic', t5.seed, { before: (g) => g.plugins.disable('ball-save') });
    const gifted = await play('classic', t6.seed, { before: (g) => { g.game.gift = true; } });
    const half = await play('classic', t7.seed, { until: 900 });
    later(Math.max(off.result.secs, gifted.result.secs) + 30);
    const [noOff, noGift, noHalf] = [await s.submit(t5.ticket, off), await s.submit(t6.ticket, gifted), await s.submit(t7.ticket, half)];
    const lax = service({ policy: { changed: true, gift: true } });
    const [yesOff, yesGift] = [await lax.submit(t5.ticket, off), await lax.submit(t6.ticket, gifted)];
    check('scores: a game with a plugin switched off, or with an extra ball from the game before, is not counted', !noOff.ok && /as it comes: .*ball-save off/.test(noOff.why) && gifted.gift === true && !noGift.ok && /extra ball from the match/.test(noGift.why), `${noOff.why} | ${noGift.why}`);
    check('scores: unless the server is set to count such games', yesOff.ok && yesGift.ok, `${yesOff.why || yesOff.score} | ${yesGift.why || yesGift.score}`);
    check('scores: a game that was given up is not counted', half.end === 'quit' && !noHalf.ok && /played to its end/.test(noHalf.why), noHalf.why);
  }

  // tickets nobody gave out
  {
    const t = await ticket();
    const [body, sign] = t.ticket.split('.');
    const said = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    const edited = `${Buffer.from(JSON.stringify({ ...said, seed: tape.seed })).toString('base64url')}.${sign}`; // dice that were tried at home
    const foreign = (await ticket(service({ secret: 'another key' }))).ticket;
    const all = [await s.submit(edited, tape), await s.submit(foreign, tape), await s.submit('no ticket at all', tape), await s.submit(undefined, tape), await s.submit(`${body}.`, tape)];
    check('scores: a ticket that was rewritten to other dice, one of another server and one that is none are refused', said.seed === t.seed && all.every((r) => !r.ok && r.status === 403 && /not a ticket of this server/.test(r.why)), all.map((r) => r.status).join(' '));
  }

  // a tape that takes too long, and more tapes than can be played at once
  {
    const one = replayer({ size: 1, waiting: 0 });
    const [a, b] = [await game1(), await game1()];
    const slow = await service({ replay: one, bounds: { ms: 1 } }).submit(...a);
    const calm = service({ replay: one });
    const both = await Promise.all([calm.submit(...a), calm.submit(...b)]);
    const turned = both.find((r) => !r.ok);
    const again = await calm.submit(...(both[0].ok ? b : a));
    await one.close();
    check('scores: a tape that takes longer to play than the server gives it is stopped', !slow.ok && /took longer than 0.001 s/.test(slow.why), slow.why);
    check('scores: when more tapes come than are played at once, one is told to come back, and then it is counted', both.filter((r) => r.ok).length === 1 && turned?.status === 503 && turned.again === true && again.ok, `${turned?.why} | then ${again.ok ? 'counted' : again.why}`);
  }

  // over HTTP: through the door of plain Node, and as a Lambda is asked
  {
    const web = service();
    const door = await listen(front(web, { site: 'https://example.com' }), { port: 0 });
    try {
      const post = async (path, body, headers = {}) => { const r = await fetch(door.url + path, { method: 'POST', body, headers }); return { status: r.status, ...(await r.json()) }; };
      const t = await post('/pinball/scores/ticket', JSON.stringify({ machine: 'classic', game, table }), { 'content-type': 'application/json' });
      const played = await play('classic', t.seed);
      later(played.result.secs + 30);
      const counted = await post('/pinball/scores/tape', gzipSync(JSON.stringify(played)), { 'content-type': 'application/gzip', 'pinball-ticket': t.ticket });
      const top = await (await fetch(`${door.url}/pinball/scores/top?machine=classic&n=5`)).json();
      const large = await post('/ticket', 'x'.repeat(5000), { 'content-type': 'application/json' });
      const lost = await fetch(`${door.url}/somewhere`);
      check('scores: over HTTP a page gets a ticket, sends its tape with it and the score is counted, behind whatever address the server stands', t.status === 200 && t.ok && counted.status === 200 && counted.ok && counted.score === played.result.score && top.scores?.[0]?.score === played.result.score, counted.why || `${counted.score}`);
      check('scores: more than is read is not taken off the line, and there is nothing else to ask for', large.status === 413 && !large.ok && lost.status === 404, `${large.why}`);
    } finally { await door.close(); }

    const answer = front(web, { site: 'https://example.com', rate: { ticket: 2 } });
    const ask = (origin, address = '203.0.113.7') => answer({ method: 'POST', path: '/ticket', headers: { origin }, body: Buffer.from(JSON.stringify({ machine: 'classic', game, table })), address });
    const [ours, theirs, third] = [await ask('https://example.com'), await ask('https://elsewhere.example'), await ask('https://example.com')];
    const neighbour = await ask('https://example.com', '203.0.113.8');
    const pre = await answer({ method: 'OPTIONS', path: '/tape', headers: { origin: 'https://example.com' } });
    check('scores: a browser lets only pages of the site that was named read the answers', ours.headers['access-control-allow-origin'] === 'https://example.com' && !('access-control-allow-origin' in theirs.headers) && pre.status === 204 && /pinball-ticket/.test(pre.headers['access-control-allow-headers']), `${ours.headers['access-control-allow-origin']}`);
    check('scores: an address that asks too often is told to wait, and its neighbour is not', ours.status === 200 && theirs.status === 200 && third.status === 429 && neighbour.status === 200, `${third.status}: ${JSON.parse(third.body).why}`);

    const handler = lambda(front(web));
    const event = (path, headers, body, zipped = false) => ({ requestContext: { http: { method: 'POST', sourceIp: '203.0.113.9' } }, rawPath: path, rawQueryString: '', headers, body: zipped ? body.toString('base64') : body, isBase64Encoded: zipped });
    const l1 = await handler(event('/pinball/scores/ticket', { 'content-type': 'application/json' }, JSON.stringify({ machine: 'classic', game, table })));
    const lt = JSON.parse(l1.body);
    const played = await play('classic', lt.seed);
    later(played.result.secs + 30);
    const l2 = await handler(event('/pinball/scores/tape', { 'content-type': 'application/gzip', 'pinball-ticket': lt.ticket }, gzipSync(JSON.stringify(played)), true));
    check('scores: asked as a Lambda is asked, it answers the same', l1.statusCode === 200 && lt.ok && l2.statusCode === 200 && JSON.parse(l2.body).score === played.result.score, l2.body.slice(0, 120));
  }

  // where scores are written down
  {
    const dir = await mkdtemp(join(tmpdir(), 'pinball-scores-'));
    try {
      const path = join(dir, 'kept', 'scores.jsonl');
      const [a, b] = [await game1(), await game1()];
      const first = await service({ store: await fileStore(path) }).submit(...a);
      await appendFile(path, '{"ticket":"cut o'); // the server stopped in the middle of a line
      const store = await fileStore(path);
      const again = await service({ store }).submit(...a);
      const more = await service({ store }).submit(...b);
      const top = await (await fileStore(path)).top('classic');
      check('scores: scores kept in a file are still there when the server starts again, and so is which tickets were counted', first.ok && !again.ok && /counted already/.test(again.why) && more.ok && top.length === 2 && top[0].score === Math.max(a[1].result.score, b[1].result.score), `${top.map((r) => r.score).join(', ')}. ${again.why} ${more.why || ''}`);
    } finally { await rm(dir, { recursive: true, force: true }); }
    const asked = [];
    const sql = postgresStore(async (text) => { asked.push(text.trim().split(/\s+/).slice(0, 2).join(' ')); return []; });
    const row = { ticket: 'a', machine: 'classic', score: 1, scores: [1], players: 1, secs: 1, steps: 1, seed: 1, table: 't', game: 'g', changed: [], gift: false, at: new Date(clock).toISOString() };
    let named = null;
    try { postgresStore(async () => [], { table: 'scores; drop table players' }); } catch (e) { named = e.message; }
    check('scores: in Postgres a ticket that is there already writes nothing, and a table has to have a plain name', (await sql.add(row)) === false && (await sql.has('a')) === false && asked.join() === 'insert into,select 1' && !!named, named || '');
  }
  await pool.close();
}
