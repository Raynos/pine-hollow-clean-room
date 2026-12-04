// Public contract of the enemy simulation (no three.js, no DOM).
// The renderer reads Enemy / EnemyShot / Telegraph every frame and must treat them as read-only.
import type { AttackDef, BossDef, CampDef, EliteDef, EnemyDef, Vec3, WeaponId } from '../types';
import type { EventBus } from '../events';
import type { SafeDef } from './safe';

/** A cone laid on the ground for a big swing: from pos, facing (dx, dz), reach metres, half-angle in degrees; the hit lands at t == dur. */
export interface ConeTell { owner: number; pos: Vec3; dx: number; dz: number; reach: number; half: number; t: number; dur: number }

export interface EnemySimOpts {
  rng?: () => number;
  /** defaults to the game-wide bus */
  bus?: EventBus;
  /** data tables (default: src/game/data) — handy for headless tests */
  enemies?: Record<string, EnemyDef>;
  elites?: Record<string, EliteDef>;
  bosses?: Record<string, BossDef>;
  camps?: CampDef[];
  /** settlements with safe ground (default: every NPC home, src/game/ai/safe.ts) */
  safe?: SafeDef[];
}

export interface WorldQuery {
  /** walkable floor height at (x,z) nearest below yHint+1.5; null when there is no floor (void/wall) */
  floorY(x: number, yHint: number, z: number): number | null;
  /** true if the segment is unobstructed by world geometry */
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** water surface height or -Infinity */
  waterY(x: number, z: number): number;
  loc(id: string): Vec3 | undefined;
  /** Deferred rooms have location markers before their collision floors exist. */
  spawnFloorReady?(loc: string): boolean;
  /**
   * Support under a creature: a disc of radius r probed down from yTop for depth m. Fills out and
   * returns true when there is something; out.walkable is false on roofs, rocks and props.
   * Optional: a headless stub world without it falls back to floorY (everything walkable).
   */
  ground?(x: number, yTop: number, z: number, depth: number, r: number, out: GroundHit): boolean;
  /** How far a creature body (capsule of radius r spanning y0..y1 above the feet) can move along unit (dx, dz), up to dist. Optional. */
  sweep?(x: number, y: number, z: number, r: number, y0: number, y1: number, dx: number, dz: number, dist: number): number;
  /** True when a creature body (radius r, y0..y1 above the feet at x, y, z) overlaps nothing. Optional. */
  clear?(x: number, y: number, z: number, r: number, y0: number, y1: number): boolean;
}

export interface GroundHit { y: number; nx: number; ny: number; nz: number; walkable: boolean }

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
  /**
   * Lane R4-B, for the rigs: how hard the last hits rocked the body, 0..1 (tuning.ts FLINCH.flinch*):
   * a small hit about 0.3, a weak-point hit or a big share of its health up to 1; decays 4/s. Its
   * direction is lastHitDir (the way the shot travelled, flat).
   */
  readonly flinch: number;
  /** Lane R4-B: seconds left of a stagger (an attack cut short, tuning.ts STAGGER), 0 when none; staggerDur is its full length */
  readonly staggerT: number;
  readonly staggerDur: number;
  readonly lastHitDir: Vec3;
  readonly staggerDir: Vec3;
  readonly aggro: boolean;
  readonly grounded: boolean;
  /** unit normal of the ground under a walker (up for flyers): pitch the body to the slope with it */
  readonly groundNormal: Vec3;
  /** holds one of the attack slots (only slot holders start attacks; bosses always may) */
  readonly slot: boolean;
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
  /** lane F hook: who dealt it, a lodge hunter's id (src/game/life); unset = the player */
  by?: string;
  /** lane F hook: if this hunter's hit kills, the kill is the player's all the same */
  forPlayer?: boolean;
}

/** lane F hook: someone other than the player an enemy may fight (a lodge hunter, src/game/life/fight.ts) */
export interface FoeTarget {
  pos: Vec3; radius: number; height: number; sinceShot: number;
  /** a blow or a shot lands on them */
  hurt(amount: number, from: Vec3, enemy: string): void;
}

export interface SpawnOpts { rare?: boolean; elite?: string; boss?: string; camp?: string; aggro?: boolean }

export type PlayerHitFn = (amount: number, from: Vec3, source: string, knock: Vec3) => void;
