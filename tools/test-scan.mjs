// Checks for the scanner: each sample is something a hostile (or careless) contribution might contain.
// Samples are only ever parsed as text, never run.
import { execFile, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listMachineIds, MACHINES_DIR, readMachineDir } from './machines-lib.mjs';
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
  // each of these once passed the scan and made a browser call another server, or run a text as code
  'colour that loads something': 'api.fx.flash("url(//example.com/a)", 300);',
  'colour that loads something, in pieces': 'api.fx.flash("ur" + "l(/" + "/example.com/a)", 300);',
  'colour that loads something, by another function': `api.fx.flash('image-set("a" 1x)', 300);`,
  'colour that loads something, escaped': 'api.fx.flash("u\\\\72l(a)", 300);',
  'address without a scheme': 'const u = "//example.com/c";',
  'attribute set through call': 'const i = api.view().getImage("a"); i.setAttribute.call(i, api.x, api.y);',
  'attribute set through a name of its own': 'const i = api.view().getImage("a"); const f = i.setAttribute; f.apply(i, api.x);',
  'attribute set by what was taken apart': 'const { setAttribute } = api.view().getImage("a");',
  'attribute with a name worked out at run time': 'api.view().getImage("a").setAttribute(["s", "rc"].join(""), api.x);',
  'attribute by its number': 'api.view().getImage("a").attributes[0].value = api.x;',
  'attribute by item()': 'api.view().getImage("a").attributes.item(0).value = api.x;',
  'attributes in a variable': 'const a = api.view().getImage("a").attributes; a[0].value = api.x;',
  'attributes taken apart': 'const { attributes: [a] } = api.view().getImage("a");',
  'attribute as a node': 'api.view().getImage("a").getAttributeNode(api.x).value = api.y;',
  'markup into a canvas': 'api.view().bbTex.image.appendHTMLUnsafe(api.x);',
  'markup into a canvas, bit by bit': 'api.view().bbTex.image.streamAppendHTMLUnsafe().getWriter().write(api.x);',
  'a new way to do that which nobody has heard of': 'api.view().bbTex.image.pourPage(api.x);',
  'a name of the browser, passed off as its own': 'const mine = { setHTML: 1, lowsrc: 2 }; api.view().bbTex.image.setHTML(api.x);',
  'a name of the browser, as a class member': 'class A { appendHTMLUnsafe() {} }',
  'texture made of a page': 'new api.THREE.HTMLTexture(api.x);',
  'style of a page element': 'api.view().thing.style.background = api.x;',
  'style of a page element, in a variable': 'const s = api.view().thing.style; s.background = api.x;',
  'canvas of the game': 'const c = api.view().bbTex.image.getContext("2d");',
  'drawing that loads something': 'api.view().relief("a", { w: 2 }, (c) => { c.filter = api.x; });',
  'drawing that loads something, taken apart': 'api.view().relief("a", { w: 2 }, (c) => { [c.filter] = [api.x]; });',
  'window out of an event': 'api.view().getImage("a").when("click").subscribe((e) => e.view.open(api.x));',
};
for (const [name, body] of Object.entries(hostile)) check(`code blocked: ${name}`, code(plugin(body)).length > 0);
check('code blocked: never gets to be a plugin', code(plugin('', 'await new Promise(() => {});')).length > 0);
for (const [name, src] of Object.entries({
  'worked out at run time': 'const id = ["__pro", "to__"].join("");\nexport default { id, setup() {} };',
  'that is not a plain word': 'export default { id: "a.b", setup() {} };',
  'that changes': 'export default { get id() { return "a"; }, setup() {} };',
  'given twice': 'export default { id: "a", id: "b", setup() {} };',
  'out of another object': 'const a = { id: "a" };\nexport default { ...a, setup() {} };',
  'out of sight': 'const a = { id: "a", setup() {} };\nexport default a;',
})) check(`code blocked: plugin id ${name}`, code(src).length > 0);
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
  'attributes of geometry': 'const g = new api.THREE.BufferGeometry(); g.setAttribute("aSeed", new api.THREE.BufferAttribute(new Float32Array(9), 3)); g.attributes.aSeed.needsUpdate = true; g.attributes.position.setXYZ(0, 1, 2, 3);',
  'words of its own': 'const mood = { wobble: 3, zest: 1 }; const all = [mood]; all.forEach((m) => api.score.add(m.wobble)); const free = {}; free.quirk = 1; api.score.add(free.quirk);',
  'words of its own in a class': 'class Ghost { giggles = 0; haunt() { this.spooked = true; } } const g = new Ghost(); g.haunt(); api.score.add(g.spooked ? g.giggles : 0);',
  'filter of a list': 'api.score.add([1, 2].filter((n) => n > 1).length + (api.view().lamps?.filter(Boolean).length || 0));',
  'the style of the sound': 'const chip = api.audio.engine.skin.style === "chip"; api.score.add(chip ? 1 : 2);',
  'a setting': 'api.score.add(api.settings.bonus);',
  'a mark on an event': 'api.on("bash", (e) => { if (!e.handled) e.handled = true; });',
  'waiting inside a function': 'const f = async () => { await null; api.score.add(1); }; f();',
  'brackets and slashes in a text': 'api.hud.message("BALL(S) 1/2 // LUCKY (AT LAST)", 1000);',
};
for (const [name, body] of Object.entries(fine)) { const b = code(plugin(body, 'const words = { bonus: 1 };')); check(`code allowed: ${name}`, b.length === 0, b.map((f) => f.message).join('; ')); }
{
  const b = code(await readFile(new URL('../src/plugins/_template.js', import.meta.url), 'utf8'));
  check('code allowed: the template that plugins start from', b.length === 0, b.map((f) => `${f.line}: ${f.message}`).join('; '));
  const typo = code(plugin('api.scroe.add(5);'))[0]?.message;
  check('code blocked: a slip of the pen says what was probably meant', /Did you mean "score"/.test(typo), typo);
}

