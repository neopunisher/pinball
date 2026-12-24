// What flares up on the table and is gone a moment later: sparks, rings of light and numbers that float up.
// All of a kind are drawn in one go, and the graphics card moves them: a new one is written down once, with the moment it
// began, and costs nothing from then on. None of them covers a ball. Positions are in table coordinates (cm; x across,
// y up the playfield, z height above it).
import * as THREE from 'three';

const BALLS = 6; // how many balls are kept clear
const UP = [0.86, 0.51]; // how much higher in the player's picture something is that is 1 cm further up the table, or 1 cm above it
const RISE = 3; // cm that a number floats up
const NEAR = 80; // cm from the camera: nearer than that a number is no larger in the picture
const WHITE = new THREE.Color(1, 1, 1);
const _c = new THREE.Color();
const _v = new THREE.Vector3();

const COMMON = `
  uniform float uT;
  uniform vec3 uBalls[${BALLS}];`;
const HEAD = `${COMMON}
  attribute vec3 aAt; attribute vec3 aColor; attribute vec4 aLook;
  varying vec3 vC; varying vec2 vQ; varying float vU;`;
const GONE = 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0);';
/** 1, and 0 where a ball is. */
const CLEAR = `${COMMON}
  float clear() { float a = 1.0; for (int i = 0; i < ${BALLS}; i++) a *= smoothstep(uBalls[i].z, uBalls[i].z * 1.4, distance(gl_FragCoord.xy, uBalls[i].xy)); return a; }`;

/** Many of one kind. add() writes the numbers of a new one, in the order of `fields` ({ name: how many }), over the oldest. */
export class Flock extends THREE.Mesh {
  constructor(max, fields, look) {
    const size = Object.values(fields).reduce((a, b) => a + b);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(max * size), size);
    let at = 0;
    for (const [name, n] of Object.entries(fields)) { g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, n, at)); at += n; }
    g.instanceCount = max;
    super(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...look }));
    Object.assign(this, { data, size, max, next: 0, until: 0, frustumCulled: false, visible: false });
  }
  add(until, ...numbers) {
    const at = this.next * this.size;
    this.data.array.set(numbers, at);
    this.data.addUpdateRange(at, this.size);
    this.data.needsUpdate = true;
    this.until = Math.max(this.until, until);
    this.next = (this.next + 1) % this.max;
    return at;
  }
}

