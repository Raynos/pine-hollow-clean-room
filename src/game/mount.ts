import * as THREE from 'three';
import { Layer } from '../core/physics';
import { buildMount } from '../world/beasts';
import { stirrupWraps } from '../world/tack';
import { FOOTPRINTS } from '../world/kit';
import type { World } from '../world/world';
import type { MoveIntent, PlayerController } from './controller';
import type { MountDef } from './data/mounts';
import { MountHooves } from './mounthooves';
import { realmAt } from './director';
import { DEEP, QUICK_EXIT, rideStep, transition, type MountState } from './mountlogic';
import type { Pose } from '../world/rigs';

const down = new THREE.Vector3(0, -1, 0);
const tau = Math.PI * 2;
/** lane R: mounting and dismounting (s); the share of it spent stepping to the flank; how far out the flank is (m) */
export const MOUNT_T = 0.45, DISMOUNT_T = 0.45, STEP = 0.4, FLANK = 0.62;

export class Mount {
  tack?: import('./types').RidingBonuses;
  private wraps?: THREE.Group;
  get quietTack(): boolean { return !!this.wraps?.visible; }
  set quietTack(fitted: boolean) {
    if (fitted && !this.wraps && this.def.rig === 'horse') {
      this.wraps = stirrupWraps();
      this.spine.add(this.wraps);
    }
    if (this.wraps) this.wraps.visible = fitted;
  }
  inRealm = true;
  state: MountState = 'stabled';
  readonly animal: ReturnType<typeof buildMount>;
  readonly position = new THREE.Vector3();
  readonly riderFeet = new THREE.Vector3();
  /** lane R: how far into the saddle the rider is (0 on the ground, 1 seated): past ~0.45 the rider sits astride */
  get seatK(): number {
    if (this.state === 'ridden') return 1;
    if (this.state !== 'mounting' && this.state !== 'dismounting') return 0;
    const k = this.duration > 0 ? this.timer / this.duration : 1;
    return this.state === 'mounting' ? k : 1 - k;
  }
  get speeds() { return this.def.speeds; }
  yaw = 0;
  speed = 0;
  targetSpeed = 0;
  barrier = '';
  private groundIssue = '';
  lean = 0;
  private readonly origin = new THREE.Vector3();
  private readonly hooves: MountHooves;
  private readonly spine: THREE.Bone;
  private readonly seat: THREE.Vector3;
  private readonly pose: Pose = { gait: 0, pace: 0, state: 'idle', t: 0, dur: 1,
    atk: '', time: 0, hit: 0, phase: 0, aggro: false, dying: 0 };
  private readonly riding: MoveIntent = { x: 0, y: 1, yaw: 0, crouch: false,
    aiming: false, sprint: false, jump: false, mountSpeed: 0 };
  constructor(private readonly world: World, private readonly player: PlayerController, readonly def: MountDef) {
    this.animal = buildMount(def.rig);
    this.hooves = new MountHooves(this.animal.mesh, world.physics);
    this.spine = this.animal.mesh.skeleton.getBoneByName('spine')!;
    this.seat = this.spine.worldToLocal(this.animal.mesh.userData.seat.clone());
    this.animal.mesh.visible = false;
  }

  get hoofstep() {
    const tag = this.hooves.touchdown;
    if (!this.inRealm || this.state === 'stabled' || tag === null) return null;
    if (this.def.realm === 'forest' && this.world.waterY(this.position.x,this.position.z) > this.position.y+0.05)
      return 'footstep_water';
    return tag === 'wood' ? 'footstep_wood' : tag === 'stone' || tag === 'metal' ? 'footstep_stone' : 'footstep_ground';
  }

  get changingSeat() { return this.state === 'mounting' || this.state === 'dismounting'; }

  get aboard() {
    return this.state === 'ridden' || this.state === 'mounting' || this.state === 'dismounting';
  }

