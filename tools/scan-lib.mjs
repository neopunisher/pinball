// The rules behind `npm run scan`: read a machine package WITHOUT running any of it and list what
// does not belong. Plugin code is parsed and held to an allowlist, so something nobody thought of is
// refused by default instead of slipping through.
//
// This is a tripwire for reviewing contributions, not a sandbox: once merged, plugins run in the page.
import { readFileSync, readdirSync } from 'node:fs';
import { parseAst } from 'vite';
import { problems } from '../src/core/music.js';
import { guess } from '../src/machine/check.js';
import { machineFromFiles, tidy } from '../src/machine/machine.js';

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
const MAX_SOUND = 1024 * 1024; // of .mp3 or .ogg: packed sound can unpack to hours
const MAX_PIXELS = 8192;
const MAX_SHAPES = 50000;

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
deny('page', 'window self top globalThis document ownerDocument defaultView getRootNode contentWindow contentDocument domElement el toastEl flashEl bbCanvas canvas parentElement parentNode innerHTML outerHTML insertAdjacentHTML setHTMLUnsafe srcdoc cssText textContent classList appendChild createElement createElementNS createCanvasElement HTMLTexture getContext querySelector querySelectorAll getElementById addEventListener removeEventListener dispatchEvent attachShadow');
deny('net', 'fetch XMLHttpRequest WebSocket EventSource RTCPeerConnection sendBeacon serviceWorker navigator location src srcset crossOrigin href action getDataURL resolveURL setURLModifier setMediaElementSource');
deny('store', 'storage localStorage sessionStorage indexedDB cookie cookieStore caches getItem setItem removeItem');
// Neither a plugin nor the engine may give one of its own things a name like this: it could be the browser's.
const PAGE = /HTML|Unsafe|Attribut|Namespace|Element|Document|Window|Sibling|Cookie|Storage|Script|Worklet|NamedItem|(^|[a-z])(Src|URL|Url|Href)|^src|^(child|node|client|scroll|offset|webkit|aria)[A-Z]|(Child|Node|Nodes|Children)$|^(insert|attach|adopt|import)[A-Z]|src$|^(innerText|outerText|className|shadowRoot|dataset|nonce|sizes|longDesc|useMap|when)$/;
const nameProblem = (n) => {
  if (NAMES.has(n)) return why[NAMES.get(n)];
  if (/Loader$|^DefaultLoadingManager$|^LoadingManager$|^ImageUtils$/.test(n)) return why.net;
  if (/^Property(Binding|Mixer)$|^Animation(Mixer|Clip|Action|ObjectGroup)$|KeyframeTrack$/.test(n)) return why.path;
  if (/^on(?!ce$)[a-z]+$/.test(n)) return why.page; // onclick, onload … (api.onFrame has a capital)
  return null;
};
const URLISH = /(?:https?|wss?|ftp|file|javascript|blob|data|vbscript):|^\s*\/\/[a-z0-9]|\b(?:url|(?:-webkit-)?image-set|cross-fade)\s*\(/i;
const ATTR_OK = /^(position|normal|color|uv|uv1|size|alpha|tangent|index|a[A-Z]\w*)$/;
// Legitimate, but this is how a plugin gets past the tidy api into the game's internals.
const INTERNALS = new Set(['view', 'engine', 'bus']);
// what a drawing function gets to paint with (view.relief)
const DRAWING = 'fillStyle strokeStyle lineWidth lineCap lineJoin miterLimit lineDashOffset setLineDash font textAlign textBaseline letterSpacing globalAlpha globalCompositeOperation shadowColor shadowBlur shadowOffsetX shadowOffsetY beginPath closePath moveTo lineTo bezierCurveTo quadraticCurveTo arc arcTo ellipse rect roundRect fill stroke clip fillRect strokeRect clearRect fillText strokeText measureText save restore translate rotate scale transform createLinearGradient createRadialGradient createPattern addColorStop drawImage';

const FN = /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;
const isNode = (v) => v && typeof v === 'object' && typeof v.type === 'string';
function kids(n) {
  const out = [];
  for (const [k, v] of Object.entries(n)) {
    if (Array.isArray(v)) { for (const c of v) if (isNode(c)) out.push([k, c]); } else if (isNode(v)) out.push([k, v]);
  }
  return out;
}
const bare = (n) => (n && /^(ParenthesizedExpression|ChainExpression)$/.test(n.type) ? bare(n.expression) : n);

/** Collect the names a source defines: keys it writes out, members of its classes, what they put on `this`, its exports.
 *  marks: gets what it puts on things that it was given. */
function definitions(n, into, marks) {
  if (n.type === 'ObjectExpression' || n.type === 'ClassBody') {
    for (const p of n.properties || n.body) {
      const key = p.key && (p.computed ? constant(p.key) : p.key.name ?? String(p.key.value));
      if (key) into.add(key);
      if (key === 'key' && p.value?.type === 'Literal') into.add(String(p.value.value)); // settings: [{ key: 'speed', … }] → api.settings.speed
    }
  } else if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed) (n.left.object.type === 'ThisExpression' ? into : marks)?.add(n.left.property.name);
  else if (n.type === 'ExportSpecifier') into.add(n.exported.name);
  for (const [, c] of kids(n)) definitions(c, into, marks);
  return into;
}
/**
 * What a property may be called. Browsers keep getting new ways to load things and to write into the page, and nobody can list
 * them all. So a name must be one that JavaScript, three.js, the engine or the machine itself defines, and any other is refused.
 */
