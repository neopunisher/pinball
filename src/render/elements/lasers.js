// Lasers: an instrument that turns with its beam, the beam in the dusty air, and the crystals that wait for it.
//
//   the beam starts right above (x, y). The turntable of the instrument lies flat around that spot and its barrel stands behind
//   it, up to 4.2 cm: a ball does not bump into it, so put it behind a wall or a post, or where no ball comes.
//   color             of the beam, and of the light that it throws on the playfield
//   aims[].color      of a crystal, when it is not to be that of the beam. A crystal is dark until the beam finds it
//   a wall of mat 'mirror' is drawn as a real mirror: it shows the playfield before it (mirror(), called from parts/walls.js)
import * as THREE from 'three';
import { box, disc, merge, place, rod, turned } from '../detail.js';
import { lit, shine } from '../parts/lamps.js';
import { Beams, Wash } from '../beam.js';

const LEGS = 6; // pieces that a beam has at most, see TURNS in core/elements/lasers.js
const LIGHTS = 2; // so many beams have a lamp that lights up the parts where they end
const RED = '#ff2a3a';
const UP = new THREE.Vector3(0, 1, 0);
const SIDEWAYS = [0, 0, -Math.PI / 2]; // lays what turned() made along x

// ---- the instrument ----------------------------------------------------------

/** What turns: [geometry of the casing, of the bright trim, of the lens]. The lens is on the spot, the beam leaves along x. */
function instrument(h) {
  const along = (outline, opts) => turned(outline, { seg: 28, steps: 2, ...opts }); // [radius, x]
  const ribs = Array.from({ length: 6 }, (_, i) => -3.62 + i * 0.24).flatMap((x) => [[0.5, x, 0], [0.86, x, 0.03], [0.86, x + 0.11, 0.03], [0.5, x + 0.11, 0]]);
  const barrel = along([[0, -4.02], [0.5, -4.02, 0.12], [0.62, -3.78, 0.05], [0.62, -3.7, 0.02], ...ribs, [0.5, -2.1, 0.03], [0.62, -2.05, 0.05], [0.62, -0.62, 0.05], [0.56, -0.55, 0.03], [0.56, 0, 0]]);
  const at = (x, y, z, turn = null) => place([x, y, z], turn);
  const casing = merge([
    [barrel, at(0, h, 0, SIDEWAYS)],
    [box(3, 0.14, 0.8, 0.05), at(-1.5, 0.27, 0)], // the arm of the turntable
    ...[-0.76, 0.76].flatMap((z) => [
      [box(0.62, h - 0.05, 0.12, 0.05), at(-1.35, 0.2 + (h - 0.05) / 2, z)],
      [box(0.46, 0.12, 0.3, 0.04), at(-1.35, 0.36, z * 0.86)],
    ]),
    [rod([new THREE.Vector3(-3.95, h, 0), new THREE.Vector3(-4.35, h - 0.05, 0), new THREE.Vector3(-4.3, 0.36, 0.1), new THREE.Vector3(-3.1, 0.24, 0.12), new THREE.Vector3(-2.7, 0.27, 0.1)], 0.1, { seg: 8, bend: 0.5 })], // its cable
  ]);
  const trim = merge([
    [along([[0.4, -0.3, 0.02], [0.72, -0.3, 0.05], [0.76, 0.02, 0.07], [0.6, 0.12, 0.03], [0.44, 0.1, 0.03], [0.4, -0.06, 0.02]]), at(0, h, 0, SIDEWAYS)], // the ring around the lens
    [along([[0.6, -1.98, 0.02], [0.68, -1.98, 0.03], [0.68, -1.74, 0.03], [0.6, -1.74, 0.02]]), at(0, h, 0, SIDEWAYS)],
    ...[-1, 1].map((s) => [turned([[0, 0], [0.27, 0], [0.27, 0.12, 0.04], [0.2, 0.17, 0.04], [0, 0.17]], { seg: 20, flutes: { n: 10, deep: 0.03, from: 0, to: 0.2 } }), at(-1.35, h, s * 0.82, [s * (Math.PI / 2), 0, 0])]), // the screws it swings on
    [turned([[0, 0], [0.09, 0, 0.02], [0.09, 0.06, 0.03], [0, 0.08]], { seg: 14 }), at(-2.05, h + 0.58, 0)],
  ]);
  const lens = merge([
    [along([[0, -0.12], [0.44, -0.12, 0.02], [0.4, 0, 0.06], [0.24, 0.06, 0.1], [0, 0.09]]), at(0, h, 0, SIDEWAYS)],
    [turned([[0, 0.05], [0.065, 0.05, 0.02], [0.05, 0.11, 0.03], [0, 0.13]], { seg: 14 }), at(-2.05, h + 0.58, 0)], // a small lamp that says it is on
  ]);
  return [casing, trim, lens];
}

