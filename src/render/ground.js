// Contact shade: the wood is darker where something stands on it or hangs low over it, in the corner of a wall, around a
// post, under a ramp. Light from the room does not get in there. The key light's shadow says where that one lamp is hidden;
// this says how much of the whole sky is, and it is what makes a part stand on the table instead of floating over it.
//
// It is worked out once for a table, when it is built, and costs a picture one look into a small texture:
//   1. everything that never moves (view.still(), the hardware) is drawn from straight above, twice: how high its top is
//      over each spot of the wood, and how high its underside (0 for what stands on the wood)
//   2. from every spot of the wood, rays go up into the sky in 12 directions at 4 heights, and are stopped by what those
//      two pictures say is in their way. The share that gets out is the light that gets in
//   3. that is smoothed, and is the red of the playfield's aoMap
// Its green is the light of the bulbs that a real machine has under its bumper caps and plastics: warm pools on the wood, and
// the same two pictures say where a post or a wall stands in their way. Any number of bulbs costs a picture nothing more.
// What moves (flippers, targets, a bumper's ring) is left out: its shade would stay behind when it goes. A ball brings its
// own, see ballShade().
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export const ROOM = 0.86; // the rest of the light on the wood is this much of what it would be without bulbs, or their pools would hardly show
export const STILL = 29; // the layer of what never moves: see View.finish()
export const BALLS = 6; // balls that shade the wood under them
const TINT = new THREE.Color();
const PX = 8; // pixels for a cm of the table, at most
const MOST = 1024; // pixels along the table, at most
const ABOVE = 60; // cm: from so high the table is looked at. Nothing on it is higher
const REACH = 7; // cm: so far a ray goes before it is out in the open
const [TURNS, STEPS] = [12, 8];
const DEEP = 1.6; // how much darker than the sums say: the light of a real room is not as even as theirs, and comes mostly from above
const BULBS = 16; // bulbs, at most
const HIGH = 2; // cm: so high over the wood they are
const WIDE = 7; // cm from a bulb's fitting its light is down to about a third
const WARM = new THREE.Color('#ffc98a');
const BRIGHT = 2.5; // of paper white, right beside a bulb
const MOST_LIT = 0.95; // of paper white: as bright as the bulbs may make the paint
// the tangents of four heights that each stand for a quarter of the light of an even sky
const RISE = [0.378, 0.775, 1.29, 2.65];

const HEIGHT = (glsl) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `varying float vHigh;
    void main() {
      #include <begin_vertex>
      #include <project_vertex>
      vHigh = ${ABOVE.toFixed(1)} + mvPosition.z;
    }`,
  fragmentShader: `varying float vHigh;
    void main() { gl_FragColor = vec4(${glsl}, 0.0, 0.0, 1.0); }`,
});

const SKY = `
  uniform sampler2D tTop, tUnder;
  uniform vec2 uCm; // of the table, across and along
  uniform vec4 uBulb[${BULBS}]; // x, y, how wide its fitting is, how bright
  varying vec2 vUv;
  float bulbs(float shift) {
    float sum = 0.0;
    vec2 here = vUv * uCm;
    for (int b = 0; b < ${BULBS}; b++) {
      if (uBulb[b].w <= 0.0) continue;
      vec2 to = uBulb[b].xy - here;
      float far = length(to);
      float free = max(0.0, far - uBulb[b].z); // the fitting itself lets its light out
      float near = free / ${WIDE.toFixed(1)};
      float light = uBulb[b].w * pow(1.0 + near * near, -1.5);
      if (light < 0.01) continue;
      float lost = 0.0;
      for (int i = 0; i < 10; i++) {
        float k = (float(i) + shift) / 10.0 * free / max(far, 0.01);
        vec2 uv = vUv + to * k / uCm;
        float high = k * ${HIGH.toFixed(1)};
        float top = texture2D(tTop, uv).r;
        if (k * far > 0.3 && top > 0.05) lost = max(lost, step(texture2D(tUnder, uv).r, high) * step(high, top));
      }
      sum += light * (1.0 - 0.8 * lost);
    }
    return 1.0 - exp(-sum); // many bulbs together are no brighter than white
  }
  void main() {
    // every pixel turns its rays a little further than its neighbour, and the 16 of a square of four make a full set
    vec2 px = floor(gl_FragCoord.xy);
    float turn = (mod(px.x, 4.0) + 4.0 * mod(px.y, 4.0)) / 16.0;
    float shift = fract(turn * 5.0 + 0.3); // and steps a little further out, or the steps would show as rings around a post
    float open = 0.0;
    for (int a = 0; a < ${TURNS}; a++) {
      float at = 6.2831853 * (float(a) + turn) / ${TURNS.toFixed(1)};
      vec2 way = vec2(cos(at), sin(at));
      vec4 shut = vec4(0.0);
      for (int i = 0; i < ${STEPS}; i++) {
        float far = ${REACH.toFixed(1)} * pow((float(i) + 0.15 + 0.7 * shift) / ${STEPS.toFixed(1)}, 1.7);
        vec2 uv = vUv + way * far / uCm;
        float top = texture2D(tTop, uv).r;
        if (top < 0.05) continue;
        float under = texture2D(tUnder, uv).r;
        vec4 high = far * vec4(${RISE.map((v) => v.toFixed(3)).join(', ')});
        shut = max(shut, step(under - 0.02, high) * step(high, vec4(top)));
      }
      open += 4.0 - dot(shut, vec4(1.0));
    }
    gl_FragColor = vec4(pow(open / ${(TURNS * 4).toFixed(1)}, ${DEEP.toFixed(1)}), bulbs(shift), 0.0, 1.0);
  }`;

