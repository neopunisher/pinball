import * as THREE from 'three';
import { benchLayout } from '../../sim-lib.mjs';
import part, { nodesOf } from '../../../src/core/elements/contraptions.js';
import drawn, { Rig } from '../../../src/render/elements/contraptions.js';
import flights from '../../../src/render/parts/flights.js';
import { samplePath } from '../../../src/core/path.js';
import { checkRules, checkTable } from '../../../src/machine/check.js';
import { faults } from '../../../src/dev/faults.js';
import * as wonders from '../../machines/wonders.mjs';
import { anew, heard, soak } from './discs.mjs';

const Q = Math.PI / 2;
const ANY = [-1e3, 1e3, -1e3, 1e3, -1e3, 1e3]; // a shape may be of any size here
const BRASS = { color: '#dba544', metalness: 1, roughness: 0.3 };
const STEEL = { color: '#ccd5e0', metalness: 1, roughness: 0.26 };
/** A clockwork flower on a foot: three wheels that mesh, a stalk that looks at the ball, eight petals that open, and a string of beads around it. */
export const example = {
  contraptions: [{
    id: 'flower', x: 26, y: 62, z: 12, r: 1.6, points: 250,
    light: { node: 'heart', color: '#ff7fb0', level: 0.5, reach: 24 },
    nodes: [
      { id: 'foot', at: [0, 0, -12], parts: [
        { shape: 'turned', outline: [[0, 0], [1.6, 0], [1.6, 1.4], [0.7, 2.6], [0.55, 8.6], [0.9, 9.2], [0, 9.4]], ...BRASS, lay: 'wrap', relief: [{ line: [[-9, -3.9], [9, -3.9]], ink: '#2a1a08' }] },
        { shape: 'screw', size: 0.14, at: [1.15, 0, 1.96], around: 6, ...STEEL },
      ] },
      { id: 'wheel', at: [0, 0, -4.1], move: [{ spin: 0.6 }], parts: [{ shape: 'gear', size: [2.4, 0.4], teeth: 24, spokes: 5, hole: 0.5, ...BRASS }] },
      { id: 'pinion', at: [3.6, 0, -4.1], move: [{ mesh: 'wheel' }], parts: [{ shape: 'gear', size: [1.2, 0.4], teeth: 12, hole: 0.2, ...STEEL }] },
      { id: 'idler', at: [-1.65, 2.858, -4.1], move: [{ mesh: 'wheel' }], parts: [{ shape: 'gear', size: [0.9, 0.4], teeth: 9, hole: 0.2, color: '#d07a45', metalness: 1, roughness: 0.3 }] },
      { id: 'bridge', at: [0, 0, -4.5], parts: [{ shape: 'plate', size: 0.24, points: [[-2.3, 3], [-1.2, 3.5], [0.8, 0.8], [4.1, 0.6], [4.1, -0.6], [0, -0.9], [-1, 0]], round: 0.3, ...STEEL }] },
      { id: 'head', at: [0, 0, -1.6], move: [{ look: 'ball', most: 0.5 }], nodes: [
        { id: 'petal', around: 8, nodes: [{ id: 'leaf', at: [0.9, 0, 0], rot: [0, -1.15, 0], move: [{ swing: 0.05, sec: 2.6, lag: 0.125, axis: 'y' }], parts: [
          { shape: 'plate', size: 0.16, points: [[0, -0.35], [1.6, -1], [3.4, 0], [1.6, 1], [0, 0.35]], round: 0.3, color: '#ff8fb8', fade: '#8a1f55', roughness: 0.3, relief: [{ line: [[0.2, 0], [2.9, 0]], ink: '#ffe0ec' }] },
        ] }] },
        { id: 'heart', move: [{ pulse: 0.3, sec: 2 }], parts: [{ shape: 'sphere', size: 0.95, color: '#201018', emissive: '#ff9fc4', glow: 1.6 }] },
      ] },
      { id: 'bead', chain: 14, gap: 1.15, path: [[5.4, 0, -3], [0, 5.4, 0], [-5.4, 0, -3], [0, -5.4, 0]], speed: 6, wave: [0.3, 9, 3], thick: [1, 0.55], parts: [{ shape: 'ring', size: [0.56, 0.22, 0.3], rot: [Q, 0, 0], seg: 14, ...BRASS }, { shape: 'sphere', size: 0.26, emissive: '#7fe3ff', color: '#101820', glow: 1.8 }] },
    ],
    poses: {
      open: { sec: 0.8, bounce: 0.6, nodes: { leaf: { rot: [0, -0.1, 0] }, heart: { scale: 1.3 } } },
      angry: { sec: 0.3, speed: 4, nodes: { leaf: { rot: [0, -1.5, 0] }, heart: { tint: '#ff2a2a' } } },
    },
  }],
};