  /** Cast from step height so roofs and higher decks cannot become ground. */
  ground(x: number, y: number, z: number, reach = 0.7) {
    const hit = this.world.physics.raycast(this.origin.set(x, y + reach, z), down, reach * 2, Layer.World | Layer.Prop);
    this.groundIssue = 'ledge';
    if (!hit) return null;
    let floor = hit.point.y;
    if (hit.normal.y < 0.65) {
      // A ray can strike the steep lip of a root or a terrain triangle.
      // Let the KCC step it when smooth, solid terrain supports the hoof.
      this.groundIssue = 'slope';
      const terrain = this.world.physics.ground;
      if (!terrain) return null;
      const base = terrain.height(x, z);
      if (Math.abs(base-y) > reach || Math.abs(floor-base) > 0.46) return null;
      terrain.normal(x, z, this.origin);
      if (this.origin.y < 0.65) return null;
      floor = base;
    }
    this.groundIssue = 'realm boundary';
    if (realmAt(x, floor + 1, z) !== this.def.realm) return null;
    this.groundIssue = 'deep water';
    if (this.def.realm === 'forest' && this.world.waterY(x, z) - floor >= DEEP) return null;
    this.groundIssue = 'building';
    for (const f of FOOTPRINTS) {
      const dx = x - f.x, dz = z - f.z;
      if (Math.abs(f.y - floor) > 10 || Math.abs(dx) + Math.abs(dz) > 2 * (f.hw + f.hd + 1)) continue;
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
      if (Math.abs(dx*c - dz*s) < f.hw + 0.15 && Math.abs(dx*s + dz*c) < f.hd + 0.15) return null;
    }
    this.groundIssue = '';
    return floor;
  }

  private readonly destination = new THREE.Vector3();
  private readonly shore = new THREE.Vector3();
  private timer = 0;
  private duration = 0;
  cruise = 0;
  private thrown = false;
  private clearLanding = false;
  private fetching = false;
  stumble = 0;

  get nearby() {
    return this.inRealm && this.state === 'waiting' && this.position.distanceTo(this.player.body.position) < 2.9;
  }

  /** Check a whole corridor, including the rider's head and the animal's flank. */
  private path(from: THREE.Vector3, x: number, z: number) {
    const length = Math.hypot(x - from.x, z - from.z);
    const steps = Math.max(1, Math.ceil(length / 0.4));
    let y = from.y;
    for (let i = 1; i <= steps; i++) {
      const px = from.x + (x - from.x) * i/steps, pz = from.z + (z - from.z) * i/steps;
      const floor = this.ground(px, y, pz, 0.47);
      if (floor === null || Math.abs(px) > 248 || Math.abs(pz) > 248) return null;
      let blocked = false;
      for (const h of [0.7, 1.55]) {
        this.world.physics.overlapSphere(this.origin.set(px, floor+h, pz), 0.38,
          Layer.World | Layer.Prop, () => { blocked = true; });
      }
      if (blocked) { this.groundIssue = 'blocked path'; return null; }
      y = floor;
    }
    return new THREE.Vector3(x, y, z);
  }

  private beside(from: THREE.Vector3, yaw: number) {
    let shallow: THREE.Vector3 | null = null, bestDepth = Infinity;
    for (const angle of [0, Math.PI, 0.6, -0.6, Math.PI-0.6, Math.PI+0.6, Math.PI/2, -Math.PI/2]) {
      const a = yaw + angle;
      const end = this.path(from, from.x + 1.6*Math.cos(a), from.z - 1.6*Math.sin(a));
      if (!end) continue;
      const depth = this.def.realm === 'forest' ? this.world.waterY(end.x,end.z)-end.y : 0;
      if (depth <= 0.02) return end;
      if (depth < bestDepth) { shallow = end; bestDepth = depth; }
    }
    return shallow;
  }

