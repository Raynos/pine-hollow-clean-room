// What a lost happening leaves behind until it is won back: data flags for the lead to dress.
// Happenings.scars (src/game/happenings.ts) holds the ids of happenings lost and not yet won back; it
// is saved with the game. A won happening clears its scar. Pure: no three.js.
//
// Flags:
//  - firesOut:  campfires (fire place ids, src/game/life/places.ts) that are cold; hunters rest elsewhere
//  - barricade: a barricade across the way at a point, facing yaw (x east, z south)
//  - vendorGone: an NPC id whose stall stands empty
//  - line: a word the place says about it (for a sign or the HUD)
import type { LocId } from '../types';

export interface Scar {
  loc: LocId;
  firesOut?: string[];
  barricade?: { x: number; z: number; yaw: number; len: number };
  vendorGone?: string;
  line: string;
}

export const SCARS: Record<string, Scar> = {
  hp_first_howl: { loc: 'reed_turn', barricade: { x: -1, z: 150, yaw: 0, len: 6 }, line: 'The hunters have dragged logs across the reed turn.' },
  hp_dock_howl: { loc: 'dock', barricade: { x: -63, z: 139, yaw: 0.6, len: 5 }, line: 'The dock is barred. Nobody takes a boat out now.' },
  hp_tanner_raid: { loc: 'camp1', firesOut: ['fire:camp1'], vendorGone: 'tanner', line: 'Tanner\'s Camp is cold and empty since the raid.' },
  hp_sawmill_raid: { loc: 'sawmill', firesOut: ['fire:sawmill'], barricade: { x: -170, z: 44, yaw: 1.2, len: 7 }, line: 'Barrow has barricaded the sawmill yard.' },
};

/** The flags in force for a set of lost happenings. */
export function scarsOf(lost: Iterable<string>): Scar[] {
  const out: Scar[] = [];
  for (const id of lost) { const s = SCARS[id]; if (s) out.push(s); }
  return out;
}

/** Fire places that are cold. */
export function coldFires(lost: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const s of scarsOf(lost)) for (const f of s.firesOut ?? []) out.add(f);
  return out;
}
