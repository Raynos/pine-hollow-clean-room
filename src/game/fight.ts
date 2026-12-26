// Lane D stage 2 wiring: the glue between the pure fight rules (ballistics, hit-stop, aim assist,
// dodge, tells) and the running game (sim, arsenal, rig, bus). main.ts calls into here so its own
// edits stay a line each.
import type { EnemySim } from './ai/sim';
import type { Enemy } from './ai/types';
import type { TargetHit } from './arsenal';
import type { EventBus } from './events';
import type { ShotEvent, Vec3, WeaponId } from './types';
import { BALLISTICS, nearMissOf } from './ballistics';
import type { AimTarget } from './aimassist';
import { HitStop } from './hitstop';
import { Dodge, dodgeDir, ledgeClamp } from './dodge';
import { audio } from '../audio/audio';
import * as THREE from 'three';
import { TELLS, shotIncoming } from './ai/tells';

/** Counters for bots and logs (window.__fight). */
export const fightStats = { nearMiss: 0, whiz: 0, stops: 0, slows: 0, dodges: 0 };
(globalThis as unknown as { __fight?: typeof fightStats }).__fight = fightStats;

const pts: Vec3[] = [], radii: number[] = [], who: Enemy[] = [];
const whizTol = (): number => BALLISTICS.whiz;

export class Fight {
  readonly stop = new HitStop();
  /** the enemy the near-miss allowance last turned a miss into a hit on (its enemyHit becomes missNear too) */

  constructor(private readonly bus: EventBus, private readonly sim: EnemySim, private readonly weapon: () => WeaponId | null, private readonly nearShot: () => boolean = () => false) {
    bus.on('enemyHit', ({ enemyId, info }) => {
      if (info.damage <= 0 || info.by) return;   // a lodge hunter's hit (lane F) is not the player's: no marker, no held breath
      const e = this.byId(enemyId);
      const ev: ShotEvent = { enemyId, pos: info.pos, part: info.part, damage: info.damage, weapon: info.weapon, dir: info.dir };
      bus.emit(info.part === 'weak' ? 'hitWeak' : 'hitBody', ev);
      if (this.nearShot()) { fightStats.nearMiss++; bus.emit('missNear', { ...ev, counted: true }); }
      if (info.killed) bus.emit('hitKill', ev);
      // feel: the tick is the mix's (src/audio/combat.ts plays hit_confirm, hit_crit or hit_kill on enemyHit); here the world holds its breath
      let got = 0;
      const dodging = this.dodge.active;
      if (info.killed && e && (e.boss || e.elite)) { got = this.stop.trigger('slow'); fightStats.slows++; }
      else if (info.killed) got = this.stop.trigger('kill', dodging);
      else if (info.part === 'weak') got = this.stop.trigger('weak', dodging);
      if (got > 0) fightStats.stops++;
    });
    bus.on('legendEntrance', () => audio.play('boss_roar', { volume: 0.8 }));
    bus.on('bossPhase', ({ phase }) => { if (phase > 0) { this.stop.trigger('slow'); fightStats.slows++; } });
  }

  /** The world's dt this frame (hit-stop and slow motion); the hunter's input, look and gun use the real dt. */
  worldDt(dt: number): number { return this.stop.step(dt); }

  readonly dodge = new Dodge();
  /** a bot (or a test) asks for a dodge next frame */
  wantDodge = false;

  /**
   * Run the dodge for a frame, before the controller moves: start one on the key (refused in deep
   * water, on a ride, in a menu, dead, or pinned at a ledge), hold its speed on the controller
   * (ctrl.dash), and keep the hunter unhurt through its first DODGE.iframes.
   */
  dodgeStep(dt: number, pressed: boolean, ix: number, iy: number, yaw: number, ctrl: { dash: { x: number; z: number } | null; body: { position: Vec3 } }, hunter: { invuln: number; dead: boolean }, floor: (x: number, y: number, z: number) => number | null, blocked: boolean): void {
    const D = this.dodge;
    if (blocked) { D.cancel(); ctrl.dash = null; this.wantDodge = false; D.step(dt); return; }
    if ((pressed || this.wantDodge) && !hunter.dead) {
      this.wantDodge = false;
      const p = ctrl.body.position, dir = dodgeDir(ix, iy, yaw);
      if (D.start(dir, ledgeClamp(p.x, p.y, p.z, dir.x, dir.z, floor))) {
        fightStats.dodges++;
        audio.play('dodge', { volume: 0.8 });
        this.bus.emit('dodge', { x: dir.x, z: dir.z });
      }
    }
    const v = D.step(dt);
    ctrl.dash = v;
    if (D.safe) hunter.invuln = Math.max(hunter.invuln, 1e-3 + dt);
  }

