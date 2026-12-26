// The recorded sounds of the engine, made on your own computer: ComfyUI with Stable Audio 3 draws them from the descriptions
// in tools/sounds.json, and this turns them into src/sounds/. Nothing here runs in the game, and nobody needs it to play.
//
//   npm run sounds -- make [names]     ten takes of each sound, each from another seed: mostly the same thing, hit differently
//   npm run sounds -- vary [names]     where they do not sound like one thing: twelve more like the take that "from" names
//   npm run sounds -- pack [names]     cut, level and join the best takes into src/sounds/<name>.mp3, and note where each begins
//   npm run sounds -- level [names]    make each as loud as the synthesised voice it stands in for (needs Chrome); `pack` does it too
//   npm run sounds -- page             one page to listen to them all: workshop/sounds/listen.html
//
// The takes lie in workshop/sounds/<name>/, which git ignores. --seed 100 and --takes 4 make others or fewer. ComfyUI has to
// run at 127.0.0.1:8188 (COMFY_URL says otherwise) with stable_audio_3_medium and t5gemma_b_b_ul2, and ffmpeg has to be there.
import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { begins } from '../src/core/takes.js';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const RAW = at('workshop/sounds');
const COMFY = process.env.COMFY_URL || 'http://127.0.0.1:8188';
const RATE = 44100;
const MODEL = process.env.SOUND_MODEL || 'small_sfx';
export const LIST = JSON.parse(await readFile(at('tools/sounds.json'), 'utf8'));