  action(view: number): string | null {
    if (this.state === 'ridden') return this.leave(DISMOUNT_T) ? null : 'Find clear ground to dismount';
    if (this.aboard || this.state === 'called') return null;
    const feet = this.player.body.position;
    if (this.nearby) {
      // The centre alone can stand on a narrow rail while the hooves hang off.
      const c = Math.cos(this.yaw), s = Math.sin(this.yaw), p = this.position;
      for (const side of [-0.28,0.28]) for (const fore of [-0.52,0.52]) {
        if (this.ground(p.x+side*c+fore*s,p.y,p.z-side*s+fore*c,0.55) === null)
          return 'Cannot mount here: ' + this.groundIssue;
      }
      const end = this.path(feet, this.position.x, this.position.z);
      if (!end) return 'Cannot reach the saddle: ' + (this.groundIssue || 'edge of the trail');
      if (Math.abs(end.y-this.position.y)>0.45) return 'Move level with the saddle';
      this.shore.copy(feet);
      this.timer = 0; this.duration = MOUNT_T;
      this.state = transition(this.state, 'board');
      return null;
    }
    const beside = this.beside(feet, view);
    if (!beside) return 'Call from open ground';
    let start: THREE.Vector3 | null = null;
    if (this.state !== 'stabled' && this.position.distanceTo(beside) < 22) {
      const end = this.path(this.position, beside.x, beside.z);
      if (end && Math.abs(end.y - beside.y) < 0.4) start = this.position;
    }
    if (!start) {
      for (const dist of [11, 7, 4, 2]) {
        for (const angle of [0, 0.45, -0.45, 0.95, -0.95]) {
          start = this.path(beside, beside.x + dist*Math.sin(view+angle), beside.z + dist*Math.cos(view+angle));
          if (start) break;
        }
        if (start) break;
      }
    }
    if (!start) return 'Call from open ground';
    this.fetching = true;
    this.position.copy(start); this.destination.copy(beside);
    this.yaw = Math.atan2(start.x - beside.x, start.z - beside.z);
    this.state = transition(this.state, 'call');
    this.timer = this.speed = 0;
    return 'You whistle for the ' + this.def.name.toLowerCase();
  }

  throwRider() {
    if (!this.aboard || this.state === 'dismounting') return;
    this.thrown = true;
    this.leave(QUICK_EXIT, true);
  }

  private bolt() {
    this.thrown = this.fetching = false;
    this.clearLanding = false;
    for (const dist of [6, 3, 1.5]) {
      for (const angle of [0, 0.8, -0.8, Math.PI]) {
        const a = this.yaw + angle, p = this.position;
        const end = this.path(p, p.x-dist*Math.sin(a), p.z-dist*Math.cos(a));
        if (!end) continue;
        this.destination.copy(end);
        this.state = transition(transition(this.state, 'call'), 'approach');
        return;
      }
    }
    this.stable();
  }

  leave(duration: number, forced = false) {
    const end = this.beside(this.position, this.yaw);
    if (!end && !forced) return false;
    this.clearLanding = !end;
    this.shore.copy(end ?? this.position); this.timer = this.speed = this.cruise = this.lean = 0;
    this.duration = duration; this.state = transition(this.state, 'leave');
    return true;
  }

  private approach(dt: number) {
    const p = this.position, goal = this.destination;
    const distance = Math.hypot(p.x-goal.x, p.z-goal.z);
    if (distance < 0.04) {
      // The hunter may have kept walking after the whistle.
      const feet = this.player.body.position;
      if (this.fetching && p.distanceTo(feet) > 2.7 && p.distanceTo(feet) < 25) {
        const side = this.beside(feet, this.yaw);
        if (side && this.path(p, side.x, side.z)) { goal.copy(side); return; }
      }
      this.state = transition(this.state, 'arrive'); this.speed = 0; return;
    }
    this.speed = Math.min(this.speeds.trot, this.speed + 6*dt, Math.sqrt(12*distance), distance/dt);
    const t = this.speed*dt/distance, x = p.x+(goal.x-p.x)*t, z = p.z+(goal.z-p.z)*t;
    const floor = this.ground(x, p.y, z);
    if (floor === null) { this.state = transition(this.state, 'arrive'); this.speed = 0; return; }
    this.yaw = Math.atan2(p.x-goal.x, p.z-goal.z);
    p.set(x, floor, z);
  }

