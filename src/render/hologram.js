// Pepper's ghost. A monitor hangs upside down over the table, a tilted half-silvered pane mirrors it to the player, and its
// picture seems to stand on the playfield behind the glass. Tables with phantoms (src/core/elements/phantoms.js) have one.
//
// The pictures are a scene of their own, drawn from where the camera is into a texture. That is laid over the table the way
// a half mirror does it: it adds light, and black is nothing at all. The monitor shows the same picture the other way up:
// every spot of it looks up what its mirror image in the glass has to show, so the two always agree.
//
// Where the glass has to be follows from two wishes: the picture shall rise gently from the playfield, and the monitor shall
// be edge-on to the player, or it would hide the table. It is, if the eye's own mirror image lies in the plane of the picture.
import * as THREE from 'three';
import { kept } from './kept.js';
import { rod } from './detail.js';
import { label } from './draw.js';

// all in cm on the table: y up the playfield, z above it
export const EYE = { y: -44, z: 183 }; // the 'player' camera, see cameras.js
const FOOT = [60, 1]; // the picture's plane goes through here,
const RISE = (20 * Math.PI) / 180; // and rises this much
const [FROM, TO] = [52, 94]; // from where to where the picture reaches
const EYE_TO_FOOT = 180; // how far behind FOOT the eye's mirror image is: the further, the lower the glass
const GLASS = [35, 94];

const LAYER = 2; // only the player's camera sees all this. In the ball's own mirror a picture for the whole window would be wrong
const FINE = 0.6; // the picture has fewer pixels than the window: it is a screen
const VEIL = 0.4; // how much of the table a bright spot outshines
const GAIN = 1.2;
const SPARKS = 320;

/** Where everything has to hang, as [y, z]. mirror(p): the mirror image of a point in the glass. */
export function optics(eye = EYE) {
  const way = [Math.cos(RISE), Math.sin(RISE)];
  const image = [FOOT[0] - EYE_TO_FOOT * way[0], FOOT[1] - EYE_TO_FOOT * way[1]];
  let n = [eye.y - image[0], eye.z - image[1]];
  const far = Math.hypot(...n);
  n = [n[0] / far, n[1] / far];
  const d = n[0] * (eye.y + image[0]) / 2 + n[1] * (eye.z + image[1]) / 2;
  const mirror = ([y, z]) => { const k = 2 * (n[0] * y + n[1] * z - d); return [y - k * n[0], z - k * n[1]]; };
  const plane = (y) => [y, FOOT[1] + (y - FOOT[0]) * Math.tan(RISE)];
  const glass = (y) => [y, (d - n[0] * y) / n[1]];
  return { n, d, mirror, picture: [FROM, TO].map(plane), glass: GLASS.map(glass), monitor: [FROM, TO].map((y) => mirror(plane(y))) };
}

