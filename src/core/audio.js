// Pinball audio that follows the physics: impact speed → loudness and brightness, ball speed → rolling rumble, flipper swing
// → solenoid thunk. Voices are plain functions
//   (a, p) => void
// that receive a helper object `a` (tone / noise / coil / bell / note / chord / step / take) and a params object.
// All of them are synthesised. For what is mechanical there are recordings as well, several takes of each (see takes.js),
// and those are heard instead as soon as they are there.
// Skins and plugins can override or add voices with define(). The soundtrack is played by music.js.
import { pow } from './sums.js'; // sums that come out the same everywhere (the build would turn Math.pow into **, each browser's own)
import { ELEMENTS } from './elements/index.js';
import { FOLLOW, Takes } from './takes.js';
import { Music, SCALES, midi, problems as wrongNotes } from './music.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const LOUD = 1.7; // how hard the mix is driven into the compressor at full volume

// What a skin says about its sound, besides `music`: the kind of machine, its key, and [lowest, highest, usual] numbers.
const STYLES = ['em', 'synth', 'chip']; // bells and coils, a synthesizer, a games console
const KNOBS = { root: [24, 96, 60], bright: [0, 3, 1], reverb: [0, 1, 0.18], bumperPitch: [0.25, 4, 1] };
/** What is wrong with the `sound` of a skin, in words for its author. In a game, what is wrong is as usual. */
export function problems(sound) {
  const out = Object.keys(sound).filter((k) => !['style', 'scale', 'voices', 'music', ...Object.keys(KNOBS)].includes(k)).map((k) => `sound ${JSON.stringify(k)}: means nothing here. There are: style, scale, ${Object.keys(KNOBS).join(', ')}, music`);
  for (const [k, of] of [['style', STYLES], ['scale', Object.keys(SCALES)]]) if (sound[k] !== undefined && !of.includes(sound[k])) out.push(`sound "${k}": is ${JSON.stringify(sound[k])}. There are: ${of.join(', ')}`);
  for (const [k, [lo, hi]] of Object.entries(KNOBS)) if (sound[k] !== undefined && !(Number.isFinite(sound[k]) && sound[k] >= lo && sound[k] <= hi)) out.push(`sound "${k}": has to be a number from ${lo} to ${hi}`);
  return sound.music === undefined ? out : [...out, ...wrongNotes(sound.music, sound)];
}

// The music steps back while one of these has something to say, and for a machine's own voices.
const FANFARES = new Set(['start', 'modeStart', 'modeComplete', 'modeFail', 'jackpot', 'extraBall', 'multiball', 'knocker', 'gameOver', 'galleryClear', 'reelsReach', 'reelsWin', 'raceWin', 'chimeTune']);

// What a ball rolls on. Its chain: a loop that runs as fast as the ball → a low-pass [Hz, more per cm/s, level] and bands
// [Hz, more per cm/s, Q, level] → the place on the table, and as much of the cabinet as `body` says.
const SURFACES = {
  wood: { loop: 'grain', at: 90, low: [150, 1.1, 0.5], bands: [[800, 3.5, 1, 0.24]], body: 0.5 },
  ramp: { loop: 'grain', at: 90, low: [160, 1.4, 0.2], bands: [[1500, 3, 1.2, 0.24]], body: 0 }, // hollow plastic
  wire: { loop: 'ties', at: 100, low: [200, 0, 0.15], bands: [[1450, 0, 14, 1.8], [2380, 0, 18, 1.5], [3900, 0, 20, 1.1]], body: 0 }, // two rails that ring, tick by tick over the cross-ties
  tunnel: { loop: 'grain', at: 90, low: [220, 0.5, 0.65], bands: [[480, 1, 1.5, 0.35]], body: 0.8 }, // under the floor
};

// What else than steel a ball can be made of (`matter` in physics-config.js). roll: how loud it rolls, pitch: how high it sounds,
// knock: how much is left of the crack of steel. add: what is heard on top of it, for a hit as hard as `v`, 0 to 1.
const MATTER = {
  steel: { roll: 1, pitch: 1, knock: 1 },
  star: { roll: 1.6, pitch: 0.55, knock: 1.1, add: (a, v) => { a.tone({ f: 74, f2: 40, dur: 0.4, gain: 0.24 * v, body: 0.6 }); a.tone({ type: 'triangle', f: 270, f2: 150, dur: 0.3, gain: 0.45 * v, body: 0.8 }); } },
  gold: { roll: 1.1, pitch: 0.8, knock: 0.8, add: (a, v) => a.ring({ f: 740, gain: 0.12 * v, dur: 0.55 }) },
  rubber: { roll: 0.4, pitch: 0.7, knock: 0.35, add: (a, v) => a.tone({ type: 'triangle', f: 230, f2: 350, dur: 0.11, gain: 0.45 * v }) },
  glass: { roll: 0.8, pitch: 1.35, knock: 0.6, add: (a, v) => a.bell({ f: 2900, gain: 0.16 * v, dur: 0.35, ratios: [1, 1.62, 2.41] }) },
  ice: { roll: 0.5, pitch: 1.6, knock: 0.4, add: (a, v) => { a.noise({ f: 4800, q: 3, dur: 0.02, gain: 0.6 * v }); a.tone({ f: 2500, f2: 2200, dur: 0.06, gain: 0.2 * v }); } },
  bubble: { roll: 0.08, pitch: 1.5, knock: 0.08, add: (a) => a.tone({ f: 420, f2: 980, dur: 0.08, a: 0.01, gain: 0.22 }) },
  molten: { roll: 0.7, pitch: 0.6, knock: 0.4, add: (a, v) => { a.tone({ type: 'triangle', f: 180, f2: 110, dur: 0.12, gain: 0.4 * v }); a.noise({ f: 4200, f2: 1700, q: 0.7, dur: 0.3, gain: 0.2 * v }); } },
  mercury: { roll: 0.55, pitch: 1.2, knock: 0.45, add: (a, v) => a.tone({ type: 'sine', f: 560, f2: 880, dur: 0.07, a: 0.004, gain: 0.3 * v }) },
};
const matterOf = (of) => (Object.hasOwn(MATTER, of) ? MATTER[of] : MATTER.steel);

export class AudioEngine {
  constructor(ctx = null) {
    this.ctx = ctx;
    this.volume = 0.8;
    this.musicVolume = 0.5; // of the full volume
    this.muted = false;
    this.paused = new Set(); // why nothing moves on right now: 'game', 'hidden', 'muted'
    this.voices = new Map();
    this.skinVoices = new Map();
    this.pluginVoices = new Map();
    this.rolls = new Map();
    this.hums = new Map();
    this.samples = new Map(); // voice name → { bytes, buffer, gain } (machine packages can ship recordings)
    this.takes = new Takes(); // the engine's own recordings
    this.recorded = true; // are they heard, or the synthesiser alone?
    this.last = new Map();
    this.active = 0;
    this.ready = false;
    this.music = new Music(this);
    this.setSkin(null);
    this.defineBuiltins();
  }

