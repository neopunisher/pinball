// What you hear, checked without a sound card: the voices, what the game asks of them, and the soundtrack, on a pretend audio
// context that writes down which sound would start when. (How loud each voice is, the page checks: selfTest() in audio.js.)
import { AudioEngine, problems } from '../../src/core/audio.js';
import { BAND, Music, compile } from '../../src/core/music.js';
import { FOLLOW, MIXED, Takes, begins, wanted } from '../../src/core/takes.js';
import { bindSfx } from '../../src/core/sfx.js';
import classic from '../../src/skins/classic.js';
import neon from '../../src/skins/neon.js';
import pixel from '../../src/skins/pixel.js';
import space from '../../src/skins/space.js';
import songs from '../machines/songs.mjs';
import { machineFromFiles } from '../../src/machine/machine.js';
import { listMachineIds, readMachineDir } from '../machines-lib.mjs';
import { headlessGame } from '../sim-lib.mjs';
import { starter } from '../starter.mjs';
import { readFile, readdir } from 'node:fs/promises';

// ---- a pretend AudioContext: its clock is set by hand, and like the real one it refuses a number that is none
const number = (...all) => { for (const n of all) if (!Number.isFinite(n)) throw new TypeError(`${n} is no number`); };
class Param {
  constructor(value) { this.value = value; this.log = []; }
  setValueAtTime(v, t) { number(v, t); this.log.push({ v, t }); }
  linearRampToValueAtTime(v, t) { this.setValueAtTime(v, t); }
  exponentialRampToValueAtTime(v, t) { if (v <= 0) throw new RangeError('an exponential ramp cannot reach 0'); this.setValueAtTime(v, t); }
  setTargetAtTime(v, t, k) { number(k); this.setValueAtTime(v, t); }
  cancelScheduledValues() {}
}
const PARAMS = { Gain: 'gain', StereoPanner: 'pan', BiquadFilter: 'frequency Q gain', DynamicsCompressor: 'threshold knee ratio attack release', Delay: 'delayTime', Oscillator: 'frequency detune', BufferSource: 'playbackRate', Convolver: '', WaveShaper: '' };
class Pretend {
  constructor() {
    Object.assign(this, { currentTime: 0, sampleRate: 44100, state: 'running', made: 0, started: [], playing: new Set() });
    for (const [kind, params] of Object.entries(PARAMS)) this['create' + kind] = () => this.node(kind, params.split(' ').filter(Boolean));
  }
  node(kind, params) {
    this.made++;
    const n = { kind, connect: (to) => (n.to = to), disconnect() {}, start: (t, offset, sec) => { number(t, offset ?? 0, sec ?? 0); Object.assign(n, { offset, sec }); n.from = Math.max(t, this.currentTime); this.started.push(n); this.playing.add(n); }, stop: (t) => { number(t); n.until = t; } };
    for (const p of params) n[p] = new Param(0);
    return n;
  }
  createBuffer(channels, length, rate) {
    const d = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / rate, sampleRate: rate, getChannelData: (i) => d[i] };
  }
  suspend() { this.state = 'suspended'; }
  resume() { this.state = 'running'; }
  go(t) {
    this.currentTime = t;
    for (const n of this.playing) if (n.until <= t) { this.playing.delete(n); n.onended?.(); }
  }
}
function engine(sound, ctx = new Pretend()) {
  const e = new AudioEngine(ctx);
  e.setSkin({ sound });
  e.init();
  return e;
}
const semitones = (f) => 69 + 12 * Math.log2(f / 440);
/** The tune of a voice: the loudest tone of every moment, in semitones. */
function tune(e, name, p = {}) {
  const from = e.ctx.started.length;
  e.ctx.go(e.ctx.currentTime + 5);
  e.play(name, p);
  const at = new Map();
  for (const n of e.ctx.started.slice(from)) {
    if (n.kind !== 'Oscillator' || n.frequency.log[0].v < 100) continue;
    const loud = Math.max(...n.to.gain.log.map((x) => x.v));
    const key = n.from.toFixed(4);
    if (!(at.get(key)?.loud >= loud)) at.set(key, { loud, t: n.from, n: semitones(n.frequency.log[0].v) });
  }
  return [...at.values()].sort((a, b) => a.t - b.t).map((x) => x.n);
}
const climbs = (notes) => notes.every((n, i) => !i || n > notes[i - 1] + 0.01);
const list = (xs, most = 6) => (xs.length ? xs.slice(0, most).join('; ') + (xs.length > most ? ` … ${xs.length - most} more` : '') : '');

/** A game on a machine, whose sounds are asked of the real engine. `heard` is what the engine let through. */
async function heardGame(id, sound) {
  const g = await headlessGame(id);
  const e = engine(sound);
  const heard = [];
  const look = e.lookup.bind(e);
  e.lookup = (name) => { const voice = look(name); return voice && ((a, p) => { heard.push({ name, ...p }); voice(a, p); }); };
  bindSfx({ bus: g.bus, audio: e, physics: g.physics, game: g.game, layout: g.layout });
  const tick = (sec, fn) => g.tick(sec, (i) => { e.ctx.go(e.ctx.currentTime + 1 / 60); return fn?.(i); });
  /** What an event sounds like, a good while after everything before it. */
  const on = (event, data = {}) => { e.ctx.go(e.ctx.currentTime + 5); heard.length = 0; g.bus.emit(event, data); return heard.map((h) => h.name); };
  return { ...g, e, heard, tick, on };
}

