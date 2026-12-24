// Machine packages: every machine packs, unpacks byte for byte and loads. A broken one is refused with words that name the file,
// the place in it and what to do, and whatever is let in can be played.
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { listMachineIds, machineIndex, packMachine, readMachineDir } from '../machines-lib.mjs';
import { scanMachine } from '../scan-lib.mjs';
import { starter } from '../starter.mjs';
import { unzip, zip } from '../../src/machine/zip.js';
import { machineFromFiles, tidy } from '../../src/machine/machine.js';
import { Physics, seeded } from '../../src/core/physics.js';
import { headlessGame, loadLayout } from '../sim-lib.mjs';
import { orrery, tesseract } from '../machines/wonders.mjs';

const te = new TextEncoder();
const td = new TextDecoder();
/** What a player reads when these files (or bytes) are added, or 'ok'. */
async function answer(given) {
  try { return machineFromFiles(given instanceof Map ? given : await unzip(given)).errors.join('\n') || 'ok'; } catch (e) { return e.message; }
}

export default async function pack(check) {
  const ids = await listMachineIds();
  for (const id of ids) {
    try {
      const { bytes, files } = await packMachine(id);
      const back = await unzip(bytes);
      const same = back.size === files.size && [...files].every(([p, data]) => { const b = back.get(p); return b && b.length === data.length && b.every((v, i) => v === data[i]); });
      const m = machineFromFiles(back);
      const again = await packMachine(id);
      const stable = again.bytes.length === bytes.length && again.bytes.every((v, i) => v === bytes[i]);
      check(`[${id}] zip: packs, unpacks byte-for-byte and loads`, same && m.errors.length === 0 && stable, `${files.size} files, ${(bytes.length / 1024).toFixed(0)} kB, reproducible=${stable}`);
    } catch (e) {
      check(`[${id}] zip: packs, unpacks byte-for-byte and loads`, false, e.message.split('\n').slice(0, 4).join(' | '));
    }
  }

  // ---- the machine that `npm run new` makes -------------------------------------------------------------------------
  const good = new Map([...starter('test-machine', 'Test Machine', 'Ann Example')].map(([p, text]) => [p, te.encode(text)]));
  const found = [await answer(good), ...scanMachine(good, { id: 'test-machine' }).filter((f) => f.level === 'block').map((f) => `${f.file}: ${f.message}`)].join(' | ');
  check('new machine: it loads and passes the scan', found === 'ok', found);

  // ---- broken zips ---------------------------------------------------------------------------------------------------
  const bytes = await zip(good);
  const changed = (at, v) => { const b = bytes.slice(); b[at < 0 ? b.length + at : at] = v; return b; };
  const locked = bytes.slice(); // the "has a password" mark on the first entry of the directory at the end
  locked[new DataView(bytes.buffer).getUint32(bytes.length - 6, true) + 8] |= 1;
  const down = new Map([...good].map(([p, d]) => [`My Machine/${p}`, d]));
  const said = {
    'is no zip': [te.encode('<!doctype html><title>404</title>'), /not a zip/],
    'is empty': [new Uint8Array(0), /empty/],
    'was cut off': [bytes.slice(0, bytes.length / 2), /end of the zip is missing/],
    'has one byte changed': [changed(200, bytes[200] ^ 255), /is damaged/],
    'points at places it does not have': [changed(-3, 255), /is damaged/],
    'has a password': [locked, /password/],
    'holds something else': [await zip({ 'photo.jpg': 'x' }), /no machine\.json/],
    'has no table.json': [await zip(new Map([...good].filter(([p]) => p !== 'table.json'))), /table\.json is missing/],
  };
  for (const [what, [b, want]] of Object.entries(said)) { const msg = await answer(b); check(`zip: one that ${what} is refused`, want.test(msg), msg); }
  check('zip: the folder packed instead of the files in it loads as well', (await answer(await zip(new Map([...down, ['__MACOSX/My Machine/._table.json', te.encode('x')], ['My Machine/.DS_Store', te.encode('x')]])))) === 'ok' && tidy(down).has('machine.json'));

  // ---- mistakes in the data --------------------------------------------------------------------------------------------
  /** The good machine with one file changed: as text, or as data. */
  const text = (file, fn) => new Map([...good, [file, te.encode(fn(td.decode(good.get(file))))]]);
  const data = (file, fn) => text(file, (t) => { const o = JSON.parse(t); fn(o); return JSON.stringify(o, null, 2); });
  const slips = {
    'a comma is missing': [text('table.json', (t) => t.replace('"id": "flipL",', '"id": "flipL"')), /^table\.json, line \d+: a comma is missing after "flipL"/],
    'a name has no quotes': [text('rules.json', (t) => t.replace('"story":', 'story:')), /^rules\.json, line \d+: the name story/],
    'a bracket is missing': [text('table.json', (t) => t.trim().slice(0, -1)), /^table\.json, line 1: this \{ is never closed/],
    'it is for a newer version': [data('machine.json', (m) => { m.format = 99; }), /newer version of the game/],
    'a kind of part is not known': [data('table.json', (t) => { t.trampolines = [{ id: 't', x: 1, y: 2 }]; }), /^table\.json, line \d+: "trampolines" is a kind of part this version of the game does not have/],
    'a list is misspelled': [data('table.json', (t) => { t.flipers = t.flippers; delete t.flippers; }), /"flipers" is not known\. Did you mean "flippers"/],
    'a number is in quotes': [data('table.json', (t) => { t.bumpers[1].x = '35'; }), /^table\.json, line \d+: bumpers "b2": "x" must be a number, without quotes/],
    'a material is misspelled': [data('table.json', (t) => { t.walls[0].mat = 'mettal'; }), /^table\.json, line \d+: walls .*no "mat" called "mettal"\. Did you mean "metal"/],
    'a ramp goes nowhere': [data('table.json', (t) => { t.ramps = [{ id: 'up', entry: { x: 20, y: 60 }, path: [[20, 60, 0], [20, 60, 0]] }]; }), /^table\.json, line \d+: ramps "up": "path" must be a list of two or more different points/],
    'two parts share an id': [data('table.json', (t) => { t.posts[1].id = t.posts[0].id; }), /something else has that id already/],
    'a shot waits for a part that is not there': [data('rules.json', (r) => { r.shots.captive.id = 'cup'; }), /^rules\.json, line \d+: shot "captive": .*"cup"\. There is: cap/],
    'a chapter asks for an unknown shot': [data('rules.json', (r) => { r.story.chapters[0].goals[0].shot = 'orbitt'; }), /^rules\.json, line \d+: chapter "plan": .*"orbitt"\. Did you mean "orbit"/],
    'a picture is missing': [data('rules.json', (r) => { r.story.chapters[1].image = 'art/chapters/bild.svg'; }), /^rules\.json, line \d+: chapter "build".*no such file.*Did you mean "art\/chapters\/build\.svg"/],
    'a plugin is missing': [data('machine.json', (m) => { m.plugins = ['plugins/gone.js']; }), /^machine\.json, line \d+: .*"plugins\/gone\.js"/],
    'the word for switching plugins off is misspelled': [data('machine.json', (m) => { m.builtinPlugins = { dissable: ['multiball'] }; }), /^machine\.json, line \d+: "builtinPlugins": "dissable" is not known\. Did you mean "disable"/],
    'a setting is misspelled': [data('physics.json', (p) => { p.flipper = { upSpede: 30 }; }), /^physics\.json, line \d+: "flipper\.upSpede" is not a setting\. Did you mean "upSpeed"/],
    'its scale is not known': [data('skin.json', (s) => { s.sound.scale = 'dorian'; }), /^skin\.json, line \d+: sound "scale": is "dorian"\. There are: major, minor/],
    'a song has a wrong note': [data('skin.json', (s) => { s.sound.music = { parts: { verse: { chords: 'I | V', lead: '1 3 5 - | 2 h 7 -' } }, play: { play: 'verse' } }; }), /^skin\.json, line \d+: verse "lead", bar 2: "h" means nothing here/],
    'something in its room is misspelled': [data('skin.json', (s) => { s.room = { kind: 'forge', flor: '#8a7a66' }; }), /^skin\.json, line \d+: "room": "flor" is not known\. Did you mean "floor"/],
    'a colour is none': [data('skin.json', (s) => { s.palette.accent = 'url(//example.com/a.png)'; }), /^skin\.json, line \d+: "palette\.accent" .*not a colour/],
  };
  for (const [what, [files, want]] of Object.entries(slips)) { const msg = await answer(files); check(`a machine is explained when ${what}`, want.test(msg), msg.split('\n')[0]); }
  // Some colours end up in the page's styles, where another word could call another server. So in each file of each machine all of them are
  // spoiled at once, and every one must be told off.
  const loose = [];
  let colours = 0;
  for (const id of ids) {
    const files = await readMachineDir(id);
    for (const p of ['table.json', 'skin.json', 'rules.json'].filter((f) => files.has(f))) {
      let n = 0;
      const spoil = (v) => {
        if (typeof v === 'string') return /^(#[\da-f]{3,8}$|(rgb|hsl)a?\()/i.test(v) ? (n++, 'url(//elsewhere.example)') : v;
        const was = n;
        const out = v && typeof v === 'object' ? (Array.isArray(v) ? v.map(spoil) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, spoil(x)]))) : v;
        if (Array.isArray(v) && typeof v[0] === 'string') n = Math.min(n, was + 1); // a list of them is told off once
        return out;
      };
      const own = JSON.parse(td.decode(files.get(p)));
      // and what no machine has painted yet
      if (id === ids[0] && p === 'table.json') own.contraptions = [...(own.contraptions || []), tesseract(), orrery()];
      if (id === ids[0] && p === 'table.json') own.clocks = [{ id: 'odd', x: 20, y: 60, r: 3, face: '#f3ead2', color: '#7af0d0' }];
      if (id === ids[0] && p === 'rules.json') own.story.chapters[0].onStart = [{ room: { color: '#ff0000', lasers: { n: 9, color: '#00ff00' } } }];
      const bad = te.encode(JSON.stringify(spoil(own)));
      const told = (await answer(new Map(files).set(p, bad))).split('\n').filter((e) => e.includes('colour')).length;
      if (told < n) loose.push(`${id}/${p}: ${n - told} of ${n}`);
      colours += n;
    }
  }
  check('nothing but a colour is let in where a machine names one', colours > 100 && !loose.length, loose.join(', ') || `${colours} places`);
  const still = Object.entries(slips).filter(([, [files]]) => { try { return machineFromFiles(files, true).errors.length; } catch { return true; } }).map(([what]) => what);
  check('a machine that came with the arcade is spared only the long look at how its parts stand together', still.length === Object.keys(slips).length - 1 && !still.includes('two parts share an id'), `${still.length} of ${Object.keys(slips).length} mistakes are found all the same`);
  const bare = machineFromFiles(data('skin.json', (s) => { for (const k of Object.keys(s)) delete s[k]; s.palette = { accent: '#ff0000' }; })).skins[0];
  check('a skin with nothing but one colour is filled up from the house table', bare.palette.ui === '#ff0000' && !!bare.palette.bg1 && !!bare.materials.ball && !!bare.lighting.key && bare.backbox.title === 'Test Machine');

  // one mistake at a time, anywhere in the data of any machine: it is explained, or the machine can still be played
  const every = await Promise.all(ids.map(readMachineDir));
  const quiet = console.error;
  const wrong = [];
  let explained = 0;
  for (let k = 1; k <= 60; k++) {
    const { files, what } = slip(every[k % every.length], k);
    let m;
    try { m = machineFromFiles(files); } catch (e) { if (/^(Type|Range|Reference)Error$/.test(e.name)) wrong.push(`${what}: ${e.message}`); explained++; continue; }
    if (m.errors.length) { explained++; continue; }
    const faults = [];
    console.error = (...a) => faults.push(a.map((x) => x?.message || x).join(' '));
    try {
      const g = await headlessGame('classic', { change: (x) => Object.assign(x, m, { manifest: {} }) });
      g.game.start(); g.tick(0.5); g.physics.plungerPull(true); g.tick(1); g.physics.plungerPull(false); g.tick(8);
      if (!Number.isFinite(g.game.state.score + g.physics.balls.reduce((s, b) => s + b.x + b.y + b.vx + b.vy, 0))) faults.push('something is NaN');
    } catch (e) { faults.push(e.message); }
    console.error = quiet;
    if (faults.length) wrong.push(`${what}: ${faults[0]}`);
  }
  check('sixty machines with one mistake each: explained, or they play', !wrong.length, `${explained} explained; ${wrong.slice(0, 3).join(' | ')}`);

  // ---- the arcade's list ----------------------------------------------------------------------------------------------
  console.error = () => {};
  const row = await machineIndex(async (id) => { if (id === ids[0]) throw new Error('table.json, line 3: a comma is missing'); return readMachineDir(id); });
  console.error = quiet;
  check('one broken machine does not take the others out of the arcade', row.length === ids.length && row.some((m) => m.id === ids[0]) && row.filter((m) => m.name && m.id !== ids[0]).length === ids.length - 1, row.map((m) => m.name || m.id).join(', '));

  // ---- the built page, for a host of its own and as part of somebody's site ----------------------------------------------
  const out = await mkdtemp(join(tmpdir(), 'pinball-build-'));
  for (const hosted of ['', '1']) {
    process.env.VITE_HOSTED = hosted;
    await build({ root: fileURLToPath(new URL('../..', import.meta.url)), logLevel: 'silent', build: { outDir: join(out, hosted), emptyOutDir: true } });
    const html = (await readFile(join(out, hosted, 'index.html'), 'utf8')).replaceAll('&#39;', "'");
    const [, policy = 'no policy'] = html.match(/<head>\s*<meta http-equiv="Content-Security-Policy" content="([^"]*)"/) || [];
    const zips = (await readdir(join(out, hosted, 'machines'))).filter((f) => f.endsWith('.zip'));
    const wide = [...html.matchAll(/ (?:src|href)="([^"]*)"/g)].map((m) => m[1]).filter((a) => !/^(\.\/|data:)/.test(a));
    check(`build${hosted && ' with VITE_HOSTED'}: every machine is in it, it runs from any folder, and may load nothing from elsewhere`, zips.length === ids.length && !wide.length && policy.startsWith("default-src 'none'") && policy.includes('https:') === !hosted && !/\*|http:/.test(policy), [`${zips.length} zips`, ...wide, policy].join(', '));
  }
  await rm(out, { recursive: true });

  // physics.json really changes the feel: each machine's slope comes from its own file
  const gs = {};
  for (const id of ['classic', ...ids]) gs[id] = new Physics(await loadLayout(id)).g;
  check('physics.json: machines have their own slope', new Set(Object.values(gs).map((g) => g.toFixed(1))).size >= Math.min(3, ids.length), Object.entries(gs).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') + ' cm/s²');
}

