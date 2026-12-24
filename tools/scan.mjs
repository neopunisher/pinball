// Scan machines for anything that does not belong. Nothing in them is run.
//
//   npm run scan                        every machine in machines/
//   npm run scan -- beacon-point        one of them
//   npm run scan -- some.pinball.zip    a zip somebody sent you
//   npm run scan -- --pr 12             pull request 12 on GitHub, before you merge it (run this from main)
//   npm run scan -- --pr main my-branch the same for two branches you already have
//
// Exit code 1 if anything is blocked. .github/workflows/scan.yml runs the same thing on every pull
// request, but a pull request can edit that file, so the run that counts is the one from your own copy.
import { execFileSync } from 'node:child_process';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { unzip } from '../src/machine/zip.js';
import { MACHINES_DIR } from './machines-lib.mjs';
import { authorNames, scanMachine } from './scan-lib.mjs';

// Findings quote text from the files being scanned. On GitHub, "::" at the start of a line is a command
// to the runner, so strip it and any control characters before printing.
// eslint-disable-next-line no-control-regex
const clean = (s) => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '?').replace(/::/g, ': :').replace(/##\[/g, '## [');
const say = (s = '') => console.log(s);

// Unlike the packer, look at hidden files and never follow a link.
async function readFolder(dir) {
  const files = new Map();
  const links = [];
  const walk = async (rel) => {
    for (const name of (await readdir(join(dir, rel))).sort()) {
      if (name === '.DS_Store') continue;
      const p = rel ? `${rel}/${name}` : name;
      const st = await lstat(join(dir, p));
      if (st.isDirectory()) await walk(p);
      else if (st.isFile()) files.set(p, new Uint8Array(await readFile(join(dir, p))));
      else links.push(p);
    }
  };
  await walk('');
  return { files, links };
}

const git = (...args) => execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024 });
const commit = (ref) => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).toString().trim();

/** Everything a pull request touches, read from git objects so its files never land on disk. */
function readPr(baseRef, headRef) {
  const base = commit(baseRef);
  const head = commit(headRef);
  const from = git('merge-base', base, head).toString().trim();
  if (from === head) throw new Error('your current branch already contains this pull request, so there is nothing to compare: switch to main and run it again');
  const changed = git('diff', '--name-only', '--no-renames', '-z', from, head).toString().split('\0').filter(Boolean);
  const ids = new Set();
  const outside = [];
  for (const p of changed) {
    const m = /^machines\/([^/]+)\/./.exec(p);
    if (m) ids.add(m[1]);
    else outside.push(p);
  }
  const machines = new Map();
  for (const line of git('ls-tree', '-r', '-z', head, '--', 'machines/').toString().split('\0').filter(Boolean)) {
    const [, mode, type, sha, path] = /^(\d+) (\w+) (\w+)\t([\s\S]+)$/.exec(line);
    const [, id, rel] = /^machines\/([^/]+)\/([\s\S]+)$/.exec(path) || [];
    if (!id || !ids.has(id)) continue;
    if (!machines.has(id)) machines.set(id, { files: new Map(), links: [] });
    const m = machines.get(id);
    if (type !== 'blob' || mode === '120000') m.links.push(rel);
    else m.files.set(rel, new Uint8Array(git('cat-file', 'blob', sha)));
  }
  // who each changed machine credited before this pull request
  const before = new Map();
  for (const id of ids) {
    if (!git('ls-tree', '-z', from, '--', `machines/${id}/machine.json`).length) continue;
    try { before.set(id, authorNames(JSON.parse(git('show', `${from}:machines/${id}/machine.json`).toString()))); } catch { before.set(id, []); }
  }
  return { machines, outside, before, removed: [...ids].filter((id) => !machines.has(id)) };
}