let known = null;
function knownNames() {
  if (known) return known;
  const js = new Set();
  const samples = [Object, Array, String, Number, Boolean, Map, Set, RegExp, Float32Array].flatMap((C) => [C, C.prototype]);
  for (const s of [...samples, () => {}, Math, console, [].values(), new Map().keys(), (function* () {})()]) for (let o = s; o; o = Object.getPrototypeOf(o)) for (const n of Object.getOwnPropertyNames(o)) js.add(n);
  const engine = new Set(DRAWING.split(' '));
  const read = (url, into) => definitions(parseAst(readFileSync(url, 'utf8')), into, engine);
  const three = import.meta.resolve('three');
  for (const f of ['three.core.js', 'three.module.js']) read(new URL(f, three), js);
  for (const d of ['core', 'render', 'plugins', 'skins', 'table']) {
    const dir = new URL(`../src/${d}/`, import.meta.url);
    for (const f of readdirSync(dir, { recursive: true })) if (f.endsWith('.js')) read(new URL(f, dir), engine);
  }
  return (known = { js, engine });
}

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

/** Scan one plugin's source. add(level, line, message). own: names that the rest of the machine brings. */
export function scanCode(src, add, own = []) {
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

  const { js, engine } = knownNames();
  const mine = definitions(ast, new Set(own));
  const checkName = (n, name, use = true) => {
    const p = nameProblem(name) || (!js.has(name) && PAGE.test(name) ? `sounds like a part of the web page${use ? '' : ': call it something else'}` : null);
    if (p) bad(n, `\`${name}\` ${p}`);
    else if (use && !js.has(name) && !engine.has(name) && !mine.has(name) && !/^\d+$/.test(name)) bad(n, `\`${name}\` is no part of the game, of three.js or of this machine, so this scan cannot tell what it does${guess(name, [...mine, ...engine, ...js]) || '. (Keep things of your own in variables, or in an object that you write out)'}`);
  };
  const checkKey = (key, computed, use) => {
    if (!computed) {
      if (key.type === 'PrivateIdentifier') return;
      checkName(key, key.type === 'Identifier' ? key.name : String(key.value), use);
      return;
    }
    const c = constant(key);
    if (c !== null) checkName(key, c, use);
    else if (!numeric(key)) bad(key, 'picks a property by a name worked out at run time, which this scan cannot follow (for a list index write list[+i]; for a lookup use a Map)');
  };

  // pass 2: the rules
  const internals = new Set();
  let calls = 0;
  const visit = (n, parent, role, inside = false) => {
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
        const o = bare(n.object);
        const writes = o.type === 'Identifier' && lookup(o)?.writes;
        const mine = writes?.length && writes.every((w) => bare(w).type === 'ObjectExpression'); // const mine = {}; mine.hits = 0
        const named = (a) => ATTR_OK.test(a ?? '');
        checkKey(n.property, n.computed, !mine && !(o.type === 'MemberExpression' && !o.computed && o.property.name === 'attributes'));
        const key = n.computed ? constant(n.property) : n.property.name;
        // Pictures and canvases have these as well, and there an attribute can load something. Geometry names its attributes.
        const up = parent?.type === 'ChainExpression' ? null : parent;
        if (key === 'setAttribute' && !(up?.type === 'CallExpression' && role === 'callee' && named(constant(up.arguments[0])))) bad(n, 'setAttribute is only for geometry, and called right there: geometry.setAttribute("position", …)');
        if (key === 'attributes' && !(up?.type === 'MemberExpression' && role === 'object' && named(up.computed ? constant(up.property) : up.property.name))) bad(n, '`attributes` is only for geometry, with the name right after it: geometry.attributes.position');
        if (key === 'style' && !/^(BinaryExpression|SwitchStatement)$/.test(parent?.type)) bad(n, '`style` can only be compared, as in api.audio.engine.skin.style === "chip": the styles of the page are not for plugins');
        if (INTERNALS.has(key) && !n.computed) internals.add(key);
        if (o.type === 'Identifier' && !lookup(o) && GLOBALS.has(o.name)) {
          if (o.name === 'Object' && !OBJECT_OK.has(key)) bad(n, `Object.${key ?? '…'} is not allowed (only ${[...OBJECT_OK].map((k) => `Object.${k}`).join(', ')}): it can hand over things without naming them`);
          const target = bare(parent?.type === 'AssignmentExpression' ? parent.left : parent?.type === 'UpdateExpression' ? parent.argument : null);
          if (target === n || (parent?.type === 'UnaryExpression' && parent.operator === 'delete')) bad(n, `changes the built-in ${o.name} for the whole page`);
        }
        break;
      }
      case 'Property': {
        const taken = parent.type === 'ObjectPattern'; // const { a } = b uses the name, { a: 1 } makes it
        checkKey(n.key, n.computed, taken);
        if (taken && /^(setAttribute|attributes|style)$/.test(n.computed ? constant(n.key) : n.key.name)) bad(n, 'take attributes and styles from what they belong to, not apart');
        break;
      }
      case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty':
        if (n.kind !== 'constructor') checkKey(n.key, n.computed, false);
        break;
      case 'CallExpression':
        calls++;
        break;
      case 'AwaitExpression':
        if (!inside) bad(n, 'waits at the top of the file: the machine might never start');
        break;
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
    for (const [k, c] of kids(n)) visit(c, n, k, inside || FN.test(n.type));
  };
  const checkText = (n, s) => {
    if (URLISH.test(s)) bad(n, `contains a web address or data URL: ${JSON.stringify(s.slice(0, 60))}`);
    else if (s.includes('\\')) bad(n, `contains a backslash, which can hide what a text says: ${JSON.stringify(s.slice(0, 60))}`);
    else if (/<[a-z!/]/i.test(s)) bad(n, `contains markup: ${JSON.stringify(s.slice(0, 60))}`);
    else if (/[A-Za-z0-9+/=_-]{120,}/.test(s)) bad(n, 'long encoded text: could be hiding code');
    else if (s.length > 2 && NAMES.get(s) === 'code') bad(n, `the text "${s}" ${why.code}`);
  };
  visit(ast, null, null);
  // the game files a plugin's settings under its id, so that has to be plain to see
  const made = ast.body.find((n) => n.type === 'ExportDefaultDeclaration');
  const parts = made && bare(made.declaration).properties;
  const ids = (parts || []).filter((p) => p.type !== 'Property' || (p.computed ? constant(p.key) : p.key.name ?? p.key.value) === 'id');
  if (!made) add(BLOCK, 1, 'has no default export, so it is not a plugin');
  else if (!parts || ids.length !== 1 || ids[0].type !== 'Property' || ids[0].kind !== 'init' || !/^[a-z0-9][a-z0-9-]*$/i.test(ids[0].value.type === 'Literal' ? ids[0].value.value : '')) bad(made, 'must be written out as export default { id: "my-plugin", … }, with one id of letters, digits and dashes');
  if (internals.size) add(REVIEW, 0, `reaches past the plugin api into game internals (${[...internals].join(', ')})`);
  add('info', 0, `${src.split('\n').length} lines, ${calls} calls`);
}

