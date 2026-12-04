// Reading the fight: which attacks are "big", how long they wind up, what shape they show on the
// ground, and where pack members and gunners stand. Pure rules; sim.ts applies them.
//
// A big attack (a slam, a nova, a charge, a lob, a dive, a beam, a legend's or a boss's heavy
// swing) always winds up for a fixed time, so a hunter learns it once: 0.8 s on a common beast,
// 1.4 to 2.2 s on a legend or a boss (the harder it hits, the longer it shows). Its shape is laid
// on the ground when the wind-up starts and stays where it was laid: step out of it and it misses.
import type { AttackDef } from '../types';

/** Every number that tunes the tells. */
export const TELLS = {
  /** seconds: the fixed wind-up of a common creature's big attack */
  common: 0.8,
  /** seconds: a legend's or boss's big attack winds up between these, longer for a bigger hit */
  bigMin: 1.4,
  bigMax: 2.2,
  /** damage (at base level) at and above which a legend's or boss's attack gets the longest wind-up */
  bigDamage: 60,
  /** a legend's or boss's melee swing this wide (range[1] metres) or more is big and shows a cone */
  coneReach: 2.4,
  /** degrees: half the width of a cone tell */
  coneHalf: 40,
  /** seconds before a lunge leaves the ground that its line stops following the hunter (a sidestep then dodges it) */
  lungeLock: 0.2,
  /** seconds before an off-screen strike lands that its edge arrow shows */
  edgeLead: 0.6,
  /** metres: strikes from further than this get no edge arrow */
  edgeRange: 35,
  /** degrees between pack members' flank lines as they close in (0 for the middle one) */
  flank: 55,
  /** seconds a gunner or caster spends moving to a new spot after each shot */
  relocate: 1.3,
  /**
   * Lane R4-B ("fewer shots, sharper threat"): what a missed dodge costs. A strike the hunter is shown
   * coming (a big attack, or a lunge's line) hits this many times harder than its data says, by tier;
   * the quick bites and the shots are left as they were. Foes die in fewer shots (src/game/data/
   * enemies.ts), and the fight stays honest through these, not through health: a common creature's
   * charge or slam takes about a fifth of the hunter's health, not a tenth.
   */
  missCost: { common: 1.6, legend: 1.3, boss: 1.25 } as Record<'common' | 'legend' | 'boss', number>,
};

export type Tier = 'common' | 'legend' | 'boss';
export type TellShape = 'circle' | 'cone' | 'line';

/** True for attacks that get a fixed wind-up and a locked ground shape. */
export function isBig(a: AttackDef, tier: Tier): boolean {
  switch (a.kind) {
    case 'slam': case 'nova': case 'charge': case 'lob': case 'dive': case 'beam': return true;
    case 'melee': return tier !== 'common' && a.range[1] >= TELLS.coneReach;
    default: return false;
  }
}

/** How many times harder than its data a strike lands when it was shown coming (TELLS.missCost); 1 for the rest. */
export function missCost(a: AttackDef, tier: Tier): number {
  return isBig(a, tier) || a.kind === 'lunge' ? TELLS.missCost[tier] : 1;
}

/** The wind-up a big attack always uses (null: not big, keep the data's own). */
export function tellWindup(a: AttackDef, tier: Tier): number | null {
  if (!isBig(a, tier)) return null;
  if (tier === 'common') return TELLS.common;
  const k = Math.min(1, Math.max(0, a.damage / TELLS.bigDamage));
  return TELLS.bigMin + (TELLS.bigMax - TELLS.bigMin) * k;
}

/** The ground shape of a big attack. */
export function tellShape(a: AttackDef): TellShape {
  switch (a.kind) {
    case 'slam': case 'nova': case 'lob': return 'circle';
    case 'melee': return 'cone';
    default: return 'line';
  }
}

/** Is a point (dx, dz from the attacker, facing fx, fz) inside a cone of `reach` metres? */
export function inCone(dx: number, dz: number, fx: number, fz: number, reach: number, halfDeg = TELLS.coneHalf): boolean {
  const l = Math.hypot(dx, dz);
  if (l > reach) return false;
  if (l < 1e-3) return true;
  return (dx * fx + dz * fz) / l >= Math.cos(halfDeg * Math.PI / 180);
}

/** The flank angle (radians) of a pack member: -flank, 0 or +flank by its id, so three wolves come from three sides. */
export function flankAngle(id: number): number {
  return ((id % 3) - 1) * TELLS.flank * Math.PI / 180;
}

/**
 * A shot already in flight that will reach the hunter within TELLS.edgeLead: seconds until it passes
 * closest to them (on the ground plane, so a lobbed orb counts by where it comes down), or null when
 * it is going away, will pass wide (further than `reach` metres: its radius and splash plus a body's
 * width), or is more than edgeLead away. The hunter at (hx, hz).
 */
export function shotIncoming(px: number, pz: number, vx: number, vz: number, hx: number, hz: number, reach: number): number | null {
  const rx = hx - px, rz = hz - pz, v2 = vx * vx + vz * vz;
  if (v2 < 1e-6) return null;
  const t = (rx * vx + rz * vz) / v2;   // time of closest approach
  if (t < 0 || t > TELLS.edgeLead) return null;
  const mx = rx - vx * t, mz = rz - vz * t;
  return mx * mx + mz * mz <= reach * reach ? t : null;
}
