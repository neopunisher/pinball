// Mirror walls: a wall of mat 'mirror' is silvered glass. It shows the playfield before it, the balls and the beams of lasers.
import * as THREE from 'three';
import { box, turned } from './detail.js';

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
    const put = (g, mat, x, y) => view.still(g, mat, mid.clone().add(way.clone().setLength(x || 1e-9)).add(new THREE.Vector3(0, y, 0)), turn);
    put(box(len - 0.1, high, 0.2, 0.05), glass, 0, 0.2 + high / 2);
    put(box(len, 0.2, 0.42, 0.06), steel, 0, 0.1);
    put(box(len, 0.16, 0.36, 0.07), steel, 0, 0.26 + high);
    for (const s of [-1, 1]) put(turned([[0, 0], [0.2, 0], [0.2, high + 0.34, 0.06], [0.1, high + 0.46, 0.05], [0, high + 0.48]], { seg: 20 }), steel, s * (len / 2), 0);
  }
}
