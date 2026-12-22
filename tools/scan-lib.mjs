// The rules behind `npm run scan`: read a machine package WITHOUT running any of it and list what
// does not belong. Plugin code is parsed and held to an allowlist, so something nobody thought of is
// refused by default instead of slipping through.
//
// This is a tripwire for reviewing contributions, not a sandbox: once merged, plugins run in the page.
import { parseAst } from 'vite';

const BLOCK = 'block'; // must be fixed before merging
const REVIEW = 'review'; // allowed, but a person should look

// ---- what a package may contain ------------------------------------------------------------------
const PATHS = [
  /^[a-z0-9_-]+\.json$/i,
  /^art\/([a-z0-9_-]+\/)*[a-z0-9_.-]+\.(svg|png|jpe?g|webp)$/i,
  /^plugins\/[a-z0-9_-]+\.js$/i,
  /^sounds\/([a-z0-9_-]+\/)*[a-z0-9_.-]+\.(wav|mp3|ogg)$/i,
  /^(README\.md|LICENSE(\.txt)?)$/i,
];
const MAX_FILE = 8 * 1024 * 1024;
const MAX_MACHINE = 24 * 1024 * 1024;
const MAX_CODE = 64 * 1024;
const MAX_PIXELS = 8192;

const starts = (u8, sig, at = 0) => sig.every((b, i) => u8[at + i] === b);
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
const MAGIC = {
  png: (d) => starts(d, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpg: (d) => starts(d, [0xff, 0xd8, 0xff]),
  webp: (d) => starts(d, ascii('RIFF')) && starts(d, ascii('WEBP'), 8),
  wav: (d) => starts(d, ascii('RIFF')) && starts(d, ascii('WAVE'), 8),
  ogg: (d) => starts(d, ascii('OggS')),
  mp3: (d) => starts(d, ascii('ID3')) || (d[0] === 0xff && (d[1] & 0xe0) === 0xe0),
};
MAGIC.jpeg = MAGIC.jpg;

// Characters that make code read differently from how it runs: direction overrides, zero-width, controls.
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]|[\u{e0000}-\u{e007f}]/u;