/** How near something comes to a row of places. Every eleventh of its corners is enough. */
function nearest({ g, rig, meshes }, places) {
  const [m, v] = [new THREE.Matrix4(), new THREE.Vector3()];
  let near = Infinity;
  for (const { geometry: { attributes: { position, skinIndex } } } of meshes) for (let i = 0; skinIndex && i < position.count; i += 11) {
    m.fromArray(rig.frames.data, skinIndex.getX(i) * 16);
    for (const k of [3, 7, 11]) m.elements[k] = 0; // there it keeps the colour of its light
    v.fromBufferAttribute(position, i).applyMatrix4(m).applyMatrix4(g.matrix);
    for (const p of places) near = Math.min(near, v.distanceToSquared(p));
  }
  return Math.sqrt(near);
}
/** What update() and build() need of a view, without a picture. */
function stand(ph, layout) {
  const c = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 7, actualBoundingBoxLeft: 5, actualBoundingBoxRight: 5 }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }) : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => c }) };
  return {
    physics: ph, layout, W: layout.width, L: layout.length, pbrOn: false, exposure: 1, t: 0, dyn: {}, tableRoot: new THREE.Group(), renderer: { domElement: { height: 800, addEventListener() {} }, getRenderTarget: () => null, setRenderTarget() {}, render() {} }, quality: { smooth: true, texRes: 1024 }, skin: { palette: { accent: '#fff' }, materials: {} },
    camera: new THREE.PerspectiveCamera(), field: new THREE.Group(), bats: { x: 26, y: 12 }, relief: () => null, game: { state: { score: 1234, ball: 2 } },
    P: (x, y, z) => new THREE.Vector3(x - layout.width / 2, z, layout.length / 2 - y),
    mat: ({ color, opacity = 1 }, extra) => new THREE.MeshPhysicalMaterial({ color, opacity, transparent: opacity < 1, ...extra }),
  };
}
const FLY = { id: 'fly', float: true, speed: 90, path: [[14, 40, 0], [14, 60, 12], [26, 78, 18], [38, 60, 10], [38, 40, 2]], entry: { x: 14, y: 40, r: 2.4, minSpeed: 20 } };

