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
import captives from './captives.js';
import varis from './varis.js';
import popups from './popups.js';
import rotos from './rotos.js';
import gallery from './gallery.js';
import discs from './discs.js';
import zones from './zones.js';
import bowls from './bowls.js';
import jumps from './jumps.js';
import movers from './movers.js';
import kickbacks from './kickbacks.js';
import diverters from './diverters.js';
import cannons from './cannons.js';
import locks from './locks.js';
import magnasaves from './magnasaves.js';

export const RENDER = { captives, varis, popups, rotos, gallery, discs, zones, bowls, jumps, movers, kickbacks, diverters, cannons, locks, magnasaves };
