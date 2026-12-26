// The sums the game does itself (src/core/sums.js), so that a game written down is the same game in every browser and on
// the server that checks its score: are they right, are they in Math's place, and do they come out here as everywhere?
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRINT, exact, native, sums, sumsPrint } from '../../src/core/sums.js';
import { asBuilt, botGame, elsewhere, hasShell, JSC } from '../tape-lib.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const view = new DataView(new ArrayBuffer(8));
const bits = (x) => { view.setFloat64(0, x); return view.getBigInt64(0); };
/** How many doubles apart: 0 is the same one, 1 the next. */
const apart = (a, b) => {
  if (Object.is(a, b) || (a !== a && b !== b)) return 0;
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.sign(a) !== Math.sign(b)) return Infinity;
  const d = bits(a) - bits(b);
  return Number(d < 0n ? -d : d);
};

export default async function sumsChecks(check) {
  let s = 99;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const sym = (m) => () => (r() - 0.5) * 2 * m;
  const wide = (lo, hi) => () => native.exp(native.log(lo) + r() * (native.log(hi) - native.log(lo)));
  const turns = () => (Math.round(r() * 64) * Math.PI) / 2 + sym(1e-9)(); // right beside a quarter turn, where most is lost
  // what a table works out, and beside it what this computer's own Math makes of the same numbers
  const sharp = {
    sin: [[sym(0.8)], [sym(10)], [sym(1000)], [sym(8e5)], [sym(1e9)], [sym(1e16)], [wide(1e-300, 1e300)], [turns]],
    cos: [[sym(0.8)], [sym(10)], [sym(1000)], [sym(8e5)], [sym(1e9)], [sym(1e16)], [wide(1e-300, 1e300)], [turns]],
    tan: [[sym(0.8)], [sym(10)], [sym(1000)], [sym(1e9)], [wide(1e-300, 1e300)]],
    asin: [[sym(1)], [sym(0.5)], [() => 1 - wide(1e-16, 1)()], [wide(1e-300, 1)]],
    acos: [[sym(1)], [sym(0.5)], [() => 1 - wide(1e-16, 1)()], [() => -1 + wide(1e-16, 1)()]],
    atan: [[sym(3)], [sym(1e3)], [wide(1e-300, 1e300)]],
    atan2: [[sym(100), sym(100)], [sym(1), sym(1e6)], [sym(1e6), sym(1)], [wide(1e-300, 1e300), () => -wide(1e-300, 1e300)()]],
    exp: [[sym(1)], [sym(30)], [sym(745)], [wide(1e-300, 1)]],
    expm1: [[sym(1)], [sym(30)], [sym(745)], [wide(1e-300, 1)]],
    log: [[wide(1e-320, 1e308)], [() => 1 + sym(1e-3)()], [() => r() * 100]],
    log2: [[wide(1e-320, 1e308)], [() => 1 + sym(1e-3)()], [() => native.pow(2, Math.round(sym(1000)()))]],
    pow: [[() => r() * 100, sym(20)], [wide(1e-300, 1e300), sym(3)], [sym(50), () => Math.round(sym(12)())], [() => r() * 2, sym(2000)], [() => r(), () => r()], [() => 1 + sym(1e-9)(), sym(1e12)], [() => Math.round(r() * 20), () => Math.round(r() * 15)], [() => r() * 10, () => [2, 0.5, -1, 3, 1.5, -0.5, 1 / 3, 4][Math.floor(r() * 8)]]],
    cbrt: [[sym(1e3)], [wide(1e-320, 1e308)], [() => native.pow(Math.round(sym(1000)()), 3)]],
    hypot: [[sym(100), sym(100)], [wide(1e-300, 1e300), wide(1e-300, 1e300)], [sym(1), sym(1e-9)], [sym(100), sym(100), sym(100)], [sym(3), sym(4), sym(5), sym(6)], [sym(1)]],
  };
  const rest = {
    log10: [[wide(1e-320, 1e308)], [() => 1 + sym(1e-3)()], [() => native.pow(10, Math.round(sym(300)()))]],
    log1p: [[wide(1e-300, 1e300)], [() => -r() * 0.999], [sym(1e-3)]],
    sinh: [[sym(1)], [sym(25)], [sym(711)]], cosh: [[sym(1)], [sym(25)], [sym(711)]], tanh: [[sym(1)], [sym(25)], [wide(1e-300, 1)]],
    asinh: [[sym(3)], [wide(1e-300, 1e300)]], acosh: [[() => 1 + wide(1e-16, 1e300)()]], atanh: [[sym(1)], [wide(1e-300, 1)]],
  };
  const worst = (name, sets, n) => {
    let far = 0;
    let at = '';
    let same = 0;
    let all = 0;
    for (const gens of sets) for (let i = 0; i < n; i++) {
      const a = gens.map((g) => g());
      const d = apart(sums[name](...a), native[name](...a));
      all++;
      if (!d) same++; else if (d > far) { far = d; at = `${name}(${a.join(', ')})`; }
    }
    return { far, at, same: same / all };
  };
  const off = [];
  const notes = [];
  for (const [name, sets] of Object.entries(sharp)) { const w = worst(name, sets, 6000); notes.push(`${name} ${(100 * w.same).toFixed(1)}%`); if (w.far > 1) off.push(`${w.at} is ${w.far} away`); }
  check('sums: every sum a table uses comes out within one unit in the last place of what this computer\'s own Math makes of it', !off.length, off.length ? off.join('; ') : `the very same double in ${notes.join(', ')}`);
  const loose = [];
  for (const [name, sets] of Object.entries(rest)) { const w = worst(name, sets, 6000); if (w.far > 4) loose.push(`${w.at} is ${w.far} away`); }
  check('sums: and the ones that no table uses yet within four', !loose.length, loose.join('; '));

  // the edges: nothing, one, without end, not a number, the smallest and the largest
  const edges = [0, -0, 1, -1, 0.5, -0.5, 2, -2, 3, -3, Infinity, -Infinity, NaN, 5e-324, -5e-324, 2.2250738585072014e-308, 1.7976931348623157e308, -1.7976931348623157e308, Math.PI, -Math.PI, Math.PI / 2, Math.PI / 4, 1e-10, 1e10, 709.782712893384, 710, -745.2, -746, 1024, -1075, 0.1, 1 / 3, 7, 53, 1e300, 1e-300, 2 ** 53, 2 ** 53 + 2, -(2 ** 31), 33, 1.5];
  const wrong = [];
  for (const name of Object.keys(sums)) {
    const two = name === 'atan2' || name === 'pow' || name === 'hypot';
    for (const a of edges) for (const b of two ? edges : [0]) {
      const args = two ? [a, b] : [a];
      const [x, y] = [sums[name](...args), native[name](...args)];
      if (apart(x, y) > (name in sharp ? 1 : 4)) wrong.push(`${name}(${args.join(', ')}) is ${x}, not ${y}`);
    }
  }
  check('sums: at the edges they give what Math gives: for nothing, one, the largest number, no number at all', !wrong.length, wrong.slice(0, 4).join('; ') || `${edges.length} values, and every pair of them`);
  check('sums: they take what Math takes: words for numbers, and nothing at all', sums.hypot() === 0 && sums.hypot('3', '4') === 5 && sums.hypot(-7) === 7 && Number.isNaN(sums.sin()) && sums.pow(2, '10') === 1024 && Number.isNaN(sums.atan2(1)) && sums.pow(7, 2) === 49 && sums.pow(2, 0.5) === Math.SQRT2 && sums.pow(10, 15) === 1e15 && sums.pow(-8, 1 / 3) !== sums.pow(-8, 1 / 3), '');

  // 2/π as it is written in the file, against 2/π worked out afresh with whole numbers
  {
    const B = 1700n;
    const one = 1n << B;
    const arc = (q) => { let sum = 0n; let term = one / q; let k = 1n; let sign = 1n; while (term !== 0n) { sum += sign * (term / k); term /= q * q; k += 2n; sign = -sign; } return sum; };
    const pi = 4n * (4n * arc(5n) - arc(239n));
    const want = (2n * one * one) / pi;
    const src = await readFile(join(ROOT, 'src/core/sums.js'), 'utf8');
    const from = src.indexOf('const TWO_OVER_PI');
    const words = src.slice(from, src.indexOf(']);', from)).match(/0x[0-9A-F]{6}/g).map((w) => BigInt(w));
    const bad = words.filter((w, i) => ((want >> (B - 24n * BigInt(i + 1))) & 0xffffffn) !== w).length;
    check('sums: the digits of 2/π that the large angles are divided with are the digits of 2/π', words.length === 66 && !bad, `${words.length} words of 24 bits, ${bad} wrong`);
  }

  check('sums: they stand in Math\'s place, for the table, its rules and every plugin', exact() && Math.sin === sums.sin && Math.hypot === sums.hypot, '');
  check('sums: and they come out here as they do everywhere: what a tape played here says of its sums is what any other says', sumsPrint() === PRINT, sumsPrint() === PRINT ? PRINT : `${sumsPrint()}, and it should be ${PRINT}: a sum in src/core/sums.js rounds otherwise than it did, or this computer does not add and multiply as the others do`);

  // ** is the one power that the file cannot reach, and the build turns every Math.pow(a, b) it sees into one
  {
    const found = [];
    const walk = async (dir) => {
      for (const e of await readdir(join(ROOT, dir), { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) await walk(p);
        else if (e.name.endsWith('.js') && p !== 'src/core/sums.js') (await readFile(join(ROOT, p), 'utf8')).split('\n').forEach((line, i) => { if (powers(line) || powers(line, 'Math.pow')) found.push(`${p}:${i + 1}`); });
      }
    };
    for (const dir of ['src/core', 'src/plugins', 'src/machine', 'src/table']) await walk(dir);
    check('sums: the game\'s own files take powers from core/sums.js by name, import { pow }: a ** b is each browser\'s own, and the build makes one of every Math.pow(a, b)', !found.length, found.slice(0, 6).join(', '));
    check('sums: the line that finds them finds them', powers('const m = d * r ** 3;') && powers('x **= 2') && powers('f(a) ** (b + 1)') && !powers('/** A doc. */') && !powers("say('a ** b')") && !powers('  * one ** two') && !powers('const k = a * b; // not a ** b') && powers('y = Math.pow(a, 2)', 'Math.pow') && !powers('y = pow(a, 2)', 'Math.pow') && !powers('// Math.pow(a, b)', 'Math.pow'), '');
  }

  // the two proofs of it: a whole game played again where the sums could come out otherwise
  const tapes = [];
  for (const [id, seed] of [['classic', 5], ['moon-bunnies', 2]]) tapes.push(await botGame(id, { seed, us: (n) => 12000 + ((n * 7919) % 9000), longest: 400 }));
  const same = (said, tape) => said.ok && said.math === PRINT && JSON.stringify(said.scores ?? [said.score]) === JSON.stringify(tape.result.scores) && said.steps === tape.result.steps;
  {
    // on the engine as the build makes it for a site: minified, which is where a Math.pow became a ** and a sum could be worked out ahead
    const built = await asBuilt(tapes).catch((e) => ({ results: tapes.map(() => ({ ok: false, why: e.message })), powers: -1 }));
    check('sums: on the engine as it is built for a site, minified, a game written down here is the same game', built.results.every((r, i) => same(r, tapes[i])), built.results.map((r, i) => `${tapes[i].machine}: ${r.ok ? `${r.scores} on step ${r.steps}${same(r, tapes[i]) ? ', as here' : `, and here ${tapes[i].result.scores} on ${tapes[i].result.steps}; its sums give ${r.math}`}` : r.why}`).join('; '));
    check('sums: and the build has put no ** in the place of a sum', built.powers === 0, `${built.powers} in ${Math.round((built.bytes || 0) / 1024)} KB of the game's own code`);
  }
  // in the JavaScript of Safari, which makes every sine its own way
  if (await hasShell()) {
    const said = [];
    let ok = true;
    for (const tape of tapes) {
      const there = await elsewhere(tape).catch((e) => ({ ok: false, why: e.message }));
      if (!same(there, tape)) ok = false;
      said.push(`${tape.machine}: ${there.ok ? `${there.score} on step ${there.steps}${same(there, tape) ? ', as here' : `, and here ${tape.result.scores} on ${tape.result.steps}`}` : there.why}${there.ownSumsDiffer ? ` (its own Math differs from these sums in ${there.ownSumsDiffer} of 2000)` : ''}`);
    }
    check('sums: a game written down here is the same game in JavaScriptCore, the engine of Safari: score for score, step for step', ok, said.join('; '));
  } else console.log(`      (no ${JSC} on this computer: the same game in another browser's JavaScript was not tried)`);
}

/**
 * Does this line of code use the ** operator (or, with `what`, that call)? Not in a comment or in a text.
 * A regular expression's text is not told apart from code: none in the game has two stars in a row.
 */
export function powers(line, what = null) {
  const t = line.trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return false;
  const code = line.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''").replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '');
  return what ? code.includes(what + '(') : /[\w)\]]\s*\*\*=?\s*[\w(.+-]/.test(code);
}
