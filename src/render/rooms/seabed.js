// The floor of the deep sea, a thousand metres down: black smokers that glow at their mouths, a field of tube worms, the bones of
// a whale, and far off in the dark small lights that live. There are no walls to see: the room ends in black water.
import * as THREE from 'three';
import { noise3 } from '../grain.js';
import { rock } from '../detail.js';
import { GROUND } from './shell.js';
import { SURFACES, around, at, ball, ceiling, dice, disc, facets, fine, limb, plate, ring, rod, tapered, turned, v3, wall } from './props.js';

const size = { x: 195, back: -205, front: 230, top: 235 };
const F = GROUND;
const VENTS = [-106, -98]; // x, z: the middle of the smokers
const TRACK = { x: 6, z: 28, from: -2.9, to: -0.25 }; // something has walked in an arc around this spot: between these angles
const MAGENTA = '#ff4fd8';
const AMBER = '#ffb84a';
const LURE = 3; // which lamp of the room the fish carries
/** How far from the middle of the track its line is, at the angle a. */
const trackAt = (a) => 112 + 13 * Math.sin(a * 3 + 1) + 5 * Math.sin(a * 7);

const SAND = ['#cfc8b2', '#8d8878', '#33363a', '#84898a']; // crests, troughs, silt, stones
const floor = {
  tones: SAND,
  glsl: `
  void make(vec2 p, out Stuff s) {
    vec2 big = vec2(900.0);
    // ripples that the current has drawn: a gentle side, a steep one, and patches where it has left none
    vec2 w = p + 16.0 * (vec2(rough5(p / 70.0 + 11.0, big), rough5(p / 70.0 + 37.0, big)) - 0.48);
    vec2 q = spin(w, 0.4);
    float r = fract(q.y / 8.0 + 1.3 * rough5(vec2(q.x / 60.0, q.y / 30.0) + 70.0, big));
    float calm = smoothstep(0.36, 0.56, rough5(p / 90.0 + 3.0, big));
    float crest = smoothstep(0.0, 0.66, r) * smoothstep(1.0, 0.66, r) * calm;
    float fine = rough5(p / 3.0 + 90.0, big);
    float swell = rough5(p / 45.0 + 20.0, big);
    s.high = 0.95 * crest + 1.6 * swell + 0.14 * fine;
    s.col = mix(tones[1], tones[0], clamp(0.2 + 0.6 * crest + 0.6 * (fine - 0.5) + 0.5 * (swell - 0.5), 0.0, 1.0));
    s.col = mix(s.col, tones[2], 0.4 * (1.0 - crest) * smoothstep(0.42, 0.7, rough5(p / 25.0 + 8.0, big))); // silt lies in the troughs
    s.rough = 0.93;
    s.metal = 0.0;
    // black silt and sulphur around the smokers
    float soot = smoothstep(100.0, 30.0, length(p - vec2(${VENTS[0].toFixed(1)}, ${(-VENTS[1]).toFixed(1)})) + 26.0 * (rough5(p / 30.0 + 61.0, big) - 0.5));
    s.col = mix(s.col, tones[2] * (0.4 + 0.9 * fine), 0.82 * soot);
    s.col = mix(s.col, vec3(0.5, 0.42, 0.12), 0.55 * soot * smoothstep(0.6, 0.72, rough5(p / 9.0 + 14.0, big)));
    // the track of something that walks on many feet, and drags itself
    vec2 v = p - vec2(${TRACK.x.toFixed(1)}, ${(-TRACK.z).toFixed(1)});
    float a = atan(v.y, v.x);
    float line1 = 112.0 + 13.0 * sin(a * 3.0 + 1.0) + 5.0 * sin(a * 7.0);
    float off = length(v) - line1;
    if (abs(off) < 9.0) {
      float on = smoothstep(${TRACK.from.toFixed(2)}, ${(TRACK.from + 0.06).toFixed(2)}, a) * smoothstep(${TRACK.to.toFixed(2)}, ${(TRACK.to - 0.03).toFixed(2)}, a);
      float furrow = smoothstep(2.1, 0.5, abs(off));
      float rim = smoothstep(1.3, 0.0, abs(abs(off) - 2.9));
      float feet = smoothstep(1.1, 0.35, length(vec2(abs(off) - 4.8, mod(a * line1 + 1.2 * sign(off), 3.6) - 1.8)));
      s.high += on * (0.35 * rim - 0.6 * furrow - 0.45 * feet);
      s.col *= 1.0 - on * (0.2 * furrow + 0.3 * feet);
    }
    // stones, each in a hollow that the water has washed out around it
    vec3 c = pebbles(p / 11.0 + 300.0, big);
    float R = 0.13 + 0.2 * fract(c.z * 17.0);
    float here = step(0.72, c.z) * smoothstep(0.46, 0.6, rough5(p / 55.0 + 44.0, big));
    float stone = here * smoothstep(R, R - 0.04, c.x);
    s.high -= 0.22 * here * smoothstep(R + 0.16, R, c.x);
    s.high += stone * 6.0 * R * sqrt(max(0.0, 1.0 - c.x * c.x / (R * R)));
    s.col = mix(s.col, tones[3] * (0.5 + 1.1 * fract(c.z * 31.0)) * (0.7 + 0.6 * fine), stone);
    s.rough = mix(s.rough, 0.55, stone);
    // shells, half in the sand
    vec2 g = p / 23.0 + 120.0;
    vec2 cell = floor(g);
    vec2 k = h22(cell);
    if (h2(cell + 9.0) > 0.74 && stone < 0.5) {
      vec2 d = spin((fract(g) - 0.25 - 0.5 * k) * 23.0, k.x * 6.2832);
      float l = length(d);
      float fan = smoothstep(2.1, 1.8, l) * smoothstep(-0.5, -0.25, d.y / max(l, 0.01));
      float rib = 0.5 + 0.5 * cos(atan(d.x, d.y) * 12.0);
      s.col = mix(s.col, mix(vec3(0.62, 0.5, 0.44), vec3(0.93, 0.88, 0.8), rib) * (0.75 + 0.25 * cos(l * 5.0)), fan);
      s.high += fan * (0.25 + 0.3 * rib) * (1.1 - 0.45 * l);
      s.rough = mix(s.rough, 0.4, fan);
    }
    s.rough = mix(s.rough, 0.22, step(0.972, h2(floor(p * 2.5) + 5.0)) * (1.0 - stone)); // grains that glint
  }`,
  paint: { relief: 1.3 },
};

