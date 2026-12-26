// Weapons at runtime: firing, draw / charge, reloads, projectiles, hit resolution, aim assist,
// and the first-person presentation (sway, bob, recoil, reload and equip motion).
import * as THREE from 'three';
import { canopyAt, type Gfx } from '../core/gfx';
import { Layer, type Physics } from '../core/physics';
import { clamp, damp, lerp } from '../core/noise';
import type { CameraRig } from './rig';
import type { Fx, Surface } from '../fx/fx';
import type { SfxId } from '../audio/types';
import { audio } from '../audio/audio';
import type { Vec3, WeaponDef, WeaponId } from './types';
import { buildArrow, buildViewModel, type ViewModel, type VMState } from './viewmodels';
import { assist, type AimTarget } from './aimassist';
import { BALLISTICS, launchDir, rayStart, zeroPoint } from './ballistics';

export interface TargetHit { enemy: unknown; part: 'body' | 'weak'; dist: number; point: Vec3; /** granted by the near-miss allowance, not a touch */ near?: boolean }
export interface Targets {
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, radius?: number): TargetHit | null;
  /** returns true if the target died */
  damage(enemy: unknown, def: WeaponDef, distance: number, part: 'body' | 'weak', point: Vec3, dir: Vec3, mult: number): boolean;
  splash(x: number, y: number, z: number, radius: number, def: WeaponDef, mult: number, dir: Vec3): number;
  /** A shot segment (unit d, len metres, `flown` metres already flown) that touched no body but passed a weak point within the near-miss allowance (ballistics.ts): that enemy, as a body hit. */
  nearMiss?(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, len: number, flown: number): TargetHit | null;
  /** live enemies as aim help sees them (aimassist.ts) */
  aimTargets?(): readonly AimTarget[];
}
export interface FireIntent { fire: boolean; firePressed: boolean; fireReleased: boolean; aim: boolean; reload: boolean; sprinting: boolean; speed: number; grounded: boolean; vy: number; lookX: number; lookY: number; touch: boolean }

interface Shot { alive: boolean; def: WeaponDef; pos: THREE.Vector3; vel: THREE.Vector3; mesh: THREE.Object3D | null; age: number; mult: number; pierce: number; visOff: THREE.Vector3; last: unknown; stuck: number; glow: boolean; clear: number; nearE: unknown; nearAt: number; nearPt: Vec3; wet: boolean }

