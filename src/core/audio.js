// Procedural pinball audio. Every sound is synthesised from the physics (impact
// speed → loudness and brightness, ball speed → rolling rumble, flipper swing →
// solenoid thunk) so there are no sample files. Voices are plain functions
//   (a, p) => void
// that receive a helper object `a` (tone / noise / bell / skin / pan) and a params
// object. Skins and plugins can override or add voices with define().

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const SCALES = {
  major: [0, 2, 4, 7, 9, 12, 14, 16],
  minor: [0, 3, 5, 7, 10, 12, 15, 17],
  pent: [0, 2, 4, 7, 9, 12, 14, 16],
  chroma: [0, 1, 2, 3, 4, 5, 6, 7],
};

export class AudioEngine {
  constructor(ctx = null) {
    this.ctx = ctx;
    this.volume = 0.8;
    this.muted = false;
    this.voices = new Map();
    this.skinVoices = new Map();
    this.pluginVoices = new Map();
    this.skin = {};
    this.rolls = new Map();
    this.hums = new Map();
    this.samples = new Map(); // voice name → { bytes, buffer, gain } (machine packages can ship recordings)
    this.last = new Map();
    this.active = 0;
    this.ready = false;
    this.defineBuiltins();
  }

  // ---- lifecycle ----------------------------------------------------------
  init() {
    if (this.ready) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume * 1.8;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 5;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.15;
    this.bus = c.createGain();
    this.dry = c.createGain();
    this.dry.gain.value = 1;
    this.send = c.createGain();
    this.send.gain.value = this.skin.reverb ?? 0.18;
    this.verb = c.createConvolver();
    this.verb.buffer = this.makeImpulse(1.1);
    this.bus.connect(this.dry).connect(this.master);
    this.bus.connect(this.send).connect(this.verb).connect(this.master);
    this.master.connect(this.comp).connect(c.destination);
    // cabinet body: mechanical hits also excite the wooden box (a short modal impulse response),
    // which is what makes a solenoid sound like it is bolted to a machine rather than a beep
    this.cab = c.createConvolver();
    this.cab.buffer = this.makeCabinet();
    this.cabIn = c.createGain();
    this.cabIn.gain.value = 0.9;
    this.cabIn.connect(this.cab).connect(this.dry);
    for (const [name, smp] of this.samples) this.decode(name, smp);
    // noise buffer (shared)
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.ready = true;
  }

  makeImpulse(sec) {
    const c = this.ctx;
    const n = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    return buf;
  }

