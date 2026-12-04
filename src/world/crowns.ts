// The trees' crowns as volumes, for the camera (lane N step 4). The boughs and leaves have no colliders
// (only trunks do), so the third-person lens swung back into a young spruce sat among its needles. Each
// tree's crown is taken as a simple volume, by species, scaled by the tree's height:
//   spruce: a cone from its lowest drooping bough tips to the top;
//   pine and birch: an ellipsoid round the upper crown.
// The fractions follow src/world/treegen.ts (crown start, bough length and droop of each model; see
// CROWN), and stand in for bounds the tree models could report themselves (treegen.ts is another
// lane's: for the lead, a TreeModel { crown0, reach } would make these exact).
import { Species, type TreeInst } from './layout';

/** per species: crown bottom and top as fractions of the tree's height, widest radius as a fraction */
export const CROWN = {
  // buildSpruce: crown0 = 0.2..0.32 H; boughs L up to 5.4 * 1.22 of H = 30, sloping down 0.3 rad and
  // sagging at the base, so the lowest tips hang near 0.13 H, about 0.2 H out from the trunk
  [Species.Spruce]: { lo: 0.13, hi: 1, r: 0.2, cone: true },
  // buildPine: crown0 = 0.58..0.66 H; limbs L 6.2..2.4 of H = 27, rising 0.12..0.75 rad
  [Species.Pine]: { lo: 0.55, hi: 1, r: 0.22, cone: false },
  // buildBirch: limbs from 0.34 H, L 3.6..1.4 of H = 15, rising 0.5..1 rad
  [Species.Birch]: { lo: 0.3, hi: 1, r: 0.2, cone: false },
} as const;

export interface Crown { x: number; z: number; y0: number; y1: number; r: number; cone: boolean }

export function crownOf(t: TreeInst): Crown | null {
  const k = (CROWN as Record<number, { lo: number; hi: number; r: number; cone: boolean } | undefined>)[t.sp];
  if (!k) return null;   // the giants carry their own colliders and realm
  return { x: t.x, z: t.z, y0: t.y + t.s * k.lo, y1: t.y + t.s * k.hi, r: t.s * k.r, cone: k.cone };
}

/** Is (x, y, z) inside the crown, grown by pad metres? */
export function inCrown(c: Crown, x: number, y: number, z: number, pad = 0): boolean {
  if (y < c.y0 - pad || y > c.y1 + pad) return false;
  const d = Math.hypot(x - c.x, z - c.z);
  if (d > c.r + pad) return false;
  const h = c.y1 - c.y0;
  if (c.cone) return d <= c.r * Math.min(1, Math.max(0, (c.y1 - y) / h)) + pad;
  const u = (y - (c.y0 + c.y1) / 2) / (h / 2);
  return d <= c.r * Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))) + pad;
}

interface V3 { x: number; y: number; z: number }

/** The crowns in an 8 m grid, for quick questions from the camera. */
export class CrownField {
  private readonly grid = new Map<number, Crown[]>();
  readonly count: number;

  constructor(trees: readonly TreeInst[], private readonly cell = 8) {
    let n = 0;
    for (const t of trees) {
      const c = crownOf(t); if (!c) continue;
      n++;
      const x0 = Math.floor((c.x - c.r) / cell), x1 = Math.floor((c.x + c.r) / cell), z0 = Math.floor((c.z - c.r) / cell), z1 = Math.floor((c.z + c.r) / cell);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = this.key(i, j), l = this.grid.get(k); if (l) l.push(c); else this.grid.set(k, [c]); }
    }
    this.count = n;
  }

  private key(i: number, j: number): number { return (i + 32768) * 65536 + (j + 32768); }

  /** Is (x, y, z) inside any crown, grown by pad? */
  at(x: number, y: number, z: number, pad = 0): boolean {
    const l = this.grid.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)));
    if (!l) return false;
    for (const c of l) if (inCrown(c, x, y, z, pad)) return true;
    return false;
  }

  /** How far along the ray from o (unit direction d) it first comes inside a crown, up to len (len if not). */
  enter(o: V3, d: V3, len: number, pad = 0, step = 0.2): number {
    for (let s = 0; s <= len; s += step) if (this.at(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s, pad)) return s;
    return len;
  }
}
