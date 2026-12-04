// Where the lodge's hunters go: the forest floor's camps (to hunt) and the settlements' fires (to
// rest), and the road graph that joins them. Pure: no three.js, no DOM.
import { CAMPS } from '../data/enemies';
import { NPCS } from '../data/npcs';
import { PATHS, WORLD_HALF, groundHeight, resample } from '../../world/layout';
import { loc } from '../../world/locs';
import { spot } from '../../world/placement';
import { buildGraph, findRoute, polyLength, type P2 } from '../../ui/route';

export interface Place {
  id: string; kind: 'camp' | 'fire';
  x: number; z: number;
  /** camps: the camp id and its level band; fires: the settlement loc */
  ref: string; level: [number, number];
  /** how far round the centre a hunter moves while there */
  r: number;
}

let PLACES: Place[] | null = null;
/** Camps the lodge's hunters leave alone: the first pack is the new hunter's own first fight (the first quest sends her to it). */
const LEFT_ALONE = new Set(['c_sw_reeds', 'c_sw_pond_n']);

/** Every camp on the forest floor that is always there, and a fire beside each forest settlement. */
export function places(): Place[] {
  if (PLACES) return PLACES;
  const out: Place[] = [];
  for (const c of CAMPS) {
    if (c.requires || LEFT_ALONE.has(c.id)) continue;
    const l = loc(c.loc);
    if (!l || l.realm !== 'forest') continue;
    out.push({ id: 'camp:' + c.id, kind: 'camp', x: l.pos.x, z: l.pos.z, ref: c.id, level: c.level, r: Math.min(10, c.radius * 0.6) });
  }
  const seen = new Set<string>();
  for (const n of Object.values(NPCS)) {
    if (seen.has(n.loc)) continue;
    seen.add(n.loc);
    const l = loc(n.loc);
    if (!l || l.realm !== 'forest') continue;
    // the fire: open, level ground a few metres off the settlement's centre, clear of the walls
    const s = spot(l.pos.x, l.pos.z, { r: 1.6, min: 7, max: 18, step: 1.5, clearing: true, pad: 1.2 });
    out.push({ id: 'fire:' + n.loc, kind: 'fire', x: s ? s.x : l.pos.x, z: s ? s.z : l.pos.z, ref: n.loc, level: [1, 15], r: 2.2 });
  }
  return (PLACES = out);
}

/** In the game, move each settlement's fire place onto the real campfire there (src/world/lamps.ts
 *  `fires`), if one burns within 30 m of the settlement's centre. */
export function settleFires(fires: readonly { x: number; y: number; z: number; size: number }[]): void {
  // a campfire on the ground: not a hearth indoors, nor a brazier on a post
  const camp = fires.filter((f) => f.size >= 0.75 && Math.abs(f.y - groundHeight(f.x, f.z)) < 0.8);
  for (const p of places()) {
    if (p.kind !== 'fire') continue;
    const l = loc(p.ref); if (!l) continue;
    let best: { x: number; z: number } | null = null, bd = 30 * 30;
    for (const f of camp) { const d = (f.x - l.pos.x) ** 2 + (f.z - l.pos.z) ** 2; if (d < bd) { bd = d; best = f; } }
    if (best) { p.x = best.x; p.z = best.z; p.r = 2.4; }
  }
}

export function place(id: string): Place | undefined { return places().find((p) => p.id === id); }

type G = ReturnType<typeof buildGraph>;
let ROADS: G | null = null;
/** The forest roads as a graph (the same one the map's route line uses). */
export function roads(): G {
  return ROADS ??= buildGraph(PATHS.map((p) => ({ pts: resample(p.pts, 4, p.closed).map((q) => [q[0], q[1]] as P2).filter(([x, z]) => Math.abs(x) <= WORLD_HALF + 20 && Math.abs(z) <= WORLD_HALF + 20), closed: p.closed })), { snap: 2.5, join: 9 });
}

/** A walking route by the roads between two points. */
export function routeOf(ax: number, az: number, bx: number, bz: number): { pts: P2[]; len: number } {
  const r = findRoute(roads(), ax, az, bx, bz, { offroad: 5 });
  return { pts: r.pts, len: polyLength(r.pts) };
}
