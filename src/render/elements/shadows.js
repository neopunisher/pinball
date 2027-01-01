// Solid shadows: the sun, the things that stand in its light, and what they throw on the playfield.
//
//   the sun     a small glowing ball that floats over the table on the side the light comes from, as high as it stands in the
//               sky: low over the right wall at dawn, over the player's end at noon, low over the left wall at dusk. At night
//               the moon goes the same way. x, y: the spot it circles (default: the great gnomon, or the middle of the table),
//               far: how far from that spot, 27 cm. color: of its light at noon. While it is held still, a ring stands around it.
//               In front of a ball it grows thin, so that it never hides one
//   a gnomon    style 'obelisk' (a tapered shaft with a brass tip on two steps), 'fin' (the blade of a sundial on its round
//               dial) or 'ring' (an armillary sphere on a baluster). color: of its stone. All are r wide where a ball meets them
//   its shadow  lies exactly where the physics has it: dark, sharp at the rim, softer towards the tip, with a thin cold line
//               inside the rim while it is solid
//   a stone     a stepped block of sandstone with a glazed tile on top, which shines while the stone strikes. color: of the tile
//   a lantern   a post with a glass head: lit, it glows and lights what stands around it
import * as THREE from 'three';
import { STONE } from '../../core/elements/shadows.js';
import { box, merge, outline, place, plate, solid, turned } from '../detail.js';
import { lit, shine } from '../parts/lamps.js';

const SAND = '#d9b98a';
const TILE = '#2fb6b0';
const BRASS = { color: '#e8b23a', metalness: 0.95, roughness: 0.3 };
const NIGHT = new THREE.Color('#0a1030');
const LOW_SUN = new THREE.Color('#ff6a2a');
const MOON = new THREE.Color('#9fb4ff');
const UP = new THREE.Vector3(0, 1, 0);

/** A square shaft that narrows from half the width a at height y0 to b at y1, open at both ends: every side is flat. */
function shaft(a, b, y0, y1, tip = null) {
  const ring = (r, y) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]];
  const [low, high] = [ring(a, y0), ring(b, y1)];
  const [pos, uv] = [[], []];
  const face = (pts, uvs) => pts.forEach((p, i) => { pos.push(...p); uv.push(...uvs[i]); });
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const [u0, u1, v0, v1] = [i * 0.5, i * 0.5 + 0.5, y0 / 4, y1 / 4];
    if (tip === null) face([low[i], low[j], high[j], low[i], high[j], high[i]], [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]);
    else face([low[i], low[j], [0, tip, 0]], [[u0, v0], [u1, v0], [(u0 + u1) / 2, tip / 4]]);
  }
  return solid(pos, null, uv);
}

