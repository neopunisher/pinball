// Games that were written down (src/core/tape.js), played again without a picture: to see whether a score is true, and to
// get the history of a game out of its tape (src/core/track.js). A server that is sent a tape with a score needs verify().
import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { Playback, flaws, mathPrint, LIMITS } from '../src/core/tape.js';
import { follow, trackSvg } from '../src/core/track.js';
import { player } from './bots.mjs';
import { listMachineIds, MACHINES_DIR, readMachineDir } from './machines-lib.mjs';
import { headlessGame } from './sim-lib.mjs';

/** A tape from a file, zipped (.gz) or not. */
export async function readTape(path) {
  const bytes = await readFile(path);
  return JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString('utf8'));
}

/** What a tape has switched or set otherwise than the machine comes: ['ball-save off', 'ball-save seconds 20', …]. */
function changes(tape, plugins) {
  const out = [];
  for (const [id, def] of plugins.defs) {
    if (id.startsWith('fx-')) continue; // what only draws changes no game
    const had = tape.plugins?.[id];
    const on = def.default !== false;
    if (!!had?.on !== on) out.push(`${id} ${had?.on ? 'on' : 'off'}`);
    for (const s of def.settings || []) if (had?.on && had.settings && Object.hasOwn(had.settings, s.key) && had.settings[s.key] !== s.default) out.push(`${id} ${s.key} ${had.settings[s.key]}`);
  }
  for (const it of tape.tape) if (Array.isArray(it) && (it[1] === 'plugin' || it[1] === 'setting')) out.push(`${it.slice(2).join(' ')} (while it was played)`);
  return out;
}

/**
 * Play a tape again from its beginning, on a machine of this arcade as it stands here. →
 *   { ok, why, machine, score, scores, steps, secs, end, changed, gift, sameTable, sameMath, ms, track }
 * ok: the tape is what it says: played here, input for input, the game ends as it claims. `score` and `scores` are what came
 * out here, which is what to believe; `why` says in words what is wrong when it is not ok.
 *   strict: only a game on the machine as it comes counts, with no plugin switched or set otherwise (`changed` lists them
 *           either way, and `gift` says that it claims an extra ball from the game before, which nobody can check)
 *   track:  also the game's history (src/core/track.js)        limits: { items, secs, origin }, the longest game that is played
 */
export async function verify(tape, { strict = false, track = false, limits = LIMITS } = {}) {
  const t0 = Date.now();
  const no = (why, more = {}) => ({ ok: false, why, machine: tape?.machine ?? null, score: null, scores: null, ms: Date.now() - t0, ...more });
  const bad = flaws(tape, limits);
  if (bad.length) return no(bad.join('; '));
  if (tape.machine !== 'classic' && !(await listMachineIds()).includes(tape.machine)) return no(`there is no machine "${tape.machine}" here`);
  const rolls = Math.random;
  try {
    const sim = await headlessGame(tape.machine, { tape: true });
    const about = { changed: changes(tape, sim.plugins), gift: !!tape.gift, sameTable: sim.game.taped.table === tape.table, sameMath: mathPrint() === tape.math };
    if (strict && about.changed.length) return no(`it was not played on the machine as it comes: ${about.changed.join(', ')}`, about);
    const hist = track ? follow(sim) : null;
    const play = new Playback(sim, tape);
    const v = play.run();
    let why = v.why;
    if (why && !about.sameTable) why = `the tape is of another make of this table (${tape.table}, here it is ${sim.game.taped.table}): ${why}`;
    else if (why && !about.sameMath) why = `the tape was played where sums come out otherwise than here, so the same hands give another game: ${why}`;
    return { ok: v.ok, why, machine: tape.machine, score: v.score, scores: v.scores, steps: v.steps, secs: Math.round((v.steps - tape.origin) * sim.physics.h), end: v.end, ...about, ms: Date.now() - t0, ...(hist && { track: hist.stop() }) };
  } catch (e) {
    return no(`it could not be played: ${e.message}`);
  } finally {
    Math.random = rolls;
  }
}

