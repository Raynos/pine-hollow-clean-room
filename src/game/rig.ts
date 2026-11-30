// Camera rig: third-person over-the-shoulder action camera that slides into first person
// whenever a ranged weapon is in hand. Owns recoil, shake, aim zoom and landing/step smoothing.
import * as THREE from 'three';
import { Layer, type Physics } from '../core/physics';
import { clamp, damp, noise2, smoothstep } from '../core/noise';

export interface RigInput { feet: THREE.Vector3; crouch: boolean; speed: number; grounded: boolean; swimming: boolean; portrait: boolean; exclude: number }

export class CameraRig {
  yaw = 0; pitch = 0.06;
  /** 0 = third person, 1 = first person (smoothed) */
  fp = 0;
  /** 0..1 aim-down-sights blend */
  ads = 0;
  wantFP = false; wantADS = false;
  adsZoom = 0.7; adsTime = 0.22;
  /** extra distance multiplier (rides, vistas) and optional override target for scripted moments */
  distScale = 1;
  readonly eye = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  /** base vertical fov after blends (weapon view uses its own) */
  fov = 60;
  bob = 0;
  private trauma = 0;
  private kickP = 0; private kickY = 0; private kickVP = 0; private kickVY = 0;
  private recoverP = 0;
  private fovPunch = 0;
  private dist = 3.6;
  private eyeH = 1.62;
  private smoothY = 0; private hasY = false;
  private landDip = 0; private landV = 0;
  private t = 0;
  private readonly pivot = new THREE.Vector3();
  private readonly tp = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly physics: Physics) {}

  look(dx: number, dy: number): void {
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -1.45, 1.45);
  }
  /** weapon recoil in degrees: `rise` kicks the view up (partly recovering), `side` is random horizontal */
  recoil(rise: number, side: number, recover: number): void {
    const r = rise * Math.PI / 180;
    this.kickVP += r * 22; this.kickVY += (Math.random() - 0.5) * 2 * side * Math.PI / 180 * 22;
    this.recoverP = recover;
  }
  shake(amount: number): void { this.trauma = Math.min(1, this.trauma + amount); }
  punch(fov: number): void { this.fovPunch = Math.max(this.fovPunch, fov); }
  land(impact: number): void { this.landV -= Math.min(impact, 16) * 0.22; }
  snap(feet: THREE.Vector3): void { this.hasY = false; this.smoothY = feet.y; }

  update(dt: number, i: RigInput): void {
    this.t += dt;
    const cam = this.camera;
    this.fp = damp(this.fp, this.wantFP ? 1 : 0, 9, dt);
    if (Math.abs(this.fp - (this.wantFP ? 1 : 0)) < 0.002) this.fp = this.wantFP ? 1 : 0;
    this.ads = clamp(this.ads + (this.wantADS && this.wantFP ? dt : -dt) / Math.max(0.08, this.adsTime), 0, 1);
    const fp = smoothstep(0, 1, this.fp), ads = smoothstep(0, 1, this.ads);

    // recoil spring: fast kick, the view keeps most of the rise (the player pulls down), the rest settles
    this.kickP += this.kickVP * dt; this.kickY += this.kickVY * dt;
    this.kickVP = damp(this.kickVP, 0, 26, dt); this.kickVY = damp(this.kickVY, 0, 26, dt);
    const settle = 1 - Math.exp(-this.recoverP * 3.2 * dt);
    const giveP = this.kickP * settle, giveY = this.kickY * settle;
    this.kickP -= giveP; this.kickY -= giveY;
    this.pitch = clamp(this.pitch + giveP * 0.45, -1.45, 1.45); this.yaw += giveY * 0.6;

    // vertical smoothing of steps and landings
    if (!this.hasY) { this.smoothY = i.feet.y; this.hasY = true; }
    this.smoothY = i.grounded ? damp(this.smoothY, i.feet.y, 18, dt) : i.feet.y;
    if (Math.abs(this.smoothY - i.feet.y) > 1.2) this.smoothY = i.feet.y;
    this.landV += (-this.landDip * 120 - this.landV * 14) * dt; this.landDip += this.landV * dt;
    this.eyeH = damp(this.eyeH, i.swimming ? 0.5 : i.crouch ? 1.08 : 1.62, 12, dt);

    // head bob (first person only, restrained)
    const run = clamp(i.speed / 5.4, 0, 1.4) * (i.grounded ? 1 : 0);
    this.bob += dt * (5.2 + run * 5.4) * (run > 0.05 ? 1 : 0);
    const bobY = Math.sin(this.bob * 2) * 0.028 * run * (1 - ads * 0.8), bobX = Math.cos(this.bob) * 0.02 * run * (1 - ads * 0.8);

    const pitch = this.pitch + this.kickP, yaw = this.yaw + this.kickY;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    this.forward.set(-sy * cp, sp, -cy * cp);
    this.right.set(cy, 0, -sy);

    // first-person eye
    this.eye.set(i.feet.x, this.smoothY + this.eyeH + this.landDip + bobY * fp, i.feet.z).addScaledVector(this.right, bobX * fp);

    // third-person boom
    const shoulder = i.portrait ? 0.34 : 0.62;
    const want = (i.portrait ? 4.3 : 3.5) * this.distScale * (1 + clamp(i.speed - 5.5, 0, 3) * 0.05);
    this.pivot.set(i.feet.x, this.smoothY + (i.crouch ? 1.25 : 1.62) + this.landDip * 0.5, i.feet.z);
    this.dir.copy(this.forward).multiplyScalar(-1).addScaledVector(this.right, shoulder / want);
    this.dir.y += (i.portrait ? 0.2 : 0.11);
    this.dir.normalize();
    let d = want;
    const hit = this.physics.sphereCast(this.pivot, this.dir, 0.24, want, Layer.World, i.exclude);
    if (hit) d = Math.max(0.35, hit.dist - 0.05);
    this.dist = d < this.dist ? damp(this.dist, d, 40, dt) : damp(this.dist, d, 5, dt);
    this.tp.copy(this.pivot).addScaledVector(this.dir, this.dist);

    cam.position.lerpVectors(this.tp, this.eye, fp);

    // shake
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const s = this.trauma * this.trauma;
    const n = this.t * 34;
    const shP = (noise2(n, 1.3) - 0.5) * 0.09 * s, shY = (noise2(n, 7.7) - 0.5) * 0.09 * s, shR = (noise2(n, 13.1) - 0.5) * 0.11 * s;
    this.e.set(pitch + shP, yaw + shY, shR + bobX * 0.3 * fp, 'YXZ');
    cam.quaternion.setFromEuler(this.e);

    // field of view
    this.fovPunch = damp(this.fovPunch, 0, 9, dt);
    const tpFov = i.portrait ? 84 : 60, fpFov = i.portrait ? 94 : 68;
    const base = tpFov + (fpFov - tpFov) * fp;
    const zoomed = 2 * Math.atan(Math.tan(base * Math.PI / 360) * this.adsZoom) * 180 / Math.PI;
    this.fov = base + (zoomed - base) * ads + this.fovPunch + clamp(i.speed - 5.6, 0, 2.2) * 2.2 * (1 - ads);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
