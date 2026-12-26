// The recorded sounds: what a coil, a hinge or a steel ball on wood sounds like, in several takes each, so that no two hits
// are the same. The event still says how loud, how bright and how high. What has a tune stays with the synthesiser, because
// it has to fit the machine's key. The files are in src/sounds/, made by tools/sounds.mjs.
import { ELEMENTS } from './elements/index.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const part = (x, full, usual = full) => clamp((x ?? usual) / full, 0, 1.2);

/**
 * Which voices of audio.js and of the table parts have recordings, and how a take follows what happened:
 *   take   the name of its file, if that is another one than the voice's
 *   hard   0 to 1.2, how hard the hit was: louder and brighter, 1 is as it was recorded
 *   gain   only louder       rate   how fast it runs: higher and shorter
 *   body   how much of it shakes the cabinet, 0.2 if nothing is said
 *   sec    it is over by then
 * null: this one is left to the synthesiser. `impact` and `bumper` mix the two themselves, in audio.js.
 */
const plain = () => ({});
const air = () => ({ body: 0 }); // nothing that is bolted to the wood
export const FOLLOW = {
  flipperUp: plain, sling: plain, standup: plain, dropHit: plain, dropReset: plain, kicker: plain, eject: plain, holeDrop: plain, vuk: plain, tunnelEnter: plain,
  flipperStop: (p) => (p.at === 'up' ? null : { take: 'flipperRest' }), // up, it is part of the clack of the coil
  spinner: (p) => { const k = clamp((p.omega || 20) / 40, 0.1, 1); return { gain: 0.6 + 0.5 * k, rate: 0.9 + 0.22 * k }; },
  wireEnter: plain, wireExit: plain, rampEnter: plain, rampExit: plain, rampFail: plain,
  gate: (p) => ({ gain: p.open === false ? 0.6 : 1, rate: p.open === false ? 0.93 : 1 }),
  magnetGrab: plain, magnetRelease: plain,
  bash: (p) => ({ hard: clamp((p.speed || 150) / 300, 0.3, 1), body: 0.5 }),
  serve: plain, trough: plain, knocker: () => ({ body: 0.5 }), nudge: () => ({ body: 0.5 }),
  plungerFire: (p) => ({ hard: clamp(p.power || 0.5, 0.2, 1) }),
  plungerStop: (p) => ({ hard: clamp(p.power || 0.5, 0.2, 1) }),
  quake: (p) => (p.sec > 2.2 ? null : { gain: clamp(p.power ?? 1, 0.2, 1.5), sec: clamp(p.sec ?? 1.5, 0.3, 4) }), // the recorded ones last two seconds
  smoke: (p) => ({ gain: clamp(p.amount ?? 1, 0, 2), body: 0 }),
  // parts that only some tables have
  captive: (p) => ({ hard: 0.3 + 0.7 * part(p.speed, 300, 150) }),
  cannonLoad: plain, cannonFire: () => ({ body: 0.4 }), kickback: plain,
  jump: (p) => ({ hard: Math.min(1, 0.4 + 3 * (p.secs ?? 0.15)), body: 0.4 }), basket: air,
  popupUp: plain, popupDown: plain, popupTarget: plain,
  diverter: (p) => ({ gain: p.on === false ? 0.8 : 1, rate: p.on === false ? 0.88 : 1 }),
  lockPass: plain, lockRelease: plain,
  laserCut: air, portalIn: air, portalOut: air, phantomPop: air,
  shieldOn: air, shieldOff: air, shieldHit: (p) => ({ gain: p.gain ?? 1, body: 0 }),
  fire: (p) => (p.phase === 'out' ? { take: 'fireOut', body: 0 } : { gain: p.phase === 'light' ? 1 : 0.5, rate: p.phase === 'light' ? 1 : 1.25, body: 0 }),
  mill: (p) => { const k = Math.min(1, (p.speed ?? 6) / 30); return { gain: 1 - 0.55 * k, rate: 0.95 + 0.4 * k }; },
  machineTurns: plain, machineHit: (p) => ({ gain: p.gain ?? 1 }),
  liftIn: plain, liftOut: plain, lurker: air, bowlDrop: () => ({ body: 0.4 }),
  mover: (p) => ({ hard: Math.min(1, 0.45 + (p.speed ?? 100) / 400) }),
  magnasaveOn: plain, magnasaveOff: plain, reelsSpin: plain,
  splitCut: (p) => ({ rate: clamp(0.8 / (p.size ?? 0.8), 0.6, 1.5), body: 0 }),
  shoutBox: () => ({ body: 0.5 }), shoutBreak: plain,
};
/** What the voices in audio.js ask for by themselves. */
export const MIXED = ['bumper', ...['Wood', 'Metal', 'Rubber', 'Plastic', 'Glass'].map((m) => 'impact' + m)];

/** Is this file of any use on a table with these parts? Most have a voice that only one kind of part makes. */
export function wanted(layout) {
  const never = ELEMENTS.filter((el) => !layout[el.list]?.length).flatMap((el) => Object.keys(el.voices || {}));
  return (file) => !never.some((voice) => file.startsWith(voice));
}

/** When the first sound of a recording begins [s]. Decoders do not agree on how much silence an mp3 starts with. */
export function begins(data, rate, until = data.length / rate) {
  const n = Math.min(data.length, Math.floor(until * rate));
  let top = 0;
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(data[i]));
  for (let i = 0; i < n; i++) if (Math.abs(data[i]) > 0.1 * top) return i / rate;
  return 0;
}

export class Takes {
  /** `book`: file → { url, gain, first, takes: [[from, seconds], …] }, what src/sounds/ holds. */
  constructor(book = {}) {
    this.book = new Map(Object.entries(book));
    this.ready = new Map();
    this.asked = null;
  }
  /** Fetch and decode them all, once. One that is missing or broken is not missed: the synthesiser has every voice. */
  load(ctx, get = async (url) => (await fetch(url)).arrayBuffer()) {
    this.asked ||= Promise.all([...this.book].map(async ([name, { url, gain, first, takes }]) => {
      try {
        const buffer = await ctx.decodeAudioData(await get(url));
        const late = begins(buffer.getChannelData(0), buffer.sampleRate, takes[0][0] + takes[0][1]) - first;
        this.ready.set(name, { buffer, gain, takes: takes.map(([from, sec]) => [Math.max(0, from + late), sec]), last: -1 });
      } catch (e) {
        console.warn('[audio] no recording of', name, e);
      }
    }));
    return this.asked;
  }
  /** Any take but the one that was heard last: { buffer, gain, from, sec }, or null while there is none. */
  pick(name) {
    const r = this.ready.get(name);
    if (!r) return null;
    const n = r.takes.length;
    let i = Math.floor(Math.random() * (r.last < 0 || n < 2 ? n : n - 1));
    if (n > 1 && r.last >= 0 && i >= r.last) i++;
    r.last = i;
    return { buffer: r.buffer, gain: r.gain, from: r.takes[i][0], sec: r.takes[i][1] };
  }
}
