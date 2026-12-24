// The table is built anew when it gets another look and when the graphics card was lost. What has a movement of its own must
// not start from the beginning then: a wheel turns on from where it was.

const all = new WeakMap(); // a part of the game → what its picture remembers

/** What the picture of a part remembers: made the first time, and there again after the table was built anew. */
export function kept(part, make) {
  if (!all.has(part)) all.set(part, make());
  return all.get(part);
}
