// Far fights, by rule (lane N step 3). A hunter out at a camp beyond the player's sight has no body
// and the camp has no animals in the sim (it fills only within SIM.populateDist of the player), so
// the hunt there is settled by a rule instead of shot by shot:
//   - every `takeEvery` seconds the hunter takes one animal, from what is left of the camp: the time
//     is what their weapon needs to bring one down (fight.ts hunterHit, four shots in five landing)
//     plus a while to find the next; a camp above the hunter's level takes longer;
//   - each one taken costs the hunter some health, more against a camp above their level; a hunter
//     brought to nothing falls there, and lies down until helped or they limp home (hunters.ts);
//   - an animal taken is owed back after the camp's respawn time. Until then, when the camp fills
//     as the player comes near, that many of its animals are taken out of the sim at once, out of
//     the player's sight, as the hunter's kills (EnemySim.despawn, which starts the slot's respawn).
// A camp one of the player's quests wants is left alone: the hunters do not take the player's quarry.
import type { EnemySim } from '../ai/sim';
import { hunterHit } from './fight';

export interface FarHunter { id: string; level: number; weapon: string; hp: number; maxHp: number }
export interface FarCamp { id: string; n: number; level: [number, number]; respawn: number }

/** a camp's owed animals leave the sim only this far from the player (out of sight) */
export const UNSEEN = 75;
/** seconds to find the next animal after one is down */
const SEEK = 14;
/** a hunter's shots land four in five; the time between their shots per weapon (as fight.ts ARMS) */
const HIT = 0.8;
const EVERY: Record<string, number> = { rifle: 2.5, lever: 2.1, revolver: 1.7, bow: 2.6, crossbow: 3.3 };

/** the middle of a camp's level band */
const mid = (c: FarCamp): number => Math.round((c.level[0] + c.level[1]) / 2);

/** Seconds a hunter needs to take one animal of this camp. */
export function takeEvery(h: Pick<FarHunter, 'level' | 'weapon'>, c: FarCamp): number {
  const per = hunterHit(h.level, h.weapon, { maxHp: 1, level: mid(c) });
  const shots = Math.ceil(1 / Math.max(0.02, per) - 1e-9);
  return SEEK + (shots / HIT) * (EVERY[h.weapon] ?? 2.5);
}

/** The share of a hunter's full health one animal of this camp costs them. */
export function hurtPerTake(h: Pick<FarHunter, 'level'>, c: FarCamp): number {
  return Math.min(0.6, Math.max(0.03, 0.08 * Math.pow(1.3, mid(c) - h.level)));
}

export class FarFights {
  /** per camp: the play times its taken animals are back */
  private readonly owed = new Map<string, number[]>();
  /** per hunter: seconds toward the next one */
  private readonly acc = new Map<string, number>();
  /** animals taken by rule, and paid out of the sim, since the start */
  took = 0; paid = 0;

  /** How many of this camp's animals are taken and not back yet. */
  owedAt(camp: string, now: number): number {
    const l = this.owed.get(camp);
    if (!l) return 0;
    for (let i = l.length - 1; i >= 0; i--) if (l[i] <= now) l.splice(i, 1);
    return l.length;
  }

  /** One far hunter's hunt at a camp, for dt seconds. Returns what came of it this step. */
  step(dt: number, now: number, h: FarHunter, c: FarCamp, quarry: boolean): 'took' | 'fell' | null {
    if (quarry || h.hp <= 0) { this.acc.delete(h.id); return null; }
    if (this.owedAt(c.id, now) >= c.n) return null;   // nothing left there to take
    const a = (this.acc.get(h.id) ?? 0) + dt, every = takeEvery(h, c);
    if (a < every) { this.acc.set(h.id, a); return null; }
    this.acc.set(h.id, a - every);
    const l = this.owed.get(c.id) ?? [];
    l.push(now + c.respawn); this.owed.set(c.id, l); this.took++;
    h.hp -= h.maxHp * hurtPerTake(h, c);
    if (h.hp > 0) return 'took';
    h.hp = 0; this.acc.delete(h.id);
    return 'fell';
  }

  /** The hunter left, or came into sight: their part-done animal is forgotten. */
  stop(id: string): void { this.acc.delete(id); }

  /** One owed animal of this camp was taken out of the sim (its slot now carries the respawn). */
  pay(camp: string): void {
    const l = this.owed.get(camp);
    if (!l || !l.length) return;
    // the slot's own respawn starts now: drop the debt that runs longest
    let k = 0; for (let i = 1; i < l.length; i++) if (l[i] > l[k]) k = i;
    l.splice(k, 1); this.paid++;
  }

  /** The camps that filled as the player came near give up what they owe: each owed animal at rest,
   *  unhurt and out of the player's sight leaves the sim as a hunter's kill (no loot, no credit). */
  payOut(sim: EnemySim, now: number, px: number, pz: number): number {
    let n = 0;
    for (let i = sim.enemies.length - 1; i >= 0; i--) {
      const e = sim.enemies[i];
      if (!e.camp || e.boss || e.elite || e.aggro || e.hp < e.maxHp || e.state === 'dying' || e.state === 'dead') continue;
      if (this.owedAt(e.camp, now) <= 0) continue;
      if (Math.hypot(e.pos.x - px, e.pos.z - pz) < UNSEEN) continue;
      sim.despawn(e.id); this.pay(e.camp); n++;
    }
    return n;
  }
}
