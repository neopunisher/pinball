// Contraption: a mechanism that hangs in the air, over the table or beside it, with nothing that holds it.
//   { id, x, y, z: 24, scale: 1, turnDeg: 0, nodes: [...], poses: { open: {...} }, pose: 'rest' }
//     z: how high its middle is above the playfield. nodes and poses are written down in src/render/elements/contraptions.js;
//     tools/machines/wonders.mjs has whole ones: an orrery, a dragon, a cube of four dimensions, a swarm that writes, a hand
//     r: 2, points: 100       a solid foot for the ball, as high as z. Without r the ball rolls through under it
//     carries: 'loop'         a ramp with "float": true whose ball it carries (the motion "hold" in one of its nodes)
//     grip: 'grip'            the pose it takes while it carries it
//     narrow: { x, y, z, scale, turnDeg }   where it hangs on a screen that is higher than wide: on a phone nothing beside the machine can be seen
//     hum: 0.05               how loud its motors are, 0 = silent
//     on: true                with every new ball it is again as the table says, in its first pose
// The physics knows next to nothing of all that: only which pose it is in and since when, what it writes, and what it carries.
// Rules: { "part": id, "pose": "open" }    { "part": id, "pose": "angry", "sec": 4 }  for so long, then as it was before
//        { "part": id, "to": "ramp", "sec": 5 }   it looks at that part, or points at it, instead of the ball; "to": "" ends it
//        { "part": id, "text": "JACKPOT", "sec": 4 } { "part": id, "form": "ring" }   what a swarm shows; "text": "" ends it
//        { "part": id, "on": false }       its lights go out and it runs down, into its pose "off" if it has one
//        A pose, a text and a look each have their own "sec"; without it they stay until the next one, or a new ball
// it.pose, it.since (physics.time when it took it), it.to: what it looks at, it.says ({ text, form, to } or null), it.ball: the ball it carries
// Events: 'contraption' { phase: 'pose', pose, was }   { phase: 'take' | 'give', ball }   { phase: 'hit', ball, speed }
import { rests, solid, within } from './bowls.js';

/** What a node can do, and the shapes of its pieces. */
export const MOVES = ['spin', 'swing', 'bob', 'orbit', 'slide', 'tick', 'flip', 'mesh', 'with', 'aim', 'look', 'hold', 'blink', 'pulse', 'shiver', 'swell'];
export const SHAPES = ['box', 'cyl', 'cone', 'sphere', 'torus', 'turned', 'plate', 'rod', 'spring', 'rock', 'screw', 'ring', 'gear', 'horn'];
const MOST = 240; // nodes, every copy counted
const STIR = 1.3; // s that its motors are heard after they were told to do something
const HIT = 25; // cm/s: a softer touch is not reported

const things = (list) => (Array.isArray(list) ? list.filter((o) => o && typeof o === 'object') : []);
/** All nodes, the nested ones too, each with how many there are of it. `each`: how many copies the node has that they hang on. */
export function* nodesOf(list, times = 1, each = 1) {
  for (const node of things(list)) {
    const own = node.around || node.links || node.chain || 1;
    const n = (node.only ? (times / each) * node.only.length : times) * own;
    yield { node, n };
    yield* nodesOf(node.nodes, n, own);
  }
}

