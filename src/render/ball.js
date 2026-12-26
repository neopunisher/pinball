// What a ball looks like, whatever it is made of, and what the parts that bend space and time share with it.
//
//   new Balls(view)            one for every view. It makes nothing before something odd happens: ordinary steel balls cost nothing
//   dress(mesh, b, dt)         for every ball in every picture, once its mesh is in its place
//   done(dt)                   when everything else is in its place, too
//   through(mesh, it, to, c)   a ball on its way through a portal: cut off at the one ring, and the rest of it at the other
//   jewel(of)                  a ball of some matter that is only shown, for a part that says what it does
//   paint(...)                 a material written in the same few words as those of the balls
//   extra(name, look)          what else belongs to a ball, for something that is none: a corona, a dent of light
//   behind                     what has been drawn so far, as a picture that a lens can bend: see Behind
//   ghost(at, r, color, k)     the image of a ball that is not there, for this picture only
//   haze()                     what slow motion does to the picture
//
// A skin can give every matter two colours of its own: "materials": { "starBall": { "color": "#cfe6ff", "color2": "#3a5cff" } }.
//   star      color: its brightest spots, color2: the lanes between them     gold    color, color2: its scratches
//   rubber    color: the caps, color2: the band around the middle            glass   color, color2: the twist in its heart
//   ice       color: frost, color2: clear ice                                bubble  color: a tint for all of its colours
//   molten    color: the cracks at their hottest, color2: where they cool
//   mercury   color: the drop, color2: its rim
// What a morph gate or a rule turns balls into is made ready together with the table. A machine whose own plugin does it says
// so in its skin: "render": { "matter": ["star"] }, or the game may stop for a moment when it happens first.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Flock } from './fx.js';

const CHANGE = 0.6; // s: so long a ball takes to turn into something else
const TAU = Math.PI * 2;
const [SPOT, LENS] = [2, 3]; // layers: what belongs to a ball, and what bends the picture. The ball's own mirror sees neither, a portal only the first
const BINS = 512; // directions in which a glowing ball looks for what stands in its light
const REACH = 16; // cm: so far its light goes
const GHOSTS = 48;
const ease = (k) => k * k * (3 - 2 * k);
const sat = (k) => Math.min(1, Math.max(0, k));

const STEEL = { of: 'steel', r: 1, vx: 0, vy: 0, vz: 0 };

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _t = new THREE.Vector2();
const _c = new THREE.Color();

/** A computer that has enough to do already gets the cheaper version of everything here. */
export const plain = ({ quality: q, matter }) => q.texRes < 1024 || !q.reflections || !q.pbr || q.dpr < Math.min(window.devicePixelRatio || 1, 2) || matter.tired;

// ---- GLSL that several share ----------------------------------------------------------------------------------------
export const NOISE = `
  uniform highp sampler3D uNoise;
  vec4 noise(vec3 p) { vec3 i = floor(p), f = p - i; return texture(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0); }
  float fbm(vec3 p) { return noise(p).x * 0.55 + noise(p * 2.03 + 7.1).y * 0.28 + noise(p * 4.1 + 3.7).z * 0.17; }
  // space full of stones: how far it is to the next gap between two of them, and a number for the stone
  vec2 cells(vec3 p, float t) {
    vec3 i = floor(p), f = p - i;
    float a = 9.0, b = 9.0, id = 0.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(x, y, z);
      vec4 h = texelFetch(uNoise, ivec3(mod(i + g, 32.0)), 0);
      vec3 d = g + 0.5 + 0.42 * sin(t + 6.2831 * h.xyz) - f;
      float q = dot(d, d);
      if (q < a) { b = a; a = q; id = h.w; } else b = min(b, q);
    }
    return vec2(sqrt(b) - sqrt(a), id);
  }`;
/** What a lens says to look at the picture behind it: `px`, a place in it in pixels. */
export const BEHIND = `
  uniform sampler2D uBehind; uniform vec2 uSize;
  vec3 behind(vec2 px) { return texture(uBehind, clamp(px / uSize, 0.002, 0.998)).rgb; }`;