let running = 0;
const queue = [];
/** Run ffmpeg, never more than eight of them at once. */
async function ffmpeg(args, input) {
  while (running >= 8) await new Promise((ok) => queue.push(ok));
  running++;
  try { return await convert(args, input); } finally { running--; queue.shift()?.(); }
}
const convert = (args, input) => new Promise((ok, fail) => {
  const p = execFile('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'buffer', maxBuffer: 1 << 28 }, (e, out, err) => (e ? fail(new Error(err?.toString() || e.message)) : ok(out)));
  p.stdin.on('error', () => {});
  p.stdin.end(input);
});

// ---- ComfyUI
/** `n` takes at once, by ComfyUI's own Stable Audio 3 template: 8 steps, cfg 1, lcm. `from`: a recording to begin with, `far`: how far to go from it, 0 to 1. */
function graph(prompt, sec, n, seed, from, far = 1, model = MODEL) {
  const node = (class_type, inputs) => ({ class_type, inputs });
  return {
    model: node('CheckpointLoaderSimple', { ckpt_name: `stable_audio_3_${model}.safetensors` }),
    clip: node('CLIPLoader', { clip_name: 't5gemma_b_b_ul2.safetensors', type: 'stable_audio', device: 'default' }),
    yes: node('CLIPTextEncode', { clip: ['clip', 0], text: prompt }),
    no: node('CLIPTextEncode', { clip: ['clip', 0], text: '' }),
    ...(from ? { load: node('LoadAudio', { audio: from }), one: node('VAEEncodeAudio', { audio: ['load', 0], vae: ['model', 2] }), start: node('RepeatLatentBatch', { samples: ['one', 0], amount: n }) } : { start: node('EmptyLatentAudio', { seconds: Math.max(1, sec), batch_size: n }) }),
    draw: node('KSampler', { model: ['model', 0], positive: ['yes', 0], negative: ['no', 0], latent_image: ['start', 0], seed, steps: 8, cfg: 1, sampler_name: 'lcm', scheduler: 'simple', denoise: far }),
    sound: node('VAEDecodeAudio', { samples: ['draw', 0], vae: ['model', 2] }),
    out: node('PreviewAudio', { audio: ['sound', 0] }),
  };
}
async function ask(path, init) {
  const r = await fetch(COMFY + path, init).catch(() => { throw new Error(`no ComfyUI at ${COMFY}: start it first`); });
  if (!r.ok) throw new Error(`ComfyUI says ${r.status} to ${path}: ${(await r.text()).slice(0, 800)}`);
  return r;
}
async function draw(g) {
  const { prompt_id: id } = await (await ask('/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: g }) })).json();
  for (let i = 0; i < 2400; i++) {
    const done = (await (await ask(`/history/${id}`)).json())[id];
    if (done?.status.status_str === 'error') throw new Error(JSON.stringify(done.status.messages.at(-1)).slice(0, 800));
    const files = done?.outputs.out?.audio;
    if (files) return Promise.all(files.map(async (f) => Buffer.from(await (await ask(`/view?${new URLSearchParams(f)}`)).arrayBuffer())));
    await new Promise((ok) => setTimeout(ok, 150));
  }
  throw new Error('ComfyUI has been at it for six minutes');
}
/** Hand ComfyUI a recording to begin with. It throws it away by itself. */
async function lend(path, name) {
  const form = new FormData();
  form.append('image', new Blob([await readFile(path)]), `pinball-${name}.wav`);
  form.append('type', 'temp');
  form.append('overwrite', 'true');
  const f = await (await ask('/upload/image', { method: 'POST', body: form })).json();
  return `${f.name} [temp]`;
}

/** Draw `takes` of one sound in one go and keep them as <kind>-<number>.wav. Another seed gives others, numbered on from it. */
async function keep(name, kind, { seed = 1, takes }, from, far) {
  const { prompt, sec } = LIST[name];
  const t0 = Date.now();
  await mkdir(join(RAW, name), { recursive: true });
  const all = await draw(graph(prompt, sec, takes, seed, from, far));
  await Promise.all(all.map((flac, i) => ffmpeg(['-i', '-', '-t', String(sec), join(RAW, name, `${kind}-${seed + i}.wav`)], flac)));
  console.log(`${name}: ${all.length} takes in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
async function make(names, o) {
  for (const name of names) await keep(name, 'first', { takes: 10, ...o });
}
async function vary(names, o) {
  for (const name of names) {
    const { from, far = 0.6 } = LIST[name];
    if (from) await keep(name, 'more', { takes: 12, ...o }, await lend(join(RAW, name, `first-${from}.wav`), name), o.far ?? far);
    else if (names.length === 1) console.log(`${name}: like which take? Say it in tools/sounds.json: "from": 3`);
  }
}

// ---- from takes to a file the game plays
const BOOK = at('src/sounds/takes.json');
const GAP = 0.1; // s of silence before every take
const book = async () => JSON.parse(await readFile(BOOK, 'utf8').catch(() => '{}'));
/** One sound a line, in the order of the list. */
const save = (b) => writeFile(BOOK, `{\n${Object.keys(LIST).filter((n) => b[n]).map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(b[n])}`).join(',\n')}\n}\n`);

async function samples(path) {
  const raw = await ffmpeg(['-i', path, '-af', 'highpass=f=45', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}
/** Cut a take to what is heard of it, and measure it: how long, how loud in its loudest twentieth of a second, how many knocks. */
function cut(x, most) {
  let top = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  const step = Math.round(RATE / 200); // 5 ms
  const loud = Array.from({ length: Math.floor(x.length / step) }, (_, i) => { let s = 0; for (let k = i * step; k < (i + 1) * step; k++) s += x[k] ** 2; return Math.sqrt(s / step); });
  const peak = Math.max(...loud);
  let from = x.findIndex((v) => Math.abs(v) > 0.03 * top);
  // a little noise well before the first real sound is not part of it
  const real = loud.findIndex((v) => v > 0.12 * peak);
  if (real * step - from > 0.06 * RATE) from = Math.max(0, (real - 4) * step);
  from = Math.max(0, from - Math.round(0.002 * RATE));
  let last = loud.length - 1;
  while (last > 0 && loud[last] < 0.006 * peak) last--;
  const to = Math.min((last + 1) * step, from + Math.round(most * RATE), x.length);
  const y = x.slice(from, to);
  const [rise, fall] = [Math.min(y.length, 0.001 * RATE), Math.min(0.35 * y.length, 0.12 * RATE)].map(Math.floor);
  for (let i = 0; i < rise; i++) y[i] *= i / rise;
  for (let i = 0; i < fall; i++) y[y.length - 1 - i] *= (i / fall) ** 1.5;
  const part = loud.slice(Math.floor(from / step), Math.ceil(to / step));
  const width = 10;
  let rms = 0;
  for (let i = 0; i < part.length; i++) { let s = 0; for (const v of part.slice(i, i + width)) s += v * v; rms = Math.max(rms, Math.sqrt(s / width)); }
  const knocks = part.filter((v, i) => i > 9 && v > 0.25 * peak && v > 2.8 * Math.min(...part.slice(Math.max(0, i - 5), i)) && v >= Math.max(...part.slice(Math.max(0, i - 8), i))).length;
  return { y, top, rms, sec: y.length / RATE, knocks };
}
const middle = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/**
 * The takes of a sound that go into the game: those that "use" names, or `keep` of them that are nothing unusual, without those in
 * "not". With "from" they come from that take and its variations.
 */
async function chosen(name) {
  const { from, keep: n = 5, sec, max = sec, use, not = [] } = LIST[name];
  const there = (await readdir(join(RAW, name)).catch(() => [])).map((f) => f.replace('.wav', ''));
  const number = (f) => Number(f.split('-')[1]);
  const files = use || [...(from ? [`first-${from}`] : []), ...there.filter((f) => f.startsWith(from ? 'more-' : 'first-')).sort((a, b) => number(a) - number(b))].filter((f) => there.includes(f) && !not.includes(f));
  if (!files.length) throw new Error(`${name}: no takes in ${join(RAW, name)}: "make" and "vary" first`);
  const all = await Promise.all(files.map(async (file) => ({ file, ...cut(await samples(join(RAW, name, `${file}.wav`)), max) })));
  if (use) return all;
  const usual = { sec: middle(all.map((t) => t.sec)), rms: middle(all.map((t) => t.rms)), knocks: middle(all.map((t) => t.knocks)) };
  const odd = (t) => Math.abs(Math.log2(t.sec / usual.sec)) + Math.abs(Math.log2(t.rms / usual.rms)) / 2 + Math.max(0, t.knocks - usual.knocks);
  return all.filter((t) => t.top > 0.02).sort((a, b) => (odd(a) > 1) - (odd(b) > 1)).slice(0, n);
}
async function pack(names) {
  const b = await book();
  await mkdir(at('src/sounds'), { recursive: true });
  await Promise.all(names.map(async (name) => {
    const all = await chosen(name);
    const empty = all.filter((t) => !(t.rms > 0) || !t.y.every(Number.isFinite));
    if (empty.length) throw new Error(`${name}: nothing is heard of ${empty.map((t) => `${t.file} (${t.sec} s, ${t.rms})`)}`);
    // all equally loud, and the one that sticks out furthest just fits
    const k = Math.min(...all.map((t) => (0.89 * t.rms) / t.y.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
    const line = [];
    const takes = [];
    let t = 0;
    for (const { y, rms } of all) {
      t += GAP;
      takes.push([+t.toFixed(4), +(y.length / RATE).toFixed(4)]);
      line.push(new Float32Array(Math.round(t * RATE) - line.reduce((n, l) => n + l.length, 0)), y.map((v) => (v * k) / rms));
      t += y.length / RATE;
    }
    line.push(new Float32Array(GAP * RATE));
    const whole = new Float32Array(line.reduce((n, l) => n + l.length, 0));
    line.reduce((n, l) => { whole.set(l, n); return n + l.length; }, 0);
    await ffmpeg(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '3', '-map_metadata', '-1', at(`src/sounds/${name}.mp3`)], Buffer.from(whole.buffer));
    b[name] = { gain: 1, first: +begins(whole, RATE, takes[0][0] + takes[0][1]).toFixed(4), takes, from: all.map((x) => x.file) };
  }));
  await save(b);
  await level(names);
  const size = await Promise.all(names.map(async (n) => (await stat(at(`src/sounds/${n}.mp3`))).size));
  console.log(names.map((n, i) => `${n.padEnd(14)} ${b[n].takes.length} takes of ${middle(b[n].takes.map((x) => x[1])).toFixed(2)} s  ${(size[i] / 1024).toFixed(0)} KB`).join('\n'));
  console.log(`${names.length} sounds, ${(size.reduce((m, x) => m + x, 0) / 1048576).toFixed(2)} MB`);
}

// ---- as loud as what they stand in for
/** How the engine has to be asked for a file: the voice and its params. */
function asked(name) {
  if (name.startsWith('impact')) return ['impact', { mat: name.slice(6).toLowerCase() }];
  return { flipperRest: ['flipperStop', { at: 'rest' }], fire: ['fire', { phase: 'light' }], fireOut: ['fire', { phase: 'out' }] }[name] || [name, {}];
}
async function level(names) {
  const { open } = await import('./browser-lib.mjs');
  const s = await open('classic', { width: 400, height: 300 });
  try {
    const gains = await s.eval(`
      const { measure, SAMPLE } = await import('/src/core/audio.js');
      const { Takes } = await import('/src/core/takes.js');
      const all = ${JSON.stringify(names.map((n) => [n, ...asked(n)]))};
      const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
      const takes = new Takes(Object.fromEntries(all.map(([n]) => [n, { ...__pinball.sounds[n], gain: 1 }])));
      await takes.load(new OfflineAudioContext(1, 1, 44100));
      const out = {};
      const one = async ([name, voice, p]) => {
        const how = { ...SAMPLE, ...p };
        const few = async (t) => { const r = []; for (let i = 0; i < 4; i++) r.push(await measure(voice, how, t)); return { laptop: mean(r.map((x) => x.laptop)), peak: Math.max(...r.map((x) => x.peak)) }; };
        const synth = await few(null);
        const r = takes.ready.get(name);
        if (!r) throw new Error('no recording of ' + name);
        let now;
        for (let i = 0; i < 2; i++) { now = await few(takes); r.gain *= Math.min(10 ** ((synth.laptop - now.laptop) / 20), Math.max(0.4, 1.5 * synth.peak) / now.peak); }
        now = await few(takes);
        out[name] = { gain: +r.gain.toFixed(3), synth, now };
      };
      await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => { for (let i = k; i < all.length; i += 6) await one(all[i]); }));
      return out;`);
    const b = await book();
    for (const [name, { gain, synth, now }] of Object.entries(gains)) {
      b[name].gain = gain;
      if (Math.abs(now.laptop - synth.laptop) > 3) console.log(`${name}: ${now.laptop.toFixed(0)} dB, synthesised ${synth.laptop.toFixed(0)} dB (peaks ${now.peak} and ${synth.peak})`);
    }
    await save(b);
  } finally { await s.close(); }
}

// ---- to listen to
async function page(names) {
  const b = await book();
  const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const rows = await Promise.all(names.filter((n) => b[n]).map(async (name) => {
    const there = (await readdir(join(RAW, name)).catch(() => [])).filter((f) => /^first-/.test(f) && !b[name].from.includes(f.replace('.wav', ''))).sort((x, y) => parseInt(x.slice(6)) - parseInt(y.slice(6)));
    const mp3 = async (path) => (await ffmpeg(['-i', path, '-ac', '1', '-q:a', '4', '-f', 'mp3', '-'])).toString('base64');
    const others = await Promise.all(there.map(async (f) => [f.replace('.wav', ''), await mp3(join(RAW, name, f))]));
    const file = (await readFile(at(`src/sounds/${name}.mp3`))).toString('base64');
    return { name, about: esc(LIST[name].prompt), file, first: b[name].first, takes: b[name].takes, from: b[name].from, others };
  }));
  const out = join(RAW, 'listen.html');
  await writeFile(out, (await readFile(at('tools/sounds.html'), 'utf8')).replace('/*ROWS*/[]', () => JSON.stringify(rows)));
  console.log(`${out}  ${rows.length} sounds, ${rows.reduce((n, r) => n + r.takes.length, 0)} takes in the game, ${rows.reduce((n, r) => n + r.others.length, 0)} others`);
}

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : Number(args.splice(i, 2)[1]); };
const options = Object.fromEntries(['seed', 'takes', 'far'].map((k) => [k, opt(k)]).filter(([, v]) => v !== undefined));
const [what, ...only] = args;
const strange = only.filter((n) => !LIST[n]);
if (strange.length) { console.error(`not in tools/sounds.json: ${strange.join(', ')}`); process.exit(1); }
const names = only.length ? only : Object.keys(LIST);
const DO = { make, vary, pack, level, page };
if (!DO[what]) { console.error(`npm run sounds -- ${Object.keys(DO).join(' | ')} [names]`); process.exit(1); }
await DO[what](names, options);