const SMOOTH = `
  uniform sampler2D tSky;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec2 sum = vec2(0.0);
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) sum += texture2D(tSky, vUv + (vec2(x, y) - 1.5) * uStep).rg;
    gl_FragColor = vec4(sum / 16.0, 0.0, 1.0);
  }`;

const QUAD = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Where a machine has its bulbs: under its bumpers and slingshots, between its top lanes and behind its targets. */
function bulbsOf({ bumpers = [], slings = [], rollovers = [], standups = [], drops = [] }) {
  const mid = (pts) => pts.reduce(([x, y], [px, py]) => [x + px / pts.length, y + py / pts.length], [0, 0]);
  const ends = (list) => list.filter((d) => d.a && d.b).map((d) => [...mid([d.a, d.b]), 0.8, 0.4]);
  return [
    ...bumpers.map(({ x, y, r }) => [x, y, r + 0.3, 1]),
    ...slings.filter((s) => s.tri).map(({ tri }) => [...mid(tri), 2, 0.9]),
    ...rollovers.filter((d) => d.kind === 'toplane').map(({ x, y }) => [x, y, 1.5, 0.45]),
    ...ends(drops), ...ends(standups),
  ].slice(0, BULBS);
}

/** The picture that says how open each spot of the wood is to the sky: white in the open, dark in a corner. */
export class Ground {
  constructor(view) {
    const { W, L } = view;
    const k = Math.min(PX, MOST / L);
    const [w, h] = [Math.round(W * k), Math.round(L * k)];
    this.view = view;
    this.size = [w, h];
    this.shade = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.shade.texture.anisotropy = view.anisotropy;
    this.balls = { value: Array.from({ length: BALLS }, () => new THREE.Vector4()) };
    this.bulb = { value: new THREE.Color(0) };
    this.baked = false;
  }
  get texture() {
    return this.shade.texture;
  }

  /** Work it out. Everything that stands still is in its place by now, and marked with the layer STILL. */
  bake() {
    const { view, size: [w, h] } = this;
    const { renderer: r, scene, W, L } = view;
    const target = (type, depthBuffer) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const [top, under, sky] = [target(THREE.HalfFloatType, true), target(THREE.HalfFloatType, true), target(THREE.UnsignedByteType, false)];
    const eye = new THREE.OrthographicCamera(-W / 2, W / 2, L / 2, -L / 2, 0.5, ABOVE - 0.03); // down to just above the wood: what is sunk into it is not in its way
    eye.position.set(0, ABOVE, 0);
    eye.rotation.x = -Math.PI / 2;
    eye.layers.set(STILL);
    view.field.add(eye);
    scene.updateMatrixWorld();
    const was = { target: r.getRenderTarget(), shadows: r.shadowMap.autoUpdate, background: scene.background, over: scene.overrideMaterial, clear: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), auto: r.autoClear };
    const depth = r.state.buffers.depth;
    r.shadowMap.autoUpdate = false;
    r.autoClear = true;
    scene.background = null;
    r.setClearColor(0x000000, 0);
    // how high the top of what stands there is
    const highest = (scene.overrideMaterial = HEIGHT('max(vHigh, 0.0)'));
    r.setRenderTarget(top);
    r.render(scene, eye);
    // and its underside: the lowest of it that is above the wood. What shows its top there goes on down into the wood, and stands on it
    const lowest = (scene.overrideMaterial = HEIGHT('gl_FrontFacing ? 0.0 : max(vHigh, 0.0)'));
    lowest.depthFunc = THREE.GreaterDepth;
    depth.setClear(0);
    r.setRenderTarget(under);
    r.render(scene, eye);
    depth.setClear(1);
    scene.overrideMaterial = was.over;
    scene.background = was.background;
    view.field.remove(eye);
    // the sky from every spot, and that smoothed
    const at = bulbsOf(view.layout);
    const quad = new FullScreenQuad();
    const pass = (fragmentShader, uniforms, to) => {
      const m = (quad.material = new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
      r.setRenderTarget(to);
      quad.render(r);
      m.dispose();
    };
    pass(SKY, { tTop: { value: top.texture }, tUnder: { value: under.texture }, uCm: { value: new THREE.Vector2(W, L) }, uBulb: { value: Array.from({ length: BULBS }, (_, i) => new THREE.Vector4(...(at[i] || [0, 0, 0, 0]))) } }, sky);
    pass(SMOOTH, { tSky: { value: sky.texture }, uStep: { value: new THREE.Vector2(1 / w, 1 / h) } }, this.shade);
    r.setRenderTarget(was.target);
    r.setClearColor(was.clear, was.alpha);
    r.autoClear = was.auto;
    r.shadowMap.autoUpdate = was.shadows;
    for (const o of [top, under, sky, highest, lowest, quad]) o.dispose();
    this.baked = true;
  }

