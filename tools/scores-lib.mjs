// Scores that count. A score server hands out the dice for a game (a ticket) and takes the game's tape back
// (src/core/tape.js); it plays the tape again itself (tape-lib.mjs) and only then writes the score down. So a score is what
// came out on the server, never what a page says it was.
//
//   const service = scoreService({ secret, store });
//   const t = await service.issue({ machine, game, table });   → { ok, ticket, seed, ttl }    the page starts its game with this seed
//   const v = await service.submit(t.ticket, tape);            → { ok, score, scores, secs }  or { ok: false, why }
//
// A ticket is the seed, a number of its own, the machine, the prints of the table and of the game, and the time it runs
// out, signed with the server's key. Nothing is kept for a ticket that is given out; a ticket is used up when a score is
// written down for it, and a tape that is refused does not use it up. Whatever a player sent is read and played on another
// thread (scores-worker.mjs), a few at a time, each for a limited time.
//
// front() makes the two operations answer HTTP, wherever that comes from; listen() is a door for it in plain Node, and
// lambda() one for an AWS Lambda behind the site's own address. Nothing here loads the game: that happens on the worker.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { Worker } from 'node:worker_threads';
import { gamePrint } from './game-print.mjs';
import { listMachineIds } from './machines-lib.mjs';

/** What a game may be and still count: with plugins switched or set otherwise than the machine comes, with an extra ball from the game before. */
export const POLICY = { changed: false, gift: false };
/** bytes: the longest tape that is read, as it is sent and unzipped. ms: the longest one tape is played. slack: seconds a game may be longer than its ticket is old. */
export const BOUNDS = { bytes: 8e6, ms: 20000, slack: 5 };

// ---- tickets --------------------------------------------------------------------
const b64 = (bytes) => Buffer.from(bytes).toString('base64url');
const mark = (key, text) => createHmac('sha256', key).update(text).digest();
const seal = (key, what) => { const body = b64(JSON.stringify(what)); return `${body}.${b64(mark(key, body))}`; };
/** What a ticket says, if this key signed it: else null. */
function unseal(key, ticket) {
  if (typeof ticket !== 'string' || ticket.length > 1024) return null;
  const [body, sign, more] = ticket.split('.');
  if (!body || !sign || more !== undefined) return null;
  const [got, want] = [Buffer.from(sign, 'base64url'), mark(key, body)];
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
}
const span = (ms) => (ms < 90e3 ? `${Math.ceil(ms / 1000)} s` : `${Math.round(ms / 60e3)} minutes`);

// ---- playing tapes again, off the thread that answers -----------------------------
/**
 * size: so many are played at once. waiting: so many more may wait for their turn; whoever comes then is told to come back.
 * memory: MB one of them may take. run(job, ms) → what the worker says, { ok: false, slow: true, why } if it took longer
 * than ms and was stopped, or { busy: true }.
 */
export function replayer({ size = 2, waiting = 8, memory = 512 } = {}) {
  const all = new Set();
  const idle = [];
  const queue = [];
  let closed = false;
  const drop = (w) => { all.delete(w); if (idle.includes(w)) idle.splice(idle.indexOf(w), 1); };
  function start(task) {
    let w = idle.pop();
    if (!w) {
      const made = (w = new Worker(new URL('./scores-worker.mjs', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: memory } }));
      made.unref(); // a server that is otherwise done does not stay up for it
      made.on('error', () => {}); // one that breaks is gone, whether it had a tape or was waiting for one: see `exit`
      made.on('exit', () => drop(made));
      all.add(made);
    }
    let timer = null;
    const heard = { message: (said) => end(said, true), error: (e) => end({ ok: false, why: `it could not be played again: ${e.message}` }, false), exit: () => end({ ok: false, why: 'it could not be played again: the thread that played it stopped' }, false) };
    const end = (said, keep) => {
      if (!timer) return;
      timer = clearTimeout(timer) ?? null;
      for (const n of Object.keys(heard)) w.off(n, heard[n]);
      if (keep && !closed) idle.push(w); else { drop(w); w.terminate(); } // its place is free from this moment, not from when it is gone
      task.ok(said);
      const next = queue.shift();
      if (next) start(next);
    };
    timer = setTimeout(() => end({ ok: false, slow: true, why: `it took longer than ${task.ms / 1000} s to play again, and was stopped` }, false), task.ms);
    for (const n of Object.keys(heard)) w.on(n, heard[n]);
    w.postMessage(task.job, task.job.bytes ? [task.job.bytes.buffer] : []);
  }
  return {
    run: (job, ms = BOUNDS.ms) => new Promise((ok) => {
      const task = { job, ms, ok };
      if (closed) ok({ busy: true });
      else if (idle.length || all.size < size) start(task);
      else if (queue.length < waiting) queue.push(task);
      else ok({ busy: true });
    }),
    close() {
      closed = true;
      for (const task of queue.splice(0)) task.ok({ busy: true });
      return Promise.all([...all].map((w) => w.terminate()));
    },
  };
}

