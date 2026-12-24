// Flashers: a ribbed plastic dome over a big bulb, screwed down in a chrome socket. They fire on jackpots, chapter starts, lightning...
import * as THREE from 'three';
import { place, seenFrom, turned } from '../detail.js';
import { band, rays } from '../draw.js';
import { lit, shine } from './lamps.js';

/** The lens on top of a dome of radius 1: rings around the middle, ribs down the sides. */
const lens = (view) => view.relief('flasher', { w: 2, deep: 0.16, soft: 0.03, level: 0.4, hollow: 0.6, worn: 0.6, finish: null, px: 160 }, (c) => {
  c.fillStyle = '#fff';
  for (const r of [0, 0.16, 0.32]) band(c, 0, 0, r, r + 0.09);
  rays(c, 24, 0.5, 1.02, 0.09);
});

export default {
  build(view, root) {
    const { flashers } = view.layout;
    if (!flashers.length) return;
    const chrome = view.stock('rail', 'chrome');
    const size = (f) => f.r ?? 1.15;
    for (const f of flashers) {
      const r = size(f);
      const z = f.z ?? 0;
      view.still(turned([[r * 1.12, 0], [r * 1.12, 0.1, 0.04], [r * 0.99, 0.13], [r * 0.99, 0.3, 0.05], [r * 0.9, 0.3, 0.05], [r * 0.88, 0.16], [0, 0.16]], { round: 0, seg: 30, steps: 1 }), chrome, view.P(f.x, f.y, z));
      for (const a of [0.5, 0.5 + Math.PI]) view.fasten('screw', view.P(f.x + Math.cos(a) * r * 1.05, f.y + Math.sin(a) * r * 1.05, z + 0.09), r * 0.06);
    }
    const places = flashers.map((f) => place(view.P(f.x, f.y, (f.z ?? 0) + 0.25), null, size(f)));
    const bulbs = lit(view, turned([[0.2, -0.05], [0.2, 0.18], [0.34, 0.42, 0.2], [0.24, 0.7, 0.2], [0, 0.76]], { round: 0, seg: 10, steps: 2 }),
      view.mat({ color: '#d8d8d0', roughness: 0.2, clearcoat: 0.6 }), places, 'outgoingLight += glow * 2.0;');
    const domes = lit(view, seenFrom(turned([[0.92, -0.05], [0.95, 0.3, 0.1], [0.82, 0.64, 0.3], [0.5, 0.9, 0.3], [0, 1]], { seg: 30, steps: 1 })),
      view.mat({ color: '#ffffff', roughness: 0.15, clearcoat: 0.8, opacity: 0.6 }, { relief: lens(view), depthWrite: false }), places,
      'outgoingLight += glow * mix(0.5, 1.0, shade) * (0.7 + 1.3 * exp(-2.5 * dot(at.xz, at.xz)));');
    bulbs.castShadow = domes.castShadow = true;
    root.add(bulbs, domes);
    flashers.forEach((f, i) => {
      const color = new THREE.Color(f.color || '#ffffff');
      domes.setColorAt(i, color);
      const light = new THREE.PointLight(color, 0, 70, 2);
      light.position.copy(view.P(f.x, f.y, (f.z ?? 0) + 3));
      root.add(light);
      view.dyn.flashers.push({ def: f, i, bulbs, domes, color, light, at: view.toWorld(light.position), until: -1 });
    });
  },
  update(view, { gt }) {
    for (const f of view.dyn.flashers) {
      // on at once, and afterwards it dies away as the wire cools. It never flickers: so much light, coming and going fast, can harm people
      const on = view.replay ? 0 : Math.max(0, 1 - Math.max(0, gt - f.until) / 0.2);
      const near = Math.max(0.25, Math.min(1, view.camera.position.distanceTo(f.at) / 80)); // at arm's length a dome would white out the picture
      const k = on * on * near * (view.calm ? 0.25 : 1);
      shine(f.domes, f.i, f.color, 0.08 + 3 * k);
      shine(f.bulbs, f.i, f.color, 0.12 + 2.5 * k);
      f.light.intensity = (440 * k) / view.exposure;
    }
  },
};