const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Vector3(), _e = new THREE.Euler(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
const NEG_Z = new THREE.Vector3(0, 0, -1);
const HOT: Record<string, [number, number, number]> = { def: [1, 0.72, 0.36], dwarven: [1, 0.45, 0.12], elven: [0.5, 0.9, 1] };

export class Arsenal {
  /** weapons the player can switch between, in bar order */
  owned: WeaponId[] = [];
  current: WeaponId | null = null;
  /** what is in hand right now (lags `current` by the lower/raise animation) */
  shown: WeaponId | null = null;
  /** 0..1 */
  draw = 0;
  reloadT = 0; reloading = false;
  /** current cone half-angle in degrees (HUD crosshair) */
  spread = 1;
  /** 0..1 aim-assist friction for look sensitivity */
  friction = 0;
  /** true while a target is under the crosshair */
  onTarget = false;
  sinceShot = 99;
  damageMult = 1;
  targets: Targets | null = null;
  /** fight over the shoulder (third person) instead of in first person (Settings, ?tp) */
  thirdPerson = false;
  onBlocked?: () => void;
  onShot?: (def: WeaponDef) => void;
  /**
   * Every place a shot strikes, by surface (lane R4-B): the world's wood, stone, metal, leaf and
   * ground (earth), a water surface it goes into, and a creature's body ('flesh'), each with the
   * point and the face's normal (for flesh, back along the shot). The same three reach fx.impact.
   */
  onWorldHit?: (pos: THREE.Vector3, surface: Surface, normal: THREE.Vector3) => void;
  /** the water surface's height at (x, z), -Infinity where there is none (main: world.waterY) */
  waterY: ((x: number, z: number) => number) | null = null;

  private readonly vms = new Map<WeaponId, ViewModel>();
  private readonly holder = new THREE.Group();
  private vm: ViewModel | null = null;
  private readonly st: VMState = { draw: 0, cycle: 1, reload: 0, ammo: 0, mag: 1, charge: 0, t: 0, loaded: true };
  private cooldown = 0; private cycleT = 1; private cycleDur = 0.3;
  private raise = 0;            // 0 lowered .. 1 up
  private bloom = 0;
  private swayX = 0; private swayY = 0; private bobT = 0;
  private kZ = 0; private kZv = 0; private kR = 0; private kRv = 0; private kRoll = 0; private kRollV = 0;
  private rlS = 0; private cyS = 0; private sprintK = 0; private airY = 0; private roundT = 0; private drawSfx = false;
  private readonly shots: Shot[] = [];
  private readonly muzzleWorld = new THREE.Vector3();
  /**
   * Over the shoulder: the drawn gun's muzzle on the hunter (src/game/avatar.ts muzzle), set by main.
   * The shot is still worked out from the hands point; what is drawn (the tracer, the flash, a bolt's
   * first metres) leaves this muzzle, so it does not start 0.6 m off the barrel (lane K's note).
   */
  drawnMuzzle: ((out: THREE.Vector3) => boolean) | null = null;
  /** where the drawn shot starts: the muzzle on screen (FP: the view model's, TP: the hunter's gun) */
  private readonly drawnFrom = new THREE.Vector3();
  /** metres along the shot from the muzzle that the crosshair already saw clear (the muzzle sits lower than the lens) */
  private clearTo = 0;
  private readonly aimFrom = new THREE.Vector3(); private readonly aimAt = new THREE.Vector3(); private readonly launchD = new THREE.Vector3();
  private t = 0;

  constructor(private readonly gfx: Gfx, private readonly physics: Physics, private readonly rig: CameraRig, private readonly fx: Fx, private readonly defs: Record<WeaponId, WeaponDef>, private readonly surfaceOf: (tag: unknown) => Surface,
    readonly ammo: Partial<Record<WeaponId, number>> = {}) {
    gfx.viewScene.add(this.holder, fx.viewGroup);
    for (let i = 0; i < 24; i++) this.shots.push({ alive: false, def: defs.bow, pos: new THREE.Vector3(), vel: new THREE.Vector3(), mesh: null, age: 0, mult: 1, pierce: 0, visOff: new THREE.Vector3(), last: null, stuck: 0, glow: false, clear: 0, nearE: null, nearAt: 0, nearPt: { x: 0, y: 0, z: 0 }, wet: false });
  }

  def(): WeaponDef | null { return this.shown ? this.defs[this.shown] : null; }
  give(id: WeaponId): void { if (!this.owned.includes(id)) { this.owned.push(id); this.ammo[id] ??= this.defs[id].mag; } }
  equip(id: WeaponId | null): void {
    if (id === this.current) return;
    if (id && !this.owned.includes(id)) return;
    this.current = id; this.reloading = false; this.reloadT = 0; this.draw = 0;
    audio.play(id ? (this.shown ? 'weapon_swap' : 'unholster') : 'holster', { volume: 0.6 });
  }
  cycleWeapon(dir: number): void {
    if (!this.owned.length) return;
    const i = this.current ? this.owned.indexOf(this.current) : -1;
    this.equip(this.owned[(i + dir + this.owned.length) % this.owned.length]);
  }
  /** Ease a draw or charge off without loosing it (a toggled draw cancelled by Esc or a menu). */
  cancelDraw(): void { this.draw = 0; this.drawSfx = false; }
  toggleHolster(last: WeaponId | null): void { this.equip(this.current ? null : last ?? this.owned[0] ?? null); }
  get armed(): boolean { return this.current !== null; }
  get ammoNow(): number { return this.shown ? this.ammo[this.shown] ?? 0 : 0; }

  private model(id: WeaponId): ViewModel {
    let v = this.vms.get(id);
    if (!v) { v = buildViewModel(id); v.root.visible = false; this.holder.add(v.root); this.vms.set(id, v); v.root.traverse((o) => { o.frustumCulled = false; }); }
    return v;
  }
  /** build all owned models up front so the first equip never hitches */
  warm(ids: readonly WeaponId[] = this.owned): void { for (const id of ids) this.model(id); }

  update(dt: number, i: FireIntent): void {
    this.t += dt; this.sinceShot += dt;
    const rig = this.rig;
    // ---- lower / raise on weapon change
    if (this.shown !== this.current) {
      this.raise = Math.max(0, this.raise - dt / 0.16);
      if (this.raise === 0) {
        if (this.vm) this.vm.root.visible = false;
        this.shown = this.current; this.vm = this.shown ? this.model(this.shown) : null;
        if (this.vm) this.vm.root.visible = true;
        this.cooldown = 0; this.cycleT = 1; this.draw = 0; this.bloom = 0;
      }
    } else if (this.shown) this.raise = Math.min(1, this.raise + dt / 0.26);
    rig.wantFP = !this.thirdPerson && (this.current !== null || (this.shown !== null && this.raise > 0));
    rig.tpAim = this.thirdPerson && this.current !== null;
    const def = this.def(), vm = this.vm;
    this.gfx.viewVisible = !!vm && rig.fp > 0.5;
    this.gfx.viewSun = canopyAt(this.gfx.camera.position.x, this.gfx.camera.position.z);
    this.updateShots(dt);
    if (!def || !vm) { rig.wantADS = false; this.spread = 1; this.friction = 0; this.onTarget = false; return; }

    const ready = this.raise >= 1 && this.shown === this.current && (this.thirdPerson || rig.fp > 0.85);
    const mag = def.mag; let ammo = this.ammo[def.id] ?? mag;
    const drawn = def.mode === 'draw' || def.mode === 'charge';
    rig.wantADS = i.aim && !this.reloading && !i.sprinting; rig.adsZoom = def.adsZoom; rig.adsTime = def.adsTime;
    this.cooldown -= dt;
    this.cycleT = Math.min(1, this.cycleT + dt / this.cycleDur);

    // The empty trigger is heard before automatic reload claims the press.
    if (i.firePressed && ready && !this.reloading && ammo === 0 && def.mode !== 'draw')
      audio.play('dry_fire', { volume: 0.6 });
    // ---- reload
    if (ready && !this.reloading && i.reload && ammo < mag && def.mode !== 'draw') this.startReload(def);
    if (ready && !this.reloading && ammo === 0 && def.mode !== 'draw' && this.cooldown <= 0 && (i.firePressed || def.mag === 1 || this.sinceShot > 0.35)) this.startReload(def);
    if (this.reloading) {
      if (def.reloadPerRound) {
        const per = def.reload / mag;
        this.roundT += dt;
        if (this.roundT >= per) { this.roundT -= per; ammo++; this.ammo[def.id] = ammo; audio.play((def.sfx.reload ?? 'reload_shell') as SfxId, { volume: 0.7, pitch: 0.95 + Math.random() * 0.1 }); }
        this.reloadT = clamp((ammo + this.roundT / per) / mag, 0, 1);
        if (ammo >= mag || (i.firePressed && ammo > 0)) { this.reloading = false; this.reloadT = 0; this.cycleT = 0.4; audio.play((def.sfx.cycle ?? 'reload_bolt') as SfxId, { volume: 0.7 }); this.cooldown = 0.25; }
      } else {
        const before = this.reloadT;
        this.reloadT += dt / def.reload;
        if (before < 0.55 && this.reloadT >= 0.55) audio.play((def.sfx.reload ?? 'reload_mag_in') as SfxId, { volume: 0.8 });
        if (this.reloadT >= 1) { this.reloading = false; this.reloadT = 0; ammo = mag; this.ammo[def.id] = ammo; this.cooldown = 0.08; }
      }
    }

    // ---- trigger
    const canFire = ready && !this.reloading && this.cooldown <= 0 && !i.sprinting;
    if (drawn) {
      const dur = def.drawTime ?? 0.6;
      const has = def.mode === 'draw' ? this.cooldown <= 0 : ammo > 0;
      if (i.fire && canFire && has) {
        if (!this.drawSfx) { this.drawSfx = true; if (def.sfx.draw) audio.play(def.sfx.draw as SfxId, { volume: 0.7 }); }
        this.draw = Math.min(1, this.draw + dt / dur);
      } else if (this.draw > 0) {
        if ((i.fireReleased || !i.fire) && canFire && this.draw > 0.22) this.fire(def, vm, def.mode === 'draw' ? 0.3 + 0.7 * this.draw : 0.55 + 0.45 * this.draw, def.mode === 'draw' ? 0.45 + 0.55 * this.draw : 1);
        this.draw = 0; this.drawSfx = false;
      } else this.drawSfx = false;
    } else if (canFire && ammo > 0 && (def.mode === 'auto' ? i.fire : i.firePressed)) this.fire(def, vm, 1, 1);

    // ---- spread
    const ads = rig.ads;
    this.bloom = damp(this.bloom, 0, def.mode === 'auto' ? 5 : 3.2, dt);
    const move = clamp(i.speed / 5.4, 0, 1.3) * (i.grounded ? 1 : 1.6);
    const base = lerp(def.spreadHip, def.spreadAds, ads);
    this.spread = (base + this.bloom + move * def.spreadHip * 0.6 * (1 - ads * 0.7)) * (drawn ? 1.6 - this.draw * 0.75 : 1);

    this.assist(def, i.touch, i.aim, dt);
    this.present(dt, def, vm, i, ammo);
  }

  private startReload(def: WeaponDef): void {
    this.reloading = true; this.reloadT = 0; this.roundT = 0; this.draw = 0;
    audio.play(def.cls === 'crossbow' ? 'crossbow_crank' : def.reloadPerRound ? 'reload_bolt' : def.cls === 'rifle' ? 'rifle_reload_open' : 'reload_mag_out', { volume: 0.7 });
  }

  // ------------------------------------------------------------------ aim assist
  /** true while a hit the near-miss allowance granted is being applied (fight.ts reads it in enemyHit) */
  nearShot = false;
  /** Aim help on (Settings > Aim help); main.ts sets it */
  aimHelp = true;
  private assist(def: WeaponDef, touch: boolean, aimed: boolean, dt: number): void {
    const T = this.targets; this.onTarget = false;
    if (T?.aimTargets) {
      // aimassist.ts: slow-down near a body, a gentle pull while aimed (pillar 2: aim on a trackpad)
      const list = T.aimTargets(), r = this.rig;
      const a = assist(r.eye, r.forward, r.yaw, r.pitch, list, aimed, this.aimHelp, touch, Math.min(dt, 0.1), def.falloff[1] * 1.2);   // the real frame time: the pull is the same per second at 30, 60 or 144 fps
      if (a.target >= 0) {
        const t = list[a.target];
        _m.set(t.x - r.eye.x, t.y - r.eye.y, t.z - r.eye.z); const l = _m.length(); _m.divideScalar(l);
        const wall = this.physics.raycast(r.eye, _m, l, Layer.World);
        if (!wall || wall.dist > l - t.r - 0.3) { this.friction = 1 - a.lookScale; r.yaw += a.yaw; r.pitch += a.pitch; }
        else this.friction = 0;
      } else this.friction = 0;
      const hit = T.raycast(r.eye.x, r.eye.y, r.eye.z, r.forward.x, r.forward.y, r.forward.z, def.falloff[1] * 1.2, 0);
      this.onTarget = !!hit;
      return;
    }
    let f = 0;
    if (T) {
      const e = this.rig.eye, d = this.rig.forward;
      const hit = T.raycast(e.x, e.y, e.z, d.x, d.y, d.z, def.falloff[1] * 1.2, 0);
      const wall = this.physics.raycast(e, d, 260, Layer.World);
      if (hit && (!wall || wall.dist > hit.dist - 0.3)) { this.onTarget = true; f = 0.5; }
      else if (touch) {
        const near = T.raycast(e.x, e.y, e.z, d.x, d.y, d.z, def.falloff[1], 0.9);
        if (near && (!wall || wall.dist > near.dist - 0.5)) f = 0.3;
      }
    }
    this.friction = damp(this.friction, touch ? f : f * 0.2, 14, 1 / 60);
  }

  // ------------------------------------------------------------------ firing
  private fire(def: WeaponDef, vm: ViewModel, dmgMult: number, velMult: number): void {
    const rig = this.rig, eye = rig.eye;
    if (this.thirdPerson) this.handsPoint(this.muzzleWorld); else this.muzzlePoint(vm, this.muzzleWorld);
    // A wall between the stock and the muzzle blocks the action. Do this
    // before spending ammo, advancing the mechanism, or reporting a shot.
    _d.subVectors(this.muzzleWorld,eye);
    const arm = _d.length();
    if (arm>0.01 && this.physics.raycast(eye,_d.normalize(),arm,Layer.World)) {
      this.cooldown=0.24; this.onBlocked?.(); return;
    }
    if (def.mode !== 'draw') this.ammo[def.id] = (this.ammo[def.id] ?? def.mag) - 1;
    this.cooldown = 60 / def.rpm; this.cycleT = 0; this.cycleDur = Math.min(0.9, 60 / def.rpm);
    this.sinceShot = 0;
    this.drawnFrom.copy(this.muzzleWorld);
    // (a gun more than 1.5 m off the hands point is mid-swap or mid-vault: keep the hands point)
    if (this.thirdPerson && this.drawnMuzzle?.(_m) && _m.distanceTo(this.muzzleWorld) < 1.5) this.drawnFrom.copy(_m);
    // the crosshair ray: from the camera (past the hunter in third person) along the view
    rayStart(this.gfx.camera.position, rig.forward, eye, this.aimFrom);
    const pellets = def.pellets ?? 1;
    const hot = HOT[def.cls === 'dwarven' ? 'dwarven' : def.cls === 'elven' ? 'elven' : 'def'];
    for (let k = 0; k < pellets; k++) {
      // a crosshair ray inside the spread cone; the shot leaves the muzzle for the point it touches (ballistics.ts)
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * this.spread * Math.PI / 180;
      _d.copy(rig.forward); _r.copy(rig.right); _u.crossVectors(_r, _d);
      _d.addScaledVector(_r, Math.cos(a) * Math.tan(r)).addScaledVector(_u, Math.sin(a) * Math.tan(r)).normalize();
      const from = this.aimFrom, speed = def.velocity * velMult, falls = speed < BALLISTICS.hitscan;
      const wall = this.physics.raycast(from, _d, BALLISTICS.reach, Layer.World);
      const th = this.targets ? this.targets.raycast(from.x, from.y, from.z, _d.x, _d.y, _d.z, wall ? wall.dist : BALLISTICS.reach) : null;
      zeroPoint(from, _d, th ? th.dist : wall ? wall.dist : null, falls, this.aimAt);
      launchDir(this.muzzleWorld, this.aimAt, speed, def.gravity, this.launchD);
      this.clearTo = this.muzzleWorld.distanceTo(this.aimAt) - 0.3;
      if (!falls) this.hitscan(def, this.muzzleWorld, this.launchD, dmgMult * this.damageMult, hot, this.muzzleWorld.distanceTo(this.aimAt) + (th || wall ? 1 : BALLISTICS.reach));
      else this.launch(def, this.muzzleWorld, this.launchD, dmgMult * this.damageMult, velMult);
    }
    // feel
    const heavy = clamp(def.recoil.kick / 6, 0.1, 1.6);
    rig.recoil(def.recoil.rise * (1 - rig.ads * 0.25), def.recoil.side, def.recoil.recover);
    rig.shake(0.1 + heavy * 0.28); rig.punch(def.cls === 'bow' || def.cls === 'elven' ? -1.2 : 0.8 + heavy * 2.2);
    this.kZv += def.recoil.kick * 0.16; this.kRv += def.recoil.kick * 0.7; this.kRollV += (Math.random() - 0.5) * def.recoil.kick * 0.5;
    this.bloom = Math.min(def.spreadHip * 1.6, this.bloom + (def.mode === 'auto' ? 0.42 : def.spreadHip * 0.55));
    audio.play(def.sfx.fire as SfxId, { volume: 1, pitch: 0.97 + Math.random() * 0.06 });
    if (def.sfx.cycle && !def.reloadPerRound && def.cls !== 'pistol' && def.cls !== 'auto') audio.play(def.sfx.cycle as SfxId, { volume: 0.6, delay: 0.22 });
    if (def.reloadPerRound && def.sfx.cycle) audio.play(def.sfx.cycle as SfxId, { volume: 0.65, delay: def.cls === 'rifle' ? 0.24 : 0.12 });
    if (def.cls !== 'bow' && def.cls !== 'crossbow' && def.cls !== 'elven') {
      // muzzle flash in the weapon layer (over the shoulder: in the world at the hunter's muzzle) + light in the world
      if (this.thirdPerson) this.fx.muzzle(this.drawnFrom, _p.copy(this.aimAt).sub(this.drawnFrom).normalize(), 0.6 + heavy * 0.7, hot, false, def.cls === 'dwarven' ? 2 : 1);
      else { _p.copy(vm.muzzle); vm.root.localToWorld(_p); this.fx.muzzle(_p, NEG_Z, 0.6 + heavy * 0.7, hot, true, def.cls === 'dwarven' ? 2 : 1); }
      this.fx.light(_m.copy(eye).addScaledVector(rig.forward, 1.2), def.cls === 'dwarven' ? 0xff7a30 : 0xffc890, 30 + heavy * 60, 0.07, 18);
      if (def.cls === 'pistol' || def.cls === 'auto') { _p.set(0.04, 0.05, -0.03); vm.root.localToWorld(_p); this.fx.casing(_p, _m.set(0.9 + Math.random() * 0.5, 0.9 + Math.random() * 0.5, 0.15)); }
    }
    this.onShot?.(def);
  }

  /** Over the shoulder: where the hunter's hands hold the muzzle (a little right of and below the eye, forward). */
  private handsPoint(out: THREE.Vector3): void {
    const rig = this.rig;
    out.copy(rig.eye).addScaledVector(rig.right, 0.26).addScaledVector(rig.forward, 0.75); out.y -= 0.22;
  }

  private muzzlePoint(vm: ViewModel, out: THREE.Vector3): void {
    // view-layer point -> world, compensating for the different fields of view
    _p.copy(vm.muzzle); vm.root.updateWorldMatrix(true, false); vm.root.localToWorld(_p);
    const vc = this.gfx.viewCamera, c = this.gfx.camera;
    const kv = Math.tan(vc.fov * Math.PI / 360), km = Math.tan(c.fov * Math.PI / 360);
    const depth = Math.max(0.2, -_p.z);
    out.set((_p.x / (depth * kv)) * km * depth, (_p.y / (depth * kv)) * km * depth, -depth).applyMatrix4(c.matrixWorld);
  }

  private hitscan(def: WeaponDef, eye: THREE.Vector3, d: THREE.Vector3, mult: number, hot: [number, number, number], reach = 320): void {
    const T = this.targets;
    let wall = this.physics.raycast(eye, d, reach, Layer.World);
    // a bank or a bump between the muzzle and a point the crosshair saw clear does not stop the shot (only something right at the muzzle does)
    if (wall && wall.dist > BALLISTICS.muzzleGuard && wall.dist < this.clearTo) {
      const w2 = this.physics.raycast(_m.copy(eye).addScaledVector(d, this.clearTo), d, reach - this.clearTo, Layer.World);
      if (w2) w2.dist += this.clearTo;
      wall = w2;
    }
    let dist = wall ? wall.dist : reach;
    // a shot into a river or a pond strikes its surface, not the bed under it (a creature wading in
    // it is still hit where the shot meets it)
    const wet = this.waterAt(eye, d, dist, _w);
    if (wet >= 0) wall = null;
    let th = T ? T.raycast(eye.x, eye.y, eye.z, d.x, d.y, d.z, dist) : null;
    if (!th && T?.nearMiss) th = T.nearMiss(eye.x, eye.y, eye.z, d.x, d.y, d.z, dist, 0);
    const power = 0.7 + def.recoil.kick * 0.08;
    if (th && th.dist < dist) {
      dist = th.dist; _p.set(th.point.x, th.point.y, th.point.z);
      this.nearShot = !!th.near; T!.damage(th.enemy, def, dist, th.part, th.point, d, mult); this.nearShot = false;
      this.struck(_p, _n.copy(d).negate(), 'flesh', power);
    } else if (wall) {
      _p.copy(wall.point); const s = this.surfaceOf(wall.tag);
      audio.play(s === 'wood' ? 'bullet_hit_wood' : s === 'stone' ? 'bullet_hit_stone' : s === 'metal' ? 'bullet_hit_metal' : 'bullet_hit_dirt', { pos: _p, volume: 0.8 });
      this.struck(_p, wall.normal, s, power);
    } else if (wet >= 0) {
      _p.copy(_w);
      audio.play('bullet_hit_water', { pos: _p, volume: 0.8 });
      this.struck(_p, _n.set(0, 1, 0), 'water', power);
    } else _p.copy(eye).addScaledVector(d, dist);
    this.fx.tracerLine(this.drawnFrom, _p, hot[0] * 2.2, hot[1] * 2.2, hot[2] * 2.2, 0.02, 520, 16);
  }

  /** A shot strikes a surface: the fx call and the hook, with the point, the face's normal and the tag. */
  private struck(pos: THREE.Vector3, normal: THREE.Vector3, s: Surface, power: number): void {
    this.fx.impact(pos, normal, s, power);
    this.onWorldHit?.(pos, s, normal);
  }

  /**
   * How far along unit d from o, within len, the shot goes into water (main's waterY): -1 when it
   * does not (no water there, the far end above the surface, or the shot fired from under it). The
   * point is left in out.
   */
  private waterAt(o: THREE.Vector3, d: THREE.Vector3, len: number, out: THREE.Vector3): number {
    const W = this.waterY;
    if (!W) return -1;
    const under = (t: number): boolean => o.y + d.y * t < W(o.x + d.x * t, o.z + d.z * t);
    if (under(0) || !under(len)) return -1;
    let a = 0, b = len;
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; }
    out.copy(o).addScaledVector(d, b);
    return b;
  }

  private launch(def: WeaponDef, eye: THREE.Vector3, d: THREE.Vector3, mult: number, velMult: number): void {
    const s = this.shots.find((x) => !x.alive && x.stuck <= 0) ?? this.shots.find((x) => !x.alive) ?? this.shots[0];
    if (s.mesh) { this.gfx.scene.remove(s.mesh); s.mesh = null; }
    s.alive = true; s.def = def; s.age = 0; s.mult = mult; s.pierce = def.pierce ?? 0; s.last = null; s.stuck = 0; s.clear = this.clearTo; s.nearE = null; s.wet = false;
    s.pos.copy(eye); s.vel.copy(d).multiplyScalar(def.velocity * velMult);
    s.visOff.copy(this.drawnFrom).sub(eye);   // drawn from the muzzle on screen, onto its flight within 0.18 s
    s.glow = def.cls === 'elven' || def.cls === 'dwarven';
    if (def.cls === 'dwarven') {
      s.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 3, 0.8) }));
    } else { s.mesh = buildArrow(def.cls === 'elven', def.cls === 'crossbow' ? 0.36 : 0.72); s.mesh.traverse((o) => { o.castShadow = false; }); }
    this.gfx.scene.add(s.mesh);
    audio.play('arrow_fly', { volume: 0.35 });
  }

  private updateShots(dt: number): void {
    const T = this.targets;
    for (const s of this.shots) {
      if (!s.alive) {
        if (s.stuck > 0) { s.stuck -= dt; if (s.stuck <= 0 && s.mesh) { this.gfx.scene.remove(s.mesh); s.mesh = null; } }
        continue;
      }
      const def = s.def;
      s.age += dt;
      let left = dt;
      while (left > 0 && s.alive) {
        const h = Math.min(left, 1 / 120); left -= h;
        s.vel.y -= 9.81 * def.gravity * h;
        const sp = s.vel.length(); const step = sp * h;
        _d.copy(s.vel).multiplyScalar(1 / sp);
        const flown = s.age * def.velocity;
        let wall = this.physics.raycast(s.pos, _d, step, Layer.World);
        if (wall && flown > BALLISTICS.muzzleGuard && flown + wall.dist < s.clear) wall = null;   // the crosshair saw this stretch clear
        let dist = wall ? wall.dist : step;
        let th = T ? T.raycast(s.pos.x, s.pos.y, s.pos.z, _d.x, _d.y, _d.z, dist, 0.06) : null;
        if (th && th.enemy === s.nearE) s.nearE = null;   // it struck the body after all
        if (!th && !s.nearE && T?.nearMiss) {
          // passing close by a weak point: remember it, and count it as a body hit only once the arrow is past without touching a body
          const nm = T.nearMiss(s.pos.x, s.pos.y, s.pos.z, _d.x, _d.y, _d.z, dist, flown);
          if (nm && nm.enemy !== s.last) { s.nearE = nm.enemy; s.nearAt = flown + nm.dist; s.nearPt.x = nm.point.x; s.nearPt.y = nm.point.y; s.nearPt.z = nm.point.z; }
        }
        if (!th && s.nearE && (flown + dist > s.nearAt + BALLISTICS.nearPass || wall)) {
          th = { enemy: s.nearE, part: 'body', dist: 0, point: s.nearPt, near: true }; s.nearE = null;
        }
        // going into a river or a pond: its surface is struck once (the shot flies on, and a bed it
        // sticks in under the water is not struck again)
        if (!s.wet && !def.splash) {
          const wet = this.waterAt(s.pos, _d, th && th.dist <= dist ? th.dist : dist, _w);
          if (wet >= 0) { s.wet = true; audio.play('bullet_hit_water', { pos: _w, volume: 0.6 }); this.struck(_w, _n.set(0, 1, 0), 'water', 0.6); }
        }
        if (th && th.enemy !== s.last && th.dist <= dist) {
          dist = th.dist; s.last = th.enemy;
          const travelled = s.age * def.velocity;
          this.nearShot = !!th.near; T!.damage(th.enemy, def, travelled, th.part, th.point, _d, s.mult); this.nearShot = false;
          if (!def.splash) this.struck(_p.set(th.point.x, th.point.y, th.point.z), _n.copy(_d).negate(), 'flesh', 0.6);
          if (def.splash) { this.explode(s, _p.set(th.point.x, th.point.y, th.point.z)); break; }
          if (s.pierce > 0) { s.pierce--; s.mult *= 0.8; s.pos.addScaledVector(_d, dist + 0.05); continue; }
          this.kill(s, false); break;
        }
        if (wall) {
          s.pos.copy(wall.point);
          const surf = this.surfaceOf(wall.tag);
          if (def.splash) { this.explode(s, s.pos); break; }
          if (!s.wet) {
            audio.play(surf === 'wood' ? 'arrow_hit_wood' : surf === 'stone' ? 'bullet_hit_stone' : 'bullet_hit_dirt', { pos: s.pos, volume: 0.8 });
            this.struck(s.pos, wall.normal, surf, 0.6);
          }
          // stay stuck in the world for a while
          s.alive = false; s.stuck = 14;
          if (s.mesh) { s.mesh.position.copy(s.pos).addScaledVector(_d, -0.12); s.mesh.quaternion.setFromUnitVectors(NEG_Z, _d); }
          break;
        }
        s.pos.addScaledVector(_d, step);
      }
      if (s.alive) {
        if (s.age > 6 || s.pos.y < -260) { this.kill(s, false); continue; }
        const k = Math.max(0, 1 - s.age / 0.18);
        if (s.mesh) { s.mesh.position.copy(s.pos).addScaledVector(s.visOff, k * k); s.mesh.quaternion.setFromUnitVectors(NEG_Z, _d.copy(s.vel).normalize()); }
        if (s.glow && s.mesh) { const dw = def.cls === 'dwarven'; this.fx.glow(s.mesh.position, dw ? 0.28 : 0.12, 0.02, dw ? 0.35 : 0.22, dw ? [3, 1.1, 0.25] : [0.5, 1.6, 2.2]); if (dw) this.fx.smoke(s.mesh.position, 0.5, 0.7, [0.3, 0.26, 0.22], 0.2, 0.3); }
      }
    }
  }
  private kill(s: Shot, keep: boolean): void { s.alive = false; s.stuck = keep ? 14 : 0; if (!keep && s.mesh) { this.gfx.scene.remove(s.mesh); s.mesh = null; } }
  private explode(s: Shot, at: THREE.Vector3): void {
    const def = s.def, sp = def.splash!;
    _d.copy(s.vel).normalize();
    this.targets?.splash(at.x, at.y, at.z, sp.radius, def, sp.mult * s.mult, _d);
    this.fx.burst(at, 26, 9, 0.5, 0.12, [4, 1.6, 0.4], 2, 9);
    this.fx.glow(at, 1.2, 5.5, 0.22, [3, 1.4, 0.5]);
    for (let k = 0; k < 6; k++) this.fx.smoke(_m.set(at.x + (Math.random() - 0.5) * 1.6, at.y + Math.random() * 0.8, at.z + (Math.random() - 0.5) * 1.6), 2.2, 1.6, [0.25, 0.22, 0.2], 0.4, 1.2);
    this.fx.impact(at, _n.set(0, 1, 0), 'stone', 1.6);
    this.fx.light(_m.copy(at).setY(at.y + 0.6), 0xff7a30, 220, 0.22, 26);
    audio.play('boss_slam', { pos: at, volume: 0.9, pitch: 1.4 });
    const d = at.distanceTo(this.rig.eye); this.rig.shake(clamp(0.9 - d / 30, 0, 0.8));
    this.kill(s, false);
  }

  // ------------------------------------------------------------------ first-person presentation
  private present(dt: number, def: WeaponDef, vm: ViewModel, i: FireIntent, ammo: number): void {
    const rig = this.rig, vc = this.gfx.viewCamera, portrait = this.gfx.portrait;
    const ads = rig.ads * rig.ads * (3 - 2 * rig.ads);
    const vfov = (portrait ? 74 : 50) * (1 - ads * 0.12);
    if (Math.abs(vc.fov - vfov) > 0.01) { vc.fov = vfov; vc.updateProjectionMatrix(); }
    const halfW = Math.tan(vfov * Math.PI / 360) * vc.aspect;
    // springs
    this.kZ += this.kZv * dt; this.kZv += (-this.kZ * 260 - this.kZv * 22) * dt;
    this.kR += this.kRv * dt; this.kRv += (-this.kR * 190 - this.kRv * 17) * dt;
    this.kRoll += this.kRollV * dt; this.kRollV += (-this.kRoll * 160 - this.kRollV * 14) * dt;
    this.swayX = damp(this.swayX, clamp(i.lookX * 5, -0.09, 0.09), 9, dt); this.swayY = damp(this.swayY, clamp(i.lookY * 5, -0.07, 0.07), 9, dt);
    this.sprintK = damp(this.sprintK, i.sprinting && !this.reloading ? 1 : 0, 9, dt);
    this.airY = damp(this.airY, i.grounded ? 0 : clamp(i.vy * 0.006, -0.05, 0.05), 10, dt);
    const run = clamp(i.speed / 5.4, 0, 1.4) * (i.grounded ? 1 : 0.2);
    this.bobT += dt * (5.4 + run * 5.2) * (run > 0.05 ? 1 : 0.0);
    const bobA = run * (1 - ads * 0.88);
    const bx = Math.cos(this.bobT) * 0.011 * bobA, by = -Math.abs(Math.sin(this.bobT)) * 0.012 * bobA + Math.sin(this.t * 1.7) * 0.0016;
    // rest pose: hip <-> sights
    const hz = vm.hip.z * (portrait ? 1.3 : 1), hy = vm.hip.y * (portrait ? 0.92 : 1);
    const hx = Math.min(vm.hip.x, halfW * Math.abs(hz) * (vm.bow ? 0.5 : 0.6));
    const up = this.raise * this.raise * (3 - 2 * this.raise);
    const adsZ = -vm.adsDist - vm.sight.z;
    const px = lerp(hx, -vm.sight.x, ads), py = lerp(hy, -vm.sight.y, ads), pz = lerp(hz, adsZ, ads);
    // reload motion
    const rl = this.reloading ? (def.reloadPerRound ? 1 : Math.sin(clamp(this.reloadT, 0, 1) * Math.PI)) : 0;
    this.rlS = damp(this.rlS, rl, 12, dt); const rlK = this.rlS;
    const pump = this.reloading && def.reloadPerRound ? Math.sin((this.roundT / (def.reload / def.mag)) * Math.PI * 2) * 0.012 : 0;
    const root = vm.root, ra = vm.reloadAt, ca = vm.cycleAt;
    // working the action while aimed takes the gun off the eye and brings it back as the action closes
    const cy = this.cycleT, cyWant = ca && !this.reloading && cy > 0.08 && cy < 0.84 ? ads : 0;
    this.cyS = damp(this.cyS, cyWant, cyWant > this.cyS ? 16 : 11, dt); const cyK = this.cyS;
    root.position.set(
      px + bx + this.swayX * 0.12 + this.sprintK * -0.05 + rlK * (ra ? ra.pos[0] : 0) + cyK * (ca ? ca.pos[0] : 0),
      py + by + this.airY - (1 - up) * 0.34 - this.sprintK * 0.05 + rlK * (ra ? ra.pos[1] : -0.07) + pump + this.swayY * 0.06 + cyK * (ca ? ca.pos[1] : 0),
      pz + this.kZ * 0.06 + rlK * (ra ? ra.pos[2] : 0.03) + cyK * (ca ? ca.pos[2] : 0),
    );
    const cant = vm.bow ? lerp(vm.hipRot.z, vm.hipRot.z * 0.55, ads) : 0;
    _e.set(
      lerp(vm.hipRot.x, 0, ads) + this.kR * 0.02 + (1 - up) * -0.9 + this.sprintK * -0.25 + rlK * (ra ? ra.rot[0] : 0.45) - this.swayY * 0.5 + pump * 4 + cyK * (ca ? ca.rot[0] : 0),
      lerp(vm.hipRot.y, 0, ads) + this.swayX * 0.7 + this.sprintK * 0.75 + rlK * (ra ? ra.rot[1] : 0.25) + cyK * (ca ? ca.rot[1] : 0),
      cant + this.kRoll * 0.012 + this.swayX * -0.6 + rlK * (ra ? ra.rot[2] : vm.bow ? 0 : 0.42) + this.sprintK * 0.2 + cyK * (ca ? ca.rot[2] : 0), 'YXZ');
    root.quaternion.setFromEuler(_e);
    const st = this.st;
    st.draw = this.draw; st.cycle = this.cycleT; st.reload = this.reloading ? this.reloadT : 0; st.ammo = ammo; st.mag = def.mag; st.charge = def.mode === 'charge' ? this.draw : 0; st.t = this.t;
    st.loaded = def.mode === 'draw' ? this.cooldown <= 0.05 : ammo > 0 && !this.reloading;
    vm.animate(st);
    if (vm.hide) { const show = ads < 0.55; for (const o of vm.hide) o.visible = show; }

  }
}
