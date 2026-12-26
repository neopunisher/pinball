// Play counts for the site the game is hosted on (carterlitics: /_c/c.js). Without that script the calls only queue
// in memory, and nothing is sent. Names and numbers only, never anything a player typed.
//
//   game_start, game_fail, game_reset, game_over   a game, its lost balls, and how it ended (play.js)
//   game_load   how long a table took until it could be played, in ms: page_ms until the game itself had arrived, fetch_ms
//               for the machine's package, build_ms to build the table, start_ms until its first picture, and ms in all
//   game_perf   how well the device kept up with a table, or with the arcade (level: 'arcade'): the pictures it drew, see
//               report() in render/meter.js, and the device and what it was asked to draw, see about() in render/view.js and
//               described() in render/host.js. One after every game and one when the player goes away, each for the time since
//               the one before
//
// The site takes 30 values and 2 kB for one count, and drops the rest (tools/checks/meter.mjs looks at that).
export function stat(name, props) {
  try {
    window.cl ||= function () { (window.cl.q = window.cl.q || []).push(arguments); };
    window.cl('track', name, props);
  } catch { /* counting must never break the game */ }
}

/** The page is about to go: what has been counted is sent now, and not in a second. */
export function flush() {
  try { window.carterlitics?.flush?.(); } catch { /* as above */ }
}
