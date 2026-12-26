// What a machine is, as one short word: its layout, its rules and its plugins, which is all that decides how a game on it goes.
// A game that is written down carries it (core/tape.js), so whoever plays it again can tell a tape that was made on another
// table, or on an older one of the same name, from a tape that does not say what happened.
import { print } from '../core/tape.js';

/** m: what machineFromFiles() gives, or { layout } of the house table. */
export const tablePrint = (m) => print(JSON.stringify([m.layout, m.rules ?? null, m.manifest?.builtinPlugins ?? null, (m.plugins || []).map((p) => [p.path, p.code])]));
