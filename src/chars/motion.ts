// Motion for a Person, posed in code every frame (no clips). Feet are planted in the world: a foot
// that is down keeps its ground point while the body passes over it, the stride is as long as the
// ground covered (bible 8.2), each foot reads its own ground height and normal (8.4), and the legs
// are a closed-form two-bone solve. On top: lean from speed and acceleration, a landing spring, a
// run bounce, counter-turning hips and shoulders, breath and weight shift, gaze (8.1), and the ride
// and weapon poses the game uses. Pure bone work: nothing here touches the renderer.
import { wrapAngle } from '../core/noise';
import * as THREE from 'three';
import { clamp, lerp, sm, v3, type V3 } from './build';
import { HUNTER, type Person } from './person';

export type Hold = null | 'bow' | 'pistol' | 'rifle';
const fingerFlex = [['index',.86,.93,.59],['grip',.99,1.04,.66],['ring',1.04,1.09,.70],['little',1.09,1.1,.71]] as const;
export type Ride = null | 'hang' | 'paddle' | 'sit' | 'stand' | /** in a saddle: the pose's origin is 0.55 m under the seat (src/game/mount.ts riderFeet) */ 'astride';
export interface MotionIn {
  dt: number; pos: V3; /** facing wanted: forward is (sin yaw, 0, cos yaw) */ yaw: number; vel: V3;
  grounded: boolean; crouch: boolean; swimming: boolean; ride: Ride; hold: Hold;
  /** 0 to 1 through a climb over a log or low wall; absent or negative otherwise */ climb?: number;
  /** where the player looks: yaw as above, pitch up */ look: { yaw: number; pitch: number } | null;
  /** ground height under (x, z) near yHint; writes the normal when asked */ ground: (x: number, z: number, yHint: number, n?: V3) => number;
  /** hands placed by the caller (enemy people, src/world/personrig.ts), [left, right]; they win over every other hand target */ hands?: readonly (HandAim | null)[];
  /** a last pose laid over the bones before they go to the world (enemy people: recoil, flinch, the fall) */ post?: (b: Record<string, THREE.Bone>, root: THREE.Object3D) => void;
}
/** A hand where the caller wants it, in the body's own frame (x left, y up, z forward, from the feet): the wrist, the elbow's pole, the hand's rotation; k blends it in, curl closes the fingers */
export interface HandAim { p: V3; pole: V3; q: THREE.Quaternion; k: number; curl: number }
interface Foot { s: number; down: boolean; x: number; y: number; z: number; yaw: number; n: V3; lx: number; ly: number; lz: number; lyaw: number; tau: number; step: boolean; pitch: number; cx: number; cy: number; cz: number; ex: number; ez: number; a: V3 }

