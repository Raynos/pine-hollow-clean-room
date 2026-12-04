import { HORSE_SPEED, type Speeds } from '../mountlogic';
import type { Realm } from '../types';
import type { buildMount } from '../../world/beasts';

export interface MountDef {
  id: string;
  name: string;
  realm: Realm;
  rig: Parameters<typeof buildMount>[0];
  speeds: Speeds;
}

export const MOUNTS: MountDef[] = [
  { id: 'horse', name: 'Lodge horse', realm: 'forest', rig: 'horse', speeds: HORSE_SPEED },
  { id: 'elk', name: 'Canopy elk', realm: 'canopy', rig: 'horse', speeds: { walk: 2.1, trot: 5.1, gallop: 9.5 } },
  { id: 'ram', name: 'Mine ram', realm: 'mines', rig: 'horse', speeds: { walk: 1.8, trot: 4.5, gallop: 8 } },
];
