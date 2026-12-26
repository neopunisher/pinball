// Plays a tape in a JavaScript engine that is not Node's, to see that a game written down is the same game there: every
// browser makes its own sines and powers (src/core/sums.js is why that no longer matters), and this is the proof of it.
// It is run by that engine's own shell, which knows no Node and no page:
//   jsc -m tools/elsewhere.mjs -- job.json        JavaScriptCore, the engine of Safari (it comes with every Mac)
// job.json, written by tools/tape-lib.mjs: { root, machine, files: { path: text } | null, builtins: [paths], own: [paths], tape }
// It prints one line of JSON: the verdict of Playback, and how this engine's sums come out.
const shell = globalThis; // what the shell gives instead of Node: its arguments, print() and readFile()
const args = shell.scriptArgs || shell.arguments || [];
const say = typeof shell.print === 'function' ? shell.print : console.log;
const slurp = shell.readFile || shell.read;
// a shell has no TextDecoder: the files come as text already
if (typeof TextDecoder !== 'function') globalThis.TextDecoder = class { decode(x) { return typeof x === 'string' ? x : String.fromCharCode(...x); } };
if (typeof TextEncoder !== 'function') globalThis.TextEncoder = class { encode(x) { return x; } };
if (typeof console === 'undefined') globalThis.console = { log: say, warn: say, error: say };

const job = JSON.parse(slurp(args[args.length - 1]));
const at = (p) => job.root + p;
const { sumsPrint, exact, native, sums } = await import(at('src/core/sums.js'));
const { wire } = await import(at('tools/headless.mjs'));
const { Playback } = await import(at('src/core/tape.js'));
let m;
if (job.files) {
  const { machineFromFiles } = await import(at('src/machine/machine.js'));
  m = machineFromFiles(new Map(Object.entries(job.files)));
} else {
  const { normalizeLayout } = await import(at('src/machine/normalize.js'));
  const { layout } = await import(at('src/table/layout.js'));
  m = { layout: normalizeLayout(layout), manifest: {}, rules: null };
}
const load = async (paths) => { const out = []; for (const p of paths) out.push((await import(at(p))).default); return out; };
const sim = wire(job.machine, m, { tape: true, builtins: await load(job.builtins), own: await load(job.own) });
const t0 = Date.now();
const v = new Playback(sim, job.tape).run();
// how far this engine's own sums are from the ones the game uses: what the game would have been at the mercy of
let differ = 0;
for (let i = 0; i < 2000; i++) { const a = (i - 1000) / 37; if (native.sin(a) !== sums.sin(a) || native.exp(a) !== sums.exp(a) || native.atan2(a, 3) !== sums.atan2(a, 3)) differ++; }
say(JSON.stringify({ ok: v.ok, why: v.why, score: v.score, scores: v.scores, steps: v.steps, table: sim.game.taped.table, math: sumsPrint(), exact: exact(), ownSumsDiffer: differ, ms: Date.now() - t0 }));
