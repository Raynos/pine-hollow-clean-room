// The lodge's hunters in the world: a body for each hunter the scheduler (./hunters.ts) gives one to,
// at most four. A body is the player's own rig (src/game/avatar.ts) with the hunter's Look row
// (src/chars/person.ts LIFE_LOOKS), the phone level beyond 25 m and on the phone tier. It follows the
// hunter's point on the ground at a real pace, keeps clear of the player, the other bodies, walls and
// water, and stops and faces what it does. Riders sit a horse (src/world/beasts.ts buildMount).
// Drawn here, for the lead to restyle: the bodies (Avatar), the horses, nothing else.
import { wrapAngle } from '../../core/noise';
import * as THREE from 'three';
import { Avatar, type AvatarPose, type GroundProbe } from '../avatar';
import { LIFE_LOOKS, HUNTER } from '../../chars/person';
import { buildMount } from '../../world/beasts';
import type { Pose as RigPose, SkinRig } from '../../world/rigs';
import { MOUNTS } from '../data/mounts';
import {Terrain} from '../../world/terrain';
import { groundNormal } from '../../world/layout';
import type { Hunter, HunterSim } from './hunters';
import { NEED, STEP, type WalkGrid } from './walkgrid';
import type { Person } from './town';

/** Bodies nearer the camera than this get the full person; farther, the phone level. */
export const NEAR_LOD = 25;
/** At most this many bodies at the full level at once: four full bodies would pass the 60k triangle cap. */
export const FULL = 2;
const R = 0.34;          // a hunter's body radius
const KEEP_PLAYER = 1.25, KEEP_EACH = 1.0;
/** how far below the feet the seat pose's feet go, so a sitting hunter's hips rest on the ground */
const SIT_DROP = 0.42;

type PointXZ={x:number;z:number};

/** A body approaching the current shot segment peels off to its own side. */
export function firingFlank(feet:PointXZ,target:PointXZ,body:PointXZ):PointXZ|null{
  const dx=target.x-feet.x,dz=target.z-feet.z,length=Math.hypot(dx,dz);
  if(length<1)return null;
  const ux=dx/length,uz=dz/length,x=body.x-feet.x,z=body.z-feet.z;
  const forward=x*ux+z*uz,side=x*uz-z*ux;
  if(forward<0||forward>length+1||Math.abs(side)>=3)return null;
  const step=(side<0?-1:1)*5;
  return {x:body.x+uz*step-ux,z:body.z-ux*step-uz};
}

export interface CrowdWorld {
  sweep(x: number, y: number, z: number, r: number, y0: number, y1: number, dx: number, dz: number, dist: number): number;
  waterY(x: number, z: number): number;
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
}

/** One hunter's drawn self: built on first need, kept for when they come back. */
interface Body {
  h: Hunter;
  near: Avatar | null; far: Avatar | null; cur: Avatar | null;
  horse: SkinRig | null; horsePose: RigPose; seat: THREE.Vector3 | null; spine: THREE.Bone | null;
  pos: THREE.Vector3; yaw: number; speed: number; stride: number;
  /** the horse while its rider is off it: where it stands */
  hx: number; hz: number; hyaw: number; mountT: number; seated: boolean;
  /** the rider's feet on the saddle, while seated */
  seatPos: THREE.Vector3;
  /** what the body looks at and whether it holds its weapon up (set by the fight, ./fight.ts) */
  aim: { x: number; y: number; z: number } | null;
  face: number | null;
  shown: boolean;
  carry: string;
  /** metres from the camera, this frame */
  cam: number;
  /** lane N: the walk grid's path to the hunter's point (snapped to where a body fits), its next
   *  point, and the point it was planned for */
  path: [number, number][] | null; pi: number; px: number; pz: number;
}

const _v = new THREE.Vector3(), _n = new THREE.Vector3();

