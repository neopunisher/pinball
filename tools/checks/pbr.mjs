// The surfaces (src/render/grain.js): each has a height everywhere, and goes on without a seam where one tile meets the next.
import { FINISHES, TILE, heightAt } from '../../src/render/grain.js';

export default async function pbr(check) {
  const spots = [0, -1e-17, 0.1234, 0.5, 0.987, 1 - 1e-16, 1, 1 + 1e-15, 2.75, -0.4];
  const odd = [];
  for (const finish of FINISHES) {
    for (const u of spots) for (const v of spots) { const h = heightAt(finish, u, v); if (!(h >= 0 && h < 1)) odd.push(`${finish} at ${u}, ${v}: ${h}`); }
  }
  check('surfaces: a height everywhere, also on the edge of a tile', !odd.length, odd.length ? `${odd.length} wrong, such as ${odd[0]}` : `${FINISHES.length} finishes, tiles for ${TILE} cm`);
}