function faults(d, L) {
  const err = [];
  const all = [...nodesOf(d.nodes)];
  const ids = new Set(all.map((a) => a.node.id));
  const poses = Object.entries(d.poses || {});
  if (!all.length && !d.swarm) err.push('needs "nodes", or a "swarm"');
  const n = all.reduce((sum, a) => sum + a.n, 0);
  if (n > MOST) err.push(`has ${n} nodes with all their copies, ${MOST} at most`);
  for (const { node } of all) {
    const say = (what) => err.push(`node "${node.id ?? '?'}": ${what}`);
    if (!node.id) say('needs an "id"');
    else if (all.some((a) => a.node !== node && a.node.id === node.id)) say('another one has the same id');
    for (const k of ['parts', 'nodes', 'move', 'path']) if (node[k] !== undefined && things(node[k]).length !== node[k]?.length) say(`"${k}" must be a list: [ … ]`);
    for (const p of things(node.parts)) if (!SHAPES.includes(p.shape)) say(`there is no shape "${p.shape}"`);
    if (node.chain && !(node.path?.length > 3)) say('a chain needs a "path" of 4 or more points, which it goes round');
    for (const m of things(node.move)) {
      const kind = MOVES.find((k) => m[k] !== undefined);
      if (!kind) say(`cannot ${JSON.stringify(m)}. It can ${MOVES.join(', ')}`);
      else if (['mesh', 'with', 'aim'].includes(kind) && !ids.has(m[kind])) say(`"${kind}": there is no node "${m[kind]}"`);
      else if (kind === 'hold' && !d.carries) say('can only hold the ball of a ramp: say which one, "carries": its id');
    }
  }
  for (const [name, pose] of poses) for (const id of Object.keys(pose?.nodes || {})) if (!ids.has(id)) err.push(`pose "${name}": there is no node "${id}"`);
  if (d.pose && d.pose !== 'rest' && !d.poses?.[d.pose]) err.push(`there is no pose "${d.pose}"${poses.length ? `, only ${poses.map(([k]) => k).join(', ')}` : ''}`);
  if (d.grip && !d.poses?.[d.grip]) err.push(`grip: there is no pose "${d.grip}"`);
  if (d.narrow) err.push(...within({ ...d, ...d.narrow }, { x: [-99, 155], y: [-99, 207] }).map((e) => `narrow: ${e}`), ...(d.r === undefined ? [] : ['narrow: a thing with a foot (r) stands in the same place on every screen']));
  if (d.carries && !L.ramps.some((r) => r.id === d.carries)) err.push(`carries the ball of a ramp "${d.carries}", which is not there`);
  return err;
}

/** Take a pose. One that it does not know changes nothing. */
function take(ph, it, pose) {
  if (pose === it.pose || (pose !== 'rest' && !it.cfg.poses?.[pose])) return;
  const was = it.pose;
  it.pose = pose;
  it.since = ph.time;
  it.stir = STIR;
  ph.tell(it, 'contraption', { phase: 'pose', pose, was });
}

