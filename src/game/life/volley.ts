// Enemy shots meet the lodge's hunters (lane N step 3). The enemy sim (src/game/ai/sim.ts) moves its
// shots and tests them against the player only, so a poacher's bullet at a hunter, or at the player
// past a hunter, went through them. This reads the sim's shot list after its update, each frame, and
// sweeps every live shot over the stretch it flew this frame against every hunter on their feet:
//   - a shot (rifle, pistols, a construct's volley) that meets a hunter hurts them and stops there:
//     it is marked spent (alive = false), which the sim takes as its impact frame and then recycles,
//     so it can no longer reach the player behind;
//   - a lobbed orb or fire pot flies on (it is thrown at the ground) and, where it bursts, its splash
//     hurts every hunter inside it, as it does the player.
// The damage is the sim's own for that attack (combat.ts enemyDamage), at the shooter's level.
// No edit to the sim: the shot list is public, and `alive` is the field it reads to retire a shot.
import type { EnemySim } from '../ai/sim';
import type { Enemy, EnemyShot } from '../ai/types';
import type { Vec3 } from '../types';
import { segSegDist2 } from '../ai/geom';
import { enemyDamage } from '../combat';

/** a hunter a shot can meet: a standing capsule from feet (x, y, z), radius r, height h */
export interface Shield {
  id: string; x: number; y: number; z: number; r: number; h: number;
  hurt(amount: number, from: Vec3, enemy: string): void;
}

interface Seen { x: number; y: number; z: number; dmg: number; enemy: string; burst: boolean }

export class Volley {
  private readonly seen = new Map<number, Seen>();
  private readonly live = new Set<number>();
  private readonly from: Vec3 = { x: 0, y: 0, z: 0 };
  /** shots stopped by a hunter, splashes that caught one, since the start */
  blocked = 0; splashed = 0;

  /** After the sim's update: shots against hunters. dt is the step the sim just took. */
  update(dt: number, sim: EnemySim, shields: readonly Shield[]): void {
    const live = this.live; live.clear();
    for (const s of sim.shots) {
      live.add(s.id);
      let w = this.seen.get(s.id);
      if (!w) {
        const owner = sim.enemies.find((e) => e.id === s.owner);
        // first seen: it left the muzzle somewhere along its last step
        w = { x: s.pos.x - s.vel.x * dt, y: s.pos.y - s.vel.y * dt, z: s.pos.z - s.vel.z * dt, dmg: owner ? shotDamage(owner, s) : 0, enemy: owner?.def.id ?? 'enemy', burst: false };
        this.seen.set(s.id, w);
      }
      if (!s.alive) {
        // its impact frame: a lobbed orb's splash catches the hunters in it
        if (s.splash > 0 && !w.burst) { w.burst = true; this.splash(s, w, shields); }
        continue;
      }
      if (s.splash <= 0 && w.dmg > 0) {
        const hit = this.meet(w, s, shields);
        if (hit) {
          this.from.x = w.x; this.from.y = w.y; this.from.z = w.z;
          hit.hurt(w.dmg, this.from, w.enemy);
          s.alive = false; this.blocked++;
          continue;
        }
      }
      w.x = s.pos.x; w.y = s.pos.y; w.z = s.pos.z;
    }
    for (const id of this.seen.keys()) if (!live.has(id)) this.seen.delete(id);
  }

  /** the nearest hunter the shot's step from w to s.pos passes within reach of */
  private meet(w: Seen, s: EnemyShot, shields: readonly Shield[]): Shield | null {
    let best: Shield | null = null, bd = Infinity;
    for (const h of shields) {
      const rr = s.radius + h.r;
      // cheap reject: the step's box against the hunter's
      if (Math.max(w.x, s.pos.x) < h.x - rr || Math.min(w.x, s.pos.x) > h.x + rr || Math.max(w.z, s.pos.z) < h.z - rr || Math.min(w.z, s.pos.z) > h.z + rr) continue;
      const d2 = segSegDist2(w.x, w.y, w.z, s.pos.x, s.pos.y, s.pos.z, h.x, h.y + h.r, h.z, h.x, h.y + h.h - h.r, h.z);
      if (d2 > rr * rr) continue;
      // the first met along the shot's way
      const along = (h.x - w.x) * (s.pos.x - w.x) + (h.z - w.z) * (s.pos.z - w.z);
      if (along < bd) { bd = along; best = h; }
    }
    return best;
  }

  private splash(s: EnemyShot, w: Seen, shields: readonly Shield[]): void {
    if (w.dmg <= 0) return;
    for (const h of shields) {
      const dx = h.x - s.pos.x, dz = h.z - s.pos.z, dy = h.y - s.pos.y, rr = s.splash + h.r;
      if (dx * dx + dz * dz > rr * rr || dy <= -1.5 || dy >= 1.2) continue;
      this.from.x = s.pos.x; this.from.y = s.pos.y; this.from.z = s.pos.z;
      h.hurt(w.dmg, this.from, w.enemy); this.splashed++;
    }
  }
}

/** The sim's damage for the attack a shot came from: the shooter's attack of that kind (the one in
 *  hand if it matches), at the shooter's level, rank and options. */
export function shotDamage(e: Enemy, s: Pick<EnemyShot, 'kind'>): number {
  const a = e.attack?.kind === s.kind ? e.attack : e.def.attacks.find((q) => q.kind === s.kind);
  if (!a) return 0;
  return enemyDamage(a, e.def, e.level, { rare: e.rare, elite: e.elite, boss: e.boss });
}