/** The machine with one random thing in its data gone, misspelled, or changed into something else. */
function slip(good, k) {
  const rnd = seeded(k * 7919);
  for (let i = 0; i < 5; i++) rnd();
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  const file = pick(['table.json', 'table.json', 'rules.json', 'physics.json', 'skin.json', 'machine.json']);
  const data = JSON.parse(td.decode(good.get(file)));
  const spots = [];
  const walk = (o, at) => { for (const [key, v] of Object.entries(o)) { spots.push([o, key, `${at}.${key}`]); if (v && typeof v === 'object') walk(v, `${at}.${key}`); } };
  walk(data, file);
  const [o, key, at] = pick(spots);
  const was = o[key];
  const how = pick(['gone', 'misspelled', 'null', 'text', 'list', '-1', '1e9', 'banana', 'constructor']);
  if (how === 'gone' || how === 'misspelled') {
    if (Array.isArray(o)) o.splice(+key, 1); else delete o[key];
    if (how === 'misspelled' && !Array.isArray(o)) o[key.slice(0, 1) + key.slice(2)] = was;
  } else o[key] = { null: null, text: String(was), list: [was], '-1': -1, '1e9': 1e9, banana: 'banana', constructor: 'constructor' }[how];
  return { files: new Map([...good, [file, te.encode(JSON.stringify(data))]]), what: `${at} ${how}` };
}
