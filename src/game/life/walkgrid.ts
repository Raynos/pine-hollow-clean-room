// Where people may walk (lane N step 1): a grid of half-metre cells of walkable ground, baked from the
// physics world (the same colliders the player hits) in 32 m tiles wherever people live and walk:
// round the settlements, the camps and the roads a hunter's body is on. Each cell keeps its floor
// height and its clearance (how far it is to the nearest thing a body would touch); water, steep
// ground, ledges and anything solid from knee to head height are not walkable.
// Queries: a path between two points (A* over the cells, string-pulled to a few straight legs and
// cached), the nearest spot a person fits, a straight walk check, and a cover spot behind something.
// Pure (no three.js, no physics): the world is read through a WalkProbe (./walkprobe.ts in the game,
// the same adapter over a node-built physics world in tests/walkgrid.test.mjs).
//
// Cost: baked once per tile, a slice at a time (pump), then only array reads: no physics per person.

/** Cell side (m). */
export const CELL = 0.5;
/** Cells per tile side (a tile is 32 m). */
export const TILE = 64;
/** Cells baked round a tile so its clearance sees what stands just over its edge (2 m). */
const APRON = 4;
const SIDE = TILE + APRON * 2;
/** The most a person steps up or down between two neighbouring cells (m): steeper is a ledge. */
export const STEP = 0.3;
/** The clearance a person walks with (m): a body is 0.3 m round, and a little room. */
export const NEED = 0.35;
/** The probe sphere: a little over half a cell's diagonal, so the spheres cover the ground. */
export const PROBE_R = 0.36;
/** The probe spheres' heights over the floor: together they cover knee (0.39 m) to head (1.81 m). */
const PROBE_Y = [0.75, 1.45];
/** Clearance is counted up to this (m). */
const CAP = APRON * CELL - PROBE_R;

export const enum Kind { Open = 0, Solid = 1, Ledge = 2, Wet = 3 }

export interface WalkProbe {
  /** the terrain's height (the floor search starts just above it) */
  ground(x: number, z: number): number;
  /** the highest floor under (x, z) from yTop down for `depth` m, or null */
  floor(x: number, yTop: number, z: number, depth: number): number | null;
  /** something solid other than the terrain in the ball (x, y, z, r) */
  solid(x: number, y: number, z: number, r: number): boolean;
  /** the water surface over (x, z), -Infinity when dry */
  water(x: number, z: number): number;
}

export type P2 = [number, number];

interface Tile {
  tx: number; tz: number;
  /** floor height per cell */
  h: Float32Array;
  /** clearance in cm (0: not walkable) */
  clr: Uint8Array;
  kind: Uint8Array;
  ready: boolean;
  // baking: the apron grid's heights and kinds, and how far the bake has got
  bh: Float32Array | null; bk: Uint8Array | null; at: number;
}

const key = (tx: number, tz: number): number => (tx + 2048) * 4096 + (tz + 2048);

/** Offsets within the apron, nearest first, for the clearance search. */
const RING: { dx: number; dz: number; d: number }[] = [];
for (let dz = -APRON; dz <= APRON; dz++) for (let dx = -APRON; dx <= APRON; dx++) if (dx || dz) RING.push({ dx, dz, d: Math.hypot(dx, dz) * CELL });
RING.sort((a, b) => a.d - b.d);

/** A min-heap of cell indices by score (A*). */
class Heap {
  private ids: number[] = []; private f: number[] = [];
  get size(): number { return this.ids.length; }
  clear(): void { this.ids.length = 0; this.f.length = 0; }
  push(id: number, f: number): void {
    const a = this.ids, s = this.f; let i = a.length; a.push(id); s.push(f);
    while (i > 0) { const p = (i - 1) >> 1; if (s[p] <= f) break; a[i] = a[p]; s[i] = s[p]; i = p; }
    a[i] = id; s[i] = f;
  }
  pop(): number {
    const a = this.ids, s = this.f, top = a[0], id = a.pop()!, f = s.pop()!, n = a.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && s[c + 1] < s[c]) c++; if (s[c] >= f) break; a[i] = a[c]; s[i] = s[c]; i = c; }
      a[i] = id; s[i] = f;
    }
    return top;
  }
}

export class WalkGrid {
  private readonly tiles = new Map<number, Tile>();
  private readonly queue: Tile[] = [];
  private readonly cache = new Map<string, P2[] | null>();
  /** tiles finished (for logs and tests) */
  baked = 0;
  /** cells probed so far */
  probes = 0;
  /** paths searched (not served from the cache) */
  searches = 0;

