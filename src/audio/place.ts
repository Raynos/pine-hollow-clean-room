// Where the listener is, for the score: the calm music changes with the part of the forest.
import type { Realm, ZoneId } from '../game/types';
import { POIS } from '../world/layout';
import type { Vec3 } from './types';

/** The calm (explore) themes, one per place. */
export type Calm = 'lodge' | 'stillwater' | 'ashridge' | 'east' | 'hush' | 'heartpine';
export const CALMS: readonly Calm[] = ['lodge', 'stillwater', 'ashridge', 'east', 'hush', 'heartpine'];

/** Safe settlements: the lodge and the camps and mills where people live. */
const SAFE = ['lodge', 'camp1', 'cabin', 'mill', 'sawmill'];
const safe = POIS.filter((p) => SAFE.includes(p.id)).map((p) => ({ x: p.x, z: p.z, r: p.r + 18 }));

/** The theme for a spot on the forest floor or inside the Heartpine. */
export function calmFor(zone: ZoneId, realm: Realm, p: Vec3): Calm {
  if (realm === 'heartwood') return 'heartpine';
  for (const s of safe) if (Math.hypot(p.x - s.x, p.z - s.z) < s.r) return 'lodge';
  if (Math.hypot(p.x, p.z) < 75) return 'heartpine';       // under the Heartpine itself
  if (zone === 'ashridge') return 'ashridge';
  if (zone === 'hush') return 'hush';                      // the Greywood
  if (p.x > 95) return 'east';                             // the Eastern Woods
  return 'stillwater';
}
