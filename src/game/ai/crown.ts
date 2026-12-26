// The last quarter of the fight cleanses two knots on the antlers. Each has a health
// threshold, so a blast cannot skip a knot and a nearly won fight survives disengagement.
import type { Vec3 } from '../types';

export function antler(hp: number, max: number): -1 | 0 | 1 {
  return hp <= 0 || hp > max / 4 ? 0 : hp > max / 8 ? -1 : 1;
}

export function releaseDamage(hp: number, max: number, amount: number, knotHit: boolean): number {
  const side = antler(hp, max);
  if (!side) return Math.min(amount, hp - max / 4);
  if (!knotHit || amount <= 0) return 0;
  return Math.min(hp - (side < 0 ? max / 8 : 0), Math.max(max / 32, amount));
}

export interface Knot { centre: Vec3; radius: number; side: -1 | 1 }
