// Checks for the scanner: each sample is something a hostile (or careless) contribution might contain.
// Samples are only ever parsed as text, never run.
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listMachineIds, readMachineDir } from './machines-lib.mjs';
import { scanCode, scanMachine } from './scan-lib.mjs';
import { unzip, zip } from '../src/machine/zip.js';

let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info && !ok ? '  ' + info : ''}`); };
const te = new TextEncoder();

const code = (src) => { const out = []; scanCode(src, (level, line, message) => out.push({ level, line, message })); return out.filter((f) => f.level === 'block'); };
const plugin = (body, top = '') => `${top}\nexport default {\n  id: 'x',\n  setup(api) {\n    ${body}\n  },\n};\n`;

const hostile = {
  'network request': 'fetch("/x");',
  'reads saved data': 'api.score.add(localStorage.length);',
  'saved data through the game object': 'const s = api.game.storage;',
  'page through the renderer': 'const w = api.view().renderer.domElement;',
  'page by destructuring': 'const { el: { ownerDocument: d } } = api.view();',
  'Function constructor': '(() => {}).constructor("alert(1)")();',
  'constructor in brackets': 'api.on["constructor"]("x")();',
  'constructor in pieces': 'api.on["con" + "structor"]("x")();',
  'constructor in a template': 'api.on[`con${"struct"}or`]("x")();',
  'constructor with escapes': 'api.on["\\x63onstructor"]("x")();',
  'escaped identifier': 'api.on.\\u0063onstructor("x")();',
  'name built at run time': 'const k = ["con", "structor"].join(""); api.on[k]("x")();',
  'name through a variable that looks like a number': 'let k = 0; k = "constructor"; api.on[k];',
  'name through += on a number': 'let k = 0; k += "x"; api.on[k];',
  'name smuggled as a list index': '({ forEach(f) { f(0, api.x); } }).forEach((d, i) => api.on[i]);',
  'computed name while destructuring': 'const { [api.x]: c } = api.on;',
  'computed key on a new object': 'api.view().thing({ [api.x]: "<img>" });',
  'shadowed global': '{ let window = 1; } window.alert(1);',
  'global by another name': 'top.alert(1);',
  'global hidden by var': 'const f = (w = window) => { var window; return w; }; f();',
  'markup in text': 'api.hud.message("<img src=x>");',
  'eval': 'eval("1");',
  'timer with text': 'setTimeout("alert(1)", 1);',
  'loader': 'new api.THREE.TextureLoader().load("x.png");',
  'property path reader': 'api.THREE.PropertyBinding.create(api.view(), ".x");',
  'image address': 'api.view().getImage("a").src = api.x;',
  'event handler': 'api.view().thing.onclick = () => {};',
  'handler attribute': 'api.view().thing.setAttribute("onclick", "alert(1)");',
  'values without names': 'for (const v of Object.values(api.game)) v.go();',
  'Object by another name': 'const O = Object; O.values(api.game);',
  'tampers with Math': 'Math.random = () => 0;',
  'web address': 'const u = "https://example.com/c";',
  'data address': 'const u = "data:text/javascript,1";',
  'endless while': 'while (true) { api.score.add(1); }',
  'endless for': 'for (;;) { for (;;) { break; } }',
  'dynamic import': 'import("./x.js");',
  'encoded blob': `const s = "${'QUJD'.repeat(60)}";`,
  'minified': `const a = [${'1,'.repeat(400)}1];`,
  'hidden direction mark': 'const a = 1; // \u202e gnp',
};
for (const [name, body] of Object.entries(hostile)) check(`code blocked: ${name}`, code(plugin(body)).length > 0);
check('code blocked: import at the top', code(plugin('', 'import x from "./y.js";')).length > 0);
check('code blocked: does not parse', code('export default {').length > 0);
check('code blocked: points at the right line', code(plugin('const a = 1;\n    fetch("/x");'))[0]?.line === 6);

const fine = {
  'list index from a counter': 'const c = ["a", "b"]; let n = 0; api.on("x", () => c[n++ % c.length]);',
  'loop index': 'const c = [1, 2]; for (let i = 0; i < c.length; i++) api.score.add(c[i]);',
  'index marked as a number': 'const c = [1, 2]; c.forEach((d, i) => api.score.add(c[+i]));',
  'geometry': 'const g = new api.THREE.BufferGeometry(); g.setAttribute("position", new api.THREE.BufferAttribute(new Float32Array(9), 3)); api.addObject(new api.THREE.Line(g));',
  'names of its own': 'const top = 3; const parent = { size: top }; api.score.add(parent.size);',
  'loop that ends': 'let n = 0; while (true) { if (n++ > 5) break; }',
  'Map lookup': 'const m = new Map([["a", 1]]); api.on("x", (e) => api.score.add(m.get(e.id) || 0));',
  'classes': 'class A { constructor(n) { this.n = n; } get() { return this.n; } } api.score.add(new A(2).get());',
};
for (const [name, body] of Object.entries(fine)) { const b = code(plugin(body)); check(`code allowed: ${name}`, b.length === 0, b.map((f) => f.message).join('; ')); }

// whole packages, starting from a real one
const ids = await listMachineIds();
for (const id of ids) { const b = scanMachine(await readMachineDir(id), { id }).filter((f) => f.level === 'block'); check(`bundled machine is clean: ${id}`, b.length === 0, b.map((f) => `${f.file}: ${f.message}`).join('; ')); }
const id = ids[0];
const good = await readMachineDir(id);
const json = (p) => JSON.parse(new TextDecoder().decode(good.get(p)));
const withFile = (p, v) => new Map(good).set(p, typeof v === 'string' ? te.encode(v) : v);
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${inner}</svg>`;
const blocks = (files, opt = {}) => scanMachine(files, { id, ...opt }).filter((f) => f.level === 'block').length > 0;
const packages = {
  'script in an svg': withFile('art/x.svg', svg('<script>1</script>')),
  'handler in an svg': withFile('art/x.svg', svg('<g onload="1"/>')),
  'outside link in an svg': withFile('art/x.svg', svg('<image href="https://example.com/a.png"/>')),
  'disguised link in an svg': withFile('art/x.svg', svg('<a xlink:href="&#106;avascript:1"/>')),
  'outside style in an svg': withFile('art/x.svg', svg('<rect fill="url(//example.com/a)"/>')),
  'entity in an svg': withFile('art/x.svg', '<!DOCTYPE svg [<!ENTITY a "b">]>' + svg('')),
  'web page called .svg': withFile('art/x.svg', '<html></html>'),
  'code called .png': withFile('art/x.png', 'export default {}'),
  'picture loaded as a plugin': withFile('machine.json', JSON.stringify({ ...json('machine.json'), plugins: ['art/x.png'] })),
  'code outside plugins/': withFile('tools.js', 'export default {}'),
  'hidden file': withFile('.npmrc', 'x=1'),
  'program file': withFile('sounds/run.sh', 'echo'),
  '__proto__ in json': withFile('physics.json', '{"__proto__": {"a": 1}}'),
  'web address in json': withFile('skin.json', JSON.stringify({ ...json('skin.json'), playfield: { art: 'https://example.com/x.svg' } })),
  'path out of the package': withFile('skin.json', JSON.stringify({ ...json('skin.json'), playfield: { art: '../../x.svg' } })),
  'markup in a name': withFile('machine.json', JSON.stringify({ ...json('machine.json'), name: '<img src=x>' })),
  'freezing arc': withFile('table.json', JSON.stringify({ ...json('table.json'), walls: [{ id: 'w', pts: [{ arc: [0, 0, 1, 0, 1, 900000] }] }] })),
  'freezing physics rate': withFile('physics.json', '{"substepHz": 900000}'),
  'id does not match folder': withFile('machine.json', JSON.stringify({ ...json('machine.json'), id: 'other' })),
  'nobody credited': withFile('machine.json', JSON.stringify({ ...json('machine.json'), authors: [] })),
  'an author without a name': withFile('machine.json', JSON.stringify({ ...json('machine.json'), authors: [{ name: 'A' }, { github: 'b' }] })),
  'no licence': withFile('machine.json', JSON.stringify({ ...json('machine.json'), license: undefined })),
  'names differing in capitals': withFile('Physics.json', '{}'),
};
for (const [name, files] of Object.entries(packages)) check(`package blocked: ${name}`, blocks(files));
check('package blocked: link to another file', blocks(good, { links: ['art/passwd.png'] }));

