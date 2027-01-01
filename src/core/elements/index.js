// Table parts beyond the basics, one file each. physics.js calls the hooks below, normalize.js reads
// `list` and `check`, game.js `score`, sfx.js `sound`; src/render/elements/ holds a model for each.
//
//   list      name of the array in table.json, e.g. 'discs': [{ id, x, y, r, speed }]
//   defaults  numbers every part of this kind starts from. it.cfg = defaults ← physics.json[list] ← the part itself
//   types     { any: 'to' }: keys of its own that hold something else than in other parts, see machine/check.js
//   check(def, layout) → [problem, ...]      what would break this part, in words its author can act on
//   build(ph, it) → { extra fields }         once per part. it = { def, cfg, on, held, timer, cool, hitT, ... }
//   step(ph, it, h)                          every sub-step (1/600 s), before the balls move
//   ground(ph, it, b, g, h)                  a loose ball: change what it rolls on. g = { mu, vx, vy (speed of the surface), ax, ay
//                                            (extra pull), drag, z (height of the floor under the ball), sx, sy (its slope, dz/dx and dz/dy), rise (how fast it moves up) }.
//                                            Shape the floor with z and its true slope, and the rolling, flying and landing follow by themselves
//   collide(ph, it, b)                       twice per sub-step: push the ball out with ph.seg() or ph.round()
//   sense(ph, it, b, h) → true if it took the ball    after the contacts: switches, ph.grab(it, b)
//   held(ph, it, b, h)                       every sub-step for a ball this part holds, until ph.letGo(b, vx, vy)
//   ghost: true                              other balls go right through one that this part holds
//   hear(ph, it, name, e)                    whatever is told about any part: to be spun, opened or moved on by a hit on another one
//   lost(ph, it, b) → true if it takes it    a ball is about to go down the drain
//   set(ph, it, on, opts)                    the rules switch it (ph.setPart); without this, it.on is set
//   action(ph, it, pressed)                  the player's launch button, while a ball is in play
//   fresh(ph, it)                            a new ball comes up (not one given back): be ready again
//   passed(ph, it, b)                        a diverter: a ball has just gone through the ramp it switches
//   keeps: true                              balls this part holds are out of play (a ball lock)
//   cut(it) → { x, y, r } or a list of them  the renderer leaves the playfield open here, for a part that is sunk into it; with
//                                            w and d as well it is a rectangle, w wide and d long, around x, y
//   score     { event: (e, game) => points | { points, bonus, say, source } }
//   sound     { event: (e, play, pan) => ... }           play(voice, { gain, pan, rate }), pan(x)
//   voices    { name: (audio, params) => ... }           new sounds, written like the ones in audio.js
//   hum(it) → 0..2                           a fire or a wind you can hear all the time, by how strong it is. Not for motors and coils
//
// Report what happens with ph.tell(it, 'event', { ball, ... }): the event reaches rules, plugins and sounds
// with id, def, item, x and y filled in.
import '../sums.js'; // sums that come out the same everywhere: before anything here is worked out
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
// for tables that could not exist
import portals from './portals.js';
import morphs from './morphs.js';
import wells from './wells.js';
import lasers from './lasers.js';
import fires from './fires.js';
import clocks from './clocks.js';
import lurkers from './lurkers.js';
import shields from './shields.js';
import contraptions from './contraptions.js';
// pockets that change
import tulips from './tulips.js';
import trapdoors from './trapdoors.js';
import roulettes from './roulettes.js';
// pictures in a half-silvered glass
import phantoms from './phantoms.js';
// what makes the heart beat
import reels from './reels.js';
import races from './races.js';
import chimes from './chimes.js';
// what turns, lifts and tips
import mills from './mills.js';
import lifts from './lifts.js';
import tippers from './tippers.js';
import nails from './nails.js';
// balls that are cut in two, a past that comes back, and a table that is two tables
import splitters from './splitters.js';
import echoes from './echoes.js';
import veils from './veils.js';
import shouts from './shouts.js';
// what a count hangs on
import needles from './needles.js';
import ballots from './ballots.js';
import seesaws from './seesaws.js';
// shadows that are solid, walls that grow, a line the ball draws, and bubbles that carry it
import shadows from './shadows.js';
import vines from './vines.js';
import inks from './inks.js';
import bubbles from './bubbles.js';

export const ELEMENTS = [captives, varis, popups, rotos, gallery, discs, zones, bowls, jumps, movers, kickbacks, diverters, cannons, locks, magnasaves, portals, morphs, wells, lasers, fires, clocks, lurkers, shields, contraptions, phantoms, reels, races, chimes, mills, lifts, tippers, nails, tulips, trapdoors, roulettes, splitters, echoes, veils, shouts, needles, ballots, seesaws, shadows, vines, inks, bubbles];
export const ELEMENT_LISTS = ELEMENTS.map((e) => e.list);