export default {
  list: 'contraptions',
  defaults: { z: 24, scale: 1, turn: 0, float: 1, hum: 0.05, on: true, pose: 'rest' },
  check(d, L) {
    const c = { ...this.defaults, ...d };
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return ['needs x and y'];
    const err = [...within(c, { z: [-40, 90], scale: [0.05, 10], float: [0, 4], hum: [0, 1] }), ...faults(d, L)];
    if (c.r === undefined) return err;
    err.push(...within(c, { r: [0.4, 6] }));
    const wall = !err.length && rests(L, [solid([c.x, c.y], undefined, c.r)]);
    if (wall) err.push(`a ball could come to rest between its foot and "${wall}": leave ${(2 * L.ballRadius + 0.1).toFixed(1)} cm or more there`);
    return err;
  },
  build: (ph, { cfg }) => ({ pose: cfg.pose, since: -99, back: cfg.pose, loose: cfg.pose, until: 0, stir: 0, to: null, toEnd: 0, says: null, ride: ph.rides.find((r) => r.def.id === cfg.carries), ball: null, power: 0, nx: 0, ny: 0 }),
  fresh(ph, it) {
    it.on = it.cfg.on;
    it.until = 0;
    it.says = it.to = null;
    take(ph, it, it.cfg.pose);
  },
  set(ph, it, on, { pose, sec = 0, text, form, to } = {}) {
    if (it.on !== !!on) it.stir = STIR;
    it.on = !!on;
    const end = sec > 0 ? ph.time + sec : Infinity;
    const writes = text !== undefined || form !== undefined;
    if (writes) it.says = text || form ? { text: String(text ?? ''), form, to, end } : null;
    else if (to !== undefined) Object.assign(it, { to: to || null, toEnd: end });
    if (writes || to !== undefined) it.stir = STIR;
    if (pose === undefined) return;
    if (!it.until) it.back = it.pose;
    it.until = sec > 0 ? end : 0;
    take(ph, it, pose);
  },
  step(ph, it, h) {
    if (it.stir > 0) it.stir -= h;
    if (it.to && ph.time >= it.toEnd) it.to = null;
    if (ph.time >= it.says?.end) it.says = null;
    if (it.until && ph.time >= it.until) {
      it.until = 0;
      take(ph, it, it.back);
    }
    const ball = it.ride?.riding[0] || null;
    if (ball === it.ball) return;
    const was = it.ball;
    it.ball = ball;
    it.stir = STIR;
    const { grip } = it.cfg;
    if (grip && ball && !was) {
      it.loose = it.until ? it.back : it.pose;
      this.set(ph, it, it.on, { pose: grip });
    } else if (grip && !ball && it.pose === grip) this.set(ph, it, it.on, { pose: it.loose });
    if (was) ph.tell(it, 'contraption', { phase: 'give', ball: was, x: was.x, y: was.y });
    if (ball) ph.tell(it, 'contraption', { phase: 'take', ball, x: ball.x, y: ball.y });
  },
  collide(ph, it, b) {
    const { x, y, z, r } = it.cfg;
    if (!r || b.z - b.r > z) return;
    const sp = ph.round(b, x, y, r, ph.mats.metal);
    if (sp <= 0) return;
    ph.impact(b, 'post', 'metal', sp, b.x - b.nx * b.r, b.y - b.ny * b.r, { id: it.def.id });
    if (sp < HIT || ph.time - it.hitT < 0.15) return;
    Object.assign(it, { hitT: ph.time, power: Math.min(1, sp / 300), nx: -b.nx, ny: -b.ny });
    ph.tell(it, 'contraption', { phase: 'hit', ball: b, speed: sp });
  },
  hum: (it) => (it.on ? it.cfg.hum : 0) + (it.cfg.hum ? 0.22 * Math.max(0, it.stir / STIR) : 0),
  score: { contraption: (e) => (e.phase === 'hit' ? e.def.points ?? 100 : 0) },
  sound: { contraption: (e, play, pan) => play({ pose: 'machineTurns', take: 'machineTakes', give: 'machineGives', hit: 'machineHit' }[e.phase], { pan: pan(e.x), gain: e.phase === 'hit' ? Math.min(1, 0.4 + e.speed / 400) : 1 }) },
  voices: {
    // a clutch, wheels that start to run, and a weight that comes to rest
    machineTurns: (a) => {
      a.tone({ type: 'square', f: 150, f2: 90, dur: 0.05, gain: 0.07, body: 0.5 });
      a.tone({ type: 'sawtooth', f: 95, f2: 210, dur: 0.45, a: 0.08, gain: 0.05 });
      for (let i = 0; i < 5; i++) a.noise({ f: 2600 + 300 * (i % 2), q: 7, dur: 0.02, gain: 0.07, t: 0.05 + 0.07 * i });
      a.ring({ f: 620, gain: 0.05, dur: 0.3, t: 0.46 });
    },
    machineTakes: (a) => {
      a.tone({ type: 'sine', f: 190, f2: 520, dur: 0.24, gain: 0.14 });
      a.noise({ f: 1500, f2: 3800, q: 5, dur: 0.12, gain: 0.08 });
      a.ring({ f: 980, gain: 0.05, dur: 0.25, t: 0.1 });
    },
    machineGives: (a) => {
      a.tone({ type: 'sine', f: 500, f2: 170, dur: 0.22, gain: 0.12 });
      a.noise({ f: 3200, f2: 1100, q: 4, dur: 0.14, gain: 0.07 });
    },
    machineHit: (a, { gain = 1 } = {}) => {
      a.ring({ f: 430, gain: 0.16 * gain, dur: 0.5 });
      a.ring({ f: 1130, gain: 0.07 * gain, dur: 0.35 });
      a.noise({ f: 1800, q: 1.4, dur: 0.04, gain: 0.2 * gain, body: 0.5 });
    },
  },
};