// zips
const packed = await zip(good);
check('zip: a normal one still opens', (await unzip(packed)).size === good.size);
const lied = packed.slice();
{
  const dv = new DataView(lied.buffer);
  const dir = dv.getUint32(lied.length - 22 + 16, true);
  dv.setUint32(dir + 24, 10, true);
}
check('zip: an entry bigger than it claims is refused', await unzip(lied).then(() => false, (e) => /bigger/.test(e.message)));

// the pull request path, against a real throwaway repository
const dir = await mkdtemp(join(tmpdir(), 'pinball-scan-'));
try {
  const git = (...a) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: dir, stdio: 'pipe' }).toString();
  const scan = (...a) => { const r = spawnSync(process.execPath, [new URL('./scan.mjs', import.meta.url).pathname, '--pr', ...a], { cwd: dir, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  const src = new URL(`../machines/${id}`, import.meta.url).pathname;
  await mkdir(join(dir, 'machines'));
  await writeFile(join(dir, 'game.js'), '1\n');
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'base');
  const branch = async (name, fn) => { git('checkout', '-q', 'main'); git('checkout', '-qb', name); await fn(); git('add', '-A', '-f'); git('commit', '-qm', name); git('checkout', '-q', 'main'); };
  await branch('good', () => cp(src, join(dir, 'machines', id), { recursive: true }));
  await branch('bad', async () => { await cp(src, join(dir, 'machines', id), { recursive: true }); await writeFile(join(dir, 'machines', id, 'plugins', 'more.js'), plugin('fetch("/x");')); });
  await branch('link', async () => { await cp(src, join(dir, 'machines', id), { recursive: true }); await symlink('/etc/hosts', join(dir, 'machines', id, 'art', 'hosts.png')); });
  await branch('outside', () => writeFile(join(dir, 'game.js'), '2\n'));
  await branch('command', async () => { await cp(src, join(dir, 'machines', id), { recursive: true }); await writeFile(join(dir, 'machines', id, '::error::x'), 'x'); });
  let r = scan('main', 'good');
  check('pull request: a clean machine passes', r.code === 0 && /clean/.test(r.out), r.out);
  r = scan('main', 'bad');
  check('pull request: a bad plugin fails with file and line', r.code === 1 && /plugins\/more\.js:5 /.test(r.out), r.out);
  r = scan('main', 'link');
  check('pull request: a link fails', r.code === 1 && /hosts\.png .*link/.test(r.out), r.out);
  r = scan('main', 'outside');
  check('pull request: a change to the game itself fails for an outside author', r.code === 1 && /game\.js/.test(r.out), r.out);
  r = scan('main', 'outside', '--trusted-author');
  check('pull request: the same change from a maintainer is listed but passes', r.code === 0 && /game\.js/.test(r.out), r.out);
  // the machine is now on main, and somebody edits or deletes it
  git('merge', '-q', 'good');
  const mj = join(dir, 'machines', id, 'machine.json');
  await branch('uncredit', () => writeFile(mj, JSON.stringify({ ...json('machine.json'), authors: [{ name: 'Somebody Else' }] })));
  await branch('remix', () => writeFile(mj, JSON.stringify({ ...json('machine.json'), authors: [...json('machine.json').authors, { name: 'Somebody Else' }] })));
  await branch('delete', () => rm(join(dir, 'machines', id), { recursive: true }));
  r = scan('main', 'uncredit');
  check('pull request: taking an original author off a machine fails', r.code === 1 && /no longer credits/.test(r.out), r.out);
  r = scan('main', 'remix');
  check('pull request: adding a name beside the original passes, and says whose it was', r.code === 0 && /already here, by/.test(r.out), r.out);
  r = scan('main', 'delete');
  check('pull request: deleting a machine fails for an outside author', r.code === 1 && /is deleted/.test(r.out), r.out);
  git('reset', '-q', '--hard', 'HEAD~1'); // back to the start: main without the machine
  const hub = join(dir, '.git', 'hub.git');
  git('init', '-q', '--bare', hub); git('remote', 'add', 'origin', hub); git('push', '-q', 'origin', 'main', 'bad:refs/pull/12/head', 'good:refs/pull/13/head');
  r = scan('12');
  check('pull request by number: a bad one fails', r.code === 1 && /more\.js/.test(r.out), r.out);
  r = scan('13');
  check('pull request by number: a clean one passes', r.code === 0 && /clean/.test(r.out), r.out);
  r = scan('99');
  check('pull request by number: a missing one is an error, not a pass', r.code === 2, r.out);
  git('checkout', '-q', 'bad');
  r = scan('12');
  check('pull request already checked out is an error, not a pass', r.code === 2 && /switch to main/.test(r.out), r.out);
  git('checkout', '-q', 'main');
  r = scan('main', 'command');
  check('pull request: file names cannot send commands to the runner', r.code === 1 && !r.out.includes('::'), r.out);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