export class Crowd {
  shotTarget?:(h:Hunter)=>PointXZ|undefined;
  readonly group = new THREE.Group();
  readonly bodies = new Map<string, Body>();
  /** live plate positions for the HUD (a Vec3 per hunter with a body) */
  readonly plates = new Map<string, THREE.Vector3>();
  private readonly strides = MOUNTS[0].strides; private readonly hs = MOUNTS[0].speeds;

  /** lane N: the walk grid (bodies on foot walk its paths, with no physics casts), and the other
   *  people to keep clear of (the townsfolk) */
  nav: WalkGrid | null = null;
  others: () => readonly Person[] = () => [];
  /** steps taken on the grid and by the old sweeps (for logs) */
  readonly steps = { grid: 0, sweep: 0 };

  constructor(private readonly sim: HunterSim, private readonly world: CrowdWorld, private readonly ground: GroundProbe, private readonly phone: boolean) {
    this.group.name = 'life:hunters';
  }

  /** Where a body may be put down near (x, z): the nearest spot it fits, when the grid knows. */
  private fit(x: number, z: number): [number, number] {
    const n = this.nav?.known(x, z) ? this.nav.nearest(x, z, NEED, 4) : null;
    return n ?? [x, z];
  }

  body(id: string): Body | undefined { return this.bodies.get(id); }

  /** Per frame. `show`: the forest floor is the player's realm (else every body is put away). */
  update(dt: number, feet: THREE.Vector3, cam: THREE.Vector3, show: boolean): void {
    const cut = this.sim.cuts !== this.cuts; this.cuts = this.sim.cuts;
    this.live.length = 0;
    for (const h of this.sim.hunters) {
      let b = this.bodies.get(h.def.id);
      if (!h.body || !show) { if (b?.shown) this.hide(b); continue; }
      if (!b) b = this.make(h);
      if (!b.shown || cut) this.appear(b);
      this.steer(b, dt, feet, cam);
      b.cam = cam.distanceTo(b.pos);
      this.live.push(b);
    }
    // the full person for the two nearest within NEAR_LOD, the phone level for the rest (the cost cap)
    this.live.sort((a, c) => a.cam - c.cam);
    this.live.forEach((b, i) => this.draw(b, dt, feet, cam, !this.phone && i < FULL && b.cam < NEAR_LOD));
  }
  private cuts = 0;
  private readonly live: Body[] = [];

  private make(h: Hunter): Body {
    const b: Body = {
      h, near: null, far: null, cur: null, horse: null, seat: null, spine: null,
      horsePose: { gait: 0, pace: 0, state: 'idle', t: 0, dur: 1, atk: '', time: 0, hit: 0, phase: 0, aggro: false, dying: 0 },
      pos: new THREE.Vector3(h.x, 0, h.z), yaw: h.yaw, speed: 0, stride: 0, hx: h.x, hz: h.z, hyaw: h.yaw, mountT: 0, seated: false, seatPos: new THREE.Vector3(), aim: null, face: null, shown: false, carry: '', cam: 0,
      path: null, pi: 0, px: NaN, pz: NaN,
    };
    b.pos.y = this.ground(h.x, h.z, 60);
    this.bodies.set(h.def.id, b);
    return b;
  }

  private avatar(b: Body, nearLod: boolean): Avatar {
    const key = nearLod ? 'near' : 'far';
    let a = b[key];
    if (!a) {
      a = new Avatar({ phone: !nearLod, ground: this.ground, look: LIFE_LOOKS[b.h.def.look] ?? HUNTER });
      a.group.name = 'life:' + b.h.def.id + ':' + key; a.group.visible = false;
      // no cast shadows: they double the draws and triangles; the feet's contact shadows ground them
      a.group.traverse((o) => { o.castShadow = false; });
      this.group.add(a.group); b[key] = a;
    }
    return a;
  }