const extra = {
  /** The same sand, for what is heaped up. */
  sand: {
    tile: 120, tones: SAND,
    glsl: `void make(vec2 p, out Stuff s) {
      float r = fract(p.y / 7.5 + 1.2 * rough5(p / 15.0, vec2(8.0)));
      float crest = smoothstep(0.0, 0.66, r) * smoothstep(1.0, 0.66, r);
      float fine = rough5(p / 3.0, vec2(40.0));
      s.high = 0.8 * crest + 0.14 * fine;
      s.col = mix(tones[1], tones[0], clamp(0.2 + 0.6 * crest + 0.6 * (fine - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[2], 0.35 * (1.0 - crest) * smoothstep(0.45, 0.7, rough5(p / 15.0 + 3.0, vec2(8.0))));
      s.rough = 0.93;
      s.metal = 0.0;
    }`,
  },
  /** Old bone: fibres along it, pores, and what has settled on it. */
  bone: {
    tile: 60, tones: ['#b4ac96', '#efe8d4', '#6a6f60', '#fbf6ea'],
    glsl: `void make(vec2 p, out Stuff s) {
      float fibre = rough5(vec2(p.x / 1.5, p.y / 10.0), vec2(40.0, 6.0));
      vec3 c = pebbles(p / 1.2, vec2(50.0));
      float pit = 0.3 * smoothstep(0.28, 0.1, c.x) * step(0.82, c.z) * smoothstep(0.4, 0.6, rough5(p / 12.0 + 2.0, vec2(5.0)));
      float cloudy = rough5(p / 15.0, vec2(4.0));
      float stain = smoothstep(0.5, 0.72, rough5(p / 10.0 + 5.0, vec2(6.0)));
      s.high = 0.16 * fibre - 0.3 * pit + 0.12 * cloudy;
      s.col = mix(tones[0], tones[1], clamp(0.3 + 0.6 * cloudy + 0.5 * (fibre - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[3], 0.3 * smoothstep(0.6, 0.9, fibre));
      s.col = mix(s.col, tones[2], max(0.7 * pit, 0.4 * stain));
      s.rough = 0.66 + 0.3 * pit;
      s.metal = 0.0;
    }`,
  },
  /** What an animal builds ring by ring: the tube of a worm, a shell. The rings run across y. */
  shell: {
    tile: 12, tones: ['#8a8474', '#e8e2ce', '#4a4438', '#fff8e8'],
    glsl: `void make(vec2 p, out Stuff s) {
      float y = p.y / 1.5;
      float r = fract(y + 0.3 * (hills(vec2(p.x / 3.0, floor(y)), vec2(4.0, 8.0)) - 0.5));
      float up = smoothstep(0.0, 0.3, r) * smoothstep(1.0, 0.7, r);
      float fine = rough5(p / 1.5, vec2(8.0));
      s.high = 0.16 * up + 0.04 * fine;
      s.col = mix(tones[2], mix(tones[0], tones[1], 0.35 + 0.65 * fine), 0.3 + 0.7 * up);
      s.col = mix(s.col, tones[3], 0.3 * smoothstep(0.6, 0.9, fine) * up);
      s.rough = 0.5 + 0.35 * fine;
      s.metal = 0.0;
    }`,
  },
};

