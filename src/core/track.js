// The history of a whole game: where every ball went, what it met, and what that was worth. Made by listening to a game
// while it runs, also one that is played again from its tape (tape.js): so a tape of a few kilobytes gives all of this.
//
//   {
//     format: 'pinball-track', version: 1, machine, table, seed, size: [wide, long] in cm,
//     hz: 600,             physics steps in a second. Every `step` below counts from the step on which the game began
//     balls: [{ id, player, ball, from, to, end: 'drain' | 'lost' | 'removed' | …, way: [steps on, x, y, z, …] }],
//     scores: [[step, points, source, x, y], …],                x, y: where on the table, or null
//     events: [[step, name, id, phase], …],                     what was hit, lit, started, lost
//     result: { score, scores, steps, secs }
//   }
//
// A way is four numbers for each place the ball was seen: physics steps since the place before, then x, y and how high its
// middle is above the playfield, all in hundredths of a centimetre (y runs up the table, from the flippers). It is seen sixty
// times in a second of play and at every hard knock, and not while it lies still.
export const TRACK = 'pinball-track';

const QUIET = /^(frame|impact|score|score:before|pace|room|smoke|skin|pause|power|taped|watch|replay:|ball:spawn|ball:remove|drain$|search|bonus$|entry|scores|nudge|bob)/;
const KNOCK = 40; // cm/s: a harder hit than this is a corner in the ball's way
const cm = (v) => Math.round(v * 100);

/**
 * Listen to this machine from now on: call it before game.start(), or before a tape is played. → { track(), stop() }.
 * track() can be asked at any time, for what there is so far.
 */
export function follow({ game, physics: ph, bus }) {
  const un = [];
  const hear = (name, fn) => un.push(bus.on(name, fn, 'track', 1e9));
  let out = null;
  let on = false; // a game is being played: what comes after its end (initials, the match) is not its history
  let from = 0;
  const live = new Map(); // ball → its entry
  const at = () => ph.steps - from;
  const see = (b, e = live.get(b)) => {
    if (!e) return;
    const [x, y, z] = [cm(b.x), cm(b.y), cm(b.z)];
    const w = e.way;
    const n = w.length;
    if (n && w[n - 3] === x && w[n - 2] === y && w[n - 1] === z) return;
    w.push(at() - e.seen, x, y, z);
    e.seen = at();
  };
  const gone = (b, end) => {
    const e = live.get(b);
    if (!e) return;
    see(b, e);
    live.delete(b);
    delete e.seen;
    Object.assign(e, { to: at(), end });
  };
  const begin = () => {
    for (const b of [...live.keys()]) gone(b, 'removed');
    from = ph.steps;
    on = true;
    const t = game.tape?.game;
    out = { format: TRACK, version: 1, machine: t?.machine ?? null, table: t?.table ?? null, seed: t?.seed ?? null, size: [game.layout.width, game.layout.length], hz: Math.round(1 / ph.h), balls: [], scores: [], events: [], result: null };
  };
  hear('game:start', begin);
  hear('ball:spawn', ({ ball: b }) => {
    if (!on) return;
    const e = { id: b.id, player: game.up, ball: game.state.ball, from: at(), to: null, end: null, way: [], seen: at() };
    out.balls.push(e);
    live.set(b, e);
    see(b, e);
  });
  // Seen on the game's own clock, sixty times in a second of play, not once for every picture: so the history of a game
  // is the same from a slow screen as from a fast one, and from its tape as from the game itself.
  const beat = ph.beat;
  ph.beat = () => { beat?.(); if (on) for (const b of ph.balls) see(b); };
  un.push(() => { ph.beat = beat; });
  hear('impact', (e) => { if (e.speed > KNOCK && e.kind !== 'floor') see(e.ball); });
  hear('drain', ({ ball }) => gone(ball, 'drain'));
  hear('ball:remove', ({ ball, why }) => gone(ball, why));
  hear('score', (e) => { if (on && e.points) out.scores.push([at(), e.points, e.source, e.pos ? cm(e.pos.x) : null, e.pos ? cm(e.pos.y) : null]); });
  hear('*', (e) => { if (on && !QUIET.test(e.event)) out.events.push([at(), e.event, e.id ?? null, e.phase ?? e.dir ?? null]); });
  hear('game:over', (e) => {
    if (!on) return;
    on = false;
    out.result = { score: e.score, scores: e.scores, steps: at(), secs: Math.round(at() * ph.h) };
  });
  return {
    track: () => out,
    stop() { for (const f of un.splice(0)) f(); for (const b of [...live.keys()]) gone(b, 'removed'); return out; },
  };
}

