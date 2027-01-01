// Three.js renderer for the table. Builds all meshes from `layout` + the active
// skin, then each frame mirrors the physics state (balls, flippers, bumper hits,
// drop targets, spinner, plunger, lamps) onto them. Where the camera stands is in cameras.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Cameras } from './cameras.js';
import { Draw, Glow, Screen } from './glow.js';
import { Pace, TIERS, detect, ladder, samples } from './quality.js';
import { described, host } from './host.js';
import { Fx } from './fx.js';
import { Smoke } from './smoke.js';
import { Balls } from './ball.js';
import { FINISHES } from './grain.js';
import { pbrSet, DEFAULT_FINISH, forgetTextures } from './pbr.js';
import { HARDWARE, assemble, place, relief } from './detail.js';
import { STILL } from './ground.js';
import { whenLost } from './lost.js';
import { Scoreboard, forgetPaint } from './scoreboard.js';
import { PARTS } from './parts/index.js';
import { buildBackbox, buildPane, buildWorld, glassAt } from './parts/cabinet.js';
import { RENDER } from './elements/index.js';
import { roomFor } from './rooms/index.js';

// How the picture is exposed: paper and white plastic come out just white, and only what shines by itself is brighter than
// that. Light spreads from there into the picture around it, but not from anything that is merely lit, or it would veil the art.
const EXPOSURE = 1.4; // on top of the skin's own
const MAX_WHITE = 0.9; // the most of the key light, after exposure, that a part may send back (see mat())
const GLOW = 1.3; // from this brightness on, after exposure, light spreads
const GLOW_SCALE = 0.6;
const ROOM = 0.015; // how bright the room around the machine may be
const CEILING = 0.8; // the light overhead that the ball mirrors
const FLASH = 1.4; // how much light flash() adds
const CLOSE = new Set(['ball', 'follow', 'chase', 'drain']); // cameras that show the ball large
const VIGNETTE = 0.3; // how much darker the corners of the picture are than its middle
const LEAP = 15; // cm: a ball that is further away than that in the next picture has come through a tunnel
const SMALL = 56; // pixels: a ball whose radius in the picture is less has its mirror drawn less often, down to a side for every third picture
const DRAFT = 30; // the layer of what a picture of the half-built table shows: see draft()

