// Particles, expanding rings and floating score popups. All positions are in
// table coordinates (cm; x across, y up the playfield, z height above it).
import * as THREE from 'three';

const MAX = 3500;

export class Fx {
  constructor(view) {
    this.view = view;
    this.group = new THREE.Group();
    view.field.add(this.group);

    this.pos = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.siz = new Float32Array(MAX);
    this.alp = new Float32Array(MAX);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.base = new Float32Array(MAX);
    this.head = 0;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alp, 1));
    this.uniforms = { uScale: { value: 600 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
        varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_PointSize=aSize*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.05,d)*vA;
          if(a<0.01) discard; gl_FragColor=vec4(vC*1.8,a); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    this.rings = [];
    this.popups = [];
    this.trailOn = false;
  }

  setScale(px) {
    this.uniforms.uScale.value = px;
  }

  /** Spray `count` glowing particles from a table position. */
  burst(x, y, o = {}) {
    const { count = 18, color = '#ffd24a', speed = 60, up = 30, life = 0.7, size = 0.5, z = 1.5, spread = Math.PI * 2, dir = 0, gravity = 1 } = o;
    const c = new THREE.Color(color);
    const P = this.view.P(x, y, z);
    for (let i = 0; i < count; i++) {
      const k = this.head++ % MAX;
      const a = dir + (Math.random() - 0.5) * spread;
      const s = speed * (0.3 + Math.random() * 0.9);
      const j = k * 3;
      this.pos[j] = P.x;
      this.pos[j + 1] = P.y;
      this.pos[j + 2] = P.z;
      // table x → local x ; table y → local -z ; up → local y
      this.vel[j] = Math.cos(a) * s;
      this.vel[j + 1] = Math.random() * up;
      this.vel[j + 2] = -Math.sin(a) * s;
      const t = 0.75 + Math.random() * 0.5;
      this.col[j] = c.r * t;
      this.col[j + 1] = c.g * t;
      this.col[j + 2] = c.b * t;
      this.siz[k] = size * (0.5 + Math.random());
      this.base[k] = this.siz[k];
      this.maxLife[k] = life * (0.6 + Math.random() * 0.8);
      this.life[k] = this.maxLife[k];
      this.alp[k] = 1;
      this._g = gravity;
    }
  }

  /** Expanding ripple on the playfield. */
  ring(x, y, o = {}) {
    const { color = '#ffffff', radius = 8, dur = 0.7, z = 0.08, width = 0.12 } = o;
    const geo = new THREE.RingGeometry(1 - width, 1, 64);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(this.view.P(x, y, z));
    m.scale.setScalar(0.1);
    this.group.add(m);
    this.rings.push({ m, t: 0, dur, radius });
  }

  /** Floating text that rises and fades. */
  popup(x, y, text, o = {}) {
    const { color = '#ffffff', size = 4, dur = 1.1, z = 3 } = o;
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 96;
    const c = cv.getContext('2d');
    c.font = '900 64px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 8;
    c.strokeStyle = 'rgba(0,0,0,0.75)';
    c.strokeText(text, 128, 50);
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 14;
    c.fillText(text, 128, 50);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
    const s = new THREE.Sprite(mat);
    s.scale.set(size, size * 0.375, 1);
    s.position.copy(this.view.P(x, y, z));
    s.renderOrder = 10;
    this.group.add(s);
    this.popups.push({ s, t: 0, dur, y0: s.position.y });
  }

  setTrails(on) {
    this.trailOn = on;
  }

  update(dt) {
    const g = 40;
    for (let k = 0; k < MAX; k++) {
      if (this.life[k] <= 0) {
        this.alp[k] = 0;
        continue;
      }
      this.life[k] -= dt;
      const j = k * 3;
      this.vel[j + 1] -= g * dt;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      if (this.pos[j + 1] < 0.1) {
        this.pos[j + 1] = 0.1;
        this.vel[j + 1] *= -0.35;
        this.vel[j] *= 0.8;
        this.vel[j + 2] *= 0.8;
      }
      const u = Math.max(0, this.life[k] / this.maxLife[k]);
      this.alp[k] = u;
      this.siz[k] = this.base[k] * (0.4 + 0.6 * u);
    }
    const geo = this.points.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const u = r.t / r.dur;
      if (u >= 1) {
        this.group.remove(r.m);
        r.m.geometry.dispose();
        r.m.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const e = 1 - Math.pow(1 - u, 3);
      r.m.scale.setScalar(0.1 + r.radius * e);
      r.m.material.opacity = (1 - u) * 0.9;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.t += dt;
      const u = p.t / p.dur;
      if (u >= 1) {
        this.group.remove(p.s);
        p.s.material.map.dispose();
        p.s.material.dispose();
        this.popups.splice(i, 1);
        continue;
      }
      p.s.position.y = p.y0 + u * 4;
      p.s.material.opacity = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
    }
  }

  clear() {
    this.life.fill(0);
    for (const r of this.rings) this.group.remove(r.m);
    for (const p of this.popups) this.group.remove(p.s);
    this.rings.length = 0;
    this.popups.length = 0;
  }
}
