// Three.js renderer for the table. Builds all meshes from `layout` + the active
// skin, then each frame mirrors the physics state (balls, flippers, bumper hits,
// drop targets, spinner, plunger, lamps) onto them.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintPlayfield, PX, outlinePath } from '../skins/_paint.js';
import { Fx } from './fx.js';
import { pbrSet, disposePbrCache, DEFAULT_FINISH } from './pbr.js';
import { drawBackbox, backboxKey } from './scoreboard.js';

const OUTER = new Set(['wallL', 'arc', 'wallR']);

// how far the player may move the camera from what its mode chose
const NO_ORBIT = { yaw: 0, pitch: 0, zoom: 1 };
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2;
const PHI_MIN = 0.02; // angle from straight up: just short of looking straight down
const PHI_MAX = 1.36; // about 12 degrees above level

// Glare: under the room light white plastic and polished steel would clip to flat white, and bloom would spread
// that over the art. So parts on a brightly lit table reflect less (see mat()), and the skins' bloom is taken down.
const MAX_WHITE = 0.47; // the most of the key light, after exposure, that a part may send back
const BLOOM_SCALE = 0.5;
const FOLLOW_TURN = 3.4; // radians a second: the follow camera's fastest turn

export class View {
  constructor(el, { game, physics, lamps, layout, bus }) {
    this.el = el;
    this.game = game;
    this.physics = physics;
    this.lamps = lamps;
    this.layout = layout;
    this.bus = bus;
    this.W = layout.width;
    this.L = layout.length;
    this.tilt = (layout.tiltDeg * Math.PI) / 180;
    this.skin = null;
    this.quality = { shadows: true, bloom: true, reflections: true, glass: true, pbr: true, texRes: 1024, dpr: Math.min(window.devicePixelRatio || 1, 2) };
    this.shakeAmt = 0;
    this.t = 0;
    this.camMode = 'player';
    this.cameraModes = new Map();
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.orbit = { yaw: 0, pitch: 0, zoom: 1 }; // the player's own turn / tilt (radians) and distance, on top of any camera mode
    this.orbitNow = { ...this.orbit }; // eased towards orbit
    this._sph = new THREE.Spherical();
    this.ballMeshes = new Map();
    this._w = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._gc = new THREE.Color();
    this.dyn = {};
    this.getImage = () => null; // machine art lookup (set by main)
    this.gi = { level: 1, target: 1, color: null }; // general illumination, dimmed / tinted by story chapters
    this.tape = []; // last few seconds of ball + flipper positions, for the drain replay
    this.replay = null;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 600);
    const pm = new THREE.PMREMGenerator(r);
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    // live mirror reflections for the chrome ball: a cube camera that follows the main ball
    this.cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cubeCam = new THREE.CubeCamera(0.5, 400, this.cubeRT);
    this.scene.add(this.cubeCam);
    this.frameN = 0;

    this.tiltGroup = new THREE.Group();
    this.tiltGroup.rotation.x = this.tilt;
    this.scene.add(this.tiltGroup);
    this.field = new THREE.Group(); // plugins add here (table-local coords via P())
    this.tiltGroup.add(this.field);
    this.tableRoot = new THREE.Group();
    this.field.add(this.tableRoot);
    this.world = new THREE.Group(); // skin-built stuff outside the tilt (cabinet legs, floor, backbox)
    this.scene.add(this.world);

    this.fx = new Fx(this);
    this.initCameraModes();

