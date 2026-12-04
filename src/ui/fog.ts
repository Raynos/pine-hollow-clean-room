// Fog of discovery: a coarse grid of visited cells per map layer, saved with the game as a short
// string. Pure (no DOM): the map draws the shroud from `soft()`.
export interface FogBounds { minX: number; minZ: number; maxX: number; maxZ: number }

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export class FogGrid {
  readonly nx: number; readonly nz: number; readonly bits: Uint8Array;
  /** bumped on every change (the map redraws its shroud when it moves) */
  version = 0;
  /** Bounds of the last reveal, valid only for that single version change. */
  changed = {version: -1, x0: 0, x1: 0, z0: 0, z1: 0};
  constructor(readonly b: FogBounds, readonly cell: number) {
    this.nx = Math.ceil((b.maxX - b.minX) / cell); this.nz = Math.ceil((b.maxZ - b.minZ) / cell);
    this.bits = new Uint8Array(Math.ceil((this.nx * this.nz) / 8));
  }
  private idx(i: number, j: number): number { return j * this.nx + i; }
  get(i: number, j: number): boolean { if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false; const k = this.idx(i, j); return (this.bits[k >> 3] & (1 << (k & 7))) !== 0; }
  private set(i: number, j: number): boolean { const k = this.idx(i, j), m = 1 << (k & 7); if (this.bits[k >> 3] & m) return false; this.bits[k >> 3] |= m; return true; }
  /** Has the hunter seen this point? */
  seen(x: number, z: number): boolean { return this.get(Math.floor((x - this.b.minX) / this.cell), Math.floor((z - this.b.minZ) / this.cell)); }
  /** Lift the fog in a circle. True when anything new was seen. */
  reveal(x: number, z: number, r: number): boolean {
    const c = this.cell, i0 = Math.max(0, Math.floor((x - r - this.b.minX) / c)), i1 = Math.min(this.nx - 1, Math.floor((x + r - this.b.minX) / c));
    const j0 = Math.max(0, Math.floor((z - r - this.b.minZ) / c)), j1 = Math.min(this.nz - 1, Math.floor((z + r - this.b.minZ) / c));
    let any = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = this.b.minX + (i + 0.5) * c, cz = this.b.minZ + (j + 0.5) * c;
      if ((cx - x) ** 2 + (cz - z) ** 2 <= r * r && this.set(i, j)) any = true;
    }
    if (any) this.changed = {version: ++this.version, x0: i0, x1: i1, z0: j0, z1: j1};
    return any;
  }
  revealAll(): void { this.bits.fill(255); this.version++; }
  /** Share of cells seen, 0..1. */
  get explored(): number { let n = 0; for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) if (this.get(i, j)) n++; return n / (this.nx * this.nz); }
  /** Seen-ness at a cell, softened over its neighbours (0 hidden .. 1 seen), for the shroud's edge. */
  soft(i: number, j: number): number {
    let s = 0, w = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const k = di === 0 && dj === 0 ? 4 : di === 0 || dj === 0 ? 2 : 1; w += k; if (this.get(i + di, j + dj)) s += k; }
    return s / w;
  }
  toString(): string {
    let s = '', a = this.bits;
    for (let i = 0; i < a.length; i += 3) {
      const n = (a[i] << 16) | ((a[i + 1] ?? 0) << 8) | (a[i + 2] ?? 0);
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    }
    return s;
  }
  /** Read a saved string (a mismatched or broken one leaves the fog as it is). */
  load(s: string): void {
    const a = this.bits; if (s.length !== Math.ceil(a.length / 3) * 4) return;
    for (let i = 0, o = 0; i < s.length; i += 4) {
      const n = (B64.indexOf(s[i]) << 18) | (B64.indexOf(s[i + 1]) << 12) | (B64.indexOf(s[i + 2]) << 6) | B64.indexOf(s[i + 3]);
      if (n < 0) return;
      if (o < a.length) a[o++] = (n >> 16) & 255; if (o < a.length) a[o++] = (n >> 8) & 255; if (o < a.length) a[o++] = n & 255;
    }
    this.version++;
  }
}
