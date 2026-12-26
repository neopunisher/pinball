#!/usr/bin/env node
// Is this machine ready to send in? Runs what a pull request is held to, for one machine, and writes a report.
//
//   node .claude/skills/make-a-machine/scripts/ready.mjs <id>           the scan, this machine's checks, bots of three skills
//   node .claude/skills/make-a-machine/scripts/ready.mjs <id> --final   and the whole of `npm run verify` and `npm run scan`
//   --games 24      games for the bots of average skill; the beginner and the expert play half as many, at least 12
//   --out file.md   where the report goes (default: workshop/<id>/playtest.md)
//
// It ends with READY (exit code 0), PLAYS, BUT OFF THE MARK (2: nothing is broken, but a line with ! misses a mark of
// tools/playtest.mjs) or NOT READY (1: the scan blocks it, a check fails, or a ball sticks or leaves the table). With
// --final there is also READY, BUT THE REPOSITORY'S OWN CHECKS FAIL (3): what fails is not about this machine.
// The bots are seeded: the same table gives the same numbers, so a difference comes from what you changed.
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); return i >= 0 && !!args.splice(i, 1); };
const final = flag('final');
const games = Math.max(8, +opt('games', 24) || 24);
const outArg = opt('out');
const id = args[0];
const stop = (m) => { console.error(m); process.exit(1); };
if (!id || args.length > 1) stop('usage: node .claude/skills/make-a-machine/scripts/ready.mjs <machine-id> [--final] [--games 24] [--out file.md]');

// the repository: where you stand, or else the one this skill lives in
const here = dirname(fileURLToPath(import.meta.url));
const root = [process.cwd(), resolve(here, '../../../..')].find((d) => existsSync(join(d, 'tools', 'playtest.mjs')));
if (!root) stop('run this from the root of the pinball repository (the folder with tools/ and machines/)');
const dir = join(root, 'machines', id);
if (!existsSync(join(dir, 'machine.json'))) stop(`there is no machines/${id}/machine.json. Start one with: npm run new -- ${id} "<Name>" "<Credit>"`);
let man = {};
try { man = JSON.parse(readFileSync(join(dir, 'machine.json'), 'utf8')); } catch { /* the scan says what is wrong with it */ }

// A tool that ends with process.exit() can lose the end of what it wrote into a pipe, so each one writes into a file.
const tmp = mkdtempSync(join(tmpdir(), 'pinball-ready-'));
let n = 0;
function run(tool, ...more) {
  const file = join(tmp, `${n++}.txt`);
  const fd = openSync(file, 'w');
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(root, 'tools', tool), ...more.map(String)], { cwd: root, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  const lines = readFileSync(file, 'utf8').split('\n').map((l) => l.trimEnd());
  return { code: r.status ?? 1, lines, sec: (Date.now() - t0) / 1000 };
}
const mine = new RegExp(`(^|[^a-z0-9-])${id.replace(/[-]/g, '\\-')}([^a-z0-9-]|$)`);
const short = (s, most = 300) => (s.length > most ? s.slice(0, most - 1) + '…' : s);
const say = (s) => process.stdout.write(s + '\n');

const broken = []; // NOT READY
const elsewhere = []; // the repository's own checks, not this machine
const off = []; // PLAYS, BUT OFF THE MARK
const notes = []; // worth knowing, not this machine's fault
const rows = [];

// ---- the scan
say(`scanning ${id} …`);
const scan = run('scan.mjs', id);
const blocks = scan.lines.filter((l) => /^\s+block\s/.test(l)).map((l) => l.trim().replace(/^block\s+/, ''));
const reviews = scan.lines.filter((l) => /^\s+review\s/.test(l)).map((l) => l.trim().replace(/^review\s+/, ''));
for (const b of blocks) broken.push(`scan: ${short(b)}`);
if (scan.code && !blocks.length) broken.push(`scan: stopped: ${short(scan.lines.filter(Boolean).pop() || 'no output')}`);
rows.push(['Scan', blocks.length || scan.code ? `${blocks.length || 1} blocked` : `clean${reviews.length ? `, ${reviews.length} for a person to look at` : ''}`]);

