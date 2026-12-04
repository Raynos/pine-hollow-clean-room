// Routes that follow roads. Pure: no DOM, no world imports, so node tests can run it.
//
// A graph is built from road polylines (dense points, e.g. the tracks resampled every few metres):
// consecutive points are joined, points of different roads that meet become one node, and a road
// that ends near another is tied to it. A route runs from any point to any point: the hunter steps
// onto the nearest road nodes (walking off-road costs more), follows the roads by the cheapest way
// and steps off toward the goal. A `cost` callback can make a stretch dearer (water without a bridge).
export type P2 = [number, number];
export interface Line { pts: P2[]; closed?: boolean }
export interface Graph { n: number; x: number[]; z: number[]; adj: number[][]; cost: number[][] }
export interface Route { pts: P2[]; length: number; /** metres walked on roads */ road: number }

export interface BuildOpts {
  /** points of two roads closer than this become one node (m) */ snap?: number;
  /** a road's free end this close to another road is tied to it (m) */ join?: number;
  /** multiplier for walking a to b (1 = plain ground; Infinity = impassable) */ cost?: (ax: number, az: number, bx: number, bz: number) => number;
}

/** Spatial hash for nearest-node lookups. */
class Grid {
  private readonly cells = new Map<number, number[]>();
  constructor(private readonly size: number) {}
  private key(i: number, j: number): number { return (i + 4096) * 8192 + (j + 4096); }
  add(id: number, x: number, z: number): void { const k = this.key(Math.floor(x / this.size), Math.floor(z / this.size)); let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(id); }
  near(x: number, z: number, r: number, out: number[]): number[] {
    out.length = 0; const s = this.size, i0 = Math.floor((x - r) / s), i1 = Math.floor((x + r) / s), j0 = Math.floor((z - r) / s), j1 = Math.floor((z + r) / s);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = this.cells.get(this.key(i, j)); if (c) for (const id of c) out.push(id); }
    return out;
  }
}

export function buildGraph(lines: Line[], o: BuildOpts = {}): Graph & { grid: Grid; line: number[] } {
  const snap = o.snap ?? 2.5, join = o.join ?? 9, cost = o.cost;
  const g = { n: 0, x: [] as number[], z: [] as number[], adj: [] as number[][], cost: [] as number[][], grid: new Grid(16), line: [] as number[] };
  const tmp: number[] = [];
  const node = (x: number, z: number, li: number): number => {
    // reuse a node of another road that sits right here (a junction)
    let best = -1, bd = snap;
    for (const id of g.grid.near(x, z, snap, tmp)) { if (g.line[id] === li) continue; const d = Math.hypot(g.x[id] - x, g.z[id] - z); if (d < bd) { bd = d; best = id; } }
    if (best >= 0) return best;
    const id = g.n++; g.x.push(x); g.z.push(z); g.adj.push([]); g.cost.push([]); g.line.push(li); g.grid.add(id, x, z); return id;
  };
  const link = (a: number, b: number): void => {
    if (a === b || g.adj[a].includes(b)) return;
    const d = Math.hypot(g.x[a] - g.x[b], g.z[a] - g.z[b]); const m = cost ? cost(g.x[a], g.z[a], g.x[b], g.z[b]) : 1;
    if (!(m < Infinity)) return;
    g.adj[a].push(b); g.cost[a].push(d * m); g.adj[b].push(a); g.cost[b].push(d * m);
  };
  const ends: [number, number][] = [];
  lines.forEach((l, li) => {
    if (l.pts.length < 2) return;
    const ids = l.pts.map(([x, z]) => node(x, z, li));
    for (let i = 1; i < ids.length; i++) link(ids[i - 1], ids[i]);
    if (l.closed) link(ids[ids.length - 1], ids[0]);
    else ends.push([ids[0], li], [ids[ids.length - 1], li]);
  });
  // a road that ends beside another (a trail off a track) is tied to the nearest point of it
  for (const [e, li] of ends) {
    let best = -1, bd = join;
    for (const id of g.grid.near(g.x[e], g.z[e], join, tmp)) { if (g.line[id] === li || id === e) continue; const d = Math.hypot(g.x[id] - g.x[e], g.z[id] - g.z[e]); if (d < bd) { bd = d; best = id; } }
    if (best >= 0) link(e, best);
  }
  return g;
}

/** Nodes within `r` of a point, nearest first (at most `k`). */
export function nearestNodes(g: Graph & { grid: Grid }, x: number, z: number, k: number, r: number): number[] {
  const out = g.grid.near(x, z, r, []).map((id) => [id, Math.hypot(g.x[id] - x, g.z[id] - z)] as const).filter(([, d]) => d <= r);
  out.sort((a, b) => a[1] - b[1]);
  return out.slice(0, k).map(([id]) => id);
}