/** Critically damped spring (Holden): state [x, v] toward goal. */
export function spring(s: [number, number], goal: number, half: number, dt: number): number {
  const y = (4 * 0.6931 / Math.max(half, 1e-4)) / 2, j0 = s[0] - goal, j1 = s[1] + j0 * y, e = Math.exp(-y * dt);
  s[0] = e * (j0 + j1 * dt) + goal; s[1] = e * (s[1] - j1 * y * dt); return s[0];
}
const ease = (t: number): number => t * t * (3 - 2 * t);
const _m = new THREE.Matrix4(), _x = v3(), _y = v3(), _z = v3(), _a = v3(), _b = v3(), _c = v3(), _d = v3(), _e = v3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const UP = v3(0, 1, 0), QI = new THREE.Quaternion(), GRIP = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), -Math.PI / 2), _an = v3();
/** rotation whose -y runs along `a` and whose z leans toward `p` */
function frame(a: V3, p: V3, out: THREE.Quaternion): THREE.Quaternion {
  _y.copy(a).negate().normalize(); _z.copy(p).addScaledVector(_y, -p.dot(_y)); if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z); _z.normalize();
  _x.crossVectors(_y, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

export class Animator {
  /** feet: world position of the sole under each ankle, for contact shadows and checks */
  readonly feet: Foot[] = [];
  yaw = 0; phase = 0; speed = 0; moving = false; time = 0;
  /** A companion with a shorter stride takes more steps to cover the same ground. */
  cadence = 1;
  /** how far the bearing foot's ground point crept while planted, and the ground covered meanwhile */
  slide = 0; travel = 0;
  /** head forward and position in the world after the last update (the hood's shade and the cloak read them) */
  readonly headFwd = v3(0, 0, 1);
  private readonly P: Person; private readonly b: Record<string, THREE.Bone>;
  private first = true; private wasGround = true; private readonly last = v3();
  private readonly acc = v3(); private readonly vPrev = v3();
  private readonly sLean: [number, number] = [0, 0]; private readonly sRoll: [number, number] = [0, 0]; private readonly sHip: [number, number] = [0, 0];
  private readonly slingSwing: [number, number] = [0, 0];
  private readonly slingPitch: [number, number] = [0, 0];
  private readonly settle: [number, number] = [0, 0];
  private readonly land: [number, number] = [0, 0]; private readonly sAir: [number, number] = [0, 0]; private readonly sCrouch: [number, number] = [0, 0]; private readonly sRun: [number, number] = [0, 0];
  private readonly sHold: [number, number] = [0, 0]; private readonly sRide: [number, number] = [0, 0]; private readonly sSwim: [number, number] = [0, 0];
  private readonly sHeadY: [number, number] = [0, 0]; private readonly sHeadP: [number, number] = [0, 0]; private readonly sTip: [number, number] = [0, 0]; private readonly sTipX: [number, number] = [0, 0];
  private gaze = 0; private gazeP = 0; private glance = 0; private glanceT = 2; private blink = 0; private blinkT = 3; private shiftT = 5; private shift = 1; private readonly sShift: [number, number] = [1, 0];
  private ride: Ride = null; private hold: Hold = null; private climb = -1; private yawRate = 0; private vy = 0; private readonly speeds = [0, 0, 0];
  private readonly rq: Record<string, THREE.Quaternion> = {};
  private readonly rootQ = new THREE.Quaternion(); private readonly hipP = v3(); private readonly hipQ = new THREE.Quaternion();
  private readonly chP = v3(); private readonly chQ = new THREE.Quaternion();
  readonly knee = [v3(), v3()];

  constructor(person: Person) {
    this.P = person; this.b = person.bone;
    // The figures in a gathering should not blink in unison.
    const phase = Math.abs(Math.sin(person.look.face.jaw * 47 + person.look.face.eye * 107));
    this.blinkT = 1.05 + 2.36 * phase;
    this.glanceT = .74 + 1.43 * (1 - phase);
    for (const s of [1, -1]) this.feet.push({ s, down: true, x: 0, y: 0, z: 0, yaw: 0, n: v3(0, 1, 0), lx: 0, ly: 0, lz: 0, lyaw: 0, tau: 1, step: false, pitch: 0, cx: 0, cy: 0, cz: 0, ex: 0, ez: 0, a: v3() });
    const S = person.skel, fw = v3(0, 0, 1);
    for (const n of ['L', 'R']) for (const [a, c] of [['thigh', 'shin'], ['shin', 'foot'], ['upper', 'fore'], ['fore', 'hand']]) {
      this.rq[a + n] = frame(_a.copy(S.at(c + n)).sub(S.at(a + n)), a === 'upper' || a === 'fore' ? _b.set(0, 0, -1) : fw, new THREE.Quaternion()).invert();
    }
  }

  /** forget the feet and springs (teleports, first frame) */
  reset(): void { this.first = true; }

  update(i: MotionIn): void {
    const dt = Math.max(1e-4, i.dt), b = this.b, P = this.P, D = P.dim; this.time += dt; const t = this.time;
    if (this.first || this.last.distanceTo(i.pos) > 3) { this.yaw = i.yaw; this.vPrev.copy(i.vel); this.first = true; }
    this.last.copy(i.pos);
    // ---- what the body is doing
    const sp0 = Math.hypot(i.vel.x, i.vel.z); this.speeds.shift(); this.speeds.push(sp0);
    const sorted = [...this.speeds].sort((a, c) => a - c), speed = this.first ? sp0 : sorted[1]; this.speed = speed;
    const k = 1 - Math.exp(-dt / 0.09); this.acc.x += ((i.vel.x - this.vPrev.x) / dt - this.acc.x) * k; this.acc.z += ((i.vel.z - this.vPrev.z) / dt - this.acc.z) * k; this.vPrev.copy(i.vel); this.vy = i.vel.y;
    const dy = wrapAngle(i.yaw - this.yaw), turn = dy * (1 - Math.exp(-12 * dt)); this.yaw += turn; this.yawRate = turn / dt;
    const yaw = this.yaw, F = _a.set(Math.sin(yaw), 0, Math.cos(yaw)).clone(), L = v3(Math.cos(yaw), 0, -Math.sin(yaw));
    const cl = i.climb !== undefined && i.climb >= 0 ? Math.min(1, i.climb) : -1, climbing = cl >= 0; this.climb = cl;
    const ride = i.ride, free = !!ride || i.swimming || climbing, air = spring(this.sAir, i.grounded || free ? 0 : 1, 0.05, dt);
    const run = spring(this.sRun, sm(2.2, 5.2, speed), 0.08, dt), sprint = sm(5.8, 7.4, speed), cr = spring(this.sCrouch, i.crouch && !ride ? 1 : 0, 0.09, dt);
    const swim = spring(this.sSwim, i.swimming ? 1 : 0, 0.15, dt), rideK = spring(this.sRide, ride && ride !== 'stand' ? 1 : 0, 0.12, dt), holdK = spring(this.sHold, i.hold ? 1 : 0, 0.08, dt);
    if (ride) this.ride = ride; if (i.hold) this.hold = i.hold;
    const moving = speed > 0.25 && i.grounded && !free;
    const tx = speed > 0.05 ? i.vel.x / sp0 || 0 : F.x, tz = speed > 0.05 ? i.vel.z / sp0 || 0 : F.z;   // travel direction
    // ---- the gait clock: cadence from speed, the stride as long as the ground covered
    const hz = this.cadence * (1.0 + 0.185 * Math.min(speed, 7.6));
    const reach = 0.74 - 0.04 * run, duty = moving ? clamp((reach * hz) / speed, 0.2, 0.62) : 0.6, S = moving ? (speed * duty) / hz : 0;
    if (moving && !this.moving) this.phase = 0.76;
    if (moving) this.phase = (this.phase + hz * dt) % 1;
    this.moving = moving;
    P.root.position.copy(i.pos); P.root.rotation.set(0, yaw, 0); this.rootQ.setFromAxisAngle(UP, yaw);
    const gy = (x: number, z: number, n?: V3) => { const h = i.ground(x, z, i.pos.y, n); return Math.abs(h - i.pos.y) > 0.5 ? (n?.set(0, 1, 0), i.pos.y) : h; };
    const width = lerp(0.1, 0.06, run);
    const ranger = P.look === HUNTER;
    const rest = ranger ? spring(this.settle, i.hands || moving || !i.grounded || free ? 0 : (1-holdK)*(1-cr),.09,dt) : 0;
    // ---- feet
    for (let fi = 0; fi < 2; fi++) {
      const f = this.feet[fi], o = this.feet[1 - fi], s = f.s;
      const mx = i.pos.x + L.x * s * width + F.x * s * rest * .11, mz = i.pos.z + L.z * s * width + F.z * s * rest * .11;
      if (this.first) { f.down = !free && i.grounded; f.x = mx; f.z = mz; f.y = gy(mx, mz, f.n); f.yaw = yaw + s * 0.12; f.tau = 1; f.step = false; f.cx = f.x; f.cy = f.y; f.cz = f.z; f.pitch = 0; }
      if (free || !i.grounded) { f.down = false; f.step = false; f.tau = 1; continue; }
      if (!this.wasGround) { f.down = true; f.x = clamp(f.cx, mx - 0.25, mx + 0.25); f.z = clamp(f.cz, mz - 0.25, mz + 0.25); f.y = gy(f.x, f.z, f.n); f.yaw = yaw + s * 0.12; f.pitch = 0; }
      const lift = (T: number) => { f.down = false; f.lx = f.x; f.ly = f.y; f.lz = f.z; f.lyaw = f.yaw; f.tau = 0; f.step = T > 0; };
      if (moving) {
        const sp = (this.phase - (fi ? 0.75 : 0.25) + 2) % 1, st = sp < duty; f.step = false;
        if (st && !f.down) { f.down = true; f.x = f.cx; f.z = f.cz; f.y = gy(f.x, f.z, f.n); f.yaw = yaw + s * 0.1; }
        if (!st && f.down) lift(0);
        if (f.down) {
          const u = sp / duty;   // the foot rolls: heel strike, flat, then up onto the ball
          f.pitch = u < 0.14 ? 0.32 * (1 - run * 0.7) * (1 - u / 0.14) : u > 0.58 ? -ease((u - 0.58) / 0.42) * (0.6 + 0.25 * run) : 0;
        } else {
          const rem = Math.max(1e-3, (1 - sp) / hz); f.tau = Math.min(1, f.tau + dt * (1 - f.tau) / rem);
          const lead = (0.38 - 0.08 * run) * S, e = ease(f.tau);
          const ax = i.pos.x + i.vel.x * rem + tx * lead + L.x * s * width, az = i.pos.z + i.vel.z * rem + tz * lead + L.z * s * width;
          f.cx = lerp(f.lx, ax, e); f.cz = lerp(f.lz, az, e);
          const h = (0.045 + 0.2 * run + 0.12 * sprint) * Math.sin(Math.PI * f.tau ** 0.7);
          f.cy = lerp(f.ly, gy(ax, az), e) + h;
          f.pitch = lerp(-(0.6 + 0.25 * run), 0.32 * (1 - run * 0.7), f.tau * f.tau) - (0.5 * run + 0.3 * sprint) * Math.sin(Math.PI * f.tau);
          f.yaw = yaw + s * 0.1;
        }
      } else if (!f.down) {
        // settle: the foot in the air comes down on its mark in one short step
        f.tau = Math.min(1, f.tau + dt / (f.step ? 0.22 : 0.16)); const e = ease(f.tau);
        f.cx = lerp(f.lx, mx, e); f.cz = lerp(f.lz, mz, e); f.cy = lerp(f.ly, gy(mx, mz), e) + 0.05 * Math.sin(Math.PI * f.tau); f.yaw = f.lyaw + wrapAngle(yaw + s * 0.12 - f.lyaw) * e; f.pitch *= 1 - e;
        if (f.tau >= 1) { f.down = true; f.step = false; f.x = mx; f.z = mz; f.y = gy(mx, mz, f.n); f.pitch = 0; }
      } else {
        f.pitch *= Math.exp(-dt * 14);
        const off = Math.hypot(f.x - mx, f.z - mz), oo = Math.hypot(o.x - (i.pos.x - L.x * s * width), o.z - (i.pos.z - L.z * s * width));
        if (o.down && (off > 0.09 || Math.abs(wrapAngle(f.yaw - yaw - s * 0.12)) > 0.55) && (off >= oo || fi === 0)) lift(1);
      }
      if (f.down) { f.cx = f.x; f.cy = f.y; f.cz = f.z; }
      // the ankle over its ground point, rolled about the heel or the ball
      const up = f.down ? f.n : UP, c = Math.cos(f.yaw), sn = Math.sin(f.yaw), pitch = f.pitch;
      _x.set(sn, 0, c).addScaledVector(up, -(up.x * sn + up.z * c)).normalize();   // the foot's forward on its ground
      const z0 = f.down ? (pitch > 0 ? -0.07 : 0.12) : 0, cz = Math.cos(pitch), sz = Math.sin(pitch), az = -z0, ay = D.ankle;
      f.a.set(f.cx, f.cy, f.cz).addScaledVector(_x, z0 + az * cz - ay * sz).addScaledVector(up, az * sz + ay * cz);
    }
    this.wasGround = i.grounded && !free;
    // ---- the pelvis
    const b0 = P.skel.at('hips'), hips = b.hips;
    const breath = Math.sin(t * 1.7), idle = (1 - sm(0.2, 1.2, speed)) * (1 - air) * (1 - rideK) * (1 - swim);
    this.shiftT -= dt; if (this.shiftT <= 0) { this.shiftT = 7 + 4 * Math.sin(t * 12.9898) ** 2; this.shift = -this.shift; }
    const shift = spring(this.sShift, this.shift, 0.45, dt) * idle;
    const ph2 = this.phase * Math.PI * 2, gait = moving ? 1 : 0;
    const fwdAcc = this.acc.x * F.x + this.acc.z * F.z, sideAcc = this.acc.x * L.x + this.acc.z * L.z;
    const lean = spring(this.sLean, (0.05 + 0.1 * run + 0.1 * sprint) * gait + clamp(fwdAcc * 0.011, -0.2, 0.24) * (1 - air), 0.1, dt);
    const roll = spring(this.sRoll, clamp(-this.yawRate * speed * 0.014 - sideAcc * 0.006, -0.22, 0.22), 0.12, dt);
    this.land[1] += (-this.land[0] * 120 - this.land[1] * 14) * dt; this.land[0] = clamp(this.land[0] + this.land[1] * dt, -0.34, 0.06);
    const T = 0.5 / Math.max(hz, 2), u = (this.phase * 2 + 1.5 - duty) % 1, bounce = moving ? run * 0.55 * 9.81 * T * T * 0.25 * (4 * u * (1 - u) - 0.5) : 0;
    let hy = b0.y - 0.3 * cr - 0.035 * run * gait + bounce + this.land[0] - 0.012 * idle * (1 + 0.3 * breath);
    const hipYaw = gait * (0.11 + 0.07 * run) * Math.sin(ph2 - Math.PI), hipRoll = gait * 0.05 * Math.cos(ph2 - Math.PI) + shift * 0.045;
    const hx = shift * 0.034 + gait * 0.014 * (1 - run) * Math.sin(ph2 - Math.PI * 0.5), hz0 = -0.02 * cr;
    // the planted legs set how high the pelvis may ride: it drops as far as they need, a hand's width at most, more on a bank
    const hy0 = hy;
    if (!free && i.grounded) for (const f of this.feet) {
      if (!f.down) continue;
      const jx = i.pos.x + L.x * (f.s * 0.092 + hx) + F.x * hz0, jz = i.pos.z + L.z * (f.s * 0.092 + hx) + F.z * hz0, dh = Math.hypot(f.a.x - jx, f.a.z - jz), lm = (D.thigh + D.shin) * 0.994;
      const top = f.a.y + Math.sqrt(Math.max(0.04, lm * lm - dh * dh)) - i.pos.y + (b0.y - D.hipY);
      hy = Math.min(hy, Math.max(top, hy0 - 0.12 - clamp(i.pos.y - f.cy, 0, 0.25)));
    }
    hy = this.first ? (this.sHip[0] = hy, this.sHip[1] = 0, hy) : spring(this.sHip, hy, 0.035, dt);
    hips.position.set(hx, hy, hz0);
    let hpitch = lean * 0.4 + 0.3 * cr, sway = 0;
    // ---- spine, chest
    const sp = b.spine, ch = b.chest, cy0 = gait * (0.16 + 0.1 * run) * Math.sin(ph2 - Math.PI);
    sp.rotation.set(lean * 0.3 + 0.2 * cr + 0.006 * breath, -hipYaw * 0.7, -hipRoll * 0.6 + roll * 0.4, 'YXZ');
    ch.rotation.set(lean * 0.3 + 0.1 * cr - 0.014 * breath * (1 + idle), -hipYaw * 0.3 - cy0, -hipRoll * 0.7 + roll * 0.3, 'YXZ');
    for (const n of ['L', 'R']) b['clav' + n].rotation.set(0, 0, (n === 'L' ? 1 : -1) * 0.02 * breath * idle);
    if (ranger) {
      ch.rotation.y += rest * (.15 + .028 * breath);
      ch.rotation.z -= rest * .04;
      b.clavL.rotation.z += rest * .08;
      // The rifle rocks about the suspension point where the strap goes taut.
      b.sling.rotation.z = spring(this.slingSwing,clamp(-.004*sideAcc + .023*run*Math.sin(ph2),-.12,.12),.083,dt);
      b.sling.rotation.x = spring(this.slingPitch,clamp(.002*fwdAcc - .12*this.land[0] + .014*run*Math.cos(2*ph2),-.012,.065),.06,dt);
    }
    // ---- free poses of the pelvis: swimming and rides
    if (swim > 0.01) { const prone = 0.45 + 0.85 * sm(0.3, 1.6, speed); hpitch = lerp(hpitch, prone, swim); hips.position.y = lerp(hips.position.y, 0.93 + 0.03 * Math.sin(t * 2.2), swim); }
    if (rideK > 0.01) {
      const r = this.ride; sway = Math.sin(t * 1.7) * 0.07;
      if (r === 'hang') { hpitch = lerp(hpitch, 0.14 + sway, rideK); hips.position.y = lerp(hips.position.y, b0.y + 0.01, rideK); }
      else if (r === 'paddle') { hpitch = lerp(hpitch, 0.16, rideK); hips.position.set(0, lerp(hips.position.y, 0.5, rideK), lerp(hz0, -0.05, rideK)); }
      else if (r === 'sit') { hpitch = lerp(hpitch, 0.3, rideK); hips.position.set(0, lerp(hips.position.y, 0.46, rideK), lerp(hz0, -0.12, rideK)); }
      else if (r === 'astride') { hpitch = lerp(hpitch, 0.1, rideK); hips.position.set(0, lerp(hips.position.y, 0.66, rideK), lerp(hz0, 0, rideK)); }
    }
    if (climbing) { hpitch += 0.5 * Math.sin(Math.PI * Math.min(1, cl * 1.25)); hips.position.y -= 0.14 * Math.sin(Math.PI * cl); }   // over the top on the hands, folded at the waist
    hips.rotation.set(hpitch, hipYaw, hipRoll + roll * 0.3, 'YXZ');
    this.hipP.copy(hips.position).applyQuaternion(this.rootQ).add(i.pos); this.hipQ.copy(this.rootQ).multiply(hips.quaternion);
    // ---- legs
    for (let fi = 0; fi < 2; fi++) {
      const f = this.feet[fi], n = fi ? 'R' : 'L', s = f.s;
      const Hw = _a.copy(b['thigh' + n].position).applyQuaternion(this.hipQ).add(this.hipP), A = _b, up = _c.set(0, 1, 0), pole = _d;
      let pitch = f.pitch, fyaw = f.yaw, bodyFrame = false;
      if (free || !i.grounded || air > 0.02) {
        // feet that follow the body: in the air, in the water, on a ride
        const r = this.ride, tp = _e; let m = air; pitch = -0.5;
        if (swim > 0.5) { const kk = Math.sin(t * 6.5 + fi * Math.PI); tp.set(s * 0.1, 0.12 + 0.02 * kk, -0.72 + 0.1 * kk).applyAxisAngle(_x.set(1, 0, 0), hpitch - 1.3).add(_x.set(0, hips.position.y - 0.05, 0)); pitch = -1.1; m = 1; }
        else if (rideK > 0.5 && r === 'hang') { tp.set(s * 0.09, fi ? 0.24 : 0.15, (fi ? -0.2 : 0.06) + sway * 0.6); m = 1; }
        else if (rideK > 0.5 && r === 'paddle') { tp.set(s * 0.12, 0.1, -0.24); pitch = -1.25; m = 1; }
        else if (rideK > 0.5 && r === 'sit') { tp.set(s * 0.14, D.ankle, 0.2); pitch = 0; m = 1; }
        else if (rideK > 0.5 && r === 'astride') { tp.set(s * 0.34, 0.06 + D.ankle, 0.1); pitch = 0.12; m = 1; }   // heels down in the irons, either side of the barrel
        else if (climbing) { const up = Math.sin(Math.PI * cl); if (fi === 0) { tp.set(s * 0.12, D.ankle + 0.42 * up, 0.12 + 0.2 * up); pitch = -0.2 * up; } else { tp.set(s * 0.1, D.ankle + 0.3 * sm(0.35, 0.8, cl) * (1 - sm(0.8, 1, cl)), -0.3 * up); pitch = -0.7 * up; } m = 1; }
        else if (free) { tp.set(s * 0.105, D.ankle, 0); pitch = 0; m = 1; }
        else { const fall = sm(2.5, -3, this.vy), lead = fi ? -1 : 1; tp.set(s * 0.1, hips.position.y - lerp(fi ? 0.74 : 0.6, 0.83, fall), lerp(lead * 0.2 + 0.04, lead * 0.07 + 0.03, fall)); pitch = lerp(-0.7, -0.25, fall); }
        tp.applyQuaternion(this.rootQ).add(i.pos);
        if (m >= 1 || this.first) { A.copy(tp); } else { A.set(f.cx, f.cy + D.ankle, f.cz).lerp(tp, m); }
        if (!free) { f.cx = A.x; f.cz = A.z; f.cy = A.y - D.ankle; }
        fyaw = yaw + s * 0.1; bodyFrame = true;
      } else {
        A.copy(f.a);
      }
      // the knee points where the foot does, a little outward; more when crouched
      const kyaw = fyaw + s * (0.1 + 0.3 * cr + (rideK > 0.5 && this.ride === 'sit' ? 0.25 : 0) + (rideK > 0.5 && this.ride === 'astride' ? 0.55 : 0));
      pole.set(Math.sin(kyaw), bodyFrame && rideK > 0.5 && this.ride === 'paddle' ? -0.9 : 0.15, Math.cos(kyaw));
      const dv = _e.copy(A).sub(Hw), dist0 = dv.length(), l1 = D.thigh, l2 = D.shin, d = clamp(dist0, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.9985);
      dv.multiplyScalar(1 / Math.max(dist0, 1e-5));
      if (f.down && this.moving) { const ex = dv.x * (dist0 - d), ez = dv.z * (dist0 - d); this.slide += Math.hypot(ex - f.ex, ez - f.ez); f.ex = ex; f.ez = ez; } else { f.ex = 0; f.ez = 0; }
      const cosR = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinR = Math.sqrt(1 - cosR * cosR);
      pole.addScaledVector(dv, -pole.dot(dv)).normalize();
      const K = this.knee[fi].copy(Hw).addScaledVector(dv, l1 * cosR).addScaledVector(pole, l1 * sinR), An = _an.copy(Hw).addScaledVector(dv, d);
      const th = b['thigh' + n], sh = b['shin' + n], ft = b['foot' + n];
      const qT = frame(_y.copy(K).sub(Hw), pole, _q).multiply(this.rq['thigh' + n]).clone();
      th.quaternion.copy(this.hipQ).invert().multiply(qT);
      const qS = frame(_y.copy(An).sub(K), pole, _q2).multiply(this.rq['shin' + n]).clone();
      sh.quaternion.copy(qT).invert().multiply(qS);
      b['knee' + n].quaternion.copy(QI).slerp(sh.quaternion, 0.5);
      // the foot: flat on its ground, turned to its heading, rolled by the gait
      const fu = bodyFrame ? UP : (f.down ? f.n : UP), cf = Math.cos(fyaw), sf = Math.sin(fyaw);
      const f0 = _y.set(sf, 0, cf).addScaledVector(fu, -(fu.x * sf + fu.z * cf)).normalize(), lat = _z.crossVectors(fu, f0);
      const fz = v3().copy(f0).multiplyScalar(Math.cos(pitch)).addScaledVector(fu, Math.sin(pitch)), fyv = v3().copy(fu).multiplyScalar(Math.cos(pitch)).addScaledVector(f0, -Math.sin(pitch));
      _q3.setFromRotationMatrix(_m.makeBasis(lat, fyv, fz));
      ft.quaternion.copy(qS).invert().multiply(_q3);
      b['toe' + n].rotation.set(pitch < 0 && f.down ? pitch * 0.9 : 0, 0, 0);
    }
    this.travel += this.moving ? speed * dt : 0;
    // ---- chest in the world (for arm targets)
    const chain = (bone: THREE.Bone, pp: V3, pq: THREE.Quaternion, op: V3, oq: THREE.Quaternion) => { op.copy(bone.position).applyQuaternion(pq).add(pp); oq.copy(pq).multiply(bone.quaternion); };
    const lookYaw = i.look ? wrapAngle(i.look.yaw - yaw) : 0, lookP = i.look ? i.look.pitch : 0;
    if (holdK > 0.01) {   // a drawn weapon squares the shoulders to the aim
      const h = this.hold, tw = h === 'bow' ? -1.0 : h === 'rifle' ? -0.4 : -0.12;
      ch.rotation.y = lerp(ch.rotation.y, tw * 0.6, holdK); sp.rotation.y = lerp(sp.rotation.y, tw * 0.4, holdK); ch.rotation.x = lerp(ch.rotation.x, -lookP * 0.35 + 0.05, holdK); sp.rotation.x = lerp(sp.rotation.x, -lookP * 0.25, holdK);
    }
    if (swim > 0.01) { sp.rotation.x = lerp(sp.rotation.x, -0.12, swim); ch.rotation.x = lerp(ch.rotation.x, -0.2, swim); ch.rotation.y += swim * 0.25 * Math.sin(t * 3); }
    if (rideK > 0.01 && this.ride === 'paddle') { const side = Math.floor(t * 0.42) % 2 ? -1 : 1, st = Math.sin(t * 2.64); ch.rotation.y = lerp(ch.rotation.y, side * 0.3, rideK); ch.rotation.x = lerp(ch.rotation.x, 0.1 - st * 0.1, rideK); }
    { const prop = b.prop, on = rideK > 0.3 && this.ride === 'paddle', side = Math.floor(t * 0.42) % 2 ? -1 : 1, st = Math.sin(t * 2.64), dip = Math.cos(t * 2.64);
      prop.scale.setScalar(on ? 1 : 1e-4); if (on) { prop.position.set(-side * 0.4, 0.22, 0.28 - st * 0.12); prop.rotation.set(st * 0.55, 0, -side * (0.3 + Math.max(0, dip) * 0.08)); } }
    sp.updateMatrix(); ch.updateMatrix();
    const spP = _a, spQ = _q; chain(sp, this.hipP, this.hipQ, spP, spQ); chain(ch, spP, spQ, this.chP, this.chQ);
    // ---- arms
    const armA = (0.34 + 0.42 * run + 0.25 * sprint) * gait * (1 - air), fist = Math.max(0.4 + 0.5 * run, air * 0.6);
    for (let ai = 0; ai < 2; ai++) {
      const n = ai ? 'R' : 'L', s = ai ? -1 : 1, up = b['upper' + n], fo = b['fore' + n], hd = b['hand' + n];
      const sw = Math.cos(ph2 - (ai ? 0.5 : 1.5) * Math.PI);
      const fall = sm(2.5, -3, this.vy);
      up.rotation.set(-armA * sw + 0.04 + 0.08 * cr - air * lerp(0.9, -0.2, fall) - idle * 0.03, -s * 0.3 * run * gait, s * (-0.055 + 0.13 * run * gait + air * lerp(0.35, 0.75, fall) + idle * 0.015 * breath), 'YXZ');
      fo.rotation.set(-(0.17 + 0.13 * gait + 1.2 * run * gait + 0.25 * cr + 0.3 * armA * Math.max(0, sw) + air * 0.7), 0, 0);
      hd.rotation.set(0, 0, 0);
      if (ranger) {
        up.rotation.x += rest*(ai ? .16 : -.06);
        up.rotation.z += s*rest*(ai ? .21 : .10);
        fo.rotation.x -= rest*(ai ? .41 : .23);
        hd.rotation.y += s*rest*.24;
      }
      let curl = fist;
      if (swim > 0.01) {   // a crawl: each arm reaches, pulls under the body, recovers over the water
        const a = t * 3 + ai * Math.PI, pull = Math.sin(a), k2 = swim * sm(0.3, 1.2, speed), tread = swim * (1 - sm(0.3, 1.2, speed));
        up.rotation.x = lerp(up.rotation.x, -1.9 + 1.25 * pull, k2); up.rotation.z = lerp(up.rotation.z, s * (0.25 + 0.3 * Math.max(0, Math.cos(a))), k2); fo.rotation.x = lerp(fo.rotation.x, -0.25 - 0.7 * Math.max(0, Math.cos(a)), k2);
        up.rotation.x = lerp(up.rotation.x, -0.5, tread); up.rotation.z = lerp(up.rotation.z, s * (0.8 + 0.25 * Math.sin(t * 2.4 + ai)), tread); fo.rotation.x = lerp(fo.rotation.x, -0.6, tread); curl = 0.15;
      }
      const ik = this.armTarget(ai, i, holdK, rideK, lookP, sway, t);
      if (ik) { this.armIK(ai, ik.p, ik.pole, ik.q, ik.k); curl = lerp(curl, ik.curl, ik.k); }
      b['elbow' + n].quaternion.copy(QI).slerp(fo.quaternion, 0.5);
      for (const [fg,a,c,d] of fingerFlex) {
        const k = -s * curl;
        b[fg+'1'+n].rotation.z = k*a;
        b[fg+'2'+n].rotation.z = k*c;
        b[fg+'3'+n].rotation.z = k*d;
      }
      b['thumb1' + n].rotation.set(0, -s * curl * 0.35, s * curl * 0.25); b['thumb2' + n].rotation.set(0, -s * curl * 0.5, 0);
    }
    // ---- head: 86% of the turn toward where the player looks, the eyes take most of the rest
    const nk = b.neck, hdB = b.head, bodyTurn = sp.rotation.y + ch.rotation.y + hipYaw, see = i.look ? 1 - sm(1.7, 2.5, Math.abs(lookYaw)) : 0;
    const wantY = clamp((lookYaw * see - bodyTurn) * 0.86, -0.8, 0.8) * (1 - swim), wantP = clamp(lookP * 0.6 * see, -0.5, 0.5);
    const hyaw = spring(this.sHeadY, wantY, 0.115, dt), hp = spring(this.sHeadP, wantP, 0.115, dt);
    const torsoPitch = hpitch + sp.rotation.x + ch.rotation.x, level = clamp(-torsoPitch * 0.75, -1.2, 0.4) + (swim > 0.01 ? -0.35 * swim : 0);
    nk.rotation.set(level * 0.45 - hp * 0.4, hyaw * 0.4, -roll * 0.3, 'YXZ'); hdB.rotation.set(level * 0.55 - hp * 0.6 + 0.02 * idle * Math.sin(t * 0.43), hyaw * 0.6, -roll * 0.3 - (sp.rotation.z + ch.rotation.z) * 0.5, 'YXZ');
    this.glanceT -= dt; if (this.glanceT <= 0) { this.glanceT = 1.5 + 3.5 * Math.abs(Math.sin(t * 78.233)); this.glance = (Math.sin(t * 43.7) > 0 ? 1 : -1) * (0.4 + 0.6 * Math.abs(Math.sin(t * 9.1))); }
    // The listener briefly looks aside and returns to eye contact. A smaller,
    // faster dip to the other speaker's mouth rides on the sustained gaze.
    const attention = sm(.035, .18, Math.abs(P.u.uFace.value.x) + P.u.uSpeech.value);
    const aside = sm(.46, .36, this.glanceT) * sm(.0, .16, this.glanceT);
    const glance = this.glance * idle * lerp(.12, .085 * aside, attention);
    const ey = clamp((lookYaw * see - bodyTurn - hyaw) * 0.8 + glance, -0.4, 0.4);
    const ep = clamp((lookP * see - hp) * 0.8 - .048 * aside * idle * attention, -0.3, 0.3);
    this.gaze += (ey - this.gaze) * (1 - Math.exp(-dt * 36)); this.gazeP += (ep - this.gazeP) * (1 - Math.exp(-dt * 36));
    this.blinkT -= dt; if (this.blinkT <= 0) this.blinkT = 2.2 + 3.5 * Math.abs(Math.sin(t * 31.7));
    const bl = sm(.212,.14,this.blinkT) * sm(0,.108,this.blinkT); this.blink = bl;
    const follow = (.0011 - this.gazeP * .006) * (1 - bl);
    const size = P.look.frame?.head ?? 1;
    for (const n of ['L', 'R']) {
      const converged = this.gaze + (n === 'L' ? -.015 : .015) * attention;
      b['eye' + n].rotation.set(-this.gazeP, converged, 0, 'YXZ');
      // Move the rim down and around the cornea. Rotating the whole upper
      // lid about the eye left a patch of pupil punching through the skin.
      const lid = b['lid' + n], eye = b['eye' + n];
      lid.rotation.set(0,0,0);
      lid.position.copy(eye.position);
      lid.position.y -= size * (follow + bl * .01025 * P.look.face.eye);
      lid.position.z += size * (.00335 * bl + .0035 * bl * (1-bl) + .3 * follow);
    }
    // the hood's peak lags the head
    const tip = b.hoodTip; tip.rotation.set(spring(this.sTip, clamp(-fwdAcc * 0.012 - speed * 0.035 - air * this.vy * 0.03, -0.5, 0.4), 0.14, dt), 0, spring(this.sTipX, clamp(this.yawRate * 0.05, -0.4, 0.4), 0.14, dt));
    if (i.post) i.post(b, P.root);
    P.root.updateMatrixWorld(true);
    this.headFwd.set(0, -0.25, 1).normalize().transformDirection(hdB.matrixWorld);
    this.first = false;
  }

  /** the landing: `impact` is the fall speed, m/s */
  landed(impact: number): void { this.land[1] -= Math.min(impact, 16) * 0.3; }

  private readonly _ik = { p: v3(), pole: v3(), q: new THREE.Quaternion(), k: 0, curl: 1 };
  /** where a hand must be: on a weapon, a zipline bar, a paddle, a knee. Null leaves the arm to its swing. */
  private armTarget(ai: number, i: MotionIn, holdK: number, rideK: number, lookP: number, sway: number, t: number): { p: V3; pole: V3; q: THREE.Quaternion; k: number; curl: number } | null {
    const o = this._ik, s = ai ? -1 : 1, P = this.P, r = this.ride, aim = _q3.copy(this.rootQ).multiply(_q2.setFromAxisAngle(_x.set(1, 0, 0), -lookP));
    const own = i.hands?.[ai];
    if (own && own.k > 0.001) { o.p.copy(own.p).applyQuaternion(this.rootQ).add(i.pos); o.pole.copy(own.pole).applyQuaternion(this.rootQ); o.q.copy(this.rootQ).multiply(own.q); o.k = Math.min(1, own.k); o.curl = own.curl; return o; }
    const model = (x: number, y: number, z: number, pivot = false) => { o.p.set(x, y, z); if (pivot) o.p.sub(_x.set(0, 1.42, 0)).applyQuaternion(_q2.setFromAxisAngle(_y.set(1, 0, 0), -lookP)).add(_x.set(0, 1.42, 0)); return o.p.applyQuaternion(this.rootQ).add(i.pos); };
    if (this.climb >= 0) {   // both hands plant on the top ahead, then push it down past the hips
      const c = this.climb, k = Math.sin(Math.PI * Math.min(1, c * 1.15)); model(s * 0.2, lerp(1.12, 0.86, sm(0.25, 0.9, c)), lerp(0.42, 0.12, sm(0.2, 0.9, c)));
      o.pole.set(s * 0.8, 0.2, -0.6).applyQuaternion(this.rootQ); o.q.copy(this.rootQ).multiply(_q2.setFromEuler(new THREE.Euler(-1.25, 0, 0))); o.k = k; o.curl = 0.25; return o;
    }
    if (rideK > 0.02 && r === 'hang') { model(s * 0.19, 1.985, 0.0); o.pole.set(s * 0.4, 0, 0.6).applyQuaternion(this.rootQ); o.q.copy(this.rootQ).multiply(_q2.setFromAxisAngle(_x.set(1, 0, 0), Math.PI)); o.k = rideK; o.curl = 1.3; return o; }
    if (rideK > 0.02 && r === 'sit') { o.p.copy(this.knee[ai]).addScaledVector(UP, 0.075); o.pole.set(s * 0.8, 0, -0.5).applyQuaternion(this.rootQ); o.q.copy(this.rootQ).multiply(_q2.setFromEuler(new THREE.Euler(-0.9, 0, 0))); o.k = rideK; o.curl = 0.5; return o; }
    if (rideK > 0.02 && r === 'astride') {   // both hands low in front of the saddle, on the reins
      model(s * 0.07, 0.86 + Math.sin(t * 1.7 + ai) * 0.008, 0.3); o.pole.set(s * 0.9, -0.5, -0.3).applyQuaternion(this.rootQ); o.q.copy(this.rootQ).multiply(_q2.setFromEuler(new THREE.Euler(-0.5, 0, s * 0.5))); o.k = rideK; o.curl = 1.1; return o;
    }
    if (rideK > 0.02 && r === 'paddle') {
      // both hands on the shaft: the prop bone carries the paddle, the low hand is on the stroke side
      const prop = P.bone.prop, side = Math.floor(t * 0.42) % 2 ? -1 : 1, low = s === side; prop.updateWorldMatrix(true, false);
      o.p.set(0, low ? -0.4 : 0.24, 0).applyMatrix4(prop.matrixWorld); o.pole.set(s * 0.7, -0.3, -0.4).applyQuaternion(this.rootQ);
      o.q.setFromRotationMatrix(prop.matrixWorld).multiply(_q2.setFromEuler(new THREE.Euler(0, low ? 0 : Math.PI / 2, low ? s * Math.PI / 2 : 0))); o.k = rideK; o.curl = 1.25; return o;
    }
    if (holdK > 0.02) {
      const h = this.hold, grip = GRIP; o.k = holdK; o.curl = 1.2;
      if (h === 'bow') {
        if (ai === 0) { model(0.2, 1.4, 0.56, true); o.pole.set(0.9, -0.4, 0).applyQuaternion(this.rootQ); o.q.copy(aim).multiply(grip); }
        else { model(0.02, 1.47, 0.14, true); o.pole.set(-0.8, 0.3, -0.5).applyQuaternion(this.rootQ); o.q.copy(aim).multiply(_q2.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -1.2))); o.curl = 0.9; }
      } else if (h === 'pistol') {
        if (ai === 1) { model(-0.07, 1.41, 0.5, true); o.pole.set(-0.7, -0.7, 0).applyQuaternion(this.rootQ); o.q.copy(aim).multiply(grip); }
        else { model(-0.035, 1.385, 0.47, true); o.pole.set(0.7, -0.7, 0).applyQuaternion(this.rootQ); o.q.copy(aim).multiply(_q2.setFromEuler(new THREE.Euler(-Math.PI / 2, 0.5, 0))); }
      } else {
        if (ai === 1) { model(-0.15, 1.37, 0.2, true); o.pole.set(-0.8, -0.6, -0.2).applyQuaternion(this.rootQ); o.q.copy(aim).multiply(grip); }
        else { model(-0.1, 1.36, 0.52, true); o.pole.set(0.5, -0.85, 0).applyQuaternion(this.rootQ); o.q.copy(aim).multiply(_q2.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -1.35))); o.curl = 0.9; }
      }
      return o;
    }
    void sway; return null;
  }

  /** two-bone arm solve to a wrist point, blended in by k; the hand takes world rotation q */
  private armIK(ai: number, target: V3, pole: V3, q: THREE.Quaternion, k: number): void {
    const n = ai ? 'R' : 'L', b = this.b, D = this.P.dim, cl = b['clav' + n], up = b['upper' + n], fo = b['fore' + n], hd = b['hand' + n];
    const clP = v3().copy(cl.position).applyQuaternion(this.chQ).add(this.chP), clQ = new THREE.Quaternion().copy(this.chQ).multiply(cl.quaternion);
    const Sw = v3().copy(up.position).applyQuaternion(clQ).add(clP), dv = v3().copy(target).sub(Sw), dist0 = dv.length(), l1 = D.upper, l2 = D.fore, d = clamp(dist0, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998);
    dv.multiplyScalar(1 / Math.max(dist0, 1e-5));
    const cosR = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinR = Math.sqrt(1 - cosR * cosR), pl = v3().copy(pole).addScaledVector(dv, -pole.dot(dv)).normalize();
    const E = v3().copy(Sw).addScaledVector(dv, l1 * cosR).addScaledVector(pl, l1 * sinR), Wr = v3().copy(Sw).addScaledVector(dv, d), back = pl;
    const qU = frame(v3().copy(E).sub(Sw), back, new THREE.Quaternion()).multiply(this.rq['upper' + n]);
    const qF = frame(v3().copy(Wr).sub(E), back, new THREE.Quaternion()).multiply(this.rq['fore' + n]);
    const lU = new THREE.Quaternion().copy(clQ).invert().multiply(qU), lF = new THREE.Quaternion().copy(qU).invert().multiply(qF), lH = new THREE.Quaternion().copy(qF).invert().multiply(q);
    up.quaternion.slerp(lU, k); fo.quaternion.slerp(lF, k); hd.quaternion.slerp(lH, k);
  }
}
