// The trees' crowns as volumes, for the camera (lane N step 4, re-fitted by lane R). The boughs and
// leaves have no colliders (only trunks do), so the third-person lens swung back into a young spruce sat
// among its needles. Each tree's crown is taken as a simple volume, scaled by the tree's height: a
// frustum, widest at its lowest boughs and narrowing to its top, set off the trunk's foot by the way
// the trunk leans.
//
// Lane R fitted the numbers to the leaf cards of the models src/world/treegen.ts builds now (pine and
// birch crowns are many small masses on limbs; their ellipsoids left a third of the leaves outside):
// per species and model variant (forest.ts draws variant % 2), the 3rd percentile and the top of the
// leaves' height, the 90th percentile of their reach in the lowest and the highest tenth of the crown,
// and the mean of their place across (the lean). tests/crowns.test.mjs checks the fit against the
// models: most leaves inside, and the volume not much fatter than the leaves.
import { Species, type TreeInst } from './layout';

export interface CrownShape {
  /** crown bottom and top, fractions of the tree's height */
  lo: number; hi: number;
  /** reach at the bottom and at the top, fractions of the height */
  r0: number; r1: number;
  /** the crown's middle off the trunk's foot, fractions of the height, in the model's frame (per variant) */
  off: readonly (readonly [number, number])[];
}

/** per species, fitted to the lod-0 leaf cards of treegen.ts (scratch fit: lane R) */
export const CROWN: Partial<Record<Species, CrownShape>> = {
  // buildPine: limbs from 0.56..0.64 H, masses of needles on each limb and twig, the widest low down
  // Mean local XZ of the new near needle clusters, divided by model height.
  [Species.Pine]: { lo: 0.58, hi: 1.05, r0: 0.23, r1: 0.15, off: [[0.0004, -0.0074], [-0.0095, -0.0022]] },
  // buildSpruce: drooping boughs from about 0.14 H to a narrow tip
  [Species.Spruce]: { lo: 0.13, hi: 1.03, r0: 0.155, r1: 0.05, off: [[0.001, 0.003], [0.003, -0.001]] },
  // buildBirch: arching limbs from 0.36 H with hanging sprays, wide low, a narrow standing top
  [Species.Birch]: { lo: 0.31, hi: 1.03, r0: 0.29, r1: 0.14, off: [[-0.029, -0.008], [-0.017, -0.022]] },
};

/** A crown in the world: from y0 (reach r) to y1 (reach r1), round (x, z). */
export interface Crown { x: number; z: number; y0: number; y1: number; r: number; r1: number }

export function crownOf(t: TreeInst): Crown | null {
  const k = CROWN[t.sp];
  if (!k) return null;   // the giants carry their own colliders and realm
  const [ox, oz] = k.off[t.variant % k.off.length], c = Math.cos(t.rot), s = Math.sin(t.rot);
  // as forest.ts places the model: rotated by rot about y, scaled by s / height
  return { x: t.x + (ox * c + oz * s) * t.s, z: t.z + (-ox * s + oz * c) * t.s, y0: t.y + t.s * k.lo, y1: t.y + t.s * k.hi, r: t.s * k.r0, r1: t.s * k.r1 };
}

/** The crown's reach at height y (0 outside its height). */
export function reachAt(c: Crown, y: number): number {
  if (y < c.y0 || y > c.y1) return 0;
  return c.r + (c.r1 - c.r) * (y - c.y0) / (c.y1 - c.y0);
}

/** Is (x, y, z) inside the crown, grown by pad metres? */
export function inCrown(c: Crown, x: number, y: number, z: number, pad = 0): boolean {
  if (y < c.y0 - pad || y > c.y1 + pad) return false;
  const d = Math.hypot(x - c.x, z - c.z);
  if (d > c.r + pad) return false;
  return d <= reachAt(c, Math.min(c.y1, Math.max(c.y0, y))) + pad;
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
