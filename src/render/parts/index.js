// The parts every table has, one file each. Those from src/core/elements/ are in ../elements/.
//
//   build(view, root)                        once per table build: read view.layout / view.physics, add meshes to `root`,
//                                            and keep what update() needs in view.dyn
//   update(view, { dt, t, gt, flips })       every frame: follow the physics; move things, never create them.
//                                            t is the view's clock, gt the game's (it stands still in a pause or a replay);
//                                            flips: the flippers' angles during a replay
//
// How to make them look good is in ../detail.js.
import playfield from './playfield.js';
import walls from './walls.js';
import bumpers from './bumpers.js';
import slings from './slings.js';
import flippers from './flippers.js';
import targets from './targets.js';
import spinners from './spinners.js';
import holes from './holes.js';
import magnets from './magnets.js';
import flashers from './flashers.js';
import toys from './toys.js';
import lamps from './lamps.js';
import ramps from './ramps.js';
import plunger from './plunger.js';
import apron from './apron.js';
import cabinet from './cabinet.js';
import { RENDER } from '../elements/index.js';

// loaded only for a table that has any, see ../elements/index.js
const flights = { build: (view, root) => RENDER.flights?.build(view, root), update: (view, now) => RENDER.flights?.update(view, now) };

export const PARTS = [playfield, walls, bumpers, slings, flippers, targets, spinners, holes, magnets, flashers, toys, lamps, ramps, flights, plunger, apron, cabinet];