  private readonly ndc = new THREE.Vector3();
  private readonly warns: { sx: number; sy: number; ang: number }[] = [];
  /**
   * Strikes about to land whose source the camera cannot see, as points on the screen's rim pointing
   * at them (fighthud.ts draws): wind-ups with TELLS.edgeLead or less to go within TELLS.edgeRange,
   * and shots already in flight that will reach the hunter (at `hunter`, the camera when left out)
   * within TELLS.edgeLead (tells.ts shotIncoming).
   */
  edgeWarnings(cam: THREE.Camera, w: number, h: number, hunter?: Vec3): readonly { sx: number; sy: number; ang: number }[] {
    const out = this.warns; out.length = 0;
    const cp = cam.position, hp = hunter ?? cp;
    for (const e of this.sim.enemies) {
      if (e.state !== 'windup' || e.stateDur - e.stateTime > TELLS.edgeLead) continue;
      const dx = e.pos.x - cp.x, dz = e.pos.z - cp.z;
      if (dx * dx + dz * dz > TELLS.edgeRange * TELLS.edgeRange) continue;
      if (this.rim(cam, e.pos.x, e.pos.y + e.def.height * 0.5 * e.scale / (e.def.scale ?? 1), e.pos.z, w, h) && out.length >= 4) break;
    }
    for (const s of this.sim.shots) {
      if (out.length >= 4) break;
      if (!s.alive) continue;
      if (shotIncoming(s.pos.x, s.pos.z, s.vel.x, s.vel.z, hp.x, hp.z, s.radius + s.splash + 0.6) === null) continue;
      this.rim(cam, s.pos.x, s.pos.y, s.pos.z, w, h);
    }
    return out;
  }

  /** An arrow on the rim toward (x, y, z) when it is off screen or behind; false when it is in view (it is its own tell). */
  private rim(cam: THREE.Camera, x: number, y: number, z: number, w: number, h: number): boolean {
    const v = this.ndc.set(x, y, z).project(cam);
    const behind = v.z > 1;
    if (!behind && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.9) return false;
    let sx = v.x, sy = v.y;
    if (behind) { sx = -sx; sy = -sy; if (Math.abs(sx) + Math.abs(sy) < 1e-3) sy = -1; }
    const ang = Math.atan2(sx, sy);   // 0 = up the screen
    this.warns.push({ sx: w / 2 + Math.sin(ang) * (w / 2 - 34), sy: h / 2 - Math.cos(ang) * (h / 2 - 34), ang });
    return true;
  }

  private readonly aims: AimTarget[] = [];
  /** Live, awake enemies for aim help: aim at the chest (weak point for big bodies), body radius from the def. */
  aimTargets(): readonly AimTarget[] {
    let n = 0;
    for (const e of this.sim.enemies) {
      if (e.state === 'dying' || e.state === 'dead') continue;
      const t = this.aims[n] ?? (this.aims[n] = { x: 0, y: 0, z: 0, r: 0 });
      const k = e.scale / (e.def.scale ?? 1);
      t.x = e.pos.x; t.z = e.pos.z; t.y = e.pos.y + e.def.height * k * 0.55; t.r = e.def.radius * k;
      const knot=this.sim.knots.get(e);
      if(knot){this.sim.weakPoint(e,t); t.r=knot.radius;}
      n++;
      const prop = this.sim.counters.get(e);
      if (prop?.open && e.boss?.id!=='bs_ashmantle') {
        this.aims[n++]={...prop.centre,r:prop.radius};
      }
    }
    this.aims.length = n;
    return this.aims;
  }

  private byId(id: number): Enemy | null { for (const e of this.sim.enemies) if (e.id === id) return e; return null; }

  /**
   * Targets.nearMiss: a segment that touched no body but passed a weak point within the allowance
   * is a body hit on that enemy. A straight shot (flown 0) that passes within BALLISTICS.whiz
   * instead sends missNear (counted: false).
   */
  nearMiss(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, len: number, flown: number): TargetHit | null {
    let n = 0;
    for (const e of this.sim.enemies) {
      if (e.state === 'dying' || e.state === 'dead') continue;
      const cx = e.pos.x - ox, cz = e.pos.z - oz;
      if (cx * cx + cz * cz > (len + 3) * (len + 3)) continue;   // nowhere near this stretch
      const p = pts[n] ?? (pts[n] = { x: 0, y: 0, z: 0 });
      this.sim.weakPoint(e, p);
      radii[n] = e.def.weakPoint.radius * e.scale / (e.def.scale ?? 1);
      who[n] = e; n++;
    }
    if (!n) return null;
    const list = pts.slice(0, n), r = radii.slice(0, n);
    const o = { x: ox, y: oy, z: oz }, d = { x: dx, y: dy, z: dz };
    const m = nearMissOf(o, d, len, list, r, flown);
    if (!m) {
      if (flown === 0) {
        const w = nearMissOf(o, d, len, list, r, flown, whizTol);
        if (w) {
          fightStats.whiz++;
          const at = { x: ox + dx * w.t, y: oy + dy * w.t, z: oz + dz * w.t };
          this.bus.emit('missNear', { enemyId: who[w.index].id, pos: at, part: 'body', damage: 0, weapon: this.weapon(), dir: d, counted: false });
          audio.play('bullet_whiz', { pos: at, volume: 0.6 });
        }
      }
      return null;
    }
    return { enemy: who[m.index], part: 'body', near: true, dist: m.t, point: { x: ox + dx * m.t, y: oy + dy * m.t, z: oz + dz * m.t } };
  }
}