// ---- where scores are written down ------------------------------------------------
// A store: has(ticket) → whether a score stands for it; add(row) → false if one does (and then nothing is written: this,
// and nothing else, is what makes a ticket count once); top(machine, n) → the best of a machine. A row:
//   { ticket, machine, score, scores, players, secs, steps, seed, table, game, changed, gift, at }
const shown = ({ machine, score, scores, players, secs, at }) => ({ machine, score, scores, players, secs, at });

/** In memory: for the checks, and for trying it out. */
export function memoryStore(rows = []) {
  const by = new Map(rows.map((r) => [r.ticket, r]));
  return {
    has: async (ticket) => by.has(ticket),
    add: async (row) => !by.has(row.ticket) && !!by.set(row.ticket, row),
    top: async (machine, n = 10) => [...by.values()].filter((r) => r.machine === machine).sort((a, b) => b.score - a.score || (a.at < b.at ? -1 : 1)).slice(0, n).map(shown),
  };
}

/** A file, one score to a line (JSON): for one server on one computer. */
export async function fileStore(path) {
  const text = await readFile(path, 'utf8').catch((e) => { if (e.code === 'ENOENT') return ''; throw e; });
  const rows = [];
  for (const line of text.split('\n')) if (line) try { rows.push(JSON.parse(line)); } catch { /* a line that was cut off when the server stopped */ }
  const mem = memoryStore(rows);
  await mkdir(dirname(path), { recursive: true });
  let last = Promise.resolve();
  let lead = text && !text.endsWith('\n') ? '\n' : ''; // after a line that was cut off, a new one begins
  const add = async (row) => {
    if (await mem.has(row.ticket)) return false;
    await appendFile(path, `${lead}${JSON.stringify(row)}\n`);
    lead = '';
    return mem.add(row);
  };
  return { ...mem, add: (row) => (last = last.catch(() => {}).then(() => add(row))) };
}

const SQL_NAME = /^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)?$/;
/**
 * A table in Postgres. query(text, values) → the rows, with whatever driver: for `pg`, (t, v) => pool.query(t, v).then((r) => r.rows).
 * The ticket is the table's key, so of two servers that take the same ticket at the same moment one is told no.
 */
export function postgresStore(query, { table = 'pinball_scores' } = {}) {
  if (!SQL_NAME.test(table)) throw new Error(`"${table}" is no name for a table: small letters, digits and _, with a schema before a dot if you like`);
  return {
    /** Make the table, where there is none. */
    async setup() {
      await query(`create table if not exists ${table} (
        ticket text primary key, machine text not null, score bigint not null, scores bigint[] not null, players smallint not null,
        secs integer not null, steps bigint not null, seed bigint not null, table_print text not null, game_print text not null,
        changed text[] not null default '{}', gift boolean not null default false, at timestamptz not null default now())`);
      await query(`create index if not exists ${table.replace('.', '_')}_top on ${table} (machine, score desc, at)`);
    },
    has: async (ticket) => (await query(`select 1 from ${table} where ticket = $1`, [ticket])).length > 0,
    add: async (r) => (await query(
      `insert into ${table} (ticket, machine, score, scores, players, secs, steps, seed, table_print, game_print, changed, gift, at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) on conflict (ticket) do nothing returning ticket`,
      [r.ticket, r.machine, r.score, r.scores, r.players, r.secs, r.steps, r.seed, r.table, r.game, r.changed, r.gift, r.at],
    )).length === 1,
    top: async (machine, n = 10) => (await query(`select machine, score, scores, players, secs, at from ${table} where machine = $1 order by score desc, at limit $2`, [machine, n]))
      .map((r) => ({ machine: r.machine, score: Number(r.score), scores: r.scores.map(Number), players: r.players, secs: r.secs, at: new Date(r.at).toISOString() })),
  };
}