export default async function sound(check) {
  const sounds = { classic: classic.sound, neon: neon.sound, space: space.sound, pixel: pixel.sound };
  for (const id of await listMachineIds()) {
    const { sound: own } = machineFromFiles(await readMachineDir(id)).skins[0];
    sounds[id] = { ...own, music: songs[id] || own.music };
  }

  // ---- the voices
  {
    const bad = [];
    for (const [id, s] of Object.entries(sounds)) {
      const e = engine({ ...s, music: null });
      const a = e.helpers({});
      const scale = new Set(Array.from({ length: 24 }, (_, i) => Math.round(semitones(a.note(i)) - e.skin.root) % 12));
      if (!climbs(Array.from({ length: 24 }, (_, i) => semitones(a.note(i))))) bad.push(`${id}: the scale falls back`);
      if (!climbs(Array.from({ length: 12 }, (_, i) => semitones(a.chord(i))))) bad.push(`${id}: the chord falls back`);
      for (const name of ['start', 'extraBall', 'combo', 'lock']) if (!climbs(tune(e, name, { n: 4 }))) bad.push(`${id}: ${name} falls back`);
      for (const [name, key] of [['bonusStep', 'i'], ['combo', 'n'], ['rollover', 'chord'], ['shotMade', 'note']]) if (!climbs([2, 3, 4, 5, 6].map((n) => tune(e, name, { [key]: n })[0]))) bad.push(`${id}: ${name} does not climb`);
      for (const name of ['start', 'extraBall', 'jackpot', 'multiball', 'combo', 'lock', 'ballSave', 'shotMade', 'chapterLit', 'modeStart', 'modeComplete', 'modeFail', 'gameOver', 'player', 'bonusStep', 'rollover', 'bell', 'initial']) {
        const off = tune(e, name).filter((n) => Math.abs(n - Math.round(n)) > 0.05 || !scale.has(((Math.round(n) - e.skin.root) % 12 + 12) % 12));
        if (off.length) bad.push(`${id}: ${name} is off by ${off.map((n) => (n - Math.round(n)).toFixed(2))}`);
      }
    }
    check(`sound: on all ${Object.keys(sounds).length} skins the jingles keep to the scale, and what climbs never falls back`, !bad.length, list(bad));
  }
  {
    const e = engine(sounds.classic);
    const n = (name, ...ps) => { e.ctx.go(e.ctx.currentTime + 5); let count = 0; const real = e.helpers; e.helpers = function (p) { count++; return real.call(this, p); }; for (const p of ps) e.play(name, p); e.helpers = real; return count; };
    const got = [n('impact', { speed: 200 }, { speed: 210 }), n('impact', { speed: 30 }, { speed: 260 }), n('flipperUp', { slot: 'left' }, { slot: 'right' }), n('bell', { slot: 0 }, { slot: 2 })];
    check('sound: the same thing twice in a blink is one sound, but a harder hit, another bat or a bigger chime is another', got.join() === '1,2,2,2', got.join());
    e.setMuted(true);
    const before = e.ctx.made;
    e.play('jackpot');
    e.rollUpdate(1, 200);
    e.hum('fire', 1, 'fire');
    check('sound: muted, nothing is made', e.ctx.made === before && !e.rolls.size && !e.hums.size);
    e.setMuted(false);
    const state = [];
    for (const [on, why] of [[true, 'game'], [true, 'hidden'], [false, 'game'], [false, 'hidden']]) { e.setPaused(on, why); state.push(e.ctx.state[0]); }
    check('sound: paused and hidden it stands still, until both are over', state.join('') === 'sssr', state.join(''));
    const nonsense = { root: 'C', bright: NaN, reverb: '1', scale: '__proto__', style: 'disco', bumperPitch: -1, voices: { bell: 'ding' }, loud: 1, music: 7 };
    const faults = [];
    const { error } = console;
    console.error = (...a) => faults.push(a.join(' '));
    try { const odd = engine(nonsense); for (const name of odd.names()) { odd.ctx.go(odd.ctx.currentTime + 5); odd.play(name); } } catch (x) { faults.push(x.message); }
    console.error = error;
    const told = Object.keys(nonsense).filter((k) => k !== 'voices' && !problems(nonsense).some((p) => p.includes(`"${k}"`) || p.includes(`.${k}"`)));
    check('sound: a skin with nonsense in it still sounds, and its author hears what is wrong', !faults.length && !told.length, list([...faults, ...told.map((k) => `nothing said about ${k}`)]));
  }

  // ---- the recordings
  {
    const at = (path) => new URL(`../../${path}`, import.meta.url);
    const [book, list] = await Promise.all(['src/sounds/takes.json', 'tools/sounds.json'].map(async (f) => JSON.parse(await readFile(at(f), 'utf8'))));
    const files = (await readdir(at('src/sounds'))).filter((f) => f.endsWith('.mp3')).map((f) => f.replace('.mp3', ''));
    const voices = new AudioEngine().voices;
    // every file a voice can ask for, whatever happens
    const asks = new Set([...MIXED, ...Object.entries(FOLLOW).flatMap(([name, how]) => [{}, { at: 'up' }, { at: 'rest' }, { phase: 'out' }, { phase: 'light' }].map(how).filter(Boolean).map((h) => h.take || name))]);
    const wrong = [
      ...files.filter((f) => !book[f]).map((f) => `${f}.mp3 is in no book`), ...Object.keys(book).filter((f) => !files.includes(f)).map((f) => `${f}: no such file`),
      ...Object.keys(book).filter((f) => !list[f]).map((f) => `${f}: nobody knows how it was made`), ...Object.keys(book).filter((f) => !asks.has(f)).map((f) => `${f}: no voice plays it`),
      ...[...asks].filter((f) => !book[f]).map((f) => `${f}: asked for, but there is none`), ...Object.keys(FOLLOW).filter((v) => !voices.has(v)).map((v) => `${v}: no such voice`),
      ...Object.entries(book).flatMap(([f, b]) => (b.takes.length >= 3 && b.gain > 0.01 && b.gain < 20 && b.takes.every(([from, sec], i) => sec > 0.01 && from >= (i ? b.takes[i - 1][0] + b.takes[i - 1][1] + 0.09 : 0.09)) ? [] : [`${f}: takes too few, too short or on top of each other`])),
    ];
    const count = Object.values(book).reduce((n, b) => n + b.takes.length, 0);
    check('recordings: every file is played by a voice, every voice has its files, and there are at least three takes of each', !wrong.length, wrong.length ? (wrong.slice(0, 6).join('; ') + (wrong.length > 6 ? ` … ${wrong.length - 6} more` : '')) : `${files.length} sounds, ${count} takes`);

    /** An engine whose recordings are there, though nothing is in them. */
    const recorded = async (sound = sounds.classic, broken = []) => {
      const e = new AudioEngine(new Pretend());
      e.setSkin({ sound });
      e.takes = new Takes(Object.fromEntries(Object.entries(book).map(([f, b]) => [f, { ...b, url: f }])));
      const { warn } = console;
      e.ctx.decodeAudioData = async (f) => { if (broken.includes(f)) throw new Error('broken'); const end = book[f].takes.at(-1); const b = e.ctx.createBuffer(1, Math.ceil(8000 * (end[0] + end[1] + 0.2)), 8000); b.getChannelData(0)[Math.round(8000 * (book[f].first + 0.03))] = 1; b.name = f; return b; };
      console.warn = () => {};
      await e.takes.load(e.ctx, async (url) => url);
      console.warn = warn;
      e.init();
      return e;
    };
    const e = await recorded();
    const hear = (g, name, p = {}) => { g.ctx.go(g.ctx.currentTime + 5); const from = g.ctx.started.length; g.play(name, p); return g.ctx.started.slice(from); };
    const rec = (g, name, p) => hear(g, name, p).find((n) => n.buffer?.name);
    const loud = (n) => (n.to.kind === 'Gain' ? n.to : n.to.to).gain.value;

    const silent = Object.keys(FOLLOW).filter((v) => { const n = rec(e, v, { at: 'rest' }); return !n || !(loud(n) > 0) || !(n.playbackRate.value > 0.3); });
    check('recordings: once they are there, they are what is heard', !silent.length, silent.join());
    const order = Array.from({ length: 200 }, () => rec(e, 'flipperUp').offset.toFixed(3));
    check('recordings: never the same take twice running, and all of them come up', order.every((o, i) => !i || o !== order[i - 1]) && new Set(order).size === book.flipperUp.takes.length, `${new Set(order).size} takes in 200 flips`);
    const late = rec(e, 'knocker').offset - 0.03;
    check('recordings: a decoder that starts an mp3 late is found out', book.knocker.takes.some(([from]) => Math.abs(from - late) < 0.002), `${late.toFixed(3)}`);
    const hit = (speed, p) => rec(e, 'impact', { mat: 'wood', speed, ...p });
    const [soft, hard] = [hit(60), hit(300)];
    check('recordings: a hard hit is louder and brighter than a soft one, and a big or slow ball deeper', loud(hard) > 2 * loud(soft) && soft.to.kind === 'BiquadFilter' && hard.to.kind === 'Gain' && Math.max(...Array.from({ length: 9 }, () => hit(300, { big: 2 }).playbackRate.value)) < Math.min(...Array.from({ length: 9 }, () => hit(300).playbackRate.value)), `${loud(soft).toFixed(2)} and ${loud(hard).toFixed(2)}`);
    const mats = ['wood', 'metal', 'rubber', 'plastic', 'glass', undefined, 'jelly'].map((mat) => rec(e, 'impact', { mat, speed: 200 }).buffer.name.slice(6)).join();
    check('recordings: every material sounds like itself, and one nobody knows like wood', mats === 'Wood,Metal,Rubber,Plastic,Glass,Wood,Wood', mats);

    const poor = await recorded(sounds.classic, ['sling']);
    const own = await recorded({ ...sounds.classic, voices: { sling: (a) => a.tone({}) } });
    own.samples.set('eject', { buffer: { name: 'its own', duration: 0.2 }, gain: 1 });
    e.setRecorded(false);
    const synth = !rec(e, 'sling') && hear(e, 'sling').length > 3;
    e.setRecorded(true);
    check('recordings: one that is broken, or switched off, is synthesised, and what a machine brings along goes first', !rec(poor, 'sling') && hear(poor, 'sling').length > 3 && !!rec(poor, 'bumper') && synth && !rec(own, 'sling') && rec(own, 'eject').buffer.name === 'its own');
    const skipped = (layout) => files.filter((f) => !wanted(layout)(f));
    const bare = skipped({});
    check('recordings: a table fetches only what it can play', bare.includes('cannonFire') && bare.includes('fireOut') && !bare.some((f) => MIXED.includes(f) || /^flipper|^plunger/.test(f)) && !skipped({ cannons: [{}] }).includes('cannonFire'), `without parts of its own: ${files.length - bare.length} of ${files.length}`);
    check('recordings: silence has no beginning', begins(new Float32Array(100), 100) === 0);
  }

  // ---- what the game asks for
  {
    const g = await heardGame('classic', sounds.classic);
    const events = [['extra'], ['replay'], ['match', { n: 30, won: [] }], ['search', { tries: 1 }], ['player', { player: 1 }], ['player:joined', { players: 2 }], ['combo', { n: 3 }], ['gate', { id: 'g', open: true, x: 50 }], ['gate', { id: 'g', open: false, x: 50 }], ['bonus', { left: 100 }], ['ball:ready'], ['drain', { x: 26 }], ['ball:end'], ['plunger', { phase: 'fire', power: 0.7 }], ['plunger', { phase: 'stop', power: 0.7 }], ['flipper', { id: 'left', dir: 'up' }], ['flipper:stop', { id: 'left', at: 'up' }], ['flipper:stop', { id: 'left', at: 'rest' }], ['nudge'], ['tilt:warning'], ['tilt'], ['entry:start'], ['entry', { dir: 1 }], ['game:start'], ['score', { points: 500 }],
      ['gravity', { pull: -1, turn: 0, weight: 1 }], ['gravity', { pull: 1, turn: 0, weight: 1 }], ['pace', { pace: 0.4 }], ['pace', { pace: 1.5 }], ['quake', { power: 1, sec: 1 }], ['smoke', { amount: 1 }], ['ball:change', { size: 1.6, of: 'steel', was: 'steel', x: 20 }]];
    const silent = events.filter(([name, data]) => { const from = g.e.ctx.started.length; const names = g.on(name, data); g.tick(0.1); return !names.length && g.e.ctx.started.length === from; });
    check(`sound: ${events.length} things a game can announce are heard`, !silent.length, `silent: ${silent.map((s) => JSON.stringify(s))}`);
    {
      // balls of other stuff, and slow motion: from the event on the table to what the engine is asked
      const { matter } = g.physics.cfg;
      const said = Object.keys(matter).map((of) => {
        const ball = { id: 7, x: 20, y: 50, r: 2 * g.physics.r, odd: of !== 'steel', of };
        g.on('impact', { ball, kind: 'post', mat: 'wood', speed: 200, x: 20 });
        g.e.ctx.go(g.e.ctx.currentTime + 1);
        const from = g.e.ctx.started.length;
        g.e.play('impact', { mat: 'wood', speed: 200, of });
        return { of, heard: g.heard[0].of, big: g.heard[0].big, sound: g.e.ctx.started.slice(from).map((n) => (n.frequency ? `${n.to.gain.log[1].v.toFixed(2)}` : n.to.kind)).join() };
      });
      const others = said.slice(1);
      check(`sound: a ball of ${others.map((s) => s.of).join(', ')} sounds like one, and a big one deeper`, new Set(said.map((s) => s.sound)).size === said.length && others.every((s) => s.heard === s.of && s.big === 2), list(said.map((s) => `${s.of}: ${s.heard} ${s.big} ${s.sound}`)));
      g.physics.slow(0.4, 1);
      g.tick(0.5);
      g.on('sling', { id: 's', def: {}, x: 20 });
      const { slow } = g.heard[0];
      g.tick(3);
      g.on('sling', { id: 's', def: {}, x: 20 });
      check('sound: in slow motion the table sounds slow as well, and afterwards no longer', slow < 0.5 && g.heard[0].slow === undefined, `${slow?.toFixed(2)}, then ${g.heard[0].slow}`);
    }
    const both = [g.on('extra'), g.on('replay')].map((names) => names[0]).join();
    check('sound: an extra ball and a free game knock on the wood', both === 'knocker,knocker', both);
    g.game.state.mode = 'over';
    const ticks = (won) => { g.on('match', { n: 40, won }); const at = []; let t = 0; g.tick(3, () => { t += 1 / 60; for (const h of g.heard.splice(0)) at.push({ name: h.name, t }); }); return at; };
    const won = ticks([0]);
    const gaps = won.filter((x) => x.name === 'matchTick').map((x, i, all) => (i ? x.t - all[i - 1].t : 0)).slice(1);
    check('sound: the match ticks ever slower, and only a good one ends with a knock', gaps.length > 8 && gaps.at(-1) > 4 * gaps[0] && won.at(-1).name === 'knocker' && !ticks([]).some((x) => x.name === 'knocker'), `${gaps.length + 1} ticks, ${won.at(-1).name} after ${won.at(-1).t.toFixed(1)} s`);
    const steps = [300, 200, 100, 0].flatMap((left) => { g.on('bonus', { left }); return g.heard.filter((h) => h.name === 'bonusStep').map((h) => h.i + (h.last ? '!' : '')); });
    check('sound: every step of the bonus count is one higher', steps.join() === '0,1,2,3!', steps.join());
  }
  for (const id of Object.keys(sounds).filter((id) => !['neon', 'space', 'pixel'].includes(id))) {
    const g = await heardGame(id, sounds[id]);
    const { physics } = g;
    const side = (x) => Math.max(-1, Math.min(1, (x / g.layout.width - 0.5) * 1.6));
    const wrong = [];
    const from = (what, name, x, act) => { g.e.ctx.go(g.e.ctx.currentTime + 5); g.heard.length = 0; act(); const h = g.heard.find((q) => q.name === name); if (!h || Math.abs((h.pan || 0) - side(x)) > 0.06) wrong.push(`${what} at ${x.toFixed(0)} cm: ${h ? `from ${(h.pan || 0).toFixed(2)} instead of ${side(x).toFixed(2)}` : 'silent'}`); };
    for (const f of physics.flippers) from(f.def.id, 'flipperUp', f.def.x, () => physics.emit('flipper', { id: f.def.id, def: f.def, dir: 'up' }));
    for (const d of physics.drops) from(d.def.id, 'dropHit', (d.def.a[0] + d.def.b[0]) / 2, () => physics.emit('drop', { id: d.def.id, def: d.def, bank: d.def.bank, x: (d.def.a[0] + d.def.b[0]) / 2, y: d.def.a[1], speed: 100 }));
    for (const bank of new Set(physics.drops.map((d) => d.def.bank))) { const xs = physics.drops.filter((d) => d.def.bank === bank).flatMap((d) => [d.def.a[0], d.def.b[0]]); from(`bank ${bank}`, 'dropReset', xs.reduce((a, b) => a + b) / xs.length, () => physics.emit('drops:reset', { bank })); }
    for (const s of physics.spinners) from(s.def.id, 'spinner', s.def.x, () => physics.emit('spinner', { id: s.def.id, def: s.def, omega: 20, spinner: s, x: s.def.x, y: s.def.y }));
    for (const k of physics.kickers) if (k.def.kind !== 'hole') from(k.def.id, 'kicker', k.def.x, () => physics.emit('kicker', { id: k.def.id, def: k.def, kicker: k, ball: { x: k.def.x, y: k.def.y }, x: k.def.x, y: k.def.y }));
    const lanes = g.game.topLanes.map((r) => { g.e.ctx.go(g.e.ctx.currentTime + 5); g.heard.length = 0; physics.emit('rollover', { id: r.id, def: r, x: r.x, y: r.y }); return g.heard.find((h) => h.name === 'rollover')?.chord; });
    if (!climbs(lanes)) wrong.push(`the top lanes sound ${lanes}`);
    check(`sound: [${id}] every bat, target, spinner and saucer is heard where it is, and the top lanes climb`, !wrong.length, list(wrong));
    // bats held up, coils on, motors running, and then the game is over: only what burns or blows may go on and on
    physics.flippersEnabled = true;
    for (const f of physics.flippers) physics.setFlipper(f.def.id, true);
    for (const m of physics.magnets) m.on = true;
    const drones = new Set();
    const listen = () => { for (const hum of g.e.hums.keys()) { const it = [...physics.parts.values()].find((q) => q.def.id === hum); if (!String(hum).startsWith('flame ') && it?.el.list !== 'fires' && it?.el.list !== 'lurkers' && it?.cfg.kind !== 'wind') drones.add(hum); } };
    g.tick(3, listen);
    g.game.state.mode = 'over';
    g.tick(1, listen);
    check(`sound: [${id}] no coil or motor drones on, in a game or after it`, !drones.size, list([...drones]));
    if (!g.voices.size) continue;
    const broken = [...g.voices].flatMap(([name, voice]) => { try { voice(g.e.helpers({}), {}); return []; } catch (x) { return [`${name}: ${x.message}`]; } });
    check(`sound: [${id}] the machine's own voices can be played`, !broken.length, broken.length ? list(broken) : [...g.voices.keys()].join(', '));
  }
  {
    const g = await heardGame('classic', sounds.classic);
    g.game.start();
    g.tick(0.5);
    g.game.state.mode = 'play';
    g.game.state.launched = true;
    for (const b of [...g.physics.balls]) g.physics.removeBall(b);
    const lose = (others) => { for (const b of [...g.physics.balls]) g.physics.removeBall(b); for (let i = 0; i < others; i++) g.physics.spawnBall(20 + i * 6, 70, 0, 0); g.physics.spawnBall(26, 1.5, 0, -50); g.heard.length = 0; g.tick(0.4); return g.heard.map((h) => h.name).filter((n) => /trough|drain|serve/.test(n)).join('+'); };
    const one = lose(1);
    g.game.state.saveUntil = g.game.t + 5;
    const saved = lose(0);
    g.tick(3); // it is served again
    g.game.state.saveUntil = 0;
    g.game.state.mode = 'play';
    g.game.state.launched = true;
    const last = lose(0);
    check('sound: only the last ball groans when it is lost, not a saved one or one of several', one === 'trough' && /^trough/.test(saved) && !/drain/.test(saved) && /drain/.test(last), `one of two: ${one}, saved: ${saved}, last: ${last}`);
  }
  {
    const g = await heardGame('classic', sounds.classic);
    g.game.start();
    g.tick(1);
    const { def } = g.physics.bumpers[0];
    g.on('bumper', { id: def.id, def, x: def.x, y: def.y });
    const from = g.physics.time - 0.2;
    g.tick(1);
    g.on('replay:start');
    g.bus.emit('drain', { x: 26 });
    const early = g.heard.length;
    const film = [];
    let rolled = 0;
    for (let i = 0; i <= 121; i++) {
      const t = from + i / 100;
      g.heard.length = 0;
      g.e.ctx.go(g.e.ctx.currentTime + 1 / 40);
      g.bus.emit('replay:frame', { t, speed: 0.4, balls: [{ id: 1, x: 20, y: 40, ux: 0, uy: -120 }] });
      film.push(...g.heard.map((h) => ({ name: h.name, slow: h.slow, at: (i / 100).toFixed(1) })));
      rolled = Math.max(rolled, g.e.rolls.size);
    }
    g.bus.emit('replay:end');
    const said = film.filter((h) => /bumper|trough/.test(h.name)).map((h) => `${h.name} ${h.slow} at ${h.at}`).join(', ');
    check('sound: a replay sounds as slow as it looks, and the lost ball falls at its end', !early && said === 'bumper 0.4 at 0.2, trough 0.4 at 1.2' && rolled === 1 && !g.e.rolls.size, said);
  }

  // ---- the songs
  const recordings = new Map();
  // and the song that `npm run new` hands out: a new machine has to pass with it as it comes
  const fresh = JSON.parse(starter('starter', 'Starter', 'Ann Example').get('skin.json')).sound;
  const withSong = [...Object.entries(sounds), ['a new machine', fresh]].filter(([, s]) => s.music);
  for (const [id, s] of withSong) {
    const wrong = problems(s);
    const song = compile(s.music, s);
    for (const scene of ['wait', 'play', 'chapter', 'multi', 'over']) if (!s.music.play?.[scene]) wrong.push(`nothing to play for "${scene}"`);
    const main = new Set(song.play.play);
    if ([...main].filter((n) => song.parts.get(n).length >= 8 * song.beats).length < 2) wrong.push('the main part has less than two sections of 8 bars');
    const firsts = [...song.parts.values()].flatMap((p) => p.on.flatMap((on, i) => (i % song.beats ? [] : on.filter((e) => e.line === 'lead' && e.at < 0.01).map((e) => p.chords[i].notes.some((n) => (n + p.chords[i].root + s.root - e.note) % 12 === 0)))));
    const fits = firsts.filter(Boolean).length / firsts.length;
    if (fits < 0.7) wrong.push(`only ${(fits * 100).toFixed(0)}% of its bars begin with a note of their chord`);
    const beats = song.play.play.reduce((n, name) => n + song.parts.get(name).length, 0);
    const sung = song.play.play.reduce((n, name) => n + song.parts.get(name).on.flat().filter((e) => e.line === 'lead').reduce((m, e) => m + e.len, 0), 0);
    if (sung > 0.95 * beats) wrong.push('its melody never rests');
    check(`music: [${id}] a whole song without mistakes`, !wrong.length, wrong.length ? list(wrong) : `${song.parts.size} parts, ${Math.round((beats * 60) / song.bpm)} s before it repeats, ${(fits * 100).toFixed(0)}% of the bars begin in their chord`);
  }

  // ---- the sequencer
  /** Play scenes, [[seconds, scene], …]; between() is the time from one look at the clock to the next. */
  function perform(s, scenes, { between = () => 0.06, before = () => {} } = {}) {
    const e = new AudioEngine(new Pretend());
    e.music.made = new Map(recordings);
    e.setSkin({ sound: s });
    e.init();
    const m = e.music;
    let now = null;
    m.look = () => now;
    m.prepare(1e4);
    for (const [key, r] of m.made) recordings.set(key, r);
    const parts = [];
    const begin = m.begin.bind(m);
    m.begin = (scene) => { begin(scene); parts.push({ scene, at: m.at, beat: 60 / m.song.bpm }); };
    before(e);
    const from = e.ctx.started.length;
    let most = 0;
    let t = 0;
    for (const [sec, scene] of scenes) {
      now = scene;
      for (const end = t + sec; t < end; t += between(t)) { e.ctx.go(t); m.tick(); most = Math.max(most, m.living.length); }
    }
    e.ctx.go(t);
    return { e, m, parts, most, times: e.ctx.started.slice(from).map((n) => ({ at: n.from, buffer: n.buffer, planned: n.from > n.until })).filter((n) => !n.planned) };
  }
  const key = (n) => `${n.at.toFixed(4)}`;
  const { 'beacon-point': beacon = neon.sound } = sounds;
  {
    const even = perform(beacon, [[30, 'play']]);
    let i = 0;
    const late = perform(beacon, [[30, 'play']], { between: () => [0.02, 0.21, 0.07, 0.19, 0.11][i++ % 5] });
    const same = even.times.filter((n) => n.at < 28).map(key).join() === late.times.filter((n) => n.at < 28).map(key).join();
    check('music: a late look at the clock is not heard', same && even.times.length > 100, `${even.times.length} notes in 30 s`);
    const hang = perform(beacon, [[30, 'play']], { between: (t) => (t > 10 && t < 10.1 ? 1.3 : 0.06) });
    const times = new Set(even.times.map(key));
    const behind = hang.times.filter((n) => !times.has(key(n)));
    check('music: after a second without a look it goes on where it would have been', !behind.length && hang.times.length < even.times.length, `${even.times.length - hang.times.length} notes left out, ${behind.length} played late`);
  }
  {
    const [even, slow] = [1, 0.5].map((pace) => perform(beacon, [[12 / pace, 'play']], { before: (e) => { e.music.pace = pace; } }).times.map((n) => n.at).sort((a, b) => a - b));
    const off = even.slice(0, 80).map((t, i) => Math.abs((slow[i] - slow[0]) - 2 * (t - even[0])));
    check('music: it plays half as fast while time on the table runs half as fast', Math.max(...off) < 1e-6, `80 notes in ${(even[79] - even[0]).toFixed(1)} s, or in ${(slow[79] - slow[0]).toFixed(1)} s`);

    let look;
    const game = { state: { mode: 'play' }, left: 1, story: null };
    const band = { watch: (fn) => { look = fn; }, want: Music.prototype.want, has: (scene) => ['play', 'chapter', 'multi'].includes(scene) };
    bindSfx({ bus: { on() {} }, game, audio: { music: band }, physics: { plunger: { x0: 52, x1: 56 }, flippers: [] }, layout: { width: 56 } });
    const heard = ['multi', 'over', 'disco', null].map((wish) => { band.want(wish); return look(); });
    band.want('multi');
    game.story = { timeLeft: 5 };
    heard.push(look());
    game.state.mode = 'over';
    heard.push(look());
    check('music: a plugin can choose the scene while a ball is played, but none that is not there', heard.map(String).join() === 'multi,play,play,play,hurry,null', heard.map(String).join(', '));
  }
  for (const [id, s] of withSong) {
    const song = compile(s.music, s);
    const bar = (song.beats * 60) / song.bpm;
    const p = perform(s, [[7.3, 'wait'], [2 * bar + 9.1, 'play'], [11.7, 'chapter'], [2 * bar + 6.3, 'multi'], [3, null], [1, 'over'], [20, null]]);
    const wrong = [];
    const changes = p.parts.filter((x, i, all) => i && x.scene !== all[i - 1].scene);
    const asked = [7.3, 2 * bar + 16.4, 2 * bar + 28.1];
    changes.slice(0, 3).forEach((c, i) => { const off = (2 * (c.at - p.parts[0].at)) / bar; if (Math.abs(off - Math.round(off)) > 0.001) wrong.push(`${c.scene} begins ${(off / 2).toFixed(2)} bars after the start`); if (c.at < asked[i] || c.at - asked[i] > 1.6 * bar + 0.3) wrong.push(`${c.scene} is asked for at ${asked[i].toFixed(1)} and begins at ${c.at.toFixed(1)}`); });
    if (p.parts.at(-1).scene !== 'over') wrong.push('no ending');
    if (p.parts.filter((x) => x.scene === 'over').length !== s.music.play.over.trim().split(/\s+/).length + 1) wrong.push('the ending does not play once');
    if (p.m.part || p.m.living.length || p.e.ctx.playing.size) wrong.push(`${p.e.ctx.playing.size} notes go on after the end`);
    const busy = perform(s, [[60, 'multi']]);
    if (Math.max(p.most, busy.most) >= 48) wrong.push(`too many notes at once: ${busy.most}`);
    check(`music: [${id}] follows the game from bar to bar or half a bar on, and ends`, !wrong.length, wrong.length ? list(wrong) : `at most ${Math.max(p.most, busy.most)} notes at once, ${(busy.times.length / 60).toFixed(0)} a second`);
  }
  {
    const waltz = { root: 60, scale: 'major', music: { bpm: 150, beats: 3, band: beacon.music.band, parts: { a: { chords: 'I | V7 | I | V7', lead: '1 3 5 | 2 4 5 | 1 3 5 | 2 . .' }, b: { chords: 'IV | I | V7 | I', lead: '4 6 8 | 3 5 8 | 2 5 7 | 1 . .' } }, play: { play: 'a', chapter: 'b' } } };
    const bar = 1.2;
    const off = Array.from({ length: 12 }, (_, i) => {
      const { parts } = perform(waltz, [[4 * bar + (i * bar) / 12, 'play'], [3 * bar, 'chapter']]);
      return (parts.find((x) => x.scene === 'chapter').at - parts[0].at) / bar;
    });
    check('music: a waltz never stumbles: something new begins on the first of three beats, whenever it is asked for', off.every((x) => Math.abs(x - Math.round(x)) < 0.001), off.map((x) => x.toFixed(2)).join(' '));
  }
  {
    const silent = { muted: (e) => { e.muted = true; }, paused: (e) => e.setPaused(true), 'at volume 0': (e) => e.setMusic(0) };
    const loud = Object.entries(silent).filter(([, before]) => perform(beacon, [[5, 'play']], { before }).times.length);
    check('music: nothing is planned while it is muted, paused or at volume 0', !loud.length, loud.map(([name]) => name).join());
    const { m, e } = perform(beacon, [[5, 'play']]);
    const { low } = m;
    low.gain.log = [];
    const t = e.ctx.currentTime;
    e.play('jackpot');
    const quiet = low.gain.log.map((x) => `${x.v} at ${(x.t - t).toFixed(1)}`);
    check('music: it steps back under a fanfare, and comes back', low.gain.log.length === 2 && low.gain.log[0].v < 0.5 && low.gain.log[1].v === 1 && low.gain.log[1].t > t + 0.5, quiet.join(', '));
    low.gain.log = [];
    e.ctx.go(t + 5);
    e.play('flipperUp');
    e.play('impact', { speed: 200 });
    check('music: but not for every bump', !low.gain.log.length);
  }
  {
    // packages come from strangers: whatever they write, a game goes on, and problems() tells the author
    const verse = { chords: 'I | V', lead: '1 2 3 4', drums: { kick: 'x' } };
    const good = { bpm: 200, band: {}, parts: { verse }, play: { play: 'verse' } };
    const bad = {
      'a number': 5, 'a list': [1], 'nothing in it': {}, 'no parts': { play: { play: 'verse' } }, 'parts as text': { ...good, parts: 'verse' }, 'a missing part': { ...good, play: { play: 'chorus' } }, 'a scene nobody knows': { ...good, play: { play: 'verse', dance: 'verse' } },
      'bpm as text': { ...good, bpm: '120' }, 'bpm 0': { ...good, bpm: 0 }, 'endless bars': { ...good, beats: Infinity }, 'swing out of range': { ...good, swing: 40 }, 'echo NaN': { ...good, echo: NaN }, 'gain as a list': { ...good, gain: [2] },
      'a word nobody knows': { ...good, tempo: 120 }, 'a line of a part nobody knows': { ...good, parts: { verse: { ...verse, melody: '1' } } }, 'more bars than its chords': { ...good, parts: { verse: { ...verse, lead: '1 | 2 | 3' } } }, 'parts in a list': { ...good, play: { play: ['verse'] } },
      'an instrument nobody plays': { ...good, band: { lead: 'kazoo' } }, 'an instrument from Object': { ...good, band: { lead: 'constructor', drums: 'toString' } }, 'a volume of NaN': { ...good, band: { lead: ['harp', NaN] } }, 'a line nobody has': { ...good, band: { tuba: 'horn' } },
      'chords as numbers': { ...good, parts: { verse: { chords: 1645 } } }, 'a chord that is none': { ...good, parts: { verse: { chords: 'I | H7' } } }, 'no chords': { ...good, parts: { verse: { lead: '1' } } }, 'an empty bar': { ...good, parts: { verse: { ...verse, lead: '1 | | 3' } } },
      'letters for notes': { ...good, parts: { verse: { ...verse, lead: 'c d e f' } } }, 'too high a note': { ...good, parts: { verse: { ...verse, lead: "9''''" } } }, 'a drum nobody has': { ...good, parts: { verse: { ...verse, drums: { gong: 'x' } } } }, 'drums as text': { ...good, parts: { verse: { ...verse, drums: { kick: 7 } } } },
      'a thousand signs in a bar': { ...good, parts: { verse: { ...verse, lead: '1 '.repeat(1000) } } }, 'a fill with a mistake': { ...good, fill: { snare: 'x x x y' } },
    };
    const threw = [];
    const passed = [];
    for (const [what, music] of Object.entries(bad)) {
      const told = problems({ music });
      if (!told.length || !told.every((p) => /^(\w+ )?"[^"]+"/.test(p))) passed.push(`${what}: ${told}`); // it begins with the place, for the line number
      try { perform({ music }, [[4, 'play'], [1, 'hurry'], [1, null]]); } catch (e) { threw.push(`${what}: ${e.message}`); }
    }
    check(`music: ${Object.keys(bad).length} kinds of mistake in a song stop no game`, !threw.length, list(threw));
    check('music: and its author hears about each of them', !passed.length && !problems({ music: good }).length, list([...passed, ...problems({ music: good })]));
    const wide = { ...good, parts: { verse: { chords: 'I | V', lead: "9'' 1,, #9'' b1,,", arp: "9'' 1,,", bass: "9'' 1,, b1,,", pad: 'x' } } };
    const odd = Object.keys(BAND).filter((name) => { try { perform({ root: 95, music: { ...wide, band: { lead: name, second: name, arp: name, bass: name, pad: name } } }, [[1.5, 'play']]); return false; } catch { return true; } });
    check('music: every instrument plays from the lowest to the highest note that can be written', !odd.length, odd.join());
  }
}
