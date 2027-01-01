// The visible half of every part in src/core/elements/, by the part's list name.
//
//   build(view, it, root) → node        once per table build. Add meshes to `root` and return whatever update() needs.
//                                       it.def and it.cfg say where and how big; view.P(x, y, height) gives a position,
//                                       view.mat(spec, extra, finish) a material, view.skin the machine's colours
//                                       (view.skin.materials, view.skin.palette)
//   update(view, it, node, dt, t)       every frame. Read the physics' own state from `it`; move things, never create them.
//
// The table is rebuilt when the skin changes: everything under `root` is disposed for you (a texture made here
// needs material.userData.ownMap = true).
//
// A table has a few of the forty-odd kinds, and a page loads those only: bring() them before the table is built.
const FILES = {
  captives: () => import('./captives.js'),
  varis: () => import('./varis.js'),
  popups: () => import('./popups.js'),
  rotos: () => import('./rotos.js'),
  gallery: () => import('./gallery.js'),
  discs: () => import('./discs.js'),
  zones: () => import('./zones.js'),
  bowls: () => import('./bowls.js'),
  jumps: () => import('./jumps.js'),
  movers: () => import('./movers.js'),
  kickbacks: () => import('./kickbacks.js'),
  diverters: () => import('./diverters.js'),
  cannons: () => import('./cannons.js'),
  locks: () => import('./locks.js'),
  magnasaves: () => import('./magnasaves.js'),
  portals: () => import('./portals.js'),
  morphs: () => import('./morphs.js'),
  wells: () => import('./wells.js'),
  clocks: () => import('./clocks.js'),
  lurkers: () => import('./lurkers.js'),
  contraptions: () => import('./contraptions.js'),
  fires: () => import('./fires.js'),
  lasers: () => import('./lasers.js'),
  shields: () => import('./shields.js'),
  tulips: () => import('./tulips.js'),
  trapdoors: () => import('./trapdoors.js'),
  roulettes: () => import('./roulettes.js'),
  phantoms: () => import('./phantoms.js'),
  reels: () => import('./reels.js'),
  races: () => import('./races.js'),
  chimes: () => import('./chimes.js'),
  mills: () => import('./mills.js'),
  lifts: () => import('./lifts.js'),
  tippers: () => import('./tippers.js'),
  nails: () => import('./nails.js'),
  splitters: () => import('./splitters.js'),
  echoes: () => import('./echoes.js'),
  veils: () => import('./veils.js'),
  shouts: () => import('./shouts.js'),
  needles: () => import('./needles.js'),
  ballots: () => import('./ballots.js'),
  seesaws: () => import('./seesaws.js'),
  shadows: () => import('./shadows.js'),
  vines: () => import('./vines.js'),
  inks: () => import('./inks.js'),
  bubbles: () => import('./bubbles.js'),
  flights: () => import('../parts/flights.js'), // no part, but as rare as one: ramps that lead through the air
};

/** Those that this layout has. */
export const partsOf = (layout) => Object.keys(FILES).filter((list) => (list === 'flights' ? layout.ramps?.some((r) => r.float) : layout[list]?.length));

/** What has been brought: list name → { build, update }. */
export const RENDER = { __proto__: null };
export const bring = (lists) => Promise.all(lists.map(async (list) => { RENDER[list] ??= (await FILES[list]()).default; }));
