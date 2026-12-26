// A game that is written down (src/core/tape.js) and played again from its tape: it has to come out the same, and a tape
// that does not say what happened has to be found out. Also the history of a game that is made from one (src/core/track.js).
import { keep } from '../../src/core/keep.js';
import { Playback, flaws } from '../../src/core/tape.js';
import { follow, trackSvg } from '../../src/core/track.js';
import { player } from '../bots.mjs';
import { headlessGame } from '../sim-lib.mjs';
import { botGame, verify } from '../tape-lib.mjs';

const copy = (o) => JSON.parse(JSON.stringify(o));
const inputs = (t) => t.tape.filter((it) => Array.isArray(it) && it.length > 1);

export default async function tape(check) {
  // what is kept comes back as it was, and the things stay the same things
  {
    const lane = { x: 1, hits: new Set([1]), list: [{ a: 1 }, { a: 2 }], by: new Map([['k', { n: 0 }]]), nums: new Float32Array([1, 2]) };
    const table = { name: 'fixed' };
    const root = { lane, table, wire: 1, n: 0 };
    const [first, inner] = [lane.list[0], lane.by.get('k')];
    const back = keep(root, { leave: [table], skip: ['wire'] });
    Object.assign(root, { n: 5, wire: 2, extra: true });
    Object.assign(lane, { x: 9, late: 1 });
    lane.hits.add(2); lane.list.push({ a: 3 }); lane.list[0].a = 7; lane.by.set('j', 1); inner.n = 4; lane.nums[1] = 9; table.name = 'changed'; delete lane.list[1].a;
    back();
    check('tape: a thing that is kept comes back as it was, part for part, and is still the same thing', root.n === 0 && !('extra' in root) && lane.x === 1 && !('late' in lane) && lane.hits.size === 1 && lane.list.length === 2 && lane.list[0] === first && first.a === 1 && lane.list[1].a === 2 && lane.by.size === 1 && lane.by.get('k') === inner && inner.n === 0 && lane.nums[1] === 2, JSON.stringify([root.n, lane.x, [...lane.hits], lane.list, [...lane.by]]));
    check('tape: what is somebody else\'s is left as it is', root.wire === 2 && table.name === 'changed', `${root.wire} ${table.name}`);
  }

  // one game, played again on another machine of the same make
  const first = await botGame('classic', { seed: 3, us: (n) => 12000 + ((n * 7919) % 9000) }); // pictures of every length, as on a real screen
  {
    const again = await headlessGame('classic', { seed: 77, tape: true });
    const v = new Playback(again, copy(first)).run();
    check('tape: a game played again from its tape ends on the same step with the same score', v.ok && first.end === 'over' && v.score === first.result.score && v.steps === first.result.steps, `${first.result.score} on step ${first.result.steps}, again ${v.score} on ${v.steps}. ${v.why || ''}`);
    check('tape: and the tape written while it is played again is the same tape', JSON.stringify(again.game.last) === JSON.stringify(first), `${again.game.last?.tape.length} entries of ${first.tape.length}`);
    check('tape: it holds what came from outside and nothing else: a seed, times and inputs', !flaws(first).length && first.tape.every((it) => typeof it === 'number' || (Array.isArray(it) && (it.length === 1 || typeof it[1] === 'string'))) && inputs(first).length > 20, `${first.tape.length} entries, ${inputs(first).length} of them inputs, ${(JSON.stringify(first).length / 1024).toFixed(0)} KB for ${first.result.secs} s`);
  }

  // the machine is switched off and on before every game: nothing of the games before is left in it
  {
    const g = await headlessGame('under-the-quilt', { seed: 2, tape: true });
    const tapes = [];
    for (let k = 0; k < 3; k++) {
      const play = player(g, { skill: 0.6, seed: 20 + k });
      g.game.start(k === 2 ? 2 : 1);
      for (let n = 0; n < 60 * 900 && !/over|attract/.test(g.game.state.mode); n++) { play(); g.frame(); }
      while (g.game.entry) g.game.entryInput(0);
      for (let i = 0; i < 400; i++) g.frame(); // the match, and waiting for the next player
      tapes.push(g.game.last);
    }
    const said = [];
    for (const t of tapes) said.push((await verify(copy(t))));
    check('tape: the third game on a machine, for two, plays again on a fresh one as well as the first', said.every((v) => v.ok) && tapes[2].players === 2 && tapes[2].origin > tapes[1].origin && tapes[1].origin > 0, said.map((v, i) => `${v.ok ? 'same' : v.why} (${tapes[i].result.scores})`).join('; '));
  }

  // a tape that does not say what happened
  {
    const ok = await verify(copy(first));
    const lie = copy(first);
    lie.result.scores = [lie.result.scores[0] + 1000];
    lie.result.score += 1000;
    const high = await verify(lie);
    const moved = copy(first);
    const at = moved.tape.findIndex((it) => Array.isArray(it) && it[1] === 'flipper' && it[3] === 1);
    moved.tape[at][0] += 1;
    const late = await verify(moved);
    const dice = await verify({ ...copy(first), seed: first.seed + 1 });
    const cut = copy(first);
    cut.tape.length = Math.floor(cut.tape.length / 2);
    const half = await verify(cut);
    check('tape: a true tape is found true, and its score is the one the machine counts itself', ok.ok && ok.score === first.result.score && ok.sameTable && ok.sameMath && !ok.changed.length, `${ok.score} in ${ok.ms} ms. ${ok.why || ''}`);
    check('tape: a higher score than was played is found out', !high.ok && high.score === first.result.score, high.why);
    check('tape: an input moved by one physics step is found out', !late.ok, late.why);
    check('tape: other dice give another game', !dice.ok, dice.why);
    check('tape: half a tape does not end as the whole one says', !half.ok, half.why);
  }

  // what a hand cannot do is not played
  {
    const bad = (change) => { const t = copy(first); change(t); return flaws(t); };
    const at = first.tape.findIndex((it) => Array.isArray(it) && it.length > 1);
    const cases = {
      'a shove ten times as hard': (t) => { t.tape[at] = [t.tape[at][0], 'nudge', 10, 0]; },
      'a plunger pulled past its end': (t) => { t.tape[at] = [t.tape[at][0], 'pull', 3]; },
      'an input nobody has': (t) => { t.tape[at] = [t.tape[at][0], 'extraBall']; },
      'a picture that takes a minute': (t) => { t.tape[0] = 6e7; },
      'steps that go backwards': (t) => { t.tape[at][0] = -5; },
      'no seed': (t) => { delete t.seed; },
      'five players': (t) => { t.players = 5; },
      'another format': (t) => { t.version = 99; },
    };
    const missed = Object.entries(cases).filter(([, c]) => !bad(c).length).map(([n]) => n);
    check('tape: what no hand can do is refused before any of it is played', !missed.length && !flaws(first).length, missed.join(', ') || Object.values(cases).map((c) => bad(c)[0]).join(' | '));
    const set = copy(first);
    set.plugins['ball-save'].settings.seconds = 9999;
    const long = await verify(set);
    check('tape: nor a plugin set as no player can set it', !long.ok && /ball-save/.test(long.why), long.why);
    const gone = await verify({ ...copy(first), machine: 'no-such-machine' });
    const other = await verify({ ...copy(first), machine: 'moon-bunnies' });
    check('tape: a tape for a machine that is not here, or for another one, is not true', !gone.ok && !other.ok, `${gone.why} | ${other.why}`);
  }

  // plugins: what the player switches is on the tape, in the head and in the middle of a game
  {
    const g = await headlessGame('classic', { seed: 6, tape: true });
    g.plugins.disable('ball-save');
    g.plugins.setSetting('multiball', 'balls', 3);
    const play = player(g, { skill: 0.6, seed: 6 });
    g.game.start();
    for (let n = 0; n < 60 * 900 && !/over|attract/.test(g.game.state.mode); n++) {
      play();
      if (n === 600) g.plugins.disable('skill-shot');
      if (n === 900) g.plugins.enable('ball-save');
      g.frame();
    }
    const t = g.game.last;
    const ops = inputs(t).filter((it) => it[1] === 'plugin').map((it) => it.slice(1).join(' '));
    const v = await verify(copy(t));
    const strict = await verify(copy(t), { strict: true });
    check('tape: plugins switched before and during a game are on the tape, and it plays again with them', v.ok && t.plugins['ball-save'].on === false && t.plugins.multiball.settings.balls === 3 && ops.join() === 'plugin skill-shot 0,plugin ball-save 1', `${ops.join(', ')}. ${v.why || ''}`);
    check('tape: such a game is true, and it is said that it was not played on the machine as it comes', v.changed.length >= 4 && v.changed.includes('multiball balls 3') && !strict.ok && /as it comes/.test(strict.why), `${v.changed.join(', ')} | ${strict.why}`);
    const own = await headlessGame('classic', { seed: 6, tape: true });
    new Playback(own, copy(t)).run();
    own.plugins.mine();
    check('tape: after a tape is played the machine has its own switches again', own.plugins.isEnabled('ball-save') && own.plugins.isEnabled('skill-shot') && own.plugins.getSettings('multiball').balls === 2 && !own.game.deaf, `ball-save ${own.plugins.isEnabled('ball-save')}, multiball balls ${own.plugins.getSettings('multiball').balls}`);
  }

  // while a tape is played nobody else plays, and a machine that writes nothing down is as it always was
  {
    const g = await headlessGame('classic', { seed: 9, tape: true });
    const p = new Playback(g, copy(first)).begin();
    for (let i = 0; i < 200; i++) p.frame();
    const before = g.game.tape.game.tape.length;
    g.game.flipper('left', true);
    g.game.nudge(1, 0);
    const heard = g.physics.flippers.some((f) => f.pressed && f.def.key === 'left' && !inputs(first).some((it) => it[1] === 'flipper')) || g.game.tape.game.tape.length !== before;
    while (p.frame() != null);
    check('tape: while a tape is played the player\'s own hands are not heard', !heard && p.verdict().ok && !g.game.deaf, p.verdict().why || '');
    const plain = await headlessGame('classic', { seed: 9 });
    plain.game.start();
    plain.tick(2);
    check('tape: a machine that was not asked to writes nothing down', plain.game.tape === null && plain.game.last === null && plain.game.asBuilt === null);
  }

  // What one game has of the games before it on the same machine: how many there were. A story begins each with another chapter.
  {
    const g = await headlessGame('back-in-five', { seed: 4, tape: true });
    const lit = (sim) => sim.rules.story.chapters.find((c) => c.lamp && sim.lamps.get(c.lamp)?.mode === 'blink')?.name;
    const began = [];
    const tapes = [];
    for (let n = 0; n < 3; n++) {
      const play = player(g, { skill: 0.3, seed: 4 + n });
      g.game.entry = null; // nobody enters initials
      g.game.start();
      began.push(lit(g));
      for (let i = 0; i < 60 * 1200 && !/over|attract/.test(g.game.state.mode); i++) { play(); g.frame(16667); }
      tapes.push(g.game.last);
    }
    const again = await headlessGame('back-in-five', { tape: true });
    const p = new Playback(again, tapes[2]).begin();
    const there = lit(again);
    while (p.frame() != null);
    const v = p.verdict();
    const watched = again.game.begun; // a game from a tape is not one the machine counts
    const first = await verify({ ...tapes[2], nth: 0 });
    check('tape: a machine counts its games, so a story begins each with another chapter, and the tape says which game it was', new Set(began).size === 3 && new Set(tapes).size === 3 && tapes.every((t) => t.end === 'over') && tapes.map((t) => t.nth).join() === '0,1,2', `${began.join(', ')}; nth ${tapes.map((t) => `${t?.nth} (${t?.end})`)}`);
    check('tape: played again on a machine that never played, the third game begins with its own chapter and is the same game', v.ok && there === began[2] && watched === 0, `${there}, ${v.scores}${v.ok ? '' : ': ' + v.why}; the machine has begun ${watched} of its own`);
    check('tape: a number that is no number of games is refused, and a tape made before games were counted is a first game', flaws({ ...tapes[2], nth: -1 }).length === 1 && flaws({ ...tapes[2], nth: 1.5 }).length === 1 && !flaws({ ...tapes[0], nth: undefined }).length && (await verify({ ...tapes[0], nth: undefined })).ok, `as a first game the third one ${first.ok ? 'is the same, which this story does not let a score tell' : 'comes out otherwise: ' + first.why}`);
  }

  // the history of a game, made from its tape
  {
    const v = await verify(copy(first), { track: true });
    const t = v.track;
    const [w, l] = t.size;
    let out = 0;
    let far = 0;
    for (const b of t.balls) for (let i = 0; i < b.way.length; i += 4) {
      const [x, y] = [b.way[i + 1] / 100, b.way[i + 2] / 100];
      if (x < -2 || x > w + 2 || y < -6 || y > l + 2) out++;
      if (i) far = Math.max(far, Math.hypot(b.way[i + 1] - b.way[i - 3], b.way[i + 2] - b.way[i - 2]) / 100);
    }
    const sum = t.scores.reduce((a, s) => a + s[1], 0);
    const ends = t.balls.map((b) => b.end);
    check('track: the history of a game is made from its tape: every ball from where it came up to where it was lost', v.ok && t.balls.length >= 3 && t.balls.every((b) => b.to > b.from && b.way.length >= 8 && b.way.length % 4 === 0) && ends.every((e) => /^(drain|locked|lost)$/.test(e)) && ends.at(-1) === 'drain' && !out, `${t.balls.length} balls, ${t.balls.reduce((a, b) => a + b.way.length / 4, 0)} places, ${out} off the table, ends: ${[...new Set(ends)]}`);
    check('track: its scores add up to the score of the game', sum === first.result.score && t.result.score === sum, `${sum} of ${first.result.score} in ${t.scores.length} scores`);
    check('track: no ball jumps: it is seen sixty times in a second of play, however slowly the pictures came, and from one place to the next it is never further than it can fly in that time', far < 12, `${far.toFixed(1)} cm at most`);
    check('track: what was hit is in it, on the step it was hit', t.events.some((e) => e[1] === 'bumper' && e[2]) && t.events.every((e, i) => !i || e[0] >= t.events[i - 1][0]) && t.events.at(-1)[1] !== 'frame', `${t.events.length} events`);
    const svg = trackSvg(t, (await headlessGame('classic')).layout);
    check('track: and there is a picture of it', svg.startsWith('<svg') && (svg.match(/<polyline/g) || []).length >= t.balls.length && !/NaN|undefined/.test(svg), `${(svg.length / 1024).toFixed(0)} KB`);
    const live = await headlessGame('classic', { seed: 3, tape: true });
    const hist = follow(live);
    const play = player(live, { skill: 0.6, seed: 3 });
    live.game.start();
    for (let n = 0; n < 60 * 900 && !/over|attract/.test(live.game.state.mode); n++) { play(); live.frame(12000 + ((n * 7919) % 9000)); }
    check('track: the history made while a game is played is the one made from its tape afterwards', JSON.stringify(hist.stop()) === JSON.stringify(t), `${hist.track().balls.length} balls`);
  }
}
