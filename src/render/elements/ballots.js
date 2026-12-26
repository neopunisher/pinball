// Ballots: sheets of paper with a column of ovals on them, one filled in, and the box: a glass case with an enamelled foot and lid,
// a slot in it, a seal, and the number that is in it now. The heap inside grows with every sheet.
import * as THREE from 'three';
import { BOX, SHEET } from '../../core/elements/ballots.js';
import { box, merge, outline, place, plate } from '../detail.js';
import { painted } from './bowls.js';

const FOOT = 0.9;
const LID = BOX - 0.55;
const SIDES = 8;
/** Eight sides in a circle of radius r, flat ones to the front. */
const eight = (r, round = 0.12) => outline(Array.from({ length: SIDES }, (_, i) => { const a = ((i + 0.5) * Math.PI * 2) / SIDES; return [r * Math.cos(a), r * Math.sin(a)]; }), round);
const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';

const paper = () => painted(SHEET[0], SHEET[1], (c) => {
  const [w, h] = SHEET;
  c.fillStyle = '#fbf8ef';
  c.fillRect(-w / 2, -h / 2, w, h);
  c.fillStyle = '#23304f';
  c.fillRect(-w / 2 + 0.1, -h / 2 + 0.1, w - 0.2, 0.14);
  c.lineWidth = 0.035;
  c.strokeStyle = '#23304f';
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 3; i++) {
      const [x, y] = [-w / 2 + 0.2 + k * 0.78, -h / 2 + 0.42 + i * 0.25];
      c.beginPath(); c.ellipse(x, y, 0.09, 0.055, 0, 0, 7); c.stroke();
      if ((i + k) % 3 === 1) c.fill();
      c.globalAlpha = 0.45;
      c.fillRect(x + 0.16, y - 0.03, 0.4 - 0.1 * ((i + k) % 2), 0.05);
      c.globalAlpha = 1;
    }
  }
});