// ---- crystals ----------------------------------------------------------------

const SIDES = 8;
const RINGS = [[0.3, 0.52], [1, 1.35], [0.8, 2.45], [0.3, 3.3]]; // [radius, height] of a crystal 1 cm thick, from the bottom up

/** The faces of a crystal, and the same as planes [normal, distance], for the light on its way through it. */
function cut() {
  const ring = ([r, y]) => Array.from({ length: SIDES }, (_, i) => { const a = ((i + 0.5) * 2 * Math.PI) / SIDES; return new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)); });
  const rings = RINGS.map(ring);
  const [position, normal] = [[], []];
  const planes = [];
  const face = (...p) => { // seen from outside its corners run against the clock
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    planes.push(new THREE.Vector4(n.x, n.y, n.z, n.dot(p[0])));
    for (let i = 2; i < p.length; i++) for (const q of [p[0], p[i - 1], p[i]]) { position.push(...q.toArray()); normal.push(...n.toArray()); }
  };
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    face(rings[k - 1][i], rings[k][i], rings[k][j], rings[k - 1][j]);
  }
  face(...rings.at(-1).slice().reverse());
  face(...rings[0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return { g, planes };
}

/**
 * Cut crystal. The light is followed into it and from face to face, four times, as it happens in a real stone; that is what
 * makes it sparkle when the camera moves. What it finds outside is a dark hall with a few bright panels, and inside the beam,
 * once that has found the stone: every face shows another piece of it.
 */
function stone(planes, h) {
  return new THREE.ShaderMaterial({
    uniforms: { planes: { value: planes }, level: { value: 1 } },
    toneMapped: false,
    vertexShader: `
      attribute vec3 hue, fire;
      varying vec3 p, n, eye, colour, beam;
      varying float blaze;
      void main() {
        mat4 m = modelViewMatrix * instanceMatrix;
        p = position;
        n = normal;
        colour = hue;
        blaze = fire.x;
        beam = vec3(fire.y, 0.0, fire.z);
        eye = (inverse(m) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * m * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec4 planes[${planes.length}];
      uniform float level;
      varying vec3 p, n, eye, colour, beam;
      varying float blaze;
      float hall(vec3 d) {
        float top = smoothstep(0.72, 0.8, d.y) * 1.5;
        float side = smoothstep(0.86, 0.9, dot(d, normalize(vec3(0.8, 0.35, 0.45)))) * 2.4 + smoothstep(0.93, 0.95, dot(d, normalize(vec3(-0.75, 0.5, 0.2)))) * 3.0;
        float low = smoothstep(-0.2, 0.4, d.y) * 0.12 + 0.02;
        return (top + side + low + 0.5 * smoothstep(0.06, 0.0, abs(d.y - 0.12))) * level;
      }
      void main() {
        vec3 v = normalize(p - eye);
        float face = clamp(-dot(v, n), 0.0, 1.0);
        float shine = 0.06 + 0.94 * pow(1.0 - face, 5.0);
        vec3 light = vec3(shine * hall(reflect(v, n)));
        vec3 clear = mix(vec3(0.55), colour, 0.8) * 0.9 + 0.08; // what is left of white light after 1 cm
        vec3 at = p;
        vec3 d = refract(v, n, 1.0 / 1.75);
        float through = 1.0 - shine;
        float gone = 0.0;
        float near = 0.0; // how close it comes to the beam
        float glint = 0.0; // and how much of it runs along with the light that is thrown about in there
        for (int i = 0; i < 4; i++) {
          float t = 100.0;
          vec3 m = -d;
          for (int j = 0; j < ${planes.length}; j++) {
            float to = dot(planes[j].xyz, d);
            if (to > 0.0001) {
              float s = (planes[j].w - dot(planes[j].xyz, at)) / to;
              if (s < t) { t = s; m = planes[j].xyz; }
            }
          }
          t = max(t, 0.0);
          vec3 off = at - vec3(0.0, ${h.toFixed(3)}, 0.0);
          float along = dot(d, beam);
          off += d * clamp((along * dot(off, beam) - dot(off, d)) / max(1.0 - along * along, 0.01), 0.0, t);
          off -= beam * dot(off, beam);
          float miss = dot(off, off);
          near += through * (exp(-miss * 60.0) + 0.3 * exp(-miss * 7.0));
          float with = abs(dot(d, vec3(0.602, 0.421, 0.678)));
          with *= with;
          with *= with;
          glint += through * with * with;
          at += d * t;
          gone += t;
          vec3 o = refract(d, -m, 1.75);
          float back = 1.0;
          if (dot(o, o) > 0.0) {
            float x = clamp(dot(o, m), 0.0, 1.0);
            back = 0.07 + 0.93 * pow(1.0 - x, 5.0);
            // red, green and blue do not leave by quite the same way
            vec3 split = vec3(hall(normalize(o - m * 0.035)), hall(o), hall(normalize(o + m * 0.035)));
            light += through * (1.0 - back) * split * pow(clear, vec3(gone));
          }
          through *= back;
          d = reflect(d, m);
        }
        float rim = pow(1.0 - face, 2.0);
        light += blaze * (colour * (0.08 + 1.8 * near + 1.2 * glint + 0.15 * rim) + mix(colour, vec3(1.0), 0.7) * (2.6 * near * near + 0.3 * glint * glint));
        gl_FragColor = vec4(light, 1.0);
      }`,
  });
}

/** A brass foot that holds a crystal by four claws. */
function foot(r) {
  const claw = (a) => [rod([[0.2, 0.3], [0.52, 0.42], [0.72, 0.86], [0.93, 1.2]].map(([x, y]) => new THREE.Vector3(x * r * Math.cos(a), y, x * r * Math.sin(a))), 0.07, { seg: 7, bend: 0.3 })];
  return merge([
    [turned([[0, 0], [0.92 * r, 0], [0.92 * r, 0.12, 0.05], [0.55 * r, 0.2, 0.08], [0.32 * r, 0.42, 0.04], [0, 0.46]], { seg: 36 })],
    ...[0, 1, 2, 3].map((i) => claw((i * Math.PI) / 2 + Math.PI / 8)),
  ]);
}

// ---- mirror walls ------------------------------------------------------------

const SEEN = 6; // beams that a mirror shows
const BALLS = 3; // and balls

/** What a mirror is made of: it follows the way of the light on to the painted playfield, the balls and the beams before it. */
function silver(view) {
  const glass = new THREE.MeshStandardMaterial({ color: '#e9f2f6', metalness: 1, roughness: 0.03 });
  const four = (n) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
  const [balls, from, to, hue] = [four(BALLS), four(SEEN), four(SEEN), four(SEEN)];
  const level = { value: 1 };
  glass.onBeforeRender = () => {
    level.value = (0.3 + 0.7 * view.gi.level) * view.keyLight.intensity;
    balls.value.forEach((v, i) => {
      const b = view.physics.balls[i];
      if (b) v.set(b.x - view.W / 2, b.z, view.L / 2 - b.y, b.r);
      else v.w = 0;
    });
    const rig = view.dyn.lasers;
    let n = 0;
    for (const node of rig?.nodes ?? []) {
      for (let i = 1; i < node.path.length && n < SEEN && node.k > 0.01; i++, n++) {
        const [p, q] = [node.path[i - 1], node.path[i]];
        from.value[n].set(p[0] - view.W / 2, rig.h, view.L / 2 - p[1], 0);
        to.value[n].set(q[0] - view.W / 2, rig.h, view.L / 2 - q[1], 0);
        hue.value[n].set(node.color.r, node.color.g, node.color.b, node.k);
      }
    }
    for (; n < SEEN; n++) hue.value[n].w = 0;
  };
  glass.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { art: { value: view.dyn.playfield.map }, size: { value: new THREE.Vector2(view.W, view.L) }, level, balls, from, to, hue });
    const ways = 'varying vec3 vSpot;\nvarying vec3 vEye;\nvarying vec3 vOut;\n';
    s.vertexShader = `${ways}${s.vertexShader}`
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSpot = position;\nvOut = normal;\nvEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;');
    s.fragmentShader = `${ways}
      uniform sampler2D art;
      uniform vec2 size;
      uniform float level;
      uniform vec4 balls[${BALLS}], from[${SEEN}], to[${SEEN}], hue[${SEEN}];
      vec3 table(vec3 p, vec3 d, vec3 sky) { // what one sees from p along d
        if (d.y > -0.001) return sky;
        vec3 there = p - d * (p.y / d.y);
        vec2 uv = vec2(there.x / size.x + 0.5, 0.5 - there.z / size.y);
        vec2 in2 = step(vec2(0.0), uv) * step(uv, vec2(1.0));
        return mix(sky * 0.15, texture2D(art, uv).rgb * level * 0.75, in2.x * in2.y);
      }
      ${s.fragmentShader}`
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        vec3 seen = reflect(normalize(vSpot - vEye), normalize(vOut));
        vec3 sky = radiance;
        radiance = table(vSpot, seen, sky);
        float far = 400.0;
        for (int i = 0; i < ${BALLS}; i++) {
          vec3 o = vSpot - balls[i].xyz;
          float b = dot(o, seen);
          float h = b * b - dot(o, o) + balls[i].w * balls[i].w;
          if (balls[i].w <= 0.0 || h <= 0.0 || b > 0.0) continue;
          far = -b - sqrt(h);
          vec3 at = vSpot + seen * far;
          vec3 on = reflect(seen, (at - balls[i].xyz) / balls[i].w);
          radiance = table(at, on, vec3(0.05 + 0.5 * on.y * on.y + 1.6 * smoothstep(0.78, 0.86, on.y)) * level * 0.4) * 0.85;
        }
        for (int i = 0; i < ${SEEN}; i++) { // how close the way passes by a beam
          if (hue[i].w <= 0.0) continue;
          vec3 way = to[i].xyz - from[i].xyz;
          float len = length(way);
          way /= max(len, 0.001);
          vec3 w = vSpot - from[i].xyz;
          float ua = dot(seen, way);
          float t = (ua * dot(way, w) - dot(seen, w)) / max(1.0 - ua * ua, 0.001);
          float where = clamp(dot(w + seen * t, way), 0.0, len);
          vec3 off = w + seen * clamp(t, 0.0, far) - way * where;
          float d2 = dot(off, off);
          radiance += hue[i].w * smoothstep(0.0, 0.8, t) * (mix(hue[i].rgb, vec3(1.0), 0.5) * 3.0 * exp(-d2 * 260.0) + hue[i].rgb * 0.35 * exp(-d2 * 5.0));
        }`);
  };
  return glass;
}

/** Silvered glass in a chrome frame, along the points of a wall. */
export function mirror(view, pts) {
  const high = 2.5;
  const steel = view.stock('rail', 'chrome');
  if (view.dyn.playfield?.map && !view.stocks.has('mirror')) view.stocks.set('mirror', silver(view));
  const glass = view.stocks.get('mirror') ?? steel;
  for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1], pts[i]];
    const way = q.clone().sub(p);
    const len = way.length();
    const turn = [0, Math.atan2(-way.z, way.x), 0];
    const mid = p.clone().add(q).multiplyScalar(0.5);
    const put = (g, mat, x, y) => view.still(g, mat, mid.clone().add(way.clone().setLength(x || 1e-9)).add(UP.clone().multiplyScalar(y)), turn);
    put(box(len - 0.1, high, 0.2, 0.05), glass, 0, 0.2 + high / 2);
    put(box(len, 0.2, 0.42, 0.06), steel, 0, 0.1);
    put(box(len, 0.16, 0.36, 0.07), steel, 0, 0.26 + high);
    for (const s of [-1, 1]) put(turned([[0, 0], [0.2, 0], [0.2, high + 0.34, 0.06], [0.1, high + 0.46, 0.05], [0, high + 0.48]], { seg: 20 }), steel, s * (len / 2), 0);
  }
}

// ---- all lasers of a table ---------------------------------------------------

class Rig {
  constructor(view, root) {
    this.view = view;
    this.h = view.layout.ballRadius;
    const all = (this.all = view.physics.el.lasers);
    const aims = all.flatMap((it) => (it.cfg.aims || []).map((aim) => ({ it, aim })));
    this.beams = new Beams(view, all.length * (2 * LEGS + 1) + aims.length);
    this.wash = new Wash(view, all.length * LEGS + aims.length);
    root.add(this.beams.mesh, this.wash.mesh);

    const n = all.length;
    const [casing, trim, lens] = instrument(this.h);
    const copies = (g, material) => {
      const m = new THREE.InstancedMesh(g, material, n);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      root.add(m);
      return m;
    };
    this.casing = copies(casing, view.mat({ color: '#4a505c', metalness: 0.9, roughness: 0.42 }, {}, 'brushed'));
    this.trim = copies(trim, view.stock('rail', 'chrome'));
    this.lens = lit(view, lens, view.mat({ color: '#e8f4ff', roughness: 0.08, clearcoat: 1 }), all.map(() => new THREE.Matrix4()), 'outgoingLight = outgoingLight * 0.5 + glow * (1.0 + 2.5 * smoothstep(0.4, 0.0, length(at.yz - vec2(' + this.h.toFixed(3) + ', 0.0))));');
    this.lens.frustumCulled = false;
    root.add(this.lens);
    this.turning = [this.casing, this.trim, this.lens];
    for (const { cfg } of all) view.still(disc(1.32, 0.2, 0.06, 1.26, { seg: 48 }), view.stock('rail', 'brushed'), view.P(cfg.x, cfg.y, 0));

    if (aims.length) {
      const { g, planes } = cut();
      const mesh = (this.stones = new THREE.InstancedMesh(g, stone(planes, this.h), aims.length));
      const hue = new THREE.InstancedBufferAttribute(new Float32Array(aims.length * 3), 3);
      this.fire = new THREE.InstancedBufferAttribute(new Float32Array(aims.length * 3), 3).setUsage(THREE.DynamicDrawUsage); // how much, and which way the beam goes
      g.setAttribute('hue', hue);
      g.setAttribute('fire', this.fire);
      const brass = view.mat({ color: '#c89a4a', metalness: 0.95, roughness: 0.28 }, {}, 'brushed');
      aims.forEach(({ it, aim }, i) => {
        const r = aim.r ?? 1.1;
        const color = new THREE.Color(aim.color || it.cfg.color || RED);
        mesh.setMatrixAt(i, new THREE.Matrix4().compose(view.P(aim.x, aim.y, 0), new THREE.Quaternion().setFromAxisAngle(UP, i * 0.7), new THREE.Vector3(r, 1, r)));
        hue.setXYZ(i, color.r, color.g, color.b);
        view.still(foot(r), brass, view.P(aim.x, aim.y, 0), [0, i * 0.7, 0]);
      });
      mesh.castShadow = true;
      root.add(mesh);
    }
    this.aims = aims.map(({ it, aim }, i) => ({ it, id: aim.id, i, k: 0, turn: 0, r: aim.r ?? 1.1, at: view.P(aim.x, aim.y, 0), heart: view.P(aim.x, aim.y, 1.6), color: new THREE.Color(aim.color || it.cfg.color || RED) }));

    this.lamps = all.slice(0, LIGHTS).map((it) => {
      const l = new THREE.PointLight(it.cfg.color || RED, 0, 26, 2);
      root.add(l);
      return l;
    });
    this.nodes = all.map((it, i) => ({ i, k: it.on ? 1 : 0, path: [[it.cfg.x, it.cfg.y]], color: new THREE.Color(it.cfg.color || RED), aims: this.aims.filter((o) => o.it === it) }));
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(1, 1, 1);
  }

  at(v, p) {
    return v.set(p[0] - this.view.W / 2, this.h, this.view.L / 2 - p[1]);
  }

  update(it, node, dt, t) {
    const { beams, wash, _a: a, _b: b } = this;
    const { i, color } = node;
    node.k += ((it.on ? 1 : 0) - node.k) * Math.min(1, dt * 22);
    if (it.path.length > 1) node.path = it.path; // it fades out where it was
    const k = node.k < 0.01 ? 0 : node.k * (0.94 + 0.06 * Math.sin(t * 31 + i * 2));

    // the instrument turns with its beam
    this._m.compose(a.set(it.cfg.x - this.view.W / 2, 0, this.view.L / 2 - it.cfg.y), this._q.setFromAxisAngle(UP, it.a), this._s);
    for (const m of this.turning) {
      m.setMatrixAt(i, this._m);
      m.instanceMatrix.needsUpdate = true;
    }
    shine(this.lens, i, color, k * 1.6);

    const first = i * (2 * LEGS + 1);
    const { path } = node;
    for (let n = 0; n < LEGS; n++) {
      const leg = first + n;
      const dot = leg + LEGS;
      if (!k || n + 1 >= path.length) {
        beams.hide(leg);
        beams.hide(dot);
        wash.hide(i * LEGS + n);
        continue;
      }
      this.at(a, path[n]);
      this.at(b, path[n + 1]);
      const left = 1 - 0.08 * n; // every mirror takes a little
      beams.laser(leg, a, b, color, k * left);
      wash.line(i * LEGS + n, a, b, color, k * left * 0.5);
      beams.dot(dot, b, color, k * left * (n + 2 === path.length ? 1 : 0.55), 0.17, 1.9);
    }
    this.at(a, path[0]);
    beams.dot(first + 2 * LEGS, a.setY(this.h + 0.05), color, k * 0.35, 0.2, 1.5);

    const lamp = this.lamps[i];
    if (lamp && path.length > 1) {
      this.at(b, path[path.length - 1]);
      this.at(a, path[path.length - 2]);
      lamp.position.copy(b).addScaledVector(a.sub(b).normalize(), 1.2); // in the beam, so that its mirror image in the lacquer lies in that of the beam
      lamp.intensity = 24 * k;
    }
    for (const o of node.aims) {
      const found = k && this.view.physics.time - (it.lit.get(o.id) ?? -9) < 0.1;
      o.k += ((found ? 1 : 0) - o.k) * Math.min(1, dt * (found ? 14 : 3));
      if (o.k < 0.004) o.k = 0;
      if (found && path.length > 1) {
        const [p, q] = [path[path.length - 2], path[path.length - 1]];
        o.turn = Math.atan2(p[1] - q[1], q[0] - p[0]) + o.i * 0.7; // as the stone sees it, which is turned itself
      }
      this.fire.setXYZ(o.i, o.k * (0.92 + 0.08 * Math.sin(t * 9 + o.i)), Math.cos(o.turn), Math.sin(o.turn));
      this.fire.needsUpdate = true;
      const slot = this.all.length * (2 * LEGS + 1) + o.i;
      const pool = this.all.length * LEGS + o.i;
      if (o.k) {
        beams.dot(slot, o.heart, o.color, o.k * 0.5, 0, 5.5);
        wash.pool(pool, o.at, 9.5, o.color, o.k * 1.1, t * 0.16 + it.a);
      } else {
        beams.hide(slot);
        wash.hide(pool);
      }
    }
    if (i === this.all.length - 1) { // the last one: the drawings of all are complete
      beams.update(t, 0.35);
      wash.update(t);
    }
  }
}

export default {
  build(view, it, root) {
    const rig = (view.dyn.lasers ||= new Rig(view, root));
    return rig.nodes[rig.all.indexOf(it)];
  },
  update(view, it, node, dt, t) {
    view.dyn.lasers.update(it, node, dt, t);
  },
};