  // ---- lifecycle ----------------------------------------------------------
  init() {
    if (this.ready) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      // the game stands still while its page is hidden, because no pictures are drawn, and so does everything you hear
      document.addEventListener('visibilitychange', () => this.setPaused(document.hidden, 'hidden'));
    }
    const c = this.ctx;
    this.master = this.gain(this.muted ? 0 : this.volume * LOUD);
    this.comp = c.createDynamicsCompressor();
    for (const [k, v] of Object.entries({ threshold: -14, knee: 10, ratio: 3, attack: 0.005, release: 0.12 })) this.comp[k].value = v;
    // What still sticks out of the compressor is bent over instead of cut off: straight up to 0.7 of full scale, never past 0.98.
    // The input is halved, so that the curve reaches up to twice full scale.
    this.out = c.createWaveShaper();
    this.out.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 1024 - 2;
      const a = Math.abs(x);
      return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
    });
    this.master.connect(this.comp).connect(this.gain(0.5)).connect(this.out).connect(c.destination);
    // everything meets in `bus`, and a part of it goes through the room as well
    this.bus = this.gain(1);
    this.send = this.gain(this.skin.reverb);
    this.verb = c.createConvolver();
    this.verb.buffer = this.makeImpulse(1.1);
    this.bus.connect(this.master);
    this.bus.connect(this.send).connect(this.verb).connect(this.master);
    // cabinet body: mechanical hits also excite the wooden box (a short modal impulse response),
    // which is what makes a solenoid sound like it is bolted to a machine rather than a beep
    this.cab = c.createConvolver();
    this.cab.buffer = this.makeCabinet();
    this.cab.connect(this.master);
    this.strips = new Map(); // where a sound comes from: see strip()
    this.wood = new Map(); // how much of it goes through the cabinet
    this.loops = this.makeLoops();
    for (const [name, smp] of this.samples) this.decode(name, smp);
    this.ready = true;
    if (this.muted) this.setPaused(true, 'muted'); else this.fetchTakes();
  }
  /** Get the recordings, as soon as there is somebody who listens. */
  fetchTakes() {
    return this.ready && this.recorded ? this.takes.load(this.ctx) : null;
  }
  setRecorded(on) {
    this.recorded = on;
    if (!this.muted) this.fetchTakes();
  }

  gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  /** A sound buffer of `sec` seconds, filled by fn(i, time, channel). */
  render(sec, fn, channels = 1) {
    const sr = this.ctx.sampleRate;
    const n = Math.floor(sr * sec);
    const buf = this.ctx.createBuffer(channels, n, sr);
    for (let ch = 0; ch < channels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = fn(i, i / sr, ch);
    }
    return buf;
  }
  makeImpulse(sec) {
    return this.render(sec, (i, t) => (Math.random() * 2 - 1) * pow(1 - t / sec, 3.2), 2);
  }

  /** Impulse response of a plywood cabinet: a handful of damped low modes plus a dull knock. */
  makeCabinet() {
    const modes = [[82, 0.09, 1], [137, 0.07, 0.8], [211, 0.05, 0.6], [298, 0.04, 0.45], [433, 0.028, 0.3], [640, 0.018, 0.2]];
    return this.render(0.22, (i, t, ch) => {
      let v = (Math.random() * 2 - 1) * Math.exp(-t / 0.006) * 0.5;
      for (const [f, tau, g] of modes) v += Math.sin(2 * Math.PI * f * (1 + ch * 0.013) * t) * Math.exp(-t / tau) * g * 0.35;
      return v;
    }, 2);
  }

  /** What the lasting sounds are made of, worked out once: each is a loop that a single node plays. */
  makeLoops() {
    const noise = () => Math.random() * 2 - 1;
    const wave = (f, harmonics, tilt) => (t) => {
      let v = 0;
      for (let k = 1; k <= harmonics; k++) v += Math.sin(2 * Math.PI * f * k * t) / pow(k, tilt);
      return v;
    };
    const mains = wave(60, 14, 1.1);
    const gears = wave(95, 12, 0.8);
    let grain = 1;
    let since = 0;
    let low = 0;
    let spark = 0;
    return {
      noise: this.render(2, noise),
      // the way a ball feels a wooden floor: rough and smooth patches a few millimetres long
      grain: this.render(2, () => { if (++since > 400 + 900 * Math.random()) { since = 0; grain = 0.45 + 0.75 * Math.random(); } return noise() * grain; }),
      // two metres of wire rail with a cross-tie every 4 cm, at a metre a second
      ties: this.render(2, (i, t) => { const near = (t * 25) % 1; return noise() * (0.1 + (near < 0.06 ? 1 : 0)); }),
      mains: this.render(0.2, (i, t) => 0.22 * mains(t)),
      motor: this.render(1, (i, t) => 0.16 * gears(t) * (1 + 0.35 * Math.sin(2 * Math.PI * 19 * t)) + 0.03 * noise()),
      // a flame roars softly and crackles, wind comes and goes
      fire: this.render(3, () => { low += 0.1 * (noise() - low); spark = Math.random() < 0.0002 ? 1 : spark * 0.996; return 0.6 * low + 0.45 * spark * noise(); }),
      wind: this.render(3, (i, t) => { low += 0.14 * (noise() - low); return low * (0.6 + 0.25 * Math.sin((2 * Math.PI * t) / 3)); }),
    };
  }

  /** Register a recorded sample for a voice (wav / mp3 / ogg bytes). It then replaces the synthesised voice. */
  loadSample(name, bytes, gain = 1) {
    const smp = { bytes, buffer: null, gain };
    this.samples.set(name, smp);
    if (this.ready) this.decode(name, smp);
  }
  decode(name, smp) {
    if (smp.buffer || !smp.bytes) return;
    const copy = smp.bytes.buffer.slice(smp.bytes.byteOffset, smp.bytes.byteOffset + smp.bytes.byteLength);
    Promise.resolve(this.ctx.decodeAudioData(copy)).then((b) => { smp.buffer = b; }).catch((e) => console.warn('[audio] cannot decode sample', name, e));
  }
  clearSamples() {
    this.samples.clear();
  }

  /** Browsers keep a page silent until the player has touched something, and phones stop it for a call: this is for every press. */
  resume() {
    this.init();
    if (this.ready && !this.paused.size && this.ctx.state !== 'running') this.ctx.resume();
  }
  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : v * LOUD, this.ctx.currentTime, 0.02);
  }
  setMusic(v) {
    this.musicVolume = v;
    this.music.level();
  }
  /** The game stands still, or nobody is looking: everything that sounds stops where it is and goes on from there. */
  setPaused(on, why = 'game') {
    if (on) this.paused.add(why); else this.paused.delete(why);
    if (!this.ready) return;
    if (this.paused.size) this.ctx.suspend(); else this.ctx.resume();
  }
  setMuted(m) {
    this.muted = m;
    this.onMute?.(m);
    this.setVolume(this.volume);
    if (m) setTimeout(() => this.muted && this.setPaused(true, 'muted'), 200); else { this.setPaused(false, 'muted'); this.fetchTakes(); } // no work for what nobody hears
  }

  setSkin(skin) {
    const s = { ...skin?.sound };
    // packages come from strangers: a number that is none must not reach the sound card
    for (const [k, [lo, hi, usual]] of Object.entries(KNOBS)) s[k] = Number.isFinite(s[k]) ? clamp(s[k], lo, hi) : usual;
    if (!STYLES.includes(s.style)) s.style = 'em';
    if (!Object.hasOwn(SCALES, s.scale)) s.scale = 'major';
    this.skin = s;
    this.skinVoices = new Map(Object.entries(s.voices || {}).filter(([, voice]) => typeof voice === 'function'));
    if (this.send) this.send.gain.setTargetAtTime(s.reverb, this.ctx.currentTime, 0.05);
    this.music.set(s.music);
  }

  // ---- registry -----------------------------------------------------------
  define(name, fn, owner = null) {
    if (owner) {
      if (!this.pluginVoices.has(owner)) this.pluginVoices.set(owner, new Map());
      this.pluginVoices.get(owner).set(name, fn);
    } else this.voices.set(name, fn);
  }
  removeOwner(owner) {
    this.pluginVoices.delete(owner);
  }
  lookup(name) {
    for (const m of this.pluginVoices.values()) if (m.has(name)) return m.get(name);
    const smp = this.samples.get(name);
    if (smp?.buffer) return (a, p) => a.sample(smp.buffer, { gain: smp.gain * (p.speed != null ? Math.min(1.2, 0.25 + p.speed / 300) : 1) });
    const voice = this.skinVoices.get(name) || this.voices.get(name);
    const follow = this.recorded && !this.skinVoices.has(name) && Object.hasOwn(FOLLOW, name) && FOLLOW[name];
    if (!follow) return voice;
    return (a, p) => {
      const how = follow(p);
      if (!how || !a.take(how.take || name, how)) voice(a, p);
    };
  }
  has(name) {
    return !!this.lookup(name);
  }
  names() {
    const s = new Set(this.voices.keys());
    for (const k of this.skinVoices.keys()) s.add(k);
    for (const m of this.pluginVoices.values()) for (const k of m.keys()) s.add(k);
    for (const k of this.samples.keys()) s.add(k);
    return [...s];
  }

  /**
   * Play a named voice. `p.pan` (-1..1), `p.speed`, `p.mat`, `p.note` … depend on the voice. The same thing twice within a
   * blink is one sound, unless the second hit is much the harder one. `p.slot` tells apart what can sound together: the two
   * flippers, a small and a big chime. `p.slow` below 1: as in a film that runs slower. `p.big`: made by a ball of this size.
   */
  play(name, p = {}) {
    if (!this.ready || this.muted) return;
    const fn = this.lookup(name);
    if (!fn) return;
    const now = this.ctx.currentTime;
    const key = `${name}|${p.mat || ''}|${p.slot ?? ''}`;
    const last = this.last.get(key);
    const hard = p.speed || 0;
    if (last && now - last.t < (p.minGap ?? 0.015) && hard <= 1.5 * last.hard) return;
    this.last.set(key, { t: now, hard });
    if (this.active > 48 && name === 'impact') return;
    const a = this.helpers(p);
    try {
      fn(a, p);
    } catch (e) {
      console.error('[audio] voice', name, e);
    }
    const sec = a.end - a.t0;
    if (FANFARES.has(name) || (sec > 0.6 && !this.voices.has(name))) this.music.duck(a.t0, a.t0 + Math.min(4, sec * 0.7));
  }

  // ---- where a sound goes -------------------------------------------------
  /** The place of a sound from left to right, in steps of an eighth. All voices share these, so none has to bring its own. */
  strip(pan) {
    const i = Math.round(clamp(pan || 0, -1, 1) * 8);
    if (!this.strips.has(i)) {
      const s = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.gain(1);
      if (s.pan) s.pan.value = i / 8;
      s.connect(this.bus);
      this.strips.set(i, s);
    }
    return this.strips.get(i);
  }
  /** The way into the cabinet, for a sound that shakes it this much. */
  body(k) {
    if (!this.wood.has(k)) {
      const g = this.gain(k);
      g.connect(this.cab);
      this.wood.set(k, g);
    }
    return this.wood.get(k);
  }

  // ---- helpers handed to voices -------------------------------------------
  helpers(p) {
    const c = this.ctx;
    const self = this;
    const t0 = c.currentTime + 0.003;
    const pan = p.pan || 0;
    const long = pow(p.big || 1, 0.3) / (p.slow || 1);
    const deep = pow(p.slow || 1, 0.6) / pow(p.big || 1, 0.7);
    /** Send a source through its own volume `g` to its place, from t to t + dur (seconds of the voice). `offset`, `sec`: only this piece of its recording. */
    const go = (src, g, t, dur, pp, body, offset, sec) => {
      g.connect(self.strip(pp));
      if (body > 0) g.connect(self.body(body));
      const end = t0 + (t + dur) * long + 0.05;
      a.end = Math.max(a.end, end - 0.05);
      self.active++;
      src.onended = () => self.active--;
      if (sec) src.start(t0 + t * long, offset, sec); else src.start(t0 + t * long, offset);
      src.stop(end);
    };
    const swell = (g, t, dur, gain, atk, curve) => {
      const at = t0 + t * long;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(gain, at + atk);
      if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, at + dur * long);
      else g.gain.linearRampToValueAtTime(0.0001, at + dur * long);
    };
    const slide = (param, t, dur, f, f2, min) => {
      param.setValueAtTime(f * deep, t0 + t * long);
      if (f2) param.exponentialRampToValueAtTime(Math.max(min, f2 * deep), t0 + (t + dur) * long);
    };
    const a = {
      ctx: c,
      t0,
      end: t0, // when its last tone is over
      skin: this.skin,
      p,
      pan,
      midi,
      /** The n-th step of the machine's scale, 0 its root. */
      note: (n, oct = 0) => {
        const sc = SCALES[this.skin.scale];
        const d = Math.floor(n) || 0;
        const o = Math.floor(d / sc.length);
        return midi(this.skin.root + sc[d - o * sc.length] + 12 * (o + oct));
      },
      /** The n-th note upward through the chord the music plays `t` seconds from now, or through the home chord: it always fits. */
      chord: (n, oct = 0, t = 0) => {
        const ch = this.music.chord(t0 + t);
        const o = Math.floor(n / ch.length);
        return midi(this.skin.root + ch[n - o * ch.length] + 12 * (o + oct));
      },
      /** When the i-th note of a run begins: `gap` seconds apart, or in step with the music while it plays. */
      step: (i, gap) => this.music.step(i, gap, t0),
      tone({ type = 'sine', f = 440, f2 = null, dur = 0.2, gain = 0.3, a: atk = 0.002, t = 0, pan: pp = pan, detune = 0, curve = 'exp', body = 0 }) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type;
        slide(o.frequency, t, dur, f, f2, 1);
        o.detune.value = detune;
        swell(g, t, dur, gain, atk, curve);
        o.connect(g);
        go(o, g, t, dur, pp, body);
        return o;
      },
      noise({ dur = 0.05, gain = 0.3, type = 'bandpass', f = 2000, f2 = null, q = 1, a: atk = 0.0005, t = 0, pan: pp = pan, body = 0 }) {
        const s = c.createBufferSource();
        s.buffer = self.loops.noise;
        s.loop = true;
        const flt = c.createBiquadFilter();
        flt.type = type;
        slide(flt.frequency, t, dur, f, f2, 20);
        flt.Q.value = q;
        const g = c.createGain();
        swell(g, t, dur, gain, atk, 'exp');
        s.connect(flt).connect(g);
        go(s, g, t, dur, pp, body, Math.random() * 1.9);
      },
      /**
       * Solenoid: the punch into the cabinet, the knock of iron on iron and the clack of the armature, a little mains buzz.
       * Laptops and phones play nothing below some 250 Hz, so most of it lies above that.
       */
      coil({ gain = 0.5, f = 115, dur = 0.13, clack = 1900, t = 0, pan: pp = pan, buzz = 0.03 }) {
        a.tone({ f, f2: f * 0.45, dur, gain: gain * 0.4, t, pan: pp, body: 0.4 });
        a.tone({ f: f * 3, f2: f * 1.9, dur: dur * 0.6, gain: gain * 1.4, type: 'triangle', t, pan: pp, body: 0.5 });
        a.noise({ dur: 0.045, gain: gain * 2.6, f: 850, q: 0.7, t, pan: pp, body: 0.3 });
        a.noise({ dur: 0.028, gain: gain * 2, f: clack, q: 1.3, t, pan: pp, body: 0.4 });
        a.noise({ dur: 0.012, gain: gain * 0.4, type: 'highpass', f: 4200, t: t + 0.004, pan: pp });
        if (buzz) a.tone({ f: 100, dur: dur * 2, gain: buzz, type: 'sawtooth', t: t + 0.01, pan: pp });
      },
      /** struck metal: inharmonic partials that ring (wire rails, gates, chimes) */
      ring({ f = 2400, gain = 0.12, dur = 0.5, t = 0, pan: pp = pan, ratios = [1, 1.47, 2.09, 2.56, 3.42] }) {
        ratios.forEach((r, i) => a.tone({ f: f * r * (0.99 + Math.random() * 0.02), dur: dur / (1 + i * 0.5), gain: gain / (1 + i * 0.6), t, pan: pp, a: 0.0008 }));
      },
      /** play a decoded recording */
      sample(buffer, { gain = 1, rate = 0.97 + Math.random() * 0.06, t = 0, pan: pp = pan } = {}) {
        const src = c.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = rate / long;
        const g = self.gain(gain);
        src.connect(g);
        go(src, g, t, buffer.duration / rate, pp, 0);
      },
      /**
       * One of the engine's recorded takes of `name`, never the same twice running. false: there is none, make the sound yourself.
       * hard: 0 to 1.2, how hard the hit was: louder and brighter. sec: fade it out by then. The rest is in takes.js.
       */
      take(name, { gain = 1, rate = 1, hard = 1, t = 0, sec = 0, body = 0.2, pan: pp = pan } = {}) {
        const r = self.recorded && self.takes.pick(name);
        if (!r) return false;
        const src = c.createBufferSource();
        src.buffer = r.buffer;
        const speed = rate * (0.97 + Math.random() * 0.06) * Math.sqrt(deep / long); // slower and deeper at once, half of each
        src.playbackRate.value = speed;
        const g = self.gain(r.gain * gain * pow(hard, 0.75));
        if (hard < 0.8) { // a soft hit is a dull one
          const flt = c.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.value = 900 + 13000 * hard * hard;
          flt.Q.value = 0.5;
          src.connect(flt).connect(g);
        } else src.connect(g);
        const dur = r.sec / speed / long;
        if (sec && sec < dur) {
          g.gain.setValueAtTime(g.gain.value, t0 + (t + 0.6 * sec) * long);
          g.gain.linearRampToValueAtTime(0.0001, t0 + (t + sec) * long);
        }
        go(src, g, t, sec ? Math.min(sec, dur) : dur, pp, body, r.from, r.sec);
        return true;
      },
      /** inharmonic struck bell: partials decay faster the higher they are */
      bell({ f = 880, gain = 0.2, dur = 1.2, t = 0, pan: pp = pan, ratios = [1, 2.01, 2.76, 4.07, 5.4], bright = 1 }) {
        ratios.forEach((r, i) => {
          a.tone({ f: f * r, dur: dur / (1 + i * 0.9), gain: (gain / (1 + i * 0.7)) * (i > 0 ? bright : 1), t, pan: pp, a: 0.001 });
        });
      },
    };
    return a;
  }

  // ---- sounds that last ---------------------------------------------------
  /** A ball that rolls on `surface` at `speed` cm/s. `of`: what it is made of, `big`: its size, 1 for an ordinary one. */
  rollUpdate(id, speed, { surface = 'wood', pan = 0, of, big = 1 } = {}) {
    if (!this.ready || !Number.isFinite(speed)) return;
    const c = this.ctx;
    const t = c.currentTime;
    let r = this.rolls.get(id);
    if (r?.surface !== surface || speed < 1) {
      this.rollStop(id);
      if (this.muted || speed < 1) return;
      const S = Object.hasOwn(SURFACES, surface) ? SURFACES[surface] : SURFACES.wood;
      const src = c.createBufferSource();
      src.buffer = this.loops[S.loop];
      src.loop = true;
      const g = this.gain(0);
      const place = c.createStereoPanner ? c.createStereoPanner() : this.gain(1);
      g.connect(place).connect(this.bus);
      if (S.body) g.connect(this.body(S.body));
      const filters = [['lowpass', S.low[0], S.low[1], 0.7, S.low[2]], ...S.bands.map(([f, k, q, level]) => ['bandpass', f, k, q, level * this.skin.bright])].map(([type, f, k, q, level]) => {
        const flt = c.createBiquadFilter();
        flt.type = type;
        flt.frequency.value = f + speed * k;
        flt.Q.value = q;
        src.connect(flt).connect(this.gain(level)).connect(g);
        return { flt, f, k };
      });
      src.start(0, Math.random());
      r = { surface, S, src, g, place, filters };
      this.rolls.set(id, r);
    }
    const M = matterOf(of);
    const pitch = M.pitch / big;
    r.g.gain.setTargetAtTime(this.muted ? 0 : Math.min(1.4, speed / 220) * M.roll, t, 0.03);
    r.src.playbackRate.setTargetAtTime(clamp((speed / r.S.at) * pitch, 0.3, 4), t, 0.05);
    for (const { flt, f, k } of r.filters) if (k || pitch !== r.pitch) flt.frequency.setTargetAtTime((f + speed * k) * pitch, t, 0.05);
    r.pitch = pitch;
    r.place.pan?.setTargetAtTime(clamp(pan, -1, 1), t, 0.05);
  }
  rollStop(id) {
    this.fade(this.rolls, id);
  }

  /** Something that is on all the time: `level` 0 to 2, 0 stops it. `kind`: 'mains' for a coil, 'motor' for gears, 'fire', 'wind'. */
  hum(id, level = 1, kind = 'mains') {
    if (!this.ready) return;
    let h = this.hums.get(id);
    if (!(level > 0) || this.muted) { this.fade(this.hums, id); return; }
    if (!h) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.loops[kind];
      src.loop = true;
      const g = this.gain(0);
      src.connect(g).connect(this.bus);
      src.start(0, Math.random() * 0.1);
      this.hums.set(id, (h = { src, g }));
    }
    h.g.gain.setTargetAtTime(level * 0.2, this.ctx.currentTime, 0.04);
  }

  /** Let a lasting sound die away and forget it. */
  fade(map, id) {
    const s = map.get(id);
    if (!s) return;
    map.delete(id);
    s.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    s.src.stop(this.ctx.currentTime + 0.3);
  }

  // ---- built-in voices ----------------------------------------------------
  defineBuiltins() {
    const D = (n, f) => this.voices.set(n, f);
    for (const el of ELEMENTS) for (const [n, f] of Object.entries(el.voices || {})) D(n, f);

    // Ball striking something. mat: wood | metal | rubber | plastic | glass, of: what the ball is made of
    D('impact', (a, p) => {
      const s = clamp((p.speed || 50) / 320, 0, 1.2);
      const M = matterOf(p.of);
      const v = pow(s, 0.75) * M.knock;
      const br = a.skin.bright;
      const r = 0.92 + Math.random() * 0.16;
      const mat = ['metal', 'rubber', 'plastic', 'glass'].includes(p.mat) ? p.mat : 'wood';
      const heard = a.take('impact' + mat[0].toUpperCase() + mat.slice(1), { hard: s, gain: M.knock, rate: r * Math.sqrt(M.pitch), body: 0.3 });
      if (!heard) switch (mat) {
        case 'metal':
          a.noise({ dur: 0.05, gain: 0.5 * v, type: 'highpass', f: 2500, q: 0.7 });
          a.tone({ f: 2300 * r, dur: 0.16, gain: 0.16 * v * br });
          a.tone({ f: 3650 * r, dur: 0.1, gain: 0.1 * v * br });
          a.tone({ f: 5400 * r, dur: 0.06, gain: 0.05 * v * br });
          break;
        case 'rubber':
          a.noise({ dur: 0.04, gain: 0.35 * v, type: 'lowpass', f: 700 });
          a.tone({ f: 110 * r, f2: 70, dur: 0.07, gain: 0.35 * v });
          a.tone({ f: 330 * r, f2: 210, dur: 0.05, gain: 0.3 * v, type: 'triangle' });
          break;
        case 'plastic':
          a.noise({ dur: 0.03, gain: 0.8 * v, f: 2600 * r, q: 2 });
          a.tone({ f: 900 * r, f2: 700, dur: 0.05, gain: 0.32 * v });
          break;
        case 'glass':
          a.tone({ f: 4200 * r, dur: 0.35, gain: 0.15 * v });
          a.noise({ dur: 0.03, gain: 0.3 * v, type: 'highpass', f: 4000 });
          break;
        default: // wood
          a.noise({ dur: 0.05, gain: 0.5 * v, type: 'lowpass', f: 1500 * r, q: 0.8 });
          a.tone({ f: 190 * r, f2: 130, dur: 0.09, gain: 0.45 * v });
          a.tone({ f: 520 * r, dur: 0.05, gain: 0.2 * v * br });
      }
      if (!heard && mat !== 'metal' && s > 0.5) a.noise({ dur: 0.012, gain: 0.25 * v, type: 'highpass', f: 3500 }); // steel-on-X click
      M.add?.(a, Math.min(1, v / M.knock));
    });

    // Flippers. The coil throws the bat up; when it meets its stop, and when it falls back on its rest, the physics says so.
    D('flipperUp', (a) => {
      a.coil({ gain: 0.55, f: 125, dur: 0.12, clack: 1700, buzz: 0.04 });
      a.tone({ f: 68, dur: 0.2, gain: 0.22, type: 'triangle', body: 0.8 });
    });
    D('flipperStop', (a, p) => {
      if (p.at === 'up') {
        a.noise({ dur: 0.016, gain: 0.55, f: 2700, q: 1.4, body: 0.6 });
        a.tone({ f: 460, f2: 320, dur: 0.045, gain: 0.26, type: 'triangle', body: 0.9 });
      } else {
        a.noise({ dur: 0.03, gain: 0.55, f: 900, q: 0.8, body: 0.8 });
        a.tone({ f: 250, f2: 150, dur: 0.07, gain: 0.32, type: 'triangle', body: 0.9 });
        a.noise({ dur: 0.008, gain: 0.25, f: 2300, q: 2 });
      }
    });

    // the solenoid snaps the ring down, whatever plays on top of it
    D('bumper', (a) => {
      const s = a.skin;
      const f = 480 * s.bumperPitch * (0.97 + Math.random() * 0.06);
      a.take('bumper', { gain: s.style === 'em' ? 1 : 0.75 }) || a.coil({ gain: s.style === 'em' ? 0.6 : 0.45, f: 135, dur: 0.11, clack: 1600, buzz: 0.02 });
      if (s.style === 'chip') {
        a.tone({ type: 'square', f: f * 2, f2: f * 4, dur: 0.09, gain: 0.22 });
        a.tone({ type: 'square', f: f * 3, f2: f, dur: 0.12, gain: 0.14, t: 0.05 });
      } else if (s.style === 'synth') {
        a.tone({ type: 'sawtooth', f: f * 3, f2: f * 0.7, dur: 0.18, gain: 0.26 });
      } else {
        a.noise({ dur: 0.014, gain: 0.3, f: 3300, q: 3, t: 0.012 });
        a.bell({ f: f * 1.6, gain: 0.14, dur: 0.5, ratios: [1, 2.32, 3.87, 6.1] }); // a struck brass ring
      }
    });
    D('sling', (a) => {
      a.coil({ gain: 0.5, f: 165, dur: 0.09, clack: 2300, buzz: 0.015 });
      a.noise({ dur: 0.03, gain: 0.4, type: 'highpass', f: 2000 });
      a.tone({ f: 420, f2: 180, dur: 0.06, gain: 0.2, type: 'triangle' }); // rubber band twang
    });
    D('standup', (a) => {
      a.noise({ dur: 0.03, gain: 1.1, f: 2600, q: 1.4 });
      a.tone({ f: 780, f2: 560, dur: 0.07, gain: 0.45, type: 'triangle', body: 0.6 });
      a.tone({ f: 260, f2: 170, dur: 0.06, gain: 0.35, body: 0.8 });
    });
    D('dropHit', (a) => {
      a.noise({ dur: 0.03, gain: 0.6, f: 2200, q: 2 });
      a.tone({ f: 400, f2: 160, dur: 0.12, gain: 0.35 });
      a.noise({ dur: 0.1, gain: 0.25, type: 'lowpass', f: 700, t: 0.04, body: 0.6 });
    });
    // one strong coil lifts the whole bank, and its `n` targets latch one after the other
    D('dropReset', (a, p) => {
      a.coil({ gain: 0.45, f: 95, dur: 0.12, clack: 1200, buzz: 0.03 });
      for (let i = 0; i < Math.min(p.n ?? 4, 10); i++) {
        const t = 0.03 + i * 0.007 + Math.random() * 0.008;
        a.noise({ dur: 0.012, gain: 0.4, f: 2300 + i * 180, q: 3, t });
        a.tone({ f: 620 + i * 45, dur: 0.03, gain: 0.12, type: 'triangle', t });
      }
    });
    D('spinner', (a, p) => {
      const k = clamp((p.omega || 20) / 40, 0.1, 1);
      a.noise({ dur: 0.02, gain: 0.55 + 0.5 * k, f: 2600 + 900 * k, q: 2.2 });
      a.ring({ f: 1500 + k * 500, gain: 0.05 + 0.07 * k, dur: 0.07, ratios: [1, 1.6, 2.4] });
    });
    D('rollover', (a, p) => {
      a.tone({ f: p.chord == null ? a.note(p.note ?? 4, 1) : a.chord(p.chord, 1), dur: 0.22, gain: 0.2, type: a.skin.style === 'chip' ? 'square' : 'triangle' });
      a.noise({ dur: 0.01, gain: 0.35, f: 4200, q: 2.5 }); // the wire is pushed down
    });

    // --- holes, tunnels, rails, magnets ---------------------------------------
    D('kicker', (a) => {
      // ball rattles round the rim, then drops into the cup
      for (let i = 0; i < 3; i++) a.noise({ dur: 0.02, gain: 0.45 - i * 0.09, f: 2600 - i * 300, q: 3, t: i * 0.045 });
      a.tone({ f: 150, f2: 70, dur: 0.16, gain: 0.2, t: 0.12, body: 0.5 });
      a.tone({ f: 330, f2: 200, dur: 0.09, gain: 0.45, type: 'triangle', t: 0.12, body: 0.8 });
      a.noise({ dur: 0.06, gain: 0.9, f: 800, q: 0.8, t: 0.12, body: 0.5 });
    });
    D('eject', (a) => {
      a.coil({ gain: 0.7, f: 95, dur: 0.14, clack: 1400, buzz: 0.03 });
      a.ring({ f: 1900, gain: 0.05, dur: 0.18, t: 0.01 });
    });
    D('holeDrop', (a) => {
      a.noise({ dur: 0.025, gain: 0.5, f: 2200, q: 2 }); // lip
      a.tone({ f: 260, f2: 80, dur: 0.22, gain: 0.45, t: 0.03, body: 1 }); // falls through the playfield
      a.noise({ dur: 0.07, gain: 0.5, type: 'lowpass', f: 900, t: 0.16, body: 1 }); // lands in the trough below
    });
    D('tunnelEnter', (a) => a.noise({ dur: 0.5, gain: 0.5, type: 'lowpass', f: 700, f2: 260, q: 2, body: 0.8 }));
    D('vuk', (a) => {
      // vertical up-kicker: hard coil shot, ball clatters out of the hole
      a.coil({ gain: 0.75, f: 85, dur: 0.16, clack: 1250, buzz: 0.04 });
      a.noise({ dur: 0.03, gain: 0.35, f: 2900, q: 2.5, t: 0.07 });
      a.noise({ dur: 0.02, gain: 0.2, f: 2500, q: 2.5, t: 0.12 });
    });
    D('wireEnter', (a) => {
      a.ring({ f: 2650, gain: 0.08, dur: 0.7 });
      a.noise({ dur: 0.05, gain: 0.25, type: 'highpass', f: 5000 });
    });
    D('wireExit', (a) => {
      a.ring({ f: 2100, gain: 0.09, dur: 0.35 });
      a.tone({ f: 180, f2: 110, dur: 0.08, gain: 0.4, t: 0.02, body: 0.9 }); // drops onto the wood
      a.noise({ dur: 0.03, gain: 0.3, type: 'lowpass', f: 1400, t: 0.02, body: 0.7 });
    });
    D('rampEnter', (a) => {
      a.noise({ dur: 0.4, gain: 0.4, f: 600, f2: 3000, q: 2 });
      a.tone({ f: 300, f2: 900, dur: 0.4, gain: 0.08, type: 'triangle' });
    });
    D('rampExit', (a) => {
      a.noise({ dur: 0.14, gain: 0.35, f: 2600, f2: 1300, q: 0.9 });
      a.tone({ f: 210, f2: 130, dur: 0.08, gain: 0.35, t: 0.03, body: 0.8 }); // drops onto the wood
      a.tone({ f: 520, f2: 330, dur: 0.05, gain: 0.2, type: 'triangle', t: 0.03 });
    });
    D('rampFail', (a) => {
      a.noise({ dur: 0.45, gain: 0.3, f: 2600, f2: 700, q: 1.5 });
      a.tone({ f: 500, f2: 180, dur: 0.4, gain: 0.07, type: 'triangle' });
    });
    // a flap of wire that swings on its hinge
    D('gate', (a, p) => {
      const k = p.open === false ? 0.6 : 1;
      a.ring({ f: 3400, gain: 0.06 * k, dur: 0.12 });
      a.noise({ dur: 0.008, gain: 0.6 * k, f: 4200, q: 3 });
    });
    D('magnetOn', (a) => a.coil({ gain: 0.4, f: 70, dur: 0.2, clack: 900, buzz: 0.08 }));
    D('magnetGrab', (a) => {
      a.noise({ dur: 0.018, gain: 0.6, type: 'highpass', f: 3000 }); // steel slaps the core
      a.tone({ f: 96, f2: 60, dur: 0.2, gain: 0.2, body: 0.4 });
      a.tone({ f: 340, f2: 220, dur: 0.09, gain: 0.4, type: 'triangle', body: 0.8 });
      a.tone({ f: 120, dur: 0.6, gain: 0.09, type: 'sawtooth', t: 0.02 });
      a.ring({ f: 3300, gain: 0.05, dur: 0.25 });
    });
    D('magnetRelease', (a) => {
      a.tone({ f: 60, f2: 140, dur: 0.12, gain: 0.3, type: 'sawtooth' });
      a.noise({ dur: 0.08, gain: 0.45, f: 800, f2: 3000, q: 1.5 });
    });
    D('bash', (a, p) => {
      const v = clamp((p.speed || 150) / 300, 0.3, 1);
      a.tone({ f: 170, f2: 80, dur: 0.14, gain: 0.4 * v, body: 0.9 });
      a.tone({ f: 480, f2: 290, dur: 0.09, gain: 0.45 * v, type: 'triangle', body: 0.8 });
      a.noise({ dur: 0.03, gain: 0.7 * v, f: 1500, q: 1.5 });
      for (let i = 0; i < 4; i++) a.tone({ f: 134 + i * 9, dur: 0.12, gain: 0.14 * v, t: 0.05 + i * 0.09, type: 'triangle' }); // spring wobble
    });

    // --- a ball comes, a ball goes ---------------------------------------------
    // The trough coil kicks the next ball up into the lane, where it runs down and settles on the plunger.
    D('serve', (a) => {
      a.coil({ gain: 0.42, f: 130, dur: 0.1, clack: 1500, buzz: 0.02 });
      a.noise({ dur: 0.32, gain: 0.3, f: 700, t: 0.08, body: 0.5 });
      [0.38, 0.47, 0.53].forEach((t, i) => {
        a.ring({ f: 2500, gain: 0.1 / (i + 1), dur: 0.1, t });
        a.noise({ dur: 0.01, gain: 0.3 / (i + 1), type: 'highpass', f: 2500, t });
      });
    });
    // the spring creaks as it is wound tighter
    D('plungerPull', (a, p) => {
      const k = clamp(p.pull || 0, 0, 1);
      a.noise({ dur: 0.05, gain: 0.5 + 0.3 * k, f: 1300 + 1300 * k, f2: 1500 + 1700 * k, q: 6, a: 0.012 });
      a.tone({ f: 420 + 380 * k, f2: 460 + 430 * k, dur: 0.045, gain: 0.1, type: 'triangle', a: 0.01 });
    });
    D('plungerFire', (a, p) => {
      const k = clamp(p.power || 0.5, 0.2, 1);
      a.noise({ dur: 0.06, gain: 0.5 * k + 0.2, f: 1100, f2: 500, q: 0.7, body: 0.5 }); // the rod flies up
      for (let i = 0; i < 3; i++) a.tone({ f: 330 + i * 190, f2: 300 + i * 160, dur: 0.38 - i * 0.08, gain: 0.1 * k, t: 0.01, type: 'triangle' }); // and its spring sings
    });
    // the rod meets its stop, and the ball that lay on it is off
    D('plungerStop', (a, p) => {
      const k = clamp(p.power || 0.5, 0.2, 1);
      a.tone({ f: 150, f2: 75, dur: 0.12, gain: 0.16 * k + 0.05, body: 0.4 });
      a.tone({ f: 390, f2: 250, dur: 0.07, gain: 0.45 * k + 0.1, type: 'triangle', body: 0.8 });
      a.noise({ dur: 0.03, gain: 1.1 * k + 0.2, f: 1900, q: 1 });
    });
    // down the drain: over the edge, along the trough, against the balls that lie there
    D('trough', (a) => {
      a.noise({ dur: 0.02, gain: 0.4, f: 2400, q: 2 });
      a.tone({ f: 180, f2: 90, dur: 0.12, gain: 0.4, body: 0.8 });
      a.tone({ f: 390, f2: 260, dur: 0.05, gain: 0.25, type: 'triangle', body: 0.9 });
      a.noise({ dur: 0.36, gain: 0.45, f: 620, f2: 380, q: 1.2, t: 0.05, body: 0.6 });
      a.ring({ f: 3100, gain: 0.08, dur: 0.12, t: 0.38 });
      a.tone({ f: 300, f2: 190, dur: 0.06, gain: 0.3, type: 'triangle', t: 0.38, body: 0.8 });
    });
    // the last ball is lost
    D('drain', (a) => {
      a.tone({ f: a.note(0, 0), f2: a.note(0, -2), dur: 0.7, gain: 0.22, type: a.skin.style === 'chip' ? 'square' : 'sawtooth' });
      a.noise({ dur: 0.25, gain: 0.25, type: 'lowpass', f: 600, f2: 120 });
    });
    // a coil throws a bolt against the wood of the cabinet: a free game, and everybody in the room turns round
    D('knocker', (a) => {
      a.noise({ dur: 0.006, gain: 1.1, type: 'highpass', f: 1800 });
      a.noise({ dur: 0.07, gain: 2, f: 950, q: 0.7, body: 1 });
      a.tone({ f: 420, f2: 260, dur: 0.09, gain: 1.1, type: 'triangle', body: 1 });
      a.tone({ f: 160, f2: 90, dur: 0.1, gain: 0.35, body: 0.7 });
      a.ring({ f: 1750, gain: 0.07, dur: 0.15 });
    });
    // the machine has lost sight of a ball and fires one coil after the other
    D('search', (a, p) => {
      const k = clamp(0.2 + 0.07 * (p.tries || 1), 0.2, 0.45);
      [[0, 140, -0.6], [0.11, 105, 0.5], [0.2, 165, 0]].forEach(([t, f, pan]) => a.coil({ gain: k, f, dur: 0.09, clack: 1500 + f * 4, buzz: 0.02, t, pan }));
    });
    // one digit of the match goes by
    D('matchTick', (a, p) => {
      const tock = (p.i ?? 0) % 2;
      a.noise({ dur: 0.016, gain: 1.4, f: 1900 + 500 * tock, q: 3 });
      a.tone({ f: a.note(4 * tock, 1), dur: 0.07, gain: 0.2, type: 'triangle' });
    });
    D('nudge', (a) => {
      a.tone({ f: 70, f2: 40, dur: 0.16, gain: 0.25, body: 0.4 });
      a.tone({ f: 330, f2: 180, dur: 0.08, gain: 0.35, type: 'triangle', body: 1 });
      a.noise({ dur: 0.12, gain: 0.35, f: 520, q: 0.8, body: 0.8 });
    });
    // the warning: two short blasts, half a tone apart from being pleasant
    D('danger', (a) => {
      for (let i = 0; i < 2; i++) for (const f of [330, 349]) a.tone({ f, dur: 0.12, gain: 0.15, type: 'sawtooth', t: 0.06 + i * 0.2, curve: 'lin' });
    });
    D('tilt', (a) => {
      for (const f of [240, 251]) a.tone({ f, f2: f / 4, dur: 0.9, gain: 0.17, type: 'sawtooth', curve: 'lin' }); // the power goes
      a.coil({ gain: 0.5, f: 90, dur: 0.14, clack: 1100, buzz: 0 });
    });

    // --- story ----------------------------------------------------------------
    const lead = (a) => (a.skin.style === 'chip' ? 'square' : a.skin.style === 'synth' ? 'sawtooth' : 'triangle');
    const run = (a, notes, gap, o) => notes.forEach((n, i) => {
      const t = (o.t || 0) + a.step(i, gap);
      a.tone({ f: a.chord(n, o.oct ?? 0, t), type: lead(a), dur: 0.22, ...o, t });
    });
    const chime = (a, n, oct, o) => a.bell({ f: a.chord(n, oct, o.t), ...o });
    D('modeStart', (a) => {
      run(a, [0, 1, 2, 3], 0.09, { dur: 0.5, gain: 0.1 });
      a.tone({ f: a.chord(0, -1), type: 'sawtooth', dur: 0.9, gain: 0.11 });
      chime(a, 3, 1, { gain: 0.11, dur: 1.6, t: a.step(4, 0.09) });
      a.noise({ dur: 0.7, gain: 0.08, type: 'highpass', f: 2500, f2: 9000 });
    });
    D('modeComplete', (a) => {
      run(a, [0, 2, 3, 4, 3, 4, 5, 6], 0.075, { oct: 1, dur: 0.2, gain: 0.1 });
      const t = a.step(8, 0.075);
      chime(a, 0, 2, { gain: 0.12, dur: 2.2, t });
      a.tone({ f: a.chord(0, -1, t), type: 'sawtooth', dur: 1.2, gain: 0.1, t });
    });
    D('modeFail', (a) => {
      [4, 3, 1, 0].forEach((d, i) => a.tone({ f: a.note(d, 0), type: lead(a), dur: 0.3, gain: 0.15, t: a.step(i, 0.14) }));
      a.tone({ f: a.note(0, -1), f2: a.note(0, -2), type: 'sawtooth', dur: 0.8, gain: 0.15, t: a.step(3, 0.14) });
    });
    D('shotMade', (a, p) => {
      const n = p.note ?? 1;
      run(a, [n, n + 1], 0.08, { dur: 0.24, gain: 0.12 });
      chime(a, n + 2, 0, { gain: 0.1, dur: 0.9, t: a.step(2, 0.08) });
    });
    D('chapterLit', (a) => {
      chime(a, 2, 1, { gain: 0.1, dur: 1.2 });
      chime(a, 3, 1, { gain: 0.1, dur: 1.4, t: a.step(2, 0.08) });
    });

    // Score chimes. Style comes from the skin: em (bells), synth (pluck), chip (square). `chord` counts along the chord, `note` along the scale.
    D('bell', (a, p) => {
      const f = p.chord == null ? a.note(p.note ?? 0, p.oct ?? 1) : a.chord(p.chord, p.oct ?? 1);
      const g = p.gain ?? 0.12;
      if (a.skin.style === 'chip') {
        a.tone({ type: 'square', f, dur: 0.16, gain: g * 1.1, curve: 'lin' });
        a.tone({ type: 'square', f: f * 2, dur: 0.1, gain: g * 0.42, t: 0.04 });
      } else if (a.skin.style === 'synth') {
        for (const detune of [-7, 7]) a.tone({ type: 'sawtooth', f, dur: 0.3, gain: g * 1.3, detune });
        a.tone({ f: f * 2, dur: 0.5, gain: g * 0.95 });
      } else a.bell({ f, gain: g, dur: p.dur ?? 1.6 });
    });
    // a quick run up the chord: extra balls, game start, jackpots
    D('arp', (a, p) => {
      const steps = Math.min(p.steps ?? 6, 13);
      run(a, Array.from({ length: steps }, (_, i) => (p.base ?? 0) + i), p.gap ?? 0.065, { oct: steps > 7 ? 0 : 1, gain: 0.12, t: p.t || 0 });
    });
    const arp = (a, p) => this.lookup('arp')(a, p);
    D('start', (a) => arp(a, { steps: 7, gap: 0.07 }));
    D('jackpot', (a) => {
      arp(a, { steps: 12, gap: 0.05 });
      const t = a.step(12, 0.05);
      chime(a, 0, 2, { gain: 0.14, dur: 1.8, t });
      a.noise({ dur: 0.6, gain: 0.12, type: 'highpass', f: 3000, f2: 7000, t });
    });
    D('extraBall', (a) => arp(a, { steps: 9, gap: 0.06, t: 0.16 })); // after the knock
    D('multiball', (a) => {
      arp(a, { steps: 10, gap: 0.045 });
      a.tone({ f: 60, f2: 240, dur: 0.7, gain: 0.25, type: 'sawtooth' });
    });
    // one shot after the other, each a step higher than the last
    D('combo', (a, p) => {
      const n = Math.min(p.n ?? 2, 8);
      run(a, [n - 2, n - 1, n], 0.055, { oct: 1, dur: 0.14, gain: 0.13 });
    });
    D('lock', (a) => {
      a.noise({ dur: 0.03, gain: 0.5, f: 1300, q: 2, body: 0.7 });
      run(a, [0, 2], 0.1, { type: 'square', dur: 0.16, gain: 0.13 });
    });
    D('ballSave', (a) => run(a, [2, 3, 2, 3], 0.1, { oct: 1, dur: 0.14, gain: 0.24, type: 'triangle' }));
    // whose turn it is: one chime for the first player, two for the second
    D('player', (a, p) => {
      for (let i = 0; i < (p.n ?? 1); i++) a.bell({ f: a.chord(i, 1), gain: 0.1, dur: 0.9, t: i * 0.16 });
    });
    // the score motor turns one step further, and the chime climbs with it
    D('bonusStep', (a, p) => {
      a.noise({ dur: 0.008, gain: 0.8, f: 3600, q: 4 });
      a.noise({ dur: 0.008, gain: 0.5, f: 2800, q: 4, t: 0.018 });
      a.bell({ f: a.note(p.i ?? 0, 0), gain: 0.1, dur: 0.35 });
      if (p.last) for (const n of [3, 4, 5]) a.bell({ f: a.chord(n, 0), gain: 0.07, dur: 1.2, t: 0.09 });
    });
    // initials: down or up the alphabet, or this letter it is
    D('initial', (a, p) => {
      if (p.dir) a.tone({ f: a.chord(p.dir < 0 ? 1 : 2, 1), dur: 0.06, gain: 0.14, type: 'square' });
      else run(a, [2, 3], 0.07, { oct: 1, type: 'square', dur: 0.1, gain: 0.16 });
    });
    D('gameOver', (a) => [7, 5, 4, 2, 0].forEach((n, i) => a.tone({ f: a.note(n, 0), dur: i < 4 ? 0.35 : 0.9, gain: 0.2, type: 'triangle', t: i * 0.16 })));
    // what no real table can do: gravity turns or time races (a swoosh, up or down), the ground shakes, smoke rolls in
    D('swoosh', (a, p) => {
      a.tone({ type: 'triangle', f: p.up ? 150 : 520, f2: p.up ? 560 : 140, dur: 0.8, a: 0.35, gain: 0.12 });
      a.noise({ f: p.up ? 300 : 1800, f2: p.up ? 2200 : 350, q: 0.9, dur: 0.9, a: 0.4, gain: 0.2 });
    });
    D('quake', (a, p) => {
      const sec = clamp(p.sec ?? 1.5, 0.3, 4);
      const k = clamp(p.power ?? 1, 0.2, 1.5);
      a.noise({ type: 'lowpass', f: 260, f2: 120, dur: sec, a: 0.15, gain: 0.4 * k, body: 0.8 });
      a.noise({ f: 520, f2: 300, q: 0.7, dur: sec, a: 0.1, gain: 0.5 * k });
      for (let i = 0; i < 14; i++) a.noise({ f: 1500 + 2500 * Math.random(), q: 5, dur: 0.025, gain: 0.5 * k * Math.random(), t: 0.9 * sec * Math.random() }); // the glass and all that is loose
    });
    D('smoke', (a, p) => a.noise({ type: 'highpass', f: 2600, f2: 5200, dur: 0.9, a: 0.12, gain: 0.035 * clamp(p.amount ?? 1, 0, 2) }));
    D('ui', (a) => a.tone({ f: 1200, dur: 0.05, gain: 0.12, type: 'square' }));
  }
}

