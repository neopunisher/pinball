// The score server (scores-lib.mjs) on this computer: it hands out the dice for a game and counts a score once it has played
// the game's tape again itself.
//   npm run scores                    on http://127.0.0.1:8787, scores in tapes/scores.jsonl
//   --port 8787  --host 127.0.0.1
//   --store memory | scores.jsonl | postgres://user@db.example.com/arcade     where scores are written down (or SCORES_STORE,
//                                     which keeps a password out of the list of running programs)   --table pinball_scores
//   --setup            make that table in Postgres, and stop
//   --site https://example.com        pages of this site may ask (several with commas, or '*' for any). Not needed where the
//                                     server stands behind the page's own address
//   --proxy 1          so many proxies of your own stand in front: an asker's address is then taken from X-Forwarded-For
//   --ttl 3600         seconds a ticket is good for, from the moment it is given out to its tape coming back
//   --rate 30,12       tickets and tapes one address may ask for in a minute (0: as many as it likes)
//   --allow changed,gift              also count games with plugins switched or set otherwise, or with an extra ball from the game before
//   SCORES_SECRET      the key tickets are signed with: long and made by chance (openssl rand -hex 32). Without it one is made
//                      up, and tickets are worth nothing after a restart
// A page asks it when it is built or served with VITE_SCORES=http://127.0.0.1:8787 (see the README, "Scores that count").
import { pathToFileURL } from 'node:url';
import { front, listen, openStore, scoreService } from './scores-lib.mjs';
import { gamePrint } from './game-print.mjs';

/** What the command line and the surroundings say, as scoreService() and front() take it. */
export function settings(args = [], env = process.env) {
  const opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args[i + 1]; };
  const allow = String(opt('allow', env.SCORES_ALLOW || '')).split(',');
  const [tickets, tapes] = String(opt('rate', env.SCORES_RATE || '30,12')).split(',').map(Number);
  return {
    store: opt('store', env.SCORES_STORE || 'tapes/scores.jsonl'),
    table: opt('table', env.SCORES_TABLE),
    secret: env.SCORES_SECRET || null,
    ttl: +opt('ttl', env.SCORES_TTL || 3600),
    policy: { changed: allow.includes('changed'), gift: allow.includes('gift') },
    site: opt('site', env.SCORES_SITE || null),
    proxy: +opt('proxy', env.SCORES_PROXY || 0),
    rate: { ticket: tickets || 0, tape: tapes ?? (tickets ? 12 : 0), top: 60 },
    port: +opt('port', env.SCORES_PORT || 8787),
    host: opt('host', '127.0.0.1'),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const s = settings(args);
  const store = await openStore(s.store, { table: s.table });
  if (args.includes('--setup')) {
    if (!store.setup) { console.error('--setup makes the table in Postgres: name one with --store postgres://… or SCORES_STORE'); process.exit(2); }
    await store.setup();
    await store.close?.();
    console.log(`the table ${s.table || 'pinball_scores'} is there`);
    process.exit(0);
  }
  const service = scoreService({ ...s, store });
  const door = await listen(front(service, { site: s.site, proxy: s.proxy, rate: s.rate, log: (line) => console.log(`${new Date().toISOString().slice(11, 19)}  ${line}`) }), s);
  const where = /^postgres/.test(s.store) ? `Postgres (${s.table || 'pinball_scores'})` : s.store;
  console.log(`score server on ${door.url}   game ${await gamePrint()}   scores in ${where}   a ticket is good for ${Math.round(s.ttl / 60)} minutes${s.secret ? '' : '   (no SCORES_SECRET: tickets are worth nothing after a restart)'}`);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await door.close(); await service.close(); process.exit(0); });
}