// ---- a picture of one ----------------------------------------------------------
const HUES = [205, 38, 330, 145, 275, 15, 175, 55];
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/**
 * The table from above with the way of every ball on it, as an SVG. Each of the player's balls has its own colour (those of
 * a multiball share it), a ring is where it came into play and a cross where it was lost.
 * art: the playfield's picture as a data: address, if it should lie underneath.
 */
export function trackSvg(track, layout, { art = null, title = null } = {}) {
  const L = layout;
  const Y = (y) => (L.length - y / 100).toFixed(2);
  const X = (x) => (x / 100).toFixed(2);
  const fy = (y) => (L.length - y).toFixed(2);
  const turns = track.balls.map((b) => `${b.player}:${b.ball}`).filter((k, i, a) => a.indexOf(k) === i);
  const hue = (b) => HUES[turns.indexOf(`${b.player}:${b.ball}`) % HUES.length];
  const ways = track.balls.map((b) => {
    const pts = [];
    for (let i = 0; i < b.way.length; i += 4) pts.push(`${X(b.way[i + 1])},${Y(b.way[i + 2])}`);
    if (pts.length < 2) return '';
    const [x0, y0] = pts[0].split(',');
    const [x1, y1] = pts[pts.length - 1].split(',').map(Number);
    const c = `hsl(${hue(b)} 95% 62%)`;
    const cross = b.end === 'drain' ? `<path d="M${(x1 - 1).toFixed(2)},${(y1 - 1).toFixed(2)}l2,2m0,-2l-2,2" stroke-width="0.35" stroke-opacity="1"/>` : '';
    return `<g stroke="${c}"><title>player ${b.player + 1}, ball ${b.ball}: ${((b.to - b.from) / track.hz).toFixed(1)} s, ${esc(b.end)}</title><polyline points="${pts.join(' ')}"/><circle cx="${x0}" cy="${y0}" r="0.9" stroke-opacity="1"/>${cross}</g>`;
  }).join('\n');
  const walls = L.walls.map((w) => `<polyline points="${w.pts.map(([x, y]) => `${x.toFixed(2)},${fy(y)}`).join(' ')}"/>`).join('');
  const round = [...L.bumpers, ...(L.kickers || []), ...(L.holes || []), ...L.posts].map((p) => `<circle cx="${p.x.toFixed(2)}" cy="${fy(p.y)}" r="${(p.r || 1).toFixed(2)}"/>`).join('');
  const lines = [...L.standups, ...L.drops].map((t) => `<line x1="${t.a[0]}" y1="${fy(t.a[1])}" x2="${t.b[0]}" y2="${fy(t.b[1])}"/>`).join('') + L.slings.map((s) => `<polygon points="${s.tri.map(([x, y]) => `${x},${fy(y)}`).join(' ')}"/>`).join('');
  const bats = L.flippers.map((f) => {
    const t = (f.over ? -1 : 1) * (f.dir > 0 ? f.rest : Math.PI - f.rest); // as Physics.flipTheta has it
    return `<line x1="${f.x}" y1="${fy(f.y)}" x2="${(f.x + Math.cos(t) * f.len).toFixed(2)}" y2="${fy(f.y + Math.sin(t) * f.len)}"/>`;
  }).join('');
  const r = track.result;
  const secs = r ? r.secs : Math.round(Math.max(0, ...track.balls.map((b) => b.to ?? 0)) / track.hz);
  const head = [
    title || `${track.machine || 'a game'}${r ? `: ${r.scores.map((s) => s.toLocaleString('en-US')).join(' · ')}` : ''}`,
    `${track.balls.length} balls in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}, ${track.scores.length} scores${track.seed != null ? `, seed ${track.seed}` : ''}`,
    turns.map((k, i) => `<tspan fill="hsl(${HUES[i % HUES.length]} 95% 62%)">${turns.some((t) => t[0] !== '0') ? `P${+k.split(':')[0] + 1} ` : ''}ball ${k.split(':')[1]}</tspan>`).join('  '),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L.width * 12}" height="${(L.length + 10) * 12}" viewBox="0 -10 ${L.width} ${L.length + 10}" font-family="Helvetica, Arial, sans-serif" font-size="1.8" fill="#fff">
<rect y="-10" width="${L.width}" height="${L.length + 10}" fill="#0b1020"/>${head.map((s, i) => `<text x="1.5" y="${-7.2 + i * 2.7}" font-size="${i ? 1.8 : 2.2}">${i < 2 ? esc(s) : s}</text>`).join('')}
${art ? `<image width="${L.width}" height="${L.length}" opacity="0.25" href="${art}"/>` : ''}
<g fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="0.25" stroke-linecap="round">${walls}${round}${lines}<g stroke-width="1.2">${bats}</g></g>
<g fill="none" stroke-width="0.16" stroke-opacity="0.55" stroke-linejoin="round" stroke-linecap="round">
${ways}
</g></svg>
`;
}