export class View extends Cameras {
  /** tier: 'high', 'mid' or 'low' (see quality.js) for a player who has chosen; else the device says which it is. */
  constructor(el, { game, physics, lamps, layout, bus, tier = null }) {
    super({ game, physics, layout });
    this.el = el;
    this.lamps = lamps;
    this.bus = bus;
    this.skin = null;
    this.quality = { shadows: true, bloom: true, reflections: true, glass: true, pbr: true };
    this.drawn = 0; // when the last picture was drawn
    this.pictures = 0; // how many there have been
    this.drafts = 0; // and how many of the table while it was built: see draft()
    this.ballMeshes = new Map();
    this._w = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._gc = new THREE.Color();
    this.dyn = {};
    this.getImage = () => null; // machine art lookup (set by play.js)
    this.gi = { level: 1, target: 1, color: null }; // general illumination, dimmed / tinted by story chapters
    this.tape = []; // last few seconds of ball + flipper positions, for the drain replay
    this.shown = []; // the balls in the picture: those on the table, or during a replay the ones on the tape. Whatever is drawn on or around a ball goes by these
    this.taped = 0; // how many seconds they are
    this.board = new Scoreboard(game);
    this.flashing = { left: 0, dur: 1, color: new THREE.Color() };
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    this.calm = still.matches;
    still.addEventListener('change', () => { this.calm = still.matches; });

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })); // smooth edges come from buildComposer()
    r.toneMapping = THREE.NeutralToneMapping; // colours stay what the skin says they are
    r.shadowMap.enabled = true;
    el.appendChild(r.domElement);
    r.info.autoReset = false; // what a picture costs is counted over all its passes: see render()
    this.host = host(r.getContext());
    this.device = detect(this.host);

    this.scene = new THREE.Scene();
    const surroundings = () => { // the light of a bright room, that every surface mirrors a little
      const [maker, room] = [new THREE.PMREMGenerator(r), new RoomEnvironment()];
      this.scene.environment = maker.fromScene(room, 0.04).texture;
      maker.dispose();
      room.dispose();
    };
    surroundings();
    whenLost(r.domElement, () => {
      surroundings();
      forgetPaint();
      this.setSkin(this.skin);
      this.gone = []; // there is nothing left of the old table to free
      bus.emit('skin', { skin: this.skin });
      this.warm();
      this.update(0);
    });
    this.side = 0; // the side of the ball's mirror to draw next
    this.setTier(tier);
    this.anisotropy = r.capabilities.getMaxAnisotropy();
    this.stocks = new Map(); // materials that parts share: see stock(), still(), fasten()
    this.stills = new Map();
    this.fasteners = new Map();
    this.gone = []; // what is thrown away after the next picture: see disposeGroup()

    this.scene.add(this.tiltGroup);
    this.field = new THREE.Group(); // plugins add here (table-local coords via P())
    this.tiltGroup.add(this.field);
    this.tableRoot = new THREE.Group();
    this.field.add(this.tableRoot);
    this.world = new THREE.Group(); // skin-built stuff outside the tilt (cabinet legs, floor, backbox)
    this.scene.add(this.world);

    this.fx = new Fx(this);
    this.air = new Smoke(this);
    this.matter = new Balls(this);

    this.composer = null;
    this.toastEl = document.getElementById('toast');
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    bus.on('*', (e) => this.onEvent(e), 'view');
  }

  // ---- how much this device is asked to draw -----------------------------------
  /**
   * 'high', 'mid' or 'low', or nothing for what the device is by itself. It takes effect with the next setSkin(); what the
   * player has set in the menu (smooth edges, texture detail, resolution) is put over it by whoever knows about that.
   */
  setTier(name = null) {
    const t = (this.tier = TIERS[name] || TIERS[this.device]);
    this.chosen = TIERS[name] ? name : null;
    Object.assign(this.quality, { smooth: t.smooth, texRes: t.texRes });
    // live mirror reflections for the chrome ball: a cube camera that follows the main ball
    if (this.cubeRT?.width !== t.mirror) {
      const old = this.cubeRT;
      if (old) { this.scene.remove(this.cubeCam); this.gone.push(() => old.dispose()); }
      this.cubeRT = new THREE.WebGLCubeRenderTarget(t.mirror, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      this.cubeCam = new THREE.CubeCamera(0.5, 400, this.cubeRT);
      this.cubeCam.children.forEach((c) => c.layers.enable(1));
      this.scene.add(this.cubeCam);
      this.mirrored = null;
    }
    const round = this._bg; // the balls are made as finely as the tier says
    this._bg = null;
    if (round) {
      for (const b of this.ballMeshes.values()) if (b.geometry === round) b.geometry = this.ballGeo();
      round.dispose();
    }
    this.govern();
  }
  /**
   * Leave the resolution to the game: it begins as fine as the tier allows, and gets coarser if the pictures come too late.
   * at: the step where it ended the last time, on a device that has been here before.
   */
  govern(at = 0) {
    const most = Math.min(window.devicePixelRatio || 1, this.tier.dpr);
    this.steps = ladder(most, (window.devicePixelRatio || 1) >= 2 ? 0.75 : 1);
    this.pacing = new Pace(this.steps.length, at);
    this.step(this.pacing.at, false);
  }
  /** What this device is and what it is asked to draw just now, for the site's counts of how well it keeps up (see meter.js). */
  about() {
    // own: the player has picked the detail or the resolution. held: a coarser picture was no help, so it is slow for another reason
    return { tier: this.tier.name, own: !!this.chosen || !this.pacing, dpr: this.quality.dpr, held: !!this.pacing?.done, ...described(this.host, this.renderer.domElement) };
  }
  /** Take a step of the ladder. */
  step(i, tell = true) {
    const s = this.steps[i];
    this.quality.dpr = s.dpr;
    this.lean = s.lean;
    if (!tell) return;
    this.resize();
    this.bus.emit('pace', { step: i, steps: this.steps.length, ...s });
  }

  // ---- skin / table build ---------------------------------------------------
  /** Dress the table in a skin: everything is built anew. */
  setSkin(skin) {
    for (const steps = this.skinSteps(skin); !steps.next().done;);
  }
  /**
   * The same, one kind of part at a time. After each it says how far the table is, up to 1 when all of it stands, and
   * whoever asked may show what there is so far with draft(). shown: they will, so the pieces that become one shape only
   * at the very end (see finish()) are put up for the time being.
   */
  *skinSteps(skin, shown = false) {
    const mine = (this.latest = {}); // if another build begins while this one is between two steps, this one gives up
    this.skin = skin;
    // written anew from its numbers: a text of the machine's own could make the page load something, even one that CSS takes for a colour
    document.documentElement.style.setProperty('--ui', `#${new THREE.Color(skin.palette.ui || skin.palette.accent).getHexString()}`);
    this.pbrOn = this.quality.pbr !== false && skin.render?.pbr !== false;
    this.coated = this.pbrOn && this.tier.coat > 0; // clear lacquer over the plastics
    this.lacquered = this.pbrOn && this.tier.coat > 1; // and over the playfield's paint
    if (this.texRes !== this.quality.texRes) forgetTextures(); // made for another texture detail
    this.texRes = this.quality.texRes;
    const balls = this._faces || (this._bm ? [this._bm] : []);
    if (balls.length) this.gone.push(() => { for (const b of balls) for (const t of [b.map, b.roughnessMap, b]) t?.dispose(); });
    this._bm = this._faces = null; // made anew for this skin and quality when it is needed
    const lt = skin.lighting;
    const q = skin.render || {};
    this.pixelScale = q.pixelScale || 1;
    this.shadowsOn = q.shadows !== false && this.quality.shadows;
    this.renderer.shadowMap.enabled = this.shadowsOn;
    this.renderer.toneMappingExposure = this.exposure = (lt.exposure ?? 1) * EXPOSURE;
    this.scene.environmentIntensity = lt.env ?? 0.8;
    this.renderer.domElement.style.imageRendering = this.pixelScale < 1 ? 'pixelated' : 'auto';
    this.buildBackground(lt.background);
    this.buildLights(lt);
    for (const far of this.tableSteps(shown)) {
      yield far;
      if (this.latest !== mine) return;
    }
    buildWorld(this);
    buildBackbox(this);
    this.room = roomFor(this); // a real one around the machine, if the skin has one
    this.world.traverse((o) => { if (o.material?.map === this.bbTex) this.screen = o; });
    buildPane(this);
    this.buildComposer();
    this.resize();
    if (this.ghost) { // nobody needs a picture of a table that is being built any more
      this.ghost.matcap.dispose();
      this.ghost.dispose();
      this.ghost = null;
    }
  }

  buildBackground([top, bottom]) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 256;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background?.dispose?.();
    this.scene.background = t;
    const { r, g: green, b } = new THREE.Color(bottom);
    this.scene.backgroundIntensity = Math.min(1, ROOM / (0.2126 * r + 0.7152 * green + 0.0722 * b));
  }

  buildLights(lt) {
    if (this.lightGroup) {
      this.scene.remove(this.lightGroup);
      this.tiltGroup.remove(this.fieldLights);
      this.keyLight.dispose(); // its shadow map
    }
    this.lightGroup = new THREE.Group();
    this.fieldLights = new THREE.Group();
    this.tiltGroup.add(this.fieldLights);
    this.scene.add(this.lightGroup);
    this.ambient = new THREE.AmbientLight(lt.ambient.color, lt.ambient.intensity);
    this.lightGroup.add(this.ambient);
    const k = (this.keyLight = new THREE.DirectionalLight(lt.key.color, lt.key.intensity));
    k.position.set(...lt.key.pos);
    k.castShadow = this.shadowsOn;
    k.shadow.mapSize.setScalar(this.tier.shadow);
    const sc = k.shadow.camera;
    sc.left = -45;
    sc.right = 45;
    sc.top = 75;
    sc.bottom = -75;
    sc.near = 10;
    sc.far = 260;
    k.shadow.bias = -0.0005;
    k.shadow.normalBias = 0.03;
    this.lightGroup.add(k);
    // photo-studio softboxes that only the ball's reflection camera can see (layer 1): bright panels and strips give the
    // steel its hard white highlights, and a neon tube in the machine's colour the line of a horizon
    if (this.reflectors) { this.scene.remove(this.reflectors); this.disposeGroup(this.reflectors); }
    const rg = (this.reflectors = new THREE.Group());
    const kc = new THREE.Color(lt.key.color);
    const ac = new THREE.Color(this.skin.palette.accent);
    const panel = (w, h, pos, look, color, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false }));
      m.position.set(...pos);
      m.lookAt(...look);
      m.layers.set(1);
      rg.add(m);
    };
    panel(150, 70, [0, 95, -10], [0, 0, -10], kc, 3.2);
    panel(7, 90, [-70, 45, 0], [0, 10, 0], new THREE.Color('#ffffff'), 3.0);
    panel(7, 90, [70, 45, 0], [0, 10, 0], new THREE.Color('#ffffff'), 2.2);
    panel(216, 3, [0, 40, 110], [0, 10, 0], ac, 2.6);
    // and above them a ceiling, lightest overhead: in a room that is dark all over, the ball would be a black hole on a dark table
    const dome = new THREE.SphereGeometry(300, 24, 16);
    const { array } = dome.attributes.position;
    dome.setAttribute('color', new THREE.BufferAttribute(array.map((_, i) => Math.max(0, array[i - (i % 3) + 1] / 300) ** 1.5), 3));
    const ceiling = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ color: kc.clone().multiplyScalar(CEILING), vertexColors: true, side: THREE.BackSide, toneMapped: false }));
    ceiling.layers.set(1);
    rg.add(ceiling);
    this.scene.add(rg);
    this.pointLights = [];
    for (const l of lt.lights || []) {
      const p = new THREE.PointLight(this.gi.color || l.color, l.intensity, l.distance, 2); // a chapter that has coloured the table's light goes on
      p.position.copy(this.P(l.pos[0], l.pos[1], l.pos[2]));
      this.fieldLights.add(p);
      this.pointLights.push({ light: p, base: l.intensity, color: new THREE.Color(l.color) });
    }
  }

  buildComposer() {
    const old = this.composer;
    if (old) this.gone.push(() => { for (const o of [...old.passes, old]) o.dispose(); });
    const c = new EffectComposer(this.renderer);
    c.renderTarget2.samples = this.samples(); // the one that the scene is drawn into: no stair steps on wires and bevels
    c.addPass(new Draw(this.scene, this.camera));
    const b = this.skin.lighting.bloom || { strength: 0, radius: 0, threshold: 1 };
    this.bloom = new Glow(b.strength * GLOW_SCALE, b.radius, Math.max(b.threshold, GLOW / this.exposure), this.tier.glow);
    this.glow();
    c.addPass(this.bloom);
    c.addPass(new Screen(this.bloom, this.pixelScale === 1 && this.skin.render?.vignette !== false ? VIGNETTE : 0));
    this.composer = c;
  }

  /** How many samples smooth the edges, in a window of this size. */
  samples() {
    if (!this.quality.smooth || this.pixelScale !== 1) return 0;
    const dpr = this.pacing ? this.steps[0].dpr : this.quality.dpr;
    return samples((this.el.clientWidth || window.innerWidth) * (this.el.clientHeight || window.innerHeight) * dpr * dpr);
  }

  /** Light spreads from what shines, if the skin and the player want it. */
  glow() {
    this.bloom.enabled = this.quality.bloom && this.skin.render?.bloom !== false && this.bloom.strength > 0;
  }

  /**
   * Material from a skin spec. The third argument is its finish: one of FINISHES in grain.js, or the name of a skin material
   * ('rail') for whatever finish that has. The spec can also say it itself: { color, finish, grain } (grain: 2 = twice as coarse).
   * extra.relief lays a drawing from view.relief() over it instead.
   */
  mat(spec, { relief: drawn = null, ...extra } = {}, key = null) {
    const s = spec || { color: '#888' };
    const emissive = s.emissive ? new THREE.Color(s.emissive) : new THREE.Color(0x000000);
    const finish = s.finish !== undefined ? s.finish : key ? this.skin.finishes?.[key] ?? DEFAULT_FINISH[key] ?? (FINISHES.includes(key) ? key : null) : null;
    const set = !this.pbrOn ? drawn && { map: drawn.map } : drawn || (finish ? pbrSet(finish, this.quality.texRes, this.anisotropy, s.grain ?? 1) : null);
    const glossy = s.clearcoat != null || (s.metalness ?? 0) < 0.5 && (s.roughness ?? 0.5) < 0.45;
    const Mat = glossy && this.coated ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const color = new THREE.Color(s.color);
    const lum = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
    const most = MAX_WHITE / ((this.skin.lighting.key.intensity || 1) * this.exposure);
    if (lum > most) color.multiplyScalar(most / lum);
    const m = new Mat({
      color,
      roughness: s.roughness ?? 0.5,
      metalness: s.metalness ?? 0,
      emissive,
      emissiveIntensity: s.emissive ? s.emissiveIntensity ?? 0.5 : 0,
      transparent: s.opacity != null && s.opacity < 1,
      opacity: s.opacity ?? 1,
      ...set,
      ...(set && s.emissive && { emissiveMap: set.map }),
      ...extra,
    });
    if (glossy && this.coated) {
      m.clearcoat = s.clearcoat ?? 0.6;
      m.clearcoatRoughness = 0.08;
    }
    return m;
  }
  /** The skin's material `name` ('rail'), one and the same for every part that asks: what shares it is drawn in one go. `finish` as in mat(). */
  stock(name, finish = name) {
    const key = name + '/' + finish;
    if (!this.stocks.has(key)) this.stocks.set(key, this.mat(this.skin.materials[name] || this.skin.materials.rail, {}, finish));
    return this.stocks.get(key);
  }
  /** The machine's own little picture (EMBLEMS in draw.js). */
  get emblem() {
    return this.skin.emblem || 'star';
  }
  /** relief() of detail.js at the player's texture detail. null when surface detail is off, unless something is printed on it: mat() keeps that. */
  relief(key, opts, paint) {
    return this.pbrOn || opts.colour ? relief(key, { ...opts, detail: this.quality.texRes / 1024, anisotropy: this.anisotropy }, paint) : null;
  }

  /** Add a piece that never moves. All that share a material become one mesh, so detail costs no draw calls. `at` and `turn` as in place(). */
  still(geometry, material, at = null, turn = null, shadow = true) {
    const key = material.uuid + shadow;
    if (!this.stills.has(key)) this.stills.set(key, { shadow, pieces: [] });
    this.stills.get(key).pieces.push([geometry, material, at || turn ? (at?.isMatrix4 ? at : place(at, turn)) : null]);
  }
  /** Put down a screw, acorn nut, nut or rivet (HARDWARE in detail.js) of radius r. `turn` tilts it away from upright. */
  fasten(kind, at, r = 0.26, turn = null) {
    if (!this.fasteners.has(kind)) this.fasteners.set(kind, []);
    this.fasteners.get(kind).push(place(at, turn || [0, (at.x * 7 + at.z * 13) % 6.28, 0], r));
  }
  /** After every part has been built: draw the still pieces and the hardware. */
  finish(root) {
    const put = []; // what stands still and lets no light through is what shades the wood around it: see ground.js
    for (const { shadow, pieces } of this.stills.values()) put.push(...assemble(pieces, { shadow }).children);
    if (put.length) root.add(...put);
    for (const [kind, list] of this.fasteners) {
      const h = HARDWARE[kind];
      const mat = this.mat(this.skin.materials.rail, { relief: h.relief && this.relief(...h.relief) }, 'chrome');
      const mesh = new THREE.InstancedMesh(h.shape(), mat, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.receiveShadow = true;
      root.add(mesh);
      put.push(mesh);
    }
    for (const o of put) if (!o.material.transparent && o.material.opacity === 1) o.layers.enable(STILL);
    this.castAsOne(root, put.filter((o) => o.castShadow && !o.isInstancedMesh && o.material.side === THREE.FrontSide));
  }

  /**
   * The still pieces are some twenty shapes, one for each material, but a shadow has no material: one shape casts it for all
   * of them. It has corners only for the shadow's own pass, and in the picture itself there is nothing of it.
   */
  castAsOne(root, meshes) {
    if (!this.shadowsOn || meshes.length < 2) return;
    const g = mergeGeometries(meshes.map(({ geometry: { index, attributes: { position } } }) => new THREE.BufferGeometry().setIndex(index).setAttribute('position', position)));
    if (!g) return;
    g.setDrawRange(0, 0);
    const one = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'Shadows', vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main() { discard; }', colorWrite: false, depthWrite: false }));
    one.castShadow = true;
    one.onBeforeShadow = () => g.setDrawRange(0, Infinity);
    one.onAfterShadow = () => g.setDrawRange(0, 0);
    for (const o of meshes) o.castShadow = false;
    root.add(one);
  }

  /** Throw a group away, but only after the next picture: a shader that the new table has in common with the old one stays compiled. */
  disposeGroup(g) {
    this.gone.push(() => g.traverse((o) => {
      o.geometry?.dispose?.();
      if (o.material) [].concat(o.material).forEach((m) => { if (m.userData?.ownMap) m.map?.dispose?.(); m.dispose?.(); });
      if (o.isInstancedMesh) o.dispose(); // the places and colours of its copies
      o.customDepthMaterial?.dispose();
    }));
  }

  /** Put up the still pieces and the hardware that have come since the last time, as shapes of their own: finish() wants the pieces as they are. */
  sketch(draft) {
    const plain = (draft.userData.plain ||= new THREE.MeshBasicMaterial());
    for (const e of this.stills.values()) {
      const fresh = e.pieces.slice(e.put || 0);
      e.put = e.pieces.length;
      if (fresh.length) draft.add(...assemble(fresh.map(([g, mat, m]) => [g.clone(), mat, m]), { shadow: false }).children);
    }
    for (const [kind, list] of this.fasteners) {
      const had = draft.userData[kind] || 0;
      draft.userData[kind] = list.length;
      if (list.length === had) continue;
      const mesh = new THREE.InstancedMesh(HARDWARE[kind].shape(), plain, list.length - had);
      for (let i = had; i < list.length; i++) mesh.setMatrixAt(i - had, list[i]);
      draft.add(mesh);
    }
  }

  /**
   * A picture of the table as far as it is built: its solid parts as shapes of light in the machine's own colour, and none
   * of its paint. Their real materials are left alone until everything is there: each needs a shader that takes a moment to
   * make, and all of them would be made again whenever a part brings one more lamp. This takes one for all.
   */
  draft() {
    const { renderer: r, scene, camera } = this;
    this.drafts++;
    if (!this.ghost) {
      // a ball that is dark where it faces you and bright around its rim: so every edge of a part shines
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgb(${Array(3).fill(Math.round(255 * (0.07 + 0.93 * (i / 16) ** 3.2))).join()})`);
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      const matcap = new THREE.CanvasTexture(c);
      matcap.colorSpace = THREE.SRGBColorSpace;
      this.ghost = new THREE.MeshMatcapMaterial({ matcap, color: this.skin.palette.ui || this.skin.palette.accent, toneMapped: false });
      this.resize();
      // seen from where the first real picture will be taken, so that the table only has to light up. That camera looks at
      // the scoreboard, which is not there yet: something stands in its place
      if (!this.screen) (this.screen = new THREE.Object3D()).position.copy(glassAt(this));
      this.camSmooth = 100;
      this.updateCamera(0);
    }
    const solid = (m) => !m.transparent && m.opacity === 1 && m.visible && m.colorWrite;
    this.tableRoot.traverse((o) => { if (o.isMesh && [].concat(o.material).every(solid)) o.layers.enable(DRAFT); });
    const [mask, shadows] = [camera.layers.mask, r.shadowMap.autoUpdate];
    camera.layers.set(DRAFT);
    scene.overrideMaterial = this.ghost;
    r.shadowMap.autoUpdate = false; // nothing in this picture takes a shadow
    r.setRenderTarget(null);
    r.render(scene, camera);
    r.shadowMap.autoUpdate = shadows;
    scene.overrideMaterial = null;
    camera.layers.mask = mask;
  }

  /** Build the table. shown: see skinSteps(). */
  *tableSteps(shown) {
    if (this.tableRoot.parent) this.gone.unshift(() => this.warm()); // before anything goes, what is out of sight in the new table takes over its shader as well
    this.tableRoot.parent?.remove(this.tableRoot);
    this.disposeGroup(this.tableRoot);
    const root = (this.tableRoot = new THREE.Group());
    this.field.add(root);
    this.stocks = new Map();
    this.stills = new Map();
    this.fasteners = new Map();
    this.dyn = { bumpers: [], slings: [], flippers: [], drops: [], standups: [], lamps: [], spinners: [], kickers: [], holes: [], magnets: [], flashers: [], toys: [], gates: [], parts: [] };
    const draft = shown ? new THREE.Group() : null; // stands in for what finish() makes
    if (draft) root.add(draft);
    const own = [...this.physics.parts.values()]; // parts from src/core/elements/, each drawn by its half in ./elements/
    const all = PARTS.length + own.length + 1;
    let done = 0;
    for (const p of PARTS) {
      p.build(this, root);
      if (draft) this.sketch(draft);
      yield ++done / all;
    }
    for (const it of own) {
      const R = RENDER[it.type];
      this.dyn.parts.push({ it, R, node: R.build(this, it, root) });
      if (draft) this.sketch(draft);
      yield ++done / all;
    }
    if (draft) {
      root.remove(draft);
      draft.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    }
    this.finish(root);
    this.ground?.bake();
    yield 1;
    // One material has one shader at a time. The one for shadows is the same for everything, and would change it back and
    // forth in every picture for pieces that bend or come in numbers: those get their own.
    root.traverse((o) => { if (o.castShadow && (o.isInstancedMesh || o.morphTargetInfluences)) o.customDepthMaterial = new THREE.MeshDepthMaterial(); });
  }

  drawBackbox(t) {
    const key = this.board.look(t, this);
    if (key == null || key === this.bbKey) return;
    this.bbKey = key;
    this.board.draw(this.bbCanvas, t, this);
    this.bbTex.needsUpdate = true;
  }

  // ---- what others may set off -----------------------------------------------
  /** All the light on the table surges once. Never more than three times a second: faster flashing can harm people. */
  flash(color = '#fff', ms = 160) {
    const f = this.flashing;
    if (this.t - (f.at ?? -1) < 0.34) return;
    Object.assign(f, { at: this.t, left: ms / 1000, dur: ms / 1000 });
    f.color.set(color);
  }
  /** Let out smoke: { amount, at, color, sec, ... }, see smoke.js. */
  smoke(opts) {
    this.air.add(opts);
  }
  toast(text, ms = 1800) {
    const t = this.toastEl;
    if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), ms);
  }

  resize() {
    const w = this.el.clientWidth || window.innerWidth;
    const h = this.el.clientHeight || window.innerHeight;
    const pr = this.quality.dpr * (this.pixelScale || 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    if (this.composer) {
      const to = this.composer.renderTarget2;
      const n = this.samples();
      if (to.samples !== n) { to.samples = n; to.dispose(); } // it is set up anew
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    this.frame(w, h);
  }
  /**
   * A device that is too slow gets a coarser picture instead of a jerky one (see Pace in quality.js). Whoever picks a
   * resolution keeps it.
   */
  pace(dt) {
    const p = this.pacing;
    if (!p || this.steps[p.at].dpr !== this.quality.dpr) return;
    const to = p.frame(dt);
    if (to != null) this.step(to);
  }

  // ---- per frame --------------------------------------------------------------
  onEvent(e) {
    this.room?.on(e);
    this.board.on(e, this.t);
  }

  updateCamera(dt) {
    super.updateCamera(dt);
    this.room?.look(this.camera);
  }
  update(dt) {
    this.t += dt;
    const t = this.t;
    const phys = this.physics;
    const gt = phys.time;
    // A game from a tape begins at the time it was played, so the machine's clock can be set back (Game.power): what the
    // picture keeps by that clock goes back with it, or a flasher lit until a time that now lies far ahead would burn on.
    if (gt < this.gtWas) {
      const by = gt - this.gtWas;
      for (const f of this.dyn.flashers || []) f.until += by;
      for (const o of this.dyn.spinners || []) o.at += by;
    }
    this.gtWas = gt;

    // record the last few seconds for the drain replay, or play them back
    let balls;
    let flips = null;
    if (this.replay) {
      const fr = this.replayStep(dt);
      balls = fr.balls;
      flips = fr.flips;
    } else {
      // the physics runs in whole steps of 1/600 s; the picture is taken in between, so balls are drawn that much further on
      const on = phys.acc;
      balls = phys.balls.map((b) => ({ id: b.id, x: b.x + b.vx * on, y: b.y + b.vy * on, z: b.z, ux: b.ux, uy: b.uy, wz: b.wz, r: b.r, ride: !!b.ride, vx: b.vx, vy: b.vy, vz: b.vz, of: b.of, was: b.was, age: gt - b.changeT, heat: b.heat, burn: b.burn }));
      this.tape.push({ balls, flips: this.dyn.flippers.map((f) => f.f.theta), dt, at: gt });
      this.taped += dt;
      while (this.taped > 4.5) this.taped -= this.tape.shift().dt;
    }
    this.shown = balls;

    // a shoved cabinet sways under the camera, backbox and all
    this.field.position.set(phys.cab.x, 0, -phys.cab.y);
    this.world.position.copy(this.field.position);

    // balls
    const seen = new Set();
    for (const b of balls) {
      let m = this.ballMeshes.get(b.id);
      if (!m) {
        m = new THREE.Mesh(this.ballGeo(), this.ballMat(b.id));
        m.userData.ball = b.id;
        if (this._faces) m.rotation.x = -0.9; // a new ball looks at the player
        m.castShadow = true;
        this.field.add(m);
        this.ballMeshes.set(b.id, m);
      }
      seen.add(b.id);
      m.position.copy(this.P(b.x, b.y, b.z));
      m.scale.setScalar(b.r / this.layout.ballRadius); // some machines let a ball grow
      m.visible = b.z > -3; // in a tunnel: out of sight. One that is dropping into a hole can still be seen
      // the ball turns with its real spin: a hard shot visibly slides before it rolls
      this._w.set(-b.uy / b.r, b.ride ? 0 : b.wz || 0, -b.ux / b.r);
      const wl = this._w.length();
      if (wl > 0.01) m.quaternion.premultiply(this._q.setFromAxisAngle(this._w.multiplyScalar(1 / wl), wl * dt * (this.replay ? this.replay.speed : phys.pace)));
      this.matter.dress(m, b, dt);
    }
    for (const [id, m] of this.ballMeshes) {
      if (!seen.has(id)) {
        this.field.remove(m);
        this.ballMeshes.delete(id);
      }
    }

    for (const p of PARTS) p.update?.(this, { dt, t, gt, flips });
    for (const p of this.dyn.parts) p.R.update?.(this, p.it, p.node, dt, t);
    // general illumination eases toward what the story asked for; a machine that tilts puts its lights out
    const gi = this.gi;
    gi.level += ((this.game.state.tilted ? 0.1 : gi.target) - gi.level) * Math.min(1, dt * 5);
    const lt = this.skin.lighting;
    const f = this.flashing;
    f.left = Math.max(0, f.left - dt);
    const surge = (f.left / f.dur) * (this.calm ? 0.25 : 1);
    this.ambient.color.set(lt.ambient.color).lerp(f.color, surge);
    this.ambient.intensity = lt.ambient.intensity * (0.22 + 0.78 * gi.level) + FLASH * surge;
    this.keyLight.intensity = lt.key.intensity * (0.3 + 0.7 * gi.level);
    this.scene.environmentIntensity = (lt.env ?? 0.8) * (0.35 + 0.65 * gi.level);

    // point lights breathe a bit with the lamps
    for (const p of this.pointLights || []) {
      p.light.intensity = p.base * (0.9 + 0.1 * Math.sin(t * 2)) * (gi.color ? Math.max(gi.level, 0.6) : gi.level);
      if (gi.color) p.light.color.lerp(this._gc.set(gi.color), Math.min(1, dt * 5));
      else p.light.color.lerp(p.color, Math.min(1, dt * 5));
    }

    this.room?.update(dt);
    this.fx.update(dt);
    this.air.update(dt);
    this.updateCamera(dt);
    this.drawBackbox(t);
    this.matter.done(dt);
  }

  ballGeo() {
    return (this._bg ||= new THREE.SphereGeometry(this.layout.ballRadius, ...this.tier.ball));
  }
  /** Mirror-polished steel: fine scratches in the roughness/colour maps make the rolling visible. */
  scratchTexture(base) {
    const W = 1024;
    const H = 512;
    const mk = (fill, line, alpha) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = fill;
      x.fillRect(0, 0, W, H);
      let seed = 99;
      const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      x.lineCap = 'round';
      for (let i = 0; i < 520; i++) {
        const px = r() * W;
        const py = r() * H;
        const len = 8 + r() * r() * 150;
        const a = r() * Math.PI;
        x.strokeStyle = line;
        x.globalAlpha = alpha * (0.3 + r() * 0.7);
        x.lineWidth = 0.5 + r() * 1.1;
        for (const ox of [-W, 0, W]) {
          x.beginPath();
          x.moveTo(px + ox, py);
          x.lineTo(px + ox + Math.cos(a) * len, py + Math.sin(a) * len);
          x.stroke();
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = 4;
      return t;
    };
    const g = Math.round(Math.min(1, base) * 255);
    const rough = mk(`rgb(${g},${g},${g})`, `rgb(${Math.min(255, g + 90)},${Math.min(255, g + 90)},${Math.min(255, g + 90)})`, 0.9);
    const color = mk('#ffffff', '#b4bcc4', 0.4);
    color.colorSpace = THREE.SRGBColorSpace;
    return { rough, color };
  }
  /**
   * Balls with faces (skin.materials.ball.faces): a painted ball with the picture on its front and its back,
   * so one of them keeps coming round as it rolls.
   */
  faceMats(spec) {
    return spec.faces.map((p) => {
      const c = document.createElement('canvas');
      c.width = 1024; // once round the ball: a quarter turn is 256
      c.height = 512;
      const x = c.getContext('2d');
      x.fillStyle = spec.color || '#ffffff';
      x.fillRect(0, 0, 1024, 512);
      const img = this.getImage?.(p);
      if (img) for (const cx of [256, 768]) x.drawImage(img, cx - 195, 61, 390, 390);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      return new THREE.MeshStandardMaterial({ roughness: spec.roughness ?? 0.3, metalness: spec.metalness ?? 0, map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: spec.glow ?? 0.4 }); // lit a little from inside, or the picture is lost in the ball's own shade
    });
  }
  /** What ball `id` is made of. Steel balls share one material; of balls with faces, each new one has the next face. */
  ballMat(id = 0) {
    if (this._faces) return this._faces[id % this._faces.length];
    if (this._bm) return this._bm;
    const spec = this.skin.materials.ball;
    if (spec.faces?.length) {
      this.useReflections = false; // it is no mirror
      this._faces = this.faceMats(spec);
      this._bm = this._faces[0];
      for (const b of this.ballMeshes.values()) b.material = this.ballMat(b.userData.ball);
      return this.ballMat(id);
    }
    const sk = this.scratchTexture(spec.roughness ?? 0.04);
    this.useReflections = this.quality.reflections !== false && this.skin.render?.reflections !== false;
    const m = (this._bm = new THREE.MeshStandardMaterial({ color: spec.color || '#ffffff', metalness: spec.metalness ?? 1, roughness: 1, roughnessMap: sk.rough, map: sk.color }));
    if (this.useReflections) {
      // A mirror looks its colour up in the picture taken around the ball. As a material's envMap, three would blur that
      // picture for every roughness there is, each time it changes, which costs more than all the rest of the table.
      m.onBeforeCompile = (sh) => {
        sh.uniforms.mirror = { value: this.cubeRT.texture };
        sh.fragmentShader = 'uniform samplerCube mirror;\n' + sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          radiance = texture(mirror, inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix), material.roughness * 3.0).rgb * 1.25;`);
      };
    }
    for (const b of this.ballMeshes.values()) b.material = m;
    return m;
  }
  /**
   * How many sides of the ball's mirror to draw anew for this picture. A ball that is small in the picture (from the player's
   * place it is some forty pixels across) gets one for every second or third picture: a side is the whole table drawn once
   * more, and nobody sees in so small a mirror that it is a fifth of a second behind.
   */
  mirrorSides() {
    const most = this.tier.sides[+CLOSE.has(this.camMode)];
    const ball = this.ballMeshes.get((this.camBall || this.physics.balls[0])?.id);
    if (CLOSE.has(this.camMode) || !ball) return most;
    const far = ball.getWorldPosition(this._w).distanceTo(this.camera.position);
    const at = (this.mirrorAt ||= this._w.clone());
    if (at.distanceTo(this._w) > LEAP) this.behind = 6; // all it mirrors is of another place: make haste
    at.copy(this._w);
    if (this.behind > 0) {
      this.behind -= most;
      return most;
    }
    const px = ((this.layout.ballRadius * ball.scale.x) / far) * (this.renderer.domElement.height / 2) / Math.tan((this.camera.fov * Math.PI) / 360); // its radius in the picture
    const share = Math.max(0.34, px / SMALL) * (this.lean ? 2 : 1); // a slow device is only asked for every other picture: see render()
    this.owed = Math.min(most, (this.owed || 0) + most * Math.min(1, share));
    const sides = Math.floor(this.owed + 1e-6);
    this.owed -= sides;
    return sides;
  }
  /** What the ball mirrors: a picture in every direction from where it is. One side of the six is drawn anew each time. */
  captureReflections(sides = 1) {
    const ball = this.ballMeshes.get((this.camBall || this.physics.balls[0])?.id);
    if (!ball?.visible) return; // none, or one that is out of sight in a tunnel
    ball.getWorldPosition(this.cubeCam.position);
    const hide = [this.fx.group, ...this.ballMeshes.values()].filter((o) => o.visible); // a spark right at the ball would fill its whole reflection
    for (const o of hide) o.visible = false;
    const { shadowMap } = this.renderer;
    const first = this.mirrored !== this._bm; // for this material: all sides, and before the main pass, which draws the shadows
    const { autoUpdate } = shadowMap;
    shadowMap.autoUpdate = first;
    if (first) {
      this.mirrored = this._bm;
      this.cubeCam.update(this.renderer, this.scene);
    } else {
      this.cubeCam.updateMatrixWorld();
      for (let i = 0; i < sides; i++) {
        this.side = (this.side + 1) % 6;
        this.renderer.setRenderTarget(this.cubeRT, this.side);
        this.renderer.render(this.scene, this.cubeCam.children[this.side]);
      }
      this.renderer.setRenderTarget(null);
    }
    shadowMap.autoUpdate = autoUpdate;
    for (const o of hide) o.visible = true;
  }
  ballPos(b) {
    return this.P(b.x, b.y, b.z);
  }
  /** General illumination: level 0..1, optional tint (story chapters dim the table or turn it blood red). */
  setGI(level = 1, color = null) {
    this.gi.target = level;
    this.gi.color = color;
  }
  /** Fire one flasher by id, or 'all', for `dur` seconds. */
  flasher(id = 'all', dur = 0.5) {
    for (const f of this.dyn.flashers || []) if (id === 'all' || f.def.id === id || f.def.group === id) f.until = this.physics.time + dur;
  }

  /** Replay the last `sec` seconds in slow motion from the drain camera. The game holds still meanwhile (see play.js). */
  startReplay(sec = 2.2, speed = 0.45) {
    let acc = 0;
    let i = this.tape.length;
    while (i > 0 && acc < sec) acc += this.tape[--i].dt;
    const frames = this.tape.slice(i).filter((f) => f.balls.length);
    if (frames.length < 20) return false;
    this.tape = []; // or the next replay could begin with this one
    this.taped = 0;
    this.replay = { frames, pos: 0, speed, cam: this.camMode };
    this.camMode = 'drain';
    this.camSmooth = 100;
    this.el.classList.add('replay');
    this.bus.emit('replay:start', {});
    return true;
  }
  stopReplay() {
    if (!this.replay) return;
    this.camMode = this.replay.cam;
    this.replay = null;
    this.camBall = null;
    this.camSmooth = 3;
    this.el.classList.remove('replay');
    this.bus.emit('replay:end', {});
  }
  replayStep(dt) {
    const rp = this.replay;
    const last = rp.frames.length - 1;
    const i = Math.min(last, Math.floor(rp.pos));
    const a = rp.frames[i];
    const b = rp.frames[Math.min(last, i + 1)];
    const k = Math.min(1, rp.pos - i); // between two recorded frames, or slow motion would stutter
    const mix = (p, q) => p + (q - p) * k;
    const at = a.at + (rp.pos - i) * a.dt; // it runs on past the last picture, or the ball would not be heard to fall
    rp.pos += (dt * rp.speed) / (a.dt || 1 / 60);
    const balls = a.balls.map((p) => {
      const q = b.balls.find((o) => o.id === p.id);
      return q && Math.hypot(q.x - p.x, q.y - p.y) < 15 ? { ...p, x: mix(p.x, q.x), y: mix(p.y, q.y), z: mix(p.z, q.z) } : p;
    });
    this.camBall = balls[balls.length - 1] || null;
    this.bus.emit('replay:frame', { t: at, speed: rp.speed, balls }); // what was heard then is heard again, see sfx.js
    if (rp.pos >= rp.frames.length + 12) this.stopReplay();
    return { balls, flips: a.flips.map((f, n) => mix(f, b.flips[n])) };
  }

  /** Have every shader made now, side by side. One by one, as things are first drawn, each would hold up a picture, some of them in mid-game. */
  warm() {
    const ball = new THREE.Mesh(this.ballGeo(), this.ballMat()); // there is none on the table yet
    this.field.add(ball);
    this.renderer.setRenderTarget(this.composer.renderTarget2); // what the scene is drawn into: for the screen they would be other ones
    const done = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.field.remove(ball);
    return done;
  }

  render() {
    const now = performance.now();
    this.pace((now - this.drawn) / 1000);
    this.drawn = now;
    this.renderer.info.reset(); // from here on it counts the draw calls and triangles of this picture
    this.ballMat();
    this.fx.keepClear(this.camera, this.renderer.domElement.width, this.renderer.domElement.height);
    this.matter.draw();
    if (this.useReflections && this.mirrored !== this._bm) this.captureReflections(); // or the first picture of a ball would show what was left in the card's memory
    // A device that has enough to do (see quality.js) draws the shadows for one picture and a side of the mirror for the next
    const odd = this.lean && this.pictures++ % 2 === 1;
    this.renderer.shadowMap.autoUpdate = !odd;
    this.composer.render();
    // after the main pass, which has drawn the shadows it needs
    const sides = this.lean && !odd ? 0 : this.mirrorSides();
    if (this.useReflections && sides) this.captureReflections(sides);
    for (const f of this.gone.splice(0)) f();
  }
}