/** The table from above with every ball's way on it, over its own playfield picture. */
export async function picture(track, { title = null } = {}) {
  const id = track.machine;
  const { layout } = await headlessGame(id);
  const skin = id === 'classic' ? null : JSON.parse(await readFile(`${MACHINES_DIR}${id}/skin.json`, 'utf8').catch(() => '{}'));
  const file = skin?.playfield?.art;
  const art = file && (await readFile(`${MACHINES_DIR}${id}/${file}`).catch(() => null));
  const type = file && ({ svg: 'svg+xml', jpg: 'jpeg' }[file.split('.').pop()] || file.split('.').pop());
  return trackSvg(track, layout, { title, art: art ? `data:image/${type};base64,${art.toString('base64')}` : null });
}

/** A bot plays one game on a machine that writes it down. → the tape. us: how long each picture's worth of play is, in microseconds. */
export async function botGame(id, { seed = 1, skill = 0.6, players = 1, us = () => 16667, longest = 1200 } = {}) {
  const g = await headlessGame(id, { seed, tape: true });
  const play = player(g, { skill, seed });
  g.game.start(players);
  for (let n = 0; n < longest * 60 && !/over|attract/.test(g.game.state.mode); n++) { play(); g.frame(us(n)); }
  return g.game.last || g.game.cut('quit');
}

// ---- the same game in another JavaScript -------------------------------------
const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** The shell of JavaScriptCore, the engine of Safari: every Mac has one. JSC=/path/to/jsc names another. */
export const JSC = process.env.JSC || '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc';
export const hasShell = (shell = JSC) => access(shell).then(() => true, () => false);

/**
 * Play a tape in the JavaScript of another browser than the one Node shares with Chrome (tools/elsewhere.mjs). →
 *   { ok, why, score, scores, steps, table, math, exact, ownSumsDiffer, ms }, or null where there is no such shell.
 * The shell knows nothing of Node or of packages, so it gets a copy of just the files the game is made of, in which
 * the one package they name (three, which the plugins are handed and no rule uses) is spelled out as a file.
 */
