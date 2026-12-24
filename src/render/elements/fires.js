// Fires: a brass ring let into the playfield, blackened with soot, an iron grate that the ball rolls over, coals in the pit
// below it, and the flame that stands on them. The wood around it is scorched. How high it burns, and how it leans when a
// ball goes through it, comes from the physics; the flame itself is in ../flames.js.
import * as THREE from 'three';
import { merge, place, rock, rod, turned } from '../detail.js';
import { INCANDESCENT, emberLight, flame, gain, heat, noise } from '../flames.js';

const TAU = Math.PI * 2;
const DEEP = -2.1; // the bottom of the pit
const LIGHTS = 3; // so many fires throw light on what is around them, on a phone one. Every light makes the whole table dearer to draw

/**
 * A material that the fire changes. `glsl` sets `hot` (0.4 red, 1 yellow), and may darken diffuseColor. It knows the spot `at`
 * (cm, the middle of the grate is 0, 0, 0), noise `n`, and `fire`: how hot the metal has become, the time, the pit's radius.
 */
function burnt(view, mat, fire, glsl) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: { value: noise(view.renderer) }, uGain: gain(view), fire });
    s.vertexShader = `varying vec3 vIn;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = position;')}`;
    s.fragmentShader = `uniform highp sampler3D uNoise;\nuniform vec3 fire;\nvarying vec3 vIn;\n${INCANDESCENT}\n${s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 at = vIn; float hot = 0.0, far = length(at.xz) / fire.z; vec4 n = texture(uNoise, at * 0.11 + vec3(0.0, -fire.y, 0.0)); ${glsl} totalEmissiveRadiance += incandescent(hot); }`)}`;
  };
  mat.customProgramCacheKey = () => glsl;
  return mat;
}
const SOOT = (from, to) => `float soot = smoothstep(${from.toFixed(2)}, ${to.toFixed(2)}, length(at.xz) - fire.z + (n.r - 0.5) * 2.2); diffuseColor.rgb *= mix(1.0, 0.07, soot); roughnessFactor = mix(roughnessFactor, 0.95, soot); metalnessFactor *= 1.0 - 0.8 * soot;`;

export default {
  build(view, it, root) {
    const { x, y, r, tall } = it.cfg;
    const g = new THREE.Group();
    g.position.copy(view.P(x, y));
    root.add(g);
    const wide = r + 0.25; // the hole in the wood
    const fire = { value: new THREE.Vector3(it.k, 0, wide) };
    const add = (geometry, mat, shadow = true) => { const m = new THREE.Mesh(geometry, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m; };

    const brass = burnt(view, view.mat({ color: '#c8994a', roughness: 0.38, metalness: 0.9 }, {}, 'brushed'), fire, SOOT(1.05, 0.1));
    add(turned([[wide + 0.78, -0.02], [wide + 0.72, 0.1, 0.05], [wide + 0.1, 0.13, 0.05], [wide - 0.1, 0.02, 0.04], [wide - 0.1, -0.35]], { seg: 72, steps: 2 }), brass);
    for (let i = 0; i < 6; i++) { const t = ((i + 0.5) * TAU) / 6; view.fasten('screw', view.P(x + (wide + 0.43) * Math.cos(t), y + (wide + 0.43) * Math.sin(t), 0.09), 0.16); }

    // the pan, and in it the grate: bars across, held by rings
    const iron = burnt(view, view.mat({ color: '#1f1c1a', roughness: 0.85, metalness: 0.2 }, {}, 'cast'), fire, 'hot = fire.x * 0.66 * smoothstep(1.0, 0.2, far) * smoothstep(0.32, 0.65, n.r * 0.6 + n.g * 0.4);');
    const pieces = [[turned([[wide - 0.02, -0.02], [wide - 0.02, DEEP + 0.6, 0.6], [wide * 0.6, DEEP, 0.6], [0, DEEP]], { seg: 48, steps: 2 })]];
    const circle = (q) => { const n = Math.max(12, Math.round(q * 14)); return Array.from({ length: n }, (_, i) => new THREE.Vector3(q * Math.cos((i * TAU) / n), -0.12, q * Math.sin((i * TAU) / n))); };
    const rings = Math.max(2, Math.round(wide / 0.95));
    for (let i = 1; i < rings; i++) pieces.push([rod(circle((wide * i) / rings), 0.13, { seg: 8, smooth: true, closed: true, per: 5 })]);
    const spokes = Math.max(6, 2 * Math.round(wide * 1.6));
    for (let i = 0; i < spokes; i++) {
      const [c, s] = [Math.cos((i * TAU) / spokes), Math.sin((i * TAU) / spokes)];
      const from = i % 2 ? wide / rings : 0.05;
      pieces.push([rod([new THREE.Vector3(from * c, -0.2, from * s), new THREE.Vector3(wide * c, -0.2, wide * s)], 0.13, { seg: 8 })]);
    }
    add(merge(pieces), iron);

    const coal = burnt(view, view.mat({ color: '#1b1715', roughness: 1 }, {}, 'cast'), fire, 'hot = (0.25 + 0.75 * fire.x) * (0.25 + 0.95 * smoothstep(0.42, 0.75, n.r * 0.7 + n.g * 0.3)) * smoothstep(-0.55, -1.15, at.y + 0.5 * n.b) * smoothstep(1.02, 0.6, far);');
    const n = Math.round(9 * r);
    add(merge(Array.from({ length: n }, (_, i) => {
      const q = Math.sqrt((i + 0.5) / n) * (wide - 0.35);
      const s = 0.75 + 0.35 * Math.sin(i * 7.3);
      return [rock(s * 1.25, s, s * 1.1, i + 1, { detail: 2, cut: 6 }), place([q * Math.cos(i * 2.4), -1.35 + 0.22 * Math.sin(i * 3.1), q * Math.sin(i * 2.4)], [i, i * 2, i * 3])];
    })), coal, false);

    // the wood around it has seen some heat
    const scorch = new THREE.Mesh(new THREE.RingGeometry(wide + 0.6, wide + 4.2, 72, 1).rotateX(-TAU / 4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { uNoise: { value: noise(view.renderer) }, uR: { value: wide }, uAt: { value: new THREE.Vector2(x, y) } },
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, // it takes light away: what is printed there is still to be seen where it is only brown
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform highp sampler3D uNoise; uniform float uR; uniform vec2 uAt; varying vec2 vP;
        void main() {
          float side = texture(uNoise, vec3(vP * 0.045, uAt.x * 0.13)).r - 0.5;
          float grain = texture(uNoise, vec3(vP.x * 0.15, vP.y * 0.02, uAt.y * 0.1)).g * 0.6 + texture(uNoise, vec3(vP.x * 0.45, vP.y * 0.045, uAt.y * 0.17)).b * 0.4 - 0.5; // it eats its way along the grain
          float burnt = 1.0 + 3.2 * side + 2.6 * grain - (length(vP) - uR - 0.7); // cm: how far from here the wood is still brown
          vec3 left = mix(vec3(0.62, 0.42, 0.27), vec3(0.1, 0.075, 0.06), smoothstep(0.0, 1.9, burnt));
          gl_FragColor = vec4(mix(vec3(1.0), left, smoothstep(-1.5, 0.6, burnt) * smoothstep(3.5, 2.6, length(vP) - uR - 0.7)), 1.0);
        }`,
    }));
    scorch.position.y = 0.008;
    g.add(scorch);

    view.dyn.fires = (view.dyn.fires || 0) + 1;
    const shines = view.dyn.fires <= (view.quality.smooth ? LIGHTS : 1);
    const f = flame(view, { r: r * 0.92, tall, hole: wide - 0.12, below: 0.9, light: shines ? 14 * tall : 0, embers: 4 * r, air: shines });
    f.k = it.k;
    g.add(f);
    emberLight(view);
    if (view.quality.smooth) view.smoke({ amount: 0 }); // a burning ball leaves some behind: here too, everything has to be ready before
    return { f, fire: fire.value, inside: 0 };
  },
  update(view, it, n, dt) {
    n.f.k = it.k;
    if (it.inside.size > n.inside) n.f.flare(); // the ball stirs it up
    n.inside = it.inside.size;
    n.fire.x += (it.k - n.fire.x) * Math.min(1, dt * (it.k > n.fire.x ? 0.9 : 0.35)); // iron takes its time
    n.fire.y += dt * 0.04;
    if (it === view.physics.el.fires[0]) for (const b of view.physics.balls) { const m = view.ballMeshes.get(b.id); if (m) heat(view, m, b); }
  },
};
