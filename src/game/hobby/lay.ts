// Where the hobbies stand in the world (lane V): gathering nodes, hidden caches and the puzzles'
// pieces, each placed by a written rule from the world's own data. Deterministic: no dice are
// thrown (the shared scatter dice are never touched); positions follow from the roads, the realms'
// walk routes, the trees and, in the realms, the collision world (a SiteProbe over the physics).
//   forest floor: beside the roads but off them (src/world/placement.ts `free`), clear of trunks,
//     water, camps and the finds on the walk; sage in the wet south and by the river, resin on pines
//   the realms: beside a walk route (src/world/mines.ts mineRoutes, canopy.ts canopyRoutes,
//     heartwood.ts heartRoutes) on floor the probe finds, in plain sight of the route
// tests/hobby-lay.test.mjs runs the same functions over the worlds built in node.
import type { Realm } from '../types';
import { CAMPS, ELITES } from '../data';
import { locPos } from '../../world/locs';
import { Species, clearingAt, groundHeight, pathDistance, riverDistance, trees, waterLevel, type TreeInst } from '../../world/layout';
import { free, rise, spot } from '../../world/placement';
import { layFinds, roads } from '../life/finds';
import { CACHES, PUZZLES, type CacheDef, type NodeKind, type PuzzleDef } from './data';

export type P3 = [number, number, number];
export interface Route { id: string; pts: P3[]; trunk?: { x: number; z: number; radius: number } }

/** What the placement asks of the collision world (built over Physics by ./view.ts, and in the tests). */
export interface SiteProbe {
  /** the first floor below (x, yTop, z) within `depth`, or null */
  floor(x: number, yTop: number, z: number, depth: number): number | null;
  /** nothing solid in the way from a to b */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
}

export interface Site { id: string; realm: Realm; x: number; y: number; z: number; yaw: number }
export interface NodeSite extends Site { kind: NodeKind }
export interface CacheSite extends Site { def: CacheDef }
export interface PuzzleSite { def: PuzzleDef; realm: Realm; pieces: Site[]; note: Site; chest: Site }

/** The realms' walk routes, as the world module gives them (main.ts and the tests pass them in). */
export type RealmRoutes = Partial<Record<Exclude<Realm, 'forest'>, Route[]>>;

// ------------------------------------------------------------------------------------------------
// Shared rules
const hash = (a: number, b: number): number => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Discs no hobby stands in: every camp (its radius and a margin) and every legend's ground. */
function dangers(): { x: number; y: number; z: number; r: number }[] {
  const out: { x: number; y: number; z: number; r: number }[] = [];
  for (const c of CAMPS) { const p = locPos(c.loc); if (p) out.push({ x: p.x, y: p.y, z: p.z, r: c.radius + 2 }); }
  for (const e of Object.values(ELITES)) { const p = locPos(e.loc); if (p) out.push({ x: p.x, y: p.y, z: p.z, r: 16 }); }
  return out;
}
const inDanger = (d: { x: number; y: number; z: number; r: number }[], x: number, y: number, z: number): boolean =>
  d.some((q) => Math.abs(q.y - y) < 10 && Math.hypot(q.x - x, q.z - z) < q.r);

/** Points along a route every `gap` metres (horizontal), each with the route's heading there. */
export function walk(r: Route, gap: number, start = gap * 0.5): { x: number; y: number; z: number; hx: number; hz: number; i: number }[] {
  const out: { x: number; y: number; z: number; hx: number; hz: number; i: number }[] = [];
  let next = start, d = 0;
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (L < 1e-6) continue;
    while (next <= d + L) {
      const t = (next - d) / L;
      out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, hx: (b[0] - a[0]) / L, hz: (b[2] - a[2]) / L, i: out.length });
      next += gap;
    }
    d += L;
  }
  return out;
}
export const routeLength = (r: Route): number => { let d = 0; for (let i = 1; i < r.pts.length; i++) d += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][2] - r.pts[i - 1][2]); return d; };

/** A spot beside a route point, `offs` metres out to either side, on floor the probe finds within
 *  half a metre of the route's height and in plain sight of the route. Sides tried in turn from `side`. */
