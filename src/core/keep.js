// Remember a thing and all it is made of, to make it later what it was. The physics does this with itself when it is built,
// so that a game which is written down (tape.js) begins on the same table every time: whatever a game before it left
// behind, in whatever part, is gone. The objects stay the same ones, because the picture holds on to them.
//
// What is put back: every own value of every plain object, the places of every list, and what every Map, Set and array of
// numbers holds. What is not: anything inside a function (so a part keeps nothing there that a game changes), and whatever
// `leave` names: that is not looked at, nor anything that can only be reached through it.

const inside = (o) => (o instanceof Map ? [...o.keys(), ...o.values()] : o instanceof Set ? [...o] : ArrayBuffer.isView(o) ? [] : Array.isArray(o) ? o : Object.values(o));
const isThing = (v) => v !== null && typeof v === 'object';

/** Everything that can be reached from these. */
function reach(roots, but = new Set()) {
  const seen = new Set();
  const todo = [...roots];
  while (todo.length) {
    const o = todo.pop();
    if (!isThing(o) || seen.has(o) || but.has(o)) continue;
    seen.add(o);
    for (const v of inside(o)) if (isThing(v)) todo.push(v);
  }
  return seen;
}

/**
 * keep(root) → back(): call it to make root, and everything reached from it, what it was when it was kept.
 * leave: things that nobody changes (a table's layout).  skip: keys of root itself that are somebody else's (its wires).
 */
export function keep(root, { leave = [], skip = [] } = {}) {
  const fixed = reach(leave);
  const held = new Map();
  for (const o of reach([root], fixed)) {
    if (o instanceof Map) held.set(o, [...o]);
    else if (o instanceof Set || Array.isArray(o)) held.set(o, [...o]);
    else if (ArrayBuffer.isView(o)) held.set(o, o.slice());
    else held.set(o, Object.entries(o).filter(([k]) => o !== root || !skip.includes(k)));
  }
  return function back() {
    for (const [o, was] of held) {
      if (o instanceof Map) { o.clear(); for (const [k, v] of was) o.set(k, v); }
      else if (o instanceof Set) { o.clear(); for (const v of was) o.add(v); }
      else if (Array.isArray(o)) { o.length = was.length; for (let i = 0; i < was.length; i++) o[i] = was[i]; }
      else if (ArrayBuffer.isView(o)) o.set(was);
      else {
        // What it has got since goes, the newest first: an object that loses its last value stays as quick as it was
        const now = Object.keys(o);
        if (now.length !== was.length + (o === root ? skip.filter((k) => k in o).length : 0)) {
          const had = new Set(was.map(([k]) => k));
          for (let i = now.length - 1; i >= 0; i--) if (!had.has(now[i]) && (o !== root || !skip.includes(now[i]))) delete o[now[i]];
        }
        for (const [k, v] of was) o[k] = v;
      }
    }
    return held.size;
  };
}
