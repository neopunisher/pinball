// Where the camera stands: the views a player can choose, those the game chooses itself, and the player's own turn and zoom
// on top of them. It needs the table's size, the balls and the game but no picture, so tools/checks/cameras.mjs can try it.
//
// A view is a function (view, dt) that says where the camera wants to be (camTarget), what it looks at (camLookTarget) and how
// fast it goes there (camSmooth: 4 is slow, 100 a cut). Plugins add their own with api.camera.addMode().
import * as THREE from 'three';

// how far the player may move the camera from where its view wants it
const NO_ORBIT = { yaw: 0, pitch: 0, zoom: 1 };
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2;
const PHI_MIN = 0.02; // angle from straight up: just short of looking straight down
const PHI_MAX = 1.36; // about 12 degrees above level

const SHORT = 500; // a window lower than this is a phone held sideways
const FOLLOW_TURN = 3.4; // radians a second: the follow camera's fastest turn
const HIDDEN = new Set(['drain', 'glass']); // views the game picks itself
const HALF = Math.tan((19 * Math.PI) / 180); // half the height of the picture at 1 cm from the camera

const mix = (a, b, k) => a + (b - a) * k;
/** 0 below a, 1 above b, and a gentle way between. */
const ease = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export class Cameras {
  constructor({ game, physics, layout }) {
    this.game = game;
    this.physics = physics;
    this.layout = layout;
    this.W = layout.width;
    this.L = layout.length;
    this.tilt = (layout.tiltDeg * Math.PI) / 180;
    this.t = 0;
    this.calm = false; // the player asked for less motion: nothing shakes, and the camera cuts where it would travel
    this.replay = null;
    this.screen = null; // the display in the backbox
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 600);
    const low = layout.flippers.filter((f) => f.y < layout.length / 3);
    this.bats = { x: (Math.min(...low.map((f) => f.x)) + Math.max(...low.map((f) => f.x))) / 2, y: Math.min(...low.map((f) => f.y)) }; // the middle of the lower flippers
    this.tiltGroup = new THREE.Group();
    this.tiltGroup.rotation.x = this.tilt;
    this.tiltGroup.updateMatrixWorld();

    this.camMode = 'player'; // what the player chose
    this.shot = 'player'; // the view that is on: that one, or one the game has picked
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.camTarget = new THREE.Vector3(0, 80, 80);
    this.camLookTarget = new THREE.Vector3(0, 0, -6);
    this.camSmooth = 100;
    this.camBall = null; // in a replay: the ball to watch
    this.seen = null; // the ball that watched() chose last
    this.along = null; // the same, while the view that is on goes along with it
    this.shakeAmt = 0;
    this.orbit = { ...NO_ORBIT }; // the player's own turn and tilt (radians) and distance
    this.orbitNow = { ...NO_ORBIT }; // on its way there
    this._sph = new THREE.Spherical();
    this._v = new THREE.Vector3();
    this.size = '';
    this.short = false;
    this.far = 1; // how much further from the ball the cameras stand on a narrow screen
    this.fits = new Map(); // where the cameras stand that show the whole table
    this.cameraModes = new Map(Object.entries(this.views()));
  }

  /** table (x, y, height) → field-local position */
  P(x, y, z = 0) {
    return new THREE.Vector3(x - this.W / 2, z, -(y - this.L / 2));
  }
  /** table-local → world position (through the tilt) */
  toWorld(v) {
    return this.tiltGroup.localToWorld(v.clone());
  }
  /** Both at once, into a vector there is. */
  put(v, x, y, z) {
    return v.set(x - this.W / 2, z, -(y - this.L / 2)).applyMatrix4(this.tiltGroup.matrixWorld);
  }

  views() {
    const tgt = new THREE.Vector3();
    // rides behind the ball and turns to face the way it is heading. The heading comes from how the ball
    // really moved, so ramps and rails count. Position and view turn as one, at a limited speed: a ball
    // that bounces straight back must not whip the picture round.
    const trail = { id: null, t: -9, since: 0, bx: 0, by: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, a: 0 }; // a: 0 = up the table, clockwise
    return {
      player: (v) => v.fitCamera('player', 53, 6, -4),
      top: (v) => v.fitCamera('top', 89, 0, -4),
      low: (v) => v.fitCamera('low', 28, 6, 8, 0.9),
      // ball's-eye view: down on the playfield just behind the ball, looking up the table. Harder, and prettier. When the
      // ball comes down, the camera is behind the flippers before it, and shows both of them
      ball: (v, dt) => {
        const b = v.watched();
        if (!b) return v.cameraModes.get('player')(v, dt);
        // aim where the ball will be when the camera gets there, and stand further back on a narrow screen, or it runs out of the picture
        const x = b.x + (b.vx || 0) / 8;
        const y = b.y + (b.vy || 0) / 8;
        const { bats } = v;
        const up = b.x > v.layout.laneX ? 1 : ease(32, 70, y);
        const back = 15 * v.far;
        const off = Math.max(24, 13 / (HALF * v.camera.aspect));
        v.put(v.camTarget, mix(bats.x, x * 0.9 + v.W * 0.05, up), mix(bats.y - off, y - back, up), mix(off * 0.6, 6.5 + (back - 15) * 0.5 + Math.max(0, b.z), up));
        v.put(v.camLookTarget, mix(bats.x + (x - bats.x) * 0.3, x, up), mix(Math.max(bats.y + 9, y * 0.8), y + 14, up), 1.5);
        v.camSmooth = b.id !== v.lastBall && b.x > v.layout.laneX ? 100 : 8; // a new ball lies on the plunger, behind this camera: cut to it
        v.lastBall = b.id;
      },
      // from above and behind, moving along with the ball, but never so low that the flippers are not in the picture
      chase: (v, dt) => {
        const b = v.watched();
        if (!b) return v.cameraModes.get('player')(v, dt);
        const x = b.x + b.vx * 0.2; // where it will be when the camera gets there
        const y = b.y + b.vy * 0.2;
        const lane = b.x > v.layout.laneX;
        const up = lane ? 1 : ease(35, 75, y);
        v.put(v.camLookTarget, mix(mix(v.bats.x, x, 0.3), x, up), lane ? y + 10 : Math.max(v.bats.y + 6, y + 10 * up), Math.max(0, b.z));
        v.camTarget.copy(v.camLookTarget).add(tgt.set(0, 26, 35).multiplyScalar(v.far * mix(1.15, 1, up)));
        v.camSmooth = 4.5;
      },
      follow: (v, dt) => {
        const b = v.watched();
        if (!b) return v.cameraModes.get('player')(v, dt);
        const z = Math.max(0, b.z);
        if (v.t - trail.t > 0.2) Object.assign(trail, { id: b.id, since: v.t, bx: b.x, by: b.y, x: b.x, y: b.y, z, vx: 0, vy: 0, a: 0 }); // just switched to it, or a new ball
        trail.t = v.t;
        const dx = b.x - trail.bx;
        const dy = b.y - trail.by;
        if (trail.id === b.id && dt > 0 && Math.hypot(dx, dy) < 15) { // further than that in a frame is a tunnel, not a roll
          const k = 1 - Math.exp(-9 * dt);
          trail.vx += (dx / dt - trail.vx) * k;
          trail.vy += (dy / dt - trail.vy) * k;
          const rests = b === v.physics.waiting; // on the plunger: the way is up the lane
          if (rests || Math.hypot(trail.vx, trail.vy) > 18) {
            const want = rests ? 0 : Math.atan2(trail.vx, trail.vy);
            const turn = Math.atan2(Math.sin(want - trail.a), Math.cos(want - trail.a));
            const most = FOLLOW_TURN * dt;
            trail.a += Math.min(most, Math.max(-most, turn * (1 - Math.exp(-6 * dt))));
          }
        }
        trail.id = b.id;
        trail.bx = b.x;
        trail.by = b.y;
        const k = 1 - Math.exp(-11 * dt);
        trail.x += (b.x + trail.vx / 11 - trail.x) * k; // where it will be by then
        trail.y += (b.y + trail.vy / 11 - trail.y) * k;
        trail.z += (z - trail.z) * k;
        const sx = Math.sin(trail.a);
        const sy = Math.cos(trail.a);
        // kept off the backbox and near the cabinet: short of room behind the ball, it goes up instead
        const want = 27 * v.far;
        const cx = Math.min(v.W * 1.2, Math.max(-v.W * 0.2, trail.x - sx * want));
        const cy = Math.min(v.L - 3, Math.max(-22, trail.y - sy * want));
        const back = Math.hypot(trail.x - cx, trail.y - cy);
        v.put(v.camTarget, cx, cy, trail.z + 19 * v.far + (want - back) * 0.8);
        v.put(v.camLookTarget, trail.x + sx * 10, trail.y + sy * 10, trail.z);
        v.camSmooth = 4 + 40 * Math.min(1, (v.t - trail.since) / 0.8); // glide in from the last camera, then hold on
      },
      cinema: (v) => {
        const a = Math.sin(v.t * 0.12) * 1.9; // to and fro: all the way round would show the back of the backbox
        v.camTarget.set(Math.sin(a) * 105, 64 + Math.sin(a * 1.7) * 17, Math.cos(a) * 98).multiplyScalar(v.far);
        v.camLookTarget.set(0, 0, -6);
        v.camSmooth = 1.5;
      },
      // a replay: a fixed camera down between the flippers that watches the ball come at you
      drain: (v) => {
        const b = v.watched();
        v.put(v.camTarget, v.W * 0.46, -13, 17); // high enough that the playfield art still reads (a grazing view only shows reflections)
        if (b) v.put(v.camLookTarget, b.x, b.y, 1);
        else v.put(v.camLookTarget, v.W * 0.46, 20, 0);
        v.camSmooth = 9;
      },
      // up to the display, when a player enters initials or the match is drawn: no ball is in play then
      glass: (v) => {
        const tan = Math.tan((v.camera.fov * Math.PI) / 360);
        const far = Math.max(24 / tan, 36 / (tan * v.camera.aspect)); // so that the picture holds 72 cm of its width and 48 of its height
        v.screen.getWorldPosition(v.camLookTarget);
        v.camTarget.copy(v.camLookTarget).add(tgt.set(0, 0.45, 0.89).multiplyScalar(far)); // from so high that no toy at the top of the table is in the way
        v.camLookTarget.y += v.short ? 3 : 1; // so low in the picture that the page's own line has room above it
      },
    };
  }

  /** Where a place on the table is on the page (px), or null if it is behind the camera. */
  onScreen(x, y, z = 0) {
    const cam = this.camera;
    cam.updateMatrixWorld();
    const p = this.put(this._v, x, y, z).applyMatrix4(cam.matrixWorldInverse);
    if (p.z > -cam.near) return null;
    p.applyMatrix4(cam.projectionMatrix);
    const r = this.el.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  /**
   * For views that go along with a ball: the one to look at, which will not leave the picture. The same as before, unless
   * another is much nearer to the drain. One that waits, in the lane or in a hole, counts last.
   */
  watched() {
    let best = this.camBall;
    let least = Infinity;
    if (!best) {
      for (const b of this.physics.balls) {
        const n = b.y + (b.x > this.layout.laneX ? 1000 : 0) + (b.held || b.z < -1 ? 2000 : 0) - (b === this.seen ? 20 : 0);
        if (n < least) [best, least] = [b, n];
      }
    }
    return (this.along = this.seen = best);
  }
  /** A ball that is about to leave the picture turns the camera with it. */
  hold({ x, y, z }) {
    const cam = this.camera;
    cam.updateMatrixWorld();
    const p = this.put(this._v, x, y, Math.max(0, z)).applyMatrix4(cam.matrixWorldInverse);
    if (p.z > -4) return; // beside or behind the camera
    const over = (t, most) => Math.atan(t) - Math.atan(Math.min(most, Math.max(-most, t)));
    const side = over(p.x / -p.z, HALF * cam.aspect * 0.86);
    const up = over(p.y / -p.z, HALF * 0.86);
    cam.rotateY(-side);
    cam.rotateX(up);
  }

  cameraList() {
    return [...this.cameraModes.keys()].filter((k) => !HIDDEN.has(k));
  }
  setCameraMode(name) {
    if (!this.cameraModes.has(name)) return;
    this.camMode = name;
    this.camSmooth = 4;
    this.resetOrbit(); // a camera you pick starts from its own angle
  }
  cycleCamera() {
    const l = this.cameraList();
    this.setCameraMode(l[(l.indexOf(this.camMode) + 1) % l.length]);
    return this.camMode;
  }
  /** Turn and tilt the camera around what it looks at (radians). */
  orbitBy(yaw, pitch = 0) {
    this.orbit.yaw += yaw;
    this.orbit.pitch += pitch;
  }
  /** Move closer (factor < 1) or further away (factor > 1). */
  zoomBy(factor) {
    this.orbit.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.orbit.zoom * factor));
  }
  resetOrbit() {
    this.orbitNow.yaw = Math.atan2(Math.sin(this.orbitNow.yaw), Math.cos(this.orbitNow.yaw)); // go back the short way round
    Object.assign(this.orbit, NO_ORBIT);
  }
  shake(amt = 1) {
    if (!this.calm) this.shakeAmt = Math.min(2.5, this.shakeAmt + amt);
  }

  /** The picture is w by h pixels from now on. */
  frame(w, h) {
    if (this.size === `${w} x ${h}`) return; // only the resolution is new
    this.size = `${w} x ${h}`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.short = h < SHORT;
    this.far = Math.max(1, 1.15 / this.camera.aspect);
    this.fits.clear();
    this.camSmooth = 100;
  }

  /**
   * Place the camera `elevDeg` above level, looking at a spot `up` cm above and `back` cm in front of the middle of the table,
   * as near as it can be with all of the table in the picture.
   */
  fitCamera(name, elevDeg, up, back, margin = 1) {
    let fit = this.fits.get(name);
    if (!fit) {
      // On a phone held sideways the display could not be read anyway: without it, and looking at whatever spot lets the
      // camera come nearest, the ball is a good deal larger.
      const spots = this.short ? Array.from({ length: 30 }, (_, i) => back - 10 + i) : [back];
      for (const z of spots) {
        const f = this.findFit(elevDeg, new THREE.Vector3(0, up, z), this.short ? 1.1 : margin);
        if (!fit || f.far < fit.far) fit = f;
      }
      this.fits.set(name, fit);
    }
    this.camTarget.copy(fit.at);
    this.camLookTarget.copy(fit.look);
  }
  findFit(elevDeg, look, margin, more = []) {
    const el = (elevDeg * Math.PI) / 180;
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el)); // from what it looks at to the camera
    const { W, L } = this;
    const pts = [[0, 0], [W, 0], [0, L - W / 2], [W, L - W / 2], [W / 2, L]].map(([x, y]) => this.toWorld(this.P(x, y, 0))).concat(more);
    const glass = this.short ? 1 : 30; // how much of the backbox
    for (const k of [-1, 1]) pts.push(new THREE.Vector3(k * (W / 2 + 4), (L / 2) * Math.sin(this.tilt) + glass, -(L / 2) * Math.cos(this.tilt) - (this.short ? 0 : 6)));
    const eye = this.camera.clone();
    const fits = (d) => {
      eye.position.copy(look).addScaledVector(dir, d);
      eye.lookAt(look);
      eye.updateMatrixWorld(true);
      return pts.every((p) => {
        this._v.copy(p).project(eye);
        return this._v.z < 1 && Math.abs(this._v.x) <= 0.9 * margin && Math.abs(this._v.y) <= 0.86 * margin;
      });
    };
    let lo = 30;
    let hi = 400;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    return { look, far: hi, at: look.clone().addScaledVector(dir, hi) };
  }

  updateCamera(dt) {
    const cam = this.camera;
    const { entry, state } = this.game;
    const shot = this.screen && !this.replay && (entry || state.mode === 'over') ? 'glass' : this.camMode;
    if (shot !== this.shot) {
      if (shot === 'glass' || this.shot === 'glass') this.camSmooth = this.calm ? 100 : Math.max(this.camSmooth === 100 ? 100 : 0, 2.5);
      this.shot = shot;
    }
    this.along = null;
    this.cameraModes.get(shot)?.(this, dt);
    this.flight?.(dt, shot); // a ball flies out of the picture: see parts/flights.js
    const snap = this.camSmooth >= 100;
    const k = snap ? 1 : 1 - Math.exp(-this.camSmooth * dt);
    this.camPos.lerp(this.camTarget, k);
    this.camLook.lerp(this.camLookTarget, k);
    if (snap) this.camSmooth = 5;
    cam.position.copy(this.camPos);
    this.applyOrbit(cam.position, snap ? 1 : 1 - Math.exp(-16 * dt));
    if (this.shakeAmt > 0.001) { // a cabinet trembles at about 11 Hz
      const s = this.shakeAmt * 0.25;
      cam.position.x += Math.sin(this.t * 71) * s;
      cam.position.y += Math.sin(this.t * 83 + 1) * s;
      cam.position.z += Math.sin(this.t * 64 + 2) * s;
      this.shakeAmt *= Math.exp(-9 * dt);
    }
    cam.lookAt(this.camLook);
    if (this.along) this.hold(this.along);
  }
  /** Swing `pos` around the look point by the player's orbit. The shots that the game picks itself stay as they are. */
  applyOrbit(pos, k) {
    const now = this.orbitNow;
    const goal = HIDDEN.has(this.shot) ? NO_ORBIT : this.orbit;
    now.yaw += (goal.yaw - now.yaw) * k;
    now.pitch += (goal.pitch - now.pitch) * k;
    now.zoom += (goal.zoom - now.zoom) * k;
    // stay above the cabinet and short of straight down (a mode that is already lower keeps its own height)
    const clamp = (pitch, phi) => phi - Math.min(Math.max(PHI_MAX, phi), Math.max(Math.min(PHI_MIN, phi), phi - pitch));
    // the player's tilt is limited by where the mode wants the camera, not by where it is on its way there
    if (goal === this.orbit) goal.pitch = clamp(goal.pitch, this._sph.setFromVector3(this._v.subVectors(this.camTarget, this.camLookTarget)).phi);
    const s = this._sph.setFromVector3(pos.sub(this.camLook));
    s.phi -= clamp(now.pitch, s.phi);
    s.theta += now.yaw;
    s.radius *= now.zoom;
    pos.setFromSpherical(s).add(this.camLook);
  }
}