// ---- the numbers' letters -------------------------------------------------------------------------------------------
const CELL = 72; // pixels a letter has in the picture they are all in, 16 in a row
const CAP = 40; // of which a capital is this high
const LETTERS = Array.from({ length: 64 }, (_, i) => String.fromCharCode(32 + i));
let sheet = null;
/** White letters with a dark edge, and how wide each is, a capital being 1 high. */
function lettering() {
  if (sheet) return sheet;
  const c = Object.assign(document.createElement('canvas'), { width: CELL * 16, height: CELL * 4 }).getContext('2d', { willReadFrequently: true }); // in ordinary memory: a canvas on the graphics card is lost with it
  c.font = '900 100px system-ui, sans-serif';
  c.font = `900 ${(CAP * 100) / c.measureText('H').actualBoundingBoxAscent}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 9;
  c.fillStyle = '#fff';
  const wide = LETTERS.map((ch, i) => {
    const [x, y] = [((i % 16) + 0.5) * CELL, (Math.floor(i / 16) + 0.5) * CELL + CAP / 2];
    c.strokeText(ch, x, y, CELL - 10);
    c.fillText(ch, x, y, CELL - 10);
    return Math.min(CELL - 10, c.measureText(ch).width) / CAP;
  });
  return (sheet = { wide, map: new THREE.CanvasTexture(c.canvas) });
}

export class Fx {
  constructor(view) {
    this.view = view;
    this.t = 0;
    this.group = new THREE.Group();
    view.field.add(this.group);
    this.shared = { uT: { value: 0 }, uBalls: { value: Array.from({ length: BALLS }, () => new THREE.Vector3()) } };

    // aLook: born, life, size, weight. A spark is drawn as the way it went in the last moment
    this.sparks = new Flock(700, { aAt: 3, aGo: 3, aColor: 3, aLook: 4 }, {
      uniforms: this.shared,
      vertexShader: `${HEAD} attribute vec3 aGo; varying float vL;
        vec3 way(float t) {
          float g = max(1.0, 260.0 * aLook.w);
          float land = (aGo.y + sqrt(aGo.y * aGo.y + 2.0 * g * max(0.0, aAt.y - 0.1))) / g;
          float s = max(0.0, t - land);
          float h = t < land ? aAt.y + aGo.y * t - 0.5 * g * t * t : 0.1 + max(0.0, 0.35 * (g * land - aGo.y) * s - 0.5 * g * s * s);
          vec2 p = aAt.xz + aGo.xz * (1.0 - exp(-4.0 * t)) / 4.0;
          return vec3(p.x, h, p.y);
        }
        void main() {
          float age = uT - aLook.x;
          vU = age / aLook.y; vC = aColor; vQ = position.xy;
          if (vU >= 1.0 || vU < 0.0) { ${GONE} return; }
          vec3 a = (modelViewMatrix * vec4(way(age), 1.0)).xyz;
          vec3 b = (modelViewMatrix * vec4(way(max(0.0, age - 0.025)), 1.0)).xyz;
          vec2 d = a.xy - b.xy;
          float l = length(d), r = aLook.z * 0.5 * (1.0 - 0.5 * vU);
          d = l > 0.001 ? d / l : vec2(1.0, 0.0);
          vL = l * 0.5 / r;
          vec3 p = mix(b, a, position.x * 0.5 + 0.5);
          p.xy += d * position.x * r + vec2(-d.y, d.x) * position.y * r;
          gl_Position = projectionMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `${CLEAR} varying vec3 vC; varying vec2 vQ; varying float vU; varying float vL;
        void main() {
          float d = length(vec2(max(0.0, abs(vQ.x) * (vL + 1.0) - vL), vQ.y));
          float a = smoothstep(1.0, 0.1, d) * (0.65 + 0.35 * vQ.x) * (1.0 - vU) * clear();
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC * 1.8, a);
        }`,
    });

    // aLook: born, life, radius, width (of the band, as a part of the radius)
    this.rings = new Flock(48, { aAt: 3, aColor: 3, aLook: 4 }, {
      uniforms: this.shared,
      vertexShader: `${HEAD} varying float vW;
        void main() {
          vU = (uT - aLook.x) / aLook.y; vC = aColor; vQ = position.xy; vW = aLook.w;
          if (vU >= 1.0 || vU < 0.0) { ${GONE} return; }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt + vec3(position.x, 0.0, -position.y) * aLook.z, 1.0);
        }`,
      fragmentShader: `varying vec3 vC; varying vec2 vQ; varying float vU; varying float vW;
        void main() {
          float r = length(vQ);
          float front = (1.0 - pow(1.0 - vU, 3.0)) * (1.0 - 2.0 * vW);
          float band = (r - front) / vW;
          float a = exp(-band * band * 2.0) * pow(1.0 - vU, 1.5) * step(r, 1.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC * 1.5, a);
        }`,
    });

    // one for every letter. aCell: where it stands in its number, and which one it is. aLook: born, life, size, how far it rises
    this.numbers = [];
    const { map } = lettering();
    this.letters = new Flock(160, { aAt: 3, aColor: 3, aLook: 4, aCell: 2 }, {
      uniforms: { ...this.shared, map: { value: map } },
      blending: THREE.NormalBlending,
      depthTest: false,
      vertexShader: `${HEAD} attribute vec2 aCell;
        void main() {
          vU = (uT - aLook.x) / aLook.y; vC = aColor;
          if (vU >= 1.0 || vU < 0.0) { ${GONE} return; }
          vQ = (vec2(mod(aCell.y, 16.0), 3.0 - floor(aCell.y / 16.0)) + position.xy * 0.5 + 0.5) / vec2(16.0, 4.0);
          vec4 p = modelViewMatrix * vec4(aAt + vec3(0.0, aLook.w * vU, 0.0), 1.0);
          float near = min(1.0, -p.z / ${NEAR}.0);
          p.xy += (vec2(aCell.x, 0.0) + position.xy * ${(CELL / CAP / 2).toFixed(3)}) * aLook.z * near * min(1.0, 0.6 + (uT - aLook.x) * 5.0);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `${CLEAR} uniform sampler2D map; varying vec3 vC; varying vec2 vQ; varying float vU;
        void main() {
          vec4 s = texture2D(map, vQ);
          float a = s.a * min(1.0, (1.0 - vU) / 0.3) * clear();
          if (a < 0.02) discard;
          gl_FragColor = vec4(vC * s.r, a);
        }`,
    });
    this.letters.renderOrder = 10;

    // the light a fast ball draws behind it: a short piece for every picture. aLook: when the ball was at its two ends, how long it stays, how wide
    this.trail = 0; // seconds; 0 = none
    this.last = new WeakMap(); // where each ball was
    this.trails = new Flock(384, { aAt: 3, aGo: 3, aColor: 3, aLook: 4 }, {
      uniforms: this.shared,
      vertexShader: `${HEAD} attribute vec3 aGo;
        void main() {
          float k = position.x * 0.5 + 0.5;
          vU = (uT - mix(aLook.x, aLook.y, k)) / aLook.z; vC = aColor; vQ = position.xy;
          if (uT - aLook.x >= aLook.z) { ${GONE} return; }
          vec3 p = mix(aAt, aGo, k);
          vec2 d = normalize(aGo.xz - aAt.xz);
          p.xz += vec2(d.y, -d.x) * position.y * aLook.w * (1.0 - 0.7 * vU); // the other way round it would face the floor, and not be seen
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying vec3 vC; varying vec2 vQ; varying float vU;
        void main() { float a = pow(max(0.0, 1.0 - vU), 2.0) * pow(max(0.0, 1.0 - vQ.y * vQ.y), 2.0); gl_FragColor = vec4(vC, a); }`,
    });
    this.group.add(this.trails, this.rings, this.sparks, this.letters);
  }

  /** Spray `count` sparks from a place: `speed` across the table towards `dir` (radians, within `spread`), `up` to that fast upwards. `gravity`: 0.1 = they drift like smoke. */
  burst(x, y, { count = 12, color = '#ffd24a', speed = 60, up = 30, life = 0.45, size = 0.4, z = 1.5, spread = Math.PI * 2, dir = 0, gravity = 1 } = {}) {
    const c = _c.set(color);
    const P = this.view.P(x, y, z);
    for (let i = Math.min(60, Math.ceil(count * (this.view.calm ? 0.4 : 1))); i > 0; i--) {
      const a = dir + (Math.random() - 0.5) * spread;
      const s = speed * (0.3 + Math.random() * 0.9);
      const k = 0.75 + Math.random() * 0.5;
      const long = life * (0.6 + Math.random() * 0.8);
      this.sparks.add(this.t + long, P.x, P.y, P.z, Math.cos(a) * s, Math.random() * up, -Math.sin(a) * s, c.r * k, c.g * k, c.b * k, this.t, long, size * (0.5 + Math.random()), gravity);
    }
  }

  /** A ring of light that runs outwards on the playfield. */
  ring(x, y, { color = '#ffffff', radius = 8, dur = 0.5, z = 0.08, width = 0.1 } = {}) {
    const c = _c.set(color).multiplyScalar(this.view.calm ? 0.4 : 1);
    const P = this.view.P(x, y, z);
    this.rings.add(this.t + dur, P.x, P.y, P.z, c.r, c.g, c.b, this.t, dur, radius, width);
  }

  /** A number or a few words that float up. `size` 4 is large enough to read from the player's place. One with the same `key` takes the place of the last. */
  popup(x, y, text, { color = '#ffffff', size = 4, dur = 1, z = 3, key = null } = {}) {
    const { wide } = lettering();
    const chars = [...String(text).toUpperCase()].map((ch) => LETTERS.indexOf(ch)).filter((i) => i >= 0);
    const high = size / 2; // of a capital, in cm
    const w = chars.reduce((a, i) => a + wide[i], 0) * high;
    this.numbers = this.numbers.filter((n) => {
      if (n.until <= this.t) return false;
      if (key == null || n.key !== key) return true;
      for (const at of n.at) {
        this.letters.data.array[at + 7] = 0; // its life
        this.letters.data.addUpdateRange(at + 7, 1);
      }
      this.letters.data.needsUpdate = true;
      return false;
    });
    // not over another number: the nearest free place above or below
    const Y = y * UP[0] + z * UP[1];
    const free = (d) => this.numbers.every((n) => Math.abs(n.x - x) > (n.w + w) / 2 + high * 0.3 || Math.abs(n.Y + (RISE * UP[1] * (this.t - n.born)) / (n.until - n.born) - Y - d) > (n.high + high) * 0.7);
    const move = [0, 1, -1, 2, -2, 3].map((k) => k * high * 1.4).find(free);
    if (move === undefined) return;
    const c = _c.set(color);
    const P = this.view.P(x, y + move / UP[0], z);
    let left = -w / 2 / high;
    const at = chars.map((i) => {
      left += wide[i];
      return this.letters.add(this.t + dur, P.x, P.y, P.z, c.r, c.g, c.b, this.t, dur, high, RISE, left - wide[i] / 2, i);
    });
    this.numbers.push({ key, at, x, Y: Y + move, w, high, born: this.t, until: this.t + dur });
  }

  /** A streak of light behind fast balls, as long as they roll in so many seconds. true: a short one. false: none. */
  setTrails(sec) {
    this.trail = sec === true ? 0.15 : +sec || 0;
  }
  drawTrails(dt) {
    for (const m of this.view.ballMeshes.values()) {
      const now = m.position;
      let was = this.last.get(m);
      if (!was) this.last.set(m, (was = now.clone()));
      const far = Math.hypot(now.x - was.x, now.z - was.z);
      const lit = Math.min(1, (far / dt - 60) / 250);
      if (m.visible && lit > 0 && far < 15) { // further than that in one picture is a tunnel, not a roll
        const c = _c.set(this.view.skin.palette.accent).lerp(WHITE, 0.4).multiplyScalar(0.5 * lit);
        const r = this.view.layout.ballRadius * m.scale.x;
        this.trails.add(this.t + this.trail, was.x, was.y - r + 0.12, was.z, now.x, now.y - r + 0.12, now.z, c.r, c.g, c.b, this.t - dt, this.t, this.trail, r * 0.8);
      }
      was.copy(now);
    }
  }

  update(dt) {
    this.t += dt;
    this.shared.uT.value = this.t;
    if (this.trail && dt > 0) this.drawTrails(dt);
    for (const f of this.group.children) f.visible = this.t < f.until;
  }

  /** Where the balls are in a picture of w by h pixels: nothing here is drawn over them. */
  keepClear(camera, w, h) {
    camera.updateMatrixWorld();
    const wide = (camera.projectionMatrix.elements[0] * w) / 2;
    const high = (camera.projectionMatrix.elements[5] * h) / 2;
    const at = this.shared.uBalls.value;
    let i = 0;
    for (const m of this.view.ballMeshes.values()) {
      if (i === BALLS) break;
      const p = m.getWorldPosition(_v).applyMatrix4(camera.matrixWorldInverse);
      at[i++].set(w / 2 - (p.x * wide) / p.z, h / 2 - (p.y * high) / p.z, (this.view.layout.ballRadius * m.scale.x * high) / -p.z);
    }
    while (i < BALLS) at[i++].set(-9999, -9999, 1);
  }
}
