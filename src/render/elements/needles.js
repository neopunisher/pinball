// Needle: the pointer of a gauge, a fin of enamel with a bright arrow on top, on a domed hub with the machine's emblem. Its two
// paddles wear the colour of the side they send it to. On the playfield under its tip lies the scale: strokes that light up from
// the middle as far as it leans, in the colour of that side, and beat when it is decided.
//   colors    [left, right, third], default: the machine's accent colours. Only a needle with a third side shows the sliver in the
//             middle, and then its arrow is white, so that this colour means nothing else
import * as THREE from 'three';
import { HUB, SPREAD, TALL, THICK } from '../../core/elements/needles.js';
import { merge, outline, place, plate, seenFrom, turned } from '../detail.js';
import { band, emblem } from '../draw.js';
import { ink, printed } from './captives.js';

const LOW = 0.4; // cm: it clears the playfield by this much
const STROKES = 9; // to either side
const SCALE = `
uniform vec3 left, right, third; uniform float lean, sure, called, time, on, middle; varying vec2 at;
void main() {
  float d = length(at);
  float a = atan(at.x, at.y) / SPAN; // -1 to 1, to the right
  float side = abs(a);
  if (side > 1.06 || d < INNER || d > OUTER) discard;
  float n = side * STROKES;
  float stroke = smoothstep(0.02, 0.14, fract(n)) * smoothstep(0.98, 0.86, fract(n));
  float past = step(sure, (floor(n) + 0.5) / STROKES); // where it is decided the strokes are longer
  float far = mix(mix(INNER, OUTER, 0.62), OUTER, past);
  float band = smoothstep(INNER, INNER + 0.08, d) * (1.0 - smoothstep(far - 0.08, far, d));
  float same = step(0.0, a * lean);
  float lit = same * step((floor(n) + 0.35) / STROKES, abs(lean));
  float beat = step(0.0, a * called) * abs(called) * (0.6 + 0.5 * sin(time * 13.0 - side * 5.0));
  vec3 color = a < 0.0 ? left : right;
  vec3 sum = color * stroke * band * (0.10 + 0.08 * past + 0.95 * lit + beat);
  #ifdef THIRD // a sliver in the middle that belongs to neither. When it has won, its light runs out over the whole scale
    float sliver = smoothstep(0.055, 0.035, side) * smoothstep(INNER, INNER + 0.08, d) * (1.0 - smoothstep(OUTER - 0.08, OUTER, d));
    float wave = middle * (0.35 + 0.65 * smoothstep(0.35, 0.0, abs(fract(time * 1.1) * 1.3 - side)));
    sum = mix(sum * (1.0 - middle), third * (0.45 + 0.12 * sin(time * 3.0) + 1.1 * middle), sliver) + third * wave * stroke * band;
  #endif
  gl_FragColor = vec4(sum * on, 1.0);
}`;
const FLAT = 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/** A bar with round ends that lies along x from the pin, half as thick as t. */
const bar = (len, t, from = 0) => {
  const s = new THREE.Shape();
  s.moveTo(from, -t);
  s.lineTo(len - t, -t);
  s.absarc(len - t, 0, t, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(from, t);
  s.closePath();
  return s;
};

export default {
  build(view, it, root) {
    const pal = view.skin.palette;
    const { len, arm, span, angle, sure, colors: [left = pal.accent, right = pal.accent2, third = '#ffd34a'] = [] } = it.cfg;
    const three = it.cfg.third > 0;
    const at = view.P(it.def.x, it.def.y);
    const enamel = (color, glow = 0) => view.mat({ color, roughness: 0.28, clearcoat: 0.8, ...(glow && { emissive: color, emissiveIntensity: glow }) });
    const white = enamel('#f4efe2');
    const steel = view.stock('rail', 'chrome');
    const group = new THREE.Group();
    group.position.copy(at);
    const put = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };
    const fin = (l) => plate(bar(l, THICK, 0.4), TALL - LOW, { round: 0.07, steps: 2 });

    // the pointer: a white fin, and an arrow over it that is seen from afar
    put(merge([[fin(len), place([0, LOW, 0])]]), white);
    const w = 0.62;
    const arrow = put(merge([[plate(outline([[0.5, -0.3], [len - 2.6, -0.3], [len - 2.75, -w], [len + 0.05, 0], [len - 2.75, w], [len - 2.6, 0.3], [0.5, 0.3]], 0.1), 0.16, { round: 0.05, steps: 2 }), place([0, TALL + 0.36, 0])]]), enamel(three ? '#f4efe2' : '#ffd34a', 0.35));
    // the paddles, each in the colour of the side that it sends the needle to
    const paddles = [[SPREAD, right], [-SPREAD, left]].map(([a, color]) => put(merge([
      [fin(arm), place([0, LOW, 0], [0, a, 0])],
      [plate(outline([[0.6, -0.34], [arm - 0.9, -0.62], [arm + 0.05, -0.62], [arm + 0.05, 0.62], [arm - 0.9, 0.62], [0.6, 0.34]], 0.3), 0.14, { round: 0.05, steps: 2 }), place([0, TALL + 0.34, 0], [0, a, 0])],
    ]), enamel(color, 0.25)));
    put(turned([[0, 0.2], [HUB, 0.2, 0.06], [HUB, 0.5, 0.05], [HUB - 0.1, 0.62, 0.05], [HUB - 0.1, TALL, 0.05], [HUB + 0.1, TALL + 0.14, 0.05], [HUB + 0.1, TALL + 0.5, 0.08], [0, TALL + 0.5]], { seg: 36, steps: 2 }), steel);
    const top = HUB + 0.02;
    const dark = ink(view);
    const face = printed(view, { color: '#ffffff', roughness: 0.3, clearcoat: 0.6 }, `needle:${view.emblem}:${dark}`, { w: 2 * top, h: 2 * top, deep: 0.1, soft: 0.03, level: 0.4, hollow: 0.5, px: 96,
      colour(c) { c.fillStyle = '#f4efe2'; c.fillRect(-top, -top, 2 * top, 2 * top); c.fillStyle = dark; emblem(c, view.emblem, 0, 0, top * 0.62); band(c, 0, 0, top * 0.8, top * 0.88); } }, (c) => { c.fillStyle = '#fff'; emblem(c, view.emblem, 0, 0, top * 0.62); band(c, 0, 0, top * 0.8, top * 0.88); });
    const cap = put(merge([[seenFrom(turned([[0, 0], [top - 0.08, 0, 0.04], [top, 0.08, 0.05], [top - 0.05, 0.2, 0.07], [0.3, 0.36, 0.1], [0, 0.36]], { seg: 32, steps: 2 })), place([0, TALL + 0.5, 0])]]), face);
    root.add(group);

    // its foot, two stops, and the scale
    view.still(turned([[HUB + 0.5, 0], [HUB + 0.45, 0.08, 0.04], [HUB, 0.12, 0.03], [0, 0.12]], { seg: 32, steps: 1 }), steel, at);
    for (let i = 0; i < 4; i++) view.fasten('screw', new THREE.Vector3(at.x + (HUB + 0.24) * Math.cos(1.57 * i + 0.78), 0.1, at.z + (HUB + 0.24) * Math.sin(1.57 * i + 0.78)), 0.12);
    const [inner, outer] = [len + 0.35, len + 1.35];
    const u = { left: { value: new THREE.Color(left) }, right: { value: new THREE.Color(right) }, third: { value: new THREE.Color(third) }, middle: { value: 0 }, lean: { value: 0 }, sure: { value: sure }, called: { value: 0 }, time: { value: 0 }, on: { value: 1 } };
    const f = (x) => x.toFixed(4);
    const scale = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 48, 1, Math.PI / 2 - span * 1.1, span * 2.2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLAT, fragmentShader: `${three ? '#define THIRD\n' : ''}#define SPAN ${f(span)}\n#define INNER ${f(inner)}\n#define OUTER ${f(outer)}\n#define STROKES ${f(STROKES)}\n${SCALE}`, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    scale.rotation.set(-Math.PI / 2, 0, angle - Math.PI / 2);
    scale.position.set(at.x, 0.05, at.z);
    scale.renderOrder = 3;
    root.add(scale);
    return { group, arrow, paddles, cap, u, at, callT: it.callT, glow: arrow.material.emissiveIntensity, tint: { left: new THREE.Color(left), right: new THREE.Color(right), middle: new THREE.Color(third) }, gold: arrow.material.emissive.clone() };
  },
  update(view, it, n, dt, t) {
    const { time } = view.physics;
    const since = time - it.hitT;
    const shake = since >= 0 && since < 0.4 && !view.calm ? 0.03 * it.hitK * Math.exp(-since * 10) * Math.sin(since * 75) : 0;
    n.group.rotation.set(shake, it.cfg.angle + it.a, 0.6 * shake);
    n.u.lean.value = it.lean;
    n.u.time.value = t % 1000;
    n.u.called.value = it.side && it.side !== 'middle' ? (it.side === 'left' ? -1 : 1) * (view.calm ? 0.5 : 1) : 0;
    n.u.middle.value += ((it.side === 'middle' ? 1 : 0) - n.u.middle.value) * Math.min(1, dt * 9);
    n.u.on.value += ((it.on ? 1 : 0.15) - n.u.on.value) * Math.min(1, dt * 6);
    const m = n.arrow.material;
    m.emissive.copy(it.side ? n.tint[it.side] : n.gold);
    m.emissiveIntensity = it.side ? 1.1 : n.glow;
    if (n.callT === it.callT) return;
    n.callT = it.callT;
    if (time - it.callT > 0.2 || !it.side) return;
    const a = it.cfg.angle + it.a;
    const [x, y] = [it.def.x + it.cfg.len * Math.cos(a), it.def.y + it.cfg.len * Math.sin(a)];
    const color = n.tint[it.side];
    view.fx.burst(x, y, { count: 22, color, speed: 85, up: 60, life: 0.6, size: 0.28, z: 2.4 });
    view.fx.ring(it.def.x, it.def.y, { color, radius: it.cfg.len + 2, dur: 0.45, width: 0.2 });
  },
};
