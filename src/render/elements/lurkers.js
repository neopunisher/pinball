// Lurkers: something lives under the floor. The painted wood itself swells and sinks as it crawls along, its skin stretched
// over a back with a ridge, in folds where it comes up; posts, lamps and screws lean over as it passes beneath them. Now and
// then it opens two eyes that shine through the wood.
//   { "id": "mole", "x": 26, "y": 62, "roam": 14, "r": 7.5, "h": 1.6, "color": "#a8ff3c", "eyes": 2 }
//     color: of its eyes. eyes: how many, 0 to 3. A wide and high one (r 8, h 2) is seen best, and best on a floor with lines on it
import * as THREE from 'three';
import { NOISE } from '../ball.js';
import { ground } from './wells.js';

const BLINK = 0.16; // s for a lid to close
const FLOOR = {
  head: `
    uniform vec4 uBeast, uWay; uniform vec3 uColor; uniform float uT, uOpen; // uWay: the way it goes, how far it has come, where it looks
    vec2 its; float risen;
    ${NOISE}
    // what its back adds to the swelling. p: -1 to 1, along the way it goes and across
    float back(vec2 p) {
      float q = length(p), a = atan(p.y, p.x);
      float spine = exp(-pow(p.y / 0.1, 2.0)) * (0.55 + 0.45 * cos(p.x * 17.0)) * smoothstep(-0.85, -0.45, p.x) * smoothstep(0.4, 0.1, p.x);
      float brow = exp(-pow(length(vec2(p.x - 0.52, abs(p.y) - 0.25)) / 0.17, 2.0));
      float crawl = sin(p.x * 9.0 + uWay.z * 0.9) * exp(-pow(p.y / 0.4, 2.0)) * smoothstep(0.75, 0.3, q); // it pulls itself along
      // folds where the skin is lifted off the floor
      vec4 n = noise(vec3(cos(a) * 2.6, sin(a) * 2.6, 0.3));
      float fold = pow(0.5 + 0.5 * sin(a * 17.0 + n.x * 11.0 + q * 2.0), 3.0) * smoothstep(0.42, 0.7, q) * smoothstep(1.0, 0.8, q) * smoothstep(0.3, 0.65, n.y);
      return uBeast.z * (0.042 * spine + 0.034 * brow + 0.012 * crawl + 0.02 * fold);
    }`,
  shape: `
    its = (vPlace - uBeast.xy) / uBeast.z;
    its = vec2(dot(its, uWay.xy), dot(its, vec2(-uWay.y, uWay.x)));
    if (dot(its, its) >= 1.0) discard;
    risen = min(1.0, uBeast.w);
    vec3 even = slope;
    float b = back(its);
    vec2 e = (vec2(back(its + vec2(0.02, 0.0)), back(its + vec2(0.0, 0.02))) - b) / (0.02 * uBeast.z) * risen;
    slope.yz += e.x * uWay.xy + e.y * vec2(-uWay.y, uWay.x);
    slope.x += b * risen;`,
  skin: `
    // so low a hill would hardly be seen. So it takes the light as if it were steeper: lighter towards the top left, darker
    // towards the player, and in its own shade where it leaves the floor
    float slant = dot(slope.yz, vec2(0.55, 0.83)), foot = smoothstep(0.55, 0.9, length(its)) * smoothstep(1.0, 0.92, length(its));
    diffuseColor.rgb *= (1.0 + clamp(slant * 2.6, -0.75, 1.1)) * (1.0 - 0.3 * foot * risen);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.2 + 0.01, risen * smoothstep(0.8, 0.0, length(its))); // stretched wood is paler
    up = normalize(vec3(-1.6 * slope.y, 1.0, -1.6 * slope.z));`,
  smooth: 'normalize(vec3(-even.y, 1.0, -even.z))', // the lacquer runs smoothly over the folds, or they would glitter
  glow: `
    for (int i = 0; i < EYES; i++) {
      vec2 p = its - vec2(0.5, (float(i) - 0.5 * float(EYES - 1)) * 0.5);
      p = vec2(p.x + abs(p.y) * 0.3, p.y) / 0.125; // they slant
      float d = length(p), a = atan(p.y, p.x);
      float lid = smoothstep(1.0, 0.72, max(d, length(vec2(p.x / max(uOpen, 0.02), p.y)))) * step(0.03, uOpen);
      float slit = smoothstep(0.1, 0.26, length(vec2(p.x * 0.2, p.y - uWay.w * 0.34)));
      float iris = mix(0.3, 1.0, smoothstep(1.0, 0.3, d)) * (0.65 + 0.6 * noise(vec3(cos(a) * 4.0, sin(a) * 4.0, 2.0)).x);
      float grain = 0.45 + 0.9 * dot(diffuseColor.rgb, vec3(0.5)) + 0.35 * noise(vec3(vPlace.x * 5.0, 1.0, vPlace.y)).x; // it shines through wood
      outgoingLight += uColor * risen * grain * (lid * slit * iris * 1.5 + 0.3 * uOpen * exp(-d * d * 0.35));
    }`,
};

