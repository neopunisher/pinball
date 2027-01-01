// A sundial garden: a walled court of sandstone plaster, open to the sky, built for telling the time. A row of arches on the
// left looks out over orchards and hills, lattices fill those on the right, the floor of terracotta and turquoise tile is laid
// as a great dial around the machine, a sundial hangs in a gable of the back wall, a globe of rings stands on a plinth, water
// plays in a basin with two fish, citrus trees grow in pots.
//
// The court lives through a whole day. The game's 'room' events do not only tint it: they say what hour it is, and the sun goes
// there (see hourFor): the light through the arches, the shadows, the colour of the sky, the stars and the lanterns follow.
//     warm or no colour, bright      day: the brighter, the higher the sun (level 1 a morning, 1.45 and more high noon)
//     red                            the sun on the horizon: dawn behind the arches or dusk behind the lattices, whichever is nearer
//     blue                           night: the moon, stars, lanterns, and the turquoise of the dial glows
//     dim without a colour of those (or green, violet ... below level 0.85)     an eclipse: a black sun with a ring of light, and rings of light on the floor
// For that the day (see `day` in build) sets, in every picture, what a room otherwise keeps for good: where the sun stands and
// the picture of its shadows (Shell.caster), the tones of the light from all around and of the sun (Room.tones), the colour of
// its own lamps (Room.lamps), and the three colours `accent`, `hot` and `hottest` that a room's GLSL may use as it likes.
import * as THREE from 'three';
import { rock, solid } from '../detail.js';
import { GROUND } from './shell.js';
import { SURFACES, at, ball, box, ceiling, dice, disc, fine, limb, outline, plate, ring, rod, turned, v3, wall } from './props.js';

const size = { x: 165, back: -150, front: 230, top: 230 };
const F = GROUND;
const WALL = 118; // how high the walls are
const DEEP = 16; // how thick the wall with the arches is
const IN = -size.x + DEEP; // its face
const ARCH = { z: [-102.5, -7.5, 87.5, 182.5], half: 31, sill: F + 38, spring: 62 };
const OUT = size.x - 8; // the face of the wall on the right, and the openings in it
const SCREEN = { half: 28, sill: F + 50, spring: 56 };
const BASIN = [93, -20];
const LIGHTS = [[-63, -76], [57, -80], [-67, 52], [66, 62]]; // small lights of clay on the floor
const GLOBE = [-100, -6]; // the globe of rings
const DIAL = [0, 99]; // the sundial on the back wall
const TILT = 1.082; // radians: how high the sun stands at noon
const MORNING = 0.145; // of a day: where the sun is on an ordinary day
const MOON = v3(0.25, 0.40, -0.88).normalize(); // where the moon stands, and the black sun of an eclipse: over the back wall
const POND = v3(0.38, 0.79, -0.476).normalize(); // where the water shows it: so that the player sees it in the basin
const MOONLIGHT = v3(0.30, 0.84, -0.45).normalize(); // its light comes from higher up, or the walls would keep all of it

const list = (a) => a.map((x) => x.toFixed(3)).join(', ');
const TAU = 2 * Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

const floor = {
  tones: ['#8a3a1e', '#c2562e', '#2fb6b0', '#e8b23a'],
  glsl: `
  float lozenge(vec2 q, vec2 half1) { return 1.0 - abs(q.x) / half1.x - abs(q.y) / half1.y; }
  void make(vec2 p, out Stuff s) {
    vec2 many = vec2(900.0);
    float r = length(p);
    float a = atan(p.y, p.x);
    float fine = rough5(p / 2.5 + 50.0, many);
    float cloudy = rough5(p / 45.0 + 20.0, many);
    float joint = 9.0; // cm to the nearest joint
    float id = 0.5; // a random number of the tile
    float glaze = 0.0; // 1 turquoise, 2 cream, 3 gold
    const float R0 = 58.0;
    const float R1 = 152.0;
    const float W = 11.75;
    const float h15 = 0.2617994;
    if (r < R0) {
      // the sun in the middle of the dial: twelve rays, each of two halves
      float h = 0.2617994;
      float k = floor(a / (2.0 * h) + 0.5);
      float b = a - k * 2.0 * h;
      float e = ((56.0 - r) / 28.0 - abs(b) / h) * h * r;
      joint = min(abs(e), abs(b) * r + step(e, 0.0) * 9.0);
      if (r < 28.0) { glaze = 1.0; joint = min(28.0 - r, abs(mod(r, 7.0) - 3.5)); id = h1(floor(r / 7.0)); }
      else if (e > 0.0) { glaze = 3.0; id = b > 0.0 ? 0.85 : 0.25; }
      else { id = h1(k + 3.0 + step(0.0, b)); joint = min(joint, min(r - 28.0, R0 - r)); }
    } else if (r < R1) {
      // rings of tiles around it. The joints of every second ring lie on the lines of the hours
      float k = floor((r - R0) / W);
      float rr = r - R0 - k * W;
      float n = 24.0 * floor(6.2832 * (R0 + (k + 0.5) * W) / 12.0 / 24.0 + 0.5);
      float u = a / 6.2832 * n + 0.5 * mod(k, 2.0);
      float fu = fract(u);
      joint = min(min(rr, W - rr), min(fu, 1.0 - fu) * 6.2832 * r / n);
      id = h2(vec2(mod(floor(u), n), k) + 7.0);
      float j = floor(a / h15 + 0.5);
      vec2 q = vec2((a - j * h15) * r, r - 134.0);
      bool whole = mod(j, 2.0) < 0.5;
      if (abs(q.y) < 9.0) {
        // the ring of the numerals: a mark for every hour, a dot for the half, a star at each quarter of the day
        glaze = 1.0;
        id = h1(j + 40.0);
        joint = min(9.0 - abs(q.y), h15 * r * 0.5 - abs(q.x));
        float mark = mod(j, 6.0) < 0.5 ? max(lozenge(q, vec2(2.6, 7.6)), lozenge(q, vec2(7.6, 2.6))) : whole ? lozenge(q, vec2(2.9, 5.6)) : (1.6 - length(q)) / 1.6;
        if (abs(abs(q.y) - 7.4) < 0.55) { glaze = 2.0; joint = 9.0; }
        if (mark > 0.0) { glaze = mod(j, 6.0) < 0.5 ? 3.0 : 2.0; joint = mark * 3.0; }
      } else if (abs(q.x) < (whole ? 1.7 : 0.9) && r > (whole ? R0 : R0 + 2.0 * W) + 1.2 && r < R1 - 1.5) {
        glaze = whole ? 1.0 : 2.0; // the lines of the hours, strips of glazed tile that run out from under the machine
        id = h1(j + 9.0 + floor(r / 14.0));
        joint = min((whole ? 1.7 : 0.9) - abs(q.x), abs(mod(r, 14.0) - 7.0));
      }
      if (r < R0 + 1.6 || r > R1 - 2.6) { glaze = 1.0; joint = min(min(abs(r - R0 - 1.6), abs(r - R1 + 2.6)), 2.0 * abs(fract(u * 0.5) - 0.5) * 9.0); }
    } else {
      // outside the dial: eight-sided tiles laid on the slant, a small glazed one between every four
      vec2 g = spin(p, 0.7854) / 21.0 + 400.0;
      vec2 f = fract(g);
      vec2 cd = min(f, 1.0 - f) * 21.0;
      float small = (cd.x + cd.y - 5.4) * 0.7071;
      if (small < 0.0) { glaze = 1.0; joint = -small; id = h2(floor(g + 0.5) + 3.0); }
      else { joint = min(min(cd.x, cd.y), small); id = h2(floor(g)); }
      joint = min(joint, r - R1);
    }
    float up = smoothstep(0.12, 0.7, joint);
    vec3 clay = mix(tones[0], tones[1], clamp(0.15 + 0.75 * id + 0.5 * (fine - 0.5), 0.0, 1.0));
    clay = mix(clay, vec3(0.50, 0.38, 0.29), 0.45 * smoothstep(0.45, 0.8, cloudy)); // dust, and lime that the water has left
    vec3 tile = glaze < 0.5 ? clay : glaze < 1.5 ? tones[2] * (0.6 + 0.6 * id) : glaze < 2.5 ? vec3(0.80, 0.72, 0.55) : tones[3] * (0.55 + 0.6 * id);
    float moss = smoothstep(0.52, 0.72, rough5(p / 30.0 + 70.0, many)) * smoothstep(110.0, 190.0, r);
    vec3 grout = mix(vec3(0.30, 0.26, 0.21) * (0.7 + 0.6 * fine), vec3(0.09, 0.14, 0.05), moss);
    s.col = mix(grout, tile, up);
    s.high = 0.34 * up + 0.14 * (id - 0.5) * up + 0.06 * fine * (glaze < 0.5 ? 1.0 : 0.2) + (glaze > 0.5 ? 0.05 * smoothstep(0.2, 1.6, joint) : 0.0);
    s.rough = glaze > 0.5 ? mix(0.9, 0.13 + 0.12 * fine, up) : mix(0.95, 0.55 + 0.35 * fine + 0.15 * smoothstep(0.45, 0.8, cloudy), up);
    s.metal = 0.0;
  }`,
  paint: { relief: 1 },
};

