// Shared by the town tests (lane R4-C): the forest floor and the realms' collision worlds with a
// walk grid for each settlement, the settlements' arrival points, and where each person stands.
// A forest settlement walks on the forest grid (the terrain under it); a settlement in the mines or
// the crowns gets a grid of its own that searches for floor from the settlement's own level.
import { load } from './load.mjs';
import { forestWorld } from './forestworld.mjs';
import { realmWorld } from './realmworld.mjs';
import { zone } from './camps.mjs';

let cached = null;
export async function hubWorld() {
  if (cached) return cached;
  const { locs, data } = await zone();
  const { WalkGrid } = await load('/src/game/life/walkgrid.ts');
  const { walkProbe } = await load('/src/game/life/walkprobe.ts');
  const { HUBS } = await load('/src/game/life/hubs.ts');
  const L = await load('/src/world/layout.ts');
  const forest = await forestWorld();
  const realms = { forest: forest.ph, mines: (await realmWorld('mines')).ph, canopy: (await realmWorld('canopy')).ph };
  const routes = { mines: (await realmWorld('mines')).routes, canopy: (await realmWorld('canopy')).routes };
  const { ANCHORS } = await load('/src/world/kit.ts');
  const { TOWNSFOLK } = await load('/src/game/life/townsfolk.ts');
  // the townsfolk's anchors, as src/world/actors.ts writes them in the game
  Object.assign(ANCHORS, (await load('/src/game/life/hubs.ts')).folkAnchors());
  const grids = new Map(), pgrids = new Map();
  /** the walk grid a player walks on (steps up to 0.45 m, src/core/physics.ts CHARACTER.stepHeight) */
  const playerGridOf = (locId) => {
    const l = locs.loc(locId), key = l.realm === 'forest' ? 'forest' : locId;
    let g = pgrids.get(key);
    // (a player wades and swims: water is no wall to them)
    if (!g) { g = new WalkGrid({ ...walkProbe(realms[l.realm], l.realm === 'forest' ? undefined : l.pos.y), water: () => -Infinity }, undefined, 0.45); pgrids.set(key, g); }
    return g;
  };
  /** the walk grid a settlement's people walk on */
  const gridOf = (locId) => {
    const l = locs.loc(locId), key = l.realm === 'forest' ? 'forest' : locId;
    let g = grids.get(key);
    if (!g) { g = new WalkGrid(walkProbe(realms[l.realm], l.realm === 'forest' ? undefined : l.pos.y)); grids.set(key, g); }
    return g;
  };
  /** where a person stands at home: their anchor, or (a townsperson) their home in the data */
  const home = (id) => {
    const a = ANCHORS['npc:' + id];
    return a ? { x: a.x, y: a.ground ? L.groundHeight(a.x, a.z) : a.y, z: a.z } : null;
  };
  /** the arrival point: a hub's own; a forest place's nearest road (or its own spot, off every road); a
   *  realm place's nearest route point */
  const arrival = (locId) => {
    const l = locs.loc(locId), g = gridOf(locId);
    const hub = Object.values(HUBS).find((h) => h.loc === locId);
    if (hub) return { x: hub.arrival[0], z: hub.arrival[1] };
    const p = l.pos; g.bakeNow(p.x, p.z, 70);
    const cands = [];
    if (l.realm === 'forest') for (const path of L.PATHS) for (const q of L.resample(path.pts, 2, path.closed)) cands.push([q[0], q[1], L.groundHeight(q[0], q[1])]);
    else for (const r of routes[l.realm]) for (const q of r.pts) cands.push([q[0], q[2], q[1]]);
    let best = null, bd = Infinity;
    for (const [x, z, y] of cands) {
      const d = Math.hypot(x - p.x, z - p.z); if (d > 70 || d >= bd || Math.abs(y - p.y) > 6) continue;
      if (!g.fits(x, z, 0.3)) continue;
      bd = d; best = { x, z };
    }
    // a place off every road (the old bridge): the place's own spot, where its marker leads
    if (!best) { const q = g.nearest(p.x, p.z, 0.3, 20); if (q) best = { x: q[0], z: q[1] }; }
    return best;
  };
  cached = { locs, data, gridOf, playerGridOf, home, arrival, L, ANCHORS, TOWNSFOLK, HUBS };
  return cached;
}

/** Samples every 0.1 m along a path. */
export function* along(p) {
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.1));
    for (let k = 0; k <= n; k++) yield [ax + (bx - ax) * k / n, az + (bz - az) * k / n];
  }
}