function beside(p: { x: number; y: number; z: number; hx: number; hz: number }, offs: number[], probe: SiteProbe, side: number, taken: { x: number; y: number; z: number }[], spacing: number, strict = false): { x: number; y: number; z: number; yaw: number } | null {
  for (const o of offs) for (const s of strict ? [side] : [side, -side]) {
    const x = p.x - p.hz * o * s, z = p.z + p.hx * o * s;
    const f = probe.floor(x, p.y + 1.6, z, 3.2);
    if (f === null || Math.abs(f - p.y) > 0.5) continue;
    if (!probe.clear(p.x, p.y + 1.2, p.z, x, f + 0.45, z)) continue;
    if (taken.some((q) => Math.abs(q.y - f) < 6 && Math.hypot(q.x - x, q.z - z) < spacing)) continue;
    return { x, y: f, z, yaw: Math.atan2(p.x - x, p.z - z) };
  }
  return null;
}

// ------------------------------------------------------------------------------------------------
// The forest floor's trees, bucketed for "is a trunk here" and "the nearest pine"
let TB: Map<number, TreeInst[]> | null = null;
const key = (ix: number, iz: number): number => ix * 4096 + iz;
function bucket(): Map<number, TreeInst[]> {
  if (TB) return TB;
  TB = new Map();
  for (const t of trees()) { if (t.sp === Species.Giant) continue; const k = key(Math.floor(t.x / 10), Math.floor(t.z / 10)); let l = TB.get(k); if (!l) TB.set(k, (l = [])); l.push(t); }
  return TB;
}
function treesNear(x: number, z: number, r: number): TreeInst[] {
  const b = bucket(), out: TreeInst[] = [];
  for (let ix = Math.floor((x - r) / 10); ix <= Math.floor((x + r) / 10); ix++) for (let iz = Math.floor((z - r) / 10); iz <= Math.floor((z + r) / 10); iz++)
    for (const t of b.get(key(ix, iz)) ?? []) if (Math.hypot(t.x - x, t.z - z) < r) out.push(t);
  return out;
}
const clearOfTrunks = (x: number, z: number, r: number): boolean => treesNear(x, z, r + 2).every((t) => Math.hypot(t.x - x, t.z - z) > Math.max(0.2, t.r) + r);
/** Wet ground: by the river and the pond, or in the low Stillwater south. */
const wet = (x: number, z: number): boolean => riverDistance(x, z) < 26 || z > 70;

// ------------------------------------------------------------------------------------------------
// Gathering nodes
/** Metres of road between forest nodes, and between nodes on each realm's routes. */
export const FOREST_GAP = 64;
const MINE_ROUTES: { id: string; kind: NodeKind; gap: number }[] = [
  { id: 'glimmer', kind: 'crystal', gap: 20 }, { id: 'batroost', kind: 'crystal', gap: 20 },
  { id: 'crawl', kind: 'ore', gap: 44 }, { id: 'foundry', kind: 'ore', gap: 34 }, { id: 'undertarn', kind: 'ore', gap: 44 },
  { id: 'forge_w', kind: 'ore', gap: 44 }, { id: 'deep2', kind: 'ore', gap: 70 },
];
const HEART_ROUTES: { id: string; gap: number }[] = [{ id: 'roothall', gap: 14 }, { id: 'sapway', gap: 22 }, { id: 'heartchamber', gap: 16 }, { id: 'upper', gap: 26 }];