/** The three kinds of gnomon, h high and r wide at the foot: [[geometry, which material], ...]. */
const GNOMONS = {
  obelisk(h, r) {
    const step = Math.min(0.5, h * 0.09);
    const point = Math.min(1.1 * r, h * 0.2);
    const [foot, neck] = [2 * step, h - point];
    const wide = (y) => 0.5 * r - (0.19 * r * (y - foot)) / (neck - foot) + 0.025; // the shaft there, and a little more
    const band = (y, tall) => shaft(wide(y), wide(y + tall), y, y + tall);
    return [
      [merge([[box(1.62 * r, step, 1.62 * r, 0.05, 1), place([0, step / 2, 0])]]), 'stone'],
      [merge([[box(1.26 * r, step, 1.26 * r, 0.04, 1), place([0, step * 1.5, 0])]]), 'tile'],
      [shaft(0.5 * r, 0.31 * r, foot, neck), 'stone'],
      [band(foot + 0.68 * (neck - foot), 0.1 * (neck - foot)), 'tile'],
      [band(neck - 0.05 * (neck - foot), 0.05 * (neck - foot)), 'brass'],
      [shaft(0.31 * r, 0, h - point, h - point, h), 'brass'],
    ];
  },
  fin(h, r) {
    const foot = 0.45;
    const blade = plate(outline([[-0.86 * r, 0], [0.86 * r, 0], [0.86 * r, h - foot], [0.6 * r, h - foot]], 0.06), 0.24, { round: 0.04, steps: 1 });
    // it lay flat: stand it up, its high end up the table, and put it in the middle of its dial
    const up = new THREE.Matrix4().makeTranslation(0, foot, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, -0.12, 0));
    return [
      [turned([[0, 0], [r, 0, 0.03], [r, 0.2, 0.04], [0.84 * r, 0.26, 0.03], [0.84 * r, foot, 0.04], [0, foot]], { seg: 32, steps: 1 }), 'stone'],
      [turned([[0.5 * r, foot], [0.74 * r, foot + 0.03, 0.02], [0.72 * r, foot + 0.07, 0.02], [0.5 * r, foot + 0.07]], { seg: 32, steps: 1 }), 'tile'],
      [merge([[blade, up]]), 'brass'],
    ];
  },
  ring(h, r) {
    const R = Math.max(0.6, Math.min(1.5 * r, (h - 2.95) / 2));
    const y = h - R - 0.1;
    const hoop = (turn, k = 1) => [new THREE.TorusGeometry(R * k, 0.07, 6, 36), place([0, y, 0], turn)];
    return [
      [turned([[0, 0], [r, 0, 0.03], [r, 0.22, 0.04], [0.55 * r, 0.42, 0.1], [0.3 * r, (y - R) * 0.55, 0.3], [0.46 * r, y - R - 0.16, 0.1], [0.2 * r, y - R, 0.04], [0, y - R]], { seg: 28, steps: 2 }), 'stone'],
      [merge([hoop([Math.PI / 2, 0, 0]), hoop([0, 0, 0.41], 0.93), hoop([0, Math.PI / 2, 0.41], 0.86), [new THREE.CylinderGeometry(0.045, 0.045, 2 * R + 0.5, 6), place([0, y, 0], [0, 0, 0.41])]]), 'brass'],
      [merge([[new THREE.SphereGeometry(0.26 * R + 0.08, 14, 10), place([0, y, 0])]]), 'tile'],
    ];
  },
};

