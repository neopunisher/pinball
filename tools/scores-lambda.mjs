// The score server (scores-lib.mjs) as an AWS Lambda behind the site's own address, so that the page asks nobody but its
// own site. The function has to hold this folder as it stands for the pages it serves (src/, machines/, tools/ and the
// packages), because it plays every tape on the game as it is here. It is set by its surroundings:
//   SCORES_SECRET   the key tickets are signed with: the same for every copy of the function, and nowhere else
//   SCORES_STORE    where scores are written down, see tools/scores.mjs        SCORES_TABLE, SCORES_TTL, SCORES_ALLOW, SCORES_RATE as there
//   SCORES_SITE     only if pages of another address are to ask               SCORES_PROXY  proxies in front (the CDN is one)
// Each copy counts askers for itself, so the platform has to hold them back: a limit on how many copies run, and on asks per address.
import { front, lambda, openStore, scoreService } from './scores-lib.mjs';
import { settings } from './scores.mjs';

const s = settings([], process.env);
if (!s.secret) throw new Error('SCORES_SECRET is not set: every copy of the function would sign with a key of its own');
if (!process.env.SCORES_STORE) throw new Error('SCORES_STORE is not set: a function keeps no file');
const service = scoreService({ ...s, store: await openStore(s.store, { table: s.table }) });

export const handler = lambda(front(service, { site: s.site, proxy: s.proxy, rate: s.rate, log: (line) => console.log(line) }));
