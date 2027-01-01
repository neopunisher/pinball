// The kinds of rooms there are (see ../room.js). Most machines have none, and the others have one: only that is loaded, with
// everything that makes a room. bringRoom() it before the table is built.
const FILES = {
  forge: () => import('./forge.js'),
  hall: () => import('./hall.js'),
  observatory: () => import('./observatory.js'),
  parlour: () => import('./parlour.js'),
  bedroom: () => import('./bedroom.js'),
  laboratory: () => import('./laboratory.js'),
  watchparty: () => import('./watchparty.js'),
  courtyard: () => import('./courtyard.js'),
  greenhouse: () => import('./greenhouse.js'),
  teahouse: () => import('./teahouse.js'),
  seabed: () => import('./seabed.js'),
};
const USUAL = 'hall';

/** Which kind skin.room means, also if it is missing or misspelt. */
export function kindOf(spec) {
  const word = String((typeof spec === 'string' ? spec : spec?.kind) ?? USUAL).toLowerCase();
  const kinds = Object.keys(FILES);
  return kinds.find((k) => k === word) || kinds.find((k) => word && (k.startsWith(word.slice(0, 3)) || word.includes(k))) || USUAL;
}

/** What has been brought: kind → what it is made of. */
export const KINDS = { __proto__: null };
let make = null;
export const bringRoom = (kind) => Promise.all([
  import('../room.js').then((m) => { make = m.roomFor; }),
  FILES[kind]().then((m) => { KINDS[kind] = m.default; }),
]);

/** The room for the skin that the machine wears now, or null. */
export function roomFor(view) {
  if (view.skin.room && !make) throw new Error('a room has to be brought before it is built');
  return make ? make(view) : null;
}
