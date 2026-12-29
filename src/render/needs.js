// What of the game a table needs that others do without: the models of its parts, and its room.
import { bring, partsOf } from './elements/index.js';
import { bringRoom, kindOf } from './rooms/index.js';

/** { parts, rooms }: the names of what a machine needs, whichever of its skins it wears. */
export const needsOf = ({ layout, skins }) => ({
  parts: partsOf(layout),
  rooms: [...new Set(skins.filter((s) => s.room).map((s) => kindOf(s.room)))],
});

/** Load it. Whoever asks twice gets the same. */
export const fetchNeeds = ({ parts, rooms }) => Promise.all([bring(parts), ...rooms.map(bringRoom)]);
