// Finds on the walk (lane F step 7): caches that pay gear, three hidden paths, and sights (a view, a
// wreck, a carcass, a shrine), laid along every forest road so that a walker meets something new
// every 20 to 40 s. Pure data and rules (no three.js): placed with src/world/placement.ts `spot`,
// each with a kind and a seed. ./findsview.ts draws them; tests/life-finds.test.mjs walks the roads.
import { PATHS, POIS, resample, WORLD_HALF } from '../../world/layout';
import { spot } from '../../world/placement';

export type SightKind = 'view' | 'wreck' | 'carcass' | 'shrine';
export type FindKind = 'cache' | 'path' | SightKind;

export interface Find {
  id: string; kind: FindKind; seed: number;
  x: number; z: number;
  /** the road it is by, and how far along it (m) */
  road: string; along: number;
  /** a hidden path: the trail's points from the road to its end, where its cache is (id + ':end') */
  trail?: [number, number][];
  /** facing (sim yaw: forward = sin, cos), for the lead to set a model */
  yaw: number;
}

/** The walking pace the gaps are measured at (src/game/controller.ts MOVE.walk). */
export const WALK = 3.2;
/** A walker meets a find, or a named place, within this many metres of the road. */
export const MEET = 24;
/** The gap aimed for between things met on a road, metres (20 to 40 s at a walk is 64 to 128 m). */
const GAP: [number, number] = [56, 90];
const KEEP_IN = WORLD_HALF - 12;

/** What a walker meets that is not a find: the named places on and near the roads (src/world/layout.ts). */
export function landmarks(): { x: number; z: number }[] { return POIS.map((p) => ({ x: p.x, z: p.z })); }

/** The roads' points, 2 m apart, cut to the playable square. */
export function roads(): { id: string; pts: number[][] }[] {
  const out: { id: string; pts: number[][] }[] = [];
  for (const p of PATHS) {
    const all = resample(p.pts, 2, p.closed);
    let run: number[][] = [], k = 0;
    for (const q of all) {
      if (Math.abs(q[0]) < KEEP_IN && Math.abs(q[1]) < KEEP_IN) { run.push(q); continue; }
      if (run.length > 4) out.push({ id: k ? `${p.id}.${k}` : p.id, pts: run });
      if (run.length) k++;
      run = [];
    }
    if (run.length > 4) out.push({ id: k ? `${p.id}.${k}` : p.id, pts: run });
  }
  return out;
}

const SIGHTS: SightKind[] = ['view', 'wreck', 'carcass', 'shrine'];
/** Text for each kind, shown once when the walker comes near. */
export const SIGHT_TEXT: Record<SightKind, string[]> = {
  view: ['A gap in the trees: the forest falls away below you.', 'A lookout stone. You can see the Heartpine from here.'],
  wreck: ['A cart on its side, wheels in the ferns. Long abandoned.', 'A trapper\'s sled, broken and grown over.'],
  carcass: ['A stag\'s bones, picked clean. Wolves, by the marks.', 'An old kill. Something big fed here.'],
  shrine: ['A forest shrine: a carved post, ribbons and old coins.', 'A cairn with a carved face. Travellers leave a stone.'],
};
/** What a cache pays: silver, and one or two of these (gear for the road). */
export const CACHE_PAY = { coins: [6, 18] as [number, number], items: ['tonic', 'tonic', 'tonic_resin', 'ch_wolf_fang', 'ch_bristle_knot', 'ch_antler_tine'] };
/** A hidden path's end pays more. */
export const TRAIL_PAY = { coins: [20, 40] as [number, number], items: ['tonic_resin', 'tonic_stonebrew', 'ch_ash_fletch', 'ch_glimmerstone'] };

const hash = (a: number, b: number): number => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Lay the finds, deterministically from a seed: walk each road and, where nothing has been met for
 *  a gap's length, put a find to one side of it on free ground. Every third is a cache, the rest
 *  sights in turn; three of the
 *  longest roads get a hidden path instead of one find. */