  move(dt: number, intent: MoveIntent) {
    if (dt <= 0) {
      this.player.update(0, intent); // clear the previous frame's one-shot events
      return;
    }
    if (this.player.frozen && this.aboard) this.stable();
    if (this.state === 'called' && (this.timer += dt) >= 0.24) this.state = transition(this.state, 'approach');
    if (this.state === 'coming') this.approach(dt);
    if (this.state === 'mounting' || this.state === 'dismounting') {
      this.timer = Math.min(this.duration, this.timer + dt);
      this.player.frozen = true; this.player.update(dt, intent); this.player.frozen = false;
      const t = THREE.MathUtils.smoothstep(this.seatK,0,1);
      // Move the gameplay body and camera anchor continuously under the rider.
      this.player.teleport(THREE.MathUtils.lerp(this.shore.x,this.position.x,t),
        THREE.MathUtils.lerp(this.shore.y,this.position.y,t)+0.015,
        THREE.MathUtils.lerp(this.shore.z,this.position.z,t));
      if (this.duration-this.timer < 1e-8) {
        this.state = transition(this.state, 'finish');
        if (this.thrown) this.stumble = 0.35;
        if (this.thrown || this.clearLanding) this.bolt();
      }
      return;
    }
    if (this.stumble > 0) {
      this.stumble = Math.max(0, this.stumble - dt);
      intent.x = intent.y = 0; intent.jump = false; intent.crouch = true;
    }
    if (this.state !== 'ridden') { this.player.update(dt, intent); return; }
    const p = this.player.body.position, normal = this.player.body.groundNormal;
    if (Math.hypot(intent.x, intent.y) > 0.05) this.cruise = 0;
    const mag = this.cruise ? (this.cruise === 1 ? 0.5 : 1) : Math.hypot(intent.x, intent.y);
    const target = intent.yaw - Math.atan2(intent.x, intent.y);
    const grade = (normal.x * Math.sin(this.yaw) + normal.z * Math.cos(this.yaw)) / Math.max(0.2, normal.y);
    const step = rideStep(this.speed, this.yaw, target, mag, intent.sprint || this.cruise === 3, grade,
      this.def.realm === 'forest' ? this.world.waterY(p.x, p.z) - p.y : 0, true, dt, this.speeds, this.tack);
    this.yaw = step.yaw;
    this.targetSpeed = step.target;
    const reach = 0.65 + step.speed * dt;
    const clear = this.ground(p.x - Math.sin(this.yaw)*reach, p.y,
      p.z - Math.cos(this.yaw)*reach, 0.48 + 0.5*reach) !== null;
    this.barrier = this.groundIssue;
    this.riding.yaw = this.yaw;
    const supported = this.player.body.grounded || this.ground(p.x,p.y,p.z,0.46) !== null;
    this.riding.mountSpeed = clear && supported ? step.speed : 0;
    this.riding.dry = this.def.realm !== 'forest';
    this.riding.y = this.riding.mountSpeed > 0 ? 1 : 0;
    const x = p.x, y = p.y, z = p.z;
    this.player.update(dt, this.riding);
    if ((Math.abs(x-p.x) + Math.abs(z-p.z) > 0.0001) && this.ground(p.x, y, p.z) === null) {
      this.barrier = this.groundIssue;
      this.player.teleport(x, y, z);
    }
    this.speed = Math.min(step.speed, Math.hypot(p.x - x, p.z - z) / dt);
    this.lean = THREE.MathUtils.damp(this.lean, step.turn / dt * this.speed * 0.018, 7, dt);
    this.position.copy(p);
  }

