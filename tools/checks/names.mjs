// Finds names that are used but never declared, in every source file. Most of the game only runs in a browser, where a
// typo like this waits until that line runs.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const GLOBALS = new Set(`undefined NaN Infinity globalThis window document navigator location history screen console performance localStorage sessionStorage indexedDB caches crypto
  Object Array Map Set WeakMap WeakSet WeakRef Promise Proxy Reflect Symbol JSON Math Date RegExp String Number Boolean BigInt Error TypeError RangeError SyntaxError Function Intl
  Float32Array Float64Array Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int8Array Int16Array Int32Array ArrayBuffer DataView TextDecoder TextEncoder
  parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent escape unescape atob btoa structuredClone queueMicrotask
  setTimeout clearTimeout setInterval clearInterval setImmediate requestAnimationFrame cancelAnimationFrame requestIdleCallback fetch Request Response Headers URL URLSearchParams Blob File FileReader FormData AbortController AbortSignal
  Event CustomEvent KeyboardEvent MouseEvent PointerEvent WheelEvent TouchEvent DragEvent DataTransfer EventTarget MessageChannel WebSocket Worker matchMedia getComputedStyle devicePixelRatio innerWidth innerHeight alert confirm prompt open close
  Image ImageData ImageBitmap createImageBitmap OffscreenCanvas Path2D HTMLElement HTMLCanvasElement Element Node Option Audio AudioContext webkitAudioContext OfflineAudioContext AudioBuffer PeriodicWave FontFace DOMParser XMLSerializer
  ResizeObserver IntersectionObserver MutationObserver DecompressionStream CompressionStream ReadableStream WritableStream TransformStream SharedArrayBuffer Atomics
  process Buffer __dirname arguments CSS`.split(/\s+/));

/** Names used in `code` that nothing in it declares. */
export function undeclared(code) {
  const declared = new Set();
  const used = new Map();
  const bind = (p) => {
    if (!p) return;
    if (p.type === 'Identifier') declared.add(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach((q) => bind(q.type === 'RestElement' ? q.argument : q.value));
    else if (p.type === 'ArrayPattern') p.elements.forEach(bind);
    else if (p.type === 'AssignmentPattern') bind(p.left);
    else if (p.type === 'RestElement') bind(p.argument);
  };
  const walk = (n, parent, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach((c) => walk(c, parent, key)); return; }
    if (typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclarator') bind(n.id);
    if (/Function/.test(n.type)) { if (n.id) declared.add(n.id.name); (n.params.items || n.params).forEach?.(bind); }
    if (/^Class/.test(n.type) && n.id) declared.add(n.id.name);
    if (/^Import.*Specifier$/.test(n.type)) { declared.add(n.local.name); return; }
    if (n.type === 'CatchClause') bind(n.param);
    if (n.type === 'Identifier') {
      const name = (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (key === 'key' && !parent.computed && !(parent.shorthand)) || /^(Labeled|Break|Continue)Statement$/.test(parent.type) || /^Export.*Specifier$/.test(parent.type) || parent.type === 'MetaProperty';
      if (!name && !used.has(n.name)) used.set(n.name, n.start);
      return;
    }
    for (const k of Object.keys(n)) if (k !== 'type' && k !== 'start' && k !== 'end' && k !== 'loc') walk(n[k], n, k);
  };
  walk(parseAst(code, { lang: 'js' }), {}, '');
  return [...used].filter(([name]) => !declared.has(name) && !GLOBALS.has(name)).map(([name, at]) => `${name} (line ${code.slice(0, at).split('\n').length})`);
}

export default async function names(check) {
  const files = [];
  for (const dir of ['src', 'tools']) for (const f of await readdir(ROOT + dir, { recursive: true })) if (/\.m?js$/.test(f)) files.push(`${dir}/${f}`);
  const bad = [];
  for (const f of files) {
    const found = undeclared(await readFile(ROOT + f, 'utf8'));
    if (found.length) bad.push(`${f}: ${found.join(', ')}`);
  }
  check('undefined names: the finder works', undeclared('import a from "b"; const f = ({ c, d: [e] }, ...g) => { a(c, e, g, h); o.p; ({ q: 1 }); }; try {} catch (z) { z; }').join() === 'h (line 1),o (line 1)');
  check(`undefined names: none in ${files.length} files`, !bad.length, bad.join('; '));
}