function forestNodes(probe: SiteProbe | null, avoid: { x: number; y: number; z: number }[]): NodeSite[] {
  const out: NodeSite[] = [], danger = dangers();
  const finds = layFinds(1).map((f) => ({ x: f.x, z: f.z }));
  const near = (x: number, z: number, r: number): boolean => [...out, ...avoid].some((q) => Math.hypot(q.x - x, q.z - z) < r) || finds.some((q) => Math.hypot(q.x - x, q.z - z) < 7);
  const ok = (x: number, z: number, r: number): boolean => {
    const y = groundHeight(x, z);
    if (!free(x, z, { pad: 2.2 }) || pathDistance(x, z) > 10 || inDanger(danger, x, y, z) || near(x, z, 30)) return false;
    if (waterLevel(x, z) > y - 0.2 || clearingAt(x, z) > 0.3 || rise(x, z, r) > 0.6) return false;
    return !probe || probe.clear(x, y + 1.6, z, x, y + 0.2, z);
  };
  let n = 0;
  for (const r of roads()) {
    const pts = r.pts.map(([x, z]) => [x, groundHeight(x, z), z] as P3);
    for (const p of walk({ id: r.id, pts }, FOREST_GAP, 40 + hash(r.pts.length, 3) * 60)) {
      const herbFirst = wet(p.x, p.z) ? n % 3 !== 2 : n % 3 === 0;
      let site: NodeSite | null = null;
      for (const kind of (herbFirst ? ['herb', 'resin'] : ['resin', 'herb']) as NodeKind[]) {
        if (kind === 'resin') {
          // a pine or spruce 3 to 9 m off the road: the node is the weeping wound on its road side
          const pines = treesNear(p.x, p.z, 11).filter((t) => (t.sp === Species.Pine || t.sp === Species.Spruce) && t.r > 0.18)
            .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
          for (const t of pines) {
            const pd = pathDistance(t.x, t.z); if (pd < 3 || pd > 9) continue;
            const dx = p.x - t.x, dz = p.z - t.z, l = Math.hypot(dx, dz) || 1, x = t.x + (dx / l) * (t.r + 0.3), z = t.z + (dz / l) * (t.r + 0.3);
            const y = groundHeight(x, z);
            if (!free(x, z, { pad: 2 }) || inDanger(danger, x, y, z) || near(x, z, 30) || clearingAt(x, z) > 0.3) continue;
            site = { id: `node:forest:${r.id}:${p.i}`, realm: 'forest', kind, x, y, z, yaw: Math.atan2(dx, dz) }; break;
          }
        } else if (wet(p.x, p.z) || n % 2 === 0) {
          // sage in a damp patch 4 to 8 m off the road, clear of trunks
          for (const o of [5, 6.5, 4, 8]) for (const s of [1, -1]) {
            if (site) break;
            const x = p.x - p.hz * o * s, z = p.z + p.hx * o * s;
            if (!clearOfTrunks(x, z, 0.9) || !ok(x, z, 0.6)) continue;
            site = { id: `node:forest:${r.id}:${p.i}`, realm: 'forest', kind, x, y: groundHeight(x, z), z, yaw: Math.atan2(p.x - x, p.z - z) };
          }
        }
        if (site) break;
      }
      if (site) { out.push(site); n++; }
    }
  }
  return out;
}

function realmNodes(realm: Exclude<Realm, 'forest'>, routes: Route[], probe: SiteProbe, avoid: { x: number; y: number; z: number }[]): NodeSite[] {
  const out: NodeSite[] = [], danger = dangers(), byId = new Map(routes.map((r) => [r.id, r]));
  // (the Heartwood is a dungeon end to end: its amber grows among the foes, so it ignores the camps)
  const put = (r: Route, kind: NodeKind, gap: number, offs: number[], side = 1): void => {
    for (const p of walk(r, gap)) {
      if (realm !== 'heartwood' && inDanger(danger, p.x, p.y, p.z)) continue;
      const s = beside(p, offs, probe, p.i % 2 ? -side : side, [...out, ...avoid], Math.min(18, gap * 0.6));
      if (s) out.push({ id: `node:${realm}:${r.id}:${p.i}`, realm, kind, ...s });
    }
  };
  if (realm === 'mines') for (const m of MINE_ROUTES) { const r = byId.get(m.id); if (r) put(r, m.kind, m.gap, [2.2, 1.8, 2.6, 1.4]); }
  else if (realm === 'heartwood') for (const h of HEART_ROUTES) { const r = byId.get(h.id); if (r) put(r, 'amber', h.gap, [1.6, 1.2, 2.0, 0.9]); }
  else {
    // the ring decks: sap where the deck meets the trunk, silverleaf out at the rim; a long deck has
    // one of each, a short one one or the other by turns
    let k = 0;
    for (const r of routes) {
      if (!r.id.startsWith('ring_g')) continue;
      const trunk = r.trunk;
      if (!trunk) continue;
      const L = routeLength(r);
      const kinds: NodeKind[] = L > 60 ? ['sap', 'silverleaf'] : [k++ % 2 ? 'silverleaf' : 'sap'];
      kinds.forEach((kind, j) => {
        for (const t of [0.15, 0.4, 0.65, 0.9, 0.02, 0.27, 0.52, 0.77]) {
          const p = walk(r, L, L * ((t + j * 0.5) % 1))[0]; if (!p || inDanger(danger, p.x, p.y, p.z)) continue;
          const dx = p.x - trunk.x, dz = p.z - trunk.z;
          const inward = p.hz * dx - p.hx * dz > 0 ? 1 : -1;
          let s;
          if (kind === 'sap') {
            const angle = Math.atan2(dx, dz);
            const radius = trunk.radius + 0.15;
            const x = trunk.x + Math.sin(angle) * radius, z = trunk.z + Math.cos(angle) * radius;
            const y = probe.floor(x, p.y + 1.6, z, 3.2);
            if (y === null || Math.abs(y - p.y) > 0.5 || inDanger(danger, x, y, z) ||
                !probe.clear(p.x, p.y + 1.2, p.z, x, y + 0.45, z) ||
                [...out,...avoid].some(q => Math.abs(q.y-y)<6 && Math.hypot(q.x-x,q.z-z)<12)) continue;
            const dist = Math.hypot(dx,dz)-radius;
            let walkable = true;
            for (let d=0.5; d<dist; d+=0.5) {
              const floor = probe.floor(x+Math.sin(angle)*d,y+1,z+Math.cos(angle)*d,2);
              if (floor===null || Math.abs(floor-y)>0.45) { walkable=false; break; }
            }
            if (!walkable) continue;
            s = { x, y, z, yaw: angle };
          } else {
            s = beside(p, [0.9, 0.6, 1.2], probe, -inward, [...out, ...avoid], 12, true);
          }
          if (s) { out.push({ id: `node:canopy:${r.id}:${kind}`, realm, kind, ...s }); break; }
        }
      });
    }
  }
  return out;
}