// whole packages, starting from a real one
const ids = await listMachineIds();
for (const id of ids) { const b = scanMachine(await readMachineDir(id), { id }).filter((f) => f.level === 'block'); check(`bundled machine is clean: ${id}`, b.length === 0, b.map((f) => `${f.file}: ${f.message}`).join('; ')); }
const id = ids[0];
const good = await readMachineDir(id);
const json = (p) => JSON.parse(new TextDecoder().decode(good.get(p)));
const withFile = (p, v) => new Map(good).set(p, typeof v === 'string' ? te.encode(v) : v);
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${inner}</svg>`;
const blocks = (files, opt = {}) => scanMachine(files, { id, ...opt }).filter((f) => f.level === 'block').length > 0;
const changed = (p, fn) => { const o = json(p); fn(o); return withFile(p, JSON.stringify(o)); };
const color = (v, key = 'accent2') => changed('skin.json', (k) => { k.palette[key] = v; });
const bytes = (...parts) => { const d = Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...te.encode(p)] : p))); const out = new Uint8Array(200); out.set(d); return out; };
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
  // each of these once passed the scan and made a browser call another server
  'colour that loads something': color('url(//example.com/a)'),
  'colour that loads something, escaped': color('u\\72l(//example.com/a)'),
  'colour that loads something, by another function': color('image-set("//example.com/a" 1x)'),
  'colour that loads something, with a prefix': color('-webkit-image-set(url(//example.com/a) 1x)'),
  'colour that loads something, tab in the address': color('url("ht\ttp://example.com/a")'),
  'colour that loads something, after a real colour': color('#112233 url( //example.com/a )'),
  'colour that loads something, as a second style': color('red; border-image: url(//example.com/a) 1'),
  'colour that loads something, behind a variable': color('var(--a, url(//example.com/a))', 'ui'),
  'colour that is none': color('none'.toUpperCase() + ' /**/'),
  'interface colour that loads something': color('url(//example.com/a)', 'ui'),
  'skin in a file that is not looked at': new Map(changed('machine.json', (m) => { delete m.skins; m.skin = 'README.md'; })).set('README.md', te.encode(JSON.stringify({ ...json('skin.json'), palette: { accent2: 'url(//example.com/a)' } }))),
  // and these froze or broke the page
  'words of JavaScript as a name': changed('table.json', (t) => { t.lamps[0].id = 'constructor'; }),
  'words of JavaScript as a key': withFile('physics.json', '{"toString": 1}'),
  'data too deep to look through': withFile('physics.json', `{"a": ${'['.repeat(60)}"url(//example.com/a)"${']'.repeat(60)}}`),
  'drawing that repeats what repeats': withFile('art/x.svg', svg(`<g id="a0"><path d="M0 0h9"/></g>${[...Array(9)].map((_, i) => `<g id="a${i + 1}">${`<use href="#a${i}"/>`.repeat(9)}</g>`).join('')}`)),
  'pattern that repeats what repeats': withFile('art/x.svg', svg(`<pattern id="a0"><path d="M0 0h9"/></pattern>${[...Array(9)].map((_, i) => `<pattern id="a${i + 1}">${`<path fill="url(#a${i})"/>`.repeat(9)}</pattern>`).join('')}`)),
  'drawing inside itself': withFile('art/x.svg', svg('<g id="a"><g><use href="#a"/></g></g>')),
  'photo of a huge size': withFile('art/x.jpg', bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0xff, 0xff, 0xff, 0xff])),
  'webp of a huge size': withFile('art/x.webp', bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8X', [10, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff, 0, 0xff, 0xff, 0])),
  'photo that does not say how large it is': withFile('art/x.jpg', bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0])),
  'hours of packed sound': withFile('sounds/x.mp3', Uint8Array.from({ length: 2 ** 21 }, (_, i) => 'ID3'.charCodeAt(i) || 0)),
  'coded style in an svg': withFile('art/x.svg', svg('<rect fill="&#117;rl(//example.com/a)"/>')),
  'escaped style in an svg': withFile('art/x.svg', svg('<style>rect { fill: u\\72l(//example.com/a) }</style>')),
  'image-set in an svg': withFile('art/x.svg', svg('<rect style="fill: image-set(\'//example.com/a\' 1x)"/>')),
  'link that changes in an svg': withFile('art/x.svg', svg('<image href="#a"><set attributeName="href" to="//example.com/a"/></image>')),
  'script under another name in an svg': withFile('art/x.svg', svg('<é:script xmlns:é="http://www.w3.org/2000/svg">1</é:script>')),
  // what the game itself would refuse
  'a part this version does not have': changed('table.json', (t) => { t.elevators = [{ id: 'up', x: 3, y: 4 }]; }),
  'a shot at nothing': changed('rules.json', (r) => { r.shots.x = { on: 'ramp', id: 'no-such-ramp' }; }),
  'a song that cannot be played': changed('skin.json', (s) => { s.sound = { ...s.sound, music: { bpm: 90, beats: 4, parts: { a: { lead: '1 2 x 4' } }, play: { play: 'a b' } } }; }),
  'a machine for a later version': changed('machine.json', (m) => { m.format = 99; }),
};
for (const [name, files] of Object.entries(packages)) check(`package blocked: ${name}`, blocks(files));
check('package blocked: link to another file', blocks(good, { links: ['art/passwd.png'] }));
{
  const found = scanMachine(changed('table.json', (t) => { t.bumpers[0].r = 'big'; }), { id }).find((f) => f.level === 'block');
  check('package blocked: says in which file and what', found?.file === 'table.json' && /"r" must be a number/.test(found.message), JSON.stringify(found));
  // a zip of the whole folder, made on a Mac: the game opens it, so it is looked through the same way
  const folder = new Map([...good].map(([p, d]) => ['my machine/' + p, d])).set('__MACOSX/my machine/._machine.json', te.encode('x'));
  check('package: a zip of the folder is read as the game reads it', !blocks(folder, { id: null }) && blocks(folder.set('my machine/run.sh', te.encode('x')), { id: null }));
}

// zips
const packed = await zip(good);
check('zip: a normal one still opens', (await unzip(packed)).size === good.size);
const lied = packed.slice();
{
  const dv = new DataView(lied.buffer);
  const dir = dv.getUint32(lied.length - 22 + 16, true);
  dv.setUint32(dir + 24, 10, true);
}
check('zip: an entry bigger than it claims is refused', await unzip(lied).then(() => false, (e) => /is damaged/.test(e.message)));

// the pull request path, against a real throwaway repository
const dir = await mkdtemp(join(tmpdir(), 'pinball-scan-'));
try {
  const git = (...a) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: dir, stdio: 'pipe' }).toString();
  const scan = (...a) => new Promise((ok) => { execFile(process.execPath, [fileURLToPath(new URL('./scan.mjs', import.meta.url)), '--pr', ...a], { cwd: dir, encoding: 'utf8' }, (e, stdout, stderr) => ok({ code: e ? e.code : 0, out: stdout + stderr })); });
  const scans = (...list) => Promise.all(list.map((a) => scan(...a))); // these only read the repository, so they can run together
  const src = join(MACHINES_DIR, id);
  await mkdir(join(dir, 'machines'));
  await writeFile(join(dir, 'game.js'), '1\n');
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'base');
  const branch = async (name, fn) => { git('checkout', '-q', 'main'); git('checkout', '-qb', name); await fn(); git('add', '-A', '-f'); git('commit', '-qm', name); git('checkout', '-q', 'main'); };
  await branch('good', () => cp(src, join(dir, 'machines', id), { recursive: true }));
  await branch('bad', async () => { await cp(src, join(dir, 'machines', id), { recursive: true }); await writeFile(join(dir, 'machines', id, 'plugins', 'more.js'), plugin('fetch("/x");')); });
  await branch('link', async () => { await cp(src, join(dir, 'machines', id), { recursive: true }); await symlink('/etc/hosts', join(dir, 'machines', id, 'art', 'hosts.png')); });
  await branch('outside', () => writeFile(join(dir, 'game.js'), '2\n'));
  await branch('command', async () => { await cp(src, join(dir, 'machines', id), { recursive: true }); await writeFile(join(dir, 'machines', id, '::error::x'), 'x'); });
  let [r, ...rest] = await scans(['main', 'good'], ['main', 'bad'], ['main', 'link'], ['main', 'outside'], ['main', 'outside', '--trusted-author'], ['main', 'command']);
  check('pull request: a clean machine passes', r.code === 0 && /clean/.test(r.out), r.out);
  r = rest.shift();
  check('pull request: a bad plugin fails with file and line', r.code === 1 && /plugins\/more\.js:5 /.test(r.out), r.out);
  r = rest.shift();
  check('pull request: a link fails', r.code === 1 && /hosts\.png .*link/.test(r.out), r.out);
  r = rest.shift();
  check('pull request: a change to the game itself fails for an outside author', r.code === 1 && /game\.js/.test(r.out), r.out);
  r = rest.shift();
  check('pull request: the same change from a maintainer is listed but passes', r.code === 0 && /game\.js/.test(r.out), r.out);
  r = rest.shift();
  check('pull request: file names cannot send commands to the runner', r.code === 1 && !r.out.includes('::'), r.out);
  // the machine is now on main, and somebody edits or deletes it
  git('merge', '-q', 'good');
  const mj = join(dir, 'machines', id, 'machine.json');
  await branch('uncredit', () => writeFile(mj, JSON.stringify({ ...json('machine.json'), authors: [{ name: 'Somebody Else' }] })));
  await branch('remix', () => writeFile(mj, JSON.stringify({ ...json('machine.json'), authors: [...json('machine.json').authors, { name: 'Somebody Else' }] })));
  await branch('delete', () => rm(join(dir, 'machines', id), { recursive: true }));
  [r, ...rest] = await scans(['main', 'uncredit'], ['main', 'remix'], ['main', 'delete']);
  check('pull request: taking an original author off a machine fails', r.code === 1 && /no longer credits/.test(r.out), r.out);
  r = rest.shift();
  check('pull request: adding a name beside the original passes, and says whose it was', r.code === 0 && /already here, by/.test(r.out), r.out);
  r = rest.shift();
  check('pull request: deleting a machine fails for an outside author', r.code === 1 && /is deleted/.test(r.out), r.out);
  git('reset', '-q', '--hard', 'HEAD~1'); // back to the start: main without the machine
  const hub = join(dir, '.git', 'hub.git');
  git('init', '-q', '--bare', hub); git('remote', 'add', 'origin', hub); git('push', '-q', 'origin', 'main', 'bad:refs/pull/12/head', 'good:refs/pull/13/head');
  r = await scan('12');
  check('pull request by number: a bad one fails', r.code === 1 && /more\.js/.test(r.out), r.out);
  r = await scan('13');
  check('pull request by number: a clean one passes', r.code === 0 && /clean/.test(r.out), r.out);
  r = await scan('99');
  check('pull request by number: a missing one is an error, not a pass', r.code === 2, r.out);
  git('checkout', '-q', 'bad');
  r = await scan('12');
  check('pull request already checked out is an error, not a pass', r.code === 2 && /switch to main/.test(r.out), r.out);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