/** Smooth random numbers, four at a time, in a block that repeats after 32. */
function noiseBlock() {
  const data = new Uint8Array(32 ** 3 * 4);
  let s = 7;
  for (let i = 0; i < data.length; i++) data[i] = (s = (s * 1664525 + 1013904223) >>> 0) >>> 24;
  const t = new THREE.Data3DTexture(data, 32, 32, 32);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// ---- matters ----------------------------------------------------------------------------------------------------------
// Each is a standard material that knows where on the ball it is.
//   spec   its MeshStandardMaterial            lip    the light at the edge where it flows over what the ball was before
//   head   functions of its own                swing  [how fast it wobbles, how soon that dies down, how much a hit moves it, the most]
//   skin   GLSL that may set color, rough, metal, bump (which way it rises, and how steeply), glow, blur (of what it mirrors) and
//          grey (how much of its colours that loses). It knows
//          O: the spot on the ball, in the ball's own space    W: the same from the ball's middle, in the room   V: the way to the eye
//          mu: 1 in the middle of the picture of the ball, 0 at its edge    fine: 0 for a small picture that has no room for details
//          px: how large a pixel is on it    tiny: 1 where that is too much for anything smaller than 0.3, which would only sparkle
//   last   GLSL that may change outgoingLight and diffuseColor.a at the end
//   film   instead of skin, for the film in a morph gate: what is only seen in its last has to be told there in other words
//   extras what else belongs to it: see EXTRAS. `light`: how brightly it glows
const INSIDE = (ior) => `
      vec3 ray = normalize(O - vE);
      vec3 in1 = refract(ray, O, ${(1 / ior).toFixed(4)});
      float len = max(0.0, -2.0 * dot(in1, O));
      vec3 far = O + in1 * len;
      vec3 out1 = refract(in1, -far, ${ior.toFixed(4)});`;
const LOOKS = {
  steel: { lip: '#dfeaff', swing: [34, 0.3, 0, 0.1] },
  star: {
    color: '#ffc860', color2: '#f0430a', lip: '#ffb050', light: 1, swing: [16, 0.35, 0.0003, 0.05],
    spec: { color: '#000000', roughness: 1 },
    skin: `
      float slow = uT * 0.25;
      vec3 stir = noise(O * 1.6 + vec3(0.0, slow * 0.6, slow * 0.3)).xyz - 0.5, q = O * 2.2 + 1.1 * stir;
      float vein = mix(1.0 - abs(2.0 * noise(q * 1.8 + 0.8 * stir + slow * 0.4).y - 1.0), 0.6, 0.8 * tiny);
      float grain = mix(0.5, smoothstep(0.0, 0.45, cells(O * 8.0 + 0.7 * stir, slow * 3.0).x), fine);
      float heat = 0.08 + 0.85 * fbm(q + slow * 0.2) + 0.5 * vein * vein * vein + 0.26 * (grain - 0.5);
      vec3 hot = mix(uColor2 * 0.3, uColor2, smoothstep(0.32, 0.58, heat));
      hot = mix(hot, uColor, smoothstep(0.52, 0.98, heat));
      hot = mix(hot, vec3(1.0), 0.7 * smoothstep(0.92, 1.25, heat));
      glow = hot * (0.6 + 1.15 * heat * heat) * pow(vec3(max(mu, 0.03)), vec3(0.18, 0.5, 0.9)) + uColor2 * pow(1.0 - mu, 3.5) * 1.3;`,
    extras: ['pool', 'dent', 'corona'],
  },
  gold: {
    color: '#ffb640', color2: '#fff0c4', lip: '#ffc84a', swing: [30, 0.4, 0, 0.08],
    spec: { metalness: 1, roughness: 0.25 },
    skin: `
      float worn = 0.0;
      for (int i = 0; i < 3; i++) {
        vec3 a = normalize(vec3(sin(float(i) * 2.3 + 0.4), cos(float(i) * 1.7), sin(float(i) * 4.1 + 1.0)));
        vec3 b = normalize(cross(a, vec3(0.3, 0.9, -0.2)));
        worn = max(worn, smoothstep(0.84, 0.92, noise(vec3(dot(O, a) * 34.0, dot(O, b) * 1.4, float(i) * 5.0 + 0.5)).x));
      }
      worn *= fine;
      color = mix(uColor, uColor2, worn * 0.4);
      rough = 0.22 + 0.3 * worn;
      blur = 1.7 + 2.0 * worn;
      grey = 0.7; // or a blue table would turn it green
      bump = (noise(O * 2.3).xyz - 0.5) * 0.2 + (noise(O * 6.0 + 3.0).xyz - 0.5) * 0.07;`,
  },
  rubber: {
    color: '#e0301e', color2: '#fff1d0', lip: '#ff8a70', swing: [62, 0.24, 0.0011, 0.3],
    spec: { roughness: 0.82 },
    head: `
      // how high the moulding stands: ribs on both caps, a band with studs between two grooves
      float mould(vec3 p) {
        float y = abs(p.y), a = atan(p.z, p.x);
        float rib = smoothstep(0.42, 0.58, 0.5 + 0.5 * cos(a * 9.0)) * smoothstep(0.36, 0.42, y) * smoothstep(0.985, 0.95, y);
        vec2 s = vec2(fract(a * 14.0 / 6.2831853) - 0.5, p.y * 2.1);
        float stud = smoothstep(0.30, 0.22, length(s));
        return max(rib * 0.7, stud * step(y, 0.3)) - smoothstep(0.05, 0.015, abs(y - 0.33));
      }`,
    skin: `
      float h = mould(O);
      vec3 e = vec3(0.011, 0.0, 0.0);
      bump = (vec3(mould(O + e.xyy), mould(O + e.yxy), mould(O + e.yyx)) - h) / e.x * 0.045 * fine;
      bump += (noise(O * 26.0).xyz - 0.5) * 0.12 * fine;
      float cap = smoothstep(0.31, 0.33, abs(O.y));
      color = mix(uColor2, uColor, cap) * mix(0.45, 1.0, smoothstep(-0.8, 0.1, h)) * (0.92 + 0.16 * noise(O * 5.0).y);
      glow = color * uLight * pow(1.0 - mu, 3.0) * 0.35;`,
  },
  glass: {
    color: '#ffc94a', color2: '#ff5f7e', lip: '#d8f4ff', swing: [40, 0.4, 0, 0.05], clear: true,
    spec: { color: '#000000', roughness: 0.04 },
    skin: 'blur = 0.0;',
    film: 'color = mix(uColor, uColor2, smoothstep(-0.3, 0.3, sin(atan(O.y, O.x) * 3.0 + O.z * 5.0 + uT * 0.4))) * 1.1; glow = vec3(0.5) * pow(1.0 - mu, 3.0);',
    last: `
      ${INSIDE(1.5)}
      // the ribbons that were twisted into it while it was soft
      vec3 heart = vec3(0.0);
      float open = 1.0;
      float grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))); // no two pixels side by side begin alike
      for (int i = 0; i < 20; i++) {
        vec3 p = O + in1 * len * (float(i) + 0.25 + 0.5 * grain) / 20.0;
        float r = length(p.xz), a = atan(p.z, p.x) + p.y * 2.6;
        float thin = abs(sin(a * 1.5)) * r;
        float d = smoothstep(0.16, 0.02, thin) * smoothstep(0.66, 0.5, r) * smoothstep(0.8, 0.55, abs(p.y));
        float k = 1.0 - exp(-d * len * 0.8);
        vec3 dye = mix(uColor, uColor2, smoothstep(-0.2, 0.2, sin(a * 1.5 + 0.8)));
        heart += open * k * dye * uLight * (0.55 + 0.75 * max(0.0, dot(mat3(modelMatrix) * p, uFloor.xyz)));
        open *= 1.0 - k;
      }
      mat3 turn = mat3(modelMatrix);
      vec3 at = modelMatrix[3].xyz + turn * far * uSpan;
      // red is bent a little less than blue
      vec3 a1 = normalize(turn * mix(out1, in1, 0.05)), a2 = normalize(turn * out1), a3 = normalize(turn * mix(out1, in1, -0.05));
      vec3 seen = vec3(past(at, a1, 0.0).r, past(at, a2, 0.0).g, past(at, a3, 0.0).b);
      vec3 again = reflect(in1, -far); // the far wall mirrors a little, too
      vec3 back = far + again * max(0.0, -2.0 * dot(again, far));
      float bent = 1.0 - pow(1.0 - mu, 4.0);
      outgoingLight += (seen * vec3(0.93, 0.98, 0.97) * open + heart) * bent + room(normalize(turn * refract(again, -back, 1.5)), 1.0) * 0.09;`,
    extras: ['burnt'],
  },
  ice: {
    color: '#e6f6ff', color2: '#6fb4d6', lip: '#c8f2ff', swing: [40, 0.4, 0, 0.05], clear: true,
    spec: { roughness: 0.3 },
    skin: `
      // needles of frost that grow over it from many places, with clear windows between them
      vec2 c = cells(O * 3.4 + 0.5 * (noise(O * 5.0).xyz - 0.5), 0.0);
      float needle = mix(smoothstep(0.35, 0.75, noise(O * 24.0).x * 0.6 + noise(O * 11.0).y * 0.4), 0.5, tiny);
      float frost = mix(0.18, 0.75, smoothstep(0.42, 0.62, noise(O * 2.3 + 5.0).z)) * (0.55 + 0.6 * needle) + 0.35 * smoothstep(0.08 + 3.0 * px, 0.0, c.x) / (1.0 + 20.0 * px);
      frost = clamp(max(frost, 0.8 * smoothstep(0.55, 0.0, mu)), 0.0, 1.0);
      color = mix(uColor2 * 0.25, uColor, frost) * 0.8;
      rough = mix(0.08, 0.5, frost);
      blur = 0.6 + 4.0 * frost;
      grey = 0.4;
      bump = (noise(O * 24.0).xyz - 0.5) * 0.7 * frost * fine + (noise(O * 2.7).xyz - 0.5) * 0.22 + (noise(O * 7.0).xyz - 0.5) * 0.16;`,
    last: `
      ${INSIDE(1.31)}
      // sheets where it has cracked inside: each is a plane, brightest where one looks along it
      vec3 cracks = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        float n = float(i);
        vec3 a = normalize(vec3(sin(n * 2.4 + 0.3), cos(n * 1.9 + 0.8), sin(n * 3.3 + 2.0)));
        float s = dot(a, in1);
        s = (0.42 * sin(n * 1.7) - dot(a, O)) / (abs(s) < 0.03 ? 0.03 : s);
        if (s < 0.0 || s > len) continue;
        vec3 p = O + in1 * s;
        float torn = noise(p * 2.2 + n * 3.0).x - 0.55 * length(p);
        float vein = smoothstep(0.1, 0.0, abs(noise(p * 3.4 + n * 7.0).y - 0.5));
        cracks += smoothstep(0.0, 0.1, torn) * (0.1 + 0.5 * vein + 0.8 * smoothstep(0.08, 0.02, torn)) * (0.4 + 0.9 * pow(1.0 - abs(dot(a, in1)), 2.0));
      }
      float airy = smoothstep(0.62, 0.78, noise((O + in1 * len * 0.5) * 7.0).z); // little bubbles
      mat3 turn = mat3(modelMatrix);
      vec3 milk = past(modelMatrix[3].xyz + turn * far * uSpan, normalize(turn * out1), 2.6);
      float clear = 1.0 - 0.8 * frost;
      outgoingLight += clear * (mix(milk, vec3(dot(milk, vec3(0.3, 0.6, 0.1))), 0.35) * mix(vec3(1.0), uColor2 * 2.0, 0.5) * 0.85 + (cracks + 0.12 * airy) * uColor * uLight)
        + uLight * mix(uColor2, uColor, 0.5) * (0.05 + 0.55 * pow(1.0 - mu, 2.2));`,
    extras: ['mist'],
  },
  bubble: {
    color: '#ffffff', lip: '#ffd8ff', swing: [21, 0.07, 0.0013, 0.32], clear: true,
    spec: { color: '#000000', roughness: 0.02, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
    film: 'color = vec3(0.0); glow = uColor * (0.5 - 0.5 * cos(16.7 * (260.0 + 520.0 * fbm(O * 1.7 + vec3(uT * 0.07, uT * 0.16, 0.0))) / vec3(640.0, 540.0, 450.0))) * 1.5;',
    last: `
      // two skins of soapy water, thick below and thin above. How thick one is says which colours it sends back
      vec3 N = normalize(W);
      vec3 inner = N - 2.0 * dot(N, V) * V;
      vec3 films[2];
      for (int i = 0; i < 2; i++) {
        vec3 p = (i == 0 ? N : inner) + 0.25 * O;
        vec3 q = p * 1.5 + 1.3 * (noise(p * 1.2 + vec3(0.0, uT * 0.25, uT * 0.15)).xyz - 0.5);
        float thick = mix(120.0, 720.0, smoothstep(1.0, -1.1, p.y)) + 420.0 * (fbm(q + vec3(uT * 0.1, uT * 0.17, 0.0)) - 0.5);
        films[i] = 0.5 - 0.5 * cos(16.7 * max(thick, 10.0) * sqrt(1.0 - (1.0 - mu * mu) / 1.77) / vec3(640.0, 540.0, 450.0));
      }
      float edge = pow(1.0 - mu, 2.2);
      vec3 shine = room(reflect(-V, N), 0.0) * films[0] * (0.2 + 0.9 * edge) + room(reflect(-V, -inner), 0.6) * films[1] * (0.12 + 0.3 * edge);
      outgoingLight = reflectedLight.directSpecular + (shine + uLight * uColor * (films[0] * (0.1 + 1.1 * edge) + films[1] * 0.12)) * uColor;
      diffuseColor.a = 0.05 + 0.5 * edge;`,
    extras: ['burnt'],
  },
  molten: {
    color: '#ffc04a', color2: '#ff3408', lip: '#ff7a20', light: 0.5, swing: [26, 0.5, 0.0005, 0.1],
    spec: { roughness: 0.9 },
    skin: `
      vec2 c = cells(O * mix(1.5, 2.1, fine) + 0.45 * (noise(O * 3.7).xyz - 0.5), 0.0); // a small picture of it shows fewer cracks, and wider ones
      float wide = mix(0.045, 0.17, uOpen) * (0.4 + 1.2 * noise(O * 1.9 + uT * 0.12).y) * mix(2.0, 1.0, fine);
      float crack = smoothstep(wide + 1.5 * px, wide * 0.25 - 1.5 * px, c.x), near = smoothstep(wide + 0.22, wide, c.x);
      float beat = 0.6 + 0.8 * noise(O * 2.6 - uT * 0.45).z;
      color = mix(vec3(0.012, 0.011, 0.011), vec3(0.06, 0.05, 0.046), noise(O * 8.0).x) * (0.5 + 0.9 * c.y);
      rough = 0.95 - 0.35 * noise(O * 17.0).y;
      grey = 0.5;
      blur = 5.0;
      bump = (noise(O * 9.0).xyz - 0.5) * 0.9 * fine + (noise(O * 21.0).xyz - 0.5) * 0.4 * fine;
      glow = uColor2 * near * near * 0.16 * (0.4 + uOpen) * beat + mix(uColor2, uColor, crack * crack * beat) * crack * (0.7 + 1.1 * beat);`,
    extras: ['pool', 'trace'],
  },
  mercury: {
    color: '#f2f6ff', color2: '#8fb8e6', lip: '#ffffff', swing: [19, 0.1, 0.0016, 0.36],
    spec: { metalness: 1, roughness: 0.03 },
    skin: `
      // a drop that never quite comes to rest: slow swells run over it, and it mirrors the room better than steel does
      float slow = uT * 0.9;
      vec3 swell = noise(O * 1.3 + vec3(slow * 0.21, -slow * 0.16, slow * 0.11)).xyz - 0.5;
      color = mix(uColor, uColor2, 0.45 * smoothstep(0.35, 0.0, mu));
      metal = 1.0;
      rough = 0.02;
      blur = 0.0;
      grey = 0.2;
      bump = swell * 0.4 + (noise(O * 3.1 - vec3(0.0, slow * 0.3, 0.0)).xyz - 0.5) * 0.12 * fine;
      glow = uColor2 * uLight * pow(1.0 - mu, 4.0) * 0.1;`,
  },
};
const known = (of) => (LOOKS[of] ? of : 'steel'); // a machine may bring matters of its own
export const looks = (of) => LOOKS[known(of)];

/** GLSL for a matter's shader. */
const HEAD = (L, mirror) => `
  uniform mat3 normalMatrix;
  uniform mat4 modelMatrix;
  uniform vec4 uFront, uPlane, uFloor;
  uniform vec3 uColor, uColor2, uLip, uRim, uLight, uCube;
  uniform float uT, uFine, uSide, uOpen, uSpan, uGain;
  varying vec3 vO, vW, vE;
  ${mirror ? 'uniform samplerCube mirror;' : ''}
  ${NOISE}
  vec3 room(vec3 d, float blur) { return ${mirror ? 'textureLod(mirror, d, blur).rgb * 1.25' : 'textureLod(envMap, envMapRotation * d, blur * 0.7).rgb * envMapIntensity'}; }
  // what a ray sees that leaves the ball at p: the playfield where it hits it, or else the room
  vec3 past(vec3 p, vec3 d, float blur) {
    float down = dot(d, uFloor.xyz);
    float far = down < -0.01 ? clamp(-(dot(p, uFloor.xyz) + uFloor.w) / down, 0.0, 90.0) : 90.0;
    return room(p + d * far - uCube, blur);
  }
  ${L.head || ''}`;
const CUT = `
  vec3 W = normalize(vW), O = normalize(vO);
  float px = 0.7 * length(fwidth(O)), tiny = smoothstep(0.04, 0.11, px);
  float over = dot(W, uPlane.xyz) - uPlane.w;
  float flow = 9.0;
  if (uFront.w > -5.0) flow = (dot(W, uFront.xyz) + 0.6 * (noise(W * 1.6 + uT * 0.7).x + 0.35 * noise(W * 5.0 - uT).y - 0.67) - uFront.w) * uSide;
  if (over < 0.0 || flow < 0.0) discard;`;
const EDGE = 'outgoingLight += uGain * (uLip * (exp(-flow * 7.0) + 2.0 * exp(-flow * 30.0)) + uRim * exp(-over * 9.0));';

/**
 * A material that is written like the LOOKS above. `base`: a material that is there already, and goes on doing what it does.
 * mirror: it shows the table around the ball in play, and not just the room. Only for what is left out of that picture, as the
 * balls are: nothing can be drawn into a picture while it reads it.
 */
export function paint(balls, L, u, key, base = null, mirror = false) {
  const m = base ? base.clone() : new THREE.MeshStandardMaterial(L.spec);
  m.userData.loose = true; // it hangs in the air: see Ground in elements/wells.js
  Object.assign(u, { ...balls.shared, ...u });
  for (const [name, w] of [['uFront', -9], ['uPlane', -9]]) u[name] ||= { value: new THREE.Vector4(0, 1, 0, w) };
  for (const name of ['uLip', 'uRim']) u[name] ||= { value: new THREE.Color(0) };
  for (const [name, v] of [['uFine', 1], ['uSide', 1], ['uOpen', 0]]) u[name] ||= { value: v };
  m.onBeforeCompile = (sh) => { if (base) base.onBeforeCompile(sh); weave(sh, u, L, mirror); };
  m.customProgramCacheKey = () => `${key}/${mirror}/${balls.view.useReflections}`;
  balls.bin.push(m);
  return m;
}
function weave(sh, u, L, mirror) {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = `varying vec3 vO, vW, vE;\n${sh.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
    vO = normalize(position); vW = mat3(modelMatrix) * position; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz / length(position);`);
  let f = sh.fragmentShader.replace('void main() {', `${HEAD(L, mirror)}\nvoid main() {`).replace('#include <clipping_planes_fragment>', CUT);
  if (L.skin || L.last) f = f.replace('#include <normal_fragment_maps>', `
    vec3 V = transformDirectionByInverseViewMatrix(normalize(vViewPosition), viewMatrix);
    float mu = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), fine = uFine;
    vec3 color = diffuseColor.rgb, bump = vec3(0.0), glow = vec3(0.0);
    float rough = roughnessFactor, metal = metalnessFactor, blur = 1.0, grey = 0.0;
    ${L.skin || ''}
    diffuseColor.rgb = color; roughnessFactor = rough; metalnessFactor = metal; totalEmissiveRadiance += glow * uGain;
    normal = normalize(normal - normalMatrix * (bump - dot(bump, O) * O) / length(normalMatrix[0]));`)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
    ${mirror ? 'radiance = room(transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix), blur);\n radiance = mix(radiance, vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), grey);' : ''}`);
  sh.fragmentShader = f.replace('#include <opaque_fragment>', `${L.last || ''}\n${EDGE}\n#include <opaque_fragment>`);
}

// ---- what else belongs to a ball ---------------------------------------------------------------------------------------
// Each is made for one ball and has aim(s, k): put it where the ball of suit s is. k: how much there is of it, 0..1.
const FLAT = `
  uniform float uR; uniform vec4 uTable; varying vec2 vQ, vA; varying float vLayer;
  void main() {
    vQ = vec2(position.x, -position.z) * uR;
    vLayer = position.y;
    vec4 p = modelMatrix * vec4(position, 1.0);
    vA = (uTable.xy + vQ) / uTable.zw;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;
// a card in front of the ball that faces the eye: length(vQ) is 1 where the edge of the ball is seen, wherever it is in the picture.
// vMid, vAt: its middle and this spot of it, on the screen
const CARD = `
  uniform float uR, uWide, uH; varying vec2 vQ; varying vec4 vMid, vAt;
  void main() {
    vec3 c = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float far = length(c), near = far - uR * 1.1;
    vec3 w = c / far, u = normalize(vec3(-w.z, 0.0, w.x)), v = cross(u, w);
    vQ = position.xy * uWide;
    vMid = projectionMatrix * vec4(w * near, 1.0);
    vec3 p = w * near + (u * vQ.x + v * vQ.y) * uR * near / sqrt(max(far * far - uR * uR, 1.0));
    gl_Position = vAt = projectionMatrix * vec4(p, 1.0);
    // its lower end would sink into the wood: there it comes nearer, in the same place of the picture
    vec3 up = mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0);
    float eye = uH - dot(c, up), low = uH + dot(p - c, up);
    vec4 q = projectionMatrix * vec4(p * min(1.0, (eye - min(0.3, uH - 0.6 * uR)) / max(eye - low, 0.01)), 1.0);
    gl_Position.z = q.z / q.w * vAt.w;
  }`;
/** Something that lies on the playfield around a ball, `wide` cm to every side. */
function flat(balls, look, wide, own, fragmentShader, geometry = balls.shapes.flat) {
  const { W, L, dyn } = balls.view;
  const u = { ...balls.shared, uR: { value: wide }, uK: { value: 0 }, uH: { value: 1 }, uBall: { value: 1 }, uTable: { value: new THREE.Vector4(0, 0, W, L) }, uArt: { value: dyn.playfield.map }, uColor: look.u.uColor, uColor2: look.u.uColor2, ...own };
  const m = balls.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLAT, fragmentShader: `varying vec2 vQ, vA; varying float vLayer; uniform float uT, uR, uK, uH, uBall, uGain; uniform vec3 uColor, uColor2, uLight; uniform sampler2D uArt;\n${fragmentShader}`, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), SPOT);
  m.scale.set(wide, 1, wide);
  m.aim = (s, k) => {
    m.position.set(s.at.x, 0.11, s.at.z);
    m.updateMatrix();
    u.uTable.value.x = s.at.x + W / 2;
    u.uTable.value.y = L / 2 - s.at.z;
    u.uH.value = Math.max(0.1, s.at.y);
    u.uBall.value = s.r;
    u.uK.value = k * sat(1.6 - s.at.y / 9) * (s.at.y > -0.5);
    m.visible = u.uK.value > 0.002;
  };
  return m;
}
const EXTRAS = {
  /** The light of a ball that glows, on the painted wood. What stands around it throws a shadow, and the ball carries them all along. */
  pool(balls, look) {
    const far = new THREE.DataTexture(new Float32Array(BINS), BINS, 1, THREE.RedFormat, THREE.FloatType);
    far.wrapS = THREE.RepeatWrapping;
    far.needsUpdate = true;
    balls.bin.push(far);
    const m = flat(balls, look, REACH, { uShade: { value: far }, uLamp: balls.shared.uLamp }, `
      uniform sampler2D uShade; uniform float uLamp;
      void main() {
        float d = length(vQ);
        float turn = atan(vQ.y, vQ.x) / 6.2831853 + 1.0, wide = 0.55 * uBall / max(d, uBall);
        float lit = 0.0;
        for (int i = 0; i < 9; i++) lit += smoothstep(-0.05, 0.35, texture(uShade, vec2(turn + (float(i) - 4.0) * wide / 25.0, 0.5)).r - d);
        lit /= 9.0;
        float near = d / (1.6 * uBall + 0.6 * uH);
        float fall = pow(1.0 + near * near, -1.4) * pow(max(0.0, 1.0 - d / uR), 1.5) * uK;
        vec3 light = mix(uColor2, uColor, 0.75 * smoothstep(0.0, 0.5, fall)) * fall * mix(5.0, 2.2, uLamp) * uGain;
        gl_FragColor = vec4(light * lit * (texture2D(uArt, vA).rgb * 0.8 + 0.1), // the lacquer shines, too: on blue paint alone it would be grey
          (1.0 - lit) * min(0.75, fall * 2.0) * uLamp);
      }`);
    const { aim } = m;
    m.aim = (s, k) => {
      aim(s, k * look.L.light);
      if (m.visible) { balls.shade(far.image.data, s); far.needsUpdate = true; }
    };
    return m;
  },
  /** What a clear ball does with the light from above: a soft shadow, and in it the light it has gathered. */
  burnt(balls, look) {
    const film = look.of === 'bubble';
    return flat(balls, look, 5, { uFall: balls.shared.uFall }, `
      uniform vec2 uFall;
      void main() {
        vec2 p = vQ - uFall * uH;
        float d = length(p) / uBall;
        vec3 art = texture2D(uArt, vA).rgb + 0.02;
        ${film
          ? `float rim = exp(-pow((d - 0.93) / 0.12, 2.0));
        vec3 bow = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.66) + atan(p.y, p.x) * 0.32 + uT * 0.05));
        gl_FragColor = vec4(uLight * art * (rim * bow * 0.7 + 0.35 * exp(-d * d * 9.0)), 0.16 * smoothstep(1.15, 0.85, d)) * uK;`
          : `float hot = exp(-dot(p, p) / (uBall * uBall) * 8.0) + 0.45 * exp(-pow((d - 0.62) / 0.1, 2.0));
        gl_FragColor = vec4(uLight * art * mix(vec3(1.0), mix(uColor, uColor2, smoothstep(-0.3, 0.3, p.x)), 0.45) * hot * 2.4, 0.5 * smoothstep(1.3, 0.75, d)) * uK;`}
      }`);
  },
  /** Cold air that creeps away over the wood, downhill, in three layers. Under the lowest one is the shadow of the ice, with some light in it. */
  mist: (balls, look) => {
    const tail = new THREE.Vector2();
    const m = flat(balls, look, 6, { uNoise: balls.shared.uNoise, uTail: { value: tail } }, `
      ${NOISE}
      uniform vec2 uTail, uFall;
      void main() {
        vec2 q = vQ;
        float back = max(0.0, dot(q, -uTail)); // it stays behind a ball that rolls
        float d = length(q + uTail * back * 0.055) / uR;
        vec3 p = vec3((vA * vec2(56.0, 108.0) + vec2(0.0, uT * 1.5)) * 0.4, uT * 0.22 + vLayer * 5.0);
        float n = fbm(p + 0.9 * noise(p * 0.8).xyz);
        float a = smoothstep(0.55, 0.95, n + 0.35 * (1.0 - d) - 0.05 * vLayer) * smoothstep(1.0, 0.3, d) * 0.26 * uK;
        float s = length(vQ - uFall * uH) / uBall, low = step(vLayer, 0.5) * uK;
        vec3 lit = uLight * texture2D(uArt, vA).rgb * uColor2 * 0.7 * exp(-s * s * 2.5) * low;
        gl_FragColor = vec4(uLight * uColor * a + lit * (1.0 - a), a + 0.5 * smoothstep(1.3, 0.6, s) * low * (1.0 - a));
      }`, balls.shapes.layers);
    const { aim } = m;
    m.aim = (s, k) => { aim(s, k); tail.lerp(_t.set(s.vx, s.vy).multiplyScalar(0.02).clampLength(0, 2), 0.1); };
    return m;
  },
  /** Fire that streams away from it. */
  corona(balls, look) {
    const u = { ...balls.shared, uR: { value: 1 }, uH: { value: 1 }, uWide: { value: 3.4 }, uK: { value: 0 }, uColor: look.u.uColor, uColor2: look.u.uColor2 };
    const m = balls.add(new THREE.Mesh(balls.shapes.card, new THREE.ShaderMaterial({ uniforms: u, vertexShader: CARD, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: `
      uniform float uT, uK, uWide, uGain; uniform vec3 uColor, uColor2; varying vec2 vQ;
      ${NOISE}
      void main() {
        float d = length(vQ);
        vec2 a = vQ / max(d, 0.01);
        float curl = fbm(vec3(a * 1.6 + 3.0, d * 0.45 - uT * 0.3)) * 0.7 + 0.3 * noise(vec3(a * 5.0, d - uT * 0.5)).x;
        float fall = smoothstep(0.88, 1.03, d) * exp(-max(0.0, d - 1.0) * mix(5.5, 1.1, smoothstep(0.3, 0.72, curl))) * smoothstep(uWide, uWide * 0.5, d);
        gl_FragColor = vec4(mix(uColor2, uColor, fall) * fall * (0.25 + 0.9 * curl) * uK * uGain, 1.0);
      }` })), SPOT);
    m.renderOrder = 6;
    m.aim = (s, k) => { m.position.copy(s.at); m.updateMatrix(); u.uR.value = s.r; u.uH.value = s.at.y; u.uK.value = k; m.visible = k > 0.002 && s.shown; };
    return m;
  },
  /** So much weight in one spot that the light around it takes a bend. */
  dent(balls, look) {
    // around a ball it is strong right at its edge. Around a planet, that has more to see near it, it begins softly
    const u = { ...balls.shared, uR: { value: 1 }, uH: { value: 1 }, uWide: { value: 3.2 }, uK: { value: 0 }, uSoft: { value: look ? 0 : 1 } };
    const m = balls.lens(balls.shapes.card, { uniforms: u, vertexShader: CARD, fragmentShader: `
      uniform float uK, uWide, uSoft; varying vec2 vQ; varying vec4 vMid, vAt;
      ${BEHIND}
      void main() {
        float d = max(length(vQ), 0.01), u = d - 1.0;
        float pull = mix(1.25 * exp(-u * 0.9), 1.7 * u * exp(-u * 1.8), uSoft) * uK * smoothstep(uWide, uWide * 0.6, d);
        float past = d - pull - 1.03; // never what is hidden behind the ball
        vec4 to = mix(vMid, vAt, (1.03 + 0.5 * (past + sqrt(past * past + 0.1))) / d);
        vec3 seen = behind((to.xy / to.w * 0.5 + 0.5) * uSize);
        gl_FragColor = vec4(seen * (1.0 - 0.25 * uK * exp(-u * 1.5)), smoothstep(uWide, uWide * 0.8, d) * step(0.99, d));
      }` }, 1);
    m.aim = (s, k) => {
      m.visible = k > 0.002 && s.shown && !plain(balls.view);
      if (!m.visible) return;
      m.position.copy(s.at);
      m.updateMatrix();
      u.uR.value = s.r;
      u.uH.value = s.at.y;
      u.uK.value = k;
      m.reach = s.r * u.uWide.value;
    };
    return m;
  },
  /** What a molten ball leaves on the wood: it cools from yellow to red, gets a black skin and breaks up into drops. */
  trace(balls, look) {
    const life = 2;
    const m = new Flock(200, { aAt: 3, aGo: 3, aLook: 4 }, { uniforms: { ...balls.shared, uColor: look.u.uColor, uColor2: look.u.uColor2 }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `
      attribute vec3 aAt, aGo; attribute vec4 aLook; uniform float uT; varying vec3 vP; varying vec4 vQ; varying vec2 vAge;
      void main() {
        // from there to there, and round at both ends, so that one piece goes over into the next
        float len = distance(aAt.xz, aGo.xz), k = position.x * 0.5 + 0.5;
        vec2 d = (aGo.xz - aAt.xz) / max(len, 1e-4), more = vec2(position.x, position.y) * aLook.w;
        vP = mix(aAt, aGo, k);
        vP.xz += d * more.x + vec2(d.y, -d.x) * more.y;
        vQ = vec4(k * len + more.x, more.y, len, aLook.w);
        vAge = (uT - aLook.xy) / aLook.z;
        gl_Position = vAge.y > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
      }`, fragmentShader: `
      uniform vec3 uColor, uColor2, uLight; uniform float uGain; varying vec3 vP; varying vec4 vQ; varying vec2 vAge;
      ${NOISE}
      void main() {
        float t = clamp(vQ.x, 0.0, vQ.z), age = clamp(mix(vAge.x, vAge.y, t / max(vQ.z, 1e-4)), 0.0, 1.0);
        vec3 p = vec3(vP.xz * 1.7, 3.0);
        float tiny = smoothstep(0.05, 0.16, length(fwidth(vP.xz)));
        float d = length(vec2(vQ.x - t, vQ.y)) / vQ.w, lump = mix(fbm(p), mix(0.52, noise(p * 0.7).x, 0.35), tiny); // from far away there is room for large, soft lumps only
        float thick = 1.0 - d - (0.12 + 1.5 * age) * lump; // it draws together where there is more of it
        float there = smoothstep(0.0, 0.14, thick) * smoothstep(1.0, 0.85, age);
        float hot = max(0.0, 1.0 - 1.25 * age) * (0.45 + 0.75 * smoothstep(0.3, 0.7, lump)) + 0.2 * smoothstep(0.25, 0.0, thick) * (1.0 - age);
        vec3 glow = mix(uColor2, uColor, smoothstep(0.55, 1.05, hot)) * hot * hot * 1.5 * uGain;
        gl_FragColor = vec4(glow + vec3(0.03, 0.026, 0.024) * uLight, 1.0) * there;
      }` });
    balls.add(m, SPOT);
    balls.bin.push(m.geometry);
    let x = null;
    let y = 0;
    let t = 0;
    m.aim = (s, k) => {
      const now = balls.shared.uT.value;
      const low = s.at.y - s.r;
      if (k > 0.5 && s.shown && low < 0.5 && low > -0.5 && x !== null && now > t) {
        const far = Math.hypot(s.at.x - x, s.at.z - y);
        if (far < 0.25 * s.r) return; // it waits until there is something to draw
        if (far < 15) m.add(now + life, x, 0.1, y, s.at.x, 0.1, s.at.z, t, now, life, s.r * 0.46);
      }
      [x, y, t] = [s.at.x, s.at.z, now];
      m.visible = now < m.until;
    };
    return m;
  },
};

/** One matter on one ball: its material, and what else belongs to it. */
class Look {
  /** shown: for a ball that is only shown, whether there is one in play or not. */
  constructor(balls, of, shown = false) {
    const { view } = balls;
    const L = (this.L = LOOKS[of]);
    const own = view.skin.materials[`${of}Ball`] || {};
    const color = (c) => ({ value: new THREE.Color(c || '#fff') });
    this.of = of;
    this.lip = new THREE.Color(L.lip);
    this.u = { uColor: color(own.color || L.color), uColor2: color(own.color2 || L.color2) };
    const steel = of === 'steel';
    this.mat = shown
      ? paint(balls, steel ? { spec: { metalness: 1, roughness: 0.06 } } : L, this.u, of)
      : paint(balls, L, this.u, of, steel ? view.ballMat() : null, !steel && view.useReflections);
    this.extras = shown ? [] : (L.extras || []).filter((name) => name !== 'dent' || !plain(view)).map((name) => EXTRAS[name](balls, this));
  }
  /** k: how much of it there is, while it changes. */
  aim(s, k) {
    this.u.uFine.value = sat((s.px - 26) / 60);
    this.u.uOpen.value = s.open;
    for (const m of this.extras) m.aim(s, k);
  }
}

/**
 * What has been drawn so far, as a picture. A lens is a mesh made with Balls.lens(): the first one of each renderOrder takes
 * the picture, in the middle of everything, and all of them can look things up in it. One that lies over another one of the
 * same order takes its own part of it anew, because it has to show what that one has bent.
 */
class Behind {
  constructor(view) {
    this.view = view;
    this.u = { uBehind: { value: null }, uSize: { value: new THREE.Vector2(1, 1) } };
    this.target = null;
    this.order = null; // of the lens that took the whole picture last
    this.n = 0; // how many lenses there have been since,
    this.spots = new Float32Array(4 * 40); // and where each of them is: x0, y0, x1, y1 in pixels
  }
  ready() {
    const { renderer, composer } = this.view;
    const { width, height, texture } = composer.readBuffer;
    if (this.target?.width !== width || this.target.height !== height) {
      this.target?.dispose();
      this.target = new THREE.WebGLRenderTarget(width, height, { type: texture.type, depthBuffer: false });
      this.u.uBehind.value = this.target.texture;
      this.u.uSize.value.set(width, height);
    }
    if (!renderer.properties.get(this.target).__webglFramebuffer) renderer.initRenderTarget(this.target); // it is new, or the graphics card has been away
    this.order = null;
  }
  take(m) {
    const { renderer: r, composer, camera } = this.view;
    const from = r.getRenderTarget();
    if (from !== composer.readBuffer) return;
    const { spots: p, target: { width: w, height: h } } = this;
    let need = m.renderOrder !== this.order;
    let x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (need) this.n = 0;
    this.order = m.renderOrder;
    if (m.reach && this.n < 40) {
      const i = 4 * this.n++;
      _w.setFromMatrixPosition(m.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const size = (m.reach * camera.projectionMatrix.elements[5] * h) / 2 / Math.max(1, -_w.z - m.reach);
      _w.applyMatrix4(camera.projectionMatrix);
      p[i] = Math.max(0, Math.floor((_w.x * 0.5 + 0.5) * w - size));
      p[i + 1] = Math.max(0, Math.floor((_w.y * 0.5 + 0.5) * h - size));
      p[i + 2] = Math.min(w, Math.ceil((_w.x * 0.5 + 0.5) * w + size));
      p[i + 3] = Math.min(h, Math.ceil((_w.y * 0.5 + 0.5) * h + size));
      if (!need) { x0 = p[i]; y0 = p[i + 1]; x1 = p[i + 2]; y1 = p[i + 3]; }
      for (let j = 0; j < i && !need; j += 4) need = x0 < p[j + 2] && p[j] < x1 && y0 < p[j + 3] && p[j + 1] < y1;
    }
    if (!need) return;
    // by hand: three has no way to copy what is only half drawn. It is left the way three believes it to be
    const gl = r.getContext();
    const { __webglMultisampledFramebuffer: fine, __webglFramebuffer: plainly } = r.properties.get(from);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fine || plainly);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.properties.get(this.target).__webglFramebuffer);
    gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fine || plainly);
  }
}

const DIRS = Array.from({ length: BINS }, (_, i) => { const a = ((i + 0.5) / BINS) * TAU; return [Math.cos(a), Math.sin(a)]; });
/** A wall from a to b, seen from the origin: in the directions where it stands, `far` is no further than that. */
function wall(far, ax, ay, bx, by) {
  const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  const [from, wide] = turn < 0 ? [Math.atan2(by, bx), -turn] : [Math.atan2(ay, ax), turn];
  const [dx, dy] = [bx - ax, by - ay];
  const side = ax * dy - ay * dx;
  const first = Math.ceil((from / TAU) * BINS - 0.5);
  const last = Math.floor(((from + wide) / TAU) * BINS - 0.5);
  for (let i = first; i <= last; i++) {
    const j = (i + 2 * BINS) % BINS;
    const t = side / (DIRS[j][0] * dy - DIRS[j][1] * dx || 1e-6);
    if (t > 0 && t < far[j]) far[j] = t;
  }
}
function pillar(far, x, y, r) {
  const q = Math.hypot(x, y);
  if (q <= r || q > REACH + r) return;
  wall(far, x - (y * r) / q, y + (x * r) / q, x + (y * r) / q, y - (x * r) / q);
}

/** One for every view: see the top of the file. */
export class Balls {
  constructor(view) {
    this.view = view;
    this.root = null; // the table that everything here was made for
    this.suits = new Map(); // mesh → what an odd ball wears
    this.lags = new Map(); // ball id → { t, sec, x, y }: how far one that has just come out of a portal is still behind
    this.tired = false; // the computer cannot keep up
    this.load = 0;
    view.bus.on('portal', (e) => { if (e.phase === 'out') this.lag(e); }, 'view');
    view.bus.on('ball:change', (e) => this.greet(e), 'view');
    view.bus.on('skin', () => { if (this.root !== view.tableRoot) this.open(); }, 'view'); // before the first picture, when all shaders are made
  }

  // ---- a new table ----------------------------------------------------------------------------------------------------
  /** Forget what was made for the table before this one, and make ready what this one is going to need. */
  open() {
    const { view } = this;
    const { group, bin } = this;
    if (group) {
      view.field.remove(group);
      view.gone.push(() => { for (const o of bin) o.dispose(); });
      for (const s of this.suits.values()) s.m.matrixAutoUpdate = true;
      this.suits.clear();
    }
    this.root = view.tableRoot;
    this.group = this.behind = this.dusk = this.images = this.lamp = this.specks = null;
    this.tired = false;
    const { morphs = [], portals = [], splitters = [] } = view.physics.el;
    const told = JSON.stringify(view.rules || 0).matchAll(/"of":"(\w+)"/g);
    const kinds = new Set([...(view.skin.render?.matter || []), ...[...morphs, ...splitters].map((it) => it.cfg.of), ...[...told].map((m) => m[1])].filter((of) => LOOKS[of]));
    if (kinds.size || portals.length) this.warm(kinds.add('steel'));
  }
  /** Everything that all odd balls share. */
  start() {
    const { view } = this;
    if (this.root !== view.tableRoot) this.open();
    if (this.group) return;
    view.ballMat(); // from now on it is known whether balls are mirrors
    this.bin = [];
    this.spare = new Map(); // matter → looks that no ball wears just now
    this.before = []; // what parts have to draw before the picture is drawn
    this.group = new THREE.Group();
    view.field.add(this.group);
    for (const l of [SPOT, LENS]) view.camera.layers.enable(l);
    const card = new THREE.PlaneGeometry(2, 2);
    const flat = card.clone().rotateX(-Math.PI / 2);
    const layers = mergeGeometries([0, 1, 2].map((y) => flat.clone().translate(0, y, 0)));
    const noise = noiseBlock();
    this.shapes = { card, flat, layers };
    this.bin.push(card, flat, layers, noise);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(view.tiltGroup.matrixWorld);
    this.gain = 1.2 / view.exposure; // what glows is as bright in the picture of one skin as in that of another
    this.shared = {
      uGain: { value: this.gain }, uT: { value: this.shared?.uT.value ?? 0 }, uNoise: { value: noise }, uLight: { value: new THREE.Color() }, uFall: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3() }, uLamp: { value: 0 },
      uFloor: { value: new THREE.Vector4(up.x, up.y, up.z, 0) }, uCube: { value: view.cubeCam.position }, mirror: { value: view.cubeRT.texture }, uSpan: { value: view.layout.ballRadius },
    };
    // so far a shadow falls for every cm of height
    const sun = this.shared.uSun.value.copy(view.keyLight.position).normalize().clone().applyQuaternion(view.tiltGroup.quaternion.clone().invert());
    this.shared.uFall.value.set(-sun.x / sun.y, sun.z / sun.y);
    this.light();
  }
  add(mesh, layer) {
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = mesh.visible = false; // until somebody has said where it is
    this.group.add(mesh);
    this.bin.push(mesh.material, ...(mesh.isInstancedMesh ? [mesh] : []));
    return mesh;
  }
  /** Throw o away together with the table. */
  keep(o) { this.bin.push(o); return o; }
  /** One of EXTRAS, for a part that needs it. */
  extra(name, look) { return EXTRAS[name](this, look); }
  /** How large r cm at `at` (on the field) are in the picture, in pixels. */
  pixels(at, r) {
    const { field, camera, renderer } = this.view;
    const far = -_w.copy(at).applyMatrix4(field.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
    return (r * camera.projectionMatrix.elements[5] * renderer.domElement.height) / 2 / Math.max(1, far);
  }
  /**
   * Something that bends the picture behind it: its shader says behind(px), see BEHIND. reach: how far it goes around its
   * own place, in cm. With that it also shows what lenses behind it have bent; weak ones can do without.
   */
  lens(geometry, look, reach = 0) {
    this.start();
    if (!this.behind) {
      const own = (this.behind = new Behind(this.view));
      this.bin.push({ dispose: () => own.target?.dispose() });
    }
    const m = this.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...look, uniforms: { ...look.uniforms, ...this.behind.u } })), LENS);
    m.reach = reach;
    m.renderOrder = reach ? 5.5 : 5; // after everything else you can see through
    const { behind } = this;
    m.onBeforeRender = () => behind.take(m);
    return m;
  }
  /** Draw a speck of every matter out of sight once, together with the new table: then its shader is there when it is needed. */
  warm(kinds) {
    this.start();
    const speck = new THREE.SphereGeometry(0.01, 6, 4);
    this.bin.push(speck);
    this.specks = [...kinds].map((of) => {
      const look = this.look(of);
      const m = new THREE.Mesh(speck, look.mat);
      m.layers.set(SPOT);
      m.frustumCulled = false;
      m.position.y = -4;
      m.onAfterRender = () => { m.drawn = true; };
      for (const e of look.extras) { e.position.y = -4; e.updateMatrix(); e.visible = true; }
      this.group.add(m);
      return { m, look };
    });
    if ([...kinds].some((of) => LOOKS[of].light)) { // one more lamp makes every shader another one: it has to be there from the beginning
      this.lamp = new THREE.PointLight('#fff', 0, 26, 1.7);
      this.group.add(this.lamp);
      this.shared.uLamp.value = 1;
    }
  }

  // ---- looks and suits ------------------------------------------------------------------------------------------------
  look(of) {
    const l = this.spare.get(of)?.pop() || new Look(this, of);
    l.u.uFront.value.w = l.u.uPlane.value.w = -9;
    l.u.uSide.value = 1;
    for (const c of [l.u.uLip, l.u.uRim]) c.value.setRGB(0, 0, 0);
    return l;
  }
  /** Nobody wears it any more. */
  shed(look) {
    if (!look) return;
    for (const m of look.extras) m.visible = false;
    if (!this.spare.has(look.of)) this.spare.set(look.of, []);
    this.spare.get(look.of).push(look);
  }
  suit(m, b) {
    this.start();
    const s = { m, now: this.look(known(b.of)), old: null, half: null, rest: null, at: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), a: 0, v: 0, r: b.r, vx: b.vx, vy: b.vy, vz: b.vz, open: 0, px: 20, shown: true, cut: false };
    this.suits.set(m, s);
    return s;
  }
  /** A second mesh for the same ball: what is left of the old matter, or the half that is somewhere else. */
  double(s, look) {
    const d = new THREE.Mesh(s.m.geometry, look.mat);
    d.matrixAutoUpdate = false;
    d.layers.set(SPOT);
    this.group.add(d);
    return d;
  }
  /** A ball that is only shown. Put its .mesh where you want it, and say in every picture how large it is there: aim(pixels(...)). */
  jewel(of) {
    this.start();
    const look = new Look(this, known(of), true);
    look.u.uOpen.value = 0.5;
    return { look, mesh: new THREE.Mesh(this.view.ballGeo(), look.mat), aim: (px) => { look.u.uFine.value = sat((px - 26) / 60); } };
  }

  // ---- every picture ----------------------------------------------------------------------------------------------------
  dress(m, b, dt) {
    if (this.view.tableRoot !== this.root) this.open();
    if (this.lags.size) this.catchUp(m, b, dt);
    if (this.view.dyn.ground && !b.ride) m.position.y += this.view.dyn.ground.sink(m.position.x, m.position.z, b.r, b.z);
    const odd = b.of !== 'steel' || b.age < CHANGE;
    const [of, was] = [known(b.of), known(b.was)];
    let s = this.suits.get(m);
    if (!s) {
      if (!odd) return;
      s = this.suit(m, b);
      if (was !== of && b.age < CHANGE) s.old = this.look(was);
    } else if (of !== s.now.of) {
      this.shed(s.old);
      this.shed(b.age < CHANGE ? null : s.now);
      s.old = b.age < CHANGE ? s.now : null;
      s.now = this.look(of);
    }
    s.odd = odd;
    s.cut = false;
    s.shown = m.visible;
    s.at.copy(m.position);
    this.wobble(s, b, dt * this.view.physics.pace * (this.view.replay?.speed ?? 1));
    this.pour(s, b);
    m.material = of === 'steel' && !s.old ? this.view.ballMat(b.id) : s.now.mat;
    m.castShadow = !s.now.L.clear && s.now.of !== 'star'; // light goes through it, or it outshines its own shadow
  }
  /** The new matter flows down over the old one, first where the ball is going. */
  pour(s, b) {
    const k = s.old ? sat(b.age / CHANGE) : 1;
    if (s.old && k >= 1) { this.shed(s.old); s.old = null; }
    if (s.old) {
      s.half ||= this.double(s, s.old);
      s.half.material = s.old.mat;
      const v = Math.hypot(b.vx, b.vy) || 1;
      _v.set((0.5 * b.vx) / v, 0.9, (-0.5 * b.vy) / v).normalize().transformDirection(this.view.tiltGroup.matrixWorld);
      this.front(s.now, 1, k, s.now.lip);
      this.front(s.old, -1, k, s.now.lip);
    } else {
      s.now.u.uFront.value.w = -9;
      s.now.u.uSide.value = 1;
      s.now.u.uLip.value.setRGB(0, 0, 0);
    }
    if (s.half) s.half.visible = !!s.old && s.shown;
    s.now.aim(s, ease(k));
    s.old?.aim(s, 1 - ease(k));
  }
  /** Where the edge between the two is just now. side: 1 for the matter that comes, -1 for the one that goes. */
  front({ u }, side, k, lip) {
    u.uFront.value.set(_v.x, _v.y, _v.z, 1.5 - 3 * ease(k));
    u.uSide.value = side;
    u.uLip.value.copy(lip).multiplyScalar((side > 0 ? 1.6 : 0.8) * Math.sin(Math.PI * k));
  }
  /** Whatever hits it, it gives way a little, and swings back. So it does when it grows (it sags) or shrinks (it snaps together). */
  wobble(s, b, dt) {
    const [hz, damp, gain, most] = s.now.L.swing;
    const { layout, replay } = this.view;
    const [x, y, z] = [b.vx - s.vx, b.vy - s.vy, (b.vz || 0) - s.vz];
    const hit = Math.hypot(x, y, z);
    if (gain && hit > 45 && !b.ride && !replay) {
      s.n.set(x / hit, z / hit, -y / hit);
      s.a = -Math.min(most, hit * gain);
      s.v = 0;
    }
    const swell = dt > 0 ? (b.r - s.r) / dt : 0;
    if (Math.abs(swell) > 0.05) s.n.set(0, 1, 0);
    const rest = Math.max(-0.1, Math.min(0.12, swell * -0.03));
    const w = swell < 0 ? 60 : hz;
    const step = Math.min(dt, 0.05) / 4; // in longer ones it would swing further and further out
    for (let i = 0; i < 4; i++) {
      s.v += ((rest - s.a) * w * w - 2 * damp * w * s.v) * step;
      s.a += s.v * step;
    }
    s.r = b.r;
    s.vx = b.vx;
    s.vy = b.vy;
    s.vz = b.vz || 0;
    s.open += (sat(Math.hypot(b.vx, b.vy) / 130) - s.open) * Math.min(1, dt * 6);
    // its matrix by hand: turned, then squashed along n and wider across it, so that there is as much of it as before
    const long = 1 + s.a;
    const wide = 1 / Math.sqrt(long);
    const { m, n } = s;
    m.matrixAutoUpdate = false;
    _m.makeRotationFromQuaternion(m.quaternion).scale(_v.setScalar(b.r / layout.ballRadius));
    const k = long - wide;
    _n.set(wide + k * n.x * n.x, k * n.x * n.y, k * n.x * n.z, 0, k * n.x * n.y, wide + k * n.y * n.y, k * n.y * n.z, 0, k * n.x * n.z, k * n.y * n.z, wide + k * n.z * n.z, 0, 0, 0, 0, 1);
    if (s.a < 0) s.at.addScaledVector(n, s.a * b.r); // its side stays where it was hit
    m.matrix.multiplyMatrices(_n, _m).setPosition(s.at);
    m.matrixWorldNeedsUpdate = true;
    if (s.half) { s.half.matrix.copy(m.matrix); s.half.matrixWorldNeedsUpdate = true; }
    s.px = this.pixels(s.at, b.r);
  }

  /**
   * A ball in the opening of a portal: what is in front of the ring `it` stays, and the rest of it is drawn in front of the
   * other one. hole: the matrix from the one to the other. color: of the edge where it is cut.
   */
  through(m, it, hole, color) {
    let s = this.suits.get(m);
    if (!s) {
      s = this.suit(m, STEEL);
      s.r = m.scale.x * this.view.layout.ballRadius;
      s.at.copy(m.position);
      m.updateMatrix();
    }
    s.cut = true;
    const { tiltGroup, W, L } = this.view;
    const d = (s.at.x + W / 2 - it.cfg.x) * it.nx - (s.at.z - L / 2 + it.cfg.y) * it.ny; // in front of it
    if (!s.rest) { s.rest = this.look(s.now.of); s.twin ||= this.double(s, s.rest); }
    s.twin.material = s.rest.mat;
    s.twin.visible = s.shown && d < s.r;
    s.twin.matrix.multiplyMatrices(hole, m.matrix);
    s.twin.matrixWorldNeedsUpdate = true;
    _v.set(it.nx, 0, -it.ny);
    _w.copy(_v).negate().transformDirection(hole).transformDirection(tiltGroup.matrixWorld);
    _v.transformDirection(tiltGroup.matrixWorld);
    s.now.u.uPlane.value.set(_v.x, _v.y, _v.z, -d / s.r);
    s.rest.u.uPlane.value.set(_w.x, _w.y, _w.z, d / s.r);
    s.now.u.uRim.value.set(color);
    s.rest.u.uRim.value.set(color);
    s.rest.u.uFine.value = s.now.u.uFine.value;
    m.material = s.now.mat;
  }
  /** The physics takes a ball a little before the one ring and puts it down a little before the other. The way between is drawn, too. */
  lag({ id, ball }) {
    const it = this.view.physics.parts.get(id);
    const far = 1.5 * ball.r;
    const sec = Math.min(0.3, (2 * far) / Math.max(30, ball.vx * it.nx + ball.vy * it.ny));
    this.lags.set(ball.id, { t: 0, sec, x: it.nx * far, y: it.ny * far });
  }
  catchUp(m, b, dt) {
    const g = this.lags.get(b.id);
    if (!g || this.view.replay) return;
    const k = 1 - (g.t += dt * this.view.physics.pace) / g.sec;
    if (k <= 0) { this.lags.delete(b.id); return; }
    // the replay shows it the same way: b is what it is made from
    b.x -= g.x * k;
    b.y -= g.y * k;
    m.position.x -= g.x * k;
    m.position.z += g.y * k;
  }
  /** Sparks for a ball that begins to change. */
  greet({ x, y, of, was, size }) {
    const color = LOOKS[known(of)].lip;
    if (of !== was) this.view.fx.burst(x, y, { count: 22, color, speed: 40, up: 45, life: 0.45, size: 0.17 });
    if (size > 1) this.view.fx.ring(x, y, { color, radius: 4 * size, dur: 0.5, width: 0.05 });
  }

  done(dt) {
    const { view } = this;
    if (this.root !== view.tableRoot) this.open();
    const slow = view.physics.pace < 0.98;
    if (!this.group && !slow) return;
    this.start();
    this.load += ((dt > 1 / 45 ? 1 : 0) - this.load) * Math.min(1, dt);
    if (this.load > 0.8) this.tired = true;
    this.shared.uT.value += dt * view.physics.pace * (view.calm ? 0.35 : 1); // whatever boils or flows here does it more slowly, too, when time does
    this.light();
    if (this.specks?.every((p) => p.m.drawn)) {
      for (const { m, look } of this.specks) { this.group.remove(m); this.shed(look); }
      this.specks = null;
    }
    for (const [m, s] of this.suits) {
      const lost = !m.parent;
      if (!s.cut && s.rest) {
        s.now.u.uPlane.value.w = -9;
        s.now.u.uRim.value.setRGB(0, 0, 0);
        this.shed(s.rest);
        s.rest = null;
        s.twin.visible = false;
      }
      if (!lost && (s.odd || s.cut)) continue;
      this.suits.delete(m); // it is an ordinary ball again, or gone
      for (const l of [s.now, s.old, s.rest]) this.shed(l);
      for (const d of [s.half, s.twin]) if (d) this.group.remove(d);
      if (lost) continue;
      m.material = view.ballMat(m.userData.ball);
      m.matrixAutoUpdate = m.castShadow = true;
    }
    this.glow();
    if (slow || this.dusk?.visible) this.haze(slow);
    if (this.images) {
      this.images.count = this.images.n;
      this.images.visible = this.images.n > 0;
      this.images.n = 0;
      this.images.instanceMatrix.needsUpdate = this.images.instanceColor.needsUpdate = this.images.visible;
    }
  }
  /** Right before the picture is drawn. */
  draw() {
    if (!this.group) return;
    this.behind?.ready();
    for (const f of this.before) f();
  }

  // ---- light and time ------------------------------------------------------------------------------------------------------
  /** How bright a sheet of white paper on the playfield is just now, for what does not get its light from three. */
  light() {
    const { keyLight: k, ambient: a, scene } = this.view;
    const c = this.shared.uLight.value.copy(k.color).multiplyScalar((k.intensity * k.position.y) / k.position.length() / Math.PI);
    c.add(_c.copy(a.color).multiplyScalar(a.intensity / Math.PI)).addScalar(0.3 * scene.environmentIntensity);
  }
  /** A star outshines the lamps around it, and it is so heavy that they give up their light. What glows lights the parts near it. */
  glow() {
    const { view, lamp } = this;
    let best = null;
    for (const s of this.suits.values()) {
      if (!s.shown || !s.now.L.light) continue;
      if (!best || s.now.L.light > best.now.L.light) best = s;
      if (s.now.of !== 'star') continue;
      for (const { i, mesh: { glow }, lamp: { def } } of view.dyn.lamps) {
        const k = 1 - 0.85 * Math.exp(-((def.x - s.at.x - view.W / 2) ** 2 + (def.y - view.L / 2 + s.at.z) ** 2) / 36);
        glow.setXYZ(i, glow.getX(i) * k, glow.getY(i) * k, glow.getZ(i) * k); // parts/lamps.js has just written how bright it would be
      }
    }
    if (!lamp) return;
    lamp.intensity += ((best ? 90 * this.gain * best.now.L.light : 0) - lamp.intensity) * 0.2;
    if (!best) return;
    lamp.position.copy(best.at);
    lamp.position.y += 0.9;
    lamp.color.lerpColors(best.now.u.uColor2.value, best.now.u.uColor.value, 0.6);
  }
  /** How far the light of a ball gets in every direction before something stands in its way. */
  shade(far, { at, r }) {
    const { physics: ph, W, L } = this.view;
    const [x, y] = [at.x + W / 2, L / 2 - at.z];
    far.fill(99);
    for (const g of ph.segs) {
      if (g.maxx < x - REACH || g.minx > x + REACH || g.maxy < y - REACH || g.miny > y + REACH || g.drop?.down || g.h < at.y) continue;
      wall(far, g.ax - x, g.ay - y, g.bx - x, g.by - y);
    }
    if (at.y > 2.6 + r) return; // over the heads of everything that is low
    for (const p of ph.posts) pillar(far, p.x - x, p.y - y, p.r);
    for (const { def: p } of ph.bumpers) pillar(far, p.x - x, p.y - y, p.r);
    for (const { def: p, theta } of ph.flippers) wall(far, p.x - x, p.y - y, p.x + p.len * Math.cos(theta) - x, p.y + p.len * Math.sin(theta) - y);
    for (const b of ph.balls) if (Math.abs(b.x - x) + Math.abs(b.y - y) > 0.5 * r) pillar(far, b.x - x, b.y - y, b.r);
  }
  /** at: where on the field. The image is gone with the next picture. */
  ghost(at, r, color, k) {
    this.start();
    if (!this.images) {
      const ball = new THREE.SphereGeometry(1, 32, 20);
      this.bin.push(ball);
      this.images = this.add(new THREE.InstancedMesh(ball, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `
        varying vec3 vN, vV, vC;
        void main() {
          vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vN = normalMatrix * normal; vV = -p.xyz; vC = instanceColor;
          gl_Position = projectionMatrix * p;
        }`, fragmentShader: `
        varying vec3 vN, vV, vC;
        void main() { float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vC * (0.1 + 1.3 * e * e), 1.0); }` }), GHOSTS), SPOT);
      this.images.setColorAt(0, _c.set(0));
      this.images.n = 0;
    }
    if (this.images.n === GHOSTS) return;
    this.images.setMatrixAt(this.images.n, _m.makeScale(r, r, r).setPosition(at));
    this.images.setColorAt(this.images.n++, _c.set(color).multiplyScalar(k * this.gain));
  }
  /** While time runs slowly, the edges of the picture grow dark, and every ball leaves images of itself behind. */
  haze(slow) {
    const { view } = this;
    this.dusk ||= Object.assign(this.add(new THREE.Mesh(this.shapes.card, new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform float uK; varying vec2 vQ; void main() { gl_FragColor = vec4(0.0008, 0.0025, 0.008, uK * smoothstep(0.55, 1.5, length(vQ))); }',
    })), LENS), { renderOrder: 9 });
    const { uK } = this.dusk.material.uniforms;
    uK.value += (0.75 * sat((1 - view.physics.pace) * 2) - uK.value) * 0.2;
    this.dusk.visible = uK.value > 0.01;
    if (!slow || view.replay) return;
    for (const b of view.physics.balls) {
      let [x, y, n] = [b.x, b.y, 0];
      for (let i = view.tape.length - 2; i >= 0 && n < 6 && i > view.tape.length - 60; i--) {
        let p = null;
        for (const q of view.tape[i].balls) if (q.id === b.id) p = q;
        if (!p) break;
        if (Math.hypot(p.x - x, p.y - y) < 0.8 * p.r) continue;
        [x, y] = [p.x, p.y];
        this.ghost(_w.set(x - view.W / 2, p.z, view.L / 2 - y), p.r * (0.98 - 0.05 * n), '#8fc4ff', 0.55 * (1 - n++ / 6) * (1 - view.physics.pace));
      }
    }
  }
}