export async function elsewhere(tape, { shell = JSC } = {}) {
  if (!(await hasShell(shell))) return null;
  const id = tape.machine;
  const dir = await mkdtemp(join(tmpdir(), 'pinball-elsewhere-'));
  try {
    let files = null;
    let own = [];
    if (id !== 'classic') {
      const all = await readMachineDir(id);
      files = Object.fromEntries([...all].map(([p, bytes]) => [p, /\.(json|js|svg|md|txt)$/.test(p) ? Buffer.from(bytes).toString('utf8') : ' ']));
      own = [...all.keys()].filter((p) => /^plugins\/.*\.js$/.test(p)).map((p) => `machines/${id}/${p}`);
    }
    const builtins = (await readdir(join(ROOT, 'src/plugins'))).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort().map((f) => `src/plugins/${f}`);
    // every file that those lead to, by their own imports
    const todo = ['tools/elsewhere.mjs', 'tools/headless.mjs', 'src/core/sums.js', 'src/core/tape.js', 'src/machine/machine.js', 'src/machine/normalize.js', 'src/table/layout.js', ...builtins, ...own];
    const seen = new Set();
    while (todo.length) {
      const rel = todo.pop();
      if (seen.has(rel)) continue;
      seen.add(rel);
      let text = await readFile(join(ROOT, rel), 'utf8');
      text = text.replace(/(from\s*|import\s*)'three'/g, `$1'${join(ROOT, 'node_modules/three/build/three.module.js')}'`);
      for (const m of text.matchAll(/(?:from\s*|import\s*)'(\.\.?\/[^']+)'/g)) todo.push(join(dirname(rel), m[1]));
      await mkdir(dirname(join(dir, rel)), { recursive: true });
      await writeFile(join(dir, rel), text);
    }
    const job = join(dir, 'job.json');
    await writeFile(job, JSON.stringify({ root: dir + '/', machine: id, files, builtins, own, tape }));
    const out = await new Promise((ok, no) => execFile(shell, ['-m', join(dir, 'tools/elsewhere.mjs'), '--', job], { maxBuffer: 1 << 26, timeout: 300e3 }, (err, stdout, stderr) => (err ? no(new Error(`${shell} could not play it: ${(stderr || stdout || err.message).trim().split('\n').slice(-3).join(' | ')}`)) : ok(stdout))));
    return JSON.parse(out.trim().split('\n').pop());
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// ---- the same game on the engine as the build makes it ------------------------
/**
 * Play tapes on the game's engine after the build has been through it: bundled and minified with the settings the site
 * is built with, and run by Node on its own. → { results: [{ machine, ok, why, scores, steps, math }], powers }
 * powers: how many ** operators the build left in the game's own code; the game writes none, so each is one the build
 * put there in place of a sum of src/core/sums.js. The machines' own plugins travel in zips and are never minified.
 */
export async function asBuilt(tapes) {
  const { build } = await import('vite');
  const dir = join(ROOT, 'node_modules', `.pinball-as-built-${process.pid}`); // in here, so that the bundle finds `three` as the game does
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  try {
    const builtins = (await readdir(join(ROOT, 'src/plugins'))).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort();
    const jobs = [];
    const own = [];
    for (const tape of tapes) {
      const id = tape.machine;
      let files = null;
      const mine = [];
      if (id !== 'classic') {
        const all = await readMachineDir(id);
        files = Object.fromEntries([...all].map(([p, bytes]) => [p, /\.(json|js|svg|md|txt)$/.test(p) ? Buffer.from(bytes).toString('utf8') : ' ']));
        for (const p of all.keys()) if (/^plugins\/.*\.js$/.test(p)) { mine.push(`o${own.length}`); own.push(join(MACHINES_DIR, id, p)); }
      }
      jobs.push({ machine: id, files, own: mine, tape });
    }
    const from = (p) => JSON.stringify(join(ROOT, p));
    const entry = [
      "import { readFileSync } from 'node:fs';",
      `import { wire } from ${from('tools/headless.mjs')};`,
      `import { Playback } from ${from('src/core/tape.js')};`,
      `import { sumsPrint } from ${from('src/core/sums.js')};`,
      `import { machineFromFiles } from ${from('src/machine/machine.js')};`,
      `import { normalizeLayout } from ${from('src/machine/normalize.js')};`,
      `import { layout } from ${from('src/table/layout.js')};`,
      ...builtins.map((f, i) => `import b${i} from ${from(`src/plugins/${f}`)};`),
      ...own.map((p, i) => `import o${i} from ${JSON.stringify(p)};`),
      `const OWN = { ${own.map((p, i) => `o${i}`).join(', ')} };`,
      `const builtins = [${builtins.map((f, i) => `b${i}`).join(', ')}];`,
      'const out = [];',
      'for (const j of JSON.parse(readFileSync(process.argv[2], "utf8"))) {',
      '  const m = j.files ? machineFromFiles(new Map(Object.entries(j.files).map(([p, t]) => [p, new TextEncoder().encode(t)]))) : { layout: normalizeLayout(layout), manifest: {}, rules: null };',
      '  const sim = wire(j.machine, m, { tape: true, builtins, own: j.own.map((k) => OWN[k]) });',
      '  const v = new Playback(sim, j.tape).run();',
      '  out.push({ machine: j.machine, ok: v.ok, why: v.why, scores: v.scores, steps: v.steps, math: sumsPrint() });',
      '}',
      'console.log(JSON.stringify(out));',
    ].join('\n');
    await writeFile(join(dir, 'entry.mjs'), entry);
    await writeFile(join(dir, 'job.json'), JSON.stringify(jobs));
    await build({ root: dir, configFile: false, logLevel: 'silent', build: { outDir: join(dir, 'out'), emptyOutDir: true, minify: true, target: 'esnext', lib: { entry: join(dir, 'entry.mjs'), formats: ['es'], fileName: 'game' }, rolldownOptions: { external: [/^node:/, 'three'] } } });
    const file = join(dir, 'out', (await readdir(join(dir, 'out'))).find((f) => f.startsWith('game')));
    const code = await readFile(file, 'utf8');
    // strings and regular expressions hold no sums: what is left with a ** in it is code
    const bare = code.replace(/\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''");
    const powers = (bare.match(/[\w)\]]\s*\*\*\s*[\w(.+-]/g) || []).length;
    const out = await new Promise((ok, no) => execFile(process.execPath, [file, join(dir, 'job.json')], { maxBuffer: 1 << 26, timeout: 300e3 }, (err, stdout, stderr) => (err ? no(new Error((stderr || err.message).trim().split('\n').slice(-3).join(' | '))) : ok(stdout))));
    return { results: JSON.parse(out.trim().split('\n').pop()), powers, bytes: code.length };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