/** 'memory', the address of a Postgres (postgres://user@db.example.com/arcade), or the name of a file. → a store, with close(). */
export async function openStore(where = 'memory', { table } = {}) {
  if (where === 'memory') return memoryStore();
  if (!/^postgres(ql)?:\/\//.test(where)) return fileStore(where);
  const { default: pg } = await import('pg').catch(() => { throw new Error('scores in Postgres need the package "pg": npm install pg'); });
  const pool = new pg.Pool({ connectionString: where, max: 4 });
  return { ...postgresStore((text, values) => pool.query(text, values).then((r) => r.rows), { table }), close: () => pool.end() };
}

// ---- the two operations -------------------------------------------------------------
/**
 * secret: the key tickets are signed with. Every server that is to take the tickets of another needs the same one; without
 *         one a key is made up, and the tickets are worth nothing once this process is gone.
 * store:  where scores are written down (above).       ttl: seconds a ticket is good for, from the moment it is given out to
 *         the moment its tape comes back, so also the longest game that counts.
 * policy: see POLICY.   bounds: see BOUNDS.   replay: a replayer() of your own.   now: the clock, in ms.
 * dice:   where the seeds come from: chance, as it comes. The checks bring their own, to see the same games every time.
 * Every answer has `status`, the number HTTP has for it: 200 also for a tape that was looked at and is not counted, 4xx for
 * a ticket that is none, has run out or has been counted, 413 for too much, 503 when it should be asked again.
 */
export function scoreService({ secret = null, store = memoryStore(), ttl = 3600, policy = {}, bounds = {}, replay = null, now = Date.now, dice = () => randomBytes(4).readUInt32BE(0) } = {}) {
  const key = secret ? Buffer.from(secret) : randomBytes(32);
  const rules = { ...POLICY, ...policy };
  const lim = { ...BOUNDS, ...bounds };
  const run = replay || replayer();
  const game = gamePrint();
  const machines = listMachineIds().then((ids) => new Set(['classic', ...ids]));
  const tables = new Map(); // machine → the print of its table here: worked out once, by a worker
  const checking = new Set(); // tickets whose tape is being played this moment
  const no = (status, why, more = {}) => ({ ok: false, status, why, ...more });
  const busy = () => no(503, 'the score server has too much to do right now: ask again in a moment', { again: true });

  async function tableOf(machine) {
    if (!tables.has(machine)) tables.set(machine, run.run({ kind: 'table', machine }, lim.ms).then((r) => r.table || (tables.delete(machine), null)));
    return tables.get(machine);
  }

  /**
   * The dice for one game on this machine. game, table: the prints the page has of itself (import.meta.env.VITE_GAME, and
   * machine/print.js): a page of another make is told so now, and not after its player's best game.
   */
  async function issue({ machine, game: theirs, table } = {}) {
    if (typeof machine !== 'string' || !(await machines).has(machine)) return no(404, `there is no machine "${String(machine).slice(0, 40)}" here`);
    const mine = await game;
    if (theirs !== mine) return no(409, 'this page is of another make of the game than the score server: load the page again', { stale: true });
    const here = await tableOf(machine);
    if (!here) return busy();
    if (table !== here) return no(409, `this page has another make of "${machine}" than the score server: load the page again`, { stale: true });
    const at = now();
    const seed = dice();
    return { ok: true, status: 200, ticket: seal(key, { v: 1, id: b64(randomBytes(16)), machine, seed, table, game: mine, at, until: at + ttl * 1000 }), seed, machine, ttl };
  }

  /** tape: as the page sends it: the bytes of its JSON, zipped (gzip) or not; a text or the game itself will do as well. */
  async function submit(ticket, tape) {
    const t = unseal(key, ticket);
    if (!t || t.v !== 1) return no(403, 'this is not a ticket of this server');
    const at = now();
    if (at > t.until) return no(410, `the ticket ran out ${span(at - t.until)} ago: a game has ${Math.round(ttl / 60)} minutes from the moment its ticket is given out`);
    if (t.game !== (await game)) return no(409, 'the game on the score server has changed since this ticket was given out', { stale: true });
    if (await store.has(t.id)) return no(409, 'this ticket has been counted already');
    if (checking.has(t.id)) return no(409, 'a tape for this ticket is being checked right now');
    if (tape == null) return no(400, 'no tape was sent');
    const sent = tape instanceof Uint8Array ? tape : Buffer.from(typeof tape === 'string' ? tape : JSON.stringify(tape));
    if (!sent.length) return no(400, 'no tape was sent');
    if (sent.length > lim.bytes) return no(413, `the tape is ${sent.length} bytes, more than the ${lim.bytes} that are read`);
    checking.add(t.id);
    try {
      const v = await run.run({ kind: 'tape', bytes: new Uint8Array(sent), ticket: { machine: t.machine, seed: t.seed, table: t.table, at: t.at }, now: at, policy: rules, limits: { bytes: lim.bytes, secs: ttl, slack: lim.slack } }, lim.ms);
      if (v.busy) return busy();
      if (!v.ok) return no(200, v.why); // it was asked properly, and the answer is no: nothing for a browser to note as an error
      const row = { ticket: t.id, machine: t.machine, score: v.score, scores: v.scores, players: v.scores.length, secs: v.secs, steps: v.steps, seed: t.seed, table: t.table, game: t.game, changed: v.changed, gift: v.gift, at: new Date(at).toISOString() };
      if (!(await store.add(row))) return no(409, 'this ticket has been counted already');
      return { ok: true, status: 200, machine: row.machine, score: row.score, scores: row.scores, secs: row.secs, ms: v.ms };
    } finally {
      checking.delete(t.id);
    }
  }

  return {
    issue, submit, ttl, policy: rules, bounds: lim,
    /** The best scores of a machine that were counted: [{ machine, score, scores, players, secs, at }]. */
    top: (machine, n = 10) => store.top(String(machine), Math.max(1, Math.min(100, Math.floor(n) || 10))),
    close: async () => { await run.close(); await store.close?.(); },
  };
}

// ---- over HTTP ----------------------------------------------------------------------
/**
 * The service as something that answers HTTP: answer({ method, path, query, headers, body, address }) → { status, headers, body }.
 *   POST …/ticket   { machine, game, table }                   → { ok, ticket, seed, ttl }
 *   POST …/tape     the tape, with the header Pinball-Ticket    → { ok, score, scores, secs } or { ok: false, why }
 *   GET  …/top?machine=classic&n=10                             → { ok, scores: [...] }
 * Only the last word of the path is looked at, so it can stand behind any address. headers: with small letters.
 * site:  the pages that may ask from another address than the server's own: 'https://example.com', several with commas, or '*'.
 * proxy: so many proxies of your own stand in front, and the asker's address is that far from the end of X-Forwarded-For.
 * rate:  so often one address may ask in a minute. One server counts for itself only: where there are many (Lambda), the
 *        platform has to hold askers back.          log(line): one for every ticket and tape.
 */
export function front(service, { site = null, proxy = 0, rate = { ticket: 30, tape: 12, top: 60 }, log = null } = {}) {
  const sites = site ? String(site).split(',').map((s) => s.trim().replace(/\/$/, '')) : [];
  const seen = new Map(); // "ticket 203.0.113.7" → { n, from }
  const allow = (kind, who) => {
    const most = rate?.[kind];
    if (!most) return true;
    const t = Date.now();
    const k = `${kind} ${who}`;
    let s = seen.get(k);
    if (!s || t - s.from >= 60e3) {
      if (seen.size > 20000) for (const [old, o] of seen) if (t - o.from >= 60e3) seen.delete(old);
      if (seen.size > 20000) seen.clear();
      seen.set(k, (s = { n: 0, from: t }));
    }
    return ++s.n <= most;
  };
  const word = (path) => String(path).replace(/\/+$/, '').split('/').pop();
  const kindOf = (method, path) => (method === 'POST' && /^(ticket|tape)$/.test(word(path)) ? word(path) : method === 'GET' && word(path) === 'top' ? 'top' : null);
  const cap = (method, path) => (kindOf(method, path) === 'tape' ? service.bounds.bytes : 2048);

  async function answer({ method = 'GET', path = '/', query = '', headers = {}, body = null, address = '', tooBig = false }) {
    const from = headers.origin;
    const cors = sites.includes('*') ? { 'access-control-allow-origin': '*' } : from && sites.includes(from) ? { 'access-control-allow-origin': from, vary: 'Origin' } : {};
    const say = (status, said, more = {}) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors, ...more }, body: JSON.stringify(said) });
    if (method === 'OPTIONS') return { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, pinball-ticket', 'access-control-max-age': '600' }, body: '' };
    const kind = kindOf(method, path);
    if (!kind) return say(404, { ok: false, why: 'here is POST ticket, POST tape and GET top' });
    const who = (proxy && String(headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean).at(-proxy)) || address;
    if (!allow(kind, who)) return say(429, { ok: false, why: 'this address has asked too often: wait a minute', again: true }, { 'retry-after': '60' });
    if (tooBig || (body?.length || 0) > cap(method, path)) return say(413, { ok: false, why: `more than the ${cap(method, path)} bytes that are read was sent` });
    let r;
    try {
      if (kind === 'ticket') {
        let asked = null;
        try { asked = JSON.parse(Buffer.from(body || '').toString('utf8')); } catch { /* said below */ }
        if (!asked || typeof asked !== 'object') return say(400, { ok: false, why: 'ask with { machine, game, table } as JSON' });
        r = await service.issue(asked);
      } else if (kind === 'tape') r = await service.submit(headers['pinball-ticket'], body);
      else {
        const q = new URLSearchParams(query);
        r = { ok: true, status: 200, scores: await service.top(q.get('machine') || 'classic', +q.get('n')) };
      }
    } catch (e) {
      log?.(`${kind}  ${who}  FAILED  ${e.message}`);
      return say(500, { ok: false, why: 'the score server could not do it', again: true });
    }
    const { status, ...said } = r;
    if (kind !== 'top') log?.(`${kind}  ${who}  ${r.ok ? (kind === 'ticket' ? `given out for ${r.machine}` : `COUNTED  ${r.machine}  ${r.scores.join(' · ')}  played again in ${r.ms} ms`) : `${kind === 'tape' ? 'NOT COUNTED' : 'refused'} (${status})  ${r.why}`}`);
    return say(status, said, r.again ? { 'retry-after': '5' } : {});
  }
  return Object.assign(answer, { cap });
}