const glsl = {
  help: `
  varying vec3 vOwn; // the spot as it was before it bent or moved
  const vec3 MAGENTA = vec3(1.0, 0.08, 0.68);
  const vec3 AMBER = vec3(1.0, 0.48, 0.07);
  /** What comes out of the mouth of a vent glows like: 0 black, 1 a dull orange. */
  vec3 heat(float k) { return mix(vec3(0.55, 0.05, 0.0), vec3(1.7, 0.6, 0.12), k) * k * k; }
  /** Where something that grows stands: its paint says how high above the floor. */
  float foot(vec2 glow) { return ${F.toFixed(1)} + fract(glow.y) * 256.0; }
  /** How far a ray from the camera runs until it is R cm from the middle of the room, seen from above. */
  float out1(vec3 d, float R) {
    vec2 o = from.xz - vec2(0.0, -10.0);
    float a = dot(d.xz, d.xz) + 0.00001;
    float b = dot(o, d.xz);
    return (sqrt(max(b * b - a * (dot(o, o) - R * R), 0.0)) - b) / a;
  }
  /** Black water: what one sees where the room ends. A ridge far off, a vent or two that glows behind it, and lights that live. */
  vec3 water(vec3 p) {
    vec3 d = normalize(p - from);
    float up = max(d.y, 0.0);
    vec3 sum = vec3(0.0035, 0.012, 0.024) * (0.3 + 0.7 * sqrt(up)) * (0.25 + 0.75 * min(level, 1.5)); // a faint blue, most of it from straight above
    float az = atan(d.x, -d.z);
    float y = from.y + d.y * out1(d, 1500.0);
    float top = ${F.toFixed(1)} + 40.0 + 300.0 * waves(vec2(az * 2.3 + 3.0, 1.0));
    sum *= 0.3 + 0.7 * smoothstep(top - 90.0, top + 130.0, y);
    for (int i = 0; i < 3; i++) { // far vents
      float w = i == 0 ? -0.62 : i == 1 ? 0.48 : 2.2;
      vec2 e = vec2((az - w) * 1500.0, y - ${F.toFixed(1)} - (i == 0 ? 215.0 : i == 1 ? 180.0 : 240.0));
      if (abs(e.x) > 260.0) continue;
      sum += heat(0.8) * (0.3 * exp(-dot(e, e) / 240.0) + 0.02 * exp(-length(e * vec2(1.0, 0.45)) / 50.0)) * (0.8 + 0.2 * sin(time * 0.7 + w * 9.0)) * (0.3 + 0.7 * min(level, 1.0));
    }
    float many = min(0.09 * level * level, 0.45); // on a dark evening there are none, in a storm of them the water is full
    if (many < 0.0005) return sum;
    for (int k = 0; k < 3; k++) { // three shoals of them, one behind the other
      float f = float(k);
      float R = 330.0 + 250.0 * f;
      vec3 q = from + d * out1(d, R);
      float cell = 44.0 + 20.0 * f;
      float turns = floor(6.2832 * R / cell);
      vec2 g = vec2((atan(q.x, -q.z - 10.0) / 6.2832 + 0.5) * turns + time * 0.006 * (f - 0.7), (q.y - ${F.toFixed(1)}) / cell + 0.004 * time);
      vec2 i = floor(g);
      float n = n1(vec2(mod(i.x, turns), i.y) + 17.0 * f);
      if (n > many) continue;
      vec2 c = 0.5 + 0.27 * vec2(sin(time * (0.07 + 0.1 * fract(n * 913.0)) + n * 3000.0), cos(time * (0.09 + 0.08 * fract(n * 571.0)) + n * 5000.0));
      float l = length((fract(g) - c) * cell);
      float halo = max(0.0, 1.0 - l / (0.22 * cell)); // it ends before its part of the water does
      float big = 1.0 + 2.2 * fract(n * 1310.0);
      float pulse = 0.5 + 0.5 * sin(time * (0.25 + 0.5 * fract(n * 733.0)) + n * 9000.0);
      float which = fract(n * 2110.0);
      vec3 hue = which < 0.56 ? accent : which < 0.9 ? MAGENTA : AMBER;
      sum += hue * smoothstep(many, many * 0.7, n) * pulse * pulse * (1.5 * exp(-l * l / (big * big)) + 0.16 * halo * halo * exp(-l / (big * 2.5))) * (0.5 + 0.6 * level) * smoothstep(0.0, 30.0, q.y - ${F.toFixed(1)}) / (1.0 + 0.5 * f);
    }
    return sum;
  }`,
  bend: `
  varying vec3 vOwn;
  void bend(inout vec3 p, inout vec3 n, vec2 glow) {
    vOwn = p;
    float kind = floor(glow.y);
    if (kind < 2.5 || kind > 9.5) return;
    if (kind < 3.5 || (kind > 6.5 && kind < 7.5)) { // what grows on the ground sways in the current
      float h = max(p.y - (${F.toFixed(1)} + fract(glow.y) * 256.0), 0.0);
      float far = 0.075 * h * h / (h + 24.0);
      p.x += far * sin(time * 0.6 + p.x * 0.04 + p.z * 0.06);
      p.z += 0.7 * far * sin(time * 0.47 + p.z * 0.05 + 2.0);
    } else if (kind < 4.5) { // smoke billows as it rises, and the current takes it along
      float h = max(p.y - (${F.toFixed(1)} + fract(glow.y) * 256.0), 0.0);
      p += vec3(n.x, 0.0, n.z) * (1.0 + 0.05 * h) * (0.9 * sin(h * 0.21 - time * 1.3 + p.x * 0.3) + 0.6 * sin(h * 0.43 - time * 2.1 + p.z * 0.35));
      p.x -= h * h * 0.0014 * (1.0 + 0.3 * sin(time * 0.23 + p.z * 0.02));
      p.z -= h * h * 0.0008;
    } else if (kind < 5.5) { // a jellyfish pulls its bell together, and what hangs from it trails behind
      float ph = fract(glow.y) * 40.0;
      float beat = sin(time * 1.4 + ph);
      p.xz *= 1.0 - 0.17 * beat * smoothstep(5.0, -5.0, p.y);
      float trail = max(-5.0 - p.y, 0.0);
      p.x += trail * 0.09 * sin(time * 1.4 + ph - trail * 0.2);
      p.z += trail * 0.07 * cos(time * 1.1 + ph - trail * 0.17);
    } else if (kind > 8.5) { // a fish beats its tail
      float back = smoothstep(8.0, -42.0, p.x);
      p.z += back * back * 8.0 * sin(time * 2.2 + p.x * 0.07);
    }
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    float kind = floor(glow.y);
    float lit = 0.3 + 0.7 * level;
    if (kind < 0.5) return hue * glow.x * lit;
    if (kind < 1.5) return heat(0.5 + 0.5 * waves(p.xz * 0.35 + vec2(time * 0.6, -time * 0.4))) * glow.x * (0.4 + 0.6 * min(level, 1.3)); // the throat of a vent
    if (kind < 2.5) return water(p) * glow.x;
    float swell = 0.5 + 0.5 * sin(time * 0.45 - p.x * 0.035 - p.z * 0.05); // light that wanders through everything that lives here, like a slow wave
    swell = 0.3 + 0.7 * swell * swell;
    if (kind < 3.5) { // a sea pen: light runs up it, leaf by leaf
      float run = pow(0.5 + 0.5 * sin(p.y * 0.22 - time * 1.1 + p.x), 3.0);
      return hue * glow.x * lit * (0.35 + 0.65 * swell) * (0.22 + 0.5 * (1.0 - facing) + 0.9 * run);
    }
    if (kind < 4.5) { // black smoke, lit from below by the mouth it comes out of; its edges are lost in the water
      float h = max(p.y - foot(glow), 0.0);
      float puff = waves(vec2(p.x * 0.10 + p.z * 0.08, p.y * 0.07 - time * 0.5));
      float curl = waves(vec2(p.x * 0.33 - p.z * 0.27, p.y * 0.2 - time * 1.1) + 3.0 * puff);
      float thick = smoothstep(0.05, 0.6, facing * 1.15 + 1.1 * (0.6 * puff + 0.4 * curl) - 0.72) * smoothstep(100.0, 12.0, h);
      vec3 body = vec3(0.010, 0.014, 0.018) * (0.2 + 1.6 * curl * puff) * level;
      body += heat(clamp(exp(-h / 15.0) * (0.25 + 1.3 * curl * (0.4 + puff)), 0.0, 1.0)) * glow.x * (0.25 + 0.4 * min(level, 1.3));
      return mix(water(p), body, thick);
    }
    if (kind < 5.5) { // a jellyfish: one sees through its bell
      float beat = 0.72 + 0.28 * sin(time * 1.4 + fract(glow.y) * 40.0 - 0.8);
      if (glow.x < 5.0) return hue * glow.x * lit * beat * (0.7 + 0.3 * sin(vOwn.y * 0.9 + time * 1.5)) * smoothstep(-42.0, -6.0, vOwn.y);
      float rim = 1.0 - facing;
      float ribs = pow(abs(cos(atan(vOwn.z, vOwn.x) * 8.0)), 14.0) * smoothstep(1.0, 5.0, length(vOwn.xz));
      float hem = smoothstep(-3.2, -4.8, vOwn.y);
      float leaf = smoothstep(0.75, 0.15, abs(length(abs(vOwn.xz) - 2.3) - 1.35)) * step(0.0, vOwn.y); // four rings in its middle
      return water(p) * facing * 0.8 + hue * glow.x * lit * beat * (0.05 + 0.75 * rim * rim + 0.16 * ribs + 0.4 * hem + 0.55 * leaf);
    }
    if (kind < 6.5) return hue * glow.x; // the lamp of a fish: the same however dark it gets
    if (kind < 7.5) { // the plume of a worm: a hundred thin leaves side by side
      float leaves = 0.5 + 0.5 * cos(uv.x * 56.55 + 2.0 * sin(uv.y * 9.0));
      return hue * glow.x * (0.05 + 0.95 * min(level, 1.4)) * (0.15 + 0.85 * leaves) * (0.35 + 0.65 * facing) * (0.6 + 0.4 * swell);
    }
    if (kind < 8.5) return hue * glow.x * lit * (0.4 + 0.6 * swell) * (0.3 + 0.9 * pow(1.0 - facing, 1.5)); // what glows without swaying
    if (kind > 9.5) { // a sponge of glass: threads that cross
      vec2 g = abs(fract(uv * vec2(6.0, 5.0)) - 0.5);
      float x = abs(fract(uv.x * 6.0 + uv.y * 5.0) - 0.5);
      float net = max(smoothstep(0.36, 0.47, max(g.x, g.y)), 0.5 * smoothstep(0.1, 0.02, x));
      return hue * glow.x * lit * (0.06 + 0.5 * net) * (0.45 + 0.55 * swell) * (0.5 + 0.8 * (1.0 - facing));
    }
    return vec3(0.0);
  }`,
  ground: `
  vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) {
    // where the room ends the sand is lost in the dark: not at a line, the water is not that even
    float edge = min(min(${size.x.toFixed(1)} - abs(p.x), p.z - ${size.back.toFixed(1)}), ${size.front.toFixed(1)} - p.z);
    if (edge < 90.0) edge += 26.0 * (waves(p.xz * 0.021) - 0.5);
    float dark = smoothstep(72.0, 8.0, edge);
    vec3 sum = dark > 0.0 ? (water(p) - light) * dark : vec3(0.0);
    float storm = smoothstep(1.05, 1.7, level); // on a night of storm the light of small things runs over the sand in waves
    if (storm > 0.0) {
      float band = 0.5 + 0.5 * sin(0.07 * length(p.xz - vec2(-40.0, -60.0)) + 5.0 * waves(p.xz * 0.014) - time * 1.1);
      sum += mix(accent, MAGENTA, smoothstep(0.35, 0.65, waves(p.xz * 0.011 + 9.0 + time * 0.03))) * storm * 0.5 * pow(band, 7.0) * (0.15 + 1.2 * pow(waves(p.xz * 0.22), 2.0)) * (1.0 - dark);
    }
    // grains that light up when they feel like it
    vec2 g = p.xz / 4.6;
    vec2 i = floor(g);
    float k = n1(i);
    if (k > 0.955) {
      float on = 0.5 + 0.5 * sin(time * (0.3 + 0.5 * n1(i + 3.0)) + k * 700.0);
      float l = length(fract(g) - 0.3 - 0.4 * vec2(n1(i + 7.0), n1(i + 11.0)));
      sum += (n1(i + 5.0) < 0.6 ? accent : MAGENTA) * 0.55 * pow(on, 6.0) * smoothstep(0.13, 0.0, l) * (1.0 - dark) * (0.2 + 0.8 * min(level, 1.6));
    }
    return sum;
  }`,
};