const SHADE = {
  vertexShader: `uniform float len, r; varying vec2 at;
    void main() { float pad = r + 0.7; at = vec2(position.x * (len + 2.0 * pad) - pad, position.y * 2.0 * pad); gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 0.0, 1.0); }`,
  fragmentShader: `uniform float len, r, k, hard; uniform vec3 tint, line; varying vec2 at;
    void main() {
      float d = length(vec2(at.x - clamp(at.x, 0.0, len), at.y)) - r; // how far outside the shadow
      float soft = 0.07 + 0.3 * clamp(at.x / max(len, 1.0), 0.0, 1.0);
      float body = 1.0 - smoothstep(-0.02, soft, d);
      if (body * k < 0.004) discard;
      float rim = hard * smoothstep(0.1, 0.02, abs(d + 0.13)) * step(d, 0.0);
      gl_FragColor = vec4(mix(tint, line, 0.8 * rim), k * body * (0.9 + 0.06 * rim));
    }`,
};
const BALL = {
  vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 color; uniform float power, gain; varying vec3 n, v; void main() { gl_FragColor = vec4(color * gain * pow(max(dot(normalize(n), normalize(v)), 0.0), power), 1.0); }',
};
/** A ball of light that is bright in the middle and gone at its rim. */
const glow = (r, power) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.ShaderMaterial({ ...BALL, uniforms: { color: { value: new THREE.Color() }, power: { value: power }, gain: { value: 1 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.renderOrder = 6;
  return m;
};

/** Everything of the kind on a table: the still pieces are drawn in one go. */
class Rig {
  constructor(view, root) {
    this.view = view;
    const all = view.physics.el.shadows;
    const of = (kind) => all.filter((it) => (it.def.kind ?? 'gnomon') === kind);
    const made = new Map();
    const mat = (color, what) => {
      const key = what + color;
      if (!made.has(key)) made.set(key, what === 'brass' ? view.mat(BRASS, {}, 'brushed') : what === 'tile' ? view.mat({ color, roughness: 0.16, clearcoat: 1 }) : view.mat({ color, roughness: 0.86 }, {}, 'cast'));
      return made.get(key);
    };
    this.nodes = new Map();

    // gnomons and their shadows
    const flat = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
    for (const it of of('gnomon')) {
      const { x, y, color = SAND, style = 'obelisk' } = it.def;
      const at = view.P(x, y, 0);
      for (const [g, what] of (GNOMONS[style] || GNOMONS.obelisk)(it.cfg.h, it.cfg.r)) view.still(g, mat(what === 'tile' ? it.def.tile || TILE : color, what), at);
      const u = { len: { value: 0 }, r: { value: it.cfg.r }, k: { value: 0 }, hard: { value: 0 }, tint: { value: NIGHT.clone() }, line: { value: new THREE.Color('#5470c8') } };
      const mesh = new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...SHADE, uniforms: u, transparent: true, depthWrite: false, toneMapped: false }));
      mesh.position.set(at.x, 0.045, at.z);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      root.add(mesh);
      this.nodes.set(it, { kind: 'gnomon', mesh, u });
    }

    // hour stones: the blocks stand still, the tiles shine
    const stones = of('stone');
    if (stones.length) {
      const turn = (it) => { const g = of('gnomon').find((o) => o.def.id === it.cfg.of) || of('gnomon').find((o) => o.def.great) || of('gnomon')[0]; return g ? Math.atan2(it.def.y - g.def.y, it.def.x - g.def.x) - Math.PI / 2 : 0; };
      for (const it of stones) {
        const w = it.r * 1.36;
        view.still(merge([[box(w, STONE * 0.5, w, 0.07, 1), place([0, STONE * 0.25, 0])], [box(w * 0.8, STONE * 0.44, w * 0.8, 0.06, 1), place([0, STONE * 0.72, 0])]]), mat(it.def.stone || SAND, 'stone'), view.P(it.def.x, it.def.y, 0), [0, turn(it), 0]);
      }
      const tile = box(1, 0.16, 1, 0.04, 1);
      this.tiles = lit(view, tile, view.mat({ color: '#1d6f6c', roughness: 0.14, clearcoat: 1 }), stones.map((it) => place(view.P(it.def.x, it.def.y, STONE - 0.02), [0, turn(it), 0], it.r * 0.92)), 'outgoingLight = outgoingLight * (1.0 - 0.4 * min(1.0, glow.g)) + glow;');
      this.tiles.castShadow = false;
      root.add(this.tiles);
      stones.forEach((it, i) => this.nodes.set(it, { kind: 'stone', i, k: 0, color: new THREE.Color(it.def.color || '#5cf2e6') }));
    }

    // the lantern
    for (const it of of('lantern')) {
      const h = it.cfg.h;
      const at = view.P(it.def.x, it.def.y, 0);
      view.still(merge([
        [turned([[0, 0], [it.r, 0, 0.03], [it.r, 0.16, 0.04], [0.3 * it.r, 0.4, 0.1], [0.2 * it.r, h - 1.25, 0.05], [0.62 * it.r, h - 1.1, 0.04], [0.62 * it.r, h - 1, 0.02], [0, h - 1]], { seg: 20, steps: 1 })],
        [turned([[0.66 * it.r, h - 0.2], [0.7 * it.r, h - 0.14, 0.03], [0.2 * it.r, h, 0.08], [0, h + 0.1]], { seg: 20, steps: 1 })],
        ...[0, 1, 2, 3].map((i) => [new THREE.CylinderGeometry(0.035, 0.035, 0.82, 5), place([0.5 * it.r * Math.cos(0.785 + 1.571 * i), h - 0.6, 0.5 * it.r * Math.sin(0.785 + 1.571 * i)])]),
      ]), view.mat({ color: '#3a2f22', metalness: 0.8, roughness: 0.45 }, {}, 'cast'), at);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.44 * it.r, 0.5 * it.r, 0.8, 8), new THREE.MeshBasicMaterial({ color: '#2a1c0c', toneMapped: false }));
      glass.position.set(at.x, h - 0.6, at.z);
      const halo = glow(1.5, 2.2);
      halo.position.copy(glass.position);
      const lamp = new THREE.PointLight('#ffb45a', 0, 46, 1.6);
      lamp.position.copy(glass.position);
      root.add(glass, halo, lamp);
      this.nodes.set(it, { kind: 'lantern', glass, halo, lamp, dim: new THREE.Color('#2a1c0c'), bright: new THREE.Color('#ffd28a') });
    }

    // the sun, the moon, and what covers the sun in an eclipse
    const [sun] = of('sun');
    if (sun) {
      const g = of('gnomon').find((o) => o.def.great) || of('gnomon')[0];
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }));
      const cover = new THREE.Mesh(new THREE.SphereGeometry(1.06, 24, 16), new THREE.MeshBasicMaterial({ color: '#05060c', toneMapped: false }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.05, 6, 48), new THREE.MeshBasicMaterial({ color: '#fff4cf', toneMapped: false, transparent: true, depthWrite: false }));
      const [near, far] = [glow(2.1, 2.4), glow(4.6, 3.2)];
      const lamp = new THREE.PointLight('#ffffff', 0, 120, 1.2);
      const group = new THREE.Group();
      group.add(body, near, far, ring, lamp);
      cover.visible = false;
      root.add(group, cover);
      this.nodes.set(sun, { kind: 'sun', group, body, cover, ring, near, far, lamp, cx: sun.def.x ?? g?.def.x ?? (view.layout.laneX ?? view.layout.width) / 2, cy: sun.def.y ?? g?.def.y ?? 54, noon: new THREE.Color(sun.def.color || '#fff0c4'), c: new THREE.Color(), v: new THREE.Vector3(), w: new THREE.Vector3(), eye: new THREE.Vector3(), thin: 0 });
    }
  }

  update(it, n, dt, t) {
    const { view } = this;
    if (n.kind === 'gnomon') {
      n.mesh.visible = it.k > 0.01 && it.len > 0.05;
      if (!n.mesh.visible) return;
      n.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(it.dy, it.dx));
      n.u.len.value = it.len;
      n.u.k.value = it.k;
      n.u.hard.value += ((it.solid ? 1 : 0) - n.u.hard.value) * (n.met ? Math.min(1, dt * 8) : 1); // a model that has only just been built finds things as they are
      n.met = true;
      return;
    }
    if (n.kind === 'stone') {
      const struck = Math.max(0, 1 - (view.physics.time - it.hitT) * 2.5);
      n.k += ((it.lit ? 1 : 0) - n.k) * (n.met ? Math.min(1, dt * 7) : 1);
      n.met = true;
      shine(this.tiles, n.i, n.color, n.k * (0.75 + 0.25 * Math.sin(t * 5 + n.i)) + 0.05 + 1.4 * struck * struck);
      return;
    }
    if (n.kind === 'lantern') {
      const k = it.k * (0.93 + 0.07 * Math.sin(t * 13) * Math.sin(t * 7.3));
      n.glass.material.color.copy(n.dim).lerp(n.bright, it.on ? Math.max(0.35, k) : 0).multiplyScalar(1 + 1.4 * k);
      n.halo.material.uniforms.color.value.copy(n.bright);
      n.halo.material.uniforms.gain.value = 0.5 * k + (it.on ? 0.12 : 0);
      n.halo.visible = it.on;
      n.lamp.intensity = 80 * k;
      return;
    }
    // the sun by day, the moon by night: both come up over the right wall and go down over the left one
    const c = it.cfg;
    const day = it.u !== null;
    const u = day ? it.u : it.moon ?? 0;
    const phi = Math.PI - c.flat - (Math.PI - 2 * c.flat) * u;
    const alt = day ? it.alt : c.low + 0.7 * (c.high - c.low) * Math.sin(Math.PI * u);
    const out = c.far * Math.cos(alt);
    n.group.position.copy(view.P(n.cx - out * Math.cos(phi), n.cy - out * Math.sin(phi), 2 + c.far * Math.sin(alt)));
    // how much of a ball it would hide from whoever looks: then it thins out
    const eye = view.field.worldToLocal(n.eye.copy(view.camera.position));
    n.v.copy(n.group.position).sub(eye);
    const way = n.v.length();
    n.v.divideScalar(way);
    let over = 0;
    for (const b of view.physics.balls) {
      const far = n.w.set(b.x - view.W / 2, b.r + b.z, view.L / 2 - b.y).sub(eye).length();
      if (far < way) continue;
      const off = Math.acos(Math.min(1, n.w.divideScalar(far).dot(n.v))) * way; // cm beside it, where it floats
      over = Math.max(over, Math.min(1, Math.max(0, (4.2 - off) / 2)));
    }
    n.thin += (over - n.thin) * (n.met ? Math.min(1, dt * 12) : 1);
    n.met = true;
    const seen = 1 - 0.86 * n.thin;
    const edge = Math.min(1, u / 0.025, (1 - u) / 0.025); // it comes up out of nothing and goes down into it
    const high = Math.min(1, Math.max(0, (alt - c.low) / Math.max(0.01, c.high - c.low)));
    const ecl = day ? it.ecl : 0;
    n.c.copy(day ? LOW_SUN : MOON);
    if (day) n.c.lerp(n.noon, Math.sqrt(high));
    const size = (day ? 1.15 : 0.95) * (0.25 + 0.75 * edge);
    n.body.scale.setScalar(size);
    n.body.material.color.copy(n.c).multiplyScalar(day ? 1.9 : 1.1);
    n.body.material.opacity = seen;
    n.near.material.uniforms.color.value.copy(n.c);
    n.near.material.uniforms.gain.value = (day ? 0.75 : 0.35) * edge * (1 - 0.5 * ecl) * seen;
    n.far.material.uniforms.color.value.copy(n.c).lerp(MOON, 0.7 * ecl);
    n.far.material.uniforms.gain.value = ((day ? 0.38 : 0.2) * edge + 0.5 * ecl) * seen;
    n.far.scale.setScalar(1 + 0.35 * ecl + (it.heldT > 0 ? 0.08 * Math.sin(t * 9) : 0));
    n.lamp.color.copy(n.c);
    n.lamp.intensity = (day ? 70 * it.k : 16 * edge) * (0.55 + 0.45 * high);
    // held still: a ring around it, which closes as the time runs out
    const held = it.heldT > 0 ? it.heldT / c.hold : 0;
    n.ring.visible = held > 0;
    if (held > 0) {
      n.ring.quaternion.copy(view.camera.quaternion);
      n.ring.scale.setScalar(0.75 + 0.45 * Math.min(1, held));
      n.ring.material.opacity = Math.min(1, 4 * held);
    }
    // an eclipse: the dark disc slides in front of it, between it and whoever looks
    n.cover.visible = ecl > 0.01;
    if (!n.cover.visible) return;
    n.v.copy(eye).sub(n.group.position).normalize();
    n.w.crossVectors(UP, n.v).normalize();
    n.cover.position.copy(n.group.position).addScaledVector(n.v, 1.5).addScaledVector(n.w, 3.4 * (1 - ecl) * (1 - ecl));
    n.cover.scale.setScalar(size);
  }
}

export default {
  build(view, it, root) {
    const rig = (view.dyn.shadows ||= new Rig(view, root));
    return rig.nodes.get(it);
  },
  update(view, it, node, dt, t) {
    if (node) view.dyn.shadows.update(it, node, dt, t);
  },
};