  warm(feet: THREE.Vector3): void {
    for (const h of this.sim.hunters) {
      const d = Math.hypot(h.x-feet.x, h.z-feet.z);
      if (d > 90) continue;
      const b = this.bodies.get(h.def.id) ?? this.make(h);
      const far = this.avatar(b, false);
      if (b.cur !== far) far.setCarry([h.def.weapon], null, []);
      if (!this.phone && d < NEAR_LOD + 8) {
        const near = this.avatar(b, true);
        if (b.cur !== near) near.setCarry([h.def.weapon], null, []);
      }
      if (h.def.rides && !b.horse) this.horseRig(b).mesh.visible = false;
    }
  }

  private appear(b: Body): void {
    // a body takes up where its hunter's point is: it was out of the player's sight until now
    // the terrain first (a hint far below finds no deck), then any deck or step just above it
    const [ax, az] = this.fit(b.h.x, b.h.z);
    const g = this.ground(ax, az, -1e4);
    b.pos.set(ax, this.ground(ax, az, g + 1.2), az); b.yaw = b.h.yaw; b.speed = 0; b.path = null;
    // a rider off their horse left it standing a little to one side
    const off = b.h.leg.mounted ? 0 : 2.6;
    b.hx = b.h.x + Math.cos(b.h.yaw) * off; b.hz = b.h.z - Math.sin(b.h.yaw) * off; b.hyaw = b.h.yaw; b.mountT = b.h.leg.mounted ? 1 : 0; b.seated = b.h.leg.mounted && b.h.leg.kind === 'walk';
    b.shown = true; b.carry = '';
  }

  private hide(b: Body): void {
    b.shown = false;
    for (const a of [b.near, b.far]) if (a) a.group.visible = false;
    if (b.horse) b.horse.mesh.visible = false;
    b.cur = null;
  }

  /** Follow the hunter's point at a real pace: around the player and the others, never through walls or into water. */
  private steer(b: Body, dt: number, feet: THREE.Vector3, cam: THREE.Vector3): void {
    const h = b.h, p = b.pos;
    const target=this.shotTarget?.(h);
    const goal=target ? firingFlank(feet,target,p)??h : h;
    let dx = goal.x - p.x, dz = goal.z - p.z;
    const dist = Math.hypot(dx, dz);
    // far behind its point and out of the player's sight: catch up unseen
    if (dist > 10 && !this.world.los(cam.x, cam.y, cam.z, p.x, p.y + 1.4, p.z)) { const [ax, az] = this.fit(goal.x, goal.z); p.set(ax, this.ground(ax, az, this.ground(ax, az, -1e4) + 1.2), az); b.speed = 0; b.path = null; return; }
    if (h.leg.kind === 'down') { b.speed = 0; return; }
    // on foot where the walk grid is baked: its paths, no physics casts (lane N)
    const nav = this.nav;
    if (nav && !(h.leg.mounted && h.leg.kind === 'walk')) {
      nav.want(p.x, p.z, 8); nav.want(goal.x, goal.z, 4);
      if (nav.known(p.x, p.z) && nav.known(goal.x, goal.z)) { this.walkGrid(b, dt, feet, nav,goal); return; }
    }
    this.steps.sweep++;
    const pace = h.speed > 0.05 ? h.speed * 1.12 + 0.25 : 1.7;
    let vx = 0, vz = 0;
    if (dist > 0.12) { const s = Math.min(pace, dist * 3); vx = (dx / dist) * s; vz = (dz / dist) * s; }
    // keep clear of the player and of each other
    const px = p.x - feet.x, pz = p.z - feet.z, pd = Math.hypot(px, pz);
    if (pd < KEEP_PLAYER + 0.6 && pd > 1e-3 && Math.abs(p.y - feet.y) < 2) { const k = (KEEP_PLAYER + 0.6 - pd) * 4; vx += (px / pd) * k; vz += (pz / pd) * k; }
    for (const o of this.bodies.values()) {
      if (o === b || !o.shown) continue;
      const ox = p.x - o.pos.x, oz = p.z - o.pos.z, od = Math.hypot(ox, oz);
      if (od < KEEP_EACH + 0.4 && od > 1e-3) { const k = (KEEP_EACH + 0.4 - od) * 3; vx += (ox / od) * k; vz += (oz / od) * k; }
    }
    const v = Math.hypot(vx, vz);
    if (v < 1e-3) { b.speed = 0; return; }
    let step = Math.min(v * dt, 1.2); const ux = vx / v, uz = vz / v;
    // walls, trunks and rocks stop a body (it slides along them); deep water never takes one
    let mx = ux, mz = uz, got = this.world.sweep(p.x, p.y, p.z, R, 0.4, 1.6, ux, uz, step);
    if (got < step * 0.5) for (const turn of [0.7, -0.7, 1.3, -1.3]) {
      const c = Math.cos(turn), s = Math.sin(turn), tx = ux * c - uz * s, tz = ux * s + uz * c;
      const g = this.world.sweep(p.x, p.y, p.z, R, 0.4, 1.6, tx, tz, step);
      if (g > got + 0.02) { got = g; mx = tx; mz = tz; }
    }
    step = got;
    const nx = p.x + mx * step, nz = p.z + mz * step;
    const ny = this.ground(nx, nz, p.y + 0.6);
    if (this.world.waterY(nx, nz) > ny + 0.45 || ny - p.y > 0.9) { b.speed = 0; return; }
    b.speed = step / dt; b.stride += step * 1.7;
    p.set(nx, ny, nz);
    dx = mx; dz = mz;
    if (b.speed > 0.25) b.yaw = Math.atan2(dx, dz);
  }