const glsl = {
  help: `
  vec2 spin2(vec2 p, float a) { float c = cos(a); float s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  const vec3 MOON = vec3(${list(MOON.toArray())});
  const vec3 POND = vec3(${list(POND.toArray())});
  /**
   * The sky, the way d. accent is its colour overhead and hot the one along the horizon; hottest says how much of a night it
   * is, how much of an eclipse, and how bright the lanterns burn. The sun stands where the light comes from.
   */
  vec3 sky(vec3 d, vec3 moonAt, float R) { // R: how big the moon is
    float night = hottest.x;
    float dark = hottest.y;
    vec3 sun = -sunTo;
    float daily = (1.0 - night) * (1.0 - dark);
    float e = d.y;
    float up = max(e, 0.0);
    vec2 flat2 = normalize(d.xz + vec2(0.00001));
    float toSun = 0.5 + 0.5 * dot(flat2, normalize(sun.xz + vec2(0.00001)));
    float lowSun = daily * smoothstep(0.55, 0.12, sun.y);
    vec3 rim = hot * mix(1.0, 0.3 + 1.1 * toSun * toSun * toSun, lowSun); // at dawn the side of the sun burns
    vec3 col = mix(accent, rim, pow(1.0 - up, 4.0 + 8.0 * dark)); // in an eclipse it is evening all around, but only low down
    vec2 c = d.xz / (up + 0.3);
    float cloud = smoothstep(0.46, 0.78, waves(c * vec2(1.1, 2.6) + vec2(time * 0.008, 1.7))) * smoothstep(0.03, 0.25, e);
    float sd = max(dot(d, sun), 0.0);
    vec3 fire = sunHue / (max(max(sunHue.r, sunHue.g), sunHue.b) + 0.001);
    col = mix(col, rim * 1.1 + accent * 0.25 + fire * daily * 0.34, cloud * (0.7 - 0.5 * max(night, dark)));
    col += fire * daily * (smoothstep(0.99935, 0.9996, sd) * 9.0 + 0.55 * pow(sd, 90.0) + 0.14 * pow(sd, 8.0));
    float starry = max(night, 0.35 * dark);
    if (starry > 0.01 && e > 0.0) {
      vec2 q = d.xz / (e + 0.4) * 30.0;
      float s = 0.0;
      for (int k = 0; k < 2; k++) { // a few bright ones, and many faint ones between them
        vec2 i = floor(q);
        float one = n1(i + 2.0);
        float l = length(fract(q) - 0.2 - 0.6 * vec2(n1(i), n1(i + 9.0)));
        s += smoothstep(0.05 + 0.07 * one, 0.0, l) * one * one * one * (0.75 + 0.25 * sin(time * 2.0 + 30.0 * n1(i))) * (k == 0 ? 3.2 : 1.1);
        q = q * 2.3 + 17.0;
      }
      float river = smoothstep(0.35, 0.8, waves(d.xz / (e + 0.4) * 2.4 + 4.0));
      col += (vec3(0.9, 0.95, 1.0) * s + vec3(0.016, 0.024, 0.05) * river) * starry * smoothstep(0.0, 0.12, e);
    }
    float md = dot(d, moonAt);
    if (md > 0.6 && night + dark > 0.01) {
      vec3 ax = normalize(cross(moonAt, vec3(0.0, 1.0, 0.0)));
      vec2 m = vec2(dot(d, ax), dot(d, cross(ax, moonAt))) / R;
      float far1 = length(m);
      float in1 = smoothstep(1.03, 0.97, far1);
      // the moon: its seas, and a halo in the air
      float lit = night * (1.0 - dark);
      vec3 face = vec3(1.3, 1.25, 1.1) * (0.5 + 0.55 * waves(m * 1.6 + 3.0)) * (0.5 + 0.5 * sqrt(max(0.0, 1.0 - far1 * far1)));
      col = mix(col, face, in1 * lit) + vec3(0.10, 0.13, 0.20) * exp(-max(far1 - 1.0, 0.0) * 0.5) * lit * (1.0 - in1);
      // the black sun: a ring of light, the streamers of its crown, and one bead where the sun is about to come back
      float off = max(far1 - 1.0, 0.0);
      vec2 w = m / max(far1, 0.001);
      float rays = 0.35 + 0.65 * waves(w * 1.9 + 5.0) + 0.35 * waves(w * 6.0 + 9.0);
      vec3 crown = vec3(1.0, 0.94, 0.84) * (2.6 * exp(-off * 11.0) + 0.6 * rays * exp(-off * 1.5)) + vec3(1.0, 0.8, 0.5) * 5.0 * exp(-dot(m - vec2(0.72, 0.7), m - vec2(0.72, 0.7)) * 90.0);
      col = mix(col, vec3(0.0), in1 * dark) + crown * dark * (1.0 - 0.96 * in1);
    }
    if (e < 0.13) {
      // the land beyond, below the horizon: ridges, one behind the other
      for (int k = 0; k < 3; k++) {
        float f = float(k);
        float ridge = 0.04 - 0.055 * f + (0.09 + 0.03 * f) * (waves(flat2 * (2.6 + 2.2 * f) + 11.0 * f + 3.0) - 0.5);
        vec3 tone = mix(rim * 0.6, (accent * 0.5 + rim * 0.45) * mix(vec3(0.34, 0.40, 0.30), vec3(0.15, 0.21, 0.09), f * 0.5), 0.4 + 0.3 * f);
        col = mix(col, tone, smoothstep(0.004, -0.004, e - ridge));
      }
      if (e < -0.06) { // and close by an orchard, in rows
        vec2 o = d.xz / -e * 5.5;
        vec2 i = floor(o);
        vec2 c1 = fract(o) - 0.5 + 0.34 * (vec2(n1(i), n1(i + 3.0)) - 0.5);
        float ragged = 0.20 * (waves(o * 7.0) - 0.5);
        float there = step(0.15, n1(i + 12.0));
        float crown = smoothstep(0.36, 0.31, length(c1) + ragged) * there;
        vec2 lit1 = normalize(sun.xz + vec2(0.00001)) * 0.16;
        float shade1 = smoothstep(0.42, 0.26, length(c1 + lit1) + ragged) * there; // its shadow beside it
        float top1 = smoothstep(0.42, 0.05, length(c1 - lit1) + ragged);
        vec3 tone = accent * 0.3 + rim * 0.3 + fire * daily * 0.55;
        vec3 land = tone * mix(vec3(0.46, 0.37, 0.17) * (0.65 + 0.7 * waves(o * 2.3)) * (1.0 - 0.6 * shade1), vec3(0.17, 0.25, 0.07) * (0.35 + 1.1 * top1) * (0.7 + 0.6 * waves(o * 11.0)), crown);
        col = mix(col, land, smoothstep(0.06, 0.2, -e));
      }
      vec2 g = vec2(atan(d.x, d.z) * 70.0, e * 110.0); // the lamps of a town
      col += vec3(1.0, 0.62, 0.26) * step(0.94, n1(floor(g))) * smoothstep(0.3, 0.0, length(fract(g) - 0.5)) * step(e, -0.03) * step(-0.3, e) * max(night, 0.5 * dark) * 0.9;
    }
    return col;
  }`,
  bend: `
  void bend(inout vec3 p, inout vec3 n, vec2 glow) {
    if (glow.y > 8.5) p.xz += (0.16 * sin(time * 9.0 + p.y * 1.3) + 0.1 * sin(time * 13.0 + p.y * 0.7)) * smoothstep(${(F + 36).toFixed(1)}, ${(F + 52).toFixed(1)}, p.y); // the jet of the fountain is never still
  }`,
  shining: `vec3 shining(vec2 glow, vec3 hue, vec3 p, vec2 uv, float facing, float groove) {
    if (glow.y < 0.5) return hue * glow.x * level;
    if (glow.y < 1.5) return hue * glow.x * (0.5 + 0.7 * facing) * mix(0.08, 1.0, hottest.z) * (0.94 + 0.06 * sin(time * 7.0 + p.x + p.z)); // a flame behind glass, lit when it gets dark
    if (glow.y < 2.5) return sky(normalize(p - from), MOON, 0.055) * glow.x;
    // water: the sky in it, rings that run outwards from the jet, and at night a light of its own
    vec3 view = normalize(p - from);
    vec2 o = p.xz - vec2(${list(BASIN)});
    float far1 = length(o);
    float ripple = sin(far1 * 1.5 - time * 2.6) * exp(-far1 * 0.05) + 0.5 * sin(far1 * 3.1 - time * 4.1 + 1.0) * exp(-far1 * 0.09);
    vec3 n = normalize(vN + vec3(o.x, 0.0, o.y) / max(far1, 0.5) * 0.07 * ripple * step(glow.y, 3.5));
    vec3 r = reflect(view, n);
    r.y = abs(r.y);
    float fresnel = 0.07 + 0.93 * pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 4.0);
    vec3 own = hue * (above * 1.6 + hottest.z * vec3(0.03, 0.42, 0.38) * (0.6 + 0.6 * waves(p.xz * 0.3 + time * 0.25)));
    vec3 seen = sky(r, MOON, 0.055) * fresnel;
    vec3 r2 = reflect(view, normalize(vN + vec3(o.x, 0.0, o.y) / max(far1, 0.5) * 0.009 * ripple)); // the moon in the basin: it only trembles a little
    float disc1 = smoothstep(0.9955, 0.9990, dot(r2, POND)) * max(hottest.x, hottest.y) * step(glow.y, 3.5);
    if (disc1 > 0.0) seen = mix(seen, sky(r2, POND, 0.028) * 0.42, disc1);
    return (seen + own) * glow.x;
  }`,
  // when it gets dark the turquoise of the dial begins to glow, hour by hour outwards, and the small lights throw pools on the floor
  ground: `vec3 ground(vec3 p, vec3 paint, vec3 n, vec3 ray, vec3 light) {
    float glaze = smoothstep(0.03, 0.2, paint.b - paint.r) * step(length(p.xz), 153.0);
    vec3 sum = vec3(0.007, 0.20, 0.20) * glaze * (0.35 + 0.65 * smoothstep(0.2, 1.0, 0.5 + 0.5 * sin(length(p.xz) * 0.055 - time * 0.45)));
    const vec2 spots[4] = vec2[4](${LIGHTS.map((a) => `vec2(${list(a)})`).join(', ')});
    for (int i = 0; i < 4; i++) {
      vec2 d = p.xz - spots[i];
      float l2 = dot(d, d);
      float rays = 0.55 + 0.45 * smoothstep(-0.2, 0.5, sin(atan(d.y, d.x) * 9.0 + 0.1 * sin(time * 1.3)));
      sum += paint * vec3(1.0, 0.56, 0.2) * 0.65 * mix(1.0, rays, smoothstep(60.0, 300.0, l2)) * 260.0 / (l2 + 190.0) * smoothstep(2600.0, 400.0, l2);
    }
    return sum * hottest.z * hottest.z * (1.0 - haze * 0.3);
  }`,
  // no roof: the sun shines wherever nothing stands in its way. When it is low behind the arches, its beams show in the air
  sun: `
  // In an eclipse every gap between the leaves throws a picture of the sun: the floor is strewn with rings of light.
  vec3 sunlight(vec3 p) {
    if (hottest.y < 0.01) return vec3(1.0);
    vec2 q = (p.xz - sunTo.xz / sunTo.y * p.y) / 21.0;
    float sum = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 i = floor(q);
      float l = length(fract(q) - 0.5 + 0.24 * (vec2(n1(i), n1(i + 5.0)) - 0.5) + 0.02 * vec2(sin(time * 0.9 + i.x), cos(time * 0.7 + i.y)));
      float r1 = 0.20 + 0.08 * n1(i + 8.0);
      sum += smoothstep(0.085, 0.0, abs(l - r1)) * smoothstep(0.35, 1.0, n1(i + 3.0));
      q = spin2(q, 0.8) * 1.35 + 5.3;
    }
    return vec3(mix(1.0, sum * (0.4 + 0.6 * smoothstep(40.0, 0.0, p.y - low.y)), hottest.y)); // on the floor above all
  }
  vec3 shaft(vec3 o, vec3 d, float far) {
    float low1 = smoothstep(0.45, 0.8, abs(sunTo.x)) * (1.0 - hottest.x) * (1.0 - hottest.y);
    if (low1 <= 0.0) return vec3(0.0);
    const float zs[4] = float[4](${list(ARCH.z)});
    bool dawn = sunTo.x > 0.0;
    float face = dawn ? ${IN.toFixed(1)} : ${OUT.toFixed(1)};
    float half1 = dawn ? ${ARCH.half.toFixed(1)} : ${SCREEN.half.toFixed(1)};
    vec2 lean = sunTo.zy / sunTo.x;
    vec2 q = o.zy - lean * (o.x - face);
    vec2 dq = d.zy - lean * d.x;
    vec2 e = 1.0 / (dq + vec2(0.00001));
    vec2 tall = dawn ? between(q.y, e.y, ${ARCH.sill.toFixed(1)}, ${(ARCH.spring + 0.8 * ARCH.half).toFixed(1)}) : between(q.y, e.y, ${SCREEN.sill.toFixed(1)}, ${(SCREEN.spring + 0.8 * SCREEN.half).toFixed(1)});
    tall = vec2(max(tall.x, 0.0), min(tall.y, far));
    float sum = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 s = between(q.x - zs[i], e.x, -half1, half1);
      s = vec2(max(s.x, tall.x), min(s.y, tall.y));
      if (s.y <= s.x) continue;
      vec3 m = o + d * 0.5 * (s.x + s.y);
      sum += (s.y - s.x) * step(abs(m.x), ${(-IN + 8).toFixed(1)}) * exp(-abs(m.x - face) * 0.004) * (0.45 + 1.1 * wave(vec2(m.z * 0.035 + time * 0.03, m.y * 0.03 + m.x * 0.02))) * (dawn ? 1.0 : 0.6);
    }
    return vec3(sum * low1);
  }`,
};