  draw(dt: number) {
    const mesh = this.animal.mesh;
    mesh.visible = this.inRealm && this.state !== 'stabled';
    if (!mesh.visible) return;
    const speed = this.speed, s = this.speeds;
    // Planted-hoof travel measured by scripts/mount-strides.mjs.
    const gait = speed <= s.walk ? 0 : speed <= s.trot
      ? (speed - s.walk) / (s.trot - s.walk)
      : 1 + Math.min(1, (speed - s.trot) / (s.gallop - s.trot));
    const [walk, trot, gallop] = this.def.strides;
    const cycle = gait <= 1 ? THREE.MathUtils.lerp(walk, trot, gait)
      : THREE.MathUtils.lerp(trot, gallop, gait-1);
    const pace = gait <= 1 ? THREE.MathUtils.lerp(0.26, 0.55, gait)
      : THREE.MathUtils.lerp(0.55, 1, gait-1);
    this.pose.pace = pace * Math.min(1, speed / 0.55);
    const phaseStep = speed * dt / cycle * tau;
    this.pose.gait += phaseStep;
    this.pose.time += dt;
    this.pose.state = speed > 0.1 ? 'wander' : 'idle';
    this.animal.pose(this.pose);
    mesh.position.copy(this.position);
    const floor = this.world.physics.raycast(this.origin.set(this.position.x, this.position.y+0.55, this.position.z),
      down, 1.3, Layer.World | Layer.Prop);
    const n = this.state === 'ridden' && this.player.body.grounded
      ? this.player.body.groundNormal : floor?.normal ?? this.origin.set(0, 1, 0);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const pitch = Math.atan2(-n.x*sin-n.z*cos, n.y);
    const roll = Math.atan2(n.x*cos-n.z*sin, n.y);
    mesh.rotation.set(THREE.MathUtils.damp(mesh.rotation.x, THREE.MathUtils.clamp(pitch, -0.76, 0.76), 14, dt),
      this.yaw + Math.PI, THREE.MathUtils.damp(mesh.rotation.z, THREE.MathUtils.clamp(roll, -0.45, 0.45)-this.lean, 12, dt), 'YXZ');
    this.hooves.update(speed, phaseStep);
    this.riderFeet.copy(this.seat);
    this.spine.localToWorld(this.riderFeet);
    this.riderFeet.y -= 0.55; // crouched hips at 0.66 m, pelvis radius 0.13 m
    if (this.state === 'mounting' || this.state === 'dismounting') {
      // lane R: a step to the animal's flank, then up and over into the saddle (dismounting: the same
      // path backwards). u runs 0 (on the ground, at the shore) to 1 (seated).
      const k = this.timer / this.duration, u = this.state === 'mounting' ? k : 1 - k;
      const sx = this.riderFeet.x, sy = this.riderFeet.y, sz = this.riderFeet.z;
      // the flank on the shore's side: beside the seat, across the animal's back
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), side = (this.shore.x - sx) * rx + (this.shore.z - sz) * rz >= 0 ? 1 : -1;
      const fx = sx + rx * side * FLANK, fz = sz + rz * side * FLANK, fy = this.position.y;
      if (u < STEP) {
        const v = THREE.MathUtils.smoothstep(u / STEP, 0, 1);
        this.riderFeet.set(this.shore.x + (fx - this.shore.x) * v, this.shore.y + (fy - this.shore.y) * v, this.shore.z + (fz - this.shore.z) * v);
      } else {
        const v = (u - STEP) / (1 - STEP), e = 1 - (1 - v) * (1 - v);   // up fast, over slower
        const o = THREE.MathUtils.smoothstep(v, 0.15, 1);
        this.riderFeet.set(fx + (sx - fx) * o, fy + (sy - fy) * e + Math.sin(Math.PI * v) * 0.22, fz + (sz - fz) * o);
      }
    }
  }

  /**
   * Lane W: the rider is indoors (a teleport, a load, anything that set her down inside while astride):
   * she is on foot where she stands, and the animal waits outside the door at (x, y, z), which faces out
   * along (nx, nz), the first clear ground 2.5 to 8 m out, to be mounted again when she comes out. With
   * no clear ground out there it goes back to the stable. The review saw the horse inside the mill.
   */
  waitOutside(x: number, y: number, z: number, nx: number, nz: number) {
    this.stable();
    this.fetching = false;
    for (const dist of [2.5, 3.5, 5, 6.5, 8]) for (const side of [0, 1.2, -1.2]) {
      const px = x + nx * dist - nz * side, pz = z + nz * dist + nx * side;
      const floor = this.ground(px, this.world.physics.ground?.height(px, pz) ?? y, pz, 1.2);
      if (floor === null) continue;
      let blocked = false;
      for (const h of [0.7, 1.55]) this.world.physics.overlapSphere(this.origin.set(px, floor + h, pz), 0.38, Layer.World | Layer.Prop, () => { blocked = true; });
      if (blocked) continue;
      this.position.set(px, floor, pz);
      // side on to the door, so the saddle is the first thing she sees coming out
      this.yaw = Math.atan2(nz, -nx);
      this.state = transition(this.state, 'arrive');
      return true;
    }
    return false;
  }

  /**
   * Unstuck astride (docs/SAVES.md): the rider is off at once, wherever the animal stands, and it waits
   * there (whistled for, it comes); the caller sets her down on open ground. No refusal: a rider held in
   * a trap must never be told to find clear ground first.
   */
  dropRider() {
    if (!this.aboard) return;
    this.stable();
    this.state = transition(this.state, 'arrive');
  }

  park() {
    const wasOut = this.state !== 'stabled';
    this.stable();
    if (wasOut) this.state = transition(this.state, 'arrive');
    this.inRealm = this.animal.mesh.visible = false;
  }

  stable() {
    this.state = transition(this.state, 'stable');
    this.thrown = this.clearLanding = false;
    this.cruise = this.speed = this.lean = 0;
  }
}
