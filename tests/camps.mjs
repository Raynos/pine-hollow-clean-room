// Shared by the placement tests: the game's locations as the built world has them (realm locations
// moved onto their decks and floors), and the rules a camp's site must meet. docs/V2-PLAN.md lane D.
import { load } from './load.mjs';

/** Camp clear of an NPC's notice: gap = distance - camp radius - the camp's widest notice range. */
export const NPC_MARGIN = 15;
/** No camp's centre steeper than this (degrees). */
export const MAX_SLOPE = 35;
/** Beasts sit this far off a road (from the road's centre line to the camp's inner half). */
export const ROAD_CLEAR = 8;
/** A camp's disc stays this far from where a ride sets the hunter down. */
export const RIDE_CLEAR = 30;
/** Nothing two level bands above a hub or a quest step within this distance. */
export const BAND_CLEAR = 120;
/** A camp's disc stays this far outside a settlement's safe ground (src/game/ai/safe.ts). */
export const SAFE_CLEAR = 8;
/** ...on the same storey: a mine gallery 80 m under a hub is not beside it. */
export const BAND_STOREY = 25;

const BEASTS = new Set(['wolf', 'boar', 'stag', 'bear', 'crawler', 'treant']);

let cached = null;
export async function zone() {
  if (cached) return cached;
  const locs = await load('/src/world/locs.ts');
  (await load('/src/world/canopy.ts')).placeCanopyLocs();
  (await load('/src/world/mines.ts')).placeMineLocs();
  (await load('/src/world/heartwood.ts')).placeHeartLocs();
  const layout = await load('/src/world/layout.ts');
  const data = await load('/src/game/data/index.ts');
  const safe = (await load('/src/game/ai/safe.ts')).SAFE;
  const npcs = Object.values(data.NPCS);
  const quests = Object.values(data.QUESTS);
  cached = { locs, layout, data, npcs, quests, safe };
  return cached;
}

export const band = (level) => Math.floor((level - 1) / 3);
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export async function rules() {
  const { locs, layout, data, npcs, quests, safe } = await zone();
  const { loc } = locs;
  const { ENEMIES, RIDES, ZONES, FOREST_ZONES, DEEP_MINE_Y } = data;
  const zoneOf = (id) => {
    const l = loc(id); if (!l) return null;
    if (l.realm === 'forest') return FOREST_ZONES[id] ?? null;
    if (l.realm === 'mines') return l.pos.y < DEEP_MINE_Y ? 'hush' : 'brakkenhold';
    if (l.realm === 'canopy') return 'silverbough';
    return 'hush';
  };
  const aggroOf = (c) => Math.max(...c.enemies.map((e) => ENEMIES[e.def].aggro));
  // hubs (every NPC's home) and quest steps, each with the level band it is met at
  const contexts = [];
  for (const n of npcs) { const z = zoneOf(n.loc); if (z) contexts.push({ what: `hub ${n.loc}`, loc: n.loc, band: band(ZONES[z].levels[0]) }); }
  for (const q of quests) {
    if (q.kind === 'happening' || q.kind === 'bounty') continue;
    for (const s of q.steps) {
      if (!s.marker) continue;
      const at = loc(s.marker) ? s.marker : data.NPCS[s.marker]?.loc;
      if (at) contexts.push({ what: `quest ${q.id}:${s.id}`, loc: at, band: band(q.level) });
    }
  }
  const exits = [];
  for (const r of RIDES) {
    const l = loc(r.to); if (!l) continue;
    const o = r.toOff ?? [0, 0, 0];
    exits.push({ id: r.id, realm: l.realm, pos: { x: l.pos.x + o[0], y: l.pos.y + o[1], z: l.pos.z + o[2] } });
  }
  return {
    loc, aggroOf, contexts, exits,
    /**
     * Every problem with a camp (or an elite: { id, loc, radius, level, enemies }) as a list of
     * strings. `at` ({ realm, pos }) tries the camp somewhere else.
     */
    check(c, at) {
      const out = [];
      const l = at ?? loc(c.loc);
      if (!l) return [`${c.id}: unknown loc ${c.loc}`];
      const p = l.pos, aggro = aggroOf(c);
      for (const n of npcs) {
        const a = loc(n.loc);
        if (a.realm !== l.realm) continue;
        const gap = d3(p, a.pos) - c.radius - aggro;
        if (gap < NPC_MARGIN) out.push(`${c.id}: ${n.name} (${n.loc}) clear by ${gap.toFixed(0)} m`);
      }
      for (const z of safe) {
        const a = loc(z.loc);
        if (a.realm !== l.realm || Math.abs(a.pos.y - p.y) > z.h + 6) continue;
        const gap = Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - c.radius - z.r;
        if (gap < SAFE_CLEAR) out.push(`${c.id}: ${gap.toFixed(0)} m outside ${z.loc}'s safe ground`);
      }
      if (l.realm === 'forest') {
        const n = { x: 0, y: 1, z: 0 }; layout.groundNormal(p.x, p.z, n);
        const slope = (Math.acos(Math.min(1, n.y)) * 180) / Math.PI;
        if (slope > MAX_SLOPE) out.push(`${c.id}: centre ${slope.toFixed(0)} deg steep`);
        if (layout.waterLevel(p.x, p.z) > layout.groundHeight(p.x, p.z) - 0.2) out.push(`${c.id}: centre in water`);
        const beasts = c.enemies.some((e) => BEASTS.has(ENEMIES[e.def].archetype) && !ENEMIES[e.def].flies);
        const road = layout.pathDistance(p.x, p.z) - c.radius * 0.5;
        if (beasts && road < ROAD_CLEAR) out.push(`${c.id}: beasts ${road.toFixed(0)} m off a road`);
      }
      for (const e of exits) {
        if (e.realm !== l.realm) continue;
        const gap = d3(p, e.pos) - c.radius;
        if (gap < RIDE_CLEAR) out.push(`${c.id}: ${gap.toFixed(0)} m from the ${e.id} exit`);
      }
      const b = band(c.level[0]);
      for (const k of contexts) {
        const a = loc(k.loc);
        if (a.realm !== l.realm || b < k.band + 2 || Math.abs(a.pos.y - p.y) > BAND_STOREY) continue;
        const d = d3(p, a.pos);
        if (d < BAND_CLEAR) out.push(`${c.id}: band ${b} camp ${d.toFixed(0)} m from ${k.what} (band ${k.band})`);
      }
      return out;
    },
  };
}