// ---- what plugin code may use --------------------------------------------------------------------
const GLOBALS = new Set(['undefined', 'NaN', 'Infinity', 'isNaN', 'isFinite', 'parseInt', 'parseFloat', 'Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'Map', 'Set', 'console', 'Float32Array', 'Uint8Array', 'Uint16Array', 'Uint32Array', 'Int32Array']);
// Object.values(x) and friends hand over things without naming them, so only these are allowed.
const OBJECT_OK = new Set(['keys', 'freeze']);

const why = {
  code: 'can turn text into running code',
  page: 'reaches the web page',
  net: 'can load from or send to the network',
  store: "reaches the browser's saved data",
  path: 'reads properties by a text path, which this scan cannot follow',
};
const NAMES = new Map();
const deny = (reason, names) => names.split(' ').forEach((n) => NAMES.set(n, reason));
deny('code', 'constructor prototype __proto__ __defineGetter__ __defineSetter__ __lookupGetter__ __lookupSetter__ caller callee eval Function audioWorklet addModule loadFromUrl importScripts execScript');
deny('page', 'window self top globalThis document ownerDocument defaultView getRootNode contentWindow contentDocument domElement el toastEl flashEl bbCanvas canvas parentElement parentNode innerHTML outerHTML insertAdjacentHTML setHTMLUnsafe srcdoc cssText createElement createElementNS querySelector querySelectorAll getElementById addEventListener attachShadow');
deny('net', 'fetch XMLHttpRequest WebSocket EventSource RTCPeerConnection sendBeacon serviceWorker navigator location src srcset href action');
deny('store', 'storage localStorage sessionStorage indexedDB cookie cookieStore caches getItem setItem removeItem');
const nameProblem = (n) => {
  if (NAMES.has(n)) return why[NAMES.get(n)];
  if (/Loader$|^DefaultLoadingManager$|^LoadingManager$|^ImageUtils$/.test(n)) return why.net;
  if (/^Property(Binding|Mixer)$|^Animation(Mixer|Clip|Action|ObjectGroup)$|KeyframeTrack$/.test(n)) return why.path;
  if (/^on[a-z]+$/.test(n)) return why.page; // onclick, onload … (api.onFrame has a capital)
  return null;
};
const URLISH = /(?:https?|wss?|ftp|file|javascript|blob|data|vbscript):|^\s*\/\/[a-z0-9]/i;
const ATTR_OK = new Set(['position', 'normal', 'color', 'uv', 'uv1', 'size', 'alpha', 'tangent', 'index']);
// Legitimate, but this is how a plugin gets past the tidy api into the game's internals.
const INTERNALS = new Set(['view', 'engine', 'bus']);

const FN = /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;
const isNode = (v) => v && typeof v === 'object' && typeof v.type === 'string';
const kids = (n) => Object.entries(n).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter(isNode).map((c) => [k, c]));
const bare = (n) => (n && /^(ParenthesizedExpression|ChainExpression)$/.test(n.type) ? bare(n.expression) : n);

/** The text an expression always produces ('con' + 'structor' → 'constructor'), or null if it varies. */
function constant(node) {
  const n = bare(node);
  if (!n) return null;
  if (n.type === 'Literal' && !n.regex) return String(n.value);
  if (n.type === 'TemplateLiteral') {
    let s = '';
    for (let i = 0; i < n.quasis.length; i++) {
      s += n.quasis[i].value.cooked;
      if (i < n.expressions.length) { const c = constant(n.expressions[i]); if (c === null) return null; s += c; }
    }
    return s;
  }
  if (n.type === 'BinaryExpression' && n.operator === '+') {
    // two number literals add up rather than join, but a number is harmless as a name either way
    const a = constant(n.left);
    const b = constant(n.right);
    return a === null || b === null ? null : a + b;
  }
  return null;
}

/** Scan one plugin's source. add(level, line, message) */
export function scanCode(src, add) {
  const lineAt = (pos) => src.slice(0, pos).split('\n').length;
  const hidden = HIDDEN.exec(src);
  if (hidden) add(BLOCK, lineAt(hidden.index), `hidden character U+${hidden[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')} (code can look different from what it does)`);
  const long = src.split('\n').findIndex((l) => l.length > 500);
  if (long >= 0) add(BLOCK, long + 1, 'line longer than 500 characters: submit readable source, not minified');

  let ast;
  try {
    ast = parseAst(src);
  } catch (e) {
    add(BLOCK, e.pos ? lineAt(e.pos) : 1, `does not parse as JavaScript: ${String(e.message).split('\n')[1] || e.message}`);
    return;
  }
  const bad = (n, msg) => add(BLOCK, lineAt(n.start), msg);

  // pass 1: scopes, and every value each variable is given
  const scopeOf = new Map();
  const mkScope = (parent, fn) => ({ parent, fn, vars: new Map() });
  const declare = (scope, name, writes) => {
    const v = scope.vars.get(name);
    if (!v) scope.vars.set(name, { writes: writes ? [...writes] : null });
    else if (writes && v.writes) v.writes.push(...writes);
    else v.writes = null; // null = could be anything
  };
  const names = (p) => {
    if (!p) return [];
    switch (p.type) {
      case 'Identifier': return [p.name];
      case 'ObjectPattern': return p.properties.flatMap((q) => names(q.type === 'RestElement' ? q.argument : q.value));
      case 'ArrayPattern': return p.elements.flatMap(names);
      case 'AssignmentPattern': return names(p.left);
      case 'RestElement': return names(p.argument);
      default: return [];
    }
  };
  const build = (n, scope, parent) => {
    let s = scope;
    if (n.type === 'Program') s = mkScope(null, true);
    else if (FN.test(n.type)) {
      if (n.type === 'FunctionDeclaration' && n.id) declare(scope, n.id.name, null);
      s = mkScope(scope, true);
      if (n.type === 'FunctionExpression' && n.id) declare(s, n.id.name, null);
      const ps = Array.isArray(n.params) ? n.params : n.params?.items || [];
      ps.flatMap(names).forEach((x) => declare(s, x, null));
      if (n.type !== 'ArrowFunctionExpression') declare(s, 'arguments', null);
    } else if (/^(BlockStatement|ForStatement|ForInStatement|ForOfStatement|SwitchStatement|StaticBlock)$/.test(n.type)) s = mkScope(scope, false);
    else if (n.type === 'CatchClause') {
      s = mkScope(scope, false);
      names(n.param).forEach((x) => declare(s, x, null));
    } else if (/^Class/.test(n.type) && n.id) {
      if (n.type === 'ClassDeclaration') declare(scope, n.id.name, null);
      s = mkScope(scope, false);
      declare(s, n.id.name, null);
    } else if (n.type === 'VariableDeclaration') {
      let t = scope;
      if (n.kind === 'var') while (!t.fn) t = t.parent;
      const loop = parent && /^For(In|Of)Statement$/.test(parent.type) && parent.left === n;
      for (const d of n.declarations) names(d.id).forEach((x) => declare(t, x, d.id.type === 'Identifier' && !loop ? (d.init ? [d.init] : []) : null));
    }
    scopeOf.set(n, s);
    for (const [, c] of kids(n)) build(c, s, n);
  };
  build(ast, null, null);
  const lookup = (n) => {
    for (let s = scopeOf.get(n); s; s = s.parent) if (s.vars.has(n.name)) return s.vars.get(n.name);
    return null;
  };
  const clobber = (p) => {
    if (!p) return;
    if (p.type === 'Identifier') { const v = lookup(p); if (v) v.writes = null; } else for (const [, c] of kids(p)) clobber(c);
  };
  const collect = (n) => {
    if (n.type === 'AssignmentExpression') {
      if (n.left.type === 'Identifier') { const v = lookup(n.left); if (v?.writes) v.writes.push(n.right); } else if (/Pattern$/.test(n.left.type)) clobber(n.left);
    } else if (/^For(In|Of)Statement$/.test(n.type) && n.left.type !== 'VariableDeclaration') clobber(n.left);
    for (const [, c] of kids(n)) collect(c);
  };
  collect(ast);

  /** true if this can only ever be a number (or true/false), so it cannot spell a property name */
  const numeric = (node, seen = new Set()) => {
    const n = bare(node);
    switch (n.type) {
      case 'Literal': return typeof n.value === 'number' || typeof n.value === 'boolean';
      case 'UpdateExpression': return true;
      case 'UnaryExpression': return /^[-+~!]$/.test(n.operator);
      case 'BinaryExpression': return n.operator !== '+' || (numeric(n.left, seen) && numeric(n.right, seen));
      case 'ConditionalExpression': return numeric(n.consequent, seen) && numeric(n.alternate, seen);
      case 'LogicalExpression': return numeric(n.left, seen) && numeric(n.right, seen);
      case 'CallExpression': {
        const c = bare(n.callee);
        return c.type === 'MemberExpression' && c.object.type === 'Identifier' && c.object.name === 'Math' && !lookup(c.object);
      }
      case 'Identifier': {
        const v = lookup(n);
        if (!v || !v.writes) return false;
        if (seen.has(v)) return true;
        seen.add(v);
        return v.writes.every((w) => numeric(w, seen));
      }
      default: return false;
    }
  };

  const checkName = (n, name) => { const p = nameProblem(name); if (p) bad(n, `\`${name}\` ${p}`); };
  const checkKey = (owner, key, computed) => {
    if (!computed) {
      if (key.type === 'PrivateIdentifier') return;
      checkName(key, key.type === 'Identifier' ? key.name : String(key.value));
      return;
    }
    const c = constant(key);
    if (c !== null) checkName(key, c);
    else if (!numeric(key)) bad(key, 'picks a property by a name worked out at run time, which this scan cannot follow (for a list index write list[+i]; for a lookup use a Map)');
  };

  // pass 2: the rules
  const internals = new Set();
  let calls = 0;
  const visit = (n, parent, role) => {
    switch (n.type) {
      case 'ImportDeclaration': case 'ImportExpression': case 'ExportAllDeclaration': case 'ExportNamedDeclaration':
        bad(n, 'imports and named exports are not allowed: a plugin is one file with one default export');
        return;
      case 'MetaProperty': case 'WithStatement': case 'DebuggerStatement':
        bad(n, `${n.type === 'MetaProperty' ? 'import.meta / new.target' : n.type === 'WithStatement' ? '`with`' : '`debugger`'} is not allowed`);
        break;
      case 'VariableDeclaration':
        // `var` is visible before and outside where it is written, which can make a page global look like a local
        if (n.kind === 'var') bad(n, 'use let or const: `var` can disguise what a name refers to');
        break;
      case 'WhileStatement': case 'DoWhileStatement': case 'ForStatement': {
        const t = n.test ? constant(n.test) : 'true';
        const exits = (m, own) => m.type === 'ReturnStatement' || m.type === 'ThrowStatement' || (m.type === 'BreakStatement' && (own || m.label)) || (!FN.test(m.type) && kids(m).some(([, c]) => exits(c, own && !/^(While|DoWhile|For|ForIn|ForOf|Switch)Statement$/.test(m.type))));
        if (t !== null && !['', '0', 'false', 'null', 'undefined', 'NaN'].includes(t) && !exits(n.body, true)) bad(n, 'endless loop: would freeze the page');
        break;
      }
      case 'MemberExpression': {
        checkKey(n, n.property, n.computed);
        const o = bare(n.object);
        const key = n.computed ? constant(n.property) : n.property.name;
        if (INTERNALS.has(key) && !n.computed) internals.add(key);
        if (o.type === 'Identifier' && !lookup(o) && GLOBALS.has(o.name)) {
          if (o.name === 'Object' && !OBJECT_OK.has(key)) bad(n, `Object.${key ?? '…'} is not allowed (only ${[...OBJECT_OK].map((k) => `Object.${k}`).join(', ')}): it can hand over things without naming them`);
          const target = bare(parent?.type === 'AssignmentExpression' ? parent.left : parent?.type === 'UpdateExpression' ? parent.argument : null);
          if (target === n || (parent?.type === 'UnaryExpression' && parent.operator === 'delete')) bad(n, `changes the built-in ${o.name} for the whole page`);
        }
        break;
      }
      case 'Property':
        checkKey(n, n.key, n.computed);
        break;
      case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty':
        if (n.kind !== 'constructor') checkKey(n, n.key, n.computed);
        break;
      case 'CallExpression': {
        calls++;
        const c = bare(n.callee);
        if (c.type === 'MemberExpression' && !c.computed && /^setAttribute(NS|Node)?$/.test(c.property.name)) {
          const a = n.arguments[0] && constant(n.arguments[0]);
          if (c.property.name !== 'setAttribute' || !ATTR_OK.has(a)) bad(n, `setAttribute is only for geometry (${[...ATTR_OK].join(', ')})`);
        }
        break;
      }
      case 'Literal':
        if (typeof n.value === 'string') checkText(n, n.value);
        break;
      case 'TemplateLiteral': case 'BinaryExpression': {
        const c = constant(n);
        if (c !== null && parent?.type !== 'BinaryExpression') checkText(n, c);
        else if (n.type === 'TemplateLiteral') n.quasis.forEach((q) => checkText(q, q.value.cooked || ''));
        break;
      }
      case 'Identifier': {
        const isRef = !(
          (parent?.type === 'MemberExpression' && role === 'property' && !parent.computed)
          || (/^(Property|MethodDefinition|PropertyDefinition|AccessorProperty)$/.test(parent?.type) && role === 'key' && !parent.computed)
          || /^(LabeledStatement|BreakStatement|ContinueStatement)$/.test(parent?.type)
        );
        if (!isRef || lookup(n)) break;
        if (!GLOBALS.has(n.name)) {
          const p = nameProblem(n.name);
          bad(n, `\`${n.name}\` ${p || 'is not something plugins are given'}`);
        } else if (n.name === 'Object' && !(parent?.type === 'MemberExpression' && role === 'object')) bad(n, '`Object` may only be used as Object.keys / Object.freeze');
        else if (parent?.type === 'AssignmentExpression' && role === 'left') bad(n, `replaces the built-in ${n.name}`);
        break;
      }
      default:
    }
    for (const [k, c] of kids(n)) visit(c, n, k);
  };
  const checkText = (n, s) => {
    if (URLISH.test(s)) bad(n, `contains a web address or data URL: ${JSON.stringify(s.slice(0, 60))}`);
    else if (/<[a-z!/]/i.test(s)) bad(n, `contains markup: ${JSON.stringify(s.slice(0, 60))}`);
    else if (/[A-Za-z0-9+/=_-]{120,}/.test(s)) bad(n, 'long encoded text: could be hiding code');
    else if (s.length > 2 && NAMES.get(s) === 'code') bad(n, `the text "${s}" ${why.code}`);
  };
  visit(ast, null, null);
  if (!ast.body.some((n) => n.type === 'ExportDefaultDeclaration')) add(BLOCK, 1, 'has no default export, so it is not a plugin');
  if (internals.size) add(REVIEW, 0, `reaches past the plugin api into game internals (${[...internals].join(', ')})`);
  add('info', 0, `${src.split('\n').length} lines, ${calls} calls`);
}

// ---- pictures and data ---------------------------------------------------------------------------
function scanSvg(text, add) {
  const lineAt = (i) => text.slice(0, i).split('\n').length;
  const find = (re, msg) => { const m = re.exec(text); if (m) add(BLOCK, lineAt(m.index), msg); };
  if (!/^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/.test(text)) add(BLOCK, 1, 'is not an SVG drawing');
  find(/<!(?:DOCTYPE|ENTITY)/i, 'DOCTYPE / ENTITY can pull in outside content');
  find(/<(?:[\w-]+:)?(?:script|foreignObject|iframe|object|embed|handler|listener|audio|video)\b/i, 'contains an element that can run code or embed a page');
  find(/<\?xml-stylesheet/i, 'loads an outside stylesheet');
  find(/[\s"'/]on[a-z]+\s*=/i, 'has an event handler attribute');
  find(/@import|javascript:/i, 'loads outside content');
  const ok = (v) => /^\s*(#|data:image\/(png|jpe?g|webp);base64,)/i.test(v);
  for (const m of text.matchAll(/(?:[\w-]+:)?(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) if (!ok(m[1] ?? m[2] ?? m[3])) add(BLOCK, lineAt(m.index), `links outside the drawing: ${JSON.stringify((m[1] ?? m[2] ?? m[3]).slice(0, 60))}`);
  for (const m of text.matchAll(/url\(\s*(?:&quot;|["'])?([^)"']*)/gi)) if (!ok(m[1])) add(BLOCK, lineAt(m.index), `links outside the drawing: ${JSON.stringify(m[1].slice(0, 60))}`);
}

function scanJson(value, add) {
  let budget = 200000;
  const walk = (v, at, depth) => {
    if (--budget < 0 || depth > 40) return;
    if (typeof v === 'string') {
      if (URLISH.test(v)) add(BLOCK, 0, `${at} contains a web address: ${JSON.stringify(v.slice(0, 60))}`);
      else if (/(^|[\\/])\.\.([\\/]|$)/.test(v)) add(BLOCK, 0, `${at} points outside the package: ${JSON.stringify(v.slice(0, 60))}`);
      else if (/<[a-z!/]/i.test(v)) add(BLOCK, 0, `${at} contains markup: ${JSON.stringify(v.slice(0, 60))}`);
      if (HIDDEN.test(v.replace(/[\n\t\r]/g, ''))) add(BLOCK, 0, `${at} contains hidden characters`);
    } else if (typeof v === 'number') {
      if (Math.abs(v) > 1e9) add(BLOCK, 0, `${at} is absurdly large (${v}): could freeze the game`);
    } else if (Array.isArray(v)) {
      if (v.length > 2000) add(BLOCK, 0, `${at} has ${v.length} entries (2000 at most)`);
      v.forEach((x, i) => walk(x, `${at}[${i}]`, depth + 1));
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === '__proto__' || k === 'prototype' || k === 'constructor') add(BLOCK, 0, `${at} has the key "${k}", which can tamper with every object in the game`);
        if (k === 'arc' && Array.isArray(x) && x[5] > 1000) add(BLOCK, 0, `${at}.arc asks for ${x[5]} points (1000 at most)`);
        if (k === 'substepHz' && x > 4000) add(BLOCK, 0, `${at}.substepHz is ${x} (4000 at most): could freeze the game`);
        walk(x, at ? `${at}.${k}` : k, depth + 1);
      }
    }
  };
  walk(value, '', 0);
  if (budget < 0) add(BLOCK, 0, 'far too much data');
}

export const LICENSE = 'CC-BY-4.0';
/** The people a machine.json credits. */
export const authorNames = (man) => (Array.isArray(man?.authors) ? man.authors : []).map((a) => (typeof a?.name === 'string' ? a.name.trim() : '')).filter((n) => n && n.length <= 80);

/**
 * Scan one package. files: Map(path → bytes); links: paths that are symlinks or submodules.
 * Returns [{ level: 'block'|'review'|'info', file, line, message }]
 */
export function scanMachine(files, { id = null, links = [] } = {}) {
  const out = [];
  const adder = (file) => (level, line, message) => out.push({ level, file, line, message });
  for (const p of links) out.push({ level: BLOCK, file: p, line: 0, message: 'is a link, not a file: it could pull in files from the computer that packs it' });
  let total = 0;
  const folded = new Map();
  const texts = new Map();
  for (const [path, data] of files) {
    const add = adder(path);
    total += data.length;
    if (folded.has(path.toLowerCase())) add(BLOCK, 0, `has the same name as ${folded.get(path.toLowerCase())} apart from capitals`);
    folded.set(path.toLowerCase(), path);
    if (!PATHS.some((re) => re.test(path))) { add(BLOCK, 0, 'does not belong in a machine (allowed: *.json, art/ pictures, plugins/*.js, sounds/, README.md, LICENSE)'); continue; }
    if (data.length > MAX_FILE) { add(BLOCK, 0, `is ${(data.length / 1048576).toFixed(1)} MB (8 MB at most)`); continue; }
    const ext = path.split('.').pop().toLowerCase();
    if (MAGIC[ext]) {
      if (!MAGIC[ext](data)) add(BLOCK, 0, `is not really a .${ext} file`);
      else if (ext === 'png' && data.length > 24) {
        const dv = new DataView(data.buffer, data.byteOffset);
        const [w, h] = [dv.getUint32(16), dv.getUint32(20)];
        if (w > MAX_PIXELS || h > MAX_PIXELS) add(BLOCK, 0, `is ${w}×${h} pixels (${MAX_PIXELS} at most)`);
      }
      continue;
    }
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    } catch {
      add(BLOCK, 0, 'is not valid UTF-8 text');
      continue;
    }
    texts.set(path, text);
    if (ext === 'svg') scanSvg(text, add);
    else if (ext === 'js') {
      if (data.length > MAX_CODE) add(BLOCK, 0, `is ${(data.length / 1024).toFixed(0)} kB of code (64 kB at most)`);
      else scanCode(text, add);
    } else if (ext === 'json') {
      try { scanJson(JSON.parse(text), add); } catch (e) { add(BLOCK, 0, `is not valid JSON: ${e.message}`); }
    }
  }
  if (total > MAX_MACHINE) out.push({ level: BLOCK, file: '', line: 0, message: `the machine is ${(total / 1048576).toFixed(1)} MB (24 MB at most)` });

  // The manifest decides what is loaded as code, so a picture must not be able to pass as a plugin.
  const add = adder('machine.json');
  let man = null;
  try { man = JSON.parse(texts.get('machine.json')); } catch { /* reported above, or missing */ }
  if (!man || typeof man !== 'object') { if (!files.has('machine.json')) add(BLOCK, 0, 'is missing'); return out; }
  if (id && man.id !== id) add(BLOCK, 0, `id ${JSON.stringify(man.id)} does not match the folder "${id}"`);
  // Who made it, and on what terms. Machines in this repository are CC BY 4.0: anyone may sell them, with credit.
  const authors = authorNames(man);
  if (!authors.length || authors.length !== man.authors.length) add(id ? BLOCK : REVIEW, 0, 'needs "authors": [{ "name": "…" }], one entry with a name for each person who made it');
  for (const a of Array.isArray(man.authors) ? man.authors : []) if (a?.github !== undefined && !/^[a-z0-9](-?[a-z0-9]){0,38}$/i.test(String(a.github))) add(BLOCK, 0, `${JSON.stringify(a.github)} is not a GitHub user name`);
  if (man.license !== LICENSE) add(id ? BLOCK : REVIEW, 0, `needs "license": "${LICENSE}" to be part of this repository (it says ${JSON.stringify(man.license ?? null)})`);
  const listed = Array.isArray(man.plugins) ? man.plugins : man.plugins === undefined ? [] : null;
  if (!listed) add(BLOCK, 0, '"plugins" must be a list');
  for (const p of listed || []) if (!/^plugins\/[a-z0-9_-]+\.js$/i.test(String(p))) add(BLOCK, 0, `loads ${JSON.stringify(p)} as a plugin; plugins must be plugins/*.js`);
  for (const p of files.keys()) if (/^plugins\//.test(p) && !(listed || []).includes(p)) adder(p)(REVIEW, 0, 'is not listed in machine.json, so it is never used');
  return out;
}