/** Every gathering node of a realm. The forest needs no probe (pass one to also test that each
 *  stands in the open); the realms do. */
export function layNodes(realm: Realm, routes: RealmRoutes, probe: SiteProbe | null, avoid: { x: number; y: number; z: number }[] = []): NodeSite[] {
  if (realm === 'forest') return forestNodes(probe, avoid);
  const r = routes[realm]; if (!r || !probe) return [];
  return realmNodes(realm, r, probe, avoid);
}

// ------------------------------------------------------------------------------------------------
// Caches
function forestSpot(locId: string, avoid: { x: number; y: number; z: number }[], r = 0.8, min = 9, max = 24): { x: number; y: number; z: number; yaw: number } | null {
  const c = locPos(locId); if (!c) return null;
  const danger = dangers();
  const trunks = treesNear(c.x, c.z, max + 4).map((t) => ({ x: t.x, z: t.z, r: Math.max(0.25, t.r) + 0.35 }));
  const more = avoid.map((q) => ({ x: q.x, z: q.z, r: 6 }));
  for (let tries = 0; tries < 4; tries++) {
    const s = spot(c.x, c.z, { r, min: min + tries * 6, max: max + tries * 8, step: 1.5, pad: 3, avoid: [...trunks, ...more] });
    if (!s) continue;
    if (inDanger(danger, s.x, s.y, s.z)) { more.push({ x: s.x, z: s.z, r: 8 }); tries--; if (more.length > 40) return null; continue; }
    return { x: s.x, y: s.y, z: s.z, yaw: Math.atan2(c.x - s.x, c.z - s.z) };
  }
  return null;
}

function routeSpot(routes: Route[], id: string, t: number, probe: SiteProbe, offs: number[], avoid: { x: number; y: number; z: number }[], spacing = 8): { x: number; y: number; z: number; yaw: number; along: { x: number; y: number; z: number; hx: number; hz: number } } | null {
  const r = routes.find((q) => q.id === id); if (!r) return null;
  const L = routeLength(r);
  for (const dt of [0, 0.03, -0.03, 0.06, -0.06, 0.1, -0.1, 0.15, -0.15]) {
    const tt = Math.min(0.98, Math.max(0.02, t + dt)), p = walk(r, L, L * tt)[0]; if (!p) continue;
    const s = beside(p, offs, probe, hash(Math.round(L), Math.round(t * 100)) < 0.5 ? 1 : -1, avoid, spacing);
    if (s) return { ...s, along: p };
  }
  return null;
}