// ---- pictures and data ---------------------------------------------------------------------------
/** The width and height a picture says it has, or null. */
function sizeOf(ext, d) {
  const dv = new DataView(d.buffer, d.byteOffset, d.length);
  try {
    if (ext === 'png') return [dv.getUint32(16), dv.getUint32(20)];
    if (ext === 'webp') {
      const kind = String.fromCharCode(...d.subarray(12, 16));
      if (kind === 'VP8X') return [24, 27].map((o) => 1 + dv.getUint16(o, true) + (d[o + 2] << 16));
      if (kind === 'VP8L') return [0, 14].map((bits) => 1 + ((dv.getUint32(21, true) >>> bits) & 0x3fff));
      return [26, 28].map((o) => dv.getUint16(o, true) & 0x3fff);
    }
    for (let o = 2; d[o] === 0xff; o += 2 + dv.getUint16(o + 2)) if (d[o + 1] >= 0xc0 && d[o + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(d[o + 1])) return [dv.getUint16(o + 7), dv.getUint16(o + 5)];
  } catch { /* it ends before it says */ }
  return null;
}

/** How many shapes get painted, counting everything that is drawn by reference (<use>, patterns, masks …) each time. */
function shapesIn(text) {
  const byId = new Map();
  const refs = (s) => [...s.matchAll(/#([^\s"'()]+)/g)].map((m) => m[1]);
  const styled = [...text.matchAll(/<style[^>]*>([^<]*)/gi)].flatMap((m) => refs(m[1]));
  const root = { kids: [], refs: [] };
  const open = [root];
  for (const [, end, name, attrs, closed] of text.matchAll(/<(\/?)([a-z][^\s\/<>]*)((?:[^"'<>\/]|"[^"<]*"|'[^'<]*'|\/(?!>))*)(\/?)>/gi)) {
    if (end) { if (open.length > 1) open.pop(); continue; }
    const el = { kids: [], refs: /gradient|stop/i.test(name) ? [] : [...refs(attrs), ...styled] };
    open.at(-1).kids.push(el);
    const id = /\sid\s*=\s*["']([^"']*)/.exec(attrs)?.[1];
    if (id !== undefined && !/gradient/i.test(name)) byId.set(id, el);
    if (!closed) open.push(el);
  }
  const weigh = (el) => {
    if (el.n === undefined) {
      el.n = Infinity; // until it is known: a shape that draws itself never ends
      let n = 1;
      for (const k of [...el.kids, ...el.refs.map((r) => byId.get(r)).filter(Boolean)]) n += weigh(k);
      el.n = n;
    }
    return el.n;
  };
  return weigh(root);
}

function scanSvg(source, add) {
  // the way a browser reads it: &#117;rl( is url(
  const text = source.replace(/&#(?:x([\da-f]+)|(\d+));/gi, (_, hex, dec) => { const c = parseInt(hex || dec, hex ? 16 : 10); return c > 32 && c <= 0x10ffff ? String.fromCodePoint(c) : ' '; });
  const lineAt = (i) => text.slice(0, i).split('\n').length;
  const find = (re, msg) => { const m = re.exec(text); if (m) add(BLOCK, lineAt(m.index), msg); };
  if (!/^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/.test(text)) add(BLOCK, 1, 'is not an SVG drawing');
  find(/<!(?:DOCTYPE|ENTITY)/i, 'DOCTYPE / ENTITY can pull in outside content');
  find(/<(?:[^\s<>/:]+:)?(?:script|foreignObject|iframe|object|embed|handler|listener|audio|video)\b/i, 'contains an element that can run code or embed a page');
  find(/<\?xml-stylesheet/i, 'loads an outside stylesheet');
  find(/[\s"'/]on[a-z]+\s*=/i, 'has an event handler attribute');
  find(/@import|javascript:|\b(?:image-set|image|cross-fade|src)\s*\(/i, 'loads outside content');
  find(/attributeName\s*=\s*["']?\s*(?:[^\s"':]+:)?(?:href|src|style|on)/i, 'changes a link or a style while it is shown');
  find(/\\/, 'contains a backslash, which can hide an address');
  const ok = (v) => /^\s*(#|data:image\/(png|jpe?g|webp);base64,)/i.test(v);
  for (const m of text.matchAll(/(?:[\w-]+:)?(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) if (!ok(m[1] ?? m[2] ?? m[3])) add(BLOCK, lineAt(m.index), `links outside the drawing: ${JSON.stringify((m[1] ?? m[2] ?? m[3]).slice(0, 60))}`);
  for (const m of text.matchAll(/url\(\s*(?:&quot;|&apos;|["'])?([^)"']*)/gi)) if (!ok(m[1])) add(BLOCK, lineAt(m.index), `links outside the drawing: ${JSON.stringify(m[1].slice(0, 60))}`);
  const shapes = shapesIn(text);
  if (shapes > MAX_SHAPES) add(BLOCK, 0, `${shapes === Infinity ? 'draws itself inside itself' : `comes to ${shapes} shapes with all its repeats (${MAX_SHAPES} at most)`}: would freeze the page`);
}

/** Look through a data file. words: gets the names used in it. */
function scanJson(value, add, words) {
  let budget = 200000;
  // a machine is looked up by such names, and every object in JavaScript has something under these
  const taken = (s) => s in {} || s === 'prototype';
  const walk = (v, at, depth) => {
    if (--budget < 0) return;
    if (depth > 40) add(BLOCK, 0, 'has lists inside lists, more than 40 deep');
    else if (typeof v === 'string') {
      const show = JSON.stringify(v.slice(0, 60));
      if (URLISH.test(v) || URLISH.test(v.replace(/[\t\n\r]/g, ''))) add(BLOCK, 0, `${at} contains a web address: ${show}`);
      else if (/\b(?:src|image|element|paint|var|env)\(/i.test(v)) add(BLOCK, 0, `${at} contains a style function: ${show}`);
      else if (/(^|[\\/])\.\.([\\/]|$)/.test(v)) add(BLOCK, 0, `${at} points outside the package: ${show}`);
      else if (/<[a-z!/]/i.test(v)) add(BLOCK, 0, `${at} contains markup: ${show}`);
      else if (v.includes('\\')) add(BLOCK, 0, `${at} contains a backslash, which can hide what it says: ${show}`);
      else if (taken(v)) add(BLOCK, 0, `${at} is ${show}, a word that JavaScript keeps for itself: use another`);
      if (HIDDEN.test(v.replace(/[\n\t\r]/g, ''))) add(BLOCK, 0, `${at} contains hidden characters`);
    } else if (typeof v === 'number') {
      if (Math.abs(v) > 1e9) add(BLOCK, 0, `${at} is absurdly large (${v}): could freeze the game`);
    } else if (Array.isArray(v)) {
      if (v.length > 2000) add(BLOCK, 0, `${at} has ${v.length} entries (2000 at most)`);
      v.forEach((x, i) => walk(x, `${at}[${i}]`, depth + 1));
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        words.add(k);
        if (taken(k)) add(BLOCK, 0, `${at} has the key "${k}", which can tamper with every object in the game`);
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
 * Scan one package. files: Map(path → bytes); id: the folder it is in, or nothing for a zip; links: paths that are symlinks or
 * submodules. Returns [{ level: 'block'|'review'|'info', file, line, message }]
 */
export function scanMachine(given, { id = null, links = [] } = {}) {
  const files = id ? given : tidy(given); // a zip the way the game opens it, a folder as it is
  const out = [];
  const adder = (file) => (level, line, message) => out.push({ level, file, line, message });
  for (const p of links) out.push({ level: BLOCK, file: p, line: 0, message: 'is a link, not a file: it could pull in files from the computer that packs it' });
  let total = 0;
  const folded = new Map();
  const code = new Map();
  const words = new Set(); // what the machine calls its own things
  let man = null;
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
      else if (/^(mp3|ogg)$/.test(ext) && data.length > MAX_SOUND) add(BLOCK, 0, `is ${(data.length / 1048576).toFixed(1)} MB of packed sound (1 MB at most)`);
      else if (/^(png|jpe?g|webp)$/.test(ext)) {
        const size = sizeOf(ext, data);
        if (!size) add(BLOCK, 0, 'does not say how large the picture is');
        else if (Math.max(...size) > MAX_PIXELS) add(BLOCK, 0, `is ${size.join('×')} pixels (${MAX_PIXELS} at most)`);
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
    if (ext === 'svg') scanSvg(text, add);
    else if (ext === 'js') {
      if (data.length > MAX_CODE) add(BLOCK, 0, `is ${(data.length / 1024).toFixed(0)} kB of code (64 kB at most)`);
      else code.set(path, text);
    } else if (ext === 'json') {
      let value;
      try { value = JSON.parse(text); } catch (e) { add(BLOCK, 0, `is not valid JSON: ${e.message}`); continue; }
      scanJson(value, add, words);
      if (path === 'machine.json') man = value;
    }
  }
  for (const text of code.values()) try { definitions(parseAst(text), words); } catch { /* reported below */ }
  for (const [path, text] of code) scanCode(text, adder(path), words);
  if (total > MAX_MACHINE) out.push({ level: BLOCK, file: '', line: 0, message: `the machine is ${(total / 1048576).toFixed(1)} MB (24 MB at most)` });

  // The manifest decides what is loaded as code, so a picture must not be able to pass as a plugin.
  const add = adder('machine.json');
  if (!files.has('machine.json')) add(BLOCK, 0, 'is missing');
  if (!man || typeof man !== 'object') return out;
  if (id && man.id !== id) add(BLOCK, 0, `id ${JSON.stringify(man.id)} does not match the folder "${id}"`);
  // Who made it, and on what terms. Machines in this repository are CC BY 4.0: anyone may sell them, with credit.
  const authors = authorNames(man);
  if (!authors.length || authors.length !== man.authors.length) add(id ? BLOCK : REVIEW, 0, 'needs "authors": [{ "name": "…" }], one entry with a name for each person who made it');
  for (const a of Array.isArray(man.authors) ? man.authors : []) if (a?.github !== undefined && !/^[a-z0-9](-?[a-z0-9]){0,38}$/i.test(String(a.github))) add(BLOCK, 0, `${JSON.stringify(a.github)} is not a GitHub user name`);
  if (man.license !== LICENSE) add(id ? BLOCK : REVIEW, 0, `needs "license": "${LICENSE}" to be part of this repository (it says ${JSON.stringify(man.license ?? null)})`);
  const listed = Array.isArray(man.plugins) ? man.plugins : man.plugins === undefined ? [] : null;
  if (!listed) add(BLOCK, 0, '"plugins" must be a list');
  for (const p of listed || []) if (!/^plugins\/[a-z0-9_-]+\.js$/i.test(String(p))) add(BLOCK, 0, `loads ${JSON.stringify(p)} as a plugin; plugins must be plugins/*.js`);
  for (const p of code.keys()) if (!(listed || []).includes(p)) adder(p)(REVIEW, 0, 'is not listed in machine.json, so it is never used');

  // Last, what the game itself would say to it: a colour that is no colour, a shot that waits for nothing, a part that is not there.
  if (out.some((f) => f.level === BLOCK)) return out;
  let m;
  try { m = machineFromFiles(files); } catch (e) { m = { skins: [], errors: e.message.split('\n') }; }
  for (const e of m.errors) {
    const [, file, line, message] = /^(\S+?\.\w+)(?:, line (\d+))?: ([^]*)$/.exec(e) || [null, 'machine.json', 0, e];
    out.push({ level: BLOCK, file, line: +line || 0, message });
  }
  // The game only leaves out what is wrong in a song, so here is where its author hears about it.
  m.skins.forEach(({ sound }, i) => { if (sound?.music) for (const e of problems(sound.music, sound)) adder(man.skins?.[i] || man.skin || 'skin.json')(BLOCK, 0, e); });
  return out;
}