let blocked = 0;
let reviews = 0;
function report(name, found) {
  const b = found.filter((f) => f.level === 'block');
  const r = found.filter((f) => f.level === 'review');
  blocked += b.length;
  reviews += r.length;
  say(`${b.length ? 'BLOCKED' : 'clean  '}  ${clean(name)}`);
  for (const f of [...b, ...r].slice(0, 60)) say(`    ${f.level === 'block' ? 'block ' : 'review'}  ${clean(f.file)}${f.line ? ':' + f.line : ''}  ${clean(f.message)}`);
  if (b.length + r.length > 60) say(`    … and ${b.length + r.length - 60} more`);
  for (const f of found.filter((x) => x.level === 'info')) say(`    code    ${clean(f.file)}  ${clean(f.message)}`);
}

const args = process.argv.slice(2);
if (args[0] === '--pr') {
  const trusted = args.includes('--trusted-author');
  let [base, head] = args.slice(1).filter((a) => !a.startsWith('--'));
  let pr;
  try {
    if (/^\d+$/.test(base || '') && !head) {
      // only fetches the commits; nothing is checked out
      head = `refs/scan/pr-${base}`;
      git('fetch', '--quiet', '--no-tags', 'origin', `+refs/pull/${base}/head:${head}`);
      base = 'HEAD';
    }
    if (!base || !head) throw new Error('usage: npm run scan -- --pr <number>   or   --pr <base> <head> [--trusted-author]');
    pr = readPr(base, head);
  } catch (e) {
    console.error(`could not scan: ${clean(e.message)}`);
    process.exit(2);
  }
  const { machines, outside, removed, before } = pr;
  say(`scanning commit ${commit(head)}`);
  for (const [id, m] of machines) {
    const found = scanMachine(m.files, { id, links: m.links });
    if (before.has(id)) {
      const was = before.get(id);
      let now = [];
      try { now = authorNames(JSON.parse(new TextDecoder().decode(m.files.get('machine.json')))); } catch { /* reported above */ }
      const gone = was.filter((n) => !now.includes(n));
      if (gone.length) found.push({ level: 'block', file: 'machine.json', line: 0, message: `no longer credits ${gone.join(', ')}: the original authors' names stay` });
      found.push({ level: 'review', file: '', line: 0, message: `changes a machine that is already here${was.length ? `, by ${was.join(', ')}` : ''}` });
    }
    report(`machines/${id}`, found);
  }
  for (const id of removed) {
    if (!trusted) blocked++;
    say(`${trusted ? 'review ' : 'BLOCKED'}  machines/${clean(id)} is deleted`);
  }
  if (outside.length) {
    // The scan knows what a machine may contain. It cannot vouch for the game, the tools or the build.
    if (!trusted) blocked++;
    say(`${trusted ? 'review ' : 'BLOCKED'}  ${outside.length} changed file${outside.length > 1 ? 's' : ''} outside machines/<id>/: not covered by this scan, read by hand`);
    for (const p of outside.slice(0, 40)) say(`    ${clean(p)}`);
    if (outside.length > 40) say(`    … and ${outside.length - 40} more`);
  }
  if (!machines.size && !outside.length && !removed.length) say('nothing changed');
} else {
  const targets = args.length ? args : (await readdir(MACHINES_DIR, { withFileTypes: true })).filter((d) => !d.name.startsWith('.') && d.name !== 'LICENSE.txt').map((d) => d.name).sort();
  for (const t of targets) {
    try {
      if (/\.zip$/i.test(t)) report(basename(t), scanMachine(await unzip(new Uint8Array(await readFile(resolve(t))))));
      else {
        const { files, links } = await readFolder(join(MACHINES_DIR, t));
        report(`machines/${t}`, scanMachine(files, { id: t, links }));
      }
    } catch (e) {
      report(t, [{ level: 'block', file: '', line: 0, message: e.code === 'ENOENT' ? (/\.zip$/i.test(t) ? 'there is no such file' : 'there is no machine of that name: say it as its folder in machines/ is called, like beacon-point') : `could not be read: ${e.message}` }]);
    }
  }
}
say();
say(blocked ? `${blocked} blocked${reviews ? `, ${reviews} to review` : ''}: do not merge as is` : `nothing blocked${reviews ? `, ${reviews} to review` : ''}. This catches known tricks; still read plugin code before merging.`);
process.exit(blocked ? 1 : 0);