  /** Where the balls are and how bright the bulbs, which a chapter may dim or tint, for ballShade(). balls: those in the picture, as View.shown has them. */
  follow(balls) {
    const { view } = this;
    const { level, color } = view.gi;
    this.bulb.value.copy(WARM);
    if (color) this.bulb.value.lerp(TINT.set(color), 0.7);
    this.bulb.value.multiplyScalar((BRIGHT * (view.skin.render?.bulbs ?? 1) * level) / view.exposure);
    this.balls.value.forEach((v, i) => {
      const b = balls[i];
      if (b && b.z > -1) v.set(b.x - view.W / 2, b.z, view.L / 2 - b.y, b.r);
      else v.w = 0;
    });
  }

  /**
   * Give a material that lies flat on the table the shade of the balls over it. For onBeforeCompile; `spot` is the GLSL of a
   * vertex's place on the table. The material must have an aoMap: it is its light from the room that a ball takes away.
   */
  ballShade(s, spot) {
    s.uniforms.uBalls = this.balls;
    s.uniforms.uBulb = this.bulb;
    s.uniforms.uMost = { value: MOST_LIT / this.view.exposure };
    s.vertexShader = `varying vec3 vGround;\n${s.vertexShader}`.replace('#include <project_vertex>', `vGround = ${spot};\n#include <project_vertex>`);
    const from = 'float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;';
    if (!THREE.ShaderChunk.aomap_fragment.includes(from)) throw new Error(`three has changed its shaders: render/ground.js looks for "${from}"`);
    s.fragmentShader = `varying vec3 vGround;\nuniform vec4 uBalls[${BALLS}];\nuniform vec3 uBulb;\nuniform float uMost;\n${s.fragmentShader}`.replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace(from, `vec2 ground = texture2D( aoMap, vAoMapUv ).rg;
      float ambientOcclusion = ( ground.r - 1.0 ) * aoMapIntensity + 1.0;
      for (int i = 0; i < ${BALLS}; i++) { // how much of the sky over this spot a ball fills
        vec3 to = uBalls[i].xyz - vGround;
        float far2 = dot(to, to);
        ambientOcclusion *= 1.0 - min(0.92, 1.4 * max(to.y, 0.0) * uBalls[i].w * uBalls[i].w / (far2 * sqrt(far2) + 1e-4));
      }
      // a corner that the room's light does not reach gets less of the lamps overhead too, which are wide and many
      reflectedLight.directDiffuse *= 0.45 + 0.55 * ambientOcclusion;
      vec3 warm = ( diffuseColor.rgb * 0.95 + 0.035 ) * uBulb * ground.g; // the lacquer scatters a little of it whatever the paint
      vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
      float left = uMost - max( lit.r, max( lit.g, lit.b ) ); // no paint gets brighter than white, or it would glow like a lamp
      reflectedLight.directDiffuse += warm * clamp( left / max( 1e-4, max( warm.r, max( warm.g, warm.b ) ) ), 0.0, 1.0 );`));
  }

  dispose() {
    this.shade.dispose();
  }
}