// ---- the checks that look at this machine
say('checking it: every ramp, hole and magnet, 30 balls, the whole story, its song, its zip, its cameras …');
const checks = run('verify.mjs', `machine:${id}`, 'sound', 'package', 'cameras');
const failures = (lines) => [...new Set(lines.filter((l) => l.startsWith('FAIL')).map((l) => l.replace(/\s+/g, ' ')))]; // each is printed twice
const fails = failures(checks.lines);
const own = fails.filter((l) => mine.test(l));
const others = fails.filter((l) => !mine.test(l));
const passed = checks.lines.filter((l) => l.startsWith('PASS') && mine.test(l)).length;
for (const f of own) broken.push(short(f));
if (checks.code && !fails.length) broken.push(`checks: stopped: ${short(checks.lines.filter(Boolean).pop() || 'no output')}`);
if (others.length && !final) notes.push(`${others.length} check${others.length > 1 ? 's fail' : ' fails'} that ${others.length > 1 ? 'are' : 'is'} not about this machine (is your copy of the game up to date and unchanged?): ${short(others[0], 160)}`);
rows.push(['Checks for this machine', own.length ? `${own.length} failed, ${passed} passed` : `${passed} passed`]);

// ---- the bots
const few = Math.max(12, Math.round(games / 2));
const ball = (lines) => { const m = lines.map((l) => /a ball lasts (\d+) s/.exec(l)).find(Boolean); return m ? +m[1] : null; };
const problems = (lines, who) => lines.filter((l) => /^!\s+PROBLEM\b/.test(l)).map((l) => `${who}: ${l.replace(/^!\s+PROBLEM\s+/, '').trim()}`);
say(`${games} games by bots of average skill …`);
const bots = run('playtest.mjs', id, '--games', games);
const misses = bots.lines.filter((l) => l.startsWith('!') && !/^!\s+PROBLEM\b/.test(l)).map((l) => l.slice(1).trim());
broken.push(...problems(bots.lines, 'bots').map((p) => short(p)));
if (bots.code && !problems(bots.lines, '').length) broken.push(`bots: stopped: ${short(bots.lines.filter(Boolean).pop() || 'no output')}`);
for (const m of misses) off.push(short(m, 220));
rows.push([`Bots of average skill, ${games} games`, bots.code ? 'something is broken' : misses.length ? `${misses.length} mark${misses.length > 1 ? 's' : ''} missed` : 'every mark met']);
const ends = {};
for (const [who, skill] of [['beginner', 0.3], ['expert', 0.9]]) {
  say(`${few} games by ${who === 'expert' ? 'an' : 'a'} ${who} …`);
  const r = run('playtest.mjs', id, '--games', few, '--skill', skill);
  ends[who] = ball(r.lines);
  broken.push(...problems(r.lines, `${who} bots`).map((p) => short(p)));
  rows.push([`${who === 'expert' ? 'An' : 'A'} ${who}'s ball (skill ${skill}, ${few} games)`, ends[who] === null ? 'no answer' : `${ends[who]} s`]);
}
if (ends.beginner !== null && ends.beginner < 12) notes.push(`a beginner's ball lasts ${ends.beginner} s: somebody new to it will hardly see the table`);
if (ends.expert !== null && ends.expert > 150) notes.push(`an expert's ball lasts ${ends.expert} s: a good player's game may never end`);