export function layFinds(seed = 1): Find[] {
  const out: Find[] = [];
  const marks = landmarks();
  const placed = (): { x: number; z: number }[] => [...marks, ...out];
  const rs = roads();
  // the three hidden paths go on the three longest trails and tracks, one each
  const longest = [...rs].sort((a, b) => b.pts.length - a.pts.length).slice(0, 3).map((r) => r.id);
  let n = 0, sights = Math.floor(hash(seed, 7) * 4);
  for (const r of rs) {
    let since = 0, want = GAP[0] + hash(seed, r.pts.length) * (GAP[1] - GAP[0]), pathDone = !longest.includes(r.id);
    for (let i = 1; i < r.pts.length; i++) {
      const [x, z] = r.pts[i];
      since += Math.hypot(x - r.pts[i - 1][0], z - r.pts[i - 1][1]);
      if (placed().some((q) => Math.hypot(q.x - x, q.z - z) < MEET * 0.8)) { since = 0; continue; }
      if (since < want || i < 3) continue;
      // to one side of the road: the road's normal, either way
      const nx = -(r.pts[Math.min(i + 1, r.pts.length - 1)][1] - r.pts[i - 1][1]), nz = r.pts[Math.min(i + 1, r.pts.length - 1)][0] - r.pts[i - 1][0];
      const nl = Math.hypot(nx, nz) || 1, side = hash(seed, i * 31 + n) < 0.5 ? 1 : -1, off = 6 + hash(seed + 1, i) * 5;
      const kind: FindKind = !pathDone && i > r.pts.length * 0.3 ? 'path' : n % 3 === 1 ? 'cache' : SIGHTS[sights % 4];
      let s = spot(x + (nx / nl) * off * side, z + (nz / nl) * off * side, { r: 1, max: 5, pad: 1.2 });
      if (!s) s = spot(x - (nx / nl) * off * side, z - (nz / nl) * off * side, { r: 1, max: 5, pad: 1.2 });
      if (!s) continue;   // nowhere free here: try the next point
      const f: Find = { id: `find:${r.id}:${i}`, kind, seed: Math.floor(hash(seed, i + n * 977) * 1e6), x: s.x, z: s.z, road: r.id, along: i * 2, yaw: Math.atan2(x - s.x, z - s.z) };
      if (kind === 'path') {
        const trail = trailFrom(f, (s.x - x) / (Math.hypot(s.x - x, s.z - z) || 1), (s.z - z) / (Math.hypot(s.x - x, s.z - z) || 1), seed);
        if (!trail) { f.kind = 'cache'; } else { f.trail = trail; pathDone = true; }
      }
      if (SIGHTS.includes(f.kind as SightKind)) sights++;
      out.push(f); n++;
      since = 0; want = GAP[0] + hash(seed, i + n) * (GAP[1] - GAP[0]);
    }
  }
  return out;
}

/** A hidden path from a find into the trees: 24 to 40 m of free ground, bending a little. */
function trailFrom(f: Find, dx: number, dz: number, seed: number): [number, number][] | null {
  const pts: [number, number][] = [[f.x, f.z]];
  let x = f.x, z = f.z, a = Math.atan2(dx, dz);
  const len = 24 + hash(seed, f.seed) * 16;
  for (let d = 0; d < len; d += 4) {
    a += (hash(seed + d, f.seed) - 0.5) * 0.5;
    let ok = false;
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8]) {
      const nx = x + Math.sin(a + turn) * 4, nz = z + Math.cos(a + turn) * 4;
      const s = spot(nx, nz, { r: 0.6, max: 1.5, pad: 2.5 });
      if (s && Math.abs(s.x) < KEEP_IN && Math.abs(s.z) < KEEP_IN) { x = s.x; z = s.z; a += turn; ok = true; break; }
    }
    if (!ok) return pts.length >= 6 ? pts : null;
    pts.push([x, z]);
  }
  return pts;
}

export interface Gap { road: string; from: number; to: number; secs: number }

/** Walk every road at a walk and list the stretches of more than `over` seconds with nothing new
 *  met (a find or a named place within MEET m). Each road is walked on its own, end to end. */
export function walkGaps(finds: readonly Find[], over = 40, speed = WALK): { gaps: Gap[]; roads: number; metres: number; worst: Gap | null; mean: number } {
  const things = [...landmarks(), ...finds.map((f) => ({ x: f.x, z: f.z })), ...finds.filter((f) => f.trail).map((f) => { const e = f.trail!.at(-1)!; return { x: e[0], z: e[1] }; })];
  const gaps: Gap[] = []; let metres = 0, worst: Gap | null = null; const all: number[] = [];
  const rs = roads();
  for (const r of rs) {
    let last = 0, d = 0; const met = new Set<number>();
    for (let i = 0; i < r.pts.length; i++) {
      if (i) d += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
      let any = false;
      for (let k = 0; k < things.length; k++) if (!met.has(k) && Math.hypot(things[k].x - r.pts[i][0], things[k].z - r.pts[i][1]) < MEET) { met.add(k); any = true; }
      if (any || i === r.pts.length - 1) {
        const g = { road: r.id, from: Math.round(last), to: Math.round(d), secs: (d - last) / speed };
        if (any) all.push(g.secs);
        if (g.secs > over) gaps.push(g);
        if (!worst || g.secs > worst.secs) worst = g;
        last = d;
      }
    }
    metres += d;
  }
  return { gaps, roads: rs.length, metres, worst, mean: all.reduce((a, b) => a + b, 0) / Math.max(1, all.length) };
}
