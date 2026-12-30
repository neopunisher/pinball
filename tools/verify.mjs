// Every check that needs no browser, in parts that run side by side.
//   npm run verify                              all of them
//   npm run verify -- engine machine:classic    just these parts
//   npm run verify -- elements:discs            one kind of table part
import { fileURLToPath } from 'node:url';
import { listMachineIds } from './machines-lib.mjs';
import { runParts } from './run-parts.mjs';

const self = fileURLToPath(import.meta.url);
const args = process.argv.slice(2);

if (args[0] === '--part') {
  const [name, arg] = args[1].split(':');
  let bad = 0;
  const check = (label, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${info}`); };
  await (await import(`./checks/${name}.mjs`)).default(check, arg);
  process.exit(bad ? 1 : 0);
}

const parts = args.length ? args : ['names', 'engine', 'sums', 'tape', 'glitch', 'scores', 'impossible', 'rules', 'trouble', 'elements', 'detail', 'pbr', 'load', 'quality', 'meter', 'cameras', 'scoreboard', 'sound', 'package', 'scan', ...['classic', ...(await listMachineIds())].map((id) => 'machine:' + id)];
const t0 = Date.now();
const done = await runParts(parts.map((name) => ({ name, args: name === 'scan' ? [fileURLToPath(new URL('test-scan.mjs', import.meta.url))] : [self, '--part', name] })));
const failed = [];
let passed = 0;
for (const { name, text, code } of done) {
  const lines = text.split('\n');
  const fails = lines.filter((l) => l.startsWith('FAIL'));
  passed += lines.filter((l) => l.startsWith('PASS')).length;
  if (code && !fails.length) fails.push(`${name} stopped: ${lines.filter(Boolean).pop()}`);
  failed.push(...fails);
}
console.log(failed.length ? `\n${failed.length} FAILED\n${failed.join('\n')}` : `\nall ${passed} checks passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failed.length ? 1 : 0);
