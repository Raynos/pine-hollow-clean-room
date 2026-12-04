// The hunter's turntable: ?zoo=hunter shows the player's own avatar alone in the game's light, driven
// by query values instead of the controller, so stills and strips repeat exactly.
//   pose=idle|walk|run|sprint|crouch|jump|climb|swim|hang|paddle|sit|lift|aim|turn   speed=<m/s>
//   at=x,z,yaw (where she stands or starts; yaw in degrees is the way she faces and walks)
//   az=<deg round her, 0 is in front> dist=<m> h=<camera height> th=<target height> fov=<deg> face=1 (close-up)
//   follow=0 (camera stays where it started)   spin=<deg/s>
//   gear=bow,lever,revolver  hw=<weapon in hand>  charms=charm,feather  lod=phone
//   dbg=normals|light|mask|weights   hold=1 (time stands still; step it with __hz.adv(seconds))
// From the console: __hz.set('az', 90), __hz.adv(0.1), __hz.stats().
import * as THREE from 'three';
import type { Avatar, AvatarPose } from './avatar';

type Ground = (x: number, z: number) => number;
const DBG: Record<string, number> = { normals: 1, light: 2, mask: 3, weights: 4 };
const SPEED: Record<string, number> = { idle: 0, walk: 3.2, run: 5.4, sprint: 7.6, crouch: 1.8, jump: 5.4, swim: 2.6, hang: 0, paddle: 0, sit: 0, lift: 0, aim: 0, turn: 0 };

export class HunterZoo {
  readonly v: Record<string, number> = { az: 30, dist: 3.4, h: 1.25, th: 0.95, fov: 34, spin: 0, follow: 1, pitch: 0, lookYaw: 0 };
  pose: string; speed: number; hold: boolean; time = 0;
  private readonly feet = new THREE.Vector3(); private readonly cam0 = new THREE.Vector3(); private yaw: number; private vy = 0; private air = false; private jumpT = 0.6; private y = 0;
  private readonly p: AvatarPose = { speed: 0, moveYaw: 0, grounded: true, crouch: false, swimming: false, vy: 0, stride: 0 };

  constructor(q: URLSearchParams, private readonly avatar: Avatar, private readonly ground: Ground, at: number[]) {
    this.pose = q.get('pose') ?? 'idle'; this.speed = q.has('speed') ? Number(q.get('speed')) : SPEED[this.pose] ?? 0; this.hold = q.has('hold');
    this.yaw = ((at[2] ?? 0) * Math.PI) / 180; this.feet.set(at[0], ground(at[0], at[1]), at[1]); this.y = this.feet.y;
    if (q.get('face')) Object.assign(this.v, { az: 18, dist: 0.62, h: 1.6, th: 1.585, fov: 30 });
    for (const k of Object.keys(this.v)) if (q.has(k)) this.v[k] = Number(q.get(k));
    avatar.setDebug(DBG[q.get('dbg') ?? ''] ?? 0);
    const gear = q.has('gear') ? q.get('gear')!.split(',').filter(Boolean) : ['bow', 'lever', 'revolver'], hw = q.get('hw') ?? (this.pose === 'aim' ? gear[0] ?? null : null);
    avatar.setCarry(gear, hw, q.has('charms') ? q.get('charms')!.split(',') : ['charm', 'feather']);
    avatar.setHidden(false);
    (window as unknown as Record<string, unknown>).__hz = { set: (k: string, n: number) => { this.v[k] = n; }, adv: (s: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) this.step(1 / 60); return this.stats(); }, stats: () => this.stats(), zoo: this,
      pose: (name: string, speed?: number) => { this.pose = name; this.speed = speed ?? SPEED[name] ?? 0; },
      carry: (g: string, held?: string) => avatar.setCarry(g.split(',').filter(Boolean), held ?? null, ['charm', 'feather']) };
    this.step(1 / 60); this.cam0.copy(this.feet);
    // let the cloth and the springs come to rest before the first frame
    if (this.pose === 'idle' || this.hold) for (let i = 0; i < 90; i++) this.step(1 / 60);
  }
  stats(): Record<string, unknown> {
    const a = this.avatar.anim;
    return { t: +this.time.toFixed(3), slide: +a.slide.toFixed(4), travel: +a.travel.toFixed(2), slidePerMetre: a.travel > 0 ? +(a.slide / a.travel).toFixed(5) : 0, tris: this.avatar.tris, bones: this.avatar.person.skel.bones.length, x: +this.feet.x.toFixed(2), z: +this.feet.z.toFixed(2) };
  }
  update(dt: number): void { if (!this.hold) this.step(dt); }

  private step(dt: number): void {
    this.time += dt; const p = this.p, pose = this.pose, f = this.feet;
    if (pose === 'turn') this.yaw += dt * 1.6 * Math.sign(Math.sin(this.time * 0.9));
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let speed = this.speed;
    if (pose === 'startstop') speed = Math.sin(this.time * 1.3) > 0 ? this.speed || 5.4 : 0;
    f.x += fx * speed * dt; f.z += fz * speed * dt;
    const g = this.ground(f.x, f.z);
    if (pose === 'jump') {
      this.jumpT -= dt;
      if (!this.air && this.jumpT <= 0) { this.air = true; this.vy = Math.sqrt(2 * 22 * 1.15); this.jumpT = 1.7; }
      if (this.air) { this.vy -= (this.vy > 0 ? 22 : 30) * dt; this.y += this.vy * dt; if (this.y <= g && this.vy < 0) { this.y = g; this.air = false; p.vy = this.vy; } } else this.y = g;
    } else this.y = g;
    f.y = this.y;
    p.speed = speed; p.moveYaw = this.yaw + Math.PI; p.grounded = !this.air; p.vy = this.air ? this.vy : 0; p.crouch = pose === 'crouch' || pose === 'sit' || pose === 'paddle'; p.swimming = pose === 'swim'; p.climb = pose === 'climb' ? ((this.time % 1.2) < 0.4 ? (this.time % 1.2) / 0.4 : -1) : undefined;
    p.ride = pose === 'hang' ? 'hang' : pose === 'paddle' ? 'paddle' : pose === 'sit' || pose === 'lift' ? 'sit' : undefined; p.face = p.ride ? this.yaw + Math.PI : undefined;
    this.avatar.pitch = this.v.pitch;
    // the camera's heading, as the game gives it: by default she looks the way she faces
    this.avatar.update(dt, f, this.yaw + Math.PI + (this.v.lookYaw * Math.PI) / 180, p, pose === 'aim');
    this.v.az += this.v.spin * dt;
  }

  camera(c: THREE.PerspectiveCamera): void {
    const v = this.v, o = v.follow ? this.feet : this.cam0, a = this.yaw + (v.az * Math.PI) / 180;
    c.position.set(o.x + Math.sin(a) * v.dist, o.y + v.h, o.z + Math.cos(a) * v.dist);
    c.lookAt(o.x, o.y + v.th, o.z);
    if (c.fov !== v.fov) { c.fov = v.fov; c.updateProjectionMatrix(); }
  }
}
