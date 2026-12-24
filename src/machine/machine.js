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
import { normalizeLayout, validateLayout } from './normalize.js';

const td = new TextDecoder();
export const FORMAT = 1;

export function machineFromFiles(files) {
  const text = (p) => {
    const f = files.get(p);
    if (!f) throw new Error(`machine package is missing "${p}"`);
    return td.decode(f);
  };
  const json = (p) => {
    try {
      return JSON.parse(text(p));
    } catch (e) {
      throw new Error(`${p}: ${e.message}`);
    }
  };
  const manifest = json('machine.json');
  if (!manifest.id || !/^[a-z0-9][a-z0-9-]*$/.test(manifest.id)) throw new Error('machine.json needs an "id" (lowercase letters, digits, dashes)');
  if ((manifest.format ?? 1) > FORMAT) throw new Error(`machine "${manifest.id}" needs a newer game (format ${manifest.format})`);
  const physics = manifest.physics === false ? {} : files.has(manifest.physics || 'physics.json') ? json(manifest.physics || 'physics.json') : {};
  const table = json(manifest.table || 'table.json');
  const rules = files.has(manifest.rules || 'rules.json') ? json(manifest.rules || 'rules.json') : null;
  const skins = (manifest.skins || [manifest.skin || 'skin.json']).map((p) => {
    const s = json(p);
    s.id ||= manifest.id;
    s.name ||= manifest.name;
    s.description ||= manifest.description || '';
    return s;
  });
  const layout = normalizeLayout({ ...table, physics, game: rules?.game, storageKey: 'pinball.' + manifest.id });
  const errors = validateLayout(layout);
  for (const p of manifest.plugins || []) if (!files.has(p)) errors.push(`plugin file "${p}" is missing`);
  for (const [voice, p] of Object.entries(manifest.sounds || {})) if (!files.has(p)) errors.push(`sound "${voice}" → "${p}" is missing`);
  for (const s of skins) for (const p of [s.playfield?.art, s.backbox?.art, ...(s.materials?.ball?.faces || [])]) if (p && !files.has(p)) errors.push(`art file "${p}" is missing`);
  const lamps = new Set(layout.lamps.map((l) => l.id));
  for (const [id, sh] of Object.entries(rules?.shots || {})) if (sh.lamp && !lamps.has(sh.lamp)) errors.push(`shot "${id}" uses unknown lamp "${sh.lamp}"`);
  for (const ch of [...(rules?.story?.chapters || []), rules?.story?.finale].filter(Boolean)) {
    if (ch.lamp && !lamps.has(ch.lamp)) errors.push(`chapter "${ch.id}" uses unknown lamp "${ch.lamp}"`);
    if (ch.image && !files.has(ch.image)) errors.push(`chapter "${ch.id}" picture "${ch.image}" is missing`);
    for (const g of ch.goals || []) if (!rules.shots?.[g.shot]) errors.push(`chapter "${ch.id}" goal uses unknown shot "${g.shot}"`);
  }
  return {
    id: manifest.id,
    manifest,
    layout,
    skins,
    rules,
    files,
    errors,
    plugins: (manifest.plugins || []).filter((p) => files.has(p)).map((p) => ({ path: p, code: text(p) })),
  };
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
