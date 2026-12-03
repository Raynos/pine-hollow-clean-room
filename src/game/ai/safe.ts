// Safe ground: every settlement (each NPC's home, in every realm) has a radius inside which nothing
// new notices the hunter, camp enemies are held at the rim and one already chasing gives up and goes
// home. After showcase's outposts (src/world/outposts.ts there). Pure, no three.js.
import { NPCS } from '../data';
import type { LocId, Vec3 } from '../types';

export interface SafeDef {
  loc: LocId;
  /** horizontal radius, metres */
  r: number;
  /** half height of the safe cylinder: realms stack storeys (mine galleries, canopy tiers) */
  h: number;
}

/** Default radius of a settlement's safe ground. */
export const SAFE_R = 26;
/** Larger hubs. Hollow Lodge: no hostile within 40 m (docs/BORROW-R1.md, fix first 5). */
const RADIUS: Record<string, number> = { lodge: 40, sawmill: 32, mill: 30, market: 30 };
const HALF_H: Record<string, number> = { plaza: 14, wardpost: 10, archive: 10 };

/** One entry per settlement: the homes of every NPC. */
export const SAFE: SafeDef[] = (() => {
  const seen = new Set<string>(), out: SafeDef[] = [];
  for (const n of Object.values(NPCS)) {
    if (seen.has(n.loc)) continue;
    seen.add(n.loc);
    out.push({ loc: n.loc, r: RADIUS[n.loc] ?? SAFE_R, h: HALF_H[n.loc] ?? 9 });
  }
  return out;
})();

export interface SafeZone { loc: LocId; x: number; y: number; z: number; r: number; h: number }

/** Resolve the table against a location lookup (realm locations move onto their real floors at build). */
export function safeZones(loc: (id: LocId) => Vec3 | undefined, defs: readonly SafeDef[] = SAFE): SafeZone[] {
  const out: SafeZone[] = [];
  for (const d of defs) { const p = loc(d.loc); if (p) out.push({ loc: d.loc, x: p.x, y: p.y, z: p.z, r: d.r, h: d.h }); }
  return out;
}

/** The zone a point stands in (pad widens every radius, e.g. by a body radius), else null. */
export function safeAt(zones: readonly SafeZone[], x: number, y: number, z: number, pad = 0): SafeZone | null {
  for (let i = 0; i < zones.length; i++) {
    const s = zones[i];
    if (Math.abs(y - s.y) > s.h) continue;
    const dx = x - s.x, dz = z - s.z, r = s.r + pad;
    if (dx * dx + dz * dz < r * r) return s;
  }
  return null;
}
