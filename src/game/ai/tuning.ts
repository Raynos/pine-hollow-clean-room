// Tunables for the enemy sim: per-archetype locomotion feel and global combat pacing.
import type { Archetype, AttackDef } from '../types';

export interface Motion {
  /** max yaw rate, rad/s */
  turn: number;
  /** planar acceleration, m/s² */
  accel: number;
  /** true: moves in any direction while facing its target (bipeds, floaters); false: moves where it faces (beasts) */
  strafes: boolean;
  /** weak point sits forward of the capsule axis by this fraction of the radius (heads of quadrupeds) */
  headFwd: number;
}

export const MOTION: Record<Archetype, Motion> = {
  wolf: { turn: 7.5, accel: 20, strafes: false, headFwd: 0.9 },
  boar: { turn: 2.6, accel: 11, strafes: false, headFwd: 0.9 },
  bear: { turn: 2.2, accel: 7, strafes: false, headFwd: 0.8 },
  stag: { turn: 4.5, accel: 13, strafes: false, headFwd: 0.8 },
  human: { turn: 6, accel: 11, strafes: true, headFwd: 0 },
  crawler: { turn: 9, accel: 26, strafes: false, headFwd: 0.7 },
  bat: { turn: 5.5, accel: 15, strafes: true, headFwd: 0 },
  owl: { turn: 3.5, accel: 11, strafes: false, headFwd: 0.3 },
  automaton: { turn: 3, accel: 7, strafes: true, headFwd: 0 },
  sentinel: { turn: 3.5, accel: 10, strafes: true, headFwd: 0 },
  wisp: { turn: 6, accel: 13, strafes: true, headFwd: 0 },
  treant: { turn: 1.4, accel: 4.5, strafes: false, headFwd: 0.2 },
  engine: { turn: 1.2, accel: 4, strafes: false, headFwd: 0.3 },
  king: { turn: 3, accel: 9, strafes: true, headFwd: 0 },
};

export const SIM = {
  populateDist: 110,
  despawnDist: 150,
  respawnMinDist: 40,
  lodDist: 70,
  lodStep: 0.2,
  maxDt: 0.1,
  /** perception checks per second while not aggro */
  senseHz: 4,
  /** within this the player is always noticed (no LOS needed) */
  closeSense: 6,
  crouchMult: 0.65,
  /** extra aggro radius right after the player fires, fading over `gunfireFade` s */
  gunfireBoost: 0.8,
  gunfireFade: 4,
  alertDelay: [0.2, 0.8] as [number, number],
  maxStep: 1.2,
  deepWater: 0.8,
  stuckTime: 1,
  /** a detour lasts at least this long, then ends as soon as the way to the goal is open */
  detourTime: 1.5,
  /** wall following gives up (and tries the other side next time) after this long */
  detourMax: 15,
  detourDist: 40,
  /** aggro is dropped after this long without seeing the player */
  loseSight: 15,
  meleeTokens: 2,
  rangedTokens: 2,
  /** after releasing a token an enemy waits this long before asking again (turn taking) */
  tokenRest: [1.0, 2.2] as [number, number],
  commitTimeout: 4,
  staggerMax: 1,
  staggerDecay: 0.35,
  staggerDur: [0.5, 0.9] as [number, number],
  dyingDur: 1.2,
  hitFlashDecay: 8,
  maxShots: 160,
  maxTelegraphs: 64,
  returnHeal: 0.5,
  maxBossAdds: 6,
  bossRespawn: 300,
  shotGravity: 12,
  /** enemy bullets are capped so the player can still read and sidestep them on a phone */
  maxShotSpeed: 45,
  /** turret yaw rate (behaviour 'turret' never moves) */
  turretTurn: 1.6,
};

const MELEE_KINDS: Record<AttackDef['kind'], boolean> = {
  melee: true, lunge: true, charge: true, dive: true, slam: true, nova: true,
  shot: false, burst: false, lob: false, beam: false, summon: false,
};
export function isMelee(a: AttackDef): boolean { return MELEE_KINDS[a.kind]; }

/** default telegraph when the data leaves it out */
export function telegraphOf(a: AttackDef): 'ground' | 'line' | 'glow' | 'none' {
  if (a.telegraph) return a.telegraph;
  switch (a.kind) {
    case 'charge': case 'dive': case 'beam': return 'line';
    case 'slam': case 'nova': case 'lob': return 'ground';
    case 'shot': case 'burst': case 'summon': return 'glow';
    default: return 'none';
  }
}

export function defaultProjectileSpeed(a: AttackDef): number {
  if (a.projectileSpeed) return a.projectileSpeed;
  return a.kind === 'lob' ? 14 : 30;
}