/** Render a voice offline, synthesised or with the recordings `takes`: its peak, and how loud it is [dB] on speakers that play nothing below 250 Hz. */
export async function measure(name, p, takes = null, EngineClass = AudioEngine) {
  const sr = 44100;
  const k = (2 * Math.PI * 250) / sr;
  const ctx = new OfflineAudioContext(2, sr * 1.5, sr);
  const e = new EngineClass(ctx);
  if (takes) e.takes = takes;
  e.recorded = !!takes;
  e.init();
  e.play(name, p);
  const d = (await ctx.startRendering()).getChannelData(0);
  let peak = 0;
  let top = 1e-12; // the loudest tenth of a second of what is left above 250 Hz
  let [a, b, sum] = [0, 0, 0];
  for (let i = 0; i < d.length; i++) {
    peak = Math.max(peak, Math.abs(d[i]));
    a += k * (d[i] - a);
    b += k * (d[i] - a - b);
    sum += (d[i] - a - b) * (d[i] - a - b);
    if (i % (sr / 10) === sr / 10 - 1) { top = Math.max(top, sum / (sr / 10)); sum = 0; }
  }
  return { peak: +peak.toFixed(3), laptop: +(10 * Math.log10(top)).toFixed(1) };
}
/** Every voice there is (for src/dev/verify.js), and how it is asked to sound. */
export const SAMPLE = { speed: 250, mat: 'metal', omega: 30, power: 0.8, pull: 0.5, note: 2 };
export async function selfTest(EngineClass = AudioEngine, takes = null) {
  const out = {};
  for (const n of new EngineClass().names()) out[n] = await measure(n, SAMPLE, takes, EngineClass);
  return out;
}