export default {
  build(view, it, root) {
    const pal = view.skin.palette;
    const { box: [x, y], r, colors: [body = pal.accent, trim = '#f4efe2'] = [] } = it.cfg;
    const at = view.P(x, y);
    const enamel = view.mat({ color: body, roughness: 0.3, clearcoat: 0.7 });
    const brass = (view.dyn.brass ||= view.mat({ color: '#c9a04a', metalness: 1, roughness: 0.28 }));

    // the sheets
    const own = paper();
    const mat = view.mat({ color: '#ffffff', roughness: 0.85 }, { map: own, side: THREE.DoubleSide });
    mat.userData.ownMap = true;
    const g = new THREE.PlaneGeometry(SHEET[0], SHEET[1], 4, 1).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.05 * (1 - Math.cos(p.getX(i) * 2.4))); // not quite flat
    g.computeVertexNormals();
    const sheets = new THREE.InstancedMesh(g, mat, Math.max(1, it.sheets.length));
    sheets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sheets.frustumCulled = false;
    sheets.castShadow = sheets.receiveShadow = true;
    root.add(sheets);

    // the box
    view.still(plate(eight(r), FOOT, { round: 0.1, steps: 2 }), enamel, at);
    view.still(plate(eight(r + 0.02), 0.12, { round: 0.05, steps: 1 }), brass, view.P(x, y, FOOT));
    const posts = Array.from({ length: SIDES }, (_, i) => { const a = ((i + 0.5) * Math.PI * 2) / SIDES; return [box(0.16, LID - FOOT, 0.16, 0.04, 1), place([(r - 0.14) * Math.cos(a), (LID + FOOT) / 2, (r - 0.14) * Math.sin(a)], [0, -a, 0])]; });
    view.still(merge(posts), brass, at);
    const glass = view.mat({ color: '#bcd6ff', roughness: 0.05, opacity: 0.16, clearcoat: 1 }, { depthWrite: false });
    view.still(plate(eight(r - 0.08), LID - FOOT, { round: 0, steps: 1 }), glass, view.P(x, y, FOOT), null, false);
    const heap = new THREE.Mesh(plate(eight(r * 0.8), 1, { round: 0, steps: 1 }), view.mat({ color: '#f1ecdd', roughness: 0.9 }));
    heap.position.set(at.x, FOOT + 0.05, at.z);
    root.add(heap);
    // its lid opens for a moment when the count is handed in, with the number on it and the slot behind
    const lid = new THREE.Group();
    lid.position.set(at.x, LID, at.z - r * 0.9);
    const top = new THREE.Mesh(merge([[plate(eight(r), 0.55, { round: 0.12, steps: 2 }), place([0, 0, r * 0.9])]]), enamel);
    const slot = new THREE.Mesh(merge([[box(r * 1.2, 0.04, 0.26, 0.015, 1), place([0, 0.55, r * 0.9 - r * 0.5])]]), new THREE.MeshBasicMaterial({ color: '#050507' }));
    const cv = document.createElement('canvas');
    cv.width = 192;
    cv.height = 128;
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = view.anisotropy;
    const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    face.userData.ownMap = true;
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.32, r * 0.88).rotateX(-Math.PI / 2), face);
    plaque.position.set(0, 0.575, r * 0.9 + r * 0.26);
    for (const m of [top, slot]) m.castShadow = true;
    lid.add(top, slot, plaque);
    root.add(lid);
    const n = { sheets, heap, lid, at, shown: -1, castT: it.lidT, body: new THREE.Color(body), trim };
    n.write = (count) => {
      const c = cv.getContext('2d');
      c.fillStyle = '#0a0f1e';
      c.fillRect(0, 0, 192, 128);
      c.strokeStyle = trim;
      c.lineWidth = 8;
      c.strokeRect(4, 4, 184, 120);
      c.fillStyle = count ? '#ffe9a8' : '#59627c';
      c.font = '900 96px "Arial Narrow", Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(count), 96, 70, 160);
      map.needsUpdate = true;
    };
    return n;
  },
  update(view, it, n) {
    const { W, L } = view;
    const ph = view.physics;
    const { sheets } = n;
    it.sheets.forEach((s, i) => {
      dummy.position.set(s.x - W / 2, s.z + 0.02, L / 2 - s.y);
      dummy.rotation.set(s.at === 'lie' ? 0 : s.tip, s.a, s.at === 'fly' ? 0.6 * s.tip : 0);
      dummy.scale.setScalar(s.at === 'gone' ? 0 : s.at === 'fly' ? 1 - 0.45 * Math.max(0, (s.t / s.T - 0.75) / 0.25) : 1);
      dummy.updateMatrix();
      sheets.setMatrixAt(i, dummy.matrix);
    });
    sheets.instanceMatrix.needsUpdate = true;
    if (n.shown !== it.inBox) { n.shown = it.inBox; n.write(it.inBox); }
    const full = Math.min(1, it.inBox / Math.max(12, 0.8 * it.cfg.count));
    const goal = 0.02 + (LID - FOOT - 0.3) * full;
    n.heap.scale.y += (goal - n.heap.scale.y) * 0.18;
    n.heap.visible = n.heap.scale.y > 0.04;
    const open = ph.time - it.lidT;
    n.lid.rotation.x = open >= 0 && open < 0.7 ? 0.7 * Math.sin((Math.PI * open) / 0.7) : 0;
    const drop = ph.time - it.boxT;
    n.lid.position.y = LID + (drop >= 0 && drop < 0.12 && !view.calm ? 0.05 * Math.sin((Math.PI * drop) / 0.12) : 0);
    if (n.castT === it.lidT) return;
    n.castT = it.lidT;
    if (open > 0.2) return;
    const [x, y] = it.cfg.box;
    view.fx.burst(x, y, { count: 26, color: '#fdf8e8', speed: 60, up: 130, life: 0.8, size: 0.32, z: BOX, gravity: 0.6 });
    view.fx.ring(x, y, { color: n.body, radius: it.cfg.r + 4, dur: 0.4, width: 0.2 });
  },
};
