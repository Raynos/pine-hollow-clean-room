import * as THREE from 'three';
import { buildMount } from '../world/beasts';
import { FOOTPRINTS } from '../world/kit';
import type { World } from '../world/world';
import type { MoveIntent, PlayerController } from './controller';
import { DEEP, HORSE_SPEED, rideStep, transition, type MountState } from './mountlogic';
import type { Pose } from '../world/rigs';

const down = new THREE.Vector3(0, -1, 0);
const tau = Math.PI * 2;

export class Mount {
  state: MountState = 'stabled';
  readonly animal = buildMount('horse');
  readonly position = new THREE.Vector3();
  readonly riderFeet = new THREE.Vector3();
  readonly speeds = HORSE_SPEED;
  yaw = 0;
  speed = 0;
  lean = 0;
  private readonly origin = new THREE.Vector3();
  private readonly spine = this.animal.mesh.skeleton.getBoneByName('spine')!;
  private readonly seat = this.spine.worldToLocal(this.animal.mesh.userData.seat.clone());
  private readonly pose: Pose = { gait: 0, pace: 0, state: 'idle', t: 0, dur: 1,
    atk: '', time: 0, hit: 0, phase: 0, aggro: false, dying: 0 };
  private readonly riding: MoveIntent = { x: 0, y: 1, yaw: 0, crouch: false,
    aiming: false, sprint: false, jump: false, mountSpeed: 0 };
  constructor(private readonly world: World, private readonly player: PlayerController) {
    this.animal.mesh.visible = false;
  }

  get aboard() {
    return this.state === 'ridden' || this.state === 'mounting' || this.state === 'dismounting';
  }

  /** Cast from step height so roofs and higher decks cannot become ground. */
  ground(x: number, y: number, z: number, reach = 0.7) {
    const hit = this.world.physics.raycast(this.origin.set(x, y + reach, z), down, reach * 2);
    if (!hit || hit.normal.y < 0.65) return null;
    const floor = hit.point.y;
    if (this.world.waterY(x, z) - floor >= DEEP) return null;
    for (const f of FOOTPRINTS) {
      const dx = x - f.x, dz = z - f.z;
      if (Math.abs(f.y - floor) > 10 || Math.abs(dx) + Math.abs(dz) > 2 * (f.hw + f.hd + 1)) continue;
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
      if (Math.abs(dx*c - dz*s) < f.hw + 0.15 && Math.abs(dx*s + dz*c) < f.hd + 0.15) return null;
    }
    return floor;
  }

  move(dt: number, intent: MoveIntent) {
    if (this.state !== 'ridden') { this.player.update(dt, intent); return; }
    const p = this.player.body.position, normal = this.player.body.groundNormal;
    const mag = Math.hypot(intent.x, intent.y);
    const target = intent.yaw - Math.atan2(intent.x, intent.y);
    const grade = (normal.x * Math.sin(this.yaw) + normal.z * Math.cos(this.yaw)) / Math.max(0.2, normal.y);
    const step = rideStep(this.speed, this.yaw, target, mag, intent.sprint, grade,
      this.world.waterY(p.x, p.z) - p.y, true, dt, this.speeds);
    this.yaw = step.yaw;
    const reach = 0.65 + step.speed * dt;
    const clear = this.ground(p.x - Math.sin(this.yaw)*reach, p.y,
      p.z - Math.cos(this.yaw)*reach, 0.48 + 0.5*reach) !== null;
    this.riding.yaw = this.yaw;
    this.riding.mountSpeed = clear ? step.speed : 0;
    this.riding.y = this.riding.mountSpeed > 0 ? 1 : 0;
    const x = p.x, y = p.y, z = p.z;
    this.player.update(dt, this.riding);
    if (this.ground(p.x, y, p.z) === null) this.player.teleport(x, y, z);
    this.speed = Math.min(step.speed, Math.hypot(p.x - x, p.z - z) / dt);
    this.lean = THREE.MathUtils.damp(this.lean, step.turn / dt * this.speed * 0.018, 7, dt);
    this.position.copy(p);
  }

  draw(dt: number) {
    const mesh = this.animal.mesh;
    mesh.visible = this.state !== 'stabled';
    if (!mesh.visible) return;
    const speed = this.speed, s = this.speeds;
    // Planted-hoof travel measured by scripts/mount-strides.mjs.
    const gait = speed <= s.walk ? 0 : speed <= s.trot
      ? (speed - s.walk) / (s.trot - s.walk)
      : 1 + Math.min(1, (speed - s.trot) / (s.gallop - s.trot));
    const blend = gait % 1, idx = Math.min(1, Math.floor(gait));
    const t = gait >= 2 ? 1 : blend;
    const cycle = THREE.MathUtils.lerp([1.039, 2.506][idx], [2.506, 6.519][idx], t);
    this.pose.pace = THREE.MathUtils.lerp([0.26, 0.55][idx], [0.55, 1][idx], t) * Math.min(1, speed / 0.55);
    this.pose.gait += speed * dt / cycle * tau;
    this.pose.time += dt;
    this.pose.state = speed > 0.1 ? 'wander' : 'idle';
    this.animal.pose(this.pose);
    mesh.position.copy(this.position);
    const n = this.player.body.groundNormal;
    const pitch = this.state === 'ridden' ? Math.atan2(-n.x*Math.sin(this.yaw)-n.z*Math.cos(this.yaw), n.y) : 0;
    mesh.rotation.set(pitch, this.yaw + Math.PI, -this.lean, 'YXZ');
    this.riderFeet.copy(this.seat);
    this.spine.localToWorld(this.riderFeet);
    this.riderFeet.y -= 0.55; // crouched hips at 0.66 m, pelvis radius 0.13 m
  }

  stable() {
    this.state = transition(this.state, 'stable');
    this.speed = this.lean = 0;
  }
}
