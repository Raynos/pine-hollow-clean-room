// Named places. Game data refers to these ids; everything spatial resolves through `loc()`.
import type { Loc, Realm, Vec3 } from '../game/types';
import { CRAG, GIANTS, groundHeight, poi } from './layout';
import { footprints } from './plan';
import { spot } from './placement';

const LOCS = new Map<string, Loc>();
function add(id: string, realm: Realm, x: number, y: number, z: number, yaw = 0): void { LOCS.set(id, { id, realm, pos: { x, y, z }, yaw }); }
/** forest floor location: y from the terrain */
function g(id: string, x: number, z: number, yaw = 0): void { add(id, 'forest', x, groundHeight(x, z), z, yaw); }

/** Height of the elven decks. */
export const CANOPY_Y = 128;
/** Inner-ring giants carry Silverbough; index = position around the ring. */
export const INNER = GIANTS.slice(0, 9);
export function nearestGiant(x: number, z: number, list = GIANTS): { x: number; z: number; h: number; r: number } {
  let best = list[0], bd = 1e9;
  for (const t of list) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t; } }
  return best;
}

function build(): void {
  // ---- forest floor
  g('start', 2, 226); g('track_s', 14, 176);
  for (const id of ['lodge', 'dock', 'camp1', 'cabin', 'mill', 'sawmill', 'poachers', 'falls', 'gate', 'maw', 'stones', 'camp2', 'liftbase']) { const p = poi(id); g(id, p.x, p.z); }
  g('pond_n', -92, 128); g('wolfden', -34, 216); g('boarwallow', -146, 142); g('beaverdam', 112, 84); g('bearcave', -206, -64);
  g('blind', 124, 152); g('track_e', 222, -3); g('track_w', -224, 4); g('track_n', -3, -222);
  g('greywood_w', -112, -208); g('greywood_n', 34, -226); g('greywood_e', 62, -166); g('river_bend', 164, -46); g('old_bridge', -150, 197);
  g('cragfoot', -104, -98); g('rootdoor', 0, 30, Math.PI);
  // the wolf packs that hold the ranger's cabin and the mill den in open ground beside them, never on
  // them: the flattest free spot far enough out that the pack's radius (src/game/data/enemies.ts) stays
  // clear of the walls (src/world/placement.ts)
  for (const [id, b, radius] of [['cabin_yard', 'cabin', 12], ['mill_yard', 'mill', 14]] as const) {
    const f = footprints().find((q) => q.b.id === b)!, reach = Math.hypot(f.hw, f.hd) + radius + 0.5;
    const s = spot(f.x, f.z, { r: 3, min: reach, max: reach + 10, step: 1.5, clearing: true, pad: 1 });
    g(id, s ? s.x : f.x, s ? s.z : f.z);
  }
  const top = groundHeight(CRAG.x, CRAG.z);
  add('lookout_l1', 'forest', CRAG.x, top + 5.2, CRAG.z); add('lookout_l2', 'forest', CRAG.x, top + 10.4, CRAG.z);
  add('lookout_l3', 'forest', CRAG.x, top + 15.6, CRAG.z); add('lookout_top', 'forest', CRAG.x, top + 20.8, CRAG.z);
  // ---- Brakkenhold (under the eastern and northern woods)
  add('gatehall', 'mines', 112, -34, -84); add('market', 'mines', 64, -58, -22); add('cartstation', 'mines', 92, -58, 4);
  add('forge', 'mines', -24, -84, 52); add('glimmer', 'mines', -84, -104, -58); add('undertarn', 'mines', -128, -92, 96);
  add('crawlnest', 'mines', -42, -66, -172); add('batroost', 'mines', -156, -78, -18); add('foundry', 'mines', 18, -86, 116);
  add('deeplift', 'mines', 34, -84, 46); add('deep_l1', 'mines', 34, -168, 46); add('deep_l2', 'mines', 60, -196, -6); add('deep_arena', 'mines', 0, -222, 0);
  // ---- Silverbough (in the crowns of the inner ring, around the Heartpine)
  const lift = nearestGiant(poi('liftbase').x, poi('liftbase').z, INNER);
  add('lifttop', 'canopy', lift.x, CANOPY_Y, lift.z);
  add('plaza', 'canopy', 0, CANOPY_Y + 6, 34);
  const names = ['archive', 'moonwell', 'aerie', 'highbough', 'wardpost', 'zip_top'];
  let k = 0;
  for (const t of INNER) { if (t === lift || k >= names.length) continue; add(names[k++], 'canopy', t.x, CANOPY_Y + (k % 3) * 5, t.z); }
  add('bridge_e', 'canopy', 62, CANOPY_Y + 3, 10); add('bridge_w', 'canopy', -62, CANOPY_Y + 3, 10);
  add('crowngate', 'canopy', 0, 166, 15);
  // ---- Heartwood (inside the Heartpine)
  add('roothall', 'heartwood', 0, 2, 0); add('sapway', 'heartwood', 0, 58, 0); add('heartchamber', 'heartwood', 0, 104, 0);
  add('upper_rings', 'heartwood', 0, 176, 0); add('crown', 'heartwood', 0, 222, 0);
}

let built = false;
export function loc(id: string): Loc | undefined { if (!built) { built = true; build(); } return LOCS.get(id); }
export function locPos(id: string): Vec3 | undefined { return loc(id)?.pos; }
export function allLocs(): Loc[] { loc('start'); return [...LOCS.values()]; }
/** Later world stages (caves, decks) correct a location once real geometry exists. */
export function setLoc(id: string, x: number, y: number, z: number, yaw?: number): void { const l = loc(id); if (l) { l.pos.x = x; l.pos.y = y; l.pos.z = z; if (yaw !== undefined) l.yaw = yaw; } }
