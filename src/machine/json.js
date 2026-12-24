// JSON with errors the author can act on. JSON.parse does the reading; only when it gives up does this walk the text
// again, to say on which line it went wrong and what to do. (Browsers word that differently, and Safari never says where.)
export function readJson(text, file) {
  try {
    return JSON.parse(text);
  } catch (e) {
    const [at, what] = trouble(text) || [0, e.message];
    throw new Error(`${file}, line ${lineOf(text, at)}: ${what}`);
  }
}

/**
 * The line of a file that a message is about, or 0. Messages begin with what is wrong: `flippers "flipL": …` is the entry with that
 * id in that list, `shot "ramp" …` the one under that name in "shots", and `"width" …` the first thing of that name.
 */
export function lineFor(text, message) {
  const [, list, name] = message.match(/^(?:(\w+) )?"([^"]+)"/) || [];
  const from = list ? text.search(new RegExp(`"${list}s?"\\s*:`)) : 0;
  if (!name || from < 0) return 0;
  const word = name.split('.').at(-1).replace(/\W/g, '\\$&');
  const at = text.slice(from).search(new RegExp(`"id"\\s*:\\s*"${word}"|"${word}"\\s*:`));
  return at < 0 ? 0 : lineOf(text, from + at);
}

const TOKEN = /[{}[\]:,]|"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?(?![\w.])|(?:true|false|null)\b/y;
const CLOSES = { '{': '}', '[': ']' };
const lineOf = (text, at) => text.slice(0, at).split('\n').length;
const indent = (text, at) => /^\s*/.exec(text.slice(text.lastIndexOf('\n', at - 1) + 1, at + 1))[0].length;
const show = (s) => (s.length > 24 ? s.slice(0, 23) + '…' : s);

/** [position, what is wrong there and how to put it right], or null if nothing was found. */
function trouble(text) {
  const open = []; // the brackets we are inside: [character, position]
  let want = 'value'; // what must come next: a value, a name, a colon, or a comma (or the closing bracket)
  let last = ['', 0]; // the token before, for "after …"
  let astray = null; // the first line that starts further left than a bracket that is still open: that one was not closed
  let at = 0;
  const unclosed = () => {
    const [b, from] = astray?.top || open.at(-1);
    return astray ? [astray.at, `the ${b} from line ${lineOf(text, from)} should be closed before this: a ${CLOSES[b]} is missing`] : [from, `this ${b} is never closed: a ${CLOSES[b]} is missing further down`];
  };
  for (;;) {
    at += /^\s*/.exec(text.slice(at))[0].length;
    const top = open.at(-1);
    if (at >= text.length) return !last[0] ? [0, 'the file is empty'] : top ? unclosed() : null;
    if (want === 'comma' && !top) return [at, 'the data ends before this: take the rest out'];
    TOKEN.lastIndex = at;
    const t = TOKEN.exec(text)?.[0];
    if (!t) return [at, odd(text, at)];
    const closes = /[}\]]/.test(t);
    if (closes && !top) return [at, `this ${t} closes nothing: take it out`];
    const line = text.lastIndexOf('\n', at) + 1;
    if (top && !closes && line > top[1] && !text.slice(line, at).trim() && indent(text, at) <= indent(text, top[1])) astray ||= { at, top };
    if (closes && last[0] === ',') return [last[1], `the comma before ${t} is one too many`];
    if (closes && t !== CLOSES[top[0]]) return astray ? unclosed() : [at, `this ${t} does not belong to the ${top[0]} from line ${lineOf(text, top[1])}: a ${t === ']' ? '[' : '{'} is missing before it, or a ${CLOSES[top[0]]}`];
    if (want === 'comma' && t !== ',' && !closes) return [last[1], `a comma is missing after ${show(last[0])}`];
    if (want === 'colon' && t !== ':') return [at, `a colon is missing after ${show(last[0])}`];
    if (want === 'name' && t[0] !== '"' && !closes) return astray ? unclosed() : [at, `a name in "double quotes" belongs here, not ${show(t)}`];
    if (want === 'value' && (t === ',' || t === ':' || (closes && last[0] === ':'))) return [at, `a value is missing before this ${t}`];
    if (t === '{' || t === '[') { open.push([t, at]); want = t === '{' ? 'name' : 'value'; }
    else if (closes) { open.pop(); want = 'comma'; }
    else if (t === ',') want = top[0] === '{' ? 'name' : 'value';
    else if (t === ':') want = 'value';
    else want = want === 'name' ? 'colon' : 'comma';
    last = [t, at];
    at += t.length;
  }
}

/** Something that is no JSON at all: the usual suspects. */
function odd(text, at) {
  const rest = text.slice(at).split('\n', 1)[0];
  const word = show(/^[^\s,:{}[\]]+/.exec(rest)[0]);
  if (/^\/[/*]/.test(rest)) return 'JSON has no comments: take this one out';
  if (/^"(?:[^"\\]|\\.)*"/.test(rest)) return /^"[^"\\]*\t/.test(rest) ? 'there is a tab inside this text: use spaces' : 'there is a \\ inside this text: write it as \\\\, or leave it out';
  if (rest[0] === '"') return `the text ${word} has no closing quote`;
  if (/^['‘’“”`]/.test(rest)) return `text needs straight double quotes: "…" instead of ${word}`;
  if (/^[+-]?[.\d]/.test(rest)) return `${word} is not a number JSON knows: write it like 0.5, 12 or -3`;
  if (/^[\w$]+\s*:/.test(rest)) return `the name ${word} needs double quotes: "${word}"`;
  return `${word} means nothing here: use a number, "text", true, false or null`;
}