/** The hidden caches of a realm. */
export function layCaches(realm: Realm, routes: RealmRoutes, probe: SiteProbe | null, avoid: { x: number; y: number; z: number }[] = []): CacheSite[] {
  const out: CacheSite[] = [];
  for (const def of CACHES) {
    if (def.realm !== realm) continue;
    const taken = [...avoid, ...out];
    let s: { x: number; y: number; z: number; yaw: number } | null = null;
    if ('loc' in def.near) s = forestSpot(def.near.loc, taken);
    else if (probe && routes[realm as Exclude<Realm, 'forest'>]) s = routeSpot(routes[realm as Exclude<Realm, 'forest'>]!, def.near.route, def.near.t, probe, [3.2, 2.8, 2.4, 2.0, 1.6], taken);
    if (s) out.push({ id: def.id, realm, def, x: s.x, y: s.y, z: s.z, yaw: s.yaw });
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// Puzzles
/** A realm's puzzle: its pieces, the note that tells the answer, and where its chest appears. */
export function layPuzzle(realm: Realm, routes: RealmRoutes, probe: SiteProbe | null, avoid: { x: number; y: number; z: number }[] = []): PuzzleSite | null {
  const def = PUZZLES.find((p) => p.realm === realm); if (!def) return null;
  const n = def.pieces.length;
  if ('loc' in def.near) {
    // a ring of stones round a flat disc in the clearing, the note at its edge, the chest in its middle
    const c = locPos(def.near.loc); if (!c) return null;
    const s = spot(c.x, c.z, { r: 4.2, min: 0, max: 18, step: 1, clearing: true, pad: 2, avoid: treesNear(c.x, c.z, 26).map((t) => ({ x: t.x, z: t.z, r: Math.max(0.25, t.r) + 0.5 })) });
    if (!s) return null;
    const pieces: Site[] = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3, x = s.x + Math.sin(a) * 2.8, z = s.z + Math.cos(a) * 2.8; pieces.push({ id: `${def.id}:${i}`, realm, x, y: groundHeight(x, z), z, yaw: a + Math.PI }); }
    const na = 0.3 + Math.PI / n, nx = s.x + Math.sin(na) * 3.9, nz = s.z + Math.cos(na) * 3.9;
    return { def, realm, pieces, note: { id: `${def.id}:note`, realm, x: nx, y: groundHeight(nx, nz), z: nz, yaw: na + Math.PI }, chest: { id: `${def.id}:chest`, realm, x: s.x, y: s.y, z: s.z, yaw: 0 } };
  }
  const rs = routes[realm as Exclude<Realm, 'forest'>]; if (!rs || !probe) return null;
  const r = rs.find((q) => q.id === (def.near as { route: string }).route); if (!r) return null;
  const L = routeLength(r);
  // a row along one side of the route, 2.8 m apart: the note first, then the pieces, then the chest
  for (const dt of [0, 0.04, -0.04, 0.08, -0.08, 0.12, -0.12, 0.18, -0.18]) {
    const t0 = def.near.t + dt; if (t0 < 0.02 || t0 > 0.98) continue;
    for (const side of [1, -1]) {
      const sites: Site[] = []; let ok = true;
      for (let i = 0; i < n + 2 && ok; i++) {
        const p = walk(r, L, Math.min(L - 0.5, L * t0 + i * 2.8))[0];
        if (!p) { ok = false; break; }
        const s = beside(p, [1.8, 1.5, 2.2, 1.2], probe, side, avoid, 0);
        // every piece on the one side, so they read as a row
        if (!s || (-p.hz * (s.x - p.x) + p.hx * (s.z - p.z)) * side < 0) { ok = false; break; }
        // where the route turns, two of the row could crowd: each stands clear of the others
        if (sites.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 2)) { ok = false; break; }
        sites.push({ id: i === 0 ? `${def.id}:note` : i === n + 1 ? `${def.id}:chest` : `${def.id}:${i - 1}`, realm, x: s.x, y: s.y, z: s.z, yaw: s.yaw });
      }
      if (ok) return { def, realm, note: sites[0], pieces: sites.slice(1, n + 1), chest: sites[n + 1] };
    }
  }
  return null;
}

/** Everything a realm holds, laid in one go so nothing stands on anything else. */
export function layRealm(realm: Realm, routes: RealmRoutes, probe: SiteProbe | null): { nodes: NodeSite[]; caches: CacheSite[]; puzzle: PuzzleSite | null } {
  const puzzle = layPuzzle(realm, routes, probe);
  const pz = puzzle ? [puzzle.note, puzzle.chest, ...puzzle.pieces] : [];
  const caches = layCaches(realm, routes, probe, pz);
  const nodes = layNodes(realm, routes, probe, [...pz, ...caches]);
  return { nodes, caches, puzzle };
}
