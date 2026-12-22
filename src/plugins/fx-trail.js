// Animation: a glowing comet tail behind every ball. Opacity and colour follow speed.
export default {
  id: 'fx-trail',
  name: 'Ball Trail',
  kind: 'animation',
  description: 'A speed-sensitive comet trail behind each ball.',
  settings: [{ key: 'length', label: 'Length', type: 'range', min: 6, max: 60, step: 1, default: 28 }],
  setup(api) {
    const { THREE } = api;
    const trails = new Map();
    const N = 64;
    const make = () => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      line.frustumCulled = false;
      api.addObject(line);
      return { line, pts: [] };
    };
    api.onFrame(() => {
      const view = api.view();
      const len = Math.min(N, Math.floor(api.settings.length));
      const pal = new THREE.Color(view.skin.palette.accent);
      const hot = new THREE.Color(view.skin.palette.accent2);
      for (const b of api.physics.balls) {
        let t = trails.get(b.id);
        if (!t) trails.set(b.id, (t = make()));
        const p = view.ballPos(b);
        t.pts.unshift(p.clone());
        if (t.pts.length > len) t.pts.length = len;
        const pos = t.line.geometry.attributes.position;
        const col = t.line.geometry.attributes.color;
        const sp = Math.min(1, Math.hypot(b.vx, b.vy) / 350);
        const c = pal.clone().lerp(hot, sp);
        for (let i = 0; i < N; i++) {
          const q = t.pts[Math.min(i, t.pts.length - 1)];
          pos.setXYZ(i, q.x, q.y, q.z);
          const f = Math.max(0, 1 - i / len) * (0.15 + 0.85 * sp);
          col.setXYZ(i, c.r * f * 1.6, c.g * f * 1.6, c.b * f * 1.6);
        }
        pos.needsUpdate = col.needsUpdate = true;
      }
      for (const [id, t] of trails) {
        if (!api.physics.balls.some((b) => b.id === id)) {
          t.line.parent?.remove(t.line);
          t.line.geometry.dispose();
          trails.delete(id);
        }
      }
    });
    return () => trails.clear();
  },
};
