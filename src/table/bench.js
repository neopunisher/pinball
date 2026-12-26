// A bare table for trying out parts: walls, plunger lane, inlanes and two flippers, nothing else.
// The headless checks build on it, and in development ?machine=bench&parts={"discs":[...]} shows it.
import '../core/sums.js'; // sums that come out the same everywhere: before anything here is worked out
import { layout } from './layout.js';

const KEEP = ['walls', 'flippers', 'gates'];
export const bench = (parts = {}) => {
  const L = { width: layout.width, length: layout.length, laneX: layout.laneX, plunger: layout.plunger, storageKey: 'pinball.bench' };
  for (const k of KEEP) L[k] = layout[k];
  L.walls = L.walls.filter((w) => !/^(tg|spinLane|rampBack)/.test(w.id));
  for (const [k, v] of Object.entries(parts)) L[k] = Array.isArray(v) && L[k] ? [...L[k], ...v] : v;
  return L;
};