  /** Impulse response of a plywood cabinet: a handful of damped low modes plus a dull knock. */
  makeCabinet() {
    const c = this.ctx;
    const n = Math.floor(c.sampleRate * 0.22);
    const buf = c.createBuffer(2, n, c.sampleRate);
    const modes = [[82, 0.09, 1], [137, 0.07, 0.8], [211, 0.05, 0.6], [298, 0.04, 0.45], [433, 0.028, 0.3], [640, 0.018, 0.2]];
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        const t = i / c.sampleRate;
        let v = (Math.random() * 2 - 1) * Math.exp(-t / 0.006) * 0.5;
        for (const [f, tau, g] of modes) v += Math.sin(2 * Math.PI * f * (1 + ch * 0.013) * t) * Math.exp(-t / tau) * g * 0.35;
        d[i] = v;
      }
    }
    return buf;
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

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : v * 1.8, this.ctx.currentTime, 0.02);
  }
  setMuted(m) {
    this.muted = m;
    this.onMute?.(m);
    this.setVolume(this.volume);
  }

  setSkin(skin) {
    this.skin = { style: 'em', root: 60, scale: 'major', bright: 1, reverb: 0.18, bumperPitch: 1, ...(skin?.sound || {}) };
    this.skinVoices = new Map(Object.entries(skin?.sound?.voices || {}));
    if (this.send) this.send.gain.setTargetAtTime(this.skin.reverb, this.ctx.currentTime, 0.05);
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
    return this.skinVoices.get(name) || this.voices.get(name);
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

  /** Play a named voice. `p.pan` (-1..1), `p.speed`, `p.mat`, `p.note` … depend on the voice. */
  play(name, p = {}) {
    if (!this.ready || this.muted) return;
    const fn = this.lookup(name);
    if (!fn) return;
    const now = this.ctx.currentTime;
    // rate-limit identical voices (physics can emit many impacts in a frame)
    const key = name + (p.mat || '');
    const minGap = p.minGap ?? (name === 'impact' ? 0.018 : 0.012);
    if (now - (this.last.get(key) ?? -1) < minGap) return;
    this.last.set(key, now);
    if (this.active > 48 && name === 'impact') return;
    try {
      fn(this.helpers(p), p);
    } catch (e) {
      console.error('[audio] voice', name, e);
    }
  }

  // ---- helpers handed to voices -------------------------------------------
  helpers(p) {
    const c = this.ctx;
    const t0 = c.currentTime + 0.003;
    const self = this;
    const pan = clamp(p.pan || 0, -1, 1);
    const out = (extraPan = pan, body = 0) => {
      let node = self.bus;
      if (c.createStereoPanner) {
        node = c.createStereoPanner();
        node.pan.value = extraPan;
        node.connect(self.bus);
      }
      if (body > 0 && self.cabIn) {
        const mix = c.createGain();
        const send = c.createGain();
        send.gain.value = body;
        mix.connect(node);
        mix.connect(send).connect(self.cabIn);
        return mix;
      }
      return node;
    };
    const track = (src, end) => {
      self.active++;
      src.onended = () => self.active--;
      src.stop(end);
    };
    const a = {
      ctx: c,
      t0,
      skin: this.skin,
      p,
      pan,
      note: (deg, oct = 0) => {
        const sc = SCALES[this.skin.scale] || SCALES.major;
        const d = Math.max(0, Math.floor(deg));
        const o = Math.floor(d / sc.length);
        return midi((this.skin.root || 60) + sc[d % sc.length] + 12 * (o + oct));
      },
      midi,
      tone({ type = 'sine', f = 440, f2 = null, dur = 0.2, gain = 0.3, a: atk = 0.002, t = 0, pan: pp = pan, detune = 0, curve = 'exp', body = 0 }) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, t0 + t);
        if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + t + dur);
        o.detune.value = detune;
        g.gain.setValueAtTime(0.0001, t0 + t);
        g.gain.linearRampToValueAtTime(gain, t0 + t + atk);
        if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur);
        else g.gain.linearRampToValueAtTime(0.0001, t0 + t + dur);
        o.connect(g).connect(out(pp, body));
        o.start(t0 + t);
        track(o, t0 + t + dur + 0.05);
        return o;
      },
      noise({ dur = 0.05, gain = 0.3, type = 'bandpass', f = 2000, f2 = null, q = 1, a: atk = 0.0005, t = 0, pan: pp = pan, body = 0 }) {
        const s = c.createBufferSource();
        s.buffer = self.noiseBuf;
        const flt = c.createBiquadFilter();
        flt.type = type;
        flt.frequency.setValueAtTime(f, t0 + t);
        if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + t + dur);
        flt.Q.value = q;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t0 + t);
        g.gain.linearRampToValueAtTime(gain, t0 + t + atk);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur);
        s.connect(flt).connect(g).connect(out(pp, body));
        s.start(t0 + t, Math.random() * 1.5);
        track(s, t0 + t + dur + 0.05);
      },
      /** solenoid: coil punch into the cabinet, armature clack, a little mains buzz */
      coil({ gain = 0.5, f = 115, dur = 0.13, clack = 1900, t = 0, pan: pp = pan, buzz = 0.03 }) {
        a.tone({ f, f2: f * 0.45, dur, gain, t, pan: pp, body: 0.9 });
        a.noise({ dur: 0.022, gain: gain * 0.85, type: 'bandpass', f: clack, q: 1.3, t, pan: pp, body: 0.6 });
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
        src.playbackRate.value = rate;
        const g = c.createGain();
        g.gain.value = gain;
        src.connect(g).connect(out(pp));
        src.start(t0 + t);
        track(src, t0 + t + buffer.duration / rate + 0.05);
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

  // ---- continuous rolling sound ------------------------------------------
  rollUpdate(id, speed, { onRamp = false, surface = onRamp ? 'ramp' : 'wood', pan = 0 } = {}) {
    if (!this.ready) return;
    let r = this.rolls.get(id);
    const c = this.ctx;
    if (!r) {
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const lo = c.createBiquadFilter();
      lo.type = 'lowpass';
      const hi = c.createBiquadFilter();
      hi.type = 'bandpass';
      hi.Q.value = 1.1;
      const g = c.createGain();
      g.gain.value = 0;
      const g2 = c.createGain();
      g2.gain.value = 0;
      const sp = c.createStereoPanner ? c.createStereoPanner() : null;
      src.connect(lo).connect(g);
      src.connect(hi).connect(g2);
      const mix = c.createGain();
      g.connect(mix);
      g2.connect(mix);
      if (sp) mix.connect(sp).connect(this.bus);
      else mix.connect(this.bus);
      src.start(0, Math.random());
      r = { src, lo, hi, g, g2, sp };
      this.rolls.set(id, r);
    }
    const t = c.currentTime;
    const s = clamp(speed / 220, 0, 1.4);
    // wood: low rumble. plastic ramp: hollow hiss. wire rail: thin singing ring. tunnel: muffled thunder under the table.
    const SURF = { wood: [0.55, 0.2, 900, 1.1, 160], ramp: [0.22, 0.36, 2400, 1.1, 160], wire: [0.05, 0.5, 3900, 9, 160], tunnel: [0.9, 0.02, 500, 1, 70] };
    const [lowG, highG, hiF, q, loF] = SURF[surface] || SURF.wood;
    const level = (this.muted ? 0 : 1) * Math.pow(s, 1.5);
    r.g.gain.setTargetAtTime(level * lowG, t, 0.03);
    r.g2.gain.setTargetAtTime(level * highG * (this.skin.bright ?? 1), t, 0.03);
    r.hi.Q.setTargetAtTime(q, t, 0.05);
    r.lo.frequency.setTargetAtTime(loF + speed * (surface === 'tunnel' ? 0.5 : 1.4), t, 0.05);
    r.hi.frequency.setTargetAtTime(hiF + speed * (surface === 'wire' ? 2 : 5.5), t, 0.05);
    if (r.sp) r.sp.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.05);
  }
  rollStop(id) {
    const r = this.rolls.get(id);
    if (!r) return;
    this.rolls.delete(id);
    const t = this.ctx.currentTime;
    r.g.gain.setTargetAtTime(0, t, 0.02);
    r.g2.gain.setTargetAtTime(0, t, 0.02);
    setTimeout(() => { try { r.src.stop(); } catch (e) { /* already stopped */ } }, 300);
  }

  /** Continuous electromagnet hum (mains buzz); `level` 0 stops it. */
  hum(id, level = 1) {
    if (!this.ready) return;
    const c = this.ctx;
    let h = this.hums.get(id);
    if (!h) {
      if (level <= 0) return;
      const g = c.createGain();
      g.gain.value = 0;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      const oscs = [[60, 'sawtooth', 0.5], [120, 'square', 0.25], [180, 'sawtooth', 0.12]].map(([f, type, k]) => {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = f;
        const og = c.createGain();
        og.gain.value = k;
        o.connect(og).connect(lp);
        o.start();
        return o;
      });
      lp.connect(g).connect(this.bus);
      h = { g, oscs };
      this.hums.set(id, h);
    }
    h.g.gain.setTargetAtTime(this.muted ? 0 : level * 0.16, c.currentTime, 0.04);
    if (level <= 0) {
      this.hums.delete(id);
      setTimeout(() => h.oscs.forEach((o) => { try { o.stop(); } catch { /* stopped */ } }), 400);
    }
  }

  // ---- built-in voices ----------------------------------------------------
  defineBuiltins() {
    const D = (n, f) => this.voices.set(n, f);

    // Ball striking something. mat: wood | metal | rubber | plastic | glass
    D('impact', (a, p) => {
      const s = clamp((p.speed || 50) / 320, 0, 1.2);
      const v = Math.pow(s, 0.75);
      const br = a.skin.bright ?? 1;
      const r = 0.92 + Math.random() * 0.16;
      switch (p.mat) {
        case 'metal':
          a.noise({ dur: 0.05, gain: 0.5 * v, type: 'highpass', f: 2500, q: 0.7 });
          a.tone({ f: 2300 * r, dur: 0.16, gain: 0.16 * v * br, type: 'sine' });
          a.tone({ f: 3650 * r, dur: 0.1, gain: 0.1 * v * br, type: 'sine' });
          a.tone({ f: 5400 * r, dur: 0.06, gain: 0.05 * v * br, type: 'sine' });
          break;
        case 'rubber':
          a.noise({ dur: 0.04, gain: 0.35 * v, type: 'lowpass', f: 700 });
          a.tone({ f: 110 * r, f2: 70, dur: 0.07, gain: 0.5 * v });
          break;
        case 'plastic':
          a.noise({ dur: 0.03, gain: 0.4 * v, type: 'bandpass', f: 2600 * r, q: 2 });
          a.tone({ f: 900 * r, f2: 700, dur: 0.05, gain: 0.18 * v });
          break;
        case 'glass':
          a.tone({ f: 4200 * r, dur: 0.35, gain: 0.15 * v });
          a.noise({ dur: 0.03, gain: 0.3 * v, type: 'highpass', f: 4000 });
          break;
        default: // wood
          a.noise({ dur: 0.05, gain: 0.5 * v, type: 'lowpass', f: 1500 * r, q: 0.8 });
          a.tone({ f: 190 * r, f2: 130, dur: 0.09, gain: 0.45 * v });
          a.tone({ f: 520 * r, dur: 0.05, gain: 0.1 * v * br });
      }
      if (p.mat !== 'metal' && s > 0.5) a.noise({ dur: 0.012, gain: 0.25 * v, type: 'highpass', f: 3500 }); // steel-on-X click
    });

    // Flipper solenoid: coil punch + plunger clack; release is a lighter rubber knock
    D('flipperUp', (a) => {
      a.coil({ gain: 0.55, f: 125, dur: 0.12, clack: 1700, buzz: 0.04 });
      a.noise({ dur: 0.02, gain: 0.35, type: 'bandpass', f: 2800, q: 2, t: 0.011, body: 0.5 }); // bat slaps its stop
      a.tone({ f: 68, dur: 0.2, gain: 0.22, type: 'triangle', body: 0.8 });
    });
    D('flipperDown', (a) => {
      a.noise({ dur: 0.04, gain: 0.28, type: 'lowpass', f: 900, body: 0.7 }); // return spring drops it on the rubber rest
      a.tone({ f: 95, f2: 60, dur: 0.07, gain: 0.26, body: 0.8 });
      a.noise({ dur: 0.01, gain: 0.12, type: 'bandpass', f: 2400, q: 2, t: 0.02 });
    });

    D('bumper', (a, p) => {
      const s = a.skin;
      const f = 480 * (s.bumperPitch || 1) * (0.97 + Math.random() * 0.06);
      if (s.style === 'chip') {
        a.tone({ type: 'square', f: f * 2, f2: f * 4, dur: 0.09, gain: 0.18 });
        a.tone({ type: 'square', f: f * 3, f2: f, dur: 0.12, gain: 0.1, t: 0.05 });
        a.noise({ dur: 0.03, gain: 0.2, type: 'highpass', f: 3000 });
      } else if (s.style === 'synth') {
        a.tone({ type: 'sawtooth', f: f * 3, f2: f * 0.7, dur: 0.18, gain: 0.2 });
        a.tone({ f: 80, f2: 45, dur: 0.15, gain: 0.5 });
        a.noise({ dur: 0.04, gain: 0.3, type: 'highpass', f: 2500 });
      } else {
        // solenoid thump + struck brass ring, the classic "pop-bumper"
        a.coil({ gain: 0.6, f: 135, dur: 0.11, clack: 1600, buzz: 0.02 });
        a.noise({ dur: 0.014, gain: 0.3, type: 'bandpass', f: 3300, q: 3, t: 0.012 }); // ring snaps down on the skirt
        a.bell({ f: f * 1.6, gain: 0.16, dur: 0.5, ratios: [1, 2.32, 3.87, 6.1] });
      }
    });

    D('sling', (a) => {
      a.coil({ gain: 0.5, f: 165, dur: 0.09, clack: 2300, buzz: 0.015 });
      a.noise({ dur: 0.03, gain: 0.4, type: 'highpass', f: 2000 });
      a.tone({ f: 420, f2: 180, dur: 0.06, gain: 0.14, type: 'triangle' }); // rubber band twang
    });

    D('standup', (a) => {
      a.noise({ dur: 0.03, gain: 0.5, type: 'bandpass', f: 3000, q: 2 });
      a.tone({ f: 1100, f2: 800, dur: 0.07, gain: 0.2, type: 'triangle' });
    });

    D('dropHit', (a) => {
      a.noise({ dur: 0.03, gain: 0.45, type: 'bandpass', f: 2200, q: 2 });
      a.tone({ f: 400, f2: 160, dur: 0.12, gain: 0.35 });
      a.noise({ dur: 0.1, gain: 0.15, type: 'lowpass', f: 700, t: 0.04 });
    });
    D('dropReset', (a) => {
      // bank-reset motor: little rising clacks
      for (let i = 0; i < 4; i++) {
        a.tone({ f: 200 + i * 40, f2: 140 + i * 25, dur: 0.07, gain: 0.3, t: i * 0.05 });
        a.noise({ dur: 0.02, gain: 0.35, type: 'bandpass', f: 2400, q: 1.5, t: i * 0.05 });
      }
    });

    D('spinner', (a, p) => {
      const sp = clamp((p.omega || 20) / 40, 0.1, 1);
      a.noise({ dur: 0.018, gain: 0.3 * sp + 0.05, type: 'bandpass', f: 3200, q: 3 });
      a.tone({ f: 1500 + sp * 600, f2: 1000, dur: 0.03, gain: 0.07 * sp + 0.02, type: 'square' });
    });

    D('rollover', (a, p) => {
      a.tone({ f: a.note(p.note ?? 4, 1), dur: 0.2, gain: 0.14, type: a.skin.style === 'chip' ? 'square' : 'triangle' });
      a.noise({ dur: 0.012, gain: 0.15, type: 'highpass', f: 5000 });
    });

    D('kicker', (a) => {
      // ball rattles round the rim, then drops into the cup
      for (let i = 0; i < 3; i++) a.noise({ dur: 0.02, gain: 0.3 - i * 0.07, type: 'bandpass', f: 2600 - i * 300, q: 3, t: i * 0.045 });
      a.tone({ f: 150, f2: 70, dur: 0.16, gain: 0.45, t: 0.12, body: 0.9 });
      a.noise({ dur: 0.04, gain: 0.4, type: 'lowpass', f: 1200, t: 0.12, body: 0.8 });
    });
    D('eject', (a) => {
      a.coil({ gain: 0.7, f: 95, dur: 0.14, clack: 1400, buzz: 0.03 });
      a.ring({ f: 1900, gain: 0.05, dur: 0.18, t: 0.01 });
    });

    // --- holes, tunnels, rails, magnets ---------------------------------------
    D('holeDrop', (a) => {
      a.noise({ dur: 0.025, gain: 0.4, type: 'bandpass', f: 2200, q: 2 }); // lip
      a.tone({ f: 210, f2: 60, dur: 0.22, gain: 0.5, t: 0.03, body: 1 }); // falls through the playfield
      a.noise({ dur: 0.07, gain: 0.45, type: 'lowpass', f: 600, t: 0.16, body: 1 }); // lands in the trough below
    });
    D('tunnelEnter', (a) => {
      a.noise({ dur: 0.5, gain: 0.3, type: 'lowpass', f: 420, f2: 160, q: 2, body: 0.8 });
    });
    D('vuk', (a) => {
      // vertical up-kicker: hard coil shot, ball clatters out of the hole
      a.coil({ gain: 0.75, f: 85, dur: 0.16, clack: 1250, buzz: 0.04 });
      a.noise({ dur: 0.03, gain: 0.35, type: 'bandpass', f: 2900, q: 2.5, t: 0.07 });
      a.noise({ dur: 0.02, gain: 0.2, type: 'bandpass', f: 2500, q: 2.5, t: 0.12 });
    });
    D('wireEnter', (a) => {
      a.ring({ f: 2650, gain: 0.1, dur: 0.7 });
      a.noise({ dur: 0.05, gain: 0.25, type: 'highpass', f: 5000 });
    });
    D('wireExit', (a) => {
      a.ring({ f: 2100, gain: 0.09, dur: 0.35 });
      a.tone({ f: 180, f2: 110, dur: 0.08, gain: 0.4, t: 0.02, body: 0.9 }); // drops onto the wood
      a.noise({ dur: 0.03, gain: 0.3, type: 'lowpass', f: 1400, t: 0.02, body: 0.7 });
    });
    D('rampFail', (a) => {
      a.noise({ dur: 0.45, gain: 0.22, type: 'bandpass', f: 2600, f2: 700, q: 1.5 });
      a.tone({ f: 500, f2: 180, dur: 0.4, gain: 0.07, type: 'triangle' });
    });
    D('magnetOn', (a) => {
      a.coil({ gain: 0.35, f: 70, dur: 0.2, clack: 900, buzz: 0.08 });
    });
    D('magnetGrab', (a) => {
      a.noise({ dur: 0.018, gain: 0.6, type: 'highpass', f: 3000 }); // steel slaps the core
      a.tone({ f: 96, f2: 60, dur: 0.2, gain: 0.55, body: 1 });
      a.tone({ f: 120, dur: 0.6, gain: 0.07, type: 'sawtooth', t: 0.02 });
      a.ring({ f: 3300, gain: 0.05, dur: 0.25 });
    });
    D('magnetRelease', (a) => {
      a.tone({ f: 60, f2: 140, dur: 0.12, gain: 0.3, type: 'sawtooth' });
      a.noise({ dur: 0.08, gain: 0.3, type: 'bandpass', f: 800, f2: 3000, q: 1.5 });
    });
    D('bash', (a, p) => {
      const v = clamp((p.speed || 150) / 300, 0.3, 1);
      a.tone({ f: 170, f2: 80, dur: 0.14, gain: 0.5 * v, body: 0.9 });
      a.noise({ dur: 0.03, gain: 0.4 * v, type: 'bandpass', f: 1500, q: 1.5 });
      for (let i = 0; i < 4; i++) a.tone({ f: 34 + i * 3, dur: 0.12, gain: 0.12 * v, t: 0.05 + i * 0.09, type: 'triangle' }); // spring wobble
    });
    D('relay', (a) => {
      a.noise({ dur: 0.008, gain: 0.3, type: 'bandpass', f: 3600, q: 4 });
      a.noise({ dur: 0.008, gain: 0.2, type: 'bandpass', f: 2800, q: 4, t: 0.018 });
    });

    // --- story ----------------------------------------------------------------
    const lead = (a) => (a.skin.style === 'chip' ? 'square' : a.skin.style === 'synth' ? 'sawtooth' : 'triangle');
    D('modeStart', (a) => {
      [0, 2, 4, 7].forEach((d, i) => a.tone({ f: a.note(d, 0), type: lead(a), dur: 0.5, gain: 0.11, t: i * 0.09 }));
      a.tone({ f: a.note(0, -1), type: 'sawtooth', dur: 0.9, gain: 0.14 });
      a.bell({ f: a.note(7, 1), gain: 0.14, dur: 1.6, t: 0.36 });
      a.noise({ dur: 0.7, gain: 0.12, type: 'highpass', f: 2500, f2: 9000 });
    });
    D('modeComplete', (a) => {
      [0, 4, 7, 9, 7, 9, 11, 14].forEach((d, i) => a.tone({ f: a.note(d, 1), type: lead(a), dur: 0.2, gain: 0.12, t: i * 0.075 }));
      a.bell({ f: a.note(0, 2), gain: 0.18, dur: 2.2, t: 0.6 });
      a.tone({ f: a.note(0, -1), type: 'sawtooth', dur: 1.2, gain: 0.12, t: 0.6 });
    });
    D('modeFail', (a) => {
      [4, 3, 1, 0].forEach((d, i) => a.tone({ f: a.note(d, 0), type: lead(a), dur: 0.3, gain: 0.11, t: i * 0.14 }));
      a.tone({ f: a.note(0, -1), f2: a.note(0, -2), type: 'sawtooth', dur: 0.8, gain: 0.12, t: 0.42 });
    });
    D('shotMade', (a, p) => {
      const n = (p.note ?? 1) + 2;
      a.tone({ f: a.note(n, 1), type: lead(a), dur: 0.16, gain: 0.13 });
      a.tone({ f: a.note(n + 2, 1), type: lead(a), dur: 0.26, gain: 0.13, t: 0.08 });
      a.bell({ f: a.note(n + 4, 1), gain: 0.1, dur: 0.9, t: 0.16 });
    });
    D('chapterLit', (a) => {
      a.bell({ f: a.note(4, 1), gain: 0.14, dur: 1.2 });
      a.bell({ f: a.note(7, 1), gain: 0.14, dur: 1.4, t: 0.16 });
    });
    D('initial', (a) => a.tone({ f: a.note(2, 1), dur: 0.06, gain: 0.1, type: 'square' }));

    D('plungerPull', (a, p) => {
      // ratchet click that rises in pitch as the spring compresses
      const k = clamp(p.pull || 0, 0, 1);
      a.noise({ dur: 0.012, gain: 0.25, type: 'bandpass', f: 1800 + k * 1800, q: 4 });
      a.tone({ f: 260 + k * 320, dur: 0.02, gain: 0.07, type: 'square' });
    });
    D('plungerFire', (a, p) => {
      const k = clamp(p.power || 0.5, 0.2, 1);
      a.noise({ dur: 0.05, gain: 0.5 * k + 0.2, type: 'lowpass', f: 1000 });
      a.tone({ f: 150, f2: 70, dur: 0.12, gain: 0.5 * k + 0.2 });
      // spring "boing" (damped, slightly inharmonic)
      for (let i = 0; i < 3; i++) a.tone({ f: 330 + i * 190, f2: 300 + i * 160, dur: 0.38 - i * 0.08, gain: 0.07 * k, t: 0.01 });
    });

    D('drain', (a) => {
      a.tone({ f: 220, f2: 55, dur: 0.7, gain: 0.35, type: a.skin.style === 'chip' ? 'square' : 'sawtooth' });
      a.noise({ dur: 0.25, gain: 0.25, type: 'lowpass', f: 600, f2: 120 });
    });

    D('rampEnter', (a) => {
      a.noise({ dur: 0.4, gain: 0.25, type: 'bandpass', f: 600, f2: 3000, q: 2 });
      a.tone({ f: 300, f2: 900, dur: 0.4, gain: 0.08, type: 'triangle' });
    });
    D('rampExit', (a) => {
      a.noise({ dur: 0.2, gain: 0.35, type: 'highpass', f: 2200 });
      a.tone({ f: 1800, f2: 400, dur: 0.18, gain: 0.1, type: 'triangle' });
    });

    // Score chimes. Style comes from the skin: em (bells), synth (pluck), chip (square)
    D('bell', (a, p) => {
      const f = a.note(p.note ?? 0, p.oct ?? 1);
      const st = a.skin.style;
      const g = p.gain ?? 0.18;
      if (st === 'chip') {
        a.tone({ type: 'square', f, dur: 0.16, gain: g * 0.55, curve: 'lin' });
        a.tone({ type: 'square', f: f * 2, dur: 0.1, gain: g * 0.2, t: 0.04 });
      } else if (st === 'synth') {
        a.tone({ type: 'sawtooth', f, dur: 0.3, gain: g * 0.5, detune: -7 });
        a.tone({ type: 'sawtooth', f, dur: 0.3, gain: g * 0.5, detune: 7 });
        a.tone({ f: f * 2, dur: 0.5, gain: g * 0.3 });
      } else a.bell({ f, gain: g, dur: p.dur ?? 1.6 });
    });

    D('arp', (a, p) => {
      // quick ascending arpeggio, used for jackpots / extra balls / game start
      const steps = p.steps ?? 6;
      for (let i = 0; i < steps; i++) a.tone({
        f: a.note((p.base ?? 0) + [0, 2, 4, 7, 9, 11, 14][i % 7], 1 + Math.floor(i / 7)),
        type: a.skin.style === 'chip' ? 'square' : a.skin.style === 'synth' ? 'sawtooth' : 'triangle',
        dur: 0.22, gain: 0.12, t: i * (p.gap ?? 0.065),
      });
    });
    D('start', (a) => this.lookup('arp')(a, { steps: 7, gap: 0.07, base: 0 }));
    D('jackpot', (a) => {
      this.lookup('arp')(a, { steps: 12, gap: 0.05, base: 2 });
      a.bell({ f: a.note(0, 2), gain: 0.2, dur: 1.8, t: 0.5 });
      a.noise({ dur: 0.6, gain: 0.2, type: 'highpass', f: 3000, f2: 7000, t: 0.55 });
    });
    D('extraBall', (a) => this.lookup('arp')(a, { steps: 9, gap: 0.06, base: 0 }));
    D('multiball', (a) => {
      this.lookup('arp')(a, { steps: 10, gap: 0.045, base: 0 });
      a.tone({ f: 60, f2: 120, dur: 0.7, gain: 0.35, type: 'sawtooth' });
    });
    D('lock', (a) => {
      a.tone({ f: 220, f2: 330, dur: 0.1, gain: 0.25, type: 'square' });
      a.tone({ f: 330, f2: 440, dur: 0.12, gain: 0.25, type: 'square', t: 0.1 });
    });
    D('ballSave', (a) => {
      for (let i = 0; i < 4; i++) a.tone({ f: 700 + (i % 2) * 400, dur: 0.1, gain: 0.14, type: 'triangle', t: i * 0.1 });
    });
    D('nudge', (a) => {
      a.tone({ f: 60, f2: 35, dur: 0.18, gain: 0.5 });
      a.noise({ dur: 0.15, gain: 0.2, type: 'lowpass', f: 400 });
    });
    D('tilt', (a) => {
      a.tone({ f: 120, f2: 60, dur: 0.6, gain: 0.35, type: 'sawtooth' });
      a.tone({ f: 126, f2: 63, dur: 0.6, gain: 0.35, type: 'sawtooth' });
    });
    D('bonusTick', (a, p) => {
      a.tone({ f: a.note(p.n ?? 0, 1), dur: 0.08, gain: 0.12, type: 'square' });
    });
    D('gameOver', (a) => {
      for (let i = 0; i < 5; i++) a.tone({ f: a.note(7 - i * 1.4, 0), dur: 0.35, gain: 0.14, type: 'triangle', t: i * 0.16 });
    });
    D('ui', (a) => a.tone({ f: 1200, dur: 0.04, gain: 0.08, type: 'square' }));
  }
}

/** Render every voice offline and report its peak level (used by the verify script in the browser). */
export async function selfTest(EngineClass = AudioEngine) {
  const out = {};
  const names = new EngineClass().names();
  for (const n of names) {
    const ctx = new OfflineAudioContext(2, 44100 * 1.5, 44100);
    const e = new EngineClass(ctx);
    e.init();
    e.play(n, { speed: 250, mat: 'metal', omega: 30, power: 0.8, pull: 0.5, note: 2 });
    const buf = await ctx.startRendering();
    let peak = 0;
    let sum = 0;
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      peak = Math.max(peak, Math.abs(d[i]));
      sum += d[i] * d[i];
    }
    out[n] = { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4) };
  }
  return out;
}