const NOISE = 'float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }';
const figureShader = {
  vertexShader: `
    varying vec3 vN, vV, vC; varying float vUp;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = -p.xyz; vC = color; vUp = position.y;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform float uK, uHit, uT, uFlicker; uniform vec3 uShine, uRim;
    varying vec3 vN, vV, vC; varying float vUp;
    ${NOISE}
    void main() {
      vec2 cell = floor(gl_FragCoord.xy / 3.0);
      if (dice(cell + 0.37) > uK * 1.02) discard; // it comes and goes in dots
      vec3 n = normalize(vN), v = normalize(vV);
      float lit = 0.42 + 0.58 * max(0.0, dot(n, normalize(vec3(-0.45, 0.75, 0.6))));
      float rim = pow(1.0 - abs(dot(n, v)), 2.4);
      vec3 c = vC * lit * 1.4 + uShine + uRim * rim * 0.6 * smoothstep(0.02, 0.1, max(vC.r, max(vC.g, vC.b))); // no light in what is a hole
      c = mix(c, vec3(1.6), uHit);
      float foot = smoothstep(-0.2, 1.6, vUp); // it stands on nothing
      float body = foot * // and a false one flickers, never more than three times a second: faster can harm people
         (1.0 - uFlicker * step(0.72, dice(vec2(floor(uT * 6.0), 3.0))));
      gl_FragColor = vec4(c * body, body * min(1.0, max(c.r, max(c.g, c.b)) * 2.0));
    }`,
};
const LIGHT = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false };
const ADD = { ...LIGHT, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
const OVER = { ...LIGHT, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export class Hologram {
  /** part: the first part of the game that shows in it. What flies or fades just now is remembered under it. */
  constructor(view, root, part) {
    this.view = view;
    this.kept = kept(part, () => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [1024, 384];
      return { shake: { value: 0 }, sparks: { at: { position: new Float32Array(SPARKS * 3), color: new Float32Array(SPARKS * 3), life: new Float32Array(SPARKS) }, v: new Float32Array(SPARKS * 3), next: 0, left: 0 }, words: { c, left: 0, k: 0 }, show: 'all' };
    });
    this.t = 0;
    this.optics = optics();
    this.scene = new THREE.Scene();
    this.table = new THREE.Group(); // lies where the table lies
    this.table.matrixAutoUpdate = false;
    this.scene.add(this.table);
    this.target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: view.quality.smooth ? 4 : 0 });
    this.shared = { map: { value: this.target.texture }, uT: { value: 0 }, uLines: { value: 200 }, uShake: this.kept.shake };
    this.figures = new Map();
    this.size = new THREE.Vector2();
    this.clear = new THREE.Color();
    view.camera.layers.enable(LAYER);
    this.rim = new THREE.Color(view.skin.palette.accent2);
    this.buildSparks();
    this.buildText();
    this.buildOverlay(root);
    this.hardware = [];
    this.buildHardware(root);
    this.show(this.kept.show);
    const off = [
      view.bus.on('phantom', (e) => this.onHit(e)),
      view.bus.on('hologram', (e) => (e.show ? this.show(e.show) : this.say(e))), // from a plugin, api.emit('hologram', …): { text, color, sec } or { show }
    ];
    this.overlay.geometry.addEventListener('dispose', () => { off.forEach((f) => f()); this.dispose(); }); // the table has been rebuilt
  }

  // ---- what is in the picture ------------------------------------------------
  /** Meshes for a phantom, from the meshes that toys.js made of its pieces. The same figure is made once. */
  figure(key, make) {
    if (!this.figures.has(key)) {
      this.figures.set(key, make().children.map((m) => {
        const shine = m.material.emissive.clone().multiplyScalar(m.material.emissiveIntensity);
        m.material.dispose();
        return { geometry: m.geometry, shine };
      }));
    }
    const own = { uK: { value: 0 }, uHit: { value: 0 }, uFlicker: { value: 0 } };
    const g = new THREE.Group();
    for (const { geometry, shine } of this.figures.get(key)) {
      g.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...figureShader, vertexColors: true, toneMapped: false, uniforms: { ...own, uT: this.shared.uT, uShine: { value: shine }, uRim: { value: this.rim } } })));
    }
    this.table.add(g);
    return { g, u: own };
  }
  /** A ring of light on the floor: here the ball has to go. */
  ring(r, color) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r + 2, 2 * r + 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 }, uR: { value: r / (r + 1) } },
      vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uK, uR; varying vec2 vP; void main() { float q = length(vP); float b = exp(-pow((q - uR) / 0.07, 2.0)) * 0.9 + 0.22 * smoothstep(1.0, 0.0, q); gl_FragColor = vec4(uC * b * uK, 0.0); }',
    }));
    m.renderOrder = -1;
    this.table.add(m);
    return m;
  }
  buildSparks() {
    const g = new THREE.BufferGeometry();
    for (const [k, n] of [['position', 3], ['color', 3], ['life', 1]]) g.setAttribute(k, new THREE.BufferAttribute(this.kept.sparks.at[k], n).setUsage(THREE.DynamicDrawUsage));
    this.sparks = Object.assign(this.kept.sparks, { g });
    const p = new THREE.Points(g, new THREE.ShaderMaterial({
      ...LIGHT, vertexColors: true, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float life; varying vec4 vC; void main() { vC = vec4(color, clamp(life * 2.0, 0.0, 1.0)); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = life > 0.0 ? 900.0 / -p.z : 0.0; }',
      fragmentShader: 'varying vec4 vC; void main() { gl_FragColor = vec4(vC.rgb * vC.a * 1.4, vC.a * 0.5); }',
    }));
    p.frustumCulled = false;
    this.table.add(p);
  }
  /** It bursts into the dots it was made of. */
  burst(x, y, color, n = 46) {
    const { g, v } = this.sparks;
    const c = new THREE.Color(color);
    const at = this.view.P(x, y, 2.5);
    for (let i = 0; i < n; i++) {
      const j = this.sparks.next = (this.sparks.next + 1) % SPARKS;
      const [a, up, out] = [Math.random() * 6.3, Math.random() * 2 - 0.6, 6 + 16 * Math.random()];
      g.attributes.position.setXYZ(j, at.x + Math.cos(a), at.y + 2 * Math.random(), at.z + Math.sin(a));
      v.set([Math.cos(a) * out, 10 * up + 6, Math.sin(a) * out], j * 3);
      g.attributes.color.setXYZ(j, c.r, c.g, c.b);
      g.attributes.life.setX(j, 0.5 + 0.6 * Math.random());
    }
    this.sparks.left = 1.2;
  }
  onHit(e) {
    const color = e.def?.color || this.view.skin.palette.accent;
    this.burst(e.x, e.y, e.phase === 'fake' ? '#7f8fa8' : color, e.phase === 'hit' ? 18 : 46);
    if (!this.view.calm) this.shared.uShake.value = e.phase === 'hit' ? 0.4 : 1;
  }
  buildText() {
    const map = new THREE.CanvasTexture(this.kept.words.c);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 15), new THREE.ShaderMaterial({
      ...LIGHT, blending: THREE.AdditiveBlending, uniforms: { map: { value: map }, uK: { value: 0 }, uT: this.shared.uT },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform float uK, uT; varying vec2 vUv; void main() { vec2 p = vUv + vec2(0.012 * (1.0 - uK) * sin(vUv.y * 60.0 + uT * 30.0), 0.0); vec4 c = texture2D(map, p); gl_FragColor = vec4(c.rgb * uK * 1.1, c.a * uK * 0.8); }',
    }));
    mesh.position.copy(this.view.P(26, 54, 9)); // in front of the pot, and still within the glass: past its edge nothing could be mirrored
    mesh.renderOrder = 5;
    mesh.visible = this.kept.words.k > 0.02;
    mesh.material.uniforms.uK.value = this.kept.words.k;
    this.table.add(mesh);
    this.text = Object.assign(this.kept.words, { map, mesh });
  }
  /** Big words that float over the playfield for a moment. */
  say({ text = '', color, sec = 2 }) {
    const { c, map } = this.text;
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    const words = String(text).toUpperCase().slice(0, 48).split(' ');
    const lines = [''];
    const long = Math.max(11, Math.ceil(words.join(' ').length / 2) + 1);
    for (const w of words) if ((lines.at(-1) + ' ' + w).trim().length <= long || !lines.at(-1)) lines[lines.length - 1] = (lines.at(-1) + ' ' + w).trim(); else lines.push(w);
    const font = this.view.skin.playfield.font;
    // black sends no light, but takes some from what is behind: the letters stand out from a bright table
    const shade = x.createRadialGradient(512, 192, 40, 512, 192, 500);
    shade.addColorStop(0, 'rgba(0,0,0,1)');
    shade.addColorStop(0.6, 'rgba(0,0,0,0.8)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    x.save();
    x.translate(0, 192 * (1 - 0.7));
    x.scale(1, 0.7);
    x.fillStyle = shade;
    x.fillRect(0, -80, c.width, c.height + 160);
    x.restore();
    x.shadowColor = x.fillStyle = `#${new THREE.Color(color || this.view.skin.palette.accent).getHexString()}`;
    x.shadowBlur = 22;
    const high = Math.min(150, 330 / lines.length);
    lines.forEach((l, i) => label(x, l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * high, high * 0.92, { font, fit: c.width * 0.94 }));
    map.needsUpdate = true;
    this.text.left = sec;
  }

  // ---- the glass, and what hangs over it ----------------------------------------
  buildOverlay(root) {
    const mesh = this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...OVER, uniforms: this.shared,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D map; uniform float uT, uLines, uShake; varying vec2 vUv;
        ${NOISE}
        void main() {
          vec2 p = vUv;
          p.x += uShake * 0.012 * (dice(vec2(floor(vUv.y * 40.0), floor(uT * 30.0))) - 0.5);
          vec4 c = texture2D(map, p);
          c += 0.13 * texture2D(map, p + vec2(0.0, 0.008)); // the back of the pane mirrors as well
          float scan = 0.88 + 0.12 * sin(vUv.y * uLines * 6.2832);
          gl_FragColor = vec4(c.rgb * scan * ${GAIN.toFixed(2)}, min(1.0, c.a) * ${VEIL.toFixed(2)});
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 40;
    mesh.layers.set(LAYER);
    mesh.onBeforeRender = (renderer, scene, camera) => this.draw(renderer, camera);
    root.add(mesh);
  }
  /** what: 'all', 'ghosts' (without the glass and the monitor) or 'none' (the bare table). The ball hits them all the same. */
  show(what) {
    this.kept.show = what;
    this.overlay.visible = what !== 'none';
    for (const m of this.hardware) m.visible = what === 'all';
  }
  buildHardware(root) {
    const { view } = this;
    const { glass, monitor, n } = this.optics;
    const add = (m, order = 0) => { m.layers.set(LAYER); m.renderOrder = order; root.add(m); this.hardware.push(m); return m; };
    const quad = (x0, x1, [a, b]) => {
      const g = new THREE.BufferGeometry().setFromPoints([view.P(x0, ...a), view.P(x1, ...a), view.P(x1, ...b), view.P(x0, ...b)]);
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      return g;
    };
    const [x0, x1] = [0.3, view.W - 0.3];
    const steel = view.mat({ color: '#8c919b', roughness: 0.3, metalness: 1 }, {}, 'chrome');
    const black = view.mat({ color: '#15161c', roughness: 0.45 }, {}, 'plastic');
    const edge = new THREE.MeshBasicMaterial({ color: new THREE.Color(view.skin.palette.accent2).multiplyScalar(0.25), transparent: true, opacity: 0.35 });
    const bar = (a, b, r, mat) => add(new THREE.Mesh(rod([a, b], r, { seg: 8 }), mat));

    // the pane: light caught in its edges, and a sheen across it
    const corner = (x, [y, z]) => view.P(x, y, z);
    const pane = [corner(x0, glass[0]), corner(x1, glass[0]), corner(x1, glass[1]), corner(x0, glass[1])];
    pane.forEach((p, i) => bar(p, pane[(i + 1) % 4], 0.09, edge));
    add(new THREE.Mesh(quad(x0, x1, glass), new THREE.ShaderMaterial({
      ...LIGHT, depthTest: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: this.rim } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uC; varying vec2 vUv; void main() { float b = vUv.x + vUv.y * 0.45; float s = smoothstep(0.24, 0.3, b) * smoothstep(0.42, 0.36, b) + 0.6 * smoothstep(0.46, 0.48, b) * smoothstep(0.52, 0.5, b); gl_FragColor = vec4(uC * (0.004 + 0.011 * s), 1.0); }',
    })), 30);

    // the monitor: only a frame and its light, so that nothing is hidden from where the camera may go
    const m0 = [x0, x1].map((x) => corner(x, monitor[0]));
    const m1 = [x0, x1].map((x) => corner(x, monitor[1]));
    for (const [a, b] of [m0, m1, [m0[0], m1[0]], [m0[1], m1[1]]]) bar(a, b, 0.55, black);
    const own = { ...this.shared, uN: { value: new THREE.Vector3(0, n[1], -n[0]) }, uOn: { value: 0 }, uD: { value: 0 } };
    own.uD.value = own.uN.value.dot(corner(28, glass[0]));
    this.power = own.uOn;
    add(new THREE.Mesh(quad(x0, x1, monitor), new THREE.ShaderMaterial({
      ...OVER, depthTest: true, side: THREE.DoubleSide, uniforms: own,
      vertexShader: `
        uniform vec3 uN; uniform float uD; varying vec4 vAt; varying vec2 vUv;
        void main() {
          vec3 there = position - 2.0 * (dot(position, uN) - uD) * uN; // its mirror image, in the picture on the table
          vAt = projectionMatrix * modelViewMatrix * vec4(there, 1.0);
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform float uOn; varying vec4 vAt; varying vec2 vUv;
        void main() {
          vec2 p = vAt.xy / vAt.w * 0.5 + 0.5;
          vec3 c = vAt.w > 0.0 && p == clamp(p, 0.0, 1.0) ? texture2D(map, p).rgb : vec3(0.0);
          vec3 dark = vec3(0.012, 0.016, 0.03) * (0.6 + 0.4 * sin(vUv.y * 420.0));
          gl_FragColor = vec4(dark + c * uOn * 1.2, 0.35);
        }`,
    })), 41);
    for (const s of [0, 1]) { // it stands on the rails at the back, and the pane hangs from it on two wires
      const x = s ? view.W + 2.2 : -2.2;
      const [low, high] = [corner(x, monitor[1]), corner(x, monitor[0])];
      const mid = low.clone().lerp(high, 0.45);
      bar(view.P(x, monitor[1][0] + 1, 3.6), low, 0.42, steel);
      bar(view.P(x, monitor[1][0] - 9, 3.6), mid, 0.3, steel);
      for (const [a, b] of [[low, m1[s]], [mid, m0[s].clone().lerp(m1[s], 0.55)]]) bar(a, b, 0.3, steel);
      bar(m0[s], pane[s], 0.05, steel);
    }
  }

  // ---- every picture ------------------------------------------------------------
  /** Once in every frame, whoever asks first. */
  update(dt, t) {
    if (!this.ready) this.warm();
    if (t === this.t) return;
    this.t = t;
    this.shared.uT.value = t % 600;
    this.shared.uShake.value = Math.max(0, this.shared.uShake.value - dt * 4);
    const s = this.sparks;
    if (s.left > 0) {
      s.left -= dt;
      const { position: p, life } = s.g.attributes;
      for (let j = 0; j < SPARKS; j++) {
        if (life.array[j] <= 0) continue;
        life.array[j] -= dt;
        s.v[j * 3 + 1] -= 22 * dt;
        for (let i = 0; i < 3; i++) p.array[j * 3 + i] += s.v[j * 3 + i] * dt;
      }
      for (const a of [p, life, s.g.attributes.color]) a.needsUpdate = true;
    }
    const w = this.text;
    w.left = Math.max(0, w.left - dt);
    w.k += ((w.left > 0 ? 1 : 0) - w.k) * Math.min(1, dt * 9);
    w.mesh.visible = w.k > 0.02;
    w.mesh.material.uniforms.uK.value = w.k;
  }
  /** Makes the shaders in the background, also those of ghosts still to come. The view's own warm() does not see this scene. */
  warm() {
    this.ready = true;
    const { renderer, camera } = this.view;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.compileAsync(this.scene, camera);
    renderer.setRenderTarget(was);
  }
  draw(renderer, camera) {
    const { table, target, size, view } = this;
    const world = view.field.matrixWorld;
    table.matrix.copy(world);
    if (this.text.mesh.visible) this.text.mesh.quaternion.setFromRotationMatrix(world).invert().multiply(camera.quaternion);
    renderer.getDrawingBufferSize(size).multiplyScalar(FINE).floor();
    if (target.width !== size.x || target.height !== size.y) target.setSize(Math.max(8, size.x), Math.max(8, size.y));
    this.shared.uLines.value = Math.min(230, size.y / 4);
    const was = renderer.getRenderTarget();
    const { autoUpdate } = renderer.shadowMap;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setClearColor(this.clear, alpha);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = autoUpdate;
    this.power.value = 1;
  }
  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.text.map.dispose();
    this.target.dispose();
  }
}