  /** the highest step between neighbouring cells that a walker takes (lane R4-C: a player steps 0.45,
   *  src/core/physics.ts CHARACTER.stepHeight; townsfolk keep to STEP) */
  readonly step: number;

  constructor(private readonly probe: WalkProbe, private readonly clock: () => number = () => performance.now(), step = STEP) { this.step = step; }

  // ------------------------------------------------------------------------------------- baking
  /** Ask for the tiles within r metres of (x, z) to be baked (pump does the work). */
  want(x: number, z: number, r = 0): void {
    const s = TILE * CELL, t0x = Math.floor((x - r) / s), t1x = Math.floor((x + r) / s), t0z = Math.floor((z - r) / s), t1z = Math.floor((z + r) / s);
    for (let tz = t0z; tz <= t1z; tz++) for (let tx = t0x; tx <= t1x; tx++) {
      const k = key(tx, tz);
      if (this.tiles.has(k)) continue;
      const t: Tile = { tx, tz, h: new Float32Array(TILE * TILE), clr: new Uint8Array(TILE * TILE), kind: new Uint8Array(TILE * TILE), ready: false, bh: new Float32Array(SIDE * SIDE), bk: new Uint8Array(SIDE * SIDE), at: 0 };
      this.tiles.set(k, t); this.queue.push(t);
    }
  }

  /** Bake for about `ms` milliseconds. True while work is left. */
  pump(ms: number): boolean {
    const t0 = this.clock();
    while (this.queue.length) {
      const t = this.queue[0];
      const n = SIDE * SIDE;
      while (t.at < n) {
        this.probeCell(t, t.at++);
        if ((t.at & 7) === 0 && this.clock() - t0 > ms) return true;
      }
      this.finish(t); this.queue.shift();
      if (this.clock() - t0 > ms) return this.queue.length > 0;
    }
    return false;
  }

  /** Bake every tile within r of (x, z) now. */
  bakeNow(x: number, z: number, r: number): void { this.want(x, z, r); this.pump(Infinity); }

  /** Work left to do. */
  get busy(): boolean { return this.queue.length > 0; }

  private probeCell(t: Tile, i: number): void {
    const ix = i % SIDE, iz = (i / SIDE) | 0;
    const x = (t.tx * TILE - APRON + ix + 0.5) * CELL, z = (t.tz * TILE - APRON + iz + 0.5) * CELL;
    const p = this.probe, g = p.ground(x, z);
    this.probes++;
    const y = p.floor(x, g + 1.2, z, 2.4);
    if (y === null) { t.bh![i] = g; t.bk![i] = Kind.Wet; return; }
    t.bh![i] = y;
    if (p.water(x, z) > y - 0.1) { t.bk![i] = Kind.Wet; return; }
    for (const hy of PROBE_Y) if (p.solid(x, y + hy, z, PROBE_R)) { t.bk![i] = Kind.Solid; return; }
    t.bk![i] = Kind.Open;
  }