  /** Follow the hunter's point by the walk grid: a path round what stands there, kept clear of the
   *  player, the other bodies and the townsfolk; a body stood in its way waits or goes round. */
  private walkGrid(b: Body, dt: number, feet: THREE.Vector3, nav: WalkGrid,goal:PointXZ): void {
    const h = b.h, p = b.pos;
    this.steps.grid++;
    // the goal: the hunter's point, or the nearest spot a body fits; a new path once it moves on
    if (!b.path || Math.hypot(goal.x - b.px, goal.z - b.pz) > 1.2) {
      b.px = goal.x; b.pz = goal.z; b.pi = 0;
      const g = nav.nearest(goal.x, goal.z, NEED, 4);
      b.path = g ? nav.path(p.x, p.z, g[0], g[1], NEED, 2) : null;
    }
    let vx = 0, vz = 0;
    const pace = h.speed > 0.05 ? h.speed * 1.12 + 0.25 : 1.7;
    if (b.path) {
      const P = b.path;
      while (b.pi < P.length - 1 && Math.hypot(P[b.pi][0] - p.x, P[b.pi][1] - p.z) < 0.15) b.pi++;
      const dx = P[b.pi][0] - p.x, dz = P[b.pi][1] - p.z, d = Math.hypot(dx, dz);
      // the last leg slows into the point; the legs before it go at the pace
      if (d > 0.08) { const s = b.pi < P.length - 1 ? pace : Math.min(pace, d * 3); vx = (dx / d) * s; vz = (dz / d) * s; }
    }
    // keep clear of the player, the other bodies and the townsfolk
    const px = p.x - feet.x, pz = p.z - feet.z, pd = Math.hypot(px, pz);
    if (pd < KEEP_PLAYER + 0.6 && pd > 1e-3 && Math.abs(p.y - feet.y) < 2) { const k = (KEEP_PLAYER + 0.6 - pd) * 4; vx += (px / pd) * k; vz += (pz / pd) * k; }
    for (const o of this.bodies.values()) {
      if (o === b || !o.shown) continue;
      const ox = p.x - o.pos.x, oz = p.z - o.pos.z, od = Math.hypot(ox, oz);
      if (od < KEEP_EACH + 0.4 && od > 1e-3) { const k = (KEEP_EACH + 0.4 - od) * 3; vx += (ox / od) * k; vz += (oz / od) * k; }
    }
    for (const o of this.others()) {
      const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz), keep = R + o.r + 0.5;
      if (od < keep && od > 1e-3) { const k = (keep - od) * 4; vx += (ox / od) * k; vz += (oz / od) * k; }
    }
    const v = Math.hypot(vx, vz);
    if (v < 0.05) { b.speed = 0; return; }
    const step = Math.min(v * dt, 1.2), ux = vx / v, uz = vz / v, here = nav.clearance(p.x, p.z);
    // only onto ground a body fits (or, squeezed, onto roomier ground), with no ledge between
    const ok = (x: number, z: number): boolean => { const c = nav.clearance(x, z); return (c >= 0.31 || c > here + 0.01) && Math.abs(nav.height(x, z) - nav.height(p.x, p.z)) <= STEP; };
    let mx = 0, mz = 0, got = false;
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
      const c = Math.cos(turn), s = Math.sin(turn), tx = ux * c - uz * s, tz = ux * s + uz * c;
      if (ok(p.x + tx * step, p.z + tz * step)) { mx = tx; mz = tz; got = true; break; }
    }
    if (!got) { b.speed = 0; b.path = null; return; }
    const nx = p.x + mx * step, nz = p.z + mz * step;
    p.set(nx, nav.floorAt(nx, nz), nz);
    b.speed = step / dt; b.stride += step * 1.7;
    if (b.speed > 0.25) b.yaw = Math.atan2(mx, mz);
  }

  private draw(b: Body, dt: number, feet: THREE.Vector3, cam: THREE.Vector3, nearLod: boolean): void {
    const h = b.h;
    const a = this.avatar(b, nearLod);
    if (b.cur !== a) { if (b.cur) b.cur.group.visible = false; a.group.visible = true; b.cur = a; b.carry = ''; }
    a.group.position.y=0;
    const pose = this.sim.pose(h);
    // what they carry: their weapon on the back, in the hands when it is up
    const key = h.def.weapon + (b.aim ? '!' : '');
    if (b.carry !== key) { b.carry = key; a.setCarry([h.def.weapon], b.aim ? h.def.weapon : null, []); }
    // the horse: under the rider on a mounted leg; left standing where they got off otherwise
    const mounted = h.leg.mounted && h.leg.kind === 'walk';
    b.mountT = Math.max(0, Math.min(1, b.mountT + (mounted ? dt : -dt) * 1.6));
    if (h.def.rides) this.horse(b, dt, mounted,cam);
    // facing: the way they go; else the fire, the camp, the target; a look at the player close by
    const toP = Math.atan2(feet.x - b.pos.x, feet.z - b.pos.z), pd = Math.hypot(feet.x - b.pos.x, feet.z - b.pos.z);
    let face = b.yaw;
    if (b.speed < 0.25) {
      if (b.aim) face = Math.atan2(b.aim.x - b.pos.x, b.aim.z - b.pos.z);
      else if (b.face !== null) face = b.face;
      else if (pd < 7) face = toP;
      else if (h.leg.kind === 'rest' || h.leg.kind === 'hunt' || h.leg.kind === 'answer') face = Math.atan2(h.leg.cx - b.pos.x, h.leg.cz - b.pos.z);
      b.yaw += wrapAngle(face - b.yaw) * Math.min(1, dt * 3);
    }
    const look = b.aim ? Math.atan2(b.aim.x - b.pos.x, b.aim.z - b.pos.z) : pd < 9 ? toP : b.yaw;
    a.pitch = b.aim ? Math.atan2(b.aim.y - (b.pos.y + 1.5), Math.hypot(b.aim.x - b.pos.x, b.aim.z - b.pos.z)) : 0;
    const sit = pose === 'sit' || pose === 'down';
    const P: AvatarPose = { speed: b.speed, moveYaw: b.yaw + Math.PI, grounded: true, crouch: sit, swimming: false, vy: 0, stride: b.stride };
    if (b.seated && b.horse && b.seat && b.spine) {
      _v.copy(b.seat); b.spine.localToWorld(_v); _v.y -= 0.55;   // the mount's own seat rule (src/game/mount.ts, Mount.draw)
      b.seatPos.copy(_v);
      P.speed = 0; P.face = b.hyaw + Math.PI; P.ride = 'sit'; P.astride = true; P.crouch = true;
      a.update(dt, _v, look + Math.PI, P, false);
      return;
    }
    const offset=Terrain.footOffset(b.pos.x,b.pos.y,b.pos.z,cam.x,cam.z);
    if (sit) {
      // seated on the ground, knees up: the rider's seat pose with the hips brought down to the ground
      P.ride = 'sit'; P.face = b.yaw + Math.PI;
      _v.copy(b.pos); _v.y -= SIT_DROP;
      a.update(dt, _v, look + Math.PI, P, false);
      a.group.position.y=offset;
      return;
    }
    if (b.speed < 0.25) P.face = b.yaw + Math.PI;
    a.update(dt, b.pos, look + Math.PI, P, !!b.aim);
    a.group.position.y=offset;
  }

  private horseRig(b: Body): SkinRig {
    if (!b.horse) {
      const tint = [0x3b2618, 0x5a3a22, 0x2a1e16, 0x6a5040][Math.abs(b.h.def.id.charCodeAt(0) + b.h.def.id.length) % 4];
      b.horse = buildMount('horse', tint); b.horse.mesh.name = 'life:horse:' + b.h.def.id; b.horse.mesh.castShadow = false;
      b.spine = b.horse.mesh.skeleton.getBoneByName('spine') ?? null;
      b.seat = b.spine ? b.spine.worldToLocal((b.horse.mesh.userData.seat as THREE.Vector3).clone()) : null;
      this.group.add(b.horse.mesh);
    }
    return b.horse;
  }

  private horse(b: Body, dt: number, mounted: boolean,cam:THREE.Vector3): void {
    const horse = this.horseRig(b), m = horse.mesh;
    m.visible = true;
    let speed = 0;
    if (mounted) {
      // called over first if it stands apart, then it carries the body: it is where the body is
      const mx = b.pos.x - b.hx, mz = b.pos.z - b.hz, md = Math.hypot(mx, mz);
      const s = b.seated ? md : Math.min(md, 6 * dt);
      if (md > 1e-4) { b.hx += (mx / md) * s; b.hz += (mz / md) * s; }
      speed = s / Math.max(dt, 1e-3); if (speed > 0.2) b.hyaw = Math.atan2(mx, mz);
      b.seated = md - s < 0.6;
    } else b.seated = false;
    const s = this.hs, [w, t, g] = this.strides;
    const gait = speed <= s.walk ? 0 : speed <= s.trot ? (speed - s.walk) / (s.trot - s.walk) : 1 + Math.min(1, (speed - s.trot) / (s.gallop - s.trot));
    const cycle = gait <= 1 ? w + (t - w) * gait : t + (g - t) * (gait - 1);
    const P = b.horsePose; P.pace = (gait <= 1 ? 0.26 + 0.29 * gait : 0.55 + 0.45 * (gait - 1)) * Math.min(1, speed / 0.55);
    P.gait += (speed * dt / cycle) * Math.PI * 2; P.time += dt; P.state = speed > 0.1 ? 'wander' : 'idle';
    horse.pose(P);
    const y = this.ground(b.hx, b.hz, b.pos.y + 1);
    m.position.set(b.hx,y+Terrain.footOffset(b.hx,y,b.hz,cam.x,cam.z),b.hz);
    groundNormal(b.hx, b.hz, _n);
    const sn = Math.sin(b.hyaw), cs = Math.cos(b.hyaw);
    m.rotation.set(Math.max(-0.6, Math.min(0.6, Math.atan2(_n.x * sn + _n.z * cs, _n.y))), b.hyaw, 0, 'YXZ');
    m.updateMatrixWorld();
  }
}