/** A door of plain Node for it. → { url, port, close() }. More than the service reads is not taken off the line. */
export function listen(answer, { port = 8787, host = '127.0.0.1' } = {}) {
  const read = (req, cap) => new Promise((ok) => {
    if (+req.headers['content-length'] > cap) return ok(null);
    const parts = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > cap) { req.removeAllListeners('data'); req.pause(); ok(null); } else parts.push(c);
    });
    req.on('end', () => ok(Buffer.concat(parts)));
    req.on('error', () => ok(null));
  });
  const server = createServer(async (req, res) => {
    let r;
    try {
      const url = new URL(req.url, 'http://localhost');
      const body = await read(req, answer.cap(req.method, url.pathname));
      r = await answer({ method: req.method, path: url.pathname, query: url.search.slice(1), headers: req.headers, body, address: req.socket.remoteAddress || '', tooBig: body === null });
    } catch {
      r = { status: 400, headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ ok: false, why: 'this cannot be read' }) };
    }
    if (r.status === 413) res.setHeader('connection', 'close'); // the rest of it is not waited for
    res.writeHead(r.status, r.headers);
    res.end(r.body, () => { if (r.status === 413) req.destroy(); });
  });
  Object.assign(server, { requestTimeout: 30e3, headersTimeout: 10e3 }); // nobody holds a line open by sending slowly
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => {
      const at = server.address();
      ok({ url: `http://${at.family === 'IPv6' ? `[${at.address}]` : at.address}:${at.port}`, port: at.port, close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) });
    });
  });
}

/** A door for an AWS Lambda with a function URL, or behind an HTTP API: export const handler = lambda(front(service, …)). */
export const lambda = (answer) => async (event) => {
  const http = event.requestContext?.http || {};
  const body = event.body ? Buffer.from(event.body, event.isBase64Encoded ? 'base64' : 'utf8') : null;
  const r = await answer({ method: http.method, path: event.rawPath || '/', query: event.rawQueryString || '', headers: event.headers || {}, body, address: http.sourceIp || '' });
  return { statusCode: r.status, headers: r.headers, body: r.body };
};