export interface RouteOpts {
  /** cost multiplier for walking off the roads (≥ 1) */ offroad?: number;
  /** how many road nodes each end may step onto, and from how far */ k?: number; reach?: number;
  cost?: BuildOpts['cost'];
}

/** Cheapest way from a to b over the roads (A*). Never null: with no road worth taking it is the straight line. */
export function findRoute(g: Graph & { grid: Grid }, ax: number, az: number, bx: number, bz: number, o: RouteOpts = {}): Route {
  const off = o.offroad ?? 2.2, k = o.k ?? 6, reach = o.reach ?? 140, cost = o.cost;
  const leg = (x0: number, z0: number, x1: number, z1: number): number => { const m = cost ? cost(x0, z0, x1, z1) : 1; return Math.hypot(x1 - x0, z1 - z0) * off * (m < Infinity ? m : 1e4); };
  const direct = leg(ax, az, bx, bz);
  const S = nearestNodes(g, ax, az, k, reach), T = nearestNodes(g, bx, bz, k, reach);
  const straight: Route = { pts: [[ax, az], [bx, bz]], length: Math.hypot(bx - ax, bz - az), road: 0 };
  if (!S.length || !T.length) return straight;
  const goalCost = new Map<number, number>(); for (const t of T) goalCost.set(t, leg(g.x[t], g.z[t], bx, bz));
  const dist = new Float64Array(g.n).fill(Infinity), prev = new Int32Array(g.n).fill(-1), done = new Uint8Array(g.n);
  const heap = new Heap();
  const h = (i: number): number => Math.hypot(g.x[i] - bx, g.z[i] - bz);   // roads cost ≥ 1 per metre: admissible
  for (const s of S) { const c = leg(ax, az, g.x[s], g.z[s]); if (c < dist[s]) { dist[s] = c; heap.push(s, c + h(s)); } }
  let best = direct, bestEnd = -1;
  while (heap.size) {
    const [u, f] = heap.pop();
    if (done[u]) continue; done[u] = 1;
    if (f >= best) break;
    const gc = goalCost.get(u); if (gc !== undefined && dist[u] + gc < best) { best = dist[u] + gc; bestEnd = u; }
    const adj = g.adj[u], cs = g.cost[u];
    for (let i = 0; i < adj.length; i++) { const v = adj[i], c = dist[u] + cs[i]; if (c < dist[v]) { dist[v] = c; prev[v] = u; heap.push(v, c + h(v)); } }
  }
  if (bestEnd < 0) return straight;
  const chain: number[] = []; for (let v = bestEnd; v >= 0; v = prev[v]) chain.push(v); chain.reverse();
  const pts: P2[] = [[ax, az], ...chain.map((i) => [g.x[i], g.z[i]] as P2), [bx, bz]];
  let road = 0; for (let i = 1; i < chain.length; i++) road += Math.hypot(g.x[chain[i]] - g.x[chain[i - 1]], g.z[chain[i]] - g.z[chain[i - 1]]);
  return { pts, length: polyLength(pts), road };
}

export function polyLength(pts: P2[]): number { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }

/** The point `d` metres along a polyline (clamped to its ends). */
export function pointAlong(pts: P2[], d: number): P2 {
  if (!pts.length) return [0, 0];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l && l > 0) { const t = d / l; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; }
    d -= l;
  }
  return pts[pts.length - 1];
}

/** Binary min-heap of (id, priority). */
class Heap {
  private readonly ids: number[] = []; private readonly ps: number[] = [];
  get size(): number { return this.ids.length; }
  push(id: number, p: number): void {
    const a = this.ids, b = this.ps; let i = a.length; a.push(id); b.push(p);
    while (i > 0) { const j = (i - 1) >> 1; if (b[j] <= p) break; a[i] = a[j]; b[i] = b[j]; i = j; }
    a[i] = id; b[i] = p;
  }
  pop(): [number, number] {
    const a = this.ids, b = this.ps; const top: [number, number] = [a[0], b[0]];
    const id = a.pop()!, p = b.pop()!; const n = a.length;
    if (n) {
      let i = 0;
      for (;;) { const l = i * 2 + 1, r = l + 1; let m = i, mp = p; if (l < n && b[l] < mp) { m = l; mp = b[l]; } if (r < n && b[r] < mp) { m = r; mp = b[r]; } if (m === i) break; a[i] = a[m]; b[i] = b[m]; i = m; }
      a[i] = id; b[i] = p;
    }
    return top;
  }
}