export default {
  build(view, it, root) {
    const { matter } = view;
    matter.start();
    const { r, x, y } = it.cfg;
    const g = ground(view);
    const at = view.P(x, y);
    const { uT, uNoise } = matter.shared;
    const u = { uBeast: { value: new THREE.Vector4(at.x, at.z, r, 0) }, uWay: { value: new THREE.Vector4(1, 0, 0, 0) }, uColor: { value: new THREE.Color(it.def.color || '#a8ff3c').multiplyScalar(matter.gain) }, uOpen: { value: 0 }, uT, uNoise };
    const eyes = Math.max(0, Math.min(3, it.def.eyes ?? 2));
    const floor = g.sheet(r, { key: `lurker ${eyes}`, uniforms: u, ...FLOOR, head: `#define EYES ${eyes}\n${FLOOR.head}` }, { rings: 26, seg: 72 });
    root.add(floor);
    return { g, u, floor, bend: g.add(at.x, at.z, r), open: 0, next: 2, look: 0, came: 0 };
  },
  update(view, it, n, dt, t) {
    const { g, u, floor, bend } = n;
    const { h, r } = it.cfg;
    g.update();
    const tall = h * it.k * it.k * (3 - 2 * it.k); // as in ground() of src/core/elements/lurkers.js
    const at = floor.position.set(it.px - view.W / 2, 0.004, view.L / 2 - it.py);
    floor.visible = tall > 0.001;
    bend.set(at.x, at.z, r, tall);
    u.uBeast.value.set(at.x, at.z, r, tall / h);
    n.came += it.go * dt;
    // it looks to where it goes, or at the ball that it has on its back
    const prey = it.guests.values().next().value;
    const side = prey ? Math.sin(Math.atan2(prey.y - it.py, prey.x - it.px) - it.way) : 0.6 * Math.sin(t * 0.7);
    n.look += (side - n.look) * Math.min(1, dt * 5);
    u.uWay.value.set(Math.cos(it.way), -Math.sin(it.way), n.came, n.look);
    // awake for a while, now and then a blink, then it sleeps on; a ball on its back wakes it
    if ((n.next -= dt) < 0) { n.awake = !n.awake; n.next = n.awake ? 2.5 + 2 * Math.abs(Math.sin(t * 7.3)) : 3 + 4 * Math.abs(Math.sin(t * 3.1)); }
    const blink = Math.abs(((t * 0.37) % 1) - 0.5) < 0.02 ? 0 : 1;
    const want = (n.awake || it.guests.size ? blink : 0) * it.k;
    n.open += Math.max(-dt / BLINK, Math.min(dt / BLINK, want - n.open));
    u.uOpen.value = n.open;
    g.match(floor.material);
  },
};
