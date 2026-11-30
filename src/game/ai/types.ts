// Public contract of the enemy simulation (no three.js, no DOM).
// The renderer reads Enemy / EnemyShot / Telegraph every frame and must treat them as read-only.
import type { AttackDef, BossDef, EliteDef, EnemyDef, Vec3, WeaponId } from '../types';

export interface WorldQuery {
  /** walkable floor height at (x,z) nearest below yHint+1.5; null when there is no floor (void/wall) */
  floorY(x: number, yHint: number, z: number): number | null;
  /** true if the segment is unobstructed by world geometry */
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** water surface height or -Infinity */
  waterY(x: number, z: number): number;
  loc(id: string): Vec3 | undefined;
}

export interface PlayerProbe {
  /** feet */
  pos: Vec3;
  vel: Vec3;
  alive: boolean;
  radius: number;
  height: number;
  level: number;
  crouching: boolean;
  /** seconds since the player last fired */
  sinceShot: number;
}

/**
 * What the creature is doing. `stateTime` = seconds spent in the state, `stateDur` = planned length
 * (0 = open ended). Progress for timed states is stateTime / stateDur.
 */
export type EnemyState =
  | 'idle' | 'wander' | 'alert' | 'chase' | 'strafe'
  | 'windup' | 'attack' | 'recover'
  | 'stagger' | 'flee' | 'return' | 'dying' | 'dead';

export interface Enemy {
  readonly id: number;
  readonly def: EnemyDef;
  readonly level: number;
  readonly rare: boolean;
  readonly elite?: EliteDef;
  readonly boss?: BossDef;
  readonly camp?: string;
  /** bottom of the hit capsule: feet for walkers; for flyers the underside of the body (floor + hover + bob) */
  readonly pos: Vec3;
  readonly vel: Vec3;
  /** facing; forward = (sin yaw, 0, cos yaw), i.e. a rig modelled facing +Z gets rotation.y = yaw */
  readonly yaw: number;
  /** full render scale (def.scale × elite scale × rare bump) */
  readonly scale: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly state: EnemyState;
  readonly stateTime: number;
  readonly stateDur: number;
  /** current attack while state is windup / attack / recover */
  readonly attack?: AttackDef;
  /** where the current attack is aimed (ground point for slams/lobs, chest point for shots, end of path for charges/dives) */
  readonly attackTarget: Vec3;
  /** current planar speed, for gait animation */
  readonly moveSpeed: number;
  /** 1 on hit, decays ~8/s */
  readonly hitFlash: number;
  readonly lastHitDir: Vec3;
  readonly staggerDir: Vec3;
  readonly aggro: boolean;
  readonly grounded: boolean;
  /** bosses: current BossPhase index; brutes: 1 when enraged; else 0 */
  readonly phase: number;
}

export interface EnemyShot {
  id: number;
  kind: AttackDef['kind'];
  /** enemy id */
  owner: number;
  pos: Vec3;
  vel: Vec3;
  radius: number;
  age: number;
  /** false for exactly one update after the shot ended (impact frame), then it leaves the array */
  alive: boolean;
  /** splash radius on impact (lobbed orbs), 0 otherwise */
  splash: number;
}

export interface Telegraph {
  id: number;
  /** enemy id */
  owner: number;
  /** ground: disc of `radius` at pos. line: strip from pos along dir, `length` long, `radius` half-width. */
  shape: 'ground' | 'line';
  pos: Vec3;
  dir: Vec3;
  radius: number;
  length: number;
  /** seconds since shown; the hit happens at t == dur */
  t: number;
  dur: number;
}

export interface ShotHit { enemy: Enemy; part: 'body' | 'weak'; dist: number; point: Vec3 }

export interface DamageInfo {
  weapon: WeaponId;
  crit: boolean;
  part: 'body' | 'weak';
  point: Vec3;
  dir: Vec3;
  /** stagger weight of the hit (WeaponDef.stagger, scaled as the caller likes) */
  stagger: number;
}

export interface SpawnOpts { rare?: boolean; elite?: string; boss?: string; camp?: string; aggro?: boolean }

export type PlayerHitFn = (amount: number, from: Vec3, source: string, knock: Vec3) => void;