export default async function contraptions(check, { bench, run }) {
  const at = (more = {}, rest = {}) => { const w = bench({ contraptions: [{ ...example.contraptions[0], id: 'c', r: undefined, ...more }], ...rest }); return { ...w, it: w.ph.parts.get('c'), said: () => w.log.filter((e) => e.n === 'contraption').map((e) => e.phase + (e.pose ? ` ${e.pose}` : '')).join() }; };
  {
    const { ph, it, said } = at();
    run(ph, 0.5);
    ph.setPart('c', true, { pose: 'open' });
    const open = it.pose === 'open' && it.since === ph.time;
    ph.setPart('c', true, { pose: 'open' });
    ph.setPart('c', true, { pose: 'asleep' });
    check('it takes a pose when the rules say so, once, and none that it does not know', open && it.pose === 'open' && said() === 'pose open', said());
    ph.setPart('c', true, { pose: 'angry', sec: 1 });
    run(ph, 0.5);
    ph.setPart('c', true, { pose: 'rest', sec: 1 });
    run(ph, 0.8);
    const still = it.pose === 'rest';
    run(ph, 0.4);
    check('a pose for some seconds ends where it began', still && it.pose === 'open', said());
    ph.setPart('c', false, { text: 'HI' });
    const off = !it.on && it.says.text === 'HI' && it.pose === 'open';
    ph.fresh();
    check('with a new ball it is in its first pose, and writes nothing', off && it.on && it.pose === 'rest' && it.says === null);
    ph.setPart('c', true, { form: 'heart' });
    const heart = it.says.form === 'heart';
    ph.setPart('c', true, { text: '' });
    check('the rules can write on it, and wipe it', heart && it.says === null);
    ph.setPart('c', true, { pose: 'open', to: 'r', sec: 1 });
    run(ph, 0.5);
    const there = it.to === 'r' && it.pose === 'open';
    run(ph, 0.8);
    const over = it.to === null && it.pose === 'rest';
    ph.setPart('c', true, { to: 'r' });
    run(ph, 2);
    const stays = it.to === 'r' && it.pose === 'rest';
    ph.setPart('c', true, { to: '' });
    check('they can tell it where to look, for a while or until they say so', there && over && stays && it.to === null, [there, over, stays].join());
    ph.setPart('c', true, { text: 'JACKPOT', sec: 2 });
    ph.setPart('c', true, { pose: 'angry', sec: 1 });
    run(ph, 1.5);
    const alone = it.says?.text === 'JACKPOT' && it.pose === 'rest';
    run(ph, 1);
    check('a text and a pose each end in their own time', alone && it.says === null && it.pose === 'rest', `${alone}`);
  }
  {
    const flat = { physics: { tiltDeg: 0.0001, rollingDrag: 0 } };
    const past = (more, vy, z = 0) => { const w = at(more, flat); const b = w.ph.spawnBall(26, 50, 0, vy); b.z += z; run(w.ph, 24 / vy); return { ...w, b, pay: w.log.filter((e) => e.phase === 'hit').map((e) => w.it.el.score.contraption(e)) }; };
    const foot = past({ r: 1.6 }, 90);
    const soft = past({ r: 1.6 }, 20);
    const none = past({}, 90);
    const over = past({ r: 1.6, z: 3 }, 250, 7);
    check('its foot turns a ball back and pays', foot.b.vy < -10 && foot.pay.join() === '250', `${foot.b.vy.toFixed(0)} cm/s, ${foot.pay}`);
    check('without one the ball rolls through under it, and flies over a low one', !soft.pay.length && soft.b.y < 60 && none.b.y > 70 && !none.pay.length && over.b.y > 70 && !over.pay.length, [soft, none, over].map((w) => w.b.y.toFixed(0)).join());
  }
  {
    const w = at({ carries: 'fly', grip: 'angry' }, { ramps: [FLY] });
    const b = w.ph.spawnBall(14, 34, 0, 120);
    w.ph.setPart('c', true, { pose: 'open' });
    let held = 0;
    run(w.ph, 3, () => { if (w.it.ball === b && b.ride && w.it.pose === 'angry') held++; });
    check('it takes the ball of its ramp, closes round it, and lets it go', held > 30 && w.it.ball === null && w.said() === 'pose open,pose angry,take,pose open,give', `${w.said()}, ${held} pictures long`);
    const again = at({ carries: 'fly', grip: 'angry' }, { ramps: [FLY] });
    again.ph.spawnBall(14, 34, 0, 120);
    run(again.ph, 0.5);
    again.ph.removeBall(again.ph.balls[0]);
    run(again.ph, 0.1);
    check('a ball that is taken away from it is let go too', again.said() === 'pose angry,take,pose rest,give', again.said());
  }

  // ---- what it does, without a picture ------------------------------------------------------------------------------------
  const rig = (def) => new Rig({ nodes: [], ...def });
  const go = (r, secs, fn) => { for (let i = 0; i < secs * 60; i++) { r.step(1 / 60); fn?.(i); } };
  const spot = (r, id) => new THREE.Vector3().setFromMatrixPosition(r.find(id).m);
  {
    const [r, teeth] = [rig(example.contraptions[0]), { wheel: 24, pinion: 12, idler: 9 }];
    const phase = (n, way) => { const x = new THREE.Vector3(1, 0, 0).transformDirection(n.m); return (((way + Math.atan2(x.z, x.x)) * teeth[n.id]) / (4 * Q)) % 1; };
    let worst = 0;
    go(r, 8, () => {
      for (const id of ['pinion', 'idler']) {
        const [a, b] = [r.find('wheel'), r.find(id)];
        const to = Math.atan2(a.p0.z - b.p0.z, b.p0.x - a.p0.x);
        const off = phase(a, to) + phase(b, to + 2 * Q); // where a tooth of one is, there is a gap of the other
        worst = Math.max(worst, Math.abs(off - 0.5 - Math.round(off - 0.5)));
      }
    });
    check('the teeth of its wheels run into the gaps of the next', worst < 0.01 && r.find('wheel').angle > 4, `off by at most ${(100 * worst).toFixed(2)} % of a tooth`);
    const { links, back } = r.chains[0];
    let gap = 0;
    go(r, 6, () => { for (let k = 1; k < links.length; k++) gap = Math.max(gap, Math.abs(new THREE.Vector3().setFromMatrixPosition(links[k].m).distanceTo(new THREE.Vector3().setFromMatrixPosition(links[k - 1].m)) - back[k] + back[k - 1])); });
    check('the links of a chain keep their distance', gap < 0.01, `${gap.toFixed(4)} cm`);
    r.eyes.ball = new THREE.Vector3(20, -10, 8);
    go(r, 3);
    const way = new THREE.Vector3(0, 0, 1).transformDirection(r.find('head').m);
    check('its head turns to the ball, as far as it can', way.x > 0.35 && way.y < 0.1, way.toArray().map((v) => v.toFixed(2)).join());
  }
  {
    const r = rig({ nodes: [{ id: 'eye', move: [{ look: 'ball', most: 3 }] }, { id: 'hand', move: [{ look: 'none', back: true, most: 3 }] }] });
    const ahead = (id, to) => new THREE.Vector3(0, 0, 1).transformDirection(r.find(id).m).dot(to.clone().normalize());
    r.eyes.ball = new THREE.Vector3(30, 0, 0);
    go(r, 3);
    const before = ahead('eye', r.eyes.ball) > 0.99 && ahead('hand', new THREE.Vector3(0, 0, 1)) > 0.99;
    r.eyes.to = new THREE.Vector3(-30, -10, 20);
    go(r, 3);
    check('it looks where the rules say, and a hand points there', before && ahead('eye', r.eyes.to) > 0.99 && ahead('hand', r.eyes.to) < -0.99, ['eye', 'hand'].map((id) => ahead(id, r.eyes.to).toFixed(3)).join());
  }
  {
    const r = rig({ nodes: [{ id: 'a', at: [0, 0, 0] }], poses: { up: { sec: 0.6, bounce: 0.6, wind: 0.2, nodes: { a: { at: [0, 0, 10] } } } } });
    r.take('up');
    let [low, high, last, jerk] = [0, 0, 0, 0];
    go(r, 4, () => { const { y } = spot(r, 'a'); low = Math.min(low, y); high = Math.max(high, y); jerk = Math.max(jerk, Math.abs(y - last)); last = y; });
    check('it leans back before it goes, overshoots, and comes to rest', low < -0.3 && high > 10.3 && high < 14 && Math.abs(last - 10) < 0.01 && jerk < 1.5, `from ${low.toFixed(1)} to ${high.toFixed(1)}`);
  }
  {
    const w = at({ x: 18, y: 46, z: 10, nodes: [{ id: 'palm', move: [{ hold: [0, 0, 1] }] }], poses: {}, carries: 'fly' }, { ramps: [FLY] });
    const view = stand(w.ph, w.ph.layout);
    const node = drawn.build(view, w.it, new THREE.Group());
    const b = w.ph.spawnBall(14, 29, 0, 75);
    const palm = new THREE.Vector3();
    let [off, ready, n] = [0, 0, 0];
    run(w.ph, 3, (i) => {
      drawn.update(view, w.it, node, 1 / 60, i / 60);
      palm.set(0, 1, 0).applyMatrix4(node.rig.find('palm').m).applyMatrix4(node.g.matrix);
      const d = palm.distanceTo(view.P(b.x + b.vx * w.ph.acc, b.y + b.vy * w.ph.acc, b.z));
      if (b.ride && !ready) ready = d;
      if (b.ride && b.ride.t > 0.5) { off = Math.max(off, d); n++; }
    });
    check('a hand is nearly there when the ball comes, and then keeps to it', n > 15 && off < 0.05 && ready > 1 && ready < 10, `${ready.toFixed(1)} cm away when it takes it, then at most ${off.toFixed(3)} cm`);
  }
  {
    const r = rig({ swarm: { n: 340 } });
    const own = () => new Set(r.swarm.job).size === 340;
    r.show({ text: 'JACKPOT 5000' });
    const { dots, big, gap } = r.swarm;
    const line = Math.max(...dots.map(([x]) => Math.abs(x)));
    go(r, 4);
    const lost = r.swarm.job.filter((k, i) => { r.swarm.place(k); return k < dots.length && r.swarm.o.p.distanceTo(new THREE.Vector3().fromArray(r.swarm.p, i * 3)) > 0.5; }).length;
    check('several hundred tiles write a text, every tile in a place of its own', own() && dots.length > 100 && dots.length <= 340 && 2 * line * big * gap < 36.5 && !lost, `${dots.length} dots, ${lost} not there yet`);
    r.show(null);
    check('and find back to their figure', own() && r.swarm.dots === null);
  }

  {
    const w = at({ nodes: [{ id: 'a', parts: [{ shape: 'horn', size: 0.2, points: [[1, 0, 0], [3, 1, 2]], mirror: true }, { shape: 'box', size: 1, at: [5, 0, 0], mirror: true, color: '#102040', relief: [{ disc: 0.2, ink: '#ffd000' }] }] }], poses: {} });
    const { meshes } = drawn.build(stand(w.ph, w.ph.layout), w.it, new THREE.Group());
    const [horn, box] = meshes.map(({ geometry: g }) => { g.computeBoundingBox(); return g; });
    const even = [horn, box].every(({ boundingBox: { min, max } }) => max.x > 3 && Math.abs(max.x + min.x) < 0.01);
    const printed = box.attributes.color.array.every((v) => v === 1);
    check('a mirrored piece has its image on the other side, and one with ink has its colour printed with it', even && printed && horn.attributes.color.array.every((v) => v === 1), [horn, box].map(({ boundingBox: b }) => `${b.min.x.toFixed(1)} to ${b.max.x.toFixed(1)}`).join());
  }

  {
    const w = bench({ contraptions: [wonders.dragon({ id: 'c' })] });
    const [it, view] = [w.ph.parts.get('c'), stand(w.ph, w.ph.layout)];
    const node = drawn.build(view, it, new THREE.Group());
    const go = (secs) => run(w.ph, secs, (i) => drawn.update(view, it, node, 1 / 60, i / 60));
    const at = ({ x, y, z, scale }) => node.g.position.distanceTo(view.P(x, y, z)) < 1 && node.g.scale.x === scale;
    const [{ f }] = node.fires;
    go(0.5);
    const [beside, cold] = [at(it.cfg), !f.visible];
    view.camera.aspect = 0.5;
    w.ph.setPart('c', true, { pose: 'angry' });
    go(1.5);
    const mouth = new THREE.Vector3(0, 1, 0).transformDirection(f.matrix).dot(new THREE.Vector3(0, 0, 1).transformDirection(node.rig.find('head').m));
    const burns = f.visible && f.k > 0.95 && mouth > 0.8;
    w.ph.setPart('c', false);
    go(3);
    check('it breathes fire ahead when it is told to, and only then', cold && burns && !f.visible, `${f.k.toFixed(2)}, ${mouth.toFixed(2)} straight ahead`);
    check('on a narrow screen it has another place', beside && at({ ...it.cfg, ...it.cfg.narrow }), node.g.position.toArray().map((v) => v.toFixed(0)).join());
  }

  // ---- the showpieces ----------------------------------------------------------------------------------------------------------
  const L = benchLayout({ ramps: [FLY] });
  const all = { example: () => example.contraptions[0], ...Object.fromEntries(Object.entries(wonders).filter(([name, make]) => typeof make === 'function' && !['loop', 'flight'].includes(name))) };
  const tri = (o) => o.geometry.index.count / 3;
  const close = [];
  for (const [name, make] of Object.entries(all)) {
    const def = make({ id: 'w' });
    const w = bench({ contraptions: [{ ...def, id: 'w' }] });
    const it = w.ph.parts.get('w');
    const view = stand(w.ph, w.ph.layout);
    const root = new THREE.Group();
    const node = drawn.build(view, it, root);
    w.ph.spawnBall(26, 60, 0, 100);
    let bad = 0;
    let far = 0;
    const poses = ['rest', ...Object.keys(def.poses || {}), 'rest'];
    const around = ['backbox', 'cabinet'].flatMap((round) => {
      const way = samplePath(wonders.flight(round));
      return Array.from({ length: Math.floor(way.length / 2) }, (_, i) => { const { x, y, z } = way.at(i * 2, {}); return view.P(x, y, z + 1.35); });
    });
    for (const pose of poses) {
      w.ph.setPart('w', true, { pose, ...(def.swarm && { text: pose === 'rest' ? '{score}' : '' }) });
      run(w.ph, 1.2, (i) => {
        drawn.update(view, it, node, i % 7 ? 1 / 60 : 0.09, i / 60);
        const near = i % 24 || name === 'example' || pose === 'hunt' ? Infinity : nearest(node, around);
        if (near < 3.1) close.push(`${name}, ${pose}: ${near.toFixed(1)} cm`);
      });
      const { data } = node.rig.frames;
      if (!data.every(Number.isFinite)) bad++;
      for (let i = 0; i < node.rig.bones; i++) far = Math.max(far, Math.hypot(data[i * 16 + 12], data[i * 16 + 13], data[i * 16 + 14]));
    }
    view.camera.aspect = 0.5;
    run(w.ph, 1, (i) => { drawn.update(view, it, node, 1 / 60, i / 60); });
    const slim = name === 'example' ? Infinity : nearest(node, around);
    if (slim < 3.1) close.push(`${name}, on a phone: ${slim.toFixed(1)} cm`);
    w.ph.setPart('w', false);
    run(w.ph, 3, (i) => { drawn.update(view, it, node, 1 / 60, i / 60); });
    const dark = node.rig.glow < 0.01;
    const n = node.meshes.reduce((sum, m) => sum + tri(m), 0);
    const wrong = [...part.check(def, L), ...node.meshes.map((m) => faults(m.geometry, ANY, { closed: false })).filter(Boolean)];
    check(`${name}: sound in every pose, dark when it is off, and within its budget`, !wrong.length && !bad && dark && n < 16500 && node.meshes.length <= 6 && far < node.meshes[0].boundingSphere.radius, wrong[0] || `${n} triangles in ${node.meshes.length} calls, ${node.rig.nodes.length} nodes, none further than ${far.toFixed(0)} cm from its middle${bad ? ', with bad numbers' : ''}`);
  }
  check('at their own places they keep out of the way of the flights round the machine', !close.length, close[0]);
  {
    // wheels from coarse to fine, with and without spokes, also where a bevel would be wider than a tooth
    const wheels = [0.6, 1, 2, 3.2].flatMap((r) => [8, 15, 24, 48].flatMap((teeth) => [0.1, 0.17, 0.25].flatMap((hole) => [0, 5, 6].map((spokes) => ({ r, teeth, hole, spokes })))));
    const bad = wheels.filter(({ r, ...o }, i) => {
      const w = bench({ contraptions: [{ id: 'w', x: 80, y: 60, z: 20, nodes: [{ id: 'n', parts: [{ shape: 'gear', size: [r, 0.2], rake: i % 2 ? 0.25 : 0, ...o }] }] }] });
      return drawn.build(stand(w.ph, w.ph.layout), w.ph.parts.get('w'), new THREE.Group()).meshes.some((m) => faults(m.geometry, ANY, { closed: false }));
    });
    check('no face of a gear is inside out, however fine its teeth', !bad.length, `${bad.length} of ${wheels.length}: ${JSON.stringify(bad.slice(0, 3))}`);
  }
  {
    // the boxes that the machine is made of, in the room, which is level: src/render/parts/cabinet.js
    const [sin, cos] = [Math.sin((7 * Math.PI) / 180), Math.cos((7 * Math.PI) / 180)];
    const beside = (p, lo, hi) => Math.hypot(...p.map((v, i) => Math.max(lo[i] - v, 0, v - hi[i])));
    const [tight, sharp] = [[], []];
    for (const round of ['backbox', 'cabinet', 'corkscrew']) for (const mirror of [false, true]) {
      const path = samplePath(wonders.flight(round, mirror ? { from: [46, 46], to: [14, 46] } : {}));
      const way = Array.from({ length: Math.floor(path.length) }, (_, s) => path.at(s, {}));
      for (let s = 3; s < way.length - 3; s++) {
        const [a, b, c] = [way[s - 3], way[s], way[s + 3]];
        const bend = 6 / Math.max(1e-6, Math.acos(Math.min(1, a.tx * c.tx + a.ty * c.ty + a.tz * c.tz)));
        if (bend < 5) sharp.push(`${round}: a bend of ${bend.toFixed(1)} cm at ${s} cm`);
        for (let k = s + 25; k < way.length; k++) if (Math.hypot(way[k].x - b.x, way[k].y - b.y, way[k].z - b.z) < 6) sharp.push(`${round}: it meets itself at ${s} and ${k} cm`);
      }
      for (let s = 0; s < path.length; s++) {
        const { x, y, z } = path.at(s);
        const h = z + 1.35;
        const p = [x - 28, h * cos + (y - 54) * sin, h * sin - (y - 54) * cos];
        const rails = Math.min(beside([x, y, h], [-3.05, -2, -30], [0, 109, 3.6]), beside([x, y, h], [56, -2, -30], [59.05, 109, 3.6]), beside([x, y, h], [-3.05, -4, -30], [59.05, 0, 3.6]));
        const far = Math.min(beside(p, [-36.2, 2.6, -68.6], [36.2, 51.6, -55.1]), rails);
        if (far < 3.6) tight.push(`${round}: ${far.toFixed(1)} cm at ${[x, y, z].map((v) => v.toFixed(0))}`);
      }
    }
    check('the ready flights keep clear of the machine', !tight.length, tight[0]);
    check('and of themselves, and none has a sharp bend', !sharp.length, sharp[0]);
  }
  {
    const { ph } = bench({ ramps: [{ ...FLY, speed: 150, path: wonders.flight('backbox', { from: [14, 40], to: [38, 40] }) }] });
    const view = { ...stand(ph, ph.layout), ballMeshes: new Map(), fx: { burst() {} }, skin: { palette: { accent: '#7df9ff' }, materials: { rail: { color: '#ccd5e0' } }, lighting: { key: { pos: [1, 2, 1], color: '#ffffff' } } } };
    flights.build(view, new THREE.Group());
    const { hoops, flights: [f] } = view.dyn.flights;
    const go = (secs) => run(ph, secs, (i) => flights.update(view, { dt: 1 / 60, t: i / 60 }));
    const lamps = (s) => { // the brightest, one that is still ahead, and how far those at the ball have opened
      const best = hoops.reduce((a, h) => (h.lit > a.lit ? h : a));
      return { near: Math.abs(best.s - s) < 12 && best.lit > 1, dark: hoops.every((h) => Math.abs(h.s - s) < 60 || h.lit < 0.6), wide: Math.max(...hoops.filter((h) => Math.abs(h.s - s) < 5).map((h) => h.open)) };
    };
    go(1);
    const before = hoops.every((h) => h.lit < 0.6 && Math.abs(h.open) < 0.05);
    ph.spawnBall(14, 30, 0, 130);
    go(1.1);
    const [{ ride }] = ph.balls;
    const on = ride && lamps(ride.s);
    go(2.5);
    const after = !ph.balls[0]?.ride && hoops.every((h) => h.lit < 0.6);
    check('the way through the air wakes up around the ball, opens for it, and goes dark again', before && on?.near && on.dark && on.wide > 0.3 && after, JSON.stringify([before, on, after]));
    const { x, y, z } = f.rd.path.at(120, {});
    Object.assign(view, { replay: {}, camBall: { id: 9, x, y, z: z + 1.35, r: 1.35, ride: true } });
    go(0.4);
    const again = lamps(120);
    Object.assign(view.camBall, { x: 26, y: 20, z: 1.35 });
    go(2);
    check('so it does in a replay, whose tape only knows where the ball was', again.near && hoops.every((h) => h.lit < 0.6), JSON.stringify(again));
  }
  {
    const ramp = { ...FLY, path: wonders.flight('backbox'), color: '#7df9ff', guide: 'threads', hoops: 12 };
    const table = { contraptions: Object.entries(all).map(([id, make]) => make({ id })), ramps: [ramp] };
    const does = [{ part: 'swarm', text: 'SCORE {score}' }, { part: 'swarm', form: 'heart' }, { part: 'swarm', form: 'arrow', to: 'fly' }, { part: 'hand', pose: 'point', to: 'fly', sec: 4 }, { part: 'dragon', on: false }];
    const rules = { shots: { a: { on: 'ramp' } }, story: { chapters: [{ id: 'a', name: 'A', goals: [{ shot: 'a', count: 1 }], onStart: does }] } };
    const told = [...checkTable(table), ...checkRules(rules, benchLayout(table))];
    check('the files of a machine may hold all of that', !told.length, told[0]);
  }
  {
    const wrong = (d) => part.check({ ...example.contraptions[0], ...d }, L).length;
    const node = (o) => ({ nodes: [{ id: 'a', ...o }] });
    check('it tells its author what would not work', !wrong({}) && [
      { x: undefined }, { nodes: [] }, node({ id: undefined }), node({ parts: [{ shape: 'blob' }] }), node({ move: [{ jump: 3 }] }), node({ move: [{ mesh: 'b' }] }), node({ move: [{ hold: [0, 0, 0] }] }), node({ chain: 9 }), node({ around: 99, nodes: [{ id: 'b', around: 9 }] }),
      { nodes: 7 }, { nodes: [null] }, node({ nodes: 'b' }), node({ parts: [null] }), node({ move: 1e9 }), node({ path: 3 }),
      { nodes: [{ id: 'a' }, { id: 'a' }], poses: {} }, { pose: 'asleep' }, { poses: { open: { nodes: { nobody: {} } } } }, { grip: 'asleep' }, { carries: 'nothing' }, { narrow: { x: 900 } }, { r: 1.6, narrow: { x: 30 } }, { r: 9 }, { scale: 99 }, { r: 1.6, x: 4 },
    ].every(wrong));
    const count = [...nodesOf([{ id: 'a', around: 3, nodes: [{ id: 'b', only: [1] }, { id: 'c', links: 4 }] }])].map((e) => e.n);
    check('and counts copies as they are made', count.join() === '3,1,12', count.join());
  }
  heard(check, part, [['contraption', { phase: 'pose', pose: 'open' }], ['contraption', { phase: 'take' }], ['contraption', { phase: 'give' }], ['contraption', { phase: 'hit', speed: 200 }]]);
  anew(check, { bench }, 'contraptions', example.contraptions[0]);
  soak(check, { bench, run }, example);
}