// ---- everything, as the pull request's checks run it
if (final) {
  say('the whole of npm run verify …');
  const all = run('verify.mjs');
  const bad = failures(all.lines);
  const sum = all.lines.filter(Boolean).pop() || '';
  for (const f of bad.filter((l) => mine.test(l))) if (!own.includes(f)) broken.push(short(f));
  for (const f of bad.filter((l) => !mine.test(l))) elsewhere.push(short(f, 200));
  if (all.code && !bad.length) elsewhere.push(`npm run verify stopped: ${short(sum)}`);
  say('the whole of npm run scan …');
  const every = run('scan.mjs');
  let at = ''; // the scan names the machine, then what it blocks in it
  let others = 0;
  for (const l of every.lines) {
    if (/^\S+\s+machines\//.test(l)) at = l.split('machines/')[1];
    else if (/^\s+block\s/.test(l) && at !== id) elsewhere.push(short(`scan: ${at}: ${l.trim().replace(/^block\s+/, '')}`, 200)), others++;
  }
  if (every.code && !others && !blocks.length) elsewhere.push(`npm run scan: ${short(every.lines.filter(Boolean).pop() || 'blocked')}`);
  rows.push(['The whole repository (`--final`)', `verify: ${all.code ? `${bad.length || 1} failed` : short(sum, 60)}; scan: ${every.code ? 'blocked' : 'nothing blocked'}`]);
}
rmSync(tmp, { recursive: true, force: true });

// ---- the verdict
const verdict = broken.length ? 'NOT READY' : off.length ? 'PLAYS, BUT OFF THE MARK' : elsewhere.length ? "READY, BUT THE REPOSITORY'S OWN CHECKS FAIL" : 'READY';
const uniq = (list) => [...new Set(list)];
const authors = (Array.isArray(man.authors) ? man.authors : []).map((a) => a?.name).filter(Boolean).join(', ');
const out = [
  `# Play test: ${man.name || id} (${id})`,
  '',
  `**${verdict}**${final || broken.length || off.length ? '' : ' (run it once more with `--final` before it is sent in)'}`,
  '',
  '| | |',
  '| --- | --- |',
  ...rows.map(([a, b]) => `| ${a} | ${b} |`),
  ...(authors ? [`| Made by (\`authors\`) | ${authors} |`] : []),
  ...(man.license ? [`| Licence (\`license\`) | ${man.license} |`] : []),
  '',
];
if (broken.length) out.push('## Broken: fix these first', '', ...uniq(broken).map((b) => `- ${b}`), '');
if (off.length) out.push('## Off the mark', '', ...uniq(off).map((b) => `- ${b}`), '');
if (elsewhere.length) out.push('## Failing in the repository, not in this machine', '', ...uniq(elsewhere).map((b) => `- ${b}`), '');
if (notes.length) out.push('## Worth knowing', '', ...uniq(notes).map((b) => `- ${b}`), '');
out.push('## What the bots found', '', '```text', ...bots.lines.filter((l) => l.trim()).map((l) => short(l, 400)), '```', '');
out.push(`Bots of average skill (0.6) played ${games} seeded games with the rules on. A line that begins with \`!\` misses a mark of \`tools/playtest.mjs\`.`, '');
const file = outArg ? resolve(outArg) : join(root, 'workshop', id, 'playtest.md');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, out.join('\n'));

say('');
for (const [a, b] of rows) say(`  ${a.replace(/`/g, '')}: ${b}`);
if (broken.length) say('\nBroken:\n' + uniq(broken).map((b) => `  - ${b}`).join('\n'));
if (off.length) say('\nOff the mark:\n' + uniq(off).map((b) => `  - ${b}`).join('\n'));
if (elsewhere.length) say('\nFailing in the repository, not in this machine:\n' + uniq(elsewhere).map((b) => `  - ${b}`).join('\n'));
if (notes.length) say('\nWorth knowing:\n' + uniq(notes).map((b) => `  - ${b}`).join('\n'));
say(`\n${verdict}. The report is in ${file.startsWith(root) ? file.slice(root.length + 1) : file}`);
if (verdict === 'READY' && !final) say('Before it is sent in, run this once more with --final.');
process.exitCode = broken.length ? 1 : off.length ? 2 : elsewhere.length ? 3 : 0; // not process.exit(): that can cut off what was just written
