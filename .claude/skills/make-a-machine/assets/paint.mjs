// The pen for one machine's art. Copy it to workshop/<id>/paint.mjs, set ID, fill in the places marked THEME, and run
// it from the repository's root:
//
//   node workshop/<id>/paint.mjs
//
// It reads the machine's table.json, rules.json and skin.json and writes art/playfield.svg, art/backglass.svg and a
// picture for every chapter and for the finale (the files their "image" names). Run it again whenever a part moves or
// a shot gets another name: the markings follow the table.
//
// It is a tool and not part of the machine, so it stays in workshop/: the scan refuses a script in a machine's folder.
// The drawing kit is tools/art/lib.mjs (rect, circle, ellipse, poly, line, blob, curve, ribbon, wedge, rays, star,
// text, arcText, stars, cloud, waves, range, gradients, blur), and the painters beside it are examples to learn from.
// What it writes has to pass the scan: no links, no scripts, no fonts or pictures from outside, colours as colours.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kit, rng, playfield, backglass, picture, title } from '../../tools/art/lib.mjs';

const ID = 'my-machine';

const dir = fileURLToPath(new URL(`../../machines/${ID}/`, import.meta.url));
const json = async (f) => JSON.parse(await readFile(join(dir, f), 'utf8'));
const [table, rules, skin, machine] = await Promise.all(['table.json', 'rules.json', 'skin.json', 'machine.json'].map(json));

// ---- the palette: taken from skin.json, so that paint, plastic and lamps agree. Add the theme's own colours here.
const P = skin.palette;
const C = { ground: P.bg1, deep: P.bg2, ink: P.line, accent: P.accent, accent2: P.accent2, text: P.text, plate: P.bg2 };
const FONT = skin.playfield?.font || 'Georgia, serif';

// ---- the playfield: table centimetres, y pointing UP the table, 0,0 at the bottom left ---------------------------
// `back` lies under the table's markings (shot names at their lamps, rings round the bumpers, the story ring), `front`
// over them. Keep it calm below y 40, where the flippers are: the ball has to be seen there.
function field() {
  const k = kit(table.length);
  const [W, L] = [table.width, table.length];
  const rand = rng(7); // seeded, so the same picture comes out every time
  const defs = [k.lin('ground', [[0, C.deep], [1, C.ground]])];
  const back = [
    k.rect(0, 0, W, L, { fill: 'url(#ground)' }),
    // THEME: the scene, big shapes first
    k.stars(rand, 70, [0, 40, table.laneX, L], { color: C.ink }),
  ];
  const front = [
    // THEME: what may lie over the markings (seldom anything)
  ];
  // Where a part stands on a shot's name, move it or leave it out, by the id of the shot's lamp:
  //   { shotRamp: { dx: 2, dy: -1, size: 0.9 }, shotDrops: { hide: true }, story: { hide: true }, free: [[x, y, r]] }
  // playfield() writes each shot's name beside its lamp (downwards under an arrow that points up the table) and puts an
  // arrow before every target that has no lamp near it, so your own lettering goes where none of that is.
  // The story ring runs through the lamps ch1 … and finale: look at the picture, and where the ring crosses a name or a
  // part, move those lamps in table.json or hide the ring's name here.
  const marks = {};
  return playfield({ table, rules, style: { ink: C.deep, accent: C.accent, accent2: C.accent2, text: C.text, plate: C.plate, font: FONT }, defs, back, front, marks });
}

// ---- the backglass: 1024 x 660 pixels, y pointing DOWN ---------------------------------------------------------------
// The score display covers x 30 to 994 from y 352 down: the picture and the title stand above it. While a chapter runs,
// its picture is shown over the glass in a square from x 842, y 188 to x 984, y 330 (not on a `dmd` display, which draws
// it in dots): keep that corner for something that may be covered.
function glass() {
  const p = kit();
  const name = machine.name.toUpperCase();
  const defs = [p.lin('sky', [[0, C.deep], [1, C.ground]]), p.blur('titleGlow', 8)];
  return backglass(defs, [
    p.rect(0, 0, 1024, 660, { fill: 'url(#sky)' }),
    // THEME: the picture
    p.rays(512, 340, 760, 18, { fill: C.accent, opacity: 0.12 }),
    title(p, name, 512, 150, Math.min(96, 1100 / name.length), { fill: C.text, stroke: C.deep, glow: C.accent, font: FONT }),
  ]);
}

// ---- a picture for each chapter: 256 x 256 pixels, y pointing DOWN -----------------------------------------------
// It is shown small, and as dots on a dot-matrix display: one thing, two or three colours, thick lines.
const SCENES = {
  // THEME: one entry for each chapter id in rules.json, and one for the finale's id:
  // storm: (p) => [p.waves(150, 256, 14, 70, { fill: C.accent2 }, { x1: 256 }), p.star(128, 80, 46, { fill: C.accent })],
};
function scene(id, name) {
  const p = kit();
  const standIn = [p.star(128, 112, 72, { fill: C.accent }), p.text(128, 222, name.slice(0, 14), { size: 22, fill: C.text, font: FONT })];
  return picture([], [
    p.rect(0, 0, 256, 256, { fill: C.deep }),
    SCENES[id] ? SCENES[id](p) : standIn,
    p.rect(5, 5, 246, 246, { rx: 12, fill: 'none', stroke: C.accent, strokeWidth: 5 }),
  ]);
}

// ---- write them --------------------------------------------------------------------------------------------------
const files = { [skin.playfield?.art || 'art/playfield.svg']: field(), [skin.backbox?.art || 'art/backglass.svg']: glass() };
const story = rules.story || {};
const standIns = [];
for (const c of [...(story.chapters || []), ...(story.finale ? [story.finale] : [])]) {
  if (!c.image) continue;
  if (!SCENES[c.id]) standIns.push(c.id);
  files[c.image] = scene(c.id, c.name || c.id);
}
for (const [path, svg] of Object.entries(files)) {
  await mkdir(dirname(join(dir, path)), { recursive: true });
  await writeFile(join(dir, path), svg);
}
const left = (await readdir(join(dir, 'art', 'chapters')).catch(() => [])).map((f) => `art/chapters/${f}`).filter((f) => !files[f]);
console.log(`painted ${Object.keys(files).length} pictures for machines/${ID}`);
if (standIns.length) console.log(`  still a stand-in, to be drawn in SCENES: ${standIns.join(', ')}`);
if (left.length) console.log(`  no chapter uses these any more, delete them: ${left.join(', ')}`);
