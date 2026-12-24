// A machine package is a zip (or a folder with the same files):
//
//   machine.json     manifest: id, name, description, theme, which files are what
//   physics.json     the table's feel: slope, bounce, flipper power, nudge/tilt … (overrides physics-config.js)
//   table.json       the layout: walls, flippers, bumpers, holes, ramps, rails, magnets, lamps, toys
//   skin.json        palette, materials, lighting, scoreboard style, sound character
//   rules.json       shots, story chapters and the finale
//   art/…            playfield.svg, backglass.svg, chapter pictures (svg / png / jpg / webp)
//   plugins/*.js     machine-specific plugins (same API as src/plugins)
//   sounds/…         optional samples that replace synthesised voices
//
// machine.json also says who made it ("authors": [{ "name": … }]) and under what licence; the game
// shows the names, and `npm run scan` will not pass a contributed machine without them.
//
// This module is environment-neutral (browser and Node): it takes a Map of path → bytes.
import house from '../skins/classic.js';
import { checkManifest, checkPhysics, checkRules, checkSkin, checkTable, chaptersOf, guess, isObj } from './check.js';
import { lineFor, readJson } from './json.js';
import { normalizeLayout, validateLayout } from './normalize.js';

const td = new TextDecoder();
export const FORMAT = 1;
export const ID = /^[a-z0-9][a-z0-9-]*$/;

/**
 * The files as the game sees them. Compressing the machine's folder instead of the files in it puts everything one folder
 * down, and computers add files of their own.
 */
export function tidy(files) {
  const out = [...files].filter(([p]) => !/^__MACOSX\/|(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(p));
  const top = out[0]?.[0].match(/^[^/]*\//)?.[0];
  const down = top && out.every(([p]) => p.startsWith(top)) ? top.length : 0;
  return new Map(out.map(([p, data]) => [p.slice(down), data]));
}

/** What a skin leaves out is as on the house table. */
const dress = (s, man) => ({
  ...s,
  id: s.id || man.id,
  name: s.name || man.name,
  description: s.description || man.description || '',
  palette: { ...house.palette, ...(s.palette?.accent && { ui: s.palette.accent }), ...s.palette },
  materials: { ...house.materials, ...s.materials },
  lighting: { ...house.lighting, ...s.lighting },
  backbox: { ...house.backbox, title: man.name, ...s.backbox },
});

const PICTURE = [/\.(svg|png|jpe?g|webp)$/i, 'a picture (.svg, .png, .jpg or .webp)'];
const SOUND = [/\.(wav|mp3|ogg)$/i, 'a sound (.wav, .mp3 or .ogg)'];
const CODE = [/\.js$/, 'a .js file'];

/**
 * Throws if the files cannot be read as a machine at all. Everything else that is wrong with it is in `errors`, ready to be shown.
 * packed: it came with the arcade, so the packer has already looked at how its parts stand together. That takes a while: balls are
 * let roll around each of them.
 */
export function machineFromFiles(all, packed = false) {
  const files = tidy(all);
  const text = (p) => td.decode(files.get(p));
  // The data files must be called .json, because only those are looked through before a machine is shared.
  const json = (p, key) => {
    if (typeof p !== 'string' || !p.endsWith('.json')) throw new Error(`machine.json: "${key}" must be the name of a .json file`);
    if (!files.has(p)) throw new Error(key ? `${p} is missing: every machine needs one` : 'there is no machine.json in it, so this is not a pinball machine');
    const data = readJson(text(p), p);
    if (!isObj(data)) throw new Error(`${p}: the whole file must be one { … }`);
    return data;
  };
  const errors = [];
  const note = (p, list) => { for (const e of list) { const line = lineFor(text(p), e); errors.push(`${p}${line ? `, line ${line}` : ''}: ${e}`); } };
  const stop = () => { if (errors.length) throw new Error(errors.join('\n')); };

  const man = json('machine.json');
  if (typeof man.id !== 'string' || !ID.test(man.id)) throw new Error('machine.json: needs an "id" of lowercase letters, digits and dashes, like "my-machine"');
  if (man.format > FORMAT) throw new Error(`machine.json: "${man.name || man.id}" was made for a newer version of the game ("format" is ${man.format}, this one reads up to ${FORMAT}). Reload the page to get the latest version, or play it where you found it`);
  note('machine.json', checkManifest(man));
  stop();
  const at = (key) => man[key] || `${key}.json`;
  const has = (key) => man[key] !== false && (!!man[key] || files.has(at(key))); // these can be left out, unless the manifest names one
  const physics = has('physics') ? json(at('physics'), 'physics') : {};
  const table = json(at('table'), 'table');
  const rules = has('rules') ? json(at('rules'), 'rules') : null;
  if (has('physics')) note(at('physics'), checkPhysics(physics));
  note(at('table'), checkTable(table));
  stop(); // the layout cannot be worked out from these
  const layout = normalizeLayout({ ...table, name: man.name, howTo: rules?.howTo, physics, game: rules?.game, storageKey: 'pinball.' + man.id });
  if (!packed) note(at('table'), validateLayout(layout));
  if (rules) note(at('rules'), checkRules(rules, layout));

  const needs = (from, what, p, [ending, kind]) => {
    if (typeof p !== 'string' || !ending.test(p)) note(from, [`${what} must be the name of ${kind}`]);
    else if (!files.has(p)) note(from, [`${what} is "${p}", and there is no such file in it${guess(p, [...files.keys()])}`]);
  };
  const skins = (man.skins || [at('skin')]).map((p) => {
    const s = json(p, 'skin');
    note(p, checkSkin(s));
    for (const key of ['playfield', 'backbox']) if (s[key]?.art) needs(p, `"${key}.art"`, s[key].art, PICTURE);
    for (const f of [].concat(s.materials?.ball?.faces ?? [])) needs(p, '"materials.ball.faces"', f, PICTURE);
    return dress(s, man);
  });
  for (const p of man.plugins || []) needs('machine.json', '"plugins"', p, CODE);
  for (const [voice, p] of Object.entries(man.sounds || {})) needs('machine.json', `"${voice}" in "sounds"`, p, SOUND);
  for (const ch of chaptersOf(rules)) if (ch.image) needs(at('rules'), `chapter "${ch.id}", "image"`, ch.image, PICTURE);
  return { id: man.id, manifest: man, layout, skins, rules, files, errors, plugins: (man.plugins || []).filter((p) => files.has(p)).map((p) => ({ path: p, code: text(p) })) };
}

/** "by A, B and C", or '' if the machine does not say. */
export function byline(manifest) {
  const names = (Array.isArray(manifest?.authors) ? manifest.authors : []).map((a) => (typeof a === 'string' ? a : a?.name)).filter((n) => typeof n === 'string' && n);
  if (!names.length) return '';
  return 'by ' + (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
}

const MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', js: 'text/javascript', json: 'application/json' };
export const mimeOf = (path) => MIME[path.split('.').pop().toLowerCase()] || 'application/octet-stream';
export const isImage = (path) => mimeOf(path).startsWith('image/');