    this.composer = null;
    this.flashEl = document.getElementById('flash');
    this.toastEl = document.getElementById('toast');
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    bus.on('*', (e) => this.onEvent(e), 'view');
  }

  /** table (x, y, height) → field-local position */
  P(x, y, z = 0) {
    return new THREE.Vector3(x - this.W / 2, z, -(y - this.L / 2));
  }
  /** table-local → world position (through the tilt) */
  toWorld(v) {
    return this.tiltGroup.localToWorld(v.clone());
  }

  // ---- skin / table build ---------------------------------------------------
  setSkin(skin) {
    this.skin = skin;
    this.pbrOn = this.quality.pbr !== false && skin.render?.pbr !== false;
    this._bm = this._bmSkin = null; // rebuild the ball material for this skin / quality
    const lt = skin.lighting;
    const q = skin.render || {};
    this.pixelScale = q.pixelScale || 1;
    this.shadowsOn = q.shadows !== false && this.quality.shadows;
    this.bloomOn = q.bloom !== false && this.quality.bloom && (lt.bloom?.strength ?? 0) > 0;
    this.renderer.shadowMap.enabled = this.shadowsOn;
    this.renderer.toneMappingExposure = lt.exposure ?? 1;
    this.scene.environmentIntensity = lt.env ?? 0.8;
    this.renderer.domElement.style.imageRendering = this.pixelScale < 1 ? 'pixelated' : 'auto';
    this.buildBackground(lt.background);
    this.buildLights(lt);
    this.buildTable();
    this.buildWorld();
    this.buildBackbox();
    this.buildComposer();
    this.resize();
    document.documentElement.style.setProperty('--ui', skin.palette.ui || skin.palette.accent);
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
  }

  buildLights(lt) {
    if (this.lightGroup) {
      this.scene.remove(this.lightGroup);
      this.tiltGroup.remove(this.fieldLights);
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
    k.shadow.mapSize.set(2048, 2048);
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
    // photo-studio softboxes that only the ball's reflection camera can see (layer 1): bright
    // panels and strips give the steel its hard white highlights and horizon lines
    if (this.reflectors) { this.scene.remove(this.reflectors); this.reflectors.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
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
    panel(120, 10, [0, 40, 110], [0, 10, 0], ac, 1.6);
    this.scene.add(rg);
    this.cubeCam.children.forEach((c) => c.layers.enable(1));
    this.pointLights = [];
    for (const l of lt.lights || []) {
      const p = new THREE.PointLight(l.color, l.intensity, l.distance, 2);
      p.position.copy(this.P(l.pos[0], l.pos[1], l.pos[2]));
      this.fieldLights.add(p);
      this.pointLights.push({ light: p, base: l.intensity, color: new THREE.Color(l.color) });
    }
  }

  buildComposer() {
    this.composer?.dispose?.();
    const c = new EffectComposer(this.renderer);
    c.addPass(new RenderPass(this.scene, this.camera));
    const b = this.skin.lighting.bloom || { strength: 0, radius: 0, threshold: 1 };
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), b.strength * BLOOM_SCALE, b.radius, b.threshold);
    this.bloom.enabled = this.bloomOn;
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    this.composer = c;
  }

  /** Material from a skin spec. `key` (e.g. 'rail') picks the default PBR finish; skins can override via skin.finishes. */
  mat(spec, extra = {}, key = null) {
    const s = spec || { color: '#888' };
    const emissive = s.emissive ? new THREE.Color(s.emissive) : new THREE.Color(0x000000);
    const finish = s.finish !== undefined ? s.finish : key ? (this.skin.finishes?.[key] ?? DEFAULT_FINISH[key]) : null;
    const set = this.pbrOn && finish ? pbrSet(finish, this.quality.texRes, this.renderer.capabilities.getMaxAnisotropy()) : null;
    const glossy = s.clearcoat != null || (s.metalness ?? 0) < 0.5 && (s.roughness ?? 0.5) < 0.45;
    const Mat = glossy ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const color = new THREE.Color(s.color);
    const lum = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
    const most = MAX_WHITE / ((this.skin.lighting.key.intensity || 1) * (this.skin.lighting.exposure ?? 1));
    if (lum > most) color.multiplyScalar(most / lum);
    const m = new Mat({
      color,
      roughness: s.roughness ?? 0.5,
      metalness: s.metalness ?? 0,
      emissive,
      emissiveIntensity: s.emissive ? s.emissiveIntensity ?? 0.5 : 0,
      transparent: s.opacity != null && s.opacity < 1,
      opacity: s.opacity ?? 1,
      ...extra,
    });
    if (glossy && this.pbrOn) {
      m.clearcoat = s.clearcoat ?? 0.6;
      m.clearcoatRoughness = 0.08;
    }
    if (set) {
      m.map = set.map;
      m.normalMap = set.normalMap;
      m.normalScale = new THREE.Vector2(1, 1);
      m.roughnessMap = set.roughnessMap;
    }
    return m;
  }

  disposeGroup(g) {
    g.traverse((o) => {
      o.geometry?.dispose?.();
      if (o.material) [].concat(o.material).forEach((m) => { if (m.userData?.ownMap) m.map?.dispose?.(); m.dispose?.(); });
    });
  }

  buildTable() {
    this.tableRoot.parent?.remove(this.tableRoot);
    this.disposeGroup(this.tableRoot);
    const root = (this.tableRoot = new THREE.Group());
    this.field.add(root);
    const M = this.skin.materials;
    const { layout, W, L } = this;
    const tmp = new THREE.Object3D();
    this.dyn = { bumpers: [], slings: [], flippers: [], drops: [], standups: [], lamps: [], spinners: [], kickers: [], holes: [], magnets: [], flashers: [], toys: [] };

    // playfield
    const cv = document.createElement('canvas');
    cv.width = W * PX;
    cv.height = L * PX;
    paintPlayfield(cv.getContext('2d'), this.skin, layout);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const shape = new THREE.Shape(layout.outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const pg = new THREE.ShapeGeometry(shape);
    const uv = pg.attributes.uv;
    const ps = pg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / W, ps.getY(i) / L);
    pg.rotateX(-Math.PI / 2);
    pg.translate(-W / 2, 0, L / 2);
    // the glassy shine (Customize → Glass shine) is kept faint: seen from the far end, the key light mirrors in it
    const glass = this.quality.glass;
    const pfm = new THREE.MeshPhysicalMaterial({ map: tex, roughness: glass ? 0.7 : 0.9, metalness: 0.0, specularIntensity: glass ? 0.25 : 0.2 });
    pfm.userData.ownMap = true;
    this.dyn.playfield = pfm;
    if (this.pbrOn) {
      // lacquer over a faintly scuffed, micro-grained base
      const set = pbrSet('playfield', this.quality.texRes, this.renderer.capabilities.getMaxAnisotropy());
      pfm.clearcoat = glass ? 0.1 : 0;
      pfm.clearcoatRoughness = 0.06;
      pfm.roughnessMap = set.roughnessMap;
      pfm.normalMap = set.normalMap;
      pfm.normalScale.set(0.15, 0.15);
      for (const t of [set.roughnessMap, set.normalMap]) t.repeat.set(W / 26, L / 26);
    }
    const pf = new THREE.Mesh(pg, pfm);
    pf.receiveShadow = true;
    root.add(pf);

    // walls, merged by material
    const groups = {};
    const addBox = (key, x1, y1, x2, y2, h, t, shift = 0) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.2) return;
      const g = new THREE.BoxGeometry(len + t * 0.6, h, t);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      let mx = (x1 + x2) / 2;
      let my = (y1 + y2) / 2;
      if (shift) {
        // push outward (away from the table centre) so the visible wall sits behind the collision line
        let nx = -(y2 - y1) / len;
        let ny = (x2 - x1) / len;
        if (nx * (mx - W / 2) + ny * (my - L / 2) < 0) { nx = -nx; ny = -ny; }
        mx += nx * shift;
        my += ny * shift;
      }
      const uvs = g.attributes.uv;
      for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * Math.max(1, len / 10), uvs.getY(i)); // keep grain scale constant
      tmp.position.copy(this.P(mx, my, h / 2));
      tmp.rotation.set(0, ang, 0);
      tmp.updateMatrix();
      g.applyMatrix4(tmp.matrix);
      (groups[key] ||= []).push(g);
    };
    const key = { wood: 'wall', metal: 'rail', plastic: 'plastic', rubber: 'rubber' };
    const railMat = this.mat(M.rail, {}, 'rail');
    for (const w of layout.walls) {
      if (w.style === 'wire') {
        // wire ball guide: a chrome rod at ball height on little posts
        const pts = w.pts.map(([x, y]) => this.P(x, y, 1.45));
        const rod = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), Math.max(8, pts.length * 10), 0.17, 10), railMat);
        rod.castShadow = true;
        root.add(rod);
        const stops = [];
        for (let i = 0; i < w.pts.length; i++) {
          stops.push(w.pts[i]);
          if (i < w.pts.length - 1) {
            const [ax, ay] = w.pts[i];
            const [bx, by] = w.pts[i + 1];
            const n = Math.floor(Math.hypot(bx - ax, by - ay) / 7);
            for (let j = 1; j <= n; j++) stops.push([ax + ((bx - ax) * j) / (n + 1), ay + ((by - ay) * j) / (n + 1)]);
          }
        }
        for (const [x, y] of stops) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 12), railMat);
          post.position.copy(this.P(x, y, 0.8));
          post.castShadow = true;
          root.add(post);
        }
        continue;
      }
      const outer = w.outer ?? OUTER.has(w.id);
      const k = outer || w.id === 'laneFloor' ? 'wall' : key[w.mat] || 'rail';
      const h = outer ? 3.6 : w.gate ? 1.2 : 2.3;
      const t = outer ? 1.6 : w.id === 'laneWall' ? 0.7 : 0.55;
      for (let i = 0; i < w.pts.length - 1; i++) addBox(k, w.pts[i][0], w.pts[i][1], w.pts[i + 1][0], w.pts[i + 1][1], h, t, outer ? t / 2 : 0);
    }
    for (const [k, list] of Object.entries(groups)) {
      const m = new THREE.Mesh(mergeGeometries(list), this.mat(M[k] || M.rail, {}, M[k] ? k : 'rail'));
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    }

    // posts
    for (const p of layout.posts) {
      const mat = p.mat === 'rubber' ? M.post : M.rail;
      const g = new THREE.CylinderGeometry(p.r, p.r, p.r > 0.7 ? 2.4 : 2.3, 56);
      const m = new THREE.Mesh(g, this.mat(mat));
      m.position.copy(this.P(p.x, p.y, 1.2));
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      if (p.r > 0.7) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.7, p.r * 0.7, 0.3, 48), this.mat(M.rail, {}, 'rail'));
        cap.position.copy(this.P(p.x, p.y, 2.5));
        root.add(cap);
      }
    }

    // bumpers
    for (const b of layout.bumpers) {
      const g = new THREE.Group();
      g.position.copy(this.P(b.x, b.y, 0));
      const base = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 1.05, b.r * 1.1, 0.5, 72), this.mat(M.bumperBody, {}, 'bumperBody'));
      base.position.y = 0.25;
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.9, b.r * 1.0, 1.5, 72), this.mat(M.bumperBody, {}, 'bumperBody'));
      skirt.position.y = 1.0;
      const capMat = this.mat(M.bumperCap, {}, 'bumperCap');
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.72, b.r * 0.82, 0.9, 72), capMat);
      cap.position.y = 1.9;
      const ringMat = new THREE.MeshBasicMaterial({ color: M.bumperRing?.color || '#fff' });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.97, 0.13, 10, 48), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.3;
      for (const o of [base, skirt, cap]) o.castShadow = o.receiveShadow = true;
      g.add(base, skirt, cap, ring);
      root.add(g);
      this.dyn.bumpers.push({ g, cap, capMat, ringMat, ringBase: new THREE.Color(M.bumperRing?.color || '#fff'), phys: this.physics.bumpers.find((x) => x.def.id === b.id) });
    }

    // slingshots (extruded triangle)
    for (const s of layout.slings) {
      const sh = new THREE.Shape(s.tri.map(([x, y]) => new THREE.Vector2(x, y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 2.0, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.2, bevelSegments: 5, curveSegments: 16 });
      g.rotateX(-Math.PI / 2);
      g.translate(-W / 2, 0, L / 2);
      const mat = this.mat(M.sling, {}, 'sling');
      const m = new THREE.Mesh(g, mat);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      const cx = (s.tri[0][0] + s.tri[1][0] + s.tri[2][0]) / 3;
      const cy = (s.tri[0][1] + s.tri[1][1] + s.tri[2][1]) / 3;
      let fx = s.tri[2][1] - s.tri[0][1];
      let fy = -(s.tri[2][0] - s.tri[0][0]);
      if (fx * ((s.tri[0][0] + s.tri[2][0]) / 2 - cx) + fy * ((s.tri[0][1] + s.tri[2][1]) / 2 - cy) < 0) { fx = -fx; fy = -fy; }
      const fl = Math.hypot(fx, fy);
      this.dyn.slings.push({ m, mat, base: mat.emissiveIntensity, n: new THREE.Vector3(fx / fl, 0, -fy / fl), phys: this.physics.slings.find((x) => x.def.id === s.id) });
    }

    // flippers
    for (const f of this.physics.flippers) {
      const d = f.def;
      const grp = new THREE.Group();
      grp.position.copy(this.P(d.x, d.y, 0));
      const alpha = Math.acos((d.rBase - d.rTip) / d.len);
      const mk = (pad, depth) => {
        const s = new THREE.Shape();
        s.absarc(0, 0, d.rBase + pad, -alpha, alpha, true);
        s.absarc(d.len, 0, d.rTip + pad, alpha, -alpha, true);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 5, curveSegments: 64 });
        g.rotateX(-Math.PI / 2);
        return g;
      };
      const rubber = new THREE.Mesh(mk(0.18, 1.0), this.mat(M.flipperRubber ? { color: M.flipperRubber.color || M.flipperRubber, roughness: 0.8 } : M.sling, {}, 'flipperRubber'));
      const body = new THREE.Mesh(mk(0, 1.0), this.mat(M.flipper, {}, 'flipper'));
      body.position.y = 1.0;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.3, 48), this.mat(M.rail, {}, 'rail'));
      hub.position.set(0, 2.45, 0);
      for (const o of [rubber, body, hub]) o.castShadow = true;
      grp.add(rubber, body, hub);
      root.add(grp);
      this.dyn.flippers.push({ grp, f });
    }

    // standup targets & drop targets
    // a target is a slab on its face line a→b, hinged at the base so it can rock away from a hit
    const slab = (def, h, t, mat) => {
      const { a, b } = def;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      // the body sits behind the face: away from the table centre unless the layout says otherwise
      let nx = -dy / len;
      let ny = dx / len;
      const back = def.back || [mx - W / 2, my - L / 2];
      if (nx * back[0] + ny * back[1] < 0) { nx = -nx; ny = -ny; }
      const ang = Math.atan2(dy, dx);
      const sgn = Math.sign(Math.sin(ang) * nx - Math.cos(ang) * ny) || 1;
      const geo = new THREE.BoxGeometry(len, h, t);
      geo.translate(0, h / 2, 0);
      const m = new THREE.Mesh(geo, mat);
      m.position.z = (sgn * t) / 2;
      m.userData.sgn = sgn;
      m.castShadow = m.receiveShadow = true;
      const grp = new THREE.Group();
      grp.position.copy(this.P(mx, my, 0));
      grp.rotation.y = ang;
      grp.add(m);
      root.add(grp);
      return m;
    };
    for (const s of layout.standups) {
      const mat = this.mat(M.target, {}, 'target');
      const m = slab(s, 2.4, 0.6, mat);
      this.dyn.standups.push({ m, mat, base: mat.emissiveIntensity, phys: this.physics.standups.find((x) => x.def.id === s.id) });
    }
    for (const d of this.physics.drops) {
      const mat = this.mat(M.dropTarget, {}, 'dropTarget');
      const m = slab(d.def, 2.6, 0.7, mat);
      this.dyn.drops.push({ m, mat, d, y0: m.position.y });
    }

    // spinner
    for (const s of this.physics.spinners) {
      const g = new THREE.Group();
      g.position.copy(this.P(s.def.x, s.def.y, 1.7));
      const plate = new THREE.Mesh(new THREE.BoxGeometry(s.def.w * 0.9, 0.12, s.def.h * 0.95), this.mat(M.plastic, { side: THREE.DoubleSide }, 'plastic'));
      plate.castShadow = true;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, s.def.w + 1, 10), this.mat(M.rail, {}, 'rail'));
      bar.rotation.z = Math.PI / 2;
      g.add(plate, bar);
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.9, 0.3), this.mat(M.rail, {}, 'rail'));
        post.position.set(sx * (s.def.w / 2 + 0.4), -0.8, 0);
        g.add(post);
      }
      root.add(g);
      this.dyn.spinners.push({ plate, s });
    }

    // saucer
    for (const k of this.physics.kickers) {
      const d = k.def;
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, 0.2, 72), new THREE.MeshBasicMaterial({ color: '#020204' }));
      hole.position.copy(this.P(d.x, d.y, 0.12));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.28, 24, 96), this.mat(M.rail, {}, 'rail'));
      rim.rotation.x = Math.PI / 2;
      rim.position.copy(this.P(d.x, d.y, 0.3));
      rim.castShadow = true;
      const glowMat = new THREE.MeshBasicMaterial({ color: this.skin.palette.accent2 });
      const glow = new THREE.Mesh(new THREE.TorusGeometry(d.r * 0.82, 0.07, 8, 40), glowMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.copy(this.P(d.x, d.y, 0.25));
      const pist = new THREE.Mesh(new THREE.CylinderGeometry(d.r * 0.55, d.r * 0.55, 1.4, 48), this.mat(M.rail, {}, 'rail'));
      pist.position.copy(this.P(d.x, d.y, -0.7));
      root.add(hole, rim, glow, pist);
      this.dyn.kickers.push({ k, glowMat, pist, base: new THREE.Color(this.skin.palette.accent2) });
    }

    // sink holes / scoops, and the mouths where tunnels come back up
    const pit = (x, y, r, color) => {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, 0.1, 64), new THREE.MeshBasicMaterial({ color: '#010102' }));
      hole.position.copy(this.P(x, y, 0.07));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.2, 16, 72), railMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.copy(this.P(x, y, 0.14));
      const glowMat = new THREE.MeshBasicMaterial({ color });
      const glow = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, 0.09, 8, 48), glowMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.copy(this.P(x, y, 0.1));
      root.add(hole, rim, glow);
      return glowMat;
    };
    for (const k of this.physics.holes) {
      const c = k.def.color || this.skin.palette.accent2;
      this.dyn.holes.push({ k, glowMat: pit(k.def.x, k.def.y, k.def.r, c), base: new THREE.Color(c) });
    }
    for (const rd of this.physics.rides) {
      if (rd.kind !== 'tunnel') continue;
      const end = rd.path.pts[rd.path.pts.length - 1];
      const c = rd.def.color || this.skin.palette.accent;
      this.dyn.holes.push({ ride: rd, glowMat: pit(end[0], end[1], rd.def.exit?.r ?? 1.9, c), base: new THREE.Color(c) });
    }

    // electromagnets: a steel core flush with the playfield and a ring that glows while it is energised
    for (const m of this.physics.magnets) {
      const d = m.def;
      const core = d.core ?? this.physics.cfg.magnet.core;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(core * 1.25, core * 1.25, 0.08, 48), this.mat({ color: '#30343c', roughness: 0.35, metalness: 1 }));
      disc.position.copy(this.P(d.x, d.y, 0.05));
      const ringMat = new THREE.MeshBasicMaterial({ color: d.color || this.skin.palette.accent, transparent: true });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(core * 1.7, 0.14, 8, 56), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(this.P(d.x, d.y, 0.09));
      root.add(disc, ring);
      this.dyn.magnets.push({ m, ringMat, ring, base: new THREE.Color(d.color || this.skin.palette.accent), pulse: 0 });
    }

    // flashers: big domes that fire on jackpots, chapter starts, lightning...
    for (const f of layout.flashers) {
      const col = new THREE.Color(f.color || '#ffffff');
      const z = f.z ?? 0;
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.15, roughness: 0.25, transparent: true, opacity: 0.9 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(f.r ?? 1.15, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      dome.position.copy(this.P(f.x, f.y, z + 0.25));
      const base = new THREE.Mesh(new THREE.CylinderGeometry((f.r ?? 1.15) * 1.12, (f.r ?? 1.15) * 1.12, 0.25, 28), railMat);
      base.position.copy(this.P(f.x, f.y, z + 0.125));
      const light = new THREE.PointLight(col, 0, 70, 2);
      light.position.copy(this.P(f.x, f.y, z + 3));
      root.add(dome, base, light);
      this.dyn.flashers.push({ def: f, mat, light, until: -1 });
    }

    // toys: little figures built from primitives in the table file; ones with a collider wobble when bashed
    for (const tdef of layout.toys) {
      const g = new THREE.Group();
      g.position.copy(this.P(tdef.x, tdef.y, tdef.z ?? 0));
      for (const part of tdef.parts || []) {
        const sz = part.size || [1, 1, 1];
        let geo;
        if (part.shape === 'box') geo = new THREE.BoxGeometry(sz[0], sz[2] ?? sz[0], sz[1] ?? sz[0]);
        else if (part.shape === 'cyl') geo = new THREE.CylinderGeometry(sz[1] ?? sz[0], sz[0], sz[2] ?? 1, 40);
        else if (part.shape === 'cone') geo = new THREE.ConeGeometry(sz[0], sz[1] ?? 1, 40);
        else if (part.shape === 'torus') geo = new THREE.TorusGeometry(sz[0], sz[1] ?? 0.2, 14, 48);
        else { geo = new THREE.SphereGeometry(1, 40, 28); geo.scale(sz[0], sz[2] ?? sz[0], sz[1] ?? sz[0]); }
        const mesh = new THREE.Mesh(geo, this.mat({ color: part.color || '#ffffff', roughness: part.roughness ?? 0.4, metalness: part.metalness ?? 0, emissive: part.emissive, emissiveIntensity: part.glow ?? 0.8 }));
        const at = part.at || [0, 0, 0];
        mesh.position.set(at[0], at[2], -at[1]);
        if (part.rot) mesh.rotation.set(part.rot[0] || 0, part.rot[2] || 0, -(part.rot[1] || 0));
        mesh.castShadow = true;
        g.add(mesh);
      }
      root.add(g);
      this.dyn.toys.push({ g, def: tdef, phys: this.physics.toys.find((x) => x.def.id === tdef.id) });
    }

    // swing gates (hinged flaps)
    this.dyn.gates = [];
    for (const g of this.physics.gates) {
      const grp = new THREE.Group();
      grp.position.copy(this.P(g.def.hx, g.def.hy, 0));
      const flap = new THREE.Mesh(new THREE.BoxGeometry(g.def.len, 1.3, 0.22), this.mat(M.rail, {}, 'rail'));
      flap.position.set(g.def.len / 2, 0.95, 0);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.9, 32), this.mat(M.rail, {}, 'rail'));
      pin.position.y = 0.95;
      flap.castShadow = pin.castShadow = true;
      grp.add(flap, pin);
      root.add(grp);
      this.dyn.gates.push({ grp, g });
    }

    // lamps
    for (const l of this.lamps.map.values()) {
      const d = l.def;
      let geo;
      if (d.shape === 'star') {
        const s = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? d.size * 0.5 : d.size * 1.25;
          const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
          s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        geo = new THREE.ShapeGeometry(s);
      } else if (d.shape === 'arrow') {
        const z = d.size;
        const s = new THREE.Shape();
        s.moveTo(z * 1.3, 0);
        s.lineTo(-z * 0.2, z * 1.0);
        s.lineTo(-z * 0.2, z * 0.4);
        s.lineTo(-z * 1.2, z * 0.4);
        s.lineTo(-z * 1.2, -z * 0.4);
        s.lineTo(-z * 0.2, -z * 0.4);
        s.lineTo(-z * 0.2, -z * 1.0);
        geo = new THREE.ShapeGeometry(s);
      } else if (d.shape === 'tri') {
        const z = d.size;
        const s = new THREE.Shape();
        s.moveTo(z * 1.25, 0);
        s.lineTo(-z * 0.9, z);
        s.lineTo(-z * 0.9, -z);
        geo = new THREE.ShapeGeometry(s);
      } else if (d.shape === 'rect') geo = new THREE.PlaneGeometry(d.size * 2.4, d.size * 1.3);
      else geo = new THREE.CircleGeometry(d.size, 24);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: d.color, side: THREE.DoubleSide, transparent: true });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(this.P(d.x, d.y, 0.06));
      if (d.rot) m.rotation.y = d.rot;
      root.add(m);
      this.dyn.lamps.push({ m, mat, lamp: l, c: new THREE.Color() });
    }

    // ramps
    for (const rd of this.physics.rides) this.buildRide(root, rd, M);

    // plunger
    {
      const p = this.physics.plunger;
      const g = new THREE.Group();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 20, 32), this.mat(M.plunger, {}, 'plunger'));
      rod.rotation.x = Math.PI / 2;
      rod.position.z = 10;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(1.2, 48, 32), this.mat(M.rubber ? M.sling : M.plunger));
      knob.position.z = 20.5;
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.5, 48), this.mat(M.plunger, {}, 'plunger'));
      for (const o of [rod, knob, tip]) o.castShadow = true;
      g.add(rod, knob, tip);
      g.position.copy(this.P((p.x0 + p.x1) / 2, p.y, 0.4));
      root.add(g);
      this.dyn.plunger = g;
    }

    // cabinet rails around the playfield
    {
      const cm = this.mat(M.cabinet, {}, 'cabinet');
      const rail = this.mat(M.rail, {}, 'rail');
      const mk = (w, h, d, x, y, z, m = cm) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
        b.position.set(x, y, z);
        b.castShadow = b.receiveShadow = true;
        root.add(b);
      };
      mk(2.4, 7, L + 2.6, -W / 2 - 1.8, 0.2, 0);
      mk(2.4, 7, L + 2.6, W / 2 + 1.8, 0.2, 0);
      mk(W + 7.2, 7, 2.4, 0, 0.2, L / 2 + 1.4);
      mk(0.5, 0.5, L + 3, -W / 2 - 3.1, 3.7, 0, rail);
      mk(0.5, 0.5, L + 3, W / 2 + 3.1, 3.7, 0, rail);
      // underside slab so the machine has thickness
      mk(W + 7.2, 3, L + 2.6, 0, -2, 0);
    }
  }

  /** A ride is drawn from the very samples the physics rolls the ball along: plastic ramp, wire rail or (unseen) tunnel. */
  buildRide(root, rd, M) {
    if (rd.kind === 'tunnel') return;
    const path = rd.path;
    const pts = path.pts.map(([x, y, z]) => this.P(x, y, z));
    const N = pts.length - 1;
    const hw = rd.def.width / 2;
    const up = new THREE.Vector3(0, 1, 0);
    const side = pts.map((p, i) => {
      const t = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      return new THREE.Vector3().crossVectors(t, up).normalize();
    });
    const styleAt = (i) => {
      let st = 'ramp';
      for (const [idx, name] of rd.def.styles || []) if (i >= path.ctrlIndex[idx]) st = name;
      return st;
    };
    const railMat = this.mat(M.rail, { side: THREE.DoubleSide }, 'rail');
    const plastic = this.mat(M.ramp, { side: THREE.DoubleSide, depthWrite: false }, 'ramp');
    // split into runs of one style
    let i0 = 0;
    while (i0 < N) {
      const st = styleAt(i0);
      let i1 = i0;
      while (i1 < N && styleAt(i1) === st) i1++;
      if (st === 'wire') this.buildWire(root, pts, side, i0, i1, railMat);
      else this.buildPlastic(root, pts, side, i0, i1, hw, plastic, railMat);
      i0 = i1;
    }
    // supports
    for (let i = 10; i < N - 4; i += 14) {
      const p = pts[i];
      if (p.y < 1.4) continue;
      const wire = styleAt(i) === 'wire';
      for (const sx of wire ? [0] : [-hw, hw]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, p.y, 12), railMat);
        post.position.set(p.x + side[i].x * sx, p.y / 2 - (wire ? 0.2 : 0), p.z + side[i].z * sx);
        post.castShadow = true;
        root.add(post);
      }
    }
  }

  buildPlastic(root, pts, side, i0, i1, hw, mat, railMat) {
    const floor = [];
    const wallL = [];
    const wallR = [];
    const idx = [];
    for (let i = i0; i <= i1; i++) {
      const p = pts[i];
      const l = p.clone().addScaledVector(side[i], -hw);
      const r = p.clone().addScaledVector(side[i], hw);
      floor.push(l.x, l.y, l.z, r.x, r.y, r.z);
      wallL.push(l.x, l.y, l.z, l.x, l.y + 1.4, l.z);
      wallR.push(r.x, r.y, r.z, r.x, r.y + 1.4, r.z);
      if (i < i1) {
        const a = (i - i0) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const strip = (arr) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const floorMesh = new THREE.Mesh(strip(floor), mat);
    floorMesh.renderOrder = 2;
    const wl = new THREE.Mesh(strip(wallL), mat);
    const wr = new THREE.Mesh(strip(wallR), mat);
    wl.renderOrder = wr.renderOrder = 2;
    root.add(floorMesh, wl, wr);
    // chrome edge trim along the top of both walls
    for (const sx of [-hw, hw]) {
      const line = [];
      for (let i = i0; i <= i1; i += 2) line.push(pts[i].clone().addScaledVector(side[i], sx).add(new THREE.Vector3(0, 1.4, 0)));
      if (line.length > 1) root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), line.length * 2, 0.09, 6), railMat));
    }
  }

  /** Wire "habitrail": two rods the ball rolls on, two guard rods at its equator, and a hoop every few cm. */
  buildWire(root, pts, side, i0, i1, railMat) {
    const r = this.layout.ballRadius;
    const rails = [[-0.8, -0.05], [0.8, -0.05], [-(r + 0.2), r * 0.95], [r + 0.2, r * 0.95]];
    for (const [sx, sy] of rails) {
      const line = [];
      for (let i = i0; i <= i1; i += 2) line.push(pts[i].clone().addScaledVector(side[i], sx).add(new THREE.Vector3(0, sy, 0)));
      if (line.length < 2) continue;
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), line.length * 3, 0.13, 8), railMat);
      m.castShadow = true;
      root.add(m);
    }
    const hoop = new THREE.TorusGeometry(r + 0.2, 0.11, 8, 28, Math.PI);
    for (let i = i0 + 5; i < i1 - 2; i += 9) {
      const h = new THREE.Mesh(hoop, railMat);
      h.position.copy(pts[i]).add(new THREE.Vector3(0, r * 0.95, 0));
      const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      h.lookAt(h.position.clone().add(t));
      h.rotateZ(Math.PI); // open side up: a U under the ball
      root.add(h);
    }
  }

  buildWorld() {
    this.world.parent?.remove(this.world);
    this.disposeGroup(this.world);
    const w = (this.world = new THREE.Group());
    this.scene.add(w);
    const M = this.skin.materials;
    const { W, L } = this;
    const c = Math.cos(this.tilt);
    const s = Math.sin(this.tilt);
    const frontY = -(L / 2) * s - 4;
    const frontZ = (L / 2) * c;
    const backY = (L / 2) * s - 4;
    const backZ = -(L / 2) * c;
    const ground = -70;
    for (const [x, y, z] of [[-W / 2 - 1.5, frontY, frontZ - 1], [W / 2 + 1.5, frontY, frontZ - 1], [-W / 2 - 1.5, backY, backZ + 1], [W / 2 + 1.5, backY, backZ + 1]]) {
      const h = y - ground;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, h, 32), this.mat(M.rail, {}, 'rail'));
      leg.position.set(x, ground + h / 2, z);
      leg.castShadow = true;
      w.add(leg);
    }
    // floor
    const fc = document.createElement('canvas');
    fc.width = fc.height = 256;
    const x = fc.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    const ft = new THREE.CanvasTexture(fc);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = ground + 0.1;
    w.add(floor);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShadowMaterial({ opacity: 0.35 }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = ground;
    sh.receiveShadow = true;
    w.add(sh);
    this.skin.decorate?.({ THREE, world: w, view: this });
  }

  buildBackbox() {
    const { W, L } = this;
    const c = Math.cos(this.tilt);
    const s = Math.sin(this.tilt);
    const bb = this.skin.backbox;
    const g = new THREE.Group();
    g.position.set(0, (L / 2) * s - 6, -(L / 2) * c - 6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(W + 10, 50, 9), this.mat(this.skin.materials.cabinet, {}, 'cabinet'));
    body.position.set(0, 25, 0);
    body.castShadow = true;
    g.add(body);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 6.4, 36.4, 0.6), new THREE.MeshStandardMaterial({ color: bb.frame, roughness: 0.4, metalness: 0.6, emissive: bb.frame, emissiveIntensity: 0.25 }));
    frame.position.set(0, 27, 4.6);
    g.add(frame);
    this.bbCanvas = document.createElement('canvas');
    this.bbCanvas.width = 1024;
    this.bbCanvas.height = 660;
    this.bbTex = new THREE.CanvasTexture(this.bbCanvas);
    this.bbTex.colorSpace = THREE.SRGBColorSpace;
    this.bbTex.anisotropy = 4;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(W + 4.8, ((W + 4.8) * 660) / 1024), new THREE.MeshBasicMaterial({ map: this.bbTex, toneMapped: false }));
    scr.position.set(0, 27, 4.95);
    g.add(scr);
    this.world.add(g);
    this.bbKey = '';
  }

  drawBackbox(t) {
    const key = backboxKey(this.game, t) + this.skin.id;
    if (key === this.bbKey) return;
    this.bbKey = key;
    drawBackbox(this.bbCanvas.getContext('2d'), 1024, 660, { skin: this.skin, game: this.game, t, getImage: this.getImage });
    this.bbTex.needsUpdate = true;
  }

  // ---- cameras --------------------------------------------------------------
  initCameraModes() {
    const m = this.cameraModes;
    const tgt = new THREE.Vector3();
    m.set('player', (v) => {
      v.fitCamera(new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.0), 53, new THREE.Vector3(0, 6, -4));
    });
    m.set('top', (v) => {
      v.fitCamera(null, 89, new THREE.Vector3(0, 0, -4));
    });
    m.set('low', (v) => {
      v.fitCamera(null, 28, new THREE.Vector3(0, 6, 8), 0.9);
    });
    // ball's-eye view: down on the playfield just behind the ball, looking up the table. Harder, and prettier.
    m.set('ball', (v, dt) => {
      const b = v.camBall || v.physics.balls.find((x) => !x.held && x.z > 0) || v.physics.balls[0];
      if (!b) return v.cameraModes.get('player')(v, dt);
      const by = Math.max(-4, b.y - 15);
      v.camTarget.copy(v.toWorld(v.P(b.x * 0.75 + v.W * 0.125, by, 6.5 + Math.max(0, b.z))));
      v.camLookTarget.copy(v.toWorld(v.P(b.x, b.y + 22, 1.5)));
      v.camSmooth = 7;
    });
    // replay: a fixed camera down between the flippers that watches the ball come at you
    m.set('drain', (v) => {
      const b = v.camBall;
      v.camTarget.copy(v.toWorld(v.P(v.W * 0.46, -13, 17))); // high enough that the playfield art still reads (a grazing view only shows reflections)
      v.camLookTarget.copy(v.toWorld(b ? v.P(b.x, b.y, 1) : v.P(v.W * 0.46, 20, 0)));
      v.camSmooth = 9;
    });
    m.set('chase', (v, dt) => {
      const b = v.physics.balls[0];
      if (!b) return v.cameraModes.get('player')(v, dt);
      const p = v.toWorld(v.P(b.x, b.y, Math.max(0, b.z)));
      v.camTarget.copy(p).add(tgt.set(0, 24, 26));
      v.camLookTarget.copy(p).add(tgt.set(0, 0, -16));
      v.camSmooth = 3.5;
    });
    // rides behind the ball and turns to face the way it is heading. The heading comes from how the ball
    // really moved, so ramps and rails count. Position and view turn as one, at a limited speed: a ball
    // that bounces straight back must not whip the picture round.
    const trail = { id: null, t: -9, since: 0, bx: 0, by: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, a: 0 }; // a: 0 = up the table, clockwise
    m.set('follow', (v, dt) => {
      const b = v.physics.balls.find((x) => !x.held) || v.physics.balls[0];
      if (!b) return v.cameraModes.get('player')(v, dt);
      const z = Math.max(0, b.z);
      if (v.t - trail.t > 0.2) Object.assign(trail, { id: b.id, since: v.t, bx: b.x, by: b.y, x: b.x, y: b.y, z, vx: 0, vy: 0, a: 0 }); // just switched to it, or a new ball
      trail.t = v.t;
      const dx = b.x - trail.bx;
      const dy = b.y - trail.by;
      if (trail.id === b.id && dt > 0 && Math.hypot(dx, dy) < 15) { // further than that in a frame is a tunnel, not a roll
        const k = 1 - Math.exp(-9 * dt);
        trail.vx += (dx / dt - trail.vx) * k;
        trail.vy += (dy / dt - trail.vy) * k;
        if (Math.hypot(trail.vx, trail.vy) > 18) {
          const want = Math.atan2(trail.vx, trail.vy);
          const turn = Math.atan2(Math.sin(want - trail.a), Math.cos(want - trail.a));
          const most = FOLLOW_TURN * dt;
          trail.a += Math.min(most, Math.max(-most, turn * (1 - Math.exp(-6 * dt))));
        }
      }
      trail.id = b.id;
      trail.bx = b.x;
      trail.by = b.y;
      const k = 1 - Math.exp(-11 * dt);
      trail.x += (b.x - trail.x) * k;
      trail.y += (b.y - trail.y) * k;
      trail.z += (z - trail.z) * k;
      const sx = Math.sin(trail.a);
      const sy = Math.cos(trail.a);
      // kept off the backbox and near the cabinet: short of room behind the ball, it goes up instead
      const cx = Math.min(v.W * 1.2, Math.max(-v.W * 0.2, trail.x - sx * 27));
      const cy = Math.min(v.L - 3, Math.max(-22, trail.y - sy * 27));
      const back = Math.hypot(trail.x - cx, trail.y - cy);
      v.camTarget.copy(v.toWorld(v.P(cx, cy, trail.z + 19 + (27 - back) * 0.8)));
      v.camLookTarget.copy(v.toWorld(v.P(trail.x + sx * 13, trail.y + sy * 13, trail.z)));
      v.camSmooth = 4 + 40 * Math.min(1, (v.t - trail.since) / 0.8); // glide in from the last camera, then hold on
    });
    m.set('cinema', (v) => {
      const a = v.t * 0.12;
      v.camTarget.set(Math.sin(a) * 70, 50 + Math.sin(a * 1.7) * 14, Math.cos(a) * 80);
      v.camLookTarget.set(0, 0, -6);
      v.camSmooth = 1.5;
    });
    this.camTarget = new THREE.Vector3(0, 80, 80);
    this.camLookTarget = new THREE.Vector3(0, 0, -6);
    this.camSmooth = 6;
  }

  cameraList() {
    return [...this.cameraModes.keys()].filter((k) => k !== 'drain');
  }
  setCameraMode(name) {
    if (!this.cameraModes.has(name)) return;
    this.camMode = name;
    this.camSmooth = 4;
    this.resetOrbit(); // a camera you pick starts from its own angle
  }
  /** Turn and tilt the camera around what it looks at (radians). */
  orbitBy(yaw, pitch = 0) {
    this.orbit.yaw += yaw;
    this.orbit.pitch += pitch;
  }
  /** Move closer (factor < 1) or further away (factor > 1). */
  zoomBy(factor) {
    this.orbit.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.orbit.zoom * factor));
  }
  resetOrbit() {
    this.orbitNow.yaw = Math.atan2(Math.sin(this.orbitNow.yaw), Math.cos(this.orbitNow.yaw)); // go back the short way round
    Object.assign(this.orbit, NO_ORBIT);
  }
  cycleCamera() {
    const l = this.cameraList();
    this.setCameraMode(l[(l.indexOf(this.camMode) + 1) % l.length]);
    return this.camMode;
  }

  /** Place camera at `elevDeg` above the table plane looking at `center`, backing off until the table fits. */
  fitCamera(_unused, elevDeg, center, margin = 1) {
    const cam = this.camera;
    const el = (elevDeg * Math.PI) / 180;
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el)); // from target toward camera
    const aspect = cam.aspect;
    const pts = [];
    for (const [x, y] of [[0, 0], [this.W, 0], [0, this.L - this.W / 2], [this.W, this.L - this.W / 2], [this.W / 2, this.L]]) pts.push(this.toWorld(this.P(x, y, 0)));
    pts.push(new THREE.Vector3(-this.W / 2 - 4, (this.L / 2) * Math.sin(this.tilt) + 30, -(this.L / 2) * Math.cos(this.tilt) - 6));
    pts.push(new THREE.Vector3(this.W / 2 + 4, (this.L / 2) * Math.sin(this.tilt) + 30, -(this.L / 2) * Math.cos(this.tilt) - 6));
    const look = center.clone();
    const cobj = new THREE.PerspectiveCamera();
    const f = 1 / Math.tan((cam.fov * Math.PI) / 360);
    const test = (d) => {
      cobj.position.copy(look).addScaledVector(dir, d);
      cobj.lookAt(look);
      cobj.updateMatrixWorld(true);
      const inv = cobj.matrixWorld.clone().invert();
      for (const p of pts) {
        const q = p.clone().applyMatrix4(inv);
        const z = -q.z;
        if (z <= 0) return false;
        if (Math.abs((q.x * f) / (z * aspect)) > 0.9 * margin || Math.abs((q.y * f) / z) > 0.86 * margin) return false;
      }
      return true;
    };
    let lo = 30;
    let hi = 400;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (test(mid)) hi = mid;
      else lo = mid;
    }
    this.camTarget.copy(look).addScaledVector(dir, hi);
    this.camLookTarget.copy(look);
    this.camSmooth = this.camSmooth || 5;
  }

  shake(amt = 1) {
    this.shakeAmt = Math.min(2.5, this.shakeAmt + amt);
  }
  flash(color = '#fff', ms = 160) {
    const f = this.flashEl;
    if (!f) return;
    f.style.transition = 'none';
    f.style.background = color;
    f.style.opacity = '0.35';
    void f.offsetWidth; // commit the start state so the fade below animates
    f.style.transition = `opacity ${ms}ms ease-out`;
    f.style.opacity = '0';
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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer?.setPixelRatio(pr);
    this.composer?.setSize(w, h);
    this.fx.setScale((h * pr) / (2 * Math.tan((this.camera.fov * Math.PI) / 360)));
    this.camSmooth = 100; // snap on resize
  }

  // ---- per frame --------------------------------------------------------------
  onEvent() {}

  update(dt) {
    this.t += dt;
    const t = this.t;
    const phys = this.physics;
    const gt = phys.time;

    // record the last few seconds for the drain replay, or play them back
    let balls = phys.balls;
    let flips = null;
    if (this.replay) {
      const fr = this.replayStep(dt);
      balls = fr.balls;
      flips = fr.flips;
    } else {
      this.tape.push({ balls: phys.balls.map((b) => ({ id: b.id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, wz: b.wz, r: b.r })), flips: this.dyn.flippers.map((f) => f.f.theta), dt });
      if (this.tape.length > 300) this.tape.shift();
    }

    // balls
    const seen = new Set();
    for (const b of balls) {
      let m = this.ballMeshes.get(b.id);
      if (!m) {
        m = new THREE.Mesh(this.ballGeo(), this.ballMat(b.id));
        m.userData.id = b.id;
        if (this.skin.materials.ball.faces?.length) m.rotation.x = -0.9; // a new ball looks up at the player
        m.castShadow = true;
        this.field.add(m);
        this.ballMeshes.set(b.id, m);
      }
      seen.add(b.id);
      m.position.copy(this.P(b.x, b.y, b.z));
      m.visible = b.z > -b.r * 0.6; // under the playfield (hole, tunnel): out of sight
      // angular velocity: rolling contact (v x n / r) plus the physics' real vertical-axis spin
      this._w.set(-b.vy / b.r, b.ride ? 0 : b.wz || 0, -b.vx / b.r);
      const wl = this._w.length();
      if (wl > 0.01) m.quaternion.premultiply(this._q.setFromAxisAngle(this._w.multiplyScalar(1 / wl), wl * dt * (this.replay ? this.replay.speed : 1)));
    }
    for (const [id, m] of this.ballMeshes) {
      if (!seen.has(id)) {
        this.field.remove(m);
        this.ballMeshes.delete(id);
      }
    }

    // flippers
    this.dyn.flippers.forEach(({ grp, f }, i) => { grp.rotation.y = flips ? flips[i] : f.theta; });
    // bumpers
    for (const b of this.dyn.bumpers) {
      const k = Math.max(0, 1 - (gt - b.phys.hitT) / 0.16);
      b.cap.scale.set(1 + 0.12 * k, 1 + 0.35 * k, 1 + 0.12 * k);
      b.capMat.emissiveIntensity = (b.capMat.userData.base ??= b.capMat.emissiveIntensity) * (1 + 3 * k);
      b.ringMat.color.copy(b.ringBase).multiplyScalar(0.6 + 2.2 * k);
    }
    for (const s of this.dyn.slings) {
      const k = Math.max(0, 1 - (gt - s.phys.hitT) / 0.2);
      s.mat.emissiveIntensity = s.base + k * 2;
      s.mat.emissive.set(k > 0 ? '#ffffff' : this.skin.materials.sling.emissive || '#000000');
      s.m.position.copy(s.n).multiplyScalar(-0.45 * k); // rubber blade is driven in as it fires
    }
    const rock = (since) => (since < 0.6 ? Math.exp(-since * 9) * Math.sin(since * 48) : 0);
    for (const s of this.dyn.standups) {
      const k = Math.max(0, 1 - (gt - s.phys.hitT) / 0.25);
      s.mat.emissiveIntensity = s.base + k * 2.5;
      s.m.rotation.x = s.m.userData.sgn * 0.22 * rock(gt - s.phys.hitT); // rocks on its spring
    }
    for (const d of this.dyn.drops) {
      const rise = d.d.down ? 0 : Math.max(0, 1 - d.d.anim) * Math.sin(Math.min(1, 1 - d.d.anim) * Math.PI) * 0.0; // (reset overshoot handled by anim)
      d.m.position.y = d.y0 - d.d.anim * 2.7 + rise;
      d.m.rotation.x = d.m.userData.sgn * 0.18 * rock(gt - d.d.hitT) * (1 - d.d.anim);
    }
    for (const sg of this.dyn.gates) sg.grp.rotation.y = sg.g.a;
    for (const s of this.dyn.spinners) s.plate.parent.rotation.x = s.s.angle;
    for (const k of this.dyn.kickers) {
      const h = k.k.held ? 1.5 + Math.sin(t * 20) : 0.5 + 0.3 * Math.sin(t * 3);
      k.glowMat.color.copy(k.base).multiplyScalar(h);
      const dt = gt - (k.k.fireT ?? -9);
      k.pist.position.y = (k.k.held ? -0.35 : -0.7) + (dt < 0.14 ? Math.sin((dt / 0.14) * Math.PI) * 1.5 : 0); // solenoid piston
    }
    for (const hl of this.dyn.holes) {
      const busy = hl.k ? !!hl.k.held : hl.ride.riding.length > 0;
      hl.glowMat.color.copy(hl.base).multiplyScalar(busy ? 1.6 + Math.sin(t * 24) : 0.45 + 0.25 * Math.sin(t * 2.5));
    }
    for (const mg of this.dyn.magnets) {
      const on = mg.m.on;
      mg.ringMat.color.copy(mg.base).multiplyScalar(on ? (mg.m.held ? 2.4 : 1.3 + 0.7 * Math.sin(t * 30)) : 0.25);
      mg.ringMat.opacity = on ? 1 : 0.5;
      mg.ring.scale.setScalar(on ? 1 + 0.08 * Math.sin(t * 14) : 1);
      if (on && (mg.pulse -= dt) <= 0) {
        mg.pulse = 0.45;
        this.fx.ring(mg.m.def.x, mg.m.def.y, { color: '#' + mg.base.getHexString(), radius: (mg.m.def.r ?? phys.cfg.magnet.range) * 0.8 });
      }
    }
    for (const fl of this.dyn.flashers) {
      const k = gt < fl.until ? (Math.sin(t * 70) > -0.2 ? 1 : 0.25) : 0;
      const close = ['ball', 'follow', 'drain'].includes(this.camMode) ? 0.25 : 1; // a dome at arm's length would white out the low cameras
      fl.mat.emissiveIntensity = 0.15 + 2 * k * close;
      fl.light.intensity = 350 * k * close;
    }
    for (const ty of this.dyn.toys) {
      const bob = Math.sin(t * 2 + ty.g.position.x) * 0.02; // every toy breathes a little
      if (ty.phys) {
        const since = gt - ty.phys.hitT;
        const w = since < 1.2 ? Math.exp(-since * 4.5) * Math.sin(since * 26) * 0.4 * (ty.phys.power || 1) : 0;
        ty.g.rotation.x = -(ty.phys.ny || 0) * w + bob;
        ty.g.rotation.z = -(ty.phys.nx || 0) * w;
      } else if (ty.def.spin) ty.g.rotation.y = t * ty.def.spin;
      else ty.g.rotation.x = bob;
    }
    // general illumination eases toward what the story asked for
    const gi = this.gi;
    gi.level += (gi.target - gi.level) * Math.min(1, dt * 5);
    const lt = this.skin.lighting;
    if (this.ambient) {
      this.ambient.intensity = lt.ambient.intensity * (0.22 + 0.78 * gi.level);
      this.keyLight.intensity = lt.key.intensity * (0.3 + 0.7 * gi.level);
      this.scene.environmentIntensity = (lt.env ?? 0.8) * (0.35 + 0.65 * gi.level);
    }
    if (this.dyn.plunger) this.dyn.plunger.position.copy(this.P((phys.plunger.x0 + phys.plunger.x1) / 2, phys.plunger.y - 0.4, 0.4));

    // lamps
    this.lamps.update(this.game.t);
    for (const l of this.dyn.lamps) {
      const v = this.lamps.value(l.lamp.def.id);
      l.c.set(l.lamp.color).multiplyScalar(0.2 + 1.9 * v);
      l.mat.color.copy(l.c);
      l.mat.opacity = 0.55 + 0.45 * Math.min(1, v);
    }
    // point lights breathe a bit with the lamps
    for (const p of this.pointLights || []) {
      p.light.intensity = p.base * (0.9 + 0.1 * Math.sin(t * 2)) * (gi.color ? Math.max(gi.level, 0.6) : gi.level);
      if (gi.color) p.light.color.lerp(this._gc.set(gi.color), Math.min(1, dt * 5));
      else p.light.color.lerp(p.color, Math.min(1, dt * 5));
    }

    this.fx.update(dt);
    this.updateCamera(dt);
    this.drawBackbox(t);
  }

  ballGeo() {
    return (this._bg ||= new THREE.SphereGeometry(this.layout.ballRadius, 96, 64));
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
      const m = this.mat({ color: '#ffffff', roughness: spec.roughness ?? 0.3, metalness: spec.metalness ?? 0 }, { map, emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: spec.glow ?? 0.4 }); // lit a little from inside, or the picture is lost in the ball's own shade
      m.userData.ownMap = true;
      return m;
    });
  }
  /** The material for ball `id`. Steel balls share one; balls with faces take the next face each time. */
  ballMat(id = 0) {
    const spec = this.skin.materials.ball;
    if (this._bmSkin !== this.skin) {
      for (const m of this._faces || []) { m.map.dispose(); m.dispose(); }
      this._faces = null;
    }
    if (spec.faces?.length) {
      if (!this._faces) {
        this.useReflections = false; // nothing on the table is a mirror
        this._faces = this.faceMats(spec);
        this._bm?.dispose();
        this._bm = null;
        this._bmSkin = this.skin;
        for (const m of this.ballMeshes.values()) m.material = this.ballMat(m.userData.id);
      }
      return this._faces[id % this._faces.length];
    }
    if (!this._bm || this._bmSkin !== this.skin) {
      const sk = this.scratchTexture(spec.roughness ?? 0.04);
      this._bm?.dispose();
      this.useReflections = this.quality.reflections !== false && this.skin.render?.reflections !== false;
      this._bm = new THREE.MeshStandardMaterial({
        color: spec.color || '#ffffff',
        metalness: spec.metalness ?? 1,
        roughness: 1,
        roughnessMap: sk.rough,
        map: sk.color,
        envMap: this.useReflections ? this.cubeRT.texture : null,
        envMapIntensity: this.useReflections ? 1.25 : 1,
      });
      this._bmSkin = this.skin;
      for (const m of this.ballMeshes.values()) m.material = this._bm;
    }
    return this._bm;
  }
  /** Re-render the table from the main ball's position into the cube map the ball reflects. */
  captureReflections() {
    const b0 = this.physics.balls[0];
    const m = b0 && this.ballMeshes.get(b0.id);
    if (!m) return;
    m.getWorldPosition(this.cubeCam.position);
    for (const bm of this.ballMeshes.values()) bm.visible = false;
    const sa = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false; // reuse the main pass' shadow map: 6 faces would cost 6x
    this.cubeCam.update(this.renderer, this.scene);
    this.renderer.shadowMap.autoUpdate = sa;
    for (const bm of this.ballMeshes.values()) bm.visible = true;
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

  /** Replay the last `sec` seconds in slow motion from the drain camera. The game holds still meanwhile (see main.js). */
  startReplay(sec = 2.2, speed = 0.45) {
    let acc = 0;
    let i = this.tape.length;
    while (i > 0 && acc < sec) acc += this.tape[--i].dt;
    const frames = this.tape.slice(i).filter((f) => f.balls.length);
    if (frames.length < 20) return false;
    this.replay = { frames, pos: 0, speed, cam: this.camMode };
    this.camMode = 'drain';
    this.camSmooth = 100;
    this.el.classList.add('replay');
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
    const fr = rp.frames[Math.min(rp.frames.length - 1, Math.floor(rp.pos))];
    rp.pos += (dt * rp.speed) / (fr.dt || 1 / 60);
    this.camBall = fr.balls[fr.balls.length - 1] || null;
    if (rp.pos >= rp.frames.length + 12) this.stopReplay();
    return fr;
  }

  updateCamera(dt) {
    const cam = this.camera;
    const fn = this.cameraModes.get(this.camMode);
    fn?.(this, dt);
    const k = 1 - Math.exp(-this.camSmooth * dt);
    const snap = this.camSmooth >= 100;
    this.camPos.lerp(this.camTarget, k);
    this.camLook.lerp(this.camLookTarget, k);
    if (snap) {
      this.camPos.copy(this.camTarget);
      this.camLook.copy(this.camLookTarget);
      this.camSmooth = 5;
    }
    cam.position.copy(this.camPos);
    this.applyOrbit(cam.position, snap ? 1 : 1 - Math.exp(-16 * dt));
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt * 0.5;
      cam.position.x += (Math.random() - 0.5) * s;
      cam.position.y += (Math.random() - 0.5) * s;
      cam.position.z += (Math.random() - 0.5) * s;
      this.shakeAmt *= Math.exp(-9 * dt);
    }
    cam.lookAt(this.camLook);
  }
  /** Swing `pos` around the look point by the player's orbit. The drain replay is a fixed shot, so it ignores it. */
  applyOrbit(pos, k) {
    const now = this.orbitNow;
    const goal = this.camMode === 'drain' ? NO_ORBIT : this.orbit;
    for (const key of ['yaw', 'pitch', 'zoom']) now[key] += (goal[key] - now[key]) * k;
    // stay above the cabinet and short of straight down (a mode that is already lower keeps its own height)
    const clamp = (pitch, phi) => phi - Math.min(Math.max(PHI_MAX, phi), Math.max(Math.min(PHI_MIN, phi), phi - pitch));
    // the player's tilt is limited by where the mode wants the camera, not by where it is on its way there
    if (goal === this.orbit) goal.pitch = clamp(goal.pitch, this._sph.setFromVector3(this._w.subVectors(this.camTarget, this.camLookTarget)).phi);
    const s = this._sph.setFromVector3(pos.sub(this.camLook));
    s.phi -= clamp(now.pitch, s.phi);
    s.theta += now.yaw;
    s.radius *= now.zoom;
    pos.setFromSpherical(s).add(this.camLook);
  }

  render() {
    this.ballMat();
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    // The reflection probe borrows the main pass' shadow map, so it must come after a main pass has drawn one
    // (capturing first on the very first frame, or right after a skin change, left every lit material unable to draw).
    if (this.useReflections && (this.frameN++ & 1) === 0) this.captureReflections();
  }
}
