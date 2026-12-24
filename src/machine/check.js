// What is wrong with a machine's files, in words its author can act on: which file, where in it, and what to do.
// Anything that would stop the game or freeze it is an error, and so is a kind of part this game does not have. A word it does
// not know is one only if it looks like a slip of one it does, so that plugins can bring words of their own.
import { problems } from '../core/audio.js';
import { DEFAULT_PHYSICS } from '../core/physics-config.js';
import { ELEMENTS } from '../core/elements/index.js';
import { Lamps } from '../core/lamps.js';
import { LISTS } from './normalize.js';

export const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = Number.isFinite;
const list = (v) => (v === undefined ? [] : [].concat(v));
const texts = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const FAR = 500; // cm: nothing on a table is further away than this
const point = (p) => Array.isArray(p) && p.length >= 2 && p.every((v) => num(v) && Math.abs(v) <= FAR);
// Only colours are let through where a colour belongs: some of them end up in the page's styles, and those can load things.
const color = (v) => typeof v === 'string' && /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl)a?\([-\d\s.,%/]+\)|[a-z]+)$/i.test(v);

/** How many letters must be added, dropped, changed or swapped to make b of a. */
function slips(a, b) {
  const d = [[...Array(b.length + 1).keys()]];
  for (let i = 1; i <= a.length; i++) {
    d[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
/** The known word that somebody probably meant, or undefined. */
function meant(word, known) {
  const most = word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
  const near = known.filter((k) => Math.abs(k.length - word.length) <= most).map((k) => [slips(word.toLowerCase(), k.toLowerCase()), k]).sort(([a], [b]) => a - b)[0];
  return near && near[0] <= most ? near[1] : undefined;
}
export const guess = (word, known) => { const m = meant(String(word), known); return m ? `. Did you mean "${m}"?` : ''; };

const TYPES = {
  any: [() => true],
  number: [num, 'a number, without quotes'],
  length: [(v) => num(v) && Math.abs(v) <= FAR, `a number of centimetres, and not above ${FAR}`],
  count: [(v) => Number.isInteger(v) && v >= 0 && v <= 99, 'a whole number, 99 at most'],
  text: [(v) => typeof v === 'string', 'text, in "quotes"'],
  yes: [(v) => typeof v === 'boolean', 'true or false, without quotes'],
  list: [Array.isArray, 'a list: [ … ]'],
  texts: [texts, 'a list of texts: ["…", "…"]'],
  object: [isObj, '{ … }'],
  point: [point, 'a point: [x, y]'],
  points: [(v) => Array.isArray(v) && v.every(point) && new Set(v.map(([x, y, z = 0]) => `${x},${y},${z}`)).size > 1, 'a list of two or more different points: [[x, y], …]'],
  three: [(v) => Array.isArray(v) && v.length === 3 && v.every(point), 'three points: [[x, y], [x, y], [x, y]]'],
  color: [color, 'a colour, like "#ffc94a"'],
  colors: [(v) => Array.isArray(v) && v.every(color), 'a list of colours: ["#ffc94a", "#5a2ad0"]'],
  names: [(v) => typeof v === 'string' || texts(v), 'text in "quotes", or a list of texts'],
  place: [(v) => point(v) || typeof v === 'string', 'a point [x, y], or the "id" of a part'],
  undo: [(v) => v === null || isObj(v), '{ … }, or null to put it right again'],
  named: [(v) => typeof v !== 'string' || color(v), 'a colour, like "#ffc94a"'], // where the same word can also be a list or { … }
  show: [(v) => num(v) || v === null || isObj(v), 'a number of beams, or { "n": 20, … }'],
};
/** { number: 'x y', text: 'id' } → { x: 'number', y: 'number', id: 'text' } */
const kinds = (o) => Object.fromEntries(Object.entries(o).flatMap(([type, names]) => names.split(' ').map((n) => [n, type])));
/** Tell what in `o` is not of the kind it should be, or looks like a slip of the pen. */
function fits(o, spec, say) {
  for (const [k, v] of Object.entries(o)) {
    const known = Object.hasOwn(spec, k);
    const [ok, what] = TYPES[known ? spec[k] : k.endsWith('Deg') ? 'number' : 'any'];
    const m = known ? null : meant(k, Object.keys(spec));
    if (!ok(v)) say(`"${k}" must be ${typeof v === 'string' && ok(Number(v || NaN)) ? TYPES.number[1] : what}`);
    else if (m && !(m in o)) say(`"${k}" is not known. Did you mean "${m}"?`);
  }
}
const PAINT = kinds({ color: 'color color2 emissive fade ink tint', colors: 'colors', named: 'face metal' });
/** Whatever is called a colour has to be one, however deep in a part it stands. */
function paint(o, say) {
  for (const [k, v] of Object.entries(o)) {
    const [ok, what] = TYPES[Object.hasOwn(PAINT, k) ? PAINT[k] : 'any'];
    if (!ok(v)) say(`"${k}" must be ${what}`);
    else if (isObj(v) || Array.isArray(v)) paint(v, say);
  }
}
const collect = (fn) => { const err = []; fn((e) => err.push(e)); return err; };

// ---- machine.json ------------------------------------------------------------------------------------------------
const MANIFEST = kinds({ text: 'id name description theme version license', number: 'order format', texts: 'plugins skins', list: 'authors', object: 'sounds builtinPlugins', any: 'physics table rules skin' });
export const checkManifest = (man) => collect((say) => {
  if (!man.name) say('needs a "name"');
  fits(man, MANIFEST, say);
  if (isObj(man.builtinPlugins)) fits(man.builtinPlugins, { disable: 'texts' }, (e) => say(`"builtinPlugins": ${e}`));
});

// ---- table.json: what has to be right before the layout can be worked out --------------------------------------------
const TABLE = { ...kinds({ list: LISTS.join(' '), number: 'width length laneX drainY ballRadius tiltDeg', points: 'outline', object: 'plunger lampGroups' }) };
const SIZES = { width: [20, 200], length: [40, 400], laneX: [0, 200], drainY: [-20, 60] };
// What the older parts cannot do without. (The newer ones, in core/elements/, look after themselves.)
const NEEDS = { posts: 'x y r', bumpers: 'x y r', slings: 'tri', flippers: 'x y len restDeg upDeg', standups: 'a b', drops: 'a b', rollovers: 'x y r', spinners: 'x y w', kickers: 'x y r', holes: 'x y r', magnets: 'x y r', ramps: 'path', gates: 'hx hy len a0Deg openDeg', lamps: 'x y', labels: 'text x y', flashers: 'x y', toys: 'x y' };
const PART = kinds({
  length: 'x y z r w h len hx hy width rBase rTip core',
  number: 'points power kick speed hold inertia rot dir rest up a0 open captureSpeed strength range spin',
  text: 'id text mat bank key kind lamp group shape style to next name',
  yes: 'oneWay outer on each once', list: 'parts base styles pts', points: 'path', three: 'tri', point: 'a b front', object: 'eject entry exit switch basket',
});
const PIECE = kinds({ text: 'shape finish kind', any: 'size relief mirror wave around color fade emissive', object: 'grooves', number: 'round rough deep grain seed roughness metalness glow opacity light embers wild', list: 'at rot points outline' });
const SHAPES = ['box', 'cyl', 'cone', 'sphere', 'torus', 'turned', 'plate', 'rod', 'spring', 'rock', 'screw', 'flame'];
const isArc = (p) => isObj(p) && Array.isArray(p.arc) && p.arc.length >= 5 && p.arc.every(num) && point(p.arc.slice(0, 3)) && !(p.arc[5] < 1 || p.arc[5] > 1000);
const MATS = [...Object.keys(DEFAULT_PHYSICS.materials), 'mirror'];
const MOST = 20000;

export const checkTable = (t) => collect((say) => {
  for (const [k, v] of Object.entries(t)) if (!TABLE[k] && Array.isArray(v) && v.some(isObj) && !meant(k, LISTS)) say(`"${k}" is a kind of part this version of the game does not have. Play it in a newer version, or take "${k}" out`);
  fits(t, TABLE, say);
  for (const [k, [lo, hi]] of Object.entries(SIZES)) if (num(t[k]) && !(t[k] >= lo && t[k] <= hi)) say(`"${k}" must be from ${lo} to ${hi} (centimetres)`);
  if (t.plunger && !['x0', 'x1', 'rest', 'min'].every((k) => num(t.plunger[k]))) say('"plunger" needs four numbers: { "x0": 52, "x1": 56, "rest": 3, "min": 0.4 }');
  let corners = 0;
  for (const k of LISTS) {
    if (!Array.isArray(t[k])) continue;
    const el = ELEMENTS.find((e) => e.list === k);
    const own = Object.entries(el?.defaults || {}).filter(([, v]) => num(v)).flatMap(([n]) => [n, `${n}Deg`]); // the settings of a newer part
    const spec = { ...Object.fromEntries(own.map((n) => [n, 'number'])), ...PART, ...kinds(el?.types || {}), color: 'any', colors: 'any' };
    t[k].forEach((o, i) => {
      if (!isObj(o)) { say(`${k}, entry ${i + 1}: must be { "id": …, … }`); return; }
      const name = o.id ?? o.text;
      const tell = (e) => say(`${k}${name === undefined ? `, entry ${i + 1}` : ` "${name}"`}: ${e}`);
      if (k !== 'labels' && !o.id) tell('needs an "id"');
      for (const n of NEEDS[k]?.split(' ') || []) if (o[n] === undefined && o[n.replace('Deg', '')] === undefined) tell(`needs "${n}"`);
      fits(o, spec, tell);
      paint(o, tell);
      if (typeof o.mat === 'string' && !MATS.includes(o.mat) && guess(o.mat, MATS)) tell(`there is no "mat" called "${o.mat}"${guess(o.mat, MATS)}`);
      if (k === 'walls' && (Array.isArray(o.pts) || o.pts === undefined)) {
        const pts = o.pts || [];
        if (pts.length && pts.every((p) => point(p) || isArc(p))) corners += pts.reduce((n, p) => n + (p.arc ? p.arc[5] || 24 : 1), 0);
        else tell('"pts" must be a list of points like [[3, 38], [3, 22.5]], or { "arc": [x, y, radius, from, to] } in degrees');
      }
      if (k === 'toys' || k === 'movers' || k === 'phantoms') for (const p of [...list(o.base), ...list(o.parts)]) {
        if (!isObj(p)) { tell('each of its pieces must be { "shape": …, "size": … }'); continue; }
        fits(p, PIECE, tell);
        if (meant(String(p.shape), SHAPES) !== p.shape && guess(p.shape, SHAPES)) tell(`there is no "shape" called "${p.shape}"${guess(p.shape, SHAPES)}`);
        if (list(p.size).some((v) => !(num(v) && Math.abs(v) < FAR))) tell('the "size" of a piece must be numbers: [2, 1, 3]');
      }
    });
  }
  if (corners > MOST) say(`the walls have ${corners} points, ${MOST} at most`);
});

// ---- physics.json ------------------------------------------------------------------------------------------------
const LIMITS = { substepHz: [120, 4000], ballRadius: [0.5, 3], tiltDeg: [0.5, 30], maxSpeed: [50, 3000] };
export const checkPhysics = (physics) => collect((say) => {
  const walk = (o, base, at) => {
    for (const [k, v] of Object.entries(o)) {
      const known = Object.keys(base);
      const name = `"${at}${k}"`;
      if (!known.includes(k)) { if (meant(k, known)) say(`${name} is not a setting${guess(k, known)}`); continue; }
      const type = isObj(base[k]) ? 'object' : typeof base[k] === 'number' ? 'number' : 'any';
      if (!TYPES[type][0](v)) say(`${name} must be ${TYPES[type][1]}`);
      else if (type === 'object') walk(v, base[k], `${at}${k}.`);
      else if (!at && LIMITS[k]) { if (!(v >= LIMITS[k][0] && v <= LIMITS[k][1])) say(`${name} is ${v}, and must be from ${LIMITS[k].join(' to ')}`); }
      else if (Math.abs(v) > 100 * Math.max(Math.abs(base[k]), 0.1)) say(`${name} is ${v}, far too much: usually it is ${base[k]}`);
    }
  };
  walk(physics, { ...DEFAULT_PHYSICS, ...Object.fromEntries(ELEMENTS.map((el) => [el.list, el.defaults || {}])) }, '');
});

// ---- skin.json ---------------------------------------------------------------------------------------------------
const SKIN = kinds({ text: 'id name description emblem', object: 'palette materials lighting backbox playfield render finishes sound', any: 'room' });
const COLORS = /^(color2?|emissive|bg|fg|frame|panel)$/;
export const checkSkin = (skin) => collect((say) => {
  fits(skin, SKIN, say);
  const scale = skin.render?.pixelScale;
  if (scale !== undefined && !(scale >= 0.1 && scale <= 1)) say('"render.pixelScale" must be from 0.1 to 1');
  if (isObj(skin.sound)) for (const p of problems(skin.sound)) say(p); // its key, and its soundtrack
  if (isObj(skin.room)) fits(skin.room, kinds({ text: 'kind', color: 'floor walls light accent', number: 'level haze' }), (e) => say(`"room": ${e}`));
  const walk = (o, at, all) => {
    for (const [k, v] of Object.entries(o)) {
      const name = at ? `${at}.${k}` : k;
      if (v && typeof v === 'object') walk(v, name, k === 'palette' || k === 'background');
      else if ((all || COLORS.test(k)) && !color(v)) say(`"${name}" is ${JSON.stringify(v)}, and that is not a colour: write it like "#ffc94a"`);
    }
  };
  walk(skin, '', false);
});

// ---- rules.json --------------------------------------------------------------------------------------------------
const RULES = kinds({ text: 'action', texts: 'howTo', object: 'game shots story' });
const GAME = kinds({ count: 'balls extraBalls', number: 'replay', yes: 'laneChange', object: 'skill' });
const SHOT = kinds({ text: 'name on id phase kind lamp', any: 'of' });
const STORY = kinds({ text: 'name description', any: 'start', yes: 'autoLight firstLit', object: 'qualify finale', list: 'chapters' });
const QUALIFY = kinds({ any: 'shot', count: 'count', text: 'say' });
const CHAPTER = kinds({ text: 'id name lamp image', texts: 'intro', list: 'goals onStart onComplete onFail onEnd', number: 'time shotScore award', yes: 'ordered', object: 'jackpot onShot every', count: 'multiball' });
const GOAL = kinds({ names: 'shot', text: 'say', count: 'count' });
const JACKPOT = kinds({ texts: 'shots', number: 'value step' });
const DOES = 'say score bonus magnet part gi flash show sound ballSave multiball extraBall shake lamp ball gravity slow quake room smoke'.split(' ');
const CUE = kinds({ undo: 'ball gravity room', place: 'at', text: 'say magnet part flash show sound lamp group', number: 'slow quake smoke sec ms score bonus gi ballSave shake dur hz x y secs speed r z hot dir spin win', yes: 'on extraBall', count: 'multiball', color: 'color', any: 'mode value release note gain step' });
const BENT = { ball: kinds({ number: 'size', text: 'of' }), gravity: kinds({ number: 'pull turn weight' }), room: kinds({ color: 'color', number: 'level strobe sweep haze', show: 'lasers' }) };
const SHOW = kinds({ number: 'n spread turn', text: 'form', color: 'color' });
// event → the parts it can come from. The newer parts say themselves which events they send.
const FROM = { bumper: ['bumpers'], sling: ['slings'], standup: ['standups'], drop: ['drops'], rollover: ['rollovers'], spinner: ['spinners'], kicker: ['kickers'], hole: ['holes'], magnet: ['magnets'], ramp: ['ramps'], tunnel: ['ramps'], bash: ['toys'], gate: ['gates'] };
for (const el of ELEMENTS) for (const e of Object.keys({ ...el.score, ...el.sound })) (FROM[e] ||= []).push(el.list);

/** All chapters of a story, the finale last. */
export const chaptersOf = (rules) => [...list(rules?.story?.chapters), rules?.story?.finale].filter(isObj);

export const checkRules = (rules, layout) => collect((say) => {
  const { shots = {}, story: S, game } = rules;
  fits(rules, RULES, say);
  if (!isObj(shots) || (S !== undefined && !isObj(S)) || (game !== undefined && !isObj(game))) return;
  const lamps = [...new Set(layout.lamps.flatMap((l) => [l.id, l.group]))];
  const names = Object.keys(shots);
  const of = (kinds) => kinds.flatMap((k) => layout[k].map((o) => o.id));
  /** Is `id` in `known`? If not, say what it should have been. */
  const there = (id, known, what, tell) => { if (id !== undefined && !known.includes(id)) tell(`there is no ${what} "${id}"${guess(id, known) || (known.length && known.length < 9 ? `. There is: ${known.join(', ')}` : '')}`); };

  if (game) {
    const tell = (e) => say(`"game": ${e}`);
    fits(game, GAME, tell);
    if (game.balls < 1) tell('"balls" must be 1 or more');
    if (isObj(game.skill)) for (const id of Object.keys(game.skill)) there(id, of(['rollovers']), 'rollover in table.json called', tell);
  }
  for (const [name, s] of Object.entries(shots)) {
    const tell = (e) => say(`shot "${name}": ${e}`);
    if (!isObj(s) || typeof s.on !== 'string') { tell('needs "on", the event it waits for, like { "on": "ramp" }'); continue; }
    fits(s, SHOT, tell);
    there(s.lamp, lamps, 'lamp in table.json called', tell);
    const from = Object.hasOwn(FROM, s.on) ? FROM[s.on] : null;
    if (!from) { if (guess(s.on, Object.keys(FROM))) there(s.on, Object.keys(FROM), 'event', tell); continue; } // a plugin can send others
    if (!of(from).length) tell(`waits for "${s.on}", and table.json has no ${from.join(' or ')}`);
    else there(s.id, of(from), `entry in the ${from.join(' or ')} of table.json with the id`, tell);
  }

  const cues = (acts, where, tell) => {
    for (const a of list(acts)) {
      const say1 = (e) => tell(`${where}: ${e}`);
      if (!isObj(a)) { say1('each entry must be { … }'); continue; }
      fits(a, CUE, say1);
      if (!DOES.some((k) => a[k] !== undefined)) say1(`${JSON.stringify(a)} does nothing. It can ${DOES.join(', ')}`);
      if (a.magnet !== 'all') there(a.magnet, of(['magnets']), 'magnet', say1);
      there(a.part, of(LISTS.filter((k) => k !== 'lamps' && k !== 'labels')), 'part', say1);
      there(a.lamp, lamps, 'lamp', say1);
      if (typeof a.at === 'string' && a.at !== 'all') there(a.at, of(LISTS.filter((k) => k !== 'labels')), 'part', say1);
      for (const [k, spec] of Object.entries(BENT)) if (isObj(a[k])) fits(a[k], spec, (e) => say1(`"${k}": ${e}`));
      if (isObj(a.room?.lasers)) fits(a.room.lasers, SHOW, (e) => say1(`"room": "lasers": ${e}`));
      const matters = Object.keys(DEFAULT_PHYSICS.matter);
      if (a.ball?.of && !matters.includes(a.ball.of) && guess(a.ball.of, matters)) say1(`a ball cannot be made of "${a.ball.of}"${guess(a.ball.of, matters)}`);
      there(a.mode, Object.getOwnPropertyNames(Lamps.prototype).slice(1), 'mode', say1);
    }
  };
  if (!S) return;
  fits(S, STORY, say);
  for (const id of list(S.start)) there(id, names, 'shot', (e) => say(`"start" of the story: ${e}`));
  if (isObj(S.qualify)) {
    const tell = (e) => say(`"qualify": ${e}`);
    fits(S.qualify, QUALIFY, tell);
    for (const id of list(S.qualify.shot)) there(id, names, 'shot', tell);
  }
  if (Array.isArray(S.chapters) && !S.chapters.every(isObj)) say('"chapters" must be a list of chapters: [{ "id": …, … }, …]');
  const seen = new Set();
  for (const ch of chaptersOf(rules)) {
    const tell = (e) => say(`chapter "${ch.id ?? ch.name}": ${e}`);
    if (!ch.id || !ch.name) tell('needs an "id" and a "name"');
    if (seen.has(ch.id)) tell('another chapter has the same id');
    seen.add(ch.id);
    fits(ch, CHAPTER, tell);
    there(ch.lamp, lamps, 'lamp in table.json called', tell);
    if (ch.time !== undefined && !(ch.time > 0)) tell('"time" must be the seconds it lasts');
    for (const g of list(ch.goals)) {
      if (!isObj(g) || !g.shot) { tell('each goal must be { "shot": …, "count": … }'); continue; }
      fits(g, GOAL, (e) => tell(`goals: ${e}`));
      for (const id of list(g.shot)) there(id, names, 'shot', (e) => tell(`goals: ${e}`));
    }
    if (!ch.goals?.length && !ch.jackpot) tell('has no goals, so nobody can finish it');
    if (isObj(ch.jackpot)) {
      if (!ch.jackpot.shots) tell('"jackpot" needs "shots", the ones that pay it');
      fits(ch.jackpot, JACKPOT, (e) => tell(`jackpot: ${e}`));
      for (const id of list(ch.jackpot.shots)) there(id, names, 'shot', (e) => tell(`jackpot: ${e}`));
    }
    if (isObj(ch.every) && !(ch.every.sec >= 0.1)) tell('"every" needs "sec", the seconds from one time to the next');
    for (const k of ['onStart', 'onComplete', 'onFail', 'onEnd']) cues(ch[k], k, tell);
    cues(list(ch.every?.do).flat(), 'every', tell); // a list of lists takes turns
    for (const [id, acts] of Object.entries(isObj(ch.onShot) ? ch.onShot : {})) { there(id, names, 'shot', (e) => tell(`onShot: ${e}`)); cues(acts, 'onShot', tell); }
  }
});