  private finish(t: Tile): void {
    const bh = t.bh!, bk = t.bk!;
    // a step up of more than STEP between neighbours is a ledge: the higher cell is its edge
    const k2 = bk.slice();
    for (let iz = 0; iz < SIDE; iz++) for (let ix = 0; ix < SIDE; ix++) {
      const i = iz * SIDE + ix;
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const jx = ix + dx, jz = iz + dz; if (jx >= SIDE || jz >= SIDE) continue;
        const j = jz * SIDE + jx, d = bh[j] - bh[i];
        if (Math.abs(d) <= this.step) continue;
        const hi = d > 0 ? j : i;
        if (k2[hi] === Kind.Open) k2[hi] = Kind.Ledge;
      }
    }
    for (let iz = 0; iz < TILE; iz++) for (let ix = 0; ix < TILE; ix++) {
      const bi = (iz + APRON) * SIDE + ix + APRON, o = iz * TILE + ix;
      t.h[o] = bh[bi]; t.kind[o] = k2[bi];
      if (k2[bi] !== Kind.Open) { t.clr[o] = 0; continue; }
      let c = CAP;
      for (const r of RING) {
        if (r.d - PROBE_R >= c) break;
        if (k2[bi + r.dz * SIDE + r.dx] !== Kind.Open) { c = r.d - PROBE_R; break; }
      }
      t.clr[o] = Math.max(1, Math.min(255, Math.round(c * 100)));
    }
    t.bh = null; t.bk = null; t.ready = true;
    this.baked++;
    this.cache.clear();
  }

  // ------------------------------------------------------------------------------------- cells
  private tileAt(ix: number, iz: number): Tile | null {
    const t = this.tiles.get(key(Math.floor(ix / TILE), Math.floor(iz / TILE)));
    return t && t.ready ? t : null;
  }
  private idx(t: Tile, ix: number, iz: number): number { return (iz - t.tz * TILE) * TILE + (ix - t.tx * TILE); }
  /** Clearance of the cell (m): 0 not walkable, -1 not baked. */
  clrCell(ix: number, iz: number): number { const t = this.tileAt(ix, iz); return t ? t.clr[this.idx(t, ix, iz)] / 100 : -1; }
  hCell(ix: number, iz: number): number { const t = this.tileAt(ix, iz); return t ? t.h[this.idx(t, ix, iz)] : NaN; }
  kindCell(ix: number, iz: number): number { const t = this.tileAt(ix, iz); return t ? t.kind[this.idx(t, ix, iz)] : -1; }
  /** Clearance at a point (m): 0 not walkable, -1 not baked. */
  clearance(x: number, z: number): number { return this.clrCell(Math.floor(x / CELL), Math.floor(z / CELL)); }
  /** The floor height the grid has at a point (NaN when not baked). */
  height(x: number, z: number): number { return this.hCell(Math.floor(x / CELL), Math.floor(z / CELL)); }
  /** The floor height at a point, smooth between cell centres (a cell's own height across a ledge). */
  floorAt(x: number, z: number): number {
    const fx = x / CELL - 0.5, fz = z / CELL - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const own = this.height(x, z);
    const a = this.hCell(i, j), b = this.hCell(i + 1, j), c = this.hCell(i, j + 1), d = this.hCell(i + 1, j + 1);
    if (![a, b, c, d].every((q) => Math.abs(q - own) <= this.step)) return own;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  /** The grid knows this point. */
  known(x: number, z: number): boolean { return this.tileAt(Math.floor(x / CELL), Math.floor(z / CELL)) !== null; }
  /** A person fits here with `need` clearance. */
  fits(x: number, z: number, need = NEED): boolean { return this.clearance(x, z) >= need; }

  /** The nearest cell centre within maxR m where a person fits, or null. */
  nearest(x: number, z: number, need = NEED, maxR = 2): P2 | null {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), R = Math.ceil(maxR / CELL);
    if (this.clrCell(cx, cz) >= need) return [x, z];
    let best: P2 | null = null, bd = maxR * maxR;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      if (this.clrCell(cx + dx, cz + dz) < need) continue;
      const px = (cx + dx + 0.5) * CELL, pz = (cz + dz + 0.5) * CELL, d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) { bd = d; best = [px, pz]; }
    }
    return best;
  }

  /** A straight walk from a to b: every cell on it fits a person and no step on it is a ledge. */
  line(ax: number, az: number, bx: number, bz: number, need = NEED): boolean {
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / (CELL * 0.4)));
    let pi = Math.floor(ax / CELL), pj = Math.floor(az / CELL), ph = this.hCell(pi, pj);
    if (this.clrCell(pi, pj) < need) return false;
    for (let k = 1; k <= n; k++) {
      const t = k / n, i = Math.floor((ax + (bx - ax) * t) / CELL), j = Math.floor((az + (bz - az) * t) / CELL);
      if (i === pi && j === pj) continue;
      if (this.clrCell(i, j) < need) return false;
      const h = this.hCell(i, j);
      if (Math.abs(h - ph) > this.step) return false;
      // a diagonal move between cells: both side cells must fit too (no corner cut)
      if (i !== pi && j !== pj && (this.clrCell(i, pj) < need || this.clrCell(pi, j) < need)) return false;
      pi = i; pj = j; ph = h;
    }
    return true;
  }

  /**
   * A walking path from a to b for a person with `need` clearance: a few straight legs, the first
   * point at (or snapped next to) a, the last at (or snapped next to) b; null if there is none in
   * the baked ground (or within `maxR` m of the two). Cached until another tile is baked.
   */
  path(ax: number, az: number, bx: number, bz: number, need = NEED, maxR = 1.5): P2[] | null {
    const s = this.nearest(ax, az, need, maxR), g = this.nearest(bx, bz, need, maxR);
    if (!s || !g) return null;
    const si = Math.floor(s[0] / CELL), sj = Math.floor(s[1] / CELL), gi = Math.floor(g[0] / CELL), gj = Math.floor(g[1] / CELL);
    const ck = `${si},${sj},${gi},${gj},${need}`;
    const hit = this.cache.get(ck);
    if (hit !== undefined) return hit && [s, ...hit.slice(1, -1), g];
    const out = this.search(s, g, si, sj, gi, gj, need);
    if (this.cache.size > 400) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(ck, out);
    return out && [s, ...out.slice(1, -1), g];
  }

  private readonly heap = new Heap();
  private search(s: P2, g: P2, si: number, sj: number, gi: number, gj: number, need: number): P2[] | null {
    this.searches++;
    if (this.line(s[0], s[1], g[0], g[1], need)) return [s, g];
    const M = 28, i0 = Math.min(si, gi) - M, j0 = Math.min(sj, gj) - M, W = Math.max(si, gi) + M - i0 + 1, H = Math.max(sj, gj) + M - j0 + 1;
    if (W * H > 260 * 260) return null;
    const gs = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
    const at = (i: number, j: number): number => (j - j0) * W + (i - i0);
    const hx = (i: number, j: number): number => Math.hypot(i - gi, j - gj) * CELL;
    const heap = this.heap; heap.clear();
    const s0 = at(si, sj), goal = at(gi, gj);
    gs[s0] = 0; heap.push(s0, hx(si, sj));
    let n = 0;
    while (heap.size && n++ < 30000) {
      const c = heap.pop();
      if (done[c]) continue;
      done[c] = 1;
      if (c === goal) break;
      const ci = (c % W) + i0, cj = ((c / W) | 0) + j0, ch = this.hCell(ci, cj);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < i0 || nj < j0 || ni >= i0 + W || nj >= j0 + H) continue;
        const o = at(ni, nj); if (done[o]) continue;
        const cl = this.clrCell(ni, nj);
        if (cl < need || Math.abs(this.hCell(ni, nj) - ch) > this.step) continue;
        if (di && dj && (this.clrCell(ci + di, cj) < need || this.clrCell(ci, cj + dj) < need)) continue;
        // the middle of a passage over its edge: a little dearer near things
        const w = (di && dj ? Math.SQRT2 : 1) * CELL * (1 + Math.max(0, 0.9 - cl) * 0.8);
        const ng = gs[c] + w;
        if (ng < gs[o]) { gs[o] = ng; from[o] = c; heap.push(o, ng + hx(ni, nj)); }
      }
    }
    if (from[goal] < 0) return null;
    const cells: P2[] = [];
    for (let c = goal; c >= 0; c = from[c]) cells.push([((c % W) + i0 + 0.5) * CELL, (((c / W) | 0) + j0 + 0.5) * CELL]);
    cells.reverse(); cells[0] = s; cells[cells.length - 1] = g;
    // string-pull: from each point, on to the farthest one in a straight walk
    const out: P2[] = [cells[0]];
    let a = 0;
    while (a < cells.length - 1) {
      let b = cells.length - 1;
      while (b > a + 1 && !this.line(cells[a][0], cells[a][1], cells[b][0], cells[b][1], need)) b--;
      out.push(cells[b]); a = b;
    }
    return out;
  }

  /**
   * Cover from a threat at (tx, tz) for a person at (x, z): a spot 2.5 to `far` m away where a person
   * fits, reachable, no nearer the threat, with something solid (a wall, a crate, a trunk) between it
   * and the threat within 2 m. Null when there is none.
   */
  cover(x: number, z: number, tx: number, tz: number, far = 10, need = NEED): P2 | null {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), R = Math.ceil(far / CELL), d0 = Math.hypot(x - tx, z - tz);
    const cand: { p: P2; s: number }[] = [];
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const i = cx + dx, j = cz + dz;
      if (this.clrCell(i, j) < need) continue;
      const px = (i + 0.5) * CELL, pz = (j + 0.5) * CELL, d = Math.hypot(px - x, pz - z);
      if (d < 2.5 || d > far) continue;
      const dt = Math.hypot(px - tx, pz - tz);
      if (dt < d0 - 0.5) continue;
      if (!this.shielded(px, pz, tx, tz)) continue;
      cand.push({ p: [px, pz], s: d - (dt - d0) * 0.3 });
    }
    cand.sort((a, b) => a.s - b.s);
    for (const c of cand.slice(0, 8)) if (this.path(x, z, c.p[0], c.p[1], need)) return c.p;
    return null;
  }

  /** Something solid stands between (x, z) and (tx, tz), within 2 m of (x, z). */
  shielded(x: number, z: number, tx: number, tz: number): boolean {
    const l = Math.hypot(tx - x, tz - z); if (l < 1) return false;
    const ux = (tx - x) / l, uz = (tz - z) / l;
    for (let d = 0.5; d <= Math.min(2, l - 0.5); d += 0.25) if (this.kindCell(Math.floor((x + ux * d) / CELL), Math.floor((z + uz * d) / CELL)) === Kind.Solid) return true;
    return false;
  }
}
