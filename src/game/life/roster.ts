// The lodge's hunters: ten named, titled people who live in the zone alongside the player. They are
// the lodge's own, written as data, and never pretend to be other players. Pure: no three.js, no DOM.
// docs/V2-PLAN.md lane F; the rules that move them are in ./hunters.ts.
import type { WeaponId } from '../types';

export interface HunterDef {
  id: string; name: string; title: string;
  level: number; weapon: WeaponId;
  /** the settlement they sleep at and come back to (a forest location id with an NPC) */
  home: string;
  /** a Look row in src/chars/person.ts (LIFE_LOOKS) */
  look: string;
  /** rides a horse on long legs */
  rides: boolean;
  /** how they talk in the chat: short words or long, cheerful or dour (./chat.ts) */
  voice: 'plain' | 'warm' | 'dour' | 'young';
}

export const HUNTERS: HunterDef[] = [
  { id: 'tamsin', name: 'Tamsin Reed', title: 'Lodge Tracker', level: 3, weapon: 'rifle', home: 'lodge', look: 'tamsin', rides: false, voice: 'warm' },
  { id: 'oskar', name: 'Oskar Venn', title: 'Wolfwatch', level: 4, weapon: 'lever', home: 'lodge', look: 'oskar', rides: true, voice: 'dour' },
  { id: 'edda', name: 'Edda Marsh', title: 'Bowyer of the Lodge', level: 5, weapon: 'bow', home: 'lodge', look: 'edda', rides: false, voice: 'plain' },
  { id: 'corin', name: 'Corin Ashby', title: 'Trail Warden', level: 6, weapon: 'rifle', home: 'cabin', look: 'corin', rides: true, voice: 'plain' },
  { id: 'hesk', name: 'Hesk Dunmore', title: 'Boar-Sticker', level: 3, weapon: 'crossbow', home: 'camp1', look: 'hesk', rides: false, voice: 'dour' },
  { id: 'wren', name: 'Wren Callow', title: 'Junior Hunter', level: 2, weapon: 'rifle', home: 'lodge', look: 'wren', rides: false, voice: 'young' },
  { id: 'pell', name: 'Pell Garrow', title: 'Sawmill Guard', level: 7, weapon: 'lever', home: 'sawmill', look: 'pell', rides: true, voice: 'dour' },
  { id: 'ysolde', name: 'Ysolde Fane', title: 'Mill Road Huntress', level: 5, weapon: 'rifle', home: 'mill', look: 'ysolde', rides: false, voice: 'warm' },
  { id: 'mattias', name: 'Mattias Crane', title: 'Old Stalker', level: 8, weapon: 'rifle', home: 'sawmill', look: 'mattias', rides: false, voice: 'plain' },
  { id: 'bryn', name: 'Bryn Oakes', title: 'Packrunner', level: 4, weapon: 'revolver', home: 'lodge', look: 'bryn', rides: true, voice: 'young' },
];

export const HUNTER_BY_ID: Record<string, HunterDef> = Object.fromEntries(HUNTERS.map((h) => [h.id, h]));

/** Walking and running speeds on foot and on horseback, m/s. */
export const SPEED = { walk: 1.45, run: 3.6, ride: 3.4, gallop: 6.2 };