const BRASS = SURFACES.brass(['#8a5f1e', '#e0aa3c', '#3a3a24', '#ffe2a0']);
const extra = {
  /** Lime plaster the colour of sandstone: the marks of the trowel, fine cracks, patches where an older coat shows. */
  plaster: {
    tile: 160, tones: ['#a98457', '#d9b98a', '#7d5f40', '#ecd6b0'],
    glsl: `void make(vec2 p, out Stuff s) {
      float cloudy = rough5(p / 40.0, vec2(4.0));
      float trowel = rough5(vec2(p.x / 20.0, p.y / 5.0) + 3.0 * cloudy, vec2(8.0, 32.0));
      float fine = rough5(p / 2.5, vec2(64.0));
      float crack = smoothstep(0.92, 0.99, ridges(p / 40.0 + 0.5 * vec2(rough5(p / 80.0, vec2(2.0))), vec2(4.0)) * 1.15);
      float older = smoothstep(0.6, 0.68, rough5(p / 53.3333 + 9.0, vec2(3.0)));
      s.high = 0.28 * trowel + 0.08 * fine - 0.5 * crack - 0.35 * older;
      s.col = mix(tones[0], tones[1], clamp(0.3 + 0.65 * cloudy + 0.35 * (trowel - 0.5) + 0.25 * (fine - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[3], 0.3 * smoothstep(0.55, 0.8, trowel));
      s.col = mix(s.col, tones[2], max(crack * 0.8, older * 0.5));
      s.rough = 0.9;
      s.metal = 0.0;
    }`,
  },
  /** Glazed tiles of a hand's breadth: a star of eight points on each, a ring where four of them meet. */
  tile: {
    tile: 40, tones: ['#efe3c4', '#2fb6b0', '#14605e', '#c2562e'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec2 g = p / 10.0;
      vec2 i = mod(floor(g), 4.0);
      vec2 f = fract(g) - 0.5;
      vec2 q = abs(f);
      float joint = 0.5 - max(q.x, q.y);
      float star = min(max(q.x, q.y), (q.x + q.y) * 0.7071);
      float corner = length(q - 0.5);
      float fine = rough5(p / 1.25, vec2(32.0));
      float one = h2(i + 5.0);
      vec3 c = tones[0];
      if (star < 0.3) c = star > 0.255 ? tones[2] : tones[1] * (0.8 + 0.4 * one);
      if (length(f) < 0.11) c = tones[3];
      if (corner < 0.2) c = corner > 0.15 ? tones[2] : tones[3];
      float up = smoothstep(0.0, 0.05, joint);
      s.col = mix(vec3(0.42, 0.37, 0.3), c * (0.9 + 0.2 * fine), up);
      s.high = 0.16 * up + 0.03 * fine + 0.03 * one;
      s.rough = mix(0.9, 0.14 + 0.12 * fine, up);
      s.metal = 0.0;
    }`,
  },
  /** Fired clay: the rings of the wheel, a bloom of lime. */
  clay: {
    tile: 40, tones: ['#9c4424', '#c2562e', '#5e2a16', '#e0c2a2'],
    glsl: `void make(vec2 p, out Stuff s) {
      float fine = rough5(p / 1.25, vec2(32.0));
      float cloudy = rough5(p / 10.0, vec2(4.0));
      float rings = rough5(vec2(p.x / 20.0, p.y / 0.625), vec2(2.0, 64.0));
      float bloom = smoothstep(0.5, 0.78, rough5(p / 13.3333 + 5.0, vec2(3.0)));
      s.high = 0.07 * rings + 0.05 * fine;
      s.col = mix(tones[0], tones[1], clamp(0.25 + 0.75 * cloudy + 0.4 * (fine - 0.5), 0.0, 1.0));
      s.col = mix(s.col, tones[3], 0.42 * bloom);
      s.col = mix(s.col, tones[2], 0.5 * smoothstep(0.72, 0.9, fine));
      s.rough = 0.86;
      s.metal = 0.0;
    }`,
  },
  /** Leaves, one over the other, each with its rib. */
  leaf: {
    tile: 30, tones: ['#16330f', '#3f7026', '#050b04', '#86a848'],
    glsl: `void make(vec2 p, out Stuff s) {
      vec2 g = p / 3.75;
      float most = 0.0;
      vec3 c = tones[2];
      float high = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) for (int k = 0; k < 2; k++) {
        vec2 i = floor(g) + vec2(float(x), float(y));
        vec2 m = mod(i, 8.0) + float(k) * 17.0;
        vec2 q = spin(g - i - h22(m), 6.2832 * h2(m + 3.0)) / vec2(0.95, 0.42);
        float in1 = 1.0 - q.x * q.x - abs(q.y);
        float order = 0.1 + h2(m + 5.0);
        if (in1 > 0.0 && order > most) {
          most = order;
          float rib = smoothstep(0.10, 0.02, abs(q.y));
          c = mix(tones[0], tones[1], order * 0.9) * (0.75 + 0.5 * smoothstep(0.0, 0.5, in1));
          c = mix(c, tones[3], 0.5 * rib + 0.5 * smoothstep(0.85, 1.1, order));
          high = 0.9 * order + 0.25 * sqrt(in1) - 0.1 * rib;
        }
      }
      s.high = high;
      s.col = c;
      s.rough = 0.45;
      s.metal = 0.0;
    }`,
  },
};

/** Turned things with no more corners than one sees from a few paces. */
const lathe = (line, o = {}) => turned(line, { steps: 2, ...o, seg: o.flutes ? o.seg : Math.min(o.seg ?? 32, 30) });
/** A lantern of six sides and a flame in it: its hook is at 0, 0, 0, it hangs 34 cm down. */
const lamplight = (iron, flame) => [
  [new THREE.TorusGeometry(2.4, 0.5, 5, 10), iron, at(0, -2.2, 0)],
  [lathe([[0, 0], [9.5, 0, 0.4], [9.8, 1.2, 0.5], [5.5, 5, 1], [3, 9, 1], [1.4, 10.4, 0.6], [0, 10.6]], { seg: 24, steps: 1 }), iron, at(0, -14, 0)],
  [lathe([[0, 0], [8.4, 0, 0.6], [8.8, 2, 0.6], [6.6, 3.2, 0.4], [0, 3.2]], { seg: 24, steps: 1 }), iron, at(0, -36, 0)],
  ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3; return [rod([v3(7.6 * Math.cos(a), -34, 7.6 * Math.sin(a)), v3(8.4 * Math.cos(a), -13, 8.4 * Math.sin(a))], 0.45, { seg: 6 }), iron]; }),
  [lathe([[0, 0], [5.4, 0, 1], [6, 7, 4], [5, 16, 3], [3.4, 19, 1], [0, 19]], { seg: 20 }), flame, at(0, -33, 0)],
];

/** The opening of an arch around z, in the plane of a wall: across is z, up is y. */
function archway(path, z, half, foot, spring) {
  path.moveTo(z - half, foot);
  path.lineTo(z + half, foot);
  path.lineTo(z + half, spring);
  path.absarc(z, spring, half, 0, Math.PI, false);
  path.closePath();
  return path;
}
/** A plate stood up in a wall that runs along z: what was across in its shape is z, what was up is y; it is h thick towards -x. */
const STAND = new THREE.Matrix4().makeBasis(v3(0, 0, 1), v3(-1, 0, 0), v3(0, -1, 0));
const upright = (shape, h, opts) => plate(shape, h, opts).applyMatrix4(STAND);

/** Leaves that stand out from a round crown, r its three half axes: two triangles each, and the same from behind. */
function leaves(n, r, long, rnd) {
  const [position, normal, uv, index] = [[], [], [], []];
  const [side, way] = [v3(0, 0, 0), v3(0, 0, 0)];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996;
    const k = Math.sqrt(1 - y * y);
    const out = v3(k * Math.cos(a), y, k * Math.sin(a));
    const foot = v3(out.x * r[0], out.y * r[1], out.z * r[2]).multiplyScalar(0.84 + 0.14 * rnd());
    way.set(rnd() - 0.5, rnd() - 0.35, rnd() - 0.5).multiplyScalar(1.7).addScaledVector(out, 0.75).normalize();
    side.copy(way).cross(out).normalize();
    const l = long * (0.7 + 0.6 * rnd());
    const up = way.clone().cross(side).multiplyScalar(-0.1 * l);
    const mid = foot.clone().addScaledVector(way, l * 0.5).add(up);
    const at4 = [foot, mid.clone().addScaledVector(side, l * 0.24), foot.clone().addScaledVector(way, l), mid.clone().addScaledVector(side, -l * 0.24)];
    const b = position.length / 3;
    at4.forEach((p, j) => { position.push(p.x, p.y, p.z); normal.push(out.x, out.y, out.z); uv.push(i * 0.13 + [0, 0.1, 0, -0.1][j], i * 0.07 + [0, 0.2, 0.4, 0.2][j]); });
    index.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
  }
  return solid(position, normal, uv, index);
}
/** Laths laid crosswise in the opening of an arch: [length, [y, z] of the middle, slant]. */
function laths(z0, half, foot, spring, step) {
  const inside = (y, z) => y > foot && Math.abs(z) < half && (y < spring || (y - spring) ** 2 + z * z < half * half);
  const all = [];
  for (const s of [-1, 1]) for (let c = -260; c < 260; c += step * Math.SQRT2) {
    let [lo, hi] = [Infinity, -Infinity];
    for (let z = -half; z <= half; z += 0.5) if (inside(foot + c + s * z, z)) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
    if (hi - lo > 4) all.push([(hi - lo) * Math.SQRT2, [foot + c + s * (lo + hi) * 0.5, z0 + (lo + hi) * 0.5], s]);
  }
  return all;
}

/** Which hour the game asks for, as { day: where the sun is on its way (whole days count on), dark: how much of an eclipse, own: how far the court keeps its own colours, gain }. */
const hsl = { h: 0, s: 0, l: 0 };
function hourFor(level, tint, hue, day) {
  let kind = 'plain';
  if (tint > 0.5 && hue) {
    hue.getHSL(hsl, THREE.SRGBColorSpace);
    if (hsl.s > 0.2 && hsl.l > 0.04 && hsl.l < 0.93) kind = hsl.h > 0.54 && hsl.h < 0.72 ? 'blue' : hsl.h > 0.93 || hsl.h < 0.075 ? 'red' : hsl.h < 0.2 ? 'warm' : 'odd';
  }
  const now = ((day % 1) + 1) % 1;
  const to = (t) => { const on = (((t - now) % 1) + 1) % 1; return day + (on <= 0.56 ? on : on - 1); }; // the shorter way, and rather onwards than back
  if (kind === 'blue') return { day: to(0.75), dark: 0, own: 1, gain: 0.7 + level };
  if (kind === 'red') {
    const [dawn, dusk] = [to(0.035), to(0.465)];
    const cost = (t) => Math.abs(t - day) - (t > day ? 0.01 : 0);
    return { day: cost(dawn) <= cost(dusk) ? dawn : dusk, dark: 0, own: 0.8, gain: 0.6 + 0.8 * level };
  }
  if (level < 0.62 || (kind === 'odd' && level < 0.85)) return { day: to(0.2), dark: 1, own: kind === 'odd' ? 0.45 : 1, gain: 0.5 + 1.5 * level };
  const high = level >= 1 ? MORNING + (0.25 - MORNING) * smooth(1, 1.45, level) : 0.075 + (MORNING - 0.075) * (level - 0.62) / 0.38;
  return { day: to(high), dark: 0, own: kind === 'warm' ? 0.8 : 0, gain: 0.8 + 0.2 * level };
}

export default {
  size,
  floor,
  glsl,
  sun: { to: [0.73, -0.6, -0.33], k: 1, color: '#ffffff', air: 0.5 },
  skins: Object.entries({
    ...extra, stone: SURFACES.smooth(['#85765f', '#c9b596', '#574a39', '#e6d8bd']), brass: { ...BRASS, glsl: BRASS.glsl.replace('s.metal = 1.0', 's.metal = 0.72') }, // it also has a colour of its own where it mirrors nothing bright
   
    oak: SURFACES.oak(['#2a1c12', '#6a4a30', '#140c07', '#8d6a48']),
  }).map(([name, s]) => ({ name, ...s })),
  light: '#ffd9a0',
  accent: '#2fb6b0',
  above: '#5a6f9a',
  below: '#4a3a2a',
  mist: '#3a4050',
  cord: '#2a2620',
  dust: '#fff0cc',
  haze: 0.1,
  sky: 3.2,

  build({ S, look, hang, loose, lamp, move, onMachine, ordinary }) {
    const rnd = dice(33);
    const plaster = { skin: 'plaster', color: look.walls || '#ffffff' };
    const stone = { skin: 'stone' };
    const clay = { skin: 'clay' };
    const brass = { skin: 'brass' };
    const bronze = { skin: 'brass', color: '#4a4238', rough: 1.4 };
    const tile = { skin: 'tile' };
    const oak = { skin: 'oak' };
    const glazed = { skin: 'stone', color: '#2fb6b0', rough: 0.35, relief: 0.3 };
    const heaven = { color: '#000000', rough: 2, relief: 0, glow: [1, 2], bare: true };
    const deep = size.front - size.back;
    const mid = (size.front + size.back) / 2;

    // ---- the walls, and the sky over them -----------------------------------------
    S.add(wall(2 * size.x, WALL - F, 16), plaster, at(0, F, size.back));
    S.add(wall(2 * size.x, WALL - F, 16), plaster, at(0, F, size.front, [0, Math.PI, 0]));
    S.add(wall(2 * size.x, size.top - WALL, 80), heaven, at(0, WALL, size.back));
    S.add(wall(deep, size.top - F, 80), heaven, at(size.x, F, mid, [0, -Math.PI / 2, 0]));
    S.add(wall(2 * size.x, size.top - WALL, 80), heaven, at(0, WALL, size.front, [0, Math.PI, 0]));
    S.add(wall(deep, size.top - F, 80), heaven, at(-size.x, F, mid, [0, Math.PI / 2, 0])); // behind the arches it goes down to the land, and behind the lattices
    S.add(ceiling(size, 80), heaven);

    // the wall with the arches, on the left: a parapet in each of them
    const arcade = new THREE.Shape([[size.back - 2, F - 2], [size.front + 2, F - 2], [size.front + 2, WALL], [size.back - 2, WALL]].map((p) => new THREE.Vector2(...p)));
    arcade.holes = ARCH.z.map((z) => archway(new THREE.Path(), z, ARCH.half, ARCH.sill, ARCH.spring));
    S.add(upright(arcade, DEEP, { round: 0.8, steps: 1, seg: 14 }), plaster, at(IN, 0, 0));
    for (const z of ARCH.z) {
      S.add(box(DEEP + 7, 4.5, 2 * ARCH.half + 1, 1.2), stone, at(IN - DEEP / 2 + 1.5, ARCH.sill + 1.6, z));
      const r = ARCH.half + 2.6;
      const line = [v3(IN + 0.8, ARCH.sill + 5, z - r), v3(IN + 0.8, ARCH.spring, z - r), ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI - ((i + 1) / 10) * Math.PI; return v3(IN + 0.8, ARCH.spring + r * Math.sin(a), z + r * Math.cos(a)); }), v3(IN + 0.8, ARCH.spring, z + r), v3(IN + 0.8, ARCH.sill + 5, z + r)];
      S.add(rod(line, 1.9, { seg: 8, bend: 1 }), stone);
    }
    for (const z of [-55, 40, 135]) { // half a column on each pier
      S.add(box(6, ARCH.spring - F - 8, 15, 1.2), stone, at(IN + 2.4, (F + ARCH.spring) / 2 + 2, z));
      S.add(box(8.5, 9, 19, 1.4), stone, at(IN + 3.4, F + 4.5, z));
      S.add(box(9, 3, 20, 1), stone, at(IN + 3.6, ARCH.spring - 0.5, z));
      S.add(box(7.5, 3, 17.5, 1), stone, at(IN + 3, ARCH.spring - 3.4, z));
    }

    // on every wall: a row of hollow tiles along its top, a skirting of glazed tiles, and a band of them higher up
    const row = (len) => { const n = Math.round(len / 15); const line = [[0, 0]]; for (let i = 0; i < n; i++) line.push([7.6, (i * len) / n, 0], [6.3, ((i + 1) * len) / n - 0.02, 0]); return lathe([...line, [0, len]], { seg: 12, steps: 1, round: 0 }); };
    for (const x of [-size.x, 61]) S.add(row(size.x - 61).rotateZ(-Math.PI / 2), clay, at(x, WALL - 0.5, size.back + 5)); // the sundial stands between
    S.add(row(2 * size.x).rotateZ(-Math.PI / 2), clay, at(-size.x, WALL - 0.5, size.front - 5));
    S.add(row(deep).rotateX(Math.PI / 2), clay, at(OUT + 2, WALL - 0.5, size.back));
    S.add(row(deep).rotateX(Math.PI / 2), clay, at(IN - DEEP / 2, WALL - 0.5, size.back));
    const band = (y, h, d, paint, sides = true) => {
      for (const s of [-1, 1]) S.add(box(size.x - 59, h, d, 0.5, 1), paint, at((s * (size.x + 59)) / 2, y, size.back + d / 2 - 0.4)); // the sundial stands between
      if (y < 50) S.add(box(118.5, h, d, 0.5, 1), paint, at(0, y, size.back + d / 2 - 0.4));
      S.add(box(2 * size.x, h, d, 0.5, 1), paint, at(0, y, size.front - d / 2 + 0.4));
      if (!sides) return; // there the openings are
      S.add(box(d, h, deep, 0.5, 1), paint, at(OUT - d / 2 + 0.4, y, mid));
      S.add(box(d, h, deep, 0.5, 1), paint, at(IN + d / 2 - 0.4, y, mid));
    };
    band(WALL - 6.5, 5, 13, stone);
    band(F + 11, 22, 2.4, tile);
    band(F + 23.5, 3, 3.6, stone);
    band(ARCH.spring - 9, 10, 1.8, tile, false);
    band(ARCH.spring - 2.8, 2.4, 3, stone, false);

    // the wall on the right: lattices of painted wood in its arches. In the evening the sun lays their pattern on the floor
    const pierced = new THREE.Shape([[size.back - 2, F - 2], [size.front + 2, F - 2], [size.front + 2, WALL], [size.back - 2, WALL]].map((p) => new THREE.Vector2(...p)));
    pierced.holes = ARCH.z.map((z) => archway(new THREE.Path(), z, SCREEN.half, SCREEN.sill, SCREEN.spring));
    S.add(upright(pierced, 7, { round: 0.6, steps: 1, seg: 14 }), plaster, at(OUT + 7, 0, 0));
    const painted = { ...stone, color: '#4fb4ac', rough: 0.9 };
    for (const z of ARCH.z) {
      S.add(box(11, 4, 2 * SCREEN.half + 8, 1.1), stone, at(OUT + 1, SCREEN.sill - 1.4, z));
      const r = SCREEN.half + 2;
      const line = [v3(OUT - 0.6, SCREEN.sill + 1, z - r), v3(OUT - 0.6, SCREEN.spring, z - r), ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI - ((i + 1) / 10) * Math.PI; return v3(OUT - 0.6, SCREEN.spring + r * Math.sin(a), z + r * Math.cos(a)); }), v3(OUT - 0.6, SCREEN.spring, z + r), v3(OUT - 0.6, SCREEN.sill + 1, z + r)];
      S.add(rod(line, 1.9, { seg: 8, bend: 1 }), stone);
      for (const [len, [y, z1], s] of laths(z, SCREEN.half, SCREEN.sill, SCREEN.spring, 11)) S.add(new THREE.BoxGeometry(len, 2.2, 1.4), painted, at(OUT + 3.5 + s * 0.6, y, z1, [0, -Math.PI / 2, 0]).multiply(at(0, 0, 0, [0, 0, (s * Math.PI) / 4])));
    }

    // a door of oak in the wall behind the player
    for (const s of [-1, 1]) {
      S.add(box(41, 138, 4, 0.8), { ...oak, upright: true }, at(s * 21, F + 69, size.front - 3));
      S.add(box(9, 146, 8, 1.2), stone, at(s * 47, F + 73, size.front - 4));
      for (const y of [30, 70, 110]) S.add(box(38, 5, 1.2, 0.4), bronze, at(s * 21, F + y, size.front - 5.4));
      S.add(new THREE.TorusGeometry(3.2, 0.6, 6, 16), bronze, at(s * 6, F + 72, size.front - 6.4));
    }
    S.add(box(106, 11, 9, 1.4), stone, at(0, F + 143.5, size.front - 4.5));

    // ---- the sundial on the back wall ---------------------------------------------
    const [dx, dy] = DIAL;
    const bay = new THREE.Shape(); // the wall rises around it in a gable
    bay.moveTo(-60, 50);
    bay.lineTo(60, 50);
    bay.lineTo(60, WALL + 5);
    bay.quadraticCurveTo(45, WALL + 6, 43, WALL + 21);
    bay.bezierCurveTo(36, WALL + 42, -36, WALL + 42, -43, WALL + 21);
    bay.quadraticCurveTo(-45, WALL + 6, -60, WALL + 5);
    bay.closePath();
    S.add(plate(bay, 8, { round: 0.6, steps: 1, seg: 12 }).rotateX(Math.PI / 2), plaster, at(0, 0, size.back));
    const curl = [[-62, WALL + 6], [-54, WALL + 7.5], [-46.5, WALL + 13], [-43, WALL + 21], [-31, WALL + 32.5], [-15, WALL + 36.8], [0, WALL + 37.6]];
    S.add(rod([...curl, ...curl.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => v3(x, y, size.back + 5)), 3, { seg: 10, smooth: true, per: 0.35 }), stone);
    for (const s of [-1, 1]) S.add(lathe([[0, 0], [5, 0, 0.6], [5, 3, 0.6], [2.4, 5, 1], [2.2, 8, 0.6], [5.2, 13, 3], [3.4, 18, 2], [0, 22]], { seg: 24 }), stone, at(s * 58, WALL + 6, size.back + 5));
    const face = at(dx, dy, size.back + 7.4);
    const flat = (g) => g.rotateX(Math.PI / 2); // what stood on the floor now hangs on the wall
    const root = [0, 21]; // where the shadow starts from
    S.lay([
      [box(70, 70, 2, 0.6), { ...tile, fixed: true }, at(0, 0, 1)],
      [flat(disc(31, 3.4, 0.8)), { ...stone, color: '#fff6e2' }, at(0, 0, 1.6)],
      [flat(ring(31, 1.8)), glazed, at(0, 0, 4.4)],
      [flat(ring(25.6, 0.5)), brass, at(0, 0, 5)],
      // the lines of the hours, as a wall that faces south has them
      ...[-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].flatMap((i) => {
        const a = Math.atan(Math.tan((i * 15 * Math.PI) / 180 * 0.999) * 0.72);
        const [sx, sy] = [Math.sin(a), -Math.cos(a)];
        const t = root[1] * Math.cos(a) + Math.sqrt(25.6 ** 2 - (root[1] * Math.sin(a)) ** 2);
        const end = v3(root[0] + sx * t, root[1] + sy * t, 5.1);
        return [[rod([v3(root[0] + sx * 5, root[1] + sy * 5, 5.1), end], 0.42, { seg: 6 }), brass], [ball(i % 3 ? 1.05 : 1.7, 10), brass, at(end.x, end.y, 5.2)]];
      }),
      // the pointer: a fin of brass, and a small sun where it starts
      [plate(outline([[0, 0], [19, -13], [0, -19]]), 1.5, { round: 0.3, steps: 1 }).applyMatrix4(STAND), brass, at(root[0] + 0.75, root[1], 4.6)],
      [flat(lathe([[0, 0], [5, 0, 0.2], [5, 1.3, 0.2], [0, 1.3]], { seg: 48, flutes: { n: 12, deep: 1.5, from: -1, to: 3 } })), brass, at(root[0], root[1], 5)],
    ], face);
    S.add(box(128, 5.5, 15, 1.4), stone, at(dx, 50, size.back + 7.5));
    for (const s of [-1, 1]) S.add(box(8, 11, 9, 2), stone, at(s * 50, 43, size.back + 4.5));

    // a weather vane on that wall: an arrow that never quite makes up its mind
    S.lay([[lathe([[0, 0], [2.6, 0, 0.5], [1.2, 3, 1], [0.8, 26, 0.3], [1.8, 27.5, 0.6], [0, 29]], { seg: 14 }), bronze]], at(-118, WALL + 6, size.back + 6));
    move([
      [rod([v3(-17, 0, 0), v3(15, 0, 0)], 0.6, { seg: 8 }), brass],
      [lathe([[0, 0], [3.4, 0, 0.1], [0, 8]], { seg: 12, round: 0.1 }).rotateZ(-Math.PI / 2), brass, at(13, 0, 0)],
      [plate(outline([[0, 0], [9, 0], [12, 6.5], [3, 6.5]]), 0.5, { round: 0.1, steps: 1 }).rotateX(Math.PI / 2), brass, at(-20, -3.2, -0.25)],
      [ball(2.4, 14), brass, at(0, -3.4, 0)],
    ], (w, q, t) => {
      const a = 0.6 + 0.45 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.53 + 1) + 0.04 * Math.sin(t * 2.9);
      w.set(-118, WALL + 38, size.back + 6, 1);
      q.set(0, Math.sin(a / 2), 0, Math.cos(a / 2));
    });

    // ---- the globe of rings, on a plinth ------------------------------------------
    const [gx, gz] = GLOBE;
    const gy = F + 112;
    const R = 21;
    const pole = new THREE.Quaternion().setFromEuler(new THREE.Euler(-TILT, 0, 0)); // its axis stands at right angles to the way of the sun
    const tipped = (g) => g.applyQuaternion(pole);
    S.lay([
      [box(38, 7, 38, 1.2), stone, at(0, 3.5, 0)],
      [lathe([[0, 7], [15.5, 7, 0.8], [16, 11, 1.2], [11, 15, 2], [8.5, 22, 3], [7.4, 40, 4], [10.5, 56, 5], [8, 68, 3], [11.5, 76, 1.6], [13.5, 80, 0.8], [13.5, 84, 0.7], [0, 84]], { seg: 40 }), stone],
      [ring(10.8, 0.7), glazed, at(0, 56, 0)],
      [lathe([[0, 84], [5, 84, 0.6], [4, 86.5, 1], [1.4, 88.5, 0.8], [1.2, 93, 0.3], [0, 93]], { seg: 20 }), brass],
      ...[-1, 1].map((s) => [rod([v3(0, 92, 0), v3(s * 8, 93.5, 0), v3(s * (R + 1.6), gy - F - 8, 0), v3(s * (R + 1.6), gy - F, 0)], 0.9, { seg: 8, smooth: true, per: 0.5 }), brass]),
    ], at(gx, F, gz));
    S.lay([
      [lathe([[R - 0.4, -1.5], [R + 2.4, -1.5, 0.3], [R + 2.4, 1.5, 0.3], [R - 0.4, 1.5, 0.3], [R - 0.4, -1.5]], { seg: 64 }), brass], // the horizon
      [ring(R, 0.95).rotateZ(Math.PI / 2), brass], // the meridian
      [tipped(ring(R - 1.2, 0.7)), brass], // the equator, and the two circles at which the sun turns back
      ...[-1, 1].map((s) => [tipped(ring((R - 1.2) * 0.917, 0.45).translate(0, s * (R - 1.2) * 0.4, 0)), brass]),
      [tipped(rod([v3(0, -R - 7, 0), v3(0, R + 9, 0)], 0.55, { seg: 8 })), brass],
      [tipped(lathe([[0, 0], [2, 0, 0.1], [0, 6.5]], { seg: 12, round: 0.1 }).translate(0, R + 7, 0)), brass],
      [tipped(box(0.4, 6, 4.4, 0.1, 1).translate(0, -R - 5, 0)), brass],
      [ball(3, 18), glazed],
    ], at(gx, gy, gz));
    const turnY = new THREE.Quaternion();
    const UP = v3(0, 1, 0);

    // ---- water ---------------------------------------------------------------------
    const [bx, bz] = BASIN;
    const water = { skin: 'stone', color: '#0f4a48', rough: 0.12, relief: 0, glow: [1, 3], bare: true };
    S.lay([
      [lathe([[0, 0], [31, 0, 0.8], [32.5, 4, 1.4], [29.5, 9, 2], [30.5, 30, 2], [34, 34, 1.4], [34, 38, 1.1], [29.6, 38, 0.9], [28.8, 30, 0.6], [0, 30]], { seg: 56 }), stone],
      [lathe([[30.4, 13], [31, 13, 0.2], [31, 27, 0.2], [30.4, 27]], { seg: 56, steps: 1 }), { ...tile, scale: 0.7 }],
      [disc(29.2, 0.6, 0.1), water, at(0, 34.2, 0)],
      [lathe([[0, 30], [5.4, 30, 0.6], [4.4, 34, 1.5], [2.6, 37, 1], [3.6, 39.5, 1], [1.6, 41.5, 0.6], [0, 41.5]], { seg: 24 }), stone],
      [lathe([[0, 41], [0.9, 41, 0.2], [0.75, 44.5, 0.1], [0, 44.5]], { seg: 10 }), brass],
      [lathe([[0, 44], [0.55, 44, 0.1], [0.75, 50, 0.3], [1.5, 52.4, 0.6], [0.7, 53.2, 0.4], [0, 53.2]], { seg: 10 }), { ...water, glow: [1.5, 9] }],
    ], at(bx, F, bz));

    // two fish that go round and round in it
    for (const [r1, speed, start, color] of [[15, 0.34, 0, '#ff8a2a'], [22.5, -0.22, 2, '#fff0d8']]) {
      const body = limb([[-6.4, 0, 0, 0.3], [-4, 0, 0, 1], [0, 0, 0, 1.9], [3.6, 0, 0, 1.5], [5.2, 0, 0, 0.6]], { seg: 10, per: 2 }).scale(1, 0.3, 1);
      const tail = plate(outline([[-5.8, 0], [-10.5, 2.6], [-9.2, 0], [-10.5, -2.6]]), 0.25, { round: 0.05, steps: 1 });
      const fins = plate(outline([[2.2, 1], [-1.4, 4.2], [-1.2, 0], [-1.4, -4.2], [2.2, -1]]), 0.25, { round: 0.05, steps: 1 });
      move([[body, { ...clay, color, rough: 0.4, relief: 0.2 }], [tail, { ...clay, color, rough: 0.5 }], [fins, { ...clay, color, rough: 0.5 }]], (w, q, t) => {
        const a = start + t * speed + 0.3 * Math.sin(t * 0.37 + start);
        w.set(bx + r1 * Math.cos(a), F + 34.95, bz + r1 * Math.sin(a), 0.8);
        const turn = -a - Math.sign(speed) * (Math.PI / 2) + 0.12 * Math.sin(t * 3 + start);
        q.set(0, Math.sin(turn / 2), 0, Math.cos(turn / 2));
      });
    }

    // ---- trees in pots, jars, a bench -----------------------------------------------
    const leaf = { skin: 'leaf', relief: 1.6 };
    const pot = (r, h) => lathe([[0, 0], [r * 0.68, 0, 0.8], [r * 0.72, h * 0.07, 0.8], [r * 0.92, h * 0.82, 1.5], [r, h * 0.88, 1], [r, h, 0.9], [r * 0.86, h, 0.6], [r * 0.82, h * 0.9, 0.5], [0, h * 0.9]], { seg: 28, steps: 1 });
    const tree = (x, z, fruit, seed, tall = 1) => {
      const R2 = 24 * tall;
      const top = 30 + 60 * tall + R2 * 0.8;
      const lean = (rnd() - 0.5) * 6;
      S.lay([
        [pot(20, 32), clay],
        [lathe([[19.2, 24], [20.8, 24, 0.4], [20.8, 27.5, 0.4], [19.2, 27.5]], { seg: 36, steps: 1 }), clay],
        [new THREE.CircleGeometry(16.6, 24).rotateX(-Math.PI / 2), { ...oak, color: '#3a2a20', rough: 2 }, at(0, 28.7, 0)],
        [rod([v3(0, 28, 0), v3(lean * 0.4, 28 + 30 * tall, lean * 0.3), v3(lean, top - R2 * 0.7, 0)], 2.3, { seg: 8, smooth: true, per: 0.2 }), { ...oak, upright: true, color: '#c8b8a0' }],
        [rock(1.98 * R2, 1.8 * R2, 1.98 * R2, seed, { rough: 0.24, cut: 0, detail: 3 }), { ...leaf, color: '#b8c8a8' }, at(lean, top, 0)],
        ...['#ffffff', '#d8f0b0', '#fff6b8'].map((color, i) => [leaves([220, 170, 60][i], [R2, 0.92 * R2, R2], 8.4, rnd), { ...leaf, color, relief: 0.5 }, at(lean, top, 0, [0, i * 0.9, 0])]),
        ...Array.from({ length: 7 }, (_, i) => {
          const a = i * 2.4 + seed;
          const e = -0.5 + 0.95 * rnd();
          const g = ball(fruit === 'lemon' ? 2.2 : 2.7, 8);
          if (fruit === 'lemon') g.scale(0.85, 1.25, 0.85);
          return [g, { ...clay, color: fruit === 'lemon' ? '#ffe45a' : '#ffa23a', rough: 0.55, relief: 0.4 }, at(lean + R2 * 0.97 * Math.cos(e) * Math.cos(a), top + R2 * 0.88 * Math.sin(e), R2 * 0.97 * Math.cos(e) * Math.sin(a))];
        }),
      ], at(x, F, z, [0, seed, 0]));
    };
    tree(-86, -118, 'orange', 1);
    tree(74, -122, 'lemon', 2, 0.9);
    tree(-120, 158, 'lemon', 3, 0.85);
    tree(122, 176, 'orange', 4);
    const fruit = (x, z, color) => loose({ at: [x, F, z], turn: [rnd() * 3, rnd() * 3, 0], pieces: [[ball(2.7, 12), { ...clay, color, rough: 0.55, relief: 0.4 }, at(0, 2.7, 0)], [lathe([[0, 0], [0.5, 0, 0.1], [0.3, 0.9, 0.1], [0, 0.9]], { seg: 6 }), { ...leaf, relief: 0.2 }, at(0, 5.2, 0)]], r: 2.8, high: 2.7 });
    fruit(-62, -96, '#ffa23a');
    fruit(-104, -88, '#ff962e');
    fruit(56, -102, '#ffe45a');

    const jar = (r, h) => lathe([[0, 0], [r * 0.45, 0, 0.6], [r * 0.5, h * 0.04, 1], [r * 0.95, h * 0.4, r * 0.8], [r, h * 0.58, r * 0.8], [r * 0.8, h * 0.8, r * 0.5], [r * 0.42, h * 0.9, 2], [r * 0.4, h * 0.95, 1], [r * 0.56, h, 0.8], [r * 0.46, h, 0.5], [r * 0.3, h * 0.93, 0.5], [0, h * 0.93]], { seg: 40 });
    const ears = (r, h) => [-1, 1].map((s) => [limb([[s * r * 0.44, h * 0.93, 0, 1.3], [s * r * 0.85, h * 0.95, 0, 1.4], [s * r * 0.98, h * 0.82, 0, 1.4], [s * r * 0.86, h * 0.68, 0, 1.7]], { seg: 8, per: 2 }), clay]);
    [[128, -121, 24, 70, 0.3, '#ffffff'], [141, -44, 13, 38, 2, '#ffd2b0'], [-134, 96, 21, 62, 0.8, '#ffe8d8']].forEach(([x, z, r, h, turn, color]) => S.lay([[jar(r, h), { ...clay, color }], ...ears(r, h)], at(x, F, z, [0, turn, 0])));
    S.lay([[jar(17, 52), glazed], ...ears(17, 52).map(([g]) => [g, glazed])], at(138, F, -79, [0, 1.2, 0]));
    S.lay([[jar(12, 34), { ...stone, color: '#fff0dc' }]], at(110, F + 11.5, -80, [0, 0.4, 1.45])); // one has fallen over

    const bench = at(140, F, ARCH.z[2], [0, -Math.PI / 2, 0]);
    S.lay([
      [box(88, 7, 30, 1.8), stone, at(0, 43.5, 0)],
      ...[-1, 1].map((s) => [box(9, 40, 25, 2.2), stone, at(s * 30, 20, 0)]),
      [box(50, 12, 2, 0.4), tile, at(0, 26, 11.4)],
    ], bench);
    // a straw hat that somebody has left on it, and a can for the trees
    loose({ at: [138, F + 47, ARCH.z[2] - 18], turn: [0, 0.6, 0], pieces: [[lathe([[0, 0], [15, 0, 0.3], [15.4, 0.7, 0.3], [8, 1.8, 1.2], [7.2, 7.4, 2.8], [0, 8.4]], { seg: 32 }), { ...plaster, color: '#ffe2a0', scale: 6, relief: 2 }], [lathe([[7.5, 1.9], [8.1, 1.9, 0.2], [7.9, 4.2, 0.2], [7.4, 4.2]], { seg: 32, steps: 1 }), { ...stone, color: '#2fb6b0' }]], r: 13, high: 4.2 });
    loose({ at: [118, F, 46], turn: [0, 2.2, 0], pieces: [
      [lathe([[0, 0], [8.4, 0, 0.6], [8.4, 17, 0.5], [7.4, 19, 0.8], [6.2, 19, 0.3], [0, 18]], { seg: 28 }), brass],
      [limb([[7.5, 5, 0, 1.5], [14, 12, 0, 1.25], [20, 21, 0, 1.05]], { seg: 8, per: 2 }), brass],
      [lathe([[0, 0], [1, 0, 0.2], [3.2, 2.6, 0.3], [0, 3.2]], { seg: 14 }).rotateZ(-0.62), brass, at(19.6, 20.4, 0)],
      [rod([v3(-7.6, 15, 0), v3(-14, 14, 0), v3(-13.5, 5, 0), v3(-8.2, 4, 0)], 0.75, { seg: 8, bend: 3.5 }), brass],
    ], r: 12, high: 9.5 });

    // small pots on the parapets: two with something green in them, one that is waiting for it
    const small = (z, seed, color) => S.lay([[pot(8.5, 13), clay], [rock(17, 12, 17, seed, { rough: 0.35, cut: 0, detail: 2 }), leaf, at(0, 17, 0)], [leaves(70, [9, 7, 9], 6, rnd), { ...leaf, color: '#e8ffc8', relief: 0.5 }, at(0, 17, 0)], ...Array.from({ length: 5 }, (_, i) => [ball(1.5, 8), { ...clay, color, rough: 0.6 }, at(7.6 * Math.cos(i * 2.2 + seed), 19 + 3 * Math.sin(i * 1.7), 7.6 * Math.sin(i * 2.2 + seed))])], at(IN - DEEP / 2 + 1, ARCH.sill + 3.8, z));
    small(ARCH.z[0] + 17, 5, '#ff5a4a');
    small(ARCH.z[1] - 16, 6, '#ff7ab0');
    small(ARCH.z[2] + 12, 7, '#ff5a4a');
    loose({ at: [IN - DEEP / 2 + 1, ARCH.sill + 3.8, ARCH.z[1] + 15], turn: [0, 1, 0], pieces: [[pot(6.5, 10), clay]], r: 6.5, high: 5 });
    loose({ at: [IN - DEEP / 2 + 2, ARCH.sill + 3.8, ARCH.z[3] - 10], turn: [0, 2, 0], pieces: [[pot(7.5, 11.5), { ...clay, color: '#ffe0c8' }]], r: 7.5, high: 5.8 });

    // small lights on the floor at the edge of the dial: domes of fired clay with holes in them
    for (const [i, [x, z]] of LIGHTS.entries()) {
      S.lay([
        [lathe([[0, 0], [7.4, 0, 0.5], [8, 1.4, 0.6], [7.2, 2.4, 0.4], [7.2, 6, 2], [5.6, 11, 3], [2, 14, 1.4], [1.5, 15.2, 0.5], [2.2, 17, 0.9], [0, 18]], { seg: 28 }), { ...clay, color: '#ffe8d0' }],
        ...Array.from({ length: 14 }, (_, k) => { const low = k < 8; const a = (k / (low ? 8 : 6)) * TAU + (low ? 0 : 0.4); return [wall(low ? 2 : 1.4, low ? 2 : 1.4, 9).translate(0, low ? -1 : -0.7, 0.25), { color: '#ffb04a', glow: [2.2, 1], bare: true }, at(0, 0, 0, [0, a, 0]).multiply(at(0, low ? 5.2 : 10.2, low ? 7 : 5.9, [low ? -0.12 : -0.62, 0, 0])).multiply(at(0, 0, 0, [0, 0, Math.PI / 4]))]; }),
      ], at(x, F, z, [0, i, 0]));
    }

    // ---- lanterns: one in every arch, one on the wall opposite --------------------
    const flame = { color: '#ffb04a', glow: [2.5, 1], rough: 0.4 };
    const warm = new THREE.Color('#ffb060');
    const mine = []; // the lamps of the court: { color, k } in the order of room.lamps
    ARCH.z.forEach((z, i) => {
      const h = hang({ at: [IN - DEEP / 2, ARCH.spring + ARCH.half - 1.5, z], cord: 9, high: 34, pieces: lamplight(bronze, flame), r: 8 });
      if (i > 1) return;
      lamp({ on: h, low: 24, k: 1, size: 7, own: true, flicker: 0.03, color: '#000000' });
      mine.push({ color: warm, k: 0.15 });
    });
    S.add(rod([v3(OUT + 1, 78, 40), v3(OUT - 10, 80, 40), v3(OUT - 18, 86, 40), v3(OUT - 20, 80, 40)], 0.9, { seg: 8, bend: 4 }), bronze);
    const h = hang({ at: [OUT - 20, 80, 40], cord: 5, high: 34, pieces: lamplight(bronze, flame), r: 9 });
    lamp({ on: h, low: 24, k: 1, size: 7, own: true, flicker: 0.03, color: '#000000' });
    mine.push({ color: warm, k: 0.14 });
    lamp({ at: [bx, F + 52, bz], k: 1, size: 26, own: true, color: '#000000' }); // what the water throws back at night
    mine.push({ color: new THREE.Color('#2fd0c4'), k: 0.12 });
    onMachine({ color: '#ffe2b4', k: 1.3 }, { color: '#bfd6ff', k: 0.95 }); // the sun from the arches, the sky from the other side

    // ---- the day ---------------------------------------------------------------------
    // It turns the little sun on the globe of rings, and everything else with it.
    const now = { day: MORNING, dark: 0, own: 0, gain: 1 };
    let [from, to, asked] = [{ ...now }, { ...now }, ''];
    const aimed = v3(0, 0, 0);
    const centre = v3(0, (F + size.top) / 2, mid);
    const [sun, ray, tone, moonTo] = [v3(0, 0, 0), v3(0, 0, 0), new THREE.Color(), MOONLIGHT.clone().negate()];
    const mix3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
    const day = (w, q, t, dt, room) => {
      const { goal, way } = room;
      const key = `${goal.level} ${goal.tint} ${goal.tint ? room.hue?.getHexString() : ''}`;
      if (key !== asked) { asked = key; from = { ...now }; to = hourFor(goal.level, goal.tint, room.hue, now.day); }
      const f = way.t >= 1 ? 1 : smooth(0, 1, way.t);
      for (const n in now) now[n] = from[n] + (to[n] - from[n]) * f;
      light(room);
      w.set(gx, gy, gz, 1);
      q.copy(pole).multiply(turnY.setFromAxisAngle(UP, TAU * now.day - Math.PI));
    };
    /** The light of the hour that it is now. */
    const light = (room) => {
      const { shell, tones, spec } = room;
      const a = TAU * now.day;
      sun.set(-Math.cos(a), Math.sin(a) * Math.sin(TILT), Math.sin(a) * Math.cos(TILT));
      const up = smooth(0, 0.1, sun.y); // the sun is there
      const high = smooth(0.08, 0.8, sun.y);
      const night = 1 - smooth(-0.22, -0.03, sun.y);
      const glow = Math.exp(-((sun.y / 0.2) ** 2)); // it stands on the horizon
      const dark = now.dark;
      const lit = Math.max(1 - smooth(-0.05, 0.36, sun.y), 0.85 * dark); // the lanterns
      const { uniforms: u } = shell;

      // where the light comes from, and the picture of what stands in its way
      if (sun.y > -0.03) ray.set(-sun.x, -Math.max(sun.y, 0.42), -sun.z).normalize();
      else ray.copy(moonTo);
      u.sunTo.value.copy(ray);
      if (!shell.caster) aimed.copy(ray);
      else if (aimed.distanceToSquared(ray) > 2e-5) {
        aimed.copy(ray);
        const { cam } = shell.caster;
        cam.position.copy(centre).addScaledVector(ray, -300);
        cam.lookAt(centre);
        cam.updateMatrixWorld();
        u.sunView.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        shell.shadow();
      }

      // The game's colour washes over every light of a room, and its level dims them. Here both say what hour it is, and the
      // hour says how bright and of what colour everything is: `own` of that the court keeps.
      const wash = 0.85 * room.now.tint;
      const level = Math.max(0.06, room.now.level);
      const mine3 = (out, [r, g, b], k, times) => {
        const keep = 1 - wash + wash * now.own;
        const c = room.color;
        return out.setRGB(Math.max(0, (r * keep - c.r * k * wash * now.own) / (1 - wash)) * times, Math.max(0, (g * keep - c.g * k * wash * now.own) / (1 - wash)) * times, Math.max(0, (b * keep - c.b * k * wash * now.own) / (1 - wash)) * times);
      };
      const k = now.gain;
      const glare = 1 - 0.985 * dark;
      const sunlight = mix3([1.0, 0.3, 0.07], [1.0, 0.9, 0.74], smooth(0.03, 0.45, sun.y)).map((x, i) => x * up * (1.85 - 0.5 * high) * glare + [0.8, 0.74, 0.62][i] * dark);
      const moonlight = [0.5, 0.64, 1.0].map((x) => x * night * 0.95 * (1 - 0.7 * dark));
      mine3(tones.sun, sun.y > -0.03 ? sunlight : moonlight, 1, k / level);
      const all = (day3, dusk3, night3, black3) => mix3(mix3(mix3(day3.map((x) => x * (0.8 + 0.35 * high)), night3, night), dusk3, 0.85 * glow), black3, dark);
      const fade = (least) => (least + (1 - least) * spec.level) / (least + (1 - least) * level * spec.level);
      mine3(tones.above, all([0.15, 0.18, 0.25], [0.11, 0.075, 0.12], [0.05, 0.09, 0.22], [0.07, 0.095, 0.17]), 0.06, k * fade(0.25));
      mine3(tones.below, all([0.12, 0.09, 0.058], [0.09, 0.042, 0.026], [0.016, 0.028, 0.065], [0.03, 0.026, 0.03]), 0.03, k * fade(0.25));
      mine3(tones.mist, all([0.032, 0.031, 0.033], [0.05, 0.026, 0.016], [0.004, 0.008, 0.02], [0.01, 0.008, 0.008]), 0.05, k * fade(0.2));
      mine.forEach((o, i) => { const l = room.lamps[i]; if (l) mine3(l.color, [o.color.r, o.color.g, o.color.b], 1, o.k * lit); });

      // the sky: overhead, along the horizon, and how much of the night is in it
      const overhead = all([0.075, 0.2, 0.55], [0.05, 0.06, 0.2], [0.003, 0.006, 0.022], [0.006, 0.009, 0.03]);
      const horizon = all([0.38, 0.52, 0.7], [0.72, 0.21, 0.05], [0.01, 0.018, 0.05], [0.34, 0.14, 0.05]);
      const odd = room.now.tint * (1 - now.own) * 0.5; // a colour that is no hour: a little of it gets into the sky
      u.accent.value.setRGB(...overhead).lerp(tone.copy(room.color).multiplyScalar(0.5), odd);
      u.hot.value.setRGB(...horizon).lerp(tone.copy(room.color), odd);
      u.hottest.value.setRGB(night, dark, lit);
    };
    let kept = null; // the hour that it was, while the room is seen as on an ordinary morning
    ordinary((room, on) => {
      if (on) kept = { ...now };
      Object.assign(now, on ? { day: MORNING, dark: 0, own: 0, gain: 1 } : kept);
      light(room);
    });
    move([[ring(R - 4.6, 0.55), brass], [ball(2.5, 16).translate(R - 4.6, 0, 0), { ...brass, color: '#ffe9a8', rough: 0.5 }], [rod([v3(0, 0, 0), v3(R - 4.6, 0, 0)], 0.32, { seg: 6 }), brass]], day);
  },
  /** On the bar: a sundial for the pocket, and an orange from the tree. */
  bar: (view) => {
    const { ball: ball1, plate: plate1, turned: turned1 } = fine;
    const brass = view.mat({ color: '#d0a040', metalness: 1, roughness: 0.3 }, {}, 'brushed');
    const peel = view.mat({ color: '#ff8a1c', roughness: 0.55 }, {}, 'plastic');
    const green = view.mat({ color: '#2f6a2a', roughness: 0.5 }, {}, 'plastic');
    return [
      { x: -21, r: 1.7, high: 0.16, turn: [0, 0.5, 0], pieces: [
        [turned1([[0, -0.16], [1.6, -0.16, 0.05], [1.6, 0.16, 0.05], [1.36, 0.16, 0.03], [1.3, 0.04, 0.03], [0, 0.04]], { seg: 56 }), brass],
        [plate1(outline([[0, 0], [1.15, 0], [0, 0.95]]), 0.07, { round: 0.02, steps: 1 }).rotateX(Math.PI / 2), brass, at(-0.5, 0.04, -0.035)],
      ] },
      { x: 21, r: 1.1, high: 0.95, turn: [0.2, 0.4, 0.15], pieces: [
        [ball1(0.95, 32), peel],
        [turned1([[0, 0.9], [0.14, 0.9, 0.03], [0.1, 1.06, 0.03], [0, 1.06]], { seg: 10 }), green],
        [ball1(0.42, 12).scale(1, 0.12, 0.55), green, at(0.45, 1.0, 0)],
      ] },
    ];
  },
};