/** Knock a shape about: every corner moves the way it faces by so many cm of noise, one lump every `grain` cm, and the faces are found anew. */
function lumpy(g, deep, grain, seed = 1) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const places = new Map(); // corners that share a place move together and face the same way, or there would be a crack
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 40)},${Math.round(p.getY(i) * 40)},${Math.round(p.getZ(i) * 40)}`;
    places.set(key, [...(places.get(key) ?? []), i]);
  }
  const even = () => {
    for (const list of places.values()) {
      const sum = v3(0, 0, 0);
      for (const i of list) sum.add(v3(n.getX(i), n.getY(i), n.getZ(i)));
      sum.normalize();
      for (const i of list) n.setXYZ(i, sum.x, sum.y, sum.z);
    }
  };
  even();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) / grain, p.getY(i) / grain, p.getZ(i) / grain];
    const k = deep * (2 * noise3(x + 31, y + 17, z + 53, seed) - 1 + 0.45 * (2 * noise3(x * 2.9 + 5, y * 2.9 + 3, z * 2.9 + 9, seed) - 1));
    p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k);
  }
  g.computeVertexNormals();
  even();
  return g;
}
/** Without an edge anywhere: the faces run into each other. */
const smooth = (g) => lumpy(g, 0, 1);
/** Bend something that stands at 0, 0, 0, the more the higher: by so many cm to either side at the height h. */
function bent(g, h, x, z) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getY(i) / h) ** 2; p.setXYZ(i, p.getX(i) + x * k, p.getY(i), p.getZ(i) + z * k); }
  return g;
}
/** Something that glows is dark where it does not: a tenth of its colour, and ten times the glow. */
const dim = (hue) => new THREE.Color(hue).multiplyScalar(0.1);
/** The top of a shape, as it is now. */
const topOf = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y; };
/** A flat shape through [x, y] points that stands upright, t thick, facing +z. */
const blade = (points, t, round = 0.3) => plate(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), t, { round, steps: 1 }).rotateX(Math.PI / 2).translate(0, 0, -t / 2);

export default {
  size,
  floor,
  glsl,
  skins: Object.entries({
    sand: extra.sand, basalt: SURFACES.rock(['#0b0c0e', '#3a3b40', '#1d1511', '#62584c']), bone: extra.bone, shell: extra.shell,
    iron: SURFACES.iron(['#1a120d', '#4e2e1c', '#6e3c1c', '#80624a']), brass: SURFACES.brass(['#3d5a4c', '#a27c3c', '#18261f', '#d6b070']),
    flesh: SURFACES.smooth(['#b8b8b8', '#ffffff', '#9c9c9c', '#ffffff']),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#bfeaff',
  accent: '#35f0e0',
  above: '#2a6080',
  below: '#12293a',
  mist: '#04131d',
  cord: '#1b3540',
  dust: new THREE.Color(1.5, 1.9, 2.2), // marine snow: it falls all the time
  haze: 0.22,
  sky: 3.6,

  build({ S, look, hang, loose, lamp, move, onMachine }) {
    const rnd = dice(77);
    const cyan = look.accent;
    const basalt = { skin: 'basalt', color: look.walls || '#ffffff', relief: 1.4 };
    const bone = { skin: 'bone', color: '#fff6e0' };
    const long = { ...bone, upright: true }; // its fibres run along it
    const iron = { skin: 'iron' };
    const soft = (color, more) => ({ skin: 'flesh', color, rough: 0.6, relief: 0.5, ...more });
    const tube = (color) => ({ skin: 'shell', color, upright: true });
    const grows = (y) => Math.max(0, Math.min(0.996, (y - F) / 256)); // see foot()

    // water all around, and above
    const water = { skin: 'flesh', color: '#000000', metal: 1, rough: 1, relief: 0, glow: [1, 2], bare: true };
    around(size, (w, h) => wall(w, h, 70), (g, m) => S.add(g, water, m));
    S.add(ceiling(size, 70), water);

    // ---- the smokers: chimneys that the vents have built, each with a throat that glows and smoke above it
    const smoker = (x, z, r, h, seed, lean, plume) => {
      const n = Math.max(7, Math.round(h / 8));
      const line = [[0, -8, 0], [r * 1.75, -8, 0]];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        line.push([r * (1.62 - 1.04 * t ** 0.65) * (1 + 0.2 * Math.sin(t * 8 + seed * 1.7) + 0.13 * Math.sin(t * 21 + seed * 3.1)), t * h, 0]);
      }
      const lip = line[line.length - 1][0];
      line.push([lip * 0.7, h + 1.5, 0], [lip * 0.6, h - 5, 0], [0, h - 5, 0]);
      const m = at(x, F, z, [lean[0], seed, lean[1]]);
      S.add(lumpy(turned(line, { seg: 18, round: 0 }), r * 0.24, r * 1.1, seed), basalt, m);
      S.add(disc(lip * 0.7, 0.6, 0.1), soft('#ffffff', { glow: [1.5, 1], bare: true }), m.clone().multiply(at(0, h - 3.4, 0)));
      for (let i = 0; i < 3; i++) { // spouts that have grown out of its side, rubble at its foot
        const a = seed * 2 + i * 2.1;
        const y = h * (0.25 + 0.22 * i);
        const out = r * (1.5 - 0.9 * (y / h) ** 0.65);
        S.add(rock(r * 1.1, r * 1.5, r * 1.0, seed * 9 + i, { detail: 2 }), basalt, m.clone().multiply(at(out * Math.cos(a), y, out * Math.sin(a), [0.3 * Math.sin(a), a, -0.3 * Math.cos(a)])));
        const b = a + 1 + rnd();
        const g = r * (0.7 + 0.8 * rnd());
        S.add(rock(g * 1.5, g, g * 1.3, seed * 5 + i, { detail: 1 }), basalt, at(x + (r * 1.8 + g * 0.5) * Math.cos(b), F + g * 0.2, z + (r * 1.8 + g * 0.5) * Math.sin(b), [0, b, 0]));
      }
      const mouth = v3(0, h, 0).applyMatrix4(m);
      if (!plume) return mouth;
      const rows = 10; // where it has thinned out it ends, or it would stand in the way of beams
      const smoke = [[0, -4, 0], ...Array.from({ length: rows + 1 }, (_, i) => [lip * (0.66 + 0.1 * i) * (1 + 0.2 * Math.sin(i * 1.7 + seed)), i * 10 - 3, 0]), [0, rows * 10, 0]];
      S.add(smooth(turned(smoke, { seg: 12, round: 0 })), soft('#000000', { metal: 1, rough: 1, relief: 0, glow: [1, 4 + grows(mouth.y)], bare: true }), at(mouth.x, mouth.y, mouth.z));
      return mouth;
    };
    const [vx, vz] = VENTS;
    const mouths = [
      smoker(vx - 8, vz - 20, 15, 152, 1, [0.03, 0.05], true), smoker(vx + 18, vz + 6, 11, 108, 2, [-0.06, -0.08], true), smoker(vx - 24, vz + 14, 13, 126, 3, [0.05, 0.1], true),
      smoker(vx + 30, vz - 30, 9, 74, 4, [0.1, -0.05], true), smoker(vx + 2, vz + 38, 8, 55, 5, [-0.1, 0.04], false), smoker(vx - 38, vz - 16, 10, 92, 6, [0.04, 0.12], false), smoker(vx + 36, vz + 28, 6, 30, 7, [-0.12, -0.1], false),
    ];
    const ventHue = new THREE.Color('#ffa352');
    lamp({ at: [mouths[1].x + 4, mouths[1].y + 8, mouths[1].z + 6], k: 0.5, size: 22, color: ventHue, flicker: 0.05 });

    // ---- tube worms: white tubes with a red plume, in thickets around the vents and out over the sand
    const worm = (h, r, y0) => {
      const sways = 7 + grows(y0);
      const [x, z] = [h * 0.3 * (rnd() - 0.5), h * 0.3 * (rnd() - 0.5)];
      const red = new THREE.Color('#c9131f').lerp(new THREE.Color('#ff5a48'), 0.5 * rnd() ** 2).multiplyScalar(0.6);
      return [
        [bent(turned([[0, -3, 0], [r * 1.25, -3, 0], [r * 1.08, h * 0.3, 0], [r * 0.95, h * 0.65, 0], [r * 1.05, h, 0], [r * 0.5, h, 0]], { seg: 7, round: 0 }), h, x, z), { ...tube('#fbf6e6'), glow: [0, sways] }],
        [bent(smooth(turned([[r * 0.5, h - 0.8, 0], [r * 0.95, h + r * 0.6, 0], [r * 1.55, h + r * 2, 0], [r * 1.7, h + r * 3.6, 0], [r * 1.35, h + r * 5.4, 0], [r * 0.7, h + r * 6.9, 0], [0, h + r * 7.6, 0]], { seg: 9, round: 0 })), h, x, z), soft(red, { glow: [0.55, sways], rough: 0.5, raw: true })],
      ];
    };
    const thicket = (cx, cz, n, spread, tall, y0 = F) => {
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283;
        const d = spread * Math.sqrt(rnd());
        const h = tall * (0.4 + 0.6 * rnd()) * (1 - 0.45 * d / spread);
        const k = 0.28 * d / spread;
        S.lay(worm(h, 0.95 + 0.5 * rnd(), y0), at(cx + d * Math.cos(a), y0, cz + d * Math.sin(a), [0.3 * (rnd() - 0.5) + k * Math.sin(a), 0, 0.3 * (rnd() - 0.5) - k * Math.cos(a)]));
      }
    };
    thicket(-70, -44, 13, 13, 44);
    thicket(-92, -18, 15, 16, 50);
    thicket(-63, 8, 11, 11, 34);
    thicket(-108, 22, 12, 14, 40);
    thicket(-78, 44, 8, 9, 26);
    thicket(vx + 40, vz + 46, 8, 9, 30);

    // ---- the whale: its backbone lies in an arc behind the machine, the ribs stand up from it, the skull lies beside the machine
    const spine = new THREE.CatmullRomCurve3([[106, -68], [104, -112], [68, -150], [10, -164], [-55, -163], [-120, -150]].map(([x, z]) => v3(x, 0, z)), false, 'centripetal');
    const [P, T] = [v3(0, 0, 0), v3(0, 0, 0)];
    for (let i = 0; i < 25; i++) {
      const t = 0.02 + (i / 24) * 0.97;
      spine.getPointAt(t, P);
      spine.getTangentAt(t, T);
      const r = 6.4 * (1 - 0.62 * t) * (0.94 + 0.12 * rnd());
      const here = at(P.x + 2 * (rnd() - 0.5), F - 1.5 - 5 * t + 2 * rnd(), P.z + 2 * (rnd() - 0.5), [0.3 * (rnd() - 0.5) * (1 + 2 * t), Math.atan2(-T.z, T.x) + 0.2 * (rnd() - 0.5), 0.12 * (rnd() - 0.5)]);
      S.lay([
        [turned([[0, -4.4], [r * 0.82, -4.4, 0.6], [r, -3, 0.7], [r * 0.74, 0, 1.6], [r, 3, 0.7], [r * 0.82, 4.4, 0.6], [0, 4.4]], { seg: 10, steps: 2 }).rotateZ(Math.PI / 2), bone],
        [tapered(5, 1.9, 2.6, 1, r * 1.9), bone, at(-0.5, r * 0.55, 0, [0, 0, 0.3])],
        ...[-1, 1].map((s) => [tapered(4.2, 1.8, 2.2, 0.9, r * 1.6), bone, at(0, 0, s * r * 0.6, [s * 1.38, 0, 0])]),
      ], here);
    }
    const reach = [0.66, 0.84, 0.95, 1, 1, 0.96, 0.87, 0.75, 0.61, 0.47];
    reach.forEach((k, i) => {
      const t = 0.045 + i * 0.058;
      spine.getPointAt(t, P);
      spine.getTangentAt(t, T);
      for (const s of [-1, 1]) { // s 1: towards the machine
        const [W, H] = [50 * k * (s > 0 ? 1 : 0.9), 126 * k * (0.95 + 0.1 * rnd())];
        const rake = 0.1 + 0.03 * rnd();
        const whole = (i === 3 && s < 0) || (i === 8 && s > 0) ? 3 : i === 6 && s < 0 ? 4 : 6; // some have broken off
        const line = [[0.04, 0.03, 1.7], [0.55, 0.11, 2.2], [0.96, 0.36, 2.1], [1, 0.64, 1.8], [0.74, 0.88, 1.3], [0.3, 1, 0.7]].slice(0, whole);
        // flat blades, their broad side outwards: drawn in a plane (x outwards, z along the back), then put in their place
        const rib = limb(line.map(([a, b, thick]) => [W * a, H * b, 0, thick * (0.55 + 0.45 * k)]), { seg: 10, per: 2 }).scale(1, 1, 2.1);
        const q = rib.attributes.position;
        for (let j = 0; j < q.count; j++) q.setZ(j, q.getZ(j) * (0.75 + 0.25 * Math.sin(q.getY(j) * 0.06 + i)) + s * rake * q.getY(j) ** 2 / H); // and they lean back
        S.add(rib, long, at(P.x, F - 4, P.z, [0, Math.atan2(s * T.x, s * T.z), 0]));
      }
    });
    S.add(limb([[-26, F + 0.8, -112, 1], [-6, F + 1.2, -118, 1.7], [16, F + 1.4, -112, 2], [30, F + 1, -98, 1.6]], { seg: 8, per: 2 }), long); // one has fallen
    const skull = at(106, F - 4, -64, [-0.05, -0.24, 0.09]);
    S.lay([
      [lumpy(ball(20, 20).scale(1.06, 0.76, 0.96), 1.6, 15, 3), bone, at(0, 12, 5)],
      [ball(8, 14).scale(1.2, 0.9, 1), bone, at(0, 9, -13)],
      [limb([[0, 36, 6, 16], [0, 50, 40, 13], [0, 44, 68, 8.6], [0, 22, 94, 4.6], [0, 3, 110, 1.9]], { seg: 16, per: 2 }).scale(1.3, 0.5, 1), long], // its long beak
      ...[-1, 1].flatMap((s) => [
        [limb([[s * 9.5, 24.5, 6, 2.2], [s * 5.4, 30.4, 32, 2.8], [s * 3.6, 27.2, 62, 2.4], [s * 2.2, 14.6, 90, 1.6], [s * 1, 2.6, 109, 0.9]], { seg: 8, per: 2 }), long], // two ridges along it
        [limb([[s * 20, 3, -2, 3.4], [s * (29 + 4 * s), 3.4, 36, 3.4], [s * (25 + 5 * s), 2.6, 76, 2.8], [s * 9 + 5, 2, 108, 1.8]], { seg: 8, per: 2 }).scale(1, 1.35, 1), long], // the jaw
        [limb([[s * 17, 20, 20, 3.2], [s * 27, 19, 15, 2.6], [s * 29, 14, 4, 2.4], [s * 23, 9, -6, 3]], { seg: 8, per: 2 }), bone], // around the eye
        [ball(6, 12).scale(0.7, 1, 1), soft('#14161a', { relief: 0 }), at(s * 20.5, 11, 7)],
        [ball(3, 10).scale(0.7, 0.5, 2), soft('#101216', { relief: 0 }), at(s * 2.9, 28.4, 20, [-0.2, s * 0.25, 0])], // where it breathed
      ]),
    ], skull);

    // ---- what grows here and glows: sea pens, glass sponges
    const pen = (h, hue, lean) => {
      const glows = soft(dim(hue), { glow: [3.2, 3 + grows(F)], rough: 0.4, bare: true });
      const [x, z] = [h * 0.22 * Math.cos(lean * 2.3), h * 0.22 * Math.sin(lean * 2.3)];
      const n = Math.round(h * 0.55);
      return [
        [bent(turned([[0, -2, 0], [1.3, -2, 0], [1, h * 0.25, 0], [0.7, h * 0.6, 0], [0.3, h, 0], [0, h * 1.02, 0]], { seg: 6, round: 0 }), h, x, z), glows],
        ...Array.from({ length: n }, (_, i) => { // leaves on both sides, the longest in the middle
          const t = (i + 0.5) / n;
          const y = h * (0.24 + 0.74 * t);
          const long1 = h * (0.06 + 0.25 * Math.sin(Math.PI * t ** 0.75));
          return [-1, 1].map((s) => [facets(4, [[0.15, 0], [0.62, long1 * 0.55], [0.5, long1 * 0.85], [0, long1]]).scale(1, 1, 0.5), glows, at(x * (y / h) ** 2, y, z * (y / h) ** 2, [0, lean, 0]).multiply(at(0, 0, 0, [s * 0.25, 0, -s * (1.05 - 0.35 * t)]))]);
        }).flat(),
      ];
    };
    [[-122, 84, 30, MAGENTA], [-104, 100, 22, MAGENTA], [-134, 64, 24, cyan], [-86, 112, 17, cyan], [66, 56, 21, cyan], [84, 74, 28, MAGENTA], [126, 40, 24, cyan], [146, 84, 32, MAGENTA], [-150, 18, 26, MAGENTA], [58, -96, 20, cyan], [150, -22, 27, AMBER], [-60, 94, 17, MAGENTA], [72, 96, 15, MAGENTA]]
      .forEach(([x, z, h, hue], i) => S.lay(pen(h, hue, i * 1.3), at(x, F, z, [0.12 * (rnd() - 0.5), 0, 0.12 * (rnd() - 0.5)])));
    const sponge = (h, r, y0) => [turned([[0, 1.5, 0], [r * 0.4, 0, 0.6], [r * 0.5, h * 0.12, 1], [r * 0.72, h * 0.5, 3], [r, h * 0.94, 1], [r * 1.12, h, 0.3], [r * 0.9, h, 0.2], [r * 0.62, h * 0.5, 3], [0, h * 0.2, 0]], { seg: 12, steps: 2 }), soft(dim(new THREE.Color('#e9fbff').lerp(cyan, 0.45)), { rough: 0.35, glow: [7, 10], bare: true, raw: true })];
    [[134, 4, 26, 4, 0.12], [141, 11, 19, 3.2, -0.2], [126, 13, 14, 2.6, 0.25], [150, -58, 24, 4, 0.15], [-52, 96, 18, 3.2, 0.2]]
      .forEach(([x, z, h, r, lean]) => S.lay([sponge(h, r, F)], at(x, F - 1, z, [lean, 0, 0.6 * lean])));

    // ---- stones, and what lies on them
    const stones = [[64, 100, 34, 20, 27], [150, 52, 46, 30, 38], [-156, 70, 52, 36, 44], [-150, -4, 30, 20, 26], [142, -110, 56, 44, 50], [-60, 128, 22, 13, 18], [96, 128, 28, 16, 22], [-176, -40, 44, 50, 40], [176, -2, 40, 38, 44], [22, -112, 18, 10, 15], [-168, 130, 60, 40, 50], [170, 140, 54, 34, 46], [-20, 176, 40, 18, 30], [112, -18, 16, 9, 13]];
    const tops = stones.map(([x, z, w, h, d], i) => {
      const g = rock(w, h, d, 60 + i, { detail: w > 40 ? 3 : 2 });
      const top = topOf(g);
      S.add(g, basalt, at(x, F + h * 0.22, z, [0, i * 1.7, 0]));
      return F + h * 0.22 + top;
    });
    for (let i = 0; i < 16; i++) { // small ones, scattered
      const a = i * 2.4 + rnd();
      const d = 70 + 95 * rnd();
      const g = 4 + 7 * rnd();
      const [x, z] = [d * Math.cos(a) * 1.05, 10 + d * Math.sin(a)];
      if (Math.abs(x) < 50 && z < 75) continue;
      S.add(rock(g * 1.4, g, g * 1.2, 90 + i, { detail: 1 }), basalt, at(x, F + g * 0.2, z, [0, a, 0]));
    }
    // a brittle star on the stone beside the player
    const arm = (a, i) => { const [c, s] = [Math.cos(a), Math.sin(a)]; const w = i % 2 ? 1 : -1; return limb([[2 * c, 0.7, 2 * s, 0.62], [6 * c - 1.2 * w * s, 0.55, 6 * s + 1.2 * w * c, 0.5], [10.5 * c + 1.6 * w * s, 0.45, 10.5 * s - 1.6 * w * c, 0.36], [14.5 * c - 0.8 * w * s, 0.3, 14.5 * s + 0.8 * w * c, 0.16]], { seg: 5, per: 1 }); };
    const star = soft('#e8683c', { rough: 0.5 });
    loose({ at: [64, tops[0] - 1.6, 100], turn: [0.1, 0.4, -0.06], r: 9, high: 0.7, pieces: [[turned([[0, 0], [2.3, 0, 0.4], [2.5, 0.8, 0.5], [0, 1.4]], { seg: 10 }), star], ...[0, 1, 2, 3, 4].map((i) => [arm(i * 1.2566 + 0.3, i), star])] });
    // a sea urchin at the end of its track
    const end = [TRACK.x + trackAt(TRACK.to) * Math.cos(TRACK.to), TRACK.z - trackAt(TRACK.to) * Math.sin(TRACK.to)];
    const spines = Array.from({ length: 30 }, (_, i) => { const y = 1 - (i + 0.5) / 34; const a = i * 2.4; const r = Math.sqrt(1 - y * y); return [facets(3, [[0.3, 0], [0.01, 4.6 + (i % 3)]]), soft('#2a1830', { rough: 0.4 }), at(3 * r * Math.cos(a), 3.2 + 3 * y, 3 * r * Math.sin(a), [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)])]; });
    loose({ at: [end[0], F, end[1]], r: 6, high: 3.2, pieces: [[ball(3.3, 14).scale(1, 0.82, 1), soft('#3a1f40', { rough: 0.5 }), at(0, 3, 0)], ...spines] });
    // shells, a bottle that somebody threw overboard, a rib that broke off
    const whelk = () => turned([[0, 0, 0], [1.1, 0.7, 0.4], [2.9, 2.6, 0.8], [3.5, 4.6, 1.2], [2.5, 6.1, 0.3], [2.9, 6.8, 0.6], [1.9, 8.4, 0.3], [2.1, 8.9, 0.5], [1.2, 10.2, 0.3], [1.3, 10.6, 0.4], [0, 12.2, 0]], { seg: 14, steps: 2 }).rotateZ(Math.PI / 2).translate(6, 3.3, 0);
    loose({ at: [-66, F - 0.3, 70], turn: [0, 0.8, 0.12], r: 6, high: 3.3, pieces: [[whelk(), tube('#f0d6c0')]] });
    loose({ at: [88, F - 0.3, 22], turn: [0, -2.1, -0.1], r: 6, high: 3.3, pieces: [[whelk(), tube('#e8e0d0')]] });
    loose({ at: [-44, F - 0.4, 112], turn: [0, 0.5, 0], r: 7, high: 3.1, pieces: [[turned([[0, 0, 0], [2.6, 0, 0.8], [3.1, 1.2, 1], [3.1, 11, 1], [1.2, 15, 1.5], [1.2, 19, 0.2], [1.6, 19.4, 0.3], [1.6, 20.4, 0.3], [0.8, 20.4, 0]], { seg: 16, steps: 2 }).rotateZ(Math.PI / 2).translate(10, 3.1, 0), soft('#16301c', { rough: 0.12, relief: 0.1 })]] });
    loose({ at: [46, F, -108], turn: [0, 0.9, 0], r: 9, high: 1.6, pieces: [[limb([[-9, 1.8, 2, 1.5], [-2, 1.7, -0.5, 1.8], [6, 1.6, 0, 1.5], [11, 1.4, 2.4, 0.9]], { seg: 6, per: 1 }), bone]] });

    // ---- an anchor that a ship has lost, and what is left of its chain
    const anchor = at(-116, F, 112, [0, 0.5, 0.05]);
    S.lay([
      [turned([[0, -36], [2.6, -36, 0.5], [2.1, 34, 0.4], [0, 34]], { seg: 8 }).rotateZ(Math.PI / 2), iron, at(0, 4, 0)],
      [rod([v3(-24, 30, 0), v3(-33, 17, 0), v3(-36.5, 4, 0), v3(-33, -9, 0)], 2.5, { seg: 8, smooth: true, per: 0.25 }), iron],
      [blade([[-31, 24], [-19, 34], [-23, 41], [-37, 30]], 1.6, 0.5), iron],
      [rod([v3(32, 4.5, -30), v3(32, 4.5, 30)], 2, { seg: 8 }), iron], ...[-30, 30].map((z) => [ball(3.1, 10), iron, at(32, 4.5, z)]),
      [ring(6, 1.25, 6, 16), iron, at(41, 2.2, 0)],
    ], anchor);
    const chain = new THREE.CatmullRomCurve3([[46, 1.3, 2], [66, 1.2, 14], [88, 1.2, 8], [104, 1.1, -12], [128, 1, -16], [150, 0.4, -4]].map((p) => v3(...p).applyMatrix4(anchor)), false, 'centripetal');
    const links = Math.floor(chain.getLength() / 5.1);
    for (let i = 0; i < links; i++) {
      chain.getPointAt((i + 0.5) / links, P);
      chain.getTangentAt((i + 0.5) / links, T);
      S.add(ring(2.3, 0.72, 5, 10).scale(1, 1, 1.5), iron, at(P.x, P.y - 2.6 * (i / links) ** 3, P.z, [0, Math.atan2(T.x, T.z), i % 2 ? 1.2 : 0.1]));
    }

    // ---- a diver's helmet that hangs in the water on what is left of its hose, with something in it that glows
    const copper = { skin: 'brass', color: '#ffd9b8' };
    const port = (r) => [
      [turned([[r, 0], [r + 1.5, 0, 0.4], [r + 1.5, 1.7, 0.4], [r, 1.7, 0.3], [r, 0]], { seg: 18, steps: 2 }).rotateX(Math.PI / 2), { skin: 'brass' }],
      [disc(r + 0.1, 0.5, 0.1).rotateX(Math.PI / 2), soft('#0d2a30', { rough: 0.1, relief: 0, glow: [0.6, 8], color: cyan })],
    ];
    hang({
      at: [128, size.top - 4, 84], cord: 240, high: 38, r: 16,
      pieces: [
        [ring(2.3, 0.6, 6, 12).rotateX(Math.PI / 2), { skin: 'brass' }, at(0, -2.4, 0)],
        [ball(11.5, 28), copper, at(0, -15.5, 0)],
        ...port(4.3).map(([g, paint]) => [g, paint, at(0, -14.5, 10.4)]),
        ...[-1, 1].flatMap((s) => port(3).map(([g, paint]) => [g, paint, at(s * 10.3, -14.5, 1.5, [0, s * 1.45, 0])])),
        [turned([[0, -36.5], [17.5, -36.5, 0.5], [19, -36, 0.6], [18, -33, 2], [13, -28.5, 1.5], [10.9, -27, 0.6], [10.9, -24.5, 0.5], [0, -24.5]], { seg: 28 }), copper],
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [ball(0.95, 8), { skin: 'brass' }, at(16 * Math.cos(i * 0.7854 + 0.39), -31, 16 * Math.sin(i * 0.7854 + 0.39))]),
        [turned([[0, 0], [2.4, 0, 0.4], [2.4, 2.6, 0.6], [1.2, 3.4, 0.4], [0, 3.6]], { seg: 12, steps: 2 }).rotateX(-Math.PI / 2), { skin: 'brass' }, at(5, -12, -10.4, [0, -0.45, 0])],
      ],
    });

    // ---- animals that are a chain of bells on a thread: they hang in the dark and light what is near
    const chainOf = (high, hues) => [
      [rod([v3(0, 0, 0), v3(1, -high * 0.5, 0.6), v3(-0.6, -high, 0)], 0.3, { seg: 4, smooth: true, per: 0.12 }), soft(dim('#9adfe0'), { glow: [2.5, 8] })],
      ...Array.from({ length: 9 }, (_, i) => [ball(1.2 + 1.3 * Math.sin((Math.PI * (i + 0.5)) / 9), 10).scale(1, 1.3, 1), soft(dim(hues[i % hues.length]), { glow: [14, 8], rough: 0.3 }), at((i % 2 ? 1 : -1) * 1.5, -3 - (i * (high - 8)) / 9, 1.3 * Math.sin(i * 2.1))]),
      ...[0, 1, 2].map((i) => [rod([v3(0, -high + 6 + i * 9, 0), v3(3 - 3 * i, -high - 6 + i * 6, 2 - i)], 0.16, { seg: 3 }), soft(dim(hues[0]), { glow: [8, 8] })]),
    ];
    const right = hang({ at: [156, size.top - 4, 14], cord: 150, high: 70, r: 6, pieces: chainOf(70, [cyan, cyan, MAGENTA]) });
    lamp({ on: right, low: 34, k: 0.75, size: 16, color: new THREE.Color(cyan).lerp(new THREE.Color('#f4f4ff'), 0.8) });
    const left = hang({ at: [-126, size.top - 4, 116], cord: 184, high: 56, r: 6, pieces: chainOf(56, [MAGENTA, MAGENTA, cyan]) });
    lamp({ on: left, low: 28, k: 1, size: 16, color: '#b4b0ff' });
    lamp({ at: [0, -999, 0], k: 0, size: 9, color: AMBER, own: true }); // LURE
    onMachine({ color: '#ffa468', k: 1.05, flicker: 0.04 }, { color: '#86f4ea', k: 1.2 }); // the vents, and what lives

    // ---- two jellyfish, far from the table
    [[-158, 74, -22, MAGENTA], [162, 104, 50, cyan]].forEach(([x, y, z, hue], i) => {
      const own = { glow: [10, 5 + i * 0.37], rough: 0.6 };
      const arm = (k) => soft(dim(hue), { glow: [k, 5 + i * 0.37] });
      move([
        [smooth(turned([[0, 2.5, 0], [5, 1.6, 0], [8.3, -4, 0], [9.1, -5.3, 0], [9.7, -4.7, 0], [9.5, -2.4, 0], [8.8, 0.2, 0], [7.5, 2.6, 0], [5.6, 4.5, 0], [3, 5.8, 0], [0, 6.3, 0]], { seg: 32, round: 0 })), soft(dim(hue), own)],
        ...[0, 1, 2, 3, 4, 5, 6].map((j) => { const a = j * 0.8976; const l = 22 + 14 * ((j * 7) % 5) / 4; return [rod([v3(7.6 * Math.cos(a), -4.6, 7.6 * Math.sin(a)), v3(8.4 * Math.cos(a), -5 - l * 0.5, 8.4 * Math.sin(a)), v3(7 * Math.cos(a), -5 - l, 7 * Math.sin(a))], 0.24, { seg: 3 }), arm(4)]; }),
        ...[0, 1, 2].map((j) => [rod([v3(1.6 * Math.cos(j * 2.1), -1, 1.6 * Math.sin(j * 2.1)), v3(2.4 * Math.cos(j * 2.1 + 1), -10, 2.4 * Math.sin(j * 2.1 + 1)), v3(1.2 * Math.cos(j * 2.1 + 2), -19, 1.2 * Math.sin(j * 2.1 + 2))], 0.8, { seg: 4 }), arm(4.6)]),
      ], (w, q, t) => {
        w.set(x + 14 * Math.sin(t * 0.07 + i * 2), y + 10 * Math.sin(t * 0.19 + i) + 1.3 * Math.sin(t * 1.4 + i * 0.37 * 40 - 1.2), z + 12 * Math.cos(t * 0.09 + i), 1);
        q.set(0.09 * Math.sin(t * 0.13 + i), 0, 0.09 * Math.cos(t * 0.11 + i * 2), 1).normalize();
      });
    });

    // ---- once in a while something large passes behind everything, with one lamp on a stalk; in the dark it comes sooner
    const hide = { skin: 'flesh', color: '#14181d', rough: 0.55, relief: 0.4, glow: [0, 9] };
    const fish = [
      [limb([[-36, 2, 0, 2.2], [-25, 2, 0, 6.5], [-8, 1, 0, 15.5], [10, 0, 0, 19], [24, -1, 0, 16], [33, -2, 0, 9]], { seg: 12, per: 2 }).scale(1, 1.14, 0.72), hide],
      [limb([[13, -12, 0, 7], [27, -13.5, 0, 6.4], [39, -8, 0, 3.6]], { seg: 8, per: 2 }).scale(1, 0.7, 0.9), hide],
      ...Array.from({ length: 10 }, (_, i) => [facets(4, [[0.55, 0], [0.01, 3.6 + (i % 3)]]), { ...hide, color: '#8a8f86' }, at(22 + (i >> 1) * 3.7, -7.6 + (i >> 1) * 0.5, (i % 2 ? 1 : -1) * (4.4 - (i >> 1) * 0.5), [(i % 2 ? -1 : 1) * 0.2, 0, 0.12])]),
      [blade([[-33, 0], [-55, 15], [-49, 0], [-55, -15]], 0.9), hide],
      [blade([[-16, 15], [-6, 27], [8, 18]], 0.9), hide],
      ...[-1, 1].map((s) => [blade([[0, 0], [-17, 6], [-15, -6]], 0.8), hide, at(2, -3, s * 12.5, [0, -s * 0.6, 0])]),
      [rod([v3(15, 18, 0), v3(21, 31, 0), v3(35, 35, 0), v3(45, 27, 0)], 0.7, { seg: 5, smooth: true, per: 0.3 }), hide],
      ...[-1, 1].map((s) => [ball(1.5, 8), soft('#cfe8e0', { glow: [0.3, 6], rough: 0.2 }), at(25, 6, s * 9.3)]),
      [ball(2.7, 12), soft(AMBER, { glow: [3.4, 6] }), at(46, 24.5, 0)],
    ];
    const lure = v3(46, 24.5, 0);
    const swim = { gone: -1, rest: 26 };
    const soft1 = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
    move(fish, (w, q, t, dt, room) => {
      const l = room.lamps[LURE];
      if (swim.gone < 0) {
        swim.rest -= dt * (room.now.level < 0.35 ? 7 : 1);
        if (swim.rest > 0) { w.set(0, F - 200, 0, 0); q.set(0, 0, 0, 1); l.k = 0; return; }
        swim.gone = 0;
      }
      const u = (swim.gone += dt / 19);
      if (u >= 1) { Object.assign(swim, { gone: -1, rest: 48 + 30 * Math.abs(Math.sin(t)) }); return; }
      const y = (v) => 20 + 56 * soft1((v - 0.1) / 0.5) - 18 * soft1((v - 0.7) / 0.3);
      const slope = Math.atan2(y(u + 0.01) - y(u - 0.01), 10.4) + 0.05 * Math.sin(t * 0.6);
      w.set(-260 + 520 * u, y(u) + 2 * Math.sin(t * 0.9), -176 + 7 * Math.sin(u * 6.28), 1);
      q.set(0, 0, Math.sin(slope / 2), Math.cos(slope / 2));
      l.at.copy(lure).applyQuaternion(q);
      l.at.set(l.at.x + w.x, l.at.y + w.y, l.at.z + w.z);
      l.k = 0.75 * soft1(u / 0.1) * soft1((1 - u) / 0.1);
    });

    // ---- sand that lifts when the ground shakes, and sinks again slowly
    [[-66, 34], [66, 40], [-74, -58], [70, -30], [-60, 104], [62, 112]].forEach(([x, z], i) => {
      const grains = Array.from({ length: 120 }, (_, j) => {
        const a = j * 2.4 + i;
        const d = 32 * Math.sqrt(rnd());
        const s = 0.25 + 0.6 * rnd() ** 2;
        return [facets(3, [[0, -s], [s, 0], [0, s]]), { skin: 'sand', color: '#fff4dc', glow: 0.05 }, at(d * Math.cos(a), 46 * rnd() ** 1.8, d * Math.sin(a), [rnd() * 3, rnd() * 3, 0])];
      });
      let up = 0;
      let turn = i;
      move(grains, (w, q, t, dt, room) => {
        const lifts = (room.shaking || 0) > 0.05 || room.gravity.y > -120;
        up = Math.max(0, Math.min(1, up + dt * (lifts ? 2.4 * Math.max(room.shaking || 0, 0.6) : -0.22)));
        turn += dt * 0.5 * up;
        w.set(x, F - 48 + 49.5 * up * (2 - up) + (room.gravity.y > -120 ? 60 * up : 0), z, up > 0 ? 1 : 0);
        q.set(0, Math.sin(turn / 2), 0, Math.cos(turn / 2));
      });
    });
  },
  /** On the bar: a starfish, and the shell of a snail. */
  bar: (view) => {
    const { plate, turned } = fine;
    const skin = view.mat({ color: '#d8552c', roughness: 0.55 }, {}, 'plastic');
    const nacre = view.mat({ color: '#efe2cc', roughness: 0.25, metalness: 0.15 }, {}, 'plastic');
    const five = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * Math.PI; const r = i % 2 ? 0.52 : 1.6; return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)); }));
    return [
      { x: -21, r: 1.7, high: 0.21, turn: [0, 0.3, 0], pieces: [[plate(five, 0.42, { round: 0.2, steps: 3 }).translate(0, -0.21, 0), skin], [turned([[0, 0.1], [0.55, 0.12, 0.2], [0.3, 0.3, 0.2], [0, 0.34]], { seg: 20 }), skin]] },
      { x: 21, r: 1.3, high: 0.8, turn: [0, 0.6, 0], pieces: [[turned([[0, 0, 0], [0.28, 0.16, 0.1], [0.7, 0.62, 0.2], [0.84, 1.1, 0.3], [0.6, 1.46, 0.08], [0.7, 1.62, 0.15], [0.45, 2, 0.08], [0.5, 2.12, 0.12], [0.28, 2.42, 0.08], [0.31, 2.52, 0.1], [0, 2.9, 0]], { seg: 28 }).rotateZ(Math.PI / 2).translate(1.45, 0.02, 0), nacre]] },
    ];
  },
};
